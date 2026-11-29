# Impeccable design audit

Date: 2026-11-29
Scope: Built `/` route, desktop and 360px mobile layouts, map, filters, county detail, trend chart, legend, table, limits, notes and footer.

## Audit Health Score

| Dimension | Score | Key Finding |
|---|---:|---|
| Accessibility | 3 | WCAG A/AA axe checks pass across tested states; the map and chart retain table alternatives, but the page has limited motion and theme-state testing. |
| Performance | 3 | Static export and responsive SVG/chart rendering are lean; no severe bottleneck was found, while the two background gradients and broad page layout need no optimization. |
| Theming | 3 | A clear token system exists, with a few hard-coded gradients and a mismatched `themeColor`/`colorScheme` declaration worth consolidating. |
| Responsive Design | 4 | 360px and desktop layouts avoid horizontal overflow; controls meet 44px targets and chart/map text remains readable. |
| Implementation Integrity | 2 | The atlas has a coherent editorial-data system, but repeated decorative patterns and a few AI-generated visual signatures weaken product specificity. |
| **Total** | **15/20** | **Good; address weak implementation-integrity and thematic details.** |

## Implementation Integrity Verdict

**Pass, with caveats.** The implementation is recognizably specific to an emergency-care data atlas: the editorial hierarchy, county map, split table, trend-break callouts and denominator labels are coherent and useful. It is not interchangeable with a generic dashboard.

The decorative grid on the page background, repeated inset accent stripes on the comparison cards, and a thick colored left border on the limits panel are isolated-to-systemic drift: they compete with the factual system rather than serving the data.

## Executive Summary

- **Audit Health Score:** 15/20, Good
- **Issues:** 0 P0, 0 P1, 4 P2, 2 P3
- **Top findings:**
  1. Decorative grid background competes with the editorial and cartographic surfaces.
  2. Four accent treatments — repeated stat stripes and a thick limits-panel side border — weaken hierarchy.
  3. Browser theme metadata disagrees with the declared light visual system.
  4. A few hard-coded surface and gradient values sit outside the token system.

## Detailed Findings

### P2

- **[P2] Decorative grid background is used outside a measurement surface**
  - **Location:** `src/app/globals.css:35`
  - **Category:** Implementation Integrity
  - **Impact:** Adds generated-looking texture to the whole page and may reduce the distinction between paper, chart and map surfaces.
  - **Detector:** `codex-grid-background`
  - **Recommendation:** Remove the global two-axis grid or replace it with a subtle plain paper surface.
  - **Suggested command:** `/impeccable distill`

- **[P2] Comparison cards use repeated top accent stripes**
  - **Location:** `src/app/globals.css:229-241`
  - **Category:** Implementation Integrity / Theming
  - **Impact:** The repeated accent treatment adds unnecessary visual sameness and makes the four summary cards read as generic widgets.
  - **Detector:** `side-tab` (recognized as a top inset stripe)
  - **Recommendation:** Preserve the orange/teal meaning only where it carries contrast or category information; otherwise use type, separators and scale for hierarchy.
  - **Suggested command:** `/impeccable layout`

- **[P2] Limits panel uses a thick colored side border**
  - **Location:** `src/app/globals.css:917`
  - **Category:** Implementation Integrity
  - **Impact:** It is the strongest accent on the page but competes with the orange/teal data accents and reads as a canned callout.
  - **Detector:** `side-tab`
  - **Recommendation:** Use the existing border and paper depth treatment, or reserve the gold accent for a neutral data-uncertainty marker.
  - **Suggested command:** `/impeccable layout`

- **[P2] Browser theme metadata is inconsistent with the light page**
  - **Location:** `src/app/layout.tsx:10-13`
  - **Category:** Theming
  - **Impact:** `themeColor` is dark while `html` explicitly declares a light color scheme and the site does not provide dark mode.
  - **Standard:** Metadata consistency
  - **Recommendation:** Match the browser theme color to the actual paper/ink palette and keep `colorScheme` aligned with the only supported theme.
  - **Suggested command:** `/impeccable polish`

### P3

- **[P3] Some gradient and surface values bypass design tokens**
  - **Location:** `src/app/globals.css:234-241`, `src/app/globals.css:918`
  - **Category:** Theming
  - **Impact:** Small future theme changes require hunting multiple values instead of updating tokens.
  - **Recommendation:** Extract the warm/cool tint pairs and limits-panel background into semantic theme tokens.
  - **Suggested command:** `/impeccable document`

- **[P3] The page retains an eyebrow/kicker treatment in the incumbent system**
  - **Location:** `src/app/page.tsx:25-27`, `src/app/globals.css`
  - **Category:** Implementation Integrity
  - **Impact:** It is a small, low-specificity label rather than a harmful usability issue.
  - **Recommendation:** Preserve if it is an established site identity; otherwise let the headline carry the institution name and remove the redundant label.
  - **Suggested command:** `/impeccable typeset`

## Positive Findings

- Axe WCAG A/AA checks pass in the tested desktop and 360px states.
- Controls are at least 44px tall, font inputs remain at least 16px, and the mobile layout has no horizontal overflow.
- The county map has a keyboard path and an equivalent table.
- Suppressed values remain explicit, never become zero, and trend-break and preliminary-year states are visually and semantically represented.
- Per-1,000 and per-100,000 denominators remain separated in copy, scales and chart data.
- The static build and 53 Playwright checks pass; there is one desktop-only label test intentionally skipped on mobile.
- The detector found no false-positive accessibility or performance failures in context.

## Patterns and Systemic Issues

- Decorative visual habits are concentrated in the layout rather than repeated throughout components.
- The core token system is usable and the component CSS is otherwise restrained.
- Theme metadata and page metadata should be checked together whenever the palette is revised.

## Recommended Actions

1. **P2 `/impeccable distill`**: remove the whole-page grid and simplify the visual field.
2. **P2 `/impeccable layout`**: replace decorative stat and limits-panel accents with hierarchy based on spacing, separators and type.
3. **P2 `/impeccable polish`**: align browser metadata with the supported light theme.
4. **P3 `/impeccable document`**: document the semantic palette and extract remaining hard-coded surfaces.
5. **P3 `/impeccable typeset`**: review the incumbent heading/eyebrow system only if the typography pass is undertaken.

After fixes, re-run `/impeccable audit` to verify the implementation-integrity and theming scores improve.
