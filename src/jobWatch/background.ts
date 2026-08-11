import { isPolyUJobBoardUrl, isPolyUSignInUrl } from "../boardAccess";
import { hasCurrentJobDataConsent } from "../aiConsent";
import { getPreferences, getStoredState } from "../storage";
import {
  type JobCategory,
  type JobPosting,
  type ProgrammeKnowledge,
  type StudentProfile,
} from "../types";
import { resolveJobWatchCategories } from "./filters";
import { maybeSendJobWatchEmail } from "./email";
import { createJobWatchTranslator, type JobWatchTranslate } from "./i18n";
import { isMissedWatchRun, nextWatchRun } from "./schedule";
import {
  JOB_WATCH_STORAGE_KEYS,
  getJobWatchTasks,
  mergeJobWatchRun,
  saveJobWatchTasks,
} from "./storage";
import {
  JOB_WATCH_ALARM_PREFIX,
  type JobWatchCollectionResponse,
  type JobWatchRunReason,
  type JobWatchTask,
} from "./types";

const TAB_LOAD_TIMEOUT_MS = 35_000;
const CONTENT_READY_TIMEOUT_MS = 15_000;
let runQueue: Promise<unknown> = Promise.resolve();

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function updateTask(taskId: string, transform: (task: JobWatchTask) => JobWatchTask): Promise<JobWatchTask> {
  const tasks = await getJobWatchTasks();
  const index = tasks.findIndex((task) => task.id === taskId);
  if (index < 0) throw new Error("Job Watch task no longer exists.");
  tasks[index] = transform(tasks[index]);
  await saveJobWatchTasks(tasks);
  return tasks[index];
}

async function waitForTabLoad(tabId: number, t: JobWatchTranslate): Promise<chrome.tabs.Tab> {
  const current = await chrome.tabs.get(tabId);
  if (current.status === "complete") return current;
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => finish(new Error(t("tabLoadTimeout"))), TAB_LOAD_TIMEOUT_MS);
    const onUpdated = (updatedTabId: number, changeInfo: chrome.tabs.TabChangeInfo, tab: chrome.tabs.Tab): void => {
      if (updatedTabId === tabId && changeInfo.status === "complete") finish(null, tab);
    };
    const onRemoved = (removedTabId: number): void => {
      if (removedTabId === tabId) finish(new Error(t("tabClosed")));
    };
    const finish = (error: Error | null, tab?: chrome.tabs.Tab): void => {
      clearTimeout(timeout);
      chrome.tabs.onUpdated.removeListener(onUpdated);
      chrome.tabs.onRemoved.removeListener(onRemoved);
      if (error) reject(error);
      else resolve(tab!);
    };
    chrome.tabs.onUpdated.addListener(onUpdated);
    chrome.tabs.onRemoved.addListener(onRemoved);
  });
}

async function collectFromTab(
  tabId: number,
  task: JobWatchTask,
  profile: StudentProfile,
  programmeKnowledge: ProgrammeKnowledge | undefined,
  detailLimit: number,
  t: JobWatchTranslate,
): Promise<JobWatchCollectionResponse> {
  const deadline = Date.now() + CONTENT_READY_TIMEOUT_MS;
  let lastError = "";
  while (Date.now() < deadline) {
    try {
      const response = await chrome.tabs.sendMessage(tabId, {
        type: "JOB_WATCH_COLLECT",
        taskId: task.id,
        limit: task.limit,
        useAiScoring: true,
        profile,
        programmeKnowledge,
        detailLimit,
        filters: {
          allowedCategories: resolveJobWatchCategories(task.filters, profile.targetJobCategories),
          includeKeywords: task.filters.includeKeywords,
          excludeKeywords: task.filters.excludeKeywords,
          locations: task.filters.locations,
        },
      }) as JobWatchCollectionResponse;
      if (response) return response;
    } catch (error) {
      lastError = messageOf(error);
    }
    await wait(500);
  }
  throw new Error(
    lastError
      ? `${t("collectorUnavailable")} ${lastError}`
      : t("collectorUnavailable"),
  );
}

function toJobPosting(
  value: NonNullable<JobWatchCollectionResponse["jobs"]>[number],
): NonNullable<JobWatchCollectionResponse["jobs"]>[number] {
  const allowedCategories = new Set<JobCategory>(["graduate", "part-time", "temporary", "internship", "work-on-campus"]);
  return {
    ...value,
    id: value.id,
    title: value.title,
    company: value.company,
    description: value.description,
    requiredSkills: value.requiredSkills || [],
    preferredMajors: value.preferredMajors || [],
    location: value.location,
    internshipPeriod: value.internshipPeriod || "",
    postingDate: value.postingDate,
    closingDate: value.closingDate,
    categories: value.categories.filter((category): category is JobCategory => allowedCategories.has(category as JobCategory)),
    url: value.url,
    source: value.source || "semantic-dom",
  };
}

