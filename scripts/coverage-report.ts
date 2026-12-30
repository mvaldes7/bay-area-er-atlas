import {
  EVIDENCE_HEADER,
  absentEvidenceRows,
  buildCoverageReport,
  formatCoverageTables,
  informationalTierCounts,
  payerMismatchRows,
  raceEvidenceRows,
} from "./pipeline/coverage";

const root = process.cwd();
const report = buildCoverageReport(root);
if (process.argv.includes("--json")) {
  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
} else {
  process.stdout.write(formatCoverageTables(report));
  process.stdout.write("\n## Informational tiers (not published)\n");
  process.stdout.write("| Measure | Group | Cells | Complete | Incomplete, comparable | Reported counts only |\n");
  process.stdout.write("|---|---|---:|---:|---:|---:|\n");
  for (const row of informationalTierCounts(root)) {
    process.stdout.write(
      `| ${row.measure} | ${row.group} | ${row.cells} | ${row.complete} | ${row.incompleteComparable} | ${row.reportedCountsOnly} |\n`,
    );
  }
  const divider = "|---|---|---:|---:|---:|---:|---:|---:|";
  const raceIndex = process.argv.indexOf("--race");
  const evidence = absentEvidenceRows(root);
  if (raceIndex >= 0) {
    const path = process.argv[raceIndex + 1];
    if (!path) throw new Error("--race needs the path to ed_racegroup_by_county.csv");
    evidence.push(...raceEvidenceRows(root, path));
  }
  process.stdout.write(
    ["", "## Absent-row sum evidence", EVIDENCE_HEADER, divider, ...evidence,
      "", "## Payer mismatches", "| Patient county | Year | Payer sum | Sex-file total | Difference |",
      "|---|---:|---:|---:|---:|", ...payerMismatchRows(root), ""].join("\n"),
  );
}
