import {
  loadSave,
  persistSave,
  exportSavePayload,
  sanitizeImportedSave,
  addTombstone,
  getMedalForTime,
  computeStarRating,
  computeCityStars,
  ensureDailyQuests,
  getQuestDef,
  ACHIEVEMENTS,
  formatTime,
  getDailyCursedModifier,
  clampPlayerSpeed,
  normalizeDifficulty,
} from './storage.js';
import { SoundEngine } from './audio.js?v=meme1';
import { OUTFITS, getOutfitById, isPaidOutfit } from './outfits.js';
import {
  LEVEL_META,
  THEME_ORDER,
  buildLevelData,
  buildDemoLevel,
  applyEasyLevelReduction,
  createEndlessLevel,
  appendEndlessChunk,
  getEndlessTier,
} from './levels.js?v=snazzy1';
import { createCharacterState, triggerSquash, applySpringWobble, drawCharacter } from './character.js';
import { renderWorld } from './renderer.js?v=meme1';
import { GraphicsAssets } from './graphics.js';
import { CloudSaveService, OWNER_EMAIL } from './cloud.js?v=credits2';

// Physics constants (tuned for comfortable, readable control — not overly fast!)
const BASE_GRAVITY = 1650;
const RUN_SPEED = 275;
const GROUND_ACCEL = 1750;
const GROUND_FRICTION = 1950;
const ICE_ACCEL = 490;
const ICE_FRICTION = 190;
const AIR_ACCEL = 1220;
const JUMP_VY = -630;
const COYOTE_TIME = 0.12;
const JUMP_BUFFER = 0.12;
const MAX_HP = 100;
const FIXED_DT = 1 / 60;
const MAX_PARTICLES = 150;
const QUALITY_PARTICLE_CAP = { low: 30, medium: 80, high: 150 };
const MAX_CALLOUTS = 16;

const WIN_VERDICTS = [
  'JALWA HAI HAMARA! Pure legend.',
  'SHABAASH BETA, BOHOT BADHIYA!',
  'MIRACLE! MIRACLE! Barely survived!',
  'Physics filed a formal complaint.',
  'Style points: 1,000,000 / 10.',
  'Zero dignity lost. Okay maybe 30%.',
  'OG Wobble Legend — engineering failed!',
];

const LOW_HP_VERDICT = 'MAUT KO CHHU KE TAKK SE WAPAS! (1 PX hero!)';

const DEATH_CAPTIONS = [
  'ARRE BHAI BHAI BHAI!',
  'GAME KHATAM, TATA, BYE-BYE!',
  'SKILL ISSUE',
  'KYUN NAHI HO RAHI JUMPING?',
  'ABBA NAHI MANENGE',
  'ARRE DEVA!',
  'BRO THOUGHT HE COULD FLY',
  'YE TOH HADD HO GAYI',
  'EMOTIONAL DAMAGE',
  'KAUN HAI YE LOG?!',
  'TOUCH GRASS',
  'CLIP THAT',
];

const FAIL_CAUSES = {
  hammer: { cause: 'Cause: Hammer ne seedha orbit bhej diya!', tomb: 'Arre deva! Hammer!' },
  banana: { cause: 'Cause: Kela ne aukat dikha di (Banana Slip)', tomb: 'Phisal gaya bechara' },
  ball: { cause: 'Cause: Unlicensed Rolling Sphere', tomb: 'Seh lenge thoda...' },
  cart: { cause: 'Cause: Rogue Shopping Cart ne uda diya!', tomb: 'Cart se takkar' },
  cone: { cause: 'Cause: Traffic Cone se 1v1 haar gaya!', tomb: 'Cone ne hara diya' },
  puddle: { cause: 'Cause: Kabootar (Pigeon) Ambush!', tomb: 'Pigeon ne prank kiya' },
  pit: { cause: 'Cause: Thik hai bhai, chalta hu (Fell in Pit)', tomb: 'Tata bye-bye!' },
  wall: { cause: 'Cause: Deewar se sidha DHADAAAM!', tomb: 'Wall bounce fail' },
};

const SVG_SFX_ON = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 5.2a9.5 9.5 0 0 1 0 13.6"/></svg>';
const SVG_SFX_OFF = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>';
const SVG_MUSIC_ON = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3" fill="currentColor"/><circle cx="18" cy="16" r="3" fill="currentColor"/></svg>';
const SVG_MUSIC_OFF = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/><line x1="3" y1="3" x2="21" y2="21"/></svg>';
const SVG_PLAY_MINI = '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" style="vertical-align:-1px"><path d="M6 4l15 8-15 8z"/></svg>';

// DOM refs
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const previewCanvas = document.getElementById('preview-canvas');
const previewCtx = previewCanvas.getContext('2d');

const hud = document.getElementById('hud');
const hudModeBadge = document.getElementById('hud-mode-badge');
const hudHealthWrap = document.getElementById('hud-health-wrap');
const hudHealthFill = document.getElementById('hud-health-fill');
const hudHealthLabel = document.getElementById('hud-health-label');
const hudArmorPill = document.getElementById('hud-armor-pill');
const hudSqueakyPill = document.getElementById('hud-squeaky-pill');
const hudProgressWrap = document.getElementById('hud-progress-wrap');
const hudProgressFill = document.getElementById('hud-progress-fill');
const hudProgressRunner = document.getElementById('hud-progress-runner');
const hudProgressText = document.getElementById('hud-progress-text');
const hudTimerWrap = document.getElementById('hud-timer-wrap');
const hudTimerText = document.getElementById('hud-timer-text');
const hudDistanceWrap = document.getElementById('hud-distance-wrap');
const hudDistanceText = document.getElementById('hud-distance-text');
const hudTierTag = document.getElementById('hud-tier-tag');
const hudCoinsText = document.getElementById('hud-coins-text');
const chaosToast = document.getElementById('chaos-toast');
const chaosToastChain = document.getElementById('chaos-toast-chain');
const chaosToastClout = document.getElementById('chaos-toast-clout');
const fpsSuggestToast = document.getElementById('fps-suggest-toast');
const fpsSuggestTarget = document.getElementById('fps-suggest-target');

const perfOverlay = document.getElementById('perf-overlay');
const perfFpsEl = document.getElementById('perf-fps');
const perfMsEl = document.getElementById('perf-ms');
const perfEntEl = document.getElementById('perf-entities');
const perfMetaEl = document.getElementById('perf-meta');

const touchControls = document.getElementById('touch-controls');
const screenTitle = document.getElementById('screen-title');
const screenModes = document.getElementById('screen-modes');
const screenWardrobe = document.getElementById('screen-wardrobe');
const screenPause = document.getElementById('screen-pause');
const screenWin = document.getElementById('screen-win');
const screenFail = document.getElementById('screen-fail');
const screenIntro = document.getElementById('screen-intro');
const screenQuests = document.getElementById('screen-quests');
const screenTrophies = document.getElementById('screen-trophies');
const achToast = document.getElementById('achievement-toast');
const achToastEmoji = document.getElementById('ach-toast-emoji');
const achToastTitle = document.getElementById('ach-toast-title');
const rotateHint = document.getElementById('rotate-hint');
const screenSnazzyPopup = document.getElementById('screen-snazzy-popup');
const snazzyStepAsk = document.getElementById('snazzy-step-ask');
const snazzyStepCelebrate = document.getElementById('snazzy-step-celebrate');
const screenAuthGate = document.getElementById('screen-auth-gate');
const screenDemoDone = document.getElementById('screen-demo-done');
const demoBanner = document.getElementById('demo-banner');
const demoStepPill = document.getElementById('demo-step-pill');
const demoGoalText = document.getElementById('demo-goal-text');
const gateCloudStatus = document.getElementById('gate-cloud-status');
const btnTitleAuth = document.getElementById('btn-title-auth');
const screenAdmin = document.getElementById('screen-admin');
const btnOpenAdmin = document.getElementById('btn-open-admin');
const screenCredits = document.getElementById('screen-credits');
const creditsRoll = document.getElementById('credits-roll');
const btnWinCredits = document.getElementById('btn-win-credits');
const pauseSpeedSlider = document.getElementById('pause-speed-slider');
const pauseSpeedVal = document.getElementById('pause-speed-val');

// Save, Cloud Save, Audio, Textures & Daily Curse
const save = loadSave();
ensureDailyQuests(save);
const cloud = new CloudSaveService();
function saveLocalAndCloud(s) {
  persistSave(s);
  cloud.schedulePush(s);
}
function haptic(pattern) {
  if (!save.hapticsEnabled) return;
  try { navigator.vibrate?.(pattern); } catch { /* unsupported (e.g. iOS Safari) */ }
}
const sound = new SoundEngine(save.sfxMuted, save.musicMuted);
const dailyCurse = getDailyCursedModifier();
const graphicsAssets = new GraphicsAssets(ctx);

// Object pools for zero per-frame GC spikes
const particlePool = [];
const activeParticles = [];
for (let i = 0; i < MAX_PARTICLES; i++) {
  particlePool.push({ x: 0, y: 0, vx: 0, vy: 0, size: 4, color: '#fff', life: 0, maxLife: 1, gravity: 0, rot: 0, vrot: 0, shape: 'circle' });
}

const calloutPool = [];
const activeCallouts = [];
for (let i = 0; i < MAX_CALLOUTS; i++) {
  calloutPool.push({ x: 0, y: 0, vy: 0, text: '', color: '#fde047', size: 24, life: 0, maxLife: 1, angle: 0 });
}

// Dev-only perf overlay flag (off by default in production; toggle with ?perf=1 or backtick `)
let perfOverlayEnabled = (() => {
  try {
    return new URLSearchParams(window.location.search).get('perf') === '1';
  } catch {
    return false;
  }
})();
perfOverlay.classList.toggle('hidden', !perfOverlayEnabled);

// Performance monitor state
const perf = {
  frames: 0,
  elapsed: 0,
  curFps: 60,
  avgFps: 60,
  lastFrameMs: 16.7,
  lowFpsStreak: 0,
  suggestDismissed: false,
  suggestedQuality: 'medium',
  dpr: 1,
};

// Game State
const game = {
  screen: 'title',
  mode: 'city',
  pickerMode: 'city',
  levelIndex: 0,
  level: buildLevelData(0),
  player: null,
  hp: MAX_HP,
  runCoins: 0,
  runClout: 0,
  runSlips: 0,
  levelCoinTotal: 1,
  bonks: 0,
  falls: 0,
  rotateDismissed: false,
  elapsed: 0,
  distance: 0,
  time: 0,
  hitstop: 0,
  damageFlash: 0,
  armorFlash: 0,
  soapBubbleTimer: 0,
  playerHasActed: false,
  authMode: 'pending', // pending | guest | cloud
  isDemoRun: false,
  deathFreeze: { timer: 0, duration: 1.55, caption: 'SKILL ISSUE', reason: '', pendingFailAfter: false },
  chaosChain: [],
  chaosTimer: 0,
  chaosToastTimer: 0,
  lastShareSummary: null,
  camera: { x: 260, y: 240, zoom: 1, shake: 0 },
  ghostRecording: [],
  ghostRecordTimer: 0,
  ghostPlayback: null,
  respawnPoint: { x: 110, y: 390 },
  wardrobeSelected: save.equippedOutfit,
  returnScreenFromModal: 'title',
  demoMode: true,
  demoRespawnTimer: 0,
  viewportW: window.innerWidth,
  viewportH: window.innerHeight,
  captionCursor: 0,
};

// Input state
const input = { left: false, right: false, jumpHeld: false, jumpPressed: false };
const keys = new Set();
const touchPointers = { left: new Set(), right: new Set(), jump: new Set() };

function getQuality() {
  return (save.quality === 'low' || save.quality === 'medium' || save.quality === 'high') ? save.quality : 'high';
}

function activeCurse() {
  return (!game.demoMode && save.cursedEnabled) ? dailyCurse : null;
}

function getCurrentGravity() {
  const c = activeCurse();
  return c && c.id === 'lowgrav' ? BASE_GRAVITY * 0.58 : BASE_GRAVITY;
}

function getCombinedTombstones() {
  const bot = game.level.botTombstones || [];
  const saved = (game.level.id !== 'endless' && save.tombstones[game.level.id]) || [];
  return [...bot, ...saved];
}

// ==================== INIT & RESIZE ====================
function resizeCanvas() {
  const q = getQuality();
  const maxDpr = q === 'low' ? (window.innerWidth >= 1200 ? 1.0 : 1.5) : (q === 'medium' ? 1.5 : 2.0);
  perf.dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  game.viewportW = window.innerWidth;
  game.viewportH = window.innerHeight;
  canvas.width = Math.floor(game.viewportW * perf.dpr);
  canvas.height = Math.floor(game.viewportH * perf.dpr);
  ctx.setTransform(perf.dpr, 0, 0, perf.dpr, 0, 0);
  updateRotateHint();
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function updateRotateHint() {
  if (!rotateHint) return;
  const isPortraitNarrow = window.innerWidth <= 560 && window.innerHeight > window.innerWidth;
  rotateHint.classList.toggle('hidden', game.rotateDismissed || !isPortraitNarrow || game.screen !== 'playing');
}

function updateQualityUI() {
  const q = getQuality();
  const label = q === 'high' ? 'HIGH' : q === 'medium' ? 'MED' : 'LOW';
  ['btn-hud-gfx', 'btn-title-gfx'].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = label;
    el.classList.toggle('low', q === 'low');
    el.classList.toggle('medium', q === 'medium');
  });
  document.querySelectorAll('[data-quality-btn]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.qualityBtn === q);
  });
}

function setQuality(q) {
  if (q !== 'low' && q !== 'medium' && q !== 'high') return;
  save.quality = q;
  perf.lowFpsStreak = 0;
  fpsSuggestToast.classList.add('hidden');
  saveLocalAndCloud(save);
  resizeCanvas();
  updateQualityUI();
}

function cycleQuality() {
  sound.unlock();
  sound.playClick();
  const order = ['high', 'medium', 'low'];
  const next = order[(order.indexOf(getQuality()) + 1) % order.length];
  setQuality(next);
}

const SPEED_CYCLE = [0.7, 0.85, 1.0, 1.2, 1.4];

function formatSpeed(val) {
  const s = clampPlayerSpeed(val);
  return `${s % 1 === 0 ? s.toFixed(1) : String(s).replace(/0$/, '')}×`;
}

function updateSpeedUI() {
  const s = clampPlayerSpeed(save.playerSpeed);
  const label = formatSpeed(s);
  ['btn-hud-speed', 'btn-title-speed'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.textContent = label;
  });
  if (pauseSpeedVal) pauseSpeedVal.textContent = label;
  if (pauseSpeedSlider) pauseSpeedSlider.value = String(s);
  document.querySelectorAll('[data-speed-preset]').forEach((btn) => {
    const pv = Number(btn.dataset.speedPreset);
    btn.classList.toggle('active', Math.abs(pv - s) < 0.04);
  });
}

function setPlayerSpeed(val) {
  save.playerSpeed = clampPlayerSpeed(val);
  saveLocalAndCloud(save);
  updateSpeedUI();
}

function cyclePlayerSpeed() {
  sound.unlock();
  sound.playClick();
  const cur = clampPlayerSpeed(save.playerSpeed);
  let idx = SPEED_CYCLE.findIndex((v) => v > cur + 0.02);
  if (idx === -1) idx = 0;
  setPlayerSpeed(SPEED_CYCLE[idx]);
}

function getDifficulty() {
  return normalizeDifficulty(save.difficulty);
}

function isHardMode() {
  return getDifficulty() === 'hard';
}

function updateDifficultyUI() {
  const diff = getDifficulty();
  const hard = diff === 'hard';
  const hudBtn = document.getElementById('btn-hud-diff');
  if (hudBtn) {
    hudBtn.textContent = hard ? 'HARD' : 'EASY';
    hudBtn.classList.toggle('hard', hard);
    hudBtn.title = hard
      ? 'Difficulty: HARD (faster hazards, heavy damage) — click to switch'
      : 'Difficulty: EASY (low difficulty, calmer hazards) — click to switch';
  }
  document.querySelectorAll('[data-difficulty-btn]').forEach((btn) => {
    const active = btn.dataset.difficultyBtn === diff;
    btn.classList.toggle('active', active);
    if (btn.classList.contains('chip')) {
      btn.classList.toggle('chip-active', active);
    }
  });
}

function setDifficulty(val) {
  save.difficulty = normalizeDifficulty(val);
  saveLocalAndCloud(save);
  updateDifficultyUI();
}

function toggleDifficulty() {
  sound.unlock();
  sound.playClick();
  setDifficulty(isHardMode() ? 'easy' : 'hard');
}

function isTouchLikely() {
  return window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window || window.innerWidth <= 820;
}

function updateAudioIcons() {
  const sfxHtml = save.sfxMuted ? SVG_SFX_OFF : SVG_SFX_ON;
  const musHtml = save.musicMuted ? SVG_MUSIC_OFF : SVG_MUSIC_ON;
  const sfxIds = ['btn-mute', 'btn-title-sfx'];
  sfxIds.forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = sfxHtml;
    el.classList.toggle('is-muted', save.sfxMuted);
    el.classList.toggle('is-on', !save.sfxMuted);
    el.title = save.sfxMuted ? 'SFX: OFF (click to turn ON)' : 'SFX: ON (click to mute)';
  });
  const musEl = document.getElementById('btn-title-music');
  if (musEl) {
    musEl.innerHTML = musHtml;
    musEl.classList.toggle('is-muted', save.musicMuted);
    musEl.classList.toggle('is-on', !save.musicMuted);
    musEl.title = save.musicMuted ? 'Music: OFF (click to turn ON)' : 'Music: ON (click to turn OFF)';
  }
  const pMus = document.getElementById('btn-pause-music');
  if (pMus) {
    pMus.textContent = save.musicMuted ? 'Music: OFF' : 'Music: ON';
    pMus.classList.toggle('is-muted', save.musicMuted);
    pMus.classList.toggle('is-on', !save.musicMuted);
  }
  const pSfx = document.getElementById('btn-pause-sfx');
  if (pSfx) {
    pSfx.textContent = save.sfxMuted ? 'SFX: OFF' : 'SFX: ON';
    pSfx.classList.toggle('is-muted', save.sfxMuted);
    pSfx.classList.toggle('is-on', !save.sfxMuted);
  }
  const pHap = document.getElementById('btn-pause-haptics');
  if (pHap) {
    pHap.textContent = save.hapticsEnabled ? 'Vibe: ON' : 'Vibe: OFF';
    pHap.classList.toggle('is-muted', !save.hapticsEnabled);
    pHap.classList.toggle('is-on', save.hapticsEnabled);
  }
}

function updateCursedUI() {
  const pill = document.getElementById('btn-toggle-cursed');
  document.getElementById('title-cursed-emoji').textContent = dailyCurse.emoji;
  document.getElementById('title-cursed-text').textContent = `CURSE: ${dailyCurse.name}`;
  document.getElementById('title-cursed-state').textContent = save.cursedEnabled ? 'ON • 1.5×' : 'OFF';
  pill.classList.toggle('off', !save.cursedEnabled);
  document.getElementById('modes-cursed-banner').textContent = save.cursedEnabled
    ? `${dailyCurse.emoji} Today's Curse ON: ${dailyCurse.name} — ${dailyCurse.desc}`
    : `Today's Curse OFF (${dailyCurse.name})`;
}

function updateCoinDisplays() {
  document.getElementById('title-bank-coins').textContent = save.coins;
  document.getElementById('wardrobe-bank-coins').textContent = save.coins;
  hudCoinsText.textContent = save.coins + game.runCoins + Math.floor(game.runClout / 10);
}

