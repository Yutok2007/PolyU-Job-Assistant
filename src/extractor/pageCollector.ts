import type { JobCategory, JobPosting } from "../types";
import { normalizeCollectionLimit } from "../preferences";
import { extractJobs } from "./index";

const DEFAULT_INITIAL_LOAD_TIMEOUT = 10_000;
const DEFAULT_PAGE_CHANGE_TIMEOUT = 8_000;
const DEFAULT_POLL_INTERVAL = 120;

export interface CollectionProgress {
  collected: number;
  excluded: number;
  target: number;
  pagesVisited: number;
}

export interface CollectionResult extends CollectionProgress {
  jobs: JobPosting[];
  excludedIds: string[];
  reachedTarget: boolean;
  complete: boolean;
  stopReason: "target" | "no-next" | "page-unchanged" | "no-jobs" | "loop-detected";
}

export interface CollectionOptions {
  root?: Document;
  initialJobs?: JobPosting[];
  allowedCategories?: JobCategory[];
  filterJob?: (job: JobPosting) => boolean;
  onProgress?: (progress: CollectionProgress) => void;
  initialLoadTimeoutMs?: number;
  pageChangeTimeoutMs?: number;
  pollIntervalMs?: number;
}

function controlLabel(element: Element): string {
  return [
    element.getAttribute("aria-label"),
    element.getAttribute("title"),
    element.getAttribute("data-tooltip"),
    element.textContent,
  ].filter(Boolean).join(" ").replace(/\s+/g, " ").trim().toLocaleLowerCase();
}

function isDisabled(element: Element): boolean {
  return element.hasAttribute("disabled")
    || element.getAttribute("aria-disabled") === "true"
    || element.getAttribute("data-disabled") === "true";
}

function isNextLabel(label: string): boolean {
  if (!label || /last|final|末頁|末页|最後|最后|double|last_page/i.test(label)) return false;
  return /\bnext(?:\s+page)?\b|go\s+to\s+next|下一[頁页]|下[頁页]|後一頁|后一页|chevron_right|navigate_next|keyboard_arrow_right|^(?:>|›|→)$/i.test(label);
}

export function findNextPageControl(root: Document = document): HTMLElement | null {
  const controls = [...root.querySelectorAll<HTMLElement>('a[rel="next"], button, a[href], [role="button"]')]
    .filter((element) => !isDisabled(element) && !element.hidden);
  const labelled = controls.find((element) => element.getAttribute("rel") === "next" || isNextLabel(controlLabel(element)));
  if (labelled) return labelled;

  const numericSelect = [...root.querySelectorAll<HTMLSelectElement>("select")].find((select) => {
    const values = [...select.options].map((option) => option.value || option.textContent || "");
    return values.length > 1 && values.every((value) => /^\s*\d+\s*$/.test(value));
  });
  if (!numericSelect) return null;
  let scope: HTMLElement | null = numericSelect.parentElement;
  for (let depth = 0; scope && depth < 3; depth += 1, scope = scope.parentElement) {
    const scopedControls = [...scope.querySelectorAll<HTMLElement>('button, a[href], [role="button"]')];
    const selectIndex = [...scope.querySelectorAll("select, button, a[href], [role=button]")].indexOf(numericSelect);
    const candidate = scopedControls.find((element) => {
      const elementIndex = [...scope!.querySelectorAll("select, button, a[href], [role=button]")].indexOf(element);
      return elementIndex > selectIndex && !isDisabled(element) && !element.hidden;
    });
    if (candidate) return candidate;
  }
  return null;
}

function mergeJobs(
  target: Map<string, JobPosting>,
  jobs: JobPosting[],
  allowedCategories: JobCategory[],
  filterJob: ((job: JobPosting) => boolean) | undefined,
  excludedIds: Set<string>,
): void {
  jobs.forEach((job) => {
    if (
      (allowedCategories.length && !job.categories.some((category) => allowedCategories.includes(category)))
      || (filterJob && !filterJob(job))
    ) {
      target.delete(job.id);
      excludedIds.add(job.id);
      return;
    }
    excludedIds.delete(job.id);
    const current = target.get(job.id);
    if (!current || job.description.length > current.description.length) target.set(job.id, job);
  });
}

function signature(jobs: JobPosting[]): string {
  return jobs.map((job) => job.id).sort().join("|");
}

