import { describe, expect, it } from "vitest";
import { extractProfileLocally, mergeProfileExtraction } from "../src/analysis/cvProfile";
import { sanitizeCvTextForMatching } from "../src/profilePrivacy";
import { DEFAULT_PROFILE } from "../src/types";

describe("CV profile extraction", () => {
  const cv = `
Alex Chan
alex.chan@example.com · +852 9123 4567

Professional Summary
Curious engineering student seeking a challenging role.

Bachelor of Engineering in Electrical Engineering
Graduation 2027

Skills
Python, C++, MATLAB, Embedded Systems

Education
The Hong Kong Polytechnic University

Internship Experience
Engineering Intern at Example Robotics

Projects
Autonomous robot using Python and embedded control

Languages
English, Cantonese, Mandarin
`;

  it("extracts matching-related information without retaining direct personal fields", () => {
    const profile = extractProfileLocally(cv);
    expect(profile).toMatchObject({
      major: "Electrical Engineering",
    });
    expect(profile).not.toHaveProperty("graduationYear");
    expect(profile).not.toHaveProperty("fullName");
    expect(profile).not.toHaveProperty("email");
    expect(profile).not.toHaveProperty("phone");
    expect(profile).not.toHaveProperty("summary");
    expect(profile.skills).toEqual(expect.arrayContaining(["Python", "C++", "MATLAB", "Embedded Systems"]));
    expect(profile.internshipExperiences?.[0]).toContain("Engineering Intern");
    expect(profile.projects?.[0]).toContain("Autonomous robot");
  });

  it("removes contact fields and personal summaries before optional AI extraction", () => {
    const sanitized = sanitizeCvTextForMatching(cv);
    expect(sanitized).not.toContain("Alex Chan");
    expect(sanitized).not.toContain("alex.chan@example.com");
    expect(sanitized).not.toContain("9123 4567");
    expect(sanitized).not.toContain("Curious engineering student");
    expect(sanitized).toContain("Python, C++, MATLAB");
    expect(sanitized).toContain("Engineering Intern at Example Robotics");
  });

  it("keeps manual matching fields on local import but lets explicit AI extraction replace them", () => {
    const manual = { ...DEFAULT_PROFILE, major: "Computer Science" };
    expect(mergeProfileExtraction(manual, { major: "Electrical Engineering" }, false).major).toBe("Computer Science");
    expect(mergeProfileExtraction(manual, { major: "Electrical Engineering" }, true).major).toBe("Electrical Engineering");
  });
});
