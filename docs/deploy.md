# Deploy (Cloudflare free tier only)

The site is a Next.js static export (`out/`). It is hosted on a free Cloudflare Pages project as a **direct upload**. There is no Git connection, no deploy workflow, and no GitHub secrets. Do not add any of those without Mike's OK.

Everything here fits the Cloudflare free plan. Do not enable a paid plan, add a payment method, attach a custom domain, or bind Workers, KV, D1, R2 or secrets.

## What already exists (created 2026-11-27)

| Resource | Type | ID / URL | State |
| --- | --- | --- | --- |
| `bay-area-er-atlas` | Pages project (direct upload, no Git) | https://bay-area-er-atlas.pages.dev | Created Nov 27, 2026, 10:33 PM PT; production branch `main` |
| Production deploy of `7581328` (current) | Pages deployment | `0eb35717-ac6e-4169-ab00-2065d68b3b02` (https://0eb35717.bay-area-er-atlas.pages.dev) | Deployed Dec 3, 2026, 2:46 PM PT, production branch `main`, commit `758132873db155fe09c40bb5274922de39d095d2` (includes PR 10). Direct upload through the Cloudflare Pages API, using the Cloudflare connector. Wrangler on the box has no token right now; either the Pages API (for example through a connected Cloudflare connector) or `wrangler pages deploy` with a token on the machine doing the deploy will work. Never commit tokens. |
| Production deploy of `d57b91a` (superseded; rollback target) | Pages deployment | `bf250019-7534-4174-a872-af8eb98ca36f` (https://bf250019.bay-area-er-atlas.pages.dev) | Deployed Dec 3, 2026, 2:20 PM PT, commit `d57b91ab0245948672cfb06e068bbc08808279ee`. Replaced by `0eb35717` on Dec 3, 2026, 2:46 PM PT. Keep this deployment as the rollback target for the current production deploy. |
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