// ==================== OBJECT POOL HELPERS ====================
function clearPools() {
  while (activeParticles.length) particlePool.push(activeParticles.pop());
  while (activeCallouts.length) calloutPool.push(activeCallouts.pop());
}

function spawnParticles(x, y, count, opts = {}) {
  const q = getQuality();
  const cap = QUALITY_PARTICLE_CAP[q] || 80;
  const actualCount = q === 'low' ? Math.max(1, Math.ceil(count * 0.45)) : count;
  const colors = opts.colors || ['#fde047', '#ff5d6c', '#38bdf8', '#4ade80'];
  for (let i = 0; i < actualCount; i++) {
    let pt;
    if (activeParticles.length >= cap) {
      // Recycle oldest active particle in-place (zero allocation, respects quality cap)
      pt = activeParticles.shift();
    } else {
      pt = particlePool.pop() || activeParticles.shift();
    }
    if (!pt) break;
    const ang = opts.angle !== undefined
      ? opts.angle + (Math.random() - 0.5) * (opts.spread || 1.4)
      : Math.random() * Math.PI * 2;
    const spd = (opts.minSpeed || 80) + Math.random() * ((opts.maxSpeed || 280) - (opts.minSpeed || 80));
    pt.x = x;
    pt.y = y;
    pt.vx = Math.cos(ang) * spd;
    pt.vy = Math.sin(ang) * spd - (opts.lift || 60);
    pt.size = (opts.size || 5) + Math.random() * 4;
    pt.color = colors[i % colors.length];
    pt.maxLife = opts.life || 0.72;
    pt.life = (opts.life || 0.55) + Math.random() * 0.25;
    pt.gravity = opts.gravity ?? 520;
    pt.rot = Math.random() * Math.PI * 2;
    pt.vrot = (Math.random() - 0.5) * 10;
    pt.shape = opts.shape || 'circle';
    activeParticles.push(pt);
  }
}

function spawnRing(x, y, size = 28, color = '#fde047') {
  const cap = QUALITY_PARTICLE_CAP[getQuality()] || 80;
  const pt = activeParticles.length >= cap ? activeParticles.shift() : (particlePool.pop() || activeParticles.shift());
  if (!pt) return;
  pt.x = x; pt.y = y; pt.vx = 0; pt.vy = 0;
  pt.size = size; pt.color = color; pt.life = 0.32; pt.maxLife = 0.32;
  pt.gravity = 0; pt.rot = 0; pt.vrot = 0; pt.shape = 'ring';
  activeParticles.push(pt);
}

function spawnCallout(x, y, text, color = '#fde047', size = 26) {
  // Never spam floating reaction text over the Title screen hero or SAFE-ISH sign!
  if (game.demoMode || game.screen === 'title') return;
  let sy = y;
  for (let i = 0; i < activeCallouts.length; i++) {
    const ex = activeCallouts[i];
    if (Math.abs(ex.x - x) < 120 && Math.abs(ex.y - sy) < 34) sy -= 34;
  }
  let c = calloutPool.pop() || activeCallouts.shift();
  if (!c) return;
  c.x = x; c.y = sy; c.vy = -68; c.text = text; c.color = color;
  c.size = size; c.life = 0.85; c.maxLife = 0.85;
  c.angle = (Math.random() - 0.5) * 0.18;
  activeCallouts.push(c);
}

function spawnConfettiBurst(x, y, count = 48) {
  spawnParticles(x, y, count, {
    colors: ['#ff5d6c', '#fde047', '#38bdf8', '#4ade80', '#a78bfa', '#fb923c'],
    minSpeed: 140, maxSpeed: 480, lift: 220, size: 5, life: 1.35, gravity: 340, shape: 'confetti',
  });
}

// ==================== LEVEL START / RESET ====================
function computeBaseZoom() {
  if (game.viewportW < 520) return 0.72;
  if (game.viewportW < 820) return 0.84;
  return 1.0;
}

function computeDemoCameraY(playerY) {
  // Position world ground nicely below the compact title dock so hero, coins & SAFE-ISH sign are never covered!
  return game.viewportH < 520 ? playerY - 95 : playerY - 145;
}

function loadDemoScene() {
  game.demoMode = true;
  game.level = buildLevelData(0);
  game.player = createCharacterState(game.level.spawn.x, game.level.spawn.y);
  game.respawnPoint = { ...game.level.spawn };
  clearPools();
  game.damageFlash = 0;
  game.armorFlash = 0;
  game.deathFreeze.timer = 0;
  game.deathFreeze.pendingFailAfter = false;
  game.hp = MAX_HP;
  game.camera.x = game.player.x + 210;
  game.camera.y = computeDemoCameraY(game.player.y);
  game.camera.zoom = computeBaseZoom();
  game.camera.shake = 0;
  chaosToast.classList.add('hidden');
  sound.stopMemeClip();
}

function getDefaultBackupText() {
  return cloud.user
    ? 'Synced to your Cloud Save account.'
    : 'Session-only as Guest. Sign in for Cloud Save.';
}

function startDemo() {
  sound.unlock();
  sound.stopMemeClip();
  sound.playClick();
  game.demoMode = false;
  game.isDemoRun = true;
  game.mode = 'demo';
  game.levelIndex = 0;
  game.level = buildDemoLevel();
  game.player = createCharacterState(game.level.spawn.x, game.level.spawn.y);
  game.respawnPoint = { ...game.level.spawn };
  game.hp = MAX_HP;
  game.runCoins = 0;
  game.runClout = 0;
  game.runSlips = 0;
  game.levelCoinTotal = Math.max(1, game.level.coins.reduce((sum, c) => sum + (c.big ? 5 : 1), 0));
  game.bonks = 0;
  game.falls = 0;
  game.elapsed = 0;
  game.distance = 0;
  game.hitstop = 0;
  game.damageFlash = 0;
  game.armorFlash = 0;
  game.playerHasActed = false;
  game.deathFreeze.timer = 0;
  game.deathFreeze.pendingFailAfter = false;
  game.chaosChain.length = 0;
  game.chaosTimer = 0;
  game.chaosToastTimer = 0;
  game.ghostRecording = [];
  game.ghostRecordTimer = 0;
  game.ghostPlayback = null;
  clearPools();
  game.camera.x = game.player.x + 170;
  game.camera.y = game.player.y - 45;
  game.camera.zoom = computeBaseZoom();
  game.camera.shake = 0;
  chaosToast.classList.add('hidden');
  setBackupStatus(getDefaultBackupText());
  clearInputs();
  setScreen('playing');
  updateHudVisibility();
  updateHud();
  updateDemoBanner();
  spawnCallout(game.player.x + 110, game.player.y - 88, 'TRY IT!', '#fde047', 26);
}

function updateDemoBanner() {
  if (!demoBanner || !game.isDemoRun || game.screen !== 'playing') return;
  const px = game.player.x;
  let step = 'DEMO 1/4';
  let text = 'Hold ▶ (or D / →) to run right!';
  if (px >= 900) {
    step = 'DEMO 4/4';
    text = 'Bounce on the pad & cross FINISH!';
  } else if (px >= 560) {
    step = 'DEMO 3/4';
    text = 'Grab the shield & keep running right!';
  } else if (px >= 340) {
    step = 'DEMO 2/4';
    text = 'Tap JUMP (or Space / ↑) over the gap!';
  }
  demoStepPill.textContent = step;
  demoGoalText.textContent = text;
}

function completeDemo() {
  save.demoDone = true;
  save.introSeen = true;
  saveLocalAndCloud(save);
  sound.playWin();
  spawnConfettiBurst(game.level.finishX, game.level.finishY - 110, 56);
  game.isDemoRun = false;
  game.mode = 'city';
  setScreen('demoDone');
}

function skipDemo() {
  sound.unlock();
  sound.playClick();
  save.demoDone = true;
  save.introSeen = true;
  saveLocalAndCloud(save);
  game.isDemoRun = false;
  game.mode = 'city';
  loadDemoScene();
  updateCoinDisplays();
  setScreen('title');
}

function startRun(mode, levelIndex = 0) {
  if (mode === 'demo') {
    startDemo();
    return;
  }
  sound.unlock();
  sound.stopMemeClip();
  sound.playClick();
  game.demoMode = false;
  game.isDemoRun = false;
  game.mode = mode;
  game.levelIndex = Math.max(0, Math.min(LEVEL_META.length - 1, levelIndex));
  game.level = mode === 'endless' ? createEndlessLevel() : buildLevelData(game.levelIndex);
  const easyMode = !isHardMode();
  if (mode === 'endless') {
    for (let i = 0; i < 4; i++) appendEndlessChunk(game.level, easyMode);
  }
  if (easyMode) applyEasyLevelReduction(game.level);
  game.player = createCharacterState(game.level.spawn.x, game.level.spawn.y);
  game.respawnPoint = { ...game.level.spawn };
  game.hp = MAX_HP;
  game.runCoins = 0;
  game.runClout = 0;
  game.runSlips = 0;
  game.levelCoinTotal = Math.max(1, game.level.coins.reduce((sum, c) => sum + (c.big ? 5 : 1), 0));
  game.bonks = 0;
  game.falls = 0;
  game.elapsed = 0;
  game.distance = 0;
  game.hitstop = 0;
  game.damageFlash = 0;
  game.armorFlash = 0;
  game.playerHasActed = false;
  lastEndlessKey = '';
  game.deathFreeze.timer = 0;
  game.deathFreeze.pendingFailAfter = false;
  game.chaosChain.length = 0;
  game.chaosTimer = 0;
  game.chaosToastTimer = 0;
  game.ghostRecording = [];
  game.ghostRecordTimer = 0;
  game.ghostPlayback = (mode === 'timetrial' && save.ghosts[game.levelIndex])
    ? save.ghosts[game.levelIndex]
    : null;
  clearPools();
  game.camera.x = game.player.x + 170;
  game.camera.y = game.player.y - 45;
  game.camera.zoom = computeBaseZoom();
  game.camera.shake = 0;

  chaosToast.classList.add('hidden');
  setBackupStatus(getDefaultBackupText());
  clearInputs();
  setScreen('playing');
  updateHudVisibility();
  updateHud();
  const c = activeCurse();
  spawnCallout(game.player.x + 135, game.player.y - 96, c ? c.name.toUpperCase() : (mode === 'endless' ? 'SURVIVE!' : 'GO!'), '#fde047', 26);
}

function setScreen(name) {
  game.screen = name;
  if (screenSnazzyPopup) {
    screenSnazzyPopup.classList.toggle('hidden', name !== 'snazzy');
    if (name === 'snazzy') {
      snazzyStepAsk?.classList.remove('hidden');
      snazzyStepCelebrate?.classList.add('hidden');
    }
  }
  screenAuthGate.classList.toggle('hidden', name !== 'auth');
  screenDemoDone.classList.toggle('hidden', name !== 'demoDone');
  screenTitle.classList.toggle('hidden', name !== 'title');
  screenModes.classList.toggle('hidden', name !== 'modes');
  screenWardrobe.classList.toggle('hidden', name !== 'wardrobe');
  screenPause.classList.toggle('hidden', name !== 'paused');
  screenWin.classList.toggle('hidden', name !== 'win');
  screenFail.classList.toggle('hidden', name !== 'fail');
  screenIntro.classList.toggle('hidden', name !== 'intro');
  screenQuests.classList.toggle('hidden', name !== 'quests');
  screenTrophies.classList.toggle('hidden', name !== 'trophies');
  if (screenAdmin) screenAdmin.classList.toggle('hidden', name !== 'admin');
  if (screenCredits) screenCredits.classList.toggle('hidden', name !== 'credits');
  hud.classList.toggle('hidden', name !== 'playing' && name !== 'paused');
  touchControls.classList.toggle('hidden', name !== 'playing' || !isTouchLikely());
  demoBanner.classList.toggle('hidden', !game.isDemoRun || name !== 'playing');
  updateRotateHint();
  if (name !== 'playing') {
    chaosToast.classList.add('hidden');
  }
  if (name === 'title' || name === 'modes') {
    setBackupStatus(getDefaultBackupText());
    sound.stopMemeClip();
  }
  if (name === 'title') {
    updateProgressBadges();
    updateSpeedUI();
  }
  if (name === 'paused') {
    updateSpeedUI();
    sound.stopMusic();
    sound.stopMemeClip();
  } else if (name === 'playing' && !save.musicMuted && sound.unlocked && !document.hidden) {
    sound.startMusic();
  }
}

let creditsReturnScreen = 'win';
let creditsTimer = null;

function openCredits(returnTo = 'win') {
  creditsReturnScreen = returnTo;
  if (creditsTimer) { clearTimeout(creditsTimer); creditsTimer = null; }
  if (creditsRoll) {
    creditsRoll.classList.remove('is-rolling');
    void creditsRoll.offsetWidth; // restart CSS animation cleanly
    creditsRoll.classList.add('is-rolling');
  }
  setScreen('credits');
  creditsTimer = setTimeout(() => {
    if (game.screen === 'credits') closeCredits();
  }, 18600);
}

function closeCredits() {
  if (creditsTimer) { clearTimeout(creditsTimer); creditsTimer = null; }
  if (creditsRoll) creditsRoll.classList.remove('is-rolling');
  setScreen(creditsReturnScreen || 'win');
}

function updateHudVisibility() {
  const ttTargetsEl = document.getElementById('hud-tt-targets');
  const ttGhostEl = document.getElementById('hud-tt-ghost');
  if (game.isDemoRun || game.mode === 'demo') {
    hudModeBadge.textContent = 'DEMO';
    hudProgressWrap.classList.remove('hidden');
    hudTimerWrap.classList.add('hidden');
    hudDistanceWrap.classList.add('hidden');
  } else if (game.mode === 'city') {
    hudModeBadge.textContent = `LV ${game.level.num}`;
    hudProgressWrap.classList.remove('hidden');
    hudTimerWrap.classList.add('hidden');
    hudDistanceWrap.classList.add('hidden');
  } else if (game.mode === 'timetrial') {
    hudModeBadge.textContent = `TT ${game.level.num}`;
    hudProgressWrap.classList.remove('hidden');
    hudTimerWrap.classList.remove('hidden');
    hudDistanceWrap.classList.add('hidden');
    if (ttTargetsEl && game.level.medals) {
      ttTargetsEl.textContent = `🥇${game.level.medals.gold}s • 🥈${game.level.medals.silver}s`;
    }
    if (ttGhostEl) {
      const hasGhost = Boolean(save.ghosts[game.levelIndex]?.length);
      ttGhostEl.classList.toggle('hidden', !hasGhost);
    }
  } else {
    hudModeBadge.textContent = '∞ CHAOS';
    hudProgressWrap.classList.add('hidden');
    hudTimerWrap.classList.add('hidden');
    hudDistanceWrap.classList.remove('hidden');
  }
}

function updateHud() {
  const hpPct = Math.max(0, Math.min(100, (game.hp / MAX_HP) * 100));
  hudHealthFill.style.width = `${hpPct}%`;
  if (game.hp > 50) {
    hudHealthFill.style.backgroundColor = '#22c55e';
    hudHealthWrap.classList.remove('low-health');
    hudHealthLabel.textContent = Math.ceil(game.hp);
  } else if (game.hp > 24) {
    hudHealthFill.style.backgroundColor = '#f59e0b';
    hudHealthWrap.classList.remove('low-health');
    hudHealthLabel.textContent = Math.ceil(game.hp);
  } else {
    hudHealthFill.style.backgroundColor = '#ef4444';
    hudHealthWrap.classList.add('low-health');
    hudHealthLabel.textContent = '1PX!';
  }

  hudArmorPill.classList.toggle('hidden', !game.player.plotArmor);
  const squeakyActive = Number(game.player.squeakyTimer) > 0;
  hudSqueakyPill.classList.toggle('hidden', !squeakyActive);
  if (squeakyActive) hudSqueakyPill.textContent = `🥾 ${game.player.squeakyTimer.toFixed(1)}s`;

  hudCoinsText.textContent = save.coins + game.runCoins + Math.floor(game.runClout / 10);

  if (game.mode === 'endless') {
    const m = Math.max(0, Math.floor((game.player.x - game.level.spawn.x) / 28));
    game.distance = Math.max(game.distance, m);
    hudDistanceText.textContent = `${game.distance}m`;
    hudTierTag.textContent = getEndlessTier(game.distance);
  } else {
    const total = Math.max(1, game.level.finishX - game.level.spawn.x);
    const pct = Math.max(0, Math.min(100, ((game.player.x - game.level.spawn.x) / total) * 100));
    hudProgressFill.style.width = `${pct}%`;
    hudProgressRunner.style.left = `${pct}%`;
    hudProgressText.textContent = `${Math.floor(pct)}%`;
    if (game.mode === 'timetrial') hudTimerText.textContent = formatTime(game.elapsed);
  }
}

// ==================== DAILY QUESTS, TROPHIES & MILESTONE OUTFIT ====================
let achToastTimerId = null;
const achToastQueue = [];

function showAchievementToast(ach) {
  achToastQueue.push(ach);
  if (achToastTimerId) return;
  const pump = () => {
    const next = achToastQueue.shift();
    if (!next) {
      achToastTimerId = null;
      achToast.classList.add('hidden');
      return;
    }
    achToastEmoji.textContent = next.emoji;
    achToastTitle.textContent = `${next.title} (+${next.reward} coins)`;
    achToast.classList.remove('hidden');
    haptic(14);
    achToastTimerId = setTimeout(pump, 3000);
  };
  pump();
}

function isLegendUnlocked() {
  return save.clearedLevels.length >= LEVEL_META.length || save.endlessBest >= 500 || save.ownedOutfits.includes('legend');
}

function checkLegendMilestone() {
  if ((save.clearedLevels.length >= LEVEL_META.length || save.endlessBest >= 500) && !save.ownedOutfits.includes('legend')) {
    save.ownedOutfits.push('legend');
    showAchievementToast({ emoji: '🌟', title: 'City Legend Outfit Unlocked!', reward: 0 });
  }
}

function progressQuest(id, delta = 1, setMax = false) {
  if (game.demoMode) return;
  const dq = ensureDailyQuests(save);
  const item = dq.quests.find((q) => q.id === id);
  if (!item || item.claimed) return;
  const def = getQuestDef(id);
  const nextVal = setMax ? Math.max(item.progress, delta) : item.progress + delta;
  item.progress = Math.min(def.target, nextVal);
  updateProgressBadges();
}

function unlockAchievement(id) {
  if (save.achievements.includes(id)) return false;
  const ach = ACHIEVEMENTS.find((a) => a.id === id);
  if (!ach) return false;
  save.achievements.push(id);
  save.coins += ach.reward;
  updateCoinDisplays();
  showAchievementToast(ach);
  updateProgressBadges();
  return true;
}

function checkAllAchievements(ctxInfo = {}) {
  checkLegendMilestone();
  if (ctxInfo.won) {
    unlockAchievement('first_win');
    if (ctxInfo.hp >= MAX_HP) unlockAchievement('no_damage');
    if (ctxInfo.hp > 0 && ctxInfo.hp <= 24) unlockAchievement('one_px_hero');
    if (save.clearedLevels.length >= LEVEL_META.length) unlockAchievement('city_champ');
  }
  if (save.totalFalls >= 10 || save.totalBonks >= 25) unlockAchievement('prof_failure');
  if (game.runSlips >= 5) unlockAchievement('banana_magnet');
  if (save.totalClout >= 500) unlockAchievement('clout_chaser');
  if (save.totalPropHits >= 15) unlockAchievement('prop_bully');
  if (save.endlessBest >= 500 || game.distance >= 500) unlockAchievement('endless_500');

  let goldCount = 0;
  for (const lv of LEVEL_META) {
    if (getMedalForTime(lv, save.bestTimes[lv.id]) === 'gold') goldCount++;
  }
  if (goldCount >= 3) unlockAchievement('speed_demon');

  let totalCityStars = 0;
  for (const lv of LEVEL_META) {
    totalCityStars += Math.min(3, Number(save.levelCityStars[lv.id]) || 0);
  }
  if (totalCityStars >= 10) unlockAchievement('star_collector');

  const paidOutfits = OUTFITS.filter(isPaidOutfit);
  if (paidOutfits.every((o) => save.ownedOutfits.includes(o.id))) unlockAchievement('full_wardrobe');
}

