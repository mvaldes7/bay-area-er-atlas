/*
  Load the downloaded CSVs into staging, then into typed tables.

  Option A — SSMS Import Wizard (easiest if BULK INSERT is blocked):
    Right-click the database > Tasks > Import Data.
    Data source: Flat File. Pick each CSV in the data folder.
    Code page: 65001 (UTF-8). Text qualifier: ".
    Check "Column names in the first data row".
    Destination table: the matching stg_* table created in 01_create_tables.sql.
    The PQI file has a UTF-8 BOM on the Year header; the wizard usually strips it.
    The type-of-care file header is "Discharges,," — map the last two columns
    to AnnotationCode and AnnotationDesc.
    Then skip to the "Copy staging into typed tables" section below.

  Option B — BULK INSERT (SQL Server 2017+; the service account must be
  able to read the folder). Copy the data folder to the machine that hosts
  SQL Server, then set @DataPath. FORMAT='CSV' understands quoted commas
  and CRLF line endings.
*/

USE HcaiBayArea;  -- change if you used a different database name
GO

DECLARE @DataPath nvarchar(4000) = N'C:\er-project\data\';  -- trailing backslash
-- Example if you copied the repo as-is: N'C:\Users\<you>\Documents\er-project\data\'

DECLARE @sql nvarchar(max);

