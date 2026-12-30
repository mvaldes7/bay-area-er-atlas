# HCAI Bay Area ER project — data inventory

Downloaded and inspected on 2026-11-27 (America/Los_Angeles). The ED sex, expected payer, and disposition files are also recorded in `data/source-register.json` (M7-1). Row counts below are data rows (excluding the header). Official portals: [data.chhs.ca.gov](https://data.chhs.ca.gov) and [publish.data.ca.gov](https://publish.data.ca.gov).

## Core: ED characteristics by patient county of residence

Portal: [Hospital Emergency Department - Characteristics by Patient County of Residence](https://data.chhs.ca.gov/dataset/hospital-emergency-department-characteristics-by-patient-county-of-residence)

Annual summary by the patient's county of residence. Temporal coverage stated as 2008–most recent available. Files in this download include service years **2008–2025**. Last resource updates on the portal: 2026-09-17.

The county ED files appear to be **treat-and-release (plus transfers out), not same-hospital admissions**. In 2025, 93.7% of Bay Area encounters were disposition "Routine (Home)", and there is no "admitted to this hospital" disposition. Same-hospital ED admissions are in the facility encounters file (`ED_Admit`) and in inpatient data.

Small cells are suppressed (`AnnotationCode` 1 = small numbers, 2 = complementary cell; `Encounters` is blank). The sex file has **no suppressed cells**.

| Local file | Official resource | Years | Rows | Columns |
|---|---|---|---:|---|
| `ed_sex_by_county.csv` | [Sex](https://data.chhs.ca.gov/dataset/b91d0f25-d2b1-4c9f-b22d-13be3a6c5c90/resource/3875b73d-4f1f-4fc5-8233-c30e25156961) | 2008–2025 | 2,855 | Patient County, Service Year, Gender, Encounters, AnnotationCode, AnnotationDesc |
| `ed_expected_payer_by_county.csv` | [Expected Payer](https://data.chhs.ca.gov/dataset/b91d0f25-d2b1-4c9f-b22d-13be3a6c5c90/resource/d5369f5c-6152-40a9-9c2a-309fd2086116) | 2008–2025 | 18,424 | Patient County, Service year, Expected Payer, Encounters, AnnotationCode, AnnotationDesc |
| `ed_disposition_by_county.csv` | [Disposition](https://data.chhs.ca.gov/dataset/b91d0f25-d2b1-4c9f-b22d-13be3a6c5c90/resource/be06665a-7695-4a0b-af07-f0556d7e6707) | 2008–2025 | 15,870 | Patient County, Service year, Disposition, Encounters, AnnotationCode, AnnotationDesc |
| `ed_racegroup_by_county.csv` | [Race Group](https://data.chhs.ca.gov/dataset/b91d0f25-d2b1-4c9f-b22d-13be3a6c5c90/resource/fd061afe-9bf2-48d9-bd2d-bb7965ebdf2b) | 2008–2025 | 8,455 | Patient County, Service year, Race Group, Encounters, AnnotationCode, AnnotationDesc |
| `ed_county_frequency_notes.docx` | [Notes](https://data.chhs.ca.gov/dataset/b91d0f25-d2b1-4c9f-b22d-13be3a6c5c90/resource/9cceaa5c-0b18-4c2a-a911-fa678714071f) | — | — | Disposition code groupings |

**Payer recode:** 2008–2023 use detailed payer labels (Medi-Cal, Medicare Part A/B, PPO, HMO, etc.). **2024–2025 are collapsed** to: Medi-Cal, Medicare, Private Health Insurance, Self-Pay or Uninsured, Other Government, All Other Payers. The **Medi-Cal** label is stable across the recode. Race group categories also change around 2019 (more groups).

These files do **not** include diagnosis or MDC. Diagnosis is in the inpatient MDC/MS-DRG county files, and (by facility, not patient county) in the ED facility pivot profile.

## Core: Inpatient characteristics by patient county of residence

Portal: [Hospital Inpatient - Characteristics by Patient County of Residence](https://data.chhs.ca.gov/dataset/hospital-inpatient-characteristics-by-patient-county-of-residence)

Years in these files: **2012–2025**. Portal last updates: 2026-09-17.

| Local file | Official resource | Years | Rows | Columns |
|---|---|---|---:|---|
| `ip_sex_by_county.csv` | [Sex](https://data.chhs.ca.gov/dataset/44f54d54-e12c-4c06-b32e-924ecf4410d5/resource/a9eaf75d-f45f-48f1-80d6-493eef9e7968) | 2012–2025 | 2,175 | patcnty1, dsch_yr, Sex, Discharges, AnnotationCode, AnnotationDesc |
| `ip_expected_payer_by_county.csv` | [Expected Payer](https://data.chhs.ca.gov/dataset/44f54d54-e12c-4c06-b32e-924ecf4410d5/resource/6365cd77-61c5-4cda-a6cb-4f052fcf3949) | 2012–2025 | 7,210 | patcnty1, dsch_yr, pay_cat1, Discharges, AnnotationCode, AnnotationDesc |
| `ip_disposition_by_county.csv` | [Disposition](https://data.chhs.ca.gov/dataset/44f54d54-e12c-4c06-b32e-924ecf4410d5/resource/9e6bdf9f-a029-4713-9626-793b20d40ecb) | 2012–2025 | 11,997 | patcnty1, dsch_yr, disp1, Discharges, AnnotationCode, AnnotationDesc |
| `ip_mdc_by_county.csv` | [MDC](https://data.chhs.ca.gov/dataset/44f54d54-e12c-4c06-b32e-924ecf4410d5/resource/57eaaf0f-6ba9-428a-9498-07070c1e55cc) | 2012–2025 | 20,775 | patcnty1, dsch_yr, mdc, mdc_desc, Discharges, AnnotationCode, AnnotationDesc |
| `ip_msdrg_by_county.csv` | [MS-DRG](https://data.chhs.ca.gov/dataset/44f54d54-e12c-4c06-b32e-924ecf4410d5/resource/3c3c7db4-dd23-4f98-ad00-779b843b2d45) | 2012–2025 | 492,965 | patcnty1, dsch_yr, msdrg, msdrgcode, Discharges, AnnotationCode, AnnotationDesc |
| `ip_racegroup_by_county.csv` | [Race Group](https://data.chhs.ca.gov/dataset/44f54d54-e12c-4c06-b32e-924ecf4410d5/resource/83a8cd12-434a-4a8d-9721-ca75899568bd) | 2012–2025 | 6,654 | patcnty1, dsch_yr, race_grp1, Discharges, AnnotationCode, AnnotationDesc |
| `ip_admission_source_by_county.csv` | [Admission Source](https://data.chhs.ca.gov/dataset/44f54d54-e12c-4c06-b32e-924ecf4410d5/resource/5ce727f6-7a94-470b-8f27-d340f47d64b0) | 2012–2025 | 9,080 | patcnty1, dsch_yr, srcsite1, Discharges, AnnotationCode, AnnotationDesc |
| `ip_type_of_care_by_county.csv` | [Type of Care](https://data.chhs.ca.gov/dataset/44f54d54-e12c-4c06-b32e-924ecf4410d5/resource/58bed582-14ae-4521-b43f-e7682edb0819) | 2012–2025 | 4,150 | patcnty1, dsch_yr, typcare1, Discharges, (unnamed annotation cols) |
| `ip_county_frequency_notes.docx` | [Notes](https://data.chhs.ca.gov/dataset/44f54d54-e12c-4c06-b32e-924ecf4410d5/resource/7b102250-68d1-475b-80f1-77cb8f3f3055) | — | — | Disposition groupings; MS-DRG fiscal-year version note |

**Payer recode:** 2012–2023 use labels such as Private Coverage, Self-Pay, County Indigent Program. **2024–2025 collapse** to the same six categories as ED. Medi-Cal and Medicare labels are stable. The type-of-care CSV header is `Discharges,,` — the last two columns are annotation code/description.

MS-DRG note from HCAI: MS-DRGs are assigned on a federal fiscal year, so each calendar year spans two versions; if the description changed, the most current description is used.

## Population (for per-capita rates)

Official source: California Department of Finance, Demographic Research Unit, E-2 county estimates.

- [E-2 July 1, 2020–2025](https://dof.ca.gov/forecasting/demographics/estimates/E-2/) (February 2026 release; 2025 is preliminary): `dof_e2_county_population_2020-2025.xlsx`
- [E-2 July 1, 2010–2019](https://dof.ca.gov/media/docs/forecasting/Demographics/estimates/E-2_Report_July-2010-2019_w.xlsx): `dof_e2_county_population_2010-2019.xlsx`
- Derived load file: `dof_e2_county_population_2010-2025.csv` (944 rows; County, year, population). 2010–2019 and 2020–2025 come from different estimate vintages.

Rates use July 1 population of the same calendar year as the denominator. No E-2 file for 2008–2009 was downloaded, so those ED years are counts only.

## Related HCAI datasets that strengthen the project

| Dataset | Local file | Years | Notes |
|---|---|---|---|
| [ED Encounters by Facility](https://data.chhs.ca.gov/dataset/hospital-emergency-department-encounters-by-facility) | `ed_encounters_by_facility_2012-2025.csv` (9,114 rows) | 2012–2025 | Facility **location** county, not patient residence. `type` is ED_Visit (treat-and-release) or ED_Admit (admitted to the same hospital). Some `count` values are blank. |
| [Preventable hospitalizations / PQI by county](https://data.chhs.ca.gov/dataset/rates-of-preventable-hospitalizations-for-selected-medical-conditions-by-county) | `pqi_preventable_hospitalizations_by_county_2005-2024.csv` (17,818 rows) + dictionary | 2005–2024 | Observed and risk-adjusted rates per 100,000. Do **not** trend across the 2015 ICD-9 to 2016 ICD-10 break. PQI 2024 uses v2025 software. Adult-relevant denominators, not total population. |
| [ED Volume and Capacity](https://data.chhs.ca.gov/dataset/emergency-department-volume-and-capacity) | `ed_volume_and_capacity_2021-2023.xlsx` | 2021–2023 | Facility-level ED burden: encounters per treatment station, with condition flags. Closest public proxy for “how slammed is this ED.” Not wait times. |
| [ED Characteristics by Facility (Pivot Profile)](https://data.chhs.ca.gov/dataset/hospital-emergency-department-characteristics-by-facility-pivot-profile) | `ed_characteristics_by_facility_pivot_2025.xlsx` (2025 workbook; actually .xlsm) | 2025 (portal has 2005–2025 workbooks) | Facility-level payer, age, diagnosis groups. **Not** patient county of residence. |
| [Hospital Annual Financial Disclosure Report – Complete Data Set](https://data.chhs.ca.gov/dataset/hospital-annual-financial-disclosure-report-complete-data-set) | *not downloaded* (multi-year XLSX extracts are large) | Hospital fiscal years, recently 2024–25 | Facility finances, capacity, utilization. Useful later; not county-of-residence. |
| [ED Services Trends](https://data.chhs.ca.gov/dataset/emergency-department-services-trends) | *not used* | **2013–2017 only** | Diversion hours and acuity; too stale to lead with. |

**ED wait time / boarding:** No public HCAI open-data table with ED length of stay, door-to-provider, or boarding hours was found. Do not invent one. Volume-and-capacity and (stale) diversion hours are the nearest substitutes.

Patient-level ED/inpatient discharge data is **not** public; it requires an approved HCAI limited-data request (hospitals and local health departments).
