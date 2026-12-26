// Handcrafted obstacle courses + Endless Chaos procedural chunk generator
// Physics reference: MAX_JUMP_H ≈ 124px, MAX_JUMP_DIST ≈ 248px (safe gaps 90-165px)

export const THEMES = {
  morning: {
    name: 'Sunny Morning',
    skyTop: '#29b6f6',
    skyMid: '#7dd3fc',
    skyBottom: '#fef9c3',
    sunColor: '#fde047',
    hillFar: '#93c5fd',
    hillNear: '#6ee7b7',
    bldColors: ['#fecaca', '#fed7aa', '#fef08a', '#bfdbfe', '#ddd6fe'],
    deckTop: '#4ade80',
    deckSide: '#a16207',
    deckTrim: '#166534',
  },
  golden: {
    name: 'Golden Oops',
    skyTop: '#fb923c',
    skyMid: '#fcd34d',
    skyBottom: '#fef3c7',
    sunColor: '#fffbeb',
    hillFar: '#fda4af',
    hillNear: '#86efac',
    bldColors: ['#fde68a', '#fecdd3', '#fed7aa', '#e9d5ff', '#bae6fd'],
    deckTop: '#fbbf24',
    deckSide: '#b45309',
    deckTrim: '#92400e',
  },
  mint: {
    name: 'Soap Breeze',
    skyTop: '#06b6d4',
    skyMid: '#67e8f9',
    skyBottom: '#ecfeff',
    sunColor: '#fef08a',
    hillFar: '#7dd3fc',
    hillNear: '#5eead4',
    bldColors: ['#cffafe', '#bae6fd', '#fde68a', '#fbcfe8', '#bbf7d0'],
    deckTop: '#2dd4bf',
    deckSide: '#0f766e',
    deckTrim: '#115e59',
  },
  sunset: {
    name: 'Springtime Sunset',
    skyTop: '#f43f5e',
    skyMid: '#fb923c',
    skyBottom: '#fef08a',
    sunColor: '#fff7ed',
    hillFar: '#c084fc',
    hillNear: '#fb7185',
    bldColors: ['#fed7aa', '#fecdd3', '#fef08a', '#c4b5fd', '#bae6fd'],
    deckTop: '#fb7185',
    deckSide: '#9f1239',
    deckTrim: '#881337',
  },
  carnival: {
    name: 'Grand Catastrophe',
    skyTop: '#0ea5e9',
    skyMid: '#f472b6',
    skyBottom: '#fef9c3',
    sunColor: '#fde047',
    hillFar: '#a5b4fc',
    hillNear: '#4ade80',
    bldColors: ['#fde047', '#f9a8d4', '#93c5fd', '#fdba74', '#86efac'],
    deckTop: '#f43f5e',
    deckSide: '#1d4ed8',
    deckTrim: '#1e3a8a',
  },
};

function coinArc(startX, endX, baseY, peakHeight, count, bigMiddle = false) {
  const coins = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const x = startX + (endX - startX) * t;
    const y = baseY - Math.sin(t * Math.PI) * peakHeight;
    coins.push({ x, y, big: bigMiddle && i === Math.floor(count / 2) });
  }
  return coins;
}

function coinRow(startX, y, count, spacing = 42, bigLast = false) {
  const coins = [];
  for (let i = 0; i < count; i++) {
    coins.push({ x: startX + i * spacing, y, big: bigLast && i === count - 1 });
  }
  return coins;
}

export function buildLevelData(levelIndex) {
  const builders = [level1, level2, level3, level4, level5];
  const fn = builders[Math.max(0, Math.min(builders.length - 1, levelIndex))];
  return hydrateLevel(fn());
}

export const LEVEL_META = [
  { id: 0, num: 1, name: 'Wobble Blvd', theme: 'morning', medals: { gold: 24, silver: 34, bronze: 48 } },
  { id: 1, num: 2, name: 'Hammer Alley', theme: 'golden', medals: { gold: 28, silver: 40, bronze: 56 } },
  { id: 2, num: 3, name: 'Slip & Yeet', theme: 'mint', medals: { gold: 32, silver: 45, bronze: 62 } },
  { id: 3, num: 4, name: 'Spring Disaster', theme: 'sunset', medals: { gold: 34, silver: 48, bronze: 66 } },
  { id: 4, num: 5, name: 'Grand Catastrophe', theme: 'carnival', medals: { gold: 40, silver: 56, bronze: 78 } },
];