async function notifySuccess(
  task: JobWatchTask,
  total: number,
  newCount: number,
  t: JobWatchTranslate,
): Promise<void> {
  await chrome.notifications.create(`job-watch-success-${task.id}-${Date.now()}`, {
    type: "basic",
    iconUrl: chrome.runtime.getURL("icons/icon128.png"),
    title: t("notificationSuccessTitle"),
    message: t("notificationSuccessBody", { name: task.name, total, newCount }),
  });
}

async function notifyAttention(task: JobWatchTask, error: string, t: JobWatchTranslate): Promise<void> {
  await chrome.notifications.create(`job-watch-attention-${task.id}-${Date.now()}`, {
    type: "basic",
    iconUrl: chrome.runtime.getURL("icons/icon128.png"),
    title: t("notificationAttentionTitle"),
    message: `${task.name}: ${error}`.slice(0, 250),
  });
}

function collectionError(response: JobWatchCollectionResponse, t: JobWatchTranslate): string {
  if (response.code === "LOGIN_REQUIRED") return t("signInExpired");
  if (response.code === "VERIFICATION_REQUIRED") return t("verificationRequired");
  if (response.stopReason === "no-jobs") return t("collectionNoJobs");
  if (response.stopReason === "page-unchanged") return t("collectionPageUnchanged");
  if (response.stopReason === "loop-detected") return t("collectionLoopDetected");
  return response.error || t("collectionIncomplete");
}

async function executeJobWatchRun(taskId: string, reason: JobWatchRunReason): Promise<JobWatchTask> {
  const language = await getPreferences().then((preferences) => preferences.language).catch(() => "en" as const);
  const t = createJobWatchTranslator(language);
  let task = (await getJobWatchTasks()).find((value) => value.id === taskId);
  if (!task) throw new Error("Job Watch task was not found.");
  if (task.paused && reason !== "manual") return task;
  if (task.lastState === "running") throw new Error("This Job Watch is already running.");

  task = await updateTask(task.id, (current) => ({
    ...current,
    lastState: "running",
    lastError: undefined,
    updatedAt: Date.now(),
  }));

  let tabId: number | undefined;
  try {
    const state = await getStoredState();
    const { profile, preferences, providers } = state;
    if (!hasCurrentJobDataConsent(providers)) throw new Error(t("aiConsentRequired"));
    if (!profile.major.trim() || (!profile.skills.length && !profile.interestedFields.length)) {
      throw new Error(t("profileRequired"));
    }
    const tab = await chrome.tabs.create({ url: task.searchUrl, active: false });
    if (tab.id === undefined) throw new Error("Chrome could not create a background search tab.");
    tabId = tab.id;
    const loaded = await waitForTabLoad(tabId, t);
    const loadedUrl = loaded.url || task.searchUrl;
    if (isPolyUSignInUrl(loadedUrl)) {
      throw new Error(t("signInExpired"));
    }
    if (!isPolyUJobBoardUrl(loadedUrl)) {
      throw new Error(t("leftJobBoard"));
    }

    const collection = await collectFromTab(
      tabId,
      task,
      profile,
      state.programmeKnowledge,
      preferences.detailAnalysisLimit,
      t,
    );
    if (!collection.ok) throw new Error(collectionError(collection, t));
    if (!collection.complete) {
      throw new Error(collectionError(collection, t));
    }
    const jobs = (collection.jobs || []).map(toJobPosting);
    if (!jobs.length && !collection.excluded) {
      throw new Error(t("noVerifiedJobs"));
    }
    if ((collection.detailCandidates || 0) > 0 && (collection.detailVerified || 0) === 0) {
      throw new Error(t("noVerifiedJobDetails"));
    }

    const merged = await mergeJobWatchRun(task, jobs);
    let analysisWarning = "";
    if ((collection.detailVerified || 0) > 0 && (collection.aiCompleted || 0) === 0) {
      analysisWarning = collection.firstAiError || t("aiScoringFailed");
    } else if ((collection.aiFailed || 0) + (collection.aiSkipped || 0) > 0) {
      analysisWarning = t("aiScoringPartial", {
        completed: collection.aiCompleted || 0,
        failed: collection.aiFailed || 0,
        skipped: collection.aiSkipped || 0,
      });
    }
    if (collection.companyFailed) {
      analysisWarning = [analysisWarning, collection.firstCompanyError || t("companyScoringFailed")]
        .filter(Boolean)
        .join(" ");
    }
    let emailState: JobWatchTask["lastEmailState"] = "skipped";
    let emailCount = 0;
    let emailSentAt: number | undefined;
    let emailError = "";
    try {
      const delivery = await maybeSendJobWatchEmail(task, merged.newResults, language);
      emailState = delivery.state;
      emailCount = delivery.count;
      emailSentAt = delivery.sentAt;
    } catch (error) {
      emailState = "attention";
      emailError = t("emailDeliveryFailed", { error: messageOf(error) });
    }
    const attentionWarning = [analysisWarning, emailError].filter(Boolean).join(" ");
    const now = Date.now();
    task = await updateTask(task.id, (current) => ({
      ...current,
      lastRunAt: now,
      nextRunAt: current.paused ? undefined : nextWatchRun(current, now + 1_000),
      lastState: attentionWarning ? "attention" : "success",
      lastError: attentionWarning || undefined,
      lastResultCount: jobs.length,
      lastNewCount: merged.newCount,
      lastEmailState: emailState,
      lastEmailSentAt: emailSentAt || current.lastEmailSentAt,
      lastEmailCount: emailCount,
      lastEmailError: emailError || undefined,
      updatedAt: now,
    }));
    if (attentionWarning) {
      await notifyAttention(task, attentionWarning, t).catch(() => undefined);
    } else {
      await notifySuccess(task, jobs.length, merged.newCount, t).catch(() => undefined);
    }
    return task;
  } catch (error) {
    const errorText = messageOf(error).slice(0, 500);
    const now = Date.now();
    task = await updateTask(task.id, (current) => ({
      ...current,
      lastRunAt: now,
      nextRunAt: current.paused ? undefined : nextWatchRun(current, now + 1_000),
      lastState: "attention",
      lastError: errorText,
      updatedAt: now,
    }));
    await notifyAttention(task, errorText, t).catch(() => undefined);
    throw error;
  } finally {
    if (tabId !== undefined) await chrome.tabs.remove(tabId).catch(() => undefined);
    await syncJobWatchAlarms().catch(() => undefined);
  }
}

