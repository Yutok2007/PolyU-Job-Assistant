import { afterEach, describe, expect, it, vi } from "vitest";
import {
  profileNeedsPrivacyMigration,
  sanitizeStudentProfile,
} from "../src/profilePrivacy";
import { getStoredState } from "../src/storage";

afterEach(() => vi.unstubAllGlobals());

describe("student profile privacy migration", () => {
  it("drops direct personal fields and migrates legacy experience locally", () => {
    const legacy = {
      fullName: "Private Name",
      email: "private@example.com",
      phone: "+852 9000 0000",
      summary: "Personal statement",
      graduationYear: "2030",
      major: "Computer Science",
      skills: ["Python", "Python"],
      experience: ["Software engineering internship"],
      preferredLocations: ["Hong Kong"],
    };

    expect(profileNeedsPrivacyMigration(legacy)).toBe(true);
    const profile = sanitizeStudentProfile(legacy);
    expect(profile).not.toHaveProperty("fullName");
    expect(profile).not.toHaveProperty("email");
    expect(profile).not.toHaveProperty("phone");
    expect(profile).not.toHaveProperty("summary");
    expect(profile).not.toHaveProperty("experience");
    expect(profile).not.toHaveProperty("graduationYear");
    expect(profile.skills).toEqual(["Python"]);
    expect(profile.internshipExperiences).toEqual(["Software engineering internship"]);
  });

  it("keeps only recognized matching-related profile fields", () => {
    const profile = sanitizeStudentProfile({
      major: "Data Science",
      internshipExperiences: ["Data intern"],
      unknownPrivateField: "remove me",
      targetJobCategories: ["internship", "invalid"],
    });
    expect(profile.major).toBe("Data Science");
    expect(profile.internshipExperiences).toEqual(["Data intern"]);
    expect(profile.targetJobCategories).toEqual(["internship"]);
    expect(profile).not.toHaveProperty("unknownPrivateField");
  });

  it("overwrites a legacy plaintext profile with the minimized schema", async () => {
    const data: Record<string, unknown> = {
      profile: {
        fullName: "Private Name",
        email: "private@example.com",
        phone: "12345678",
        summary: "Private summary",
        graduationYear: "2030",
        major: "Computing",
        skills: ["TypeScript"],
        experience: ["Frontend intern"],
      },
    };
    const get = vi.fn(async (keys: string | string[]) => {
      const names = typeof keys === "string" ? [keys] : keys;
      return Object.fromEntries(names.map((key) => [key, data[key]]));
    });
    const set = vi.fn(async (values: Record<string, unknown>) => { Object.assign(data, values); });
    vi.stubGlobal("chrome", {
      storage: {
        local: { get, set },
        session: { get: vi.fn(async () => ({})) },
      },
    });

    const state = await getStoredState();
    expect(state.profile.internshipExperiences).toEqual(["Frontend intern"]);
    expect(data.profile).toEqual(state.profile);
    expect(JSON.stringify(data.profile)).not.toContain("private@example.com");
    expect(state.profile).not.toHaveProperty("graduationYear");
    expect(set).toHaveBeenCalled();
  });
});
