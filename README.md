# Bay Area ER Atlas

**Is my county's ER use unusual, and why?** An explainer on why people in the nine Bay Area counties end up in the ER, and what that says about gaps in care. Built from California HCAI and Department of Finance open data, as a static site with no database.

Live site: https://bay-area-er-atlas.pages.dev (see `docs/deploy.md`). Each deploy needs Mike's OK.

In 2025, Solano residents made 424.6 ER treat-and-release visits per 1,000 people; San Francisco residents made 255.8.

## What is here

- `data/raw/`: the public CSVs the pipeline reads. `data/geo/`: simplified Census county boundaries (public domain).
- `scripts/pipeline/`: TypeScript pipeline that turns the CSVs into `public/data/atlas.json` and `public/data/counties.geojson`.
- `src/`: Next.js app (static export) with the county map, filters, county detail view and data table.
- `sql/`: SQL Server scripts to run the same analysis in SSMS. See `docs/sql-to-json.md`.
- `tests/unit/` (Vitest) and `tests/e2e/` (Playwright, including axe WCAG A/AA checks and 360px legibility checks).
- `ROADMAP.md`, `AGENTS.md`, `docs/`.

## Run it

```bash
pnpm install
pnpm data:build      # rebuild the JSON from data/raw
pnpm dev             # http://localhost:3000
pnpm build           # static export to out/
pnpm exec playwright install chromium && pnpm test:e2e
```

## Limits

County ER counts leave out visits that ended in an admission to the same hospital. There is no public ER wait-time data. Small cells are suppressed by HCAI and shown as suppressed, never zero. 2025 data and population are preliminary. See the page's "What this data cannot tell you" section and `docs/data-sources.md`.

Not medical advice. In an emergency, call 911.
