#!/usr/bin/env python3
"""Rebuild data/raw/dof_e2_county_population_2010-2025.csv from the two DOF E-2 workbooks.

Source: California Department of Finance, Demographic Research Unit, E-2 county
population estimates (https://dof.ca.gov/forecasting/demographics/estimates/E-2/).

  - data/raw/dof/dof_e2_county_population_2010-2019.xlsx
      sheet "July 2010-19 Total Population" (Table 10), revised July 1, 2010-2019,
      December 2021 release.
  - data/raw/dof/dof_e2_county_population_2020-2025.xlsx
      sheet "July 2020-25 Total Pop" (Table 6), revised July 1, 2020-2024 and
      preliminary July 1, 2025, February 2026 release.

Transformations: read the County column and one column per July 1 year, keep the
58 counties plus the "California" total row, skip blank and note rows, cast to
integers, and write long format (county, year, population): the 2010-2019 rows
first, then the 2020-2025 rows, each in the workbook's row order (counties A-Z,
then California). No values are adjusted, and the two vintages are not blended.

Needs openpyxl (pip install openpyxl). Not run in CI; the CSV is committed and
`--check` confirms it matches.
"""
import csv
import io
import re
import sys
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parents[2]
SOURCES = [
    (ROOT / "data/raw/dof/dof_e2_county_population_2010-2019.xlsx", "July 2010-19 Total Population"),
    (ROOT / "data/raw/dof/dof_e2_county_population_2020-2025.xlsx", "July 2020-25 Total Pop"),
]
OUT = ROOT / "data/raw/dof_e2_county_population_2010-2025.csv"


def read_sheet(path, sheet):
    ws = openpyxl.load_workbook(path, read_only=True, data_only=True)[sheet]
    rows = list(ws.iter_rows(values_only=True))
    header_idx = next(i for i, r in enumerate(rows) if r and r[0] == "County")
    years = []
    for cell in rows[header_idx][1:]:
        m = re.search(r"(\d{4})\s*$", str(cell or ""))
        years.append(int(m.group(1)) if m else None)
    out = []
    for r in rows[header_idx + 1 :]:
        if not r or not isinstance(r[0], str) or not r[0].strip():
            continue
        name = r[0].strip()
        for year, val in zip(years, r[1:]):
            if year is not None and isinstance(val, (int, float)):
                out.append((name, year, int(val)))
    return out


def build():
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator="\n")
    w.writerow(["county", "year", "population"])
    for path, sheet in SOURCES:
        for name, year, pop in read_sheet(path, sheet):
            w.writerow([name, year, pop])
    return buf.getvalue()


if __name__ == "__main__":
    text = build()
    if "--check" in sys.argv:
        same = OUT.read_text() == text
        print("DOF CSV matches the workbooks" if same else "DOF CSV differs from the workbooks")
        sys.exit(0 if same else 1)
    OUT.write_text(text)
    print(f"Wrote {OUT.relative_to(ROOT)}")
