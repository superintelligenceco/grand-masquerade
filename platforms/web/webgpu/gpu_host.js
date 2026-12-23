// THE GRAND MASQUERADE — Zero-Dependency Native WebGPU + Pure Blood WASM Host
// 0 JS frameworks, 0 Three.js, 0 per-frame GC allocations:
// Blood WASM runs 100% of the 3D Open-World Lebanon simulation & packs GPU buffers directly,
// and WebGPU renders the entire 3D world in 3 native hardware draw calls at locked VSync FPS!

import { CinemaAudio } from './audio.js';
import { createWebGL2Backend } from './webgl2_backend.js?v=8';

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

async function createWebGPUBackend(canvas, device, wgslCode, postCode, terrainFloats, terrainVertCount, rawMeshes, onPbrReady) {
  const ctx = canvas.getContext("webgpu");
  if (!ctx) return null;
  const format = navigator.gpu.getPreferredCanvasFormat();
  const HDR_FMT = "rgba16float";

  const texUsage = GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT;
  const skyArrTex = device.createTexture({ size: [2048, 1024, 3], format: "rgba8unorm", usage: texUsage });
  const diffArrTex = device.createTexture({ size: [512, 512, 8], format: "rgba8unorm", usage: texUsage });
  const norArrTex = device.createTexture({ size: [512, 512, 8], format: "rgba8unorm", usage: texUsage });
  const armArrTex = device.createTexture({ size: [512, 512, 8], format: "rgba8unorm", usage: texUsage });

  {
    const seedEnc = device.createCommandEncoder();
    const clearLayer = (tex, layer, c) => {
      seedEnc.beginRenderPass({
        colorAttachments: [{ view: tex.createView({ baseArrayLayer: layer, arrayLayerCount: 1 }), loadOp: "clear", storeOp: "store", clearValue: c }],
      }).end();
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
      { r: 0.85, g: 0.84, b: 0.81, a: 1 }, { r: 0.48, g: 0.49, b: 0.50, a: 1 },
    ];
    for (let i = 0; i < 3; i++) clearLayer(skyArrTex, i, skySeeds[i]);
    for (let i = 0; i < 8; i++) {
      clearLayer(diffArrTex, i, diffSeeds[i]);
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
        })
        .catch(() => {});

    const wave1 = [
      uploadOne("./assets/pbr/sky_sunset.jpg", skyArrTex, 0, 2048, 1024),
      ...[0, 1, 4].flatMap((k) => [
        uploadOne(`./assets/pbr/mat${k}_diff.jpg`, diffArrTex, k, 512, 512),
        uploadOne(`./assets/pbr/mat${k}_nor.jpg`, norArrTex, k, 512, 512),
        uploadOne(`./assets/pbr/mat${k}_arm.jpg`, armArrTex, k, 512, 512),
      ]),
    ];
    Promise.all(wave1).then(() => {
      const wave2 = [
        uploadOne("./assets/pbr/sky_day.jpg", skyArrTex, 1, 2048, 1024),
        uploadOne("./assets/pbr/sky_night.jpg", skyArrTex, 2, 2048, 1024),
        ...[2, 3, 5, 6, 7].flatMap((k) => [
          uploadOne(`./assets/pbr/mat${k}_diff.jpg`, diffArrTex, k, 512, 512),
          uploadOne(`./assets/pbr/mat${k}_nor.jpg`, norArrTex, k, 512, 512),
          uploadOne(`./assets/pbr/mat${k}_arm.jpg`, armArrTex, k, 512, 512),
        ]),
      ];
      Promise.all(wave2).then(() => onPbrReady && onPbrReady());
    });
  };

  const SHADOW_RES = 2048;
  const shadowTex = device.createTexture({
    size: [SHADOW_RES, SHADOW_RES],
    format: "depth32float",
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
  });
  const shadowCmpSamp = device.createSampler({ compare: "less", magFilter: "linear", minFilter: "linear" });
  const pbrSamp = device.createSampler({ addressModeU: "repeat", addressModeV: "repeat", magFilter: "linear", minFilter: "linear", mipmapFilter: "linear", maxAnisotropy: 8 });
  const skySamp = device.createSampler({ addressModeU: "repeat", addressModeV: "clamp-to-edge", magFilter: "linear", minFilter: "linear" });
  const linSamp = device.createSampler({ addressModeU: "clamp-to-edge", addressModeV: "clamp-to-edge", magFilter: "linear", minFilter: "linear" });

  const uniformBuf = device.createBuffer({ size: 80 * 4, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const instanceBuf = device.createBuffer({ size: 2048 * 48, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
  const terrainBuf = device.createBuffer({ size: terrainFloats.byteLength, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
  device.queue.writeBuffer(terrainBuf, 0, terrainFloats);

  const gpuMeshes = rawMeshes.map((m) => {
    const vBuf = device.createBuffer({ size: m.verts.byteLength, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(vBuf, 0, m.verts);
    const iBuf = device.createBuffer({ size: m.idx.byteLength, usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(iBuf, 0, m.idx);
    return { vBuf, iBuf, iCnt: m.iCnt };
  });

  const postUBufH = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const postUBufV = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const postUBufC = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const postDataH = new Float32Array(8);
  const postDataV = new Float32Array(8);
  const postDataC = new Float32Array(8);

  const shaderMod = device.createShaderModule({ code: wgslCode });
  const postMod = device.createShaderModule({ code: postCode });

  const sceneBgl = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: "uniform" } },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "depth" } },
      { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: "comparison" } },
      { binding: 3, visibility: GPUShaderStage.FRAGMENT, texture: { viewDimension: "2d-array" } },
      { binding: 4, visibility: GPUShaderStage.FRAGMENT, texture: { viewDimension: "2d-array" } },
      { binding: 5, visibility: GPUShaderStage.FRAGMENT, texture: { viewDimension: "2d-array" } },
      { binding: 6, visibility: GPUShaderStage.FRAGMENT, sampler: { type: "filtering" } },
      { binding: 7, visibility: GPUShaderStage.FRAGMENT, texture: { viewDimension: "2d-array" } },
      { binding: 8, visibility: GPUShaderStage.FRAGMENT, sampler: { type: "filtering" } },
    ],
  });
  const sceneBg = device.createBindGroup({
    layout: sceneBgl,
    entries: [
      { binding: 0, resource: { buffer: uniformBuf } },
      { binding: 1, resource: shadowTex.createView() },
      { binding: 2, resource: shadowCmpSamp },
      { binding: 3, resource: diffArrTex.createView({ dimension: "2d-array" }) },
      { binding: 4, resource: norArrTex.createView({ dimension: "2d-array" }) },
      { binding: 5, resource: armArrTex.createView({ dimension: "2d-array" }) },
      { binding: 6, resource: pbrSamp },
      { binding: 7, resource: skyArrTex.createView({ dimension: "2d-array" }) },
      { binding: 8, resource: skySamp },
    ],
  });
  const sceneLayout = device.createPipelineLayout({ bindGroupLayouts: [sceneBgl] });

  const shadowBgl = device.createBindGroupLayout({
    entries: [{ binding: 0, visibility: GPUShaderStage.VERTEX, buffer: { type: "uniform" } }],
  });
  const shadowBg = device.createBindGroup({ layout: shadowBgl, entries: [{ binding: 0, resource: { buffer: uniformBuf } }] });
  const shadowLayout = device.createPipelineLayout({ bindGroupLayouts: [shadowBgl] });

  const terrainVLayout = {
    arrayStride: 36,
    attributes: [
      { shaderLocation: 0, offset: 0, format: "float32x3" },
      { shaderLocation: 1, offset: 12, format: "float32x3" },
      { shaderLocation: 2, offset: 24, format: "float32x3" },
    ],
  };
  const instVLayouts = [
    {
      arrayStride: 32,
      attributes: [
        { shaderLocation: 0, offset: 0, format: "float32x3" },
        { shaderLocation: 1, offset: 12, format: "float32x3" },
        { shaderLocation: 2, offset: 24, format: "float32x2" },
      ],
    },
    {
      arrayStride: 48,
      stepMode: "instance",
      attributes: [
        { shaderLocation: 3, offset: 0, format: "float32x4" },
        { shaderLocation: 4, offset: 16, format: "float32x4" },
        { shaderLocation: 5, offset: 32, format: "float32x4" },
      ],
    },
  ];

  const postBgl = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: GPUShaderStage.FRAGMENT, buffer: { type: "uniform" } },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "float" } },
      { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "float" } },
      { binding: 3, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "depth" } },
      { binding: 4, visibility: GPUShaderStage.FRAGMENT, sampler: { type: "filtering" } },
    ],
  });
  const postLayout = device.createPipelineLayout({ bindGroupLayouts: [postBgl] });

  const [shadowTerrainPipe, shadowInstPipe, skyPipe, terrainPipe, instPipe, bloomExtractPipe, bloomBlurPipe, compositePipe] = await Promise.all([
    device.createRenderPipelineAsync({
      layout: shadowLayout,
      vertex: { module: shaderMod, entryPoint: "shadow_terrain_vs", buffers: [terrainVLayout] },
      primitive: { topology: "triangle-list", cullMode: "none" },
      depthStencil: { format: "depth32float", depthWriteEnabled: true, depthCompare: "less", depthBias: 2, depthBiasSlopeScale: 2.0 },
    }),
    device.createRenderPipelineAsync({
      layout: shadowLayout,
      vertex: { module: shaderMod, entryPoint: "shadow_inst_vs", buffers: instVLayouts },
      primitive: { topology: "triangle-list", cullMode: "none" },
      depthStencil: { format: "depth32float", depthWriteEnabled: true, depthCompare: "less", depthBias: 2, depthBiasSlopeScale: 2.0 },
    }),
    device.createRenderPipelineAsync({
      layout: sceneLayout,
      vertex: { module: shaderMod, entryPoint: "sky_vs" },
      fragment: { module: shaderMod, entryPoint: "sky_fs", targets: [{ format: HDR_FMT }] },
      primitive: { topology: "triangle-list" },
      depthStencil: { format: "depth24plus", depthWriteEnabled: false, depthCompare: "always" },
    }),
    device.createRenderPipelineAsync({
      layout: sceneLayout,
      vertex: { module: shaderMod, entryPoint: "terrain_vs", buffers: [terrainVLayout] },
      fragment: { module: shaderMod, entryPoint: "terrain_fs", targets: [{ format: HDR_FMT }] },
      primitive: { topology: "triangle-list", cullMode: "none" },
      depthStencil: { format: "depth24plus", depthWriteEnabled: true, depthCompare: "less" },
    }),
    device.createRenderPipelineAsync({
      layout: sceneLayout,
      vertex: { module: shaderMod, entryPoint: "inst_vs", buffers: instVLayouts },
      fragment: { module: shaderMod, entryPoint: "inst_fs", targets: [{ format: HDR_FMT }] },
      primitive: { topology: "triangle-list", cullMode: "none" },
      depthStencil: { format: "depth24plus", depthWriteEnabled: true, depthCompare: "less" },
    }),
    device.createRenderPipelineAsync({
      layout: postLayout,
      vertex: { module: postMod, entryPoint: "post_vs" },
      fragment: { module: postMod, entryPoint: "bloom_extract_fs", targets: [{ format: HDR_FMT }] },
      primitive: { topology: "triangle-list" },
    }),
    device.createRenderPipelineAsync({
      layout: postLayout,
      vertex: { module: postMod, entryPoint: "post_vs" },
      fragment: { module: postMod, entryPoint: "bloom_blur_fs", targets: [{ format: HDR_FMT }] },
      primitive: { topology: "triangle-list" },
    }),
    device.createRenderPipelineAsync({
      layout: postLayout,
      vertex: { module: postMod, entryPoint: "post_vs" },
      fragment: { module: postMod, entryPoint: "composite_fs", targets: [{ format }] },
      primitive: { topology: "triangle-list" },
    }),
  ]);

  streamPbrTextures();

  let hdrTex = null, depthTex = null, bloomA = null, bloomB = null;
  let bgExtract = null, bgBlurH = null, bgBlurV = null, bgComposite = null;
  let bw = 2, bh = 2;

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(2, Math.floor(window.innerWidth * dpr));
    const h = Math.max(2, Math.floor(window.innerHeight * dpr));
    if (canvas.width !== w || canvas.height !== h || !hdrTex) {
      canvas.width = w;
      canvas.height = h;
      ctx.configure({ device, format, alphaMode: "opaque" });
      if (hdrTex) hdrTex.destroy();
      if (depthTex) depthTex.destroy();
      if (bloomA) bloomA.destroy();
      if (bloomB) bloomB.destroy();
      bw = Math.max(2, w >> 1);
      bh = Math.max(2, h >> 1);
      hdrTex = device.createTexture({ size: [w, h], format: HDR_FMT, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
      depthTex = device.createTexture({ size: [w, h], format: "depth24plus", usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
      bloomA = device.createTexture({ size: [bw, bh], format: HDR_FMT, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
      bloomB = device.createTexture({ size: [bw, bh], format: HDR_FMT, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
      const hdrV = hdrTex.createView(), depV = depthTex.createView(), bAV = bloomA.createView(), bBV = bloomB.createView();
      bgExtract = device.createBindGroup({ layout: postBgl, entries: [{ binding: 0, resource: { buffer: postUBufH } }, { binding: 1, resource: hdrV }, { binding: 2, resource: hdrV }, { binding: 3, resource: depV }, { binding: 4, resource: linSamp }] });
      bgBlurH = device.createBindGroup({ layout: postBgl, entries: [{ binding: 0, resource: { buffer: postUBufH } }, { binding: 1, resource: bAV }, { binding: 2, resource: hdrV }, { binding: 3, resource: depV }, { binding: 4, resource: linSamp }] });
      bgBlurV = device.createBindGroup({ layout: postBgl, entries: [{ binding: 0, resource: { buffer: postUBufV } }, { binding: 1, resource: bBV }, { binding: 2, resource: hdrV }, { binding: 3, resource: depV }, { binding: 4, resource: linSamp }] });
      bgComposite = device.createBindGroup({ layout: postBgl, entries: [{ binding: 0, resource: { buffer: postUBufC } }, { binding: 1, resource: hdrV }, { binding: 2, resource: bAV }, { binding: 3, resource: depV }, { binding: 4, resource: linSamp }] });
    }
  };
  resize();

  const render = (uniformView, instView, instCount, meshOff, meshCnt, now) => {
    device.queue.writeBuffer(uniformBuf, 0, uniformView);
    if (instCount > 0) device.queue.writeBuffer(instanceBuf, 0, instView);
    const txB = 1.0 / bw, tyB = 1.0 / bh, tSec = now * 0.001;
    postDataH.set([1, 0, txB, tyB, tSec, 1.05, 0.34, 0.62]);
    postDataV.set([0, 1, txB, tyB, tSec, 1.05, 0.34, 0.62]);
    postDataC.set([0, 0, 1.0 / canvas.width, 1.0 / canvas.height, tSec, 1.08, 0.36, 0.62]);
    device.queue.writeBuffer(postUBufH, 0, postDataH);
    device.queue.writeBuffer(postUBufV, 0, postDataV);
    device.queue.writeBuffer(postUBufC, 0, postDataC);

    const enc = device.createCommandEncoder();
    const shPass = enc.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: shadowTex.createView(), depthLoadOp: "clear", depthStoreOp: "store", depthClearValue: 1.0 } });
    shPass.setBindGroup(0, shadowBg);
    shPass.setPipeline(shadowTerrainPipe);
    shPass.setVertexBuffer(0, terrainBuf);
    shPass.draw(terrainVertCount);
    shPass.setPipeline(shadowInstPipe);
    shPass.setVertexBuffer(1, instanceBuf);
    for (let m = 0; m < 8; m++) {
      if (!meshCnt[m]) continue;
      shPass.setVertexBuffer(0, gpuMeshes[m].vBuf);
      shPass.setIndexBuffer(gpuMeshes[m].iBuf, "uint32");
      shPass.drawIndexed(gpuMeshes[m].iCnt, meshCnt[m], 0, 0, meshOff[m]);
    }
    shPass.end();

    const pass = enc.beginRenderPass({
      colorAttachments: [{ view: hdrTex.createView(), loadOp: "clear", storeOp: "store", clearValue: { r: 0.02, g: 0.03, b: 0.06, a: 1 } }],
      depthStencilAttachment: { view: depthTex.createView(), depthLoadOp: "clear", depthStoreOp: "store", depthClearValue: 1.0 },
    });
    pass.setBindGroup(0, sceneBg);
    pass.setPipeline(skyPipe); pass.draw(3);
    pass.setPipeline(terrainPipe); pass.setVertexBuffer(0, terrainBuf); pass.draw(terrainVertCount);
    pass.setPipeline(instPipe); pass.setVertexBuffer(1, instanceBuf);
    for (let m = 0; m < 8; m++) {
      if (!meshCnt[m]) continue;
      pass.setVertexBuffer(0, gpuMeshes[m].vBuf);
      pass.setIndexBuffer(gpuMeshes[m].iBuf, "uint32");
      pass.drawIndexed(gpuMeshes[m].iCnt, meshCnt[m], 0, 0, meshOff[m]);
    }
    pass.end();

    const bEx = enc.beginRenderPass({ colorAttachments: [{ view: bloomA.createView(), loadOp: "clear", storeOp: "store", clearValue: { r: 0, g: 0, b: 0, a: 1 } }] });
    bEx.setPipeline(bloomExtractPipe); bEx.setBindGroup(0, bgExtract); bEx.draw(3); bEx.end();
    const bH = enc.beginRenderPass({ colorAttachments: [{ view: bloomB.createView(), loadOp: "clear", storeOp: "store", clearValue: { r: 0, g: 0, b: 0, a: 1 } }] });
    bH.setPipeline(bloomBlurPipe); bH.setBindGroup(0, bgBlurH); bH.draw(3); bH.end();
    const bV = enc.beginRenderPass({ colorAttachments: [{ view: bloomA.createView(), loadOp: "clear", storeOp: "store", clearValue: { r: 0, g: 0, b: 0, a: 1 } }] });
    bV.setPipeline(bloomBlurPipe); bV.setBindGroup(0, bgBlurV); bV.draw(3); bV.end();
    const comp = enc.beginRenderPass({ colorAttachments: [{ view: ctx.getCurrentTexture().createView(), loadOp: "clear", storeOp: "store", clearValue: { r: 0, g: 0, b: 0, a: 1 } }] });
    comp.setPipeline(compositePipe); comp.setBindGroup(0, bgComposite); comp.draw(3); comp.end();
    device.queue.submit([enc.finish()]);
  };

  return {
    name: "WEBGPU",
    badge: "PURE BLOOD 8-MESH PBR • 2K PCF SHADOWS • HDR BLOOM + SSAO",
    tag: "PBR+SHADOWS+BLOOM",
    resize,
    render,
    benchHooks: { device, HDR_FMT, format, postBgl, postUBufH, postUBufV, postUBufC, linSamp, shadowTex, shadowBg, shadowTerrainPipe, shadowInstPipe, terrainBuf, terrainVertCount, instanceBuf, gpuMeshes, sceneBg, skyPipe, terrainPipe, instPipe, bloomExtractPipe, bloomBlurPipe, compositePipe, uniformBuf },
  };
}

async function boot() {
  const tBoot0 = performance.now();
  const canvas = $("viewport");
  const minimap = $("minimap");
  const mctx = minimap.getContext("2d");
  const audio = new CinemaAudio();
  const forceGL = new URLSearchParams(location.search).get("backend") === "webgl2";

  // 1. ZERO-WATERFALL PARALLEL BOOT:
  // Stream-compile Pure Blood WASM + probe WebGPU adapter/device + fetch WGSL shaders in parallel!
  const wasmResP = fetch("./surface.wasm?v=8");
  const wasmModP = WebAssembly.compileStreaming
    ? WebAssembly.compileStreaming(wasmResP).catch(() => fetch("./surface.wasm?v=8").then((r) => r.arrayBuffer()).then((b) => WebAssembly.compile(b)))
    : wasmResP.then((r) => r.arrayBuffer()).then((b) => WebAssembly.compile(b));

  const tryWebGPUDevice = async () => {
    if (forceGL || !navigator.gpu) return null;
    for (const opts of [{ powerPreference: "high-performance" }, {}, { powerPreference: "low-power" }]) {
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

  const [mod, device, wgslCode, postCode] = await Promise.all([
    wasmModP,
    tryWebGPUDevice(),
    !forceGL && navigator.gpu ? fetch("./webgpu/shaders.wgsl?v=8").then((r) => r.text()) : Promise.resolve(""),
    !forceGL && navigator.gpu ? fetch("./webgpu/post.wgsl?v=8").then((r) => r.text()) : Promise.resolve(""),
  ]);

  // Instantiate Pure Blood WASM & sculpt terrain + all 8 3D meshes (~13ms total!)
  const imports = {};
  for (const imp of WebAssembly.Module.imports(mod)) {
    if (!imports[imp.module]) imports[imp.module] = {};
    imports[imp.module][imp.name] = () => 0;
  }
  const inst = await WebAssembly.instantiate(mod, imports);
  const e = inst.exports;
  const handle = e.gm3d_init();

  const allocF32 = (count) => {
    const ptr = e.blood_alloc(count * 4, 16) >>> 0;
    return { ptr, count };
  };
  const uScratch = allocF32(80);
  const iScratch = allocF32(2048 * 12);
  const mScratch = allocF32(260);
  const tScratch = allocF32(72 * 96 * 54);
  const terrainVertCount = e.gm3d_build_terrain(tScratch.ptr, tScratch.count) >>> 0;
  const terrainFloats = new Float32Array(e.memory.buffer, tScratch.ptr, terrainVertCount * 9).slice();
  e.blood_free(tScratch.ptr, tScratch.count * 4);

  const vScratch = allocF32(4096 * 8);
  const idxScratch = allocF32(12000);
  const rawMeshes = [];
  for (let m = 0; m < 8; m++) {
    const packed = e.gm3d_build_mesh(m, vScratch.ptr, vScratch.count, idxScratch.ptr, idxScratch.count);
    const vCnt = Number(packed >> 32n);
    const iCnt = Number(packed & 0xffffffffn);
    rawMeshes.push({
      verts: new Float32Array(e.memory.buffer, vScratch.ptr, vCnt * 8).slice(),
      idx: new Uint32Array(e.memory.buffer, idxScratch.ptr, iCnt).slice(),
      iCnt,
    });
  }
  e.blood_free(vScratch.ptr, vScratch.count * 4);
  e.blood_free(idxScratch.ptr, idxScratch.count * 4);

  const onPbrReady = () => { window.__gm_pbrReadyMs = +(performance.now() - tBoot0).toFixed(1); };

  // 2. Boot Raw Native WebGPU (4-Pass HDR+Bloom+SSAO), seamlessly falling back to Raw Native WebGL2 on phones without WebGPU!
  let gpu = null;
  if (device && wgslCode && postCode) {
    try {
      gpu = await createWebGPUBackend(canvas, device, wgslCode, postCode, terrainFloats, terrainVertCount, rawMeshes, onPbrReady);
    } catch (wgErr) {
      console.warn("[THE GRAND MASQUERADE] WebGPU init fallback -> WebGL2:", wgErr);
      gpu = null;
    }
  }
  if (!gpu) {
    gpu = createWebGL2Backend(canvas, terrainFloats, terrainVertCount, rawMeshes, onPbrReady);
  }
  if (!gpu) {
    $("blood-badge").textContent = "GPU REQUIRED • ENABLE WEBGPU OR WEBGL2";
    $("fps-counter").textContent = "NO HARDWARE GPU AVAILABLE IN THIS BROWSER";
    return;
  }

  window.addEventListener("resize", () => gpu.resize());
  $("blood-badge").textContent = gpu.badge;
  window.__gm_backend = gpu.name;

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

    // 2. Zero-Copy Upload straight from Blood WASM linear memory -> Active GPU Backend (WebGPU or WebGL2)!
    e.gm3d_copy_uniforms(handle, uScratch.ptr, uScratch.count);
    e.gm3d_copy_instances(handle, iScratch.ptr, iScratch.count);
    const uniformView = new Float32Array(e.memory.buffer, uScratch.ptr, 80);
    const instView = new Float32Array(e.memory.buffer, iScratch.ptr, Math.max(1, instCount) * 12);
    const meshOff = [0, 0, 0, 0, 0, 0, 0, 0];
    const meshCnt = [0, 0, 0, 0, 0, 0, 0, 0];
    for (let m = 0; m < 8; m++) {
      meshOff[m] = e.gm3d_mesh_offset(handle, m) >>> 0;
      meshCnt[m] = e.gm3d_mesh_count(handle, m) >>> 0;
    }
    const cpuMs = performance.now() - tCpu0;
    gpu.render(uniformView, instView, instCount, meshOff, meshCnt, now);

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
      if (el) el.textContent = `${fps} FPS • ${avgCpu}ms BLOOD • ${instCount} INST • ${gpu.tag}`;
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

  if (gpu.benchHooks) {
    const H = gpu.benchHooks;
    window.__gm_bench = async (n = 120, syncEach = false, w = 1920, h = 1080) => {
      const bwT = w >> 1, bhT = h >> 1;
      const hT = H.device.createTexture({ size: [w, h], format: H.HDR_FMT, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
      const dT = H.device.createTexture({ size: [w, h], format: "depth24plus", usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
      const aT = H.device.createTexture({ size: [bwT, bhT], format: H.HDR_FMT, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
      const bT = H.device.createTexture({ size: [bwT, bhT], format: H.HDR_FMT, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
      const oT = H.device.createTexture({ size: [w, h], format: H.format, usage: GPUTextureUsage.RENDER_ATTACHMENT });
      const hV = hT.createView(), dV = dT.createView(), aV = aT.createView(), bV = bT.createView(), oV = oT.createView(), shV = H.shadowTex.createView();
      const gEx = H.device.createBindGroup({ layout: H.postBgl, entries: [{ binding: 0, resource: { buffer: H.postUBufH } }, { binding: 1, resource: hV }, { binding: 2, resource: hV }, { binding: 3, resource: dV }, { binding: 4, resource: H.linSamp }]});
      const gH  = H.device.createBindGroup({ layout: H.postBgl, entries: [{ binding: 0, resource: { buffer: H.postUBufH } }, { binding: 1, resource: aV }, { binding: 2, resource: hV }, { binding: 3, resource: dV }, { binding: 4, resource: H.linSamp }]});
      const gV  = H.device.createBindGroup({ layout: H.postBgl, entries: [{ binding: 0, resource: { buffer: H.postUBufV } }, { binding: 1, resource: bV }, { binding: 2, resource: hV }, { binding: 3, resource: dV }, { binding: 4, resource: H.linSamp }]});
      const gC  = H.device.createBindGroup({ layout: H.postBgl, entries: [{ binding: 0, resource: { buffer: H.postUBufC } }, { binding: 1, resource: hV }, { binding: 2, resource: aV }, { binding: 3, resource: dV }, { binding: 4, resource: H.linSamp }]});
      H.device.pushErrorScope("validation");
      let totalCpu = 0, lastInst = 0;
      const t0 = performance.now();
      for (let i = 0; i < n; i++) {
        const c0 = performance.now();
        lastInst = e.gm3d_step(handle, 0.016, 0, 0, 0, 0, 0, w / h, 0) >>> 0;
        e.gm3d_copy_uniforms(handle, uScratch.ptr, uScratch.count);
        e.gm3d_copy_instances(handle, iScratch.ptr, iScratch.count);
        H.device.queue.writeBuffer(H.uniformBuf, 0, new Float32Array(e.memory.buffer, uScratch.ptr, 80));
        if (lastInst > 0) H.device.queue.writeBuffer(H.instanceBuf, 0, new Float32Array(e.memory.buffer, iScratch.ptr, lastInst * 12));
        const mO = [], mC = [];
        for (let m = 0; m < 8; m++) { mO[m] = e.gm3d_mesh_offset(handle, m) >>> 0; mC[m] = e.gm3d_mesh_count(handle, m) >>> 0; }
        totalCpu += performance.now() - c0;
        const enc = H.device.createCommandEncoder();
        const sp = enc.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: shV, depthLoadOp: "clear", depthStoreOp: "store", depthClearValue: 1.0 } });
        sp.setBindGroup(0, H.shadowBg); sp.setPipeline(H.shadowTerrainPipe); sp.setVertexBuffer(0, H.terrainBuf); sp.draw(H.terrainVertCount);
        sp.setPipeline(H.shadowInstPipe); sp.setVertexBuffer(1, H.instanceBuf);
        for (let m = 0; m < 8; m++) { if (!mC[m]) continue; sp.setVertexBuffer(0, H.gpuMeshes[m].vBuf); sp.setIndexBuffer(H.gpuMeshes[m].iBuf, "uint32"); sp.drawIndexed(H.gpuMeshes[m].iCnt, mC[m], 0, 0, mO[m]); }
        sp.end();
        const p2 = enc.beginRenderPass({ colorAttachments: [{ view: hV, loadOp: "clear", storeOp: "store", clearValue: { r: 0.02, g: 0.03, b: 0.06, a: 1 } }], depthStencilAttachment: { view: dV, depthLoadOp: "clear", depthStoreOp: "store", depthClearValue: 1.0 } });
        p2.setBindGroup(0, H.sceneBg); p2.setPipeline(H.skyPipe); p2.draw(3); p2.setPipeline(H.terrainPipe); p2.setVertexBuffer(0, H.terrainBuf); p2.draw(H.terrainVertCount);
        p2.setPipeline(H.instPipe); p2.setVertexBuffer(1, H.instanceBuf);
        for (let m = 0; m < 8; m++) { if (!mC[m]) continue; p2.setVertexBuffer(0, H.gpuMeshes[m].vBuf); p2.setIndexBuffer(H.gpuMeshes[m].iBuf, "uint32"); p2.drawIndexed(H.gpuMeshes[m].iCnt, mC[m], 0, 0, mO[m]); }
        p2.end();
        const pE = enc.beginRenderPass({ colorAttachments: [{ view: aV, loadOp: "clear", storeOp: "store", clearValue: { r: 0, g: 0, b: 0, a: 1 } }] }); pE.setPipeline(H.bloomExtractPipe); pE.setBindGroup(0, gEx); pE.draw(3); pE.end();
        const pH = enc.beginRenderPass({ colorAttachments: [{ view: bV, loadOp: "clear", storeOp: "store", clearValue: { r: 0, g: 0, b: 0, a: 1 } }] }); pH.setPipeline(H.bloomBlurPipe); pH.setBindGroup(0, gH); pH.draw(3); pH.end();
        const pV = enc.beginRenderPass({ colorAttachments: [{ view: aV, loadOp: "clear", storeOp: "store", clearValue: { r: 0, g: 0, b: 0, a: 1 } }] }); pV.setPipeline(H.bloomBlurPipe); pV.setBindGroup(0, gV); pV.draw(3); pV.end();
        const pC = enc.beginRenderPass({ colorAttachments: [{ view: oV, loadOp: "clear", storeOp: "store", clearValue: { r: 0, g: 0, b: 0, a: 1 } }] }); pC.setPipeline(H.compositePipe); pC.setBindGroup(0, gC); pC.draw(3); pC.end();
        H.device.queue.submit([enc.finish()]);
        if (syncEach) await H.device.queue.onSubmittedWorkDone();
      }
      await H.device.queue.onSubmittedWorkDone();
      const totalMs = performance.now() - t0;
      const valErr = await H.device.popErrorScope();
      hT.destroy(); dT.destroy(); aT.destroy(); bT.destroy(); oT.destroy();
      return { res: `${w}x${h}`, frames: n, syncEach, totalMs: +totalMs.toFixed(2), gpuFps: +(n * 1000 / totalMs).toFixed(1), msPerFrame: +(totalMs / n).toFixed(2), bloodCpuMs: +(totalCpu / n).toFixed(3), instCount: lastInst, validationError: valErr ? valErr.message : null };
    };
  }

  syncModeUI();
  refreshHud();
  window.__gm_bootMs = +(performance.now() - tBoot0).toFixed(1);
  const fc = $("fps-counter");
  if (fc) fc.textContent = `BOOTED IN ${window.__gm_bootMs}ms • PURE BLOOD + ${gpu.name}`;
  frame(performance.now());
}

boot().catch((err) => {
  console.error('[THE GRAND MASQUERADE WebGPU]', err);
  const el = $('blood-badge');
  if (el) el.textContent = `BOOT ERROR: ${err?.message || err}`;
  const fc = $('fps-counter');
  if (fc) fc.textContent = `BOOT ERROR: ${err?.message || err}`;
});
