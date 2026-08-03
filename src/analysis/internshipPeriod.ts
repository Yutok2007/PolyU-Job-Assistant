export interface InternshipPeriodRange {
  start: string;
  end: string;
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

const EMPTY_RANGE: InternshipPeriodRange = { start: "", end: "" };

function monthValue(yearValue: string, monthValueText: string): string {
  const year = Number(yearValue);
  const month = Number(monthValueText);
  if (!Number.isInteger(year) || year < 1900 || year > 2200 || month < 1 || month > 12) return "";
  return `${year}-${String(month).padStart(2, "0")}`;
}

function englishMonthNumber(value: string): number {
  const normalized = value.trim().toLocaleLowerCase().replace(/\.$/, "");
  return MONTH_NAMES.findIndex((month) => month.toLocaleLowerCase().startsWith(normalized.slice(0, 3))) + 1;
}

export function parseInternshipPeriodRange(value: string): InternshipPeriodRange {
  const text = value.normalize("NFKC").replace(/\s+/g, " ").trim();
  if (!text) return EMPTY_RANGE;

  const isoMonths = [...text.matchAll(/\b(\d{4})[-/.](0?[1-9]|1[0-2])\b/g)]
    .map((match) => monthValue(match[1], match[2]))
    .filter(Boolean);
  if (isoMonths.length) return { start: isoMonths[0], end: isoMonths[1] || "" };

  const chineseRange = text.match(
    /(\d{4})\s*年\s*(\d{1,2})\s*月\s*(?:至|到|[-–—~～])\s*(?:(\d{4})\s*年\s*)?(\d{1,2})\s*月/u,
  );
  if (chineseRange) {
    return {
      start: monthValue(chineseRange[1], chineseRange[2]),
      end: monthValue(chineseRange[3] || chineseRange[1], chineseRange[4]),
    };
  }

  const chineseSingle = text.match(/(\d{4})\s*年\s*(\d{1,2})\s*月/u);
  if (chineseSingle) return { start: monthValue(chineseSingle[1], chineseSingle[2]), end: "" };

  const monthPattern = "(January|February|March|April|May|June|July|August|September|October|November|December|Jan\\.?|Feb\\.?|Mar\\.?|Apr\\.?|Jun\\.?|Jul\\.?|Aug\\.?|Sep(?:t)?\\.?|Oct\\.?|Nov\\.?|Dec\\.?)";
  const sharedYearRange = text.match(new RegExp(`${monthPattern}\\s*(?:to|until|through|[-–—~])\\s*${monthPattern}\\s+(\\d{4})`, "i"));
  if (sharedYearRange) {
    const year = sharedYearRange[3];
    return {
      start: monthValue(year, String(englishMonthNumber(sharedYearRange[1]))),
      end: monthValue(year, String(englishMonthNumber(sharedYearRange[2]))),
    };
  }

  const separateYearRange = text.match(new RegExp(`${monthPattern}\\s+(\\d{4})\\s*(?:to|until|through|[-–—~])\\s*${monthPattern}\\s+(\\d{4})`, "i"));
  if (separateYearRange) {
    return {
      start: monthValue(separateYearRange[2], String(englishMonthNumber(separateYearRange[1]))),
      end: monthValue(separateYearRange[4], String(englishMonthNumber(separateYearRange[3]))),
    };
  }

  const englishSingle = text.match(new RegExp(`${monthPattern}\\s+(\\d{4})`, "i"));
  if (englishSingle) {
    return { start: monthValue(englishSingle[2], String(englishMonthNumber(englishSingle[1]))), end: "" };
  }

  return EMPTY_RANGE;
}

export function formatInternshipPeriodRange(start: string, end = ""): string {
  const normalizedStart = /^\d{4}-(0[1-9]|1[0-2])$/.test(start) ? start : "";
  const candidateEnd = /^\d{4}-(0[1-9]|1[0-2])$/.test(end) ? end : "";
  if (!normalizedStart) return "";
  const normalizedEnd = candidateEnd >= normalizedStart ? candidateEnd : "";

  const format = (value: string): string => {
    const [year, month] = value.split("-");
    return `${MONTH_NAMES[Number(month) - 1]} ${year}`;
  };

  if (!normalizedEnd || normalizedEnd === normalizedStart) return format(normalizedStart);
  return `${format(normalizedStart)} to ${format(normalizedEnd)}`;
}
