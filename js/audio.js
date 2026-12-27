// Meme SFX Pack & upbeat toy-city marimba loop via Web Audio API
// Includes uploaded Hindi meme MP3 clips (with Web Audio synth fallback),
// Vine Boom, Cartoon Bonk, Rubber Duck Squeak, Windows-style Error Chime,
// Sad-yet-Triumphant Kazoo Fanfare, Squeaky Boots, Pigeon Splat, and Plot Armor Ding!

const MEME_CLIPS = {
  win: 'level cleared.mp3',
  died: 'whenever someone died.mp3',
  diedNearFinish: 'whenever someone died just before finish line.mp3',
  tejaswi: 'tejaswi.mp3',
  juice: 'juice.mp3',
};

export class SoundEngine {
  constructor(sfxMuted = false, musicMuted = false) {
    this.ctx = null;
    this.sfxMuted = sfxMuted;
    this.musicMuted = musicMuted;
    this.coinCombo = 0;
    this.lastCoinTime = 0;
    this.musicTimer = null;
    this.musicStep = 0;
    this.unlocked = false;
    this.musicPlaying = false;
    this.memeBuffers = new Map();
    this.memeLoading = false;
    this.activeMemeSource = null;
    this.activeMemeKey = null;
    this.memeCooldowns = Object.create(null);
    this.duckUntil = 0;
    this.deathClipStarted = false;
    this.winSeqId = 0;
  }

  unlock(skipMusicStart = false) {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
    this.preloadMemeClips();
    if (!skipMusicStart && !this.musicMuted && !this.musicPlaying) {
      this.startMusic();
    }
  }

  preloadMemeClips() {
    if (this.memeLoading || !this.ctx || typeof fetch !== 'function') return;
    this.memeLoading = true;
    const entries = Object.entries(MEME_CLIPS);
    for (const [key, filename] of entries) {
      if (this.memeBuffers.has(key)) continue;
      fetch(encodeURI(`./${filename}`))
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((buf) => {
          if (!buf || !this.ctx) return null;
          return this.ctx.decodeAudioData(buf);
        })
        .then((decoded) => {
          if (decoded) this.memeBuffers.set(key, decoded);
        })
        .catch(() => {
          // Synth fallback handles offline/failed loads silently
        });
    }
  }

  stopMemeClip() {
    this.winSeqId++;
    if (this.activeMemeSource) {
      try {
        this.activeMemeSource.onended = null;
        this.activeMemeSource.stop(0);
        this.activeMemeSource.disconnect();
      } catch {}
      this.activeMemeSource = null;
    }
    this.activeMemeKey = null;
    this.duckUntil = 0;
    this.deathClipStarted = false;
  }

  playMemeClip(key, { volume = 0.85, cooldownMs = 0, duckMusic = true, interrupt = true, onEnded = null } = {}) {
    if (!this._canPlaySfx()) return false;
    const buffer = this.memeBuffers.get(key);
    if (!buffer) return false;
    const now = performance.now();
    if (cooldownMs > 0 && now - (this.memeCooldowns[key] || 0) < cooldownMs) return false;
    if (this.activeMemeSource) {
      if (!interrupt) return false;
      this.stopMemeClip();
    }
    try {
      const src = this.ctx.createBufferSource();
      const gain = this.ctx.createGain();
      src.buffer = buffer;
      gain.gain.setValueAtTime(volume, this.ctx.currentTime);
      src.connect(gain);
      gain.connect(this.ctx.destination);
      this.activeMemeSource = src;
      this.activeMemeKey = key;
      this.memeCooldowns[key] = now;
      if (duckMusic) {
        this.duckUntil = now + buffer.duration * 1000 + 250;
      }
      src.onended = () => {
        const wasActive = this.activeMemeSource === src;
        if (wasActive) {
          this.activeMemeSource = null;
          this.activeMemeKey = null;
          this.duckUntil = 0;
        }
        try { src.disconnect(); gain.disconnect(); } catch {}
        if (wasActive && typeof onEnded === 'function') onEnded();
      };
      src.start(0);
      return true;
    } catch {
      return false;
    }
  }

  setSfxMuted(muted) {
    this.sfxMuted = muted;
    if (muted) this.stopMemeClip();
  }

  setMusicMuted(muted) {
    this.musicMuted = muted;
    if (muted) {
      this.stopMusic();
    } else if (this.unlocked) {
      this.startMusic(true);
    }
  }

  _canPlaySfx() {
    return !this.sfxMuted && this.ctx && this.ctx.state === 'running';
  }

