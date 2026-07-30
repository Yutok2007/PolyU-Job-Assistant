import { describe, expect, it } from "vitest";
import { estimateGraduationYear } from "../src/analysis/graduationYear";

describe("graduation year estimation", () => {
  it("estimates from year of study using the supplied current year", () => {
    expect(estimateGraduationYear("Year 1", 2026)).toBe("2029");
    expect(estimateGraduationYear("Year 2", 2026)).toBe("2028");
    expect(estimateGraduationYear("Year 3", 2026)).toBe("2027");
    expect(estimateGraduationYear("Year 4", 2026)).toBe("2026");
    expect(estimateGraduationYear("Year 5+", 2026)).toBe("2026");
    expect(estimateGraduationYear("Postgraduate", 2026)).toBe("2027");
    expect(estimateGraduationYear("Fresh graduate", 2026)).toBe("2026");
  });

  it("returns no estimate until a recognized year of study is selected", () => {
    expect(estimateGraduationYear("", 2026)).toBe("");
    expect(estimateGraduationYear("Unknown", 2026)).toBe("");
    expect(estimateGraduationYear("Year 2", Number.NaN)).toBe("");
  });
});
