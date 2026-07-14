// URL (hash) serialization: the full planet is encoded in the URL hash so a
// particular world can be bookmarked, shared and reopened. Because the palette
// is a pure function of (preset, seed), only the scalar params + seed + preset
// need to be stored.

import { clampParams, defaultParams, type LiquidType, type Params } from './params';

// Short keys keep links compact.
const KEYS: Record<string, keyof Params> = {
  s: 'seed',
  p: 'preset',
  th: 'terrainHeight',
  tr: 'terrainRoughness',
  dw: 'domainWarp',
  ll: 'liquidLevel',
  lt: 'liquidType',
  fg: 'fogAmount',
  at: 'atmosphere',
  sa: 'sunAzimuth',
  se: 'sunElevation',
  sp: 'travelSpeed',
};

function round(n: number): number {
  return Math.round(n * 10000) / 10000;
}

export function serializeParams(p: Params): string {
  const q = new URLSearchParams();
  for (const [short, key] of Object.entries(KEYS)) {
    const v = p[key];
    if (typeof v === 'number') q.set(short, String(round(v)));
    else q.set(short, String(v));
  }
  return q.toString();
}

/** Read params from the current URL hash, or null if none present. */
export function parseParamsFromURL(): Params | null {
  const hash = window.location.hash.replace(/^#/, '');
  if (!hash) return null;
  const q = new URLSearchParams(hash);
  if (![...q.keys()].length) return null;

  const base = defaultParams();
  const out: Params = { ...base };
  for (const [short, key] of Object.entries(KEYS)) {
    const raw = q.get(short);
    if (raw === null) continue;
    if (key === 'preset') {
      out.preset = raw;
    } else if (key === 'liquidType') {
      out.liquidType = Number(raw) as LiquidType;
    } else {
      (out[key] as number) = Number(raw);
    }
  }
  return clampParams(out);
}

/** Write params into the URL hash without adding a history entry. */
export function updateURL(p: Params): void {
  const hash = '#' + serializeParams(p);
  history.replaceState(null, '', hash);
}

/** Build a full shareable URL for the given params. */
export function shareableLink(p: Params): string {
  const { origin, pathname } = window.location;
  return `${origin}${pathname}#${serializeParams(p)}`;
}
