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
