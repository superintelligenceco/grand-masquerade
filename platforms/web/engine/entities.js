// Articulated 3D Characters (Tony, Ali, Eliya Goldratt, Nadine, Col. Tarek, Syndicate Hostiles),
// 5 Drivable 3D Vehicle Classes (G-Wagon, Darak Cruiser w/ volumetric sirens, Crimson GT, Technical, Taxi),
// and All 10 Weapons + Explosions & Particles for THE GRAND MASQUERADE.

import * as THREE from 'three';

export const WEAPONS = [
  { id: 0, name: '9MM PISTOL', short: 'PISTOL', dmg: 26, rate: 0.24, speed: 125, pellets: 1, spread: 0.015, blast: 0, color: '#fde68a', ammo: '∞' },
  { id: 1, name: 'MP5 SMG', short: 'MP5', dmg: 18, rate: 0.095, speed: 135, pellets: 1, spread: 0.042, blast: 0, color: '#38bdf8', ammo: '∞' },
  { id: 2, name: 'PUMP SHOTGUN', short: 'SHOTGUN', dmg: 17, rate: 0.62, speed: 112, pellets: 7, spread: 0.13, blast: 0, color: '#fb923c', ammo: '∞' },
  { id: 3, name: 'AK-47 RIFLE', short: 'AK-47', dmg: 31, rate: 0.125, speed: 150, pellets: 1, spread: 0.026, blast: 0, color: '#facc15', ammo: '∞' },
  { id: 4, name: 'FRAG GRENADE', short: 'FRAG', dmg: 135, rate: 0.82, speed: 46, pellets: 1, spread: 0.02, blast: 15, color: '#4ade80', gravity: 28, ammo: '∞' },
  { id: 5, name: 'SVD SNIPER', short: 'SVD', dmg: 145, rate: 0.72, speed: 240, pellets: 1, spread: 0.002, blast: 0, color: '#60a5fa', pierce: true, ammo: '∞' },
  { id: 6, name: 'AUTO SHOTGUN', short: 'AUTO-SG', dmg: 16, rate: 0.22, speed: 118, pellets: 6, spread: 0.15, blast: 0, color: '#fb7185', ammo: '∞' },
  { id: 7, name: 'PKM LMG', short: 'PKM LMG', dmg: 27, rate: 0.075, speed: 155, pellets: 1, spread: 0.048, blast: 0, color: '#f59e0b', ammo: '∞' },
  { id: 8, name: 'M79 LAUNCHER', short: 'M79', dmg: 150, rate: 0.68, speed: 68, pellets: 1, spread: 0.02, blast: 17, color: '#f97316', gravity: 18, ammo: '∞' },
  { id: 9, name: 'RPG-7 ROCKET', short: 'RPG-7', dmg: 240, rate: 1.05, speed: 92, pellets: 1, spread: 0.01, blast: 24, color: '#ff2e4c', rocket: true, ammo: '∞' },
];