function updateProgressBadges() {
  const dq = ensureDailyQuests(save);
  const claimable = dq.quests.some((q) => !q.claimed && q.progress >= getQuestDef(q.id).target);
  const dot = document.getElementById('quests-badge-dot');
  if (dot) dot.classList.toggle('hidden', !claimable);
  const cnt = document.getElementById('trophies-count');
  if (cnt) cnt.textContent = `${save.achievements.length}/${ACHIEVEMENTS.length}`;
}

function renderQuestsUI() {
  const dq = ensureDailyQuests(save);
  document.getElementById('quests-date-sub').textContent = `Daily reset • ${dq.date} (offline seeded)`;
  const list = document.getElementById('quest-list');
  list.innerHTML = '';
  for (const q of dq.quests) {
    const def = getQuestDef(q.id);
    const done = q.progress >= def.target;
    const pct = Math.min(100, Math.round((q.progress / def.target) * 100));
    const card = document.createElement('div');
    card.className = `quest-card${q.claimed ? ' claimed' : ''}`;
    card.innerHTML = `
      <div class="quest-emoji">${def.emoji}</div>
      <div class="quest-body">
        <div class="quest-title">${def.title}</div>
        <div class="quest-bar"><div class="quest-bar-fill" style="width:${pct}%"></div></div>
        <div class="quest-meta">${q.progress}/${def.target} • +${def.reward} coins</div>
      </div>
      <button class="btn btn-sm ${q.claimed ? 'btn-ghost' : (done ? 'btn-primary' : 'btn-ghost')}" type="button" ${(!done || q.claimed) ? 'disabled' : ''}>
        ${q.claimed ? 'DONE' : (done ? 'CLAIM' : `${pct}%`)}
      </button>
    `;
    const btn = card.querySelector('button');
    if (done && !q.claimed) {
      btn.addEventListener('click', () => {
        sound.unlock();
        sound.playBuy();
        q.claimed = true;
        save.coins += def.reward;
        saveLocalAndCloud(save);
        updateCoinDisplays();
        updateProgressBadges();
        haptic(14);
        renderQuestsUI();
      });
    }
    list.appendChild(card);
  }
}

function renderTrophiesUI() {
  checkAllAchievements();
  document.getElementById('trophies-progress-sub').textContent = `${save.achievements.length} / ${ACHIEVEMENTS.length} unlocked — bonus coins on every badge!`;
  const grid = document.getElementById('trophy-grid');
  grid.innerHTML = '';
  for (const ach of ACHIEVEMENTS) {
    const unlocked = save.achievements.includes(ach.id);
    const card = document.createElement('div');
    card.className = `trophy-card${unlocked ? ' unlocked' : ' locked'}`;
    card.innerHTML = `
      <div class="trophy-badge">${ach.emoji}</div>
      <div>
        <div class="trophy-title">${ach.title}</div>
        <div class="trophy-desc">${ach.desc}</div>
        <div class="trophy-reward">${unlocked ? 'UNLOCKED ✓' : `Reward: +${ach.reward} coins`}</div>
      </div>
    `;
    grid.appendChild(card);
  }
}

// ==================== CHAOS SCORE COMBO SYSTEM ====================
function addChaosEvent(label, points = 60) {
  if (game.demoMode) return;
  if (!game.playerHasActed && label === 'Prop Smash') return;
  game.chaosChain.push({ label, points });
  game.chaosTimer = 2.4;
  if (game.chaosChain.length >= 2) {
    const total = computeChaosTotal();
    chaosToastChain.textContent = game.chaosChain.map((e) => e.label).join(' → ');
    chaosToastClout.textContent = `+${total} CLOUT`;
    chaosToast.classList.remove('hidden');
    game.chaosToastTimer = 2.1;
  }
}

function computeChaosTotal() {
  let base = 0;
  for (let i = 0; i < game.chaosChain.length; i++) base += game.chaosChain[i].points;
  const mult = Math.min(3.5, 1 + (game.chaosChain.length - 1) * 0.5);
  return Math.round(base * mult);
}

function flushChaosChain() {
  if (game.demoMode || game.chaosChain.length === 0) return;
  if (game.chaosChain.length >= 2) {
    const total = computeChaosTotal();
    game.runClout += total;
    save.totalClout += total;
    chaosToastChain.textContent = game.chaosChain.map((e) => e.label).join(' → ');
    chaosToastClout.textContent = `+${total} CLOUT BANKED!`;
    chaosToast.classList.remove('hidden');
    game.chaosToastTimer = 1.9;
  } else {
    game.runClout += game.chaosChain[0].points;
  }
  game.chaosChain.length = 0;
  game.chaosTimer = 0;
}

function isNearFinishLine() {
  if (game.isDemoRun || !game.level || !Number.isFinite(game.level.finishX)) return false;
  const pcx = game.player.x + game.player.w * 0.5;
  return (game.level.finishX - pcx) <= 650;
}

// ==================== SKIPPABLE DRAMATIC FREEZE-FRAME ====================
function triggerDramaticFreeze(pendingFailAfter = false, forceCaption = null, reason = '') {
  const caption = forceCaption || DEATH_CAPTIONS[game.captionCursor % DEATH_CAPTIONS.length];
  game.captionCursor++;
  game.deathFreeze.duration = 1.55;
  game.deathFreeze.timer = 1.55;
  game.deathFreeze.caption = caption;
  game.deathFreeze.reason = reason;
  game.deathFreeze.pendingFailAfter = pendingFailAfter;
  if (pendingFailAfter) {
    sound.playDeathMeme(isNearFinishLine());
  } else {
    sound.playVineBoom();
  }
}

function skipDeathFreezeIfActive() {
  if (game.deathFreeze.timer <= 0) return false;
  const failNow = game.deathFreeze.pendingFailAfter;
  game.deathFreeze.timer = 0;
  game.deathFreeze.pendingFailAfter = false;
  if (failNow) triggerFail();
  return true;
}

// ==================== DAMAGE, PLOT ARMOR & RESPAWN ====================
function hurtPlayer(amount, reasonKey, knockX, knockY, ragdollSec = 0.65, calloutText = 'BONK!', chaosLabel = 'Bonk') {
  const p = game.player;
  if (p.invulnTimer > 0 && reasonKey !== 'pit') return;

  if (p.plotArmor && reasonKey !== 'pit') {
    p.plotArmor = false;
    p.vx = Math.sign(knockX || p.facing) * 620;
    p.vy = -520;
    p.ragdollTimer = 0.48;
    p.ragdollSpin = (knockX >= 0 ? 1 : -1) * 18;
    p.invulnTimer = 1.0;
    triggerSquash(p, 1.35, 0.7);
    if (!game.demoMode) {
      sound.playPlotArmor();
      game.armorFlash = 0.95;
      game.hitstop = 0.045;
    }
    spawnRing(p.x + p.w * 0.5, p.y + p.h * 0.5, 42, '#fde047');
    spawnParticles(p.x + p.w * 0.5, p.y + p.h * 0.5, 16, {
      colors: ['#fde047', '#fff', '#bae6fd'], shape: 'star', size: 6.5,
    });
    spawnCallout(p.x + p.w * 0.5, p.y - 26, 'PLOT ARMOUR ACTIVATED!', '#fde047', 22);
    addChaosEvent('Plot Armour Pinball', 140);
    return;
  }

  const info = FAIL_CAUSES[reasonKey] || FAIL_CAUSES.pit;
  p.lastFailReason = info.cause;
  p.vx = knockX;
  p.vy = knockY;
  p.grounded = false;
  p.ragdollTimer = ragdollSec;
  p.ragdollSpin = (knockX >= 0 ? 1 : -1) * (10 + Math.random() * 5);
  p.invulnTimer = 0.85;
  p.expression = 'bonk';
  triggerSquash(p, 1.4, 0.7);
  game.camera.shake = Math.min(20, game.camera.shake + 12);

  if (game.demoMode) {
    spawnCallout(p.x + p.w * 0.5, p.y - 24, calloutText, '#ff5d6c', 26);
    spawnRing(p.x + p.w * 0.5, p.y + p.h * 0.5, 28, '#fde047');
    spawnParticles(p.x + p.w * 0.5, p.y + p.h * 0.5, 8, { shape: 'star', size: 6 });
    return;
  }

  game.bonks++;
  save.totalBonks++;
  progressQuest('bonks_5', 1);
  haptic(18);
  const hard = isHardMode();
  const scaledAmount = game.isDemoRun
    ? 0
    : hard
      ? Math.round(amount * 1.35)
      : ((game.mode === 'city' && game.levelIndex <= 1) ? Math.max(6, Math.round(amount * 0.5)) : Math.max(8, Math.round(amount * 0.7)));
  game.hp = Math.max(0, game.hp - scaledAmount);
  game.damageFlash = scaledAmount > 0 ? 1.0 : 0.4;
  if (reasonKey === 'hammer') game.hitstop = 0.055;
  else if (reasonKey === 'cone' || reasonKey === 'cart' || reasonKey === 'ball') game.hitstop = 0.042;
  addChaosEvent(chaosLabel, reasonKey === 'hammer' ? 120 : 80);
  spawnCallout(p.x + p.w * 0.5, p.y - 22, calloutText, reasonKey === 'banana' ? '#fde047' : '#ff5d6c', 26);
  if (scaledAmount > 0) spawnCallout(p.x + p.w * 0.5, p.y - 54, `-${scaledAmount} HP`, '#ff4d63', 20);
  spawnRing(p.x + p.w * 0.5, p.y + p.h * 0.5, 32, '#fff');
  spawnParticles(p.x + p.w * 0.5, p.y + p.h * 0.5, 10, { shape: 'star', size: 6 });

  if (game.hp <= 0) {
    flushChaosChain();
    addTombstone(save, game.level.id, Math.max(40, p.x + p.w * 0.5), game.level.finishY || (p.y + p.h), info.tomb);
    triggerDramaticFreeze(true, null, `${info.cause} (0 HP left)`);
  } else if (reasonKey === 'hammer' && scaledAmount > 0) {
    triggerDramaticFreeze(false, null, `${info.cause} (-${scaledAmount} HP)`);
  }
}

function respawnAtCheckpoint() {
  const p = game.player;
  p.x = game.respawnPoint.x;
  p.y = game.respawnPoint.y;
  p.vx = 0;
  p.vy = -180;
  p.coyoteTimer = 0;
  p.jumpBuffer = 0;
  p.ragdollTimer = 0;
  p.ragdollAngle = 0;
  p.ragdollSpin = 0;
  p.tilt = 0;
  p.tiltV = 0;
  p.headAngle = 0;
  p.headV = 0;
  p.slipTimer = 0;
  p.invulnTimer = 1.1;
  p.expression = 'surprised';
  triggerSquash(p, 0.72, 1.35);
  sound.playRespawn();
  spawnParticles(p.x + p.w * 0.5, p.y + p.h * 0.5, 14, {
    colors: ['#fff', '#7dd3fc', '#fde047'], minSpeed: 80, maxSpeed: 220, lift: 60,
  });
  spawnCallout(p.x + p.w * 0.5, p.y - 24, 'ERROR 404', '#7dd3fc', 24);
}

// ==================== COLLISION HELPERS ====================
function rectOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function circleRectOverlap(cx, cy, r, rx, ry, rw, rh) {
  const nx = Math.max(rx, Math.min(cx, rx + rw));
  const ny = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - nx;
  const dy = cy - ny;
  return dx * dx + dy * dy <= r * r;
}

// ==================== DEMO AI CONTROLLER ====================
function getDemoInput() {
  const p = game.player;
  const ai = { left: false, right: true, jumpHeld: false, jumpPressed: false };
  if (p.x > 3350 || game.demoRespawnTimer > 0) {
    game.demoRespawnTimer = 0;
    loadDemoScene();
    return ai;
  }
  const probeX = p.x + p.w + 26;
  const feetY = p.y + p.h + 14;
  let groundAhead = false;
  for (let i = 0; i < game.level.platforms.length; i++) {
    const plat = game.level.platforms[i];
    if (plat.crumbled || plat.type === 'wall') continue;
    if (probeX >= plat.x && probeX <= plat.x + plat.w && feetY >= plat.y && feetY <= plat.y + 80) {
      groundAhead = true;
      break;
    }
  }
  if (!groundAhead && p.grounded) {
    ai.jumpPressed = true;
    ai.jumpHeld = true;
  }
  return ai;
}

