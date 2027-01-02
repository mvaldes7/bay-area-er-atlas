import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/** Rendered font size in CSS px for SVG text: user-unit font size times the SVG's screen scale. */
async function effectiveSizes(page: Page, selector: string): Promise<number[]> {
  return page.locator(selector).evaluateAll((els) =>
    els
      .filter((el) => (el as SVGGraphicsElement).getBoundingClientRect().width > 0)
      .map((el) => {
        const g = el as SVGGraphicsElement;
        const scale = g.getScreenCTM()?.a ?? 1;
        return parseFloat(getComputedStyle(g).fontSize) * scale;
      }),
  );
}

const STATES = [
  "/",
  "/?county=solano",
  "/?measure=pqi_15&year=2020&county=marin",
  "/?measure=ama_rate&year=2024&county=solano",
  "/?measure=medi_cal_share",
];

async function expectAxeClean(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const summary = results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
  expect(summary).toEqual([]);
}

test("design refinement removes decorative page and side accents", async ({ page }) => {
  await page.goto("/");
  const bodyBackground = await page.locator("body").evaluate((el) => getComputedStyle(el).backgroundImage);
  expect(bodyBackground).toBe("none");

  const limits = page.locator(".limits");
  await expect(limits).toHaveCSS("border-left-width", "1px");
  await expect(limits).toHaveCSS("border-top-width", "3px");

  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#ffffff");
  await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute("content", "light");
});

test("Steep hero preview renders top nav, peach lead finding, pill CTAs, and updated Medi-Cal label", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Primary" });
  await expect(nav.getByRole("link", { name: "Explorer" })).toHaveAttribute("href", "#explorer");
  await expect(nav.getByRole("link", { name: "Limits" })).toHaveAttribute("href", "#limits");
  await expect(nav.getByRole("link", { name: "Sources" })).toHaveAttribute("href", "#sources");

  await expect(page.getByTestId("hero-lead-finding")).toBeVisible();
  await expect(page.locator(".hero-actions a[href='#explorer']")).toHaveText("Explore the data");
  await expect(page.locator(".hero-actions a[href='#limits']")).toHaveText("What this data cannot tell you");
  await expect(page.getByTestId("how-to-residents")).toContainText("Medi-Cal share of visits with a reported payer");

  const caveat = page.locator('[data-testid="hero-lead-finding"] + [data-testid="hero-caveat"]');
  await expect(caveat).toBeVisible();
  await expect(caveat).toHaveText(
    "2025 data and population estimates are preliminary. These counts leave out ER visits that ended in an admission to the same hospital.",
  );
  const limitsLink = page.locator(".hero").getByRole("link", { name: "What this data cannot tell you", exact: true });
  await expect(limitsLink).toHaveCount(1);
  await expect(limitsLink).toHaveAttribute("href", "#limits");
  const box = await limitsLink.boundingBox();
  expect(box?.height).toBeGreaterThanOrEqual(44);
  expect(box?.width).toBeGreaterThanOrEqual(44);
});


