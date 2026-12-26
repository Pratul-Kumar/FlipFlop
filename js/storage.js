const STORAGE_KEY = 'flip_flop_city_save_v1';

const DEFAULT_SAVE = {
  coins: 0,
  ownedOutfits: ['classic'],
  equippedOutfit: 'classic',
  clearedLevels: [],
  bestTimes: {},       // { [levelId]: seconds }
  ghosts: {},          // { [levelId]: [{t, x, y, f}] }
  tombstones: {},      // { [levelId]: [{x, y, text}] }
  endlessBest: 0,      // meters
  totalBonks: 0,
  totalSlips: 0,
  totalClout: 0,
  cursedEnabled: true,
  sfxMuted: false,
  musicMuted: false,
  quality: 'high',
};

export function loadSave() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_SAVE),
      ...parsed,
      ownedOutfits: Array.isArray(parsed.ownedOutfits) && parsed.ownedOutfits.length
        ? Array.from(new Set(['classic', ...parsed.ownedOutfits]))
        : ['classic'],
      clearedLevels: Array.isArray(parsed.clearedLevels) ? parsed.clearedLevels : [],
      bestTimes: parsed.bestTimes && typeof parsed.bestTimes === 'object' ? parsed.bestTimes : {},
      ghosts: parsed.ghosts && typeof parsed.ghosts === 'object' ? parsed.ghosts : {},
      tombstones: parsed.tombstones && typeof parsed.tombstones === 'object' ? parsed.tombstones : {},
      cursedEnabled: parsed.cursedEnabled !== undefined ? Boolean(parsed.cursedEnabled) : true,
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function persistSave(save) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore quota errors (e.g. private browsing)
  }
}

export function addTombstone(save, levelId, x, y, text) {
  if (levelId === 'endless') return;
  if (!save.tombstones[levelId]) save.tombstones[levelId] = [];
  save.tombstones[levelId].push({ x: Math.round(x), y: Math.round(y), text });
  if (save.tombstones[levelId].length > 10) {
    save.tombstones[levelId] = save.tombstones[levelId].slice(-10);
  }
}

export function getMedalForTime(level, seconds) {
  if (!seconds || !level?.medals) return null;
  if (seconds <= level.medals.gold) return 'gold';
  if (seconds <= level.medals.silver) return 'silver';
  if (seconds <= level.medals.bronze) return 'bronze';
  return null;
}

export function formatTime(seconds) {
  const safe = Math.max(0, Number(seconds) || 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const cs = Math.floor((safe - Math.floor(safe)) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

// Daily "Cursed City" Modifiers — rotates once per calendar day
export const CURSED_MODIFIERS = [
  {
    id: 'soap',
    name: 'Floor Is Soap',
    emoji: '🧼',
    desc: 'Every platform is dangerously slippery. Brakes removed!',
  },
  {
    id: 'lowgrav',
    name: 'Tiny Gravity',
    emoji: '🪶',
    desc: 'Moon physics enabled. Jumps are huge and falls are dramatic.',
  },
  {
    id: 'hammers',
    name: '2× Hammers',
    emoji: '🔨',
    desc: 'Overclocked hammers swinging at questionable speeds.',
  },
  {
    id: 'banana_coins',
    name: 'Coins Are Bananas',
    emoji: '🍌',
    desc: 'Every coin looks like a banana peel. Trust nobody.',
  },
];

export function getDailyCursedModifier(dateObj = new Date()) {
  const dayKey = dateObj.getFullYear() * 10000 + (dateObj.getMonth() + 1) * 100 + dateObj.getDate();
  return CURSED_MODIFIERS[Math.abs(dayKey) % CURSED_MODIFIERS.length];
}
