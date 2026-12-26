import { loadSave, persistSave, getMedalForTime, formatTime } from './storage.js';
import { SoundEngine } from './audio.js';
import { OUTFITS, getOutfitById } from './outfits.js';
import {
  LEVEL_META,
  buildLevelData,
  createEndlessLevel,
  appendEndlessChunk,
  getEndlessTier,
} from './levels.js';
import { createCharacterState, triggerSquash, applySpringWobble, drawCharacter } from './character.js';
import { renderWorld } from './renderer.js';

// Physics constants tuned for joyful, forgiving slapstick platforming
const GRAVITY = 1650;
const RUN_SPEED = 325;
const GROUND_ACCEL = 2350;
const GROUND_FRICTION = 2100;
const ICE_ACCEL = 640;
const ICE_FRICTION = 180;
const AIR_ACCEL = 1550;
const JUMP_VY = -645;
const COYOTE_TIME = 0.12;
const JUMP_BUFFER = 0.12;
const MAX_HP = 100;

const WIN_VERDICTS = [
  'Barely legal engineering survived!',
  'Certified Flip Flop Legend!',
  'The mayor wants to hire your ankles.',
  'Physics filed a formal complaint.',
  'Style points: 1,000,000 / 10.',
  'Zero dignity lost. Okay maybe 30%.',
];

const LOW_HP_VERDICT = 'Crossed the line on ONE PIXEL of hope!';

const FAIL_REASONS = {
  hammer: 'Bonked by a giant hammer into next Tuesday.',
  banana: 'Betrayed by a single innocent banana peel.',
  ball: 'Flattened by an unlicensed rolling sphere.',
  pit: 'Discovered the bottom of Flip Flop City.',
  wall: 'Launched face-first into a comedy wall.',
};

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

const touchControls = document.getElementById('touch-controls');
const screenTitle = document.getElementById('screen-title');
const screenModes = document.getElementById('screen-modes');
const screenWardrobe = document.getElementById('screen-wardrobe');
const screenPause = document.getElementById('screen-pause');
const screenWin = document.getElementById('screen-win');
const screenFail = document.getElementById('screen-fail');

// Save & Audio
const save = loadSave();
const sound = new SoundEngine(save.sfxMuted, save.musicMuted);

// Game State
const game = {
  screen: 'title', // title | playing | paused | win | fail
  mode: 'city',    // city | endless | timetrial
  pickerMode: 'city',
  levelIndex: 0,
  level: buildLevelData(0),
  player: null,
  hp: MAX_HP,
  runCoins: 0,
  bonks: 0,
  elapsed: 0,
  distance: 0,
  time: 0,
  hitstop: 0,
  camera: { x: 260, y: 310, zoom: 1, shake: 0 },
  particles: [],
  callouts: [],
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
};

// Input state
const input = {
  left: false,
  right: false,
  jumpHeld: false,
  jumpPressed: false,
};

const keys = new Set();
const touchPointers = { left: new Set(), right: new Set(), jump: new Set() };

