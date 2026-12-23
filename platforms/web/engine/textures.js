// Procedural PBR texture factory for THE GRAND MASQUERADE (Beirut & All of Lebanon).
// Generates crisp albedo, bump/roughness, emissive window grids, Roman Baalbek stone,
// Crusader citadel masonry, coastal asphalt highways, and glowing Arabic/English neon signs.

import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext('2d') };
}

function toTex(canvas, repeatX = 1, repeatY = 1, srgb = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export function createPBRTextures() {
  // 1. Beirut Coastal Asphalt Highway (dark wet tarmac + subtle cracks + double gold center line)
  const road = makeCanvas(512, 512);
  {
    const { ctx } = road;
    ctx.fillStyle = '#1b1d22';
    ctx.fillRect(0, 0, 512, 512);
    // Micro asphalt aggregate grain
    for (let i = 0; i < 6500; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const v = 22 + Math.floor(Math.random() * 26);
      ctx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
      ctx.fillRect(x, y, 2, 2);
    }
    // Tire wear tracks
    ctx.fillStyle = 'rgba(8, 10, 14, 0.35)';
    ctx.fillRect(80, 0, 90, 512);
    ctx.fillRect(340, 0, 90, 512);
    // Crisp white shoulder lines
    ctx.fillStyle = 'rgba(235, 240, 248, 0.82)';
    ctx.fillRect(18, 0, 8, 512);
    ctx.fillRect(486, 0, 8, 512);
    // Lebanese amber-gold dashed divider
    ctx.fillStyle = '#eab308';
    for (let y = 16; y < 512; y += 64) {
      ctx.fillRect(250, y, 12, 34);
    }
  }

  // 2. Beirut Levantine Limestone Building Facade + Warm Emissive Interior Windows
  const beirutDiff = makeCanvas(512, 512);
  const beirutEmis = makeCanvas(512, 512);
  {
    const { ctx } = beirutDiff;
    const { ctx: ectx } = beirutEmis;
    ctx.fillStyle = '#c8b69b';
    ctx.fillRect(0, 0, 512, 512);
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, 512, 512);

    // Horizontal stone bands & balcony ledges
    for (let row = 0; row < 6; row++) {
      const y = row * 85;
      ctx.fillStyle = row % 2 === 0 ? '#beaa8d' : '#cebca2';
      ctx.fillRect(0, y, 512, 85);
      ctx.fillStyle = '#8b7961';
      ctx.fillRect(0, y + 76, 512, 9);
      // Warm cornice highlight
      ctx.fillStyle = '#dfd1bc';
      ctx.fillRect(0, y + 73, 512, 3);

      // 4 Levantine arched windows per floor
      for (let col = 0; col < 4; col++) {
        const wx = 26 + col * 124;
        const wy = y + 14;
        const ww = 72;
        const wh = 54;
        // Dark iron frame
        ctx.fillStyle = '#1e222b';
        ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
        // Lit vs unlit apartments
        const lit = ((row * 7 + col * 13) % 5) !== 0;
        if (lit) {
          const warm = (row + col) % 3 === 0 ? '#ffb85c' : (row + col) % 3 === 1 ? '#ffd89b' : '#7dd3fc';
          ctx.fillStyle = warm;
          ctx.fillRect(wx, wy, ww, wh);
          ectx.fillStyle = warm;
          ectx.fillRect(wx + 3, wy + 3, ww - 6, wh - 6);
        } else {
          ctx.fillStyle = '#171c26';
          ctx.fillRect(wx, wy, ww, wh);
        }
        // French balcony railing bars
        ctx.fillStyle = 'rgba(20, 22, 28, 0.72)';
        ctx.fillRect(wx - 6, wy + wh - 16, ww + 12, 4);
        for (let b = 0; b < 7; b++) {
          ctx.fillRect(wx - 4 + b * 12, wy + wh - 14, 2, 16);
        }
      }
    }
  }

  // 3. Eliya Citadel Obsidian & Gold Luxury Glass Skyscraper
  const glassDiff = makeCanvas(512, 512);
  const glassEmis = makeCanvas(512, 512);
  {
    const { ctx } = glassDiff;
    const { ctx: ectx } = glassEmis;
    ctx.fillStyle = '#0e1624';
    ctx.fillRect(0, 0, 512, 512);
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, 512, 512);

    for (let r = 0; r < 10; r++) {
      const y = r * 51;
      // Sleek gold architectural mullion strip
      ctx.fillStyle = '#c89b3c';
      ctx.fillRect(0, y, 512, 4);
      if (r % 3 === 0) {
        ectx.fillStyle = '#d97706';
        ectx.fillRect(0, y, 512, 3);
      }
      for (let c = 0; c < 8; c++) {
        const x = c * 64;
        ctx.fillStyle = '#152238';
        ctx.fillRect(x + 3, y + 6, 58, 42);
        const lit = ((r * 11 + c * 5) % 4) !== 0;
        if (lit) {
          const col = (r + c) % 4 === 0 ? '#f59e0b' : '#38bdf8';
          ectx.fillStyle = col;
          ectx.globalAlpha = 0.55;
          ectx.fillRect(x + 8, y + 12, 48, 30);
          ectx.globalAlpha = 1.0;
        }
      }
    }
  }

  // 4. Baalbek Roman Fluted Travertine Sandstone
  const roman = makeCanvas(512, 512);
  {
    const { ctx } = roman;
    ctx.fillStyle = '#c99762';
    ctx.fillRect(0, 0, 512, 512);
    // Vertical Corinthian column fluting
    for (let x = 0; x < 512; x += 32) {
      const g = ctx.createLinearGradient(x, 0, x + 32, 0);
      g.addColorStop(0, '#9a6b3d');
      g.addColorStop(0.25, '#ddb07b');
      g.addColorStop(0.55, '#c7935b');
      g.addColorStop(0.85, '#8c5d33');
      g.addColorStop(1, '#d8aa74');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, 32, 512);
    }
    // Stone weathering cracks
    ctx.fillStyle = 'rgba(65, 38, 18, 0.28)';
    for (let y = 0; y < 512; y += 128) ctx.fillRect(0, y, 512, 3);
  }

  // 5. Crusader Fortress Ashlar Stone (Byblos / Tripoli / Sidon Sea Castle)
  const castle = makeCanvas(512, 512);
  {
    const { ctx } = castle;
    ctx.fillStyle = '#9a8b74';
    ctx.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 10; row++) {
      const y = row * 51;
      const offset = (row % 2) * 44;
      for (let col = -1; col < 7; col++) {
        const x = col * 88 + offset;
        const shade = 148 + ((row * 17 + col * 29) % 34);
        ctx.fillStyle = `rgb(${shade + 12}, ${shade}, ${shade - 18})`;
        ctx.fillRect(x + 3, y + 3, 82, 45);
        ctx.strokeStyle = 'rgba(42, 34, 24, 0.65)';
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 2, y + 2, 84, 47);
      }
    }
  }

  return {
    road: toTex(road.c, 1, 22, true),
    beirutDiff: toTex(beirutDiff.c, 1, 1, true),
    beirutEmis: toTex(beirutEmis.c, 1, 1, true),
    glassDiff: toTex(glassDiff.c, 1, 2, true),
    glassEmis: toTex(glassEmis.c, 1, 2, true),
    roman: toTex(roman.c, 1, 1, true),
    castle: toTex(castle.c, 2, 2, true),
  };
}

// Glowing Neon Signboard generator for authentic Beirut landmarks
export function createNeonSignTexture(title, subtitle, borderColor = '#fbbf24', bg = '#120814') {
  const { c, ctx } = makeCanvas(512, 160);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 140);

  ctx.shadowColor = borderColor;
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 66);

  ctx.shadowBlur = 10;
  ctx.fillStyle = borderColor;
  ctx.font = '700 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(subtitle, 256, 118);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