// ==================== FIXED UPDATE ====================
function stepSimulation(dt) {
  game.time += dt;

  if (game.deathFreeze.timer > 0) {
    game.deathFreeze.timer -= dt;
    game.camera.shake = Math.max(0, game.camera.shake - dt * 20);
    if (game.deathFreeze.timer <= 0 && game.deathFreeze.pendingFailAfter) {
      game.deathFreeze.pendingFailAfter = false;
      triggerFail();
    }
    return;
  }

  if (game.damageFlash > 0) game.damageFlash = Math.max(0, game.damageFlash - dt * 3.2);
  if (game.armorFlash > 0) game.armorFlash = Math.max(0, game.armorFlash - dt * 3.0);

  if (game.hitstop > 0) {
    game.hitstop -= dt;
    game.camera.shake = Math.max(0, game.camera.shake - dt * 28);
    return;
  }

  // Rising soapy bubbles drifting off nearby SOAP! platforms (fixed pool, MED & HIGH only)
  const qNow = getQuality();
  if (qNow !== 'low') {
    game.soapBubbleTimer -= dt;
    if (game.soapBubbleTimer <= 0) {
      game.soapBubbleTimer = qNow === 'high' ? 0.24 : 0.42;
      const allSoap = activeCurse()?.id === 'soap';
      for (let i = 0; i < game.level.platforms.length; i++) {
        const plat = game.level.platforms[i];
        if (plat.crumbled) continue;
        if (plat.surface !== 'soap' && !(allSoap && (plat.type === 'solid' || plat.type === 'ice'))) continue;
        if (plat.x + plat.w < game.camera.x - 560 || plat.x > game.camera.x + 560) continue;
        spawnParticles(plat.x + 18 + Math.random() * Math.max(10, plat.w - 36), plat.y - 2, 1, {
          colors: ['#67e8f9', '#f9a8d4'],
          minSpeed: 8, maxSpeed: 28, lift: 52, size: 3.5, life: 1.15, gravity: -45, shape: 'bubble',
        });
        break;
      }
    }
  }

  if (game.chaosTimer > 0) {
    game.chaosTimer -= dt;
    if (game.chaosTimer <= 0) flushChaosChain();
  }
  if (game.chaosToastTimer > 0) {
    game.chaosToastTimer -= dt;
    if (game.chaosToastTimer <= 0) chaosToast.classList.add('hidden');
  }

  const curse = activeCurse();
  const hardMode = !game.demoMode && !game.isDemoRun && isHardMode();
  const diffMult = (game.demoMode || game.isDemoRun) ? 1.0 : (hardMode ? 1.25 : 0.8);
  const hammerMult = (curse && curse.id === 'hammers' ? 1.65 : 1.0) * diffMult;

  // Moving, Lag Spike & Crumbling platforms
  for (let i = 0; i < game.level.platforms.length; i++) {
    const plat = game.level.platforms[i];
    if (plat.type === 'moving') {
      plat.phase += dt * (plat.speed || 1.6);
      const nx = plat.baseX + Math.sin(plat.phase) * (plat.moveX || 0);
      const ny = plat.baseY + Math.cos(plat.phase) * (plat.moveY || 0);
      plat.vx = (nx - plat.x) / dt;
      plat.vy = (ny - plat.y) / dt;
      plat.x = nx;
      plat.y = ny;
    } else if (plat.type === 'lag') {
      plat.lagTimer += dt;
      if (plat.lagTimer >= 0.48) {
        plat.lagTimer = 0;
        plat.lagGhostX = plat.x;
        plat.phase += 1.25;
        const nx = plat.baseX + Math.sin(plat.phase) * (plat.moveX || 80);
        plat.vx = (nx - plat.x) / 0.48;
        plat.x = nx;
      } else {
        plat.vx = 0;
      }
    } else if (plat.type === 'crumble') {
      if (plat.crumbled) {
        plat.respawnTimer -= dt;
        if (plat.respawnTimer <= 0) {
          plat.crumbled = false;
          plat.crumbleTimer = 0;
        }
      } else if (plat.crumbleTimer > 0) {
        plat.crumbleTimer += dt;
        if (Math.random() < 0.25) {
          spawnParticles(plat.x + Math.random() * plat.w, plat.y + plat.h, 1, {
            colors: ['#d97706', '#fde68a'], minSpeed: 10, maxSpeed: 40, lift: -20, size: 3.5, life: 0.32,
          });
        }
        if (plat.crumbleTimer > 0.56) {
          plat.crumbled = true;
          plat.respawnTimer = 2.8;
          spawnParticles(plat.x + plat.w * 0.5, plat.y + 10, 10, {
            colors: ['#d97706', '#92400e', '#fde68a'], minSpeed: 50, maxSpeed: 180, lift: 40, size: 6,
          });
        }
      }
    }
  }

  for (let i = 0; i < game.level.hammers.length; i++) {
    const hm = game.level.hammers[i];
    hm.prevAngle = hm.angle;
    hm.angle = Math.sin(game.time * hm.speed * hammerMult + hm.phase) * hm.maxAngle;
  }

  if (game.level.fakeFinish && game.level.fakeFinish.triggered) {
    game.level.fakeFinish.tipAngle = Math.min(Math.PI * 0.47, game.level.fakeFinish.tipAngle + dt * 5.2);
  }

  // Aggressive Traffic Cones AI
  const coneDetectRange = hardMode ? 230 : 155;
  const conePatrolSpeed = hardMode ? 48 : 30;
  const coneChargeSpeed = hardMode ? 345 : 230;
  const coneRecoverTime = hardMode ? 0.75 : 1.1;
  for (let i = 0; i < game.level.cones.length; i++) {
    const cn = game.level.cones[i];
    if (cn.hitCooldown > 0) cn.hitCooldown -= dt;
    const distX = game.player.x - cn.x;
    const distY = Math.abs((game.player.y + game.player.h) - cn.y);
    if (cn.state === 'idle') {
      if (Math.abs(distX) < coneDetectRange && distY < 90 && !game.demoMode) {
        cn.dir = Math.sign(distX) || -1;
        cn.state = 'windup';
        cn.stateTimer = hardMode ? 0.3 : 0.42;
      } else {
        cn.x += cn.dir * conePatrolSpeed * dt;
        if (cn.x > cn.baseX + cn.patrol) cn.dir = -1;
        if (cn.x < cn.baseX - cn.patrol) cn.dir = 1;
      }
    } else if (cn.state === 'windup') {
      cn.stateTimer -= dt;
      if (cn.stateTimer <= 0) { cn.state = 'charge'; cn.stateTimer = 0.45; }
    } else if (cn.state === 'charge') {
      cn.x = Math.max(cn.baseX - cn.patrol - 70, Math.min(cn.baseX + cn.patrol + 70, cn.x + cn.dir * coneChargeSpeed * dt));
      cn.stateTimer -= dt;
      if (cn.stateTimer <= 0) { cn.state = 'recover'; cn.stateTimer = coneRecoverTime; }
    } else {
      cn.stateTimer -= dt;
      if (cn.stateTimer <= 0) cn.state = 'idle';
    }
  }

  // Giant Pigeon Flocks
  game.level.pigeonTimer -= dt;
  if (game.level.pigeonTimer <= 0 && game.level.pigeons.length < 3) {
    game.level.pigeonTimer = hardMode ? (3.8 + Math.random() * 3.2) : (6.4 + Math.random() * 5.0);
    const fromRight = Math.random() < 0.7;
    game.level.pigeons.push({
      x: game.camera.x + (fromRight ? 680 : -680),
      y: 120 + Math.random() * 88,
      vx: fromRight ? -(145 + Math.random() * 60) : (145 + Math.random() * 60),
      dropTimer: 1.8 + Math.random() * 1.4,
      phase: Math.random() * 6,
    });
  }
  for (let i = game.level.pigeons.length - 1; i >= 0; i--) {
    const pg = game.level.pigeons[i];
    pg.x += pg.vx * dt;
    pg.dropTimer -= dt;
    if (pg.dropTimer <= 0) {
      pg.dropTimer = 3.2;
      for (let j = 0; j < game.level.platforms.length; j++) {
        const plat = game.level.platforms[j];
        if (plat.crumbled || plat.type === 'wall' || plat.type === 'moving' || plat.type === 'lag') continue;
        if (pg.x >= plat.x + 20 && pg.x <= plat.x + plat.w - 20) {
          if (game.level.puddles.length < 8) {
            game.level.puddles.push({ x: pg.x, y: plat.y + 1, r: 24, life: 9, cooldown: 0 });
            if (!game.demoMode && Math.abs(pg.x - game.player.x) < 420) sound.playPigeonSplat();
          }
          break;
        }
      }
    }
    if (Math.abs(pg.x - game.camera.x) > 1050) game.level.pigeons.splice(i, 1);
  }
  for (let i = game.level.puddles.length - 1; i >= 0; i--) {
    const pd = game.level.puddles[i];
    pd.life -= dt;
    if (pd.cooldown > 0) pd.cooldown -= dt;
    if (pd.life <= 0) game.level.puddles.splice(i, 1);
  }

  for (let i = 0; i < game.level.trampolines.length; i++) {
    game.level.trampolines[i].squash = Math.max(0, game.level.trampolines[i].squash - dt * 5.2);
  }
  for (let i = 0; i < game.level.bumpers.length; i++) {
    game.level.bumpers[i].pulse = Math.max(0, game.level.bumpers[i].pulse - dt * 5.5);
  }

  for (let i = 0; i < game.level.bananas.length; i++) {
    const b = game.level.bananas[i];
    if (b.cooldown > 0) b.cooldown -= dt;
    if (b.flying) {
      b.fvy += 900 * dt;
      b.fx += b.fvx * dt;
      b.fy += b.fvy * dt;
      b.frot += 14 * dt;
      if (b.fy > game.level.killY + 200) b.flying = false;
    }
  }

  for (let i = 0; i < game.level.ballSpawners.length; i++) {
    const sp = game.level.ballSpawners[i];
    sp.timer -= dt;
    if (sp.timer <= 0) {
      sp.timer = sp.interval * (hardMode ? 0.78 : 1.25);
      if (Math.abs(sp.x - game.camera.x) < 1350 && game.level.balls.length < 12) {
        game.level.balls.push({
          x: sp.x - 16, y: sp.y, vx: sp.vx * (hardMode ? 1.18 : 0.82), vy: -40, r: sp.r, rot: 0,
          kind: sp.kind, age: 0, maxAge: sp.maxAge || 8,
        });
      }
    }
  }

  const simGrav = getCurrentGravity();
  for (let i = game.level.balls.length - 1; i >= 0; i--) {
    const ball = game.level.balls[i];
    ball.age += dt;
    ball.vy += simGrav * 0.78 * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.rot += (ball.vx / ball.r) * dt;
    for (let j = 0; j < game.level.platforms.length; j++) {
      const plat = game.level.platforms[j];
      if (plat.crumbled) continue;
      if (plat.type === 'wall') {
        if (circleRectOverlap(ball.x, ball.y, ball.r, plat.x, plat.y, plat.w, plat.h)) {
          ball.vx = -ball.vx * 0.85;
          ball.x += Math.sign(ball.vx) * 6;
        }
        continue;
      }
      if (
        ball.x + ball.r > plat.x && ball.x - ball.r < plat.x + plat.w &&
        ball.y + ball.r > plat.y && ball.y - ball.r < plat.y + 34 && ball.vy >= 0
      ) {
        ball.y = plat.y - ball.r;
        const e = ball.kind === 'beach' ? 0.74 : (ball.kind === 'cart' ? 0.34 : 0.42);
        ball.vy = ball.kind === 'beach'
          ? -Math.max(200, Math.abs(ball.vy) * e)
          : (Math.abs(ball.vy) > 90 ? -Math.abs(ball.vy) * e : 0);
      }
    }
    // Swinging hammers swat rolling balls & carts across the screen!
    for (let hi = 0; hi < game.level.hammers.length; hi++) {
      const hm = game.level.hammers[hi];
      const hx = hm.x - Math.sin(hm.angle) * hm.length;
      const hy = hm.y + Math.cos(hm.angle) * hm.length;
      const dx = ball.x - hx;
      const dy = ball.y - hy;
      if (dx * dx + dy * dy < (ball.r + 26) * (ball.r + 26)) {
        const swingVel = (hm.angle - hm.prevAngle) / dt;
        const dir = swingVel === 0 ? Math.sign(dx || 1) : -Math.sign(swingVel);
        ball.vx = dir * 560;
        ball.vy = -340;
        spawnParticles(ball.x, ball.y, 6, { colors: ['#fde047', '#fff'], size: 4.5, life: 0.35 });
      }
    }
    if (ball.age > ball.maxAge || ball.y > game.level.killY + 180) game.level.balls.splice(i, 1);
  }

  // Elastic Ball-to-Ball momentum exchange!
  for (let i = 0; i < game.level.balls.length; i++) {
    const a = game.level.balls[i];
    for (let j = i + 1; j < game.level.balls.length; j++) {
      const b = game.level.balls[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const minD = a.r + b.r;
      const distSq = dx * dx + dy * dy;
      if (distSq > 0.01 && distSq < minD * minD) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = (minD - dist) * 0.5;
        a.x -= nx * overlap; a.y -= ny * overlap;
        b.x += nx * overlap; b.y += ny * overlap;
        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const vn = rvx * nx + rvy * ny;
        if (vn < 0) {
          const imp = -1.72 * vn * 0.5;
          a.vx -= imp * nx; a.vy -= imp * ny;
          b.vx += imp * nx; b.vy += imp * ny;
        }
      }
    }
  }

  // Dynamic Knockable Physics Props (crates, barrels, bouncy tires!)
  if (game.level.props) {
    for (let i = game.level.props.length - 1; i >= 0; i--) {
      const pr = game.level.props[i];
      if (pr.hitCooldown > 0) pr.hitCooldown -= dt;
      const prevPy = pr.y;
      const prevPx = pr.x;
      pr.vy = Math.min(980, pr.vy + simGrav * dt);
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.ang += pr.angVel * dt;
      pr.grounded = false;

      // Collide prop against platforms & walls
      for (let j = 0; j < game.level.platforms.length; j++) {
        const plat = game.level.platforms[j];
        if (plat.crumbled) continue;
        if (rectOverlap(pr.x, pr.y, pr.w, pr.h, plat.x, plat.y, plat.w, plat.h)) {
          if (plat.type === 'wall' || (prevPy + pr.h > plat.y + 16 && (prevPx + pr.w <= plat.x + 12 || prevPx >= plat.x + plat.w - 12))) {
            if (prevPx + pr.w <= plat.x + 14) { pr.x = plat.x - pr.w; pr.vx = -Math.abs(pr.vx) * 0.6; }
            else { pr.x = plat.x + plat.w; pr.vx = Math.abs(pr.vx) * 0.6; }
            pr.angVel *= -0.7;
          } else if (pr.vy >= 0 && prevPy + pr.h <= plat.y + 24) {
            pr.y = plat.y - pr.h;
            if (pr.vy > 190) {
              pr.vy = -pr.vy * pr.bounce;
              pr.angVel = pr.vx * 0.025;
              spawnParticles(pr.x + pr.w * 0.5, pr.y + pr.h, 3, {
                colors: ['#fde68a', '#cbd5e1'], minSpeed: 30, maxSpeed: 95, lift: 20, size: 3.5, life: 0.28,
              });
            } else {
              pr.vy = 0;
              pr.grounded = true;
              const isIce = plat.type === 'ice';
              pr.vx *= isIce ? 0.985 : 0.86;
              if (Math.abs(pr.vx) < 8) pr.vx = 0;
              if (pr.kind === 'tire') {
                pr.angVel = pr.vx / (pr.w * 0.5);
              } else {
                // Settle flat onto faces nicely
                const snap = Math.round(pr.ang / (Math.PI * 0.5)) * (Math.PI * 0.5);
                pr.ang += (snap - pr.ang) * Math.min(1, dt * 10);
                pr.angVel *= 0.7;
              }
            }
          }
        }
      }

      // Hammers smash props across the screen!
      const prCx = pr.x + pr.w * 0.5;
      const prCy = pr.y + pr.h * 0.5;
      for (let hi = 0; hi < game.level.hammers.length; hi++) {
        const hm = game.level.hammers[hi];
        const hx = hm.x - Math.sin(hm.angle) * hm.length;
        const hy = hm.y + Math.cos(hm.angle) * hm.length;
        if (circleRectOverlap(hx, hy, 28, pr.x, pr.y, pr.w, pr.h) && pr.hitCooldown <= 0) {
          pr.hitCooldown = 0.45;
          const swingVel = (hm.angle - hm.prevAngle) / dt;
          const dir = swingVel === 0 ? Math.sign(prCx - hx || 1) : -Math.sign(swingVel);
          pr.vx = dir * (580 / pr.mass);
          pr.vy = -440 / pr.mass;
          pr.angVel = dir * 14;
          spawnParticles(prCx, prCy, 7, { colors: ['#fde047', '#fb923c', '#fff'], size: 4.5, life: 0.4 });
          const nearPlayer = Math.abs(prCx - (game.player.x + game.player.w * 0.5)) <= 360;
          if (!game.demoMode && !pr.smashClouted && game.playerHasActed && (pr.playerKicked || nearPlayer)) {
            pr.smashClouted = true;
            save.totalPropHits++;
            progressQuest('props_4', 1);
            addChaosEvent('Prop Smash', 35);
            spawnCallout(prCx, pr.y - 14, 'YEET!', '#fde047', 20);
          }
        }
      }

      // Balls & shopping carts plow through props!
      for (let bi = 0; bi < game.level.balls.length; bi++) {
        const ball = game.level.balls[bi];
        if (circleRectOverlap(ball.x, ball.y, ball.r, pr.x, pr.y, pr.w, pr.h) && pr.hitCooldown <= 0) {
          pr.hitCooldown = 0.35;
          const dir = Math.sign(prCx - ball.x || ball.vx || -1);
          pr.vx = dir * Math.max(280, Math.abs(ball.vx) * 1.25);
          pr.vy = -290;
          pr.angVel = dir * 11;
          ball.vx *= 0.85;
          spawnParticles(prCx, prCy, 5, { colors: ['#fde047', '#cbd5e1'], size: 4, life: 0.32 });
        }
      }

      // Props also land on, slide down, and tip tilting Seesaw Planks!
      if (game.level.seesaws) {
        const pCx = pr.x + pr.w * 0.5;
        for (let si = 0; si < game.level.seesaws.length; si++) {
          const sw = game.level.seesaws[si];
          const hw = sw.w * 0.5;
          const sdx = pCx - sw.x;
          if (Math.abs(sdx) <= hw) {
            const surfY = sw.y - sw.h * 0.5 + Math.tan(sw.angle) * sdx;
            if (pr.vy >= 0 && pr.y + pr.h >= surfY - 6 && pr.y + pr.h <= surfY + 22) {
              pr.y = surfY - pr.h;
              pr.vy = pr.vy > 180 ? -pr.vy * pr.bounce : 0;
              pr.grounded = true;
              sw.angVel += (sdx / hw) * 3.4 * pr.mass * dt;
              pr.vx += Math.sin(sw.angle) * 520 * dt;
              pr.angVel = pr.kind === 'tire' ? pr.vx / (pr.w * 0.5) : sw.angle * 2.5;
            }
          }
        }
      }

      if (pr.y > game.level.killY + 240) {
        game.level.props.splice(i, 1);
      }
    }

    // Prop-to-Prop elastic separation & momentum transfer!
    for (let i = 0; i < game.level.props.length; i++) {
      const a = game.level.props[i];
      for (let j = i + 1; j < game.level.props.length; j++) {
        const b = game.level.props[j];
        if (!rectOverlap(a.x, a.y, a.w, a.h, b.x, b.y, b.w, b.h)) continue;
        const dx = (b.x + b.w * 0.5) - (a.x + a.w * 0.5);
        const dy = (b.y + b.h * 0.5) - (a.y + a.h * 0.5);
        const ox = (a.w + b.w) * 0.5 - Math.abs(dx);
        const oy = (a.h + b.h) * 0.5 - Math.abs(dy);
        if (ox < oy) {
          const sx = dx >= 0 ? 1 : -1;
          a.x -= sx * ox * 0.5;
          b.x += sx * ox * 0.5;
          const rvx = b.vx - a.vx;
          if (rvx * sx < 0) {
            const imp = -0.82 * rvx;
            a.vx -= imp * 0.5; b.vx += imp * 0.5;
            a.angVel -= sx * 3.5; b.angVel += sx * 3.5;
          }
        } else {
          const sy = dy >= 0 ? 1 : -1;
          a.y -= sy * oy * 0.5;
          b.y += sy * oy * 0.5;
          const rvy = b.vy - a.vy;
          if (rvy * sy < 0) {
            const imp = -0.55 * rvy;
            a.vy -= imp * 0.5; b.vy += imp * 0.5;
          }
        }
      }
    }
  }

  // Tilting Seesaw Plank spring-damper recovery!
  if (game.level.seesaws) {
    for (let i = 0; i < game.level.seesaws.length; i++) {
      const sw = game.level.seesaws[i];
      // Restoring spring toward level + angular damping
      sw.angVel += (-sw.angle * 16 - sw.angVel * 5.2) * dt;
      sw.angle += sw.angVel * dt;
      if (sw.angle > sw.maxAngle) { sw.angle = sw.maxAngle; sw.angVel *= -0.35; }
      if (sw.angle < -sw.maxAngle) { sw.angle = -sw.maxAngle; sw.angVel *= -0.35; }
    }
  }

  if (game.screen === 'playing' || game.screen === 'title') {
    updatePlayer(dt);
  }

  // Update pooled particles in-place
  for (let i = activeParticles.length - 1; i >= 0; i--) {
    const pt = activeParticles[i];
    pt.life -= dt;
    if (pt.life <= 0) {
      particlePool.push(pt);
      activeParticles[i] = activeParticles[activeParticles.length - 1];
      activeParticles.pop();
      continue;
    }
    pt.vy += pt.gravity * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.rot += pt.vrot * dt;
  }

  // Update pooled callouts in-place
  for (let i = activeCallouts.length - 1; i >= 0; i--) {
    const c = activeCallouts[i];
    c.life -= dt;
    if (c.life <= 0) {
      calloutPool.push(c);
      activeCallouts[i] = activeCallouts[activeCallouts.length - 1];
      activeCallouts.pop();
      continue;
    }
    c.y += c.vy * dt;
    c.vy *= 0.94;
  }

  // Camera follow (title demo offsets Y upward so hero/coins/SAFE-ISH sign sit below the dock!)
  const p = game.player;
  const lookAhead = p.facing * 120 + p.vx * 0.22;
  const targetCamX = p.x + p.w * 0.5 + Math.max(-180, Math.min(260, lookAhead));
  const targetCamY = game.demoMode
    ? computeDemoCameraY(p.y)
    : Math.min(460, Math.max(150, p.y - 38));
  const speed = Math.hypot(p.vx, p.vy);
  const baseZoom = computeBaseZoom();
  const targetZoom = baseZoom * (speed > 620 ? 0.86 : 1.0);
  game.camera.x += (targetCamX - game.camera.x) * Math.min(1, dt * 6.5);
  game.camera.y += (targetCamY - game.camera.y) * Math.min(1, dt * 5.2);
  game.camera.zoom += (targetZoom - game.camera.zoom) * Math.min(1, dt * 4.5);
  game.camera.shake = Math.max(0, game.camera.shake - dt * 26);

  if (!game.demoMode && game.mode === 'endless') {
    const easyMode = !isHardMode();
    while (game.level.endlessCursorX < game.player.x + 1900) {
      appendEndlessChunk(game.level, easyMode);
    }
  }

  if (!game.demoMode && game.screen === 'playing') {
    game.elapsed += dt;
    if (game.mode === 'timetrial') {
      game.ghostRecordTimer += dt;
      if (game.ghostRecordTimer >= 0.06 && game.ghostRecording.length < 1800) {
        game.ghostRecordTimer = 0;
        game.ghostRecording.push({ t: Number(game.elapsed.toFixed(2)), x: Math.round(p.x), y: Math.round(p.y), f: p.facing });
      }
    }
    updateHud();
  }
}

