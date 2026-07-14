// Parameter and seed management.
//
// A "planet" is fully described by a small set of scalar parameters plus a seed
// and a preset id. Colours (the palette) are a *pure function* of (preset, seed),
// so the whole planet is reproducible from the params alone — which is what the
// URL serialization relies on.

export type RGB = [number, number, number];

export const LIQUID = { water: 0, mercury: 1, lava: 2 } as const;
export type LiquidType = (typeof LIQUID)[keyof typeof LIQUID];

export interface Palette {
  skyLow: RGB; // horizon / lower sky
  skyHigh: RGB; // zenith / upper sky
  sunColor: RGB;
  terrainLow: RGB; // valleys / low altitude rock
  terrainHigh: RGB; // peaks / high altitude
  liquidColor: RGB;
  mineralColor: RGB; // glowing veins / bands
  fogColor: RGB;
}

export interface Extras {
  skyIntensity: number;
  starDensity: number;
  sunSize: number;
  specularity: number;
  mineralGlow: number;
  liquidReflect: number;
  hazeStrength: number;
  ambient: number;
}

export interface Params {
  seed: number;
  terrainHeight: number; // amplitude multiplier      0..2
  terrainRoughness: number; // fbm persistence          0..1
  domainWarp: number; // domain-warp strength      0..2
  liquidLevel: number; // world height of liquid   -1..1
  liquidType: LiquidType;
  fogAmount: number; // 0..2
  atmosphere: number; // 0..2
  sunAzimuth: number; // radians 0..2π
  sunElevation: number; // radians -0.2..1.3
  travelSpeed: number; // camera auto-move speed   0..3
  preset: string; // preset id or 'custom'
}

// ---------------------------------------------------------------------------
// Deterministic PRNG (mulberry32) + small hash, seeded from an integer.
// ---------------------------------------------------------------------------
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Colour helpers.
// ---------------------------------------------------------------------------
export function hsv2rgb(h: number, s: number, v: number): RGB {
  h = ((h % 1) + 1) % 1;
  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);
  switch (i % 6) {
    case 0: return [v, t, p];
    case 1: return [q, v, p];
    case 2: return [p, v, t];
    case 3: return [p, q, v];
    case 4: return [t, p, v];
    default: return [v, p, q];
  }
}

// ---------------------------------------------------------------------------
// Named presets. Each supplies a palette, tuning "extras", and default scalar
// parameters (including a canonical seed so the preset looks as authored).
// ---------------------------------------------------------------------------
export interface Preset {
  id: string;
  name: string;
  palette: Palette;
  extras: Extras;
  defaults: Omit<Params, 'preset'>;
}

