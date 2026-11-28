"use client";

import type { KeyboardEvent, MouseEvent } from "react";
import type { ProjectedCounty } from "@/lib/geo";

export interface MapCountyState {
  slug: string;
  fill: string | null;
  valueText: string;
  accessibleLabel: string;
}

interface Props {
  width: number;
  height: number;
  counties: ProjectedCounty[];
  states: Record<string, MapCountyState>;
  selected: string | null;
  title: string;
  onSelect: (slug: string, origin: Element) => void;
}

export function CountyMap({ width, height, counties, states, selected, title, onSelect }: Props) {
  const handleKey = (slug: string) => (e: KeyboardEvent<SVGPathElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect(slug, e.currentTarget);
    }
  };
  const handleClick = (slug: string) => (e: MouseEvent<SVGPathElement>) => onSelect(slug, e.currentTarget);
  const selectedCounty = counties.find((c) => c.slug === selected);

  return (
    <svg
      className="map"
      viewBox={`0 0 ${width} ${height}`}
      role="group"
      aria-label={`${title}. Each county is a button: press Enter to see its details. The table below has the same numbers.`}
    >
      <defs>
        <pattern id="hatch" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)">
          <rect width="6" height="6" fill="#1a2028" />
          <line x1="0" y1="0" x2="0" y2="6" stroke="#6b7785" strokeWidth="2" />
        </pattern>
      </defs>
      {counties.map((c) => {
        const st = states[c.slug];
        return (
          <path
            key={c.slug}
            d={c.d}
            className="county"
            data-county={c.slug}
            data-selected={selected === c.slug ? "true" : undefined}
            fill={st?.fill ?? "url(#hatch)"}
            tabIndex={0}
            role="button"
            aria-pressed={selected === c.slug}
            aria-label={st?.accessibleLabel ?? c.name}
            onClick={handleClick(c.slug)}
            onKeyDown={handleKey(c.slug)}
          />
        );
      })}
      {selectedCounty ? <path d={selectedCounty.d} className="county-outline" aria-hidden="true" /> : null}
      <g aria-hidden="true" className="map-labels">
        {counties.map((c) => (
          <text key={c.slug} x={c.label.x} y={c.label.y} textAnchor={c.label.anchor}>
            <tspan x={c.label.x} className="map-label-name">
              {c.name}
            </tspan>
            <tspan x={c.label.x} dy="1.2em" className="map-label-value">
              {states[c.slug]?.valueText}
            </tspan>
          </text>
        ))}
      </g>
    </svg>
  );
}