function updatePlayer(dt) {
  const p = game.player;
  const outfit = getOutfitById(save.equippedOutfit);
  const curse = activeCurse();
  const grav = getCurrentGravity();
  const ctrl = game.demoMode ? getDemoInput() : input;
  if (!game.demoMode && !game.playerHasActed && (ctrl.left || ctrl.right || ctrl.jumpPressed)) {
    game.playerHasActed = true;
  }

  if (p.invulnTimer > 0) p.invulnTimer -= dt;
  if (p.slipTimer > 0) p.slipTimer -= dt;
  if (p.squeakyTimer > 0) p.squeakyTimer = Math.max(0, p.squeakyTimer - dt);

  if (p.ragdollTimer > 0) {
    p.ragdollTimer -= dt;
    p.ragdollAngle += p.ragdollSpin * dt;
    if (p.ragdollTimer <= 0) {
      p.ragdollAngle = 0;
      p.expression = 'happy';
      triggerSquash(p, 1.18, 0.85);
    }
  }

  if (ctrl.jumpPressed) {
    p.jumpBuffer = JUMP_BUFFER;
    input.jumpPressed = false;
  } else if (p.jumpBuffer > 0) {
    p.jumpBuffer -= dt;
  }
  if (p.grounded) p.coyoteTimer = COYOTE_TIME;
  else if (p.coyoteTimer > 0) p.coyoteTimer -= dt;

  if (p.grounded && p.onPlatform && p.onPlatform.type === 'moving' && !p.onPlatform.crumbled) {
    p.x += p.onPlatform.vx * dt;
    p.y += p.onPlatform.vy * dt;
  }

  const effectiveIce = p.onIce || p.squeakyTimer > 0 || (curse && curse.id === 'soap');

  const speedMult = game.demoMode ? 1.0 : clampPlayerSpeed(save.playerSpeed);
  const moveDir = (ctrl.right ? 1 : 0) - (ctrl.left ? 1 : 0);
  if (p.ragdollTimer <= 0 && p.slipTimer <= 0) {
    if (moveDir !== 0) {
      p.facing = moveDir;
      const baseAccel = p.grounded ? (effectiveIce ? ICE_ACCEL : GROUND_ACCEL) : AIR_ACCEL;
      p.vx += moveDir * baseAccel * speedMult * dt;
      const baseMax = RUN_SPEED * speedMult;
      const maxSpd = effectiveIce ? baseMax * 1.28 : baseMax;
      if (Math.abs(p.vx) > maxSpd && p.grounded) {
        p.vx += (Math.sign(p.vx) * maxSpd - p.vx) * Math.min(1, dt * 8);
      } else if (Math.abs(p.vx) > maxSpd * 1.05 && !p.grounded) {
        p.vx *= 0.992;
      }
    } else {
      const fric = p.grounded ? (effectiveIce ? ICE_FRICTION : GROUND_FRICTION) : 280;
      if (Math.abs(p.vx) <= fric * dt) p.vx = 0;
      else p.vx -= Math.sign(p.vx) * fric * dt;
    }
  } else if (p.ragdollTimer > 0) {
    p.vx += moveDir * 240 * dt;
    p.vx *= 0.994;
  }

  if (p.jumpBuffer > 0 && p.coyoteTimer > 0 && p.ragdollTimer <= 0.15) {
    p.vy = p.squeakyTimer > 0 ? JUMP_VY * 1.26 : JUMP_VY;
    p.grounded = false;
    p.coyoteTimer = 0;
    p.jumpBuffer = 0;
    triggerSquash(p, 0.74, 1.32);
    if (!game.demoMode) { sound.playJump(p.squeakyTimer > 0); haptic(10); }
    spawnParticles(p.x + p.w * 0.5, p.y + p.h, 6, {
      colors: p.squeakyTimer > 0 ? ['#ff2a5f', '#fde047'] : ['#fff', '#e2e8f0'],
      minSpeed: 40, maxSpeed: 120, lift: 10, size: 4.5, life: 0.34, shape: 'dust',
    });
  }

  if (!ctrl.jumpHeld && p.vy < -280 && p.ragdollTimer <= 0 && !game.demoMode) {
    p.vy += grav * 0.9 * dt;
  }

  p.vy = Math.min(1180, p.vy + grav * dt);

  const prevX = p.x;
  p.x += p.vx * dt;
  for (let i = 0; i < game.level.platforms.length; i++) {
    const plat = game.level.platforms[i];
    if (plat.crumbled) continue;
    // Thin horizontal ledges (cloud, crumble, moving, lag) are one-way so jumping up from below never snags!
    if (plat.h <= 48 && plat.type !== 'wall') continue;
    if (rectOverlap(p.x, p.y, p.w, p.h, plat.x, plat.y, plat.w, plat.h)) {
      const movingFast = Math.abs(p.vx) > 360 || p.ragdollTimer > 0;
      if (prevX + p.w <= plat.x + 12) {
        p.x = plat.x - p.w;
        p.vx = movingFast ? -p.vx * 0.52 : 0;
      } else if (prevX >= plat.x + plat.w - 12) {
        p.x = plat.x + plat.w;
        p.vx = movingFast ? -p.vx * 0.52 : 0;
      }
      if (movingFast && plat.type === 'wall') {
        if (!game.demoMode) { sound.playWallSmack(); game.hitstop = 0.04; }
        spawnCallout(p.x + p.w * 0.5, p.y, 'DHADAAAM!', '#ff5d6c', 26);
        game.camera.shake = Math.min(14, game.camera.shake + 7);
        triggerSquash(p, 0.62, 1.45);
        p.ragdollTimer = Math.max(p.ragdollTimer, 0.45);
        addChaosEvent('Wall Bounce', 90);
      }
    }
  }

  if (p.x < -60) { p.x = -60; p.vx = Math.max(0, p.vx); }

  const prevBottom = p.y + p.h;
  const prevVy = p.vy;
  const wasGrounded = p.grounded;
  p.y += p.vy * dt;
  p.grounded = false;
  p.onPlatform = null;
  p.onIce = false;

  for (let i = 0; i < game.level.platforms.length; i++) {
    const plat = game.level.platforms[i];
    if (plat.crumbled) continue;
    if (rectOverlap(p.x, p.y, p.w, p.h, plat.x, plat.y, plat.w, plat.h)) {
      if (p.vy >= 0 && prevBottom <= plat.y + 22) {
        p.y = plat.y - p.h;
        if (p.ragdollTimer > 0 && p.vy > 340) {
          p.vy = -p.vy * 0.42;
          triggerSquash(p, 1.42, 0.66);
          if (!game.demoMode) sound.playLand(true);
        } else {
          p.vy = 0;
          p.grounded = true;
          p.onPlatform = plat;
          p.onIce = plat.type === 'ice';
          if (plat.type === 'crumble' && plat.crumbleTimer === 0) plat.crumbleTimer = 0.01;
          if (!wasGrounded && prevVy > 220) {
            const hard = prevVy > 680;
            triggerSquash(p, hard ? 1.4 : 1.24, hard ? 0.68 : 0.8);
            if (!game.demoMode) sound.playLand(hard);
            spawnParticles(p.x + p.w * 0.5, p.y + p.h, hard ? 8 : 5, {
              colors: ['#fff', '#fde68a', '#cbd5e1'], minSpeed: 40, maxSpeed: hard ? 180 : 105, lift: 22, size: 4.5, life: 0.34, shape: 'dust',
            });
            if (hard) spawnCallout(p.x + p.w * 0.5, p.y - 10, 'SPLAT!', '#fb923c', 22);
          }
        }
      } else if (p.vy < 0 && (plat.type === 'wall' || plat.h > 48)) {
        p.y = plat.y + plat.h;
        p.vy = plat.type === 'wall' ? Math.max(120, -p.vy * 0.38) : 0;
        if (plat.type === 'wall') {
          if (!game.demoMode) { sound.playWallSmack(); game.hitstop = 0.04; }
          spawnCallout(p.x + p.w * 0.5, p.y - 6, 'BONK!', '#ff5d6c', 26);
          triggerSquash(p, 1.38, 0.68);
          p.ragdollTimer = Math.max(p.ragdollTimer, 0.38);
          game.camera.shake = Math.min(14, game.camera.shake + 6);
          addChaosEvent('Ceiling Bonk', 90);
        }
      }
    }
  }

  if (p.grounded && Math.abs(p.vx) > 65 && p.ragdollTimer <= 0) {
    p.stepSoundTimer -= dt;
    if (p.stepSoundTimer <= 0) {
      p.stepSoundTimer = p.squeakyTimer > 0 ? 0.14 : (effectiveIce ? 0.19 : 0.16);
      if (!game.demoMode) sound.playStep(effectiveIce, p.squeakyTimer > 0);
      if (effectiveIce) {
        spawnParticles(p.x + p.w * 0.5, p.y + p.h, 2, {
          colors: ['#fff', '#bae6fd'], minSpeed: 20, maxSpeed: 70, lift: 35, size: 3.5, life: 0.32, shape: 'dust',
        });
      }
    }
  }

  if (p.ragdollTimer <= 0 && p.slipTimer <= 0) {
    p.expression = Math.abs(p.vy) > 540
      ? 'surprised'
      : (p.grounded && Math.abs(p.vx) > 95 ? 'run' : 'happy');
  }

  if (!game.demoMode && game.hp <= 25 && game.hp > 0) {
    p.sweatTimer -= dt;
    if (p.sweatTimer <= 0) {
      p.sweatTimer = 0.25;
      spawnParticles(p.x + p.w * 0.5 + (Math.random() - 0.5) * 18, p.y, 1, {
        colors: ['#38bdf8', '#bae6fd'], minSpeed: 30, maxSpeed: 75, lift: 40, size: 3.5, life: 0.4,
      });
    }
  }

  const pcx = p.x + p.w * 0.5;
  const pcy = p.y + p.h * 0.5;

  if (!game.demoMode) {
    for (let i = 0; i < game.level.powerups.length; i++) {
      const pw = game.level.powerups[i];
      if (pw.collected) continue;
      if (Math.hypot(pcx - pw.x, pcy - pw.y) < 38) {
        pw.collected = true;
        sound.playPowerup();
        if (pw.kind === 'armor') {
          p.plotArmor = true;
          spawnCallout(pw.x, pw.y - 24, 'PLOT ARMOUR!', '#fde047', 24);
        } else {
          p.squeakyTimer = 6.5;
          spawnCallout(pw.x, pw.y - 24, 'SQUEAKY BOOTS!', '#ff2a5f', 24);
        }
        spawnRing(pw.x, pw.y, 34, pw.kind === 'armor' ? '#fde047' : '#ff2a5f');
      }
    }
  }

  // Tilting Seesaw Planks: torque from player weight + slope gravity slide!
  if (game.level.seesaws) {
    for (let i = 0; i < game.level.seesaws.length; i++) {
      const sw = game.level.seesaws[i];
      const hw = sw.w * 0.5;
      const dx = pcx - sw.x;
      if (Math.abs(dx) <= hw + 10) {
        const surfY = sw.y - sw.h * 0.5 + Math.tan(sw.angle) * dx;
        const footNow = p.y + p.h;
        if (p.vy >= 0 && footNow >= surfY - 8 && footNow <= surfY + 26) {
          p.y = surfY - p.h;
          if (!wasGrounded && prevVy > 220) {
            // Landing impact gives the seesaw an extra dramatic dip!
            sw.angVel += (dx / hw) * Math.min(4.5, prevVy * 0.008);
            triggerSquash(p, 1.24, 0.8);
            if (!game.demoMode) sound.playLand(false);
          }
          p.vy = 0;
          p.grounded = true;
          // Continuous gravity torque proportional to lever arm distance
          sw.angVel += (dx / hw) * 4.8 * dt;
          // Slope gravity pushes the player down the tilted plank!
          p.vx += Math.sin(sw.angle) * 620 * dt;
        }
      }
    }
  }

  // Knockable Physics Props: kick, push & bounce on top of crates/barrels/tires!
  if (game.level.props) {
    for (let i = 0; i < game.level.props.length; i++) {
      const pr = game.level.props[i];
      if (!rectOverlap(p.x, p.y, p.w, p.h, pr.x, pr.y, pr.w, pr.h)) continue;
      const prCx = pr.x + pr.w * 0.5;
      // Landing on top of prop: bouncy hop off tire or ride crate!
      if (p.vy >= 0 && prevBottom <= pr.y + 18) {
        p.y = pr.y - p.h;
        if (pr.kind === 'tire' && p.vy > 140) {
          p.vy = -Math.max(460, p.vy * 0.92);
          p.grounded = false;
          p.coyoteTimer = 0;
          p.jumpBuffer = 0;
          triggerSquash(p, 0.78, 1.28);
          if (!game.demoMode) sound.playBoing();
          spawnCallout(prCx, pr.y - 16, 'BOING!', '#fde047', 20);
        } else {
          p.vy = 0;
          p.grounded = true;
          pr.vx += p.vx * 0.12;
          p.x += pr.vx * dt * 0.65;
        }
      } else {
        // Side kick / momentum transfer!
        const dir = pcx < prCx ? 1 : -1;
        const kickSpeed = Math.max(210, Math.abs(p.vx) * 1.38) / pr.mass;
        pr.vx = dir * kickSpeed;
        pr.vy = Math.min(pr.vy, -135 - Math.abs(p.vx) * 0.25);
        pr.angVel = dir * (6 + Math.abs(p.vx) * 0.02);
        pr.x += dir * 3;
        p.vx *= 0.84;
        if (!game.demoMode && pr.hitCooldown <= 0) {
          pr.hitCooldown = 0.22;
          pr.playerKicked = true;
          sound.playLand(false);
          save.totalPropHits++;
          progressQuest('props_4', 1);
          spawnParticles(prCx, pr.y + pr.h * 0.5, 4, {
            colors: ['#fde68a', '#cbd5e1'], minSpeed: 40, maxSpeed: 120, lift: 35, size: 3.5, life: 0.25,
          });
        }
      }
    }
  }

  for (let i = 0; i < game.level.trampolines.length; i++) {
    const t = game.level.trampolines[i];
    if (rectOverlap(p.x, p.y, p.w, p.h, t.x - 4, t.y - 6, t.w + 8, t.h + 6) && p.vy >= -80) {
      p.y = t.y - p.h;
      p.vy = -t.power;
      p.grounded = false;
      p.coyoteTimer = 0;
      p.jumpBuffer = 0;
      p.ragdollTimer = 0;
      t.squash = 1;
      triggerSquash(p, 0.68, 1.44);
      if (!game.demoMode) sound.playBoing();
      spawnCallout(pcx, p.y - 18, 'SQUEAK!', '#fde047', 26);
      spawnRing(t.x + t.w * 0.5, t.y, 26, '#fde047');
      spawnParticles(t.x + t.w * 0.5, t.y, 8, {
        colors: ['#fde047', '#ff5d6c', '#fff'], minSpeed: 90, maxSpeed: 240, lift: 120, size: 5,
      });
    }
  }

  for (let i = 0; i < game.level.bumpers.length; i++) {
    const bm = game.level.bumpers[i];
    if (bm.pulse > 0.55) continue; // Cooldown prevents infinite clout farming & audio spam
    const dx = pcx - bm.x;
    const dy = pcy - bm.y;
    const dist = Math.hypot(dx, dy);
    if (dist < bm.r + 22) {
      const nx = dist > 0.1 ? dx / dist : 0;
      const ny = dist > 0.1 ? dy / dist : -1;
      p.vx = nx * bm.power;
      p.vy = Math.min(-260, ny * bm.power);
      p.grounded = false;
      p.coyoteTimer = 0;
      p.jumpBuffer = 0;
      p.ragdollTimer = 0.25;
      p.ragdollSpin = (nx >= 0 ? 1 : -1) * 9;
      bm.pulse = 1;
      triggerSquash(p, 1.32, 0.74);
      if (!game.demoMode) sound.playBumper();
      spawnCallout(bm.x, bm.y - bm.r - 12, 'PING!', '#38bdf8', 24);
      spawnRing(bm.x, bm.y, bm.r, '#fff');
      addChaosEvent('Bumper Ping', 60);
    }
  }

  for (let i = 0; i < game.level.bananas.length; i++) {
    const b = game.level.bananas[i];
    if (b.flying || b.cooldown > 0) continue;
    if (Math.abs(pcx - b.x) < 26 && Math.abs((p.y + p.h) - b.y) < 24 && p.vy >= -80) {
      b.cooldown = 3.2;
      b.flying = true;
      b.fx = b.x; b.fy = b.y - 10;
      b.fvx = -Math.sign(p.vx || p.facing) * 260;
      b.fvy = -380; b.frot = 0;
      save.totalSlips++;
      if (!game.demoMode) {
        game.runSlips++;
        progressQuest('banana_slip_3', 1);
        sound.playSlip();
        haptic(14);
        if (game.runSlips >= 5) unlockAchievement('banana_magnet');
      }
      const doubleSlip = outfit.perk === 'doubleSlip';
      p.slipTimer = doubleSlip ? 0.78 : 0.52;
      p.ragdollTimer = doubleSlip ? 0.85 : 0.55;
      p.ragdollSpin = (p.facing || 1) * (doubleSlip ? 22 : 14);
      p.vx = (p.facing || 1) * (doubleSlip ? 620 : 440);
      p.vy = doubleSlip ? -490 : -390;
      p.grounded = false;
      p.coyoteTimer = 0;
      p.jumpBuffer = 0;
      p.expression = 'surprised';
      p.lastFailReason = FAIL_CAUSES.banana.cause;
      triggerSquash(p, 1.35, 0.72);
      spawnCallout(pcx, p.y - 24, doubleSlip ? 'MEGA PHISAL!' : 'PHISAL GAYA!', '#fde047', 26);
      spawnParticles(b.x, b.y - 8, 8, {
        colors: ['#fde047', '#fff'], minSpeed: 60, maxSpeed: 200, lift: 90, size: 5, shape: 'star',
      });
      addChaosEvent(doubleSlip ? '2× Banana Slip' : 'Banana Slip', doubleSlip ? 150 : 75);
    }
  }

  for (let i = 0; i < game.level.puddles.length; i++) {
    const pd = game.level.puddles[i];
    if (pd.cooldown > 0) continue;
    if (Math.abs(pcx - pd.x) < pd.r + 12 && Math.abs((p.y + p.h) - pd.y) < 18 && p.grounded) {
      pd.cooldown = 1.6;
      if (!game.demoMode) sound.playSlip();
      p.slipTimer = 0.42;
      p.vx = (p.facing || 1) * 380;
      p.vy = -250;
      p.grounded = false;
      p.coyoteTimer = 0;
      p.jumpBuffer = 0;
      p.ragdollTimer = 0.35;
      p.ragdollSpin = (p.facing || 1) * 10;
      p.lastFailReason = FAIL_CAUSES.puddle.cause;
      spawnCallout(pcx, p.y - 20, 'EW! SPLAT!', '#f8fafc', 22);
      addChaosEvent('Pigeon Splat', 85);
    }
  }

  for (let i = 0; i < game.level.cones.length; i++) {
    const cn = game.level.cones[i];
    if (cn.hitCooldown > 0) continue;
    if (rectOverlap(p.x, p.y, p.w, p.h, cn.x - 16, cn.y - 42, 32, 42) && p.invulnTimer <= 0) {
      cn.hitCooldown = 0.9;
      const dir = pcx < cn.x ? -1 : 1;
      if (!game.demoMode) sound.playBonk();
      hurtPlayer(20, 'cone', dir * 480, -370, 0.55, 'BONKED BY CONE', 'Cone 1v1');
    }
  }

  for (let i = 0; i < game.level.hammers.length; i++) {
    const hm = game.level.hammers[i];
    // Canvas ctx.rotate(+angle) maps (0, +length) -> (-length*sin(angle), +length*cos(angle))!
    const hx = hm.x - Math.sin(hm.angle) * hm.length;
    const hy = hm.y + Math.cos(hm.angle) * hm.length;
    if (circleRectOverlap(hx, hy, 25, p.x, p.y, p.w, p.h) && p.invulnTimer <= 0) {
      const swingVel = (hm.angle - hm.prevAngle) / dt;
      // Increasing angle swings the mallet LEFT (-x), decreasing swings RIGHT (+x)
      const dir = swingVel === 0 ? (pcx < hx ? -1 : 1) : -Math.sign(swingVel);
      if (!game.demoMode) { sound.playBonk(); game.hitstop = 0.055; }
      hurtPlayer(28, 'hammer', dir * 680, -490, 0.85, 'YEET!', 'Hammer Hit');
    }
  }

  for (let i = 0; i < game.level.balls.length; i++) {
    const ball = game.level.balls[i];
    if (circleRectOverlap(ball.x, ball.y, ball.r * 0.9, p.x, p.y, p.w, p.h) && p.invulnTimer <= 0) {
      const dir = pcx < ball.x ? -1 : 1;
      const isCart = ball.kind === 'cart';
      const dmg = ball.kind === 'beach' ? 16 : 26;
      if (!game.demoMode) { sound.playBonk(); game.hitstop = 0.04; }
      hurtPlayer(
        dmg, isCart ? 'cart' : 'ball',
        dir * (isCart ? 610 : ball.kind === 'beach' ? 490 : 590), -420, 0.65,
        isCart ? 'CLEANUP AISLE 3!' : ball.kind === 'beach' ? 'BOOP!' : 'BONK!',
        isCart ? 'Rogue Cart' : 'Rolling Ball'
      );
    }
  }

  if (!game.demoMode) {
    for (let i = 0; i < game.level.coins.length; i++) {
      const c = game.level.coins[i];
      if (c.collected) continue;
      if (Math.hypot(pcx - c.x, pcy - c.y) < (c.juice || c.big ? 46 : 38)) {
        c.collected = true;
        const val = (c.juice || c.big) ? 5 : 1;
        game.runCoins += val;
        if (save.cursedEnabled) progressQuest('cursed_coins_50', val);
        if (c.juice) {
          sound.playJuice();
          haptic([12, 24, 14]);
          const prevHp = game.hp;
          const healAmount = isHardMode() ? 5 : 10;
          if (prevHp < MAX_HP) {
            game.hp = Math.min(MAX_HP, prevHp + healAmount);
          }
          const gainedHp = Math.round(game.hp - prevHp);
          spawnRing(c.x, c.y, 34, gainedHp > 0 ? '#4ade80' : '#fb923c');
          spawnParticles(c.x, c.y, 14, {
            colors: gainedHp > 0 ? ['#4ade80', '#86efac', '#ff9f1c', '#fde047'] : ['#ff9f1c', '#fb923c', '#fde047', '#fff7ed'],
            minSpeed: 70, maxSpeed: 230, lift: 85, size: 5.5, shape: 'circle', life: 0.48,
          });
          if (gainedHp > 0) {
            spawnCallout(c.x, c.y - 22, `JUICE! +${gainedHp} HP`, '#4ade80', 26);
            hudHealthWrap.classList.remove('heal-flash');
            void hudHealthWrap.offsetWidth;
            hudHealthWrap.classList.add('heal-flash');
            updateHud();
          } else {
            spawnCallout(c.x, c.y - 22, 'JUICE! +5', '#ff9f1c', 26);
          }
        } else {
          sound.playCoin(c.big);
          haptic(8);
          spawnParticles(c.x, c.y, c.big ? 10 : 5, {
            colors: ['#fde047', '#fffbeb', '#fbbf24'], minSpeed: 60, maxSpeed: 200, lift: 70, size: 4.5, shape: 'star', life: 0.42,
          });
          if (c.big) spawnCallout(c.x, c.y - 18, '+5!', '#fde047', 24);
        }
      }
    }
  }

  for (let i = 0; i < game.level.checkpoints.length; i++) {
    const cp = game.level.checkpoints[i];
    if (!cp.activated && Math.abs(pcx - cp.x) < 42 && Math.abs((p.y + p.h) - cp.y) < 110) {
      cp.activated = true;
      game.respawnPoint = { x: cp.x - p.w * 0.5, y: cp.y - p.h - 14 };
      if (!game.demoMode) {
        sound.playCheckpoint();
        spawnConfettiBurst(cp.x, cp.y - 68, 20);
        spawnCallout(cp.x, cp.y - 96, 'CHECKPOINT!', '#4ade80', 22);
        game.hp = Math.min(MAX_HP, game.hp + (isHardMode() ? 10 : 20));
      }
    }
  }

  if (game.level.fakeFinish && !game.level.fakeFinish.triggered && pcx >= game.level.fakeFinish.x) {
    game.level.fakeFinish.triggered = true;
    if (!game.demoMode) {
      sound.playFakeFinish();
      spawnParticles(game.level.fakeFinish.x, game.level.fakeFinish.y - 90, 12, {
        colors: ['#d4a373', '#e9c499', '#ff2a5f'], minSpeed: 60, maxSpeed: 220, lift: 90, size: 5,
      });
      spawnCallout(game.level.fakeFinish.x, game.level.fakeFinish.y - 155, 'ARRE RUK!', '#ff2a5f', 32);
    }
  }

  if (p.y > game.level.killY) {
    if (game.demoMode) {
      game.demoRespawnTimer = 0.01;
    } else if (game.isDemoRun) {
      sound.playRespawn();
      respawnAtCheckpoint();
      spawnCallout(p.x + p.w * 0.5, p.y - 48, 'SAFE POP! TRY AGAIN', '#4ade80', 20);
    } else {
      const pitDmg = isHardMode()
        ? 45
        : ((game.mode === 'city' && game.levelIndex <= 1) ? 15 : 22);
      sound.playFall();
      game.falls++;
      save.totalFalls++;
      game.hp = Math.max(0, game.hp - pitDmg);
      game.bonks++;
      game.damageFlash = 1.0;
      p.lastFailReason = FAIL_CAUSES.pit.cause;
      addChaosEvent('Gravity Won', 70);
      if (game.hp <= 0) {
        flushChaosChain();
        addTombstone(save, game.level.id, Math.max(40, game.respawnPoint.x + 120), game.level.finishY || 460, FAIL_CAUSES.pit.tomb);
        triggerDramaticFreeze(true, null, `${FAIL_CAUSES.pit.cause} (0 HP left)`);
      } else {
        respawnAtCheckpoint();
        spawnCallout(p.x + p.w * 0.5, p.y - 54, `-${pitDmg} HP (PIT)`, '#ff4d63', 20);
      }
    }
  }

  if (!game.demoMode && Number.isFinite(game.level.finishX) && pcx >= game.level.finishX) {
    if (game.isDemoRun) {
      completeDemo();
    } else {
      flushChaosChain();
      triggerWin();
    }
  }

  if (game.isDemoRun) updateDemoBanner();
  applySpringWobble(p, dt, game.time, outfit.perk === 'extraWobble');
}

