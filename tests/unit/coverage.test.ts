import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, cpSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  COVERAGE_POLICY,
  decideAbsentCells,
  usableCountyYearTotal,
  coverageTier,
  informationalTierCounts,
  buildCoverageReport,
  checkCoveragePolicy,
  classifyPresentRow,
  expectedCategoriesByYear,
  readEdSourceRows,
  type EdSourceRow,
} from "../../scripts/pipeline/coverage";

const root = process.cwd();

function row(partial: Partial<EdSourceRow> = {}): EdSourceRow {
  return {
    area: "Alameda",
    year: 2024,
    category: "Medi-Cal",
    encounters: "10",
    annotationCode: "",
    annotationDesc: "",
    ...partial,
  };
}

describe("cell classification (M7-3)", () => {
  it("classifies a reported count, including zero", () => {
    expect(classifyPresentRow(row({ encounters: "42" })).status).toBe("reported");
    expect(classifyPresentRow(row({ encounters: "0" })).status).toBe("reported");
  });

  it("classifies suppressed cells by annotation code", () => {
    expect(classifyPresentRow(row({ encounters: "", annotationCode: "1" }))).toMatchObject({
      status: "suppressed",
      suppressionCode: 1,
    });
    expect(classifyPresentRow(row({ encounters: "", annotationCode: "2" }))).toMatchObject({
      status: "suppressed",
      suppressionCode: 2,
    });
  });

  it("classifies a blank count with no annotation as an unannotated blank", () => {
    expect(classifyPresentRow(row({ encounters: "", annotationCode: "" })).status).toBe("unannotatedBlank");
    expect(classifyPresentRow(row({ encounters: "  ", annotationCode: " " })).status).toBe("unannotatedBlank");
  });

  it("rejects contradictory or unknown annotations", () => {
    expect(() => classifyPresentRow(row({ encounters: "5", annotationCode: "1" }))).toThrow(/non-blank Encounters/);
    expect(() => classifyPresentRow(row({ encounters: "", annotationCode: "3" }))).toThrow(/unknown annotation code/);
    expect(() => classifyPresentRow(row({ encounters: "n/a" }))).toThrow(/not a non-negative integer/);
    expect(() => classifyPresentRow(row({ encounters: "-1" }))).toThrow(/not a non-negative integer/);
    expect(() => classifyPresentRow(row({ encounters: "1.5" }))).toThrow(/not a non-negative integer/);
  });
});

describe("expected categories and source rows (M7-3)", () => {
  const header = "Patient County,Service year,Expected Payer,Encounters,AnnotationCode,AnnotationDesc";

  it("uses the categories present in each year, not categories from other years", () => {
    const rows = readEdSourceRows(
      [
        header,
        "Alameda,2023,Disability,4,,",
        "Alameda,2023,Medi-Cal,9,,",
        "Napa,2024,Medi-Cal,8,,",
        "Napa,2024,Medicare,3,,",
      ].join("\n"),
      "Expected Payer",
    );
    expect(expectedCategoriesByYear(rows)).toEqual([
      { year: 2023, categories: ["Disability", "Medi-Cal"] },
      { year: 2024, categories: ["Medi-Cal", "Medicare"] },
    ]);
  });

  it("reads the sex file's Service Year header", () => {
    const rows = readEdSourceRows(
      "Patient County,Service Year,Gender,Encounters,AnnotationCode,AnnotationDesc\nAlameda,2008,Female,12,,\n",
      "Gender",
    );
    expect(rows).toEqual([
      { area: "Alameda", year: 2008, category: "Female", encounters: "12", annotationCode: "", annotationDesc: "" },
    ]);
  });

  it("rejects a missing column, a bad year, and a blank county or category", () => {
    expect(() => readEdSourceRows("Patient County,Service year,Encounters\nAlameda,2020,1\n", "Expected Payer")).toThrow(
      /missing a required column/,
    );
    expect(() => readEdSourceRows(`${header}\nAlameda,year,Medi-Cal,1,,\n`, "Expected Payer")).toThrow(/not an integer/);
    expect(() => readEdSourceRows(`${header}\n,2020,Medi-Cal,1,,\n`, "Expected Payer")).toThrow(/blank patient county/);
    expect(() => readEdSourceRows(`${header}\nAlameda,2020,,1,,\n`, "Expected Payer")).toThrow(/blank patient county or category/);
  });
});

