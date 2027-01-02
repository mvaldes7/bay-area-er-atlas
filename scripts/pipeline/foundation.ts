import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join, posix } from "node:path";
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

/** Use "unknown" together with a matching entry in the dataset's `unknown` list. */
export type UnknownProvenance = "unknown";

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
  serviceYears: { from: number; to: number } | UnknownProvenance;
  geographicCoverage: string;
  unitOfObservation: string;
  grain: string;
  columns: string[];
  definitions: Record<string, string>;
  categoryChanges: string[];
  suppressionRules: string;
  revisionStatus: string;
  lifecycle: (typeof LIFECYCLE_STATES)[number];
  /** Current and previous file versions. Keep previous checksums here when a revised release replaces a file. */
  versions: RegisterVersion[];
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

/**
 * Registry sources that are not in the source register yet (M7-1 covers only three ED files).
 * Each id is allowed only for the listed atlas input. Once added to the register, the registered entry is used.
 */
export const UNREGISTERED_REGISTRY_SOURCES: Readonly<Record<string, string>> = {
  "dof-e2-county-population": "data/raw/dof_e2_county_population_2010-2025.csv",
  "hcai-pqi-by-county": "data/raw/pqi_preventable_hospitalizations_by_county_2005-2024.csv",
};

export function hashSourceFile(root: string, rel: string): string {
  const buf = readFileSync(join(root, rel));
  const hashInput = /\.(csv|geojson)$/i.test(rel) ? buf.toString("utf8").replace(/\r\n/g, "\n") : buf;
  return createHash("sha256").update(hashInput).digest("hex");
}

export function readSourceRegister(root: string): SourceRegister {
  return JSON.parse(readFileSync(join(root, SOURCE_REGISTER_PATH), "utf8")) as SourceRegister;
}

export function linkRegisterIds(sources: SourceFile[], register?: SourceRegister): SourceFile[] {
  return sources.map((s) => {
    const registered = register?.datasets.find((d) => d.localPath === s.path);
    const id = REGISTER_IDS[s.path] ?? registered?.id;
    return id ? { ...s, registerId: id } : s;
  });
}

const ELIGIBILITY_NOTE =
  "Measure-level comparison and ranking eligibility remain undetermined. Cell eligibility is computed from coverage under the 95% policy for applicable ED measures.";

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
      description: "Medi-Cal share of visits with a reported expected payer, by patient county of residence.",
      formula: "Medi-Cal encounters, divided by the sum of reported payer encounters, times 100.",
      numerator: "Encounters with expected payer Medi-Cal.",
      denominator: "Sum of reported payer encounters by county residents (expected payer file, excluding suppressed cells).",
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
  // Explicit on every cell. M7-4 and M7-5 set per-cell eligibility from coverage;
  // missing coverage metadata means the shared quality contract will fail.
  for (const byArea of Object.values(atlas.values)) {
    for (const byYear of Object.values(byArea)) {
      for (const cell of Object.values(byYear)) {
        cell.comparisonEligibility ??= "undetermined";
        cell.rankingEligibility ??= "undetermined";
      }
    }
  }
  atlas.sourceRegister = SOURCE_REGISTER_PATH;
}


const REQUIRED_TEXT_FIELDS = [
  "id",
  "name",
  "publisher",
  "sourceUrl",
  "datasetName",
  "datasetUrl",
  "sourceFileIdentifier",
  "localPath",
  "accessed",
  "updated",
  "geographicCoverage",
  "unitOfObservation",
  "grain",
] as const;

const URL_FIELDS = new Set(["sourceUrl", "datasetUrl"]);
const SHA256 = /^[0-9a-f]{64}$/;

function nonEmpty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function validDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/.exec(value);
  if (!match) return false;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return (
    date.getUTCFullYear() === Number(match[1]) &&
    date.getUTCMonth() === Number(match[2]) - 1 &&
    date.getUTCDate() === Number(match[3])
  );
}

function validUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function checkProvenance(dataset: RegisterDataset, where: string): string[] {
  const problems: string[] = [];
  const unknown = Array.isArray(dataset.unknown) ? dataset.unknown : [];
  if (!Array.isArray(dataset.unknown)) problems.push(`${where}: unknown must be an array`);
  for (const item of unknown) {
    if (
      !item ||
      !nonEmpty(item.field) ||
      !Array.isArray(item.lookedIn) ||
      item.lookedIn.length === 0 ||
      !item.lookedIn.every(nonEmpty) ||
      !nonEmpty(item.note)
    ) {
      problems.push(`${where}: unknown entries need a field, where it was looked up, and a note`);
    }
  }

  const checkUnknown = (field: string, value: unknown): boolean => {
    if (value !== "unknown") return false;
    if (field === "id") problems.push(`${where}: id must be known`);
    if (!unknown.some((item) => item?.field === field)) {
      problems.push(`${where}: ${field} is unknown but has no matching unknown entry`);
    }
    return true;
  };

  const record = dataset as unknown as Record<string, unknown>;
  for (const field of REQUIRED_TEXT_FIELDS) {
    const value = record[field];
    if (checkUnknown(field, value)) continue;
    if (!nonEmpty(value)) {
      problems.push(`${where}: required provenance field ${field} is missing; provide a value or mark it "unknown"`);
      continue;
    }
    if (URL_FIELDS.has(field) && !validUrl(value)) problems.push(`${where}: ${field} is not an http(s) URL`);
    if ((field === "accessed" || field === "updated") && !validDate(value)) {
      problems.push(`${where}: ${field} is not a valid date`);
    }
  }

  const years = dataset.serviceYears;
  if (!checkUnknown("serviceYears", years)) {
    if (
      !years ||
      typeof years !== "object" ||
      !Number.isInteger(years.from) ||
      !Number.isInteger(years.to) ||
      years.from > years.to
    ) {
      problems.push(`${where}: required provenance field serviceYears is missing or invalid; provide years or mark it "unknown"`);
    }
  }

  for (const item of unknown) {
    if (!item) continue;
    const field = item.field;
    if ((field === "serviceYears" || REQUIRED_TEXT_FIELDS.some((f) => f === field)) && record[field] !== "unknown") {
      problems.push(`${where}: ${field} is listed as unknown but its value is not "unknown"`);
    }
  }
  return problems;
}

