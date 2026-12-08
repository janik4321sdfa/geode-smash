// Geode Smash Tycoon - procedural sound (Web Audio, no files)

class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this._noise = null;
    this._lastHit = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.55;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      this.master.connect(comp);
      comp.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 0.6;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this._noise = buf;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.55, this.ctx.currentTime, 0.02);
  }

  _ok() {
    return this.ctx && !this.muted && this.ctx.state === 'running';
  }

  _tone(freq, dur, { type = 'sine', vol = 0.3, attack = 0.005, slide = 0, delay = 0 } = {}) {
    const c = this.ctx;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  _noiseBurst(dur, { freq = 1200, q = 0.8, vol = 0.3, type = 'bandpass', delay = 0 } = {}) {
    const c = this.ctx;
    const t = c.currentTime + delay;
    const s = c.createBufferSource();
    s.buffer = this._noise;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(this.master);
    s.start(t);
    s.stop(t + dur + 0.05);
  }

  hit(power = 1) {
    if (!this._ok()) return;
    const now = performance.now();
    if (now - this._lastHit < 35) return;
    this._lastHit = now;
    const p = 0.9 + Math.random() * 0.25;
    this._tone(150 * p, 0.12, { type: 'triangle', vol: 0.35, slide: 0.45 });
    this._noiseBurst(0.08, { freq: 2600 * p, q: 1.2, vol: 0.22 * Math.min(1.4, power) });
    this._noiseBurst(0.05, { freq: 6000, q: 2, vol: 0.08 });
  }

  robotHit() {
    if (!this._ok()) return;
    this._tone(320, 0.06, { type: 'square', vol: 0.05, slide: 0.6 });
    this._noiseBurst(0.05, { freq: 3400, q: 1.5, vol: 0.1 });
  }

  crack(rarity = 0, gold = false) {
    if (!this._ok()) return;
    this._noiseBurst(0.35, { freq: 900, q: 0.6, vol: 0.45, type: 'lowpass' });
    this._tone(90, 0.3, { type: 'sine', vol: 0.4, slide: 0.5 });
    // shimmer arpeggio, longer and higher for rarer gems
    const base = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568, 2093];
    const n = Math.min(7, 3 + rarity);
    for (let i = 0; i < n; i++) {
      this._tone(base[i] * (gold ? 1.0595 : 1), 0.5, { type: 'sine', vol: 0.12, delay: 0.08 + i * 0.06 });
      this._tone(base[i] * 2, 0.3, { type: 'triangle', vol: 0.03, delay: 0.08 + i * 0.06 });
    }
    if (rarity >= 4) {
      this._tone(2093, 1.2, { type: 'sine', vol: 0.08, delay: 0.55 });
      this._tone(2637, 1.2, { type: 'sine', vol: 0.06, delay: 0.62 });
    }
  }

  coin() {
    if (!this._ok()) return;
    this._tone(1567.98, 0.09, { type: 'square', vol: 0.05 });
    this._tone(2093, 0.2, { type: 'square', vol: 0.05, delay: 0.07 });
  }

  buy() {
    if (!this._ok()) return;
    this._tone(440, 0.08, { type: 'triangle', vol: 0.2, slide: 2 });
    this._tone(880, 0.12, { type: 'sine', vol: 0.12, delay: 0.06 });
  }

  nope() {
    if (!this._ok()) return;
    this._tone(200, 0.15, { type: 'triangle', vol: 0.15, slide: 0.7 });
  }

  click() {
    if (!this._ok()) return;
    this._tone(700, 0.04, { type: 'sine', vol: 0.12 });
  }

  goal() {
    if (!this._ok()) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this._tone(f, 0.35, { type: 'triangle', vol: 0.16, delay: i * 0.09 });
    });
  }

  newGem() {
    if (!this._ok()) return;
    [1046.5, 1318.5, 1568, 2093, 2637].forEach((f, i) => {
      this._tone(f, 0.4, { type: 'sine', vol: 0.1, delay: i * 0.05 });
    });
  }

  roll() {
    if (!this._ok()) return;
    this._noiseBurst(0.35, { freq: 300, q: 0.5, vol: 0.12, type: 'lowpass' });
  }

  world() {
    if (!this._ok()) return;
    [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this._tone(f, 0.6, { type: 'triangle', vol: 0.14, delay: i * 0.12 });
    });
  }
}

export const sfx = new Sfx();
