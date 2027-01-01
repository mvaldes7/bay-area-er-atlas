/**
 * Coverage policy support: classify ED source cells and count expected cells.
 *
 * This module only reads the three ED county files. It does not change published
 * atlas.json. Mike's recorded decisions are in COVERAGE_POLICY.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BAY_AREA_COUNTIES, NON_RESIDENT_ED_COUNTIES, RAW_FILES } from "./constants";
import { parseCsv, parseCsvRecords, parseNumber } from "./csv";
import { readSourceRegister } from "./foundation";

export type CellClass = "reported" | "suppressed" | "unannotatedBlank" | "absent";

export interface CoverageDataset {
  id: string;
  label: string;
  path: string;
  categoryColumn: string;
}

export const COVERAGE_DATASETS: CoverageDataset[] = [
  { id: "hcai-ed-patient-county-sex", label: "ED sex", path: RAW_FILES.edSex, categoryColumn: "Gender" },
  {
    id: "hcai-ed-patient-county-expected-payer",
    label: "ED expected payer",
    path: RAW_FILES.edPayer,
    categoryColumn: "Expected Payer",
  },
  {
    id: "hcai-ed-patient-county-disposition",
    label: "ED disposition",
    path: RAW_FILES.edDisposition,
    categoryColumn: "Disposition",
  },
];

/**
 * Mike's decisions on Q-A1 and Q-A2, relayed by Product Lead on Dec 30, 2026:
 * "Q-A1: allow comparison and ranking at 95% or higher coverage of both numerator and denominator, with an incomplete label"
 * "Q-A2: show the reported counts with a clear incomplete label; no estimates"
 *
 * Recording the decision does not change published output. Applying it is M7-4 and M7-6.
 */
export const COVERAGE_POLICY = {
  minimumCoverage: 0.95,
  inadequateCoverageDisplay: "reported counts with a clear incomplete label; no estimates",
  status: "decided by Mike, relayed by Product Lead on Dec 30, 2026",
} as const;

export type CoverageTier = "complete" | "incomplete-comparable" | "reported-counts-only";

/**
 * Classify one published value from unrounded cell counts.
 * The lower of numerator coverage and denominator coverage decides the tier.
 * 95% exactly qualifies: reported * 100 >= expected * 95, with no rounding.
 */
export function coverageTier(
  numeratorReported: number,
  numeratorExpected: number,
  denominatorReported: number,
  denominatorExpected: number,
): CoverageTier {
  for (const [name, covered, expected] of [
    ["numerator", numeratorReported, numeratorExpected],
    ["denominator", denominatorReported, denominatorExpected],
  ] as const) {
    if (!Number.isSafeInteger(covered) || !Number.isSafeInteger(expected)) {
      throw new Error(`${name} coverage counts must be finite non-negative integers`);
    }
    if (covered < 0 || expected < 0) throw new Error(`${name} coverage counts cannot be negative`);
    if (expected === 0) {
      throw new Error("coverage needs at least one expected cell in the numerator and the denominator");
    }
    if (covered > expected) throw new Error(`${name} covered cells cannot be greater than expected cells`);
  }
  if (numeratorReported === numeratorExpected && denominatorReported === denominatorExpected) return "complete";
  const meets = (reported: number, expected: number) => reported * 100 >= expected * 95;
  if (meets(numeratorReported, numeratorExpected) && meets(denominatorReported, denominatorExpected)) {
    return "incomplete-comparable";
  }
  return "reported-counts-only";
}

export interface EdSourceRow {
  area: string;
  year: number;
  category: string;
  encounters: string;
  annotationCode: string;
  annotationDesc: string;
}

export interface ClassifiedCell {
  area: string;
  year: number;
  category: string;
  status: Exclude<CellClass, "absent">;
  suppressionCode?: 1 | 2;
}

const INTEGER = /^\d+$/;