export function checkSourceRegister(register: SourceRegister, sources: SourceFile[], root: string): string[] {
  const problems: string[] = [];
  if (!register || !Array.isArray(register.lifecycleStates) || !Array.isArray(register.datasets)) {
    return ["source register must have lifecycleStates and datasets arrays"];
  }
  const states = register.lifecycleStates.map((s) => s.state);
  if (states.join("|") !== LIFECYCLE_STATES.join("|")) problems.push("source register lifecycle states do not match section 4.3");

  const seenIds = new Set<string>();
  const seenPaths = new Map<string, string>();
  for (const dataset of register.datasets) {
    if (!dataset || typeof dataset !== "object") {
      problems.push("source register contains an invalid dataset");
      continue;
    }
    if (seenIds.has(dataset.id)) problems.push(`source register duplicate id: ${dataset.id}`);
    seenIds.add(dataset.id);
    if (nonEmpty(dataset.localPath) && dataset.localPath !== "unknown") {
      const normalized = posix.normalize(dataset.localPath);
      const previous = seenPaths.get(normalized);
      if (previous !== undefined) {
        problems.push(`source register duplicate localPath: ${dataset.localPath} (${previous}, ${dataset.id})`);
      }
      seenPaths.set(normalized, dataset.id);
    }
  }

  for (const [path, id] of Object.entries(REGISTER_IDS)) {
    const required = register.datasets.find((d) => d?.id === id);
    if (!required) problems.push(`source register missing ${id}`);
    else if (required.localPath !== path) problems.push(`${id}: required localPath must be ${path}`);
  }

  for (const dataset of register.datasets) {
    if (!dataset || typeof dataset !== "object") continue;
    const where = dataset.id;
    const isRequired = Object.values(REGISTER_IDS).includes(dataset.id);
    problems.push(...checkProvenance(dataset, where));
    if (!LIFECYCLE_STATES.includes(dataset.lifecycle)) problems.push(`${where}: unknown lifecycle ${dataset.lifecycle}`);
    if ("previousVersions" in dataset) {
      problems.push(`${where}: previousVersions is not used; keep all versions in versions`);
    }

    const versions = Array.isArray(dataset.versions) ? dataset.versions : [];
    if (!Array.isArray(dataset.versions)) {
      problems.push(`${where}: versions must be an array so a revised release can keep history`);
    }
    const checksums = new Set<string>();
    for (const version of versions) {
      if (!version || (version.status !== "current" && version.status !== "previous")) {
        problems.push(`${where}: version status must be current or previous`);
        continue;
      }
      if (!SHA256.test(version.sha256) || version.sourceVersion !== version.sha256) {
        problems.push(`${where}: ${version.status} source version must be its sha256`);
      }
      if (checksums.has(version.sha256)) problems.push(`${where}: duplicate version ${version.sha256}`);
      checksums.add(version.sha256);
    }

    const current = versions.filter((v) => v?.status === "current");
    const noLocalFile = dataset.localPath === "unknown";
    const discoveredOnly = !isRequired && (dataset.lifecycle === "Discovered" || dataset.lifecycle === "Deprecated / superseded");
    if (current.length > 1 || (current.length === 0 && !(discoveredOnly && (noLocalFile || dataset.lifecycle === "Deprecated / superseded")))) {
      problems.push(`${where}: expected one current version`);
    }
    if (noLocalFile) {
      if (isRequired || !discoveredOnly) problems.push(`${where}: localPath is unknown for a retained or published dataset`);
      continue;
    }
    if (!nonEmpty(dataset.localPath)) continue;
    if (
      dataset.localPath.startsWith("/") ||
      posix.normalize(dataset.localPath) !== dataset.localPath ||
      dataset.localPath.split("/").includes("..")
    ) {
      problems.push(`${where}: localPath must be a normalized relative path`);
      continue;
    }

    const source = sources.find((s) => s.path === dataset.localPath);
    if (!source) {
      // Later inventory entries may be downloaded but not yet used by the pipeline.
      const beforeIntegration = ["Discovered", "Downloaded", "Profiled", "Validated", "Normalized", "Deprecated / superseded"].includes(dataset.lifecycle);
      if (isRequired || !beforeIntegration) {
        problems.push(`${where}: local path is not in atlas sources`);
        continue;
      }
      try {
        const actual = hashSourceFile(root, dataset.localPath);
        if (current[0] && current[0].sha256 !== actual) {
          problems.push(`${where}: current source version does not match the file checksum`);
        }
      } catch (error) {
        // Large files may live in gitignored data/raw-full/, which CI does not have.
        const code = (error as NodeJS.ErrnoException).code;
        if (!(code === "ENOENT" && dataset.localPath.startsWith("data/raw-full/"))) {
          problems.push(`${where}: cannot read ${dataset.localPath}`);
        }
      }
      continue;
    }

    if (source.registerId !== dataset.id) problems.push(`${where}: atlas source is not linked to this register id`);
    let actual: string;
    try {
      actual = hashSourceFile(root, dataset.localPath);
    } catch {
      problems.push(`${where}: cannot read ${dataset.localPath}`);
      continue;
    }
    if (current[0] && (current[0].sha256 !== actual || current[0].sourceVersion !== actual)) {
      problems.push(`${where}: current source version does not match the file checksum`);
    }
    if (source.sha256 !== actual) problems.push(`${where}: atlas sources checksum does not match the file`);
  }

  for (const source of sources) {
    if (source.registerId && !register.datasets.some((d) => d?.id === source.registerId && d.localPath === source.path)) {
      problems.push(`${source.path}: registerId ${source.registerId} has no matching register entry`);
    }
  }
  return problems;
}

