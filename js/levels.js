// Handcrafted obstacle courses + Meme hazards + Endless Chaos procedural chunk generator
// Physics reference: MAX_JUMP_H ≈ 124px, MAX_JUMP_DIST ≈ 248px (safe gaps 90-165px)

export const THEMES = {
  morning: {
    id: 'morning',
    name: 'Sunny Morning',
    skyTop: '#6EC6FF',
    skyMid: '#A8E3FF',
    skyBottom: '#DFF6FF',
    sunColor: '#FFE566',
    horizonGlow: 'rgba(255, 248, 210, 0.38)',
    cloudTop: 'rgba(255, 255, 255, 0.96)',
    cloudShade: 'rgba(191, 224, 245, 0.85)',
    hillFar: '#8CC5E3',
    hillNear: '#5FD19F',
    hillShade: 'rgba(22, 101, 52, 0.14)',
    bldColors: ['#F6C8C8', '#F8D8B8', '#F7EBA8', '#C6DEF8', '#DFD3F6'],
    windowColor: 'rgba(255, 255, 255, 0.58)',
    litWindows: false,
    cranes: false,
    moteColor: 'rgba(255, 255, 235, 0.58)',
    moteKind: 'dust',
    deckTop: '#4ADE80',
    deckSide: '#9A6324',
    deckTrim: '#166534',
    rimLight: 'rgba(255, 255, 240, 0.58)',
    skylineBlend: 0.38,
    skyBlendTarget: '#DFF6FF',
  },
  golden: {
    id: 'golden',
    name: 'Hammer Alley',
    skyTop: '#FFB36B',
    skyMid: '#FFCE8C',
    skyBottom: '#FFE5B4',
    sunColor: '#FFF0B8',
    horizonGlow: 'rgba(255, 210, 130, 0.42)',
    cloudTop: 'rgba(255, 246, 228, 0.94)',
    cloudShade: 'rgba(242, 186, 132, 0.78)',
    hillFar: '#E3A47C',
    hillNear: '#B89B5E',
    hillShade: 'rgba(120, 53, 15, 0.16)',
    bldColors: ['#F2C994', '#EAB998', '#E5CE9A', '#D9AE90', '#E8C2A8'],
    windowColor: 'rgba(255, 247, 214, 0.55)',
    litWindows: false,
    cranes: true,
    moteColor: 'rgba(255, 238, 175, 0.62)',
    moteKind: 'dust',
    deckTop: '#F5B841',
    deckSide: '#9A4E16',
    deckTrim: '#78350F',
    rimLight: 'rgba(255, 245, 200, 0.62)',
    skylineBlend: 0.36,
    skyBlendTarget: '#FFE5B4',
  },
  mint: {
    id: 'mint',
    name: 'Slip & Yeet',
    skyTop: '#5ED6C6',
    skyMid: '#A5EFE5',
    skyBottom: '#E0FFF9',
    sunColor: '#FFF8B8',
    horizonGlow: 'rgba(224, 255, 249, 0.45)',
    cloudTop: 'rgba(255, 255, 255, 0.96)',
    cloudShade: 'rgba(162, 230, 224, 0.82)',
    hillFar: '#7ACFC8',
    hillNear: '#45C9B0',
    hillShade: 'rgba(15, 118, 110, 0.14)',
    bldColors: ['#D0F7F4', '#BEECF4', '#D9F7E4', '#E9E2FA', '#FBE6EE'],
    windowColor: 'rgba(255, 255, 255, 0.72)',
    litWindows: false,
    cranes: false,
    moteColor: 'rgba(255, 255, 255, 0.65)',
    moteKind: 'bubble',
    deckTop: '#2DD4BF',
    deckSide: '#0F766E',
    deckTrim: '#115E59',
    rimLight: 'rgba(240, 255, 252, 0.68)',
    skylineBlend: 0.40,
    skyBlendTarget: '#E0FFF9',
  },
  sunset: {
    id: 'sunset',
    name: 'Spring Disaster',
    skyTop: '#FF7E67',
    skyMid: '#FFA97E',
    skyBottom: '#FFD199',
    sunColor: '#FFF2C6',
    horizonGlow: 'rgba(255, 180, 110, 0.50)',
    cloudTop: 'rgba(255, 228, 206, 0.92)',
    cloudShade: 'rgba(218, 118, 114, 0.76)',
    hillFar: '#D88284',
    hillNear: '#BF6B6E',
    hillShade: 'rgba(136, 19, 55, 0.16)',
    bldColors: ['#F4B8A8', '#F2C7A4', '#E8A8AE', '#D8A6B8', '#F5CFA8'],
    windowColor: 'rgba(255, 240, 190, 0.62)',
    litWindows: false,
    cranes: false,
    moteColor: 'rgba(255, 196, 196, 0.72)',
    moteKind: 'petal',
    deckTop: '#FB8569',
    deckSide: '#8E3538',
    deckTrim: '#6B1F27',
    rimLight: 'rgba(255, 232, 198, 0.62)',
    skylineBlend: 0.34,
    skyBlendTarget: '#FFD199',
  },
  carnival: {
    id: 'carnival',
    name: 'Grand Catastrophe',
    skyTop: '#3B2F63',
    skyMid: '#8F5872',
    skyBottom: '#F48C72',
    sunColor: '#FFD18A',
    horizonGlow: 'rgba(244, 140, 114, 0.45)',
    cloudTop: 'rgba(245, 194, 186, 0.78)',
    cloudShade: 'rgba(92, 68, 122, 0.76)',
    hillFar: '#5D4A7E',
    hillNear: '#473664',
    hillShade: 'rgba(20, 14, 38, 0.28)',
    bldColors: ['#4F4074', '#5C487A', '#46396A', '#644B78', '#523E70'],
    windowColor: 'rgba(254, 230, 138, 0.88)',
    litWindows: true,
    cranes: false,
    moteColor: 'rgba(254, 240, 165, 0.66)',
    moteKind: 'dust',
    deckTop: '#E86A7D',
    deckSide: '#2C2A59',
    deckTrim: '#1E1B4B',
    rimLight: 'rgba(255, 212, 170, 0.56)',
    skylineBlend: 0.32,
    skyBlendTarget: '#F48C72',
  },
};