export function hydrateLevel(raw) {
  return {
    ...raw,
    themeObj: THEMES[raw.theme] || THEMES.morning,
    platforms: (raw.platforms || []).map((p, i) => ({
      id: `p_${i}`,
      type: 'solid', // solid | ice | crumble | moving | wall
      vx: 0,
      vy: 0,
      ...p,
      baseX: p.x,
      baseY: p.y,
      crumbleTimer: 0,
      crumbled: false,
      respawnTimer: 0,
      phase: p.phase || 0,
    })),
    hammers: (raw.hammers || []).map((h, i) => ({
      id: `h_${i}`,
      length: 145,
      headW: 72,
      headH: 46,
      maxAngle: 1.15,
      speed: 2.2,
      phase: 0,
      angle: 0,
      prevAngle: 0,
      color: '#ef4444',
      ...h,
    })),
    bananas: (raw.bananas || []).map((b, i) => ({
      id: `b_${i}`,
      ...b,
      cooldown: 0,
      flying: false,
      fx: b.x,
      fy: b.y,
      fvx: 0,
      fvy: 0,
      frot: 0,
    })),
    trampolines: (raw.trampolines || []).map((t, i) => ({
      id: `t_${i}`,
      w: 76,
      h: 22,
      power: 930,
      squash: 0,
      ...t,
    })),
    bumpers: (raw.bumpers || []).map((bm, i) => ({
      id: `bm_${i}`,
      r: 30,
      power: 680,
      pulse: 0,
      ...bm,
    })),
    ballSpawners: (raw.ballSpawners || []).map((sp, i) => ({
      id: `sp_${i}`,
      interval: 3.4,
      timer: sp.initialDelay ?? 0.8,
      vx: -210,
      r: 28,
      kind: 'boulder', // boulder | beach | wrecking
      maxAge: 9,
      ...sp,
    })),
    balls: [],
    coins: (raw.coins || []).map((c, i) => ({
      id: `c_${i}`,
      collected: false,
      bobPhase: i * 0.55,
      big: false,
      ...c,
    })),
    checkpoints: (raw.checkpoints || []).map((cp, i) => ({
      id: `cp_${i}`,
      activated: false,
      wave: 0,
      ...cp,
    })),
    signs: raw.signs || [],
  };
}

// ==================== LEVEL 1: WOBBLE BOULEVARD ====================
function level1() {
  const Y = 460;
  return {
    ...LEVEL_META[0],
    spawn: { x: 110, y: Y - 70 },
    finishX: 3920,
    finishY: Y,
    killY: 900,
    platforms: [
      { x: -120, y: Y, w: 620, h: 320, type: 'solid' },
      // First small gap + banana intro
      { x: 620, y: Y, w: 460, h: 320, type: 'solid' },
      // Slippery soap patch!
      { x: 1080, y: Y, w: 360, h: 320, type: 'ice' },
      // Trampoline + Hammer bridge (seamless deck)
      { x: 1560, y: Y, w: 960, h: 320, type: 'solid' },
      // Bonus high cloud ledge after trampoline
      { x: 1715, y: Y - 205, w: 210, h: 28, type: 'solid' },
      // Funny wall to bounce into if you jump wildly!
      { x: 1995, y: Y - 290, w: 54, h: 170, type: 'wall', label: 'OOPS' },
      // Moving platform gap
      { x: 2630, y: Y - 20, w: 150, h: 32, type: 'moving', moveX: 110, moveY: 0, speed: 1.5 },
      // Rolling ball ramp section
      { x: 2990, y: Y, w: 520, h: 320, type: 'solid' },
      // Crumbling plank finale
      { x: 3610, y: Y - 10, w: 120, h: 28, type: 'crumble' },
      // Finish Plaza
      { x: 3820, y: Y, w: 460, h: 320, type: 'solid' },
    ],
    bananas: [
      { x: 760, y: Y },
      { x: 1320, y: Y },
      { x: 2390, y: Y },
    ],
    trampolines: [
      { x: 1685, y: Y - 22, power: 920 },
      { x: 2510 - 95, y: Y - 22, power: 780 },
    ],
    hammers: [
      { x: 2190, y: Y - 220, length: 165, speed: 2.0, maxAngle: 1.15, phase: 0.4 },
    ],
    bumpers: [
      { x: 1972, y: Y - 150, r: 28, power: 620 },
    ],
    ballSpawners: [
      { x: 3440, y: Y - 45, vx: -220, r: 26, kind: 'beach', interval: 2.8, initialDelay: 0.4 },
    ],
    checkpoints: [
      { x: 1595, y: Y },
      { x: 3030, y: Y },
    ],
    coins: [
      ...coinRow(280, Y - 50, 4, 42),
      ...coinArc(480, 650, Y - 50, 80, 4),
      ...coinRow(1150, Y - 48, 5, 50),
      ...coinRow(1750, Y - 255, 4, 44, true),
      ...coinArc(2095, 2285, Y - 125, 42, 3),
      ...coinRow(3150, Y - 95, 5, 52, true),
      ...coinRow(3865, Y - 52, 3, 38),
    ],
    signs: [
      { x: 240, y: Y, text: 'SAFE-ISH' },
      { x: 1120, y: Y, text: 'SOAP!' },
      { x: 1805, y: Y, text: 'BOING' },
      { x: 2090, y: Y, text: 'BONK ZONE' },
      { x: 3120, y: Y, text: 'LOOK OUT' },
    ],
  };
}

