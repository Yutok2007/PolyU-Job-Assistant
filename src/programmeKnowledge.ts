import type {
  AiProvider,
  ProgrammeIdentityStatus,
  ProgrammeKnowledge,
  ProgrammeResearchSource,
  ProgrammeResearchStatus,
  StudentProfile,
} from "./types";

const SUCCESS_CACHE_MS = 90 * 24 * 60 * 60 * 1_000;
const LIMITED_CACHE_MS = 24 * 60 * 60 * 1_000;

function clean(value: unknown, limit: number): string {
  return typeof value === "string"
    ? value.normalize("NFKC").replace(/\s+/g, " ").trim().slice(0, limit)
    : "";
}

function cleanList(value: unknown, limit = 40): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value
    .filter((item): item is string => typeof item === "string")
    .map((item) => clean(item, 240))
    .filter(Boolean))]
    .slice(0, limit);
}

function officialSource(value: unknown): ProgrammeResearchSource | null {
  if (!value || typeof value !== "object") return null;
  const source = value as Record<string, unknown>;
  const title = clean(source.title, 240);
  const url = clean(source.url, 2_000);
  if (!title || !isOfficialPolyuUrl(url)) return null;
  return { title, url };
}

export function isOfficialPolyuUrl(value: string): boolean {
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLocaleLowerCase().replace(/\.$/, "");
    return url.protocol === "https:"
      && !url.username
      && !url.password
      && hostname !== "jobboard-sao.polyu.edu.hk"
      && (hostname === "polyu.edu.hk" || hostname.endsWith(".polyu.edu.hk"));
  } catch {
    return false;
  }
}

export function programmeQueryKey(
  profile: Pick<StudentProfile, "degree" | "major" | "programmeCode" | "programmeAcademicYear" | "department">,
): string {
  return [profile.degree, profile.major, profile.programmeCode, profile.programmeAcademicYear, profile.department]
    .map((value) => clean(value, 200).toLocaleLowerCase())
    .join("|");
}

export function sanitizeProgrammeKnowledge(value: unknown): ProgrammeKnowledge | undefined {
  if (!value || typeof value !== "object") return undefined;
  const source = value as Record<string, unknown>;
  const queryKey = clean(source.queryKey, 700);
  const programmeName = clean(source.programmeName, 300);
  const researchedAt = clean(source.researchedAt, 80);
  const provider: AiProvider = source.provider === "openai" || source.provider === "gemini"
    ? source.provider
    : "deepseek";
  const identityStatus: ProgrammeIdentityStatus = source.identityStatus === "exact"
    || source.identityStatus === "ambiguous"
    || source.identityStatus === "not-found"
    ? source.identityStatus
    : "not-found";
  const language = source.language === "zh-CN" || source.language === "zh-TW" ? source.language : "en";
  const sources = Array.isArray(source.sources)
    ? source.sources.map(officialSource).filter((item): item is ProgrammeResearchSource => Boolean(item)).slice(0, 8)
    : [];
  const confidence = Math.max(0, Math.min(100, Math.round(Number(source.confidence) || 0)));
  const sourceBacked = (provider === "openai" || provider === "gemini")
    && sources.length > 0
    && confidence >= 60;
  const status: ProgrammeResearchStatus = source.status === "researched"
    && identityStatus === "exact"
    && sourceBacked
    ? "researched"
    : "limited";
  if (!queryKey || !researchedAt) return undefined;
  return {
    queryKey,
    programmeName,
    programmeCode: clean(source.programmeCode, 100),
    degreeLevel: clean(source.degreeLevel, 160),
    department: clean(source.department, 240),
    academicYear: clean(source.academicYear, 80),
    coreDomains: status === "researched" ? cleanList(source.coreDomains) : [],
    coreSubjects: status === "researched" ? cleanList(source.coreSubjects, 60) : [],
    curriculumExposure: status === "researched" ? cleanList(source.curriculumExposure, 60) : [],
    careerAreas: status === "researched" ? cleanList(source.careerAreas) : [],
    summary: clean(source.summary, 1_200),
    confidence: status === "researched" ? confidence : Math.min(confidence, 49),
    identityStatus,
    status,
    sources,
    provider,
    language,
    researchedAt,
    cached: source.cached === true,
  };
}

export function programmeKnowledgeMatchesProfile(
  knowledge: ProgrammeKnowledge | undefined,
  profile: Pick<StudentProfile, "degree" | "major" | "programmeCode" | "programmeAcademicYear" | "department">,
): boolean {
  return Boolean(knowledge && knowledge.queryKey === programmeQueryKey(profile));
}

export function programmeKnowledgeIsFresh(knowledge: ProgrammeKnowledge, now = Date.now()): boolean {
  const researchedAt = Date.parse(knowledge.researchedAt);
  if (!Number.isFinite(researchedAt)) return false;
  const ttl = knowledge.status === "researched" ? SUCCESS_CACHE_MS : LIMITED_CACHE_MS;
  return researchedAt <= now && now - researchedAt < ttl;
}

export function programmeKnowledgeMatchingTerms(knowledge?: ProgrammeKnowledge): string[] {
  if (
    !knowledge
    || knowledge.status !== "researched"
    || knowledge.identityStatus !== "exact"
    || (knowledge.provider !== "openai" && knowledge.provider !== "gemini")
    || knowledge.confidence < 60
    || !knowledge.sources.some((source) => isOfficialPolyuUrl(source.url))
  ) return [];
  return [...new Set([
    knowledge.programmeName,
    ...knowledge.coreDomains,
    ...knowledge.careerAreas,
  ].map((value) => clean(value, 240)).filter(Boolean))];
}

export function programmeKnowledgeIsUsable(
  knowledge: ProgrammeKnowledge | undefined,
  profile: Pick<StudentProfile, "degree" | "major" | "programmeCode" | "programmeAcademicYear" | "department">,
  now = Date.now(),
): knowledge is ProgrammeKnowledge {
  return Boolean(
    knowledge
    && knowledge.status === "researched"
    && knowledge.identityStatus === "exact"
    && (knowledge.provider === "openai" || knowledge.provider === "gemini")
    && knowledge.confidence >= 60
    && knowledge.sources.some((source) => isOfficialPolyuUrl(source.url))
    && programmeKnowledgeMatchesProfile(knowledge, profile)
    && programmeKnowledgeIsFresh(knowledge, now),
  );
}
