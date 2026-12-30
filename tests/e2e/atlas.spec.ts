import { expect, test } from "@playwright/test";

test.describe("home page", () => {
  test("leads with the question and the Solano vs San Francisco hook", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Bay Area ER Atlas/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("How does emergency care use differ across Bay Area counties?");
    await expect(page.getByTestId("hook-solano")).toHaveText("424.6");
    await expect(page.getByTestId("hook-sf")).toHaveText("255.8");
  });

  test("explains the Solano and San Francisco comparison in the homepage intro", async ({ page }) => {
    await page.goto("/");
    const intro = page.locator(".hero .lede");
    await expect(intro).toHaveText(
      "In 2025, Solano County residents made 424.6 ER visits for every 1,000 people. San Francisco residents made 255.8, so Solano residents went to the ER 1.7 times as often. These counts only include visits where the patient went home without being admitted. This atlas shows how ER use differs across Bay Area counties. Public data can show the gaps, but it can't explain them by itself.",
    );
    await expect(intro.locator('strong.tabular')).toHaveText(["424.6", "255.8"]);
  });

  test("states the same-hospital admission gap and the lack of wait-time data", async ({ page }) => {
    await page.goto("/");
    const limits = page.locator("#limits");
    await expect(limits).toContainText("Same-hospital admissions are not in the county ER counts");
    await expect(limits).toContainText("There is no public ER wait-time data");
    await expect(limits).toContainText("2025 is preliminary");
  });

  test("labels the rate with its unit and denominator, and marks 2025 preliminary", async ({ page }) => {
    await page.goto("/");
    const legend = page.locator(".legend");
    await expect(legend).toHaveAttribute("data-scale-group", "per1000");
    await expect(legend).toContainText("per 1,000 residents");
    await expect(legend).toContainText("Denominator: County residents");
    await expect(page.locator(".map-head .badge")).toHaveText("Preliminary");
  });

  test("the legend does not claim years are comparable, and the map shows the trend break", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("legend-note")).toContainText("both sides of a trend break");
    await expect(page.getByTestId("legend-note")).not.toContainText("so years can be compared");
    const note = page.getByTestId("map-break-note");
    await expect(note).toContainText("Trend break 2019/20");
    await expect(note).toHaveAttribute("data-near-break", "false");

    await page.getByLabel("Year").selectOption("2020");
    await expect(note).toHaveAttribute("data-near-break", "true");
    await expect(note).toContainText("right after the break");

    await page.getByLabel("Measure").selectOption("pqi_90");
    await expect(note).toContainText("Trend break 2015/16");

    await page.getByLabel("Measure").selectOption("ama_rate");
    await expect(note).toHaveCount(0);
  });

  test("the Bay Area high is scoped to the current population vintage", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".hook")).toContainText("Highest of 2020 to 2025 (same population estimates)");
    await expect(page.locator(".hook")).not.toContainText("Highest of 2010");
  });
});

