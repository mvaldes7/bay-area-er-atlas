import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function expectAxeClean(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations.map((v) => v.id + ": " + v.nodes.map((n) => n.target.join(" ")).join(", "))).toEqual([]);
}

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

test.describe("M2-15: How to use this panel", () => {
  test("shows both paths between the intro and the county comparison", async ({ page }) => {
    await page.goto("/");
    const panel = page.getByRole("region", { name: "How to use this" });
    await expect(panel).toBeVisible();
    await expect(panel.getByRole("heading", { level: 2, name: "How to use this" })).toBeVisible();
    await expect(panel.getByRole("heading", { level: 3 })).toHaveText(["For residents", "For people who work in a county"]);

    const residents = page.getByTestId("how-to-residents");
    await expect(residents).toContainText("Choose your county");
    await expect(residents).toContainText("In an emergency, call 911");
    const workers = page.getByTestId("how-to-county-workers");
    await expect(workers).toContainText("Medi-Cal share is context");
    await expect(workers).toContainText("not a measure of access to care");
    await expect(workers).toContainText("not as conclusions about causes");

    // Order on the page: intro "why" section, then the panel, then the explorer.
    const order = await page.evaluate(() => {
      const why = document.querySelector(".why")!;
      const panel = document.querySelector("#how-to-use")!;
      const explorer = document.querySelector("#explorer")!;
      const follows = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      return follows(why, panel) && follows(panel, explorer);
    });
    expect(order).toBe(true);
  });

  test("panel links jump to the county comparison and the limits panel", async ({ page }) => {
    await page.goto("/");
    const panel = page.locator("#how-to-use");
    await expect(panel.getByRole("link", { name: "Compare the nine counties" })).toHaveAttribute("href", "#explorer");
    await expect(panel.getByRole("link", { name: "what this data cannot tell you" })).toHaveAttribute("href", "#limits");
    await expect(page.locator("#explorer")).toHaveCount(1);
    await panel.getByRole("link", { name: "Compare the nine counties" }).focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#explorer$/);
  });

  test("panel links have 44px-tall hit areas", async ({ page }) => {
    await page.goto("/");
    for (const link of await page.locator("#how-to-use a").all()) {
      const box = await link.boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }
  });

  test("panel copy follows the framing rules", async ({ page }) => {
    await page.goto("/");
    const text = (await page.locator("#how-to-use").innerText()).toLowerCase();
    // "avoidable" may only appear as "potentially avoidable" (M2-20).
    for (const m of text.matchAll(/avoidable/g)) {
      expect(text.slice(Math.max(0, m.index - 12), m.index)).toContain("potentially");
    }
    expect(text).not.toMatch(/\bcaused by\b|\bbecause of\b|\bmeasures access\b|\bunnecessary\b/);
    expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  test("panel text meets 4.5:1 contrast", async ({ page }) => {
    await page.goto("/");
    for (const sel of ["#how-to-use .how-to-head p", "#how-to-use h3", "#how-to-use li", "#how-to-use a", "#how-to-use .fine"]) {
      expect(await contrast(page, sel), sel).toBeGreaterThanOrEqual(4.5);
    }
  });
});

test.describe("A-26 and A-38: limits panel notes", () => {
  test("A-26: limits panel says ER rates are crude, not age-adjusted", async ({ page }) => {
    await page.goto("/");
    const limits = page.locator("#limits");
    await expect(limits).toContainText("ER rates are crude, not age-adjusted.");
    await expect(limits).toContainText(
      "the county ER files have no age field, so a county with an older population can differ for that reason alone",
    );
  });

  test("A-38: the ICD-10 note says later rates are adjusted for age, sex and poverty", async ({ page }) => {
    await page.goto("/?measure=pqi_90&county=solano");
    const phrase = "2020, 2021 or 2022, depending on the release, adjusted for age, sex and poverty";
    await expect(page.locator("#limits")).toContainText(phrase);
    await expect(page.getByTestId("map-break-detail")).toContainText(phrase);
    await expect(page.getByTestId("trend-break-detail")).toContainText(phrase);
    await expect(page.locator(".notes-section")).toContainText(phrase);
    // The REV-067 wording stays: reference by release, and the HCAI caution.
    await expect(page.locator("#limits")).toContainText("HCAI cautions against comparing rates across software versions");
    await expect(page.locator("#limits")).toContainText("through 2015 the reference is 2010 (age and sex)");
  });
});

test.describe("layout and accessibility at 360px", () => {
  test.use({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true });

  test("panel stacks, nothing overflows, and axe is clean", async ({ page }) => {
    await page.goto("/");
    const paths = page.locator(".how-to-path");
    const a = await paths.nth(0).boundingBox();
    const b = await paths.nth(1).boundingBox();
    expect(b!.y).toBeGreaterThanOrEqual(a!.y + a!.height - 1);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    for (const link of await page.locator("#how-to-use a").all()) {
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    await expectAxeClean(page);
  });
});

test("axe is clean with a county open", async ({ page }) => {
  await page.goto("/?measure=pqi_90&county=solano");
  await expect(page.locator("#how-to-use")).toBeVisible();
  await expectAxeClean(page);
});
