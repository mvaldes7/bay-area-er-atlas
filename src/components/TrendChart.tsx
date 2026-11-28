import type { Atlas, MeasureMeta } from "@/lib/atlas";
import { formatValue, getCell, missingText } from "@/lib/atlas";

interface Props {
  atlas: Atlas;
  measure: MeasureMeta;
  county: { slug: string; name: string };
  selectedYear: number;
}

const W = 560;
const H = 240;
const M = { top: 28, right: 16, bottom: 30, left: 48 };

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const mag = 10 ** Math.floor(Math.log10(v));
  const n = v / mag;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * mag;
}

/** One measure, one axis. Lines break at trend breaks and at missing years. */
export function TrendChart({ atlas, measure, county, selectedYear }: Props) {
  const years = measure.years;
  const series = [
    { id: county.slug, label: county.name, className: "line-county" },
    ...measure.comparison.map((c) => ({ id: c.id, label: c.label, className: "line-compare" })),
  ];
  const all = series.flatMap((s) => years.map((y) => getCell(atlas, measure.id, s.id, y)?.value ?? null));
  const maxVal = niceMax(Math.max(...all.filter((v): v is number => v !== null), 0) * 1.08);
  const x = (y: number) => M.left + ((y - years[0]) / Math.max(1, years[years.length - 1] - years[0])) * (W - M.left - M.right);
  const yPos = (v: number) => M.top + (1 - v / maxVal) * (H - M.top - M.bottom);
  const breakAfter = new Set(measure.breaks.map((b) => b.after));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * maxVal);
  const xTicks = years.filter((y) => y % 5 === 0 || y === years[0] || y === years[years.length - 1]);

  const segments = (id: string) => {
    const segs: string[] = [];
    let cur: string[] = [];
    years.forEach((yr, i) => {
      const v = getCell(atlas, measure.id, id, yr)?.value ?? null;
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

  return (
    <figure className="trend" data-scale-group={measure.scaleGroup}>
      <figcaption className="trend-caption">
        {measure.label}, {years[0]} to {years[years.length - 1]}
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Trend chart of ${measure.label} for ${county.name}. The numbers are in the table below the chart.`}>
        <text x={M.left - 40} y={14} className="axis-unit">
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
          <text key={yr} x={x(yr)} y={H - 10} textAnchor="middle" className="tick">
            {yr}
          </text>
        ))}
        {measure.breaks.map((b) => (
          <g key={b.after} className="break-marker" data-break-after={b.after}>
            <line x1={(x(b.after) + x(b.after + 1)) / 2} x2={(x(b.after) + x(b.after + 1)) / 2} y1={M.top - 6} y2={H - M.bottom} />
            <text x={(x(b.after) + x(b.after + 1)) / 2 + 4} y={M.top - 10} className="break-label">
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
          if (cell?.value === null || cell?.value === undefined) {
            return cell?.suppressed ? (
              <text key={yr} x={x(yr)} y={H - M.bottom - 4} textAnchor="middle" className="suppressed-mark">
                S
              </text>
            ) : null;
          }
          const prelim = measure.preliminaryYears.includes(yr);
          return (
            <circle
              key={yr}
              cx={x(yr)}
              cy={yPos(cell.value)}
              r={prelim ? 4.5 : 3}
              className={prelim ? "point point-prelim" : "point"}
            />
          );
        })}
        {measure.preliminaryYears
          .filter((yr) => years.includes(yr))
          .map((yr) => (
            <text key={yr} x={x(yr)} y={M.top - 10} textAnchor="end" className="prelim-label">
              {yr} preliminary
            </text>
          ))}
      </svg>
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
        <li>
          <span className="key-swatch key-suppressed" aria-hidden="true">S</span>
          Suppressed
        </li>
      </ul>
      {measure.breaks.length ? (
        <p className="fine">
          {measure.breaks.map((b) => `Break: ${b.label}. Do not compare across it.`).join(" ")}
        </p>
      ) : null}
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
                    {measure.preliminaryYears.includes(yr) ? " (preliminary)" : ""}
                  </th>
                  {series.map((s) => {
                    const cell = getCell(atlas, measure.id, s.id, yr);
                    return (
                      <td key={s.id} className="num">
                        {cell?.value === null || cell?.value === undefined ? missingText(cell) : formatValue(cell.value, measure)}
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
