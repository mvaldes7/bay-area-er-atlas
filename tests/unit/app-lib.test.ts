import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  completenessInfo,
  describeBreak,
  formatValue,
  getCell,
  inlineLabel,
  isDisplayEligible,
  isRankEligible,
  missingText,
  parseSelection,
  partialYearFor,
  rankCounties,
  selectionToSearch,
  suppressedDenominatorNote,
  yearSuffix,
} from "@/lib/atlas";
import { projectCounties } from "@/lib/geo";
import { PALETTES, colorFor, measureBins } from "@/lib/scale";
import { spacedTicks } from "@/components/TrendChart";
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

describe("invalid URL params (A-16)", () => {
  it("falls back to the default 2025 view and canonicalizes to an empty search", () => {
    const sel = parseSelection(atlas, "?year=1900&measure=bogus&county=zzz");
    expect(sel).toEqual({ measure: "ed_rate", year: 2025, county: null });
    expect(selectionToSearch(atlas, sel)).toBe("");
  });

  it("uses the measure's default year for a year it does not have", () => {
    expect(parseSelection(atlas, "?measure=ama_rate&year=1900").year).toBe(2025);
    expect(parseSelection(atlas, "?measure=ed_rate&year=2009").year).toBe(2025);
    expect(parseSelection(atlas, "?measure=ed_rate&year=2016").year).toBe(2016);
  });
});

describe("inline labels keep acronyms (A-15)", () => {
  it("keeps ER and Medi-Cal, lower-cases ordinary first words", () => {
    expect(inlineLabel("ER visits")).toBe("ER visits");
    expect(inlineLabel("Medi-Cal share")).toBe("Medi-Cal share");
    expect(inlineLabel("Left against advice")).toBe("left against advice");
    expect(inlineLabel("Preventable hospitalizations")).toBe("preventable hospitalizations");
    expect(inlineLabel("Asthma admissions, 18 to 39")).toBe("asthma admissions, 18 to 39");
  });
});

describe("legend bins do not overlap (A-17)", () => {
  for (const m of atlas.measures) {
    it(`${m.id}: each bin starts above the previous max, and every value maps to one bin`, () => {
      const bins = measureBins(atlas, m.id, m.scaleGroup);
      expect(bins.length).toBeGreaterThan(1);
      for (let i = 0; i < bins.length; i++) {
        expect(bins[i].min).toBeLessThanOrEqual(bins[i].max);
        if (i > 0) {
          expect(bins[i].min).toBeGreaterThan(bins[i - 1].max);
          expect(bins[i].min).toBeCloseTo(bins[i - 1].max + 0.1, 5);
        }
      }
      const values = atlas.counties.flatMap((c) =>
        Object.values(atlas.values[m.id]?.[c.slug] ?? {}).map((cell) => cell.value),
      );
      for (const v of values) {
        if (v === null) continue;
        const hits = bins.filter((b) => v >= b.min - 1e-9 && v <= b.max + 1e-9);
        // Values are published to 1 decimal, so each lands in exactly one display range.
        expect(hits.length, `value ${v}`).toBe(1);
        expect(colorFor(v, bins)).toBe(hits[0].color);
      }
    });
  }
});

describe("chart ticks (A-12)", () => {
  it("drops x ticks that would crowd at phone widths, keeping the last year", () => {
    const years = [2008, 2010, 2015, 2020, 2025];
    const x = (y: number) => 52 + ((y - 2008) / 17) * 220;
    const t = spacedTicks(years, x);
    expect(t).toContain(2025);
    expect(t).not.toContain(2010);
    for (let i = 1; i < t.length; i++) expect(x(t[i]) - x(t[i - 1])).toBeGreaterThanOrEqual(44);
  });
});

describe("partial years (A-29) and break details (A-31)", () => {
  const pqi15 = atlas.measures.find((m) => m.id === "pqi_15")!;
  const ed = atlas.measures.find((m) => m.id === "ed_rate")!;

  it("flags only 2015 PQI", () => {
    expect(partialYearFor(pqi15, 2015)?.label).toBe("Q1–Q3 only");
    expect(partialYearFor(pqi15, 2016)).toBeNull();
    expect(partialYearFor(ed, 2015)).toBeNull();
    expect(yearSuffix(pqi15, 2015)).toBe(" (Q1–Q3 only)");
    expect(yearSuffix(ed, 2025)).toBe(" (preliminary)");
    expect(yearSuffix(ed, 2020)).toBe("");
  });

  it("passes the risk-adjustment detail through describeBreak", () => {
    expect(describeBreak(pqi15.breaks, 2015)?.detail).toMatch(/Risk adjustment changes/);
    expect(describeBreak(ed.breaks, 2020)?.detail).toBeNull();
  });
});

describe("completeness and eligibility UI helpers (M7-6)", () => {
  it("withholds ineligible partial cells from display and ranking", () => {
    const solano2024 = getCell(atlas, "ama_rate", "solano", 2024);
    expect(isDisplayEligible(solano2024)).toBe(false);
    expect(isRankEligible(solano2024)).toBe(false);
    expect(completenessInfo(solano2024)).toEqual({
      label: "Partial",
      tone: "partial",
      withheld: true,
      coverageText: "Numerator 1/1, denominator 14/17 cells",
    });

    const bay2025 = getCell(atlas, "ama_rate", "bay-area", 2025);
    expect(isDisplayEligible(bay2025)).toBe(true);
    expect(completenessInfo(bay2025)).toEqual({
      label: "Partial",
      tone: "partial",
      withheld: false,
      coverageText: "Numerator 9/9, denominator 149/153 cells",
    });

    const ed2025 = getCell(atlas, "ed_rate", "solano", 2025);
    expect(isDisplayEligible(ed2025)).toBe(true);
    expect(completenessInfo(ed2025)?.label).toBe("Complete");
  });

  it("excludes ineligible counties from rankCounties while keeping eligible PQI counties", () => {
    const ama2024 = rankCounties(atlas, "ama_rate", 2024);
    expect(ama2024.rankOf.has("solano")).toBe(false);
    expect(ama2024.rankedCount).toBeLessThan(9);

    const pqi2024 = rankCounties(atlas, "pqi_90", 2024);
    expect(pqi2024.rankedCount).toBe(9);
  });

  it("replaces 'may be slightly off' with factual suppressed-cell coverage wording", () => {
    const bay2024 = getCell(atlas, "ama_rate", "bay-area", 2024);
    const note = suppressedDenominatorNote(bay2024, "The Bay Area total");
    expect(note).toBe("The Bay Area total excludes 12 suppressed cells from its denominator (134 of 153 denominator cells reported).");
    expect(note).not.toContain("may be slightly off");
  });
});

