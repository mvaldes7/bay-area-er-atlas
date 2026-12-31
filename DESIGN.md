# Bay Area ER Atlas design

This is the current visual system of the Bay Area ER Atlas, a single-page editorial data explainer. The main stylesheet is [src/app/globals.css](src/app/globals.css). Unless another file is named, styles below come from that file. Update this document when the visual system changes.

## Design rules

- House rules win over the skills: 44px mobile hit areas, inputs 16px or larger, sentence case, no emojis, no paid fonts, no motion libraries (use CSS).
- The map must stay keyboard accessible, with a list or table alternative.

## Colors and themes

There is one theme: light. `html` sets `color-scheme: light`, and the viewport metadata in [src/app/layout.tsx](src/app/layout.tsx) sets `themeColor` to `#f6f3ec` and `colorScheme` to `light`. There is no dark theme, `prefers-color-scheme` rule or theme switch.

### Tokens

Defined in `:root` in [src/app/globals.css](src/app/globals.css).

| Token | Value | Main use |
|---|---|---|
| `--ink` | `#172129` | Body text, map labels, selected county outline |
| `--ink-soft` | `#46545c` | Secondary text, labels, missing values |
| `--paper` | `#f6f3ec` | Plain page background |
| `--paper-deep` | `#ebe6da` | Defined but not used |
| `--card` | `#fffdfa` | Cards, controls, map borders and label halos |
| `--line` | `#d8d2c4` | Borders and separators |
| `--navy` | `#18394a` | Links, summary values, headings within components |
| `--orange` | `#c84a27` | Hero accent bar, county trend line and points |
| `--orange-dark` | `#96351e` | Eyebrow, emphasized intro values, county detail value, link hover |
| `--teal` | `#277c78` | County rank, top rule of the research panel |
| `--gold` | `#d4a72c` | Trend-break markers, top rule of the limits panel |
| `--blue` | `#5d7e91` | Comparison trend lines |
| `--focus` | `#1565c0` | Keyboard focus |
| `--warm-tint` | `#fffaf4` | High summary card (`.stat-hi`) |
| `--cool-tint` | `#fbfefd` | Low summary card (`.stat-lo`) |
| `--limits-tint` | `#fffaf0` | Limits panel |

### Map palettes

Defined in `PALETTES` in [src/lib/scale.ts](src/lib/scale.ts), from the lowest bin to the highest. Each scale group has its own five-color ramp. Bins are quantiles over every county value of the measure across all years; duplicate quantiles collapse.

| Scale group | Colors |
|---|---|
| `per1000` | `#123b3d`, `#1a6461`, `#24907f`, `#4dbfa3`, `#a4ecd4` |
| `per100k` | `#3b2508`, `#71460f`, `#a86818`, `#dc9433`, `#ffd28a` |
| `percent` | `#271d4a`, `#433585`, `#6652bd`, `#9483e3`, `#cfc5ff` |

### Colors outside the tokens

| Use | Value |
|---|---|
| Skip link text | `white` |
| Select arrow stroke (inline SVG) | `#46555c` |
| Select hover border | `#aaa28e` |
| Button hover background | `#f2f6f5` |
| Preliminary and partial-year badge | border `#cda86a`, background `#fff4d6`, text `#6f4e10` |
| Trend-break badge | border `#c79a4b`, background `#fff8e7`, text `#805a16` |
| Trend chart break and preliminary labels | `#805a16` |
| Map background | `#edf1ed` |
| Suppressed or no-data county hatch ([src/components/CountyMap.tsx](src/components/CountyMap.tsx)) | background `#1a2028`, lines `#6b7785`, 45 degrees |
| Suppressed or no-data legend swatch | `repeating-linear-gradient(45deg, #f4f1e9 0 3px, #87919a 3px 5px)` |
| Legend swatch border | `rgba(23, 33, 41, 0.12)` |
| Trend chart gridlines | `#ded9cc` |
| Selected-year band on the trend chart | `rgba(24, 57, 74, 0.05)` |
| Selected table row | `#f4eadf` |
| Signal row background | `#f9f7f0` |

## Fonts and type scale

Fonts are system stacks defined in `:root`. No web fonts are loaded. The actual rendered font depends on the device.

| Token | Stack | Main use |
|---|---|---|
| `--font-sans` | `ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif` | Body, controls, labels |
| `--font-serif` | `Georgia, "Times New Roman", serif` | `h1` to `h3`, intro and editorial paragraphs, summary values |
| `--font-mono` | `ui-monospace, "SFMono-Regular", Consolas, "Liberation Mono", monospace` | Eyebrow, emphasized intro values, numeric table cells, map values, comparison values |

There is no type-scale token set. Sizes are written per selector:

