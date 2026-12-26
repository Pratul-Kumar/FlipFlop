const STORAGE_KEY = 'flip_flop_city_save_v1';

const DEFAULT_SAVE = {
  coins: 0,
  ownedOutfits: ['classic'],
  equippedOutfit: 'classic',
  clearedLevels: [],
  bestTimes: {},       // { [levelId]: seconds }
  ghosts: {},          // { [levelId]: [{t, x, y, r, f}] }
  endlessBest: 0,      // meters
  totalBonks: 0,
  totalSlips: 0,
  sfxMuted: false,
  musicMuted: false,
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
