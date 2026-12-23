// Cinema-grade procedural Web Audio engine for THE GRAND MASQUERADE.
// Synthesizes a dynamic Levantine Noir score (Hijaz-scale Oud arpeggio + sub-bass pulse),
// vehicle RPM engine rumble, Darak dual-tone sirens, and all 10 distinct firearms + RPG blasts.

export class CinemaAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.musicTimer = null;
    this.step = 0;
    this.intensity = 0; // 0 = explore, 1 = combat/chase
    this.muted = false;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.72;
      this.master.connect(this.ctx.destination);
      this._initEngineLoop();
      this._startNoirScore();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.05);
    }
    return this.muted;
  }

  _initEngineLoop() {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const flt = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 52;
    flt.type = 'lowpass';
    flt.frequency.value = 180;
    gain.gain.value = 0.0001;
    osc.connect(flt).connect(gain).connect(this.master);
    osc.start();
    this.engineOsc = osc;
    this.engineGain = gain;
  }

  updateEngine(inCar, speedRatio, nitro = false) {
    if (!this.ctx || !this.engineOsc || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    if (!inCar) {
      this.engineGain.gain.setTargetAtTime(0.0001, t, 0.12);
      return;
    }
    const freq = 48 + Math.min(1.4, speedRatio) * 115 + (nitro ? 42 : 0);
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.08);
    this.engineGain.gain.setTargetAtTime(0.055 + Math.min(0.06, speedRatio * 0.05), t, 0.08);
  }

  _startNoirScore() {
    if (this.musicTimer) return;
    // D Hijaz scale frequencies (authentic Levant / Beirut noir atmosphere: D, Eb, F#, G, A, Bb, C#, D)
    const hijaz = [146.83, 155.56, 185.0, 196.0, 220.0, 233.08, 277.18, 293.66, 311.13, 370.0];
    const motif = [0, 2, 4, 3, 2, 1, 0, 4, 5, 4, 2, 1, 0, 7, 5, 4];
    this.musicTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
      const idx = this.step % motif.length;
      const now = this.ctx.currentTime;

      // Deep cinematic sub-bass pulse on every 4th beat
      if (idx % 4 === 0) {
        const sub = this.ctx.createOscillator();
        const sg = this.ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(idx === 8 ? 55.0 : 73.42, now);
        sg.gain.setValueAtTime(0.001, now);
        sg.gain.linearRampToValueAtTime(0.09 + this.intensity * 0.06, now + 0.06);
        sg.gain.exponentialRampToValueAtTime(0.0008, now + 1.35);
        sub.connect(sg).connect(this.master);
        sub.start(now);
        sub.stop(now + 1.4);
      }

      // Plucked Hijaz Oud note
      if (idx % 2 === 0 || this.intensity > 0.35) {
        const freq = hijaz[motif[idx]];
        const o = this.ctx.createOscillator();
        const f = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(freq * (this.intensity > 0.5 ? 2 : 1), now);
        f.type = 'lowpass';
        f.frequency.setValueAtTime(1400, now);
        f.frequency.exponentialRampToValueAtTime(280, now + 0.55);
        g.gain.setValueAtTime(0.045 + this.intensity * 0.025, now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.6);
        o.connect(f).connect(g).connect(this.master);
        o.start(now);
        o.stop(now + 0.62);
      }

      // Combat percussion pulse when wanted / fighting
      if (this.intensity > 0.35 && idx % 2 === 1) {
        this._noise(0.05, 850, 0.055 * this.intensity);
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
    o.start(t);
    o.stop(t + dur + 0.02);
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
    flt.type = 'lowpass';
    flt.frequency.value = cutoff;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainVal, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0008, this.ctx.currentTime + dur);
    src.connect(flt).connect(g).connect(this.master);
    src.start();
  }

  playWeapon(weaponIdx) {
    switch (weaponIdx) {
      case 0: // 9mm Pistol
        this._noise(0.06, 2400, 0.16);
        this._tone(420, 120, 0.06, 'triangle', 0.14);
        break;
      case 1: // MP5 SMG
        this._noise(0.045, 3600, 0.11);
        this._tone(680, 210, 0.045, 'square', 0.08);
        break;
      case 2: // Pump Shotgun
      case 6: // Auto Shotgun
        this._noise(0.22, 1100, 0.30);
        this._tone(160, 38, 0.18, 'sawtooth', 0.24);
        break;
      case 3: // AK-47
      case 7: // PKM LMG
        this._noise(0.09, 1950, 0.22);
        this._tone(280, 82, 0.085, 'sawtooth', 0.16);
        break;
      case 4: // Frag Grenade throw
        this._tone(320, 560, 0.09, 'sine', 0.08);
        break;
      case 5: // SVD Sniper
        this._noise(0.20, 5200, 0.28);
        this._tone(1450, 140, 0.20, 'sawtooth', 0.22);
        break;
      case 8: // M79 Thumper
        this._tone(210, 62, 0.16, 'sine', 0.26);
        this._noise(0.14, 700, 0.18);
        break;
      case 9: // RPG-7 Launch whoosh
        this._noise(0.36, 1500, 0.25);
        this._tone(190, 520, 0.32, 'sawtooth', 0.15);
        break;
    }
  }

  playExplosion() {
    this._noise(0.65, 480, 0.44);
    this._tone(120, 24, 0.58, 'sine', 0.42);
  }

  playSirenBlip() {
    this._tone(660, 960, 0.26, 'sine', 0.07);
    this._tone(960, 660, 0.26, 'sine', 0.07, 0.26);
  }

  playMissionClear() {
    this._tone(293.66, 293.66, 0.28, 'triangle', 0.16, 0.0);
    this._tone(370.0, 370.0, 0.28, 'triangle', 0.16, 0.14);
    this._tone(440.0, 440.0, 0.35, 'triangle', 0.18, 0.28);
    this._tone(587.33, 587.33, 0.55, 'sine', 0.20, 0.44);
  }

  playCutsceneSting() {
    this._tone(146.83, 73.42, 0.85, 'sawtooth', 0.14);
    this._tone(220.0, 185.0, 0.75, 'triangle', 0.10, 0.08);
  }
}
