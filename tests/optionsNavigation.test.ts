import { describe, expect, it } from "vitest";
import { sectionFromHash } from "../src/options/App";

describe("options deep-link navigation", () => {
  it("opens the requested settings section and defaults unknown hashes to profile", () => {
    expect(sectionFromHash("#profile")).toBe("profile");
    expect(sectionFromHash("#matching")).toBe("matching");
    expect(sectionFromHash("#ai")).toBe("ai");
    expect(sectionFromHash("#security")).toBe("security");
    expect(sectionFromHash("#unknown")).toBe("profile");
  });
});
