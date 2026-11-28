import type { Atlas, ScaleGroup } from "./atlas";

/**
 * Each scale group gets its own single-hue ramp, so a per-1,000 measure and a
 * per-100,000 measure can never share a color scale. Single-hue lightness
 * ramps stay readable for common color-vision deficiencies.
 */
export const PALETTES: Record<ScaleGroup, string[]> = {
  per1000: ["#123b3d", "#1a6461", "#24907f", "#4dbfa3", "#a4ecd4"],
  per100k: ["#3b2508", "#71460f", "#a86818", "#dc9433", "#ffd28a"],
  percent: ["#271d4a", "#433585", "#6652bd", "#9483e3", "#cfc5ff"],
};

export interface Bin {
  min: number;
  max: number;
  color: string;
}

/**
 * Quantile bins over every county value of the measure across all years, so
 * colors mean the same thing in every year and one outlier year cannot wash
 * out the map.
 */
export function measureBins(atlas: Atlas, measureId: string, scaleGroup: ScaleGroup): Bin[] {
  const vals: number[] = [];
  for (const c of atlas.counties) {
    for (const cell of Object.values(atlas.values[measureId]?.[c.slug] ?? {})) {
      if (cell.value !== null) vals.push(cell.value);
    }
  }
  const palette = PALETTES[scaleGroup];
  if (vals.length === 0) return [];
  vals.sort((a, b) => a - b);
  const q = (p: number) => vals[Math.min(vals.length - 1, Math.round(p * (vals.length - 1)))];
  return palette.map((color, i) => ({
    min: q(i / palette.length),
    max: q((i + 1) / palette.length),
    color,
  }));
}

export function colorFor(value: number | null, bins: Bin[]): string | null {
  if (value === null || bins.length === 0) return null;
  const bin = bins.find((b) => value <= b.max) ?? bins[bins.length - 1];
  return bin.color;
}
