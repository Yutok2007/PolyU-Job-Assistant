import { getPreferences, getPublicState, getStoredState } from "../storage";
import { hasCurrentJobDataConsent } from "../aiConsent";
import { restrictVaultSessionAccess, VaultLockedError } from "../vault";
import { aiLanguageName, createTranslator, type Translate } from "../i18n";
import { detectJobCategories } from "../analysis/jobCategories";
import {
  DEFAULT_PREFERENCES,
  DEFAULT_PROFILE,
  DEFAULT_PROVIDER_SETTINGS,
  type AiJobResult,
  type JobPosting,
  type Language,
  type ScoreBreakdown,
  type StudentProfile,
  type StructuredSearchFilters,
} from "../types";

interface AnalyzeJobsMessage {
  type: "AI_ANALYZE_JOBS";
  jobs: JobPosting[];
}

interface ParseQueryMessage {
  type: "AI_PARSE_QUERY";
  query: string;
}

interface PublicStateMessage {
  type: "GET_PUBLIC_STATE";
}

interface ParseCvMessage {
  type: "AI_PARSE_CV";
  cvText: string;
}

interface OpenSettingsMessage {
  type: "OPEN_SETTINGS";
  section: "profile" | "matching" | "ai" | "security";
}

type RuntimeMessage = AnalyzeJobsMessage | ParseQueryMessage | PublicStateMessage | ParseCvMessage | OpenSettingsMessage;

void restrictVaultSessionAccess().catch(() => undefined);

chrome.runtime.onInstalled.addListener(async (details) => {
  await restrictVaultSessionAccess();
  const stored = await chrome.storage.local.get(["profile", "preferences", "providers", "encryptedVault"]);
  const updates: Record<string, unknown> = {
    preferences: stored.preferences || { ...DEFAULT_PREFERENCES, language: detectedLanguage() },
  };
  if (!stored.encryptedVault) {
    updates.profile = stored.profile || DEFAULT_PROFILE;
    updates.providers = stored.providers || DEFAULT_PROVIDER_SETTINGS;
  }
  await chrome.storage.local.set(updates);
  if (details.reason === "install") await chrome.runtime.openOptionsPage();
});

function detectedLanguage(): Language {
  const browserLanguage = chrome.i18n.getUILanguage().toLowerCase();
  if (browserLanguage.startsWith("zh-tw") || browserLanguage.startsWith("zh-hk") || browserLanguage.startsWith("zh-mo")) return "zh-TW";
  if (browserLanguage.startsWith("zh")) return "zh-CN";
  return "en";
}

chrome.runtime.onMessage.addListener((message: RuntimeMessage, _sender, sendResponse) => {
  if (message?.type === "OPEN_SETTINGS") {
    const allowed = new Set(["profile", "matching", "ai", "security"]);
    const section = allowed.has(message.section) ? message.section : "profile";
    chrome.tabs.create({ url: chrome.runtime.getURL(`options.html#${section}`) })
      .then(() => sendResponse({ ok: true }))
      .catch((error: unknown) => sendResponse({ ok: false, error: errorMessage(error) }));
    return true;
  }
  if (message?.type === "GET_PUBLIC_STATE") {
    getPublicState()
      .then((state) => sendResponse({ ok: true, state }))
      .catch(async (error: unknown) => {
        const preferences = await getPreferences();
        sendResponse({
          ok: false,
          code: error instanceof VaultLockedError ? "VAULT_LOCKED" : "STATE_ERROR",
          error: errorMessage(error),
          preferences,
        });
      });
    return true;
  }
  if (message?.type === "AI_ANALYZE_JOBS") {
    analyzeJobs(message.jobs)
      .then((results) => sendResponse({ ok: true, results }))
      .catch((error: unknown) => sendResponse({ ok: false, error: errorMessage(error) }));
    return true;
  }
  if (message?.type === "AI_PARSE_CV") {
    parseCvProfile(message.cvText)
      .then((profile) => sendResponse({ ok: true, profile }))
      .catch((error: unknown) => sendResponse({ ok: false, error: errorMessage(error) }));
    return true;
  }
  if (message?.type === "AI_PARSE_QUERY") {
    parseNaturalLanguageQuery(message.query)
      .then((filters) => sendResponse({ ok: true, filters }))
      .catch((error: unknown) => sendResponse({ ok: false, error: errorMessage(error) }));
    return true;
  }
  return false;
});

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unexpected AI provider error";
}

