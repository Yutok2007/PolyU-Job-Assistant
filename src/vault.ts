import type { ProgrammeKnowledge, ProviderSettings, StudentProfile } from "./types";
import { profileNeedsPrivacyMigration, sanitizeStudentProfile } from "./profilePrivacy";
import { sanitizeProgrammeKnowledge } from "./programmeKnowledge";

const VAULT_STORAGE_KEY = "encryptedVault";
const SESSION_KEY = "vaultSessionKey";
const VAULT_VERSION = 1;
const PBKDF2_ITERATIONS = 600_000;
const AAD = new TextEncoder().encode("polyu-job-assistant-vault-v1");

export interface VaultPayload {
  profile: StudentProfile;
  providers: ProviderSettings;
  programmeKnowledge?: ProgrammeKnowledge;
}

interface VaultEnvelope {
  version: 1;
  kdf: {
    name: "PBKDF2";
    hash: "SHA-256";
    iterations: number;
    salt: string;
  };
  cipher: {
    name: "AES-GCM";
    iv: string;
    ciphertext: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface VaultStatus {
  exists: boolean;
  unlocked: boolean;
}

export class VaultLockedError extends Error {
  constructor() {
    super("The encrypted vault is locked.");
    this.name = "VaultLockedError";
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

async function deriveKey(passphrase: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    material,
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"],
  );
}

async function importSessionKey(): Promise<CryptoKey | null> {
  const stored = await chrome.storage.session.get(SESSION_KEY);
  const encoded = stored[SESSION_KEY];
  if (typeof encoded !== "string" || !encoded) return null;
  return crypto.subtle.importKey("raw", base64ToBytes(encoded), { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

async function rememberSessionKey(key: CryptoKey): Promise<void> {
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", key));
  await chrome.storage.session.set({ [SESSION_KEY]: bytesToBase64(raw) });
}

async function encryptPayload(payload: VaultPayload, key: CryptoKey, iv: Uint8Array<ArrayBuffer>): Promise<string> {
  const plaintext = new TextEncoder().encode(JSON.stringify(payload));
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: AAD }, key, plaintext);
  return bytesToBase64(new Uint8Array(encrypted));
}

async function decryptPayload(envelope: VaultEnvelope, key: CryptoKey): Promise<VaultPayload> {
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: base64ToBytes(envelope.cipher.iv), additionalData: AAD },
    key,
    base64ToBytes(envelope.cipher.ciphertext),
  );
  return JSON.parse(new TextDecoder().decode(plaintext)) as VaultPayload;
}

async function readEnvelope(): Promise<VaultEnvelope | null> {
  const stored = await chrome.storage.local.get(VAULT_STORAGE_KEY);
  const envelope = stored[VAULT_STORAGE_KEY] as VaultEnvelope | undefined;
  return envelope?.version === VAULT_VERSION ? envelope : null;
}

export async function restrictVaultSessionAccess(): Promise<void> {
  await chrome.storage.session.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });
}

export async function getVaultStatus(): Promise<VaultStatus> {
  const [envelope, key] = await Promise.all([readEnvelope(), importSessionKey()]);
  return { exists: Boolean(envelope), unlocked: Boolean(envelope && key) };
}

export async function createVault(passphrase: string, payload: VaultPayload): Promise<void> {
  if (passphrase.length < 12) throw new Error("The vault passphrase must contain at least 12 characters.");
  if (await readEnvelope()) throw new Error("An encrypted vault already exists.");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt, PBKDF2_ITERATIONS);
  const now = new Date().toISOString();
  const envelope: VaultEnvelope = {
    version: VAULT_VERSION,
    kdf: {
      name: "PBKDF2",
      hash: "SHA-256",
      iterations: PBKDF2_ITERATIONS,
      salt: bytesToBase64(salt),
    },
    cipher: {
      name: "AES-GCM",
      iv: bytesToBase64(iv),
      ciphertext: await encryptPayload({
        ...payload,
        profile: sanitizeStudentProfile(payload.profile),
        programmeKnowledge: sanitizeProgrammeKnowledge(payload.programmeKnowledge),
      }, key, iv),
    },
    createdAt: now,
    updatedAt: now,
  };
  await chrome.storage.local.set({ [VAULT_STORAGE_KEY]: envelope });
  await rememberSessionKey(key);
  await chrome.storage.local.remove(["profile", "providers", "programmeKnowledge"]);
}

export async function unlockVault(passphrase: string): Promise<VaultPayload> {
  const envelope = await readEnvelope();
  if (!envelope) throw new Error("No encrypted vault exists.");
  try {
    const key = await deriveKey(passphrase, base64ToBytes(envelope.kdf.salt), envelope.kdf.iterations);
    const rawPayload = await decryptPayload(envelope, key);
    await rememberSessionKey(key);
    const payload = {
      ...rawPayload,
      profile: sanitizeStudentProfile(rawPayload.profile),
      programmeKnowledge: sanitizeProgrammeKnowledge(rawPayload.programmeKnowledge),
    };
    if (profileNeedsPrivacyMigration(rawPayload.profile)) await writeVaultPayload(payload);
    return payload;
  } catch {
    throw new Error("Incorrect vault passphrase or corrupted vault data.");
  }
}

export async function lockVault(): Promise<void> {
  await chrome.storage.session.remove(SESSION_KEY);
}

export async function readVaultPayload(): Promise<VaultPayload | null> {
  const envelope = await readEnvelope();
  if (!envelope) return null;
  const key = await importSessionKey();
  if (!key) throw new VaultLockedError();
  try {
    const rawPayload = await decryptPayload(envelope, key);
    const payload = {
      ...rawPayload,
      profile: sanitizeStudentProfile(rawPayload.profile),
      programmeKnowledge: sanitizeProgrammeKnowledge(rawPayload.programmeKnowledge),
    };
    if (profileNeedsPrivacyMigration(rawPayload.profile)) await writeVaultPayload(payload);
    return payload;
  } catch {
    await lockVault();
    throw new VaultLockedError();
  }
}

export async function writeVaultPayload(payload: VaultPayload): Promise<void> {
  const envelope = await readEnvelope();
  if (!envelope) throw new Error("No encrypted vault exists.");
  const key = await importSessionKey();
  if (!key) throw new VaultLockedError();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const next: VaultEnvelope = {
    ...envelope,
    cipher: {
      ...envelope.cipher,
      iv: bytesToBase64(iv),
      ciphertext: await encryptPayload({
        ...payload,
        profile: sanitizeStudentProfile(payload.profile),
        programmeKnowledge: sanitizeProgrammeKnowledge(payload.programmeKnowledge),
      }, key, iv),
    },
    updatedAt: new Date().toISOString(),
  };
  await chrome.storage.local.set({ [VAULT_STORAGE_KEY]: next });
}
