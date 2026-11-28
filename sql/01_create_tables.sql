/*
  HCAI Bay Area ED / inpatient project
  SQL Server schema (SSMS)

  1) Create a database (optional):
       CREATE DATABASE HcaiBayArea;
       GO
       USE HcaiBayArea;
       GO
  2) Run this script.
  3) Load CSVs with 02_load_data.sql (BULK INSERT) or the SSMS Import Wizard into the stg_* tables.
  4) Run the load section at the bottom of 02_load_data.sql to copy staging into typed tables.
  5) Run 03_analysis_queries.sql.

  CSVs use CRLF line endings. Some fields are quoted and contain commas
  (MDC descriptions, PQI counts like "1,102,068"). SQL Server 2017+
  BULK INSERT ... WITH (FORMAT = 'CSV') handles that.
*/

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

/* ---------- Staging (all varchar; matches the downloaded CSV headers) ---------- */

IF OBJECT_ID('dbo.stg_ed_sex','U') IS NOT NULL DROP TABLE dbo.stg_ed_sex;
CREATE TABLE dbo.stg_ed_sex (
    PatientCounty     varchar(100) NULL,
    ServiceYear       varchar(20)  NULL,
    Gender            varchar(100) NULL,
    Encounters        varchar(50)  NULL,
    AnnotationCode    varchar(20)  NULL,
    AnnotationDesc    varchar(200) NULL
);

IF OBJECT_ID('dbo.stg_ed_payer','U') IS NOT NULL DROP TABLE dbo.stg_ed_payer;
CREATE TABLE dbo.stg_ed_payer (
    PatientCounty     varchar(100) NULL,
    ServiceYear       varchar(20)  NULL,
    ExpectedPayer     varchar(200) NULL,
    Encounters        varchar(50)  NULL,
    AnnotationCode    varchar(20)  NULL,
    AnnotationDesc    varchar(200) NULL
);

IF OBJECT_ID('dbo.stg_ed_disposition','U') IS NOT NULL DROP TABLE dbo.stg_ed_disposition;
CREATE TABLE dbo.stg_ed_disposition (
    PatientCounty     varchar(100) NULL,
    ServiceYear       varchar(20)  NULL,
    Disposition       varchar(200) NULL,
    Encounters        varchar(50)  NULL,
    AnnotationCode    varchar(20)  NULL,
    AnnotationDesc    varchar(200) NULL
);

IF OBJECT_ID('dbo.stg_ed_race','U') IS NOT NULL DROP TABLE dbo.stg_ed_race;
CREATE TABLE dbo.stg_ed_race (
    PatientCounty     varchar(100) NULL,
    ServiceYear       varchar(20)  NULL,
    RaceGroup         varchar(200) NULL,
    Encounters        varchar(50)  NULL,
    AnnotationCode    varchar(20)  NULL,
    AnnotationDesc    varchar(200) NULL
);

IF OBJECT_ID('dbo.stg_ip_sex','U') IS NOT NULL DROP TABLE dbo.stg_ip_sex;
CREATE TABLE dbo.stg_ip_sex (
    PatientCounty     varchar(100) NULL,
    DischargeYear     varchar(20)  NULL,
    Sex               varchar(100) NULL,
    Discharges        varchar(50)  NULL,
    AnnotationCode    varchar(20)  NULL,
    AnnotationDesc    varchar(200) NULL
);

IF OBJECT_ID('dbo.stg_ip_payer','U') IS NOT NULL DROP TABLE dbo.stg_ip_payer;
CREATE TABLE dbo.stg_ip_payer (
    PatientCounty     varchar(100) NULL,
    DischargeYear     varchar(20)  NULL,
    Payer             varchar(200) NULL,
    Discharges        varchar(50)  NULL,
    AnnotationCode    varchar(20)  NULL,
    AnnotationDesc    varchar(200) NULL
);

IF OBJECT_ID('dbo.stg_ip_disposition','U') IS NOT NULL DROP TABLE dbo.stg_ip_disposition;
CREATE TABLE dbo.stg_ip_disposition (
    PatientCounty     varchar(100) NULL,
    DischargeYear     varchar(20)  NULL,
    Disposition       varchar(200) NULL,
    Discharges        varchar(50)  NULL,
    AnnotationCode    varchar(20)  NULL,
    AnnotationDesc    varchar(200) NULL
);

