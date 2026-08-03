import { describe, expect, it } from "vitest";
import {
  academicOptionLanguage,
  canonicalizePolyuDegree,
  canonicalizePolyuDepartment,
  canonicalizePolyuFaculty,
  canonicalizePolyuMajor,
  detectAcademicLanguage,
  polyuDepartmentBelongsToFaculty,
  polyuDepartmentForMajor,
  polyuDepartmentOptions,
  polyuDepartmentOptionsForFaculty,
  polyuDepartmentSelectOptionsForFaculty,
  polyuDegreeOptions,
  polyuFacultyForDepartment,
  polyuFacultyIsStandalone,
  polyuFacultyOptions,
  polyuMajorBelongsToDepartment,
  polyuMajorOptions,
  polyuMajorOptionsForDepartment,
  polyuMajorSelectOptionsForDepartment,
} from "../src/academicOptions";

describe("PolyU academic field suggestions", () => {
  it("provides the current official faculties and independent schools with abbreviations", () => {
    const english = polyuFacultyOptions("en");
    expect(english).toHaveLength(10);
    expect(english).toContainEqual({
      value: "Faculty of Engineering",
      label: "Faculty of Engineering · FENG",
      abbreviation: "FENG",
      standalone: false,
    });
    expect(polyuFacultyOptions("zh-TW").find((option) => option.abbreviation === "FENG")?.value)
      .toBe("工程學院");
    expect(canonicalizePolyuFaculty("FENG", "zh-CN")).toBe("工程学院");
  });

  it("filters academic units by faculty and handles independent schools", () => {
    const fengDepartments = polyuDepartmentOptionsForFaculty("FENG", "en");
    expect(fengDepartments).toEqual([
      "Department of Aeronautical and Aviation Engineering",
      "Department of Biomedical Engineering",
      "Department of Electrical and Electronic Engineering",
      "Department of Industrial and Systems Engineering",
      "Department of Mechanical Engineering",
    ]);
    expect(fengDepartments).not.toContain("Department of Computing");
    expect(polyuFacultyForDepartment("電機及電子工程學系", "zh-TW")).toBe("工程學院");
    expect(polyuDepartmentBelongsToFaculty("Department of Computing", "FCMS")).toBe(true);
    expect(polyuDepartmentBelongsToFaculty("Department of Computing", "FENG")).toBe(false);
    expect(polyuFacultyIsStandalone("SD")).toBe(true);
    expect(polyuDepartmentOptionsForFaculty("SD", "en")).toEqual(["School of Design"]);
  });

  it("provides official academic-unit suggestions in all interface languages", () => {
    expect(polyuDepartmentOptions("en")).toContain("Department of Electrical and Electronic Engineering");
    expect(polyuDepartmentOptions("zh-CN")).toContain("电机及电子工程学系");
    expect(polyuDepartmentOptions("zh-TW")).toContain("電機及電子工程學系");
  });

  it("appends verified official abbreviations without changing stored academic-unit values", () => {
    const option = polyuDepartmentSelectOptionsForFaculty("FENG", "zh-CN")
      .find((candidate) => candidate.abbreviation === "EEE");

    expect(option).toEqual({
      value: "电机及电子工程学系",
      label: "电机及电子工程学系 · EEE",
      abbreviation: "EEE",
    });
  });

  it("provides multilingual major suggestions without duplicate values", () => {
    expect(polyuMajorOptions("en")).toContain("Electrical Engineering");
    expect(polyuMajorOptions("zh-CN")).toContain("电机工程学");
    expect(polyuMajorOptions("zh-TW")).toContain("電機工程學");

    for (const language of ["en", "zh-CN", "zh-TW"] as const) {
      const departments = polyuDepartmentOptions(language);
      const majors = polyuMajorOptions(language);
      expect(new Set(departments).size).toBe(departments.length);
      expect(new Set(majors).size).toBe(majors.length);
    }
  });

  it("maps imported academic values to the current page language", () => {
    expect(academicOptionLanguage("Department of Electrical and Electronic Engineering", "zh-CN")).toBe("en");
    expect(canonicalizePolyuDegree("Bachelor of Engineering (Honours)", "zh-CN")).toBe("学士学位");
    expect(canonicalizePolyuDegree("Bachelor of Engineering (Honours)", "zh-TW")).toBe("學士學位");
    expect(canonicalizePolyuDegree("（榮譽）工學士", "zh-CN")).toBe("学士学位");
    expect(canonicalizePolyuDegree("BEng (Hons) in Electrical Engineering", "en")).toBe("Bachelor's degree");
    expect(polyuDegreeOptions("zh-CN")).toEqual(["学士学位", "硕士学位", "博士学位", "高级文凭", "副学士"]);
    expect(canonicalizePolyuDepartment("Electrical and Electronic Engineering Department", "zh-CN"))
      .toBe("电机及电子工程学系");
    expect(canonicalizePolyuDepartment("电机及电子工程学系", "en"))
      .toBe("Department of Electrical and Electronic Engineering");
    expect(canonicalizePolyuMajor("电机工程", "zh-CN")).toBe("电机工程学");
    expect(canonicalizePolyuMajor("電氣工程", "zh-TW")).toBe("電機工程學");
    expect(canonicalizePolyuMajor("Electrical Engineering", "zh-CN")).toBe("电机工程学");
    expect(canonicalizePolyuMajor("Electrical Engineering; GPA: 3.44 / 4.3", "zh-TW"))
      .toBe("電機工程學");
    expect(canonicalizePolyuMajor("Electrical Engineering, CGPA: 3.44", "zh-CN"))
      .toBe("电机工程学");
    expect(detectAcademicLanguage("专业：电机工程")).toBe("zh-CN");
    expect(detectAcademicLanguage("專業：電氣工程")).toBe("zh-TW");
  });

  it("uses the current official PolyU academic-unit and programme-direction catalogue", () => {
    expect(polyuDepartmentOptions("en")).toHaveLength(32);
    expect(polyuMajorOptions("en")).toEqual(expect.arrayContaining([
      "Accountancy",
      "Artificial Intelligence with Financial Technology",
      "Immersive Media and Game Design",
      "Electronic Systems and Internet-of-Things",
      "Artificial Intelligence and Information Engineering",
      "Intelligent Robotics Engineering",
      "Speech Therapy",
      "Sports Science and Technology",
    ]));
    expect(polyuMajorOptions("en")).not.toContain("Accounting");
    expect(polyuMajorOptions("en")).not.toContain("Mechatronics Engineering");
  });

  it("filters majors by the selected official PolyU academic unit", () => {
    const eee = "Department of Electrical and Electronic Engineering";
    const eeeMajors = polyuMajorOptionsForDepartment(eee, "en");

    expect(eeeMajors).toEqual(expect.arrayContaining([
      "Electrical Engineering",
      "Transportation Systems Engineering",
      "Electronic Systems and Internet-of-Things",
      "Artificial Intelligence and Information Engineering",
      "Electronic and Information Engineering",
      "Information Security",
    ]));
    expect(eeeMajors).not.toContain("Mechanical Engineering");
    expect(polyuMajorBelongsToDepartment("Electrical Engineering", eee)).toBe(true);
    expect(polyuMajorBelongsToDepartment("Mechanical Engineering", eee)).toBe(false);
    expect(polyuDepartmentForMajor("电子工程", "zh-CN")).toBe("电机及电子工程学系");
  });

  it("appends verified 2026 JUPAS codes without changing stored major values", () => {
    const option = polyuMajorSelectOptionsForDepartment(
      "Department of Electrical and Electronic Engineering",
      "zh-CN",
    ).find((candidate) => candidate.value === "电机工程学");

    expect(option).toEqual({
      value: "电机工程学",
      label: "电机工程学 · JS3170 / JS3005",
      programmeCodes: ["JS3170", "JS3005"],
    });
  });

  it("assigns every selectable major to at least one academic unit", () => {
    const assigned = polyuDepartmentOptions("en")
      .flatMap((department) => polyuMajorOptionsForDepartment(department, "en"));
    expect(new Set(assigned)).toEqual(new Set(polyuMajorOptions("en")));
  });

  it("assigns every academic unit to exactly one faculty or independent school", () => {
    const assigned = polyuFacultyOptions("en")
      .flatMap((faculty) => polyuDepartmentOptionsForFaculty(faculty.value, "en"));
    expect(assigned).toHaveLength(polyuDepartmentOptions("en").length);
    expect(new Set(assigned)).toEqual(new Set(polyuDepartmentOptions("en")));
  });
});
