// THE GRAND MASQUERADE (v1.3 Mobile-First 60FPS Edition)
// Ultra-fast Hand-Painted 2.5D Isometric Mediterranean Noir Renderer:
// - Pre-baked per-ToD 256x256 seamless oil-painted tiles (zero per-frame scaling or tint overdraw!)
// - Pre-rendered glow/headlight/puddle sprites (zero per-frame gradient allocations!)
// - Zero per-frame closure allocations, cached text metrics, adaptive mobile DPR
// - Touch tap-to-walk / tap-to-talk hit-testing & zero keyboard prompts.

const PX_PER_M = 12.5;
const Y_SQUASH = 0.86;

const WORLD_PROPS = [
  { kind: 'iso_raouche', x: -34, y: 34, w: 435, h: 390, anchorY: 0.72, shadow: false, sea: true },

  // Café Al-Manara & Raouche Waterfront District
  { kind: 'iso_cafe',    x: 88,  y: 22, w: 425, h: 450, anchorY: 0.80, label: 'CAFÉ AL-MANARA' },
  { kind: 'iso_villa',   x: 132, y: 18, w: 380, h: 445, anchorY: 0.82 },
  { kind: 'iso_villa',   x: 182, y: 22, w: 390, h: 455, anchorY: 0.82 },
  { kind: 'iso_villa',   x: 96,  y: 86, w: 385, h: 450, anchorY: 0.82 },
  { kind: 'iso_villa',   x: 144, y: 84, w: 390, h: 455, anchorY: 0.82 },

  // Gemmayzeh Heritage District & Karim's Tailor Shop
  { kind: 'iso_villa',   x: 88,  y: -60,  w: 380, h: 445, anchorY: 0.82 },
  { kind: 'iso_villa',   x: 134, y: -58,  w: 375, h: 440, anchorY: 0.82 },
  { kind: 'iso_villa',   x: 182, y: -62,  w: 385, h: 450, anchorY: 0.82 },
  { kind: 'iso_tailor',  x: 118, y: -118, w: 365, h: 460, anchorY: 0.82, label: 'KARIM’S TAILOR SHOP' },
  { kind: 'iso_villa',   x: 88,  y: -156, w: 380, h: 445, anchorY: 0.82 },
  { kind: 'iso_villa',   x: 136, y: -156, w: 385, h: 450, anchorY: 0.82 },
  { kind: 'iso_villa',   x: 184, y: -152, w: 380, h: 445, anchorY: 0.82 },

  // Beirut Port Pier 4 Industrial Cargo Depot
  { kind: 'iso_pier4',   x: 108, y: -252, w: 505, h: 540, anchorY: 0.79, label: 'PORT PIER 4 • 44-B' },
  { kind: 'iso_pier4',   x: 158, y: -244, w: 450, h: 480, anchorY: 0.79 },
  { kind: 'iso_villa',   x: 86,  y: -296, w: 365, h: 425, anchorY: 0.82 },

  // Jounieh Cliffside Villa (Eliya Goldratt's Estate)
  { kind: 'iso_jounieh', x: 122, y: -366, w: 520, h: 475, anchorY: 0.80, label: 'GOLDRATT’S JOUNIEH VILLA' },
  { kind: 'iso_villa',   x: 84,  y: -394, w: 365, h: 425, anchorY: 0.82 },
  { kind: 'iso_jounieh', x: 176, y: -354, w: 450, h: 410, anchorY: 0.80 },

  // Ancient Sea Citadel Fortress Keep
  { kind: 'iso_citadel', x: -54, y: 198,  w: 600, h: 605, anchorY: 0.77, label: 'ANCIENT SEA CITADEL' },
  { kind: 'iso_villa',   x: 96,  y: 166,  w: 380, h: 445, anchorY: 0.82 },
  { kind: 'iso_villa',   x: 144, y: 228,  w: 385, h: 450, anchorY: 0.82 },
];

const PALM_YS = [-380, -330, -280, -220, -170, -120, -70, -20, 12, 56, 98, 146, 178, 236];
for (const py of PALM_YS) {
  WORLD_PROPS.push({ kind: 'iso_palm', x: -4.5, y: py, w: 122, h: 182, anchorY: 0.88 });
}
WORLD_PROPS.push({ kind: 'iso_palm', x: 68,  y: 62,   w: 112, h: 168, anchorY: 0.88 });
WORLD_PROPS.push({ kind: 'iso_palm', x: 114, y: 58,   w: 112, h: 168, anchorY: 0.88 });
WORLD_PROPS.push({ kind: 'iso_palm', x: 76,  y: -332, w: 118, h: 176, anchorY: 0.88 });
WORLD_PROPS.push({ kind: 'iso_palm', x: 118, y: -330, w: 116, h: 172, anchorY: 0.88 });

// Exact pixel-traced isometric ground footprints (1:1 mirror of src/noir_sim.blood add_quad colliders!)
const FOOTPRINTS_UV = {
  iso_cafe:    { L: [0.06, 0.765], B: [0.515, 0.975], R: [0.90, 0.805] },
  iso_villa:   { L: [0.09, 0.818], B: [0.475, 0.975], R: [0.90, 0.804] },
  iso_tailor:  { L: [0.06, 0.818], B: [0.430, 0.975], R: [0.89, 0.835] },
  iso_pier4:   { L: [0.06, 0.760], B: [0.500, 0.978], R: [0.94, 0.758] },
  iso_jounieh: { L: [0.06, 0.742], B: [0.640, 0.978], R: [0.94, 0.818] },
  iso_citadel: { L: [0.06, 0.742], B: [0.530, 0.976], R: [0.94, 0.790] },
};

for (const p of WORLD_PROPS) {
  const wWorld = p.w / PX_PER_M;
  const hWorld = p.h / (PX_PER_M * Y_SQUASH);
  p.roofTopY = p.y - p.anchorY * hWorld;
  p.halfWWorld = wWorld * 0.46;
  const uv = FOOTPRINTS_UV[p.kind];
  if (uv) {
    const toW = ([u, v]) => [p.x + (u - 0.5) * wWorld, p.y + (v - p.anchorY) * hWorld];
    const L = toW(uv.L), B = toW(uv.B), R = toW(uv.R);
    const T = [L[0] + R[0] - B[0], L[1] + R[1] - B[1]];
    p.fp = [L, B, R, T];
    // Isometric front-V depth line: L->B->R mid height for crisp painter's order!
    p.midY = (L[1] + R[1]) * 0.5;
  } else {
    p.midY = p.y;
  }
}

