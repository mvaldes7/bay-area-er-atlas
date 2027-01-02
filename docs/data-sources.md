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

## Coverage policy (M7-3)

This section defines expected cells for the ED sex, expected payer, and disposition files, counts how those cells appear in the committed files, and records Mike's decisions on Q-A1 and Q-A2. It does not change published values. Applying the decisions is M7-4 and M7-6.

Mike's decisions, relayed by Product Lead on Dec 30, 2026:

> Q-A1: allow comparison and ranking at 95% or higher coverage of both numerator and denominator, with an incomplete label

> Q-A2: show the reported counts with a clear incomplete label; no estimates

In `scripts/pipeline/coverage.ts`, `COVERAGE_POLICY.minimumCoverage` is `0.95`. `inadequateCoverageDisplay` records "reported counts with a clear incomplete label; no estimates". The status is `decided by Mike, relayed by Product Lead on Dec 30, 2026`. M7-4 and M7-5 apply this policy to AMA, Medi-Cal share, and ED visit rates; other measures remain `undetermined` until separately assessed.

### What a cell is

A cell is one patient county, one service year, and one category in one of the three files. The category column is `Gender`, `Expected Payer`, or `Disposition`.

### Expected cells

For each dataset and service year, the expected categories are the distinct category labels that appear anywhere in that file for that year, including the patient-county values `Invalid/Blank` and `Out of State/Homeless`. A label that does not appear in that year is not expected for that year. This keeps year-specific labels separate: the unknown-sex label changes in 2018, the disposition invalid label changes in 2018, and the payer labels change between 2023 and 2024. `Disability` does not appear anywhere in the payer file in 2016, 2019, or 2020, so it is not expected in those years.

Expected geographies:

- **Bay Area counties:** Alameda, Contra Costa, Marin, Napa, San Francisco, San Mateo, Santa Clara, Solano, and Sonoma (9).
- **California counties:** the 58 California counties in the files. This matches the published California resident aggregate. The patient-county values `Invalid/Blank` and `Out of State/Homeless` are not California counties and are excluded. `Invalid/Blank` as a patient county appears only from 2019.

The expected cells for a dataset, year, and scope are every combination of that scope's counties and that year's expected categories. Expected count = number of counties × number of categories in that year.

The source register (`data/source-register.json`) identifies the three files and records their grain and category changes. The category lists themselves come from the committed CSVs.

### Cell classes

Each expected cell is in exactly one class.

| Class | How it appears in the raw file |
|---|---|
| Reported | A row exists for that county, year, and category. `AnnotationCode` is blank, and `Encounters` is a non-negative integer. A reported zero would be reported; the committed files have no zero counts. |
| Suppressed | A row exists. `AnnotationCode` is `1` (small numbers) or `2` (complementary cell), and `Encounters` is blank. The inventory describes these codes this way. |
| Unannotated blank | A row exists. `AnnotationCode` is blank, and `Encounters` is blank. |
| Absent | No row exists for that county, year, and category, and the category is expected for that year. |

The check stops if a row has an annotation code other than 1 or 2, an annotation code with a non-blank `Encounters` value, a non-integer `Encounters` value, a duplicate county-year-category row, or a blank county or category. None of those occur in the committed files.

An absent cell is not a suppressed cell. Suppressed cells are present as rows. An absent cell is classified separately and counts as covered only under the rule below.

### Absent cells

Mike's decision on absent rows, relayed by Product Lead on Dec 30, 2026:

> Count an absent category row as a covered zero only when that county-year's reported categories sum exactly to its total; otherwise count it as not covered, and document the evidence

HCAI has not confirmed what missing rows mean. It could be zero encounters, a category that does not apply, or a row that was left out. The rule below is a coverage convention for this atlas, based on the sum evidence. It does not change any published encounter count.

The rule is applied separately to each dataset and each county-year:

1. If the dataset has any suppressed or unannotated blank cell for that county-year, none of its absent cells for that county-year can be confirmed as zero. They are not covered. Those suppressed and blank cells are themselves not covered.
2. If the reference total below is unavailable, the absent cells are not covered. A reference total is unavailable when the reference file has no rows for that county-year, or when any of its rows for that county-year are suppressed or blank. There is no fallback to another file.
3. Otherwise, add the dataset's reported `Encounters` for that county-year. If the sum equals the reference total exactly, every absent cell for that county-year counts as a covered zero for coverage purposes only. If the sums differ by any amount, those absent cells are not covered.

