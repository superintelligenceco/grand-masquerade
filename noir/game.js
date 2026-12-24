// THE GRAND MASQUERADE (v1.5 Mobile-First 60FPS Edition (Bulletproof Touch + Floating Stick + Keyboard))
// Pure-Blood WASM Host + Mobile Thumbstick & Tap-to-Walk/Talk + Dirty-Checked HUD + Zero Idle GPU Burn

import { CAST, CLUES, CHAPTERS, DIALOGUES, SWAP_BANTER, CRASH_BANTER, AMBIENT_BANTER } from './story.js?v=36';
import { NoirRenderer } from './renderer.js?v=36';
import { NoirAudio } from './audio.js?v=36';

const NACT_SWAP_DUO      = 1;
const NACT_TOGGLE_CAR    = 2;
const NACT_SET_PAUSED    = 3;
const NACT_ADVANCE_STORY = 4;
const NACT_ADD_CLUE      = 5;
const NACT_ADD_BOND      = 6;
const NACT_ADD_HEAT      = 7;
const NACT_ADD_TRUST     = 8;
const NACT_SET_TOD       = 9;
const NACT_SET_WANTED    = 10;
const NACT_TELEPORT_CH   = 11;
const NACT_RESET         = 12;

const STATE_FLOATS = 192;
const NPC_META = [
  { name: 'UNCLE FADI',       portrait: 'assets/noir/portrait_fadi.webp?v=36' },
  { name: 'ELIYA GOLDRATT',   portrait: 'assets/noir/portrait_goldratt.webp?v=36' },
  { name: 'NADIA HADDAD',     portrait: 'assets/noir/portrait_nadia.webp?v=36' },
  { name: 'CAPT. TARIQ',      portrait: 'assets/noir/portrait_tariq.webp?v=36' },
  { name: 'KARIM THE TAILOR', portrait: 'assets/noir/portrait_karim.webp?v=36' },
];

const $ = (id) => document.getElementById(id);

class MasqueradeApp {
  constructor() {
    this.canvas = $('world-canvas');
    this.renderer = new NoirRenderer(this.canvas);
    this.audio = new NoirAudio();
    this.wasm = null;
    this.handle = 0n;
    this.statePtr = 0;
    this.state = new Float32Array(STATE_FLOATS);

    this.mode = 'title';
    this.dossierOpen = false;
    this.keys = 0;
    this.touchKeys = 0; // Sprint / Nitro / Drift held via mobile thumb buttons
    this.joyX = 0;
    this.joyY = 0;
    this.tapTarget = null; // { type: 'ground'|'npc'|'car', id, x, y }
    this.lastTime = 0;
    this.swapIdx = 0;
    this.crashIdx = 0;
    this.ambientIdx = 0;
    this.crashCooldown = 0;
    this.ambientTimer = 18;

    this.dlg = null;
    this.dlgNodeId = null;
    this.dlgPrev = null;
    this.dlgLeft = 'TONY';
    this.dlgRight = 'ALI';
    this.banterTimers = [];

    // Dirty-check HUD cache so mobile DOM is NEVER touched unless values actually change!
    this._hud = {};
    // Rolling frame-render telemetry (ms)
    this._perfSamples = [];

    this._bindEvents();
    this._boot();
  }

  async _boot() {
    const progBar = $('load-fill');
    const progTxt = $('load-txt');
    try {
      const [wasmRes] = await Promise.all([
        this._loadBloodWasm(),
        this.renderer.loadAssets((p) => {
          if (progBar) progBar.style.width = `${Math.round(p * 100)}%`;
        }),
      ]);
      this.wasm = wasmRes;
      this.handle = this.wasm.noir_init();
      this.statePtr = this.wasm.blood_alloc(STATE_FLOATS * 4, 16) >>> 0;
      this._pullState();

      if (progTxt) progTxt.textContent = 'READY TO PLAY';
      $('btn-start-story').disabled = false;
      $('btn-start-roam').disabled = false;
      $('load-wrap').classList.add('ready');

      window.__noir = {
        mode: () => this.mode,
        state: () => Array.from(this.state.slice(0, 32)),
        act: (cmd, arg = 0) => this._act(cmd, arg),
        openDialogue: (id) => this.openDialogue(id),
        swap: () => this._swapDuo(),
        talk: () => this._triggerInteract(),
        debugHitboxes: (on) => { this.renderer.debugHitboxes = !!on; this.renderer.render(this.state, 0.016); return this.renderer.debugHitboxes; },
        enterWorld: () => {
          $('title-screen').classList.add('hidden');
          $('dialogue-stage').classList.add('hidden');
          $('hud').classList.remove('hidden');
          this.dlg = null;
          this.mode = 'play';
          this._act(NACT_SET_PAUSED, 0);
          this.renderer.render(this.state, 0.016);
        },
        perf: () => {
          const s = this._perfSamples;
          if (!s.length) return { avgRenderMs: 0, maxRenderMs: 0, samples: 0, dpr: this.renderer.dpr };
          const avg = s.reduce((a, b) => a + b, 0) / s.length;
          const mx = Math.max(...s);
          return { avgRenderMs: Math.round(avg * 100) / 100, maxRenderMs: Math.round(mx * 100) / 100, samples: s.length, dpr: this.renderer.dpr };
        },
      };

      this.lastTime = performance.now();
      requestAnimationFrame((t) => this._frame(t));
    } catch (err) {
      if (progTxt) progTxt.textContent = `BOOT ERROR: ${err.message || err}`;
      console.error(err);
    }
  }

