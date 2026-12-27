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
  levelStars: {},      // legacy { [levelId]: 1..5 }
  levelCityStars: {},  // { [levelId]: 0..3 } (Finish / Par Time / 75% Coins or 70+ HP)
  levelBestCoins: {},  // { [levelId]: max coins collected in a cleared run }
  ghosts: {},          // { [levelId]: [{t, x, y, f}] }
  tombstones: {},      // { [levelId]: [{x, y, text}] }
  endlessBest: 0,      // meters
  totalBonks: 0,
  totalSlips: 0,
  totalFalls: 0,
  totalClout: 0,
  totalPropHits: 0,
  dailyQuests: null,   // { date: 'YYYY-MM-DD', quests: [{ id, progress, claimed }] }
  achievements: [],    // unlocked achievement IDs
  cursedEnabled: true,
  sfxMuted: false,
  musicMuted: false,
  hapticsEnabled: true,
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
      levelCityStars: parsed.levelCityStars && typeof parsed.levelCityStars === 'object' ? parsed.levelCityStars : {},
      levelBestCoins: parsed.levelBestCoins && typeof parsed.levelBestCoins === 'object' ? parsed.levelBestCoins : {},
      ghosts: parsed.ghosts && typeof parsed.ghosts === 'object' ? parsed.ghosts : {},
      tombstones: parsed.tombstones && typeof parsed.tombstones === 'object' ? parsed.tombstones : {},
      achievements: Array.isArray(parsed.achievements) ? Array.from(new Set(parsed.achievements.filter((id) => typeof id === 'string'))) : [],
      dailyQuests: parsed.dailyQuests && typeof parsed.dailyQuests === 'object' ? parsed.dailyQuests : null,
      hapticsEnabled: parsed.hapticsEnabled !== undefined ? Boolean(parsed.hapticsEnabled) : true,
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
    version: 2,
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
    levelCityStars: src.levelCityStars && typeof src.levelCityStars === 'object' && !Array.isArray(src.levelCityStars) ? src.levelCityStars : {},
    levelBestCoins: src.levelBestCoins && typeof src.levelBestCoins === 'object' && !Array.isArray(src.levelBestCoins) ? src.levelBestCoins : {},
    ghosts: src.ghosts && typeof src.ghosts === 'object' && !Array.isArray(src.ghosts) ? src.ghosts : {},
    tombstones: src.tombstones && typeof src.tombstones === 'object' && !Array.isArray(src.tombstones) ? src.tombstones : {},
    endlessBest: cleanNum(src.endlessBest),
    totalBonks: cleanNum(src.totalBonks),
    totalSlips: cleanNum(src.totalSlips),
    totalFalls: cleanNum(src.totalFalls),
    totalClout: cleanNum(src.totalClout),
    totalPropHits: cleanNum(src.totalPropHits),
    dailyQuests: src.dailyQuests && typeof src.dailyQuests === 'object' && typeof src.dailyQuests.date === 'string' ? src.dailyQuests : null,
    achievements: Array.isArray(src.achievements) ? Array.from(new Set(src.achievements.filter((id) => typeof id === 'string'))) : [],
    cursedEnabled: src.cursedEnabled !== undefined ? Boolean(src.cursedEnabled) : true,
    sfxMuted: Boolean(src.sfxMuted),
    musicMuted: Boolean(src.musicMuted),
    hapticsEnabled: src.hapticsEnabled !== undefined ? Boolean(src.hapticsEnabled) : true,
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

export function getLocalDateKey(dateObj = new Date()) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Exact 3-star City Run targets:
 *   Star 1: Finish the course
 *   Star 2: Finish under par time (silver medal time)
 *   Star 3: Collect >= 75% of level coins OR finish with >= 70 HP
 */
export function computeCityStars(seconds, hp, coinPct, level) {
  let stars = 1; // Finished!
  const par = level?.medals?.silver || 45;
  if (seconds > 0 && seconds <= par) stars += 1;
  if (coinPct >= 0.75 || hp >= 70) stars += 1;
  return stars;
}