| Element | Size |
|---|---|
| Body | 16px, line-height 1.55 |
| `h1` | `clamp(42px, 7vw, 76px)`, weight 700; at 560px and below, `clamp(38px, 12vw, 52px)` |
| `h2` | `clamp(28px, 4vw, 40px)`; footer `h2` is 18px sans-serif |
| `h3` | 21px; county detail heading is 24px |
| `h4` | 15px |
| Intro (`.lede`) | `clamp(20px, 2.4vw, 27px)`, line-height 1.38; 19px at 560px and below. Emphasized values are 0.92em mono |
| Explorer intro (`.lede-sm`) | 17px |
| Editorial paragraphs (`.why p`, `.how-to-head p`) | 20px; 18px at 560px and below |
| Summary values (`.stat-value`) | `clamp(32px, 4vw, 44px)` |
| County detail value | 52px; 44px at 560px and below. Missing value is 28px sans-serif |
| Comparison values | 18px |
| Buttons, inputs | Buttons 15px; selects 16px |
| Fine print, tables, notes, footer, legend titles, trend captions | 14px |
| Field labels, stat labels and units, legends, table headers, break notes | 13px |
| Eyebrow, badges, chart annotations, signal units, comparison notes | 12px |
| Suppressed-value key in the trend chart | 11px |
| Map labels | 17px for county names and 16px for values, in SVG units of the 640-wide projected map |

Headings use line-height 1.08, `text-wrap: balance`, and slightly tight letter-spacing on `h1` (-0.045em) and `h2` (-0.025em). Paragraphs and list items use `text-wrap: pretty`. Font weights used are 400, 600, 700 and 800, with 700 for main headings and values and 800 for most labels. The eyebrow and stat labels are uppercase with letter-spacing of 0.12em and 0.08em.

## Spacing, layout and radius

There are no spacing tokens. Margins, padding and gaps are written per element, and all elements use `box-sizing: border-box`.

- `main`: max-width 1180px, centered, padding `0 28px 72px`. The body adds safe-area insets. Side padding becomes 18px at 860px and below, and 12px at 560px and below.
- Hero, summary, editorial sections, limits, research, notes and footer: max-width 980px, centered. Running text is limited to 68ch or 75ch.
- Sections: default top margin 48px. The summary starts 36px below the hero, editorial sections use 52px, and the explorer uses 56px.
- Hero padding: `64px 0 44px`; top padding is 52px at 860px and below, and the padding is `48px 4px 32px` at 560px and below.
- Common card padding: 18px for map, detail and table cards; 20px for summary stats; 28px for limits and research panels. All of these except summary stats become 14px at 560px and below.
- Common gaps: 16px between map and detail cards, 12px between filters, 5px between a field label and its select, 8px between quick-pick buttons, 36px in editorial two-column sections.

| Breakpoint | Behavior |
|---|---|
| Wider than 860px | Four summary columns; three filters; map and detail side by side (`1.12fr` and `0.88fr`) |
| 860px and below | Two summary columns; two filter columns with the wide filter spanning both; map and detail stacked |
| 560px and below | Summary, filters, editorial sections and the "How to use this" panel become single columns; sticky editorial heading becomes static |
| Map card 479px and below (container query) | Map labels are hidden and a hint points to the county table |

| Radius | Value | Use |
|---|---|---|
| `--radius-lg` | `18px` | Map, detail and table cards |
| `--radius-md` | `10px` | Selects, buttons, map, signal rows, footer terms |
| `--radius-sm` | `6px` | Skip link, table row buttons |
| No token | `999px` | Badges |
| No token | `3px` | Legend swatches |
| No token | `50%` | Preliminary-point key |

The summary grid, "How to use this" panel, limits panel and research panel have square corners. `--shadow` is `0 14px 34px rgba(36, 48, 52, 0.08)` and is used on the summary grid and the map, detail and table cards.

## Key components and patterns

- **Page order** ([src/app/page.tsx](src/app/page.tsx)): skip link, hero with a short orange accent bar, four-part summary comparing Solano, San Francisco, the Bay Area and California, an explanation, a two-path "How to use this" panel, the explorer, limits, research, data notes and a sources footer.
- **Filters** ([src/components/AtlasExplorer.tsx](src/components/AtlasExplorer.tsx)): three labeled native selects for measure, year and county, with a custom arrow drawn as a background image. The selection is stored in URL parameters.
- **Cards**: map, detail and table cards share a 1px `--line` border, card background, large radius and shadow.
- **Buttons**: `.btn` has a card background, `--line` border and medium radius; hovering changes the border to navy and the background to `#f2f6f5`. `.btn-quiet` is used for going back from a county. `.row-btn` selects a county from the table; the selected row has background `#f4eadf`.
- **Links**: navy, underlined, with a 3px underline offset; hover color is `--orange-dark`.
- **Map** ([src/components/CountyMap.tsx](src/components/CountyMap.tsx)): SVG counties with card-colored borders. Hover lowers opacity to 0.82. The selected county gets a separate `--ink` outline. Labels have a card-colored halo. The legend states the unit and denominator and explains how color bins work.
- **Badges**: pill-shaped badges mark preliminary and partial-year data, and a slightly different variant marks trend breaks.
- **County detail**: before selection, an empty state offers Solano and San Francisco as quick picks. After selection, the card shows the main value and unit, rank, Bay Area and California comparisons, the trend and other signals.
- **Trend chart** ([src/components/TrendChart.tsx](src/components/TrendChart.tsx)): one measure per chart and one axis. The county is a solid orange line; comparisons are dashed blue lines. Dashed gold vertical lines mark breaks, and lines stop at breaks and missing years. Preliminary points are hollow, and suppressed county values show an "S". A "Show the numbers" disclosure holds the data table.
- **Tables**: collapsed borders, horizontal row separators, right-aligned monospace numeric cells, and a horizontally scrolling wrapper.
- **Missing data**: shown in words: "Suppressed", "Not published", "No population estimate" or "No data" ([src/lib/atlas.ts](src/lib/atlas.ts)). In tables these are italic and `--ink-soft`.
- **Panels**: the "How to use this" panel, limits panel and research panel share bordered boxes with 3px top rules: navy, gold and teal respectively.

