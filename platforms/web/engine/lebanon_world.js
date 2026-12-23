// THE GRAND MASQUERADE — Seamless 3D Open-World Lebanon Builder
// Continuous coastline, custom GLSL Mediterranean Sea, Physical Sky + PMREM reflections,
// Mount Lebanon peaks, Bekaa Valley, connected asphalt highways, and all 11 iconic landmarks.

import * as THREE from 'three';
import { Sky } from '../vendor/objects/Sky.js';
import { createPBRTextures, createNeonSignTexture } from './textures.js';

export const REGIONS = [
  {
    id: 0, name: 'BEIRUT', subtitle: 'Corniche • Raouche • Palace of Justice',
    act: 1, x: -75, z: 30, radius: 175, faction: 'DARAK & HARBOR CARTEL',
    unlockWeapon: 2, accent: '#f59e0b', mapX: 0.34, mapY: 0.48,
  },
  {
    id: 1, name: 'JOUNIEH BAY', subtitle: 'Coastal Marina & Teleferique',
    act: 2, x: -55, z: -215, radius: 135, faction: 'HARBOR CARTEL',
    unlockWeapon: 3, accent: '#38bdf8', mapX: 0.39, mapY: 0.36,
  },
  {
    id: 2, name: 'BYBLOS', subtitle: 'Ancient Crusader Citadel & Cove',
    act: 2, x: -42, z: -435, radius: 125, faction: 'HARBOR CARTEL',
    unlockWeapon: 4, accent: '#fb923c', mapX: 0.43, mapY: 0.27,
  },
  {
    id: 3, name: 'TRIPOLI', subtitle: 'Northern Port & St-Gilles Citadel',
    act: 2, x: -18, z: -690, radius: 150, faction: 'HARBOR CARTEL HQ',
    unlockWeapon: 5, accent: '#22d3ee', mapX: 0.49, mapY: 0.16,
  },
  {
    id: 4, name: 'ZAHLE', subtitle: 'Mount Lebanon Pine Pass & Berdawni',
    act: 2, x: 255, z: 15, radius: 135, faction: 'BEKAA SYNDICATE',
    unlockWeapon: 6, accent: '#a3e635', mapX: 0.62, mapY: 0.50,
  },
  {
    id: 5, name: 'BAALBEK', subtitle: 'Temple of Jupiter • Bekaa Stronghold',
    act: 2, x: 465, z: -265, radius: 155, faction: 'BEKAA SYNDICATE HQ',
    unlockWeapon: 7, accent: '#f97316', mapX: 0.78, mapY: 0.33,
  },
  {
    id: 6, name: 'NORTHERN BORDER', subtitle: 'Akkar Crossing & Searchlight Ridge',
    act: 3, x: 165, z: -915, radius: 155, faction: 'ARMORED BORDER CONVOY',
    unlockWeapon: 8, accent: '#ef4444', mapX: 0.64, mapY: 0.06,
  },
  {
    id: 7, name: 'EASTERN BORDER', subtitle: 'Masnaa Mountain Checkpoint',
    act: 3, x: 565, z: 105, radius: 150, faction: 'SYNDICATE SMUGGLERS',
    unlockWeapon: 8, accent: '#facc15', mapX: 0.87, mapY: 0.55,
  },
  {
    id: 8, name: 'SIDON', subtitle: 'Crusader Sea Castle • Military Intel',
    act: 3, x: -125, z: 375, radius: 145, faction: 'MILITARY INTEL DROP',
    unlockWeapon: 9, accent: '#60a5fa', mapX: 0.28, mapY: 0.67,
  },
  {
    id: 9, name: 'TYRE & SOUTH BORDER', subtitle: 'Roman Arch & Southern Ridge',
    act: 4, x: -165, z: 735, radius: 165, faction: 'ELIYA CARTEL GUARD',
    unlockWeapon: 9, accent: '#fb7185', mapX: 0.22, mapY: 0.88,
  },
  {
    id: 10, name: 'ELIYA CITADEL', subtitle: 'Beirut Waterfront Penthouse Tower',
    act: 4, x: 25, z: -55, radius: 110, faction: 'ELIYA GOLDRATT • FINAL BOSS',
    unlockWeapon: 9, accent: '#e11d48', mapX: 0.42, mapY: 0.44,
  },
];

// Lebanon coastline curve X(z): sea is strictly WEST (x < coastX(z))
export function coastX(z) {
  return (
    -155 +
    z * -0.055 +
    Math.sin(z * 0.0042) * 34 +
    Math.cos(z * 0.011) * 14
  );
}

// Continuous sculptural Lebanon terrain heightfield (Sea -> Corniche -> Mount Lebanon -> Bekaa Valley)
export function getTerrainHeight(x, z) {
  const cx = coastX(z);
  const inland = x - cx;
  if (inland <= 0) {
    return Math.max(-14, inland * 0.14);
  }

  // Flat paved Corniche shelf near coast for driving & cities
  let h = 1.4;

  // Mount Lebanon spine around inland 150..380
  const mtnDist = Math.abs(inland - 265);
  const mtnBand = Math.max(0, 1 - mtnDist / 165);
  // Carve smooth Zahle/Beirut mountain highway pass near z=20
  const passCut = 1 - 0.72 * Math.exp(-((z - 22) * (z - 22)) / (95 * 95));
  const mtnRidge = Math.pow(mtnBand, 1.8) * 58 * passCut;

  // Gentle Bekaa Valley plateau past inland 400
  const bekaa = inland > 340 ? Math.min(1, (inland - 340) / 140) * 16 : 0;

  // Eastern Anti-Lebanon ridge near x > 590
  const eastRidge = x > 540 ? Math.pow(Math.min(1, (x - 540) / 220), 1.5) * 44 : 0;

  // Organic rolling hills
  const hills =
    (Math.sin(x * 0.0085) * Math.cos(z * 0.0075) * 5.2 +
      Math.sin((x + z) * 0.017) * 2.2) *
    Math.min(1, inland / 95);

  h += mtnRidge + bekaa + eastRidge + hills;

  // Flatten plazas smoothly around every city & border landmark so buildings & roads sit flush!
  for (let i = 0; i < REGIONS.length; i++) {
    const r = REGIONS[i];
    const dx = x - r.x;
    const dz = z - r.z;
    const d2 = dx * dx + dz * dz;
    const flatR = i === 0 ? 115 : 85;
    if (d2 < flatR * flatR) {
      const k = 1 - Math.sqrt(d2) / flatR;
      const smooth = k * k * (3 - 2 * k);
      const targetH = i === 4 ? 19 : i === 5 ? 17 : i === 7 ? 24 : i === 6 ? 12 : 1.6;
      h = h * (1 - smooth) + targetH * smooth;
    }
  }

  return Math.max(0.4, h);
}

