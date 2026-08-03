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
    faculty: stringValue(source.faculty, 200),
    major: stringValue(source.major, 200),
    programmeCode: stringValue(source.programmeCode, 100),
    programmeAcademicYear: stringValue(source.programmeAcademicYear, 80),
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

function restoreFlattenedCvStructure(rawText: string): string {
  const normalized = rawText.replace(/\r\n?/g, "\n").trim();
  const contentLines = normalized.split("\n").filter((line) => line.trim());
  const hasInlineCvMarkers = /(?:^|\s)(?:name|full\s*name|姓名|profile|education|degree|major|學位|学位|专业|專業)\s*[:：]?\s+.+\s+(?:education|degree|major|skills?|學位|学位|专业|專業|技能)\s*[:：]?/i.test(normalized);
  if (contentLines.length > 2 || (!hasInlineCvMarkers && normalized.length < 240)) return normalized;

  let value = normalized
    .replace(/(?:^|\s)(?:full\s*name|name|姓名)\s*[:：]\s*[\s\S]*?(?=\s+(?:email|e-mail|phone|mobile|telephone|profile|personal\s+profile|summary|education|academic\s+background)\s*[:：]?)/gi, " ")
    .replace(/(?:^|\s)(?:email|e-mail|電郵|电子邮箱|電子郵件)\s*[:：]\s*[\s\S]*?(?=\s+(?:phone|mobile|telephone|profile|personal\s+profile|summary|education|academic\s+background)\s*[:：]?)/gi, " ")
    .replace(/(?:^|\s)(?:phone|mobile|telephone|電話|电话号码)\s*[:：]\s*[\s\S]*?(?=\s+(?:profile|personal\s+profile|summary|education|academic\s+background)\s*[:：]?)/gi, " ")
    .replace(/(?:^|\s)(?:profile|personal\s+profile|summary|personal\s+summary|professional\s+summary|objective|personal\s+statement|個人簡介|个人简介)\s*[:：]?\s*[\s\S]*?(?=\s+(?:education|academic\s+background|學歷|学历|教育)\s*[:：]?)/gi, " ");

  const englishSectionMarker = /\s+(?=(?:EDUCATION|ACADEMIC BACKGROUND|SKILLS?|TECHNICAL SKILLS|INTERNSHIP EXPERIENCE|PROJECTS?|LANGUAGES?|INTERESTS?)\b)/g;
  const englishSectionContentBreak = /\b(EDUCATION|ACADEMIC BACKGROUND|SKILLS?|TECHNICAL SKILLS|INTERNSHIP EXPERIENCE|PROJECTS?|LANGUAGES?|INTERESTS?)\s+(?=\S)/g;
  const labelledMarker = /\s+(?=(?:degree|qualification|major|programme\s+code|program\s+code|academic\s+year|department|faculty|school|year\s+of\s+study|學位|学位|主修|专业|專業|課程代碼|课程代码|學年|学年|学系|學系)\s*[:：])/gi;
  const chineseSectionMarker = /\s+(?=(?:教育|技能|實習經歷|实习经历|項目|项目|語言|语言|興趣|兴趣)(?:\s|$))/g;
  value = value
    .replace(englishSectionMarker, "\n")
    .replace(englishSectionContentBreak, "$1\n")
    .replace(labelledMarker, "\n")
    .replace(chineseSectionMarker, "\n");
  return value.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}

function isProbableHeaderName(line: string): boolean {
  const cleaned = line.trim();
  if (!cleaned || cleaned.length > 60 || /\d|@|https?:|linkedin|github/i.test(cleaned)) return false;
  if (SECTION_HEADING.test(cleaned) || PERSONAL_SECTION.test(cleaned)) return false;
  if (/\b(?:bachelor|master|university|college|department|faculty|school|division|programme|program|major|engineer|engineering|student|curriculum|resume|cv)\b/i.test(cleaned)) return false;
  if (/(?:学系|學系|学院|學院|学部|學部)\s*$/u.test(cleaned)) return false;
  const tokens = cleaned.split(/\s+/);
  return tokens.length >= 1 && tokens.length <= 5;
}

export function sanitizeCvTextForMatching(rawText: string): string {
  const structuredText = restoreFlattenedCvStructure(rawText);
  const originalLines = structuredText.split("\n");
  const emailValues = structuredText.match(CONTACT_EMAIL) || [];
  const phoneValues = structuredText.match(CONTACT_PHONE) || [];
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
