// Geode Smash Tycoon - layered procedural SFX & dynamic world BGM (Web Audio API, zero assets)

const PENTA_RATIOS = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2, 3];

// World musical scales (Hz) & feels: River, Canyon, Frost, Lava, Star
const WORLD_THEMES = [
  { // 0: Pebble River - bright sunny C major pentatonic marimba
    bpm: 122,
    wave: 'triangle',
    bassWave: 'sine',
    melody: [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 880.0, 783.99],
    bass: [130.81, 130.81, 196.0, 196.0, 174.61, 174.61, 196.0, 146.83],
    pattern: [0, -1, 2, 3, 4, -1, 3, 2, 5, -1, 4, 3, 2, 1, 0, -1],
    arp: [523.25, 659.25, 783.99, 1046.5],
  },
  { // 1: Sunny Canyon - bouncy G major pentatonic pluck
    bpm: 126,
    wave: 'triangle',
    bassWave: 'triangle',
    melody: [392.0, 440.0, 493.88, 587.33, 659.25, 783.99, 659.25, 587.33],
    bass: [98.0, 146.83, 98.0, 146.83, 130.81, 146.83, 110.0, 146.83],
    pattern: [0, 2, -1, 3, 4, -1, 5, 3, 4, 2, -1, 1, 2, 3, 0, -1],
    arp: [392.0, 493.88, 587.33, 783.99],
  },
  { // 2: Frosty Cave - sparkling F lydian celesta
    bpm: 118,
    wave: 'sine',
    bassWave: 'sine',
    melody: [698.46, 783.99, 880.0, 987.77, 1046.5, 1318.51, 1046.5, 880.0],
    bass: [174.61, 174.61, 130.81, 130.81, 146.83, 146.83, 196.0, 130.81],
    pattern: [0, -1, 3, -1, 4, 5, 4, -1, 2, -1, 4, 3, 1, -1, 0, -1],
    arp: [698.46, 880.0, 1046.5, 1396.91],
  },
  { // 3: Lava Mountain - energetic D dorian adventure
    bpm: 130,
    wave: 'sawtooth',
    bassWave: 'triangle',
    melody: [293.66, 349.23, 392.0, 440.0, 523.25, 587.33, 523.25, 440.0],
    bass: [73.42, 73.42, 87.31, 98.0, 110.0, 110.0, 98.0, 87.31],
    pattern: [0, 0, 2, -1, 3, 4, 3, 2, 5, -1, 4, 3, 2, 1, 0, 2],
    arp: [293.66, 349.23, 440.0, 587.33],
  },
  { // 4: Star Crater - dreamy cosmic Eb major 9 shimmer
    bpm: 124,
    wave: 'sine',
    bassWave: 'sine',
    melody: [622.25, 698.46, 783.99, 932.33, 1046.5, 1244.51, 1046.5, 932.33],
    bass: [155.56, 155.56, 116.54, 116.54, 130.81, 130.81, 174.61, 116.54],
    pattern: [0, 2, 4, -1, 5, 4, 3, -1, 1, 3, 4, -1, 2, 1, 0, -1],
    arp: [622.25, 783.99, 932.33, 1244.51],
  },
];