// Custom GLSL Animated Mediterranean Sea with Fresnel Sunset Reflections & Shoreline Foam
function createMediterraneanSea() {
  const geo = new THREE.PlaneGeometry(2600, 2800, 160, 160);
  geo.rotateX(-Math.PI / 2);

  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(-0.7, 0.16, -0.55).normalize() },
    uSunColor: { value: new THREE.Color('#ff9d42') },
    uDeepColor: { value: new THREE.Color('#041c32') },
    uShallowColor: { value: new THREE.Color('#0e6b7c') },
    uSkyHorizon: { value: new THREE.Color('#ff7b47') },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: false,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float w1 = sin(wp.x * 0.055 + uTime * 1.45 + wp.z * 0.03) * 0.55;
        float w2 = cos(wp.z * 0.075 - uTime * 1.85 + wp.x * 0.025) * 0.35;
        float w3 = sin((wp.x - wp.z) * 0.13 + uTime * 2.4) * 0.18;
        wp.y += (w1 + w2 + w3);
        vWave = w1 + w2 + w3;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSkyHorizon;
      varying vec3 vWorldPos;
      varying float vWave;

      float coastCurve(float z) {
        return -155.0 + z * -0.055 + sin(z * 0.0042) * 34.0 + cos(z * 0.011) * 14.0;
      }

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        // High-frequency procedural wave normal
        float nx = cos(vWorldPos.x * 0.19 + uTime * 1.9) * 0.14 + sin(vWorldPos.z * 0.31 - uTime * 2.4) * 0.08;
        float nz = sin(vWorldPos.z * 0.22 - uTime * 1.7) * 0.14 + cos(vWorldPos.x * 0.27 + uTime * 2.1) * 0.08;
        vec3 N = normalize(vec3(nx, 1.0, nz));

        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.6);
        float distCoast = max(0.0, coastCurve(vWorldPos.z) - vWorldPos.x);
        float shallowMask = 1.0 - smoothstep(0.0, 95.0, distCoast);

        vec3 waterCol = mix(uDeepColor, uShallowColor, shallowMask);
        waterCol = mix(waterCol, uSkyHorizon * 0.92, clamp(fresnel * 0.85, 0.0, 0.88));

        // Glittering Mediterranean sunset sun-path
        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(N, H), 0.0), 96.0);
        float broadSpec = pow(max(dot(N, H), 0.0), 16.0);
        waterCol += uSunColor * (spec * 2.8 + broadSpec * 0.38);

        // Shoreline white surf foam
        float foamWave = sin(distCoast * 0.55 - uTime * 2.8 + vWave * 2.0) * 0.5 + 0.5;
        float foam = (1.0 - smoothstep(0.0, 14.0, distCoast)) * smoothstep(0.32, 0.82, foamWave);
        waterCol = mix(waterCol, vec3(0.95, 0.97, 1.0), foam * 0.72);

        // Distance atmospheric fog blend
        float camDist = length(cameraPosition - vWorldPos);
        float fog = smoothstep(320.0, 1450.0, camDist);
        waterCol = mix(waterCol, uSkyHorizon * 0.72, fog * 0.75);

        gl_FragColor = vec4(waterCol, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(-550, 0.0, -40);
  return { mesh, uniforms };
}