  async _loadBloodWasm() {
    const resp = await fetch('surface.wasm?v=36');
    if (!resp.ok) throw new Error(`Failed to fetch surface.wasm (${resp.status})`);
    const bytes = await resp.arrayBuffer();
    const decoder = new TextDecoder();
    let mem = null;
    const imports = {
      env: {
        blood_abort: () => { throw new Error('Blood WASM abort'); },
        blood_write: (_fd, ptr, len) => {
          if (mem) console.log(decoder.decode(new Uint8Array(mem.buffer, ptr, len)));
          return len;
        },
        blood_print: (_ptr, _len) => {},
        blood_now_ns: () => BigInt(Math.floor(performance.now() * 1e6)),
      },
    };
    const mod = await WebAssembly.compile(bytes);
    const needed = WebAssembly.Module.imports(mod);
    for (const imp of needed) {
      if (!imports[imp.module]) imports[imp.module] = {};
      if (!(imp.name in imports[imp.module])) imports[imp.module][imp.name] = () => 0;
    }
    const inst = await WebAssembly.instantiate(mod, imports);
    mem = inst.exports.memory;
    const e = inst.exports;
    if (typeof e.noir_init !== 'function') throw new Error('surface.wasm missing noir_init export');
    return {
      memory: mem,
      blood_alloc: e.blood_alloc,
      noir_init: e.noir_init,
      noir_step: e.noir_step,
      noir_action: e.noir_action,
      noir_copy_state: e.noir_copy_state,
    };
  }

  _act(cmd, arg = 0) {
    if (!this.wasm || !this.handle) return 0;
    const res = this.wasm.noir_action(this.handle, cmd >>> 0, arg | 0);
    this._pullState();
    this._syncHud();
    return res;
  }

  _pullState() {
    if (!this.wasm || !this.handle) return;
    this.wasm.noir_copy_state(this.handle, this.statePtr, STATE_FLOATS);
    const view = new Float32Array(this.wasm.memory.buffer, Number(this.statePtr), STATE_FLOATS);
    this.state.set(view);
  }

  _computeAutoMove() {
    // Combine left-thumbstick input with optional Tap-to-Walk/Talk/Drive steering!
    if (Math.hypot(this.joyX, this.joyY) > 0.08 || (this.keys & 15) !== 0) {
      this.tapTarget = null;
      return { jx: this.joyX, jy: this.joyY };
    }
    if (!this.tapTarget || this.mode !== 'play') return { jx: 0, jy: 0 };

    const activeHero = this.state[1] | 0;
    const hx = activeHero === 0 ? this.state[3] : this.state[7];
    const hy = activeHero === 0 ? this.state[4] : this.state[8];
    let tx = this.tapTarget.x;
    let ty = this.tapTarget.y;

    if (this.tapTarget.type === 'npc') {
      const off = 96 + this.tapTarget.id * 6;
      tx = this.state[off]; ty = this.state[off + 1];
    } else if (this.tapTarget.type === 'car') {
      const off = 32 + this.tapTarget.id * 8;
      tx = this.state[off]; ty = this.state[off + 1];
    }

    const dx = tx - hx;
    const dy = ty - hy;
    const dist = Math.hypot(dx, dy);
    const arriveDist = this.tapTarget.type === 'npc' ? 6.5 : (this.tapTarget.type === 'car' ? 5.2 : 1.6);

    if (dist <= arriveDist) {
      const tgt = this.tapTarget;
      this.tapTarget = null;
      if (tgt.type === 'npc') this._triggerInteract(tgt.id);
      else if (tgt.type === 'car' && Math.round(this.state[2]) < 0) this._toggleCar();
      return { jx: 0, jy: 0 };
    }
    return { jx: dx / dist, jy: dy / dist };
  }

  _frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    // ZERO wasted CPU/GPU when on Title Screen, Dialogue Stage, or Case Dossier!
    if (this.mode === 'play' && !this.dossierOpen && this.wasm && this.handle) {
      const { jx, jy } = this._computeAutoMove();
      const combinedKeys = (this.keys | this.touchKeys) >>> 0;
      const t0 = performance.now();
      this.wasm.noir_step(this.handle, dt, combinedKeys, jx, jy);
      this._pullState();
      this.renderer.render(this.state, dt);
      const ms = performance.now() - t0;
      this._perfSamples.push(ms);
      if (this._perfSamples.length > 60) this._perfSamples.shift();

      this._syncHud();
      this._tickReactiveEvents(dt);
    }