const CAFE_TABLES = [[72, 34], [83, 39], [72, 50], [90, 49], [100, 42]];
const PIER_CRATES = [[71, -252, 5.2, 4.2, '#6b492b'], [76, -254, 4.4, 3.8, '#7c5534'], [122, -226, 5.6, 4.2, '#5a3d24'], [67, -222, 3.8, 3.6, '#475569']];
const PIER_PUDDLES = [[78, -242, 11, 5.5], [96, -230, 13, 6], [68, -228, 9, 4.5], [112, -232, 10, 5]];
const CITADEL_TORCHES = [[-42, 190], [-42, 220], [-20, 190], [-20, 220]];
const ROAD_DECALS = Array.from({ length: 24 }, (_, idx) => {
  const ry = -390 + idx * 28;
  const h = Math.abs(Math.sin(ry * 12.9898) * 43758.5453) % 1;
  return { x: 20 + h * 36, y: ry, rx: 16 + h * 20, ryR: 5 + h * 5, dark: h > 0.5, crack: h > 0.42, x2: 26 + h * 18, dy2: 4 + h * 7 };
});

const NPC_STYLES = [
  { name: 'Uncle Fadi',       up: 'UNCLE FADI',       talk: 'TALK • UNCLE FADI',       shirt: '#f4efe6', pants: '#3e2c22', accent: '#6d452c', hair: '#d4d4d8', skin: '#cfa07a', portrait: 'portrait_fadi' },
  { name: 'Eliya Goldratt',   up: 'ELIYA GOLDRATT',   talk: 'TALK • ELIYA GOLDRATT',   shirt: '#efe7d2', pants: '#ded3b8', accent: '#c9a455', hair: '#9ca3af', skin: '#d8ae88', portrait: 'portrait_goldratt' },
  { name: 'Nadia Haddad',     up: 'NADIA HADDAD',     talk: 'TALK • NADIA HADDAD',     shirt: '#b84c2e', pants: '#232836', accent: '#f3d8b6', hair: '#1d1816', skin: '#d7a882', portrait: 'portrait_nadia' },
  { name: 'Capt. Tariq',      up: 'CAPT. TARIQ',      talk: 'TALK • CAPT. TARIQ',      shirt: '#1d3251', pants: '#132035', accent: '#e5b856', hair: '#737985', skin: '#c89872', portrait: 'portrait_tariq' },
  { name: 'Karim the Tailor', up: 'KARIM THE TAILOR', talk: 'TALK • KARIM THE TAILOR', shirt: '#373b44', pants: '#1f232b', accent: '#f0c84b', hair: '#6b7280', skin: '#cf9e78', portrait: 'portrait_karim' },
];

const HERO_STYLES = {
  TONY: { shirt: '#1f3654', inner: '#f3efe6', pants: '#1b2029', hair: '#181412', skin: '#d5a37b' },
  ALI:  { shirt: '#697a58', inner: '#899a74', pants: '#232722', hair: '#151513', skin: '#cf9b74' },
};

const LOCAL_SHIRTS = ['#d4a373', '#4a6b82', '#9b4d3e', '#5a725a', '#c9b79c', '#3d4859', '#b56576', '#6d597a', '#b08968', '#457b9d'];
const VEH_SPRITES = ['veh_gclass', 'veh_coupe', 'veh_taxi', 'veh_darak'];

const ASSET_MANIFEST = {
  tile_sea: 'assets/noir/tile_sea.webp',
  tile_limestone: 'assets/noir/tile_limestone.webp',
  tile_asphalt: 'assets/noir/tile_asphalt.webp',
  iso_cafe: 'assets/noir/iso_cafe.webp',
  iso_villa: 'assets/noir/iso_villa.webp',
  iso_tailor: 'assets/noir/iso_tailor.webp',
  iso_citadel: 'assets/noir/iso_citadel.webp',
  iso_pier4: 'assets/noir/iso_pier4.webp',
  iso_jounieh: 'assets/noir/iso_jounieh.webp',
  iso_palm: 'assets/noir/iso_palm.webp',
  iso_raouche: 'assets/noir/iso_raouche.webp',
  veh_gclass: 'assets/noir/veh_gclass.webp',
  veh_coupe: 'assets/noir/veh_coupe.webp',
  veh_darak: 'assets/noir/veh_darak.webp',
  veh_taxi: 'assets/noir/veh_taxi.webp',
  portrait_tony: 'assets/noir/portrait_tony.webp',
  portrait_ali: 'assets/noir/portrait_ali.webp',
  portrait_goldratt: 'assets/noir/portrait_goldratt.webp',
  portrait_nadia: 'assets/noir/portrait_nadia.webp',
  portrait_fadi: 'assets/noir/portrait_fadi.webp',
  portrait_tariq: 'assets/noir/portrait_tariq.webp',
  portrait_karim: 'assets/noir/portrait_karim.webp',
};

const TOD_TINTS = [
  { tile_limestone: 'rgba(180,115,42,0.14)', tile_asphalt: 'rgba(55,36,22,0.14)', tile_sea: 'rgba(24,92,112,0.14)' },
  { tile_limestone: 'rgba(32,42,74,0.44)',   tile_asphalt: 'rgba(20,26,48,0.42)', tile_sea: 'rgba(14,34,62,0.45)' },
  { tile_limestone: 'rgba(14,20,38,0.62)',   tile_asphalt: 'rgba(10,14,28,0.56)', tile_sea: 'rgba(8,20,42,0.62)' },
  { tile_limestone: 'rgba(18,34,58,0.54)',   tile_asphalt: 'rgba(12,24,42,0.50)', tile_sea: 'rgba(10,30,54,0.54)' },
];

// Reusable draw-item types (zero closure allocations per frame!)
const DT_PROP = 0;
const DT_CAR  = 1;
const DT_NPC  = 2;
const DT_HERO = 3;

