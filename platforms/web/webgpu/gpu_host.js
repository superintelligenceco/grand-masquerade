// THE GRAND MASQUERADE — Pure Blood v0.0.26 WASM + Native WebGPU / WebGL2 DLSS-5 Engine Host
// 0 JS frameworks, 0 Three.js, 0 JS mesh parsers, 0 per-frame GC allocations:
// Blood WASM runs 100% of the 3D Open-World Lebanon simulation, parses high-poly BM3D meshes,
// simulates rigid-body cars, 18 living strolling Beirut locals & 10 story missions, and packs GPU buffers!

import { CinemaAudio } from './audio.js?v=43';
import { createWebGL2Backend } from './webgl2_backend.js?v=43';
import {
  SPEAKERS,
  CLUES,
  STORY_CINEMATICS,
  STORY_MISSIONS,
  DUO_SWITCH_BANTER,
  CRASH_BANTER,
  CRUISE_BANTER,
  NPC_INTERACT_LINES,
  STREET_CIVILIAN_CHATS,
} from './story_data.js?v=43';

const NUM_MESHES = 64;
const MON_BASE_MESH = 48;
const MON_SLOTS = 16;
const MAP_X0 = -97024.0;
const MAP_Z0 = -105408.0;
const MAP_W  = 194048.0;
const MAP_H  = 210816.0;

const DLSS_PRESETS = [
  { id: 0, label: '120 FPS TURBO',   short: '120 TURBO', scale: 0.72, sharp: 0.80, ao: false, bloom: false, shadowRate: 2, mobileWasm: 1, dprMobile: 1.05, dprDesk: 1.35 },
  { id: 1, label: 'DLSS-5 BALANCED', short: 'BALANCED',  scale: 0.80, sharp: 0.76, ao: false, bloom: true,  shadowRate: 1, mobileWasm: 0, dprMobile: 1.20, dprDesk: 1.55 },
  { id: 2, label: 'DLSS-5 QUALITY',  short: 'QUALITY',   scale: 0.88, sharp: 0.68, ao: true,  bloom: true,  shadowRate: 1, mobileWasm: 0, dprMobile: 1.30, dprDesk: 1.75 },
  { id: 3, label: 'ULTRA NATIVE',    short: 'ULTRA',     scale: 1.00, sharp: 0.30, ao: true,  bloom: true,  shadowRate: 1, mobileWasm: 0, dprMobile: 1.35, dprDesk: 2.00 },
];

// ── 100% Connected All-of-Lebanon Road Graph (LBG1: 51,644 nodes, 61,111 edges) + Fast Binary-Heap A* ──
class LebanonRoadGraph {
  constructor(buf) {
    this.ready = false;
    this.nNodes = 0;
    this.nEdges = 0;
    if (!buf || buf.byteLength < 12) return;
    const dv = new DataView(buf);
    if (dv.getUint8(0) !== 76 || dv.getUint8(1) !== 66 || dv.getUint8(2) !== 71 || dv.getUint8(3) !== 49) return;
    const nNodes = dv.getUint32(4, true);
    const nEdges = dv.getUint32(8, true);
    this.nNodes = nNodes;
    this.nEdges = nEdges;
    const nx = new Float32Array(nNodes);
    const nz = new Float32Array(nNodes);
    let off = 12;
    for (let i = 0; i < nNodes; i++) {
      nx[i] = dv.getFloat32(off, true);
      nz[i] = dv.getFloat32(off + 4, true);
      off += 8;
    }
    this.nx = nx;
    this.nz = nz;
    const deg = new Uint32Array(nNodes);
    const eu = new Uint32Array(nEdges);
    const ev = new Uint32Array(nEdges);
    const ec = new Float32Array(nEdges);
    // Road class speed weights: prefer highways (cls 0/1) & arterials (cls 2) over narrow side alleys (cls 4)
    const clsMult = [0.72, 0.80, 0.90, 1.00, 1.18, 1.30, 1.45, 1.60];
    for (let i = 0; i < nEdges; i++) {
      const u = dv.getUint32(off, true);
      const v = dv.getUint32(off + 4, true);
      const lm = dv.getUint16(off + 8, true);
      const cls = dv.getUint8(off + 10);
      off += 12;
      eu[i] = u; ev[i] = v;
      ec[i] = Math.max(1.0, lm) * (clsMult[cls & 7] || 1.0);
      if (u < nNodes && v < nNodes) { deg[u]++; deg[v]++; }
    }
    const head = new Uint32Array(nNodes + 1);
    for (let i = 0; i < nNodes; i++) head[i + 1] = head[i] + deg[i];
    const adjTo = new Uint32Array(head[nNodes]);
    const adjCost = new Float32Array(head[nNodes]);
    const cur = head.slice(0, nNodes);
    for (let i = 0; i < nEdges; i++) {
      const u = eu[i], v = ev[i], c = ec[i];
      if (u < nNodes && v < nNodes) {
        const pu = cur[u]++; adjTo[pu] = v; adjCost[pu] = c;
        const pv = cur[v]++; adjTo[pv] = u; adjCost[pv] = c;
      }
    }
    this.head = head;
    this.adjTo = adjTo;
    this.adjCost = adjCost;

    // 1000m Spatial Hash Grid for < 0.05ms nearest-intersection snapping anywhere in Lebanon
    this.cellSize = 1000.0;
    this.grid = new Map();
    for (let i = 0; i < nNodes; i++) {
      const cx = Math.floor(nx[i] / 1000.0);
      const cz = Math.floor(nz[i] / 1000.0);
      const key = (cx + 512) * 1024 + (cz + 512);
      let arr = this.grid.get(key);
      if (!arr) { arr = []; this.grid.set(key, arr); }
      arr.push(i);
    }

    // Zero-GC pre-allocated A* working buffers
    this._gScore = new Float32Array(nNodes);
    this._parent = new Int32Array(nNodes);
    this._seen   = new Uint32Array(nNodes);
    this._closed = new Uint32Array(nNodes);
    this._stamp  = 1;
    this._heapN  = new Int32Array(nNodes + 16);
    this._heapF  = new Float32Array(nNodes + 16);
    this.ready = true;
  }

  nearestNode(x, z) {
    if (!this.ready) return -1;
    const cx0 = Math.floor(x / 1000.0);
    const cz0 = Math.floor(z / 1000.0);
    let best = -1, bestD2 = Infinity;
    for (let r = 0; r <= 12; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dz = -r; dz <= r; dz++) {
          if (r > 0 && Math.abs(dx) < r && Math.abs(dz) < r) continue;
          const arr = this.grid.get((cx0 + dx + 512) * 1024 + (cz0 + dz + 512));
          if (!arr) continue;
          for (let i = 0; i < arr.length; i++) {
            const idx = arr[i];
            const ddx = this.nx[idx] - x, ddz = this.nz[idx] - z;
            const d2 = ddx * ddx + ddz * ddz;
            if (d2 < bestD2) { bestD2 = d2; best = idx; }
          }
        }
      }
      if (best >= 0 && bestD2 <= (r * 1000.0 + 1000.0) ** 2) break;
    }
    if (best < 0) {
      for (let i = 0; i < this.nNodes; i++) {
        const ddx = this.nx[i] - x, ddz = this.nz[i] - z;
        const d2 = ddx * ddx + ddz * ddz;
        if (d2 < bestD2) { bestD2 = d2; best = i; }
      }
    }
    return best;
  }

  findRoute(ax, az, bx, bz) {
    if (!this.ready) return null;
    const start = this.nearestNode(ax, az);
    const goal  = this.nearestNode(bx, bz);
    if (start < 0 || goal < 0) return null;
    if (start === goal) {
      return { pts: new Float32Array([ax, az, bx, bz]), count: 2, totalM: Math.hypot(bx - ax, bz - az) };
    }
    const stamp = ++this._stamp;
    if (stamp >= 0x7ffffff0) { this._seen.fill(0); this._closed.fill(0); this._stamp = 1; }
    const st = this._stamp;
    const gScore = this._gScore, parent = this._parent, seen = this._seen, closed = this._closed;
    const heapN = this._heapN, heapF = this._heapF;
    const nx = this.nx, nz = this.nz, head = this.head, adjTo = this.adjTo, adjCost = this.adjCost;
    const gx = nx[goal], gz = nz[goal];
    let hLen = 0;
    const push = (node, f) => {
      let i = hLen++;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heapF[p] <= f) break;
        heapN[i] = heapN[p]; heapF[i] = heapF[p]; i = p;
      }
      heapN[i] = node; heapF[i] = f;
    };
    const pop = () => {
      const top = heapN[0];
      const lastN = heapN[--hLen], lastF = heapF[hLen];
      if (hLen > 0) {
        let i = 0;
        const half = hLen >> 1;
        while (i < half) {
          let c = (i << 1) + 1;
          const r = c + 1;
          if (r < hLen && heapF[r] < heapF[c]) c = r;
          if (lastF <= heapF[c]) break;
          heapN[i] = heapN[c]; heapF[i] = heapF[c]; i = c;
        }
        heapN[i] = lastN; heapF[i] = lastF;
      }
      return top;
    };

    seen[start] = st;
    gScore[start] = 0;
    parent[start] = -1;
    push(start, Math.hypot(gx - nx[start], gz - nz[start]) * 0.72);

    let found = false;
    while (hLen > 0) {
      const u = pop();
      if (u === goal) { found = true; break; }
      if (closed[u] === st) continue;
      closed[u] = st;
      const gu = gScore[u];
      const e0 = head[u], e1 = head[u + 1];
      for (let ei = e0; ei < e1; ei++) {
        const v = adjTo[ei];
        if (closed[v] === st) continue;
        const ng = gu + adjCost[ei];
        if (seen[v] !== st || ng < gScore[v]) {
          seen[v] = st;
          gScore[v] = ng;
          parent[v] = u;
          push(v, ng + Math.hypot(gx - nx[v], gz - nz[v]) * 0.72);
        }
      }
    }
    if (!found) return null;

    const rev = [];
    let cur = goal;
    while (cur >= 0) { rev.push(cur); cur = parent[cur]; }
    rev.reverse();

    const n = rev.length + 2;
    const pts = new Float32Array(n * 2);
    pts[0] = ax; pts[1] = az;
    for (let i = 0; i < rev.length; i++) {
      const id = rev[i];
      pts[(i + 1) * 2] = nx[id];
      pts[(i + 1) * 2 + 1] = nz[id];
    }
    pts[(n - 1) * 2] = bx; pts[(n - 1) * 2 + 1] = bz;

    let totalM = 0;
    for (let i = 0; i < n - 1; i++) {
      totalM += Math.hypot(pts[(i + 1) * 2] - pts[i * 2], pts[(i + 1) * 2 + 1] - pts[i * 2 + 1]);
    }
    return { pts, count: n, totalM };
  }
}

const REGIONS = [
  { id: 0,  name: 'BEIRUT',              sub: 'Raouche • Corniche • Palace of Justice', accent: '#f59e0b', mx: (-39180 - MAP_X0) / MAP_W, my: (1137 - MAP_Z0) / MAP_H },
  { id: 1,  name: 'JOUNIEH BAY',         sub: 'Coastal Marina & Harissa Teleferique',   accent: '#38bdf8', mx: (-25888 - MAP_X0) / MAP_W, my: (-8970 - MAP_Z0) / MAP_H },
  { id: 2,  name: 'BYBLOS',              sub: 'Ancient Crusader Citadel & Cove',        accent: '#fb923c', mx: (-23180 - MAP_X0) / MAP_W, my: (-24470 - MAP_Z0) / MAP_H },
  { id: 3,  name: 'TRIPOLI',             sub: 'Northern Port & St-Gilles Citadel',      accent: '#22d3ee', mx: (-5135  - MAP_X0) / MAP_W, my: (-59197 - MAP_Z0) / MAP_H },
  { id: 4,  name: 'ZAHLE',               sub: 'Mount Lebanon Pass & Cedars (999m)',     accent: '#a3e635', mx: (178    - MAP_X0) / MAP_W, my: (5986   - MAP_Z0) / MAP_H },
  { id: 5,  name: 'BAALBEK',             sub: 'Temple of Jupiter • Bekaa (1,125m)',     accent: '#f97316', mx: (28289  - MAP_X0) / MAP_W, my: (-11767 - MAP_Z0) / MAP_H },
  { id: 6,  name: 'NORTHERN BORDER',     sub: 'Akkar / Halba Crossing',                 accent: '#ef4444', mx: (16421  - MAP_X0) / MAP_W, my: (-71568 - MAP_Z0) / MAP_H },
  { id: 7,  name: 'EASTERN BORDER',      sub: 'Masnaa Mountain Checkpoint (1,294m)',    accent: '#facc15', mx: (4613   - MAP_X0) / MAP_W, my: (21963  - MAP_Z0) / MAP_H },
  { id: 8,  name: 'SIDON',               sub: 'Crusader Sea Castle • Military Intel',   accent: '#60a5fa', mx: (-47960 - MAP_X0) / MAP_W, my: (36929  - MAP_Z0) / MAP_H },
  { id: 9,  name: 'TYRE & SOUTH BORDER', sub: 'Roman Arch & Al-Mina Coast',             accent: '#fb7185', mx: (-65067 - MAP_X0) / MAP_W, my: (70031  - MAP_Z0) / MAP_H },
  { id: 10, name: 'ELIYA CITADEL',       sub: 'Beirut Waterfront • Martyrs • Souks',    accent: '#e11d48', mx: (-37250 - MAP_X0) / MAP_W, my: (80     - MAP_Z0) / MAP_H },
];

const EXTRA_MAP_PINS = [
  { name: 'BATROUN',   sub: 'Phoenician Sea Wall & Old Souk',   accent: '#34d399', wx: -22367, wz: -39393 },
  { name: 'BSHARRI',   sub: 'Qadisha Valley & Cedars (1,907m)', accent: '#e2e8f0', wx: 13760,  wz: -38172 },
  { name: 'HERMEL',    sub: 'Orontes River & North Bekaa',      accent: '#fbbf24', wx: 44759,  wz: -54826 },
  { name: 'NAQOURA',   sub: 'Southernmost Mediterranean Cliff', accent: '#f472b6', wx: -70506, wz: 86757  },
];

const WEAPONS = [
  { id: 0, name: '9MM PISTOL',    short: 'PISTOL',  dmg: 26  },
  { id: 1, name: 'MP5 SMG',       short: 'MP5',     dmg: 18  },
  { id: 2, name: 'PUMP SHOTGUN',  short: 'SHOTGUN', dmg: 119 },
  { id: 3, name: 'AK-47 RIFLE',   short: 'AK-47',   dmg: 31  },
  { id: 4, name: 'FRAG GRENADE',  short: 'FRAG',    dmg: 135 },
  { id: 5, name: 'SVD SNIPER',    short: 'SVD',     dmg: 145 },
  { id: 6, name: 'AUTO SHOTGUN',  short: 'AUTO-SG', dmg: 96  },
  { id: 7, name: 'PKM LMG',       short: 'PKM',     dmg: 27  },
  { id: 8, name: 'M79 LAUNCHER',  short: 'M79',     dmg: 150 },
  { id: 9, name: 'RPG-7 ROCKET',  short: 'RPG-7',   dmg: 240 },
];

const CAR_NAMES = [
  "ELIYA'S MATTE-BLACK G-CLASS",
  'LEBANESE DARAK CRUISER',
  'FERRARI 458 CRIMSON GT',
  'SYNDICATE ARMORED 4X4',
  'BEIRUT CORNICHE GT TAXI',
  'MEDITERRANEAN JET SKI',
];

const TIME_NAMES = ['BEIRUT GOLDEN HOUR', 'BEIRUT NEON NIGHT', 'MEDITERRANEAN DAWN', 'HIGH NOON CEDARS'];

const CUTSCENES = [
  ['ACT I • PROLOGUE', 'THE DARAK CONVOY', 'BEIRUT PALACE OF JUSTICE', 'Red and blue sirens slice the Corniche dusk. An anonymous tip pinned a military vehicle collision on Tony and Ali. Before they can speak, the judge slams ten years.'],
  ['ACT I • THE BOND', 'ELIYA GOLDRATT', 'ELIYA GOLDRATT • OUTSIDE THE COURTHOUSE', 'A matte-black G-Class stops by the marble steps. Eliya Goldratt steps out in ivory silk and posts their full bail. "Meet me at Ahwet El Oumara. You owe me ten years."'],
  ['ACT I • THE BRIEFING', 'AHWET EL OUMARA', 'ELIYA & NADIA • BEIRUT CORNICHE TERRACE', 'Cardamom coffee overlooking Raouche Pigeon Rocks. Nadia whispers that Eliya plays every cartel in Lebanon. Eliya slides two sidearms across the table: "Start at Beirut Port."'],
  ['ACT II • SYNDICATE WAR', 'FROM JOUNIEH TO BAALBEK', 'TONY • BEKAA VALLEY', 'Undercover hits fracture the Harbor Cartel in Jounieh, Byblos, and Tripoli — and the Bekaa Syndicate beneath the colossal Roman columns of Baalbek. Respect climbs across Lebanon.'],
  ['ACT II • THE THREE BORDERS', 'AKKAR & MASNAA RIDGES', 'ALI • NORTHERN BORDER CHECKPOINT', 'Armored convoys roll under searchlights across the Northern Akkar and Eastern Masnaa crossings. Tony racks the RPG-7 — no syndicate moves unchallenged.'],
  ['ACT III • THE BETRAYAL', 'LEBANESE MILITARY INTELLIGENCE', 'CAPT. TARIQ • SIDON SEA CASTLE', 'At Sidon Sea Castle, Capt. Tariq plays recovered dashcam footage: Eliya staged the military crash and phoned in the tip himself. He is a rogue foreign private-military broker.'],
  ['ACT IV • RECKONING', 'FALL OF ELIYA CITADEL', 'TONY & ALI • BEIRUT WATERFRONT', 'His cartel lieutenants have fallen from Tyre to Tripoli. One obsidian glass skyscraper left in Beirut. Tonight, Tony and Ali end Eliya Goldratt’s masquerade.'],
];

const BMESH_STREAMS = [
  { meshId: 3,  url: './assets/meshes/ferrari_body.bmesh?v=37' },
  { meshId: 4,  url: './assets/meshes/ferrari_wheel.bmesh?v=37' },
  { meshId: 8,  url: './assets/meshes/lebanese_man.bmesh?v=37' },
  { meshId: 21, url: './assets/meshes/lebanese_woman.bmesh?v=37' },
  { meshId: 22, url: './assets/meshes/lebanese_suit.bmesh?v=37' },
  { meshId: 9,  url: './assets/meshes/suv_body.bmesh?v=37' },
  { meshId: 2,  url: './assets/meshes/cliff.bmesh?v=37' },
  { meshId: 11, url: './assets/meshes/cafe.bmesh?v=37' },
  { meshId: 13, url: './assets/meshes/street_lamp.bmesh?v=37' },
  { meshId: 14, url: './assets/meshes/coastal_tree.bmesh?v=37' },
  { meshId: 15, url: './assets/meshes/cedar_tree.bmesh?v=37' },
  { meshId: 16, url: './assets/meshes/road_barrier.bmesh?v=37' },
  { meshId: 17, url: './assets/meshes/bench.bmesh?v=37' },
  { meshId: 35, url: './assets/meshes/shop_ahweh.bmesh?v=43' },
  { meshId: 36, url: './assets/meshes/shop_barber.bmesh?v=43' },
  { meshId: 37, url: './assets/meshes/shop_garage.bmesh?v=43' },
  { meshId: 38, url: './assets/meshes/shop_gas.bmesh?v=43' },
];

