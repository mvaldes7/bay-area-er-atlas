import { buildCoverageReport, formatCoverageTables } from "./pipeline/coverage";

const root = process.cwd();
const report = buildCoverageReport(root);
if (process.argv.includes("--json")) {
  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
} else {
  process.stdout.write(formatCoverageTables(report));
}