// ==================== LEVEL 2: HAMMER ALLEY ====================
function level2() {
  const Y = 470;
  return {
    ...LEVEL_META[1],
    spawn: { x: 100, y: Y - 70 },
    finishX: 4320,
    finishY: Y - 30,
    killY: 920,
    platforms: [
      { x: -120, y: Y, w: 460, h: 320, type: 'solid' },
      // Hammer gauntlet #1
      { x: 460, y: Y, w: 720, h: 320, type: 'solid' },
      // Trampoline into comical bumper wall!
      { x: 1300, y: Y, w: 320, h: 320, type: 'solid' },
      { x: 1550, y: Y - 260, w: 58, h: 175, type: 'wall', label: 'NOPE' },
      { x: 1700, y: Y - 110, w: 310, h: 420, type: 'solid' },
      // Crumble bridge
      { x: 2110, y: Y - 110, w: 120, h: 28, type: 'crumble' },
      { x: 2330, y: Y - 100, w: 120, h: 28, type: 'crumble' },
      { x: 2550, y: Y - 90, w: 120, h: 28, type: 'crumble' },
      // Checkpoint & rolling boulder plaza
      { x: 2770, y: Y - 30, w: 660, h: 360, type: 'solid' },
      // Vertical elevator
      { x: 3530, y: Y - 90, w: 135, h: 30, type: 'moving', moveX: 0, moveY: 95, speed: 1.9 },
      // Final twin hammer run
      { x: 3770, y: Y - 30, w: 430, h: 360, type: 'solid' },
      { x: 4200, y: Y - 30, w: 440, h: 360, type: 'solid' },
    ],
    hammers: [
      { x: 640, y: Y - 215, length: 168, speed: 2.35, maxAngle: 1.18, phase: 0 },
      { x: 930, y: Y - 215, length: 168, speed: 2.65, maxAngle: 1.2, phase: 1.7 },
      { x: 3910, y: Y - 245, length: 165, speed: 2.7, maxAngle: 1.2, phase: 0.3 },
      { x: 4100, y: Y - 245, length: 165, speed: 2.9, maxAngle: 1.15, phase: 2.1, color: '#f97316' },
    ],
    trampolines: [
      { x: 1365, y: Y - 22, power: 980 },
    ],
    bumpers: [
      { x: 1532, y: Y - 180, r: 30, power: 720 },
      { x: 1660, y: Y - 220, r: 28, power: 680 },
    ],
    bananas: [
      { x: 785, y: Y },
      { x: 1850, y: Y - 110 },
      { x: 3050, y: Y - 30 },
    ],
    ballSpawners: [
      { x: 3360, y: Y - 75, vx: -275, r: 29, kind: 'boulder', interval: 2.5, initialDelay: 0.2 },
    ],
    checkpoints: [
      { x: 1750, y: Y - 110 },
      { x: 2810, y: Y - 30 },
    ],
    coins: [
      ...coinArc(330, 480, Y - 50, 75, 4),
      ...coinRow(560, Y - 120, 4, 120),
      ...coinRow(1400, Y - 255, 3, 46, true),
      ...coinRow(2135, Y - 165, 2, 50),
      ...coinRow(2355, Y - 155, 2, 50),
      ...coinRow(2575, Y - 145, 2, 50, true),
      ...coinRow(2960, Y - 115, 5, 56),
      ...coinRow(3845, Y - 150, 5, 62, true),
    ],
    signs: [
      { x: 495, y: Y, text: 'HARD HATS' },
      { x: 1325, y: Y, text: 'DONT JUMP' },
      { x: 2020, y: Y - 110, text: '99% STURDY' },
      { x: 2875, y: Y - 30, text: 'BOULDERS!' },
    ],
  };
}

