import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { filterJobsForQuery, parseQueryLocally } from "../analysis/search";
import { prefilterJobsByTitle } from "../analysis/titlePrefilter";
import { normalize, rankJobs } from "../analysis/scoring";
import { applyAiJobResults, applyCompanyResearch } from "../analysis/aiJobScoring";
import { createTranslator, jobCategoryLabel, recommendationLabel, type Translate } from "../i18n";
import { polyuApplyByEmailUrl } from "../polyuJobUrls";
import { BrandIcon } from "../components/BrandIcon";
import { createJobWatchTranslator } from "../jobWatch/i18n";
import { POLYU_JOB_LIST_URL, saveJobWatchDraft, syncJobWatchAiScores } from "../jobWatch/storage";
import { JOB_CATEGORY_ORDER } from "../analysis/jobCategories";
import { getWidgetPosition, savePreferences, saveWidgetPosition } from "../storage";
import { crawlJobDetails } from "../extractor/detailCrawler";
import { collectJobsAcrossPages } from "../extractor/pageCollector";
import { normalizeCollectionLimit, normalizeDetailAnalysisLimit } from "../preferences";
import { clampWidgetPosition, passedDragThreshold } from "./widgetPosition";
import { useResolvedAppearance } from "../useResolvedAppearance";
import {
  consumePendingSettingsSection,
  requestSettingsSection,
  type SettingsSection,
} from "./settingsNavigation";
import { shouldApplyBoardFiltering } from "./visibilityPolicy";
import {
  DEFAULT_PREFERENCES,
  DEFAULT_PROFILE,
  type AiJobResult,
  type CompanyCredibilityResearch,
  type CompanyProfileTier,
  type JobCategory,
  type JobPosting,
  type Language,
  type OfficialWebsiteStatus,
  type Preferences,
  type ProgrammeKnowledge,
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
  result?: CompanyCredibilityResearch;
  filters?: StructuredSearchFilters;
  error?: string;
}

