import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("M7-6 completeness labels and withholding", () => {
  test("shows completeness labels on map, table, detail, comparisons, and trend chart, and withholds rates below 95%", async ({
    page,
  }) => {
    await page.goto("/?measure=ama_rate&year=2024&county=solano");

    // Map completeness line shows Bay Area partial (<95% withheld)
    const mapComp = page.getByTestId("map-completeness");
    await expect(mapComp).toContainText("Bay Area: Partial");
    await expect(mapComp).toContainText("Below 95% threshold; rate withheld.");

    // Map county is hatched (no color fill) and accessible label notes withheld rate
    const solanoMap = page.locator('path.county[data-county="solano"]');
    await expect(solanoMap).toHaveAttribute("fill", "url(#hatch)");
    await expect(solanoMap).toHaveAttribute("aria-label", /Partial coverage, rate withheld/);

    // County table shows Partial (<95%), unranked, and withheld Bay Area difference
    const table = page.getByTestId("county-table");
    await expect(table.getByTestId("value-solano")).toHaveText("Partial (<95%)");
    await expect(table.getByTestId("coverage-solano")).toContainText("Partial");
    await expect(table.getByTestId("rank-solano")).toHaveText("–");
    await expect(table.getByTestId("diff-solano")).toHaveText("–");
    await expect(page.getByTestId("table-footer")).toContainText("Rate withheld");
    await expect(page.getByTestId("table-footer")).not.toContainText("may be slightly off");

    // County detail withholds precise rate and rank, but shows reported counts and completeness
    await expect(page.getByTestId("detail-value")).toHaveText("Rate withheld");
    await expect(page.getByTestId("detail-completeness")).toContainText("Partial");
    await expect(page.getByTestId("detail-completeness")).toContainText("Numerator 1/1, denominator 14/17 cells");
    await expect(page.getByTestId("detail-reported-counts")).toContainText("Reported counts:");
    await expect(page.getByTestId("detail-rank")).toHaveText("Unranked (below 95% coverage)");

    // Regional comparisons withhold rates below 95% and show reported counts
    await expect(page.getByTestId("compare-value-bay-area")).toHaveText("Rate withheld");
    await expect(page.getByTestId("compare-completeness-bay-area")).toContainText("Partial");
    await expect(page.getByTestId("compare-completeness-bay-area")).toContainText("Reported:");
    await expect(page.getByTestId("compare-value-california")).toHaveText("Rate withheld");

    // Trend chart marks withheld partial years and shows Partial (<95%) in its table
    await expect(page.getByTestId("key-partial-withheld")).toBeVisible();
    await page.locator(".data-table summary").click();
    await expect(page.locator(".data-table")).toContainText("Partial (<95%)");
  });

  test("shows eligible partial figures (>=95% coverage) with a Partial label and Complete figures with Complete", async ({
    page,
  }) => {
    await page.goto("/?measure=ama_rate&year=2025&county=alameda");

    const mapComp = page.getByTestId("map-completeness");
    await expect(mapComp).toContainText("Bay Area: Partial");
    await expect(mapComp).not.toContainText("rate withheld");

    await expect(page.getByTestId("detail-completeness")).toContainText("Partial");
    await expect(page.getByTestId("compare-value-bay-area")).not.toHaveText("Rate withheld");
    await expect(page.getByTestId("compare-completeness-bay-area")).toContainText("Partial");

    await page.goto("/?measure=medi_cal_share&year=2024&county=alameda");
    await expect(page.getByTestId("detail-completeness")).toContainText("Complete");
  });

  test("passes desktop and mobile (360px) axe WCAG A/AA checks on completeness views without horizontal overflow", async ({
    page,
  }) => {
    for (const viewport of [
      { width: 1280, height: 800 },
      { width: 360, height: 780 },
    ]) {
      await page.setViewportSize(viewport);
      for (const url of [
        "/?measure=ama_rate&year=2024&county=solano",
        "/?measure=medi_cal_share&year=2024&county=alameda",
      ]) {
        await page.goto(url);
        await expect(page.getByTestId("county-detail")).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${url} at ${viewport.width}px`).toBeLessThanOrEqual(0);
        const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        const violations = results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
        expect(violations, `${url} at ${viewport.width}px`).toEqual([]);
      }
    }
  });
});
