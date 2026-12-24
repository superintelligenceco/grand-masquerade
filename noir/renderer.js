// THE GRAND MASQUERADE — Hand-Painted 2.5D Isometric Mediterranean Noir Renderer
// Renders live Blood WASM world state with bespoke painted isometric buildings,
// vehicles, Raouche Pigeon Rocks, dynamic headlights, shadows, & floating speech bubbles.

const PX_PER_M = 12.5; // Crisp world scale (1 meter = 12.5 logical px at zoom 1.0)

// Y-sorted painted architectural landmarks & foliage aligned 1:1 with src/noir_sim.blood colliders
const WORLD_PROPS = [
  // Raouche Pigeon Rocks floating in the Mediterranean sea west of Café Al-Manara!
  { kind: 'iso_raouche', x: -78, y: 34, w: 460, h: 410, anchorY: 0.72, shadow: false, sea: true },

  // Café Al-Manara & Raouche Waterfront District
  { kind: 'iso_cafe',    x: 98,  y: 14, w: 390, h: 415, anchorY: 0.80, label: 'CAFÉ AL-MANARA' },
  { kind: 'iso_villa',   x: 144, y: 10, w: 375, h: 440, anchorY: 0.82 },
  { kind: 'iso_villa',   x: 194, y: 16, w: 390, h: 455, anchorY: 0.82 },
  { kind: 'iso_villa',   x: 108, y: 88, w: 375, h: 440, anchorY: 0.82 },
  { kind: 'iso_villa',   x: 158, y: 92, w: 390, h: 455, anchorY: 0.82 },

  // Gemmayzeh Heritage District & Karim's Tailor Shop
  { kind: 'iso_villa',   x: 104, y: -62,  w: 380, h: 445, anchorY: 0.82 },
  { kind: 'iso_villa',   x: 156, y: -58,  w: 370, h: 435, anchorY: 0.82 },
  { kind: 'iso_villa',   x: 206, y: -66,  w: 385, h: 450, anchorY: 0.82 },
  { kind: 'iso_tailor',  x: 174, y: -110, w: 325, h: 420, anchorY: 0.82, label: 'KARIM’S TAILOR SHOP' },
  { kind: 'iso_villa',   x: 106, y: -158, w: 380, h: 445, anchorY: 0.82 },
  { kind: 'iso_villa',   x: 158, y: -160, w: 385, h: 450, anchorY: 0.82 },
  { kind: 'iso_villa',   x: 208, y: -152, w: 380, h: 445, anchorY: 0.82 },

  // Beirut Port Pier 4 Industrial Depot
  { kind: 'iso_pier4',   x: 138, y: -252, w: 465, h: 500, anchorY: 0.79, label: 'PORT PIER 4 • 44-B' },
  { kind: 'iso_pier4',   x: 194, y: -242, w: 430, h: 465, anchorY: 0.79 },
  { kind: 'iso_villa',   x: 108, y: -296, w: 365, h: 425, anchorY: 0.82 },

  // Jounieh Cliffside Villa (Eliya Goldratt's Estate)
  { kind: 'iso_jounieh', x: 168, y: -372, w: 485, h: 445, anchorY: 0.80, label: 'GOLDRATT’S JOUNIEH VILLA' },
  { kind: 'iso_villa',   x: 106, y: -396, w: 365, h: 425, anchorY: 0.82 },
  { kind: 'iso_jounieh', x: 224, y: -356, w: 440, h: 405, anchorY: 0.80 },

  // Ancient Sea Citadel Fortress Keep (South Jetty Climax!)
  { kind: 'iso_citadel', x: -86, y: 204,  w: 510, h: 515, anchorY: 0.78, label: 'ANCIENT SEA CITADEL' },
  { kind: 'iso_villa',   x: 106, y: 166,  w: 375, h: 440, anchorY: 0.82 },
  { kind: 'iso_villa',   x: 156, y: 228,  w: 380, h: 445, anchorY: 0.82 },
];