// ── Articulated 3D Character Mesh Builder ────────────────────────────────────
export function createCharacterMesh({
  jacket = '#1e2430',
  shirt = '#e5e7eb',
  pants = '#111827',
  skin = '#c9936d',
  hair = '#1a1512',
  accent = '#f59e0b',
  scale = 1.0,
  isBoss = false,
  hasSunglasses = true,
}) {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const mJacket = new THREE.MeshStandardMaterial({ color: jacket, roughness: 0.55, metalness: 0.15 });
  const mShirt = new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.7 });
  const mPants = new THREE.MeshStandardMaterial({ color: pants, roughness: 0.8 });
  const mSkin = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.65 });
  const mHair = new THREE.MeshStandardMaterial({ color: hair, roughness: 0.9 });
  const mAccent = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.35, metalness: 0.7 });
  const mGun = new THREE.MeshStandardMaterial({ color: '#1b1e24', roughness: 0.35, metalness: 0.85 });

  // Legs (articulated pivots at hip)
  const legGeo = new THREE.BoxGeometry(0.28, 0.95, 0.30);
  const legL = new THREE.Mesh(legGeo, mPants);
  legL.position.set(-0.19, 0.48, 0);
  legL.castShadow = true;
  const legR = new THREE.Mesh(legGeo, mPants);
  legR.position.set(0.19, 0.48, 0);
  legR.castShadow = true;
  root.add(legL, legR);

  // Torso (tailored jacket + shirt V)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.88, 0.42), mJacket);
  torso.position.y = 1.38;
  torso.castShadow = true;
  root.add(torso);

  const tie = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.44), isBoss ? mAccent : mShirt);
  tie.position.set(0, 1.44, 0.01);
  root.add(tie);

  // Head + Hair + Noir Sunglasses
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.42), mSkin);
  head.position.y = 2.08;
  head.castShadow = true;
  root.add(head);

  const hairCap = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.45), mHair);
  hairCap.position.set(0, 2.27, -0.02);
  root.add(hairCap);

  if (hasSunglasses) {
    const shades = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.10, 0.12),
      new THREE.MeshStandardMaterial({ color: '#05070d', roughness: 0.1, metalness: 0.95 })
    );
    shades.position.set(0, 2.11, 0.21);
    root.add(shades);
  }

  // Arms + 3D Weapon Rig
  const armGeo = new THREE.BoxGeometry(0.22, 0.78, 0.24);
  const armL = new THREE.Mesh(armGeo, mJacket);
  armL.position.set(-0.50, 1.40, 0.08);
  armL.rotation.x = -0.55;
  root.add(armL);

  const armR = new THREE.Group();
  armR.position.set(0.48, 1.66, 0);
  const armRMesh = new THREE.Mesh(armGeo, mJacket);
  armRMesh.position.set(0, -0.28, 0.22);
  armRMesh.rotation.x = -1.25;
  armR.add(armRMesh);

  // Rifle / Launcher mesh held forward
  const gunBody = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.95), mGun);
  gunBody.position.set(0, -0.24, 0.76);
  armR.add(gunBody);
  const muzzleLight = new THREE.PointLight('#ffaa33', 0, 14, 1.8);
  muzzleLight.position.set(0, -0.22, 1.35);
  armR.add(muzzleLight);
  root.add(armR);

  // Boss glowing aura ring
  if (isBoss) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.45, 24),
      new THREE.MeshBasicMaterial({ color: '#ff1e45', side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.y = 0.08;
    root.add(ring);
  }

  return {
    root, legL, legR, armL, armR, gunBody, muzzleLight,
    animateWalk(speed, t) {
      const s = Math.min(1, speed / 12);
      const swing = Math.sin(t * 11.5) * 0.65 * s;
      legL.rotation.x = swing;
      legR.rotation.x = -swing;
      armL.rotation.x = -0.55 - swing * 0.45;
      torso.position.y = 1.38 + Math.abs(Math.cos(t * 11.5)) * 0.06 * s;
    },
  };
}