// ==================== LEVEL 3: SLIP & YEET PLAZA ====================
function level3() {
  const Y = 460;
  return {
    ...LEVEL_META[2],
    spawn: { x: 100, y: Y - 70 },
    finishX: 4460,
    finishY: Y - 40,
    killY: 920,
    platforms: [
      { x: -120, y: Y, w: 380, h: 320, type: 'solid' },
      // Giant ice/soap stretch with bananas!
      { x: 260, y: Y, w: 740, h: 320, type: 'ice' },
      // Gap jump off soap onto moving platform
      { x: 1120, y: Y - 15, w: 150, h: 30, type: 'moving', moveX: 110, moveY: 0, speed: 1.9 },
      { x: 1470, y: Y, w: 420, h: 320, type: 'ice' },
      // Bumper island
      { x: 2000, y: Y - 20, w: 360, h: 340, type: 'solid' },
      // Upper ice express lane
      { x: 2470, y: Y - 105, w: 620, h: 420, type: 'ice' },
      // Crumble step down
      { x: 3200, y: Y - 80, w: 115, h: 28, type: 'crumble' },
      { x: 3420, y: Y - 50, w: 115, h: 28, type: 'crumble' },
      // Slippery hammer + beach ball chaos
      { x: 3640, y: Y - 40, w: 660, h: 360, type: 'ice' },
      // Solid finish
      { x: 4300, y: Y - 40, w: 460, h: 360, type: 'solid' },
    ],
    bananas: [
      { x: 440, y: Y },
      { x: 760, y: Y },
      { x: 1640, y: Y },
      { x: 2660, y: Y - 105 },
      { x: 2890, y: Y - 105 },
      { x: 3820, y: Y - 40 },
    ],
    hammers: [
      { x: 600, y: Y - 220, length: 165, speed: 2.3, maxAngle: 1.15, phase: 0.7, color: '#0284c7' },
      { x: 2770, y: Y - 320, length: 165, speed: 2.6, maxAngle: 1.2, phase: 0.2, color: '#ef4444' },
      { x: 4000, y: Y - 255, length: 165, speed: 2.95, maxAngle: 1.2, phase: 1.5, color: '#0284c7' },
    ],
    trampolines: [
      { x: 1790, y: Y - 22, power: 830 },
      { x: 2265, y: Y - 42, power: 910 },
    ],
    bumpers: [
      { x: 2110, y: Y - 115, r: 30, power: 680 },
      { x: 2240, y: Y - 175, r: 28, power: 680 },
    ],
    ballSpawners: [
      { x: 3040, y: Y - 150, vx: -280, r: 27, kind: 'beach', interval: 2.4, initialDelay: 0.3 },
      { x: 4240, y: Y - 85, vx: -305, r: 28, kind: 'boulder', interval: 2.3, initialDelay: 0.8 },
    ],
    checkpoints: [
      { x: 1505, y: Y },
      { x: 2515, y: Y - 105 },
      { x: 3675, y: Y - 40 },
    ],
    coins: [
      ...coinRow(360, Y - 50, 6, 85),
      ...coinArc(1000, 1180, Y - 55, 85, 4),
      ...coinRow(1560, Y - 55, 4, 52),
      ...coinRow(2580, Y - 160, 6, 68, true),
      ...coinRow(3760, Y - 125, 6, 68, true),
    ],
    signs: [
      { x: 290, y: Y, text: 'WHOA!' },
      { x: 1530, y: Y, text: 'NO BRAKES' },
      { x: 2580, y: Y - 105, text: 'WHEEEE' },
      { x: 3730, y: Y - 40, text: 'FINAL SLIP' },
    ],
  };
}