// ==================== INIT & RESIZE ====================
function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  game.viewportW = window.innerWidth;
  game.viewportH = window.innerHeight;
  canvas.width = Math.floor(game.viewportW * dpr);
  canvas.height = Math.floor(game.viewportH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function isTouchLikely() {
  return window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window || window.innerWidth <= 820;
}

const SVG_SFX_ON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 5.2a9.5 9.5 0 0 1 0 13.6"/></svg>';
const SVG_SFX_OFF = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>';
const SVG_MUSIC_ON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3" fill="currentColor"/><circle cx="18" cy="16" r="3" fill="currentColor"/></svg>';
const SVG_MUSIC_OFF = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/><line x1="3" y1="3" x2="21" y2="21"/></svg>';

function updateAudioIcons() {
  const sfxHtml = save.sfxMuted ? SVG_SFX_OFF : SVG_SFX_ON;
  const musHtml = save.musicMuted ? SVG_MUSIC_OFF : SVG_MUSIC_ON;
  document.getElementById('btn-mute').innerHTML = sfxHtml;
  document.getElementById('btn-title-sfx').innerHTML = sfxHtml;
  document.getElementById('btn-title-music').innerHTML = musHtml;
}

function updateCoinDisplays() {
  document.getElementById('title-bank-coins').textContent = save.coins;
  document.getElementById('wardrobe-bank-coins').textContent = save.coins;
  hudCoinsText.textContent = save.coins + game.runCoins;
}

// ==================== LEVEL START / RESET ====================
function loadDemoScene() {
  game.demoMode = true;
  game.level = buildLevelData(0);
  game.player = createCharacterState(game.level.spawn.x, game.level.spawn.y);
  game.respawnPoint = { ...game.level.spawn };
  game.particles = [];
  game.callouts = [];
  game.hp = MAX_HP;
  game.camera.x = game.player.x + 190;
  game.camera.y = game.player.y - 45;
  game.camera.zoom = computeBaseZoom();
  game.camera.shake = 0;
}

function startRun(mode, levelIndex = 0) {
  sound.unlock();
  sound.playClick();
  game.demoMode = false;
  game.mode = mode;
  game.levelIndex = Math.max(0, Math.min(LEVEL_META.length - 1, levelIndex));
  game.level = mode === 'endless' ? createEndlessLevel() : buildLevelData(game.levelIndex);
  if (mode === 'endless') {
    for (let i = 0; i < 4; i++) appendEndlessChunk(game.level);
  }
  game.player = createCharacterState(game.level.spawn.x, game.level.spawn.y);
  game.respawnPoint = { ...game.level.spawn };
  game.hp = MAX_HP;
  game.runCoins = 0;
  game.bonks = 0;
  game.elapsed = 0;
  game.distance = 0;
  game.hitstop = 0;
  game.particles = [];
  game.callouts = [];
  game.ghostRecording = [];
  game.ghostRecordTimer = 0;
  game.ghostPlayback = (mode === 'timetrial' && save.ghosts[game.levelIndex])
    ? save.ghosts[game.levelIndex]
    : null;
  game.camera.x = game.player.x + 170;
  game.camera.y = game.player.y - 45;
  game.camera.zoom = computeBaseZoom();
  game.camera.shake = 0;

  clearInputs();
  setScreen('playing');
  updateHudVisibility();
  updateHud();
  spawnCallout(game.player.x + 20, game.player.y - 40, mode === 'endless' ? 'SURVIVE!' : 'GO!', '#fde047', 30);
}

function computeBaseZoom() {
  if (game.viewportW < 520) return 0.72;
  if (game.viewportW < 820) return 0.84;
  return 1.0;
}

function setScreen(name) {
  game.screen = name;
  screenTitle.classList.toggle('hidden', name !== 'title');
  screenModes.classList.toggle('hidden', name !== 'modes');
  screenWardrobe.classList.toggle('hidden', name !== 'wardrobe');
  screenPause.classList.toggle('hidden', name !== 'paused');
  screenWin.classList.toggle('hidden', name !== 'win');
  screenFail.classList.toggle('hidden', name !== 'fail');
  hud.classList.toggle('hidden', name !== 'playing' && name !== 'paused');
  touchControls.classList.toggle('hidden', name !== 'playing' || !isTouchLikely());
}

function updateHudVisibility() {
  if (game.mode === 'city') {
    hudModeBadge.textContent = `LV ${game.level.num}`;
    hudProgressWrap.classList.remove('hidden');
    hudTimerWrap.classList.add('hidden');
    hudDistanceWrap.classList.add('hidden');
  } else if (game.mode === 'timetrial') {
    hudModeBadge.textContent = `TT ${game.level.num}`;
    hudProgressWrap.classList.remove('hidden');
    hudTimerWrap.classList.remove('hidden');
    hudDistanceWrap.classList.add('hidden');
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

  hudCoinsText.textContent = save.coins + game.runCoins;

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
    if (game.mode === 'timetrial') {
      hudTimerText.textContent = formatTime(game.elapsed);
    }
  }
}

// ==================== PARTICLES & CALLOUTS ====================
function spawnParticles(x, y, count, opts = {}) {
  const colors = opts.colors || ['#fde047', '#ff5d6c', '#38bdf8', '#4ade80'];
  for (let i = 0; i < count; i++) {
    const ang = opts.angle !== undefined
      ? opts.angle + (Math.random() - 0.5) * (opts.spread || 1.4)
      : Math.random() * Math.PI * 2;
    const spd = (opts.minSpeed || 80) + Math.random() * ((opts.maxSpeed || 280) - (opts.minSpeed || 80));
    game.particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - (opts.lift || 60),
      size: (opts.size || 5) + Math.random() * 4,
      color: colors[i % colors.length],
      life: (opts.life || 0.55) + Math.random() * 0.3,
      maxLife: opts.life || 0.75,
      gravity: opts.gravity ?? 520,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 10,
      shape: opts.shape || 'circle',
    });
  }
}

function spawnRing(x, y, size = 28, color = '#fde047') {
  game.particles.push({
    x, y, vx: 0, vy: 0, size, color,
    life: 0.32, maxLife: 0.32, gravity: 0, shape: 'ring',
  });
}

function spawnCallout(x, y, text, color = '#fde047', size = 26) {
  game.callouts.push({
    x,
    y,
    vy: -68,
    text,
    color,
    size,
    life: 0.85,
    maxLife: 0.85,
    angle: (Math.random() - 0.5) * 0.24,
  });
}

function spawnConfettiBurst(x, y, count = 48) {
  spawnParticles(x, y, count, {
    colors: ['#ff5d6c', '#fde047', '#38bdf8', '#4ade80', '#a78bfa', '#fb923c'],
    minSpeed: 140,
    maxSpeed: 480,
    lift: 220,
    size: 5,
    life: 1.35,
    gravity: 340,
    shape: 'confetti',
  });
}

// ==================== DAMAGE, BONK & RESPAWN ====================
function hurtPlayer(amount, reasonKey, knockX, knockY, ragdollSec = 0.65, calloutText = 'BONK!') {
  const p = game.player;
  if (p.invulnTimer > 0 && reasonKey !== 'pit') return;

  p.lastFailReason = FAIL_REASONS[reasonKey] || 'Physics got personal.';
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
    spawnParticles(p.x + p.w * 0.5, p.y + p.h * 0.5, 10, { shape: 'star', size: 6 });
    return;
  }

  game.bonks++;
  save.totalBonks++;
  game.hp = Math.max(0, game.hp - amount);
  spawnCallout(p.x + p.w * 0.5, p.y - 22, calloutText, reasonKey === 'banana' ? '#fde047' : '#ff5d6c', 28);
  spawnRing(p.x + p.w * 0.5, p.y + p.h * 0.5, 32, '#fff');
  spawnParticles(p.x + p.w * 0.5, p.y + p.h * 0.5, 12, { shape: 'star', size: 6.5 });

  if (game.hp <= 0) {
    // Let them fly hilariously for a split second before fail screen
    game.pendingFail = true;
    game.pendingFailTimer = 0.45;
  }
}

