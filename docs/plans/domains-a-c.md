# Data quality plan: domains A–C

Supporting detail for M7 in [ROADMAP.md](../../ROADMAP.md), which is the source of truth for tasks, sizes, dependencies, and status. This comes from section 4.4 of Mike's expansion plan: A) suppression-aware aggregation, B) the 2025 payer denominator discrepancy, and C) payer category changes. All work below is planned. This document changes no code or data.

File and line references are to `main` at `05eec47`. Figures were recomputed from `data/raw/ed_sex_by_county.csv`, `data/raw/ed_expected_payer_by_county.csv`, `data/raw/ed_disposition_by_county.csv`, and `public/data/atlas.json`, unless labeled as a claim from the expansion plan.

## Plan checked against the repository

| Expansion plan claim | Result | Evidence |
|---|---|---|
| `aggregateShare()` excludes suppressed cells from regional aggregates. | Matches. | `scripts/pipeline/measures.ts:113-136` sums only cells with a non-null count and records one number, `denominatorSuppressedCells`. The same function serves both `ama_rate` and `medi_cal_share` (lines 217-249). |
| Add numerator and denominator coverage, a completeness status, and eligibility for comparison or ranking. | Not yet implemented. | `Cell` has only the single suppressed-cell count (`scripts/pipeline/types.ts:14-29`). `rankCounties()` excludes only null or absent values (`src/lib/atlas.ts:86-94`). The UI already shows a short note for excluded suppressed cells in the table footer and county detail (`src/components/AtlasExplorer.tsx:331-346`, `418-441`), which limits but does not close the gap. |
| The 2025 difference between payer and sex files is 244 encounters. | Matches, for the Bay Area only. | Bay Area 2025: sex 2,376,934; payer 2,376,690; difference 244. Same values in `public/data/atlas.json` under `values.ed_rate`, `values.medi_cal_share`, and `dataIssues`. Already logged as A-2. |
| Reconcile the 2025 payer discrepancy. | Incomplete scope. The plan mentions only 2025, but similar differences exist in 2024, and in 2009 outside the Bay Area. | See the reconciliation table below. |
| The sex file is used as the total encounter count, and payer totals may be lower. | Matches. The calculation already uses the payer file's own denominator. | Visit totals come from the sex file, which stops the build if it contains a suppressed or blank cell (`scripts/pipeline/measures.ts:154-171`). Payer shares divide by the payer file's own visible total (lines 247-249 and 368-373). No payer county-year in the committed files has a higher total than the sex file. |
| Payer denominators should be labeled "sum of reported payer encounters". | Partly present. | The denominator metadata says "ER visits by county residents with a visible expected payer" (`scripts/pipeline/measures.ts:436`), but the measure label is "Medi-Cal share of ER visits" and its unit is "% of ER visits" (lines 434-435). The 2025 difference appears only in the general Data notes section near the bottom of the page (`src/app/page.tsx:241-247`). |
| Payer categories were recoded or consolidated around 2024. | Matches, and the boundary is exact in the data. | 21 distinct payer labels appear across 2008–2023; six labels appear in 2024–2025. Only "Medi-Cal" appears in both periods. `docs/data-inventory.md:23` documents the same change. |
| Create a versioned payer mapping. | Not implemented in the published pipeline. SQL already has an unversioned mapping. | `buildMediCalShare()` matches the exact label "Medi-Cal" (`scripts/pipeline/measures.ts:248-249`). `dbo.fn_payer_group` maps labels into five groups and sends every unknown label to 'Other' (`sql/01_create_tables.sql:372-408`). |
| Where a valid crosswalk cannot be established, break the series or mark it as non-comparable. | The existing chart supports breaks, but `medi_cal_share` has none. | `breaks: []` at `scripts/pipeline/measures.ts:440`. The chart and map already support breaks for other measures (`src/components/TrendChart.tsx:58-99`, `src/lib/atlas.ts:102-118`). |
| ED patient-county and payer data cover 2008–2025. | Matches for raw files. Published ED rates start in 2010 because no 2008–2009 population file is in the repo. | `docs/data-inventory.md:9`, `17-19`; `scripts/pipeline/measures.ts:178`, `500`. Published payer shares do start in 2008. |
| A source register and dataset lifecycle need to be created. | Partly present. | `atlas.json` records each committed file's path, role, SHA-256, and row count (`scripts/pipeline/types.ts:73-79`, `scripts/pipeline/build.ts:18-42`). Footer citations and dates are in `src/lib/sources.ts:9-47`. There is no lifecycle state, and several files listed in `docs/data-inventory.md` are not committed. Listing is therefore not evidence that a file is available to the build. |

