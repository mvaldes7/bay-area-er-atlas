import { parseCsvRecords, parseNumber } from "./csv";
import {
  BAY_AREA,
  BAY_AREA_COUNTIES,
  CALIFORNIA,
  ICD_BREAK,
  NON_RESIDENT_ED_COUNTIES,
  POPULATION_VINTAGE_BREAK,
  PQI_PARTIAL_YEAR,
  PRELIMINARY_YEARS,
  RISK_ADJUSTMENT_BREAK_DETAIL,
} from "./constants";
import type { Atlas, Cell, MeasureMeta, SourceFile, Suppression } from "./types";
import { coverageTier } from "./coverage";

export interface RawInputs {
  edSex: string;
  edPayer: string;
  edDisposition: string;
  pqi: string;
  population: string;
}

export const round1 = (x: number): number => Math.round(x * 10) / 10;

const BAY_NAMES = BAY_AREA_COUNTIES.map((c) => c.name);

/** One parsed source cell: a count, or a suppressed placeholder. */
interface SourceCell {
  area: string;
  year: number;
  category: string;
  count: number | null;
  suppressed?: Suppression;
}

function readSuppression(rec: Record<string, string>): Suppression | undefined {
  const code = parseNumber(rec["AnnotationCode"] ?? rec["__col4"]);
  if (code === null) return undefined;
  const description = (rec["AnnotationDesc"] ?? rec["__col5"] ?? "").trim();
  return { code, description: description || "Cell suppressed" };
}

export function readEdCells(text: string, categoryKey: string): SourceCell[] {
  return parseCsvRecords(text).map((rec) => {
    const yearKey = "Service Year" in rec ? "Service Year" : "Service year";
    const suppressed = readSuppression(rec);
    const count = parseNumber(rec["Encounters"]);
    return {
      area: rec["Patient County"],
      year: Number(rec[yearKey]),
      category: rec[categoryKey],
      // Architect rule: a suppressed cell is null with its code, never 0.
      count: suppressed ? null : count,
      ...(suppressed ? { suppressed } : {}),
    };
  });
}

export function readPopulation(text: string): Map<string, number> {
  const map = new Map<string, number>();
  for (const rec of parseCsvRecords(text)) {
    const pop = parseNumber(rec["population"]);
    if (pop !== null) map.set(`${rec["county"]}|${rec["year"]}`, pop);
  }
  return map;
}

function groupBy<T>(items: T[], key: (t: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const it of items) {
    const k = key(it);
    const arr = m.get(k);
    if (arr) arr.push(it);
    else m.set(k, [it]);
  }
  return m;
}

const yearsOf = (cells: { year: number }[]) =>
  [...new Set(cells.map((c) => c.year))].filter(Number.isFinite).sort((a, b) => a - b);

/**
 * A share or rate whose numerator is one category and whose denominator is the
 * sum of all visible categories (suppressed cells are excluded and counted).
 */
function categoryShare(
  cells: SourceCell[],
  isNumerator: (category: string) => boolean,
  multiplier: number,
  expectedCategories: string[] = [],
): Cell {
  const categories = expectedCategories.length > 0
    ? expectedCategories
    : [...new Set(cells.map((c) => c.category))];
  const denominatorCoverage = {
    reported: categories.filter((category) =>
      cells.some((c) => c.category === category && c.count !== null),
    ).length,
    expected: categories.length,
  };
  const numCells = cells.filter((c) => isNumerator(c.category));
  const numeratorCoverage = {
    reported: numCells.filter((c) => c.count !== null).length,
    expected: 1,
  };
  const suppressedNum = numCells.find((c) => c.suppressed);
  const visible = cells.filter((c) => c.count !== null);
  const denominator = visible.reduce((s, c) => s + (c.count as number), 0);
  const suppressedCount = cells.filter((c) => c.suppressed).length;
  const extra = suppressedCount > 0 ? { denominatorSuppressedCells: suppressedCount } : {};
  const metadata = {
    numeratorCoverage,
    denominatorCoverage,
  };
  if (cells.length === 0) {
    return {
      value: null,
      numerator: null,
      denominator: null,
      missing: "no_data",
      completeness: { status: "unavailable" },
      ...metadata,
      comparisonEligibility: "ineligible",
      rankingEligibility: "ineligible",
    };
  }
  if (numCells.length === 0 || numeratorCoverage.reported === 0) {
    const result: Cell = {
      value: null,
      numerator: null,
      denominator,
      missing: "no_data",
      completeness: { status: "unavailable" },
      ...extra,
      ...metadata,
      comparisonEligibility: "ineligible",
      rankingEligibility: "ineligible",
    };
    if (suppressedNum) result.suppressed = suppressedNum.suppressed;
    return result;
  }
  const numerator = numCells.reduce((s, c) => s + (c.count as number), 0);
  if (denominator === 0) {
    return {
      value: null,
      numerator: null,
      denominator: 0,
      missing: "no_data",
      completeness: { status: "unavailable" },
      ...extra,
      ...metadata,
      comparisonEligibility: "ineligible",
      rankingEligibility: "ineligible",
    };
  }
  const tier = coverageTier(
    numeratorCoverage.reported,
    numeratorCoverage.expected,
    denominatorCoverage.reported,
    denominatorCoverage.expected,
  );
  const eligibility = tier === "reported-counts-only" ? "ineligible" : "eligible";
  const completeness = tier === "complete" ? "complete" : "partial";
  return {
    value: round1((numerator * multiplier) / denominator),
    numerator,
    denominator,
    completeness: { status: completeness },
    ...metadata,
    comparisonEligibility: eligibility,
    rankingEligibility: eligibility,
    ...extra,
  };
}

