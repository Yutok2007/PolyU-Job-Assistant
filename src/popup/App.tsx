import { useEffect, useState } from "react";
import { BrandIcon } from "../components/BrandIcon";
import { createTranslator } from "../i18n";
import { isPolyUJobBoardUrl, isPolyUSignInUrl } from "../boardAccess";
import { getPreferences, getPublicState, savePreferences } from "../storage";
import { DEFAULT_PREFERENCES, DEFAULT_PROFILE, type Language, type Preferences, type StudentProfile } from "../types";
import { useResolvedAppearance } from "../useResolvedAppearance";
import { createJobWatchTranslator } from "../jobWatch/i18n";
import { getJobWatchResults, getJobWatchTasks, JOB_WATCH_STORAGE_KEYS } from "../jobWatch/storage";

type ConnectionState = "checking" | "connected" | "login" | "outside" | "blocked";

interface HealthResponse {
  ok: boolean;
  status: "connected" | "login" | "outside";
  detectedJobs: number;
}

interface PageProbe {
  href: string;
  contentReady: boolean;
  assistantMounted: boolean;
  contentError: string;
}

export function App(): React.JSX.Element {
  const [profile, setProfile] = useState<StudentProfile>(DEFAULT_PROFILE);
  const [preferences, setPreferences] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [connection, setConnection] = useState<ConnectionState>("checking");
  const [detectedJobs, setDetectedJobs] = useState(0);
  const [diagnostic, setDiagnostic] = useState("");
  const [vaultLocked, setVaultLocked] = useState(false);
  const [watchSummary, setWatchSummary] = useState({ active: 0, newJobs: 0 });
  const extensionVersion = chrome.runtime.getManifest().version;
  const resolvedAppearance = useResolvedAppearance(preferences);

  useEffect(() => {
    void getPreferences().then(setPreferences);
    void getPublicState()
      .then((state) => { setProfile(state.profile); setPreferences(state.preferences); setVaultLocked(false); })
      .catch(() => setVaultLocked(true));
    void checkConnection();
    const loadWatchSummary = async (): Promise<void> => {
      const [tasks, results] = await Promise.all([getJobWatchTasks(), getJobWatchResults()]);
      setWatchSummary({
        active: tasks.filter((task) => !task.paused).length,
        newJobs: results.filter((result) => result.status === "new").length,
      });
    };
    void loadWatchSummary();
    const storageListener = (changes: Record<string, chrome.storage.StorageChange>, areaName: string): void => {
      if (areaName === "local" && JOB_WATCH_STORAGE_KEYS.some((key) => changes[key])) void loadWatchSummary();
    };
    chrome.storage.onChanged.addListener(storageListener);
    return () => chrome.storage.onChanged.removeListener(storageListener);
  }, []);
  useEffect(() => {
    document.documentElement.lang = preferences.language;
    document.documentElement.dataset.theme = resolvedAppearance;
    document.documentElement.style.colorScheme = resolvedAppearance;
    document.title = createTranslator(preferences.language)("extensionName");
  }, [preferences.language, resolvedAppearance]);
  const ready = Boolean(profile.major && (profile.skills.length || profile.interestedFields.length));
  const t = createTranslator(preferences.language);
  const watchT = createJobWatchTranslator(preferences.language);

  async function toggle(): Promise<void> {
    const next = { ...preferences, filteringEnabled: !preferences.filteringEnabled };
    setPreferences(next);
    await savePreferences(next);
  }

  async function changeLanguage(language: Language): Promise<void> {
    const next = { ...preferences, language };
    setPreferences(next);
    await savePreferences(next);
  }

  async function checkConnection(): Promise<void> {
    setConnection("checking");
    setDiagnostic("");
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (isPolyUSignInUrl(tab?.url)) {
      setConnection("login");
      return;
    }
    if (!isPolyUJobBoardUrl(tab?.url) || tab?.id === undefined) {
      setConnection("outside");
      return;
    }
    try {
      let probe = await probePage(tab.id);
      if (!probe.assistantMounted) {
        if (probe.contentReady) await resetFailedContentState(tab.id);
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] });
        probe = await probePage(tab.id);
      }
      if (!probe.contentReady || !probe.assistantMounted) {
        throw new Error(probe.contentError || `Content script did not mount on ${probe.href}`);
      }
      setConnection("connected");
      try {
        applyHealthResponse(await requestHealth(tab.id));
      } catch {
        // Direct page access already proved the extension is connected. Job
        // count messaging is supplementary and must not create a false error.
      }
    } catch (error) {
      setDiagnostic(error instanceof Error ? error.message : String(error));
      setConnection("blocked");
    }
  }

  async function probePage(tabId: number): Promise<PageProbe> {
    const results = await chrome.scripting.executeScript({
      target: { tabId },
      world: "ISOLATED",
      func: () => ({
        href: window.location.href,
        contentReady: Boolean((window as Window & { __PJIA_CONTENT_READY__?: boolean }).__PJIA_CONTENT_READY__),
        assistantMounted: Boolean(document.getElementById("polyu-job-intelligence-assistant-root")),
        contentError: (window as Window & { __PJIA_CONTENT_ERROR__?: string }).__PJIA_CONTENT_ERROR__ || "",
      }),
    });
    const result = results[0]?.result as PageProbe | undefined;
    if (!result) throw new Error("The browser returned no result from the page access probe.");
    return result;
  }

  async function resetFailedContentState(tabId: number): Promise<void> {
    await chrome.scripting.executeScript({
      target: { tabId },
      world: "ISOLATED",
      func: () => {
        delete (window as Window & { __PJIA_CONTENT_READY__?: boolean }).__PJIA_CONTENT_READY__;
        delete (window as Window & { __PJIA_CONTENT_ERROR__?: string }).__PJIA_CONTENT_ERROR__;
      },
    });
  }

  async function requestHealth(tabId: number): Promise<HealthResponse> {
    const response = await chrome.tabs.sendMessage(tabId, { type: "PJIA_HEALTH_CHECK" }) as HealthResponse;
    if (!response?.ok) throw new Error("Content health check failed");
    return response;
  }

  function applyHealthResponse(response: HealthResponse): void {
    setDetectedJobs(response.detectedJobs || 0);
    setConnection(response.status === "login" ? "login" : "connected");
  }

  const connectionText = connection === "connected"
    ? t("connectionConnected", { count: detectedJobs })
    : connection === "login" ? t("connectionLogin")
      : connection === "outside" ? t("connectionOutside")
        : connection === "blocked" ? t("connectionBlocked") : t("connectionChecking");

  return (
    <>
      <header className="header"><div className="header-row"><div className="brand"><BrandIcon className="mark" /><div><h1 className="title">{t("extensionName")}</h1><p className="subtitle">{t("popupSubtitle")}</p></div></div><div className="popup-tools"><select className="popup-language" value={preferences.language} aria-label={t("language")} onChange={(event) => void changeLanguage(event.target.value as Language)}><option value="en">EN</option><option value="zh-CN">简</option><option value="zh-TW">繁</option></select><span className="version">v{extensionVersion}</span></div></div></header>
      <main className="body">
        <section className="card">
          <div className={`connection connection-${connection}`}>
            <span className="connection-dot" aria-hidden="true" />
            <div><h2 className="status-title">{t("connectionTitle")}</h2><p className="status-text">{connectionText}</p></div>
            {connection === "blocked" && <button className="mini-button" type="button" onClick={() => void checkConnection()}>{t("retryConnection")}</button>}
          </div>
          {diagnostic && <code className="diagnostic">{diagnostic}</code>}
          <div className="divider" />
          {vaultLocked && <div className="vault-popup"><strong>{t("vaultLockedTitle")}</strong><span>{t("vaultLockedPopup")}</span><button className="mini-button" type="button" onClick={() => chrome.runtime.openOptionsPage()}>{t("unlockVault")}</button></div>}
          {vaultLocked && <div className="divider" />}
          <div className="status-row"><div><h2 className="status-title">{t("profileTitle")}</h2><p className="status-text">{ready ? t("profileReady", { major: profile.major, count: profile.skills.length }) : t("profileNeedsSetup")}</p></div><span className={`pill ${ready ? "" : "incomplete"}`}>{ready ? t("ready") : t("setup")}</span></div>
          <div className="divider" />
          <label className="toggle-row"><span><span className="toggle-label">{t("hideLowJobs")}</span><span className="status-text">{t("threshold", { threshold: preferences.hideThreshold })}</span></span><input type="checkbox" checked={preferences.filteringEnabled} onChange={() => void toggle()} /></label>
          <div className="actions"><button className="button" type="button" onClick={() => chrome.tabs.create({ url: "https://jobboard-sao.polyu.edu.hk/" })}>{t("openJobBoard")}</button><button className="button secondary" type="button" onClick={() => chrome.runtime.openOptionsPage()}>{t("profileAiSettings")}</button></div>
        </section>
        <button className="watch-summary" type="button" onClick={() => chrome.tabs.create({ url: chrome.runtime.getURL("options.html#advanced") })}>
          <span className="watch-summary-mark">⌁</span>
          <span className="watch-summary-copy"><strong>{watchT("nav")}</strong><small>{watchSummary.active} · {watchT("activeWatches")}</small></span>
          <span className="watch-summary-count">{watchSummary.newJobs}<small>{watchT("newJobs")}</small></span>
          <span className="watch-summary-arrow">→</span>
        </button>
        <p className="privacy">{t("popupPrivacy")}</p>
      </main>
    </>
  );
}