None of the three files has an explicit total row. All three are annual HCAI files for the same patient counties and service years.

| Dataset | Reference total | Why |
|---|---|---|
| Expected payer | The sex-file total for the same county and year: the sum of all sex-file `Encounters` | The pipeline already uses the sex file as the total encounter count, and that file has no suppressed cells. This only tests for an exact match. Payer totals are not changed to equal the sex-file total. |
| Disposition | The sex-file total for the same county and year | Same reason. |
| Sex | The disposition-file total for the same county and year: the sum of all disposition-file `Encounters` | Comparing the sex file with itself would always match. The disposition file is an independent breakdown and agreed with the sex file in every disposition county-year in the evidence below. The payer file has more differences from the sex file. |

A match means the categories that are present already add up to the reference total. Because encounter counts are not negative, any absent category would then have to contain zero encounters for both totals to agree, if both files count the same encounters.

In the Bay Area, the absent sex cells are the unknown-sex category: Napa in 2008, 2013, 2015, 2017, and 2018, and Marin in 2011 and 2012. The absent Bay Area payer cells are mostly `Disability`, `Title V`, and `Medicare Part A`. The absent Bay Area disposition cells are mostly `Disaster_Care_Site`.

#### Sum evidence

Each county-year in the ratio is one where that dataset has at least one absent category and has no suppressed or blank cells. The numerator is how many of those county-years have a reported sum exactly equal to the reference total. The denominator is all of those county-years, including any without a usable reference total. County-years with no absent category are not included. The last two columns count individual absent cells, including absent cells in county-years with suppressed or blank cells.

The 9 Bay Area counties are part of the 58 California counties. The rows labeled "58 counties plus non-resident areas" also include `Invalid/Blank` and `Out of State/Homeless` in years when that area appears in the dataset. Those two areas are not part of the published aggregates.

| Dataset and reference total | Area | County-years with exact match | Sum mismatch | No usable total | County-years with suppressed or blank cells | Absent cells counted as covered zero | Absent cells not covered |
|---|---|---:|---:|---:|---:|---:|---:|
| Sex vs disposition, 2008–2025 | 58 California counties | 332/352 | 0 | 20 | 0 | 332 | 20 |
| Sex vs disposition, 2008–2025 | 9 Bay Area counties | 7/7 | 0 | 0 | 0 | 7 | 0 |
| Sex vs disposition, 2008–2025 | 58 counties plus non-resident areas | 332/352 | 0 | 20 | 0 | 332 | 20 |
| Expected payer vs sex, 2008–2023 | 58 California counties | 796/799 | 3 | 0 | 0 | 2026 | 4 |
| Expected payer vs sex, 2008–2023 | 9 Bay Area counties | 104/104 | 0 | 0 | 0 | 134 | 0 |
| Expected payer vs sex, 2008–2023 | 58 counties plus non-resident areas | 808/812 | 4 | 0 | 0 | 2040 | 5 |
| Expected payer vs sex, 2024–2025 | 58 California counties | 0/0 | 0 | 0 | 1 | 0 | 1 |
| Expected payer vs sex, 2024–2025 | 9 Bay Area counties | 0/0 | 0 | 0 | 0 | 0 | 0 |
| Expected payer vs sex, 2024–2025 | 58 counties plus non-resident areas | 0/0 | 0 | 0 | 1 | 0 | 1 |
| Disposition vs sex, 2008–2025 | 58 California counties | 733/733 | 0 | 0 | 53 | 1784 | 153 |
| Disposition vs sex, 2008–2025 | 9 Bay Area counties | 87/87 | 0 | 0 | 2 | 94 | 3 |
| Disposition vs sex, 2008–2025 | 58 counties plus non-resident areas | 740/740 | 0 | 0 | 54 | 1795 | 154 |

The race group file is not committed. It was checked as supporting evidence only, using the same year-specific category rule. Among county-years with an absent race category and no suppressed or blank cells, the race-group sum matched the sex-file total in 200/200 for the 58 California counties and 22/22 for the Bay Area. Another 52 California county-years had an absent race category and a suppressed cell. Those race counts are recorded here; `pnpm data:coverage --race /path/to/ed_racegroup_by_county.csv` recomputes them. `pnpm data:check` verifies the table above for the three committed files.