export const PRESETS: Preset[] = [
  {
    id: 'methane',
    name: 'Frozen Methane Moon',
    palette: {
      skyLow: [0.45, 0.60, 0.74],
      skyHigh: [0.09, 0.17, 0.35],
      sunColor: [0.9, 0.95, 1.0],
      terrainLow: [0.22, 0.34, 0.48],
      terrainHigh: [0.86, 0.92, 0.99],
      liquidColor: [0.24, 0.46, 0.55],
      mineralColor: [0.45, 0.85, 1.0],
      fogColor: [0.50, 0.64, 0.80],
    },
    extras: {
      skyIntensity: 0.95, starDensity: 0.35, sunSize: 0.7, specularity: 0.5,
      mineralGlow: 0.25, liquidReflect: 0.75, hazeStrength: 0.7, ambient: 0.4,
    },
    defaults: {
      seed: 1207, terrainHeight: 0.9, terrainRoughness: 0.45, domainWarp: 0.3,
      liquidLevel: -0.18, liquidType: LIQUID.water, fogAmount: 0.7, atmosphere: 0.7,
      sunAzimuth: 2.1, sunElevation: 0.32, travelSpeed: 0.6,
    },
  },
  {
    id: 'volcanic',
    name: 'Volcanic World',
    palette: {
      skyLow: [0.35, 0.09, 0.05],
      skyHigh: [0.05, 0.02, 0.04],
      sunColor: [1.0, 0.5, 0.2],
      terrainLow: [0.12, 0.06, 0.06],
      terrainHigh: [0.32, 0.17, 0.14],
      liquidColor: [1.0, 0.26, 0.04],
      mineralColor: [1.0, 0.28, 0.05],
      fogColor: [0.30, 0.10, 0.07],
    },
    extras: {
      skyIntensity: 0.75, starDensity: 0.15, sunSize: 1.1, specularity: 0.2,
      mineralGlow: 0.95, liquidReflect: 0.25, hazeStrength: 1.2, ambient: 0.3,
    },
    defaults: {
      seed: 66, terrainHeight: 1.25, terrainRoughness: 0.62, domainWarp: 0.7,
      liquidLevel: -0.05, liquidType: LIQUID.lava, fogAmount: 1.3, atmosphere: 1.2,
      sunAzimuth: 0.7, sunElevation: 0.12, travelSpeed: 0.7,
    },
  },
  {
    id: 'purple-ocean',
    name: 'Purple Ocean Planet',
    palette: {
      skyLow: [0.42, 0.20, 0.55],
      skyHigh: [0.10, 0.05, 0.22],
      sunColor: [1.0, 0.78, 0.9],
      terrainLow: [0.20, 0.12, 0.28],
      terrainHigh: [0.55, 0.42, 0.62],
      liquidColor: [0.35, 0.12, 0.55],
      mineralColor: [0.35, 0.95, 0.85],
      fogColor: [0.34, 0.18, 0.46],
    },
    extras: {
      skyIntensity: 1.0, starDensity: 0.3, sunSize: 0.8, specularity: 0.6,
      mineralGlow: 0.7, liquidReflect: 0.85, hazeStrength: 1.0, ambient: 0.5,
    },
    defaults: {
      seed: 903, terrainHeight: 0.8, terrainRoughness: 0.5, domainWarp: 0.5,
      liquidLevel: 0.12, liquidType: LIQUID.water, fogAmount: 1.0, atmosphere: 1.1,
      sunAzimuth: 3.6, sunElevation: 0.22, travelSpeed: 0.55,
    },
  },
  {
    id: 'desert-red-giant',
    name: 'Desert Under a Red Giant',
    palette: {
      skyLow: [0.85, 0.45, 0.24],
      skyHigh: [0.35, 0.14, 0.12],
      sunColor: [1.0, 0.30, 0.16],
      terrainLow: [0.52, 0.30, 0.16],
      terrainHigh: [0.82, 0.62, 0.38],
      liquidColor: [0.55, 0.52, 0.5],
      mineralColor: [0.9, 0.7, 0.3],
      fogColor: [0.72, 0.42, 0.26],
    },
    extras: {
      skyIntensity: 0.95, starDensity: 0.1, sunSize: 2.0, specularity: 0.5,
      mineralGlow: 0.4, liquidReflect: 0.9, hazeStrength: 1.1, ambient: 0.55,
    },
    defaults: {
      seed: 411, terrainHeight: 1.0, terrainRoughness: 0.55, domainWarp: 0.35,
      liquidLevel: -0.35, liquidType: LIQUID.mercury, fogAmount: 0.9, atmosphere: 1.0,
      sunAzimuth: 4.4, sunElevation: 0.08, travelSpeed: 0.65,
    },
  },
  {
    id: 'bioluminescent',
    name: 'Bioluminescent Mineral World',
    palette: {
      skyLow: [0.04, 0.10, 0.14],
      skyHigh: [0.01, 0.03, 0.06],
      sunColor: [0.5, 0.75, 0.85],
      terrainLow: [0.03, 0.07, 0.09],
      terrainHigh: [0.10, 0.18, 0.22],
      liquidColor: [0.02, 0.10, 0.12],
      mineralColor: [0.2, 1.0, 0.65],
      fogColor: [0.03, 0.09, 0.12],
    },
    extras: {
      skyIntensity: 0.5, starDensity: 0.85, sunSize: 0.6, specularity: 0.4,
      mineralGlow: 2.2, liquidReflect: 0.6, hazeStrength: 0.9, ambient: 0.25,
    },
    defaults: {
      seed: 7777, terrainHeight: 1.1, terrainRoughness: 0.6, domainWarp: 0.9,
      liquidLevel: -0.02, liquidType: LIQUID.water, fogAmount: 1.15, atmosphere: 1.0,
      sunAzimuth: 1.2, sunElevation: 0.18, travelSpeed: 0.5,
    },
  },
  {
    id: 'earthlike',
    name: 'Earth-like World',
    palette: {
      skyLow: [0.62, 0.76, 0.92],
      skyHigh: [0.20, 0.42, 0.78],
      sunColor: [1.0, 0.96, 0.86],
      terrainLow: [0.15, 0.38, 0.11], // lowland vegetation green
      terrainHigh: [0.85, 0.87, 0.90], // snowy / rocky peaks
      liquidColor: [0.04, 0.20, 0.42], // ocean blue
      mineralColor: [0.45, 0.55, 0.40], // muted; Earth has no glowing veins
      fogColor: [0.68, 0.80, 0.92],
    },
    extras: {
      skyIntensity: 1.0, starDensity: 0.06, sunSize: 0.8, specularity: 0.55,
      mineralGlow: 0.12, liquidReflect: 0.85, hazeStrength: 1.0, ambient: 0.55,
    },
    defaults: {
      seed: 42, terrainHeight: 1.0, terrainRoughness: 0.52, domainWarp: 0.3,
      liquidLevel: -0.12, liquidType: LIQUID.water, fogAmount: 0.85, atmosphere: 1.0,
      sunAzimuth: 0.5, sunElevation: 0.55, travelSpeed: 0.5,
    },
  },
];