/** Sum cells for an aggregate area (Bay Area or California) before dividing. */
function aggregateShare(
  byArea: Map<string, SourceCell[]>,
  areas: string[],
  year: number,
  isNumerator: (category: string) => boolean,
  multiplier: number,
  expectedCategories: string[] = [],
): Cell {
  const cells = areas.flatMap((a) => (byArea.get(`${a}|${year}`) ?? []));
  const visibleNum = cells.filter((c) => isNumerator(c.category) && c.count !== null);
  const visible = cells.filter((c) => c.count !== null);
  const suppressedCount = cells.filter((c) => c.suppressed).length;
  const categories = expectedCategories.length > 0
    ? expectedCategories
    : [...new Set(cells.map((c) => c.category))];
  const numeratorCoverage = {
    reported: visibleNum.length,
    expected: areas.length,
  };
  const denominatorCoverage = {
    reported: categories.length === 0
      ? visible.length
      : areas.reduce((sum, area) => {
          const areaCells = byArea.get(`${area}|${year}`) ?? [];
          return sum + categories.filter((category) =>
            areaCells.some((c) => c.category === category && c.count !== null),
          ).length;
        }, 0),
    expected: categories.length === 0 ? areas.length : areas.length * categories.length,
  };
  const metadata = { numeratorCoverage, denominatorCoverage };
  if (visible.length === 0) {
    const suppressed = cells.find((c) => isNumerator(c.category) && c.suppressed)?.suppressed;
    return {
      value: null,
      numerator: null,
      denominator: null,
      ...(suppressed ? { suppressed } : { missing: "no_data" }),
      completeness: { status: "unavailable" },
      ...metadata,
      comparisonEligibility: "ineligible",
      rankingEligibility: "ineligible",
    };
  }
  const numerator = visibleNum.reduce((s, c) => s + (c.count as number), 0);
  const denominator = visible.reduce((s, c) => s + (c.count as number), 0);
  if (visibleNum.length === 0) {
    const suppressed = cells.find((c) => isNumerator(c.category) && c.suppressed)?.suppressed;
    return {
      value: null,
      numerator: null,
      denominator,
      ...(suppressed ? { suppressed } : { missing: "no_data" }),
      completeness: { status: "unavailable" },
      ...metadata,
      comparisonEligibility: "ineligible",
      rankingEligibility: "ineligible",
      ...(suppressedCount > 0 ? { denominatorSuppressedCells: suppressedCount } : {}),
    };
  }
  if (denominator === 0) {
    return {
      value: null,
      numerator: null,
      denominator: 0,
      missing: "no_data",
      completeness: { status: "unavailable" },
      ...metadata,
      comparisonEligibility: "ineligible",
      rankingEligibility: "ineligible",
    };
  }
  const tier = coverageTier(
    numeratorCoverage.reported,
    numeratorCoverage.expected,
    denominatorCoverage.reported,
    denominatorCoverage.expected,
  );
  const eligibility = tier === "reported-counts-only" ? "ineligible" : "eligible";
  const completeness = tier === "complete" ? "complete" : "partial";
  return {
    value: round1((numerator * multiplier) / denominator),
    numerator,
    denominator,
    completeness: { status: completeness },
    ...metadata,
    comparisonEligibility: eligibility,
    rankingEligibility: eligibility,
    ...(suppressedCount > 0 ? { denominatorSuppressedCells: suppressedCount } : {}),
  };
}

