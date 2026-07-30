import type { ProviderSettings } from "./types";

export const JOB_DATA_CONSENT_VERSION = "2026-07-29-v3";

export function hasCurrentJobDataConsent(settings: Pick<ProviderSettings, "jobDataConsent" | "jobDataConsentVersion">): boolean {
  return settings.jobDataConsent === true && settings.jobDataConsentVersion === JOB_DATA_CONSENT_VERSION;
}

export function setJobDataConsent(settings: ProviderSettings, agreed: boolean): ProviderSettings {
  return {
    ...settings,
    jobDataConsent: agreed,
    jobDataConsentVersion: agreed ? JOB_DATA_CONSENT_VERSION : "",
  };
}