export function getPreset(id: string): Preset | undefined {
  return PRESETS.find((p) => p.id === id);
}

// ---------------------------------------------------------------------------
// Palette + extras resolution.
//   * named preset  -> authored palette (with a subtle seed-driven tint so the
//                      mineral/biome colours still shift as the seed changes)
//   * 'random'      -> a fully seed-derived palette (dramatic variation)
// ---------------------------------------------------------------------------
export function resolvePalette(params: Params): { palette: Palette; extras: Extras } {
  const preset = getPreset(params.preset);
  if (preset) {
    return { palette: preset.palette, extras: preset.extras };
  }
  return generateRandomPalette(params.seed);
}

function generateRandomPalette(seed: number): { palette: Palette; extras: Extras } {
  const rng = mulberry32(seed ^ 0x9e3779b9);
  const baseHue = rng();
  // Two harmonically related accent hues.
  const accent = (baseHue + 0.33 + rng() * 0.2) % 1;
  const mineralHue = (baseHue + 0.5 + rng() * 0.3) % 1;

  const dark = rng() > 0.5;
  const skyV = dark ? 0.18 + rng() * 0.2 : 0.5 + rng() * 0.4;

  const palette: Palette = {
    skyLow: hsv2rgb(baseHue, 0.4 + rng() * 0.4, skyV + 0.25),
    skyHigh: hsv2rgb((baseHue + 0.05) % 1, 0.5 + rng() * 0.4, Math.max(0.05, skyV - 0.25)),
    sunColor: hsv2rgb((baseHue + rng() * 0.1) % 1, 0.3 + rng() * 0.4, 1.0),
    terrainLow: hsv2rgb(accent, 0.3 + rng() * 0.4, 0.15 + rng() * 0.2),
    terrainHigh: hsv2rgb(accent, 0.2 + rng() * 0.35, 0.5 + rng() * 0.4),
    liquidColor: hsv2rgb((accent + 0.1) % 1, 0.5 + rng() * 0.4, 0.3 + rng() * 0.4),
    mineralColor: hsv2rgb(mineralHue, 0.7 + rng() * 0.3, 0.9 + rng() * 0.1),
    fogColor: hsv2rgb(baseHue, 0.3 + rng() * 0.3, skyV + 0.1),
  };
  const extras: Extras = {
    skyIntensity: 0.7 + rng() * 0.5,
    starDensity: rng() * 0.7,
    sunSize: 0.6 + rng() * 1.4,
    specularity: 0.2 + rng() * 0.6,
    mineralGlow: 0.4 + rng() * 1.6,
    liquidReflect: 0.4 + rng() * 0.5,
    hazeStrength: 0.7 + rng() * 0.6,
    ambient: 0.3 + rng() * 0.3,
  };
  return { palette, extras };
}

