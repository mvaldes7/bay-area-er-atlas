import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Atlas, MeasureRegistry, SourceFile } from "./types";

export const SOURCE_REGISTER_PATH = "data/source-register.json";

export const LIFECYCLE_STATES = [
  "Discovered",
  "Downloaded",
  "Profiled",
  "Validated",
  "Normalized",
  "Integrated",
  "Published",
  "Deprecated / superseded",
] as const;

export interface RegisterVersion {
  sourceVersion: string;
  sha256: string;
  rows: number;
  status: "current" | "previous";
}

export interface RegisterDataset {
  id: string;
  name: string;
  publisher: string;
  sourceUrl: string;
  datasetName: string;
  datasetUrl: string;
  sourceFileIdentifier: string;
  localPath: string;
  accessed: string;
  updated: string;
  serviceYears: { from: number; to: number };
  geographicCoverage: string;
  unitOfObservation: string;
  grain: string;
  columns: string[];
  definitions: Record<string, string>;
  categoryChanges: string[];
  suppressionRules: string;
  revisionStatus: string;
  lifecycle: (typeof LIFECYCLE_STATES)[number];
  versions: RegisterVersion[];
  previousVersions: RegisterVersion[];
  limitations: string[];
  unknown: { field: string; lookedIn: string[]; note: string }[];
}

export interface SourceRegister {
  registerVersion: number;
  scope: string;
  lifecycleStates: { state: string; meaning: string }[];
  datasets: RegisterDataset[];
}

const REGISTER_IDS: Record<string, string> = {
  "data/raw/ed_sex_by_county.csv": "hcai-ed-patient-county-sex",
  "data/raw/ed_expected_payer_by_county.csv": "hcai-ed-patient-county-expected-payer",
  "data/raw/ed_disposition_by_county.csv": "hcai-ed-patient-county-disposition",
};

export function hashSourceFile(root: string, rel: string): string {
  const buf = readFileSync(join(root, rel));
  const hashInput = /\.(csv|geojson)$/i.test(rel) ? buf.toString("utf8").replace(/\r\n/g, "\n") : buf;
  return createHash("sha256").update(hashInput).digest("hex");
}

export function readSourceRegister(root: string): SourceRegister {
  return JSON.parse(readFileSync(join(root, SOURCE_REGISTER_PATH), "utf8")) as SourceRegister;
}

export function linkRegisterIds(sources: SourceFile[]): SourceFile[] {
  return sources.map((s) => (REGISTER_IDS[s.path] ? { ...s, registerId: REGISTER_IDS[s.path] } : s));
}

const ELIGIBILITY_NOTE =
  "Comparison and ranking eligibility are undetermined until a minimum coverage threshold is decided (Q-A1, Q-A2).";

function versionOf(atlas: Atlas, path: string): { path: string; sha256: string } {
  const found = atlas.sources.find((s) => s.path === path);
  if (!found) throw new Error(`Source file missing from atlas sources: ${path}`);
  return { path, sha256: found.sha256 };
}