/** Classify one row that is present in the file. Absent cells have no row. */
export function classifyPresentRow(row: EdSourceRow): ClassifiedCell {
  const where = `${row.area} ${row.year} ${row.category}`;
  const code = row.annotationCode.trim();
  const encounters = row.encounters.trim();
  const base = { area: row.area, year: row.year, category: row.category };

  if (code === "1" || code === "2") {
    if (encounters !== "") {
      throw new Error(`${where}: annotation code ${code} with a non-blank Encounters value "${encounters}"`);
    }
    return { ...base, status: "suppressed", suppressionCode: code === "1" ? 1 : 2 };
  }
  if (code !== "") {
    throw new Error(`${where}: unknown annotation code "${code}"`);
  }
  if (encounters === "") return { ...base, status: "unannotatedBlank" };
  if (!INTEGER.test(encounters)) {
    throw new Error(`${where}: Encounters "${encounters}" is not a non-negative integer`);
  }
  return { ...base, status: "reported" };
}

export function readEdSourceRows(text: string, categoryColumn: string): EdSourceRow[] {
  const rows = parseCsv(text);
  const header = rows[0]?.map((h) => h.trim()) ?? [];
  const index = (name: string) => header.indexOf(name);
  const areaIdx = index("Patient County");
  const yearIdx = header.findIndex((h) => h === "Service Year" || h === "Service year");
  const categoryIdx = index(categoryColumn);
  const encountersIdx = index("Encounters");
  const codeIdx = index("AnnotationCode");
  const descIdx = index("AnnotationDesc");
  if ([areaIdx, yearIdx, categoryIdx, encountersIdx, codeIdx, descIdx].some((i) => i < 0)) {
    throw new Error(`ED file is missing a required column (looked for Patient County, Service Year, ${categoryColumn}, Encounters, AnnotationCode, AnnotationDesc)`);
  }
  return rows.slice(1).map((cells, i) => {
    const year = Number(cells[yearIdx]);
    if (!Number.isInteger(year)) throw new Error(`row ${i + 2}: service year "${cells[yearIdx]}" is not an integer`);
    const area = (cells[areaIdx] ?? "").trim();
    const category = (cells[categoryIdx] ?? "").trim();
    if (!area || !category) throw new Error(`row ${i + 2}: blank patient county or category`);
    return {
      area,
      year,
      category,
      encounters: cells[encountersIdx] ?? "",
      annotationCode: cells[codeIdx] ?? "",
      annotationDesc: cells[descIdx] ?? "",
    };
  });
}

export interface YearExpectation {
  year: number;
  /** Distinct category labels present anywhere in the file for this year. */
  categories: string[];
}

export function expectedCategoriesByYear(rows: EdSourceRow[]): YearExpectation[] {
  const map = new Map<number, Set<string>>();
  for (const row of rows) {
    if (!map.has(row.year)) map.set(row.year, new Set());
    map.get(row.year)!.add(row.category);
  }
  return [...map.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([year, categories]) => ({ year, categories: [...categories].sort() }));
}

export interface CountRow {
  dataset: string;
  year: number;
  scope: "bay-area" | "california";
  areas: number;
  categories: number;
  expected: number;
  reported: number;
  suppressed: number;
  suppressedCode1: number;
  suppressedCode2: number;
  unannotatedBlank: number;
  absent: number;
}

export interface AbsentCell {
  dataset: string;
  year: number;
  area: string;
  category: string;
}

export interface CoverageReport {
  policy: typeof COVERAGE_POLICY;
  counts: CountRow[];
  categoriesByYear: Record<string, YearExpectation[]>;
  absentBayArea: AbsentCell[];
  absentCalifornia: AbsentCell[];
  nonResidentAreas: string[];
}

function classifyAll(rows: EdSourceRow[]): Map<string, ClassifiedCell> {
  const map = new Map<string, ClassifiedCell>();
  for (const row of rows) {
    const key = `${row.area}|\u0000${row.year}|\u0000${row.category}`;
    if (map.has(key)) throw new Error(`duplicate row for ${row.area} ${row.year} ${row.category}`);
    map.set(key, classifyPresentRow(row));
  }
  return map;
}

