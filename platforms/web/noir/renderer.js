// THE GRAND MASQUERADE (v1.1) — Hand-Painted 2.5D Isometric Mediterranean Noir Renderer
// Renders live Blood WASM world state over seamless oil-painted Beirut sea, limestone,
// and asphalt textures with bespoke painted isometric buildings, vehicles, Raouche Rocks,
// wet Pier 4 reflections, Sea Citadel torchlight, dynamic headlights, & floating dialogue.

const PX_PER_M = 12.5; // Crisp world scale (1 meter = 12.5 logical px at zoom 1.0)

// Y-sorted painted architectural landmarks & foliage aligned 1:1 with src/noir_sim.blood colliders
const WORLD_PROPS = [
  // Raouche Pigeon Rocks rising out of the oil-painted Mediterranean sea!
  { kind: 'iso_raouche', x: -34, y: 34, w: 435, h: 390, anchorY: 0.72, shadow: false, sea: true },

  // Café Al-Manara & Raouche Waterfront District (lushly framed!)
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

  // Beirut Port Pier 4 Industrial Cargo Depot (Container 44-B & Crane right beside Capt. Tariq!)
  { kind: 'iso_pier4',   x: 108, y: -252, w: 505, h: 540, anchorY: 0.79, label: 'PORT PIER 4 • 44-B' },
  { kind: 'iso_pier4',   x: 158, y: -244, w: 450, h: 480, anchorY: 0.79 },
  { kind: 'iso_villa',   x: 86,  y: -296, w: 365, h: 425, anchorY: 0.82 },

  // Jounieh Cliffside Villa (Eliya Goldratt's Estate)
  { kind: 'iso_jounieh', x: 122, y: -366, w: 520, h: 475, anchorY: 0.80, label: 'GOLDRATT’S JOUNIEH VILLA' },
  { kind: 'iso_villa',   x: 84,  y: -394, w: 365, h: 425, anchorY: 0.82 },
  { kind: 'iso_jounieh', x: 176, y: -354, w: 450, h: 410, anchorY: 0.80 },

  // Ancient Sea Citadel Fortress Keep (Massive Crusader Keep on West Jetty!)
  { kind: 'iso_citadel', x: -54, y: 198,  w: 600, h: 605, anchorY: 0.77, label: 'ANCIENT SEA CITADEL' },
  { kind: 'iso_villa',   x: 96,  y: 166,  w: 380, h: 445, anchorY: 0.82 },
  { kind: 'iso_villa',   x: 144, y: 228,  w: 385, h: 450, anchorY: 0.82 },
];

// Corniche Boulevard Palms & Coastal Streetlamps
const PALM_YS = [-380, -330, -280, -220, -170, -120, -70, -20, 12, 56, 98, 146, 178, 236];
for (const py of PALM_YS) {
  WORLD_PROPS.push({ kind: 'iso_palm', x: -4.5, y: py, w: 122, h: 182, anchorY: 0.88 });
}
// Accent palms around Café terrace & Jounieh courtyard (deliberately NOT crowding Citadel keep!)
WORLD_PROPS.push({ kind: 'iso_palm', x: 68,  y: 62,   w: 112, h: 168, anchorY: 0.88 });
WORLD_PROPS.push({ kind: 'iso_palm', x: 114, y: 58,   w: 112, h: 168, anchorY: 0.88 });
WORLD_PROPS.push({ kind: 'iso_palm', x: 76,  y: -332, w: 118, h: 176, anchorY: 0.88 });
WORLD_PROPS.push({ kind: 'iso_palm', x: 118, y: -330, w: 116, h: 172, anchorY: 0.88 });

const NPC_STYLES = {
  0: { name: 'Uncle Fadi',       shirt: '#f4efe6', pants: '#3e2c22', accent: '#6d452c', hair: '#d4d4d8', skin: '#cfa07a', portrait: 'portrait_fadi' },
  1: { name: 'Eliya Goldratt',   shirt: '#efe7d2', pants: '#ded3b8', accent: '#c9a455', hair: '#9ca3af', skin: '#d8ae88', portrait: 'portrait_goldratt' },
  2: { name: 'Nadia Haddad',     shirt: '#b84c2e', pants: '#232836', accent: '#f3d8b6', hair: '#1d1816', skin: '#d7a882', portrait: 'portrait_nadia' },
  3: { name: 'Capt. Tariq',      shirt: '#1d3251', pants: '#132035', accent: '#e5b856', hair: '#737985', skin: '#c89872', portrait: 'portrait_tariq' },
  4: { name: 'Karim the Tailor', shirt: '#373b44', pants: '#1f232b', accent: '#f0c84b', hair: '#6b7280', skin: '#cf9e78', portrait: 'portrait_karim' },
};

const HERO_STYLES = {
  TONY: { name: 'Tony', shirt: '#1f3654', inner: '#f3efe6', pants: '#1b2029', hair: '#181412', skin: '#d5a37b', halo: '#f5c26b' },
  ALI:  { name: 'Ali',  shirt: '#697a58', inner: '#899a74', pants: '#232722', hair: '#151513', skin: '#cf9b74', halo: '#86efac' },
};

const LOCAL_SHIRTS = ['#d4a373', '#4a6b82', '#9b4d3e', '#5a725a', '#c9b79c', '#3d4859', '#b56576', '#6d597a', '#b08968', '#457b9d'];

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

