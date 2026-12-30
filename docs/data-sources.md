# Data sources

All inputs are public. The pipeline (`pnpm data:build`) reads only the files in `data/raw/` and `data/geo/`, and writes `public/data/atlas.json` and `public/data/counties.geojson`. `atlas.json` records a SHA-256 under `sources` for every committed data file, each with a `role`:

- `input`: parsed by the pipeline (the five CSVs and the boundary GeoJSON).
- `reference`: committed for documentation but not parsed (`pqi_data_dictionary.csv`). It is hashed so a changed dictionary shows up in review even though it cannot change any number.
- Text source fingerprints normalize CRLF to LF before hashing, so the recorded SHA-256 is stable across Windows and Linux checkouts. Binary workbook fingerprints use their original bytes.
- `derivation`: used to build an input (the two DOF workbooks behind the population CSV).

**Date accessed:** all HCAI and DOF files were downloaded on November 27, 2026 (PT), per `docs/data-inventory.md`. Source update dates were verified on November 27, 2026 from the CHHS portal's public CKAN API (`https://data.chhs.ca.gov/api/3/action/package_show?id=<dataset>`), using each resource's `last_modified` field. The API returns these timestamps without a time zone; they are shown here as returned.

| Dataset | Resource | `last_modified` (as returned) |
| --- | --- | --- |
| ED characteristics by patient county | Disposition | 2026-09-17T21:30:54 |
| ED characteristics by patient county | Race group | 2026-09-17T21:31:33 |
| ED characteristics by patient county | Sex | 2026-09-17T21:32:01 |
| ED characteristics by patient county | Expected payer | 2026-09-17T21:32:31 |
| PQI by county | Combined CSV | 2026-01-09T18:26:28 |

The ED dataset's package metadata was last modified 2026-09-17T21:35:08. The PQI dataset's ICD-9-era reports and technical notes are labelled "2005-2015Q3" and "2015-Q1-Q3 (v5.0)", so the 2015 PQI rates cover January to September only. The CSV has no quarter column, so this comes from HCAI's labels, not from the rows. The pipeline marks every 2015 PQI cell `coverage: "Q1-Q3"` and the page says so wherever 2015 values appear (A-29).

### PQI blank counts (A-30)

For PQI #15 the data dictionary says counts under 11 are not displayed. In the ICD-10 era, HCAI marks those rows with annotation code 1 or 2. In the ICD-9 era (2005 to 2015) there is no annotation column, so the count and population are simply blank. In the Bay Area, 18 such PQI #15 cells (Marin 2007 to 2015; Napa 2005 to 2009 and 2012 to 2015) still print an observed and a risk-adjusted rate. The pipeline treats a blank count with a printed rate as a small-number suppression: `value: null`, `suppressed: { code: 1, inferred: true }`, never zero. `inferred` records that the code came from the pipeline, not the source. `pnpm data:check` runs `scripts/pipeline/check.ts`, which re-reads the raw CSV and fails if any such cell shows a value, if a suppressed cell has a number, or if 2015 loses its Q1-Q3 label.

### Risk-adjustment reference change (A-31)

ICD-9-era risk-adjusted rates (through 2015) use a 2010 reference population (2010 State Inpatient Database numerator, 2010 U.S. Census denominator) adjusted for age and sex, as described in the HCAI data dictionary. The dictionary's ICD-10 paragraph only describes the latest release. Per the HCAI ReadMe PDFs (Architect REV-067):

- 2016 to 2022 data (AHRQ software v2023) use a 2020 reference.
- 2023 data (v2024) use a 2021 reference.
- 2024 data (v2025) use a 2022 reference.

The change lands at the same 2015/16 coding break, and the reference also moves between later releases, so risk-adjusted rates should not be compared across the break or across software versions. HCAI cautions against comparing rates across software versions. The break note on the map and chart says so.

The portal's preferred citation covers software only through v2023 (2016–2022). The footer quotes that citation and adds that 2023 data use v2024 and 2024 data use v2025.

## Committed raw files (`data/raw/`, about 2.8 MB)

