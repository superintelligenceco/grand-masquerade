// THE GRAND MASQUERADE — Raw Native WebGPU Photoreal PBR + 2048x2048 PCF Shadow Map +
// Pure Blood BM3D High-Poly Meshes (Ferrari 458, 11K-Tri Tactical Soldier, Photogrammetry Cliffs) +
// Real Poly Haven Photogrammetry Normal/ARM/Diffuse + Real Photographed HDRI Sky + 3D Gerstner Ocean.
// ZERO Three.js / ZERO WebGL / ZERO vendor JS bloat. Driven 100% by Pure Blood WASM!

struct Uniforms {
  view_proj     : mat4x4f, // [0..16]
  cam_right     : vec4f,   // [16..20] xyz = right, w = 1/proj_x
  cam_up        : vec4f,   // [20..24] xyz = up,    w = 1/proj_y
  cam_fwd       : vec4f,   // [24..28] xyz = fwd,   w = aspect
  cam_pos       : vec4f,   // [28..32] xyz = pos,   w = time_s
  light_vp      : mat4x4f, // [32..48] Texel-snapped 2048x2048 shadow map VP (computed in Pure Blood!)
  sun_dir       : vec4f,   // [48..52] xyz = dir,   w = time_preset (0=sunset,1=night,2=dawn,3=noon)
  siren_pos     : vec4f,   // [52..56] xyz = pos,   w = strobe phase
  muzzle_pos    : vec4f,   // [56..60] xyz = pos,   w = intensity
  headlight_pos : vec4f,   // [60..64] xyz = pos,   w = heading
  lamp_pos      : vec4f,   // [64..68] xyz = pos,   w = road wetness
  vp_params     : vec4f,   // [68..72] near, far, shadow_size, exposure
  pad0          : vec4f,
  pad1          : vec4f,
};

@group(0) @binding(0) var<uniform> u : Uniforms;
@group(0) @binding(1) var shadow_tex : texture_depth_2d;
@group(0) @binding(2) var shadow_cmp : sampler_comparison;
@group(0) @binding(3) var pbr_diff   : texture_2d_array<f32>;
@group(0) @binding(4) var pbr_nor    : texture_2d_array<f32>;
@group(0) @binding(5) var pbr_arm    : texture_2d_array<f32>;
@group(0) @binding(6) var pbr_samp   : sampler;
@group(0) @binding(7) var sky_tex    : texture_2d_array<f32>;
@group(0) @binding(8) var sky_samp   : sampler;

const PI : f32 = 3.14159265;

// ── Real Photographed Poly Haven HDRI Sky Sampling (Equirectangular) ────────
fn sample_hdri_sky(dir_in: vec3f) -> vec3f {
  let d = normalize(dir_in);
  let u_eq = fract(atan2(d.z, d.x) / (2.0 * PI) + 0.5);
  let v_eq = clamp(0.5 - asin(clamp(d.y, -1.0, 1.0)) / PI, 0.002, 0.998);
  let preset = i32(u.sun_dir.w + 0.5);
  var layer = 0; // Sunset pure sky (qwantani_sunset_puresky)
  var gain = 1.65;
  var tint = vec3f(1.08, 0.95, 0.88);
  if (preset == 1) {
    layer = 2;   // Night pure sky (kloppenheim_02_puresky)
    gain = 0.72;
    tint = vec3f(0.65, 0.78, 1.15);
  } else if (preset == 2) {
    layer = 0;   // Dawn warm pink-gold sky
    gain = 1.50;
    tint = vec3f(1.12, 0.86, 0.96);
  } else if (preset == 3) {
    layer = 1;   // Mediterranean midday pure sky (aristea_wreck_puresky)
    gain = 1.85;
    tint = vec3f(1.00, 1.02, 1.05);
  }
  let srgb = textureSampleLevel(sky_tex, sky_samp, vec2f(u_eq, v_eq), layer, 0.0).rgb;
  let lin = pow(max(srgb, vec3f(0.0005)), vec3f(2.2));
  let hdr = lin * gain * tint * (1.0 + pow(max(lin.r, max(lin.g, lin.b)), 2.4) * 2.2);
  return hdr;
}

fn sun_color_hdr() -> vec3f {
  let p = i32(u.sun_dir.w + 0.5);
  if (p == 1) { return vec3f(0.45, 0.62, 1.05) * 1.1; }
  if (p == 2) { return vec3f(1.00, 0.68, 0.52) * 3.8; }
  if (p == 3) { return vec3f(1.00, 0.97, 0.90) * 4.4; }
  return vec3f(1.00, 0.62, 0.30) * 4.2;
}

