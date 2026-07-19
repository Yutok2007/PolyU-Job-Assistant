import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { filterJobsForQuery, parseQueryLocally } from "../analysis/search";
import { calculateWeightedScore, normalize, rankJobs, recommendationFor } from "../analysis/scoring";
import { createTranslator, jobCategoryLabel, recommendationLabel, type Translate } from "../i18n";
import { JOB_CATEGORY_ORDER } from "../analysis/jobCategories";
import { getWidgetPosition, savePreferences, saveWidgetPosition } from "../storage";
import { crawlJobDetails } from "../extractor/detailCrawler";
import { collectJobsAcrossPages } from "../extractor/pageCollector";
import { normalizeCollectionLimit } from "../preferences";
import { clampWidgetPosition, passedDragThreshold } from "./widgetPosition";
import { shouldApplyBoardFiltering } from "./visibilityPolicy";
import {
  DEFAULT_PREFERENCES,
  DEFAULT_PROFILE,
  type AiJobResult,
  type JobCategory,
  type JobPosting,
  type Language,
  type Preferences,
  type RankedJob,
  type StudentProfile,
  type StructuredSearchFilters,
  type WidgetPosition,
} from "../types";
import { applyJobVisibility, extractJobs, restoreJobVisibility } from "../extractor";

type Tab = "ranked" | "search";

interface AiResponse {
  ok: boolean;
  results?: AiJobResult[];
  filters?: StructuredSearchFilters;
  error?: string;
}

interface PublicStateResponse {
  ok: boolean;
  state?: { profile: StudentProfile; preferences: Preferences };
  preferences?: Preferences;
  code?: "VAULT_LOCKED" | "STATE_ERROR";
}

type SettingsSection = "profile" | "matching" | "ai" | "security";

interface WidgetDragState {
  pointerId: number;
  startX: number;
  startY: number;
  origin: WidgetPosition;
  latest: WidgetPosition;
  width: number;
  height: number;
  dragged: boolean;
  launcher: boolean;
}

function profileReady(profile: StudentProfile): boolean {
  return Boolean(profile.major.trim() && (profile.skills.length || profile.interestedFields.length));
}

function mergeCollectedJobs(cached: JobPosting[], current: JobPosting[]): JobPosting[] {
  const merged = new Map(cached.map((job) => [job.id, job]));
  current.forEach((job) => {
    const existing = merged.get(job.id);
    if (!existing || job.description.length > existing.description.length) merged.set(job.id, job);
  });
  return [...merged.values()];
}

function matchesTargetCategories(job: JobPosting, categories: JobCategory[]): boolean {
  return !categories.length || job.categories.some((category) => categories.includes(category));
}

function mergeAiResults(jobs: RankedJob[], results: AiJobResult[]): RankedJob[] {
  const byId = new Map(results.map((result) => [result.id, result]));
  return jobs.map((job) => {
    const result = byId.get(job.id);
    if (!result) return job;
    const breakdown = { ...job.breakdown, ...result.breakdown };
    const matchScore = calculateWeightedScore(breakdown);
    const extracted = result.extractedJob;
    return {
      ...job,
      requiredSkills: extracted?.requiredSkills?.length ? extracted.requiredSkills : job.requiredSkills,
      preferredMajors: extracted?.preferredMajors?.length ? extracted.preferredMajors : job.preferredMajors,
      location: extracted?.location || job.location,
      internshipPeriod: extracted?.internshipPeriod || job.internshipPeriod,
      postingDate: extracted?.postingDate || job.postingDate,
      closingDate: extracted?.closingDate || job.closingDate,
      startDate: extracted?.startDate || job.startDate,
      endDate: extracted?.endDate || job.endDate,
      workingHours: extracted?.workingHours || job.workingHours,
      categories: job.categories.length ? job.categories : (extracted?.categories || []),
      breakdown,
      matchScore,
      technicalMatchScore: Math.round((breakdown.major + breakdown.skills) / 2),
      recommendation: recommendationFor(matchScore),
      reasons: result.matchingReasons?.length ? result.matchingReasons : job.reasons,
      companyReputationScore: result.companyReputationScore,
      companyReputationExplanation: result.companyReputationExplanation,
      missingSkills: result.missingSkills,
      aiExplanation: result.explanation,
      aiAnalysisComplete: true,
    };
  }).sort((a, b) => b.matchScore - a.matchScore)
    .map((job, index) => ({ ...job, rank: index + 1 }));
}

