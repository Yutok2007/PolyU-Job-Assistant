import {
  DEFAULT_PREFERENCES,
  DEFAULT_PROFILE,
  DEFAULT_PROVIDER_SETTINGS,
  type Preferences,
  type ProviderSettings,
  type StudentProfile,
  type WidgetPosition,
} from "./types";
import { getVaultStatus, readVaultPayload, writeVaultPayload } from "./vault";
import { normalizeCollectionLimit } from "./preferences";

export interface StoredState {
  profile: StudentProfile;
  preferences: Preferences;
  providers: ProviderSettings;
}

export async function getStoredState(): Promise<StoredState> {
  const [stored, vaulted] = await Promise.all([
    chrome.storage.local.get(["profile", "preferences", "providers"]),
    readVaultPayload(),
  ]);
  return {
    profile: { ...DEFAULT_PROFILE, ...((vaulted?.profile || stored.profile) as Partial<StudentProfile> | undefined) },
    preferences: {
      ...DEFAULT_PREFERENCES,
      ...(stored.preferences as Partial<Preferences> | undefined),
      collectionLimit: normalizeCollectionLimit((stored.preferences as Partial<Preferences> | undefined)?.collectionLimit),
    },
    providers: mergeProviders(vaulted?.providers || (stored.providers as Partial<ProviderSettings> | undefined)),
  };
}

export async function getPublicState(): Promise<Omit<StoredState, "providers">> {
  const state = await getStoredState();
  return { profile: state.profile, preferences: state.preferences };
}

export async function getPreferences(): Promise<Preferences> {
  const stored = await chrome.storage.local.get("preferences");
  const preferences = stored.preferences as Partial<Preferences> | undefined;
  return { ...DEFAULT_PREFERENCES, ...preferences, collectionLimit: normalizeCollectionLimit(preferences?.collectionLimit) };
}

export async function getWidgetPosition(): Promise<WidgetPosition | null> {
  const stored = await chrome.storage.local.get("widgetPosition");
  const value = stored.widgetPosition as Partial<WidgetPosition> | undefined;
  return Number.isFinite(value?.x) && Number.isFinite(value?.y)
    ? { x: Number(value?.x), y: Number(value?.y) }
    : null;
}

export async function saveWidgetPosition(widgetPosition: WidgetPosition): Promise<void> {
  await chrome.storage.local.set({ widgetPosition });
}

function mergeProviders(value?: Partial<ProviderSettings>): ProviderSettings {
  return {
    ...DEFAULT_PROVIDER_SETTINGS,
    ...value,
    deepseek: { ...DEFAULT_PROVIDER_SETTINGS.deepseek, ...value?.deepseek },
    openai: { ...DEFAULT_PROVIDER_SETTINGS.openai, ...value?.openai },
    gemini: { ...DEFAULT_PROVIDER_SETTINGS.gemini, ...value?.gemini },
  };
}

export async function saveProfile(profile: StudentProfile): Promise<void> {
  const status = await getVaultStatus();
  if (!status.exists) {
    await chrome.storage.local.set({ profile });
    return;
  }
  const payload = await readVaultPayload();
  if (!payload) throw new Error("Encrypted vault data is missing.");
  await writeVaultPayload({ ...payload, profile });
}

export async function savePreferences(preferences: Preferences): Promise<void> {
  await chrome.storage.local.set({ preferences });
}

export async function saveProviders(providers: ProviderSettings): Promise<void> {
  const status = await getVaultStatus();
  if (!status.exists) {
    await chrome.storage.local.set({ providers });
    return;
  }
  const payload = await readVaultPayload();
  if (!payload) throw new Error("Encrypted vault data is missing.");
  await writeVaultPayload({ ...payload, providers });
}

export async function saveSensitiveState(profile: StudentProfile, providers: ProviderSettings): Promise<void> {
  const status = await getVaultStatus();
  if (status.exists) {
    await writeVaultPayload({ profile, providers });
  } else {
    await chrome.storage.local.set({ profile, providers });
  }
}
