import type { Atlas, Cell, MeasureMeta } from "@pipeline/types";

export type { Atlas, Cell, MeasureMeta, CountyMeta, ScaleGroup } from "@pipeline/types";

export interface Selection {
  measure: string;
  year: number;
  county: string | null;
}

const numberFormat = new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const countFormat = new Intl.NumberFormat("en-US");

export function formatValue(value: number | null, measure: MeasureMeta): string {
  if (value === null) return "–";
  return measure.scaleGroup === "percent" ? `${numberFormat.format(value)}%` : numberFormat.format(value);
}

export const formatCount = (n: number | null) => (n === null ? "–" : countFormat.format(n));

/** Short status text for a cell with no value. Never returns "0". */
export function missingText(cell: Cell | undefined): string {
  if (!cell) return "No data";
  if (cell.suppressed) return "Suppressed";
  if (cell.missing === "not_published") return "Not published";
  if (cell.missing === "no_population") return "No population estimate";
  return "No data";
}

export function getMeasure(atlas: Atlas, id: string): MeasureMeta {
  return atlas.measures.find((m) => m.id === id) ?? atlas.measures[0];
}

export function getCell(atlas: Atlas, measureId: string, area: string, year: number): Cell | undefined {
  return atlas.values[measureId]?.[area]?.[String(year)];
}

export function nearestYear(years: number[], year: number): number {
  if (years.includes(year)) return year;
  return years.reduce((best, y) => (Math.abs(y - year) < Math.abs(best - year) ? y : best), years[years.length - 1]);
}

export function defaultSelection(atlas: Atlas): Selection {
  const m = atlas.measures[0];
  return { measure: m.id, year: m.defaultYear, county: null };
}

/** Read and validate the selection from URL search params. Invalid values fall back to defaults. */
export function parseSelection(atlas: Atlas, search: string): Selection {
  const params = new URLSearchParams(search);
  const measure = getMeasure(atlas, params.get("measure") ?? "");
  const rawYear = Number(params.get("year"));
  const year = Number.isInteger(rawYear) && rawYear > 0 ? nearestYear(measure.years, rawYear) : measure.defaultYear;
  const countyParam = params.get("county");
  const county = atlas.counties.some((c) => c.slug === countyParam) ? countyParam : null;
  return { measure: measure.id, year, county };
}

export function selectionToSearch(atlas: Atlas, sel: Selection): string {
  const params = new URLSearchParams();
  const def = defaultSelection(atlas);
  const measure = getMeasure(atlas, sel.measure);
  if (sel.measure !== def.measure) params.set("measure", sel.measure);
  if (sel.year !== measure.defaultYear) params.set("year", String(sel.year));
  if (sel.county) params.set("county", sel.county);
  const s = params.toString();
  return s ? `?${s}` : "";
}

/** Rank counties by value, highest first. Suppressed or missing values are unranked. */
export function rankCounties(atlas: Atlas, measureId: string, year: number) {
  const rows = atlas.counties.map((c) => ({ county: c, cell: getCell(atlas, measureId, c.slug, year) }));
  const ranked = rows
    .filter((r) => r.cell?.value !== null && r.cell?.value !== undefined)
    .sort((a, b) => (b.cell!.value as number) - (a.cell!.value as number));
  const rankOf = new Map(ranked.map((r, i) => [r.county.slug, i + 1]));
  return { rows, rankOf, rankedCount: ranked.length };
}

export function ordinal(n: number): string {
  const rem100 = n % 100;
  if (rem100 >= 11 && rem100 <= 13) return `${n}th`;
  return `${n}${({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th"}`;
}
