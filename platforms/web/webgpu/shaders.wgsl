// THE GRAND MASQUERADE — Native 3-Draw-Call WebGPU Shaders (WGSL)
// 0 external libraries, 0 textures: Procedural Physical Sky, Raymarched Mediterranean Sea,
// Sculpted Lebanon Terrain, and Hardware-Instanced PBR Architecture / Vehicles / Combat.

struct Uniforms {
  vp: mat4x4f,
  camRight: vec4f,   // xyz = right, w = tanHalfFovX
  camUp: vec4f,      // xyz = up,    w = tanHalfFovY
  camFwd: vec4f,     // xyz = fwd,   w = aspect
  camPos: vec4f,     // xyz = eye,   w = time_s
  sunDir: vec4f,     // xyz = dir,   w = timePreset (0=GoldenHour, 1=NeonNight, 2=Dawn, 3=Noon)
  sirenPos: vec4f,   // xyz = pos,   w = sin(t*14)
  flashPos: vec4f,   // xyz = pos,   w = intensity
};

@group(0) @binding(0) var<uniform> u: Uniforms;

fn aces_tonemap(x: vec3f) -> vec3f {
  let a = 2.51;
  let b = 0.03;
  let c = 2.43;
  let d = 0.59;
  let e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), vec3f(0.0), vec3f(1.0));
}

fn sky_palette(preset: f32) -> array<vec3f, 4> {
  // [zenith, horizon, sunColor, fogColor]
  if (preset > 0.5 && preset < 1.5) {
    // 1: BEIRUT NEON NIGHT
    return array<vec3f, 4>(
      vec3f(0.015, 0.025, 0.075),
      vec3f(0.08, 0.11, 0.24),
      vec3f(0.45, 0.65, 1.0),
      vec3f(0.04, 0.06, 0.14)
    );
  } else if (preset >= 1.5 && preset < 2.5) {
    // 2: MEDITERRANEAN DAWN
    return array<vec3f, 4>(
      vec3f(0.16, 0.34, 0.66),
      vec3f(0.95, 0.60, 0.44),
      vec3f(1.0, 0.85, 0.62),
      vec3f(0.48, 0.38, 0.46)
    );
  } else if (preset >= 2.5) {
    // 3: HIGH NOON CEDARS
    return array<vec3f, 4>(
      vec3f(0.14, 0.46, 0.90),
      vec3f(0.68, 0.86, 0.98),
      vec3f(1.0, 0.97, 0.88),
      vec3f(0.55, 0.75, 0.90)
    );
  }
  // 0: BEIRUT GOLDEN HOUR SUNSET (Default)
  return array<vec3f, 4>(
    vec3f(0.08, 0.12, 0.34),
    vec3f(0.98, 0.44, 0.18),
    vec3f(1.0, 0.72, 0.30),
    vec3f(0.36, 0.20, 0.26)
  );
}

fn coast_curve(z: f32) -> f32 {
  return -155.0 + z * -0.055 + sin(z * 0.0042) * 34.0 + cos(z * 0.011) * 14.0;
}

fn eval_sky(rd: vec3f) -> vec3f {
  let pal = sky_palette(u.sunDir.w);
  let sunD = normalize(u.sunDir.xyz);
  let h = clamp(rd.y, 0.0, 1.0);
  var col = mix(pal[1], pal[0], pow(h, 0.55));

  // Mie sunset atmospheric scattering halo + crisp sun disc
  let sd = max(dot(rd, sunD), 0.0);
  col += pal[2] * (pow(sd, 9.0) * 0.48 + pow(sd, 120.0) * 1.4 + smoothstep(0.9985, 0.9996, sd) * 5.0);

  // Soft animated Mediterranean clouds
  if (rd.y > 0.03) {
    let cp = rd.xz / (rd.y + 0.18) * 1.4 + vec2f(u.camPos.w * 0.018, -u.camPos.w * 0.009);
    let cl = sin(cp.x * 2.1 + sin(cp.y * 1.8)) * cos(cp.y * 2.4 + cos(cp.x * 1.5));
    let mask = smoothstep(0.15, 0.78, cl) * smoothstep(0.03, 0.26, rd.y) * (1.0 - smoothstep(0.55, 0.95, rd.y));
    let cloudCol = mix(pal[1] * 1.15, pal[2] * 1.3, pow(sd, 2.0));
    col = mix(col, cloudCol, mask * 0.38);
  }
  return col;
}

