export type SettingsSection = "profile" | "matching" | "ai" | "security" | "advanced";

const PENDING_SETTINGS_SECTION_KEY = "pjiaPendingSettingsSection";
const SETTINGS_SECTIONS = new Set<SettingsSection>(["profile", "matching", "ai", "security", "advanced"]);

interface SettingsNavigationResponse {
  ok?: boolean;
  error?: string;
}

interface SettingsNavigationDependencies {
  sendMessage: (message: { type: "OPEN_SETTINGS"; section: SettingsSection }) => Promise<SettingsNavigationResponse>;
  storage: Pick<Storage, "getItem" | "setItem" | "removeItem">;
  reload: () => void;
}

export type SettingsNavigationResult = "opened" | "recovering";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function isExtensionContextInvalidated(error: unknown): boolean {
  return /extension context invalidated|context invalidated/i.test(errorMessage(error));
}

function defaultDependencies(): SettingsNavigationDependencies {
  return {
    sendMessage: (message) => chrome.runtime.sendMessage(message) as Promise<SettingsNavigationResponse>,
    storage: window.sessionStorage,
    reload: () => {
      window.setTimeout(() => window.location.reload(), 200);
    },
  };
}

export async function requestSettingsSection(
  section: SettingsSection,
  fallbackError: string,
  dependencies: SettingsNavigationDependencies = defaultDependencies(),
): Promise<SettingsNavigationResult> {
  try {
    const response = await dependencies.sendMessage({ type: "OPEN_SETTINGS", section });
    if (!response?.ok) throw new Error(response?.error || fallbackError);
    return "opened";
  } catch (error) {
    if (!isExtensionContextInvalidated(error)) throw error;

    try {
      dependencies.storage.setItem(PENDING_SETTINGS_SECTION_KEY, section);
    } catch {
      // Reloading still restores the extension context; the user can retry if
      // this origin blocks sessionStorage.
    }
    dependencies.reload();
    return "recovering";
  }
}

export function consumePendingSettingsSection(
  storage: Pick<Storage, "getItem" | "removeItem"> = window.sessionStorage,
): SettingsSection | null {
  let value: string | null = null;
  try {
    value = storage.getItem(PENDING_SETTINGS_SECTION_KEY);
    storage.removeItem(PENDING_SETTINGS_SECTION_KEY);
  } catch {
    return null;
  }
  return SETTINGS_SECTIONS.has(value as SettingsSection) ? value as SettingsSection : null;
}
