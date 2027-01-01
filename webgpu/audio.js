// Zero-dependency Spatial Procedural WebAudio Engine for THE GRAND MASQUERADE (M10).
// Features:
// - 6-Gear Harmonic V8/V12 Ferrari & Twin-Turbo G-Class Engine Synth + Intake/Turbo Whine + Shift Backfire Pops
// - Lateral Drift Tire Screech (dual-resonance bandpass squeal coupled to Pure Blood car slip)
// - Distance-Attenuated Mediterranean Ocean Surf & Coastal Wind Stereo Bed (coupled to Pure Blood coastline distance)
// - Surface-Aware Footsteps (Beirut Asphalt / Coastal Limestone-Sand / Baalbek Travertine Stone)
// - Layered Punchy Firearms + Outdoor Mediterranean Limestone Slapback Reverb + Tactical Hit-Confirm & Car Door Thud
// - Subtle Atmospheric Levantine Noir Hijaz-Oud Score

export class CinemaAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.reverbIn = null;
    this.noiseBuf = null;

    // Multi-harmonic engine graph
    this.engOsc1 = null;
    this.engOsc2 = null;
    this.engSub = null;
    this.turboOsc = null;
    this.engFilter = null;
    this.engGain = null;
    this.turboGain = null;

    // Continuous spatial beds (tire screech + Mediterranean ocean surf + speed wind)
    this.screechFilter1 = null;
    this.screechFilter2 = null;
    this.screechGain = null;
    this.surfFilter = null;
    this.surfGain = null;
    this.windFilter = null;
    this.windGain = null;

    // Gearbox & cadence state
    this.gear = 1;
    this.rpm = 900;
    this.prevGear = 1;
    this.lastPopAt = 0;
    this.stepAccum = 0;
    this.stepSide = 0;
    this.musicTimer = null;
    this.scoreStep = 0;
    this.muted = false;
    this.state = { unlocked: false, rpm: 900, gear: 1, slip: 0, surf: 0, reverb: false };
  }

  _buildNoiseBuffer(ctx, secs = 3.0) {
    const len = Math.floor(ctx.sampleRate * secs);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        // Soft pink-tinted broadband noise for natural surf, wind & screech
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.22) * 1.45));
      }
    }
    return buf;
  }

  _makeSaturationCurve(amount = 18) {
    const n = 256;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
    }
    return curve;
  }

  unlock() {
    if (!this.ctx) {
      if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      this.ctx = ctx;

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 18;
      comp.ratio.value = 5;
      comp.attack.value = 0.004;
      comp.release.value = 0.14;

      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.72;
      this.master.connect(comp).connect(ctx.destination);

      // Outdoor Mediterranean Limestone Slapback Stereo Reverb Bus (74ms L / 119ms R!)
      this.reverbIn = ctx.createGain();
      this.reverbIn.gain.value = 0.34;
      const dL = ctx.createDelay(0.4); dL.delayTime.value = 0.074;
      const dR = ctx.createDelay(0.4); dR.delayTime.value = 0.119;
      const fbL = ctx.createGain(); fbL.gain.value = 0.28;
      const fbR = ctx.createGain(); fbR.gain.value = 0.26;
      const lpL = ctx.createBiquadFilter(); lpL.type = 'lowpass'; lpL.frequency.value = 2100;
      const lpR = ctx.createBiquadFilter(); lpR.type = 'lowpass'; lpR.frequency.value = 1850;
      const pL = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      const pR = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      if (pL) pL.pan.value = -0.65;
      if (pR) pR.pan.value = 0.65;

      this.reverbIn.connect(dL).connect(lpL);
      lpL.connect(fbL).connect(dR);
      this.reverbIn.connect(dR).connect(lpR);
      lpR.connect(fbR).connect(dL);
      if (pL && pR) {
        lpL.connect(pL).connect(this.master);
        lpR.connect(pR).connect(this.master);
      } else {
        lpL.connect(this.master);
        lpR.connect(this.master);
      }

      this.noiseBuf = this._buildNoiseBuffer(ctx, 3.0);

      // 1. 6-Gear Harmonic V8/V12 Engine Synthesizer + Soft Exhaust Overdrive + Turbo Whine
      const osc1 = ctx.createOscillator(); osc1.type = 'sawtooth'; osc1.frequency.value = 46;
      const osc2 = ctx.createOscillator(); osc2.type = 'sawtooth'; osc2.frequency.value = 92;
      const sub  = ctx.createOscillator(); sub.type  = 'triangle'; sub.frequency.value  = 23;
      const turbo = ctx.createOscillator(); turbo.type = 'sine'; turbo.frequency.value = 1100;

      const mix1 = ctx.createGain(); mix1.gain.value = 0.55;
      const mix2 = ctx.createGain(); mix2.gain.value = 0.34;
      const mixSub = ctx.createGain(); mixSub.gain.value = 0.42;
      const shaper = ctx.createWaveShaper(); shaper.curve = this._makeSaturationCurve(14);
      const engFlt = ctx.createBiquadFilter(); engFlt.type = 'lowpass'; engFlt.frequency.value = 260; engFlt.Q.value = 2.4;
      const engGain = ctx.createGain(); engGain.gain.value = 0.0001;
      const turboGain = ctx.createGain(); turboGain.gain.value = 0.0001;

      osc1.connect(mix1).connect(shaper);
      osc2.connect(mix2).connect(shaper);
      sub.connect(mixSub).connect(shaper);
      shaper.connect(engFlt).connect(engGain).connect(this.master);
      engGain.connect(this.reverbIn);
      turbo.connect(turboGain).connect(this.master);

      osc1.start(); osc2.start(); sub.start(); turbo.start();
      this.engOsc1 = osc1; this.engOsc2 = osc2; this.engSub = sub; this.turboOsc = turbo;
      this.engFilter = engFlt; this.engGain = engGain; this.turboGain = turboGain;

      // 2. Dual-Resonance Lateral Drift Tire Screech Loop
      const scrSrc = ctx.createBufferSource(); scrSrc.buffer = this.noiseBuf; scrSrc.loop = true;
      const sf1 = ctx.createBiquadFilter(); sf1.type = 'bandpass'; sf1.frequency.value = 960; sf1.Q.value = 7.5;
      const sf2 = ctx.createBiquadFilter(); sf2.type = 'bandpass'; sf2.frequency.value = 2180; sf2.Q.value = 9.0;
      const scrGain = ctx.createGain(); scrGain.gain.value = 0.0001;
      scrSrc.connect(sf1).connect(scrGain);
      scrSrc.connect(sf2).connect(scrGain);
      scrGain.connect(this.master);
      scrGain.connect(this.reverbIn);
      scrSrc.start();
      this.screechFilter1 = sf1; this.screechFilter2 = sf2; this.screechGain = scrGain;

      // 3. Mediterranean Ocean Surf Stereo Bed (LFO Wave Swell!)
      const surfSrc = ctx.createBufferSource(); surfSrc.buffer = this.noiseBuf; surfSrc.loop = true;
      const surfFlt = ctx.createBiquadFilter(); surfFlt.type = 'lowpass'; surfFlt.frequency.value = 460; surfFlt.Q.value = 1.2;
      const surfGain = ctx.createGain(); surfGain.gain.value = 0.0001;
      const surfLfo = ctx.createOscillator(); surfLfo.type = 'sine'; surfLfo.frequency.value = 0.14;
      const surfLfoDepth = ctx.createGain(); surfLfoDepth.gain.value = 190;
      surfLfo.connect(surfLfoDepth).connect(surfFlt.frequency);
      surfSrc.connect(surfFlt).connect(surfGain).connect(this.master);
      surfSrc.start(); surfLfo.start();
      this.surfFilter = surfFlt; this.surfGain = surfGain;

      // 4. High-Speed Corniche Wind Rush
      const wSrc = ctx.createBufferSource(); wSrc.buffer = this.noiseBuf; wSrc.loop = true;
      const wFlt = ctx.createBiquadFilter(); wFlt.type = 'bandpass'; wFlt.frequency.value = 540; wFlt.Q.value = 1.1;
      const wGain = ctx.createGain(); wGain.gain.value = 0.0001;
      wSrc.connect(wFlt).connect(wGain).connect(this.master);
      wSrc.start();
      this.windFilter = wFlt; this.windGain = wGain;

      this.state.unlocked = true;
      this.state.reverb = true;
      this._startScore();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.05);
    }
    return this.muted;
  }

  // Real-time spatial audio update driven directly by Pure Blood WASM simulation stats!
  updateSpatial(dt, inCar, carKind, speedKmh, nitro, slip01, backfireNow, walkSpeed, seaDistM, surfaceId) {
    // Update live telemetry snapshot even before audio unlock for diagnostics
    const normSpd = Math.min(1.35, Math.max(0, speedKmh / 210));
    const isFerrari = carKind === 2 || carKind === 4;
    const g = inCar ? Math.max(1, Math.min(6, Math.floor(speedKmh / 36) + 1)) : 1;
    const gearMin = (g - 1) * 34;
    const gearSpan = 42;
    const gearPos = inCar ? Math.max(0, Math.min(1, (speedKmh - gearMin) / gearSpan)) : 0;
    const redline = isFerrari ? 8800 : 6200;
    const rpm = inCar ? Math.round(950 + gearPos * (redline - 1800) + (nitro ? 1100 : 0)) : 0;
    const surfAmt = Math.max(0, Math.min(1, 1.0 - seaDistM / 220));
    this.gear = g;
    this.rpm = rpm;
    this.state = { unlocked: !!this.ctx, rpm, gear: g, slip: +slip01.toFixed(2), surf: +surfAmt.toFixed(2), reverb: !!this.reverbIn };

    if (!this.ctx || !this.engOsc1 || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;

    // 1. Mediterranean Coastal Surf Bed
    this.surfGain.gain.setTargetAtTime(0.004 + surfAmt * 0.068, t, 0.25);

    // 2. Engine, Gearbox Upshift Pop, Turbo Whine & Tire Screech
    if (!inCar) {
      this.engGain.gain.setTargetAtTime(0.0001, t, 0.14);
      this.turboGain.gain.setTargetAtTime(0.0001, t, 0.12);
      this.screechGain.gain.setTargetAtTime(0.0001, t, 0.08);
      this.windGain.gain.setTargetAtTime(0.002 + surfAmt * 0.012, t, 0.2);
      this.prevGear = 1;

      // 3. Surface-Aware On-Foot Footsteps synced to Pure Blood walk_speed!
      if (walkSpeed > 1.2) {
        const cadence = walkSpeed > 15 ? 3.2 : 2.15;
        this.stepAccum += dt * cadence;
        if (this.stepAccum >= 1.0) {
          this.stepAccum -= 1.0;
          this.stepSide = 1 - this.stepSide;
          this._playFootstep(surfaceId, walkSpeed > 15 ? 1.0 : 0.65);
        }
      } else {
        this.stepAccum = 0.65;
      }
      return;
    }

    // Harmonic frequencies: Ferrari flat-plane V8/V12 sings an octave higher than G-Class twin-turbo V8!
    const baseHz = isFerrari ? (38 + (rpm / 8800) * 185) : (29 + (rpm / 6200) * 112);
    const harmRatio = isFerrari ? 1.50 : 2.00; // 5th harmonic Italian exotic howl vs muscular V8 octave
    this.engOsc1.frequency.setTargetAtTime(baseHz, t, 0.045);
    this.engOsc2.frequency.setTargetAtTime(baseHz * harmRatio, t, 0.045);
    this.engSub.frequency.setTargetAtTime(baseHz * 0.5, t, 0.05);
    this.engFilter.frequency.setTargetAtTime(240 + (rpm / redline) * (isFerrari ? 1950 : 1050) + (nitro ? 550 : 0), t, 0.05);
    this.engGain.gain.setTargetAtTime(0.045 + Math.min(0.065, normSpd * 0.055) + (nitro ? 0.025 : 0), t, 0.06);

    // Subtle intake / turbo spool whine under hard throttle or Nitro
    this.turboOsc.frequency.setTargetAtTime(1250 + (rpm / redline) * 2600 + (nitro ? 900 : 0), t, 0.07);
    this.turboGain.gain.setTargetAtTime(nitro ? 0.018 : (normSpd > 0.45 ? 0.006 : 0.0001), t, 0.08);

    // Gearshift / Backfire exhaust crackle pop!
    if ((g !== this.prevGear || backfireNow) && t - this.lastPopAt > 0.24 && speedKmh > 25) {
      this.lastPopAt = t;
      this.playExhaustPop(nitro || backfireNow);
    }
    this.prevGear = g;

    // Tire Screech on Lateral Drift Slip
    const sq = Math.max(0, slip01 - 0.18) / 0.82;
    this.screechFilter1.frequency.setTargetAtTime(840 + sq * 340 + normSpd * 180, t, 0.04);
    this.screechFilter2.frequency.setTargetAtTime(1920 + sq * 560, t, 0.04);
    this.screechGain.gain.setTargetAtTime(sq > 0.02 ? (0.012 + sq * 0.085) : 0.0001, t, 0.05);

    // High-speed wind rush
    const windAmt = Math.max(0, (speedKmh - 65) / 170);
    this.windFilter.frequency.setTargetAtTime(420 + windAmt * 980, t, 0.12);
    this.windGain.gain.setTargetAtTime(0.001 + windAmt * 0.055, t, 0.12);
  }

  // Backward-compatible shim if anything calls old signature
  updateEngine(inCar, speedRatio, nitro) {
    this.updateSpatial(0.016, inCar, 2, speedRatio * 220, nitro, 0, false, 0, 80, 0);
  }

  _playFootstep(surfaceId, intensity) {
    if (!this.ctx || this.muted) return;
    // 0 = Beirut Asphalt, 1 = Coastal Sand / Limestone Promenade, 2 = Baalbek Stone/Gravel
    const cutoff = surfaceId === 1 ? 1250 : surfaceId === 2 ? 2450 : 1700;
    const pitch = (surfaceId === 2 ? 155 : surfaceId === 1 ? 92 : 118) * (this.stepSide ? 1.06 : 0.94);
    this._noise(surfaceId === 1 ? 0.075 : 0.048, cutoff, 0.042 * intensity, false);
    this._tone(pitch, 42, 0.045, 'triangle', 0.045 * intensity, 0, false);
  }

  playExhaustPop(heavy = false) {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    this._noise(heavy ? 0.11 : 0.07, 980, heavy ? 0.16 : 0.10, true);
    this._tone(heavy ? 135 : 165, 44, heavy ? 0.09 : 0.06, 'sawtooth', heavy ? 0.11 : 0.07, 0, true);
  }

  playCarDoor() {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    this._tone(115, 36, 0.11, 'sine', 0.18, 0, false);
    this._noise(0.06, 620, 0.11, false);
  }

  playHitConfirm() {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    this._tone(1680, 920, 0.038, 'triangle', 0.09, 0, false);
  }

  _startScore() {
    if (this.musicTimer) return;
    const hijaz = [146.83, 155.56, 185.0, 196.0, 220.0, 233.08, 277.18, 293.66];
    const motif = [0, 2, 4, 3, 2, 1, 0, 4, 5, 4, 2, 1, 0, 7, 5, 4];
    this.musicTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
      const idx = this.scoreStep % motif.length;
      const now = this.ctx.currentTime;
      if (idx % 4 === 0) {
        const sub = this.ctx.createOscillator();
        const sg = this.ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(idx === 8 ? 55.0 : 73.42, now);
        sg.gain.setValueAtTime(0.001, now);
        sg.gain.linearRampToValueAtTime(0.055, now + 0.08);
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
        f.frequency.setValueAtTime(1200, now);
        f.frequency.exponentialRampToValueAtTime(240, now + 0.55);
        g.gain.setValueAtTime(0.032, now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.58);
        o.connect(f).connect(g).connect(this.master);
        g.connect(this.reverbIn);
        o.start(now); o.stop(now + 0.6);
      }
      this.scoreStep += 1;
    }, 360);
  }

  _tone(f0, f1, dur, type = 'sine', gain = 0.14, delay = 0, useReverb = false) {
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
    if (useReverb && this.reverbIn) g.connect(this.reverbIn);
    o.start(t); o.stop(t + dur + 0.02);
  }

  _noise(dur, cutoff, gainVal, useReverb = true) {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.35);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass'; flt.frequency.value = cutoff;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainVal, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0008, this.ctx.currentTime + dur);
    src.connect(flt).connect(g).connect(this.master);
    if (useReverb && this.reverbIn) g.connect(this.reverbIn);
    src.start();
  }

  // Layered Punchy Firearms + Outdoor Limestone Slapback Reverb!
  playWeapon(w) {
    if (w === 2 || w === 6) {
      // Pump / Auto Shotgun: sub chest thump + broadband blast + mechanical rack
      this._noise(0.24, 1450, 0.30, true);
      this._tone(165, 34, 0.20, 'sawtooth', 0.24, 0, true);
      this._tone(880, 320, 0.045, 'square', 0.06, 0.09, false);
    } else if (w === 5) {
      // SVD Sniper: supersonic crack + deep canyon tail
      this._noise(0.26, 5600, 0.28, true);
      this._tone(1650, 125, 0.22, 'sawtooth', 0.22, 0, true);
      this._tone(130, 36, 0.18, 'sine', 0.20, 0, true);
    } else if (w === 9) {
      // RPG-7: rocket whoosh + ignition thump
      this._noise(0.38, 1800, 0.26, true);
      this._tone(185, 560, 0.34, 'sawtooth', 0.16, 0, true);
    } else if (w === 3 || w === 7) {
      // AK-47 / PKM: crisp supersonic snap + heavy bolt punch
      this._noise(0.11, 2400, 0.22, true);
      this._tone(310, 74, 0.095, 'sawtooth', 0.18, 0, true);
      this._tone(1420, 520, 0.028, 'triangle', 0.08, 0, false);
    } else {
      // 9mm / MP5: tight crack + brass ping
      this._noise(0.065, 3400, 0.16, true);
      this._tone(560, 155, 0.06, 'triangle', 0.14, 0, true);
    }
  }

  playExplosion() {
    this._noise(0.72, 540, 0.44, true);
    this._tone(125, 22, 0.62, 'sine', 0.44, 0, true);
    this._noise(0.32, 1800, 0.18, true);
  }
  playSirenBlip() { this._tone(660, 960, 0.24, 'sine', 0.07, 0, true); this._tone(960, 660, 0.24, 'sine', 0.07, 0.24, true); }
  playMissionClear() { this._tone(293.66, 293.66, 0.25, 'triangle', 0.16, 0, true); this._tone(440, 440, 0.3, 'triangle', 0.18, 0.16, true); this._tone(587.33, 587.33, 0.5, 'sine', 0.20, 0.34, true); }
  playCutsceneSting() { this._tone(146.83, 73.42, 0.8, 'sawtooth', 0.13, 0, true); }
  playCrash(intensity = 0.85) {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const k = Math.max(0.35, Math.min(1.2, intensity));
    // Heavy steel crunch + chassis thud + glass/metal scrape
    this._noise(0.28, 1250, 0.34 * k, true);
    this._tone(112, 28, 0.24, 'sawtooth', 0.28 * k, 0, true);
    this._noise(0.16, 4200, 0.14 * k, false);
    this._tone(540, 190, 0.09, 'square', 0.08 * k, 0.03, false);
  }
  playClueUnlock() {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    // Lebanese noir Hijaz brass/oud discovery chord
    this._tone(220.0, 220.0, 0.32, 'triangle', 0.14, 0, true);
    this._tone(277.18, 277.18, 0.38, 'triangle', 0.15, 0.11, true);
    this._tone(329.63, 329.63, 0.55, 'sine', 0.17, 0.22, true);
  }
  playHorn() {
    this._tone(415, 415, 0.28, 'sawtooth', 0.11, 0, true);
    this._tone(523, 523, 0.28, 'sawtooth', 0.10, 0, true);
  }
  playReload() {
    this._tone(240, 180, 0.07, 'square', 0.09, 0, true);
    this._tone(520, 740, 0.08, 'triangle', 0.11, 0.14, true);
  }
  playRadioBeep() {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    // Encrypted VHF squelch chirp (Benefactor / Darak radio)
    this._tone(1480, 1520, 0.045, 'sine', 0.08, 0, false);
    this._tone(1120, 1100, 0.055, 'sine', 0.07, 0.05, false);
    this._noise(0.05, 2800, 0.04, false);
  }
}
