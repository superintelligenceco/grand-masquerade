// THE GRAND MASQUERADE — Zero-Dependency Raw Native WebGL2 Hardware GPU Backend
// Used automatically on mobile/desktop browsers without a WebGPU adapter (e.g. Android Mali/Exynos, iOS).
// ZERO Three.js / ZERO libraries — consumes Pure Blood WASM + BM3D high-poly meshes & Poly Haven PBR textures directly!

const GL_COMMON = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;
precision highp sampler2DShadow;

layout(std140) uniform UBlock {
  mat4 u_view_proj;
  vec4 u_cam_right;
  vec4 u_cam_up;
  vec4 u_cam_fwd;
  vec4 u_cam_pos;
  mat4 u_light_vp;
  vec4 u_sun_dir;
  vec4 u_siren_pos;
  vec4 u_muzzle_pos;
  vec4 u_headlight_pos;
  vec4 u_lamp_pos;
  vec4 u_vp_params;
  vec4 u_pad0;
  vec4 u_pad1;
  mat4 u_light_vp_near;
  vec4 u_lights_pos[16];
  vec4 u_lights_col[16];
};

const float PI = 3.14159265;
`;

const GL_PBR_FUNCS = `
uniform sampler2DShadow u_shadow_tex;
uniform sampler2DArray u_pbr_diff;
uniform sampler2DArray u_pbr_nor;
uniform sampler2DArray u_pbr_arm;
uniform sampler2DArray u_sky_tex;
uniform sampler2D u_coast_tex;
uniform sampler2D u_terrain_map;

vec3 aces_tonemap(vec3 x) {
  x *= 0.92;
  vec3 c = clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  return pow(c, vec3(1.0 / 2.2));
}

vec3 sample_hdri_sky_lod(vec3 dir_in, float lod) {
  vec3 d = normalize(dir_in);
  float u_eq = fract(atan(d.z, d.x) / (2.0 * PI) + 0.5);
  float v_eq = clamp(0.5 - asin(clamp(d.y, -1.0, 1.0)) / PI, 0.002, 0.998);
  int preset = int(u_sun_dir.w + 0.5);
  float layer = 0.0;
  float gain = 1.68;
  vec3 tint = vec3(1.08, 0.95, 0.88);
  if (preset == 1) { layer = 2.0; gain = 0.048; tint = vec3(0.32, 0.48, 0.95); }
  else if (preset == 2) { layer = 0.0; gain = 1.48; tint = vec3(1.14, 0.84, 0.96); }
  else if (preset == 3) { layer = 1.0; gain = 1.88; tint = vec3(1.00, 1.02, 1.05); }
  vec3 srgb = textureLod(u_sky_tex, vec3(u_eq, v_eq, layer), lod).rgb;
  vec3 lin = pow(max(srgb, vec3(0.0005)), vec3(2.2));
  float hb = mix(preset == 1 ? 0.25 : 2.35, preset == 1 ? 0.12 : 0.75, clamp(lod / 6.0, 0.0, 1.0));
  vec3 out_sky = lin * gain * tint * (1.0 + pow(max(lin.r, max(lin.g, lin.b)), 2.3) * hb);
  if (preset == 1) {
    out_sky += vec3(0.45, 0.28, 0.18) * (exp(-max(d.y, 0.0) * 11.0) * 0.022);
  }
  return out_sky;
}
vec3 sample_hdri_sky(vec3 dir_in) { return sample_hdri_sky_lod(dir_in, 0.0); }

vec3 sun_color_hdr() {
  int p = int(u_sun_dir.w + 0.5);
  if (p == 1) return vec3(0.28, 0.46, 0.94) * 0.30;
  if (p == 2) return vec3(1.00, 0.68, 0.52) * 3.8;
  if (p == 3) return vec3(1.00, 0.97, 0.90) * 4.4;
  return vec3(1.00, 0.62, 0.30) * 4.2;
}

vec3 fog_color_hdr() {
  int p = int(u_sun_dir.w + 0.5);
  if (p == 1) return vec3(0.014, 0.024, 0.058);
  if (p == 2) return vec3(0.58, 0.36, 0.42);
  if (p == 3) return vec3(0.52, 0.68, 0.86);
  return vec3(0.68, 0.36, 0.24);
}

float lebanon_coast_sdf(vec2 xz) {
  vec2 uv = clamp(vec2((xz.x + 97024.0) / 194048.0, (xz.y + 105408.0) / 210816.0), vec2(0.001), vec2(0.999));
  float raw = texture(u_coast_tex, uv).r;
  float extra_w = min(xz.x + 97024.0, 0.0);
  return (raw - 0.5) * 1200.0 + extra_w;
}

vec2 sample_cascade_gl(vec3 wp, vec3 N, mat4 lvp, float u_off, float bn, float bd, float rad, float ca, float sa) {
  vec3 L = normalize(u_sun_dir.xyz);
  float ndl = max(dot(N, L), 0.0);
  vec3 biased = wp + N * (bn + bn * 1.6 * (1.0 - ndl));
  vec4 lc = lvp * vec4(biased, 1.0);
  vec2 uv = lc.xy * 0.5 + 0.5;
  float depth = lc.z - bd;
  if (uv.x <= 0.015 || uv.x >= 0.985 || uv.y <= 0.015 || uv.y >= 0.985 || depth <= 0.001 || depth >= 0.999) return vec2(1.0, 0.0);
  vec2 buv = vec2(u_off + uv.x * 0.5, uv.y);
  float invs = 1.0 / max(u_vp_params.z, 1024.0);
  vec2 tx = vec2(rad * invs * 0.5, rad * invs);
  vec2 offs[9] = vec2[9](
    vec2(0.0, 0.0), vec2(-0.85, -0.42), vec2(0.86, -0.45), vec2(-0.42, 0.85), vec2(0.45, 0.86),
    vec2(-0.92, 0.35), vec2(0.92, 0.32), vec2(-0.32, -0.92), vec2(0.35, -0.90)
  );
  float sum = 0.0;
  for (int i = 0; i < 9; i++) {
    vec2 p = offs[i];
    vec2 rp = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca);
    sum += texture(u_shadow_tex, vec3(buv + rp * tx, depth));
  }
  float edge = max(abs(uv.x - 0.5), abs(uv.y - 0.5));
  return vec2(sum / 9.0, smoothstep(0.485, 0.41, edge));
}

float sample_shadow_pcf(vec3 wp, vec3 N) {
  float ang = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
  float ca = cos(ang), sa = sin(ang);
  vec2 ns = sample_cascade_gl(wp, N, u_light_vp_near, 0.0, 0.055, 0.0008, 1.5, ca, sa);
  vec2 fs = sample_cascade_gl(wp, N, u_light_vp,      0.5, 0.18,  0.0014, 1.8, ca, sa);
  float fv = mix(1.0, fs.x, fs.y);
  return mix(fv, ns.x, ns.y);
}

float d_ggx(float ndh, float rough) {
  float a = max(rough * rough, 0.0025);
  float a2 = a * a;
  float d = ndh * ndh * (a2 - 1.0) + 1.0;
  return a2 / (PI * d * d + 0.0001);
}

float g_schlick(float ndv, float ndl, float rough) {
  float r = rough + 1.0;
  float k = (r * r) * 0.125;
  return (ndv / (ndv * (1.0 - k) + k)) * (ndl / (ndl * (1.0 - k) + k));
}

