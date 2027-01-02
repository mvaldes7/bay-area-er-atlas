# Roadmap

Every feature, bug fix and audit finding goes here with its status, in the same PR or before work starts, and is marked done when it ships. Architect flags PRs that skip it. Source plan: `docs/project-plan.md` (section 7).

Statuses: **Planned**, **In progress**, **In review**, **Drafted**, **Done**, **Blocked**, **Dropped**.

## M0 Setup

| ID | Task | Output | Status |
|---|---|---|---|
| M0-1 | Mike approves creating repo `mvaldes7/bay-area-er-atlas` | Approval | Done (Nov 27, 2026; private repo) |
| M0-2 | Create repo; README, `.gitignore` (large raw CSVs excluded); LICENSE | Repo | Done (PR 9): MIT license on the code (Copyright (c) 2026 Michael A. Valdés). Data stays under each source's own terms. |
| M0-3 | ROADMAP.md with every feature and its status; claims ledger doc | ROADMAP.md, `docs/` | In progress (PR 1 merged: ROADMAP.md, plan copied to `docs/project-plan.md`; standalone claims ledger planned) |
| M0-4 | Copy `sql/` and DATA_INVENTORY into repo; data-sources doc (sources, DOF derivation, licenses, date accessed) | `sql/`, `docs/` | Done (PR 1, merged 62ed57b) |
| M0-5 | AGENTS.md team working rules, plus CLAUDE.md and `.cursor/rules` pointers | AGENTS.md | Done (PR 1, merged 62ed57b) |
| M0-6 | Add the "After a work item ships: roadmap and deploy log" checklist to `AGENTS.md` and a pointer in `CLAUDE.md`, so agents keep statuses here current and log each production deploy in `docs/deploy.md` and the M3-2 deploy log. Mike: "yes" (to adding the same rules to the other app repos; relayed by Product Lead). | `AGENTS.md`, `CLAUDE.md` | Done (PR 12, merged 58750d5) |
| M0-7 | Add `DESIGN.md` documenting the visual system and move the design rules there from `AGENTS.md` | `DESIGN.md`, `AGENTS.md`, `CLAUDE.md` | Done (PR #20); rewritten in this PR as the Steep target design system (Jan 1, 2027) |

## M1 Data

| ID | Task | Output | Status |
|---|---|---|---|
| M1-1 | Load CSVs into SQL Server (SSMS) | `HcaiBayArea` database | Planned (Mike, on his machine) |
| M1-2 | Add tables and loads for the facility pivot (age, payer, disposition) and the ED volume and capacity file | New SQL | Planned |
| M1-3 | Reproduce research and computed numbers; add check script | Pass/fail checks | In progress (PR 1 merged: unit tests check the brief's ER, payer, AMA and PQI figures; SQL-side checks planned) |
| M1-4 | New queries: PQI trend, PQI composites and conditions, age profile, hospital context | `sql/04_...` | In progress (PR 1 merged: `sql/04_atlas_measures.sql` covers per-county trends for the atlas measures; composites, age and hospital context planned) |
| M1-5 | Researcher adds same-hospital admission counts by hospital location | Admission share data | Planned |
| M1-6 | Export to static JSON (nulls plus annotation codes for hidden cells) | `scripts/pipeline`, `public/data/*.json` | In progress (PR 1 merged). Changed from the plan: a TypeScript pipeline reads the CSVs directly, so it runs on the box and in CI with no SQL Server; the SQL stays as the SSMS check |
| M1-7 | JSON shape checks (label, denominator, vintage, preliminary flag on every rate) | Tests | In progress (PR 1 merged: unit tests; a formal JSON schema file is planned) |
| M1-8 | Pipeline reproducibility check in CI (`pnpm data:check`) | CI step | Done (PR 1, merged 62ed57b) |

## M2 MVP site

| ID | Task | Output | Status |
|---|---|---|---|
| M2-1 | Scaffold static site (Next.js, TypeScript, static export) | App skeleton | Done (PR 1, merged 62ed57b) |
| M2-2 | Chapter 1: V1, V2, county picker | Section | In progress (PR 1 merged: Solano vs SF hook, county picker and per-county trend; full V1 Bay Area vs California chart planned) |
| M2-3 | Chapter 2: V3, V4, V5 | Section | Planned (PR 1 has Medi-Cal share on the map only) |
| M2-4 | Chapter 3: V6, V7, V8 | Section | Planned (PR 1 has PQI #90 on the map and trend) |
| M2-5 | Chapter 4: V9, V10 and limits panel | Section | In progress (PR 1 merged: AMA on the map and the limits panel; V10 planned) |
| M2-6 | Chapter 5 takeaways; methods and data page; downloads | Pages | Planned (PR 1 links the JSON downloads) |
| M2-7 | Accessibility pass (web-interface-guidelines, make-interfaces-feel-better) | Checklist done | In progress (PR 1 merged; PR 2 added axe checks and 360px legibility) |
| M2-8 | Playwright tests; GitHub Actions CI | Green CI | Done (PR 1, merged 62ed57b) |
| M2-9 | Interactive county map: click or keyboard to drill into a county; year and measure filters in URL params; table alternative | Map | Done (PR 1, merged 62ed57b; pulled forward from M4-1 / V14) |

## M3 Launch

| ID | Task | Output | Status |
|---|---|---|---|
| M3-1 | Mike approves creating the Cloudflare Pages project | Approval | Done (Nov 27, 2026; "setup the hosting") |
| M3-2 | Host the static export on free Cloudflare Pages | Live `*.pages.dev` URL | Done (Nov 27, 2026): direct-upload project `bay-area-er-atlas` (no Git connection); production branch `main`; https://bay-area-er-atlas.pages.dev; first production deployment `2f4fe927-271b-488f-ac1c-01ebf74408e9` of `21740ac` (PR 2). Redeployed Dec 3, 2026, 2:20 PM PT (Mike's OK): production deployment `bf250019-7534-4174-a872-af8eb98ca36f` of `d57b91a` (main through PR 9). Redeployed Dec 3, 2026, 2:46 PM PT (Mike's OK: "Merge ER Atlas PR #10 and deploy it"): production deployment `0eb35717-ac6e-4169-ab00-2065d68b3b02` of `7581328` (main through PR 10), direct upload through the Cloudflare Pages API; `bf250019` is the rollback target. Redeployed Dec 19, 2026, 11:26 PM PT (Mike's OK; verbatim quote not recorded in the repo): production deployment `3cdc8090-c946-4910-89fe-e53737473430` of `cac9a130` (main through PR 13, which shipped M2-15, A-26, A-35, A-38 and M2-19); `0eb35717` is the rollback target.<br>Redeployed Dec 30, 2026, 4:04 PM PT (Mike's OK, relayed by Product Lead: "Approve building and deploying bay-area-er-atlas main at commit 63a0432ab1d576da5405406a8276adb00566084c to production (bay-area-er-atlas.pages.dev)"): production deployment `4e34725a-a02f-4b8f-85d0-d320e8f908b1` of `63a0432ab1d576da5405406a8276adb00566084c` (PRs #14, #16, #17 and #18; shipped M7-1, M7-2 and M7-3), direct upload with wrangler 4; `3cdc8090-c946-4910-89fe-e53737473430` of `cac9a13` is the rollback target. Deployment details per Product Lead.<br>Redeployed Jan 1, 2027, 8:11 PM PT (as reported by Product Lead; verified on `main` and Cloudflare Pages API): production deployment `51881289-6ab4-456c-8c45-e2683bc19ebb` of `ee84259` (PR #25; M7-6). Redeployed Jan 1, 2027, 8:20 PM PT (as reported by Product Lead; verified on `main` and Cloudflare Pages API): production deployment `c2db8b11-94fb-4f63-b25e-5e4b339681d3` of `d470111` (PR #27). Redeployed Jan 1, 2027, 8:33 PM PT (as reported by Product Lead; verified on `main` and Cloudflare Pages API): production deployment `aceeef86-1f7e-419a-b97f-23bd5bee415f` of `d25c90a` (PR #28; M7-9, M7-10, M7-11); `c2db8b11` of `d470111` is the rollback target.<br>See `docs/deploy.md`. Automatic PR previews were not set up (connecting Git needs a GitHub app install and a separate OK). |
| M3-3 | Write-up and post drafts (Mike posts) | Drafts | Planned |
| M3-4 | Confirm dataset licenses now that the site is public | Updated `docs/data-sources.md` | Done (PR 10): Researcher confirmed HCAI (CalHHS Terms of Use; attribution, citation and modification rules) and DOF E-2 (public domain by the site's conditions of use). Footer and `docs/data-sources.md` updated. Repo license for the code is MIT (M0-2). |

## M4 v1.1

| ID | Task | Output | Status |
|---|---|---|---|
| M4-1 | V11-V13: composites, condition heat map, hospital context | Features | Planned |
| M4-2 | V14 county map with ER / PQI toggle | Feature | Done (shipped in PR 1 as M2-9) |

## M5 v1.2

| ID | Task | Output | Status |
|---|---|---|---|
| M5-1 | Collect HRSA, health center, CDC PLACES data (after Mike's OK on sources) | Data files | Planned |
| M5-2 | V15 and the "where to go instead" guide, with clinical review | Features | Planned |

## M6 Later

| ID | Task | Output | Status |
|---|---|---|---|
| M6-1 | Inpatient context, financials | Features | Planned |
| M6-2 | Yearly refresh runbook and reminder for the 2026 data | Runbook | Planned |

## M7 Data quality foundation (expansion domains A–C)

Planning only. Mike: "Take this project plan and plan out in the roadmap domains A - C. Properly account for the gaps, avoids, redesigns, missing data, and infrastructural changes that may be needed." (relayed by Product Lead). This covers section 4.4 of his expansion plan and the related Phase 0 work. Domains D and E are not included.

Evidence, the comparison between the plan and the current code, and UI details are in [docs/plans/domains-a-c.md](docs/plans/domains-a-c.md). This roadmap remains the source of truth for status. Sizes are relative estimates: **S** = a small, localized change or investigation; **M** = changes across several related files, or pipeline plus tests; **L** = a change spanning several measures and both county and regional calculations.

Suggested order: M7-1 → M7-2; then A (M7-3 to M7-7). The source investigations M7-8 and M7-12 can start after M7-1, in parallel with A. B (M7-9 to M7-11) and C (M7-13 to M7-15) follow the shared contract. Finish with the Data Inspector (M7-16) and the release review (M7-17). When an implementation PR completes an item, mark it Done in that PR.

### Shared foundation

| ID | Size | Task | Output | Depends on | Status |
|---|---|---|---|---|---|
| M7-1 | M | Create a machine-readable source register for the ED sex, payer, and disposition files. Record publisher, original URLs, access and update dates, grain, definitions, suppression rules, revision status, retained checksums, and lifecycle state (Discovered through Published, or Deprecated / superseded). Start with these three files and define the format so the rest of the inventory can follow. Rechecking a revised 2025 release must keep the previous version. | Source register, `docs/data-sources.md` | None | Done (PR #17; deployed Dec 30, 2026, production deployment 4e34725a, per Product Lead): `data/source-register.json` covers the ED sex, payer, and disposition files. Lifecycle is Published. Source version is the file SHA-256. `versions` holds current and previous file versions; no revised release has replaced these files. REV-077: unique ids and local paths, required ids, and validated provenance fields. |
| M7-2 | M | Define and document the shared quality contract: a new completeness field on each cell (separate from existing partial-year `coverage`), quality flags, comparison and ranking eligibility, and measure-registry fields for formula, numerator, denominator, geography, source version, and comparability. Decide whether `schemaVersion` changes, and run critical validation before the pipeline writes public output. Extends M1-6 and M1-7. | `scripts/pipeline/types.ts`, JSON schema, `docs/sql-to-json.md` | M7-1 | Done (PR #17; deployed Dec 30, 2026, production deployment 4e34725a, per Product Lead): optional `completeness` and quality flags; every cell has `undetermined` comparison and ranking eligibility (REV-077); measure registry on each measure; eligibility is `undetermined` until Q-A1 and Q-A2. `schemaVersion` stays `1`. The pipeline now requires cell `comparisonEligibility` and `rankingEligibility` on every cell, with the value `"undetermined"`. Readers can treat both fields as additive, because existing fields keep their meaning. Critical validation runs before `atlas.json` is written. |

### A. Suppression-aware aggregation

| ID | Size | Task | Output | Depends on | Status |
|---|---|---|---|---|---|
| M7-3 | S | Define expected cells for each dataset, year, and county, distinguishing reported, suppressed, unannotated blank, and absent rows. Define how absent pre-2024 payer categories are interpreted. Record Mike's decision on minimum coverage for partial and withheld values (Q-A1, Q-A2). | Coverage policy in `docs/data-sources.md` | M7-1 | Done (PR #18; deployed Dec 30, 2026, production deployment 4e34725a, per Product Lead): expected cells, cell classes, and absent-cell counts are documented in `docs/data-sources.md` and checked by `pnpm data:check` (and printed by `pnpm data:coverage`). Mike decided Q-A1 and Q-A2 (relayed by Product Lead, Dec 30, 2026): comparison and ranking at 95% or higher coverage of both numerator and denominator, with an incomplete label; below that, show the reported counts with a clear incomplete label and no estimates. The threshold is `0.95`. Applying it is M7-4 and M7-6. Mike's decision on absent rows, relayed by Product Lead on Dec 30, 2026: "Count an absent category row as a covered zero only when that county-year's reported categories sum exactly to its total; otherwise count it as not covered, and document the evidence" |
| M7-4 | L | Update `categoryShare()` and `aggregateShare()` to publish separate numerator and denominator coverage, completeness status, and eligibility. Keep all-suppressed results marked as suppressed; return null when no numerator cell is reported or the denominator is zero; never treat a blank numerator as zero. Exclude suppressed cells as today, without imputation. | `scripts/pipeline/measures.ts`, `public/data/atlas.json` | M7-2, M7-3 | Done (PR #19): category shares publish separate coverage, completeness, and 95% eligibility; the generated atlas is rebuilt and invariant tests cover suppression and missing numerators. |
| M7-5 | M | Audit all existing regional totals and shares, including visit totals and PQI. Add coverage metadata to `buildEdRate()`, including missing county populations, and keep Bay Area PQI unpublished. Add regional comparison queries to the SQL checks. Report every published value or label that changes. | Audit notes, `sql/04_atlas_measures.sql` | M7-4 | Done (PR #21, merged 323c0c94370d82af27fb87887d616fedb2bb38c2): no numeric values or measure labels changed; California `ed_rate` is marked partial and ineligible in 2024-2025 at 164/174 numerator cells. Bay Area PQI remains unpublished. |
| M7-6 | M | Show visible completeness labels on the map, county table, county detail, regional comparisons, and trend charts. Hide precise values, ranks, and differences from the Bay Area when coverage is inadequate. Replace the note that an incomplete figure "may be slightly off". Include desktop and mobile accessibility tests. | `src/components/`, e2e tests | M7-4 | Done (this PR): added completeness pills and coverage counts on the map, table, detail, regional comparisons, and trend chart; withheld rates, ranks, and Bay Area diffs below 95% coverage while showing reported counts; replaced "may be slightly off"; aligned map hatch and sentence-case labels with `DESIGN.md`; added desktop/mobile axe and e2e tests. |
| M7-7 | M | Add unit tests for all suppressed, partially suppressed numerator, partially suppressed denominator, unannotated blank, zero denominator, missing year, missing county, and mixed completeness. Add CI invariants requiring coverage metadata on every aggregate and blocking incomplete values marked as complete. | `tests/unit/`, `scripts/pipeline/check.ts` | M7-4; must ship with or before M7-6 | Done (this PR): added unit tests in `tests/unit/measures.test.ts` and `tests/unit/foundation.test.ts`, and added `checkCoverageInvariants()` to `scripts/pipeline/check.ts`. |

Avoid filling in suppressed values, treating missing cells as zero, revealing hidden values through differences or bounds, and showing precise regional shares when coverage is inadequate. Hidden counts could come only from HCAI restricted data; HCAI documentation for the ED county dataset would clarify suppression rules.

### B. 2025 payer denominator discrepancy

| ID | Size | Task | Output | Depends on | Status |
|---|---|---|---|---|---|
| M7-8 | M | Investigate the cause of the payer and sex file differences (A-2): 244 encounters for the Bay Area in 2025, plus 457 for the Bay Area in 2024 and the statewide and 2009 differences. Compare HCAI definitions and extraction logic, and use the disposition file as a cross-check. Record a sourced resolution or an explicit unresolved status. Correct the older risk-table entry that places the 244 difference under suppressed small cells. | Reconciliation record in `docs/data-sources.md`, `docs/project-plan.md` | M7-1 | Done (this PR): cross-checked Sex, Expected Payer, and Disposition CSVs across 2008–2025 and checked CHHS portal metadata; recorded explicit unresolved status in `docs/data-sources.md` and corrected the `docs/project-plan.md` risk table. |
| M7-9 | M | Replace the single generated payer-gap sentence with structured reconciliation for every year, county, Bay Area, and California resident total. Store both source totals, the signed difference, suppression counts, source versions, and resolution status. Keep visit totals and payer denominators independent. | Pipeline output, `public/data/atlas.json`, SQL reconciliation query | M7-2; can use M7-4 coverage | Done (this PR): added `payerReconciliation` to `atlas.json` via `buildPayerReconciliation()` and added SQL query A6 in `sql/04_atlas_measures.sql`. |
| M7-10 | S | Relabel payer measures so the denominator is the sum of reported payer encounters, rather than all ER visits. Show both totals, the difference, and its resolved or unresolved status beside affected values. Keep the 2025 preliminary label. | `scripts/pipeline/measures.ts`, `src/components/AtlasExplorer.tsx` | M7-9 | Done (this PR): relabeled `medi_cal_share` and displayed both totals, signed difference, and unresolved status in county detail, regional comparisons, and table footer while preserving the 2025 preliminary badge. |
| M7-11 | S | Add regression tests for documented differences and matching years, and synthetic tests for reversed, missing, and zero differences. CI fails on any new or changed difference that is not documented; documented unresolved differences may publish only with a warning. | `tests/unit/`, `scripts/pipeline/check.ts` | M7-9 | Done (this PR): added `checkPayerReconciliation()` to `scripts/pipeline/check.ts` and regression/synthetic unit tests in `tests/unit/foundation.test.ts`. |

Verified from the committed files: in 2025 the Bay Area sex file has 2,376,934 encounters and the payer file has 2,376,690, a difference of 244. The cause is unknown. Never force payer totals to equal the sex-file total, rescale categories, or add a residual category. HCAI's Sex and Expected Payer documentation, HCAI itself, or a final 2025 release could explain the difference.

### C. Payer category changes

| ID | Size | Task | Output | Depends on | Status |
|---|---|---|---|---|---|
| M7-12 | S | Find HCAI's official mapping between the 21 payer labels used across 2008–2023 and the six labels used in 2024–2025. Confirm whether the Medi-Cal definition is unchanged and where encounters previously labeled "Invalid/Blank" went. Record any mapping without an official source as unreviewed. | Source findings in `docs/data-sources.md` | M7-1 | Planned |
| M7-13 | M | Add a committed, versioned payer crosswalk with `sourceCategory`, `canonicalCategory`, `validFrom`, `validTo`, `sourceVersion`, `mappingRationale`, and `reviewStatus`. Keep original labels, publish the crosswalk version in `atlas.json`, and retain earlier versions. Use it for `medi_cal_share` without changing reported values unexpectedly. | `data/crosswalks/`, pipeline | M7-2, M7-12 | Planned |
| M7-14 | M | Show a visible methodology note on payer views in the map, table, county detail, trend chart, and limits panel. Apply Mike's decision for Medi-Cal (Q-C1): a continuous line with an annotation, or a break between 2023 and 2024. Break any other payer series that lacks a reviewed crosswalk, and add a metadata type for annotations that do not break the line. | `src/components/`, `src/app/page.tsx`, e2e tests | M7-13 | Planned |
| M7-15 | S | Add CI checks that every payer category and year maps to exactly one crosswalk entry, date ranges do not overlap, unknown categories fail, and only reviewed mappings are published. Align `dbo.fn_payer_group`, which currently sends unknown labels to 'Other', and separate ED mapping from inpatient mapping where needed. | Tests, `scripts/pipeline/check.ts`, `sql/` | M7-13 | Planned |

Avoid drawing continuous trends across the 2023–2024 change without a reviewed mapping, and avoid silently grouping unknown categories as "Other". HCAI's Expected Payer documentation or data dictionary is needed for the official crosswalk; none is committed to this repo.

### Shared presentation and completion

| ID | Size | Task | Output | Depends on | Status |
|---|---|---|---|---|---|
| M7-16 | M | Add a keyboard- and touch-accessible Data Inspector for the payer and AMA measures, then extend the same component to visit rates and PQI. Show source and link, dates, service period, geography, formula, numerator and denominator, suppressed and missing cells, coverage, preliminary status, definition changes, reconciliation status, and limitations. | Shared inspector component, e2e tests | M7-2, M7-4, M7-9, M7-13 | Planned |
| M7-17 | S | Review the ED sex, payer, and disposition datasets against the expansion plan's dataset definition of done, and confirm no published aggregate hides incomplete coverage. Run full checks and the UI skills review. Deployment remains a separate step requiring Mike's approval. | Review recorded here; update A-2 status | M7-5, M7-6, M7-7, M7-8, M7-10, M7-11, M7-14, M7-15, M7-16 | Planned |

### Additional sources: CMS ER time and supporting facility lists

Planning only. Mike: "Yes, plan it." (relayed by Researcher, then by Product Lead, Jan 1, 2027). This approves planning these items, not implementation or deployment. Evidence is in [the CMS and facility-list section of the plan](docs/plans/domains-a-c.md#cms-er-time-and-supporting-facility-lists-m7-18-to-m7-28). Use free public downloads and APIs. No Firecrawl spending.

| ID | Size | Task | Output | Depends on | Status |
|---|---|---|---|---|---|
| M7-18 | S | CMS Timely and Effective Care – Hospital: document the source and definitions for [CMS dataset yv7e-xc69](https://data.cms.gov/provider-data/dataset/yv7e-xc69). Use OP-18b (median time in the ER from arrival to departure) and OP-22 (share of patients who left before being seen). Record in `data/source-register.json` and `docs/data-sources.md`: (1) data years from each measure's start and end dates (in the release checked Jan 1, 2027: OP-18b covers Jan 1–Dec 31, 2025; OP-22 covers Jan 1–Dec 31, 2024); (2) CMS suppression and footnote handling, keeping original footnote codes and never turning unavailable scores into zero (measure-specific CMS suppression thresholds: **to verify**); (3) facility-to-county mapping using CMS `State` and `County/Parish`, which describe hospital location. Recheck all three on each refresh. | CMS entries in `data/source-register.json`, `docs/data-sources.md` | M7-1, M7-3 | Planned |
| M7-19 | M | Roll both CMS measures up to county level as the median of the facility medians, separately by measure and reporting period, giving each reporting facility equal weight. OP-22 at facility level is a percentage, so its county value is the median of the facility percentages; label it as such, not as a pooled share of patients. Exclude unavailable scores and never impute them. Document how an even number of facilities and duplicate facilities are handled before publishing. Always label OP-18b **"median time in the ER (arrival to departure)"**, never "wait time". Label both measures by hospital location, distinct from the atlas's patient-residence measures. Apply Mike's coverage rule: "allow comparison and ranking at 95% or higher coverage of both numerator and denominator, with an incomplete label", under the [M7-3 coverage policy](#a-suppression-aware-aggregation) ([details](docs/data-sources.md#coverage-policy-m7-3)). Define which cells make up the numerator and denominator coverage for each CMS measure before publishing (**to verify**). Add tests for unavailable scores, footnotes, different reporting periods, and coverage thresholds. | Pipeline, public data, tests | M7-18 | Planned |
| M7-20 | S | Reword the site's claim that no public ER wait-time data exists, in `src/app/page.tsx:153-156`. Explain that CMS publishes hospital-level median time in the ER (arrival to departure) and the share of patients who left before being seen, and that this is different from the time until a patient is seen by a provider. Update the matching text in `README.md:30`, `AGENTS.md:32`, `scripts/pipeline/measures.ts:649`, `data/source-register.json:236`, the generated `public/data/atlas.json:202`, and related documentation listed in the plan. Update the test in `tests/e2e/atlas.spec.ts:12-16`. Keep the existing note that the atlas cannot say why people leave. Not changed by this planning PR. | Site copy, docs, e2e test | M7-18 | Planned |
| M7-21 | S | **Gate before using any CDPH or HCAI facility-list data:** verify CDPH's reuse terms for [CDPH licensed facility locations](https://data.chhs.ca.gov/dataset/healthcare-facility-locations) and [CDPH facility services](https://data.chhs.ca.gov/dataset/healthcare-facility-services), including commercial use, public republication, attribution, and retention of snapshots. Check the terms for HCAI's facility listing and for the crosswalk dataset as well. CDPH reuse terms: **to verify**. Some CDPH datasets restrict commercial use. Record the terms, links, and date checked; if reuse is not clearly allowed, do not use the data and bring the question to Mike. | Recorded terms in `docs/data-sources.md` | None | Planned |
| M7-22 | M | Build supporting join keys from CMS CCN to HCAI/OSHPD ID, using [CDPH facility locations](https://data.chhs.ca.gov/dataset/healthcare-facility-locations), [CDPH facility services](https://data.chhs.ca.gov/dataset/healthcare-facility-services), [HCAI facility listing](https://data.chhs.ca.gov/dataset/licensed-healthcare-facility-listing), and the [Licensed Facility Cross-Walk](https://data.chhs.ca.gov/dataset/licensed-facility-crosswalk) that both agencies reference. Verify the exact fields, identifier formats, and match rates (**to verify**), keep identifiers as text, and record unmatched, duplicate, and one-to-many matches. Drop administrator contact fields from the CDPH file. Use these lists only as support. | Facility crosswalk and match report | M7-21 | Blocked (until M7-21 confirms reuse terms) |
| M7-23 | M | Define county-level supporting measures from the facility lists: plain counts of open ERs and trauma centers by level, labeled by hospital location (no per-100k population rates). Record the snapshot date and define open status, emergency service levels, and which source supplies trauma levels. Trauma level codes and definitions: **to verify**. Use these lists only as support and publish county summaries only. Do not add a facility map or facility directory, because that would turn the site into a facility finder. Apply the [M7-3 coverage policy](docs/data-sources.md#coverage-policy-m7-3). Mike's decision (Jan 1, 2027, relayed by Product Lead): "Keep AGENTS.md rule 6: show plain ER and trauma-center counts, no per-100k rates". | County facility summaries | M7-21, M7-22 | Blocked (until M7-21 confirms reuse terms) |
| M7-24 | S | Backlog: EMS offload and diversion ([DataSF ambulance patient offload times](https://data.sfgov.org/Health-and-Social-Services/Ambulance-Patient-Offload-Times/6x9q-izga) and [Santa Clara County EMS system reports](https://ems.santaclaracounty.gov/documents/santa-clara-county-ems-system-reports)). County coverage does not match: data were found only for San Francisco and Santa Clara County, in different formats, and no consistent regional diversion dataset was verified. Revisit only if comparable data become available across the Bay Area. | None for now | None | Planned (backlog) |
| M7-25 | S | Backlog: urgent care alternatives, such as clinic locations, hours, ages served, and services. HRSA health center data are already on the roadmap in M5-1, and the "where to go instead" guide is M5-2. Scraping commercial urgent care would need different parsing for each provider, one provider's list is not a complete inventory, and the research estimated about 100–200 Firecrawl credits. Revisit after M5-1. | None for now | M5-1 | Planned (backlog) |
| M7-26 | S | Skipped: closure news. There is no single feed, paywalls are possible, and rumors need review; facility-list snapshots can flag possible closures instead. | None | None | Dropped (skipped) |
| M7-27 | S | Skipped: hospital price transparency files. The files are large and need local filtering, and an ER billing code is not the total cost of a visit. | None | None | Dropped (skipped) |
| M7-28 | S | Skipped: UCSF live-wait pilot. Live estimates update every 15 minutes and are useful only as a forward-looking sample, not as history; collecting them would also use recurring Firecrawl credits. | None | None | Dropped (skipped) |

### Decisions needed from Mike

| ID | Question | Blocks | Decision |
|---|---|---|---|
| Q-A1 | What minimum coverage makes a rate or share eligible for comparison or ranking? Should numerator and denominator have separate thresholds, and should any partial value be allowed with a label? (From expansion plan section 15.) | M7-3, M7-4, M7-6 | Answered (Mike, relayed by Product Lead, Dec 30, 2026): "Q-A1: allow comparison and ranking at 95% or higher coverage of both numerator and denominator, with an incomplete label" |
| Q-A2 | When coverage is inadequate, should the site show only "Not enough data", or also show the reported counts with a clear label? Should bounded estimates be ruled out entirely? | M7-3, M7-6 | Answered (Mike, relayed by Product Lead, Dec 30, 2026): "Q-A2: show the reported counts with a clear incomplete label; no estimates" |
| Q-B1 | What is the authoritative explanation for the 244-encounter 2025 difference? (From expansion plan section 15.) If HCAI documentation does not explain it, can the site continue publishing with an explicit unresolved status? | M7-8, M7-17 | Open |
| Q-B2 | Does Mike want to contact HCAI about the differences and the payer crosswalk? | M7-8, M7-12 | Open |
| Q-B3 | Keep the current payer denominator (sum of reported payer encounters), or also publish a separately labeled share using the sex-file total? | M7-10 | Open |
| Q-C1 | Should the Medi-Cal trend stay continuous across 2023–2024 with a methodology note, or break there until HCAI confirms the definition is unchanged? | M7-14 | Open |
| Q-C2 | Should the canonical payer groups be HCAI's six 2024–2025 categories or the five groups in the existing SQL function, and how should pre-2024 "Invalid/Blank" payers be represented? | M7-13, M7-15 | Open |
| Q-S1 | What level of human review is required before publishing crosswalks and public-facing explanations? (From expansion plan section 15.) | M7-13, M7-17 | Open |
| Q-S2 | Should the first source register and Data Inspector cover only the ED measures in A–C, or all published measures, as planned in M7-16? | M7-1, M7-16 | Open |

## Mission and narrative review

| ID | Task | Output | Status |
|---|---|---|---|
| M2-10 | Reframe the public mission around comparing ER utilization signals and identifying questions, rather than claiming causal explanations | Updated homepage framing and mission wording | Done (PR 4) |
| M2-11 | Complete a coherent MVP sequence: Bay Area/California trend, payer mix, preventable-hospitalization context, methods, and evidence-led takeaways | MVP explainer | Planned |
| M2-12 | Keep resident-based and hospital-location measures explicitly separate in the narrative | Wording and chapter structure | Planned |
| M2-13 | Redesign the public UI with a clearer editorial visual system while preserving chart, map, table, and mobile accessibility | Redesigned responsive interface | Done (PR 4) |
| M5-3 | Clinically review and source "where to go instead" guidance before publishing it | Clinical-reviewed clinic guide | Blocked (requires sources and review) |

## County comparison lead and clinical evidence

Mike chose the county comparison as the lead story (Dec 3, 2026) and leans toward a public audience that still gets actionable next steps. Sources: review of the deep research report against this repo, and a literature review (PubMed, Consensus). Evidence write-up: `docs/clinical-evidence.md` (M2-19).

| ID | Task | Output | Status |
|---|---|---|---|
| M2-14 | Lead with the county comparison (Solano vs San Francisco). Move the ER vs PQI contrast to a later chapter | Chapter order | Done (decision, Dec 3, 2026) |
| M2-15 | "How to use this" panel with two paths: residents, and people who work in a county | Homepage section | Done (PR 13, merged cac9a13; deployed Dec 19, 2026, production deployment 3cdc8090): homepage panel between the intro and the county comparison, with a "For residents" path and a "For people who work in a county" path. Mike: "do M2-15 and A-26 and 38" (relayed by Product Lead, Dec 19, 2026). |
| M2-16 | County brief: printable one-page view and CSV per county, with measures, trend, caveats and data vintage | Page and download | Planned |
| M2-17 | Two or three questions to bring to a supervisor, health plan or community meeting, per county, worded as questions and not conclusions | Copy in county detail | Planned (wording review before publishing, same standard as M5-3) |
| M2-18 | Freshness strip: data years, HCAI last-updated date, date accessed, preliminary flag | Component; source metadata in `atlas.json` | Planned |
| M2-19 | Evidence section on the methods page (M2-6) and `docs/clinical-evidence.md` citing the reviewed literature; label the Feinglass and Reyes Cook County study as a preprint | Doc and page section | Done (PR 13, merged cac9a13; deployed Dec 19, 2026, production deployment 3cdc8090): `docs/clinical-evidence.md` is now a literature summary based on published abstracts and papers, not reviewed by a clinician or epidemiologist (clinician review waived by Mike); a "What the research says" section is on the homepage after the limits panel, citing the verified papers and labeling Feinglass and Reyes as a preprint. M2-6 stays Planned for the full standalone methods page and Chapter 5 takeaways. Mike: "1. go ahead and check that. 2. I'm not going to be doing any review nor will I be getting a clinician to check it. 3. Include that in the new PR" (relayed by Product Lead, Dec 19, 2026). |
| M2-20 | Wording rule: say "potentially avoidable" or "potentially preventable", never "avoidable"; show no number for avoidable ER visits; describe PQI as a signal, not an access measure; treat Medi-Cal share as context, not explanation | Copy rule in docs | Planned |
| M2-21 | If an ER vs PQI view is built, use ranks or separate scales only. Architect confirms it against data rule 3 first | Decision | Planned (needs Architect) |

| ID | Finding | Source | Status |
|---|---|---|---|
| A-26 | The limits panel does not say rates are crude, not age-adjusted. The ER county files have no age field, so counties with older populations will differ for that reason alone. Add a limits bullet | Literature review | Done (PR 13, merged cac9a13; deployed Dec 19, 2026, production deployment 3cdc8090): limits bullet "ER rates are crude, not age-adjusted." Mike: "do M2-15 and A-26 and 38" (relayed by Product Lead, Dec 19, 2026). |
| A-27 | PQIs are a contested access proxy: area-level rates track poverty and general illness burden as well as primary care supply. Copy must call them a signal | Literature review | Planned (covered by M2-20) |
| A-28 | The literature review did not settle the same-hospital admission effect or the against-medical-advice question. Keep the existing caveats and the M1-5 data request | Literature review | Planned (see M1-5) |

## Audit findings

| ID | Finding | Status |
|---|---|---|
| A-1 | PQI rows marked suppressed (code 1) still print a rate in 18 Bay Area county cells (all PQI #15; none statewide). The atlas treats them as suppressed. Ask HCAI or document as a known quirk. | Done in pipeline (PR 1). The 18 annotated cells are separate from the 18 unannotated blank-count cells handled in A-30 (PR 10). |
| A-2 | Bay Area 2025 payer file totals 244 fewer ER visits than the sex file, with no suppressed Bay Area payer cells. Totals use the sex file. | Documented (PR 1); root cause planned in M7-8 |
| A-3 | No DOF E-2 file for 2008-2009, so ED rates start in 2010. | Documented (PR 1); add the 2000-2010 E-2 file later if wanted |
| A-4 | PQI labels change wording in 2016; the ED sex file has two "unknown" labels. Pipeline matches on codes and counts both. | Done (PR 1) |
| A-6 | REV-064: map legend said colors let years be compared, but bins pool across the ICD and population-vintage breaks. Legend reworded; map shows a trend-break badge for measures with a break. | Done (PR 1) |
| A-7 | REV-064: visit totals use `count ?? 0` from the ED sex file. Pipeline now throws if that file ever has a suppressed or blank cell (unit tested). | Done (PR 1) |
| A-8 | REV-064: DOF population CSV derivation was undocumented. Workbooks committed, `scripts/dof/derive_population.py --check` reproduces the CSV, CI checks it, documented in `docs/data-sources.md`. | Done (PR 1) |
| A-9 | REV-064: CHHS license and date accessed missing. Added to `docs/data-sources.md`; per-dataset license field marked unverified. | Done (PR 1); licenses confirmed and the unverified flags removed in PR 10 (M3-4) |
| A-10 | REV-064 wording: "Bay Area or statewide" suppressed-PQI note split into county and statewide counts; PQI dictionary now hashed in `sources` (role `reference`); "Highest of 2010 to 2025" scoped to 2020-2025 (same population vintage). | Done (PR 1) |
| A-5 | Map hit area for San Francisco is small on phones. The county picker and the table give 44px targets for every county. | Done (PR 1) |

## PR 2: QA and Architect follow-ups

Mike: "Merge ER Atlas PR 1 and fix the QA defects in PR 2". QA evidence: `/workspace/qa-er-atlas-pr1-evidence/` (box).

| ID | Finding | Source | Status |
|---|---|---|---|
| A-11 | Map county labels render at about 6.5-6.9px at 360px wide (SVG scales down) | QA, MEDIUM | Done (PR 2): labels hidden below 480px map width, with a tap/table hint; 16-17 unit labels render 12px+ when shown |
| A-12 | Trend chart ticks, "Break" and "2025 preliminary" render at about 5.8px at 360px | QA, LOW | Done (PR 2): chart viewBox tracks its rendered width, so 12px text stays 12px; crowded x ticks dropped |
| A-13 | Legend note about trend breaks shows for measures with no break (medi_cal_share, ama_rate) | QA, LOW | Done (PR 2): break wording only for measures with a break |
| A-14 | Legend div has aria-label but no role (axe aria-prohibited-attr) | QA, LOW | Done (PR 2): role="group" with a label; axe WCAG A/AA clean in e2e at 360px, Pixel 7 and desktop |
| A-15 | "ER" lower-cased to "er" in the table title and live announcements | QA, LOW | Done (PR 2): inlineLabel keeps ER and Medi-Cal |
| A-16 | Invalid URL params fall back to the earliest year and stay in the URL; should fall back to the default view and clean the URL | QA, LOW | Done (PR 2): invalid measure or year uses the default; URL cleaned with replaceState |
| A-17 | Adjacent legend bins share edge values (for example 237.7) | QA, LOW | Done (PR 2): each bin starts 0.1 above the previous max |
| A-18 | Chart key always shows "S Suppressed", even with no suppressed cells | QA, cosmetic | Done (PR 2) |
| A-19 | Committed `scripts/dof/__pycache__/*.pyc`; add `__pycache__/` to .gitignore | Architect nit | Done (PR 2) |
| A-20 | Verify or mark unverified the "Sep 17, 2026" HCAI update date in docs/data-sources.md | Architect nit | Done (PR 2): verified via the CHHS CKAN API on Nov 27, 2026 |
| A-21 | Show denominatorSuppressedCells in the Bay Area comparison, with a plain note | Architect nit | Done (PR 2): notes for Bay Area and California in the detail view and table footer |
| A-22 | Mission review: the original "why do people end up in the ER" framing overstates what aggregate public data can establish. Reframe as comparing utilization signals and identifying gaps for further investigation. | Mission/narrative review | Done (PR 4) |
| A-23 | CI source fingerprints differed between Windows and Linux checkouts because text-file line endings were hashed as raw bytes. Normalize text inputs before hashing. | CI reproducibility | Done (PR 4) |
| A-24 | PR 5: Impeccable design audit found 15/20 overall; keep the accessible and data-specific core, and identify decorative grid/side-border patterns, browser theme metadata, and hard-coded surfaces for refinement. | Design audit | Done (PR 6) |
| A-25 | Implement the verified design-audit refinements: plain paper background, quieter summary cards, a non-side limits accent, and light browser theme metadata. | Design refinement | Done (PR 6) |

## Architect REV-066 follow-ups

These data notes came from Architect REV-066 (originally logged in unmerged PR #3). Implemented in PR 10 (see below). IDs start at A-29 because A-22 to A-28 are already used.

| ID | Finding | Source | Status |
|---|---|---|---|
| A-29 | State 2015 PQI as Q1–Q3 as fact, with a line on the page | Architect, REV-066 | Done (PR 10): every 2015 PQI cell has `coverage: "Q1-Q3"`; the measure has `partialYears`; a badge and one visible line show on the map, county table, county detail, trend chart and trend table, and in the limits and data notes |
| A-30 | Hide or document the 18 Marin/Napa PQI #15 cells from 2005–2015 that have a blank count | Architect, REV-066 | Done (PR 10): hidden. A blank count with a printed rate becomes `value: null` plus `suppressed: { code: 1, inferred: true }`; the UI says Suppressed with an explanation; `pnpm data:check` runs `scripts/pipeline/check.ts` to enforce it |
| A-31 | Note the risk-adjustment reference changes at the ICD break | Architect, REV-066 | Done (PR 10; wording corrected in REV-067): through 2015, a 2010 reference (age and sex); from 2016 the reference is the AHRQ State Inpatient Database for 2020, 2021 or 2022, depending on the release (2016–2022 / v2023 → 2020; 2023 / v2024 → 2021; 2024 / v2025 → 2022). HCAI cautions against comparing rates across software versions. Shown next to the break note on the map and chart, in the limits section and in the data notes |

## PR 10: data notes, footer and attribution, citation fixes

Mike: "begin the next item in the roadmap" and "go ahead and implement both" (license and data-terms check), relayed by Product Lead. Researcher's report: `/workspace/er-project/notes/LICENSE_AND_CITATION_CHECK.md` (box).

- A-29, A-30, A-31 done (above). M3-4 and A-9 done.
- Site footer now credits HCAI, cites each dataset page with the portal's last-updated date and our access date, quotes the DOF E-2 suggested citation with an access date, and says the data are modified, not official, with the analysis ours and no warranty.
- `docs/data-sources.md`: licenses moved from unverified to the confirmed terms.
- `docs/clinical-evidence.md` citation fixes (stays drafted, M2-19; nothing added to the live site).
- `docs/deploy.md`: production row updated for the Dec 3 deploy of `d57b91a`.

New findings from this PR:

| ID | Finding | Status |
|---|---|---|
| A-32 | The PQI dataset's preferred citation in the portal metadata covers software through v2023 (2016-2022), but the file runs to 2024 (v2025 software). The footer quotes the metadata verbatim. | Done (PR 10, REV-067): the footer still quotes the portal citation, then adds that 2023 data use AHRQ software v2024 and 2024 data use v2025 |
| A-33 | The DOF E-2 page header says "February 2026" while its suggested citation says "December 2025". The footer uses the citation as the page gives it. | Done (documented in `docs/data-sources.md`) |
| A-34 | The 2015 PQI rows end at September (Q1–Q3) and the ICD-10 series starts in 2016, so October to December 2015 appears in neither series. Not stated by HCAI; inferred from the file labels. | Planned: confirm with HCAI before saying so on the page |
| A-35 | "Pines et al. 2013 note ecological bias" is not in the abstract and could not be verified. Flagged in `docs/clinical-evidence.md` (two places and the key-papers table). | Done (PR 13, merged cac9a13; deployed Dec 19, 2026, production deployment 3cdc8090): resolved by dropping the attribution. Product Lead re-checked Pines, Mutter and Zocchi 2013 on Dec 19, 2026 and found no open full text; the ecological-bias sentence stays as a general statistical caution with no citation to Pines 2013. Mike: "1. go ahead and check that. 2. I'm not going to be doing any review nor will I be getting a clinician to check it. 3. Include that in the new PR" (relayed by Product Lead, Dec 19, 2026). |
| A-36 | The data dictionary describes the 2022 reference population for all ICD-10 columns, including 2023 and 2024, but the portal's citation field lists v2023 for 2016-2022 only. A-31 follows the dictionary. | Done (PR 10, REV-067): Architect confirmed the dictionary only describes the latest release. A-31 now follows the HCAI ReadMe PDFs (2020 / 2021 / 2022 references by release), not a single 2022 reference |
| A-37 | The ICD-9-era PQI rows for the other Bay Area counties never have blank counts, so A-30 affects only Marin and Napa PQI #15. The check script fails if that changes. | Done |
| A-38 | Architect REV-068 nit: put the age-sex-poverty adjustment back in the on-page ICD-10 note. The current note names the AHRQ State Inpatient Database year by release but no longer says later rates are also adjusted for age, sex and poverty. | Done (PR 13, merged cac9a13; deployed Dec 19, 2026, production deployment 3cdc8090): the on-page ICD-10 note in the limits section, and the same note next to the trend break on the map and chart and in the data notes, now add "adjusted for age, sex and poverty" after the AHRQ State Inpatient Database year by release. Mike: "do M2-15 and A-26 and 38" (relayed by Product Lead, Dec 19, 2026). |

## PR 10 follow-up (Architect REV-067)

Architect requested changes on PR 10. The A-31 wording that said all ICD-10 rates use a 2022 reference was wrong (the dictionary only describes the latest release). Corrected as above. A-32 and A-36 resolved. Wilder 2025, North 2023 and Pines 2013 claims in `docs/clinical-evidence.md` were tightened to match their abstracts (doc stays drafted; M2-19 unchanged).

## PR 11: deploy log and REV-068 nit

Mike: "Merge ER Atlas PR #10 and deploy it". Production is now `0eb35717-ac6e-4169-ab00-2065d68b3b02` of `7581328` (Dec 3, 2026, 2:46 PM PT). `bf250019` of `d57b91a` is the rollback target. `docs/deploy.md` updated.

Architect REV-068 nit logged as A-38 (Planned): restore the age-sex-poverty adjustment mention in the on-page ICD-10 note. Not implemented in this docs-only PR.


## PR 9: MIT license, hosting docs, and roadmap alignment

Mike: "go ahead and implement both" (MIT license) and "in that same PR ... clean up the PRs and roadmap.md file so they align in addition to getting the site getting published with the latest version" (relayed by Product Lead).

- M0-2: MIT `LICENSE` added for the code only; data stays under each source's own terms.
- M3-1 and M3-2 marked done; hosting documented in `docs/deploy.md` (direct-upload Cloudflare Pages; no Git connection). At that time production was still the Nov 27 deploy of `21740ac`; it was redeployed from `d57b91a` on Dec 3 (see M3-2).
- A-25 marked done (shipped in PR 6).
- M2-19 marked drafted (`docs/clinical-evidence.md` from PR 8); waiting on citation verification and clinician review.
- PR #3's REV-066 notes logged as A-29 to A-31.

## Design fixes from DESIGN.md (Dec 30, 2026)

| ID | Task | Output | Status |
|---|---|---|---|
| A-39 | **Define consistent type, spacing and radius scales.** `src/app/globals.css` has no type or spacing tokens; font sizes, margins, padding and gaps are written per selector. Radius tokens `--radius-lg`, `--radius-md` and `--radius-sm` exist, but badges use 999px, legend swatches 3px and the preliminary-point key 50%. Define type and spacing scales and bring the remaining radii into the existing radius scale, keeping circular shapes where intended. See `DESIGN.md`. Mike: "curb watch should remain light only. Add all other feedback as roadmap fixes" (Dec 30, 2026, relayed by Product Lead). | UI | Planned |
| A-40 | **Replace hard-coded colors with color tokens.** Move literal colors in `src/app/globals.css` to tokens: the select hover border `#aaa28e`, button hover background `#f2f6f5`, badge colors (`#cda86a`, `#fff4d6`, `#6f4e10`), trend-break badge colors (`#c79a4b`, `#fff8e7`, `#805a16`), map background `#edf1ed`, selected table row `#f4eadf` and chart gridlines `#ded9cc`. The select arrow uses `#46555c`, slightly different from `--ink-soft` (`#46545c`); reconcile the two. Also cover the suppressed-county hatch in `src/components/CountyMap.tsx` and the matching legend swatch. See `DESIGN.md`. Mike: "curb watch should remain light only. Add all other feedback as roadmap fixes" (Dec 30, 2026, relayed by Product Lead). | UI | Planned |
| A-41 | **Steep target `DESIGN.md` rewrite and homepage hero preview.** Rewrite `DESIGN.md` as a Steep target design (near-white canvas, near-black ink, light gray surfaces, hairline borders, one Blush Peach lead-finding panel, regular-weight `Source Serif 4` headlines + `Inter` body via `next/font/google`, 24px cards, pill buttons, 80px target section spacing) and build the homepage hero preview (slim top nav + two-column hero with floating 2025 map preview artifact), updating `theme-color` to `#ffffff` and fixing the residual `Medi-Cal share of ER visits` label in `src/app/page.tsx`. Mike: "Have Builder rewrite DESIGN.md as a Steep target and build a homepage hero preview PR for me to review" (Jan 1, 2027, relayed by Product Lead). | UI, `DESIGN.md` | Done (this PR): the preliminary-data note and same-hospital admission caveat are shown directly below the lead-finding panel; the existing ghost button is the hero's single link to `#limits`. |
| A-42 | **Apply Steep target layout to the rest of the homepage.** Follow-up after Mike reviews the hero preview: pull the interactive Explorer higher on the page, collapse "How to use this" into a native disclosure, and bring the summary strip, Explorer, Limits, Research, Data notes, and Footer onto the 24px card / 80px section rhythm and pill controls while preserving all data-visualization and accessibility rules. | UI | Planned |
