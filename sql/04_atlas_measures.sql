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
  - Regional cross-checks report the number of counties with a population and
    a source row. Missing county populations are not added as zero.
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

/* A5) Regional cross-checks for the published ED measures.
       Compare these weighted regional values and source totals with the
       Bay Area and California cells in atlas.json. Counts expose missing
       county populations and source rows; do not read missing rows as zero. */
WITH regions AS (
    SELECT 'Bay Area' AS Region, County
    FROM dbo.dim_county
    WHERE IsBayArea = 1
    UNION ALL
    SELECT 'California', County
    FROM dbo.dim_county
    WHERE IsCaliforniaResident = 1
),
ed_county AS (
    SELECT PatientCounty, ServiceYear, SUM(Encounters) AS encounters, COUNT(*) AS source_rows
    FROM dbo.fact_ed_sex
    GROUP BY PatientCounty, ServiceYear
),
ed_regions AS (
    SELECT
        r.Region,
        e.ServiceYear,
        SUM(e.encounters) AS numerator,
        SUM(p.Population) AS reported_population,
        COUNT(p.County) AS counties_with_population,
        COUNT(DISTINCT r.County) AS expected_counties,
        COUNT(e.PatientCounty) AS counties_with_sex_rows
    FROM regions AS r
    CROSS JOIN (SELECT DISTINCT ServiceYear FROM dbo.fact_ed_sex) AS years
    LEFT JOIN ed_county AS e ON e.PatientCounty = r.County AND e.ServiceYear = years.ServiceYear
    LEFT JOIN dbo.dim_population AS p ON p.County = r.County AND p.YearValue = years.ServiceYear
    GROUP BY r.Region, years.ServiceYear
)
SELECT
    Region,
    ServiceYear,
    CASE WHEN counties_with_sex_rows = 0 THEN NULL ELSE numerator END AS numerator,
    reported_population AS denominator,
    counties_with_population,
    expected_counties,
    counties_with_sex_rows,
    CASE WHEN counties_with_sex_rows = 0 OR reported_population IS NULL OR reported_population = 0 THEN NULL
         ELSE CAST(numerator * 1000.0 / reported_population AS decimal(10,1)) END AS ed_rate_per_1000
FROM ed_regions
ORDER BY Region, ServiceYear;
GO

WITH regions AS (
    SELECT 'Bay Area' AS Region, County
    FROM dbo.dim_county
    WHERE IsBayArea = 1
    UNION ALL
    SELECT 'California', County
    FROM dbo.dim_county
    WHERE IsCaliforniaResident = 1
),
ama_county AS (
    SELECT
        PatientCounty,
        ServiceYear,
        SUM(Encounters) AS denominator,
        SUM(CASE WHEN Disposition = 'Left Against Medical Advice' THEN Encounters END) AS numerator,
        SUM(CASE WHEN AnnotationCode IS NOT NULL THEN 1 ELSE 0 END) AS suppressed_cells
    FROM dbo.fact_ed_disposition
    GROUP BY PatientCounty, ServiceYear
),
payer_county AS (
    SELECT
        PatientCounty,
        ServiceYear,
        SUM(Encounters) AS denominator,
        SUM(CASE WHEN ExpectedPayer = 'Medi-Cal' THEN Encounters END) AS numerator,
        SUM(CASE WHEN AnnotationCode IS NOT NULL THEN 1 ELSE 0 END) AS suppressed_cells
    FROM dbo.fact_ed_payer
    GROUP BY PatientCounty, ServiceYear
),
county_measures AS (
    SELECT 'ama_rate' AS Measure, PatientCounty, ServiceYear, numerator, denominator, suppressed_cells
    FROM ama_county
    UNION ALL
    SELECT 'medi_cal_share', PatientCounty, ServiceYear, numerator, denominator, suppressed_cells
    FROM payer_county
),
region_counts AS (
    SELECT Region, COUNT(*) AS expected_counties
    FROM regions
    GROUP BY Region
),
regional_measures AS (
    SELECT
        m.Measure,
        r.Region,
        m.ServiceYear,
        SUM(m.numerator) AS numerator,
        SUM(m.denominator) AS denominator,
        SUM(m.suppressed_cells) AS suppressed_cells,
        COUNT(DISTINCT r.County) AS counties_with_source_rows
    FROM regions AS r
    JOIN county_measures AS m ON m.PatientCounty = r.County
    GROUP BY m.Measure, r.Region, m.ServiceYear
)
SELECT
    Measure,
    Region,
    ServiceYear,
    numerator,
    denominator,
    suppressed_cells,
    counties_with_source_rows,
    region_counts.expected_counties,
    CASE WHEN numerator IS NULL OR denominator IS NULL OR denominator = 0 THEN NULL
         WHEN Measure = 'ama_rate' THEN CAST(numerator * 1000.0 / denominator AS decimal(10,1))
         ELSE CAST(numerator * 100.0 / denominator AS decimal(10,1)) END AS regional_value