vec3 apply_pbr_lighting(vec3 wp, vec3 N_in, vec3 albedo, float rough_in, float metal, float ao, vec3 emissive) {
  vec3 N = normalize(N_in);
  vec3 V = normalize(u_cam_pos.xyz - wp);
  vec3 L = normalize(u_sun_dir.xyz);
  vec3 H = normalize(L + V);
  float ndv = max(dot(N, V), 0.001);
  float ndl = max(dot(N, L), 0.0);
  float ndh = max(dot(N, H), 0.0);
  float vdh = max(dot(V, H), 0.0);
  float rough = clamp(rough_in, 0.04, 0.98);
  float shadow = sample_shadow_pcf(wp, N);

  vec3 f0 = mix(vec3(0.04), albedo, metal);
  vec3 F = f0 + (1.0 - f0) * pow(1.0 - vdh, 5.0);
  float D = d_ggx(ndh, rough);
  float G = g_schlick(ndv, max(ndl, 0.001), rough);
  vec3 spec_direct = (D * G * F) / (4.0 * ndv * max(ndl, 0.001) + 0.001);
  vec3 kd = (vec3(1.0) - F) * (1.0 - metal);

  vec3 sun_c = sun_color_hdr();
  vec3 col = (kd * albedo / PI + spec_direct) * sun_c * ndl * shadow;

  vec3 R = reflect(-V, N);
  vec3 env_diff = sample_hdri_sky_lod(normalize(N + vec3(0.0, 0.35, 0.0)), 5.6) * 0.42;
  vec3 env_ground = mix(vec3(0.07, 0.065, 0.06), fog_color_hdr() * 0.28, 0.45);
  vec3 ibl_diff = mix(env_ground, env_diff, smoothstep(-0.35, 0.65, N.y)) * kd * albedo;
  float spec_lod = clamp(rough * rough * 5.8, 0.0, 6.0);
  vec3 env_spec_sky = sample_hdri_sky_lod(vec3(R.x, max(R.y, -0.08), R.z), spec_lod);
  vec3 ground_refl = mix(vec3(0.05, 0.052, 0.062), fog_color_hdr() * 0.48, smoothstep(-0.45, 0.02, R.y));
  vec3 env_spec = mix(ground_refl, env_spec_sky, smoothstep(-0.14, 0.08, R.y));
  vec3 fresnel_ibl = f0 + (max(vec3(1.0 - rough), f0) - f0) * pow(1.0 - ndv, 5.0);
  col += ibl_diff * ao + env_spec * fresnel_ibl * 1.05 * clamp(ao * 0.65 + 0.35, 0.25, 1.0);
  if (metal > 0.72 && rough < 0.22) {
    vec3 cc_sky = sample_hdri_sky_lod(vec3(R.x, max(R.y, -0.05), R.z), 0.25);
    vec3 cc_env = mix(ground_refl * 0.9, cc_sky, smoothstep(-0.12, 0.05, R.y));
    float cc_fres = 0.045 + 0.955 * pow(1.0 - ndv, 5.0);
    col += cc_env * cc_fres * 0.95;
  }

  // M7: 16 Real-Time Local Point/Spot Lights (1:1 WebGPU Parity!)
  bool is_night = int(u_sun_dir.w + 0.5) == 1;
  float gloss_exp = mix(10.0, 64.0, (1.0 - rough) * (1.0 - rough));
  float spec_sc = 0.14 + 0.72 * (1.0 - rough);
  for (int li = 0; li < 16; li++) {
    vec4 lp = u_lights_pos[li];
    vec4 lc = u_lights_col[li];
    float rad = lp.w;
    if (rad > 0.5) {
      vec3 dv = lp.xyz - wp;
      float d2 = dot(dv, dv);
      float r2 = rad * rad;
      if (d2 < r2) {
        float win = max(1.0 - d2 / r2, 0.0);
        float att = (win * win) / (1.0 + d2 * 0.016);
        vec3 ldir = dv * inversesqrt(max(d2, 0.001));
        float ndl_l = max(dot(N, ldir), 0.06);
        float spec_l = pow(max(dot(N, normalize(ldir + V)), 0.0), gloss_exp) * spec_sc * lc.w;
        col += lc.rgb * (kd * albedo * ndl_l + vec3(spec_l)) * att;
      }
    }
  }
  // Sharp Directional Dual Xenon Headlight Spot Cone
  vec3 hd = wp - u_headlight_pos.xyz;
  float hdist2 = dot(hd, hd);
  if (hdist2 < 5200.0 && hdist2 > 0.25) {
    vec3 hdir = hd * inversesqrt(hdist2);
    float hyaw = u_headlight_pos.w;
    vec3 cfwd = normalize(vec3(sin(hyaw), -0.09, cos(hyaw)));
    float cone = smoothstep(0.72, 0.96, dot(hdir, cfwd));
    float hatt = cone / (1.0 + hdist2 * 0.0032);
    float hl_boost = is_night ? 6.2 : 1.3;
    float hl_spec = pow(max(dot(N, normalize(-hdir + V)), 0.0), gloss_exp) * spec_sc;
    col += vec3(0.96, 0.97, 1.0) * (kd * albedo * max(dot(N, -hdir), 0.18) + vec3(hl_spec * 1.4)) * hatt * hl_boost;
  }

  col += emissive;
  float dist = length(u_cam_pos.xyz - wp);
  float fog_d = is_night ? 0.000095 : 0.000042;
  float hmist = exp(-max(wp.y, 0.0) * 0.0012) * 0.42 + 0.58;
  float fog = 1.0 - exp(-pow(dist * fog_d * hmist, 1.28));
  float mie = pow(max(dot(-V, L), 0.0), 6.0);
  vec3 hsky = sample_hdri_sky_lod(normalize(vec3(-V.x, max(-V.y, 0.04), -V.z)), 4.2);
  vec3 fog_c = mix(mix(fog_color_hdr(), hsky * (is_night ? 0.38 : 0.72), 0.45), sun_c * (is_night ? 0.16 : 0.34), mie * 0.52);
  col = mix(col, fog_c, clamp(fog, 0.0, 0.90));

  // Analytical Volumetric Headlight Cone & Corniche Streetlamp Mist Halos!
  float vol_k = is_night ? 1.0 : 0.14;
  vec3 rd_v = -V;
  float hyaw_v = u_headlight_pos.w;
  vec3 h_mid = u_headlight_pos.xyz + vec3(sin(hyaw_v) * 12.0, -0.5, cos(hyaw_v) * 12.0);
  float th = clamp(dot(h_mid - u_cam_pos.xyz, rd_v), 0.0, min(dist, 95.0));
  float d_beam = length(u_cam_pos.xyz + rd_v * th - h_mid);
  col += vec3(0.86, 0.93, 1.0) * (exp(-d_beam * 0.13) * smoothstep(2.0, 12.0, dist) * 0.22 * vol_k);
  for (int si = 5; si < 9; si++) {
    vec3 sp = u_lights_pos[si].xyz;
    float ts = clamp(dot(sp - u_cam_pos.xyz, rd_v), 0.0, min(dist, 140.0));
    vec3 cs_p = u_cam_pos.xyz + rd_v * ts;
    float ds2 = dot(cs_p - sp, cs_p - sp);
    col += u_lights_col[si].rgb * ((1.0 / (1.0 + ds2 * 0.24)) * smoothstep(1.5, 8.0, dist) * 0.048 * vol_k);
  }
  return col;
}
`;

const GL_INST_XFORM = `
void xform_inst(vec3 lpos, vec3 lnor, vec2 lmeta, vec4 pos_rot, vec4 scl_mm, vec4 col_em, out vec3 wp, out vec3 wn) {
  int mid = int(floor(scl_mm.w / 16.0 + 0.001));
  int limb = int(floor(lmeta.x / 16.0 + 0.001));
  vec3 lp = lpos;
  vec3 ln = lnor;
  if ((mid == 3 || mid == 9) && col_em.w > 0.01) {
    float pitch = (floor(col_em.w) / 200.0) - 0.25;
    float roll  = (fract(col_em.w) - 0.5) * 2.0;
    float cp = cos(pitch), spa = sin(pitch);
    lp = vec3(lp.x, lp.y * cp - lp.z * spa, lp.y * spa + lp.z * cp);
    ln = vec3(ln.x, ln.y * cp - ln.z * spa, ln.y * spa + ln.z * cp);
    float cr = cos(roll), sra = sin(roll);
    lp = vec3(lp.x * cr - lp.y * sra, lp.x * sra + lp.y * cr, lp.z);
    ln = vec3(ln.x * cr - ln.y * sra, ln.x * sra + ln.y * cr, ln.z);
  }
  if (mid == 4) {
    float cs = cos(col_em.w), sn = sin(col_em.w);
    lp = vec3(lp.x, lp.y * cs - lp.z * sn, lp.y * sn + lp.z * cs);
    ln = vec3(ln.x, ln.y * cs - ln.z * sn, ln.y * sn + ln.z * cs);
  } else if (mid == 5 || limb == 5) {
    float t = u_cam_pos.w;
    float ph = pos_rot.x * 0.17 + pos_rot.z * 0.13 + lp.y * 2.4;
    float k = max(0.0, lp.y + 0.42);
    float amp = (limb == 5) ? 0.022 : 0.045;
    lp.x += (sin(t * 1.9 + ph) + 0.35 * sin(t * 3.7 + ph * 1.8)) * amp * k;
    lp.z += (cos(t * 1.5 + ph) + 0.25 * cos(t * 3.1 + ph * 1.5)) * (amp * 0.72) * k;
  } else if (mid == 8 || mid == 21 || mid == 22) {
    float p_anim = max(col_em.w, 0.0);
    float sw = (fract(p_anim) - 0.5) * 1.53846;
    float si = floor(p_anim);
    float aim_k = (si - floor(si / 16.0) * 16.0) / 15.0;
    float si2 = floor(si / 16.0);
    float stag_k = (si2 - floor(si2 / 16.0) * 16.0) / 15.0;
    float spd_k = clamp(floor(si2 / 16.0) / 7.0, 0.0, 1.0);
    float breath = sin(u_cam_pos.w * 2.4 + pos_rot.x * 0.7 + pos_rot.z * 0.5) * 0.011;
    if (limb == 1 || limb == 2) {
      float hip_a = ((limb == 1) ? sw : -sw) - stag_k * 0.16;
      float knee_w = clamp((-0.21 - lp.y) * 6.5, 0.0, 1.0);
      if (knee_w > 0.001) {
        float ka = (max(0.0, hip_a) * 0.90 + abs(hip_a) * 0.28 + aim_k * 0.14) * knee_w;
        float ck = cos(ka), sk = sin(ka);
        float ky = lp.y + 0.21, kz = lp.z;
        lp = vec3(lp.x, -0.21 + ky * ck - kz * sk, ky * sk + kz * ck);
        ln = vec3(ln.x, ln.y * ck - ln.z * sk, ln.y * sk + ln.z * ck);
      }
      float ha = hip_a * clamp((0.02 - lp.y) * 5.0, 0.0, 1.0);
      float ch = cos(ha), sh = sin(ha);
      float hy = lp.y - 0.02, hz = lp.z;
      lp = vec3(lp.x, 0.02 + hy * ch - hz * sh, hy * sh + hz * ch);
      ln = vec3(ln.x, ln.y * ch - ln.z * sh, ln.y * sh + ln.z * ch);
    } else if (limb == 3 || limb == 4) {
      float walk_arm = (limb == 3) ? (-sw * 0.72) : (sw * 0.72);
      float elb_w = clamp((0.08 - lp.y) * 6.5, 0.0, 1.0);
      if (elb_w > 0.001) {
        float ea = (-0.28 - spd_k * 0.34 - aim_k * 0.62) * elb_w;
        float ce = cos(ea), se = sin(ea);
        float ey = lp.y - 0.08, ez = lp.z;
        lp = vec3(lp.x, 0.08 + ey * ce - ez * se, ey * se + ez * ce);
        ln = vec3(ln.x, ln.y * ce - ln.z * se, ln.y * se + ln.z * ce);
      }
      float sa_a = mix(walk_arm, -1.08 + stag_k * 0.34, aim_k) * clamp((0.27 - lp.y) * 5.0, 0.0, 1.0);
      float cs = cos(sa_a), sn = sin(sa_a);
      float sy_p = lp.y - 0.27, sz_p = lp.z;
      lp = vec3(lp.x, 0.27 + sy_p * cs - sz_p * sn, sy_p * sn + sz_p * cs);
      ln = vec3(ln.x, ln.y * cs - ln.z * sn, ln.y * sn + ln.z * cs);
    }
    float spine_w = clamp((lp.y - 0.02) * 3.2, 0.0, 1.0);
    if (spine_w > 0.001) {
      float sp_pitch = (spd_k * 0.18 + aim_k * 0.06 - stag_k * 0.38) * spine_w;
      float cp = cos(sp_pitch), sp_s = sin(sp_pitch);
      float py_l = lp.y - 0.02, pz_l = lp.z;
      lp = vec3(lp.x, 0.02 + py_l * cp - pz_l * sp_s + breath * spine_w, py_l * sp_s + pz_l * cp + breath * 0.55 * spine_w);
      ln = vec3(ln.x, ln.y * cp - ln.z * sp_s, ln.y * sp_s + ln.z * cp);
      float sp_yaw = (aim_k * 0.24 - stag_k * 0.34) * spine_w;
      float cy_s = cos(sp_yaw), sy_s = sin(sp_yaw);
      lp = vec3(lp.x * cy_s + lp.z * sy_s, lp.y, -lp.x * sy_s + lp.z * cy_s);
      ln = vec3(ln.x * cy_s + ln.z * sy_s, ln.y, -ln.x * sy_s + ln.z * cy_s);
    }
  }
  vec3 sc = lp * scl_mm.xyz;
  float ca = cos(pos_rot.w), sa = sin(pos_rot.w);
  wp = vec3(sc.x * ca + sc.z * sa + pos_rot.x, sc.y + pos_rot.y, -sc.x * sa + sc.z * ca + pos_rot.z);
  wn = normalize(vec3(ln.x * ca + ln.z * sa, ln.y, -ln.x * sa + ln.z * ca));
}
`;

const SHADERS = {
  shTerrVS: `${GL_COMMON}
