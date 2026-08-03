import { describe, expect, it } from "vitest";
import { hasCurrentJobDataConsent, JOB_DATA_CONSENT_VERSION, setJobDataConsent } from "../src/aiConsent";
import { DEFAULT_PROVIDER_SETTINGS } from "../src/types";

describe("authenticated job-data API consent", () => {
  it("is denied by default and rejects stale consent versions", () => {
    expect(hasCurrentJobDataConsent(DEFAULT_PROVIDER_SETTINGS)).toBe(false);
    expect(hasCurrentJobDataConsent({ jobDataConsent: true, jobDataConsentVersion: "older-notice" })).toBe(false);
    expect(hasCurrentJobDataConsent({ jobDataConsent: true, jobDataConsentVersion: "2026-07-29-v3" })).toBe(false);
    expect(hasCurrentJobDataConsent({ jobDataConsent: true, jobDataConsentVersion: "2026-08-03-v4" })).toBe(false);
  });

  it("records the current notice version only after opt-in and supports revocation", () => {
    const agreed = setJobDataConsent(DEFAULT_PROVIDER_SETTINGS, true);
    expect(agreed.jobDataConsentVersion).toBe(JOB_DATA_CONSENT_VERSION);
    expect(hasCurrentJobDataConsent(agreed)).toBe(true);

    const revoked = setJobDataConsent(agreed, false);
    expect(revoked.jobDataConsentVersion).toBe("");
    expect(hasCurrentJobDataConsent(revoked)).toBe(false);
  });
});
