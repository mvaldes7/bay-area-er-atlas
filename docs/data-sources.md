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

The ED dataset's package metadata was last modified 2026-09-17T21:35:08. The PQI dataset's ICD-9 era PDF reports and technical notes are labelled "2005-2015Q3" and "2015-Q1-Q3 (v5.0)", so the 2015 PQI rates likely cover January to September only (not confirmed from the CSV itself, so treat as unverified). This is one more reason to read 2015 against the 2015/16 trend break.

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

## Licenses and terms

- **HCAI data (CalHHS Open Data Portal):** use is governed by the [CalHHS Open Data Portal Terms of Use](https://data.chhs.ca.gov/pages/terms) (last modified January 27, 2023). They grant "a non-exclusive, non-transferable, revocable license to use and distribute the Content" consistent with the terms, provided "as is". Other HCAI datasets on the portal list "License: Terms of Use". **Unverified for these two datasets:** on November 27, 2026 the dataset pages returned HTTP 403 or timed out to our fetch, and the portal API returned no license field, so the license field on these two specific pages could not be confirmed. Check the dataset pages before publishing.
- **DOF E-2 estimates:** public state government data. **Unverified:** no license statement was checked on the DOF site.
- **County boundaries:** U.S. Census Bureau, public domain (see below).

## County boundaries (`data/geo/`)

`bay-area-counties.census-cb-2023-500k.geojson` (about 18 KB) is built from the U.S. Census Bureau [2023 cartographic boundary file for counties, 1:500,000](https://www2.census.gov/geo/tiger/GENZ2023/shp/cb_2023_us_county_500k.zip). Census Bureau boundary files are works of the U.S. federal government and are in the public domain. The file keeps the nine Bay Area counties, drops islands smaller than 2 km² (such as the Farallon Islands), and is simplified with [mapshaper](https://github.com/mbloch/mapshaper) to about 15% of its vertices. Cartographic boundary files are clipped to the shoreline, so the Bay itself is not shaded. Rebuild with `pnpm geo:build`.

## More detail

- `docs/data-inventory.md`: every downloaded file, its columns and row counts (Researcher's inventory).
- `docs/research-brief.md`: Researcher's brief with the headline figures the tests check.
- `docs/sql-to-json.md`: how the SQL Server queries map to the JSON.