  _tone(type, freqStart, freqEnd, duration, gainPeak = 0.2, delay = 0) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.04);
  }

  _kazooNote(freq, duration, gainPeak = 0.14, delay = 0, endFreq = null) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(50, endFreq), now + duration);
    }
    // Buzzy kazoo wobble
    lfo.frequency.setValueAtTime(34, now);
    lfoGain.gain.setValueAtTime(freq * 0.032, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(Math.min(2400, freq * 2.1), now);
    filter.Q.setValueAtTime(2.6, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + duration + 0.04);
    lfo.stop(now + duration + 0.04);
  }

  _noise(duration, gainPeak = 0.14, freq = 900, delay = 0) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const sampleCount = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, now);
    filter.Q.setValueAtTime(1.1, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  // Deep iconic Vine Boom for dramatic hits & death cards!
  playVineBoom() {
    if (!this._canPlaySfx()) return;
    this._tone('sine', 135, 36, 0.72, 0.42);
    this._tone('triangle', 95, 28, 0.65, 0.28);
    this._noise(0.18, 0.16, 180);
  }

  playJump(squeaky = false) {
    if (!this._canPlaySfx()) return;
    if (squeaky) {
      this.playSqueak(1.25);
      this._tone('triangle', 280, 740, 0.18, 0.2);
    } else {
      this._tone('triangle', 220, 560, 0.14, 0.22);
      this._tone('sine', 330, 680, 0.11, 0.1, 0.02);
    }
  }

  playSqueak(pitchMult = 1) {
    if (!this._canPlaySfx()) return;
    const p = pitchMult * (0.9 + Math.random() * 0.22);
    this._tone('sine', 1120 * p, 1780 * p, 0.075, 0.18);
    this._tone('triangle', 960 * p, 1460 * p, 0.06, 0.11, 0.015);
  }

  playLand(hard = false) {
    if (!this._canPlaySfx()) return;
    if (hard) {
      this._tone('sine', 150, 48, 0.18, 0.28);
      this._noise(0.14, 0.18, 360);
      this._tone('triangle', 260, 120, 0.12, 0.12, 0.05);
    } else {
      this._tone('sine', 165, 78, 0.08, 0.12);
    }
  }

  playStep(slippery = false, squeakyBoots = false) {
    if (!this._canPlaySfx()) return;
    if (squeakyBoots) {
      this.playSqueak(1.0 + Math.random() * 0.25);
    } else if (slippery) {
      this._tone('sine', 900 + Math.random() * 250, 1300, 0.04, 0.035);
    } else {
      const pitch = 210 + Math.random() * 60;
      this._tone('sine', pitch, 95, 0.045, 0.05);
    }
  }

  playCoin(big = false) {
    if (!this._canPlaySfx()) return;
    const now = performance.now();
    if (now - this.lastCoinTime < 650) {
      this.coinCombo = Math.min(10, this.coinCombo + 1);
    } else {
      this.coinCombo = 0;
    }
    this.lastCoinTime = now;
    const base = 587.33 * Math.pow(1.06, this.coinCombo);
    this._tone('sine', base, base * 1.02, 0.09, 0.18);
    this._tone('triangle', base * 1.5, base * 1.52, 0.16, 0.16, 0.055);
    if (big) {
      this._tone('sine', base * 2, base * 2.02, 0.24, 0.18, 0.11);
    }
  }

  playBonk() {
    if (!this._canPlaySfx()) return;
    // Cartoon coconut/mallet BONK + subtle vine boom!
    this._tone('sine', 640, 220, 0.12, 0.34);
    this._tone('triangle', 310, 72, 0.22, 0.32);
    this._tone('sine', 120, 38, 0.44, 0.24, 0.02); // mini vine boom
    this._noise(0.11, 0.18, 560);
  }

  playSlip() {
    if (!this._canPlaySfx()) return;
    // Classic cartoon slide whistle
    this._tone('sine', 420, 1520, 0.16, 0.2);
    this._tone('sine', 1520, 320, 0.28, 0.2, 0.15);
    this._tone('triangle', 600, 120, 0.12, 0.14, 0.38);
  }

  // Rubber Duck Squeak + elastic boing for trampolines!
  playBoing() {
    if (!this._canPlaySfx()) return;
    this._tone('sawtooth', 780, 1580, 0.095, 0.08);
    this._tone('sine', 920, 1780, 0.11, 0.16);
    this._tone('sine', 1250, 960, 0.09, 0.15, 0.09);
    // Bouncy spring under-layer
    this._tone('triangle', 175, 420, 0.22, 0.18, 0.02);
  }

  playBumper() {
    if (!this._canPlaySfx()) return;
    this._tone('sine', 660, 990, 0.08, 0.22);
    this._tone('triangle', 990, 520, 0.12, 0.16, 0.04);
  }

  playPlotArmor() {
    if (!this._canPlaySfx()) return;
    // Shiny pinball save + bubble pop!
    this._tone('sine', 880, 1760, 0.12, 0.22);
    this._tone('triangle', 1320, 1980, 0.16, 0.18, 0.06);
    this._tone('sine', 520, 220, 0.14, 0.18, 0.12);
  }

  playPowerup() {
    if (!this._canPlaySfx()) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this._tone('sine', f, f * 1.04, 0.14, 0.16, i * 0.055);
    });
  }

  // Juice icon coin pickup! Plays uploaded juice.mp3 (with juicy sparkle chime fallback)
  playJuice() {
    if (!this._canPlaySfx()) return;
    if (this.playMemeClip('juice', { volume: 0.9, interrupt: true })) {
      this._tone('triangle', 783.99, 1046.5, 0.11, 0.14);
      return;
    }
    this.playCoin(true);
    this._tone('sine', 1046.5, 1318.5, 0.18, 0.16, 0.08);
  }

  playPigeonSplat() {
    if (!this._canPlaySfx()) return;
    this._tone('sine', 340, 110, 0.11, 0.12);
    this._noise(0.08, 0.09, 980);
  }

  playFakeFinish() {
    if (!this._canPlaySfx()) return;
    // Record-scratch / sad-trombone mini tease!
    this._tone('sawtooth', 440, 140, 0.22, 0.11);
    this._kazooNote(311, 0.18, 0.14, 0.16, 290);
    this._kazooNote(277, 0.34, 0.15, 0.32, 220);
  }

  playDeathMeme(nearFinish = false) {
    if (!this._canPlaySfx()) return;
    const key = nearFinish ? 'diedNearFinish' : 'died';
    this._tone('sine', 135, 36, 0.55, 0.24);
    const played = this.playMemeClip(key, { volume: 0.9, interrupt: true })
      || (nearFinish && this.playMemeClip('died', { volume: 0.9, interrupt: true }));
    if (played) {
      this.deathClipStarted = true;
    } else {
      this.deathClipStarted = false;
      this.playVineBoom();
    }
  }

  playWallSmack() {
    if (!this._canPlaySfx()) return;
    this._tone('triangle', 190, 62, 0.16, 0.26);
    this._noise(0.1, 0.2, 400);
    this._tone('sine', 380, 180, 0.12, 0.12, 0.04);
  }

  playFall() {
    if (!this._canPlaySfx()) return;
    this._tone('sine', 960, 175, 0.46, 0.18);
    this._tone('triangle', 140, 55, 0.18, 0.22, 0.42);
  }

  // Windows-style Error Chime for respawns!
  playRespawn() {
    if (!this._canPlaySfx()) return;
    // Iconic descending chord bonk (G4 -> D4 error bell)
    this._tone('triangle', 415.3, 415.3, 0.14, 0.22, 0);
    this._tone('sine', 830.6, 830.6, 0.14, 0.11, 0);
    this._tone('triangle', 311.13, 311.13, 0.36, 0.24, 0.13);
    this._tone('sine', 622.25, 622.25, 0.32, 0.11, 0.13);
  }

  playCheckpoint() {
    if (!this._canPlaySfx()) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this._tone('triangle', n, n * 1.01, 0.16, 0.18, i * 0.065);
    });
  }

  // Level cleared clip followed immediately by tejaswi.mp3 (with Kazoo Fanfare fallback!)
  playWin() {
    if (!this._canPlaySfx()) return;
    const seqId = this.winSeqId + 1;
    const started = this.playMemeClip('win', {
      volume: 0.9,
      interrupt: true,
      onEnded: () => {
        if (this.winSeqId === seqId && !this.sfxMuted) {
          this.playMemeClip('tejaswi', { volume: 0.9, interrupt: true });
        }
      },
    });
    if (started) {
      this.winSeqId = seqId;
      return;
    }
    this._kazooNote(523.25, 0.18, 0.16, 0.0);
    this._kazooNote(523.25, 0.18, 0.16, 0.16);
    this._kazooNote(659.25, 0.22, 0.17, 0.32);
    this._kazooNote(783.99, 0.34, 0.18, 0.54, 760);
    this._kazooNote(622.25, 0.26, 0.16, 0.88);
    this._kazooNote(783.99, 0.62, 0.19, 1.12, 745);
    this.winSeqId = seqId;
    setTimeout(() => {
      if (this.winSeqId === seqId && !this.sfxMuted) {
        this.playMemeClip('tejaswi', { volume: 0.9, interrupt: true });
      }
    }, 1800);
  }

  // Dramatic Fail = keep already-running death meme, or play died clip / Vine Boom + sad kazoo wah-wah!
  playFail(nearFinish = false) {
    if (!this._canPlaySfx()) return;
    if (this.deathClipStarted && this.activeMemeSource
      && (this.activeMemeKey === 'died' || this.activeMemeKey === 'diedNearFinish')) {
      this.deathClipStarted = false;
      return;
    }
    this.deathClipStarted = false;
    const key = nearFinish ? 'diedNearFinish' : 'died';
    if (this.playMemeClip(key, { volume: 0.9, interrupt: true })
      || (nearFinish && this.playMemeClip('died', { volume: 0.9, interrupt: true }))) {
      return;
    }
    this.playVineBoom();
    this._kazooNote(392, 0.22, 0.15, 0.18, 372);
    this._kazooNote(370, 0.22, 0.15, 0.42, 352);
    this._kazooNote(349, 0.22, 0.15, 0.66, 330);
    this._kazooNote(329, 0.68, 0.16, 0.90, 210);
  }

  playClick() {
    if (!this._canPlaySfx()) return;
    this._tone('sine', 520, 740, 0.055, 0.12);
  }

  playBuy() {
    if (!this._canPlaySfx()) return;
    this._tone('triangle', 659.25, 659.25, 0.1, 0.18, 0);
    this._tone('triangle', 880, 880, 0.12, 0.2, 0.08);
    this._tone('sine', 1318.5, 1318.5, 0.24, 0.2, 0.16);
  }

  // Original 100% copyright-free funny Desi Bhangra / Baraat comedy BGM!
  // Features bouncy dholak/dhol groove + tumbi drone + goofy wedding-brass/harmonium melody.
  startMusic(playImmediately = false) {
    if (this.musicPlaying || this.musicMuted) return;
    this.musicPlaying = true;
    // Playful C-major/Mixolydian comic baraat riff (original composition, 0 = rest)
    const lead = [
      523.25, 0, 587.33, 659.25, 698.46, 0, 659.25, 587.33,
      523.25, 587.33, 659.25, 0, 587.33, 0, 523.25, 0,
      440.0, 0, 523.25, 587.33, 659.25, 0, 587.33, 523.25,
      466.16, 0, 440.0, 392.0, 392.0, 466.16, 523.25, 0,
    ];
    // Dhol pattern: 'B' = deep bass dham, 'T' = crisp high slap tin, 'S' = rim/ghungroo jingle
    const dhol = [
      'B', 'S', 'T', 'S', 'B', 'B', 'T', 'S',
      'B', 'S', 'T', 'B', 'T', 'S', 'T', 'S',
      'B', 'S', 'T', 'S', 'B', 'B', 'T', 'S',
      'B', 'T', 'B', 'T', 'B', 'S', 'T', 'S',
    ];
    // Bouncy tumbi / punjabi drone alternation
    const tumbi = [
      261.63, 0, 261.63, 392.0, 261.63, 0, 329.63, 0,
      233.08, 0, 233.08, 349.23, 233.08, 0, 293.66, 0,
    ];

    const tick = () => {
      if (this.musicMuted || !this.ctx || this.ctx.state !== 'running') return;
      const duck = performance.now() < this.duckUntil ? 0.18 : 1.0;
      const idx = this.musicStep % lead.length;
      const n = lead[idx];
      if (n > 0) {
        // Goofy buzzy harmonium/shehnai lead
        this._kazooNote(n, 0.145, 0.055 * duck, 0, n * 1.008);
        this._tone('triangle', n, n, 0.12, 0.04 * duck);
      }

      // Dhol percussion
      const hit = dhol[idx];
      if (hit === 'B') {
        // Deep resonant dhol bayya boom
        this._tone('sine', 135, 58, 0.16, 0.15 * duck);
      } else if (hit === 'T') {
        // Crisp tabla/dhol dayya slap
        this._tone('triangle', 340, 175, 0.07, 0.085 * duck);
        this._noise(0.055, 0.05 * duck, 1900);
      } else if (hit === 'S') {
        // Subtle ghungroo shaker
        this._noise(0.03, 0.025 * duck, 4800);
      }

      // Tumbi drone bounce
      const tb = tumbi[idx % tumbi.length];
      if (tb > 0) {
        this._tone('sawtooth', tb, tb * 0.99, 0.085, 0.022 * duck);
      }
      this.musicStep++;
    };

    if (playImmediately && this.ctx && this.ctx.state === 'running') {
      const duck = performance.now() < this.duckUntil ? 0.18 : 1.0;
      this._tone('sine', 135, 58, 0.15, 0.15 * duck);
      this._kazooNote(523.25, 0.14, 0.07 * duck, 0, 587.33);
    }
    this.musicTimer = setInterval(tick, 155);
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  suspendForHiddenTab() {
    this.stopMusic();
    this.stopMemeClip();
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  resumeFromVisibleTab() {
    if (!this.unlocked) return;
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.musicMuted && !this.musicPlaying) {
      this.startMusic();
    }
  }
}
