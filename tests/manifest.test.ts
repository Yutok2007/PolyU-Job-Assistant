import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

interface ExtensionManifest {
  manifest_version: number;
  version: string;
  icons: Record<string, string>;
  permissions: string[];
  host_permissions: string[];
  content_scripts: Array<{ matches: string[]; js: string[]; run_at: string }>;
  oauth2: { client_id: string; scopes: string[] };
}

const manifest = JSON.parse(
  readFileSync(resolve(process.cwd(), "public/manifest.json"), "utf8"),
) as ExtensionManifest;

describe("authenticated Job Board manifest access", () => {
  it("injects the assistant on every HTTPS Job Board route after login", () => {
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.version).toBe("2.0.0");
    expect(manifest.host_permissions).toContain("https://jobboard-sao.polyu.edu.hk/*");
    expect(manifest.content_scripts).toContainEqual({
      matches: ["https://jobboard-sao.polyu.edu.hk/*"],
      js: ["content.js"],
      run_at: "document_idle",
    });
  });

  it("has the active-tab permission used by the connection health check", () => {
    expect(manifest.permissions).toContain("activeTab");
    expect(manifest.permissions).toContain("scripting");
  });

  it("declares only the scheduler permissions required by Job Watch", () => {
    expect(manifest.permissions).toContain("alarms");
    expect(manifest.permissions).toContain("notifications");
    expect(manifest.permissions).not.toContain("cookies");
    expect(manifest.permissions).not.toContain("history");
    expect(manifest.permissions).not.toContain("geolocation");
  });

  it("uses the least-privilege Gmail send scope for optional email delivery", () => {
    expect(manifest.permissions).toContain("identity");
    expect(manifest.host_permissions).toContain("https://gmail.googleapis.com/*");
    expect(manifest.oauth2.scopes).toEqual(["https://www.googleapis.com/auth/gmail.send"]);
    expect(manifest.oauth2.client_id).toContain(".apps.googleusercontent.com");
  });

  it("packages the required Chrome Web Store icon", () => {
    expect(manifest.icons["128"]).toBe("icons/icon128.png");
    expect(readFileSync(resolve(process.cwd(), "public/icons/icon128.png")).length).toBeGreaterThan(0);
  });
});