export function runJobWatchTask(taskId: string, reason: JobWatchRunReason): Promise<JobWatchTask> {
  const queued = runQueue.then(() => executeJobWatchRun(taskId, reason));
  runQueue = queued.catch(() => undefined);
  return queued;
}

export async function syncJobWatchAlarms(): Promise<void> {
  if (!chrome.alarms) return;
  const [tasks, alarms] = await Promise.all([getJobWatchTasks(), chrome.alarms.getAll()]);
  const expected = new Map(
    tasks
      .filter((task) => !task.paused)
      .map((task) => [`${JOB_WATCH_ALARM_PREFIX}${task.id}`, task]),
  );
  await Promise.all(alarms
    .filter((alarm) => alarm.name.startsWith(JOB_WATCH_ALARM_PREFIX) && !expected.has(alarm.name))
    .map((alarm) => chrome.alarms.clear(alarm.name)));
  await Promise.all([...expected].map(async ([name, task]) => {
    const when = task.nextRunAt && task.nextRunAt > Date.now()
      ? task.nextRunAt
      : nextWatchRun(task);
    const existing = alarms.find((alarm) => alarm.name === name);
    if (!existing || Math.abs(existing.scheduledTime - when) > 1_000) {
      await chrome.alarms.create(name, { when });
    }
  }));
}

async function runMissedJobWatches(): Promise<void> {
  const tasks = await getJobWatchTasks();
  for (const task of tasks.filter((value) => isMissedWatchRun(value))) {
    await runJobWatchTask(task.id, "catch-up").catch(() => undefined);
  }
}

export function initializeJobWatchBackground(): void {
  if (!chrome.alarms?.onAlarm) return;
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (!alarm.name.startsWith(JOB_WATCH_ALARM_PREFIX)) return;
    const taskId = alarm.name.slice(JOB_WATCH_ALARM_PREFIX.length);
    void runJobWatchTask(taskId, "scheduled").catch(() => undefined);
  });
  chrome.runtime.onStartup.addListener(() => {
    void runMissedJobWatches().finally(() => syncJobWatchAlarms());
  });
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === "local" && changes[JOB_WATCH_STORAGE_KEYS[0]]) void syncJobWatchAlarms();
  });
  chrome.notifications?.onClicked?.addListener((notificationId) => {
    if (notificationId.startsWith("job-watch-")) {
      void chrome.tabs.create({ url: chrome.runtime.getURL("options.html#advanced") });
    }
  });
  void syncJobWatchAlarms();
}
