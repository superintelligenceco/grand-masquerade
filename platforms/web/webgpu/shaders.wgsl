// THE GRAND MASQUERADE — Raw Native WebGPU Photoreal PBR + 2-Cascade 4096x2048 CSM Atlas +
// Mip-Convolved HDRI IBL + Dual-Lobe Automotive Clearcoat + Anisotropic PBR + Pure Blood BM3D Meshes.
// ZERO Three.js / ZERO vendor JS bloat. Driven 100% by Pure Blood WASM!

struct Uniforms {
  view_proj     : mat4x4f, // [0..16]
  cam_right     : vec4f,   // [16..20] xyz = right, w = 1/proj_x
  cam_up        : vec4f,   // [20..24] xyz = up,    w = 1/proj_y
  cam_fwd       : vec4f,   // [24..28] xyz = fwd,   w = aspect
  cam_pos       : vec4f,   // [28..32] xyz = pos,   w = time_s
  light_vp      : mat4x4f, // [32..48] Far Cascade (+-165m) texel-snapped VP (computed in Pure Blood!)
  sun_dir       : vec4f,   // [48..52] xyz = dir,   w = time_preset (0=sunset,1=night,2=dawn,3=noon)
  siren_pos     : vec4f,   // [52..56] xyz = pos,   w = strobe phase
  muzzle_pos    : vec4f,   // [56..60] xyz = pos,   w = intensity
  headlight_pos : vec4f,   // [60..64] xyz = pos,   w = heading
  lamp_pos      : vec4f,   // [64..68] xyz = pos,   w = road wetness
  vp_params     : vec4f,   // [68..72] near, far, shadow_size, exposure
  pad0          : vec4f,   // [72..76]
  pad1          : vec4f,   // [76..80]
  light_vp_near : mat4x4f, // [80..96] Near Ultra-Crisp Cascade (+-30m, 2.9cm/texel, computed in Pure Blood!)
  lights_pos    : array<vec4f, 16>, // [96..160] xyz = world pos, w = radius
  lights_col    : array<vec4f, 16>, // [160..224] rgb = linear HDR radiance, w = spec boost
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
@group(0) @binding(9) var coast_tex  : texture_2d<f32>;
@group(0) @binding(10) var terrain_map_tex : texture_2d<f32>;

const PI : f32 = 3.14159265;

// ── Real Photographed Poly Haven HDRI Sky Sampling with Real Mip-Level IBL Convolution ──
fn sample_hdri_sky_lod(dir_in: vec3f, lod: f32) -> vec3f {
  let d = normalize(dir_in);
  let u_eq = fract(atan2(d.z, d.x) / (2.0 * PI) + 0.5);
  let v_eq = clamp(0.5 - asin(clamp(d.y, -1.0, 1.0)) / PI, 0.002, 0.998);
  let preset = i32(u.sun_dir.w + 0.5);
  var layer = 0; // Sunset pure sky (qwantani_sunset_puresky)
  var gain = 1.68;
  var tint = vec3f(1.08, 0.95, 0.88);
  if (preset == 1) {
    layer = 2;   // True Moody Velvet Levantine Midnight Sky!
    gain = 0.048;
    tint = vec3f(0.32, 0.48, 0.95);
  } else if (preset == 2) {
    layer = 0;   // Dawn warm rose-gold Mediterranean sky
    gain = 1.48;
    tint = vec3f(1.14, 0.84, 0.96);
  } else if (preset == 3) {
    layer = 1;   // Crisp High Noon Mediterranean sky
    gain = 1.88;
    tint = vec3f(1.00, 1.02, 1.05);
  }
  let srgb = textureSampleLevel(sky_tex, sky_samp, vec2f(u_eq, v_eq), layer, lod).rgb;
  let lin = pow(max(srgb, vec3f(0.0005)), vec3f(2.2));
  let hdr_boost = mix(select(2.35, 0.25, preset == 1), select(0.75, 0.12, preset == 1), clamp(lod / 6.0, 0.0, 1.0));
  var out_sky = lin * gain * tint * (1.0 + pow(max(lin.r, max(lin.g, lin.b)), 2.3) * hdr_boost);
  if (preset == 1) {
    // Subtle warm Beirut coastal city light-pollution glow hugging the low horizon
    let horizon_glow = exp(-max(d.y, 0.0) * 11.0) * 0.022;
    out_sky += vec3f(0.45, 0.28, 0.18) * horizon_glow;
  }
  return out_sky;
}

fn sample_hdri_sky(dir_in: vec3f) -> vec3f {
  return sample_hdri_sky_lod(dir_in, 0.0);
}

fn sun_color_hdr() -> vec3f {
  let p = i32(u.sun_dir.w + 0.5);
  if (p == 1) { return vec3f(0.28, 0.46, 0.94) * 0.30; }
  if (p == 2) { return vec3f(1.00, 0.68, 0.52) * 3.9; }
  if (p == 3) { return vec3f(1.00, 0.97, 0.90) * 4.5; }
  return vec3f(1.00, 0.62, 0.30) * 4.3;
}

fn fog_color_hdr() -> vec3f {
  let p = i32(u.sun_dir.w + 0.5);
  if (p == 1) { return vec3f(0.014, 0.024, 0.058); }
  if (p == 2) { return vec3f(0.58, 0.36, 0.42); }
  if (p == 3) { return vec3f(0.52, 0.68, 0.86); }
  return vec3f(0.72, 0.40, 0.27);
}

fn lebanon_coast_sdf(xz: vec2f) -> f32 {
  let uv = clamp(vec2f((xz.x + 97024.0) / 194048.0, (xz.y + 105408.0) / 210816.0), vec2f(0.001), vec2f(0.999));
  let raw = textureSampleLevel(coast_tex, sky_samp, uv, 0.0).r;
  let extra_w = min(xz.x + 97024.0, 0.0);
  return (raw - 0.5) * 1200.0 + extra_w;
}

// ── Interleaved Gradient Noise (IGN) for Smooth Rotated PCF Shadows ──
fn ign_hash(p: vec2f) -> f32 {
  return fract(52.9829189 * fract(dot(p, vec2f(0.06711056, 0.00583715))));
}

// ── 16-Tap IGN-Rotated Poisson Disk PCF + Dual-Cascade 4096x2048 CSM Atlas! ──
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

fn sample_cascade_atlas(
  wp: vec3f, N: vec3f, lvp: mat4x4f, u_off: f32,
  bias_n: f32, bias_d: f32, rad_px: f32, ca: f32, sa: f32
) -> vec2f {
  let L = normalize(u.sun_dir.xyz);
  let ndl = max(dot(N, L), 0.0);
  let biased = wp + N * (bias_n + bias_n * 1.6 * (1.0 - ndl));
  let lc = lvp * vec4f(biased, 1.0);
  let uv = vec2f(lc.x * 0.5 + 0.5, 0.5 - lc.y * 0.5);
  let depth = lc.z;
  let in_b = uv.x > 0.015 && uv.x < 0.985 && uv.y > 0.015 && uv.y < 0.985 && depth > 0.001 && depth < 0.999;
  let base_uv = vec2f(u_off + clamp(uv.x, 0.004, 0.996) * 0.5, clamp(uv.y, 0.004, 0.996));
  let inv_s = 1.0 / max(u.vp_params.z, 1024.0);
  let tx = vec2f(rad_px * inv_s * 0.5, rad_px * inv_s);
  var sum = 0.0;
  for (var i = 0; i < 16; i = i + 1) {
    let p = POISSON16[i];
    let rp = vec2f(p.x * ca - p.y * sa, p.x * sa + p.y * ca);
    sum += textureSampleCompareLevel(shadow_tex, shadow_cmp, base_uv + rp * tx, depth - bias_d);
  }
  let pcf = sum * (1.0 / 16.0);
  let edge = max(abs(uv.x - 0.5), abs(uv.y - 0.5));
  let w = select(0.0, smoothstep(0.485, 0.41, edge), in_b);
  return vec2f(pcf, w);
}

fn sample_shadow_csm(wp: vec3f, N: vec3f, frag_xy: vec2f) -> f32 {
  let ang = ign_hash(frag_xy) * (2.0 * PI);
  let ca = cos(ang);
  let sa = sin(ang);
  // Left half of 4096x2048 atlas = Near Cascade (+-30m, 2.9 cm/texel razor sharp!)
  let near_s = sample_cascade_atlas(wp, N, u.light_vp_near, 0.0, 0.065, 0.00085, 1.55, ca, sa);
  // Right half of 4096x2048 atlas = Far Cascade (+-165m wide Beirut skyline!)
  let far_s  = sample_cascade_atlas(wp, N, u.light_vp,      0.5, 0.24,  0.00165, 1.85, ca, sa);
  let far_v = mix(1.0, far_s.x, far_s.y);
  return mix(far_v, near_s.x, near_s.y);
}

// ── Cook-Torrance GGX PBR + Dual-Lobe Automotive Clearcoat + Mip HDRI IBL + CSM Shadows ──
fn d_ggx(ndh: f32, rough: f32) -> f32 {
  let a = max(rough * rough, 0.0020);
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
  wp: vec3f, N_in: vec3f, albedo: vec3f, rough_in: f32, metal: f32, ao_in: f32,
  emissive: vec3f, clearcoat: f32, frag_xy: vec2f
) -> vec3f {
  let N = normalize(N_in);
  let V = normalize(u.cam_pos.xyz - wp);
  let L = normalize(u.sun_dir.xyz);
  let H = normalize(L + V);
  let ndv = max(dot(N, V), 0.001);
  let ndl = max(dot(N, L), 0.0);
  let ndh = max(dot(N, H), 0.0);
  let vdh = max(dot(V, H), 0.0);
  let rough = clamp(rough_in, 0.035, 0.98);
  let ao = clamp(ao_in, 0.15, 1.0);

  let shadow = sample_shadow_csm(wp, N, frag_xy);

  let f0 = mix(vec3f(0.04), albedo, metal);
  let F = f0 + (1.0 - f0) * pow(1.0 - vdh, 5.0);
  let D = d_ggx(ndh, rough);
  let G = g_schlick(ndv, max(ndl, 0.001), rough);
  let spec_direct = (D * G * F) / (4.0 * ndv * max(ndl, 0.001) + 0.001);
  let kd = (vec3f(1.0) - F) * (1.0 - metal);

  let sun_c = sun_color_hdr();
  var col = (kd * albedo / PI + spec_direct) * sun_c * ndl * shadow;

  // Dual-Lobe Automotive Clearcoat Specular (Ferrari 458 / G-Class lacquer!)
  if (clearcoat > 0.01) {
    let cc_rough = 0.032;
    let cc_F = 0.04 + 0.96 * pow(1.0 - vdh, 5.0);
    let cc_D = d_ggx(ndh, cc_rough);
    let cc_G = g_schlick(ndv, max(ndl, 0.001), cc_rough);
    let cc_spec = (cc_D * cc_G * cc_F) / (4.0 * ndv * max(ndl, 0.001) + 0.001);
    col += vec3f(cc_spec * clearcoat) * sun_c * ndl * shadow;
  }

  // Real Mip-Convolved HDRI Image-Based Lighting (Diffuse Irradiance + Glossy Specular!)
  let R = reflect(-V, N);
  let env_diff = sample_hdri_sky_lod(normalize(N + vec3f(0.0, 0.35, 0.0)), 5.6) * 0.42;
  let env_ground = mix(vec3f(0.07, 0.065, 0.06), fog_color_hdr() * 0.28, 0.45);
  let ibl_diff = mix(env_ground, env_diff, smoothstep(-0.35, 0.65, N.y)) * kd * albedo;

  let spec_lod = clamp(rough * rough * 5.8, 0.0, 6.0);
  let env_spec_sky = sample_hdri_sky_lod(vec3f(R.x, max(R.y, -0.08), R.z), spec_lod);
  // Realistic horizon & warm asphalt bounce when reflection ray points downward!
  let ground_refl = mix(vec3f(0.05, 0.052, 0.062), fog_color_hdr() * 0.48, smoothstep(-0.45, 0.02, R.y));
  let env_spec = mix(ground_refl, env_spec_sky, smoothstep(-0.14, 0.08, R.y));
  let fresnel_ibl = f0 + (max(vec3f(1.0 - rough), f0) - f0) * pow(1.0 - ndv, 5.0);
  let spec_ao = clamp(ao * 0.65 + 0.35, 0.25, 1.0);
  col += ibl_diff * ao + env_spec * fresnel_ibl * 1.05 * spec_ao;

  if (clearcoat > 0.01) {
    let cc_sky = sample_hdri_sky_lod(vec3f(R.x, max(R.y, -0.05), R.z), 0.25);
    let cc_env = mix(ground_refl * 0.9, cc_sky, smoothstep(-0.12, 0.05, R.y));
    let cc_fres = (0.045 + 0.955 * pow(1.0 - ndv, 5.0)) * clearcoat;
    col += cc_env * cc_fres * 1.25 * spec_ao;
  }

  // ── M7: 16 Real-Time Local Point/Spot Lights (Lagarde Smooth Radius Falloff + Glossy Specular!) ──
  let is_night = i32(u.sun_dir.w + 0.5) == 1;
  let gloss_exp = mix(10.0, 64.0, (1.0 - rough) * (1.0 - rough));
  let spec_scale = (0.14 + 0.72 * (1.0 - rough) + clearcoat * 0.45);
  for (var li = 0; li < 16; li = li + 1) {
    let lp = u.lights_pos[li];
    let lc = u.lights_col[li];
    let rad = lp.w;
    if (rad > 0.5) {
      let dv = lp.xyz - wp;
      let d2 = dot(dv, dv);
      let r2 = rad * rad;
      if (d2 < r2) {
        let ratio = d2 / r2;
        let win = max(1.0 - ratio, 0.0);
        let att = (win * win) / (1.0 + d2 * 0.016);
        let ldir = dv * inverseSqrt(max(d2, 0.001));
        let ndl_l = max(dot(N, ldir), 0.06);
        let hl_v = normalize(ldir + V);
        let spec_l = pow(max(dot(N, hl_v), 0.0), gloss_exp) * spec_scale * lc.w;
        col += lc.rgb * (kd * albedo * ndl_l + vec3f(spec_l)) * att;
      }
    }
  }

  // Sharp Directional Dual Xenon Headlight Spot Cone illuminating wet Beirut roads & facades!
  let hd = wp - u.headlight_pos.xyz;
  let hdist2 = dot(hd, hd);
  if (hdist2 < 5200.0 && hdist2 > 0.25) {
    let hdir = hd * inverseSqrt(hdist2);
    let hyaw = u.headlight_pos.w;
    let cfwd = normalize(vec3f(sin(hyaw), -0.09, cos(hyaw)));
    let cone = smoothstep(0.72, 0.96, dot(hdir, cfwd));
    let hatt = cone / (1.0 + hdist2 * 0.0032);
    let hl_boost = select(1.3, 6.2, is_night);
    let hl_spec = pow(max(dot(N, normalize(-hdir + V)), 0.0), gloss_exp) * spec_scale;
    col += vec3f(0.96, 0.97, 1.0) * (kd * albedo * max(dot(N, -hdir), 0.18) + vec3f(hl_spec * 1.4)) * hatt * hl_boost;
  }

  col += emissive;

  // Dual-Layer Mediterranean Coastal Aerial Perspective (Rayleigh Distance + Low-Altitude Sea Mist + Mie Sun In-Scatter!)
  let dist = length(u.cam_pos.xyz - wp);
  let fog_d = select(0.000042, 0.000095, i32(u.sun_dir.w + 0.5) == 1);
  let height_mist = exp(-max(wp.y, 0.0) * 0.0012) * 0.42 + 0.58;
  let fog = 1.0 - exp(-pow(dist * fog_d * height_mist, 1.28));
  let mie = pow(max(dot(-V, L), 0.0), 6.0);
  let horizon_sky = sample_hdri_sky_lod(normalize(vec3f(-V.x, max(-V.y, 0.04), -V.z)), 4.2);
  let fog_c = mix(mix(fog_color_hdr(), horizon_sky * select(0.72, 0.38, is_night), 0.45), sun_c * select(0.34, 0.16, is_night), mie * 0.52);
  col = mix(col, fog_c, clamp(fog, 0.0, 0.90));

  // Analytical Volumetric Sea-Mist Light Cones & Streetlamp Halos (especially dramatic in Beirut Neon Night!)
  let vol_k = select(0.14, 1.0, is_night);
  if (vol_k > 0.05) {
    let rd_v = -V;
    // Headlight volumetric beam shaft (closest approach along view ray to beam center 14m ahead of car)
    let hyaw_v = u.headlight_pos.w;
    let h_mid = u.headlight_pos.xyz + vec3f(sin(hyaw_v) * 12.0, -0.5, cos(hyaw_v) * 12.0);
    let to_h = h_mid - u.cam_pos.xyz;
    let th = clamp(dot(to_h, rd_v), 0.0, min(dist, 95.0));
    let ch_p = u.cam_pos.xyz + rd_v * th;
    let d_beam = length(ch_p - h_mid);
    let beam_glow = exp(-d_beam * 0.13) * smoothstep(2.0, 12.0, dist) * 0.22 * vol_k;
    col += vec3f(0.86, 0.93, 1.0) * beam_glow;

    // 4 nearest Corniche streetlamp mist halos along camera ray!
    for (var si = 5; si < 9; si = si + 1) {
      let sp = u.lights_pos[si].xyz;
      let sc = u.lights_col[si].rgb;
      let to_s = sp - u.cam_pos.xyz;
      let ts = clamp(dot(to_s, rd_v), 0.0, min(dist, 140.0));
      let cs_p = u.cam_pos.xyz + rd_v * ts;
      let ds2 = dot(cs_p - sp, cs_p - sp);
      let halo = (1.0 / (1.0 + ds2 * 0.24)) * smoothstep(1.5, 8.0, dist) * 0.048 * vol_k;
      col += sc * halo;
    }
  }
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

  // M8 Real-Time Vehicle Body Pitch (squat/nose-dive) & Roll (corner lean) Suspension!
  if ((mesh_id == 3 || mesh_id == 9) && col_em.w > 0.01) {
    let pitch = (floor(col_em.w) / 200.0) - 0.25;
    let roll  = (fract(col_em.w) - 0.5) * 2.0;
    let cp = cos(pitch); let sp_a = sin(pitch);
    lp = vec3f(lp.x, lp.y * cp - lp.z * sp_a, lp.y * sp_a + lp.z * cp);
    ln = vec3f(ln.x, ln.y * cp - ln.z * sp_a, ln.y * sp_a + ln.z * cp);
    let cr = cos(roll); let sr_a = sin(roll);
    lp = vec3f(lp.x * cr - lp.y * sr_a, lp.x * sr_a + lp.y * cr, lp.z);
    ln = vec3f(ln.x * cr - ln.y * sr_a, ln.x * sr_a + ln.y * cr, ln.z);
  }
  // Real physical wheel spin around local X axis!
  if (mesh_id == 4) {
    let sp = col_em.w;
    let cs = cos(sp);
    let sn = sin(sp);
    lp = vec3f(lp.x, lp.y * cs - lp.z * sn, lp.y * sn + lp.z * cs);
    ln = vec3f(ln.x, ln.y * cs - ln.z * sn, ln.y * sn + ln.z * cs);
  }
  // Mediterranean sea-breeze wind sway (Palms + Photogrammetry Coastal Trees & Lebanese Cedars!)
  if (mesh_id == 5 || limb_id == 5) {
    let t = u.cam_pos.w;
    let ph = pos_rot.x * 0.17 + pos_rot.z * 0.13 + lp.y * 2.4;
    let h_k = max(0.0, lp.y + 0.42);
    let amp = select(0.045, 0.022, limb_id == 5);
    lp.x += (sin(t * 1.9 + ph) + 0.35 * sin(t * 3.7 + ph * 1.8)) * amp * h_k;
    lp.z += (cos(t * 1.5 + ph) + 0.25 * cos(t * 3.1 + ph * 1.5)) * (amp * 0.72) * h_k;
  }
  // M9 True Multi-Bone Hierarchical Skeletal Animation for 11,376-Tri Tactical Soldier!
  if (mesh_id == 8 || mesh_id == 21 || mesh_id == 22) {
    let p_anim = max(col_em.w, 0.0);
    let sw = (fract(p_anim) - 0.5) * 1.53846;
    let si = floor(p_anim);
    let aim_k = (si - floor(si / 16.0) * 16.0) / 15.0;
    let si2 = floor(si / 16.0);
    let stag_k = (si2 - floor(si2 / 16.0) * 16.0) / 15.0;
    let spd_k = clamp(floor(si2 / 16.0) / 7.0, 0.0, 1.0);
    let breath = sin(u.cam_pos.w * 2.4 + pos_rot.x * 0.7 + pos_rot.z * 0.5) * 0.011;

    // Two-Joint Leg Hierarchy (Hip + Knee Flexion!)
    if (limb_id == 1 || limb_id == 2) {
      let hip_a = select(-sw, sw, limb_id == 1) - stag_k * 0.16;
      let knee_w = clamp((-0.21 - lp.y) * 6.5, 0.0, 1.0);
      if (knee_w > 0.001) {
        let ka = (max(0.0, hip_a) * 0.90 + abs(hip_a) * 0.28 + aim_k * 0.14) * knee_w;
        let ck = cos(ka); let sk = sin(ka);
        let ky = lp.y + 0.21; let kz = lp.z;
        lp = vec3f(lp.x, -0.21 + ky * ck - kz * sk, ky * sk + kz * ck);
        ln = vec3f(ln.x, ln.y * ck - ln.z * sk, ln.y * sk + ln.z * ck);
      }
      let hip_w = clamp((0.02 - lp.y) * 5.0, 0.0, 1.0);
      let ha = hip_a * hip_w;
      let ch = cos(ha); let sh = sin(ha);
      let hy = lp.y - 0.02; let hz = lp.z;
      lp = vec3f(lp.x, 0.02 + hy * ch - hz * sh, hy * sh + hz * ch);
      ln = vec3f(ln.x, ln.y * ch - ln.z * sh, ln.y * sh + ln.z * ch);
    } else if (limb_id == 3 || limb_id == 4) {
      // Two-Joint Arm Hierarchy (Shoulder + Elbow Bend + ADS Rifle Raise!)
      let walk_arm = select(sw * 0.72, -sw * 0.72, limb_id == 3);
      let elb_w = clamp((0.08 - lp.y) * 6.5, 0.0, 1.0);
      if (elb_w > 0.001) {
        let ea = (-0.28 - spd_k * 0.34 - aim_k * 0.62) * elb_w;
        let ce = cos(ea); let se = sin(ea);
        let ey = lp.y - 0.08; let ez = lp.z;
        lp = vec3f(lp.x, 0.08 + ey * ce - ez * se, ey * se + ez * ce);
        ln = vec3f(ln.x, ln.y * ce - ln.z * se, ln.y * se + ln.z * ce);
      }
      let sh_w = clamp((0.27 - lp.y) * 5.0, 0.0, 1.0);
      let sa_t = mix(walk_arm, -1.08 + stag_k * 0.34, aim_k);
      let sa_a = sa_t * sh_w;
      let cs = cos(sa_a); let sn = sin(sa_a);
      let sy_p = lp.y - 0.27; let sz_p = lp.z;
      lp = vec3f(lp.x, 0.27 + sy_p * cs - sz_p * sn, sy_p * sn + sz_p * cs);
      ln = vec3f(ln.x, ln.y * cs - ln.z * sn, ln.y * sn + ln.z * cs);
    }

    // Upper Spine / Chest / Head: Idle Breathing + Athletic Sprint Lean + ADS Twist + Hit-Stagger Whip-Back!
    let spine_w = clamp((lp.y - 0.02) * 3.2, 0.0, 1.0);
    if (spine_w > 0.001) {
      let sp_pitch = (spd_k * 0.18 + aim_k * 0.06 - stag_k * 0.38) * spine_w;
      let cp = cos(sp_pitch); let sp_s = sin(sp_pitch);
      let py_l = lp.y - 0.02; let pz_l = lp.z;
      lp = vec3f(lp.x, 0.02 + py_l * cp - pz_l * sp_s + breath * spine_w, py_l * sp_s + pz_l * cp + breath * 0.55 * spine_w);
      ln = vec3f(ln.x, ln.y * cp - ln.z * sp_s, ln.y * sp_s + ln.z * cp);
      let sp_yaw = (aim_k * 0.24 - stag_k * 0.34) * spine_w;
      let cy_s = cos(sp_yaw); let sy_s = sin(sp_yaw);
      lp = vec3f(lp.x * cy_s + lp.z * sy_s, lp.y, -lp.x * sy_s + lp.z * cy_s);
      ln = vec3f(ln.x * cy_s + ln.z * sy_s, ln.y, -ln.x * sy_s + ln.z * cy_s);
    }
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
// PASS 1: 4096x2048 DUAL-CASCADE CSM SHADOW ATLAS VERTEX SHADERS (Depth Only)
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

@vertex
fn shadow_terrain_near_vs(v: TerrIn) -> @builtin(position) vec4f {
  return u.light_vp_near * vec4f(v.pos, 1.0);
}

@vertex
fn shadow_inst_near_vs(v: InstIn) -> @builtin(position) vec4f {
  let xf = xform_instance(v.lpos, v.lnor, v.lmeta, v.pos_rot, v.scl_mm, v.col_em);
  return u.light_vp_near * vec4f(xf[0], 1.0);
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


// ── M5 Photorealistic Mediterranean Sea: 6-Octave Gerstner Waves + Caustics + Lace Foam ──
fn sea_hash(p: vec2f) -> f32 {
  let q = fract(p * vec2f(123.34, 456.21));
  return fract(dot(q, q + 45.32));
}

fn sea_noise(p: vec2f) -> f32 {
  let i = floor(p);
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  let a = sea_hash(i);
  let b = sea_hash(i + vec2f(1.0, 0.0));
  let c = sea_hash(i + vec2f(0.0, 1.0));
  let d = sea_hash(i + vec2f(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

fn sea_fbm(p: vec2f) -> f32 {
  var v = 0.0;
  var a = 0.52;
  var q = p;
  for (var i = 0; i < 3; i++) {
    v += a * sea_noise(q);
    q = vec2f(q.x * 1.92 - q.y * 0.68, q.x * 0.68 + q.y * 1.92) + vec2f(17.1, 31.7);
    a *= 0.5;
  }
  return v;
}

// Returns vec4f(dh_dx, height_m, dh_dz, crest_factor) from 6 directional trochoidal Gerstner octaves!
fn gerstner_field(xz: vec2f, tm: f32, atten: f32) -> vec4f {
  var h = 0.0;
  var gx = 0.0;
  var gz = 0.0;
  var crest = 0.0;

  let dirs = array<vec2f, 6>(
    vec2f( 0.92,  0.39),
    vec2f( 0.74, -0.67),
    vec2f( 0.48,  0.88),
    vec2f(-0.35,  0.94),
    vec2f( 0.86, -0.51),
    vec2f(-0.78, -0.62)
  );
  let ks   = array<f32, 6>(0.15, 0.26, 0.52, 0.96, 1.85, 3.60);
  let amps = array<f32, 6>(0.34, 0.22, 0.11, 0.055, 0.024, 0.011);
  let spds = array<f32, 6>(1.35, 1.72, 2.38, 3.15, 4.10, 5.20);

  for (var i = 0; i < 6; i++) {
    let d = dirs[i];
    let k = ks[i];
    let oct_fade = select(1.0, atten, i >= 2);
    let a = amps[i] * oct_fade;
    let ph = dot(xz, d) * k - tm * spds[i];
    let sn = sin(ph);
    let cs = cos(ph);
    // Trochoidal crest sharpening: sharper peaks, broader troughs
    let s01 = 0.5 + 0.5 * sn;
    let sharp = pow(s01, 1.45);
    h += a * (sharp * 2.0 - 1.0);
    let deriv = a * k * 1.45 * pow(max(s01, 0.001), 0.45) * cs;
    gx += d.x * deriv;
    gz += d.y * deriv;
    if (i < 4) {
      crest += max(sharp - 0.58, 0.0) * (1.15 - f32(i) * 0.18);
    }
  }
  return vec4f(gx, h, gz, clamp(crest, 0.0, 1.0));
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
  let sky_preset = i32(u.sun_dir.w + 0.5);
  if (sky_preset == 1) {
    // Crisp Silver Moon + Atmospheric Moon Halo + Twinkling Levantine Starfield!
    let moon_disk = smoothstep(0.9988, 0.9995, sun_dot);
    col += vec3f(0.75, 0.86, 1.0) * (pow(sun_dot, 22.0) * 0.24 + moon_disk * 3.4);
    if (rd.y > 0.03) {
      let s_uv = floor(vec2f(atan2(rd.z, rd.x) * 145.0, asin(clamp(rd.y, 0.0, 1.0)) * 220.0));
      let sh = fract(sin(dot(s_uv, vec2f(127.1, 311.7))) * 43758.5453);
      if (sh > 0.992) {
        let tw = 0.65 + 0.35 * sin(u.cam_pos.w * 2.4 + sh * 628.0);
        let star_b = smoothstep(0.992, 0.9995, sh) * smoothstep(0.03, 0.28, rd.y) * tw * 1.65;
        col += mix(vec3f(0.82, 0.90, 1.0), vec3f(1.0, 0.92, 0.78), fract(sh * 91.3)) * star_b;
      }
    }
  } else {
    col += sun_c * (pow(sun_dot, 16.0) * 0.28 + smoothstep(0.9985, 0.9996, sun_dot) * 4.8);
  }

  if (rd.y < -0.0004 && u.cam_pos.y > 0.05) {
    var t = -u.cam_pos.y / rd.y;
    if (t > 0.0 && t < 65000.0) {
      let tm = u.cam_pos.w;
      var wp = u.cam_pos.xyz + rd * t;
      let dist_atten = 1.0 / (1.0 + t * 0.0020);

      // 3-step parallax Gerstner wave heightfield intersection for physical swell silhouettes!
      if (t < 680.0) {
        let denom = min(rd.y, -0.035);
        for (var it = 0; it < 3; it++) {
          let wh = gerstner_field(wp.xz, tm, dist_atten).y;
          t = max(t - (wp.y - wh) / denom, 0.5);
          wp = u.cam_pos.xyz + rd * t;
        }
      }

      let gf = gerstner_field(wp.xz, tm, dist_atten);
      let wave_h = gf.y;
      let crest = gf.w;
      // Add capillary wind-ripple micro-normal detail that fades cleanly at horizon
      let cap1 = sea_noise(wp.xz * 1.15 + vec2f(tm * 0.95, -tm * 0.65)) - 0.5;
      let cap2 = sea_noise(wp.xz * 2.45 - vec2f(tm * 1.35,  tm * 1.10)) - 0.5;
      let cap_k = 0.055 * dist_atten;
      let wn = normalize(vec3f(-gf.x * (0.45 + 0.55 * dist_atten) + cap1 * cap_k, 1.0, -gf.z * (0.45 + 0.55 * dist_atten) + cap2 * cap_k));

      let V = -rd;
      let NdotV = max(dot(wn, V), 0.001);
      let R = reflect(rd, wn);
      let refl_lod = clamp(t * 0.0008 + (1.0 - dist_atten) * 1.4, 0.0, 2.8);
      var refl = sample_hdri_sky_lod(vec3f(R.x, max(R.y, 0.015), R.z), refl_lod);
      let fresnel = 0.02 + 0.98 * pow(1.0 - NdotV, 5.0);

      // Exact Real OpenStreetMap Bathymetry: Lebanon coastline SDF + Raouche Rocks & Sidon Castle shoals!
      let sdf_c = lebanon_coast_sdf(wp.xz);
      let shore_d = max(-sdf_c, 0.0);
      let r1_dist = length(wp.xz - vec2f(-39627.0, 1137.0));
      let r2_dist = length(wp.xz - vec2f(-39643.0, 1165.0));
      let s_dist  = length(wp.xz - vec2f(-48240.0, 36929.1));
      let rock_d = min(r1_dist - 17.0, min(r2_dist - 12.0, s_dist - 24.0));
      let eff_shore = max(min(shore_d, rock_d), 0.0);
      let water_depth = clamp(eff_shore * 0.16 + 0.35 + wave_h * 0.35, 0.15, 16.0);

      // True Beer-Lambert optical spectral absorption (sand -> Levantine turquoise -> deep cobalt!)
      let is_night = i32(u.sun_dir.w + 0.5) == 1;
      let trans = exp(-water_depth * vec3f(0.42, 0.135, 0.060));
      let sh = sample_shadow_csm(wp, wn, in.pos.xy);
      let sun_illum = (0.35 + 0.65 * sh) * select(1.0, 0.18, is_night);

      // Animated underwater sun caustics on shallow Mediterranean seabed!
      let c_uv1 = wp.xz * 0.42 + wn.xz * 1.8 + vec2f(tm * 0.28, -tm * 0.21);
      let c_uv2 = wp.xz * 0.68 - wn.xz * 1.4 + vec2f(-tm * 0.34, tm * 0.25);
      let c_pat = pow(clamp(1.0 - abs(sea_noise(c_uv1) - sea_noise(c_uv2)) * 3.8, 0.0, 1.0), 3.0);
      let sand_bed = vec3f(0.42, 0.35, 0.24) * (0.65 + 1.35 * c_pat * exp(-water_depth * 0.35)) * sun_illum;
      let deep_scatter = select(vec3f(0.010, 0.052, 0.105), vec3f(0.003, 0.011, 0.028), is_night) * (0.45 + 0.55 * sh);
      let shallow_scatter = select(vec3f(0.025, 0.22, 0.26), vec3f(0.006, 0.036, 0.052), is_night) * (0.45 + 0.55 * sh);
      var water_body = mix(deep_scatter, shallow_scatter, exp(-water_depth * 0.22));
      water_body = mix(water_body, sand_bed, trans * 0.85);

      // Translucent Turquoise Subsurface Scattering through rising Mediterranean wave crests!
      let sss_dir = max(dot(V, normalize(-L + wn * 0.45)), 0.0);
      let sss_k = pow(sss_dir, 4.0) * smoothstep(-0.08, 0.48, wave_h) * (0.30 + 0.70 * sh) * select(1.0, 0.12, is_night);
      water_body += vec3f(0.05, 0.46, 0.42) * sun_c * (sss_k * 0.82);

      // Warm Beirut Corniche & Citadel Waterfront Skyline/Lantern Reflections dancing on coastal swells!
      let city_prox = exp(-shore_d * 0.012) * smoothstep(-260.0, -80.0, wp.z) * smoothstep(260.0, 80.0, wp.z);
      let lamp_shimmer = pow(clamp(0.5 + 0.5 * sin(wp.z * 0.25 + wn.z * 9.0), 0.0, 1.0), 6.0);
      let city_glow_k = select(0.45, 2.20, is_night) * city_prox;
      refl += mix(vec3f(1.0, 0.62, 0.22), vec3f(0.95, 0.22, 0.32), smoothstep(-30.0, -75.0, wp.z)) * (0.14 + 0.55 * lamp_shimmer) * city_glow_k;

      // Dual-Lobe GGX Sun Glitter Path across Mediterranean capillary facets!
      let H = normalize(L + V);
      let NdotH = max(dot(wn, H), 0.0);
      let NdotL = max(dot(wn, L), 0.0);
      let a_tight = 0.026;
      let a_wide  = 0.145;
      let d1 = a_tight * a_tight / max(3.14159 * pow(NdotH * NdotH * (a_tight * a_tight - 1.0) + 1.0, 2.0), 0.0001);
      let d2 = a_wide  * a_wide  / max(3.14159 * pow(NdotH * NdotH * (a_wide  * a_wide  - 1.0) + 1.0, 2.0), 0.0001);
      let spec = (d1 * 0.095 + d2 * 0.16) * (0.25 + 0.75 * NdotL) * sh;

      // Multi-Layered Lace Surf Foam (Corniche seawall + Raouche Rocks + Sidon Castle + Open-Sea Whitecaps!)
      let foam_lace = sea_fbm(wp.xz * 0.38 + vec2f(tm * 0.35, -tm * 0.22));
      let foam_fine = sea_noise(wp.xz * 1.65 - vec2f(tm * 0.55, tm * 0.42));
      let foam_tex = smoothstep(0.32, 0.76, foam_lace * 0.72 + foam_fine * 0.38);

      let surf_pulse1 = 0.5 + 0.5 * sin(eff_shore * 0.58 - tm * 2.5 + foam_lace * 3.2);
      let surf_pulse2 = 0.5 + 0.5 * sin(eff_shore * 1.15 - tm * 3.4 - foam_fine * 2.4);
      let shore_wash = smoothstep(13.5, 0.4, eff_shore) * mix(0.35, 1.0, surf_pulse1 * 0.65 + surf_pulse2 * 0.35);
      let rock_wash = smoothstep(15.0, 0.0, rock_d) * (0.45 + 0.55 * surf_pulse1);
      let whitecap = smoothstep(0.50, 0.92, crest + foam_lace * 0.22) * 0.68 * dist_atten;
      let foam = clamp((shore_wash * 0.92 + rock_wash * 0.85) * (0.42 + 0.68 * foam_tex) + whitecap * foam_tex, 0.0, 0.94);

      var sea = mix(water_body, refl * 1.08, clamp(fresnel, 0.03, 0.95));
      sea += sun_c * spec;
      let foam_col = mix(vec3f(0.84, 0.89, 0.94), vec3f(1.0, 0.92, 0.82), clamp(1.0 - L.y * 2.2, 0.0, 0.65)) * (0.42 + 0.58 * sh) * select(1.0, 0.26, is_night);
      sea = mix(sea, foam_col, foam);

      let sea_fog = 1.0 - exp(-pow(t * 0.00048, 1.28));
      let mie_h = pow(sun_dot, 6.0);
      let h_fog = mix(mix(fog_color_hdr(), sample_hdri_sky_lod(vec3f(rd.x, 0.03, rd.z), 3.0), 0.55), sun_c * 0.35, mie_h * 0.45);
      col = mix(sea, h_fog, clamp(sea_fog, 0.0, 0.92));
    }
  }
  return vec4f(col, 1.0);
}

// ============================================================================
// PASS 2B: REAL PHOTOGRAMMETRY ANISOTROPIC PBR LEBANON TERRAIN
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
  let dist_cam = length(in.wp - u.cam_pos.xyz);
  // Compute ALL screen-space derivatives in uniform control flow BEFORE any branch/return (WGSL uniformity!)
  let uv = in.wp.xz * 0.085;
  let ddx = dpdx(uv);
  let ddy = dpdy(uv);
  let r_uv = in.wp.xz * 0.18;
  let r_dx = dpdx(r_uv);
  let r_dy = dpdy(r_uv);

  // TRUE 3D TERRAIN-CONFORMING LEBANESE ASPHALT ROADS & RETAINING CURBS (encoded via col.r < -0.5)
  if (in.col.r < -0.5) {
    let road_fade = smoothstep(320.0, 40.0, dist_cam);
    if (in.col.r < -1.5) {
      // Concrete & dressed limestone retaining embankment curb (anchors road cleanly into hills!)
      let c_tex = pow(max(textureSampleGrad(pbr_diff, pbr_samp, r_uv * 0.7, 1, r_dx * 0.7, r_dy * 0.7).rgb, vec3f(0.001)), vec3f(2.2));
      let c_arm = textureSampleGrad(pbr_arm, pbr_samp, r_uv * 0.7, 1, r_dx * 0.7, r_dy * 0.7).rgb;
      let curb_lip = smoothstep(0.75, 0.98, in.col.g);
      let c_alb = mix(vec3f(0.32, 0.30, 0.27), vec3f(0.46, 0.44, 0.40), curb_lip) * mix(vec3f(1.0), c_tex * 2.1, 0.65 * road_fade);
      let c_lit = apply_pbr_lighting(in.wp, N0, c_alb, clamp(c_arm.g * 0.92, 0.55, 0.95), 0.0, mix(0.65, 1.0, c_arm.r), vec3f(0.0), 0.0, in.clip.xy);
      return vec4f(c_lit, 1.0);
    }
    // Real Poly Haven PBR Asphalt (Layer 0) + Lebanese Highway Center & Shoulder Markings!
    let a_tex = pow(max(textureSampleGrad(pbr_diff, pbr_samp, r_uv, 0, r_dx, r_dy).rgb, vec3f(0.001)), vec3f(2.2));
    let a_nor = textureSampleGrad(pbr_nor, pbr_samp, r_uv, 0, r_dx, r_dy).xyz * 2.0 - 1.0;
    let a_arm = textureSampleGrad(pbr_arm, pbr_samp, r_uv, 0, r_dx, r_dy).rgb;
    let u_ac = abs(in.col.g);
    let along = in.col.b;
    let tire_wear = smoothstep(0.18, 0.52, u_ac) * smoothstep(0.84, 0.52, u_ac);
    var r_alb = vec3f(0.055, 0.058, 0.066) * mix(vec3f(1.0), a_tex * 2.3, 0.72 * road_fade) * (1.0 - 0.16 * tire_wear);
    // Crisp distance-anti-aliased Lebanese dashed yellow centerline + white shoulder edge lines
    let dash = smoothstep(0.44, 0.50, fract(along * 0.11));
    let center_line = smoothstep(0.048, 0.024, u_ac) * (1.0 - dash) * road_fade;
    let edge_line = smoothstep(0.83, 0.87, u_ac) * smoothstep(0.95, 0.91, u_ac) * road_fade;
    r_alb = mix(r_alb, vec3f(0.82, 0.62, 0.10), center_line * 0.85);
    r_alb = mix(r_alb, vec3f(0.76, 0.78, 0.80), edge_line * 0.78);
    let r_N = normalize(N0 + vec3f(a_nor.x * 0.28 * road_fade, 0.0, a_nor.y * 0.28 * road_fade));
    let r_rough = clamp(mix(a_arm.g * 0.88, 0.42, tire_wear * 0.35), 0.28, 0.92);
    let r_lit = apply_pbr_lighting(in.wp, r_N, r_alb, r_rough, 0.0, mix(0.72, 1.0, a_arm.r), vec3f(0.0), 0.12 * road_fade, in.clip.xy);
    return vec4f(r_lit, 1.0);
  }



  let steep = 1.0 - clamp(N0.y, 0.0, 1.0);
  let layer = select(5, 4, steep > 0.22);

  let diff_srgb = textureSampleGrad(pbr_diff, pbr_samp, uv, layer, ddx, ddy).rgb;
  let diff_lin = pow(max(diff_srgb, vec3f(0.001)), vec3f(2.2));
  let nor_ts = textureSampleGrad(pbr_nor, pbr_samp, uv, layer, ddx, ddy).xyz * 2.0 - 1.0;
  let arm = textureSampleGrad(pbr_arm, pbr_samp, uv, layer, ddx, ddy).rgb;

  // Clip underwater seabed triangles below the animated Gerstner sea surface
  // so near-shore Mediterranean turquoise water, caustics & surf foam are NEVER occluded!
  let wave_y = gerstner_field(in.wp.xz, u.cam_pos.w, 1.0 / (1.0 + dist_cam * 0.0020)).y;
  if (in.wp.y < wave_y - 0.03) { discard; }

  let biome_lin = pow(max(in.col, vec3f(0.001)), vec3f(2.2));
  let map_uv = clamp((in.wp.xz - vec2f(-97024.0, -105408.0)) / vec2f(194048.0, 210816.0), vec2f(0.0005), vec2f(0.9995));
  let map_srgb = textureSampleLevel(terrain_map_tex, sky_samp, map_uv, 0.0).rgb;
  let map_lin = pow(max(map_srgb, vec3f(0.002)), vec3f(2.2));
  let detail_k = mix(0.60, 0.22, clamp(dist_cam * 0.0022, 0.0, 1.0));
  let painted_albedo = mix(map_lin * 1.18, map_lin * (0.55 + diff_lin * 1.55), detail_k);
  var albedo = mix(biome_lin * 1.10, painted_albedo, 0.88);
  let N = normalize(N0 + vec3f(nor_ts.x * 0.45, 0.0, nor_ts.y * 0.45));
  var rough = clamp(arm.g * 0.95, 0.35, 0.95);
  let ao = mix(0.65, 1.0, arm.r);
  var clearcoat = 0.0;
  // Wet Mediterranean shoreline wave-wash sheen + frothy lapping surf lip!
  let coast_gap = abs(lebanon_coast_sdf(in.wp.xz));
  let above_w = max(in.wp.y - wave_y, 0.0);
  let wet_zone = smoothstep(2.8, 0.0, above_w) * smoothstep(95.0, 4.0, coast_gap);
  if (wet_zone > 0.01) {
    let wash = 0.75 + 0.25 * sin(in.wp.z * 0.18 - u.cam_pos.w * 2.2);
    let wk = clamp(wet_zone * wash, 0.0, 1.0);
    albedo *= mix(1.0, 0.45, wk);
    rough = mix(rough, 0.10, wk);
    clearcoat = wk * 0.88;
    let lap = smoothstep(0.34, 0.0, above_w) * (0.45 + 0.55 * sea_fbm(in.wp.xz * 0.45 + vec2f(u.cam_pos.w * 0.35, -u.cam_pos.w * 0.20)));
    albedo = mix(albedo, vec3f(0.86, 0.90, 0.94), clamp(lap * 0.78, 0.0, 0.82));
    rough = mix(rough, 0.28, lap * 0.55);
  }

  let lit = apply_pbr_lighting(in.wp, N, albedo, rough, 0.0, ao, vec3f(0.0), clearcoat, in.clip.xy);
  return vec4f(lit, 1.0);
}

// ============================================================================
// PASS 2C: ALL 12 PURE BLOOD & BM3D HIGH-POLY MESHES — ANISOTROPIC MULTI-MAT PBR!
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

fn perturb_normal_grad(N: vec3f, uv: vec2f, ddx: vec2f, ddy: vec2f, layer: i32, strength: f32) -> array<vec3f, 2> {
  let nor_ts = textureSampleGrad(pbr_nor, pbr_samp, uv, layer, ddx, ddy).xyz * 2.0 - 1.0;
  let arm = textureSampleGrad(pbr_arm, pbr_samp, uv, layer, ddx, ddy).rgb;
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
  var clearcoat = 0.0;
  var emissive = vec3f(0.0);

  // Compute screen-space derivatives in uniform control flow for full 8x anisotropic mipmapped sampling!
  let uv_dx = dpdx(in.uv);
  let uv_dy = dpdy(in.uv);
  let w_uv = select(
    vec2f(in.wp.x + in.wp.z, in.wp.y) * 0.14,
    in.wp.xz * 0.16,
    abs(N.y) > 0.72
  );
  let w_dx = dpdx(w_uv);
  let w_dy = dpdy(w_uv);
  let r_uv = in.wp.xz * 0.18;
  let r_dx = dpdx(r_uv);
  let r_dy = dpdy(r_uv);

  // ── Per-Part BM3D Multi-Material Overrides ──
  if (submat == 4) {
    return vec4f(vec3f(1.0, 0.96, 0.84) * 5.2, 1.0);
  } else if (submat == 5) {
    return vec4f(vec3f(1.0, 0.07, 0.06) * 4.6, 1.0);
  } else if (submat == 1) {
    // Tinted Mirror Glass (Ferrari/SUV windshields, Soldier tactical visor!)
    albedo = vec3f(0.014, 0.024, 0.045);
    rough = 0.035;
    metal = 0.90;
    clearcoat = 0.95;
  } else if (submat == 2) {
    // Mirror Chrome / Brushed Alloy (Ferrari 5-spoke rims, grilles, exhausts!)
    albedo = mix(vec3f(0.78, 0.80, 0.84), vcol, 0.42);
    rough = 0.10;
    metal = 0.97;
    clearcoat = 0.40;
  } else if (submat == 3) {
    // Matte Vulcanized Rubber Tire / Carbon Fiber / Wrought-Iron Balcony Railings!
    albedo = vcol * 0.55;
    rough = 0.78;
    metal = 0.08;
  } else if (submat == 6) {
    // Painted Trim / Ferrari Red Brake Calipers / Architectural Limestone Cornice
    albedo = vcol;
    rough = 0.24;
    metal = 0.35;
    clearcoat = 0.35;
  } else if (submat == 7) {
    // Photorealistic Lebanese Human Characters (Layer 6=Man, Layer 8=Woman, Layer 9=Tailored Suit!)
    let h_layer = select(select(6, 9, mid == 22), 8, mid == 21);
    let stex = pow(max(textureSampleGrad(pbr_diff, pbr_samp, in.uv, h_layer, uv_dx, uv_dy).rgb, vec3f(0.001)), vec3f(2.2));
    let V_h = normalize(u.cam_pos.xyz - in.wp);
    let L_h = normalize(u.sun_dir.xyz);
    let rim_h = pow(1.0 - max(dot(N, V_h), 0.0), 2.8);
    if (vcol.b > 0.65) {
      // Lifelike Mediterranean Olive Skin with Warm Subsurface Wrap Scattering & Soft Cheek Rim!
      albedo = stex * 1.06;
      rough = 0.45;
      metal = 0.0;
      let ndl_h = dot(N, L_h);
      let sss_band = smoothstep(-0.42, 0.35, ndl_h) * (1.0 - smoothstep(0.15, 0.85, ndl_h));
      let sss_col = vec3f(1.0, 0.44, 0.24) * albedo * sun_color_hdr() * (0.20 * sss_band);
      let rim_col = fog_color_hdr() * albedo * (0.24 * rim_h);
      emissive = sss_col + rim_col;
    } else if (vcol.b < 0.08) {
      // Matte tailored linen shirt / Beirut blazer / bespoke suit cleanly dyed by instance outfit color!
      let outfit = pow(max(in.col, vec3f(0.04)), vec3f(2.0));
      albedo = stex * (vec3f(0.12) + outfit * 1.58);
      rough = 0.78;
      metal = 0.02;
      emissive = fog_color_hdr() * albedo * (0.14 * rim_h);
    } else {
      // Dark tailored trousers / denim
      albedo = stex * vec3f(0.15, 0.17, 0.23);
      rough = 0.84;
      metal = 0.0;
    }
  } else if (submat == 8) {
    // M6 True 3D Interior Room Parallax Mapping behind Beirut Architectural Glass!
    let V_w = normalize(u.cam_pos.xyz - in.wp);
    let T_w = normalize(cross(vec3f(0.0, 1.0, 0.0), N + vec3f(0.0001, 0.0, 0.0001)));
    let B_w = cross(N, T_w);
    let rx_c = dot(in.wp, T_w) * 0.28;
    let ry_c = in.wp.y * 0.30;
    let cell = vec2f(floor(rx_c), floor(ry_c));
    let uv_c = vec2f(fract(rx_c), fract(ry_c));
    let h = fract(sin(dot(cell, vec2f(12.9898, 78.233))) * 43758.5453);
    let v_ts = vec3f(dot(-V_w, T_w), dot(-V_w, B_w), max(abs(dot(-V_w, N)), 0.18));
    let room_d = 0.72;
    let back_uv = clamp(uv_c + (v_ts.xy / v_ts.z) * room_d, vec2f(0.02), vec2f(0.98));
    let is_ceil  = v_ts.y > 0.02 && ((1.0 - uv_c.y) / max(v_ts.y, 0.001)) < room_d;
    let is_floor = v_ts.y < -0.02 && (-uv_c.y / min(v_ts.y, -0.001)) < room_d;
    let night_k = select(0.55, 2.95, i32(u.sun_dir.w + 0.5) == 1);
    let room_tint = mix(vec3f(1.0, 0.74, 0.38), vec3f(0.58, 0.84, 1.0), step(0.80, h));
    var room_col = room_tint * (0.48 + 0.42 * (1.0 - abs(back_uv.x - 0.5) * 1.4));
    let curtain = clamp(smoothstep(0.16, 0.05, back_uv.x) + smoothstep(0.84, 0.95, back_uv.x), 0.0, 1.0);
    room_col *= mix(1.0, 0.50, curtain);
    if (is_ceil) {
      let lamp_glow = smoothstep(0.32, 0.04, length(back_uv - vec2f(0.5, 0.5)));
      room_col = room_tint * (0.75 + 1.45 * lamp_glow);
    } else if (is_floor) {
      room_col = room_tint * 0.24;
    }
    let w_dist = length(u.cam_pos.xyz - in.wp);
    let w_aa = smoothstep(240.0, 40.0, w_dist);
    let mul_k = clamp(smoothstep(0.048, 0.020, min(uv_c.x, 1.0 - uv_c.x)) + smoothstep(0.052, 0.020, min(uv_c.y, 1.0 - uv_c.y)), 0.0, 1.0) * w_aa;
    let g_fres = pow(1.0 - max(dot(N, V_w), 0.0), 3.0);
    albedo = mix(vec3f(0.018, 0.032, 0.058), vec3f(0.06, 0.065, 0.075), mul_k);
    rough = mix(mix(0.26, 0.045, w_aa), 0.38, mul_k);
    metal = mix(0.62, 0.82, mul_k);
    clearcoat = mix(0.35 + 0.55 * w_aa, 0.15, mul_k);
    if (h > 0.34) {
      emissive = room_col * (1.0 - mul_k) * (1.0 - g_fres * 0.62) * (0.60 + in.emis * 0.45) * night_k;
    }
  } else if (submat == 9) {
    // Beirut Raised Limestone Flagstone Sidewalk Paving Grid (Real PBR Layer 1 + Bevel Joints!)
    let sw_uv = in.wp.xz * 0.24;
    let sw_dx = w_dx * 1.5;
    let sw_dy = w_dy * 1.5;
    let stex = pow(max(textureSampleGrad(pbr_diff, pbr_samp, sw_uv, 1, sw_dx, sw_dy).rgb, vec3f(0.001)), vec3f(2.2));
    let sna = perturb_normal_grad(N, sw_uv, sw_dx, sw_dy, 1, 0.62);
    N = sna[0];
    let gx = abs(fract(in.wp.x * 0.85) - 0.5);
    let gz = abs(fract(in.wp.z * 0.85) - 0.5);
    let joint = smoothstep(0.455, 0.49, max(gx, gz));
    let tile_var = 0.90 + 0.16 * fract(sin(dot(floor(in.wp.xz * 0.85), vec2f(12.9898, 78.233))) * 43758.5453);
    albedo = vcol * stex * 2.1 * tile_var * mix(1.0, 0.42, joint);
    rough = clamp(mix(sna[1].g * 0.88, 0.96, joint), 0.42, 0.96);
    ao = mix(0.68, 1.0, sna[1].r) * mix(1.0, 0.48, joint);
  } else if (submat == 10) {
    // M4 Photogrammetry Mediterranean Foliage (Coastal Trees & Lebanese Cedars + Sunlit Subsurface!)
    let leaf_var = 0.86 + 0.28 * fract(sin(dot(floor(in.wp.xz * 3.0), vec2f(12.9898, 78.233))) * 43758.5453);
    albedo = vcol * mix(vec3f(1.0), pow(max(in.col, vec3f(0.1)), vec3f(1.4)), 0.35) * leaf_var;
    rough = 0.56;
    metal = 0.0;
    clearcoat = 0.12;
    ao = clamp(0.55 + 0.45 * (N.y * 0.5 + 0.5), 0.48, 1.0);
    // Warm sunlit leaf subsurface scattering when looking toward Mediterranean sun!
    let V_f = normalize(u.cam_pos.xyz - in.wp);
    let L_f = normalize(u.sun_dir.xyz);
    let sss = pow(max(dot(-V_f, L_f), 0.0), 3.0) * max(L_f.y + 0.15, 0.0);
    emissive = albedo * sun_color_hdr() * (0.28 * sss);
  } else if (submat == 11) {
    // M4 Photogrammetry Bark / Weathered Concrete Barrier / Painted Wooden Bench (Real PBR Grain!)
    let b_uv = w_uv * 1.4;
    let bna = perturb_normal_grad(N, b_uv, w_dx * 1.4, w_dy * 1.4, 1, 0.34);
    N = bna[0];
    albedo = vcol * mix(0.86, 1.12, bna[1].r);
    rough = clamp(0.68 + 0.24 * bna[1].g, 0.55, 0.94);
    metal = 0.03;
    ao = mix(0.72, 1.0, bna[1].r);
  } else if (submat == 12) {
    // M6 Red Mediterranean Terracotta Barrel Roof Tiles (Corrugated Waves + Overlap Courses!)
    let t_x = (in.wp.x + in.wp.z) * 2.2;
    let t_y = in.wp.y * 2.4;
    let wave = sin(t_x * 6.28318);
    let course = fract(t_y);
    let tile_id = floor(t_x) * 13.7 + floor(t_y) * 53.1;
    let tvar = 0.84 + 0.30 * fract(sin(tile_id) * 43758.5453);
    let step_ao = smoothstep(0.0, 0.16, course);
    let T_r = normalize(cross(vec3f(0.0, 1.0, 0.0), N + vec3f(0.001, 0.0, 0.001)));
    N = normalize(N + T_r * (wave * 0.24));
    albedo = vcol * tvar * mix(0.58, 1.05, step_ao) * (0.90 + 0.12 * wave);
    rough = clamp(0.72 - 0.08 * wave, 0.55, 0.88);
    metal = 0.0;
    ao = mix(0.52, 1.0, step_ao) * (0.85 + 0.15 * wave);
  } else if (submat == 13) {
    // M6 Heritage Lebanese Wooden Louvered Shutters & Striped Café Awnings!
    let s_aa = smoothstep(95.0, 22.0, length(u.cam_pos.xyz - in.wp));
    let slat = fract(in.wp.y * 5.8);
    let slat_n = (slat - 0.5) * 0.42 * s_aa;
    let slat_ao = mix(0.88, smoothstep(0.0, 0.22, slat) * smoothstep(1.0, 0.86, slat), s_aa);
    let stripe = mix(0.5, smoothstep(0.45, 0.55, fract((in.wp.x + in.wp.z) * 1.1)), s_aa);
    let is_awning = abs(N.y) > 0.55;
    N = normalize(N + vec3f(0.0, select(slat_n, 0.0, is_awning), 0.0));
    albedo = select(vcol * mix(0.68, 1.06, slat_ao), mix(vcol, vec3f(0.92, 0.88, 0.80), stripe * 0.72), is_awning);
    rough = select(0.58, 0.78, is_awning);
    metal = 0.02;
    clearcoat = select(0.16, 0.0, is_awning);
    ao = select(mix(0.58, 1.0, slat_ao), 0.92, is_awning);
  } else if (submat == 14) {
    // M6 Crisp Illuminated Beirut Boulevard & Shop Fascia Signage!
    let border = smoothstep(0.08, 0.03, min(min(in.uv.x, 1.0 - in.uv.x), min(in.uv.y, 1.0 - in.uv.y)));
    let glyph = smoothstep(0.35, 0.55, fract(in.uv.x * 11.0)) * smoothstep(0.20, 0.35, in.uv.y) * smoothstep(0.80, 0.65, in.uv.y);
    let night_b = select(1.15, 3.90, i32(u.sun_dir.w + 0.5) == 1);
    albedo = mix(vec3f(0.05, 0.06, 0.09), vcol, clamp(border + glyph * 0.85, 0.0, 1.0));
    rough = 0.24;
    metal = 0.45;
    clearcoat = 0.55;
    emissive = vcol * (0.28 + 0.95 * glyph + 0.65 * border) * night_b;
  } else if (mat == 0) {
    // MAT_BEIRUT: Dressed Lebanese Limestone Ashlar + Poly Haven clay_plaster (Layer 3)
    let tex = pow(max(textureSampleGrad(pbr_diff, pbr_samp, w_uv, 3, w_dx, w_dy).rgb, vec3f(0.001)), vec3f(2.2));
    let b_aa = smoothstep(220.0, 40.0, length(u.cam_pos.xyz - in.wp));
    let na = perturb_normal_grad(N, w_uv, w_dx, w_dy, 3, 0.52 * b_aa);
    N = na[0];
    rough = clamp(na[1].g * 0.92, 0.42, 0.92);
    ao = mix(0.64, 1.0, na[1].r);
    // Ashlar dressed sandstone block courses (distance-anti-aliased for zero shimmer!)
    let row = floor(in.wp.y * 0.95);
    let bx = fract((in.wp.x + in.wp.z) * 0.45 + (row % 2.0) * 0.5);
    let by = fract(in.wp.y * 0.95);
    let mortar = smoothstep(0.035, 0.0, min(bx, 1.0 - bx)) + smoothstep(0.05, 0.0, min(by, 1.0 - by));
    let mk = clamp(mortar, 0.0, 1.0) * b_aa;
    let bvar = 0.91 + 0.16 * fract(sin(floor((in.wp.x + in.wp.z) * 0.45 + (row % 2.0) * 0.5) * 19.3 + row * 71.7) * 43758.5);
    albedo = mix(albedo, albedo * tex * 2.3, 0.75) * bvar * mix(1.0, 0.56, mk);
    ao *= mix(1.0, 0.62, mk);

    if (abs(N.y) < 0.45 && (mid == 0 || mid == 10 || mid == 19)) {
      let w_aa = smoothstep(340.0, 55.0, length(u.cam_pos.xyz - in.wp));
      let horiz = select(in.wp.x, in.wp.z, abs(N.x) > abs(N.z));
      let bay_s = select(0.32, 0.27, mid == 19);
      let flr_s = select(0.30, 0.28, mid == 19);
      let wx = fract(horiz * bay_s);
      let wy = fract(in.wp.y * flr_s);
      let slab = smoothstep(0.0, 0.08, wy) * smoothstep(1.0, 0.92, wy);
      ao *= mix(1.0, mix(0.62, 1.0, slab), w_aa);
      let in_win = step(0.24, wx) * step(wx, 0.76) * step(0.24, wy) * step(wy, 0.80);
      let is_shutter = select(0.0, (step(0.13, wx) * step(wx, 0.24) + step(0.76, wx) * step(wx, 0.87)) * step(0.24, wy) * step(wy, 0.80), mid == 19);
      let is_sill = step(0.18, wx) * step(wx, 0.82) * step(0.17, wy) * step(wy, 0.24);
      if (is_sill > 0.5 && w_aa > 0.08) {
        albedo = mix(albedo, vec3f(0.88, 0.84, 0.76), 0.75 * w_aa);
        rough = 0.58;
      } else if (is_shutter > 0.5 && w_aa > 0.08) {
        // Classic Lebanese cedar-olive painted louvered villa shutters!
        albedo = mix(albedo, vec3f(0.14, 0.27, 0.19), 0.88 * w_aa);
        rough = 0.62;
      } else if (in_win > 0.5 && w_aa > 0.04) {
        let mull = step(abs(wx - 0.50), 0.032) + step(abs(wy - 0.52), 0.028);
        if (mull > 0.5 && w_aa > 0.22) {
          albedo = vec3f(0.78, 0.75, 0.68);
          rough = 0.52;
        } else {
          let h = fract(sin(floor(horiz * bay_s) * 12.98 + floor(in.wp.y * flr_s) * 78.23) * 43758.5);
          let tod = i32(u.sun_dir.w + 0.5);
          let night_k = select(select(0.32, 0.06, tod == 3), 1.85, tod == 1);
          if (h > 0.44) {
            emissive = mix(vec3f(1.0, 0.72, 0.36), vec3f(0.65, 0.86, 1.0), step(0.86, h)) * (0.65 + in.emis * 0.45) * night_k * w_aa;
          }
          albedo = mix(albedo, vec3f(0.04, 0.07, 0.12), w_aa);
          rough = mix(rough, 0.07, w_aa);
          metal = mix(metal, 0.22, w_aa);
          clearcoat = mix(clearcoat, 0.82, w_aa);
        }
      }
    }
  } else if (mat == 1) {
    // MAT_CITADEL: Obsidian-Gold Luxury Glass Skyscraper
    let na = perturb_normal_grad(N, w_uv * 0.5, w_dx * 0.5, w_dy * 0.5, 7, 0.14);
    N = na[0];
    albedo = vec3f(0.025, 0.04, 0.075);
    rough = 0.04;
    metal = 0.90;
    clearcoat = 0.85;
    if (abs(N.y) < 0.45 && mid == 0) {
      let fy = fract(in.wp.y * 0.22);
      let fx = fract((in.wp.x + in.wp.z) * 0.24);
      let mullion = step(fx, 0.06) + step(fy, 0.08);
      if (mullion > 0.5) {
        albedo = vec3f(0.75, 0.55, 0.18);
        rough = 0.20;
        metal = 0.96;
        clearcoat = 0.2;
      } else {
        let lit_band = smoothstep(0.32, 0.42, fy) * smoothstep(0.68, 0.58, fy);
        emissive = vec3f(1.0, 0.66, 0.22) * lit_band * (0.45 + in.emis * 0.65);
      }
    }
  } else if (mat == 2) {
    // MAT_ROMAN: Real Poly Haven large_sandstone_blocks (Layer 1)
    let tex = pow(max(textureSampleGrad(pbr_diff, pbr_samp, w_uv * 0.8, 1, w_dx * 0.8, w_dy * 0.8).rgb, vec3f(0.001)), vec3f(2.2));
    let na = perturb_normal_grad(N, w_uv * 0.8, w_dx * 0.8, w_dy * 0.8, 1, 0.85);
    N = na[0];
    rough = clamp(na[1].g, 0.45, 0.95);
    ao = mix(0.55, 1.0, na[1].r);
    albedo = albedo * tex * 2.4;
  } else if (mat == 3) {
    // MAT_CASTLE: Real Poly Haven cliff_side (Layer 4) or castle_brick_07 (Layer 2)
    let layer = select(2, 4, mid == 2 || mid == 7);
    let tex = pow(max(textureSampleGrad(pbr_diff, pbr_samp, w_uv * 0.9, layer, w_dx * 0.9, w_dy * 0.9).rgb, vec3f(0.001)), vec3f(2.2));
    let na = perturb_normal_grad(N, w_uv * 0.9, w_dx * 0.9, w_dy * 0.9, layer, 0.90);
    N = na[0];
    rough = clamp(na[1].g, 0.50, 0.96);
    ao = mix(0.52, 1.0, na[1].r);
    albedo = albedo * tex * 2.3;
  } else if (mat == 4) {
    // M8 MAT_CAR: Dual-Lobe Metallic Micro-Flake Clearcoat Paint (Ferrari Rosso Corsa / Obsidian G-Class!)
    let flake_c = floor(in.wp * 52.0);
    let fl_h = fract(sin(dot(flake_c, vec3f(127.1, 311.7, 74.7))) * 43758.5453);
    let flake_glint = smoothstep(0.84, 0.99, fl_h);
    let V_c = normalize(u.cam_pos.xyz - in.wp);
    let rim_shift = pow(1.0 - max(dot(N, V_c), 0.0), 2.8);
    let rocker_dust = smoothstep(0.85, 0.18, fract(in.wp.y * 0.25)) * 0.08;
    albedo = albedo * (1.0 - rim_shift * 0.22 + flake_glint * 0.24) + vec3f(0.14, 0.12, 0.10) * rocker_dust;
    rough = clamp(0.15 - flake_glint * 0.07 + rocker_dust * 1.4, 0.06, 0.34);
    metal = clamp(0.80 + flake_glint * 0.14 - rocker_dust, 0.55, 0.96);
    clearcoat = 1.0;
  } else if (mat == 5) {
    let e_pow = max(in.emis, 1.5);
    return vec4f(albedo * e_pow * 1.45, 1.0);
  } else if (mat == 6) {
    // MAT_ROAD: Real Poly Haven asphalt_02 (Layer 0) + Wet Puddle Mirror Reflections + Highway Markings!
    let tex = pow(max(textureSampleGrad(pbr_diff, pbr_samp, r_uv, 0, r_dx, r_dy).rgb, vec3f(0.001)), vec3f(2.2));
    let na = perturb_normal_grad(N, r_uv, r_dx, r_dy, 0, 0.55);
    N = na[0];
    let puddle_n = sin(in.wp.x * 0.11 + cos(in.wp.z * 0.09)) * cos(in.wp.z * 0.07 - in.wp.x * 0.05);
    let puddle = smoothstep(0.28, 0.68, puddle_n) * u.lamp_pos.w;
    albedo = tex * mix(0.72, 0.34, puddle);
    rough = mix(clamp(na[1].g * 0.88, 0.34, 0.88), 0.045, puddle);
    clearcoat = puddle * 0.75;
    N = normalize(mix(N, vec3f(0.0, 1.0, 0.0), puddle * 0.88));
    ao = mix(0.70, 1.0, na[1].r);
    // Tire-track darkened wheel paths along both lanes
    let lane_d = min(abs(in.uv.x - 0.27), abs(in.uv.x - 0.73));
    let tire_wear = smoothstep(0.11, 0.02, lane_d) * 0.24;
    albedo *= (1.0 - tire_wear);
    rough = mix(rough, max(rough * 0.78, 0.14), tire_wear);
    // Double-yellow Lebanese highway centerline + white shoulder edge lines + dashed inner lane guides
    let dbl_y = smoothstep(0.013, 0.005, abs(abs(in.uv.x - 0.5) - 0.018));
    let edge = smoothstep(0.026, 0.010, min(in.uv.x, 1.0 - in.uv.x));
    let dash = step(0.48, fract(in.uv.y * 4.0));
    let inner_dash = smoothstep(0.012, 0.005, min(abs(in.uv.x - 0.25), abs(in.uv.x - 0.75))) * dash * 0.55;
    // Zebra pedestrian crosswalk bars near segment ends
    let in_xwalk = smoothstep(0.02, 0.03, in.uv.y) * smoothstep(0.11, 0.10, in.uv.y) * step(0.07, in.uv.x) * step(in.uv.x, 0.93);
    let zebra = in_xwalk * step(0.42, fract(in.uv.x * 11.0));
    let paint_wear = 0.78 + 0.22 * na[1].r;
    albedo = mix(albedo, vec3f(0.90, 0.66, 0.12), dbl_y * 0.86 * paint_wear);
    albedo = mix(albedo, vec3f(0.82, 0.83, 0.85), clamp(edge * 0.72 + inner_dash + zebra * 0.82, 0.0, 0.92) * paint_wear);
  } else {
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

  let lit = apply_pbr_lighting(in.wp, N, albedo, rough, metal, ao, emissive, clearcoat, in.clip.xy);
  return vec4f(lit, 1.0);
}
