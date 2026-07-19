export type AiProvider = "deepseek" | "openai" | "gemini";
export type Language = "en" | "zh-CN" | "zh-TW";
export type JobCategory = "graduate" | "part-time" | "temporary" | "internship" | "work-on-campus";

export interface StudentProfile {
  fullName: string;
  email: string;
  phone: string;
  degree: string;
  graduationYear: string;
  summary: string;
  major: string;
  department: string;
  yearOfStudy: string;
  skills: string[];
  education: string[];
  experience: string[];
  projects: string[];
  certifications: string[];
  languages: string[];
  interestedFields: string[];
  internshipPeriod: string;
  preferredLocations: string[];
  careerInterests: string[];
  targetJobCategories: JobCategory[];
}

export interface Preferences {
  filteringEnabled: boolean;
  hideThreshold: number;
  showMatchBadges: boolean;
  language: Language;
  collectionLimit: number;
}

export interface WidgetPosition {
  x: number;
  y: number;
}

export interface ProviderConfig {
  apiKey: string;
  model: string;
}

export interface ProviderSettings {
  selected: AiProvider;
  jobDataConsent: boolean;
  jobDataConsentVersion: string;
  deepseek: ProviderConfig;
  openai: ProviderConfig;
  gemini: ProviderConfig;
}

export interface JobPosting {
  id: string;
  title: string;
  company: string;
  description: string;
  requiredSkills: string[];
  preferredMajors: string[];
  location: string;
  internshipPeriod: string;
  postingDate?: string;
  closingDate?: string;
  startDate?: string;
  endDate?: string;
  workingHours?: string;
  detailCrawlStatus?: "verified" | "failed";
  detailCrawlSource?: "rendered-page" | "authenticated-fetch" | "dynamic-frame";
  aiAnalysisComplete?: boolean;
  categories: JobCategory[];
  url: string;
  source: "json-ld" | "semantic-dom";
}

export type RecommendationLevel =
  | "Highly Recommended"
  | "Recommended"
  | "Possible Match"
  | "Low Match";

export interface ScoreBreakdown {
  major: number;
  skills: number;
  interests: number;
  location: number;
  period: number;
}

export interface RankedJob extends JobPosting {
  rank: number;
  matchScore: number;
  technicalMatchScore: number;
  recommendation: RecommendationLevel;
  reasons: string[];
  breakdown: ScoreBreakdown;
  companyReputationScore?: number;
  companyReputationExplanation?: string;
  missingSkills?: string[];
  aiExplanation?: string;
}

export interface StructuredSearchFilters {
  keywords: string[];
  preferredLocations: string[];
  period: string;
  minimumScore: number;
  reputableCompaniesPreferred: boolean;
  jobCategories: JobCategory[];
}

export interface AiJobResult {
  id: string;
  breakdown?: Partial<ScoreBreakdown>;
  extractedJob?: Partial<Pick<JobPosting,
    | "requiredSkills"
    | "preferredMajors"
    | "location"
    | "internshipPeriod"
    | "postingDate"
    | "closingDate"
    | "startDate"
    | "endDate"
    | "workingHours"
    | "categories"
  >>;
  matchingReasons?: string[];
  missingSkills?: string[];
  companyReputationScore?: number;
  companyReputationExplanation?: string;
  explanation: string;
}

export const DEFAULT_PROFILE: StudentProfile = {
  fullName: "",
  email: "",
  phone: "",
  degree: "",
  graduationYear: "",
  summary: "",
  major: "",
  department: "",
  yearOfStudy: "",
  skills: [],
  education: [],
  experience: [],
  projects: [],
  certifications: [],
  languages: [],
  interestedFields: [],
  internshipPeriod: "",
  preferredLocations: [],
  careerInterests: [],
  targetJobCategories: [],
};

export const DEFAULT_PREFERENCES: Preferences = {
  filteringEnabled: true,
  hideThreshold: 40,
  showMatchBadges: true,
  language: "en",
  collectionLimit: 50,
};

export const DEFAULT_PROVIDER_SETTINGS: ProviderSettings = {
  selected: "deepseek",
  jobDataConsent: false,
  jobDataConsentVersion: "",
  deepseek: { apiKey: "", model: "deepseek-chat" },
  openai: { apiKey: "", model: "gpt-4o-mini" },
  gemini: { apiKey: "", model: "gemini-2.0-flash" },
};