function respawnAtCheckpoint() {
  const p = game.player;
  p.x = game.respawnPoint.x;
  p.y = game.respawnPoint.y;
  p.vx = 0;
  p.vy = -180;
  p.ragdollTimer = 0;
  p.ragdollAngle = 0;
  p.slipTimer = 0;
  p.invulnTimer = 1.1;
  p.expression = 'surprised';
  triggerSquash(p, 0.72, 1.35);
  sound.playRespawn();
  spawnParticles(p.x + p.w * 0.5, p.y + p.h * 0.5, 16, {
    colors: ['#fff', '#7dd3fc', '#fde047'],
    minSpeed: 80,
    maxSpeed: 220,
    lift: 60,
  });
  spawnCallout(p.x + p.w * 0.5, p.y - 24, 'BOOP!', '#7dd3fc', 24);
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
  // Restart demo seamlessly if it reaches finish or gets too far
  if (p.x > 3350 || game.demoRespawnTimer > 0) {
    game.demoRespawnTimer = 0;
    loadDemoScene();
    return ai;
  }
  // Look ahead for pit edges
  const probeX = p.x + p.w + 26;
  const feetY = p.y + p.h + 14;
  let groundAhead = false;
  for (const plat of game.level.platforms) {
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
  // Jump over nearby beach balls
  for (const ball of game.level.balls) {
    const dist = ball.x - (p.x + p.w * 0.5);
    if (dist > 30 && dist < 115 && Math.abs(ball.y - (p.y + p.h)) < 75 && p.grounded) {
      ai.jumpPressed = true;
      ai.jumpHeld = true;
    }
  }
  return ai;
}

// ==================== FIXED UPDATE ====================
function stepSimulation(dt) {
  game.time += dt;

  // Hitstop freeze frame for juicy hammer comedy!
  if (game.hitstop > 0) {
    game.hitstop -= dt;
    game.camera.shake = Math.max(0, game.camera.shake - dt * 28);
    return;
  }

  // Update moving & crumbling platforms
  for (const plat of game.level.platforms) {
    if (plat.type === 'moving') {
      plat.phase += dt * (plat.speed || 1.6);
      const nx = plat.baseX + Math.sin(plat.phase) * (plat.moveX || 0);
      const ny = plat.baseY + Math.cos(plat.phase) * (plat.moveY || 0);
      plat.vx = (nx - plat.x) / dt;
      plat.vy = (ny - plat.y) / dt;
      plat.x = nx;
      plat.y = ny;
    } else if (plat.type === 'crumble') {
      if (plat.crumbled) {
        plat.respawnTimer -= dt;
        if (plat.respawnTimer <= 0) {
          plat.crumbled = false;
          plat.crumbleTimer = 0;
        }
      } else if (plat.crumbleTimer > 0) {
        plat.crumbleTimer += dt;
        if (Math.random() < 0.35) {
          spawnParticles(plat.x + Math.random() * plat.w, plat.y + plat.h, 1, {
            colors: ['#d97706', '#fde68a'], minSpeed: 10, maxSpeed: 40, lift: -20, size: 3.5, life: 0.35,
          });
        }
        if (plat.crumbleTimer > 0.56) {
          plat.crumbled = true;
          plat.respawnTimer = 2.8;
          spawnParticles(plat.x + plat.w * 0.5, plat.y + 10, 12, {
            colors: ['#d97706', '#92400e', '#fde68a'], minSpeed: 50, maxSpeed: 180, lift: 40, size: 6,
          });
        }
      }
    }
  }

  // Update giant swinging hammers
  for (const hm of game.level.hammers) {
    hm.prevAngle = hm.angle;
    hm.angle = Math.sin(game.time * hm.speed + hm.phase) * hm.maxAngle;
  }

  // Update trampolines & bumpers animations
  for (const t of game.level.trampolines) {
    t.squash = Math.max(0, t.squash - dt * 5.2);
  }
  for (const bm of game.level.bumpers) {
    bm.pulse = Math.max(0, bm.pulse - dt * 5.5);
  }

  // Update flying banana peels
  for (const b of game.level.bananas) {
    if (b.cooldown > 0) b.cooldown -= dt;
    if (b.flying) {
      b.fvy += 900 * dt;
      b.fx += b.fvx * dt;
      b.fy += b.fvy * dt;
      b.frot += 14 * dt;
      if (b.fy > game.level.killY + 200) {
        b.flying = false;
      }
    }
  }

  // Update rolling ball spawners
  for (const sp of game.level.ballSpawners) {
    sp.timer -= dt;
    if (sp.timer <= 0) {
      sp.timer = sp.interval;
      // Only spawn when near-ish to camera so audio/perf stays clean
      if (Math.abs(sp.x - game.camera.x) < 1400) {
        game.level.balls.push({
          x: sp.x - 16,
          y: sp.y,
          vx: sp.vx,
          vy: -40,
          r: sp.r,
          rot: 0,
          kind: sp.kind,
          age: 0,
          maxAge: sp.maxAge || 8,
        });
      }
    }
  }

  // Update rolling balls physics
  for (let i = game.level.balls.length - 1; i >= 0; i--) {
    const ball = game.level.balls[i];
    ball.age += dt;
    ball.vy += GRAVITY * 0.78 * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.rot += (ball.vx / ball.r) * dt;

    for (const plat of game.level.platforms) {
      if (plat.crumbled || plat.type === 'wall') continue;
      if (
        ball.x + ball.r > plat.x &&
        ball.x - ball.r < plat.x + plat.w &&
        ball.y + ball.r > plat.y &&
        ball.y - ball.r < plat.y + 34 &&
        ball.vy >= 0
      ) {
        ball.y = plat.y - ball.r;
        ball.vy = ball.kind === 'beach' ? -Math.max(180, Math.abs(ball.vy) * 0.68) : -Math.abs(ball.vy) * 0.25;
      }
    }

    if (ball.age > ball.maxAge || ball.y > game.level.killY + 180) {
      game.level.balls.splice(i, 1);
    }
  }

  // Only update player while playing or in title demo
  if (game.screen === 'playing' || game.screen === 'title') {
    if (!game.demoMode && game.pendingFail) {
      game.pendingFailTimer -= dt;
      if (game.pendingFailTimer <= 0) {
        game.pendingFail = false;
        triggerFail();
        return;
      }
    }
    updatePlayer(dt);
  }

  // Update particles & callouts
  for (let i = game.particles.length - 1; i >= 0; i--) {
    const pt = game.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) {
      game.particles.splice(i, 1);
      continue;
    }
    pt.vy += (pt.gravity || 0) * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.rot !== undefined) pt.rot += (pt.vrot || 0) * dt;
  }

  for (let i = game.callouts.length - 1; i >= 0; i--) {
    const c = game.callouts[i];
    c.life -= dt;
    c.y += c.vy * dt;
    c.vy *= 0.94;
    if (c.life <= 0) game.callouts.splice(i, 1);
  }

  // Camera follow with dynamic speed lookahead & zoom-out on big launches!
  const p = game.player;
  const lookAhead = p.facing * 120 + p.vx * 0.22;
  const targetCamX = p.x + p.w * 0.5 + Math.max(-180, Math.min(260, lookAhead));
  const targetCamY = Math.min(460, Math.max(150, p.y - 38));
  const speed = Math.hypot(p.vx, p.vy);
  const baseZoom = computeBaseZoom();
  const targetZoom = baseZoom * (speed > 620 ? 0.86 : 1.0);

  game.camera.x += (targetCamX - game.camera.x) * Math.min(1, dt * 6.5);
  game.camera.y += (targetCamY - game.camera.y) * Math.min(1, dt * 5.2);
  game.camera.zoom += (targetZoom - game.camera.zoom) * Math.min(1, dt * 4.5);
  game.camera.shake = Math.max(0, game.camera.shake - dt * 26);

  // Endless chunk streaming
  if (!game.demoMode && game.mode === 'endless') {
    while (game.level.endlessCursorX < game.player.x + 1900) {
      appendEndlessChunk(game.level);
    }
  }

  // Timer & ghost recording
  if (!game.demoMode && game.screen === 'playing' && !game.pendingFail) {
    game.elapsed += dt;
    if (game.mode === 'timetrial') {
      game.ghostRecordTimer += dt;
      if (game.ghostRecordTimer >= 0.06 && game.ghostRecording.length < 1800) {
        game.ghostRecordTimer = 0;
        game.ghostRecording.push({
          t: Number(game.elapsed.toFixed(2)),
          x: Math.round(p.x),
          y: Math.round(p.y),
          f: p.facing,
        });
      }
    }
    updateHud();
  }
}

