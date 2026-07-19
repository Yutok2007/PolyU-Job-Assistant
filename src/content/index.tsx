import { createRoot } from "react-dom/client";
import { App } from "./App";
import { boardAccessStatus } from "../boardAccess";
import { extractJobs } from "../extractor";
import styles from "./styles.css?inline";

const HOST_ID = "polyu-job-intelligence-assistant-root";

declare global {
  interface Window {
    __PJIA_CONTENT_READY__?: boolean;
    __PJIA_CONTENT_ERROR__?: string;
  }
}

function registerHealthCheck(): void {
  chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
    if (typeof message !== "object" || message === null || !("type" in message) || message.type !== "PJIA_HEALTH_CHECK") {
      return false;
    }
    const status = boardAccessStatus(window.location);
    let detectedJobs = 0;
    let extractionError = "";
    if (status === "connected") {
      try {
        detectedJobs = extractJobs().length;
      } catch (error) {
        extractionError = error instanceof Error ? error.message : "Job extraction failed";
      }
    }
    sendResponse({
      ok: true,
      status,
      url: window.location.href,
      title: document.title,
      detectedJobs,
      extractionError,
    });
    return false;
  });
}

function mountAssistant(): boolean {
  if (boardAccessStatus(window.location) !== "connected" || document.getElementById(HOST_ID)) return false;
  const host = document.createElement("div");
  host.id = HOST_ID;
  document.documentElement.appendChild(host);
  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = styles;
  const root = document.createElement("div");
  shadow.append(style, root);
  createRoot(root).render(<App />);
  return true;
}

function initializeContentScript(): void {
  registerHealthCheck();
  if (!mountAssistant()) {
    const accessObserver = new MutationObserver(() => {
      if (mountAssistant()) accessObserver.disconnect();
    });
    accessObserver.observe(document.documentElement, { childList: true, subtree: true });
    window.addEventListener("pageshow", () => mountAssistant(), { once: true });
    window.addEventListener("popstate", () => mountAssistant());
  }
}

if (window.top === window && !window.__PJIA_CONTENT_READY__) {
  try {
    initializeContentScript();
    window.__PJIA_CONTENT_READY__ = true;
    delete window.__PJIA_CONTENT_ERROR__;
  } catch (error) {
    window.__PJIA_CONTENT_READY__ = false;
    window.__PJIA_CONTENT_ERROR__ = error instanceof Error ? error.message : String(error);
    throw error;
  }
}
