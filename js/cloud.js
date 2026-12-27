// Optional Firebase Cloud Save (Google Sign-In + Firestore sync + Analytics)
// Loads the official Firebase modular SDK dynamically so the game still boots
// instantaneously and error-free offline or if blocked by an adblocker.

const FIREBASE_VERSION = '11.1.0';
const CDN_BASE = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}`;

export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyBUx8uj4idhPzGh2sbZNFDPFBsIKmz-ftg',
  authDomain: 'flipflop-fe996.firebaseapp.com',
  projectId: 'flipflop-fe996',
  storageBucket: 'flipflop-fe996.firebasestorage.app',
  messagingSenderId: '858240252374',
  appId: '1:858240252374:web:82b67dbc070b03e85e4c77',
  measurementId: 'G-LV3M5M6DVG',
};

export const OWNER_EMAIL = 'pratulkumar21@gmail.com';

export function isOwnerUser(user) {
  return Boolean(
    user
    && typeof user.email === 'string'
    && user.email.toLowerCase() === OWNER_EMAIL
    && user.emailVerified === true
  );
}

/**
 * Merge local & cloud saves without losing progress from either device.
 */
export function mergeSaves(local, remote) {
  if (!remote || typeof remote !== 'object') return structuredClone(local);

  const ownedOutfits = Array.from(new Set([
    'classic',
    ...(Array.isArray(local.ownedOutfits) ? local.ownedOutfits : []),
    ...(Array.isArray(remote.ownedOutfits) ? remote.ownedOutfits : []),
  ].filter((id) => typeof id === 'string')));

  const equippedOutfit = ownedOutfits.includes(local.equippedOutfit)
    ? local.equippedOutfit
    : (ownedOutfits.includes(remote.equippedOutfit) ? remote.equippedOutfit : 'classic');

  const clearedLevels = Array.from(new Set([
    ...(Array.isArray(local.clearedLevels) ? local.clearedLevels : []),
    ...(Array.isArray(remote.clearedLevels) ? remote.clearedLevels : []),
  ].filter((n) => Number.isInteger(n) && n >= 0))).sort((a, b) => a - b);

  // Keep fastest best time (and matching ghost replay!) per level
  const bestTimes = { ...(remote.bestTimes || {}) };
  const ghosts = { ...(remote.ghosts || {}) };
  for (const [k, localTime] of Object.entries(local.bestTimes || {})) {
    const rt = Number(bestTimes[k]);
    const lt = Number(localTime);
    if (Number.isFinite(lt) && lt > 0 && (!Number.isFinite(rt) || rt <= 0 || lt <= rt)) {
      bestTimes[k] = lt;
      if (local.ghosts && Array.isArray(local.ghosts[k]) && local.ghosts[k].length) {
        ghosts[k] = local.ghosts[k];
      }
    }
  }

  // Keep highest star rating per level
  const levelStars = { ...(remote.levelStars || {}) };
  for (const [k, ls] of Object.entries(local.levelStars || {})) {
    const rs = Number(levelStars[k]) || 0;
    const ln = Number(ls) || 0;
    if (ln > rs) levelStars[k] = ln;
  }

  // Merge unique tombstones (capped at 10 per level)
  const tombstones = {};
  const tombKeys = new Set([
    ...Object.keys(local.tombstones || {}),
    ...Object.keys(remote.tombstones || {}),
  ]);
  for (const k of tombKeys) {
    const seen = new Set();
    const list = [];
    for (const item of [...(remote.tombstones?.[k] || []), ...(local.tombstones?.[k] || [])]) {
      if (!item || typeof item !== 'object') continue;
      const sig = `${item.x}|${item.y}|${item.text}`;
      if (seen.has(sig)) continue;
      seen.add(sig);
      list.push({ x: Number(item.x) || 0, y: Number(item.y) || 0, text: String(item.text || '') });
    }
    tombstones[k] = list.slice(-10);
  }

  // Merge City Run 3-star progress & best coin counts per level
  const levelCityStars = { ...(remote.levelCityStars || {}) };
  for (const [k, ls] of Object.entries(local.levelCityStars || {})) {
    const rs = Number(levelCityStars[k]) || 0;
    const ln = Number(ls) || 0;
    if (ln > rs) levelCityStars[k] = Math.min(3, ln);
  }
  const levelBestCoins = { ...(remote.levelBestCoins || {}) };
  for (const [k, lc] of Object.entries(local.levelBestCoins || {})) {
    const rc = Number(levelBestCoins[k]) || 0;
    const ln = Number(lc) || 0;
    if (ln > rc) levelBestCoins[k] = ln;
  }

  // Merge achievements (union)
  const achievements = Array.from(new Set([
    ...(Array.isArray(local.achievements) ? local.achievements : []),
    ...(Array.isArray(remote.achievements) ? remote.achievements : []),
  ].filter((id) => typeof id === 'string')));

  // Merge daily quests (if same date, keep max progress & claimed state; else newer date)
  let dailyQuests = local.dailyQuests || remote.dailyQuests || null;
  if (local.dailyQuests && remote.dailyQuests && local.dailyQuests.date && remote.dailyQuests.date) {
    if (local.dailyQuests.date === remote.dailyQuests.date && Array.isArray(local.dailyQuests.quests) && Array.isArray(remote.dailyQuests.quests)) {
      const rMap = new Map(remote.dailyQuests.quests.map((q) => [q.id, q]));
      dailyQuests = {
        date: local.dailyQuests.date,
        quests: local.dailyQuests.quests.map((lq) => {
          const rq = rMap.get(lq.id);
          if (!rq) return lq;
          return {
            ...lq,
            progress: Math.max(Number(lq.progress) || 0, Number(rq.progress) || 0),
            claimed: Boolean(lq.claimed || rq.claimed),
          };
        }),
      };
    } else if (remote.dailyQuests.date > local.dailyQuests.date) {
      dailyQuests = remote.dailyQuests;
    }
  }

  const maxNum = (a, b) => Math.max(Number(a) || 0, Number(b) || 0);

  return {
    ...structuredClone(local),
    coins: maxNum(local.coins, remote.coins),
    ownedOutfits,
    equippedOutfit,
    clearedLevels,
    bestTimes,
    levelStars,
    levelCityStars,
    levelBestCoins,
    ghosts,
    tombstones,
    achievements,
    dailyQuests,
    endlessBest: maxNum(local.endlessBest, remote.endlessBest),
    totalBonks: maxNum(local.totalBonks, remote.totalBonks),
    totalSlips: maxNum(local.totalSlips, remote.totalSlips),
    totalFalls: maxNum(local.totalFalls, remote.totalFalls),
    totalClout: maxNum(local.totalClout, remote.totalClout),
    totalPropHits: maxNum(local.totalPropHits, remote.totalPropHits),
    introSeen: Boolean(local.introSeen || remote.introSeen),
    demoDone: Boolean(local.demoDone || remote.demoDone),
    playerSpeed: Number.isFinite(Number(local.playerSpeed)) ? Number(local.playerSpeed) : (Number.isFinite(Number(remote.playerSpeed)) ? Number(remote.playerSpeed) : 1.0),
  };
}

function friendlyAuthError(err) {
  const code = err?.code || '';
  const msg = String(err?.message || '');
  if (code === 'auth/popup-closed-by-user') return 'Sign-in popup closed.';
  if (code === 'auth/unauthorized-domain') return 'Add this domain in Firebase Auth → Authorized domains.';
  if (code === 'auth/operation-not-allowed') return 'Enable Google Sign-In in Firebase Console → Authentication.';
  if (code === 'auth/network-request-failed') return 'Network error — check connection.';
  if (code === 'permission-denied') return 'Firestore rules blocked access — deploy firestore.rules.';
  if (code === 'unavailable' || /offline|has not been used|disabled/i.test(msg)) {
    return 'Enable Cloud Firestore in Firebase Console first.';
  }
  if (code === 'not-found' || code === 'failed-precondition') return 'Enable Cloud Firestore in Firebase Console.';
  return msg ? msg.slice(0, 80) : 'Cloud sync unavailable.';
}

function sanitizeForCloud(save) {
  const payload = structuredClone(save);
  if (payload.ghosts && typeof payload.ghosts === 'object') {
    for (const [k, arr] of Object.entries(payload.ghosts)) {
      if (Array.isArray(arr) && arr.length > 1800) {
        payload.ghosts[k] = arr.slice(0, 1800);
      } else if (!Array.isArray(arr)) {
        delete payload.ghosts[k];
      }
    }
  }
  return payload;
}

export class CloudSaveService {
  constructor() {
    this.ready = false;
    this.initPromise = null;
    this.app = null;
    this.auth = null;
    this.db = null;
    this.authApi = null;
    this.dbApi = null;
    this.user = null;
    this.syncTimer = null;
    this.status = 'idle'; // idle | loading | synced | syncing | error
    this.message = 'Sign in to sync records across devices.';
    this.onChange = null;
    this.lastPullExisted = false;
  }

  _emit() {
    if (typeof this.onChange === 'function') this.onChange(this.getState());
  }

  isAdmin() {
    return isOwnerUser(this.user);
  }

  getState() {
    const admin = this.isAdmin();
    return {
      ready: this.ready,
      isAdmin: admin,
      user: this.user ? {
        uid: this.user.uid,
        name: this.user.displayName || (this.user.email ? this.user.email.split('@')[0] : 'Player'),
        email: this.user.email || '',
        emailVerified: Boolean(this.user.emailVerified),
      } : null,
      status: this.status,
      message: this.message,
    };
  }

  async init(onAuthSaveMerge) {
    if (this.ready) return true;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        const [appMod, authMod, fsMod, analyticsMod] = await Promise.all([
          import(`${CDN_BASE}/firebase-app.js`),
          import(`${CDN_BASE}/firebase-auth.js`),
          import(`${CDN_BASE}/firebase-firestore.js`),
          import(`${CDN_BASE}/firebase-analytics.js`).catch(() => null),
        ]);

        this.app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(FIREBASE_CONFIG);
        this.auth = authMod.getAuth(this.app);
        this.db = fsMod.getFirestore(this.app);
        this.authApi = authMod;
        this.dbApi = fsMod;
        this.ready = true;

        // Safe optional Analytics (silently skipped if unsupported or blocked)
        if (analyticsMod && typeof analyticsMod.isSupported === 'function') {
          analyticsMod.isSupported().then((ok) => {
            if (ok) analyticsMod.getAnalytics(this.app);
          }).catch(() => {});
        }

        authMod.onAuthStateChanged(this.auth, async (u) => {
          this.user = u || null;
          if (u) {
            this.status = 'syncing';
            this.message = 'Syncing cloud save...';
            this._emit();
            if (typeof onAuthSaveMerge === 'function') {
              await onAuthSaveMerge();
            }
          } else {
            this.status = 'idle';
            this.message = 'Sign in to sync records across devices.';
            this._emit();
          }
        });

        this._emit();
        return true;
      } catch (err) {
        this.ready = false;
        this.status = 'error';
        this.message = 'Cloud unavailable — Play as Guest (session-only).';
        this.initPromise = null;
        this._emit();
        return false;
      }
    })();

    return this.initPromise;
  }

  async signInWithGoogle(onAuthSaveMerge) {
    this.status = 'loading';
    this.message = 'Opening Google sign-in...';
    this._emit();

    const ok = await this.init(onAuthSaveMerge);
    if (!ok) return false;

    try {
      const provider = new this.authApi.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      try {
        await this.authApi.signInWithPopup(this.auth, provider);
      } catch (popupErr) {
        if (popupErr?.code === 'auth/popup-blocked') {
          await this.authApi.signInWithRedirect(this.auth, provider);
        } else {
          throw popupErr;
        }
      }
      return true;
    } catch (err) {
      this.status = 'error';
      this.message = friendlyAuthError(err);
      this._emit();
      return false;
    }
  }

  async signOut() {
    if (!this.ready || !this.auth) return;
    if (this.syncTimer) {
      clearTimeout(this.syncTimer);
      this.syncTimer = null;
    }
    try {
      await this.authApi.signOut(this.auth);
    } catch {
      // Ignore sign-out errors
    }
    this.user = null;
    this.status = 'idle';
    this.message = 'Signed out — local save active.';
    this._emit();
  }

  async pullAndMerge(localSave) {
    if (!this.ready || !this.user) return null;
    this.status = 'syncing';
    this.message = 'Syncing with cloud...';
    this._emit();
    try {
      const ref = this.dbApi.doc(this.db, 'users', this.user.uid);
      const snap = await this.dbApi.getDoc(ref);
      const remoteData = snap.exists() ? snap.data()?.save : null;
      this.lastPullExisted = Boolean(remoteData);
      const merged = sanitizeForCloud(remoteData ? mergeSaves(localSave, remoteData) : localSave);
      await this.dbApi.setDoc(ref, {
        save: merged,
        updatedAt: this.dbApi.serverTimestamp(),
        displayName: this.user.displayName || '',
      }, { merge: true });
      this.status = 'synced';
      this.message = `Synced to cloud (${merged.coins} coins, ${merged.clearedLevels.length} lvls)!`;
      this._emit();
      return merged;
    } catch (err) {
      this.status = 'error';
      this.message = friendlyAuthError(err);
      this._emit();
      return null;
    }
  }

  schedulePush(save) {
    if (!this.ready || !this.user) return;
    if (this.syncTimer) clearTimeout(this.syncTimer);
    this.syncTimer = setTimeout(() => {
      this.syncTimer = null;
      this.pushSave(save);
    }, 1200);
  }

  async pushSave(save) {
    if (!this.ready || !this.user) return false;
    this.status = 'syncing';
    this.message = 'Saving to cloud...';
    this._emit();
    try {
      const ref = this.dbApi.doc(this.db, 'users', this.user.uid);
      const payload = sanitizeForCloud(save);
      await this.dbApi.setDoc(ref, {
        save: payload,
        updatedAt: this.dbApi.serverTimestamp(),
        displayName: this.user.displayName || '',
      }, { merge: true });
      this.status = 'synced';
      this.message = 'Cloud saved just now!';
      this._emit();
      return true;
    } catch (err) {
      this.status = 'error';
      this.message = friendlyAuthError(err);
      this._emit();
      return false;
    }
  }

  async fetchAllPlayerSummaries() {
    if (!this.ready || !this.user || !this.isAdmin()) {
      return { ok: false, message: 'Owner account required.', players: [] };
    }
    try {
      const colRef = this.dbApi.collection(this.db, 'users');
      const snap = await this.dbApi.getDocs(colRef);
      const players = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data() || {};
        const sv = d.save || {};
        players.push({
          uid: docSnap.id,
          displayName: String(d.displayName || 'Player'),
          coins: Number(sv.coins) || 0,
          cleared: Array.isArray(sv.clearedLevels) ? sv.clearedLevels.length : 0,
          endlessBest: Number(sv.endlessBest) || 0,
          totalClout: Number(sv.totalClout) || 0,
        });
      });
      players.sort((a, b) => (b.endlessBest - a.endlessBest) || (b.coins - a.coins));
      return { ok: true, message: `Loaded ${players.length} player(s) from Firestore.`, players };
    } catch (err) {
      return { ok: false, message: friendlyAuthError(err), players: [] };
    }
  }
}