function updatePlayer(dt) {
  const p = game.player;
  const ctrl = game.demoMode ? getDemoInput() : input;

  if (p.invulnTimer > 0) p.invulnTimer -= dt;
  if (p.slipTimer > 0) p.slipTimer -= dt;

  if (p.ragdollTimer > 0) {
    p.ragdollTimer -= dt;
    p.ragdollAngle += p.ragdollSpin * dt;
    if (p.ragdollTimer <= 0) {
      p.ragdollAngle = 0;
      p.expression = 'happy';
      triggerSquash(p, 1.18, 0.85);
    }
  }

  // Jump buffering & coyote time
  if (ctrl.jumpPressed) {
    p.jumpBuffer = JUMP_BUFFER;
    input.jumpPressed = false;
  } else if (p.jumpBuffer > 0) {
    p.jumpBuffer -= dt;
  }
  if (p.grounded) {
    p.coyoteTimer = COYOTE_TIME;
  } else if (p.coyoteTimer > 0) {
    p.coyoteTimer -= dt;
  }

  // Ride moving platform horizontally/vertically
  if (p.grounded && p.onPlatform && p.onPlatform.type === 'moving' && !p.onPlatform.crumbled) {
    p.x += p.onPlatform.vx * dt;
    p.y += p.onPlatform.vy * dt;
  }

  // Horizontal movement
  const moveDir = (ctrl.right ? 1 : 0) - (ctrl.left ? 1 : 0);
  if (p.ragdollTimer <= 0 && p.slipTimer <= 0) {
    if (moveDir !== 0) {
      p.facing = moveDir;
      const accel = p.grounded ? (p.onIce ? ICE_ACCEL : GROUND_ACCEL) : AIR_ACCEL;
      p.vx += moveDir * accel * dt;
      const maxSpd = p.onIce ? RUN_SPEED * 1.28 : RUN_SPEED;
      if (Math.abs(p.vx) > maxSpd && p.grounded) {
        p.vx += (Math.sign(p.vx) * maxSpd - p.vx) * Math.min(1, dt * 8);
      } else if (Math.abs(p.vx) > maxSpd * 1.05 && !p.grounded) {
        p.vx *= 0.992;
      }
    } else {
      const fric = p.grounded ? (p.onIce ? ICE_FRICTION : GROUND_FRICTION) : 280;
      if (Math.abs(p.vx) <= fric * dt) p.vx = 0;
      else p.vx -= Math.sign(p.vx) * fric * dt;
    }
  } else if (p.ragdollTimer > 0) {
    // Gentle air nudge during ragdoll tumble
    p.vx += moveDir * 240 * dt;
    p.vx *= 0.994;
  }

  // Jump execution
  if (p.jumpBuffer > 0 && p.coyoteTimer > 0 && p.ragdollTimer <= 0.15) {
    p.vy = JUMP_VY;
    p.grounded = false;
    p.coyoteTimer = 0;
    p.jumpBuffer = 0;
    triggerSquash(p, 0.74, 1.32);
    if (!game.demoMode) sound.playJump();
    spawnParticles(p.x + p.w * 0.5, p.y + p.h, 6, {
      colors: ['#fff', '#e2e8f0'], minSpeed: 40, maxSpeed: 120, lift: 10, size: 4, life: 0.3,
    });
  }

  // Variable jump height (short hop when releasing early)
  if (!ctrl.jumpHeld && p.vy < -280 && p.ragdollTimer <= 0 && !game.demoMode) {
    p.vy += GRAVITY * 0.9 * dt;
  }

  // Gravity
  p.vy = Math.min(1180, p.vy + GRAVITY * dt);

  // Move X & resolve solid wall collisions
  const prevX = p.x;
  p.x += p.vx * dt;
  for (const plat of game.level.platforms) {
    if (plat.crumbled) continue;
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
        if (!game.demoMode) sound.playWallSmack();
        spawnCallout(p.x + p.w * 0.5, p.y, 'SMACK!', '#ff5d6c', 26);
        game.camera.shake = Math.min(14, game.camera.shake + 7);
        triggerSquash(p, 0.62, 1.45);
        p.ragdollTimer = Math.max(p.ragdollTimer, 0.45);
      }
    }
  }

  // Keep player from walking far off the left edge
  if (p.x < -60) {
    p.x = -60;
    p.vx = Math.max(0, p.vx);
  }

  // Move Y & resolve floor/ceiling collisions
  const prevBottom = p.y + p.h;
  const prevVy = p.vy;
  const wasGrounded = p.grounded;
  p.y += p.vy * dt;
  p.grounded = false;
  p.onPlatform = null;
  p.onIce = false;

  for (const plat of game.level.platforms) {
    if (plat.crumbled) continue;
    if (rectOverlap(p.x, p.y, p.w, p.h, plat.x, plat.y, plat.w, plat.h)) {
      if (p.vy >= 0 && prevBottom <= plat.y + 22) {
        p.y = plat.y - p.h;
        if (p.ragdollTimer > 0 && p.vy > 340) {
          // Hilarious ragdoll floor bounce!
          p.vy = -p.vy * 0.42;
          triggerSquash(p, 1.42, 0.66);
          if (!game.demoMode) sound.playLand(true);
        } else {
          p.vy = 0;
          p.grounded = true;
          p.onPlatform = plat;
          p.onIce = plat.type === 'ice';
          if (plat.type === 'crumble' && plat.crumbleTimer === 0) {
            plat.crumbleTimer = 0.01;
          }
          if (!wasGrounded && prevVy > 220) {
            const hard = prevVy > 680;
            triggerSquash(p, hard ? 1.4 : 1.24, hard ? 0.68 : 0.8);
            if (!game.demoMode) sound.playLand(hard);
            spawnParticles(p.x + p.w * 0.5, p.y + p.h, hard ? 10 : 5, {
              colors: ['#fff', '#fde68a', '#cbd5e1'], minSpeed: 40, maxSpeed: hard ? 180 : 100, lift: 25, size: 4, life: 0.32,
            });
            if (hard) spawnCallout(p.x + p.w * 0.5, p.y - 10, 'SPLAT!', '#fb923c', 22);
          }
        }
      } else if (p.vy < 0) {
        p.y = plat.y + plat.h;
        p.vy = plat.type === 'wall' ? Math.max(120, -p.vy * 0.38) : 0;
        if (plat.type === 'wall') {
          if (!game.demoMode) sound.playWallSmack();
          spawnCallout(p.x + p.w * 0.5, p.y - 6, 'BONK!', '#ff5d6c', 26);
          triggerSquash(p, 1.38, 0.68);
          p.ragdollTimer = Math.max(p.ragdollTimer, 0.38);
          game.camera.shake = Math.min(14, game.camera.shake + 6);
        }
      }
    }
  }

  // Flip-flop footsteps & soap bubbles
  if (p.grounded && Math.abs(p.vx) > 65 && p.ragdollTimer <= 0) {
    p.stepSoundTimer -= dt;
    if (p.stepSoundTimer <= 0) {
      p.stepSoundTimer = p.onIce ? 0.19 : 0.16;
      if (!game.demoMode) sound.playStep(p.onIce);
      if (p.onIce) {
        spawnParticles(p.x + p.w * 0.5, p.y + p.h, 2, {
          colors: ['#fff', '#bae6fd'], minSpeed: 20, maxSpeed: 70, lift: 35, size: 3.5, life: 0.32,
        });
      }
    }
  }

  // Expression tracking
  if (p.ragdollTimer <= 0 && p.slipTimer <= 0) {
    if (Math.abs(p.vy) > 540) p.expression = 'surprised';
    else p.expression = 'happy';
  }

  // Sweat drops when low HP!
  if (!game.demoMode && game.hp <= 25 && game.hp > 0) {
    p.sweatTimer -= dt;
    if (p.sweatTimer <= 0) {
      p.sweatTimer = 0.25;
      spawnParticles(p.x + p.w * 0.5 + (Math.random() - 0.5) * 18, p.y, 1, {
        colors: ['#38bdf8', '#bae6fd'], minSpeed: 30, maxSpeed: 75, lift: 40, size: 3.5, life: 0.4,
      });
    }
  }

  // OBSTACLE INTERACTIONS
  const pcx = p.x + p.w * 0.5;
  const pcy = p.y + p.h * 0.5;

  // 1. Trampolines
  for (const t of game.level.trampolines) {
    if (rectOverlap(p.x, p.y, p.w, p.h, t.x - 4, t.y - 6, t.w + 8, t.h + 6) && p.vy >= -80) {
      p.y = t.y - p.h;
      p.vy = -t.power;
      p.grounded = false;
      p.ragdollTimer = 0;
      t.squash = 1;
      triggerSquash(p, 0.68, 1.44);
      if (!game.demoMode) sound.playBoing();
      spawnCallout(pcx, p.y - 18, 'BOING!', '#fde047', 26);
      spawnRing(t.x + t.w * 0.5, t.y, 26, '#fde047');
      spawnParticles(t.x + t.w * 0.5, t.y, 10, {
        colors: ['#fde047', '#ff5d6c', '#fff'], minSpeed: 90, maxSpeed: 240, lift: 120, size: 5,
      });
    }
  }

  // 2. Pinball Bumpers
  for (const bm of game.level.bumpers) {
    const dx = pcx - bm.x;
    const dy = pcy - bm.y;
    const dist = Math.hypot(dx, dy);
    if (dist < bm.r + 22) {
      const nx = dist > 0.1 ? dx / dist : 0;
      const ny = dist > 0.1 ? dy / dist : -1;
      p.vx = nx * bm.power;
      p.vy = Math.min(-260, ny * bm.power);
      p.grounded = false;
      p.ragdollTimer = 0.25;
      p.ragdollSpin = (nx >= 0 ? 1 : -1) * 9;
      bm.pulse = 1;
      triggerSquash(p, 1.32, 0.74);
      if (!game.demoMode) sound.playBumper();
      spawnCallout(bm.x, bm.y - bm.r - 12, 'PING!', '#38bdf8', 24);
      spawnRing(bm.x, bm.y, bm.r, '#fff');
    }
  }

  // 3. Banana Peels
  for (const b of game.level.bananas) {
    if (b.flying || b.cooldown > 0) continue;
    if (Math.abs(pcx - b.x) < 26 && Math.abs((p.y + p.h) - b.y) < 24 && p.vy >= -80) {
      b.cooldown = 3.2;
      b.flying = true;
      b.fx = b.x;
      b.fy = b.y - 10;
      b.fvx = -Math.sign(p.vx || p.facing) * 260;
      b.fvy = -380;
      b.frot = 0;
      save.totalSlips++;
      if (!game.demoMode) sound.playSlip();
      p.slipTimer = 0.52;
      p.ragdollTimer = 0.55;
      p.ragdollSpin = (p.facing || 1) * 14;
      p.vx = (p.facing || 1) * 440;
      p.vy = -390;
      p.grounded = false;
      p.expression = 'surprised';
      p.lastFailReason = FAIL_REASONS.banana;
      triggerSquash(p, 1.35, 0.72);
      spawnCallout(pcx, p.y - 24, 'WHOOPS!', '#fde047', 27);
      spawnParticles(b.x, b.y - 8, 8, {
        colors: ['#fde047', '#fff'], minSpeed: 60, maxSpeed: 200, lift: 90, size: 5, shape: 'star',
      });
    }
  }

  // 4. Giant Swinging Hammers
  for (const hm of game.level.hammers) {
    const hx = hm.x + Math.sin(hm.angle) * hm.length;
    const hy = hm.y + Math.cos(hm.angle) * hm.length;
    const hitR = hm.headW * 0.44;
    if (circleRectOverlap(hx, hy, hitR, p.x, p.y, p.w, p.h) && p.invulnTimer <= 0) {
      const swingVel = (hm.angle - hm.prevAngle) / dt;
      const dir = swingVel === 0 ? (pcx < hx ? -1 : 1) : Math.sign(swingVel);
      if (!game.demoMode) {
        sound.playBonk();
        game.hitstop = 0.065; // Juicy cartoon impact freeze!
      }
      hurtPlayer(28, 'hammer', dir * 680, -490, 0.85, 'YEET!');
    }
  }

  // 5. Rolling Balls
  for (const ball of game.level.balls) {
    if (circleRectOverlap(ball.x, ball.y, ball.r * 0.9, p.x, p.y, p.w, p.h) && p.invulnTimer <= 0) {
      const dir = pcx < ball.x ? -1 : 1;
      const dmg = ball.kind === 'beach' ? 16 : 26;
      if (!game.demoMode) {
        sound.playBonk();
        game.hitstop = 0.045;
      }
      hurtPlayer(dmg, 'ball', dir * (ball.kind === 'beach' ? 490 : 590), -420, 0.65, ball.kind === 'beach' ? 'BOOP!' : 'BONK!');
    }
  }

  // 6. Coins (with juicy slight magnetic pull!)
  if (!game.demoMode) {
    for (const c of game.level.coins) {
      if (c.collected) continue;
      const dist = Math.hypot(pcx - c.x, pcy - c.y);
      if (dist < (c.big ? 44 : 38)) {
        c.collected = true;
        const val = c.big ? 5 : 1;
        game.runCoins += val;
        sound.playCoin(c.big);
        spawnParticles(c.x, c.y, c.big ? 12 : 6, {
          colors: ['#fde047', '#fffbeb', '#fbbf24'], minSpeed: 60, maxSpeed: 200, lift: 70, size: 4.5, shape: 'star', life: 0.45,
        });
        if (c.big) spawnCallout(c.x, c.y - 18, '+5!', '#fde047', 24);
      }
    }
  }

  // 7. Checkpoints
  for (const cp of game.level.checkpoints) {
    if (!cp.activated && Math.abs(pcx - cp.x) < 42 && Math.abs((p.y + p.h) - cp.y) < 110) {
      cp.activated = true;
      game.respawnPoint = { x: cp.x - p.w * 0.5, y: cp.y - p.h - 14 };
      if (!game.demoMode) {
        sound.playCheckpoint();
        spawnConfettiBurst(cp.x, cp.y - 68, 22);
        spawnCallout(cp.x, cp.y - 96, 'CHECKPOINT!', '#4ade80', 22);
        // Tiny celebratory wobble heal
        game.hp = Math.min(MAX_HP, game.hp + 15);
      }
    }
  }

  // 8. Pit Fall!
  if (p.y > game.level.killY) {
    if (game.demoMode) {
      game.demoRespawnTimer = 0.01;
    } else {
      sound.playFall();
      game.hp = Math.max(0, game.hp - 34);
      game.bonks++;
      p.lastFailReason = FAIL_REASONS.pit;
      if (game.hp <= 0) {
        triggerFail();
      } else {
        respawnAtCheckpoint();
      }
    }
  }

  // 9. Finish Line!
  if (!game.demoMode && Number.isFinite(game.level.finishX) && pcx >= game.level.finishX) {
    triggerWin();
  }

  // Update spring-physics wobble joints
  applySpringWobble(p, dt, game.time);
}

