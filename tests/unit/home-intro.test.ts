import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Atlas } from "@/lib/atlas";

afterEach(() => {
  vi.doUnmock("node:fs");
  vi.resetModules();
});

async function renderIntro(missing: Array<"solano" | "san-francisco"> = []) {
  vi.resetModules();
  vi.doMock("node:fs", async (importOriginal) => {
    const fs = await importOriginal<typeof import("node:fs")>();
    return {
      ...fs,
      readFileSync: ((...args: Parameters<typeof fs.readFileSync>) => {
        const result = fs.readFileSync(...args);
        if (String(args[0]).endsWith("public/data/atlas.json")) {
          const atlas = JSON.parse(String(result)) as Atlas;
          const year = atlas.measures.find((m) => m.id === "ed_rate")!.defaultYear;
          for (const area of missing) atlas.values.ed_rate[area][String(year)].value = null;
          return JSON.stringify(atlas);
        }
        return result;
      }) as typeof fs.readFileSync,
    };
  });
  vi.doMock("@/components/AtlasExplorer", () => ({ AtlasExplorer: (): ReactNode => null }));
  const { default: Home } = await import("@/app/page");
  const html = renderToStaticMarkup(createElement(Home));
  const lede = html.match(/<p class="lede">(.*?)<\/p>/s)?.[1];
  if (lede === undefined) throw new Error("Homepage intro not found");
  return lede.replace(/<!--.*?-->/g, "").replace(/&#x27;/g, "'");
}

const rest =
  " These counts only include visits where the patient went home without being admitted. This atlas shows how ER use differs across Bay Area counties. Public data can show the gaps, but it can't explain them by itself.";

describe("homepage intro", () => {
  it("compares Solano and San Francisco using atlas data", async () => {
    expect(await renderIntro()).toBe(
      'In 2025, Solano County residents made <strong class="tabular">424.6</strong> ER visits for every 1,000 people. San Francisco residents made <strong class="tabular">255.8</strong>, so Solano residents went to the ER 1.7 times as often.' +
        rest,
    );
  });

  it.each([
    { missing: ["solano"] as ["solano"], solano: "–", sf: "255.8" },
    { missing: ["san-francisco"] as ["san-francisco"], solano: "424.6", sf: "–" },
    { missing: ["solano", "san-francisco"] as ["solano", "san-francisco"], solano: "–", sf: "–" },
  ])("omits the ratio when data is missing for $missing", async ({ missing, solano, sf }) => {
    expect(await renderIntro(missing)).toBe(
      `In 2025, Solano County residents made <strong class="tabular">${solano}</strong> ER visits for every 1,000 people. San Francisco residents made <strong class="tabular">${sf}</strong>. A ratio comparing the two is not available.` +
        rest,
    );
  });
});
