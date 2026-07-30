import type { JobWatchTask } from "./types";

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function normalizeWatchTime(value: string): string {
  return TIME_PATTERN.test(value) ? value : "09:00";
}

export function normalizeWatchWeekday(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= 6 ? parsed : 1;
}

export function normalizeWatchLimit(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? Math.min(200, Math.max(1, Math.round(parsed))) : 100;
}

export function nextWatchRun(task: Pick<JobWatchTask, "frequency" | "time" | "weekday">, from = Date.now()): number {
  const [hours, minutes] = normalizeWatchTime(task.time).split(":").map(Number);
  const candidate = new Date(from);
  candidate.setSeconds(0, 0);
  candidate.setHours(hours, minutes, 0, 0);

  if (task.frequency === "daily") {
    if (candidate.getTime() <= from) candidate.setDate(candidate.getDate() + 1);
    return candidate.getTime();
  }

  const weekday = normalizeWatchWeekday(task.weekday);
  const daysAhead = (weekday - candidate.getDay() + 7) % 7;
  candidate.setDate(candidate.getDate() + daysAhead);
  if (candidate.getTime() <= from) candidate.setDate(candidate.getDate() + 7);
  return candidate.getTime();
}

export function isMissedWatchRun(task: JobWatchTask, now = Date.now()): boolean {
  return !task.paused
    && task.catchUpOnStartup
    && typeof task.nextRunAt === "number"
    && task.nextRunAt < now
    && (!task.lastRunAt || task.lastRunAt < task.nextRunAt);
}