function countScope(
  dataset: string,
  year: number,
  scope: CountRow["scope"],
  areas: string[],
  categories: string[],
  classified: Map<string, ClassifiedCell>,
  absentOut: AbsentCell[],
): CountRow {
  const counts: CountRow = {
    dataset,
    year,
    scope,
    areas: areas.length,
    categories: categories.length,
    expected: areas.length * categories.length,
    reported: 0,
    suppressed: 0,
    suppressedCode1: 0,
    suppressedCode2: 0,
    unannotatedBlank: 0,
    absent: 0,
  };
  for (const area of areas) {
    for (const category of categories) {
      const cell = classified.get(`${area}|\u0000${year}|\u0000${category}`);
      if (!cell) {
        counts.absent++;
        absentOut.push({ dataset, year, area, category });
        continue;
      }
      if (cell.status === "reported") counts.reported++;
      else if (cell.status === "unannotatedBlank") counts.unannotatedBlank++;
      else {
        counts.suppressed++;
        if (cell.suppressionCode === 1) counts.suppressedCode1++;
        else counts.suppressedCode2++;
      }
    }
  }
  const sum = counts.reported + counts.suppressed + counts.unannotatedBlank + counts.absent;
  if (sum !== counts.expected) throw new Error(`${dataset} ${year} ${scope}: classified ${sum} of ${counts.expected} expected cells`);
  return counts;
}

export function buildCoverageReport(root: string): CoverageReport {
  const register = readSourceRegister(root);
  const bayAreas = BAY_AREA_COUNTIES.map((c) => c.name);
  const counts: CountRow[] = [];
  const categoriesByYear: Record<string, YearExpectation[]> = {};
  const absentBayArea: AbsentCell[] = [];
  const absentCalifornia: AbsentCell[] = [];
  const nonResident = new Set<string>();

  for (const dataset of COVERAGE_DATASETS) {
    const registered = register.datasets.find((d) => d.id === dataset.id);
    if (!registered) throw new Error(`source register is missing ${dataset.id}`);
    if (registered.localPath !== dataset.path) {
      throw new Error(`${dataset.id}: register localPath ${registered.localPath} does not match ${dataset.path}`);
    }
    const rows = readEdSourceRows(readFileSync(join(root, dataset.path), "utf8"), dataset.categoryColumn);
    const classified = classifyAll(rows);
    const expectations = expectedCategoriesByYear(rows);
    categoriesByYear[dataset.id] = expectations;

    const allAreas = [...new Set(rows.map((r) => r.area))];
    for (const area of allAreas) if (NON_RESIDENT_ED_COUNTIES.has(area)) nonResident.add(area);
    const californiaAreas = allAreas.filter((a) => !NON_RESIDENT_ED_COUNTIES.has(a)).sort();
    if (californiaAreas.length !== 58) {
      throw new Error(`${dataset.id}: expected 58 California counties, found ${californiaAreas.length}`);
    }
    for (const county of bayAreas) {
      if (!californiaAreas.includes(county)) throw new Error(`${dataset.id}: Bay Area county ${county} is missing`);
    }

    for (const { year, categories } of expectations) {
      counts.push(countScope(dataset.id, year, "bay-area", bayAreas, categories, classified, absentBayArea));
      counts.push(
        countScope(dataset.id, year, "california", californiaAreas, categories, classified, absentCalifornia),
      );
    }
  }

  return {
    policy: COVERAGE_POLICY,
    counts,
    categoriesByYear,
    absentBayArea,
    absentCalifornia,
    nonResidentAreas: [...nonResident].sort(),
  };
}

export function formatCoverageTables(report: CoverageReport): string {
  const lines: string[] = [];
  lines.push(`Coverage policy: minimumCoverage=${report.policy.minimumCoverage}; status=${report.policy.status}`);
  lines.push(`Non-resident patient-county values excluded from California: ${report.nonResidentAreas.join(", ")}`);
  for (const scope of ["bay-area", "california"] as const) {
    lines.push("");
    lines.push(`## ${scope}`);
    lines.push("| Dataset | Year | Areas | Categories | Expected | Reported | Suppressed | Code 1 | Code 2 | Unannotated blank | Absent |");
    lines.push("|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|");
    for (const row of report.counts.filter((c) => c.scope === scope)) {
      lines.push(
        `| ${row.dataset} | ${row.year} | ${row.areas} | ${row.categories} | ${row.expected} | ${row.reported} | ${row.suppressed} | ${row.suppressedCode1} | ${row.suppressedCode2} | ${row.unannotatedBlank} | ${row.absent} |`,
      );
    }
  }
  lines.push("");
  lines.push("## Expected categories by dataset and year");
  for (const [dataset, years] of Object.entries(report.categoriesByYear)) {
    for (const y of years) lines.push(`- ${dataset} ${y.year} (${y.categories.length}): ${y.categories.join("; ")}`);
  }
  lines.push("");
  lines.push("## Absent Bay Area cells");
  for (const cell of report.absentBayArea) lines.push(`- ${cell.dataset} ${cell.year} ${cell.area}: ${cell.category}`);
  return lines.join("\n") + "\n";
}