| File | Source | Years | Used for |
|---|---|---|---|
| `ed_sex_by_county.csv` | [HCAI ED characteristics by patient county: Sex](https://data.chhs.ca.gov/dataset/b91d0f25-d2b1-4c9f-b22d-13be3a6c5c90/resource/3875b73d-4f1f-4fc5-8233-c30e25156961) | 2008-2025 | ER visit totals (no suppressed cells) |
| `ed_expected_payer_by_county.csv` | [HCAI ED characteristics by patient county: Expected Payer](https://data.chhs.ca.gov/dataset/b91d0f25-d2b1-4c9f-b22d-13be3a6c5c90/resource/d5369f5c-6152-40a9-9c2a-309fd2086116) | 2008-2025 | Medi-Cal share |
| `ed_disposition_by_county.csv` | [HCAI ED characteristics by patient county: Disposition](https://data.chhs.ca.gov/dataset/b91d0f25-d2b1-4c9f-b22d-13be3a6c5c90/resource/be06665a-7695-4a0b-af07-f0556d7e6707) | 2008-2025 | Left against medical advice |
| `pqi_preventable_hospitalizations_by_county_2005-2024.csv` | [HCAI rates of preventable hospitalizations by county](https://data.chhs.ca.gov/dataset/rates-of-preventable-hospitalizations-for-selected-medical-conditions-by-county) | 2005-2024 | PQI #90 and #15 |
| `pqi_data_dictionary.csv` | Same dataset | - | Reference |
| `dof_e2_county_population_2010-2025.csv` | Derived from the two [DOF E-2](https://dof.ca.gov/forecasting/demographics/estimates/E-2/) workbooks in `data/raw/dof/` (see below) | 2010-2025 | Population denominators |
| `dof/dof_e2_county_population_2010-2019.xlsx`, `dof/dof_e2_county_population_2020-2025.xlsx` | DOF E-2 workbooks (about 190 KB together) | 2010-2025 | Source of the population CSV |

The plan said to keep raw CSVs out of the repo because the full download is about 47 MB. Only the five small files the pipeline needs are committed, so CI can rebuild the JSON and prove it matches. The large files (for example the 38 MB inpatient MS-DRG file) and the XLSX workbooks stay out. Put them in `data/raw-full/` (gitignored) if you need them locally.

## How the DOF population CSV was derived

`data/raw/dof_e2_county_population_2010-2025.csv` (944 data rows: 58 counties plus the California total, times 16 years) comes from two California Department of Finance, Demographic Research Unit, E-2 workbooks ("California County Population Estimates and Components of Change by Year"):

| Years | Workbook | Sheet (table) | Vintage |
|---|---|---|---|
| 2010-2019 | [`E-2_Report_July-2010-2019_w.xlsx`](https://dof.ca.gov/media/docs/forecasting/Demographics/estimates/E-2_Report_July-2010-2019_w.xlsx), saved as `data/raw/dof/dof_e2_county_population_2010-2019.xlsx` | `July 2010-19 Total Population` (Table 10) | Revised July 1 estimates, December 2021 release |
| 2020-2025 | [E-2 July 1, 2020-2025](https://dof.ca.gov/forecasting/demographics/estimates/E-2/), saved as `data/raw/dof/dof_e2_county_population_2020-2025.xlsx` | `July 2020-25 Total Pop` (Table 6) | Revised July 1, 2020-2024 and **preliminary** July 1, 2025, February 2026 release |

Transformations, all in `scripts/dof/derive_population.py`:

1. Find the `County` header row and read the July 1 year from each column heading.
2. Keep every row with a county name (58 counties plus `California`); skip blank and note rows.
3. Cast to integers. No values are adjusted, interpolated or blended across vintages.
4. Write long format `county,year,population`: the 2010-2019 rows first, then the 2020-2025 rows, each in the workbook's row order.

`python3 scripts/dof/derive_population.py --check` confirms the committed CSV matches the workbooks byte for byte, and CI runs it. Because the two workbooks use different vintages, the site breaks population-based trend lines between 2019 and 2020.

## Licenses and terms (confirmed Dec 3, 2026)

Researcher checked these on Dec 3, 2026 (working note on the box: `/workspace/er-project/notes/LICENSE_AND_CITATION_CHECK.md`). The site footer follows this section.

### HCAI datasets on the CalHHS Open Data Portal

- **License:** "Terms of Use" (not Creative Commons, not public domain). The portal's CKAN `data_license` field says "Terms of Use", `license_id` is empty and `isopen` is false; `isopen` is metadata only, not a ban on use. Terms: https://data.chhs.ca.gov/pages/terms (last modified January 27, 2023). The live page sits behind a bot check, so the wording was verified from a Wayback copy dated May 2, 2026 plus search snippets with the same text.
- **Dataset limitations field:** "Use of this data is subject to the CHHS Terms of Use and any copyright and proprietary notices incorporated in or accompanying the individual files."
- **Commercial use and public republication:** allowed. The Terms grant "a non-exclusive, non-transferable, revocable license to use and distribute the Content" in a manner consistent with the Terms. These datasets have no commercial-use limitation. Do not copy the "no commercial use" language that some other CalHHS (CDPH) datasets carry.
- **Attribution (verbatim from the Terms):** "Your reuse, publication, and/or distribution of the Content on the CalHHS Open Data Portal requires attribution of credit to the CalHHS department or office providing such Content and a citation to the webpage and date of publication of the material cited. Preferred citation language will be provided in the metadata of each data table. Any analyses, interpretations, or conclusions reached by your use or analysis of the Content shall be credited to the author and not to the State or Content Source Organizations. If you modify the Content for your own purposes in any way, you may not claim the data is 'official government data' and must clearly indicate that the data and/or data table has been modified."
- **Other conditions:** data are provided as is, with no warranty. Logos and trademarks are not licensed. The license is revocable and the Terms can change without notice. The CHHS de-identification guidelines (a small cell is fewer than 11 people) govern HCAI's release, not reuse, and there is no "do not re-identify" clause on these pages.
- **Preferred citations from the dataset metadata:**
  - ED characteristics by patient county: the citation field is empty. The site credits HCAI and cites the dataset page and date.
  - Preventable hospitalizations: "HCAI Patient Discharge Data; Agency for Healthcare Research and Quality (AHRQ) Prevention Quality Indicators, SAS Software, Version 5.0 (2005-2015Q3, ICD-9-CM) and Version v2023 (2016-2022, ICD-10-CM)." The file also has 2023 and 2024, which use v2025 software (see `docs/data-inventory.md`).
- A `lab.data.ca.gov` copy of the PQI dataset is labeled CC BY. That is a different catalog entry. We use the CHHS copy, under the Terms of Use.

### What the site does about it (PR 10)

The footer credits HCAI, links each dataset page with the portal's last-updated date and our access date (`src/lib/sources.ts`), says the data were modified and are not official government data, says the analysis is ours and not the State's, and states "as is, with no warranty". The PQI preferred citation is quoted as given.

### DOF E-2 population estimates

- **License:** none stated. The Department of Finance conditions of use (https://dof.ca.gov/conditions-of-use/, dated December 7, 2000) say information on the site, unless otherwise indicated, is considered in the public domain and may be distributed or copied as permitted by law. Third-party copyrighted material needs permission. No commercial-use ban was found.
- **Suggested citation (verbatim from the E-2 page):** "State of California, Department of Finance, E-2. California County Population Estimates and Components of Change by Year, July 1, 2020-2025. Sacramento, California, December 2025." The footer quotes it with the access date, November 27, 2026.
- **Note:** the E-2 page header says "February 2026" while the suggested citation says "December 2025". We use the citation as the page gives it. The 2010 to 2019 years come from the separate revised workbook (December 2021 release), which the footer mentions.
- No warranty and no endorsement implied.

### County boundaries

U.S. Census Bureau, public domain (see below).

## County boundaries (`data/geo/`)

`bay-area-counties.census-cb-2023-500k.geojson` (about 18 KB) is built from the U.S. Census Bureau [2023 cartographic boundary file for counties, 1:500,000](https://www2.census.gov/geo/tiger/GENZ2023/shp/cb_2023_us_county_500k.zip). Census Bureau boundary files are works of the U.S. federal government and are in the public domain. The file keeps the nine Bay Area counties, drops islands smaller than 2 km² (such as the Farallon Islands), and is simplified with [mapshaper](https://github.com/mbloch/mapshaper) to about 15% of its vertices. Cartographic boundary files are clipped to the shoreline, so the Bay itself is not shaded. Rebuild with `pnpm geo:build`.

## More detail

- `docs/data-inventory.md`: every downloaded file, its columns and row counts (Researcher's inventory).
- `docs/research-brief.md`: Researcher's brief with the headline figures the tests check.
- `docs/sql-to-json.md`: how the SQL Server queries map to the JSON.

## Source register (M7-1)

`data/source-register.json` is the machine-readable register for the ED sex, expected payer, and disposition files. It records publisher, original URLs, access and update dates, grain, definitions, category changes, suppression rules, revision status, lifecycle state, and checksums. The source version is the same SHA-256 recorded in `atlas.json` under `sources`. Each of those three `sources` entries links to the register with `registerId`, and `atlas.json` names the register in `sourceRegister`.

Lifecycle states follow the expansion plan: Discovered, Downloaded, Profiled, Validated, Normalized, Integrated, Published, and Deprecated / superseded. These three files are Published because their pipeline output is available on the site.

All file versions are kept in one list, `versions`. Each dataset with a retained file has one entry with status `current`; earlier releases stay in the same list with status `previous`. If a revised release replaces a file, change the old entry to `previous` and add the new checksum as `current`.

`id` and `localPath` must each be unique across the register. The three ED files above are required, and more inventory datasets can be added. A dataset that has only been discovered may mark `localPath` as `unknown`. A downloaded file that the pipeline does not use yet is checked against its recorded checksum when it is present; large files under gitignored `data/raw-full/` may be absent in CI.

Required provenance fields are `id`, `name`, `publisher`, `sourceUrl`, `datasetName`, `datasetUrl`, `sourceFileIdentifier`, `localPath`, `accessed`, `updated`, `serviceYears`, `geographicCoverage`, `unitOfObservation`, and `grain`. The pipeline fails if one is missing. To record a field as unknown, set the field itself to `"unknown"` and add an entry for that field to `unknown`, saying where it was looked up. `id` cannot be unknown.

Fields that could not be sourced are listed under `unknown`, with the files that were checked. The register currently covers only these three files. Whether it should cover the rest of the inventory is still open (Q-S2).
