import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function expectAxeClean(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations.map((v) => v.id + ": " + v.nodes.map((n) => n.target.join(" ")).join(", "))).toEqual([]);
}

test.describe("M2-19: What the research says", () => {
  test("sits after the limits panel and summarizes the four findings with citations", async ({ page }) => {
    await page.goto("/");
    const section = page.getByRole("region", { name: "What the research says" });
    await expect(section).toBeVisible();
    await expect(section.getByRole("heading", { level: 2, name: "What the research says" })).toBeVisible();

    const afterLimits = await page.evaluate(() => {
      const limits = document.querySelector("#limits")!;
      const research = document.querySelector("#research")!;
      const notes = document.querySelector(".notes-section")!;
      const follows = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      return follows(limits, research) && follows(research, notes);
    });
    expect(afterLimits).toBe(true);

    await expect(page.getByTestId("research-pqi")).toContainText("contested proxy, so this atlas calls them a signal");
    await expect(page.getByTestId("research-primary-care")).toContainText("mixed");
    await expect(page.getByTestId("research-primary-care")).toContainText("context, not an explanation");
    await expect(page.getByTestId("research-avoidable")).toContainText("potentially avoidable");
    await expect(page.getByTestId("research-counties")).toContainText("County comparisons need caveats");

    const hrefs = await section.getByRole("link").evaluateAll((els) => els.map((e) => e.getAttribute("href")));
    expect(hrefs).toEqual([
      "https://doi.org/10.1080/19371918.2013.776316",
      "https://doi.org/10.21203/rs.3.rs-131593/v1",
      "https://doi.org/10.1111/acem.13494",
      "https://doi.org/10.1370/afm.2502",
      "https://pubmed.ncbi.nlm.nih.gov/23379744/",
      "https://doi.org/10.1016/j.annemergmed.2016.03.019",
      "https://doi.org/10.1016/j.ajem.2018.08.060",
    ]);
  });

  test("labels Feinglass and Reyes as a preprint and says it is not clinician-reviewed", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("research-pqi")).toContainText("a preprint that has not been peer reviewed");
    const note = page.getByTestId("research-note");
    await expect(note).toContainText("literature summary based on published abstracts and papers");
    await expect(note).toContainText("not been reviewed by a clinician or epidemiologist");
    await expect(note).toContainText("not medical advice");
  });

  test("copy follows the framing rules", async ({ page }) => {
    await page.goto("/");
    const text = (await page.locator("#research").innerText()).toLowerCase();
    for (const m of text.matchAll(/avoidable/g)) {
      expect(text.slice(Math.max(0, m.index - 12), m.index)).toContain("potentially");
    }
    expect(text).not.toMatch(/\bcaused by\b|\bmeasures access\b|\bunnecessary\b|pines et al\. 2013 note/);
    expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  test("citation links have 44px-tall hit areas", async ({ page }) => {
    await page.goto("/");
    for (const link of await page.locator("#research a").all()) {
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
  });

  test("axe is clean with the research section", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#research")).toBeVisible();
    await expectAxeClean(page);
  });
});

test.describe("M2-19 at 360px", () => {
  test.use({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true });

  test("no horizontal overflow and axe is clean", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#research")).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await expectAxeClean(page);
  });
});