Architect REV-079 reported disposition 740/740 and payer 808/812 statewide. Those figures include the non-resident areas. For the 58 California counties only, the counts are disposition 733/733 and payer 796/799.

#### Payer near misses

These are the payer county-years with absent categories whose reported sum did not match. Difference is the sex-file total minus the payer sum. The absent payer cells in these county-years are not covered.

| Patient county | Year | Payer sum | Sex-file total | Difference |
|---|---:|---:|---:|---:|
| Merced | 2009 | 86,662 | 86,663 | 1 |
| Out of State/Homeless | 2009 | 229,344 | 229,346 | 2 |
| San Diego | 2009 | 643,089 | 643,091 | 2 |
| San Joaquin | 2009 | 202,983 | 202,985 | 2 |

HCAI has not confirmed what missing rows mean. The matching sums are consistent with absent rows being zero, but they are not a statement from HCAI.

### Pre-2024 payer categories

From 2008 through 2023 the payer file uses detailed labels. In 2024 and 2025 it uses six labels: Medi-Cal, Medicare, Private Health Insurance, Self-Pay or Uninsured, Other Government, and All Other Payers. Only `Medi-Cal` appears in both periods.

An absent payer category in 2008–2023 is an absent cell under the definition above. HCAI has not confirmed what it means. It is not mapped to another category and is not classified as suppressed. For coverage, it follows the same sum rule as any other absent cell.

No official HCAI mapping from the pre-2024 labels to the 2024–2025 categories is in the repo (source register field `officialPayerCrosswalk`). This policy does not map an absent pre-2024 label onto a 2024 category, and it does not treat the six later categories as the expected set for earlier years. Each year uses the labels that appear in that year.

The one absent payer cell in 2024 is Alpine County, `Other Government`, outside the Bay Area. That county-year has suppressed payer cells, so this absent cell is not covered.

How pre-2024 `Invalid/Blank` payers should be represented is part of Q-C2, which is not decided here.

### Counts

Reproduce these tables with `pnpm data:coverage`. Add `--json` for machine-readable output. `pnpm data:check` runs the same count and fails if the tables below, the sum evidence, the payer near misses, or the informational tier counts do not match the committed files.

Expected = reported + suppressed + unannotated blank + absent. The absent column counts every absent row, including those that count as covered zeros under the coverage rule. There are no unannotated blank cells in the committed files.

#### Bay Area counties

