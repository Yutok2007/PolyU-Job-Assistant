import type { JobPosting } from "../types";
import { detectJobCategories } from "../analysis/jobCategories";
import { isExpiredJob } from "../analysis/jobFreshness";

const BOARD_ORIGIN = "https://jobboard-sao.polyu.edu.hk";
const MAX_DETAIL_HTML = 1_500_000;
const FETCH_ATTEMPTS = 2;
const DYNAMIC_FRAME_TIMEOUT_MS = 15_000;
let dynamicFrameQueue: Promise<unknown> = Promise.resolve();

export interface JobDetailCrawlResult {
  jobs: JobPosting[];
  verifiedIds: string[];
  failedIds: string[];
  expiredIds: string[];
}

function jobPostId(value: string): string | null {
  try {
    const url = new URL(value, window.location.href);
    const id = url.searchParams.get("id") || "";
    return url.origin === BOARD_ORIGIN && url.pathname.replace(/\/+$/, "") === "/job-posts" && /^\d+$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

function clean(value: unknown): string {
  return typeof value === "string" ? value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : "";
}

function normalizedWords(value: string): string[] {
  return clean(value).toLocaleLowerCase().normalize("NFKC").split(/[^\p{L}\p{N}+#.]+/u).filter((word) => word.length >= 2);
}

function titleMatches(expected: string, candidate: string): boolean {
  const expectedText = clean(expected).toLocaleLowerCase().normalize("NFKC");
  const candidateText = clean(candidate).toLocaleLowerCase().normalize("NFKC");
  if (!expectedText || !candidateText) return false;
  if (candidateText.includes(expectedText) || expectedText.includes(candidateText)) return true;
  const expectedWords = [...new Set(normalizedWords(expected))].slice(0, 12);
  if (expectedWords.length < 2) return false;
  const candidateWords = new Set(normalizedWords(candidate));
  const matches = expectedWords.filter((word) => candidateWords.has(word)).length;
  return matches >= 2 && matches / expectedWords.length >= 0.6;
}

function asArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(clean).filter(Boolean).slice(0, 30);
  const text = clean(value);
  return text ? text.split(/[,;|，；、]/).map(clean).filter(Boolean).slice(0, 30) : [];
}

function flattenJsonLd(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.flatMap(flattenJsonLd);
  if (typeof value !== "object" || value === null) return [];
  const record = value as Record<string, unknown>;
  return [record, ...flattenJsonLd(record["@graph"])];
}

function labelledValue(text: string, labels: string[]): string {
  for (const label of labels) {
    const match = text.match(new RegExp(`(?:^|\\n)\\s*${label}\\s*[:：-]\\s*([^\\n]{2,180})`, "i"));
    if (match?.[1]) return clean(match[1]);
  }
  return "";
}

export function parseJobDetailHtml(html: string, expectedTitle = ""): Partial<JobPosting> | null {
  const document = new DOMParser().parseFromString(html.slice(0, MAX_DETAIL_HTML), "text/html");
  if (document.querySelector('input[type="password"]') || /(?:sign|log)\s*in\s*(?:to|with)\s*(?:polyu|continue)/i.test(document.body.textContent || "")) return null;

  for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const posting = flattenJsonLd(JSON.parse(script.textContent || "null")).find((record) => {
        const types = asArray(record["@type"]);
        return types.some((type) => type.toLocaleLowerCase() === "jobposting")
          && (!expectedTitle || titleMatches(expectedTitle, clean(record.title || record.name)));
      });
      if (posting) {
        const locationValue = posting.jobLocation as Record<string, unknown> | undefined;
        const address = locationValue?.address as Record<string, unknown> | undefined;
        const startDate = clean(posting.jobStartDate || posting.startDate);
        const endDate = clean(posting.jobEndDate || posting.endDate);
        return {
          description: clean(posting.description),
          requiredSkills: asArray(posting.skills || posting.qualifications || posting.responsibilities),
          preferredMajors: asArray(posting.educationRequirements),
          location: clean([address?.addressLocality, address?.addressRegion, address?.addressCountry].map(clean).filter(Boolean).join(", ") || locationValue?.name),
          internshipPeriod: clean(posting.employmentDuration || posting.appointmentPeriod || [startDate, endDate].filter(Boolean).join(" – ")),
          postingDate: clean(posting.datePosted),
          closingDate: clean(posting.validThrough),
          startDate,
          endDate,
          workingHours: clean(posting.workHours),
          categories: detectJobCategories(posting.employmentType, posting.title, posting.description),
        };
      }
    } catch {
      // A malformed third-party JSON-LD block must not abort the remaining safe fallbacks.
    }
  }

  const main = document.querySelector("main, article, [role=main]");
  const rawText = main?.textContent?.replace(/\r/g, "\n").trim() || "";
  const text = clean(rawText);
  if (text.length < 80 || (expectedTitle && !titleMatches(expectedTitle, text))) return null;
  return {
    description: text.slice(0, 20_000),
    requiredSkills: asArray(labelledValue(rawText, ["skills", "requirements", "required skills", "qualifications"])),
    preferredMajors: asArray(labelledValue(rawText, ["major", "discipline", "department", "programme"])),
    location: labelledValue(rawText, ["location", "work location", "工作地点", "工作地點"]),
    internshipPeriod: labelledValue(rawText, ["appointment period", "employment period", "internship period", "period", "duration", "聘用期", "工作周期", "工作期間"]),
    postingDate: labelledValue(rawText, ["posting date", "posted on", "发布日期", "刊登日期"]),
    closingDate: labelledValue(rawText, ["closing date", "application deadline", "截止日期"]),
    startDate: labelledValue(rawText, ["target commencement date", "commencement date", "start date", "开始日期", "開始日期"]),
    endDate: labelledValue(rawText, ["end date", "completion date", "结束日期", "結束日期"]),
    workingHours: labelledValue(rawText, ["working hours", "work hours", "工作时间", "工作時間"]),
    categories: detectJobCategories(rawText),
  };
}

function mergeDetail(job: JobPosting, detail: Partial<JobPosting>, source: NonNullable<JobPosting["detailCrawlSource"]>): JobPosting {
  return {
    ...job,
    description: detail.description && detail.description.length > job.description.length ? detail.description : job.description,
    requiredSkills: detail.requiredSkills?.length ? detail.requiredSkills : job.requiredSkills,
    preferredMajors: detail.preferredMajors?.length ? detail.preferredMajors : job.preferredMajors,
    location: detail.location || job.location,
    internshipPeriod: detail.internshipPeriod || job.internshipPeriod,
    postingDate: detail.postingDate || job.postingDate,
    closingDate: detail.closingDate || job.closingDate,
    startDate: detail.startDate || job.startDate,
    endDate: detail.endDate || job.endDate,
    workingHours: detail.workingHours || job.workingHours,
    detailCrawlStatus: "verified",
    detailCrawlSource: source,
    categories: job.categories.length ? job.categories : (detail.categories || []),
  };
}

export function extractRenderedJobDetail(job: JobPosting, root: Document = document): Partial<JobPosting> | null {
  const targetId = jobPostId(job.url);
  const currentId = jobPostId(root.location?.href || "");
  if (!targetId || targetId !== currentId) return null;
  const normalizedTitle = clean(job.title).toLocaleLowerCase();
  const headings = [...root.querySelectorAll<HTMLElement>("h1, h2, h3, h4, [role=heading]")]
    .filter((heading) => {
      const value = clean(heading.innerText || heading.textContent).toLocaleLowerCase();
      return value === normalizedTitle || (value.length >= 8 && (value.includes(normalizedTitle) || normalizedTitle.includes(value)));
    });
  for (const heading of headings) {
    let current: HTMLElement | null = heading;
    for (let depth = 0; current && depth < 9; depth += 1, current = current.parentElement) {
      const text = clean(current.innerText || current.textContent);
      if (text.length >= 150 && text.length <= 50_000 && /job\s+description|职位描述|職位描述/i.test(text)) {
        return parseJobDetailHtml(`<main>${current.outerHTML}</main>`);
      }
    }
  }
  return null;
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

async function fetchAuthenticatedDetail(job: JobPosting, url: URL): Promise<Partial<JobPosting> | null> {
  const expectedId = jobPostId(job.url);
  for (let attempt = 0; attempt < FETCH_ATTEMPTS; attempt += 1) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12_000);
    try {
      const response = await fetch(url.href, { credentials: "include", redirect: "follow", signal: controller.signal });
      const responseUrl = new URL(response.url);
      const length = Number(response.headers.get("content-length") || 0);
      if (response.ok && responseUrl.origin === BOARD_ORIGIN && jobPostId(response.url) === expectedId && length <= MAX_DETAIL_HTML) {
        const detail = parseJobDetailHtml(await response.text(), job.title);
        if (detail) return detail;
      }
    } catch {
      // Retry a transient authenticated fetch before trying a rendered page.
    } finally {
      window.clearTimeout(timeout);
    }
    if (attempt + 1 < FETCH_ATTEMPTS) await delay(450);
  }
  return null;
}

