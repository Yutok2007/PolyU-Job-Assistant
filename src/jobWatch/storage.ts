import { isExpiredJob } from "../analysis/jobFreshness";
import type { JobPosting, RankedJob } from "../types";
import { DEFAULT_JOB_WATCH_FILTERS, normalizeJobWatchFilters } from "./filters";
import { nextWatchRun, normalizeWatchLimit, normalizeWatchTime, normalizeWatchWeekday } from "./schedule";
import {
  JOB_WATCH_EMAIL_RECEIPT_LIMIT,
  JOB_WATCH_RESULT_LIMIT,
  type JobWatchDraft,
  type JobWatchEmailReceipt,
  type JobWatchEmailSettings,
  type JobWatchResult,
  type JobWatchResultStatus,
  type JobWatchTask,
} from "./types";

const TASKS_KEY = "jobWatchTasksV1";
const RESULTS_KEY = "jobWatchResultsV1";
const DRAFT_KEY = "jobWatchDraftV1";
const EMAIL_SETTINGS_KEY = "jobWatchEmailSettingsV1";
const EMAIL_RECEIPTS_KEY = "jobWatchEmailReceiptsV1";
export const POLYU_JOB_LIST_URL = "https://jobboard-sao.polyu.edu.hk/job-posts";

export const DEFAULT_JOB_WATCH_EMAIL_SETTINGS: JobWatchEmailSettings = {
  enabled: false,
  consentAccepted: false,
  recipient: "",
  minimumScore: 70,
  maximumJobs: 10,
};

function uniqueId(prefix: string): string {
  const random = crypto.getRandomValues(new Uint32Array(2));
  return `${prefix}-${Date.now().toString(36)}-${random[0].toString(36)}${random[1].toString(36)}`;
}

export function isValidPolyUSearchUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.toLowerCase() === "jobboard-sao.polyu.edu.hk";
  } catch {
    return false;
  }
}

export function createJobWatchTask(
  input: Pick<JobWatchTask, "name" | "accountAlias" | "frequency" | "time" | "weekday" | "limit" | "catchUpOnStartup">
    & { filters?: JobWatchTask["filters"]; searchUrl?: string },
  now = Date.now(),
): JobWatchTask {
  const task: JobWatchTask = {
    id: uniqueId("watch"),
    name: input.name.trim().slice(0, 100) || "PolyU job search",
    source: "polyu",
    searchUrl: POLYU_JOB_LIST_URL,
    accountAlias: input.accountAlias.trim().slice(0, 100),
    frequency: input.frequency === "weekly" ? "weekly" : "daily",
    time: normalizeWatchTime(input.time),
    weekday: normalizeWatchWeekday(input.weekday),
    limit: normalizeWatchLimit(input.limit),
    catchUpOnStartup: Boolean(input.catchUpOnStartup),
    filters: normalizeJobWatchFilters(input.filters || DEFAULT_JOB_WATCH_FILTERS),
    paused: false,
    createdAt: now,
    updatedAt: now,
    lastState: "idle",
  };
  task.nextRunAt = nextWatchRun(task, now);
  return task;
}

function normalizeTask(value: Partial<JobWatchTask>): JobWatchTask | null {
  if (!value.id || !value.name) return null;
  const task: JobWatchTask = {
    id: value.id,
    name: value.name.slice(0, 100),
    source: "polyu",
    searchUrl: POLYU_JOB_LIST_URL,
    accountAlias: value.accountAlias?.slice(0, 100) || "",
    frequency: value.frequency === "weekly" ? "weekly" : "daily",
    time: normalizeWatchTime(value.time || ""),
    weekday: normalizeWatchWeekday(value.weekday),
    limit: normalizeWatchLimit(value.limit),
    catchUpOnStartup: value.catchUpOnStartup !== false,
    filters: normalizeJobWatchFilters(value.filters),
    paused: Boolean(value.paused),
    createdAt: Number.isFinite(value.createdAt) ? Number(value.createdAt) : Date.now(),
    updatedAt: Number.isFinite(value.updatedAt) ? Number(value.updatedAt) : Date.now(),
    lastState: value.lastState === "running" || value.lastState === "success" || value.lastState === "attention"
      ? value.lastState
      : "idle",
    lastRunAt: Number.isFinite(value.lastRunAt) ? Number(value.lastRunAt) : undefined,
    nextRunAt: Number.isFinite(value.nextRunAt) ? Number(value.nextRunAt) : undefined,
    lastError: typeof value.lastError === "string" ? value.lastError.slice(0, 500) : undefined,
    lastResultCount: Number.isFinite(value.lastResultCount) ? Number(value.lastResultCount) : undefined,
    lastNewCount: Number.isFinite(value.lastNewCount) ? Number(value.lastNewCount) : undefined,
    lastEmailState: value.lastEmailState === "sent" || value.lastEmailState === "skipped" || value.lastEmailState === "attention"
      ? value.lastEmailState
      : "idle",
    lastEmailSentAt: Number.isFinite(value.lastEmailSentAt) ? Number(value.lastEmailSentAt) : undefined,
    lastEmailCount: Number.isFinite(value.lastEmailCount) ? Number(value.lastEmailCount) : undefined,
    lastEmailError: typeof value.lastEmailError === "string" ? value.lastEmailError.slice(0, 500) : undefined,
  };
  if (!task.nextRunAt) task.nextRunAt = nextWatchRun(task);
  return task;
}