test.describe("map drill-down", () => {
  test("clicking a county opens its detail view and updates the URL", async ({ page }) => {
    await page.goto("/");
    await page.locator('path.county[data-county="solano"]').click();
    await expect(page).toHaveURL(/county=solano/);
    const detail = page.getByTestId("county-detail");
    await expect(detail.getByRole("heading", { name: "Solano County" })).toBeFocused();
    await expect(page.getByTestId("detail-value")).toHaveText("424.6");
    await expect(detail).toContainText("Highest of 9 counties");
    await expect(detail.locator(".break-marker")).toHaveCount(1);
    await expect(detail.locator(".prelim-label")).toContainText("2025 preliminary");

    await detail.getByRole("button", { name: "Back to all counties" }).click();
    await expect(page).not.toHaveURL(/county=/);
    await expect(page.locator('path.county[data-county="solano"]')).toBeFocused();
  });

  test("counties are keyboard accessible", async ({ page }) => {
    await page.goto("/");
    const sf = page.locator('path.county[data-county="san-francisco"]');
    await sf.focus();
    await expect(sf).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/county=san-francisco/);
    await expect(page.getByRole("heading", { name: "San Francisco County" })).toBeFocused();
  });

  test("the table is an equivalent way to pick a county", async ({ page }) => {
    await page.goto("/");
    const table = page.getByTestId("county-table");
    await expect(table.getByTestId("value-solano")).toHaveText("424.6");
    await table.getByRole("button", { name: "Napa" }).click();
    await expect(page).toHaveURL(/county=napa/);
    await expect(page.getByRole("heading", { name: "Napa County" })).toBeVisible();
  });

  test("back and forward restore the selection", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("county-table").getByRole("button", { name: "Marin" }).click();
    await expect(page).toHaveURL(/county=marin/);
    await page.goBack();
    await expect(page).not.toHaveURL(/county=/);
    await expect(page.getByRole("heading", { name: "Select a county" })).toBeVisible();
    await page.goForward();
    await expect(page.getByRole("heading", { name: "Marin County" })).toBeVisible();
  });
});

test.describe("filters", () => {
  test("measure and year live in the URL; years snap to what a measure has", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("Measure").selectOption("pqi_90");
    await expect(page).toHaveURL(/measure=pqi_90/);
    await expect(page.getByLabel("Year")).toHaveValue("2024");
    await expect(page.locator(".legend")).toHaveAttribute("data-scale-group", "per100k");
    await expect(page.locator(".legend")).toContainText("per 100,000 adults");
    await expect(page.getByTestId("county-table").getByTestId("value-contra-costa")).toHaveText("1,032.4");

    await page.getByLabel("Year").selectOption("2019");
    await expect(page).toHaveURL(/year=2019/);
  });

  test("a deep link restores measure, year and county", async ({ page }) => {
    await page.goto("/?measure=medi_cal_share&year=2016&county=san-francisco");
    await expect(page.getByLabel("Measure")).toHaveValue("medi_cal_share");
    await expect(page.getByLabel("Year")).toHaveValue("2016");
    await expect(page.getByRole("heading", { name: "San Francisco County" })).toBeVisible();
  });

  test("per-1,000 and per-100,000 measures never share a chart", async ({ page }) => {
    await page.goto("/?measure=pqi_90&county=contra-costa");
    const charts = page.locator("figure.trend");
    await expect(charts).toHaveCount(1);
    await expect(charts).toHaveAttribute("data-scale-group", "per100k");
    await expect(charts.locator(".break-marker")).toHaveAttribute("data-break-after", "2015");
  });
});

test.describe("suppressed cells", () => {
  test("render as suppressed, never as 0", async ({ page }) => {
    await page.goto("/?measure=pqi_15&year=2024&county=marin");
    await expect(page.getByTestId("detail-value")).toHaveText("Suppressed");
    await expect(page.getByTestId("county-detail")).toContainText("It is not zero.");
    const cell = page.getByTestId("county-table").getByTestId("value-marin");
    await expect(cell).toHaveText("Suppressed");
    await expect(cell).not.toHaveText("0");
    await expect(page.locator('path.county[data-county="marin"]')).toHaveAttribute("fill", "url(#hatch)");
  });
});

test.describe("mobile basics", () => {
  test("controls and table buttons are at least 44px tall, inputs at least 16px", async ({ page }) => {
    await page.goto("/");
    for (const id of ["#measure", "#year", "#county"]) {
      const box = await page.locator(id).boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(44);
      const size = await page.locator(id).evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
      expect(size).toBeGreaterThanOrEqual(16);
    }
    const btn = await page.getByTestId("county-table").getByRole("button", { name: "Solano" }).boundingBox();
    expect(btn!.height).toBeGreaterThanOrEqual(44);
  });

  test("has a skip link and no horizontal overflow", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Skip to content" })).toHaveAttribute("href", "#main");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