export const THEME_ORDER = [
  THEMES.morning,
  THEMES.golden,
  THEMES.mint,
  THEMES.sunset,
  THEMES.carnival,
];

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

export function applyEasyLevelReduction(level) {
  if (!level) return level;
  if (level.hammers.length > 1) {
    level.hammers = level.hammers.filter((_, i) => i % 2 === 0);
  }
  if (level.cones.length > 1) {
    level.cones = level.cones.filter((_, i) => i % 2 === 0);
  }
  if (level.bananas.length > 2) {
    level.bananas = level.bananas.filter((_, i) => i % 3 !== 1);
  }
  if (level.ballSpawners.length > 1) {
    level.ballSpawners = level.ballSpawners.filter((_, i) => i % 2 === 0);
  }
  if (level.props && level.props.length > 2) {
    level.props = level.props.filter((_, i) => i % 3 !== 2);
  }
  return level;
}

export const LEVEL_META = [
  { id: 0, num: 1, name: 'Wobble Blvd', theme: 'morning', medals: { gold: 27, silver: 38, bronze: 54 } },
  { id: 1, num: 2, name: 'Hammer Alley', theme: 'golden', medals: { gold: 31, silver: 44, bronze: 62 } },
  { id: 2, num: 3, name: 'Slip & Yeet', theme: 'mint', medals: { gold: 35, silver: 49, bronze: 68 } },
  { id: 3, num: 4, name: 'Spring Disaster', theme: 'sunset', medals: { gold: 37, silver: 52, bronze: 72 } },
  { id: 4, num: 5, name: 'Grand Catastrophe', theme: 'carnival', medals: { gold: 43, silver: 60, bronze: 84 } },
];

