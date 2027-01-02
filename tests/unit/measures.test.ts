import { describe, expect, it } from "vitest";
import { buildAmaRate, buildEdRate, buildMediCalShare, buildPqi, readPopulation, round1, summarizeBlankCountCells } from "@pipeline/measures";

const POP = `county,year,population
Alameda,2025,1000
Solano,2025,500
California,2025,2000
`;

describe("buildEdRate", () => {
  it("computes visits per 1,000 residents and Bay Area and California totals", () => {
    const ed = `Patient County,Service Year,Gender,Encounters,AnnotationCode,AnnotationDesc
Alameda,2025,Female,200,,
Alameda,2025,Male,100,,
Solano,2025,Female,100,,
Solano,2025,Male,100,,
Fresno,2025,Female,50,,
Out of State/Homeless,2025,Female,999,,
`;
    const { values, years } = buildEdRate(ed, readPopulation(POP));
    expect(years).toEqual([2025]);
    expect(values.alameda["2025"]).toMatchObject({ value: 300, numerator: 300, denominator: 1000 });
    expect(values.solano["2025"].value).toBe(400);
    // Bay Area sums the nine counties present: (300 + 200) / (1000 + 500).
    expect(values["bay-area"]["2025"].value).toBe(round1((500 * 1000) / 1500));
    // California excludes out-of-state and invalid residence.
    expect(values.california["2025"].numerator).toBe(550);
  });

  it("marks a missing Bay Area population as incomplete instead of adding it as zero", () => {
    const ed = `Patient County,Service Year,Gender,Encounters,AnnotationCode,AnnotationDesc
Alameda,2025,Female,200,,
Solano,2025,Female,100,,
`;
    const population = new Map([
      ["Solano|2025", 500],
      ["California|2025", 2000],
    ]);
    const { values } = buildEdRate(ed, population);
    expect(values["bay-area"]["2025"]).toMatchObject({
      value: 600,
      numerator: 300,
      denominator: 500,
      denominatorCoverage: { reported: 1, expected: 9 },
      completeness: { status: "partial" },
      comparisonEligibility: "ineligible",
      rankingEligibility: "ineligible",
    });
    expect(values.alameda["2025"]).toMatchObject({
      value: null,
      numerator: 200,
      denominator: null,
      missing: "no_population",
      denominatorCoverage: { reported: 0, expected: 1 },
    });
  });

  it("counts an absent sex category as covered only when a complete reference total matches", () => {
    const ed = `Patient County,Service Year,Gender,Encounters,AnnotationCode,AnnotationDesc
Alameda,2025,Female,200,,
Solano,2025,Female,100,,
Solano,2025,Male,100,,
`;
    const reference = `Patient County,Service Year,Disposition,Encounters,AnnotationCode,AnnotationDesc
Alameda,2025,Routine,200,,
Solano,2025,Routine,200,,
`;
    const { values } = buildEdRate(ed, readPopulation(POP), reference);
    expect(values.alameda["2025"].numeratorCoverage).toEqual({ reported: 2, expected: 2 });
    expect(values["bay-area"]["2025"].numeratorCoverage).toEqual({ reported: 4, expected: 18 });
  });
});