// ═══════════════════════════════════════════════════════════════════════════
// PASS 1: FULLSCREEN SKY DOME & RAYMARCHED ANIMATED MEDITERRANEAN SEA
// ═══════════════════════════════════════════════════════════════════════════
struct SkyOut {
  @builtin(position) pos: vec4f,
  @location(0) ndc: vec2f,
};

@vertex
fn sky_vs(@builtin(vertex_index) vid: u32) -> SkyOut {
  var pts = array<vec2f, 3>(vec2f(-1.0, -3.0), vec2f(3.0, 1.0), vec2f(-1.0, 1.0));
  var o: SkyOut;
  o.pos = vec4f(pts[vid], 0.9999, 1.0);
  o.ndc = pts[vid];
  return o;
}

@fragment
fn sky_fs(in: SkyOut) -> @location(0) vec4f {
  let rd = normalize(
    u.camFwd.xyz +
    u.camRight.xyz * (in.ndc.x * u.camRight.w) +
    u.camUp.xyz * (in.ndc.y * u.camUp.w)
  );
  var col = eval_sky(rd);

  // Exact ray-plane intersection with Mediterranean Sea (y = 0)
  if (rd.y < -0.0015 && u.camPos.y > 0.05) {
    let t = -u.camPos.y / rd.y;
    if (t > 0.0 && t < 3200.0) {
      let wp = u.camPos.xyz + rd * t;
      let tm = u.camPos.w;
      let pal = sky_palette(u.sunDir.w);
      let sunD = normalize(u.sunDir.xyz);

      // Multi-octave procedural Mediterranean wave normal
      let nx = cos(wp.x * 0.18 + tm * 1.9) * 0.13 + sin(wp.z * 0.31 - tm * 2.5) * 0.07;
      let nz = sin(wp.z * 0.21 - tm * 1.7) * 0.13 + cos(wp.x * 0.27 + tm * 2.2) * 0.07;
      let N = normalize(vec3f(nx, 1.0, nz));
      let V = -rd;

      let fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.6);
      let distCoast = max(0.0, coast_curve(wp.z) - wp.x);
      let shallow = 1.0 - smoothstep(0.0, 105.0, distCoast);

      let deepC = select(vec3f(0.015, 0.09, 0.18), vec3f(0.006, 0.02, 0.05), u.sunDir.w > 0.5 && u.sunDir.w < 1.5);
      let shalC = select(vec3f(0.05, 0.34, 0.42), vec3f(0.02, 0.08, 0.14), u.sunDir.w > 0.5 && u.sunDir.w < 1.5);
      var water = mix(deepC, shalC, shallow);

      let reflDir = reflect(rd, N);
      let skyRefl = eval_sky(vec3f(reflDir.x, max(0.02, reflDir.y), reflDir.z));
      water = mix(water, skyRefl * 0.9, clamp(fresnel * 0.88, 0.0, 0.90));

      // Sparkling golden sunset sun-path across the waves!
      let H = normalize(sunD + V);
      let spec = pow(max(dot(N, H), 0.0), 96.0);
      let broad = pow(max(dot(N, H), 0.0), 16.0);
      water += pal[2] * (spec * 3.0 + broad * 0.42);

      // Shoreline surf foam along Beirut Corniche & Raouche Rocks
      let fw = sin(distCoast * 0.55 - tm * 2.9) * 0.5 + 0.5;
      let foam = (1.0 - smoothstep(0.0, 14.0, distCoast)) * smoothstep(0.32, 0.82, fw);
      water = mix(water, vec3f(0.95, 0.97, 1.0), foam * 0.70);

      let fog = smoothstep(260.0, 1700.0, t);
      col = mix(water, pal[1] * 0.82, fog * 0.85);
    }
  }
  return vec4f(pow(aces_tonemap(col), vec3f(1.0 / 2.2)), 1.0);
}

