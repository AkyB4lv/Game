"use strict";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const menu = document.getElementById("menu");
const result = document.getElementById("result");
const playButton = document.getElementById("playButton");
const retryButton = document.getElementById("retryButton");
const lobbyButton = document.getElementById("lobbyButton");
const resultTitle = document.getElementById("resultTitle");
const resultEyebrow = document.getElementById("resultEyebrow");
const resultStats = document.getElementById("resultStats");
const mapPanel = document.getElementById("mapPanel");
const glidePanel = document.getElementById("glidePanel");
const glideLocation = document.getElementById("glideLocation");
const glideAltitude = document.getElementById("glideAltitude");
const jumpButton = document.getElementById("jumpButton");
const busStatus = document.getElementById("busStatus");
const loadingScreen = document.getElementById("loadingScreen");
const escapeMenu = document.getElementById("escapeMenu");
const resumeButton = document.getElementById("resumeButton");
const silenceButton = document.getElementById("silenceButton");
const escapeLobbyButton = document.getElementById("escapeLobbyButton");
const escapeMenuStatus = document.getElementById("escapeMenuStatus");
const loadingScreenImages = [
  "loading-screen.png",
  "loading-screen-1.png",
  "loading-screen-2.png",
  "loading-screen-3.png"
];
const mapImage = new Image();
const playerImage = new Image();
const shieldPickupImage = new Image();
const saveZombieImage = new Image();
const saveWorldGunImage = new Image();
const pickaxeImage = new Image();
const turretBaseImage = new Image();
const turretGunImage = new Image();
const lobbyMusic = new Audio();
lobbyMusic.src = typeof lobbyMusicDataUrl === "string"
  ? lobbyMusicDataUrl
  : new URL("lobby-music.wav", window.location.href).href;
lobbyMusic.loop = true;
let gameMuted = localStorage.getItem("gameMuted") === "true";
const storedLobbyMusicVolume = Number(localStorage.getItem("lobbyMusicVolume") ?? 25);
lobbyMusic.volume = Number.isFinite(storedLobbyMusicVolume)
  ? Math.max(0, Math.min(1, storedLobbyMusicVolume / 100))
  : 0.25;
lobbyMusic.preload = "auto";
lobbyMusic.addEventListener("error", () => {
  console.error("Lobby music failed to load:", lobbyMusic.error);
});
const gunshotAudioPool = [];
let gunshotPoolIndex = 0;
const cleanMapCanvas = document.createElement("canvas");
let cleanMapReady = false;

const WORLD = 5200;
const MAP_IMAGE_FALLBACK_WIDTH = 1319;
const MAP_IMAGE_FALLBACK_HEIGHT = 768;
const keys = new Set();
const mouse = { x: 0, y: 0, down: false };
let player;
let bots = [];
let pickups = [];
let particles = [];
let projectiles = [];
let state = "menu";
let camera = { x: 0, y: 0 };
let matchTime = 0;
let eliminations = 0;
let stormRadius = WORLD / 2;
let stormTarget = WORLD / 2;
let stormDamageTimer = 0;
let lastTime = 0;
let selectedLanding = null;
let glideAltitudeValue = 0;
let busProgress = 0;
let mapOpen = false;
let buildMode = false;
let wallOrientation = "horizontal";
let autoWallOrientation = true;
let walls = [];
let glidingBots = [];
let pickaxeSwing = 0;
let pickaxeCooldown = 0;
let selectedGameMode = "battle-royale";
let saveMode = false;
let saveEnemies = [];
let saveTowers = [];
let saveCoreHealth = 100;
let saveResources = 300;
let saveWave = 0;
let saveNextWaveTimer = 3;
let escapeMenuOpen = false;
let awardedSaveWorldWaves = new Set();

const SAVE_ZOMBIE_BASE_SPEED = 62;
const SAVE_ZOMBIE_SPEED_PER_WAVE = 6;
const SAVE_ZOMBIE_MAX_SPEED = SAVE_ZOMBIE_BASE_SPEED * 3;
const TURRET_BASE_FIRE_COOLDOWN = 0.55;
const TURRET_FIRE_COOLDOWN_REDUCTION = 0.08;
const TURRET_MIN_FIRE_COOLDOWN = 0.18;

const busRoute = {
  start: { x: 235, y: 105 },
  end: { x: 795, y: 610 },
  duration: 10
};

const MAP_WORLD_BOUNDS = {
  mapLeft: 190,
  mapTop: 90,
  mapWidth: 620,
  mapHeight: 530
};

const names = ["Nova", "Blitz", "Raptor", "Ghost", "Frost", "Echo", "Pixel", "Shadow", "Drift", "Comet", "Viper", "Bolt"];
const colors = ["#ff5d78", "#39c9ff", "#a8e063", "#f5a742", "#be79ff", "#ff79ca"];
const obstacles = [
  // HOSTILE HOLD
  { x: 930, y: 420, w: 180, h: 120 },
  { x: 1130, y: 470, w: 160, h: 150 },
  // PEERLESS PIER
  { x: 220, y: 980, w: 170, h: 140 },
  { x: 410, y: 1030, w: 130, h: 120 },
  // TOP TIER TRAINING
  { x: 1880, y: 1120, w: 180, h: 140 },
  { x: 2080, y: 1190, w: 160, h: 130 },
  // CHISELED CUBES
  { x: 1120, y: 1480, w: 180, h: 150 },
  { x: 1320, y: 1580, w: 150, h: 130 },
  // ELITE EXPERIMENTS
  { x: 600, y: 1930, w: 180, h: 150 },
  { x: 800, y: 2030, w: 170, h: 130 },
  // ELITE ARMORY
  { x: 1510, y: 2140, w: 180, h: 140 },
  { x: 1710, y: 2220, w: 200, h: 120 }
];
for (const obstacle of obstacles) {
  obstacle.x *= 2;
  obstacle.y *= 2;
  obstacle.w *= 2;
  obstacle.h *= 2;
}

function mapPointToWorld(mapX, mapY) {
  return {
    x: Math.max(100, Math.min(WORLD - 100,
      (mapX - MAP_WORLD_BOUNDS.mapLeft) / MAP_WORLD_BOUNDS.mapWidth * WORLD)),
    y: Math.max(100, Math.min(WORLD - 100,
      (mapY - MAP_WORLD_BOUNDS.mapTop) / MAP_WORLD_BOUNDS.mapHeight * WORLD))
  };
}

const landingSpots = [
  { mapX: 455, mapY: 198, name: "HOSTILE HOLD" },
  { mapX: 274, mapY: 309, name: "PEERLESS PIER" },
  { mapX: 675, mapY: 340, name: "TOP TIER TRAINING" },
  { mapX: 489, mapY: 412, name: "CHISELED CUBES" },
  { mapX: 363, mapY: 503, name: "ELITE EXPERIMENTS" },
  { mapX: 579, mapY: 547, name: "ELITE ARMORY" }
];

for (const spot of landingSpots) {
  Object.assign(spot, mapPointToWorld(spot.mapX, spot.mapY));
}

function buildCleanMapCanvas() {
  if (!mapImage.complete || !mapImage.naturalWidth || cleanMapReady) return;
  cleanMapCanvas.width = mapImage.naturalWidth;
  cleanMapCanvas.height = mapImage.naturalHeight;
  const cleanCtx = cleanMapCanvas.getContext("2d");
  cleanCtx.drawImage(mapImage, 0, 0);

  for (const spot of landingSpots) {
    const centerX = spot.mapX;
    const centerY = spot.mapY;
    const labelWidth = 150;
    const labelHeight = 24;
    const sourceX = Math.max(0, Math.min(cleanMapCanvas.width - labelWidth, centerX - 75));
    const sourceY = Math.max(0, Math.min(cleanMapCanvas.height - labelHeight, centerY + 30));
    cleanCtx.drawImage(
      cleanMapCanvas,
      sourceX,
      sourceY,
      labelWidth,
      labelHeight,
      centerX - labelWidth / 2,
      centerY - labelHeight / 2,
      labelWidth,
      labelHeight
    );
  }
  cleanMapReady = true;
}

mapImage.addEventListener("load", buildCleanMapCanvas);
if (mapImage.complete) buildCleanMapCanvas();

mapImage.src = "fortnite-map.png";
playerImage.src = "player.png";
shieldPickupImage.src = "shield-pickup.png";
saveZombieImage.src = "tim-sweeney-zombie.png";
saveWorldGunImage.src = "save-world-gun.png";
pickaxeImage.src = "pickaxe.png";
turretBaseImage.src = "turret-base.png";
turretGunImage.src = "turret-gun.png";
mapImage.addEventListener("error", () => {
  mapPanel.querySelector("p").textContent = "The map image could not be loaded.";
  console.error("Failed to load fortnite-map.png");
});

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = window.innerWidth + "px";
  canvas.style.height = window.innerHeight + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function getUiScale() {
  if (window.innerWidth > 620 && window.innerHeight > 500) return 1;
  const widthScale = window.innerWidth / 520;
  const heightScale = window.innerHeight / 620;
  return Math.max(0.58, Math.min(0.82, widthScale, heightScale));
}

function randomRange(min, max) {
  return min + Math.random() * (max - min);
}

function startLobbyMusic() {
  if (!lobbyMusicEnabled || state !== "menu") return;
  if (gameMuted) {
    lobbyMusic.pause();
    lobbyMusic.muted = true;
    return;
  }
  lobbyMusic.volume = lobbyMusicVolume;
  lobbyMusic.muted = !lobbyMusicUnlocked;
  const playPromise = lobbyMusic.play();
  if (playPromise) {
    playPromise.catch((error) => {
      console.warn("Lobby music waiting for interaction:", error);
    });
  }
}

function stopLobbyMusic() {
  lobbyMusic.pause();
  lobbyMusic.currentTime = 0;
}

function openEscapeMenu() {
  escapeMenuOpen = true;
  mouse.down = false;
  escapeMenu.classList.remove("hidden");
  if (escapeMenuStatus) {
    escapeMenuStatus.textContent = state === "menu"
      ? "Lobby menu."
      : "The match is still live.";
  }
  if (escapeLobbyButton) {
    escapeLobbyButton.classList.toggle("hidden", state === "menu");
  }
  updateSilenceButton();
}

function closeEscapeMenu() {
  escapeMenuOpen = false;
  escapeMenu.classList.add("hidden");
  lastTime = performance.now();
}

function updateSilenceButton() {
  silenceButton.textContent = gameMuted ? "UNMUTE GAME" : "MUTE GAME";
  silenceButton.setAttribute("aria-pressed", gameMuted ? "true" : "false");
}

function setGameMuted(muted) {
  gameMuted = muted;
  localStorage.setItem("gameMuted", muted ? "true" : "false");
  lobbyMusic.muted = muted || (lobbyMusicUnlocked ? false : true);
  for (const shot of gunshotAudioPool) {
    shot.muted = muted;
  }
  if (muted) {
    lobbyMusic.pause();
  } else if (state === "menu") {
    startLobbyMusic();
  }
  updateSilenceButton();
}

function returnToLobbyFromEscapeMenu() {
  closeEscapeMenu();
  mapOpen = false;
  saveMode = false;
  mouse.down = false;
  keys.clear();
  result.classList.add("hidden");
  mapPanel.classList.add("hidden");
  glidePanel.classList.add("hidden");
  rollLoadingScreen();
  loadingScreen.classList.remove("hidden");
  escapeLobbyButton.disabled = true;
  window.setTimeout(() => {
    loadingScreen.classList.add("hidden");
    state = "menu";
    menu.classList.remove("hidden");
    playButton.disabled = false;
    playButton.removeAttribute("aria-disabled");
    escapeLobbyButton.disabled = false;
    lastTime = performance.now();
    startLobbyMusic();
  }, 800);
}

function rollLoadingScreen() {
  const loadingImage = loadingScreen.querySelector("img");
  const randomIndex = Math.floor(Math.random() * loadingScreenImages.length);
  loadingImage.src = loadingScreenImages[randomIndex];
}

function playGunshot(sourceX, sourceY) {
  if (state !== "playing" || !player) return;
  if (gameMuted) return;
  const distance = Math.hypot(sourceX - player.x, sourceY - player.y);
  const hearingRadius = 900;
  if (distance > hearingRadius) return;
  if (gunshotAudioPool.length === 0) {
    for (let i = 0; i < 12; i++) {
      const audio = new Audio("fortnite-ar-shot.mp3");
      audio.preload = "auto";
      gunshotAudioPool.push(audio);
    }
  }

  const shot = gunshotAudioPool[gunshotPoolIndex];
  gunshotPoolIndex = (gunshotPoolIndex + 1) % gunshotAudioPool.length;
  shot.pause();
  shot.currentTime = 0;
  shot.volume = 0.12 * Math.max(0.035, 1 - distance / hearingRadius);
  shot.play().catch((error) => {
    console.warn("Gunshot sound could not play:", error);
  });
}

let lobbyMusicEnabled = localStorage.getItem("lobbyMusicEnabled") !== "false";
let lobbyMusicVolume = Number(localStorage.getItem("lobbyMusicVolume") ?? 25) / 100;
if (!Number.isFinite(lobbyMusicVolume)) lobbyMusicVolume = 0.25;
lobbyMusicVolume = Math.max(0, Math.min(1, lobbyMusicVolume));
let lobbyMusicUnlocked = false;