| Dataset | Year | Expected | Reported | Suppressed (code 1 / code 2) | Unannotated blank | Absent |
|---|---:|---:|---:|---:|---:|---:|
| Sex | 2008 | 27 | 26 | 0 (0 / 0) | 0 | 1 |
| Sex | 2009 | 27 | 27 | 0 (0 / 0) | 0 | 0 |
| Sex | 2010 | 27 | 27 | 0 (0 / 0) | 0 | 0 |
| Sex | 2011 | 27 | 26 | 0 (0 / 0) | 0 | 1 |
| Sex | 2012 | 27 | 26 | 0 (0 / 0) | 0 | 1 |
| Sex | 2013 | 27 | 26 | 0 (0 / 0) | 0 | 1 |
| Sex | 2014 | 27 | 27 | 0 (0 / 0) | 0 | 0 |
| Sex | 2015 | 27 | 26 | 0 (0 / 0) | 0 | 1 |
| Sex | 2016 | 27 | 27 | 0 (0 / 0) | 0 | 0 |
| Sex | 2017 | 27 | 26 | 0 (0 / 0) | 0 | 1 |
| Sex | 2018 | 27 | 26 | 0 (0 / 0) | 0 | 1 |
| Sex | 2019 | 27 | 27 | 0 (0 / 0) | 0 | 0 |
| Sex | 2020 | 27 | 27 | 0 (0 / 0) | 0 | 0 |
| Sex | 2021 | 27 | 27 | 0 (0 / 0) | 0 | 0 |
| Sex | 2022 | 27 | 27 | 0 (0 / 0) | 0 | 0 |
| Sex | 2023 | 27 | 27 | 0 (0 / 0) | 0 | 0 |
| Sex | 2024 | 27 | 27 | 0 (0 / 0) | 0 | 0 |
| Sex | 2025 | 27 | 27 | 0 (0 / 0) | 0 | 0 |
| Expected payer | 2008 | 189 | 183 | 0 (0 / 0) | 0 | 6 |
| Expected payer | 2009 | 189 | 183 | 0 (0 / 0) | 0 | 6 |
| Expected payer | 2010 | 189 | 182 | 0 (0 / 0) | 0 | 7 |
| Expected payer | 2011 | 189 | 184 | 0 (0 / 0) | 0 | 5 |
| Expected payer | 2012 | 189 | 183 | 0 (0 / 0) | 0 | 6 |
| Expected payer | 2013 | 189 | 185 | 0 (0 / 0) | 0 | 4 |
| Expected payer | 2014 | 189 | 180 | 0 (0 / 0) | 0 | 9 |
| Expected payer | 2015 | 189 | 178 | 0 (0 / 0) | 0 | 11 |
| Expected payer | 2016 | 180 | 176 | 0 (0 / 0) | 0 | 4 |
| Expected payer | 2017 | 189 | 176 | 0 (0 / 0) | 0 | 13 |
| Expected payer | 2018 | 189 | 178 | 0 (0 / 0) | 0 | 11 |
| Expected payer | 2019 | 180 | 172 | 0 (0 / 0) | 0 | 8 |
| Expected payer | 2020 | 180 | 176 | 0 (0 / 0) | 0 | 4 |
| Expected payer | 2021 | 189 | 175 | 0 (0 / 0) | 0 | 14 |
| Expected payer | 2022 | 189 | 176 | 0 (0 / 0) | 0 | 13 |
| Expected payer | 2023 | 189 | 176 | 0 (0 / 0) | 0 | 13 |
| Expected payer | 2024 | 54 | 54 | 0 (0 / 0) | 0 | 0 |
| Expected payer | 2025 | 54 | 54 | 0 (0 / 0) | 0 | 0 |
| Disposition | 2008 | 135 | 135 | 0 (0 / 0) | 0 | 0 |
| Disposition | 2009 | 144 | 143 | 0 (0 / 0) | 0 | 1 |
| Disposition | 2010 | 144 | 144 | 0 (0 / 0) | 0 | 0 |
| Disposition | 2011 | 144 | 144 | 0 (0 / 0) | 0 | 0 |
| Disposition | 2012 | 144 | 143 | 0 (0 / 0) | 0 | 1 |
| Disposition | 2013 | 153 | 143 | 0 (0 / 0) | 0 | 10 |
| Disposition | 2014 | 153 | 145 | 0 (0 / 0) | 0 | 8 |
| Disposition | 2015 | 153 | 145 | 0 (0 / 0) | 0 | 8 |
| Disposition | 2016 | 153 | 145 | 0 (0 / 0) | 0 | 8 |
| Disposition | 2017 | 153 | 144 | 0 (0 / 0) | 0 | 9 |
| Disposition | 2018 | 153 | 144 | 0 (0 / 0) | 0 | 9 |
| Disposition | 2019 | 153 | 145 | 0 (0 / 0) | 0 | 8 |
| Disposition | 2020 | 153 | 144 | 0 (0 / 0) | 0 | 9 |
| Disposition | 2021 | 153 | 147 | 0 (0 / 0) | 0 | 6 |
| Disposition | 2022 | 153 | 149 | 0 (0 / 0) | 0 | 4 |
| Disposition | 2023 | 153 | 148 | 0 (0 / 0) | 0 | 5 |
| Disposition | 2024 | 153 | 134 | 12 (10 / 2) | 0 | 7 |
| Disposition | 2025 | 153 | 149 | 0 (0 / 0) | 0 | 4 |

#### California counties