fn fog_color_hdr() -> vec3f {
  let p = i32(u.sun_dir.w + 0.5);
  if (p == 1) { return vec3f(0.03, 0.05, 0.11); }
  if (p == 2) { return vec3f(0.58, 0.36, 0.42); }
  if (p == 3) { return vec3f(0.52, 0.68, 0.86); }
  return vec3f(0.68, 0.36, 0.24);
}

fn coast_curve(z: f32) -> f32 {
  return -155.0 + z * -0.055 + sin(z * 0.0042) * 34.0 + cos(z * 0.011) * 14.0;
}

// ── 16-Tap Poisson Disk PCF Soft Shadow Sampling (2048x2048 Depth Map!) ────
const POISSON16 = array<vec2f, 16>(
  vec2f(-0.94201624, -0.39906216), vec2f( 0.94558609, -0.76890725),
  vec2f(-0.09418410, -0.92938870), vec2f( 0.34495938,  0.29387760),
  vec2f(-0.91588581,  0.45771432), vec2f(-0.81544232, -0.87912464),
  vec2f(-0.38277543,  0.27676845), vec2f( 0.97484398,  0.75648379),
  vec2f( 0.44323325, -0.97511554), vec2f( 0.53742981, -0.47373420),
  vec2f(-0.26496911, -0.41893023), vec2f( 0.79197514,  0.19090188),
  vec2f(-0.24188840,  0.99706507), vec2f(-0.81409955,  0.91437590),
  vec2f( 0.19984126,  0.78641367), vec2f( 0.14383161, -0.14100790)
);

fn sample_shadow_pcf(wp: vec3f, N: vec3f) -> f32 {
  let L = normalize(u.sun_dir.xyz);
  let ndl = max(dot(N, L), 0.0);
  let biased = wp + N * (0.14 + 0.28 * (1.0 - ndl));
  let lc = u.light_vp * vec4f(biased, 1.0);
  let uv = vec2f(lc.x * 0.5 + 0.5, 0.5 - lc.y * 0.5);
  let depth = lc.z;
  let in_bounds = uv.x > 0.01 && uv.x < 0.99 && uv.y > 0.01 && uv.y < 0.99 && depth > 0.001 && depth < 0.999;
  let clamped_uv = clamp(uv, vec2f(0.002), vec2f(0.998));
  let texel = 1.65 / max(u.vp_params.z, 1024.0);
  var sum = 0.0;
  for (var i = 0; i < 16; i = i + 1) {
    sum += textureSampleCompareLevel(shadow_tex, shadow_cmp, clamped_uv + POISSON16[i] * texel, depth - 0.0009);
  }
  let pcf = sum * (1.0 / 16.0);
  if (!in_bounds) { return 1.0; }
  let edge = max(abs(uv.x - 0.5), abs(uv.y - 0.5));
  let fade = smoothstep(0.49, 0.43, edge);
  return mix(1.0, pcf, fade);
}

// ── Cook-Torrance GGX PBR + Real HDRI IBL + PCF Soft Shadows + 4 Dynamic Lights ──
fn d_ggx(ndh: f32, rough: f32) -> f32 {
  let a = max(rough * rough, 0.0025);
  let a2 = a * a;
  let d = ndh * ndh * (a2 - 1.0) + 1.0;
  return a2 / (PI * d * d + 0.0001);
}

fn g_schlick(ndv: f32, ndl: f32, rough: f32) -> f32 {
  let r = rough + 1.0;
  let k = (r * r) * 0.125;
  let gv = ndv / (ndv * (1.0 - k) + k);
  let gl = ndl / (ndl * (1.0 - k) + k);
  return gv * gl;
}

