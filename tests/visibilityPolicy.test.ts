import { describe, expect, it } from "vitest";
import { shouldApplyBoardFiltering } from "../src/content/visibilityPolicy";

describe("Job Board visibility activation", () => {
  it("never changes the board before the user starts collection", () => {
    expect(shouldApplyBoardFiltering(false, true, 1, 20)).toBe(false);
  });

  it("allows configured filtering only after collection starts", () => {
    expect(shouldApplyBoardFiltering(true, true, 0, 0)).toBe(true);
    expect(shouldApplyBoardFiltering(true, false, 1, 0)).toBe(true);
    expect(shouldApplyBoardFiltering(true, false, 0, 3)).toBe(true);
    expect(shouldApplyBoardFiltering(true, false, 0, 0)).toBe(false);
  });
});
