import { describe, expect, it, vi } from "vitest";
import {
  consumePendingSettingsSection,
  isExtensionContextInvalidated,
  requestSettingsSection,
} from "../src/content/settingsNavigation";

function memoryStorage(): Pick<Storage, "getItem" | "setItem" | "removeItem"> {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value); },
    removeItem: (key) => { values.delete(key); },
  };
}

describe("settings navigation recovery", () => {
  it("opens the requested settings section through the current extension context", async () => {
    const sendMessage = vi.fn(async () => ({ ok: true }));
    const reload = vi.fn();
    const storage = memoryStorage();

    await expect(requestSettingsSection("profile", "Failed", { sendMessage, reload, storage }))
      .resolves.toBe("opened");
    expect(sendMessage).toHaveBeenCalledWith({ type: "OPEN_SETTINGS", section: "profile" });
    expect(reload).not.toHaveBeenCalled();
  });

  it("recognizes an invalidated extension context and resumes after reload", async () => {
    const storage = memoryStorage();
    const reload = vi.fn();
    const sendMessage = vi.fn(async () => {
      throw new Error("Extension context invalidated.");
    });

    await expect(requestSettingsSection("profile", "Failed", { sendMessage, reload, storage }))
      .resolves.toBe("recovering");
    expect(reload).toHaveBeenCalledOnce();
    expect(consumePendingSettingsSection(storage)).toBe("profile");
    expect(consumePendingSettingsSection(storage)).toBeNull();
  });

  it("does not reload for unrelated navigation failures", async () => {
    const reload = vi.fn();
    const storage = memoryStorage();
    const sendMessage = vi.fn(async () => {
      throw new Error("Could not establish connection.");
    });

    await expect(requestSettingsSection("profile", "Failed", { sendMessage, reload, storage }))
      .rejects.toThrow("Could not establish connection.");
    expect(reload).not.toHaveBeenCalled();
  });

  it("matches Chrome's invalidated-context error text", () => {
    expect(isExtensionContextInvalidated(new Error("Extension context invalidated."))).toBe(true);
    expect(isExtensionContextInvalidated(new Error("A different failure"))).toBe(false);
  });
});