function californiaResidentAreas(cells: SourceCell[]): string[] {
  return [...new Set(cells.map((c) => c.area))]
    .filter((a) => !NON_RESIDENT_ED_COUNTIES.has(a))
    .sort();
}

type Values = Record<string, Record<string, Cell>>;

function emptyValues(): Values {
  const v: Values = {};
  for (const c of BAY_AREA_COUNTIES) v[c.slug] = {};
  v[BAY_AREA.slug] = {};
  v[CALIFORNIA.slug] = {};
  return v;
}

/**
 * The ED sex file is the source of visit totals because it has no suppressed
 * cells. If HCAI ever suppresses or blanks a cell, totals would silently
 * undercount, so stop the pipeline instead.
 */
export function assertNoSuppressedEdSexCells(cells: SourceCell[]): void {
  const bad = cells.filter((c) => c.suppressed || c.count === null);
  if (bad.length > 0) {
    const sample = bad
      .slice(0, 5)
      .map((c) => `${c.area} ${c.year} ${c.category}${c.suppressed ? ` (code ${c.suppressed.code})` : " (blank)"}`)
      .join("; ");
    throw new Error(
      `ED sex file has ${bad.length} suppressed or blank cell(s), so visit totals would undercount: ${sample}. ` +
        "Update buildEdRate to handle suppression before rebuilding.",
    );
  }
}

/** ER treat-and-release visits per 1,000 residents (ED sex file + DOF E-2). */
export function buildEdRate(edSexText: string, pop: Map<string, number>, referenceText?: string) {
  const cells = readEdCells(edSexText, "Gender");
  assertNoSuppressedEdSexCells(cells);
  const byArea = groupBy(cells, (c) => `${c.area}|${c.year}`);
  const referenceByArea = referenceText
    ? groupBy(readEdCells(referenceText, "Disposition"), (c) => `${c.area}|${c.year}`)
    : new Map<string, SourceCell[]>();
  const years = yearsOf(cells).filter((y) => pop.has(`California|${y}`));
  const caAreas = [
    ...new Set([
      ...californiaResidentAreas(cells),
      ...[...pop.keys()]
        .map((key) => key.split("|")[0])
        .filter((area) => area !== CALIFORNIA.name && !NON_RESIDENT_ED_COUNTIES.has(area)),
    ]),
  ].sort();
  const values = emptyValues();

  const sumArea = (areas: string[], year: number) => {
    const cs = areas.flatMap((a) => byArea.get(`${a}|${year}`) ?? []);
    return { total: cs.reduce((s, c) => s + (c.count ?? 0), 0), n: cs.length };
  };

  const expectedCategoriesByYear = new Map(
    years.map((year) => [year, [...new Set(cells.filter((c) => c.year === year).map((c) => c.category))]]),
  );
  const numeratorCoverage = (areas: string[], year: number) => {
    const expectedCategories = expectedCategoriesByYear.get(year) ?? [];
    let reported = 0;
    for (const area of areas) {
      const sourceCells = byArea.get(`${area}|${year}`) ?? [];
      const present = new Set(sourceCells.map((c) => c.category));
      reported += present.size;
      const absentCount = expectedCategories.filter((category) => !present.has(category)).length;
      if (absentCount === 0 || !referenceText) continue;
      const referenceCells = referenceByArea.get(`${area}|${year}`) ?? [];
      if (referenceCells.length === 0 || referenceCells.some((c) => c.count === null || c.suppressed)) continue;
      const sourceTotal = sourceCells.reduce((sum, c) => sum + (c.count ?? 0), 0);
      const referenceTotal = referenceCells.reduce((sum, c) => sum + (c.count ?? 0), 0);
      if (sourceTotal === referenceTotal) reported += absentCount;
    }
    return { reported, expected: areas.length * expectedCategories.length };
  };
  const makeRateCell = (
    total: number,
    numeratorCells: number,
    population: number | null,
    numCoverage: ReturnType<typeof numeratorCoverage>,
    denCoverage: { reported: number; expected: number },
  ): Cell => {
    const availablePopulation = population !== null;
    const metadata = {
      numeratorCoverage: numCoverage,
      denominatorCoverage: denCoverage,
    };
    const unavailable = (
      missing: "no_data" | "no_population",
      denominator: number | null,
      numerator: number | null,
    ): Cell => ({
      value: null,
      numerator,
      denominator,
      missing,
      completeness: { status: "unavailable" },
      ...metadata,
      comparisonEligibility: "ineligible",
      rankingEligibility: "ineligible",
    });
    if (numeratorCells === 0) return unavailable("no_data", population, null);
    if (!availablePopulation) return unavailable("no_population", null, total);
    if (population <= 0) return unavailable("no_population", population, total);
    const tier = coverageTier(
      numCoverage.reported,
      numCoverage.expected,
      denCoverage.reported,
      denCoverage.expected,
    );
    const eligibility = tier === "reported-counts-only" ? "ineligible" : "eligible";
    return {
      value: round1((total * 1000) / population),
      numerator: total,
      denominator: population,
      completeness: { status: tier === "complete" ? "complete" : "partial" },
      ...metadata,
      comparisonEligibility: eligibility,
      rankingEligibility: eligibility,
    };
  };

  for (const year of years) {
    for (const county of BAY_AREA_COUNTIES) {
      const area = [county.name];
      const { total, n } = sumArea(area, year);
      const population = pop.get(`${county.name}|${year}`) ?? null;
      values[county.slug][String(year)] = makeRateCell(
        total,
        n,
        population,
        numeratorCoverage(area, year),
        { reported: population === null ? 0 : 1, expected: 1 },
      );
    }
    const ba = sumArea(BAY_NAMES, year);
    const baPopCoverage = {
      reported: BAY_NAMES.filter((name) => pop.has(`${name}|${year}`)).length,
      expected: BAY_NAMES.length,
    };
    const baPop = BAY_NAMES.reduce((sum, name) => sum + (pop.get(`${name}|${year}`) ?? 0), 0);
    values[BAY_AREA.slug][String(year)] = makeRateCell(
      ba.total,
      ba.n,
      baPopCoverage.reported > 0 ? baPop : null,
      numeratorCoverage(BAY_NAMES, year),
      baPopCoverage,
    );
    const ca = sumArea(caAreas, year);
    const caPop = pop.get(`California|${year}`) ?? null;
    values[CALIFORNIA.slug][String(year)] = makeRateCell(
      ca.total,
      ca.n,
      caPop,
      numeratorCoverage(caAreas, year),
      { reported: caPop === null ? 0 : 1, expected: 1 },
    );
  }
  const allYears = yearsOf(cells);
  return { values, years, droppedYears: allYears.filter((y) => !years.includes(y)) };
}

