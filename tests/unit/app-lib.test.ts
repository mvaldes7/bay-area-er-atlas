import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { describeBreak, formatValue, missingText, parseSelection, selectionToSearch } from "@/lib/atlas";
import { projectCounties } from "@/lib/geo";
import { PALETTES, measureBins } from "@/lib/scale";
import type { Atlas } from "@pipeline/types";

const atlas = JSON.parse(readFileSync("public/data/atlas.json", "utf8")) as Atlas;

describe("URL selection", () => {
  it("round-trips measure, year and county", () => {
    const sel = parseSelection(atlas, "?measure=pqi_90&year=2018&county=marin");
    expect(sel).toEqual({ measure: "pqi_90", year: 2018, county: "marin" });
    expect(selectionToSearch(atlas, sel)).toBe("?measure=pqi_90&year=2018&county=marin");
  });

  it("falls back safely on bad params and snaps to an available year", () => {
    expect(parseSelection(atlas, "?measure=nope&county=atlantis")).toEqual({ measure: "ed_rate", year: 2025, county: null });
    expect(parseSelection(atlas, "?measure=pqi_90&year=2025").year).toBe(2024);
  });
});

describe("formatting", () => {
  it("shows suppressed cells as suppressed, never 0", () => {
    expect(missingText({ value: null, numerator: null, denominator: null, suppressed: { code: 1, description: "x" } })).toBe("Suppressed");
    expect(formatValue(null, atlas.measures[0])).not.toBe("0");
  });
});

describe("scales", () => {
  it("uses a different palette for per-1,000 and per-100,000 measures", () => {
    const ed = measureBins(atlas, "ed_rate", "per1000").map((b) => b.color);
    const pqi = measureBins(atlas, "pqi_90", "per100k").map((b) => b.color);
    expect(ed).toEqual(PALETTES.per1000);
    expect(pqi).toEqual(PALETTES.per100k);
    expect(ed.some((c) => pqi.includes(c))).toBe(false);
  });
});

describe("projection", () => {
  it("projects all nine counties into the SVG box", () => {
    const geo = JSON.parse(readFileSync("public/data/counties.geojson", "utf8"));
    const map = projectCounties(geo.features, 640);
    expect(map.counties).toHaveLength(9);
    expect(map.height).toBeGreaterThan(400);
    for (const c of map.counties) expect(c.d.startsWith("M")).toBe(true);
  });
});

describe("break badge text", () => {
  const breaks = [{ after: 2019, label: "Population estimates change vintage (2019 to 2020)" }];

  it("warns strongly right next to a break", () => {
    expect(describeBreak(breaks, 2020)).toMatchObject({ span: "2019/20", near: true });
    expect(describeBreak(breaks, 2019)?.text).toMatch(/right before the break/);
  });

  it("names the side of the break otherwise, and is absent without breaks", () => {
    expect(describeBreak(breaks, 2025)).toMatchObject({ near: false });
    expect(describeBreak(breaks, 2025)?.text).toMatch(/2025 is after the break/);
    expect(describeBreak([], 2025)).toBeNull();
  });
});
