import type { JobPosting } from "../types";

const EXPLICITLY_UNAVAILABLE = /\b(?:job|position|vacancy|applications?)\s+(?:is\s+|has\s+)?(?:expired|closed)\b|\bno\s+longer\s+(?:available|accepting\s+applications)\b|職位(?:已)?(?:過期|失效|截止|關閉)|职位(?:已)?(?:过期|失效|截止|关闭)/i;

function endOfLocalDay(year: number, month: number, day: number): number | null {
  const date = new Date(year, month - 1, day, 23, 59, 59, 999);
  if (
    date.getFullYear() !== year
    || date.getMonth() !== month - 1
    || date.getDate() !== day
  ) return null;
  return date.getTime();
}

export function closingDateDeadline(value: string | undefined): number | null {
  const text = (value || "").normalize("NFKC").trim();
  if (!text) return null;

  const yearFirst = text.match(/\b(20\d{2})[-/.年](\d{1,2})[-/.月](\d{1,2})日?\b/);
  if (yearFirst) return endOfLocalDay(Number(yearFirst[1]), Number(yearFirst[2]), Number(yearFirst[3]));

  const dayFirst = text.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2})\b/);
  if (dayFirst) return endOfLocalDay(Number(dayFirst[3]), Number(dayFirst[2]), Number(dayFirst[1]));

  const parsed = Date.parse(text);
  if (!Number.isFinite(parsed)) return null;
  if (/[T ]\d{1,2}:\d{2}/.test(text)) return parsed;
  const date = new Date(parsed);
  date.setHours(23, 59, 59, 999);
  return date.getTime();
}

export function isExpiredJob(job: Pick<JobPosting, "title" | "description" | "closingDate">, now = Date.now()): boolean {
  if (EXPLICITLY_UNAVAILABLE.test(`${job.title}\n${job.description}`)) return true;
  const deadline = closingDateDeadline(job.closingDate);
  return deadline !== null && deadline < now;
}
