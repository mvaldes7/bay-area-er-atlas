# Deploy (Cloudflare free tier only)

The site is a Next.js static export (`out/`). It is hosted on a free Cloudflare Pages project as a **direct upload**. There is no Git connection, no deploy workflow, and no GitHub secrets. Do not add any of those without Mike's OK.

Everything here fits the Cloudflare free plan. Do not enable a paid plan, add a payment method, attach a custom domain, or bind Workers, KV, D1, R2 or secrets.

## What already exists (created 2026-11-27)

| Resource | Type | ID / URL | State |
| --- | --- | --- | --- |
| `bay-area-er-atlas` | Pages project (direct upload, no Git) | https://bay-area-er-atlas.pages.dev | Created Nov 27, 2026, 10:33 PM PT; production branch `main` |
| Production deploy of `d25c90a` (current) | Pages deployment | `aceeef86-1f7e-419a-b97f-23bd5bee415f` (https://aceeef86.bay-area-er-atlas.pages.dev) | Deployed Jan 1, 2027, 8:33 PM PT, production branch `main`, commit `d25c90a6a054f5385dfdfd7128a3099dbb6da549` (PR #28; M7-9, M7-10, M7-11), as reported by Product Lead. Verified on `main` via GitHub and confirmed read-only via the Cloudflare Pages API (environment `production`, status `success`, created `2027-01-02T04:33:16Z`). Rollback target: `c2db8b11-94fb-4f63-b25e-5e4b339681d3` of `d470111`. |
| Production deploy of `d470111` (superseded; rollback target) | Pages deployment | `c2db8b11-94fb-4f63-b25e-5e4b339681d3` (https://c2db8b11.bay-area-er-atlas.pages.dev) | Deployed Jan 1, 2027, 8:20 PM PT, production branch `main`, commit `d47011138288f8c38bdd07c60f19dcfce9f8ec0d` (PR #27), as reported by Product Lead. Verified on `main` via GitHub and confirmed read-only via the Cloudflare Pages API (environment `production`, status `success`, created `2027-01-02T04:20:53Z`). Replaced by `aceeef86` on Jan 1, 2027, 8:33 PM PT. Keep as the rollback target for the current production deploy. |
| Production deploy of `ee84259` (superseded) | Pages deployment | `51881289-6ab4-456c-8c45-e2683bc19ebb` (https://51881289.bay-area-er-atlas.pages.dev) | Deployed Jan 1, 2027, 8:11 PM PT, production branch `main`, commit `ee842590c0ecfe3e132a809b15552f22c3ec3c12` (PR #25; M7-6), as reported by Product Lead. Verified on `main` via GitHub and confirmed read-only via the Cloudflare Pages API (environment `production`, status `success`, created `2027-01-02T04:11:04Z`). Replaced by `c2db8b11` on Jan 1, 2027, 8:20 PM PT. |
| Production deploy of `63a0432` (superseded) | Pages deployment | `4e34725a-a02f-4b8f-85d0-d320e8f908b1` (https://4e34725a.bay-area-er-atlas.pages.dev) | Deployed Dec 30, 2026, 4:04 PM PT, production branch `main`, commit `63a0432ab1d576da5405406a8276adb00566084c` (includes PRs #14, #16, #17 and #18). Direct upload with wrangler 4. Mike's OK, verbatim (relayed by Product Lead): "Approve building and deploying bay-area-er-atlas main at commit 63a0432ab1d576da5405406a8276adb00566084c to production (bay-area-er-atlas.pages.dev)". Verified via the Cloudflare Pages API (environment `production`, status `success`). Replaced by `51881289` on Jan 1, 2027, 8:11 PM PT. |
| Production deploy of `cac9a13` (superseded; rollback target) | Pages deployment | `3cdc8090-c946-4910-89fe-e53737473430` (https://3cdc8090.bay-area-er-atlas.pages.dev) | Deployed Dec 19, 2026, 11:26 PM PT, production branch `main`, commit `cac9a130a26bbe8bba4d4d10b9edb51de7fef3c0` (includes PR 13). Mike's OK; verbatim quote not recorded in the repo. Verified through the Cloudflare Pages API on Dec 19, 2026: this is the project's canonical (current production) deployment, environment production, latest stage deploy success. `0eb35717` of `7581328` was its rollback target. Replaced by `4e34725a` on Dec 30, 2026, 4:04 PM PT (per Product Lead). Keep this deployment as the rollback target for the current production deploy. |
| Production deploy of `7581328` (superseded) | Pages deployment | `0eb35717-ac6e-4169-ab00-2065d68b3b02` (https://0eb35717.bay-area-er-atlas.pages.dev) | Deployed Dec 3, 2026, 2:46 PM PT, production branch `main`, commit `758132873db155fe09c40bb5274922de39d095d2` (includes PR 10). Direct upload through the Cloudflare Pages API, using the Cloudflare connector. Wrangler on the box has no token right now; either the Pages API (for example through a connected Cloudflare connector) or `wrangler pages deploy` with a token on the machine doing the deploy will work. Never commit tokens. Replaced by `3cdc8090` on Dec 19, 2026, 11:26 PM PT. It was the rollback target for `3cdc8090` until `4e34725a` replaced that deployment on Dec 30, 2026 (per Product Lead). |
| Production deploy of `d57b91a` (superseded) | Pages deployment | `bf250019-7534-4174-a872-af8eb98ca36f` (https://bf250019.bay-area-er-atlas.pages.dev) | Deployed Dec 3, 2026, 2:20 PM PT, commit `d57b91ab0245948672cfb06e068bbc08808279ee`. Replaced by `0eb35717` on Dec 3, 2026, 2:46 PM PT. |
| Production deploy of `21740ac` (superseded) | Pages deployment | `2f4fe927-271b-488f-ac1c-01ebf74408e9` (https://2f4fe927.bay-area-er-atlas.pages.dev) | Deployed Nov 27, 2026, about 10:34 PM PT. Replaced by `bf250019` on Dec 3, 2026. |

Any deploy after this one needs **Mike's own OK** and a new row here, plus a line in `ROADMAP.md`. Either upload route works: the Cloudflare Pages API (for example through a connected Cloudflare connector) or `wrangler pages deploy` with a Cloudflare token set up on the machine doing the deploy. Never commit tokens.

Each production (or preview) deploy needs **Mike's own OK**. Do not redeploy because CI is green, because a docs PR landed, or because verification found a bug. Report the bug and wait.

Automatic PR preview deploys are not set up. Connecting the GitHub repo would need a GitHub app install and a separate OK.

## Steps (after Mike's OK)

Build exactly as CI does, from the commit being shipped:

```bash
unset DATABASE_URL
pnpm install --frozen-lockfile
pnpm data:check
pnpm build
# Confirm out/data/atlas.json and out/data/counties.geojson are present.
```

If the Pages project does not exist yet:

```bash
npx wrangler@4 pages project create bay-area-er-atlas --production-branch main
```

Use that exact project name so the URL stays `bay-area-er-atlas.pages.dev`. If the name is taken, stop and report it; do not pick another name. A one-off `8000000` / HTTP 500 from project create can be a transient API error; check `wrangler pages project list` and retry the same name once.

Deploy the `out/` directory. Replace the commit hash and message with the SHA being shipped:

```bash
npx wrangler@4 pages deploy out --project-name bay-area-er-atlas --branch main --commit-hash <full-sha> --commit-message "<message>"
```

`--branch main` makes this a production deployment. Wrangler prints a unique deployment URL (`https://<id-prefix>.bay-area-er-atlas.pages.dev`). The production alias is https://bay-area-er-atlas.pages.dev.

## After a deploy

Check the live site, not only the unique deployment URL:

- https://bay-area-er-atlas.pages.dev returns 200 and the map draws the nine counties
- https://bay-area-er-atlas.pages.dev/data/atlas.json returns 200 with `Content-Type: application/json`
- Clicking a county drills down (for example `?county=solano`)
- Deep links and refresh work (query params on the static `/` page)
- No browser console errors, including at a 360px-wide viewport

Cloudflare may return `error code: 1010` to requests with no browser User-Agent. Use a normal browser, Playwright, or curl with a browser User-Agent.

Log the new deployment id and commit in this file and in `ROADMAP.md`.
