import { afterEach, describe, expect, it, vi } from "vitest";
import {
  profileNeedsPrivacyMigration,
  sanitizeCvTextForMatching,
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
      faculty: "Faculty of Computer and Mathematical Sciences",
      major: "Data Science",
      programmeCode: "  42470  ",
      programmeAcademicYear: " 2026/27 ",
      internshipExperiences: ["Data intern"],
      unknownPrivateField: "remove me",
      targetJobCategories: ["internship", "invalid"],
    });
    expect(profile.faculty).toBe("Faculty of Computer and Mathematical Sciences");
    expect(profile.major).toBe("Data Science");
    expect(profile.programmeCode).toBe("42470");
    expect(profile.programmeAcademicYear).toBe("2026/27");
    expect(profile.internshipExperiences).toEqual(["Data intern"]);
    expect(profile.targetJobCategories).toEqual(["internship"]);
    expect(profile).not.toHaveProperty("unknownPrivateField");
  });

  it("does not mistake a first-line academic unit for a person's name", () => {
    expect(sanitizeCvTextForMatching([
      "Department of Computing",
      "Major: Computer Science",
    ].join("\n"))).toContain("Department of Computing");

    expect(sanitizeCvTextForMatching([
      "电机及电子工程学系",
      "专业：电气工程",
    ].join("\n"))).toContain("电机及电子工程学系");
  });

  it("removes inline personal fields from a flattened PDF while retaining academic data", () => {
    const flattened = "SYNTHETIC TEST CV 01 Completely fictional test data Name: Alex Testford Email: alex@example.com Phone: +852 9123 4567 PROFILE This personal summary should be removed. EDUCATION Degree: Bachelor of Engineering (Honours) Major: Electrical Engineering SKILLS Python, MATLAB";
    const sanitized = sanitizeCvTextForMatching(flattened);

    expect(sanitized).not.toContain("Alex Testford");
    expect(sanitized).not.toContain("alex@example.com");
    expect(sanitized).not.toContain("9123 4567");
    expect(sanitized).not.toContain("personal summary");
    expect(sanitized).toContain("Degree: Bachelor of Engineering (Honours)");
    expect(sanitized).toContain("Major: Electrical Engineering");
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
