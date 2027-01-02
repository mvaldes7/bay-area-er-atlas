"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  type Atlas,
  type Selection,
  completenessInfo,
  describeBreak,
  formatCount,
  formatSignedCount,
  formatValue,
  getCell,
  getMeasure,
  getPayerReconciliation,
  inlineLabel,
  isDisplayEligible,
  isRankEligible,
  missingText,
  nearestYear,
  ordinal,
  parseSelection,
  partialYearFor,
  rankCounties,
  selectionToSearch,
  suppressedDenominatorNote,
  yearSuffix,
} from "@/lib/atlas";
import type { ProjectedCounty } from "@/lib/geo";
import { navigate, useLocationSearch } from "@/lib/location";
import { colorFor, measureBins } from "@/lib/scale";
import { CountyMap, type MapCountyState } from "./CountyMap";
import { TrendChart } from "./TrendChart";

interface Props {
  atlas: Atlas;
  map: { width: number; height: number; counties: ProjectedCounty[] };
}

export function AtlasExplorer({ atlas, map }: Props) {
  const search = useLocationSearch();
  const sel = useMemo(() => parseSelection(atlas, search), [atlas, search]);
  const [announcement, setAnnouncement] = useState("");
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const returnFocus = useRef<Element | null>(null);
  const pendingFocus = useRef<"detail" | "return" | null>(null);

  const measure = getMeasure(atlas, sel.measure);
  const bins = useMemo(() => measureBins(atlas, measure.id, measure.scaleGroup), [atlas, measure]);
  const { rows, rankOf, rankedCount } = rankCounties(atlas, measure.id, sel.year);
  const prelim = measure.preliminaryYears.includes(sel.year);
  const partial = partialYearFor(measure, sel.year);
  const yearLabel = `${sel.year}${yearSuffix(measure, sel.year)}`;
  const county = atlas.counties.find((c) => c.slug === sel.county) ?? null;
  const breakNote = describeBreak(measure.breaks, sel.year);

  // Invalid or non-canonical params (for example ?year=1900&measure=bogus)
  // resolve to the default view; clean the address bar to match.
  useEffect(() => {
    // During hydration `search` is the server snapshot (""); only act once it
    // reflects the real address bar, or a valid deep link would be wiped.
    if (search !== window.location.search) return;
    const canonical = selectionToSearch(atlas, sel);
    if (canonical !== search) navigate(canonical, "replace");
  }, [atlas, sel, search]);

  useEffect(() => {
    if (pendingFocus.current === "detail" && county) {
      detailHeading.current?.focus();
    } else if (pendingFocus.current === "return") {
      const el = returnFocus.current;
      if (el instanceof HTMLElement || el instanceof SVGElement) el.focus();
    }
    pendingFocus.current = null;
  }, [county]);

  const update = (next: Selection, mode: "push" | "replace") => navigate(selectionToSearch(atlas, next), mode);

  const selectCounty = (slug: string, origin: Element | null, moveFocus = true) => {
    returnFocus.current = origin;
    pendingFocus.current = moveFocus ? "detail" : null;
    update({ ...sel, county: slug }, "push");
  };

  const closeDetail = () => {
    pendingFocus.current = "return";
    update({ ...sel, county: null }, "push");
  };

  const changeMeasure = (id: string) => {
    const next = getMeasure(atlas, id);
    const year = nearestYear(next.years, sel.year);
    setAnnouncement(
      year !== sel.year
        ? `${sel.year} is not available for ${inlineLabel(next.shortLabel)}. Showing ${year}.`
        : `Showing ${inlineLabel(next.shortLabel)} for ${year}.`,
    );
    update({ ...sel, measure: id, year }, "replace");
  };

  const changeYear = (year: number) => {
    setAnnouncement(`Showing ${year}.`);
    update({ ...sel, year }, "replace");
  };

  const bayCell = getCell(atlas, measure.id, "bay-area", sel.year);
  const bayInfo = completenessInfo(bayCell);

  const states: Record<string, MapCountyState> = {};
  for (const { county: c, cell } of rows) {
    const eligible = isDisplayEligible(cell);
    const info = completenessInfo(cell);
    const valueText = eligible ? formatValue(cell!.value, measure) : info?.tone === "partial" ? "Partial" : missingText(cell);
    const statusLabel = info
      ? info.withheld
        ? `${info.label} coverage, rate withheld (<95% threshold)`
        : `${info.label} coverage`
      : null;
    states[c.slug] = {
      slug: c.slug,
      fill: eligible ? colorFor(cell!.value, bins) : null,
      valueText,
      accessibleLabel: `${c.name}: ${valueText}${eligible ? ` ${measure.unit}` : ""}${statusLabel ? `, ${statusLabel}` : ""}, ${yearLabel}. Show details.`,
    };
  }

  const sortedRows = [...rows].sort((a, b) => {
    const ra = rankOf.get(a.county.slug) ?? 99;
    const rb = rankOf.get(b.county.slug) ?? 99;
    return ra - rb || a.county.name.localeCompare(b.county.name);
  });

  return (
    <section id="explorer" className="explorer" aria-labelledby="explorer-title">
      <div className="section-head">
        <h2 id="explorer-title">Compare the nine counties</h2>
        <p className="lede-sm">Pick a measure and a year, then select a county to see its trend.</p>
      </div>

      <form className="controls" onSubmit={(e) => e.preventDefault()} aria-label="Map filters">
        <div className="field field-wide">
          <label htmlFor="measure">Measure</label>
          <select id="measure" name="measure" value={measure.id} onChange={(e) => changeMeasure(e.target.value)}>
            {atlas.measures.map((m) => (
              <option key={m.id} value={m.id}>
                {m.shortLabel} ({m.unit})
              </option>
            ))}
          </select>
        </div>
        <div className="field field-narrow">
          <label htmlFor="year">Year</label>
          <select id="year" name="year" value={sel.year} onChange={(e) => changeYear(Number(e.target.value))}>
            {[...measure.years].reverse().map((y) => (
              <option key={y} value={y}>
                {y}
                {yearSuffix(measure, y)}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="county">County</label>
          <select
            id="county"
            name="county"
            value={sel.county ?? ""}
            onChange={(e) =>
              e.target.value ? selectCounty(e.target.value, e.target, false) : update({ ...sel, county: null }, "push")
            }
          >
            <option value="">All counties</option>
            {atlas.counties.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </form>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      <div className="explorer-grid">
        <div className="map-card">
          <div className="map-head">
            <p className="measure-title">{measure.label}</p>
            <p className="measure-sub">
              <span className="tabular">{sel.year}</span>
              {prelim ? <span className="badge">Preliminary</span> : null}
              {partial ? <span className="badge">{partial.label}</span> : null}
            </p>
          </div>
          {bayInfo ? (
            <p className="fine completeness-line" data-testid="map-completeness">
              <span className={`completeness-pill completeness-${bayInfo.tone}`}>
                Bay Area: {bayInfo.label}
              </span>
              {bayInfo.coverageText ? <span>{bayInfo.coverageText}</span> : null}
              {bayInfo.withheld ? <span>Below 95% threshold; rate withheld.</span> : null}
            </p>
          ) : null}
          {partial ? (
            <p className="fine partial-note" data-testid="map-partial-note">
              {partial.note}
            </p>
          ) : null}
          {breakNote ? (
            <p className="break-note" data-testid="map-break-note" data-near-break={breakNote.near ? "true" : "false"}>
              <span className="badge badge-break">Trend break {breakNote.span}</span>
              <span>{breakNote.text}</span>
              {breakNote.detail ? (
                <span className="break-detail" data-testid="map-break-detail">
                  {breakNote.detail}
                </span>
              ) : null}
            </p>
          ) : null}
          <CountyMap
            width={map.width}
            height={map.height}
            counties={map.counties}
            states={states}
            selected={sel.county}
            title={`Map of ${measure.label}, ${yearLabel}`}
            onSelect={selectCounty}
          />
          <p className="map-hint fine" data-testid="map-hint">
            Tap a county for its numbers, or use the <a href="#table-title">table of all counties</a>.
          </p>
          <div className="legend" data-scale-group={measure.scaleGroup} role="group" aria-labelledby="legend-label">
            <span className="sr-only" id="legend-label">
              Map legend
            </span>
            <p className="legend-title">
              {measure.unit}
              <span className="legend-den">Denominator: {measure.denominator}</span>
            </p>
            <ul>
              {bins.map((b) => (
                <li key={b.color}>
                  <span className="swatch" style={{ background: b.color }} aria-hidden="true" />
                  <span className="tabular">
                    {formatValue(b.min, measure)} to {formatValue(b.max, measure)}
                  </span>
                </li>
              ))}
              <li>
                <span className="swatch swatch-hatch" aria-hidden="true" />
                Suppressed, partial (&lt;95%), or no data
              </li>
            </ul>
            {measure.breaks.length > 0 ? (
              <p className="fine" data-testid="legend-note">
                Color bins pool every year of this measure, including years on both sides of a trend break, so colors
                are a rough guide. Compare exact numbers only within the same side of a break.
              </p>
            ) : (
              <p className="fine" data-testid="legend-note">
                Color bins pool every year of this measure, so the same color means the same range in every year.
              </p>
            )}
          </div>
        </div>

        <div className="detail-card" aria-live="off">
          {county ? (
            <CountyDetail
              atlas={atlas}
              sel={sel}
              countySlug={county.slug}
              headingRef={detailHeading}
              onClose={closeDetail}
              rank={rankOf.get(county.slug)}
              rankedCount={rankedCount}
            />
          ) : (
            <div className="detail-empty">
              <h3>Select a county</h3>
              <p>
                Choose a county on the map, in the list, or in the table to see how it compares with the Bay Area and
                California, and how it changed over time.
              </p>
              <p className="fine">Start with the two counties at either end of the range:</p>
              <div className="quick-picks">
                {["solano", "san-francisco"].map((slug) => {
                  const c = atlas.counties.find((x) => x.slug === slug)!;
                  return (
                    <button key={slug} type="button" className="btn" onClick={(e) => selectCounty(slug, e.currentTarget)}>
                      {c.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="table-card">
        <h3 id="table-title">
          All counties: {inlineLabel(measure.shortLabel)}, {yearLabel}
        </h3>
        {partial ? (
          <p className="fine partial-note" data-testid="table-partial-note">
            {partial.note}
          </p>
        ) : null}
        <div className="table-scroll">
          <table aria-labelledby="table-title" data-testid="county-table">
            <thead>
              <tr>
                <th scope="col">County</th>
                <th scope="col" className="num">
                  {measure.unit}
                </th>
                <th scope="col">Coverage</th>
                <th scope="col" className="num">
                  Rank
                </th>
                <th scope="col" className="num">
                  vs Bay Area
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedRows.map(({ county: c, cell }) => {
                const eligible = isDisplayEligible(cell);
                const info = completenessInfo(cell);
                const canDiff = eligible && isDisplayEligible(bayCell);
                const diff = canDiff ? cell!.value! - bayCell!.value! : null;
                return (
                  <tr key={c.slug} data-selected={sel.county === c.slug ? "true" : undefined}>
                    <th scope="row">
                      <button
                        type="button"
                        className="row-btn"
                        aria-pressed={sel.county === c.slug}
                        onClick={(e) => selectCounty(c.slug, e.currentTarget)}
                      >
                        {c.name}
                      </button>
                    </th>
                    <td className="num" data-testid={`value-${c.slug}`}>
                      {eligible ? (
                        formatValue(cell!.value, measure)
                      ) : (
                        <span className="suppressed">
                          {info?.tone === "partial" ? "Partial (<95%)" : missingText(cell)}
                        </span>
                      )}
                    </td>
                    <td data-testid={`coverage-${c.slug}`}>
                      {info ? (
                        <span className={`completeness-pill completeness-${info.tone}`}>
                          {info.label}
                        </span>
                      ) : (
                        <span className="fine-inline">–</span>
                      )}
                    </td>
                    <td className="num" data-testid={`rank-${c.slug}`}>
                      {rankOf.get(c.slug) ?? "–"}
                    </td>
                    <td className="num" data-testid={`diff-${c.slug}`}>
                      {diff === null ? "–" : `${diff > 0 ? "+" : diff < 0 ? "−" : ""}${formatValue(Math.abs(diff), measure)}`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="fine" data-testid="table-footer">
          {isDisplayEligible(bayCell)
            ? `Bay Area: ${formatValue(bayCell!.value, measure)} ${measure.unit}${bayInfo ? ` (${bayInfo.label})` : ""}. `
            : bayInfo?.tone === "partial"
              ? `Bay Area: Rate withheld (below 95% coverage; ${formatCount(bayCell!.numerator)} of ${formatCount(bayCell!.denominator)} reported encounters). `
              : "No Bay Area total is published for this measure. "}
          {suppressedDenominatorNote(bayCell, "The Bay Area total")
            ? `${suppressedDenominatorNote(bayCell, "The Bay Area total")} `
            : ""}
          {(() => {
            const bayRecon = measure.id === "medi_cal_share" ? getPayerReconciliation(atlas, "bay-area", sel.year) : null;
            if (!bayRecon || bayRecon.difference === 0) return null;
            return `Payer reconciliation: sex file ${formatCount(bayRecon.sexTotal)} visits vs reported payer ${formatCount(bayRecon.payerTotal)} encounters (difference ${formatSignedCount(bayRecon.difference)}, ${bayRecon.resolutionStatus}). `;
          })()}
          Source: {measure.source}.
        </p>
      </div>
    </section>
  );
}

interface DetailProps {
  atlas: Atlas;
  sel: Selection;
  countySlug: string;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  onClose: () => void;
  rank: number | undefined;
  rankedCount: number;
}

function CountyDetail({ atlas, sel, countySlug, headingRef, onClose, rank, rankedCount }: DetailProps) {
  const county = atlas.counties.find((c) => c.slug === countySlug)!;
  const measure = getMeasure(atlas, sel.measure);
  const cell = getCell(atlas, measure.id, county.slug, sel.year);
  const eligible = isDisplayEligible(cell);
  const info = completenessInfo(cell);
  const rankOk = isRankEligible(cell) && rank !== undefined;
  const prelim = measure.preliminaryYears.includes(sel.year);
  const partial = partialYearFor(measure, sel.year);

  return (
    <div className="detail" data-testid="county-detail">
      <div className="detail-top">
        <h3 ref={headingRef} tabIndex={-1} id="detail-title">
          {county.name} County
        </h3>
        <button type="button" className="btn btn-quiet" onClick={onClose}>
          Back to all counties
        </button>
      </div>

      <div className="big-stat">
        {eligible ? (
          <p className="big-value tabular" data-testid="detail-value">
            {formatValue(cell!.value, measure)}
          </p>
        ) : (
          <p className="big-value big-missing" data-testid="detail-value">
            {info?.tone === "partial" ? "Rate withheld" : missingText(cell)}
          </p>
        )}
        <p className="big-unit">
          {measure.unit}, {sel.year}
          {prelim ? <span className="badge">Preliminary</span> : null}
          {partial ? <span className="badge">{partial.label}</span> : null}
        </p>
        {info ? (
          <p className="fine completeness-line" data-testid="detail-completeness">
            <span className={`completeness-pill completeness-${info.tone}`}>{info.label}</span>
            {info.coverageText ? <span>{info.coverageText}</span> : null}
          </p>
        ) : null}
        {info?.withheld && cell?.numerator !== null && cell?.numerator !== undefined && cell?.denominator !== null && cell?.denominator !== undefined ? (
          <p className="fine" data-testid="detail-reported-counts">
            Reported counts: {formatCount(cell.numerator)} / {formatCount(cell.denominator)} (below 95% coverage threshold; no estimate shown).
          </p>
        ) : null}
        {partial ? (
          <p className="fine partial-note" data-testid="detail-partial-note">
            {partial.note}
          </p>
        ) : null}
        {cell?.suppressed?.inferred ? (
          <p className="fine" data-testid="detail-inferred-note">
            HCAI did not publish the count for this year (fewer than 11). The source file still prints a rate but gives
            no annotation code, so this site treats the cell as suppressed (code {cell.suppressed.code}, inferred) and
            shows no rate. It is not zero.
          </p>
        ) : cell?.suppressed ? (
          <p className="fine">
            HCAI hid this number to protect privacy (annotation code {cell.suppressed.code}:{" "}
            {cell.suppressed.description.toLowerCase()}). It is not zero.
          </p>
        ) : null}
        {rankOk ? (
          <p className="rank" data-testid="detail-rank">
            {rank === 1
              ? `Highest of ${rankedCount} counties`
              : rank === rankedCount
                ? `Lowest of ${rankedCount} counties`
                : `${ordinal(rank)} highest of ${rankedCount} counties`}
          </p>
        ) : info?.tone === "partial" ? (
          <p className="rank rank-withheld" data-testid="detail-rank">
            Unranked (below 95% coverage)
          </p>
        ) : null}
      </div>

      <dl className="compare">
        {measure.comparison.map((c) => {
          const cc = getCell(atlas, measure.id, c.id, sel.year);
          const ccEligible = isDisplayEligible(cc);
          const ccInfo = completenessInfo(cc);
          const ccNote = suppressedDenominatorNote(cc, `The ${c.label} figure`);
          const ccRecon = measure.id === "medi_cal_share" ? getPayerReconciliation(atlas, c.id, sel.year) : null;
          return (
            <div key={c.id}>
              <dt>{c.label}</dt>
              <dd className="tabular" data-testid={`compare-value-${c.id}`}>
                {ccEligible ? formatValue(cc!.value, measure) : ccInfo?.tone === "partial" ? "Rate withheld" : missingText(cc)}
              </dd>
              {ccInfo ? (
                <dd className="compare-note" data-testid={`compare-completeness-${c.id}`}>
                  <span className={`completeness-pill completeness-${ccInfo.tone}`}>{ccInfo.label}</span>
                  {ccInfo.coverageText ? ` ${ccInfo.coverageText}` : ""}
                  {ccInfo.withheld && cc?.numerator !== null && cc?.numerator !== undefined && cc?.denominator !== null && cc?.denominator !== undefined
                    ? ` · Reported: ${formatCount(cc.numerator)} / ${formatCount(cc.denominator)}`
                    : ""}
                </dd>
              ) : null}
              {ccRecon && ccRecon.difference !== 0 ? (
                <dd className="compare-note" data-testid={`compare-reconciliation-${c.id}`}>
                  Sex file: {formatCount(ccRecon.sexTotal)} vs Payer: {formatCount(ccRecon.payerTotal)} (
                  {formatSignedCount(ccRecon.difference)},{" "}
                  {ccRecon.resolutionStatus === "unresolved" ? "Unresolved" : ccRecon.resolutionStatus})
                </dd>
              ) : null}
              {ccNote ? (
                <dd className="compare-note" data-testid={`compare-note-${c.id}`}>
                  {ccNote}
                </dd>
              ) : null}
            </div>
          );
        })}
      </dl>
      {(() => {
        const countyRecon = measure.id === "medi_cal_share" ? getPayerReconciliation(atlas, county.slug, sel.year) : null;
        if (!countyRecon || countyRecon.difference === 0) return null;
        return (
          <p className="fine completeness-line" data-testid="detail-reconciliation">
            <span className="completeness-pill completeness-partial">
              {countyRecon.resolutionStatus === "unresolved" ? "Unresolved discrepancy" : countyRecon.resolutionStatus}
            </span>
            <span>
              Sex file: {formatCount(countyRecon.sexTotal)} visits · Reported payer: {formatCount(countyRecon.payerTotal)}{" "}
              encounters (difference {formatSignedCount(countyRecon.difference)})
            </span>
          </p>
        );
      })()}
      <p className="fine">
        Denominator: {measure.denominator}.{" "}
        {suppressedDenominatorNote(cell, `The ${county.name} figure`) ?? ""}
      </p>

      <TrendChart atlas={atlas} measure={measure} county={county} selectedYear={sel.year} />

      <h4>Other signals for {county.name}</h4>
      <p className="fine">Each measure has its own unit and denominator, so they are listed, not charted together.</p>
      <ul className="signals">
        {atlas.measures
          .filter((m) => m.id !== measure.id)
          .map((m) => {
            const y = nearestYear(m.years, sel.year);
            const c = getCell(atlas, m.id, county.slug, y);
            const ok = isDisplayEligible(c);
            const cInfo = completenessInfo(c);
            return (
              <li key={m.id} data-scale-group={m.scaleGroup}>
                <span className="signal-label">{m.shortLabel}</span>
                <span className="signal-value tabular">
                  {ok ? formatValue(c!.value, m) : cInfo?.tone === "partial" ? "Partial (<95%)" : missingText(c)}
                </span>
                <span className="signal-unit">
                  {m.unit}, {y}
                  {yearSuffix(m, y)}
                  {cInfo ? ` · ${cInfo.label}` : ""}
                </span>
              </li>
            );
          })}
      </ul>
      <ul className="notes">
        {measure.notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </div>
  );
}