| Dataset | Year | Expected | Reported | Suppressed (code 1 / code 2) | Unannotated blank | Absent |
|---|---:|---:|---:|---:|---:|---:|
| Sex | 2008 | 174 | 153 | 0 (0 / 0) | 0 | 21 |
| Sex | 2009 | 174 | 151 | 0 (0 / 0) | 0 | 23 |
| Sex | 2010 | 174 | 150 | 0 (0 / 0) | 0 | 24 |
| Sex | 2011 | 174 | 147 | 0 (0 / 0) | 0 | 27 |
| Sex | 2012 | 174 | 150 | 0 (0 / 0) | 0 | 24 |
| Sex | 2013 | 174 | 154 | 0 (0 / 0) | 0 | 20 |
| Sex | 2014 | 174 | 152 | 0 (0 / 0) | 0 | 22 |
| Sex | 2015 | 174 | 155 | 0 (0 / 0) | 0 | 19 |
| Sex | 2016 | 174 | 153 | 0 (0 / 0) | 0 | 21 |
| Sex | 2017 | 174 | 151 | 0 (0 / 0) | 0 | 23 |
| Sex | 2018 | 174 | 150 | 0 (0 / 0) | 0 | 24 |
| Sex | 2019 | 174 | 154 | 0 (0 / 0) | 0 | 20 |
| Sex | 2020 | 174 | 155 | 0 (0 / 0) | 0 | 19 |
| Sex | 2021 | 174 | 155 | 0 (0 / 0) | 0 | 19 |
| Sex | 2022 | 174 | 160 | 0 (0 / 0) | 0 | 14 |
| Sex | 2023 | 174 | 163 | 0 (0 / 0) | 0 | 11 |
| Sex | 2024 | 174 | 164 | 0 (0 / 0) | 0 | 10 |
| Sex | 2025 | 174 | 163 | 0 (0 / 0) | 0 | 11 |
| Expected payer | 2008 | 1218 | 1106 | 0 (0 / 0) | 0 | 112 |
| Expected payer | 2009 | 1218 | 1089 | 0 (0 / 0) | 0 | 129 |
| Expected payer | 2010 | 1218 | 1097 | 0 (0 / 0) | 0 | 121 |
| Expected payer | 2011 | 1218 | 1097 | 0 (0 / 0) | 0 | 121 |
| Expected payer | 2012 | 1218 | 1101 | 0 (0 / 0) | 0 | 117 |
| Expected payer | 2013 | 1218 | 1113 | 0 (0 / 0) | 0 | 105 |
| Expected payer | 2014 | 1218 | 1075 | 0 (0 / 0) | 0 | 143 |
| Expected payer | 2015 | 1218 | 1067 | 0 (0 / 0) | 0 | 151 |
| Expected payer | 2016 | 1160 | 1065 | 0 (0 / 0) | 0 | 95 |
| Expected payer | 2017 | 1218 | 1069 | 0 (0 / 0) | 0 | 149 |
| Expected payer | 2018 | 1218 | 1066 | 0 (0 / 0) | 0 | 152 |
| Expected payer | 2019 | 1160 | 1064 | 0 (0 / 0) | 0 | 96 |
| Expected payer | 2020 | 1160 | 1064 | 0 (0 / 0) | 0 | 96 |
| Expected payer | 2021 | 1218 | 1069 | 0 (0 / 0) | 0 | 149 |
| Expected payer | 2022 | 1218 | 1068 | 0 (0 / 0) | 0 | 150 |
| Expected payer | 2023 | 1218 | 1074 | 0 (0 / 0) | 0 | 144 |
| Expected payer | 2024 | 348 | 345 | 2 (1 / 1) | 0 | 1 |
| Expected payer | 2025 | 348 | 346 | 2 (2 / 0) | 0 | 0 |
| Disposition | 2008 | 870 | 769 | 0 (0 / 0) | 0 | 101 |
| Disposition | 2009 | 928 | 819 | 0 (0 / 0) | 0 | 109 |
| Disposition | 2010 | 928 | 832 | 0 (0 / 0) | 0 | 96 |
| Disposition | 2011 | 928 | 841 | 0 (0 / 0) | 0 | 87 |
| Disposition | 2012 | 928 | 842 | 0 (0 / 0) | 0 | 86 |
| Disposition | 2013 | 986 | 854 | 0 (0 / 0) | 0 | 132 |
| Disposition | 2014 | 986 | 871 | 0 (0 / 0) | 0 | 115 |
| Disposition | 2015 | 986 | 885 | 0 (0 / 0) | 0 | 101 |
| Disposition | 2016 | 986 | 881 | 0 (0 / 0) | 0 | 105 |
| Disposition | 2017 | 986 | 861 | 0 (0 / 0) | 0 | 125 |
| Disposition | 2018 | 986 | 863 | 0 (0 / 0) | 0 | 123 |
| Disposition | 2019 | 986 | 871 | 0 (0 / 0) | 0 | 115 |
| Disposition | 2020 | 986 | 863 | 0 (0 / 0) | 0 | 123 |
| Disposition | 2021 | 986 | 873 | 0 (0 / 0) | 0 | 113 |
| Disposition | 2022 | 986 | 880 | 0 (0 / 0) | 0 | 106 |
| Disposition | 2023 | 986 | 887 | 0 (0 / 0) | 0 | 99 |
| Disposition | 2024 | 986 | 708 | 183 (174 / 9) | 0 | 95 |
| Disposition | 2025 | 986 | 793 | 87 (87 / 0) | 0 | 106 |

