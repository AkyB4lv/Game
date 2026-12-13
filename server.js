"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const root = __dirname;
const port = Number(process.env.PORT || 8080);
const rooms = new Map();
const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg"
};

function sendText(socket, payload) {
  if (socket.destroyed) return;
  const data = Buffer.from(JSON.stringify(payload));
  let header;
  if (data.length < 126) {
    header = Buffer.from([0x81, data.length]);
  } else if (data.length < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(data.length, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(data.length), 2);
  }
  socket.write(Buffer.concat([header, data]));
}

function readFrames(socket, buffer) {
  let offset = 0;
  while (offset + 2 <= buffer.length) {
    const second = buffer[offset + 1];
    const opcode = buffer[offset] & 0x0f;
    const masked = (second & 0x80) !== 0;
    let length = second & 0x7f;
    let position = offset + 2;

    if (length === 126) {
      if (position + 2 > buffer.length) break;
      length = buffer.readUInt16BE(position);
      position += 2;
    } else if (length === 127) {
      if (position + 8 > buffer.length) break;
      length = Number(buffer.readBigUInt64BE(position));
      position += 8;
    }

    let mask;
    if (masked) {
      if (position + 4 > buffer.length) break;
      mask = buffer.subarray(position, position + 4);
      position += 4;
    }
    if (position + length > buffer.length) break;

    const payload = Buffer.from(buffer.subarray(position, position + length));
    if (masked) {
      for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i % 4];
    }
    if (opcode === 1) {
      try {
        handleMessage(socket, JSON.parse(payload.toString("utf8")));
      } catch {
        sendText(socket, { type: "error", message: "Invalid message" });
      }
    } else if (opcode === 8) {
      socket.end();
    } else if (opcode === 9) {
      const pong = Buffer.alloc(2 + payload.length);
      pong[0] = 0x8a;
      pong[1] = payload.length;
      payload.copy(pong, 2);
      socket.write(pong);
    }
    offset = position + length;
  }
  return buffer.subarray(offset);
}

function roomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return rooms.has(code) ? roomCode() : code;
}

function broadcast(room, payload, except) {
  for (const client of room.clients) {
    if (client !== except) sendText(client.socket, payload);
  }
}

function handleMessage(socket, message) {
  if (!message || typeof message.type !== "string") return;
  if (message.type === "join") {
    const code = message.create ? roomCode() : String(message.room || "").trim().toUpperCase();
    if (!code || code.length !== 5) {
      sendText(socket, { type: "join-error", message: "Invalid room code" });
      return;
    }
    let room = rooms.get(code);
    if (!room) {
      if (!message.create) {
        sendText(socket, { type: "join-error", message: "Room not found" });
        return;
      }
      room = { code, clients: new Set() };
      rooms.set(code, room);
    }
    if (room.clients.size >= 8) {
      sendText(socket, { type: "join-error", message: "Room is full" });
      return;
    }
    const client = {
      socket,
      id: crypto.randomBytes(12).toString("hex"),
      name: String(message.name || "Player").slice(0, 20),
      cosmetic: String(message.cosmetic || "default").slice(0, 20)
    };
    socket.gameClient = client;
    socket.gameRoom = room;
    room.clients.add(client);
    sendText(socket, { type: "joined", room: code, id: client.id, players: roomPlayers(room) });
    broadcast(room, { type: "player-joined", player: roomPlayer(client) }, client);
  } else if (message.type === "leave") {
    leaveSocket(socket);
  } else if (socket.gameRoom) {
    const room = socket.gameRoom;
    const client = socket.gameClient;
    if (message.type === "state") {
      broadcast(room, { type: "state", id: client.id, state: message.state }, client);
    } else if (message.type === "shot") {
      broadcast(room, { type: "shot", id: client.id, shot: message.shot }, client);
    }
  }
}

function roomPlayer(client) {
  return { id: client.id, name: client.name, cosmetic: client.cosmetic };
}

function roomPlayers(room) {
  return [...room.clients].map(roomPlayer);
}

function leaveSocket(socket) {
  const room = socket.gameRoom;
  const client = socket.gameClient;
  if (!room || !client) return;
  room.clients.delete(client);
  broadcast(room, { type: "player-left", id: client.id });
  socket.gameRoom = null;
  socket.gameClient = null;
  if (room.clients.size === 0) rooms.delete(room.code);
}

const server = http.createServer((request, response) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  } catch {
    response.writeHead(400);
    response.end("Bad request");
    return;
  }
  if (pathname === "/") pathname = "/index.html";
  const filePath = path.resolve(root, "." + pathname);
  if (filePath !== root && !filePath.startsWith(root + path.sep)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }
  fs.readFile(filePath, (error, data) => {
    if (error) {
      response.writeHead(error.code === "ENOENT" ? 404 : 500);
      response.end(error.code === "ENOENT" ? "Not found" : "Server error");
      return;
    }
    response.writeHead(200, {
      "Content-Type": contentTypes[path.extname(filePath).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-cache"
    });
    response.end(data);
  });
});

server.on("upgrade", (request, socket) => {
  if (request.url !== "/ws") {
    socket.destroy();
    return;
  }
  const key = request.headers["sec-websocket-key"];
  if (!key) {
    socket.destroy();
    return;
  }
  const accept = crypto.createHash("sha1")
    .update(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11")
    .digest("base64");
  socket.write(
    "HTTP/1.1 101 Switching Protocols\r\n" +
    "Upgrade: websocket\r\n" +
    "Connection: Upgrade\r\n" +
    "Sec-WebSocket-Accept: " + accept + "\r\n\r\n"
  );
  let receiveBuffer = Buffer.alloc(0);
  socket.on("data", (chunk) => {
    receiveBuffer = Buffer.concat([receiveBuffer, chunk]);
    receiveBuffer = readFrames(socket, receiveBuffer);
  });
  socket.on("close", () => leaveSocket(socket));
  socket.on("error", () => leaveSocket(socket));
});

server.listen(port, "0.0.0.0", () => {
  console.log(`Game server running on http://localhost:${port}`);
});
