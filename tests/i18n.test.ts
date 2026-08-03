import { describe, expect, it } from "vitest";
import { createTranslator, languageLabel, recommendationLabel } from "../src/i18n";

describe("three-language interface", () => {
  it("provides English, Simplified Chinese, and Traditional Chinese labels", () => {
    expect(createTranslator("en")("dashboard")).toBe("Job match dashboard");
    expect(createTranslator("zh-CN")("dashboard")).toBe("职位匹配面板");
    expect(createTranslator("zh-TW")("dashboard")).toBe("職位配對面板");
    expect(createTranslator("en")("themeDark")).toBe("Night");
    expect(createTranslator("zh-CN")("themeLight")).toBe("日间");
    expect(createTranslator("zh-TW")("themeDark")).toBe("夜間");
  });

  it("interpolates localized values", () => {
    expect(createTranslator("zh-CN")("hideBelow", { threshold: 40 })).toBe("隐藏低于 40% 的职位");
    expect(recommendationLabel("Highly Recommended", createTranslator("zh-TW"))).toBe("強烈推薦");
  });

  it("returns a native language name", () => {
    expect(languageLabel("en")).toBe("English");
    expect(languageLabel("zh-CN")).toBe("简体中文");
    expect(languageLabel("zh-TW")).toBe("繁體中文");
  });

  it("uses selectable academic-field copy and neutral examples elsewhere", () => {
    const keys = [
      "internshipPlaceholder",
      "skillsPlaceholder",
      "interestedPlaceholder",
      "locationsPlaceholder",
      "careerPlaceholder",
    ] as const;

    for (const key of keys) {
      expect(createTranslator("en")(key)).toMatch(/^e\.g\./);
    }
    for (const language of ["zh-CN", "zh-TW"] as const) {
      for (const key of keys) {
        expect(createTranslator(language)(key)).toMatch(/^例如：/);
      }
    }

    const placeholders = (["en", "zh-CN", "zh-TW"] as const)
      .flatMap((language) => keys.map((key) => createTranslator(language)(key)))
      .join("\n");
    for (const previousValue of [
      "Electrical Engineering",
      "Electrical and Electronic Engineering",
      "July to August 2026",
      "Python, C++, MATLAB, circuit design",
      "电气工程",
      "电机及电子工程学系",
      "2026 年 7 月至 8 月",
      "Python、C++、MATLAB、电路设计",
      "電機工程",
      "電機及電子工程學系",
      "Python、C++、MATLAB、電路設計",
    ]) {
      expect(placeholders).not.toContain(previousValue);
    }

    expect(createTranslator("en")("majorProgramme")).toBe("Major");
    expect(createTranslator("zh-CN")("majorProgramme")).toBe("专业");
    expect(createTranslator("zh-TW")("majorProgramme")).toBe("專業");
    expect(createTranslator("en")("facultySchool")).toBe("Faculty / school");
    expect(createTranslator("zh-CN")("facultySchool")).toBe("学院／独立学院");
    expect(createTranslator("zh-TW")("facultySchool")).toBe("學院／獨立學院");
    for (const language of ["en", "zh-CN", "zh-TW"] as const) {
      expect(createTranslator(language)("facultySelectHelp")).not.toBe("");
      expect(createTranslator(language)("selectFacultyFirst")).not.toBe("");
      expect(createTranslator(language)("majorSelectHelp")).not.toBe("");
      expect(createTranslator(language)("departmentSelectHelp")).not.toBe("");
      expect(createTranslator(language)("selectDepartmentFirst")).not.toBe("");
    }
  });

  it("shows the required authenticated-job API consent in all three languages", () => {
    expect(createTranslator("en")("jobDataConsentStatement")).toContain("authenticated job page");
    expect(createTranslator("zh-CN")("jobDataConsentStatement")).toContain("我知悉风险，并同意将每个登录后职位页面提取的岗位详情发送给所选第三方 AI API 进行分析");
    expect(createTranslator("zh-CN")("jobDataConsentStatement")).toContain("定时职位追踪");
    expect(createTranslator("zh-TW")("jobDataConsentStatement")).toContain("登入後職位頁面");
    expect(createTranslator("en")("jobDataConsentDetail")).toContain("Programme research never runs automatically");
    expect(createTranslator("zh-CN")("jobDataConsentDetail")).toContain("该研究不会由职位追踪自动启动");
    expect(createTranslator("zh-TW")("jobDataConsentDetail")).toContain("該研究不會由職位追蹤自動啟動");
  });

  it("localizes official programme research controls and curriculum safeguards", () => {
    for (const language of ["en", "zh-CN", "zh-TW"] as const) {
      expect(createTranslator(language)("programmeResearchTitle")).not.toBe("");
      expect(createTranslator(language)("programmeResearchStart")).not.toBe("");
      expect(createTranslator(language)("programmeResearchSources")).not.toBe("");
      expect(createTranslator(language)("programmeResearchCurriculumCaution")).not.toBe("");
      expect(createTranslator(language)("programmeCodePlaceholder")).toMatch(language === "en" ? /^e\.g\./ : /^例如：/);
    }
  });
});
