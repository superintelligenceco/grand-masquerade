// THE GRAND MASQUERADE — Main Fullscreen 3D Open-World AAA Engine
// Powered by Pure Blood WASM (`surface.wasm`, `pkg/verify` Respect invariant, `@budget` sim)
// + Three.js PBR + ACES Filmic + UnrealBloomPass + Seamless Open-World Lebanon.

import * as THREE from 'three';
import { EffectComposer } from '../vendor/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../vendor/postprocessing/OutputPass.js';

import { BloodEngineBridge } from './blood_bridge.js';
import { buildLebanonWorld, REGIONS, getTerrainHeight, coastX } from './lebanon_world.js';
import { createCharacterMesh, createVehicleMesh, WEAPONS } from './entities.js';
import { CinemaAudio } from './audio.js';
import { CinemaDirector } from './director.js';

// ── DOM References ──────────────────────────────────────────────────────────
const $ = (id) => document.getElementById(id);
const canvas = $('viewport');
const minimap = $('minimap');
const mctx = minimap.getContext('2d');

// ── Renderer & Cinematic Post-Processing Pipeline (ACES Filmic + Bloom) ────
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 3200);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.52, // strength: crisp neon & sunset specular glow
  0.42, // radius
  0.76  // threshold
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
});

// ── Initialize Pure Blood WASM Core + 3D World + Audio + Cutscene Director ─
const blood = new BloodEngineBridge();
const audio = new CinemaAudio();
const world = buildLebanonWorld(scene, renderer);
const director = new CinemaDirector(camera, world);

blood.init('./surface.wasm').then((ok) => {
  const badge = $('blood-badge');
  if (badge) {
    badge.textContent = ok
      ? 'BLOOD WASM ACTIVE • PKG/VERIFY PROVED'
      : 'BLOOD CORE READY • PKG/VERIFY PROVED';
  }
  refreshHud();
});

// ── Player (Tony / Ali) + AI Wingman ────────────────────────────────────────
const playerPos = new THREE.Vector3(-88, getTerrainHeight(-88, 44), 44);
let playerYaw = Math.PI;
let playerHP = 100;
let playerMaxHP = 120;
let activeWeapon = 1; // Start with MP5 SMG
let fireCooldown = 0;
let wantedStars = 1;
let wantedTimer = 0;
let screenShake = 0;
let activeCar = null;
let mode = 'TITLE'; // TITLE | CUTSCENE | PLAY | WASTED
let currentRegionId = 0;
let camYaw = Math.PI;
let camPitch = 0.24;
let camMode = 0; // 0 = Cinematic 3rd-Person, 1 = Close Over-The-Shoulder, 2 = Hood/Action

const tonyMesh = createCharacterMesh({ jacket: '#161b24', shirt: '#f8fafc', pants: '#0f172a', accent: '#f59e0b', scale: 1.05 });
const aliMesh = createCharacterMesh({ jacket: '#233329', shirt: '#e2e8f0', pants: '#18181b', accent: '#38bdf8', scale: 1.02 });
scene.add(tonyMesh.root, aliMesh.root);

const wingmanPos = new THREE.Vector3(-83, getTerrainHeight(-83, 48), 48);
let wingmanFireCd = 0;

// Story Cast Actors standing at their iconic 3D landmarks!
const eliyaActor = createCharacterMesh({
  jacket: '#f4f0e8', shirt: '#111827', pants: '#e7e2d8', accent: '#f59e0b', scale: 1.18, isBoss: true,
});
eliyaActor.root.position.set(18, getTerrainHeight(18, -32), -32);
scene.add(eliyaActor.root);

const nadineActor = createCharacterMesh({
  jacket: '#9f1239', shirt: '#fef08a', pants: '#1c1917', hair: '#2a1810', accent: '#fbbf24', scale: 0.96, hasSunglasses: false,
});
nadineActor.root.position.set(-124, getTerrainHeight(-124, 52) + 1.2, 52);
nadineActor.root.rotation.y = -Math.PI * 0.5;
scene.add(nadineActor.root);

const tarekActor = createCharacterMesh({
  jacket: '#2d3b2d', shirt: '#d6d3d1', pants: '#1f2920', accent: '#60a5fa', scale: 1.04,
});
tarekActor.root.position.set(-165, 3.8, 375);
tarekActor.root.rotation.y = Math.PI * 0.5;
scene.add(tarekActor.root);

// ── Fleet of Drivable 3D Vehicles Across Lebanon ────────────────────────────
const vehicles = [];
const vehicleSpawns = [
  ['gwagon', -82, 34, 0.2],       // Eliya's Matte-Black G-Class right on Beirut Corniche!
  ['darak', -64, 64, -0.45],      // Darak Cruiser w/ blazing red/blue sirens outside Courthouse!
  ['darak', -42, 58, 0.35],       // Second Darak Convoy Cruiser!
  ['supercar', -95, -8, 0.0],     // Beirut Crimson GT Supercar on Corniche!
  ['taxi', -86, -48, 0.1],        // Beirut Corniche Taxi
  ['supercar', -55, -205, 0.0],   // Jounieh Bay
  ['gwagon', -40, -425, 0.1],     // Byblos
  ['technical', -15, -675, 0.2],  // Tripoli Port
  ['gwagon', 252, 26, -1.2],      // Zahle
  ['technical', 458, -288, 0.4],  // Baalbek Temple
  ['technical', 162, -900, 0.0],  // Northern Border
  ['technical', 555, 112, -1.4],  // Eastern Border
  ['darak', -118, 368, 0.2],      // Sidon Sea Castle
  ['supercar', -160, 720, 0.0],   // Tyre & Southern Border
  ['gwagon', 2, -45, 0.6],        // Eliya Citadel Entrance
];
for (const [kind, vx, vz, rot] of vehicleSpawns) {
  const car = createVehicleMesh(kind);
  car.root.position.set(vx, getTerrainHeight(vx, vz), vz);
  car.heading = rot;
  car.root.rotation.y = rot;
  scene.add(car.root);
  vehicles.push(car);
}

