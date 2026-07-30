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

  it("shows the required authenticated-job API consent in all three languages", () => {
    expect(createTranslator("en")("jobDataConsentStatement")).toContain("authenticated job page");
    expect(createTranslator("zh-CN")("jobDataConsentStatement")).toContain("我知悉风险，并同意将每个登录后职位页面提取的岗位详情发送给所选第三方 AI API 进行分析");
    expect(createTranslator("zh-CN")("jobDataConsentStatement")).toContain("定时职位追踪");
    expect(createTranslator("zh-TW")("jobDataConsentStatement")).toContain("登入後職位頁面");
  });
});
