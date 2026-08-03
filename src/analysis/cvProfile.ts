import { sanitizeCvTextForMatching, sanitizeStudentProfile } from "../profilePrivacy";
import { DEFAULT_PROFILE, type Language, type StudentProfile } from "../types";
import {
  canonicalizePolyuDegree,
  canonicalizePolyuDepartment,
  canonicalizePolyuFaculty,
  canonicalizePolyuMajor,
  detectAcademicLanguage,
  polyuDepartmentBelongsToFaculty,
  polyuDepartmentForMajor,
  polyuFacultyForDepartment,
  polyuMajorBelongsToDepartment,
} from "../academicOptions";
import { conceptTextContainsTerm } from "./concepts";

export type ProfileExtraction = Partial<StudentProfile>;

const SECTION_HEADING = /^(?:education|academic(?:\s+background)?|experience|employment|work\s+experience|professional\s+experience|internships?|internship\s+experience|projects?|project\s+experience|skills?|technical\s+skills|core\s+competencies|certifications?|certificates?|awards?|languages?|interests?|教育(?:背景|经历)?|教育(?:背景|經歷)?|學歷|学历|工作(?:经历|經歷)|實習(?:经历|經歷)|实习经历|項目(?:经历|經歷)?|项目经历|技能|專業技能|专业技能|證書|证书|獎項|奖项|語言|语言|興趣|兴趣)\s*[:：]?$/i;

const KNOWN_SKILLS = [
  "Python", "Java", "JavaScript", "TypeScript", "C", "C++", "C#", "Go", "Rust", "Swift", "Kotlin",
  "React", "Vue", "Angular", "Node.js", "SQL", "MongoDB", "PostgreSQL", "MySQL", "Git", "Docker",
  "Kubernetes", "AWS", "Azure", "Google Cloud", "TensorFlow", "PyTorch", "Pandas", "NumPy", "MATLAB",
  "AutoCAD", "SolidWorks", "Power BI", "Tableau", "Excel", "Figma", "Linux", "Machine Learning",
  "Deep Learning", "Data Analysis", "Embedded Systems", "Circuit Design", "PLC", "CAD",
  "人工智能", "機器學習", "机器学习", "數據分析", "数据分析", "嵌入式系統", "嵌入式系统", "電路設計", "电路设计",
];

const clean = (value: string): string => value.replace(/\s+/g, " ").trim();

function unique(values: string[], limit = 40): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  for (const value of values.map(clean)) {
    const key = value.toLocaleLowerCase();
    if (value.length < 2 || value.length > 500 || seen.has(key)) continue;
    seen.add(key);
    result.push(value);
    if (result.length >= limit) break;
  }
  return result;
}

function sectionLines(lines: string[], headings: RegExp): string[] {
  const start = lines.findIndex((line) => headings.test(line.replace(/[:：]\s*$/, "")));
  if (start < 0) return [];
  const values: string[] = [];
  for (const line of lines.slice(start + 1, start + 24)) {
    if (SECTION_HEADING.test(line)) break;
    if (line) values.push(...line.split(/[•·▪●;；]/));
  }
  return unique(values);
}

const INLINE_FIELD_LABELS = [
  "degree", "qualification", "major", "programme", "program", "discipline",
  "programme code", "program code", "programme no", "program no", "academic year",
  "programme year", "program year", "academic department", "academic unit", "department",
  "faculty", "school", "division", "year of study", "study year",
  "學位", "学位", "主修", "专业", "專業", "課程", "课程", "課程編號", "课程编号",
  "課程代碼", "课程代码", "學年", "学年", "所属学系", "所屬學系", "院系", "学系",
  "學系", "学院", "學院", "学部", "學部", "年级", "年級",
];

const INLINE_SECTION_HEADINGS = [
  "profile", "personal profile", "summary", "professional summary", "education", "academic background",
  "experience", "employment", "work experience", "professional experience", "internship", "internships",
  "internship experience", "projects", "project experience", "skills", "technical skills", "core competencies",
  "certifications", "certificates", "awards", "languages", "interests", "教育", "學歷", "学历", "工作經歷",
  "工作经历", "實習經歷", "实习经历", "項目", "项目", "技能", "證書", "证书", "語言", "语言", "興趣", "兴趣",
];

