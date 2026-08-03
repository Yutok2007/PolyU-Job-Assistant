export const OPTIONS_WELCOME_GUIDE_VERSION = 1;

export const OPTIONS_WELCOME_GUIDE_STORAGE_KEY = "optionsWelcomeGuideVersion";

export async function shouldShowOptionsWelcome(): Promise<boolean> {
  const stored = await chrome.storage.local.get(OPTIONS_WELCOME_GUIDE_STORAGE_KEY);
  return stored[OPTIONS_WELCOME_GUIDE_STORAGE_KEY] !== OPTIONS_WELCOME_GUIDE_VERSION;
}

export async function markOptionsWelcomeSeen(): Promise<void> {
  await chrome.storage.local.set({
    [OPTIONS_WELCOME_GUIDE_STORAGE_KEY]: OPTIONS_WELCOME_GUIDE_VERSION,
  });
}
