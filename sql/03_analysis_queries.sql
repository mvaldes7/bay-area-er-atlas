/*
  Starter analysis queries for the HCAI Bay Area ED / inpatient project.
  Run after 01_create_tables.sql and 02_load_data.sql.

  Totals skip suppressed cells (Encounters / Discharges IS NULL).
  The ED sex file has no suppressed cells and is the preferred source for
  county-year encounter totals.

  County ED files appear to be treat-and-release (plus transfers out),
  not same-hospital admissions. See notes in DATA_INVENTORY.md.

  Population is DOF E-2 July 1 of the same calendar year.
  2010-2019 and 2020-2025 come from different estimate vintages.
  2025 population is preliminary (February 2026 E-2 release).
*/

USE HcaiBayArea;
GO

/* 1) 2025 ED encounters per 1,000 residents, Bay Area counties
      (plus the nine-county and California-resident totals). */
WITH ed AS (
    SELECT e.PatientCounty, SUM(e.Encounters) AS encounters
    FROM dbo.fact_ed_sex AS e
    WHERE e.ServiceYear = 2025
    GROUP BY e.PatientCounty
),
pop AS (
    SELECT County, Population
    FROM dbo.dim_population
    WHERE YearValue = 2025
)
SELECT
    c.County,
    ed.encounters,
    pop.Population,
    CAST(ed.encounters * 1000.0 / pop.Population AS decimal(10,1)) AS ed_per_1000
FROM dbo.dim_county AS c
JOIN ed  ON ed.PatientCounty = c.County
JOIN pop ON pop.County = c.County
WHERE c.IsBayArea = 1
UNION ALL
SELECT
    'Bay Area (9 counties)',
    SUM(ed.encounters),
    SUM(pop.Population),
    CAST(SUM(ed.encounters) * 1000.0 / SUM(pop.Population) AS decimal(10,1))
FROM dbo.dim_county AS c
JOIN ed  ON ed.PatientCounty = c.County
JOIN pop ON pop.County = c.County
WHERE c.IsBayArea = 1
UNION ALL
SELECT
    'California residents',
    SUM(ed.encounters),
    p.Population,
    CAST(SUM(ed.encounters) * 1000.0 / p.Population AS decimal(10,1))
FROM dbo.dim_county AS c
JOIN ed ON ed.PatientCounty = c.County
CROSS JOIN (SELECT Population FROM pop WHERE County = 'California') AS p
WHERE c.IsCaliforniaResident = 1
GROUP BY p.Population
ORDER BY ed_per_1000 DESC;
GO

/* 2) Trend: Bay Area and California-resident ED encounters per 1,000, 2010-2025 */
WITH ed AS (
    SELECT
        e.ServiceYear,
        SUM(CASE WHEN c.IsBayArea = 1 THEN e.Encounters END) AS ba_encounters,
        SUM(CASE WHEN c.IsCaliforniaResident = 1 THEN e.Encounters END) AS ca_encounters
    FROM dbo.fact_ed_sex AS e
    JOIN dbo.dim_county AS c ON c.County = e.PatientCounty
    GROUP BY e.ServiceYear
)
SELECT
    ed.ServiceYear,
    ed.ba_encounters,
    pba.Population AS ba_population,
    CAST(ed.ba_encounters * 1000.0 / pba.Population AS decimal(10,1)) AS ba_ed_per_1000,
    ed.ca_encounters,
    pca.Population AS ca_population,
    CAST(ed.ca_encounters * 1000.0 / pca.Population AS decimal(10,1)) AS ca_ed_per_1000
FROM ed
JOIN (
    SELECT YearValue, SUM(Population) AS Population
    FROM dbo.dim_population
    WHERE County IN ('Alameda','Contra Costa','Marin','Napa','San Francisco',
                     'San Mateo','Santa Clara','Solano','Sonoma')
    GROUP BY YearValue
) AS pba ON pba.YearValue = ed.ServiceYear
JOIN dbo.dim_population AS pca
  ON pca.County = 'California' AND pca.YearValue = ed.ServiceYear
ORDER BY ed.ServiceYear;
GO

/* 3) 2025 ED expected-payer mix by county
      Uses official 2024-2025 collapsed categories via PayerGroup. */