describe("coverage counts on the committed files (M7-3)", () => {
  const report = buildCoverageReport(root);

  it("records Mike's 95% decision without changing published eligibility", () => {
    expect(COVERAGE_POLICY).toEqual({
      minimumCoverage: 0.95,
      inadequateCoverageDisplay: "reported counts with a clear incomplete label; no estimates",
      status: "decided by Mike, relayed by Product Lead on Dec 30, 2026",
    });
    expect(report.policy.minimumCoverage).toBe(0.95);
  });

  it("counts every expected cell exactly once", () => {
    expect(report.counts).toHaveLength(3 * 18 * 2);
    for (const c of report.counts) {
      expect(c.reported + c.suppressed + c.unannotatedBlank + c.absent).toBe(c.expected);
      expect(c.suppressedCode1 + c.suppressedCode2).toBe(c.suppressed);
      expect(c.expected).toBe(c.areas * c.categories);
      expect(c.unannotatedBlank).toBe(0);
    }
  });

  it("uses 9 Bay Area counties and 58 California counties", () => {
    for (const c of report.counts) expect(c.areas).toBe(c.scope === "bay-area" ? 9 : 58);
    expect(report.nonResidentAreas).toEqual(["Invalid/Blank", "Out of State/Homeless"]);
  });

  it("matches known counts from the committed files", () => {
    const find = (dataset: string, year: number, scope: "bay-area" | "california") =>
      report.counts.find((c) => c.dataset === dataset && c.year === year && c.scope === scope);
    expect(find("hcai-ed-patient-county-sex", 2008, "bay-area")).toMatchObject({ expected: 27, reported: 26, absent: 1 });
    expect(find("hcai-ed-patient-county-disposition", 2024, "bay-area")).toMatchObject({
      expected: 153,
      reported: 134,
      suppressed: 12,
      suppressedCode1: 10,
      suppressedCode2: 2,
      absent: 7,
    });
    expect(find("hcai-ed-patient-county-expected-payer", 2024, "california")).toMatchObject({
      expected: 348,
      reported: 345,
      suppressed: 2,
      absent: 1,
    });
    expect(find("hcai-ed-patient-county-expected-payer", 2016, "bay-area")?.categories).toBe(20);
    expect(find("hcai-ed-patient-county-expected-payer", 2023, "bay-area")?.categories).toBe(21);
    expect(find("hcai-ed-patient-county-expected-payer", 2024, "bay-area")?.categories).toBe(6);
  });

  it("lists the absent Bay Area sex cells", () => {
    expect(report.absentBayArea.filter((c) => c.dataset.endsWith("sex"))).toEqual([
      { dataset: "hcai-ed-patient-county-sex", year: 2008, area: "Napa", category: "Unknown/Invalid" },
      { dataset: "hcai-ed-patient-county-sex", year: 2011, area: "Marin", category: "Unknown/Invalid" },
      { dataset: "hcai-ed-patient-county-sex", year: 2012, area: "Marin", category: "Unknown/Invalid" },
      { dataset: "hcai-ed-patient-county-sex", year: 2013, area: "Napa", category: "Unknown/Invalid" },
      { dataset: "hcai-ed-patient-county-sex", year: 2015, area: "Napa", category: "Unknown/Invalid" },
      { dataset: "hcai-ed-patient-county-sex", year: 2017, area: "Napa", category: "Unknown/Invalid" },
      { dataset: "hcai-ed-patient-county-sex", year: 2018, area: "Napa", category: "Unknown/Invalid/Blank" },
    ]);
  });

  it("matches the tables documented in docs/data-sources.md", () => {
    expect(checkCoveragePolicy(root)).toEqual([]);
  });

  it("fails when a documented count is changed", () => {
    const dir = mkdtempSync(join(tmpdir(), "coverage-doc-"));
    mkdirSync(join(dir, "docs"));
    mkdirSync(join(dir, "data"));
    cpSync(join(root, "data", "raw"), join(dir, "data", "raw"), { recursive: true });
    cpSync(join(root, "data", "source-register.json"), join(dir, "data", "source-register.json"));
    const doc = readFileSync(join(root, "docs", "data-sources.md"), "utf8");
    writeFileSync(join(dir, "docs", "data-sources.md"), doc.replace("| Sex | 2008 | 27 | 26 |", "| Sex | 2008 | 27 | 25 |"));
    expect(checkCoveragePolicy(dir).join("\n")).toContain("Bay Area row");
  });
});