// ==================== LEVEL 4: SPRINGTIME DISASTER ====================
function level4() {
  const Y = 480;
  return {
    ...LEVEL_META[3],
    spawn: { x: 100, y: Y - 70 },
    finishX: 4540,
    finishY: Y - 60,
    killY: 940,
    platforms: [
      { x: -120, y: Y, w: 380, h: 320, type: 'solid' },
      // Trampoline chain!
      { x: 390, y: Y - 40, w: 170, h: 360, type: 'solid' },
      { x: 700, y: Y - 150, w: 170, h: 470, type: 'solid' },
      { x: 1040, y: Y - 20, w: 320, h: 340, type: 'solid' },
      // Sneaky overhead bounce wall!
      { x: 1210, y: Y - 300, w: 110, h: 44, type: 'wall', label: 'BONK' },
      // Pinball bumper canyon
      { x: 1470, y: Y - 20, w: 500, h: 340, type: 'solid' },
      { x: 2090, y: Y - 80, w: 280, h: 400, type: 'solid' },
      // Crumble chaos over wide pit
      { x: 2490, y: Y - 80, w: 115, h: 28, type: 'crumble' },
      { x: 2710, y: Y - 60, w: 115, h: 28, type: 'crumble' },
      { x: 2930, y: Y - 80, w: 115, h: 28, type: 'crumble' },
      // Moving platform + wrecking balls
      { x: 3170, y: Y - 70, w: 460, h: 390, type: 'solid' },
      { x: 3740, y: Y - 100, w: 140, h: 30, type: 'moving', moveX: 115, moveY: 55, speed: 2.0 },
      // High jump sprint to finish
      { x: 4080, y: Y - 60, w: 320, h: 380, type: 'ice' },
      { x: 4400, y: Y - 60, w: 480, h: 380, type: 'solid' },
    ],
    trampolines: [
      { x: 170, y: Y - 22, power: 920 },
      { x: 440, y: Y - 62, power: 980 },
      { x: 750, y: Y - 172, power: 780 },
      { x: 1105, y: Y - 42, power: 1020 },
      { x: 1900, y: Y - 42, power: 880 },
      { x: 2275, y: Y - 102, power: 840 },
    ],
    bumpers: [
      { x: 1620, y: Y - 120, r: 32, power: 740 },
      { x: 1740, y: Y - 210, r: 30, power: 720 },
      { x: 1840, y: Y - 115, r: 32, power: 740 },
      { x: 3390, y: Y - 170, r: 28, power: 680 },
    ],
    hammers: [
      { x: 1680, y: Y - 260, length: 165, speed: 2.75, maxAngle: 1.15, phase: 0.3, color: '#f43f5e' },
      { x: 3420, y: Y - 295, length: 168, speed: 2.85, maxAngle: 1.2, phase: 1.1, color: '#ef4444' },
      { x: 4230, y: Y - 275, length: 165, speed: 3.1, maxAngle: 1.2, phase: 0.5, color: '#f97316' },
    ],
    bananas: [
      { x: 1280, y: Y - 20 },
      { x: 2150, y: Y - 80 },
      { x: 4160, y: Y - 60 },
    ],
    ballSpawners: [
      { x: 3585, y: Y - 115, vx: -310, r: 30, kind: 'wrecking', interval: 2.25, initialDelay: 0.3 },
    ],
    checkpoints: [
      { x: 1495, y: Y - 20 },
      { x: 3205, y: Y - 70 },
    ],
    coins: [
      ...coinArc(200, 440, Y - 180, 95, 4),
      ...coinArc(480, 740, Y - 250, 95, 4, true),
      ...coinRow(1570, Y - 265, 5, 64, true),
      ...coinRow(2515, Y - 140, 2, 48),
      ...coinRow(2735, Y - 120, 2, 48),
      ...coinRow(2955, Y - 140, 2, 48),
      ...coinRow(4130, Y - 125, 4, 58, true),
    ],
    signs: [
      { x: 120, y: Y, text: 'BOING x3' },
      { x: 1065, y: Y - 20, text: 'HEADS UP' },
      { x: 1525, y: Y - 20, text: 'PINBALL!' },
      { x: 3240, y: Y - 70, text: 'WRECKING' },
    ],
  };
}