IF OBJECT_ID('dbo.stg_ip_mdc','U') IS NOT NULL DROP TABLE dbo.stg_ip_mdc;
CREATE TABLE dbo.stg_ip_mdc (
    PatientCounty     varchar(100) NULL,
    DischargeYear     varchar(20)  NULL,
    MdcCode           varchar(20)  NULL,
    MdcDesc           varchar(300) NULL,
    Discharges        varchar(50)  NULL,
    AnnotationCode    varchar(20)  NULL,
    AnnotationDesc    varchar(200) NULL
);

IF OBJECT_ID('dbo.stg_ip_msdrg','U') IS NOT NULL DROP TABLE dbo.stg_ip_msdrg;
CREATE TABLE dbo.stg_ip_msdrg (
    PatientCounty     varchar(100) NULL,
    DischargeYear     varchar(20)  NULL,
    Msdrg             varchar(300) NULL,
    MsdrgCode         varchar(20)  NULL,
    Discharges        varchar(50)  NULL,
    AnnotationCode    varchar(20)  NULL,
    AnnotationDesc    varchar(200) NULL
);

IF OBJECT_ID('dbo.stg_ip_race','U') IS NOT NULL DROP TABLE dbo.stg_ip_race;
CREATE TABLE dbo.stg_ip_race (
    PatientCounty     varchar(100) NULL,
    DischargeYear     varchar(20)  NULL,
    RaceGroup         varchar(200) NULL,
    Discharges        varchar(50)  NULL,
    AnnotationCode    varchar(20)  NULL,
    AnnotationDesc    varchar(200) NULL
);

IF OBJECT_ID('dbo.stg_ip_admission_source','U') IS NOT NULL DROP TABLE dbo.stg_ip_admission_source;
CREATE TABLE dbo.stg_ip_admission_source (
    PatientCounty     varchar(100) NULL,
    DischargeYear     varchar(20)  NULL,
    AdmissionSource   varchar(200) NULL,
    Discharges        varchar(50)  NULL,
    AnnotationCode    varchar(20)  NULL,
    AnnotationDesc    varchar(200) NULL
);

IF OBJECT_ID('dbo.stg_ip_type_of_care','U') IS NOT NULL DROP TABLE dbo.stg_ip_type_of_care;
CREATE TABLE dbo.stg_ip_type_of_care (
    PatientCounty     varchar(100) NULL,
    DischargeYear     varchar(20)  NULL,
    TypeOfCare        varchar(200) NULL,
    Discharges        varchar(50)  NULL,
    AnnotationCode    varchar(20)  NULL,
    AnnotationDesc    varchar(200) NULL
);

IF OBJECT_ID('dbo.stg_ed_facility','U') IS NOT NULL DROP TABLE dbo.stg_ed_facility;
CREATE TABLE dbo.stg_ed_facility (
    ServiceYear       varchar(20)  NULL,
    OshpdId           varchar(20)  NULL,
    FacilityName      varchar(300) NULL,
    FacilityCounty    varchar(100) NULL,
    ErServiceLevel    varchar(100) NULL,
    EncounterType     varchar(50)  NULL,
    EncounterCount    varchar(50)  NULL
);

IF OBJECT_ID('dbo.stg_pqi','U') IS NOT NULL DROP TABLE dbo.stg_pqi;
CREATE TABLE dbo.stg_pqi (
    YearValue         varchar(20)  NULL,
    County            varchar(100) NULL,
    PqiCode           varchar(20)  NULL,
    PqiDescription    varchar(300) NULL,
    CountIcd9         varchar(50)  NULL,
    PopulationIcd9    varchar(50)  NULL,
    ObsRateIcd9       varchar(50)  NULL,
    RiskAdjRateIcd9   varchar(50)  NULL,
    CountIcd10        varchar(50)  NULL,
    PopulationIcd10   varchar(50)  NULL,
    ObsRateIcd10      varchar(50)  NULL,
    RiskAdjRateIcd10  varchar(50)  NULL,
    AnnotationCode    varchar(20)  NULL,
    AnnotationDesc    varchar(200) NULL
);

IF OBJECT_ID('dbo.stg_population','U') IS NOT NULL DROP TABLE dbo.stg_population;
CREATE TABLE dbo.stg_population (
    County            varchar(100) NULL,
    YearValue         varchar(20)  NULL,
    Population        varchar(50)  NULL
);
GO

/* ---------- Typed tables ---------- */