function localizedReason(job: RankedJob, profile: StudentProfile, t: Translate): string {
  if (job.aiExplanation) return job.aiExplanation;
  if (job.breakdown.major >= 70) {
    return t("reasonStrongMajor", { major: profile.major || profile.department });
  }
  if (job.breakdown.skills >= 60) {
    const target = normalize(`${job.title} ${job.description} ${job.requiredSkills.join(" ")}`);
    const matched = profile.skills.filter((skill) => target.includes(normalize(skill))).slice(0, 3);
    return matched.length
      ? t("reasonSkills", { skills: matched.join(", ") })
      : t("reasonSkillsGeneric");
  }
  if (job.breakdown.interests >= 60) return t("reasonInterests");
  if (job.breakdown.location >= 70 && job.location) return t("reasonLocation", { location: job.location });
  if (job.breakdown.period >= 70 && job.internshipPeriod) return t("reasonPeriod");
  return t("reasonLimited");
}

export function App(): React.JSX.Element {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("ranked");
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [jobs, setJobs] = useState<RankedJob[]>([]);
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<RankedJob[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: "warning" | "error"; text: string } | null>(null);
  const [vaultLocked, setVaultLocked] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState("");
  const [categoryFilters, setCategoryFilters] = useState<JobCategory[]>([]);
  const [categoryExcludedIds, setCategoryExcludedIds] = useState<string[]>([]);
  const [collectionStarted, setCollectionStarted] = useState(false);
  const [widgetPosition, setWidgetPosition] = useState<WidgetPosition | null>(null);
  const [renderedWidgetPosition, setRenderedWidgetPosition] = useState<WidgetPosition | null>(null);
  const [viewportRevision, setViewportRevision] = useState(0);
  const storedCategorySignature = useRef<string | null>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const dragState = useRef<WidgetDragState | null>(null);
  const suppressLauncherClick = useRef(false);
  const collectionInProgress = useRef(false);
  const collectedJobs = useRef<JobPosting[]>([]);
  const currentPageJobs = useRef<JobPosting[]>([]);

  const refresh = useCallback(async () => {
    if (collectionInProgress.current) return;
    const response = await chrome.runtime.sendMessage({ type: "GET_PUBLIC_STATE" }) as PublicStateResponse;
    const pageJobs = extractJobs();
    currentPageJobs.current = pageJobs;
    const allExtracted = mergeCollectedJobs(collectedJobs.current, pageJobs);
    if (!response.ok || !response.state) {
      setVaultLocked(response.code === "VAULT_LOCKED");
      setProfile(DEFAULT_PROFILE);
      setPreferences(response.preferences || DEFAULT_PREFERENCES);
      setCategoryExcludedIds([]);
      setJobs(rankJobs(allExtracted, DEFAULT_PROFILE));
      return;
    }
    const targetCategories = response.state.profile.targetJobCategories;
    const extracted = allExtracted.filter((job) => matchesTargetCategories(job, targetCategories));
    const excludedOnPage = pageJobs.filter((job) => !matchesTargetCategories(job, targetCategories)).map((job) => job.id);
    setVaultLocked(false);
    setProfile(response.state.profile);
    setPreferences(response.state.preferences);
    setJobs(rankJobs(extracted, response.state.profile));
    const nextCategorySignature = [...response.state.profile.targetJobCategories].sort().join("|");
    if (storedCategorySignature.current !== nextCategorySignature) {
      setCategoryFilters(response.state.profile.targetJobCategories);
      setCategoryExcludedIds(excludedOnPage);
      collectedJobs.current = collectedJobs.current.filter((job) => matchesTargetCategories(job, targetCategories));
      storedCategorySignature.current = nextCategorySignature;
    } else if (excludedOnPage.length) {
      setCategoryExcludedIds((current) => [...new Set([...current, ...excludedOnPage])]);
    }
  }, []);

  useEffect(() => {
    void getWidgetPosition().then((position) => {
      setWidgetPosition(position);
      setRenderedWidgetPosition(position);
    });
  }, []);

  useEffect(() => {
    const handleResize = () => setViewportRevision((value) => value + 1);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useLayoutEffect(() => {
    if (!widgetPosition) return;
    const element = open ? panelRef.current : launcherRef.current;
    if (!element) return;
    const rect = element.getBoundingClientRect();
    setRenderedWidgetPosition(clampWidgetPosition(
      widgetPosition,
      { width: rect.width, height: rect.height },
      { width: window.innerWidth, height: window.innerHeight },
    ));
  }, [open, viewportRevision, widgetPosition]);

  useEffect(() => {
    void refresh();
    const storageListener = () => void refresh();
    chrome.storage.onChanged.addListener(storageListener);
    const observer = new MutationObserver(() => {
      if (collectionInProgress.current) return;
      window.clearTimeout((window as Window & { __pjiaTimer?: number }).__pjiaTimer);
      (window as Window & { __pjiaTimer?: number }).__pjiaTimer = window.setTimeout(() => void refresh(), 700);
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      chrome.storage.onChanged.removeListener(storageListener);
      restoreJobVisibility();
    };
  }, [refresh]);

  function beginWidgetDrag(event: React.PointerEvent<HTMLElement>, launcher: boolean): void {
    if (event.button !== 0) return;
    const element = launcher ? launcherRef.current : panelRef.current;
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const origin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    dragState.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      origin,
      latest: origin,
      width: rect.width,
      height: rect.height,
      dragged: false,
      launcher,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveWidget(event: React.PointerEvent<HTMLElement>): void {
    const drag = dragState.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;
    if (!drag.dragged && !passedDragThreshold(deltaX, deltaY)) return;
    event.preventDefault();
    drag.dragged = true;
    drag.latest = clampWidgetPosition(
      { x: drag.origin.x + deltaX, y: drag.origin.y + deltaY },
      { width: drag.width, height: drag.height },
      { width: window.innerWidth, height: window.innerHeight },
    );
    setWidgetPosition(drag.latest);
    setRenderedWidgetPosition(drag.latest);
  }

  function endWidgetDrag(event: React.PointerEvent<HTMLElement>): void {
    const drag = dragState.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    dragState.current = null;
    if (!drag.dragged) return;
    if (drag.launcher) suppressLauncherClick.current = true;
    void saveWidgetPosition(drag.latest);
  }

  function openLauncher(): void {
    if (suppressLauncherClick.current) {
      suppressLauncherClick.current = false;
      return;
    }
    setOpen(true);
  }

  const hiddenIds = useMemo(() => {
    if (vaultLocked) return new Set<string>();
    const result = new Set(categoryExcludedIds);
    jobs.filter((job) => {
      const belowScore = Boolean(preferences?.filteringEnabled && job.matchScore < preferences.hideThreshold);
      const outsideCategory = Boolean(categoryFilters.length && !job.categories.some((category) => categoryFilters.includes(category)));
      return belowScore || outsideCategory;
    }).forEach((job) => result.add(job.id));
    return result;
  }, [jobs, preferences, vaultLocked, categoryFilters, categoryExcludedIds]);
  const language = preferences?.language ?? "en";
  const t = createTranslator(language);

  useEffect(() => {
    if (shouldApplyBoardFiltering(
      collectionStarted,
      preferences?.filteringEnabled ?? false,
      categoryFilters.length,
      categoryExcludedIds.length,
    )) applyJobVisibility(hiddenIds);
    else restoreJobVisibility();
  }, [hiddenIds, preferences?.filteringEnabled, categoryFilters.length, categoryExcludedIds.length, collectionStarted]);

  async function toggleFiltering(): Promise<void> {
    if (!preferences) return;
    const next = { ...preferences, filteringEnabled: !preferences.filteringEnabled };
    setPreferences(next);
    await savePreferences(next);
  }

  async function changeLanguage(value: Language): Promise<void> {
    if (!preferences) return;
    const next = { ...preferences, language: value };
    setPreferences(next);
    await savePreferences(next);
  }

  async function openSettings(section: SettingsSection): Promise<void> {
    try {
      const response = await chrome.runtime.sendMessage({ type: "OPEN_SETTINGS", section }) as { ok?: boolean; error?: string };
      if (!response?.ok) throw new Error(response?.error || t("openSettingsFailed"));
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : t("openSettingsFailed") });
    }
  }

  async function runAiAnalysis(): Promise<void> {
    if (!profile || (!jobs.length && !currentPageJobs.current.length)) return;
    setCollectionStarted(true);
    collectionInProgress.current = true;
    setBusy(true);
    setMessage(null);
    try {
      const collection = await collectJobsAcrossPages(normalizeCollectionLimit(preferences?.collectionLimit), {
        initialJobs: collectedJobs.current.length ? collectedJobs.current : jobs,
        allowedCategories: profile.targetJobCategories,
        onProgress: ({ collected, excluded, target, pagesVisited }) => {
          setAnalysisProgress(t("collectionProgress", { collected, excluded, target, page: pagesVisited }));
        },
      });
      setCategoryExcludedIds(collection.excludedIds);
      const crawl = await crawlJobDetails(collection.jobs, (completed, total) => {
        setAnalysisProgress(t("crawlProgress", { completed, total }));
      });
      const crawled = crawl.jobs;
      collectedJobs.current = crawled;
      let ranked = rankJobs(crawled, profile);
      setJobs(ranked);
      setSearchResults(null);
      const verifiedIds = new Set(crawl.verifiedIds);
      const analysisQueue = ranked.filter((job) => verifiedIds.has(job.id));
      if (!analysisQueue.length) throw new Error(t("noVerifiedJobDetails"));
      for (let index = 0; index < analysisQueue.length; index += 1) {
        setAnalysisProgress(t("aiScoreProgress", { completed: index + 1, total: analysisQueue.length }));
        const response = await chrome.runtime.sendMessage({ type: "AI_ANALYZE_JOBS", jobs: [analysisQueue[index]] }) as AiResponse;
        if (!response.ok || !response.results) throw new Error(response.error || t("aiAnalysisFailed"));
        ranked = mergeAiResults(ranked, response.results);
        setJobs(ranked);
      }
      setAnalysisProgress(t("analysisComplete", { count: analysisQueue.length, total: ranked.length }));
      const warnings: string[] = [];
      if (crawl.failedIds.length) warnings.push(t("crawlIncomplete", { verified: crawl.verifiedIds.length, total: crawled.length, failed: crawl.failedIds.length }));
      if (!collection.reachedTarget) warnings.push(t("collectionStopped", { collected: collection.collected, target: collection.target }));
      if (warnings.length) setMessage({ type: "warning", text: warnings.join(" ") });
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : t("aiAnalysisFailed") });
      setAnalysisProgress("");
    } finally {
      collectionInProgress.current = false;
      setBusy(false);
    }
  }

  async function runSearch(): Promise<void> {
    if (!query.trim()) return;
    setBusy(true);
    setMessage(null);
    let filters = parseQueryLocally(query);
    try {
      const response = await chrome.runtime.sendMessage({ type: "AI_PARSE_QUERY", query }) as AiResponse;
      if (response.ok && response.filters) filters = response.filters;
      else setMessage({ type: "warning", text: t("aiLocalFallback", { error: response.error || t("aiNotConfigured") }) });
    } catch {
      setMessage({ type: "warning", text: t("aiUnavailableFallback") });
    }
    setSearchResults(filterJobsForQuery(jobs, filters));
    setBusy(false);
  }

  const visibleJobs = jobs.length - hiddenIds.size;
  const unfilteredDisplayedJobs = tab === "search" && searchResults ? searchResults : jobs;
  const displayedJobs = categoryFilters.length
    ? unfilteredDisplayedJobs.filter((job) => job.categories.some((category) => categoryFilters.includes(category)))
    : unfilteredDisplayedJobs;

  function toggleCategory(category?: JobCategory): void {
    if (!category) {
      setCategoryFilters([]);
      return;
    }
    setCategoryFilters((current) => current.includes(category)
      ? current.filter((value) => value !== category)
      : [...current, category]);
  }

  if (!open) {
    return (
      <button
        ref={launcherRef}
        className={`launcher ${renderedWidgetPosition ? "positioned" : ""}`}
        style={renderedWidgetPosition ? { left: renderedWidgetPosition.x, top: renderedWidgetPosition.y } : undefined}
        type="button"
        onClick={openLauncher}
        onPointerDown={(event) => beginWidgetDrag(event, true)}
        onPointerMove={moveWidget}
        onPointerUp={endWidgetDrag}
        onPointerCancel={endWidgetDrag}
        aria-label={t("launcher")}
        title={t("dragWidget")}
      >
        <span className="launcher-mark">P</span>
        {t("launcher")}
        <span className="launcher-count">{jobs.length}</span>
      </button>
    );
  }

  return (
    <section
      ref={panelRef}
      className={`panel ${renderedWidgetPosition ? "positioned" : ""}`}
      style={renderedWidgetPosition ? { left: renderedWidgetPosition.x, top: renderedWidgetPosition.y } : undefined}
      lang={language}
      aria-label={t("extensionName")}
    >
      <header className="panel-header">
        <div className="header-row">
          <div>
            <p className="eyebrow">{t("contentEyebrow")}</p>
            <h2 className="panel-title">{t("dashboard")}</h2>
          </div>
           <div className="header-controls">
            <button className="drag-handle" type="button" aria-label={t("dragWidget")} title={t("dragWidget")} onPointerDown={(event) => beginWidgetDrag(event, false)} onPointerMove={moveWidget} onPointerUp={endWidgetDrag} onPointerCancel={endWidgetDrag}>⠿</button>
            <select className="content-language" value={language} aria-label={t("language")} onChange={(event) => void changeLanguage(event.target.value as Language)}>
              <option value="en">English</option><option value="zh-CN">简体中文</option><option value="zh-TW">繁體中文</option>
            </select>
            <button className="icon-button" type="button" onClick={() => setOpen(false)} aria-label={t("close")}>×</button>
          </div>
        </div>
        <div className="summary-row">
          <div className="summary-card"><span className="summary-value">{jobs.length}</span><span className="summary-label">{t("found")}</span></div>
          <div className="summary-card"><span className="summary-value">{visibleJobs}</span><span className="summary-label">{t("shown")}</span></div>
          <div className="summary-card"><span className="summary-value">{jobs[0]?.matchScore ?? 0}%</span><span className="summary-label">{t("bestMatch")}</span></div>
        </div>
      </header>
      <nav className="tabs" aria-label="Assistant sections">
        <button className={`tab ${tab === "ranked" ? "active" : ""}`} type="button" onClick={() => setTab("ranked")}>{t("rankedJobs")}</button>
        <button className={`tab ${tab === "search" ? "active" : ""}`} type="button" onClick={() => setTab("search")}>{t("aiSearch")}</button>
      </nav>
      <div className="body">
        {!profileReady(profile || DEFAULT_PROFILE) && (
          <div className="notice warning">
            {t("profileIncomplete")}{" "}
            <button className="button secondary" type="button" onClick={() => void openSettings("profile")}>{t("setupProfile")}</button>
          </div>
        )}
        {vaultLocked && (
          <div className="notice warning">
            {t("vaultLockedContent")}{" "}
            <button className="button secondary" type="button" onClick={() => void openSettings("security")}>{t("unlockVault")}</button>
          </div>
        )}
        {message && <div className={`notice ${message.type}`}>{message.text}</div>}
        {analysisProgress && <div className="notice progress">{analysisProgress}</div>}
        <div className="category-filters" aria-label={t("jobCategoryTarget")}>
          <button className={`category-filter ${categoryFilters.length ? "" : "active"}`} type="button" onClick={() => toggleCategory()}>{t("jobCategoryAll")} <span>{jobs.length}</span></button>
          {JOB_CATEGORY_ORDER.map((category) => {
            const count = jobs.filter((job) => job.categories.includes(category)).length;
            return <button className={`category-filter ${categoryFilters.includes(category) ? "active" : ""}`} type="button" key={category} onClick={() => toggleCategory(category)}>{jobCategoryLabel(category, t)} <span>{count}</span></button>;
          })}
        </div>
        {tab === "ranked" ? (
          <>
            <div className="toolbar">
              <label className="toggle-label">
                <input type="checkbox" checked={preferences?.filteringEnabled ?? false} onChange={() => void toggleFiltering()} />
                {t("hideBelow", { threshold: preferences?.hideThreshold ?? 40 })}
              </label>
              <button className="button" type="button" disabled={busy || (!jobs.length && !currentPageJobs.current.length)} onClick={() => void runAiAnalysis()}>
                {busy ? t("analyzing") : t("aiAnalyze", { count: normalizeCollectionLimit(preferences?.collectionLimit) })}
              </button>
            </div>
            <JobList jobs={displayedJobs} profile={profile || DEFAULT_PROFILE} t={t} showDetails={preferences?.showMatchBadges ?? true} emptyText={t("noCredibleJobs")} />
          </>
        ) : (
          <>
            <textarea
              className="search-box"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("searchPlaceholder")}
            />
            <div className="search-actions">
              <button className="button" type="button" disabled={busy || !query.trim()} onClick={() => void runSearch()}>
                {busy ? t("searching") : t("searchCurrent")}
              </button>
              {searchResults && <button className="button secondary" type="button" onClick={() => setSearchResults(null)}>{t("clear")}</button>}
            </div>
            <JobList jobs={searchResults || []} profile={profile || DEFAULT_PROFILE} t={t} showDetails={preferences?.showMatchBadges ?? true} emptyText={searchResults ? t("noMatches") : t("describeOpportunity")} />
          </>
        )}
        <p className="footer-note">{t("footerPrivacy")}</p>
      </div>
    </section>
  );
}