// ---------------------------------------------------------------------------
// Defaults + Random Planet.
// ---------------------------------------------------------------------------
export function defaultParams(): Params {
  const p = PRESETS[2]; // Purple Ocean makes a striking first impression
  return { ...p.defaults, preset: p.id };
}

/** Apply a named preset: copies its default scalars and tags the preset id. */
export function applyPreset(id: string): Params {
  const preset = getPreset(id);
  if (!preset) return defaultParams();
  return { ...preset.defaults, preset: id };
}

// Valid ranges for continuous parameters — shared by the sliders and by URL
// sanitisation so a hand-edited link can never push a value out of bounds.
export const RANGES: Record<string, [number, number]> = {
  terrainHeight: [0.2, 2.0],
  terrainRoughness: [0.0, 1.0],
  domainWarp: [0.0, 2.0],
  liquidLevel: [-1.0, 1.0],
  fogAmount: [0.0, 2.5],
  atmosphere: [0.0, 2.0],
  sunAzimuth: [0.0, Math.PI * 2],
  sunElevation: [-0.15, 1.3],
  travelSpeed: [0.0, 3.0],
};

function clampRange(v: number, key: string): number {
  const r = RANGES[key];
  if (!r || !Number.isFinite(v)) return r ? r[0] : 0;
  return Math.min(r[1], Math.max(r[0], v));
}

/** Sanitise a possibly-untrusted params object (e.g. parsed from a URL). */
export function clampParams(p: Params): Params {
  const lt = [LIQUID.water, LIQUID.mercury, LIQUID.lava].includes(p.liquidType as LiquidType)
    ? p.liquidType
    : LIQUID.water;
  const validPreset = p.preset === 'random' || getPreset(p.preset) !== undefined;
  return {
    seed: Number.isFinite(p.seed) ? Math.floor(p.seed) : 1,
    terrainHeight: clampRange(p.terrainHeight, 'terrainHeight'),
    terrainRoughness: clampRange(p.terrainRoughness, 'terrainRoughness'),
    domainWarp: clampRange(p.domainWarp, 'domainWarp'),
    liquidLevel: clampRange(p.liquidLevel, 'liquidLevel'),
    liquidType: lt,
    fogAmount: clampRange(p.fogAmount, 'fogAmount'),
    atmosphere: clampRange(p.atmosphere, 'atmosphere'),
    sunAzimuth: clampRange(p.sunAzimuth, 'sunAzimuth'),
    sunElevation: clampRange(p.sunElevation, 'sunElevation'),
    travelSpeed: clampRange(p.travelSpeed, 'travelSpeed'),
    preset: validPreset ? p.preset : 'custom',
  };
}

/** Human-readable label for the current preset/planet type. */
export function presetLabel(id: string): string {
  if (id === 'random') return 'Random Planet';
  if (id === 'custom') return 'Custom';
  return getPreset(id)?.name ?? 'Custom';
}

const LIQUID_TYPES: LiquidType[] = [LIQUID.water, LIQUID.mercury, LIQUID.lava];

/** Produce a brand-new random planet, fully determined by (and reproducible from) `seed`. */
export function randomPlanet(seed: number): Params {
  const rng = mulberry32(seed);
  return {
    seed,
    terrainHeight: 0.6 + rng() * 1.1,
    terrainRoughness: 0.35 + rng() * 0.5,
    domainWarp: rng() * 1.0,
    liquidLevel: -0.4 + rng() * 0.6,
    liquidType: LIQUID_TYPES[Math.floor(rng() * 3)],
    fogAmount: 0.7 + rng() * 0.9,
    atmosphere: 0.7 + rng() * 0.9,
    sunAzimuth: rng() * Math.PI * 2,
    sunElevation: 0.03 + rng() * 0.6,
    travelSpeed: 0.4 + rng() * 0.6,
    preset: 'random',
  };
}