IF OBJECT_ID('dbo.dim_county','U') IS NOT NULL DROP TABLE dbo.dim_county;
CREATE TABLE dbo.dim_county (
    County            varchar(100) NOT NULL PRIMARY KEY,
    IsBayArea         bit          NOT NULL,
    IsCaliforniaResident bit      NOT NULL,
    Region            varchar(50)  NULL
);

IF OBJECT_ID('dbo.dim_population','U') IS NOT NULL DROP TABLE dbo.dim_population;
CREATE TABLE dbo.dim_population (
    County            varchar(100) NOT NULL,
    YearValue         int          NOT NULL,
    Population        bigint       NOT NULL,
    SourceVintage     varchar(100) NOT NULL,
    CONSTRAINT PK_dim_population PRIMARY KEY (County, YearValue)
);

IF OBJECT_ID('dbo.fact_ed_sex','U') IS NOT NULL DROP TABLE dbo.fact_ed_sex;
CREATE TABLE dbo.fact_ed_sex (
    PatientCounty     varchar(100) NOT NULL,
    ServiceYear       int          NOT NULL,
    Gender            varchar(100) NOT NULL,
    Encounters        int          NULL,  -- NULL = suppressed
    AnnotationCode    tinyint      NULL,
    AnnotationDesc    varchar(200) NULL,
    CONSTRAINT PK_fact_ed_sex PRIMARY KEY (PatientCounty, ServiceYear, Gender)
);

IF OBJECT_ID('dbo.fact_ed_payer','U') IS NOT NULL DROP TABLE dbo.fact_ed_payer;
CREATE TABLE dbo.fact_ed_payer (
    PatientCounty     varchar(100) NOT NULL,
    ServiceYear       int          NOT NULL,
    ExpectedPayer     varchar(200) NOT NULL,
    PayerGroup        varchar(50)  NOT NULL, -- Medi-Cal, Private, Medicare, Self-pay/uninsured, Other
    Encounters        int          NULL,
    AnnotationCode    tinyint      NULL,
    AnnotationDesc    varchar(200) NULL,
    CONSTRAINT PK_fact_ed_payer PRIMARY KEY (PatientCounty, ServiceYear, ExpectedPayer)
);

IF OBJECT_ID('dbo.fact_ed_disposition','U') IS NOT NULL DROP TABLE dbo.fact_ed_disposition;
CREATE TABLE dbo.fact_ed_disposition (
    PatientCounty     varchar(100) NOT NULL,
    ServiceYear       int          NOT NULL,
    Disposition       varchar(200) NOT NULL,
    Encounters        int          NULL,
    AnnotationCode    tinyint      NULL,
    AnnotationDesc    varchar(200) NULL,
    CONSTRAINT PK_fact_ed_disposition PRIMARY KEY (PatientCounty, ServiceYear, Disposition)
);

IF OBJECT_ID('dbo.fact_ed_race','U') IS NOT NULL DROP TABLE dbo.fact_ed_race;
CREATE TABLE dbo.fact_ed_race (
    PatientCounty     varchar(100) NOT NULL,
    ServiceYear       int          NOT NULL,
    RaceGroup         varchar(200) NOT NULL,
    Encounters        int          NULL,
    AnnotationCode    tinyint      NULL,
    AnnotationDesc    varchar(200) NULL,
    CONSTRAINT PK_fact_ed_race PRIMARY KEY (PatientCounty, ServiceYear, RaceGroup)
);

IF OBJECT_ID('dbo.fact_ip_sex','U') IS NOT NULL DROP TABLE dbo.fact_ip_sex;
CREATE TABLE dbo.fact_ip_sex (
    PatientCounty     varchar(100) NOT NULL,
    DischargeYear     int          NOT NULL,
    Sex               varchar(100) NOT NULL,
    Discharges        int          NULL,
    AnnotationCode    tinyint      NULL,
    AnnotationDesc    varchar(200) NULL,
    CONSTRAINT PK_fact_ip_sex PRIMARY KEY (PatientCounty, DischargeYear, Sex)
);

IF OBJECT_ID('dbo.fact_ip_payer','U') IS NOT NULL DROP TABLE dbo.fact_ip_payer;
CREATE TABLE dbo.fact_ip_payer (
    PatientCounty     varchar(100) NOT NULL,
    DischargeYear     int          NOT NULL,
    Payer             varchar(200) NOT NULL,
    PayerGroup        varchar(50)  NOT NULL,
    Discharges        int          NULL,
    AnnotationCode    tinyint      NULL,
    AnnotationDesc    varchar(200) NULL,
    CONSTRAINT PK_fact_ip_payer PRIMARY KEY (PatientCounty, DischargeYear, Payer)
);

