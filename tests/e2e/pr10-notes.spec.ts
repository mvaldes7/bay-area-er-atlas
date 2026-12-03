import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const url = "/?measure=pqi_15&year=2015&county=marin";

/** WCAG 2 contrast ratio of an element's text color on its nearest opaque background. */
async function contrast(page: Page, selector: string): Promise<number> {
  return page.locator(selector).first().evaluate((el) => {
    const parse = (c: string) => (c.match(/[\d.]+/g) ?? []).slice(0, 4).map(Number);
    const lum = ([r, g, b]: number[]) => {
      const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    let bg = [255, 255, 255];
    for (let n: Element | null = el; n; n = n.parentElement) {
      const c = parse(getComputedStyle(n).backgroundColor);
      if (c.length === 3 || (c.length === 4 && c[3] === 1)) {
        bg = c.slice(0, 3);
        break;
      }
    }
    const fg = parse(getComputedStyle(el).color).slice(0, 3);
    const [a, b] = [lum(fg), lum(bg)];
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });
}

test.describe("A-29: 2015 PQI covers Q1-Q3 only", () => {
  test("shows a badge and a visible one-line note wherever 2015 values appear", async ({ page }) => {
    await page.goto(url);
    await expect(page.getByTestId("map-partial-note")).toContainText("January to September (Q1–Q3) only");
    await expect(page.getByTestId("table-partial-note")).toContainText("Q1–Q3");
    await expect(page.getByTestId("detail-partial-note")).toContainText("Q1–Q3");
    await expect(page.getByTestId("trend-partial-note")).toContainText("Q1–Q3");
    await expect(page.locator(".badge", { hasText: "Q1–Q3 only" })).toHaveCount(2);
    await expect(page.getByLabel("Year").locator("option", { hasText: "2015 (Q1–Q3 only)" })).toHaveCount(1);
    await expect(page.getByTestId("county-table")).toBeVisible();
  });

  test("no note on other years or other measures", async ({ page }) => {
    await page.goto("/?measure=pqi_15&year=2016");
    await expect(page.getByTestId("map-partial-note")).toHaveCount(0);
    await page.goto("/?measure=ed_rate&year=2020");
    await expect(page.getByTestId("map-partial-note")).toHaveCount(0);
  });

  test("the trend table labels the 2015 row", async ({ page }) => {
    await page.goto("/?measure=pqi_90&county=alameda");
    await page.getByText("Show the numbers").click();
    await expect(page.locator(".data-table tbody th", { hasText: "2015" })).toContainText("Q1–Q3 only");
  });
});

test.describe("A-30: blank Marin and Napa counts are suppressed, not zero or a rate", () => {
  test("Marin 2007 shows Suppressed with the inferred-code explanation", async ({ page }) => {
    await page.goto("/?measure=pqi_15&year=2007&county=marin");
    await expect(page.getByTestId("detail-value")).toHaveText("Suppressed");
    await expect(page.getByTestId("value-marin")).toHaveText("Suppressed");
    await expect(page.getByTestId("detail-inferred-note")).toContainText("It is not zero");
  });

  test("Napa 2010 has a published count and stays visible", async ({ page }) => {
    await page.goto("/?measure=pqi_15&year=2010&county=napa");
    await expect(page.getByTestId("detail-value")).toHaveText("35.0");
  });
});

test.describe("A-31: risk-adjustment note sits next to the trend-break note", () => {
  test("map and chart show the reference-population change", async ({ page }) => {
    await page.goto(url);
    await expect(page.getByTestId("map-break-detail")).toContainText("2010 reference population");
    await expect(page.getByTestId("trend-break-detail")).toContainText("2020, 2021 or 2022");
    await page.goto("/?measure=ed_rate&county=solano");
    await expect(page.getByTestId("trend-break-detail")).toHaveCount(0);
  });

  test("the limits section mentions it", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#limits")).toContainText("through 2015 the reference is 2010");
    await expect(page.locator("#limits")).toContainText("2020, 2021 or 2022, depending on the release");
    await expect(page.locator("#limits")).toContainText("Q1–Q3");
  });
});

test.describe("site footer and data attribution", () => {
  test("credits HCAI, cites dataset pages with dates, and labels the data as modified", async ({ page }) => {
    await page.goto("/");
    const footer = page.locator("footer.footer");
    await expect(footer).toContainText("Department of Health Care Access and Information (HCAI)");
    await expect(footer.getByRole("link", { name: /Characteristics by Patient County of Residence/ })).toHaveAttribute(
      "href",
      /data\.chhs\.ca\.gov\/dataset\/hospital-emergency-department-characteristics/,
    );
    await expect(footer).toContainText("Portal last updated September 17, 2026");
    await expect(footer).toContainText("Portal last updated January 9, 2026");
    await expect(footer).toContainText("Accessed November 27, 2026");
    await expect(footer).toContainText("Version 5.0 (2005-2015Q3, ICD-9-CM)");
    await expect(footer).toContainText("2023 data use AHRQ software v2024 and 2024 data use v2025");
    await expect(footer).toContainText(
      "State of California, Department of Finance, E-2. California County Population Estimates and Components of Change by Year, July 1, 2020-2025. Sacramento, California, December 2025.",
    );
    const terms = page.getByTestId("data-terms");
    await expect(terms).toContainText("modified from the originals and are not official government data");
    await expect(terms).toContainText("should not be attributed to HCAI");
    await expect(terms).toContainText("provided as is, with no warranty");
    await expect(terms.getByRole("link", { name: "CalHHS Open Data Portal Terms of Use" })).toHaveAttribute(
      "href",
      "https://data.chhs.ca.gov/pages/terms",
    );
  });

  test("footer text meets 4.5:1 contrast", async ({ page }) => {
    await page.goto("/");
    for (const sel of ["footer.footer li", "footer.footer .terms", "footer.footer .fine", "footer.footer a"]) {
      expect(await contrast(page, sel), sel).toBeGreaterThanOrEqual(4.5);
    }
  });

  test("axe is clean on the new notes and footer, and nothing overflows at 360px", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    for (const u of [url, "/?measure=pqi_15&year=2007&county=marin"]) {
      await page.goto(u);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual([]);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    }
  });
});