describe("suppressed cells", () => {
  const disp = `Patient County,Service year,Disposition,Encounters,AnnotationCode,AnnotationDesc
Marin,2024,Routine (Home),900,,
Marin,2024,Left Against Medical Advice,,1,Cell suppressed for small numbers
Marin,2024,Other,,2,Cell suppressed for complementary cell
Napa,2024,Routine (Home),980,,
Napa,2024,Left Against Medical Advice,20,,
Napa,2024,Other,,1,Cell suppressed for small numbers
`;

  it("keeps a suppressed numerator as null with its annotation code, never 0", () => {
    const { values } = buildAmaRate(disp);
    const cell = values.marin["2024"];
    expect(cell.value).toBeNull();
    expect(cell.value).not.toBe(0);
    expect(cell.suppressed).toEqual({ code: 1, description: "Cell suppressed for small numbers" });
    expect(cell.denominatorSuppressedCells).toBe(2);
  });

  it("leaves suppressed cells out of the denominator and counts them", () => {
    const { values } = buildAmaRate(disp);
    expect(values.napa["2024"]).toMatchObject({ value: 20, numerator: 20, denominator: 1000, denominatorSuppressedCells: 1 });
  });

  it("publishes coverage and applies eligibility for a partially suppressed county", () => {
    const { values } = buildAmaRate(disp);
    expect(values.marin["2024"]).toMatchObject({
      numeratorCoverage: { reported: 0, expected: 1 },
      denominatorCoverage: { reported: 1, expected: 3 },
      completeness: { status: "unavailable" },
      comparisonEligibility: "ineligible",
      rankingEligibility: "ineligible",
    });
  });

  it("does not turn an unannotated blank numerator into zero", () => {
    const text = `Patient County,Service year,Disposition,Encounters,AnnotationCode,AnnotationDesc
Marin,2024,Routine (Home),900,,
Marin,2024,Left Against Medical Advice,,,
Marin,2024,Other,100,,
`;
    const cell = buildAmaRate(text).values.marin["2024"];
    expect(cell).toMatchObject({
      value: null,
      numerator: null,
      denominator: 1000,
      missing: "no_data",
      numeratorCoverage: { reported: 0, expected: 1 },
      completeness: { status: "unavailable" },
    });
  });

  it("returns null for a zero denominator", () => {
    const text = `Patient County,Service year,Disposition,Encounters,AnnotationCode,AnnotationDesc
Marin,2024,Left Against Medical Advice,0,,
`;
    const cell = buildAmaRate(text).values.marin["2024"];
    expect(cell).toMatchObject({
      value: null,
      numerator: null,
      denominator: 0,
      missing: "no_data",
      completeness: { status: "unavailable" },
    });
  });

  it("treats a PQI row marked suppressed as suppressed even if a rate is printed", () => {
    const pqi = `Year,County,PQI,PQIDescription,Count_ICD9,Population_ICD9,ObsRate_ICD9,RiskAdjRate_ICD9,Count_ICD10,Population_ICD10,ObsRate_ICD10,RiskAdjRate_ICD10,AnnotationCode,AnnotationDesc
2016,Marin,15,Asthma,,,,,,,11.1,22.1,1,Cell suppressed for small numbers
2016,STATEWIDE,15,Asthma,,,,,"1,000","100,000",10,12.3,,
2015,Napa,15,Asthma,12,"50,000",24,25.5,,,,,,
`;
    const { values, suppressedWithPublishedRate } = buildPqi(pqi, "15");
    expect(values.marin["2016"]).toMatchObject({ value: null, suppressed: { code: 1 }, era: "ICD-10" });
    expect(suppressedWithPublishedRate).toBe(1);
    expect(values.california["2016"]).toMatchObject({ value: 12.3, numerator: 1000, denominator: 100000 });
    expect(values.napa["2015"]).toMatchObject({ value: 25.5, era: "ICD-9" });
    expect(values["bay-area"]["2016"].missing).toBe("not_published");
  });
});

