import type { JobCategory } from "../types";

export const JOB_CATEGORY_ORDER: JobCategory[] = [
  "graduate",
  "part-time",
  "temporary",
  "internship",
  "work-on-campus",
];

const CATEGORY_PATTERNS: Record<JobCategory, RegExp> = {
  graduate: /\bgraduate\s+(?:position|job|role|programme|program)\b|毕业生职位|畢業生職位/i,
  "part-time": /\bpart[\s-]?time\b|兼职|兼職/i,
  temporary: /\btemporary\b|\btemp\s+(?:position|job|role)\b|临时职位|臨時職位/i,
  internship: /\bintern(?:ship)?s?\b|\binternship\s+position\b|实习|實習/i,
  "work-on-campus": /work[\s-]?on[\s-]?campus|on[\s-]?campus\s+(?:scheme|position|job)|校内工作|校內工作/i,
};

export function detectJobCategories(...values: unknown[]): JobCategory[] {
  const strings = values.flatMap((value) => Array.isArray(value) ? value : [value])
    .filter((value): value is string => typeof value === "string");
  const text = strings.join(" ");
  const canonical = new Set(strings.map((value) => value.trim().toLocaleLowerCase()));
  return JOB_CATEGORY_ORDER.filter((category) => canonical.has(category) || CATEGORY_PATTERNS[category].test(text));
}