function loadDynamicFrame(job: JobPosting): Promise<Partial<JobPosting> | null> {
  return new Promise((resolve) => {
    const frame = document.createElement("iframe");
    frame.setAttribute("aria-hidden", "true");
    frame.tabIndex = -1;
    frame.style.cssText = "position:fixed;width:1px;height:1px;right:0;bottom:0;border:0;opacity:0;pointer-events:none;";
    let settled = false;
    const finish = (detail: Partial<JobPosting> | null) => {
      if (settled) return;
      settled = true;
      window.clearInterval(poll);
      window.clearTimeout(timeout);
      frame.remove();
      resolve(detail);
    };
    const inspect = () => {
      try {
        const frameDocument = frame.contentDocument;
        if (!frameDocument || jobPostId(frameDocument.location.href) !== jobPostId(job.url)) return;
        const detail = extractRenderedJobDetail(job, frameDocument);
        if (detail) finish(detail);
      } catch {
        // Cross-origin redirects and incomplete SSO pages are treated as unverified.
      }
    };
    const poll = window.setInterval(inspect, 350);
    const timeout = window.setTimeout(() => finish(null), DYNAMIC_FRAME_TIMEOUT_MS);
    frame.addEventListener("load", inspect);
    frame.src = job.url;
    document.documentElement.appendChild(frame);
  });
}