The cause of any difference between the payer and sex files is unknown. The expansion plan suggests missing payer classification, suppression, scope differences, or a source inconsistency; those remain hypotheses.

## Verified payer and sex totals

"California residents" excludes the patient-county values "Invalid/Blank" and "Out of State/Homeless", as `scripts/pipeline/constants.ts:18-19` and `scripts/pipeline/measures.ts:138-142` do. All other years from 2008 through 2025 had identical sex and payer totals in each of these scopes.

| Year | Scope | Sex file | Reported payer encounters | Sex minus payer | Suppressed payer cells |
|---|---|---:|---:|---:|---:|
| 2009 | California residents | 9,639,567 | 9,639,562 | 5 | 0 |
| 2009 | All rows, including non-resident categories | 9,869,113 | 9,869,106 | 7 | 0 |
| 2024 | Bay Area | 2,359,396 | 2,358,939 | 457 | 0 |
| 2024 | California residents | 12,967,582 | 12,963,659 | 3,923 | 2 |
| 2024 | All rows | 13,307,457 | 13,303,375 | 4,082 | 2 |
| 2025 | Bay Area | 2,376,934 | 2,376,690 | 244 | 0 |
| 2025 | California residents | 12,913,146 | 12,908,940 | 4,206 | 2 |
| 2025 | All rows | 13,230,520 | 13,226,156 | 4,364 | 2 |

In 2025 every Bay Area county is lower in the payer file: Alameda 34, Contra Costa 28, Marin 2, Napa 2, San Francisco 65, San Mateo 42, Santa Clara 14, Solano 55, and Sonoma 2. Each of the nine counties has all six 2024–2025 payer categories reported in both 2024 and 2025. The 2025 Bay Area disposition file equals the sex file (2,376,934). So within the Bay Area, neither absent 2025 payer rows nor suppressed payer cells explain the 244.

The pre-2024 payer file includes an expected-payer category named "Invalid/Blank", which is different from the patient-county value with the same name. Bay Area encounters in that payer category were 191 in 2023. The category does not appear in 2024 or 2025. This is a question to ask HCAI, not an established explanation.

For 2025 Bay Area, the Medi-Cal numerator is 817,779. Dividing by the payer total gives 34.408%, and dividing by the sex total gives 34.405%; both round to 34.4%. The small effect on this one rounded figure does not justify leaving the denominator unclear.

An older risk table lists the 244 difference under "Suppressed small cells" (`docs/project-plan.md:230`). That conflicts with the data and with the generated note saying there are no suppressed Bay Area payer cells.

## Shared infrastructure

The pipeline stays static and free: no new database or service is needed. SQL Server remains Mike's local analysis layer (`docs/sql-to-json.md:3`).

- **Source register (M7-1).** Extend the existing `sources` entries, or add a committed register linked to them, with the fields in expansion plan section 4.2: stable ID, publisher, original URL, resource identifier, access and update dates, years, geography, grain, definitions, category changes, suppression rules, revision status, lifecycle state, checksum, and limitations. Use the section 4.3 states: Discovered, Downloaded, Profiled, Validated, Normalized, Integrated, Published, and Deprecated / superseded. Start with the sex, payer, and disposition files. Retain previous checksums when a revised release replaces a file. Use `SourceFile.sha256` as the source version.
- **Published contract (M7-2).** Extend `Cell` and `MeasureMeta`, and document the change in `docs/sql-to-json.md`. Do not reuse `Cell.coverage`: it currently marks partial calendar years such as 2015 PQI (`scripts/pipeline/types.ts:27-28`). Use a separate nested field, for example `completeness`. Add separate numerator and denominator definitions, source version, quality flags, and comparability to the measure registry (expansion plan sections 7.2–7.3). The expansion plan's `Observation` interface is illustrative; keep the existing nested JSON shape unless Architect decides otherwise. Bump `schemaVersion` from 1 if the new fields are required or the meaning of an existing field changes. Update from Architect REV-078: `schemaVersion` stays `1`. The pipeline now requires cell `comparisonEligibility` and `rankingEligibility` on every cell, with the value `"undetermined"`. Readers can treat both fields as additive, because existing fields keep their meaning.
- **Validation before output.** `runPipeline()` writes `atlas.json` first (`scripts/pipeline/build.ts:46-48`); `pnpm data:check` then runs `scripts/pipeline/check.ts`. Run the new critical checks before writing public output as well, so a failed build cannot leave an invalid file ready to deploy. Include any new committed crosswalk and source register in the existing `pnpm data:check`.

