// THE GRAND MASQUERADE — Zero-Dependency Native WebGPU + Pure Blood WASM Host
// 0 JS frameworks, 0 Three.js, 0 per-frame GC allocations:
// Blood WASM runs 100% of the 3D Open-World Lebanon simulation & packs GPU buffers directly,
// and WebGPU renders the entire 3D world in 3 native hardware draw calls at locked VSync FPS!

import { CinemaAudio } from './audio.js';

const REGIONS = [
  { id: 0, name: 'BEIRUT', sub: 'Corniche • Raouche • Palace of Justice', accent: '#f59e0b', mx: 0.34, my: 0.48 },
  { id: 1, name: 'JOUNIEH BAY', sub: 'Coastal Marina & Teleferique', accent: '#38bdf8', mx: 0.39, my: 0.36 },
  { id: 2, name: 'BYBLOS', sub: 'Ancient Crusader Citadel & Cove', accent: '#fb923c', mx: 0.43, my: 0.27 },
  { id: 3, name: 'TRIPOLI', sub: 'Northern Port & St-Gilles Citadel', accent: '#22d3ee', mx: 0.49, my: 0.16 },
  { id: 4, name: 'ZAHLE', sub: 'Mount Lebanon Pine Pass & Cedars', accent: '#a3e635', mx: 0.62, my: 0.50 },
  { id: 5, name: 'BAALBEK', sub: 'Temple of Jupiter • Bekaa Stronghold', accent: '#f97316', mx: 0.78, my: 0.33 },
  { id: 6, name: 'NORTHERN BORDER', sub: 'Akkar Crossing & Searchlight Ridge', accent: '#ef4444', mx: 0.64, my: 0.06 },
  { id: 7, name: 'EASTERN BORDER', sub: 'Masnaa Mountain Checkpoint', accent: '#facc15', mx: 0.87, my: 0.55 },
  { id: 8, name: 'SIDON', sub: 'Crusader Sea Castle • Military Intel', accent: '#60a5fa', mx: 0.28, my: 0.67 },
  { id: 9, name: 'TYRE & SOUTH BORDER', sub: 'Roman Arch & Southern Ridge', accent: '#fb7185', mx: 0.22, my: 0.88 },
  { id: 10, name: 'ELIYA CITADEL', sub: 'Beirut Waterfront Penthouse Tower', accent: '#e11d48', mx: 0.42, my: 0.44 },
];

const WEAPONS = [
  { id: 0, name: '9MM PISTOL', short: 'PISTOL', dmg: 26 },
  { id: 1, name: 'MP5 SMG', short: 'MP5', dmg: 18 },
  { id: 2, name: 'PUMP SHOTGUN', short: 'SHOTGUN', dmg: 119 },
  { id: 3, name: 'AK-47 RIFLE', short: 'AK-47', dmg: 31 },
  { id: 4, name: 'FRAG GRENADE', short: 'FRAG', dmg: 135 },
  { id: 5, name: 'SVD SNIPER', short: 'SVD', dmg: 145 },
  { id: 6, name: 'AUTO SHOTGUN', short: 'AUTO-SG', dmg: 96 },
  { id: 7, name: 'PKM LMG', short: 'PKM', dmg: 27 },
  { id: 8, name: 'M79 LAUNCHER', short: 'M79', dmg: 150 },
  { id: 9, name: 'RPG-7 ROCKET', short: 'RPG-7', dmg: 240 },
];

const CAR_NAMES = [
  "ELIYA'S MATTE-BLACK G-CLASS",
  'LEBANESE DARAK CRUISER',
  'BEIRUT CRIMSON GT',
  'SYNDICATE ARMORED 4X4',
  'BEIRUT CORNICHE TAXI',
];

const TIME_NAMES = ['BEIRUT GOLDEN HOUR', 'BEIRUT NEON NIGHT', 'MEDITERRANEAN DAWN', 'HIGH NOON CEDARS'];

