import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { localizeProfileAcademicFields, NavButton, sectionFromHash } from "../src/options/App";
import { AboutPanel } from "../src/options/AboutPanel";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { DEFAULT_PROFILE } from "../src/types";

describe("options deep-link navigation", () => {
  it("opens the requested settings section and defaults unknown hashes to profile", () => {
    expect(sectionFromHash("#profile")).toBe("profile");
    expect(sectionFromHash("#matching")).toBe("matching");
    expect(sectionFromHash("#ai")).toBe("ai");
    expect(sectionFromHash("#security")).toBe("security");
    expect(sectionFromHash("#advanced")).toBe("advanced");
    expect(sectionFromHash("#about")).toBe("about");
    expect(sectionFromHash("#unknown")).toBe("profile");
  });

  it("renders the local privacy, retention, and limitations record in all languages", () => {
    const expected = [
      ["en", "Privacy by default", "What remains on the device"],
      ["zh-CN", "默认保护隐私", "设备上会保留什么"],
      ["zh-TW", "預設保護私隱", "裝置上會保留甚麼"],
    ] as const;

    for (const [language, privacyTitle, retentionTitle] of expected) {
      const html = renderToStaticMarkup(createElement(AboutPanel, {
        language,
        version: "1.1.0",
      }));
      expect(html).toContain(privacyTitle);
      expect(html).toContain(retentionTitle);
      expect(html).toContain("v1.1.0");
    }
  });

  it("shows direct email feedback and GitHub support links", () => {
    const html = renderToStaticMarkup(createElement(AboutPanel, {
      language: "en",
      version: "1.1.0",
    }));

    expect(html).toContain("mailto:chenyutian423@gmail.com?subject=PolyU%20Job%20Assistant%20feedback");
    expect(html).toContain('href="https://github.com/yutok0423gh/PolyU-Job-Assistant"');
    expect(html).toContain("github.com/yutok0423gh/PolyU-Job-Assistant");
  });

  it("shows an accessible attention dot when AI consent is still required", () => {
    const html = renderToStaticMarkup(createElement(NavButton, {
      active: false,
      icon: "✦",
      label: "AI 服务商",
      attention: true,
      attentionLabel: "添加 API 前必须确认同意",
      onClick: () => undefined,
    }));

    expect(html).toContain('class="nav-attention-dot"');
    expect(html).toContain('aria-label="AI 服务商 · 添加 API 前必须确认同意"');
  });

  it("removes the attention dot after consent is current", () => {
    const html = renderToStaticMarkup(createElement(NavButton, {
      active: false,
      icon: "✦",
      label: "AI 服务商",
      attention: false,
      attentionLabel: "添加 API 前必须确认同意",
      onClick: () => undefined,
    }));

    expect(html).not.toContain("nav-attention-dot");
  });

  it("renders visible labels inside the academic select options", () => {
    const source = readFileSync(resolve(process.cwd(), "src/options/App.tsx"), "utf8");
    expect(source).toContain('<option key={option.value} value={option.value}>{option.label}</option>');
    expect(source).not.toContain('<option key={option} value={option} />');
  });

  it("does not show the optional official programme research panel in the profile form", () => {
    const source = readFileSync(resolve(process.cwd(), "src/options/App.tsx"), "utf8");
    expect(source).not.toContain('import { ProgrammeResearchCard }');
    expect(source).not.toContain('<ProgrammeResearchCard');
  });

  it("uses the same evidence-card treatment for internship and project experience", () => {
    const source = readFileSync(resolve(process.cwd(), "src/options/App.tsx"), "utf8");
    expect(source).toContain('<Field label={t("experience")} full emphasis');
    expect(source).toContain('<Field label={t("projects")} full emphasis');
  });

  it("maps English CV academic fields to the current Traditional Chinese selects", () => {
    expect(localizeProfileAcademicFields({
      ...DEFAULT_PROFILE,
      degree: "Bachelor of Engineering (Honours)",
      faculty: "Faculty of Engineering",
      department: "Department of Electrical and Electronic Engineering",
      major: "Electrical Engineering; GPA: 3.44 / 4.3",
    }, "zh-TW")).toMatchObject({
      degree: "學士學位",
      faculty: "工程學院",
      department: "電機及電子工程學系",
      major: "電機工程學",
    });
  });
});