## A. Suppression-aware aggregation

### Gaps

- The published cell stores only how many suppressed cells were excluded, across the whole denominator (`scripts/pipeline/measures.ts:126-135`). It does not say whether the numerator itself lost a cell.
- There is no count of expected cells. Absent rows are skipped silently: an area with no rows for a year contributes nothing (line 121), and the California area list is derived from whatever areas appear anywhere in that file (lines 138-142).
- An unannotated blank is excluded from sums but is not counted as suppressed. `readEdCells()` preserves it as a null count (`scripts/pipeline/measures.ts:43-57`), and `categoryShare()` still adds null numerator cells into its reduction (line 104), where JavaScript converts null to zero. The current ED files contain no unannotated blank counts, and the three files have no duplicate county-year-category keys, so these are latent gaps.
- If every cell is suppressed, `aggregateShare()` returns a generic `missing: "no_data"` and drops the suppression count (line 127). If some cells are visible but no numerator cell is visible, it returns a numerator of zero and a numeric share (lines 124-132). If reported counts sum to zero, it divides without the guard that `categoryShare()` has (lines 106 and 131).
- The code comment says a skipped suppressed numerator is "small by definition" (lines 122-123). HCAI annotation code 2 is a complementary cell, which may not be a small number (`scripts/pipeline/types.ts:3-4`; `docs/data-inventory.md:13`).
- The UI note says the figure "may be slightly off" (`src/components/AtlasExplorer.tsx:343-346`) without a measure of how incomplete it is.

Current published impact is concentrated in AMA. `ama_rate` has 9 published cells with excluded suppressed denominator cells; `medi_cal_share` has 2, both California (2024 and 2025, Alpine County). The 2024 Bay Area AMA rate is 18.6 per 1,000 and leaves out 12 suppressed disposition cells. No suppressed ED cells occur before 2024 in the committed files. County values also need these labels, because the same incompleteness affects an individual county.

The other measures aggregate differently. `buildEdRate()` sums sex-file counts and population, treating a missing Bay Area county population as zero in the regional sum (`scripts/pipeline/measures.ts:182-212`); it has no incomplete cells in the current output. PQI Bay Area values are not published, and California PQI uses HCAI's statewide row (lines 322-334). Keep that distinction.

### Avoid

- Never turn suppressed or missing cells into zero, impute them, or publish a hidden PQI rate.
- Never show a precise-looking regional percentage or rate when coverage is inadequate, including in the map, charts, table differences, exports, or accessible labels.
- Do not report cell coverage as if it were encounter coverage. A single missing large cell and a single missing small cell both count as one cell.
- Do not publish bounds or differences that would reveal a suppressed value.
- Do not create a Bay Area PQI aggregate from risk-adjusted rates.

### UI redesign

- Show a visible text label beside every affected value: "Complete", "Partial", or "Not enough data", with numerator and denominator coverage. Distinguish suppressed from missing.
- Withhold the precise value and the "vs Bay Area" difference when either input is ineligible (`src/components/AtlasExplorer.tsx:304-323`). Exclude ineligible counties from ranking, and mark partial points on trend charts.
- Add the explanation to the Data Inspector as an expandable, keyboard- and touch-accessible section. A hover-only tooltip is not sufficient.
- Replace the wording "may be slightly off" with a plain description of what was left out.

### Missing data

