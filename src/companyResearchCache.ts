import { normalize } from "./analysis/scoring";
import type { AiProvider, CompanyCredibilityResearch, Language } from "./types";

const CACHE_KEY = "companyCredibilityCacheV3";
const RESEARCHED_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const LIMITED_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const CACHE_MAX_ENTRIES = 200;

type CompanyResearchCache = Record<string, CompanyCredibilityResearch>;
export interface CompanyResearchCacheScope {
  provider: AiProvider;
  language: Language;
}

export function normalizeCompanyName(company: string): string {
  return normalize(company).slice(0, 240);
}

function cacheKey(company: string, location: string, scope: CompanyResearchCacheScope): string {
  return `${scope.provider}|${scope.language}|${normalizeCompanyName(company)}|${normalize(location).slice(0, 160)}`;
}

export async function getCachedCompanyResearch(
  company: string,
  location: string,
  scope: CompanyResearchCacheScope,
  now = Date.now(),
): Promise<CompanyCredibilityResearch | null> {
  const key = cacheKey(company, location, scope);
  if (!normalizeCompanyName(company)) return null;
  const stored = await chrome.storage.local.get(CACHE_KEY);
  const cache = (stored[CACHE_KEY] || {}) as CompanyResearchCache;
  const value = cache[key];
  const researchedAt = value?.researchedAt ? Date.parse(value.researchedAt) : Number.NaN;
  const ttl = value?.status === "researched" ? RESEARCHED_CACHE_TTL_MS : LIMITED_CACHE_TTL_MS;
  if (!value || !Number.isFinite(researchedAt) || now - researchedAt > ttl) return null;
  return { ...value, cached: true };
}

export async function saveCompanyResearch(result: CompanyCredibilityResearch, scope: CompanyResearchCacheScope): Promise<void> {
  if (!result.normalizedCompany || result.status === "unsupported" || result.status === "failed") return;
  const stored = await chrome.storage.local.get(CACHE_KEY);
  const cache = (stored[CACHE_KEY] || {}) as CompanyResearchCache;
  cache[cacheKey(result.company, result.location || "", scope)] = { ...result, cached: false };
  const entries = Object.entries(cache)
    .sort(([, left], [, right]) => Date.parse(right.researchedAt) - Date.parse(left.researchedAt))
    .slice(0, CACHE_MAX_ENTRIES);
  await chrome.storage.local.set({ [CACHE_KEY]: Object.fromEntries(entries) });
}
