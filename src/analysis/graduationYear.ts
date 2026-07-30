const GRADUATION_YEAR_OFFSETS: Readonly<Record<string, number>> = {
  "Year 1": 3,
  "Year 2": 2,
  "Year 3": 1,
  "Year 4": 0,
  "Year 5+": 0,
  Postgraduate: 1,
  "Fresh graduate": 0,
};

export function estimateGraduationYear(
  yearOfStudy: string,
  currentYear = new Date().getFullYear(),
): string {
  const offset = GRADUATION_YEAR_OFFSETS[yearOfStudy];
  if (offset === undefined || !Number.isInteger(currentYear)) return "";
  return String(currentYear + offset);
}
