import { BAY_AREA_COUNTIES } from "./constants";

interface Feature {
  type: "Feature";
  properties: Record<string, unknown>;
  geometry: { type: "Polygon" | "MultiPolygon"; coordinates: unknown };
}

/** Attach slugs and names to the committed Census boundary file, in a fixed order. */
export function buildCounties(geojsonText: string) {
  const src = JSON.parse(geojsonText) as { features: Feature[] };
  const byGeoid = new Map(src.features.map((f) => [String(f.properties.GEOID), f]));
  const features = BAY_AREA_COUNTIES.map((c) => {
    const f = byGeoid.get(c.geoid);
    if (!f) throw new Error(`Missing boundary for ${c.name} (${c.geoid})`);
    return {
      type: "Feature" as const,
      properties: { slug: c.slug, name: c.name, geoid: c.geoid },
      geometry: f.geometry,
    };
  });
  return {
    type: "FeatureCollection" as const,
    source: "U.S. Census Bureau, 2023 Cartographic Boundary File, counties, 1:500,000 (cb_2023_us_county_500k). Public domain.",
    features,
  };
}
