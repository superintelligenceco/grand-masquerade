// THE GRAND MASQUERADE — Native WebGPU DLSS-5 Super-Resolution & Filmic Post-Processing Pipeline:
//   1. Half-Res Normal-Aware 16-Tap Horizon GTAO + Micro Contact-Shadow Pass (ao_extract_fs)
//   2. Separable 7-Tap Cross-Bilateral Depth-Preserving AO Blur (ao_blur_fs H + V)
//   3. HDR Bright-Pass Extraction (bloom_extract_fs) + 9-Tap Gaussian Bloom (bloom_blur_fs H + V)
//   4. DLSS-5 Style RCAS Super-Resolution Reconstruction + Speed Motion Blur + Anamorphic Bloom + Filmic ACES (composite_fs)

struct PostParams {
  dir_x    : f32, // Blur H/V dir_x; in composite_fs: DLSS-5 RCAS sharpening strength (0.0..0.95)
  dir_y    : f32, // Blur H/V dir_y; in composite_fs: High-speed / Nitro radial motion blur (0.0..1.0)
  texel_x  : f32, // Source HDR texel width (1 / hdr_w)
  texel_y  : f32, // Source HDR texel height (1 / hdr_h)
  time_s   : f32,
  exposure : f32,
  bloom_k  : f32,
  ao_str   : f32, // <= 0.01 disables GTAO multiply cleanly on fast/mobile tier
};

@group(0) @binding(0) var<uniform> pp : PostParams;
@group(0) @binding(1) var src_tex     : texture_2d<f32>;
@group(0) @binding(2) var bloom_tex   : texture_2d<f32>;
@group(0) @binding(3) var depth_tex   : texture_depth_2d;
@group(0) @binding(4) var lin_samp    : sampler;
@group(0) @binding(5) var ao_tex      : texture_2d<f32>;

struct PostOut {
  @builtin(position) pos : vec4f,
  @location(0) uv        : vec2f,
};

@vertex
fn post_vs(@builtin(vertex_index) vid: u32) -> PostOut {
  var p = array<vec2f, 3>(vec2f(-1.0, -1.0), vec2f(3.0, -1.0), vec2f(-1.0, 3.0));
  var o : PostOut;
  o.pos = vec4f(p[vid], 0.0, 1.0);
  o.uv = vec2f(p[vid].x * 0.5 + 0.5, 0.5 - p[vid].y * 0.5);
  return o;
}

fn linearize_depth(d: f32) -> f32 {
  let near_p = 1.35;
  let far_p = 48000.0;
  return (near_p * far_p) / max(far_p - d * (far_p - near_p), 0.0001);
}

fn load_lin_z(uv: vec2f, dims: vec2f) -> f32 {
  let px = clamp(vec2i(uv * dims), vec2i(0), vec2i(dims) - vec2i(1));
  return linearize_depth(textureLoad(depth_tex, px, 0));
}