const cosmetics = {
  default: { id: "CMT-001", name: "Default Survivor", lobby: "lobby-player.png", game: "player.png" },
  classic: { id: "CMT-002", name: "Classic Bodyguard", lobby: "shop-player.png", game: "shop-player.png", price: 1000 },
  lifeguard: { id: "CMT-003", name: "Hansen Lifeguard", lobby: "lifeguard-skin.png", game: "lifeguard-skin.png", price: 1000 },
  anime: { id: "CMT-004", name: "Anime Mage", lobby: "anime-skin.png", game: "anime-skin.png", price: 1000 },
  blocky: { id: "CMT-005", name: "Blocky Blue", lobby: "blocky-skin.png", game: "blocky-skin.png", price: 1000 },
  schoolgirl: { id: "CMT-006", name: "School Girl", lobby: "schoolgirl-skin.png", game: "schoolgirl-skin.png", price: 1000 }
};

let currencyBalance = 500;
const currencyStored = localStorage.getItem("currencyBalance") ?? localStorage.getItem("goldBalance");
const parsedCurrency = Number(currencyStored);
if (Number.isFinite(parsedCurrency) && parsedCurrency >= 0) currencyBalance = Math.floor(parsedCurrency);

let ownedCosmeticIds = new Set();
try {
  const ownedStored = localStorage.getItem("ownedCosmetics") ?? localStorage.getItem("ownedCosmeticIds");
  if (ownedStored) ownedCosmeticIds = new Set(JSON.parse(ownedStored));
} catch (_) {
  ownedCosmeticIds = new Set();
}
ownedCosmeticIds.add(cosmetics.default.id);

let equippedCosmeticId = localStorage.getItem("equippedCosmeticId") || cosmetics.default.id;
if (equippedCosmeticId !== cosmetics.default.id && !ownedCosmeticIds.has(equippedCosmeticId)) {
  equippedCosmeticId = cosmetics.default.id;
}

function saveCurrency() {
  localStorage.setItem("currencyBalance", String(currencyBalance));
  localStorage.setItem("goldBalance", String(currencyBalance));
  const balanceElement = document.getElementById("currencyBalance");
  if (balanceElement) balanceElement.textContent = `● ${currencyBalance}`;
}

function awardCurrency(amount) {
  currencyBalance += amount;
  saveCurrency();
  return amount;
}

saveCurrency();

function createPlayer() {
  return {
    x: WORLD / 2,
    y: WORLD / 2,
    r: 18,
    angle: 0,
    weaponAngle: 0,
    hp: 100,
    shield: 50,
    ammo: Infinity,
    reserve: Infinity,
    reloading: 0,
    fireCooldown: 0,
    speed: 210,
    stamina: 100,
    staminaMax: 100,
    staminaExhausted: false,
    invulnerable: 1.5
  };
}

function rollBotCosmetic(index) {
  const cosmeticEntries = Object.values(cosmetics);
  const start = Math.abs(index * 7 + Math.floor(Math.random() * cosmeticEntries.length));
  return cosmeticEntries[start % cosmeticEntries.length];
}

function createBot(index) {
  let x;
  let y;
  do {
    x = randomRange(180, WORLD - 180);
    y = randomRange(180, WORLD - 180);
  } while (Math.hypot(x - player.x, y - player.y) < 500 || circleHitsObstacle(x, y, 17));

  return {
    x,
    y,
    r: 17,
    name: names[index % names.length],
    color: colors[index % colors.length],
    hp: randomRange(55, 100),
    angle: 0,
    speed: randomRange(95, 145),
    fireCooldown: randomRange(0.02, 0.25),
    thinkTimer: 0,
    tx: x,
    ty: y,
    strafe: Math.random() > 0.5 ? 1 : -1,
    stuckTimer: 0,
    lastX: x,
    lastY: y,
    cosmetic: rollBotCosmetic(index)
  };
}

function createBotAt(index, x, y) {
  let safeX = Math.max(40, Math.min(WORLD - 40, x));
  let safeY = Math.max(40, Math.min(WORLD - 40, y));
  if (circleHitsObstacle(safeX, safeY, 17)) {
    for (let distance = 40; distance <= 500 && circleHitsObstacle(safeX, safeY, 17); distance += 40) {
      for (let angleIndex = 0; angleIndex < 16; angleIndex++) {
        const angle = angleIndex / 16 * Math.PI * 2;
        const candidateX = safeX + Math.cos(angle) * distance;
        const candidateY = safeY + Math.sin(angle) * distance;
        if (!circleHitsObstacle(candidateX, candidateY, 17)) {
          safeX = candidateX;
          safeY = candidateY;
          break;
        }
      }
    }
  }
  return {
    x: safeX,
    y: safeY,
    r: 17,
    name: names[index % names.length],
    color: colors[index % colors.length],
    hp: randomRange(55, 100),
    angle: 0,
    speed: randomRange(95, 145),
    fireCooldown: randomRange(0.02, 0.25),
    thinkTimer: 0,
    tx: safeX,
    ty: safeY,
    strafe: Math.random() > 0.5 ? 1 : -1,
    stuckTimer: 0,
    lastX: safeX,
    lastY: safeY,
    cosmetic: rollBotCosmetic(index)
  };
}

function startSaveTheWorld() {
  stopLobbyMusic();
  saveMode = true;
  selectedGameMode = "save-the-world";
  awardedSaveWorldWaves = new Set();
  player = createPlayer();
  player.x = WORLD / 2;
  player.y = WORLD / 2;
  bots = [];
  saveEnemies = [];
  saveTowers = [
    { x: WORLD / 2 - 260, y: WORLD / 2 - 180, angle: 0, fireCooldown: 0, level: 1 },
    { x: WORLD / 2 + 260, y: WORLD / 2 - 180, angle: 0, fireCooldown: 0, level: 1 },
    { x: WORLD / 2 - 260, y: WORLD / 2 + 180, angle: 0, fireCooldown: 0, level: 1 },
    { x: WORLD / 2 + 260, y: WORLD / 2 + 180, angle: 0, fireCooldown: 0, level: 1 }
  ];
  pickups = [];
  projectiles = [];
  particles = [];
  walls = [];
  saveCoreHealth = 100;
  saveResources = 300;
  saveWave = 0;
  saveNextWaveTimer = 3;
  matchTime = 0;
  eliminations = 0;
  mapOpen = false;
  state = "playing";
  menu.classList.add("hidden");
  result.classList.add("hidden");
  mapPanel.classList.add("hidden");
  glidePanel.classList.add("hidden");
  camera.x = Math.max(0, Math.min(WORLD - window.innerWidth, player.x - window.innerWidth / 2));
  camera.y = Math.max(0, Math.min(WORLD - window.innerHeight, player.y - window.innerHeight / 2));
  lastTime = performance.now();
}

function spawnSaveEnemy(index) {
  const edge = Math.floor(Math.random() * 4);
  let x;
  let y;
  if (edge === 0) { x = 40; y = randomRange(150, WORLD - 150); }
  else if (edge === 1) { x = WORLD - 40; y = randomRange(150, WORLD - 150); }
  else if (edge === 2) { x = randomRange(150, WORLD - 150); y = 40; }
  else { x = randomRange(150, WORLD - 150); y = WORLD - 40; }
  saveEnemies.push({
    x,
    y,
    r: 16,
    hp: 75 + saveWave * 18,
    maxHp: 75 + saveWave * 18,
    speed: getSaveZombieSpeed(saveWave),
    angle: 0,
    fireTimer: randomRange(0.2, 1),
    index
  });
}

function getSaveZombieSpeed(wave) {
  return Math.min(
    SAVE_ZOMBIE_MAX_SPEED,
    SAVE_ZOMBIE_BASE_SPEED + wave * SAVE_ZOMBIE_SPEED_PER_WAVE
  );
}

function getTurretFireCooldown(level) {
  return Math.max(
    TURRET_MIN_FIRE_COOLDOWN,
    TURRET_BASE_FIRE_COOLDOWN - (level - 1) * TURRET_FIRE_COOLDOWN_REDUCTION
  );
}

function openLandingMap() {
  stopLobbyMusic();
  player = createPlayer();
  bots = [];
  pickups = [];
  projectiles = [];
  particles = [];
  walls = [];
  buildMode = false;
  pickaxeSwing = 0;
  pickaxeCooldown = 0;
  eliminations = 0;
  matchTime = 0;
  stormRadius = WORLD / 2;
  stormTarget = WORLD / 2;
  stormDamageTimer = 0;
  selectedLanding = null;
  busProgress = 0;
  mapOpen = false;
  busStatus.textContent = "SPACE to jump · ESC to leave bus";
  state = "bus";
  playButton.disabled = true;
  playButton.setAttribute("aria-disabled", "true");
  menu.classList.add("hidden");
  result.classList.add("hidden");
  mapPanel.classList.remove("hidden");
  glidePanel.classList.add("hidden");
  lastTime = performance.now();
}

function startGlideAt(landing) {
  player = createPlayer();
  selectedLanding = landing;
  const approachAngle = randomRange(0, Math.PI * 2);
  player.x = Math.max(player.r, Math.min(WORLD - player.r, landing.x - Math.cos(approachAngle) * 600));
  player.y = Math.max(player.r, Math.min(WORLD - player.r, landing.y - Math.sin(approachAngle) * 600));
  glideAltitudeValue = 500;
  bots = [];
  pickups = [];
  projectiles = [];
  particles = [];
  eliminations = 0;
  matchTime = 0;
  stormRadius = WORLD / 2;
  stormTarget = WORLD / 2;
  stormDamageTimer = 0;
  state = "gliding";
  glidingBots = [];
  for (let i = 0; i < 99; i++) {
    const spot = landingSpots[i % landingSpots.length];
    const angle = randomRange(0, Math.PI * 2);
    const radius = randomRange(100, 520);
    const targetX = spot.x + Math.cos(angle) * radius;
    const targetY = spot.y + Math.sin(angle) * radius;
    glidingBots.push({
      x: randomRange(200, WORLD - 200),
      y: randomRange(200, WORLD - 200),
      targetX: Math.max(40, Math.min(WORLD - 40, targetX)),
      targetY: Math.max(40, Math.min(WORLD - 40, targetY)),
      altitude: randomRange(300, 520),
      speed: randomRange(85, 145),
      angle: 0,
      index: i
    });
  }
  mapPanel.classList.add("hidden");
  glideLocation.textContent = `Landing at ${landing.name}`;
  glidePanel.classList.remove("hidden");
  camera.x = Math.max(0, Math.min(WORLD - window.innerWidth, player.x - window.innerWidth / 2));
  camera.y = Math.max(0, Math.min(WORLD - window.innerHeight, player.y - window.innerHeight / 2));
  lastTime = performance.now();
}

function jumpFromBus() {
  if (state !== "bus") return;
  const mapX = busRoute.start.x + (busRoute.end.x - busRoute.start.x) * busProgress;
  const mapY = busRoute.start.y + (busRoute.end.y - busRoute.start.y) * busProgress;
  const closestSpot = landingSpots.reduce((closest, spot) => {
    const distance = Math.hypot(spot.mapX - mapX, spot.mapY - mapY);
    return distance < closest.distance ? { spot, distance } : closest;
  }, { spot: landingSpots[0], distance: Infinity }).spot;
  const worldPoint = mapPointToWorld(mapX, mapY);
  const landing = {
    x: worldPoint.x,
    y: worldPoint.y,
    mapX,
    mapY,
    name: `DROP ZONE NEAR ${closestSpot.name}`
  };
  startGlideAt(landing);
}

function beginMatch() {
  mapOpen = false;
  walls = [];
  buildMode = false;
  pickaxeSwing = 0;
  pickaxeCooldown = 0;
  bots = [];

  if (glidingBots.length === 99) {
    for (const glidingBot of glidingBots) {
      let x = glidingBot.targetX;
      let y = glidingBot.targetY;
      if (circleHitsObstacle(x, y, 17)) {
        for (let distance = 40; distance <= 300; distance += 40) {
          let found = false;
          for (let angleIndex = 0; angleIndex < 16; angleIndex++) {
            const angle = angleIndex / 16 * Math.PI * 2;
            const candidateX = x + Math.cos(angle) * distance;
            const candidateY = y + Math.sin(angle) * distance;
            if (!circleHitsObstacle(candidateX, candidateY, 17)) {
              x = candidateX;
              y = candidateY;
              found = true;
              break;
            }
          }
          if (found) break;
        }
      }
      bots.push(createBotAt(glidingBot.index, x, y));
    }
  } else {
    const poiBots = 72;
    for (let i = 0; i < poiBots; i++) {
      const spot = landingSpots[i % landingSpots.length];
      const angle = randomRange(0, Math.PI * 2);
      const radius = randomRange(80, 420);
      bots.push(createBotAt(i, spot.x + Math.cos(angle) * radius, spot.y + Math.sin(angle) * radius));
    }
    for (let i = poiBots; i < 99; i++) {
      let x;
      let y;
      do {
        x = randomRange(300, WORLD - 300);
        y = randomRange(300, WORLD - 300);
      } while (
        Math.hypot(x - player.x, y - player.y) < 500 ||
        circleHitsObstacle(x, y, 17)
      );
      bots.push(createBotAt(i, x, y));
    }
  }
  for (let i = 0; i < 55; i++) {
    const types = ["ammo", "ammo", "shield", "medkit"];
    pickups.push({
      x: randomRange(120, WORLD - 120),
      y: randomRange(120, WORLD - 120),
      type: types[Math.floor(Math.random() * types.length)],
      r: 12,
      pulse: Math.random() * 6
    });
  }
  state = "playing";
  glidePanel.classList.add("hidden");
  lastTime = performance.now();
}

function circleHitsObstacle(x, y, r) {
  if (!saveMode) {
    for (const o of obstacles) {
      const cx = Math.max(o.x, Math.min(x, o.x + o.w));
      const cy = Math.max(o.y, Math.min(y, o.y + o.h));
      if ((x - cx) ** 2 + (y - cy) ** 2 < r ** 2) return true;
    }
  }
  for (const wall of walls) {
    const cx = Math.max(wall.x, Math.min(x, wall.x + wall.w));
    const cy = Math.max(wall.y, Math.min(y, wall.y + wall.h));
    if ((x - cx) ** 2 + (y - cy) ** 2 < r ** 2) return true;
  }
  return false;
}