// ==================== WIN / FAIL & SHARE CARD EXPORT ====================
function starsToString(count) {
  return '★'.repeat(count) + '☆'.repeat(5 - count);
}

function triggerWin() {
  sound.playWin();
  haptic([16, 40, 22]);
  game.player.expression = 'win';
  spawnConfettiBurst(game.level.finishX, game.level.finishY - 120, 64);

  const cursedMult = save.cursedEnabled ? 1.5 : 1;
  const bonusCoins = 25 + game.levelIndex * 10;
  const cloutCoins = Math.floor(game.runClout / 10);
  const totalEarned = Math.round((game.runCoins + bonusCoins + cloutCoins) * cursedMult);
  save.coins += totalEarned;

  if (!save.clearedLevels.includes(game.levelIndex)) save.clearedLevels.push(game.levelIndex);
  const coinPct = game.runCoins / Math.max(1, game.levelCoinTotal);
  const cityStars = computeCityStars(game.elapsed, game.hp, coinPct, game.level);
  if (!save.levelCityStars[game.levelIndex] || cityStars > save.levelCityStars[game.levelIndex]) {
    save.levelCityStars[game.levelIndex] = cityStars;
  }
  if (!save.levelBestCoins[game.levelIndex] || game.runCoins > save.levelBestCoins[game.levelIndex]) {
    save.levelBestCoins[game.levelIndex] = game.runCoins;
  }

  const stars = computeStarRating(true, game.hp, game.falls, game.bonks, game.elapsed, game.level);
  if (!save.levelStars[game.levelIndex] || stars > save.levelStars[game.levelIndex]) {
    save.levelStars[game.levelIndex] = stars;
  }

  let isRecord = false;
  const prevBest = save.bestTimes[game.levelIndex];
  if (!prevBest || game.elapsed < prevBest) {
    save.bestTimes[game.levelIndex] = game.elapsed;
    isRecord = true;
    if (game.mode === 'timetrial' && game.ghostRecording.length > 0) {
      save.ghosts[game.levelIndex] = game.ghostRecording;
    }
  }
  const medal = getMedalForTime(game.level, game.elapsed);
  if (medal === 'gold' && game.mode === 'timetrial') save.coins += 20;

  progressQuest('clear_2', 1);
  if (game.hp >= MAX_HP) progressQuest('finish_100hp', 1);
  checkAllAchievements({ won: true, hp: game.hp });
  saveLocalAndCloud(save);
  updateCoinDisplays();

  const verdict = game.hp <= 24
    ? LOW_HP_VERDICT
    : WIN_VERDICTS[Math.floor(Math.random() * WIN_VERDICTS.length)];
  const starStr = starsToString(stars);

  game.lastShareSummary = {
    type: 'win',
    title: game.mode === 'timetrial' && medal === 'gold' ? 'GOLD LEGEND!' : 'LEVEL CLEARED!',
    subtitle: verdict,
    stars: starStr,
    stat1Label: 'TIME',
    stat1Val: formatTime(game.elapsed),
    coins: `+${totalEarned}`,
    falls: String(game.falls),
    bonks: String(game.bonks),
    clout: `+${game.runClout}`,
    levelName: game.level.name,
    cursed: save.cursedEnabled ? `${dailyCurse.emoji} ${dailyCurse.name}` : '',
  };

  document.getElementById('win-medal').textContent = medal === 'gold' ? '🥇' : medal === 'silver' ? '🥈' : medal === 'bronze' ? '🥉' : '🏆';
  document.getElementById('win-title').textContent = game.lastShareSummary.title;
  document.getElementById('win-stars').textContent = '★'.repeat(cityStars) + '☆'.repeat(3 - cityStars);
  document.getElementById('win-verdict').textContent = verdict;
  document.getElementById('win-time').textContent = formatTime(game.elapsed);
  document.getElementById('win-coins').textContent = `+${totalEarned}`;
  document.getElementById('win-falls').textContent = game.falls;
  document.getElementById('win-clout').textContent = `+${game.runClout}`;
  const curseTag = document.getElementById('win-cursed-tag');
  curseTag.classList.toggle('hidden', !save.cursedEnabled);
  if (save.cursedEnabled) curseTag.textContent = `${dailyCurse.emoji} ${dailyCurse.name} • 1.5× BONUS`;
  document.getElementById('win-record-badge').classList.toggle('hidden', !isRecord);
  document.getElementById('btn-win-next').textContent = game.levelIndex < LEVEL_META.length - 1 ? 'NEXT LEVEL' : 'PLAY AGAIN';

  const beatLevel5 = game.levelIndex === 4 && (game.mode === 'city' || game.mode === 'timetrial');
  if (btnWinCredits) btnWinCredits.classList.toggle('hidden', !beatLevel5);

  if (beatLevel5) {
    openCredits('win');
  } else {
    setScreen('win');
  }
}

function triggerFail() {
  sound.playFail(isNearFinishLine());
  haptic([24, 30, 36]);
  const cloutCoins = Math.floor(game.runClout / 10);
  const earned = game.runCoins + cloutCoins;
  save.coins += earned;

  let isRecord = false;
  if (game.mode === 'endless') {
    progressQuest('endless_150', game.distance, true);
    if (game.distance > save.endlessBest) {
      save.endlessBest = game.distance;
      isRecord = true;
    }
  }
  checkAllAchievements({ won: false, hp: 0 });
  saveLocalAndCloud(save);
  updateCoinDisplays();

  const stat1Label = game.mode === 'endless' ? 'DISTANCE' : 'PROGRESS';
  const stat1Val = game.mode === 'endless'
    ? `${game.distance}m`
    : `${Math.max(0, Math.min(99, Math.floor(((game.player.x - game.level.spawn.x) / Math.max(1, game.level.finishX - game.level.spawn.x)) * 100)))}%`;
  const starStr = starsToString(computeStarRating(false, 0, game.falls, game.bonks, game.elapsed, game.level));

  game.lastShareSummary = {
    type: 'fail',
    title: game.deathFreeze.caption || 'SKILL ISSUE',
    subtitle: game.player.lastFailReason,
    stars: starStr,
    stat1Label,
    stat1Val,
    coins: `+${earned}`,
    falls: String(game.falls),
    bonks: String(game.bonks),
    clout: `+${game.runClout}`,
    levelName: game.level.name,
    cursed: save.cursedEnabled ? `${dailyCurse.emoji} ${dailyCurse.name}` : '',
  };

  document.getElementById('fail-title').textContent = game.lastShareSummary.title;
  document.getElementById('fail-stars').textContent = starStr;
  document.getElementById('fail-reason').textContent = game.player.lastFailReason;
  document.getElementById('fail-stat1-label').textContent = stat1Label;
  document.getElementById('fail-stat1-val').textContent = stat1Val;
  document.getElementById('fail-coins').textContent = `+${earned}`;
  document.getElementById('fail-falls').textContent = game.falls;
  document.getElementById('fail-clout').textContent = `+${game.runClout}`;
  document.getElementById('fail-record-badge').classList.toggle('hidden', !isRecord);

  setScreen('fail');
}

function buildShareText(s) {
  return [
    `FLIP FLOP CITY — ${s.levelName}`,
    `${s.stars} ${s.title}`,
    `${s.stat1Label}: ${s.stat1Val} | Coins: ${s.coins} | Falls: ${s.falls} | Clout: ${s.clout}`,
    s.subtitle,
    s.cursed ? `Cursed Mode: ${s.cursed}` : null,
  ].filter(Boolean).join('\n');
}

async function copyShareSummary(btnId) {
  const s = game.lastShareSummary;
  if (!s) return;
  const text = buildShareText(s);
  const btn = document.getElementById(btnId);
  const old = btn.textContent;
  // Prefer native mobile Web Share API (WhatsApp / Instagram / Messages)
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: `Flip Flop City — ${s.title}`, text });
      btn.textContent = 'SHARED!';
      setTimeout(() => { btn.textContent = old; }, 1400);
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  navigator.clipboard?.writeText(text).catch(() => {});
  btn.textContent = 'COPIED!';
  setTimeout(() => { btn.textContent = old; }, 1400);
}

function downloadShareCardPng() {
  const s = game.lastShareSummary;
  if (!s) return;
  const c = document.createElement('canvas');
  c.width = 720;
  c.height = 440;
  const g = c.getContext('2d');

  const grad = g.createLinearGradient(0, 0, 0, 440);
  grad.addColorStop(0, s.type === 'win' ? '#38bdf8' : '#ff2a5f');
  grad.addColorStop(1, s.type === 'win' ? '#4ade80' : '#0f172a');
  g.fillStyle = grad;
  g.fillRect(0, 0, 720, 440);

  g.fillStyle = '#fffdf8';
  g.strokeStyle = '#172033';
  g.lineWidth = 10;
  g.beginPath();
  g.roundRect(36, 32, 648, 376, 32);
  g.fill();
  g.stroke();

  g.fillStyle = '#172033';
  g.font = '700 21px Fredoka, system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText(`FLIP FLOP CITY • ${s.levelName.toUpperCase()}`, 360, 82);

  g.fillStyle = s.type === 'win' ? '#16a34a' : '#e11d48';
  g.font = '700 50px Fredoka, system-ui, sans-serif';
  g.fillText(s.title, 360, 140);

  g.fillStyle = s.type === 'win' ? '#f59e0b' : '#fb7185';
  g.font = '700 32px system-ui, sans-serif';
  g.fillText(s.stars, 360, 182);

  g.fillStyle = '#172033';
  g.font = '700 22px Nunito, system-ui, sans-serif';
  g.fillText(s.subtitle, 360, 224);

  const boxes = [
    [s.stat1Label, s.stat1Val],
    ['FALLS', s.falls],
    ['CLOUT', s.clout],
    ['COINS', s.coins],
  ];
  boxes.forEach(([lbl, val], i) => {
    const bx = 76 + i * 146;
    g.fillStyle = '#fef9c3';
    g.strokeStyle = '#172033';
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(bx, 256, 128, 86, 18);
    g.fill();
    g.stroke();
    g.fillStyle = '#475569';
    g.font = '800 14px Nunito, system-ui, sans-serif';
    g.fillText(lbl, bx + 64, 284);
    g.fillStyle = '#172033';
    g.font = '700 27px Fredoka, system-ui, sans-serif';
    g.fillText(val, bx + 64, 320);
  });

  g.fillStyle = '#64748b';
  g.font = '700 16px Fredoka, system-ui, sans-serif';
  g.fillText(s.cursed ? `Cursed City: ${s.cursed}` : 'Wobble. Fall. Get back up. Become a legend.', 360, 380);

  // Share PNG file natively on mobile if supported; otherwise download PNG!
  c.toBlob(async (blob) => {
    if (blob && typeof navigator.share === 'function' && typeof File === 'function') {
      const file = new File([blob], `flip-flop-city-${s.type}.png`, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ title: `Flip Flop City — ${s.title}`, text: buildShareText(s), files: [file] });
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
    }
    const link = document.createElement('a');
    link.download = `flip-flop-city-${s.type}.png`;
    link.href = c.toDataURL('image/png');
    link.click();
  }, 'image/png');
}

// ==================== GHOST SAMPLING ====================
function getGhostFrame() {
  if (game.mode !== 'timetrial' || !game.ghostPlayback || !game.ghostPlayback.length) return null;
  const t = game.elapsed;
  const arr = game.ghostPlayback;
  let f = arr[0];
  for (let i = 0; i < arr.length; i++) {
    if (arr[i].t <= t) f = arr[i];
    else break;
  }
  return f;
}

// ==================== MAIN RENDER LOOP (SINGLE RAF GUARD) ====================
let rafId = null;
let lastTs = performance.now();
let accumulator = 0;

function updatePerfStats(rawDt) {
  perf.lastFrameMs = rawDt * 1000;
  perf.frames++;
  perf.elapsed += rawDt;
  if (perf.elapsed >= 0.5) {
    perf.curFps = Math.round(perf.frames / perf.elapsed);
    perf.avgFps = Math.round(perf.avgFps * 0.65 + perf.curFps * 0.35);
    const windowSec = perf.elapsed;
    perf.frames = 0;
    perf.elapsed = 0;

    // Sustained low-FPS downgrade prompt (only after >3s continuously below 28 FPS in active play!)
    if (game.screen === 'playing' && !perf.suggestDismissed && getQuality() !== 'low') {
      if (perf.curFps < 28) {
        perf.lowFpsStreak += windowSec;
        if (perf.lowFpsStreak >= 3.0) {
          perf.suggestedQuality = getQuality() === 'high' ? 'medium' : 'low';
          fpsSuggestTarget.textContent = perf.suggestedQuality.toUpperCase();
          fpsSuggestToast.classList.remove('hidden');
        }
      } else {
        perf.lowFpsStreak = 0;
      }
    }

    if (perfOverlayEnabled) {
      const entCount = game.level.platforms.length + game.level.coins.length +
        game.level.balls.length + game.level.cones.length +
        game.level.pigeons.length + activeParticles.length + activeCallouts.length;
      perfFpsEl.textContent = `FPS: ${perf.curFps} (avg ${perf.avgFps})`;
      perfMsEl.textContent = `Frame: ${perf.lastFrameMs.toFixed(1)} ms`;
      perfEntEl.textContent = `Entities: ${entCount} (pool ${particlePool.length})`;
      perfMetaEl.textContent = `DPR: ${perf.dpr.toFixed(2)} • ${getQuality().toUpperCase()}`;
    }
  }
}