fn apply_pbr_lighting(
  wp: vec3f, N_in: vec3f, albedo: vec3f, rough_in: f32, metal: f32, ao: f32, emissive: vec3f
) -> vec3f {
  let N = normalize(N_in);
  let V = normalize(u.cam_pos.xyz - wp);
  let L = normalize(u.sun_dir.xyz);
  let H = normalize(L + V);
  let ndv = max(dot(N, V), 0.001);
  let ndl = max(dot(N, L), 0.0);
  let ndh = max(dot(N, H), 0.0);
  let vdh = max(dot(V, H), 0.0);
  let rough = clamp(rough_in, 0.04, 0.98);

  let shadow = sample_shadow_pcf(wp, N);

  let f0 = mix(vec3f(0.04), albedo, metal);
  let F = f0 + (1.0 - f0) * pow(1.0 - vdh, 5.0);
  let D = d_ggx(ndh, rough);
  let G = g_schlick(ndv, max(ndl, 0.001), rough);
  let spec_direct = (D * G * F) / (4.0 * ndv * max(ndl, 0.001) + 0.001);
  let kd = (vec3f(1.0) - F) * (1.0 - metal);

  let sun_c = sun_color_hdr();
  var col = (kd * albedo / PI + spec_direct) * sun_c * ndl * shadow;

  // Real Photographed HDRI Image-Based Lighting (Diffuse + Glossy Specular Reflection!)
  let R = reflect(-V, N);
  let env_diff = sample_hdri_sky(normalize(N + vec3f(0.0, 0.45, 0.0))) * 0.34;
  let env_ground = mix(vec3f(0.08, 0.07, 0.06), fog_color_hdr() * 0.35, 0.5);
  let ibl_diff = mix(env_ground, env_diff, N.y * 0.5 + 0.5) * kd * albedo;
  let env_spec_raw = sample_hdri_sky(R);
  let env_spec = mix(env_spec_raw, env_diff * 1.4, rough * rough);
  let fresnel_ibl = f0 + (max(vec3f(1.0 - rough), f0) - f0) * pow(1.0 - ndv, 5.0);
  col += (ibl_diff + env_spec * fresnel_ibl * 0.92) * ao;

  // 1. Darak Cruiser Alternating Red/Blue Strobe Point Light
  let sd = u.siren_pos.xyz - wp;
  let sdist2 = dot(sd, sd);
  if (sdist2 < 2400.0) {
    let sdir = normalize(sd);
    let satt = 1.0 / (1.0 + sdist2 * 0.012);
    let sc = select(vec3f(0.12, 0.55, 1.0), vec3f(1.0, 0.12, 0.22), u.siren_pos.w > 0.0);
    col += sc * (albedo * max(dot(N, sdir), 0.15) + vec3f(0.35) * pow(max(dot(N, normalize(sdir + V)), 0.0), 24.0)) * satt * 5.2;
  }

  // 2. Active Vehicle Dual Xenon Headlight Cone illuminating wet Beirut roads!
  let hd = wp - u.headlight_pos.xyz;
  let hdist2 = dot(hd, hd);
  if (hdist2 < 3600.0 && hdist2 > 0.2) {
    let hdir = normalize(hd);
    let hyaw = u.headlight_pos.w;
    let cfwd = normalize(vec3f(sin(hyaw), -0.08, cos(hyaw)));
    let cone = smoothstep(0.68, 0.96, dot(hdir, cfwd));
    let hatt = cone / (1.0 + hdist2 * 0.0045);
    let hl_boost = select(1.4, 4.2, i32(u.sun_dir.w + 0.5) == 1);
    col += vec3f(1.0, 0.96, 0.86) * (albedo * max(dot(N, -hdir), 0.2) + vec3f(0.5) * (1.0 - rough)) * hatt * hl_boost;
  }

  // 3. Nearest Beirut Corniche Warm Sodium Lamppost Pool
  let ld = u.lamp_pos.xyz - wp;
  let ldist2 = dot(ld, ld);
  if (ldist2 < 1400.0) {
    let ldir = normalize(ld);
    let latt = 1.0 / (1.0 + ldist2 * 0.014);
    let night_boost = select(0.9, 3.2, i32(u.sun_dir.w + 0.5) == 1);
    col += vec3f(1.0, 0.68, 0.28) * (albedo * max(dot(N, ldir), 0.15) + vec3f(0.25) * (1.0 - rough)) * latt * night_boost;
  }

  // 4. Muzzle Flash / RPG Fireball Explosion Light
  if (u.muzzle_pos.w > 0.01) {
    let md = u.muzzle_pos.xyz - wp;
    let mdist2 = dot(md, md);
    if (mdist2 < 4500.0) {
      let matt = u.muzzle_pos.w / (1.0 + mdist2 * 0.008);
      col += vec3f(1.0, 0.55, 0.16) * albedo * matt * 5.0;
    }
  }

  col += emissive;

  // Atmospheric Distance Scattering (Mediterranean Coastal Aerial Perspective)
  let dist = length(u.cam_pos.xyz - wp);
  let fog_d = select(0.00055, 0.00095, i32(u.sun_dir.w + 0.5) == 1);
  let fog = 1.0 - exp(-pow(dist * fog_d, 1.35));
  let fog_c = mix(fog_color_hdr(), sun_c * 0.28, pow(max(dot(-V, L), 0.0), 4.0) * 0.45);
  col = mix(col, fog_c, clamp(fog, 0.0, 0.88));
  return col;
}

