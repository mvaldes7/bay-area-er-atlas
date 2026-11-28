// Capture desktop and mobile screenshots of the static export. Usage:
//   pnpm build && node scripts/screenshots.mjs <outDir>
import { chromium, devices } from "@playwright/test";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";

const outDir = process.argv[2] ?? "screenshots";
mkdirSync(outDir, { recursive: true });
const port = 4199;
const server = spawn("node", ["scripts/serve-out.mjs", String(port)], { stdio: "ignore" });
await new Promise((r) => setTimeout(r, 800));
const base = `http://127.0.0.1:${port}`;

const phone360 = { viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

const shots = [
  { name: "desktop-home", ctx: { viewport: { width: 1366, height: 900 } }, url: "/", full: true },
  { name: "desktop-solano-detail", ctx: { viewport: { width: 1366, height: 900 } }, url: "/?county=solano", scrollTo: "#explorer-title" },
  { name: "desktop-pqi-suppressed-marin", ctx: { viewport: { width: 1366, height: 900 } }, url: "/?measure=pqi_15&county=marin", scrollTo: "#explorer-title" },
  { name: "mobile-home", ctx: { ...devices["iPhone 15"] }, url: "/", full: false },
  { name: "mobile-map", ctx: { ...devices["iPhone 15"] }, url: "/?measure=medi_cal_share", scrollTo: ".map-card" },
  { name: "mobile-sf-detail", ctx: { ...devices["iPhone 15"] }, url: "/?county=san-francisco", scrollTo: "#detail-title" },
  { name: "mobile-table", ctx: { ...devices["iPhone 15"] }, url: "/?measure=ama_rate", scrollTo: "#table-title" },
  { name: "desktop-ama-bay-area-note", ctx: { viewport: { width: 1366, height: 900 } }, url: "/?measure=ama_rate&year=2024&county=solano", scrollTo: "#explorer-title" },
  { name: "w360-map", ctx: { ...phone360 }, url: "/", scrollTo: ".map-card" },
  { name: "w360-legend", ctx: { ...phone360 }, url: "/?measure=ama_rate", scrollTo: ".legend" },
  { name: "w360-solano-chart", ctx: { ...phone360 }, url: "/?county=solano", scrollTo: ".trend" },
  { name: "w360-marin-pqi15-chart", ctx: { ...phone360 }, url: "/?measure=pqi_15&year=2020&county=marin", scrollTo: ".trend" },
  { name: "w360-bay-area-note", ctx: { ...phone360 }, url: "/?measure=ama_rate&year=2024&county=solano", scrollTo: ".compare" },
];

const browser = await chromium.launch();
try {
  for (const s of shots) {
    const ctx = await browser.newContext(s.ctx);
    const page = await ctx.newPage();
    await page.goto(base + s.url, { waitUntil: "networkidle" });
    if (s.scrollTo) await page.locator(s.scrollTo).evaluate((el) => el.scrollIntoView({ block: "start" }));
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${outDir}/${s.name}.png`, fullPage: !!s.full });
    await ctx.close();
    console.log(`${outDir}/${s.name}.png`);
  }
} finally {
  await browser.close();
  server.kill();
}