export function hydrateLevel(raw) {
  return {
    ...raw,
    themeObj: THEMES[raw.theme] || THEMES.morning,
    platforms: (raw.platforms || []).map((p, i) => ({
      id: `p_${i}`,
      type: 'solid', // solid | ice | crumble | moving | wall | lag
      vx: 0,
      vy: 0,
      ...p,
      baseX: p.x,
      baseY: p.y,
      crumbleTimer: 0,
      crumbled: false,
      respawnTimer: 0,
      phase: p.phase || 0,
      lagTimer: 0,
      lagOffset: 0,
      lagGhostX: p.x,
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
    cones: (raw.cones || []).map((cn, i) => ({
      id: `cn_${i}`,
      baseX: cn.x,
      x: cn.x,
      y: cn.y,
      vx: 0,
      dir: -1,
      patrol: cn.patrol || 75,
      state: 'idle', // idle | windup | charge | recover
      stateTimer: 0,
      hitCooldown: 0,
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
      kind: 'boulder', // boulder | beach | wrecking | cart
      maxAge: 9,
      ...sp,
    })),
    balls: [],
    pigeons: [],
    pigeonTimer: 2.6,
    puddles: [], // slippery white pigeon splat puddles on platforms
    powerups: (raw.powerups || []).map((pw, i) => ({
      id: `pw_${i}`,
      collected: false,
      bobPhase: i * 1.3,
      ...pw, // kind: 'squeaky' | 'armor'
    })),
    fakeFinish: raw.fakeFinish
      ? {
          triggered: false,
          tipAngle: 0,
          ...raw.fakeFinish,
        }
      : null,
    coins: (raw.coins || []).map((c, i) => ({
      id: `c_${i}`,
      collected: false,
      bobPhase: i * 0.55,
      big: false,
      juice: false,
      ...c,
    })),
    checkpoints: (raw.checkpoints || []).map((cp, i) => ({
      id: `cp_${i}`,
      activated: false,
      ...cp,
    })),
    botTombstones: raw.botTombstones || [],
    signs: raw.signs || [],
    props: (raw.props || []).map((pr, i) => ({
      id: `pr_${i}`,
      kind: pr.kind || 'crate', // crate | barrel | tire
      w: pr.kind === 'tire' ? 36 : (pr.kind === 'barrel' ? 30 : 34),
      h: pr.kind === 'tire' ? 36 : (pr.kind === 'barrel' ? 38 : 34),
      x: pr.x,
      y: pr.y,
      vx: 0,
      vy: 0,
      ang: 0,
      angVel: 0,
      bounce: pr.kind === 'tire' ? 0.72 : (pr.kind === 'barrel' ? 0.48 : 0.34),
      mass: pr.kind === 'tire' ? 0.85 : (pr.kind === 'barrel' ? 1.1 : 1.0),
      hitCooldown: 0,
      grounded: false,
      smashClouted: false,
    })),
    seesaws: (raw.seesaws || []).map((sw, i) => ({
      id: `sw_${i}`,
      x: sw.x, // center X pivot
      y: sw.y, // pivot Y
      w: sw.w || 210,
      h: sw.h || 18,
      angle: 0,
      angVel: 0,
      maxAngle: sw.maxAngle || 0.34,
    })),
  };
}

// ==================== NEW PLAYER INTERACTIVE DEMO ====================
export function buildDemoLevel() {
  const Y = 460;
  return hydrateLevel({
    id: 'demo',
    num: 'DEMO',
    name: 'Demo Playground',
    theme: 'morning',
    spawn: { x: 100, y: Y - 70 },
    finishX: 1380,
    finishY: Y,
    killY: 900,
    medals: { gold: 12, silver: 20, bronze: 35 },
    platforms: [
      { x: -120, y: Y, w: 600, h: 320, type: 'solid' },
      // Tiny forgiving jump gap (75px!)
      { x: 555, y: Y, w: 460, h: 320, type: 'solid' },
      // Gentle bounce pad plaza -> finish!
      { x: 1085, y: Y - 30, w: 480, h: 350, type: 'solid' },
    ],
    coins: [
      { x: 265, y: Y - 48 },
      { x: 318, y: Y - 48 },
      { x: 380, y: Y - 62, big: true, juice: true },
      { x: 518, y: Y - 110, big: true },
      { x: 740, y: Y - 48 },
      { x: 1048, y: Y - 140, big: true },
    ],
    trampolines: [
      { x: 920, y: Y - 22, power: 760 },
    ],
    powerups: [
      { x: 640, y: Y - 52, kind: 'armor' },
    ],
    checkpoints: [
      { x: 595, y: Y },
    ],
    signs: [
      { x: 200, y: Y, text: 'HOLD ▶' },
      { x: 430, y: Y, text: 'JUMP →' },
      { x: 870, y: Y, text: 'BOING!' },
      { x: 1210, y: Y - 30, text: 'FINISH →' },
    ],
    props: [
      { x: 270, y: Y - 34, kind: 'crate' },
    ],
  });
}

// ==================== LEVEL 1: WOBBLE BOULEVARD (EASY & FRIENDLY) ====================
function level1() {
  const Y = 460;
  return {
    ...LEVEL_META[0],
    spawn: { x: 110, y: Y - 70 },
    finishX: 4320,
    finishY: Y,
    killY: 900,
    platforms: [
      { x: -120, y: Y, w: 660, h: 320, type: 'solid' },
      // Very gentle first gap (85px) + wide safe landing
      { x: 625, y: Y, w: 505, h: 320, type: 'solid' },
      // Fun soap patch (kept wide & forgiving)
      { x: 1130, y: Y, w: 340, h: 320, type: 'ice', surface: 'soap' },
      // Wide trampoline + calm hammer bridge
      { x: 1555, y: Y, w: 985, h: 320, type: 'solid' },
      // Bonus high cloud ledge after trampoline
      { x: 1715, y: Y - 195, w: 220, h: 28, type: 'solid' },
      // Funny wall tucked higher so it never blocks easy jumps
      { x: 2010, y: Y - 320, w: 52, h: 150, type: 'wall', label: 'OOPS' },
      // Easy stepping platform + gentle moving platform (replaces punishing 470px lag pit!)
      { x: 2610, y: Y, w: 175, h: 32, type: 'moving', moveX: 50, speed: 1.05 },
      { x: 2855, y: Y, w: 145, h: 320, type: 'solid' },
      // Rogue shopping cart boulevard (wide & chill)
      { x: 3060, y: Y, w: 500, h: 320, type: 'solid' },
      // Wide sturdy crumbling plank
      { x: 3630, y: Y, w: 165, h: 28, type: 'crumble' },
      // Fake Finish Plaza + Real Finish 10m further!
      { x: 3860, y: Y, w: 780, h: 320, type: 'solid' },
    ],
    bananas: [
      { x: 810, y: Y },     // well past landing lip!
      { x: 1365, y: Y },
      { x: 2430, y: Y },
    ],
    cones: [
      { x: 990, y: Y, patrol: 40 },
    ],
    powerups: [
      { x: 1630, y: Y - 52, kind: 'armor' }, // easy Plot Armor right before hammer!
      { x: 1815, y: Y - 242, kind: 'armor' },
      { x: 3150, y: Y - 52, kind: 'squeaky' },
    ],
    trampolines: [
      { x: 1685, y: Y - 22, power: 860 },
      { x: 2430, y: Y - 22, power: 740 },
    ],
    hammers: [
      { x: 2210, y: Y - 240, length: 148, speed: 1.35, maxAngle: 0.92, phase: 0.4 },
      // Friendly slow surprise hammer behind fake finish
      { x: 4165, y: Y - 240, length: 148, speed: 1.55, maxAngle: 0.95, phase: 0.2, color: '#f97316' },
    ],
    bumpers: [
      { x: 1965, y: Y - 190, r: 26, power: 500 },
    ],
    ballSpawners: [
      { x: 3470, y: Y - 45, vx: -175, r: 26, kind: 'cart', interval: 4.5, initialDelay: 0.8 },
    ],
    checkpoints: [
      { x: 1595, y: Y },
      { x: 2915, y: Y },
      { x: 3910, y: Y },
    ],
    fakeFinish: { x: 4000, y: Y },
    coins: [
      ...coinRow(280, Y - 50, 4, 42),
      ...coinArc(515, 645, Y - 65, 76, 4),
      { x: 760, y: Y - 56, big: true, juice: true },
      ...coinRow(1180, Y - 48, 5, 50),
      ...coinRow(1735, Y - 245, 3, 40),
      { x: 2220, y: Y - 56, big: true, juice: true },
      ...coinArc(2115, 2305, Y - 120, 40, 3),
      ...coinRow(3210, Y - 92, 4, 52, true),
      ...coinRow(4050, Y - 85, 3, 45),
    ],
    botTombstones: [
      { x: 925, y: Y, text: 'Arre bhai, cone se haar gaya!' },
      { x: 4015, y: Y, text: 'Fake finish pe bharosa tha...' },
    ],
    signs: [
      { x: 240, y: Y, text: 'SAFE-ISH' },
      { x: 440, y: Y, text: 'JUMP →' },
      { x: 1155, y: Y, text: 'PHISLO! (SOAP)' },
      { x: 1805, y: Y, text: 'UCHHLO!' },
      { x: 2110, y: Y, text: 'BONK ZONE' },
      { x: 2695, y: Y - 4, text: 'CHILL RIDE' },
      { x: 3125, y: Y, text: 'FREE CARTS' },
    ],
    props: [
      { x: 345, y: Y - 34, kind: 'crate' },
      { x: 382, y: Y - 34, kind: 'tire' },
      { x: 865, y: Y - 38, kind: 'barrel' },
      { x: 1410, y: Y - 36, kind: 'tire' },
      { x: 2075, y: Y - 34, kind: 'crate' },
      { x: 2335, y: Y - 38, kind: 'barrel' },
      { x: 3320, y: Y - 34, kind: 'crate' },
      { x: 4090, y: Y - 36, kind: 'tire' },
    ],
    seesaws: [
      { x: 1315, y: Y - 118, w: 195, h: 18 },
    ],
  };
}

// ==================== LEVEL 2: HAMMER ALLEY (TUNED EASY & FAIR) ====================
function level2() {
  const Y = 470;
  return {
    ...LEVEL_META[1],
    spawn: { x: 100, y: Y - 70 },
    finishX: 4680,
    finishY: Y - 30,
    killY: 920,
    platforms: [
      { x: -120, y: Y, w: 500, h: 320, type: 'solid' },
      // Hammer gauntlet #1 (wide, calm, no sneaky peels right under hammers!)
      { x: 465, y: Y, w: 775, h: 320, type: 'solid' },
      // Trampoline smoothly up to next ledge (unfair NOPE wall moved out of the arc!)
      { x: 1320, y: Y, w: 340, h: 320, type: 'solid' },
      { x: 1565, y: Y - 340, w: 52, h: 110, type: 'wall', label: 'NOPE' },
      { x: 1715, y: Y - 90, w: 335, h: 410, type: 'solid' },
      // Wide forgiving crumble bridge with small 75-85px gaps
      { x: 2125, y: Y - 85, w: 165, h: 28, type: 'crumble' },
      { x: 2365, y: Y - 70, w: 165, h: 28, type: 'crumble' },
      { x: 2605, y: Y - 55, w: 150, h: 28, type: 'crumble' },
      // Checkpoint & chill rolling boulder plaza
      { x: 2820, y: Y - 30, w: 630, h: 360, type: 'solid' },
      // Slower forgiving vertical elevator
      { x: 3525, y: Y - 65, w: 165, h: 30, type: 'moving', moveX: 0, moveY: 55, speed: 1.15 },
      // Final twin hammer run (slowed & spaced!) + fake finish
      { x: 3765, y: Y - 30, w: 1185, h: 360, type: 'solid' },
    ],
    hammers: [
      { x: 650, y: Y - 240, length: 148, speed: 1.35, maxAngle: 0.92, phase: 0 },
      { x: 955, y: Y - 240, length: 148, speed: 1.5, maxAngle: 0.92, phase: 1.8 },
      { x: 3945, y: Y - 265, length: 145, speed: 1.55, maxAngle: 0.9, phase: 0.3 },
      { x: 4175, y: Y - 265, length: 145, speed: 1.65, maxAngle: 0.9, phase: 2.0, color: '#f97316' },
      { x: 4530, y: Y - 265, length: 145, speed: 1.75, maxAngle: 0.92, phase: 0.6, color: '#ef4444' },
    ],
    cones: [
      { x: 1135, y: Y, patrol: 40 },
      { x: 3200, y: Y - 30, patrol: 45 },
    ],
    powerups: [
      { x: 525, y: Y - 52, kind: 'armor' },  // bubble before hammer #1!
      { x: 1850, y: Y - 145, kind: 'armor' },
      { x: 2905, y: Y - 85, kind: 'squeaky' },
      { x: 3825, y: Y - 85, kind: 'armor' }, // bubble before final hammers!
    ],
    trampolines: [
      { x: 1385, y: Y - 22, power: 860 },
    ],
    bumpers: [
      { x: 1555, y: Y - 225, r: 26, power: 480 },
    ],
    bananas: [
      { x: 1860, y: Y - 90 },
      { x: 4395, y: Y - 30 },
    ],
    ballSpawners: [
      { x: 3390, y: Y - 75, vx: -185, r: 27, kind: 'boulder', interval: 4.2, initialDelay: 0.9 },
    ],
    checkpoints: [
      { x: 1765, y: Y - 90 },
      { x: 2865, y: Y - 30 },
      { x: 3805, y: Y - 30 },
    ],
    fakeFinish: { x: 4320, y: Y - 30 },
    coins: [
      ...coinArc(350, 490, Y - 50, 72, 4),
      ...coinRow(560, Y - 120, 4, 120),
      { x: 790, y: Y - 56, big: true, juice: true },
      ...coinRow(1400, Y - 235, 3, 46, true),
      ...coinRow(2165, Y - 145, 2, 50),
      ...coinRow(2405, Y - 130, 2, 50),
      ...coinRow(2575, Y - 145, 2, 50, true),
      ...coinRow(2960, Y - 115, 5, 56),
      { x: 3090, y: Y - 86, big: true, juice: true },
      ...coinRow(3845, Y - 150, 4, 62, true),
    ],
    botTombstones: [
      { x: 640, y: Y, text: 'Thought he was him' },
      { x: 3120, y: Y - 30, text: 'Skill issue (huge)' },
    ],
    signs: [
      { x: 495, y: Y, text: 'HARD HATS' },
      { x: 1325, y: Y, text: 'DONT JUMP' },
      { x: 2020, y: Y - 110, text: '99% STURDY' },
      { x: 2875, y: Y - 30, text: 'BOULDERS!' },
    ],
    props: [
      { x: 165, y: Y - 34, kind: 'crate' },
      { x: 710, y: Y - 38, kind: 'barrel' },
      { x: 1030, y: Y - 36, kind: 'tire' },
      { x: 2990, y: Y - 64, kind: 'crate' },
      { x: 3035, y: Y - 68, kind: 'barrel' },
      { x: 4215, y: Y - 66, kind: 'tire' },
    ],
    seesaws: [
      { x: 840, y: Y - 108, w: 215, h: 18 },
    ],
  };
}

// ==================== LEVEL 3: SLIP & YEET PLAZA ====================
function level3() {
  const Y = 460;
  return {
    ...LEVEL_META[2],
    spawn: { x: 100, y: Y - 70 },
    finishX: 4820,
    finishY: Y - 40,
    killY: 920,
    platforms: [
      { x: -120, y: Y, w: 380, h: 320, type: 'solid' },
      // Giant ice/soap stretch with bananas!
      { x: 260, y: Y, w: 740, h: 320, type: 'ice', surface: 'soap' },
      // Lag spike bridge
      { x: 1120, y: Y - 15, w: 155, h: 30, type: 'lag', moveX: 95, speed: 2.1 },
      { x: 1470, y: Y, w: 420, h: 320, type: 'ice' },
      // Bumper island
      { x: 2000, y: Y - 20, w: 360, h: 340, type: 'solid' },
      // Upper ice express lane
      { x: 2470, y: Y - 105, w: 620, h: 420, type: 'ice' },
      // Crumble step down
      { x: 3200, y: Y - 80, w: 115, h: 28, type: 'crumble' },
      { x: 3420, y: Y - 50, w: 115, h: 28, type: 'crumble' },
      // Slippery soap hammer + shopping cart chaos
      { x: 3640, y: Y - 40, w: 660, h: 360, type: 'ice', surface: 'soap' },
      // Fake finish + Real finish
      { x: 4300, y: Y - 40, w: 820, h: 360, type: 'solid' },
    ],
    bananas: [
      { x: 440, y: Y },
      { x: 760, y: Y },
      { x: 1525, y: Y },
      { x: 2660, y: Y - 105 },
      { x: 2890, y: Y - 105 },
      { x: 3820, y: Y - 40 },
      { x: 4745, y: Y - 40 },
    ],
    cones: [
      { x: 2150, y: Y - 20, patrol: 50 },
    ],
    powerups: [
      { x: 1680, y: Y - 65, kind: 'squeaky' },
      { x: 3730, y: Y - 95, kind: 'armor' },
    ],
    hammers: [
      { x: 600, y: Y - 220, length: 165, speed: 2.3, maxAngle: 1.15, phase: 0.7, color: '#0284c7' },
      { x: 2770, y: Y - 320, length: 165, speed: 2.6, maxAngle: 1.2, phase: 0.2, color: '#ef4444' },
      { x: 4000, y: Y - 255, length: 165, speed: 2.95, maxAngle: 1.2, phase: 1.5, color: '#0284c7' },
      { x: 4645, y: Y - 255, length: 165, speed: 3.1, maxAngle: 1.2, phase: 0.4, color: '#f43f5e' },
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
      { x: 4240, y: Y - 85, vx: -305, r: 28, kind: 'cart', interval: 2.6, initialDelay: 0.8 },
    ],
    checkpoints: [
      { x: 1505, y: Y },
      { x: 2515, y: Y - 105 },
      { x: 3675, y: Y - 40 },
    ],
    fakeFinish: { x: 4460, y: Y - 40 },
    coins: [
      ...coinRow(360, Y - 50, 6, 85),
      { x: 540, y: Y - 56, big: true, juice: true },
      ...coinArc(1000, 1180, Y - 55, 85, 4),
      ...coinRow(1560, Y - 55, 4, 52),
      ...coinRow(2580, Y - 160, 6, 68, true),
      { x: 2740, y: Y - 161, big: true, juice: true },
      ...coinRow(3760, Y - 125, 6, 68, true),
    ],
    botTombstones: [
      { x: 740, y: Y, text: 'He is cooked.' },
      { x: 4490, y: Y - 40, text: 'Clip that!' },
    ],
    signs: [
      { x: 290, y: Y, text: 'WHOA!' },
      { x: 1590, y: Y, text: 'NO BRAKES' },
      { x: 2580, y: Y - 105, text: 'WHEEEE' },
      { x: 3688, y: Y - 40, text: 'FINAL SLIP' },
    ],
    props: [
      { x: 510, y: Y - 36, kind: 'tire' },
      { x: 860, y: Y - 34, kind: 'crate' },
      { x: 1620, y: Y - 38, kind: 'barrel' },
      { x: 2740, y: Y - 141, kind: 'tire' },
      { x: 3920, y: Y - 74, kind: 'crate' },
      { x: 4580, y: Y - 76, kind: 'tire' },
    ],
    seesaws: [
      { x: 2800, y: Y - 195, w: 220, h: 18 },
    ],
  };
}

// ==================== LEVEL 4: SPRINGTIME DISASTER ====================
function level4() {
  const Y = 480;
  return {
    ...LEVEL_META[3],
    spawn: { x: 100, y: Y - 70 },
    finishX: 4920,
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
      { x: 3740, y: Y - 100, w: 140, h: 30, type: 'lag', moveX: 110, speed: 2.2 },
      // High jump sprint to fake & real finish
      { x: 4080, y: Y - 60, w: 320, h: 380, type: 'ice' },
      { x: 4400, y: Y - 60, w: 820, h: 380, type: 'solid' },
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
    cones: [
      { x: 1580, y: Y - 20, patrol: 45 },
      { x: 3330, y: Y - 70, patrol: 55 },
    ],
    powerups: [
      { x: 1160, y: Y - 75, kind: 'armor' },
      { x: 2200, y: Y - 135, kind: 'squeaky' },
    ],
    hammers: [
      { x: 1680, y: Y - 260, length: 165, speed: 2.75, maxAngle: 1.15, phase: 0.3, color: '#f43f5e' },
      { x: 3420, y: Y - 295, length: 168, speed: 2.85, maxAngle: 1.2, phase: 1.1, color: '#ef4444' },
      { x: 4230, y: Y - 275, length: 165, speed: 3.1, maxAngle: 1.2, phase: 0.5, color: '#f97316' },
      { x: 4735, y: Y - 275, length: 165, speed: 3.25, maxAngle: 1.2, phase: 1.0, color: '#ef4444' },
    ],
    bananas: [
      { x: 1280, y: Y - 20 },
      { x: 2150, y: Y - 80 },
      { x: 4160, y: Y - 60 },
      { x: 4845, y: Y - 60 },
    ],
    ballSpawners: [
      { x: 3585, y: Y - 115, vx: -310, r: 30, kind: 'wrecking', interval: 2.25, initialDelay: 0.3 },
    ],
    checkpoints: [
      { x: 1495, y: Y - 20 },
      { x: 3205, y: Y - 70 },
    ],
    fakeFinish: { x: 4555, y: Y - 60 },
    coins: [
      ...coinArc(200, 440, Y - 180, 95, 4),
      ...coinArc(480, 740, Y - 250, 95, 4, true),
      { x: 785, y: Y - 206, big: true, juice: true },
      ...coinRow(1570, Y - 265, 5, 64, true),
      ...coinRow(2515, Y - 140, 2, 48),
      ...coinRow(2735, Y - 120, 2, 48),
      ...coinRow(2955, Y - 140, 2, 48),
      { x: 3340, y: Y - 126, big: true, juice: true },
      ...coinRow(4130, Y - 125, 4, 58, true),
    ],
    botTombstones: [
      { x: 1265, y: Y - 20, text: 'Bonked the ceiling' },
      { x: 4590, y: Y - 60, text: 'Emotional damage' },
    ],
    signs: [
      { x: 120, y: Y, text: 'BOING x3' },
      { x: 1065, y: Y - 20, text: 'HEADS UP' },
      { x: 1525, y: Y - 20, text: 'PINBALL!' },
      { x: 3240, y: Y - 70, text: 'WRECKING' },
    ],
    props: [
      { x: 1690, y: Y - 54, kind: 'crate' },
      { x: 1732, y: Y - 56, kind: 'tire' },
      { x: 3255, y: Y - 108, kind: 'barrel' },
      { x: 4220, y: Y - 96, kind: 'tire' },
      { x: 4680, y: Y - 94, kind: 'crate' },
    ],
    seesaws: [
      { x: 2200, y: Y - 205, w: 190, h: 18 },
    ],
  };
}

// ==================== LEVEL 5: MAYOR'S GRAND CATASTROPHE ====================
function level5() {
  const Y = 470;
  return {
    ...LEVEL_META[4],
    spawn: { x: 95, y: Y - 70 },
    finishX: 5540,
    finishY: Y - 70,
    killY: 940,
    platforms: [
      { x: -120, y: Y, w: 340, h: 320, type: 'solid' },
      // Hammer + Soap opener!
      { x: 320, y: Y, w: 660, h: 320, type: 'ice', surface: 'soap' },
      // Moving elevator gap
      { x: 1090, y: Y - 30, w: 135, h: 30, type: 'moving', moveX: 0, moveY: 90, speed: 2.2 },
      // Bumper & Trampoline circus
      { x: 1350, y: Y - 70, w: 460, h: 390, type: 'solid' },
      { x: 1680, y: Y - 320, w: 56, h: 150, type: 'wall', label: 'OOPS' },
      // Triple crumble sprint
      { x: 1930, y: Y - 65, w: 110, h: 28, type: 'crumble' },
      { x: 2145, y: Y - 85, w: 110, h: 28, type: 'crumble' },
      { x: 2360, y: Y - 65, w: 110, h: 28, type: 'crumble' },
      // Wrecking Ball + Rogue Cart Boulevard
      { x: 2580, y: Y - 30, w: 720, h: 350, type: 'solid' },
      // Dual lag/moving platforms
      { x: 3410, y: Y - 50, w: 135, h: 30, type: 'lag', moveX: 90, speed: 2.35 },
      { x: 3740, y: Y - 95, w: 130, h: 30, type: 'moving', moveX: 0, moveY: 80, speed: 2.2, phase: 1.4 },
      // Final Grand Catastrophe Runway
      { x: 4000, y: Y - 70, w: 1040, h: 390, type: 'ice' },
      // Victory Plaza with Fake Finish!
      { x: 5040, y: Y - 70, w: 820, h: 390, type: 'solid' },
    ],
    hammers: [
      { x: 540, y: Y - 220, length: 168, speed: 2.6, maxAngle: 1.2, phase: 0, color: '#ef4444' },
      { x: 800, y: Y - 220, length: 168, speed: 2.9, maxAngle: 1.2, phase: 1.6, color: '#facc15' },
      { x: 2920, y: Y - 250, length: 168, speed: 2.8, maxAngle: 1.18, phase: 0.5, color: '#ec4899' },
      { x: 4280, y: Y - 290, length: 170, speed: 3.1, maxAngle: 1.22, phase: 0, color: '#ef4444' },
      { x: 4580, y: Y - 290, length: 170, speed: 3.25, maxAngle: 1.22, phase: 1.9, color: '#f97316' },
      { x: 4860, y: Y - 290, length: 170, speed: 3.4, maxAngle: 1.22, phase: 0.9, color: '#8b5cf6' },
      { x: 5360, y: Y - 290, length: 170, speed: 3.5, maxAngle: 1.22, phase: 0.2, color: '#ef4444' },
    ],
    bananas: [
      { x: 430, y: Y },
      { x: 675, y: Y },
      { x: 1520, y: Y - 70 },
      { x: 2770, y: Y - 30 },
      { x: 4160, y: Y - 70 },
      { x: 4440, y: Y - 70 },
      { x: 4720, y: Y - 70 },
      { x: 5465, y: Y - 70 },
    ],
    cones: [
      { x: 1620, y: Y - 70, patrol: 45 },
      { x: 3060, y: Y - 30, patrol: 60 },
      { x: 4650, y: Y - 70, patrol: 50 },
    ],
    powerups: [
      { x: 1460, y: Y - 125, kind: 'armor' },
      { x: 2680, y: Y - 85, kind: 'squeaky' },
      { x: 4100, y: Y - 125, kind: 'armor' },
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
      { x: 3250, y: Y - 75, vx: -330, r: 30, kind: 'cart', interval: 2.3, initialDelay: 0.3 },
      { x: 4980, y: Y - 115, vx: -345, r: 28, kind: 'wrecking', interval: 2.4, initialDelay: 0.9 },
    ],
    checkpoints: [
      { x: 1380, y: Y - 70 },
      { x: 2625, y: Y - 30 },
      { x: 4045, y: Y - 70 },
    ],
    fakeFinish: { x: 5185, y: Y - 70 },
    coins: [
      ...coinRow(370, Y - 55, 5, 110),
      { x: 560, y: Y - 56, big: true, juice: true },
      ...coinRow(1470, Y - 275, 4, 55, true),
      ...coinRow(1955, Y - 125, 2, 46),
      ...coinRow(2170, Y - 145, 2, 46),
      ...coinRow(2385, Y - 125, 2, 46),
      ...coinRow(2720, Y - 110, 6, 72, true),
      { x: 2940, y: Y - 86, big: true, juice: true },
      ...coinRow(4140, Y - 140, 8, 95, true),
    ],
    botTombstones: [
      { x: 3040, y: Y - 30, text: 'Mayor blamed the wind' },
      { x: 5215, y: Y - 70, text: 'So close yet so cooked' },
    ],
    signs: [
      { x: 140, y: Y, text: 'GOOD LUCK' },
      { x: 2650, y: Y - 30, text: 'OH DEAR' },
      { x: 4070, y: Y - 70, text: 'CHAOS!' },
      { x: 5055, y: Y - 70, text: 'LEGEND?' },
    ],
    props: [
      { x: 480, y: Y - 36, kind: 'tire' },
      { x: 710, y: Y - 34, kind: 'crate' },
      { x: 2695, y: Y - 68, kind: 'barrel' },
      { x: 2990, y: Y - 64, kind: 'crate' },
      { x: 4380, y: Y - 106, kind: 'tire' },
      { x: 4790, y: Y - 108, kind: 'barrel' },
      { x: 5290, y: Y - 104, kind: 'crate' },
    ],
    seesaws: [
      { x: 4460, y: Y - 165, w: 225, h: 18 },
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
    coins: [
      ...coinRow(260, Y - 55, 4, 48),
      { x: 470, y: Y - 56, big: true, juice: true },
    ],
    powerups: [{ x: 525, y: Y - 52, kind: 'armor' }],
    signs: [{ x: 210, y: Y, text: 'RUN!' }],
  });
}

export function appendEndlessChunk(level, easyMode = false) {
  const x = level.endlessCursorX;
  const Y = level.endlessBaseY;
  const diff = Math.min(1, level.endlessChunkCount / 16);
  const kind = Math.floor(Math.random() * 7);
  const gap = 105 + Math.floor(Math.random() * 48);
  const startX = x + gap;
  const prevHammers = level.hammers.length;
  const prevCones = level.cones.length;
  const prevSpawners = level.ballSpawners.length;
  const prevBananas = level.bananas.length;

  let width = 500;
  const pushPlatform = (p) => level.platforms.push({
    id: `ep_${Math.random().toString(36).slice(2, 8)}`,
    vx: 0, vy: 0,
    ...p,
    baseX: p.x, baseY: p.y,
    crumbleTimer: 0, crumbled: false, respawnTimer: 0, phase: Math.random() * 6,
    lagTimer: 0, lagOffset: 0, lagGhostX: p.x,
  });
  let chunkJuiceAdded = false;
  const pushCoin = (cx, cy, big = false) => {
    const isJuice = big && !chunkJuiceAdded && (level.endlessChunkCount % 2 === 0);
    if (isJuice) chunkJuiceAdded = true;
    level.coins.push({
      id: `ec_${Math.random().toString(36).slice(2, 8)}`,
      x: cx, y: cy, collected: false, bobPhase: cx * 0.02, big, juice: isJuice,
    });
  };

  if (Math.random() < 0.28) {
    level.powerups.push({
      id: `epw_${Math.random().toString(36).slice(2, 8)}`,
      x: startX + 120,
      y: Y - 58,
      kind: Math.random() < 0.5 ? 'armor' : 'squeaky',
      collected: false,
      bobPhase: Math.random() * 6,
    });
  }

  if (kind === 0) {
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
    width = 580;
    pushPlatform({ x: startX, y: Y, w: width, h: 340, type: 'ice', surface: Math.random() < 0.5 ? 'soap' : 'ice' });
    const bananaCount = 1 + Math.floor(Math.random() * 2 + diff);
    for (let i = 0; i < bananaCount; i++) {
      level.bananas.push({
        id: `eb_${Math.random().toString(36).slice(2, 8)}`,
        x: startX + 130 + i * (width - 240) / Math.max(1, bananaCount),
        y: Y, cooldown: 0, flying: false, fx: 0, fy: 0, fvx: 0, fvy: 0, frot: 0,
      });
    }
    if (Math.random() < 0.65) {
      level.ballSpawners.push({
        id: `esp_${Math.random().toString(36).slice(2, 8)}`,
        x: startX + width - 50, y: Y - 45, vx: -(230 + diff * 120),
        r: 28, kind: Math.random() < 0.5 ? 'cart' : 'beach',
        interval: Math.max(1.9, 3.0 - diff * 1.1), timer: 0.4, maxAge: 6,
      });
    }
    for (let i = 0; i < 5; i++) pushCoin(startX + 90 + i * 90, Y - 52, i === 4);
  } else if (kind === 2) {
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
    const tiles = 3 + (diff > 0.5 ? 1 : 0);
    for (let i = 0; i < tiles; i++) {
      const tx = startX + i * 210;
      const ty = Y - (i % 2 === 1 ? 25 : 0);
      pushPlatform({ x: tx, y: ty, w: 118, h: 28, type: 'crumble' });
      pushCoin(tx + 59, ty - 58, i === tiles - 1);
    }
    width = tiles * 210 - 90;
  } else if (kind === 4) {
    pushPlatform({
      x: startX + 30, y: Y - 15, w: 150, h: 30, type: Math.random() < 0.5 ? 'lag' : 'moving',
      moveX: 90 + Math.random() * 40, moveY: 0, speed: 1.8 + diff * 0.8,
    });
    const landX = startX + 310;
    const landW = 360;
    pushPlatform({ x: landX, y: Y, w: landW, h: 340, type: 'solid' });
    level.ballSpawners.push({
      id: `esp_${Math.random().toString(36).slice(2, 8)}`,
      x: landX + landW - 40, y: Y - 45, vx: -(250 + diff * 110),
      r: 29, kind: diff > 0.45 ? 'wrecking' : 'cart',
      interval: Math.max(1.9, 2.9 - diff * 0.9), timer: 0.25, maxAge: 5.5,
    });
    pushCoin(startX + 120, Y - 95);
    pushCoin(landX + 120, Y - 70);
    pushCoin(landX + 220, Y - 70, true);
    width = 670;
  } else if (kind === 5) {
    // Angry traffic cone ambush!
    width = 520;
    pushPlatform({ x: startX, y: Y, w: width, h: 340, type: 'solid' });
    level.cones.push({
      id: `ecn_${Math.random().toString(36).slice(2, 8)}`,
      baseX: startX + 260, x: startX + 260, y: Y, vx: 0, dir: -1, patrol: 80,
      state: 'idle', stateTimer: 0, hitCooldown: 0,
    });
    level.cones.push({
      id: `ecn_${Math.random().toString(36).slice(2, 8)}`,
      baseX: startX + 410, x: startX + 410, y: Y, vx: 0, dir: -1, patrol: 60,
      state: 'idle', stateTimer: 0, hitCooldown: 0,
    });
    for (let i = 0; i < 4; i++) pushCoin(startX + 120 + i * 95, Y - 55, i === 3);
  } else {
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

  if (kind === 0 || kind === 1 || kind === 5 || kind === 6) {
    if (Math.random() < 0.7) {
      const pKind = Math.random() < 0.38 ? 'tire' : (Math.random() < 0.5 ? 'barrel' : 'crate');
      const pw = pKind === 'tire' ? 36 : (pKind === 'barrel' ? 30 : 34);
      const ph = pKind === 'tire' ? 36 : (pKind === 'barrel' ? 38 : 34);
      level.props.push({
        id: `epr_${Math.random().toString(36).slice(2, 8)}`,
        kind: pKind, w: pw, h: ph,
        x: startX + 160 + Math.random() * Math.max(80, width - 300),
        y: Y - ph,
        vx: 0, vy: 0, ang: 0, angVel: 0,
        bounce: pKind === 'tire' ? 0.72 : (pKind === 'barrel' ? 0.48 : 0.34),
        mass: pKind === 'tire' ? 0.85 : (pKind === 'barrel' ? 1.1 : 1.0),
        hitCooldown: 0, grounded: false, smashClouted: false,
      });
    }
  }

  if (easyMode && (level.endlessChunkCount % 2 === 1)) {
    level.hammers.length = prevHammers;
    level.cones.length = prevCones;
    level.ballSpawners.length = prevSpawners;
    level.bananas.length = prevBananas;
  }

  const cutoff = level.endlessCursorX - 2800;
  if (level.platforms.length > 26) {
    level.platforms = level.platforms.filter((p) => p.x + p.w > cutoff);
    level.hammers = level.hammers.filter((h) => h.x > cutoff);
    level.bananas = level.bananas.filter((b) => b.x > cutoff);
    level.cones = level.cones.filter((cn) => cn.x > cutoff);
    level.powerups = level.powerups.filter((pw) => !pw.collected && pw.x > cutoff);
    level.trampolines = level.trampolines.filter((t) => t.x + t.w > cutoff);
    level.bumpers = level.bumpers.filter((bm) => bm.x > cutoff);
    level.ballSpawners = level.ballSpawners.filter((sp) => sp.x > cutoff);
    level.coins = level.coins.filter((c) => !c.collected && c.x > cutoff);
    level.puddles = level.puddles.filter((pd) => pd.x > cutoff);
    level.props = level.props.filter((pr) => pr.x > cutoff && pr.y < level.killY + 220);
  }
}

export function getEndlessTier(meters) {
  if (meters < 120) return 'MILD OOPS';
  if (meters < 260) return 'HAZARD ZONE';
  if (meters < 450) return 'TOTAL MAYHEM';
  if (meters < 700) return 'BAD ENGINEERING';
  return 'DIMENSION RIFT';
}
