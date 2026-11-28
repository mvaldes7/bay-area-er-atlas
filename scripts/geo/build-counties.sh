#!/usr/bin/env bash
# Rebuild data/geo/bay-area-counties.census-cb-2023-500k.geojson from the
# U.S. Census Bureau cartographic boundary file (public domain).
# Needs network access and npx. The output is committed, so CI never runs this.
set -euo pipefail
cd "$(dirname "$0")/../.."
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
curl -sSfL -o "$tmp/cb.zip" https://www2.census.gov/geo/tiger/GENZ2023/shp/cb_2023_us_county_500k.zip
unzip -q "$tmp/cb.zip" -d "$tmp"
# Keep the nine Bay Area counties, drop islands under 2 km² (for example the
# Farallon Islands), simplify to about 15% of vertices, and keep 4 decimals.
npx -y mapshaper@0.6 "$tmp/cb_2023_us_county_500k.shp" \
  -filter "STATEFP=='06' && ['001','013','041','055','075','081','085','095','097'].indexOf(COUNTYFP)>-1" \
  -explode -filter "this.area > 2e6" -dissolve GEOID copy-fields=NAME \
  -simplify 15% keep-shapes \
  -o format=geojson precision=0.0001 data/geo/bay-area-counties.census-cb-2023-500k.geojson
echo "Wrote data/geo/bay-area-counties.census-cb-2023-500k.geojson. Now run: pnpm data:build"
