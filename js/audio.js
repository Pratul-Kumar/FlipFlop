// Synthesized silly cartoon foley & upbeat toy-city marimba loop via Web Audio API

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
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
    if (!this.musicMuted && !this.musicPlaying) {
      this.startMusic();
    }
  }

  setSfxMuted(muted) {
    this.sfxMuted = muted;
  }

  setMusicMuted(muted) {
    this.musicMuted = muted;
    if (muted) {
      this.stopMusic();
    } else if (this.unlocked) {
      this.startMusic();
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
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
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

  playJump() {
    if (!this._canPlaySfx()) return;
    this._tone('triangle', 220, 560, 0.14, 0.22);
    this._tone('sine', 330, 680, 0.11, 0.1, 0.02);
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

  playStep(slippery = false) {
    if (!this._canPlaySfx()) return;
    if (slippery) {
      this._tone('sine', 900 + Math.random() * 250, 1300, 0.04, 0.035);
    } else {
      // Silly tiny flip-flop slap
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
    // Cartoon giant hammer bonk + spring wobble!
    this._tone('triangle', 320, 68, 0.24, 0.34);
    this._tone('square', 140, 55, 0.18, 0.18);
    this._noise(0.16, 0.22, 520);
    // Comedic wobble overtone
    const now = this.ctx.currentTime + 0.06;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.32);
    lfo.frequency.setValueAtTime(26, now);
    lfoGain.gain.setValueAtTime(55, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.36);
    lfo.stop(now + 0.36);
  }

  playSlip() {
    if (!this._canPlaySfx()) return;
    // Classic cartoon banana peel slide whistle!
    this._tone('sine', 420, 1520, 0.16, 0.2);
    this._tone('sine', 1520, 320, 0.28, 0.2, 0.15);
    this._tone('triangle', 600, 120, 0.12, 0.14, 0.38);
  }

  playBoing() {
    if (!this._canPlaySfx()) return;
    // Elastic jaw-harp trampoline boing
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.18);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.42);
    lfo.frequency.setValueAtTime(20, now);
    lfoGain.gain.setValueAtTime(70, now);
    lfoGain.gain.exponentialRampToValueAtTime(10, now + 0.42);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.46);
    lfo.stop(now + 0.46);
  }

  playBumper() {
    if (!this._canPlaySfx()) return;
    this._tone('sine', 660, 990, 0.08, 0.22);
    this._tone('triangle', 990, 520, 0.12, 0.16, 0.04);
  }

  playWallSmack() {
    if (!this._canPlaySfx()) return;
    this._tone('triangle', 190, 62, 0.16, 0.26);
    this._noise(0.1, 0.2, 400);
    this._tone('sine', 380, 180, 0.12, 0.12, 0.04);
  }

  playFall() {
    if (!this._canPlaySfx()) return;
    // Silly falling slide whistle
    this._tone('sine', 960, 175, 0.46, 0.18);
    this._tone('triangle', 140, 55, 0.18, 0.22, 0.42);
  }

  playRespawn() {
    if (!this._canPlaySfx()) return;
    this._tone('sine', 240, 620, 0.11, 0.2);
    this._tone('sine', 420, 860, 0.12, 0.14, 0.08);
  }

  playCheckpoint() {
    if (!this._canPlaySfx()) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this._tone('triangle', n, n * 1.01, 0.16, 0.18, i * 0.065);
    });
  }

  playWin() {
    if (!this._canPlaySfx()) return;
    const melody = [
      { f: 523.25, d: 0.13, t: 0 },
      { f: 659.25, d: 0.13, t: 0.1 },
      { f: 783.99, d: 0.13, t: 0.2 },
      { f: 1046.5, d: 0.38, t: 0.32 },
      { f: 783.99, d: 0.13, t: 0.56 },
      { f: 1046.5, d: 0.5, t: 0.7 },
    ];
    melody.forEach((m) => {
      this._tone('triangle', m.f, m.f, m.d, 0.2, m.t);
      this._tone('sine', m.f * 0.5, m.f * 0.5, m.d, 0.1, m.t);
    });
  }

  playFail() {
    if (!this._canPlaySfx()) return;
    // Goofy "wah wah wah waaaah"
    const notes = [
      { f: 392, e: 375, d: 0.22, t: 0 },
      { f: 370, e: 355, d: 0.22, t: 0.24 },
      { f: 349, e: 334, d: 0.22, t: 0.48 },
      { f: 330, e: 215, d: 0.62, t: 0.72 },
    ];
    notes.forEach((n) => {
      this._tone('sawtooth', n.f, n.e, n.d, 0.08, n.t);
      this._tone('triangle', n.f, n.e, n.d, 0.14, n.t);
    });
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

  startMusic() {
    if (this.musicPlaying || this.musicMuted) return;
    this.musicPlaying = true;
    // Playful bouncy C-major / Am / F / G marimba-like groove
    const melody = [
      523.25, 0, 659.25, 587.33, 523.25, 0, 392.0, 0,
      440.0, 0, 523.25, 493.88, 440.0, 0, 329.63, 0,
      349.23, 0, 440.0, 523.25, 587.33, 0, 523.25, 440.0,
      392.0, 0, 493.88, 587.33, 523.25, 0, 0, 0,
    ];
    const bass = [
      130.81, 0, 196.0, 0, 130.81, 0, 196.0, 0,
      110.0, 0, 164.81, 0, 110.0, 0, 164.81, 0,
      174.61, 0, 220.0, 0, 174.61, 0, 220.0, 0,
      196.0, 0, 146.83, 0, 130.81, 0, 196.0, 0,
    ];
    const stepMs = 175;
    this.musicTimer = setInterval(() => {
      if (this.musicMuted || !this.ctx || this.ctx.state !== 'running') return;
      const idx = this.musicStep % melody.length;
      const mFreq = melody[idx];
      const bFreq = bass[idx];
      if (mFreq > 0) {
        this._tone('sine', mFreq, mFreq * 0.995, 0.13, 0.042);
      }
      if (bFreq > 0) {
        this._tone('triangle', bFreq, bFreq, 0.15, 0.048);
      }
      this.musicStep++;
    }, stepMs);
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}