#### Expected categories by year

| Dataset | Years | Categories in the file that year |
|---|---|---|
| Sex | 2008–2017 | Female; Male; Unknown/Invalid |
| Sex | 2018–2025 | Female; Male; Unknown/Invalid/Blank |
| Expected payer | 2008–2015 | Automobile Medical; Blue Cross/Blue Shield; CHAMPUS (TRICARE); Commercial Insurance Company; Disability; Exclusive Provider Organization (EPO); Health Maintenance Organization; Health Maintenance Organization (HMO) Medicare Risk; Invalid/Blank; Medi-Cal; Medicare Part A; Medicare Part B; Other; Other Federal Program; Other Non-federal Programs; Point of Service (POS); Preferred Provider Organization (PPO); Self Pay; Title V; Veterans Affairs Plan; Workers' Compensation Health Claim |
| Expected payer | 2016 | Automobile Medical; Blue Cross/Blue Shield; CHAMPUS (TRICARE); Commercial Insurance Company; Exclusive Provider Organization (EPO); Health Maintenance Organization; Health Maintenance Organization (HMO) Medicare Risk; Invalid/Blank; Medi-Cal; Medicare Part A; Medicare Part B; Other; Other Federal Program; Other Non-federal Programs; Point of Service (POS); Preferred Provider Organization (PPO); Self Pay; Title V; Veterans Affairs Plan; Workers' Compensation Health Claim |
| Expected payer | 2017–2018 | Automobile Medical; Blue Cross/Blue Shield; CHAMPUS (TRICARE); Commercial Insurance Company; Disability; Exclusive Provider Organization (EPO); Health Maintenance Organization; Health Maintenance Organization (HMO) Medicare Risk; Invalid/Blank; Medi-Cal; Medicare Part A; Medicare Part B; Other; Other Federal Program; Other Non-federal Programs; Point of Service (POS); Preferred Provider Organization (PPO); Self Pay; Title V; Veterans Affairs Plan; Workers' Compensation Health Claim |
| Expected payer | 2019–2020 | Automobile Medical; Blue Cross/Blue Shield; CHAMPUS (TRICARE); Commercial Insurance Company; Exclusive Provider Organization (EPO); Health Maintenance Organization; Health Maintenance Organization (HMO) Medicare Risk; Invalid/Blank; Medi-Cal; Medicare Part A; Medicare Part B; Other; Other Federal Program; Other Non-federal Programs; Point of Service (POS); Preferred Provider Organization (PPO); Self Pay; Title V; Veterans Affairs Plan; Workers' Compensation Health Claim |
| Expected payer | 2021–2023 | Automobile Medical; Blue Cross/Blue Shield; CHAMPUS (TRICARE); Commercial Insurance Company; Disability; Exclusive Provider Organization (EPO); Health Maintenance Organization; Health Maintenance Organization (HMO) Medicare Risk; Invalid/Blank; Medi-Cal; Medicare Part A; Medicare Part B; Other; Other Federal Program; Other Non-federal Programs; Point of Service (POS); Preferred Provider Organization (PPO); Self Pay; Title V; Veterans Affairs Plan; Workers' Compensation Health Claim |
| Expected payer | 2024–2025 | All Other Payers; Medi-Cal; Medicare; Other Government; Private Health Insurance; Self-Pay or Uninsured |
| Disposition | 2008 | Acute Care; Childrens_or_Cancer; Critical Access Hospital; Died; Home Health Service; Hospice_Care; Invalid or Blank; Left Against Medical Advice; Not_Defined_Elsewhere; Other; Psychiatric_Care; Rehab; Residential Care facility; Routine (Home); Skilled Nursing/Intermediate Care (SN/IC) |
| Disposition | 2009–2011 | Acute Care; Childrens_or_Cancer; Court/Law Enforcement; Critical Access Hospital; Died; Home Health Service; Hospice_Care; Invalid or Blank; Left Against Medical Advice; Not_Defined_Elsewhere; Other; Psychiatric_Care; Rehab; Residential Care facility; Routine (Home); Skilled Nursing/Intermediate Care (SN/IC) |
| Disposition | 2012 | Acute Care; Childrens_or_Cancer; Critical Access Hospital; Died; Home Health Service; Hospice_Care; Invalid or Blank; Left Against Medical Advice; Not_Defined_Elsewhere; Other; Prison/Jail; Psychiatric_Care; Rehab; Residential Care facility; Routine (Home); Skilled Nursing/Intermediate Care (SN/IC) |
| Disposition | 2013–2017 | Acute Care; Childrens_or_Cancer; Critical Access Hospital; Died; Disaster_Care_Site; Home Health Service; Hospice_Care; Invalid or Blank; Left Against Medical Advice; Not_Defined_Elsewhere; Other; Prison/Jail; Psychiatric_Care; Rehab; Residential Care facility; Routine (Home); Skilled Nursing/Intermediate Care (SN/IC) |
| Disposition | 2018–2025 | Acute Care; Childrens_or_Cancer; Critical Access Hospital; Died; Disaster_Care_Site; Home Health Service; Hospice_Care; Invalid/Blank; Left Against Medical Advice; Not_Defined_Elsewhere; Other; Prison/Jail; Psychiatric_Care; Rehab; Residential Care facility; Routine (Home); Skilled Nursing/Intermediate Care (SN/IC) |