export async function getJobWatchTasks(): Promise<JobWatchTask[]> {
  const stored = await chrome.storage.local.get(TASKS_KEY);
  const values = Array.isArray(stored[TASKS_KEY]) ? stored[TASKS_KEY] as Partial<JobWatchTask>[] : [];
  const tasks = values.flatMap((value) => {
    const task = normalizeTask(value);
    return task ? [task] : [];
  });
  if (JSON.stringify(values) !== JSON.stringify(tasks)) {
    await chrome.storage.local.set({ [TASKS_KEY]: tasks });
  }
  return tasks;
}

export async function saveJobWatchTasks(tasks: JobWatchTask[]): Promise<void> {
  await chrome.storage.local.set({ [TASKS_KEY]: tasks });
}

export async function upsertJobWatchTask(task: JobWatchTask): Promise<JobWatchTask> {
  const tasks = await getJobWatchTasks();
  const next = [...tasks];
  const index = next.findIndex((value) => value.id === task.id);
  const normalized = normalizeTask({ ...task, updatedAt: Date.now() });
  if (!normalized) throw new Error("Invalid Job Watch task.");
  if (index >= 0) next[index] = normalized;
  else next.push(normalized);
  await saveJobWatchTasks(next);
  return normalized;
}

export async function deleteJobWatchTask(taskId: string): Promise<void> {
  const [tasks, results] = await Promise.all([getJobWatchTasks(), getJobWatchResults()]);
  await chrome.storage.local.set({
    [TASKS_KEY]: tasks.filter((task) => task.id !== taskId),
    [RESULTS_KEY]: results
      .map((result) => ({ ...result, watchIds: result.watchIds.filter((id) => id !== taskId) }))
      .filter((result) => result.watchIds.length),
  });
}

export async function getJobWatchResults(): Promise<JobWatchResult[]> {
  const stored = await chrome.storage.local.get(RESULTS_KEY);
  const values = Array.isArray(stored[RESULTS_KEY]) ? stored[RESULTS_KEY] as JobWatchResult[] : [];
  const results = values
    .filter((value) => value && typeof value.id === "string" && typeof value.url === "string")
    .map((value) => {
      if (value.scoreSource === "ai") return value;
      const { matchScore: _legacyMatchScore, rankingScore: _legacyRankingScore, ...unscored } = value;
      return unscored;
    });
  if (JSON.stringify(values) !== JSON.stringify(results)) {
    await chrome.storage.local.set({ [RESULTS_KEY]: results });
  }
  return results;
}

export async function saveJobWatchResults(results: JobWatchResult[]): Promise<void> {
  const bounded = [...results]
    .sort((a, b) => b.lastSeenAt - a.lastSeenAt)
    .slice(0, JOB_WATCH_RESULT_LIMIT);
  await chrome.storage.local.set({ [RESULTS_KEY]: bounded });
}

function normalizeEmailSettings(value?: Partial<JobWatchEmailSettings>): JobWatchEmailSettings {
  const minimumScore = Number(value?.minimumScore);
  const maximumJobs = Number(value?.maximumJobs);
  return {
    enabled: value?.enabled === true,
    consentAccepted: value?.consentAccepted === true,
    recipient: typeof value?.recipient === "string" ? value.recipient.trim().slice(0, 254) : "",
    minimumScore: Number.isFinite(minimumScore) ? Math.max(0, Math.min(100, Math.round(minimumScore))) : 70,
    maximumJobs: Number.isFinite(maximumJobs) ? Math.max(1, Math.min(30, Math.round(maximumJobs))) : 10,
    connectedAt: Number.isFinite(value?.connectedAt) ? Number(value?.connectedAt) : undefined,
    lastTestSentAt: Number.isFinite(value?.lastTestSentAt) ? Number(value?.lastTestSentAt) : undefined,
  };
}

