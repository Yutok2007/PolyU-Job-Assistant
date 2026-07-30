import type { JobCategory, JobPosting } from "../types";
import type { JobWatchFilters } from "./types";

export const JOB_WATCH_CATEGORIES: readonly JobCategory[] = [
  "graduate",
  "part-time",
  "temporary",
  "internship",
  "work-on-campus",
];

export const DEFAULT_JOB_WATCH_FILTERS: JobWatchFilters = {
  useProfileCategories: true,
  jobCategories: [],
  includeKeywords: [],
  excludeKeywords: [],
  locations: [],
};

function normalizeText(value: string): string {
  return value.normalize("NFKC").toLocaleLowerCase().replace(/\s+/g, " ").trim();
}

function normalizeList(value: unknown, maxItems = 30): string[] {
  if (!Array.isArray(value)) return [];
  const normalized = value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.normalize("NFKC").replace(/\s+/g, " ").trim().slice(0, 100))
    .filter(Boolean);
  return [...new Set(normalized)].slice(0, maxItems);
}

export function normalizeJobWatchFilters(value: Partial<JobWatchFilters> | undefined): JobWatchFilters {
  const categorySet = new Set<JobCategory>(JOB_WATCH_CATEGORIES);
  return {
    useProfileCategories: value?.useProfileCategories !== false,
    jobCategories: Array.isArray(value?.jobCategories)
      ? [...new Set(value.jobCategories.filter((category): category is JobCategory => categorySet.has(category as JobCategory)))]
      : [],
    includeKeywords: normalizeList(value?.includeKeywords),
    excludeKeywords: normalizeList(value?.excludeKeywords),
    locations: normalizeList(value?.locations),
  };
}

export function resolveJobWatchCategories(
  filters: JobWatchFilters,
  profileCategories: JobCategory[],
): JobCategory[] {
  return [...new Set(filters.useProfileCategories ? profileCategories : filters.jobCategories)]
    .filter((category): category is JobCategory => JOB_WATCH_CATEGORIES.includes(category));
}

export function matchesJobWatchTextFilters(
  job: Pick<JobPosting, "title" | "company" | "description" | "location">,
  filters: Pick<JobWatchFilters, "includeKeywords" | "excludeKeywords" | "locations">,
): boolean {
  const searchable = normalizeText([job.title, job.company, job.description].filter(Boolean).join(" "));
  const location = normalizeText(job.location || "");
  const includeKeywords = normalizeList(filters.includeKeywords).map(normalizeText);
  const excludeKeywords = normalizeList(filters.excludeKeywords).map(normalizeText);
  const locations = normalizeList(filters.locations).map(normalizeText);

  if (excludeKeywords.some((keyword) => searchable.includes(keyword))) return false;
  if (includeKeywords.length && !includeKeywords.some((keyword) => searchable.includes(keyword))) return false;
  if (locations.length && !locations.some((candidate) => location.includes(candidate))) return false;
  return true;
}