// ── Helper: Instance Transform + Wheel Spin + Palm Sway + Rigged Soldier Limb Animation! ──
fn xform_instance(
  local_pos: vec3f, local_n: vec3f, lmeta: vec2f,
  pos_rot: vec4f, scl_mm: vec4f, col_em: vec4f
) -> array<vec3f, 2> {
  let mesh_id = i32(floor(scl_mm.w / 16.0 + 0.001));
  let limb_id = i32(floor(lmeta.x / 16.0 + 0.001));
  var lp = local_pos;
  var ln = local_n;

  // Real physical wheel spin around local X axis!
  if (mesh_id == 4) {
    let sp = col_em.w;
    let cs = cos(sp);
    let sn = sin(sp);
    lp = vec3f(lp.x, lp.y * cs - lp.z * sn, lp.y * sn + lp.z * cs);
    ln = vec3f(ln.x, ln.y * cs - ln.z * sn, ln.y * sn + ln.z * cs);
  }
  // Mediterranean coastal wind sway on palm & cedar frond canopies!
  if (mesh_id == 5) {
    let t = u.cam_pos.w;
    let ph = pos_rot.x * 0.17 + pos_rot.z * 0.13;
    let sway = sin(t * 1.9 + ph) * 0.045 * max(0.0, lp.y + 0.35);
    lp.x += sway;
    lp.z += cos(t * 1.5 + ph) * 0.03 * max(0.0, lp.y + 0.35);
  }
  // Real-time Mixamo Bone-Region Limb Animation for 11,376-Tri Tactical Soldier!
  if (mesh_id == 8 && limb_id > 0) {
    let sw = col_em.w;
    var ang = 0.0;
    var piv_y = 0.02;
    if (limb_id == 1) { ang = sw; piv_y = 0.02; }
    else if (limb_id == 2) { ang = -sw; piv_y = 0.02; }
    else if (limb_id == 3) { ang = -sw * 0.65; piv_y = 0.25; }
    else if (limb_id == 4) { ang = sw * 0.65; piv_y = 0.25; }
    let w_blend = clamp((piv_y - lp.y) * 5.0, 0.0, 1.0);
    let a = ang * w_blend;
    let cs = cos(a);
    let sn = sin(a);
    let dy = lp.y - piv_y;
    let dz = lp.z;
    lp = vec3f(lp.x, piv_y + dy * cs - dz * sn, dy * sn + dz * cs);
    ln = vec3f(ln.x, ln.y * cs - ln.z * sn, ln.y * sn + ln.z * cs);
  }

  let scaled = lp * scl_mm.xyz;
  let ca = cos(pos_rot.w);
  let sa = sin(pos_rot.w);
  let wp = vec3f(
    scaled.x * ca + scaled.z * sa + pos_rot.x,
    scaled.y + pos_rot.y,
    -scaled.x * sa + scaled.z * ca + pos_rot.z
  );
  let wn = normalize(vec3f(
    ln.x * ca + ln.z * sa,
    ln.y,
    -ln.x * sa + ln.z * ca
  ));
  return array<vec3f, 2>(wp, wn);
}

// ============================================================================
// PASS 1: 2048x2048 DIRECTIONAL SHADOW MAP VERTEX SHADERS (Depth Only)
// ============================================================================
struct TerrIn {
  @location(0) pos : vec3f,
  @location(1) nor : vec3f,
  @location(2) col : vec3f,
};

struct InstIn {
  @location(0) lpos    : vec3f,
  @location(1) lnor    : vec3f,
  @location(2) luv     : vec2f,
  @location(6) lmeta   : vec2f,
  @location(3) pos_rot : vec4f,
  @location(4) scl_mm  : vec4f,
  @location(5) col_em  : vec4f,
};

@vertex
fn shadow_terrain_vs(v: TerrIn) -> @builtin(position) vec4f {
  return u.light_vp * vec4f(v.pos, 1.0);
}

@vertex
fn shadow_inst_vs(v: InstIn) -> @builtin(position) vec4f {
  let xf = xform_instance(v.lpos, v.lnor, v.lmeta, v.pos_rot, v.scl_mm, v.col_em);
  return u.light_vp * vec4f(xf[0], 1.0);
}

// ============================================================================
// PASS 2A: REAL PHOTOGRAPHED HDRI SKY + 3D GERSTNER MEDITERRANEAN OCEAN
// ============================================================================
struct SkyOut {
  @builtin(position) pos : vec4f,
  @location(0) ndc : vec2f,
};

@vertex
fn sky_vs(@builtin(vertex_index) vid: u32) -> SkyOut {
  var p = array<vec2f, 3>(vec2f(-1.0, -1.0), vec2f(3.0, -1.0), vec2f(-1.0, 3.0));
  var o : SkyOut;
  o.pos = vec4f(p[vid], 0.9999, 1.0);
  o.ndc = p[vid];
  return o;
}