// ==================== LEVEL 5: MAYOR'S GRAND CATASTROPHE ====================
function level5() {
  const Y = 470;
  return {
    ...LEVEL_META[4],
    spawn: { x: 95, y: Y - 70 },
    finishX: 5180,
    finishY: Y - 70,
    killY: 940,
    platforms: [
      { x: -120, y: Y, w: 340, h: 320, type: 'solid' },
      // Hammer + Soap opener!
      { x: 320, y: Y, w: 660, h: 320, type: 'ice' },
      // Moving elevator gap
      { x: 1090, y: Y - 30, w: 135, h: 30, type: 'moving', moveX: 0, moveY: 90, speed: 2.2 },
      // Bumper & Trampoline circus
      { x: 1350, y: Y - 70, w: 460, h: 390, type: 'solid' },
      { x: 1680, y: Y - 320, w: 56, h: 150, type: 'wall', label: 'OOPS' },
      // Triple crumble sprint
      { x: 1930, y: Y - 65, w: 110, h: 28, type: 'crumble' },
      { x: 2145, y: Y - 85, w: 110, h: 28, type: 'crumble' },
      { x: 2360, y: Y - 65, w: 110, h: 28, type: 'crumble' },
      // Wrecking Ball Boulevard
      { x: 2580, y: Y - 30, w: 720, h: 350, type: 'solid' },
      // Dual moving platforms
      { x: 3410, y: Y - 50, w: 130, h: 30, type: 'moving', moveX: 95, moveY: 0, speed: 2.35 },
      { x: 3740, y: Y - 95, w: 130, h: 30, type: 'moving', moveX: 0, moveY: 80, speed: 2.2, phase: 1.4 },
      // Final Grand Catastrophe Runway (ice + hammers + bananas + trampolines!)
      { x: 4000, y: Y - 70, w: 1040, h: 390, type: 'ice' },
      // Victory Plaza
      { x: 5040, y: Y - 70, w: 500, h: 390, type: 'solid' },
    ],
    hammers: [
      { x: 540, y: Y - 220, length: 168, speed: 2.6, maxAngle: 1.2, phase: 0, color: '#ef4444' },
      { x: 800, y: Y - 220, length: 168, speed: 2.9, maxAngle: 1.2, phase: 1.6, color: '#facc15' },
      { x: 2920, y: Y - 250, length: 168, speed: 2.8, maxAngle: 1.18, phase: 0.5, color: '#ec4899' },
      { x: 4280, y: Y - 290, length: 170, speed: 3.1, maxAngle: 1.22, phase: 0, color: '#ef4444' },
      { x: 4580, y: Y - 290, length: 170, speed: 3.25, maxAngle: 1.22, phase: 1.9, color: '#f97316' },
      { x: 4860, y: Y - 290, length: 170, speed: 3.4, maxAngle: 1.22, phase: 0.9, color: '#8b5cf6' },
    ],
    bananas: [
      { x: 430, y: Y },
      { x: 675, y: Y },
      { x: 1520, y: Y - 70 },
      { x: 2770, y: Y - 30 },
      { x: 4160, y: Y - 70 },
      { x: 4440, y: Y - 70 },
      { x: 4720, y: Y - 70 },
    ],
    trampolines: [
      { x: 1410, y: Y - 92, power: 980 },
      { x: 1730, y: Y - 92, power: 820 },
      { x: 3175, y: Y - 52, power: 880 },
    ],
    bumpers: [
      { x: 1640, y: Y - 220, r: 30, power: 760 },
      { x: 2810, y: Y - 140, r: 28, power: 680 },
      { x: 4960, y: Y - 175, r: 30, power: 720 },
    ],
    ballSpawners: [
      { x: 3250, y: Y - 75, vx: -330, r: 30, kind: 'wrecking', interval: 2.1, initialDelay: 0.3 },
      { x: 4980, y: Y - 115, vx: -345, r: 28, kind: 'boulder', interval: 2.4, initialDelay: 0.9 },
    ],
    checkpoints: [
      { x: 1380, y: Y - 70 },
      { x: 2625, y: Y - 30 },
      { x: 4045, y: Y - 70 },
    ],
    coins: [
      ...coinRow(370, Y - 55, 5, 110),
      ...coinRow(1470, Y - 275, 4, 55, true),
      ...coinRow(1955, Y - 125, 2, 46),
      ...coinRow(2170, Y - 145, 2, 46),
      ...coinRow(2385, Y - 125, 2, 46),
      ...coinRow(2720, Y - 110, 6, 72, true),
      ...coinRow(4140, Y - 140, 8, 95, true),
    ],
    signs: [
      { x: 140, y: Y, text: 'GOOD LUCK' },
      { x: 2650, y: Y - 30, text: 'OH DEAR' },
      { x: 4070, y: Y - 70, text: 'CHAOS!' },
      { x: 5055, y: Y - 70, text: 'LEGEND!' },
    ],
  };
}