class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfxBus = null;
    this.bgmBus = null;
    this.muted = false;
    this.musicOn = false;
    this.worldIdx = 0;
    this.feverOn = false;
    this._comboLevel = 0;
    this._noise = null;
    this._lastHit = 0;
    this._lastRobotHit = 0;
    this._lastComboChime = 0;
    this._coinStreak = 0;
    this._lastCoin = 0;

    // BGM scheduler state
    this._bgmTimer = null;
    this._bgmNextTime = 0;
    this._bgmStep = 0;
    this._bgmBaseGain = 0.22;
    this._duckUntil = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 4.5;
      comp.attack.value = 0.003;
      comp.release.value = 0.16;

      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.62;

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 1.0;

      this.bgmBus = this.ctx.createGain();
      this.bgmBus.gain.value = this.musicOn ? this._bgmBaseGain : 0.0001;

      this.sfxBus.connect(this.master);
      this.bgmBus.connect(this.master);
      this.master.connect(comp);
      comp.connect(this.ctx.destination);

      // precompute white noise buffer
      const len = Math.floor(this.ctx.sampleRate * 0.7);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this._noise = buf;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.musicOn && !this._bgmTimer) {
      this._startBgmLoop();
    }
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.62, this.ctx.currentTime, 0.025);
    }
  }

  music(on) {
    this.musicOn = !!on;
    if (!this.ctx || !this.bgmBus) return;
    const now = this.ctx.currentTime;
    if (this.musicOn) {
      const target = this.feverOn ? this._bgmBaseGain * 1.18 : this._bgmBaseGain;
      this.bgmBus.gain.setTargetAtTime(target, now, 0.12);
      if (!this._bgmTimer) this._startBgmLoop();
    } else {
      this.bgmBus.gain.setTargetAtTime(0.0001, now, 0.08);
      this._stopBgmLoop();
    }
  }

  setWorld(worldIndex) {
    const idx = Math.max(0, Math.min(WORLD_THEMES.length - 1, Math.floor(worldIndex || 0)));
    this.worldIdx = idx;
  }

  duck(dur = 1.0) {
    if (!this.ctx || !this.bgmBus || !this.musicOn) return;
    const now = this.ctx.currentTime;
    const end = now + Math.max(0.25, dur);
    if (end > this._duckUntil) this._duckUntil = end;
    const normal = this.feverOn ? this._bgmBaseGain * 1.18 : this._bgmBaseGain;
    this.bgmBus.gain.cancelScheduledValues(now);
    this.bgmBus.gain.setTargetAtTime(normal * 0.24, now, 0.04);
    this.bgmBus.gain.setTargetAtTime(normal, this._duckUntil, 0.22);
  }

  _ok() {
    return this.ctx && !this.muted && this.ctx.state === 'running';
  }

  // ---------- low-level synthesis ----------
  _tone(freq, dur, {
    type = 'sine',
    vol = 0.25,
    attack = 0.005,
    slide = 0,
    delay = 0,
    filterFreq = 0,
    bus = null,
    detune = 0,
  } = {}) {
    const c = this.ctx;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(24, freq), t);
    if (detune) o.detune.setValueAtTime(detune, t);
    if (slide) {
      o.frequency.exponentialRampToValueAtTime(Math.max(24, freq * slide), t + dur);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + Math.max(0.002, attack));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    if (filterFreq > 0) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(filterFreq, t);
      f.frequency.exponentialRampToValueAtTime(Math.max(180, filterFreq * 0.35), t + dur);
      o.connect(f);
      f.connect(g);
    } else {
      o.connect(g);
    }
    g.connect(bus || this.sfxBus);
    o.start(t);
    o.stop(t + dur + 0.06);
  }

  _noiseBurst(dur, {
    freq = 1200,
    q = 0.9,
    vol = 0.25,
    type = 'bandpass',
    delay = 0,
    sweepTo = 0,
    bus = null,
  } = {}) {
    if (!this._noise) return;
    const c = this.ctx;
    const t = c.currentTime + delay;
    const s = c.createBufferSource();
    s.buffer = this._noise;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (sweepTo > 0) {
      f.frequency.exponentialRampToValueAtTime(Math.max(60, sweepTo), t + dur);
    }
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(Math.max(0.0002, vol), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(bus || this.sfxBus);
    s.start(t);
    s.stop(t + dur + 0.05);
  }

  // ---------- procedural BGM loop ----------
  _startBgmLoop() {
    if (this._bgmTimer || !this.ctx) return;
    this._bgmNextTime = this.ctx.currentTime + 0.08;
    this._bgmStep = 0;
    this._bgmTimer = setInterval(() => this._bgmTick(), 55);
  }

  _stopBgmLoop() {
    if (this._bgmTimer) {
      clearInterval(this._bgmTimer);
      this._bgmTimer = null;
    }
  }

  _bgmTick() {
    if (!this.ctx || !this.musicOn) return;
    if (this.muted || this.ctx.state !== 'running' || (typeof document !== 'undefined' && document.hidden)) {
      this._bgmNextTime = this.ctx.currentTime + 0.1;
      return;
    }
    const now = this.ctx.currentTime;
    if (this._bgmNextTime < now - 0.15) {
      this._bgmNextTime = now + 0.04;
    }
    while (this._bgmNextTime < now + 0.18) {
      this._scheduleBgmStep(this._bgmStep, this._bgmNextTime);
      const theme = WORLD_THEMES[this.worldIdx] || WORLD_THEMES[0];
      const bpm = this.feverOn ? theme.bpm * 1.18 : theme.bpm;
      const stepDur = 60 / bpm / 2; // eighth notes
      this._bgmNextTime += stepDur;
      this._bgmStep = (this._bgmStep + 1) % 32;
    }
  }

  _scheduleBgmStep(step, when) {
    const theme = WORLD_THEMES[this.worldIdx] || WORLD_THEMES[0];
    const delay = Math.max(0, when - this.ctx.currentTime);
    const barStep = step % 16;
    const isSecondBar = step >= 16;

    // 1. Melody pluck (marimba / celesta / synth)
    const noteIdx = theme.pattern[barStep];
    if (noteIdx >= 0) {
      let freq = theme.melody[noteIdx % theme.melody.length];
      if (isSecondBar && barStep >= 12) {
        freq = theme.melody[(noteIdx + 1) % theme.melody.length];
      }
      const filterFreq = theme.wave === 'sawtooth' ? 1400 : 2800;
      const vol = theme.wave === 'sawtooth' ? 0.14 : 0.24;
      this._tone(freq, 0.24, {
        type: theme.wave,
        vol,
        attack: 0.008,
        delay,
        filterFreq,
        bus: this.bgmBus,
      });
      // soft sparkle overtone
      this._tone(freq * 2, 0.14, {
        type: 'sine',
        vol: 0.055,
        attack: 0.006,
        delay,
        bus: this.bgmBus,
      });
    }

    // 2. Warm bouncy bass on even beats
    if (barStep % 2 === 0) {
      const bIdx = Math.floor(barStep / 2) % theme.bass.length;
      const bFreq = theme.bass[bIdx];
      this._tone(bFreq, 0.28, {
        type: theme.bassWave,
        vol: 0.26,
        attack: 0.01,
        delay,
        filterFreq: 650,
        bus: this.bgmBus,
      });
    }

    // 3. Soft wooden click / hi-hat pulse
    if (barStep % 4 === 0) {
      // soft kick thump
      this._tone(96, 0.11, {
        type: 'sine',
        vol: this.feverOn ? 0.28 : 0.16,
        slide: 0.42,
        attack: 0.004,
        delay,
        bus: this.bgmBus,
      });
    } else if (barStep % 4 === 2) {
      // soft shaker / snap
      this._noiseBurst(0.045, {
        freq: this.feverOn ? 5800 : 4200,
        q: 1.8,
        vol: this.feverOn ? 0.11 : 0.055,
        type: 'highpass',
        delay,
        bus: this.bgmBus,
      });
    }

    // 4. Fever mode energetic high arpeggio & shuffle
    if (this.feverOn) {
      const arpFreq = theme.arp[step % theme.arp.length] * 2;
      this._tone(arpFreq, 0.12, {
        type: 'triangle',
        vol: 0.12,
        attack: 0.004,
        delay,
        bus: this.bgmBus,
      });
      if (barStep % 2 === 1) {
        this._noiseBurst(0.03, {
          freq: 7200,
          q: 2.2,
          vol: 0.05,
          type: 'highpass',
          delay,
          bus: this.bgmBus,
        });
      }
    }
  }

  // ---------- gameplay SFX ----------
  hit(power = 1, pitchFrac = 0) {
    if (!this._ok()) return;
    const now = performance.now();
    if (now - this._lastHit < 30) return;
    this._lastHit = now;

    const crit = power >= 1.35;
    const frac = Math.max(0, Math.min(1, pitchFrac || 0));
    const comboStep = Math.min(8, Math.floor(this._comboLevel / 4));
    const pitchIdx = Math.min(PENTA_RATIOS.length - 1, Math.floor(frac * 5) + Math.floor(comboStep * 0.5));
    const scaleRatio = PENTA_RATIOS[pitchIdx] * (0.97 + Math.random() * 0.06);

    // Layer 1: Attack & body thump (rock weight)
    this._tone(148 * (0.92 + frac * 0.25), 0.13, {
      type: 'triangle',
      vol: crit ? 0.44 : 0.34,
      slide: 0.42,
    });

    // Layer 2: Crisp stone crunch
    this._noiseBurst(0.085, {
      freq: 2200 * scaleRatio,
      sweepTo: 1100,
      q: 1.15,
      vol: Math.min(0.36, 0.2 * Math.min(1.5, power)),
    });

    // Layer 3: Inner crystal resonance (brighter as rock nears breaking!)
    const crystalFreq = 392 * scaleRatio * (this.feverOn ? 1.12 : 1);
    this._tone(crystalFreq, 0.11 + frac * 0.08, {
      type: 'sine',
      vol: 0.08 + frac * 0.11,
      attack: 0.004,
    });

    // Layer 4: Crit metallic ring + sub punch + sparkle tail
    if (crit) {
      this._tone(88, 0.16, { type: 'sine', vol: 0.36, slide: 0.48 });
      this._tone(crystalFreq * 2, 0.24, { type: 'triangle', vol: 0.18, attack: 0.003 });
      this._tone(crystalFreq * 3, 0.2, { type: 'sine', vol: 0.11, delay: 0.025 });
      this._noiseBurst(0.07, { freq: 6200, q: 1.6, vol: 0.14 });
    }
  }

  robotHit(pitchFrac = 0) {
    if (!this._ok()) return;
    const now = performance.now();
    if (now - this._lastRobotHit < 45) return;
    this._lastRobotHit = now;
    const frac = Math.max(0, Math.min(1, pitchFrac || 0));
    const p = 1 + frac * 0.35;
    this._tone(270 * p, 0.065, { type: 'triangle', vol: 0.1, slide: 0.55 });
    this._tone(540 * p, 0.05, { type: 'sine', vol: 0.05 });
    this._noiseBurst(0.045, { freq: 3400 * p, q: 1.5, vol: 0.095 });
  }

  combo(n = 0) {
    const prev = this._comboLevel;
    this._comboLevel = Math.max(0, Math.floor(n || 0));
    if (!this._ok() || this._comboLevel < 3) return;
    const now = performance.now();
    if (now - this._lastComboChime < 90) return;

    const isMilestone = this._comboLevel >= 5 && this._comboLevel % 5 === 0 && this._comboLevel > prev;
    if (isMilestone) {
      this._lastComboChime = now;
      const tier = Math.min(7, Math.floor(this._comboLevel / 5) - 1);
      const root = 523.25 * PENTA_RATIOS[tier % PENTA_RATIOS.length];
      this._tone(root, 0.18, { type: 'triangle', vol: 0.15 });
      this._tone(root * 1.25, 0.22, { type: 'sine', vol: 0.14, delay: 0.045 });
      this._tone(root * 1.5, 0.28, { type: 'sine', vol: 0.12, delay: 0.09 });
    } else if (this._comboLevel > prev && this._comboLevel % 3 === 0) {
      this._lastComboChime = now;
      const ratio = PENTA_RATIOS[Math.min(PENTA_RATIOS.length - 1, Math.floor(this._comboLevel / 3))];
      this._tone(659.25 * ratio, 0.11, { type: 'sine', vol: 0.07 });
    }
  }

  crack(rarity = 0, gold = false, boss = false) {
    if (!this._ok()) return;
    const r = Math.max(0, Math.min(7, rarity || 0));

    // Deep crack impact + stone shatter
    this._tone(boss ? 68 : 92, boss ? 0.45 : 0.3, {
      type: 'sine',
      vol: boss ? 0.55 : 0.42,
      slide: 0.38,
    });
    this._noiseBurst(boss ? 0.45 : 0.32, {
      freq: boss ? 700 : 1050,
      sweepTo: 280,
      q: 0.7,
      vol: boss ? 0.5 : 0.42,
      type: 'lowpass',
    });
    // Glassy crystal shatter burst
    this._noiseBurst(0.2, {
      freq: 4800,
      sweepTo: 2400,
      q: 1.4,
      vol: 0.18 + r * 0.02,
      delay: 0.02,
    });

    // Immediate opening shimmer chord
    const mult = gold ? 1.0595 : 1;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const count = Math.min(4, 2 + Math.floor(r / 2));
    for (let i = 0; i < count; i++) {
      this._tone(notes[i] * mult, 0.35, {
        type: 'triangle',
        vol: 0.11,
        delay: 0.04 + i * 0.04,
      });
    }

    if (gold) {
      this._tone(1318.5, 0.42, { type: 'sine', vol: 0.13, delay: 0.09 });
      this._tone(1760.0, 0.5, { type: 'sine', vol: 0.11, delay: 0.14 });
    }
    if (boss) {
      this.duck(1.3);
      [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this._tone(f, 0.55, { type: 'triangle', vol: 0.14, delay: 0.08 + i * 0.055 });
      });
    }
  }

  reveal(rarity = 0) {
    if (!this._ok()) return;
    const r = Math.max(0, Math.min(7, rarity || 0));
    if (r >= 2) this.duck(0.75 + r * 0.18);

    // Escalating rarity fanfares: Common -> Secret
    const fanfares = [
      [587.33, 783.99],                                                    // 0 Common
      [523.25, 659.25, 783.99],                                            // 1 Uncommon
      [523.25, 659.25, 783.99, 1046.5],                                    // 2 Rare
      [523.25, 659.25, 783.99, 987.77, 1046.5],                            // 3 Epic
      [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98],                   // 4 Legendary
      [587.33, 739.99, 880.0, 1174.66, 1479.98, 1760.0],                   // 5 Mythic
      [659.25, 830.61, 987.77, 1318.5, 1661.22, 1975.53, 2637.02],         // 6 Ultra
      [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093.0, 2637.02],  // 7 Secret
    ];
    const seq = fanfares[r];
    const step = r >= 4 ? 0.065 : 0.055;
    seq.forEach((f, i) => {
      const d = 0.06 + i * step;
      this._tone(f, 0.42 + r * 0.08, { type: 'sine', vol: 0.14 + r * 0.008, delay: d });
      this._tone(f * 2, 0.28, { type: 'triangle', vol: 0.05, delay: d + 0.01 });
    });

    // Radiant grand chord tail for Epic+
    if (r >= 3) {
      const tailDelay = 0.08 + seq.length * step;
      const top = seq[seq.length - 1];
      this._tone(top * 0.5, 0.85, { type: 'triangle', vol: 0.11, delay: tailDelay, detune: -5 });
      this._tone(top, 0.95, { type: 'sine', vol: 0.11, delay: tailDelay + 0.02, detune: 5 });
      if (r >= 5) {
        this._tone(top * 1.25, 1.1, { type: 'sine', vol: 0.08, delay: tailDelay + 0.07 });
        this._noiseBurst(0.28, { freq: 6500, q: 1.5, vol: 0.08, delay: tailDelay });
      }
    }
  }

  fever(on) {
    const next = !!on;
    const changed = next !== this.feverOn;
    this.feverOn = next;

    if (this.ctx && this.bgmBus && this.musicOn) {
      const target = this.feverOn ? this._bgmBaseGain * 1.18 : this._bgmBaseGain;
      this.bgmBus.gain.setTargetAtTime(target, this.ctx.currentTime, 0.15);
    }
    if (!this._ok() || !changed) return;

    if (this.feverOn) {
      this.duck(0.95);
      // Hype rising synth sweep + power chord!
      this._tone(261.63, 0.36, { type: 'sawtooth', vol: 0.14, slide: 2.0, filterFreq: 2400 });
      [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => {
        this._tone(f, 0.45, { type: 'triangle', vol: 0.14, delay: 0.06 + i * 0.045 });
      });
      this._noiseBurst(0.24, { freq: 3800, sweepTo: 7500, q: 1.2, vol: 0.12 });
    } else {
      // Gentle cool-down shimmer
      [880, 659.25, 523.25].forEach((f, i) => {
        this._tone(f, 0.25, { type: 'sine', vol: 0.09, delay: i * 0.06 });
      });
    }
  }

  boss() {
    if (!this._ok()) return;
    this.duck(1.2);
    // Dramatic boss entrance drums + brassy horn
    this._tone(110, 0.32, { type: 'sine', vol: 0.45, slide: 0.55 });
    this._tone(82.41, 0.48, { type: 'sine', vol: 0.5, slide: 0.5, delay: 0.22 });
    this._tone(146.83, 0.45, { type: 'sawtooth', vol: 0.14, filterFreq: 900, delay: 0.22 });
    this._tone(220.0, 0.5, { type: 'sawtooth', vol: 0.12, filterFreq: 1100, delay: 0.25 });
    this._noiseBurst(0.28, { freq: 500, q: 0.8, vol: 0.22, type: 'lowpass', delay: 0.22 });
  }

  bonus() {
    if (!this._ok()) return;
    this.duck(0.8);
    // Magical golden-orb harp glissando
    const notes = [659.25, 783.99, 987.77, 1318.5, 1567.98, 1975.53, 2637.02];
    notes.forEach((f, i) => {
      this._tone(f, 0.38, { type: 'sine', vol: 0.13, delay: i * 0.04 });
      this._tone(f * 1.5, 0.22, { type: 'triangle', vol: 0.04, delay: i * 0.04 + 0.01 });
    });
  }

  confetti() {
    if (!this._ok()) return;
    // Festive party popper + sparkle flutter
    this._tone(180, 0.09, { type: 'sine', vol: 0.34, slide: 2.2 });
    this._noiseBurst(0.14, { freq: 3200, sweepTo: 6500, q: 0.9, vol: 0.22, delay: 0.02 });
    [1046.5, 1318.5, 1567.98, 2093.0].forEach((f, i) => {
      this._tone(f, 0.26, { type: 'sine', vol: 0.08, delay: 0.05 + i * 0.045 });
    });
  }

  coin(step = -1) {
    if (!this._ok()) return;
    const now = performance.now();
    if (step >= 0) {
      this._coinStreak = step;
    } else if (now - this._lastCoin < 380) {
      this._coinStreak = Math.min(8, this._coinStreak + 1);
    } else {
      this._coinStreak = 0;
    }
    this._lastCoin = now;

    const mult = Math.pow(1.045, this._coinStreak);
    const f1 = 1318.5 * mult;
    const f2 = 1975.5 * mult;
    this._tone(f1, 0.1, { type: 'sine', vol: 0.15, attack: 0.003 });
    this._tone(f1 * 2, 0.08, { type: 'triangle', vol: 0.05, attack: 0.003 });
    this._tone(f2, 0.22, { type: 'sine', vol: 0.14, delay: 0.055, attack: 0.003 });
    this._tone(f2 * 1.5, 0.16, { type: 'triangle', vol: 0.04, delay: 0.06 });
  }

  buy() {
    if (!this._ok()) return;
    this._tone(440, 0.09, { type: 'triangle', vol: 0.22, slide: 1.8 });
    this._tone(659.25, 0.12, { type: 'sine', vol: 0.15, delay: 0.045 });
    this._tone(880, 0.18, { type: 'sine', vol: 0.16, delay: 0.09 });
  }

  nope() {
    if (!this._ok()) return;
    this._tone(210, 0.12, { type: 'triangle', vol: 0.18, slide: 0.72 });
    this._tone(160, 0.14, { type: 'triangle', vol: 0.14, slide: 0.78, delay: 0.08 });
  }

  click() {
    if (!this._ok()) return;
    this._tone(740, 0.045, { type: 'sine', vol: 0.13, slide: 1.15 });
  }

  goal() {
    if (!this._ok()) return;
    this.duck(0.9);
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      this._tone(f, 0.38, { type: 'triangle', vol: 0.16, delay: i * 0.075 });
      this._tone(f * 2, 0.24, { type: 'sine', vol: 0.05, delay: i * 0.075 });
    });
  }

  newGem() {
    if (!this._ok()) return;
    this.duck(1.0);
    [1046.5, 1318.5, 1567.98, 2093.0, 2637.02].forEach((f, i) => {
      this._tone(f, 0.48, { type: 'sine', vol: 0.12, delay: i * 0.05 });
      this._tone(f * 0.5, 0.35, { type: 'triangle', vol: 0.06, delay: i * 0.05 });
    });
  }

  roll() {
    if (!this._ok()) return;
    this._noiseBurst(0.32, { freq: 340, sweepTo: 180, q: 0.6, vol: 0.14, type: 'lowpass' });
    this._tone(110, 0.18, { type: 'sine', vol: 0.08, slide: 0.7 });
  }

  world() {
    if (!this._ok()) return;
    this.duck(1.4);
    [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      this._tone(f, 0.65, { type: 'triangle', vol: 0.15, delay: i * 0.1 });
      this._tone(f * 2, 0.45, { type: 'sine', vol: 0.05, delay: i * 0.1 + 0.02 });
    });
  }
}

export const sfx = new Sfx();
