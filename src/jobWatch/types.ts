import type { JobCategory, JobPosting } from "../types";

export type JobWatchFrequency = "daily" | "weekly";
export type JobWatchRunState = "idle" | "running" | "success" | "attention";
export type JobWatchResultStatus = "new" | "seen" | "saved" | "applied" | "ignored";
export type JobWatchRunReason = "scheduled" | "catch-up" | "manual";
export type JobWatchEmailState = "idle" | "sent" | "skipped" | "attention";

export interface JobWatchFilters {
  useProfileCategories: boolean;
  jobCategories: JobCategory[];
  includeKeywords: string[];
  excludeKeywords: string[];
  locations: string[];
}

export interface JobWatchTask {
  id: string;
  name: string;
  source: "polyu";
  searchUrl: string;
  accountAlias: string;
  frequency: JobWatchFrequency;
  time: string;
  weekday: number;
  limit: number;
  catchUpOnStartup: boolean;
  filters: JobWatchFilters;
  paused: boolean;
  createdAt: number;
  updatedAt: number;
  lastRunAt?: number;
  nextRunAt?: number;
  lastState: JobWatchRunState;
  lastError?: string;
  lastResultCount?: number;
  lastNewCount?: number;
  lastEmailState?: JobWatchEmailState;
  lastEmailSentAt?: number;
  lastEmailCount?: number;
  lastEmailError?: string;
}

export interface JobWatchEmailSettings {
  enabled: boolean;
  consentAccepted: boolean;
  recipient: string;
  minimumScore: number;
  maximumJobs: number;
  connectedAt?: number;
  lastTestSentAt?: number;
}

export interface JobWatchEmailReceipt {
  id: string;
  taskId: string;
  resultIds: string[];
  messageId: string;
  sentAt: number;
}

export interface JobWatchEmailConnection {
  configured: boolean;
  connected: boolean;
}

export interface JobWatchResult {
  id: string;
  watchIds: string[];
  source: "polyu";
  sourceJobId: string;
  title: string;
  company?: string;
  location?: string;
  salary?: string;
  workMode?: string;
  employmentType?: string;
  postedAt?: string;
  closingAt?: string;
  descriptionSnippet?: string;
  url: string;
  /** AI profile-match score before the optional company-credibility adjustment. */
  matchScore?: number;
  /** Final AI ranking score, including the optional company-credibility adjustment. */
  rankingScore?: number;
  scoreSource?: "ai";
  aiAnalyzedAt?: number;
  firstSeenAt: number;
  lastSeenAt: number;
  status: JobWatchResultStatus;
  note: string;
}

export interface JobWatchDraft {
  searchUrl: string;
  suggestedName: string;
  capturedAt: number;
}

export interface JobWatchCollectionResponse {
  ok: boolean;
  jobs?: Array<JobPosting & {
    aiMatchScore?: number;
    rankingScore?: number;
    aiAnalysisComplete?: boolean;
  }>;
  collected?: number;
  pagesVisited?: number;
  excluded?: number;
  detailCandidates?: number;
  detailVerified?: number;
  detailFailed?: number;
  aiCompleted?: number;
  aiFailed?: number;
  aiSkipped?: number;
  companyCompleted?: number;
  companyUnavailable?: number;
  companyFailed?: number;
  firstAiError?: string;
  firstCompanyError?: string;
  complete?: boolean;
  stopReason?: string;
  error?: string;
  code?: string;
}

export interface JobWatchRunResponse {
  ok: boolean;
  task?: JobWatchTask;
  error?: string;
}

export const JOB_WATCH_RESULT_LIMIT = 2_000;
export const JOB_WATCH_EMAIL_RECEIPT_LIMIT = 500;
export const JOB_WATCH_ALARM_PREFIX = "pjia-job-watch:";