interface PublicStateResponse {
  ok: boolean;
  state?: { profile: StudentProfile; preferences: Preferences; programmeKnowledge?: ProgrammeKnowledge };
  preferences?: Preferences;
  code?: "VAULT_LOCKED" | "STATE_ERROR";
}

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
  const [programmeKnowledge, setProgrammeKnowledge] = useState<ProgrammeKnowledge | undefined>();
  const [jobs, setJobs] = useState<RankedJob[]>([]);
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<RankedJob[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: "warning" | "error" | "success"; text: string } | null>(null);
  const [vaultLocked, setVaultLocked] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState("");
  const [categoryFilters, setCategoryFilters] = useState<JobCategory[]>([]);
  const [categoryExcludedIds, setCategoryExcludedIds] = useState<string[]>([]);
  const [collectionStarted, setCollectionStarted] = useState(false);
  const [widgetPosition, setWidgetPosition] = useState<WidgetPosition | null>(null);
  const [renderedWidgetPosition, setRenderedWidgetPosition] = useState<WidgetPosition | null>(null);
  const [viewportRevision, setViewportRevision] = useState(0);
  const storedCategorySignature = useRef<string | null>(null);
  const storedPrefilterProfileSignature = useRef<string | null>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const dragState = useRef<WidgetDragState | null>(null);
  const suppressLauncherClick = useRef(false);
  const collectionInProgress = useRef(false);
  const collectedJobs = useRef<JobPosting[]>([]);
  const currentPageJobs = useRef<JobPosting[]>([]);
  const titleExcludedIds = useRef<Set<string>>(new Set());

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
      setProgrammeKnowledge(undefined);
      setCategoryExcludedIds([]);
      titleExcludedIds.current.clear();
      setJobs(rankJobs(allExtracted, DEFAULT_PROFILE));
      return;
    }
    const targetCategories = response.state.profile.targetJobCategories;
    const nextCategorySignature = [...targetCategories].sort().join("|");
    const nextPrefilterProfileSignature = JSON.stringify({
      major: response.state.profile.major,
      department: response.state.profile.department,
      skills: [...response.state.profile.skills].sort(),
      internshipExperiences: [...response.state.profile.internshipExperiences].sort(),
      interestedFields: [...response.state.profile.interestedFields].sort(),
      careerInterests: [...response.state.profile.careerInterests].sort(),
      targetCategories: [...targetCategories].sort(),
      programmeKnowledge: response.state.programmeKnowledge
        ? [response.state.programmeKnowledge.queryKey, response.state.programmeKnowledge.researchedAt]
        : null,
    });
    const categoriesChanged = storedCategorySignature.current !== nextCategorySignature;
    const prefilterProfileChanged = storedPrefilterProfileSignature.current !== nextPrefilterProfileSignature;
    if (prefilterProfileChanged) titleExcludedIds.current.clear();
    const extracted = allExtracted.filter((job) => matchesTargetCategories(job, targetCategories) && !titleExcludedIds.current.has(job.id));
    const excludedOnPage = pageJobs
      .filter((job) => !matchesTargetCategories(job, targetCategories) || titleExcludedIds.current.has(job.id))
      .map((job) => job.id);
    setVaultLocked(false);
    setProfile(response.state.profile);
    setPreferences(response.state.preferences);
    setProgrammeKnowledge(response.state.programmeKnowledge);
    setJobs(rankJobs(extracted, response.state.profile, response.state.programmeKnowledge));
    if (categoriesChanged) {
      setCategoryFilters(response.state.profile.targetJobCategories);
      setCategoryExcludedIds(excludedOnPage);
      collectedJobs.current = collectedJobs.current.filter((job) => matchesTargetCategories(job, targetCategories));
      storedCategorySignature.current = nextCategorySignature;
    } else if (excludedOnPage.length) {
      setCategoryExcludedIds((current) => [...new Set([...current, ...excludedOnPage])]);
    }
    storedPrefilterProfileSignature.current = nextPrefilterProfileSignature;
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
      const belowScore = Boolean(
        preferences?.filteringEnabled
        && job.aiAnalysisComplete === true
        && job.matchScore < preferences.hideThreshold,
      );
      const outsideCategory = Boolean(categoryFilters.length && !job.categories.some((category) => categoryFilters.includes(category)));
      return belowScore || outsideCategory;
    }).forEach((job) => result.add(job.id));
    return result;
  }, [jobs, preferences, vaultLocked, categoryFilters, categoryExcludedIds]);
  const language = preferences?.language ?? "en";
  const resolvedAppearance = useResolvedAppearance(preferences ?? DEFAULT_PREFERENCES);
  const t = createTranslator(language);
  const watchT = createJobWatchTranslator(language);

  useEffect(() => {
    const pendingSection = consumePendingSettingsSection();
    if (pendingSection) void openSettings(pendingSection);
  }, []);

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
      const result = await requestSettingsSection(section, t("openSettingsFailed"));
      if (result === "recovering") {
        setMessage({ type: "warning", text: t("extensionContextReloading") });
      }
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : t("openSettingsFailed") });
    }
  }

  async function captureCurrentSearch(): Promise<void> {
    try {
      const title = document.title.replace(/\s*[|·-]\s*(?:PolyU|Job Board).*$/i, "").trim();
      await saveJobWatchDraft({
        searchUrl: POLYU_JOB_LIST_URL,
        suggestedName: title && title.length <= 100 ? title : "PolyU job search",
        capturedAt: Date.now(),
      });
      setMessage({ type: "success", text: watchT("captured") });
      await openSettings("advanced");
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
      const detailLimit = normalizeDetailAnalysisLimit(preferences?.detailAnalysisLimit, collection.target);
      const prefilter = prefilterJobsByTitle(collection.jobs, profile, detailLimit, programmeKnowledge);
      titleExcludedIds.current = new Set(prefilter.excluded.map((job) => job.id));
      setCategoryExcludedIds([...new Set([...collection.excludedIds, ...titleExcludedIds.current])]);
      setAnalysisProgress(t("titlePrefilterProgress", {
        selected: prefilter.selected.length,
        total: collection.jobs.length,
        excluded: prefilter.excluded.length,
        saving: prefilter.estimatedReductionPercent,
      }));
      const crawl = await crawlJobDetails(prefilter.selected, (completed, total) => {
        setAnalysisProgress(t("crawlProgress", { completed, total }));
      });
      const crawled = crawl.jobs;
      collectedJobs.current = crawled;
      let ranked = rankJobs(crawled, profile, programmeKnowledge);
      setJobs(ranked);
      setSearchResults(null);
      const verifiedIds = new Set(crawl.verifiedIds);
      const analysisQueue = ranked.filter((job) => verifiedIds.has(job.id));
      if (!analysisQueue.length) throw new Error(t("noVerifiedJobDetails"));
      let aiAnalysisCompleted = 0;
      let aiAnalysisFailed = 0;
      let aiAnalysisSkipped = 0;
      let consecutiveAiFailures = 0;
      let firstAiError = "";
      for (let index = 0; index < analysisQueue.length; index += 1) {
        setAnalysisProgress(t("aiScoreProgress", { completed: index + 1, total: analysisQueue.length }));
        try {
          const response = await chrome.runtime.sendMessage({ type: "AI_ANALYZE_JOBS", jobs: [analysisQueue[index]] }) as AiResponse;
          if (!response.ok || !response.results?.length) throw new Error(response.error || t("aiAnalysisFailed"));
          ranked = applyAiJobResults(ranked, response.results);
          setJobs(ranked);
          aiAnalysisCompleted += 1;
          consecutiveAiFailures = 0;
        } catch (error) {
          aiAnalysisFailed += 1;
          firstAiError ||= error instanceof Error ? error.message : String(error);
          consecutiveAiFailures += 1;
          if (consecutiveAiFailures >= 2) {
            aiAnalysisSkipped = analysisQueue.length - index - 1;
            break;
          }
        }
      }
      await syncJobWatchAiScores(ranked).catch(() => undefined);
      const companies = [...new Map(
        ranked
          .filter((job) => verifiedIds.has(job.id) && normalize(job.company).length >= 2)
          .map((job) => [normalize(job.company), { company: job.company, location: job.location }]),
      ).values()];
      let companyResearchCompleted = 0;
      let companyResearchUnavailable = 0;
      let companyResearchFailed = 0;
      let companyResearchSkipped = 0;
      let firstCompanyError = "";
      for (let index = 0; index < companies.length; index += 1) {
        const company = companies[index];
        setAnalysisProgress(t("companyResearchProgress", { completed: index + 1, total: companies.length, company: company.company }));
        try {
          const response = await chrome.runtime.sendMessage({ type: "AI_RESEARCH_COMPANY", ...company }) as AiResponse;
          if (!response.ok || !response.result) throw new Error(response.error || t("companyResearchFailed"));
          ranked = applyCompanyResearch(ranked, response.result);
          setJobs(ranked);
          if (response.result.status === "unsupported") {
            companyResearchUnavailable += companies.length - index;
            for (const remaining of companies.slice(index + 1)) {
              ranked = applyCompanyResearch(ranked, {
                ...response.result,
                company: remaining.company,
                normalizedCompany: normalize(remaining.company),
              });
            }
            setJobs(ranked);
            break;
          }
          companyResearchCompleted += 1;
        } catch (error) {
          companyResearchFailed += 1;
          companyResearchSkipped = companies.length - index - 1;
          firstCompanyError ||= error instanceof Error ? error.message : String(error);
          break;
        }
      }
      await syncJobWatchAiScores(ranked).catch(() => undefined);
      setAnalysisProgress(t("analysisComplete", {
        screened: collection.jobs.length,
        candidates: prefilter.selected.length,
        count: aiAnalysisCompleted,
        companies: companyResearchCompleted,
        saving: prefilter.estimatedReductionPercent,
      }));
      const warnings: string[] = [];
      if (crawl.failedIds.length) warnings.push(t("crawlIncomplete", { verified: crawl.verifiedIds.length, total: crawled.length, failed: crawl.failedIds.length }));
      if (!collection.reachedTarget) warnings.push(t("collectionStopped", { collected: collection.collected, target: collection.target }));
      if (aiAnalysisFailed || aiAnalysisSkipped) warnings.push(t("aiPartialFailure", {
        completed: aiAnalysisCompleted,
        failed: aiAnalysisFailed,
        skipped: aiAnalysisSkipped,
        error: firstAiError,
      }));
      if (companyResearchUnavailable) warnings.push(t("companyResearchUnavailable", { count: companyResearchUnavailable }));
      if (companyResearchFailed || companyResearchSkipped) warnings.push(t("companyResearchPartialFailure", {
        failed: companyResearchFailed,
        skipped: companyResearchSkipped,
        error: firstCompanyError,
      }));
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

  const visibleJobs = jobs.reduce((count, job) => count + (hiddenIds.has(job.id) ? 0 : 1), 0);
  const bestAiScore = jobs.find((job) => job.aiAnalysisComplete === true)?.rankingScore ?? 0;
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
        data-theme={resolvedAppearance}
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
        <BrandIcon className="launcher-mark" />
        {t("launcher")}
        <span className="launcher-count">{jobs.length}</span>
      </button>
    );
  }

  return (
    <section
      ref={panelRef}
      className={`panel ${renderedWidgetPosition ? "positioned" : ""}`}
      data-theme={resolvedAppearance}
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
          <div className="summary-card"><span className="summary-value">{bestAiScore}%</span><span className="summary-label">{t("bestMatch")}</span></div>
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
              <div className="toolbar-actions">
                <button className="button secondary" type="button" disabled={busy} onClick={() => void captureCurrentSearch()}>
                  {watchT("saveCurrentSearch")}
                </button>
                <button className="button" type="button" disabled={busy || (!jobs.length && !currentPageJobs.current.length)} onClick={() => void runAiAnalysis()}>
                  {busy ? t("analyzing") : t("aiAnalyze", { count: normalizeCollectionLimit(preferences?.collectionLimit) })}
                </button>
              </div>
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
      {jobs.map((job) => {
        const applyByEmailUrl = polyuApplyByEmailUrl(job.url);
        return (
        <article className="job-card" key={job.id}>
          <div className="job-top">
            <span className="rank">{job.aiAnalysisComplete === true ? job.rank : "—"}</span>
            <div>
              <h3 className="job-title">{job.title}</h3>
              <p className="company">{job.company || t("companyUnknown")}</p>
            </div>
            <span className="score">
              <strong>{job.aiAnalysisComplete === true ? `${job.rankingScore}%` : "—"}</strong>
              <small>{job.aiAnalysisComplete === true ? t("rankingScore") : t("aiScorePending")}</small>
            </span>
          </div>
          {showDetails && job.aiAnalysisComplete === true && <p className="reason">{localizedReason(job, profile, t)}</p>}
          {job.detailCrawlStatus === "failed" && <p className="crawl-status failed">{t("jobDetailUnverified")}</p>}
          {job.detailCrawlStatus === "verified" && <p className="crawl-status verified">{job.aiAnalysisComplete ? t("jobDetailAiVerified") : t("jobDetailVerified")}</p>}
          {showDetails && job.aiAnalysisComplete === true && (
            <div className="score-breakdown" aria-label={t("scoreBreakdown")}>
              <ScorePart label={t("scoreMajor")} value={job.breakdown.major} />
              <ScorePart label={t("scoreSkills")} value={job.breakdown.skills} />
              <ScorePart label={t("scoreInterests")} value={job.breakdown.interests} />
              <ScorePart label={t("scoreLocation")} value={job.breakdown.location} />
              <ScorePart label={t("scorePeriod")} value={job.breakdown.period} />
            </div>
          )}
          {showDetails && job.companyResearchStatus && <CompanyCredibility job={job} t={t} />}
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
              {job.aiAnalysisComplete === true && <span className="chip">{recommendationLabel(job.recommendation, t)}</span>}
              {job.location && <span className="chip">{job.location}</span>}
              {job.categories.map((category) => <span className="chip category-chip" key={category}>{jobCategoryLabel(category, t)}</span>)}
              {job.aiAnalysisComplete === true && <span className="chip">{t("profileMatch", { score: job.matchScore })}</span>}
            </div>
          )}
          <div className="job-links">
            <a className="job-link" href={job.url} target="_blank" rel="noreferrer">{t("viewPosting")}</a>
            {applyByEmailUrl && (
              <a className="job-link email-link" href={applyByEmailUrl} target="_blank" rel="noreferrer">
                {t("applyByEmail")}
              </a>
            )}
          </div>
        </article>
        );
      })}
    </div>
  );
}