// ── Detailed Drivable 3D Vehicle Factory ─────────────────────────────────────
export function createVehicleMesh(kind = 'gwagon') {
  const root = new THREE.Group();

  const specs = {
    gwagon: {
      name: "ELIYA'S MATTE-BLACK G-CLASS",
      body: '#11141c', trim: '#d4af37', w: 2.35, h: 1.55, l: 4.95, cabinH: 0.95, maxSpeed: 64, accel: 38,
    },
    darak: {
      name: 'LEBANESE DARAK CRUISER',
      body: '#f1f5f9', trim: '#1d4ed8', w: 2.15, h: 1.02, l: 4.9, cabinH: 0.72, maxSpeed: 68, accel: 42, siren: true,
    },
    supercar: {
      name: 'BEIRUT CRIMSON GT',
      body: '#dc2626', trim: '#111827', w: 2.25, h: 0.78, l: 4.85, cabinH: 0.56, maxSpeed: 84, accel: 54,
    },
    technical: {
      name: 'SYNDICATE ARMORED 4X4',
      body: '#7c6a52', trim: '#292524', w: 2.35, h: 1.15, l: 5.3, cabinH: 0.82, maxSpeed: 56, accel: 34,
    },
    taxi: {
      name: 'BEIRUT CORNICHE TAXI',
      body: '#e2e8f0', trim: '#dc2626', w: 2.05, h: 0.95, l: 4.6, cabinH: 0.68, maxSpeed: 58, accel: 36, taxi: true,
    },
  }[kind] || {};

  const mBody = new THREE.MeshStandardMaterial({
    color: specs.body, roughness: kind === 'gwagon' ? 0.34 : 0.16, metalness: 0.78,
  });
  const mTrim = new THREE.MeshStandardMaterial({ color: specs.trim, roughness: 0.32, metalness: 0.65 });
  const mGlass = new THREE.MeshStandardMaterial({ color: '#0b1526', roughness: 0.08, metalness: 0.95 });
  const mWheel = new THREE.MeshStandardMaterial({ color: '#14161a', roughness: 0.85 });
  const mRim = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.2, metalness: 0.95 });
  const mHead = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#e0f2fe', emissiveIntensity: 3.6 });
  const mTail = new THREE.MeshStandardMaterial({ color: '#ff1e45', emissive: '#ff1e45', emissiveIntensity: 3.2 });

  // Lower chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(specs.w, specs.h, specs.l), mBody);
  chassis.position.y = 0.52 + specs.h * 0.5;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  root.add(chassis);

  // Accent stripe (Darak blue / Gold trim / Taxi red)
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(specs.w + 0.04, 0.24, specs.l + 0.02), mTrim);
  stripe.position.y = 0.78;
  root.add(stripe);

  // Cabin greenhouse
  const cabLen = kind === 'technical' ? specs.l * 0.44 : specs.l * 0.56;
  const cabZ = kind === 'technical' ? 0.45 : -0.18;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(specs.w * 0.88, specs.cabinH, cabLen), mGlass);
  cabin.position.set(0, 0.52 + specs.h + specs.cabinH * 0.48, cabZ);
  cabin.castShadow = true;
  root.add(cabin);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(specs.w * 0.84, 0.12, cabLen * 0.94), mBody);
  roof.position.set(0, 0.52 + specs.h + specs.cabinH, cabZ);
  root.add(roof);

  // Headlights (+ real forward beam light for night driving!)
  for (const sx of [-specs.w * 0.34, specs.w * 0.34]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.22, 0.12), mHead);
    hl.position.set(sx, 0.92, specs.l * 0.5 + 0.02);
    root.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.20, 0.12), mTail);
    tl.position.set(sx, 0.95, -specs.l * 0.5 - 0.02);
    root.add(tl);
  }
  const headBeam = new THREE.SpotLight('#fff3d1', 0, 58, Math.PI * 0.28, 0.55, 1.3);
  headBeam.position.set(0, 1.2, specs.l * 0.48);
  const beamTarget = new THREE.Object3D();
  beamTarget.position.set(0, 0.2, specs.l * 0.5 + 26);
  root.add(headBeam, beamTarget);
  headBeam.target = beamTarget;

  // Darak Volumetric Red/Blue Lightbar!
  let sirenRed = null;
  let sirenBlue = null;
  let sirenLight = null;
  if (specs.siren) {
    const barY = 0.52 + specs.h + specs.cabinH + 0.18;
    sirenRed = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.22, 0.34),
      new THREE.MeshStandardMaterial({ color: '#ff1e45', emissive: '#ff1e45', emissiveIntensity: 4.5 })
    );
    sirenRed.position.set(-0.38, barY, cabZ);
    sirenBlue = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.22, 0.34),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0ea5e9', emissiveIntensity: 4.5 })
    );
    sirenBlue.position.set(0.38, barY, cabZ);
    sirenLight = new THREE.PointLight('#ff1e45', 38, 36, 1.5);
    sirenLight.position.set(0, barY + 0.6, cabZ);
    root.add(sirenRed, sirenBlue, sirenLight);
  }
  if (specs.taxi) {
    const tSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.24, 0.32),
      new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#facc15', emissiveIntensity: 3.0 })
    );
    tSign.position.set(0, 0.52 + specs.h + specs.cabinH + 0.18, cabZ);
    root.add(tSign);
  }

  // 4 Spinning Wheels with Alloy Rims
  const wheels = [];
  const wheelGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.36, 14);
  wheelGeo.rotateZ(Math.PI * 0.5);
  const rimGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.38, 10);
  rimGeo.rotateZ(Math.PI * 0.5);
  for (const [wx, wz] of [
    [-specs.w * 0.52, specs.l * 0.33],
    [specs.w * 0.52, specs.l * 0.33],
    [-specs.w * 0.52, -specs.l * 0.33],
    [specs.w * 0.52, -specs.l * 0.33],
  ]) {
    const wg = new THREE.Group();
    wg.position.set(wx, 0.48, wz);
    wg.add(new THREE.Mesh(wheelGeo, mWheel), new THREE.Mesh(rimGeo, mRim));
    root.add(wg);
    wheels.push(wg);
  }

  return {
    root,
    kind,
    name: specs.name,
    maxSpeed: specs.maxSpeed,
    accel: specs.accel,
    wheels,
    headBeam,
    sirenRed,
    sirenBlue,
    sirenLight,
    speed: 0,
    heading: 0,
    steer: 0,
    updateVisuals(dt, timeSec, isNight) {
      for (const w of wheels) w.rotation.x += (this.speed * dt) * 1.9;
      headBeam.intensity = isNight ? 55 : 0;
      if (sirenLight) {
        const flip = Math.sin(timeSec * 14) > 0;
        sirenRed.material.emissiveIntensity = flip ? 6.5 : 0.4;
        sirenBlue.material.emissiveIntensity = flip ? 0.4 : 6.5;
        sirenLight.color.set(flip ? '#ff1e45' : '#0ea5e9');
        sirenLight.intensity = isNight ? 62 : 34;
      }
    },
  };
}
