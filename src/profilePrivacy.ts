import { DEFAULT_PROFILE, type StudentProfile } from "./types";

type UnknownProfile = Partial<StudentProfile> & Record<string, unknown>;

const LEGACY_PROFILE_KEYS = ["fullName", "email", "phone", "summary", "experience", "graduationYear"] as const;

function stringValue(value: unknown, limit = 1_000): string {
  return typeof value === "string" ? value.normalize("NFKC").trim().slice(0, limit) : "";
}

function stringList(value: unknown, limit = 40): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.normalize("NFKC").replace(/\s+/g, " ").trim().slice(0, 500))
    .filter(Boolean))]
    .slice(0, limit);
}

export function sanitizeStudentProfile(value: unknown): StudentProfile {
  const source = value && typeof value === "object" ? value as UnknownProfile : {};
  const currentInternships = stringList(source.internshipExperiences);
  return {
    ...DEFAULT_PROFILE,
    degree: stringValue(source.degree, 200),
    major: stringValue(source.major, 200),
    department: stringValue(source.department, 200),
    yearOfStudy: stringValue(source.yearOfStudy, 100),
    skills: stringList(source.skills),
    education: stringList(source.education),
    internshipExperiences: currentInternships.length ? currentInternships : stringList(source.experience),
    projects: stringList(source.projects),
    certifications: stringList(source.certifications),
    languages: stringList(source.languages),
    interestedFields: stringList(source.interestedFields),
    internshipPeriod: stringValue(source.internshipPeriod, 300),
    preferredLocations: stringList(source.preferredLocations),
    careerInterests: stringList(source.careerInterests),
    targetJobCategories: Array.isArray(source.targetJobCategories)
      ? source.targetJobCategories.filter((category): category is StudentProfile["targetJobCategories"][number] => (
        category === "graduate"
        || category === "part-time"
        || category === "temporary"
        || category === "internship"
        || category === "work-on-campus"
      ))
      : [],
  };
}

export function profileNeedsPrivacyMigration(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const source = value as Record<string, unknown>;
  return LEGACY_PROFILE_KEYS.some((key) => Object.prototype.hasOwnProperty.call(source, key));
}

const CONTACT_EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const CONTACT_PHONE = /(?:\+?\d[\d ()-]{7,}\d)/g;
const PERSONAL_LABEL = /^\s*(?:full\s*name|name|email|e-mail|phone|mobile|telephone|姓名|電郵|电子邮箱|電子郵件|電話|电话号码)\s*[:：]/i;
const PERSONAL_SECTION = /^\s*(?:profile|personal\s+profile|summary|personal\s+summary|professional\s+summary|objective|personal\s+statement|個人簡介|个人简介|自我介紹|自我介绍)\s*[:：]?\s*$/i;
const SECTION_HEADING = /^\s*(?:education|academic|experience|employment|work\s+experience|internship(?:s|\s+experience)?|projects?|skills?|technical\s+skills|certifications?|awards?|languages?|interests?|教育|學歷|学历|工作經歷|工作经历|實習經歷|实习经历|項目|项目|技能|證書|证书|語言|语言|興趣|兴趣)\s*[:：]?\s*$/i;

function isProbableHeaderName(line: string): boolean {
  const cleaned = line.trim();
  if (!cleaned || cleaned.length > 60 || /\d|@|https?:|linkedin|github/i.test(cleaned)) return false;
  if (SECTION_HEADING.test(cleaned) || PERSONAL_SECTION.test(cleaned)) return false;
  if (/\b(?:bachelor|master|university|college|engineer|student|curriculum|resume|cv)\b/i.test(cleaned)) return false;
  const tokens = cleaned.split(/\s+/);
  return tokens.length >= 1 && tokens.length <= 5;
}

export function sanitizeCvTextForMatching(rawText: string): string {
  const originalLines = rawText.replace(/\r\n?/g, "\n").split("\n");
  const emailValues = rawText.match(CONTACT_EMAIL) || [];
  const phoneValues = rawText.match(CONTACT_PHONE) || [];
  const firstContentIndex = originalLines.findIndex((line) => line.trim());
  let skippingPersonalSection = false;

  const retained = originalLines.flatMap((line, index) => {
    if (PERSONAL_SECTION.test(line)) {
      skippingPersonalSection = true;
      return [];
    }
    if (skippingPersonalSection) {
      if (
        !SECTION_HEADING.test(line)
        && !/\b(?:Bachelor|Master|BEng|BSc|BA|MSc|MA|MBA|PhD|Diploma|Graduat(?:e|ion|ing))\b|毕业|畢業/i.test(line)
      ) return [];
      skippingPersonalSection = false;
    }
    if (PERSONAL_LABEL.test(line)) return [];
    if (index === firstContentIndex && isProbableHeaderName(line)) return [];
    let sanitized = line;
    for (const value of [...emailValues, ...phoneValues]) sanitized = sanitized.replaceAll(value, "");
    sanitized = sanitized.replace(CONTACT_EMAIL, "").replace(CONTACT_PHONE, "");
    return sanitized.trim() ? [sanitized] : [];
  });

  return retained.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
