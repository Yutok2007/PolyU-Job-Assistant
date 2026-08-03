import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ApiHelpPanel, API_PROVIDER_LINKS } from "../src/options/ApiHelpPanel";

describe("API beginner help", () => {
  it.each([
    ["en", "New to APIs?", "An API is a controlled bridge"],
    ["zh-CN", "第一次接触 API", "API 是一座受控的桥梁"],
    ["zh-TW", "第一次接觸 API", "API 是一座受控的橋樑"],
  ] as const)("explains API use in %s", (language, summary, title) => {
    const html = renderToStaticMarkup(createElement(ApiHelpPanel, {
      language,
      selectedProvider: "openai",
    }));
    expect(html).toContain("<details");
    expect(html).toContain(summary);
    expect(html).toContain(title);
    expect((html.match(/class="api-help-flow-head"/g) || []).length).toBe(3);
  });

  it("uses verified official key and documentation destinations", () => {
    const html = renderToStaticMarkup(createElement(ApiHelpPanel, {
      language: "en",
      selectedProvider: "gemini",
    }));
    for (const provider of Object.values(API_PROVIDER_LINKS)) {
      expect(html).toContain(`href="${provider.create}"`);
      expect(html).toContain(`href="${provider.guide}"`);
    }
    expect(html).toContain('class="selected"');
    expect(html).toContain("It is not your PolyU password");
    expect(html).toContain("API usage may have quotas or charges");
  });
});
