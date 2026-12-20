"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  type Atlas,
  type Selection,
  describeBreak,
  formatValue,
  getCell,
  getMeasure,
  inlineLabel,
  missingText,
  nearestYear,
  ordinal,
  parseSelection,
  partialYearFor,
  rankCounties,
  selectionToSearch,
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

  const states: Record<string, MapCountyState> = {};
  for (const { county: c, cell } of rows) {
    const has = cell?.value !== null && cell?.value !== undefined;
    const valueText = has ? formatValue(cell!.value, measure) : missingText(cell);
    states[c.slug] = {
      slug: c.slug,
      fill: has ? colorFor(cell!.value, bins) : null,
      valueText,
      accessibleLabel: `${c.name}: ${valueText}${has ? ` ${measure.unit}` : ""}, ${yearLabel}. Show details.`,
    };
  }

  const sortedRows = [...rows].sort((a, b) => {
    const ra = rankOf.get(a.county.slug) ?? 99;
    const rb = rankOf.get(b.county.slug) ?? 99;
    return ra - rb || a.county.name.localeCompare(b.county.name);
  });
  const bayCell = getCell(atlas, measure.id, "bay-area", sel.year);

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
                Suppressed or no data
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
                const has = cell?.value !== null && cell?.value !== undefined;
                const diff =
                  has && bayCell?.value !== null && bayCell?.value !== undefined ? cell!.value! - bayCell.value : null;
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
                      {has ? formatValue(cell!.value, measure) : <span className="suppressed">{missingText(cell)}</span>}
                    </td>
                    <td className="num">{rankOf.get(c.slug) ?? "–"}</td>
                    <td className="num">
                      {diff === null ? "–" : `${diff > 0 ? "+" : diff < 0 ? "−" : ""}${formatValue(Math.abs(diff), measure)}`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="fine">
          {bayCell?.value !== null && bayCell?.value !== undefined
            ? `Bay Area: ${formatValue(bayCell.value, measure)} ${measure.unit}. `
            : "No Bay Area total is published for this measure. "}
          {bayCell?.denominatorSuppressedCells ? `${suppressedNote(bayCell.denominatorSuppressedCells, "The Bay Area total")} ` : ""}
          Source: {measure.source}.
        </p>
      </div>
    </section>
  );
}

/** Plain-language note for suppressed cells left out of a denominator. */
function suppressedNote(n: number, subject: string): string {
  return `${subject} leaves out ${n} hidden small ${n === 1 ? "count" : "counts"} from its denominator, so it may be slightly off.`;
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
  const has = cell?.value !== null && cell?.value !== undefined;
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
        {has ? (
          <p className="big-value tabular" data-testid="detail-value">
            {formatValue(cell!.value, measure)}
          </p>
        ) : (
          <p className="big-value big-missing" data-testid="detail-value">
            {missingText(cell)}
          </p>
        )}
        <p className="big-unit">
          {measure.unit}, {sel.year}
          {prelim ? <span className="badge">Preliminary</span> : null}
          {partial ? <span className="badge">{partial.label}</span> : null}
        </p>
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
        {has && rank ? (
          <p className="rank">
            {rank === 1
              ? `Highest of ${rankedCount} counties`
              : rank === rankedCount
                ? `Lowest of ${rankedCount} counties`
                : `${ordinal(rank)} highest of ${rankedCount} counties`}
          </p>
        ) : null}
      </div>

      <dl className="compare">
        {measure.comparison.map((c) => {
          const cc = getCell(atlas, measure.id, c.id, sel.year);
          return (
            <div key={c.id}>
              <dt>{c.label}</dt>
              <dd className="tabular">
                {cc?.value !== null && cc?.value !== undefined ? formatValue(cc.value, measure) : missingText(cc)}
              </dd>
              {cc?.denominatorSuppressedCells ? (
                <dd className="compare-note" data-testid={`compare-note-${c.id}`}>
                  {suppressedNote(cc.denominatorSuppressedCells, `The ${c.label} figure`)}
                </dd>
              ) : null}
            </div>
          );
        })}
      </dl>
      <p className="fine">
        Denominator: {measure.denominator}.{" "}
        {cell?.denominatorSuppressedCells ? suppressedNote(cell.denominatorSuppressedCells, `The ${county.name} figure`) : ""}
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
            const ok = c?.value !== null && c?.value !== undefined;
            return (
              <li key={m.id} data-scale-group={m.scaleGroup}>
                <span className="signal-label">{m.shortLabel}</span>
                <span className="signal-value tabular">{ok ? formatValue(c!.value, m) : missingText(c)}</span>
                <span className="signal-unit">
                  {m.unit}, {y}
                  {yearSuffix(m, y)}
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
