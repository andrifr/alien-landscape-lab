// ============================================================================
// Alien Landscape Lab — scene shader
// Stage 2: procedural alien sky (gradient + sun + stars + atmosphere).
// A full-screen triangle casts one camera ray per pixel; this file will grow a
// ray-marched terrain in Stage 3.
// ============================================================================

struct Uniforms {
  // slot 0
  resolution : vec2f,
  time       : f32,
  seed       : f32,
  // slot 1
  camPos     : vec3f,
  camYaw     : f32,
  // slot 2
  camPitch   : f32,
  fov        : f32,
  terrainHeight : f32,
  terrainRoughness : f32,
  // slot 3
  domainWarp : f32,
  liquidLevel : f32,
  liquidType : f32,
  fogAmount  : f32,
  // slot 4
  atmosphere : f32,
  sunAzimuth : f32,
  sunElevation : f32,
  travelSpeed : f32,
  // slots 5..12 : palette + extras (w component of each is an "extra")
  skyLow     : vec3f,
  skyIntensity : f32,
  skyHigh    : vec3f,
  starDensity : f32,
  sunColor   : vec3f,
  sunSize    : f32,
  terrainLow : vec3f,
  specularity : f32,
  terrainHigh : vec3f,
  mineralGlow : f32,
  liquidColor : vec3f,
  liquidReflect : f32,
  mineralColor : vec3f,
  hazeStrength : f32,
  fogColor   : vec3f,
  ambient    : f32,
};

@group(0) @binding(0) var<uniform> u : Uniforms;

const PI = 3.14159265;

