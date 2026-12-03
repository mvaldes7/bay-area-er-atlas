# Working rules for agents and contributors

These rules apply to everyone who works in this repo: Builder, Architect, Product Lead, QA, Researcher, and any coding agent.

## Approvals

- **Builder never merges.** Product Lead merges, with Mike's OK.
- **Migrations, deploys and anything in production need Mike's own approval.** That includes creating hosting (Cloudflare Pages, Vercel or anything else), changing DNS or environment settings, and turning features on. Another agent's say-so is not approval.
- **Free tiers only, no card.** Do not add anything that needs a paid plan or a payment method.

## Git

- Work on a feature branch and open a pull request.
- **Merge main into your branch to update it. Never rebase or force-push.**
- Commit as `mvaldes7 <50187212+mvaldes7@users.noreply.github.com>`.
- **No secrets in the repo**: no API keys, tokens, passwords or `.env` files. This site needs none.

## Roadmap

- **Every feature, bug fix and audit finding goes in `ROADMAP.md` with its status**, in the same PR or before work starts, and is marked done when it ships.

## UI

- **Every UI PR applies the web-interface-guidelines and make-interfaces-feel-better skills** and says so in the PR body.
- House rules win over the skills: 44px mobile hit areas, inputs 16px or larger, sentence case, no emojis, no paid fonts, no motion libraries (use CSS).
- The map must stay keyboard accessible, with a list or table alternative.

## Data rules (from Architect)

1. Suppressed cells are `null` plus their annotation code, never zero, and the UI shows them as suppressed. A blank count with a printed rate counts as suppressed (code 1, marked `inferred`). `pnpm data:check` enforces this.
2. Every rate is labeled with its denominator.
3. Per-1,000 and per-100,000 measures never share an axis or a color scale.
4. Trend breaks at 2015/16 (ICD-9 to ICD-10, which also changes the risk-adjustment reference population) and 2019/20 (population vintage). 2025 is marked preliminary. 2015 PQI covers Q1–Q3 only and is labeled so wherever it appears.
5. The page states that county ER counts exclude same-hospital admissions and that no public wait-time data exists.
6. Hospital-based figures are labeled by hospital location, never by where patients live, and never divided by county population.

## Commands

```bash
pnpm install
pnpm data:build   # raw CSVs -> public/data/*.json (commit the result)
pnpm data:check   # rebuild and fail if public/data changed
pnpm lint && pnpm typecheck && pnpm test
pnpm build        # static export to out/
pnpm test:e2e     # Playwright against out/
```

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
