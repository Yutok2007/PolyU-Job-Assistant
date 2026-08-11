import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildGmailRawMessage,
  getGmailConnection,
  isValidEmailAddress,
  maybeSendJobWatchEmail,
  selectEmailCandidates,
} from "../src/jobWatch/email";
import type { JobWatchEmailSettings, JobWatchResult, JobWatchTask } from "../src/jobWatch/types";

function result(id: string, rankingScore: number): JobWatchResult {
  return {
    id,
    watchIds: ["watch-1"],
    source: "polyu",
    sourceJobId: id,
    title: `Role ${id}`,
    company: "Example Company",
    location: "Hong Kong",
    closingAt: "2026-10-01",
    url: `https://jobboard-sao.polyu.edu.hk/job-posts?id=${id}`,
    matchScore: rankingScore,
    rankingScore,
    scoreSource: "ai",
    firstSeenAt: 1,
    lastSeenAt: 2,
    status: "new",
    note: "",
  };
}

const task = {
  id: "watch-1",
  name: "AI internships",
  source: "polyu",
} as JobWatchTask;

describe("Job Watch Gmail delivery", () => {
  let storageState: Record<string, unknown>;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    const settings: JobWatchEmailSettings = {
      enabled: true,
      consentAccepted: true,
      recipient: "student@example.com",
      minimumScore: 70,
      maximumJobs: 2,
      connectedAt: 1,
    };
    storageState = { jobWatchEmailSettingsV1: settings, jobWatchEmailReceiptsV1: [] };
    vi.stubGlobal("chrome", {
      runtime: {
        lastError: undefined,
        getManifest: () => ({
          oauth2: {
            client_id: "123456789-example.apps.googleusercontent.com",
            scopes: ["https://www.googleapis.com/auth/gmail.send"],
          },
        }),
      },
      identity: {
        getAuthToken: vi.fn((_options, callback) => callback({ token: "access-token" })),
        removeCachedAuthToken: vi.fn((_details, callback) => callback()),
        clearAllCachedAuthTokens: vi.fn().mockResolvedValue(undefined),
      },
      storage: {
        local: {
          get: vi.fn(async (key: string) => ({ [key]: storageState[key] })),
          set: vi.fn(async (patch: Record<string, unknown>) => Object.assign(storageState, patch)),
        },
      },
    });
    fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ id: "gmail-message-1" }),
      text: async () => "",
    });
    vi.stubGlobal("fetch", fetchMock);
  });

  it("validates addresses and builds a UTF-8 Gmail raw message", () => {
    expect(isValidEmailAddress("student@example.com")).toBe(true);
    expect(isValidEmailAddress("not-an-email")).toBe(false);

    const raw = buildGmailRawMessage("student@example.com", "新增职位", "<p>测试</p>");
    const padded = raw.replaceAll("-", "+").replaceAll("_", "/").padEnd(Math.ceil(raw.length / 4) * 4, "=");
    const mime = Buffer.from(padded, "base64").toString("utf8");
    expect(mime).toContain("To: student@example.com");
    expect(mime).toContain("Content-Type: text/html");
    expect(mime).toContain("<p>测试</p>");
  });

  it("keeps only final AI scores above the configured threshold", () => {
    const pending = { ...result("pending", 99), scoreSource: undefined, rankingScore: undefined };
    expect(selectEmailCandidates([
      result("low", 60), result("second", 80), result("first", 90), pending,
    ], { minimumScore: 70, maximumJobs: 2 }).map((item) => item.id)).toEqual(["first", "second"]);
  });

  it("sends one summary for new eligible jobs and suppresses a duplicate run", async () => {
    const jobs = [result("high", 90), result("middle", 80), result("low", 50)];

    const first = await maybeSendJobWatchEmail(task, jobs, "en");
    const second = await maybeSendJobWatchEmail(task, jobs, "en");

    expect(first).toMatchObject({ state: "sent", count: 2 });
    expect(second).toEqual({ state: "skipped", count: 0 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(storageState.jobWatchEmailReceiptsV1).toEqual([
      expect.objectContaining({
        taskId: "watch-1",
        resultIds: ["high", "middle"],
        messageId: "gmail-message-1",
      }),
    ]);
  });

  it("fails closed when Gmail data-transfer consent is absent", async () => {
    storageState.jobWatchEmailSettingsV1 = {
      ...(storageState.jobWatchEmailSettingsV1 as JobWatchEmailSettings),
      consentAccepted: false,
    };

    await expect(maybeSendJobWatchEmail(task, [result("high", 90)], "en"))
      .rejects.toThrow("Accept the Gmail delivery consent");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps a locally disconnected Gmail account disconnected", async () => {
    storageState.jobWatchEmailSettingsV1 = {
      ...(storageState.jobWatchEmailSettingsV1 as JobWatchEmailSettings),
      connectedAt: undefined,
    };

    await expect(getGmailConnection()).resolves.toEqual({ configured: true, connected: false });
    expect(chrome.identity.getAuthToken).not.toHaveBeenCalled();
  });
});
