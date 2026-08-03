import { webcrypto } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_PROFILE, DEFAULT_PROVIDER_SETTINGS } from "../src/types";
import { programmeQueryKey } from "../src/programmeKnowledge";
import {
  VaultLockedError,
  createVault,
  getVaultStatus,
  lockVault,
  readVaultPayload,
  unlockVault,
  writeVaultPayload,
} from "../src/vault";

type StorageRecord = Record<string, unknown>;

function storageArea(data: StorageRecord) {
  return {
    get: vi.fn(async (keys?: string | string[] | null) => {
      if (keys == null) return { ...data };
      const names = typeof keys === "string" ? [keys] : keys;
      return Object.fromEntries(names.map((key) => [key, data[key]]));
    }),
    set: vi.fn(async (values: StorageRecord) => { Object.assign(data, values); }),
    remove: vi.fn(async (keys: string | string[]) => {
      for (const key of typeof keys === "string" ? [keys] : keys) delete data[key];
    }),
  };
}

describe("encrypted local vault", () => {
  let local: StorageRecord;
  let session: StorageRecord;

  beforeEach(() => {
    local = { profile: { legacy: true }, providers: { legacy: true } };
    session = {};
    vi.stubGlobal("crypto", webcrypto as unknown as Crypto);
    vi.stubGlobal("chrome", {
      storage: {
        local: storageArea(local),
        session: { ...storageArea(session), setAccessLevel: vi.fn(async () => undefined) },
      },
    });
  });

  it("migrates sensitive settings to authenticated ciphertext and rotates the IV on updates", async () => {
    const profile = { ...DEFAULT_PROFILE, major: "Computer Science", skills: ["TypeScript"] };
    const providers = {
      ...DEFAULT_PROVIDER_SETTINGS,
      selected: "openai" as const,
      openai: { ...DEFAULT_PROVIDER_SETTINGS.openai, apiKey: "sk-do-not-store-in-plaintext" },
    };

    await createVault("a long local vault passphrase", { profile, providers });

    expect(local.profile).toBeUndefined();
    expect(local.providers).toBeUndefined();
    expect(session.vaultSessionKey).toEqual(expect.any(String));
    expect(JSON.stringify(local.encryptedVault)).not.toContain(profile.major);
    expect(JSON.stringify(local.encryptedVault)).not.toContain(providers.openai.apiKey);
    expect(await readVaultPayload()).toEqual({ profile, providers });

    const firstEnvelope = structuredClone(local.encryptedVault) as { cipher: { iv: string; ciphertext: string } };
    const updatedProfile = { ...profile, major: "Electronic Engineering" };
    await writeVaultPayload({ profile: updatedProfile, providers });
    const secondEnvelope = local.encryptedVault as { cipher: { iv: string; ciphertext: string } };

    expect(secondEnvelope.cipher.iv).not.toBe(firstEnvelope.cipher.iv);
    expect(secondEnvelope.cipher.ciphertext).not.toBe(firstEnvelope.cipher.ciphertext);
    expect((await readVaultPayload())?.profile.major).toBe("Electronic Engineering");
  });

  it("requires the passphrase again after the browser-session key is removed", async () => {
    const payload = { profile: DEFAULT_PROFILE, providers: DEFAULT_PROVIDER_SETTINGS };
    const passphrase = "correct horse battery staple";
    await createVault(passphrase, payload);
    await lockVault();

    await expect(readVaultPayload()).rejects.toBeInstanceOf(VaultLockedError);
    await expect(unlockVault("definitely the wrong passphrase")).rejects.toThrow();
    expect(await getVaultStatus()).toEqual({ exists: true, unlocked: false });

    await expect(unlockVault(passphrase)).resolves.toEqual(payload);
    expect(await getVaultStatus()).toEqual({ exists: true, unlocked: true });
  });

  it("keeps source-backed programme knowledge inside the encrypted vault", async () => {
    const profile = {
      ...DEFAULT_PROFILE,
      major: "Electrical Engineering",
      programmeCode: "42470",
      programmeAcademicYear: "2026/27",
    };
    const programmeKnowledge = {
      queryKey: programmeQueryKey(profile),
      programmeName: "BEng (Hons) Scheme in Electrical Engineering",
      programmeCode: "42470",
      degreeLevel: "Bachelor",
      department: "Electrical and Electronic Engineering",
      academicYear: "2026/27",
      coreDomains: ["Power systems"],
      coreSubjects: ["Electrical Machines"],
      curriculumExposure: ["Circuits"],
      careerAreas: ["Electrical engineer"],
      summary: "Official programme context.",
      confidence: 90,
      identityStatus: "exact" as const,
      status: "researched" as const,
      sources: [{ title: "PolyU", url: "https://www.polyu.edu.hk/study/ug/jupas/2026/js3170" }],
      provider: "openai" as const,
      language: "en" as const,
      researchedAt: "2026-08-03T00:00:00.000Z",
      cached: false,
    };

    await createVault("programme research vault passphrase", {
      profile,
      providers: DEFAULT_PROVIDER_SETTINGS,
      programmeKnowledge,
    });

    expect(local.programmeKnowledge).toBeUndefined();
    expect(JSON.stringify(local.encryptedVault)).not.toContain(programmeKnowledge.programmeName);
    expect((await readVaultPayload())?.programmeKnowledge).toEqual(programmeKnowledge);
  });

  it("never writes legacy direct personal fields into a new encrypted vault", async () => {
    const legacyProfile = {
      ...DEFAULT_PROFILE,
      fullName: "Private Name",
      email: "private@example.com",
      phone: "12345678",
      summary: "Private summary",
      graduationYear: "2030",
      experience: ["Engineering intern"],
    };
    await createVault("a different secure passphrase", {
      profile: legacyProfile,
      providers: DEFAULT_PROVIDER_SETTINGS,
    });

    const profile = (await readVaultPayload())?.profile;
    expect(profile).not.toHaveProperty("fullName");
    expect(profile).not.toHaveProperty("email");
    expect(profile).not.toHaveProperty("phone");
    expect(profile).not.toHaveProperty("summary");
    expect(profile).not.toHaveProperty("graduationYear");
    expect(profile?.internshipExperiences).toEqual(["Engineering intern"]);
  });
});