function moveActor(actor, dx, dy) {
  const nextX = Math.max(actor.r, Math.min(WORLD - actor.r, actor.x + dx));
  if (!circleHitsObstacle(nextX, actor.y, actor.r)) actor.x = nextX;
  const nextY = Math.max(actor.r, Math.min(WORLD - actor.r, actor.y + dy));
  if (!circleHitsObstacle(actor.x, nextY, actor.r)) actor.y = nextY;
}

function getCursorWallPlacement(worldX, worldY) {
  const gridSize = 100;
  const dx = worldX - player.x;
  const dy = worldY - player.y;
  let placementX = player.x;
  let placementY = player.y;

  if (Math.abs(dx) >= Math.abs(dy)) {
    if (autoWallOrientation) wallOrientation = dx >= 0 ? "vertical" : "vertical";
    placementX = player.x + (dx >= 0 ? gridSize : -gridSize);
  } else {
    if (autoWallOrientation) wallOrientation = dy >= 0 ? "horizontal" : "horizontal";
    placementY = player.y + (dy >= 0 ? gridSize : -gridSize);
  }

  const snappedX = Math.round(placementX / gridSize) * gridSize;
  const snappedY = Math.round(placementY / gridSize) * gridSize;
  const w = wallOrientation === "horizontal" ? 100 : 12;
  const h = wallOrientation === "horizontal" ? 12 : 100;

  return {
    x: snappedX - w / 2,
    y: snappedY - h / 2,
    w,
    h
  };
}

function getNearbyTurret() {
  if (!saveMode) return null;
  let nearest = null;
  let nearestDistance = 115;
  for (const tower of saveTowers) {
    const distance = Math.hypot(player.x - tower.x, player.y - tower.y);
    if (distance < nearestDistance) {
      nearest = tower;
      nearestDistance = distance;
    }
  }
  return nearest;
}

function getTurretUpgradeCost(tower) {
  return 100 + (tower.level - 1) * 75;
}

function upgradeNearbyTurret() {
  if (!state || state !== "playing" || !saveMode) return;
  const tower = getNearbyTurret();
  if (!tower || tower.level >= 5) return;
  const cost = getTurretUpgradeCost(tower);
  if (saveResources < cost) return;
  saveResources -= cost;
  tower.level++;
  tower.fireCooldown = 0;
  burst(tower.x, tower.y, "#ffe16b", 18);
}

function placeWallAt(worldX, worldY) {
  if (state !== "playing" || mapOpen || saveMode) return;
  const wall = getCursorWallPlacement(worldX, worldY);
  wall.hp = 2;
  wall.hitFlash = 0;

  if (walls.some(existing =>
    existing.x < wall.x + wall.w &&
    existing.x + existing.w > wall.x &&
    existing.y < wall.y + wall.h &&
    existing.y + existing.h > wall.y
  )) return;

  if (!saveMode && obstacles.some(o =>
    o.x < wall.x + wall.w &&
    o.x + o.w > wall.x &&
    o.y < wall.y + wall.h &&
    o.y + o.h > wall.y
  )) return;

  walls.push(wall);
  burst(wall.x + wall.w / 2, wall.y + wall.h / 2, "#ffe16b", 8);
}

function swingPickaxe(forcedAngle = null) {
  if (state !== "playing" || mapOpen || pickaxeCooldown > 0) return;
  pickaxeCooldown = 0.42;
  pickaxeSwing = 0.28;

  const aimX = camera.x + mouse.x;
  const aimY = camera.y + mouse.y;
  const targetAngle = forcedAngle ?? Math.atan2(aimY - player.y, aimX - player.x);
  const reach = 105;

  if (saveMode) {
    for (const enemy of [...saveEnemies]) {
      if (Math.hypot(enemy.x - player.x, enemy.y - player.y) > reach) continue;
      const toEnemy = Math.atan2(enemy.y - player.y, enemy.x - player.x);
      const angleDiff = Math.abs(Math.atan2(
        Math.sin(toEnemy - targetAngle),
        Math.cos(toEnemy - targetAngle)
      ));
      if (angleDiff < 1.05) {
        enemy.hp -= 45;
        burst(enemy.x, enemy.y, "#ff816b", 8);
        if (enemy.hp <= 0) {
          saveEnemies.splice(saveEnemies.indexOf(enemy), 1);
          eliminations++;
          saveResources += 18;
          burst(enemy.x, enemy.y, "#ff816b", 14);
        }
      }
    }
  }

  for (const bot of [...bots]) {
    if (Math.hypot(bot.x - player.x, bot.y - player.y) <= reach) {
      const toBot = Math.atan2(bot.y - player.y, bot.x - player.x);
      const angleDiff = Math.abs(Math.atan2(Math.sin(toBot - targetAngle), Math.cos(toBot - targetAngle)));
      if (angleDiff < 1.05) {
        bot.hp -= 45;
        burst(bot.x, bot.y, bot.color, 8);
        if (bot.hp <= 0) {
          bots.splice(bots.indexOf(bot), 1);
          eliminations++;
          burst(bot.x, bot.y, bot.color, 16);
        }
      }
    }
  }

  for (let i = walls.length - 1; i >= 0; i--) {
    const wall = walls[i];
    const closestX = Math.max(wall.x, Math.min(player.x + Math.cos(targetAngle) * reach, wall.x + wall.w));
    const closestY = Math.max(wall.y, Math.min(player.y + Math.sin(targetAngle) * reach, wall.y + wall.h));
    const hitDistance = Math.hypot(closestX - player.x, closestY - player.y);
    if (hitDistance <= reach) {
      wall.hp -= 1;
      wall.hitFlash = 0.18;
      burst(wall.x + wall.w / 2, wall.y + wall.h / 2, "#ffe49a", 8);
      if (wall.hp <= 0) {
        walls.splice(i, 1);
        burst(wall.x + wall.w / 2, wall.y + wall.h / 2, "#ffe49a", 12);
      }
    }
  }
}

function shoot(shooter, angle, friendly, projectileDamage) {
  const speed = friendly ? 760 : 520;
  const spread = friendly ? 0.018 : 0.08;
  const a = angle + randomRange(-spread, spread);
  const muzzleOffset = friendly ? 62 : 27;
  const damage = projectileDamage ?? (friendly ? 34 : randomRange(8, 16));
  projectiles.push({
    x: shooter.x + Math.cos(a) * muzzleOffset,
    y: shooter.y + Math.sin(a) * muzzleOffset,
    vx: Math.cos(a) * speed,
    vy: Math.sin(a) * speed,
    r: friendly ? 4 : 3,
    friendly,
    life: friendly ? 1.2 : 1.5,
    damage
  });
  playGunshot(shooter.x, shooter.y);
  for (let i = 0; i < 3; i++) {
    particles.push({
      x: shooter.x + Math.cos(a) * 24,
      y: shooter.y + Math.sin(a) * 24,
      vx: Math.cos(a) * randomRange(40, 130) + randomRange(-30, 30),
      vy: Math.sin(a) * randomRange(40, 130) + randomRange(-30, 30),
      life: 0.12,
      color: "#fff2a1"
    });
  }
}

function reload() {
  player.ammo = Infinity;
  player.reserve = Infinity;
}

function damagePlayer(amount) {
  if (player.invulnerable > 0) return;
  if (player.shield > 0) {
    const shieldDamage = Math.min(player.shield, amount);
    player.shield -= shieldDamage;
    amount -= shieldDamage;
  }
  player.hp -= amount;
  if (player.hp <= 0) {
    player.hp = 0;
    endGame(false);
  }
}

function endGame(victory) {
  if (state !== "playing") return;
  state = "ended";
  mouse.down = false;
  if (saveMode) {
    resultEyebrow.textContent = victory ? "WORLD DEFENDED" : "CORE DESTROYED";
    resultTitle.textContent = victory ? "VICTORY" : "OVERRUN";
    resultStats.textContent = `Wave ${saveWave} reached  //  ${eliminations} husks eliminated  //  ${Math.floor(matchTime)} seconds survived`;
  } else {
    resultEyebrow.textContent = victory ? "LAST PLAYER STANDING" : "MATCH COMPLETE";
    resultTitle.textContent = victory ? "VICTORY" : "ELIMINATED";
    resultStats.textContent = `${eliminations} eliminations  //  ${Math.floor(matchTime)} seconds survived`;
    const reward = victory ? 50 : 25;
    awardCurrency(reward);
    resultStats.textContent += `  //  +${reward} gold`;
  }
  result.classList.remove("hidden");
}