describe("coverage report edge cases (M7-3)", () => {
  function fixture(payerRows: string[]): string {
    const dir = mkdtempSync(join(tmpdir(), "coverage-fixture-"));
    mkdirSync(join(dir, "data", "raw"), { recursive: true });
    cpSync(join(root, "data", "source-register.json"), join(dir, "data", "source-register.json"));
    cpSync(join(root, "data", "raw", "ed_sex_by_county.csv"), join(dir, "data", "raw", "ed_sex_by_county.csv"));
    cpSync(join(root, "data", "raw", "ed_disposition_by_county.csv"), join(dir, "data", "raw", "ed_disposition_by_county.csv"));
    const original = readFileSync(join(root, "data", "raw", "ed_expected_payer_by_county.csv"), "utf8");
    writeFileSync(join(dir, "data", "raw", "ed_expected_payer_by_county.csv"), original.trimEnd() + "\n" + payerRows.join("\n") + "\n");
    return dir;
  }

  it("rejects a duplicate county-year-category row", () => {
    const dir = fixture(["Alameda,2008,Medi-Cal,1,,"]);
    expect(() => buildCoverageReport(dir)).toThrow(/duplicate row/);
  });

  it("counts an added unannotated blank and does not treat it as reported", () => {
    const dir = mkdtempSync(join(tmpdir(), "coverage-blank-"));
    mkdirSync(join(dir, "data", "raw"), { recursive: true });
    cpSync(join(root, "data", "source-register.json"), join(dir, "data", "source-register.json"));
    cpSync(join(root, "data", "raw", "ed_sex_by_county.csv"), join(dir, "data", "raw", "ed_sex_by_county.csv"));
    cpSync(join(root, "data", "raw", "ed_disposition_by_county.csv"), join(dir, "data", "raw", "ed_disposition_by_county.csv"));
    const original = readFileSync(join(root, "data", "raw", "ed_expected_payer_by_county.csv"), "utf8");
    const lines = original.trimEnd().split(/\r?\n/);
    const idx = lines.findIndex((l) => l.startsWith("Alameda,2008,Automobile Medical,"));
    expect(idx).toBeGreaterThan(0);
    lines[idx] = "Alameda,2008,Automobile Medical,,,";
    writeFileSync(join(dir, "data", "raw", "ed_expected_payer_by_county.csv"), lines.join("\n") + "\n");
    const before = buildCoverageReport(root).counts.find(
      (c) => c.dataset === "hcai-ed-patient-county-expected-payer" && c.year === 2008 && c.scope === "bay-area",
    )!;
    const after = buildCoverageReport(dir).counts.find(
      (c) => c.dataset === "hcai-ed-patient-county-expected-payer" && c.year === 2008 && c.scope === "bay-area",
    )!;
    expect(after.unannotatedBlank).toBe(before.unannotatedBlank + 1);
    expect(after.reported).toBe(before.reported - 1);
    expect(after.absent).toBe(before.absent);
  });
});

