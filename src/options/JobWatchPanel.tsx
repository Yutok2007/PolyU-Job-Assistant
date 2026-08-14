import { useEffect, useMemo, useState } from "react";
import { JOB_CATEGORY_ORDER } from "../analysis/jobCategories";
import { createTranslator, jobCategoryLabel } from "../i18n";
import { polyuApplyByEmailUrl } from "../polyuJobUrls";
import { downloadJobWatchFile, jobWatchCsv, jobWatchJson, jobWatchMarkdown } from "../jobWatch/export";
import { createJobWatchTranslator } from "../jobWatch/i18n";
import {
  connectGmail,
  disconnectGmail,
  getGmailConnection,
  isValidEmailAddress,
  sendJobWatchTestEmail,
} from "../jobWatch/email";
import { rankJobWatchResults, topRankedJobWatchResultIds } from "../jobWatch/ranking";
import { nextWatchRun, normalizeWatchLimit } from "../jobWatch/schedule";
import {
  JOB_WATCH_STORAGE_KEYS,
  POLYU_JOB_LIST_URL,
  clearJobWatchDraft,
  createJobWatchTask,
  DEFAULT_JOB_WATCH_EMAIL_SETTINGS,
  getJobWatchEmailSettings,
  deleteJobWatchTask,
  getJobWatchDraft,
  getJobWatchResults,
  getJobWatchTasks,
  updateJobWatchResults,
  saveJobWatchEmailSettings,
  upsertJobWatchTask,
} from "../jobWatch/storage";
import type {
  JobWatchFrequency,
  JobWatchEmailConnection,
  JobWatchEmailSettings,
  JobWatchResult,
  JobWatchResultStatus,
  JobWatchRunResponse,
  JobWatchTask,
} from "../jobWatch/types";
import type { JobCategory, Language } from "../types";
import {
  getJobWatchGuideCopy,
  JobWatchGuideDialog,
  type JobWatchGuideTarget,
} from "./JobWatchGuideDialog";

interface JobWatchPanelProps {
  language: Language;
  targetJobCategories: JobCategory[];
}

interface WatchForm {
  id?: string;
  name: string;
  accountAlias: string;
  frequency: JobWatchFrequency;
  time: string;
  weekday: number;
  limit: number;
  catchUpOnStartup: boolean;
  useProfileCategories: boolean;
  jobCategories: JobCategory[];
  includeKeywords: string;
  excludeKeywords: string;
  locations: string;
}

const EMPTY_FORM: WatchForm = {
  name: "",
  accountAlias: "",
  frequency: "daily",
  time: "09:00",
  weekday: 1,
  limit: 100,
  catchUpOnStartup: true,
  useProfileCategories: true,
  jobCategories: [],
  includeKeywords: "",
  excludeKeywords: "",
  locations: "",
};

const RESULT_STATUSES: JobWatchResultStatus[] = ["new", "seen", "saved", "applied", "ignored"];
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;

function splitList(value: string): string[] {
  return [...new Set(value.split(/[,，;\n]/).map((item) => item.trim()).filter(Boolean))];
}

