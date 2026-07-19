import { DEFAULT_PROFILE, type StudentProfile } from "../types";

export type ProfileExtraction = Partial<StudentProfile>;

const SECTION_HEADING = /^(?:profile|summary|objective|education|academic|experience|employment|work experience|projects?|skills?|technical skills|certifications?|awards?|languages?|interests?|个人简介|個人簡介|教育背景|教育經歷|工作经历|工作經歷|项目经历|項目經歷|技能|专业技能|專業技能|证书|證書|语言|語言|兴趣|興趣)\s*[:：]?$/i;

const KNOWN_SKILLS = [
  "Python", "Java", "JavaScript", "TypeScript", "C", "C++", "C#", "Go", "Rust", "Swift", "Kotlin",
  "React", "Vue", "Angular", "Node.js", "SQL", "MongoDB", "PostgreSQL", "MySQL", "Git", "Docker",
  "Kubernetes", "AWS", "Azure", "Google Cloud", "TensorFlow", "PyTorch", "Pandas", "NumPy", "MATLAB",
  "AutoCAD", "SolidWorks", "Power BI", "Tableau", "Excel", "Figma", "Linux", "Machine Learning",
  "Deep Learning", "Data Analysis", "Embedded Systems", "Circuit Design", "PLC", "CAD", "人工智能",
  "机器学习", "機器學習", "数据分析", "數據分析", "嵌入式系统", "嵌入式系統", "电路设计", "電路設計",
];

const clean = (value: string): string => value.replace(/\s+/g, " ").trim();

function unique(values: string[], limit = 24): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  for (const value of values.map(clean)) {
    const key = value.toLocaleLowerCase();
    if (value.length < 2 || value.length > 240 || seen.has(key)) continue;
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
  for (const line of lines.slice(start + 1, start + 18)) {
    if (SECTION_HEADING.test(line)) break;
    if (line) values.push(...line.split(/[•·▪●|;；]/));
  }
  return unique(values);
}

function labelled(text: string, labels: string[]): string {
  const expression = new RegExp(`(?:^|\\n)\\s*(?:${labels.join("|")})\\s*[:：-]\\s*([^\\n]{2,160})`, "im");
  return clean(text.match(expression)?.[1] || "");
}

function firstMatchingLine(lines: string[], expression: RegExp): string {
  return clean(lines.find((line) => expression.test(line)) || "");
}

export function extractProfileLocally(rawText: string): ProfileExtraction {
  const text = rawText.replace(/\r/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  const lines = text.split("\n").map(clean).filter(Boolean);
  if (!text) return {};

  const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] || "";
  const phone = text.match(/(?:\+?\d[\d ()-]{7,}\d)/)?.[0] || "";
  const labelledName = labelled(text, ["name", "full name", "姓名"]);
  const probableName = lines.slice(0, 8).find((line) => (
    line.length >= 2 && line.length <= 60
    && !line.includes("@")
    && !/https?:|linkedin|github|curriculum|resume|résumé|cv\b|电话|電話|地址/i.test(line)
    && !/\d{4,}/.test(line)
  )) || "";
  const major = labelled(text, ["major", "programme", "program", "discipline", "主修", "专业", "專業", "课程", "課程"])
    || clean(text.match(/(?:Bachelor|Master|BEng|BSc|MSc|PhD)[^\n]{0,60}\s(?:in|of)\s+([^\n,;|]{3,100})/i)?.[1] || "");
  const degree = labelled(text, ["degree", "qualification", "学位", "學位"])
    || firstMatchingLine(lines, /\b(?:Bachelor|Master|BEng|BSc|BA|MSc|MA|MBA|PhD|Diploma)\b/i);
  const yearOfStudy = clean(text.match(/\b(?:Year|Y)\s*([1-6])\b/i)?.[0] || labelled(text, ["year of study", "study year", "年级", "年級"]));
  const graduationYear = clean(text.match(/(?:graduat(?:e|ion|ing)[^\d]{0,20}|毕业|畢業)\s*(20\d{2})/i)?.[1] || "");
  const department = labelled(text, ["department", "faculty", "school", "学系", "學系", "学院", "學院"]);

  const skillsFromSection = sectionLines(lines, /^(?:skills?|technical skills|core competencies|技能|专业技能|專業技能)$/i)
    .flatMap((line) => line.split(/[,，/]/));
  const normalizedText = text.toLocaleLowerCase();
  const knownSkills = KNOWN_SKILLS.filter((skill) => normalizedText.includes(skill.toLocaleLowerCase()));
  const summary = sectionLines(lines, /^(?:profile|summary|objective|个人简介|個人簡介)$/i).slice(0, 4).join(" ");

  return {
    fullName: labelledName || probableName,
    email,
    phone: clean(phone),
    degree,
    graduationYear,
    summary,
    major,
    department,
    yearOfStudy,
    skills: unique([...skillsFromSection, ...knownSkills]),
    education: sectionLines(lines, /^(?:education|academic background|education background|教育背景|教育经历|教育經歷)$/i),
    experience: sectionLines(lines, /^(?:experience|employment|work experience|professional experience|工作经历|工作經歷)$/i),
    projects: sectionLines(lines, /^(?:projects?|project experience|项目经历|項目經歷)$/i),
    certifications: sectionLines(lines, /^(?:certifications?|certificates?|awards|证书|證書|奖项|獎項)$/i),
    languages: sectionLines(lines, /^(?:languages?|语言|語言)$/i),
  };
}

const SCALAR_KEYS: Array<keyof Pick<StudentProfile,
  "fullName" | "email" | "phone" | "degree" | "graduationYear" | "summary" | "major" | "department" | "yearOfStudy" | "internshipPeriod"
>> = ["fullName", "email", "phone", "degree", "graduationYear", "summary", "major", "department", "yearOfStudy", "internshipPeriod"];

const LIST_KEYS: Array<keyof Pick<StudentProfile,
  "skills" | "education" | "experience" | "projects" | "certifications" | "languages" | "interestedFields" | "preferredLocations" | "careerInterests"
>> = ["skills", "education", "experience", "projects", "certifications", "languages", "interestedFields", "preferredLocations", "careerInterests"];

export function mergeProfileExtraction(
  base: StudentProfile = DEFAULT_PROFILE,
  extraction: ProfileExtraction,
  overwrite = true,
): StudentProfile {
  const next: StudentProfile = { ...DEFAULT_PROFILE, ...base };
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
