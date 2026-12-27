const STORAGE_KEY = 'flip_flop_city_save_v1';

const VALID_QUALITIES = new Set(['low', 'medium', 'high']);

export function detectDefaultQuality() {
  try {
    const cores = navigator.hardwareConcurrency || 4;
    const isCoarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const narrow = window.innerWidth < 768;
    const mem = navigator.deviceMemory || 4;
    if (cores <= 2 || mem <= 2) return 'low';
    if (isCoarse || narrow || cores <= 4) return 'medium';
    return 'high';
  } catch {
    return 'medium';
  }
}

const DEFAULT_SAVE = {
  coins: 0,
  ownedOutfits: ['classic'],
  equippedOutfit: 'classic',
  clearedLevels: [],
  bestTimes: {},       // { [levelId]: seconds }
  levelStars: {},      // { [levelId]: 1..5 }
  ghosts: {},          // { [levelId]: [{t, x, y, f}] }
  tombstones: {},      // { [levelId]: [{x, y, text}] }
  endlessBest: 0,      // meters
  totalBonks: 0,
  totalSlips: 0,
  totalFalls: 0,
  totalClout: 0,
  cursedEnabled: true,
  sfxMuted: false,
  musicMuted: false,
  introSeen: false,
  quality: null,       // null => auto-detect on first load
};

export function loadSave() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const autoQ = detectDefaultQuality();
    if (!raw) return { ...structuredClone(DEFAULT_SAVE), quality: autoQ };
    const parsed = JSON.parse(raw);
    // Migrate legacy 'perf' => 'low'
    let q = parsed.quality;
    if (q === 'perf') q = 'low';
    if (!VALID_QUALITIES.has(q)) q = autoQ;
    return {
      ...structuredClone(DEFAULT_SAVE),
      ...parsed,
      quality: q,
      ownedOutfits: Array.isArray(parsed.ownedOutfits) && parsed.ownedOutfits.length
        ? Array.from(new Set(['classic', ...parsed.ownedOutfits]))
        : ['classic'],
      clearedLevels: Array.isArray(parsed.clearedLevels) ? parsed.clearedLevels : [],
      bestTimes: parsed.bestTimes && typeof parsed.bestTimes === 'object' ? parsed.bestTimes : {},
      levelStars: parsed.levelStars && typeof parsed.levelStars === 'object' ? parsed.levelStars : {},
      ghosts: parsed.ghosts && typeof parsed.ghosts === 'object' ? parsed.ghosts : {},
      tombstones: parsed.tombstones && typeof parsed.tombstones === 'object' ? parsed.tombstones : {},
      cursedEnabled: parsed.cursedEnabled !== undefined ? Boolean(parsed.cursedEnabled) : true,
    };
  } catch {
    return { ...structuredClone(DEFAULT_SAVE), quality: detectDefaultQuality() };
  }
}

export function persistSave(save) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore quota / private browsing errors
  }
}

export function exportSavePayload(save) {
  return JSON.stringify({
    app: 'flip-flop-city',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: save,
  }, null, 2);
}

export function sanitizeImportedSave(rawJson) {
  const outer = JSON.parse(rawJson);
  const src = (outer && typeof outer === 'object' && outer.data && typeof outer.data === 'object')
    ? outer.data
    : outer;
  if (!src || typeof src !== 'object' || Array.isArray(src)) {
    throw new Error('Invalid save format');
  }
  const hasKnownKey = 'coins' in src || 'ownedOutfits' in src || 'clearedLevels' in src || 'bestTimes' in src || 'endlessBest' in src;
  if (!hasKnownKey) throw new Error('Not a Flip Flop City save file');

  const autoQ = detectDefaultQuality();
  const q = src.quality === 'perf' ? 'low' : (VALID_QUALITIES.has(src.quality) ? src.quality : autoQ);
  const cleanNum = (v) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.floor(Number(v)) : 0);

  const cleanOwned = Array.isArray(src.ownedOutfits) && src.ownedOutfits.length
    ? Array.from(new Set(['classic', ...src.ownedOutfits.filter((id) => typeof id === 'string')]))
    : ['classic'];
  const cleanEquipped = typeof src.equippedOutfit === 'string' && cleanOwned.includes(src.equippedOutfit)
    ? src.equippedOutfit
    : 'classic';

  return {
    ...structuredClone(DEFAULT_SAVE),
    coins: cleanNum(src.coins),
    ownedOutfits: cleanOwned,
    equippedOutfit: cleanEquipped,
    clearedLevels: Array.isArray(src.clearedLevels)
      ? Array.from(new Set(src.clearedLevels.filter((n) => Number.isInteger(n) && n >= 0)))
      : [],
    bestTimes: src.bestTimes && typeof src.bestTimes === 'object' && !Array.isArray(src.bestTimes) ? src.bestTimes : {},
    levelStars: src.levelStars && typeof src.levelStars === 'object' && !Array.isArray(src.levelStars) ? src.levelStars : {},
    ghosts: src.ghosts && typeof src.ghosts === 'object' && !Array.isArray(src.ghosts) ? src.ghosts : {},
    tombstones: src.tombstones && typeof src.tombstones === 'object' && !Array.isArray(src.tombstones) ? src.tombstones : {},
    endlessBest: cleanNum(src.endlessBest),
    totalBonks: cleanNum(src.totalBonks),
    totalSlips: cleanNum(src.totalSlips),
    totalFalls: cleanNum(src.totalFalls),
    totalClout: cleanNum(src.totalClout),
    cursedEnabled: src.cursedEnabled !== undefined ? Boolean(src.cursedEnabled) : true,
    sfxMuted: Boolean(src.sfxMuted),
    musicMuted: Boolean(src.musicMuted),
    introSeen: Boolean(src.introSeen),
    quality: q,
  };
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

export function computeStarRating(won, hp, falls, bonks, seconds, level) {
  if (!won) return 1;
  let stars = 5;
  if (falls >= 1) stars -= 1;
  if (bonks >= 4) stars -= 1;
  if (level?.medals && seconds > level.medals.silver) stars -= 1;
  if (hp <= 24) stars = Math.min(5, stars); // 1px hero bonus vibe preserved
  return Math.max(1, Math.min(5, stars));
}

export function formatTime(seconds) {
  const safe = Math.max(0, Number(seconds) || 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const cs = Math.floor((safe - Math.floor(safe)) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export const CURSED_MODIFIERS = [
  { id: 'soap', name: 'Floor Is Soap', emoji: '🧼', desc: 'Every platform is dangerously slippery. Brakes removed!' },
  { id: 'lowgrav', name: 'Tiny Gravity', emoji: '🪶', desc: 'Moon physics enabled. Jumps are huge and falls are dramatic.' },
  { id: 'hammers', name: '2× Hammers', emoji: '🔨', desc: 'Overclocked hammers swinging at questionable speeds.' },
  { id: 'banana_coins', name: 'Coins Are Bananas', emoji: '🍌', desc: 'Every coin looks like a banana peel. Trust nobody.' },
];

export function getDailyCursedModifier(dateObj = new Date()) {
  const dayKey = dateObj.getFullYear() * 10000 + (dateObj.getMonth() + 1) * 100 + dateObj.getDate();
  return CURSED_MODIFIERS[Math.abs(dayKey) % CURSED_MODIFIERS.length];
}