IF OBJECT_ID('dbo.fact_ip_disposition','U') IS NOT NULL DROP TABLE dbo.fact_ip_disposition;
CREATE TABLE dbo.fact_ip_disposition (
    PatientCounty     varchar(100) NOT NULL,
    DischargeYear     int          NOT NULL,
    Disposition       varchar(200) NOT NULL,
    Discharges        int          NULL,
    AnnotationCode    tinyint      NULL,
    AnnotationDesc    varchar(200) NULL,
    CONSTRAINT PK_fact_ip_disposition PRIMARY KEY (PatientCounty, DischargeYear, Disposition)
);

IF OBJECT_ID('dbo.fact_ip_mdc','U') IS NOT NULL DROP TABLE dbo.fact_ip_mdc;
CREATE TABLE dbo.fact_ip_mdc (
    PatientCounty     varchar(100) NOT NULL,
    DischargeYear     int          NOT NULL,
    MdcCode           varchar(20)  NOT NULL,
    MdcDesc           varchar(300) NULL,
    Discharges        int          NULL,
    AnnotationCode    tinyint      NULL,
    AnnotationDesc    varchar(200) NULL,
    CONSTRAINT PK_fact_ip_mdc PRIMARY KEY (PatientCounty, DischargeYear, MdcCode)
);

IF OBJECT_ID('dbo.fact_ip_msdrg','U') IS NOT NULL DROP TABLE dbo.fact_ip_msdrg;
CREATE TABLE dbo.fact_ip_msdrg (
    PatientCounty     varchar(100) NOT NULL,
    DischargeYear     int          NOT NULL,
    MsdrgCode         varchar(20)  NOT NULL,
    Msdrg             varchar(300) NULL,
    Discharges        int          NULL,
    AnnotationCode    tinyint      NULL,
    AnnotationDesc    varchar(200) NULL,
    CONSTRAINT PK_fact_ip_msdrg PRIMARY KEY (PatientCounty, DischargeYear, MsdrgCode)
);

IF OBJECT_ID('dbo.fact_ip_race','U') IS NOT NULL DROP TABLE dbo.fact_ip_race;
CREATE TABLE dbo.fact_ip_race (
    PatientCounty     varchar(100) NOT NULL,
    DischargeYear     int          NOT NULL,
    RaceGroup         varchar(200) NOT NULL,
    Discharges        int          NULL,
    AnnotationCode    tinyint      NULL,
    AnnotationDesc    varchar(200) NULL,
    CONSTRAINT PK_fact_ip_race PRIMARY KEY (PatientCounty, DischargeYear, RaceGroup)
);

IF OBJECT_ID('dbo.fact_ip_admission_source','U') IS NOT NULL DROP TABLE dbo.fact_ip_admission_source;
CREATE TABLE dbo.fact_ip_admission_source (
    PatientCounty     varchar(100) NOT NULL,
    DischargeYear     int          NOT NULL,
    AdmissionSource   varchar(200) NOT NULL,
    Discharges        int          NULL,
    AnnotationCode    tinyint      NULL,
    AnnotationDesc    varchar(200) NULL,
    CONSTRAINT PK_fact_ip_admission_source PRIMARY KEY (PatientCounty, DischargeYear, AdmissionSource)
);

IF OBJECT_ID('dbo.fact_ip_type_of_care','U') IS NOT NULL DROP TABLE dbo.fact_ip_type_of_care;
CREATE TABLE dbo.fact_ip_type_of_care (
    PatientCounty     varchar(100) NOT NULL,
    DischargeYear     int          NOT NULL,
    TypeOfCare        varchar(200) NOT NULL,
    Discharges        int          NULL,
    AnnotationCode    tinyint      NULL,
    AnnotationDesc    varchar(200) NULL,
    CONSTRAINT PK_fact_ip_type_of_care PRIMARY KEY (PatientCounty, DischargeYear, TypeOfCare)
);

IF OBJECT_ID('dbo.fact_ed_facility','U') IS NOT NULL DROP TABLE dbo.fact_ed_facility;
CREATE TABLE dbo.fact_ed_facility (
    ServiceYear       int          NOT NULL,
    OshpdId           varchar(20)  NOT NULL,
    FacilityName      varchar(300) NULL,
    FacilityCounty    varchar(100) NOT NULL,
    ErServiceLevel    varchar(100) NULL,
    EncounterType     varchar(50)  NOT NULL, -- ED_Visit or ED_Admit
    EncounterCount    int          NULL,
    CONSTRAINT PK_fact_ed_facility PRIMARY KEY (ServiceYear, OshpdId, EncounterType)
);