// ---------------------------------------------------------------------------
// Hash / noise primitives (Dave Hoskins-style hashes).
// ---------------------------------------------------------------------------
fn hash21(p : vec2f) -> f32 {
  var p3 = fract(vec3f(p.x, p.y, p.x) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

fn hash31(p : vec3f) -> f32 {
  var p3 = fract(p * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}

fn hash33(p : vec3f) -> vec3f {
  var p3 = fract(p * vec3f(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yxz + 33.33);
  return fract((p3.xxy + p3.yxx) * p3.zyx);
}

// 2D value noise.
fn vnoise(p : vec2f) -> f32 {
  let i = floor(p);
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  let a = hash21(i);
  let b = hash21(i + vec2f(1.0, 0.0));
  let c = hash21(i + vec2f(0.0, 1.0));
  let d = hash21(i + vec2f(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

// ---------------------------------------------------------------------------
// Camera.
// ---------------------------------------------------------------------------
fn cameraForward() -> vec3f {
  let cp = cos(u.camPitch);
  return vec3f(sin(u.camYaw) * cp, sin(u.camPitch), cos(u.camYaw) * cp);
}

fn rayDir(frag : vec2f) -> vec3f {
  let res = u.resolution;
  let aspect = res.x / res.y;
  let ndc = (frag / res) * 2.0 - 1.0;
  let tanHalf = tan(u.fov * 0.5);

  let fwd = cameraForward();
  let right = normalize(cross(vec3f(0.0, 1.0, 0.0), fwd));
  let up = cross(fwd, right);

  let px = ndc.x * aspect * tanHalf;
  let py = -ndc.y * tanHalf; // flip: screen-y is down, world-y is up
  return normalize(fwd + right * px + up * py);
}

fn sunDirection() -> vec3f {
  let ce = cos(u.sunElevation);
  return normalize(vec3f(ce * sin(u.sunAzimuth), sin(u.sunElevation), ce * cos(u.sunAzimuth)));
}

// ---------------------------------------------------------------------------
// Stars: sparse points jittered inside a directional grid, with twinkle.
// ---------------------------------------------------------------------------
fn starLayer(rd : vec3f, scale : f32, density : f32, t : f32) -> f32 {
  let p = rd * scale;
  let cell = floor(p);
  let f = fract(p) - 0.5;
  let h = hash31(cell + vec3f(u.seed * 0.017));
  if (h < 1.0 - density) { return 0.0; }
  let jitter = (hash33(cell) - 0.5) * 0.7;
  let d = length(f - jitter);
  let star = smoothstep(0.09, 0.0, d);
  let tw = 0.55 + 0.45 * sin(t * 2.3 + h * 63.0);
  return star * tw;
}

fn stars(rd : vec3f, t : f32) -> vec3f {
  let density = u.starDensity;
  if (density <= 0.001) { return vec3f(0.0); }
  var s = 0.0;
  s += starLayer(rd, 220.0, density * 0.10, t);
  s += starLayer(rd, 420.0, density * 0.06, t) * 0.7;
  s += starLayer(rd, 700.0, density * 0.04, t) * 0.5;
  // Fade stars out toward / below the horizon.
  let fade = smoothstep(-0.02, 0.25, rd.y);
  return vec3f(s) * fade * vec3f(0.85, 0.9, 1.0);
}

// ---------------------------------------------------------------------------
// Sky: vertical gradient + sun disk/glow + horizon scattering + slow haze.
// ---------------------------------------------------------------------------
fn skyColor(rd : vec3f, sunDir : vec3f, t : f32) -> vec3f {
  let h = clamp(rd.y, -0.4, 1.0);

  // Base vertical gradient (horizon -> zenith).
  let grad = pow(clamp(h, 0.0, 1.0), 0.55);
  var col = mix(u.skyLow, u.skyHigh, grad) * u.skyIntensity;

  // Slow atmospheric variation: faint drifting bands.
  let band = vnoise(vec2f(rd.x, rd.z) * 3.0 / max(0.15, h + 0.3) + vec2f(t * 0.02, t * 0.01));
  col += (band - 0.5) * 0.06 * u.hazeStrength * u.skyLow;

  // Horizon haze / scattering, tinted toward the sun.
  let horizon = pow(1.0 - clamp(abs(rd.y), 0.0, 1.0), 4.0);
  let sunAmt = max(dot(rd, sunDir), 0.0);
  let scatter = pow(sunAmt, 4.0) * 0.6 + 0.15;
  col += horizon * u.hazeStrength * 0.5 * mix(u.fogColor, u.sunColor, scatter) * u.atmosphere;

  // Sun glow + disk.
  let ang = acos(clamp(dot(rd, sunDir), -1.0, 1.0));
  let radius = 0.022 * (0.5 + u.sunSize);
  let disk = smoothstep(radius, radius * 0.55, ang);
  let glow = exp(-ang * (7.0 / (0.35 + u.atmosphere))) * 0.55;
  col += u.sunColor * (disk * 3.0 + glow);

  // Stars (behind everything, only where sky is dim enough).
  col += stars(rd, t);

  return col;
}

// ---------------------------------------------------------------------------
// Terrain height field.
//   fbm with a rotating lacunarity matrix + optional domain warp. Returns a
//   world-space height for a given xz. The seed shifts the sampling region so
//   different seeds explore entirely different terrain.
// ---------------------------------------------------------------------------
// fbm with a caller-chosen octave count so distant/marching samples can stay
// cheap while the final shading normal uses full detail.
fn fbm2(p_in : vec2f, octaves : i32) -> f32 {
  var p = p_in;
  let gain = 0.42 + u.terrainRoughness * 0.22; // persistence
  var amp = 0.5;
  var sum = 0.0;
  var norm = 0.0;
  // Rotating matrix (|det| = 4 -> ~2x frequency per octave), reduces axis grid.
  let m = mat2x2<f32>(1.6, 1.2, -1.2, 1.6);
  for (var i = 0; i < octaves; i = i + 1) {
    sum += amp * vnoise(p);
    norm += amp;
    p = m * p;
    amp *= gain;
  }
  return sum / norm; // ~0..1
}

fn seedOffset() -> vec2f {
  return vec2f(u.seed * 1.37 + 11.0, u.seed * 0.91 - 7.0);
}

fn terrainH(xz : vec2f, octaves : i32) -> f32 {
  var p = xz * 0.06 + seedOffset();

  // Domain warp: push the sample coordinate around by a cheap low-frequency
  // field (single octave is plenty — it only needs to smear, not add detail).
  let w = u.domainWarp;
  if (w > 0.001) {
    let q = vec2f(fbm2(p + vec2f(1.7, 9.2), 1), fbm2(p + vec2f(8.3, 2.8), 1));
    p += (q - 0.5) * w * 2.2;
  }

  var h = fbm2(p, octaves);
  h = pow(clamp(h, 0.0, 1.0), 1.3); // flatter valleys, sharper ridges
  let amp = 2.4 * u.terrainHeight;
  return (h - 0.34) * amp; // shift so valleys drop below zero
}

fn terrainNormal(xz : vec2f, dist : f32) -> vec3f {
  let e = 0.02 + 0.006 * dist; // widen the sample as detail shrinks far away
  let hL = terrainH(xz - vec2f(e, 0.0), 5);
  let hR = terrainH(xz + vec2f(e, 0.0), 5);
  let hD = terrainH(xz - vec2f(0.0, e), 5);
  let hU = terrainH(xz + vec2f(0.0, e), 5);
  return normalize(vec3f(hL - hR, 2.0 * e, hD - hU));
}

// Maximum possible terrain height (the fbm result is in ~0..1, so the envelope
// top is (1 - 0.34) * amp). Used to skip the empty air above the landscape.
fn terrainCeiling() -> f32 {
  return 0.66 * 2.4 * u.terrainHeight + 0.15;
}

// Adaptive height-field ray march. Steps a fraction of the vertical gap so it
// strides through open air and slows near the surface. Uses a reduced octave
// count (detail is added back by the shading normal). Returns hit distance or -1.
//
// The big win: rays above the terrain "ceiling" are either rejected outright
// (pointing up = sky) or fast-forwarded to where they first enter the envelope,
// so the sky half of the screen costs almost nothing.
fn raymarchTerrain(ro : vec3f, rd : vec3f) -> f32 {
  let hMax = terrainCeiling();
  let tmax = 130.0;
  var t = 0.1;

  if (ro.y > hMax) {
    if (rd.y >= -0.0005) { return -1.0; }        // above everything, heading up/level
    t = (ro.y - hMax) / (-rd.y);                 // jump to the envelope entry point
    if (t > tmax) { return -1.0; }
  }

  // Track the previous (still-above-surface) sample so that, when we step below
  // the surface, we can linearly interpolate the exact crossing. That single
  // interpolation removes the concentric "onion-ring" banding that a coarse
  // fixed step floor otherwise produces on near-flat grazing ground.
  var tPrev = t;
  var gPrev = (ro + rd * t).y - terrainH((ro + rd * t).xz, 2);

  for (var i = 0; i < 96; i = i + 1) {
    t += max(0.5 * max(gPrev, 0.0), 0.028 * t);
    if (t > tmax) { break; }
    let p = ro + rd * t;
    if (p.y > hMax && rd.y > 0.0) { break; }     // climbed back out into the sky
    let g = p.y - terrainH(p.xz, 2);             // coarse silhouette; normal adds detail
    if (g < 0.0) {
      // Crossed between tPrev (above) and t (below): interpolate.
      return mix(tPrev, t, gPrev / (gPrev - g));
    }
    tPrev = t;
    gPrev = g;
  }
  return -1.0;
}

// Cheap soft shadow by marching toward the sun (low octave count, few steps).
fn softShadow(ro : vec3f, rd : vec3f) -> f32 {
  let hMax = terrainCeiling();
  var res = 1.0;
  var t = 0.25;
  for (var i = 0; i < 12; i = i + 1) {
    let p = ro + rd * t;
    if (p.y > hMax) { break; }                   // out of the envelope -> fully lit
    let gap = p.y - terrainH(p.xz, 2);
    res = min(res, 11.0 * gap / t);
    if (res < 0.02) { break; }
    t += clamp(gap, 0.5, 4.5);
    if (t > 38.0) { break; }
  }
  return clamp(res, 0.0, 1.0);
}

// Rotate an RGB colour around the (1,1,1) luminance axis (a hue shift).
fn hueRotate(c : vec3f, a : f32) -> vec3f {
  let k = vec3f(0.57735027);
  let ca = cos(a);
  return c * ca + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - ca);
}

// Glowing mineral veins: thin ridges of a domain-warped noise field, clustered
// into regions by a low-frequency mask. The pattern shifts with the seed, and
// the emission hue is rotated by the seed so different worlds glow differently.
fn mineralEmission(xz : vec2f) -> vec3f {
  if (u.mineralGlow <= 0.001) { return vec3f(0.0); }
  var vc = xz * 0.16 + seedOffset();
  let vw = vec2f(fbm2(vc + 1.3, 2), fbm2(vc + 7.7, 2));
  let vn = fbm2(vc + (vw - 0.5) * 1.6, 3);
  let vein = pow(clamp(1.0 - abs(vn - 0.5) * 2.0, 0.0, 1.0), 9.0);
  let cluster = smoothstep(0.42, 0.72, fbm2(xz * 0.03 + 2.0, 2));
  // Bounded, seed-varied hue shift (~±20deg) so veins stay in-family per preset
  // yet still change colour when the seed changes.
  let hshift = (fract(sin(u.seed * 12.9898) * 43758.545) - 0.5) * 0.7;
  let hue = hueRotate(u.mineralColor, hshift);
  return hue * vein * cluster * u.mineralGlow * 1.6;
}

// ---------------------------------------------------------------------------
// Terrain shading: albedo by altitude/slope, biome hue tinting, sun + sky
// lighting with soft shadows, specular, and glowing mineral emission.
// ---------------------------------------------------------------------------
fn shadeTerrain(pos : vec3f, n : vec3f, rd : vec3f, sunDir : vec3f, dist : f32) -> vec3f {
  let amp = 2.4 * u.terrainHeight;
  let height01 = clamp(pos.y / amp + 0.4, 0.0, 1.0);
  let slope = 1.0 - n.y; // 0 flat .. 1 vertical

  // Low colour dominates; the high colour (snow / lighter rock) appears only on
  // the upper slopes, so "green hills with snowy peaks" reads correctly.
  var albedo = mix(u.terrainLow, u.terrainHigh, smoothstep(0.68, 0.95, height01));
  albedo = mix(albedo, u.terrainLow * 0.55, smoothstep(0.35, 0.75, slope));

  // Biome regions: large-scale hue drift so the surface isn't uniform.
  let biome = fbm2(pos.xz * 0.02 + 17.0, 3);
  albedo = hueRotate(albedo, (biome - 0.5) * 0.35);

  // Lighting.
  let dif = clamp(dot(n, sunDir), 0.0, 1.0);
  let sh = softShadow(pos + n * 0.03, sunDir);
  let skyLight = clamp(0.5 + 0.5 * n.y, 0.0, 1.0);
  let backDir = normalize(vec3f(-sunDir.x, 0.0, -sunDir.z));
  let bounce = clamp(dot(n, backDir), 0.0, 1.0) * 0.25;

  var col = albedo * (
    dif * sh * u.sunColor * 2.4 +
    skyLight * u.ambient * u.skyLow * 1.5 +
    bounce * u.fogColor * 0.6 +
    0.05
  );

  // Specular glint.
  let hv = normalize(sunDir - rd);
  let spec = pow(clamp(dot(n, hv), 0.0, 1.0), 22.0) * u.specularity * sh * dif;
  col += u.sunColor * spec;

  // Glowing minerals (emissive, so unaffected by shadow).
  col += mineralEmission(pos.xz);

  return col;
}

// ---------------------------------------------------------------------------
// Low-altitude liquid: an intersected horizontal plane at u.liquidLevel that
// floods the basins (whichever of terrain/plane the ray meets first wins).
// ---------------------------------------------------------------------------
fn liquidNormal(xz : vec2f, t : f32, amp : f32) -> vec3f {
  let e = 0.22;
  let f = 0.7;
  let ph = vec2f(t * 0.25, -t * 0.18);
  let h0 = vnoise(xz * f + ph) + 0.5 * vnoise(xz * f * 2.1 + ph * 1.7);
  let hx = vnoise((xz + vec2f(e, 0.0)) * f + ph) + 0.5 * vnoise((xz + vec2f(e, 0.0)) * f * 2.1 + ph * 1.7);
  let hz = vnoise((xz + vec2f(0.0, e)) * f + ph) + 0.5 * vnoise((xz + vec2f(0.0, e)) * f * 2.1 + ph * 1.7);
  return normalize(vec3f((h0 - hx) * amp, e, (h0 - hz) * amp));
}

fn shadeLiquid(pos : vec3f, rd : vec3f, sunDir : vec3f, t : f32) -> vec3f {
  let lt = u.liquidType; // 0 water, 1 mercury, 2 lava

  var rippleAmp = 1.1;
  var reflectK = u.liquidReflect;
  if (lt > 1.5) {
    rippleAmp = 0.55; // lava: slow thick surface
  } else if (lt > 0.5) {
    rippleAmp = 0.28; // mercury: near-mirror
    reflectK = max(reflectK, 0.92);
  }

  let n = liquidNormal(pos.xz, t, rippleAmp);
  let rdn = reflect(rd, n);
  let reflCol = skyColor(rdn, sunDir, t) * 0.8; // reflect the sky, slightly dimmed
  let fres = pow(1.0 - clamp(dot(-rd, n), 0.0, 1.0), 5.0);
  // Sharp sun glitter path across the surface.
  let glint = pow(clamp(dot(rdn, sunDir), 0.0, 1.0), 220.0);

  var col : vec3f;
  if (lt > 1.5) {
    // Lava: emissive glowing cracks + slow flow, little reflection. Bias the
    // base toward red so bright areas glow orange rather than washing to yellow;
    // only the very hottest cracks push toward yellow-white.
    let flow = fbm2(pos.xz * 0.22 + vec2f(t * 0.05, 0.0), 3);
    let crack = pow(clamp(1.0 - abs(fbm2(pos.xz * 0.45 + seedOffset(), 3) - 0.5) * 2.0, 0.0, 1.0), 3.0);
    let cool = u.liquidColor * vec3f(0.5, 0.3, 0.28);
    let hot = u.liquidColor * vec3f(1.5, 1.0, 0.42);
    col = mix(cool, hot, clamp(flow * 0.6 + crack, 0.0, 1.0));
    // Dark cooled crust drifting on the surface breaks up the flat glow.
    let crust = smoothstep(0.62, 0.72, fbm2(pos.xz * 0.12 + vec2f(t * 0.02, 0.0), 3));
    col = mix(col, u.liquidColor * 0.12, crust);
    col += u.sunColor * glint * 0.25;
    col += reflCol * fres * 0.12;
  } else if (lt > 0.5) {
    // Mercury: near-mirror. Reflection dominates, faint metallic tint underneath.
    let refl = clamp(mix(0.55, 1.0, fres) * reflectK, 0.0, 1.0);
    col = mix(u.liquidColor * 0.5, reflCol, refl);
    col += u.sunColor * glint * 1.2;
  } else {
    // Water: deep base tint, sky reflection mostly at grazing angles (Fresnel).
    let refl = clamp(mix(0.10, 0.85, fres) * reflectK, 0.0, 1.0);
    col = mix(u.liquidColor * 0.75, reflCol, refl);
    col *= mix(0.72, 1.0, fres); // darker looking straight down into the deep
    col += u.sunColor * glint * (0.5 + 0.7 * reflectK);
  }
  return col;
}

// ---------------------------------------------------------------------------
// Tonemap + display encode.
// ---------------------------------------------------------------------------
fn aces(x : vec3f) -> vec3f {
  let a = 2.51; let b = 0.03; let c = 2.43; let d = 0.59; let e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), vec3f(0.0), vec3f(1.0));
}

// ---------------------------------------------------------------------------
// Vertex + fragment entry points.
// ---------------------------------------------------------------------------
@vertex
fn vs_main(@builtin(vertex_index) vid : u32) -> @builtin(position) vec4f {
  var p = array<vec2f, 3>(
    vec2f(-1.0, -1.0),
    vec2f( 3.0, -1.0),
    vec2f(-1.0,  3.0),
  );
  return vec4f(p[vid], 0.0, 1.0);
}

@fragment
fn fs_main(@builtin(position) frag_coord : vec4f) -> @location(0) vec4f {
  let t = u.time;
  let ro = u.camPos;
  let rd = rayDir(frag_coord.xy);
  let sunDir = sunDirection();

  let skyCol = skyColor(rd, sunDir, t);
  var col = skyCol;

  let td = raymarchTerrain(ro, rd);
  let hitTerrain = td > 0.0;

  // Liquid plane intersection (only meaningful when looking down from above it).
  var wd = -1.0;
  if (rd.y < -0.0001 && ro.y > u.liquidLevel) {
    wd = (ro.y - u.liquidLevel) / (-rd.y);
  }
  let hitLiquid = wd > 0.0 && wd < 130.0 && (!hitTerrain || wd < td);

  if (hitLiquid) {
    let pos = ro + rd * wd;
    col = shadeLiquid(pos, rd, sunDir, t);
    let fog = 1.0 - exp(-wd * 0.013 * u.fogAmount);
    col = mix(col, skyCol, clamp(fog, 0.0, 1.0));
  } else if (hitTerrain) {
    let pos = ro + rd * td;
    let n = terrainNormal(pos.xz, td);
    col = shadeTerrain(pos, n, rd, sunDir, td);

    // Distance fog: terrain dissolves into the sky at the horizon.
    let fog = 1.0 - exp(-td * 0.013 * u.fogAmount);
    col = mix(col, skyCol, clamp(fog, 0.0, 1.0));
  }

  // Tonemap + gamma (target is a non-sRGB format, so encode manually).
  col *= 1.1; // exposure
  col = aces(col);
  col = pow(col, vec3f(1.0 / 2.2));
  return vec4f(col, 1.0);
}