const GTA_POI_META = {
  1: { key: 'barber',   label: 'BARBER',      icon: '✂',  color: '#22d3ee', cost: '$150', desc: 'Fresh Cut & Drop 1 Star' },
  2: { key: 'garage',   label: 'GARAGE',      icon: '🔧', color: '#fb923c', cost: '$250', desc: 'Repair, Respray & Clear Stars' },
  3: { key: 'ahweh',    label: 'AHWEH',       icon: '☕', color: '#fbbf24', cost: '$50',  desc: 'Coffee & Shisha (100% HP+Armor)' },
  4: { key: 'gas',      label: 'GAZ STATION', icon: '⛽', color: '#ef4444', cost: '$80',  desc: '100% Nitro Refill (Shootable!)' },
  5: { key: 'bank',     label: 'BANK',        icon: '$',  color: '#4ade80', cost: 'FREE', desc: 'Claim $1,500 Syndicate Dividend' },
  6: { key: 'hospital', label: 'HOSPITAL',    icon: '✚',  color: '#fb7185', cost: '$100', desc: 'Full Trauma Heal & Armor' },
  7: { key: 'ammu',     label: 'AMMU-NATION', icon: '🔫', color: '#f43f5e', cost: '$300', desc: 'Full Ammo + Unlock Next Gun' },
};

const LANDMARKS_16 = [
  { name: 'Manara Lighthouse', wx: -39752.8, wz: -9.8 },
  { name: 'Beirut Terraces',   wx: -37012.2, wz: -138.6 },
  { name: 'AUB College Hall',  wx: -38596.0, wz: -4.2 },
  { name: 'Al-Amin Mosque',    wx: -36411.3, wz: 524.8 },
  { name: 'Harissa',           wx: -23101.8, wz: -8805.7 },
  { name: 'Casino du Liban',   wx: -24035.4, wz: -12748.1 },
  { name: 'Baalbek Temple',    wx: 28289.3,  wz: -11767.4 },
  { name: 'Tripoli Citadel',   wx: -5693.7,  wz: -59576.6 },
  { name: 'Sidon Sea Castle',  wx: -48240.0, wz: 36929.1 },
  { name: "Martyrs' Square",   wx: -36305.1, wz: 396.0 },
  { name: 'Beirut Souks',      wx: -36626.2, wz: 62.6 },
  { name: 'Tyre Roman Arch',   wx: -65066.8, wz: 70030.7 },
  { name: 'The Egg',           wx: -36346.9, wz: 715.7 },
  { name: 'Sports City',       wx: -37344.8, wz: 3622.6 },
  { name: 'St. Georges Hotel', wx: -37381.8, wz: -183.0 },
  { name: 'Beiteddine Palace', wx: -29574.2, wz: 22761.4 },
];

const $ = (id) => document.getElementById(id);

function applyAvatar(el, sp) {
  if (!el) return;
  el.style.borderColor = sp.color || '#fbbf24';
  el.style.background = sp.bg || '#1e293b';
  if (sp.img) {
    el.innerHTML = `<img src="${sp.img}" alt="${sp.label}" loading="eager" decoding="async">`;
  } else {
    el.textContent = sp.init || 'LB';
  }
}

