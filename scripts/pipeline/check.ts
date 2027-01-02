/**
 * Data invariants for Architect's rules, checked against the built atlas and the
 * raw PQI CSV independently of the code that built them. `pnpm data:check`
 * rebuilds public/data, runs these, and then fails if the rebuild changed git.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseCsvRecords, parseNumber } from "./csv";
import { BAY_AREA, BAY_AREA_COUNTIES, CALIFORNIA, ICD_BREAK, PQI_PARTIAL_YEAR, RAW_FILES } from "./constants";
import { checkCoveragePolicy, coverageTier } from "./coverage";
import { checkQualityContract, checkSourceRegister, readSourceRegister } from "./foundation";
import type { Atlas, Cell } from "./types";

const COVERAGE_TRACKED_MEASURES = new Set(["ed_rate", "ama_rate", "medi_cal_share"]);
const AGGREGATE_SLUGS = [BAY_AREA.slug, CALIFORNIA.slug] as const;

function hasValidCoverageCounts(cov: Cell["numeratorCoverage"]): cov is { reported: number; expected: number } {
  return Boolean(
    cov &&
      Number.isSafeInteger(cov.reported) &&
      cov.reported >= 0 &&
      Number.isSafeInteger(cov.expected) &&
      cov.expected > 0 &&
      cov.reported <= cov.expected,
  );
}

/**
 * M7-7 invariants:
 * 1. Every aggregate (Bay Area and California) of coverage-tracked measures must carry coverage metadata.
 * 2. No incomplete, suppressed, or missing value may be marked complete or eligible below 95% coverage.
 */
export function checkCoverageInvariants(atlas: Atlas): string[] {
  const problems: string[] = [];

  for (const measureId of COVERAGE_TRACKED_MEASURES) {
    const measure = atlas.measures.find((m) => m.id === measureId);
    const byArea = atlas.values[measureId];
    if (!measure || !byArea) {
      problems.push(`${measureId}: missing measure or values for coverage invariant check`);
      continue;
    }
    for (const aggSlug of AGGREGATE_SLUGS) {
      const byYear = byArea[aggSlug];
      if (!byYear) {
        problems.push(`${measureId} ${aggSlug}: missing aggregate area`);
        continue;
      }
      for (const year of measure.years) {
        const cell = byYear[String(year)];
        const where = `${measureId} ${aggSlug} ${year}`;
        if (!cell) {
          problems.push(`${where}: missing aggregate cell`);
          continue;
        }
        if (!cell.numeratorCoverage || !cell.denominatorCoverage || !cell.completeness) {
          problems.push(`${where}: aggregate is missing required coverage metadata`);
        }
      }
    }
  }

  for (const [measure, byArea] of Object.entries(atlas.values)) {
    const tracked = COVERAGE_TRACKED_MEASURES.has(measure);
    for (const [area, byYear] of Object.entries(byArea)) {
      for (const [year, cell] of Object.entries(byYear)) {
        if (!tracked && !cell.completeness && !cell.numeratorCoverage && !cell.denominatorCoverage) continue;
        const where = `${measure} ${area} ${year}`;
        if (!cell.completeness) {
          problems.push(`${where}: completeness metadata missing`);
          continue;
        }
        if (!hasValidCoverageCounts(cell.numeratorCoverage) || !hasValidCoverageCounts(cell.denominatorCoverage)) {
          problems.push(`${where}: numeratorCoverage or denominatorCoverage missing or invalid`);
          continue;
        }
        const num = cell.numeratorCoverage;
        const den = cell.denominatorCoverage;

        if (cell.value === null || cell.suppressed || cell.missing) {
          if (cell.completeness.status !== "unavailable") {
            problems.push(`${where}: incomplete or missing cell cannot be marked ${cell.completeness.status}`);
          }
          if (cell.comparisonEligibility === "eligible" || cell.rankingEligibility === "eligible") {
            problems.push(`${where}: missing or suppressed cell cannot be eligible`);
          }
          continue;
        }

        const tier = coverageTier(num.reported, num.expected, den.reported, den.expected);
        const expectedStatus = tier === "complete" ? "complete" : "partial";
        const expectedEligibility = tier === "reported-counts-only" ? "ineligible" : "eligible";

        if (cell.completeness.status === "complete") {
          if (tier !== "complete") {
            problems.push(
              `${where}: incomplete value (num ${num.reported}/${num.expected}, den ${den.reported}/${den.expected}) cannot be marked complete`,
            );
          }
          if ((cell.denominatorSuppressedCells ?? 0) > 0) {
            problems.push(`${where}: cell with ${cell.denominatorSuppressedCells} suppressed denominator cell(s) cannot be marked complete`);
          }
        } else if (cell.completeness.status !== expectedStatus) {
          problems.push(`${where}: completeness status ${cell.completeness.status} does not match coverage (${expectedStatus})`);
        }

        if (cell.comparisonEligibility !== expectedEligibility || cell.rankingEligibility !== expectedEligibility) {
          problems.push(
            `${where}: eligibility (${cell.comparisonEligibility}/${cell.rankingEligibility}) does not match coverage (${expectedEligibility})`,
          );
        }
      }
    }
  }

  return problems;
}