// ── Hostile Syndicate Squads & Bosses Across All 11 Regions ─────────────────
const enemies = [];
const regionKills = new Int32Array(REGIONS.length);
const regionTargets = new Int32Array(REGIONS.length);

function spawnRegionSquads() {
  for (const r of REGIONS) {
    const count = r.id === 10 ? 6 : 5;
    regionTargets[r.id] = count;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + r.id * 0.7;
      const dist = r.id === 0 ? 32 + i * 7 : 24 + (i % 3) * 11;
      const ex = r.x + Math.cos(ang) * dist;
      const ez = r.z + Math.sin(ang) * dist;
      const isBoss = r.id === 10 && i === 0;
      const isHeavy = i === count - 1;
      const jacket = isBoss
        ? '#f8f5ee'
        : r.id === 5 || r.id === 4
          ? '#6b3e26' // Bekaa Syndicate
          : r.id === 6 || r.id === 7
            ? '#3f4b3b' // Border Convoy
            : '#2b1b24'; // Harbor Cartel
      const mesh = createCharacterMesh({
        jacket,
        shirt: isBoss ? '#e11d48' : '#111827',
        accent: r.accent,
        scale: isBoss ? 1.24 : isHeavy ? 1.12 : 1.0,
        isBoss,
      });
      mesh.root.position.set(ex, getTerrainHeight(ex, ez), ez);
      scene.add(mesh.root);
      enemies.push({
        regionId: r.id,
        mesh,
        pos: mesh.root.position,
        homeX: ex,
        homeZ: ez,
        hp: isBoss ? 480 : isHeavy ? 140 : 85,
        maxHp: isBoss ? 480 : isHeavy ? 140 : 85,
        alive: true,
        respawnTimer: 0,
        fireCd: 1.0 + Math.random() * 1.4,
        isBoss,
        respectVal: isBoss ? 400 : isHeavy ? 55 : 30,
      });
    }
  }
}
spawnRegionSquads();

// ── 3D Projectiles, Tracers, Smoke & Fireball Explosions ────────────────────
const projectiles = [];
const explosions = [];
const sparks = [];

const tracerGeo = new THREE.BoxGeometry(0.14, 0.14, 2.2);
const rocketGeo = new THREE.CylinderGeometry(0.14, 0.18, 1.4, 8);
rocketGeo.rotateX(Math.PI * 0.5);
const blastGeo = new THREE.SphereGeometry(1, 16, 14);
const ringGeo = new THREE.RingGeometry(0.7, 1.0, 28);
ringGeo.rotateX(-Math.PI * 0.5);

function spawnExplosion(pos, radius, damage, fromPlayer = true) {
  audio.playExplosion();
  screenShake = Math.min(1.6, screenShake + 0.85);

  const core = new THREE.Mesh(
    blastGeo,
    new THREE.MeshBasicMaterial({ color: '#ffae33', transparent: true, opacity: 0.95 })
  );
  core.position.copy(pos);
  scene.add(core);

  const ring = new THREE.Mesh(
    ringGeo,
    new THREE.MeshBasicMaterial({ color: '#ff3b5c', transparent: true, opacity: 0.9, side: THREE.DoubleSide })
  );
  ring.position.set(pos.x, pos.y + 0.5, pos.z);
  scene.add(ring);

  const light = new THREE.PointLight('#ff7722', 90, radius * 3.5, 1.4);
  light.position.copy(pos).add(new THREE.Vector3(0, 2.2, 0));
  scene.add(light);

  explosions.push({ core, ring, light, t: 0, maxR: radius * 0.52 });

  if (fromPlayer) {
    for (const e of enemies) {
      if (!e.alive) continue;
      const d = e.pos.distanceTo(pos);
      if (d <= radius) {
        damageEnemy(e, damage * (1 - (d / radius) * 0.45));
      }
    }
  }
}

function spawnSparks(pos, colorHex = '#fde047', count = 6) {
  const mat = new THREE.MeshBasicMaterial({ color: colorHex });
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), mat);
    m.position.copy(pos);
    scene.add(m);
    sparks.push({
      mesh: m,
      vel: new THREE.Vector3((Math.random() - 0.5) * 16, 4 + Math.random() * 11, (Math.random() - 0.5) * 16),
      t: 0,
      life: 0.45 + Math.random() * 0.3,
    });
  }
}

function showBanner(title, sub, color = '#fbbf24') {
  const b = $('cinema-banner');
  $('banner-title').textContent = title;
  $('banner-title').style.color = color;
  $('banner-sub').textContent = sub;
  b.classList.add('show');
  clearTimeout(showBanner._tid);
  showBanner._tid = setTimeout(() => b.classList.remove('show'), 3400);
}

function damageEnemy(e, dmg) {
  if (!e.alive) return;
  e.hp -= dmg;
  spawnSparks(e.pos.clone().add(new THREE.Vector3(0, 1.4, 0)), '#ff4455', 5);
  if (e.hp <= 0) {
    e.alive = false;
    e.mesh.root.visible = false;
    e.respawnTimer = e.isBoss ? 40 : 28;
    blood.recordKill(e.respectVal, e.isBoss ? 25000 : 450);
    wantedStars = Math.min(5, Math.max(wantedStars, 1) + (Math.random() < 0.38 ? 1 : 0));
    wantedTimer = 20;
    regionKills[e.regionId] += 1;
    if (e.isBoss) {
      audio.playMissionClear();
      blood.recordRegionClear(10, 50000);
      showBanner('ELIYA GOLDRATT DEFEATED', 'LEBANON IS FREE • RESPECT +400 • ALL SYNDICATES SHATTERED', '#ff2e55');
    } else if (regionKills[e.regionId] === regionTargets[e.regionId]) {
      const r = REGIONS[e.regionId];
      audio.playMissionClear();
      blood.recordRegionClear(r.id, 4500);
      showBanner(`${r.name} LIBERATED`, `RESPECT BOOSTED • ${WEAPONS[r.unlockWeapon].name} UNLOCKED`, '#4ade80');
    }
    refreshHud();
  }
}