describe("coverage tiers (M7-3)", () => {
  it("treats 100% of both numerator and denominator as complete", () => {
    expect(coverageTier(9, 9, 153, 153)).toBe("complete");
  });

  it("treats exactly 95% as comparable with an incomplete label", () => {
    expect(coverageTier(19, 20, 20, 20)).toBe("incomplete-comparable");
    expect(coverageTier(20, 20, 19, 20)).toBe("incomplete-comparable");
  });

  it("does not round a ratio just below 95% up to the threshold", () => {
    // 18/19 = 94.736...%, which rounds to 94.7%, and 949/1000 = 94.9%, which rounds to 95%.
    expect(coverageTier(18, 19, 19, 19)).toBe("reported-counts-only");
    expect(coverageTier(949, 1000, 1000, 1000)).toBe("reported-counts-only");
  });

  it("uses the lower of numerator and denominator coverage", () => {
    expect(coverageTier(1, 1, 16, 17)).toBe("reported-counts-only");
    expect(coverageTier(16, 17, 1, 1)).toBe("reported-counts-only");
    expect(coverageTier(9, 9, 149, 153)).toBe("incomplete-comparable");
  });

  it("rejects an empty expected set", () => {
    expect(() => coverageTier(0, 0, 1, 1)).toThrow(/at least one expected cell/);
  });

  it("counts informational tiers for the published ED measures", () => {
    expect(informationalTierCounts(root)).toEqual([
      { measure: "ama_rate", group: "county", cells: 162, complete: 156, incompleteComparable: 0, reportedCountsOnly: 6 },
      { measure: "ama_rate", group: "regional", cells: 36, complete: 33, incompleteComparable: 0, reportedCountsOnly: 3 },
      { measure: "medi_cal_share", group: "county", cells: 162, complete: 162, incompleteComparable: 0, reportedCountsOnly: 0 },
      { measure: "medi_cal_share", group: "regional", cells: 36, complete: 33, incompleteComparable: 3, reportedCountsOnly: 0 },
      { measure: "ed_rate", group: "county", cells: 144, complete: 144, incompleteComparable: 0, reportedCountsOnly: 0 },
      { measure: "ed_rate", group: "regional", cells: 32, complete: 30, incompleteComparable: 0, reportedCountsOnly: 2 },
    ]);
  });
});

describe("coverage input validation (M7-3)", () => {
  it.each([
    ["negative numerator count", [-1, 10, 10, 10]],
    ["negative denominator count", [10, 10, -1, 10]],
    ["negative numerator expected", [0, -1, 10, 10]],
    ["negative denominator expected", [10, 10, 0, -1]],
    ["NaN numerator count", [NaN, 10, 10, 10]],
    ["NaN denominator count", [10, 10, NaN, 10]],
    ["NaN expected count", [0, NaN, 10, 10]],
    ["infinite count", [Infinity, 10, 10, 10]],
    ["fractional count", [9.5, 10, 10, 10]],
    ["numerator count greater than expected", [11, 10, 10, 10]],
    ["denominator count greater than expected", [10, 10, 11, 10]],
  ] as const)("rejects %s", (_name, values) => {
    expect(() => coverageTier(values[0], values[1], values[2], values[3])).toThrow();
  });

  it("accepts zero covered cells", () => {
    expect(coverageTier(0, 10, 0, 10)).toBe("reported-counts-only");
  });
});

