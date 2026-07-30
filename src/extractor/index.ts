import type { JobPosting } from "../types";
import { isExpiredJob } from "../analysis/jobFreshness";
import { boardAccessStatus } from "../boardAccess";
import { detectJobCategories } from "../analysis/jobCategories";

const jobElements = new Map<string, HTMLElement>();
const originalDisplays = new WeakMap<HTMLElement, string>();

function clean(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

function asArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(clean).filter(Boolean);
  const text = clean(value);
  return text ? text.split(/[,;|，；、]/).map(clean).filter(Boolean) : [];
}

function hash(value: string): string {
  let result = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 16777619);
  }
  return (result >>> 0).toString(36);
}

function absoluteUrl(value: string): string {
  try {
    return new URL(value, window.location.href).href;
  } catch {
    return window.location.href;
  }
}

function polyuJobPostId(value: string): string | null {
  try {
    const url = new URL(value, window.location.href);
    const id = url.searchParams.get("id") || "";
    return url.hostname.toLocaleLowerCase() === "jobboard-sao.polyu.edu.hk"
      && url.pathname.replace(/\/+$/, "") === "/job-posts"
      && /^\d+$/.test(id)
      ? id
      : null;
  } catch {
    return null;
  }
}

function organizationName(value: unknown): string {
  if (typeof value === "object" && value !== null && "name" in value) {
    return clean((value as { name?: unknown }).name);
  }
  return clean(value);
}

function locationName(value: unknown): string {
  if (Array.isArray(value)) return value.map(locationName).filter(Boolean).join(", ");
  if (typeof value !== "object" || value === null) return clean(value);
  const record = value as Record<string, unknown>;
  const address = record.address as Record<string, unknown> | undefined;
  return clean(
    [address?.addressLocality, address?.addressRegion, address?.addressCountry]
      .map(clean)
      .filter(Boolean)
      .join(", ") || record.name,
  );
}

function flattenJsonLd(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.flatMap(flattenJsonLd);
  if (typeof value !== "object" || value === null) return [];
  const record = value as Record<string, unknown>;
  return [record, ...flattenJsonLd(record["@graph"])];
}

function extractJsonLdJobs(root: Document): JobPosting[] {
  const results: JobPosting[] = [];
  root.querySelectorAll('script[type="application/ld+json"]').forEach((script) => {
    try {
      const records = flattenJsonLd(JSON.parse(script.textContent || "null"));
      records.forEach((record) => {
        const types = asArray(record["@type"]);
        if (!types.some((type) => type.toLowerCase() === "jobposting")) return;
        const title = clean(record.title || record.name);
        const description = clean(record.description);
        if (title.length < 3 || (!description && !record.url)) return;
        const company = organizationName(record.hiringOrganization);
        const url = absoluteUrl(clean(record.url) || window.location.href);
        results.push({
          id: `json-${hash(`${url}|${title}|${company}`)}`,
          title,
          company,
          description,
          requiredSkills: asArray(record.skills || record.qualifications),
          preferredMajors: asArray(record.educationRequirements),
          location: locationName(record.jobLocation || record.applicantLocationRequirements),
          internshipPeriod: clean(record.employmentDuration || record.appointmentPeriod),
          postingDate: clean(record.datePosted),
          closingDate: clean(record.validThrough),
          startDate: clean(record.jobStartDate || record.startDate),
          endDate: clean(record.jobEndDate || record.endDate),
          workingHours: clean(record.workHours),
          categories: detectJobCategories(record.employmentType, title, description),
          url,
          source: "json-ld",
        });
      });
    } catch {
      // Ignore malformed third-party structured data rather than blocking the page.
    }
  });
  return results;
}

function labelledValue(text: string, labels: string[]): string {
  for (const label of labels) {
    const expression = new RegExp(`(?:^|\\n)\\s*${label}\\s*[:：-]\\s*([^\\n]{2,120})`, "i");
    const match = text.match(expression);
    if (match?.[1]) return clean(match[1]);
  }
  return "";
}