### Unknown

- The numeric ED suppression threshold. The register lists `suppressionThreshold` as unknown.
- The official mapping from pre-2024 payer labels to the 2024–2025 categories.
- HCAI has not confirmed what missing rows mean: zero encounters, a category that does not apply, or a row that was left out.

### Coverage and tiers

Coverage is measured by cells, not by encounters. The encounter count inside a suppressed cell is unknown, and so is the encounter count behind an absent row that has not been confirmed as zero, so an encounter-based coverage ratio cannot be computed from the public files. A cell-based ratio can.

A covered cell is a **reported** cell or an absent cell confirmed as zero by the sum rule above. All other cells are expected but not covered.

**Numerator and denominator**

- `ama_rate`: the numerator cells are the `Left Against Medical Advice` disposition cells, one per county in the area. The denominator cells are every expected disposition category for those counties.
- `medi_cal_share`: the numerator cells are the `Medi-Cal` payer cells, one per county in the area. The denominator cells are every expected payer category for those counties.
- `ed_rate`: the numerator cells are every expected sex category for the counties in the area. An absent category counts as covered zero only when its county-year's reported sex total matches the complete disposition total. The denominator is the DOF population, not an ED category cell: Bay Area coverage counts available county populations out of nine, county coverage is one population out of one, and California uses its statewide population row. Missing populations are not added as zero.
- PQI rates are HCAI's published rates, not sums of ED category cells. This cell coverage is not applied to PQI here.

For a county, the area is that county. For the Bay Area, the area is the 9 Bay Area counties. For California, the area is the 58 California counties.

Numerator coverage = covered numerator cells / expected numerator cells.
Denominator coverage = covered denominator cells / expected denominator cells.

Coverage is computed separately for the numerator and the denominator. The lower of the two decides the tier.

The comparison uses the unrounded ratio. 95.0% or higher qualifies, including exactly 95%. The check is `covered * 100 >= expected * 95`, so no rounded percentage is compared. Counts must be non-negative integers, and covered cells cannot exceed expected cells.

| Tier | Rule | Comparison and ranking | Display |
|---|---|---|---|
| Complete | Numerator coverage and denominator coverage are both 100%. | Can be compared and ranked, with no label. | The published value. |
| Incomplete, comparable | Both coverages are at least 95%, and at least one is below 100%. | Can be compared and ranked, with the incomplete label. | The published value, with the incomplete label. |
| Reported counts only | Either coverage is below 95%. | Not compared and not ranked. | Only the reported counts, with the incomplete label. No estimates. |

**How each class counts**