// Pass 2A: Half-Res 16-Tap IGN-Rotated Horizon-Weighted GTAO + Short-Range Micro Contact Shadows
@fragment
fn ao_extract_fs(in: PostOut) -> @location(0) vec4f {
  let dims = vec2f(textureDimensions(depth_tex));
  let px = clamp(vec2i(in.uv * dims), vec2i(0), vec2i(dims) - vec2i(1));
  let d0 = textureLoad(depth_tex, px, 0);
  if (d0 >= 0.99998) {
    return vec4f(1.0, 1.0, 1.0, 1.0);
  }
  let z0 = linearize_depth(d0);
  let zx = linearize_depth(textureLoad(depth_tex, clamp(px + vec2i(2, 0), vec2i(0), vec2i(dims) - vec2i(1)), 0)) - z0;
  let zy = linearize_depth(textureLoad(depth_tex, clamp(px + vec2i(0, 2), vec2i(0), vec2i(dims) - vec2i(1)), 0)) - z0;
  let slope_bias = clamp((abs(zx) + abs(zy)) * 0.45, 0.02, 0.45);

  let ign = fract(52.9829189 * fract(dot(vec2f(px), vec2f(0.06711056, 0.00583715))));
  let base_ang = ign * 6.2831853;

  let rad = clamp(24.0 / max(z0 * 0.055, 1.0), 3.0, 32.0);
  var occ = 0.0;
  for (var i = 0; i < 16; i = i + 1) {
    let fi = f32(i);
    let a = base_ang + fi * 2.3999632;
    let r = sqrt((fi + 0.5) / 16.0) * rad;
    let sp = clamp(vec2i(vec2f(px) + vec2f(cos(a), sin(a)) * r), vec2i(0), vec2i(dims) - vec2i(1));
    let zs = linearize_depth(textureLoad(depth_tex, sp, 0));
    let dz = z0 - zs - slope_bias;
    let max_d = clamp(z0 * 0.14, 1.2, 7.5);
    let falloff = smoothstep(max_d, 0.06, abs(z0 - zs));
    occ += smoothstep(0.02, 0.42, dz) * falloff;
  }
  let ao_dist = smoothstep(210.0, 55.0, z0);
  let gtao = clamp(1.0 - (occ / 16.0) * pp.ao_str * 1.28 * ao_dist, 0.26, 1.0);

  var micro = 0.0;
  for (var j = 0; j < 6; j = j + 1) {
    let a = base_ang + f32(j) * 1.0471975;
    let sp = clamp(vec2i(vec2f(px) + vec2f(cos(a), sin(a)) * 3.2), vec2i(0), vec2i(dims) - vec2i(1));
    let zs = linearize_depth(textureLoad(depth_tex, sp, 0));
    let dz = z0 - zs - slope_bias * 0.6;
    micro += smoothstep(0.015, 0.18, dz) * smoothstep(1.4, 0.02, abs(z0 - zs));
  }
  let contact = clamp(1.0 - (micro / 6.0) * 0.55 * ao_dist, 0.48, 1.0);
  return vec4f(gtao, contact, 1.0, 1.0);
}

// Pass 2B/C: 7-Tap Separable Cross-Bilateral Edge-Preserving AO Denoiser
@fragment
fn ao_blur_fs(in: PostOut) -> @location(0) vec4f {
  let dims = vec2f(textureDimensions(depth_tex));
  let z0 = load_lin_z(in.uv, dims);
  let step_uv = vec2f(pp.dir_x * pp.texel_x, pp.dir_y * pp.texel_y);
  let weights = array<f32, 4>(0.28, 0.22, 0.10, 0.04);
  var sum = textureSampleLevel(src_tex, lin_samp, in.uv, 0.0).rg * weights[0];
  var wsum = weights[0];
  let inv_sigma = 1.0 / max(z0 * 0.045, 0.18);
  for (var k = 1; k <= 3; k = k + 1) {
    let off = step_uv * (f32(k) * 1.35);
    let uvp = in.uv + off;
    let uvm = in.uv - off;
    let zp = load_lin_z(uvp, dims);
    let zm = load_lin_z(uvm, dims);
    let wp = weights[k] * exp(-abs(z0 - zp) * inv_sigma);
    let wm = weights[k] * exp(-abs(z0 - zm) * inv_sigma);
    sum += textureSampleLevel(src_tex, lin_samp, uvp, 0.0).rg * wp;
    sum += textureSampleLevel(src_tex, lin_samp, uvm, 0.0).rg * wm;
    wsum += wp + wm;
  }
  let res = sum / max(wsum, 0.001);
  return vec4f(res.x, res.y, 1.0, 1.0);
}

fn aces_filmic(x: vec3f) -> vec3f {
  let a = 2.51;
  let b = 0.03;
  let c = 2.43;
  let d = 0.59;
  let e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), vec3f(0.0), vec3f(1.0));
}

// Pass 3A: Extract HDR bright highlights
@fragment
fn bloom_extract_fs(in: PostOut) -> @location(0) vec4f {
  let c = textureSampleLevel(src_tex, lin_samp, in.uv, 0.0).rgb;
  let lum = dot(c, vec3f(0.2126, 0.7152, 0.0722));
  let thresh = 1.02;
  let soft = clamp((lum - thresh) / (lum + 0.32), 0.0, 1.0);
  let out_c = min(c * soft, vec3f(8.5));
  return vec4f(out_c, 1.0);
}