// ==================== ENDLESS CHAOS CHUNK GENERATOR ====================
export function createEndlessLevel() {
  const Y = 470;
  return hydrateLevel({
    id: 'endless',
    num: '∞',
    name: 'Endless Chaos',
    theme: 'morning',
    spawn: { x: 110, y: Y - 70 },
    finishX: Infinity,
    finishY: Y,
    killY: 940,
    endlessCursorX: 620,
    endlessBaseY: Y,
    endlessChunkCount: 0,
    platforms: [
      { x: -120, y: Y, w: 740, h: 320, type: 'solid' },
    ],
    coins: coinRow(260, Y - 55, 4, 48),
    signs: [{ x: 210, y: Y, text: 'RUN!' }],
  });
}

export function appendEndlessChunk(level) {
  const x = level.endlessCursorX;
  const Y = level.endlessBaseY;
  const diff = Math.min(1, level.endlessChunkCount / 16); // scales 0 → 1
  const kind = Math.floor(Math.random() * 6);
  const gap = 105 + Math.floor(Math.random() * 48);
  const startX = x + gap;

  let width = 500;
  const pushPlatform = (p) => level.platforms.push({
    id: `ep_${Math.random().toString(36).slice(2, 8)}`,
    vx: 0, vy: 0,
    ...p,
    baseX: p.x, baseY: p.y,
    crumbleTimer: 0, crumbled: false, respawnTimer: 0, phase: Math.random() * 6,
  });
  const pushCoin = (cx, cy, big = false) => level.coins.push({
    id: `ec_${Math.random().toString(36).slice(2, 8)}`,
    x: cx, y: cy, collected: false, bobPhase: cx * 0.02, big,
  });

  if (kind === 0) {
    // Hammer Alley chunk
    width = 560;
    pushPlatform({ x: startX, y: Y, w: width, h: 340, type: Math.random() < 0.35 ? 'ice' : 'solid' });
    level.hammers.push({
      id: `eh_${Math.random().toString(36).slice(2, 8)}`,
      x: startX + width * 0.5, y: Y - 220, length: 168, headW: 72, headH: 46,
      maxAngle: 1.18, speed: 2.2 + diff * 1.4, phase: Math.random() * 3,
      angle: 0, prevAngle: 0, color: Math.random() < 0.5 ? '#ef4444' : '#f97316',
    });
    if (Math.random() < 0.65) {
      level.bananas.push({
        id: `eb_${Math.random().toString(36).slice(2, 8)}`,
        x: startX + 120 + Math.random() * 90, y: Y,
        cooldown: 0, flying: false, fx: 0, fy: 0, fvx: 0, fvy: 0, frot: 0,
      });
    }
    for (let i = 0; i < 4; i++) pushCoin(startX + 120 + i * 95, Y - 65 - (i === 2 ? 45 : 0), i === 3);
  } else if (kind === 1) {
    // Slip & Banana chunk
    width = 580;
    pushPlatform({ x: startX, y: Y, w: width, h: 340, type: 'ice' });
    const bananaCount = 1 + Math.floor(Math.random() * 2 + diff);
    for (let i = 0; i < bananaCount; i++) {
      level.bananas.push({
        id: `eb_${Math.random().toString(36).slice(2, 8)}`,
        x: startX + 130 + i * (width - 240) / Math.max(1, bananaCount),
        y: Y, cooldown: 0, flying: false, fx: 0, fy: 0, fvx: 0, fvy: 0, frot: 0,
      });
    }
    if (Math.random() < 0.6) {
      level.ballSpawners.push({
        id: `esp_${Math.random().toString(36).slice(2, 8)}`,
        x: startX + width - 50, y: Y - 45, vx: -(230 + diff * 120),
        r: 27, kind: Math.random() < 0.5 ? 'beach' : 'boulder',
        interval: Math.max(1.8, 3.0 - diff * 1.1), timer: 0.4, maxAge: 6,
      });
    }
    for (let i = 0; i < 5; i++) pushCoin(startX + 90 + i * 90, Y - 52, i === 4);
  } else if (kind === 2) {
    // Trampoline & bumper circus
    width = 520;
    pushPlatform({ x: startX, y: Y, w: width, h: 340, type: 'solid' });
    level.trampolines.push({
      id: `et_${Math.random().toString(36).slice(2, 8)}`,
      x: startX + 70, y: Y - 22, w: 76, h: 22, power: 920 + Math.random() * 90, squash: 0,
    });
    level.bumpers.push({
      id: `ebm_${Math.random().toString(36).slice(2, 8)}`,
      x: startX + 290, y: Y - 150 - Math.random() * 60, r: 30, power: 710, pulse: 0,
    });
    pushPlatform({ x: startX + 340, y: Y - 190, w: 150, h: 26, type: 'solid' });
    pushCoin(startX + 190, Y - 225);
    pushCoin(startX + 260, Y - 255, true);
    pushCoin(startX + 410, Y - 240);
  } else if (kind === 3) {
    // Crumbling bridge chunk
    const tiles = 3 + (diff > 0.5 ? 1 : 0);
    for (let i = 0; i < tiles; i++) {
      const tx = startX + i * 210;
      const ty = Y - (i % 2 === 1 ? 25 : 0);
      pushPlatform({ x: tx, y: ty, w: 118, h: 28, type: 'crumble' });
      pushCoin(tx + 59, ty - 58, i === tiles - 1);
    }
    width = tiles * 210 - 90;
  } else if (kind === 4) {
    // Moving platform + rolling ball chunk
    pushPlatform({
      x: startX + 30, y: Y - 15, w: 145, h: 30, type: 'moving',
      moveX: 90 + Math.random() * 40, moveY: Math.random() < 0.4 ? 50 : 0,
      speed: 1.8 + diff * 0.8,
    });
    const landX = startX + 310;
    const landW = 360;
    pushPlatform({ x: landX, y: Y, w: landW, h: 340, type: 'solid' });
    level.ballSpawners.push({
      id: `esp_${Math.random().toString(36).slice(2, 8)}`,
      x: landX + landW - 40, y: Y - 45, vx: -(250 + diff * 110),
      r: 29, kind: diff > 0.45 ? 'wrecking' : 'boulder',
      interval: Math.max(1.9, 2.9 - diff * 0.9), timer: 0.25, maxAge: 5.5,
    });
    pushCoin(startX + 120, Y - 95);
    pushCoin(landX + 120, Y - 70);
    pushCoin(landX + 220, Y - 70, true);
    width = 670;
  } else {
    // Double hammer sprint!
    width = 640;
    pushPlatform({ x: startX, y: Y, w: width, h: 340, type: Math.random() < 0.5 ? 'solid' : 'ice' });
    level.hammers.push({
      id: `eh_${Math.random().toString(36).slice(2, 8)}`,
      x: startX + 190, y: Y - 220, length: 165, headW: 72, headH: 46,
      maxAngle: 1.18, speed: 2.4 + diff * 1.1, phase: 0.2,
      angle: 0, prevAngle: 0, color: '#ef4444',
    });
    level.hammers.push({
      id: `eh_${Math.random().toString(36).slice(2, 8)}`,
      x: startX + 470, y: Y - 220, length: 165, headW: 72, headH: 46,
      maxAngle: 1.18, speed: 2.6 + diff * 1.2, phase: 1.9,
      angle: 0, prevAngle: 0, color: '#8b5cf6',
    });
    pushCoin(startX + 330, Y - 80, true);
  }

  level.endlessCursorX = startX + width;
  level.endlessChunkCount++;

  // Periodically prune far-behind entities for silky performance
  const cutoff = level.endlessCursorX - 2800;
  if (level.platforms.length > 26) {
    level.platforms = level.platforms.filter((p) => p.x + p.w > cutoff);
    level.hammers = level.hammers.filter((h) => h.x > cutoff);
    level.bananas = level.bananas.filter((b) => b.x > cutoff);
    level.trampolines = level.trampolines.filter((t) => t.x + t.w > cutoff);
    level.bumpers = level.bumpers.filter((bm) => bm.x > cutoff);
    level.ballSpawners = level.ballSpawners.filter((sp) => sp.x > cutoff);
    level.coins = level.coins.filter((c) => !c.collected && c.x > cutoff);
  }
}

export function getEndlessTier(meters) {
  if (meters < 120) return 'MILD OOPS';
  if (meters < 260) return 'HAZARD ZONE';
  if (meters < 450) return 'TOTAL MAYHEM';
  if (meters < 700) return 'BAD ENGINEERING';
  return 'DIMENSION RIFT';
}
