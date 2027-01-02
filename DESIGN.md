# Bay Area ER Atlas design

This document defines the **target visual system** for the Bay Area ER Atlas, based on the **Steep** style reference chosen by Mike ([Refero Styles: Steep](https://styles.refero.design/style/75fdb89f-ca64-41b3-af36-7a78bd09448e)). It replaces the earlier baseline snapshot of warm beige paper and heavy system serif headlines.

The main stylesheet is [src/app/globals.css](src/app/globals.css), and free fonts are loaded via `next/font/google` in [src/app/layout.tsx](src/app/layout.tsx). Use Steep strictly as a visual guide; do not copy proprietary assets or paid fonts.

## Design rules

- House rules win over the skills: 44px minimum mobile tap targets, inputs 16px or larger, sentence case, no emojis, no paid fonts, no motion libraries (use CSS only), and respect `prefers-reduced-motion`.
- The map must stay keyboard accessible, with a list or table alternative.
- Every UI PR loads `web-interface-guidelines` and `make-interfaces-feel-better` and states that both were applied in the PR body.

## Visual reference

- **Reference:** Steep ("serif analytics on warm paper") — https://styles.refero.design/style/75fdb89f-ca64-41b3-af36-7a78bd09448e (chosen by Mike, Dec 30, 2026; target rewrite requested Jan 1, 2027).
- **Direction:** Near-monochrome editorial layout on a near-white canvas with near-black ink, light gray secondary surfaces, hairline borders, regular-weight serif display typography, 24px card radii, paired filled/ghost pill buttons, and a single warm Blush Peach accent panel reserved for the lead finding.

## Colors and themes

There is one theme: light. `html` sets `color-scheme: light`, and viewport metadata in [src/app/layout.tsx](src/app/layout.tsx) sets `themeColor` to `#ffffff` and `colorScheme` to `light`. There is no dark theme or theme toggle.

### UI palette tokens

Defined in `:root` in [src/app/globals.css](src/app/globals.css).

| Token | Value | Role | Contrast check (WCAG 2.1 AA) |
|---|---|---|---|
| `--paper` | `#ffffff` | Primary canvas (Paper White) | — |
| `--surface-fog` | `#fafafb` | Subtle alternating surface / preview map backdrop (Fog White) | — |
| `--paper-deep` | `#f2f2f3` | Secondary card/input/hover surface (Mist Gray) | — |
| `--card` | `#ffffff` | Elevated cards and floating product artifacts | — |
| `--ink` | `#17191c` | Primary text, headings, filled pill buttons (Ink Black) | **17.61:1** on `#ffffff`; **16.89:1** on `#fafafb`; **15.74:1** on `#f2f2f3` |
| `--ink-soft` | `#555964` | Muted text, labels, metadata (darkened from Steep's `#777b86` to pass AA everywhere) | **7.00:1** on `#ffffff`; **6.71:1** on `#fafafb`; **6.26:1** on `#f2f2f3` |
| `--surface-peach` | `#fbe1d1` | Lead-finding accent panel (Blush Peach; **at most once per page**) | — |
| `--peach-ink` | `#5d2a1a` | Eyebrow and emphasized figures on Blush Peach (Sienna Brown) | **9.27:1** on `#fbe1d1` (body text on peach uses `--ink`, **14.08:1**) |
| `--line` | `rgba(23, 25, 28, 0.12)` | Hairline borders and section dividers | Structural only |
| `--line-strong` | `rgba(23, 25, 28, 0.24)` | Stronger hover/control borders | Structural only |
| `--focus` | `#1565c0` | Visible 3px keyboard focus ring (`:focus-visible`) | — |

Rules for the UI palette:
- Keep the UI chrome 97% achromatic; reserve `--surface-peach` (`#fbe1d1`) for one editorial lead-finding panel per page, placed on a white canvas.
- Do not use `--peach-ink` (`#5d2a1a`) as general body text on white.
- Do not reuse UI grays or peach as quantitative map or chart bins.

### Data-visualization rules (preserved)

Data color scales stay strictly distinct from the UI palette and follow the project's clinical and statistical rules:

1. **Distinct scale groups** ([src/lib/scale.ts](src/lib/scale.ts)): never share a color scale or axis between `per1000` (per 1,000 residents), `per100k` (per 100,000 residents), and `percent` measures.
   - `per1000`: `#123b3d`, `#1a6461`, `#24907f`, `#4dbfa3`, `#a4ecd4`
   - `per100k`: `#3b2508`, `#71460f`, `#a86818`, `#dc9433`, `#ffd28a`
   - `percent`: `#271d4a`, `#433585`, `#6652bd`, `#9483e3`, `#cfc5ff`
2. **Denominators always visible:** every rate shows its unit and denominator (for example, "ER visits per 1,000 residents").
3. **Plain counts for facility figures (AGENTS.md rule 6):** ER and trauma-center figures stay plain counts; never divide hospital-based facility counts by county population.
4. **Data-integrity cues stay intact:** preserve incomplete-coverage pills and notes, 45-degree diagonal hatching (`#f4f1e9` background, `#87919a` lines) for suppressed or partial (<95%) counties, trend-break markers (`--gold: #d4a72c`, `#805a16` text), and preliminary/partial-year badges (`#fff4d6` bg, `#6f4e10` text).
5. **Never show suppressed data as zero:** suppressed, unannotated blank, and unavailable values remain explicit text labels ("Suppressed", "Not published", "No population estimate", "No data").
6. **Trend chart series tokens:** county line `--orange: #c84a27`, comparison lines `--blue: #5d7e91`, break rules `--gold: #d4a72c`.
7. **Accessibility:** keep keyboard navigation for every county on the map and keep the sortable/selectable county table alternative.

## Typography

Loaded with `next/font/google` (`display: "swap"`, free open-source fonts only; replaces Steep's proprietary Signifier and Söhne):

| Token | Font | Weights | Use |
|---|---|---|---|
| `--font-serif` | `Source Serif 4` (fallback: `Georgia, "Times New Roman", serif`) | `400`, `600` (normal & italic) | Display `h1`, section `h2`/`h3`, wordmark, large stat values. **Use weight `400` (regular) for headlines**, never bold 700. |
| `--font-sans` | `Inter` (fallback: `ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`) | `400`, `500`, `600` | Body copy, navigation, pill buttons, controls, labels, captions |
| `--font-mono` | `ui-monospace, "SFMono-Regular", Consolas, "Liberation Mono", monospace` | `400`, `600` | Numeric table cells and map SVG values where monospace alignment helps |

Type rules:
- `h1`: `clamp(38px, 4.8vw, 62px)` desktop (`clamp(34px, 10vw, 44px)` mobile), weight `400`, line-height `1.08`, letter-spacing `-0.02em`, `text-wrap: balance`.
- `h2`: `clamp(28px, 4vw, 40px)`, weight `400`, letter-spacing `-0.015em`, `text-wrap: balance`.
- Body: `16px`, line-height `1.55`, `text-wrap: pretty`. Inputs and selects stay `>= 16px` to prevent iOS zoom.
- Numeric comparisons use `font-variant-numeric: tabular-nums`.

## Spacing, radius, and elevation

| Token | Value | Use |
|---|---|---|
| `--radius-card` / `--radius-lg` | `24px` | Content cards, lead-finding peach panel, floating hero artifact |
| `--radius-md` | `12px` | Controls, selects, nested tiles |
| `--radius-sm` | `8px` | Skip link, small focus/highlight chips |
| `--radius-pill` | `9999px` | All pill buttons, nav links, status badges |
| `--space-section` | `80px` | Target desktop vertical rhythm between major sections |
| `--shadow` | `0 0 0 1px rgba(23, 25, 28, 0.06), 0 1px 2px -1px rgba(23, 25, 28, 0.06), 0 2px 4px 0 rgba(23, 25, 28, 0.04)` | Subtle card edge |
| `--shadow-artifact` | `0 0 0 1px rgba(23, 25, 28, 0.06), 0 8px 32px rgba(23, 25, 28, 0.08)` | Floating hero map/chart artifact |

## Target page architecture

1. **Slim top nav:** `Bay Area ER Atlas` wordmark on the left; `Explorer`, `Limits`, and `Sources` links on the right; 44px minimum tap targets; hairline bottom border.
2. **Two-column hero:** Left column holds the kicker, regular-weight serif `h1`, the single Blush Peach lead-finding panel, and paired pill CTAs (filled Ink Black primary button `Explore the data` + ghost Ink Black secondary button `What this data cannot tell you`). Right column holds a floating white artifact card previewing the 2025 Bay Area ER visit rate choropleth map (using the distinct `per1000` data palette, preliminary badge, explicit denominator, Solano/San Francisco callout figures, and link to `#explorer`). Stacks cleanly into a single column at `<= 900px`.
3. **Interactive Explorer (target: pulled higher):** Move the interactive county map, filters, detail panel, and table higher on the page directly beneath the hero/summary strip so visitors reach the interactive data immediately.
4. **"How to use this" disclosure (target):** Collapse the two-path guide into a native `<details>`/`<summary>` disclosure with a 44px trigger so it stays available without pushing the explorer down.
5. **Lower sections (target):** Apply 80px desktop section spacing, 24px Mist Gray / white flat cards with hairline borders, and pill controls consistently across Limits, Research, Data notes, and Sources while keeping all data-integrity notices and links intact.

## Implementation status

| Area | Status | Notes |
|---|---|---|
| Steep UI tokens (`--paper`, `--ink`, `--ink-soft`, `--surface-peach`, `--peach-ink`, `--radius-card`, `--radius-pill`, `--shadow-artifact`) | **Built in this PR** | Defined in [src/app/globals.css](src/app/globals.css); `themeColor` updated to `#ffffff` in [src/app/layout.tsx](src/app/layout.tsx) |
| Free fonts (`Source Serif 4` + `Inter` via `next/font/google`) | **Built in this PR** | Loaded in [src/app/layout.tsx](src/app/layout.tsx); regular-weight serif `h1`–`h3` |
| Slim top nav (`Explorer`, `Limits`, `Sources`) | **Built in this PR** | Rendered above `<main>` in [src/app/page.tsx](src/app/page.tsx) |
| Two-column hero with Blush Peach lead-finding panel, paired pill CTAs, and floating 2025 map preview artifact | **Built in this PR** | Preview PR for Mike's review |
| Pull Explorer higher on the page | **Follow-up (A-42)** | Waiting on Mike's reaction to the hero preview |
| Collapse "How to use this" into a disclosure | **Follow-up (A-42)** | Waiting on Mike's reaction to the hero preview |
| Apply 80px section rhythm, 24px flat cards, and pill controls to summary strip, Explorer, Limits, Research, Data notes, and Footer | **Follow-up (A-42)** | Global tokens already lighten the canvas and typography safely; structural refactor waits for follow-up |

## Motion

- Smooth scrolling (`html { scroll-behavior: smooth; }`) and short (`<= 140ms`) explicit CSS color/background transitions on links and pill buttons.
- `@media (prefers-reduced-motion: reduce)` disables smooth scrolling and transitions.
- No motion libraries.