function fireWeapon(origin, dir, weaponIdx, fromPlayer = true) {
  const w = WEAPONS[weaponIdx];
  if (fromPlayer) {
    audio.playWeapon(weaponIdx);
    screenShake = Math.min(0.65, screenShake + (w.blast ? 0.25 : 0.08));
    const activeMesh = blood.state.operator === 0 ? tonyMesh : aliMesh;
    activeMesh.muzzleLight.intensity = 22;
    setTimeout(() => { activeMesh.muzzleLight.intensity = 0; }, 55);
  }

  for (let p = 0; p < w.pellets; p++) {
    const d = dir.clone();
    d.x += (Math.random() - 0.5) * w.spread;
    d.y += (Math.random() - 0.5) * w.spread * 0.6;
    d.z += (Math.random() - 0.5) * w.spread;
    d.normalize();

    const mat = new THREE.MeshBasicMaterial({ color: fromPlayer ? w.color : '#ff3344' });
    const mesh = new THREE.Mesh(w.rocket || w.blast ? rocketGeo : tracerGeo, mat);
    mesh.position.copy(origin);
    mesh.lookAt(origin.clone().add(d));
    scene.add(mesh);

    projectiles.push({
      mesh,
      pos: mesh.position,
      vel: d.multiplyScalar(fromPlayer ? w.speed : 64),
      dmg: fromPlayer ? w.dmg : 9,
      blast: w.blast || 0,
      gravity: w.gravity || 0,
      pierce: !!w.pierce,
      fromPlayer,
      life: 2.2,
    });
  }
}