describe("PQI blank counts and the 2015 partial year (A-29, A-30)", () => {
  const header = `Year,County,PQI,PQIDescription,Count_ICD9,Population_ICD9,ObsRate_ICD9,RiskAdjRate_ICD9,Count_ICD10,Population_ICD10,ObsRate_ICD10,RiskAdjRate_ICD10,AnnotationCode,AnnotationDesc`;
  const pqi = `${header}
2014,Marin,15,Asthma,,,2,1.9,,,,,,
2015,Marin,15,Asthma,,,5.4,5.2,,,,,,
2015,Napa,15,Asthma,13,"37,394",34.8,35,,,,,,
2015,STATEWIDE,15,Asthma,900,"9,000,000",10,9.5,,,,,,
2016,Alameda,15,Asthma,50,"500,000",10,9,,,,,,
`;

  it("treats a blank count with a printed rate as suppressed (code 1, inferred), never a number or zero", () => {
    const { values, blankCountCells } = buildPqi(pqi, "15");
    expect(values.marin["2014"]).toMatchObject({ value: null, numerator: null, suppressed: { code: 1, inferred: true } });
    expect(values.marin["2015"].value).toBeNull();
    expect(values.napa["2015"]).toMatchObject({ value: 35, numerator: 13 });
    expect(blankCountCells).toEqual([
      { county: "Marin", year: 2014 },
      { county: "Marin", year: 2015 },
    ]);
  });

  it("marks only 2015 as Q1-Q3", () => {
    const { values } = buildPqi(pqi, "15");
    expect(values.marin["2015"].coverage).toBe("Q1-Q3");
    expect(values.napa["2015"].coverage).toBe("Q1-Q3");
    expect(values.california["2015"].coverage).toBe("Q1-Q3");
    expect(values["bay-area"]["2015"].coverage).toBe("Q1-Q3");
    expect(values.marin["2014"].coverage).toBeUndefined();
    expect(values.alameda["2016"].coverage).toBeUndefined();
  });

  it("summarizes blank-count cells as year ranges per county", () => {
    const cells = [2005, 2006, 2008].map((year) => ({ county: "Napa", year })).concat([{ county: "Marin", year: 2007 }]);
    expect(summarizeBlankCountCells(cells)).toBe("Napa 2005–2006 and 2008, Marin 2007");
  });
});

describe("buildMediCalShare", () => {
  it("computes the Medi-Cal percent of visible payer cells", () => {
    const pay = `Patient County,Service year,Expected Payer,Encounters,AnnotationCode,AnnotationDesc
Sonoma,2025,Medi-Cal,30,,
Sonoma,2025,Medicare,50,,
Sonoma,2025,Private Health Insurance,20,,
`;
    expect(buildMediCalShare(pay).values.sonoma["2025"].value).toBe(30);
  });
});

describe("ED sex file guard", () => {
  const header = "Patient County,Service Year,Gender,Encounters,AnnotationCode,AnnotationDesc\n";

  it("fails loudly if the sex file ever has a suppressed cell", () => {
    const ed = header + "Alameda,2025,Female,200,,\nAlameda,2025,Male,,1,Cell suppressed for small numbers\n";
    expect(() => buildEdRate(ed, readPopulation(POP))).toThrow(/ED sex file has 1 suppressed or blank cell/);
  });

  it("fails loudly on a blank count with no annotation", () => {
    const ed = header + "Solano,2025,Female,,,\n";
    expect(() => buildEdRate(ed, readPopulation(POP))).toThrow(/Solano 2025 Female \(blank\)/);
  });
});