export const DOCUMENTED_PAYER_DIFFERENCES: Record<string, number> = {
  "california|2009": 5,
  "alameda|2024": 188,
  "contra-costa|2024": 29,
  "marin|2024": 5,
  "san-francisco|2024": 100,
  "san-mateo|2024": 36,
  "santa-clara|2024": 13,
  "solano|2024": 85,
  "sonoma|2024": 1,
  "bay-area|2024": 457,
  "california|2024": 3923,
  "alameda|2025": 34,
  "contra-costa|2025": 28,
  "marin|2025": 2,
  "napa|2025": 2,
  "san-francisco|2025": 65,
  "san-mateo|2025": 42,
  "santa-clara|2025": 14,
  "solano|2025": 55,
  "sonoma|2025": 2,
  "bay-area|2025": 244,
  "california|2025": 4206,
};

/**
 * M7-11 invariants:
 * - Structured payer reconciliation must cover every year and area of medi_cal_share.
 * - Any new or changed difference that is not documented fails CI.
 * - Documented unresolved differences may publish only with a warning.
 */
export function checkPayerReconciliation(atlas: Atlas): string[] {
  const problems: string[] = [];
  const entries = atlas.payerReconciliation;
  if (!Array.isArray(entries) || entries.length === 0) {
    return ["payerReconciliation: structured reconciliation missing"];
  }

  const payerMeasure = atlas.measures.find((m) => m.id === "medi_cal_share");
  const expectedAreas = [...BAY_AREA_COUNTIES.map((c) => c.slug), BAY_AREA.slug, CALIFORNIA.slug];
  const byKey = new Map<string, (typeof entries)[number]>();

  for (const entry of entries) {
    const key = `${entry.area}|${entry.year}`;
    if (byKey.has(key)) {
      problems.push(`payerReconciliation ${key}: duplicate reconciliation entry`);
      continue;
    }
    byKey.set(key, entry);

    if (entry.sexTotal - entry.payerTotal !== entry.difference) {
      problems.push(`payerReconciliation ${key}: signed difference (${entry.difference}) does not equal sexTotal - payerTotal`);
    }
    if (!entry.sexSourceVersion || !entry.payerSourceVersion || !entry.explanationRef) {
      problems.push(`payerReconciliation ${key}: source versions or explanationRef missing`);
    }

    const documented = DOCUMENTED_PAYER_DIFFERENCES[key];
    if (entry.difference === 0) {
      if (documented !== undefined) {
        problems.push(`payerReconciliation ${key}: documented difference (${documented}) changed to 0`);
      }
      if (entry.resolutionStatus !== "matched") {
        problems.push(`payerReconciliation ${key}: zero difference must have resolutionStatus matched`);
      }
    } else {
      if (documented === undefined) {
        problems.push(`payerReconciliation ${key}: undocumented payer vs sex difference (${entry.difference})`);
      } else if (entry.difference !== documented) {
        problems.push(`payerReconciliation ${key}: documented difference (${documented}) changed to ${entry.difference}`);
      }
      if (entry.resolutionStatus === "matched") {
        problems.push(`payerReconciliation ${key}: non-zero difference cannot have resolutionStatus matched`);
      }
      if (entry.resolutionStatus === "unresolved" && !entry.warning) {
        problems.push(`payerReconciliation ${key}: unresolved difference must publish with a warning`);
      }
    }
  }

  if (payerMeasure) {
    for (const year of payerMeasure.years) {
      for (const area of expectedAreas) {
        if (!byKey.has(`${area}|${year}`)) {
          problems.push(`payerReconciliation ${area}|${year}: missing reconciliation entry`);
        }
      }
    }
  }

  return problems;
}