// Pass 3B/C: 9-tap Separable Gaussian Blur (Horizontal then Vertical)
@fragment
fn bloom_blur_fs(in: PostOut) -> @location(0) vec4f {
  let step_uv = vec2f(pp.dir_x * pp.texel_x, pp.dir_y * pp.texel_y);
  let w0 = 0.227027;
  let w1 = 0.1945946;
  let w2 = 0.1216216;
  let w3 = 0.054054;
  let w4 = 0.016216;
  var acc = textureSampleLevel(src_tex, lin_samp, in.uv, 0.0).rgb * w0;
  acc += textureSampleLevel(src_tex, lin_samp, in.uv + step_uv * 1.2, 0.0).rgb * w1;
  acc += textureSampleLevel(src_tex, lin_samp, in.uv - step_uv * 1.2, 0.0).rgb * w1;
  acc += textureSampleLevel(src_tex, lin_samp, in.uv + step_uv * 2.6, 0.0).rgb * w2;
  acc += textureSampleLevel(src_tex, lin_samp, in.uv - step_uv * 2.6, 0.0).rgb * w2;
  acc += textureSampleLevel(src_tex, lin_samp, in.uv + step_uv * 4.2, 0.0).rgb * w3;
  acc += textureSampleLevel(src_tex, lin_samp, in.uv - step_uv * 4.2, 0.0).rgb * w3;
  acc += textureSampleLevel(src_tex, lin_samp, in.uv + step_uv * 6.0, 0.0).rgb * w4;
  acc += textureSampleLevel(src_tex, lin_samp, in.uv - step_uv * 6.0, 0.0).rgb * w4;
  return vec4f(acc, 1.0);
}

// DLSS-5 Style Robust Contrast-Adaptive Super-Resolution Sharpening (RCAS) in HDR Space
fn dlss5_rcas_hdr(uv: vec2f, tx: vec2f, sharp_k: f32) -> vec3f {
  let e = textureSampleLevel(src_tex, lin_samp, uv, 0.0).rgb;
  if (sharp_k <= 0.01) {
    return e;
  }
  let b = textureSampleLevel(src_tex, lin_samp, uv + vec2f(0.0, -tx.y), 0.0).rgb;
  let d = textureSampleLevel(src_tex, lin_samp, uv + vec2f(-tx.x, 0.0), 0.0).rgb;
  let f = textureSampleLevel(src_tex, lin_samp, uv + vec2f(tx.x, 0.0), 0.0).rgb;
  let h = textureSampleLevel(src_tex, lin_samp, uv + vec2f(0.0, tx.y), 0.0).rgb;

  // Compress HDR range softly for ringing-free edge reconstruction
  let ec = e / (vec3f(1.0) + e);
  let bc = b / (vec3f(1.0) + b);
  let dc = d / (vec3f(1.0) + d);
  let fc = f / (vec3f(1.0) + f);
  let hc = h / (vec3f(1.0) + h);

  let mn = min(ec, min(min(bc, dc), min(fc, hc)));
  let mx = max(ec, max(max(bc, dc), max(fc, hc)));
  let avg = (bc + dc + fc + hc) * 0.25;
  // Contrast-adaptive lobe weight prevents haloing on high-contrast sky/building edges
  let luma_c = dot(mx - mn, vec3f(0.299, 0.587, 0.114));
  let damp = smoothstep(0.02, 0.16, luma_c) * (1.0 - smoothstep(0.45, 0.85, luma_c) * 0.55);
  let detail = (ec - avg) * (sharp_k * 1.15 * damp);
  let sharpened = clamp(ec + detail, mn * 0.92, mx * 1.08);
  // Map back cleanly into linear HDR
  return sharpened / max(vec3f(1.0) - sharpened, vec3f(0.04));
}

