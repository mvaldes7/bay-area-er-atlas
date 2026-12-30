import { mkdtempSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { criticalProblems, runPipeline, writePublishedOutputs } from "../../scripts/pipeline/build";
import {
  LIFECYCLE_STATES,
  SOURCE_REGISTER_PATH,
  checkQualityContract,
  checkSourceRegister,
  readSourceRegister,
} from "../../scripts/pipeline/foundation";
import type { Atlas } from "@pipeline/types";

const root = process.cwd();
const atlas = JSON.parse(readFileSync(join(root, "public", "data", "atlas.json"), "utf8")) as Atlas;
const register = readSourceRegister(root);

describe("source register (M7-1)", () => {
  it("covers only the ED sex, payer, and disposition files", () => {
    expect(register.datasets.map((d) => d.localPath)).toEqual([
      "data/raw/ed_sex_by_county.csv",
      "data/raw/ed_expected_payer_by_county.csv",
      "data/raw/ed_disposition_by_county.csv",
    ]);
  });

  it("uses the section 4.3 lifecycle states and marks these files Published", () => {
    expect(register.lifecycleStates.map((s) => s.state)).toEqual([...LIFECYCLE_STATES]);
    for (const dataset of register.datasets) expect(dataset.lifecycle).toBe("Published");
  });

  it("uses the file checksum as the source version and keeps previous versions", () => {
    expect(checkSourceRegister(register, atlas.sources, root)).toEqual([]);
    for (const dataset of register.datasets) {
      const source = atlas.sources.find((s) => s.path === dataset.localPath);
      expect(dataset.versions[0].sourceVersion).toBe(source?.sha256);
      expect(dataset.versions[0].sha256).toBe(source?.sha256);
      expect(Array.isArray(dataset.previousVersions)).toBe(true);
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
    expect(checkQualityContract(atlas)).toEqual([]);
  });

  it("keeps completeness separate from partial-year coverage", () => {
    const cell = atlas.values.pqi_90.alameda["2015"];
    expect(cell.coverage).toBe("Q1-Q3");
    expect(cell.completeness).toBeUndefined();
  });

  it("rejects an eligibility decision while the threshold is undecided", () => {
    const broken = structuredClone(atlas);
    broken.measures[0].registry!.comparisonEligibility = "eligible";
    expect(checkQualityContract(broken).join("\n")).toContain("eligibility must stay undetermined");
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