function update(dt) {
  if (state === "bus") {
    busProgress = Math.min(1, busProgress + dt / busRoute.duration);
    busStatus.textContent = busProgress >= 1
      ? "FINAL STOP · SPACE OR CLICK JUMP"
      : `${Math.round(busProgress * 100)}% ACROSS · SPACE OR CLICK JUMP`;
    return;
  }
  if (state === "gliding") {
    let dx = 0;
    let dy = 0;
    if (keys.has("KeyW")) dy -= 1;
    if (keys.has("KeyS")) dy += 1;
    if (keys.has("KeyA")) dx -= 1;
    if (keys.has("KeyD")) dx += 1;
    const targetX = selectedLanding.x - player.x;
    const targetY = selectedLanding.y - player.y;
    const targetLength = Math.hypot(targetX, targetY) || 1;
    let steerX = targetX / targetLength + dx * 1.5;
    let steerY = targetY / targetLength + dy * 1.5;
    const steerLength = Math.hypot(steerX, steerY) || 1;
    const diving = keys.has("ShiftLeft") || keys.has("ShiftRight");
    const glideSpeed = diving ? 165 : 125;
    player.x = Math.max(player.r, Math.min(WORLD - player.r, player.x + steerX / steerLength * glideSpeed * dt));
    player.y = Math.max(player.r, Math.min(WORLD - player.r, player.y + steerY / steerLength * glideSpeed * dt));
    glideAltitudeValue = Math.max(0, glideAltitudeValue - (diving ? 175 : 105) * dt);
    for (const bot of glidingBots) {
      bot.altitude = Math.max(0, bot.altitude - (diving ? 150 : 95) * dt);
      const targetDx = bot.targetX - bot.x;
      const targetDy = bot.targetY - bot.y;
      const targetDistance = Math.hypot(targetDx, targetDy);
      if (targetDistance > 20) {
        bot.angle = Math.atan2(targetDy, targetDx);
        bot.x += targetDx / targetDistance * bot.speed * dt;
        bot.y += targetDy / targetDistance * bot.speed * dt;
      }
    }
    glideAltitude.textContent = `${Math.ceil(glideAltitudeValue)} m`;
    camera.x = Math.max(0, Math.min(WORLD - window.innerWidth, player.x - window.innerWidth / 2));
    camera.y = Math.max(0, Math.min(WORLD - window.innerHeight, player.y - window.innerHeight / 2));
    if (glideAltitudeValue <= 0) {
      if (!keys.has("KeyW") && !keys.has("KeyA") && !keys.has("KeyS") && !keys.has("KeyD")) {
        player.x = selectedLanding.x;
        player.y = selectedLanding.y;
      }
      beginMatch();
    }
    return;
  }
  if (state !== "playing") return;
  if (mapOpen) return;
  matchTime += dt;
  if (saveMode) {
    pickaxeSwing = Math.max(0, pickaxeSwing - dt);
    pickaxeCooldown = Math.max(0, pickaxeCooldown - dt);
    player.invulnerable = Math.max(0, player.invulnerable - dt);
    player.fireCooldown = Math.max(0, player.fireCooldown - dt);

    let dx = 0;
    let dy = 0;
    if (keys.has("KeyW")) dy -= 1;
    if (keys.has("KeyS")) dy += 1;
    if (keys.has("KeyA")) dx -= 1;
    if (keys.has("KeyD")) dx += 1;
    const length = Math.hypot(dx, dy) || 1;
    const sprintRequested = isMobileBrowser() ||
      keys.has("ShiftLeft") ||
      keys.has("ShiftRight");
    if (player.stamina <= 0) player.staminaExhausted = true;
    if (player.staminaExhausted && player.stamina >= player.staminaMax) {
      player.staminaExhausted = false;
    }
    const sprint = sprintRequested && (dx !== 0 || dy !== 0) && !player.staminaExhausted;
    if (sprint) {
      player.stamina = Math.max(0, player.stamina - 24 * dt);
    } else {
      player.stamina = Math.min(player.staminaMax, player.stamina + 18 * dt);
    }
    moveActor(player, dx / length * player.speed * (sprint ? 1.45 : 1) * dt,
      dy / length * player.speed * (sprint ? 1.45 : 1) * dt);
    const worldMouseX = camera.x + mouse.x;
    const worldMouseY = camera.y + mouse.y;
    player.weaponAngle = Math.atan2(worldMouseY - player.y, worldMouseX - player.x);
    if (mouse.down && player.fireCooldown <= 0) {
      shoot(player, player.weaponAngle, true);
      player.fireCooldown = 0.18;
    }

    saveNextWaveTimer -= dt;
    if (saveEnemies.length === 0 && saveNextWaveTimer <= 0) {
      saveWave++;
      saveResources += 100;
      const zombiesForWave = 10 + (saveWave - 1) * 5;
      saveNextWaveTimer = 12;
      for (let i = 0; i < zombiesForWave; i++) {
        spawnSaveEnemy(i);
      }
      if (saveWave % 2 === 0 && !awardedSaveWorldWaves.has(saveWave)) {
        awardedSaveWorldWaves.add(saveWave);
        awardCurrency(75);
      }
    }

    for (const enemy of [...saveEnemies]) {
      const toCoreX = WORLD / 2 - enemy.x;
      const toCoreY = WORLD / 2 - enemy.y;
      const coreDistance = Math.hypot(toCoreX, toCoreY) || 1;
      enemy.angle = Math.atan2(toCoreY, toCoreX);
      if (coreDistance > 62) {
        enemy.x += toCoreX / coreDistance * enemy.speed * dt;
        enemy.y += toCoreY / coreDistance * enemy.speed * dt;
      } else {
        saveCoreHealth -= dt * (4 + saveWave * 0.25);
        enemy.fireTimer -= dt;
        if (enemy.fireTimer <= 0) enemy.fireTimer = 0.8;
      }
    }

    for (const tower of saveTowers) {
      tower.fireCooldown -= dt;
      tower.angle = tower.angle || 0;
      let target = null;
      let targetDistance = Infinity;
      for (const enemy of saveEnemies) {
        const distance = Math.hypot(enemy.x - tower.x, enemy.y - tower.y);
        if (distance < 330 && distance < targetDistance) {
          target = enemy;
          targetDistance = distance;
        }
      }
      if (target) {
        tower.angle = Math.atan2(target.y - tower.y, target.x - tower.x);
        if (tower.fireCooldown <= 0) {
          shoot({ x: tower.x, y: tower.y }, tower.angle, true, 34 + tower.level * 12);
          tower.fireCooldown = getTurretFireCooldown(tower.level);
        }
      }
    }

    for (const enemy of [...saveEnemies]) {
      for (const projectile of [...projectiles]) {
        if (!projectile.friendly) continue;
        if (Math.hypot(projectile.x - enemy.x, projectile.y - enemy.y) < enemy.r + projectile.r) {
          enemy.hp -= projectile.damage;
          projectile.life = 0;
          burst(projectile.x, projectile.y, "#ff816b", 5);
          if (enemy.hp <= 0) {
            saveEnemies.splice(saveEnemies.indexOf(enemy), 1);
            eliminations++;
            saveResources += 18;
            burst(enemy.x, enemy.y, "#ff816b", 14);
          }
        }
      }
    }

    for (const projectile of [...projectiles]) {
      projectile.x += projectile.vx * dt;
      projectile.y += projectile.vy * dt;
      projectile.life -= dt;
      if (projectile.life <= 0) projectiles.splice(projectiles.indexOf(projectile), 1);
    }
    for (const particle of [...particles]) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= 0.94;
      particle.vy *= 0.94;
      particle.life -= dt;
      if (particle.life <= 0) particles.splice(particles.indexOf(particle), 1);
    }
    if (saveCoreHealth <= 0) {
      saveCoreHealth = 0;
      endGame(false);
    }
    camera.x += (player.x - window.innerWidth / 2 - camera.x) * Math.min(1, dt * 7);
    camera.y += (player.y - window.innerHeight / 2 - camera.y) * Math.min(1, dt * 7);
    camera.x = Math.max(0, Math.min(WORLD - window.innerWidth, camera.x));
    camera.y = Math.max(0, Math.min(WORLD - window.innerHeight, camera.y));
    return;
  }
  pickaxeSwing = Math.max(0, pickaxeSwing - dt);
  pickaxeCooldown = Math.max(0, pickaxeCooldown - dt);
  for (const wall of walls) {
    wall.hitFlash = Math.max(0, (wall.hitFlash || 0) - dt);
  }
  player.invulnerable = Math.max(0, player.invulnerable - dt);
  player.fireCooldown = Math.max(0, player.fireCooldown - dt);

  if (player.reloading > 0) {
    player.reloading = 0;
  }

  let dx = 0;
  let dy = 0;
  if (keys.has("KeyW")) dy -= 1;
  if (keys.has("KeyS")) dy += 1;
  if (keys.has("KeyA")) dx -= 1;
  if (keys.has("KeyD")) dx += 1;
  const length = Math.hypot(dx, dy) || 1;
  const sprintRequested = isMobileBrowser() ||
    keys.has("ShiftLeft") ||
    keys.has("ShiftRight");
  if (player.stamina <= 0) player.staminaExhausted = true;
  if (player.staminaExhausted && player.stamina >= player.staminaMax) {
    player.staminaExhausted = false;
  }
  const sprint = sprintRequested && (dx !== 0 || dy !== 0) && !player.staminaExhausted;
  if (sprint) {
    player.stamina = Math.max(0, player.stamina - 24 * dt);
  } else {
    player.stamina = Math.min(player.staminaMax, player.stamina + 18 * dt);
  }
  const speed = player.speed * (sprint ? 1.45 : 1);
  moveActor(player, dx / length * speed * dt, dy / length * speed * dt);
  const worldMouseX = camera.x + mouse.x;
  const worldMouseY = camera.y + mouse.y;
  player.weaponAngle = Math.atan2(worldMouseY - player.y, worldMouseX - player.x);

  if (!buildMode && mouse.down && player.fireCooldown <= 0) {
    shoot(player, player.weaponAngle, true);
    player.fireCooldown = 0.18;
  }

  for (const bot of bots) {
    bot.fireCooldown -= dt;
    bot.thinkTimer -= dt;
    let target = player;
    let targetDistance = Math.hypot(player.x - bot.x, player.y - bot.y);
    let nearestBot = null;
    let nearestBotDistance = Infinity;
    for (const opponent of bots) {
      if (opponent === bot) continue;
      const distance = Math.hypot(opponent.x - bot.x, opponent.y - bot.y);
      if (distance < nearestBotDistance) {
        nearestBot = opponent;
        nearestBotDistance = distance;
      }
    }
    if (nearestBot && nearestBotDistance < 560) {
      target = nearestBot;
      targetDistance = nearestBotDistance;
    }
    bot.angle = Math.atan2(target.y - bot.y, target.x - bot.x);

    if (bot.thinkTimer <= 0) {
      bot.thinkTimer = randomRange(0.6, 1.8);
      if (targetDistance < 520) {
        bot.tx = bot.x - Math.cos(bot.angle) * randomRange(120, 260) + Math.cos(bot.angle + Math.PI / 2) * bot.strafe * randomRange(60, 180);
        bot.ty = bot.y - Math.sin(bot.angle) * randomRange(120, 260) + Math.sin(bot.angle + Math.PI / 2) * bot.strafe * randomRange(60, 180);
      } else {
        bot.tx = target.x + randomRange(-300, 300);
        bot.ty = target.y + randomRange(-300, 300);
      }
    }

    const distToStorm = Math.hypot(bot.x - WORLD / 2, bot.y - WORLD / 2);
    if (distToStorm > stormRadius - 40) {
      bot.tx = WORLD / 2 + randomRange(-stormRadius * 0.45, stormRadius * 0.45);
      bot.ty = WORLD / 2 + randomRange(-stormRadius * 0.45, stormRadius * 0.45);
    }

    const botDx = bot.tx - bot.x;
    const botDy = bot.ty - bot.y;
    const botDist = Math.hypot(botDx, botDy);
    if (botDist > 20) {
      const desiredDx = botDx / botDist;
      const desiredDy = botDy / botDist;
      const beforeX = bot.x;
      const beforeY = bot.y;
      moveActor(bot, desiredDx * bot.speed * dt, desiredDy * bot.speed * dt);

      if (Math.hypot(bot.x - beforeX, bot.y - beforeY) < 0.5) {
        for (const side of [1, -1]) {
          const sideAngle = Math.atan2(desiredDy, desiredDx) + side * Math.PI / 2;
          const sideX = Math.cos(sideAngle);
          const sideY = Math.sin(sideAngle);
          if (!circleHitsObstacle(bot.x + sideX * bot.r * 2, bot.y + sideY * bot.r * 2, bot.r)) {
            moveActor(bot, sideX * bot.speed * dt * 2, sideY * bot.speed * dt * 2);
            bot.thinkTimer = 0;
            break;
          }
        }
      }

      if (Math.hypot(bot.x - bot.lastX, bot.y - bot.lastY) < 2) {
        bot.stuckTimer += dt;
      } else {
        bot.stuckTimer = 0;
        bot.lastX = bot.x;
        bot.lastY = bot.y;
      }
      if (bot.stuckTimer > 1.25) {
        for (let distance = 30; distance <= 300; distance += 30) {
          let rescued = false;
          for (let angleIndex = 0; angleIndex < 12; angleIndex++) {
            const angle = angleIndex / 12 * Math.PI * 2;
            const candidateX = bot.x + Math.cos(angle) * distance;
            const candidateY = bot.y + Math.sin(angle) * distance;
            if (!circleHitsObstacle(candidateX, candidateY, bot.r)) {
              bot.x = candidateX;
              bot.y = candidateY;
              bot.tx = candidateX;
              bot.ty = candidateY;
              bot.stuckTimer = 0;
              bot.lastX = candidateX;
              bot.lastY = candidateY;
              rescued = true;
              break;
            }
          }
          if (rescued) break;
        }
      }
    }

    if (targetDistance < 560 && bot.fireCooldown <= 0) {
      shoot(bot, bot.angle + randomRange(-0.05, 0.05), false);
      bot.fireCooldown = randomRange(0.12, 0.28);
    }
  }

  for (const bot of [...bots]) {
    for (const projectile of [...projectiles]) {
      if (!projectile.friendly) continue;
      if (Math.hypot(projectile.x - bot.x, projectile.y - bot.y) < bot.r + projectile.r) {
        bot.hp -= projectile.damage;
        projectile.life = 0;
        burst(projectile.x, projectile.y, bot.color, 7);
        if (bot.hp <= 0) {
          bots.splice(bots.indexOf(bot), 1);
          eliminations++;
          if (Math.random() < 0.75) {
            pickups.push({ x: bot.x, y: bot.y, type: Math.random() < 0.5 ? "ammo" : "medkit", r: 12, pulse: 0 });
          }
          burst(bot.x, bot.y, bot.color, 20);
        }
      }
    }
  }

  for (const projectile of [...projectiles]) {
    projectile.x += projectile.vx * dt;
    projectile.y += projectile.vy * dt;
    projectile.life -= dt;
    if (circleHitsObstacle(projectile.x, projectile.y, projectile.r)) projectile.life = 0;
    if (projectile.life <= 0) {
      projectiles.splice(projectiles.indexOf(projectile), 1);
      continue;
    }
    if (!projectile.friendly && Math.hypot(projectile.x - player.x, projectile.y - player.y) < player.r + projectile.r) {
      damagePlayer(projectile.damage);
      burst(projectile.x, projectile.y, "#ffcf63", 6);
      projectile.life = 0;
    }
  }

  for (const bot of [...bots]) {
    for (const projectile of [...projectiles]) {
      if (projectile.friendly) continue;
      if (Math.hypot(projectile.x - bot.x, projectile.y - bot.y) < bot.r + projectile.r) {
        bot.hp -= projectile.damage * 0.55;
        projectile.life = 0;
        if (bot.hp <= 0) {
          bots.splice(bots.indexOf(bot), 1);
          burst(bot.x, bot.y, bot.color, 16);
        }
      }
    }
  }

  for (const pickup of [...pickups]) {
    pickup.pulse += dt * 4;
    if (Math.hypot(player.x - pickup.x, player.y - pickup.y) < player.r + pickup.r + 8) {
      if (pickup.type === "ammo") player.reserve = Math.min(180, player.reserve + 24);
      if (pickup.type === "shield") player.shield = Math.min(100, player.shield + 25);
      if (pickup.type === "medkit") player.hp = Math.min(100, player.hp + 30);
      pickups.splice(pickups.indexOf(pickup), 1);
      burst(pickup.x, pickup.y, "#73ecff", 10);
    }
  }

  if (matchTime > 20) stormTarget = Math.max(WORLD * 0.065, WORLD / 2 - (matchTime - 20) * 14);
  stormRadius += (stormTarget - stormRadius) * dt * 0.12;

  if (Math.hypot(player.x - WORLD / 2, player.y - WORLD / 2) > stormRadius) {
    stormDamageTimer -= dt;
    if (stormDamageTimer <= 0) {
      damagePlayer(5);
      stormDamageTimer = 0.8;
    }
  } else {
    stormDamageTimer = 0;
  }

  for (const bot of [...bots]) {
    if (Math.hypot(bot.x - WORLD / 2, bot.y - WORLD / 2) > stormRadius) {
      bot.hp -= dt * 7;
      if (bot.hp <= 0) {
        bots.splice(bots.indexOf(bot), 1);
        burst(bot.x, bot.y, "#a36cff", 12);
      }
    }
  }

  for (const bot of [...bots]) {
    for (const other of bots) {
      if (bot === other) continue;
      if (Math.hypot(bot.x - other.x, bot.y - other.y) < 38) {
        const a = Math.atan2(bot.y - other.y, bot.x - other.x);
        moveActor(bot, Math.cos(a) * 25 * dt, Math.sin(a) * 25 * dt);
      }
    }
  }

  for (const particle of [...particles]) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= 0.94;
    particle.vy *= 0.94;
    particle.life -= dt;
    if (particle.life <= 0) particles.splice(particles.indexOf(particle), 1);
  }

  if (bots.length === 0) endGame(true);
  camera.x += (player.x - window.innerWidth / 2 - camera.x) * Math.min(1, dt * 7);
  camera.y += (player.y - window.innerHeight / 2 - camera.y) * Math.min(1, dt * 7);
  camera.x = Math.max(0, Math.min(WORLD - window.innerWidth, camera.x));
  camera.y = Math.max(0, Math.min(WORLD - window.innerHeight, camera.y));
}

