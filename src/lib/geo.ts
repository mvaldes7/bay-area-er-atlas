export interface CountyFeature {
  type: "Feature";
  properties: { slug: string; name: string; geoid: string };
  geometry:
    | { type: "Polygon"; coordinates: number[][][] }
    | { type: "MultiPolygon"; coordinates: number[][][][] };
}

export interface ProjectedCounty {
  slug: string;
  name: string;
  d: string;
  label: { x: number; y: number; anchor: "start" | "middle" | "end" };
}

/** Hand-placed label anchors (lon, lat) so labels sit inside odd-shaped counties. */
const LABELS: Record<string, [number, number, "start" | "middle" | "end"]> = {
  sonoma: [-122.86, 38.52, "middle"],
  napa: [-122.33, 38.5, "middle"],
  solano: [-121.92, 38.3, "middle"],
  marin: [-122.7, 38.07, "middle"],
  "contra-costa": [-121.93, 37.93, "middle"],
  "san-francisco": [-122.54, 37.77, "end"],
  alameda: [-121.88, 37.65, "middle"],
  "san-mateo": [-122.36, 37.43, "middle"],
  "santa-clara": [-121.68, 37.22, "middle"],
};

/**
 * Equirectangular projection scaled by cos(latitude) at the map's center.
 * Accurate enough for a region this small and needs no map library.
 */
export function projectCounties(
  features: CountyFeature[],
  width: number,
  padding = 8,
): { width: number; height: number; counties: ProjectedCounty[] } {
  const rings = (f: CountyFeature) =>
    f.geometry.type === "Polygon" ? f.geometry.coordinates : f.geometry.coordinates.flat();
  const pts = features.flatMap((f) => rings(f).flat());
  const lons = pts.map((p) => p[0]);
  const lats = pts.map((p) => p[1]);
  const minLon = Math.min(...lons);
  const maxLon = Math.max(...lons);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const k = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
  const spanX = (maxLon - minLon) * k;
  const spanY = maxLat - minLat;
  const scale = (width - padding * 2) / spanX;
  const height = Math.round(spanY * scale + padding * 2);
  const px = (lon: number) => +(padding + (lon - minLon) * k * scale).toFixed(1);
  const py = (lat: number) => +(padding + (maxLat - lat) * scale).toFixed(1);

  const counties = features.map((f) => {
    const d = rings(f)
      .map((ring) => ring.map((p, i) => `${i === 0 ? "M" : "L"}${px(p[0])} ${py(p[1])}`).join("") + "Z")
      .join("");
    const [lon, lat, anchor] = LABELS[f.properties.slug] ?? [0, 0, "middle"];
    return { slug: f.properties.slug, name: f.properties.name, d, label: { x: px(lon), y: py(lat), anchor } };
  });
  return { width, height, counties };
}