export function attachMeasureRegistry(atlas: Atlas): void {
  const sex = versionOf(atlas, "data/raw/ed_sex_by_county.csv");
  const payer = versionOf(atlas, "data/raw/ed_expected_payer_by_county.csv");
  const disposition = versionOf(atlas, "data/raw/ed_disposition_by_county.csv");
  const population = versionOf(atlas, "data/raw/dof_e2_county_population_2010-2025.csv");
  const pqi = versionOf(atlas, "data/raw/pqi_preventable_hospitalizations_by_county_2005-2024.csv");

  const entries: Record<string, MeasureRegistry> = {
    ed_rate: {
      description: "ER treat-and-release visits per 1,000 residents, by patient county of residence.",
      formula: "Sum of sex-file encounters for the area and year, divided by the DOF E-2 July 1 population of the same year, times 1,000.",
      numerator: "ER treat-and-release encounters from the ED sex file.",
      denominator: "County residents, DOF E-2 July 1 estimate of the same year.",
      geography: "Patient county of residence, plus Bay Area and California resident aggregates.",
      grain: "area and service year",
      validYears: { from: 2010, to: 2025 },
      populationScope: "County residents. Visits that ended in an admission to the same hospital are not included.",
      sourceIds: ["hcai-ed-patient-county-sex", "dof-e2-county-population"],
      sourceVersions: [
        { sourceId: "hcai-ed-patient-county-sex", ...sex },
        { sourceId: "dof-e2-county-population", ...population },
      ],
      suppressionBehavior: "The sex file has no suppressed cells. The pipeline stops if it ever has a suppressed or blank cell.",
      comparability: ["Population estimates change vintage between 2019 and 2020."],
      qualityFlags: ["preliminary-2025"],
      comparisonEligibility: "undetermined",
      rankingEligibility: "undetermined",
      eligibilityNote: ELIGIBILITY_NOTE,
    },
    ama_rate: {
      description: "Left against medical advice per 1,000 ER encounters, by patient county of residence.",
      formula: "Left Against Medical Advice encounters, divided by encounters with a visible disposition, times 1,000.",
      numerator: "Encounters with disposition Left Against Medical Advice.",
      denominator: "ER encounters by county residents with a visible disposition (not residents).",
      geography: "Patient county of residence, plus Bay Area and California resident aggregates.",
      grain: "area and service year",
      validYears: { from: 2008, to: 2025 },
      populationScope: "County residents. Visits that ended in an admission to the same hospital are not included.",
      sourceIds: ["hcai-ed-patient-county-disposition"],
      sourceVersions: [{ sourceId: "hcai-ed-patient-county-disposition", ...disposition }],
      suppressionBehavior: "Suppressed disposition cells are left out of the denominator and counted in denominatorSuppressedCells.",
      comparability: [],
      qualityFlags: ["preliminary-2025", "suppressed-cells-left-out-of-denominator"],
      comparisonEligibility: "undetermined",
      rankingEligibility: "undetermined",
      eligibilityNote: ELIGIBILITY_NOTE,
    },
    medi_cal_share: {
      description: "Medi-Cal share of ER visits with a visible expected payer, by patient county of residence.",
      formula: "Medi-Cal encounters, divided by the sum of reported payer encounters, times 100.",
      numerator: "Encounters with expected payer Medi-Cal.",
      denominator: "ER visits by county residents with a visible expected payer.",
      geography: "Patient county of residence, plus Bay Area and California resident aggregates.",
      grain: "area and service year",
      validYears: { from: 2008, to: 2025 },
      populationScope: "County residents. Visits that ended in an admission to the same hospital are not included.",
      sourceIds: ["hcai-ed-patient-county-expected-payer"],
      sourceVersions: [{ sourceId: "hcai-ed-patient-county-expected-payer", ...payer }],
      suppressionBehavior: "Suppressed payer cells are left out of the denominator and counted in denominatorSuppressedCells.",
      comparability: [
        "Payer categories were collapsed between 2023 and 2024. The Medi-Cal label is stable across that change.",
      ],
      qualityFlags: ["preliminary-2025", "payer-total-differs-from-sex-file"],
      comparisonEligibility: "undetermined",
      rankingEligibility: "undetermined",
      eligibilityNote: ELIGIBILITY_NOTE,
    },
    pqi_90: {
      description: "Preventable hospitalizations per 100,000 adults, risk-adjusted.",
      formula: "HCAI's published risk-adjusted rate. The atlas does not recompute it.",
      numerator: "Preventable hospitalization count published by HCAI, when the cell is not suppressed.",
      denominator: "Adults 18 and over at risk (AHRQ PQI population), not total residents.",
      geography: "Patient county of residence. California uses HCAI's statewide row. No Bay Area total is published.",
      grain: "county and year",
      validYears: { from: 2005, to: 2024 },
      populationScope: "Adults 18 and over at risk.",
      sourceIds: ["hcai-pqi-by-county"],
      sourceVersions: [{ sourceId: "hcai-pqi-by-county", ...pqi }],
      suppressionBehavior: "A suppressed PQI cell is null with its annotation code, even if a rate is printed. Never zero.",
      comparability: ["Do not compare across the 2015 to 2016 ICD-9 to ICD-10 coding change."],
      qualityFlags: ["partial-year-2015", "icd-coding-break"],
      comparisonEligibility: "undetermined",
      rankingEligibility: "undetermined",
      eligibilityNote: ELIGIBILITY_NOTE,
    },
    pqi_15: {
      description: "Asthma admissions in adults 18 to 39 per 100,000, risk-adjusted.",
      formula: "HCAI's published risk-adjusted rate. The atlas does not recompute it.",
      numerator: "Asthma admission count published by HCAI, when the cell is not suppressed.",
      denominator: "Adults 18 to 39 (AHRQ PQI #15 population), not total residents.",
      geography: "Patient county of residence. California uses HCAI's statewide row. No Bay Area total is published.",
      grain: "county and year",
      validYears: { from: 2005, to: 2024 },
      populationScope: "Adults 18 to 39.",
      sourceIds: ["hcai-pqi-by-county"],
      sourceVersions: [{ sourceId: "hcai-pqi-by-county", ...pqi }],
      suppressionBehavior:
        "A suppressed PQI cell is null with its annotation code. A blank count with a printed rate is treated as suppressed (code 1, inferred). Never zero.",
      comparability: ["Do not compare across the 2015 to 2016 ICD-9 to ICD-10 coding change."],
      qualityFlags: ["partial-year-2015", "icd-coding-break"],
      comparisonEligibility: "undetermined",
      rankingEligibility: "undetermined",
      eligibilityNote: ELIGIBILITY_NOTE,
    },
  };

  for (const measure of atlas.measures) {
    const entry = entries[measure.id];
    if (!entry) throw new Error(`No measure registry entry for ${measure.id}`);
    measure.registry = entry;
  }
  atlas.sourceRegister = SOURCE_REGISTER_PATH;
}

