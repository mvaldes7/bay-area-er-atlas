# How the SQL Server scripts map to the JSON

The site never talks to a database. SQL Server is the analysis layer on Mike's machine; the TypeScript pipeline (`scripts/pipeline/`) computes the same numbers straight from the CSVs so CI can rebuild them. Use the SQL to check the JSON in SSMS.

## Run the SQL

1. `sql/01_create_tables.sql`: creates the `HcaiBayArea` database tables and `dbo.fn_payer_group`.
2. `sql/02_load_data.sql`: `BULK INSERT` (SQL Server 2017 or later, `FORMAT = 'CSV'`) or the SSMS Import Wizard, then staging to typed tables. Point the file paths at `data/raw/`.
3. `sql/03_analysis_queries.sql`: Researcher's eight starter queries (Bay Area and statewide summaries).
4. `sql/04_atlas_measures.sql`: the atlas measures by county and year, one query per measure.

## Measure map

| `atlas.json` measure | Unit | Pipeline function | SQL |
|---|---|---|---|
| `ed_rate` | per 1,000 residents | `buildEdRate` | `04` A1 (all years); `03` Q1 (2025) and Q2 (Bay Area and California trend) |
| `ama_rate` | per 1,000 ER encounters | `buildAmaRate` | `04` A2; `03` Q5 (2025) |
| `medi_cal_share` | % of ER visits | `buildMediCalShare` | `04` A3; `03` Q3 (2025, by payer group) and Q4 (Bay Area trend) |
| `pqi_90` | per 100,000 adults | `buildPqi(…, "90")` | `04` A4; `03` Q8 (2024) |
| `pqi_15` | per 100,000 adults 18 to 39 | `buildPqi(…, "15")` | `04` A4 |

## JSON shape

`values[measure][area][year]` is a cell:

```json
{ "value": 424.6, "numerator": 191824, "denominator": 451773 }
{ "value": null, "numerator": null, "denominator": null, "suppressed": { "code": 1, "description": "Cell suppressed for small numbers" }, "era": "ICD-10" }
```

- `area` is a county slug, `bay-area` or `california` (PQI uses HCAI's `STATEWIDE` row; no Bay Area PQI total is published, so that cell is `missing: "not_published"`).
- `suppressed` means HCAI hid the cell. `value` is then `null`, never `0`.
- `denominatorSuppressedCells` counts suppressed cells left out of a share's denominator.
- `era` marks ICD-9 (2015 and earlier) or ICD-10 (2016 on) for PQI.
- Each measure in `measures[]` carries its `unit`, `denominator`, `scaleGroup` (`per1000`, `per100k`, `percent`), `breaks` and `preliminaryYears`.

## Known differences to watch

- `03` Q3 groups payers with `fn_payer_group`; the atlas uses only the stable `Medi-Cal` label, like Q4.
- SQL `decimal(10,1)` and the pipeline's `Math.round(x * 10) / 10` both round halves up for positive numbers.
- `03` Q8 does not null out suppressed PQI rows that still print a rate; `04` A4 and the pipeline do.

## Quality contract (M7-2)

`schemaVersion` stays `1`. The pipeline requires cell `comparisonEligibility` and `rankingEligibility` on every cell. Coverage-based ED measures use `eligible` or `ineligible`; measures without computed coverage remain `undetermined`. Readers can treat both fields as additive, because existing fields keep their meaning. Cell `completeness` and `qualityFlags` are optional outside coverage-based ED measures.

- `Cell.completeness` is separate from `Cell.coverage`. `coverage` still marks a partial calendar year, such as 2015 PQI (`Q1-Q3`). M7-4 fills completeness for `ama_rate` and `medi_cal_share`; M7-5 adds it to `ed_rate`.
- `qualityFlags` may be stored on a cell later. `completeness.status` is `complete`, `partial`, or `unavailable`.
- M7-4 category aggregates publish `numeratorCoverage` and `denominatorCoverage` with reported and expected source-cell counts. `comparisonEligibility` and `rankingEligibility` are `eligible` or `ineligible` under the 95% policy; suppressed or missing values remain unavailable.
- M7-5 applies the same count-based coverage contract to `ed_rate`. Its numerator includes reported sex cells and counts absent sex categories as covered zero only when their reported sum matches a complete disposition total. Population denominator coverage counts available county populations; missing county populations are not added as zero. California uses the statewide population row. The PQI Bay Area cell remains `not_published`; California PQI uses HCAI's statewide rate, never an aggregate of county risk-adjusted rates.
- `sql/04_atlas_measures.sql` A5 provides regional ED totals and weighted rates for Bay Area and California checks, including reported/expected county counts. A6 exposes the statewide PQI source row and Bay Area county-row count without synthesizing a Bay Area PQI value.
- Every published cell explicitly sets both eligibility fields. Validation checks that coverage-based ED measures have a computed decision and that other measures remain `undetermined`. These fields do not affect the current UI.
- Each measure has a `registry` object with formula, numerator, denominator, geography, grain, valid years, population scope, source ids, source versions (SHA-256), suppression behavior, comparability, and quality flags.
- Measure-registry eligibility remains `undetermined`; the 95% decision applies to cell eligibility, not a whole measure.
- M7-5 audit of the committed source files found no changes to numeric published values or measure labels. New coverage, completeness, and eligibility fields are additive. Bay Area PQI remains unpublished.
- `sourceRegister` points to `data/source-register.json`.
- The pipeline runs the existing data invariants, the quality-contract checks, and the source-register checks before it writes `atlas.json` or `counties.geojson`. A failed check leaves the previous files unchanged.

Registry source ids must match an entry in `data/source-register.json`, including its file path. Until those files are added to the register, two ids are explicitly allowed as unregistered sources in `UNREGISTERED_REGISTRY_SOURCES` (`scripts/pipeline/foundation.ts`): `dof-e2-county-population` for `data/raw/dof_e2_county_population_2010-2025.csv`, and `hcai-pqi-by-county` for `data/raw/pqi_preventable_hospitalizations_by_county_2005-2024.csv`. Their checksums are still checked against `atlas.json` `sources`. Any other unregistered id fails validation.

`docs/atlas.schema.json` is partial documentation only. It describes some of the published fields and is not executed by `pnpm data:check`. The enforced checks are in `scripts/pipeline/check.ts` and `scripts/pipeline/foundation.ts`.
