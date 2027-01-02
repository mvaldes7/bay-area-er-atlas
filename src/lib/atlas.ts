import type { Atlas, Cell, MeasureMeta, PayerReconciliationEntry } from "@pipeline/types";

export type { Atlas, Cell, MeasureMeta, CountyMeta, ScaleGroup, PayerReconciliationEntry } from "@pipeline/types";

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

export function formatSignedCount(n: number): string {
  if (n === 0) return "0";
  return `${n > 0 ? "+" : "−"}${countFormat.format(Math.abs(n))}`;
}

export function getPayerReconciliation(
  atlas: Atlas,
  area: string,
  year: number,
): PayerReconciliationEntry | null {
  return atlas.payerReconciliation?.find((r) => r.area === area && r.year === year) ?? null;
}

/** Short status text for a cell with no value. Never returns "0". */
export function missingText(cell: Cell | undefined): string {
  if (!cell) return "No data";
  if (cell.suppressed) return "Suppressed";
  if (cell.missing === "not_published") return "Not published";
  if (cell.missing === "no_population") return "No population estimate";
  return "No data";
}

/** The partial-year entry (for example 2015 PQI covers Q1–Q3 only) for a year, if any. */
export function partialYearFor(measure: MeasureMeta, year: number) {
  return measure.partialYears?.find((p) => p.year === year) ?? null;
}

/** Text after a year in lists and table rows, such as " (preliminary)" or " (Q1–Q3 only)". */
export function yearSuffix(measure: MeasureMeta, year: number): string {
  const parts = [
    measure.preliminaryYears.includes(year) ? "preliminary" : null,
    partialYearFor(measure, year)?.label ?? null,
  ].filter(Boolean);
  return parts.length ? ` (${parts.join(", ")})` : "";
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
  // A year the measure does not have (for example 1900) falls back to the
  // measure's default year, not the nearest edge of its range.
  const year = measure.years.includes(rawYear) ? rawYear : measure.defaultYear;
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

/** Whether a cell has a usable numeric value that meets the 95% coverage threshold (or has undetermined eligibility). */
export function isDisplayEligible(cell: Cell | undefined): boolean {
  if (!cell || cell.value === null || cell.value === undefined) return false;
  if (cell.completeness?.status === "unavailable") return false;
  if (cell.comparisonEligibility === "ineligible") return false;
  return true;
}

/** Whether a cell can be included in county rankings. */
export function isRankEligible(cell: Cell | undefined): boolean {
  if (!isDisplayEligible(cell)) return false;
  if (cell?.rankingEligibility === "ineligible") return false;
  return true;
}

export interface CompletenessBadgeInfo {
  label: "Complete" | "Partial" | "Not enough data";
  tone: "complete" | "partial" | "unavailable";
  withheld: boolean;
  coverageText: string | null;
}

/** Visible completeness status and coverage counts for coverage-tracked cells. */
export function completenessInfo(cell: Cell | undefined): CompletenessBadgeInfo | null {
  if (!cell?.completeness) return null;
  const num = cell.numeratorCoverage;
  const den = cell.denominatorCoverage;
  const coverageText =
    num && den
      ? `Numerator ${num.reported}/${num.expected}, denominator ${den.reported}/${den.expected} cells`
      : null;

  if (cell.completeness.status === "complete") {
    return { label: "Complete", tone: "complete", withheld: false, coverageText };
  }
  if (cell.completeness.status === "partial") {
    const withheld = cell.comparisonEligibility === "ineligible";
    return { label: "Partial", tone: "partial", withheld, coverageText };
  }
  return { label: "Not enough data", tone: "unavailable", withheld: true, coverageText };
}

/** Plain-language note for suppressed cells left out of a denominator (replaces "may be slightly off"). */
export function suppressedDenominatorNote(cell: Cell | undefined, subject: string): string | null {
  const n = cell?.denominatorSuppressedCells;
  if (!n) return null;
  const den = cell.denominatorCoverage;
  const cov = den ? ` (${den.reported} of ${den.expected} denominator cells reported)` : "";
  return `${subject} excludes ${n} suppressed ${n === 1 ? "cell" : "cells"} from its denominator${cov}.`;
}

/** Rank counties by value, highest first. Suppressed, missing, and ineligible values are unranked. */
export function rankCounties(atlas: Atlas, measureId: string, year: number) {
  const rows = atlas.counties.map((c) => ({ county: c, cell: getCell(atlas, measureId, c.slug, year) }));
  const ranked = rows
    .filter((r) => isRankEligible(r.cell))
    .sort((a, b) => (b.cell!.value as number) - (a.cell!.value as number));
  const rankOf = new Map(ranked.map((r, i) => [r.county.slug, i + 1]));
  return { rows, rankOf, rankedCount: ranked.length };
}

export function ordinal(n: number): string {
  const rem100 = n % 100;
  if (rem100 >= 11 && rem100 <= 13) return `${n}th`;
  return `${n}${({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th"}`;
}

/**
 * Text for the map's break badge: which side of the measure's trend break the
 * selected year is on, and a stronger warning right next to it.
 */
export function describeBreak(breaks: { after: number; label: string; detail?: string }[], year: number) {
  if (breaks.length === 0) return null;
  const b = breaks.reduce((best, x) =>
    Math.abs(x.after + 0.5 - year) < Math.abs(best.after + 0.5 - year) ? x : best,
  );
  const span = `${b.after}/${String(b.after + 1).slice(2)}`;
  const near = year === b.after || year === b.after + 1;
  const side = year <= b.after ? "before" : "after";
  const text = near
    ? `${year} sits right ${side} the break. ${b.label}. Do not compare it with years on the other side.`
    : `${year} is ${side} the break. ${b.label}. Compare only with years on the same side.`;
  return { span, near, text, detail: b.detail ?? null };
}

/**
 * A label for use mid-sentence ("Showing ER visits for 2025"). Lower-cases only
 * the first letter, and keeps acronyms and proper nouns with inner capitals
 * ("ER", "PQI", "Medi-Cal") as written.
 */
export function inlineLabel(label: string): string {
  const [first, ...rest] = label.split(" ");
  if (!first) return label;
  const keep = /[A-Z].*[A-Z]/.test(first) || /\d/.test(first);
  return [keep ? first : first.charAt(0).toLowerCase() + first.slice(1), ...rest].join(" ");
}
