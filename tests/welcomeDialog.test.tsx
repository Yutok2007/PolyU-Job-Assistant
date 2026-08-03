import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { WelcomeDialog } from "../src/options/WelcomeDialog";

describe("settings welcome guide", () => {
  it.each([
    ["en", "From CV to a ranked shortlist", "Start with my profile"],
    ["zh-CN", "从 CV 到职位排名", "从学生资料开始"],
    ["zh-TW", "由 CV 到職位排名", "由學生資料開始"],
  ] as const)("renders the six-step guide in %s", (language, heading, action) => {
    const html = renderToStaticMarkup(createElement(WelcomeDialog, {
      language,
      onClose: () => undefined,
      onStart: () => undefined,
    }));

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain(heading);
    expect(html).toContain(action);
    expect((html.match(/class="welcome-step"/g) || []).length).toBe(6);
  });

  it("states the local-first and authentication boundaries", () => {
    const html = renderToStaticMarkup(createElement(WelcomeDialog, {
      language: "en",
      onClose: () => undefined,
      onStart: () => undefined,
    }));

    expect(html).toContain("Local matching works without an AI provider");
    expect(html).toContain("PolyU passwords, SSO cookies, and verification codes are never saved");
    expect(html).toContain("Chrome must be running");
  });
});