function buildCategoryMeasure(
  text: string,
  categoryKey: string,
  isNumerator: (category: string) => boolean,
  multiplier: number,
) {
  const cells = readEdCells(text, categoryKey);
  const byArea = groupBy(cells, (c) => `${c.area}|${c.year}`);
  const years = yearsOf(cells);
  const caAreas = californiaResidentAreas(cells);
  const values = emptyValues();
  for (const year of years) {
    const expectedCategories = [...new Set(cells.filter((c) => c.year === year).map((c) => c.category))].sort();
    for (const county of BAY_AREA_COUNTIES) {
      values[county.slug][String(year)] = categoryShare(
        byArea.get(`${county.name}|${year}`) ?? [],
        isNumerator,
        multiplier,
        expectedCategories,
      );
    }
    values[BAY_AREA.slug][String(year)] = aggregateShare(byArea, BAY_NAMES, year, isNumerator, multiplier, expectedCategories);
    values[CALIFORNIA.slug][String(year)] = aggregateShare(byArea, caAreas, year, isNumerator, multiplier, expectedCategories);
  }
  const suppressedBay = cells.filter((c) => c.suppressed && BAY_NAMES.includes(c.area)).length;
  return { values, years, suppressedBay };
}

/** Left against medical advice per 1,000 ER encounters (ED disposition file). */
export const buildAmaRate = (text: string) =>
  buildCategoryMeasure(text, "Disposition", (c) => c === "Left Against Medical Advice", 1000);

/** Medi-Cal share of ER visits with a visible payer (ED expected payer file). */
export const buildMediCalShare = (text: string) =>
  buildCategoryMeasure(text, "Expected Payer", (c) => c === "Medi-Cal", 100);