function JobList({ jobs, emptyText, showDetails, profile, t }: { jobs: RankedJob[]; emptyText: string; showDetails: boolean; profile: StudentProfile; t: Translate }): React.JSX.Element {
  if (!jobs.length) return <div className="empty">{emptyText}</div>;
  return (
    <div className="job-list">
      {jobs.map((job) => (
        <article className="job-card" key={job.id}>
          <div className="job-top">
            <span className="rank">{job.rank}</span>
            <div>
              <h3 className="job-title">{job.title}</h3>
              <p className="company">{job.company || t("companyUnknown")}</p>
            </div>
            <span className="score">{job.matchScore}%</span>
          </div>
          {showDetails && <p className="reason">{localizedReason(job, profile, t)}</p>}
          {job.detailCrawlStatus === "failed" && <p className="crawl-status failed">{t("jobDetailUnverified")}</p>}
          {job.detailCrawlStatus === "verified" && <p className="crawl-status verified">{job.aiAnalysisComplete ? t("jobDetailAiVerified") : t("jobDetailVerified")}</p>}
          {showDetails && (
            <div className="score-breakdown" aria-label={t("scoreBreakdown")}>
              <ScorePart label={t("scoreMajor")} value={job.breakdown.major} />
              <ScorePart label={t("scoreSkills")} value={job.breakdown.skills} />
              <ScorePart label={t("scoreInterests")} value={job.breakdown.interests} />
              <ScorePart label={t("scoreLocation")} value={job.breakdown.location} />
              <ScorePart label={t("scorePeriod")} value={job.breakdown.period} />
            </div>
          )}
          {showDetails && Boolean(job.missingSkills?.length) && <p className="missing-skills"><strong>{t("missingSkills")}:</strong> {job.missingSkills?.join(", ")}</p>}
          {showDetails && (
            <div className="job-facts">
              <JobFact label={t("jobRequiredSkills")} value={job.requiredSkills.join(", ")} />
              <JobFact label={t("jobPreferredMajors")} value={job.preferredMajors.join(", ")} />
              <JobFact label={t("jobLocation")} value={job.location} />
              <JobFact label={t("jobWorkingHours")} value={job.workingHours} />
              <JobFact label={t("jobPostingDate")} value={job.postingDate} />
              <JobFact label={t("jobClosingDate")} value={job.closingDate} />
              <JobFact label={t("jobStartDate")} value={job.startDate} />
              <JobFact label={t("jobEndDate")} value={job.endDate} />
              <JobFact label={t("jobEmploymentPeriod")} value={job.internshipPeriod} />
            </div>
          )}
          {showDetails && (
            <div className="meta">
              <span className="chip">{recommendationLabel(job.recommendation, t)}</span>
              {job.location && <span className="chip">{job.location}</span>}
              {job.categories.map((category) => <span className="chip category-chip" key={category}>{jobCategoryLabel(category, t)}</span>)}
              {job.companyReputationScore !== undefined && <span className="chip">{t("reputation", { score: job.companyReputationScore })}</span>}
            </div>
          )}
          <a className="job-link" href={job.url} target="_blank" rel="noreferrer">{t("viewPosting")}</a>
        </article>
      ))}
    </div>
  );
}

function JobFact({ label, value }: { label: string; value?: string }): React.JSX.Element | null {
  if (!value?.trim()) return null;
  return <div className="job-fact"><span>{label}</span><strong>{value}</strong></div>;
}

function ScorePart({ label, value }: { label: string; value: number }): React.JSX.Element {
  return <div className="score-part"><span>{label}</span><span className="score-track"><span style={{ width: `${value}%` }} /></span><strong>{value}</strong></div>;
}