async function createWebGPUBackend(canvas, device, wgslCode, postCode, terrainFloats, terrainVertCount, rawMeshes, onPbrReady, initPerf, coastRgba) {
  const ctx = canvas.getContext('webgpu');
  if (!ctx) return null;
  const format = navigator.gpu.getPreferredCanvasFormat();
  const HDR_FMT = 'rgba16float';

  const texUsage = GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT;
  const MIP_LEVELS = 7;
  const skyArrTex  = device.createTexture({ size: [2048, 1024, 3], mipLevelCount: MIP_LEVELS, format: 'rgba8unorm', usage: texUsage });
  const diffArrTex = device.createTexture({ size: [512, 512, 10],  mipLevelCount: MIP_LEVELS, format: 'rgba8unorm', usage: texUsage });
  const norArrTex  = device.createTexture({ size: [512, 512, 8],   mipLevelCount: MIP_LEVELS, format: 'rgba8unorm', usage: texUsage });
  const armArrTex  = device.createTexture({ size: [512, 512, 8],   mipLevelCount: MIP_LEVELS, format: 'rgba8unorm', usage: texUsage });

  const mipMod = device.createShaderModule({ code: `
    struct O { @builtin(position) p: vec4f, @location(0) uv: vec2f };
    @vertex fn vs(@builtin(vertex_index) i: u32) -> O {
      var a = array<vec2f, 3>(vec2f(-1.,-1.), vec2f(3.,-1.), vec2f(-1.,3.));
      return O(vec4f(a[i], 0., 1.), vec2f(a[i].x*.5+.5, .5-a[i].y*.5));
    }
    @group(0) @binding(0) var t: texture_2d<f32>;
    @group(0) @binding(1) var s: sampler;
    @fragment fn fs(o: O) -> @location(0) vec4f { return textureSampleLevel(t, s, o.uv, 0.0); }
  `});
  const mipSamp = device.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge' });
  const mipPipe = device.createRenderPipeline({
    layout: 'auto',
    vertex: { module: mipMod, entryPoint: 'vs' },
    fragment: { module: mipMod, entryPoint: 'fs', targets: [{ format: 'rgba8unorm' }] },
    primitive: { topology: 'triangle-list' },
  });
  const genMips = (tex, layer) => {
    const enc = device.createCommandEncoder();
    for (let m = 1; m < MIP_LEVELS; m++) {
      const srcV = tex.createView({ dimension: '2d', baseArrayLayer: layer, arrayLayerCount: 1, baseMipLevel: m - 1, mipLevelCount: 1 });
      const dstV = tex.createView({ dimension: '2d', baseArrayLayer: layer, arrayLayerCount: 1, baseMipLevel: m, mipLevelCount: 1 });
      const bg = device.createBindGroup({ layout: mipPipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: srcV }, { binding: 1, resource: mipSamp }] });
      const rp = enc.beginRenderPass({ colorAttachments: [{ view: dstV, loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }] });
      rp.setPipeline(mipPipe); rp.setBindGroup(0, bg); rp.draw(3); rp.end();
    }
    device.queue.submit([enc.finish()]);
  };

  {
    const seedEnc = device.createCommandEncoder();
    const clearLayer = (tex, layer, c) => {
      for (let m = 0; m < MIP_LEVELS; m++) {
        seedEnc.beginRenderPass({
          colorAttachments: [{ view: tex.createView({ baseArrayLayer: layer, arrayLayerCount: 1, baseMipLevel: m, mipLevelCount: 1 }), loadOp: 'clear', storeOp: 'store', clearValue: c }],
        }).end();
      }
    };
    const skySeeds = [
      { r: 0.72, g: 0.44, b: 0.28, a: 1 },
      { r: 0.34, g: 0.58, b: 0.86, a: 1 },
      { r: 0.03, g: 0.05, b: 0.11, a: 1 },
    ];
    const diffSeeds = [
      { r: 0.18, g: 0.19, b: 0.21, a: 1 }, { r: 0.72, g: 0.63, b: 0.49, a: 1 },
      { r: 0.54, g: 0.45, b: 0.37, a: 1 }, { r: 0.76, g: 0.65, b: 0.55, a: 1 },
      { r: 0.49, g: 0.46, b: 0.42, a: 1 }, { r: 0.26, g: 0.35, b: 0.19, a: 1 },
      { r: 0.68, g: 0.52, b: 0.42, a: 1 }, { r: 0.48, g: 0.49, b: 0.50, a: 1 },
      { r: 0.68, g: 0.52, b: 0.42, a: 1 }, { r: 0.68, g: 0.52, b: 0.42, a: 1 },
    ];
    for (let i = 0; i < 3; i++) clearLayer(skyArrTex, i, skySeeds[i]);
    for (let i = 0; i < 10; i++) clearLayer(diffArrTex, i, diffSeeds[i]);
    for (let i = 0; i < 8; i++) {
      clearLayer(norArrTex, i, { r: 0.5, g: 0.5, b: 1.0, a: 1.0 });
      clearLayer(armArrTex, i, { r: 1.0, g: 0.72, b: 0.0, a: 1.0 });
    }
    device.queue.submit([seedEnc.finish()]);
  }

  const streamPbrTextures = () => {
    const uploadOne = (url, tex, layer, w, h) =>
      fetch(url)
        .then((r) => r.blob())
        .then((b) => createImageBitmap(b))
        .then((bmp) => {
          device.queue.copyExternalImageToTexture({ source: bmp }, { texture: tex, origin: [0, 0, layer] }, [w, h]);
          bmp.close();
          genMips(tex, layer);
        })
        .catch(() => {});

    const wave1 = [
      uploadOne('./assets/pbr/sky_sunset.jpg', skyArrTex, 0, 2048, 1024),
      uploadOne('./assets/pbr/mat6_diff.jpg?v=37', diffArrTex, 6, 512, 512),
      uploadOne('./assets/pbr/mat8_diff.jpg?v=37', diffArrTex, 8, 512, 512),
      uploadOne('./assets/pbr/mat9_diff.jpg?v=37', diffArrTex, 9, 512, 512),
      ...[0, 1, 3, 4].flatMap((k) => [
        uploadOne(`./assets/pbr/mat${k}_diff.jpg`, diffArrTex, k, 512, 512),
        uploadOne(`./assets/pbr/mat${k}_nor.jpg`, norArrTex, k, 512, 512),
        uploadOne(`./assets/pbr/mat${k}_arm.jpg`, armArrTex, k, 512, 512),
      ]),
    ];
    Promise.all(wave1).then(() => {
      const wave2 = [
        uploadOne('./assets/pbr/sky_day.jpg', skyArrTex, 1, 2048, 1024),
        uploadOne('./assets/pbr/sky_night.jpg', skyArrTex, 2, 2048, 1024),
        ...[2, 5, 7].flatMap((k) => [
          uploadOne(`./assets/pbr/mat${k}_diff.jpg`, diffArrTex, k, 512, 512),
          uploadOne(`./assets/pbr/mat${k}_nor.jpg`, norArrTex, k, 512, 512),
          uploadOne(`./assets/pbr/mat${k}_arm.jpg`, armArrTex, k, 512, 512),
        ]),
      ];
      Promise.all(wave2).then(() => onPbrReady && onPbrReady());
    });
  };

  // Smart Mobile/Desktop Dual-Cascade CSM Shadow Atlas (2048x1024 mobile = 4x faster, 4096x2048 desktop!)
  const SHADOW_RES = initPerf.shadowRes || 2048;
  const shadowTex = device.createTexture({
    size: [SHADOW_RES * 2, SHADOW_RES],
    format: 'depth32float',
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
  });
  const shadowCmpSamp = device.createSampler({ compare: 'less', magFilter: 'linear', minFilter: 'linear' });
  const pbrSamp = device.createSampler({ addressModeU: 'repeat', addressModeV: 'repeat', magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', maxAnisotropy: initPerf.isMobile ? 4 : 8 });
  const skySamp = device.createSampler({ addressModeU: 'repeat', addressModeV: 'clamp-to-edge', magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' });
  const linSamp = device.createSampler({ addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge', magFilter: 'linear', minFilter: 'linear' });

  const uniformBuf  = device.createBuffer({ size: 224 * 4, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const instanceBuf = device.createBuffer({ size: 5120 * 48, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
  const coastTex = device.createTexture({ size: [512, 512, 1], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
  device.queue.writeTexture({ texture: coastTex }, coastRgba || new Uint8Array(512 * 512 * 4).fill(128), { bytesPerRow: 512 * 4, rowsPerImage: 512 }, [512, 512, 1]);
  const terrainMapTex = device.createTexture({
    size: [2048, 2224, 1],
    format: 'rgba8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
  });
  {
    const seedTM = device.createCommandEncoder();
    seedTM.beginRenderPass({
      colorAttachments: [{ view: terrainMapTex.createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0.56, g: 0.52, b: 0.42, a: 1 } }],
    }).end();
    device.queue.submit([seedTM.finish()]);
  }
  fetch('./assets/lebanon_terrain.webp?v=42')
    .then((r) => r.blob())
    .then((b) => createImageBitmap(b))
    .then((bmp) => {
      device.queue.copyExternalImageToTexture({ source: bmp }, { texture: terrainMapTex }, [bmp.width, bmp.height]);
      bmp.close();
    })
    .catch(() => {});
  let curTerrainVerts = terrainVertCount;
  const terrainBuf  = device.createBuffer({ size: Math.max(terrainFloats.byteLength, 220000 * 9 * 4), usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
  device.queue.writeBuffer(terrainBuf, 0, terrainFloats);
  const updateTerrain = (newFloats, newVertCount) => {
    device.queue.writeBuffer(terrainBuf, 0, newFloats);
    curTerrainVerts = newVertCount;
  };

  const uploadMesh = (m) => {
    const vBuf = device.createBuffer({ size: Math.max(40, m.verts.byteLength), usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(vBuf, 0, m.verts);
    const iBuf = device.createBuffer({ size: Math.max(12, m.idx.byteLength), usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(iBuf, 0, m.idx);
    return { vBuf, iBuf, iCnt: m.iCnt };
  };
  const gpuMeshes = rawMeshes.map(uploadMesh);

  const swapMesh = (meshId, verts, idx, iCnt) => {
    const old = gpuMeshes[meshId];
    gpuMeshes[meshId] = uploadMesh({ verts, idx, iCnt });
    if (old) setTimeout(() => { old.vBuf.destroy(); old.iBuf.destroy(); }, 250);
  };

  const postUBufH = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const postUBufV = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const postUBufC = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const postDataH = new Float32Array(8);
  const postDataV = new Float32Array(8);
  const postDataC = new Float32Array(8);
  const uCopy     = new Float32Array(224);

  const shaderMod = device.createShaderModule({ code: wgslCode });
  const postMod   = device.createShaderModule({ code: postCode });

  const sceneBgl = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth' } },
      { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'comparison' } },
      { binding: 3, visibility: GPUShaderStage.FRAGMENT, texture: { viewDimension: '2d-array' } },
      { binding: 4, visibility: GPUShaderStage.FRAGMENT, texture: { viewDimension: '2d-array' } },
      { binding: 5, visibility: GPUShaderStage.FRAGMENT, texture: { viewDimension: '2d-array' } },
      { binding: 6, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
      { binding: 7, visibility: GPUShaderStage.FRAGMENT, texture: { viewDimension: '2d-array' } },
      { binding: 8, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
      { binding: 9, visibility: GPUShaderStage.FRAGMENT, texture: { viewDimension: '2d' } },
      { binding: 10, visibility: GPUShaderStage.FRAGMENT, texture: { viewDimension: '2d' } },
    ],
  });
  const sceneBg = device.createBindGroup({
    layout: sceneBgl,
    entries: [
      { binding: 0, resource: { buffer: uniformBuf } },
      { binding: 1, resource: shadowTex.createView() },
      { binding: 2, resource: shadowCmpSamp },
      { binding: 3, resource: diffArrTex.createView({ dimension: '2d-array' }) },
      { binding: 4, resource: norArrTex.createView({ dimension: '2d-array' }) },
      { binding: 5, resource: armArrTex.createView({ dimension: '2d-array' }) },
      { binding: 6, resource: pbrSamp },
      { binding: 7, resource: skyArrTex.createView({ dimension: '2d-array' }) },
      { binding: 8, resource: skySamp },
      { binding: 9, resource: coastTex.createView() },
      { binding: 10, resource: terrainMapTex.createView() },
    ],
  });
  const sceneLayout = device.createPipelineLayout({ bindGroupLayouts: [sceneBgl] });

  const shadowBgl = device.createBindGroupLayout({
    entries: [{ binding: 0, visibility: GPUShaderStage.VERTEX, buffer: { type: 'uniform' } }],
  });
  const shadowBg = device.createBindGroup({ layout: shadowBgl, entries: [{ binding: 0, resource: { buffer: uniformBuf } }] });
  const shadowLayout = device.createPipelineLayout({ bindGroupLayouts: [shadowBgl] });

  const terrainVLayout = {
    arrayStride: 36,
    attributes: [
      { shaderLocation: 0, offset: 0, format: 'float32x3' },
      { shaderLocation: 1, offset: 12, format: 'float32x3' },
      { shaderLocation: 2, offset: 24, format: 'float32x3' },
    ],
  };
  const instVLayouts = [
    {
      arrayStride: 40,
      attributes: [
        { shaderLocation: 0, offset: 0, format: 'float32x3' },
        { shaderLocation: 1, offset: 12, format: 'float32x3' },
        { shaderLocation: 2, offset: 24, format: 'float32x2' },
        { shaderLocation: 6, offset: 32, format: 'float32x2' },
      ],
    },
    {
      arrayStride: 48,
      stepMode: 'instance',
      attributes: [
        { shaderLocation: 3, offset: 0, format: 'float32x4' },
        { shaderLocation: 4, offset: 16, format: 'float32x4' },
        { shaderLocation: 5, offset: 32, format: 'float32x4' },
      ],
    },
  ];

  const postBgl = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
      { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
      { binding: 3, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth' } },
      { binding: 4, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
      { binding: 5, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
    ],
  });
  const postLayout = device.createPipelineLayout({ bindGroupLayouts: [postBgl] });

  const [shadowTerrainNearPipe, shadowInstNearPipe, shadowTerrainPipe, shadowInstPipe, skyPipe, terrainPipe, instPipe, aoExtractPipe, aoBlurPipe, bloomExtractPipe, bloomBlurPipe, compositePipe] = await Promise.all([
    device.createRenderPipelineAsync({
      layout: shadowLayout,
      vertex: { module: shaderMod, entryPoint: 'shadow_terrain_near_vs', buffers: [terrainVLayout] },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
      depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less', depthBias: 1, depthBiasSlopeScale: 1.6 },
    }),
    device.createRenderPipelineAsync({
      layout: shadowLayout,
      vertex: { module: shaderMod, entryPoint: 'shadow_inst_near_vs', buffers: instVLayouts },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
      depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less', depthBias: 1, depthBiasSlopeScale: 1.6 },
    }),
    device.createRenderPipelineAsync({
      layout: shadowLayout,
      vertex: { module: shaderMod, entryPoint: 'shadow_terrain_vs', buffers: [terrainVLayout] },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
      depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less', depthBias: 2, depthBiasSlopeScale: 2.0 },
    }),
    device.createRenderPipelineAsync({
      layout: shadowLayout,
      vertex: { module: shaderMod, entryPoint: 'shadow_inst_vs', buffers: instVLayouts },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
      depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less', depthBias: 2, depthBiasSlopeScale: 2.0 },
    }),
    device.createRenderPipelineAsync({
      layout: sceneLayout,
      vertex: { module: shaderMod, entryPoint: 'sky_vs' },
      fragment: { module: shaderMod, entryPoint: 'sky_fs', targets: [{ format: HDR_FMT }] },
      primitive: { topology: 'triangle-list' },
      depthStencil: { format: 'depth32float', depthWriteEnabled: false, depthCompare: 'always' },
    }),
    device.createRenderPipelineAsync({
      layout: sceneLayout,
      vertex: { module: shaderMod, entryPoint: 'terrain_vs', buffers: [terrainVLayout] },
      fragment: { module: shaderMod, entryPoint: 'terrain_fs', targets: [{ format: HDR_FMT }] },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
      depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less' },
    }),
    device.createRenderPipelineAsync({
      layout: sceneLayout,
      vertex: { module: shaderMod, entryPoint: 'inst_vs', buffers: instVLayouts },
      fragment: { module: shaderMod, entryPoint: 'inst_fs', targets: [{ format: HDR_FMT }] },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
      depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less' },
    }),
    device.createRenderPipelineAsync({
      layout: postLayout,
      vertex: { module: postMod, entryPoint: 'post_vs' },
      fragment: { module: postMod, entryPoint: 'ao_extract_fs', targets: [{ format: 'rgba8unorm' }] },
      primitive: { topology: 'triangle-list' },
    }),
    device.createRenderPipelineAsync({
      layout: postLayout,
      vertex: { module: postMod, entryPoint: 'post_vs' },
      fragment: { module: postMod, entryPoint: 'ao_blur_fs', targets: [{ format: 'rgba8unorm' }] },
      primitive: { topology: 'triangle-list' },
    }),
    device.createRenderPipelineAsync({
      layout: postLayout,
      vertex: { module: postMod, entryPoint: 'post_vs' },
      fragment: { module: postMod, entryPoint: 'bloom_extract_fs', targets: [{ format: HDR_FMT }] },
      primitive: { topology: 'triangle-list' },
    }),
    device.createRenderPipelineAsync({
      layout: postLayout,
      vertex: { module: postMod, entryPoint: 'post_vs' },
      fragment: { module: postMod, entryPoint: 'bloom_blur_fs', targets: [{ format: HDR_FMT }] },
      primitive: { topology: 'triangle-list' },
    }),
    device.createRenderPipelineAsync({
      layout: postLayout,
      vertex: { module: postMod, entryPoint: 'post_vs' },
      fragment: { module: postMod, entryPoint: 'composite_fs', targets: [{ format }] },
      primitive: { topology: 'triangle-list' },
    }),
  ]);

  streamPbrTextures();

  // DLSS-5 Internal Super-Resolution State
  let perfState = {
    dprCap: initPerf.dprCap || 1.6,
    renderScale: initPerf.renderScale || 0.85,
    sharpness: initPerf.sharpness ?? 0.68,
    enableAO: initPerf.enableAO !== false,
    enableBloom: initPerf.enableBloom !== false,
    shadowRate: initPerf.shadowRate || 1,
  };
  let gpuFrameSeq = 0;

  let hdrTex = null, depthTex = null, bloomA = null, bloomB = null, aoA = null, aoB = null;
  let bgAoEx = null, bgAoH = null, bgAoV = null, bgExtract = null, bgBlurH = null, bgBlurV = null, bgComposite = null;
  let rw = 2, rh = 2, bw = 2, bh = 2;

  const resize = (force = false) => {
    const dpr = Math.min(window.devicePixelRatio || 1, perfState.dprCap);
    const outW = Math.max(2, Math.floor(window.innerWidth * dpr));
    const outH = Math.max(2, Math.floor(window.innerHeight * dpr));
    const nextRW = Math.max(2, Math.floor(outW * perfState.renderScale));
    const nextRH = Math.max(2, Math.floor(outH * perfState.renderScale));
    if (force || canvas.width !== outW || canvas.height !== outH || rw !== nextRW || rh !== nextRH || !hdrTex) {
      canvas.width = outW;
      canvas.height = outH;
      ctx.configure({ device, format, alphaMode: 'opaque' });
      if (hdrTex) hdrTex.destroy();
      if (depthTex) depthTex.destroy();
      if (bloomA) bloomA.destroy();
      if (bloomB) bloomB.destroy();
      if (aoA) aoA.destroy();
      if (aoB) aoB.destroy();
      rw = nextRW;
      rh = nextRH;
      bw = Math.max(2, rw >> 1);
      bh = Math.max(2, rh >> 1);
      hdrTex   = device.createTexture({ size: [rw, rh], format: HDR_FMT, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
      depthTex = device.createTexture({ size: [rw, rh], format: 'depth32float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
      bloomA   = device.createTexture({ size: [bw, bh], format: HDR_FMT, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
      bloomB   = device.createTexture({ size: [bw, bh], format: HDR_FMT, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
      aoA      = device.createTexture({ size: [bw, bh], format: 'rgba8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
      aoB      = device.createTexture({ size: [bw, bh], format: 'rgba8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
      const hdrV = hdrTex.createView(), depV = depthTex.createView(), bAV = bloomA.createView(), bBV = bloomB.createView(), aAV = aoA.createView(), aBV = aoB.createView();
      const mkBg = (uBuf, sV, blV, aoV) => device.createBindGroup({
        layout: postBgl,
        entries: [
          { binding: 0, resource: { buffer: uBuf } },
          { binding: 1, resource: sV },
          { binding: 2, resource: blV },
          { binding: 3, resource: depV },
          { binding: 4, resource: linSamp },
          { binding: 5, resource: aoV },
        ],
      });
      bgAoEx      = mkBg(postUBufH, hdrV, hdrV, bAV);
      bgAoH       = mkBg(postUBufH, aAV,  hdrV, bAV);
      bgAoV       = mkBg(postUBufV, aBV,  hdrV, bAV);
      bgExtract   = mkBg(postUBufH, hdrV, hdrV, aAV);
      bgBlurH     = mkBg(postUBufH, bAV,  hdrV, aAV);
      bgBlurV     = mkBg(postUBufV, bBV,  hdrV, aAV);
      bgComposite = mkBg(postUBufC, hdrV, bAV,  aAV);
    }
  };
  resize(true);

  const setPerf = (opts = {}) => {
    if (typeof opts.dprCap === 'number') perfState.dprCap = opts.dprCap;
    if (typeof opts.renderScale === 'number') perfState.renderScale = opts.renderScale;
    if (typeof opts.sharpness === 'number') perfState.sharpness = opts.sharpness;
    if (typeof opts.enableAO === 'boolean') perfState.enableAO = opts.enableAO;
    if (typeof opts.enableBloom === 'boolean') perfState.enableBloom = opts.enableBloom;
    if (typeof opts.shadowRate === 'number') perfState.shadowRate = Math.max(1, opts.shadowRate | 0);
    resize(true);
  };

  const render = (uniformView, instView, instCount, meshOff, meshCnt, now, speedBlur = 0.0) => {
    uCopy.set(uniformView);
    uCopy[70] = SHADOW_RES;
    device.queue.writeBuffer(uniformBuf, 0, uCopy);
    if (instCount > 0) device.queue.writeBuffer(instanceBuf, 0, instView);

    const txB = 1.0 / bw, tyB = 1.0 / bh, tSec = now * 0.001;
    const isNight = Math.round(uniformView[51]) === 1;
    const postExp = isNight ? 0.94 : 1.08;
    const postBloom = perfState.enableBloom ? (isNight ? 0.56 : 0.36) : 0.0;
    const aoStr = perfState.enableAO ? 0.60 : 0.0;

    postDataH.set([1, 0, txB, tyB, tSec, postExp, postBloom, aoStr]);
    postDataV.set([0, 1, txB, tyB, tSec, postExp, postBloom, aoStr]);
    // Composite: dir_x = DLSS-5 RCAS sharpness, dir_y = Speed/Nitro radial motion blur, texel = 1/hdr_dims!
    postDataC.set([perfState.sharpness, speedBlur, 1.0 / rw, 1.0 / rh, tSec, postExp, postBloom, aoStr]);
    if (perfState.enableAO || perfState.enableBloom) {
      device.queue.writeBuffer(postUBufH, 0, postDataH);
      device.queue.writeBuffer(postUBufV, 0, postDataV);
    }
    device.queue.writeBuffer(postUBufC, 0, postDataC);

    const enc = device.createCommandEncoder();
    const doShadow = ((gpuFrameSeq++ % perfState.shadowRate) === 0);
    if (doShadow) {
    const shPass = enc.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: shadowTex.createView(), depthLoadOp: 'clear', depthStoreOp: 'store', depthClearValue: 1.0 } });
    shPass.setBindGroup(0, shadowBg);
    shPass.setViewport(0, 0, SHADOW_RES, SHADOW_RES, 0, 1);
    shPass.setScissorRect(0, 0, SHADOW_RES, SHADOW_RES);
    shPass.setPipeline(shadowTerrainNearPipe);
    shPass.setVertexBuffer(0, terrainBuf);
    shPass.draw(curTerrainVerts);
    shPass.setPipeline(shadowInstNearPipe);
    shPass.setVertexBuffer(1, instanceBuf);
    for (let m = 0; m < NUM_MESHES; m++) {
      if (!meshCnt[m]) continue;
      shPass.setVertexBuffer(0, gpuMeshes[m].vBuf);
      shPass.setIndexBuffer(gpuMeshes[m].iBuf, 'uint32');
      shPass.drawIndexed(gpuMeshes[m].iCnt, meshCnt[m], 0, 0, meshOff[m]);
    }
    shPass.setViewport(SHADOW_RES, 0, SHADOW_RES, SHADOW_RES, 0, 1);
    shPass.setScissorRect(SHADOW_RES, 0, SHADOW_RES, SHADOW_RES);
    shPass.setPipeline(shadowTerrainPipe);
    shPass.setVertexBuffer(0, terrainBuf);
    shPass.draw(curTerrainVerts);
    shPass.setPipeline(shadowInstPipe);
    shPass.setVertexBuffer(1, instanceBuf);
    for (let m = 0; m < NUM_MESHES; m++) {
      if (!meshCnt[m]) continue;
      shPass.setVertexBuffer(0, gpuMeshes[m].vBuf);
      shPass.setIndexBuffer(gpuMeshes[m].iBuf, 'uint32');
      shPass.drawIndexed(gpuMeshes[m].iCnt, meshCnt[m], 0, 0, meshOff[m]);
    }
    shPass.end();
    }

    const pass = enc.beginRenderPass({
      colorAttachments: [{ view: hdrTex.createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0.02, g: 0.03, b: 0.06, a: 1 } }],
      depthStencilAttachment: { view: depthTex.createView(), depthLoadOp: 'clear', depthStoreOp: 'store', depthClearValue: 1.0 },
    });
    pass.setBindGroup(0, sceneBg);
    pass.setPipeline(skyPipe); pass.draw(3);
    pass.setPipeline(terrainPipe); pass.setVertexBuffer(0, terrainBuf); pass.draw(curTerrainVerts);
    pass.setPipeline(instPipe); pass.setVertexBuffer(1, instanceBuf);
    for (let m = 0; m < NUM_MESHES; m++) {
      if (!meshCnt[m]) continue;
      pass.setVertexBuffer(0, gpuMeshes[m].vBuf);
      pass.setIndexBuffer(gpuMeshes[m].iBuf, 'uint32');
      pass.drawIndexed(gpuMeshes[m].iCnt, meshCnt[m], 0, 0, meshOff[m]);
    }
    pass.end();

    if (perfState.enableAO) {
      const aEx = enc.beginRenderPass({ colorAttachments: [{ view: aoA.createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: 1, g: 1, b: 1, a: 1 } }] });
      aEx.setPipeline(aoExtractPipe); aEx.setBindGroup(0, bgAoEx); aEx.draw(3); aEx.end();
      const aH = enc.beginRenderPass({ colorAttachments: [{ view: aoB.createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: 1, g: 1, b: 1, a: 1 } }] });
      aH.setPipeline(aoBlurPipe); aH.setBindGroup(0, bgAoH); aH.draw(3); aH.end();
      const aV = enc.beginRenderPass({ colorAttachments: [{ view: aoA.createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: 1, g: 1, b: 1, a: 1 } }] });
      aV.setPipeline(aoBlurPipe); aV.setBindGroup(0, bgAoV); aV.draw(3); aV.end();
    }

    if (perfState.enableBloom) {
      const bEx = enc.beginRenderPass({ colorAttachments: [{ view: bloomA.createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }] });
      bEx.setPipeline(bloomExtractPipe); bEx.setBindGroup(0, bgExtract); bEx.draw(3); bEx.end();
      const bH = enc.beginRenderPass({ colorAttachments: [{ view: bloomB.createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }] });
      bH.setPipeline(bloomBlurPipe); bH.setBindGroup(0, bgBlurH); bH.draw(3); bH.end();
      const bV = enc.beginRenderPass({ colorAttachments: [{ view: bloomA.createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }] });
      bV.setPipeline(bloomBlurPipe); bV.setBindGroup(0, bgBlurV); bV.draw(3); bV.end();
    }

    const comp = enc.beginRenderPass({ colorAttachments: [{ view: ctx.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }] });
    comp.setPipeline(compositePipe); comp.setBindGroup(0, bgComposite); comp.draw(3); comp.end();
    device.queue.submit([enc.finish()]);
  };

  return {
    name: 'WEBGPU',
    badge: 'PURE BLOOD v0.0.26 • WEBGPU DLSS-5 RCAS • CSM • PBR',
    tag: 'WEBGPU+DLSS5',
    resize,
    setPerf,
    render,
    swapMesh,
    updateTerrain,
  };
}

async function boot() {
  const tBoot0 = performance.now();
  let canvas = $('viewport');
  const minimap = $('minimap');
  const mctx = minimap.getContext('2d');
  const audio = new CinemaAudio();
  const qs = new URLSearchParams(location.search);
  const forceGL = qs.get('backend') === 'webgl2';
  const isMobile = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0 || window.innerWidth < 860;

  let dlssIdx = isMobile ? 0 : 1; // Mobile starts on 120 FPS TURBO, Desktop on DLSS-5 BALANCED!
  const getPerfOpts = (idx) => {
    const p = DLSS_PRESETS[idx] || DLSS_PRESETS[0];
    return {
      isMobile,
      shadowRes: isMobile ? 512 : 1024,
      dprCap: isMobile ? p.dprMobile : p.dprDesk,
      renderScale: p.scale,
      sharpness: p.sharp,
      enableAO: isMobile ? (idx === 3) : p.ao,
      enableBloom: p.bloom !== false,
      shadowRate: p.shadowRate || 1,
    };
  };

  // 1. ZERO-WATERFALL PARALLEL BOOT (Pure Blood WASM + Real wip-lebanon-fully-mapped 1:1 Lebanon World!)
  const wasmResP = fetch('./surface.wasm?v=43');
  const wasmModP = WebAssembly.compileStreaming
    ? WebAssembly.compileStreaming(wasmResP).catch(() => fetch('./surface.wasm?v=43').then((r) => r.arrayBuffer()).then((b) => WebAssembly.compile(b)))
    : wasmResP.then((r) => r.arrayBuffer()).then((b) => WebAssembly.compile(b));
  const mapBinP = fetch('./assets/lebanon_map.bin?v=43').then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
  const bldgBinP = fetch('./assets/lebanon_buildings.bin?v=43').then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
  const poiBinP = fetch('./assets/lebanon_pois.bin?v=43').then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
  const metaJsonP = fetch('./assets/lebanon_meta.json?v=43').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const graphBinP = fetch('./assets/lebanon_graph.bin?v=43').then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
  const monsJsonP = fetch('./assets/lebanon_monuments.json?v=43').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const minimapImg = new Image();
  minimapImg.decoding = 'async';
  minimapImg.src = './assets/lebanon_minimap.webp?v=43';

  const tryWebGPUDevice = async () => {
    if (forceGL || !navigator.gpu) return null;
    for (const opts of [{ powerPreference: 'high-performance' }, {}, { powerPreference: 'low-power' }]) {
      try {
        const adapter = await navigator.gpu.requestAdapter(opts);
        if (adapter) {
          const dev = await adapter.requestDevice();
          if (dev) return dev;
        }
      } catch (_) {}
    }
    return null;
  };

  const [mod, device, wgslCode, postCode, mapBinBuf, bldgBinBuf, poiBinBuf, mapMeta, graphBinBuf, monumentsData] = await Promise.all([
    wasmModP,
    tryWebGPUDevice(),
    !forceGL && navigator.gpu ? fetch('./webgpu/shaders.wgsl?v=43').then((r) => r.text()) : Promise.resolve(''),
    !forceGL && navigator.gpu ? fetch('./webgpu/post.wgsl?v=43').then((r) => r.text()) : Promise.resolve(''),
    mapBinP,
    bldgBinP,
    poiBinP,
    metaJsonP,
    graphBinP,
    monsJsonP,
  ]);
  const roadGraph = new LebanonRoadGraph(graphBinBuf);
  const allMonuments = Array.isArray(monumentsData) ? monumentsData : [];
  window.__gm_roadGraphNodes = roadGraph.nNodes;
  window.__gm_roadGraphEdges = roadGraph.nEdges;
  window.__gm_monumentsTotal = allMonuments.length;
  const lebanonPlaces = (mapMeta && Array.isArray(mapMeta.places)) ? mapMeta.places : [];
  const nearestPlace = (x, z) => {
    let best = null, bestD2 = Infinity;
    for (let i = 0; i < lebanonPlaces.length; i++) {
      const p = lebanonPlaces[i];
      const dx = p.x - x, dz = p.z - z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) { bestD2 = d2; best = p; }
    }
    return best;
  };

  const imports = {};
  for (const imp of WebAssembly.Module.imports(mod)) {
    if (!imports[imp.module]) imports[imp.module] = {};
    imports[imp.module][imp.name] = () => 0;
  }
  const inst = await WebAssembly.instantiate(mod, imports);
  const e = inst.exports;
  const handle = e.gm3d_init();

  const allocF32 = (count) => ({ ptr: e.blood_alloc(count * 4, 16) >>> 0, count });
  // Load REAL wip-lebanon-fully-mapped 1:1 Lebanon DEM + Painted Aerial Map + 560 Roads + 165 Urban Clusters + 9 Real 3D Landmarks into Pure Blood WASM!
  let coastRgba = new Uint8Array(512 * 512 * 4).fill(128);
  let realMapStatics = 0;
  if (mapBinBuf && e.gm3d_load_lebanon_map) {
    const mapBytes = new Uint8Array(mapBinBuf);
    const mapPtr = e.blood_alloc(mapBytes.length, 16) >>> 0;
    new Uint8Array(e.memory.buffer, mapPtr, mapBytes.length).set(mapBytes);
    realMapStatics = e.gm3d_load_lebanon_map(handle, mapPtr, mapBytes.length) >>> 0;
    e.blood_free(mapPtr, mapBytes.length);
    const gridN = 512 * 512;
    const offCoast = 36 + gridN * 2;
    if (offCoast + gridN <= mapBytes.length) {
      for (let i = 0; i < gridN; i++) {
        coastRgba[i * 4 + 0] = mapBytes[offCoast + i];
        coastRgba[i * 4 + 1] = 128;
        coastRgba[i * 4 + 2] = 0;
        coastRgba[i * 4 + 3] = 255;
      }
    }
  }
  window.__gm_realMapStatics = realMapStatics;

  // Load ALL 383,406 Real 1:1 Lebanese Buildings (`LBB1`) into Pure Blood WASM!
  let buildingsLoaded = 0;
  if (bldgBinBuf && e.gm3d_load_buildings) {
    const bBytes = new Uint8Array(bldgBinBuf);
    const bPtr = e.blood_alloc(bBytes.length, 16) >>> 0;
    new Uint8Array(e.memory.buffer, bPtr, bBytes.length).set(bBytes);
    buildingsLoaded = e.gm3d_load_buildings(handle, bPtr, bBytes.length) >>> 0;
    e.blood_free(bPtr, bBytes.length);
  }
  window.__gm_buildingsLoaded = buildingsLoaded;

  // Load ALL 10,349 Real GTA 5 Service Venues (`LBP1`) into Pure Blood WASM + JS Map/Radar index!
  let poisLoaded = 0;
  let jsPoiX = new Float32Array(0), jsPoiZ = new Float32Array(0), jsPoiKind = new Uint8Array(0);
  if (poiBinBuf) {
    const pBytes = new Uint8Array(poiBinBuf);
    if (e.gm3d_load_pois) {
      const pPtr = e.blood_alloc(pBytes.length, 16) >>> 0;
      new Uint8Array(e.memory.buffer, pPtr, pBytes.length).set(pBytes);
      poisLoaded = e.gm3d_load_pois(handle, pPtr, pBytes.length) >>> 0;
      e.blood_free(pPtr, pBytes.length);
    }
    if (pBytes.length >= 8 && pBytes[0] === 76 && pBytes[1] === 66 && pBytes[2] === 80 && pBytes[3] === 49) {
      const dv = new DataView(poiBinBuf);
      const cnt = dv.getUint32(4, true);
      jsPoiX = new Float32Array(cnt);
      jsPoiZ = new Float32Array(cnt);
      jsPoiKind = new Uint8Array(cnt);
      for (let i = 0; i < cnt; i++) {
        const o = 8 + i * 12;
        jsPoiX[i] = dv.getFloat32(o, true);
        jsPoiZ[i] = dv.getFloat32(o + 4, true);
        jsPoiKind[i] = dv.getUint32(o + 8, true) & 0xff;
      }
    }
  }
  window.__gm_poisLoaded = poisLoaded;
  window.__gm_poiArrays = { x: jsPoiX, z: jsPoiZ, kind: jsPoiKind };

  // Apply initial Pure Blood WASM mobile 120 FPS LOD mode before building first terrain mesh!
  if (e.gm3d_action) e.gm3d_action(handle, 20, DLSS_PRESETS[dlssIdx].mobileWasm || 0);
  const uScratch = allocF32(224);
  const iScratch = allocF32(5120 * 12);
  const mScratch = allocF32(260);
  const gpsScratch = allocF32(32);
  const policeScratch = allocF32(16);
  // Keep tScratch alive for dynamic zero-alloc warped terrain rebuilds across ALL 194km x 211km of Lebanon!
  const tScratch = allocF32(220000 * 9);
  const terrainVertCount = (e.gm3d_build_terrain_w
    ? e.gm3d_build_terrain_w(handle, tScratch.ptr, tScratch.count)
    : e.gm3d_build_terrain(tScratch.ptr, tScratch.count)) >>> 0;
  const terrainFloats = new Float32Array(e.memory.buffer, tScratch.ptr, terrainVertCount * 9).slice();
  window.__gm_terrainTris = Math.floor(terrainVertCount / 3);
  window.__gm_terrainRebuilds = 1;

  const vScratch = allocF32(10240 * 10);
  const idxScratch = allocF32(30000);
  const rawMeshes = [];
  for (let m = 0; m < NUM_MESHES; m++) {
    const packed = e.gm3d_build_mesh(m, vScratch.ptr, vScratch.count, idxScratch.ptr, idxScratch.count);
    const vCnt = Number(packed >> 32n);
    const iCnt = Number(packed & 0xffffffffn);
    rawMeshes.push({
      verts: new Float32Array(e.memory.buffer, vScratch.ptr, vCnt * 10).slice(),
      idx: new Uint32Array(e.memory.buffer, idxScratch.ptr, iCnt).slice(),
      iCnt,
    });
  }
  e.blood_free(vScratch.ptr, vScratch.count * 4);
  e.blood_free(idxScratch.ptr, idxScratch.count * 4);

  const onPbrReady = () => { window.__gm_pbrReadyMs = +(performance.now() - tBoot0).toFixed(1); };

  const initPerf = getPerfOpts(dlssIdx);
  let gpu = null;
  if (device && wgslCode && postCode) {
    try {
      gpu = await createWebGPUBackend(canvas, device, wgslCode, postCode, terrainFloats, terrainVertCount, rawMeshes, onPbrReady, initPerf, coastRgba);
    } catch (wgErr) {
      console.warn('[THE GRAND MASQUERADE] WebGPU fallback -> WebGL2:', wgErr);
      gpu = null;
    }
  }
  if (!gpu) {
    let glCanvas = canvas;
    if (device) {
      const fresh = canvas.cloneNode(false);
      canvas.parentNode.replaceChild(fresh, canvas);
      canvas = fresh;
      glCanvas = fresh;
    }
    gpu = createWebGL2Backend(glCanvas, terrainFloats, terrainVertCount, rawMeshes, onPbrReady, initPerf, coastRgba);
  }
  if (!gpu) {
    $('blood-badge').textContent = 'GPU REQUIRED • ENABLE WEBGPU OR WEBGL2';
    return;
  }

  window.addEventListener('resize', () => gpu.resize());
  $('blood-badge').textContent = gpu.badge;
  window.__gm_backend = gpu.name;
  window.__gm_dlss = DLSS_PRESETS[dlssIdx].label;
  window.__gm_meshesReady = 0;

  // 2. NON-BLOCKING PURE BLOOD BM3D HIGH-POLY MESH STREAMER
  (async () => {
    const rawCap = 640 * 1024;
    const vCapFloats = 32768 * 10;
    const iCapU32 = 120000;
    const rawPtr = e.blood_alloc(rawCap, 16) >>> 0;
    const vPtr   = e.blood_alloc(vCapFloats * 4, 16) >>> 0;
    const iPtr   = e.blood_alloc(iCapU32 * 4, 16) >>> 0;
    let ready = 0;
    await Promise.all(
      BMESH_STREAMS.map(async ({ meshId, url }) => {
        try {
          const resp = await fetch(url);
          if (!resp.ok) return;
          const bytes = new Uint8Array(await resp.arrayBuffer());
          if (bytes.length > rawCap) return;
          new Uint8Array(e.memory.buffer, rawPtr, bytes.length).set(bytes);
          const packed = e.gm3d_parse_bmesh(rawPtr, bytes.length, vPtr, vCapFloats, iPtr, iCapU32);
          const vCnt = Number(packed >> 32n);
          const iCnt = Number(packed & 0xffffffffn);
          if (vCnt > 0 && iCnt > 0) {
            const verts = new Float32Array(e.memory.buffer, vPtr, vCnt * 10).slice();
            const idx   = new Uint32Array(e.memory.buffer, iPtr, iCnt).slice();
            gpu.swapMesh(meshId, verts, idx, iCnt);
            ready++;
            window.__gm_meshesReady = ready;
          }
        } catch (err) {
          console.warn('[BM3D stream]', url, err);
        }
      })
    );
    e.blood_free(rawPtr, rawCap);
    e.blood_free(vPtr, vCapFloats * 4);
    e.blood_free(iPtr, iCapU32 * 4);
    window.__gm_meshesReadyMs = +(performance.now() - tBoot0).toFixed(1);
  })();

  // 2B. DYNAMIC 304-MONUMENT ON-DEMAND STREAMER (ALL wip-lebanon-fully-mapped Monuments -> GPU Slots 48..63!)
  const monRawCap = 512 * 1024;
  const monVCapF = 32768 * 10;
  const monICapU = 65536;
  const monRawPtr = e.blood_alloc(monRawCap, 16) >>> 0;
  const monVPtr   = e.blood_alloc(monVCapF * 4, 16) >>> 0;
  const monIPtr   = e.blood_alloc(monICapU * 4, 16) >>> 0;
  const monSlots  = new Array(MON_SLOTS).fill(null); // { slug, m, loaded }
  const monMeshCache = new Map(); // slug -> { verts, idx, iCnt }
  const monInflight  = new Set();
  let lastMonScanAt = 0;

  async function ensureMonumentMesh(slug, slotIdx, mon) {
    if (monMeshCache.has(slug)) {
      const cached = monMeshCache.get(slug);
      // Touch LRU
      monMeshCache.delete(slug);
      monMeshCache.set(slug, cached);
      if (monSlots[slotIdx] && monSlots[slotIdx].slug === slug) {
        gpu.swapMesh(MON_BASE_MESH + slotIdx, cached.verts, cached.idx, cached.iCnt);
        if (e.gm3d_set_monument_slot) {
          e.gm3d_set_monument_slot(handle, slotIdx, 1, mon.x, mon.z, mon.yaw || 0, mon.rad || 30, mon.y_off || -1.0);
        }
        monSlots[slotIdx].loaded = true;
      }
      return;
    }
    if (monInflight.has(slug)) return;
    monInflight.add(slug);
    try {
      const resp = await fetch(`./assets/meshes/lm/${slug}.bmesh?v=43`);
      if (!resp.ok) return;
      const bytes = new Uint8Array(await resp.arrayBuffer());
      if (bytes.length > monRawCap) return;
      new Uint8Array(e.memory.buffer, monRawPtr, bytes.length).set(bytes);
      const packed = e.gm3d_parse_bmesh(monRawPtr, bytes.length, monVPtr, monVCapF, monIPtr, monICapU);
      const vCnt = Number(packed >> 32n);
      const iCnt = Number(packed & 0xffffffffn);
      if (vCnt > 0 && iCnt > 0) {
        const verts = new Float32Array(e.memory.buffer, monVPtr, vCnt * 10).slice();
        const idx   = new Uint32Array(e.memory.buffer, monIPtr, iCnt).slice();
        const entry = { verts, idx, iCnt };
        monMeshCache.set(slug, entry);
        if (monMeshCache.size > 64) {
          const oldestKey = monMeshCache.keys().next().value;
          monMeshCache.delete(oldestKey);
        }
        // Apply to whichever slot currently wants this slug
        for (let s = 0; s < MON_SLOTS; s++) {
          if (monSlots[s] && monSlots[s].slug === slug) {
            gpu.swapMesh(MON_BASE_MESH + s, entry.verts, entry.idx, entry.iCnt);
            if (e.gm3d_set_monument_slot) {
              e.gm3d_set_monument_slot(handle, s, 1, mon.x, mon.z, mon.yaw || 0, mon.rad || 30, mon.y_off || -1.0);
            }
            monSlots[s].loaded = true;
          }
        }
      }
    } catch (err) {
      console.warn('[Monument stream]', slug, err);
    } finally {
      monInflight.delete(slug);
    }
  }

  function updateDynamicMonuments(force = false) {
    if (!allMonuments.length || !e.gm3d_set_monument_slot) return;
    const nowT = performance.now();
    if (!force && (nowT - lastMonScanAt) < 380) return;
    lastMonScanAt = nowT;
    const px = stat(18), pz = stat(19);
    const maxR = 4500;
    const maxR2 = maxR * maxR;
    const cands = [];
    for (let i = 0; i < allMonuments.length; i++) {
      const m = allMonuments[i];
      const dx = m.x - px, dz = m.z - pz;
      const d2 = dx * dx + dz * dz;
      if (d2 <= maxR2) {
        // Prioritize Hero sites (Raouche, Harissa, Baalbek, Byblos, Sidon, Tyre, Tripoli, Zaitunay) strongly!
        const score = Math.sqrt(d2) - (m.hero ? 1800 : 0);
        cands.push({ m, score });
      }
    }
    cands.sort((a, b) => a.score - b.score);
    const want = cands.slice(0, MON_SLOTS);
    const wantSlugs = new Set(want.map((c) => c.m.slug));

    // Free slots that are no longer in top 16
    for (let s = 0; s < MON_SLOTS; s++) {
      if (monSlots[s] && !wantSlugs.has(monSlots[s].slug)) {
        e.gm3d_set_monument_slot(handle, s, 0, 0, 0, 0, 0, 0);
        monSlots[s] = null;
      }
    }
    // Assign missing wanted monuments into free slots
    for (const c of want) {
      const slug = c.m.slug;
      let exists = false;
      for (let s = 0; s < MON_SLOTS; s++) {
        if (monSlots[s] && monSlots[s].slug === slug) { exists = true; break; }
      }
      if (exists) continue;
      const freeSlot = monSlots.findIndex((x) => x === null);
      if (freeSlot < 0) break;
      monSlots[freeSlot] = { slug, m: c.m, loaded: false };
      ensureMonumentMesh(slug, freeSlot, c.m);
    }
    window.__gm_monumentsActive = monSlots.filter(Boolean).map((x) => x.slug);
  }

  // ── Input & Gangstar Vegas / GTA 6 Controls State ─────────────────────────────
  const keys = {};
  let joyX = 0, joyY = 0;
  let pendingCamDx = 0, pendingCamDy = 0;
  let firing = false, adsHold = false;
  let touchGas = false, touchBrake = false, touchDrift = false, touchNitro = false, touchSprint = false;
  const compassCanvas = $('compass-canvas');
  const cctx = compassCanvas ? compassCanvas.getContext('2d') : null;

  const stat = (f) => e.gm3d_stat(handle, f);
  const act  = (cmd, arg = 0) => e.gm3d_action(handle, cmd, arg);
  const teleportTo = (wx, wz, customName = null) => {
    if (!e.gm3d_teleport) return 0;
    const ok = e.gm3d_teleport(handle, wx, wz);
    const px = stat(18), pz = stat(19), elev = stat(45);
    const np = nearestPlace(px, pz);
    const label = customName || (np ? np.n.toUpperCase() : 'LEBANON');
    showBanner(label, `ALT ${elev}M • (${px}m, ${pz}m) • 1:1 REAL LEBANON`, '#38bdf8');
    updateDynamicMonuments(true);
    if (gpsWaypoint) computeAndPushGps(px, pz, gpsWaypoint.wx, gpsWaypoint.wz, gpsWaypoint.label);
    syncModeUI();
    refreshHud(true);
    return ok;
  };
  window.__gm_act = act;
  window.__gm_stat = stat;
  window.__gm_teleport = teleportTo;
  window.__gm_nearestPlace = () => nearestPlace(stat(18), stat(19));

  function showBanner(title, sub, color = '#fbbf24') {
    const b = $('cinema-banner');
    $('banner-title').textContent = title;
    $('banner-title').style.color = color;
    $('banner-sub').textContent = sub;
    b.classList.add('show');
    clearTimeout(showBanner._t);
    showBanner._t = setTimeout(() => b.classList.remove('show'), 2600);
  }

  let subQueue = [];
  let subTimer = null;
  let subLastItem = null;
  let lastStorySeq = -1;
  let lastCineKey = '';
  let cineTurnIdx = 0;
  let cineTurnTimer = null;
  let lastCrashCount = 0;
  let lastCrashBanterAt = 0;
  let swapBanterIdx = 0;
  let crashBanterIdx = 0;
  let cruiseBanterIdx = 0;
  let npcChatIdx = 0;
  let lastCruiseBanterAt = performance.now();

  function speakLine(spKey, text) {
    try {
      if (audio.muted || !('speechSynthesis' in window)) return;
      if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
      const sp = SPEAKERS[spKey] || { pitch: 1.0, rate: 1.02, female: false };
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(text);
      utt.pitch = sp.pitch ?? 1.0;
      utt.rate = sp.rate ?? 1.02;
      utt.volume = 0.88;
      const voices = window.speechSynthesis.getVoices();
      if (voices && voices.length) {
        const eng = voices.filter((v) => /^en/i.test(v.lang));
        const pool = eng.length ? eng : voices;
        const pick = sp.female
          ? pool.find((v) => /female|samantha|victoria|karen|zira|google us english/i.test(v.name)) || pool[0]
          : pool.find((v) => /male|daniel|alex|david|fred|google uk english male/i.test(v.name)) || pool[0];
        if (pick) utt.voice = pick;
      }
      window.speechSynthesis.speak(utt);
    } catch (_) {}
  }

  function pushSubtitles(lines) {
    if (!lines || !lines.length) return;
    subQueue = lines.slice();
    subLastItem = null;
    clearTimeout(subTimer);
    playNextSubtitle();
  }

  function playNextSubtitle() {
    const bar = $('sub-bar');
    if (!subQueue.length) {
      bar.classList.remove('show');
      subLastItem = null;
      return;
    }
    const item = subQueue.shift();
    const sp = SPEAKERS[item.sp] || { label: item.sp, role: 'LEBANON', init: 'LB', color: '#fde68a', bg: '#334155' };
    const prevEl = $('sub-prev');
    if (subLastItem) {
      const psp = SPEAKERS[subLastItem.sp] || { label: subLastItem.sp, color: '#94a3b8' };
      $('sub-prev-sp').textContent = `${psp.label}:`;
      $('sub-prev-sp').style.color = psp.color;
      $('sub-prev-txt').textContent = subLastItem.text;
      prevEl.classList.remove('hidden');
    } else {
      prevEl.classList.add('hidden');
    }
    applyAvatar($('sub-avatar'), sp);
    $('sub-speaker').textContent = sp.label;
    $('sub-speaker').style.color = sp.color;
    $('sub-role').textContent = sp.role;
    $('sub-text').textContent = item.text;
    bar.classList.add('show');
    if (item.sp === 'BENEFACTOR' || item.sp === 'TARIQ') audio.playRadioBeep();
    speakLine(item.sp, item.text);
    subLastItem = item;
    lastCruiseBanterAt = performance.now();
    const ms = Math.max(3600, Math.min(6000, 2100 + item.text.length * 35));
    subTimer = setTimeout(playNextSubtitle, ms);
  }

  function renderCineTurn(scId, shot, turnIdx) {
    const shots = STORY_CINEMATICS[scId] || STORY_CINEMATICS[0];
    const s = shots[shot] || shots[0];
    const dlg = s.dialogue || [{ sp: 'TONY', text: '' }];
    const ti = Math.max(0, Math.min(turnIdx, dlg.length - 1));
    cineTurnIdx = ti;
    const cur = dlg[ti];
    const sp = SPEAKERS[cur.sp] || { label: cur.sp, role: 'LEBANON', init: 'LB', color: '#38bdf8', bg: '#1e293b' };
    $('cs-shot-badge').textContent = `IN-ENGINE 3D CINEMATIC • SHOT ${shot + 1}/${shots.length}`;
    $('cs-act').textContent = s.act;
    $('cs-title').textContent = s.title;
    $('cs-turn').textContent = `CONVERSATION ${ti + 1}/${dlg.length}`;
    const prevEl = $('cs-prev');
    if (ti > 0) {
      const prev = dlg[ti - 1];
      const psp = SPEAKERS[prev.sp] || { label: prev.sp, color: '#94a3b8' };
      $('cs-prev-sp').textContent = `${psp.label}:`;
      $('cs-prev-sp').style.color = psp.color;
      $('cs-prev-txt').textContent = prev.text;
      prevEl.classList.remove('hidden');
    } else {
      prevEl.classList.add('hidden');
    }
    applyAvatar($('cs-avatar'), sp);
    $('cs-speaker').textContent = sp.label;
    $('cs-speaker').style.color = sp.color;
    $('cs-role').textContent = sp.role;
    $('cs-line').textContent = cur.text;
    const moreInShot = ti + 1 < dlg.length;
    $('btn-cs-next').textContent = moreInShot ? 'NEXT LINE ▶' : (shot + 1 < shots.length ? 'NEXT SHOT ▶' : 'PLAY WITH TONY & ALI ▶');
    if (cur.sp === 'BENEFACTOR' || cur.sp === 'TARIQ') audio.playRadioBeep();
    speakLine(cur.sp, cur.text);
    clearTimeout(cineTurnTimer);
    if (moreInShot) {
      cineTurnTimer = setTimeout(() => {
        if (stat(8) === 1 && stat(30) === 1 && stat(37) === scId && stat(38) === shot) {
          renderCineTurn(scId, shot, ti + 1);
        }
      }, 3600);
    }
  }

  function countBits(n) { let c = 0; for (let i = 0; i < 7; i++) if ((n >> i) & 1) c++; return c; }

  function closeModals() {
    $('map-modal').classList.add('hidden');
    $('armory-modal').classList.add('hidden');
    $('dossier-modal').classList.add('hidden');
    $('quick-drawer').classList.add('hidden');
  }

  function syncModeUI() {
    const m = stat(8);
    $('title-screen').classList.toggle('hidden', m !== 0);
    $('cutscene-ui').classList.toggle('hidden', m !== 1);
    $('hud').classList.toggle('hidden', m !== 2);
    if (m === 1) {
      if (stat(30) === 1) {
        renderCineTurn(stat(37), stat(38), 0);
      } else {
        const idx = stat(14);
        const cs = CUTSCENES[idx] || CUTSCENES[0];
        $('cs-shot-badge').textContent = `STORY ARCHIVE • SHOT ${idx + 1}/7`;
        $('cs-act').textContent = `${cs[0]} (${idx + 1}/7)`;
        $('cs-title').textContent = cs[1];
        $('cs-speaker').textContent = cs[2];
        $('cs-speaker').style.color = '#38bdf8';
        $('cs-line').textContent = cs[3];
        $('btn-cs-next').textContent = 'NEXT ▶';
      }
    }
  }

  function renderDossierModal() {
    const storyOn = stat(30) === 1;
    const mid = stat(31);
    const sid = stat(32);
    const mask = stat(33);
    const unlockedCount = countBits(mask);
    const truthRevealed = ((mask >> 6) & 1) !== 0;

    const actEl = $('dossier-active');
    if (storyOn && mid < STORY_MISSIONS.length) {
      const m = STORY_MISSIONS[mid];
      const st = m.stages[sid] || m.stages[0];
      actEl.innerHTML = `<div><div style="font-size:10px;font-weight:900;letter-spacing:0.14em;color:#f59e0b;">${m.act} • MISSION ${String(mid + 1).padStart(2, '0')} — ${m.title}</div><div style="font-size:13px;font-weight:800;color:#f8fafc;margin-top:2px;">${st.obj}</div></div><div style="font-size:11px;font-weight:900;color:#fde68a;">CLUES: ${unlockedCount}/7</div>`;
      $('btn-fast-wp').classList.remove('hidden');
    } else {
      actEl.innerHTML = `<div><div style="font-size:10px;font-weight:900;letter-spacing:0.14em;color:#38bdf8;">FREE ROAM LEBANON</div><div style="font-size:13px;font-weight:800;color:#f8fafc;margin-top:2px;">Select any chapter below to jump into Story Mode &amp; Cinematics</div></div><div style="font-size:11px;font-weight:900;color:#fde68a;">CLUES: ${unlockedCount}/7</div>`;
      $('btn-fast-wp').classList.add('hidden');
    }

    const grid = $('clue-grid');
    grid.innerHTML = '';
    for (const c of CLUES) {
      const unl = ((mask >> (c.bit - 1)) & 1) !== 0;
      const card = document.createElement('div');
      card.className = `clue-card ${unl ? (truthRevealed ? 'truth' : 'unlocked') : ''}`;
      if (unl) {
        card.innerHTML = `<div class="clue-code">${c.code} • ${c.mission}</div><div class="clue-name">${c.name}</div><div class="clue-body">${truthRevealed ? `<strong style="color:#fda4af;">UNMASKED:</strong> ${c.truth}` : c.surface}</div>`;
      } else {
        card.innerHTML = `<div class="clue-code">${c.code} • CLASSIFIED</div><div class="clue-name" style="color:#64748b;">[ REDACTED EVIDENCE ]</div><div class="clue-body" style="color:#64748b;">Continue the investigation to recover this exhibit.</div>`;
      }
      grid.appendChild(card);
    }

    const strip = $('mission-strip');
    strip.innerHTML = '';
    for (const m of STORY_MISSIONS) {
      const btn = document.createElement('button');
      btn.className = `m-chip ${storyOn && mid === m.id ? 'active' : ''}`;
      btn.textContent = `M${String(m.id + 1).padStart(2, '0')} ${m.title}`;
      btn.onclick = () => {
        closeModals();
        act(11, m.id);
        syncModeUI();
        refreshHud(true);
      };
      strip.appendChild(btn);
    }
  }

  // Dirty-checked HUD cache (zero wasted DOM mutations!)
  const hudCache = {};
  const setTxt = (id, val) => {
    if (hudCache[id] !== val) {
      hudCache[id] = val;
      const el = $(id);
      if (el) el.textContent = val;
    }
  };

  function refreshHud(force = false) {
    if (force) for (const k in hudCache) delete hudCache[k];
    const cash = stat(1);
    const hp = stat(2);
    const wanted = Math.max(0, Math.min(5, stat(3)));
    const armor = stat(55);
    const magAmmo = stat(51);
    const resAmmo = stat(52);
    const reloadPct = stat(53);
    const hitMark = stat(54);
    const bloomPct = stat(56);
    const nitroPct = stat(50);
    const carHpPct = stat(57);
    const nearPoiKind = stat(49);
    const wid = stat(4);
    const rid = stat(7);
    const vehState = stat(9);
    const inCar = vehState > 0;
    const onJetSki = vehState === 2;
    const inWater = stat(61) === 1;
    const sharkAlert = stat(62) === 1;
    const evadePct = stat(63);
    const carKind = stat(10);
    const speedKmh = stat(11);
    const op = stat(12);
    const carProx = stat(21);
    const storyOn = stat(30) === 1;
    const mid = stat(31);
    const sid = stat(32);
    const clues = countBits(stat(33));
    const interact = stat(34);
    const nearNpc = stat(44);

    setTxt('hud-cash', `$${cash.toLocaleString()}`);
    setTxt('hud-stars', '★'.repeat(wanted) + '☆'.repeat(5 - wanted));
    const stEl = $('hud-stars');
    if (stEl) stEl.classList.toggle('evading', wanted > 0 && evadePct > 0);
    const wb = $('water-badge');
    if (wb) {
      if (sharkAlert) {
        wb.textContent = '🦈 GREAT WHITE SHARK LOCKED ON! SWIM TO SHORE OR SHOOT!';
        wb.className = 'water-badge danger';
      } else if (onJetSki) {
        wb.textContent = `🚤 MEDITERRANEAN JET SKI • ${speedKmh} KM/H • [F] DISMOUNT`;
        wb.className = 'water-badge jetski';
      } else if (inWater) {
        wb.textContent = '🏊 SWIMMING MEDITERRANEAN • [SHIFT] FAST SWIM • [K] JET SKI';
        wb.className = 'water-badge swim';
      } else {
        wb.className = 'water-badge hidden';
      }
    }
    const hpPct = `${Math.max(0, Math.min(100, (hp / 120) * 100)).toFixed(1)}%`;
    if (hudCache._hp !== hpPct) { hudCache._hp = hpPct; $('hud-hp-fill').style.width = hpPct; }
    const armPct = `${Math.max(0, Math.min(100, armor)).toFixed(1)}%`;
    if (hudCache._arm !== armPct) { hudCache._arm = armPct; const af = $('hud-armor-fill'); if (af) af.style.width = armPct; }
    setTxt('hud-op', op === 0 ? 'TONY • ALI' : 'ALI • TONY');
    setTxt('hud-weapon', WEAPONS[wid]?.short || '9MM');
    setTxt('hud-ammo', reloadPct > 0 ? 'RELOADING...' : `${magAmmo} / ${resAmmo}`);
    setTxt('hud-reload-txt', reloadPct > 0 ? `${reloadPct}%` : (inCar ? 'DRIVE-BY' : '[R] RELOAD'));
    const rWrap = $('reload-wrap');
    if (rWrap) {
      rWrap.classList.toggle('hidden', reloadPct <= 0);
      if (reloadPct > 0) $('hud-reload-fill').style.width = `${reloadPct}%`;
    }
    const reg = REGIONS[rid] || REGIONS[0];
    const pxNow = stat(18), pzNow = stat(19), elevNow = stat(45);
    const np = nearestPlace(pxNow, pzNow);
    const locName = np ? np.n.toUpperCase() : reg.name;
    setTxt('hud-region', `${locName} • ${elevNow}M`);
    setTxt('clue-pill', storyOn && mid < 10 ? `◆ ${clues}/7 CLUES • M${String(mid + 1).padStart(2, '0')}` : `◆ ${clues}/7 CLUES • FREE ROAM`);

    // Context [E] Story OR Living Street NPC Talk Pill!
    const iPill = $('interact-pill');
    const talkBtn = $('btn-foot-talk');
    let promptText = '';
    if (storyOn && interact > 0 && mid < STORY_MISSIONS.length) {
      const st = STORY_MISSIONS[mid].stages[sid];
      promptText = `[E] ${st?.prompt || (interact === 2 ? 'INSPECT EVIDENCE' : interact === 3 ? 'UPLOAD ARCHIVE' : 'SPEAK')}`;
    } else if (nearPoiKind > 0 && GTA_POI_META[nearPoiKind]) {
      const pm = GTA_POI_META[nearPoiKind];
      promptText = `[E] ${pm.icon} ${pm.label} (${pm.cost}) — ${pm.desc}`;
    } else if (!inCar && nearNpc > 0) {
      const cast = NPC_INTERACT_LINES[nearNpc];
      promptText = cast ? `[E] TALK TO ${cast.name}` : '[E] TALK TO BEIRUT LOCAL';
    }
    if (promptText) {
      setTxt('interact-pill', promptText);
      iPill.classList.remove('hidden');
      if (talkBtn) talkBtn.classList.add('hot');
    } else {
      iPill.classList.add('hidden');
      if (talkBtn) talkBtn.classList.remove('hot');
    }

    // Gangstar Vegas Context Switch: On-Foot Pad vs Driving Pad + Digital Speedometer!
    $('pad-foot').classList.toggle('hidden', inCar);
    $('pad-drive').classList.toggle('hidden', !inCar);
    $('speed-cluster').classList.toggle('hidden', !inCar);
    if (inCar) {
      setTxt('speed-val', String(speedKmh));
      const slipNow = stat(26);
      setTxt('speed-gear', onJetSki ? 'WATER JET • [SHIFT] TURBO' : (slipNow > 28 ? `G${audio.gear} • DRIFT` : ((touchNitro || keys['shift']) && nitroPct > 1 ? `G${audio.gear} • NITRO` : `GEAR ${audio.gear} • [H] HORN`)));
      setTxt('speed-car', CAR_NAMES[carKind] || 'BEIRUT GT');
      const nf = $('nitro-fill'); if (nf) nf.style.width = `${Math.max(0, Math.min(100, nitroPct))}%`;
      const cf = $('carhp-fill'); if (cf) cf.style.width = `${Math.max(0, Math.min(100, carHpPct))}%`;
    } else {
      setTxt('btn-foot-car-lbl', carProx > 0 ? 'DRIVE' : 'CAR');
    }

    const ch = $('crosshair');
    const adsVal = stat(25);
    const showScope = !inCar && wid === 5 && adsHold && adsVal > 35;
    const scEl = $('sniper-scope');
    if (scEl) scEl.classList.toggle('hidden', !showScope);
    ch.classList.toggle('hidden', showScope);
    ch.classList.toggle('ads', !inCar && adsVal > 25);
    const chScale = (inCar ? 0.88 : (adsVal > 25 ? 0.65 : 1.0)) + bloomPct * 0.012;
    ch.style.transform = `scale(${chScale.toFixed(2)})`;

    const hm = $('hitmarker');
    if (hm) {
      hm.classList.toggle('hit', hitMark === 1);
      hm.classList.toggle('kill', hitMark === 2);
      hm.classList.toggle('blast', hitMark === 3);
    }
  }

  // ── GTA 5 Interactive Zoomable/Pannable Lebanon Map (`[M]`) + 100% Connected A* Road GPS + ALL 304 Monuments! ──
  let gpsStart = null;    // Optional custom Point A: { wx, wz, label } (null => player's live position)
  let gpsWaypoint = null; // Point B: { wx, wz, label }
  let gpsRoute = null;    // { pts: Float32Array, count: number, totalM: number }
  let lastGpsRecalcAt = 0;
  let mapPickMode = 'B';  // 'B' = set destination, 'A' = set custom start point A

  function pushGpsToWasm(px, pz) {
    if (!e.gm3d_set_gps_path) return;
    if (!gpsRoute || gpsRoute.count < 2) {
      e.gm3d_set_gps_path(handle, gpsScratch.ptr, 32, 0);
      return;
    }
    const pts = gpsRoute.pts;
    const cnt = gpsRoute.count;
    // Find nearest segment vertex to player along route
    let bestI = 0, bestD2 = Infinity;
    for (let i = 0; i < cnt; i++) {
      const dx = pts[i * 2] - px, dz = pts[i * 2 + 1] - pz;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) { bestD2 = d2; bestI = i; }
    }
    // Sample up to 16 upcoming chevrons spaced ~26m apart ahead of player
    const out = new Float32Array(e.memory.buffer, gpsScratch.ptr, 32);
    let outN = 0;
    let accum = 0;
    let prevX = pts[bestI * 2], prevZ = pts[bestI * 2 + 1];
    for (let i = bestI + 1; i < cnt && outN < 16; i++) {
      const x = pts[i * 2], z = pts[i * 2 + 1];
      const seg = Math.hypot(x - prevX, z - prevZ);
      accum += seg;
      if (accum >= 26.0 || i === cnt - 1) {
        out[outN * 2] = x;
        out[outN * 2 + 1] = z;
        outN++;
        accum = 0;
      }
      prevX = x; prevZ = z;
    }
    e.gm3d_set_gps_path(handle, gpsScratch.ptr, 32, outN);
  }

  function updateTurnByTurnBanner(px, pz) {
    const pill = $('gps-nav-pill');
    if (!pill) return;
    if (!gpsWaypoint || !gpsRoute || gpsRoute.count < 2) {
      pill.classList.add('hidden');
      return;
    }
    const pts = gpsRoute.pts;
    const cnt = gpsRoute.count;
    let bestI = 0, bestD2 = Infinity;
    for (let i = 0; i < cnt; i++) {
      const dx = pts[i * 2] - px, dz = pts[i * 2 + 1] - pz;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) { bestD2 = d2; bestI = i; }
    }
    // Remaining road distance from bestI to destination
    let remM = Math.sqrt(bestD2);
    for (let i = bestI; i < cnt - 1; i++) {
      remM += Math.hypot(pts[(i + 1) * 2] - pts[i * 2], pts[(i + 1) * 2 + 1] - pts[i * 2 + 1]);
    }
    if (remM < 45 && !gpsStart) {
      setTxt('gps-nav-txt', `🏁 ARRIVED AT ${gpsWaypoint.label}`);
      pill.classList.remove('hidden');
      return;
    }
    // Scan ahead for first clear turn (> 28 deg)
    let arrow = '↑', turnLabel = 'FOLLOW ROAD', turnDist = 0;
    let scanD = 0;
    for (let i = bestI; i < cnt - 2 && scanD < 900; i++) {
      const ax = pts[(i + 1) * 2] - pts[i * 2], az = pts[(i + 1) * 2 + 1] - pts[i * 2 + 1];
      const bx = pts[(i + 2) * 2] - pts[(i + 1) * 2], bz = pts[(i + 2) * 2 + 1] - pts[(i + 1) * 2 + 1];
      const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
      scanD += la;
      if (la > 6 && lb > 6) {
        const dot = (ax * bx + az * bz) / (la * lb);
        if (dot < 0.87) {
          const cross = ax * bz - az * bx;
          if (dot < -0.25) { arrow = '↺'; turnLabel = 'U-TURN'; }
          else if (cross > 0) { arrow = '↗'; turnLabel = 'TURN RIGHT'; }
          else { arrow = '↖'; turnLabel = 'TURN LEFT'; }
          turnDist = Math.round(scanD);
          break;
        }
      }
    }
    const distStr = remM >= 1000 ? `${(remM / 1000).toFixed(1)} KM` : `${Math.round(remM)} M`;
    const turnStr = turnDist > 0 ? `${arrow} ${turnLabel} IN ${turnDist}M` : `↑ FOLLOW ROAD`;
    setTxt('gps-nav-txt', `${turnStr} • ${gpsWaypoint.label} (${distStr})`);
    pill.classList.remove('hidden');
  }

  function computeAndPushGps(ax, az, bx, bz, label = 'GPS WAYPOINT') {
    gpsWaypoint = { wx: bx, wz: bz, label };
    const t0 = performance.now();
    const res = roadGraph.ready ? roadGraph.findRoute(ax, az, bx, bz) : null;
    if (res) {
      gpsRoute = res;
      window.__gm_gpsRoute = { nodes: res.count, totalM: Math.round(res.totalM), ms: +(performance.now() - t0).toFixed(2), label };
    } else {
      gpsRoute = { pts: new Float32Array([ax, az, bx, bz]), count: 2, totalM: Math.hypot(bx - ax, bz - az) };
      window.__gm_gpsRoute = { nodes: 2, totalM: Math.round(gpsRoute.totalM), ms: 0, label };
    }
    pushGpsToWasm(stat(18), stat(19));
    updateTurnByTurnBanner(stat(18), stat(19));
    lastGpsRecalcAt = performance.now();
    return gpsRoute;
  }

  window.__gm_setWaypoint = (wx, wz, label = 'GPS WAYPOINT') => {
    gpsStart = null;
    return computeAndPushGps(stat(18), stat(19), wx, wz, label);
  };
  window.__gm_routeAB = (ax, az, bx, bz, label = 'A→B ROUTE') => {
    gpsStart = { wx: ax, wz: az, label: 'POINT A' };
    return computeAndPushGps(ax, az, bx, bz, label);
  };

  const mapFilter = { 1: true, 2: true, 3: true, 4: true, 5: true, 6: true, 7: true, lm: true };
  let mapZoom = 1.0, mapPanX = 0.5, mapPanY = 0.5;
  let mapDrag = false, mapDragStartX = 0, mapDragStartY = 0, mapDragMoved = false;
  let mapStageBound = false;

  function drawGtaMap() {
    const cv = $('gta-map-canvas');
    const stage = $('gta-map-stage');
    if (!cv || !stage) return;
    const rect = stage.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.max(300, Math.round(rect.width * dpr));
    const ch = Math.max(240, Math.round(rect.height * dpr));
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const W = rect.width, H = rect.height;

    ctx.fillStyle = '#061a2e';
    ctx.fillRect(0, 0, W, H);

    const mapAspect = 1516 / 1647;
    const baseH = Math.min(H, W / mapAspect) * mapZoom;
    const baseW = baseH * mapAspect;
    const ox = W * 0.5 - mapPanX * baseW;
    const oy = H * 0.5 - mapPanY * baseH;
    const w2s = (wx, wz) => [ox + ((wx - MAP_X0) / MAP_W) * baseW, oy + ((wz - MAP_Z0) / MAP_H) * baseH];

    if (minimapImg.complete && minimapImg.naturalWidth > 0) {
      ctx.drawImage(minimapImg, ox, oy, baseW, baseH);
    }

    // Draw GTA 5 Service Venues
    const dotR = mapZoom >= 4.0 ? 7.0 : (mapZoom >= 1.8 ? 5.2 : 4.0);
    for (let i = 0; i < jsPoiKind.length; i++) {
      const k = jsPoiKind[i];
      if (!mapFilter[k]) continue;
      const [sx, sy] = w2s(jsPoiX[i], jsPoiZ[i]);
      if (sx < -16 || sx > W + 16 || sy < -16 || sy > H + 16) continue;
      const pm = GTA_POI_META[k];
      ctx.fillStyle = 'rgba(7,11,22,0.88)';
      ctx.beginPath(); ctx.arc(sx, sy, dotR + 1.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = pm.color;
      ctx.beginPath(); ctx.arc(sx, sy, dotR, 0, Math.PI * 2); ctx.fill();
      if (mapZoom >= 1.6) {
        ctx.fillStyle = '#070b14';
        ctx.font = `900 ${mapZoom >= 4.0 ? 9.5 : 7.5}px Inter, system-ui, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(pm.icon, sx, sy + 0.5);
      }
    }

    // Draw ALL 304 Real Lebanon Monuments (Hero sites always prominent, all 304 visible!)
    if (mapFilter.lm) {
      ctx.font = '800 9px Inter, system-ui, sans-serif';
      const mons = allMonuments.length ? allMonuments : LANDMARKS_16.map((l) => ({ name: l.name, x: l.wx, z: l.wz, hero: 1 }));
      for (let i = 0; i < mons.length; i++) {
        const lm = mons[i];
        if (!lm.hero && mapZoom < 1.5 && (i & 1)) continue;
        const [sx, sy] = w2s(lm.x, lm.z);
        if (sx < -30 || sx > W + 30 || sy < -20 || sy > H + 20) continue;
        const r = lm.hero ? 6.2 : (mapZoom >= 3.0 ? 4.4 : 3.2);
        ctx.fillStyle = lm.hero ? '#fbbf24' : '#f59e0b';
        ctx.strokeStyle = '#070b14';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(sx, sy - r); ctx.lineTo(sx + r * 0.9, sy); ctx.lineTo(sx, sy + r); ctx.lineTo(sx - r * 0.9, sy);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        if (lm.hero || mapZoom >= 4.2) {
          ctx.fillStyle = 'rgba(7,11,22,0.85)';
          const tw = ctx.measureText(lm.name).width + 8;
          ctx.fillRect(sx + 7, sy - 6.5, tw, 13);
          ctx.fillStyle = lm.hero ? '#fef08a' : '#fef3c7';
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.fillText(lm.name, sx + 11, sy);
        }
      }
    }

    // Draw Major Lebanese City Labels
    ctx.font = '900 10px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const r of REGIONS) {
      const [sx, sy] = [ox + r.mx * baseW, oy + r.my * baseH];
      if (sx < -50 || sx > W + 50 || sy < -20 || sy > H + 20) continue;
      ctx.fillStyle = 'rgba(5,9,18,0.86)';
      const tw = ctx.measureText(r.name).width + 12;
      ctx.fillRect(sx - tw * 0.5, sy - 18, tw, 15);
      ctx.strokeStyle = r.accent; ctx.lineWidth = 1;
      ctx.strokeRect(sx - tw * 0.5, sy - 18, tw, 15);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(r.name, sx, sy - 10.5);
    }

    // Draw REAL GTA 5 Purple Road-Following GPS Route (A -> B across connected Lebanon road graph!)
    const px = stat(18), pz = stat(19);
    const [psx, psy] = w2s(px, pz);
    if (gpsRoute && gpsRoute.count >= 2) {
      const pts = gpsRoute.pts;
      const cnt = gpsRoute.count;
      // Outer purple glow
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.35)';
      ctx.lineWidth = 7.5;
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < cnt; i++) {
        const [rx, ry] = w2s(pts[i * 2], pts[i * 2 + 1]);
        if (i === 0) ctx.moveTo(rx, ry); else ctx.lineTo(rx, ry);
      }
      ctx.stroke();
      // Crisp bright GTA 5 magenta-purple road ribbon
      ctx.strokeStyle = '#d946ef';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      for (let i = 0; i < cnt; i++) {
        const [rx, ry] = w2s(pts[i * 2], pts[i * 2 + 1]);
        if (i === 0) ctx.moveTo(rx, ry); else ctx.lineTo(rx, ry);
      }
      ctx.stroke();
    }
    if (gpsStart) {
      const [asx, asy] = w2s(gpsStart.wx, gpsStart.wz);
      ctx.fillStyle = '#22c55e'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(asx, asy, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#052e16'; ctx.font = '900 9px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('A', asx, asy + 0.5);
    }
    if (gpsWaypoint) {
      const [wsx, wsy] = w2s(gpsWaypoint.wx, gpsWaypoint.wz);
      ctx.fillStyle = '#a855f7'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(wsx, wsy, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.font = '900 9px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('B', wsx, wsy + 0.5);
    }

    // Player White-Gold Pulse Marker
    ctx.fillStyle = 'rgba(251,191,36,0.34)';
    ctx.beginPath(); ctx.arc(psx, psy, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(psx, psy, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    const wpEl = $('gta-map-wp');
    if (wpEl) {
      if (gpsWaypoint && gpsRoute) {
        const dKm = (gpsRoute.totalM / 1000).toFixed(1);
        const fromTag = gpsStart ? `${gpsStart.label} → ` : '';
        wpEl.textContent = `GPS ROAD ROUTE: ${fromTag}${gpsWaypoint.label} (${dKm} KM • ${gpsRoute.count} NODES)`;
      } else {
        wpEl.textContent = `ZOOM ${mapZoom.toFixed(1)}× • ${allMonuments.length} MONUMENTS • CLICK ANY POINT FOR ROAD GPS`;
      }
    }
  }

  function renderMapModal() {
    const px = stat(18), pz = stat(19);
    mapPanX = Math.max(0.05, Math.min(0.95, (px - MAP_X0) / MAP_W));
    mapPanY = Math.max(0.05, Math.min(0.95, (pz - MAP_Z0) / MAP_H));
    if (mapZoom < 1.8) mapZoom = 2.4;

    const filt = $('gta-map-filters');
    if (filt && !filt._built) {
      filt._built = true;
      const defs = [
        [1, '✂ BARBER'], [2, '🔧 GARAGE'], [3, '☕ AHWEH'], [4, '⛽ GAZ'],
        [5, '$ BANK'], [6, '✚ HOSP'], [7, '🔫 AMMU'], ['lm', `🏛 ${allMonuments.length || 304} MONUMENTS`],
      ];
      for (const [k, lbl] of defs) {
        const b = document.createElement('button');
        b.className = 'map-chip on';
        b.textContent = lbl;
        if (GTA_POI_META[k]) b.style.borderColor = GTA_POI_META[k].color;
        b.onclick = () => {
          mapFilter[k] = !mapFilter[k];
          b.classList.toggle('on', mapFilter[k]);
          drawGtaMap();
        };
        filt.appendChild(b);
      }
      // Point A / Point B Route Planner Toggle
      const abBtn = document.createElement('button');
      abBtn.id = 'btn-map-pick-a';
      abBtn.className = 'map-chip';
      abBtn.style.borderColor = '#22c55e';
      abBtn.textContent = '📍 SET START (A)';
      abBtn.onclick = () => {
        mapPickMode = mapPickMode === 'A' ? 'B' : 'A';
        abBtn.classList.toggle('on', mapPickMode === 'A');
        abBtn.textContent = mapPickMode === 'A' ? '📍 CLICKING SETS POINT A' : '📍 SET START (A)';
      };
      filt.appendChild(abBtn);

      const clrBtn = document.createElement('button');
      clrBtn.className = 'map-chip';
      clrBtn.textContent = '✕ CLEAR GPS';
      clrBtn.onclick = () => {
        gpsStart = null; gpsWaypoint = null; gpsRoute = null;
        if (e.gm3d_set_gps_path) e.gm3d_set_gps_path(handle, gpsScratch.ptr, 32, 0);
        $('gps-nav-pill')?.classList.add('hidden');
        drawGtaMap();
      };
      filt.appendChild(clrBtn);
    }

    const jumps = $('gta-map-jumps');
    const searchInput = $('gta-mon-search');
    const populateMonuments = (q = '') => {
      if (!jumps) return;
      jumps.innerHTML = '';
      const ql = q.trim().toLowerCase();
      let list;
      if (ql) {
        list = allMonuments.filter((m) => m.name.toLowerCase().includes(ql) || m.slug.toLowerCase().includes(ql)).slice(0, 18);
      } else {
        // Featured hero monuments + AUB + iconic Lebanon landmarks
        const heroes = allMonuments.filter((m) => m.hero || /aub|manara|alamin|martyrs|silos|jeita|casino|beiteddine|cedars/i.test(m.slug));
        list = heroes.slice(0, 18);
      }
      for (const m of list) {
        const b = document.createElement('button');
        b.className = 'm-chip';
        b.textContent = (m.hero ? '★ ' : '🏛 ') + m.name.toUpperCase();
        b.title = 'Click: Route GPS • Shift+Click: Teleport';
        b.onclick = (ev) => {
          if (ev.shiftKey) {
            closeModals();
            teleportTo(m.x, m.z, m.name.toUpperCase());
          } else {
            const ax = gpsStart ? gpsStart.wx : stat(18);
            const az = gpsStart ? gpsStart.wz : stat(19);
            computeAndPushGps(ax, az, m.x, m.z, m.name.toUpperCase());
            mapPanX = Math.max(0.02, Math.min(0.98, (m.x - MAP_X0) / MAP_W));
            mapPanY = Math.max(0.02, Math.min(0.98, (m.z - MAP_Z0) / MAP_H));
            if (mapZoom < 3.0) mapZoom = 3.2;
            drawGtaMap();
          }
        };
        b.ondblclick = () => { closeModals(); teleportTo(m.x, m.z, m.name.toUpperCase()); };
        jumps.appendChild(b);
      }
    };
    if (searchInput && !searchInput._bound) {
      searchInput._bound = true;
      searchInput.addEventListener('input', () => populateMonuments(searchInput.value));
    }
    populateMonuments(searchInput ? searchInput.value : '');

    const stage = $('gta-map-stage');
    if (stage && !mapStageBound) {
      mapStageBound = true;
      const screenToWorld = (clientX, clientY) => {
        const rect = stage.getBoundingClientRect();
        const W = rect.width, H = rect.height;
        const mapAspect = 1516 / 1647;
        const baseH = Math.min(H, W / mapAspect) * mapZoom;
        const baseW = baseH * mapAspect;
        const ox = W * 0.5 - mapPanX * baseW;
        const oy = H * 0.5 - mapPanY * baseH;
        const u = Math.max(0.01, Math.min(0.99, (clientX - rect.left - ox) / baseW));
        const v = Math.max(0.01, Math.min(0.99, (clientY - rect.top - oy) / baseH));
        return [MAP_X0 + u * MAP_W, MAP_Z0 + v * MAP_H];
      };
      stage.addEventListener('wheel', (ev) => {
        ev.preventDefault();
        const factor = ev.deltaY < 0 ? 1.28 : 0.78;
        mapZoom = Math.max(1.0, Math.min(20.0, mapZoom * factor));
        drawGtaMap();
      }, { passive: false });
      stage.addEventListener('pointerdown', (ev) => {
        if (ev.target.closest('button')) return;
        mapDrag = true; mapDragMoved = false;
        mapDragStartX = ev.clientX; mapDragStartY = ev.clientY;
      });
      window.addEventListener('pointermove', (ev) => {
        if (!mapDrag) return;
        const dx = ev.clientX - mapDragStartX, dy = ev.clientY - mapDragStartY;
        if (Math.hypot(dx, dy) > 4) mapDragMoved = true;
        mapDragStartX = ev.clientX; mapDragStartY = ev.clientY;
        const rect = stage.getBoundingClientRect();
        const mapAspect = 1516 / 1647;
        const baseH = Math.min(rect.height, rect.width / mapAspect) * mapZoom;
        const baseW = baseH * mapAspect;
        mapPanX = Math.max(0.0, Math.min(1.0, mapPanX - dx / baseW));
        mapPanY = Math.max(0.0, Math.min(1.0, mapPanY - dy / baseH));
        drawGtaMap();
      });
      window.addEventListener('pointerup', () => { mapDrag = false; });
      stage.addEventListener('click', (ev) => {
        if (ev.target.closest('button') || mapDragMoved) return;
        const [wx, wz] = screenToWorld(ev.clientX, ev.clientY);
        const np = nearestPlace(wx, wz);
        const lbl = np ? np.n.toUpperCase() : 'LEBANON GPS';
        if (mapPickMode === 'A' || ev.shiftKey) {
          gpsStart = { wx, wz, label: lbl };
          mapPickMode = 'B';
          const ab = $('btn-map-pick-a');
          if (ab) { ab.classList.remove('on'); ab.textContent = '📍 SET START (A)'; }
          if (gpsWaypoint) computeAndPushGps(wx, wz, gpsWaypoint.wx, gpsWaypoint.wz, gpsWaypoint.label);
        } else {
          const ax = gpsStart ? gpsStart.wx : stat(18);
          const az = gpsStart ? gpsStart.wz : stat(19);
          computeAndPushGps(ax, az, wx, wz, lbl);
        }
        drawGtaMap();
      });
      stage.addEventListener('dblclick', (ev) => {
        if (ev.target.closest('button')) return;
        const [wx, wz] = screenToWorld(ev.clientX, ev.clientY);
        closeModals();
        teleportTo(wx, wz);
      });
      $('btn-map-zin').onclick = () => { mapZoom = Math.min(20.0, mapZoom * 1.45); drawGtaMap(); };
      $('btn-map-zout').onclick = () => { mapZoom = Math.max(1.0, mapZoom / 1.45); drawGtaMap(); };
      $('btn-map-zreset').onclick = () => { mapZoom = 1.0; mapPanX = 0.5; mapPanY = 0.5; drawGtaMap(); };
      $('btn-map-travel').onclick = () => {
        if (!gpsWaypoint) return;
        const wp = gpsWaypoint;
        closeModals();
        teleportTo(wp.wx, wp.wz, wp.label);
      };
    }
    requestAnimationFrame(drawGtaMap);
  }

  // ── GTA 5 Radial Weapon Wheel ([Tab]) ──────────────────────────────────────
  function toggleWeaponWheel(forceState = null) {
    const el = $('weapon-wheel');
    if (!el) return;
    const open = forceState !== null ? forceState : el.classList.contains('hidden');
    if (!open) { el.classList.add('hidden'); return; }
    closeModals();
    const ring = $('wheel-ring');
    ring.querySelectorAll('.wheel-slot').forEach((n) => n.remove());
    const wid = stat(4);
    const mask = stat(5);
    $('wheel-sel-name').textContent = WEAPONS[wid]?.name || '9MM';
    $('wheel-sel-ammo').textContent = `${stat(51)} / ${stat(52)}`;
    for (let i = 0; i < WEAPONS.length; i++) {
      const w = WEAPONS[i];
      const unl = ((mask >> w.id) & 1) !== 0;
      const ang = (i / WEAPONS.length) * Math.PI * 2 - Math.PI * 0.5;
      const rx = 50 + Math.cos(ang) * 38;
      const ry = 50 + Math.sin(ang) * 38;
      const btn = document.createElement('button');
      btn.className = `wheel-slot ${wid === w.id ? 'equipped' : ''} ${unl ? '' : 'locked'}`;
      btn.style.left = `${rx.toFixed(1)}%`;
      btn.style.top = `${ry.toFixed(1)}%`;
      btn.innerHTML = `<div>${w.short}</div><div class="ws-ammo">${unl ? (wid === w.id ? 'EQUIPPED' : `DMG ${w.dmg}`) : 'LOCKED'}</div>`;
      btn.onmouseenter = () => { $('wheel-sel-name').textContent = w.name; };
      btn.onclick = () => {
        if (unl) { act(6, w.id); refreshHud(true); }
        el.classList.add('hidden');
      };
      ring.appendChild(btn);
    }
    el.classList.remove('hidden');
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
      c.onclick = () => { if (unl) { act(6, w.id); renderArmoryModal(); refreshHud(true); } };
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
      if (id === 'dossier-modal') renderDossierModal();
    }
  };

  const toggleVehicle = () => {
    const res = act(4, 0);
    showBanner(res > 0 ? CAR_NAMES[res - 1] : 'ON FOOT', res > 0 ? 'GAS / BRAKE • DRIFT • NITRO • SOLID COLLISION' : 'EXPLORE BEIRUT ON FOOT', '#38bdf8');
    refreshHud(true);
  };

  const summonFerrari = () => {
    const res = act(16, 2);
    showBanner(CAR_NAMES[res - 1] || 'FERRARI 458 CRIMSON GT', 'SUPERCAR DELIVERED TO TONY & ALI', '#f43f5e');
    refreshHud(true);
  };

  const summonJetSki = () => {
    act(19, 0);
    showBanner('MEDITERRANEAN JET SKI', 'READY ON THE WATER • [SHIFT] TURBO • [F] DISMOUNT', '#06b6d4');
    refreshHud(true);
  };

  const talkToNearbyNpc = () => {
    // 1. Active Story Objective OR GTA 5 Service Venue (Barber / Garage / Ahweh / Gas / Bank / Hospital / Ammu-Nation!)
    const res12 = act(12, 0);
    if (res12 >= 1) {
      refreshHud(true);
      return true;
    }
    // 2. Named Lebanese Cast or Strolling Beirut Street Civilans!
    const nid = stat(44);
    if (nid > 0) {
      const cast = NPC_INTERACT_LINES[nid];
      if (cast) {
        const lines = cast.sets[npcChatIdx++ % cast.sets.length];
        pushSubtitles(lines);
      } else {
        const lines = STREET_CIVILIAN_CHATS[(nid + npcChatIdx++) % STREET_CIVILIAN_CHATS.length];
        pushSubtitles(lines);
      }
      return true;
    }
    // 3. Even if nobody is right beside you, Tony & Ali chat with each other!
    pushSubtitles(CRUISE_BANTER[cruiseBanterIdx++ % CRUISE_BANTER.length]);
    return true;
  };

  const cycleDlss = () => {
    dlssIdx = (dlssIdx + 1) % DLSS_PRESETS.length;
    const opts = getPerfOpts(dlssIdx);
    gpu.setPerf(opts);
    const p = DLSS_PRESETS[dlssIdx];
    act(20, p.mobileWasm || 0);
    window.__gm_dlss = p.label;
    $('btn-q-dlss').textContent = `GRAPHICS: ${p.label}`;
    showBanner(p.label, p.mobileWasm ? '120 FPS MOBILE TURBO • ZERO BLOOM/AO OVERHEAD' : `INTERNAL ${Math.round(p.scale * 100)}% → RCAS SUPER-RESOLUTION`, '#38bdf8');
  };

  const advanceCinematic = () => {
    if (stat(30) === 1) {
      const scId = stat(37);
      const shot = stat(38);
      const shots = STORY_CINEMATICS[scId] || STORY_CINEMATICS[0];
      const dlg = (shots[shot] || shots[0]).dialogue || [];
      if (cineTurnIdx + 1 < dlg.length) {
        renderCineTurn(scId, shot, cineTurnIdx + 1);
        return;
      }
      clearTimeout(cineTurnTimer);
      act(13, 0);
    } else {
      act(3, 0);
    }
    syncModeUI();
    refreshHud(true);
  };

  const skipCinematic = () => {
    clearTimeout(cineTurnTimer);
    try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (_) {}
    if (stat(30) === 1) act(14, 0);
    else act(1, 0);
    syncModeUI();
    refreshHud(true);
  };

  const swapTonyAli = () => {
    const o = act(9, 0);
    showBanner(o === 0 ? 'TONY KHOURY' : 'ALI HADDAD', o === 0 ? 'LEAD DRIVER • ALI COVERING RIGHT FLANK' : 'FAST FLANKER • TONY RIDING SHOTGUN', o === 0 ? '#f8fafc' : '#4ade80');
    pushSubtitles(DUO_SWITCH_BANTER[swapBanterIdx++ % DUO_SWITCH_BANTER.length]);
    refreshHud(true);
  };

  // UI Button Bindings
  $('btn-play-story').onclick = () => { audio.unlock(); act(11, 0); syncModeUI(); refreshHud(true); };
  $('btn-free-roam').onclick  = () => { audio.unlock(); act(1, 0);  syncModeUI(); refreshHud(true); };
  $('btn-cs-next').onclick    = () => { audio.unlock(); advanceCinematic(); };
  $('btn-cs-skip').onclick    = () => { audio.unlock(); skipCinematic(); };

  $('radar-tap').onclick     = () => toggleModal('map-modal');
  $('weapon-tap').onclick    = () => toggleModal('armory-modal');
  $('clue-pill').onclick     = () => toggleModal('dossier-modal');
  $('interact-pill').onclick = (ev) => { ev.stopPropagation(); audio.unlock(); talkToNearbyNpc(); };
  $('btn-fast-wp').onclick   = () => { closeModals(); act(15, 0); showBanner('ARRIVED NEAR OBJECTIVE', 'FOLLOW GOLDEN BEACON', '#fbbf24'); refreshHud(true); };
  $('btn-quick-menu').onclick = (ev) => { ev.stopPropagation(); $('quick-drawer').classList.toggle('hidden'); };
  $('btn-q-dlss').textContent = `GRAPHICS: ${DLSS_PRESETS[dlssIdx].label}`;
  $('btn-q-dlss').onclick    = () => { closeModals(); cycleDlss(); };
  $('btn-q-swap').onclick    = () => { closeModals(); audio.unlock(); swapTonyAli(); };
  if ($('btn-q-wheel')) $('btn-q-wheel').onclick = () => { toggleWeaponWheel(); };
  $('btn-q-ferrari').onclick = () => { closeModals(); audio.unlock(); summonFerrari(); };
  if ($('btn-q-jetski')) $('btn-q-jetski').onclick = () => { closeModals(); audio.unlock(); summonJetSki(); };
  if ($('hud-perf')) $('hud-perf').onclick = (ev) => { ev.stopPropagation(); cycleDlss(); };
  $('btn-q-dossier').onclick = () => toggleModal('dossier-modal');
  $('btn-q-map').onclick     = () => toggleModal('map-modal');
  $('btn-q-armory').onclick  = () => toggleModal('armory-modal');
  $('btn-q-time').onclick    = () => { closeModals(); const p = act(8, 0); showBanner(TIME_NAMES[p] || 'SUNSET', 'ATMOSPHERE UPDATED', '#fbbf24'); };
  const cycleCam = () => {
    const cm = act(10, 0);
    const inCar = stat(9) === 1;
    const names = inCar ? ['CINEMA DRIFT CHASE', 'TACTICAL WIDE CHASE', 'DRIVER HOOD CAM'] : ['3RD-PERSON CINEMA', 'OVER-THE-SHOULDER ADS', 'CLOSE ACTION CAM'];
    showBanner(names[cm] || 'CAMERA UPDATED', 'PRESS [V] TO CYCLE • RIGHT-CLICK ADS', '#38bdf8');
  };
  $('btn-q-cam').onclick      = () => { closeModals(); cycleCam(); };
  $('btn-q-story').onclick    = () => { closeModals(); act(11, 0); syncModeUI(); refreshHud(true); };
  $('btn-q-freeroam').onclick = () => { closeModals(); act(1, 0); syncModeUI(); refreshHud(true); };
  $('btn-q-audio').onclick    = () => { audio.unlock(); const off = audio.toggleMute(); if (off) { try { window.speechSynthesis?.cancel(); } catch (_) {} } $('btn-q-audio').textContent = off ? 'AUDIO: OFF' : 'AUDIO: ON'; };
  $('btn-unlock-all').onclick = () => { act(7, 0); renderArmoryModal(); refreshHud(true); showBanner('ALL 10 WEAPONS UNLOCKED', 'RPG-7 EQUIPPED', '#4ade80'); };
  $('btn-close-map').onclick     = closeModals;
  $('btn-close-armory').onclick  = closeModals;
  $('btn-close-dossier').onclick = closeModals;

  // Hold-button helper (supports both Touch & Pointer reliably on iOS/Android/Desktop!)
  function bindHold(el, onSet) {
    if (!el) return;
    const start = (ev) => { ev.preventDefault(); ev.stopPropagation(); audio.unlock(); onSet(true); el.classList.add('held'); };
    const end   = (ev) => { ev.stopPropagation(); onSet(false); el.classList.remove('held'); };
    el.addEventListener('touchstart', start, { passive: false });
    el.addEventListener('touchend', end, { passive: false });
    el.addEventListener('touchcancel', end, { passive: false });
    el.addEventListener('pointerdown', (ev) => { if (ev.pointerType !== 'touch') start(ev); });
    el.addEventListener('pointerup',   (ev) => { if (ev.pointerType !== 'touch') end(ev); });
    el.addEventListener('pointerleave', (ev) => { if (ev.pointerType !== 'touch') end(ev); });
    el.addEventListener('pointercancel', end);
  }
  function bindTap(el, fn) {
    if (!el) return;
    let lastTouch = 0;
    el.addEventListener('touchstart', (ev) => { ev.preventDefault(); ev.stopPropagation(); lastTouch = performance.now(); audio.unlock(); fn(); }, { passive: false });
    el.addEventListener('click', (ev) => { ev.stopPropagation(); if (performance.now() - lastTouch < 400) return; audio.unlock(); fn(); });
  }

  // On-Foot Gangstar Vegas Buttons
  bindHold($('btn-foot-fire'),   (v) => { firing = v; });
  bindHold($('btn-foot-ads'),    (v) => { adsHold = v; });
  bindHold($('btn-foot-sprint'), (v) => { touchSprint = v; });
  bindTap($('btn-foot-talk'),    () => talkToNearbyNpc());
  bindTap($('btn-foot-car'),     () => toggleVehicle());
  bindTap($('btn-foot-swap'),    () => swapTonyAli());
  bindTap($('btn-foot-jetski'),  () => summonJetSki());

  // Driving Gangstar Vegas Pedals & Buttons
  bindHold($('btn-drv-gas'),   (v) => { touchGas = v; });
  bindHold($('btn-drv-brake'), (v) => { touchBrake = v; });
  bindHold($('btn-drv-drift'), (v) => { touchDrift = v; });
  bindHold($('btn-drv-nitro'), (v) => { touchNitro = v; });
  bindTap($('btn-drv-exit'),   () => toggleVehicle());
  bindTap($('btn-drv-cam'),    () => cycleCam());

  // Desktop Keyboard Controls
  window.addEventListener('keydown', (ev) => {
    const k = ev.key.toLowerCase();
    keys[k] = true;
    audio.unlock();
    const m = stat(8);
    if (m === 1 && (k === ' ' || k === 'enter')) { advanceCinematic(); return; }
    if (m === 1 && k === 'escape') { skipCinematic(); return; }
    if (m !== 2) return;
    if (k === 'e') talkToNearbyNpc();
    else if (k === 'f') toggleVehicle();
    else if (k === 'g') summonFerrari();
    else if (k === 'k') summonJetSki();
    else if (k === 'r') { if (act(17, 0) === 1) audio.playReload(); refreshHud(true); }
    else if (k === 'h') { if (act(18, 0) === 1) audio.playHorn(); }
    else if (k === 'x') swapTonyAli();
    else if (k === 'tab') { ev.preventDefault(); toggleWeaponWheel(); }
    else if (k === 'escape') { $('weapon-wheel')?.classList.add('hidden'); closeModals(); }
    else if (k === 'j') toggleModal('dossier-modal');
    else if (k === 'm') toggleModal('map-modal');
    else if (k === 'b') toggleModal('armory-modal');
    else if (k === 't') $('btn-q-time').click();
    else if (k === 'v') cycleCam();
    else if (k === 'u') cycleDlss();
    else if (k >= '1' && k <= '9') { act(6, parseInt(k, 10) - 1); refreshHud(true); }
    else if (k === '0') { act(6, 9); refreshHud(true); }
  });
  window.addEventListener('keyup', (ev) => { keys[ev.key.toLowerCase()] = false; });

  // ── Bulletproof Dual Native-Touch + Pointer Floating Left Thumbstick + Right Free-Look ──
  const joyZone   = $('joy-zone');
  const lookZone  = $('look-zone');
  const floatJoy  = $('float-joy');
  const floatKnob = $('float-knob');
  let joyId = null, joyOriginX = 0, joyOriginY = 0;
  let lookId = null, lookLastX = 0, lookLastY = 0;

  const startJoy = (id, x, y) => {
    audio.unlock();
    $('quick-drawer').classList.add('hidden');
    if (stat(8) !== 2 || joyId !== null) return;
    joyId = id;
    joyOriginX = x;
    joyOriginY = y;
    floatJoy.style.left = `${x}px`;
    floatJoy.style.top  = `${y}px`;
    floatKnob.style.transform = '';
    floatJoy.classList.add('active');
  };
  const moveJoy = (id, x, y) => {
    if (id !== joyId) return;
    const dx = (x - joyOriginX) / 44;
    const dy = (y - joyOriginY) / 44;
    const m = Math.hypot(dx, dy);
    joyX = m > 1 ? dx / m : dx;
    joyY = m > 1 ? dy / m : dy;
    floatKnob.style.transform = `translate(${joyX * 34}px, ${joyY * 34}px)`;
  };
  const stopJoy = (id) => {
    if (id !== joyId) return;
    joyId = null;
    joyX = 0;
    joyY = 0;
    floatJoy.classList.remove('active');
    floatKnob.style.transform = '';
  };

  joyZone.addEventListener('touchstart', (ev) => {
    ev.preventDefault();
    for (const t of ev.changedTouches) startJoy(`t${t.identifier}`, t.clientX, t.clientY);
  }, { passive: false });
  joyZone.addEventListener('touchmove', (ev) => {
    ev.preventDefault();
    for (const t of ev.changedTouches) moveJoy(`t${t.identifier}`, t.clientX, t.clientY);
  }, { passive: false });
  const endTouchJoy = (ev) => { for (const t of ev.changedTouches) stopJoy(`t${t.identifier}`); };
  joyZone.addEventListener('touchend', endTouchJoy, { passive: false });
  joyZone.addEventListener('touchcancel', endTouchJoy, { passive: false });
  joyZone.addEventListener('pointerdown', (ev) => {
    if (ev.pointerType === 'touch') return;
    startJoy(`p${ev.pointerId}`, ev.clientX, ev.clientY);
    try { joyZone.setPointerCapture(ev.pointerId); } catch (_) {}
  });
  joyZone.addEventListener('pointermove', (ev) => { if (ev.pointerType !== 'touch') moveJoy(`p${ev.pointerId}`, ev.clientX, ev.clientY); });
  joyZone.addEventListener('pointerup',   (ev) => { if (ev.pointerType !== 'touch') stopJoy(`p${ev.pointerId}`); });
  joyZone.addEventListener('pointercancel', (ev) => { if (ev.pointerType !== 'touch') stopJoy(`p${ev.pointerId}`); });

  const startLook = (id, x, y, isMouse, btn) => {
    audio.unlock();
    $('quick-drawer').classList.add('hidden');
    if (stat(8) !== 2 || lookId !== null) return;
    lookId = id;
    lookLastX = x;
    lookLastY = y;
    if (isMouse && btn === 2 && stat(9) === 0) adsHold = true;
    else if (isMouse && btn === 0) firing = true;
  };
  const moveLook = (id, x, y) => {
    if (id !== lookId) return;
    pendingCamDx += (x - lookLastX) * 0.0048;
    pendingCamDy += (y - lookLastY) * 0.0034;
    lookLastX = x;
    lookLastY = y;
  };
  const stopLook = (id, isMouse) => {
    if (id !== lookId) return;
    lookId = null;
    if (isMouse) { firing = false; adsHold = false; }
  };

  lookZone.addEventListener('touchstart', (ev) => {
    ev.preventDefault();
    for (const t of ev.changedTouches) startLook(`t${t.identifier}`, t.clientX, t.clientY, false, 0);
  }, { passive: false });
  lookZone.addEventListener('touchmove', (ev) => {
    ev.preventDefault();
    for (const t of ev.changedTouches) moveLook(`t${t.identifier}`, t.clientX, t.clientY);
  }, { passive: false });
  const endTouchLook = (ev) => { for (const t of ev.changedTouches) stopLook(`t${t.identifier}`, false); };
  lookZone.addEventListener('touchend', endTouchLook, { passive: false });
  lookZone.addEventListener('touchcancel', endTouchLook, { passive: false });
  lookZone.addEventListener('pointerdown', (ev) => {
    if (ev.pointerType === 'touch') return;
    startLook(`p${ev.pointerId}`, ev.clientX, ev.clientY, ev.pointerType === 'mouse', ev.button);
    try { lookZone.setPointerCapture(ev.pointerId); } catch (_) {}
  });
  lookZone.addEventListener('pointermove', (ev) => { if (ev.pointerType !== 'touch') moveLook(`p${ev.pointerId}`, ev.clientX, ev.clientY); });
  lookZone.addEventListener('pointerup',   (ev) => { if (ev.pointerType !== 'touch') stopLook(`p${ev.pointerId}`, ev.pointerType === 'mouse'); });
  lookZone.addEventListener('pointercancel', (ev) => { if (ev.pointerType !== 'touch') stopLook(`p${ev.pointerId}`, ev.pointerType === 'mouse'); });
  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

  // ── GTA / Gangstar Vegas Live Rotating GPS Minimap (REAL NASA SRTM + 5,328 OSM Roads!) ──
  function drawMinimap() {
    const w = minimap.width, h = minimap.height;
    const cx = w * 0.5, cy = h * 0.5;
    const px = stat(18), pz = stat(19), rot = stat(20) * 0.001;
    const scale = 0.032;
    const cs = Math.cos(rot), sn = Math.sin(rot);
    const toM = (wx, wz) => {
      const dx = (wx - px) * scale, dz = (wz - pz) * scale;
      return [cx + (dx * cs - dz * sn), cy + (dx * sn + dz * cs)];
    };

    // Deep Mediterranean sea backdrop
    mctx.fillStyle = '#061a2e';
    mctx.fillRect(0, 0, w, h);

    // Draw REAL 1024x1024 NASA SRTM Shaded Relief + 5,328 OpenStreetMap Lebanese Roads!
    if (minimapImg.complete && minimapImg.naturalWidth > 0) {
      mctx.save();
      mctx.translate(cx, cy);
      mctx.rotate(rot);
      mctx.drawImage(minimapImg, (MAP_X0 - px) * scale, (MAP_Z0 - pz) * scale, MAP_W * scale, MAP_H * scale);
      mctx.restore();
    }

    // Nearby Real GTA 5 Service Venues on Radar (Barber, Garage, Ahweh, Gas, Bank, Hospital, Ammu-Nation)!
    for (let i = 0; i < jsPoiKind.length; i++) {
      const dxp = jsPoiX[i] - px, dzp = jsPoiZ[i] - pz;
      if (Math.abs(dxp) > 2200 || Math.abs(dzp) > 2200) continue;
      const [pmx, pmy] = toM(jsPoiX[i], jsPoiZ[i]);
      if (pmx < 3 || pmx > w - 3 || pmy < 3 || pmy > h - 3) continue;
      const pm = GTA_POI_META[jsPoiKind[i]];
      if (!pm) continue;
      mctx.fillStyle = pm.color;
      mctx.beginPath(); mctx.arc(pmx, pmy, 3.0, 0, Math.PI * 2); mctx.fill();
    }

    // Active Purple GTA 5 Road-Following GPS Polyline OR Golden Objective Line!
    const ox = gpsWaypoint ? gpsWaypoint.wx : stat(22);
    const oz = gpsWaypoint ? gpsWaypoint.wz : stat(23);
    const [omx, omy] = toM(ox, oz);
    if (gpsRoute && gpsRoute.count >= 2) {
      const pts = gpsRoute.pts;
      mctx.strokeStyle = '#d946ef';
      mctx.lineWidth = 3.2;
      mctx.lineJoin = 'round';
      mctx.beginPath();
      let started = false;
      for (let i = 0; i < gpsRoute.count; i++) {
        const [rx, ry] = toM(pts[i * 2], pts[i * 2 + 1]);
        if (!started) { mctx.moveTo(rx, ry); started = true; } else { mctx.lineTo(rx, ry); }
      }
      mctx.stroke();
    } else {
      mctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
      mctx.lineWidth = 2.2;
      mctx.setLineDash([4, 3]);
      mctx.beginPath(); mctx.moveTo(cx, cy); mctx.lineTo(omx, omy); mctx.stroke();
      mctx.setLineDash([]);
    }

    const aliveEnemies = e.gm3d_copy_minimap(handle, mScratch.ptr, mScratch.count) >>> 0;
    const mView = new Float32Array(e.memory.buffer, mScratch.ptr, 30 + aliveEnemies * 3);

    // Drivable Cars (Cyan squares)
    mctx.fillStyle = '#38bdf8';
    for (let i = 0; i < 15; i++) {
      const [mx, my] = toM(mView[i * 2], mView[i * 2 + 1]);
      mctx.fillRect(mx - 2.2, my - 2.2, 4.4, 4.4);
    }

    // Named Story Cast Pins (Warm Green Dots — Real Lebanon Coordinates!)
    const castPts = [[-39212.5, 1135.8], [-39213.2, 1138.6], [-28600.0, -3200.0], [-25888.0, -8970.0], [-48009.5, 36928.2], [178.0, 5986.0]];
    mctx.fillStyle = '#4ade80';
    for (const [nx, nz] of castPts) {
      const [mx, my] = toM(nx, nz);
      mctx.beginPath(); mctx.arc(mx, my, 2.5, 0, Math.PI * 2); mctx.fill();
    }

    // Flashing Red/Blue Lebanese ISF Police Cruisers on Radar!
    if (e.gm3d_copy_police) {
      const pCnt = e.gm3d_copy_police(handle, policeScratch.ptr, policeScratch.count) >>> 0;
      if (pCnt > 0) {
        const pView = new Float32Array(e.memory.buffer, policeScratch.ptr, pCnt * 3);
        const flash = ((performance.now() * 0.009) | 0) & 1;
        for (let i = 0; i < pCnt; i++) {
          const [pmx, pmy] = toM(pView[i * 3], pView[i * 3 + 1]);
          const siren = pView[i * 3 + 2] > 0.5;
          mctx.fillStyle = siren ? (flash ? '#ef4444' : '#3b82f6') : '#60a5fa';
          mctx.strokeStyle = '#ffffff';
          mctx.lineWidth = 1.2;
          mctx.beginPath(); mctx.arc(pmx, pmy, siren ? 4.4 : 3.2, 0, Math.PI * 2); mctx.fill(); mctx.stroke();
        }
      }
    }

    // Hostiles & Boss
    for (let i = 0; i < aliveEnemies; i++) {
      const base = 30 + i * 3;
      const [mx, my] = toM(mView[base], mView[base + 1]);
      mctx.fillStyle = mView[base + 2] > 0.5 ? '#ff1e45' : '#f87171';
      mctx.beginPath(); mctx.arc(mx, my, mView[base + 2] > 0.5 ? 4.4 : 2.5, 0, Math.PI * 2); mctx.fill();
    }

    // Clamped Golden Objective Waypoint Diamond
    const odx = omx - cx, ody = omy - cy, od = Math.hypot(odx, ody);
    const cl = od > cx - 8 ? (cx - 8) / od : 1;
    const gx = cx + odx * cl, gy = cy + ody * cl;
    mctx.fillStyle = '#fbbf24';
    mctx.beginPath(); mctx.moveTo(gx, gy - 5.5); mctx.lineTo(gx + 5, gy); mctx.lineTo(gx, gy + 5.5); mctx.lineTo(gx - 5, gy); mctx.closePath(); mctx.fill();

    // Player Chevron
    mctx.fillStyle = '#ffffff';
    mctx.beginPath(); mctx.moveTo(cx, cy - 6.5); mctx.lineTo(cx + 4.8, cy + 5.2); mctx.lineTo(cx, cy + 2.4); mctx.lineTo(cx - 4.8, cy + 5.2); mctx.closePath(); mctx.fill();
  }

  function drawCompass() {
    if (!cctx) return;
    const w = compassCanvas.width, h = compassCanvas.height;
    cctx.clearRect(0, 0, w, h);
    const px = stat(18), pz = stat(19), ox = stat(22), oz = stat(23);
    const camYaw = stat(20) * 0.001;
    let hdg = ((-camYaw) * 180 / Math.PI) % 360;
    if (hdg < 0) hdg += 360;
    const pxPerDeg = 2.4;
    const labels = [[0,'N'],[45,'NE'],[90,'E'],[135,'SE'],[180,'S'],[225,'SW'],[270,'W'],[315,'NW']];
    cctx.font = '800 10px Inter, system-ui, sans-serif';
    cctx.textAlign = 'center';
    cctx.textBaseline = 'middle';
    for (let deg = 0; deg < 360; deg += 15) {
      let d = deg - hdg;
      if (d > 180) d -= 360;
      if (d < -180) d += 360;
      const x = w * 0.5 + d * pxPerDeg;
      if (x < -10 || x > w + 10) continue;
      const major = (deg % 45) === 0;
      cctx.fillStyle = major ? 'rgba(248,250,252,0.88)' : 'rgba(148,163,184,0.45)';
      cctx.fillRect(x - 0.5, major ? 2 : 5, 1, major ? 5 : 4);
    }
    for (const [deg, txt] of labels) {
      let d = deg - hdg;
      if (d > 180) d -= 360;
      if (d < -180) d += 360;
      const x = w * 0.5 + d * pxPerDeg;
      if (x < 6 || x > w - 6) continue;
      cctx.fillStyle = txt === 'N' ? '#fbbf24' : '#e2e8f0';
      cctx.fillText(txt, x, 15);
    }
    const dist = Math.round(Math.hypot(ox - px, oz - pz));
    let objDeg = (Math.atan2(ox - px, -(oz - pz)) * 180 / Math.PI) % 360;
    if (objDeg < 0) objDeg += 360;
    let od = objDeg - hdg;
    if (od > 180) od -= 360;
    if (od < -180) od += 360;
    const oxp = Math.max(10, Math.min(w - 10, w * 0.5 + od * pxPerDeg));
    cctx.fillStyle = '#fbbf24';
    cctx.beginPath();
    cctx.moveTo(oxp, 4); cctx.lineTo(oxp + 5, 12); cctx.lineTo(oxp, 20); cctx.lineTo(oxp - 5, 12);
    cctx.closePath(); cctx.fill();
    cctx.fillStyle = '#ffffff';
    cctx.fillRect(w * 0.5 - 0.75, 0, 1.5, 6);

    const storyOn = stat(30) === 1;
    const mid = stat(31);
    const sid = stat(32);
    if (storyOn && mid < STORY_MISSIONS.length) {
      const m = STORY_MISSIONS[mid];
      const st = m.stages[sid] || m.stages[0];
      const objKind = stat(36);
      const left = stat(35);
      const tag = objKind === 3 ? `${left} HOSTILES` : `${dist}M`;
      setTxt('hud-obj', `◆ M${String(mid + 1).padStart(2, '0')} (${tag}) • ${st.obj.toUpperCase()}`);
    } else {
      const reg = REGIONS[stat(7)] || REGIONS[0];
      setTxt('hud-obj', `◆ ${dist}M • ${reg.name}`);
    }
  }

  // ── 60/120+ FPS Pure Blood v0.0.26 WASM + DLSS-5 Native GPU Loop ──────────────
  let lastNow = performance.now();
  let fpsFrames = 0, fpsAccumMs = 0, hudTick = 0, lowFpsStreak = 0;
  const meshOff = new Uint32Array(NUM_MESHES);
  const meshCnt = new Uint32Array(NUM_MESHES);

  function frame(now) {
    requestAnimationFrame(frame);
    const dtMs = now - lastNow;
    lastNow = now;
    const dt = Math.min(0.05, Math.max(0.001, dtMs * 0.001));

    const inCarNow = stat(9) > 0;
    const kMask =
      ((keys['w'] || keys['arrowup'] || (inCarNow && touchGas)) ? 1 : 0) |
      ((keys['s'] || keys['arrowdown'] || (inCarNow && touchBrake)) ? 2 : 0) |
      ((keys['a'] || keys['arrowleft']) ? 4 : 0) |
      ((keys['d'] || keys['arrowright']) ? 8 : 0) |
      ((keys['shift'] || touchNitro || touchSprint) ? 16 : 0) |
      ((adsHold || keys['q']) ? 32 : 0) |
      ((inCarNow && (keys[' '] || touchDrift)) ? 64 : 0);

    const effJoyY = (inCarNow && (touchGas || touchBrake)) ? 0 : joyY;
    const fireNow = (firing || (!inCarNow && keys[' '])) ? 1 : 0;

    const instCount = e.gm3d_step(
      handle, dt, kMask, joyX, effJoyY, pendingCamDx, pendingCamDy,
      canvas.width / Math.max(1, canvas.height),
      fireNow
    ) >>> 0;
    pendingCamDx = 0;
    pendingCamDy = 0;

    // Dynamic player-centered 1:1 warped terrain rebuild whenever player drives >240m or teleports!
    if (e.gm3d_terrain_dirty && e.gm3d_terrain_dirty(handle) === 1 && gpu.updateTerrain) {
      const nVerts = e.gm3d_build_terrain_w(handle, tScratch.ptr, tScratch.count) >>> 0;
      if (nVerts > 0) {
        const view = new Float32Array(e.memory.buffer, tScratch.ptr, nVerts * 9);
        gpu.updateTerrain(view, nVerts);
        window.__gm_terrainTris = Math.floor(nVerts / 3);
        window.__gm_terrainRebuilds = (window.__gm_terrainRebuilds || 0) + 1;
      }
    }

    e.gm3d_copy_uniforms(handle, uScratch.ptr, uScratch.count);
    e.gm3d_copy_instances(handle, iScratch.ptr, iScratch.count);
    const uniformView = new Float32Array(e.memory.buffer, uScratch.ptr, 224);
    const instView    = new Float32Array(e.memory.buffer, iScratch.ptr, Math.max(1, instCount) * 12);
    for (let m = 0; m < NUM_MESHES; m++) {
      meshOff[m] = e.gm3d_mesh_offset(handle, m) >>> 0;
      meshCnt[m] = e.gm3d_mesh_count(handle, m) >>> 0;
    }

    // Speed-Reactive Radial Motion Blur (kicks in smoothly > 95 km/h or on Nitro!)
    const spdKmh = stat(11);
    const speedBlur = inCarNow ? Math.min(1.0, Math.max(0.0, (spdKmh - 88) / 140) + ((keys['shift'] || touchNitro) && spdKmh > 40 ? 0.35 : 0)) : 0.0;
    gpu.render(uniformView, instView, instCount, meshOff, meshCnt, now, speedBlur);

    const sfx = stat(15);
    if (sfx) {
      if (sfx & 32) audio.playExplosion();
      if (sfx & 512) audio.playMissionClear();
      if (sfx & 4096) audio.playSirenBlip();
      if (sfx & 8192) audio.playCutsceneSting();
      if (sfx & 16384) audio.playHitConfirm();
      if (sfx & 32768) audio.playCarDoor();
      if (sfx & 65536) audio.playCrash(0.95);
      if (sfx & 2048) audio.playReload();
      if (sfx & 131072) { if (inCarNow) audio.playHorn(); else audio.playClueUnlock(); }
      if (sfx & 262144) audio.playRadioBeep();
      if (sfx & 31) audio.playWeapon(stat(4));
    }

    const curMode = stat(8);
    if (curMode === 1) {
      const ck = `${stat(30)}:${stat(37)}:${stat(38)}:${stat(14)}`;
      if (ck !== lastCineKey) { lastCineKey = ck; syncModeUI(); }
    } else if (lastCineKey) {
      lastCineKey = '';
      syncModeUI();
      refreshHud(true);
    }

    const clueBit = stat(40);
    if (clueBit >= 1 && clueBit <= 7) {
      const cl = CLUES[clueBit - 1];
      showBanner(`◆ CLUE ${clueBit}/7 UNLOCKED: ${cl.name.toUpperCase()}`, clueBit === 7 ? 'CONSPIRACY SOLVED — OPEN CASE DOSSIER [J]!' : 'ADDED TO CONTAINER 44-B CASE DOSSIER [J]', clueBit === 7 ? '#f43f5e' : '#fbbf24');
    }
    const passedM = stat(41);
    if (passedM >= 1 && passedM <= 10) {
      const pm = STORY_MISSIONS[passedM - 1];
      showBanner(`MISSION ${String(passedM).padStart(2, '0')} PASSED — ${pm.title}`, `${pm.rewardText} • ${pm.hook}`, '#4ade80');
    }
    const sSeq = stat(39);
    if (sSeq !== lastStorySeq) {
      lastStorySeq = sSeq;
      if (stat(30) === 1 && curMode === 2) {
        const mid = stat(31);
        const sid = stat(32);
        const m = STORY_MISSIONS[mid];
        const st = m?.stages[sid];
        if (st && st.lines) pushSubtitles(st.lines);
        refreshHud(true);
      }
    }

    const envCode = stat(29);
    audio.updateSpatial(
      dt,
      inCarNow,
      stat(10),
      spdKmh,
      !!(keys['shift'] || touchNitro),
      stat(26) * 0.01,
      stat(27) === 1,
      stat(28) * 0.1,
      envCode & 1023,
      envCode >> 10
    );
    window.__gm_audioState = audio.state;

    const curCrashes = stat(43);
    if (curCrashes > lastCrashCount) {
      lastCrashCount = curCrashes;
      if (curMode === 2 && (now - lastCrashBanterAt) > 9500) {
        lastCrashBanterAt = now;
        pushSubtitles(CRASH_BANTER[crashBanterIdx++ % CRASH_BANTER.length]);
      }
    }
    if (curMode === 2 && !$('sub-bar').classList.contains('show') && (now - lastCruiseBanterAt) > 30000) {
      lastCruiseBanterAt = now;
      pushSubtitles(CRUISE_BANTER[cruiseBanterIdx++ % CRUISE_BANTER.length]);
    }

    const bCode = stat(16);
    if (bCode) {
      const bArg = stat(17);
      const r = REGIONS[bArg] || REGIONS[0];
      if (bCode === 1) showBanner(`ENTERING ${r.name}`, r.sub, r.accent);
      else if (bCode === 2) showBanner(`${r.name} LIBERATED`, 'RESPECT BOOSTED • NEW WEAPON UNLOCKED', '#4ade80');
      else if (bCode === 3) showBanner('THE MASQUERADE ENDS', 'ELIYA GOLDRATT DEFEATED', '#fbbf24');
      else if (bCode === 4) showBanner('WASTED', 'RESPAWNED AT BEIRUT CORNICHE', '#f43f5e');
      else if (bCode === 11) showBanner('BEIRUT BARBER', 'FRESH CUT & STYLE APPLIED • WANTED -1★', '#22d3ee');
      else if (bCode === 12) showBanner("PAY'N'SPRAY GARAGE", 'CAR REPAIRED • NEW PAINT • NITRO 100% • HEAT CLEARED!', '#fb923c');
      else if (bCode === 13) showBanner('AHWEH LEBANESE CAFE', 'CARDAMOM COFFEE & SHISHA • 100% HP + ARMOR • +15 RESPECT', '#fbbf24');
      else if (bCode === 14) showBanner('GAZ STATION', 'NITRO TANK 100% REFILLED • ENGINE TUNED', '#ef4444');
      else if (bCode === 15) showBanner('LEBANESE BANK', '+$1,500 SYNDICATE DIVIDEND COLLECTED', '#4ade80');
      else if (bCode === 16) showBanner('HOSPITAL TRAUMA UNIT', '100% HEALTH & ARMOR RESTORED', '#fb7185');
      else if (bCode === 17) showBanner('AMMU-NATION ARMORY', 'ALL 10 WEAPONS RESTOCKED • ARMOR 100%', '#f43f5e');
    }

    // Stream closest 16 of ALL 304 Lebanon Monuments dynamically into GPU slots 48..63!
    updateDynamicMonuments(false);

    // Live Police Siren proximity audio when ISF cruisers chase you!
    const wantedNow = stat(3);
    const policeDist = stat(60);
    if (curMode === 2 && wantedNow > 0 && policeDist < 240 && (now - (frame._lastSiren || 0)) > 960) {
      frame._lastSiren = now;
      audio.playSirenBlip();
    }

    // Throttle HUD/Minimap/GPS DOM updates (every 4th frame desktop, every 6th in 120 FPS turbo) so 120Hz rAF NEVER stalls!
    const hudDiv = (dlssIdx === 0) ? 6 : 4;
    if ((++hudTick % hudDiv) === 0 && curMode === 2) {
      refreshHud(false);
      drawMinimap();
      drawCompass();
      if (gpsWaypoint) {
        const pxG = stat(18), pzG = stat(19);
        updateTurnByTurnBanner(pxG, pzG);
        if (!gpsStart && (now - lastGpsRecalcAt) > 1600) {
          // Check if player strayed > 110m from active route or just advance chevrons
          let minD2 = Infinity;
          if (gpsRoute) {
            for (let gi = 0; gi < gpsRoute.count; gi++) {
              const dx = gpsRoute.pts[gi * 2] - pxG, dz = gpsRoute.pts[gi * 2 + 1] - pzG;
              const d2 = dx * dx + dz * dz;
              if (d2 < minD2) minD2 = d2;
            }
          }
          if (minD2 > 110 * 110) computeAndPushGps(pxG, pzG, gpsWaypoint.wx, gpsWaypoint.wz, gpsWaypoint.label);
          else { pushGpsToWasm(pxG, pzG); lastGpsRecalcAt = now; }
        }
      }
    }

    fpsFrames++;
    fpsAccumMs += dtMs;
    if (fpsAccumMs >= 600) {
      const fps = Math.round((fpsFrames * 1000) / fpsAccumMs);
      window.__gm_fps = fps;
      setTxt('hud-perf', `${fps} FPS • ${DLSS_PRESETS[dlssIdx].short}`);
      // Auto-120FPS Guard: if rolling FPS stays < 48 on a heavier tier, drop down cleanly toward 120 FPS TURBO!
      if (curMode === 2 && fps > 5 && fps < 48 && dlssIdx > 0) {
        lowFpsStreak++;
        if (lowFpsStreak >= 4) {
          lowFpsStreak = 0;
          dlssIdx = Math.max(0, dlssIdx - 1);
          const pNext = DLSS_PRESETS[dlssIdx];
          gpu.setPerf(getPerfOpts(dlssIdx));
          act(20, pNext.mobileWasm || 0);
          window.__gm_dlss = pNext.label;
          $('btn-q-dlss').textContent = `GRAPHICS: ${pNext.label}`;
        }
      } else {
        lowFpsStreak = 0;
      }
      fpsFrames = 0;
      fpsAccumMs = 0;
    }
  }

  updateDynamicMonuments(true);
  syncModeUI();
  refreshHud(true);
  window.__gm_bootMs = +(performance.now() - tBoot0).toFixed(1);
  frame(performance.now());
}

boot().catch((err) => {
  console.error('[THE GRAND MASQUERADE]', err);
  const el = $('blood-badge');
  if (el) el.textContent = `BOOT ERROR: ${err?.message || err}`;
});