- Reported: covered.
- Suppressed: expected, not covered.
- Unannotated blank: expected, not covered. The committed files have none.
- Absent: covered as zero only when the county-year's reported sum equals its reference total exactly and the county-year has no suppressed or blank cells. Otherwise expected and not covered.
- Absent pre-2024 payer categories: the same sum rule against the sex-file total. They are not mapped to a 2024 category.

### Informational tier counts

These counts apply the tiers above to the current published values. They are informational only. Published values, labels, and eligibility are unchanged. `pnpm data:coverage` prints this table.

| Measure | Group | Cells | Complete | Incomplete, comparable | Reported counts only |
|---|---|---:|---:|---:|---:|
| ama_rate | Bay Area counties | 162 | 156 | 0 | 6 |
| ama_rate | Bay Area and California | 36 | 33 | 0 | 3 |
| medi_cal_share | Bay Area counties | 162 | 162 | 0 | 0 |
| medi_cal_share | Bay Area and California | 36 | 33 | 3 | 0 |
| ed_rate | Bay Area counties | 144 | 144 | 0 | 0 |
| ed_rate | Bay Area and California | 32 | 30 | 0 | 2 |

"Bay Area and California" means the two published regional aggregates. County rows are the 9 Bay Area counties. `ed_rate` starts in 2010.

## Payer vs. sex file reconciliation (M7-8)

Cross-checking `data/raw/ed_sex_by_county.csv`, `data/raw/ed_expected_payer_by_county.csv`, and `data/raw/ed_disposition_by_county.csv` across all 18 years (2008–2025) and all 60 areas (58 California counties plus `Invalid/Blank` and `Out of State/Homeless`):

- **2008 and 2010–2023:** Sex, Expected Payer, and Disposition encounter sums match 100% in every county and non-resident area.
- **2009:** Sex and Disposition match 100% in all 60 areas. Expected Payer is lower in 4 areas with 0 suppressed cells: Merced (−1), San Diego (−2), San Joaquin (−2), and Out of State/Homeless (−2), totaling −5 for California residents and −7 across all rows.
- **2024:** Sex and Disposition match in every area with 0 suppressed disposition cells. Expected Payer is lower in 59 of 60 areas (all except Alpine, which has 2 suppressed payer cells). Bay Area is −457 with 0 suppressed payer cells (Alameda −188, Contra Costa −29, Marin −5, Napa 0, San Francisco −100, San Mateo −36, Santa Clara −13, Solano −85, Sonoma −1); California residents −3,923; all rows −4,082.
- **2025:** Disposition matches Sex 100% in every Bay Area county (0 suppressed disposition cells). Expected Payer is lower in 58 of 60 areas, including all 9 Bay Area counties with 0 suppressed payer cells: Bay Area is −244 (Alameda −34, Contra Costa −28, Marin −2, Napa −2, San Francisco −65, San Mateo −42, Santa Clara −14, Solano −55, Sonoma −2); California residents −4,206 (2 suppressed payer cells); all rows −4,364 (2 suppressed payer cells).

### Definitions and portal check

Checked the CHHS dataset page ([Hospital Emergency Department - Characteristics by Patient County of Residence](https://data.chhs.ca.gov/dataset/hospital-emergency-department-characteristics-by-patient-county-of-residence), last updated Sep 17, 2026) on Jan 1, 2027:

- All three tables come from HCAI Patient Data Reporting (ED Treat-and-Release). The attached `Hospital Emergency Department - Notes` DOCX documents discharge disposition groupings, not expected payer.
- Neither suppressed cells nor absent categories explain the 2009, 2024, or 2025 Bay Area differences: all 9 Bay Area counties have 0 suppressed payer cells and all 6 payer categories reported in both 2024 and 2025.
- Pre-2024 payer files include an `Invalid/Blank` payer category (191 Bay Area encounters in 2023) that disappears when categories consolidate from 21 to 6 in 2024–2025, but public HCAI documentation does not state whether blank/invalid payers were excluded in 2024–2025, and 2009 differs without any category change.

**Resolution status:** **Explicitly unresolved.** Visit totals continue to use the Sex file and payer shares continue to use reported payer encounters independently, without rescaling or fabricating a residual category. Clarifying the root cause with HCAI (`dataandreports@hcai.ca.gov`) is tracked under Q-B1 and Q-B2 in `ROADMAP.md`.