// ── Shared Dynamic Point Lights (Darak Siren + RPG/Muzzle Flash) + Fog ──────
fn apply_lighting(wp: vec3f, N: vec3f, albedo: vec3f, rough: f32, metal: f32, emissive: vec3f) -> vec3f {
  let pal = sky_palette(u.sunDir.w);
  let sunD = normalize(u.sunDir.xyz);
  let V = normalize(u.camPos.xyz - wp);

  let isNight = u.sunDir.w > 0.5 && u.sunDir.w < 1.5;
  let sunInt = select(2.6, 0.55, isNight);
  let ambInt = select(0.58, 0.30, isNight);

  let ndl = max(dot(N, sunD), 0.0);
  let hemi = mix(vec3f(0.10, 0.11, 0.16), pal[1] * 0.72, N.y * 0.5 + 0.5);
  var col = albedo * (hemi * ambInt + pal[2] * ndl * sunInt);

  // Specular + Sky Fresnel Reflection (for glass towers & metallic cars!)
  let H = normalize(sunD + V);
  let shininess = mix(96.0, 10.0, rough);
  let spec = pow(max(dot(N, H), 0.0), shininess) * mix(1.4, 0.08, rough);
  col += pal[2] * spec * sunInt * mix(0.4, 1.0, metal);
  if (metal > 0.35) {
    let fres = pow(1.0 - max(dot(N, V), 0.0), 3.2) * metal;
    col = mix(col, pal[1] * 1.15, fres * 0.58);
  }

  // Dynamic Darak Police Red/Blue Spinning Siren Point Light!
  let sd = wp - u.sirenPos.xyz;
  let sd2 = dot(sd, sd);
  if (sd2 < 2400.0) {
    let att = 1.0 / (1.0 + sd2 * 0.008);
    let sirCol = select(vec3f(0.10, 0.55, 1.0), vec3f(1.0, 0.12, 0.24), u.sirenPos.w > 0.0);
    col += albedo * sirCol * att * 2.2;
  }

  // Dynamic Muzzle Flash / RPG Explosion Fireball Light!
  if (u.flashPos.w > 0.01) {
    let fd = wp - u.flashPos.xyz;
    let fd2 = dot(fd, fd);
    if (fd2 < 3600.0) {
      let att = 1.0 / (1.0 + fd2 * 0.004);
      col += albedo * vec3f(1.0, 0.58, 0.18) * att * u.flashPos.w * 3.8;
    }
  }

  col += emissive;

  // Exponential atmospheric perspective fog
  let dist = length(u.camPos.xyz - wp);
  let fogAmt = 1.0 - exp(-dist * select(0.00115, 0.00155, isNight));
  col = mix(col, pal[3], clamp(fogAmt, 0.0, 0.90));
  return pow(aces_tonemap(col), vec3f(1.0 / 2.2));
}

// ═══════════════════════════════════════════════════════════════════════════
// PASS 2: CONTINUOUS SCULPTED LEBANON TERRAIN (1 DRAW CALL)
// ═══════════════════════════════════════════════════════════════════════════
struct TerrIn {
  @location(0) pos: vec3f,
  @location(1) nrm: vec3f,
  @location(2) col: vec3f,
};
struct TerrOut {
  @builtin(position) clip: vec4f,
  @location(0) wp: vec3f,
  @location(1) nrm: vec3f,
  @location(2) col: vec3f,
};

