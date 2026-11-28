/*
  Atlas measures: the same numbers the TypeScript pipeline writes to
  public/data/atlas.json, by county and year, so they can be checked in SSMS.
  Run after 01_create_tables.sql and 02_load_data.sql. See docs/sql-to-json.md.

  Rules that match the pipeline:
  - Suppressed cells (Encounters IS NULL with an AnnotationCode) stay NULL. They
    are left out of denominators and never turned into 0.
  - Rates round to 1 decimal (decimal(10,1)).
  - Population is DOF E-2 July 1 of the same year; 2010-2019 and 2020-2025
    are different vintages, and 2025 is preliminary.
*/

USE HcaiBayArea;
GO

/* A1) ed_rate: ER treat-and-release visits per 1,000 residents, 2010-2025 */
WITH ed AS (
    SELECT e.PatientCounty, e.ServiceYear, SUM(e.Encounters) AS encounters
    FROM dbo.fact_ed_sex AS e
    GROUP BY e.PatientCounty, e.ServiceYear
)
SELECT
    c.County,
    ed.ServiceYear,
    ed.encounters                                                 AS numerator,
    p.Population                                                  AS denominator,
    CAST(ed.encounters * 1000.0 / p.Population AS decimal(10,1))  AS ed_rate
FROM dbo.dim_county AS c
JOIN ed                    ON ed.PatientCounty = c.County
JOIN dbo.dim_population AS p ON p.County = c.County AND p.YearValue = ed.ServiceYear
WHERE c.IsBayArea = 1
ORDER BY c.County, ed.ServiceYear;
GO

/* A2) ama_rate: left against medical advice per 1,000 ER encounters
       (denominator = visible disposition cells; suppressed cells counted) */
WITH d AS (
    SELECT
        PatientCounty,
        ServiceYear,
        SUM(Encounters) AS visible_encounters,
        SUM(CASE WHEN AnnotationCode IS NOT NULL THEN 1 ELSE 0 END) AS suppressed_cells,
        MAX(CASE WHEN Disposition = 'Left Against Medical Advice' THEN Encounters END) AS ama,
        MAX(CASE WHEN Disposition = 'Left Against Medical Advice' THEN AnnotationCode END) AS ama_annotation
    FROM dbo.fact_ed_disposition
    GROUP BY PatientCounty, ServiceYear
)
SELECT
    c.County,
    d.ServiceYear,
    d.ama                                                          AS numerator,
    d.visible_encounters                                           AS denominator,
    CAST(d.ama * 1000.0 / d.visible_encounters AS decimal(10,1))   AS ama_rate,   -- NULL when suppressed
    d.ama_annotation,
    d.suppressed_cells
FROM dbo.dim_county AS c
JOIN d ON d.PatientCounty = c.County
WHERE c.IsBayArea = 1
ORDER BY c.County, d.ServiceYear;
GO

/* A3) medi_cal_share: Medi-Cal percent of ER visits with a visible payer */
WITH p AS (
    SELECT
        PatientCounty,
        ServiceYear,
        SUM(Encounters) AS visible_encounters,
        SUM(CASE WHEN AnnotationCode IS NOT NULL THEN 1 ELSE 0 END) AS suppressed_cells,
        MAX(CASE WHEN ExpectedPayer = 'Medi-Cal' THEN Encounters END) AS medi_cal,
        MAX(CASE WHEN ExpectedPayer = 'Medi-Cal' THEN AnnotationCode END) AS medi_cal_annotation
    FROM dbo.fact_ed_payer
    GROUP BY PatientCounty, ServiceYear
)
SELECT
    c.County,
    p.ServiceYear,
    p.medi_cal                                                     AS numerator,
    p.visible_encounters                                           AS denominator,
    CAST(100.0 * p.medi_cal / p.visible_encounters AS decimal(10,1)) AS medi_cal_share,
    p.medi_cal_annotation,
    p.suppressed_cells
FROM dbo.dim_county AS c
JOIN p ON p.PatientCounty = c.County
WHERE c.IsBayArea = 1
ORDER BY c.County, p.ServiceYear;
GO

/* A4) pqi_90 and pqi_15: risk-adjusted preventable hospitalizations per 100,000.
       ICD-9 columns through 2015, ICD-10 from 2016. A row with an AnnotationCode
       is treated as suppressed even when HCAI printed a rate (see docs). */
SELECT
    p.County,
    p.YearValue,
    p.PqiCode,
    CASE WHEN p.YearValue <= 2015 THEN 'ICD-9' ELSE 'ICD-10' END AS era,
    CASE WHEN p.AnnotationCode IS NOT NULL THEN NULL
         WHEN p.YearValue <= 2015 THEN p.CountIcd9 ELSE p.CountIcd10 END AS numerator,
    CASE WHEN p.AnnotationCode IS NOT NULL THEN NULL
         WHEN p.YearValue <= 2015 THEN p.PopulationIcd9 ELSE p.PopulationIcd10 END AS denominator,
    CASE WHEN p.AnnotationCode IS NOT NULL THEN NULL
         WHEN p.YearValue <= 2015 THEN CAST(p.RiskAdjRateIcd9 AS decimal(10,1))
         ELSE CAST(p.RiskAdjRateIcd10 AS decimal(10,1)) END AS risk_adjusted_rate_per_100k,
    p.AnnotationCode
FROM dbo.fact_pqi AS p
WHERE p.PqiCode IN ('90', '15')
  AND (p.County IN ('Alameda','Contra Costa','Marin','Napa','San Francisco',
                    'San Mateo','Santa Clara','Solano','Sonoma')
       OR p.County = 'STATEWIDE')
ORDER BY p.PqiCode, p.County, p.YearValue;
GO
