import { readFileSync } from "node:fs";
import { join } from "node:path";
import { AtlasExplorer } from "@/components/AtlasExplorer";
import { type Atlas, formatValue, getCell, getMeasure } from "@/lib/atlas";
import { type CountyFeature, projectCounties } from "@/lib/geo";
import { colorFor, measureBins } from "@/lib/scale";
import { ACCESSED, DOF_E2, HCAI_DATASETS, TERMS_URL } from "@/lib/sources";

// Read the pipeline output at build time. The page is prerendered to static HTML.
const readData = (name: string) => JSON.parse(readFileSync(join(process.cwd(), "public", "data", name), "utf8"));
const atlas = readData("atlas.json") as Atlas;
const map = projectCounties((readData("counties.geojson") as { features: CountyFeature[] }).features, 640);

export default function Home() {
  const ed = getMeasure(atlas, "ed_rate");
  const year = ed.defaultYear;
  const v = (area: string) => getCell(atlas, ed.id, area, year)?.value ?? null;
  const solano = v("solano");
  const sf = v("san-francisco");
  const ratio = solano !== null && sf !== null ? solano / sf : null;
  const firstYear = ed.years[0];
  const bayNow = v("bay-area") ?? 0;
  // Only compare within the current population vintage (after the 2019/20 break).
  const vintageBreak = ed.breaks[ed.breaks.length - 1]?.after ?? firstYear - 1;
  const vintageYears = ed.years.filter((y) => y > vintageBreak);
  const low = Math.min(...vintageYears.map((y) => getCell(atlas, ed.id, "bay-area", y)?.value ?? Infinity));
  const lowYear = vintageYears.find((y) => getCell(atlas, ed.id, "bay-area", y)?.value === low);
  const isVintageHigh = vintageYears.every((y) => (getCell(atlas, ed.id, "bay-area", y)?.value ?? 0) <= bayNow);
  const edBins = measureBins(atlas, ed.id, ed.scaleGroup);

  return (
    <>
      <nav className="top-nav" aria-label="Primary">
        <div className="top-nav-inner">
          <a className="top-nav-brand" href="#main">
            Bay Area ER Atlas
          </a>
          <ul className="top-nav-links">
            <li>
              <a href="#explorer">Explorer</a>
            </li>
            <li>
              <a href="#limits">Limits</a>
            </li>
            <li>
              <a href="#sources">Sources</a>
            </li>
          </ul>
        </div>
      </nav>
      <main id="main">
      <header className="hero">
        <div className="hero-copy">
          <p className="eyebrow">California HCAI &middot; {year} preliminary</p>
          <h1>How does emergency care use differ across Bay Area counties?</h1>
          <div className="hero-finding" data-testid="hero-lead-finding">
            <p className="hero-finding-label">Lead finding &middot; {year}</p>
            <p className="lede">
              In {year}, Solano residents made <strong className="tabular">{formatValue(solano, ed)}</strong> ER
              treat-and-release visits per 1,000 people. San Francisco residents made{" "}
              <strong className="tabular">{formatValue(sf, ed)}</strong>. That is{" "}
              {ratio ? `${ratio.toFixed(1)} times` : "far"} as many. Same region, very different patterns.
              The difference raises questions that public data can signal, but not answer on its own.
            </p>
          </div>
          <p className="hero-caveat" data-testid="hero-caveat">
            {year} data and population estimates are preliminary. These counts leave out ER visits that ended in an
            admission to the same hospital.
          </p>
          <div className="hero-actions">
            <a className="pill-btn pill-btn-primary" href="#explorer">
              Explore the data
            </a>
            <a className="pill-btn pill-btn-ghost" href="#limits">
              What this data cannot tell you
            </a>
          </div>
        </div>
        <figure className="hero-artifact" aria-label={`Preview map of ${year} Bay Area ER visit rates per 1,000 residents`}>
          <div className="hero-artifact-head">
            <div>
              <p className="hero-artifact-title">ER visit rate by county</p>
              <p className="hero-artifact-sub">ER visits per 1,000 residents, {year}</p>
            </div>
            <span className="badge">Preliminary</span>
          </div>
          <svg
            className="hero-map-svg"
            viewBox={`0 0 ${map.width} ${map.height}`}
            aria-hidden="true"
            focusable="false"
          >
            {map.counties.map((c) => {
              const val = v(c.slug);
              const fill = colorFor(val, edBins) ?? "#f2f2f3";
              const isHighlighted = c.slug === "solano" || c.slug === "san-francisco";
              return (
                <path
                  key={c.slug}
                  d={c.d}
                  fill={fill}
                  stroke={isHighlighted ? "#17191c" : "#ffffff"}
                  strokeWidth={isHighlighted ? 2.4 : 1.4}
                  strokeLinejoin="round"
                />
              );
            })}
          </svg>
          <figcaption className="hero-artifact-foot">
            <div className="hero-artifact-stats">
              <div>
                <span className="hero-artifact-stat-label">Solano</span>
                <span className="hero-artifact-stat-val tabular">{formatValue(solano, ed)}</span>
              </div>
              <div>
                <span className="hero-artifact-stat-label">San Francisco</span>
                <span className="hero-artifact-stat-val tabular">{formatValue(sf, ed)}</span>
              </div>
            </div>
            <a className="hero-artifact-link" href="#explorer">
              Open interactive map <span aria-hidden="true">&rarr;</span>
            </a>
          </figcaption>
        </figure>
      </header>

      <section className="hook" aria-labelledby="hook-title">
        <h2 id="hook-title" className="sr-only">
          Solano and San Francisco compared
        </h2>
        <div className="hook-grid">
          <div className="stat stat-hi">
            <p className="stat-label">Solano</p>
            <p className="stat-value tabular" data-testid="hook-solano">
              {formatValue(solano, ed)}
            </p>
            <p className="stat-unit">ER visits per 1,000 residents, {year}</p>
          </div>
          <div className="stat stat-lo">
            <p className="stat-label">San Francisco</p>
            <p className="stat-value tabular" data-testid="hook-sf">
              {formatValue(sf, ed)}
            </p>
            <p className="stat-unit">ER visits per 1,000 residents, {year}</p>
          </div>
          <div className="stat">
            <p className="stat-label">Bay Area</p>
            <p className="stat-value tabular">{formatValue(v("bay-area"), ed)}</p>
            <p className="stat-unit">
              {isVintageHigh ? `Highest of ${vintageYears[0]} to ${year} (same population estimates); ` : ""}
              low of {formatValue(low, ed)} in {lowYear}
            </p>
          </div>
          <div className="stat">
            <p className="stat-label">California</p>
            <p className="stat-value tabular">{formatValue(v("california"), ed)}</p>
            <p className="stat-unit">All California residents</p>
          </div>
        </div>
        <p className="fine">
          {year} data and population estimates are preliminary. These counts leave out ER visits that ended in an
          admission to the same hospital. <a href="#limits">What this data cannot tell you</a>
        </p>
      </section>

      <section className="why" aria-labelledby="why-title">
        <h2 id="why-title">What do the differences raise?</h2>
        <p>
          Public data shows signals, not reasons for any one visit or a diagnosis of gaps in care. Use the measures
          below to compare payer mix, departures before treatment, preventable hospitalizations, and ER use across
          counties. Each measure keeps its own unit and denominator, so per-1,000 and per-100,000 numbers are never
          drawn on the same axis or color scale.
        </p>
      </section>

      <section id="how-to-use" className="how-to" aria-labelledby="how-to-title">
        <div className="how-to-head">
          <h2 id="how-to-title">How to use this</h2>
          <p>
            This page compares ER use and related measures across the nine Bay Area counties. It shows signals and
            raises questions. It does not explain why any one visit happened.
          </p>
        </div>
        <div className="how-to-grid">
          <div className="how-to-path" data-testid="how-to-residents">
            <h3>For residents</h3>
            <ul>
              <li>
                Choose your county in <a href="#explorer">Compare the nine counties</a> to see its ER
                treat-and-release visits per 1,000 residents, how that has changed over time, and how it compares with
                other counties, the Bay Area and California.
              </li>
              <li>
                Switch the measure to see your county&rsquo;s Medi-Cal share of visits with a reported payer, how often people left
                against medical advice, and preventable hospitalizations.
              </li>
              <li>
                Read <a href="#limits">what this data cannot tell you</a> before drawing conclusions.
              </li>
            </ul>
            <p className="fine">This page does not give medical advice. In an emergency, call 911.</p>
          </div>
          <div className="how-to-path" data-testid="how-to-county-workers">
            <h3>For people who work in a county</h3>
            <ul>
              <li>
                Compare counties in the map and the table, and follow one county&rsquo;s trend over time. Keep each
                measure&rsquo;s unit and denominator in view, and read across trend breaks with care.
              </li>
              <li>
                Medi-Cal share is context about who used the ER. It does not explain why a county&rsquo;s ER rate
                differs.
              </li>
              <li>
                Preventable hospitalization rates are one signal for further questions, not a measure of access to
                care.
              </li>
              <li>
                Treat county differences as questions worth investigating, not as conclusions about causes.
              </li>
            </ul>
          </div>
        </div>
      </section>

      <AtlasExplorer atlas={atlas} map={map} />

      <section id="limits" className="limits" aria-labelledby="limits-title">
        <h2 id="limits-title">What this data cannot tell you</h2>
        <ul>
          <li>
            <strong>Same-hospital admissions are not in the county ER counts.</strong> The county files count
            treat-and-release visits (plus transfers out). Visits that ended in an admission to the same hospital are
            only in hospital-level files, so these rates understate total ER use.
          </li>
          <li>
            <strong>There is no public ER wait-time data.</strong> No public table of wait, door-to-provider, or
            boarding times exists, so this page cannot say whether crowding explains anything, including why people
            leave.
          </li>
          <li>
            <strong>ER rates are crude, not age-adjusted.</strong> They are not adjusted for age or illness burden, and
            the county ER files have no age field, so a county with an older population can differ for that reason
            alone.
          </li>
          <li>
            <strong>Small numbers are hidden.</strong> HCAI suppresses small cells to protect privacy. They show as
            &ldquo;Suppressed&rdquo; here, never as zero.
          </li>
          <li>
            <strong>2025 is preliminary.</strong> Both the 2025 HCAI files and the 2025 population estimate may be
            revised.
          </li>
          <li>
            <strong>Trend breaks.</strong> Population estimates change vintage between 2019 and 2020. Preventable
            hospitalization coding changes from ICD-9 to ICD-10 between 2015 and 2016, and risk adjustment changes
            with it: through 2015 the reference is 2010 (age and sex); from 2016 it is the AHRQ State Inpatient
            Database for 2020, 2021 or 2022, depending on the release, adjusted for age, sex and poverty. HCAI
            cautions against comparing rates across software versions. Charts break the line at both.
          </li>
          <li>
            <strong>2015 preventable hospitalizations cover only January to September (Q1&ndash;Q3).</strong> HCAI
            labels its ICD-9-era files 2005&ndash;2015 Q3, so 2015 is not a full year.
          </li>
          <li>
            <strong>Some Marin and Napa asthma cells have no published count.</strong> Where HCAI left the count
            blank but still printed a rate (2005 to 2015), this page treats the cell as suppressed and shows no rate.
          </li>
          <li>
            <strong>Preventable hospitalizations are admissions, not ER visits,</strong> and use adults at risk as the
            denominator, not total residents.
          </li>
          <li>This page does not give medical advice. In an emergency, call 911.</li>
        </ul>
      </section>

      <section id="research" className="research" aria-labelledby="research-title">
        <h2 id="research-title">What the research says</h2>
        <p className="research-intro">
          These are findings from published research on the kinds of measures this atlas uses. Many of the studies
          measure something slightly different, such as hospital admission rates, individual visits or single sites,
          rather than county ER treat-and-release rates.
        </p>
        <ul>
          <li data-testid="research-pqi">
            <strong>Preventable hospitalization rates are a contested proxy, so this atlas calls them a signal.</strong>{" "}
            Across six states, admission rates for these conditions were lower where more primary care physicians were
            available and higher with poverty, minority share and older age (Basu and colleagues,{" "}
            <a href="https://doi.org/10.1080/19371918.2013.776316">doi:10.1080/19371918.2013.776316</a>). In Cook
            County, Illinois, the authors argued that these rates mirror general illness burden (Feinglass and Reyes, a
            preprint that has not been peer reviewed,{" "}
            <a href="https://doi.org/10.21203/rs.3.rs-131593/v1">doi:10.21203/rs.3.rs-131593/v1</a>).
          </li>
          <li data-testid="research-primary-care">
            <strong>The evidence on primary care and ER use is mixed.</strong> In 58 California counties, a higher
            density of federally qualified health centers went with lower ER use among uninsured adults, but not among
            Medicaid-insured adults (Nath and colleagues,{" "}
            <a href="https://doi.org/10.1111/acem.13494">doi:10.1111/acem.13494</a>). Counties with worse new-patient
            access for Medi-Cal patients had more ER visits per Medi-Cal enrollee (Melnikow and colleagues,{" "}
            <a href="https://doi.org/10.1370/afm.2502">doi:10.1370/afm.2502</a>). A high Medi-Cal share is context, not
            an explanation of a county&rsquo;s ER rate.
          </li>
          <li data-testid="research-avoidable">
            <strong>There is no single share of ER visits that is potentially avoidable.</strong> A systematic review
            of 26 US studies found no two used the same definition, and published estimates vary widely depending on
            the method (Uscher-Pines and colleagues,{" "}
            <a href="https://pubmed.ncbi.nlm.nih.gov/23379744/">PMID 23379744</a>). This atlas shows no such number.
          </li>
          <li data-testid="research-counties">
            <strong>County comparisons need caveats.</strong> Among Medicare beneficiaries, county ER admission rates
            differed two-fold between the lowest and highest quintiles even after risk adjustment (Caines and
            colleagues,{" "}
            <a href="https://doi.org/10.1016/j.annemergmed.2016.03.019">doi:10.1016/j.annemergmed.2016.03.019</a>), and
            the predictors of those rates differed from county to county (
            <a href="https://doi.org/10.1016/j.ajem.2018.08.060">doi:10.1016/j.ajem.2018.08.060</a>). County-level data
            cannot show differences inside a county, and the ER rates here are crude, not age-adjusted.
          </li>
        </ul>
        <p className="fine" data-testid="research-note">
          This is a literature summary based on published abstracts and papers. It has not been reviewed by a clinician
          or epidemiologist, and it is not medical advice.
        </p>
      </section>

      <section className="notes-section" aria-labelledby="notes-title">
        <h2 id="notes-title">Data notes</h2>
        <ul>
          {atlas.dataIssues.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      </section>

      <footer id="sources" className="footer">
        <h2>Sources</h2>
        <ul>
          <li>
            California Department of Health Care Access and Information (HCAI), via the{" "}
            <a href="https://data.chhs.ca.gov/">CalHHS Open Data Portal</a>:
            <ul className="sources-sub">
              {HCAI_DATASETS.map((d) => (
                <li key={d.id}>
                  <cite>
                    <a href={d.url}>{d.title}</a>
                  </cite>
                  . HCAI. {d.updated ? `Portal last updated ${d.updated}. ` : ""}Accessed {ACCESSED}.
                  {d.preferred ? <> Preferred citation: &ldquo;{d.preferred}&rdquo;</> : null}
                  {d.note ? <> {d.note}</> : null}
                </li>
              ))}
            </ul>
          </li>
          <li>
            California Department of Finance, <a href={DOF_E2.url}>E-2 county population estimates</a>:{" "}
            &ldquo;{DOF_E2.citation}&rdquo; Accessed {ACCESSED}. The 2010 to 2019 years come from the E-2 revised
            2010&ndash;2019 workbook on the same page.
          </li>
          <li>
            County boundaries: U.S. Census Bureau, 2023 cartographic boundary file (1:500,000), public domain,
            simplified.
          </li>
        </ul>
        <p className="terms" data-testid="data-terms">
          <strong>About these data.</strong> The data were processed, combined and analyzed for this site, so they have
          been modified from the originals and are not official government data. Analyses, interpretations and
          conclusions are this site&rsquo;s own and should not be attributed to HCAI, the California Health and Human
          Services Agency or the Department of Finance. HCAI data are provided as is, with no warranty, under the{" "}
          <a href={TERMS_URL}>CalHHS Open Data Portal Terms of Use</a>.
        </p>
        <p className="fine">
          Download the data behind this page: <a href="data/atlas.json">atlas.json</a> and{" "}
          <a href="data/counties.geojson">counties.geojson</a>. Code is MIT licensed; the data keep their sources&rsquo;
          terms.
        </p>
      </footer>
      </main>
    </>
  );
}
