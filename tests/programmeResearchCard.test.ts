import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { JOB_DATA_CONSENT_VERSION } from "../src/aiConsent";
import { createTranslator } from "../src/i18n";
import { ProgrammeResearchCard } from "../src/options/ProgrammeResearchCard";
import {
  DEFAULT_PROFILE,
  DEFAULT_PROVIDER_SETTINGS,
  type ProgrammeKnowledge,
} from "../src/types";

const profile = {
  ...DEFAULT_PROFILE,
  degree: "BEng",
  major: "Electrical Engineering",
  department: "Department of Electrical and Electronic Engineering",
  programmeCode: "42470",
  programmeAcademicYear: "2026/27",
};

const providers = {
  ...DEFAULT_PROVIDER_SETTINGS,
  selected: "openai" as const,
  jobDataConsent: true,
  jobDataConsentVersion: JOB_DATA_CONSENT_VERSION,
  openai: { ...DEFAULT_PROVIDER_SETTINGS.openai, apiKey: "test-key" },
};

const knowledge: ProgrammeKnowledge = {
  queryKey: "beng|electrical engineering|42470|2026/27|department of electrical and electronic engineering",
  programmeName: "Bachelor of Engineering in Electrical Engineering",
  programmeCode: "42470",
  degreeLevel: "Undergraduate",
  department: "Department of Electrical and Electronic Engineering",
  academicYear: "2026/27",
  coreDomains: ["Power systems", "Control"],
  coreSubjects: ["Circuit analysis"],
  curriculumExposure: ["Embedded systems"],
  careerAreas: ["Electrical engineering"],
  summary: "Official programme material covers electrical systems and control.",
  confidence: 88,
  identityStatus: "exact",
  status: "researched",
  sources: [{
    title: "PolyU Electrical Engineering programme",
    url: "https://www.polyu.edu.hk/study/ug/2026/electrical-engineering",
  }],
  provider: "openai",
  language: "en",
  researchedAt: new Date().toISOString(),
};

function renderCard(currentKnowledge?: ProgrammeKnowledge): string {
  return renderToStaticMarkup(createElement(ProgrammeResearchCard, {
    language: "en",
    profile,
    providers,
    knowledge: currentKnowledge,
    t: createTranslator("en"),
    onProfileFieldChange: () => undefined,
    onKnowledgeChange: () => undefined,
    onOpenAiSettings: () => undefined,
  }));
}

describe("official PolyU programme research card", () => {
  it("starts in a local-only state and exposes research only as a button", () => {
    const html = renderCard();
    expect(html).toContain("Official PolyU programme context");
    expect(html).toContain("Research official programme");
    expect(html).not.toContain("AI_RESEARCH_PROGRAMME");
    expect(html).not.toContain("PolyU Electrical Engineering programme");
  });

  it("renders verified curriculum evidence and safe official links", () => {
    const html = renderCard(knowledge);
    expect(html).toContain("Official programme verified");
    expect(html).toContain("Power systems");
    expect(html).toContain("Circuit analysis");
    expect(html).toContain("Electrical engineering");
    expect(html).toContain('href="https://www.polyu.edu.hk/study/ug/2026/electrical-engineering"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noreferrer"');
    expect(html).toContain("never proves");
    expect(html).toContain("possess a listed skill");
  });

  it("directs unsupported providers to AI settings without enabling research", () => {
    const html = renderToStaticMarkup(createElement(ProgrammeResearchCard, {
      language: "en",
      profile,
      providers: DEFAULT_PROVIDER_SETTINGS,
      t: createTranslator("en"),
      onProfileFieldChange: () => undefined,
      onKnowledgeChange: () => undefined,
      onOpenAiSettings: () => undefined,
    }));
    expect(html).toContain("DeepSeek does not currently provide a verified source-backed search route");
    expect(html).toContain("Configure OpenAI or Gemini");
    expect(html).toContain("disabled");
  });
});