@vertex
fn terrain_vs(v: TerrIn) -> TerrOut {
  var o: TerrOut;
  o.clip = u.vp * vec4f(v.pos, 1.0);
  o.wp = v.pos;
  o.nrm = v.nrm;
  o.col = v.col;
  return o;
}

@fragment
fn terrain_fs(in: TerrOut) -> @location(0) vec4f {
  // Subtle procedural terrain micro-detail so hills never look flat
  let grain = sin(in.wp.x * 0.28) * cos(in.wp.z * 0.28) * 0.045;
  let c = clamp(in.col + vec3f(grain), vec3f(0.04), vec3f(0.98));
  return vec4f(apply_lighting(in.wp, normalize(in.nrm), c, 0.90, 0.04, vec3f(0.0)), 1.0);
}

// ═══════════════════════════════════════════════════════════════════════════
// PASS 3: HARDWARE-INSTANCED 3D OPEN WORLD (1 DRAW CALL FOR ALL OF LEBANON!)
// ═══════════════════════════════════════════════════════════════════════════
struct InstIn {
  @location(0) localPos: vec3f,
  @location(1) localNrm: vec3f,
  @location(2) instPosRot: vec4f,  // xyz = world pos, w = rotY
  @location(3) instScaleMat: vec4f,// xyz = scale,     w = matType (0..7)
  @location(4) instColEmis: vec4f, // rgb = color,     w = emissive
};
struct InstOut {
  @builtin(position) clip: vec4f,
  @location(0) wp: vec3f,
  @location(1) nrm: vec3f,
  @location(2) lp: vec3f,
  @location(3) scaleMat: vec4f,
  @location(4) colEmis: vec4f,
};

@vertex
fn inst_vs(v: InstIn) -> InstOut {
  let c = cos(v.instPosRot.w);
  let s = sin(v.instPosRot.w);
  let scaled = v.localPos * v.instScaleMat.xyz;
  let rx = scaled.x * c + scaled.z * s;
  let rz = -scaled.x * s + scaled.z * c;
  let wp = v.instPosRot.xyz + vec3f(rx, scaled.y, rz);

  let nx = v.localNrm.x * c + v.localNrm.z * s;
  let nz = -v.localNrm.x * s + v.localNrm.z * c;

  var o: InstOut;
  o.clip = u.vp * vec4f(wp, 1.0);
  o.wp = wp;
  o.nrm = normalize(vec3f(nx, v.localNrm.y, nz));
  o.lp = v.localPos;
  o.scaleMat = v.instScaleMat;
  o.colEmis = v.instColEmis;
  return o;
}