// Pass 4: DLSS-5 Super-Resolution Composite + Radial Nitro Motion Blur + Anamorphic Bloom + Filmic ACES
@fragment
fn composite_fs(in: PostOut) -> @location(0) vec4f {
  let dims = vec2f(textureDimensions(depth_tex));
  let tx = vec2f(pp.texel_x, pp.texel_y);
  let ao_rg = textureSampleLevel(ao_tex, lin_samp, in.uv, 0.0).rg;
  let ao_final = select(1.0, clamp(ao_rg.x * ao_rg.y, 0.26, 1.0), pp.ao_str > 0.01);

  // Adaptive eye exposure (prevents noon blowout & preserves rich Beirut night contrast)
  let l_c = dot(textureSampleLevel(src_tex, lin_samp, vec2f(0.50, 0.55), 0.0).rgb, vec3f(0.2126, 0.7152, 0.0722));
  let l_l = dot(textureSampleLevel(src_tex, lin_samp, vec2f(0.28, 0.58), 0.0).rgb, vec3f(0.2126, 0.7152, 0.0722));
  let l_r = dot(textureSampleLevel(src_tex, lin_samp, vec2f(0.72, 0.58), 0.0).rgb, vec3f(0.2126, 0.7152, 0.0722));
  let l_b = dot(textureSampleLevel(src_tex, lin_samp, vec2f(0.50, 0.78), 0.0).rgb, vec3f(0.2126, 0.7152, 0.0722));
  let avg_lum = (l_c + l_l + l_r + l_b) * 0.25;
  let adapt_exp = clamp(pp.exposure * mix(1.04, 0.87, smoothstep(0.16, 1.45, avg_lum)), 0.82, 1.20);

  // DLSS-5 RCAS Upscaled HDR Scene Sample
  var hdr = dlss5_rcas_hdr(in.uv, tx, pp.dir_x);

  // High-Speed / Nitro Edge Radial Cinema Motion Blur (zero blur in center focus!)
  let rad_v = in.uv - vec2f(0.5, 0.52);
  let rad_d = length(rad_v);
  if (pp.dir_y > 0.03 && rad_d > 0.16) {
    let mb_k = pp.dir_y * smoothstep(0.16, 0.62, rad_d) * 0.022;
    let s1 = textureSampleLevel(src_tex, lin_samp, in.uv - rad_v * mb_k, 0.0).rgb;
    let s2 = textureSampleLevel(src_tex, lin_samp, in.uv - rad_v * (mb_k * 2.0), 0.0).rgb;
    hdr = hdr * 0.56 + s1 * 0.28 + s2 * 0.16;
  }
  hdr *= ao_final;

  // Dual-Layer Bloom + Subtle Horizontal Anamorphic Cinema Flare Streak
  let bloom = textureSampleLevel(bloom_tex, lin_samp, in.uv, 0.0).rgb;
  let anam_l = textureSampleLevel(bloom_tex, lin_samp, in.uv + vec2f(tx.x * 18.0, 0.0), 0.0).rgb;
  let anam_r = textureSampleLevel(bloom_tex, lin_samp, in.uv - vec2f(tx.x * 18.0, 0.0), 0.0).rgb;
  let anam_flare = (anam_l + anam_r) * vec3f(0.55, 0.72, 1.0) * 0.14;

  var col = (hdr + (bloom + anam_flare) * pp.bloom_k) * adapt_exp;

  // ACES Filmic Tonemapping + Next-Gen Mediterranean Color Grade (warm highlights, deep velvet shadows)
  col = aces_filmic(col);
  let luma = dot(col, vec3f(0.2126, 0.7152, 0.0722));
  col = mix(vec3f(luma), col, 1.09);
  col = clamp(col * vec3f(1.015, 1.005, 0.995) - vec3f(0.004), vec3f(0.0), vec3f(1.0));

  // Subtle anamorphic lens vignette
  let vig_v = in.uv - vec2f(0.5);
  let vig = 1.0 - dot(vig_v, vig_v) * (0.32 + pp.dir_y * 0.12);
  col *= clamp(vig, 0.72, 1.0);

  // Fine cinema dither (eliminates 8-bit sky gradient banding)
  let g = fract(sin(dot(in.uv * dims + vec2f(pp.time_s * 60.0), vec2f(12.9898, 78.233))) * 43758.5453);
  col = clamp(col + vec3f((g - 0.5) * 0.0075), vec3f(0.0), vec3f(1.0));

  col = pow(col, vec3f(1.0 / 2.2));
  return vec4f(col, 1.0);
}
