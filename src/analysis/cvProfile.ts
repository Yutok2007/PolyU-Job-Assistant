import { sanitizeCvTextForMatching, sanitizeStudentProfile } from "../profilePrivacy";
import { DEFAULT_PROFILE, type StudentProfile } from "../types";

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

function labelled(text: string, labels: string[]): string {
  const expression = new RegExp(`(?:^|\\n)\\s*(?:${labels.join("|")})\\s*[:：]\\s*([^\\n]{2,200})`, "im");
  return clean(text.match(expression)?.[1] || "");
}

function firstMatchingLine(lines: string[], expression: RegExp): string {
  return clean(lines.find((line) => expression.test(line)) || "");
}

export function extractProfileLocally(rawText: string): ProfileExtraction {
  const text = sanitizeCvTextForMatching(rawText).replace(/\n{3,}/g, "\n\n").trim();
  const lines = text.split("\n").map(clean).filter(Boolean);
  if (!text) return {};

  const major = labelled(text, ["major", "programme", "program", "discipline", "主修", "专业", "專業", "課程", "课程"])
    || clean(text.match(/(?:Bachelor|Master|BEng|BSc|MSc|PhD)[^\n]{0,60}\s(?:in|of)\s+([^\n,;|]{3,100})/i)?.[1] || "");
  const degree = labelled(text, ["degree", "qualification", "學位", "学位"])
    || firstMatchingLine(lines, /\b(?:Bachelor|Master|BEng|BSc|BA|MSc|MA|MBA|PhD|Diploma)\b/i);
  const yearOfStudy = clean(
    text.match(/\b(?:Year|Y)\s*([1-6])\b/i)?.[0]
    || labelled(text, ["year of study", "study year", "年级", "年級"]),
  );
  const department = labelled(text, ["department", "faculty", "school", "学系", "學系", "学院", "學院"]);
  const skillsFromSection = sectionLines(
    lines,
    /^(?:skills?|technical skills|core competencies|技能|专业技能|專業技能)$/i,
  ).flatMap((line) => line.split(/[,，]/));
  const normalizedText = text.toLocaleLowerCase();
  const knownSkills = KNOWN_SKILLS.filter((skill) => normalizedText.includes(skill.toLocaleLowerCase()));

  return {
    degree,
    major,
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
  "degree" | "major" | "department" | "yearOfStudy" | "internshipPeriod"
>> = ["degree", "major", "department", "yearOfStudy", "internshipPeriod"];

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
