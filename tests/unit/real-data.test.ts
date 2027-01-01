import { readFileSync } from "node:fs";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runPipeline } from "../../scripts/pipeline/build";
import { checkAtlasInvariants } from "../../scripts/pipeline/check";
import type { Atlas, Cell } from "@pipeline/types";

// Runs the real pipeline into a temp folder, then checks it against the
// committed JSON and the figures in docs/research-brief.md.
const tmp = mkdtempSync(join(tmpdir(), "atlas-"));
const { atlas } = runPipeline(tmp);
const v = (m: string, area: string, year: number): Cell => atlas.values[m][area][String(year)];

describe("pipeline output on the real HCAI files", () => {
  it("is identical to the committed public/data files regardless of checkout line endings", () => {
    for (const f of ["atlas.json", "counties.geojson"]) {
      const rebuilt = readFileSync(join(tmp, f), "utf8").replace(/\r\n/g, "\n");
      const committed = readFileSync(join("public", "data", f), "utf8").replace(/\r\n/g, "\n");
      expect(rebuilt).toBe(committed);
    }
  });

  it("reproduces the 2025 ER visit rates from the research brief", () => {
    expect(v("ed_rate", "solano", 2025).value).toBe(424.6);
    expect(v("ed_rate", "san-francisco", 2025).value).toBe(255.8);
    expect(v("ed_rate", "contra-costa", 2025).value).toBe(370.5);
    expect(v("ed_rate", "bay-area", 2025)).toMatchObject({ value: 310.1, numerator: 2376934, denominator: 7665084 });
    expect(v("ed_rate", "california", 2025).value).toBe(326.7);
    expect(v("ed_rate", "bay-area", 2020).value).toBe(213.1);
  });

  it("reproduces payer, left-against-advice and PQI figures", () => {
    expect(v("medi_cal_share", "bay-area", 2025).value).toBe(34.4);
    expect(v("medi_cal_share", "san-francisco", 2025).value).toBe(38.8);
    expect(v("ama_rate", "san-francisco", 2025).value).toBe(31);
    expect(v("ama_rate", "bay-area", 2025).value).toBe(16.2);
    expect(v("pqi_90", "contra-costa", 2024).value).toBe(1032.4);
    expect(v("pqi_90", "marin", 2024).value).toBe(578.9);
    expect(v("pqi_90", "california", 2024).value).toBe(964.4);
  });

  it("keeps Bay Area PQI unpublished and uses the statewide PQI source row", () => {
    for (const id of ["pqi_90", "pqi_15"]) {
      for (const year of atlas.measures.find((m) => m.id === id)!.years) {
        expect(v(id, "bay-area", year)).toMatchObject({
          value: null,
          missing: "not_published",
        });
      }
    }
  });

  it("never stores a suppressed cell as a number", () => {
    let suppressed = 0;
    for (const byArea of Object.values(atlas.values)) {
      for (const byYear of Object.values(byArea)) {
        for (const cell of Object.values(byYear)) {
          if (cell.suppressed) {
            suppressed++;
            expect(cell.value).toBeNull();
            expect(cell.numerator).toBeNull();
          }
        }
      }
    }
    expect(suppressed).toBeGreaterThan(0);
    expect(v("pqi_15", "marin", 2024).suppressed?.code).toBe(1);
  });

  it("labels every measure with a unit, denominator and scale group", () => {
    for (const m of atlas.measures) {
      expect(m.unit).toMatch(/per 1,000|per 100,000|%/);
      expect(m.denominator.length).toBeGreaterThan(10);
      const expected = m.unit.startsWith("per 1,000") ? "per1000" : m.unit.startsWith("per 100,000") ? "per100k" : "percent";
      expect(m.scaleGroup).toBe(expected);
    }
  });

  it("puts trend breaks and preliminary flags where the data rules say", () => {
    const m = (id: string) => atlas.measures.find((x) => x.id === id)!;
    expect(m("ed_rate").breaks.map((b) => b.after)).toEqual([2019]);
    expect(m("pqi_90").breaks.map((b) => b.after)).toEqual([2015]);
    expect(m("ed_rate").preliminaryYears).toContain(2025);
    expect(v("pqi_90", "alameda", 2015).era).toBe("ICD-9");
    expect(v("pqi_90", "alameda", 2016).era).toBe("ICD-10");
  });

  it("records a checksum for every input, reference and derivation file", () => {
    const paths = atlas.sources.map((s) => s.path);
    expect(paths).toContain("data/raw/pqi_data_dictionary.csv");
    expect(paths).toContain("data/raw/dof/dof_e2_county_population_2020-2025.xlsx");
    expect(atlas.sources.find((s) => s.path.endsWith("pqi_data_dictionary.csv"))?.role).toBe("reference");
    for (const s of atlas.sources) expect(s.sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it("covers the nine Bay Area counties with boundaries", () => {
    const atlasTyped: Atlas = atlas;
    expect(atlasTyped.counties.map((c) => c.slug)).toHaveLength(9);
    const geo = JSON.parse(readFileSync(join("public", "data", "counties.geojson"), "utf8"));
    expect(geo.features.map((f: { properties: { slug: string } }) => f.properties.slug)).toEqual(
      atlasTyped.counties.map((c) => c.slug),
    );
  });
});

describe("REV-066 data notes (A-29, A-30, A-31)", () => {
  const pqiCsv = readFileSync(join("data", "raw", "pqi_preventable_hospitalizations_by_county_2005-2024.csv"), "utf8");
  const m = (id: string) => atlas.measures.find((x) => x.id === id)!;

  it("A-29: labels every 2015 PQI cell Q1-Q3 and both PQI measures carry the note", () => {
    for (const id of ["pqi_90", "pqi_15"]) {
      expect(m(id).partialYears).toEqual([expect.objectContaining({ year: 2015, label: "Q1–Q3 only" })]);
      for (const byYear of Object.values(atlas.values[id])) expect(byYear["2015"].coverage).toBe("Q1-Q3");
      expect(v(id, "alameda", 2014).coverage).toBeUndefined();
      expect(v(id, "alameda", 2016).coverage).toBeUndefined();
    }
    for (const id of ["ed_rate", "ama_rate", "medi_cal_share"]) expect(m(id).partialYears).toEqual([]);
  });

  it("A-30: the 18 Marin and Napa PQI #15 cells with blank counts are null plus code 1, inferred", () => {
    const hidden: string[] = [];
    for (const county of ["marin", "napa"]) {
      for (let y = 2005; y <= 2015; y++) {
        const cell = v("pqi_15", county, y);
        if (cell.suppressed?.inferred) {
          hidden.push(`${county} ${y}`);
          expect(cell.value).toBeNull();
          expect(cell.suppressed.code).toBe(1);
        }
      }
    }
    expect(hidden).toHaveLength(18);
    // Napa 2010 and 2011 have published counts (13 and 11), so they stay visible.
    expect(v("pqi_15", "napa", 2010)).toMatchObject({ value: 35, numerator: 13 });
    expect(v("pqi_15", "napa", 2011)).toMatchObject({ value: 29.3, numerator: 11 });
    // The raw file prints a rate for the hidden cells, and the atlas must not.
    expect(pqiCsv).toContain("2007,Marin,15,Asthma in Younger Adults (Age 18-39),,,6.9,6.7");
    expect(v("pqi_15", "marin", 2007).value).toBeNull();
    expect(atlas.dataIssues.join(" ")).toContain("18 Bay Area PQI cells (Napa 2005–2009 and 2012–2015, Marin 2007–2015)");
  });

  it("A-31: the ICD break explains the risk-adjustment reference change", () => {
    for (const id of ["pqi_90", "pqi_15"]) {
      expect(m(id).breaks[0].detail).toMatch(/2010 reference population.*2020, 2021 or 2022.*software versions/);
    }
    expect(m("ed_rate").breaks[0].detail).toBeUndefined();
  });

  it("the committed atlas passes the data:check invariants, and the checker catches a regression", () => {
    expect(checkAtlasInvariants(atlas, pqiCsv)).toEqual([]);
    const broken = structuredClone(atlas);
    broken.values.pqi_15.marin["2007"] = { value: 6.7, numerator: null, denominator: null, era: "ICD-9" };
    broken.values.pqi_15.napa["2005"] = { value: 0, numerator: null, denominator: null, era: "ICD-9" };
    delete (broken.values.pqi_90.alameda["2015"] as Cell).coverage;
    const problems = checkAtlasInvariants(broken, pqiCsv).join("\n");
    expect(problems).toContain("pqi_15 marin 2007: blank or suppressed source count but the atlas shows 6.7");
    expect(problems).toContain("pqi_15 napa 2005: blank or suppressed source count but the atlas shows 0");
    expect(problems).toContain("pqi_90 alameda 2015: coverage is not Q1-Q3");
  });
});
