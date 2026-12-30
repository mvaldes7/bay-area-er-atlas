/**
 * M7-3 coverage policy support: classify ED source cells and count expected cells.
 *
 * This module only reads the three ED county files. It does not change published
 * atlas.json. The coverage threshold is not set here; see COVERAGE_POLICY.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BAY_AREA_COUNTIES, NON_RESIDENT_ED_COUNTIES, RAW_FILES } from "./constants";
import { parseCsv } from "./csv";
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
 * Q-A1 and Q-A2 are Mike's decisions and are still open.
 * Do not put a number in minimumCoverage or choose a display behavior here.
 */
export const COVERAGE_POLICY = {
  minimumCoverage: null,
  inadequateCoverageDisplay: null,
  status: "pending Mike's decision Q-A1/Q-A2",
} as const;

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

/** Check the coverage policy placeholder and the documented count tables. */
export function checkCoveragePolicy(root: string): string[] {
  const problems: string[] = [];
  if (COVERAGE_POLICY.minimumCoverage !== null || COVERAGE_POLICY.inadequateCoverageDisplay !== null) {
    problems.push("coverage threshold or display behavior is set before Mike's decision on Q-A1 and Q-A2");
  }
  if (COVERAGE_POLICY.status !== "pending Mike's decision Q-A1/Q-A2") {
    problems.push("coverage policy status must stay pending Mike's decision Q-A1/Q-A2 until that decision is recorded");
  }

  let report: CoverageReport;
  try {
    report = buildCoverageReport(root);
  } catch (error) {
    return [...problems, `coverage count failed: ${(error as Error).message}`];
  }

  const doc = readFileSync(join(root, COVERAGE_DOC_PATH), "utf8");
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
  if (!doc.includes("pending Mike's decision Q-A1/Q-A2")) {
    problems.push(`${COVERAGE_DOC_PATH}: coverage policy does not say the threshold is pending Mike's decision Q-A1/Q-A2`);
  }
  return problems;
}