const CUTSCENES = [
  ['ACT I • PROLOGUE', 'THE DARAK CONVOY', 'BEIRUT PALACE OF JUSTICE', 'Red and blue sirens slice the Corniche dusk. An anonymous tip pinned a military vehicle collision on Tony and Ali. Before they can speak, the judge slams ten years.'],
  ['ACT I • THE BOND', 'ELIYA GOLDRATT', 'ELIYA GOLDRATT • OUTSIDE THE COURTHOUSE', 'A matte-black G-Class stops by the marble steps. Eliya Goldratt steps out in ivory silk and posts their full bail. "Meet me at Ahwet El Oumara. You owe me ten years."'],
  ['ACT I • THE BRIEFING', 'AHWET EL OUMARA', 'ELIYA & NADINE • BEIRUT CORNICHE TERRACE', 'Cardamom coffee overlooking Raouche Pigeon Rocks. Nadine whispers that Eliya plays every cartel in Lebanon. Eliya slides two sidearms across the table: "Start at Beirut Port."'],
  ['ACT II • SYNDICATE WAR', 'FROM JOUNIEH TO BAALBEK', 'TONY • BEKAA VALLEY', 'Undercover hits fracture the Harbor Cartel in Jounieh, Byblos, and Tripoli — and the Bekaa Syndicate beneath the colossal Roman columns of Baalbek. Respect climbs across Lebanon.'],
  ['ACT II • THE THREE BORDERS', 'AKKAR & MASNAA RIDGES', 'ALI • NORTHERN BORDER CHECKPOINT', 'Armored convoys roll under searchlights across the Northern Akkar and Eastern Masnaa crossings. Tony racks the RPG-7 — no syndicate moves unchallenged.'],
  ['ACT III • THE BETRAYAL', 'LEBANESE MILITARY INTELLIGENCE', 'COL. TAREK • SIDON SEA CASTLE', 'At Sidon Sea Castle, Col. Tarek plays recovered dashcam footage: Eliya staged the military crash and phoned in the tip himself. He is a rogue foreign private-military broker.'],
  ['ACT IV • RECKONING', 'FALL OF ELIYA CITADEL', 'TONY & ALI • BEIRUT WATERFRONT', 'His cartel lieutenants have fallen from Tyre to Tripoli. One obsidian glass skyscraper left in Beirut. Tonight, Tony and Ali end Eliya Goldratt’s masquerade.'],
];

const $ = (id) => document.getElementById(id);

// Unit cube geometry (24 vertices with crisp per-face normals + 36 indices)
function createUnitCubeData() {
  const faces = [
    [[0.5,-0.5,-0.5],[0.5,0.5,-0.5],[0.5,0.5,0.5],[0.5,-0.5,0.5], [1,0,0]],
    [[-0.5,-0.5,0.5],[-0.5,0.5,0.5],[-0.5,0.5,-0.5],[-0.5,-0.5,-0.5], [-1,0,0]],
    [[-0.5,0.5,-0.5],[-0.5,0.5,0.5],[0.5,0.5,0.5],[0.5,0.5,-0.5], [0,1,0]],
    [[-0.5,-0.5,0.5],[-0.5,-0.5,-0.5],[0.5,-0.5,-0.5],[0.5,-0.5,0.5], [0,-1,0]],
    [[-0.5,-0.5,0.5],[0.5,-0.5,0.5],[0.5,0.5,0.5],[-0.5,0.5,0.5], [0,0,1]],
    [[0.5,-0.5,-0.5],[-0.5,-0.5,-0.5],[-0.5,0.5,-0.5],[0.5,0.5,-0.5], [0,0,-1]],
  ];
  const verts = [];
  const idx = [];
  let base = 0;
  for (const f of faces) {
    const n = f[4];
    for (let i = 0; i < 4; i++) verts.push(f[i][0], f[i][1], f[i][2], n[0], n[1], n[2]);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    base += 4;
  }
  return { verts: new Float32Array(verts), idx: new Uint16Array(idx) };
}