export function JobWatchPanel({
  language,
  targetJobCategories,
}: JobWatchPanelProps): React.JSX.Element {
  const t = createJobWatchTranslator(language);
  const generalT = createTranslator(language);
  const guideCopy = getJobWatchGuideCopy(language);
  const [tasks, setTasks] = useState<JobWatchTask[]>([]);
  const [results, setResults] = useState<JobWatchResult[]>([]);
  const [form, setForm] = useState<WatchForm>({ ...EMPTY_FORM });
  const [hasDraft, setHasDraft] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyTaskId, setBusyTaskId] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | JobWatchResultStatus>("all");
  const [taskFilter, setTaskFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [customSelectionCount, setCustomSelectionCount] = useState("10");
  const [batchStatus, setBatchStatus] = useState<JobWatchResultStatus>("saved");
  const [exportSelectedOnly, setExportSelectedOnly] = useState(false);
  const [emailSettings, setEmailSettings] = useState<JobWatchEmailSettings>({ ...DEFAULT_JOB_WATCH_EMAIL_SETTINGS });
  const [emailConnection, setEmailConnection] = useState<JobWatchEmailConnection>({ configured: false, connected: false });
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailNotice, setEmailNotice] = useState("");
  const [guideOpen, setGuideOpen] = useState(false);

  async function reload(preferDraft = false): Promise<void> {
    const [nextTasks, nextResults, draft, nextEmailSettings, nextEmailConnection] = await Promise.all([
      getJobWatchTasks(),
      getJobWatchResults(),
      getJobWatchDraft(),
      getJobWatchEmailSettings(),
      getGmailConnection(),
    ]);
    setTasks(nextTasks);
    setResults(nextResults);
    setHasDraft(Boolean(draft));
    setEmailSettings(nextEmailSettings);
    setEmailConnection(nextEmailConnection);
    if (draft && (preferDraft || (!form.id && !form.name))) {
      setForm((current) => ({
        ...current,
        name: draft.suggestedName || current.name,
      }));
    }
  }

  useEffect(() => {
    void reload(true);
    const listener = (changes: Record<string, chrome.storage.StorageChange>, areaName: string): void => {
      if (areaName === "local" && JOB_WATCH_STORAGE_KEYS.some((key) => changes[key])) void reload();
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, []);

  const activeTasks = tasks.filter((task) => !task.paused);
  const nextRunAt = activeTasks
    .map((task) => task.nextRunAt)
    .filter((value): value is number => typeof value === "number")
    .sort((a, b) => a - b)[0];
  const newJobs = results.filter((result) => result.status === "new").length;

  const filteredResults = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return rankJobWatchResults(results
      .filter((result) => statusFilter === "all" || result.status === statusFilter)
      .filter((result) => taskFilter === "all" || result.watchIds.includes(taskFilter))
      .filter((result) => !dateFrom || result.lastSeenAt >= new Date(`${dateFrom}T00:00:00`).getTime())
      .filter((result) => !dateTo || result.lastSeenAt <= new Date(`${dateTo}T23:59:59.999`).getTime())
      .filter((result) => !normalizedQuery || [result.title, result.company, result.location]
        .some((value) => value?.toLocaleLowerCase().includes(normalizedQuery))));
  }, [dateFrom, dateTo, query, results, statusFilter, taskFilter]);
  const displayedResults = filteredResults.slice(0, 200);

  const formatDateTime = (value?: number): string => value
    ? new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" }).format(value)
    : t("never");

  function resetForm(): void {
    setForm({ ...EMPTY_FORM });
    setFormError("");
  }

  function navigateToSection(target: JobWatchGuideTarget): void {
    setGuideOpen(false);
    window.requestAnimationFrame(() => {
      const section = document.getElementById(`job-watch-${target}`);
      if (!section) return;
      const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      section.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      section.focus({ preventScroll: true });
    });
  }

  function editTask(task: JobWatchTask): void {
    setForm({
      id: task.id,
      name: task.name,
      accountAlias: task.accountAlias,
      frequency: task.frequency,
      time: task.time,
      weekday: task.weekday,
      limit: task.limit,
      catchUpOnStartup: task.catchUpOnStartup,
      useProfileCategories: task.filters.useProfileCategories,
      jobCategories: task.filters.jobCategories,
      includeKeywords: task.filters.includeKeywords.join(", "),
      excludeKeywords: task.filters.excludeKeywords.join(", "),
      locations: task.filters.locations.join(", "),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveTask(): Promise<void> {
    setFormError("");
    setNotice("");
    if (!form.name.trim()) {
      setFormError(t("nameRequired"));
      return;
    }
    const filters = {
      useProfileCategories: form.useProfileCategories,
      jobCategories: form.jobCategories,
      includeKeywords: splitList(form.includeKeywords),
      excludeKeywords: splitList(form.excludeKeywords),
      locations: splitList(form.locations),
    };
    if (form.id) {
      const current = tasks.find((task) => task.id === form.id);
      if (!current) return;
      const updated: JobWatchTask = {
        ...current,
        name: form.name.trim(),
        accountAlias: form.accountAlias,
        frequency: form.frequency,
        time: form.time,
        weekday: form.weekday,
        limit: normalizeWatchLimit(form.limit),
        catchUpOnStartup: form.catchUpOnStartup,
        filters,
        updatedAt: Date.now(),
      };
      updated.nextRunAt = updated.paused ? undefined : nextWatchRun(updated);
      await upsertJobWatchTask(updated);
    } else {
      await upsertJobWatchTask(createJobWatchTask({
        name: form.name,
        accountAlias: form.accountAlias,
        frequency: form.frequency,
        time: form.time,
        weekday: form.weekday,
        limit: form.limit,
        catchUpOnStartup: form.catchUpOnStartup,
        filters,
      }));
    }
    await clearJobWatchDraft();
    setHasDraft(false);
    resetForm();
    setNotice(t("taskSaved"));
    await reload();
  }

  async function togglePaused(task: JobWatchTask): Promise<void> {
    const paused = !task.paused;
    await upsertJobWatchTask({
      ...task,
      paused,
      nextRunAt: paused ? undefined : nextWatchRun(task),
      updatedAt: Date.now(),
    });
    await reload();
  }

  async function removeTask(task: JobWatchTask): Promise<void> {
    if (!window.confirm(`${t("delete")} “${task.name}”?`)) return;
    await deleteJobWatchTask(task.id);
    if (form.id === task.id) resetForm();
    setNotice(t("taskDeleted"));
    await reload();
  }

  async function runTask(task: JobWatchTask): Promise<void> {
    setBusyTaskId(task.id);
    setNotice(t("runStarted"));
    try {
      const response = await chrome.runtime.sendMessage({
        type: "JOB_WATCH_RUN",
        taskId: task.id,
      }) as JobWatchRunResponse;
      if (!response.ok) throw new Error(response.error || t("runFailed"));
      await reload();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t("runFailed"));
      await reload();
    } finally {
      setBusyTaskId("");
    }
  }

  function statusLabel(status: JobWatchResultStatus): string {
    return status === "new" ? t("onlyNew") : t(status);
  }

  function taskStateLabel(task: JobWatchTask): string {
    if (task.lastState === "running") return t("running");
    if (task.lastState === "success") return t("success");
    if (task.lastState === "attention") return t("attention");
    return t("idle");
  }

  function taskErrorLabel(error: string): string {
    if (error === "Collection stopped: no-jobs.") return t("collectionNoJobs");
    if (error === "Collection stopped: page-unchanged.") return t("collectionPageUnchanged");
    if (error === "Collection stopped: loop-detected.") return t("collectionLoopDetected");
    return error;
  }

  function taskCategorySummary(task: JobWatchTask): string {
    if (task.filters.useProfileCategories) return t("profileJobTypes");
    if (!task.filters.jobCategories.length) return t("allJobTypes");
    return task.filters.jobCategories.map((category) => jobCategoryLabel(category, generalT)).join(" · ");
  }

  async function setResultStatus(ids: string[], status: JobWatchResultStatus): Promise<void> {
    if (!ids.length) return;
    await updateJobWatchResults(ids, { status });
    await reload();
  }

  function selectTopResults(count: number): void {
    setSelected(new Set(topRankedJobWatchResultIds(displayedResults, count)));
  }

  async function saveNote(result: JobWatchResult): Promise<void> {
    await updateJobWatchResults([result.id], { note: result.note });
    await reload();
  }

  function exportResults(kind: "csv" | "json" | "markdown", selectedOnly: boolean): void {
    const exportSet = selectedOnly
      ? filteredResults.filter((result) => selected.has(result.id))
      : filteredResults;
    if (!exportSet.length) return;
    const stamp = new Date().toISOString().slice(0, 10);
    if (kind === "csv") {
      downloadJobWatchFile(jobWatchCsv(exportSet, tasks), `polyu-job-watch-${stamp}.csv`, "text/csv;charset=utf-8");
    }
    if (kind === "json") {
      downloadJobWatchFile(jobWatchJson(exportSet), `polyu-job-watch-${stamp}.json`, "application/json;charset=utf-8");
    }
    if (kind === "markdown") {
      downloadJobWatchFile(jobWatchMarkdown(exportSet), `polyu-job-watch-${stamp}.md`, "text/markdown;charset=utf-8");
    }
  }

  async function saveEmailSettings(): Promise<void> {
    setEmailNotice("");
    if (emailSettings.enabled && !emailConnection.connected) {
      setEmailNotice(t("emailConnectionRequired"));
      return;
    }
    if ((emailSettings.enabled || emailSettings.consentAccepted) && !isValidEmailAddress(emailSettings.recipient)) {
      setEmailNotice(t("emailInvalidRecipient"));
      return;
    }
    if (emailSettings.enabled && !emailSettings.consentAccepted) {
      setEmailNotice(t("emailConsentRequired"));
      return;
    }
    const savedSettings = await saveJobWatchEmailSettings(emailSettings);
    setEmailSettings(savedSettings);
    setEmailNotice(t("emailSettingsSaved"));
  }

  async function handleConnectGmail(): Promise<void> {
    setEmailBusy(true);
    setEmailNotice("");
    try {
      const connection = await connectGmail();
      setEmailConnection(connection);
      setEmailNotice(t("emailConnected"));
    } catch (error) {
      setEmailNotice(error instanceof Error ? error.message : t("emailConnectionRequired"));
    } finally {
      setEmailBusy(false);
    }
  }

  async function handleDisconnectGmail(): Promise<void> {
    setEmailBusy(true);
    setEmailNotice("");
    try {
      const connection = await disconnectGmail();
      setEmailConnection(connection);
      setEmailSettings((current) => ({ ...current, enabled: false, connectedAt: undefined }));
      setEmailNotice(t("emailDisconnected"));
    } finally {
      setEmailBusy(false);
    }
  }

  async function handleTestEmail(): Promise<void> {
    setEmailBusy(true);
    setEmailNotice("");
    try {
      if (!emailConnection.connected) throw new Error(t("emailConnectionRequired"));
      if (!emailSettings.consentAccepted) throw new Error(t("emailConsentRequired"));
      if (!isValidEmailAddress(emailSettings.recipient)) throw new Error(t("emailInvalidRecipient"));
      await saveJobWatchEmailSettings(emailSettings);
      await sendJobWatchTestEmail(language);
      setEmailNotice(t("emailTestSent"));
      await reload();
    } catch (error) {
      setEmailNotice(error instanceof Error ? error.message : t("emailDeliveryFailed", { error: "Unknown error" }));
    } finally {
      setEmailBusy(false);
    }
  }

  return (
    <div className="job-watch">
      <section className="watch-hero">
        <div className="watch-hero-copy">
          <div className="watch-eyebrow"><span>{t("experimental")}</span>{t("eyebrow")}</div>
          <h2>{t("title")}</h2>
          <p>{t("description")}</p>
        </div>
        <div className="watch-hero-actions">
          <button className="watch-guide-trigger" type="button" onClick={() => setGuideOpen(true)}>
            <span aria-hidden="true">?</span>
            {guideCopy.openGuide}
          </button>
        </div>
        <div className="watch-timeline">
          <span className="watch-timeline-dot" aria-hidden="true" />
          <span>{t("nextRun")}</span>
          <strong>{nextRunAt ? formatDateTime(nextRunAt) : t("noNextRun")}</strong>
        </div>
        <div className="watch-stats">
          <div><strong>{newJobs}</strong><span>{t("newJobs")}</span></div>
          <div><strong>{results.length}</strong><span>{t("trackedJobs")}</span></div>
          <div><strong>{activeTasks.length}</strong><span>{t("activeWatches")}</span></div>
        </div>
        <p className="watch-requirements">{t("requirements")}</p>
      </section>

      <nav className="watch-route" aria-label={guideCopy.routeLabel}>
        {guideCopy.steps.map((step, index) => {
          const status = step.target === "create"
            ? (form.id ? t("editWatch") : t("filterRules"))
            : step.target === "schedule"
              ? `${tasks.length} · ${t("tasks")}`
              : step.target === "delivery"
                ? (emailConnection.connected ? t("gmailConnected") : t("gmailDisconnected"))
                : `${results.length} · ${t("trackedJobs")}`;
          return (
            <button type="button" key={step.target} onClick={() => navigateToSection(step.target)}>
              <span className="watch-route-index" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
              <span className="watch-route-copy"><strong>{step.shortTitle}</strong><small>{status}</small></span>
              <span className="watch-route-arrow" aria-hidden="true">↓</span>
            </button>
          );
        })}
      </nav>

      {hasDraft && (
        <div className="watch-draft">
          <span className="watch-draft-mark" aria-hidden="true">→</span>
          <div><strong>{t("draftTitle")}</strong><p>{t("draftBody")}</p></div>
        </div>
      )}

      <section id="job-watch-create" className="watch-editor" tabIndex={-1}>
        <div className="watch-section-head">
          <div><p className="watch-kicker">{guideCopy.steps[0].code}</p><h3>{form.id ? t("editWatch") : t("createWatch")}</h3></div>
        </div>
        <div className="watch-form-grid">
          <label className="field">
            <span className="field-label">{t("taskName")}</span>
            <input value={form.name} placeholder={t("taskNamePlaceholder")} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          </label>
          <label className="field">
            <span className="field-label">{t("accountAlias")}</span>
            <input value={form.accountAlias} onChange={(event) => setForm({ ...form, accountAlias: event.target.value })} />
            <span className="help">{t("accountAliasHelp")}</span>
          </label>

          <div className="watch-filter-panel full">
            <div className="watch-filter-heading">
              <div><span className="watch-filter-index">A</span><strong>{t("filterRules")}</strong></div>
              <span>{t("filterPipeline")}</span>
            </div>
            <label className="watch-check watch-profile-categories">
              <input
                type="checkbox"
                checked={form.useProfileCategories}
                onChange={(event) => setForm({ ...form, useProfileCategories: event.target.checked })}
              />
              <span>
                <strong>{t("useProfileCategories")}</strong>
                <small>{targetJobCategories.length
                  ? targetJobCategories.map((category) => jobCategoryLabel(category, generalT)).join(" · ")
                  : t("profileCategoriesEmpty")}</small>
              </span>
            </label>
            <div className={`watch-category-picker ${form.useProfileCategories ? "is-disabled" : ""}`}>
              <span className="field-label">{t("customCategories")}</span>
              <div className="watch-category-chips">
                {JOB_CATEGORY_ORDER.map((category) => {
                  const categorySelected = form.jobCategories.includes(category);
                  return (
                    <button
                      type="button"
                      className={categorySelected ? "selected" : ""}
                      disabled={form.useProfileCategories}
                      aria-pressed={categorySelected}
                      key={category}
                      onClick={() => setForm({
                        ...form,
                        jobCategories: categorySelected
                          ? form.jobCategories.filter((item) => item !== category)
                          : [...form.jobCategories, category],
                      })}
                    >
                      {jobCategoryLabel(category, generalT)}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="watch-filter-grid">
              <label className="field">
                <span className="field-label">{t("includeKeywords")}</span>
                <input value={form.includeKeywords} onChange={(event) => setForm({ ...form, includeKeywords: event.target.value })} placeholder={t("includeKeywordsPlaceholder")} />
                <span className="help">{t("includeKeywordsHelp")}</span>
              </label>
              <label className="field">
                <span className="field-label">{t("excludeKeywords")}</span>
                <input value={form.excludeKeywords} onChange={(event) => setForm({ ...form, excludeKeywords: event.target.value })} placeholder={t("excludeKeywordsPlaceholder")} />
                <span className="help">{t("excludeKeywordsHelp")}</span>
              </label>
              <label className="field full">
                <span className="field-label">{t("locations")}</span>
                <input value={form.locations} onChange={(event) => setForm({ ...form, locations: event.target.value })} placeholder={t("locationsPlaceholder")} />
                <span className="help">{t("locationsHelp")}</span>
              </label>
            </div>
          </div>

          <label className="field">
            <span className="field-label">{t("frequency")}</span>
            <select value={form.frequency} onChange={(event) => setForm({ ...form, frequency: event.target.value as JobWatchFrequency })}>
              <option value="daily">{t("daily")}</option>
              <option value="weekly">{t("weekly")}</option>
            </select>
          </label>
          <label className="field">
            <span className="field-label">{t("runTime")}</span>
            <input type="time" value={form.time} onChange={(event) => setForm({ ...form, time: event.target.value })} />
          </label>
          {form.frequency === "weekly" && (
            <label className="field">
              <span className="field-label">{t("weekday")}</span>
              <select value={form.weekday} onChange={(event) => setForm({ ...form, weekday: Number(event.target.value) })}>
                {WEEKDAYS.map((day, index) => <option value={index} key={day}>{t(day)}</option>)}
              </select>
            </label>
          )}
          <label className="field">
            <span className="field-label">{t("readLimit")}</span>
            <input type="number" min="1" max="200" list="job-watch-limits" value={form.limit} onChange={(event) => setForm({ ...form, limit: Number(event.target.value) })} />
            <datalist id="job-watch-limits"><option value="20" /><option value="50" /><option value="100" /><option value="200" /></datalist>
          </label>
          <label className="watch-check full">
            <input type="checkbox" checked={form.catchUpOnStartup} onChange={(event) => setForm({ ...form, catchUpOnStartup: event.target.checked })} />
            <span>{t("catchUp")}</span>
          </label>
        </div>
        {formError && <p className="watch-error" role="alert">{formError}</p>}
        <div className="watch-editor-actions">
          {form.id && <button className="button secondary-button" type="button" onClick={resetForm}>{t("cancel")}</button>}
          <button className="button" type="button" onClick={() => void saveTask()}>{form.id ? t("updateWatch") : t("saveWatch")}</button>
        </div>
      </section>

      <section id="job-watch-schedule" className="watch-tasks" tabIndex={-1}>
        <div className="watch-section-head">
          <div><p className="watch-kicker">{guideCopy.steps[1].code}</p><h3>{t("tasks")}</h3></div>
          {notice && <span className="watch-notice">{notice}</span>}
        </div>
        {!tasks.length ? <div className="watch-empty">{t("noTasks")}</div> : (
          <div className="watch-task-list">
            {tasks.map((task) => (
              <article className={`watch-task state-${task.lastState} ${task.paused ? "paused" : ""}`} key={task.id}>
                <div className="watch-task-main">
                  <div className="watch-task-title"><span className="watch-source">{t("sourcePolyU")}</span><h4>{task.name}</h4></div>
                  <span className={`watch-state state-${task.lastState}`}>{taskStateLabel(task)}</span>
                </div>
                <div className="watch-task-filters">
                  <span>{taskCategorySummary(task)}</span>
                  {!!task.filters.includeKeywords.length && <span>+ {task.filters.includeKeywords.join(", ")}</span>}
                  {!!task.filters.excludeKeywords.length && <span>− {task.filters.excludeKeywords.join(", ")}</span>}
                  {!!task.filters.locations.length && <span>⌖ {task.filters.locations.join(", ")}</span>}
                </div>
                <div className="watch-task-meta">
                  <span>{task.frequency === "daily" ? t("daily") : `${t("weekly")} · ${t(WEEKDAYS[task.weekday])}`} · {task.time}</span>
                  <span>{t("lastRun")}: {formatDateTime(task.lastRunAt)}</span>
                  {task.lastResultCount !== undefined && <span>{t("foundSummary", { total: task.lastResultCount, newCount: task.lastNewCount || 0 })}</span>}
                  {task.lastEmailState === "sent" && <span>{t("emailDeliverySent", { count: task.lastEmailCount || 0 })}</span>}
                </div>
                {task.lastError && <p className="watch-task-error">{taskErrorLabel(task.lastError)}</p>}
                <div className="watch-task-actions">
                  <button className="button compact" type="button" disabled={busyTaskId === task.id || task.lastState === "running"} onClick={() => void runTask(task)}>
                    {busyTaskId === task.id || task.lastState === "running" ? t("running") : t("runNow")}
                  </button>
                  <button className="text-button" type="button" onClick={() => void togglePaused(task)}>{task.paused ? t("resume") : t("pause")}</button>
                  <button className="text-button" type="button" onClick={() => editTask(task)}>{t("edit")}</button>
                  <button className="text-button" type="button" onClick={() => chrome.tabs.create({ url: POLYU_JOB_LIST_URL })}>{t("openSource")}</button>
                  <button className="text-button danger" type="button" onClick={() => void removeTask(task)}>{t("delete")}</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section id="job-watch-delivery" className="watch-email" tabIndex={-1}>
        <div className="watch-section-head">
          <div>
            <p className="watch-kicker">{guideCopy.steps[2].code} · Gmail</p>
            <h3>{t("emailTitle")}</h3>
            <p>{t("emailDescription")}</p>
          </div>
          <span className={`watch-email-state ${emailConnection.connected ? "connected" : ""}`}>
            {emailConnection.connected ? t("gmailConnected") : t("gmailDisconnected")}
          </span>
        </div>

        {!emailConnection.configured && (
          <div className="watch-email-setup" role="status">
            <strong>{t("oauthNotConfigured")}</strong>
            <span>{t("oauthSetupHelp")}</span>
            <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer">{t("oauthSetupLink")} →</a>
          </div>
        )}

        <div className="watch-email-grid">
          <label className="field watch-email-recipient">
            <span className="field-label">{t("emailRecipient")}</span>
            <input
              type="email"
              inputMode="email"
              autoComplete="email"
              value={emailSettings.recipient}
              placeholder="student@example.com"
              onChange={(event) => setEmailSettings({ ...emailSettings, recipient: event.target.value })}
            />
            <span className="help">{t("emailRecipientHelp")}</span>
          </label>
          <label className="field">
            <span className="field-label">{t("emailMinimumScore")}</span>
            <input
              type="number"
              min="0"
              max="100"
              value={emailSettings.minimumScore}
              onChange={(event) => setEmailSettings({ ...emailSettings, minimumScore: Number(event.target.value) })}
            />
            <span className="help">{t("emailMinimumScoreHelp")}</span>
          </label>
          <label className="field">
            <span className="field-label">{t("emailMaximumJobs")}</span>
            <input
              type="number"
              min="1"
              max="30"
              value={emailSettings.maximumJobs}
              onChange={(event) => setEmailSettings({ ...emailSettings, maximumJobs: Number(event.target.value) })}
            />
            <span className="help">{t("emailMaximumJobsHelp")}</span>
          </label>
          <div className="watch-email-connection-actions">
            {emailConnection.connected ? (
              <button className="button secondary-button" type="button" disabled={emailBusy} onClick={() => void handleDisconnectGmail()}>{t("disconnectGmail")}</button>
            ) : (
              <button className="button" type="button" disabled={emailBusy || !emailConnection.configured} onClick={() => void handleConnectGmail()}>{t("connectGmail")}</button>
            )}
            <button className="button secondary-button" type="button" disabled={emailBusy || !emailConnection.connected} onClick={() => void handleTestEmail()}>{t("sendTestEmail")}</button>
          </div>
        </div>

        <div className="watch-email-consent">
          <label className="watch-check">
            <input
              type="checkbox"
              checked={emailSettings.consentAccepted}
              onChange={(event) => setEmailSettings({
                ...emailSettings,
                consentAccepted: event.target.checked,
                enabled: event.target.checked ? emailSettings.enabled : false,
              })}
            />
            <span>{t("emailConsent")}</span>
          </label>
          <label className="watch-check watch-email-enable">
            <input
              type="checkbox"
              checked={emailSettings.enabled}
              disabled={!emailSettings.consentAccepted || !emailConnection.connected}
              onChange={(event) => setEmailSettings({ ...emailSettings, enabled: event.target.checked })}
            />
            <span><strong>{t("enableEmail")}</strong><small>{t("emailNewOnly")}</small></span>
          </label>
        </div>
        <div className="watch-email-footer">
          <span className="watch-email-notice" role="status">{emailNotice}</span>
          <button className="button" type="button" disabled={emailBusy} onClick={() => void saveEmailSettings()}>{t("saveEmailSettings")}</button>
        </div>
      </section>

      <section id="job-watch-review" className="watch-results" tabIndex={-1}>
        <div className="watch-section-head">
          <div><p className="watch-kicker">{guideCopy.steps[3].code}</p><h3>{t("localList")}</h3><p>{t("localListDescription")}</p></div>
        </div>
        <div className="watch-result-controls">
          <input className="watch-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("searchResults")} />
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as "all" | JobWatchResultStatus)}>
            <option value="all">{t("allStatuses")}</option>
            {RESULT_STATUSES.map((status) => <option value={status} key={status}>{statusLabel(status)}</option>)}
          </select>
          <select value={taskFilter} onChange={(event) => setTaskFilter(event.target.value)}>
            <option value="all">{t("allWatches")}</option>
            {tasks.map((task) => <option value={task.id} key={task.id}>{task.name}</option>)}
          </select>
          <input type="date" value={dateFrom} aria-label={t("fromDate")} title={t("fromDate")} onChange={(event) => setDateFrom(event.target.value)} />
          <input type="date" value={dateTo} aria-label={t("toDate")} title={t("toDate")} onChange={(event) => setDateTo(event.target.value)} />
        </div>
        <div className="watch-batch-bar">
          <div className="watch-selection-controls" role="group" aria-label={t("selectAll")}>
            <span className="watch-selection-label">{t("selectAll")}</span>
            <div className="watch-selection-presets">
              {[10, 20, 30].map((count) => (
                <button
                  type="button"
                  key={count}
                  disabled={!displayedResults.length}
                  onClick={() => selectTopResults(count)}
                >
                  {t("selectTop", { count })}
                </button>
              ))}
            </div>
            <div className="watch-selection-custom">
              <label htmlFor="watch-custom-selection-count">{t("customSelection")}</label>
              <input
                id="watch-custom-selection-count"
                type="number"
                min="1"
                max={Math.max(displayedResults.length, 1)}
                inputMode="numeric"
                value={customSelectionCount}
                onChange={(event) => setCustomSelectionCount(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") selectTopResults(Number(customSelectionCount));
                }}
              />
              <button
                type="button"
                disabled={!displayedResults.length || Number(customSelectionCount) < 1}
                onClick={() => selectTopResults(Number(customSelectionCount))}
              >
                {t("selectCustom")}
              </button>
            </div>
            <button
              className="watch-selection-clear"
              type="button"
              disabled={!selected.size}
              onClick={() => setSelected(new Set())}
            >
              {t("clearSelection")}
            </button>
          </div>
          <span>{t("selectedCount", { count: selected.size })}</span>
          <select value={batchStatus} onChange={(event) => setBatchStatus(event.target.value as JobWatchResultStatus)}>
            {RESULT_STATUSES.map((status) => <option value={status} key={status}>{statusLabel(status)}</option>)}
          </select>
          <button className="text-button" type="button" disabled={!selected.size} onClick={() => void setResultStatus([...selected], batchStatus)}>{t("applyStatus")}</button>
          <div className="watch-export">
            <select aria-label={t("exportScope")} value={exportSelectedOnly ? "selected" : "all"} onChange={(event) => setExportSelectedOnly(event.target.value === "selected")}>
              <option value="all">{t("exportAll")}</option>
              <option value="selected" disabled={!selected.size}>{t("exportSelected")}</option>
            </select>
            <button type="button" onClick={() => exportResults("csv", exportSelectedOnly)}>{t("csv")}</button>
            <button type="button" onClick={() => exportResults("json", exportSelectedOnly)}>{t("json")}</button>
            <button type="button" onClick={() => exportResults("markdown", exportSelectedOnly)}>{t("markdown")}</button>
          </div>
        </div>
        {!displayedResults.length ? <div className="watch-empty">{t("noResults")}</div> : (
          <div className="watch-result-list">
            {displayedResults.map((result, index) => {
              const applyByEmailUrl = polyuApplyByEmailUrl(result.url);
              const markSeen = (): void => {
                if (result.status === "new") void setResultStatus([result.id], "seen");
              };
              return (
              <article className={`watch-result status-${result.status}`} key={result.id}>
                <input
                  className="watch-result-select"
                  type="checkbox"
                  checked={selected.has(result.id)}
                  onChange={(event) => setSelected((current) => {
                    const next = new Set(current);
                    if (event.target.checked) next.add(result.id);
                    else next.delete(result.id);
                    return next;
                  })}
                />
                <div className="watch-result-copy">
                  <div className="watch-result-title-row">
                    <h4>
                      <span className={`watch-rank${index < 3 ? " is-top" : ""}`} aria-hidden="true">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span>{result.title}</span>
                    </h4>
                    <span className={`watch-match${result.scoreSource === "ai" && result.rankingScore !== undefined ? "" : " pending"}`}>
                      {result.scoreSource === "ai" && result.rankingScore !== undefined
                        ? t("match", { score: result.rankingScore })
                        : t("awaitingAi")}
                    </span>
                  </div>
                  <p className="watch-result-company">{[result.company, result.location, result.employmentType].filter(Boolean).join(" · ")}</p>
                  {result.descriptionSnippet && <p className="watch-result-snippet">{result.descriptionSnippet}</p>}
                  <div className="watch-result-dates">
                    <span>{t("firstSeen")}: {formatDateTime(result.firstSeenAt)}</span>
                    <span>{t("lastSeen")}: {formatDateTime(result.lastSeenAt)}</span>
                  </div>
                  <div className="watch-result-note">
                    <input
                      value={result.note}
                      placeholder={t("notePlaceholder")}
                      aria-label={t("note")}
                      onChange={(event) => setResults((current) => current.map((item) => item.id === result.id ? { ...item, note: event.target.value } : item))}
                    />
                    <button className="text-button" type="button" onClick={() => void saveNote(result)}>{t("saveNote")}</button>
                  </div>
                </div>
                <div className="watch-result-actions">
                  <select value={result.status} onChange={(event) => void setResultStatus([result.id], event.target.value as JobWatchResultStatus)}>
                    {RESULT_STATUSES.map((status) => <option value={status} key={status}>{statusLabel(status)}</option>)}
                  </select>
                  <div className="watch-result-links">
                    <a href={result.url} target="_blank" rel="noreferrer" onClick={markSeen}>{t("viewJob")} →</a>
                    {applyByEmailUrl && (
                      <a href={applyByEmailUrl} target="_blank" rel="noreferrer" onClick={markSeen}>{t("applyByEmail")} →</a>
                    )}
                  </div>
                </div>
              </article>
              );
            })}
          </div>
        )}
        <div className="watch-local-note"><strong>{t("futureEmail")}</strong><span>{t("privacyFooter")}</span></div>
      </section>

      {guideOpen && (
        <JobWatchGuideDialog
          language={language}
          onClose={() => setGuideOpen(false)}
          onNavigate={navigateToSection}
        />
      )}
    </div>
  );
}
