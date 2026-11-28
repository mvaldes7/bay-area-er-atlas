import { describe, expect, it } from "vitest";
import { parseCsv, parseCsvRecords, parseNumber } from "@pipeline/csv";

describe("parseCsv", () => {
  it("handles quotes, escaped quotes, CRLF and a BOM", () => {
    const text = '\ufeffa,b,c\r\n1,"x, y","say ""hi"""\r\n2,,\r\n';
    expect(parseCsv(text)).toEqual([
      ["a", "b", "c"],
      ["1", "x, y", 'say "hi"'],
      ["2", "", ""],
    ]);
  });

  it("names blank header cells so annotation columns are not lost", () => {
    const recs = parseCsvRecords("County,Discharges,,\nAlameda,10,1,Small\n");
    expect(recs[0]).toEqual({ County: "Alameda", Discharges: "10", __col2: "1", __col3: "Small" });
  });
});

describe("parseNumber", () => {
  it("strips thousands separators", () => {
    expect(parseNumber("1,102,068")).toBe(1102068);
    expect(parseNumber("1,097.80")).toBe(1097.8);
  });

  it("returns null, never 0, for blanks and placeholders", () => {
    expect(parseNumber("")).toBeNull();
    expect(parseNumber(" ")).toBeNull();
    expect(parseNumber(".")).toBeNull();
    expect(parseNumber(undefined)).toBeNull();
  });
});