## Motion

- The page uses smooth scrolling (`html { scroll-behavior: smooth; }`).
- No CSS transitions, keyframe animations or motion libraries are defined. Hover and selection changes are immediate.
- With `prefers-reduced-motion: reduce`, `html` switches to `scroll-behavior: auto`.

## Accessibility

- **Targets**: selects, `.btn`, table row buttons, the skip link and disclosure summaries have `min-height: 44px` at every width, not only on mobile. Links in the "How to use this" and research panels expand their hit area with `padding: 10px 0` and `margin: -10px 0`. Some map counties are small on phones; the county picker and table provide alternatives.
- **Inputs**: selects use 16px text. The current filters are all native selects.
- **Tabular numbers**: `.tabular` and `.num` set `font-variant-numeric: tabular-nums`. Map values, chart ticks and axis units set it directly.
- **Focus**: `:focus-visible` draws a 3px `--focus` outline with a 3px offset. Map counties remove the outline and instead use a 3-unit `--focus` stroke for keyboard focus.
- **Navigation**: [src/app/layout.tsx](src/app/layout.tsx) sets `lang="en"` and puts a "Skip to content" link before the page. The link appears when focused.
- **Map and keyboard**: each county is focusable with `role="button"`, `aria-pressed` and an accessible label, and selects with Enter or Space. The county table gives the same numbers.
- **Announcements and focus moves**: explorer changes are announced through a polite live region. Opening a county from the map, a quick-pick button or the table moves focus to the county detail heading; going back returns focus to the original element.
- **Non-color cues**: hatching, dashed lines, hollow points, badges and written labels accompany color.
- Playwright tests in `tests/e2e/` include axe WCAG checks, 360px layouts and target-size checks.

## What to avoid

- Follow the design rules above. The data presentation rules in [AGENTS.md](AGENTS.md#data-rules-from-architect) also apply: never show suppressed values as zero, label every rate with its denominator, and never put per-1,000 and per-100,000 measures on the same axis or color scale.
- The earlier [design audit](docs/design-audit.md) led to removing the decorative page-wide grid and the accent stripes on summary cards, and to replacing the limits panel's thick side border with a top rule (`ROADMAP.md` A-24 and A-25). Keep the page background a plain paper color. `tests/e2e/pr2-qa.spec.ts` checks that the body has no background image and that the limits panel keeps its current borders.
- When changing the page background, keep the browser theme metadata in [src/app/layout.tsx](src/app/layout.tsx) in sync.

## Inconsistencies in the current code

These are recorded as they exist; this document does not change them.

- The hatch for suppressed or missing counties on the map is dark (`#1a2028` with `#6b7785` lines), while the legend swatch for the same state is light (`#f4f1e9` with `#87919a` lines).
- Several colors are hard-coded instead of using tokens, as listed above. The select arrow uses `#46555c`, which differs from `--ink-soft` (`#46545c`).
- `--paper-deep` is defined but unused.
- There are no tokens for type scale or spacing. Badges, legend swatches and the preliminary-point key use radii outside the radius tokens.
- Some panels have square corners while map, detail and table cards are rounded.
- The trend chart draws its text at 12px and tracks the rendered width down to 280px; below that width the SVG is scaled down.
- The house rule asks for sentence case, but the eyebrow and summary stat labels are displayed in uppercase through CSS.

## Reference

- [Refero Styles](https://styles.refero.design/) is the place to pick a visual reference.
- Chosen reference: Not chosen yet (Mike's decision)
- Existing internal references: the [design audit](docs/design-audit.md) from Nov 29, 2026 and the accessibility requirements in [docs/project-plan.md](docs/project-plan.md). The repo does not link to an external visual reference or mockup.

## External references

Refero Styles suggestions from Researcher, relayed by Product Lead, Dec 30, 2026. These are candidates waiting for Mike's pick. Use them only as visual references; don't copy tokens, values or other details from them.

- Function: https://styles.refero.design/style/21b71be3-78a0-4681-a5b9-64cc4b40eb67 (strong fit)
- Steep: https://styles.refero.design/style/75fdb89f-ca64-41b3-af36-7a78bd09448e (runner-up)
