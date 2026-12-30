/**
 * Build static JSON for the site from the raw CSVs in data/raw.
 * Run with: pnpm data:build
 * Output is deterministic (no timestamps), so CI can check it is reproducible.
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DERIVATION_FILES, GEO_SOURCE, RAW_FILES, REFERENCE_FILES } from "./constants";
import { buildCounties } from "./geo";
import { buildAtlas, type RawInputs } from "./measures";
import { checkAtlasInvariants } from "./check";
import {
  attachMeasureRegistry,
  checkQualityContract,
  checkSourceRegister,
  linkRegisterIds,
  readSourceRegister,
} from "./foundation";
import type { Atlas, SourceFile } from "./types";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

function describe(rel: string, role: SourceFile["role"]): SourceFile {
  const buf = readFileSync(join(root, rel));
  // Data rows (excluding the header) for CSVs; 0 for workbooks and GeoJSON.
  const rows = !rel.endsWith(".csv")
    ? 0
    : buf.toString("utf8").split(/\r?\n/).filter((l) => l.trim() !== "").length - 1;
  // Git may check text files out with CRLF on Windows and LF on Linux.
  // Hash normalized text so source fingerprints stay reproducible across OSes.
  const hashInput = /\.(csv|geojson)$/i.test(rel) ? buf.toString("utf8").replace(/\r\n/g, "\n") : buf;
  return { path: rel, role, sha256: createHash("sha256").update(hashInput).digest("hex"), rows };
}

/** Writes public output only when critical validation has no problems. */
export function writePublishedOutputs(
  outDir: string,
  atlas: Atlas,
  counties: unknown,
  problems: string[],
): void {
  if (problems.length) {
    throw new Error(
      `Critical validation failed before writing public output (${problems.length}):\n- ${problems.slice(0, 30).join("\n- ")}`,
    );
  }
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, "atlas.json"), JSON.stringify(atlas, null, 1) + "\n");
  writeFileSync(join(outDir, "counties.geojson"), JSON.stringify(counties) + "\n");
}

/** Critical checks that must pass before atlas.json or counties.geojson is written. */
export function criticalProblems(atlas: Atlas, pqiCsv: string, root: string): string[] {
  const register = readSourceRegister(root);
  return [
    ...checkAtlasInvariants(atlas, pqiCsv),
    ...checkSourceRegister(register, atlas.sources, root),
    ...checkQualityContract(atlas, register),
  ];
}

export function runPipeline(outDir = join(root, "public", "data")) {
  const inputs: RawInputs = {
    edSex: read(RAW_FILES.edSex),
    edPayer: read(RAW_FILES.edPayer),
    edDisposition: read(RAW_FILES.edDisposition),
    pqi: read(RAW_FILES.pqi),
    population: read(RAW_FILES.population),
  };
  const sources = [
    ...[...Object.values(RAW_FILES), GEO_SOURCE].map((p) => describe(p, "input")),
    ...REFERENCE_FILES.map((p) => describe(p, "reference")),
    ...DERIVATION_FILES.map((p) => describe(p, "derivation")),
  ];
  const atlas = buildAtlas(inputs, linkRegisterIds(sources, readSourceRegister(root)));
  attachMeasureRegistry(atlas);
  const counties = buildCounties(read(GEO_SOURCE));

  const problems = criticalProblems(atlas, inputs.pqi, root);
  if (problems.length) {
    throw new Error(
      `Critical validation failed before writing public output (${problems.length}):\n- ${problems.slice(0, 30).join("\n- ")}`,
    );
  }

  writePublishedOutputs(outDir, atlas, counties, problems);
  return { atlas, counties };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { atlas } = runPipeline();
  for (const m of atlas.measures) {
    console.log(`${m.id}: ${m.years[0]}-${m.years[m.years.length - 1]} (${m.unit})`);
  }
  console.log("Wrote public/data/atlas.json and public/data/counties.geojson");
}