function burst(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = randomRange(40, 230);
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: randomRange(0.25, 0.75),
      color
    });
  }
}

function drawWorld() {
  ctx.save();
  ctx.translate(-camera.x, -camera.y);

  ctx.fillStyle = "#10162b";
  ctx.fillRect(0, 0, WORLD, WORLD);

  if (mapImage.complete && mapImage.naturalWidth > 0) {
    buildCleanMapCanvas();
    const terrainMap = cleanMapReady ? cleanMapCanvas : mapImage;
    const imageWidth = mapImage.naturalWidth;
    const imageHeight = mapImage.naturalHeight;
    ctx.drawImage(
      terrainMap,
      (MAP_WORLD_BOUNDS.mapLeft / MAP_IMAGE_FALLBACK_WIDTH) * imageWidth,
      (MAP_WORLD_BOUNDS.mapTop / MAP_IMAGE_FALLBACK_HEIGHT) * imageHeight,
      (MAP_WORLD_BOUNDS.mapWidth / MAP_IMAGE_FALLBACK_WIDTH) * imageWidth,
      (MAP_WORLD_BOUNDS.mapHeight / MAP_IMAGE_FALLBACK_HEIGHT) * imageHeight,
      0,
      0,
      WORLD,
      WORLD
    );
  } else {
    ctx.fillStyle = "#77bd62";
    ctx.fillRect(0, 0, WORLD, WORLD);
  }

  ctx.fillStyle = "rgba(26, 50, 43, 0.10)";
  ctx.fillRect(0, 0, WORLD, WORLD);

  ctx.strokeStyle = "rgba(44, 114, 67, 0.13)";
  ctx.lineWidth = 2;
  for (let x = 0; x <= WORLD; x += 100) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, WORLD);
    ctx.stroke();
  }
  for (let y = 0; y <= WORLD; y += 100) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(WORLD, y);
    ctx.stroke();
  }

  for (let i = 0; i < 260; i++) {
    const x = (i * 137.53) % WORLD;
    const y = (i * 91.71) % WORLD;
    ctx.fillStyle = i % 3 ? "rgba(46, 135, 76, 0.45)" : "rgba(188, 211, 105, 0.5)";
    ctx.beginPath();
    ctx.arc(x, y, 3 + (i % 5), 0, Math.PI * 2);
    ctx.fill();
  }

  for (const o of obstacles) {
    ctx.fillStyle = "#5d466f";
    ctx.fillRect(o.x - 7, o.y - 7, o.w + 14, o.h + 14);
    ctx.fillStyle = "#9d85ac";
    ctx.fillRect(o.x, o.y, o.w, o.h);
    ctx.fillStyle = "#826c95";
    ctx.fillRect(o.x + 12, o.y + 12, o.w - 24, o.h - 24);
    ctx.strokeStyle = "rgba(255,255,255,0.15)";
    ctx.lineWidth = 4;
    for (let x = o.x + 28; x < o.x + o.w; x += 42) {
      ctx.beginPath();
      ctx.moveTo(x, o.y);
      ctx.lineTo(x, o.y + o.h);
      ctx.stroke();
    }
  }

  for (const wall of walls) {
    const damaged = wall.hp === 1;
    ctx.fillStyle = damaged
      ? (wall.hitFlash > 0 ? "#8a5a32" : "#6f4a2d")
      : (wall.hitFlash > 0 ? "#b7853e" : "#d7a94f");
    ctx.fillRect(wall.x - 4, wall.y - 4, wall.w + 8, wall.h + 8);
    ctx.fillStyle = damaged
      ? (wall.hitFlash > 0 ? "#c4904f" : "#9b7040")
      : (wall.hitFlash > 0 ? "#fff1a8" : "#ffe49a");
    ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
    ctx.strokeStyle = "#9d7040";
    ctx.lineWidth = 3;
    ctx.strokeRect(wall.x + 1.5, wall.y + 1.5, wall.w - 3, wall.h - 3);
    ctx.strokeStyle = "rgba(109, 73, 48, 0.75)";
    ctx.lineWidth = 4;
    if (wall.h > wall.w) {
      ctx.beginPath();
      ctx.moveTo(wall.x + wall.w / 2, wall.y + 10);
      ctx.lineTo(wall.x + wall.w / 2, wall.y + wall.h - 10);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(wall.x + 10, wall.y + wall.h / 2);
      ctx.lineTo(wall.x + wall.w - 10, wall.y + wall.h / 2);
      ctx.stroke();
    }
  }

  {
    const worldMouseX = camera.x + mouse.x;
    const worldMouseY = camera.y + mouse.y;
    const wall = getCursorWallPlacement(worldMouseX, worldMouseY);
    ctx.fillStyle = "rgba(255, 225, 107, 0.55)";
    ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
  }

  ctx.save();
  ctx.strokeStyle = "rgba(130, 75, 255, 0.95)";
  ctx.lineWidth = 18;
  ctx.shadowColor = "#9d63ff";
  ctx.shadowBlur = 30;
  ctx.beginPath();
  ctx.arc(WORLD / 2, WORLD / 2, stormRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  for (const pickup of pickups) {
    ctx.save();
    ctx.translate(pickup.x, pickup.y);
    ctx.rotate(pickup.pulse * 0.15);

    if (pickup.type === "medkit") {
      ctx.shadowColor = "#56ff64";
      ctx.shadowBlur = 28;
      ctx.fillStyle = "rgba(60, 255, 82, 0.18)";
      ctx.beginPath();
      ctx.ellipse(0, 0, 24, 18, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowBlur = 10;
      ctx.fillStyle = "#edf1eb";
      ctx.beginPath();
      ctx.moveTo(-20, -10);
      ctx.quadraticCurveTo(-18, -16, -10, -17);
      ctx.lineTo(13, -16);
      ctx.quadraticCurveTo(21, -14, 22, -7);
      ctx.lineTo(22, 10);
      ctx.quadraticCurveTo(20, 16, 12, 17);
      ctx.lineTo(-14, 16);
      ctx.quadraticCurveTo(-21, 13, -22, 7);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#bfc7c2";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = "#d91f32";
      ctx.beginPath();
      ctx.moveTo(-14, -12);
      ctx.lineTo(0, -10);
      ctx.lineTo(13, -12);
      ctx.lineTo(16, 3);
      ctx.lineTo(5, 10);
      ctx.lineTo(-10, 8);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(-3, -6, 7, 14);
      ctx.fillRect(-9, 0, 19, 7);
      ctx.fillStyle = "#f4f6f3";
      ctx.beginPath();
      ctx.moveTo(-12, 10);
      ctx.quadraticCurveTo(-8, 18, 7, 18);
      ctx.lineTo(12, 10);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#1b2520";
      ctx.fillRect(-15, 15, 30, 3);
    } else {
      if (pickup.type === "shield" && shieldPickupImage.complete && shieldPickupImage.naturalWidth > 0) {
        ctx.shadowColor = "#48baff";
        ctx.shadowBlur = 24;
        ctx.drawImage(shieldPickupImage, -22, -22, 44, 44);
      } else {
        ctx.fillStyle = "#ffe16b";
        ctx.shadowColor = "#ffe16b";
        ctx.shadowBlur = 16;
        ctx.fillRect(-10, -10, 20, 20);
      }
    }
    ctx.restore();
  }

  for (const projectile of projectiles) {
    ctx.fillStyle = projectile.friendly ? "#fff7b0" : "#ff816b";
    ctx.beginPath();
    ctx.arc(projectile.x, projectile.y, projectile.r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const bot of bots) {
    drawBotSprite(bot);
    drawGunSprite(bot.x, bot.y - bot.r * 1.25, bot.angle, bot.r * 5);
  }
  drawPlayerSprite(player.x, player.y, player.r, player.hp);
  drawGunSprite(player.x, player.y - player.r * 1.25, player.weaponAngle, player.r * 5);

  ctx.save();
  ctx.translate(player.x, player.y - player.r * 1.25);
  ctx.rotate(player.weaponAngle);
  const swingAngle = pickaxeSwing > 0
    ? -1.3 + (1 - pickaxeSwing / 0.28) * 2.6
    : -0.8;
  ctx.rotate(swingAngle);
  if (pickaxeImage.complete && pickaxeImage.naturalWidth > 0) {
    ctx.rotate(Math.PI / 2 - Math.PI / 4);
    ctx.drawImage(pickaxeImage, 18, -42, 84, 84);
  } else {
    ctx.strokeStyle = "#6f4b32";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(player.r - 2, 0);
    ctx.lineTo(player.r + 32, 0);
    ctx.stroke();
  }
  ctx.restore();

  for (const particle of particles) {
    ctx.globalAlpha = Math.min(1, particle.life * 3);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function mapBounds() {
  const margin = 32;
  const maxWidth = window.innerWidth - margin * 2;
  const maxHeight = window.innerHeight - margin * 2;
  const imageWidth = mapImage.naturalWidth || MAP_IMAGE_FALLBACK_WIDTH;
  const imageHeight = mapImage.naturalHeight || MAP_IMAGE_FALLBACK_HEIGHT;
  const imageRatio = imageWidth / imageHeight;
  const w = Math.min(maxWidth, maxHeight * imageRatio);
  const h = w / imageRatio;
  return {
    x: (window.innerWidth - w) / 2,
    y: (window.innerHeight - h) / 2,
    w,
    h
  };
}

function drawLandingMap() {
  ctx.fillStyle = "rgba(11, 17, 40, 0.94)";
  ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
  const bounds = mapBounds();

  ctx.save();
  ctx.beginPath();
  ctx.rect(bounds.x, bounds.y, bounds.w, bounds.h);
  ctx.clip();
  if (mapImage.complete && mapImage.naturalWidth > 0) {
    ctx.drawImage(mapImage, bounds.x, bounds.y, bounds.w, bounds.h);
  } else {
    ctx.fillStyle = "#20283c";
    ctx.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);
    ctx.fillStyle = "white";
    ctx.font = "700 16px Arial";
    ctx.textAlign = "center";
    ctx.fillText("LOADING MAP...", bounds.x + bounds.w / 2, bounds.y + bounds.h / 2);
  }

  drawBusRoute(bounds);
  ctx.restore();
  ctx.textAlign = "start";
}

function mapImagePoint(x, y, bounds) {
  const imageWidth = mapImage.naturalWidth || MAP_IMAGE_FALLBACK_WIDTH;
  const imageHeight = mapImage.naturalHeight || MAP_IMAGE_FALLBACK_HEIGHT;
  return {
    x: bounds.x + x / imageWidth * bounds.w,
    y: bounds.y + y / imageHeight * bounds.h
  };
}

function worldPointToMapImage(x, y) {
  return {
    x: MAP_WORLD_BOUNDS.mapLeft +
      (x / WORLD) * MAP_WORLD_BOUNDS.mapWidth,
    y: MAP_WORLD_BOUNDS.mapTop +
      (y / WORLD) * MAP_WORLD_BOUNDS.mapHeight
  };
}

function drawInGameMap() {
  ctx.fillStyle = "rgba(11, 17, 40, 0.96)";
  ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
  const bounds = mapBounds();

  ctx.save();
  ctx.beginPath();
  ctx.rect(bounds.x, bounds.y, bounds.w, bounds.h);
  ctx.clip();
  if (mapImage.complete && mapImage.naturalWidth > 0) {
    ctx.drawImage(mapImage, bounds.x, bounds.y, bounds.w, bounds.h);
  }

  for (const spot of landingSpots) {
    const point = mapImagePoint(spot.mapX, spot.mapY, bounds);
    ctx.fillStyle = "rgba(11, 17, 40, 0.78)";
    ctx.beginPath();
    ctx.arc(point.x, point.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  const mapPlayer = worldPointToMapImage(player.x, player.y);
  const playerPoint = mapImagePoint(mapPlayer.x, mapPlayer.y, bounds);
  ctx.fillStyle = "#38d6ff";
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(playerPoint.x, playerPoint.y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.translate(playerPoint.x, playerPoint.y);
  ctx.rotate(player.angle);
  ctx.fillStyle = "#ffe16b";
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(5, -6);
  ctx.lineTo(5, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(18, 24, 58, 0.92)";
  ctx.fillRect(24, 24, 214, 54);
  ctx.fillStyle = "#70e3ff";
  ctx.font = "900 13px Impact, Arial";
  ctx.fillText("YOU ARE HERE", 42, 45);
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 12px Arial";
  ctx.fillText(`WORLD  ${Math.round(player.x)}, ${Math.round(player.y)}`, 42, 66);

  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(18, 24, 58, 0.92)";
  ctx.fillRect(window.innerWidth - 176, 24, 152, 54);
  ctx.fillStyle = "#ffe16b";
  ctx.fillText("M / ESC  CLOSE", window.innerWidth - 42, 58);
  ctx.textAlign = "start";
}

function drawBusRoute(bounds) {
  const start = mapImagePoint(busRoute.start.x, busRoute.start.y, bounds);
  const end = mapImagePoint(busRoute.end.x, busRoute.end.y, bounds);
  const bus = mapImagePoint(
    busRoute.start.x + (busRoute.end.x - busRoute.start.x) * busProgress,
    busRoute.start.y + (busRoute.end.y - busRoute.start.y) * busProgress,
    bounds
  );
  const angle = Math.atan2(end.y - start.y, end.x - start.x);

  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(12, 21, 43, 0.75)";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.lineTo(end.x, end.y);
  ctx.stroke();
  ctx.strokeStyle = "rgba(112, 227, 255, 0.85)";
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.lineTo(end.x, end.y);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.translate(bus.x, bus.y);
  ctx.rotate(angle);
  ctx.strokeStyle = "#fff4a8";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -21);
  ctx.lineTo(0, -10);
  ctx.stroke();
  ctx.fillStyle = "#ffdc70";
  ctx.beginPath();
  ctx.ellipse(0, -29, 10, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#54427a";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#377fd1";
  ctx.strokeStyle = "#14264a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-18, -11, 36, 16, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#b9f4ff";
  ctx.fillRect(-10, -8, 8, 6);
  ctx.fillRect(1, -8, 8, 6);
  ctx.fillStyle = "#ffd75e";
  ctx.fillRect(14, -5, 3, 5);
  ctx.fillStyle = "#18213c";
  ctx.beginPath();
  ctx.arc(-10, 7, 3, 0, Math.PI * 2);
  ctx.arc(11, 7, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGlider() {
  const x = window.innerWidth / 2;
  const y = window.innerHeight / 2;
  for (const bot of glidingBots) {
    if (bot.altitude <= 0) continue;
    const screenX = bot.x - camera.x;
    const screenY = bot.y - camera.y;
    if (screenX < -80 || screenX > window.innerWidth + 80 || screenY < -100 || screenY > window.innerHeight + 80) continue;
    const scale = 0.42 + (1 - bot.altitude / 520) * 0.35;
    ctx.save();
    ctx.translate(screenX, screenY);
    ctx.rotate(bot.angle);
    ctx.scale(scale, scale);
    ctx.strokeStyle = "rgba(244, 233, 255, 0.95)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-32, -38);
    ctx.lineTo(-8, 3);
    ctx.moveTo(32, -38);
    ctx.lineTo(8, 3);
    ctx.stroke();
    ctx.fillStyle = "#7553bd";
    ctx.beginPath();
    ctx.moveTo(-54, -40);
    ctx.quadraticCurveTo(0, -100, 54, -40);
    ctx.quadraticCurveTo(0, -25, -54, -40);
    ctx.fill();
    ctx.fillStyle = "#38d6ff";
    ctx.beginPath();
    ctx.arc(0, 18, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#f4e9ff";
  ctx.beginPath();
  ctx.moveTo(x - 32, y - 38);
  ctx.lineTo(x - 8, y + 3);
  ctx.moveTo(x + 32, y - 38);
  ctx.lineTo(x + 8, y + 3);
  ctx.stroke();
  ctx.fillStyle = "#8b56e8";
  ctx.strokeStyle = "#33245f";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 54, y - 40);
  ctx.quadraticCurveTo(x, y - 100, x + 54, y - 40);
  ctx.quadraticCurveTo(x, y - 25, x - 54, y - 40);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 35, y - 49);
  ctx.quadraticCurveTo(x, y - 76, x + 35, y - 49);
  ctx.stroke();
  ctx.restore();
}

function drawActor(x, y, r, angle, color, hp, drawWeapon = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = "rgba(20, 28, 56, 0.24)";
  ctx.beginPath();
  ctx.ellipse(-2, r + 9, r * 1.05, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#26305a";
  ctx.lineWidth = 4;
  ctx.stroke();
  if (drawWeapon) {
    ctx.rotate(-Math.PI * 43 / 180 + Math.PI / 2);
    if (saveWorldGunImage.complete && saveWorldGunImage.naturalWidth > 0) {
      const gunSize = r * 5;
      ctx.drawImage(saveWorldGunImage, -gunSize / 2, -gunSize / 2, gunSize, gunSize);
    }
  }
  ctx.restore();

  ctx.fillStyle = "rgba(12, 17, 40, 0.8)";
  ctx.fillRect(x - 23, y - r - 22, 46, 6);
  ctx.fillStyle = hp > 35 ? "#6fe4a1" : "#ff6f78";
  ctx.fillRect(x - 23, y - r - 22, 46 * Math.max(0, hp) / 100, 6);
}

const botCosmeticImages = new Map();

function getBotCosmeticImage(cosmetic) {
  if (!botCosmeticImages.has(cosmetic.id)) {
    const image = new Image();
    image.src = cosmetic.game;
    botCosmeticImages.set(cosmetic.id, image);
  }
  return botCosmeticImages.get(cosmetic.id);
}

function drawBotSprite(bot) {
  const x = bot.x;
  const y = bot.y;
  const r = bot.r;
  ctx.save();
  ctx.fillStyle = "rgba(20, 28, 56, 0.28)";
  ctx.beginPath();
  ctx.ellipse(x, y + r + 12, r * 1.25, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  const image = getBotCosmeticImage(bot.cosmetic);
  if (image.complete && image.naturalWidth > 0) {
    const fullBodySkin = bot.cosmetic.id !== cosmetics.default.id;
    const width = r * (fullBodySkin ? 5.2 : 7.2);
    const height = r * (fullBodySkin ? 6.2 : 9.2);
    ctx.drawImage(image, x - width / 2, y - height * 0.78 + r * 1.6, width, height);
  } else {
    ctx.fillStyle = bot.color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = "rgba(12, 17, 40, 0.8)";
  ctx.fillRect(x - 23, y - r - 34, 46, 6);
  ctx.fillStyle = bot.hp > 35 ? "#6fe4a1" : "#ff6f78";
  ctx.fillRect(x - 23, y - r - 34, 46 * Math.max(0, bot.hp) / 100, 6);
  ctx.restore();
}

function drawGunSprite(x, y, angle, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle - Math.PI * 43 / 180 + Math.PI / 2);
  if (saveWorldGunImage.complete && saveWorldGunImage.naturalWidth > 0) {
    ctx.drawImage(saveWorldGunImage, -size / 2, -size / 2, size, size);
  } else {
    ctx.fillStyle = "#26305a";
    ctx.fillRect(7, -5, size * 0.55, 10);
  }
  ctx.restore();
}

function drawPlayerSprite(x, y, r, hp) {
  ctx.save();
  ctx.fillStyle = "rgba(20, 28, 56, 0.28)";
  ctx.beginPath();
  ctx.ellipse(x, y + r + 12, r * 1.25, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  if (playerImage.complete && playerImage.naturalWidth > 0) {
    const fullBodySkin = playerImage.src.endsWith("shop-player.png") ||
      playerImage.src.endsWith("lifeguard-skin.png") ||
      playerImage.src.endsWith("anime-skin.png") ||
    playerImage.src.endsWith("blocky-skin.png") ||
    playerImage.src.endsWith("schoolgirl-skin.png");
    const width = r * (fullBodySkin ? 5.2 : 7.2);
    const height = r * (fullBodySkin ? 6.2 : 9.2);
    ctx.drawImage(playerImage, x - width / 2, y - height * 0.78 + r * 1.6, width, height);
  } else {
    ctx.fillStyle = "#38d6ff";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawMiniMap() {
  const uiScale = getUiScale();
  const size = 180 * uiScale;
  const x = window.innerWidth - size - (16 * uiScale);
  const y = 16 * uiScale;
  const bounds = { x, y, w: size, h: size };
  const clipRadius = size / 2 - 8;
  const centerX = x + size / 2;
  const centerY = y + size / 2;

  ctx.save();
  ctx.beginPath();
  ctx.arc(centerX, centerY, clipRadius + 7, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(12, 18, 34, 0.92)";
  ctx.fill();
  ctx.clip();

  ctx.beginPath();
  ctx.arc(centerX, centerY, clipRadius, 0, Math.PI * 2);
  ctx.clip();

  if (mapImage.complete && mapImage.naturalWidth > 0) {
    ctx.drawImage(mapImage, x, y, size, size);
  } else {
    ctx.fillStyle = "#77bd62";
    ctx.fillRect(x, y, size, size);
  }

  ctx.save();
  ctx.beginPath();
  ctx.arc(centerX, centerY, clipRadius, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = "rgba(190, 95, 255, 0.95)";
  ctx.lineWidth = 4;
  const stormCenterMap = worldPointToMapImage(WORLD / 2, WORLD / 2);
  const stormCenter = mapImagePoint(stormCenterMap.x, stormCenterMap.y, bounds);
  const imageWidth = mapImage.naturalWidth || MAP_IMAGE_FALLBACK_WIDTH;
  const stormRadiusOnMap = (stormRadius / WORLD) *
    MAP_WORLD_BOUNDS.mapWidth * (size / imageWidth);
  ctx.beginPath();
  ctx.arc(stormCenter.x, stormCenter.y, stormRadiusOnMap, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  for (const bot of bots) {
    const botMap = worldPointToMapImage(bot.x, bot.y);
    const botPoint = mapImagePoint(botMap.x, botMap.y, bounds);
    const bx = botPoint.x;
    const by = botPoint.y;
    if (bx >= x && bx <= x + size && by >= y && by <= y + size) {
      ctx.fillStyle = "#ff5d78";
      ctx.beginPath();
      ctx.arc(bx, by, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const playerMap = worldPointToMapImage(player.x, player.y);
  const playerPoint = mapImagePoint(playerMap.x, playerMap.y, bounds);
  const px = playerPoint.x;
  const py = playerPoint.y;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(player.weaponAngle);
  ctx.fillStyle = "#ffe16b";
  ctx.beginPath();
  ctx.moveTo(8, 0);
  ctx.lineTo(-5, -5);
  ctx.lineTo(-5, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.restore();

  ctx.textAlign = "center";
  ctx.fillStyle = "white";
  ctx.font = "900 10px Arial";
  ctx.fillText("M  MAP", centerX, y + size + 18);
  ctx.textAlign = "start";
}

function drawSaveTheWorld() {
  ctx.save();
  ctx.translate(-camera.x, -camera.y);

  ctx.fillStyle = "#17352f";
  ctx.fillRect(0, 0, WORLD, WORLD);
  ctx.strokeStyle = "rgba(120, 224, 173, 0.12)";
  ctx.lineWidth = 2;
  for (let x = 0; x <= WORLD; x += 100) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, WORLD);
    ctx.stroke();
  }
  for (let y = 0; y <= WORLD; y += 100) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(WORLD, y);
    ctx.stroke();
  }

  ctx.fillStyle = "#70b8de";
  ctx.beginPath();
  ctx.arc(WORLD / 2, WORLD / 2, 68, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f0e7a9";
  ctx.beginPath();
  ctx.arc(WORLD / 2, WORLD / 2, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#3f88a6";
  ctx.fillRect(WORLD / 2 - 28, WORLD / 2 - 28, 56, 56);
  ctx.fillStyle = "white";
  ctx.font = "900 16px Arial";
  ctx.textAlign = "center";
  ctx.fillText("CORE", WORLD / 2, WORLD / 2 + 6);
  ctx.textAlign = "start";

  for (const tower of saveTowers) {
    if (turretBaseImage.complete && turretBaseImage.naturalWidth > 0) {
      ctx.drawImage(turretBaseImage, tower.x - 38, tower.y - 38, 76, 76);
    } else {
      ctx.fillStyle = "#1d5f72";
      ctx.beginPath();
      ctx.arc(tower.x, tower.y, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#86efff";
      ctx.lineWidth = 5;
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(tower.x, tower.y);
    ctx.rotate(tower.angle || 0);
    ctx.rotate(-Math.PI / 2 + Math.PI / 2);
    if (turretGunImage.complete && turretGunImage.naturalWidth > 0) {
      ctx.scale(-1, 1);
      ctx.drawImage(turretGunImage, -48, -48, 72, 72);
    } else {
      ctx.fillStyle = "#dffcff";
      ctx.fillRect(8, -5, 32, 10);
    }
    ctx.restore();
    ctx.fillStyle = "white";
    ctx.font = "900 12px Arial";
    ctx.textAlign = "center";
    ctx.fillText(`LV ${tower.level}`, tower.x, tower.y + 52);
    ctx.textAlign = "start";
  }

  for (const enemy of saveEnemies) {
    const zombieSize = 72;
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.rotate(enemy.angle);
    ctx.beginPath();
    ctx.arc(0, 0, zombieSize / 2, 0, Math.PI * 2);
    ctx.clip();
    if (saveZombieImage.complete && saveZombieImage.naturalWidth) {
      ctx.drawImage(saveZombieImage, -zombieSize / 2, -zombieSize / 2, zombieSize, zombieSize);
    } else {
      ctx.fillStyle = "#d74d61";
      ctx.fillRect(-zombieSize / 2, -zombieSize / 2, zombieSize, zombieSize);
    }
    ctx.restore();

    ctx.strokeStyle = "rgba(102, 232, 157, 0.9)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(enemy.x, enemy.y, zombieSize / 2 + 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
    ctx.fillRect(enemy.x - 20, enemy.y - 28, 40, 5);
    ctx.fillStyle = "#66e89d";
    ctx.fillRect(enemy.x - 20, enemy.y - 28, 40 * Math.max(0, enemy.hp / enemy.maxHp), 5);
  }

  drawPlayerSprite(player.x, player.y, player.r, player.hp);
  drawGunSprite(player.x, player.y - player.r * 1.25, player.weaponAngle, player.r * 5);

  ctx.save();
  ctx.translate(player.x, player.y - player.r * 1.25);
  ctx.rotate(player.weaponAngle);
  const swingAngle = pickaxeSwing > 0
    ? -1.3 + (1 - pickaxeSwing / 0.28) * 2.6
    : -0.8;
  ctx.rotate(swingAngle);
  if (pickaxeImage.complete && pickaxeImage.naturalWidth > 0) {
    ctx.rotate(Math.PI / 2 - Math.PI / 4);
    ctx.drawImage(pickaxeImage, 18, -42, 84, 84);
  } else {
    ctx.strokeStyle = "#6f4b32";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(player.r - 2, 0);
    ctx.lineTo(player.r + 32, 0);
    ctx.stroke();
  }
  ctx.restore();

  for (const projectile of projectiles) {
    ctx.fillStyle = "#fff7b0";
    ctx.beginPath();
    ctx.arc(projectile.x, projectile.y, projectile.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const particle of particles) {
    ctx.fillStyle = particle.color;
    ctx.globalAlpha = Math.max(0, particle.life * 4);
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  const uiScale = getUiScale();
  ctx.save();
  ctx.scale(uiScale, uiScale);
  const virtualW = window.innerWidth / uiScale;
  const virtualH = window.innerHeight / uiScale;
  ctx.fillStyle = "rgba(10, 27, 33, 0.92)";
  ctx.fillRect(18, 18, 330, 128);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 18px Arial";
  ctx.fillText(`SAVE THE WORLD  //  WAVE ${saveWave}`, 34, 48);
  ctx.font = "900 13px Arial";
  ctx.fillStyle = "#70e3ff";
  ctx.fillText(`CORE ${Math.ceil(saveCoreHealth)}%`, 34, 72);
  ctx.fillStyle = "#75db9a";
  ctx.fillRect(130, 61, 198 * saveCoreHealth / 100, 11);
  ctx.fillStyle = "#ffe16b";
  ctx.fillText(`BUILD ENERGY ${saveResources}`, 34, 94);
  ctx.fillStyle = "#ffffff";
  ctx.fillText("STAMINA", 34, 122);
  ctx.fillStyle = "#ffe16b";
  ctx.fillRect(130, 111, 198 * player.stamina / player.staminaMax, 11);

  const nearbyTurret = getNearbyTurret();
  if (nearbyTurret) {
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(10, 27, 33, 0.92)";
    ctx.fillRect(virtualW / 2 - 150, 18, 300, 58);
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 13px Arial";
    if (nearbyTurret.level >= 5) {
      ctx.fillText("TURRET MAX LEVEL", virtualW / 2, 52);
    } else {
      const cost = getTurretUpgradeCost(nearbyTurret);
      ctx.fillText(`E  UPGRADE TURRET  //  ${cost} ENERGY`, virtualW / 2, 52);
    }
    ctx.textAlign = "start";
  }

  const waveInProgress = saveEnemies.length > 0;
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(10, 27, 33, 0.92)";
  ctx.fillRect(virtualW / 2 - 150, virtualH - 88, 300, 70);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 16px Arial";
  ctx.fillText(waveInProgress ? "ZOMBIES INCOMING" : "NEXT WAVE", virtualW / 2, virtualH - 62);
  ctx.fillStyle = waveInProgress ? "#ff816b" : "#ffe16b";
  ctx.font = "900 28px Arial";
  if (waveInProgress) {
    ctx.fillText(`${saveEnemies.length}`, virtualW / 2, virtualH - 30);
  } else {
    ctx.fillText(`${Math.max(0, Math.ceil(saveNextWaveTimer))}s`, virtualW / 2, virtualH - 30);
  }
  ctx.textAlign = "start";
  ctx.restore();

}

function drawHud() {
  if (state !== "playing") return;
  drawMiniMap();
  const uiScale = getUiScale();
  ctx.save();
  ctx.scale(uiScale, uiScale);
  const w = window.innerWidth / uiScale;
  const h = window.innerHeight / uiScale;


  const stormSeconds = Math.max(0, 20 - matchTime);
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(20, 42, 28, 0.18)";
  ctx.fillRect(w / 2 - 250, 205, 500, 34);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 17px Arial";
  ctx.fillText(
    stormSeconds > 0
      ? `STORM EYE SHRINKS IN ${Math.ceil(stormSeconds)} Seconds`
      : "STORM EYE IS SHRINKING",
    w / 2,
    228
  );
  ctx.fillStyle = "#e53fd7";
  ctx.fillText(`${Math.ceil(stormSeconds)}s`, w / 2 + 198, 228);

  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(10, 18, 30, 0.72)";
  ctx.fillRect(18, h - 94, 315, 76);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 12px Arial";
  ctx.fillText("SHIELD", 32, h - 58);
  ctx.fillText("HEALTH", 32, h - 28);
  ctx.fillStyle = "#2e9ef2";
  ctx.fillRect(96, h - 70, 205 * player.shield / 100, 14);
  ctx.fillStyle = "#65c54d";
  ctx.fillRect(96, h - 40, 205 * player.hp / 100, 14);
  ctx.fillStyle = "#ffe16b";
  ctx.fillRect(96, h - 22, 205 * player.stamina / player.staminaMax, 8);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 23px Arial";
  ctx.fillText("∞", 264, h - 17);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 13px Arial";
  ctx.fillText("", 282, h - 17);

  const slotSize = 58;
  const gap = 8;
  const startX = w - 238;
  const startY = h - 112;
  for (let i = 0; i < 5; i++) {
    const x = startX + i * (slotSize + gap);
    ctx.fillStyle = i === 0 ? "rgba(80, 185, 238, 0.48)" : "rgba(20, 28, 44, 0.74)";
    ctx.fillRect(x, startY, slotSize, slotSize);
    ctx.strokeStyle = i === 0 ? "#9be8ff" : "rgba(255,255,255,0.24)";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, startY + 1, slotSize - 2, slotSize - 2);

    ctx.fillStyle = "#ffffff";
    ctx.font = "900 17px Arial";
    ctx.fillText(i === 0 ? "31" : i === 1 ? "6" : i === 2 ? "16" : "", x + slotSize / 2, startY + 48);
  }

  ctx.fillStyle = "#ffe16b";
  ctx.font = "900 10px Arial";
  ctx.fillText("PICKAXE", startX + 29, h - 38);
  ctx.fillText("WALL", startX + 95, h - 38);
  ctx.fillText("GUN", startX + 161, h - 38);

  if (Math.hypot(player.x - WORLD / 2, player.y - WORLD / 2) > stormRadius) {
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(138, 62, 255, 0.9)";
    ctx.fillRect(w / 2 - 105, 86, 210, 34);
    ctx.fillStyle = "white";
    ctx.font = "900 12px Arial";
    ctx.fillText("RETURN TO THE SAFE ZONE", w / 2, 108);
  }
  ctx.textAlign = "start";
  ctx.restore();
}

function drawBackground() {
  ctx.fillStyle = "#70b8de";
  ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
}

function draw() {
  drawBackground();
  if (state === "menu") {
    drawMenuBackdrop();
  } else if (state === "bus") {
    drawLandingMap();
  } else {
    if (state === "playing" && saveMode) {
      drawSaveTheWorld();
    } else if (state === "playing" && mapOpen) {
      drawInGameMap();
    } else {
      drawWorld();
      if (state === "gliding") {
        drawGlider();
      } else {
        drawHud();
      }
    }
  }
}

function drawMenuBackdrop() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const sunset = ctx.createLinearGradient(0, 0, 0, h);
  sunset.addColorStop(0, "#6a86b8");
  sunset.addColorStop(0.42, "#d9a0aa");
  sunset.addColorStop(0.72, "#7fb2ca");
  sunset.addColorStop(1, "#3d668c");
  ctx.fillStyle = sunset;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = "rgba(255, 219, 163, 0.42)";
  ctx.beginPath();
  ctx.arc(w * 0.68, h * 0.34, 58, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#264b78";
  ctx.beginPath();
  ctx.moveTo(0, h * 0.58);
  ctx.lineTo(w * 0.18, h * 0.48);
  ctx.lineTo(w * 0.35, h * 0.59);
  ctx.lineTo(w * 0.54, h * 0.46);
  ctx.lineTo(w * 0.72, h * 0.58);
  ctx.lineTo(w, h * 0.48);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.fill();

  ctx.fillStyle = "#405d7d";
  ctx.fillRect(0, h * 0.58, w, h * 0.42);

  ctx.fillStyle = "#1f6f83";
  ctx.fillRect(0, h * 0.72, w, h * 0.28);
  ctx.strokeStyle = "rgba(170, 225, 236, 0.32)";
  ctx.lineWidth = 2;
  for (let y = h * 0.74; y < h; y += 28) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  for (let i = 0; i < 9; i++) {
    const treeX = (i * 180 + 80) % w;
    const treeY = h * 0.55;
    ctx.fillStyle = "#7e4c32";
    ctx.fillRect(treeX - 5, treeY - 28, 10, 58);
    ctx.fillStyle = i % 2 ? "#1c744e" : "#2d8e57";
    ctx.beginPath();
    ctx.arc(treeX, treeY - 42, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = "#294c6c";
  ctx.fillRect(w * 0.52, h * 0.48, w * 0.24, h * 0.18);
  ctx.fillStyle = "#e39aa4";
  ctx.fillRect(w * 0.54, h * 0.50, w * 0.20, h * 0.12);
  ctx.fillStyle = "#f0c2a4";
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(w * (0.56 + i * 0.06), h * 0.51, 20, 48);
  }

  ctx.fillStyle = "#b8e8f4";
  ctx.beginPath();
  ctx.ellipse(w * 0.52, h * 0.88, 180, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#48a9c1";
  ctx.beginPath();
  ctx.ellipse(w * 0.52, h * 0.882, 150, 16, 0, 0, Math.PI * 2);
  ctx.fill();
}


function frame(time) {
  const dt = Math.min(0.033, (time - lastTime) / 1000 || 0);
  lastTime = time;
  const mobileControls = document.getElementById("mobileControls");
  if (mobileControls) {
    mobileControls.hidden = state !== "playing" && state !== "gliding";
  }
  const mobileAction = document.getElementById("mobileWall");
  if (mobileAction) {
    if (saveMode) {
      mobileAction.textContent = "UPGRADE";
      mobileAction.setAttribute("aria-label", "Upgrade nearby turret");
    } else {
      mobileAction.textContent = "WALL";
      mobileAction.setAttribute("aria-label", "Place wall");
    }
  }
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

window.addEventListener("resize", resize);
window.addEventListener("keydown", (event) => {
  keys.add(event.code);
  if (event.code === "KeyR" && state === "playing") reload();
  if (event.code === "KeyE" && state === "playing" && saveMode && !event.repeat) {
    upgradeNearbyTurret();
  }
  if (event.code === "KeyQ" && state === "playing" && !saveMode && !event.repeat) {
    placeWallAt(camera.x + mouse.x, camera.y + mouse.y);
  }
  if (event.code === "KeyC" && state === "playing" && !event.repeat) {
    autoWallOrientation = true;
    getCursorWallPlacement(camera.x + mouse.x, camera.y + mouse.y);
  }
  if (event.code === "KeyM" && state === "playing" && !event.repeat) {
    mapOpen = !mapOpen;
    mouse.down = false;
  }
  if (event.code === "Escape" && state === "playing" && !event.repeat) {
    if (escapeMenuOpen) {
      closeEscapeMenu();
    } else {
      openEscapeMenu();
    }
  }
  if (event.code === "Escape" && state === "menu" && !event.repeat) {
    if (escapeMenuOpen) {
      closeEscapeMenu();
    } else {
      openEscapeMenu();
    }
  }
  if (event.code === "Space" && state === "bus") {
    event.preventDefault();
    jumpFromBus();
  }
  if (event.code === "Escape" && state === "bus") {
    state = "menu";
    playButton.disabled = false;
    playButton.removeAttribute("aria-disabled");
    mapPanel.classList.add("hidden");
    menu.classList.remove("hidden");
    startLobbyMusic();
  }
});
window.addEventListener("keyup", (event) => keys.delete(event.code));
resumeButton.addEventListener("click", closeEscapeMenu);
silenceButton.addEventListener("click", () => setGameMuted(!gameMuted));
escapeLobbyButton.addEventListener("click", returnToLobbyFromEscapeMenu);
const mobileMenuButton = document.getElementById("mobileMenuButton");
if (mobileMenuButton) {
  mobileMenuButton.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    if (state === "bus") {
      state = "menu";
      playButton.disabled = false;
      playButton.removeAttribute("aria-disabled");
      mapPanel.classList.add("hidden");
      menu.classList.remove("hidden");
      startLobbyMusic();
      return;
    }
    if (escapeMenuOpen) {
      closeEscapeMenu();
    } else {
      openEscapeMenu();
    }
  });
}
function unlockLobbyMusic() {
  if (!lobbyMusicEnabled) return;
  lobbyMusicUnlocked = true;
  lobbyMusic.muted = false;
  updateMusicToggle();
  startLobbyMusic();
}

function handlePointerUnlock(event) {
  if (event.target instanceof Element && event.target.closest("#musicToggle")) return;
  unlockLobbyMusic();
}

function handleKeyUnlock(event) {
  if (event.target instanceof Element && event.target.closest("#musicToggle")) return;
  enterMobileFullscreen();
  unlockLobbyMusic();
}

function isMobileBrowser() {
  return window.matchMedia("(pointer: coarse)").matches ||
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

function enterMobileFullscreen() {
  if (!isMobileBrowser() || document.fullscreenElement) return;
  const root = document.documentElement;
  const requestFullscreen = root.requestFullscreen ||
    root.webkitRequestFullscreen ||
    root.msRequestFullscreen;
  if (!requestFullscreen) return;

  const result = requestFullscreen.call(root);
  if (result && typeof result.catch === "function") {
    result.catch(() => {});
  }
}

function handleMobileFullscreen(event) {
  enterMobileFullscreen();
  handlePointerUnlock(event);
}

enterMobileFullscreen();
window.addEventListener("pointerdown", handleMobileFullscreen, { passive: true });
window.addEventListener("keydown", handleKeyUnlock);
window.addEventListener("touchstart", handleMobileFullscreen, { passive: true });
canvas.addEventListener("mousemove", (event) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = event.clientX - rect.left;
  mouse.y = event.clientY - rect.top;
});
canvas.addEventListener("mousedown", (event) => {
  if (event.button === 2) {
    event.preventDefault();
    swingPickaxe();
    return;
  }
  if (state === "bus") {
    return;
  }
  mouse.down = true;
});
window.addEventListener("mouseup", () => {
  mouse.down = false;
});
let mobileAimPointerId = null;
function updateMobileAim(event) {
  if (event.pointerId !== mobileAimPointerId) return;
  const rect = canvas.getBoundingClientRect();
  mouse.x = event.clientX - rect.left;
  mouse.y = event.clientY - rect.top;
}
canvas.addEventListener("pointerdown", (event) => {
  if (event.pointerType !== "touch") return;
  if (state !== "playing" && state !== "gliding") return;
  mobileAimPointerId = event.pointerId;
  canvas.setPointerCapture(event.pointerId);
  updateMobileAim(event);
  mouse.down = true;
  event.preventDefault();
});
canvas.addEventListener("pointermove", (event) => {
  if (event.pointerType !== "touch") return;
  if (event.pointerId !== mobileAimPointerId) return;
  updateMobileAim(event);
  event.preventDefault();
});
canvas.addEventListener("pointerup", (event) => {
  if (event.pointerType !== "touch" || event.pointerId !== mobileAimPointerId) return;
  updateMobileAim(event);
  mobileAimPointerId = null;
  mouse.down = false;
  if (canvas.hasPointerCapture(event.pointerId)) {
    canvas.releasePointerCapture(event.pointerId);
  }
});
canvas.addEventListener("pointercancel", (event) => {
  if (event.pointerId !== mobileAimPointerId) return;
  mobileAimPointerId = null;
  mouse.down = false;
});
const mobileJoystick = document.getElementById("mobileJoystick");
const mobileJoystickKnob = document.getElementById("mobileJoystickKnob");
if (mobileJoystick && mobileJoystickKnob) {
  const joystickKeys = ["KeyW", "KeyA", "KeyS", "KeyD"];

  function resetMobileJoystick() {
    for (const code of joystickKeys) keys.delete(code);
    mobileJoystickKnob.style.transform = "translate(-50%, -50%)";
  }

  function updateMobileJoystick(event) {
    const rect = mobileJoystick.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    let dx = event.clientX - centerX;
    let dy = event.clientY - centerY;
    const maxDistance = (rect.width - mobileJoystickKnob.offsetWidth) / 2;
    const distance = Math.hypot(dx, dy);
    if (distance > maxDistance) {
      dx = dx / distance * maxDistance;
      dy = dy / distance * maxDistance;
    }

    mobileJoystickKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    for (const code of joystickKeys) keys.delete(code);

    if (dy < -10) keys.add("KeyW");
    if (dy > 10) keys.add("KeyS");
    if (dx < -10) keys.add("KeyA");
    if (dx > 10) keys.add("KeyD");
  }

  mobileJoystick.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    event.stopPropagation();
    mobileJoystick.setPointerCapture(event.pointerId);
    updateMobileJoystick(event);
  });
  mobileJoystick.addEventListener("pointermove", (event) => {
    event.stopPropagation();
    if (mobileJoystick.hasPointerCapture(event.pointerId)) updateMobileJoystick(event);
  });
  mobileJoystick.addEventListener("pointerup", (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (mobileJoystick.hasPointerCapture(event.pointerId)) {
      mobileJoystick.releasePointerCapture(event.pointerId);
    }
    resetMobileJoystick();
  });
  mobileJoystick.addEventListener("pointercancel", resetMobileJoystick);
  window.addEventListener("blur", resetMobileJoystick);
}
const mobileWall = document.getElementById("mobileWall");
if (mobileWall) {
  mobileWall.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    if (state === "playing" && saveMode) {
      upgradeNearbyTurret();
    } else if (state === "playing" && !saveMode) {
      placeWallAt(camera.x + mouse.x, camera.y + mouse.y);
    }
  });
}
const mobilePickaxe = document.getElementById("mobilePickaxe");
if (mobilePickaxe) {
  mobilePickaxe.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    const targets = saveMode ? saveEnemies : bots;
    let nearest = null;
    let nearestDistance = 105;
    for (const target of targets) {
      const distance = Math.hypot(target.x - player.x, target.y - player.y);
      if (distance < nearestDistance) {
        nearest = target;
        nearestDistance = distance;
      }
    }
    if (nearest) {
      const angle = Math.atan2(nearest.y - player.y, nearest.x - player.x);
      player.weaponAngle = angle;
      swingPickaxe(angle);
    } else {
      swingPickaxe(player.weaponAngle);
    }
  });
}
canvas.addEventListener("contextmenu", (event) => event.preventDefault());
playButton.addEventListener("click", () => {
  if (state === "menu") {
    rollLoadingScreen();
    loadingScreen.classList.remove("hidden");
    playButton.disabled = true;
    startLobbyMusic();
    window.setTimeout(() => {
      stopLobbyMusic();
      loadingScreen.classList.add("hidden");
      if (selectedGameMode === "save-the-world") {
        startSaveTheWorld();
      } else {
        openLandingMap();
      }
    }, 8000);
  }
});
retryButton.addEventListener("click", () => {
  if (state !== "ended") return;
  if (selectedGameMode === "save-the-world") startSaveTheWorld();
  else openLandingMap();
});
lobbyButton.addEventListener("click", () => {
  if (state !== "ended") return;
  result.classList.add("hidden");
  mapPanel.classList.add("hidden");
  glidePanel.classList.add("hidden");
  rollLoadingScreen();
  loadingScreen.classList.remove("hidden");
  lobbyButton.disabled = true;
  window.setTimeout(() => {
    loadingScreen.classList.add("hidden");
    state = "menu";
    mapOpen = false;
    saveMode = false;
    menu.classList.remove("hidden");
    playButton.disabled = false;
    playButton.removeAttribute("aria-disabled");
    lobbyButton.disabled = false;
    lastTime = performance.now();
    startLobbyMusic();
  }, 8000);
});
jumpButton.addEventListener("click", jumpFromBus);
const squadButton = document.getElementById("squadButton");
const modeTitle = document.getElementById("modeTitle");

squadButton.addEventListener("click", () => {
  if (selectedGameMode === "battle-royale") {
    selectedGameMode = "save-the-world";
    modeTitle.textContent = "SAVE THE WORLD";
    squadButton.innerHTML = "Save the World<br /><small>Tower Defense</small>";
  } else {
    selectedGameMode = "battle-royale";
    modeTitle.textContent = "BATTLE ROYALE";
    squadButton.innerHTML = "Battle Royale<br /><small>Solo</small>";
  }
});
const musicToggle = document.getElementById("musicToggle");

function updateMusicToggle() {
  if (!musicToggle) return;
  if (!lobbyMusicEnabled) {
    musicToggle.textContent = "MUSIC OFF";
  } else if (!lobbyMusicUnlocked) {
    musicToggle.textContent = "START MUSIC";
  } else {
    musicToggle.textContent = "MUSIC ON";
  }
  musicToggle.setAttribute("aria-pressed", lobbyMusicEnabled ? "true" : "false");
}

musicToggle.addEventListener("click", () => {
  if (lobbyMusicEnabled && !lobbyMusicUnlocked) {
    unlockLobbyMusic();
    return;
  }

  lobbyMusicEnabled = !lobbyMusicEnabled;
  localStorage.setItem("lobbyMusicEnabled", lobbyMusicEnabled ? "true" : "false");
  if (lobbyMusicEnabled) lobbyMusicUnlocked = true;
  updateMusicToggle();
  if (lobbyMusicEnabled) {
    startLobbyMusic();
  } else {
    lobbyMusic.pause();
  }
});

updateMusicToggle();
const musicVolumeControl = document.getElementById("musicVolume");
if (musicVolumeControl) {
  musicVolumeControl.value = String(Math.round(lobbyMusicVolume * 100));
  musicVolumeControl.addEventListener("input", () => {
    lobbyMusicVolume = Number(musicVolumeControl.value) / 100;
    lobbyMusic.volume = lobbyMusicVolume;
    localStorage.setItem("lobbyMusicVolume", String(Math.round(lobbyMusicVolume * 100)));
  });
}
const shopTab = document.getElementById("shopTab");
const playTab = document.getElementById("playTab");
const shopPanel = document.getElementById("shopPanel");
const equipShopPlayer = document.getElementById("equipShopPlayer");

shopTab.addEventListener("click", () => {
  shopPanel.classList.remove("hidden");
  menu.classList.add("shop-open");
  shopTab.classList.add("active");
  playTab.classList.remove("active");
});

playTab.addEventListener("click", () => {
  shopPanel.classList.add("hidden");
  menu.classList.remove("shop-open");
  playTab.classList.add("active");
  shopTab.classList.remove("active");
});

const equipLifeguardPlayer = document.getElementById("equipLifeguardPlayer");
const equipAnimePlayer = document.getElementById("equipAnimePlayer");
const equipBlockyPlayer = document.getElementById("equipBlockyPlayer");
const equipSchoolgirlPlayer = document.getElementById("equipSchoolgirlPlayer");

function applyEquippedCosmetic(cosmeticId) {
  const lobbyPlayer = document.getElementById("lobbyPlayer");
  const cosmetic = Object.values(cosmetics).find((item) => item.id === cosmeticId) || cosmetics.default;
  equippedCosmeticId = cosmetic.id;
  playerImage.src = cosmetic.game;
  lobbyPlayer.src = cosmetic.lobby;
  lobbyPlayer.classList.toggle("classic-bodyguard", cosmetic.id !== cosmetics.default.id);
  lobbyPlayer.classList.toggle("lifeguard-skin", cosmetic.id === cosmetics.lifeguard.id);
  lobbyPlayer.classList.toggle("anime-skin", cosmetic.id === cosmetics.anime.id);
  lobbyPlayer.classList.toggle("blocky-skin", cosmetic.id === cosmetics.blocky.id);
  lobbyPlayer.classList.toggle("schoolgirl-skin", cosmetic.id === cosmetics.schoolgirl.id);
  equipShopPlayer.textContent = ownedCosmeticIds.has(cosmetics.classic.id)
    ? (cosmetic.id === cosmetics.classic.id ? "UNEQUIP" : "EQUIP") : "BUY";
  equipLifeguardPlayer.textContent = ownedCosmeticIds.has(cosmetics.lifeguard.id)
    ? (cosmetic.id === cosmetics.lifeguard.id ? "UNEQUIP" : "EQUIP") : "BUY";
  equipAnimePlayer.textContent = ownedCosmeticIds.has(cosmetics.anime.id)
    ? (cosmetic.id === cosmetics.anime.id ? "UNEQUIP" : "EQUIP") : "BUY";
  equipBlockyPlayer.textContent = ownedCosmeticIds.has(cosmetics.blocky.id)
    ? (cosmetic.id === cosmetics.blocky.id ? "UNEQUIP" : "EQUIP") : "BUY";
  equipSchoolgirlPlayer.textContent = ownedCosmeticIds.has(cosmetics.schoolgirl.id)
    ? (cosmetic.id === cosmetics.schoolgirl.id ? "UNEQUIP" : "EQUIP") : "BUY";
  equipShopPlayer.closest(".shop-item").classList.toggle("active", cosmetic.id === cosmetics.classic.id);
  equipLifeguardPlayer.closest(".shop-item").classList.toggle("active", cosmetic.id === cosmetics.lifeguard.id);
  equipAnimePlayer.closest(".shop-item").classList.toggle("active", cosmetic.id === cosmetics.anime.id);
  equipBlockyPlayer.closest(".shop-item").classList.toggle("active", cosmetic.id === cosmetics.blocky.id);
  equipSchoolgirlPlayer.closest(".shop-item").classList.toggle("active", cosmetic.id === cosmetics.schoolgirl.id);
  localStorage.setItem("equippedCosmeticId", equippedCosmeticId);
}

function saveOwnedCosmetics() {
  const ids = [...ownedCosmeticIds];
  localStorage.setItem("ownedCosmetics", JSON.stringify(ids));
  localStorage.setItem("ownedCosmeticIds", JSON.stringify(ids));
}

function setShopStatus(message) {
  const shopStatus = document.getElementById("shopStatus");
  if (shopStatus) shopStatus.textContent = message;
}

function handleCosmeticButton(cosmetic) {
  if (!ownedCosmeticIds.has(cosmetic.id)) {
    if (currencyBalance < cosmetic.price) {
      setShopStatus(`Not enough gold: ${cosmetic.name} costs ${cosmetic.price}.`);
      return;
    }
    currencyBalance -= cosmetic.price;
    ownedCosmeticIds.add(cosmetic.id);
    saveCurrency();
    saveOwnedCosmetics();
    setShopStatus(`Purchased ${cosmetic.name}.`);
  } else if (equippedCosmeticId === cosmetic.id) {
    applyEquippedCosmetic(cosmetics.default.id);
    setShopStatus(`${cosmetic.name} unequipped.`);
    return;
  }
  applyEquippedCosmetic(cosmetic.id);
  if (ownedCosmeticIds.has(cosmetic.id)) setShopStatus(`${cosmetic.name} equipped.`);
}

equipShopPlayer.addEventListener("click", () => handleCosmeticButton(cosmetics.classic));
equipLifeguardPlayer.addEventListener("click", () => handleCosmeticButton(cosmetics.lifeguard));
equipAnimePlayer.addEventListener("click", () => handleCosmeticButton(cosmetics.anime));
equipBlockyPlayer.addEventListener("click", () => handleCosmeticButton(cosmetics.blocky));
equipSchoolgirlPlayer.addEventListener("click", () => handleCosmeticButton(cosmetics.schoolgirl));

applyEquippedCosmetic(equippedCosmeticId);

resize();
player = createPlayer();
startLobbyMusic();
requestAnimationFrame(frame);