- The hidden counts themselves are only available, if at all, from HCAI restricted or approved limited-data access. `docs/data-inventory.md:72` says patient-level data is not public. Do not request restricted data unless Mike decides to.
- The ED suppression thresholds and the meaning of complementary suppression for these files should come from HCAI documentation for the [ED characteristics by patient county dataset](https://data.chhs.ca.gov/dataset/hospital-emergency-department-characteristics-by-patient-county-of-residence). The repo's numeric threshold of 11 is documented only for PQI #15 (`docs/data-sources.md:22-24`).
- The sex file can give an independent encounter total for estimating how many encounters the payer or disposition file does not report. Record that comparison separately, because domain B shows that the two files can differ even when no cells are suppressed.

### Infrastructure

- Define expected cells by dataset, year, and geography, using the year-specific category list. Older payer years do not list every category for every county, so do not assume that every absent category is a lost row. Document whether an absent row means not reported, not applicable, or unknown, and default unknown cases to a conservative status.
- Store for numerator and denominator separately: expected, reported, suppressed (split by annotation code), unannotated blank, and absent cells.
- Store completeness status (`complete`, `partial`, `unavailable`) and separate flags for comparison and ranking. Thresholds wait on Q-A1.
- Update SQL A2 and A3 (`sql/04_atlas_measures.sql:36-87`), which calculate county values only and do not reproduce the regional `aggregateShare()` output. Add regional SQL checks for comparison.

## B. 2025 payer denominator discrepancy

### Gaps

- `payerGapIssue()` produces one sentence for the latest ED year and the Bay Area only (`scripts/pipeline/measures.ts:368-373`, `503`). Its wording always says the payer file is lower and that no suppressed cells explain it. It would be wrong for a future year with no difference, a reversed difference, or newly suppressed cells.
- There is no structured reconciliation by county and year, and no unit test specifically asserts the 244 difference.
- Labels and units still say "% of ER visits" (see the comparison table above).

### Avoid

- Never force payer totals to equal the sex-file total, rescale payer categories, or add a fabricated "unknown" or residual category to make the totals match.
- Do not describe the difference as suppressed, unclassified, or a preliminary-data artifact until HCAI documentation supports that explanation.
- Do not silently change the denominator of an existing share. If an alternative calculation is shown, label it separately.
- Do not assume the 244 figure applies to California or to other years.

### UI redesign

- Rename the measure to make the base clear, for example "Medi-Cal share of visits with a reported payer", and use the denominator wording "Sum of reported payer encounters".
- When the selected year and area differ from the sex file, show both totals and the difference next to the value or in the county detail, with status "Unresolved" or a documented resolution.
- Include the reconciliation for the selected county, Bay Area, and California in the Data Inspector. Keep the 2025 preliminary notice.

### Missing data

- Authoritative definitions of expected payer and the inclusion rules for each file: the HCAI [Sex](https://data.chhs.ca.gov/dataset/b91d0f25-d2b1-4c9f-b22d-13be3a6c5c90/resource/3875b73d-4f1f-4fc5-8233-c30e25156961) and [Expected Payer](https://data.chhs.ca.gov/dataset/b91d0f25-d2b1-4c9f-b22d-13be3a6c5c90/resource/d5369f5c-6152-40a9-9c2a-309fd2086116) resources, their portal metadata, and the [ED county notes](https://data.chhs.ca.gov/dataset/b91d0f25-d2b1-4c9f-b22d-13be3a6c5c90/resource/9cceaa5c-0b18-4c2a-a911-fa678714071f). The notes document is listed in `docs/data-inventory.md:22` but is not committed; the inventory describes it as disposition code groupings, so it may not answer the payer question.
- If public documentation does not explain it, an inquiry to HCAI, or a later final release that replaces the preliminary 2025 data.
- The committed disposition file is a useful cross-check. Facility payer data in the [ED facility pivot profile](https://data.chhs.ca.gov/dataset/hospital-emergency-department-characteristics-by-facility-pivot-profile) is grouped by hospital location and cannot be used to reconcile patient-county totals directly.

### Infrastructure

- Add a structured reconciliation output keyed by year and area: sex total, reported payer total, signed difference, payer cell completeness, source versions, resolution status, and explanation reference. Include the disposition total as a secondary check.
- Add tests for the known 2009, 2024, and 2025 differences, for years that match, and for synthetic cases where payer is higher, equal, or missing.
- CI should fail on a new or changed undocumented difference, while allowing a documented unresolved difference to publish with its warning.

## C. Payer category changes

### Gaps

- The site publishes only Medi-Cal share. That label appears in every year from 2008 through 2025. A stable label is evidence of continuity, but the repo contains no HCAI definition confirming that the meaning stayed identical.
- The SQL function groups into Medi-Cal, Private, Medicare, Self-pay/uninsured, and Other. It combines the 2024–2025 "Other Government" and "All Other Payers" categories and maps any unknown label to "Other" (`sql/01_create_tables.sql:386-407`). Its own comment flags uncertainty about pre-2024 HMO coding (lines 375-378). ED and inpatient loads share this function (`sql/02_load_data.sql:109-116`, `142-147`), although inpatient labels differ.
- The Medi-Cal trend has no note about the 2024 category change. Existing notes mention only the 2014 coverage expansion (`scripts/pipeline/measures.ts:446-450`).

### Avoid

- Never draw an unbroken trend for a payer category across 2023–2024 unless a reviewed crosswalk supports it.
- Never map unknown labels to "Other" silently, and never drop the original source label.
- Do not split post-2024 collapsed categories back into the earlier detailed categories.
- Do not assume the inpatient crosswalk is identical to the ED crosswalk.
- If several historical categories are combined, do not sum them into a precise value when one component is suppressed without applying domain A's rules.

### UI redesign

- Show a visible methodology note on the Medi-Cal view: HCAI's payer categories changed between 2023 and 2024.
- For Medi-Cal, use either a labeled annotation that keeps the line continuous or a full break, as Mike decides under Q-C1. The current break mechanism always stops the line and says "Do not compare across it" (`src/components/TrendChart.tsx:194-198`), so an annotation without a break needs a distinct metadata type.
- If broader payer views are added later (M2-3, M4-1), break non-comparable series and offer separate views before and after the change. Show the original and mapped categories in the Data Inspector.
- Update the trend-break text in the limits panel (`src/app/page.tsx:170-177`).

### Missing data

- HCAI's official mapping from pre-2024 payer labels to the 2024–2025 categories is not in the repo. Look in the Expected Payer resource documentation, HCAI ED data dictionaries, and HCAI correspondence for the ED dataset linked above.
- Confirmation that "Medi-Cal" has the same definition on both sides of the change: same sources.
- The destination after 2023 of encounters previously labeled "Invalid/Blank": same sources.

### Infrastructure

- Add a committed, versioned crosswalk, for example `data/crosswalks/ed-payer-v1.json`, retaining old versions. Each entry needs `sourceCategory`, `canonicalCategory`, `validFrom`, `validTo`, `sourceVersion`, `mappingRationale`, and `reviewStatus`, plus whether the mapping is comparable across periods. Include the dataset name if ED and inpatient mappings share a format.
- Record the crosswalk version in `atlas.json` and hash the crosswalk into `sources`.
- CI checks: every source category in every year matches exactly one entry; no overlapping date ranges; no published mapping that is unreviewed; grouped totals equal the sum of their reported source categories.
- Bring the SQL function into line with the same crosswalk and document parity in `docs/sql-to-json.md`.

## Completion criteria

Apply expansion plan section 11.3 to the ED payer, sex, and disposition datasets: documented sources and access details; known grain, geography, periods, definitions, and units; assessed quality and suppression; reviewed canonical mappings; automated validation; a documented and versioned output schema; accurate UI labels; and visible limitations. Phase 0 allows the 2025 discrepancy to remain explicitly unresolved if no authoritative explanation is available. That is acceptable only with the unresolved status visible to users.

Domains D and E (geographic semantics and facility identity) and the rest of Phase 0 are outside this section.

## CMS ER time and supporting facility lists (M7-18 to M7-28)

Planning only. Mike: "Yes, plan it." (relayed by Researcher, then by Product Lead, Jan 1, 2027). Based on the Jan 1, 2027 research report on additional data sources and on free official CMS and CalHHS data checked the same day. File and line references in this section and in M7-18 to M7-28 are to `main` at `323c0c9`. No Firecrawl spending.

### CMS Timely and Effective Care – Hospital

- **Source:** [CMS Timely and Effective Care – Hospital](https://data.cms.gov/provider-data/dataset/yv7e-xc69), with a free [CSV](https://data.cms.gov/provider-data/sites/default/files/resources/0437b5494ac61507ad90f2af6b8085a7_1792599910/Timely_and_Effective_Care-Hospital.csv) and [API](https://data.cms.gov/provider-data/api/1/datastore/query/yv7e-xc69/0). The [CMS dataset metadata](https://data.cms.gov/provider-data/api/1/metastore/schemas/dataset/items/yv7e-xc69) lists the release date as Nov 12, 2026 and links the [hospital data dictionary](https://data.cms.gov/provider-data/sites/default/files/data_dictionaries/hospital/HOSPITAL_Data_Dictionary.pdf) (October 2026). Record the source version and checksum at each refresh, as in M7-1, because download URLs change between releases.
- **OP-18b** (data field `OP_18b`): CMS describes it in the data as "Average (median) time patients spent in the emergency department before leaving from the visit, excluding patients transferred to another facility or psychiatric care/mental health patients. A lower number of minutes is better". The atlas label is always "median time in the ER (arrival to departure)", never "wait time". Document the CMS exclusions beside the measure. Do not substitute OP-18a, OP-18c, or OP-18d, which cover other groups of patients.
- **OP-22:** the CMS data dictionary defines it as "Percentage of patients who left the emergency department before being seen". Keep it separate from the atlas's leaving-against-medical-advice measure, which comes from HCAI.
- **Data years:** in the checked release, every Bay Area OP-18b row runs from Jan 1, 2025 to Dec 31, 2025, and every Bay Area OP-22 row runs from Jan 1, 2024 to Dec 31, 2024. Both use a 12-month collection period; the dictionary says OP-18b is refreshed quarterly and OP-22 annually. Read the dates from each row, show each measure's own period, and do not present the two measures as the same year. Availability and comparability of earlier archived periods: **to verify**.

#### Suppression and footnotes

CMS rows have `Score`, `Sample`, and `Footnote`. Footnote codes are defined in the [CMS Footnote Crosswalk](https://data.cms.gov/provider-data/dataset/y9us-9xdf). In the checked Bay Area data:

| Measure | Numeric scores | Unavailable scores |
|---|---|---|
| OP-18b | 42 of 59 facilities, none with a footnote | 17: `Not Available` for both score and sample; 15 with footnote 5 and 2 with footnote 19 |
| OP-22 | 42 of 59 facilities; 41 without a footnote and 1 with footnote 2 | 17: `Not Available` for both score and sample; 15 with footnote 5 and 2 with footnote 19 |

Footnote text from CMS:
- **1:** "The number of cases/patients is too few to report."
- **2:** "Data submitted were based on a sample of cases/patients."
- **4:** "Data suppressed by CMS for one or more quarters."
- **5:** "Results are not available for this reporting period."
- **19:** "Data are shown only for hospitals that participate in the Inpatient Quality Reporting (IQR) and Outpatient Quality Reporting (OQR) programs."

Footnotes 5 and 19 do not by themselves say that CMS suppressed the score. Keep the original CMS code and text, store unavailable scores as null, and count them as not covered. Do not rename every unavailable score "suppressed". A footnote on a numeric score, such as footnote 2, should be kept with the value. Retain any new or multiple footnote codes and review them before publishing. The minimum number of cases CMS requires before reporting OP-18b or OP-22, and other measure-specific suppression rules: **to verify**.

#### Facility-to-county mapping

The research report and the checked CSV both have 59 CMS facilities in the nine Bay Area counties. Assign each CMS facility to a county from its own `State` (`CA`) and `County/Parish` fields, normalizing county names to the atlas's nine counties: Alameda, Contra Costa, Marin, Napa, San Francisco, San Mateo, Santa Clara, Solano, and Sonoma. Keep `Facility ID` as text. Each Bay Area facility appeared once per measure in the checked release, and no California row for either measure had a blank county.

This mapping can start without CDPH or HCAI data. After M7-21, the supporting crosswalk can be used to check CMS counties against the state facility lists. Facilities with a missing or unrecognized county, duplicate facility rows, disagreements between sources, and whether one CMS facility ID represents several hospital sites: **to verify** during implementation. Report any such rows rather than dropping them silently.

CMS describes where hospitals are. The atlas's existing county ER data describe where patients live. Label the CMS measures by hospital location.

#### County rollup and coverage

For each county, measure, and reporting period, take the median of the numeric facility values. Each facility counts once, regardless of its `Sample`. This is not a median across all patients in the county. OP-22 facility values are percentages; applying the same rollup gives the median of those facility percentages.

Apply Mike's decision: "allow comparison and ranking at 95% or higher coverage of both numerator and denominator, with an incomplete label". See [M7-3](../../ROADMAP.md#a-suppression-aware-aggregation) and the [coverage policy](../data-sources.md#coverage-policy-m7-3). Below the threshold, Q-A2 applies: show reported counts with a clear incomplete label, and no estimates. CMS unavailable rows also have unavailable sample sizes, so a patient-weighted coverage ratio cannot be computed from this file. M7-3 measures coverage by cells; a facility-based version would count each CMS facility in the county as an expected cell for that measure and period. Defining the separate numerator and denominator coverage for OP-18b and OP-22 remains **to verify** before publishing. Do not treat an absent facility or an unavailable score as zero.

Counting facilities, the checked release reaches 95% only in Napa County (2 of 2) for both measures. The other eight counties are below 95% for both. Under the existing rule, those eight would not be compared or ranked. Keep the threshold unless Mike decides otherwise.

| County | CMS facilities | Numeric OP-18b | Numeric OP-22 |
|---|---|---|---|
| Alameda | 12 | 8 | 8 |
| Contra Costa | 7 | 5 | 5 |
| Marin | 3 | 2 | 2 |
| Napa | 2 | 2 | 2 |
| San Francisco | 10 | 8 | 8 |
| San Mateo | 6 | 4 | 4 |
| Santa Clara | 8 | 5 | 5 |
| Solano | 5 | 3 | 3 |
| Sonoma | 6 | 5 | 5 |

#### Current claim to reword (M7-20)

None of these files is changed by the planning PR. The research report notes that the claim came from an original inventory that looked only for HCAI tables.

- Site: `src/app/page.tsx:153-156` says "There is no public ER wait-time data. No public table of wait, door-to-provider, or boarding times exists, so this page cannot say whether crowding explains anything, including why people leave."
- Measure notes: `scripts/pipeline/measures.ts:649`, with matching text in `data/source-register.json:236` and generated `public/data/atlas.json:202`.
- Tests: `tests/e2e/atlas.spec.ts:12-16`.
- Rules and docs: `README.md:30`, `AGENTS.md:32`, `docs/project-plan.md:14`, `33`, `109`, `204`, and `237`, `docs/data-inventory.md:70`, `docs/research-brief.md:18`, and `docs/mission-review.md:13`.

Update the required wording in `AGENTS.md` in the same implementation PR that changes the page. Any UI change follows `DESIGN.md` and applies the web-interface-guidelines and make-interfaces-feel-better skills, noted in the PR body.

### CDPH and HCAI facility lists

Use these lists only to support county-level analysis. No facility map, because that would turn the site into a facility finder.

- **Gate (M7-21):** verify CDPH's reuse terms before using any of these lists. The CalHHS metadata for both CDPH datasets and the HCAI facility listing had no license field when checked on Jan 1, 2027. That does not establish that reuse is allowed. The existing [license notes](../data-sources.md#licenses-and-terms-confirmed-dec-3-2026) cover HCAI datasets already in use and warn about CDPH datasets with commercial-use restrictions. CDPH reuse terms remain **to verify**.
- **Joins (M7-22):** the research report identifies CMS CCN and HCAI ID as join keys. CDPH's description links to the [Licensed Facility Cross-Walk](https://data.chhs.ca.gov/dataset/licensed-facility-crosswalk) for connecting CDPH facility IDs to HCAI IDs, and says CDPH facility services link to facility locations by `FACID`. HCAI's description points to the same crosswalk for OSHPD IDs. Confirm whether CMS `Facility ID` matches the CDPH CCN, and confirm the fields and cardinality of the path from CMS CCN to HCAI/OSHPD ID: **to verify**. Drop CDPH administrator contact fields.
- **County measures (M7-23):** the research report counted 65 open Bay Area facilities with basic, standby, or comprehensive emergency services in the HCAI listing downloaded in December 2026 (61 basic, 2 standby, and 2 comprehensive). The CMS count of 59 is a different source and should not be assumed to be the same set. Define which facilities count as open ERs and publish plain county counts (open ERs and trauma centers by level), labeled by hospital location and snapshot date. Trauma center coding: **to verify**.
- **Rule 6 decision (resolved):** Mike decided (Jan 1, 2027, relayed by Product Lead): "Keep AGENTS.md rule 6: show plain ER and trauma-center counts, no per-100k rates". The per-100k residents option is removed; hospital-based facility figures stay plain counts labeled by hospital location and are never divided by county population.
- **Snapshots:** CDPH lists currently operational facilities. Monthly snapshots could help detect later closures, but only after M7-21 confirms that retaining them is allowed. HCAI also offers older snapshots, including June 30 and December 31. A current facility list may not match the CMS reporting period, so show the date of each source.

### Backlog and skipped sources

M7-24 (EMS offload and diversion) and M7-25 (urgent care alternatives) are backlogged. M7-26 (closure news), M7-27 (hospital price transparency files), and M7-28 (UCSF live-wait pilot) are skipped. Reasons are in [ROADMAP.md](../../ROADMAP.md#additional-sources-cms-er-time-and-supporting-facility-lists).
