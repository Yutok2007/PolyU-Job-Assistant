import { describe, expect, it } from "vitest";
import { formatInternshipPeriodRange, parseInternshipPeriodRange } from "../src/analysis/internshipPeriod";

describe("internship month range", () => {
  it("parses existing Chinese and English profile values", () => {
    expect(parseInternshipPeriodRange("2027 年 6 月至 8 月")).toEqual({ start: "2027-06", end: "2027-08" });
    expect(parseInternshipPeriodRange("June to August 2027")).toEqual({ start: "2027-06", end: "2027-08" });
    expect(parseInternshipPeriodRange("June 2025 to August 2025")).toEqual({ start: "2025-06", end: "2025-08" });
    expect(parseInternshipPeriodRange("2026-07 to 2026-08")).toEqual({ start: "2026-07", end: "2026-08" });
  });

  it("stores a language-neutral, AI-readable period", () => {
    expect(formatInternshipPeriodRange("2027-06", "2027-08")).toBe("June 2027 to August 2027");
    expect(formatInternshipPeriodRange("2027-06")).toBe("June 2027");
    expect(formatInternshipPeriodRange("2027-06", "2027-05")).toBe("June 2027");
    expect(formatInternshipPeriodRange("", "2027-08")).toBe("");
  });
});