export function checkAtlasInvariants(atlas: Atlas, pqiCsv: string): string[] {
  const problems: string[] = [];

  // Rule 1: a suppressed or missing cell is null plus a code (or a missing reason), never zero.
  for (const [measure, byArea] of Object.entries(atlas.values)) {
    for (const [area, byYear] of Object.entries(byArea)) {
      for (const [year, cell] of Object.entries(byYear)) {
        const where = `${measure} ${area} ${year}`;
        if (cell.suppressed) {
          if (cell.value !== null || cell.numerator !== null) problems.push(`${where}: suppressed cell has a value or numerator`);
          if (!Number.isFinite(cell.suppressed.code)) problems.push(`${where}: suppressed cell has no annotation code`);
        } else if (cell.value === null && !cell.missing) {
          problems.push(`${where}: null value with neither a suppression code nor a missing reason`);
        }
      }
    }
  }

  // A-30: every Bay Area PQI source row with a blank count must come out null plus a code.
  const bayNames = new Map(BAY_AREA_COUNTIES.map((c) => [c.name, c.slug]));
  for (const rec of parseCsvRecords(pqiCsv)) {
    const measure = rec["PQI"] === "15" ? "pqi_15" : rec["PQI"] === "90" ? "pqi_90" : null;
    const slug = bayNames.get(rec["County"]);
    if (!measure || !slug) continue;
    const year = Number(rec["Year"]);
    const sfx = year <= ICD_BREAK ? "ICD9" : "ICD10";
    const blankCount = parseNumber(rec[`Count_${sfx}`]) === null;
    const hasRate = parseNumber(rec[`RiskAdjRate_${sfx}`]) !== null;
    const annotated = parseNumber(rec["AnnotationCode"]) !== null;
    if (!blankCount && !annotated) continue;
    const cell = atlas.values[measure]?.[slug]?.[String(year)];
    const where = `${measure} ${slug} ${year}`;
    if (!cell) {
      problems.push(`${where}: source row has no atlas cell`);
      continue;
    }
    if (cell.value !== null) problems.push(`${where}: blank or suppressed source count but the atlas shows ${cell.value}`);
    if (hasRate && !cell.suppressed) problems.push(`${where}: blank count with a printed rate must be suppressed with a code`);
    if (hasRate && !annotated && cell.suppressed && !cell.suppressed.inferred) {
      problems.push(`${where}: code assigned by the pipeline must be marked inferred`);
    }
  }

  // A-29: 2015 PQI is Q1-Q3 only, in the data and in the measure metadata.
  for (const id of ["pqi_90", "pqi_15"]) {
    const m = atlas.measures.find((x) => x.id === id);
    if (!m) {
      problems.push(`${id}: measure missing`);
      continue;
    }
    if (!m.partialYears.some((p) => p.year === PQI_PARTIAL_YEAR.year)) problems.push(`${id}: ${PQI_PARTIAL_YEAR.year} partial-year note missing`);
    for (const [area, byYear] of Object.entries(atlas.values[id])) {
      const cell = byYear[String(PQI_PARTIAL_YEAR.year)];
      if (cell && cell.coverage !== PQI_PARTIAL_YEAR.coverage) problems.push(`${id} ${area} ${PQI_PARTIAL_YEAR.year}: coverage is not ${PQI_PARTIAL_YEAR.coverage}`);
    }
    // A-31: the ICD break carries the risk-adjustment note.
    const brk = m.breaks.find((b) => b.after === ICD_BREAK);
    if (!brk?.detail?.includes("2010 reference population") || !brk?.detail?.includes("2020, 2021 or 2022") || !brk?.detail?.includes("software versions")) {
      problems.push(`${id}: ICD break is missing the release-specific risk-adjustment note`);
    }
  }

  problems.push(...checkCoverageInvariants(atlas));
  problems.push(...checkPayerReconciliation(atlas));

  return problems;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
  const atlas = JSON.parse(readFileSync(join(root, "public", "data", "atlas.json"), "utf8")) as Atlas;
  const register = readSourceRegister(root);
  const problems = [
    ...checkAtlasInvariants(atlas, readFileSync(join(root, RAW_FILES.pqi), "utf8")),
    ...checkSourceRegister(register, atlas.sources, root),
    ...checkQualityContract(atlas, register),
    ...checkCoveragePolicy(root),
  ];
  if (problems.length) {
    console.error(`Data invariants failed (${problems.length}):\n- ${problems.slice(0, 30).join("\n- ")}`);
    process.exit(1);
  }
  console.log("Data invariants OK");
}