// ==================== WIN / FAIL ====================
function triggerWin() {
  sound.playWin();
  game.player.expression = 'win';
  spawnConfettiBurst(game.level.finishX, game.level.finishY - 120, 72);

  const bonusCoins = 25 + game.levelIndex * 10;
  const totalEarned = game.runCoins + bonusCoins;
  save.coins += totalEarned;

  if (!save.clearedLevels.includes(game.levelIndex)) {
    save.clearedLevels.push(game.levelIndex);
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
  if (medal === 'gold' && game.mode === 'timetrial') {
    save.coins += 20;
  }

  persistSave(save);
  updateCoinDisplays();

  document.getElementById('win-medal').textContent = medal === 'gold' ? '🥇' : medal === 'silver' ? '🥈' : medal === 'bronze' ? '🥉' : '🏆';
  document.getElementById('win-title').textContent = game.mode === 'timetrial' && medal === 'gold' ? 'GOLD LEGEND!' : 'LEVEL CLEARED!';
  document.getElementById('win-verdict').textContent = game.hp <= 24
    ? LOW_HP_VERDICT
    : WIN_VERDICTS[Math.floor(Math.random() * WIN_VERDICTS.length)];
  document.getElementById('win-time').textContent = formatTime(game.elapsed);
  document.getElementById('win-coins').textContent = `+${totalEarned}`;
  document.getElementById('win-bonks').textContent = game.bonks;
  document.getElementById('win-record-badge').classList.toggle('hidden', !isRecord);

  const nextBtn = document.getElementById('btn-win-next');
  nextBtn.textContent = game.levelIndex < LEVEL_META.length - 1 ? 'NEXT LEVEL' : 'PLAY AGAIN';

  setScreen('win');
}

function triggerFail() {
  sound.playFail();
  save.coins += game.runCoins;
  let isRecord = false;
  if (game.mode === 'endless' && game.distance > save.endlessBest) {
    save.endlessBest = game.distance;
    isRecord = true;
  }
  persistSave(save);
  updateCoinDisplays();

  document.getElementById('fail-title').textContent = game.mode === 'endless' ? 'CHAOS WINS!' : 'TOTAL WIPEOUT!';
  document.getElementById('fail-reason').textContent = game.player.lastFailReason;
  document.getElementById('fail-stat1-label').textContent = game.mode === 'endless' ? 'DISTANCE' : 'PROGRESS';
  document.getElementById('fail-stat1-val').textContent = game.mode === 'endless'
    ? `${game.distance}m`
    : `${Math.max(0, Math.min(99, Math.floor(((game.player.x - game.level.spawn.x) / Math.max(1, game.level.finishX - game.level.spawn.x)) * 100)))}%`;
  document.getElementById('fail-coins').textContent = `+${game.runCoins}`;
  document.getElementById('fail-bonks').textContent = game.bonks;
  document.getElementById('fail-record-badge').classList.toggle('hidden', !isRecord);

  setScreen('fail');
}

// ==================== GHOST SAMPLING ====================
function getGhostFrame() {
  if (game.mode !== 'timetrial' || !game.ghostPlayback || !game.ghostPlayback.length) return null;
  const t = game.elapsed;
  const arr = game.ghostPlayback;
  let frame = arr[0];
  for (let i = 0; i < arr.length; i++) {
    if (arr[i].t <= t) frame = arr[i];
    else break;
  }
  return frame;
}

// ==================== MAIN RENDER LOOP ====================
let lastTs = performance.now();
let accumulator = 0;
const FIXED_DT = 1 / 60;

function frame(ts) {
  const rawDt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
  lastTs = ts;

  if (game.screen !== 'paused') {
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
    particles: game.particles,
    callouts: game.callouts,
    ghostFrame: game.screen === 'playing' ? getGhostFrame() : null,
  });

  if (game.screen === 'wardrobe') {
    renderWardrobePreview();
  }

  requestAnimationFrame(frame);
}

