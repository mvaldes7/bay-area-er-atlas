# Data sources

All inputs are public. The pipeline (`pnpm data:build`) reads only the files in `data/raw/` and `data/geo/`, and writes `public/data/atlas.json` and `public/data/counties.geojson`. The SHA-256 of every input is recorded in `atlas.json` under `sources`.

## Committed raw files (`data/raw/`, about 2.8 MB)

| File | Source | Years | Used for |
|---|---|---|---|
| `ed_sex_by_county.csv` | [HCAI ED characteristics by patient county: Sex](https://data.chhs.ca.gov/dataset/b91d0f25-d2b1-4c9f-b22d-13be3a6c5c90/resource/3875b73d-4f1f-4fc5-8233-c30e25156961) | 2008-2025 | ER visit totals (no suppressed cells) |
| `ed_expected_payer_by_county.csv` | [HCAI ED characteristics by patient county: Expected Payer](https://data.chhs.ca.gov/dataset/b91d0f25-d2b1-4c9f-b22d-13be3a6c5c90/resource/d5369f5c-6152-40a9-9c2a-309fd2086116) | 2008-2025 | Medi-Cal share |
| `ed_disposition_by_county.csv` | [HCAI ED characteristics by patient county: Disposition](https://data.chhs.ca.gov/dataset/b91d0f25-d2b1-4c9f-b22d-13be3a6c5c90/resource/be06665a-7695-4a0b-af07-f0556d7e6707) | 2008-2025 | Left against medical advice |
| `pqi_preventable_hospitalizations_by_county_2005-2024.csv` | [HCAI rates of preventable hospitalizations by county](https://data.chhs.ca.gov/dataset/rates-of-preventable-hospitalizations-for-selected-medical-conditions-by-county) | 2005-2024 | PQI #90 and #15 |
| `pqi_data_dictionary.csv` | Same dataset | - | Reference |
| `dof_e2_county_population_2010-2025.csv` | Derived from [DOF E-2](https://dof.ca.gov/forecasting/demographics/estimates/E-2/) 2010-2019 and 2020-2025 workbooks | 2010-2025 | Population denominators |

The plan said to keep raw CSVs out of the repo because the full download is about 47 MB. Only the five small files the pipeline needs are committed, so CI can rebuild the JSON and prove it matches. The large files (for example the 38 MB inpatient MS-DRG file) and the XLSX workbooks stay out. Put them in `data/raw-full/` (gitignored) if you need them locally.

The data portal terms for each dataset are on its page linked above.

## County boundaries (`data/geo/`)

`bay-area-counties.census-cb-2023-500k.geojson` (about 18 KB) is built from the U.S. Census Bureau [2023 cartographic boundary file for counties, 1:500,000](https://www2.census.gov/geo/tiger/GENZ2023/shp/cb_2023_us_county_500k.zip). Census Bureau boundary files are works of the U.S. federal government and are in the public domain. The file keeps the nine Bay Area counties, drops islands smaller than 2 km² (such as the Farallon Islands), and is simplified with [mapshaper](https://github.com/mbloch/mapshaper) to about 15% of its vertices. Cartographic boundary files are clipped to the shoreline, so the Bay itself is not shaded. Rebuild with `pnpm geo:build`.

## More detail

- `docs/data-inventory.md`: every downloaded file, its columns and row counts (Researcher's inventory).
- `docs/research-brief.md`: Researcher's brief with the headline figures the tests check.
- `docs/sql-to-json.md`: how the SQL Server queries map to the JSON.