export function buildLebanonWorld(scene, renderer) {
  const tex = createPBRTextures();
  const colliders = []; // { x, z, hx, hz, h } for cars & characters
  const animated = [];  // per-frame world animations (searchlights, teleferique, beacons)
  const streetLights = [];

  const addBoxCollider = (x, z, w, d, h = 20) => {
    colliders.push({ x, z, hx: w * 0.5, hz: d * 0.5, h });
  };

  // ── 1. Physical Atmospheric Scattering Sky + HDR PMREM Reflections ────────
  const sky = new Sky();
  sky.scale.setScalar(6000);
  scene.add(sky);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const sunLight = new THREE.DirectionalLight('#ffb066', 3.4);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 420;
  const sBound = 135;
  sunLight.shadow.camera.left = -sBound;
  sunLight.shadow.camera.right = sBound;
  sunLight.shadow.camera.top = sBound;
  sunLight.shadow.camera.bottom = -sBound;
  sunLight.shadow.bias = -0.0006;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const hemiLight = new THREE.HemisphereLight('#ffb87a', '#16213e', 0.95);
  scene.add(hemiLight);

  // ── 2. Animated GLSL Mediterranean Sea ────────────────────────────────────
  const sea = createMediterraneanSea();
  scene.add(sea.mesh);

  // ── 3. Sculpted Continuous Lebanon Terrain Heightfield ────────────────────
  const terrainW = 1500;
  const terrainL = 2400;
  const tGeo = new THREE.PlaneGeometry(terrainW, terrainL, 140, 190);
  tGeo.rotateX(-Math.PI / 2);
  const pos = tGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cSand = new THREE.Color('#c9a675');
  const cCity = new THREE.Color('#3b3c42');
  const cPine = new THREE.Color('#27462d');
  const cRock = new THREE.Color('#7a7063');
  const cSnow = new THREE.Color('#e6edf5');
  const cBekaa = new THREE.Color('#8a5c3c');
  const tmpC = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i) + 220;
    const wz = pos.getZ(i) - 40;
    const h = getTerrainHeight(wx, wz);
    pos.setXYZ(i, wx, h, wz);

    const inland = wx - coastX(wz);
    if (inland < 16) {
      tmpC.copy(cSand);
    } else if (inland < 105) {
      tmpC.copy(cCity).lerp(cSand, 0.22);
    } else if (h > 44) {
      tmpC.copy(cRock).lerp(cSnow, Math.min(1, (h - 44) / 14));
    } else if (h > 24 && inland < 380) {
      tmpC.copy(cPine).lerp(cRock, Math.min(1, (h - 24) / 22));
    } else if (inland >= 380) {
      tmpC.copy(cBekaa).lerp(cRock, Math.min(1, (h - 14) / 24));
    } else {
      tmpC.copy(cPine);
    }
    colors[i * 3] = tmpC.r;
    colors[i * 3 + 1] = tmpC.g;
    colors[i * 3 + 2] = tmpC.b;
  }
  tGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  tGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.90,
    metalness: 0.04,
  });
  const terrainMesh = new THREE.Mesh(tGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  // ── 4. Connected Asphalt Highway Network Across All Lebanon ───────────────
  const roadMat = new THREE.MeshStandardMaterial({
    map: tex.road,
    roughness: 0.42,
    metalness: 0.14,
  });

  const buildRoadStrip = (points, width = 16) => {
    for (let i = 0; i < points.length - 1; i++) {
      const [x1, z1] = points[i];
      const [x2, z2] = points[i + 1];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const dist = Math.hypot(dx, dz);
      const segs = Math.max(4, Math.ceil(dist / 24));
      for (let s = 0; s < segs; s++) {
        const t0 = s / segs;
        const t1 = (s + 1) / segs;
        const mx = x1 + dx * ((t0 + t1) * 0.5);
        const mz = z1 + dz * ((t0 + t1) * 0.5);
        const h0 = getTerrainHeight(x1 + dx * t0, z1 + dz * t0);
        const h1 = getTerrainHeight(x1 + dx * t1, z1 + dz * t1);
        const segLen = dist / segs + 1.4;
        const g = new THREE.BoxGeometry(width, 0.35, segLen);
        const m = new THREE.Mesh(g, roadMat);
        m.position.set(mx, (h0 + h1) * 0.5 + 0.12, mz);
        m.rotation.y = Math.atan2(dx, dz);
        m.rotation.x = -Math.atan2(h1 - h0, dist / segs);
        m.receiveShadow = true;
        scene.add(m);
      }
    }
  };

  // Coastal Highway: Tyre -> Sidon -> Beirut Corniche -> Jounieh -> Byblos -> Tripoli -> North Border
  buildRoadStrip([
    [-165, 760], [-125, 375], [-92, 165], [-98, 30], [-78, -55],
    [-55, -215], [-42, -435], [-18, -690], [65, -830], [165, -915],
  ], 17);

  // Mountain & Bekaa Highway: Beirut -> Zahle -> East Border (Masnaa)
  buildRoadStrip([
    [-98, 30], [25, 24], [140, 22], [255, 15], [410, 62], [565, 105],
  ], 15);

  // Bekaa North Highway: Zahle -> Baalbek -> North Border
  buildRoadStrip([
    [255, 15], [365, -125], [465, -265], [335, -620], [165, -915],
  ], 14);

  // ── Reusable Shared Materials & Geometry Helpers ──────────────────────────
  const matBeirut = new THREE.MeshStandardMaterial({
    map: tex.beirutDiff,
    emissive: new THREE.Color('#ffbd69'),
    emissiveMap: tex.beirutEmis,
    emissiveIntensity: 0.75,
    roughness: 0.72,
    metalness: 0.08,
  });
  const matCitadel = new THREE.MeshStandardMaterial({
    map: tex.glassDiff,
    emissive: new THREE.Color('#f59e0b'),
    emissiveMap: tex.glassEmis,
    emissiveIntensity: 0.95,
    roughness: 0.14,
    metalness: 0.88,
  });
  const matRoman = new THREE.MeshStandardMaterial({
    map: tex.roman,
    roughness: 0.82,
    metalness: 0.05,
  });
  const matCastle = new THREE.MeshStandardMaterial({
    map: tex.castle,
    roughness: 0.86,
    metalness: 0.04,
  });
  const matMarble = new THREE.MeshStandardMaterial({ color: '#e7dcc8', roughness: 0.52, metalness: 0.05 });
  const matDarkMetal = new THREE.MeshStandardMaterial({ color: '#1b2029', roughness: 0.38, metalness: 0.82 });
  const matGold = new THREE.MeshStandardMaterial({ color: '#f5b82e', roughness: 0.25, metalness: 0.92 });
  const matWarmGlow = new THREE.MeshStandardMaterial({
    color: '#ffe4a3', emissive: '#ff9922', emissiveIntensity: 2.6, roughness: 0.2,
  });
  const matRedGlow = new THREE.MeshStandardMaterial({
    color: '#ff3b5c', emissive: '#ff1e45', emissiveIntensity: 3.2, roughness: 0.2,
  });
  const matCyanGlow = new THREE.MeshStandardMaterial({
    color: '#7dd3fc', emissive: '#0ea5e9', emissiveIntensity: 2.6, roughness: 0.2,
  });

  // Helper: Palm Tree (Corniche & Coast)
  const palmTrunkMat = new THREE.MeshStandardMaterial({ color: '#6b4f35', roughness: 0.9 });
  const palmLeafMat = new THREE.MeshStandardMaterial({ color: '#246b38', roughness: 0.75, side: THREE.DoubleSide });
  const addPalm = (x, z, scale = 1) => {
    const y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * scale, 0.52 * scale, 10 * scale, 7), palmTrunkMat);
    trunk.position.y = 5 * scale;
    trunk.rotation.z = (Math.sin(x * 0.7) * 0.12);
    trunk.castShadow = true;
    g.add(trunk);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.95 * scale, 4.8 * scale, 4), palmLeafMat);
      frond.position.set(Math.cos(a) * 1.9 * scale, 9.8 * scale, Math.sin(a) * 1.9 * scale);
      frond.rotation.z = -Math.PI * 0.38;
      frond.rotation.y = a;
      g.add(frond);
    }
    scene.add(g);
  };

  // Helper: Iconic Tiered Lebanese Cedar Tree (Mount Lebanon & Zahle)
  const cedarLeafMat = new THREE.MeshStandardMaterial({ color: '#144c2e', roughness: 0.85 });
  const addCedar = (x, z, scale = 1) => {
    const y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.5 * scale, 0.85 * scale, 7 * scale, 7), palmTrunkMat);
    trunk.position.y = 3.5 * scale;
    g.add(trunk);
    const tiers = [
      [5.5, 4.8, 1.5],
      [8.0, 3.8, 1.4],
      [10.2, 2.7, 1.2],
      [12.0, 1.6, 1.0],
    ];
    for (const [ty, r, th] of tiers) {
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.45 * scale, r * scale, th * scale, 8), cedarLeafMat);
      crown.position.y = ty * scale;
      crown.castShadow = true;
      g.add(crown);
    }
    scene.add(g);
  };

  // Helper: Glowing Corniche Streetlamp
  const addStreetLamp = (x, z, withLight = false) => {
    const y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 8.8, 6), matDarkMetal);
    pole.position.y = 4.4;
    g.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 0.16), matDarkMetal);
    arm.position.set(1.0, 8.6, 0);
    g.add(arm);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), matWarmGlow);
    bulb.position.set(2.1, 8.45, 0);
    g.add(bulb);
    if (withLight) {
      const pl = new THREE.PointLight('#ffaa44', 28, 42, 1.6);
      pl.position.set(2.1, 8.0, 0);
      g.add(pl);
      streetLights.push(pl);
    }
    scene.add(g);
  };

  // Helper: Beirut Levantine Building
  const addBuilding = (x, z, w, h, d, mat = matBeirut, roofAccent = null) => {
    const y = getTerrainHeight(x, z);
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    b.position.set(x, y + h * 0.5 - 0.5, z);
    b.castShadow = true;
    b.receiveShadow = true;
    scene.add(b);
    // Roof parapet trim
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 0.9, d + 0.7), matMarble);
    cap.position.set(x, y + h - 0.2, z);
    scene.add(cap);
    if (roofAccent) {
      const neon = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.45, d + 0.8), roofAccent);
      neon.position.set(x, y + h + 0.45, z);
      scene.add(neon);
    }
    addBoxCollider(x, z, w + 1.2, d + 1.2, h);
  };

  // Helper: Glowing Neon Sign
  const addNeonSign = (x, y, z, w, h, rotY, title, sub, borderColor) => {
    const signTex = createNeonSignTexture(title, sub, borderColor);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide })
    );
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    scene.add(m);
  };

  // ══════════════════════════════════════════════════════════════════════════
  // LANDMARK 1: RAOUCHE PIGEON ROCKS (Iconic Beirut Limestone Sea-Arch!)
  // ══════════════════════════════════════════════════════════════════════════
  {
    const rockMat = new THREE.MeshStandardMaterial({ color: '#b9a385', roughness: 0.92, metalness: 0.02 });
    const rx = -225;
    const rz = 48;
    // Left & right towering limestone legs + natural arched bridge over Mediterranean sea
    const legL = new THREE.Mesh(new THREE.DodecahedronGeometry(16, 1), rockMat);
    legL.scale.set(1.0, 2.2, 1.35);
    legL.position.set(rx, 14, rz - 14);
    legL.castShadow = true;
    scene.add(legL);

    const legR = new THREE.Mesh(new THREE.DodecahedronGeometry(15, 1), rockMat);
    legR.scale.set(1.05, 2.05, 1.25);
    legR.position.set(rx + 2, 13, rz + 14);
    legR.castShadow = true;
    scene.add(legR);

    const archTop = new THREE.Mesh(new THREE.DodecahedronGeometry(14, 1), rockMat);
    archTop.scale.set(1.1, 0.78, 2.1);
    archTop.position.set(rx + 1, 31, rz);
    archTop.castShadow = true;
    scene.add(archTop);

    // Secondary sister pinnacle rock
    const sister = new THREE.Mesh(new THREE.ConeGeometry(13, 34, 7), rockMat);
    sister.position.set(rx - 22, 14, rz + 40);
    sister.castShadow = true;
    scene.add(sister);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LANDMARK 2: BEIRUT CORNICHE, AHWET EL OUMARA & PALACE OF JUSTICE
  // ══════════════════════════════════════════════════════════════════════════
  {
    // Seawall Corniche Promenade along Beirut
    for (let z = -150; z <= 170; z += 26) {
      const cx = coastX(z) + 12;
      addPalm(cx, z, 1.12);
      addStreetLamp(cx + 12, z + 8, z >= -90 && z <= 90 && (Math.abs(z) % 52 < 26));
    }

    // AHWET EL OUMARA — Iconic Golden-Hour Waterfront Café overlooking Raouche Rocks!
    const cafeX = -126;
    const cafeZ = 52;
    const cafeY = getTerrainHeight(cafeX, cafeZ);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(26, 1.4, 34), matMarble);
    deck.position.set(cafeX, cafeY + 0.5, cafeZ);
    deck.receiveShadow = true;
    scene.add(deck);
    const pavilion = new THREE.Mesh(new THREE.BoxGeometry(14, 7.5, 22), matBeirut);
    pavilion.position.set(cafeX + 5, cafeY + 4.4, cafeZ);
    pavilion.castShadow = true;
    scene.add(pavilion);
    addBoxCollider(cafeX + 5, cafeZ, 15, 23, 8);
    // Warm neon terrace sign facing both the sea & Corniche road
    addNeonSign(cafeX - 2.3, cafeY + 9.2, cafeZ, 15, 4.4, -Math.PI * 0.5, 'AHWET EL OUMARA', 'BEIRUT CORNICHE • قهوة الأمراء', '#fbbf24');
    addNeonSign(cafeX + 12.2, cafeY + 9.2, cafeZ, 15, 4.4, Math.PI * 0.5, 'AHWET EL OUMARA', 'ELIYA GOLDRATT BRIEFING', '#fbbf24');
    const cafeGlow = new THREE.PointLight('#ffaa33', 45, 55, 1.4);
    cafeGlow.position.set(cafeX - 6, cafeY + 7.5, cafeZ);
    scene.add(cafeGlow);
    streetLights.push(cafeGlow);
    // Terrace café umbrellas
    const umbMat = new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.7 });
    for (let uz = -10; uz <= 10; uz += 10) {
      const umb = new THREE.Mesh(new THREE.ConeGeometry(3.2, 1.5, 8), umbMat);
      umb.position.set(cafeX - 7, cafeY + 4.5, cafeZ + uz);
      scene.add(umb);
    }

    // BEIRUT PALACE OF JUSTICE (Courthouse where Act I Darak Convoy begins!)
    const courtX = -50;
    const courtZ = 82;
    const courtY = getTerrainHeight(courtX, courtZ);
    const courtBase = new THREE.Mesh(new THREE.BoxGeometry(40, 2.2, 30), matMarble);
    courtBase.position.set(courtX, courtY + 1.1, courtZ);
    courtBase.receiveShadow = true;
    scene.add(courtBase);
    const courtHall = new THREE.Mesh(new THREE.BoxGeometry(34, 18, 22), matMarble);
    courtHall.position.set(courtX, courtY + 11, courtZ + 2);
    courtHall.castShadow = true;
    scene.add(courtHall);
    addBoxCollider(courtX, courtZ + 2, 36, 24, 20);
    // Grand classical courthouse columns
    for (let c = -13; c <= 13; c += 5.2) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.0, 16, 12), matMarble);
      col.position.set(courtX + c, courtY + 10, courtZ - 11);
      col.castShadow = true;
      scene.add(col);
    }
    const pediment = new THREE.Mesh(new THREE.ConeGeometry(23, 5.5, 4), matMarble);
    pediment.rotation.y = Math.PI * 0.25;
    pediment.scale.set(1.1, 1, 0.7);
    pediment.position.set(courtX, courtY + 22.5, courtZ - 3);
    scene.add(pediment);
    addNeonSign(courtX, courtY + 19.2, courtZ - 12.2, 20, 4.2, Math.PI, 'PALACE OF JUSTICE', 'BEIRUT COURTHOUSE • ACT I', '#38bdf8');

    // Dense Downtown Beirut Skyline & Hotel Phoenicia
    const beirutBlocks = [
      [-45, -18, 22, 34, 18, matBeirut, matWarmGlow],
      [-28, 32, 24, 42, 20, matBeirut, null],
      [6, 58, 26, 36, 22, matBeirut, null],
      [38, 88, 22, 28, 22, matBeirut, null],
      [-42, -98, 26, 48, 20, matBeirut, matCyanGlow],
      [-5, -112, 24, 52, 22, matBeirut, null],
      [55, -8, 24, 38, 24, matBeirut, null],
      [58, -95, 28, 56, 24, matBeirut, matWarmGlow],
      [-60, 138, 22, 26, 20, matBeirut, null],
      [-12, 132, 26, 32, 22, matBeirut, null],
    ];
    for (const [bx, bz, bw, bh, bd, bm, accent] of beirutBlocks) {
      addBuilding(bx, bz, bw, bh, bd, bm, accent);
    }
    addNeonSign(-42, getTerrainHeight(-42, -98) + 42, -108.5, 22, 5, Math.PI, 'HOTEL PHOENICIA', 'BEIRUT WATERFRONT', '#38bdf8');
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LANDMARK 3: ELIYA CITADEL (135m Obsidian-Gold Beirut Penthouse Skyscraper!)
  // ══════════════════════════════════════════════════════════════════════════
  {
    const ex = 25;
    const ez = -55;
    const ey = getTerrainHeight(ex, ez);
    // Main obsidian-gold twin-stepped skyscraper
    const baseTower = new THREE.Mesh(new THREE.BoxGeometry(36, 86, 36), matCitadel);
    baseTower.position.set(ex, ey + 43, ez);
    baseTower.castShadow = true;
    baseTower.receiveShadow = true;
    scene.add(baseTower);
    addBoxCollider(ex, ez, 38, 38, 135);

    const upperTower = new THREE.Mesh(new THREE.BoxGeometry(24, 46, 24), matCitadel);
    upperTower.position.set(ex, ey + 108, ez);
    upperTower.castShadow = true;
    scene.add(upperTower);

    // Gold crown + Helipad ring + Crimson Boss Beacon
    const crown = new THREE.Mesh(new THREE.BoxGeometry(27, 2.2, 27), matGold);
    crown.position.set(ex, ey + 131.5, ez);
    scene.add(crown);
    const heliRing = new THREE.Mesh(new THREE.TorusGeometry(9.5, 0.55, 8, 32), matRedGlow);
    heliRing.rotation.x = Math.PI * 0.5;
    heliRing.position.set(ex, ey + 133, ez);
    scene.add(heliRing);

    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 1.1, 24, 8), matGold);
    spire.position.set(ex, ey + 144, ez);
    scene.add(spire);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(2.2, 12, 12), matRedGlow);
    beacon.position.set(ex, ey + 156, ez);
    scene.add(beacon);

    addNeonSign(ex, ey + 24, ez - 18.4, 28, 6.2, Math.PI, 'ELIYA CITADEL', 'GOLDRATT PENTHOUSE • ACT IV', '#e11d48');
    addNeonSign(ex - 18.4, ey + 24, ez, 28, 6.2, -Math.PI * 0.5, 'ELIYA CITADEL', 'PRIVATE SYNDICATE HQ', '#e11d48');

    // Sweeping Rooftop Searchlight Cone!
    const beamGeo = new THREE.ConeGeometry(22, 140, 20, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#ff2a55', transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false,
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(ex, ey + 132, ez);
    beam.rotation.z = 0.55;
    scene.add(beam);
    animated.push((t) => {
      beam.rotation.y = t * 0.75;
      beacon.scale.setScalar(0.85 + Math.sin(t * 5) * 0.28);
    });
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LANDMARK 4: JOUNIEH BAY & TELEFERIQUE CABLE-CAR
  // ══════════════════════════════════════════════════════════════════════════
  {
    const jx = -55;
    const jz = -215;
    addBuilding(jx + 28, jz - 16, 22, 28, 18, matBeirut, matCyanGlow);
    addBuilding(jx + 34, jz + 24, 20, 24, 18, matBeirut, matWarmGlow);
    addNeonSign(jx + 16, getTerrainHeight(jx + 28, jz - 16) + 22, jz - 16, 18, 4.4, -Math.PI * 0.5, 'JOUNIEH BAY', 'MARINA & TELEFERIQUE', '#38bdf8');
    // Teleferique steel towers & animated glowing cable-car cabin ascending Harissa!
    const p1 = new THREE.Vector3(jx + 15, getTerrainHeight(jx + 15, jz) + 18, jz);
    const p2 = new THREE.Vector3(jx + 135, getTerrainHeight(jx + 135, jz - 10) + 26, jz - 10);
    for (const p of [p1, p2]) {
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.4, 26, 6), matDarkMetal);
      pylon.position.set(p.x, p.y - 8, p.z);
      scene.add(pylon);
    }
    const cableGeo = new THREE.BufferGeometry().setFromPoints([p1, p2]);
    scene.add(new THREE.Line(cableGeo, new THREE.LineBasicMaterial({ color: '#cbd5e1' })));
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.2, 3.2), matRedGlow);
    scene.add(cabin);
    animated.push((t) => {
      const u = (Math.sin(t * 0.35) + 1) * 0.5;
      cabin.position.lerpVectors(p1, p2, u);
      cabin.position.y -= 2.2;
    });
    for (let k = -40; k <= 40; k += 20) addPalm(jx - 28, jz + k, 1.0);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LANDMARK 5: BYBLOS CRUSADER CITADEL
  // ══════════════════════════════════════════════════════════════════════════
  {
    const bx = -42;
    const bz = -435;
    const by = getTerrainHeight(bx, bz);
    const keep = new THREE.Mesh(new THREE.BoxGeometry(28, 22, 28), matCastle);
    keep.position.set(bx + 26, by + 11, bz);
    keep.castShadow = true;
    scene.add(keep);
    addBoxCollider(bx + 26, bz, 30, 30, 24);
    for (const [ox, oz] of [[-13, -13], [13, -13], [-13, 13], [13, 13]]) {
      const turret = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.8, 26, 8), matCastle);
      turret.position.set(bx + 26 + ox, by + 13, bz + oz);
      turret.castShadow = true;
      scene.add(turret);
    }
    addNeonSign(bx + 11, by + 20, bz, 18, 4.2, -Math.PI * 0.5, 'BYBLOS CITADEL', 'ANCIENT HARBOR • ACT II', '#fb923c');
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LANDMARK 6: TRIPOLI PORT & CITADEL OF ST-GILLES
  // ══════════════════════════════════════════════════════════════════════════
  {
    const tx = -18;
    const tz = -690;
    const ty = getTerrainHeight(tx, tz);
    // Hilltop stone Citadel
    const fort = new THREE.Mesh(new THREE.BoxGeometry(44, 24, 34), matCastle);
    fort.position.set(tx + 42, ty + 12, tz);
    fort.castShadow = true;
    scene.add(fort);
    addBoxCollider(tx + 42, tz, 46, 36, 26);
    // Harbor Shipping Containers & Port Gantry Crane
    const contCols = ['#b91c1c', '#1d4ed8', '#d97706', '#047857'];
    for (let i = 0; i < 6; i++) {
      const cm = new THREE.MeshStandardMaterial({ color: contCols[i % 4], roughness: 0.65, metalness: 0.4 });
      const box = new THREE.Mesh(new THREE.BoxGeometry(14, 5.2, 5.2), cm);
      box.position.set(tx - 26 + (i % 2) * 16, ty + 2.6 + Math.floor(i / 4) * 5.2, tz - 25 + (i % 3) * 14);
      box.castShadow = true;
      scene.add(box);
      addBoxCollider(box.position.x, box.position.z, 15, 6, 8);
    }
    addNeonSign(tx + 19, ty + 22, tz, 20, 4.5, -Math.PI * 0.5, 'TRIPOLI PORT', 'HARBOR CARTEL STRONGHOLD', '#22d3ee');
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LANDMARK 7: ZAHLE & MOUNT LEBANON CEDAR FOREST
  // ══════════════════════════════════════════════════════════════════════════
  {
    const zx = 255;
    const zz = 15;
    const redRoofMat = new THREE.MeshStandardMaterial({ color: '#b43b2a', roughness: 0.72 });
    const villas = [[-28, -32], [24, -36], [36, 26], [-24, 34]];
    for (const [vx, vz] of villas) {
      const y = getTerrainHeight(zx + vx, zz + vz);
      addBuilding(zx + vx, zz + vz, 18, 12, 15, matBeirut);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(13.5, 5.2, 4), redRoofMat);
      roof.rotation.y = Math.PI * 0.25;
      roof.position.set(zx + vx, y + 14.5, zz + vz);
      scene.add(roof);
    }
    // Iconic Mount Lebanon Cedar Grove!
    for (let i = 0; i < 28; i++) {
      const cx = 135 + ((i * 53) % 190);
      const cz = -240 + ((i * 89) % 480);
      if (Math.hypot(cx - zx, cz - zz) > 42) addCedar(cx, cz, 1.1 + (i % 3) * 0.28);
    }
    addNeonSign(zx, getTerrainHeight(zx, zz) + 18, zz - 22, 18, 4.2, Math.PI, 'ZAHLE • MT LEBANON', 'GATEWAY TO THE BEKAA', '#a3e635');
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LANDMARK 8: BAALBEK — MONUMENTAL ROMAN TEMPLE OF JUPITER & BACCHUS!
  // ══════════════════════════════════════════════════════════════════════════
  {
    const bx = 465;
    const bz = -265;
    const by = getTerrainHeight(bx, bz);
    // Colossal Stepped Roman Podium
    const podium = new THREE.Mesh(new THREE.BoxGeometry(66, 6.5, 42), matRoman);
    podium.position.set(bx, by + 3.2, bz);
    podium.receiveShadow = true;
    podium.castShadow = true;
    scene.add(podium);
    addBoxCollider(bx, bz, 68, 44, 8);

    // 6 Iconic Towering Fluted Corinthian Columns of the Temple of Jupiter!
    for (let i = 0; i < 6; i++) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.5, 36, 16), matRoman);
      col.position.set(bx - 24 + i * 9.6, by + 24, bz - 10);
      col.castShadow = true;
      scene.add(col);
      // Corinthian capital block
      const cap = new THREE.Mesh(new THREE.BoxGeometry(6.2, 3.0, 6.2), matRoman);
      cap.position.set(bx - 24 + i * 9.6, by + 42.5, bz - 10);
      scene.add(cap);
    }
    // Monumental Carved Entablature / Architrave spanning the 6 columns
    const architrave = new THREE.Mesh(new THREE.BoxGeometry(60, 5.2, 7.6), matRoman);
    architrave.position.set(bx, by + 46.5, bz - 10);
    architrave.castShadow = true;
    scene.add(architrave);

    // Temple of Bacchus Sanctuary behind it
    const bacchus = new THREE.Mesh(new THREE.BoxGeometry(34, 22, 22), matRoman);
    bacchus.position.set(bx + 4, by + 16, bz + 12);
    bacchus.castShadow = true;
    scene.add(bacchus);

    const torchLight = new THREE.PointLight('#ff7b1c', 75, 95, 1.3);
    torchLight.position.set(bx, by + 24, bz - 22);
    scene.add(torchLight);
    streetLights.push(torchLight);

    addNeonSign(bx, by + 16, bz - 24, 22, 4.8, Math.PI, 'BAALBEK TEMPLE', 'BEKAA SYNDICATE STRONGHOLD', '#f97316');
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LANDMARKS 9 & 10: NORTHERN BORDER (AKKAR) & EASTERN BORDER (MASNAA)
  // ══════════════════════════════════════════════════════════════════════════
  const buildBorderPost = (bx, bz, title, sub, accent) => {
    const by = getTerrainHeight(bx, bz);
    // Fortified gatehouse gantry
    const pillarL = new THREE.Mesh(new THREE.BoxGeometry(5, 14, 6), matCastle);
    pillarL.position.set(bx - 16, by + 7, bz);
    scene.add(pillarL);
    const pillarR = new THREE.Mesh(new THREE.BoxGeometry(5, 14, 6), matCastle);
    pillarR.position.set(bx + 16, by + 7, bz);
    scene.add(pillarR);
    const gantry = new THREE.Mesh(new THREE.BoxGeometry(38, 3.8, 7), matDarkMetal);
    gantry.position.set(bx, by + 15.5, bz);
    scene.add(gantry);
    addNeonSign(bx, by + 15.5, bz + 3.8, 24, 4.2, 0, title, sub, accent);

    // Searchlight Watchtower
    const tower = new THREE.Mesh(new THREE.BoxGeometry(7, 26, 7), matCastle);
    tower.position.set(bx + 28, by + 13, bz - 10);
    tower.castShadow = true;
    scene.add(tower);
    addBoxCollider(bx + 28, bz - 10, 9, 9, 28);

    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(16, 70, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false })
    );
    cone.position.set(bx + 28, by + 26, bz - 10);
    cone.rotation.z = 0.72;
    scene.add(cone);
    animated.push((t) => { cone.rotation.y = Math.sin(t * 0.9) * 1.4; });
  };
  buildBorderPost(165, -915, 'NORTHERN BORDER', 'AKKAR CHECKPOINT • ACT III', '#ef4444');
  buildBorderPost(565, 105, 'EASTERN BORDER', 'MASNAA RIDGE • ACT III', '#facc15');

  // ══════════════════════════════════════════════════════════════════════════
  // LANDMARK 11: SIDON CRUSADER SEA CASTLE (Offshore Military Intel Drop!)
  // ══════════════════════════════════════════════════════════════════════════
  {
    const sx = -125;
    const sz = 375;
    const sy = getTerrainHeight(sx, sz);
    // Stone Causeway stretching out into the Mediterranean Sea
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(58, 3.2, 9), matCastle);
    bridge.position.set(sx - 38, 2.2, sz);
    bridge.receiveShadow = true;
    scene.add(bridge);
    // Offshore Sea Castle Keep & Towers
    const castleX = sx - 76;
    const island = new THREE.Mesh(new THREE.CylinderGeometry(28, 34, 4, 10), matCastle);
    island.position.set(castleX, 1.0, sz);
    scene.add(island);
    const keep = new THREE.Mesh(new THREE.BoxGeometry(28, 18, 24), matCastle);
    keep.position.set(castleX, 11.5, sz);
    keep.castShadow = true;
    scene.add(keep);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 7.2, 26, 10), matCastle);
    tower.position.set(castleX - 10, 14.5, sz - 8);
    tower.castShadow = true;
    scene.add(tower);
    addNeonSign(sx - 8, sy + 12, sz, 20, 4.4, Math.PI * 0.5, 'SIDON SEA CASTLE', 'COL. TAREK • MILITARY INTEL', '#60a5fa');
    for (let k = -30; k <= 30; k += 20) addPalm(sx + 18, sz + k, 1.0);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LANDMARK 12: TYRE ROMAN ARCH & SOUTHERN BORDER
  // ══════════════════════════════════════════════════════════════════════════
  {
    const tx = -165;
    const tz = 735;
    const ty = getTerrainHeight(tx, tz);
    // Iconic Tyre Roman Triumphal Arch spanning the avenue!
    const pL = new THREE.Mesh(new THREE.BoxGeometry(5, 16, 6), matRoman);
    pL.position.set(tx - 11, ty + 8, tz);
    scene.add(pL);
    const pR = new THREE.Mesh(new THREE.BoxGeometry(5, 16, 6), matRoman);
    pR.position.set(tx + 11, ty + 8, tz);
    scene.add(pR);
    const topArch = new THREE.Mesh(new THREE.BoxGeometry(28, 5, 6.5), matRoman);
    topArch.position.set(tx, ty + 18, tz);
    topArch.castShadow = true;
    scene.add(topArch);
    addNeonSign(tx, ty + 23, tz, 22, 4.6, Math.PI, 'TYRE & SOUTH BORDER', 'ELIYA CARTEL LIEUTENANTS', '#fb7185');
    for (let k = -35; k <= 35; k += 18) addPalm(tx - 24, tz + k, 1.15);
  }

  // ── 5. Time-of-Day Cinematic Lighting Presets (Sunset / Neon Night / Dawn / Noon)
  const TIME_PRESETS = [
    {
      name: 'BEIRUT GOLDEN HOUR',
      elevation: 6.5, azimuth: -118, turbidity: 8.5, rayleigh: 2.8, mie: 0.008, mieG: 0.86,
      sunColor: '#ff9640', sunInt: 3.4, hemiSky: '#ffaa66', hemiGnd: '#1a2038', hemiInt: 0.92,
      fogColor: '#3a2234', fogDensity: 0.00145, seaHorizon: '#ff7847', winGlow: 0.82, lampInt: 28,
    },
    {
      name: 'BEIRUT NEON NIGHT',
      elevation: -2.2, azimuth: -135, turbidity: 10, rayleigh: 0.4, mie: 0.005, mieG: 0.8,
      sunColor: '#6b8cff', sunInt: 0.72, hemiSky: '#1e2c52', hemiGnd: '#070912', hemiInt: 0.48,
      fogColor: '#090d1c', fogDensity: 0.00185, seaHorizon: '#162547', winGlow: 1.75, lampInt: 68,
    },
    {
      name: 'MEDITERRANEAN DAWN',
      elevation: 14, azimuth: 78, turbidity: 5.5, rayleigh: 2.1, mie: 0.006, mieG: 0.82,
      sunColor: '#ffd1a3', sunInt: 2.9, hemiSky: '#a8d5ff', hemiGnd: '#2b2b3a', hemiInt: 1.05,
      fogColor: '#56475c', fogDensity: 0.00115, seaHorizon: '#f8a882', winGlow: 0.35, lampInt: 10,
    },
    {
      name: 'HIGH NOON CEDARS',
      elevation: 54, azimuth: 165, turbidity: 3.2, rayleigh: 1.3, mie: 0.004, mieG: 0.78,
      sunColor: '#fff5e0', sunInt: 3.6, hemiSky: '#9ad8ff', hemiGnd: '#4f5a4a', hemiInt: 1.15,
      fogColor: '#8cbce0', fogDensity: 0.00085, seaHorizon: '#9bd2f5', winGlow: 0.12, lampInt: 0,
    },
  ];

  let currentEnvRT = null;
  let activeTimeIdx = 0;

  const setTimeOfDay = (idx) => {
    activeTimeIdx = ((idx % TIME_PRESETS.length) + TIME_PRESETS.length) % TIME_PRESETS.length;
    const p = TIME_PRESETS[activeTimeIdx];
    const u = sky.material.uniforms;
    u.turbidity.value = p.turbidity;
    u.rayleigh.value = p.rayleigh;
    u.mieCoefficient.value = p.mie;
    u.mieDirectionalG.value = p.mieG;

    const phi = THREE.MathUtils.degToRad(90 - p.elevation);
    const theta = THREE.MathUtils.degToRad(p.azimuth);
    const sunDir = new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
    u.sunPosition.value.copy(sunDir);

    sunLight.color.set(p.sunColor);
    sunLight.intensity = p.sunInt;
    hemiLight.color.set(p.hemiSky);
    hemiLight.groundColor.set(p.hemiGnd);
    hemiLight.intensity = p.hemiInt;
    scene.fog = new THREE.FogExp2(p.fogColor, p.fogDensity);

    sea.uniforms.uSunDir.value.copy(sunDir).normalize();
    sea.uniforms.uSunColor.value.set(p.sunColor);
    sea.uniforms.uSkyHorizon.value.set(p.seaHorizon);

    matBeirut.emissiveIntensity = p.winGlow;
    matCitadel.emissiveIntensity = p.winGlow * 1.15;
    for (const pl of streetLights) pl.intensity = p.lampInt;

    // Live PMREM reflection probe from physical sky for metallic cars & glass towers!
    if (currentEnvRT) currentEnvRT.dispose();
    currentEnvRT = pmrem.fromScene(sky, 0.04);
    scene.environment = currentEnvRT.texture;
    return p.name;
  };

  setTimeOfDay(0); // Start in breathtaking Beirut Golden Hour Sunset!

  const updateWorld = (timeSec, focusPos) => {
    sea.uniforms.uTime.value = timeSec;
    for (const fn of animated) fn(timeSec);
    // Keep directional shadow frustum centered on player for crisp shadows anywhere in Lebanon!
    const p = TIME_PRESETS[activeTimeIdx];
    const phi = THREE.MathUtils.degToRad(90 - Math.max(8, p.elevation));
    const theta = THREE.MathUtils.degToRad(p.azimuth);
    const dir = new THREE.Vector3().setFromSphericalCoords(150, phi, theta);
    sunLight.position.set(focusPos.x + dir.x, focusPos.y + dir.y, focusPos.z + dir.z);
    sunLight.target.position.copy(focusPos);
  };

  const resolveCollisions = (pos, radius = 1.6) => {
    // Keep out of deep sea (allow coastal wade & Sidon bridge)
    const minCoast = coastX(pos.z) - (Math.abs(pos.z - 375) < 26 ? 95 : 2.5);
    if (pos.x < minCoast) pos.x = minCoast;
    pos.x = Math.min(680, pos.x);
    pos.z = Math.max(-990, Math.min(840, pos.z));

    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      const dx = pos.x - c.x;
      const dz = pos.z - c.z;
      const ox = c.hx + radius - Math.abs(dx);
      const oz = c.hz + radius - Math.abs(dz);
      if (ox > 0 && oz > 0) {
        if (ox < oz) pos.x += dx >= 0 ? ox : -ox;
        else pos.z += dz >= 0 ? oz : -oz;
      }
    }
  };

  const getNearestRegion = (x, z) => {
    let best = REGIONS[0];
    let bestD = Infinity;
    for (const r of REGIONS) {
      const d = Math.hypot(x - r.x, z - r.z);
      if (d < bestD) { bestD = d; best = r; }
    }
    return best;
  };

  return {
    updateWorld,
    resolveCollisions,
    setTimeOfDay,
    getTimeIndex: () => activeTimeIdx,
    getNearestRegion,
    TIME_PRESETS,
  };
}
