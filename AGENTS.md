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

## After a work item ships: roadmap and deploy log

Follow this checklist whenever a work item (feature, bug fix or audit finding) is built, merged or deployed, so the records stay current for the next agent.

- [ ] **Roadmap entry with a status.** Every work item has an entry in `ROADMAP.md` with a status, added in the same PR or before work starts. Keep that status current as the item moves: planned, in progress, in review, then done. Use the status words from the `Statuses:` legend at the top of `ROADMAP.md` (Planned, In progress, In review, Drafted, Done, Blocked, Dropped), and put merge or deploy details in the Status cell.
- [ ] **Mark completed items Done in the feature PR.** When a feature PR completes a work item, mark that item **Done** directly in that PR's `ROADMAP.md`, with the PR number or other details in the Status cell. Do not leave it as `In review (this PR)` for a second docs PR to change later. Mike: "yes. Also can you adjust the workflow so we're not making a second pr after we just made a pr...seems like an extra step" (relayed by Product Lead, Dec 19, 2026).
- [ ] **Update `docs/deploy.md` after a deploy.** The atlas is Cloudflare Pages by direct upload (no Git integration). Once an item is merged and deployed with Mike's OK, add a row to the table under "What already exists" in `docs/deploy.md` and mark the previous production row superseded. Record:
  - the production deployment ID,
  - the commit SHA that was deployed,
  - the date and time in PT,
  - the rollback deployment ID and its commit,
  - Mike's approval for that deploy, quoted word for word.
- [ ] **Record the deploy in `ROADMAP.md`.** Add it to the existing deploy log in the M3-2 row of the `## M3 Launch` table with the PR number, the commit and the deployment ID.
- [ ] **Fold deploy-log updates into the next regular PR.** Do not open a standalone deploy-log PR after every deploy. Put the `docs/deploy.md` row and the M3-2 deploy-log line for a production deploy into the next regular PR (feature, fix or docs) instead. The same Dec 19, 2026 decision from Mike applies.
- [ ] **Only record what is live.** Never mark something deployed unless it is actually live in production. A merge is not a deploy here: never deploy just because a PR merged. Every deploy needs Mike's own OK, and one OK covers one deploy.
- [ ] **Follow the structure and status legend in `ROADMAP.md`.** Update the existing table rows (M, A and other IDs) and the M3-2 deploy log, and use a new ID for new work. Do not add duplicate sections.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
