import { describe, expect, it } from "vitest";
import { closingDateDeadline, isExpiredJob } from "../src/analysis/jobFreshness";

const BASE_JOB = {
  title: "Graduate Engineer",
  description: "Support engineering projects.",
  closingDate: undefined,
};

describe("job freshness", () => {
  it("treats a closing date as active until the end of that local day", () => {
    const midday = new Date(2026, 6, 29, 12, 0, 0).getTime();
    expect(isExpiredJob({ ...BASE_JOB, closingDate: "2026-07-29" }, midday)).toBe(false);
    expect(isExpiredJob({ ...BASE_JOB, closingDate: "2026-07-28" }, midday)).toBe(true);
  });

  it("supports PolyU-style year-first, day-first, and Chinese dates", () => {
    const expected = new Date(2026, 7, 31, 23, 59, 59, 999).getTime();
    expect(closingDateDeadline("2026-08-31")).toBe(expected);
    expect(closingDateDeadline("31/08/2026")).toBe(expected);
    expect(closingDateDeadline("2026年8月31日")).toBe(expected);
  });

  it("rejects an explicitly closed role but keeps unknown status fail-open", () => {
    expect(isExpiredJob({ ...BASE_JOB, description: "This position has expired." })).toBe(true);
    expect(isExpiredJob(BASE_JOB)).toBe(false);
    expect(closingDateDeadline("To be confirmed")).toBeNull();
  });
});