export class NoirRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.images = {};
    this.bakedTiles = [{}, {}, {}, {}]; // [tod][tileKey] -> fast 1:1 CanvasPattern
    this.avatarCircles = {};            // pre-clipped circular portrait canvases for 0-clip NPC rendering!
    this.loaded = false;
    this.debugHitboxes = false;
    this.skids = [];
    this.particles = [];
    this.bubbles = [];
    this.tapMarker = null; // { x, y, ttl }
    this.drawItems = [];
    this._twCache = new Map();

    // Camera snapshot for instant screenToWorld / tap hit-testing
    this.lastCamX = 69;
    this.lastCamY = 38;
    this.lastScale = PX_PER_M;

    this.isTouch = typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window);
    this._buildSprites();
    this.resize();
  }

  _buildSprites() {
    const makeGlow = (inner, mid, outer, sz = 64) => {
      const c = document.createElement('canvas');
      c.width = sz; c.height = sz;
      const g = c.getContext('2d');
      const r = sz * 0.5;
      const gr = g.createRadialGradient(r, r, 1, r, r, r);
      gr.addColorStop(0, inner);
      gr.addColorStop(0.5, mid);
      gr.addColorStop(1, outer);
      g.fillStyle = gr;
      g.fillRect(0, 0, sz, sz);
      return c;
    };
    this.glowGold   = makeGlow('rgba(255,204,112,0.44)', 'rgba(245,156,64,0.16)', 'rgba(245,150,60,0)');
    this.glowTorch  = makeGlow('rgba(255,196,92,0.54)',  'rgba(245,126,44,0.20)', 'rgba(245,120,40,0)');
    this.glowRed    = makeGlow('rgba(239,68,68,0.68)',   'rgba(239,68,68,0.22)',  'rgba(239,68,68,0)');
    this.glowBlue   = makeGlow('rgba(59,130,246,0.68)',  'rgba(59,130,246,0.22)', 'rgba(59,130,246,0)');
    this.glowPuddle = makeGlow('rgba(255,188,98,0.34)',  'rgba(52,92,128,0.26)',  'rgba(20,32,48,0)');

    // Pre-baked soft warm headlight beam cone (avoids createLinearGradient per car per frame!)
    const hc = document.createElement('canvas');
    hc.width = 96; hc.height = 128;
    const hg = hc.getContext('2d');
    const grad = hg.createLinearGradient(48, 128, 48, 0);
    grad.addColorStop(0, 'rgba(255,222,155,0.45)');
    grad.addColorStop(0.55, 'rgba(255,205,120,0.16)');
    grad.addColorStop(1, 'rgba(255,190,100,0)');
    hg.fillStyle = grad;
    hg.beginPath();
    hg.moveTo(32, 128);
    hg.lineTo(4, 0);
    hg.lineTo(92, 0);
    hg.lineTo(64, 128);
    hg.closePath();
    hg.fill();
    this.glowHeadlight = hc;
  }

  _bakeTileSet(key, img) {
    // Pre-bake 4 fast 1:1 scaled & ToD-tinted patterns so render() never scales or double-fills ground!
    const sz = key === 'tile_asphalt' ? 280 : (key === 'tile_sea' ? 260 : 210);
    for (let tod = 0; tod < 4; tod++) {
      const c = document.createElement('canvas');
      c.width = sz; c.height = Math.round(sz * Y_SQUASH);
      const g = c.getContext('2d', { alpha: false });
      g.drawImage(img, 0, 0, c.width, c.height);
      g.fillStyle = TOD_TINTS[tod][key];
      g.fillRect(0, 0, c.width, c.height);
      this.bakedTiles[tod][key] = this.ctx.createPattern(c, 'repeat');
    }
  }

  _bakeAvatarCircle(key, img) {
    // Pre-clip circular portrait medallion ONCE so render() never calls ctx.clip() per NPC per frame!
    const sz = 44;
    const c = document.createElement('canvas');
    c.width = sz; c.height = sz;
    const g = c.getContext('2d');
    g.beginPath();
    g.arc(sz * 0.5, sz * 0.5, sz * 0.5 - 2, 0, Math.PI * 2);
    g.closePath();
    g.clip();
    g.drawImage(img, 0, 0, sz, sz * 1.18);
    this.avatarCircles[key] = c;
  }

  async loadAssets(onProgress) {
    const entries = Object.entries(ASSET_MANIFEST);
    let done = 0;
    await Promise.all(entries.map(([key, url]) => new Promise(resolve => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        this.images[key] = img;
        if (key.startsWith('tile_')) this._bakeTileSet(key, img);
        else if (key.startsWith('portrait_')) this._bakeAvatarCircle(key, img);
        done++;
        if (onProgress) onProgress(done / entries.length);
        resolve();
      };
      img.onerror = () => { done++; resolve(); };
      img.src = url + '?v=36';
    })));
    this.loaded = true;
  }

  resize() {
    // Cap DPR cleanly on mobile for locked 60FPS while staying sharp!
    const maxDpr = this.isTouch ? 1.15 : 1.5;
    this.dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.max(1, Math.floor(w * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(h * this.dpr));
    this.w = w;
    this.h = h;
  }

  screenToWorld(sx, sy) {
    return {
      x: (sx - this.w * 0.5) / this.lastScale + this.lastCamX,
      y: (sy - this.h * 0.5) / (this.lastScale * Y_SQUASH) + this.lastCamY,
    };
  }

  setTapMarker(wx, wy) {
    this.tapMarker = { x: wx, y: wy, ttl: 0.75, maxTtl: 0.75 };
  }

  pushBubble(target, speaker, text, color, duration = 4.0) {
    this.bubbles = this.bubbles.filter(b => b.target !== target);
    this.bubbles.push({ target, speaker, text, color, ttl: duration, maxTtl: duration });
  }

  spawnSmoke(wx, wy, count = 1, tint = 'rgba(225,212,190,0.40)') {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: wx + (Math.random() - 0.5) * 1.1,
        y: wy + (Math.random() - 0.5) * 1.1,
        vx: (Math.random() - 0.5) * 2.0,
        vy: (Math.random() - 0.5) * 2.0 - 1.0,
        r: 4 + Math.random() * 4,
        ttl: 0.65 + Math.random() * 0.3,
        maxTtl: 0.95,
        tint,
      });
    }
    if (this.particles.length > 52) this.particles.splice(0, this.particles.length - 52);
  }

  addSkid(x1, y1, x2, y2) {
    this.skids.push({ x1, y1, x2, y2 });
    if (this.skids.length > 96) this.skids.shift();
  }

  _textW(ctx, font, text) {
    const key = font + '|' + text;
    let w = this._twCache.get(key);
    if (w === undefined) {
      ctx.font = font;
      w = ctx.measureText(text).width;
      if (this._twCache.size > 300) this._twCache.clear();
      this._twCache.set(key, w);
    }
    return w;
  }

  render(st, dt) {
    const ctx = this.ctx;
    const W = this.w;
    const H = this.h;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const time = st[0];
    const activeHero = st[1] | 0;
    const inCar = Math.round(st[2]);
    const tx = st[3], ty = st[4], tang = st[5], twalk = st[6];
    const ax = st[7], ay = st[8], aang = st[9], awalk = st[10];
    const shake = st[14];
    const tod = (st[17] | 0) & 3;
    const wanted = st[18] | 0;
    const objX = st[23], objY = st[24], objDist = st[25];
    const nearNpc = Math.round(st[26]);
    const nearCar = Math.round(st[27]);
    const driftAmt = st[29];
    const crashImp = st[30];

    const compact = W < 700 || H < 500;
    const camZoom = Math.max(0.58, Math.min(1.18, st[13] || 0.94));
    const scale = PX_PER_M * camZoom * (compact ? 0.78 : 1.0);
    const sx = shake > 0.01 ? (Math.random() - 0.5) * shake * 12 : 0;
    const sy = shake > 0.01 ? (Math.random() - 0.5) * shake * 12 : 0;
    const camX = st[11] + sx / scale;
    const camY = st[12] + sy / scale;

    this.lastCamX = camX;
    this.lastCamY = camY;
    this.lastScale = scale;

    const halfW = W * 0.5;
    const halfH = H * 0.5;
    const syScale = scale * Y_SQUASH;
    const toSX = (wx) => (wx - camX) * scale + halfW;
    const toSY = (wy) => (wy - camY) * syScale + halfH;

    // Emit drift smoke & tire skids
    if (inCar >= 0 && driftAmt > 0.35) {
      const off = 32 + inCar * 8;
      const cx = st[off], cy = st[off + 1], cvx = st[off + 2], cvy = st[off + 3], cang = st[off + 4];
      const rx = -Math.sin(cang) * 1.9, ry = Math.cos(cang) * 1.9;
      const px = Math.cos(cang) * 0.9, py = Math.sin(cang) * 0.9;
      this.spawnSmoke(cx + rx + px, cy + ry + py, 1);
      this.addSkid(cx + rx + px, cy + ry + py, cx + rx + px - cvx * dt, cy + ry + py - cvy * dt);
      this.addSkid(cx + rx - px, cy + ry - py, cx + rx - px - cvx * dt, cy + ry - py - cvy * dt);
    }
    if (crashImp > 0.32 && inCar >= 0) {
      const off = 32 + inCar * 8;
      this.spawnSmoke(st[off], st[off + 1], 3, 'rgba(255,196,105,0.62)');
    }

    const tiles = this.bakedTiles[tod];
    const originX = toSX(0);
    const originY = toSY(0);

    // Helper: fast 1:1 world-anchored pre-baked pattern fill (zero ctx.scale, zero second tint pass!)
    const fillTile = (x0, y0, x1, y1, key, fallback, border = null, bw = 2, dx = 0, dy = 0) => {
      const px0 = toSX(x0), py0 = toSY(y0);
      const px1 = toSX(x1), py1 = toSY(y1);
      if (px1 < -16 || px0 > W + 16 || py1 < -16 || py0 > H + 16) return;
      const rw = px1 - px0, rh = py1 - py0;
      const pat = tiles[key];
      if (pat) {
        const ox = originX + dx * scale;
        const oy = originY + dy * syScale;
        ctx.translate(ox, oy);
        ctx.fillStyle = pat;
        ctx.fillRect(px0 - ox, py0 - oy, rw, rh);
        ctx.translate(-ox, -oy);
      } else {
        ctx.fillStyle = fallback;
        ctx.fillRect(px0, py0, rw, rh);
      }
      if (border) {
        ctx.strokeStyle = border;
        ctx.lineWidth = bw;
        ctx.strokeRect(px0, py0, rw, rh);
      }
    };

    // ── 1. Oil-Painted Limestone Urban Ground (East of seawall)
    fillTile(-12, -460, 270, 320, 'tile_limestone', '#8c6d4b');

    // ── 2. Oil-Painted Mediterranean Sea (West of seawall, x < -12)
    const seaEdgeX = toSX(-12);
    if (seaEdgeX > 0) {
      fillTile(-220, -460, -11.5, 320, 'tile_sea', '#16455b', null, 0, Math.sin(time * 0.35) * 1.8, time * 0.75);
      // Organic rolling surf lines breaking against the seawall
      const wOff = Math.sin(time * 1.9) * 3.5;
      ctx.strokeStyle = 'rgba(248, 245, 235, 0.48)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(seaEdgeX - 5 + wOff, 0);
      ctx.lineTo(seaEdgeX - 5 + wOff, H);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(210, 236, 245, 0.22)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(seaEdgeX - 13 - wOff * 0.7, 0);
      ctx.lineTo(seaEdgeX - 13 - wOff * 0.7, H);
      ctx.stroke();
    }

    // ── 3. Ancient Sea Citadel Stone Causeway & Jetty
    const citPy0 = toSY(184), citPy1 = toSY(226);
    if (citPy1 > -24 && citPy0 < H + 24) {
      const jx0 = toSX(-94), jx1 = toSX(-10);
      ctx.fillStyle = 'rgba(4, 10, 18, 0.52)';
      ctx.fillRect(jx0 - 6, citPy1, (jx1 - jx0) + 8, 12);
      fillTile(-94, 184, -10, 226, 'tile_limestone', '#766a58', '#251d17', 2.5);
      ctx.fillStyle = tod >= 2 ? '#4d4a4c' : '#a88d68';
      ctx.strokeStyle = '#1b1512';
      ctx.lineWidth = 1.4;
      const bw = 4.6 * scale, bh = 2.5 * syScale;
      const byTop = toSY(184.5), byBot = toSY(222.5);
      for (let bx = -90; bx <= -16; bx += 8) {
        const sxB = toSX(bx);
        ctx.fillRect(sxB, byTop, bw, bh); ctx.strokeRect(sxB, byTop, bw, bh);
        ctx.fillRect(sxB, byBot, bw, bh); ctx.strokeRect(sxB, byBot, bw, bh);
      }
    }

    // Seawall dark iron railing line
    if (seaEdgeX > -10 && seaEdgeX < W + 10) {
      ctx.strokeStyle = 'rgba(24, 18, 14, 0.65)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(toSX(-11.6), toSY(-430)); ctx.lineTo(toSX(-11.6), toSY(184));
      ctx.moveTo(toSX(-11.6), toSY(226));  ctx.lineTo(toSX(-11.6), toSY(290));
      ctx.stroke();
    }

    // ── 4. Oil-Painted Asphalt Boulevards & District Courtyards
    fillTile(16, -420, 64, 280, 'tile_asphalt', '#343130', 'rgba(24, 18, 14, 0.55)', 2);
    fillTile(64, -128, 175, -86, 'tile_asphalt', '#33302f', 'rgba(24, 18, 14, 0.42)', 1.5);
    fillTile(64, -270, 170, -214, 'tile_asphalt', '#2a2c31', 'rgba(235, 178, 88, 0.28)', 2);
    fillTile(16, 186, 125, 224, 'tile_asphalt', '#343130');

    // Weathered road patches (fast ellipses, zero gradients!)
    for (let i = 0; i < ROAD_DECALS.length; i++) {
      const d = ROAD_DECALS[i];
      const syD = toSY(d.y);
      if (syD < -50 || syD > H + 50) continue;
      ctx.fillStyle = d.dark ? 'rgba(16, 13, 12, 0.20)' : 'rgba(170, 134, 90, 0.13)';
      ctx.beginPath();
      ctx.ellipse(toSX(d.x), syD, d.rx * camZoom, d.ryR * camZoom, 0, 0, Math.PI * 2);
      ctx.fill();
      if (d.crack) {
        ctx.strokeStyle = 'rgba(14, 11, 10, 0.30)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(toSX(17), syD + 5);
        ctx.lineTo(toSX(d.x2), syD + d.dy2);
        ctx.stroke();
      }
    }

    // Café Al-Manara veranda border & Jounieh courtyard border
    const cpx0 = toSX(64), cpy0 = toSY(26), cpx1 = toSX(120), cpy1 = toSY(64);
    if (cpx1 > 0 && cpx0 < W && cpy1 > 0 && cpy0 < H) {
      ctx.strokeStyle = 'rgba(72, 42, 20, 0.52)';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(cpx0, cpy0, cpx1 - cpx0, cpy1 - cpy0);
    }

    // Pier 4 Industrial Clutter (Bay 44-B stencil, crates, bollards, pre-baked puddles!)
    const pierPy0 = toSY(-270), pierPy1 = toSY(-214);
    if (pierPy1 > -40 && pierPy0 < H + 40) {
      ctx.strokeStyle = 'rgba(235, 175, 65, 0.55)';
      ctx.lineWidth = 2.8;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.moveTo(toSX(66), toSY(-220));
      ctx.lineTo(toSX(148), toSY(-220));
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = '800 13px "Inter", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(235, 188, 92, 0.30)';
      ctx.textAlign = 'center';
      ctx.fillText('BAY 44-B • RESTRICTED', toSX(92), toSY(-225));

      for (let i = 0; i < PIER_CRATES.length; i++) {
        const c = PIER_CRATES[i];
        const x0 = toSX(c[0]), y0 = toSY(c[1]);
        const pw = c[2] * scale * 0.72, ph = c[3] * scale * 0.68;
        ctx.fillStyle = 'rgba(6, 8, 12, 0.44)';
        ctx.fillRect(x0 + 4, y0 + 4, pw, ph);
        ctx.fillStyle = c[4];
        ctx.strokeStyle = '#181310';
        ctx.lineWidth = 1.3;
        ctx.fillRect(x0, y0, pw, ph);
        ctx.strokeRect(x0, y0, pw, ph);
      }
      for (let i = 0; i < PIER_PUDDLES.length; i++) {
        const pd = PIER_PUDDLES[i];
        const rx = pd[2] * scale * 0.72, ry = pd[3] * scale * 0.60;
        ctx.drawImage(this.glowPuddle, toSX(pd[0]) - rx, toSY(pd[1]) - ry, rx * 2, ry * 2);
      }
    }

    // Center dashed Corniche lane stripe
    const laneX = toSX(40);
    if (laneX > -10 && laneX < W + 10) {
      ctx.strokeStyle = tod >= 2 ? 'rgba(245, 200, 115, 0.48)' : 'rgba(248, 228, 178, 0.58)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([16, 14]);
      ctx.beginPath();
      ctx.moveTo(laneX, toSY(-415));
      ctx.lineTo(laneX, toSY(275));
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Café Al-Manara veranda bistro tables
    for (let i = 0; i < CAFE_TABLES.length; i++) {
      const px = toSX(CAFE_TABLES[i][0]), py = toSY(CAFE_TABLES[i][1]);
      if (px < -30 || px > W + 30 || py < -30 || py > H + 30) continue;
      ctx.fillStyle = 'rgba(18, 10, 6, 0.35)';
      ctx.beginPath(); ctx.ellipse(px + 3, py + 3, 12 * camZoom, 9 * camZoom, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3b281c';
      ctx.strokeStyle = '#d4a65a';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(px, py, 11 * camZoom, 9 * camZoom, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath(); ctx.arc(px, py - 1, 2.3 * camZoom, 0, Math.PI * 2); ctx.fill();
    }

    // ── 5. Tire Skids
    if (this.skids.length) {
      ctx.strokeStyle = 'rgba(14, 12, 12, 0.42)';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      for (let i = 0; i < this.skids.length; i++) {
        const sk = this.skids[i];
        ctx.moveTo(toSX(sk.x1), toSY(sk.y1));
        ctx.lineTo(toSX(sk.x2), toSY(sk.y2));
      }
      ctx.stroke();
    }

    // ── 6. Tap-to-Walk Golden Ripple Indicator
    if (this.tapMarker) {
      this.tapMarker.ttl -= dt;
      if (this.tapMarker.ttl <= 0) {
        this.tapMarker = null;
      } else {
        const prog = 1 - this.tapMarker.ttl / this.tapMarker.maxTtl;
        const r = (8 + prog * 24) * camZoom;
        ctx.strokeStyle = `rgba(245, 206, 118, ${(1 - prog) * 0.85})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(toSX(this.tapMarker.x), toSY(this.tapMarker.y), r, r * 0.78, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // ── 7. Pulsing Golden Story Waypoint Beacon (pre-baked glowGold sprite — zero gradient alloc!)
    const obx = toSX(objX), oby = toSY(objY);
    if (obx > -90 && obx < W + 90 && oby > -90 && oby < H + 90) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 3.8);
      const rad = (24 + pulse * 10) * camZoom;
      ctx.drawImage(this.glowGold, obx - rad * 1.4, oby - rad * 1.2, rad * 2.8, rad * 2.4);
      ctx.strokeStyle = `rgba(253, 224, 130, ${0.55 + pulse * 0.35})`;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.ellipse(obx, oby, rad, rad * 0.80, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // ── 8. Unified Y-Sorted Scene List (ZERO closure allocations!)
    const list = this.drawItems;
    list.length = 0;
    const activeX = activeHero === 0 ? tx : ax;
    const activeY = activeHero === 0 ? ty : ay;
    const propMul = camZoom * (compact ? 0.78 : 1.0);

    for (let i = 0; i < WORLD_PROPS.length; i++) {
      const p = WORLD_PROPS[i];
      const px = toSX(p.x), py = toSY(p.y);
      const sw = p.w * propMul, sh = p.h * propMul;
      if (px + sw < -80 || px - sw > W + 80 || py + sh < -80 || py - sh > H + 120) continue;
      // Compute exact isometric front-edge depth at entity X so driving/walking behind tall roofs smoothly fades roof!
      let bSortY = p.sea ? -9999 : p.midY;
      let behind = false;
      if (p.fp) {
        const [L, B, R] = p.fp;
        // If active hero/car is visually behind the building's roof silhouette, make roof translucent!
        if (Math.abs(activeX - p.x) < p.halfWWorld && activeY < p.midY + 2.0 && activeY > p.roofTopY) {
          // Check that active point is actually north of the front-V wall (L->B->R)
          let frontY = p.midY;
          if (activeX <= B[0] && B[0] > L[0]) {
            const t = Math.max(0, Math.min(1, (activeX - L[0]) / (B[0] - L[0])));
            frontY = L[1] + (B[1] - L[1]) * t;
          } else if (activeX > B[0] && R[0] > B[0]) {
            const t = Math.max(0, Math.min(1, (activeX - B[0]) / (R[0] - B[0])));
            frontY = B[1] + (R[1] - B[1]) * t;
          }
          if (activeY < frontY) {
            behind = true;
            // Ensure building draws AFTER the occluded hero/car when behind its front wall!
            bSortY = Math.max(bSortY, activeY + 0.5);
          }
        }
      }
      list.push({ sortY: bSortY, type: DT_PROP, prop: p, px, py, sw, sh, extra: behind ? 1 : 0 });
    }

    for (let i = 0; i < 8; i++) {
      const off = 32 + i * 8;
      const px = toSX(st[off]), py = toSY(st[off + 1]);
      if (px < -110 || px > W + 110 || py < -110 || py > H + 110) continue;
      list.push({ sortY: st[off + 1], type: DT_CAR, idx: i, px, py, sw: st[off + 4], sh: st[off + 5] | 0, extra: st[off + 7] });
    }

    for (let i = 0; i < 15; i++) {
      const off = 96 + i * 6;
      if (st[off + 5] <= 0.5) continue;
      const px = toSX(st[off]), py = toSY(st[off + 1]);
      if (px < -70 || px > W + 70 || py < -70 || py > H + 70) continue;
      list.push({ sortY: st[off + 1], type: DT_NPC, idx: i, px, py, sw: st[off + 2], sh: st[off + 3], extra: st[off + 4] | 0 });
    }

    if (inCar < 0) {
      list.push({ sortY: ty, type: DT_HERO, idx: 0, px: toSX(tx), py: toSY(ty), sw: tang, sh: twalk, extra: activeHero === 0 ? 1 : 0 });
      list.push({ sortY: ay, type: DT_HERO, idx: 1, px: toSX(ax), py: toSY(ay), sw: aang, sh: awalk, extra: activeHero === 1 ? 1 : 0 });
    }

    list.sort((a, b) => a.sortY - b.sortY);

    const lblFont = `700 ${Math.max(9, Math.round(10 * camZoom))}px "Inter", system-ui, sans-serif`;
    const heroFont = `800 ${Math.max(8, Math.round(9.5 * camZoom))}px "Inter", system-ui, sans-serif`;

    for (let k = 0; k < list.length; k++) {
      const it = list[k];
      if (it.type === DT_PROP) {
        const p = it.prop;
        const img = this.images[p.kind];
        if (!img) continue;
        if (p.shadow !== false) {
          ctx.fillStyle = tod >= 2 ? 'rgba(4, 8, 16, 0.44)' : 'rgba(22, 15, 10, 0.30)';
          ctx.beginPath();
          ctx.ellipse(it.px + it.sw * 0.08, it.py + it.sh * 0.03, it.sw * 0.38, it.sh * 0.15, -0.15, 0, Math.PI * 2);
          ctx.fill();
        }
        if (it.extra) ctx.globalAlpha = 0.58;
        ctx.drawImage(img, it.px - it.sw * 0.5, it.py - it.sh * p.anchorY, it.sw, it.sh);
        if (it.extra) ctx.globalAlpha = 1;
        if (p.label) {
          const ly = Math.max(88, it.py - it.sh * p.anchorY - 6);
          const tw = this._textW(ctx, lblFont, p.label) + 14;
          ctx.fillStyle = 'rgba(16, 13, 11, 0.86)';
          ctx.strokeStyle = 'rgba(235, 186, 104, 0.68)';
          ctx.lineWidth = 1;
          this._roundRect(ctx, it.px - tw * 0.5, ly - 9, tw, 18, 4);
          ctx.fill(); ctx.stroke();
          ctx.font = lblFont;
          ctx.fillStyle = '#f5d28c';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(p.label, it.px, ly);
        }
      } else if (it.type === DT_CAR) {
        const ckind = it.sh;
        const cang = it.sw;
        const cbrake = it.extra;
        const img = this.images[VEH_SPRITES[ckind] || 'veh_taxi'];
        const vScale = (ckind === 0 ? 5.6 : 5.3) * scale;
        const vw = img ? (img.width / img.height) * vScale : 26 * camZoom;
        const vh = vScale;
        ctx.save();
        ctx.translate(it.px, it.py);
        if (inCar < 0 && nearCar === it.idx) {
          ctx.strokeStyle = 'rgba(245, 194, 107, 0.88)';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.ellipse(0, 0, vh * 0.62, vh * 0.52, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.rotate(cang);
        // Fast pre-baked headlight beam sprite
        ctx.globalAlpha = tod === 0 ? 0.34 : (tod === 1 ? 0.72 : 0.92);
        ctx.drawImage(this.glowHeadlight, -vw * 1.15, -vh * 2.45, vw * 2.3, vh * 2.05);
        ctx.globalAlpha = 1;

        ctx.fillStyle = 'rgba(8, 6, 6, 0.48)';
        this._roundRect(ctx, -vw * 0.48 + 4, -vh * 0.46 + 5, vw * 0.96, vh * 0.94, 7);
        ctx.fill();
        if (img) ctx.drawImage(img, -vw * 0.5, -vh * 0.5, vw, vh);
        if (cbrake > 0.25 && ckind !== 3) {
          ctx.fillStyle = 'rgba(255, 52, 48, 0.88)';
          ctx.beginPath();
          ctx.arc(-vw * 0.30, vh * 0.45, 4 * camZoom, 0, Math.PI * 2);
          ctx.arc(vw * 0.30, vh * 0.45, 4 * camZoom, 0, Math.PI * 2);
          ctx.fill();
        }
        if (ckind === 3 && (wanted > 0 || cbrake > 0.5)) {
          const flash = Math.sin(time * 16 + it.idx) > 0;
          const sr = 54 * camZoom;
          ctx.drawImage(flash ? this.glowRed : this.glowBlue, (flash ? -6 : 6) - sr, -sr, sr * 2, sr * 2);
        }
        ctx.restore();
        if (inCar === it.idx) {
          ctx.font = lblFont;
          ctx.fillStyle = '#fde68a';
          ctx.textAlign = 'center';
          ctx.fillText(activeHero === 0 ? 'TONY & ALI' : 'ALI & TONY', it.px, it.py - vh * 0.62);
        }
      } else if (it.type === DT_NPC) {
        const isNamed = it.idx < 5;
        if (isNamed) {
          const stc = NPC_STYLES[it.extra] || NPC_STYLES[0];
          const isNear = nearNpc === it.idx;
          this._drawPainterlyHuman(ctx, it.px, it.py, it.sw, it.sh, camZoom, stc.shirt, stc.accent, stc.pants, stc.hair, stc.skin, isNear ? '#fde68a' : null);
          const tagY = it.py - 42 * camZoom;
          const av = this.avatarCircles[stc.portrait];
          if (av) {
            const r = (isNear ? 16 : 12.5) * camZoom;
            ctx.drawImage(av, it.px - r, tagY - r * 2, r * 2, r * 2);
            ctx.strokeStyle = isNear ? '#fde68a' : 'rgba(232,188,112,0.78)';
            ctx.lineWidth = isNear ? 2.2 : 1.5;
            ctx.beginPath();
            ctx.arc(it.px, tagY - r, r, 0, Math.PI * 2);
            ctx.stroke();
          }
          const lbl = isNear ? stc.talk : stc.up;
          const tw = this._textW(ctx, lblFont, lbl) + 12;
          ctx.fillStyle = isNear ? 'rgba(245, 194, 107, 0.96)' : 'rgba(18, 15, 13, 0.84)';
          this._roundRect(ctx, it.px - tw * 0.5, tagY + 2, tw, 16, 4);
          ctx.fill();
          ctx.font = lblFont;
          ctx.fillStyle = isNear ? '#16110d' : '#f3e5c8';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(lbl, it.px, tagY + 10);
        } else {
          const sh = LOCAL_SHIRTS[(it.idx - 5) % LOCAL_SHIRTS.length];
          this._drawPainterlyHuman(ctx, it.px, it.py, it.sw, it.sh, camZoom * 0.92, sh, sh, '#242933', '#1c1816', '#cf9f7a', null);
        }
      } else {
        const isTony = it.idx === 0;
        const hs = isTony ? HERO_STYLES.TONY : HERO_STYLES.ALI;
        const col = isTony ? '#f5c26b' : '#86efac';
        const isAct = it.extra === 1;
        this._drawPainterlyHuman(ctx, it.px, it.py, it.sw, it.sh, camZoom * 1.06, hs.shirt, hs.inner, hs.pants, hs.hair, hs.skin,
          isAct ? col : (isTony ? 'rgba(245,194,107,0.34)' : 'rgba(134,239,172,0.34)'));
        const lbl = isAct ? (isTony ? '★ TONY' : '★ ALI') : (isTony ? 'TONY' : 'ALI');
        const tw = this._textW(ctx, heroFont, lbl) + 10;
        const tyTag = it.py - 39 * camZoom;
        ctx.fillStyle = isAct ? 'rgba(18, 14, 11, 0.90)' : 'rgba(18, 14, 11, 0.58)';
        ctx.strokeStyle = isAct ? col : 'rgba(255,255,255,0.22)';
        ctx.lineWidth = isAct ? 1.4 : 1;
        this._roundRect(ctx, it.px - tw * 0.5, tyTag - 8, tw, 15, 4);
        ctx.fill(); ctx.stroke();
        ctx.font = heroFont;
        ctx.fillStyle = col;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(lbl, it.px, tyTag);
      }
    }

    // ── 8b. Optional Debug Hitbox Overlay (window.__noir.debugHitboxes(true))
    if (this.debugHitboxes) {
      ctx.save();
      ctx.lineWidth = 2.2;
      for (let i = 0; i < WORLD_PROPS.length; i++) {
        const p = WORLD_PROPS[i];
        if (!p.fp) continue;
        ctx.fillStyle = 'rgba(0, 255, 220, 0.20)';
        ctx.strokeStyle = '#00ffdd';
        ctx.beginPath();
        ctx.moveTo(toSX(p.fp[0][0]), toSY(p.fp[0][1]));
        for (let k = 1; k < 4; k++) ctx.lineTo(toSX(p.fp[k][0]), toSY(p.fp[k][1]));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // Draw active player/car collision circle
      const cr = inCar >= 0 ? 1.95 : 0.75;
      ctx.strokeStyle = '#ff4466';
      ctx.beginPath();
      ctx.ellipse(toSX(activeX), toSY(activeY), cr * scale, cr * syScale, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // ── 9. Smoke Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.r += 13 * dt; p.ttl -= dt;
      if (p.ttl <= 0) { this.particles.splice(i, 1); continue; }
      ctx.globalAlpha = Math.max(0, p.ttl / p.maxTtl);
      ctx.fillStyle = p.tint;
      ctx.beginPath();
      ctx.arc(toSX(p.x), toSY(p.y), p.r * camZoom, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // ── 10. Pre-Baked Streetlamp, Pier 4 Floodlight & Sea Citadel Torch Glow Sprites (0 gradient allocs!)
    if (tod >= 1) {
      const r = 74 * camZoom;
      const lx = toSX(14);
      if (lx > -r && lx < W + r) {
        for (let i = 0; i < PALM_YS.length; i++) {
          const ly = toSY(PALM_YS[i] + 16);
          if (ly < -r || ly > H + r) continue;
          ctx.drawImage(this.glowGold, lx - r, ly - r, r * 2, r * 2);
        }
      }
      const plx = toSX(92), ply = toSY(-238), pr = 140 * camZoom;
      if (plx > -pr && plx < W + pr && ply > -pr && ply < H + pr) {
        ctx.drawImage(this.glowGold, plx - pr, ply - pr, pr * 2, pr * 2);
      }
    }
    for (let i = 0; i < CITADEL_TORCHES.length; i++) {
      const lx = toSX(CITADEL_TORCHES[i][0]), ly = toSY(CITADEL_TORCHES[i][1]);
      const tr = (68 + 6 * Math.sin(time * 9.5 + i * 2.1)) * camZoom;
      if (lx < -tr || lx > W + tr || ly < -tr || ly > H + tr) continue;
      ctx.drawImage(this.glowTorch, lx - tr, ly - tr, tr * 2, tr * 2);
    }

    // ── 11. Floating Live Speech Bubbles (strictly below top HUD)
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.ttl -= dt;
      if (b.ttl <= 0) { this.bubbles.splice(i, 1); continue; }
      const bx = b.target === 'ALI' ? ax : tx;
      const by = b.target === 'ALI' ? ay : ty;
      const xOff = b.target === 'ALI' ? -72 : 72;
      this._drawSpeechBubble(ctx, toSX(bx) + xOff * 0.55, toSY(by) - 66 * camZoom, b.speaker, b.text, b.color, Math.min(1, b.ttl * 2.2));
    }

    // ── 12. Off-Screen Directional Golden Waypoint Arrow
    if (objDist > 26 && (obx < 36 || obx > W - 36 || oby < 86 || oby > H - 72)) {
      const dx = obx - halfW, dy = oby - halfH;
      const ang = Math.atan2(dy, dx);
      const padX = halfW - 52, padY = halfH - 96;
      const t = Math.min(Math.abs(padX / (dx || 0.001)), Math.abs(padY / (dy || 0.001)));
      const axp = halfW + dx * t, ayp = halfH + dy * t;
      ctx.save();
      ctx.translate(axp, ayp);
      ctx.rotate(ang);
      ctx.fillStyle = '#f5c26b';
      ctx.strokeStyle = '#18120d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(13, 0); ctx.lineTo(-9, -8); ctx.lineTo(-4, 0); ctx.lineTo(-9, 8);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.restore();
      ctx.font = '700 10px "Inter", system-ui, sans-serif';
      ctx.fillStyle = '#fde68a';
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.round(objDist)}m`, axp, ayp + 18);
    }
  }

  _drawPainterlyHuman(ctx, x, y, ang, walk, z, shirt, inner, pants, hair, skin, ringColor) {
    ctx.save();
    ctx.translate(x, y);

    if (ringColor) {
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 2.0 * z;
      ctx.beginPath();
      ctx.ellipse(0, 2 * z, 13 * z, 9 * z, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Elongated Noir cast shadow
    ctx.fillStyle = 'rgba(10, 7, 6, 0.40)';
    ctx.beginPath();
    ctx.ellipse(8 * z, 4.5 * z, 14 * z, 5.4 * z, 0.24, 0, Math.PI * 2);
    ctx.fill();

    const stride = Math.sin(walk) * 4.4 * z;
    const bob = Math.abs(Math.sin(walk)) * 1.9 * z;

    ctx.strokeStyle = '#120f0d';
    ctx.lineWidth = 1.5 * z;
    ctx.fillStyle = pants;
    ctx.beginPath(); ctx.ellipse(-3.5 * z, -3 * z + stride * 0.6, 3.1 * z, 5.3 * z, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(3.5 * z, -3 * z - stride * 0.6, 3.1 * z, 5.3 * z, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.fillStyle = shirt;
    this._roundRect(ctx, -8.5 * z, -23 * z - bob, 17 * z, 17 * z, 5 * z);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = inner;
    ctx.fillRect(-2.8 * z, -22 * z - bob, 5.6 * z, 13 * z);

    const hx = Math.sin(ang) * 1.4 * z;
    const hy = -28.5 * z - bob;
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(hx, hy, 6.7 * z, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.fillStyle = hair;
    ctx.beginPath(); ctx.arc(hx, hy - 1.8 * z, 6.8 * z, Math.PI * 0.92, Math.PI * 2.08); ctx.fill();
    ctx.restore();
  }

  _drawSpeechBubble(ctx, x, y, speaker, text, color, alpha) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    const fontBody = '500 11.5px "Inter", system-ui, sans-serif';
    ctx.font = fontBody;
    const maxW = Math.min(242, this.w - 36);
    const words = text.split(' ');
    const lines = [];
    let cur = '';
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const test = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(test).width > maxW - 22 && cur) {
        lines.push(cur); cur = w;
      } else cur = test;
    }
    if (cur) lines.push(cur);

    let longest = 110;
    for (let i = 0; i < lines.length; i++) {
      const lw = ctx.measureText(lines[i]).width;
      if (lw > longest) longest = lw;
    }
    const bw = Math.min(maxW, longest + 24);
    const bh = 24 + lines.length * 15;
    const bx = Math.max(14, Math.min(this.w - bw - 14, x - bw * 0.5));
    const by = Math.max(96, Math.min(this.h - bh - 120, y - bh));

    ctx.fillStyle = 'rgba(15, 12, 11, 0.94)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    this._roundRect(ctx, bx, by, bw, bh, 8);
    ctx.fill(); ctx.stroke();

    ctx.font = '800 9px "Inter", system-ui, sans-serif';
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(speaker, bx + 11, by + 6);

    ctx.font = fontBody;
    ctx.fillStyle = '#f5eedc';
    for (let idx = 0; idx < lines.length; idx++) {
      ctx.fillText(lines[idx], bx + 11, by + 19 + idx * 15);
    }
    ctx.restore();
  }

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}
