import { buildCoverageReport, formatCoverageTables, informationalTierCounts } from "./pipeline/coverage";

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
}