export const COVERAGE_DOC_PATH = "docs/data-sources.md";

const DATASET_LABELS: Record<string, string> = {
  "hcai-ed-patient-county-sex": "Sex",
  "hcai-ed-patient-county-expected-payer": "Expected payer",
  "hcai-ed-patient-county-disposition": "Disposition",
};

/** Markdown rows documented in docs/data-sources.md, one per dataset, year, and scope. */
export function documentedCountRows(report: CoverageReport): string[] {
  return report.counts.map(
    (c) =>
      `| ${DATASET_LABELS[c.dataset]} | ${c.year} | ${c.expected} | ${c.reported} | ${c.suppressed} (${c.suppressedCode1} / ${c.suppressedCode2}) | ${c.unannotatedBlank} | ${c.absent} |`,
  );
}

function sectionBetween(doc: string, start: string, end: string): string | null {
  const a = doc.indexOf(start);
  if (a < 0) return null;
  const b = doc.indexOf(end, a + start.length);
  if (b < 0) return null;
  return doc.slice(a + start.length, b);
}

function tableRows(section: string): string[] {
  return section
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("|") && !line.startsWith("| Dataset") && !/^\|[-:| ]+\|$/.test(line));
}

/** Check the recorded coverage decision and the documented count tables. */
export function checkCoveragePolicy(root: string): string[] {
  const problems: string[] = [];
  if (COVERAGE_POLICY.minimumCoverage !== 0.95) {
    problems.push("coverage threshold must be 0.95, Mike's decision on Q-A1");
  }
  if (COVERAGE_POLICY.status !== "decided by Mike, relayed by Product Lead on Dec 30, 2026") {
    problems.push("coverage policy status must record Mike's decision on Q-A1 and Q-A2");
  }

  let report: CoverageReport;
  try {
    report = buildCoverageReport(root);
  } catch (error) {
    return [...problems, `coverage count failed: ${(error as Error).message}`];
  }

  const doc = readFileSync(join(root, COVERAGE_DOC_PATH), "utf8").replace(/\r\n?/g, "\n");
  const bay = sectionBetween(doc, "#### Bay Area counties", "#### California counties");
  const ca = sectionBetween(doc, "#### California counties", "#### Expected categories by year");
  if (bay === null || ca === null) {
    problems.push(`${COVERAGE_DOC_PATH}: coverage count tables are missing`);
    return problems;
  }
  const expectedBay = documentedCountRows(report).filter((_, i) => report.counts[i].scope === "bay-area");
  const expectedCa = documentedCountRows(report).filter((_, i) => report.counts[i].scope === "california");
  const compare = (label: string, documented: string[], expected: string[]) => {
    if (documented.length !== expected.length) {
      problems.push(`${COVERAGE_DOC_PATH}: ${label} table has ${documented.length} rows, computed ${expected.length}`);
    }
    const n = Math.max(documented.length, expected.length);
    for (let i = 0; i < n; i++) {
      if (documented[i] !== expected[i]) {
        problems.push(
          `${COVERAGE_DOC_PATH}: ${label} row ${i + 1} is "${documented[i] ?? "(missing)"}", computed "${expected[i] ?? "(none)"}"`,
        );
      }
    }
  };
  compare("Bay Area", tableRows(bay), expectedBay);
  compare("California", tableRows(ca), expectedCa);
  const extra: [string, string, () => string[], string][] = [
    ["sum evidence", "#### Sum evidence", () => absentEvidenceRows(root), "#### Payer near misses"],
    ["payer near misses", "#### Payer near misses", () => payerMismatchRows(root), "### Pre-2024 payer categories"],
    ["informational tiers", "### Informational tier counts", () => tierTableRows(informationalTierCounts(root)), ""] ,
  ];
  for (const [label, start, compute, end] of extra) {
    const a = doc.indexOf(start + "\n");
    if (a < 0) {
      problems.push(`${COVERAGE_DOC_PATH}: ${label} section is missing`);
      continue;
    }
    const b = end ? doc.indexOf(end + "\n", a + start.length) : doc.length;
    if (b < 0) {
      problems.push(`${COVERAGE_DOC_PATH}: ${label} section has no end`);
      continue;
    }
    const documented = doc
      .slice(a + start.length, b)
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.startsWith("|") && !/^\|[-:| ]+\|$/.test(line))
      .slice(1);
    let computed: string[];
    try {
      computed = compute();
    } catch (error) {
      problems.push(`${label} count failed: ${(error as Error).message}`);
      continue;
    }
    compare(label, documented, computed);
  }
  if (!doc.includes("Count an absent category row as a covered zero only when that county-year's reported categories sum exactly to its total; otherwise count it as not covered, and document the evidence")) {
    problems.push(`${COVERAGE_DOC_PATH}: Mike's absent-row decision is not recorded verbatim`);
  }
  if (!doc.includes("Q-A1: allow comparison and ranking at 95% or higher coverage of both numerator and denominator, with an incomplete label")) {
    problems.push(`${COVERAGE_DOC_PATH}: Mike's Q-A1 decision is not recorded verbatim`);
  }
  if (!doc.includes("Q-A2: show the reported counts with a clear incomplete label; no estimates")) {
    problems.push(`${COVERAGE_DOC_PATH}: Mike's Q-A2 decision is not recorded verbatim`);
  }
  return problems;
}