layout(location=0) in vec3 a_pos;
void main() {
  vec4 c = u_light_vp * vec4(a_pos, 1.0);
  c.z = c.z * 2.0 - c.w;
  gl_Position = c;
}`,
  shInstVS: `${GL_COMMON}
layout(location=0) in vec3 a_lpos;
layout(location=1) in vec3 a_lnor;
layout(location=6) in vec2 a_lmeta;
layout(location=3) in vec4 a_pos_rot;
layout(location=4) in vec4 a_scl_mm;
layout(location=5) in vec4 a_col_em;
${GL_INST_XFORM}
void main() {
  vec3 wp, wn;
  xform_inst(a_lpos, a_lnor, a_lmeta, a_pos_rot, a_scl_mm, a_col_em, wp, wn);
  vec4 c = u_light_vp * vec4(wp, 1.0);
  c.z = c.z * 2.0 - c.w;
  gl_Position = c;
}`,
  shTerrNearVS: `${GL_COMMON}
layout(location=0) in vec3 a_pos;
void main() {
  vec4 c = u_light_vp_near * vec4(a_pos, 1.0);
  c.z = c.z * 2.0 - c.w;
  gl_Position = c;
}`,
  shInstNearVS: `${GL_COMMON}
layout(location=0) in vec3 a_lpos;
layout(location=1) in vec3 a_lnor;
layout(location=6) in vec2 a_lmeta;
layout(location=3) in vec4 a_pos_rot;
layout(location=4) in vec4 a_scl_mm;
layout(location=5) in vec4 a_col_em;
${GL_INST_XFORM}
void main() {
  vec3 wp, wn;
  xform_inst(a_lpos, a_lnor, a_lmeta, a_pos_rot, a_scl_mm, a_col_em, wp, wn);
  vec4 c = u_light_vp_near * vec4(wp, 1.0);
  c.z = c.z * 2.0 - c.w;
  gl_Position = c;
}`,
  shFS: `#version 300 es
precision mediump float;
void main() {}`,

  skyVS: `${GL_COMMON}
