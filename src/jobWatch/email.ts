import { rankJobWatchResults } from "./ranking";
import {
  getJobWatchEmailReceipts,
  getJobWatchEmailSettings,
  saveJobWatchEmailReceipt,
  saveJobWatchEmailSettings,
} from "./storage";
import type {
  JobWatchEmailConnection,
  JobWatchEmailSettings,
  JobWatchResult,
  JobWatchTask,
} from "./types";
import type { Language } from "../types";

const GMAIL_SEND_ENDPOINT = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send";
const OAUTH_PLACEHOLDER_PREFIX = "000000000000-";

export interface JobWatchEmailDelivery {
  state: "sent" | "skipped";
  count: number;
  sentAt?: number;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function isValidEmailAddress(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) && value.trim().length <= 254;
}

export function gmailOAuthConfigured(): boolean {
  const manifest = chrome.runtime.getManifest();
  const clientId = manifest.oauth2?.client_id?.trim() || "";
  return Boolean(clientId && !clientId.startsWith(OAUTH_PLACEHOLDER_PREFIX));
}

function getAuthToken(interactive: boolean): Promise<string> {
  return new Promise((resolve, reject) => {
    chrome.identity.getAuthToken({ interactive }, (result) => {
      const runtimeError = chrome.runtime.lastError;
      if (runtimeError) {
        reject(new Error(runtimeError.message));
        return;
      }
      const token = typeof result === "string" ? result : result?.token;
      if (!token) {
        reject(new Error("Gmail did not return an OAuth access token."));
        return;
      }
      resolve(token);
    });
  });
}

function removeCachedToken(token: string): Promise<void> {
  return new Promise((resolve) => {
    chrome.identity.removeCachedAuthToken({ token }, () => resolve());
  });
}

export async function getGmailConnection(): Promise<JobWatchEmailConnection> {
  if (!gmailOAuthConfigured()) return { configured: false, connected: false };
  const settings = await getJobWatchEmailSettings();
  if (!settings.connectedAt) return { configured: true, connected: false };
  try {
    await getAuthToken(false);
    return { configured: true, connected: true };
  } catch {
    return { configured: true, connected: false };
  }
}

export async function connectGmail(): Promise<JobWatchEmailConnection> {
  if (!gmailOAuthConfigured()) {
    throw new Error("Gmail OAuth is not configured in this build.");
  }
  await getAuthToken(true);
  const settings = await getJobWatchEmailSettings();
  await saveJobWatchEmailSettings({ ...settings, connectedAt: Date.now() });
  return { configured: true, connected: true };
}

export async function disconnectGmail(): Promise<JobWatchEmailConnection> {
  if (gmailOAuthConfigured()) {
    try {
      const token = await getAuthToken(false);
      await removeCachedToken(token);
    } catch {
      // There may be no cached token to remove.
    }
    await chrome.identity.clearAllCachedAuthTokens().catch(() => undefined);
  }
  const settings = await getJobWatchEmailSettings();
  await saveJobWatchEmailSettings({
    ...settings,
    enabled: false,
    connectedAt: undefined,
  });
  return { configured: gmailOAuthConfigured(), connected: false };
}

function base64(bytes: Uint8Array): string {
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  return btoa(binary);
}

function base64Url(value: string): string {
  return base64(new TextEncoder().encode(value))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/g, "");
}

function encodedHeader(value: string): string {
  return `=?UTF-8?B?${base64(new TextEncoder().encode(value))}?=`;
}

export function buildGmailRawMessage(recipient: string, subject: string, html: string): string {
  const mime = [
    `To: ${recipient}`,
    `Subject: ${encodedHeader(subject)}`,
    "MIME-Version: 1.0",
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: 8bit",
    "",
    html,
  ].join("\r\n");
  return base64Url(mime);
}