async function providerText(system: string, user: string): Promise<string> {
  const { providers, preferences } = await getStoredState();
  const t = createTranslator(preferences.language);
  const provider = providers.selected;
  const config = providers[provider];
  if (!config.apiKey.trim()) {
    throw new Error(t("apiKeyRequired", { provider: providerName(provider) }));
  }
  const localizedSystem = `${system} Write user-facing explanation text in ${aiLanguageName(preferences.language)}.`;

  if (provider === "gemini") {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:generateContent?key=${encodeURIComponent(config.apiKey)}`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: localizedSystem }] },
        contents: [{ role: "user", parts: [{ text: user }] }],
        generationConfig: { temperature: 0.1, responseMimeType: "application/json" },
      }),
    });
    const body = await readProviderResponse(response, t);
    const text = body?.candidates?.[0]?.content?.parts
      ?.map((part: { text?: string }) => part.text || "")
      .join("");
    if (!text) throw new Error(t("providerEmpty", { provider: "Gemini" }));
    return text;
  }

  const endpoint = provider === "deepseek"
    ? "https://api.deepseek.com/chat/completions"
    : "https://api.openai.com/v1/chat/completions";
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: localizedSystem },
        { role: "user", content: user },
      ],
    }),
  });
  const body = await readProviderResponse(response, t);
  const text = body?.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text.trim()) {
    throw new Error(t("providerEmpty", { provider: providerName(provider) }));
  }
  return text;
}

async function readProviderResponse(response: Response, t: Translate): Promise<any> {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const providerMessage = body?.error?.message || body?.message;
    throw new Error(providerMessage || t("aiRequestStatus", { status: response.status }));
  }
  return body;
}

function providerName(provider: "deepseek" | "openai" | "gemini"): string {
  return provider === "openai" ? "OpenAI" : provider === "gemini" ? "Gemini" : "DeepSeek";
}

function parseJson(text: string, t: Translate): Record<string, unknown> {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const parsed = JSON.parse(cleaned);
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error(t("invalidJson"));
  }
  return parsed as Record<string, unknown>;
}

function clampScore(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function shortString(value: unknown, limit = 500): string {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

function stringArray(value: unknown, limit = 24): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((item): item is string => typeof item === "string").map((item) => item.trim()).filter(Boolean))]
    .slice(0, limit)
    .map((item) => item.slice(0, 240));
}

function scoreBreakdown(value: unknown): Partial<ScoreBreakdown> | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const record = value as Record<string, unknown>;
  const result: Partial<ScoreBreakdown> = {};
  for (const key of ["major", "skills", "interests", "location", "period"] as const) {
    const score = clampScore(record[key]);
    if (score !== undefined) result[key] = score;
  }
  return Object.keys(result).length ? result : undefined;
}

async function parseCvProfile(cvText: string): Promise<Partial<StudentProfile>> {
  const source = cvText.trim().slice(0, 30_000);
  if (source.length < 20) throw new Error("The CV does not contain enough readable text.");
  const system = [
    "Extract a student candidate profile from the supplied CV text.",
    "Use only explicit evidence. Use empty strings or empty arrays when information is absent; never infer protected or personal attributes.",
    "Return valid JSON only with these keys:",
    "fullName,email,phone,degree,graduationYear,summary,major,department,yearOfStudy,skills,education,experience,projects,certifications,languages,interestedFields,internshipPeriod,preferredLocations,careerInterests.",
    "All fields are strings except skills, education, experience, projects, certifications, languages, interestedFields, preferredLocations, and careerInterests, which are string arrays.",
  ].join(" ");
  const { preferences } = await getStoredState();
  const parsed = parseJson(await providerText(system, source), createTranslator(preferences.language));
  const profile: Partial<StudentProfile> = {};
  for (const key of ["fullName", "email", "phone", "degree", "graduationYear", "summary", "major", "department", "yearOfStudy", "internshipPeriod"] as const) {
    const value = shortString(parsed[key], key === "summary" ? 1000 : 200);
    if (value) profile[key] = value;
  }
  for (const key of ["skills", "education", "experience", "projects", "certifications", "languages", "interestedFields", "preferredLocations", "careerInterests"] as const) {
    const value = stringArray(parsed[key]);
    if (value.length) profile[key] = value;
  }
  return profile;
}

async function analyzeJobs(jobs: JobPosting[]): Promise<AiJobResult[]> {
  if (!jobs.length) return [];
  const { profile, preferences, providers } = await getStoredState();
  const t = createTranslator(preferences.language);
  if (!hasCurrentJobDataConsent(providers)) throw new Error(t("jobDataConsentRequired"));
  const safeProfile = {
    degree: profile.degree,
    major: profile.major,
    department: profile.department,
    yearOfStudy: profile.yearOfStudy,
    skills: profile.skills,
    interestedFields: profile.interestedFields,
    preferredLocations: profile.preferredLocations,
    careerInterests: profile.careerInterests,
    internshipPeriod: profile.internshipPeriod,
    targetJobCategories: profile.targetJobCategories,
  };
  const safeJobs = jobs.slice(0, 1).map((job) => ({
    id: job.id,
    title: job.title,
    company: job.company,
    location: job.location,
    period: job.internshipPeriod,
    postingDate: job.postingDate || "",
    closingDate: job.closingDate || "",
    startDate: job.startDate || "",
    endDate: job.endDate || "",
    workingHours: job.workingHours || "",
    categories: job.categories,
    description: job.description.slice(0, 20_000),
  }));
  const system = [
    "You are a careful career matching assistant for university students.",
    "Analyze the single supplied job independently. Use only explicit evidence in the supplied matching profile and job-page text. Do not claim to have searched the web.",
    "Extract required skills, relevant or accepted majors, work location, working hours, posting date, closing date, start or commencement date, end date, and employment or appointment period.",
    "Preserve date and time wording from the source. Return an empty string or empty array when a field is absent; never invent a requirement or date.",
    "Score major, skills, interests, location, and period separately from 0 to 100. Use 50 only when evidence needed for a factor is genuinely absent.",
    "Company reputation is an estimate from the disclosed company name and posting context; use 50 when evidence is insufficient.",
    "Classify job categories only as graduate, part-time, temporary, internship, or work-on-campus.",
    "Return valid JSON only: {\"jobs\":[{\"id\":string,\"breakdown\":{\"major\":number,\"skills\":number,\"interests\":number,\"location\":number,\"period\":number},\"extractedJob\":{\"requiredSkills\":string[],\"preferredMajors\":string[],\"location\":string,\"workingHours\":string,\"postingDate\":string,\"closingDate\":string,\"startDate\":string,\"endDate\":string,\"internshipPeriod\":string,\"categories\":string[]},\"matchingReasons\":string[],\"missingSkills\":string[],\"companyReputationScore\":number,\"companyReputationExplanation\":string,\"explanation\":string}]}",
  ].join(" ");
  const text = await providerText(system, JSON.stringify({ profile: safeProfile, jobs: safeJobs }));
  const parsed = parseJson(text, t);
  if (!Array.isArray(parsed.jobs)) throw new Error(t("missingJobs"));
  const allowedIds = new Set(safeJobs.map((job) => job.id));
  return parsed.jobs.flatMap((value): AiJobResult[] => {
    if (typeof value !== "object" || value === null) return [];
    const item = value as Record<string, unknown>;
    if (typeof item.id !== "string" || !allowedIds.has(item.id)) return [];
    const extracted = typeof item.extractedJob === "object" && item.extractedJob !== null
      ? item.extractedJob as Record<string, unknown>
      : {};
    return [{
      id: item.id,
      breakdown: scoreBreakdown(item.breakdown),
      extractedJob: {
        requiredSkills: stringArray(extracted.requiredSkills),
        preferredMajors: stringArray(extracted.preferredMajors),
        location: shortString(extracted.location, 160),
        internshipPeriod: shortString(extracted.internshipPeriod, 160),
        postingDate: shortString(extracted.postingDate, 160),
        closingDate: shortString(extracted.closingDate, 160),
        startDate: shortString(extracted.startDate, 160),
        endDate: shortString(extracted.endDate, 160),
        workingHours: shortString(extracted.workingHours, 300),
        categories: detectJobCategories(stringArray(extracted.categories)),
      },
      matchingReasons: stringArray(item.matchingReasons, 8),
      missingSkills: stringArray(item.missingSkills, 12),
      companyReputationScore: clampScore(item.companyReputationScore),
      companyReputationExplanation: shortString(item.companyReputationExplanation, 500),
      explanation: typeof item.explanation === "string" ? item.explanation.slice(0, 500) : t("aiCompleted"),
    }];
  });
}

async function parseNaturalLanguageQuery(query: string): Promise<StructuredSearchFilters> {
  const { preferences } = await getStoredState();
  const t = createTranslator(preferences.language);
  if (!query.trim()) throw new Error(t("queryRequired"));
  const system = [
    "Convert a student's natural-language job request into filters.",
    "Return valid JSON only with this shape:",
    "{\"keywords\":string[],\"preferredLocations\":string[],\"period\":string,\"minimumScore\":number,\"reputableCompaniesPreferred\":boolean,\"jobCategories\":string[]}.",
    "jobCategories may contain only graduate, part-time, temporary, internship, or work-on-campus.",
    "Keep keywords concise and do not invent requirements.",
  ].join(" ");
  const parsed = parseJson(await providerText(system, query.slice(0, 2000)), t);
  return {
    keywords: Array.isArray(parsed.keywords)
      ? parsed.keywords.filter((value): value is string => typeof value === "string").slice(0, 12)
      : [],
    preferredLocations: Array.isArray(parsed.preferredLocations)
      ? parsed.preferredLocations.filter((value): value is string => typeof value === "string").slice(0, 8)
      : [],
    period: typeof parsed.period === "string" ? parsed.period.slice(0, 120) : "",
    minimumScore: clampScore(parsed.minimumScore) ?? 0,
    reputableCompaniesPreferred: parsed.reputableCompaniesPreferred === true,
    jobCategories: detectJobCategories(stringArray(parsed.jobCategories)),
  };
}