@fragment
fn sky_fs(in: SkyOut) -> @location(0) vec4f {
  let rd = normalize(
    u.cam_fwd.xyz +
    u.cam_right.xyz * (in.ndc.x * u.cam_right.w) +
    u.cam_up.xyz    * (in.ndc.y * u.cam_up.w)
  );
  let L = normalize(u.sun_dir.xyz);
  var col = sample_hdri_sky(rd);

  let sun_dot = max(dot(rd, L), 0.0);
  let sun_c = sun_color_hdr();
  col += sun_c * (pow(sun_dot, 18.0) * 0.25 + smoothstep(0.9985, 0.9996, sun_dot) * 4.5);

  if (rd.y < -0.0004 && u.cam_pos.y > 0.05) {
    let t = -u.cam_pos.y / rd.y;
    if (t > 0.0 && t < 3800.0) {
      let wp = u.cam_pos.xyz + rd * t;
      let tm = u.cam_pos.w;

      let w1 = sin(wp.x * 0.095 + wp.z * 0.042 + tm * 1.65) * 0.042;
      let w2 = cos(wp.x * 0.055 - wp.z * 0.135 + tm * 2.15) * 0.036;
      let w3 = sin(wp.x * 0.28 + wp.z * 0.22 - tm * 2.95) * 0.018;
      let w4 = cos(wp.x * 0.56 - wp.z * 0.44 + tm * 3.80) * 0.010;
      let w5 = sin(wp.x * 1.15 + wp.z * 0.92 - tm * 4.40) * 0.005;
      let dist_atten = 1.0 / (1.0 + t * 0.0022);
      let wn = normalize(vec3f((w1 + w3 + w5) * dist_atten, 1.0, (w2 + w4 - w5) * dist_atten));

      let V = -rd;
      let R = reflect(rd, wn);
      let refl = sample_hdri_sky(vec3f(R.x, max(R.y, 0.02), R.z));
      let fresnel = 0.025 + 0.975 * pow(1.0 - max(dot(wn, V), 0.0), 5.0);

      let cx = coast_curve(wp.z);
      let shore_d = max(cx - wp.x, 0.0);
      let shallow_k = exp(-shore_d * 0.032);
      let deep_c = select(vec3f(0.012, 0.048, 0.095), vec3f(0.004, 0.012, 0.032), i32(u.sun_dir.w + 0.5) == 1);
      let shallow_c = vec3f(0.03, 0.22, 0.28);
      let water_base = mix(deep_c, shallow_c, shallow_k);

      let sh = sample_shadow_pcf(wp, wn);

      let H = normalize(L + V);
      let spec = (pow(max(dot(wn, H), 0.0), 420.0) * 8.0 + pow(max(dot(wn, H), 0.0), 36.0) * 0.55) * sh;

      let r_dist = length(wp.xz - vec2f(-225.0, 48.0));
      let rock_foam = smoothstep(32.0, 14.0, r_dist) * (0.55 + 0.45 * sin(r_dist * 0.8 - tm * 3.2));
      let coast_foam = smoothstep(14.0, 0.8, shore_d) * (0.5 + 0.5 * sin(wp.z * 0.24 + shore_d * 0.7 - tm * 2.8));
      let foam = clamp(coast_foam * 0.85 + rock_foam * 0.65, 0.0, 0.92);

      var sea = mix(water_base * (0.4 + 0.6 * sh), refl * 1.15, clamp(fresnel, 0.04, 0.94));
      sea += sun_c * spec;
      sea = mix(sea, vec3f(0.88, 0.91, 0.94) * (0.45 + 0.55 * sh), foam);

      let sea_fog = 1.0 - exp(-pow(t * 0.00052, 1.3));
      col = mix(sea, mix(fog_color_hdr(), sample_hdri_sky(vec3f(rd.x, 0.03, rd.z)), 0.55), clamp(sea_fog, 0.0, 0.92));
    }
  }
  return vec4f(col, 1.0);
}

// ============================================================================
// PASS 2B: REAL PHOTOGRAMMETRY TRIPLANAR PBR LEBANON TERRAIN
// ============================================================================
struct TerrOut {
  @builtin(position) clip : vec4f,
  @location(0) wp  : vec3f,
  @location(1) nor : vec3f,
  @location(2) col : vec3f,
};

@vertex
fn terrain_vs(v: TerrIn) -> TerrOut {
  var o : TerrOut;
  o.clip = u.view_proj * vec4f(v.pos, 1.0);
  o.wp = v.pos;
  o.nor = v.nor;
  o.col = v.col;
  return o;
}

