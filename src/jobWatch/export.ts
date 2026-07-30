import type { JobWatchResult, JobWatchTask } from "./types";

function csvCell(value: unknown): string {
  const text = value === undefined || value === null ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function dateTime(value: number): string {
  return new Date(value).toISOString();
}

export function jobWatchCsv(results: JobWatchResult[], tasks: JobWatchTask[]): string {
  const taskNames = new Map(tasks.map((task) => [task.id, task.name]));
  const header = [
    "Title", "Company", "Location", "Employment type", "AI ranking score", "AI profile match", "Status",
    "First seen", "Last seen", "Posting date", "Closing date", "Watch", "URL", "Note",
  ];
  const rows = results.map((result) => [
    result.title,
    result.company,
    result.location,
    result.employmentType,
    result.rankingScore,
    result.matchScore,
    result.status,
    dateTime(result.firstSeenAt),
    dateTime(result.lastSeenAt),
    result.postedAt,
    result.closingAt,
    result.watchIds.map((id) => taskNames.get(id) || id).join("; "),
    result.url,
    result.note,
  ]);
  return `\uFEFF${[header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n")}`;
}

export function jobWatchJson(results: JobWatchResult[]): string {
  return JSON.stringify({ exportedAt: new Date().toISOString(), results }, null, 2);
}

export function jobWatchMarkdown(results: JobWatchResult[]): string {
  const lines = [
    "# PolyU Job Watch",
    "",
    `Exported: ${new Date().toLocaleString()}`,
    "",
  ];
  results.forEach((result, index) => {
    lines.push(
      `## ${index + 1}. ${result.title}`,
      "",
      `- Company: ${result.company || "—"}`,
      `- Location: ${result.location || "—"}`,
      `- AI ranking score: ${result.rankingScore ?? "—"}${result.rankingScore === undefined ? "" : "%"}`,
      `- AI profile match: ${result.matchScore ?? "—"}${result.matchScore === undefined ? "" : "%"}`,
      `- Status: ${result.status}`,
      `- First seen: ${new Date(result.firstSeenAt).toLocaleString()}`,
      `- Last seen: ${new Date(result.lastSeenAt).toLocaleString()}`,
      `- Link: ${result.url}`,
      result.note ? `- Note: ${result.note}` : "",
      "",
    );
  });
  return lines.filter((line, index, values) => line || values[index - 1] !== "").join("\n");
}

export function downloadJobWatchFile(contents: string, filename: string, mimeType: string): void {
  const url = URL.createObjectURL(new Blob([contents], { type: mimeType }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}