out vec2 v_ndc;
void main() {
  vec2 p[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
  v_ndc = p[gl_VertexID];
  gl_Position = vec4(v_ndc, 0.9999, 1.0);
}`,
  skyFS: `${GL_COMMON}
${GL_PBR_FUNCS}
in vec2 v_ndc;
out vec4 o_col;

float sea_hash(vec2 p) {
  vec2 q = fract(p * vec2(123.34, 456.21));
  return fract(dot(q, q + 45.32));
}
float sea_noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(sea_hash(i), sea_hash(i + vec2(1.0, 0.0)), u.x),
             mix(sea_hash(i + vec2(0.0, 1.0)), sea_hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float sea_fbm(vec2 p) {
  float v = 0.0, a = 0.52;
  for (int i = 0; i < 3; i++) {
    v += a * sea_noise(p);
    p = vec2(p.x * 1.92 - p.y * 0.68, p.x * 0.68 + p.y * 1.92) + vec2(17.1, 31.7);
    a *= 0.5;
  }
  return v;
}
vec4 gerstner_field(vec2 xz, float tm, float atten) {
  float h = 0.0, gx = 0.0, gz = 0.0, crest = 0.0;
  vec2 dirs[6] = vec2[6](vec2(0.92,0.39), vec2(0.74,-0.67), vec2(0.48,0.88), vec2(-0.35,0.94), vec2(0.86,-0.51), vec2(-0.78,-0.62));
  float ks[6]   = float[6](0.15, 0.26, 0.52, 0.96, 1.85, 3.60);
  float amps[6] = float[6](0.34, 0.22, 0.11, 0.055, 0.024, 0.011);
  float spds[6] = float[6](1.35, 1.72, 2.38, 3.15, 4.10, 5.20);
  for (int i = 0; i < 6; i++) {
    vec2 d = dirs[i];
    float k = ks[i];
    float a = amps[i] * (i >= 2 ? atten : 1.0);
    float ph = dot(xz, d) * k - tm * spds[i];
    float s01 = 0.5 + 0.5 * sin(ph);
    float sharp = pow(s01, 1.45);
    h += a * (sharp * 2.0 - 1.0);
    float deriv = a * k * 1.45 * pow(max(s01, 0.001), 0.45) * cos(ph);
    gx += d.x * deriv;
    gz += d.y * deriv;
    if (i < 4) crest += max(sharp - 0.58, 0.0) * (1.15 - float(i) * 0.18);
  }
  return vec4(gx, h, gz, clamp(crest, 0.0, 1.0));
}

void main() {
  vec3 rd = normalize(u_cam_fwd.xyz + u_cam_right.xyz * (v_ndc.x * u_cam_right.w) + u_cam_up.xyz * (v_ndc.y * u_cam_up.w));
  vec3 L = normalize(u_sun_dir.xyz);
  vec3 col = sample_hdri_sky(rd);
  float sun_dot = max(dot(rd, L), 0.0);
  vec3 sun_c = sun_color_hdr();
  if (int(u_sun_dir.w + 0.5) == 1) {
    col += vec3(0.75, 0.86, 1.0) * (pow(sun_dot, 22.0) * 0.24 + smoothstep(0.9988, 0.9995, sun_dot) * 3.4);
    if (rd.y > 0.03) {
      vec2 suv = floor(vec2(atan(rd.z, rd.x) * 145.0, asin(clamp(rd.y, 0.0, 1.0)) * 220.0));
      float sh = fract(sin(dot(suv, vec2(127.1, 311.7))) * 43758.5453);
      if (sh > 0.992) {
        float tw = 0.65 + 0.35 * sin(u_cam_pos.w * 2.4 + sh * 628.0);
        col += mix(vec3(0.82, 0.90, 1.0), vec3(1.0, 0.92, 0.78), fract(sh * 91.3)) * (smoothstep(0.992, 0.9995, sh) * smoothstep(0.03, 0.28, rd.y) * tw * 1.65);
      }
    }
  } else {
    col += sun_c * (pow(sun_dot, 18.0) * 0.25 + smoothstep(0.9985, 0.9996, sun_dot) * 4.5);
  }

  if (rd.y < -0.0004 && u_cam_pos.y > 0.05) {
    float t = -u_cam_pos.y / rd.y;
    if (t > 0.0 && t < 65000.0) {
      float tm = u_cam_pos.w;
      vec3 wp = u_cam_pos.xyz + rd * t;
      float da = 1.0 / (1.0 + t * 0.0020);
      if (t < 680.0) {
        float denom = min(rd.y, -0.035);
        for (int it = 0; it < 3; it++) {
          float wh = gerstner_field(wp.xz, tm, da).y;
          t = max(t - (wp.y - wh) / denom, 0.5);
          wp = u_cam_pos.xyz + rd * t;
        }
      }
      vec4 gf = gerstner_field(wp.xz, tm, da);
      float wave_h = gf.y, crest = gf.w;
      float cap1 = sea_noise(wp.xz * 1.15 + vec2(tm * 0.95, -tm * 0.65)) - 0.5;
      float cap2 = sea_noise(wp.xz * 2.45 - vec2(tm * 1.35,  tm * 1.10)) - 0.5;
      float cap_k = 0.055 * da;
      vec3 wn = normalize(vec3(-gf.x * (0.45 + 0.55 * da) + cap1 * cap_k, 1.0, -gf.z * (0.45 + 0.55 * da) + cap2 * cap_k));
      vec3 V = -rd;
      float NdotV = max(dot(wn, V), 0.001);
      vec3 R = reflect(rd, wn);
      vec3 refl = sample_hdri_sky_lod(vec3(R.x, max(R.y, 0.015), R.z), clamp(t * 0.0008 + (1.0 - da) * 1.4, 0.0, 2.8));
      float fresnel = 0.02 + 0.98 * pow(1.0 - NdotV, 5.0);
      float shore_d = max(-lebanon_coast_sdf(wp.xz), 0.0);
      float r1_d = length(wp.xz - vec2(-39627.0, 1137.0)) - 19.0;
      float r2_d = length(wp.xz - vec2(-39643.0, 1165.0)) - 14.0;
      float s_d  = length(wp.xz - vec2(-48240.0, 36929.1)) - 26.0;
      float rock_d = min(r1_d, min(r2_d, s_d));
      float eff_shore = max(min(shore_d, rock_d), 0.0);
      float wdepth = clamp(eff_shore * 0.16 + 0.35 + wave_h * 0.35, 0.15, 16.0);
      bool is_night = int(u_sun_dir.w + 0.5) == 1;
      vec3 trans = exp(-wdepth * vec3(0.42, 0.135, 0.060));
      float sh = sample_shadow_pcf(wp, wn);
      float sun_i = (0.35 + 0.65 * sh) * (is_night ? 0.18 : 1.0);
      vec2 cuv1 = wp.xz * 0.42 + wn.xz * 1.8 + vec2(tm * 0.28, -tm * 0.21);
      vec2 cuv2 = wp.xz * 0.68 - wn.xz * 1.4 + vec2(-tm * 0.34, tm * 0.25);
      float cpat = pow(clamp(1.0 - abs(sea_noise(cuv1) - sea_noise(cuv2)) * 3.8, 0.0, 1.0), 3.0);
      vec3 sand_bed = vec3(0.42, 0.35, 0.24) * (0.65 + 1.35 * cpat * exp(-wdepth * 0.35)) * sun_i;
      vec3 deep_s = (is_night ? vec3(0.003, 0.011, 0.028) : vec3(0.010, 0.052, 0.105)) * (0.45 + 0.55 * sh);
      vec3 shal_s = (is_night ? vec3(0.006, 0.036, 0.052) : vec3(0.025, 0.22, 0.26)) * (0.45 + 0.55 * sh);
      vec3 wbody = mix(mix(deep_s, shal_s, exp(-wdepth * 0.22)), sand_bed, trans * 0.85);
      float sss_k = pow(max(dot(V, normalize(-L + wn * 0.45)), 0.0), 4.0) * smoothstep(-0.08, 0.48, wave_h) * (0.30 + 0.70 * sh) * (is_night ? 0.12 : 1.0);
      wbody += vec3(0.05, 0.46, 0.42) * sun_c * (sss_k * 0.82);
      float cprox = exp(-shore_d * 0.012) * smoothstep(-260.0, -80.0, wp.z) * smoothstep(260.0, 80.0, wp.z);
      float lshim = pow(clamp(0.5 + 0.5 * sin(wp.z * 0.25 + wn.z * 9.0), 0.0, 1.0), 6.0);
      refl += mix(vec3(1.0, 0.62, 0.22), vec3(0.95, 0.22, 0.32), smoothstep(-30.0, -75.0, wp.z)) * (0.14 + 0.55 * lshim) * (is_night ? 2.20 : 0.45) * cprox;
      vec3 H = normalize(L + V);
      float NdotH = max(dot(wn, H), 0.0), NdotL = max(dot(wn, L), 0.0);
      float d1 = 0.000676 / max(3.14159 * pow(NdotH * NdotH * (0.000676 - 1.0) + 1.0, 2.0), 0.0001);
      float d2 = 0.021025 / max(3.14159 * pow(NdotH * NdotH * (0.021025 - 1.0) + 1.0, 2.0), 0.0001);
      float spec = (d1 * 0.095 + d2 * 0.16) * (0.25 + 0.75 * NdotL) * sh;
      float flace = sea_fbm(wp.xz * 0.38 + vec2(tm * 0.35, -tm * 0.22));
      float ffine = sea_noise(wp.xz * 1.65 - vec2(tm * 0.55, tm * 0.42));
      float ftex = smoothstep(0.32, 0.76, flace * 0.72 + ffine * 0.38);
      float sp1 = 0.5 + 0.5 * sin(eff_shore * 0.58 - tm * 2.5 + flace * 3.2);
      float sp2 = 0.5 + 0.5 * sin(eff_shore * 1.15 - tm * 3.4 - ffine * 2.4);
      float swash = smoothstep(13.5, 0.4, eff_shore) * mix(0.35, 1.0, sp1 * 0.65 + sp2 * 0.35);
      float rwash = smoothstep(15.0, 0.0, rock_d) * (0.45 + 0.55 * sp1);
      float wcap = smoothstep(0.50, 0.92, crest + flace * 0.22) * 0.68 * da;
      float foam = clamp((swash * 0.92 + rwash * 0.85) * (0.42 + 0.68 * ftex) + wcap * ftex, 0.0, 0.94);
      vec3 sea = mix(wbody, refl * 1.08, clamp(fresnel, 0.03, 0.95)) + sun_c * spec;
      vec3 fcol = mix(vec3(0.84, 0.89, 0.94), vec3(1.0, 0.92, 0.82), clamp(1.0 - L.y * 2.2, 0.0, 0.65)) * (0.42 + 0.58 * sh) * (is_night ? 0.26 : 1.0);
      sea = mix(sea, fcol, foam);
      float sea_fog = 1.0 - exp(-pow(t * 0.00048, 1.28));
      vec3 hfog = mix(mix(fog_color_hdr(), sample_hdri_sky_lod(vec3(rd.x, 0.03, rd.z), 3.0), 0.55), sun_c * 0.35, pow(sun_dot, 6.0) * 0.45);
      col = mix(sea, hfog, clamp(sea_fog, 0.0, 0.92));
    }
  }
  o_col = vec4(aces_tonemap(col), 1.0);
}`,

  terrVS: `${GL_COMMON}
layout(location=0) in vec3 a_pos;
layout(location=1) in vec3 a_nor;
layout(location=2) in vec3 a_col;
out vec3 v_wp;
out vec3 v_nor;
out vec3 v_col;
void main() {
  v_wp = a_pos; v_nor = a_nor; v_col = a_col;
  vec4 c = u_view_proj * vec4(a_pos, 1.0);
  c.z = c.z * 2.0 - c.w;
  gl_Position = c;
}`,
  terrFS: `${GL_COMMON}
${GL_PBR_FUNCS}
in vec3 v_wp;
in vec3 v_nor;
in vec3 v_col;
out vec4 o_col;
void main() {
  vec3 N0 = normalize(v_nor);
  float dist_cam = length(v_wp - u_cam_pos.xyz);
  if (v_col.r < -0.5) {
    vec2 r_uv = v_wp.xz * 0.18;
    float rfade = smoothstep(320.0, 40.0, dist_cam);
    if (v_col.r < -1.5) {
      vec3 ctex = pow(max(texture(u_pbr_diff, vec3(r_uv * 0.7, 1.0)).rgb, vec3(0.001)), vec3(2.2));
      vec3 carm = texture(u_pbr_arm, vec3(r_uv * 0.7, 1.0)).rgb;
      float clip = smoothstep(0.75, 0.98, v_col.g);
      vec3 calb = mix(vec3(0.32, 0.30, 0.27), vec3(0.46, 0.44, 0.40), clip) * mix(vec3(1.0), ctex * 2.1, 0.65 * rfade);
      vec3 clit = apply_pbr_lighting(v_wp, N0, calb, clamp(carm.g * 0.92, 0.55, 0.95), 0.0, mix(0.65, 1.0, carm.r), vec3(0.0));
      o_col = vec4(aces_tonemap(clit), 1.0);
      return;
    }
    vec3 atex = pow(max(texture(u_pbr_diff, vec3(r_uv, 0.0)).rgb, vec3(0.001)), vec3(2.2));
    vec3 anor = texture(u_pbr_nor, vec3(r_uv, 0.0)).xyz * 2.0 - 1.0;
    vec3 aarm = texture(u_pbr_arm, vec3(r_uv, 0.0)).rgb;
    float uac = abs(v_col.g);
    float tw = smoothstep(0.18, 0.52, uac) * smoothstep(0.84, 0.52, uac);
    vec3 ralb = vec3(0.055, 0.058, 0.066) * mix(vec3(1.0), atex * 2.3, 0.72 * rfade) * (1.0 - 0.16 * tw);
    float dash = smoothstep(0.44, 0.50, fract(v_col.b * 0.11));
    float cline = smoothstep(0.048, 0.024, uac) * (1.0 - dash) * rfade;
    float eline = smoothstep(0.83, 0.87, uac) * smoothstep(0.95, 0.91, uac) * rfade;
    ralb = mix(ralb, vec3(0.82, 0.62, 0.10), cline * 0.85);
    ralb = mix(ralb, vec3(0.76, 0.78, 0.80), eline * 0.78);
    vec3 rN = normalize(N0 + vec3(anor.x * 0.28 * rfade, 0.0, anor.y * 0.28 * rfade));
    float rrough = clamp(mix(aarm.g * 0.88, 0.42, tw * 0.35), 0.28, 0.92);
    vec3 rlit = apply_pbr_lighting(v_wp, rN, ralb, rrough, 0.0, mix(0.72, 1.0, aarm.r), vec3(0.0));
    o_col = vec4(aces_tonemap(rlit), 1.0);
    return;
  }
  vec2 uv = v_wp.xz * 0.085;
  float layer = (1.0 - clamp(N0.y, 0.0, 1.0)) > 0.22 ? 4.0 : 5.0;
  vec3 diff_lin = pow(max(texture(u_pbr_diff, vec3(uv, layer)).rgb, vec3(0.001)), vec3(2.2));
  vec3 nor_ts = texture(u_pbr_nor, vec3(uv, layer)).xyz * 2.0 - 1.0;
  vec3 arm = texture(u_pbr_arm, vec3(uv, layer)).rgb;
  float tm = u_cam_pos.w;
  float da = 1.0 / (1.0 + length(v_wp - u_cam_pos.xyz) * 0.0020);
  float w1 = sin(dot(v_wp.xz, vec2(0.92, 0.39)) * 0.15 + tm * 1.35) * 0.34;
  float w2 = sin(dot(v_wp.xz, vec2(0.74, -0.67)) * 0.26 + tm * 1.72) * 0.22;
  float wave_y = (w1 + w2) * (0.30 + 0.70 * da);
  if (v_wp.y < wave_y - 0.03) discard;
  vec3 biome_lin = pow(max(v_col, vec3(0.001)), vec3(2.2));
  vec2 map_uv = clamp((v_wp.xz - vec2(-97024.0, -105408.0)) / vec2(194048.0, 210816.0), vec2(0.0005), vec2(0.9995));
  vec3 map_srgb = texture(u_terrain_map, map_uv).rgb;
  vec3 map_lin = pow(max(map_srgb, vec3(0.002)), vec3(2.2));
  float detail_k = mix(0.60, 0.22, clamp(dist_cam * 0.0022, 0.0, 1.0));
  vec3 painted_albedo = mix(map_lin * 1.18, map_lin * (0.55 + diff_lin * 1.55), detail_k);
  vec3 albedo = mix(biome_lin * 1.10, painted_albedo, 0.88);
  vec3 N = normalize(N0 + vec3(nor_ts.x * 0.42, 0.0, nor_ts.y * 0.42));
  float rough = clamp(arm.g * 0.95, 0.35, 0.95);
  float cgap = abs(lebanon_coast_sdf(v_wp.xz));
  float above_w = max(v_wp.y - wave_y, 0.0);
  float wzone = smoothstep(2.8, 0.0, above_w) * smoothstep(95.0, 4.0, cgap);
  if (wzone > 0.01) {
    float wk = clamp(wzone * (0.75 + 0.25 * sin(v_wp.z * 0.18 - tm * 2.2)), 0.0, 1.0);
    albedo *= mix(1.0, 0.45, wk);
    rough = mix(rough, 0.10, wk);
    float lap = smoothstep(0.34, 0.0, above_w) * (0.55 + 0.45 * sin(v_wp.z * 0.72 - tm * 2.4 + v_wp.x * 0.35));
    albedo = mix(albedo, vec3(0.86, 0.90, 0.94), clamp(lap * 0.75, 0.0, 0.80));
    rough = mix(rough, 0.28, lap * 0.55);
  }
  vec3 lit = apply_pbr_lighting(v_wp, N, albedo, rough, 0.0, mix(0.65, 1.0, arm.r), vec3(0.0));
  o_col = vec4(aces_tonemap(lit), 1.0);
}`,

  instVS: `${GL_COMMON}
layout(location=0) in vec3 a_lpos;
layout(location=1) in vec3 a_lnor;
layout(location=2) in vec2 a_luv;
layout(location=6) in vec2 a_lmeta;
layout(location=3) in vec4 a_pos_rot;
layout(location=4) in vec4 a_scl_mm;
layout(location=5) in vec4 a_col_em;
out vec3 v_wp;
out vec3 v_nor;
out vec2 v_uv;
out vec3 v_col;
out float v_mat;
out float v_emis;
out float v_mid;
out vec2 v_meta;
${GL_INST_XFORM}
void main() {
  vec3 wp, wn;
  xform_inst(a_lpos, a_lnor, a_lmeta, a_pos_rot, a_scl_mm, a_col_em, wp, wn);
  float mid = floor(a_scl_mm.w / 16.0 + 0.001);
  v_wp = wp; v_nor = wn; v_uv = a_luv; v_col = a_col_em.rgb;
  v_mat = a_scl_mm.w - mid * 16.0; v_emis = a_col_em.w; v_mid = mid; v_meta = a_lmeta;
  vec4 c = u_view_proj * vec4(wp, 1.0);
  c.z = c.z * 2.0 - c.w;
  gl_Position = c;
}`,
  instFS: `${GL_COMMON}
${GL_PBR_FUNCS}
in vec3 v_wp;
in vec3 v_nor;
in vec2 v_uv;
in vec3 v_col;
in float v_mat;
in float v_emis;
in float v_mid;
in vec2 v_meta;
out vec4 o_col;

void perturb_n(inout vec3 N, vec2 uv, float layer, float str, out vec3 arm) {
  vec3 nts = texture(u_pbr_nor, vec3(uv, layer)).xyz * 2.0 - 1.0;
  arm = texture(u_pbr_arm, vec3(uv, layer)).rgb;
  vec3 up = abs(N.y) > 0.92 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
  vec3 T = normalize(cross(up, N));
  vec3 B = cross(N, T);
  N = normalize(N + (T * nts.x + B * nts.y) * str);
}

vec3 decode_rgb565(float raw) {
  uint c = uint(max(raw, 0.0) + 0.5);
  float r = float((c >> 11u) & 31u) / 31.0;
  float g = float((c >> 5u) & 63u) / 63.0;
  float b = float(c & 31u) / 31.0;
  return pow(max(vec3(r, g, b), vec3(0.001)), vec3(2.2));
}

void main() {
  int mat = int(v_mat + 0.5);
  int mid = int(v_mid + 0.5);
  float limbf = floor(v_meta.x / 16.0 + 0.001);
  int submat = int(v_meta.x - limbf * 16.0 + 0.5);
  vec3 vcol = decode_rgb565(v_meta.y);

  vec3 N = normalize(v_nor);
  vec3 albedo = pow(max(v_col, vec3(0.001)), vec3(2.2));
  float rough = 0.65, metal = 0.0, ao = 1.0;
  vec3 emissive = vec3(0.0);
  vec2 w_uv = abs(N.y) > 0.72 ? v_wp.xz * 0.16 : vec2(v_wp.x + v_wp.z, v_wp.y) * 0.14;
  vec3 arm;

  if (submat == 4) {
    o_col = vec4(aces_tonemap(vec3(1.0, 0.96, 0.84) * 5.2), 1.0);
    return;
  } else if (submat == 5) {
    o_col = vec4(aces_tonemap(vec3(1.0, 0.07, 0.06) * 4.6), 1.0);
    return;
  } else if (submat == 1) {
    albedo = vec3(0.014, 0.024, 0.045); rough = 0.04; metal = 0.88;
  } else if (submat == 2) {
    albedo = mix(vec3(0.76, 0.78, 0.82), vcol, 0.45); rough = 0.12; metal = 0.96;
  } else if (submat == 3) {
    albedo = vcol * 0.55; rough = 0.78; metal = 0.08;
  } else if (submat == 6) {
    albedo = vcol; rough = 0.26; metal = 0.35;
  } else if (submat == 7) {
    float h_layer = (mid == 21) ? 8.0 : ((mid == 22) ? 9.0 : 6.0);
    vec3 stex = pow(max(texture(u_pbr_diff, vec3(v_uv, h_layer)).rgb, vec3(0.001)), vec3(2.2));
    vec3 Vh = normalize(u_cam_pos.xyz - v_wp);
    vec3 Lh = normalize(u_sun_dir.xyz);
    float rimh = pow(1.0 - max(dot(N, Vh), 0.0), 2.8);
    if (vcol.b > 0.65) {
      albedo = stex * 1.06; rough = 0.45; metal = 0.0;
      float ndlh = dot(N, Lh);
      float sssb = smoothstep(-0.42, 0.35, ndlh) * (1.0 - smoothstep(0.15, 0.85, ndlh));
      emissive = vec3(1.0, 0.44, 0.24) * albedo * sun_color_hdr() * (0.20 * sssb) + fog_color_hdr() * albedo * (0.24 * rimh);
    } else if (vcol.b < 0.08) {
      vec3 outfit = pow(max(v_col, vec3(0.04)), vec3(2.0));
      albedo = stex * (vec3(0.12) + outfit * 1.58); rough = 0.78; metal = 0.02;
      emissive = fog_color_hdr() * albedo * (0.14 * rimh);
    } else {
      albedo = stex * vec3(0.15, 0.17, 0.23); rough = 0.84; metal = 0.0;
    }
  } else if (submat == 8) {
    vec3 Vw = normalize(u_cam_pos.xyz - v_wp);
    vec3 Tw = normalize(cross(vec3(0.0, 1.0, 0.0), N + vec3(0.0001, 0.0, 0.0001)));
    vec3 Bw = cross(N, Tw);
    float rxc = dot(v_wp, Tw) * 0.28, ryc = v_wp.y * 0.30;
    vec2 cell = vec2(floor(rxc), floor(ryc)), uvc = vec2(fract(rxc), fract(ryc));
    float h = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
    vec3 vts = vec3(dot(-Vw, Tw), dot(-Vw, Bw), max(abs(dot(-Vw, N)), 0.18));
    float rd = 0.72;
    vec2 buv = clamp(uvc + (vts.xy / vts.z) * rd, vec2(0.02), vec2(0.98));
    bool is_ceil = vts.y > 0.02 && ((1.0 - uvc.y) / max(vts.y, 0.001)) < rd;
    bool is_flr  = vts.y < -0.02 && (-uvc.y / min(vts.y, -0.001)) < rd;
    float nk = int(u_sun_dir.w + 0.5) == 1 ? 2.20 : 0.55;
    vec3 rtint = mix(vec3(1.0, 0.74, 0.38), vec3(0.58, 0.84, 1.0), step(0.80, h));
    vec3 rcol = rtint * (0.48 + 0.42 * (1.0 - abs(buv.x - 0.5) * 1.4));
    float curt = clamp(smoothstep(0.16, 0.05, buv.x) + smoothstep(0.84, 0.95, buv.x), 0.0, 1.0);
    rcol *= mix(1.0, 0.50, curt);
    if (is_ceil) rcol = rtint * (0.75 + 1.45 * smoothstep(0.32, 0.04, length(buv - vec2(0.5, 0.5))));
    else if (is_flr) rcol = rtint * 0.24;
    float waa = smoothstep(240.0, 40.0, length(u_cam_pos.xyz - v_wp));
    float mk = clamp(smoothstep(0.048, 0.020, min(uvc.x, 1.0 - uvc.x)) + smoothstep(0.052, 0.020, min(uvc.y, 1.0 - uvc.y)), 0.0, 1.0) * waa;
    float gf = pow(1.0 - max(dot(N, Vw), 0.0), 3.0);
    albedo = mix(vec3(0.018, 0.032, 0.058), vec3(0.06, 0.065, 0.075), mk);
    rough = mix(mix(0.26, 0.045, waa), 0.38, mk); metal = mix(0.62, 0.82, mk);
    if (h > 0.34) emissive = rcol * (1.0 - mk) * (1.0 - gf * 0.62) * (0.60 + v_emis * 0.45) * nk;
  } else if (submat == 9) {
    vec2 sw_uv = v_wp.xz * 0.24;
    vec3 stex = pow(max(texture(u_pbr_diff, vec3(sw_uv, 1.0)).rgb, vec3(0.001)), vec3(2.2));
    perturb_n(N, sw_uv, 1.0, 0.62, arm);
    float gx = abs(fract(v_wp.x * 0.85) - 0.5), gz = abs(fract(v_wp.z * 0.85) - 0.5);
    float joint = smoothstep(0.455, 0.49, max(gx, gz));
    float tvar = 0.90 + 0.16 * fract(sin(dot(floor(v_wp.xz * 0.85), vec2(12.9898, 78.233))) * 43758.5453);
    albedo = vcol * stex * 2.1 * tvar * mix(1.0, 0.42, joint);
    rough = clamp(mix(arm.g * 0.88, 0.96, joint), 0.42, 0.96);
    ao = mix(0.68, 1.0, arm.r) * mix(1.0, 0.48, joint);
  } else if (submat == 10) {
    float lvar = 0.86 + 0.28 * fract(sin(dot(floor(v_wp.xz * 3.0), vec2(12.9898, 78.233))) * 43758.5453);
    albedo = vcol * mix(vec3(1.0), pow(max(v_col, vec3(0.1)), vec3(1.4)), 0.35) * lvar;
    rough = 0.52; metal = 0.0;
    ao = clamp(0.55 + 0.45 * (N.y * 0.5 + 0.5), 0.48, 1.0);
    vec3 Vf = normalize(u_cam_pos.xyz - v_wp), Lf = normalize(u_sun_dir.xyz);
    float sss = pow(max(dot(-Vf, Lf), 0.0), 3.0) * max(Lf.y + 0.15, 0.0);
    emissive = albedo * sun_color_hdr() * (0.28 * sss);
  } else if (submat == 11) {
    perturb_n(N, w_uv * 1.4, 1.0, 0.34, arm);
    albedo = vcol * mix(0.86, 1.12, arm.r);
    rough = clamp(0.68 + 0.24 * arm.g, 0.55, 0.94);
    metal = 0.03; ao = mix(0.72, 1.0, arm.r);
  } else if (submat == 12) {
    float tx = (v_wp.x + v_wp.z) * 2.2, ty = v_wp.y * 2.4;
    float wave = sin(tx * 6.28318), crs = fract(ty);
    float tvar = 0.84 + 0.30 * fract(sin(floor(tx) * 13.7 + floor(ty) * 53.1) * 43758.5453);
    float sao = smoothstep(0.0, 0.16, crs);
    vec3 Tr = normalize(cross(vec3(0.0, 1.0, 0.0), N + vec3(0.001, 0.0, 0.001)));
    N = normalize(N + Tr * (wave * 0.24));
    albedo = vcol * tvar * mix(0.58, 1.05, sao) * (0.90 + 0.12 * wave);
    rough = clamp(0.72 - 0.08 * wave, 0.55, 0.88); metal = 0.0;
    ao = mix(0.52, 1.0, sao) * (0.85 + 0.15 * wave);
  } else if (submat == 13) {
    float saa = smoothstep(95.0, 22.0, length(u_cam_pos.xyz - v_wp));
    float slat = fract(v_wp.y * 5.8);
    float sao = mix(0.88, smoothstep(0.0, 0.22, slat) * smoothstep(1.0, 0.86, slat), saa);
    float stripe = mix(0.5, smoothstep(0.45, 0.55, fract((v_wp.x + v_wp.z) * 1.1)), saa);
    bool awn = abs(N.y) > 0.55;
    N = normalize(N + vec3(0.0, awn ? 0.0 : (slat - 0.5) * 0.42 * saa, 0.0));
    albedo = awn ? mix(vcol, vec3(0.92, 0.88, 0.80), stripe * 0.72) : vcol * mix(0.68, 1.06, sao);
    rough = awn ? 0.78 : 0.58; metal = 0.02; ao = awn ? 0.92 : mix(0.58, 1.0, sao);
  } else if (submat == 14) {
    float brd = smoothstep(0.08, 0.03, min(min(v_uv.x, 1.0 - v_uv.x), min(v_uv.y, 1.0 - v_uv.y)));
    float gly = smoothstep(0.35, 0.55, fract(v_uv.x * 11.0)) * smoothstep(0.20, 0.35, v_uv.y) * smoothstep(0.80, 0.65, v_uv.y);
    float nb = int(u_sun_dir.w + 0.5) == 1 ? 3.10 : 1.15;
    albedo = mix(vec3(0.05, 0.06, 0.09), vcol, clamp(brd + gly * 0.85, 0.0, 1.0));
    rough = 0.24; metal = 0.45;
    emissive = vcol * (0.28 + 0.95 * gly + 0.65 * brd) * nb;
  } else if (mat == 0) {
    vec3 tex = pow(max(texture(u_pbr_diff, vec3(w_uv, 3.0)).rgb, vec3(0.001)), vec3(2.2));
    float baa = smoothstep(220.0, 40.0, length(u_cam_pos.xyz - v_wp));
    perturb_n(N, w_uv, 3.0, 0.50 * baa, arm);
    rough = clamp(arm.g * 0.92, 0.42, 0.92); ao = mix(0.64, 1.0, arm.r);
    float row = floor(v_wp.y * 0.95);
    float bx = fract((v_wp.x + v_wp.z) * 0.45 + mod(row, 2.0) * 0.5);
    float by = fract(v_wp.y * 0.95);
    float mk = clamp(smoothstep(0.035, 0.0, min(bx, 1.0 - bx)) + smoothstep(0.05, 0.0, min(by, 1.0 - by)), 0.0, 1.0) * baa;
    float bvar = 0.91 + 0.16 * fract(sin(floor((v_wp.x + v_wp.z) * 0.45 + mod(row, 2.0) * 0.5) * 19.3 + row * 71.7) * 43758.5);
    albedo = mix(albedo, albedo * tex * 2.3, 0.75) * bvar * mix(1.0, 0.56, mk);
    ao *= mix(1.0, 0.62, mk);
    if (abs(N.y) < 0.45 && (mid == 0 || mid == 10 || mid == 19)) {
      float w_aa = smoothstep(340.0, 55.0, length(u_cam_pos.xyz - v_wp));
      float horiz = abs(N.x) > abs(N.z) ? v_wp.z : v_wp.x;
      float bay_s = (mid == 19) ? 0.27 : 0.32;
      float flr_s = (mid == 19) ? 0.28 : 0.30;
      float wx = fract(horiz * bay_s), wy = fract(v_wp.y * flr_s);
      float slab = smoothstep(0.0, 0.08, wy) * smoothstep(1.0, 0.92, wy);
      ao *= mix(1.0, mix(0.62, 1.0, slab), w_aa);
      float in_win = step(0.24, wx) * step(wx, 0.76) * step(0.24, wy) * step(wy, 0.80);
      float is_shutter = (mid == 19) ? (step(0.13, wx) * step(wx, 0.24) + step(0.76, wx) * step(wx, 0.87)) * step(0.24, wy) * step(wy, 0.80) : 0.0;
      float is_sill = step(0.18, wx) * step(wx, 0.82) * step(0.17, wy) * step(wy, 0.24);
      if (is_sill > 0.5 && w_aa > 0.08) {
        albedo = mix(albedo, vec3(0.88, 0.84, 0.76), 0.75 * w_aa);
        rough = 0.58;
      } else if (is_shutter > 0.5 && w_aa > 0.08) {
        albedo = mix(albedo, vec3(0.14, 0.27, 0.19), 0.88 * w_aa);
        rough = 0.62;
      } else if (in_win > 0.5 && w_aa > 0.04) {
        float mull = step(abs(wx - 0.50), 0.032) + step(abs(wy - 0.52), 0.028);
        if (mull > 0.5 && w_aa > 0.22) {
          albedo = vec3(0.78, 0.75, 0.68); rough = 0.52;
        } else {
          float h = fract(sin(floor(horiz * bay_s) * 12.98 + floor(v_wp.y * flr_s) * 78.23) * 43758.5);
          int tod = int(u_sun_dir.w + 0.5);
          float nk = (tod == 1) ? 1.85 : ((tod == 3) ? 0.06 : 0.32);
          if (h > 0.44) emissive = mix(vec3(1.0, 0.72, 0.36), vec3(0.65, 0.86, 1.0), step(0.86, h)) * (0.65 + v_emis * 0.45) * nk * w_aa;
          albedo = mix(albedo, vec3(0.04, 0.07, 0.12), w_aa);
          rough = mix(rough, 0.07, w_aa);
          metal = mix(metal, 0.22, w_aa);
        }
      }
    }
  } else if (mat == 1) {
    perturb_n(N, w_uv * 0.5, 7.0, 0.14, arm);
    albedo = vec3(0.025, 0.04, 0.075); rough = 0.045; metal = 0.90;
    if (abs(N.y) < 0.45 && mid == 0) {
      float fy = fract(v_wp.y * 0.22), fx = fract((v_wp.x + v_wp.z) * 0.24);
      if (step(fx, 0.06) + step(fy, 0.08) > 0.5) { albedo = vec3(0.75, 0.55, 0.18); rough = 0.22; metal = 0.95; }
      else emissive = vec3(1.0, 0.66, 0.22) * smoothstep(0.32, 0.42, fy) * smoothstep(0.68, 0.58, fy) * (0.45 + v_emis * 0.65);
    }
  } else if (mat == 2) {
    vec3 tex = pow(max(texture(u_pbr_diff, vec3(w_uv * 0.8, 1.0)).rgb, vec3(0.001)), vec3(2.2));
    perturb_n(N, w_uv * 0.8, 1.0, 0.82, arm);
    rough = clamp(arm.g, 0.45, 0.95); ao = mix(0.55, 1.0, arm.r); albedo = albedo * tex * 2.4;
  } else if (mat == 3) {
    float layer = (mid == 2 || mid == 7) ? 4.0 : 2.0;
    vec3 tex = pow(max(texture(u_pbr_diff, vec3(w_uv * 0.9, layer)).rgb, vec3(0.001)), vec3(2.2));
    perturb_n(N, w_uv * 0.9, layer, 0.88, arm);
    rough = clamp(arm.g, 0.50, 0.96); ao = mix(0.52, 1.0, arm.r); albedo = albedo * tex * 2.3;
  } else if (mat == 4) {
    float fl_h = fract(sin(dot(floor(v_wp * 52.0), vec3(127.1, 311.7, 74.7))) * 43758.5453);
    float flk = smoothstep(0.84, 0.99, fl_h);
    float rim_s = pow(1.0 - max(dot(N, normalize(u_cam_pos.xyz - v_wp)), 0.0), 2.8);
    albedo = albedo * (1.0 - rim_s * 0.22 + flk * 0.24);
    rough = clamp(0.11 - flk * 0.05, 0.05, 0.22);
    metal = clamp(0.84 + flk * 0.12, 0.70, 0.96);
  } else if (mat == 5) {
    o_col = vec4(aces_tonemap(albedo * max(v_emis, 1.5) * 1.45), 1.0);
    return;
  } else if (mat == 6) {
    vec2 r_uv = v_wp.xz * 0.18;
    vec3 tex = pow(max(texture(u_pbr_diff, vec3(r_uv, 0.0)).rgb, vec3(0.001)), vec3(2.2));
    perturb_n(N, r_uv, 0.0, 0.52, arm);
    float pn = sin(v_wp.x * 0.11 + cos(v_wp.z * 0.09)) * cos(v_wp.z * 0.07 - v_wp.x * 0.05);
    float puddle = smoothstep(0.28, 0.68, pn) * u_lamp_pos.w;
    albedo = tex * mix(0.72, 0.36, puddle);
    rough = mix(clamp(arm.g * 0.88, 0.35, 0.88), 0.055, puddle);
    N = normalize(mix(N, vec3(0.0, 1.0, 0.0), puddle * 0.88));
    ao = mix(0.70, 1.0, arm.r);
    float lane_d = min(abs(v_uv.x - 0.27), abs(v_uv.x - 0.73));
    float tw = smoothstep(0.11, 0.02, lane_d) * 0.24;
    albedo *= (1.0 - tw);
    rough = mix(rough, max(rough * 0.78, 0.14), tw);
    float dbl_y = smoothstep(0.013, 0.005, abs(abs(v_uv.x - 0.5) - 0.018));
    float edge = smoothstep(0.026, 0.010, min(v_uv.x, 1.0 - v_uv.x));
    float dash = step(0.48, fract(v_uv.y * 4.0));
    float idash = smoothstep(0.012, 0.005, min(abs(v_uv.x - 0.25), abs(v_uv.x - 0.75))) * dash * 0.55;
    float in_xw = smoothstep(0.02, 0.03, v_uv.y) * smoothstep(0.11, 0.10, v_uv.y) * step(0.07, v_uv.x) * step(v_uv.x, 0.93);
    float zebra = in_xw * step(0.42, fract(v_uv.x * 11.0));
    float pw = 0.78 + 0.22 * arm.r;
    albedo = mix(albedo, vec3(0.90, 0.66, 0.12), dbl_y * 0.86 * pw);
    albedo = mix(albedo, vec3(0.82, 0.83, 0.85), clamp(edge * 0.72 + idash + zebra * 0.82, 0.0, 0.92) * pw);
  } else {
    if (mid == 5) {
      albedo *= (0.85 + 0.15 * sin(v_uv.y * 42.0));
      rough = 0.58;
      vec3 L = normalize(u_sun_dir.xyz), V = normalize(u_cam_pos.xyz - v_wp);
      emissive = albedo * sun_color_hdr() * pow(max(dot(V, -L), 0.0), 4.0) * 0.35;
    } else if (mid == 11) {
      albedo = vcol; rough = 0.48; metal = 0.25;
    } else rough = 0.62;
  }

  o_col = vec4(aces_tonemap(apply_pbr_lighting(v_wp, N, albedo, rough, metal, ao, emissive)), 1.0);
}`,
};

export function createWebGL2Backend(canvas, terrainFloats, terrainVertCount, rawMeshes, onPbrReady, perfOpts = {}, coastRgba = null) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      throw new Error(`WebGL2 shader error: ${gl.getShaderInfoLog(s)}`);
    }
    return s;
  };
  const link = (vs, fs) => {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error(`WebGL2 link error: ${gl.getProgramInfoLog(p)}`);
    }
    const ubIdx = gl.getUniformBlockIndex(p, 'UBlock');
    if (ubIdx !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, ubIdx, 0);
    gl.useProgram(p);
    const setU = (name, unit) => { const loc = gl.getUniformLocation(p, name); if (loc) gl.uniform1i(loc, unit); };
    setU('u_shadow_tex', 0);
    setU('u_pbr_diff', 1);
    setU('u_pbr_nor', 2);
    setU('u_pbr_arm', 3);
    setU('u_sky_tex', 4);
    setU('u_coast_tex', 5);
    setU('u_terrain_map', 6);
    return p;
  };

  const shTerrNearProg = link(SHADERS.shTerrNearVS, SHADERS.shFS);
  const shInstNearProg = link(SHADERS.shInstNearVS, SHADERS.shFS);
  const shTerrProg = link(SHADERS.shTerrVS, SHADERS.shFS);
  const shInstProg = link(SHADERS.shInstVS, SHADERS.shFS);
  const skyProg = link(SHADERS.skyVS, SHADERS.skyFS);
  const terrProg = link(SHADERS.terrVS, SHADERS.terrFS);
  const instProg = link(SHADERS.instVS, SHADERS.instFS);

  const ubo = gl.createBuffer();
  gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, ubo);
  gl.bufferData(gl.UNIFORM_BUFFER, 224 * 4, gl.DYNAMIC_DRAW);

  const SH_RES = perfOpts.shadowRes || 1024;
  const shadowTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, shadowTex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SH_RES * 2, SH_RES);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  const shadowFbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0);
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const makeArr = (unit, w, h, layers, wrapS, wrapT, seeds) => {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 7, gl.RGBA8, w, h, layers);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, wrapS);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, wrapT);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    for (let i = 0; i < layers; i++) {
      const c = seeds[i] || seeds[0];
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex, 0, i);
      gl.clearColor(c[0], c[1], c[2], c[3]);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fbo);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    return tex;
  };

  const diffTex = makeArr(1, 512, 512, 10, gl.REPEAT, gl.REPEAT, [
    [0.18, 0.19, 0.21, 1], [0.72, 0.63, 0.49, 1], [0.54, 0.45, 0.37, 1], [0.76, 0.65, 0.55, 1],
    [0.49, 0.46, 0.42, 1], [0.26, 0.35, 0.19, 1], [0.68, 0.52, 0.42, 1], [0.48, 0.49, 0.50, 1],
    [0.68, 0.52, 0.42, 1], [0.68, 0.52, 0.42, 1],
  ]);
  const norTex = makeArr(2, 512, 512, 8, gl.REPEAT, gl.REPEAT, [[0.5, 0.5, 1.0, 1.0]]);
  const armTex = makeArr(3, 512, 512, 8, gl.REPEAT, gl.REPEAT, [[1.0, 0.72, 0.0, 1.0]]);
  const skyTex = makeArr(4, 2048, 1024, 3, gl.REPEAT, gl.CLAMP_TO_EDGE, [
    [0.72, 0.44, 0.28, 1], [0.34, 0.58, 0.86, 1], [0.03, 0.05, 0.11, 1],
  ]);
  const coastTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE5);
  gl.bindTexture(gl.TEXTURE_2D, coastTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const cData = coastRgba || new Uint8Array(512 * 512 * 4).fill(128);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 512, 512, 0, gl.RGBA, gl.UNSIGNED_BYTE, cData);
  const terrainMapTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE6);
  gl.bindTexture(gl.TEXTURE_2D, terrainMapTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([148, 138, 114, 255]));
  fetch('./assets/lebanon_terrain.webp?v=42')
    .then((r) => r.blob())
    .then((b) => createImageBitmap(b))
    .then((bmp) => {
      gl.activeTexture(gl.TEXTURE6);
      gl.bindTexture(gl.TEXTURE_2D, terrainMapTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, bmp.width, bmp.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
      gl.generateMipmap(gl.TEXTURE_2D);
      bmp.close();
    })
    .catch(() => {});

  const uploadLayer = (url, unit, tex, layer, w, h) =>
    fetch(url)
      .then((r) => r.blob())
      .then((b) => createImageBitmap(b))
      .then((bmp) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
        gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
        bmp.close();
      })
      .catch(() => {});

  const wave1 = [
    uploadLayer('./assets/pbr/sky_sunset.jpg', 4, skyTex, 0, 2048, 1024),
    uploadLayer('./assets/pbr/mat6_diff.jpg?v=37', 1, diffTex, 6, 512, 512),
    uploadLayer('./assets/pbr/mat8_diff.jpg?v=37', 1, diffTex, 8, 512, 512),
    uploadLayer('./assets/pbr/mat9_diff.jpg?v=37', 1, diffTex, 9, 512, 512),
    ...[0, 1, 3, 4].flatMap((k) => [
      uploadLayer(`./assets/pbr/mat${k}_diff.jpg`, 1, diffTex, k, 512, 512),
      uploadLayer(`./assets/pbr/mat${k}_nor.jpg`, 2, norTex, k, 512, 512),
      uploadLayer(`./assets/pbr/mat${k}_arm.jpg`, 3, armTex, k, 512, 512),
    ]),
  ];
  Promise.all(wave1).then(() => {
    const wave2 = [
      uploadLayer('./assets/pbr/sky_day.jpg', 4, skyTex, 1, 2048, 1024),
      uploadLayer('./assets/pbr/sky_night.jpg', 4, skyTex, 2, 2048, 1024),
      ...[2, 5, 7].flatMap((k) => [
        uploadLayer(`./assets/pbr/mat${k}_diff.jpg`, 1, diffTex, k, 512, 512),
        uploadLayer(`./assets/pbr/mat${k}_nor.jpg`, 2, norTex, k, 512, 512),
        uploadLayer(`./assets/pbr/mat${k}_arm.jpg`, 3, armTex, k, 512, 512),
      ]),
    ];
    Promise.all(wave2).then(() => onPbrReady && onPbrReady());
  });

  const skyVao = gl.createVertexArray();

  const terrVao = gl.createVertexArray();
  gl.bindVertexArray(terrVao);
  let curTerrainVerts = terrainVertCount;
  const terrBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, terrBuf);
  const terrCapBytes = Math.max(terrainFloats.byteLength, 220000 * 9 * 4);
  gl.bufferData(gl.ARRAY_BUFFER, terrCapBytes, gl.DYNAMIC_DRAW);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, terrainFloats);
  const updateTerrain = (newFloats, newVertCount) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, terrBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, newFloats);
    curTerrainVerts = newVertCount;
  };
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 36, 12);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 36, 24);

  const instBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
  gl.bufferData(gl.ARRAY_BUFFER, 5120 * 48, gl.DYNAMIC_DRAW);

  const buildMeshVao = (m) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, m.verts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 40, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 40, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 40, 24);
    gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 2, gl.FLOAT, false, 40, 32);

    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW);

    gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
    for (let a = 0; a < 3; a++) {
      gl.enableVertexAttribArray(3 + a);
      gl.vertexAttribPointer(3 + a, 4, gl.FLOAT, false, 48, a * 16);
      gl.vertexAttribDivisor(3 + a, 1);
    }
    gl.bindVertexArray(null);
    return { vao, vb, ib, iCnt: m.iCnt };
  };

  const meshVaos = rawMeshes.map(buildMeshVao);

  const swapMesh = (meshId, verts, idx, iCnt) => {
    const old = meshVaos[meshId];
    meshVaos[meshId] = buildMeshVao({ verts, idx, iCnt });
    if (old) {
      gl.deleteBuffer(old.vb);
      gl.deleteBuffer(old.ib);
      gl.deleteVertexArray(old.vao);
    }
  };

  let dprCap = perfOpts.dprCap || 1.35;
  let resScale = perfOpts.renderScale || 1.0;
  let shadowRate = perfOpts.shadowRate || 1;
  let frameSeq = 0;
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, dprCap) * resScale;
    const w = Math.max(2, Math.floor(window.innerWidth * dpr));
    const h = Math.max(2, Math.floor(window.innerHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  };
  const setPerf = (opts = {}) => {
    if (typeof opts.dprCap === 'number') dprCap = opts.dprCap;
    if (typeof opts.renderScale === 'number') resScale = opts.renderScale;
    if (typeof opts.shadowRate === 'number') shadowRate = Math.max(1, opts.shadowRate | 0);
    resize();
  };
  resize();

  const drawBuckets = (instView, meshOff, meshCnt) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
    for (let m = 0; m < meshVaos.length; m++) {
      const cnt = meshCnt[m];
      if (!cnt) continue;
      const offFloats = meshOff[m] * 12;
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, instView.subarray(offFloats, offFloats + cnt * 12));
      gl.bindVertexArray(meshVaos[m].vao);
      gl.drawElementsInstanced(gl.TRIANGLES, meshVaos[m].iCnt, gl.UNSIGNED_INT, 0, cnt);
    }
  };

  const uCopy = new Float32Array(224);
  const render = (uniformView, instView, instCount, meshOff, meshCnt) => {
    uCopy.set(uniformView);
    uCopy[70] = SH_RES;
    gl.bindBuffer(gl.UNIFORM_BUFFER, ubo);
    gl.bufferSubData(gl.UNIFORM_BUFFER, 0, uCopy);

    const doShadow = ((frameSeq++ % shadowRate) === 0);
    if (doShadow) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
    gl.viewport(0, 0, SH_RES * 2, SH_RES);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.depthFunc(gl.LESS);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(2.0, 2.0);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.SCISSOR_TEST);

    // Near Cascade (+-30m) -> left half [0..SH_RES]
    gl.viewport(0, 0, SH_RES, SH_RES);
    gl.scissor(0, 0, SH_RES, SH_RES);
    gl.useProgram(shTerrNearProg);
    gl.bindVertexArray(terrVao);
    gl.drawArrays(gl.TRIANGLES, 0, curTerrainVerts);
    if (instCount > 0) {
      gl.useProgram(shInstNearProg);
      drawBuckets(instView, meshOff, meshCnt);
    }
    // Far Cascade (+-165m) -> right half [SH_RES..SH_RES*2]
    gl.viewport(SH_RES, 0, SH_RES, SH_RES);
    gl.scissor(SH_RES, 0, SH_RES, SH_RES);
    gl.useProgram(shTerrProg);
    gl.bindVertexArray(terrVao);
    gl.drawArrays(gl.TRIANGLES, 0, curTerrainVerts);
    if (instCount > 0) {
      gl.useProgram(shInstProg);
      drawBuckets(instView, meshOff, meshCnt);
    }
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.02, 0.03, 0.06, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.depthMask(false);
    gl.depthFunc(gl.ALWAYS);
    gl.useProgram(skyProg);
    gl.bindVertexArray(skyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.depthMask(true);
    gl.depthFunc(gl.LESS);
    gl.useProgram(terrProg);
    gl.bindVertexArray(terrVao);
    gl.drawArrays(gl.TRIANGLES, 0, curTerrainVerts);

    if (instCount > 0) {
      gl.useProgram(instProg);
      drawBuckets(instView, meshOff, meshCnt);
    }
    gl.bindVertexArray(null);
  };

  return {
    name: 'WEBGL2',
    badge: 'PURE BLOOD 3D • PBR + CSM SHADOWS (WEBGL2)',
    tag: 'BM3D+PBR (WEBGL2)',
    resize,
    setPerf,
    render,
    swapMesh,
    updateTerrain,
  };
}