function companyTierLabel(tier: CompanyProfileTier | undefined, t: Translate): string {
  switch (tier) {
    case "established-enterprise": return t("companyTierEstablishedEnterprise");
    case "established-technology": return t("companyTierEstablishedTechnology");
    case "growth-stage": return t("companyTierGrowthStage");
    case "small-or-local": return t("companyTierSmallLocal");
    case "limited-public-evidence": return t("companyTierLimitedEvidence");
    default: return t("companyTierUnknown");
  }
}

function officialWebsiteStatusLabel(status: OfficialWebsiteStatus | undefined, t: Translate): string {
  switch (status) {
    case "verified": return t("companyOfficialWebsiteStatusVerified");
    case "possible": return t("companyOfficialWebsiteStatusPossible");
    case "not-found": return t("companyOfficialWebsiteStatusNotFound");
    case "ambiguous": return t("companyOfficialWebsiteStatusAmbiguous");
    case "search-failed": return t("companyOfficialWebsiteStatusSearchFailed");
    default: return "";
  }
}

function CompanyCredibility({ job, t }: { job: RankedJob; t: Translate }): React.JSX.Element {
  const sources = job.companyResearchSources || [];
  return (
    <section className={`company-research ${job.companyResearchStatus}`} aria-label={t("companyCredibilityTitle")}>
      <div className="company-research-head">
        <strong>{t("companyCredibilityTitle")}</strong>
        <span>{companyTierLabel(job.companyProfileTier, t)}</span>
        {job.companyReputationScore !== undefined && (
          <b>{t("companyCredibilityScore", { score: job.companyReputationScore, confidence: job.companyCredibilityConfidence || 0 })}</b>
        )}
      </div>
      <p>{job.companyReputationExplanation || t("companyResearchNoSources")}</p>
      {job.companyOfficialWebsiteStatus && (
        <div className={`company-official-website ${job.companyOfficialWebsiteStatus}`}>
          <div>
            <strong>{t("companyOfficialWebsite")}</strong>
            <span>{officialWebsiteStatusLabel(job.companyOfficialWebsiteStatus, t)}</span>
            {job.companyOfficialWebsiteConfidence !== undefined && (
              <small>{t("companyOfficialWebsiteConfidence", { confidence: job.companyOfficialWebsiteConfidence })}</small>
            )}
          </div>
          {job.companyOfficialWebsite && (
            <a href={job.companyOfficialWebsite} target="_blank" rel="noreferrer noopener">{job.companyOfficialWebsite}</a>
          )}
          {job.companyOfficialWebsiteReason && <p>{job.companyOfficialWebsiteReason}</p>}
        </div>
      )}
      {sources.length > 0 && (
        <div className="company-sources">
          <span>{t("companySources")}</span>
          {sources.map((source, index) => (
            <a href={source.url} target="_blank" rel="noreferrer noopener" key={`${source.url}-${index}`}>{index + 1}. {source.title}</a>
          ))}
        </div>
      )}
      <small>{t("companyRankingImpact")}</small>
    </section>
  );
}

function JobFact({ label, value }: { label: string; value?: string }): React.JSX.Element | null {
  if (!value?.trim()) return null;
  return <div className="job-fact"><span>{label}</span><strong>{value}</strong></div>;
}

function ScorePart({ label, value }: { label: string; value: number }): React.JSX.Element {
  return <div className="score-part"><span>{label}</span><span className="score-track"><span style={{ width: `${value}%` }} /></span><strong>{value}</strong></div>;
}