export class NoirRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.images = {};
    this.patterns = {};
    this.loaded = false;
    this.skids = [];
    this.particles = [];
    this.bubbles = [];
    this.motes = Array.from({ length: 42 }, (_, i) => ({
      x: (i * 97) % 1000 / 1000,
      y: (i * 53) % 1000 / 1000,
      r: 1.2 + (i % 3) * 0.9,
      sp: 0.008 + (i % 5) * 0.004,
      ph: i * 1.1,
    }));
    this.grainPattern = this._buildGrainPattern();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.resize();
  }

  _buildGrainPattern() {
    const c = document.createElement('canvas');
    c.width = 96; c.height = 96;
    const g = c.getContext('2d');
    const id = g.createImageData(96, 96);
    for (let i = 0; i < id.data.length; i += 4) {
      const v = 115 + ((Math.random() * 50) | 0);
      id.data[i] = v + 12;
      id.data[i + 1] = v + 4;
      id.data[i + 2] = v - 8;
      id.data[i + 3] = 15;
    }
    g.putImageData(id, 0, 0);
    return this.ctx.createPattern(c, 'repeat');
  }

  async loadAssets(onProgress) {
    const entries = Object.entries(ASSET_MANIFEST);
    let done = 0;
    await Promise.all(entries.map(([key, url]) => new Promise(resolve => {
      const img = new Image();
      img.onload = () => {
        this.images[key] = img;
        if (key.startsWith('tile_')) {
          this.patterns[key] = this.ctx.createPattern(img, 'repeat');
        }
        done++;
        if (onProgress) onProgress(done / entries.length);
        resolve();
      };
      img.onerror = () => { done++; resolve(); };
      img.src = url + '?v=33';
    })));
    this.loaded = true;
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.max(1, Math.floor(w * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(h * this.dpr));
    this.w = w;
    this.h = h;
  }

  pushBubble(target, speaker, text, color, duration = 4.2) {
    this.bubbles = this.bubbles.filter(b => b.target !== target);
    this.bubbles.push({ target, speaker, text, color, ttl: duration, maxTtl: duration });
  }

  spawnSmoke(wx, wy, count = 2, tint = 'rgba(225,212,190,0.42)') {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: wx + (Math.random() - 0.5) * 1.1,
        y: wy + (Math.random() - 0.5) * 1.1,
        vx: (Math.random() - 0.5) * 2.2,
        vy: (Math.random() - 0.5) * 2.2 - 1.2,
        r: 4 + Math.random() * 5,
        ttl: 0.75 + Math.random() * 0.4,
        maxTtl: 1.1,
        tint,
      });
    }
    if (this.particles.length > 90) this.particles.splice(0, this.particles.length - 90);
  }

  addSkid(x1, y1, x2, y2) {
    this.skids.push({ x1, y1, x2, y2, alpha: 0.48 });
    if (this.skids.length > 180) this.skids.shift();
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
    const tod = st[17] | 0;
    const wanted = st[18] | 0;
    const objX = st[23], objY = st[24], objDist = st[25];
    const nearNpc = Math.round(st[26]);
    const nearCar = Math.round(st[27]);
    const driftAmt = st[29];
    const crashImp = st[30];

    const camZoom = Math.max(0.58, Math.min(1.22, st[13] || 0.94));
    const scale = PX_PER_M * camZoom * (W < 700 ? 0.82 : 1.0);
    const sx = (Math.random() - 0.5) * shake * 14;
    const sy = (Math.random() - 0.5) * shake * 14;
    const camX = st[11] + sx / scale;
    const camY = st[12] + sy / scale;

    const Y_SQUASH = 0.86;
    const toScreenX = (wx) => (wx - camX) * scale + W * 0.5;
    const toScreenY = (wy) => (wy - camY) * scale * Y_SQUASH + H * 0.5;

    // Emit drift smoke & tire skids when sliding!
    if (inCar >= 0 && driftAmt > 0.35) {
      const off = 32 + inCar * 8;
      const cx = st[off], cy = st[off + 1], cvx = st[off + 2], cvy = st[off + 3], cang = st[off + 4];
      const rx = -Math.sin(cang) * 1.9, ry = Math.cos(cang) * 1.9;
      const px = Math.cos(cang) * 0.9, py = Math.sin(cang) * 0.9;
      this.spawnSmoke(cx + rx + px, cy + ry + py, 1);
      this.spawnSmoke(cx + rx - px, cy + ry - py, 1);
      this.addSkid(cx + rx + px, cy + ry + py, cx + rx + px - cvx * dt, cy + ry + py - cvy * dt);
      this.addSkid(cx + rx - px, cy + ry - py, cx + rx - px - cvx * dt, cy + ry - py - cvy * dt);
    }
    if (crashImp > 0.3 && inCar >= 0) {
      const off = 32 + inCar * 8;
      this.spawnSmoke(st[off], st[off + 1], 4, 'rgba(255,196,105,0.65)');
    }

    // Time-of-day atmospheric color tints applied smoothly over the oil-painted ground tiles!
    const todGrade = [
      { stoneTint: 'rgba(180, 115, 42, 0.14)', roadTint: 'rgba(55, 36, 22, 0.14)', seaTint: 'rgba(24, 92, 112, 0.14)' }, // 0: Golden Sunset
      { stoneTint: 'rgba(32, 42, 74, 0.44)',   roadTint: 'rgba(20, 26, 48, 0.42)', seaTint: 'rgba(14, 34, 62, 0.45)' },  // 1: Harbor Twilight
      { stoneTint: 'rgba(14, 20, 38, 0.62)',   roadTint: 'rgba(10, 14, 28, 0.56)', seaTint: 'rgba(8, 20, 42, 0.62)' },   // 2: Beirut Midnight
      { stoneTint: 'rgba(18, 34, 58, 0.54)',   roadTint: 'rgba(12, 24, 42, 0.50)', seaTint: 'rgba(10, 30, 54, 0.54)' },  // 3: Citadel Moonlight
    ][tod] || { stoneTint: 'rgba(180, 115, 42, 0.14)', roadTint: 'rgba(55, 36, 22, 0.14)', seaTint: 'rgba(24, 92, 112, 0.14)' };

    // Helper: fill a world-space rectangle using a world-locked seamless oil-painted CanvasPattern!
    const fillPaintedWorldRect = (x0, y0, x1, y1, patKey, tileScale, fallbackFill, tintOverlay, borderColor = null, borderW = 2, driftX = 0, driftY = 0) => {
      const px0 = toScreenX(x0), py0 = toScreenY(y0);
      const px1 = toScreenX(x1), py1 = toScreenY(y1);
      if (px1 < -40 || px0 > W + 40 || py1 < -40 || py0 > H + 40) return;
      const rw = px1 - px0, rh = py1 - py0;
      const pat = this.patterns[patKey];
      if (pat) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(px0, py0, rw, rh);
        ctx.clip();
        const ox = toScreenX(driftX);
        const oy = toScreenY(driftY);
        const ts = tileScale * camZoom * (W < 700 ? 0.82 : 1.0);
        ctx.translate(ox, oy);
        ctx.scale(ts, ts * Y_SQUASH);
        ctx.fillStyle = pat;
        ctx.fillRect((px0 - ox) / ts, (py0 - oy) / (ts * Y_SQUASH), rw / ts + 2, rh / (ts * Y_SQUASH) + 2);
        ctx.restore();
      } else {
        ctx.fillStyle = fallbackFill;
        ctx.fillRect(px0, py0, rw, rh);
      }
      if (tintOverlay) {
        ctx.fillStyle = tintOverlay;
        ctx.fillRect(px0, py0, rw, rh);
      }
      if (borderColor) {
        ctx.strokeStyle = borderColor;
        ctx.lineWidth = borderW * camZoom;
        ctx.strokeRect(px0, py0, rw, rh);
      }
    };

    // ── 1. Oil-Painted Beirut Limestone Urban Base (East of seawall)
    fillPaintedWorldRect(-12, -460, 270, 320, 'tile_limestone', 0.44, '#9b7c58', todGrade.stoneTint);

    // ── 2. Oil-Painted Mediterranean Sea (West of seawall, x < -12) with gentle animated wave drift!
    const seaEdgeX = toScreenX(-12);
    if (seaEdgeX > 0) {
      const waveDriftX = Math.sin(time * 0.35) * 2.2;
      const waveDriftY = time * 0.9;
      fillPaintedWorldRect(-220, -460, -11.5, 320, 'tile_sea', 0.56, '#184b61', todGrade.seaTint, null, 0, waveDriftX, waveDriftY);

      // Painted golden sunset / moonlight sheen + rolling surf foam along seawall
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, seaEdgeX + 2, H);
      ctx.clip();
      const sheen = ctx.createLinearGradient(0, 0, Math.max(1, seaEdgeX), 0);
      sheen.addColorStop(0, tod === 0 ? 'rgba(12, 34, 52, 0.35)' : 'rgba(6, 14, 28, 0.42)');
      sheen.addColorStop(0.7, 'rgba(0,0,0,0)');
      sheen.addColorStop(1, tod === 0 ? 'rgba(255, 198, 120, 0.20)' : 'rgba(140, 200, 235, 0.14)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, seaEdgeX + 2, H);

      // Organic white surf lines breaking along Corniche seawall
      for (let k = 0; k < 2; k++) {
        const waveOff = Math.sin(time * 1.9 + k * 2.3) * 3.8;
        ctx.strokeStyle = k === 0 ? 'rgba(248, 245, 235, 0.50)' : 'rgba(210, 236, 245, 0.24)';
        ctx.lineWidth = (3.8 - k * 1.2) * camZoom;
        ctx.beginPath();
        ctx.moveTo(seaEdgeX - (5 + k * 8) * camZoom + waveOff, 0);
        ctx.lineTo(seaEdgeX - (5 + k * 8) * camZoom + waveOff, H);
        ctx.stroke();
      }
      ctx.restore();
    }

    // ── 3. Ancient Sea Citadel Oil-Painted Stone Causeway & Courtyard Jetty (x: -94..-10, y: 184..226)
    const citPy0 = toScreenY(184), citPy1 = toScreenY(226);
    if (citPy1 > -40 && citPy0 < H + 40) {
      // Deep drop shadow of stone jetty into the sea
      const jx0 = toScreenX(-94), jx1 = toScreenX(-10);
      ctx.fillStyle = 'rgba(4, 10, 18, 0.55)';
      ctx.fillRect(jx0 - 6 * camZoom, citPy1, (jx1 - jx0) + 8 * camZoom, 14 * camZoom);
      ctx.fillRect(jx0 - 10 * camZoom, citPy0, 10 * camZoom, citPy1 - citPy0 + 10 * camZoom);

      fillPaintedWorldRect(-94, 184, -10, 226, 'tile_limestone', 0.36, '#8d7a62',
        tod >= 2 ? 'rgba(18, 30, 52, 0.42)' : 'rgba(110, 75, 40, 0.18)', '#251d17', 3);

      // Stone battlement parapet blocks along North & South edge of Citadel Causeway!
      ctx.fillStyle = tod >= 2 ? '#4d4a4c' : '#a88d68';
      ctx.strokeStyle = '#1b1512';
      ctx.lineWidth = 1.6 * camZoom;
      for (let bx = -90; bx <= -16; bx += 8) {
        const sxB = toScreenX(bx);
        const bw = 4.6 * scale;
        const bh = 2.6 * scale * Y_SQUASH;
        ctx.fillRect(sxB, toScreenY(184.5), bw, bh);
        ctx.strokeRect(sxB, toScreenY(184.5), bw, bh);
        ctx.fillRect(sxB, toScreenY(222.5), bw, bh);
        ctx.strokeRect(sxB, toScreenY(222.5), bw, bh);
      }

      // Surf foam lapping around Citadel jetty
      ctx.strokeStyle = 'rgba(210, 238, 250, 0.34)';
      ctx.lineWidth = 2.6 * camZoom;
      const fw = Math.sin(time * 2.1) * 3.0;
      ctx.beginPath();
      ctx.moveTo(jx0 - 8 * camZoom + fw, citPy0 - 5 * camZoom);
      ctx.lineTo(jx1, citPy0 - 5 * camZoom);
      ctx.moveTo(jx0 - 8 * camZoom - fw, citPy1 + 12 * camZoom);
      ctx.lineTo(jx1, citPy1 + 12 * camZoom);
      ctx.stroke();
    }

    // ── 4. Corniche Limestone Seawall Promenade (x: -12..+16) with warm highlight & cast-iron rail
    fillPaintedWorldRect(-12, -430, 16, 290, 'tile_limestone', 0.38, '#bfa179',
      tod === 0 ? 'rgba(255, 215, 145, 0.10)' : todGrade.stoneTint);
    // Stone curb lip on east edge of promenade
    ctx.strokeStyle = 'rgba(25, 18, 14, 0.65)';
    ctx.lineWidth = 3.2 * camZoom;
    ctx.beginPath();
    ctx.moveTo(toScreenX(-11.6), toScreenY(-430));
    ctx.lineTo(toScreenX(-11.6), toScreenY(184));
    ctx.moveTo(toScreenX(-11.6), toScreenY(226));
    ctx.lineTo(toScreenX(-11.6), toScreenY(290));
    ctx.stroke();

    // ── 5. Oil-Painted Asphalt Corniche Highway & District Streets
    // Main Corniche 2-lane highway (x: 16..64)
    fillPaintedWorldRect(16, -420, 64, 280, 'tile_asphalt', 0.62, '#343130', todGrade.roadTint, 'rgba(24, 18, 14, 0.55)', 2.4);
    // Organic weathered road decals, sunlit ochre curb grit, & tar repair strips to eliminate asphalt tiling!
    ctx.save();
    for (let ry = -400; ry <= 260; ry += 26) {
      const syD = toScreenY(ry);
      if (syD < -80 || syD > H + 80) continue;
      const hash = Math.abs(Math.sin(ry * 12.9898) * 43758.5453) % 1;
      const rxD = toScreenX(20 + hash * 36);
      // Warm dusty tire track / oil stain decal
      ctx.fillStyle = hash > 0.5 ? 'rgba(18, 14, 12, 0.22)' : 'rgba(175, 138, 92, 0.14)';
      ctx.beginPath();
      ctx.ellipse(rxD, syD, (16 + hash * 22) * camZoom, (5 + hash * 6) * camZoom, (hash - 0.5) * 0.4, 0, Math.PI * 2);
      ctx.fill();
      // Subtle weathered tar seam
      if (hash > 0.38) {
        ctx.strokeStyle = 'rgba(15, 12, 11, 0.34)';
        ctx.lineWidth = 1.4 * camZoom;
        ctx.beginPath();
        ctx.moveTo(toScreenX(17), syD + 6 * camZoom);
        ctx.lineTo(toScreenX(26 + hash * 18), syD + (4 + hash * 8) * camZoom);
        ctx.stroke();
      }
    }
    // Weathered sandy curb grit feathering both edges of Corniche asphalt
    const curbL = ctx.createLinearGradient(toScreenX(15), 0, toScreenX(22), 0);
    curbL.addColorStop(0, tod >= 2 ? 'rgba(14, 12, 12, 0.48)' : 'rgba(182, 146, 98, 0.36)');
    curbL.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = curbL;
    ctx.fillRect(toScreenX(16), 0, toScreenX(22) - toScreenX(16), H);
    const curbR = ctx.createLinearGradient(toScreenX(65), 0, toScreenX(58), 0);
    curbR.addColorStop(0, tod >= 2 ? 'rgba(14, 12, 12, 0.48)' : 'rgba(182, 146, 98, 0.34)');
    curbR.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = curbR;
    ctx.fillRect(toScreenX(58), 0, toScreenX(64) - toScreenX(58), H);
    ctx.restore();
    // Gemmayzeh Artisan Alley (x: 64..175, y: -128..-86)
    fillPaintedWorldRect(64, -128, 175, -86, 'tile_asphalt', 0.40, '#33302f', todGrade.roadTint, 'rgba(24, 18, 14, 0.45)', 1.8);
    // Beirut Port Pier 4 Industrial Apron (x: 64..170, y: -270..-214)
    fillPaintedWorldRect(64, -270, 170, -214, 'tile_asphalt', 0.44, '#2a2c31',
      tod >= 1 ? 'rgba(18, 28, 46, 0.38)' : 'rgba(30, 28, 26, 0.22)', 'rgba(235, 178, 88, 0.28)', 2.2);
    // Citadel Access Road (x: 16..125, y: 186..224)
    fillPaintedWorldRect(16, 186, 125, 224, 'tile_asphalt', 0.42, '#343130', todGrade.roadTint);

    // Painted limestone curb border highlighting Café Al-Manara Veranda Courtyard (x: 64..120, y: 26..64)
    fillPaintedWorldRect(64, 26, 120, 64, 'tile_limestone', 0.34, '#c7a477',
      tod === 0 ? 'rgba(240, 175, 92, 0.16)' : todGrade.stoneTint, 'rgba(72, 42, 20, 0.55)', 2.4);

    // Jounieh Cliffside Villa Travertine Courtyard (x: 64..165, y: -380..-332)
    fillPaintedWorldRect(64, -380, 165, -332, 'tile_limestone', 0.34, '#b89f7c',
      tod >= 2 ? 'rgba(22, 28, 48, 0.48)' : todGrade.stoneTint, 'rgba(240, 205, 145, 0.28)', 2);

    // Wet reflective amber harbor puddles & painted cargo yellow hazard stripes at Port Pier 4!
    const pierPy0 = toScreenY(-270), pierPy1 = toScreenY(-214);
    if (pierPy1 > -60 && pierPy0 < H + 60) {
      // Yellow/black industrial safety boundary stripe along Pier 4 apron
      ctx.save();
      ctx.strokeStyle = 'rgba(235, 175, 65, 0.55)';
      ctx.lineWidth = 3.2 * camZoom;
      ctx.setLineDash([12 * camZoom, 8 * camZoom]);
      ctx.beginPath();
      ctx.moveTo(toScreenX(66), toScreenY(-220));
      ctx.lineTo(toScreenX(148), toScreenY(-220));
      ctx.stroke();
      ctx.restore();

      // Pier 4 industrial stenciled bay marking, cargo crates, mooring bollards, & coiled harbor ropes!
      ctx.save();
      ctx.font = `800 ${Math.round(14 * camZoom)}px "Inter", system-ui, sans-serif`;
      ctx.fillStyle = 'rgba(235, 188, 92, 0.28)';
      ctx.textAlign = 'center';
      ctx.fillText('BAY 44-B  •  RESTRICTED', toScreenX(92), toScreenY(-225));
      // Stacked wooden shipping crates & steel drums near Pier 4 apron
      const crates = [[71, -252, 5.2, 4.2, '#6b492b'], [76, -254, 4.4, 3.8, '#7c5534'], [122, -226, 5.6, 4.2, '#5a3d24'], [67, -222, 3.8, 3.6, '#475569']];
      for (const [cxw, cyw, cw, ch, col] of crates) {
        const x0 = toScreenX(cxw), y0 = toScreenY(cyw);
        const pw = cw * scale * 0.72, ph = ch * scale * 0.68;
        ctx.fillStyle = 'rgba(6, 8, 12, 0.46)';
        ctx.fillRect(x0 + 4 * camZoom, y0 + 4 * camZoom, pw, ph);
        ctx.fillStyle = col;
        ctx.strokeStyle = '#181310';
        ctx.lineWidth = 1.4 * camZoom;
        ctx.fillRect(x0, y0, pw, ph);
        ctx.strokeRect(x0, y0, pw, ph);
        ctx.strokeStyle = 'rgba(240, 210, 160, 0.22)';
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + pw, y0 + ph); ctx.stroke();
      }
      // Heavy iron mooring bollards & rope coils along Pier 4 edge
      for (const byw of [-262, -244, -226]) {
        const bx = toScreenX(66.5), by = toScreenY(byw);
        ctx.strokeStyle = '#8b7355';
        ctx.lineWidth = 2.2 * camZoom;
        ctx.beginPath(); ctx.arc(bx + 7 * camZoom, by + 3 * camZoom, 5 * camZoom, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#2b303a';
        ctx.strokeStyle = '#0f1216';
        ctx.lineWidth = 1.5 * camZoom;
        ctx.beginPath(); ctx.arc(bx, by, 4.2 * camZoom, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.restore();

      // Reflective wet harbor puddles catching sodium crane light!
      const puddles = [[78, -242, 11, 5.5], [96, -230, 13, 6], [68, -228, 9, 4.5], [112, -232, 10, 5]];
      for (const [pxw, pyw, rxw, ryw] of puddles) {
        const px = toScreenX(pxw), py = toScreenY(pyw);
        const pg = ctx.createRadialGradient(px, py, 2, px, py, rxw * scale * 0.75);
        pg.addColorStop(0, 'rgba(255, 186, 92, 0.34)');
        pg.addColorStop(0.55, 'rgba(52, 92, 128, 0.32)');
        pg.addColorStop(1, 'rgba(20, 32, 48, 0)');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.ellipse(px, py, rxw * scale * 0.7, ryw * scale * 0.55, -0.12, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Center dashed golden-cream Corniche boulevard lane divider
    ctx.save();
    ctx.strokeStyle = tod >= 2 ? 'rgba(245, 200, 115, 0.52)' : 'rgba(248, 228, 178, 0.62)';
    ctx.lineWidth = 2.4 * camZoom;
    ctx.setLineDash([18 * camZoom, 16 * camZoom]);
    ctx.beginPath();
    ctx.moveTo(toScreenX(40), toScreenY(-415));
    ctx.lineTo(toScreenX(40), toScreenY(275));
    ctx.stroke();
    ctx.restore();

    // Subtle painted zebra crosswalks
    const drawCrosswalk = (cy) => {
      const py0 = toScreenY(cy - 3.0), py1 = toScreenY(cy + 3.0);
      if (py1 < -20 || py0 > H + 20) return;
      ctx.fillStyle = 'rgba(242, 232, 210, 0.28)';
      for (let sxw = 20; sxw <= 58; sxw += 5.5) {
        const px0 = toScreenX(sxw), px1 = toScreenX(sxw + 2.8);
        ctx.fillRect(px0, py0, px1 - px0, py1 - py0);
      }
    };
    drawCrosswalk(44);
    drawCrosswalk(-106);
    drawCrosswalk(-238);
    drawCrosswalk(-350);
    drawCrosswalk(205);

    // Café Al-Manara veranda bistro tables & glowing brass candles
    const cafeTables = [[72, 34], [83, 39], [72, 50], [90, 49], [100, 42]];
    for (const [txw, tyw] of cafeTables) {
      const px = toScreenX(txw), py = toScreenY(tyw);
      if (px < -40 || px > W + 40 || py < -40 || py > H + 40) continue;
      ctx.fillStyle = 'rgba(18, 10, 6, 0.36)';
      ctx.beginPath();
      ctx.ellipse(px + 4 * camZoom, py + 4 * camZoom, 13 * camZoom, 10 * camZoom, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3b281c';
      ctx.strokeStyle = '#d4a65a';
      ctx.lineWidth = 1.6 * camZoom;
      ctx.beginPath();
      ctx.ellipse(px, py, 12 * camZoom, 10 * camZoom, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Warm candle glow pool
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(px, py - 1 * camZoom, 2.5 * camZoom, 0, Math.PI * 2);
      ctx.fill();
    }

    // ── 6. Tire Skid Marks on Asphalt
    ctx.save();
    for (const sk of this.skids) {
      ctx.strokeStyle = `rgba(14, 12, 12, ${sk.alpha})`;
      ctx.lineWidth = 3.2 * camZoom;
      ctx.beginPath();
      ctx.moveTo(toScreenX(sk.x1), toScreenY(sk.y1));
      ctx.lineTo(toScreenX(sk.x2), toScreenY(sk.y2));
      ctx.stroke();
    }
    ctx.restore();

    // ── 7. Pulsing Golden Story Waypoint Beacon on Ground
    const obx = toScreenX(objX), oby = toScreenY(objY);
    if (obx > -120 && obx < W + 120 && oby > -120 && oby < H + 120) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 3.8);
      const rad = (22 + pulse * 12) * camZoom;
      const g = ctx.createRadialGradient(obx, oby, 2, obx, oby, rad * 1.45);
      g.addColorStop(0, 'rgba(250, 204, 105, 0.52)');
      g.addColorStop(0.6, 'rgba(245, 168, 65, 0.16)');
      g.addColorStop(1, 'rgba(245, 168, 65, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(obx, oby, rad * 1.45, rad * 1.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(253, 224, 130, ${0.58 + pulse * 0.34})`;
      ctx.lineWidth = 2.0 * camZoom;
      ctx.beginPath();
      ctx.ellipse(obx, oby, rad, rad * 0.82, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // ── 8. Unified Y-Sorted Render List (Buildings, Palms, Vehicles, Tony, Ali, NPCs)
    const drawList = [];

    for (const p of WORLD_PROPS) {
      const px = toScreenX(p.x);
      const py = toScreenY(p.y);
      const sw = p.w * camZoom * (W < 700 ? 0.82 : 1.0);
      const sh = p.h * camZoom * (W < 700 ? 0.82 : 1.0);
      if (px + sw < -120 || px - sw > W + 120 || py + sh < -120 || py - sh > H + 160) continue;
      const activeX = activeHero === 0 ? tx : ax;
      const activeY = activeHero === 0 ? ty : ay;
      const behind = !p.sea && p.kind !== 'iso_palm'
        && Math.abs(activeX - p.x) < 15
        && activeY < p.y - 2 && activeY > p.y - 26;
      drawList.push({
        sortY: p.sea ? -9999 : p.y,
        fn: () => {
          const img = this.images[p.kind];
          if (!img) return;
          ctx.save();
          if (p.shadow !== false) {
            ctx.fillStyle = tod >= 2 ? 'rgba(4, 8, 16, 0.50)' : 'rgba(22, 15, 10, 0.34)';
            ctx.beginPath();
            ctx.ellipse(px + sw * 0.08, py + sh * 0.03, sw * 0.40, sh * 0.16, -0.15, 0, Math.PI * 2);
            ctx.fill();
          }
          if (behind) ctx.globalAlpha = 0.68;
          ctx.drawImage(img, px - sw * 0.5, py - sh * p.anchorY, sw, sh);
          if (p.label) {
            // Place brass landmark plaque cleanly below top HUD so it never clips or collides!
            const ly = Math.max(96, py - sh * p.anchorY - 6);
            ctx.globalAlpha = 0.94;
            ctx.font = `700 ${Math.max(9, Math.round(10.5 * camZoom))}px "Inter", system-ui, sans-serif`;
            const tw = ctx.measureText(p.label).width + 16;
            ctx.fillStyle = 'rgba(16, 13, 11, 0.86)';
            ctx.strokeStyle = 'rgba(235, 186, 104, 0.72)';
            ctx.lineWidth = 1.1;
            this._roundRect(ctx, px - tw * 0.5, ly - 10, tw, 20, 4);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#f5d28c';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(p.label, px, ly);
          }
          ctx.restore();
        },
      });
    }

    // 8 Painted Vehicles
    const vehSprites = ['veh_gclass', 'veh_coupe', 'veh_taxi', 'veh_darak'];
    for (let i = 0; i < 8; i++) {
      const off = 32 + i * 8;
      const cx = st[off], cy = st[off + 1], cang = st[off + 4], ckind = st[off + 5] | 0, cbrake = st[off + 7];
      const px = toScreenX(cx), py = toScreenY(cy);
      if (px < -140 || px > W + 140 || py < -140 || py > H + 140) continue;
      const isPlayerCar = inCar === i;
      const isNearCar = inCar < 0 && nearCar === i;
      drawList.push({
        sortY: cy,
        fn: () => {
          const img = this.images[vehSprites[ckind] || 'veh_taxi'];
          const vScale = (ckind === 0 ? 5.6 : 5.3) * scale;
          const vw = img ? (img.width / img.height) * vScale : 26 * camZoom;
          const vh = vScale;
          ctx.save();
          ctx.translate(px, py);

          if (isNearCar) {
            ctx.strokeStyle = 'rgba(245, 194, 107, 0.85)';
            ctx.lineWidth = 2.2 * camZoom;
            ctx.beginPath();
            ctx.ellipse(0, 0, vh * 0.62, vh * 0.52, 0, 0, Math.PI * 2);
            ctx.stroke();
          }

          const headAlpha = tod === 0 ? 0.12 : (tod === 1 ? 0.30 : 0.40);
          ctx.save();
          ctx.rotate(cang);
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          const hg = ctx.createLinearGradient(0, -vh * 0.42, 0, -vh * 2.5);
          hg.addColorStop(0, `rgba(255, 214, 140, ${headAlpha})`);
          hg.addColorStop(0.55, `rgba(255, 196, 110, ${headAlpha * 0.38})`);
          hg.addColorStop(1, 'rgba(255, 185, 95, 0)');
          ctx.fillStyle = hg;
          ctx.beginPath();
          ctx.moveTo(-vw * 0.38, -vh * 0.42);
          ctx.lineTo(-vw * 1.15, -vh * 2.6);
          ctx.lineTo(vw * 1.15, -vh * 2.6);
          ctx.lineTo(vw * 0.38, -vh * 0.42);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          ctx.fillStyle = 'rgba(8, 6, 6, 0.50)';
          this._roundRect(ctx, -vw * 0.48 + 5 * camZoom, -vh * 0.46 + 6 * camZoom, vw * 0.96, vh * 0.94, 8 * camZoom);
          ctx.fill();

          if (img) ctx.drawImage(img, -vw * 0.5, -vh * 0.5, vw, vh);

          if (cbrake > 0.25 && ckind !== 3) {
            ctx.fillStyle = 'rgba(255, 52, 48, 0.88)';
            ctx.beginPath();
            ctx.arc(-vw * 0.30, vh * 0.45, 4.5 * camZoom, 0, Math.PI * 2);
            ctx.arc(vw * 0.30, vh * 0.45, 4.5 * camZoom, 0, Math.PI * 2);
            ctx.fill();
          }

          if (ckind === 3 && (wanted > 0 || cbrake > 0.5)) {
            const flash = Math.sin(time * 16 + i) > 0;
            const sg = ctx.createRadialGradient(flash ? -6 : 6, 0, 1, flash ? -6 : 6, 0, 56 * camZoom);
            sg.addColorStop(0, flash ? 'rgba(239, 68, 68, 0.78)' : 'rgba(59, 130, 246, 0.78)');
            sg.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = sg;
            ctx.beginPath();
            ctx.arc(flash ? -6 : 6, 0, 56 * camZoom, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();

          if (isPlayerCar) {
            ctx.font = `700 ${Math.max(9, Math.round(10 * camZoom))}px "Inter", system-ui, sans-serif`;
            ctx.fillStyle = '#fde68a';
            ctx.textAlign = 'center';
            ctx.fillText(activeHero === 0 ? 'TONY & ALI' : 'ALI & TONY', 0, -vh * 0.62);
          }
          ctx.restore();
        },
      });
    }

    // Named Story Cast + 10 Strolling Beirut Locals
    for (let i = 0; i < 15; i++) {
      const off = 96 + i * 6;
      const nx = st[off], ny = st[off + 1], nang = st[off + 2], nwalk = st[off + 3], role = st[off + 4] | 0, vis = st[off + 5] > 0.5;
      if (!vis) continue;
      const px = toScreenX(nx), py = toScreenY(ny);
      if (px < -80 || px > W + 80 || py < -80 || py > H + 80) continue;
      const isNamed = i < 5;
      const isNear = isNamed && nearNpc === i;
      drawList.push({
        sortY: ny,
        fn: () => {
          if (isNamed) {
            const stc = NPC_STYLES[role] || NPC_STYLES[0];
            this._drawPainterlyHuman(ctx, px, py, nang, nwalk, camZoom, stc.shirt, stc.accent, stc.pants, stc.hair, stc.skin, isNear ? '#fde68a' : null);
            const pImg = this.images[stc.portrait];
            const tagY = py - 42 * camZoom;
            if (pImg) {
              ctx.save();
              const r = (isNear ? 16 : 12.5) * camZoom;
              ctx.beginPath();
              ctx.arc(px, tagY - r, r, 0, Math.PI * 2);
              ctx.closePath();
              ctx.fillStyle = '#181412';
              ctx.fill();
              ctx.save();
              ctx.clip();
              ctx.drawImage(pImg, px - r, tagY - r * 2, r * 2, r * 2.4);
              ctx.restore();
              ctx.strokeStyle = isNear ? '#fde68a' : 'rgba(232,188,112,0.78)';
              ctx.lineWidth = (isNear ? 2.4 : 1.6) * camZoom;
              ctx.stroke();
              ctx.restore();
            }
            ctx.font = `700 ${Math.max(9, Math.round(10 * camZoom))}px "Inter", system-ui, sans-serif`;
            const lbl = isNear ? `[E] ${stc.name.toUpperCase()}` : stc.name.toUpperCase();
            const tw = ctx.measureText(lbl).width + 12;
            ctx.fillStyle = isNear ? 'rgba(245, 194, 107, 0.95)' : 'rgba(18, 15, 13, 0.84)';
            this._roundRect(ctx, px - tw * 0.5, tagY + 2, tw, 16, 4);
            ctx.fill();
            ctx.fillStyle = isNear ? '#16110d' : '#f3e5c8';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(lbl, px, tagY + 10);
          } else {
            const sh = LOCAL_SHIRTS[(i - 5) % LOCAL_SHIRTS.length];
            this._drawPainterlyHuman(ctx, px, py, nang, nwalk, camZoom * 0.92, sh, sh, '#242933', '#1c1816', '#cf9f7a', null);
          }
        },
      });
    }

    // Tony Khoury & Ali Haddad (on foot)
    if (inCar < 0) {
      drawList.push({
        sortY: ty,
        fn: () => {
          const px = toScreenX(tx), py = toScreenY(ty);
          this._drawPainterlyHuman(ctx, px, py, tang, twalk, camZoom * 1.06,
            HERO_STYLES.TONY.shirt, HERO_STYLES.TONY.inner, HERO_STYLES.TONY.pants,
            HERO_STYLES.TONY.hair, HERO_STYLES.TONY.skin, activeHero === 0 ? '#f5c26b' : 'rgba(245,194,107,0.35)');
          this._drawHeroTag(ctx, px, py - 39 * camZoom, 'TONY', activeHero === 0, '#f5c26b', camZoom);
        },
      });
      drawList.push({
        sortY: ay,
        fn: () => {
          const px = toScreenX(ax), py = toScreenY(ay);
          this._drawPainterlyHuman(ctx, px, py, aang, awalk, camZoom * 1.06,
            HERO_STYLES.ALI.shirt, HERO_STYLES.ALI.inner, HERO_STYLES.ALI.pants,
            HERO_STYLES.ALI.hair, HERO_STYLES.ALI.skin, activeHero === 1 ? '#86efac' : 'rgba(134,239,172,0.35)');
          this._drawHeroTag(ctx, px, py - 39 * camZoom, 'ALI', activeHero === 1, '#86efac', camZoom);
        },
      });
    }

    drawList.sort((a, b) => a.sortY - b.sortY);
    for (const item of drawList) item.fn();

    // ── 9. Smoke & Spark Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += 14 * dt;
      p.ttl -= dt;
      if (p.ttl <= 0) { this.particles.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.ttl / p.maxTtl);
      ctx.fillStyle = p.tint;
      ctx.beginPath();
      ctx.arc(toScreenX(p.x), toScreenY(p.y), p.r * camZoom, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // ── 10. Warm Streetlamp Pools (Corniche), Pier 4 Floodlights, & Sea Citadel Torches!
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    if (tod >= 1) {
      for (const py of PALM_YS) {
        const lx = toScreenX(14), ly = toScreenY(py + 16);
        if (lx < -120 || lx > W + 120 || ly < -120 || ly > H + 120) continue;
        const r = 78 * camZoom;
        const lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, r);
        lg.addColorStop(0, 'rgba(255, 198, 108, 0.36)');
        lg.addColorStop(1, 'rgba(255, 170, 70, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lx, ly, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Pier 4 towering crane sodium-vapor light spill
      const plx = toScreenX(92), ply = toScreenY(-238);
      if (plx > -200 && plx < W + 200 && ply > -200 && ply < H + 200) {
        const pr = 145 * camZoom;
        const pg = ctx.createRadialGradient(plx, ply, 4, plx, ply, pr);
        pg.addColorStop(0, 'rgba(255, 190, 95, 0.32)');
        pg.addColorStop(1, 'rgba(255, 150, 60, 0)');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(plx, ply, pr, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Sea Citadel flickering stone braziers (always lit on the jetty!)
    const torches = [[-42, 190], [-42, 220], [-20, 190], [-20, 220]];
    for (let i = 0; i < torches.length; i++) {
      const [bxw, byw] = torches[i];
      const lx = toScreenX(bxw), ly = toScreenY(byw);
      if (lx < -120 || lx > W + 120 || ly < -120 || ly > H + 120) continue;
      const flick = 0.88 + 0.12 * Math.sin(time * 9.5 + i * 2.1);
      const r = 72 * camZoom * flick;
      const tg = ctx.createRadialGradient(lx, ly, 2, lx, ly, r);
      tg.addColorStop(0, 'rgba(255, 192, 88, 0.56)');
      tg.addColorStop(0.5, 'rgba(245, 130, 48, 0.22)');
      tg.addColorStop(1, 'rgba(245, 120, 40, 0)');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.arc(lx, ly, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // ── 11. Floating Live Speech Bubbles (clamped cleanly below HUD & offset away from medallions!)
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.ttl -= dt;
      if (b.ttl <= 0) { this.bubbles.splice(i, 1); continue; }
      let bx = tx, by = ty;
      if (b.target === 'ALI') { bx = ax; by = ay; }
      const xOff = b.target === 'ALI' ? -96 : 96;
      const sxB = toScreenX(bx) + (inCar >= 0 ? xOff * 0.65 : xOff * 0.55);
      const syB = toScreenY(by) - (inCar >= 0 ? 58 : 74) * camZoom;
      this._drawSpeechBubble(ctx, sxB, syB, b.speaker, b.text, b.color, Math.min(1, b.ttl * 2.2));
    }

    // ── 12. Off-Screen Directional Golden Waypoint Arrow
    if (objDist > 26 && (obx < 40 || obx > W - 40 || oby < 80 || oby > H - 60)) {
      const dx = obx - W * 0.5;
      const dy = oby - H * 0.5;
      const ang = Math.atan2(dy, dx);
      const padX = W * 0.5 - 64;
      const padY = H * 0.5 - 98;
      const t = Math.min(Math.abs(padX / (dx || 0.001)), Math.abs(padY / (dy || 0.001)));
      const axp = W * 0.5 + dx * t;
      const ayp = H * 0.5 + dy * t;
      ctx.save();
      ctx.translate(axp, ayp);
      ctx.rotate(ang);
      ctx.fillStyle = '#f5c26b';
      ctx.strokeStyle = '#18120d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-10, -9);
      ctx.lineTo(-5, 0);
      ctx.lineTo(-10, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.font = '700 10px "Inter", system-ui, sans-serif';
      ctx.fillStyle = '#fde68a';
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.round(objDist)}m`, axp, ayp + 20);
    }

    // ── 13. Painterly Atmosphere: Floating Dust Motes, Film Grain, & Cinematic Vignette
    ctx.save();
    for (const m of this.motes) {
      const mx = ((m.x + time * m.sp) % 1) * W;
      const my = ((m.y + Math.sin(time * 0.5 + m.ph) * 0.02 + 1) % 1) * H;
      ctx.fillStyle = tod === 0 ? 'rgba(255, 214, 140, 0.24)' : 'rgba(185, 220, 245, 0.14)';
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (tod === 0) {
      const sunGrad = ctx.createLinearGradient(0, 0, W, H);
      sunGrad.addColorStop(0, 'rgba(255, 168, 76, 0.13)');
      sunGrad.addColorStop(0.55, 'rgba(255, 195, 120, 0.02)');
      sunGrad.addColorStop(1, 'rgba(16, 40, 62, 0.15)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, W, H);
    } else if (tod >= 2) {
      ctx.fillStyle = 'rgba(8, 16, 30, 0.16)';
      ctx.fillRect(0, 0, W, H);
    }
    if (this.grainPattern) {
      ctx.fillStyle = this.grainPattern;
      ctx.fillRect(0, 0, W, H);
    }
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.36, W * 0.5, H * 0.5, Math.max(W, H) * 0.76);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(8, 10, 14, 0.48)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  _drawPainterlyHuman(ctx, x, y, ang, walk, z, shirt, inner, pants, hair, skin, ringColor) {
    ctx.save();
    ctx.translate(x, y);

    if (ringColor) {
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 2.2 * z;
      ctx.beginPath();
      ctx.ellipse(0, 2 * z, 13 * z, 9 * z, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Elongated Noir directional cast shadow
    ctx.fillStyle = 'rgba(10, 7, 6, 0.42)';
    ctx.beginPath();
    ctx.ellipse(9 * z, 5 * z, 15 * z, 5.8 * z, 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(10, 7, 6, 0.35)';
    ctx.beginPath();
    ctx.ellipse(1 * z, 2 * z, 8.5 * z, 4.8 * z, 0, 0, Math.PI * 2);
    ctx.fill();

    const stride = Math.sin(walk) * 4.5 * z;
    const bob = Math.abs(Math.sin(walk)) * 2.0 * z;

    ctx.strokeStyle = '#120f0d';
    ctx.lineWidth = 1.6 * z;
    ctx.fillStyle = pants;
    ctx.beginPath();
    ctx.ellipse(-3.5 * z, -3 * z + stride * 0.6, 3.2 * z, 5.5 * z, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(3.5 * z, -3 * z - stride * 0.6, 3.2 * z, 5.5 * z, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = shirt;
    this._roundRect(ctx, -8.5 * z, -23 * z - bob, 17 * z, 17 * z, 5 * z);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = inner;
    ctx.fillRect(-2.8 * z, -22 * z - bob, 5.6 * z, 13 * z);

    const hx = Math.sin(ang) * 1.4 * z;
    const hy = -28.5 * z - bob;
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(hx, hy, 6.8 * z, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.arc(hx, hy - 1.8 * z, 6.9 * z, Math.PI * 0.92, Math.PI * 2.08);
    ctx.fill();
    ctx.restore();
  }

  _drawHeroTag(ctx, x, y, name, isActive, color, z) {
    ctx.save();
    ctx.font = `800 ${Math.max(8, Math.round(9.5 * z))}px "Inter", system-ui, sans-serif`;
    const lbl = isActive ? `★ ${name}` : name;
    const tw = ctx.measureText(lbl).width + 10;
    ctx.fillStyle = isActive ? 'rgba(18, 14, 11, 0.90)' : 'rgba(18, 14, 11, 0.60)';
    ctx.strokeStyle = isActive ? color : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = isActive ? 1.5 : 1;
    this._roundRect(ctx, x - tw * 0.5, y - 8, tw, 15, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lbl, x, y);
    ctx.restore();
  }

  _drawSpeechBubble(ctx, x, y, speaker, text, color, alpha) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.font = '500 11.5px "Inter", system-ui, sans-serif';
    const maxW = 248;
    const words = text.split(' ');
    const lines = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(test).width > maxW - 22 && cur) {
        lines.push(cur);
        cur = w;
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);

    const bw = Math.min(maxW, Math.max(126, Math.max(...lines.map(l => ctx.measureText(l).width)) + 24));
    const bh = 24 + lines.length * 15;
    const bx = Math.max(16, Math.min(this.w - bw - 16, x - bw * 0.5));
    // Strictly below top HUD bar (>= 108px) and above bottom controls strip!
    const by = Math.max(108, Math.min(this.h - bh - 76, y - bh));

    ctx.fillStyle = 'rgba(15, 12, 11, 0.93)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    this._roundRect(ctx, bx, by, bw, bh, 8);
    ctx.fill();
    ctx.stroke();

    ctx.font = '800 9px "Inter", system-ui, sans-serif';
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(speaker, bx + 11, by + 6);

    ctx.font = '500 11.5px "Inter", system-ui, sans-serif';
    ctx.fillStyle = '#f5eedc';
    lines.forEach((ln, idx) => {
      ctx.fillText(ln, bx + 11, by + 19 + idx * 15);
    });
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