// ==================== WARDROBE PREVIEW ====================
const previewChar = createCharacterState(0, 0);
function renderWardrobePreview() {
  const w = previewCanvas.width;
  const h = previewCanvas.height;
  previewCtx.clearRect(0, 0, w, h);

  // Cute bounce pedestal shadow
  const bounce = Math.abs(Math.sin(game.time * 3.8)) * 10;
  previewCtx.fillStyle = 'rgba(15, 23, 42, 0.16)';
  previewCtx.beginPath();
  previewCtx.ellipse(w * 0.5, h * 0.84, 42 - bounce * 0.8, 11, 0, 0, Math.PI * 2);
  previewCtx.fill();

  previewChar.vx = Math.sin(game.time * 2.1) * 90;
  previewChar.vy = 0;
  previewChar.grounded = true;
  previewChar.facing = Math.sin(game.time * 1.1) >= 0 ? 1 : -1;
  previewChar.expression = 'win';
  applySpringWobble(previewChar, 1 / 60, game.time);

  drawCharacter(previewCtx, previewChar, getOutfitById(game.wardrobeSelected), game.time, {
    cx: w * 0.5,
    footY: h * 0.83 - bounce,
    scale: 1.95,
    preview: true,
  });
}

function renderWardrobeUI() {
  const grid = document.getElementById('outfit-grid');
  grid.innerHTML = '';
  const selectedOutfit = getOutfitById(game.wardrobeSelected);
  const owned = save.ownedOutfits.includes(selectedOutfit.id);
  const equipped = save.equippedOutfit === selectedOutfit.id;

  document.getElementById('preview-outfit-name').textContent = selectedOutfit.name;
  document.getElementById('preview-outfit-desc').textContent = selectedOutfit.desc;
  const actionBtn = document.getElementById('btn-outfit-action');
  if (equipped) {
    actionBtn.textContent = 'EQUIPPED';
    actionBtn.className = 'btn btn-ghost btn-sm';
    actionBtn.disabled = true;
  } else if (owned) {
    actionBtn.textContent = 'EQUIP';
    actionBtn.className = 'btn btn-accent btn-sm';
    actionBtn.disabled = false;
  } else {
    actionBtn.textContent = `BUY • ${selectedOutfit.price}`;
    actionBtn.className = save.coins >= selectedOutfit.price ? 'btn btn-primary btn-sm' : 'btn btn-ghost btn-sm';
    actionBtn.disabled = save.coins < selectedOutfit.price;
  }

  for (const o of OUTFITS) {
    const isOwned = save.ownedOutfits.includes(o.id);
    const isEq = save.equippedOutfit === o.id;
    const isSel = game.wardrobeSelected === o.id;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `outfit-card${isSel ? ' selected' : ''}${isEq ? ' equipped' : ''}`;
    card.innerHTML = `
      <div class="outfit-swatch" style="background:${o.body}">${o.emoji}</div>
      <div class="outfit-title">${o.name}</div>
      <div class="outfit-price">${isEq ? 'Wearing' : isOwned ? 'Owned' : `🪙 ${o.price}`}</div>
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
    game.pickerMode === 'timetrial' ? 'Time Trial Tracks' : 'City Run Levels';

  const grid = document.getElementById('level-grid');
  grid.innerHTML = '';
  for (const lv of LEVEL_META) {
    const cleared = save.clearedLevels.includes(lv.id);
    const best = save.bestTimes[lv.id];
    const medal = getMedalForTime(lv, best);
    const medalEmoji = medal === 'gold' ? '🥇' : medal === 'silver' ? '🥈' : medal === 'bronze' ? '🥉' : cleared ? '✅' : '▶';
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = `level-tile${cleared ? ' cleared' : ''}`;
    tile.innerHTML = `
      <span class="level-num">${lv.num}</span>
      <span class="level-name">${lv.name}</span>
      <span class="level-meta">${medalEmoji} ${best ? formatTime(best).slice(0, 5) : 'PLAY'}</span>
    `;
    tile.addEventListener('click', () => startRun(game.pickerMode, lv.id));
    grid.appendChild(tile);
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

window.addEventListener('keydown', (e) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  if (e.code === 'KeyM') {
    toggleSfx();
    return;
  }
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (game.screen === 'playing') setScreen('paused');
    else if (game.screen === 'paused') setScreen('playing');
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

function bindTouchBtn(id, key) {
  const el = document.getElementById(id);
  const press = (e) => {
    e.preventDefault();
    sound.unlock();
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
}
bindTouchBtn('touch-left', 'left');
bindTouchBtn('touch-right', 'right');
bindTouchBtn('touch-jump', 'jump');

// ==================== BUTTON WIRING ====================
function toggleSfx() {
  sound.unlock();
  save.sfxMuted = !save.sfxMuted;
  sound.setSfxMuted(save.sfxMuted);
  persistSave(save);
  updateAudioIcons();
}

function toggleMusic() {
  sound.unlock();
  save.musicMuted = !save.musicMuted;
  sound.setMusicMuted(save.musicMuted);
  persistSave(save);
  updateAudioIcons();
}

document.getElementById('btn-mute').addEventListener('click', toggleSfx);
document.getElementById('btn-title-sfx').addEventListener('click', toggleSfx);
document.getElementById('btn-title-music').addEventListener('click', toggleMusic);

document.getElementById('btn-play-now').addEventListener('click', () => {
  const nextLv = game.mode === 'endless'
    ? 0
    : Math.min(LEVEL_META.length - 1, save.clearedLevels.length);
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

document.getElementById('mode-card-city').addEventListener('click', () => {
  game.pickerMode = 'city';
  renderModesUI();
});
document.getElementById('mode-card-timetrial').addEventListener('click', () => {
  game.pickerMode = 'timetrial';
  renderModesUI();
});
document.getElementById('mode-card-endless').addEventListener('click', () => startRun('endless', 0));

document.querySelectorAll('[data-picker-mode]').forEach((tab) => {
  tab.addEventListener('click', () => {
    sound.playClick();
    game.pickerMode = tab.dataset.pickerMode;
    renderModesUI();
  });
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
document.getElementById('btn-close-wardrobe').addEventListener('click', () => {
  sound.playClick();
  setScreen(game.returnScreenFromModal);
});

document.getElementById('btn-outfit-action').addEventListener('click', () => {
  const o = getOutfitById(game.wardrobeSelected);
  if (save.ownedOutfits.includes(o.id)) {
    save.equippedOutfit = o.id;
    sound.playClick();
  } else if (save.coins >= o.price) {
    save.coins -= o.price;
    save.ownedOutfits.push(o.id);
    save.equippedOutfit = o.id;
    sound.playBuy();
  }
  persistSave(save);
  renderWardrobeUI();
});

document.getElementById('btn-pause').addEventListener('click', () => {
  sound.playClick();
  setScreen('paused');
});
document.getElementById('btn-resume').addEventListener('click', () => {
  sound.playClick();
  setScreen('playing');
});
document.getElementById('btn-restart').addEventListener('click', () => startRun(game.mode, game.levelIndex));
document.getElementById('btn-pause-restart').addEventListener('click', () => startRun(game.mode, game.levelIndex));
document.getElementById('btn-pause-menu').addEventListener('click', () => {
  sound.playClick();
  loadDemoScene();
  updateCoinDisplays();
  setScreen('title');
});

document.getElementById('btn-win-next').addEventListener('click', () => {
  const next = game.levelIndex < LEVEL_META.length - 1 ? game.levelIndex + 1 : 0;
  startRun(game.mode, next);
});
document.getElementById('btn-win-retry').addEventListener('click', () => startRun(game.mode, game.levelIndex));
document.getElementById('btn-win-menu').addEventListener('click', () => {
  sound.playClick();
  loadDemoScene();
  updateCoinDisplays();
  setScreen('title');
});

document.getElementById('btn-fail-retry').addEventListener('click', () => startRun(game.mode, game.levelIndex));
document.getElementById('btn-fail-menu').addEventListener('click', () => {
  sound.playClick();
  loadDemoScene();
  updateCoinDisplays();
  setScreen('title');
});

// Boot!
updateAudioIcons();
updateCoinDisplays();
loadDemoScene();
setScreen('title');
requestAnimationFrame(frame);