function escapeHtml(value: string | undefined): string {
  return (value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function emailCopy(language: Language): {
  subject: (name: string, count: number) => string;
  intro: (name: string, count: number) => string;
  score: string;
  deadline: string;
  open: string;
  footer: string;
  testSubject: string;
  testBody: string;
} {
  if (language === "zh-CN") return {
    subject: (name, count) => `职位追踪：${name} 有 ${count} 个新增匹配`,
    intro: (name, count) => `“${name}”发现 ${count} 个达到邮件阈值的新增职位。`,
    score: "AI 评分",
    deadline: "截止日期",
    open: "查看原始职位",
    footer: "此邮件由 PolyU Job Assistant 使用你连接的 Gmail 账号发送。职位结果可能不完整，请在原始页面核实。",
    testSubject: "PolyU Job Assistant 邮件测试",
    testBody: "Gmail 已成功连接。之后只有符合你设置条件的新增职位才会发送。",
  };
  if (language === "zh-TW") return {
    subject: (name, count) => `職位追蹤：${name} 有 ${count} 個新增匹配`,
    intro: (name, count) => `「${name}」發現 ${count} 個達到電郵門檻的新增職位。`,
    score: "AI 評分",
    deadline: "截止日期",
    open: "查看原始職位",
    footer: "此電郵由 PolyU Job Assistant 使用你連接的 Gmail 帳戶傳送。職位結果可能不完整，請在原始頁面核實。",
    testSubject: "PolyU Job Assistant 電郵測試",
    testBody: "Gmail 已成功連接。之後只有符合你設定條件的新增職位才會傳送。",
  };
  return {
    subject: (name, count) => `Job Watch: ${count} new matches for ${name}`,
    intro: (name, count) => `${name} found ${count} new jobs that reached your email threshold.`,
    score: "AI score",
    deadline: "Closing date",
    open: "View original job",
    footer: "Sent by PolyU Job Assistant through your connected Gmail account. Results may be incomplete; verify each job on the original page.",
    testSubject: "PolyU Job Assistant email test",
    testBody: "Gmail is connected. Future messages will contain only new jobs that meet your saved conditions.",
  };
}

export function selectEmailCandidates(
  results: readonly JobWatchResult[],
  settings: Pick<JobWatchEmailSettings, "minimumScore" | "maximumJobs">,
): JobWatchResult[] {
  return rankJobWatchResults(results)
    .filter((result) => result.scoreSource === "ai" && Number.isFinite(result.rankingScore))
    .filter((result) => Number(result.rankingScore) >= settings.minimumScore)
    .slice(0, settings.maximumJobs);
}

function jobsHtml(task: JobWatchTask, jobs: readonly JobWatchResult[], language: Language): string {
  const copy = emailCopy(language);
  const cards = jobs.map((job) => `
    <li style="margin:0 0 18px;padding:16px;border-left:4px solid #a6192e;background:#f7f5f2;">
      <div style="font-size:18px;font-weight:700;color:#171717;">${escapeHtml(job.title)}</div>
      <div style="margin-top:5px;color:#5f5b56;">${escapeHtml([job.company, job.location].filter(Boolean).join(" · "))}</div>
      <div style="margin-top:9px;color:#171717;"><strong>${copy.score}:</strong> ${job.rankingScore}%${job.closingAt ? ` · <strong>${copy.deadline}:</strong> ${escapeHtml(job.closingAt)}` : ""}</div>
      <a href="${escapeHtml(job.url)}" style="display:inline-block;margin-top:10px;color:#a6192e;font-weight:700;">${copy.open} →</a>
    </li>`).join("");
  return `<!doctype html><html><body style="margin:0;background:#f0ede8;font-family:Arial,sans-serif;color:#171717;">
    <main style="max-width:680px;margin:0 auto;padding:28px 18px;">
      <div style="border-top:6px solid #a6192e;background:#fff;padding:28px;">
        <div style="font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#a6192e;font-weight:700;">PolyU Job Assistant · Job Watch</div>
        <h1 style="margin:12px 0;font-size:28px;">${escapeHtml(copy.intro(task.name, jobs.length))}</h1>
        <ol style="list-style:none;padding:0;margin:24px 0 0;">${cards}</ol>
        <p style="margin:24px 0 0;padding-top:18px;border-top:1px solid #c8c3bd;color:#6d6964;font-size:12px;line-height:1.6;">${escapeHtml(copy.footer)}</p>
      </div>
    </main>
  </body></html>`;
}

async function sendGmail(recipient: string, subject: string, html: string): Promise<string> {
  if (!gmailOAuthConfigured()) throw new Error("Gmail OAuth is not configured in this build.");
  const token = await getAuthToken(false);
  const response = await fetch(GMAIL_SEND_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ raw: buildGmailRawMessage(recipient, subject, html) }),
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) await removeCachedToken(token);
    const detail = (await response.text()).slice(0, 300);
    throw new Error(`Gmail send failed (${response.status}). ${detail}`.trim());
  }
  const payload = await response.json() as { id?: string };
  if (!payload.id) throw new Error("Gmail accepted the request without returning a message ID.");
  return payload.id;
}

function assertEmailReady(settings: JobWatchEmailSettings): void {
  if (!settings.consentAccepted) throw new Error("Accept the Gmail delivery consent before sending email.");
  if (!settings.connectedAt) throw new Error("Connect Gmail before sending email.");
  if (!isValidEmailAddress(settings.recipient)) throw new Error("Enter a valid recipient email address.");
}

export async function sendJobWatchTestEmail(language: Language): Promise<void> {
  const settings = await getJobWatchEmailSettings();
  assertEmailReady(settings);
  const copy = emailCopy(language);
  const html = `<div style="font-family:Arial,sans-serif;border-top:6px solid #a6192e;padding:24px;color:#171717;"><h1>${escapeHtml(copy.testSubject)}</h1><p>${escapeHtml(copy.testBody)}</p></div>`;
  await sendGmail(settings.recipient, copy.testSubject, html);
  await saveJobWatchEmailSettings({ ...settings, lastTestSentAt: Date.now() });
}

export async function maybeSendJobWatchEmail(
  task: JobWatchTask,
  newResults: readonly JobWatchResult[],
  language: Language,
): Promise<JobWatchEmailDelivery> {
  const settings = await getJobWatchEmailSettings();
  if (!settings.enabled) return { state: "skipped", count: 0 };
  assertEmailReady(settings);

  const receipts = await getJobWatchEmailReceipts();
  const sentIds = new Set(receipts.filter((receipt) => receipt.taskId === task.id).flatMap((receipt) => receipt.resultIds));
  const candidates = selectEmailCandidates(
    newResults.filter((result) => !sentIds.has(result.id)),
    settings,
  );
  if (!candidates.length) return { state: "skipped", count: 0 };

  const copy = emailCopy(language);
  const messageId = await sendGmail(
    settings.recipient,
    copy.subject(task.name, candidates.length),
    jobsHtml(task, candidates, language),
  ).catch((error) => {
    throw new Error(messageOf(error));
  });
  const sentAt = Date.now();
  await saveJobWatchEmailReceipt({
    id: `${task.id}:${messageId}`,
    taskId: task.id,
    resultIds: candidates.map((result) => result.id),
    messageId,
    sentAt,
  });
  return { state: "sent", count: candidates.length, sentAt };
}
