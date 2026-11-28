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
  /** Lowest value in the bin. The first bin is inclusive of the data minimum. */
  min: number;
  /** Highest value in the bin (inclusive). */
  max: number;
  color: string;
}

/** Values are published to one decimal, so the next bin starts 0.1 above the previous max. */
const STEP = 0.1;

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
  // Bins are (previous max, max]. Display ranges never share an edge value,
  // and duplicate quantiles (few distinct values) collapse instead of
  // producing empty or inverted bins.
  const bins: Bin[] = [];
  let prevMax: number | null = null;
  palette.forEach((color, i) => {
    const max = q((i + 1) / palette.length);
    if (prevMax !== null && max <= prevMax) return;
    const min = prevMax === null ? q(0) : Math.round((prevMax + STEP) * 10) / 10;
    bins.push({ min, max, color });
    prevMax = max;
  });
  return bins;
}

export function colorFor(value: number | null, bins: Bin[]): string | null {
  if (value === null || bins.length === 0) return null;
  const bin = bins.find((b) => value <= b.max) ?? bins[bins.length - 1];
  return bin.color;
}