/** Preventable hospitalizations, risk-adjusted rate per 100,000 (PQI file). */
export function buildPqi(text: string, pqiCode: string) {
  const recs = parseCsvRecords(text).filter((r) => r["PQI"] === pqiCode);
  const years = [...new Set(recs.map((r) => Number(r["Year"])))].sort((a, b) => a - b);
  const byKey = new Map(recs.map((r) => [`${r["County"]}|${r["Year"]}`, r]));
  const values = emptyValues();
  let suppressedWithPublishedRate = 0;
  let suppressedWithPublishedRateStatewide = 0;
  /** County-years (Bay Area) with a blank count and a printed rate but no annotation code (A-30). */
  const blankCountCells: { county: string; year: number }[] = [];

  const toCell = (r: Record<string, string> | undefined, year: number): Cell => {
    const era = year <= ICD_BREAK ? "ICD-9" : "ICD-10";
    const sfx = era === "ICD-9" ? "ICD9" : "ICD10";
    if (!r) {
      return {
        value: null,
        numerator: null,
        denominator: null,
        missing: "no_data",
        era,
        ...(year === PQI_PARTIAL_YEAR.year ? { coverage: PQI_PARTIAL_YEAR.coverage } : {}),
      };
    }
    const suppressed = readSuppression(r);
    if (suppressed) {
      if (parseNumber(r[`RiskAdjRate_${sfx}`]) !== null) {
        if (r["County"] === "STATEWIDE") suppressedWithPublishedRateStatewide++;
        else suppressedWithPublishedRate++;
      }
      return {
        value: null,
        numerator: null,
        denominator: null,
        suppressed,
        era,
        ...(year === PQI_PARTIAL_YEAR.year ? { coverage: PQI_PARTIAL_YEAR.coverage } : {}),
      };
    }
    const rate = parseNumber(r[`RiskAdjRate_${sfx}`]);
    const count = parseNumber(r[`Count_${sfx}`]);
    // A-30: HCAI blanks counts under 11 for PQI #15 (see the data dictionary), but
    // the ICD-9-era rows print a rate with no annotation code. Treat a blank count
    // with a printed rate as a small-number suppression: null value plus code 1,
    // never zero, and flag it as inferred because the source gave no code.
    if (count === null && rate !== null) {
      if (r["County"] !== "STATEWIDE") blankCountCells.push({ county: r["County"], year });
      return {
        value: null,
        numerator: null,
        denominator: null,
        suppressed: {
          code: 1,
          description:
            "Small numbers (count under 11 not displayed; the source row has no annotation code, so code 1 was assigned here)",
          inferred: true,
        },
        era,
        ...(year === PQI_PARTIAL_YEAR.year ? { coverage: PQI_PARTIAL_YEAR.coverage } : {}),
      };
    }
    return {
      value: rate === null ? null : round1(rate),
      numerator: count,
      denominator: parseNumber(r[`Population_${sfx}`]),
      ...(rate === null ? { missing: "no_data" as const } : {}),
      era,
      ...(year === PQI_PARTIAL_YEAR.year ? { coverage: PQI_PARTIAL_YEAR.coverage } : {}),
    };
  };

  for (const year of years) {
    for (const county of BAY_AREA_COUNTIES) {
      values[county.slug][String(year)] = toCell(byKey.get(`${county.name}|${year}`), year);
    }
    values[BAY_AREA.slug][String(year)] = {
      value: null,
      numerator: null,
      denominator: null,
      missing: "not_published",
      era: year <= ICD_BREAK ? "ICD-9" : "ICD-10",
      ...(year === PQI_PARTIAL_YEAR.year ? { coverage: PQI_PARTIAL_YEAR.coverage } : {}),
    };
    values[CALIFORNIA.slug][String(year)] = toCell(byKey.get(`STATEWIDE|${year}`), year);
  }
  const description = recs.find((r) => Number(r["Year"]) === years[years.length - 1])?.["PQIDescription"] ?? "";
  return { values, years, suppressedWithPublishedRate, suppressedWithPublishedRateStatewide, blankCountCells, description };
}

/** "PQI #15 Marin 2007–2015, Napa 2005–2009 and 2012–2015" style summary for the data notes. */
export function summarizeBlankCountCells(cells: { county: string; year: number }[]): string {
  const byCounty = new Map<string, number[]>();
  for (const c of cells) byCounty.set(c.county, [...(byCounty.get(c.county) ?? []), c.year]);
  const ranges = (years: number[]): string => {
    const ys = [...new Set(years)].sort((a, b) => a - b);
    const out: string[] = [];
    for (let i = 0; i < ys.length; ) {
      let j = i;
      while (j + 1 < ys.length && ys[j + 1] === ys[j] + 1) j++;
      out.push(j > i ? `${ys[i]}–${ys[j]}` : `${ys[i]}`);
      i = j + 1;
    }
    return out.length > 1 ? `${out.slice(0, -1).join(", ")} and ${out[out.length - 1]}` : out[0];
  };
  return [...byCounty.entries()].map(([county, years]) => `${county} ${ranges(years)}`).join(", ");
}

