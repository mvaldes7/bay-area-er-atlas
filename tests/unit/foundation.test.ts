import { mkdtempSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { criticalProblems, runPipeline, writePublishedOutputs } from "../../scripts/pipeline/build";
import { checkCoverageInvariants, checkPayerReconciliation } from "../../scripts/pipeline/check";
import { buildPayerReconciliation } from "../../scripts/pipeline/measures";
import {
  LIFECYCLE_STATES,
  SOURCE_REGISTER_PATH,
  checkQualityContract,
  checkSourceRegister,
  linkRegisterIds,
  readSourceRegister,
} from "../../scripts/pipeline/foundation";
import type { RegisterDataset } from "../../scripts/pipeline/foundation";
import type { Atlas } from "@pipeline/types";

const root = process.cwd();
const atlas = JSON.parse(readFileSync(join(root, "public", "data", "atlas.json"), "utf8")) as Atlas;
const register = readSourceRegister(root);

describe("source register (M7-1)", () => {
  it("includes the ED sex, payer, and disposition files", () => {
    expect(register.datasets.map((d) => d.localPath)).toEqual(
      expect.arrayContaining([
      "data/raw/ed_sex_by_county.csv",
      "data/raw/ed_expected_payer_by_county.csv",
      "data/raw/ed_disposition_by_county.csv",
    ]));
  });

  it("uses the section 4.3 lifecycle states and marks these files Published", () => {
    expect(register.lifecycleStates.map((s) => s.state)).toEqual([...LIFECYCLE_STATES]);
    for (const dataset of register.datasets.filter((d) => d.id.startsWith("hcai-ed-patient-county-"))) expect(dataset.lifecycle).toBe("Published");
  });

  it("uses the file checksum as the source version and keeps previous versions", () => {
    expect(checkSourceRegister(register, atlas.sources, root)).toEqual([]);
    for (const dataset of register.datasets) {
      const source = atlas.sources.find((s) => s.path === dataset.localPath);
      if (!source) continue;
      const current = dataset.versions.filter((v) => v.status === "current");
      expect(current).toHaveLength(1);
      expect(current[0].sourceVersion).toBe(source.sha256);
      expect(current[0].sha256).toBe(source.sha256);
      expect(dataset).not.toHaveProperty("previousVersions");
    }
  });

  it("records unknown fields with where they were looked up", () => {
    for (const dataset of register.datasets) {
      expect(dataset.unknown.length).toBeGreaterThan(0);
      for (const item of dataset.unknown) {
        expect(item.field).toBeTruthy();
        expect(item.lookedIn.length).toBeGreaterThan(0);
      }
    }
  });

  it("fails if a current checksum does not match the file", () => {
    const broken = structuredClone(register);
    broken.datasets[0].versions[0].sha256 = "0".repeat(64);
    broken.datasets[0].versions[0].sourceVersion = "0".repeat(64);
    expect(checkSourceRegister(broken, atlas.sources, root).join("\n")).toContain("does not match the file checksum");
  });
});

describe("quality contract and measure registry (M7-2)", () => {
  it("keeps schemaVersion 1 and links the source register", () => {
    expect(atlas.schemaVersion).toBe(1);
    expect(atlas.sourceRegister).toBe(SOURCE_REGISTER_PATH);
  });

  it("adds a registry entry to every measure without deciding eligibility", () => {
    expect(atlas.measures).toHaveLength(5);
    for (const measure of atlas.measures) {
      expect(measure.registry?.formula).toBeTruthy();
      expect(measure.registry?.numerator).toBeTruthy();
      expect(measure.registry?.denominator).toBeTruthy();
      expect(measure.registry?.comparisonEligibility).toBe("undetermined");
      expect(measure.registry?.rankingEligibility).toBe("undetermined");
    }
    expect(checkQualityContract(atlas, register)).toEqual([]);
  });

  it("keeps completeness separate from partial-year coverage", () => {
    const cell = atlas.values.pqi_90.alameda["2015"];
    expect(cell.coverage).toBe("Q1-Q3");
    expect(cell.completeness).toBeUndefined();
  });

  it("keeps registry-level eligibility undetermined", () => {
    const broken = structuredClone(atlas);
    broken.measures[0].registry!.comparisonEligibility = "eligible";
    expect(checkQualityContract(broken, register).join("\n")).toContain("registry-level eligibility must stay undetermined");
  });
});

describe("validation before writing public output", () => {
  it("does not write atlas.json when a critical check fails", () => {
    const dir = mkdtempSync(join(tmpdir(), "atlas-prewrite-"));
    const target = join(dir, "atlas.json");
    writeFileSync(target, "previous output\n");
    const broken = structuredClone(atlas);
    broken.measures[0].registry = undefined;
    const problems = criticalProblems(broken, readFileSync(join(root, "data", "raw", "pqi_preventable_hospitalizations_by_county_2005-2024.csv"), "utf8"), root);
    expect(problems.join("\n")).toContain("measure registry missing");
    expect(() => writePublishedOutputs(dir, broken, {}, problems)).toThrow(/before writing public output/);
    expect(readFileSync(target, "utf8")).toBe("previous output\n");
    expect(existsSync(join(dir, "counties.geojson"))).toBe(false);
  });

  it("writes output only after the critical checks pass", () => {
    const dir = mkdtempSync(join(tmpdir(), "atlas-write-"));
    const { atlas: built } = runPipeline(dir);
    expect(existsSync(join(dir, "atlas.json"))).toBe(true);
    expect(criticalProblems(built, readFileSync(join(root, "data", "raw", "pqi_preventable_hospitalizations_by_county_2005-2024.csv"), "utf8"), root)).toEqual([]);
  });
});

describe("source register validation (REV-077)", () => {
  const check = (r: typeof register, sources = atlas.sources) => checkSourceRegister(r, sources, root);

  function extraDataset(): RegisterDataset {
    const extra = structuredClone(register.datasets[0]);
    const source = atlas.sources.find((s) => s.path === "data/raw/dof_e2_county_population_2010-2025.csv")!;
    extra.id = "dof-e2-county-population";
    extra.publisher = "California Department of Finance";
    extra.localPath = source.path;
    extra.versions = [{ sourceVersion: source.sha256, sha256: source.sha256, rows: source.rows, status: "current" }];
    return extra;
  }

  function discoveredDataset(id: string): RegisterDataset {
    const extra = structuredClone(register.datasets[0]);
    extra.id = id;
    extra.lifecycle = "Discovered";
    extra.localPath = "unknown";
    extra.versions = [];
    extra.unknown.push({ field: "localPath", lookedIn: ["docs/data-inventory.md"], note: "Not downloaded." });
    return extra;
  }

  it("allows additional atlas sources and links them to the register", () => {
    const expanded = structuredClone(register);
    expanded.datasets.push(extraDataset());
    const sources = linkRegisterIds(atlas.sources, expanded);
    expect(sources.find((s) => s.path === "data/raw/dof_e2_county_population_2010-2025.csv")?.registerId).toBe("dof-e2-county-population");
    expect(check(expanded, sources)).toEqual([]);
    expect(checkQualityContract(atlas, expanded)).toEqual([]);
  });

  it("allows discovered and downloaded inventory files that are not integrated yet", () => {
    const expanded = structuredClone(register);
    expanded.datasets.push(discoveredDataset("future-one"), discoveredDataset("future-two"));
    const downloaded = discoveredDataset("future-downloaded");
    downloaded.lifecycle = "Downloaded";
    downloaded.localPath = "data/raw-full/test-file-not-present.csv";
    downloaded.unknown = downloaded.unknown.filter((u) => u.field !== "localPath");
    downloaded.versions = structuredClone(register.datasets[0].versions);
    expanded.datasets.push(downloaded);
    expect(check(expanded)).toEqual([]);

    downloaded.lifecycle = "Published";
    expect(check(expanded).join("\n")).toContain("local path is not in atlas sources");
  });

  it.each(register.datasets.map((d) => d.id))("fails when required dataset %s is removed", (id) => {
    const expected = ["hcai-ed-patient-county-sex", "hcai-ed-patient-county-expected-payer", "hcai-ed-patient-county-disposition"];
    const broken = structuredClone(register);
    broken.datasets = broken.datasets.filter((d) => d.id !== id);
    if (expected.includes(id)) expect(check(broken).join("\n")).toContain(`source register missing ${id}`);
  });

  it("fails on duplicate ids", () => {
    const broken = structuredClone(register);
    const extra = extraDataset();
    extra.id = broken.datasets[0].id;
    broken.datasets.push(extra);
    expect(check(broken).join("\n")).toContain("source register duplicate id");
  });

  it.each(["data/raw/ed_sex_by_county.csv", "data/raw/../raw/ed_sex_by_county.csv"])(
    "fails on duplicate localPath %s",
    (path) => {
      const broken = structuredClone(register);
      const extra = extraDataset();
      extra.localPath = path;
      broken.datasets.push(extra);
      expect(check(broken).join("\n")).toContain("source register duplicate localPath");
    },
  );

  const fields = [
    "id", "name", "publisher", "sourceUrl", "datasetName", "datasetUrl", "sourceFileIdentifier",
    "localPath", "accessed", "updated", "serviceYears", "geographicCoverage", "unitOfObservation", "grain",
  ];

  it.each(fields)("fails when required provenance field %s is missing or empty", (field) => {
    for (const empty of [undefined, null, "", "   "]) {
      const broken = structuredClone(register);
      const dataset = broken.datasets[0] as unknown as Record<string, unknown>;
      if (empty === undefined) delete dataset[field];
      else dataset[field] = empty;
      expect(check(broken).join("\n")).toContain(`required provenance field ${field} is missing`);
    }
  });

  it.each(fields.filter((f) => f !== "id" && f !== "localPath"))(
    "accepts %s only when it is explicitly recorded as unknown",
    (field) => {
      const changed = structuredClone(register);
      const dataset = changed.datasets[0];
      (dataset as unknown as Record<string, unknown>)[field] = "unknown";
      expect(check(changed).join("\n")).toContain(`${field} is unknown but has no matching unknown entry`);
      dataset.unknown.push({ field, lookedIn: ["docs/data-inventory.md"], note: "Not provided by the publisher." });
      expect(check(changed)).toEqual([]);

      delete (dataset as unknown as Record<string, unknown>)[field];
      expect(check(changed).join("\n")).toContain(`required provenance field ${field} is missing`);
    },
  );

  it.each([
    ["sourceUrl", "not a url", "sourceUrl is not an http(s) URL"],
    ["datasetUrl", "file:///tmp/data.csv", "datasetUrl is not an http(s) URL"],
    ["accessed", "2026-02-30", "accessed is not a valid date"],
    ["updated", "yesterday", "updated is not a valid date"],
    ["serviceYears", { from: 2025, to: 2008 }, "required provenance field serviceYears is missing or invalid"],
  ] as const)("fails on invalid %s value", (field, value, message) => {
    const broken = structuredClone(register);
    (broken.datasets[0] as unknown as Record<string, unknown>)[field] = value;
    expect(check(broken).join("\n")).toContain(message);
  });

  it("keeps current and previous releases in one versions list", () => {
    const changed = structuredClone(register);
    const dataset = changed.datasets[0];
    const hash = "1".repeat(64);
    dataset.versions.push({ sourceVersion: hash, sha256: hash, rows: 10, status: "previous" });
    expect(check(changed)).toEqual([]);

    dataset.versions[1].sourceVersion = "invalid";
    expect(check(changed).join("\n")).toContain("previous source version must be its sha256");
    dataset.versions[1] = { ...dataset.versions[0], status: "current" };
    const problems = check(changed).join("\n");
    expect(problems).toContain("expected one current version");
    expect(problems).toContain("duplicate version");
  });

  it("rejects the removed previousVersions field", () => {
    const broken = structuredClone(register);
    Object.assign(broken.datasets[0], { previousVersions: [] });
    expect(check(broken).join("\n")).toContain("previousVersions is not used");
  });
});

describe("quality contract validation (REV-077)", () => {
  const cellOf = (a: Atlas) => a.values.pqi_90.alameda["2015"];

  it("marks non-category and category cell eligibility by the M7-4 contract", () => {
    for (const measure of ["pqi_15", "pqi_90"]) {
      for (const byArea of Object.values(atlas.values[measure])) {
        for (const cell of Object.values(byArea)) {
          expect(cell.comparisonEligibility).toBe("undetermined");
          expect(cell.rankingEligibility).toBe("undetermined");
        }
      }
    }
    for (const measure of ["ed_rate", "ama_rate", "medi_cal_share"]) {
      let count = 0;
      for (const byArea of Object.values(atlas.values[measure])) {
        for (const cell of Object.values(byArea)) {
          count++;
          expect(["eligible", "ineligible"]).toContain(cell.comparisonEligibility);
          expect(["eligible", "ineligible"]).toContain(cell.rankingEligibility);
          expect(cell.numeratorCoverage).toBeDefined();
          expect(cell.denominatorCoverage).toBeDefined();
          expect(cell.completeness).toBeDefined();
        }
      }
      expect(count).toBeGreaterThan(0);
    }
  });

  it.each(["comparisonEligibility", "rankingEligibility"] as const)(
    "fails when cell %s is missing, null, empty, or decided",
    (field) => {
      for (const value of [undefined, null, "", "eligible", "ineligible"]) {
        const broken = structuredClone(atlas);
        const cell = cellOf(broken) as unknown as Record<string, unknown>;
        if (value === undefined) delete cell[field];
        else cell[field] = value;
        expect(checkQualityContract(broken, register).join("\n")).toContain(
          `pqi_90 alameda 2015: invalid ${field === "comparisonEligibility" ? "comparison eligibility" : "ranking eligibility"}`,
        );
      }
    },
  );

  it.each(["complete", "partial", "unavailable"] as const)("accepts completeness status %s", (status) => {
    const changed = structuredClone(atlas);
    cellOf(changed).completeness = { status };
    expect(checkQualityContract(changed, register)).toEqual([]);
  });

  it("rejects completeness status pending", () => {
    const broken = structuredClone(atlas);
    Object.assign(cellOf(broken), { completeness: { status: "pending" } });
    expect(checkQualityContract(broken, register).join("\n")).toContain(
      "completeness must be complete, partial, or unavailable",
    );
  });

  it.each(["numeratorCoverage", "denominatorCoverage"] as const)(
    "requires valid %s for ED rate cells",
    (field) => {
      const broken = structuredClone(atlas);
      const cell = broken.values.ed_rate.alameda["2025"];
      delete cell[field];
      expect(checkQualityContract(broken, register).join("\n")).toContain(
        `ed_rate alameda 2025: ${field} missing`,
      );
      const invalid = structuredClone(atlas);
      invalid.values.ed_rate.alameda["2025"][field] = { reported: 2, expected: 1 };
      expect(checkQualityContract(invalid, register).join("\n")).toContain(
        `ed_rate alameda 2025: ${field}.reported cannot exceed expected`,
      );
    },
  );

  it("allows the documented DOF and PQI sources before they are registered", () => {
    const ids = atlas.measures.flatMap((m) => m.registry!.sourceIds);
    expect(ids).toContain("dof-e2-county-population");
    expect(ids).toContain("hcai-pqi-by-county");
    expect(checkQualityContract(atlas, register)).toEqual([]);
  });

  it.each([
    ["dof-e2-county-population", "unknown-source", "is not in the source register or the allowed unregistered sources"],
    ["hcai-pqi-by-county", "misspelled-pqi", "is not in the source register or the allowed unregistered sources"],
  ])("rejects an unrecognized replacement for %s", (original, replacement, message) => {
    const broken = structuredClone(atlas);
    const registry = broken.measures.find((m) => m.registry!.sourceIds.includes(original))!.registry!;
    registry.sourceIds = registry.sourceIds.map((id) => (id === original ? replacement : id));
    registry.sourceVersions = registry.sourceVersions.map((v) =>
      v.sourceId === original ? { ...v, sourceId: replacement } : v,
    );
    expect(checkQualityContract(broken, register).join("\n")).toContain(message);
  });

  it.each(["dof-e2-county-population", "hcai-ed-patient-county-sex"])(
    "fails when registry source %s points to another file",
    (id) => {
      const broken = structuredClone(atlas);
      const version = broken.measures.find((m) => m.id === "ed_rate")!.registry!.sourceVersions.find((v) => v.sourceId === id)!;
      const other = atlas.sources.find((s) => s.path === "data/raw/ed_disposition_by_county.csv")!;
      version.path = other.path;
      version.sha256 = other.sha256;
      expect(checkQualityContract(broken, register).join("\n")).toContain(`registry source ${id} does not match`);
    },
  );

  it("labels the JSON schema as partial documentation", async () => {
    const schema = JSON.parse(readFileSync(join(root, "docs", "atlas.schema.json"), "utf8")) as {
      title: string;
      description: string;
      properties: { values: unknown };
    };
    expect(schema.title).toContain("partial documentation");
    expect(schema.description).toContain("not executed by pnpm data:check");
    expect(schema.properties.values).toBeDefined();
    expect(readFileSync(join(root, "docs", "sql-to-json.md"), "utf8")).toContain(
      "`docs/atlas.schema.json` is partial documentation only",
    );
  });
});

describe("coverage and completeness CI invariants (M7-7)", () => {
  it("passes on the built atlas", () => {
    expect(checkCoverageInvariants(atlas)).toEqual([]);
  });

  it("requires coverage metadata on every Bay Area and California aggregate", () => {
    const missingDenCov = structuredClone(atlas);
    delete missingDenCov.values.ama_rate["bay-area"]["2024"].denominatorCoverage;
    expect(checkCoverageInvariants(missingDenCov).join("\n")).toContain(
      "ama_rate bay-area 2024: aggregate is missing required coverage metadata",
    );

    const missingComp = structuredClone(atlas);
    delete missingComp.values.medi_cal_share.california["2025"].completeness;
    expect(checkCoverageInvariants(missingComp).join("\n")).toContain(
      "medi_cal_share california 2025: aggregate is missing required coverage metadata",
    );

    const missingAggCell = structuredClone(atlas);
    delete missingAggCell.values.ed_rate["bay-area"]["2025"];
    expect(checkCoverageInvariants(missingAggCell).join("\n")).toContain("ed_rate bay-area 2025: missing aggregate cell");
  });

  it("blocks incomplete values marked as complete", () => {
    const brokenPartial = structuredClone(atlas);
    const cell = brokenPartial.values.ama_rate["bay-area"]["2024"];
    cell.completeness = { status: "complete" };
    const problems = checkCoverageInvariants(brokenPartial).join("\n");
    expect(problems).toContain("cannot be marked complete");
    expect(problems).toContain("suppressed denominator cell(s) cannot be marked complete");
  });

  it("blocks missing or suppressed cells marked complete or eligible", () => {
    const brokenSuppressed = structuredClone(atlas);
    const cell = brokenSuppressed.values.ama_rate.napa["2024"];
    cell.value = null;
    cell.numerator = null;
    cell.suppressed = { code: 1, description: "Cell suppressed" };
    cell.completeness = { status: "complete" };
    cell.comparisonEligibility = "eligible";
    const problems = checkCoverageInvariants(brokenSuppressed).join("\n");
    expect(problems).toContain("incomplete or missing cell cannot be marked complete");
    expect(problems).toContain("missing or suppressed cell cannot be eligible");
  });

  it("blocks cells below 95% coverage marked as eligible", () => {
    const brokenIneligible = structuredClone(atlas);
    const cell = brokenIneligible.values.ama_rate["bay-area"]["2024"];
    cell.comparisonEligibility = "eligible";
    cell.rankingEligibility = "eligible";
    expect(checkCoverageInvariants(brokenIneligible).join("\n")).toContain("does not match coverage (ineligible)");
  });
});

describe("payer vs sex file reconciliation and CI invariants (M7-9, M7-11)", () => {
  const findRecon = (area: string, year: number) =>
    atlas.payerReconciliation?.find((r) => r.area === area && r.year === year);

  it("records documented differences for 2009, 2024, and 2025 with unresolved status and warning", () => {
    expect(checkPayerReconciliation(atlas)).toEqual([]);
    expect(findRecon("bay-area", 2025)).toMatchObject({
      sexTotal: 2376934,
      payerTotal: 2376690,
      dispositionTotal: 2376934,
      difference: 244,
      payerSuppressedCells: 0,
      resolutionStatus: "unresolved",
    });
    expect(findRecon("bay-area", 2025)?.warning).toBeTruthy();
    expect(findRecon("bay-area", 2024)).toMatchObject({ difference: 457, resolutionStatus: "unresolved" });
    expect(findRecon("california", 2009)).toMatchObject({ difference: 5, resolutionStatus: "unresolved" });
    expect(findRecon("california", 2024)).toMatchObject({ difference: 3923, resolutionStatus: "unresolved" });
    expect(findRecon("california", 2025)).toMatchObject({ difference: 4206, resolutionStatus: "unresolved" });
  });

  it("records matched status for 2008 and 2010–2023", () => {
    for (const year of [2008, 2010, 2015, 2020, 2023]) {
      expect(findRecon("bay-area", year)).toMatchObject({ difference: 0, resolutionStatus: "matched" });
      expect(findRecon("california", year)).toMatchObject({ difference: 0, resolutionStatus: "matched" });
    }
  });

  it("computes synthetic reversed, missing, and zero differences", () => {
    const sex = [
      "Patient County,Service Year,Gender,Encounters,AnnotationCode,AnnotationDesc",
      "Alameda,2025,Female,100,,",
      "Solano,2025,Female,100,,",
      "Marin,2025,Female,100,,",
    ].join("\n");
    const payer = [
      "Patient County,Service year,Expected Payer,Encounters,AnnotationCode,AnnotationDesc",
      // Reversed: payer (120) > sex (100) -> difference -20
      "Alameda,2025,Medi-Cal,120,,",
      // Zero difference: payer (100) === sex (100) -> difference 0
      "Solano,2025,Medi-Cal,100,,",
      // Missing: Marin absent from payer -> payerTotal 0, difference +100
    ].join("\n");
    const disp = "Patient County,Service year,Disposition,Encounters,AnnotationCode,AnnotationDesc\nAlameda,2025,Routine,100,,\n";
    const entries = buildPayerReconciliation({ edSex: sex, edPayer: payer, edDisposition: disp }, atlas.sources)!;

    expect(entries.find((e) => e.area === "alameda" && e.year === 2025)).toMatchObject({
      sexTotal: 100,
      payerTotal: 120,
      difference: -20,
      resolutionStatus: "unresolved",
    });
    expect(entries.find((e) => e.area === "solano" && e.year === 2025)).toMatchObject({
      sexTotal: 100,
      payerTotal: 100,
      difference: 0,
      resolutionStatus: "matched",
    });
    expect(entries.find((e) => e.area === "marin" && e.year === 2025)).toMatchObject({
      sexTotal: 100,
      payerTotal: 0,
      difference: 100,
      resolutionStatus: "unresolved",
    });
  });

  it("fails CI on undocumented differences, changed documented differences, zeroed documented differences, or missing warnings", () => {
    const undocumented = structuredClone(atlas);
    const bay2023 = undocumented.payerReconciliation!.find((r) => r.area === "bay-area" && r.year === 2023)!;
    bay2023.payerTotal -= 10;
    bay2023.difference = 10;
    bay2023.resolutionStatus = "unresolved";
    bay2023.warning = "synthetic";
    expect(checkPayerReconciliation(undocumented).join("\n")).toContain("undocumented payer vs sex difference (10)");

    const changed = structuredClone(atlas);
    const bay2025 = changed.payerReconciliation!.find((r) => r.area === "bay-area" && r.year === 2025)!;
    bay2025.payerTotal -= 1;
    bay2025.difference = 245;
    expect(checkPayerReconciliation(changed).join("\n")).toContain("documented difference (244) changed to 245");

    const zeroed = structuredClone(atlas);
    const zero2025 = zeroed.payerReconciliation!.find((r) => r.area === "bay-area" && r.year === 2025)!;
    zero2025.payerTotal = zero2025.sexTotal;
    zero2025.difference = 0;
    zero2025.resolutionStatus = "matched";
    expect(checkPayerReconciliation(zeroed).join("\n")).toContain("documented difference (244) changed to 0");

    const noWarning = structuredClone(atlas);
    const noWarn2025 = noWarning.payerReconciliation!.find((r) => r.area === "bay-area" && r.year === 2025)!;
    delete noWarn2025.warning;
    expect(checkPayerReconciliation(noWarning).join("\n")).toContain("unresolved difference must publish with a warning");
  });
});