export async function getJobWatchEmailSettings(): Promise<JobWatchEmailSettings> {
  const stored = await chrome.storage.local.get(EMAIL_SETTINGS_KEY);
  const raw = stored[EMAIL_SETTINGS_KEY] as Partial<JobWatchEmailSettings> | undefined;
  const normalized = normalizeEmailSettings(raw);
  if (JSON.stringify(raw || {}) !== JSON.stringify(normalized)) {
    await chrome.storage.local.set({ [EMAIL_SETTINGS_KEY]: normalized });
  }
  return normalized;
}

export async function saveJobWatchEmailSettings(
  settings: JobWatchEmailSettings,
): Promise<JobWatchEmailSettings> {
  const normalized = normalizeEmailSettings(settings);
  await chrome.storage.local.set({ [EMAIL_SETTINGS_KEY]: normalized });
  return normalized;
}

export async function getJobWatchEmailReceipts(): Promise<JobWatchEmailReceipt[]> {
  const stored = await chrome.storage.local.get(EMAIL_RECEIPTS_KEY);
  const values = Array.isArray(stored[EMAIL_RECEIPTS_KEY])
    ? stored[EMAIL_RECEIPTS_KEY] as Partial<JobWatchEmailReceipt>[]
    : [];
  return values.flatMap((value): JobWatchEmailReceipt[] => {
    if (!value.id || !value.taskId || !value.messageId || !Number.isFinite(value.sentAt)) return [];
    return [{
      id: value.id,
      taskId: value.taskId,
      resultIds: Array.isArray(value.resultIds)
        ? value.resultIds.filter((item): item is string => typeof item === "string").slice(0, 30)
        : [],
      messageId: value.messageId,
      sentAt: Number(value.sentAt),
    }];
  });
}

export async function saveJobWatchEmailReceipt(receipt: JobWatchEmailReceipt): Promise<void> {
  const current = await getJobWatchEmailReceipts();
  const next = [receipt, ...current.filter((item) => item.id !== receipt.id)]
    .sort((a, b) => b.sentAt - a.sentAt)
    .slice(0, JOB_WATCH_EMAIL_RECEIPT_LIMIT);
  await chrome.storage.local.set({ [EMAIL_RECEIPTS_KEY]: next });
}

