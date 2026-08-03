export type AiProvider = "deepseek" | "openai" | "gemini";
export type Language = "en" | "zh-CN" | "zh-TW";
export type Appearance = "light" | "dark" | "system" | "solar";
export type JobCategory = "graduate" | "part-time" | "temporary" | "internship" | "work-on-campus";
export type CompanyProfileTier =
  | "established-enterprise"
  | "established-technology"
  | "growth-stage"
  | "small-or-local"
  | "limited-public-evidence"
  | "unknown";
export type CompanyResearchStatus = "researched" | "limited" | "unsupported" | "failed";
export type OfficialWebsiteStatus = "verified" | "possible" | "not-found" | "ambiguous" | "search-failed";
export type ProgrammeIdentityStatus = "exact" | "ambiguous" | "not-found";
export type ProgrammeResearchStatus = "researched" | "limited";

export interface StudentProfile {
  degree: string;
  faculty: string;
  major: string;
  programmeCode: string;
  programmeAcademicYear: string;
  department: string;
  yearOfStudy: string;
  skills: string[];
  education: string[];
  internshipExperiences: string[];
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
  appearance: Appearance;
  solarLatitude: string;
  solarLongitude: string;
  collectionLimit: number;
  detailAnalysisLimit: number;
}

export interface WidgetPosition {
  x: number;
  y: number;
}

export interface ProviderConfig {
  apiKey: string;
  model: string;
  webSearchModel: string;
}

export interface ProviderSettings {
  selected: AiProvider;
  jobDataConsent: boolean;
  jobDataConsentVersion: string;
  companyResearchEnabled: boolean;
  deepseek: ProviderConfig;
  openai: ProviderConfig;
  gemini: ProviderConfig;
}

export interface ProgrammeResearchSource {
  title: string;
  url: string;
}

export interface ProgrammeKnowledge {
  queryKey: string;
  programmeName: string;
  programmeCode: string;
  degreeLevel: string;
  department: string;
  academicYear: string;
  coreDomains: string[];
  coreSubjects: string[];
  curriculumExposure: string[];
  careerAreas: string[];
  summary: string;
  confidence: number;
  identityStatus: ProgrammeIdentityStatus;
  status: ProgrammeResearchStatus;
  sources: ProgrammeResearchSource[];
  provider: AiProvider;
  language: Language;
  researchedAt: string;
  cached?: boolean;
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
  rankingScore: number;
  technicalMatchScore: number;
  recommendation: RecommendationLevel;
  reasons: string[];
  breakdown: ScoreBreakdown;
  companyReputationScore?: number;
  companyReputationExplanation?: string;
  companyCredibilityConfidence?: number;
  companyProfileTier?: CompanyProfileTier;
  companyResearchSources?: CompanyResearchSource[];
  companyResearchStatus?: CompanyResearchStatus;
  companyResearchProvider?: AiProvider;
  companyResearchAt?: string;
  companyOfficialWebsite?: string;
  companyOfficialWebsiteConfidence?: number;
  companyOfficialWebsiteReason?: string;
  companyOfficialWebsiteStatus?: OfficialWebsiteStatus;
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
  explanation: string;
}

export interface CompanyResearchSource {
  title: string;
  url: string;
}

export interface OfficialWebsiteDiscovery {
  company: string;
  normalizedCompany: string;
  location: string;
  officialWebsite?: string;
  confidence: number;
  status: OfficialWebsiteStatus;
  reason: string;
  verificationSignals: string[];
  sources: CompanyResearchSource[];
  provider: AiProvider;
  discoveredAt: string;
  cached?: boolean;
}

export interface CompanyCredibilityResearch {
  company: string;
  normalizedCompany: string;
  location?: string;
  credibilityScore?: number;
  confidence: number;
  tier: CompanyProfileTier;
  summary: string;
  sources: CompanyResearchSource[];
  status: CompanyResearchStatus;
  provider: AiProvider;
  researchedAt: string;
  officialWebsite?: string;
  officialWebsiteConfidence?: number;
  officialWebsiteReason?: string;
  officialWebsiteStatus?: OfficialWebsiteStatus;
  cached?: boolean;
}

export const DEFAULT_PROFILE: StudentProfile = {
  degree: "",
  faculty: "",
  major: "",
  programmeCode: "",
  programmeAcademicYear: "",
  department: "",
  yearOfStudy: "",
  skills: [],
  education: [],
  internshipExperiences: [],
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
  appearance: "light",
  solarLatitude: "",
  solarLongitude: "",
  collectionLimit: 100,
  detailAnalysisLimit: 40,
};

export const DEFAULT_PROVIDER_SETTINGS: ProviderSettings = {
  selected: "deepseek",
  jobDataConsent: false,
  jobDataConsentVersion: "",
  companyResearchEnabled: true,
  deepseek: { apiKey: "", model: "deepseek-chat", webSearchModel: "" },
  openai: { apiKey: "", model: "gpt-4o-mini", webSearchModel: "gpt-4.1-mini" },
  gemini: { apiKey: "", model: "gemini-2.0-flash", webSearchModel: "gemini-2.0-flash" },
};
