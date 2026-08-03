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

  it("can preserve manual fields when requested or replace them for a newly selected CV", () => {
    const manual = { ...DEFAULT_PROFILE, major: "Computer Science" };
    expect(mergeProfileExtraction(manual, { major: "Electrical Engineering" }, false).major).toBe("Computer Science");
    expect(mergeProfileExtraction(manual, { major: "Electrical Engineering" }, true).major).toBe("Electrical Engineering");
  });

  it("recognizes optional PolyU programme identifiers in Chinese or English CV text", () => {
    expect(extractProfileLocally("Programme Code: 42470\nAcademic Year: 2026/27")).toMatchObject({
      programmeCode: "42470",
      programmeAcademicYear: "2026/27",
    });
    expect(extractProfileLocally("課程代碼：JS3170\n學年：2027/28")).toMatchObject({
      programmeCode: "JS3170",
      programmeAcademicYear: "2027/28",
    });
  });

  it("extracts department and major as separate academic fields", () => {
    expect(extractProfileLocally([
      "学院：工程学院",
      "学系：电机及电子工程学系",
      "专业：电气工程",
      "学位：Bachelor of Engineering (Honours)",
    ].join("\n"))).toMatchObject({
      faculty: "工程学院",
      department: "电机及电子工程学系",
      major: "电机工程学",
    });

    expect(extractProfileLocally([
      "Department of Computing",
      "Major: Computer Science",
      "Degree: Bachelor of Science (Honours)",
    ].join("\n"))).toMatchObject({
      faculty: "Faculty of Computer and Mathematical Sciences",
      department: "Department of Computing",
      major: "Computer Science",
    });
  });

  it("localizes official academic fields to the extension page language", () => {
    const englishCv = [
      "Degree: Bachelor of Engineering (Honours)",
      "Department: Department of Electrical and Electronic Engineering",
      "Major: Electrical Engineering",
    ].join("\n");

    expect(extractProfileLocally(englishCv, "zh-CN")).toMatchObject({
      degree: "学士学位",
      faculty: "工程学院",
      department: "电机及电子工程学系",
      major: "电机工程学",
    });
    expect(extractProfileLocally(englishCv, "zh-TW")).toMatchObject({
      degree: "學士學位",
      faculty: "工程學院",
      department: "電機及電子工程學系",
      major: "電機工程學",
    });
    expect(extractProfileLocally("Major: Electrical Engineering; GPA: 3.44 / 4.3", "zh-TW"))
      .toMatchObject({ major: "電機工程學", department: "電機及電子工程學系" });
  });

  it("does not infer Java from JavaScript or C from C++ and C#", () => {
    const extraction = extractProfileLocally([
      "Education",
      "Degree: BSc",
      "Major: Computer Science",
      "Skills",
      "JavaScript, TypeScript, C++, C#",
    ].join("\n"));

    expect(extraction.skills).toEqual(expect.arrayContaining(["JavaScript", "TypeScript", "C++", "C#"]));
    expect(extraction.skills).not.toContain("Java");
    expect(extraction.skills).not.toContain("C");
  });

  it("keeps labelled academic fields bounded when a PDF is flattened to one line", () => {
    const flattened = "SYNTHETIC TEST CV 01 Completely fictional test data - not a real person Name: Alex Testford Email: Phone: PROFILE This personal summary and the contact details above should be removed during local privacy sanitization. EDUCATION Degree: Bachelor of Engineering (Honours) Major: Electrical Engineering Programme Code: 46408-EE Academic Year: 2025/26 Department: Department of Electrical and Electronic Engineering Year of Study: Year 3 SKILLS Python, C++, MATLAB, Circuit Design, Embedded Systems, PLC INTERNSHIP EXPERIENCE Electrical Engineering Intern - Fictional Energy Laboratory - June to August 2025 PROJECTS Embedded Energy Monitor - Built a microcontroller prototype in C++ with current sensors; used Python only for offline data analysis. LANGUAGES English (professional), Cantonese (native), Mandarin (conversational) INTERESTS Power systems, automation, control engineering, embedded systems";
    const extraction = extractProfileLocally(flattened);
    const sanitized = sanitizeCvTextForMatching(flattened);

    expect(sanitized).toContain("\nINTERNSHIP EXPERIENCE\n");

    expect(extraction).toMatchObject({
      degree: "Bachelor's degree",
      faculty: "Faculty of Engineering",
      major: "Electrical Engineering",
      programmeCode: "46408-EE",
      programmeAcademicYear: "2025/26",
      department: "Department of Electrical and Electronic Engineering",
      yearOfStudy: "Year 3",
    });
    expect(extraction.degree).not.toContain("SKILLS");
    expect(extraction.skills).toEqual(expect.arrayContaining(["Python", "C++", "MATLAB", "Circuit Design", "Embedded Systems", "PLC"]));
    expect(extraction.internshipExperiences?.[0]).toContain("Electrical Engineering Intern");
    expect(extraction.projects?.[0]).toContain("Embedded Energy Monitor");
  });

  it("canonicalizes Chinese academic aliases without translating the CV language", () => {
    expect(extractProfileLocally([
      "教育背景",
      "学系：电机及电子工程学系",
      "专业：电机工程",
      "技能",
      "Python，MATLAB",
    ].join("\n"))).toMatchObject({
      faculty: "工程学院",
      department: "电机及电子工程学系",
      major: "电机工程学",
    });

    expect(extractProfileLocally([
      "教育背景",
      "學系：電機及電子工程學系",
      "專業：電氣工程",
      "技能",
      "Python、MATLAB",
    ].join("\n"))).toMatchObject({
      faculty: "工程學院",
      department: "電機及電子工程學系",
      major: "電機工程學",
    });
  });
});
