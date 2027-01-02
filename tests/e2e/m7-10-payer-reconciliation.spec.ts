import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("M7-10 payer relabeling and reconciliation display", () => {
  test("relabels Medi-Cal share and shows both totals, difference, and unresolved status", async ({ page }) => {
    await page.goto("/?measure=medi_cal_share&year=2025&county=solano");

    await expect(page.locator(".map-head .measure-title")).toHaveText("Medi-Cal share of visits with a reported payer");
    await expect(page.locator(".map-head .badge")).toHaveText("Preliminary");
    await expect(page.locator(".legend")).toContainText("% of reported payer encounters");
    await expect(page.locator(".legend")).toContainText("Denominator: Sum of reported payer encounters");

    await expect(page.getByTestId("table-footer")).toContainText("2,376,934");
    await expect(page.getByTestId("table-footer")).toContainText("2,376,690");
    await expect(page.getByTestId("table-footer")).toContainText("unresolved");

    await expect(page.getByTestId("detail-reconciliation")).toContainText("Unresolved discrepancy");
    await expect(page.getByTestId("detail-reconciliation")).toContainText("191,824");
    await expect(page.getByTestId("detail-reconciliation")).toContainText("191,769");
    await expect(page.getByTestId("detail-reconciliation")).toContainText("+55");

    await expect(page.getByTestId("compare-reconciliation-bay-area")).toContainText("2,376,934");
    await expect(page.getByTestId("compare-reconciliation-bay-area")).toContainText("2,376,690");
    await expect(page.getByTestId("compare-reconciliation-bay-area")).toContainText("+244");
    await expect(page.getByTestId("compare-reconciliation-bay-area")).toContainText("Unresolved");

    // Matched year (2023) hides discrepancy note
    await page.goto("/?measure=medi_cal_share&year=2023&county=solano");
    await expect(page.getByTestId("detail-reconciliation")).toHaveCount(0);
    await expect(page.getByTestId("compare-reconciliation-bay-area")).toHaveCount(0);
  });

  test("passes desktop and 360px mobile axe WCAG A/AA checks on payer reconciliation views", async ({ page }) => {
    for (const viewport of [
      { width: 1280, height: 800 },
      { width: 360, height: 780 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto("/?measure=medi_cal_share&year=2025&county=solano");
      await expect(page.getByTestId("detail-reconciliation")).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `at ${viewport.width}px`).toBeLessThanOrEqual(0);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      const violations = results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
      expect(violations, `at ${viewport.width}px`).toEqual([]);
    }
  });
});