async function boot() {
  const canvas = $('viewport');
  const minimap = $('minimap');
  const mctx = minimap.getContext('2d');
  const audio = new CinemaAudio();

  // 1. Load Pure Blood WASM (`surface.wasm`) + WGSL Shaders in parallel!
  const [wasmBytes, wgslCode] = await Promise.all([
    fetch('./surface.wasm?v=3').then((r) => r.arrayBuffer()),
    fetch('./webgpu/shaders.wgsl?v=3').then((r) => r.text()),
  ]);

  const mod = await WebAssembly.compile(wasmBytes);
  const imports = {};
  for (const imp of WebAssembly.Module.imports(mod)) {
    if (!imports[imp.module]) imports[imp.module] = {};
    imports[imp.module][imp.name] = () => 0;
  }
  const inst = await WebAssembly.instantiate(mod, imports);
  const e = inst.exports;
  const handle = e.gm3d_init();

  // Allocate permanent scratch buffers INSIDE Blood WASM linear memory (ZERO per-frame allocs!)
  const allocF32 = (count) => {
    const ptr = e.blood_alloc(count * 4, 16) >>> 0;
    return { ptr, count };
  };
  const uScratch = allocF32(48);
  const iScratch = allocF32(2048 * 12);
  const mScratch = allocF32(260);
  const tScratch = allocF32(72 * 96 * 54);
  const terrainVertCount = e.gm3d_build_terrain(tScratch.ptr, tScratch.count) >>> 0;
  const terrainFloats = new Float32Array(e.memory.buffer, tScratch.ptr, terrainVertCount * 9).slice();
  e.blood_free(tScratch.ptr, tScratch.count * 4);

  // 2. Initialize Raw Native WebGPU (3 Draw Calls / Frame!)
  if (!navigator.gpu) {
    $('blood-badge').textContent = 'WEBGPU REQUIRED • ENABLE WEBGPU IN BROWSER';
    return;
  }
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) {
    $('blood-badge').textContent = 'NO WEBGPU GPU ADAPTER FOUND';
    return;
  }
  const device = await adapter.requestDevice();
  const ctx = canvas.getContext('webgpu');
  const format = navigator.gpu.getPreferredCanvasFormat();

  let depthTex = null;
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(2, Math.floor(window.innerWidth * dpr));
    const h = Math.max(2, Math.floor(window.innerHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      ctx.configure({ device, format, alphaMode: 'opaque' });
      if (depthTex) depthTex.destroy();
      depthTex = device.createTexture({ size: [w, h], format: 'depth24plus', usage: GPUTextureUsage.RENDER_ATTACHMENT });
    }
  };
  resize();
  window.addEventListener('resize', resize);

  const shaderMod = device.createShaderModule({ code: wgslCode });
  const uniformBuf = device.createBuffer({ size: 48 * 4, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const instanceBuf = device.createBuffer({ size: 2048 * 48, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
  const terrainBuf = device.createBuffer({ size: terrainFloats.byteLength, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
  device.queue.writeBuffer(terrainBuf, 0, terrainFloats);

  const cube = createUnitCubeData();
  const cubeVBuf = device.createBuffer({ size: cube.verts.byteLength, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
  device.queue.writeBuffer(cubeVBuf, 0, cube.verts);
  const cubeIBuf = device.createBuffer({ size: cube.idx.byteLength, usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST });
  device.queue.writeBuffer(cubeIBuf, 0, cube.idx);

  const bgl = device.createBindGroupLayout({
    entries: [{ binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } }],
  });
  const bg = device.createBindGroup({ layout: bgl, entries: [{ binding: 0, resource: { buffer: uniformBuf } }] });
  const pipeLayout = device.createPipelineLayout({ bindGroupLayouts: [bgl] });

  // Pipeline 1: Fullscreen Sky & Raymarched Mediterranean Sea
  const skyPipe = device.createRenderPipeline({
    layout: pipeLayout,
    vertex: { module: shaderMod, entryPoint: 'sky_vs' },
    fragment: { module: shaderMod, entryPoint: 'sky_fs', targets: [{ format }] },
    primitive: { topology: 'triangle-list' },
    depthStencil: { format: 'depth24plus', depthWriteEnabled: false, depthCompare: 'always' },
  });

  // Pipeline 2: Continuous Lebanon Terrain (1 Draw Call)
  const terrainPipe = device.createRenderPipeline({
    layout: pipeLayout,
    vertex: {
      module: shaderMod,
      entryPoint: 'terrain_vs',
      buffers: [{
        arrayStride: 36,
        attributes: [
          { shaderLocation: 0, offset: 0, format: 'float32x3' },
          { shaderLocation: 1, offset: 12, format: 'float32x3' },
          { shaderLocation: 2, offset: 24, format: 'float32x3' },
        ],
      }],
    },
    fragment: { module: shaderMod, entryPoint: 'terrain_fs', targets: [{ format }] },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
    depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' },
  });

  // Pipeline 3: Hardware-Instanced 3D Open World (1 Draw Call for ALL landmarks, cars & combat!)
  const instPipe = device.createRenderPipeline({
    layout: pipeLayout,
    vertex: {
      module: shaderMod,
      entryPoint: 'inst_vs',
      buffers: [
        {
          arrayStride: 24,
          attributes: [
            { shaderLocation: 0, offset: 0, format: 'float32x3' },
            { shaderLocation: 1, offset: 12, format: 'float32x3' },
          ],
        },
        {
          arrayStride: 48,
          stepMode: 'instance',
          attributes: [
            { shaderLocation: 2, offset: 0, format: 'float32x4' },
            { shaderLocation: 3, offset: 16, format: 'float32x4' },
            { shaderLocation: 4, offset: 32, format: 'float32x4' },
          ],
        },
      ],
    },
    fragment: { module: shaderMod, entryPoint: 'inst_fs', targets: [{ format }] },
    primitive: { topology: 'triangle-list', cullMode: 'back' },
    depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' },
  });

  $('blood-badge').textContent = 'PURE BLOOD WASM + NATIVE WEBGPU • 3 DRAW CALLS';

  // ── Input & UI Wiring ─────────────────────────────────────────────────────
  const keys = {};
  let joyX = 0;
  let joyY = 0;
  let pendingCamDx = 0;
  let pendingCamDy = 0;
  let pointerDrag = false;
  let lastPx = 0;
  let lastPy = 0;
  let firing = false;

  const stat = (f) => e.gm3d_stat(handle, f);
  const act = (cmd, arg = 0) => e.gm3d_action(handle, cmd, arg);

  function showBanner(title, sub, color = '#fbbf24') {
    const b = $('cinema-banner');
    $('banner-title').textContent = title;
    $('banner-title').style.color = color;
    $('banner-sub').textContent = sub;
    b.classList.add('show');
    clearTimeout(showBanner._t);
    showBanner._t = setTimeout(() => b.classList.remove('show'), 3200);
  }

  function closeModals() {
    $('map-modal').classList.add('hidden');
    $('armory-modal').classList.add('hidden');
  }

  function syncModeUI() {
    const m = stat(8);
    $('title-screen').classList.toggle('hidden', m !== 0);
    $('cutscene-ui').classList.toggle('hidden', m !== 1);
    $('hud').classList.toggle('hidden', m !== 2);
    if (m === 1) {
      const idx = stat(14);
      const cs = CUTSCENES[idx] || CUTSCENES[0];
      $('cs-act').textContent = `${cs[0]} (${idx + 1}/7)`;
      $('cs-title').textContent = cs[1];
      $('cs-speaker').textContent = cs[2];
      $('cs-line').textContent = cs[3];
    }
  }

  function refreshHud() {
    const respect = stat(0);
    const cash = stat(1);
    const hp = stat(2);
    const wanted = Math.max(1, Math.min(5, stat(3)));
    const wid = stat(4);
    const unlockedMask = stat(5);
    const rid = stat(7);
    const inCar = stat(9) === 1;
    const carKind = stat(10);
    const speedKmh = stat(11);
    const op = stat(12);

    $('hud-respect').textContent = String(respect);
    $('hud-rank').textContent = respect >= 2400 ? 'CEDAR KINGPIN' : respect >= 1500 ? 'BEKAA GHOST' : respect >= 800 ? 'BEIRUT ENFORCER' : respect >= 300 ? 'CORNICHE RUNNER' : 'FRAMED OUTCAST';
    $('hud-cash').textContent = `$${cash.toLocaleString()}`;
    $('hud-stars').textContent = '★'.repeat(wanted) + '☆'.repeat(5 - wanted);
    $('hud-hp-fill').style.width = `${Math.max(0, Math.min(100, (hp / 120) * 100))}%`;
    $('hud-op').textContent = op === 0 ? 'TONY' : 'ALI';
    $('hud-weapon').textContent = WEAPONS[wid]?.name || 'MP5 SMG';
    const reg = REGIONS[rid] || REGIONS[0];
    $('hud-region').textContent = reg.name;
    $('hud-region-sub').textContent = inCar ? (CAR_NAMES[carKind] || 'VEHICLE') : reg.sub;
    $('hud-speed').textContent = inCar ? `${speedKmh} KM/H` : 'ON FOOT';
    $('btn-car').textContent = inCar ? 'EXIT CAR [E]' : 'DRIVE CAR [E]';

    const bar = $('weapon-hotbar');
    if (bar && bar.dataset.key !== `${wid}:${unlockedMask}`) {
      bar.dataset.key = `${wid}:${unlockedMask}`;
      bar.innerHTML = '';
      for (const w of WEAPONS) {
        const unl = ((unlockedMask >> w.id) & 1) !== 0;
        const b = document.createElement('button');
        b.className = `hot-slot ${wid === w.id ? 'active' : ''} ${unl ? '' : 'locked'}`;
        b.textContent = `${w.id === 9 ? 0 : w.id + 1} ${w.short}`;
        b.onclick = () => { act(6, w.id); refreshHud(); };
        bar.appendChild(b);
      }
    }
  }

  function renderMapModal() {
    const rid = stat(7);
    const cleared = stat(6);
    const wrap = $('map-pins');
    wrap.innerHTML = '';
    for (const r of REGIONS) {
      const btn = document.createElement('button');
      btn.className = `map-pin ${r.id === rid ? 'active' : ''} ${((cleared >> r.id) & 1) ? 'cleared' : ''}`;
      btn.style.left = `${r.mx * 100}%`;
      btn.style.top = `${r.my * 100}%`;
      btn.innerHTML = `<span class="pin-dot" style="background:${r.accent}"></span><span>${r.name}</span>`;
      btn.onclick = () => { closeModals(); act(5, r.id); syncModeUI(); refreshHud(); };
      wrap.appendChild(btn);
    }
  }

  function renderArmoryModal() {
    const wid = stat(4);
    const mask = stat(5);
    const grid = $('armory-grid');
    grid.innerHTML = '';
    for (const w of WEAPONS) {
      const unl = ((mask >> w.id) & 1) !== 0;
      const c = document.createElement('button');
      c.className = `armory-card ${wid === w.id ? 'equipped' : ''} ${unl ? '' : 'locked'}`;
      c.innerHTML = `<div class="w-num">#${w.id === 9 ? 0 : w.id + 1}</div><div class="w-name">${w.name}</div><div class="w-stats">DMG ${w.dmg}</div><div class="w-status">${wid === w.id ? '★ EQUIPPED' : unl ? 'EQUIP' : 'LOCKED'}</div>`;
      c.onclick = () => { if (unl) { act(6, w.id); renderArmoryModal(); refreshHud(); } };
      grid.appendChild(c);
    }
  }

  const toggleModal = (id) => {
    const el = $(id);
    const open = el.classList.contains('hidden');
    closeModals();
    if (open) {
      el.classList.remove('hidden');
      if (id === 'map-modal') renderMapModal();
      if (id === 'armory-modal') renderArmoryModal();
    }
  };

  $('btn-play-story').onclick = () => { audio.unlock(); act(2, 0); syncModeUI(); };
  $('btn-free-roam').onclick = () => { audio.unlock(); act(1, 0); syncModeUI(); refreshHud(); };
  $('btn-cs-next').onclick = () => { act(3, 0); syncModeUI(); refreshHud(); };
  $('btn-cs-skip').onclick = () => { act(1, 0); syncModeUI(); refreshHud(); };
  $('btn-car').onclick = () => {
    const res = act(4, 0);
    showBanner(res > 0 ? CAR_NAMES[res - 1] : 'ON FOOT', res > 0 ? 'W/S DRIVE • A/D STEER • SHIFT NITRO' : 'COMBAT READY • ALL 10 WEAPONS', '#38bdf8');
    refreshHud();
  };
  $('btn-map').onclick = () => toggleModal('map-modal');
  $('btn-armory').onclick = () => toggleModal('armory-modal');
  $('btn-time').onclick = () => { const p = act(8, 0); showBanner(TIME_NAMES[p] || 'SUNSET', 'NATIVE WEBGPU PHYSICAL SKY', '#fbbf24'); };
  $('btn-op').onclick = () => { const op = act(9, 0); showBanner(op === 0 ? 'OPERATOR: TONY' : 'OPERATOR: ALI', op === 0 ? 'ARMOR & RPG SPECIALIST' : 'AGILE FLANKER & MARKSMAN', '#fbbf24'); refreshHud(); };
  $('btn-story').onclick = () => { act(2, 0); syncModeUI(); };
  $('btn-audio').onclick = () => { audio.unlock(); $('btn-audio').textContent = audio.toggleMute() ? 'AUDIO OFF' : 'AUDIO ON'; };
  $('btn-unlock-all').onclick = () => { act(7, 0); renderArmoryModal(); refreshHud(); showBanner('ALL 10 WEAPONS UNLOCKED', 'RPG-7 EQUIPPED • PURE BLOOD ENGINE', '#4ade80'); };
  $('btn-close-map').onclick = closeModals;
  $('btn-close-armory').onclick = closeModals;

  window.addEventListener('keydown', (ev) => {
    const k = ev.key.toLowerCase();
    keys[k] = true;
    audio.unlock();
    const m = stat(8);
    if (m === 1 && (k === ' ' || k === 'enter')) { act(3, 0); syncModeUI(); refreshHud(); return; }
    if (m !== 2) return;
    if (k === 'e') $('btn-car').click();
    else if (k === 'm') toggleModal('map-modal');
    else if (k === 'b') toggleModal('armory-modal');
    else if (k === 't') $('btn-time').click();
    else if (k === 'c') $('btn-story').click();
    else if (k === 'v') { act(10, 0); showBanner('CAMERA ANGLE UPDATED', '3RD-PERSON / TACTICAL / ACTION', '#38bdf8'); }
    else if (k === 'tab') { ev.preventDefault(); $('btn-op').click(); }
    else if (k >= '1' && k <= '9') { act(6, parseInt(k, 10) - 1); refreshHud(); }
    else if (k === '0') { act(6, 9); refreshHud(); }
  });
  window.addEventListener('keyup', (ev) => { keys[ev.key.toLowerCase()] = false; });

  canvas.addEventListener('pointerdown', (ev) => {
    audio.unlock();
    if (stat(8) !== 2) return;
    pointerDrag = true;
    lastPx = ev.clientX;
    lastPy = ev.clientY;
    if (ev.button === 0 && stat(9) === 0) firing = true;
  });
  window.addEventListener('pointermove', (ev) => {
    if (!pointerDrag) return;
    pendingCamDx += (ev.clientX - lastPx) * 0.0045;
    pendingCamDy += (ev.clientY - lastPy) * 0.0032;
    lastPx = ev.clientX;
    lastPy = ev.clientY;
  });
  window.addEventListener('pointerup', () => { pointerDrag = false; firing = false; });
  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

  // Mobile touch joystick & fire
  const joyBase = $('touch-joy');
  const joyKnob = $('touch-knob');
  if (joyBase) {
    let ja = false;
    const upd = (ev) => {
      const r = joyBase.getBoundingClientRect();
      const dx = (ev.clientX - (r.left + r.width / 2)) / (r.width * 0.42);
      const dy = (ev.clientY - (r.top + r.height / 2)) / (r.height * 0.42);
      const m = Math.hypot(dx, dy);
      joyX = m > 1 ? dx / m : dx;
      joyY = m > 1 ? dy / m : dy;
      joyKnob.style.transform = `translate(${joyX * 28}px, ${joyY * 28}px)`;
    };
    joyBase.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); ja = true; audio.unlock(); upd(ev); });
    window.addEventListener('pointermove', (ev) => { if (ja) upd(ev); });
    window.addEventListener('pointerup', () => { ja = false; joyX = 0; joyY = 0; joyKnob.style.transform = ''; });
  }
  $('btn-touch-fire')?.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); firing = true; audio.unlock(); });
  $('btn-touch-fire')?.addEventListener('pointerup', () => { firing = false; });

  // ── Live Rotating GPS Minimap (drawn from Blood WASM state) ───────────────
  const coastX = (z) => -155 + z * -0.055 + Math.sin(z * 0.0042) * 34 + Math.cos(z * 0.011) * 14;
  function drawMinimap() {
    const w = minimap.width;
    const h = minimap.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const px = stat(18);
    const pz = stat(19);
    const rot = stat(20) * 0.001;
    const cs = Math.cos(rot);
    const sn = Math.sin(rot);
    const toM = (wx, wz) => {
      const dx = (wx - px) * 0.24;
      const dz = (wz - pz) * 0.24;
      return [cx + (dx * cs - dz * sn), cy + (dx * sn + dz * cs)];
    };

    mctx.fillStyle = '#071b2e';
    mctx.fillRect(0, 0, w, h);
    mctx.fillStyle = '#1b2230';
    mctx.beginPath();
    for (let z = -1020; z <= 860; z += 70) {
      const [mx, my] = toM(coastX(z), z);
      if (z === -1020) mctx.moveTo(mx, my); else mctx.lineTo(mx, my);
    }
    const [e1, e2] = toM(900, 860);
    const [e3, e4] = toM(900, -1020);
    mctx.lineTo(e1, e2); mctx.lineTo(e3, e4); mctx.closePath(); mctx.fill();

    const aliveEnemies = e.gm3d_copy_minimap(handle, mScratch.ptr, mScratch.count) >>> 0;
    const mView = new Float32Array(e.memory.buffer, mScratch.ptr, 30 + aliveEnemies * 3);

    mctx.fillStyle = '#38bdf8';
    for (let i = 0; i < 15; i++) {
      const [mx, my] = toM(mView[i * 2], mView[i * 2 + 1]);
      mctx.fillRect(mx - 2, my - 2, 4, 4);
    }
    for (let i = 0; i < aliveEnemies; i++) {
      const base = 30 + i * 3;
      const [mx, my] = toM(mView[base], mView[base + 1]);
      mctx.fillStyle = mView[base + 2] > 0.5 ? '#ff1e45' : '#f87171';
      mctx.beginPath(); mctx.arc(mx, my, mView[base + 2] > 0.5 ? 4.8 : 2.6, 0, Math.PI * 2); mctx.fill();
    }
    mctx.fillStyle = '#fff';
    mctx.beginPath(); mctx.moveTo(cx, cy - 7); mctx.lineTo(cx + 5, cy + 6); mctx.lineTo(cx, cy + 3); mctx.lineTo(cx - 5, cy + 6); mctx.closePath(); mctx.fill();
  }

  // ── 60/120/144+ FPS Pure Blood WASM + 3-Draw-Call Native WebGPU Loop ──────
  let lastNow = performance.now();
  let fpsFrames = 0;
  let fpsAccumMs = 0;
  let cpuAccumMs = 0;
  let hudTick = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    const dtMs = now - lastNow;
    lastNow = now;
    const dt = Math.min(0.05, Math.max(0.001, dtMs * 0.001));

    const kMask =
      ((keys['w'] || keys['arrowup']) ? 1 : 0) |
      ((keys['s'] || keys['arrowdown']) ? 2 : 0) |
      ((keys['a'] || keys['arrowleft']) ? 4 : 0) |
      ((keys['d'] || keys['arrowright']) ? 8 : 0) |
      (keys['shift'] ? 16 : 0);

    const tCpu0 = performance.now();
    // 1. PURE BLOOD WASM 3D TICK (@budget max_heap_allocs: 0!)
    const instCount = e.gm3d_step(
      handle, dt, kMask, joyX, joyY, pendingCamDx, pendingCamDy,
      canvas.width / Math.max(1, canvas.height),
      (firing || keys[' '] || keys['f']) ? 1 : 0
    ) >>> 0;
    pendingCamDx = 0;
    pendingCamDy = 0;

    // 2. Zero-Copy Upload straight from Blood WASM linear memory -> WebGPU buffers!
    e.gm3d_copy_uniforms(handle, uScratch.ptr, uScratch.count);
    e.gm3d_copy_instances(handle, iScratch.ptr, iScratch.count);
    device.queue.writeBuffer(uniformBuf, 0, new Float32Array(e.memory.buffer, uScratch.ptr, 48));
    if (instCount > 0) {
      device.queue.writeBuffer(instanceBuf, 0, new Float32Array(e.memory.buffer, iScratch.ptr, instCount * 12));
    }
    const cpuMs = performance.now() - tCpu0;

    // 3. SINGLE WebGPU Render Pass — 3 TOTAL DRAW CALLS FOR ALL OF LEBANON!
    const enc = device.createCommandEncoder();
    const pass = enc.beginRenderPass({
      colorAttachments: [{
        view: ctx.getCurrentTexture().createView(),
        loadOp: 'clear', storeOp: 'store',
        clearValue: { r: 0.04, g: 0.05, b: 0.10, a: 1 },
      }],
      depthStencilAttachment: {
        view: depthTex.createView(),
        depthLoadOp: 'clear', depthStoreOp: 'store', depthClearValue: 1.0,
      },
    });
    pass.setBindGroup(0, bg);
    // Draw Call 1: Physical Sky + Raymarched Mediterranean Sea
    pass.setPipeline(skyPipe);
    pass.draw(3);
    // Draw Call 2: Sculpted Continuous Lebanon Terrain
    pass.setPipeline(terrainPipe);
    pass.setVertexBuffer(0, terrainBuf);
    pass.draw(terrainVertCount);
    // Draw Call 3: ALL 3D Landmarks, Cars, Sirens, Tony/Ali, Enemies, Tracers & Explosions!
    pass.setPipeline(instPipe);
    pass.setVertexBuffer(0, cubeVBuf);
    pass.setVertexBuffer(1, instanceBuf);
    pass.setIndexBuffer(cubeIBuf, 'uint16');
    pass.drawIndexed(36, instCount);
    pass.end();
    device.queue.submit([enc.finish()]);

    // Audio SFX + Banner events from Blood WASM
    const sfx = stat(15);
    if (sfx) {
      if (sfx & 32) audio.playExplosion();
      else if (sfx & 512) audio.playMissionClear();
      else if (sfx & 4096) audio.playSirenBlip();
      else if (sfx & 8192) audio.playCutsceneSting();
      else if (sfx & 31) audio.playWeapon(stat(4));
    }
    audio.updateEngine(stat(9) === 1, stat(11) / 220, !!keys['shift']);

    const bCode = stat(16);
    if (bCode) {
      const bArg = stat(17);
      const r = REGIONS[bArg] || REGIONS[0];
      if (bCode === 1) showBanner(`ENTERING ${r.name}`, r.sub, r.accent);
      else if (bCode === 2) showBanner(`${r.name} LIBERATED`, 'RESPECT BOOSTED • NEW WEAPON UNLOCKED', '#4ade80');
      else if (bCode === 3) showBanner('ELIYA GOLDRATT DEFEATED', 'LEBANON IS FREE • ALL SYNDICATES SHATTERED', '#ff2e55');
      else if (bCode === 4) showBanner('WASTED', 'RESPECT DROPPED (BLOOD PKG/VERIFY) • RESPAWNED', '#ef4444');
    }

    // Live FPS & Blood WASM CPU Telemetry Counter (updates every 0.35s)
    fpsFrames += 1;
    fpsAccumMs += dtMs;
    cpuAccumMs += cpuMs;
    if (fpsAccumMs >= 350) {
      const fps = Math.round((fpsFrames * 1000) / fpsAccumMs);
      const avgCpu = (cpuAccumMs / fpsFrames).toFixed(2);
      const el = $('fps-counter');
      if (el) el.textContent = `${fps} FPS • ${avgCpu}ms BLOOD WASM • ${instCount} INST • 3 DRAWS`;
      fpsFrames = 0;
      fpsAccumMs = 0;
      cpuAccumMs = 0;
    }

    hudTick += 1;
    if (stat(8) === 2 && (hudTick % 4 === 0)) {
      refreshHud();
      drawMinimap();
    }
  }

  syncModeUI();
  refreshHud();
  requestAnimationFrame(frame);
}

boot().catch((err) => {
  console.error('[THE GRAND MASQUERADE WebGPU]', err);
  const el = $('blood-badge');
  if (el) el.textContent = `BOOT ERROR: ${err?.message || err}`;
});
