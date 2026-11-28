import { readFileSync } from "node:fs";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runPipeline } from "../../scripts/pipeline/build";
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