export function checkSourceRegister(register: SourceRegister, sources: SourceFile[], root: string): string[] {
  const problems: string[] = [];
  const states = register.lifecycleStates.map((s) => s.state);
  if (states.join("|") !== LIFECYCLE_STATES.join("|")) problems.push("source register lifecycle states do not match section 4.3");
  const expected = Object.values(REGISTER_IDS);
  const ids = register.datasets.map((d) => d.id);
  for (const id of expected) if (!ids.includes(id)) problems.push(`source register missing ${id}`);
  if (register.datasets.length !== expected.length) problems.push("source register must contain only the three ED files for M7-1");

  for (const dataset of register.datasets) {
    const where = dataset.id;
    if (!LIFECYCLE_STATES.includes(dataset.lifecycle)) problems.push(`${where}: unknown lifecycle ${dataset.lifecycle}`);
    const current = dataset.versions.filter((v) => v.status === "current");
    if (current.length !== 1) problems.push(`${where}: expected one current version`);
    const source = sources.find((s) => s.path === dataset.localPath);
    if (!source) {
      problems.push(`${where}: local path is not in atlas sources`);
      continue;
    }
    if (source.registerId !== dataset.id) problems.push(`${where}: atlas source is not linked to this register id`);
    const actual = hashSourceFile(root, dataset.localPath);
    if (current[0] && (current[0].sha256 !== actual || current[0].sourceVersion !== actual)) {
      problems.push(`${where}: current source version does not match the file checksum`);
    }
    if (source.sha256 !== actual) problems.push(`${where}: atlas sources checksum does not match the file`);
    if (!Array.isArray(dataset.previousVersions)) problems.push(`${where}: previousVersions must be an array so a revised release can keep history`);
    for (const prev of dataset.previousVersions ?? []) {
      if (prev.status !== "previous") problems.push(`${where}: previous version is not marked previous`);
      if (prev.sourceVersion !== prev.sha256) problems.push(`${where}: previous source version must be its sha256`);
    }
  }
  return problems;
}

export function checkQualityContract(atlas: Atlas): string[] {
  const problems: string[] = [];
  if (atlas.schemaVersion !== 1) problems.push(`schemaVersion is ${atlas.schemaVersion}, expected 1`);
  if (atlas.sourceRegister !== SOURCE_REGISTER_PATH) problems.push("atlas is not linked to the source register");

  for (const measure of atlas.measures) {
    const r = measure.registry;
    if (!r) {
      problems.push(`${measure.id}: measure registry missing`);
      continue;
    }
    for (const key of ["description", "formula", "numerator", "denominator", "geography", "grain", "populationScope", "suppressionBehavior", "eligibilityNote"] as const) {
      if (!r[key]) problems.push(`${measure.id}: registry ${key} missing`);
    }
    if (r.comparisonEligibility !== "undetermined" || r.rankingEligibility !== "undetermined") {
      problems.push(`${measure.id}: eligibility must stay undetermined until Q-A1 and Q-A2 are decided`);
    }
    for (const v of r.sourceVersions) {
      const source = atlas.sources.find((s) => s.path === v.path);
      if (!source || source.sha256 !== v.sha256) problems.push(`${measure.id}: source version does not match ${v.path}`);
    }
  }

  for (const [measure, byArea] of Object.entries(atlas.values)) {
    for (const [area, byYear] of Object.entries(byArea)) {
      for (const [year, cell] of Object.entries(byYear)) {
        const where = `${measure} ${area} ${year}`;
        if (cell.comparisonEligibility && cell.comparisonEligibility !== "undetermined") {
          problems.push(`${where}: comparison eligibility must stay undetermined until a threshold is decided`);
        }
        if (cell.rankingEligibility && cell.rankingEligibility !== "undetermined") {
          problems.push(`${where}: ranking eligibility must stay undetermined until a threshold is decided`);
        }
      }
    }
  }
  return problems;
}