FROM regional_measures
JOIN region_counts ON region_counts.Region = regional_measures.Region
ORDER BY Measure, Region, ServiceYear;
GO

/* A6) PQI regional guard.
       California is the published statewide HCAI row. Do not aggregate the
       Bay Area county risk-adjusted rates into a synthetic regional rate. */
SELECT
    p.PqiCode,
    p.YearValue,
    COUNT(CASE WHEN c.IsBayArea = 1 THEN 1 END) AS bay_area_county_rows,
    MAX(CASE WHEN p.County = 'STATEWIDE'
             THEN CASE WHEN p.AnnotationCode IS NOT NULL THEN NULL
                       WHEN p.YearValue <= 2015 THEN p.RiskAdjRateIcd9
                       ELSE p.RiskAdjRateIcd10 END END) AS statewide_rate_per_100k,
    MAX(CASE WHEN p.County = 'STATEWIDE' THEN p.AnnotationCode END) AS statewide_annotation
FROM dbo.fact_pqi AS p
LEFT JOIN dbo.dim_county AS c ON c.County = p.County
WHERE p.PqiCode IN ('90', '15')
GROUP BY p.PqiCode, p.YearValue
ORDER BY p.PqiCode, p.YearValue;
GO

/* A6) Payer vs. sex file reconciliation (M7-9) for every year, Bay Area county,
       Bay Area total, and California resident total. Keeps visit totals and
       payer denominators independent while exposing signed differences. */
WITH sex_county AS (
    SELECT PatientCounty, ServiceYear, SUM(Encounters) AS sex_total
    FROM dbo.fact_ed_sex
    GROUP BY PatientCounty, ServiceYear
),
payer_county AS (
    SELECT
        PatientCounty,
        ServiceYear,
        SUM(COALESCE(Encounters, 0)) AS payer_total,
        SUM(CASE WHEN AnnotationCode IS NOT NULL THEN 1 ELSE 0 END) AS payer_suppressed_cells
    FROM dbo.fact_ed_expected_payer
    GROUP BY PatientCounty, ServiceYear
),
disp_county AS (
    SELECT
        PatientCounty,
        ServiceYear,
        SUM(COALESCE(Encounters, 0)) AS disposition_total,
        SUM(CASE WHEN AnnotationCode IS NOT NULL THEN 1 ELSE 0 END) AS disposition_suppressed_cells
    FROM dbo.fact_ed_disposition
    GROUP BY PatientCounty, ServiceYear
),
scopes AS (
    SELECT County AS ScopeName, County, 1 AS SortOrder
    FROM dbo.dim_county
    WHERE IsBayArea = 1
    UNION ALL
    SELECT 'Bay Area', County, 2
    FROM dbo.dim_county
    WHERE IsBayArea = 1
    UNION ALL
    SELECT 'California', County, 3
    FROM dbo.dim_county
    WHERE IsCaliforniaResident = 1
)
SELECT
    sc.ScopeName,
    s.ServiceYear,
    SUM(s.sex_total) AS sex_total,
    SUM(COALESCE(p.payer_total, 0)) AS payer_total,
    SUM(COALESCE(d.disposition_total, 0)) AS disposition_total,
    SUM(s.sex_total) - SUM(COALESCE(p.payer_total, 0)) AS difference,
    SUM(COALESCE(p.payer_suppressed_cells, 0)) AS payer_suppressed_cells,
    SUM(COALESCE(d.disposition_suppressed_cells, 0)) AS disposition_suppressed_cells,
    CASE WHEN SUM(s.sex_total) - SUM(COALESCE(p.payer_total, 0)) = 0 THEN 'matched' ELSE 'unresolved' END AS resolution_status
FROM scopes AS sc
JOIN sex_county AS s ON s.PatientCounty = sc.County
LEFT JOIN payer_county AS p ON p.PatientCounty = sc.County AND p.ServiceYear = s.ServiceYear
LEFT JOIN disp_county AS d ON d.PatientCounty = sc.County AND d.ServiceYear = s.ServiceYear
GROUP BY sc.SortOrder, sc.ScopeName, s.ServiceYear
ORDER BY sc.SortOrder, sc.ScopeName, s.ServiceYear;
GO

