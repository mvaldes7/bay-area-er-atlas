# Mission and roadmap review

Reviewed Nov 27, 2026.

## Recommended public mission

**How does emergency care use differ across Bay Area counties, and what questions do those differences raise?**

The product should compare ER use, payer mix, preventable hospitalizations, departures before treatment, and hospital context while stating clearly what each measure can and cannot show.

## Why this framing

The public datasets provide utilization, payer, disposition, and hospitalization signals. They do not show individual reasons for ER visits, primary-care access at the person level, wait times, or a direct "preventable ER visit" count.

The revised mission should therefore:

- Identify patterns worth further investigation without treating correlation as cause.
- Keep resident-based county figures separate from hospital-location figures.
- End with evidence-led questions for policymakers and data-backed facts for residents.
- Avoid presenting "where to go instead" guidance until clinic supply is sourced and clinically reviewed.

## What is already built

- Static Next.js site with county and measure selection.
- Interactive, keyboard-accessible county map and table alternative.
- ER, payer, disposition, and preventable-hospitalization measures.
- Trend breaks, suppression handling, denominator labels, and preliminary-data warnings.
- Reproducible data pipeline, unit and end-to-end tests, and CI-oriented data checks.

## Recommended next sequence

1. Approve the public mission and lead story: county comparison or the ER/PQI contrast.
2. Complete the Bay Area/California trend and methods/takeaways surfaces.
3. Complete payer mix and preventable-hospitalization chapters using the existing pipeline.
4. Keep the data-quality and accessibility work in the MVP.
5. Add acute/chronic, condition, and hospital-context features only after the core narrative is coherent.
6. Add clinic and "where to go instead" features only after sources and clinical review are in place.

## Launch dependencies

- CHHS license should be confirmed before launch.
- Mike must approve creating the Cloudflare Pages project.
- The county-comparison or ER/PQI lead-story choice should be resolved before the final narrative is written.
