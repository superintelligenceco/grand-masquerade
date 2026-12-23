// Zero-dependency procedural Web Audio engine for THE GRAND MASQUERADE.
// Levantine Noir Hijaz-Oud score + vehicle RPM + Darak sirens + 10 distinct firearms & RPG blasts.

export class CinemaAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.musicTimer = null;
    this.step = 0;
    this.muted = false;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.68;
      this.master.connect(this.ctx.destination);
      const osc = this.ctx.createOscillator();
      const flt = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 50;
      flt.type = 'lowpass';
      flt.frequency.value = 170;
      gain.gain.value = 0.0001;
      osc.connect(flt).connect(gain).connect(this.master);
      osc.start();
      this.engineOsc = osc;
      this.engineGain = gain;
      this._startScore();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.68, this.ctx.currentTime, 0.05);
    }
    return this.muted;
  }

  updateEngine(inCar, speedRatio, nitro) {
    if (!this.ctx || !this.engineOsc || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    if (!inCar) { this.engineGain.gain.setTargetAtTime(0.0001, t, 0.12); return; }
    this.engineOsc.frequency.setTargetAtTime(48 + Math.min(1.4, speedRatio) * 115 + (nitro ? 40 : 0), t, 0.08);
    this.engineGain.gain.setTargetAtTime(0.05 + Math.min(0.05, speedRatio * 0.045), t, 0.08);
  }

  _startScore() {
    if (this.musicTimer) return;
    const hijaz = [146.83, 155.56, 185.0, 196.0, 220.0, 233.08, 277.18, 293.66];
    const motif = [0, 2, 4, 3, 2, 1, 0, 4, 5, 4, 2, 1, 0, 7, 5, 4];
    this.musicTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
      const idx = this.step % motif.length;
      const now = this.ctx.currentTime;
      if (idx % 4 === 0) {
        const sub = this.ctx.createOscillator();
        const sg = this.ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(idx === 8 ? 55.0 : 73.42, now);
        sg.gain.setValueAtTime(0.001, now);
        sg.gain.linearRampToValueAtTime(0.085, now + 0.06);
        sg.gain.exponentialRampToValueAtTime(0.0008, now + 1.3);
        sub.connect(sg).connect(this.master);
        sub.start(now); sub.stop(now + 1.35);
      }
      if (idx % 2 === 0) {
        const o = this.ctx.createOscillator();
        const f = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(hijaz[motif[idx]], now);
        f.type = 'lowpass';
        f.frequency.setValueAtTime(1350, now);
        f.frequency.exponentialRampToValueAtTime(260, now + 0.55);
        g.gain.setValueAtTime(0.045, now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.58);
        o.connect(f).connect(g).connect(this.master);
        o.start(now); o.stop(now + 0.6);
      }
      this.step += 1;
    }, 340);
  }

  _tone(f0, f1, dur, type = 'sine', gain = 0.14, delay = 0) {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  _noise(dur, cutoff, gainVal) {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass'; flt.frequency.value = cutoff;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainVal, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0008, this.ctx.currentTime + dur);
    src.connect(flt).connect(g).connect(this.master);
    src.start();
  }

  playWeapon(w) {
    if (w === 2 || w === 6) { this._noise(0.22, 1100, 0.28); this._tone(160, 38, 0.18, 'sawtooth', 0.22); }
    else if (w === 5) { this._noise(0.20, 5200, 0.26); this._tone(1450, 140, 0.20, 'sawtooth', 0.20); }
    else if (w === 9) { this._noise(0.35, 1500, 0.24); this._tone(190, 520, 0.30, 'sawtooth', 0.14); }
    else if (w === 3 || w === 7) { this._noise(0.09, 1950, 0.20); this._tone(280, 82, 0.085, 'sawtooth', 0.15); }
    else { this._noise(0.05, 3000, 0.14); this._tone(520, 160, 0.055, 'triangle', 0.12); }
  }
  playExplosion() { this._noise(0.62, 480, 0.42); this._tone(120, 24, 0.56, 'sine', 0.40); }
  playSirenBlip() { this._tone(660, 960, 0.24, 'sine', 0.07); this._tone(960, 660, 0.24, 'sine', 0.07, 0.24); }
  playMissionClear() { this._tone(293.66, 293.66, 0.25, 'triangle', 0.16); this._tone(440, 440, 0.3, 'triangle', 0.18, 0.16); this._tone(587.33, 587.33, 0.5, 'sine', 0.20, 0.34); }
  playCutsceneSting() { this._tone(146.83, 73.42, 0.8, 'sawtooth', 0.13); }
}