async function waitForInitialJobs(
  root: Document,
  timeoutMs: number,
  pollIntervalMs: number,
): Promise<JobPosting[]> {
  if (timeoutMs <= 0) return [];
  return new Promise((resolve) => {
    let settled = false;
    const finish = (jobs: JobPosting[]): void => {
      if (settled) return;
      settled = true;
      window.clearInterval(interval);
      window.clearTimeout(timeout);
      observer.disconnect();
      resolve(jobs);
    };
    const check = (): void => {
      const jobs = extractJobs(root);
      if (jobs.length) finish(jobs);
    };
    const observer = new MutationObserver(check);
    observer.observe(root.documentElement, { childList: true, subtree: true });
    const interval = window.setInterval(check, pollIntervalMs);
    const timeout = window.setTimeout(() => finish([]), timeoutMs);
    check();
  });
}

async function waitForChangedPage(
  root: Document,
  previousSignature: string,
  timeoutMs: number,
  pollIntervalMs: number,
): Promise<JobPosting[] | null> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (jobs: JobPosting[] | null): void => {
      if (settled) return;
      settled = true;
      window.clearInterval(interval);
      window.clearTimeout(timeout);
      observer.disconnect();
      resolve(jobs);
    };
    const check = (): void => {
      const jobs = extractJobs(root);
      if (jobs.length && signature(jobs) !== previousSignature) finish(jobs);
    };
    const observer = new MutationObserver(check);
    observer.observe(root.documentElement, { childList: true, subtree: true });
    const interval = window.setInterval(check, pollIntervalMs);
    const timeout = window.setTimeout(() => finish(null), timeoutMs);
  });
}

export async function collectJobsAcrossPages(limit: number, options: CollectionOptions = {}): Promise<CollectionResult> {
  const root = options.root || document;
  const target = normalizeCollectionLimit(limit);
  const collected = new Map<string, JobPosting>();
  const excludedIds = new Set<string>();
  const allowedCategories = [...new Set(options.allowedCategories || [])];
  mergeJobs(collected, options.initialJobs || [], allowedCategories, options.filterJob, excludedIds);
  let currentJobs = extractJobs(root);
  if (!currentJobs.length) {
    currentJobs = await waitForInitialJobs(
      root,
      options.initialLoadTimeoutMs ?? DEFAULT_INITIAL_LOAD_TIMEOUT,
      options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL,
    );
  }
  mergeJobs(collected, currentJobs, allowedCategories, options.filterJob, excludedIds);
  let pagesVisited = currentJobs.length ? 1 : 0;
  let stopReason: CollectionResult["stopReason"] = currentJobs.length ? "no-next" : "no-jobs";
  options.onProgress?.({ collected: Math.min(collected.size, target), excluded: excludedIds.size, target, pagesVisited });

  const visitedSignatures = new Set<string>();
  while (collected.size < target && currentJobs.length) {
    const currentSignature = signature(currentJobs);
    if (!currentSignature) {
      stopReason = "no-jobs";
      break;
    }
    if (visitedSignatures.has(currentSignature)) {
      stopReason = "loop-detected";
      break;
    }
    visitedSignatures.add(currentSignature);
    const next = findNextPageControl(root);
    if (!next) {
      stopReason = "no-next";
      break;
    }
    next.click();
    const changed = await waitForChangedPage(
      root,
      currentSignature,
      options.pageChangeTimeoutMs ?? DEFAULT_PAGE_CHANGE_TIMEOUT,
      options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL,
    );
    if (!changed) {
      stopReason = "page-unchanged";
      break;
    }
    currentJobs = changed;
    pagesVisited += 1;
    mergeJobs(collected, currentJobs, allowedCategories, options.filterJob, excludedIds);
    options.onProgress?.({ collected: Math.min(collected.size, target), excluded: excludedIds.size, target, pagesVisited });
  }

  const jobs = [...collected.values()].slice(0, target);
  if (jobs.length >= target) stopReason = "target";
  return {
    jobs,
    excluded: excludedIds.size,
    excludedIds: [...excludedIds],
    collected: jobs.length,
    target,
    pagesVisited,
    reachedTarget: jobs.length >= target,
    complete: stopReason === "target" || stopReason === "no-next",
    stopReason,
  };
}