;WITH files AS (
    SELECT * FROM (VALUES
        ('stg_ed_sex',                'ed_sex_by_county.csv'),
        ('stg_ed_payer',              'ed_expected_payer_by_county.csv'),
        ('stg_ed_disposition',        'ed_disposition_by_county.csv'),
        ('stg_ed_race',               'ed_racegroup_by_county.csv'),
        ('stg_ip_sex',                'ip_sex_by_county.csv'),
        ('stg_ip_payer',              'ip_expected_payer_by_county.csv'),
        ('stg_ip_disposition',        'ip_disposition_by_county.csv'),
        ('stg_ip_mdc',                'ip_mdc_by_county.csv'),
        ('stg_ip_msdrg',              'ip_msdrg_by_county.csv'),  -- ~493k rows, 37 MB
        ('stg_ip_race',               'ip_racegroup_by_county.csv'),
        ('stg_ip_admission_source',   'ip_admission_source_by_county.csv'),
        ('stg_ip_type_of_care',       'ip_type_of_care_by_county.csv'),
        ('stg_ed_facility',           'ed_encounters_by_facility_2012-2025.csv'),
        ('stg_pqi',                   'pqi_preventable_hospitalizations_by_county_2005-2024.csv'),
        ('stg_population',            'dof_e2_county_population_2010-2025.csv')
    ) v(TableName, FileName)
)
SELECT @sql = STRING_AGG(
    N'TRUNCATE TABLE dbo.' + TableName + N';
BULK INSERT dbo.' + TableName + N'
FROM ''' + @DataPath + FileName + N'''
WITH (
    FORMAT = ''CSV'',
    FIRSTROW = 2,
    CODEPAGE = ''65001'',
    TABLOCK,
    KEEPNULLS
);
', CHAR(10))
FROM files;

PRINT @sql;        -- review before executing
-- EXEC sp_executesql @sql;
GO

/* ---------- Copy staging into typed tables ---------- */
/* Run this after staging is loaded, whether by BULK INSERT or the wizard. */

USE HcaiBayArea;
GO

TRUNCATE TABLE dbo.dim_county;
INSERT INTO dbo.dim_county (County, IsBayArea, IsCaliforniaResident, Region)
SELECT DISTINCT
    PatientCounty,
    CASE WHEN PatientCounty IN (
        'Alameda','Contra Costa','Marin','Napa','San Francisco',
        'San Mateo','Santa Clara','Solano','Sonoma') THEN 1 ELSE 0 END,
    CASE WHEN PatientCounty IN ('Out of State/Homeless','Invalid/Blank') THEN 0 ELSE 1 END,
    CASE WHEN PatientCounty IN (
        'Alameda','Contra Costa','Marin','Napa','San Francisco',
        'San Mateo','Santa Clara','Solano','Sonoma') THEN 'Bay Area' ELSE 'Other' END
FROM dbo.stg_ed_sex;
GO

TRUNCATE TABLE dbo.dim_population;
INSERT INTO dbo.dim_population (County, YearValue, Population, SourceVintage)
SELECT
    County,
    TRY_CONVERT(int, YearValue),
    dbo.fn_to_bigint(Population),
    CASE WHEN TRY_CONVERT(int, YearValue) <= 2019
         THEN 'DOF E-2 July 2010-2019 workbook'
         ELSE 'DOF E-2 July 2020-2025 Feb 2026 release (2025 preliminary)'
    END
FROM dbo.stg_population
WHERE TRY_CONVERT(int, YearValue) IS NOT NULL
  AND dbo.fn_to_bigint(Population) IS NOT NULL;
GO

TRUNCATE TABLE dbo.fact_ed_sex;
INSERT INTO dbo.fact_ed_sex (PatientCounty, ServiceYear, Gender, Encounters, AnnotationCode, AnnotationDesc)
SELECT PatientCounty, TRY_CONVERT(int, ServiceYear), Gender,
       dbo.fn_to_int(Encounters), TRY_CONVERT(tinyint, AnnotationCode), AnnotationDesc
FROM dbo.stg_ed_sex
WHERE TRY_CONVERT(int, ServiceYear) IS NOT NULL;
GO

TRUNCATE TABLE dbo.fact_ed_payer;
INSERT INTO dbo.fact_ed_payer (PatientCounty, ServiceYear, ExpectedPayer, PayerGroup, Encounters, AnnotationCode, AnnotationDesc)
SELECT PatientCounty, TRY_CONVERT(int, ServiceYear), ExpectedPayer,
       dbo.fn_payer_group(ExpectedPayer, TRY_CONVERT(int, ServiceYear)),
       dbo.fn_to_int(Encounters), TRY_CONVERT(tinyint, AnnotationCode), AnnotationDesc
FROM dbo.stg_ed_payer
WHERE TRY_CONVERT(int, ServiceYear) IS NOT NULL;
GO

TRUNCATE TABLE dbo.fact_ed_disposition;
INSERT INTO dbo.fact_ed_disposition (PatientCounty, ServiceYear, Disposition, Encounters, AnnotationCode, AnnotationDesc)
SELECT PatientCounty, TRY_CONVERT(int, ServiceYear), Disposition,
       dbo.fn_to_int(Encounters), TRY_CONVERT(tinyint, AnnotationCode), AnnotationDesc
FROM dbo.stg_ed_disposition
WHERE TRY_CONVERT(int, ServiceYear) IS NOT NULL;
GO

TRUNCATE TABLE dbo.fact_ed_race;
INSERT INTO dbo.fact_ed_race (PatientCounty, ServiceYear, RaceGroup, Encounters, AnnotationCode, AnnotationDesc)
SELECT PatientCounty, TRY_CONVERT(int, ServiceYear), RaceGroup,
       dbo.fn_to_int(Encounters), TRY_CONVERT(tinyint, AnnotationCode), AnnotationDesc
FROM dbo.stg_ed_race
WHERE TRY_CONVERT(int, ServiceYear) IS NOT NULL;
GO

TRUNCATE TABLE dbo.fact_ip_sex;
INSERT INTO dbo.fact_ip_sex (PatientCounty, DischargeYear, Sex, Discharges, AnnotationCode, AnnotationDesc)
SELECT PatientCounty, TRY_CONVERT(int, DischargeYear), Sex,
       dbo.fn_to_int(Discharges), TRY_CONVERT(tinyint, AnnotationCode), AnnotationDesc
FROM dbo.stg_ip_sex
WHERE TRY_CONVERT(int, DischargeYear) IS NOT NULL;
GO

TRUNCATE TABLE dbo.fact_ip_payer;
INSERT INTO dbo.fact_ip_payer (PatientCounty, DischargeYear, Payer, PayerGroup, Discharges, AnnotationCode, AnnotationDesc)
SELECT PatientCounty, TRY_CONVERT(int, DischargeYear), Payer,
       dbo.fn_payer_group(Payer, TRY_CONVERT(int, DischargeYear)),
       dbo.fn_to_int(Discharges), TRY_CONVERT(tinyint, AnnotationCode), AnnotationDesc
FROM dbo.stg_ip_payer
WHERE TRY_CONVERT(int, DischargeYear) IS NOT NULL;
GO

TRUNCATE TABLE dbo.fact_ip_disposition;
INSERT INTO dbo.fact_ip_disposition (PatientCounty, DischargeYear, Disposition, Discharges, AnnotationCode, AnnotationDesc)
SELECT PatientCounty, TRY_CONVERT(int, DischargeYear), Disposition,
       dbo.fn_to_int(Discharges), TRY_CONVERT(tinyint, AnnotationCode), AnnotationDesc
FROM dbo.stg_ip_disposition
WHERE TRY_CONVERT(int, DischargeYear) IS NOT NULL;
GO

TRUNCATE TABLE dbo.fact_ip_mdc;
INSERT INTO dbo.fact_ip_mdc (PatientCounty, DischargeYear, MdcCode, MdcDesc, Discharges, AnnotationCode, AnnotationDesc)
SELECT PatientCounty, TRY_CONVERT(int, DischargeYear), MdcCode, MdcDesc,
       dbo.fn_to_int(Discharges), TRY_CONVERT(tinyint, AnnotationCode), AnnotationDesc
FROM dbo.stg_ip_mdc
WHERE TRY_CONVERT(int, DischargeYear) IS NOT NULL;
GO

TRUNCATE TABLE dbo.fact_ip_msdrg;
INSERT INTO dbo.fact_ip_msdrg (PatientCounty, DischargeYear, MsdrgCode, Msdrg, Discharges, AnnotationCode, AnnotationDesc)
SELECT PatientCounty, TRY_CONVERT(int, DischargeYear), MsdrgCode, Msdrg,
       dbo.fn_to_int(Discharges), TRY_CONVERT(tinyint, AnnotationCode), AnnotationDesc
FROM dbo.stg_ip_msdrg
WHERE TRY_CONVERT(int, DischargeYear) IS NOT NULL;
GO

TRUNCATE TABLE dbo.fact_ip_race;
INSERT INTO dbo.fact_ip_race (PatientCounty, DischargeYear, RaceGroup, Discharges, AnnotationCode, AnnotationDesc)
SELECT PatientCounty, TRY_CONVERT(int, DischargeYear), RaceGroup,
       dbo.fn_to_int(Discharges), TRY_CONVERT(tinyint, AnnotationCode), AnnotationDesc
FROM dbo.stg_ip_race
WHERE TRY_CONVERT(int, DischargeYear) IS NOT NULL;
GO

TRUNCATE TABLE dbo.fact_ip_admission_source;
INSERT INTO dbo.fact_ip_admission_source (PatientCounty, DischargeYear, AdmissionSource, Discharges, AnnotationCode, AnnotationDesc)
SELECT PatientCounty, TRY_CONVERT(int, DischargeYear), AdmissionSource,
       dbo.fn_to_int(Discharges), TRY_CONVERT(tinyint, AnnotationCode), AnnotationDesc
FROM dbo.stg_ip_admission_source
WHERE TRY_CONVERT(int, DischargeYear) IS NOT NULL;
GO

TRUNCATE TABLE dbo.fact_ip_type_of_care;
INSERT INTO dbo.fact_ip_type_of_care (PatientCounty, DischargeYear, TypeOfCare, Discharges, AnnotationCode, AnnotationDesc)
SELECT PatientCounty, TRY_CONVERT(int, DischargeYear), TypeOfCare,
       dbo.fn_to_int(Discharges), TRY_CONVERT(tinyint, AnnotationCode), AnnotationDesc
FROM dbo.stg_ip_type_of_care
WHERE TRY_CONVERT(int, DischargeYear) IS NOT NULL;
GO

TRUNCATE TABLE dbo.fact_ed_facility;
INSERT INTO dbo.fact_ed_facility (ServiceYear, OshpdId, FacilityName, FacilityCounty, ErServiceLevel, EncounterType, EncounterCount)
SELECT TRY_CONVERT(int, ServiceYear), OshpdId, FacilityName,
       -- "SAN FRANCISCO" -> "San Francisco" to match dim_county
       FacilityCounty,
       ErServiceLevel, EncounterType, dbo.fn_to_int(EncounterCount)
FROM dbo.stg_ed_facility
WHERE TRY_CONVERT(int, ServiceYear) IS NOT NULL;
GO

-- Optional: normalize facility county names to title case in a follow-up UPDATE
UPDATE dbo.fact_ed_facility
SET FacilityCounty = CASE FacilityCounty
    WHEN 'ALAMEDA' THEN 'Alameda'
    WHEN 'CONTRA COSTA' THEN 'Contra Costa'
    WHEN 'MARIN' THEN 'Marin'
    WHEN 'NAPA' THEN 'Napa'
    WHEN 'SAN FRANCISCO' THEN 'San Francisco'
    WHEN 'SAN MATEO' THEN 'San Mateo'
    WHEN 'SANTA CLARA' THEN 'Santa Clara'
    WHEN 'SOLANO' THEN 'Solano'
    WHEN 'SONOMA' THEN 'Sonoma'
    ELSE FacilityCounty
END;
GO

TRUNCATE TABLE dbo.fact_pqi;
INSERT INTO dbo.fact_pqi (
    YearValue, County, PqiCode, PqiDescription,
    CountIcd9, PopulationIcd9, ObsRateIcd9, RiskAdjRateIcd9,
    CountIcd10, PopulationIcd10, ObsRateIcd10, RiskAdjRateIcd10,
    AnnotationCode, AnnotationDesc)
SELECT
    TRY_CONVERT(int, YearValue), County, PqiCode, PqiDescription,
    dbo.fn_to_int(CountIcd9), dbo.fn_to_bigint(PopulationIcd9),
    dbo.fn_to_dec(ObsRateIcd9), dbo.fn_to_dec(RiskAdjRateIcd9),
    dbo.fn_to_int(CountIcd10), dbo.fn_to_bigint(PopulationIcd10),
    dbo.fn_to_dec(ObsRateIcd10), dbo.fn_to_dec(RiskAdjRateIcd10),
    TRY_CONVERT(tinyint, AnnotationCode), AnnotationDesc
FROM dbo.stg_pqi
WHERE TRY_CONVERT(int, YearValue) IS NOT NULL;
GO

-- Row-count check (compare to the inventory)
SELECT 'fact_ed_sex' AS tbl, COUNT(*) AS n FROM dbo.fact_ed_sex
UNION ALL SELECT 'fact_ed_payer', COUNT(*) FROM dbo.fact_ed_payer
UNION ALL SELECT 'fact_ed_disposition', COUNT(*) FROM dbo.fact_ed_disposition
UNION ALL SELECT 'fact_ip_sex', COUNT(*) FROM dbo.fact_ip_sex
UNION ALL SELECT 'fact_ip_payer', COUNT(*) FROM dbo.fact_ip_payer
UNION ALL SELECT 'fact_ip_mdc', COUNT(*) FROM dbo.fact_ip_mdc
UNION ALL SELECT 'fact_ip_msdrg', COUNT(*) FROM dbo.fact_ip_msdrg
UNION ALL SELECT 'fact_ed_facility', COUNT(*) FROM dbo.fact_ed_facility
UNION ALL SELECT 'fact_pqi', COUNT(*) FROM dbo.fact_pqi
UNION ALL SELECT 'dim_population', COUNT(*) FROM dbo.dim_population
ORDER BY tbl;
GO
