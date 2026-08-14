import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { JobWatchGuideDialog, getJobWatchGuideCopy } from "../src/options/JobWatchGuideDialog";

describe("Job Watch usage guide", () => {
  it.each([
    ["en", "From saved rules to a ranked inbox.", "Set up a watch"],
    ["zh-CN", "从保存规则，到获得排好序的职位清单。", "开始建立追踪"],
    ["zh-TW", "由儲存規則，到取得排好序的職位清單。", "開始建立追蹤"],
  ] as const)("renders the four-stage guide in %s", (language, heading, action) => {
    const html = renderToStaticMarkup(createElement(JobWatchGuideDialog, {
      language,
      onClose: () => undefined,
      onNavigate: () => undefined,
    }));

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain(heading);
    expect(html).toContain(action);
    expect((html.match(/<li>/g) || []).length).toBeGreaterThanOrEqual(4);
    expect((html.match(/class="watch-guide-number"/g) || []).length).toBe(4);
  });

  it("keeps every supported language on the same workflow targets", () => {
    const expectedTargets = ["create", "schedule", "delivery", "review"];

    for (const language of ["en", "zh-CN", "zh-TW"] as const) {
      expect(getJobWatchGuideCopy(language).steps.map((step) => step.target)).toEqual(expectedTargets);
    }
  });

  it("states the login, AI consent, and Gmail boundaries", () => {
    const html = renderToStaticMarkup(createElement(JobWatchGuideDialog, {
      language: "en",
      onClose: () => undefined,
      onNavigate: () => undefined,
    }));

    expect(html).toContain("PolyU job list is visible after sign-in");
    expect(html).toContain("only shortlisted job details are sent");
    expect(html).toContain("never sends applications or stores your Gmail password");
  });
});