function normalizeIdentityPart(value: string | undefined): string {
  return (value || "").normalize("NFKC").toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function sourceJobId(job: JobPosting): string {
  try {
    const url = new URL(job.url);
    const id = url.searchParams.get("id");
    if (id && /^\d+$/.test(id)) return id;
  } catch {
    // Fall back to the extractor identifier.
  }
  return job.id;
}

function resultIdentity(job: JobPosting): string {
  const sourceId = sourceJobId(job);
  if (/^\d+$/.test(sourceId)) return `polyu:${sourceId}`;
  return [
    "polyu",
    normalizeIdentityPart(job.title),
    normalizeIdentityPart(job.company),
    normalizeIdentityPart(job.location),
    normalizeIdentityPart(job.url.replace(/[?#].*$/, "")),
  ].join("|");
}

export async function mergeJobWatchRun(
  task: JobWatchTask,
  jobs: Array<JobPosting & {
    aiMatchScore?: number;
    rankingScore?: number;
    aiAnalysisComplete?: boolean;
  }>,
  now = Date.now(),
): Promise<{ results: JobWatchResult[]; runResults: JobWatchResult[]; newResults: JobWatchResult[]; newCount: number }> {
  const existing = await getJobWatchResults();
  const byId = new Map(existing.map((result) => [result.id, result]));
  const activeJobs = jobs.filter((job) => !isExpiredJob(job, now));
  const runIds = new Set<string>();
  const newIds = new Set<string>();
  let newCount = 0;

  for (const job of activeJobs) {
    const id = resultIdentity(job);
    runIds.add(id);
    const current = byId.get(id);
    const hasAiScore = job.aiAnalysisComplete === true
      && Number.isFinite(job.aiMatchScore)
      && Number.isFinite(job.rankingScore);
    const aiScorePatch = hasAiScore
      ? {
        matchScore: Number(job.aiMatchScore),
        rankingScore: Number(job.rankingScore),
        scoreSource: "ai" as const,
        aiAnalyzedAt: now,
      }
      : {};
    if (current) {
      byId.set(id, {
        ...current,
        watchIds: [...new Set([...current.watchIds, task.id])],
        title: job.title || current.title,
        company: job.company || current.company,
        location: job.location || current.location,
        employmentType: job.categories.join(", ") || current.employmentType,
        postedAt: job.postingDate || current.postedAt,
        closingAt: job.closingDate || current.closingAt,
        descriptionSnippet: job.description.slice(0, 500) || current.descriptionSnippet,
        url: job.url || current.url,
        ...aiScorePatch,
        lastSeenAt: now,
      });
      continue;
    }
    newCount += 1;
    newIds.add(id);
    byId.set(id, {
      id,
      watchIds: [task.id],
      source: "polyu",
      sourceJobId: sourceJobId(job),
      title: job.title,
      company: job.company,
      location: job.location,
      employmentType: job.categories.join(", "),
      postedAt: job.postingDate,
      closingAt: job.closingDate,
      descriptionSnippet: job.description.slice(0, 500),
      url: job.url,
      ...aiScorePatch,
      firstSeenAt: now,
      lastSeenAt: now,
      status: "new",
      note: "",
    });
  }

  const results = [...byId.values()];
  await saveJobWatchResults(results);
  return {
    results,
    runResults: results.filter((result) => runIds.has(result.id)),
    newResults: results.filter((result) => newIds.has(result.id)),
    newCount,
  };
}

export async function syncJobWatchAiScores(
  jobs: readonly RankedJob[],
  now = Date.now(),
): Promise<void> {
  const analyzed = new Map(
    jobs
      .filter((job) => job.aiAnalysisComplete === true)
      .map((job) => [resultIdentity(job), job]),
  );
  if (!analyzed.size) return;
  const results = await getJobWatchResults();
  let changed = false;
  const updated = results.map((result) => {
    const job = analyzed.get(result.id);
    if (!job) return result;
    changed = true;
    return {
      ...result,
      matchScore: job.matchScore,
      rankingScore: job.rankingScore,
      scoreSource: "ai" as const,
      aiAnalyzedAt: now,
    };
  });
  if (changed) await saveJobWatchResults(updated);
}

export async function updateJobWatchResults(
  resultIds: string[],
  patch: Partial<Pick<JobWatchResult, "status" | "note">>,
): Promise<void> {
  const allowedStatuses = new Set<JobWatchResultStatus>(["new", "seen", "saved", "applied", "ignored"]);
  const ids = new Set(resultIds);
  const results = await getJobWatchResults();
  await saveJobWatchResults(results.map((result) => {
    if (!ids.has(result.id)) return result;
    return {
      ...result,
      status: patch.status && allowedStatuses.has(patch.status) ? patch.status : result.status,
      note: typeof patch.note === "string" ? patch.note.slice(0, 1_000) : result.note,
    };
  }));
}

export async function getJobWatchDraft(): Promise<JobWatchDraft | null> {
  const stored = await chrome.storage.local.get(DRAFT_KEY);
  const value = stored[DRAFT_KEY] as Partial<JobWatchDraft> | undefined;
  return value && isValidPolyUSearchUrl(value.searchUrl || "") && typeof value.capturedAt === "number"
    ? {
      searchUrl: value.searchUrl!,
      suggestedName: typeof value.suggestedName === "string" ? value.suggestedName.slice(0, 100) : "",
      capturedAt: value.capturedAt,
    }
    : null;
}

export async function saveJobWatchDraft(draft: JobWatchDraft): Promise<void> {
  if (!isValidPolyUSearchUrl(draft.searchUrl)) throw new Error("Invalid PolyU Job Board URL.");
  await chrome.storage.local.set({ [DRAFT_KEY]: draft });
}

export async function clearJobWatchDraft(): Promise<void> {
  await chrome.storage.local.remove(DRAFT_KEY);
}

export const JOB_WATCH_STORAGE_KEYS = [
  TASKS_KEY,
  RESULTS_KEY,
  DRAFT_KEY,
  EMAIL_SETTINGS_KEY,
  EMAIL_RECEIPTS_KEY,
] as const;
