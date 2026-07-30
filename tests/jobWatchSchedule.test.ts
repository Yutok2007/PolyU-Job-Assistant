import { describe, expect, it } from "vitest";
import { nextWatchRun, normalizeWatchLimit, normalizeWatchTime } from "../src/jobWatch/schedule";
import {
  POLYU_JOB_LIST_URL,
  createJobWatchTask,
  isValidPolyUSearchUrl,
} from "../src/jobWatch/storage";

describe("Job Watch schedule", () => {
  it("schedules a daily watch at the next local occurrence", () => {
    const from = new Date(2026, 6, 29, 10, 30).getTime();
    const next = new Date(nextWatchRun({ frequency: "daily", time: "09:00", weekday: 1 }, from));
    expect(next.getFullYear()).toBe(2026);
    expect(next.getMonth()).toBe(6);
    expect(next.getDate()).toBe(30);
    expect(next.getHours()).toBe(9);
    expect(next.getMinutes()).toBe(0);
  });

  it("schedules a weekly watch on the selected weekday", () => {
    const from = new Date(2026, 6, 29, 10, 30).getTime();
    const next = new Date(nextWatchRun({ frequency: "weekly", time: "08:15", weekday: 1 }, from));
    expect(next.getDay()).toBe(1);
    expect(next.getHours()).toBe(8);
    expect(next.getMinutes()).toBe(15);
    expect(next.getTime()).toBeGreaterThan(from);
  });

  it("normalizes schedule inputs and restricts watched URLs to PolyU HTTPS", () => {
    expect(normalizeWatchTime("25:99")).toBe("09:00");
    expect(normalizeWatchLimit(500)).toBe(200);
    expect(isValidPolyUSearchUrl("https://jobboard-sao.polyu.edu.hk/job-posts?t=j")).toBe(true);
    expect(isValidPolyUSearchUrl("https://example.com/job-posts?t=j")).toBe(false);
  });

  it("creates a local-only task without credential fields", () => {
    const task = createJobWatchTask({
      name: "AI internships",
      searchUrl: "https://jobboard-sao.polyu.edu.hk/job-posts?t=j",
      accountAlias: "Student profile",
      frequency: "daily",
      time: "09:00",
      weekday: 1,
      limit: 100,
      catchUpOnStartup: true,
    }, new Date(2026, 6, 29, 8, 0).getTime());
    expect(task).toMatchObject({
      source: "polyu",
      name: "AI internships",
      searchUrl: POLYU_JOB_LIST_URL,
      paused: false,
      lastState: "idle",
      limit: 100,
      filters: {
        useProfileCategories: true,
        jobCategories: [],
        includeKeywords: [],
        excludeKeywords: [],
        locations: [],
      },
    });
    expect(task).not.toHaveProperty("password");
    expect(task).not.toHaveProperty("cookie");
  });
});