// Corniche Boulevard Palms & Coastal Streetlamps
const PALM_YS = [-380, -330, -280, -220, -170, -120, -70, -20, 12, 56, 98, 146, 180, 236];
for (const py of PALM_YS) {
  WORLD_PROPS.push({ kind: 'iso_palm', x: -4.5, y: py, w: 122, h: 182, anchorY: 0.88 });
}
// Extra palms around Café terrace & Jounieh courtyard
WORLD_PROPS.push({ kind: 'iso_palm', x: 74,  y: 62,   w: 118, h: 176, anchorY: 0.88 });
WORLD_PROPS.push({ kind: 'iso_palm', x: 122, y: 58,   w: 118, h: 176, anchorY: 0.88 });
WORLD_PROPS.push({ kind: 'iso_palm', x: 122, y: -332, w: 124, h: 184, anchorY: 0.88 });
WORLD_PROPS.push({ kind: 'iso_palm', x: 124, y: -378, w: 120, h: 178, anchorY: 0.88 });

const NPC_STYLES = {
  0: { name: 'Uncle Fadi',      shirt: '#f4efe6', pants: '#3e2c22', accent: '#6d452c', hair: '#d4d4d8', skin: '#cfa07a', portrait: 'portrait_fadi' },
  1: { name: 'Eliya Goldratt',  shirt: '#efe7d2', pants: '#ded3b8', accent: '#c9a455', hair: '#9ca3af', skin: '#d8ae88', portrait: 'portrait_goldratt' },
  2: { name: 'Nadia Haddad',    shirt: '#b84c2e', pants: '#232836', accent: '#f3d8b6', hair: '#1d1816', skin: '#d7a882', portrait: 'portrait_nadia' },
  3: { name: 'Capt. Tariq',     shirt: '#1d3251', pants: '#132035', accent: '#e5b856', hair: '#737985', skin: '#c89872', portrait: 'portrait_tariq' },
  4: { name: 'Karim the Tailor',shirt: '#373b44', pants: '#1f232b', accent: '#f0c84b', hair: '#6b7280', skin: '#cf9e78', portrait: 'portrait_karim' },
};

const HERO_STYLES = {
  TONY: { name: 'Tony', shirt: '#1f3654', inner: '#f3efe6', pants: '#1b2029', hair: '#181412', skin: '#d5a37b', halo: '#f5c26b' },
  ALI:  { name: 'Ali',  shirt: '#697a58', inner: '#899a74', pants: '#232722', hair: '#151513', skin: '#cf9b74', halo: '#86efac' },
};

const LOCAL_SHIRTS = ['#d4a373', '#4a6b82', '#9b4d3e', '#5a725a', '#c9b79c', '#3d4859', '#b56576', '#6d597a', '#b08968', '#457b9d'];