export interface TierCount {
  measure: string;
  group: "county" | "regional";
  cells: number;
  complete: number;
  incompleteComparable: number;
  reportedCountsOnly: number;
}

interface LoadedDataset {
  status: Map<string, Exclude<CellClass, "absent">>;
  byCountyYear: Map<string, EdSourceRow[]>;
  categories: Map<number, string[]>;
  areas: string[];
}

function loadDataset(root: string, path: string, categoryColumn: string): LoadedDataset {
  const rows = readEdSourceRows(readFileSync(join(root, path), "utf8"), categoryColumn);
  const status = new Map<string, Exclude<CellClass, "absent">>();
  for (const row of rows) {
    const key = `${row.area}|\u0000${row.year}|\u0000${row.category}`;
    if (status.has(key)) throw new Error(`duplicate row for ${row.area} ${row.year} ${row.category}`);
    status.set(key, classifyPresentRow(row).status);
  }
  return {
    status,
    byCountyYear: groupCountyYears(rows),
    categories: new Map(expectedCategoriesByYear(rows).map((e) => [e.year, e.categories])),
    areas: [...new Set(rows.map((r) => r.area))],
  };
}

function reportedCount(
  ds: LoadedDataset,
  areas: string[],
  year: number,
  categories: string[],
  confirmed?: Map<string, boolean>,
): { reported: number; expected: number } {
  let reported = 0;
  let expected = 0;
  for (const area of areas) {
    for (const category of categories) {
      expected++;
      const status = ds.status.get(`${area}|\u0000${year}|\u0000${category}`);
      if (status === "reported") reported++;
      else if (status === undefined && confirmed?.get(countyYearKey(area, year))) reported++;
    }
  }
  return { reported, expected };
}

/**
 * Informational tier counts for published ED values. Does not write atlas.json.
 * ED-rate population coverage uses county population rows for county and Bay Area
 * values, and the statewide row for California.
 */