@fragment
fn terrain_fs(in: TerrOut) -> @location(0) vec4f {
  let N0 = normalize(in.nor);
  let uv = in.wp.xz * 0.085;

  let steep = 1.0 - clamp(N0.y, 0.0, 1.0);
  let layer = select(5, 4, steep > 0.22);

  let diff_srgb = textureSampleLevel(pbr_diff, pbr_samp, uv, layer, 0.0).rgb;
  let diff_lin = pow(max(diff_srgb, vec3f(0.001)), vec3f(2.2));
  let nor_ts = textureSampleLevel(pbr_nor, pbr_samp, uv, layer, 0.0).xyz * 2.0 - 1.0;
  let arm = textureSampleLevel(pbr_arm, pbr_samp, uv, layer, 0.0).rgb;

  let biome_lin = pow(max(in.col, vec3f(0.001)), vec3f(2.2));
  let albedo = mix(biome_lin * 1.15, diff_lin * biome_lin * 2.6, 0.72);
  let N = normalize(N0 + vec3f(nor_ts.x * 0.42, 0.0, nor_ts.y * 0.42));
  let rough = clamp(arm.g * 0.95, 0.35, 0.95);
  let ao = mix(0.65, 1.0, arm.r);

  let lit = apply_pbr_lighting(in.wp, N, albedo, rough, 0.0, ao, vec3f(0.0));
  return vec4f(lit, 1.0);
}

// ============================================================================
// PASS 2C: ALL 12 PURE BLOOD & BM3D HIGH-POLY MESHES — MULTI-MATERIAL PBR!
// ============================================================================
struct InstOut {
  @builtin(position) clip : vec4f,
  @location(0) wp      : vec3f,
  @location(1) nor     : vec3f,
  @location(2) uv      : vec2f,
  @location(3) col     : vec3f,
  @location(4) mat_id  : f32,
  @location(5) emis    : f32,
  @location(6) mesh_id : f32,
  @location(7) vmeta   : vec2f,
};

@vertex
fn inst_vs(v: InstIn) -> InstOut {
  let xf = xform_instance(v.lpos, v.lnor, v.lmeta, v.pos_rot, v.scl_mm, v.col_em);
  let mesh_id = floor(v.scl_mm.w / 16.0 + 0.001);
  let mat_id = v.scl_mm.w - mesh_id * 16.0;
  var o : InstOut;
  o.clip = u.view_proj * vec4f(xf[0], 1.0);
  o.wp = xf[0];
  o.nor = xf[1];
  o.uv = v.luv;
  o.col = v.col_em.rgb;
  o.mat_id = mat_id;
  o.emis = v.col_em.w;
  o.mesh_id = mesh_id;
  o.vmeta = v.lmeta;
  return o;
}

fn perturb_normal_world(N: vec3f, uv: vec2f, layer: i32, strength: f32) -> array<vec3f, 2> {
  let nor_ts = textureSampleLevel(pbr_nor, pbr_samp, uv, layer, 0.0).xyz * 2.0 - 1.0;
  let arm = textureSampleLevel(pbr_arm, pbr_samp, uv, layer, 0.0).rgb;
  let up = select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), abs(N.y) > 0.92);
  let T = normalize(cross(up, N));
  let B = cross(N, T);
  let Np = normalize(N + (T * nor_ts.x + B * nor_ts.y) * strength);
  return array<vec3f, 2>(Np, arm);
}

fn decode_rgb565_lin(raw: f32) -> vec3f {
  let c = u32(max(raw, 0.0) + 0.5);
  let r = f32((c >> 11u) & 31u) / 31.0;
  let g = f32((c >> 5u) & 63u) / 63.0;
  let b = f32(c & 31u) / 31.0;
  return pow(max(vec3f(r, g, b), vec3f(0.001)), vec3f(2.2));
}