const ED_COMPARISON = [
  { id: BAY_AREA.slug, label: "Bay Area" },
  { id: CALIFORNIA.slug, label: "California" },
];
const PQI_COMPARISON = [{ id: CALIFORNIA.slug, label: "California (statewide)" }];

const SAME_HOSPITAL_NOTE =
  "Counts ER visits by where patients live. Visits that ended in an admission to the same hospital are not included.";
const PRELIM_NOTE = "2025 HCAI data and the 2025 population estimate are preliminary.";

const PAYER_RECONCILIATION_REF = "docs/data-sources.md#payer-vs-sex-file-reconciliation-m7-8";

export function buildPayerReconciliation(
  inputs: Pick<RawInputs, "edSex" | "edPayer" | "edDisposition">,
  sources: SourceFile[],
): Atlas["payerReconciliation"] {
  const sexCells = readEdCells(inputs.edSex, "Gender");
  const payerCells = readEdCells(inputs.edPayer, "Expected Payer");
  const dispCells = readEdCells(inputs.edDisposition, "Disposition");

  const sexByArea = groupBy(sexCells, (c) => `${c.area}|${c.year}`);
  const payerByArea = groupBy(payerCells, (c) => `${c.area}|${c.year}`);
  const dispByArea = groupBy(dispCells, (c) => `${c.area}|${c.year}`);

  const years = [...new Set([...yearsOf(sexCells), ...yearsOf(payerCells)])].sort((a, b) => a - b);
  const caAreas = [
    ...new Set([...californiaResidentAreas(sexCells), ...californiaResidentAreas(payerCells)]),
  ].sort();

  const sexSourceVersion = sources.find((s) => s.path.endsWith("ed_sex_by_county.csv"))?.sha256 ?? "unknown";
  const payerSourceVersion = sources.find((s) => s.path.endsWith("ed_expected_payer_by_county.csv"))?.sha256 ?? "unknown";

  const sumAreas = (byArea: Map<string, SourceCell[]>, areas: string[], year: number) => {
    let total = 0;
    let suppressed = 0;
    for (const area of areas) {
      for (const c of byArea.get(`${area}|${year}`) ?? []) {
        if (c.count !== null) total += c.count;
        if (c.suppressed) suppressed++;
      }
    }
    return { total, suppressed };
  };

  const scopeList: { slug: string; areas: string[] }[] = [
    ...BAY_AREA_COUNTIES.map((c) => ({ slug: c.slug, areas: [c.name] })),
    { slug: BAY_AREA.slug, areas: BAY_NAMES },
    { slug: CALIFORNIA.slug, areas: caAreas },
  ];

  const entries: NonNullable<Atlas["payerReconciliation"]> = [];
  for (const year of years) {
    for (const scope of scopeList) {
      const sex = sumAreas(sexByArea, scope.areas, year);
      const payer = sumAreas(payerByArea, scope.areas, year);
      const disp = sumAreas(dispByArea, scope.areas, year);
      const difference = sex.total - payer.total;
      const resolutionStatus = difference === 0 ? "matched" : "unresolved";
      entries.push({
        year,
        area: scope.slug,
        sexTotal: sex.total,
        payerTotal: payer.total,
        dispositionTotal: disp.total,
        difference,
        payerSuppressedCells: payer.suppressed,
        dispositionSuppressedCells: disp.suppressed,
        sexSourceVersion,
        payerSourceVersion,
        resolutionStatus,
        explanationRef: PAYER_RECONCILIATION_REF,
        ...(resolutionStatus === "unresolved"
          ? {
              warning: `Reported payer encounters (${payer.total.toLocaleString("en-US")}) differ from sex-file visits (${sex.total.toLocaleString("en-US")}) by ${difference > 0 ? "+" : ""}${difference.toLocaleString("en-US")}; cause unresolved in HCAI public docs.`,
            }
          : {}),
      });
    }
  }
  return entries;
}