async function renderDynamicDetail(job: JobPosting): Promise<Partial<JobPosting> | null> {
  const task = dynamicFrameQueue.then(() => loadDynamicFrame(job));
  dynamicFrameQueue = task.then(() => undefined, () => undefined);
  return task;
}

async function fetchJobDetail(job: JobPosting): Promise<JobPosting> {
  let url: URL;
  try {
    url = new URL(job.url);
  } catch {
    return { ...job, detailCrawlStatus: "failed" };
  }
  if (url.origin !== BOARD_ORIGIN || !jobPostId(url.href)) return { ...job, detailCrawlStatus: "failed" };
  const rendered = extractRenderedJobDetail(job);
  if (rendered) return mergeDetail(job, rendered, "rendered-page");
  const fetched = await fetchAuthenticatedDetail(job, url);
  if (fetched) return mergeDetail(job, fetched, "authenticated-fetch");
  const dynamicallyRendered = await renderDynamicDetail(job);
  return dynamicallyRendered
    ? mergeDetail(job, dynamicallyRendered, "dynamic-frame")
    : { ...job, detailCrawlStatus: "failed" };
}

export async function crawlJobDetails(
  jobs: JobPosting[],
  onProgress?: (completed: number, total: number) => void,
): Promise<JobDetailCrawlResult> {
  const results = [...jobs];
  let cursor = 0;
  let completed = 0;
  async function worker(): Promise<void> {
    while (cursor < jobs.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await fetchJobDetail(jobs[index]);
      completed += 1;
      onProgress?.(completed, jobs.length);
    }
  }
  await Promise.all(Array.from({ length: Math.min(3, jobs.length) }, () => worker()));
  const expiredIds = results.filter((job) => isExpiredJob(job)).map((job) => job.id);
  const expiredIdSet = new Set(expiredIds);
  return {
    jobs: results.filter((job) => !expiredIdSet.has(job.id)),
    verifiedIds: results
      .filter((job) => job.detailCrawlStatus === "verified" && !expiredIdSet.has(job.id))
      .map((job) => job.id),
    failedIds: results
      .filter((job) => job.detailCrawlStatus !== "verified" && !expiredIdSet.has(job.id))
      .map((job) => job.id),
    expiredIds,
  };
}
