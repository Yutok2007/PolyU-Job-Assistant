import { describe, expect, it } from "vitest";
import { extractProfileLocally, mergeProfileExtraction } from "../src/analysis/cvProfile";
import { DEFAULT_PROFILE } from "../src/types";

describe("CV profile extraction", () => {
  const cv = `
Alex Chan
alex.chan@example.com · +852 9123 4567
Bachelor of Engineering in Electrical Engineering
Graduation 2027

Skills
Python, C++, MATLAB, Embedded Systems

Education
The Hong Kong Polytechnic University

Projects
Autonomous robot using Python and embedded control

Languages
English, Cantonese, Mandarin
`;

  it("extracts reviewable basic and key information without an API", () => {
    const profile = extractProfileLocally(cv);
    expect(profile).toMatchObject({
      fullName: "Alex Chan",
      email: "alex.chan@example.com",
      major: "Electrical Engineering",
      graduationYear: "2027",
    });
    expect(profile.skills).toEqual(expect.arrayContaining(["Python", "C++", "MATLAB", "Embedded Systems"]));
    expect(profile.projects?.[0]).toContain("Autonomous robot");
  });

  it("keeps existing manual fields during the first local import but lets an explicit AI extraction replace them", () => {
    const manual = { ...DEFAULT_PROFILE, major: "Computer Science" };
    expect(mergeProfileExtraction(manual, { major: "Electrical Engineering" }, false).major).toBe("Computer Science");
    expect(mergeProfileExtraction(manual, { major: "Electrical Engineering" }, true).major).toBe("Electrical Engineering");
  });
});