export function buildAtlas(inputs: RawInputs, sources: SourceFile[]): Atlas {
  const pop = readPopulation(inputs.population);
  const ed = buildEdRate(inputs.edSex, pop, inputs.edDisposition);
  const ama = buildAmaRate(inputs.edDisposition);
  const medi = buildMediCalShare(inputs.edPayer);
  const pqi90 = buildPqi(inputs.pqi, "90");
  const pqi15 = buildPqi(inputs.pqi, "15");
  const payerReconciliation = buildPayerReconciliation(inputs, sources) ?? [];

  const last = (ys: number[]) => ys[ys.length - 1];
  const popBreak = { after: POPULATION_VINTAGE_BREAK, label: "Population estimates change vintage (2019 to 2020)" };
  const icdBreak = {
    after: ICD_BREAK,
    label: "Coding changes from ICD-9 to ICD-10 (2015 to 2016)",
    detail: RISK_ADJUSTMENT_BREAK_DETAIL,
  };
  const pqiPartialYears = [
    { year: PQI_PARTIAL_YEAR.year, label: PQI_PARTIAL_YEAR.label, note: PQI_PARTIAL_YEAR.note },
  ];

  const measures: MeasureMeta[] = [
    {
      id: "ed_rate",
      label: "ER treat-and-release visits per 1,000 residents",
      shortLabel: "ER visits",
      unit: "per 1,000 residents",
      denominator: "County residents, DOF E-2 July 1 estimate of the same year",
      scaleGroup: "per1000",
      years: ed.years,
      defaultYear: last(ed.years),
      breaks: [popBreak],
      preliminaryYears: PRELIMINARY_YEARS,
      partialYears: [],
      comparison: ED_COMPARISON,
      source: "HCAI ED characteristics by patient county (sex file) and California DOF E-2",
      sqlQuery: "sql/03_analysis_queries.sql Q1 and Q2; sql/04_atlas_measures.sql A1",
      notes: [SAME_HOSPITAL_NOTE, PRELIM_NOTE],
      higherIs: "More ER visits per resident",
    },
    {
      id: "ama_rate",
      label: "Left against medical advice per 1,000 ER encounters",
      shortLabel: "Left against advice",
      unit: "per 1,000 ER encounters",
      denominator: "ER encounters by county residents with a visible disposition (not residents)",
      scaleGroup: "per1000",
      years: ama.years,
      defaultYear: last(ama.years),
      breaks: [],
      preliminaryYears: PRELIMINARY_YEARS,
      partialYears: [],
      comparison: ED_COMPARISON,
      source: "HCAI ED characteristics by patient county (disposition file)",
      sqlQuery: "sql/03_analysis_queries.sql Q5; sql/04_atlas_measures.sql A2",
      notes: [SAME_HOSPITAL_NOTE, "The data cannot say why people leave. There is no public wait-time data.", PRELIM_NOTE],
      higherIs: "More patients leaving before treatment ends",
    },
    {
      id: "medi_cal_share",
      label: "Medi-Cal share of visits with a reported payer",
      shortLabel: "Medi-Cal share",
      unit: "% of reported payer encounters",
      denominator: "Sum of reported payer encounters (expected payer file, excluding suppressed cells)",
      scaleGroup: "percent",
      years: medi.years,
      defaultYear: last(medi.years),
      breaks: [],
      preliminaryYears: PRELIMINARY_YEARS,
      partialYears: [],
      comparison: ED_COMPARISON,
      source: "HCAI ED characteristics by patient county (expected payer file)",
      sqlQuery: "sql/03_analysis_queries.sql Q3 and Q4; sql/04_atlas_measures.sql A3 and A6",
      notes: [
        SAME_HOSPITAL_NOTE,
        "Payer is recorded at the visit. It is not a measure of coverage or access. Medi-Cal coverage expanded in 2014.",
        PRELIM_NOTE,
      ],
      higherIs: "A larger share of visits paid by Medi-Cal",
    },
    {
      id: "pqi_90",
      label: "Preventable hospitalizations per 100,000 adults (risk-adjusted)",
      shortLabel: "Preventable hospitalizations",
      unit: "per 100,000 adults",
      denominator: "Adults 18 and over at risk (AHRQ PQI population), not total residents",
      scaleGroup: "per100k",
      years: pqi90.years,
      defaultYear: last(pqi90.years),
      breaks: [icdBreak],
      preliminaryYears: [],
      partialYears: pqiPartialYears,
      comparison: PQI_COMPARISON,
      source: "HCAI rates of preventable hospitalizations by county (PQI #90 overall composite)",
      sqlQuery: "sql/03_analysis_queries.sql Q8; sql/04_atlas_measures.sql A4",
      notes: [
        "These are hospital admissions, not ER visits. Do not compare across the 2015 to 2016 coding change.",
        "No Bay Area total is published for risk-adjusted rates, so the comparison is statewide.",
      ],
      higherIs: "More admissions that good outpatient care can often prevent",
    },
    {
      id: "pqi_15",
      label: "Asthma admissions in adults 18 to 39 per 100,000 (risk-adjusted)",
      shortLabel: "Asthma admissions, 18 to 39",
      unit: "per 100,000 adults 18 to 39",
      denominator: "Adults 18 to 39 (AHRQ PQI #15 population), not total residents",
      scaleGroup: "per100k",
      years: pqi15.years,
      defaultYear: last(pqi15.years),
      breaks: [icdBreak],
      preliminaryYears: [],
      partialYears: pqiPartialYears,
      comparison: PQI_COMPARISON,
      source: "HCAI rates of preventable hospitalizations by county (PQI #15)",
      sqlQuery: "sql/04_atlas_measures.sql A4 (PqiCode = '15')",
      notes: [
        "Small counties often have too few cases to publish. Those cells are shown as suppressed.",
        "Marin and Napa have several 2005 to 2015 cells with no published count. HCAI still prints a rate for them, but the atlas hides it and shows Suppressed.",
        "These are hospital admissions, not ER visits. Do not compare across the 2015 to 2016 coding change.",
      ],
      higherIs: "More preventable asthma admissions in young adults",
    },
  ];

  const blankSummary = summarizeBlankCountCells(pqi15.blankCountCells.concat(pqi90.blankCountCells));
  const unresolvedPayerCount = payerReconciliation.filter((r) => r.resolutionStatus === "unresolved").length;
  const dataIssues = [
    `ED visit rates start in ${ed.years[0]}: the ED files go back to ${ed.droppedYears.join(" and ")}, but no DOF E-2 population file for those years is in the repo, so they are left out.`,
    `PQI rows marked suppressed (annotation code 1) still print a risk-adjusted rate in ${pqi15.suppressedWithPublishedRate + pqi90.suppressedWithPublishedRate} Bay Area county cells (PQI #15: ${pqi15.suppressedWithPublishedRate}, PQI #90: ${pqi90.suppressedWithPublishedRate}) and ${pqi15.suppressedWithPublishedRateStatewide + pqi90.suppressedWithPublishedRateStatewide} statewide cells. Following the data rules, the atlas treats them as suppressed and shows no value.`,
    `${ama.suppressedBay} Bay Area disposition cells and ${medi.suppressedBay} Bay Area payer cells are suppressed. They are left out of the denominators and counted on each value.`,
    `Expected payer totals match the sex file across 2008 and 2010–2023, but differ in 2009 (statewide) and 2024–2025 (${unresolvedPayerCount} county/regional entries in structured reconciliation; Bay Area 2025: −244, 2024: −457, unresolved). Visit totals use the sex file; payer shares use the sum of reported payer encounters.`,
    `${PQI_PARTIAL_YEAR.year} PQI data cover January to September (${PQI_PARTIAL_YEAR.label.replace(" only", "")}) only: HCAI labels its ICD-9-era files "2005-2015Q3". ${PQI_PARTIAL_YEAR.year} is not a full year, so read it with the 2015/16 trend break.`,
    `${pqi15.blankCountCells.length + pqi90.blankCountCells.length} Bay Area PQI cells (${blankSummary}) have a blank count and population but still print a rate, with no annotation code. HCAI's dictionary says counts under 11 are not displayed for PQI #15, so the atlas treats these as suppressed (code 1, marked inferred) and shows no value, never zero.`,
    RISK_ADJUSTMENT_BREAK_DETAIL,
    "PQI descriptions change wording in 2016 (for example 'Prevention Quality Overall Composite' becomes 'Overall Composite'). The pipeline matches on the PQI number, not the label.",
    "The ED sex file uses two labels for unknown sex ('Unknown/Invalid' and 'Unknown/Invalid/Blank'). Both are counted in totals.",
  ];

  const values: Atlas["values"] = {
    ed_rate: ed.values,
    ama_rate: ama.values,
    medi_cal_share: medi.values,
    pqi_90: pqi90.values,
    pqi_15: pqi15.values,
  };

  return {
    schemaVersion: 1,
    title: "Bay Area ER Atlas",
    counties: BAY_AREA_COUNTIES,
    aggregates: [BAY_AREA, CALIFORNIA],
    measures,
    values,
    sources,
    dataIssues,
    payerReconciliation,
  };
}
