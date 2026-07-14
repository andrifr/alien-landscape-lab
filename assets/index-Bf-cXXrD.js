var ce=Object.defineProperty;var ue=(n,e,t)=>e in n?ce(n,e,{enumerable:!0,configurable:!0,writable:!0,value:t}):n[e]=t;var c=(n,e,t)=>ue(n,typeof e!="symbol"?e+"":e,t);(function(){const e=document.createElement("link").relList;if(e&&e.supports&&e.supports("modulepreload"))return;for(const i of document.querySelectorAll('link[rel="modulepreload"]'))r(i);new MutationObserver(i=>{for(const a of i)if(a.type==="childList")for(const s of a.addedNodes)s.tagName==="LINK"&&s.rel==="modulepreload"&&r(s)}).observe(document,{childList:!0,subtree:!0});function t(i){const a={};return i.integrity&&(a.integrity=i.integrity),i.referrerPolicy&&(a.referrerPolicy=i.referrerPolicy),i.crossOrigin==="use-credentials"?a.credentials="include":i.crossOrigin==="anonymous"?a.credentials="omit":a.credentials="same-origin",a}function r(i){if(i.ep)return;i.ep=!0;const a=t(i);fetch(i.href,a)}})();class k extends Error{constructor(t,r=""){super(t);c(this,"detail");this.name="FatalError",this.detail=r}}function F(n,e=""){const t=document.getElementById("error-overlay"),r=document.getElementById("error-message"),i=document.getElementById("error-detail");r&&(r.textContent=n),i&&(i.textContent=e,i.hidden=e.trim().length===0),t&&(t.hidden=!1),console.error("[Alien Landscape Lab] FATAL:",n,e?`
${e}`:"")}async function de(n,e={}){if(!("gpu"in navigator)||!navigator.gpu)throw new k("WebGPU is not available in this browser.",'navigator.gpu is undefined. Use a recent Chrome/Edge (desktop) build, or enable the "Unsafe WebGPU" flag at chrome://flags.');let t=null;try{t=await navigator.gpu.requestAdapter({powerPreference:"high-performance"})}catch(s){throw new k("Failed to request a GPU adapter.",String(s))}if(t||(t=await navigator.gpu.requestAdapter()),!t)throw new k("No suitable GPU adapter was found.","The browser exposes WebGPU but could not provide an adapter. This usually means the GPU is blocklisted or hardware acceleration is disabled.");pe(t);let r;try{r=await t.requestDevice({label:"alien-landscape-device"})}catch(s){throw new k("Failed to create a GPU device.",String(s))}if(!r)throw new k("No GPU device available.","adapter.requestDevice() returned null.");r.addEventListener("uncapturederror",s=>{console.error("[WebGPU] Uncaptured error:",s.error.message)}),r.lost.then(s=>{var u;s.reason!=="destroyed"&&(console.warn("[WebGPU] Device lost:",s.reason,s.message),(u=e.onDeviceLost)==null||u.call(e,s))});const i=n.getContext("webgpu");if(!i)throw new k("Could not get a WebGPU canvas context.",'canvas.getContext("webgpu") returned null.');const a=navigator.gpu.getPreferredCanvasFormat();return i.configure({device:r,format:a,alphaMode:"opaque"}),console.log("%c[Alien Landscape Lab] WebGPU ready","color:#7fd0ff;font-weight:bold",`
  preferred format : ${a}`,`
  max texture dim  : ${r.limits.maxTextureDimension2D}`,`
  max buffer size  : ${r.limits.maxBufferSize}`),{adapter:t,device:r,canvas:n,context:i,format:a}}function pe(n){const e=n.info;e&&console.log("%c[WebGPU] Adapter","color:#9fe6a0",`
  vendor       : ${e.vendor||"(unknown)"}`,`
  architecture : ${e.architecture||"(unknown)"}`,`
  device       : ${e.device||"(unknown)"}`,`
  description  : ${e.description||"(unknown)"}`);const t=[...n.features].join(", ")||"(none)";console.log("[WebGPU] Adapter features:",t)}async function fe(n,e,t){const r=n.createShaderModule({code:e,label:t});if(typeof r.getCompilationInfo=="function"){const i=await r.getCompilationInfo();if(i.messages.length>0){const a=i.messages.map(he.bind(null,e)),s=i.messages.some(v=>v.type==="error"),u=a.join(`
`);if(s)throw console.error(`[WGSL] Compilation errors in "${t}":
${u}`),new k(`Shader "${t}" failed to compile.`,u);console.warn(`[WGSL] Compilation messages in "${t}":
${u}`)}else console.log(`%c[WGSL] "${t}" compiled cleanly`,"color:#9fe6a0")}return r}function he(n,e){const r=n.split(`
`)[e.lineNum-1]??"",i=e.linePos>0?" ".repeat(Math.max(0,e.linePos-1))+"^":"";return`${e.type.toUpperCase()} [line ${e.lineNum}:${e.linePos}] ${e.message}
`+(r?`  ${r}
  ${i}`:"")}const te=52,me=te*4;function x(n,e,t){const r=e*4;n[r]=t[0],n[r+1]=t[1],n[r+2]=t[2]}function ge(n,e){const{params:t,palette:r,extras:i,camera:a}=e;n[0]=e.width,n[1]=e.height,n[2]=e.time,n[3]=t.seed,n[4]=a.pos[0],n[5]=a.pos[1],n[6]=a.pos[2],n[7]=a.yaw,n[8]=a.pitch,n[9]=a.fov,n[10]=t.terrainHeight,n[11]=t.terrainRoughness,n[12]=t.domainWarp,n[13]=t.liquidLevel,n[14]=t.liquidType,n[15]=t.fogAmount,n[16]=t.atmosphere,n[17]=t.sunAzimuth,n[18]=t.sunElevation,n[19]=t.travelSpeed,x(n,5,r.skyLow),n[23]=i.skyIntensity,x(n,6,r.skyHigh),n[27]=i.starDensity,x(n,7,r.sunColor),n[31]=i.sunSize,x(n,8,r.terrainLow),n[35]=i.specularity,x(n,9,r.terrainHigh),n[39]=i.mineralGlow,x(n,10,r.liquidColor),n[43]=i.liquidReflect,x(n,11,r.mineralColor),n[47]=i.hazeStrength,x(n,12,r.fogColor),n[51]=i.ambient}const ve=`// ============================================================================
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
`;class ye{constructor(e){c(this,"gpu");c(this,"pipeline");c(this,"uniformBuffer");c(this,"bindGroup");c(this,"uniformData",new Float32Array(te));this.gpu=e}async init(){const{device:e,format:t}=this.gpu,r=await fe(e,ve,"scene.wgsl");this.uniformBuffer=e.createBuffer({label:"uniforms",size:me,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),this.pipeline=e.createRenderPipeline({label:"scene-pipeline",layout:"auto",vertex:{module:r,entryPoint:"vs_main"},fragment:{module:r,entryPoint:"fs_main",targets:[{format:t}]},primitive:{topology:"triangle-list"}}),this.bindGroup=e.createBindGroup({label:"scene-bindgroup",layout:this.pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.uniformBuffer}}]})}render(e){const{device:t,context:r}=this.gpu;ge(this.uniformData,e),t.queue.writeBuffer(this.uniformBuffer,0,this.uniformData);const i=t.createCommandEncoder(),a=i.beginRenderPass({colorAttachments:[{view:r.getCurrentTexture().createView(),clearValue:{r:0,g:0,b:0,a:1},loadOp:"clear",storeOp:"store"}]});a.setPipeline(this.pipeline),a.setBindGroup(0,this.bindGroup),a.draw(3),a.end(),t.queue.submit([i.finish()])}}const N=[0,3,0],_=0,j=-.22;class we{constructor(){c(this,"pos",[...N]);c(this,"yaw",_);c(this,"pitch",j);c(this,"fov",1.15);c(this,"paused",!1);c(this,"swayPhase",0)}reset(){this.pos=[...N],this.yaw=_,this.pitch=j,this.swayPhase=0}update(e,t){if(this.paused)return;e=Math.min(e,.05);const r=t.travelSpeed,i=Math.sin(this.yaw),a=Math.cos(this.yaw);this.pos[0]+=i*r*e,this.pos[2]+=a*r*e,this.swayPhase+=e*.18;const s=[a,-i],u=Math.cos(this.swayPhase)*r*.4;this.pos[0]+=s[0]*u*e,this.pos[2]+=s[1]*u*e}applyDrag(e,t){this.yaw+=e*.004,this.pitch=be(this.pitch-t*.004,-1.3,.6)}}function be(n,e,t){return Math.min(t,Math.max(e,n))}const d={water:0,mercury:1,lava:2};function re(n){let e=n>>>0;return function(){e|=0,e=e+1831565813|0;let t=Math.imul(e^e>>>15,1|e);return t=t+Math.imul(t^t>>>7,61|t)^t,((t^t>>>14)>>>0)/4294967296}}function L(n,e,t){n=(n%1+1)%1;const r=Math.floor(n*6),i=n*6-r,a=t*(1-e),s=t*(1-i*e),u=t*(1-(1-i)*e);switch(r%6){case 0:return[t,u,a];case 1:return[s,t,a];case 2:return[a,t,u];case 3:return[a,s,t];case 4:return[u,a,t];default:return[t,a,s]}}const W=[{id:"methane",name:"Frozen Methane Moon",palette:{skyLow:[.45,.6,.74],skyHigh:[.09,.17,.35],sunColor:[.9,.95,1],terrainLow:[.22,.34,.48],terrainHigh:[.86,.92,.99],liquidColor:[.24,.46,.55],mineralColor:[.45,.85,1],fogColor:[.5,.64,.8]},extras:{skyIntensity:.95,starDensity:.35,sunSize:.7,specularity:.5,mineralGlow:.25,liquidReflect:.75,hazeStrength:.7,ambient:.4},defaults:{seed:1207,terrainHeight:.9,terrainRoughness:.45,domainWarp:.3,liquidLevel:-.18,liquidType:d.water,fogAmount:.7,atmosphere:.7,sunAzimuth:2.1,sunElevation:.32,travelSpeed:.6}},{id:"volcanic",name:"Volcanic World",palette:{skyLow:[.35,.09,.05],skyHigh:[.05,.02,.04],sunColor:[1,.5,.2],terrainLow:[.12,.06,.06],terrainHigh:[.32,.17,.14],liquidColor:[1,.26,.04],mineralColor:[1,.28,.05],fogColor:[.3,.1,.07]},extras:{skyIntensity:.75,starDensity:.15,sunSize:1.1,specularity:.2,mineralGlow:.95,liquidReflect:.25,hazeStrength:1.2,ambient:.3},defaults:{seed:66,terrainHeight:1.25,terrainRoughness:.62,domainWarp:.7,liquidLevel:-.05,liquidType:d.lava,fogAmount:1.3,atmosphere:1.2,sunAzimuth:.7,sunElevation:.12,travelSpeed:.7}},{id:"purple-ocean",name:"Purple Ocean Planet",palette:{skyLow:[.42,.2,.55],skyHigh:[.1,.05,.22],sunColor:[1,.78,.9],terrainLow:[.2,.12,.28],terrainHigh:[.55,.42,.62],liquidColor:[.35,.12,.55],mineralColor:[.35,.95,.85],fogColor:[.34,.18,.46]},extras:{skyIntensity:1,starDensity:.3,sunSize:.8,specularity:.6,mineralGlow:.7,liquidReflect:.85,hazeStrength:1,ambient:.5},defaults:{seed:903,terrainHeight:.8,terrainRoughness:.5,domainWarp:.5,liquidLevel:.12,liquidType:d.water,fogAmount:1,atmosphere:1.1,sunAzimuth:3.6,sunElevation:.22,travelSpeed:.55}},{id:"desert-red-giant",name:"Desert Under a Red Giant",palette:{skyLow:[.85,.45,.24],skyHigh:[.35,.14,.12],sunColor:[1,.3,.16],terrainLow:[.52,.3,.16],terrainHigh:[.82,.62,.38],liquidColor:[.55,.52,.5],mineralColor:[.9,.7,.3],fogColor:[.72,.42,.26]},extras:{skyIntensity:.95,starDensity:.1,sunSize:2,specularity:.5,mineralGlow:.4,liquidReflect:.9,hazeStrength:1.1,ambient:.55},defaults:{seed:411,terrainHeight:1,terrainRoughness:.55,domainWarp:.35,liquidLevel:-.35,liquidType:d.mercury,fogAmount:.9,atmosphere:1,sunAzimuth:4.4,sunElevation:.08,travelSpeed:.65}},{id:"bioluminescent",name:"Bioluminescent Mineral World",palette:{skyLow:[.04,.1,.14],skyHigh:[.01,.03,.06],sunColor:[.5,.75,.85],terrainLow:[.03,.07,.09],terrainHigh:[.1,.18,.22],liquidColor:[.02,.1,.12],mineralColor:[.2,1,.65],fogColor:[.03,.09,.12]},extras:{skyIntensity:.5,starDensity:.85,sunSize:.6,specularity:.4,mineralGlow:2.2,liquidReflect:.6,hazeStrength:.9,ambient:.25},defaults:{seed:7777,terrainHeight:1.1,terrainRoughness:.6,domainWarp:.9,liquidLevel:-.02,liquidType:d.water,fogAmount:1.15,atmosphere:1,sunAzimuth:1.2,sunElevation:.18,travelSpeed:.5}},{id:"earthlike",name:"Earth-like World",palette:{skyLow:[.62,.76,.92],skyHigh:[.2,.42,.78],sunColor:[1,.96,.86],terrainLow:[.15,.38,.11],terrainHigh:[.85,.87,.9],liquidColor:[.04,.2,.42],mineralColor:[.45,.55,.4],fogColor:[.68,.8,.92]},extras:{skyIntensity:1,starDensity:.06,sunSize:.8,specularity:.55,mineralGlow:.12,liquidReflect:.85,hazeStrength:1,ambient:.55},defaults:{seed:42,terrainHeight:1,terrainRoughness:.52,domainWarp:.3,liquidLevel:-.12,liquidType:d.water,fogAmount:.85,atmosphere:1,sunAzimuth:.5,sunElevation:.55,travelSpeed:.5}}];function B(n){return W.find(e=>e.id===n)}function xe(n){const e=B(n.preset);return e?{palette:e.palette,extras:e.extras}:Le(n.seed)}function Le(n){const e=re(n^2654435769),t=e(),r=(t+.33+e()*.2)%1,i=(t+.5+e()*.3)%1,s=e()>.5?.18+e()*.2:.5+e()*.4,u={skyLow:L(t,.4+e()*.4,s+.25),skyHigh:L((t+.05)%1,.5+e()*.4,Math.max(.05,s-.25)),sunColor:L((t+e()*.1)%1,.3+e()*.4,1),terrainLow:L(r,.3+e()*.4,.15+e()*.2),terrainHigh:L(r,.2+e()*.35,.5+e()*.4),liquidColor:L((r+.1)%1,.5+e()*.4,.3+e()*.4),mineralColor:L(i,.7+e()*.3,.9+e()*.1),fogColor:L(t,.3+e()*.3,s+.1)},v={skyIntensity:.7+e()*.5,starDensity:e()*.7,sunSize:.6+e()*1.4,specularity:.2+e()*.6,mineralGlow:.4+e()*1.6,liquidReflect:.4+e()*.5,hazeStrength:.7+e()*.6,ambient:.3+e()*.3};return{palette:u,extras:v}}function U(){const n=W[2];return{...n.defaults,preset:n.id}}function ke(n){const e=B(n);return e?{...e.defaults,preset:n}:U()}const Ce={terrainHeight:[.2,2],terrainRoughness:[0,1],domainWarp:[0,2],liquidLevel:[-1,1],fogAmount:[0,2.5],atmosphere:[0,2],sunAzimuth:[0,Math.PI*2],sunElevation:[-.15,1.3],travelSpeed:[0,3]};function w(n,e){const t=Ce[e];return!t||!Number.isFinite(n)?t?t[0]:0:Math.min(t[1],Math.max(t[0],n))}function Se(n){const e=[d.water,d.mercury,d.lava].includes(n.liquidType)?n.liquidType:d.water,t=n.preset==="random"||B(n.preset)!==void 0;return{seed:Number.isFinite(n.seed)?Math.floor(n.seed):1,terrainHeight:w(n.terrainHeight,"terrainHeight"),terrainRoughness:w(n.terrainRoughness,"terrainRoughness"),domainWarp:w(n.domainWarp,"domainWarp"),liquidLevel:w(n.liquidLevel,"liquidLevel"),liquidType:e,fogAmount:w(n.fogAmount,"fogAmount"),atmosphere:w(n.atmosphere,"atmosphere"),sunAzimuth:w(n.sunAzimuth,"sunAzimuth"),sunElevation:w(n.sunElevation,"sunElevation"),travelSpeed:w(n.travelSpeed,"travelSpeed"),preset:t?n.preset:"custom"}}function ze(n){var e;return n==="random"?"Random Planet":n==="custom"?"Custom":((e=B(n))==null?void 0:e.name)??"Custom"}const qe=[d.water,d.mercury,d.lava];function Pe(n){const e=re(n);return{seed:n,terrainHeight:.6+e()*1.1,terrainRoughness:.35+e()*.5,domainWarp:e()*1,liquidLevel:-.4+e()*.6,liquidType:qe[Math.floor(e()*3)],fogAmount:.7+e()*.9,atmosphere:.7+e()*.9,sunAzimuth:e()*Math.PI*2,sunElevation:.03+e()*.6,travelSpeed:.4+e()*.6,preset:"random"}}const Y=[{key:"terrainHeight",label:"Terrain height",min:.2,max:2,step:.01},{key:"terrainRoughness",label:"Terrain roughness",min:0,max:1,step:.01},{key:"domainWarp",label:"Domain warping",min:0,max:2,step:.01},{key:"liquidLevel",label:"Liquid level",min:-1,max:1,step:.01},{key:"fogAmount",label:"Fog amount",min:0,max:2.5,step:.01},{key:"atmosphere",label:"Atmosphere density",min:0,max:2,step:.01},{key:"sunAzimuth",label:"Sun direction",min:0,max:6.2832,step:.01},{key:"sunElevation",label:"Sun height",min:-.15,max:1.3,step:.01},{key:"travelSpeed",label:"Travel speed",min:0,max:3,step:.01}],V=[{type:d.water,label:"Water"},{type:d.mercury,label:"Mercury"},{type:d.lava,label:"Lava"}];function l(n,e,t){const r=document.createElement(n);return e&&(r.className=e),t!==void 0&&(r.textContent=t),r}class Ee{constructor(e,t,r){c(this,"root");c(this,"params");c(this,"camera");c(this,"cb");c(this,"sliderInputs",new Map);c(this,"sliderValues",new Map);c(this,"seedInput");c(this,"liquidButtons",[]);c(this,"presetButtons",new Map);c(this,"pauseBtn");c(this,"body");c(this,"collapsed",!1);this.params=e,this.camera=t,this.cb=r,this.root=this.build(),this.sync()}build(){const e=l("div","panel"),t=l("div","panel-header"),r=l("div","panel-title","Alien Landscape Lab"),i=l("button","icon-btn","▾");i.title="Collapse / expand controls",i.addEventListener("click",()=>{this.collapsed=!this.collapsed,this.body.classList.toggle("collapsed",this.collapsed),i.textContent=this.collapsed?"▸":"▾"}),t.append(r,i),e.append(t);const a=l("div","panel-body");this.body=a,e.append(a),a.append(l("div","section-label","Planet presets"));const s=l("div","preset-grid");for(const p of W){const b=l("button","preset-btn",p.name);b.addEventListener("click",()=>this.cb.onPreset(p.id)),this.presetButtons.set(p.id,b),s.append(b)}a.append(s);const u=l("div","row"),v=l("button","btn primary","🎲 Random Planet");v.addEventListener("click",()=>this.cb.onRandom()),u.append(v),a.append(u);const R=l("div","row seed-row");R.append(l("label","inline-label","Seed"));const f=l("input","seed-input");f.type="number",f.min="0",f.step="1",f.addEventListener("change",()=>{const p=Math.max(0,Math.floor(Number(f.value)||0));this.params.seed=p,this.cb.onParamChange()}),f.addEventListener("wheel",p=>p.preventDefault(),{passive:!1}),this.seedInput=f,R.append(f),a.append(R),a.append(l("div","section-label","Liquid type"));const C=l("div","segmented");for(const{type:p,label:b}of V){const E=l("button","seg-btn",b);E.addEventListener("click",()=>{this.params.liquidType=p,this.updateLiquidButtons(),this.cb.onParamChange()}),this.liquidButtons.push(E),C.append(E)}a.append(C),a.append(l("div","section-label","Fine tuning"));for(const p of Y)a.append(this.buildSlider(p));a.append(l("div","section-label","Camera & output"));const h=l("div","row");this.pauseBtn=l("button","btn","Pause"),this.pauseBtn.addEventListener("click",()=>this.cb.onTogglePause());const S=l("button","btn","Reset Camera");S.addEventListener("click",()=>this.cb.onResetCamera()),h.append(this.pauseBtn,S),a.append(h);const z=l("div","row"),q=l("button","btn","Reset Defaults");q.addEventListener("click",()=>this.cb.onResetDefaults());const D=l("button","btn","Full Screen");D.addEventListener("click",()=>this.cb.onFullscreen()),z.append(q,D),a.append(z);const P=l("div","row"),A=l("button","btn","📷 Screenshot");A.addEventListener("click",()=>this.cb.onScreenshot());const T=l("button","btn","🔗 Copy Link");T.addEventListener("click",()=>this.copyLink(T)),P.append(A,T),a.append(P);const M=l("div","hint","Drag to look · Wheel to change speed");return a.append(M),e}buildSlider(e){const t=l("div","slider"),r=l("div","slider-top");r.append(l("span","slider-label",e.label));const i=l("span","slider-value","");r.append(i),t.append(r);const a=l("input","");return a.type="range",a.min=String(e.min),a.max=String(e.max),a.step=String(e.step),a.addEventListener("input",()=>{const s=Number(a.value);this.params[e.key]=s,this.setSliderValueText(e.key,s),this.cb.onParamChange()}),t.append(a),this.sliderInputs.set(e.key,a),this.sliderValues.set(e.key,i),t}setSliderValueText(e,t){const r=this.sliderValues.get(e);r&&(r.textContent=t.toFixed(2))}updateLiquidButtons(){this.liquidButtons.forEach((e,t)=>{e.classList.toggle("active",V[t].type===this.params.liquidType)})}updatePresetButtons(){for(const[e,t]of this.presetButtons)t.classList.toggle("active",e===this.params.preset)}async copyLink(e){const t=this.cb.getShareLink();try{await navigator.clipboard.writeText(t);const r=e.textContent;e.textContent="✓ Copied!",setTimeout(()=>e.textContent=r,1400)}catch{window.prompt("Copy this planet link:",t)}}sync(){for(const e of Y){const t=this.sliderInputs.get(e.key),r=this.params[e.key];t&&(t.value=String(r)),this.setSliderValueText(e.key,r)}this.seedInput.value=String(this.params.seed),this.updateLiquidButtons(),this.updatePresetButtons(),this.setPaused(this.camera.paused)}setPaused(e){this.pauseBtn.textContent=e?"Resume":"Pause",this.pauseBtn.classList.toggle("active",e)}}const ie={s:"seed",p:"preset",th:"terrainHeight",tr:"terrainRoughness",dw:"domainWarp",ll:"liquidLevel",lt:"liquidType",fg:"fogAmount",at:"atmosphere",sa:"sunAzimuth",se:"sunElevation",sp:"travelSpeed"};function Re(n){return Math.round(n*1e4)/1e4}function ae(n){const e=new URLSearchParams;for(const[t,r]of Object.entries(ie)){const i=n[r];typeof i=="number"?e.set(t,String(Re(i))):e.set(t,String(i))}return e.toString()}function K(){const n=window.location.hash.replace(/^#/,"");if(!n)return null;const e=new URLSearchParams(n);if(![...e.keys()].length)return null;const r={...U()};for(const[i,a]of Object.entries(ie)){const s=e.get(i);s!==null&&(a==="preset"?r.preset=s:a==="liquidType"?r.liquidType=Number(s):r[a]=Number(s))}return Se(r)}function X(n){const e="#"+ae(n);history.replaceState(null,"",e)}function De(n){const{origin:e,pathname:t}=window.location;return`${e}${t}#${ae(n)}`}function Ae(n,e){n.toBlob(t=>{if(!t){console.warn("[screenshot] canvas.toBlob returned null — capture failed.");return}const r=URL.createObjectURL(t),i=document.createElement("a");i.href=r,i.download=e,document.body.appendChild(i),i.click(),i.remove(),setTimeout(()=>URL.revokeObjectURL(r),2e3),console.log(`[screenshot] saved ${e} (${n.width}x${n.height})`)},"image/png")}function Te(n,e){return`alien-${e&&e!=="custom"?e:"planet"}-seed${n}.png`}const m=document.getElementById("scene");let g=.7;const Q=1e6,J=.5,Z=1;function I(n){const e=Math.min(window.devicePixelRatio||1,2);let t=Math.max(1,Math.floor(window.innerWidth*e*g)),r=Math.max(1,Math.floor(window.innerHeight*e*g));const i=t*r;if(i>Q){const s=Math.sqrt(Q/i);t=Math.max(1,Math.floor(t*s)),r=Math.max(1,Math.floor(r*s))}const a=n.device.limits.maxTextureDimension2D;m.width=Math.min(t,a),m.height=Math.min(r,a)}async function Me(){const n=K()??U(),e=new we;let t;try{t=await de(m,{onDeviceLost:o=>{F("The GPU device was lost.",`reason: ${o.reason||"unknown"}
${o.message}

This can happen if the graphics driver reset or the tab was suspended. Reload the page to restart the simulation.`)}})}catch(o){ne(o);return}const r=new ye(t);try{await r.init()}catch(o){ne(o);return}I(t),window.addEventListener("resize",()=>I(t));const i=document.getElementById("hud-fps"),a=document.getElementById("hud-seed"),s=document.getElementById("hud-preset");function u(){a&&(a.textContent=String(n.seed)),s&&(s.textContent=ze(n.preset))}let v=0;function R(){clearTimeout(v),v=window.setTimeout(()=>X(n),250)}function f(){u(),R()}let C=!1;const h=new Ee(n,e,{onParamChange:()=>f(),onPreset:o=>{Object.assign(n,ke(o)),h.sync(),f()},onRandom:()=>{const o=Math.floor(Math.random()*1e6);Object.assign(n,Pe(o)),h.sync(),f()},onResetDefaults:()=>{Object.assign(n,U()),e.reset(),h.sync(),f()},onResetCamera:()=>e.reset(),onTogglePause:()=>{e.paused=!e.paused,h.setPaused(e.paused)},onScreenshot:()=>{C=!0},onFullscreen:ee,getShareLink:()=>De(n)});document.body.appendChild(h.root);let S=!1,z=0,q=0;m.addEventListener("pointerdown",o=>{S=!0,z=o.clientX,q=o.clientY,m.setPointerCapture(o.pointerId)}),m.addEventListener("pointermove",o=>{S&&(e.applyDrag(o.clientX-z,o.clientY-q),z=o.clientX,q=o.clientY)});const D=()=>{S=!1};m.addEventListener("pointerup",D),m.addEventListener("pointercancel",D),m.addEventListener("wheel",o=>{o.preventDefault();const y=Math.exp(-o.deltaY*.001);n.travelSpeed=He(n.travelSpeed*y,0,3),h.sync(),f()},{passive:!1}),window.addEventListener("hashchange",()=>{const o=K();o&&(Object.assign(n,o),h.sync(),u())}),window.addEventListener("keydown",o=>{var y;o.target instanceof HTMLInputElement||(o.code==="Space"?(o.preventDefault(),e.paused=!e.paused,h.setPaused(e.paused)):o.key==="f"?ee():o.key==="r"&&((y=h.root.querySelector(".btn.primary"))==null||y.click()))});let P=60,A=0;function T(o,y){if(o-A<900)return;const H=g;y<28&&g>J?g=Math.max(J,g-.08):y>42&&g<Z&&(g=Math.min(Z,g+.05)),g!==H&&(I(t),A=o)}let M=0,p=0,b=0;const E=performance.now();let $=E;function O(o){const y=(o-E)/1e3,H=(o-$)/1e3;$=o,e.update(H,n);const{palette:se,extras:oe}=xe(n),le={params:n,palette:se,extras:oe,camera:e,time:y,width:m.width,height:m.height};if(r.render(le),C&&(C=!1,Ae(m,Te(n.seed,n.preset))),M++,p+=H,o-b>500){const G=M/p;P=P*.5+G*.5,i&&(i.textContent=G.toFixed(0),i.classList.toggle("warn",G<30)),T(o,P),M=0,p=0,b=o}requestAnimationFrame(O)}requestAnimationFrame(O),u(),X(n),window.lab={params:n,camera:e,gpu:t},console.log("%c[Alien Landscape Lab] running (stages 1-7).","color:#7fd0ff;font-weight:bold")}function ee(){var n,e,t;document.fullscreenElement?(t=document.exitFullscreen)==null||t.call(document):(e=(n=document.documentElement).requestFullscreen)==null||e.call(n).catch(r=>console.warn("Fullscreen request failed:",r))}function He(n,e,t){return Math.min(t,Math.max(e,n))}function ne(n){n instanceof k?F(n.message,n.detail):F("Unexpected error while starting WebGPU.",String(n))}Me();
