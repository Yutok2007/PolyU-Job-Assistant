import { createRoot } from "react-dom/client";
import { App } from "./App";
import { boardAccessStatus } from "../boardAccess";
import { extractJobs } from "../extractor";
import { collectJobsAcrossPages } from "../extractor/pageCollector";
import { crawlJobDetails } from "../extractor/detailCrawler";
import { prefilterJobsByTitle } from "../analysis/titlePrefilter";
import { normalize, rankJobs } from "../analysis/scoring";
import { applyAiJobResults, applyCompanyResearch } from "../analysis/aiJobScoring";
import { matchesJobWatchTextFilters, normalizeJobWatchFilters } from "../jobWatch/filters";
import type {
  AiJobResult,
  CompanyCredibilityResearch,
  JobCategory,
  ProgrammeKnowledge,
  RankedJob,
  StudentProfile,
} from "../types";
import styles from "./styles.css?inline";
import { sanitizeProgrammeKnowledge } from "../programmeKnowledge";

const HOST_ID = "polyu-job-intelligence-assistant-root";

declare global {
  interface Window {
    __PJIA_CONTENT_READY__?: boolean;
    __PJIA_CONTENT_ERROR__?: string;
    __PJIA_JOB_WATCH_COLLECTING__?: boolean;
  }
}

function collectionBlocker(): string {
  if (document.querySelector('input[type="password"]')) return "A sign-in form is visible.";
  if (document.querySelector('iframe[src*="captcha" i], [class*="captcha" i], [id*="captcha" i]')) {
    return "A verification challenge is visible.";
  }
  const text = (document.body?.innerText || "").slice(0, 20_000);
  return /verify you are human|security verification|complete the captcha/i.test(text)
    ? "A verification challenge is visible."
    : "";
}

interface AiResponse {
  ok: boolean;
  results?: AiJobResult[];
  result?: CompanyCredibilityResearch;
  error?: string;
}

async function analyzeCollectedJobs(
  jobs: ReturnType<typeof extractJobs>,
  profile: StudentProfile,
  detailLimit: number,
  programmeKnowledge?: ProgrammeKnowledge,
): Promise<{
  jobs: Array<RankedJob & { aiMatchScore?: number }>;
  detailCandidates: number;
  detailVerified: number;
  detailFailed: number;
  aiCompleted: number;
  aiFailed: number;
  aiSkipped: number;
  companyCompleted: number;
  companyUnavailable: number;
  companyFailed: number;
  firstAiError?: string;
  firstCompanyError?: string;
}> {
  const prefilter = prefilterJobsByTitle(jobs, profile, detailLimit, programmeKnowledge);
  const crawl = await crawlJobDetails(prefilter.selected);
  let ranked = rankJobs(crawl.jobs, profile, programmeKnowledge);
  const verifiedIds = new Set(crawl.verifiedIds);
  const analysisQueue = ranked.filter((job) => verifiedIds.has(job.id));
  let aiCompleted = 0;
  let aiFailed = 0;
  let aiSkipped = 0;
  let consecutiveAiFailures = 0;
  let firstAiError: string | undefined;

  for (let index = 0; index < analysisQueue.length; index += 1) {
    try {
      const response = await chrome.runtime.sendMessage({
        type: "AI_ANALYZE_JOBS",
        jobs: [analysisQueue[index]],
      }) as AiResponse;
      if (!response.ok || !response.results?.length) {
        throw new Error(response.error || "AI job analysis returned no score.");
      }
      ranked = applyAiJobResults(ranked, response.results);
      aiCompleted += 1;
      consecutiveAiFailures = 0;
    } catch (error) {
      firstAiError ||= error instanceof Error ? error.message : String(error);
      aiFailed += 1;
      consecutiveAiFailures += 1;
      if (consecutiveAiFailures >= 2) {
        aiSkipped = analysisQueue.length - index - 1;
        break;
      }
    }
  }

  const companies = [...new Map(
    ranked
      .filter((job) => job.aiAnalysisComplete === true && normalize(job.company).length >= 2)
      .map((job) => [normalize(job.company), { company: job.company, location: job.location }]),
  ).values()];
  let companyCompleted = 0;
  let companyUnavailable = 0;
  let companyFailed = 0;
  let firstCompanyError: string | undefined;
  for (let index = 0; index < companies.length; index += 1) {
    const company = companies[index];
    try {
      const response = await chrome.runtime.sendMessage({
        type: "AI_RESEARCH_COMPANY",
        ...company,
      }) as AiResponse;
      if (!response.ok || !response.result) {
        throw new Error(response.error || "Company research returned no result.");
      }
      ranked = applyCompanyResearch(ranked, response.result);
      if (response.result.status === "unsupported") {
        companyUnavailable += companies.length - index;
        for (const remaining of companies.slice(index + 1)) {
          ranked = applyCompanyResearch(ranked, {
            ...response.result,
            company: remaining.company,
            normalizedCompany: normalize(remaining.company),
          });
        }
        break;
      }
      companyCompleted += 1;
    } catch (error) {
      firstCompanyError ||= error instanceof Error ? error.message : String(error);
      companyFailed += companies.length - index;
      break;
    }
  }

  return {
    jobs: ranked.map((job) => ({
      ...job,
      aiMatchScore: job.aiAnalysisComplete === true ? job.matchScore : undefined,
    })),
    detailCandidates: prefilter.selected.length,
    detailVerified: crawl.verifiedIds.length,
    detailFailed: crawl.failedIds.length,
    aiCompleted,
    aiFailed,
    aiSkipped,
    companyCompleted,
    companyUnavailable,
    companyFailed,
    firstAiError,
    firstCompanyError,
  };
}

