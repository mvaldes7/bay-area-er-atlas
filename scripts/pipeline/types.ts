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
}

export interface Atlas {
  schemaVersion: 1;
  title: string;
  counties: CountyMeta[];
  aggregates: { slug: string; name: string }[];
  measures: MeasureMeta[];
  /** values[measureId][areaSlug][year] */
  values: Record<string, Record<string, Record<string, Cell>>>;
  sources: SourceFile[];
  dataIssues: string[];
}