describe("suppression-aware aggregation edge cases (M7-7)", () => {
  const dispHeader = "Patient County,Service year,Disposition,Encounters,AnnotationCode,AnnotationDesc";
  const payHeader = "Patient County,Service year,Expected Payer,Encounters,AnnotationCode,AnnotationDesc";
  const bayCounties = [
    "Alameda",
    "Contra Costa",
    "Marin",
    "Napa",
    "San Francisco",
    "San Mateo",
    "Santa Clara",
    "Solano",
    "Sonoma",
  ];

  it("handles all-suppressed cells at county and regional levels", () => {
    const rows = bayCounties.flatMap((county) => [
      `${county},2024,Routine (Home),,1,Cell suppressed for small numbers`,
      `${county},2024,Left Against Medical Advice,,2,Cell suppressed for complementary cell`,
    ]);
    const { values } = buildAmaRate([dispHeader, ...rows].join("\n"));

    expect(values.marin["2024"]).toMatchObject({
      value: null,
      numerator: null,
      suppressed: { code: 2 },
      denominatorSuppressedCells: 2,
      numeratorCoverage: { reported: 0, expected: 1 },
      denominatorCoverage: { reported: 0, expected: 2 },
      completeness: { status: "unavailable" },
      comparisonEligibility: "ineligible",
      rankingEligibility: "ineligible",
    });

    expect(values["bay-area"]["2024"]).toMatchObject({
      value: null,
      numerator: null,
      denominator: null,
      suppressed: { code: 2 },
      numeratorCoverage: { reported: 0, expected: 9 },
      denominatorCoverage: { reported: 0, expected: 18 },
      completeness: { status: "unavailable" },
      comparisonEligibility: "ineligible",
      rankingEligibility: "ineligible",
    });

    expect(values.california["2024"]).toMatchObject({
      value: null,
      numerator: null,
      denominator: null,
      suppressed: { code: 2 },
      completeness: { status: "unavailable" },
      comparisonEligibility: "ineligible",
      rankingEligibility: "ineligible",
    });
  });

  it("handles a partially suppressed numerator below and at the 95% threshold", () => {
    // 8 of 9 Bay Area counties report AMA; Marin's AMA cell is suppressed (8/9 = 88.9% < 95%).
    const bayRows = bayCounties.flatMap((county) => [
      `${county},2024,Routine (Home),900,,`,
      county === "Marin"
        ? `${county},2024,Left Against Medical Advice,,1,Cell suppressed for small numbers`
        : `${county},2024,Left Against Medical Advice,100,,`,
    ]);
    const bayRes = buildAmaRate([dispHeader, ...bayRows].join("\n"));
    expect(bayRes.values["bay-area"]["2024"]).toMatchObject({
      value: round1((800 * 1000) / 8900),
      numerator: 800,
      denominator: 8900,
      denominatorSuppressedCells: 1,
      numeratorCoverage: { reported: 8, expected: 9 },
      denominatorCoverage: { reported: 17, expected: 18 },
      completeness: { status: "partial" },
      comparisonEligibility: "ineligible",
      rankingEligibility: "ineligible",
    });

    // 20 California counties: 19 report AMA, 1 is suppressed -> 19/20 = 95% numerator, 39/40 = 97.5% denominator -> eligible partial.
    const caCounties = Array.from({ length: 20 }, (_, i) => `County${i + 1}`);
    const caRows = caCounties.flatMap((county, idx) => [
      `${county},2024,Routine (Home),900,,`,
      idx === 0
        ? `${county},2024,Left Against Medical Advice,,1,Cell suppressed for small numbers`
        : `${county},2024,Left Against Medical Advice,100,,`,
    ]);
    const caRes = buildAmaRate([dispHeader, ...caRows].join("\n"));
    expect(caRes.values.california["2024"]).toMatchObject({
      numeratorCoverage: { reported: 19, expected: 20 },
      denominatorCoverage: { reported: 39, expected: 40 },
      completeness: { status: "partial" },
      comparisonEligibility: "eligible",
      rankingEligibility: "eligible",
    });
  });

  it("handles a partially suppressed denominator at and below 95%", () => {
    // 20 payer categories for Alameda: 19 reported, 1 suppressed -> 19/20 = 95% -> partial & eligible.
    const categories20 = ["Medi-Cal", ...Array.from({ length: 19 }, (_, i) => `Cat${i + 1}`)];
    const rowsEligible = categories20.map((cat, idx) =>
      idx === 19
        ? `Alameda,2024,${cat},,1,Cell suppressed`
        : `Alameda,2024,${cat},${idx === 0 ? 180 : 10},,`,
    );
    const eligibleCell = buildMediCalShare([payHeader, ...rowsEligible].join("\n")).values.alameda["2024"];
    expect(eligibleCell).toMatchObject({
      value: 50,
      numeratorCoverage: { reported: 1, expected: 1 },
      denominatorCoverage: { reported: 19, expected: 20 },
      completeness: { status: "partial" },
      comparisonEligibility: "eligible",
      rankingEligibility: "eligible",
      denominatorSuppressedCells: 1,
    });

    // 18 of 20 reported (2 suppressed) -> 90% -> partial & ineligible.
    const rowsIneligible = categories20.map((cat, idx) =>
      idx >= 18
        ? `Alameda,2024,${cat},,1,Cell suppressed`
        : `Alameda,2024,${cat},${idx === 0 ? 180 : 10},,`,
    );
    const ineligibleCell = buildMediCalShare([payHeader, ...rowsIneligible].join("\n")).values.alameda["2024"];
    expect(ineligibleCell).toMatchObject({
      numeratorCoverage: { reported: 1, expected: 1 },
      denominatorCoverage: { reported: 18, expected: 20 },
      completeness: { status: "partial" },
      comparisonEligibility: "ineligible",
      rankingEligibility: "ineligible",
      denominatorSuppressedCells: 2,
    });
  });

  it("excludes unannotated blanks without treating them as zero", () => {
    const rows = [
      "Alameda,2024,Medi-Cal,50,,",
      "Alameda,2024,Medicare,50,,",
      "Alameda,2024,Other,,,",
      "Solano,2024,Medi-Cal,,,",
      "Solano,2024,Medicare,100,,",
      "Solano,2024,Other,100,,",
    ];
    const { values } = buildMediCalShare([payHeader, ...rows].join("\n"));

    expect(values.alameda["2024"]).toMatchObject({
      value: 50,
      numeratorCoverage: { reported: 1, expected: 1 },
      denominatorCoverage: { reported: 2, expected: 3 },
      completeness: { status: "partial" },
      comparisonEligibility: "ineligible",
      rankingEligibility: "ineligible",
    });

    expect(values.solano["2024"]).toMatchObject({
      value: null,
      numerator: null,
      denominator: 200,
      missing: "no_data",
      numeratorCoverage: { reported: 0, expected: 1 },
      denominatorCoverage: { reported: 2, expected: 3 },
      completeness: { status: "unavailable" },
      comparisonEligibility: "ineligible",
      rankingEligibility: "ineligible",
    });

    expect(values["bay-area"]["2024"]).toMatchObject({
      value: round1((50 * 100) / 300),
      numerator: 50,
      denominator: 300,
      numeratorCoverage: { reported: 1, expected: 9 },
      denominatorCoverage: { reported: 4, expected: 27 },
      completeness: { status: "partial" },
      comparisonEligibility: "ineligible",
      rankingEligibility: "ineligible",
    });
  });

  it("returns null for zero denominators at county, regional, and population-rate levels", () => {
    const rows = [
      "Alameda,2024,Medi-Cal,0,,",
      "Alameda,2024,Medicare,0,,",
      "Solano,2024,Medi-Cal,0,,",
      "Solano,2024,Medicare,0,,",
    ];
    const { values } = buildMediCalShare([payHeader, ...rows].join("\n"));
    expect(values.alameda["2024"]).toMatchObject({
      value: null,
      numerator: null,
      denominator: 0,
      missing: "no_data",
      completeness: { status: "unavailable" },
      comparisonEligibility: "ineligible",
      rankingEligibility: "ineligible",
    });
    expect(values["bay-area"]["2024"]).toMatchObject({
      value: null,
      numerator: null,
      denominator: 0,
      missing: "no_data",
      completeness: { status: "unavailable" },
      comparisonEligibility: "ineligible",
      rankingEligibility: "ineligible",
    });

    const ed = "Patient County,Service Year,Gender,Encounters,AnnotationCode,AnnotationDesc\nAlameda,2025,Female,200,,\n";
    const zeroPop = new Map([
      ["Alameda|2025", 0],
      ["California|2025", 1000],
    ]);
    expect(buildEdRate(ed, zeroPop).values.alameda["2025"]).toMatchObject({
      value: null,
      numerator: 200,
      denominator: 0,
      missing: "no_population",
      completeness: { status: "unavailable" },
      comparisonEligibility: "ineligible",
      rankingEligibility: "ineligible",
    });
  });

  it("marks missing years and missing counties as unavailable/partial in coverage", () => {
    // Alameda has 2024 only; Solano has 2024 and 2025 -> Alameda 2025 is a missing year, and Bay Area 2025 is missing counties.
    const rows = [
      "Alameda,2024,Medi-Cal,40,,",
      "Alameda,2024,Medicare,60,,",
      "Solano,2024,Medi-Cal,30,,",
      "Solano,2024,Medicare,70,,",
      "Solano,2025,Medi-Cal,25,,",
      "Solano,2025,Medicare,75,,",
    ];
    const { values } = buildMediCalShare([payHeader, ...rows].join("\n"));
    expect(values.alameda["2025"]).toMatchObject({
      value: null,
      numerator: null,
      denominator: null,
      missing: "no_data",
      numeratorCoverage: { reported: 0, expected: 1 },
      denominatorCoverage: { reported: 0, expected: 2 },
      completeness: { status: "unavailable" },
      comparisonEligibility: "ineligible",
      rankingEligibility: "ineligible",
    });
    expect(values["bay-area"]["2025"]).toMatchObject({
      value: 25,
      numerator: 25,
      denominator: 100,
      numeratorCoverage: { reported: 1, expected: 9 },
      denominatorCoverage: { reported: 2, expected: 18 },
      completeness: { status: "partial" },
      comparisonEligibility: "ineligible",
      rankingEligibility: "ineligible",
    });
    // California includes both Alameda and Solano in caAreas, so Alameda missing in 2025 yields 1/2 numerator coverage.
    expect(values.california["2025"]).toMatchObject({
      numeratorCoverage: { reported: 1, expected: 2 },
      denominatorCoverage: { reported: 2, expected: 4 },
      completeness: { status: "partial" },
      comparisonEligibility: "ineligible",
      rankingEligibility: "ineligible",
    });
  });

  it("handles mixed completeness across counties in a regional aggregate", () => {
    const rows = bayCounties.flatMap((county) => {
      if (county === "Marin") {
        // Unavailable county: suppressed numerator
        return [
          `${county},2024,Routine (Home),900,,`,
          `${county},2024,Left Against Medical Advice,,1,Cell suppressed`,
          `${county},2024,Other,100,,`,
        ];
      }
      if (county === "Napa") {
        // Partial county: suppressed non-numerator
        return [
          `${county},2024,Routine (Home),980,,`,
          `${county},2024,Left Against Medical Advice,20,,`,
          `${county},2024,Other,,1,Cell suppressed`,
        ];
      }
      // Complete counties (7 counties)
      return [
        `${county},2024,Routine (Home),880,,`,
        `${county},2024,Left Against Medical Advice,20,,`,
        `${county},2024,Other,100,,`,
      ];
    });

    const { values } = buildAmaRate([dispHeader, ...rows].join("\n"));
    expect(values.alameda["2024"].completeness).toEqual({ status: "complete" });
    expect(values.napa["2024"].completeness).toEqual({ status: "partial" });
    expect(values.marin["2024"].completeness).toEqual({ status: "unavailable" });

    // Bay Area: 8 of 9 numerators reported (88.9%), 25 of 27 denominators reported (92.6%), 2 suppressed cells.
    expect(values["bay-area"]["2024"]).toMatchObject({
      value: round1((160 * 1000) / 9000),
      numerator: 160,
      denominator: 9000,
      denominatorSuppressedCells: 2,
      numeratorCoverage: { reported: 8, expected: 9 },
      denominatorCoverage: { reported: 25, expected: 27 },
      completeness: { status: "partial" },
      comparisonEligibility: "ineligible",
      rankingEligibility: "ineligible",
    });
  });
});