WITH pay AS (
    SELECT
        e.PatientCounty,
        e.PayerGroup,
        SUM(e.Encounters) AS encounters
    FROM dbo.fact_ed_payer AS e
    JOIN dbo.dim_county AS c ON c.County = e.PatientCounty
    WHERE e.ServiceYear = 2025
      AND c.IsBayArea = 1
    GROUP BY e.PatientCounty, e.PayerGroup
),
tot AS (
    SELECT PatientCounty, SUM(encounters) AS encounters
    FROM pay
    GROUP BY PatientCounty
)
SELECT
    p.PatientCounty,
    CAST(100.0 * SUM(CASE WHEN p.PayerGroup = 'Medi-Cal' THEN p.encounters END) / t.encounters AS decimal(5,1)) AS medi_cal_pct,
    CAST(100.0 * SUM(CASE WHEN p.PayerGroup = 'Private' THEN p.encounters END) / t.encounters AS decimal(5,1)) AS private_pct,
    CAST(100.0 * SUM(CASE WHEN p.PayerGroup = 'Medicare' THEN p.encounters END) / t.encounters AS decimal(5,1)) AS medicare_pct,
    CAST(100.0 * SUM(CASE WHEN p.PayerGroup = 'Self-pay/uninsured' THEN p.encounters END) / t.encounters AS decimal(5,1)) AS self_pay_pct,
    CAST(100.0 * SUM(CASE WHEN p.PayerGroup = 'Other' THEN p.encounters END) / t.encounters AS decimal(5,1)) AS other_pct,
    t.encounters AS unsuppressed_total
FROM pay AS p
JOIN tot AS t ON t.PatientCounty = p.PatientCounty
GROUP BY p.PatientCounty, t.encounters
ORDER BY medi_cal_pct DESC;
GO

/* 4) Bay Area Medi-Cal share of ED encounters, 2008-2025
      The Medi-Cal label is stable across the 2024 payer recode.
      Compare with caution around 2014-2016 (coverage expansion). */
SELECT
    e.ServiceYear,
    SUM(CASE WHEN e.ExpectedPayer = 'Medi-Cal' THEN e.Encounters ELSE 0 END) AS medi_cal_encounters,
    SUM(e.Encounters) AS unsuppressed_total,
    CAST(100.0 * SUM(CASE WHEN e.ExpectedPayer = 'Medi-Cal' THEN e.Encounters ELSE 0 END)
         / SUM(e.Encounters) AS decimal(5,1)) AS medi_cal_pct
FROM dbo.fact_ed_payer AS e
JOIN dbo.dim_county AS c ON c.County = e.PatientCounty
WHERE c.IsBayArea = 1
GROUP BY e.ServiceYear
ORDER BY e.ServiceYear;
GO

/* 5) 2025 ED left-against-medical-advice and died, rate per 1,000 encounters */
WITH d AS (
    SELECT
        PatientCounty,
        SUM(Encounters) AS encounters,
        SUM(CASE WHEN Disposition = 'Left Against Medical Advice' THEN Encounters ELSE 0 END) AS ama,
        SUM(CASE WHEN Disposition = 'Died' THEN Encounters ELSE 0 END) AS died
    FROM dbo.fact_ed_disposition
    WHERE ServiceYear = 2025
    GROUP BY PatientCounty
)
SELECT
    c.County,
    d.ama,
    CAST(d.ama * 1000.0 / d.encounters AS decimal(6,1)) AS ama_per_1000,
    d.died,
    CAST(d.died * 1000.0 / d.encounters AS decimal(6,1)) AS died_per_1000,
    d.encounters
FROM dbo.dim_county AS c
JOIN d ON d.PatientCounty = c.County
WHERE c.IsBayArea = 1
ORDER BY ama_per_1000 DESC;
GO

/* 6) 2025 inpatient discharges per 1,000 residents, and type of care mix */
WITH ip AS (
    SELECT PatientCounty, SUM(Discharges) AS discharges
    FROM dbo.fact_ip_sex
    WHERE DischargeYear = 2025
    GROUP BY PatientCounty
)
SELECT
    c.County,
    ip.discharges,
    p.Population,
    CAST(ip.discharges * 1000.0 / p.Population AS decimal(10,1)) AS ip_per_1000
