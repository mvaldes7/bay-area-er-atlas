export type ScaleGroup = "per1000" | "per100k" | "percent";

export interface Suppression {
  /** HCAI annotation code: 1 = small numbers, 2 = complementary cell. */
  code: number;
  description: string;
  /**
   * True when the source row has no annotation code, so the pipeline treated the
   * cell as suppressed itself (blank count with a printed rate) and assigned code 1.
   */
  inferred?: boolean;
}


/** Completeness of a published cell. Separate from `coverage`, which marks a partial calendar year. */
export type CompletenessStatus = "complete" | "partial" | "unavailable";

/**
 * Whether a value may be compared or ranked.
 * Coverage-based measures use eligible/ineligible; other measures remain undetermined.
 */
export type Eligibility = "undetermined" | "eligible" | "ineligible";

export interface Completeness {
  status: CompletenessStatus;
}

export interface CoverageCount {
  reported: number;
  expected: number;
}

export interface MeasureRegistry {
  description: string;
  formula: string;
  numerator: string;
  denominator: string;
  geography: string;
  grain: string;
  validYears: { from: number; to: number };
  populationScope: string;
  sourceIds: string[];
  sourceVersions: { sourceId: string; path: string; sha256: string }[];
  suppressionBehavior: string;
  comparability: string[];
  qualityFlags: string[];
  comparisonEligibility: Eligibility;
  rankingEligibility: Eligibility;
  eligibilityNote: string;
}

export interface Cell {
  /** The measure value, rounded to 1 decimal. null when not available. */
  value: number | null;
  numerator: number | null;
  denominator: number | null;
  /** Present when the source cell is suppressed. value is then null, never 0. */
  suppressed?: Suppression;
  /** Why value is null when the cell is not suppressed. */
  missing?: "no_population" | "not_published" | "no_data";
  /** Number of suppressed cells left out of the denominator. */
  denominatorSuppressedCells?: number;
  /** ICD coding era for preventable-hospitalization measures. */
  era?: "ICD-9" | "ICD-10";
  /** Set when the year only covers part of the calendar year (2015 PQI: "Q1-Q3"). */
  coverage?: string;
  /** Completeness of this cell. Not the partial-year `coverage` field. */
  completeness?: Completeness;
  /** Reported source cells for the numerator, as a count out of all expected cells. */
  numeratorCoverage?: CoverageCount;
  /** Reported source cells for the denominator, as a count out of all expected cells. */
  denominatorCoverage?: CoverageCount;
  qualityFlags?: string[];
  /** Every published cell sets both eligibility fields; coverage-based measures compute them from coverage. */
  comparisonEligibility?: Eligibility;
  rankingEligibility?: Eligibility;
}

export interface TrendBreak {
  /** The break sits between `after` and `after + 1`. */
  after: number;
  label: string;
  /** Extra plain-language caveat shown next to the break. */
  detail?: string;
}

/** A year whose data covers only part of the calendar year. */
export interface PartialYear {
  year: number;
  /** Short badge text, for example "Q1-Q3 only". */
  label: string;
  /** One visible line shown wherever this year's values appear. */
  note: string;
}

export interface MeasureMeta {
  id: string;
  label: string;
  shortLabel: string;
  unit: string;
  denominator: string;
  scaleGroup: ScaleGroup;
  years: number[];
  defaultYear: number;
  breaks: TrendBreak[];
  preliminaryYears: number[];
  partialYears: PartialYear[];
  comparison: { id: string; label: string }[];
  source: string;
  sqlQuery: string;
  notes: string[];
  higherIs: string;
  /** Measure registry entry. Existing display fields are unchanged. */
  registry?: MeasureRegistry;
}

export interface CountyMeta {
  slug: string;
  name: string;
  geoid: string;
}

export interface SourceFile {
  path: string;
  /** input: read by the pipeline; reference: documentation only; derivation: used to build an input. */
  role: "input" | "reference" | "derivation";
  sha256: string;
  rows: number;
  /** Source register id, when this file is in data/source-register.json. */
  registerId?: string;
}

export type ReconciliationStatus = "matched" | "unresolved" | "resolved";

export interface PayerReconciliationEntry {
  year: number;
  area: string;
  sexTotal: number;
  payerTotal: number;
  dispositionTotal: number;
  /** Signed difference: sexTotal - payerTotal. */
  difference: number;
  payerSuppressedCells: number;
  dispositionSuppressedCells: number;
  sexSourceVersion: string;
  payerSourceVersion: string;
  resolutionStatus: ReconciliationStatus;
  explanationRef: string;
  warning?: string;
}

export interface Atlas {
  schemaVersion: 1;
  /** Path of the committed source register, linked to `sources`. */
  sourceRegister?: string;
  title: string;
  counties: CountyMeta[];
  aggregates: { slug: string; name: string }[];
  measures: MeasureMeta[];
  /** values[measureId][areaSlug][year] */
  values: Record<string, Record<string, Record<string, Cell>>>;
  sources: SourceFile[];
  dataIssues: string[];
  payerReconciliation?: PayerReconciliationEntry[];
}
