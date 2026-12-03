import { PQI_SOFTWARE_NOTE } from "@pipeline/constants";

/**
 * Data sources and citations shown in the site footer. Text follows the
 * Researcher's license check (docs/data-sources.md, "Licenses and terms").
 * Dates: "updated" is the CHHS portal's resource last_modified; "accessed" is
 * the day the files were downloaded.
 */
export const ACCESSED = "November 27, 2026";

export interface DatasetCitation {
  id: string;
  title: string;
  url: string;
  /** Date the portal shows for the data, or null when it only has an access date. */
  updated: string | null;
  /** Preferred citation from the dataset metadata, verbatim, when it has one. */
  preferred?: string;
  /** Extra sentence after the citation, for example a later software version. */
  note?: string;
}

export const HCAI_DATASETS: DatasetCitation[] = [
  {
    id: "ed",
    title: "Hospital Emergency Department – Characteristics by Patient County of Residence",
    url: "https://data.chhs.ca.gov/dataset/hospital-emergency-department-characteristics-by-patient-county-of-residence",
    updated: "September 17, 2026",
  },
  {
    id: "pqi",
    title: "Rates of Preventable Hospitalizations for Selected Medical Conditions by County",
    url: "https://data.chhs.ca.gov/dataset/rates-of-preventable-hospitalizations-for-selected-medical-conditions-by-county",
    updated: "January 9, 2026",
    preferred:
      "HCAI Patient Discharge Data; Agency for Healthcare Research and Quality (AHRQ) Prevention Quality Indicators, SAS Software, Version 5.0 (2005-2015Q3, ICD-9-CM) and Version v2023 (2016-2022, ICD-10-CM).",
    note: PQI_SOFTWARE_NOTE,
  },
];

export const DOF_E2 = {
  url: "https://dof.ca.gov/forecasting/demographics/estimates/E-2/",
  citation:
    "State of California, Department of Finance, E-2. California County Population Estimates and Components of Change by Year, July 1, 2020-2025. Sacramento, California, December 2025.",
};

export const TERMS_URL = "https://data.chhs.ca.gov/pages/terms";