IF OBJECT_ID('dbo.fact_pqi','U') IS NOT NULL DROP TABLE dbo.fact_pqi;
CREATE TABLE dbo.fact_pqi (
    YearValue         int          NOT NULL,
    County            varchar(100) NOT NULL,
    PqiCode           varchar(20)  NOT NULL,
    PqiDescription    varchar(300) NULL,
    CountIcd9         int          NULL,
    PopulationIcd9    bigint       NULL,
    ObsRateIcd9       decimal(12,2) NULL,
    RiskAdjRateIcd9   decimal(12,2) NULL,
    CountIcd10        int          NULL,
    PopulationIcd10   bigint       NULL,
    ObsRateIcd10      decimal(12,2) NULL,
    RiskAdjRateIcd10  decimal(12,2) NULL,
    AnnotationCode    tinyint      NULL,
    AnnotationDesc    varchar(200) NULL,
    CONSTRAINT PK_fact_pqi PRIMARY KEY (YearValue, County, PqiCode)
);
GO

/* Helper: map detailed / collapsed payer labels to a stable group.
   Medi-Cal is the one label that is consistent in every year.
   2024-2025 files already use collapsed categories.
   Pre-2024 "Health Maintenance Organization" is grouped as Private;
   "HMO Medicare Risk" is grouped as Medicare. Medi-Cal managed care
   appears to be coded as Medi-Cal, not HMO, but treat pre-2024 Private
   with that caveat. */
IF OBJECT_ID('dbo.fn_payer_group','FN') IS NOT NULL DROP FUNCTION dbo.fn_payer_group;
GO
CREATE FUNCTION dbo.fn_payer_group (@payer varchar(200), @year int)
RETURNS varchar(50)
AS
BEGIN
    DECLARE @p varchar(200) = LTRIM(RTRIM(@payer));
    IF @p = 'Medi-Cal' RETURN 'Medi-Cal';
    IF @year >= 2024
    BEGIN
        IF @p = 'Private Health Insurance' RETURN 'Private';
        IF @p = 'Medicare' RETURN 'Medicare';
        IF @p = 'Self-Pay or Uninsured' RETURN 'Self-pay/uninsured';
        RETURN 'Other';
    END
    IF @p IN (
        'Blue Cross/Blue Shield','Commercial Insurance Company',
        'Exclusive Provider Organization (EPO)','Health Maintenance Organization',
        'Point of Service (POS)','Preferred Provider Organization (PPO)',
        'Private Coverage','Private Health Insurance')
        RETURN 'Private';
    IF @p IN (
        'Medicare','Medicare Part A','Medicare Part B',
        'Health Maintenance Organization (HMO) Medicare Risk')
        RETURN 'Medicare';
    IF @p IN ('Self Pay','Self-Pay','Self-Pay or Uninsured')
        RETURN 'Self-pay/uninsured';
    RETURN 'Other';
END
GO

IF OBJECT_ID('dbo.fn_to_int','FN') IS NOT NULL DROP FUNCTION dbo.fn_to_int;
GO
CREATE FUNCTION dbo.fn_to_int (@s varchar(50))
RETURNS int
AS
BEGIN
    -- PQI files quote thousands separators: "1,102,068"
    RETURN TRY_CONVERT(int, REPLACE(REPLACE(LTRIM(RTRIM(@s)), ',', ''), '"', ''));
END
GO

IF OBJECT_ID('dbo.fn_to_bigint','FN') IS NOT NULL DROP FUNCTION dbo.fn_to_bigint;
GO
CREATE FUNCTION dbo.fn_to_bigint (@s varchar(50))
RETURNS bigint
AS
BEGIN
    RETURN TRY_CONVERT(bigint, REPLACE(REPLACE(LTRIM(RTRIM(@s)), ',', ''), '"', ''));
END
GO

IF OBJECT_ID('dbo.fn_to_dec','FN') IS NOT NULL DROP FUNCTION dbo.fn_to_dec;
GO
CREATE FUNCTION dbo.fn_to_dec (@s varchar(50))
RETURNS decimal(12,2)
AS
BEGIN
    RETURN TRY_CONVERT(decimal(12,2), REPLACE(REPLACE(LTRIM(RTRIM(@s)), ',', ''), '"', ''));
END
GO