describe("absent rows confirmed as zero (M7-3)", () => {
  const present = [
    row({ category: "Medi-Cal", encounters: "7" }),
    row({ category: "Medicare", encounters: "3" }),
  ];

  it("confirms an exact match", () => {
    expect(decideAbsentCells(present, 10)).toBe("confirmed-zero");
    expect(usableCountyYearTotal(present)).toBe(10);
  });

  it.each([9, 11])("does not confirm a mismatch with total %s", (total) => {
    expect(decideAbsentCells(present, total)).toBe("sum-mismatch");
  });

  it.each(["1", "2"])("does not confirm when suppression code %s is present", (code) => {
    const rows = [...present, row({ category: "Other", encounters: "", annotationCode: code })];
    expect(decideAbsentCells(rows, 10)).toBe("suppressed-or-blank");
    expect(usableCountyYearTotal(rows)).toBeNull();
  });

  it("does not confirm when an unannotated blank is present", () => {
    const rows = [...present, row({ category: "Other", encounters: "" })];
    expect(decideAbsentCells(rows, 10)).toBe("suppressed-or-blank");
    expect(usableCountyYearTotal(rows)).toBeNull();
  });

  it.each([null, NaN, -1])("does not confirm without a usable total (%s)", (total) => {
    expect(decideAbsentCells(present, total)).toBe("no-usable-total");
    expect(usableCountyYearTotal(undefined)).toBeNull();
    expect(usableCountyYearTotal([])).toBeNull();
  });

  function copyData(): string {
    const dir = mkdtempSync(join(tmpdir(), "coverage-zero-"));
    mkdirSync(join(dir, "data", "raw"), { recursive: true });
    mkdirSync(join(dir, "docs"));
    for (const file of [
      "data/source-register.json",
      "data/raw/ed_sex_by_county.csv",
      "data/raw/ed_expected_payer_by_county.csv",
      "data/raw/ed_disposition_by_county.csv",
      "data/raw/dof_e2_county_population_2010-2025.csv",
      "docs/data-sources.md",
    ]) {
      cpSync(join(root, file), join(dir, file));
    }
    return dir;
  }

  function edit(dir: string, file: string, change: (lines: string[]) => string[]): void {
    const path = join(dir, file);
    const lines = readFileSync(path, "utf8").trimEnd().split(/\r?\n/);
    writeFileSync(path, change(lines).join("\n") + "\n");
  }

  const complete = (dir: string, measure: string) =>
    informationalTierCounts(dir).find((c) => c.measure === measure && c.group === "county")!.complete;

  // Napa has an absent unknown-sex category in 2018. Its sex total is compared with disposition.
  it("applies the sex total from disposition to the informational tiers", () => {
    expect(complete(root, "ed_rate")).toBe(144);
    const missing = copyData();
    edit(missing, "data/raw/ed_disposition_by_county.csv", (lines) => lines.filter((l) => !l.startsWith("Napa,2018,")));
    expect(complete(missing, "ed_rate")).toBe(143);

    const mismatch = copyData();
    edit(mismatch, "data/raw/ed_disposition_by_county.csv", (lines) => {
      const i = lines.findIndex((l) => l.startsWith("Napa,2018,"));
      const cells = lines[i].split(",");
      cells[3] = String(Number(cells[3]) + 1);
      lines[i] = cells.join(",");
      return lines;
    });
    expect(complete(mismatch, "ed_rate")).toBe(143);
  });

  it("does not use a suppressed sex-file total for payer or disposition", () => {
    const dir = copyData();
    expect(complete(dir, "ama_rate")).toBe(156);
    // Alameda 2013 has an absent disposition category.
    edit(dir, "data/raw/ed_sex_by_county.csv", (lines) =>
      lines.map((l) => (l.startsWith("Alameda,2013,Female,") ? "Alameda,2013,Female,,1,Cell suppressed for small numbers" : l)),
    );
    expect(complete(dir, "ama_rate")).toBe(155);
  });

  it("counts missing populations as uncovered ED-rate denominator cells", () => {
    const dir = copyData();
    edit(dir, "data/raw/dof_e2_county_population_2010-2025.csv", (lines) =>
      lines.filter((line) => !line.startsWith("Sonoma,2025,")),
    );
    expect(
      informationalTierCounts(dir).find((c) => c.measure === "ed_rate" && c.group === "county"),
    ).toMatchObject({ complete: 143, reportedCountsOnly: 1 });
    expect(
      informationalTierCounts(dir).find((c) => c.measure === "ed_rate" && c.group === "regional"),
    ).toMatchObject({ complete: 29, reportedCountsOnly: 3 });
  });

  it.each([
    ["sum evidence", "| Disposition vs sex, 2008–2025 | 58 California counties | 733/733 |", "| Disposition vs sex, 2008–2025 | 58 California counties | 732/733 |"],
    ["payer near misses", "| Merced | 2009 |", "| Merced | 2010 |"],
    ["informational tier counts", "| ama_rate | Bay Area counties | 162 | 156 |", "| ama_rate | Bay Area counties | 162 | 155 |"],
  ])("fails the data check when the documented %s changes", (_name, from, to) => {
    const dir = copyData();
    const path = join(dir, "docs", "data-sources.md");
    const doc = readFileSync(path, "utf8");
    expect(doc).toContain(from);
    writeFileSync(path, doc.replace(from, to));
    expect(checkCoveragePolicy(dir).length).toBeGreaterThan(0);
  });
});
