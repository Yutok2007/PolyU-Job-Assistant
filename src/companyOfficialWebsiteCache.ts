import { normalize } from "./analysis/scoring";
import { normalizeCompanyName, type CompanyResearchCacheScope } from "./companyResearchCache";
import type { OfficialWebsiteDiscovery } from "./types";

const CACHE_KEY = "companyOfficialWebsiteCacheV1";
const VERIFIED_CACHE_TTL_MS = 90 * 24 * 60 * 60 * 1000;
const INCONCLUSIVE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const CACHE_MAX_ENTRIES = 200;

type OfficialWebsiteCache = Record<string, OfficialWebsiteDiscovery>;

function normalizedLocation(location: string): string {
  return normalize(location).slice(0, 160);
}

function cacheKey(company: string, location: string, scope: CompanyResearchCacheScope): string {
  return [
    scope.provider,
    scope.language,
    normalizeCompanyName(company),
    normalizedLocation(location),
  ].join("|");
}

export async function getCachedOfficialWebsite(
  company: string,
  location: string,
  scope: CompanyResearchCacheScope,
  now = Date.now(),
): Promise<OfficialWebsiteDiscovery | null> {
  if (!normalizeCompanyName(company)) return null;
  const stored = await chrome.storage.local.get(CACHE_KEY);
  const cache = (stored[CACHE_KEY] || {}) as OfficialWebsiteCache;
  const value = cache[cacheKey(company, location, scope)];
  const discoveredAt = value?.discoveredAt ? Date.parse(value.discoveredAt) : Number.NaN;
  const ttl = value?.status === "verified" ? VERIFIED_CACHE_TTL_MS : INCONCLUSIVE_CACHE_TTL_MS;
  if (!value || !Number.isFinite(discoveredAt) || now - discoveredAt > ttl) return null;
  return { ...value, cached: true };
}

export async function saveOfficialWebsite(
  result: OfficialWebsiteDiscovery,
  scope: CompanyResearchCacheScope,
): Promise<void> {
  if (!result.normalizedCompany || result.status === "possible" || result.status === "search-failed") return;
  const stored = await chrome.storage.local.get(CACHE_KEY);
  const cache = (stored[CACHE_KEY] || {}) as OfficialWebsiteCache;
  cache[cacheKey(result.company, result.location, scope)] = { ...result, cached: false };
  const entries = Object.entries(cache)
    .sort(([, left], [, right]) => Date.parse(right.discoveredAt) - Date.parse(left.discoveredAt))
    .slice(0, CACHE_MAX_ENTRIES);
  await chrome.storage.local.set({ [CACHE_KEY]: Object.fromEntries(entries) });
}

export const OFFICIAL_WEBSITE_CACHE_KEY = CACHE_KEY;
