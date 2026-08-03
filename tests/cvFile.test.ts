import { describe, expect, it } from "vitest";
import { pdfTextItemsToText } from "../src/analysis/cvFile";

describe("PDF CV text layout", () => {
  it("restores line breaks from PDF text coordinates and explicit EOL markers", () => {
    expect(pdfTextItemsToText([
      { str: "Degree:", transform: [1, 0, 0, 1, 30, 700], height: 12 },
      { str: "Bachelor of Engineering (Honours)", transform: [1, 0, 0, 1, 85, 700], height: 12 },
      { str: "Major:", transform: [1, 0, 0, 1, 30, 680], height: 12 },
      { str: "Electrical Engineering", transform: [1, 0, 0, 1, 85, 680], height: 12, hasEOL: true },
      { str: "Skills", transform: [1, 0, 0, 1, 30, 650], height: 12, hasEOL: true },
    ])).toBe([
      "Degree: Bachelor of Engineering (Honours)",
      "Major: Electrical Engineering",
      "Skills",
    ].join("\n"));
  });
});
