import type { CountyMeta } from "./types";

export const BAY_AREA_COUNTIES: CountyMeta[] = [
  { slug: "alameda", name: "Alameda", geoid: "06001" },
  { slug: "contra-costa", name: "Contra Costa", geoid: "06013" },
  { slug: "marin", name: "Marin", geoid: "06041" },
  { slug: "napa", name: "Napa", geoid: "06055" },
  { slug: "san-francisco", name: "San Francisco", geoid: "06075" },
  { slug: "san-mateo", name: "San Mateo", geoid: "06081" },
  { slug: "santa-clara", name: "Santa Clara", geoid: "06085" },
  { slug: "solano", name: "Solano", geoid: "06095" },
  { slug: "sonoma", name: "Sonoma", geoid: "06097" },
];

export const BAY_AREA = { slug: "bay-area", name: "Bay Area (9 counties)" };
export const CALIFORNIA = { slug: "california", name: "California" };

/** ED patient-county values that are not California counties. */
export const NON_RESIDENT_ED_COUNTIES = new Set(["Invalid/Blank", "Out of State/Homeless"]);

export const POPULATION_VINTAGE_BREAK = 2019;
export const ICD_BREAK = 2015;
export const PRELIMINARY_YEARS = [2025];

/**
 * HCAI's ICD-9-era PQI files are labelled "2005-2015Q3", so the 2015 rows cover
 * the first three quarters only (A-29). The CSV itself has no quarter column.
 */
export const PQI_PARTIAL_YEAR = {
  year: 2015,
  coverage: "Q1-Q3",
  label: "Q1–Q3 only",
  note: "2015 covers January to September (Q1–Q3) only, not a full year. HCAI labels its ICD-9-era files 2005–2015 Q3.",
} as const;

/**
 * What changed in risk adjustment at the ICD-9 to ICD-10 break (A-31), from the
 * HCAI data dictionary (data/raw/pqi_data_dictionary.csv).
 */
export const RISK_ADJUSTMENT_BREAK_DETAIL =
  "Risk adjustment changes at the same break. Through 2015, rates are adjusted to a 2010 reference population (age and sex). From 2016, they are adjusted to a 2022 reference population (age, sex and poverty). Both the coding and the reference population change, so risk-adjusted rates on either side are not comparable.";

export const RAW_FILES = {
  edSex: "data/raw/ed_sex_by_county.csv",
  edPayer: "data/raw/ed_expected_payer_by_county.csv",
  edDisposition: "data/raw/ed_disposition_by_county.csv",
  pqi: "data/raw/pqi_preventable_hospitalizations_by_county_2005-2024.csv",
  population: "data/raw/dof_e2_county_population_2010-2025.csv",
} as const;

export const GEO_SOURCE = "data/geo/bay-area-counties.census-cb-2023-500k.geojson";

/** Files hashed into atlas.json for provenance but not parsed by the pipeline. */
export const REFERENCE_FILES = ["data/raw/pqi_data_dictionary.csv"] as const;
/** DOF workbooks the population CSV is derived from (scripts/dof/derive_population.py). */
export const DERIVATION_FILES = [
  "data/raw/dof/dof_e2_county_population_2010-2019.xlsx",
  "data/raw/dof/dof_e2_county_population_2020-2025.xlsx",
] as const;