export function informationalTierCounts(root: string): TierCount[] {
  const sex = loadDataset(root, RAW_FILES.edSex, "Gender");
  const payer = loadDataset(root, RAW_FILES.edPayer, "Expected Payer");
  const disposition = loadDataset(root, RAW_FILES.edDisposition, "Disposition");
  const confirmedSex = confirmedCountyYears(sex, disposition);
  const confirmedPayer = confirmedCountyYears(payer, sex);
  const confirmedDisposition = confirmedCountyYears(disposition, sex);
  const population = new Set(
    parseCsvRecords(readFileSync(join(root, RAW_FILES.population), "utf8"))
      .filter((row) => {
        const value = parseNumber(row["population"]);
        return value !== null && value > 0;
      })
      .map((row) => `${row["county"]}|${row["year"]}`),
  );
  const bay = BAY_AREA_COUNTIES.map((c) => c.name);
  const california = [
    ...new Set([
      ...sex.areas,
      ...disposition.areas,
      ...[...population].map((key) => key.split("|")[0]),
    ]),
  ]
    .filter((area) => !NON_RESIDENT_ED_COUNTIES.has(area) && area !== "California")
    .sort();

  const targets: { slug: string; areas: string[]; group: "county" | "regional" }[] = [
    ...BAY_AREA_COUNTIES.map((c) => ({ slug: c.slug, areas: [c.name], group: "county" as const })),
    { slug: "bay-area", areas: bay, group: "regional" },
    { slug: "california", areas: california, group: "regional" },
  ];

  const specs: {
    measure: string;
    ds: LoadedDataset;
    numerator: (year: number) => string[];
    denominator: (year: number) => string[];
    years: number[];
    populationDenominator: boolean;
    confirmed: Map<string, boolean>;
  }[] = [
    {
      measure: "ama_rate",
      ds: disposition,
      numerator: () => ["Left Against Medical Advice"],
      denominator: (year) => disposition.categories.get(year) ?? [],
      years: [...disposition.categories.keys()].sort((a, b) => a - b),
      populationDenominator: false,
      confirmed: confirmedDisposition,
    },
    {
      measure: "medi_cal_share",
      ds: payer,
      numerator: () => ["Medi-Cal"],
      denominator: (year) => payer.categories.get(year) ?? [],
      years: [...payer.categories.keys()].sort((a, b) => a - b),
      populationDenominator: false,
      confirmed: confirmedPayer,
    },
    {
      measure: "ed_rate",
      ds: sex,
      numerator: (year) => sex.categories.get(year) ?? [],
      denominator: (year) => sex.categories.get(year) ?? [],
      years: [...sex.categories.keys()]
        .filter((y) => y >= 2010 && population.has(`California|${y}`))
        .sort((a, b) => a - b),
      populationDenominator: true,
      confirmed: confirmedSex,
    },
  ];

  const out: TierCount[] = [];
  for (const spec of specs) {
    for (const group of ["county", "regional"] as const) {
      const counts: TierCount = {
        measure: spec.measure,
        group,
        cells: 0,
        complete: 0,
        incompleteComparable: 0,
        reportedCountsOnly: 0,
      };
      for (const target of targets.filter((t) => t.group === group)) {
        for (const year of spec.years) {
          const num = reportedCount(spec.ds, target.areas, year, spec.numerator(year), spec.confirmed);
          const den = spec.populationDenominator
            ? target.slug === "california"
              ? { reported: population.has(`California|${year}`) ? 1 : 0, expected: 1 }
              : {
                  reported: target.areas.filter((area) => population.has(`${area}|${year}`)).length,
                  expected: target.areas.length,
                }
            : reportedCount(spec.ds, target.areas, year, spec.denominator(year), spec.confirmed);
          const tier = coverageTier(num.reported, num.expected, den.reported, den.expected);
          counts.cells++;
          if (tier === "complete") counts.complete++;
          else if (tier === "incomplete-comparable") counts.incompleteComparable++;
          else counts.reportedCountsOnly++;
        }
      }
      out.push(counts);
    }
  }
  return out;
}

function countyYearKey(area: string, year: number): string {
  return `${area}|\u0000${year}`;
}

function groupCountyYears(rows: EdSourceRow[]): Map<string, EdSourceRow[]> {
  const map = new Map<string, EdSourceRow[]>();
  for (const row of rows) {
    const key = countyYearKey(row.area, row.year);
    const list = map.get(key);
    if (list) list.push(row);
    else map.set(key, [row]);
  }
  return map;
}

