// THE GRAND MASQUERADE (v1.0 Mediterranean Noir Remake)
// Pure-Blood WASM Simulation Host + Theatrical Dual-Portrait Dialogue Stage + Live World HUD

import { CAST, CLUES, CHAPTERS, DIALOGUES, SWAP_BANTER, CRASH_BANTER, AMBIENT_BANTER } from './story.js?v=30';
import { NoirRenderer } from './renderer.js?v=30';
import { NoirAudio } from './audio.js?v=30';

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

    this.mode = 'title'; // 'title' | 'play' | 'dialogue' | 'victory'
    this.keys = 0;
    this.joyX = 0;
    this.joyY = 0;
    this.lastTime = 0;
    this.swapIdx = 0;
    this.crashIdx = 0;
    this.ambientIdx = 0;
    this.crashCooldown = 0;
    this.ambientTimer = 16;

    // Active dialogue state
    this.dlg = null;
    this.dlgNodeId = null;
    this.dlgPrev = null; // { name, color, text }
    this.dlgLeft = 'TONY';
    this.dlgRight = 'ALI';
    this.banterTimers = [];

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
      this.statePtr = this.wasm.blood_alloc(BigInt(STATE_FLOATS * 4), 4n);
      this._pullState();

      if (progTxt) progTxt.textContent = 'PURE BLOOD WASM • HAND-PAINTED 2.5D BEIRUT READY';
      $('btn-start-story').disabled = false;
      $('btn-start-roam').disabled = false;
      $('load-wrap').classList.add('ready');

      // Expose clean read/test interface on window
      window.__noir = {
        mode: () => this.mode,
        state: () => Array.from(this.state.slice(0, 32)),
        act: (cmd, arg = 0) => this._act(cmd, arg),
        openDialogue: (id) => this.openDialogue(id),
        swap: () => this._swapDuo(),
        talk: () => this._triggerInteract(),
      };

      this.lastTime = performance.now();
      requestAnimationFrame((t) => this._frame(t));
    } catch (err) {
      if (progTxt) progTxt.textContent = `BOOT ERROR: ${err.message || err}`;
      console.error(err);
    }
  }

  async _loadBloodWasm() {
    const resp = await fetch('surface.wasm?v=30');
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
    // Satisfy any additional optional env imports gracefully
    const needed = WebAssembly.Module.imports(mod);
    for (const imp of needed) {
      if (!imports[imp.module]) imports[imp.module] = {};
      if (!(imp.name in imports[imp.module])) {
        imports[imp.module][imp.name] = () => 0;
      }
    }
    const inst = await WebAssembly.instantiate(mod, imports);
    mem = inst.exports.memory;
    const e = inst.exports;
    if (typeof e.noir_init !== 'function') {
      throw new Error('surface.wasm missing noir_init export');
    }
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
    this.wasm.noir_copy_state(this.handle, this.statePtr, BigInt(STATE_FLOATS));
    const view = new Float32Array(this.wasm.memory.buffer, Number(this.statePtr), STATE_FLOATS);
    this.state.set(view);
  }

  _frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (this.wasm && this.handle) {
      this.wasm.noir_step(this.handle, dt, this.keys >>> 0, this.joyX, this.joyY);
      this._pullState();
    }

    if (this.mode !== 'title') {
      this.renderer.render(this.state, dt);
      this._syncHud();
      this._tickReactiveEvents(dt);
    }

    requestAnimationFrame((t) => this._frame(t));
  }

  _tickReactiveEvents(dt) {
    if (this.mode !== 'play') return;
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

    // Periodic lively Tony <-> Ali ambient banter while cruising or strolling
    this.ambientTimer -= dt;
    if (this.ambientTimer <= 0) {
      this.ambientTimer = 24 + Math.random() * 10;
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
        this.renderer.pushBubble(line.sp, sp.name, line.text, sp.color, 4.4);
        this.audio.speak(sp, line.text);
      }, idx * 2900);
      this.banterTimers.push(t);
    });
  }

  // ── Start Game Flows
  startStory() {
    this.audio.unlock();
    this.audio.playClick();
    $('title-screen').classList.add('hidden');
    $('hud').classList.remove('hidden');
    this._act(NACT_RESET, 0);
    this._act(NACT_SET_PAUSED, 1);
    this.openDialogue('intro_opening');
  }

  startFreeRoam() {
    this.audio.unlock();
    this.audio.playClick();
    $('title-screen').classList.add('hidden');
    $('hud').classList.remove('hidden');
    this._act(NACT_RESET, 0);
    this._act(NACT_SET_PAUSED, 0);
    this.mode = 'play';
    this._playBanterPair(SWAP_BANTER[2]);
  }

  // ── Theatrical Dual-Portrait Dialogue Stage (Disco Elysium / Hades Style)
  openDialogue(dlgId) {
    const dlg = DIALOGUES[dlgId];
    if (!dlg) return;
    this.dlg = dlg;
    this.dlgNodeId = dlg.start;
    this.dlgPrev = null;
    this.dlgLeft = dlg.left || 'TONY';
    this.dlgRight = dlg.right || 'ALI';
    this.mode = 'dialogue';
    this._act(NACT_SET_PAUSED, 1);

    const stage = $('dialogue-stage');
    stage.classList.remove('hidden');
    $('dlg-backdrop').style.backgroundImage = `url('${dlg.backdrop}?v=30')`;
    $('dlg-chapter-tag').textContent = dlg.chapterTag;
    this._renderDialogueNode();
  }

  _renderDialogueNode() {
    if (!this.dlg || !this.dlgNodeId) return;
    const node = this.dlg.nodes[this.dlgNodeId];
    if (!node) return;
    const sp = CAST[node.sp] || CAST.TONY;

    // Assign speaker portrait to left (Tony/Ali) or right (Goldratt/Nadia/Fadi/Tariq/Karim)
    let activeSide = 'left';
    if (node.sp === 'TONY') {
      this.dlgLeft = 'TONY';
      activeSide = 'left';
    } else if (node.sp === 'ALI') {
      // If Tony is on left and dialogue is Tony<->Ali only, put Ali on right; otherwise Ali swaps onto left duo slot!
      if (this.dlg.right === 'ALI') {
        this.dlgRight = 'ALI';
        activeSide = 'right';
      } else {
        this.dlgLeft = 'ALI';
        activeSide = 'left';
      }
    } else {
      this.dlgRight = node.sp;
      activeSide = 'right';
    }

    const leftCast = CAST[this.dlgLeft] || CAST.TONY;
    const rightCast = CAST[this.dlgRight] || CAST.ALI;

    const pL = $('dlg-portrait-left');
    const pR = $('dlg-portrait-right');
    $('dlg-img-left').src = `${leftCast.portrait}?v=30`;
    $('dlg-name-left').textContent = leftCast.name;
    $('dlg-img-right').src = `${rightCast.portrait}?v=30`;
    $('dlg-name-right').textContent = rightCast.name;

    pL.classList.toggle('speaking', activeSide === 'left');
    pL.classList.toggle('listening', activeSide !== 'left');
    pR.classList.toggle('speaking', activeSide === 'right');
    pR.classList.toggle('listening', activeSide !== 'right');

    // Previous turn echo for genuine back-and-forth conversation feel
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
      node.choices.forEach((ch, idx) => {
        const b = document.createElement('button');
        b.className = 'dlg-choice-btn';
        b.innerHTML = `<span class="choice-num">${idx + 1}</span><span>${ch.label}</span>`;
        b.onclick = () => this._pickDialogueChoice(ch, node);
        choicesBox.appendChild(b);
      });
    } else {
      nextBtn.classList.remove('hidden');
      nextBtn.textContent = node.end ? 'ENTER BEIRUT ▶' : 'CONTINUE ▶';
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

  // ── World Interactions ([E] Talk, [Tab] Swap Tony <-> Ali, [F] Drive/Exit)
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
    const res = this._act(NACT_TOGGLE_CAR, 0);
    if (res >= 0) {
      this.renderer.pushBubble('ALI', 'ALI HADDAD', 'Shotgun! Hit [Space] to drift & [Shift] for turbo!', CAST.ALI.color, 3.6);
    }
  }

  _triggerInteract() {
    if (this.mode !== 'play') return;
    const nearNpc = Math.round(this.state[26]);
    const ch = this.state[15] | 0;
    const st = this.state[16] | 0;
    if (nearNpc < 0) return;

    this.audio.playClick();
    // Map current chapter + nearby cast member to rich interactive scenes!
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
      // Friendly ambient chat if talking to another character off-mission
      const mapSp = ['FADI', 'GOLDRATT', 'NADIA', 'TARIQ', 'KARIM'][nearNpc] || 'FADI';
      const lines = {
        FADI: 'Cardamom coffee is always hot for you and Ali, habibi. Follow the gold beacon when you’re ready.',
        GOLDRATT: 'Enjoying the Corniche breeze, boys? We’ll speak properly very soon.',
        NADIA: 'Stay sharp, Tony and Ali. Check your Case Dossier [J] if you want to review the clues.',
        TARIQ: 'Keep moving, Khoury. Pier 4 has ears everywhere.',
        KARIM: 'Need a linen jacket tailored for Jounieh? Come back when you have the Pier 4 seal.',
      };
      const sp = CAST[mapSp];
      this.renderer.pushBubble('TONY', sp.name, lines[mapSp], sp.color, 4.4);
      this.audio.speak(sp, lines[mapSp]);
    }
  }

  // ── HUD Sync & Modals
  _syncHud() {
    const ch = Math.min(5, this.state[15] | 0);
    const rawCh = this.state[15] | 0;
    const st = this.state[16] | 0;
    const activeHero = this.state[1] | 0;
    const inCar = Math.round(this.state[2]);
    const wanted = this.state[18] | 0;
    const bond = Math.round(this.state[19]);
    const heat = Math.round(this.state[20]);
    const cluesMask = this.state[22] | 0;
    const objDist = Math.round(this.state[25]);
    const nearNpc = Math.round(this.state[26]);
    const nearCar = Math.round(this.state[27]);
    const speed = Math.round(this.state[28]);

    let clueCnt = 0;
    for (let i = 0; i < 7; i++) if (cluesMask & (1 << i)) clueCnt++;

    const chSpec = CHAPTERS[ch];
    $('hud-ch-num').textContent = rawCh >= 6 ? 'EPILOGUE • FREE ROAM' : `${chSpec.num} — ${chSpec.title.toUpperCase()}`;
    $('hud-obj-txt').textContent = rawCh >= 6
      ? 'Beirut is yours — cruise the Corniche, swap Tony ↔ Ali [Tab], or replay any chapter in Dossier [J]'
      : `${st === 1 && chSpec.objectiveStep1 ? chSpec.objectiveStep1 : chSpec.objective} (${objDist}m)`;

    $('hud-duo-pill').textContent = activeHero === 0 ? '★ TONY • ALI  [TAB]' : '★ ALI • TONY  [TAB]';
    $('hud-bond-val').textContent = `${bond}%`;
    $('hud-heat-val').textContent = `${heat}%`;
    $('hud-clues-val').textContent = `${clueCnt}/7`;

    const wantedEl = $('hud-wanted');
    if (wanted > 0) {
      wantedEl.classList.remove('hidden');
      wantedEl.textContent = `DARAK ALERT ${'★'.repeat(wanted)}`;
    } else {
      wantedEl.classList.add('hidden');
    }

    const speedEl = $('hud-speed');
    if (inCar >= 0) {
      speedEl.classList.remove('hidden');
      speedEl.textContent = `${speed} KM/H`;
    } else {
      speedEl.classList.add('hidden');
    }

    // Dynamic contextual action pills (bottom center)
    const talkBtn = $('btn-ctx-talk');
    const npcNames = ['UNCLE FADI', 'ELIYA GOLDRATT', 'NADIA HADDAD', 'CAPT. TARIQ', 'KARIM THE TAILOR'];
    if (nearNpc >= 0 && this.mode === 'play') {
      talkBtn.classList.remove('hidden');
      talkBtn.textContent = `[E] TALK TO ${npcNames[nearNpc] || 'CONTACT'}`;
    } else {
      talkBtn.classList.add('hidden');
    }

    const carBtn = $('btn-ctx-car');
    if (this.mode === 'play' && (inCar >= 0 || nearCar >= 0)) {
      carBtn.classList.remove('hidden');
      carBtn.textContent = inCar >= 0 ? '[F] STEP OUT OF CAR' : '[F] DRIVE VEHICLE';
    } else {
      carBtn.classList.add('hidden');
    }
  }

  openDossier() {
    this.audio.playClick();
    const m = $('dossier-modal');
    m.classList.remove('hidden');
    this._act(NACT_SET_PAUSED, 1);

    const bond = Math.round(this.state[19]);
    const heat = Math.round(this.state[20]);
    const trust = Math.round(this.state[21]);
    const cluesMask = this.state[22] | 0;
    const curCh = this.state[15] | 0;

    $('dos-bond').style.width = `${bond}%`; $('dos-bond-txt').textContent = `${bond}%`;
    $('dos-heat').style.width = `${heat}%`; $('dos-heat-txt').textContent = `${heat}%`;
    $('dos-trust').style.width = `${trust}%`; $('dos-trust-txt').textContent = `${trust}%`;

    const clList = $('dos-clues');
    clList.innerHTML = CLUES.map(c => {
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
        this._toast(`WARPED TO ${CHAPTERS[target].num}: ${CHAPTERS[target].title.toUpperCase()}`, '#f5c26b');
      };
    });
  }

  closeDossier() {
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
    this._toastTimer = setTimeout(() => t.classList.remove('show'), 3600);
  }

  _bindEvents() {
    window.addEventListener('resize', () => this.renderer.resize());

    $('btn-start-story').onclick = () => this.startStory();
    $('btn-start-roam').onclick = () => this.startFreeRoam();
    $('btn-dlg-next').onclick = () => this.advanceDialogue();
    $('hud-duo-pill').onclick = () => this._swapDuo();
    $('btn-ctx-talk').onclick = () => this._triggerInteract();
    $('btn-ctx-car').onclick = () => this._toggleCar();
    $('btn-dossier').onclick = () => this.openDossier();
    $('btn-dossier-close').onclick = () => this.closeDossier();

    $('btn-tod').onclick = () => {
      this.audio.playClick();
      const nextTod = ((this.state[17] | 0) + 1) % 4;
      this._act(NACT_SET_TOD, nextTod);
      const names = ['GOLDEN SUNSET', 'HARBOR TWILIGHT', 'BEIRUT MIDNIGHT', 'CITADEL MOONLIGHT'];
      this._toast(`LIGHTING: ${names[nextTod]}`, '#fde68a');
    };

    $('btn-audio').onclick = () => {
      this.audio.unlock();
      this.audio.setMuted(!this.audio.muted);
      $('btn-audio').textContent = this.audio.muted ? 'SOUND: OFF' : 'SOUND: ON';
    };

    // Keyboard controls
    const setKey = (code, down) => {
      const bit = {
        KeyW: 1, ArrowUp: 1,
        KeyS: 2, ArrowDown: 2,
        KeyA: 4, ArrowLeft: 4,
        KeyD: 8, ArrowRight: 8,
        Space: 16,
        ShiftLeft: 32, ShiftRight: 32,
      }[code];
      if (!bit) return;
      if (down) this.keys |= bit;
      else this.keys &= ~bit;
    };

    window.addEventListener('keydown', (e) => {
      this.audio.unlock();
      if (this.mode === 'dialogue') {
        if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          this.advanceDialogue();
        } else if (e.key === '1' || e.key === '2' || e.key === '3') {
          const idx = parseInt(e.key, 10) - 1;
          const btns = $('dlg-choices').querySelectorAll('.dlg-choice-btn');
          if (btns[idx]) btns[idx].click();
        }
        return;
      }
      if (e.code === 'Tab') { e.preventDefault(); this._swapDuo(); return; }
      if (e.code === 'KeyE') { this._triggerInteract(); return; }
      if (e.code === 'KeyF') { this._toggleCar(); return; }
      if (e.code === 'KeyJ') {
        if ($('dossier-modal').classList.contains('hidden')) this.openDossier();
        else this.closeDossier();
        return;
      }
      if (e.code === 'KeyT') { $('btn-tod').click(); return; }
      if (e.code === 'Escape') { this.closeDossier(); return; }
      setKey(e.code, true);
    });

    window.addEventListener('keyup', (e) => setKey(e.code, false));
    window.addEventListener('blur', () => { this.keys = 0; this.joyX = 0; this.joyY = 0; });

    // Responsive Touch Virtual Joystick (mobile & tablets)
    const pad = $('touch-pad');
    let touchId = null;
    let ox = 0, oy = 0;
    pad.addEventListener('pointerdown', (e) => {
      this.audio.unlock();
      touchId = e.pointerId;
      ox = e.clientX; oy = e.clientY;
      pad.setPointerCapture(e.pointerId);
    });
    pad.addEventListener('pointermove', (e) => {
      if (e.pointerId !== touchId) return;
      const dx = e.clientX - ox, dy = e.clientY - oy;
      const maxR = 48;
      const d = Math.hypot(dx, dy) || 1;
      const cl = Math.min(d, maxR);
      this.joyX = (dx / d) * (cl / maxR);
      this.joyY = (dy / d) * (cl / maxR);
    });
    const endJoy = (e) => {
      if (e.pointerId !== touchId) return;
      touchId = null; this.joyX = 0; this.joyY = 0;
    };
    pad.addEventListener('pointerup', endJoy);
    pad.addEventListener('pointercancel', endJoy);
  }
}

new MasqueradeApp();