// Pre-allocated scratch theme object for zero-allocation Endless Chaos palette cycling
const endlessScratchTheme = { ...THEME_ORDER[0] };
let lastEndlessKey = '';
function _lerpHex(h1, h2, t) {
  const n1 = parseInt(h1.slice(1), 16);
  const n2 = parseInt(h2.slice(1), 16);
  const r1 = (n1 >> 16) & 255, g1 = (n1 >> 8) & 255, b1 = n1 & 255;
  const r2 = (n2 >> 16) & 255, g2 = (n2 >> 8) & 255, b2 = n2 & 255;
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const b = Math.round(b1 + (b2 - b1) * t);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}
function getEndlessThemeOverride() {
  if (game.mode !== 'endless' || game.demoMode) return null;
  const cycle = Math.max(0, game.distance) / 180;
  const idx = Math.floor(cycle) % THEME_ORDER.length;
  const nextIdx = (idx + 1) % THEME_ORDER.length;
  const frac = cycle - Math.floor(cycle);
  // Hold each palette for 70% of the segment, then smoothly cross-fade over final 30% (quantized to prevent gradient thrash)
  const rawT = frac > 0.7 ? (frac - 0.7) / 0.3 : 0;
  const t = Math.round(rawT * 20) / 20;
  const key = `${idx}|${t}`;
  if (key === lastEndlessKey) return endlessScratchTheme;
  lastEndlessKey = key;
  const a = THEME_ORDER[idx];
  const b = THEME_ORDER[nextIdx];
  endlessScratchTheme.id = a.id;
  endlessScratchTheme.name = a.name;
  endlessScratchTheme.skyTop = t === 0 ? a.skyTop : _lerpHex(a.skyTop, b.skyTop, t);
  endlessScratchTheme.skyMid = t === 0 ? a.skyMid : _lerpHex(a.skyMid, b.skyMid, t);
  endlessScratchTheme.skyBottom = t === 0 ? a.skyBottom : _lerpHex(a.skyBottom, b.skyBottom, t);
  endlessScratchTheme.sunColor = t === 0 ? a.sunColor : _lerpHex(a.sunColor, b.sunColor, t);
  endlessScratchTheme.hillFar = t === 0 ? a.hillFar : _lerpHex(a.hillFar, b.hillFar, t);
  endlessScratchTheme.hillNear = t === 0 ? a.hillNear : _lerpHex(a.hillNear, b.hillNear, t);
  endlessScratchTheme.deckTop = t === 0 ? a.deckTop : _lerpHex(a.deckTop, b.deckTop, t);
  endlessScratchTheme.deckSide = t === 0 ? a.deckSide : _lerpHex(a.deckSide, b.deckSide, t);
  endlessScratchTheme.skyBlendTarget = endlessScratchTheme.skyBottom;
  endlessScratchTheme.bldColors = a.bldColors;
  endlessScratchTheme.windowColor = a.windowColor;
  endlessScratchTheme.litWindows = t > 0.5 ? b.litWindows : a.litWindows;
  endlessScratchTheme.cranes = t > 0.5 ? b.cranes : a.cranes;
  endlessScratchTheme.moteColor = a.moteColor;
  endlessScratchTheme.moteKind = a.moteKind;
  endlessScratchTheme.cloudTop = a.cloudTop;
  endlessScratchTheme.cloudShade = a.cloudShade;
  endlessScratchTheme.horizonGlow = a.horizonGlow;
  endlessScratchTheme.hillShade = a.hillShade;
  endlessScratchTheme.rimLight = a.rimLight;
  return endlessScratchTheme;
}

function frame(ts) {
  const rawDt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
  lastTs = ts;

  if (!document.hidden && game.screen !== 'paused') {
    accumulator += rawDt;
    while (accumulator >= FIXED_DT) {
      stepSimulation(FIXED_DT);
      accumulator -= FIXED_DT;
    }
  }

  renderWorld(ctx, game.viewportW, game.viewportH, {
    level: game.level,
    camera: game.camera,
    player: game.player,
    outfit: getOutfitById(save.equippedOutfit),
    time: game.time,
    particles: activeParticles,
    callouts: activeCallouts,
    ghostFrame: game.screen === 'playing' ? getGhostFrame() : null,
    tombstones: getCombinedTombstones(),
    cursedModifier: (!game.isDemoRun && save.cursedEnabled) ? dailyCurse : null,
    deathFreeze: game.deathFreeze,
    damageFlash: game.damageFlash,
    armorFlash: game.armorFlash,
    themeOverride: getEndlessThemeOverride(),
    assets: graphicsAssets,
    quality: getQuality(),
  });

  if (game.screen === 'wardrobe') renderWardrobePreview();
  updatePerfStats(rawDt);

  rafId = requestAnimationFrame(frame);
}

function startMainLoop() {
  if (rafId !== null) return;
  lastTs = performance.now();
  rafId = requestAnimationFrame(frame);
}

// Auto-pause on hidden tab & suspend music timer cleanly
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearInputs();
    sound.suspendForHiddenTab();
    if (game.screen === 'playing') setScreen('paused');
  } else {
    lastTs = performance.now();
    accumulator = 0;
    if (game.screen !== 'paused') sound.resumeFromVisibleTab();
  }
});

// ==================== WARDROBE PREVIEW ====================
const previewChar = createCharacterState(0, 0);
function renderWardrobePreview() {
  const w = previewCanvas.width;
  const h = previewCanvas.height;
  previewCtx.clearRect(0, 0, w, h);

  const bounce = Math.abs(Math.sin(game.time * 3.8)) * 10;
  previewCtx.fillStyle = 'rgba(15, 23, 42, 0.16)';
  previewCtx.beginPath();
  previewCtx.ellipse(w * 0.5, h * 0.84, 42 - bounce * 0.8, 11, 0, 0, Math.PI * 2);
  previewCtx.fill();

  const selOutfit = getOutfitById(game.wardrobeSelected);
  previewChar.vx = Math.sin(game.time * 2.1) * 90;
  previewChar.vy = 0;
  previewChar.grounded = true;
  previewChar.facing = Math.sin(game.time * 1.1) >= 0 ? 1 : -1;
  previewChar.expression = 'win';
  applySpringWobble(previewChar, 1 / 60, game.time, selOutfit.perk === 'extraWobble');

  drawCharacter(previewCtx, previewChar, selOutfit, game.time, {
    cx: w * 0.5, footY: h * 0.83 - bounce, scale: 1.95, preview: true,
    assets: getQuality() === 'high' ? graphicsAssets : null,
  });
}

function renderWardrobeUI() {
  checkLegendMilestone();
  const grid = document.getElementById('outfit-grid');
  grid.innerHTML = '';
  const selectedOutfit = getOutfitById(game.wardrobeSelected);
  const owned = save.ownedOutfits.includes(selectedOutfit.id);
  const equipped = save.equippedOutfit === selectedOutfit.id;
  const isLockedMilestone = Boolean(selectedOutfit.milestone && !owned);

  document.getElementById('preview-outfit-name').textContent = selectedOutfit.name;
  document.getElementById('preview-outfit-desc').textContent = isLockedMilestone
    ? `Locked: ${selectedOutfit.milestoneHint}`
    : selectedOutfit.desc;
  const actionBtn = document.getElementById('btn-outfit-action');
  if (equipped) {
    actionBtn.textContent = 'EQUIPPED';
    actionBtn.className = 'btn btn-ghost btn-sm';
    actionBtn.disabled = true;
  } else if (owned) {
    actionBtn.textContent = 'EQUIP';
    actionBtn.className = 'btn btn-accent btn-sm';
    actionBtn.disabled = false;
  } else if (isLockedMilestone) {
    actionBtn.textContent = 'MILESTONE LOCKED';
    actionBtn.className = 'btn btn-ghost btn-sm';
    actionBtn.disabled = true;
  } else {
    actionBtn.textContent = `BUY • ${selectedOutfit.price}`;
    actionBtn.className = save.coins >= selectedOutfit.price ? 'btn btn-primary btn-sm' : 'btn btn-ghost btn-sm';
    actionBtn.disabled = save.coins < selectedOutfit.price;
  }

  for (const o of OUTFITS) {
    const isOwned = save.ownedOutfits.includes(o.id);
    const isEq = save.equippedOutfit === o.id;
    const isSel = game.wardrobeSelected === o.id;
    const isMilestoneLocked = Boolean(o.milestone && !isOwned);
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `outfit-card${isSel ? ' selected' : ''}${isEq ? ' equipped' : ''}${isMilestoneLocked ? ' locked-milestone' : ''}`;
    card.innerHTML = `
      <div class="outfit-swatch" style="background:${o.body}">${isMilestoneLocked ? '🔒' : o.emoji}</div>
      <div class="outfit-title">${o.name}</div>
      <div class="outfit-price">${isEq ? 'Wearing' : isOwned ? 'Owned' : (isMilestoneLocked ? 'Milestone' : `${o.price} coins`)}</div>
    `;
    card.addEventListener('click', () => {
      sound.unlock();
      sound.playClick();
      game.wardrobeSelected = o.id;
      renderWardrobeUI();
    });
    grid.appendChild(card);
  }
  updateCoinDisplays();
}

// ==================== MODES / LEVEL PICKER UI ====================
function renderModesUI() {
  updateCursedUI();
  document.getElementById('mode-city-progress').textContent = `${save.clearedLevels.length}/${LEVEL_META.length}`;
  document.getElementById('mode-endless-best').textContent = `Best: ${save.endlessBest}m`;
  let medals = 0;
  for (const lv of LEVEL_META) {
    if (getMedalForTime(lv, save.bestTimes[lv.id])) medals++;
  }
  document.getElementById('mode-timetrial-medals').textContent = `${medals} Medal${medals === 1 ? '' : 's'}`;

  document.querySelectorAll('[data-picker-mode]').forEach((tab) => {
    tab.classList.toggle('active', tab.dataset.pickerMode === game.pickerMode);
  });
  document.getElementById('level-picker-title').textContent =
    game.pickerMode === 'timetrial' ? 'Time Trial Tracks' : 'City Run Levels & 3-Star Targets';

  const grid = document.getElementById('level-grid');
  grid.innerHTML = '';
  grid.classList.toggle('level-grid-list', game.pickerMode === 'city');

  for (const lv of LEVEL_META) {
    const cleared = save.clearedLevels.includes(lv.id);
    const best = save.bestTimes[lv.id];
    const cityStars = Math.min(3, Number(save.levelCityStars[lv.id]) || (cleared ? 1 : 0));
    const medal = getMedalForTime(lv, best);
    const medalIcon = medal === 'gold' ? '🥇' : medal === 'silver' ? '🥈' : medal === 'bronze' ? '🥉' : cleared ? '✅' : SVG_PLAY_MINI;
    const metaText = best ? formatTime(best) : '--:--.--';

    if (game.pickerMode === 'city') {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = `level-tile level-row${cleared ? ' cleared' : ''}`;
      tile.innerHTML = `
        <div class="level-row-left">
          <span class="level-row-num">${lv.num}</span>
          <div class="level-row-info">
            <div class="level-row-title">${lv.name}</div>
            <div class="level-row-targets">
              <span class="target-chip">★ Finish</span>
              <span class="target-chip">★ ≤${lv.medals.silver}s</span>
              <span class="target-chip">★ ≥75% coins / 70 HP</span>
            </div>
          </div>
        </div>
        <div class="level-row-right">
          <span class="level-row-stars">${'★'.repeat(cityStars)}${'☆'.repeat(3 - cityStars)}</span>
          <span class="level-row-time">${best ? `Best ${metaText}` : 'Not cleared'}</span>
        </div>
      `;
      tile.addEventListener('click', () => startRun('city', lv.id));
      grid.appendChild(tile);
    } else {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = `level-tile${cleared ? ' cleared' : ''}`;
      tile.innerHTML = `
        <span class="level-num">${lv.num}</span>
        <span class="level-name">${lv.name}</span>
        <span style="font-size:0.68rem;color:#f59e0b">${'★'.repeat(cityStars)}${'☆'.repeat(3 - cityStars)}</span>
        <span class="level-meta">${medalIcon} ${best ? metaText.slice(0, 5) : 'PLAY'}</span>
      `;
      tile.addEventListener('click', () => startRun('timetrial', lv.id));
      grid.appendChild(tile);
    }
  }

  const recEl = document.getElementById('modes-records-text');
  if (recEl) {
    recEl.textContent = `Records: ${save.coins} coins • ${save.clearedLevels.length}/${LEVEL_META.length} levels • ${save.endlessBest}m best • ${save.totalClout} clout • ${save.achievements.length}/${ACHIEVEMENTS.length} trophies`;
  }
}

// ==================== INPUT BINDINGS ====================
function clearInputs() {
  keys.clear();
  touchPointers.left.clear();
  touchPointers.right.clear();
  touchPointers.jump.clear();
  input.left = false;
  input.right = false;
  input.jumpHeld = false;
  input.jumpPressed = false;
  document.querySelectorAll('.touch-btn').forEach((b) => b.classList.remove('pressed'));
}

function syncKeyboardInput() {
  input.left = keys.has('ArrowLeft') || keys.has('KeyA') || touchPointers.left.size > 0;
  input.right = keys.has('ArrowRight') || keys.has('KeyD') || touchPointers.right.size > 0;
  input.jumpHeld = keys.has('Space') || keys.has('ArrowUp') || keys.has('KeyW') || touchPointers.jump.size > 0;
}

canvas.addEventListener('pointerdown', () => {
  sound.unlock();
  skipDeathFreezeIfActive();
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Backquote') {
    perfOverlayEnabled = !perfOverlayEnabled;
    perfOverlay.classList.toggle('hidden', !perfOverlayEnabled);
    return;
  }
  if (skipDeathFreezeIfActive()) return;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyM') { toggleSfx(); return; }
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (game.screen === 'snazzy' && e.code === 'Escape' && snazzyStepCelebrate && !snazzyStepCelebrate.classList.contains('hidden')) {
      sound.playClick();
      setScreen('auth');
      return;
    }
    if (game.screen === 'credits') { closeCredits(); return; }
    if (game.screen === 'intro') { dismissIntro(false); return; }
    if (game.screen === 'quests' || game.screen === 'trophies' || game.screen === 'admin') { setScreen('title'); return; }
    if (game.screen === 'playing') setScreen('paused');
    else if (game.screen === 'paused') setScreen('playing');
    return;
  }
  if (game.screen === 'credits' && (e.code === 'Enter' || e.code === 'Space')) {
    closeCredits();
    return;
  }
  if (e.code === 'Slash' && e.shiftKey && (game.screen === 'title' || game.screen === 'paused')) {
    openIntro(game.screen);
    return;
  }
  if (game.screen === 'intro' && (e.code === 'Enter' || e.code === 'Space')) {
    dismissIntro(true);
    return;
  }
  if (e.code === 'KeyR' && (game.screen === 'playing' || game.screen === 'fail' || game.screen === 'win')) {
    startRun(game.mode, game.levelIndex);
    return;
  }
  if (e.code === 'Enter' && game.screen === 'title') {
    startRun(game.mode, game.levelIndex);
    return;
  }
  if (!keys.has(e.code) && ['Space', 'ArrowUp', 'KeyW'].includes(e.code)) {
    sound.unlock();
    input.jumpPressed = true;
  }
  keys.add(e.code);
  syncKeyboardInput();
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
  syncKeyboardInput();
});
window.addEventListener('blur', clearInputs);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

function bindTouchBtn(id, key) {
  const el = document.getElementById(id);
  const press = (e) => {
    e.preventDefault();
    sound.unlock();
    skipDeathFreezeIfActive();
    touchPointers[key].add(e.pointerId);
    el.classList.add('pressed');
    if (key === 'jump') input.jumpPressed = true;
    syncKeyboardInput();
  };
  const release = (e) => {
    touchPointers[key].delete(e.pointerId);
    if (touchPointers[key].size === 0) el.classList.remove('pressed');
    syncKeyboardInput();
  };
  el.addEventListener('pointerdown', press);
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
  el.addEventListener('pointerleave', release);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}
bindTouchBtn('touch-left', 'left');
bindTouchBtn('touch-right', 'right');
bindTouchBtn('touch-jump', 'jump');

// ==================== BUTTON WIRING ====================
function toggleSfx() {
  save.sfxMuted = !save.sfxMuted;
  sound.setSfxMuted(save.sfxMuted);
  sound.unlock(true);
  if (!save.sfxMuted) sound.playClick();
  saveLocalAndCloud(save);
  updateAudioIcons();
}

function toggleMusic() {
  save.musicMuted = !save.musicMuted;
  sound.setMusicMuted(save.musicMuted);
  sound.unlock(true);
  if (!save.musicMuted) {
    sound.startMusic(true);
  }
  saveLocalAndCloud(save);
  updateAudioIcons();
}

function setBackupStatus(msg, kind = '') {
  const el = document.getElementById('save-backup-status');
  if (el) {
    el.textContent = msg;
    el.className = `save-backup-note${kind ? ` ${kind}` : ''}`;
  }
  const rec = document.getElementById('modes-records-text');
  if (rec && kind) {
    rec.textContent = msg;
    setTimeout(() => { if (game.screen === 'modes') renderModesUI(); }, 2200);
  }
}

function exportSaveJson() {
  try {
    const json = exportSavePayload(save);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'flip-flop-city-save.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setBackupStatus('Backup downloaded! (flip-flop-city-save.json)', 'ok');
    sound.playClick();
  } catch {
    setBackupStatus('Could not export save file.', 'err');
  }
}

function handleImportSaveFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const cleaned = sanitizeImportedSave(String(reader.result || ''));
      Object.assign(save, cleaned);
      ensureDailyQuests(save);
      checkLegendMilestone();
      saveLocalAndCloud(save);
      sound.setSfxMuted(save.sfxMuted);
      sound.setMusicMuted(save.musicMuted);
      updateAudioIcons();
      updateQualityUI();
      updateSpeedUI();
      updateDifficultyUI();
      updateCursedUI();
      updateCoinDisplays();
      updateProgressBadges();
      if (game.screen === 'modes') renderModesUI();
      if (game.screen === 'wardrobe') renderWardrobeUI();
      if (game.screen === 'quests') renderQuestsUI();
      if (game.screen === 'trophies') renderTrophiesUI();
      resizeCanvas();
      setBackupStatus(`Loaded ${save.coins} coins & ${save.clearedLevels.length} levels!`, 'ok');
      sound.playBuy();
    } catch {
      setBackupStatus('Invalid save file — pick a Flip Flop City JSON backup.', 'err');
    }
  };
  reader.onerror = () => setBackupStatus('Could not read that file.', 'err');
  reader.readAsText(file);
}

const importInputEl = document.getElementById('input-import-save');
document.getElementById('btn-export-save').addEventListener('click', exportSaveJson);
document.getElementById('btn-modes-export-save').addEventListener('click', exportSaveJson);
document.getElementById('btn-import-save').addEventListener('click', () => { importInputEl.value = ''; importInputEl.click(); });
document.getElementById('btn-modes-import-save').addEventListener('click', () => { importInputEl.value = ''; importInputEl.click(); });
importInputEl.addEventListener('change', (e) => handleImportSaveFile(e.target.files?.[0]));

function toggleHaptics() {
  save.hapticsEnabled = !save.hapticsEnabled;
  if (save.hapticsEnabled) haptic(12);
  sound.unlock(true);
  sound.playClick();
  saveLocalAndCloud(save);
  updateAudioIcons();
}

document.getElementById('btn-mute').addEventListener('click', toggleSfx);
document.getElementById('btn-title-sfx').addEventListener('click', toggleSfx);
document.getElementById('btn-title-music').addEventListener('click', toggleMusic);
document.getElementById('btn-pause-sfx').addEventListener('click', toggleSfx);
document.getElementById('btn-pause-music').addEventListener('click', toggleMusic);
document.getElementById('btn-pause-haptics').addEventListener('click', toggleHaptics);
document.getElementById('btn-dismiss-rotate').addEventListener('click', () => {
  game.rotateDismissed = true;
  updateRotateHint();
});
document.getElementById('btn-open-quests').addEventListener('click', () => {
  sound.unlock();
  sound.playClick();
  renderQuestsUI();
  setScreen('quests');
});
document.getElementById('btn-close-quests').addEventListener('click', () => { sound.playClick(); setScreen('title'); });
document.getElementById('btn-open-trophies').addEventListener('click', () => {
  sound.unlock();
  sound.playClick();
  renderTrophiesUI();
  setScreen('trophies');
});
document.getElementById('btn-close-trophies').addEventListener('click', () => { sound.playClick(); setScreen('title'); });
document.getElementById('btn-hud-gfx').addEventListener('click', cycleQuality);
document.getElementById('btn-title-gfx').addEventListener('click', cycleQuality);
document.querySelectorAll('[data-quality-btn]').forEach((btn) => {
  btn.addEventListener('click', () => { sound.unlock(); sound.playClick(); setQuality(btn.dataset.qualityBtn); });
});
document.getElementById('btn-fps-apply').addEventListener('click', () => {
  sound.playClick();
  setQuality(perf.suggestedQuality);
});
document.getElementById('btn-fps-dismiss').addEventListener('click', () => {
  sound.playClick();
  perf.suggestDismissed = true;
  fpsSuggestToast.classList.add('hidden');
});

