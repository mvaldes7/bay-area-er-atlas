# Bay Area ER Atlas: Project Plan

Prepared for Mike Valdes, Nov 27, 2026 (PT). Revised after the mission review: an explainer that compares Bay Area emergency-care utilization signals and identifies gaps worth investigating. Based on Researcher's brief and the data in `/workspace/er-project/` (HCAI, California DOF). Status of everything below: Planned.

Approvals needed first: creating the GitHub repo (mvaldes7) and creating the Cloudflare Pages project each need Mike's OK. Nothing has been created.

## 1. The reframe

**The question:** How does emergency care use differ across Bay Area counties, and what questions do those differences raise?

**Honest scope.** Public data can show signals of gaps in care. It cannot show reasons for an individual visit, and it has no direct count of "preventable ER visits".
- Closest direct signal: preventable hospitalizations (AHRQ Prevention Quality Indicators, PQI) by county, 2005-2024. These are admissions, adults at risk, not ER visits.
- Closest ER signals: ER visits by payer, age (by hospital, 2025 only), condition tags (by hospital, 2021-2023), and disposition.
- Missing: wait times, primary-care supply (clinics, shortage areas), insurance coverage rates, and a preventable-ER-visit measure. These are listed in section 6 as candidates, not yet collected.

**The story, in five chapters**
1. The pattern. Bay Area ER treat-and-release visits fell to 213.1 per 1,000 in 2020 and reached 310.1 in 2025, the highest of the 2010-2025 series. Solano (424.6) and San Francisco (255.8) bracket the counties.
2. Who. Medi-Cal 34.4%, private 34.0%, Medicare 24.1%, self-pay or uninsured 4.8% of 2025 ER visits by Bay Area residents. Medi-Cal rose from 24.3% (2013) to 35.8% (2016). Age is available by hospital for 2025: the share of ER encounters that ended in admission rises from 2.7% (ages 0-9) to 31.9% (80+).
3. Where. Preventable hospitalizations (PQI #90, 2024): Contra Costa 1,032.4 per 100,000 is the only Bay Area county above the state (964.4); Marin is lowest at 578.9. Every county fell in 2020 and, in 2024, all nine are still below 2019 (for example Contra Costa 1,164.3 to 1,032.4; state 1,112.5 to 964.4).
4. A trust and capacity signal in San Francisco. SF patients left against medical advice at 31.0 per 1,000 ER encounters in 2025, about twice the Bay Area (about 16.2). At SF hospitals in 2023, 14.0% of ER visits carry a homeless tag and 14.0% a substance-abuse tag, vs 3.0% and 6.3% for Bay Area hospitals. SF has the fewest ER visits per treatment station (938.5 vs 1,419.5 in 2023), so crowding is not what this measure shows. The data cannot say why people leave.
5. Takeaways, for residents and for policymakers and health organizations (section 5).

**A twist worth leading with.** ER use is at a 15-year high while preventable hospitalizations are below 2019 in every Bay Area county. The two measures cover different things (all-age treat-and-release ER visits per 1,000 residents vs adult hospitalizations per 100,000 at risk), so the page shows them separately and says so. The story is not "more people are sicker"; it is "ER use grew, and the preventable-admission signal did not grow with it, so what is driving ER use needs more data."

## 2. Goals and audience

**Audience:** Bay Area residents and local journalists; county health staff and health nonprofits; health-tech, data, and AI hiring managers who open the repo.

**Product goals**
1. Answer "how does emergency care use differ across Bay Area counties, and what questions do those differences raise?" with evidence, in plain language, on a phone.
2. Let a reader pick their county and see its signals: ER rate, payer mix, preventable hospitalizations, change since 2020.
3. End with concrete takeaways: for residents, what the data supports (and, in a later phase, where to go instead); for policymakers and health organizations, which gaps to investigate.
4. Be honest about limits on the page (hidden cells, missing same-hospital admissions, no wait times, preliminary 2025, no clinic data yet).
5. Be cheap to keep alive: static site, yearly refresh, $0.

**Brand goals for Mike (job search in health tech, data, and AI)**
- Health data: a sourced, correctly caveated analysis that treats data limits as part of the product.
- Product thinking: a framing question, a claims ledger (each claim tied to evidence and its limit), an MVP cut, ROADMAP.md, recorded decisions.
- SQL Server and SSMS: documented schema, load scripts, and T-SQL queries (CTEs, window functions) reproducible from the repo.
- Engineering habits: tests, CI, accessibility, a data-quality rulebook.
- Shareable artifacts: live site, repo, short write-up, and post drafts.

## 3. Features

### MVP (v1.0): data already in hand
1. Five-chapter scrolling explainer (section 1) with a county picker that updates a "your county" card.
2. Chapter 1: ER trend 2010-2025 with breaks, and the county ranking (Solano vs SF hook).
3. Chapter 2: payer mix and Medi-Cal trend; age profile of ER visits and admissions by age (Bay Area hospitals, 2025).
4. Chapter 3: preventable hospitalizations by county (2024) and trend (2016-2024), with the twist shown side by side with ER use.
5. Chapter 4: San Francisco left-against-medical-advice panel with hospital-level context.
6. Chapter 5: takeaways for policymakers and health organizations (framed as gaps to investigate), and data-backed facts for residents. An "if you are unsure, call 911 for an emergency" note.
7. "What this data cannot tell you" panel and a same-hospital-admission panel.
8. Methods and data page; JSON downloads; accessible data table under every chart.

### v1.1
- Acute vs chronic preventable-hospitalization composites by county (PQI #91, #92).
- PQI by condition, county by condition heat map.
- Hospital context panel: condition tags and visits per treatment station (2021-2023), after the tag definition is checked.
- County map.

### v1.2: needs data not yet collected
- Primary-care and clinic supply layer (HRSA shortage areas, health center sites) next to PQI.
- "Where to go instead" guide for residents, only from public clinic data, with clinical review.
- Coverage and need context (CDC PLACES, insurance coverage), if confirmed usable.

### Later
- Inpatient context (discharges per 1,000, diagnostic categories); hospital financials; yearly refresh when HCAI posts 2026.
- Optional: race-group views and an "ask the data" feature (open decisions).

## 4. Visuals

Query numbers refer to `sql/03_analysis_queries.sql`; "new" means a query to be written. Rates use the July 1 DOF E-2 population of the same year unless stated.

| # | Visual | Dataset | Query | Metric | Denominator | Phase |
|---|---|---|---|---|---|---|
| V1 | Trend line, Bay Area vs California, 2010-2025 | ED sex by county + DOF E-2 | Q2 | ED treat-and-release visits per 1,000 residents | Population of same year; break at 2019/2020 vintage; 2025 preliminary | MVP |
| V2 | County ranking bars (Solano vs SF hook) | ED sex by county + DOF E-2 | Q1 | Same as V1, 2025 | County population, July 1, 2025 (preliminary) | MVP |
| V3 | Payer mix, stacked bars by county | ED expected payer by county | Q3 | Share of ER visits by payer group, 2025 | Visits with a visible payer; hidden cells excluded | MVP |
| V4 | Medi-Cal share trend, 2008-2025 | ED expected payer by county | Q4 | Medi-Cal share of ER visits | Visits with a visible payer; note 2014-2016 coverage expansion | MVP |
| V5 | Age profile of ER visits, and share admitted by age | ED facility pivot 2025 | new | Share of treat-and-release visits by age band; admitted share = admits / (visits + admits) | ER encounters at Bay Area hospitals (by hospital location, not residence) | MVP |
| V6 | Preventable hospitalizations by county, with statewide line | PQI by county | Q8 | PQI #90 risk-adjusted rate per 100,000, 2024 | Adults at risk (PQI population); own axis | MVP |
| V7 | Preventable hospitalizations trend 2016-2024, selectable counties vs state | PQI by county | new | PQI #90 risk-adjusted rate per 100,000 | Adults at risk; ICD-10 years only, so no break needed; 2005-2015 kept out or shown separately | MVP |
| V8 | Twist panel: ER rate (2010-2025) and PQI #90 (2016-2024) as two stacked charts | V1 + V7 | Q2, new | As V1 and V7, separate axes | Different denominators; labeled | MVP |
| V9 | Left against medical advice by county | ED disposition by county | Q5 | AMA per 1,000 ED encounters, 2025 | ED encounters, not residents | MVP |
| V10 | Same-hospital admission share by hospital county | ED encounters by facility | Bonus | ED_Admit / (ED_Visit + ED_Admit), 2025 | ER encounters at hospitals in that county | MVP |
| V11 | Acute vs chronic composites by county | PQI by county | new | PQI #91 and #92 risk-adjusted rate per 100,000, 2024 | Adults at risk | v1.1 |
| V12 | County by condition heat map | PQI by county | new | PQI rate per 100,000 by condition, 2024 | Adults at risk; PQI #2 uses a different base (per 100 appendicitis cases) and stays off shared axes | v1.1 |
| V13 | Hospital context: condition-tag share and visits per station | ED volume and capacity | new | Tagged ER visits / all ER visits; visits per treatment station, 2021-2023 | ER visits at hospitals (tags can overlap; do not add) | v1.1 |
| V14 | County map | Same as V2 and V6 | Q1, Q8 | Same as V2 or V6 (toggle) | As V2 or V6 | v1.1 |
| V15 | PQI next to clinic supply | PQI + HRSA data (not yet collected) | new | PQI rate vs shortage designation and health center sites | To be defined | v1.2 |

Values already computed from the files (to be reproduced in SQL):
- V5 (2025, Bay Area hospitals, 2,447,273 treat-and-release visits; 363,502 admits): admitted share by age 0-9 2.7%, 10-19 2.6%, 20-29 4.4%, 30-39 6.8%, 40-49 9.0%, 50-59 13.1%, 60-69 19.1%, 70-79 25.0%, 80+ 31.9%. Share of visits by age: 0-9 10.6%, 10-19 8.5%, 20-29 13.0%, 30-39 14.9%, 40-49 12.6%, 50-59 11.2%, 60-69 11.4%, 70-79 9.5%, 80+ 8.2%.
- V6 (2024 PQI #90 risk-adjusted per 100,000): Contra Costa 1,032.4, Santa Clara 930.1, Solano 921.3, Alameda 848.7, San Francisco 836.4, Sonoma 798.5, Napa 791.7, San Mateo 720.2, Marin 578.9; statewide 964.4.
- V11 (2024): Contra Costa chronic composite 848.5 vs statewide 759.0; acute composite 186.3 vs 205.4.
- V10 (2025, by hospital location): SF 17.2%, Solano 8.9%, all Bay Area hospitals 12.9% (363,502 of 2,810,775).
- V9 (2025): SF 31.0, Solano 20.3, Napa 9.9, San Mateo 9.8; Bay Area about 16.2.
- V13 (2023): visits per station SF 938.5, Bay Area 1,419.5, Santa Clara 1,687.1. Homeless tag SF 14.0% vs Bay Area 3.0%; substance-abuse tag SF 14.0% vs 6.3%. Caution: hospital counts in the file change by year (46, 53, 51), and the mental-health tag falls from 14.1% (2021) to 8.1% (2023) across Bay Area hospitals, which looks like a definition or reporting change, so do not trend tags until checked.

## 5. Evidence ledger and takeaways

| Claim | Evidence in hand | Limit |
|---|---|---|
| ER use is at a 15-year high | V1: 310.1 per 1,000 in 2025 vs 213.1 in 2020 | Treat-and-release only; 2025 preliminary |
| Preventable hospitalizations did not rise with it | V7: all nine counties below 2019 in 2024 | Admissions of adults, not ER visits; different years (2024 vs 2025) |
| Contra Costa stands out | V6, V11: only county above state; above on chronic, below on acute | Risk-adjusted; one year |
| Medi-Cal is a large share of ER use | V3, V4: 34.4% in 2025; SF 38.8% | Payer is at the visit, not a measure of access |
| Older adults are admitted far more often | V5: 31.9% at 80+ vs 2.7% at 0-9 | By hospital location, 2025 only |
| SF patients leave before treatment ends at twice the rate | V9: 31.0 vs about 16.2 | Cannot say why; no wait-time data |
| Primary-care gaps drive ER use | Not testable yet | Needs clinic supply and coverage data (section 6) |

**Takeaways for policymakers and health organizations (drafts; each tied to a ledger row)**
- Investigate chronic-condition care in Contra Costa: it is above the state on the chronic composite and below on the acute composite.
- Explain the gap between record ER use and falling preventable admissions before assuming ER growth is avoidable.
- Plan for older-adult admissions: 31.9% of ER encounters at ages 80+ end in admission.
- Look at Medi-Cal access in SF (38.8% of resident ER visits) and the walk-away rate (31.0 per 1,000).
- Publish ER wait and boarding times; none are public.

**Takeaways for residents**
- Data-backed now: your county's ER rate and payer mix, and how they compare; the page does not give medical advice. For an emergency call 911.
- Later (v1.2, not yet possible): where to go instead of the ER (clinics, health centers, urgent care) from public location data, with clinical review.

## 6. Data not yet collected (candidate sources for a later phase)

| Candidate | Would add | Status |
|---|---|---|
| HRSA Health Professional Shortage Areas (primary care, mental health) | Shortage designation by area, to compare with PQI | Not yet collected. Note: the ED volume file has a per-hospital shortage flag; for Bay Area hospitals only Sonoma Valley Hospital is flagged for primary care shortage |
| HRSA health center (FQHC) sites | Where community clinics are, for "where to go instead" | Not yet collected |
| CDC PLACES (local health measures) | Estimates of chronic conditions and care access by area | Not yet collected; geography and years to confirm |
| Insurance coverage by county (e.g. Census ACS) | Uninsured rate, to add to payer mix | Not yet collected; to confirm |
| Medi-Cal enrollment by county (e.g. state health department) | Enrollment as a denominator for Medi-Cal visits | Not yet collected; to confirm |
| County urgent care and clinic location lists | Alternatives to the ER | No public source confirmed yet |
| ED visits by patient county and age | Age by county of residence | Not public in the files collected; patient-level data needs an approved HCAI request |

## 7. Roadmap (goes into the repo's ROADMAP.md; all Planned)

| ID | Milestone | Task | Output | Status |
|---|---|---|---|---|
| M0-1 | M0 Setup | Mike approves creating repo `mvaldes7/bay-area-er-atlas` | Approval | Planned |
| M0-2 | M0 Setup | Create repo; README, LICENSE, `.gitignore` (raw CSVs excluded) | Repo | Planned |
| M0-3 | M0 Setup | ROADMAP.md with every feature and its status; claims ledger doc | ROADMAP.md, `docs/` | Planned |
| M0-4 | M0 Setup | Copy `sql/` and DATA_INVENTORY into repo; data-sources doc | `sql/`, `docs/` | Planned |
| M1-1 | M1 Data | Load CSVs into SQL Server (SSMS) | `HcaiBayArea` database | Planned |
| M1-2 | M1 Data | Add tables and loads for the facility pivot (age, payer, disposition) and the ED volume and capacity file; neither is in the current scripts | New SQL | Planned |
| M1-3 | M1 Data | Reproduce research and computed numbers; add check script | Pass/fail checks | Planned |
| M1-4 | M1 Data | New queries: PQI trend, PQI composites and conditions, age profile, hospital context | `sql/04_...` | Planned |
| M1-5 | M1 Data | Researcher adds same-hospital admission counts by hospital location | Admission share data | Planned |
| M1-6 | M1 Data | Export script to static JSON (nulls plus annotation codes for hidden cells) | `scripts/export`, `public/data/*.json` | Planned |
| M1-7 | M1 Data | JSON schema and validation (label, denominator, vintage, preliminary flag on every rate) | Schema, tests | Planned |
| M2-1 | M2 MVP site | Scaffold static site (Next.js, TypeScript, static export) | App skeleton | Planned |
| M2-2 | M2 MVP site | Chapter 1: V1, V2, county picker | Section | Planned |
| M2-3 | M2 MVP site | Chapter 2: V3, V4, V5 | Section | Planned |
| M2-4 | M2 MVP site | Chapter 3: V6, V7, V8 | Section | Planned |
| M2-5 | M2 MVP site | Chapter 4: V9, V10 and limits panel | Section | Planned |
| M2-6 | M2 MVP site | Chapter 5 takeaways; methods and data page; downloads | Pages | Planned |
| M2-7 | M2 MVP site | Accessibility pass (web-interface-guidelines) | Checklist done | Planned |
| M2-8 | M2 MVP site | Playwright tests; GitHub Actions CI | Green CI | Planned |
| M3-1 | M3 Launch | Mike approves creating the Cloudflare Pages project | Approval | Planned |
| M3-2 | M3 Launch | Connect repo to Cloudflare Pages; preview deploys on PRs | Live `*.pages.dev` URL | Planned |
| M3-3 | M3 Launch | Write-up and post drafts (Mike posts) | Drafts | Planned |
| M4-1 | M4 v1.1 | V11-V14: composites, condition heat map, hospital context, map | Features | Planned |
| M5-1 | M5 v1.2 | Collect HRSA, health center, CDC PLACES data (after Mike's OK on sources) | Data files | Planned |
| M5-2 | M5 v1.2 | V15 and the "where to go instead" guide, with clinical review | Features | Planned |
| M6-1 | M6 Later | Inpatient context, financials | Features | Planned |
| M6-2 | M6 Later | Yearly refresh runbook and reminder for the 2026 data | Runbook | Planned |

Standing rule: every feature, bug fix, and audit finding goes into ROADMAP.md with its status, in the same PR or before work starts, and is marked done when shipped. Architect flags PRs that skip it.

## 8. Infrastructure and architecture (unchanged)

```
HCAI + DOF CSVs  ->  SQL Server (local, SSMS)  ->  Export script  ->  Static JSON in GitHub repo
                      analysis layer only          queries -> JSON     (mvaldes7/bay-area-er-atlas)
                                                                              |
                                                                    GitHub Actions CI
                                                              (lint, types, data checks, build, Playwright)
                                                                              |
                                                               Cloudflare Pages (static site, free)
                                                                              |
                                                                           Reader
```

| Layer | Choice | Why |
|---|---|---|
| Analysis | SQL Server on Mike's machine, run in SSMS | Decided. Builds the SQL skills; never public. |
| Export | TypeScript script that runs the query files and writes JSON | Decided: results become static JSON in the repo. Needs a local SQL Server connection, so it runs on Mike's machine, not in CI. |
| Site framework | Next.js with TypeScript and static export (`output: "export"`) | Matches the team's other apps. Astro is a lighter alternative; either deploys as static files. |
| Charts | Small SVG chart library or D3 | Accessible output, no server. Builder picks. |
| Map | County boundary file for the 9 counties | Source not in the research; Builder to choose a public source. |
| Hosting | Cloudflare Pages, static, same as SF Sweep | Free; no live database to host, secure, or keep awake. |
| Repo and CI | GitHub (mvaldes7), GitHub Actions | Playwright and build checks on every PR. |
| Refresh | Yearly, when HCAI publishes | Re-run load, checks, export; commit new JSON. |

**Repo layout (proposed):** `sql/`, `scripts/`, `public/data/`, `src/`, `tests/`, `docs/`, `ROADMAP.md`, `README.md`. Raw CSVs stay out of the repo (about 47 MB; one file is 38 MB); a data-sources doc lists where to download them.

**Cost:** $0. Free tiers only, no card. Use the free `*.pages.dev` address; a custom domain would cost money and is an open decision.

## 9. Data rules (from Architect)

1. Suppressed cells are stored as null with their annotation code, never as zero, and shown as hidden on the site.
2. Every rate is labeled with what it covers. County ER counts exclude visits that ended in a same-hospital admission.
3. Preventable-hospitalization rates are per 100,000 adults at risk; they never share an axis with visits per 1,000.
4. Trend breaks: preventable hospitalizations at 2015/2016 (ICD-9 to ICD-10); population vintage at 2019/2020; 2025 marked preliminary.
5. No public wait-time data exists; the site says so.
6. Hospital-based figures (admission share, age profile, condition tags, visits per station) are labeled by hospital location, never by where patients live, and never divided by county population.

## 10. Testing, CI, and accessibility

**Playwright tests**
- Home loads; V2 shows Solano 424.6 and SF 255.8 per 1,000; V6 shows Contra Costa 1,032.4 above the statewide line at 964.4.
- County picker works by keyboard and updates the "your county" card.
- Every rate shows its label and denominator; the limits panel is present.
- Hidden cells render as "hidden", never 0.
- ER and PQI charts never share an axis; trend charts show break markers and the preliminary 2025 label.
- Each chart has a data table fallback; axe accessibility scan passes; 911 note present on takeaways.
- Mobile and desktop viewports.

**GitHub Actions on every PR:** install, lint, type-check, JSON schema validation, build, Playwright. Failing data checks block the merge.

**Accessibility (web-interface-guidelines):** full keyboard support and visible focus rings; targets at least 24px (44px on mobile); skip-to-content link and one hierarchical set of headings; color-blind-friendly palettes and non-color cues; `tabular-nums` on numbers; locale-aware number formatting; honors `prefers-reduced-motion`; page `<title>` matches context; inputs 16px or larger and browser zoom never disabled; picker state in the URL so views can be shared; empty, sparse, and error states designed.

## 11. Caveats and risks

| Risk | Impact | Mitigation |
|---|---|---|
| No direct preventable-ER-visit measure | Story could overclaim | Use PQI (admissions) and condition tags as signals only; ledger lists limits |
| Two measures disagree (ER up, PQI down) | Reader confusion | Show side by side with separate axes; explain the difference |
| ER data runs to 2025, PQI to 2024 | Mismatched years | Label each chart's year range |
| County ER files exclude same-hospital admissions | Rates understate ER use | Label rates; V10 panel by hospital location |
| Suppressed small cells | Disposition and statewide payer totals undercount in 2024–2025 | Use the sex file for totals; show hidden cells as hidden and apply coverage rules |
| Unresolved payer vs. sex file differences (2009, 2024, 2025) | Expected payer sums are lower than sex-file totals even with 0 suppressed payer cells (e.g., 244 in Bay Area 2025, 457 in Bay Area 2024) | Keep visit totals and payer denominators independent; document as explicitly unresolved until HCAI clarifies (M7-8) |
| 2025 data and population are preliminary | Numbers may move | Mark as preliminary; refresh yearly |
| Population vintages differ (2010-2019 vs 2020-2025) | Part of the 2020 jump may be method | Break marker |
| PQI coding change at 2015/2016 | Not comparable across the break | Use 2016 onward in MVP |
| Condition tags may overlap, and definitions may change by year | Misleading shares | Verify definition; do not add or trend until checked |
| Hospital counts in the capacity file vary by year | Visits per station not comparable across years | Compare within a year |
| Payer labels collapse in 2024-2025; race groups change around 2019 | Category trends mislead | Use stable Medi-Cal label; group payers |
| No wait-time or boarding data | Cannot say why people leave | State plainly |
| Takeaways read as medical advice | Harm and credibility risk | Facts only, 911 note, clinical review before any "where to go" guide |
| Health data in a job-search portfolio | Credibility depends on accuracy | Reproducibility checks; sources linked; methods page |

## 12. Open decisions for Mike

1. Approve creating the GitHub repo `mvaldes7/bay-area-er-atlas` (public or private to start?).
2. Approve creating the Cloudflare Pages project.
3. Does the twist lead the story (ER use at a high while preventable admissions are below 2019), or the Solano vs SF hook?
4. Approve collecting the not-yet-collected sources in section 6 for v1.2, and which ones.
5. Framework: Next.js static export (recommended) or Astro.
6. Domain: stay on `*.pages.dev` ($0) or buy a custom domain later.
7. Which SQL Server edition and version is installed on your machine (BULK INSERT needs 2017+)?
8. Include race-group views? Categories change around 2019 and the topic is sensitive.
9. Name hospitals in later phases, or keep to county level?
10. Optional "ask the data" feature later, on free tiers only?
11. Are you okay posting the five research angles yourself? The team drafts; nothing is posted without your OK.
