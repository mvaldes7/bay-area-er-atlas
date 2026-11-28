# Bay Area ER Atlas — Research Brief
_Prepared by Researcher for Mike Valdes · Nov 27, 2026 (PT)_

## Goal
Build a public **Bay Area ER Atlas** from California HCAI open data: county scorecards, a rate map, trend lines, payer mix, and a preventable-hospitalization panel, loaded and analyzed in SQL Server (SSMS).

## Data sources (all public, CSV downloads)
| Dataset | Years | Notes |
|---|---|---|
| [ED characteristics by patient county](https://data.chhs.ca.gov/dataset/hospital-emergency-department-characteristics-by-patient-county-of-residence) | 2008–2025 | sex, payer, disposition, race |
| [Inpatient characteristics by patient county](https://data.chhs.ca.gov/dataset/hospital-inpatient-characteristics-by-patient-county-of-residence) | 2012–2025 | sex, payer, disposition, MDC, MS-DRG (492,965 rows), race, admission source, type of care |
| [ED encounters by facility](https://data.chhs.ca.gov/dataset/hospital-emergency-department-encounters-by-facility) | 2012–2025 | facility location; `ED_Visit` vs `ED_Admit` |
| [Preventable hospitalizations (PQI) by county](https://data.chhs.ca.gov/dataset/rates-of-preventable-hospitalizations-for-selected-medical-conditions-by-county) | 2005–2024 | don't trend across the 2015/2016 ICD-9→ICD-10 break |
| [CA DOF E-2 county population](https://dof.ca.gov/forecasting/demographics/estimates/E-2/) | 2010–2025 | July 1 estimates; 2025 preliminary |
| [ED volume and capacity](https://data.chhs.ca.gov/dataset/emergency-department-volume-and-capacity) | 2021–2023 | visits per treatment station |
| [2025 ED facility pivot](https://data.chhs.ca.gov/dataset/hospital-emergency-department-characteristics-by-facility-pivot-profile) | 2025 | diagnosis groups by hospital |

No public HCAI table with ED wait, door-to-provider, or boarding times was found.

## Important caveats
- County ED files are **treat-and-release (plus transfers out)**, not same-hospital admissions. In 2025, 93.7% of Bay Area encounters were "Routine (Home)" and there is no "admitted" disposition. Same-hospital admits are in the facility file as `ED_Admit`.
- Suppressed cells were skipped; the ED sex file has no suppression and is best for totals.
- Population vintages differ (2010–2019 vs 2020–2025); 2025 is preliminary.
- Payer labels collapse in 2024–2025; the Medi-Cal label is stable.

## Key findings (9 Bay Area counties)
**2025 ED treat-and-release visits per 1,000 residents**

| County | Rate |
|---|---|
| Solano | 424.6 |
| Contra Costa | 370.5 |
| Sonoma | 366.5 |
| Napa | 341.8 |
| Marin | 305.0 |
| Alameda | 302.7 |
| Santa Clara | 277.9 |
| San Mateo | 267.3 |
| San Francisco | 255.8 |
| **Bay Area** | **310.1** (2,376,934 / 7,665,084) |
| California | 326.7 |

- **Trend:** Bay Area fell to 213.1 in 2020, then rose to 310.1 in 2025, above the pre-COVID peak of 287.4 (2015). Highest in the 2010–2025 series.
- **Payer mix 2025:** Medi-Cal 34.4%, private 34.0%, Medicare 24.1%, self-pay/uninsured 4.8%. Medi-Cal share rose from 24.3% (2013) to 35.8% (2016). Highest Medi-Cal: SF 38.8%, Alameda 38.3%. Highest private: San Mateo 38.3%.
- **Left against medical advice (2025, per 1,000 ED encounters):** SF 31.0, Solano 20.3, Napa 9.9, San Mateo 9.8; Bay Area ~16.2.
- **Inpatient 2025:** 620,543 discharges, 81.0 per 1,000 (down from 88.5 in 2012). Sonoma 93.0 highest, San Mateo 72.9 lowest. Medicare is 39.9% of inpatient payers. Top MDCs: pregnancy 12.3%, newborns 11.8%, circulatory 11.4%, infectious 10.8%.
- **Preventable hospitalizations (PQI #90, 2024, risk-adjusted per 100k):** Contra Costa 1,032.4 is the only Bay Area county above the state (964.4). Marin lowest at 578.9.

## SQL Server assets (in `/workspace/er-project/`)
- `sql/01_create_tables.sql`: staging + typed tables, payer-group function
- `sql/02_load_data.sql`: `BULK INSERT` (SQL Server 2017+, `FORMAT='CSV'`) or SSMS Import Wizard, then staging→typed
- `sql/03_analysis_queries.sql`: 8 starter queries (rates, trends, payer mix, AMA, MDC, PQI, facility admit share)
- `data/`: downloaded CSVs · `notes/DATA_INVENTORY.md`: columns and row counts

## Phased plan
1. Load into SQL Server and reproduce the findings above.
2. Public explainer (Observable, Streamlit, or static site): SF vs Solano, the 2020 dip / 2025 high, AMA.
3. Add PQI and facility-level volume/capacity.
4. Later: hospital financials, facility diagnosis pivot, yearly refresh when HCAI posts 2026.

## X post angles
1. Solano residents used the ER at 425 treat-and-release visits per 1,000 in 2025, vs 256 in SF and 327 statewide.
2. Bay Area ER use crashed to 213 per 1,000 in 2020, then hit a 15-year high of 310 in 2025.
3. SF patients left the ER against medical advice at 31 per 1,000 visits, about 2x the Bay Area and 3x San Mateo.
4. Medi-Cal's share of Bay Area ER visits jumped from 24% (2013) to 36% (2016) and sits at 34%, tied with private.
5. Contra Costa is the only Bay Area county above the state on preventable hospitalizations (1,032 vs 964 per 100k, 2024).