function elementTextSegments(element: HTMLElement): string[] {
  const values = [
    ...[...element.querySelectorAll<HTMLElement>("*")]
      .filter((child) => child.childElementCount === 0)
      .map((child) => clean(child.innerText || child.textContent)),
  ];
  if (!element.childElementCount) values.unshift(clean(element.innerText || element.textContent));
  return [...new Set(values.filter((value) => value.length >= 2 && value.length <= 240))];
}

function categoriesForElement(element: HTMLElement, ...fallback: unknown[]): JobPosting["categories"] {
  return detectJobCategories(...elementTextSegments(element), ...fallback);
}

function closestJobContainer(anchor: HTMLAnchorElement): HTMLElement | null {
  const semantic = anchor.closest<HTMLElement>('article, li, tr, [role="listitem"], [data-job-id], [data-testid*="job"]');
  if (semantic) return semantic;
  const routeId = polyuJobPostId(anchor.href);
  if (routeId) {
    let current: HTMLElement | null = anchor;
    for (let depth = 0; current && depth < 7; depth += 1, current = current.parentElement) {
      const text = clean(current.innerText || current.textContent);
      const ownLink = current instanceof HTMLAnchorElement && current.matches('a[href*="job-posts"]') ? [current] : [];
      const linkedIds = new Set(
        [...ownLink, ...current.querySelectorAll<HTMLAnchorElement>('a[href*="job-posts"]')]
          .map((link) => polyuJobPostId(link.href))
          .filter(Boolean),
      );
      if (linkedIds.size === 1 && linkedIds.has(routeId) && text.length >= 20 && text.length <= 2_000
        && categoriesForElement(current, text).length) return current;
    }
  }
  return anchor.parentElement;
}

function credibleTitle(anchor: HTMLAnchorElement, container: HTMLElement): string {
  const heading = container.querySelector<HTMLElement>("h1, h2, h3, h4, [role=heading]");
  const headingText = clean(heading?.innerText || heading?.textContent);
  if (headingText.length >= 3 && headingText.length <= 180) return headingText;
  const ariaLabel = clean(anchor.getAttribute("aria-label"));
  if (ariaLabel.length >= 3 && ariaLabel.length <= 180) return ariaLabel;
  const lines = (container.innerText || container.textContent || "").split(/\n+/).map(clean).filter(Boolean);
  const candidates = [...lines, ...elementTextSegments(container)];
  const candidate = candidates.find((line) => line.length >= 3 && line.length <= 180
    && !detectJobCategories(line).length
    && !/^(?:posted|closing|ref\.?\s*no|view|apply|bookmark)/i.test(line));
  if (candidate) return candidate;
  const anchorText = clean(anchor.innerText || anchor.textContent);
  return anchorText.length >= 3 && anchorText.length <= 180 ? anchorText : "";
}

function isCredibleCandidate(title: string, text: string, href: string): boolean {
  if (title.length < 3 || title.length > 180) return false;
  if (text.length < 20 || text.length > 20_000) return false;
  if (/log\s*in|sign\s*in|privacy|accessibility/i.test(title)) return false;
  return Boolean(polyuJobPostId(href)) || /(?:\/jobs?(?:\/|\?|$)|job[_-]?id|vacanc|position)/i.test(href);
}

function inferCompany(rawText: string, title: string): string {
  const labelled = labelledValue(rawText, ["company", "employer", "organisation", "organization"]);
  if (labelled) return labelled;
  const lines = rawText.split(/\n+/).map(clean).filter(Boolean);
  const titleIndex = lines.findIndex((line) => line === title || line.includes(title) || title.includes(line));
  if (titleIndex < 0) return "";
  return lines.slice(titleIndex + 1).find((line) => line.length >= 2 && line.length <= 180
    && !detectJobCategories(line).length
    && !/^(?:posted|closing|ref\.?\s*no|vacanc|view|apply|bookmark)/i.test(line)) || "";
}