function checkRegistrySources(measureId: string, r: MeasureRegistry, register: SourceRegister): string[] {
  const problems: string[] = [];
  if (!Array.isArray(r.sourceIds) || !Array.isArray(r.sourceVersions) || r.sourceIds.length === 0) {
    return [`${measureId}: registry sourceIds and sourceVersions are required`];
  }
  const ids = [...r.sourceIds].sort();
  const versionIds = r.sourceVersions.map((v) => v.sourceId).sort();
  if (new Set(ids).size !== ids.length || JSON.stringify(ids) !== JSON.stringify(versionIds)) {
    problems.push(`${measureId}: registry sourceIds must match sourceVersions exactly`);
  }
  for (const v of r.sourceVersions) {
    const registered = register.datasets.find((d) => d?.id === v.sourceId);
    if (registered) {
      if (registered.localPath !== v.path) {
        problems.push(`${measureId}: registry source ${v.sourceId} does not match its register localPath`);
      }
      continue;
    }
    const allowed = Object.prototype.hasOwnProperty.call(UNREGISTERED_REGISTRY_SOURCES, v.sourceId)
      ? UNREGISTERED_REGISTRY_SOURCES[v.sourceId]
      : undefined;
    if (!allowed) {
      problems.push(`${measureId}: registry source ${v.sourceId} is not in the source register or the allowed unregistered sources`);
    } else if (allowed !== v.path) {
      problems.push(`${measureId}: registry source ${v.sourceId} does not match its allowed unregistered path`);
    }
  }
  return problems;
}

export function checkQualityContract(atlas: Atlas, register: SourceRegister): string[] {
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
      problems.push(`${measure.id}: registry-level eligibility must stay undetermined`);
    }
    problems.push(...checkRegistrySources(measure.id, r, register));
    for (const v of Array.isArray(r.sourceVersions) ? r.sourceVersions : []) {
      const source = atlas.sources.find((s) => s.path === v.path);
      if (!source || source.sha256 !== v.sha256) problems.push(`${measure.id}: source version does not match ${v.path}`);
    }
  }

  for (const [measure, byArea] of Object.entries(atlas.values)) {
    for (const [area, byYear] of Object.entries(byArea)) {
      for (const [year, cell] of Object.entries(byYear)) {
        const where = `${measure} ${area} ${year}`;
        const allowsCoverageEligibility =
          measure === "ed_rate" || measure === "ama_rate" || measure === "medi_cal_share";
        if (
          allowsCoverageEligibility
            ? !["eligible", "ineligible"].includes(cell.comparisonEligibility ?? "")
            : cell.comparisonEligibility !== "undetermined"
        ) {
          problems.push(`${where}: invalid comparison eligibility`);
        }
        if (
          allowsCoverageEligibility
            ? !["eligible", "ineligible"].includes(cell.rankingEligibility ?? "")
            : cell.rankingEligibility !== "undetermined"
        ) {
          problems.push(`${where}: invalid ranking eligibility`);
        }
        if (
          cell.completeness !== undefined &&
          (!cell.completeness || !["complete", "partial", "unavailable"].includes(cell.completeness.status))
        ) {
          problems.push(`${where}: completeness must be complete, partial, or unavailable`);
        }
        if (allowsCoverageEligibility) {
          for (const field of ["numeratorCoverage", "denominatorCoverage"] as const) {
            const coverage = cell[field];
            if (!coverage) {
              problems.push(`${where}: ${field} missing`);
            } else {
              if (!Number.isSafeInteger(coverage.reported) || coverage.reported < 0) {
                problems.push(`${where}: ${field}.reported must be a non-negative integer`);
              }
              if (!Number.isSafeInteger(coverage.expected) || coverage.expected <= 0) {
                problems.push(`${where}: ${field}.expected must be a positive integer`);
              }
              if (coverage.reported > coverage.expected) {
                problems.push(`${where}: ${field}.reported cannot exceed expected`);
              }
            }
          }
          if (!cell.completeness) problems.push(`${where}: completeness missing`);
        }
      }
    }
  }
  return problems;
}
