import {
  DEFAULT_PREFERENCES,
  DEFAULT_PROFILE,
  DEFAULT_PROVIDER_SETTINGS,
  type Preferences,
  type ProgrammeKnowledge,
  type ProviderSettings,
  type StudentProfile,
  type WidgetPosition,
} from "./types";
import { getVaultStatus, readVaultPayload, writeVaultPayload } from "./vault";
import { normalizeCollectionLimit, normalizeDetailAnalysisLimit } from "./preferences";
import { profileNeedsPrivacyMigration, sanitizeStudentProfile } from "./profilePrivacy";
import { normalizeAppearance } from "./appearance";
import { sanitizeProgrammeKnowledge } from "./programmeKnowledge";

export interface StoredState {
  profile: StudentProfile;
  preferences: Preferences;
  providers: ProviderSettings;
  programmeKnowledge?: ProgrammeKnowledge;
}

function mergePreferences(value?: Partial<Preferences>): Preferences {
  const legacyCollectionLimit = normalizeCollectionLimit(value?.collectionLimit);
  const collectionLimit = value?.detailAnalysisLimit === undefined
    ? Math.max(100, legacyCollectionLimit)
    : legacyCollectionLimit;
  return {
    ...DEFAULT_PREFERENCES,
    ...value,
    appearance: normalizeAppearance(value?.appearance),
    solarLatitude: typeof value?.solarLatitude === "string" ? value.solarLatitude : "",
    solarLongitude: typeof value?.solarLongitude === "string" ? value.solarLongitude : "",
    collectionLimit,
    detailAnalysisLimit: normalizeDetailAnalysisLimit(value?.detailAnalysisLimit, collectionLimit),
  };
}

export async function getStoredState(): Promise<StoredState> {
  const [stored, vaulted] = await Promise.all([
    chrome.storage.local.get(["profile", "preferences", "providers", "programmeKnowledge"]),
    readVaultPayload(),
  ]);
  const rawProfile = vaulted?.profile || stored.profile;
  const profile = sanitizeStudentProfile(rawProfile);
  if (!vaulted && profileNeedsPrivacyMigration(rawProfile)) {
    await chrome.storage.local.set({ profile });
  }
  return {
    profile,
    preferences: mergePreferences(stored.preferences as Partial<Preferences> | undefined),
    providers: mergeProviders(vaulted?.providers || (stored.providers as Partial<ProviderSettings> | undefined)),
    programmeKnowledge: sanitizeProgrammeKnowledge(vaulted?.programmeKnowledge || stored.programmeKnowledge),
  };
}

export async function getPublicState(): Promise<Omit<StoredState, "providers">> {
  const state = await getStoredState();
  return { profile: state.profile, preferences: state.preferences, programmeKnowledge: state.programmeKnowledge };
}

export async function getPreferences(): Promise<Preferences> {
  const stored = await chrome.storage.local.get("preferences");
  return mergePreferences(stored.preferences as Partial<Preferences> | undefined);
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
  const sanitizedProfile = sanitizeStudentProfile(profile);
  const status = await getVaultStatus();
  if (!status.exists) {
    await chrome.storage.local.set({ profile: sanitizedProfile });
    return;
  }
  const payload = await readVaultPayload();
  if (!payload) throw new Error("Encrypted vault data is missing.");
  await writeVaultPayload({ ...payload, profile: sanitizedProfile });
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

export async function saveProgrammeKnowledge(programmeKnowledge?: ProgrammeKnowledge): Promise<void> {
  const sanitizedKnowledge = sanitizeProgrammeKnowledge(programmeKnowledge);
  const status = await getVaultStatus();
  if (status.exists) {
    const payload = await readVaultPayload();
    if (!payload) throw new Error("Encrypted vault data is missing.");
    await writeVaultPayload({ ...payload, programmeKnowledge: sanitizedKnowledge });
    return;
  }
  if (sanitizedKnowledge) await chrome.storage.local.set({ programmeKnowledge: sanitizedKnowledge });
  else await chrome.storage.local.remove("programmeKnowledge");
}

export async function saveSensitiveState(
  profile: StudentProfile,
  providers: ProviderSettings,
  programmeKnowledge?: ProgrammeKnowledge,
): Promise<void> {
  const sanitizedProfile = sanitizeStudentProfile(profile);
  const sanitizedKnowledge = sanitizeProgrammeKnowledge(programmeKnowledge);
  const status = await getVaultStatus();
  if (status.exists) {
    await writeVaultPayload({ profile: sanitizedProfile, providers, programmeKnowledge: sanitizedKnowledge });
  } else {
    await chrome.storage.local.set({ profile: sanitizedProfile, providers });
    if (sanitizedKnowledge) await chrome.storage.local.set({ programmeKnowledge: sanitizedKnowledge });
    else await chrome.storage.local.remove("programmeKnowledge");
  }
}