test.describe("at 360px wide", () => {
  test.use({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true });

  test("A-11: map labels too small to read are hidden, with a tap/table hint instead", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".map-labels")).toBeHidden();
    const hint = page.getByTestId("map-hint");
    await expect(hint).toBeVisible();
    await expect(hint.getByRole("link", { name: "table of all counties" })).toHaveAttribute("href", "#table-title");
    // Any label that is visible must render at 12px or more.
    for (const size of await effectiveSizes(page, ".map-labels text")) expect(size).toBeGreaterThanOrEqual(12);
  });

  test("A-12: trend chart ticks and break/preliminary labels render at 12px or more", async ({ page }) => {
    await page.goto("/?county=solano");
    await expect(page.locator(".trend svg")).toBeVisible();
    await expect.poll(async () => Math.min(...(await effectiveSizes(page, ".trend .tick")))).toBeGreaterThanOrEqual(11.9);
    for (const sel of [".trend .break-label", ".trend .prelim-label", ".trend .axis-unit"]) {
      await expect(page.locator(sel).first()).toBeVisible();
      for (const size of await effectiveSizes(page, sel)) expect(size, sel).toBeGreaterThanOrEqual(11.9);
    }
    // Ticks do not overlap each other.
    const boxes = await page.locator(".trend .tick-x").evaluateAll((els) => els.map((e) => e.getBoundingClientRect()));
    for (let i = 1; i < boxes.length; i++) expect(boxes[i].left).toBeGreaterThan(boxes[i - 1].right);
  });

  test("A-14: axe finds no WCAG A/AA violations across states", async ({ page }) => {
    for (const url of STATES) {
      await page.goto(url);
      await expect(page.locator(".legend")).toBeVisible();
      await expectAxeClean(page);
    }
  });

  test("no horizontal overflow with a county open", async ({ page }) => {
    await page.goto("/?measure=ama_rate&year=2024&county=solano");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test.describe("QA defects from PR 1", () => {
  test("A-11: on wide screens the map labels render at 12px or more", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "labels are hidden on narrow screens");
    await page.goto("/");
    await expect(page.locator(".map-labels")).toBeVisible();
    const sizes = await effectiveSizes(page, ".map-labels text");
    expect(sizes.length).toBeGreaterThan(0);
    for (const s of sizes) expect(s).toBeGreaterThanOrEqual(12);
  });

  test("A-13: the trend-break legend note only shows for measures with a break", async ({ page }) => {
    await page.goto("/");
    const note = page.getByTestId("legend-note");
    await expect(note).toContainText("both sides of a trend break");
    for (const id of ["medi_cal_share", "ama_rate"]) {
      await page.getByLabel("Measure").selectOption(id);
      await expect(note).not.toContainText("trend break");
    }
    await page.getByLabel("Measure").selectOption("pqi_90");
    await expect(note).toContainText("both sides of a trend break");
  });

  test("A-14: the legend is a labelled group, and axe is clean", async ({ page }) => {
    await page.goto("/");
    const legend = page.getByRole("group", { name: "Map legend" });
    await expect(legend).toBeVisible();
    await expect(legend).toContainText("per 1,000 residents");
    for (const url of STATES) {
      await page.goto(url);
      await expect(page.locator(".legend")).toBeVisible();
      await expectAxeClean(page);
    }
  });

  test("A-15: ER stays upper case in the table title and announcements", async ({ page }) => {
    await page.goto("/?measure=ama_rate");
    await page.getByLabel("Measure").selectOption("ed_rate");
    await expect(page.locator("#table-title")).toContainText("All counties: ER visits, 2025");
    await expect(page.locator("[aria-live=polite]").first()).toHaveText("Showing ER visits for 2025.");
    await page.getByLabel("Measure").selectOption("medi_cal_share");
    await expect(page.locator("#table-title")).toContainText("Medi-Cal share");
  });

  test("A-16: invalid params fall back to the 2025 default view and the URL is cleaned", async ({ page }) => {
    await page.goto("/?year=1900&measure=bogus&county=zzz");
    await expect(page.getByLabel("Measure")).toHaveValue("ed_rate");
    await expect(page.getByLabel("Year")).toHaveValue("2025");
    await expect(page.getByTestId("county-detail")).toHaveCount(0);
    await expect.poll(() => new URL(page.url()).search).toBe("");
    // replaceState, not a new history entry
    expect(await page.evaluate(() => history.length)).toBeLessThanOrEqual(2);
  });

  test("A-17: legend ranges do not share edge values", async ({ page }) => {
    for (const id of ["ed_rate", "ama_rate", "medi_cal_share", "pqi_90", "pqi_15"]) {
      await page.goto(id === "ed_rate" ? "/" : `/?measure=${id}`);
      const ranges = await page.locator(".legend li .tabular").allTextContents();
      const parsed = ranges.map((r) => r.split(" to ").map((s) => Number(s.replace(/[^0-9.]/g, ""))));
      expect(parsed.length).toBeGreaterThan(1);
      for (let i = 1; i < parsed.length; i++) expect(parsed[i][0], `${id}: ${ranges.join(" | ")}`).toBeGreaterThan(parsed[i - 1][1]);
    }
  });

  test("A-18: the chart shows the S key only when it has suppressed cells", async ({ page }) => {
    await page.goto("/?county=solano");
    await expect(page.locator(".trend")).toBeVisible();
    await expect(page.getByTestId("key-suppressed")).toHaveCount(0);
    await page.goto("/?measure=pqi_15&year=2020&county=marin");
    await expect(page.getByTestId("key-suppressed")).toBeVisible();
  });

  test("A-21: the Bay Area comparison notes suppressed cells left out of its denominator", async ({ page }) => {
    await page.goto("/?measure=ama_rate&year=2024&county=solano");
    const note = page.getByTestId("compare-note-bay-area");
    await expect(note).toBeVisible();
    await expect(note).toContainText("excludes 12 suppressed cells from its denominator (134 of 153 denominator cells reported)");
    await expect(page.locator(".table-card")).toContainText("The Bay Area total excludes 12 suppressed cells from its denominator");
    await page.goto("/?county=solano");
    await expect(page.getByTestId("compare-note-bay-area")).toHaveCount(0);
  });
});
