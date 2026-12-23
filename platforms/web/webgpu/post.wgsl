// THE GRAND MASQUERADE — Native WebGPU Filmic Post-Processing Pipeline:
//   1. HDR Bright-Pass Extraction (bloom_extract_fs)
//   2. 9-Tap Separable Gaussian HDR Bloom (bloom_blur_fs)
//   3. 16-Tap IGN-Rotated Multi-Radius Screen-Space Contact AO (GTAO-lite) + HDR Bloom + ACES Filmic (composite_fs)
//   4. Fast GPU Box-Filter Mipmap Downsampler (mip_fs) for PBR & HDRI IBL!

struct PostParams {
  dir_x    : f32,
  dir_y    : f32,
  texel_x  : f32,
  texel_y  : f32,
  time_s   : f32,
  exposure : f32,
  bloom_k  : f32,
  ao_str   : f32,
};

@group(0) @binding(0) var<uniform> pp : PostParams;
@group(0) @binding(1) var src_tex     : texture_2d<f32>;
@group(0) @binding(2) var bloom_tex   : texture_2d<f32>;
@group(0) @binding(3) var depth_tex   : texture_depth_2d;
@group(0) @binding(4) var lin_samp    : sampler;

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

fn aces_filmic(x: vec3f) -> vec3f {
  let a = 2.51;
  let b = 0.03;
  let c = 2.43;
  let d = 0.59;
  let e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), vec3f(0.0), vec3f(1.0));
}

// Pass 3A: Extract HDR bright highlights (sunset glare, Eliya Citadel gold neon, Darak sirens, Xenon headlights, fireballs!)
@fragment
fn bloom_extract_fs(in: PostOut) -> @location(0) vec4f {
  let c = textureSampleLevel(src_tex, lin_samp, in.uv, 0.0).rgb;
  let lum = dot(c, vec3f(0.2126, 0.7152, 0.0722));
  let thresh = 1.05;
  let soft = clamp((lum - thresh) / (lum + 0.35), 0.0, 1.0);
  let out_c = min(c * soft, vec3f(8.0));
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

fn linearize_depth(d: f32) -> f32 {
  let near_p = 0.5;
  let far_p = 2800.0;
  return (near_p * far_p) / max(far_p - d * (far_p - near_p), 0.0001);
}

// Pass 4: 16-Tap IGN-Rotated Multi-Radius Screen-Space Contact AO + HDR Bloom + ACES Filmic Tonemap
@fragment
fn composite_fs(in: PostOut) -> @location(0) vec4f {
  let dims = vec2f(textureDimensions(depth_tex));
  let px = clamp(vec2i(in.uv * dims), vec2i(0), vec2i(dims) - vec2i(1));
  let d0 = textureLoad(depth_tex, px, 0);

  var ao = 1.0;
  if (d0 < 0.9994 && pp.ao_str > 0.01) {
    let z0 = linearize_depth(d0);
    let rad = clamp(18.0 / max(z0 * 0.075, 1.0), 2.5, 22.0);
    let ign = fract(52.9829189 * fract(dot(vec2f(px), vec2f(0.06711056, 0.00583715))));
    let base_ang = ign * 6.2831853;
    var occ = 0.0;
    for (var i = 0; i < 16; i = i + 1) {
      let fi = f32(i);
      let a = base_ang + fi * 2.3999632; // Golden-angle Vogel spiral!
      let r = sqrt((fi + 0.5) / 16.0) * rad;
      let sp = clamp(vec2i(vec2f(px) + vec2f(cos(a), sin(a)) * r), vec2i(0), vec2i(dims) - vec2i(1));
      let zs = linearize_depth(textureLoad(depth_tex, sp, 0));
      let dz = z0 - zs;
      let range_w = smoothstep(4.2, 0.12, abs(dz));
      occ += smoothstep(0.04, 0.48, dz) * range_w;
    }
    ao = clamp(1.0 - (occ / 16.0) * pp.ao_str * 1.15, 0.32, 1.0);
  }

  let hdr = textureSampleLevel(src_tex, lin_samp, in.uv, 0.0).rgb * ao;
  let bloom = textureSampleLevel(bloom_tex, lin_samp, in.uv, 0.0).rgb;
  var col = (hdr + bloom * pp.bloom_k) * pp.exposure;

  // ACES Filmic Tonemapping + Crisp Contrast
  col = aces_filmic(col);

  // Subtle anamorphic lens vignette
  let vig_v = in.uv - vec2f(0.5);
  let vig = 1.0 - dot(vig_v, vig_v) * 0.34;
  col *= clamp(vig, 0.74, 1.0);

  // Micro film grain (breaks up any 8-bit sky banding!)
  let g = fract(sin(dot(in.uv * dims + vec2f(pp.time_s * 60.0), vec2f(12.9898, 78.233))) * 43758.5453);
  col = clamp(col + vec3f((g - 0.5) * 0.010), vec3f(0.0), vec3f(1.0));

  // Output linear -> sRGB gamma
  col = pow(col, vec3f(1.0 / 2.2));
  return vec4f(col, 1.0);
}