@fragment
fn inst_fs(in: InstOut) -> @location(0) vec4f {
  let mat = in.scaleMat.w;
  let isNight = u.sunDir.w > 0.5 && u.sunDir.w < 1.5;
  var alb = in.colEmis.rgb;
  var rough = 0.72;
  var metal = 0.08;
  var emis = vec3f(0.0);

  if (mat < 0.5) {
    // MAT 0: BEIRUT LEVANTINE LIMESTONE + WARM GLOWING ARCHED WINDOWS
    if (abs(in.nrm.y) < 0.5) {
      let wx = fract((in.wp.x + in.wp.z) * 0.24);
      let wy = fract(in.wp.y * 0.22);
      let floorId = floor(in.wp.y * 0.22);
      let colId = floor((in.wp.x + in.wp.z) * 0.24);
      let isWin = wx > 0.22 && wx < 0.78 && wy > 0.26 && wy < 0.76;
      let isLedge = wy < 0.10;
      if (isLedge) {
        alb *= 0.72;
      } else if (isWin) {
        let h = fract(sin(floorId * 12.9898 + colId * 78.233) * 43758.5453);
        let lit = h > 0.28;
        alb = vec3f(0.08, 0.11, 0.16);
        rough = 0.15;
        metal = 0.55;
        if (lit) {
          let glowBoost = select(0.85, 2.2, isNight);
          let wCol = select(vec3f(1.0, 0.74, 0.35), vec3f(0.45, 0.82, 1.0), h > 0.82);
          emis = wCol * glowBoost;
        }
      }
    }
  } else if (mat < 1.5) {
    // MAT 1: ELIYA CITADEL OBSIDIAN-GOLD LUXURY GLASS SKYSCRAPER
    rough = 0.12;
    metal = 0.90;
    if (abs(in.nrm.y) < 0.5) {
      let gx = fract((in.wp.x + in.wp.z) * 0.18);
      let gy = fract(in.wp.y * 0.18);
      if (gy < 0.09) {
        alb = vec3f(0.95, 0.72, 0.22); // Gold architectural mullion strip!
        emis = vec3f(0.85, 0.52, 0.12) * select(0.45, 1.4, isNight);
      } else if (gx > 0.10 && gx < 0.90 && gy > 0.16 && gy < 0.86) {
        let h = fract(sin(floor(in.wp.y * 0.18) * 19.3 + floor((in.wp.x + in.wp.z) * 0.18) * 41.7) * 9183.1);
        if (h > 0.35) {
          emis = select(vec3f(0.95, 0.62, 0.18), vec3f(0.25, 0.75, 1.0), h > 0.74) * select(0.55, 1.45, isNight);
        }
      }
    }
  } else if (mat < 2.5) {
    // MAT 2: BAALBEK ROMAN FLUTED TRAVERTINE STONE
    let flute = sin((in.wp.x + in.wp.z) * 4.5) * 0.10;
    let band = select(1.0, 0.86, fract(in.wp.y * 0.25) < 0.08);
    alb = clamp((alb + vec3f(flute)) * band, vec3f(0.1), vec3f(1.0));
    rough = 0.82;
  } else if (mat < 3.5) {
    // MAT 3: CRUSADER ASHLAR FORTRESS STONE (Byblos / Tripoli / Sidon)
    let row = floor(in.wp.y * 0.45);
    let bx = fract((in.wp.x + in.wp.z) * 0.25 + (row % 2.0) * 0.5);
    let by = fract(in.wp.y * 0.45);
    let mortar = bx < 0.06 || by < 0.08;
    alb = select(alb, alb * 0.48, mortar);
    rough = 0.88;
  } else if (mat < 4.5) {
    // MAT 4: GLOSSY METALLIC AUTOMOTIVE CLEARCOAT
    rough = 0.16;
    metal = 0.84;
  } else if (mat < 5.5) {
    // MAT 5: PURE HDR EMISSIVE (NEON / SIRENS / HEADLIGHTS / TRACERS / RPG FIREBALLS)
    emis = alb * max(1.2, in.colEmis.w);
    rough = 0.2;
  } else if (mat < 6.5) {
    // MAT 6: WET BEIRUT ASPHALT HIGHWAY WITH DOUBLE-GOLD DASHED LINE
    rough = 0.32;
    metal = 0.22;
    let uRoad = abs(in.lp.x);
    let dash = fract(in.lp.z * 8.0 + (in.wp.z + in.wp.x) * 0.04) > 0.45;
    if (uRoad < 0.032 && dash) {
      alb = vec3f(0.95, 0.72, 0.12); // Golden Lebanese center line
      emis = vec3f(0.28, 0.18, 0.02);
    } else if (uRoad > 0.44 && uRoad < 0.475) {
      alb = vec3f(0.88, 0.90, 0.94); // Crisp white shoulder
    }
  } else {
    // MAT 7: ORGANIC MATTE (Palms, Lebanese Cedars, Raouche Rocks, Characters)
    rough = 0.86;
    metal = 0.04;
  }

  return vec4f(apply_lighting(in.wp, in.nrm, alb, rough, metal, emis), 1.0);
}