function extractSemanticJobs(root: Document): JobPosting[] {
  const results: JobPosting[] = [];
  const selectors = [
    'a[href*="/job/"]', 'a[href*="/jobs/"]', 'a[href*="jobId"]', 'a[href*="jobid"]',
    'a[href*="/job-posts"][href*="id="]', 'a[href*="vacanc"]', 'a[href*="position"]', '[data-job-id] a[href]',
  ];
  root.querySelectorAll<HTMLAnchorElement>(selectors.join(",")).forEach((anchor) => {
    const container = closestJobContainer(anchor);
    if (!container) return;
    const title = credibleTitle(anchor, container);
    const rawText = container.innerText || container.textContent || "";
    const text = clean(rawText);
    const url = absoluteUrl(anchor.href);
    if (!isCredibleCandidate(title, text, url)) return;
    const company = inferCompany(rawText, title);
    const location = labelledValue(rawText, ["location", "work location"]);
    const period = labelledValue(rawText, ["period", "duration", "internship period", "employment period"]);
    const postingDate = labelledValue(rawText, ["posting date", "posted on"]);
    const closingDate = labelledValue(rawText, ["closing date", "application deadline"]);
    const skills = asArray(labelledValue(rawText, ["skills", "requirements", "required skills"]));
    const majors = asArray(labelledValue(rawText, ["major", "discipline", "department", "programme"]));
    const categories = categoriesForElement(container, rawText, title);
    const routeId = polyuJobPostId(url);
    const id = routeId ? `polyu-${routeId}` : `dom-${hash(`${url}|${title}|${company}`)}`;
    if (results.some((job) => job.id === id)) return;
    results.push({
      id,
      title,
      company,
      description: text,
      requiredSkills: skills,
      preferredMajors: majors,
      location,
      internshipPeriod: period,
      postingDate,
      closingDate,
      categories,
      url,
      source: "semantic-dom",
    });
    jobElements.set(id, container);
  });
  return results;
}

export function extractJobs(root: Document = document): JobPosting[] {
  jobElements.clear();
  if (!root.location || boardAccessStatus(root.location) !== "connected") return [];
  const structured = extractJsonLdJobs(root);
  const semantic = extractSemanticJobs(root);
  const deduped = new Map<string, JobPosting>();
  const keyFor = (job: JobPosting): string => {
    const routeId = polyuJobPostId(job.url);
    return routeId ? `polyu-${routeId}` : `${job.url}|${job.title.toLowerCase()}`;
  };
  const semanticByKey = new Map(semantic.map((job) => [keyFor(job), job]));
  structured.forEach((job) => {
    const key = keyFor(job);
    const domJob = semanticByKey.get(key);
    deduped.set(key, domJob ? {
      ...domJob,
      ...job,
      id: domJob.id,
      company: job.company || domJob.company,
      description: job.description || domJob.description,
      requiredSkills: job.requiredSkills.length ? job.requiredSkills : domJob.requiredSkills,
      preferredMajors: job.preferredMajors.length ? job.preferredMajors : domJob.preferredMajors,
      location: job.location || domJob.location,
      internshipPeriod: job.internshipPeriod || domJob.internshipPeriod,
      postingDate: job.postingDate || domJob.postingDate,
      closingDate: job.closingDate || domJob.closingDate,
      startDate: job.startDate || domJob.startDate,
      endDate: job.endDate || domJob.endDate,
      workingHours: job.workingHours || domJob.workingHours,
      categories: job.categories.length ? job.categories : domJob.categories,
    } : job);
  });
  semantic.forEach((job) => {
    const key = keyFor(job);
    if (!deduped.has(key)) deduped.set(key, job);
  });
  return [...deduped.values()].filter((job) => !isExpiredJob(job));
}

export function applyJobVisibility(hiddenIds: Set<string>): void {
  jobElements.forEach((element, id) => {
    if (!originalDisplays.has(element)) originalDisplays.set(element, element.style.display);
    element.style.display = hiddenIds.has(id) ? "none" : (originalDisplays.get(element) || "");
  });
}

export function restoreJobVisibility(): void {
  jobElements.forEach((element) => {
    element.style.display = originalDisplays.get(element) || "";
  });
}