/** Sum of reported Encounters, or null if there are no rows or any row is suppressed or blank. */
export function usableCountyYearTotal(rows: EdSourceRow[] | undefined): number | null {
  if (!rows || rows.length === 0) return null;
  let sum = 0;
  for (const row of rows) {
    if (classifyPresentRow(row).status !== "reported") return null;
    sum += Number(row.encounters.trim());
  }
  return Number.isSafeInteger(sum) && sum >= 0 ? sum : null;
}

export type AbsentDecision =
  | "confirmed-zero"
  | "suppressed-or-blank"
  | "no-usable-total"
  | "sum-mismatch";

/** Mike's rule for absent category rows in one county-year. */
export function decideAbsentCells(rows: EdSourceRow[] | undefined, total: number | null): AbsentDecision {
  const present = rows ?? [];
  let sum = 0;
  for (const row of present) {
    if (classifyPresentRow(row).status !== "reported") return "suppressed-or-blank";
    sum += Number(row.encounters.trim());
  }
  if (total === null || !Number.isSafeInteger(total) || total < 0) return "no-usable-total";
  return sum === total ? "confirmed-zero" : "sum-mismatch";
}

function confirmedCountyYears(ds: LoadedDataset, reference: LoadedDataset): Map<string, boolean> {
  const out = new Map<string, boolean>();
  for (const [key, rows] of ds.byCountyYear) {
    const total = usableCountyYearTotal(reference.byCountyYear.get(key));
    out.set(key, decideAbsentCells(rows, total) === "confirmed-zero");
  }
  return out;
}

interface SumEvidence {
  label: string;
  scope: string;
  countyYears: number;
  matched: number;
  mismatched: number;
  noTotal: number;
  suppressedOrBlank: number;
  absentMatched: number;
  absentNotCovered: number;
}

function loadAll(root: string) {
  return {
    sex: loadDataset(root, RAW_FILES.edSex, "Gender"),
    payer: loadDataset(root, RAW_FILES.edPayer, "Expected Payer"),
    disposition: loadDataset(root, RAW_FILES.edDisposition, "Disposition"),
  };
}

function evidenceFor(
  label: string,
  scope: string,
  ds: LoadedDataset,
  reference: LoadedDataset,
  areas: string[],
  from: number,
  to: number,
  skipEmptyNonResident = false,
): SumEvidence {
  const e: SumEvidence = {
    label, scope, countyYears: 0, matched: 0, mismatched: 0, noTotal: 0, suppressedOrBlank: 0,
    absentMatched: 0, absentNotCovered: 0,
  };
  for (const [year, categories] of ds.categories) {
    if (year < from || year > to) continue;
    for (const area of areas) {
      const key = countyYearKey(area, year);
      const rows = ds.byCountyYear.get(key) ?? [];
      const have = new Set(rows.map((r) => r.category));
      const absent = categories.filter((c) => !have.has(c)).length;
      if (absent === 0) continue;
      // The comparison scope adds only non-resident areas that appear in that year.
      if (skipEmptyNonResident && rows.length === 0 && NON_RESIDENT_ED_COUNTIES.has(area)) continue;
      const decision = decideAbsentCells(rows, usableCountyYearTotal(reference.byCountyYear.get(key)));
      if (decision === "suppressed-or-blank") {
        e.suppressedOrBlank++;
        e.absentNotCovered += absent;
        continue;
      }
      e.countyYears++;
      if (decision === "confirmed-zero") {
        e.matched++;
        e.absentMatched += absent;
      } else {
        if (decision === "sum-mismatch") e.mismatched++;
        else e.noTotal++;
        e.absentNotCovered += absent;
      }
    }
  }
  return e;
}

function evidenceScopes(sex: LoadedDataset, includeNonResident = false): { name: string; areas: string[]; extra?: boolean }[] {
  const california = sex.areas.filter((a) => !NON_RESIDENT_ED_COUNTIES.has(a)).sort();
  const scopes: { name: string; areas: string[]; extra?: boolean }[] = [
    { name: "58 California counties", areas: california },
    { name: "9 Bay Area counties", areas: BAY_AREA_COUNTIES.map((c) => c.name) },
  ];
  if (includeNonResident) {
    scopes.push({ name: "58 counties plus non-resident areas", areas: [...sex.areas].sort(), extra: true });
  }
  return scopes;
}

