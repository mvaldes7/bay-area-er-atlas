"use client";

import { useEffect, useRef, useState } from "react";
import type { Atlas, MeasureMeta } from "@/lib/atlas";
import { completenessInfo, formatValue, getCell, isDisplayEligible, missingText, yearSuffix } from "@/lib/atlas";

interface Props {
  atlas: Atlas;
  measure: MeasureMeta;
  county: { slug: string; name: string };
  selectedYear: number;
}

/** Default drawing width before the container is measured (static HTML). */
const DEFAULT_W = 560;
const MIN_W = 280;
const H = 250;
// Text is drawn at 12 user units. The viewBox width tracks the rendered width,
// so 1 unit = 1 CSS pixel and labels stay 12px on phones instead of shrinking.
const M = { top: 44, right: 16, bottom: 30, left: 52 };

/** Keep x-axis ticks at least `gap` pixels apart, always keeping the last one. */
export function spacedTicks(years: number[], x: (y: number) => number, gap = 44): number[] {
  const out: number[] = [];
  const last = years[years.length - 1];
  for (const y of years) {
    if (out.length && x(y) - x(out[out.length - 1]) < gap) continue;
    if (y !== last && x(last) - x(y) < gap) continue;
    out.push(y);
  }
  return out;
}

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = Math.round(entries[0].contentRect.width);
      if (w > 0) setWidth(Math.max(MIN_W, w));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const mag = 10 ** Math.floor(Math.log10(v));
  const n = v / mag;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * mag;
}

