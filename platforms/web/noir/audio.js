// THE GRAND MASQUERADE — Synthesized Mediterranean Noir Audio & Voice Cast
// Zero external MP3 bloat, zero autoplay warnings (strictly unlocked on user click/key).

export class NoirAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.voicesOn = !(typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window));
    this.musicTimer = null;
    this.musicStep = 0;
    this.engineOsc = null;
    this.engineGain = null;
    this.voices = [];
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const loadV = () => {
        try { this.voices = window.speechSynthesis.getVoices() || []; } catch (_) {}
      };
      loadV();
      try { window.speechSynthesis.onvoiceschanged = loadV; } catch (_) {}
    }
  }

  unlock() {
    try {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.34;
      this.master.connect(this.ctx.destination);
      this._startAmbientBed();
      this._initEngine();
    } catch (_) {
      // Never allow restricted WebAudio policies to interrupt touch/keyboard input!
    }
  }

  setMuted(m) {
    this.muted = !!m;
    try {
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.34, this.ctx.currentTime, 0.06);
      }
      if (this.muted && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch (_) {}
  }

  _initEngine() {
    if (!this.ctx || !this.master) return;
    try {
      const osc = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 54;
      filt.type = 'lowpass';
      filt.frequency.value = 180;
      gain.gain.value = 0.0;
      osc.connect(filt);
      filt.connect(gain);
      gain.connect(this.master);
      osc.start();
      this.engineOsc = osc;
      this.engineGain = gain;
    } catch (_) {}
  }

  updateDriving(inCar, speedKmh, driftAmt) {
    if (!this.ctx || !this.engineGain || !this.engineOsc || this.muted) return;
    try {
      const now = this.ctx.currentTime;
      if (inCar >= 0) {
        const targetFreq = 46 + Math.min(speedKmh, 150) * 1.15;
        const targetGain = 0.045 + Math.min(speedKmh / 140, 1) * 0.075;
        this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.08);
        this.engineGain.gain.setTargetAtTime(targetGain, now, 0.08);
        if (driftAmt > 0.55 && Math.random() < 0.14) {
          this._playScreech(driftAmt);
        }
      } else {
        this.engineGain.gain.setTargetAtTime(0.0, now, 0.12);
      }
    } catch (_) {}
  }

  _playScreech(intensity) {
    if (!this.ctx || !this.master || this.muted) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(760 + Math.random() * 140, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
      g.gain.setValueAtTime(0.03 * intensity, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.16);
    } catch (_) {}
  }

  // Moody Beirut Noir Oud/Guitar Arpeggio (D Hijaz / Phrygian Dominant)
  _startAmbientBed() {
    if (this.musicTimer) return;
    const scale = [146.83, 155.56, 185.00, 196.00, 220.00, 233.08, 277.18, 293.66]; // D Hijaz
    const pattern = [0, 4, 2, 3, 5, 4, 1, 0, 0, 7, 5, 4, 3, 2, 1, 0];
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.master || this.muted || this.ctx.state !== 'running') return;
      try {
        const now = this.ctx.currentTime;
        const idx = pattern[this.musicStep % pattern.length];
        const freq = scale[idx];

        const osc = this.ctx.createOscillator();
        const filt = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        filt.type = 'lowpass';
        filt.frequency.setValueAtTime(1100, now);
        filt.frequency.exponentialRampToValueAtTime(260, now + 0.9);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.075, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
        osc.connect(filt);
        filt.connect(g);
        g.connect(this.master);
        osc.start(now);
        osc.stop(now + 1.2);

        if (this.musicStep % 4 === 0) {
          const b = this.ctx.createOscillator();
          const bg = this.ctx.createGain();
          b.type = 'sine';
          b.frequency.setValueAtTime(this.musicStep % 8 === 0 ? 73.42 : 55.0, now);
          bg.gain.setValueAtTime(0.001, now);
          bg.gain.linearRampToValueAtTime(0.11, now + 0.05);
          bg.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);
          b.connect(bg);
          bg.connect(this.master);
          b.start(now);
          b.stop(now + 1.85);
        }
        this.musicStep++;
      } catch (_) {}
    }, 680);
  }

  playClick() {
    if (!this.ctx || !this.master || this.muted) return;
    try {
      const now = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(520, now);
      o.frequency.exponentialRampToValueAtTime(280, now + 0.06);
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
      o.connect(g);
      g.connect(this.master);
      o.start(now);
      o.stop(now + 0.08);
    } catch (_) {}
  }

  playClueChime() {
    if (!this.ctx || !this.master || this.muted) return;
    try {
      const now = this.ctx.currentTime;
      [392.0, 493.88, 587.33].forEach((f, i) => {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(f, now + i * 0.09);
        g.gain.setValueAtTime(0.001, now + i * 0.09);
        g.gain.linearRampToValueAtTime(0.11, now + i * 0.09 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 0.65);
        o.connect(g);
        g.connect(this.master);
        o.start(now + i * 0.09);
        o.stop(now + i * 0.09 + 0.7);
      });
    } catch (_) {}
  }

  playCrash(strength = 0.6) {
    if (!this.ctx || !this.master || this.muted) return;
    try {
      const now = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(110, now);
      o.frequency.exponentialRampToValueAtTime(28, now + 0.24);
      g.gain.setValueAtTime(0.22 * strength, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
      o.connect(g);
      g.connect(this.master);
      o.start(now);
      o.stop(now + 0.28);
    } catch (_) {}
  }

  speak(speaker, text) {
    if (this.muted || !this.voicesOn || !text) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    try {
      window.speechSynthesis.cancel();
      const clean = text.replace(/\([^)]*\)/g, '').trim();
      if (!clean) return;
      const u = new SpeechSynthesisUtterance(clean);
      u.pitch = speaker?.pitch ?? 1.0;
      u.rate = speaker?.rate ?? 1.0;
      u.volume = 0.72;
      if (this.voices.length) {
        const en = this.voices.filter(v => /^en/i.test(v.lang));
        const pick = speaker?.female
          ? (en.find(v => /female|samantha|victoria|karen|zira|google uk english female/i.test(v.name)) || en[0])
          : (en.find(v => /male|daniel|alex|david|google uk english male/i.test(v.name)) || en[0]);
        if (pick) u.voice = pick;
      }
      window.speechSynthesis.speak(u);
    } catch (_) {}
  }

  stopSpeech() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
  }
}