FROM dbo.dim_county AS c
JOIN ip ON ip.PatientCounty = c.County
JOIN dbo.dim_population AS p
  ON p.County = c.County AND p.YearValue = 2025
WHERE c.IsBayArea = 1
ORDER BY ip_per_1000 DESC;
GO

SELECT
    t.TypeOfCare,
    SUM(t.Discharges) AS discharges,
    CAST(100.0 * SUM(t.Discharges) / SUM(SUM(t.Discharges)) OVER () AS decimal(5,1)) AS pct
FROM dbo.fact_ip_type_of_care AS t
JOIN dbo.dim_county AS c ON c.County = t.PatientCounty
WHERE t.DischargeYear = 2025
  AND c.IsBayArea = 1
GROUP BY t.TypeOfCare
ORDER BY discharges DESC;
GO

/* 7) 2025 Bay Area inpatient Major Diagnostic Categories (top 10),
      and a version that excludes pregnancy and newborns. */
SELECT TOP (10)
    m.MdcDesc,
    SUM(m.Discharges) AS discharges,
    CAST(100.0 * SUM(m.Discharges) / SUM(SUM(m.Discharges)) OVER () AS decimal(5,1)) AS pct_of_all
FROM dbo.fact_ip_mdc AS m
JOIN dbo.dim_county AS c ON c.County = m.PatientCounty
WHERE m.DischargeYear = 2025
  AND c.IsBayArea = 1
GROUP BY m.MdcDesc
ORDER BY discharges DESC;
GO

SELECT TOP (10)
    m.MdcDesc,
    SUM(m.Discharges) AS discharges
FROM dbo.fact_ip_mdc AS m
JOIN dbo.dim_county AS c ON c.County = m.PatientCounty
WHERE m.DischargeYear = 2025
  AND c.IsBayArea = 1
  AND m.MdcDesc NOT LIKE '%PREGNANCY%'
  AND m.MdcDesc NOT LIKE '%NEWBORN%'
GROUP BY m.MdcDesc
ORDER BY discharges DESC;
GO

/* 8) 2024 Prevention Quality Indicator #90 (overall composite)
      Risk-adjusted rate per 100,000 (adult-relevant denominator, not total pop).
      Do not compare to pre-2016 (ICD-9) rates. */
SELECT
    p.County,
    p.CountIcd10 AS preventable_hospitalizations,
    p.PopulationIcd10 AS pqi_population,
    p.ObsRateIcd10 AS observed_rate_per_100k,
    p.RiskAdjRateIcd10 AS risk_adjusted_rate_per_100k,
    p.AnnotationDesc
FROM dbo.fact_pqi AS p
WHERE p.YearValue = 2024
  AND p.PqiCode = '90'
  AND (p.County IN (
        'Alameda','Contra Costa','Marin','Napa','San Francisco',
        'San Mateo','Santa Clara','Solano','Sonoma')
       OR p.County = 'STATEWIDE')
ORDER BY p.RiskAdjRateIcd10 DESC;
GO

/* Bonus: 2025 ED admit share at facilities located in Bay Area counties
   (facility location, not patient residence — do not join to per-capita rates). */
SELECT
    f.FacilityCounty,
    SUM(CASE WHEN f.EncounterType = 'ED_Visit' THEN f.EncounterCount ELSE 0 END) AS ed_visit,
    SUM(CASE WHEN f.EncounterType = 'ED_Admit' THEN f.EncounterCount ELSE 0 END) AS ed_admit,
    CAST(100.0 * SUM(CASE WHEN f.EncounterType = 'ED_Admit' THEN f.EncounterCount ELSE 0 END)
         / NULLIF(SUM(f.EncounterCount), 0) AS decimal(5,1)) AS admit_share_pct
FROM dbo.fact_ed_facility AS f
WHERE f.ServiceYear = 2025
  AND f.FacilityCounty IN (
      'Alameda','Contra Costa','Marin','Napa','San Francisco',
      'San Mateo','Santa Clara','Solano','Sonoma')
GROUP BY f.FacilityCounty
ORDER BY admit_share_pct DESC;
GO
