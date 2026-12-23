// Real-Time In-Engine 3D Cinematic Cutscene Director for THE GRAND MASQUERADE.
// Takes control of the live 3D camera with 2.39:1 anamorphic letterboxing, smooth crane/dolly
// tracking across Beirut Courthouse, Ahwet El Oumara, Raouche Rocks, Baalbek, Sidon Sea Castle,
// and Eliya Citadel Penthouse.

import * as THREE from 'three';

export const STORY_SCENES = [
  {
    act: 'ACT I • PROLOGUE',
    title: 'THE DARAK CONVOY',
    speaker: 'BEIRUT PALACE OF JUSTICE',
    line: 'Red and blue sirens slice the Corniche dusk. An anonymous tip pinned a military vehicle collision on Tony and Ali. Before they can speak, the judge slams ten years.',
    camStart: [-94, 14, 34],
    camEnd: [-54, 10, 56],
    lookAt: [-50, 7, 82],
    timeOfDay: 0, // Beirut Golden Hour
  },
  {
    act: 'ACT I • THE BOND',
    title: 'ELIYA GOLDRATT',
    speaker: 'ELIYA GOLDRATT • OUTSIDE THE COURTHOUSE',
    line: 'A matte-black G-Class stops by the marble steps. Eliya Goldratt steps out in ivory silk and posts their full bail. "Meet me at Ahwet El Oumara. You owe me ten years."',
    camStart: [-78, 5.5, 62],
    camEnd: [-58, 7.5, 52],
    lookAt: [-68, 3.2, 65],
    timeOfDay: 0,
  },
  {
    act: 'ACT I • THE BRIEFING',
    title: 'AHWET EL OUMARA',
    speaker: 'ELIYA & NADINE • BEIRUT CORNICHE TERRACE',
    line: 'Cardamom coffee overlooking Raouche Pigeon Rocks. Nadine whispers that Eliya plays every cartel in Lebanon. Eliya slides two sidearms across the table: "Start at Beirut Port."',
    camStart: [-175, 22, 18],
    camEnd: [-144, 12, 74],
    lookAt: [-126, 6, 52],
    timeOfDay: 0,
  },
  {
    act: 'ACT II • SYNDICATE WAR',
    title: 'FROM JOUNIEH TO BAALBEK',
    speaker: 'TONY • BEKAA VALLEY',
    line: 'Undercover hits fracture the Harbor Cartel in Jounieh, Byblos, and Tripoli — and the Bekaa Syndicate beneath the colossal Roman columns of Baalbek. Respect climbs across Lebanon.',
    camStart: [405, 42, -335],
    camEnd: [478, 28, -328],
    lookAt: [465, 26, -265],
    timeOfDay: 0,
  },
  {
    act: 'ACT II • THE THREE BORDERS',
    title: 'AKKAR & MASNAA RIDGES',
    speaker: 'ALI • NORTHERN BORDER CHECKPOINT',
    line: 'Armored convoys roll under yellow searchlights across the Northern Akkar and Eastern Masnaa crossings. Tony racks the RPG-7 — no syndicate moves unchallenged.',
    camStart: [115, 26, -865],
    camEnd: [195, 22, -870],
    lookAt: [165, 14, -915],
    timeOfDay: 1, // Neon Night searchlights!
  },
  {
    act: 'ACT III • THE BETRAYAL',
    title: 'LEBANESE MILITARY INTELLIGENCE',
    speaker: 'COL. TAREK • SIDON SEA CASTLE',
    line: 'At Sidon Sea Castle, Col. Tarek plays recovered dashcam footage: Eliya staged the military crash and phoned in the tip himself. He is a rogue foreign private-military broker.',
    camStart: [-152, 22, 310],
    camEnd: [-185, 16, 420],
    lookAt: [-201, 11, 375],
    timeOfDay: 2, // Mediterranean Dawn
  },
  {
    act: 'ACT IV • RECKONING',
    title: 'FALL OF ELIYA CITADEL',
    speaker: 'TONY & ALI • BEIRUT WATERFRONT',
    line: 'His cartel lieutenants have fallen from Tyre to Tripoli. One obsidian glass skyscraper left in Beirut. Tonight, Tony and Ali end Eliya Goldratt’s masquerade.',
    camStart: [-55, 24, -125],
    camEnd: [-32, 95, -135],
    lookAt: [25, 86, -55],
    timeOfDay: 1, // Dramatic Neon Night!
  },
];

export class CinemaDirector {
  constructor(camera, world) {
    this.camera = camera;
    this.world = world;
    this.active = false;
    this.index = 0;
    this.progress = 0;
    this.duration = 7.5;
    this._start = new THREE.Vector3();
    this._end = new THREE.Vector3();
    this._look = new THREE.Vector3();
    this.onSceneChange = null;
    this.onFinish = null;
  }

  start(sceneIdx = 0) {
    this.active = true;
    this.index = Math.max(0, Math.min(STORY_SCENES.length - 1, sceneIdx));
    this.progress = 0;
    this._applyScene();
  }

  _applyScene() {
    const s = STORY_SCENES[this.index];
    this._start.set(...s.camStart);
    this._end.set(...s.camEnd);
    this._look.set(...s.lookAt);
    this.world.setTimeOfDay(s.timeOfDay);
    if (this.onSceneChange) this.onSceneChange(s, this.index, STORY_SCENES.length);
  }

  next() {
    if (!this.active) return;
    if (this.index < STORY_SCENES.length - 1) {
      this.index += 1;
      this.progress = 0;
      this._applyScene();
    } else {
      this.stop();
    }
  }

  stop() {
    if (!this.active) return;
    this.active = false;
    this.world.setTimeOfDay(0); // Return to Beirut Golden Hour
    if (this.onFinish) this.onFinish();
  }

  update(dt) {
    if (!this.active) return false;
    this.progress = Math.min(1, this.progress + dt / this.duration);
    const t = this.progress * this.progress * (3 - 2 * this.progress);
    this.camera.position.lerpVectors(this._start, this._end, t);
    this.camera.lookAt(this._look);
    return true;
  }
}