document.getElementById('btn-toggle-cursed').addEventListener('click', () => {
  sound.unlock();
  sound.playClick();
  save.cursedEnabled = !save.cursedEnabled;
  saveLocalAndCloud(save);
  updateCursedUI();
});

document.getElementById('btn-play-now').addEventListener('click', () => {
  const nextLv = game.mode === 'endless' ? 0 : Math.min(LEVEL_META.length - 1, save.clearedLevels.length);
  startRun(game.mode, nextLv);
});

document.querySelectorAll('[data-quick-mode]').forEach((chip) => {
  chip.addEventListener('click', () => {
    sound.unlock();
    sound.playClick();
    game.mode = chip.dataset.quickMode;
    document.querySelectorAll('[data-quick-mode]').forEach((c) => c.classList.remove('chip-active'));
    chip.classList.add('chip-active');
  });
});

document.getElementById('btn-open-modes').addEventListener('click', () => {
  sound.unlock();
  sound.playClick();
  game.returnScreenFromModal = 'title';
  renderModesUI();
  setScreen('modes');
});
document.getElementById('btn-close-modes').addEventListener('click', () => {
  sound.playClick();
  setScreen(game.returnScreenFromModal);
});
document.getElementById('mode-card-city').addEventListener('click', () => { game.pickerMode = 'city'; renderModesUI(); });
document.getElementById('mode-card-timetrial').addEventListener('click', () => { game.pickerMode = 'timetrial'; renderModesUI(); });
document.getElementById('mode-card-endless').addEventListener('click', () => startRun('endless', 0));
document.querySelectorAll('[data-picker-mode]').forEach((tab) => {
  tab.addEventListener('click', () => { sound.playClick(); game.pickerMode = tab.dataset.pickerMode; renderModesUI(); });
});

function openWardrobe(fromScreen) {
  sound.unlock();
  sound.playClick();
  game.returnScreenFromModal = fromScreen;
  game.wardrobeSelected = save.equippedOutfit;
  renderWardrobeUI();
  setScreen('wardrobe');
}
document.getElementById('btn-open-wardrobe').addEventListener('click', () => openWardrobe('title'));
document.getElementById('btn-pause-wardrobe').addEventListener('click', () => openWardrobe('paused'));
document.getElementById('btn-fail-wardrobe').addEventListener('click', () => openWardrobe('fail'));
document.getElementById('btn-close-wardrobe').addEventListener('click', () => { sound.playClick(); setScreen(game.returnScreenFromModal); });

document.getElementById('btn-outfit-action').addEventListener('click', () => {
  const o = getOutfitById(game.wardrobeSelected);
  if (save.ownedOutfits.includes(o.id)) {
    save.equippedOutfit = o.id;
    sound.playClick();
  } else if (o.milestone) {
    return;
  } else if (save.coins >= o.price) {
    save.coins -= o.price;
    save.ownedOutfits.push(o.id);
    save.equippedOutfit = o.id;
    sound.playBuy();
    checkAllAchievements();
  }
  saveLocalAndCloud(save);
  renderWardrobeUI();
});

document.getElementById('btn-pause').addEventListener('click', () => { sound.playClick(); setScreen('paused'); });
document.getElementById('btn-resume').addEventListener('click', () => { sound.playClick(); setScreen('playing'); });
document.getElementById('btn-restart').addEventListener('click', () => startRun(game.mode, game.levelIndex));
document.getElementById('btn-pause-restart').addEventListener('click', () => startRun(game.mode, game.levelIndex));
document.getElementById('btn-pause-menu').addEventListener('click', () => { sound.playClick(); game.isDemoRun = false; loadDemoScene(); updateCoinDisplays(); setScreen('title'); });

document.getElementById('btn-win-copy').addEventListener('click', () => copyShareSummary('btn-win-copy'));
document.getElementById('btn-win-png').addEventListener('click', downloadShareCardPng);
document.getElementById('btn-fail-copy').addEventListener('click', () => copyShareSummary('btn-fail-copy'));
document.getElementById('btn-fail-png').addEventListener('click', downloadShareCardPng);

document.getElementById('btn-win-next').addEventListener('click', () => {
  const next = game.levelIndex < LEVEL_META.length - 1 ? game.levelIndex + 1 : 0;
  startRun(game.mode, next);
});
document.getElementById('btn-win-retry').addEventListener('click', () => startRun(game.mode, game.levelIndex));
document.getElementById('btn-win-menu').addEventListener('click', () => { sound.playClick(); loadDemoScene(); updateCoinDisplays(); setScreen('title'); });

document.getElementById('btn-fail-retry').addEventListener('click', () => startRun(game.mode, game.levelIndex));
document.getElementById('btn-fail-menu').addEventListener('click', () => { sound.playClick(); loadDemoScene(); updateCoinDisplays(); setScreen('title'); });

function openIntro(fromScreen) {
  sound.unlock();
  sound.playClick();
  game.returnScreenFromModal = fromScreen;
  setScreen('intro');
}

function dismissIntro(goPlay = false) {
  sound.unlock();
  sound.playClick();
  save.introSeen = true;
  saveLocalAndCloud(save);
  if (goPlay) {
    const nextLv = game.mode === 'endless' ? 0 : Math.min(LEVEL_META.length - 1, save.clearedLevels.length);
    startRun(game.mode, nextLv);
  } else {
    setScreen(game.returnScreenFromModal || 'title');
  }
}

document.getElementById('btn-title-help').addEventListener('click', () => openIntro('title'));
document.getElementById('btn-pause-help').addEventListener('click', () => openIntro('paused'));
document.getElementById('btn-close-intro').addEventListener('click', () => dismissIntro(false));
document.getElementById('btn-intro-menu').addEventListener('click', () => dismissIntro(false));
document.getElementById('btn-intro-start').addEventListener('click', () => dismissIntro(true));

// ==================== FIREBASE CLOUD SAVE UI ====================
function updateCloudUI(st) {
  const signedIn = Boolean(st.user);
  const statusClass = st.status === 'synced' ? 'synced' : (st.status === 'error' ? 'error' : '');
  const label = signedIn ? `${st.user.name}: ${st.message}` : st.message;

  ['modes-cloud-status', 'pause-cloud-status'].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = label;
    el.className = `cloud-status-line${statusClass ? ` ${statusClass}` : ''}`;
  });
  if (gateCloudStatus) {
    if (signedIn) {
      gateCloudStatus.textContent = st.status === 'synced'
        ? `Signed in as ${st.user.name} (${save.coins} coins, ${save.clearedLevels.length} lvls). Tap Continue!`
        : (st.status === 'error' ? st.message : `Signed in as ${st.user.name}! Loading cloud save...`);
    } else {
      gateCloudStatus.textContent = st.status === 'idle' ? 'New players get a quick playable demo first!' : st.message;
    }
    gateCloudStatus.className = `cloud-status-line${statusClass ? ` ${statusClass}` : ''}`;
  }
  const btnGateLogin = document.getElementById('btn-gate-login');
  if (btnGateLogin) {
    btnGateLogin.textContent = signedIn
      ? (st.isAdmin ? `👑 CONTINUE AS OWNER` : `☁️ CONTINUE AS ${st.user.name.toUpperCase()}`)
      : '☁️ LOGIN WITH GOOGLE';
  }
  const btnGateSignout = document.getElementById('btn-gate-signout');
  if (btnGateSignout) {
    btnGateSignout.classList.toggle('hidden', !signedIn);
  }
  if (btnTitleAuth) {
    btnTitleAuth.textContent = signedIn ? (st.isAdmin ? '👑 OWNER' : st.user.name) : 'GUEST';
    btnTitleAuth.classList.toggle('signed-in', signedIn && !st.isAdmin);
    btnTitleAuth.classList.toggle('is-admin', Boolean(st.isAdmin));
    btnTitleAuth.title = st.isAdmin ? `Owner: ${OWNER_EMAIL}` : 'Account / Guest mode';
  }
  if (btnOpenAdmin) {
    btnOpenAdmin.classList.toggle('hidden', !st.isAdmin);
  }

  const btnTitleSignout = document.getElementById('btn-title-signout');
  if (btnTitleSignout) {
    btnTitleSignout.classList.toggle('hidden', !signedIn);
  }

  [
    ['btn-modes-cloud-signin', 'btn-modes-cloud-sync', 'btn-modes-cloud-signout'],
    ['btn-pause-cloud-signin', 'btn-pause-cloud-sync', 'btn-pause-cloud-signout'],
  ].forEach(([inId, syncId, outId]) => {
    const bIn = document.getElementById(inId);
    const bSync = document.getElementById(syncId);
    const bOut = document.getElementById(outId);
    if (bIn) bIn.classList.toggle('hidden', signedIn);
    if (bSync) {
      bSync.classList.toggle('hidden', !signedIn);
      bSync.classList.toggle('synced', st.status === 'synced');
      bSync.classList.toggle('error', st.status === 'error');
    }
    if (bOut) bOut.classList.toggle('hidden', !signedIn);
  });

  // Never auto-close #screen-auth-gate when Firebase restores a session in the background!
}

let pendingGateLogin = false;

function isReturningPlayer() {
  return Boolean(
    cloud.lastPullExisted
    || save.demoDone
    || save.introSeen
    || save.clearedLevels.length > 0
    || save.coins > 0
    || save.endlessBest > 0
    || save.totalBonks > 0
    || save.totalFalls > 0
    || save.ownedOutfits.length > 1
  );
}

function enterFromAuthGateAsSignedIn() {
  pendingGateLogin = false;
  game.authMode = 'cloud';
  if (isReturningPlayer()) setScreen('title');
  else startDemo();
}

async function onCloudMerge() {
  const merged = await cloud.pullAndMerge(save);
  if (!merged) {
    if (pendingGateLogin && cloud.user && game.screen === 'auth') {
      pendingGateLogin = false;
      game.authMode = 'cloud';
      setScreen('title');
    }
    return;
  }
  Object.assign(save, merged);
  ensureDailyQuests(save);
  checkLegendMilestone();
  updateCoinDisplays();
  updateAudioIcons();
  updateQualityUI();
  updateSpeedUI();
  updateDifficultyUI();
  updateCursedUI();
  updateProgressBadges();
  updateCloudUI(cloud.getState());
  if (game.screen === 'modes') renderModesUI();
  if (game.screen === 'wardrobe') renderWardrobeUI();
  if (game.screen === 'quests') renderQuestsUI();
  if (game.screen === 'trophies') renderTrophiesUI();
  // Only leave #screen-auth-gate if the user EXPLICITLY tapped Login/Continue!
  if (pendingGateLogin && game.screen === 'auth') {
    enterFromAuthGateAsSignedIn();
  }
}

async function handleSignOut() {
  pendingGateLogin = false;
  sound.unlock();
  sound.playClick();
  await cloud.signOut();
  game.authMode = 'guest';
  cloud.lastPullExisted = false;
  updateCloudUI(cloud.getState());
  setScreen('auth');
}

cloud.onChange = updateCloudUI;
['btn-modes-cloud-signin', 'btn-pause-cloud-signin'].forEach((id) => {
  document.getElementById(id).addEventListener('click', () => {
    sound.unlock();
    sound.playClick();
    cloud.signInWithGoogle(onCloudMerge);
  });
});
['btn-modes-cloud-sync', 'btn-pause-cloud-sync'].forEach((id) => {
  document.getElementById(id).addEventListener('click', () => {
    sound.unlock();
    sound.playClick();
    onCloudMerge();
  });
});
['btn-modes-cloud-signout', 'btn-pause-cloud-signout', 'btn-title-signout', 'btn-gate-signout'].forEach((id) => {
  document.getElementById(id)?.addEventListener('click', handleSignOut);
});

// Entry Gate: Login / Continue or Play as Guest (zero localStorage!)
document.getElementById('btn-gate-login').addEventListener('click', async () => {
  sound.unlock();
  sound.playClick();
  if (cloud.user) {
    // Already signed in: ensure save is merged, then go straight to Title (no demo for returning users!)
    pendingGateLogin = true;
    if (cloud.status === 'synced') {
      enterFromAuthGateAsSignedIn();
    } else if (cloud.status === 'error') {
      pendingGateLogin = false;
      game.authMode = 'cloud';
      setScreen('title');
    } else {
      await onCloudMerge();
    }
    return;
  }
  pendingGateLogin = true;
  const ok = await cloud.signInWithGoogle(onCloudMerge);
  if (!ok) pendingGateLogin = false;
});
document.getElementById('btn-gate-guest').addEventListener('click', () => {
  pendingGateLogin = false;
  sound.unlock();
  sound.playClick();
  game.authMode = 'guest';
  if (!save.demoDone) startDemo();
  else setScreen('title');
});
if (btnTitleAuth) {
  btnTitleAuth.addEventListener('click', () => {
    sound.unlock();
    sound.playClick();
    setScreen('auth');
  });
}

// Owner / Admin Panel (pratulkumar21@gmail.com verified owner only)
if (btnOpenAdmin) {
  btnOpenAdmin.addEventListener('click', () => {
    if (!cloud.isAdmin()) return;
    sound.unlock();
    sound.playClick();
    const sub = document.getElementById('admin-owner-subtitle');
    if (sub && cloud.user) sub.textContent = `${cloud.user.email} • Verified Owner`;
    setScreen('admin');
  });
}
const btnCloseAdmin = document.getElementById('btn-close-admin');
if (btnCloseAdmin) {
  btnCloseAdmin.addEventListener('click', () => { sound.playClick(); setScreen('title'); });
}
const adminStatusEl = document.getElementById('admin-players-status');
const adminListEl = document.getElementById('admin-players-list');
function setAdminNote(msg, cls = '') {
  if (!adminStatusEl) return;
  adminStatusEl.textContent = msg;
  adminStatusEl.className = `cloud-status-line${cls ? ` ${cls}` : ''}`;
}
document.getElementById('btn-admin-add-coins')?.addEventListener('click', () => {
  if (!cloud.isAdmin()) return;
  sound.playBuy();
  save.coins += 500;
  saveLocalAndCloud(save);
  updateCoinDisplays();
  setAdminNote(`Added +500 coins! Balance: ${save.coins}.`, 'synced');
});
document.getElementById('btn-admin-unlock-outfits')?.addEventListener('click', () => {
  if (!cloud.isAdmin()) return;
  sound.playBuy();
  for (const o of OUTFITS) {
    if (!save.ownedOutfits.includes(o.id)) save.ownedOutfits.push(o.id);
  }
  saveLocalAndCloud(save);
  updateProgressBadges();
  setAdminNote(`Unlocked all ${OUTFITS.length} outfits!`, 'synced');
});
document.getElementById('btn-admin-unlock-levels')?.addEventListener('click', () => {
  if (!cloud.isAdmin()) return;
  sound.playCheckpoint();
  for (let i = 0; i < LEVEL_META.length; i++) {
    if (!save.clearedLevels.includes(i)) save.clearedLevels.push(i);
  }
  save.clearedLevels.sort((a, b) => a - b);
  saveLocalAndCloud(save);
  updateProgressBadges();
  setAdminNote(`Unlocked all ${LEVEL_META.length} City Run levels!`, 'synced');
});
document.getElementById('btn-admin-toggle-perf')?.addEventListener('click', () => {
  if (!cloud.isAdmin()) return;
  sound.playClick();
  perfOverlayEnabled = !perfOverlayEnabled;
  perfOverlay.classList.toggle('hidden', !perfOverlayEnabled);
  setAdminNote(`FPS overlay: ${perfOverlayEnabled ? 'ON' : 'OFF'}.`, 'synced');
});
document.getElementById('btn-admin-preview-credits')?.addEventListener('click', () => {
  if (!cloud.isAdmin()) return;
  sound.unlock();
  sound.playClick();
  openCredits('admin');
});
document.getElementById('btn-skip-credits')?.addEventListener('click', () => {
  sound.playClick();
  closeCredits();
});
btnWinCredits?.addEventListener('click', () => {
  sound.playClick();
  openCredits('win');
});
creditsRoll?.addEventListener('animationend', () => {
  if (game.screen === 'credits') closeCredits();
});
document.getElementById('btn-admin-load-players')?.addEventListener('click', async () => {
  if (!cloud.isAdmin()) return;
  sound.playClick();
  setAdminNote('Loading synced players from Cloud Firestore...');
  if (adminListEl) adminListEl.textContent = '';
  const res = await cloud.fetchAllPlayerSummaries();
  setAdminNote(res.message, res.ok ? 'synced' : 'error');
  if (!res.ok || !adminListEl) return;
  if (res.players.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'admin-player-row';
    empty.textContent = 'No player records yet.';
    adminListEl.appendChild(empty);
    return;
  }
  for (const pl of res.players) {
    const row = document.createElement('div');
    row.className = 'admin-player-row';
    const name = document.createElement('span');
    name.textContent = pl.displayName;
    const meta = document.createElement('span');
    meta.className = 'admin-player-meta';
    meta.textContent = `${pl.coins}c • ${pl.cleared}/${LEVEL_META.length} lv • ${pl.endlessBest}m`;
    row.append(name, meta);
    adminListEl.appendChild(row);
  }
});

// Interactive New-Player Demo Controls
document.getElementById('btn-title-demo').addEventListener('click', startDemo);
document.getElementById('btn-skip-demo').addEventListener('click', skipDemo);
document.getElementById('btn-demo-go-lv1').addEventListener('click', () => startRun('city', 0));
document.getElementById('btn-demo-go-title').addEventListener('click', () => {
  sound.playClick();
  loadDemoScene();
  updateCoinDisplays();
  setScreen('title');
});

// Player Speed Controls (HUD chip, Title chip, Pause slider & presets)
document.getElementById('btn-hud-speed').addEventListener('click', cyclePlayerSpeed);
document.getElementById('btn-title-speed').addEventListener('click', cyclePlayerSpeed);
if (pauseSpeedSlider) {
  pauseSpeedSlider.addEventListener('input', (e) => {
    setPlayerSpeed(Number(e.target.value));
  });
}
document.querySelectorAll('[data-speed-preset]').forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.unlock();
    sound.playClick();
    setPlayerSpeed(Number(btn.dataset.speedPreset));
  });
});

// Difficulty Level Controls (HUD toggle + Title & Pause Easy/Hard buttons)
document.getElementById('btn-hud-diff')?.addEventListener('click', toggleDifficulty);
document.querySelectorAll('[data-difficulty-btn]').forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.unlock();
    sound.playClick();
    setDifficulty(btn.dataset.difficultyBtn);
  });
});

// Temporary Pre-Game Snazzy Zone Pop-up
document.getElementById('btn-snazzy-yes')?.addEventListener('click', () => {
  sound.unlock();
  sound.playPowerup();
  if (game.player) {
    spawnConfettiBurst(game.player.x + 80, game.player.y - 60, 56);
  }
  snazzyStepAsk?.classList.add('hidden');
  snazzyStepCelebrate?.classList.remove('hidden');
});
document.getElementById('btn-snazzy-no')?.addEventListener('click', () => {
  sound.unlock();
  sound.playClick();
  setScreen('auth');
});
document.getElementById('btn-snazzy-close')?.addEventListener('click', () => {
  sound.unlock();
  sound.playClick();
  setScreen('auth');
});

// Boot! (Show temporary Snazzy Zone pop-up before Login / Play as Guest gate)
ensureDailyQuests(save);
checkLegendMilestone();
updateAudioIcons();
updateQualityUI();
updateSpeedUI();
updateDifficultyUI();
updateCursedUI();
updateCoinDisplays();
updateProgressBadges();
updateCloudUI(cloud.getState());
loadDemoScene();
setScreen(screenSnazzyPopup ? 'snazzy' : 'auth');
startMainLoop();
// Initialize Firebase lazily in the background so frame 1 is never delayed
setTimeout(() => { cloud.init(onCloudMerge); }, 250);