function regexAlternatives(values: string[]): string {
  return [...values]
    .sort((left, right) => right.length - left.length)
    .map((value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|");
}

const INLINE_FIELD_PATTERN = regexAlternatives(INLINE_FIELD_LABELS);
const INLINE_SECTION_PATTERN = regexAlternatives(INLINE_SECTION_HEADINGS);

function labelled(text: string, labels: string[]): string {
  const expression = new RegExp(
    `(?:^|\\n|\\s)(?:${regexAlternatives(labels)})\\s*[:：\\-–—]\\s*([\\s\\S]{2,300}?)(?=\\n|\\s+(?:(?:${INLINE_FIELD_PATTERN})\\s*[:：\\-–—]|(?:${INLINE_SECTION_PATTERN})(?:\\s|$))|$)`,
    "im",
  );
  return clean(text.match(expression)?.[1] || "");
}

function firstMatchingLine(lines: string[], expression: RegExp): string {
  return clean(lines.find((line) => line.length <= 240 && expression.test(line)) || "");
}

function academicUnitFromLines(lines: string[]): string {
  for (const line of lines) {
    const englishUnit = line.match(/\b(?:department|school|division)\s+of\s+[^|,;，；]{2,160}/i)?.[0];
    if (englishUnit) return clean(englishUnit);

    const withoutInstitution = line
      .replace(/^(?:the\s+hong\s+kong\s+polytechnic\s+university|香港理工大学|香港理工大學)\s*(?:[-–—,，|]\s*)?/i, "")
      .trim();
    if (
      withoutInstitution.length <= 160
      && /(?:学系|學系|学院|學院|学部|學部)$/u.test(withoutInstitution)
    ) return clean(withoutInstitution);
  }
  return "";
}

function facultyFromLines(lines: string[]): string {
  for (const line of lines) {
    const englishFaculty = line.match(/\bfaculty\s+of\s+[^|,;，；]{2,160}/i)?.[0];
    if (englishFaculty) return clean(englishFaculty);
    const withoutInstitution = line
      .replace(/^(?:the\s+hong\s+kong\s+polytechnic\s+university|香港理工大学|香港理工大學)\s*(?:[-–—,，|]\s*)?/i, "")
      .trim();
    if (withoutInstitution.length <= 160 && /(?:学院|學院)$/u.test(withoutInstitution)) {
      return clean(withoutInstitution);
    }
  }
  return "";
}

export function extractProfileLocally(rawText: string, outputLanguage?: Language): ProfileExtraction {
  const text = sanitizeCvTextForMatching(rawText).replace(/\n{3,}/g, "\n\n").trim();
  const lines = text.split("\n").map(clean).filter(Boolean);
  if (!text) return {};

  const sourceLanguage = detectAcademicLanguage(text);
  const academicLanguage = outputLanguage || sourceLanguage;
  const extractedMajor = labelled(text, ["major", "programme", "program", "discipline", "主修", "专业", "專業", "課程", "课程"])
    || clean(text.match(/(?:Bachelor|Master|BEng|BSc|MSc|PhD)[^\n]{0,60}\s(?:in|of)\s+(.{3,100}?)(?=\n|\s+(?:programme code|program code|academic year|department|year of study|skills?|education)\b|$)/i)?.[1] || "");
  const major = canonicalizePolyuMajor(extractedMajor, academicLanguage);
  const extractedDegree = labelled(text, ["degree", "qualification", "學位", "学位"])
    || firstMatchingLine(lines, /\b(?:Bachelor|Master|BEng|BSc|BA|MSc|MA|MBA|PhD|Diploma)\b/i);
  const degree = canonicalizePolyuDegree(extractedDegree, academicLanguage);
  const yearOfStudy = clean(
    text.match(/\b(?:Year|Y)\s*([1-6])\b/i)?.[0]
    || labelled(text, ["year of study", "study year", "年级", "年級"]),
  );
  const extractedFaculty = labelled(text, [
    "faculty", "college", "所属学院", "所屬學院", "学院", "學院",
  ]) || facultyFromLines(lines);
  let faculty = canonicalizePolyuFaculty(extractedFaculty, academicLanguage);
  const extractedDepartment = labelled(text, [
    "academic department", "academic unit", "department", "school", "division",
    "所属学系", "所屬學系", "院系", "学系", "學系", "学部", "學部",
  ]) || academicUnitFromLines(lines);
  let department = canonicalizePolyuDepartment(extractedDepartment, academicLanguage);
  const inferredDepartment = polyuDepartmentForMajor(major, academicLanguage);
  if (inferredDepartment && (!department || !polyuMajorBelongsToDepartment(major, department))) {
    department = inferredDepartment;
  }
  const inferredFaculty = polyuFacultyForDepartment(department, academicLanguage);
  if (inferredFaculty && (!faculty || !polyuDepartmentBelongsToFaculty(department, faculty))) {
    faculty = inferredFaculty;
  }
  const programmeCode = labelled(text, ["programme code", "program code", "programme no", "program no", "課程編號", "课程编号", "課程代碼", "课程代码"]);
  const programmeAcademicYear = labelled(text, ["academic year", "programme year", "program year", "學年", "学年"]);
  const skillsFromSection = sectionLines(
    lines,
    /^(?:skills?|technical skills|core competencies|技能|专业技能|專業技能)$/i,
  ).flatMap((line) => line.split(/[,，]/));
  const knownSkills = KNOWN_SKILLS.filter((skill) => conceptTextContainsTerm(text, skill));

  return {
    degree,
    faculty,
    major,
    programmeCode,
    programmeAcademicYear,
    department,
    yearOfStudy,
    skills: unique([...skillsFromSection, ...knownSkills]),
    education: sectionLines(lines, /^(?:education|academic background|education background|教育背景|教育经历|教育經歷|學歷|学历)$/i),
    internshipExperiences: sectionLines(
      lines,
      /^(?:internships?|internship experience|experience|employment|work experience|professional experience|實習經歷|实习经历|工作經歷|工作经历)$/i,
    ),
    projects: sectionLines(lines, /^(?:projects?|project experience|项目经历|項目經歷)$/i),
    certifications: sectionLines(lines, /^(?:certifications?|certificates?|awards|证书|證書|奖项|獎項)$/i),
    languages: sectionLines(lines, /^(?:languages?|语言|語言)$/i),
  };
}

const SCALAR_KEYS: Array<keyof Pick<StudentProfile,
  "degree" | "faculty" | "major" | "programmeCode" | "programmeAcademicYear" | "department" | "yearOfStudy" | "internshipPeriod"
>> = ["degree", "faculty", "major", "programmeCode", "programmeAcademicYear", "department", "yearOfStudy", "internshipPeriod"];

const LIST_KEYS: Array<keyof Pick<StudentProfile,
  "skills" | "education" | "internshipExperiences" | "projects" | "certifications" | "languages" | "interestedFields" | "preferredLocations" | "careerInterests"
>> = ["skills", "education", "internshipExperiences", "projects", "certifications", "languages", "interestedFields", "preferredLocations", "careerInterests"];

export function mergeProfileExtraction(
  base: StudentProfile = DEFAULT_PROFILE,
  extraction: ProfileExtraction,
  overwrite = true,
): StudentProfile {
  const next = sanitizeStudentProfile(base);
  for (const key of SCALAR_KEYS) {
    const value = extraction[key];
    if (typeof value === "string" && value.trim() && (overwrite || !next[key].trim())) next[key] = value.trim();
  }
  for (const key of LIST_KEYS) {
    const value = extraction[key];
    if (Array.isArray(value) && value.length && (overwrite || !next[key].length)) next[key] = unique(value);
  }
  return next;
}