function registerMessageHandlers(): void {
  chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
    if (typeof message !== "object" || message === null || !("type" in message)) return false;
    if (message.type === "PJIA_HEALTH_CHECK") {
      const status = boardAccessStatus(window.location);
      let detectedJobs = 0;
      let extractionError = "";
      if (status === "connected") {
        try {
          detectedJobs = extractJobs().length;
        } catch (error) {
          extractionError = error instanceof Error ? error.message : "Job extraction failed";
        }
      }
      sendResponse({
        ok: true,
        status,
        url: window.location.href,
        title: document.title,
        detectedJobs,
        extractionError,
      });
      return false;
    }
    if (message.type !== "JOB_WATCH_COLLECT") return false;
    const payload = message as {
      type: string;
      limit?: unknown;
      filters?: {
        allowedCategories?: unknown;
        includeKeywords?: unknown;
        excludeKeywords?: unknown;
        locations?: unknown;
      };
      useAiScoring?: unknown;
      profile?: unknown;
      programmeKnowledge?: unknown;
      detailLimit?: unknown;
    };
    void (async () => {
      if (window.__PJIA_JOB_WATCH_COLLECTING__) {
        sendResponse({ ok: false, code: "COLLECTION_BUSY", error: "Another Job Watch collection is already running." });
        return;
      }
      if (boardAccessStatus(window.location) !== "connected") {
        sendResponse({ ok: false, code: "LOGIN_REQUIRED", error: "The PolyU Job Board session is not connected." });
        return;
      }
      const blocker = collectionBlocker();
      if (blocker) {
        sendResponse({ ok: false, code: "VERIFICATION_REQUIRED", error: blocker });
        return;
      }
      window.__PJIA_JOB_WATCH_COLLECTING__ = true;
      try {
        const limit = typeof payload.limit === "number" ? payload.limit : Number(payload.limit);
        const filters = normalizeJobWatchFilters({
          useProfileCategories: false,
          jobCategories: Array.isArray(payload.filters?.allowedCategories)
            ? payload.filters.allowedCategories as JobCategory[]
            : [],
          includeKeywords: Array.isArray(payload.filters?.includeKeywords)
            ? payload.filters.includeKeywords as string[]
            : [],
          excludeKeywords: Array.isArray(payload.filters?.excludeKeywords)
            ? payload.filters.excludeKeywords as string[]
            : [],
          locations: Array.isArray(payload.filters?.locations)
            ? payload.filters.locations as string[]
            : [],
        });
        const collection = await collectJobsAcrossPages(limit, {
          allowedCategories: filters.jobCategories,
          filterJob: (job) => matchesJobWatchTextFilters(job, filters),
          initialLoadTimeoutMs: 12_000,
        });
        const analysis = payload.useAiScoring === true && payload.profile
          ? await analyzeCollectedJobs(
            collection.jobs,
            payload.profile as StudentProfile,
            Math.min(
              collection.jobs.length || 1,
              Math.max(1, Math.round(Number(payload.detailLimit) || 40)),
            ),
            sanitizeProgrammeKnowledge(payload.programmeKnowledge),
          )
          : null;
        sendResponse({
          ok: true,
          jobs: analysis?.jobs || collection.jobs,
          collected: collection.collected,
          pagesVisited: collection.pagesVisited,
          excluded: collection.excluded,
          detailCandidates: analysis?.detailCandidates,
          detailVerified: analysis?.detailVerified,
          detailFailed: analysis?.detailFailed,
          aiCompleted: analysis?.aiCompleted,
          aiFailed: analysis?.aiFailed,
          aiSkipped: analysis?.aiSkipped,
          companyCompleted: analysis?.companyCompleted,
          companyUnavailable: analysis?.companyUnavailable,
          companyFailed: analysis?.companyFailed,
          firstAiError: analysis?.firstAiError,
          firstCompanyError: analysis?.firstCompanyError,
          complete: collection.complete,
          stopReason: collection.stopReason,
          error: collection.complete ? undefined : `Collection stopped: ${collection.stopReason}.`,
        });
      } catch (error) {
        sendResponse({
          ok: false,
          code: "COLLECTION_FAILED",
          error: error instanceof Error ? error.message : "Job Watch collection failed.",
        });
      } finally {
        window.__PJIA_JOB_WATCH_COLLECTING__ = false;
      }
    })();
    return true;
  });
}

function mountAssistant(): boolean {
  if (boardAccessStatus(window.location) !== "connected" || document.getElementById(HOST_ID)) return false;
  const host = document.createElement("div");
  host.id = HOST_ID;
  document.documentElement.appendChild(host);
  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = styles;
  const root = document.createElement("div");
  shadow.append(style, root);
  createRoot(root).render(<App />);
  return true;
}

function initializeContentScript(): void {
  registerMessageHandlers();
  if (!mountAssistant()) {
    const accessObserver = new MutationObserver(() => {
      if (mountAssistant()) accessObserver.disconnect();
    });
    accessObserver.observe(document.documentElement, { childList: true, subtree: true });
    window.addEventListener("pageshow", () => mountAssistant(), { once: true });
    window.addEventListener("popstate", () => mountAssistant());
  }
}

if (window.top === window && !window.__PJIA_CONTENT_READY__) {
  try {
    initializeContentScript();
    window.__PJIA_CONTENT_READY__ = true;
    delete window.__PJIA_CONTENT_ERROR__;
  } catch (error) {
    window.__PJIA_CONTENT_READY__ = false;
    window.__PJIA_CONTENT_ERROR__ = error instanceof Error ? error.message : String(error);
    throw error;
  }
}