    requestAnimationFrame((t) => this._frame(t));
  }

  _tickReactiveEvents(dt) {
    const inCar = Math.round(this.state[2]);
    const spd = this.state[28];
    const drift = this.state[29];
    const crash = this.state[30];
    this.audio.updateDriving(inCar, spd, drift);

    if (this.crashCooldown > 0) this.crashCooldown -= dt;
    if (crash > 0.35 && this.crashCooldown <= 0) {
      this.crashCooldown = 5.5;
      this.audio.playCrash(crash);
      const pair = CRASH_BANTER[this.crashIdx++ % CRASH_BANTER.length];
      this._playBanterPair(pair);
    }

    this.ambientTimer -= dt;
    if (this.ambientTimer <= 0) {
      this.ambientTimer = 26 + Math.random() * 10;
      const pair = AMBIENT_BANTER[this.ambientIdx++ % AMBIENT_BANTER.length];
      this._playBanterPair(pair);
    }
  }

  _playBanterPair(pair) {
    this.banterTimers.forEach(clearTimeout);
    this.banterTimers = [];
    pair.forEach((line, idx) => {
      const t = setTimeout(() => {
        if (this.mode !== 'play') return;
        const sp = CAST[line.sp] || CAST.TONY;
        this.renderer.pushBubble(line.sp, sp.name, line.text, sp.color, 4.2);
        this.audio.speak(sp, line.text);
      }, idx * 2900);
      this.banterTimers.push(t);
    });
  }

  startStory() {
    try { document.activeElement?.blur?.(); } catch (_) {}
    this.audio.unlock();
    this.audio.playClick();
    $('title-screen').classList.add('hidden');
    $('hud').classList.remove('hidden');
    this._act(NACT_RESET, 0);
    this._act(NACT_SET_PAUSED, 1);
    this.renderer.render(this.state, 0.016);
    this.openDialogue('intro_opening');
  }

  startFreeRoam() {
    try { document.activeElement?.blur?.(); } catch (_) {}
    this.audio.unlock();
    this.audio.playClick();
    $('title-screen').classList.add('hidden');
    $('hud').classList.remove('hidden');
    this._act(NACT_RESET, 0);
    this._act(NACT_SET_PAUSED, 0);
    this.mode = 'play';
    this._playBanterPair(SWAP_BANTER[2]);
  }

  openDialogue(dlgId) {
    const dlg = DIALOGUES[dlgId];
    if (!dlg) return;
    this.tapTarget = null;
    this.dlg = dlg;
    this.dlgNodeId = dlg.start;
    this.dlgPrev = null;
    this.dlgLeft = dlg.left || 'TONY';
    this.dlgRight = dlg.right || 'ALI';
    this.mode = 'dialogue';
    this._act(NACT_SET_PAUSED, 1);

    const stage = $('dialogue-stage');
    stage.classList.remove('hidden');
    $('dlg-backdrop').style.backgroundImage = `url('${dlg.backdrop}?v=36')`;
    $('dlg-chapter-tag').textContent = dlg.chapterTag;
    this._renderDialogueNode();
  }

  _renderDialogueNode() {
    if (!this.dlg || !this.dlgNodeId) return;
    const node = this.dlg.nodes[this.dlgNodeId];
    if (!node) return;
    const sp = CAST[node.sp] || CAST.TONY;

    let activeSide = 'left';
    if (node.sp === 'TONY') {
      this.dlgLeft = 'TONY'; activeSide = 'left';
    } else if (node.sp === 'ALI') {
      if (this.dlg.right === 'ALI') { this.dlgRight = 'ALI'; activeSide = 'right'; }
      else { this.dlgLeft = 'ALI'; activeSide = 'left'; }
    } else {
      this.dlgRight = node.sp; activeSide = 'right';
    }

    const leftCast = CAST[this.dlgLeft] || CAST.TONY;
    const rightCast = CAST[this.dlgRight] || CAST.ALI;

    const pL = $('dlg-portrait-left');
    const pR = $('dlg-portrait-right');
    $('dlg-img-left').src = `${leftCast.portrait}?v=36`;
    $('dlg-img-right').src = `${rightCast.portrait}?v=36`;

    pL.classList.toggle('speaking', activeSide === 'left');
    pL.classList.toggle('listening', activeSide !== 'left');
    pR.classList.toggle('speaking', activeSide === 'right');
    pR.classList.toggle('listening', activeSide !== 'right');

    const prevEl = $('dlg-prev');
    if (this.dlgPrev) {
      prevEl.classList.remove('hidden');
      $('dlg-prev-who').textContent = `${this.dlgPrev.name}:`;
      $('dlg-prev-who').style.color = this.dlgPrev.color;
      $('dlg-prev-txt').textContent = `“${this.dlgPrev.text}”`;
    } else {
      prevEl.classList.add('hidden');
    }

    $('dlg-speaker').textContent = sp.name;
    $('dlg-speaker').style.color = sp.color;
    $('dlg-role').textContent = sp.role;
    $('dlg-text').textContent = node.text;

    const choicesBox = $('dlg-choices');
    const nextBtn = $('btn-dlg-next');
    choicesBox.innerHTML = '';

    if (node.choices && node.choices.length) {
      nextBtn.classList.add('hidden');
      node.choices.forEach((ch) => {
        const b = document.createElement('button');
        b.className = 'dlg-choice-btn';
        b.innerHTML = `<span class="choice-mark">◆</span><span>${ch.label}</span>`;
        b.onclick = (e) => { e.stopPropagation(); this._pickDialogueChoice(ch, node); };
        choicesBox.appendChild(b);
      });
    } else {
      nextBtn.classList.remove('hidden');
      nextBtn.textContent = node.end ? 'ENTER BEIRUT ▶' : 'TAP TO CONTINUE ▶';
    }

    this.audio.speak(sp, node.text);
  }

  _applyEffects(eff) {
    if (!eff) return;
    if (eff.bond) {
      this._act(NACT_ADD_BOND, eff.bond);
      this._toast(`${eff.bond > 0 ? '+' : ''}${eff.bond} TONY & ALI BOND`, '#86efac');
    }
    if (eff.heat) {
      this._act(NACT_ADD_HEAT, eff.heat);
      this._toast(`${eff.heat > 0 ? '+' : ''}${eff.heat} GOLDRATT SUSPICION`, '#fde68a');
    }
    if (eff.trust) {
      this._act(NACT_ADD_TRUST, eff.trust);
      this._toast(`${eff.trust > 0 ? '+' : ''}${eff.trust} NADIA TRUST`, '#fca5a5');
    }
    if (eff.clue) {
      this._act(NACT_ADD_CLUE, eff.clue);
      this.audio.playClueChime();
      const cl = CLUES.find(c => c.id === eff.clue);
      if (cl) this._toast(`CLUE UNLOCKED: ${cl.title.toUpperCase()}`, '#f5c26b');
    }
    if (eff.wanted !== undefined) {
      this._act(NACT_SET_WANTED, eff.wanted);
      if (eff.wanted > 0) this._toast('DARAK PATROLS ALERTED — RACE TO CAFÉ AL-MANARA!', '#f87171');
    }
    if (eff.advance !== undefined) {
      this._act(NACT_ADVANCE_STORY, eff.advance);
    }
  }

  _pickDialogueChoice(choice, curNode) {
    this.audio.playClick();
    this.dlgPrev = { name: CAST[curNode.sp].name, color: CAST[curNode.sp].color, text: curNode.text };
    this._applyEffects(choice.effects);
    this.dlgNodeId = choice.next;
    this._renderDialogueNode();
  }

  advanceDialogue() {
    if (this.mode !== 'dialogue' || !this.dlg || !this.dlgNodeId) return;
    const node = this.dlg.nodes[this.dlgNodeId];
    if (!node || (node.choices && node.choices.length)) return;
    this.audio.playClick();

    if (node.end) {
      this._applyEffects(node.end);
      this.audio.stopSpeech();
      $('dialogue-stage').classList.add('hidden');
      this.dlg = null;
      try { document.activeElement?.blur?.(); } catch (_) {}
      this._act(NACT_SET_PAUSED, 0);
      this.mode = 'play';
      if (node.end.victory) {
        this._toast('THE GRAND MASQUERADE COMPLETE — FREE ROAM UNLOCKED!', '#fde68a');
      }
      return;
    }

    this.dlgPrev = { name: CAST[node.sp].name, color: CAST[node.sp].color, text: node.text };
    this.dlgNodeId = node.next;
    this._renderDialogueNode();
  }

  _swapDuo() {
    if (this.mode !== 'play') return;
    this.audio.playClick();
    this._act(NACT_SWAP_DUO, 0);
    const pair = SWAP_BANTER[this.swapIdx++ % SWAP_BANTER.length];
    this._playBanterPair(pair);
  }

  _toggleCar() {
    if (this.mode !== 'play') return;
    this.audio.playClick();
    this.tapTarget = null;
    const res = this._act(NACT_TOGGLE_CAR, 0);
    if (res >= 0) {
      this.renderer.pushBubble('ALI', 'ALI HADDAD', 'Shotgun! Hold Drift to slide corners & Nitro to fly!', CAST.ALI.color, 3.6);
    }
  }

  _triggerInteract(forcedNpc = null) {
    if (this.mode !== 'play') return;
    const nearNpc = forcedNpc !== null ? forcedNpc : Math.round(this.state[26]);
    const ch = this.state[15] | 0;
    const st = this.state[16] | 0;
    if (nearNpc < 0) return;

    this.audio.playClick();
    if (ch === 0 && st === 0 && (nearNpc === 0 || nearNpc === 1)) {
      this.openDialogue('ch1_goldratt_cafe');
    } else if (ch === 0 && st === 1 && nearNpc === 2) {
      this.openDialogue('ch1_nadia_manifest');
    } else if (ch === 1 && nearNpc === 3) {
      this.openDialogue('ch2_tariq_pier4');
    } else if (ch === 2 && (nearNpc === 4 || nearNpc === 2)) {
      this.openDialogue('ch3_karim_tailor');
    } else if (ch === 3 && nearNpc === 1) {
      this.openDialogue('ch4_goldratt_jounieh');
    } else if (ch === 4 && (nearNpc === 0 || nearNpc === 2)) {
      this.openDialogue('ch5_fadi_cassette');
    } else if (ch === 5 && (nearNpc === 1 || nearNpc === 2)) {
      this.openDialogue('ch6_citadel_finale');
    } else {
      const mapSp = ['FADI', 'GOLDRATT', 'NADIA', 'TARIQ', 'KARIM'][nearNpc] || 'FADI';
      const lines = {
        FADI: 'Cardamom coffee is always hot for you and Ali, habibi. Follow the gold beacon when you’re ready.',
        GOLDRATT: 'Enjoying the Corniche breeze, boys? We’ll speak properly very soon.',
        NADIA: 'Stay sharp, Tony and Ali. Open your Case Dossier anytime to review the clues.',
        TARIQ: 'Keep moving, Khoury. Pier 4 has ears everywhere.',
        KARIM: 'Need a linen jacket tailored for Jounieh? Come back when you have the Pier 4 seal.',
      };
      const sp = CAST[mapSp];
      this.renderer.pushBubble('TONY', sp.name, lines[mapSp], sp.color, 4.4);
      this.audio.speak(sp, lines[mapSp]);
    }
  }

  // Dirty-checked HUD sync — ZERO DOM writes unless a visible value actually changed!
  _syncHud() {
    const h = this._hud;
    const rawCh = this.state[15] | 0;
    const ch = Math.min(5, rawCh);
    const st = this.state[16] | 0;
    const activeHero = this.state[1] | 0;
    const inCar = Math.round(this.state[2]);
    const wanted = this.state[18] | 0;
    const cluesMask = this.state[22] | 0;
    const objDist = Math.round(this.state[25]);
    const nearNpc = Math.round(this.state[26]);
    const nearCar = Math.round(this.state[27]);
    const speed = Math.round(this.state[28]);

    const chSpec = CHAPTERS[ch];
    const chTitle = rawCh >= 6 ? 'EPILOGUE • FREE ROAM' : `${chSpec.num} — ${chSpec.title.toUpperCase()}`;
    if (h.chTitle !== chTitle) {
      h.chTitle = chTitle;
      $('hud-ch-num').textContent = chTitle;
    }

    const objTxt = rawCh >= 6
      ? 'Explore Beirut, swap Tony ↔ Ali, or replay any chapter in Case'
      : `${st === 1 && chSpec.objectiveStep1 ? chSpec.objectiveStep1 : chSpec.objective} • ${objDist}m`;
    if (h.objTxt !== objTxt) {
      h.objTxt = objTxt;
      $('hud-obj-txt').textContent = objTxt;
    }

    if (h.activeHero !== activeHero) {
      h.activeHero = activeHero;
      $('hud-duo-txt').textContent = activeHero === 0 ? 'TONY' : 'ALI';
      $('hud-duo-av').src = activeHero === 0 ? 'assets/noir/portrait_tony.webp?v=36' : 'assets/noir/portrait_ali.webp?v=36';
    }

    if (h.cluesMask !== cluesMask) {
      h.cluesMask = cluesMask;
      let cnt = 0;
      for (let i = 0; i < 7; i++) if (cluesMask & (1 << i)) cnt++;
      $('hud-clues-val').textContent = `${cnt}/7`;
    }

    if (h.wanted !== wanted) {
      h.wanted = wanted;
      const wantedEl = $('hud-wanted');
      wantedEl.classList.toggle('hidden', wanted <= 0);
      if (wanted > 0) wantedEl.textContent = `DARAK ALERT ${'★'.repeat(wanted)}`;
    }

    const driving = inCar >= 0;
    if (h.driving !== driving) {
      h.driving = driving;
      $('hud-speed').classList.toggle('hidden', !driving);
      $('pad-foot').classList.toggle('hidden', driving);
      $('pad-drive').classList.toggle('hidden', !driving);
    }
    if (driving && h.speed !== speed) {
      h.speed = speed;
      $('hud-speed').textContent = `${speed} KM/H`;
    }

    const showTalk = nearNpc >= 0 && this.mode === 'play' && !driving;
    const talkKey = showTalk ? nearNpc : -1;
    if (h.talkKey !== talkKey) {
      h.talkKey = talkKey;
      const talkBtn = $('btn-ctx-talk');
      talkBtn.classList.toggle('hidden', talkKey < 0);
      if (talkKey >= 0) {
        const meta = NPC_META[talkKey] || NPC_META[0];
        $('btn-talk-av').src = meta.portrait;
        $('btn-talk-lbl').textContent = `TALK • ${meta.name}`;
      }
    }

    const carMode = this.mode !== 'play' ? 0 : (driving ? 2 : (nearCar >= 0 ? 1 : 0));
    if (h.carMode !== carMode) {
      h.carMode = carMode;
      const carBtn = $('btn-ctx-car');
      carBtn.classList.toggle('hidden', carMode === 0);
      if (carMode === 2) carBtn.textContent = 'EXIT CAR';
      else if (carMode === 1) carBtn.textContent = '🚗 DRIVE';
    }
  }

  openDossier() {
    this.audio.playClick();
    this.dossierOpen = true;
    $('dossier-modal').classList.remove('hidden');
    this._act(NACT_SET_PAUSED, 1);

    const bond = Math.round(this.state[19]);
    const heat = Math.round(this.state[20]);
    const trust = Math.round(this.state[21]);
    const cluesMask = this.state[22] | 0;
    const curCh = this.state[15] | 0;

    $('dos-bond').style.width = `${bond}%`; $('dos-bond-txt').textContent = `${bond}%`;
    $('dos-heat').style.width = `${heat}%`; $('dos-heat-txt').textContent = `${heat}%`;
    $('dos-trust').style.width = `${trust}%`; $('dos-trust-txt').textContent = `${trust}%`;

    $('dos-clues').innerHTML = CLUES.map(c => {
      const unlocked = (cluesMask & (1 << (c.id - 1))) !== 0;
      return `<div class="clue-card ${unlocked ? 'unlocked' : ''}">
        <div class="clue-head">${unlocked ? '◆' : '◇'} ${unlocked ? c.title : 'CLASSIFIED LEAD'}</div>
        <div class="clue-desc">${unlocked ? c.desc : 'Uncover through story conversations across Beirut & Jounieh.'}</div>
      </div>`;
    }).join('');

    const chList = $('dos-chapters');
    chList.innerHTML = CHAPTERS.map(c => `
      <button class="ch-jump-btn ${c.id === curCh ? 'active' : ''}" data-ch="${c.id}">
        <span class="ch-j-num">${c.num}</span>
        <span class="ch-j-title">${c.title}</span>
        <span class="ch-j-dist">${c.district}</span>
      </button>
    `).join('');
    chList.querySelectorAll('.ch-jump-btn').forEach(btn => {
      btn.onclick = () => {
        const target = parseInt(btn.dataset.ch, 10);
        this.audio.playClick();
        this._act(NACT_TELEPORT_CH, target);
        this.closeDossier();
        this._toast(`${CHAPTERS[target].num}: ${CHAPTERS[target].title.toUpperCase()}`, '#f5c26b');
      };
    });
  }

  closeDossier() {
    this.dossierOpen = false;
    $('dossier-modal').classList.add('hidden');
    if (this.mode === 'play') this._act(NACT_SET_PAUSED, 0);
  }

  _toast(msg, color = '#f5c26b') {
    const t = $('toast');
    t.textContent = msg;
    t.style.borderColor = color;
    t.style.color = color;
    t.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
  }

  _handleWorldTap(clientX, clientY) {
    if (this.mode !== 'play' || this.dossierOpen) return;
    this.audio.unlock();
    const wpt = this.renderer.screenToWorld(clientX, clientY);

    // 1. Did player tap directly on a named story character?
    let bestNpc = -1, bestNd = 7.2;
    for (let i = 0; i < 5; i++) {
      const off = 96 + i * 6;
      if (this.state[off + 5] <= 0.5) continue;
      const d = Math.hypot(this.state[off] - wpt.x, this.state[off + 1] - wpt.y);
      if (d < bestNd) { bestNd = d; bestNpc = i; }
    }
    if (bestNpc >= 0) {
      this.renderer.setTapMarker(this.state[96 + bestNpc * 6], this.state[96 + bestNpc * 6 + 1]);
      if (Math.round(this.state[26]) === bestNpc && Math.round(this.state[2]) < 0) {
        this._triggerInteract(bestNpc);
      } else {
        this.tapTarget = { type: 'npc', id: bestNpc, x: this.state[96 + bestNpc * 6], y: this.state[96 + bestNpc * 6 + 1] };
      }
      return;
    }

    // 2. Did player tap directly on a vehicle while on foot?
    if (Math.round(this.state[2]) < 0) {
      let bestCar = -1, bestCd = 6.5;
      for (let i = 0; i < 8; i++) {
        const off = 32 + i * 8;
        const d = Math.hypot(this.state[off] - wpt.x, this.state[off + 1] - wpt.y);
        if (d < bestCd) { bestCd = d; bestCar = i; }
      }
      if (bestCar >= 0) {
        this.renderer.setTapMarker(this.state[32 + bestCar * 8], this.state[32 + bestCar * 8 + 1]);
        this.tapTarget = { type: 'car', id: bestCar, x: this.state[32 + bestCar * 8], y: this.state[32 + bestCar * 8 + 1] };
        return;
      }
    }

    // 3. Otherwise Tap-to-Walk / Tap-to-Steer to ground point!
    this.renderer.setTapMarker(wpt.x, wpt.y);
    this.tapTarget = { type: 'ground', id: -1, x: wpt.x, y: wpt.y };
  }

  _bindEvents() {
    window.addEventListener('resize', () => this.renderer.resize());

    $('btn-start-story').onclick = () => this.startStory();
    $('btn-start-roam').onclick = () => this.startFreeRoam();
    $('btn-dlg-next').onclick = (e) => { e.stopPropagation(); this.advanceDialogue(); };
    $('dlg-box').onclick = () => this.advanceDialogue();
    $('btn-obj-card').onclick = () => this.openDossier();
    $('hud-duo-pill').onclick = () => this._swapDuo();
    $('btn-swap-thumb').onclick = () => this._swapDuo();
    $('btn-ctx-talk').onclick = () => this._triggerInteract();
    $('btn-ctx-car').onclick = () => this._toggleCar();
    $('btn-dossier').onclick = () => this.openDossier();
    $('btn-dossier-close').onclick = () => this.closeDossier();

    $('btn-tod').onclick = () => {
      this.audio.playClick();
      const nextTod = ((this.state[17] | 0) + 1) % 4;
      this._act(NACT_SET_TOD, nextTod);
      const icons = ['☀', '🌇', '🌙', '✨'];
      const names = ['GOLDEN SUNSET', 'HARBOR TWILIGHT', 'BEIRUT MIDNIGHT', 'CITADEL MOONLIGHT'];
      $('btn-tod').textContent = icons[nextTod];
      this._toast(names[nextTod], '#fde68a');
    };

    $('btn-audio').onclick = () => {
      this.audio.unlock();
      this.audio.setMuted(!this.audio.muted);
      $('btn-audio').textContent = this.audio.muted ? '🔇' : '🔊';
    };

    // Holdable mobile thumb buttons: SPRINT (32), NITRO (32), DRIFT (16)
    const heldButtons = [];
    const bindHoldBtn = (el, bit) => {
      if (!el) return;
      const down = (e) => {
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();
        this.audio.unlock();
        this.touchKeys |= bit;
        el.classList.add('pressed');
      };
      const up = () => {
        this.touchKeys &= ~bit;
        el.classList.remove('pressed');
      };
      el.addEventListener('touchstart', down, { passive: false });
      el.addEventListener('touchend', up, { passive: true });
      el.addEventListener('touchcancel', up, { passive: true });
      el.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'touch') return;
        down(e);
      });
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('pointerleave', up);
      heldButtons.push(up);
    };
    bindHoldBtn($('btn-sprint'), 32);
    bindHoldBtn($('btn-nitro'), 32);
    bindHoldBtn($('btn-drift'), 16);

    // ── Bulletproof Unified Touch + Mouse + Pointer Virtual Joystick & Tap-to-Walk ──
    // Works on iOS Safari, Android Chrome, WebViews, iPads, and Desktop without setPointerCapture!
    // • Touch inside bottom-left ring -> instant anchored joystick
    // • Drag ANYWHERE on the world canvas -> instant floating virtual thumbstick under your thumb
    // • Quick tap anywhere on the world -> Tap-to-Walk / Tap-to-Talk / Tap-to-Drive!
    const joyZone = $('joy-zone');
    const joyBase = $('joy-base');
    const joyKnob = $('joy-knob');
    const maxR = 44;

    let drag = null; // { kind: 'touch'|'pointer', id, startX, startY, cx, cy, t0, active, floating, moved }
    let lastTouchTime = 0;

    const resetJoyVisual = () => {
      this.joyX = 0;
      this.joyY = 0;
      joyBase.classList.remove('active', 'floating');
      joyBase.style.left = '';
      joyBase.style.top = '';
      joyKnob.style.transform = 'translate3d(0, 0, 0)';
    };

    const applyJoy = (clientX, clientY) => {
      if (!drag) return;
      const dx = clientX - drag.cx;
      const dy = clientY - drag.cy;
      const d = Math.hypot(dx, dy);
      if (d < 2) {
        this.joyX = 0;
        this.joyY = 0;
        joyKnob.style.transform = 'translate3d(0, 0, 0)';
        return;
      }
      const cl = Math.min(d, maxR);
      const nx = (dx / d) * cl;
      const ny = (dy / d) * cl;
      this.joyX = nx / maxR;
      this.joyY = ny / maxR;
      this.tapTarget = null;
      joyKnob.style.transform = `translate3d(${nx.toFixed(1)}px, ${ny.toFixed(1)}px, 0)`;
    };

    const beginMove = (kind, id, clientX, clientY, fromJoyZone) => {
      if (this.mode !== 'play' || this.dossierOpen) return;
      if (drag) return;
      this.audio.unlock();

      const rect = joyBase.getBoundingClientRect();
      const ringCx = rect.left + rect.width * 0.5;
      const ringCy = rect.top + rect.height * 0.5;
      const inRing = fromJoyZone && Math.hypot(clientX - ringCx, clientY - ringCy) < 74;

      drag = {
        kind,
        id,
        startX: clientX,
        startY: clientY,
        cx: inRing ? ringCx : clientX,
        cy: inRing ? ringCy : clientY,
        t0: performance.now(),
        active: inRing,
        floating: false,
        moved: 0,
      };

      if (inRing) {
        joyBase.classList.add('active');
        applyJoy(clientX, clientY);
      }
    };

    const updateMove = (kind, id, clientX, clientY) => {
      if (!drag || drag.kind !== kind || drag.id !== id) return;
      const dist = Math.hypot(clientX - drag.startX, clientY - drag.startY);
      if (dist > drag.moved) drag.moved = dist;

      if (!drag.active && dist >= 10) {
        drag.active = true;
        drag.floating = true;
        drag.cx = drag.startX;
        drag.cy = drag.startY;
        joyBase.classList.add('active', 'floating');
        joyBase.style.left = `${drag.cx}px`;
        joyBase.style.top = `${drag.cy}px`;
      }
      if (drag.active) {
        applyJoy(clientX, clientY);
      }
    };

    const endMove = (kind, id, clientX, clientY, cancelled = false) => {
      if (!drag || drag.kind !== kind || drag.id !== id) return;
      const finished = drag;
      drag = null;
      resetJoyVisual();

      if (!cancelled && !finished.active) {
        const dur = performance.now() - finished.t0;
        const moved = Math.hypot(clientX - finished.startX, clientY - finished.startY);
        if (moved < 18 && dur < 550) {
          this._handleWorldTap(clientX, clientY);
        }
      }
    };

    // 1. Native Touch Events (Guaranteed smooth 60FPS drag on iOS Safari, Android Chrome & WebViews!)
    const onTouchStart = (fromJoy) => (e) => {
      if (this.mode !== 'play' || this.dossierOpen) return;
      lastTouchTime = performance.now();
      if (e.cancelable) e.preventDefault();
      const t = e.changedTouches[0];
      if (!t) return;
      beginMove('touch', t.identifier, t.clientX, t.clientY, fromJoy);
    };
    joyZone.addEventListener('touchstart', onTouchStart(true), { passive: false });
    this.canvas.addEventListener('touchstart', onTouchStart(false), { passive: false });

    window.addEventListener('touchmove', (e) => {
      if (!drag || drag.kind !== 'touch') return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === drag.id) {
          if (e.cancelable) e.preventDefault();
          updateMove('touch', t.identifier, t.clientX, t.clientY);
          break;
        }
      }
    }, { passive: false });

    const onTouchEnd = (cancelled) => (e) => {
      if (!drag || drag.kind !== 'touch') return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === drag.id) {
          endMove('touch', t.identifier, t.clientX, t.clientY, cancelled);
          break;
        }
      }
    };
    window.addEventListener('touchend', onTouchEnd(false), { passive: true });
    window.addEventListener('touchcancel', onTouchEnd(true), { passive: true });

    // 2. Pointer Events (Desktop mouse / trackpad / stylus — cleanly skips duplicate touch events!)
    const onPointerDown = (fromJoy) => (e) => {
      if (this.mode !== 'play' || this.dossierOpen) return;
      if (e.pointerType === 'touch' || performance.now() - lastTouchTime < 500) return;
      if (e.button !== 0) return;
      e.preventDefault();
      beginMove('pointer', e.pointerId, e.clientX, e.clientY, fromJoy);
    };
    joyZone.addEventListener('pointerdown', onPointerDown(true));
    this.canvas.addEventListener('pointerdown', onPointerDown(false));

    window.addEventListener('pointermove', (e) => {
      if (!drag || drag.kind !== 'pointer' || e.pointerId !== drag.id) return;
      e.preventDefault();
      updateMove('pointer', e.pointerId, e.clientX, e.clientY);
    });
    window.addEventListener('pointerup', (e) => {
      if (!drag || drag.kind !== 'pointer' || e.pointerId !== drag.id) return;
      endMove('pointer', e.pointerId, e.clientX, e.clientY, false);
    });
    window.addEventListener('pointercancel', (e) => {
      if (!drag || drag.kind !== 'pointer' || e.pointerId !== drag.id) return;
      endMove('pointer', e.pointerId, e.clientX, e.clientY, true);
    });

    // Silent background keyboard support for desktop testers (WASD + Arrows + Shift + Space + E + F + Tab)
    const keyBitFor = (e) => {
      const byCode = {
        KeyW: 1, ArrowUp: 1, KeyS: 2, ArrowDown: 2,
        KeyA: 4, ArrowLeft: 4, KeyD: 8, ArrowRight: 8,
        Space: 16, ShiftLeft: 32, ShiftRight: 32,
      }[e.code];
      if (byCode) return byCode;
      const k = (e.key || '').toLowerCase();
      return { w: 1, arrowup: 1, s: 2, arrowdown: 2, a: 4, arrowleft: 4, d: 8, arrowright: 8, ' ': 16, shift: 32 }[k] || 0;
    };
    window.addEventListener('keydown', (e) => {
      this.audio.unlock();
      if (this.mode === 'dialogue') {
        if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); this.advanceDialogue(); }
        return;
      }
      if (e.code === 'Tab') { e.preventDefault(); this._swapDuo(); return; }
      if (e.code === 'KeyE') { this._triggerInteract(); return; }
      if (e.code === 'KeyF') { this._toggleCar(); return; }
      if (e.code === 'Escape') { this.closeDossier(); return; }
      const bit = keyBitFor(e);
      if (bit) {
        if (e.code?.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
        this.keys |= bit;
        this.tapTarget = null;
      }
    });
    window.addEventListener('keyup', (e) => {
      const bit = keyBitFor(e);
      if (bit) this.keys &= ~bit;
    });
    const clearAllInputs = () => {
      this.keys = 0;
      this.touchKeys = 0;
      drag = null;
      resetJoyVisual();
      heldButtons.forEach((fn) => fn());
    };
    window.addEventListener('blur', clearAllInputs);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) clearAllInputs();
    });
  }
}

new MasqueradeApp();
