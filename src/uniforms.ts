// Uniform data packing.
//
// The layout below MUST match `struct Uniforms` in scene.wgsl. It is arranged as
// 13 consecutive vec4-sized slots (52 floats / 208 bytes) so every vec3f lands on
// a 16-byte boundary, satisfying WGSL uniform alignment rules with no guesswork.
//
//   slot  fields
//   ----  ------------------------------------------------------------------
//    0    resolution.xy | time | seed
//    1    camPos.xyz    | camYaw
//    2    camPitch | fov | terrainHeight | terrainRoughness
//    3    domainWarp | liquidLevel | liquidType | fogAmount
//    4    atmosphere | sunAzimuth | sunElevation | travelSpeed
//    5    skyLow.rgb    | skyIntensity
//    6    skyHigh.rgb   | starDensity
//    7    sunColor.rgb  | sunSize
//    8    terrainLow.rgb  | specularity
//    9    terrainHigh.rgb | mineralGlow
//   10    liquidColor.rgb | liquidReflect
//   11    mineralColor.rgb | hazeStrength
//   12    fogColor.rgb    | ambient

import type { Camera } from './camera';
import type { Extras, Palette, Params, RGB } from './params';

export const UNIFORM_FLOATS = 52;
export const UNIFORM_BYTES = UNIFORM_FLOATS * 4; // 208

function put3(a: Float32Array, slot: number, rgb: RGB): void {
  const o = slot * 4;
  a[o] = rgb[0];
  a[o + 1] = rgb[1];
  a[o + 2] = rgb[2];
}

export interface FrameState {
  params: Params;
  palette: Palette;
  extras: Extras;
  camera: Camera;
  time: number;
  width: number;
  height: number;
}

export function packUniforms(out: Float32Array, s: FrameState): void {
  const { params: p, palette: pal, extras: e, camera: cam } = s;

  // slot 0
  out[0] = s.width;
  out[1] = s.height;
  out[2] = s.time;
  out[3] = p.seed;
  // slot 1
  out[4] = cam.pos[0];
  out[5] = cam.pos[1];
  out[6] = cam.pos[2];
  out[7] = cam.yaw;
  // slot 2
  out[8] = cam.pitch;
  out[9] = cam.fov;
  out[10] = p.terrainHeight;
  out[11] = p.terrainRoughness;
  // slot 3
  out[12] = p.domainWarp;
  out[13] = p.liquidLevel;
  out[14] = p.liquidType;
  out[15] = p.fogAmount;
  // slot 4
  out[16] = p.atmosphere;
  out[17] = p.sunAzimuth;
  out[18] = p.sunElevation;
  out[19] = p.travelSpeed;
  // slots 5..12 (palette + extras)
  put3(out, 5, pal.skyLow); out[23] = e.skyIntensity;
  put3(out, 6, pal.skyHigh); out[27] = e.starDensity;
  put3(out, 7, pal.sunColor); out[31] = e.sunSize;
  put3(out, 8, pal.terrainLow); out[35] = e.specularity;
  put3(out, 9, pal.terrainHigh); out[39] = e.mineralGlow;
  put3(out, 10, pal.liquidColor); out[43] = e.liquidReflect;
  put3(out, 11, pal.mineralColor); out[47] = e.hazeStrength;
  put3(out, 12, pal.fogColor); out[51] = e.ambient;
}