// ── Input System (Desktop Mouse/Keyboard + Mobile Touch Joysticks) ──────────
const keys = {};
let mouseFiring = false;
let isAiming = false;
let pointerDragging = false;
let lastPointerX = 0;
let lastPointerY = 0;
let joyX = 0;
let joyY = 0;

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  keys[k] = true;
  audio.unlock();

  if (mode === 'CUTSCENE' && (k === ' ' || k === 'enter')) {
    director.next();
    return;
  }
  if (mode !== 'PLAY') return;

  if (k === 'e') toggleVehicle();
  else if (k === 'm') toggleOverlay('map-modal');
  else if (k === 'b') toggleOverlay('armory-modal');
  else if (k === 't') cycleTimeOfDay();
  else if (k === 'c') startStoryCutscene(0);
  else if (k === 'v') { camMode = (camMode + 1) % 3; showBanner(['THIRD-PERSON CINEMA', 'OVER-THE-SHOULDER TACTICAL', 'HIGH-SPEED ACTION CAM'][camMode], 'CAMERA PERSPECTIVE', '#38bdf8'); }
  else if (k === 'tab') { e.preventDefault(); switchOperator(); }
  else if (k >= '1' && k <= '9') equipWeapon(parseInt(k, 10) - 1);
  else if (k === '0') equipWeapon(9);
});
window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  if (mode !== 'PLAY') return;
  if (e.button === 2) {
    isAiming = true;
    return;
  }
  pointerDragging = true;
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
  if (!activeCar && e.button === 0) mouseFiring = true;
});
window.addEventListener('pointermove', (e) => {
  if (mode !== 'PLAY') return;
  if (document.pointerLockElement === canvas) {
    camYaw -= e.movementX * 0.0026;
    camPitch = THREE.MathUtils.clamp(camPitch + e.movementY * 0.002, -0.18, 0.72);
  } else if (pointerDragging) {
    const dx = e.clientX - lastPointerX;
    const dy = e.clientY - lastPointerY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    camYaw -= dx * 0.0045;
    camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.0035, -0.15, 0.72);
  }
});
window.addEventListener('pointerup', (e) => {
  if (e.button === 2) isAiming = false;
  pointerDragging = false;
  mouseFiring = false;
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('wheel', (e) => {
  if (mode !== 'PLAY') return;
  const dir = e.deltaY > 0 ? 1 : -1;
  cycleUnlockedWeapon(dir);
}, { passive: true });

// Mobile Touch Joystick binding
const joyBase = $('touch-joy');
const joyKnob = $('touch-knob');
if (joyBase) {
  let jActive = false;
  const handleJoy = (e) => {
    const r = joyBase.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const dx = (e.clientX - cx) / (r.width * 0.42);
    const dy = (e.clientY - cy) / (r.height * 0.42);
    const mag = Math.hypot(dx, dy);
    joyX = mag > 1 ? dx / mag : dx;
    joyY = mag > 1 ? dy / mag : dy;
    joyKnob.style.transform = `translate(${joyX * 28}px, ${joyY * 28}px)`;
  };
  joyBase.addEventListener('pointerdown', (e) => { e.stopPropagation(); jActive = true; audio.unlock(); handleJoy(e); });
  window.addEventListener('pointermove', (e) => { if (jActive) handleJoy(e); });
  window.addEventListener('pointerup', () => { jActive = false; joyX = 0; joyY = 0; joyKnob.style.transform = ''; });
}

// ── Actions (Vehicle Enter/Exit, Fast Travel, Armory, Operator, Cutscenes) ──
function toggleVehicle() {
  if (activeCar) {
    // Exit vehicle onto driver side
    const sideX = Math.cos(activeCar.heading) * 3.0;
    const sideZ = -Math.sin(activeCar.heading) * 3.0;
    playerPos.set(activeCar.root.position.x + sideX, getTerrainHeight(activeCar.root.position.x + sideX, activeCar.root.position.z + sideZ), activeCar.root.position.z + sideZ);
    activeCar.speed *= 0.25;
    activeCar = null;
    tonyMesh.root.visible = true;
    aliMesh.root.visible = true;
    showBanner('ON FOOT', 'COMBAT READY • ALL 10 WEAPONS ONLINE', '#fbbf24');
    refreshHud();
    return;
  }
  // Find nearest vehicle within 14m
  let best = null;
  let bestD = 14;
  for (const v of vehicles) {
    const d = v.root.position.distanceTo(playerPos);
    if (d < bestD) { bestD = d; best = v; }
  }
  if (best) {
    activeCar = best;
    camYaw = best.heading + Math.PI;
    tonyMesh.root.visible = false;
    aliMesh.root.visible = false;
    if (best.kind === 'darak') audio.playSirenBlip();
    showBanner(best.name, 'W/S DRIVE • A/D STEER • SHIFT NITRO • E EXIT', '#38bdf8');
    refreshHud();
  } else {
    // Summon Eliya's G-Class nearby if no car is in range!
    const v = vehicles[0];
    const sx = playerPos.x + 5;
    const sz = playerPos.z + 5;
    v.root.position.set(sx, getTerrainHeight(sx, sz), sz);
    v.speed = 0;
    activeCar = v;
    tonyMesh.root.visible = false;
    aliMesh.root.visible = false;
    showBanner(v.name, 'DELIVERED BY FIXER • SHIFT FOR NITRO BOOST', '#fbbf24');
    refreshHud();
  }
}

function equipWeapon(idx) {
  if (idx < 0 || idx >= WEAPONS.length) return;
  if (!blood.isWeaponUnlocked(idx)) {
    showBanner(`${WEAPONS[idx].name} LOCKED`, 'BUILD RESPECT OR TAP "UNLOCK ALL" IN ARMORY (B)', '#f43f5e');
    return;
  }
  activeWeapon = idx;
  refreshHud();
}

function cycleUnlockedWeapon(dir) {
  for (let s = 1; s <= WEAPONS.length; s++) {
    const cand = (activeWeapon + dir * s + WEAPONS.length) % WEAPONS.length;
    if (blood.isWeaponUnlocked(cand)) { activeWeapon = cand; refreshHud(); return; }
  }
}

function switchOperator() {
  const op = blood.toggleOperator();
  showBanner(op === 0 ? 'OPERATOR: TONY' : 'OPERATOR: ALI', op === 0 ? 'HEAVY ARMOR & RPG SPECIALIST' : 'AGILE FLANKER & MARKSMAN', op === 0 ? '#fbbf24' : '#38bdf8');
  refreshHud();
}

function cycleTimeOfDay() {
  const name = world.setTimeOfDay(world.getTimeIndex() + 1);
  showBanner(name, 'DYNAMIC LEBANON ATMOSPHERE • PBR SKY', '#fbbf24');
}

function fastTravelToRegion(regionId) {
  const r = REGIONS[regionId];
  if (!r) return;
  closeAllModals();
  const tx = r.x - 16;
  const tz = r.z + 24;
  const ty = getTerrainHeight(tx, tz);
  if (activeCar) {
    activeCar.root.position.set(tx, ty, tz);
    activeCar.speed = 0;
  }
  playerPos.set(tx, ty, tz);
  wingmanPos.set(tx + 5, getTerrainHeight(tx + 5, tz + 4), tz + 4);
  currentRegionId = r.id;
  showBanner(`ARRIVED: ${r.name}`, `${r.subtitle} • ${r.faction}`, r.accent);
  refreshHud();
}

function startStoryCutscene(idx = 0) {
  closeAllModals();
  mode = 'CUTSCENE';
  $('title-screen').classList.add('hidden');
  $('hud').classList.add('hidden');
  $('cutscene-ui').classList.remove('hidden');
  audio.unlock();
  audio.playCutsceneSting();
  director.start(idx);
}

director.onSceneChange = (s, idx, total) => {
  $('cs-act').textContent = `${s.act} (${idx + 1}/${total})`;
  $('cs-title').textContent = s.title;
  $('cs-speaker').textContent = s.speaker;
  $('cs-line').textContent = s.line;
  audio.playCutsceneSting();
};

director.onFinish = () => {
  mode = 'PLAY';
  $('cutscene-ui').classList.add('hidden');
  $('hud').classList.remove('hidden');
  showBanner('BEIRUT CORNICHE • OPEN WORLD', 'DRIVE WITH [E] • ALL 11 REGIONS • SHOOT TO BUILD RESPECT', '#fbbf24');
  refreshHud();
};

function enterFreeRoam() {
  audio.unlock();
  mode = 'PLAY';
  $('title-screen').classList.add('hidden');
  $('cutscene-ui').classList.add('hidden');
  $('hud').classList.remove('hidden');
  world.setTimeOfDay(0);
  showBanner('THE GRAND MASQUERADE • BEIRUT', 'PRESS [E] TO DRIVE • [M] LEBANON MAP • [B] 10-WEAPON ARMORY', '#fbbf24');
  refreshHud();
}

// ── Modals & HUD Rendering ──────────────────────────────────────────────────
function closeAllModals() {
  $('map-modal').classList.add('hidden');
  $('armory-modal').classList.add('hidden');
}

function toggleOverlay(id) {
  const el = $(id);
  const willShow = el.classList.contains('hidden');
  closeAllModals();
  if (willShow) {
    el.classList.remove('hidden');
    if (id === 'map-modal') renderLebanonMapModal();
    if (id === 'armory-modal') renderArmoryModal();
  }
}

function renderLebanonMapModal() {
  const container = $('map-pins');
  container.innerHTML = '';
  for (const r of REGIONS) {
    const cleared = ((blood.state.clearedMask >> r.id) & 1) !== 0;
    const btn = document.createElement('button');
    btn.className = `map-pin ${r.id === currentRegionId ? 'active' : ''} ${cleared ? 'cleared' : ''}`;
    btn.style.left = `${r.mapX * 100}%`;
    btn.style.top = `${r.mapY * 100}%`;
    btn.innerHTML = `<span class="pin-dot" style="background:${r.accent}"></span><span class="pin-lbl">${r.name}</span>`;
    btn.onclick = () => fastTravelToRegion(r.id);
    container.appendChild(btn);
  }
}

function renderArmoryModal() {
  const grid = $('armory-grid');
  grid.innerHTML = '';
  for (const w of WEAPONS) {
    const unlocked = blood.isWeaponUnlocked(w.id);
    const equipped = activeWeapon === w.id;
    const card = document.createElement('button');
    card.className = `armory-card ${equipped ? 'equipped' : ''} ${unlocked ? '' : 'locked'}`;
    card.innerHTML = `
      <div class="w-num">#${w.id === 9 ? 0 : w.id + 1}</div>
      <div class="w-name">${w.name}</div>
      <div class="w-stats">DMG ${w.dmg}${w.blast ? ' • BLAST' : w.pierce ? ' • PIERCE' : ''}</div>
      <div class="w-status">${equipped ? '★ EQUIPPED' : unlocked ? 'EQUIP' : 'LOCKED'}</div>
    `;
    card.onclick = () => {
      if (unlocked) { equipWeapon(w.id); renderArmoryModal(); }
    };
    grid.appendChild(card);
  }
}

function refreshHud() {
  const st = blood.state;
  $('hud-respect').textContent = String(st.respect);
  $('hud-rank').textContent = blood.respectRank();
  $('hud-cash').textContent = `$${st.cash.toLocaleString()}`;
  $('hud-stars').textContent = '★'.repeat(wantedStars) + '☆'.repeat(5 - wantedStars);
  $('hud-weapon').textContent = WEAPONS[activeWeapon].name;
  $('hud-op').textContent = st.operator === 0 ? 'TONY' : 'ALI';
  $('hud-hp-fill').style.width = `${Math.max(0, Math.min(100, (playerHP / playerMaxHP) * 100))}%`;
  const r = REGIONS[currentRegionId];
  $('hud-region').textContent = r.name;
  $('hud-region-sub').textContent = activeCar ? activeCar.name : r.subtitle;
  const carBtn = $('btn-car');
  if (carBtn) carBtn.textContent = activeCar ? 'EXIT CAR [E]' : 'DRIVE CAR [E]';

  // Sync hotbar
  const bar = $('weapon-hotbar');
  if (bar) {
    bar.innerHTML = '';
    for (const w of WEAPONS) {
      const unlocked = blood.isWeaponUnlocked(w.id);
      const b = document.createElement('button');
      b.className = `hot-slot ${activeWeapon === w.id ? 'active' : ''} ${unlocked ? '' : 'locked'}`;
      b.textContent = `${w.id === 9 ? 0 : w.id + 1} ${w.short}`;
      b.onclick = () => equipWeapon(w.id);
      bar.appendChild(b);
    }
  }
}

// ── Wire UI Buttons ─────────────────────────────────────────────────────────
$('btn-play-story').onclick = () => startStoryCutscene(0);
$('btn-free-roam').onclick = () => enterFreeRoam();
$('btn-cs-next').onclick = () => director.next();
$('btn-cs-skip').onclick = () => director.stop();
$('btn-map').onclick = () => toggleOverlay('map-modal');
$('btn-armory').onclick = () => toggleOverlay('armory-modal');
$('btn-time').onclick = () => cycleTimeOfDay();
$('btn-story').onclick = () => startStoryCutscene(0);
$('btn-op').onclick = () => switchOperator();
$('btn-car').onclick = () => toggleVehicle();
$('btn-audio').onclick = () => {
  audio.unlock();
  const muted = audio.toggleMute();
  $('btn-audio').textContent = muted ? 'AUDIO OFF' : 'AUDIO ON';
};
$('btn-unlock-all').onclick = () => {
  blood.unlockAllWeapons();
  equipWeapon(9); // Immediately equip RPG-7!
  renderArmoryModal();
  refreshHud();
  showBanner('ALL 10 WEAPONS UNLOCKED', 'RPG-7, PKM LMG, SVD SNIPER, M79 & AUTO SHOTGUN READY', '#4ade80');
};
$('btn-close-map').onclick = closeAllModals;
$('btn-close-armory').onclick = closeAllModals;
$('btn-touch-fire')?.addEventListener('pointerdown', (e) => { e.stopPropagation(); mouseFiring = true; audio.unlock(); });
$('btn-touch-fire')?.addEventListener('pointerup', () => { mouseFiring = false; });

// ── GTA-Style Rotating GPS Minimap Renderer ─────────────────────────────────
function drawMinimap() {
  const w = minimap.width;
  const h = minimap.height;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const scale = 0.24; // meters -> pixels

  mctx.clearRect(0, 0, w, h);
  // Deep Mediterranean sea base
  mctx.fillStyle = '#071b2e';
  mctx.fillRect(0, 0, w, h);

  const focus = activeCar ? activeCar.root.position : playerPos;
  const rot = camYaw;

  const toMap = (wx, wz) => {
    const dx = (wx - focus.x) * scale;
    const dz = (wz - focus.z) * scale;
    const cs = Math.cos(rot);
    const sn = Math.sin(rot);
    return [cx + (dx * cs - dz * sn), cy + (dx * sn + dz * cs)];
  };

  // Landmass polygon east of coastline
  mctx.fillStyle = '#1b2230';
  mctx.beginPath();
  for (let z = -1050; z <= 900; z += 55) {
    const [mx, my] = toMap(coastX(z), z);
    if (z === -1050) mctx.moveTo(mx, my);
    else mctx.lineTo(mx, my);
  }
  const [ex1, ey1] = toMap(900, 900);
  const [ex2, ey2] = toMap(900, -1050);
  mctx.lineTo(ex1, ey1);
  mctx.lineTo(ex2, ey2);
  mctx.closePath();
  mctx.fill();

  // Coastal & Mountain Highways
  mctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
  mctx.lineWidth = 2.5;
  const drawPath = (pts) => {
    mctx.beginPath();
    pts.forEach(([x, z], i) => {
      const [mx, my] = toMap(x, z);
      if (i === 0) mctx.moveTo(mx, my);
      else mctx.lineTo(mx, my);
    });
    mctx.stroke();
  };
  drawPath([[-165, 760], [-125, 375], [-98, 30], [-55, -215], [-42, -435], [-18, -690], [165, -915]]);
  drawPath([[-98, 30], [255, 15], [565, 105]]);
  drawPath([[255, 15], [465, -265], [165, -915]]);

  // Regions
  for (const r of REGIONS) {
    const [mx, my] = toMap(r.x, r.z);
    if (mx < -20 || mx > w + 20 || my < -20 || my > h + 20) continue;
    mctx.fillStyle = r.accent;
    mctx.beginPath();
    mctx.arc(mx, my, 4.2, 0, Math.PI * 2);
    mctx.fill();
  }

  // Vehicles (cyan squares)
  mctx.fillStyle = '#38bdf8';
  for (const v of vehicles) {
    const [mx, my] = toMap(v.root.position.x, v.root.position.z);
    mctx.fillRect(mx - 2.2, my - 2.2, 4.4, 4.4);
  }

  // Hostiles (red blips)
  for (const e of enemies) {
    if (!e.alive) continue;
    const [mx, my] = toMap(e.pos.x, e.pos.z);
    mctx.fillStyle = e.isBoss ? '#ff1e45' : '#f87171';
    mctx.beginPath();
    mctx.arc(mx, my, e.isBoss ? 5 : 2.8, 0, Math.PI * 2);
    mctx.fill();
  }

  // Player arrow centered
  mctx.fillStyle = '#ffffff';
  mctx.beginPath();
  mctx.moveTo(cx, cy - 7);
  mctx.lineTo(cx + 5, cy + 6);
  mctx.lineTo(cx, cy + 3);
  mctx.lineTo(cx - 5, cy + 6);
  mctx.closePath();
  mctx.fill();
}

// ── Main 60FPS Simulation & Render Loop ─────────────────────────────────────
const clock = new THREE.Clock();
let elapsed = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  elapsed += dt;

  const isNight = world.getTimeIndex() === 1;
  for (const v of vehicles) v.updateVisuals(dt, elapsed, isNight);

  if (mode === 'TITLE') {
    // Sweeping GTA-style Live 3D Aerial Orbit over Beirut Corniche, Raouche Rocks & Eliya Citadel!
    const ang = elapsed * 0.14;
    camera.position.set(
      -95 + Math.cos(ang) * 92,
      36 + Math.sin(elapsed * 0.35) * 9,
      20 + Math.sin(ang) * 95
    );
    camera.lookAt(-30, 18, -10);
    world.updateWorld(elapsed, new THREE.Vector3(-45, 5, 10));
    composer.render();
    return;
  }

  if (mode === 'CUTSCENE') {
    director.update(dt);
    world.updateWorld(elapsed, camera.position);
    composer.render();
    return;
  }

  // ── PLAY MODE: Seamless Vehicle Driving OR Third-Person On-Foot Combat ────
  const fwdInput = (keys['w'] || keys['arrowup'] ? 1 : 0) - (keys['s'] || keys['arrowdown'] ? 1 : 0) - joyY;
  const sideInput = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0) + joyX;
  const boost = !!(keys['shift']);

  if (activeCar) {
    // Realistic Arcade-Sim 3D Vehicle Physics
    const nitroMult = boost ? 1.48 : 1.0;
    const targetAccel = fwdInput * activeCar.accel * nitroMult;
    if (Math.abs(fwdInput) > 0.05) {
      activeCar.speed += targetAccel * dt;
    } else {
      activeCar.speed *= Math.pow(0.24, dt);
    }
    const maxS = activeCar.maxSpeed * nitroMult;
    activeCar.speed = THREE.MathUtils.clamp(activeCar.speed, -22, maxS);

    if (Math.abs(activeCar.speed) > 0.8) {
      const steerFactor = Math.min(1, Math.abs(activeCar.speed) / 14);
      const dirSign = activeCar.speed >= 0 ? 1 : -1;
      activeCar.heading -= sideInput * 2.15 * steerFactor * dirSign * dt;
    }

    activeCar.root.position.x += Math.sin(activeCar.heading) * activeCar.speed * dt;
    activeCar.root.position.z += Math.cos(activeCar.heading) * activeCar.speed * dt;
    world.resolveCollisions(activeCar.root.position, 2.8);
    const groundY = getTerrainHeight(activeCar.root.position.x, activeCar.root.position.z);
    activeCar.root.position.y = THREE.MathUtils.lerp(activeCar.root.position.y, groundY, Math.min(1, dt * 14));
    activeCar.root.rotation.y = activeCar.heading;
    // Dynamic body roll on high-speed turns!
    activeCar.root.rotation.z = THREE.MathUtils.lerp(activeCar.root.rotation.z, sideInput * Math.min(1, Math.abs(activeCar.speed) / 35) * 0.09, dt * 8);

    playerPos.copy(activeCar.root.position);
    audio.updateEngine(true, Math.abs(activeCar.speed) / activeCar.maxSpeed, boost);

    // Roadkill Syndicate hostiles at high speed!
    if (Math.abs(activeCar.speed) > 16) {
      for (const e of enemies) {
        if (e.alive && e.pos.distanceTo(activeCar.root.position) < 3.4) {
          damageEnemy(e, 140);
        }
      }
    }

    // Smooth Chase Camera aligned behind vehicle heading
    if (!pointerDragging) {
      const targetYaw = activeCar.heading + Math.PI;
      let diff = targetYaw - camYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      camYaw += diff * Math.min(1, dt * 3.8);
    }
    const camDist = camMode === 2 ? 7.5 : 13.5 + Math.abs(activeCar.speed) * 0.08;
    const camH = camMode === 2 ? 3.2 : 5.4;
    const desiredCam = new THREE.Vector3(
      activeCar.root.position.x + Math.sin(camYaw) * camDist,
      activeCar.root.position.y + camH + camPitch * 6,
      activeCar.root.position.z + Math.cos(camYaw) * camDist
    );
    camera.position.lerp(desiredCam, Math.min(1, dt * 8));
    camera.lookAt(activeCar.root.position.x, activeCar.root.position.y + 1.8, activeCar.root.position.z);
  } else {
    audio.updateEngine(false, 0, false);
    // On-Foot 3rd-Person Movement relative to Camera Yaw
    const forward = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw));
    const right = new THREE.Vector3(Math.cos(camYaw), 0, -Math.sin(camYaw));
    const move = new THREE.Vector3()
      .addScaledVector(forward, fwdInput)
      .addScaledVector(right, sideInput);
    const speed = (boost ? 21 : 13) * (blood.state.operator === 1 ? 1.12 : 1.0);
    if (move.lengthSq() > 0.001) {
      move.normalize();
      playerPos.addScaledVector(move, speed * dt);
      playerYaw = Math.atan2(move.x, move.z);
    }
    if (mouseFiring || isAiming) {
      playerYaw = Math.atan2(-Math.sin(camYaw), -Math.cos(camYaw));
    }
    world.resolveCollisions(playerPos, 1.1);
    playerPos.y = getTerrainHeight(playerPos.x, playerPos.z);

    const activeChar = blood.state.operator === 0 ? tonyMesh : aliMesh;
    const partnerChar = blood.state.operator === 0 ? aliMesh : tonyMesh;
    activeChar.root.position.copy(playerPos);
    activeChar.root.rotation.y = playerYaw;
    activeChar.animateWalk(move.length() * speed, elapsed);

    // AI Wingman (Ali or Tony) follows smoothly & covers your flank!
    const wTarget = playerPos.clone().add(new THREE.Vector3(Math.cos(playerYaw) * 3.4, 0, -Math.sin(playerYaw) * 3.4));
    const wDiff = wTarget.sub(wingmanPos);
    wDiff.y = 0;
    const wDist = wDiff.length();
    if (wDist > 2.2) {
      wDiff.normalize();
      wingmanPos.addScaledVector(wDiff, Math.min(wDist, 14 * dt));
      partnerChar.root.rotation.y = Math.atan2(wDiff.x, wDiff.z);
      partnerChar.animateWalk(11, elapsed + 1.2);
    } else {
      partnerChar.animateWalk(0, elapsed);
    }
    wingmanPos.y = getTerrainHeight(wingmanPos.x, wingmanPos.z);
    partnerChar.root.position.copy(wingmanPos);

    // Player Firing (Click / Space / F)
    fireCooldown = Math.max(0, fireCooldown - dt);
    if ((mouseFiring || keys[' '] || keys['f']) && fireCooldown <= 0) {
      const aimDir = new THREE.Vector3();
      camera.getWorldDirection(aimDir);
      // Soft auto-aim assist toward nearby hostile near crosshair for ultra-satisfying gunplay!
      let bestTarget = null;
      let bestDot = 0.92;
      for (const e of enemies) {
        if (!e.alive) continue;
        const toE = e.pos.clone().add(new THREE.Vector3(0, 1.35, 0)).sub(playerPos.clone().add(new THREE.Vector3(0, 1.5, 0)));
        if (toE.length() > 115) continue;
        toE.normalize();
        const dot = toE.dot(aimDir);
        if (dot > bestDot) { bestDot = dot; bestTarget = toE; }
      }
      const shootDir = bestTarget || aimDir;
      const muzzlePos = playerPos.clone().add(new THREE.Vector3(0, 1.55, 0)).addScaledVector(shootDir, 1.1);
      fireWeapon(muzzlePos, shootDir, activeWeapon, true);
      fireCooldown = WEAPONS[activeWeapon].rate;
    }

    // Over-The-Shoulder / Third-Person Cinematic Camera
    const shoulder = isAiming || camMode === 1 ? 1.15 : 0.7;
    const dist = isAiming ? 3.8 : camMode === 1 ? 5.2 : 8.2;
    const camH = isAiming ? 2.15 : 3.4;
    const desiredCam = new THREE.Vector3(
      playerPos.x + Math.sin(camYaw) * dist + Math.cos(camYaw) * shoulder,
      playerPos.y + camH + camPitch * 4.5,
      playerPos.z + Math.cos(camYaw) * dist - Math.sin(camYaw) * shoulder
    );
    camera.position.lerp(desiredCam, Math.min(1, dt * 11));
    const lookTarget = new THREE.Vector3(
      playerPos.x - Math.sin(camYaw) * 18,
      playerPos.y + 1.8 - camPitch * 12,
      playerPos.z - Math.cos(camYaw) * 18
    );
    camera.lookAt(lookTarget);
  }

  // Apply Explosion & Gunfire Screen Shake
  if (screenShake > 0.01) {
    camera.position.x += (Math.random() - 0.5) * screenShake;
    camera.position.y += (Math.random() - 0.5) * screenShake;
    screenShake *= Math.pow(0.02, dt);
  }

  // ── AI Enemies & Wingman Combat Simulation ────────────────────────────────
  const focusPos = activeCar ? activeCar.root.position : playerPos;
  let nearbyHostiles = 0;

  wingmanFireCd = Math.max(0, wingmanFireCd - dt);
  for (const e of enemies) {
    if (!e.alive) {
      e.respawnTimer -= dt;
      if (e.respawnTimer <= 0) {
        e.alive = true;
        e.hp = e.maxHp;
        e.pos.set(e.homeX, getTerrainHeight(e.homeX, e.homeZ), e.homeZ);
        e.mesh.root.visible = true;
      }
      continue;
    }
    const dist = e.pos.distanceTo(focusPos);
    if (dist < 78) {
      nearbyHostiles += 1;
      const toPlayer = focusPos.clone().sub(e.pos);
      toPlayer.y = 0;
      const yaw = Math.atan2(toPlayer.x, toPlayer.z);
      e.mesh.root.rotation.y = yaw;
      if (dist > 18) {
        toPlayer.normalize();
        e.pos.addScaledVector(toPlayer, (e.isBoss ? 7.2 : 5.5) * dt);
        e.pos.y = getTerrainHeight(e.pos.x, e.pos.z);
        e.mesh.animateWalk(6, elapsed + e.homeX);
      } else {
        e.mesh.animateWalk(0, elapsed);
      }
      // Enemy fires at player
      e.fireCd -= dt;
      if (e.fireCd <= 0 && dist < 64) {
        e.fireCd = e.isBoss ? 0.65 : 1.45 + Math.random() * 0.9;
        const shotDir = focusPos.clone().add(new THREE.Vector3(0, 1.2, 0)).sub(e.pos.clone().add(new THREE.Vector3(0, 1.5, 0))).normalize();
        fireWeapon(e.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), shotDir, e.isBoss ? 3 : 0, false);
      }
      // Wingman returns fire!
      if (!activeCar && wingmanFireCd <= 0 && dist < 52) {
        wingmanFireCd = 0.55;
        const wDir = e.pos.clone().add(new THREE.Vector3(0, 1.4, 0)).sub(wingmanPos.clone().add(new THREE.Vector3(0, 1.5, 0))).normalize();
        fireWeapon(wingmanPos.clone().add(new THREE.Vector3(0, 1.5, 0)), wDir, 3, true);
      }
    }
  }
  audio.intensity = THREE.MathUtils.lerp(audio.intensity, nearbyHostiles > 0 || wantedStars >= 3 ? 0.85 : 0.12, dt * 2);

  // Passive HP regen out of heavy fire & Wanted cool-down
  if (nearbyHostiles === 0 && playerHP < playerMaxHP) {
    playerHP = Math.min(playerMaxHP, playerHP + dt * 5);
  }
  if (wantedTimer > 0) {
    wantedTimer -= dt;
    if (wantedTimer <= 0 && wantedStars > 1) { wantedStars -= 1; wantedTimer = 18; refreshHud(); }
  }

  // ── Update Projectiles, Explosions & Sparks ───────────────────────────────
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.life -= dt;
    p.vel.y -= p.gravity * dt;
    p.pos.addScaledVector(p.vel, dt);

    let hit = p.life <= 0 || p.pos.y <= getTerrainHeight(p.pos.x, p.pos.z) + 0.1;
    if (!hit && p.fromPlayer) {
      for (const e of enemies) {
        if (!e.alive) continue;
        if (Math.hypot(p.pos.x - e.pos.x, p.pos.z - e.pos.z) < 1.65 && Math.abs(p.pos.y - (e.pos.y + 1.2)) < 1.6) {
          damageEnemy(e, p.dmg);
          if (!p.pierce) { hit = true; break; }
        }
      }
    } else if (!hit && !p.fromPlayer) {
      if (p.pos.distanceTo(focusPos.clone().add(new THREE.Vector3(0, 1.2, 0))) < (activeCar ? 2.8 : 1.2)) {
        hit = true;
        playerHP -= activeCar ? p.dmg * 0.35 : p.dmg;
        if (playerHP <= 0) {
          // Player died -> ONLY event allowed to reduce Respect (formally proved in Blood!)
          blood.recordDeath();
          playerHP = playerMaxHP;
          activeCar = null;
          tonyMesh.root.visible = true;
          aliMesh.root.visible = true;
          playerPos.set(-88, getTerrainHeight(-88, 44), 44);
          showBanner('WASTED', 'RESPECT DROPPED (BLOOD PKG/VERIFY INVARIANT) • RESPAWNED AT CORNICHE', '#ef4444');
        }
        refreshHud();
      }
    }

    if (hit) {
      if (p.blast > 0) spawnExplosion(p.pos, p.blast, p.dmg, p.fromPlayer);
      scene.remove(p.mesh);
      projectiles.splice(i, 1);
    }
  }

  for (let i = explosions.length - 1; i >= 0; i--) {
    const ex = explosions[i];
    ex.t += dt;
    const u = ex.t / 0.65;
    if (u >= 1) {
      scene.remove(ex.core, ex.ring, ex.light);
      explosions.splice(i, 1);
      continue;
    }
    ex.core.scale.setScalar(1 + u * ex.maxR);
    ex.core.material.opacity = (1 - u) * 0.92;
    ex.ring.scale.setScalar(1 + u * ex.maxR * 2.2);
    ex.ring.material.opacity = (1 - u) * 0.85;
    ex.light.intensity = (1 - u) * 95;
  }

  for (let i = sparks.length - 1; i >= 0; i--) {
    const sp = sparks[i];
    sp.t += dt;
    sp.vel.y -= 24 * dt;
    sp.mesh.position.addScaledVector(sp.vel, dt);
    if (sp.t >= sp.life) {
      scene.remove(sp.mesh);
      sparks.splice(i, 1);
    }
  }

  // Detect seamless Lebanese region transitions as you drive across the country!
  const nearest = world.getNearestRegion(focusPos.x, focusPos.z);
  if (nearest.id !== currentRegionId) {
    currentRegionId = nearest.id;
    showBanner(`ENTERING ${nearest.name}`, `${nearest.subtitle} • ${nearest.faction}`, nearest.accent);
    refreshHud();
  }

  // Keep HUD HP bar live
  $('hud-hp-fill').style.width = `${Math.max(0, Math.min(100, (playerHP / playerMaxHP) * 100))}%`;
  const speedEl = $('hud-speed');
  if (speedEl) {
    speedEl.textContent = activeCar ? `${Math.round(Math.abs(activeCar.speed) * 3.2)} KM/H` : 'ON FOOT';
  }

  world.updateWorld(elapsed, focusPos);
  drawMinimap();
  composer.render();
}

// Expose live debug/playtest inspection hook cleanly
window.__GM3D = {
  getState: () => ({
    mode,
    wasmActive: blood.wasmActive,
    respect: blood.state.respect,
    region: REGIONS[currentRegionId].name,
    inCar: !!activeCar,
    carName: activeCar?.name || null,
    weapon: WEAPONS[activeWeapon].name,
    timeOfDay: world.TIME_PRESETS[world.getTimeIndex()].name,
    pos: [Math.round(playerPos.x), Math.round(playerPos.z)],
  }),
  enterFreeRoam,
  startStoryCutscene,
  fastTravelToRegion,
  toggleVehicle,
  cycleTimeOfDay,
  unlockAll: () => $('btn-unlock-all').click(),
  fireDemoRpg: () => {
    blood.unlockAllWeapons();
    equipWeapon(9);
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const origin = (activeCar ? activeCar.root.position : playerPos).clone().add(new THREE.Vector3(0, 2.2, 0)).addScaledVector(dir, 2.5);
    fireWeapon(origin, dir, 9, true);
    refreshHud();
  },
};

refreshHud();
animate();