@fragment
fn inst_fs(in: InstOut) -> @location(0) vec4f {
  let mat = i32(in.mat_id + 0.5);
  let mid = i32(in.mesh_id + 0.5);
  let limb_f = floor(in.vmeta.x / 16.0 + 0.001);
  let submat = i32(in.vmeta.x - limb_f * 16.0 + 0.5);
  let vcol = decode_rgb565_lin(in.vmeta.y);

  var N = normalize(in.nor);
  var albedo = pow(max(in.col, vec3f(0.001)), vec3f(2.2));
  var rough = 0.65;
  var metal = 0.0;
  var ao = 1.0;
  var emissive = vec3f(0.0);

  let w_uv = select(
    vec2f(in.wp.x + in.wp.z, in.wp.y) * 0.14,
    in.wp.xz * 0.16,
    abs(N.y) > 0.72
  );

  // ── Per-Part BM3D Multi-Material Overrides (Ferrari glass/chrome/lights, Soldier VanguardBodyMat, 3D Beirut Balconies) ──
  if (submat == 4) {
    // HDR Xenon Headlights -> Bloom!
    return vec4f(vec3f(1.0, 0.96, 0.84) * 5.2, 1.0);
  } else if (submat == 5) {
    // HDR Crimson Taillights -> Bloom!
    return vec4f(vec3f(1.0, 0.07, 0.06) * 4.6, 1.0);
  } else if (submat == 1) {
    // Tinted Mirror Glass (Ferrari/SUV windshields, Soldier tactical visor!)
    albedo = vec3f(0.014, 0.024, 0.045);
    rough = 0.04;
    metal = 0.88;
  } else if (submat == 2) {
    // Mirror Chrome / Brushed Alloy (Ferrari 5-spoke rims, grilles, exhausts!)
    albedo = mix(vec3f(0.76, 0.78, 0.82), vcol, 0.45);
    rough = 0.12;
    metal = 0.96;
  } else if (submat == 3) {
    // Matte Vulcanized Rubber Tire / Carbon Fiber / Wrought-Iron Balcony Railings!
    albedo = vcol * 0.55;
    rough = 0.78;
    metal = 0.08;
  } else if (submat == 6) {
    // Painted Trim / Ferrari Red Brake Calipers / Architectural Limestone Cornice
    albedo = vcol;
    rough = 0.26;
    metal = 0.35;
  } else if (submat == 7) {
    // Real Textured Rigged Tactical Soldier (`VanguardBodyMat` in PBR Layer 6!)
    let stex = pow(max(textureSampleLevel(pbr_diff, pbr_samp, in.uv, 6, 0.0).rgb, vec3f(0.001)), vec3f(2.2));
    let team = pow(max(in.col, vec3f(0.06)), vec3f(1.3));
    albedo = mix(stex, stex * (vec3f(0.35) + team * 1.65), 0.42);
    rough = 0.50;
    metal = 0.22;
  } else if (submat == 8) {
    // True 3D Recessed Beirut Apartment Glass Bay + Warm Interior Glow!
    albedo = vec3f(0.02, 0.035, 0.065);
    rough = 0.055;
    metal = 0.55;
    let h = fract(sin(floor((in.wp.x + in.wp.z) * 0.20) * 12.98 + floor(in.wp.y * 0.22) * 78.23) * 43758.5);
    let night_k = select(0.50, 1.85, i32(u.sun_dir.w + 0.5) == 1);
    if (h > 0.38) {
      emissive = mix(vec3f(1.0, 0.68, 0.30), vec3f(0.42, 0.80, 1.0), step(0.84, h)) * (0.75 + in.emis * 0.6) * night_k;
    }
  } else if (mat == 0) {
    // MAT_BEIRUT: Real Poly Haven clay_plaster (Layer 3)
    let tex = pow(max(textureSampleLevel(pbr_diff, pbr_samp, w_uv, 3, 0.0).rgb, vec3f(0.001)), vec3f(2.2));
    let na = perturb_normal_world(N, w_uv, 3, 0.55);
    N = na[0];
    rough = clamp(na[1].g * 0.92, 0.35, 0.92);
    ao = mix(0.60, 1.0, na[1].r);
    albedo = mix(albedo, albedo * tex * 2.3, 0.75);

    // Only paint procedural flat windows on non-3D boxes (mid != 10); MESH_BEIRUT_BLDG has real 3D window bays!
    if (abs(N.y) < 0.45 && mid != 10) {
      let wx = fract((in.wp.x + in.wp.z) * 0.22);
      let wy = fract(in.wp.y * 0.25);
      let slab = smoothstep(0.0, 0.09, wy) * smoothstep(1.0, 0.91, wy);
      ao *= mix(0.45, 1.0, slab);
      let win = step(0.18, wx) * step(wx, 0.82) * step(0.20, wy) * step(wy, 0.78);
      if (win > 0.5) {
        let h = fract(sin(floor((in.wp.x + in.wp.z) * 0.22) * 12.98 + floor(in.wp.y * 0.25) * 78.23) * 43758.5);
        let night_k = select(0.45, 1.65, i32(u.sun_dir.w + 0.5) == 1);
        if (h > 0.42) {
          emissive = mix(vec3f(1.0, 0.68, 0.30), vec3f(0.45, 0.82, 1.0), step(0.84, h)) * (0.75 + in.emis * 0.6) * night_k;
        }
        albedo = vec3f(0.03, 0.05, 0.09);
        rough = 0.06;
        metal = 0.20;
      }
    }
  } else if (mat == 1) {
    // MAT_CITADEL: Obsidian-Gold Luxury Glass Skyscraper
    let na = perturb_normal_world(N, w_uv * 0.5, 7, 0.14);
    N = na[0];
    albedo = vec3f(0.025, 0.04, 0.075);
    rough = 0.045;
    metal = 0.90;
    if (abs(N.y) < 0.45 && mid == 0) {
      let fy = fract(in.wp.y * 0.22);
      let fx = fract((in.wp.x + in.wp.z) * 0.24);
      let mullion = step(fx, 0.06) + step(fy, 0.08);
      if (mullion > 0.5) {
        albedo = vec3f(0.75, 0.55, 0.18);
        rough = 0.22;
        metal = 0.95;
      } else {
        let lit_band = smoothstep(0.32, 0.42, fy) * smoothstep(0.68, 0.58, fy);
        emissive = vec3f(1.0, 0.66, 0.22) * lit_band * (0.45 + in.emis * 0.65);
      }
    }
  } else if (mat == 2) {
    // MAT_ROMAN: Real Poly Haven large_sandstone_blocks (Layer 1)
    let tex = pow(max(textureSampleLevel(pbr_diff, pbr_samp, w_uv * 0.8, 1, 0.0).rgb, vec3f(0.001)), vec3f(2.2));
    let na = perturb_normal_world(N, w_uv * 0.8, 1, 0.82);
    N = na[0];
    rough = clamp(na[1].g, 0.45, 0.95);
    ao = mix(0.55, 1.0, na[1].r);
    albedo = albedo * tex * 2.4;
  } else if (mat == 3) {
    // MAT_CASTLE: Real Poly Haven cliff_side (Layer 4 for Raouche photogrammetry rocks) or castle_brick_07 (Layer 2)
    let layer = select(2, 4, mid == 2 || mid == 7);
    let tex = pow(max(textureSampleLevel(pbr_diff, pbr_samp, w_uv * 0.9, layer, 0.0).rgb, vec3f(0.001)), vec3f(2.2));
    let na = perturb_normal_world(N, w_uv * 0.9, layer, 0.88);
    N = na[0];
    rough = clamp(na[1].g, 0.50, 0.96);
    ao = mix(0.52, 1.0, na[1].r);
    albedo = albedo * tex * 2.3;
  } else if (mat == 4) {
    // MAT_CAR: Glossy Metallic Automotive Clearcoat (Ferrari 458 / G-Class / Darak!)
    rough = 0.075;
    metal = 0.84;
  } else if (mat == 5) {
    // MAT_EMISSIVE: HDR Neon / Sirens / Sodium Streetlamps / Fireballs -> BLOOM!
    let e_pow = max(in.emis, 1.5);
    return vec4f(albedo * e_pow * 1.45, 1.0);
  } else if (mat == 6) {
    // MAT_ROAD: Real Poly Haven asphalt_02 (Layer 0) + Wet Puddle Reflections + Highway Markings!
    let r_uv = in.wp.xz * 0.18;
    let tex = pow(max(textureSampleLevel(pbr_diff, pbr_samp, r_uv, 0, 0.0).rgb, vec3f(0.001)), vec3f(2.2));
    let na = perturb_normal_world(N, r_uv, 0, 0.52);
    N = na[0];
    let puddle_n = sin(in.wp.x * 0.11 + cos(in.wp.z * 0.09)) * cos(in.wp.z * 0.07 - in.wp.x * 0.05);
    let puddle = smoothstep(0.28, 0.68, puddle_n) * u.lamp_pos.w;
    albedo = tex * mix(0.72, 0.36, puddle);
    rough = mix(clamp(na[1].g * 0.88, 0.35, 0.88), 0.055, puddle);
    N = normalize(mix(N, vec3f(0.0, 1.0, 0.0), puddle * 0.88));
    ao = mix(0.70, 1.0, na[1].r);
    let dash = step(0.45, fract(in.uv.y * 3.0));
    let center = smoothstep(0.032, 0.012, abs(in.uv.x - 0.5)) * dash;
    let edge = smoothstep(0.025, 0.010, min(in.uv.x, 1.0 - in.uv.x));
    albedo = mix(albedo, vec3f(0.88, 0.66, 0.14), center * 0.85);
    albedo = mix(albedo, vec3f(0.75, 0.76, 0.78), edge * 0.65);
  } else {
    // MAT_MATTE: Palm/Cedar Fronds, Photogrammetry Cafe Set (`mid == 11`), & Fallback Characters
    if (mid == 5) {
      let vein = 0.85 + 0.15 * sin(in.uv.y * 42.0);
      albedo *= vein;
      rough = 0.58;
      let L = normalize(u.sun_dir.xyz);
      let V = normalize(u.cam_pos.xyz - in.wp);
      let back = pow(max(dot(V, -L), 0.0), 4.0) * 0.35;
      emissive = albedo * sun_color_hdr() * back;
    } else if (mid == 11) {
      albedo = vcol;
      rough = 0.48;
      metal = 0.25;
    } else {
      rough = 0.62;
    }
  }

  let lit = apply_pbr_lighting(in.wp, N, albedo, rough, metal, ao, emissive);
  return vec4f(lit, 1.0);
}