const ASSET_MANIFEST = {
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
    this.loaded = false;
    this.skids = [];
    this.particles = [];
    this.bubbles = []; // { target: 'TONY'|'ALI'|number, speaker, text, color, ttl, maxTtl }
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
      id.data[i + 3] = 16;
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
        done++;
        if (onProgress) onProgress(done / entries.length);
        resolve();
      };
      img.onerror = () => { done++; resolve(); };
      img.src = url + '?v=31';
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
    // Replace existing bubble for same target so bubbles never stack awkwardly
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
    this.skids.push({ x1, y1, x2, y2, alpha: 0.45 });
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

    const camZoom = Math.max(0.58, Math.min(1.22, st[13] || 1.0));
    const scale = PX_PER_M * camZoom * (W < 700 ? 0.82 : 1.0);
    const sx = (Math.random() - 0.5) * shake * 14;
    const sy = (Math.random() - 0.5) * shake * 14;
    const camX = st[11] + sx / scale;
    const camY = st[12] + sy / scale;

    // World -> Screen transform (clean 2.5D top-down-oblique with 0.86 vertical foreshortening!)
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

    // ── 1. Base Earth / Warm Mediterranean Limestone Ground
    const groundPalette = [
      { earth: '#8a6c4c', sea0: '#16455b', sea1: '#236678', sun: '#f5a64b', road: '#3a3533', prom: '#c9a97c' }, // 0: Golden Sunset
      { earth: '#574a44', sea0: '#102940', sea1: '#1c4461', sun: '#e3894c', road: '#2b292d', prom: '#8a7a69' }, // 1: Harbor Twilight
      { earth: '#333036', sea0: '#0a1829', sea1: '#122940', sun: '#7fb3d5', road: '#1e1f26', prom: '#595452' }, // 2: Beirut Midnight
      { earth: '#373b42', sea0: '#0d2233', sea1: '#173a4f', sun: '#9ad3e6', road: '#22262e', prom: '#6a6966' }, // 3: Citadel Moonlight
    ][tod] || { earth: '#8a6c4c', sea0: '#16455b', sea1: '#236678', sun: '#f5a64b', road: '#3a3533', prom: '#c9a97c' };

    ctx.fillStyle = groundPalette.earth;
    ctx.fillRect(0, 0, W, H);

    // Subtle painted limestone block grid across urban ground
    ctx.save();
    ctx.strokeStyle = tod >= 2 ? 'rgba(255,240,210,0.035)' : 'rgba(60,36,16,0.08)';
    ctx.lineWidth = 1;
    const gridStep = 14;
    const gx0 = Math.floor((camX - W / scale) / gridStep) * gridStep;
    const gx1 = camX + W / scale;
    const gy0 = Math.floor((camY - H / (scale * Y_SQUASH)) / gridStep) * gridStep;
    const gy1 = camY + H / (scale * Y_SQUASH);
    ctx.beginPath();
    for (let x = Math.max(16, gx0); x <= gx1; x += gridStep) {
      const sxp = toScreenX(x);
      ctx.moveTo(sxp, 0); ctx.lineTo(sxp, H);
    }
    for (let y = gy0; y <= gy1; y += gridStep) {
      const syp = toScreenY(y);
      ctx.moveTo(toScreenX(16), syp); ctx.lineTo(W, syp);
    }
    ctx.stroke();
    ctx.restore();

    // ── 2. Shimmering Painterly Mediterranean Sea (x < -12)
    const seaEdgeX = toScreenX(-12);
    if (seaEdgeX > 0) {
      const seaGrad = ctx.createLinearGradient(0, 0, Math.max(1, seaEdgeX), 0);
      seaGrad.addColorStop(0, groundPalette.sea0);
      seaGrad.addColorStop(0.72, groundPalette.sea1);
      seaGrad.addColorStop(1, tod === 0 ? '#2f7a85' : '#1b475e');
      ctx.fillStyle = seaGrad;
      ctx.fillRect(0, 0, seaEdgeX + 2, H);

      // Animated painterly wave brushstrokes & golden/moonlit shimmer
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, seaEdgeX, H);
      ctx.clip();
      for (let i = 0; i < 48; i++) {
        const wy = Math.floor((camY - 95) / 14) * 14 + i * 7.5;
        const syw = toScreenY(wy);
        if (syw < -20 || syw > H + 20) continue;
        const wxBase = -25 - ((i * 37) % 115) + Math.sin(time * 0.9 + i * 1.3) * 6;
        const sxw = toScreenX(wxBase);
        const wLen = (18 + (i % 5) * 9) * camZoom;
        ctx.strokeStyle = i % 3 === 0
          ? (tod === 0 ? 'rgba(255, 198, 112, 0.28)' : 'rgba(175, 225, 245, 0.16)')
          : 'rgba(255, 255, 255, 0.10)';
        ctx.lineWidth = 2.2 * camZoom;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sxw, syw);
        ctx.lineTo(sxw + wLen, syw + Math.sin(time + i) * 1.5);
        ctx.stroke();
      }
      // Rolling white foam along seawall
      for (let k = 0; k < 2; k++) {
        const waveOff = Math.sin(time * 1.8 + k * 2.1) * 3.5;
        ctx.strokeStyle = k === 0 ? 'rgba(245,248,255,0.42)' : 'rgba(220,242,255,0.22)';
        ctx.lineWidth = (3.5 - k) * camZoom;
        ctx.beginPath();
        ctx.moveTo(seaEdgeX - (5 + k * 7) * camZoom + waveOff, 0);
        ctx.lineTo(seaEdgeX - (5 + k * 7) * camZoom + waveOff, H);
        ctx.stroke();
      }
      ctx.restore();
    }

    // ── 3. Ancient Sea Citadel Stone Causeway & Courtyard Jetty (x: -112..-12, y: 186..224)
    const drawRectWorld = (x0, y0, x1, y1, fill, stroke = null, lw = 2) => {
      const px0 = toScreenX(x0), py0 = toScreenY(y0);
      const px1 = toScreenX(x1), py1 = toScreenY(y1);
      if (px1 < -40 || px0 > W + 40 || py1 < -40 || py0 > H + 40) return;
      ctx.fillStyle = fill;
      ctx.fillRect(px0, py0, px1 - px0, py1 - py0);
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw * camZoom;
        ctx.strokeRect(px0, py0, px1 - px0, py1 - py0);
      }
    };
    drawRectWorld(-112, 184, -10, 226, tod >= 2 ? '#59534b' : '#b7976c', '#2a221c', 2.5);
    drawRectWorld(-106, 190, -12, 220, tod >= 2 ? '#6b6359' : '#c9aa7d', 'rgba(255,220,160,0.18)', 1.5);

    // ── 4. Corniche Limestone Seawall Promenade (x: -12..+16)
    drawRectWorld(-12, -430, 16, 290, groundPalette.prom);
    // Seawall coping & cast-iron railing edge
    ctx.strokeStyle = '#2c221b';
    ctx.lineWidth = 3.5 * camZoom;
    ctx.beginPath();
    ctx.moveTo(toScreenX(-11.5), toScreenY(-430));
    ctx.lineTo(toScreenX(-11.5), toScreenY(184));
    ctx.moveTo(toScreenX(-11.5), toScreenY(226));
    ctx.lineTo(toScreenX(-11.5), toScreenY(290));
    ctx.stroke();

    // ── 5. Asphalt Boulevards & East Beirut Cross-Streets
    // Main Corniche 2-lane highway (x: 16..64)
    drawRectWorld(16, -420, 64, 280, groundPalette.road, 'rgba(255,235,200,0.14)', 2);
    // Café Al-Manara East Square & Veranda Mosaic Courtyard (x: 64..130, y: 22..64)
    drawRectWorld(64, 22, 134, 66, tod >= 2 ? '#615447' : '#d2b285', 'rgba(80,45,20,0.35)', 2);
    // Gemmayzeh Artisan Alley (x: 64..195, y: -132..-88)
    drawRectWorld(64, -132, 195, -88, groundPalette.road, 'rgba(255,225,180,0.12)', 1.5);
    // Beirut Port Pier 4 Apron (x: 64..185, y: -270..-218)
    drawRectWorld(64, -270, 185, -218, tod >= 2 ? '#272a30' : '#4a4745', 'rgba(240,185,95,0.2)', 2);
    // Jounieh Cliffside Villa Courtyard (x: 64..195, y: -386..-332)
    drawRectWorld(64, -386, 195, -332, tod >= 2 ? '#595047' : '#c6aa85', 'rgba(250,220,160,0.22)', 2);
    // Citadel Access Road (x: 16..135, y: 186..224)
    drawRectWorld(16, 186, 135, 224, groundPalette.road);

    // Center dashed golden-cream boulevard lane stripe
    ctx.save();
    ctx.strokeStyle = tod >= 2 ? 'rgba(245, 200, 115, 0.55)' : 'rgba(250, 232, 185, 0.65)';
    ctx.lineWidth = 2.4 * camZoom;
    ctx.setLineDash([18 * camZoom, 16 * camZoom]);
    ctx.beginPath();
    ctx.moveTo(toScreenX(40), toScreenY(-415));
    ctx.lineTo(toScreenX(40), toScreenY(275));
    ctx.stroke();
    ctx.restore();

    // Zebra crosswalks at key districts
    const drawCrosswalk = (cy) => {
      ctx.fillStyle = 'rgba(245, 236, 215, 0.42)';
      for (let sxw = 20; sxw <= 58; sxw += 5.5) {
        drawRectWorld(sxw, cy - 3.2, sxw + 2.8, cy + 3.2, 'rgba(245,236,215,0.36)');
      }
    };
    drawCrosswalk(44);
    drawCrosswalk(-110);
    drawCrosswalk(-244);
    drawCrosswalk(-358);
    drawCrosswalk(205);

    // Café Al-Manara cozy veranda bistro tables & warm Edison glow
    const cafeTables = [[74, 34], [86, 40], [74, 50], [92, 50], [104, 42]];
    for (const [txw, tyw] of cafeTables) {
      const px = toScreenX(txw), py = toScreenY(tyw);
      if (px < -40 || px > W + 40 || py < -40 || py > H + 40) continue;
      // Soft table shadow
      ctx.fillStyle = 'rgba(20, 12, 8, 0.32)';
      ctx.beginPath();
      ctx.ellipse(px + 4 * camZoom, py + 4 * camZoom, 13 * camZoom, 10 * camZoom, 0, 0, Math.PI * 2);
      ctx.fill();
      // Wrought-iron round table top
      ctx.fillStyle = '#3c2a1e';
      ctx.strokeStyle = '#d4a65a';
      ctx.lineWidth = 1.6 * camZoom;
      ctx.beginPath();
      ctx.ellipse(px, py, 12 * camZoom, 10 * camZoom, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Tiny brass coffee pot / lantern candle glow
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(px, py - 1 * camZoom, 2.6 * camZoom, 0, Math.PI * 2);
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
      const rad = (24 + pulse * 14) * camZoom;
      const g = ctx.createRadialGradient(obx, oby, 2, obx, oby, rad * 1.5);
      g.addColorStop(0, 'rgba(250, 204, 105, 0.55)');
      g.addColorStop(0.6, 'rgba(245, 168, 65, 0.18)');
      g.addColorStop(1, 'rgba(245, 168, 65, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(obx, oby, rad * 1.5, rad * 1.25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(253, 224, 130, ${0.6 + pulse * 0.35})`;
      ctx.lineWidth = 2.2 * camZoom;
      ctx.beginPath();
      ctx.ellipse(obx, oby, rad, rad * 0.82, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // ── 8. Build Unified Y-Sorted Render List (Buildings, Palms, Vehicles, Tony, Ali, NPCs)
    const drawList = [];

    // Painted Isometric Props & Buildings
    for (const p of WORLD_PROPS) {
      const px = toScreenX(p.x);
      const py = toScreenY(p.y);
      const sw = p.w * camZoom * (W < 700 ? 0.82 : 1.0);
      const sh = p.h * camZoom * (W < 700 ? 0.82 : 1.0);
      if (px + sw < -100 || px - sw > W + 100 || py + sh < -100 || py - sh > H + 140) continue;
      // Slight transparency if Tony/Ali walk directly behind a tall building
      const activeX = activeHero === 0 ? tx : ax;
      const activeY = activeHero === 0 ? ty : ay;
      const behind = !p.sea && p.kind !== 'iso_palm'
        && Math.abs(activeX - p.x) < 16
        && activeY < p.y - 2 && activeY > p.y - 28;
      drawList.push({
        sortY: p.sea ? -9999 : p.y,
        fn: () => {
          const img = this.images[p.kind];
          if (!img) return;
          ctx.save();
          // Grounded directional golden-hour cast shadow
          if (p.shadow !== false) {
            ctx.fillStyle = tod >= 2 ? 'rgba(6, 10, 18, 0.45)' : 'rgba(25, 18, 12, 0.30)';
            ctx.beginPath();
            ctx.ellipse(px + sw * 0.08, py + sh * 0.03, sw * 0.40, sh * 0.16, -0.15, 0, Math.PI * 2);
            ctx.fill();
          }
          if (behind) ctx.globalAlpha = 0.68;
          ctx.drawImage(img, px - sw * 0.5, py - sh * p.anchorY, sw, sh);
          // Optional subtle warm landmark brass plaque
          if (p.label) {
            ctx.globalAlpha = 0.92;
            ctx.font = `700 ${Math.max(9, Math.round(10.5 * camZoom))}px "Inter", system-ui, sans-serif`;
            const tw = ctx.measureText(p.label).width + 14;
            const ly = py - sh * p.anchorY - 8;
            ctx.fillStyle = 'rgba(18, 14, 12, 0.82)';
            ctx.strokeStyle = 'rgba(235, 186, 104, 0.65)';
            ctx.lineWidth = 1;
            this._roundRect(ctx, px - tw * 0.5, ly - 10, tw, 19, 4);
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

          // Highlight ring if player can hop into this car
          if (isNearCar) {
            ctx.strokeStyle = 'rgba(245, 194, 107, 0.85)';
            ctx.lineWidth = 2.2 * camZoom;
            ctx.beginPath();
            ctx.ellipse(0, 0, vh * 0.62, vh * 0.52, 0, 0, Math.PI * 2);
            ctx.stroke();
          }

          // Volumetric Headlight Cones (glow brightly at twilight/night, subtle at sunset)
          const headAlpha = tod === 0 ? 0.14 : (tod === 1 ? 0.34 : 0.46);
          ctx.save();
          ctx.rotate(cang);
          const hg = ctx.createLinearGradient(0, -vh * 0.42, 0, -vh * 2.55);
          hg.addColorStop(0, `rgba(255, 232, 175, ${headAlpha})`);
          hg.addColorStop(1, 'rgba(255, 232, 175, 0)');
          ctx.fillStyle = hg;
          ctx.beginPath();
          ctx.moveTo(-vw * 0.38, -vh * 0.42);
          ctx.lineTo(-vw * 1.15, -vh * 2.55);
          ctx.lineTo(vw * 1.15, -vh * 2.55);
          ctx.lineTo(vw * 0.38, -vh * 0.42);
          ctx.closePath();
          ctx.fill();

          // Grounded directional drop shadow
          ctx.fillStyle = 'rgba(10, 8, 8, 0.46)';
          this._roundRect(ctx, -vw * 0.48 + 5 * camZoom, -vh * 0.46 + 6 * camZoom, vw * 0.96, vh * 0.94, 8 * camZoom);
          ctx.fill();

          // Painted vehicle sprite
          if (img) {
            ctx.drawImage(img, -vw * 0.5, -vh * 0.5, vw, vh);
          }

          // Crimson brake-light glow
          if (cbrake > 0.25 && ckind !== 3) {
            ctx.fillStyle = 'rgba(255, 52, 48, 0.85)';
            ctx.beginPath();
            ctx.arc(-vw * 0.30, vh * 0.45, 4.5 * camZoom, 0, Math.PI * 2);
            ctx.arc(vw * 0.30, vh * 0.45, 4.5 * camZoom, 0, Math.PI * 2);
            ctx.fill();
          }

          // Darak flashing red/blue police siren pool!
          if (ckind === 3 && (wanted > 0 || cbrake > 0.5)) {
            const flash = Math.sin(time * 16 + i) > 0;
            const sg = ctx.createRadialGradient(flash ? -6 : 6, 0, 1, flash ? -6 : 6, 0, 56 * camZoom);
            sg.addColorStop(0, flash ? 'rgba(239, 68, 68, 0.75)' : 'rgba(59, 130, 246, 0.75)');
            sg.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = sg;
            ctx.beginPath();
            ctx.arc(flash ? -6 : 6, 0, 56 * camZoom, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();

          // Subtle "TONY & ALI" badge when inside the car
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
            // Floating portrait medallion + name tag for named story cast!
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
              ctx.strokeStyle = isNear ? '#fde68a' : 'rgba(232,188,112,0.75)';
              ctx.lineWidth = (isNear ? 2.4 : 1.6) * camZoom;
              ctx.stroke();
              ctx.restore();
            }
            ctx.font = `700 ${Math.max(9, Math.round(10 * camZoom))}px "Inter", system-ui, sans-serif`;
            const lbl = isNear ? `[E] ${stc.name.toUpperCase()}` : stc.name.toUpperCase();
            const tw = ctx.measureText(lbl).width + 12;
            ctx.fillStyle = isNear ? 'rgba(245, 194, 107, 0.95)' : 'rgba(18, 15, 13, 0.80)';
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

    // Tony Khoury & Ali Haddad (when on foot!)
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

    // Sort & execute all Y-sorted scene objects!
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

    // ── 10. Warm Streetlamp Pools along Corniche Promenade (at Dusk / Night)
    if (tod >= 1) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (const py of PALM_YS) {
        const lx = toScreenX(14), ly = toScreenY(py + 16);
        if (lx < -120 || lx > W + 120 || ly < -120 || ly > H + 120) continue;
        const r = 74 * camZoom;
        const lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, r);
        lg.addColorStop(0, 'rgba(255, 198, 108, 0.36)');
        lg.addColorStop(1, 'rgba(255, 170, 70, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lx, ly, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // ── 11. Floating Live Speech Bubbles above Tony & Ali!
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.ttl -= dt;
      if (b.ttl <= 0) { this.bubbles.splice(i, 1); continue; }
      let bx = tx, by = ty;
      if (b.target === 'ALI') { bx = ax; by = ay; }
      const sxB = toScreenX(bx) + (b.target === 'ALI' && inCar >= 0 ? 58 : (b.target === 'TONY' && inCar >= 0 ? -58 : 0));
      const syB = toScreenY(by) - (inCar >= 0 ? 56 : 62) * camZoom;
      this._drawSpeechBubble(ctx, sxB, syB, b.speaker, b.text, b.color, Math.min(1, b.ttl * 2.2));
    }

    // ── 12. Off-Screen Directional Golden Waypoint Arrow (so player ALWAYS knows where to go!)
    if (objDist > 26 && (obx < 40 || obx > W - 40 || oby < 70 || oby > H - 60)) {
      const dx = obx - W * 0.5;
      const dy = oby - H * 0.5;
      const ang = Math.atan2(dy, dx);
      const padX = W * 0.5 - 64;
      const padY = H * 0.5 - 92;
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

    // ── 13. Painterly Atmosphere: Floating Dust Motes, Film Grain, & Noir Vignette
    ctx.save();
    for (const m of this.motes) {
      const mx = ((m.x + time * m.sp) % 1) * W;
      const my = ((m.y + Math.sin(time * 0.5 + m.ph) * 0.02 + 1) % 1) * H;
      ctx.fillStyle = tod === 0 ? 'rgba(255, 214, 140, 0.24)' : 'rgba(185, 220, 245, 0.14)';
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Subtle Disco Elysium warm/cool atmospheric tint
    if (tod === 0) {
      const sunGrad = ctx.createLinearGradient(0, 0, W, H);
      sunGrad.addColorStop(0, 'rgba(255, 168, 76, 0.14)');
      sunGrad.addColorStop(0.55, 'rgba(255, 195, 120, 0.02)');
      sunGrad.addColorStop(1, 'rgba(16, 40, 62, 0.16)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, W, H);
    } else if (tod >= 2) {
      ctx.fillStyle = 'rgba(8, 16, 30, 0.22)';
      ctx.fillRect(0, 0, W, H);
    }
    // Subtle oil-canvas grain
    if (this.grainPattern) {
      ctx.fillStyle = this.grainPattern;
      ctx.fillRect(0, 0, W, H);
    }
    // Cinematic vignette
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.34, W * 0.5, H * 0.5, Math.max(W, H) * 0.74);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(8, 10, 14, 0.52)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  _drawPainterlyHuman(ctx, x, y, ang, walk, z, shirt, inner, pants, hair, skin, ringColor) {
    ctx.save();
    ctx.translate(x, y);

    // Active / interactive ground ring
    if (ringColor) {
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 2.2 * z;
      ctx.beginPath();
      ctx.ellipse(0, 2 * z, 13 * z, 9 * z, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Soft grounded shadow
    ctx.fillStyle = 'rgba(12, 9, 7, 0.42)';
    ctx.beginPath();
    ctx.ellipse(3 * z, 3 * z, 10 * z, 6.5 * z, 0, 0, Math.PI * 2);
    ctx.fill();

    const stride = Math.sin(walk) * 4.5 * z;
    const bob = Math.abs(Math.sin(walk)) * 2.0 * z;

    // Legs (inked stride)
    ctx.strokeStyle = '#120f0d';
    ctx.lineWidth = 1.6 * z;
    ctx.fillStyle = pants;
    ctx.beginPath();
    ctx.ellipse(-3.5 * z, -3 * z + stride * 0.6, 3.2 * z, 5.5 * z, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(3.5 * z, -3 * z - stride * 0.6, 3.2 * z, 5.5 * z, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Torso (painterly jacket/shirt with crisp ink contour)
    ctx.fillStyle = shirt;
    this._roundRect(ctx, -8.5 * z, -23 * z - bob, 17 * z, 17 * z, 5 * z);
    ctx.fill();
    ctx.stroke();
    // Open collar / inner tee strip
    ctx.fillStyle = inner;
    ctx.fillRect(-2.8 * z, -22 * z - bob, 5.6 * z, 13 * z);

    // Head with Mediterranean olive skin + dark hair
    const hx = Math.sin(ang) * 1.4 * z;
    const hy = -28.5 * z - bob;
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(hx, hy, 6.8 * z, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hair cap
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
    ctx.fillStyle = isActive ? 'rgba(20, 15, 11, 0.90)' : 'rgba(20, 15, 11, 0.58)';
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
    ctx.font = '600 11.5px "Inter", system-ui, sans-serif';
    const maxW = 240;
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

    const bw = Math.min(maxW, Math.max(120, Math.max(...lines.map(l => ctx.measureText(l).width)) + 24));
    const bh = 22 + lines.length * 15;
    const bx = Math.max(14, Math.min(this.w - bw - 14, x - bw * 0.5));
    const by = Math.max(66, y - bh);

    ctx.fillStyle = 'rgba(16, 13, 12, 0.92)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    this._roundRect(ctx, bx, by, bw, bh, 8);
    ctx.fill();
    ctx.stroke();

    // Speaker header
    ctx.font = '800 9.5px "Inter", system-ui, sans-serif';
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