/** One measure, one axis. Lines break at trend breaks and at missing years. */
export function TrendChart({ atlas, measure, county, selectedYear }: Props) {
  const [boxRef, measured] = useWidth();
  const W = measured ?? DEFAULT_W;
  const years = measure.years;
  const series = [
    { id: county.slug, label: county.name, className: "line-county" },
    ...measure.comparison.map((c) => ({ id: c.id, label: c.label, className: "line-compare" })),
  ];
  const all = series.flatMap((s) =>
    years.map((y) => {
      const cell = getCell(atlas, measure.id, s.id, y);
      return isDisplayEligible(cell) ? cell!.value : null;
    }),
  );
  const maxVal = niceMax(Math.max(...all.filter((v): v is number => v !== null), 0) * 1.08);
  const x = (y: number) => M.left + ((y - years[0]) / Math.max(1, years[years.length - 1] - years[0])) * (W - M.left - M.right);
  const yPos = (v: number) => M.top + (1 - v / maxVal) * (H - M.top - M.bottom);
  const breakAfter = new Set(measure.breaks.map((b) => b.after));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * maxVal);
  const xTicks = spacedTicks(
    years.filter((y) => y % 5 === 0 || y === years[0] || y === years[years.length - 1]),
    x,
  );

  const segments = (id: string) => {
    const segs: string[] = [];
    let cur: string[] = [];
    years.forEach((yr, i) => {
      const cell = getCell(atlas, measure.id, id, yr);
      const v = isDisplayEligible(cell) ? cell!.value : null;
      if (v === null) {
        if (cur.length) segs.push(cur.join(""));
        cur = [];
        return;
      }
      cur.push(`${cur.length ? "L" : "M"}${x(yr).toFixed(1)} ${yPos(v).toFixed(1)}`);
      if (breakAfter.has(yr) || i === years.length - 1) {
        segs.push(cur.join(""));
        cur = [];
      }
    });
    return segs.filter((s) => s.includes("L") || s.startsWith("M"));
  };

  const countyCells = years.map((yr) => ({ yr, cell: getCell(atlas, measure.id, county.slug, yr) }));
  const hasSuppressed = countyCells.some(({ cell }) => !!cell?.suppressed);
  const hasPartialPoint = countyCells.some(({ cell }) => isDisplayEligible(cell) && cell?.completeness?.status === "partial");
  const hasWithheldPartial = countyCells.some(
    ({ cell }) => !isDisplayEligible(cell) && !cell?.suppressed && cell?.completeness?.status === "partial",
  );

  return (
    <figure className="trend" data-scale-group={measure.scaleGroup}>
      <figcaption className="trend-caption">
        {measure.label}, {years[0]} to {years[years.length - 1]}
      </figcaption>
      <div ref={boxRef} className="trend-box">
      <svg viewBox={`0 0 ${W} ${H}`} data-width={W} role="img" aria-label={`Trend chart of ${measure.label} for ${county.name}. The numbers are in the table below the chart.`}>
        <text x={4} y={14} className="axis-unit">
          {measure.unit}
        </text>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={M.left} x2={W - M.right} y1={yPos(t)} y2={yPos(t)} className="gridline" />
            <text x={M.left - 6} y={yPos(t) + 4} textAnchor="end" className="tick">
              {measure.scaleGroup === "percent" ? `${Math.round(t)}%` : Math.round(t).toLocaleString("en-US")}
            </text>
          </g>
        ))}
        {xTicks.map((yr) => (
          <text key={yr} x={x(yr)} y={H - 10} textAnchor="middle" className="tick tick-x">
            {yr}
          </text>
        ))}
        {measure.breaks.map((b) => (
          <g key={b.after} className="break-marker" data-break-after={b.after}>
            <line x1={(x(b.after) + x(b.after + 1)) / 2} x2={(x(b.after) + x(b.after + 1)) / 2} y1={M.top - 6} y2={H - M.bottom} />
            <text x={(x(b.after) + x(b.after + 1)) / 2 + 4} y={M.top - 8} className="break-label">
              Break
            </text>
          </g>
        ))}
        <rect
          x={x(selectedYear) - 6}
          width={12}
          y={M.top}
          height={H - M.top - M.bottom}
          className="year-band"
        />
        {series.map((s) =>
          segments(s.id).map((d, i) => <path key={`${s.id}-${i}`} d={d} className={s.className} />),
        )}
        {countyCells.map(({ yr, cell }) => {
          if (!isDisplayEligible(cell)) {
            if (cell?.suppressed) {
              return (
                <text key={yr} x={x(yr)} y={H - M.bottom - 4} textAnchor="middle" className="suppressed-mark">
                  S
                </text>
              );
            }
            if (cell?.completeness?.status === "partial") {
              return (
                <text key={yr} x={x(yr)} y={H - M.bottom - 4} textAnchor="middle" className="partial-mark">
                  P
                </text>
              );
            }
            return null;
          }
          const prelim = measure.preliminaryYears.includes(yr);
          const partial = cell?.completeness?.status === "partial";
          return (
            <circle
              key={yr}
              cx={x(yr)}
              cy={yPos(cell!.value!)}
              r={prelim || partial ? 4.5 : 3}
              className={prelim ? "point point-prelim" : partial ? "point point-partial" : "point"}
            />
          );
        })}
        {measure.preliminaryYears
          .filter((yr) => years.includes(yr))
          .map((yr) => (
            <text key={yr} x={W - M.right} y={14} textAnchor="end" className="prelim-label">
              {yr} preliminary
            </text>
          ))}
      </svg>
      </div>
      <ul className="trend-key">
        {series.map((s) => (
          <li key={s.id}>
            <span className={`key-swatch ${s.className}`} aria-hidden="true" />
            {s.label}
          </li>
        ))}
        {measure.preliminaryYears.length ? (
          <li>
            <span className="key-swatch key-prelim" aria-hidden="true" />
            Hollow point: preliminary
          </li>
        ) : null}
        {hasPartialPoint ? (
          <li data-testid="key-partial-point">
            <span className="key-swatch key-partial" aria-hidden="true" />
            Ringed point: partial (&ge;95% coverage)
          </li>
        ) : null}
        {hasWithheldPartial ? (
          <li data-testid="key-partial-withheld">
            <span className="key-swatch key-suppressed" aria-hidden="true">P</span>
            Partial (&lt;95%, rate withheld)
          </li>
        ) : null}
        {hasSuppressed ? (
          <li data-testid="key-suppressed">
            <span className="key-swatch key-suppressed" aria-hidden="true">S</span>
            Suppressed
          </li>
        ) : null}
      </ul>
      {measure.partialYears.map((p) => (
        <p key={p.year} className="fine partial-note" data-testid="trend-partial-note">
          {p.note}
        </p>
      ))}
      {measure.breaks.length ? (
        <p className="fine">
          {measure.breaks.map((b) => `Break: ${b.label}. Do not compare across it.`).join(" ")}
        </p>
      ) : null}
      {measure.breaks.map((b) =>
        b.detail ? (
          <p key={b.after} className="fine break-detail" data-testid="trend-break-detail">
            {b.detail}
          </p>
        ) : null,
      )}
      <details className="data-table">
        <summary>Show the numbers</summary>
        <div className="table-scroll">
          <table>
            <caption className="sr-only">
              {measure.label} by year for {county.name}
            </caption>
            <thead>
              <tr>
                <th scope="col">Year</th>
                {series.map((s) => (
                  <th key={s.id} scope="col">
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...years].reverse().map((yr) => (
                <tr key={yr}>
                  <th scope="row">
                    {yr}
                    {yearSuffix(measure, yr)}
                  </th>
                  {series.map((s) => {
                    const cell = getCell(atlas, measure.id, s.id, yr);
                    const info = completenessInfo(cell);
                    if (!isDisplayEligible(cell)) {
                      return (
                        <td key={s.id} className="num">
                          <span className="suppressed">
                            {info?.tone === "partial" ? "Partial (<95%)" : missingText(cell)}
                          </span>
                        </td>
                      );
                    }
                    return (
                      <td key={s.id} className="num">
                        {formatValue(cell!.value, measure)}
                        {info?.tone === "partial" ? " (Partial)" : ""}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