export const DAILY_QUEST_POOL = [
  { id: 'banana_slip_3', title: 'Slip on 3 banana peels', emoji: '🍌', target: 3, reward: 45 },
  { id: 'cursed_coins_50', title: 'Collect 50 coins with Daily Curse ON', emoji: '🧼', target: 50, reward: 75 },
  { id: 'endless_150', title: 'Reach 150m in Endless Chaos', emoji: '🌀', target: 150, reward: 80 },
  { id: 'finish_100hp', title: 'Finish a course with 100 HP', emoji: '💯', target: 1, reward: 90 },
  { id: 'bonks_5', title: 'Trigger 5 bonks or hits', emoji: '🔨', target: 5, reward: 40 },
  { id: 'props_4', title: 'Kick or smash 4 physics props', emoji: '📦', target: 4, reward: 50 },
  { id: 'clear_2', title: 'Clear 2 obstacle courses', emoji: '🏁', target: 2, reward: 70 },
];

export function ensureDailyQuests(save, dateObj = new Date()) {
  const dateKey = getLocalDateKey(dateObj);
  if (
    save.dailyQuests &&
    save.dailyQuests.date === dateKey &&
    Array.isArray(save.dailyQuests.quests) &&
    save.dailyQuests.quests.length === 3
  ) {
    return save.dailyQuests;
  }
  // Deterministic offline shuffle from YYYY-MM-DD seed
  let seed = 0;
  for (let i = 0; i < dateKey.length; i++) {
    seed = (seed * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  const indices = DAILY_QUEST_POOL.map((_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }
  const picked = indices.slice(0, 3).map((idx) => ({
    id: DAILY_QUEST_POOL[idx].id,
    progress: 0,
    claimed: false,
  }));
  save.dailyQuests = { date: dateKey, quests: picked };
  return save.dailyQuests;
}

export function getQuestDef(id) {
  return DAILY_QUEST_POOL.find((q) => q.id === id) || DAILY_QUEST_POOL[0];
}

export const ACHIEVEMENTS = [
  { id: 'first_win', title: 'First Escape', desc: 'Clear any obstacle course', emoji: '🏁', reward: 30 },
  { id: 'prof_failure', title: 'Professional Failure', desc: 'Rack up 10 wipeouts / pit falls', emoji: '💀', reward: 50 },
  { id: 'banana_magnet', title: 'Banana Magnet', desc: 'Slip on 5 peels in a single run', emoji: '🍌', reward: 45 },
  { id: 'no_damage', title: 'No Damage?', desc: 'Finish a course with 100 HP', emoji: '🛡️', reward: 80 },
  { id: 'one_px_hero', title: '1PX Clutch', desc: 'Finish a course with ≤24 HP left', emoji: '🔥', reward: 75 },
  { id: 'clout_chaser', title: 'Clout Chaser', desc: 'Earn 500 total Chaos Clout', emoji: '📈', reward: 60 },
  { id: 'speed_demon', title: 'Speed Demon', desc: 'Earn 3 gold Time Trial medals', emoji: '⚡', reward: 100 },
  { id: 'prop_bully', title: 'Prop Bully', desc: 'Kick or smash 15 physics props', emoji: '📦', reward: 45 },
  { id: 'city_champ', title: 'City Champion', desc: 'Clear all 5 City Run courses', emoji: '👑', reward: 120 },
  { id: 'endless_500', title: 'Chaos Survivor', desc: 'Reach 500m in Endless Chaos', emoji: '🌀', reward: 120 },
  { id: 'star_collector', title: 'Star Collector', desc: 'Earn 10 City Run 3-star badges', emoji: '⭐', reward: 90 },
  { id: 'full_wardrobe', title: 'Full Wardrobe', desc: 'Unlock all 10 paid outfits', emoji: '👗', reward: 150 },
];