function evidenceTable(rows: SumEvidence[]): string[] {
  return rows.map(
    (e) =>
      `| ${e.label} | ${e.scope} | ${e.matched}/${e.countyYears} | ${e.mismatched} | ${e.noTotal} | ${e.suppressedOrBlank} | ${e.absentMatched} | ${e.absentNotCovered} |`,
  );
}

export const EVIDENCE_HEADER =
  "| Dataset and reference total | Area | County-years with exact match | Sum mismatch | No usable total | County-years with suppressed or blank cells | Absent cells counted as covered zero | Absent cells not covered |";

export function absentEvidenceRows(root: string): string[] {
  const { sex, payer, disposition } = loadAll(root);
  const rows: SumEvidence[] = [];
  const specs: [string, LoadedDataset, LoadedDataset, number, number][] = [
    ["Sex vs disposition, 2008–2025", sex, disposition, 2008, 2025],
    ["Expected payer vs sex, 2008–2023", payer, sex, 2008, 2023],
    ["Expected payer vs sex, 2024–2025", payer, sex, 2024, 2025],
    ["Disposition vs sex, 2008–2025", disposition, sex, 2008, 2025],
  ];
  for (const [label, ds, ref, from, to] of specs) {
    for (const scope of evidenceScopes(sex, true)) {
      rows.push(evidenceFor(label, scope.name, ds, ref, scope.areas, from, to, scope.extra));
    }
  }
  return evidenceTable(rows);
}

/** Supporting evidence from the race group file, which is not committed. */
export function raceEvidenceRows(root: string, path: string): string[] {
  const { sex } = loadAll(root);
  const rows = readEdSourceRows(readFileSync(path, "utf8"), "Race Group");
  classifyAll(rows);
  const status = new Map<string, Exclude<CellClass, "absent">>();
  for (const row of rows) {
    status.set(`${row.area}|\u0000${row.year}|\u0000${row.category}`, classifyPresentRow(row).status);
  }
  const race: LoadedDataset = {
    status,
    byCountyYear: groupCountyYears(rows),
    categories: new Map(expectedCategoriesByYear(rows).map((e) => [e.year, e.categories])),
    areas: [...new Set(rows.map((r) => r.area))],
  };
  return evidenceTable(
    evidenceScopes(sex, true).map((scope) =>
      evidenceFor("Race group vs sex, 2008–2025", scope.name, race, sex, scope.areas, 2008, 2025, scope.extra),
    ),
  );
}

/** Payer county-years with absent cells whose reported sum differs from the sex-file total. */
export function payerMismatchRows(root: string): string[] {
  const { sex, payer } = loadAll(root);
  const out: string[] = [];
  for (const year of [...payer.categories.keys()].sort((a, b) => a - b)) {
    for (const area of [...sex.areas].sort()) {
      const key = countyYearKey(area, year);
      const rows = payer.byCountyYear.get(key) ?? [];
      const have = new Set(rows.map((r) => r.category));
      if ((payer.categories.get(year) ?? []).every((c) => have.has(c))) continue;
      const total = usableCountyYearTotal(sex.byCountyYear.get(key));
      if (decideAbsentCells(rows, total) !== "sum-mismatch" || total === null) continue;
      const sum = usableCountyYearTotal(rows) ?? 0;
      const fmt = (n: number) => n.toLocaleString("en-US");
      out.push(`| ${area} | ${year} | ${fmt(sum)} | ${fmt(total)} | ${fmt(total - sum)} |`);
    }
  }
  return out;
}

export function tierTableRows(counts: TierCount[]): string[] {
  return counts.map(
    (c) =>
      `| ${c.measure} | ${c.group === "county" ? "Bay Area counties" : "Bay Area and California"} | ${c.cells} | ${c.complete} | ${c.incompleteComparable} | ${c.reportedCountsOnly} |`,
  );
}
