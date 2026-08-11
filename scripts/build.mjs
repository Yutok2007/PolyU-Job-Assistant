import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { build } from "vite";

await build({ configFile: "vite.config.ts" });
await build({ configFile: "vite.content.config.ts" });

const gmailClientId = process.env.POLYU_GMAIL_OAUTH_CLIENT_ID?.trim();
if (gmailClientId) {
  if (!/^\d+-[a-z0-9-]+\.apps\.googleusercontent\.com$/i.test(gmailClientId)) {
    throw new Error("POLYU_GMAIL_OAUTH_CLIENT_ID is not a valid Google OAuth client ID.");
  }
  const manifestPath = resolve("dist/manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  manifest.oauth2.client_id = gmailClientId;
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
}

const contentBundle = await readFile(resolve("dist/content.js"), "utf8");
const forbiddenRuntimeGlobals = [
  ["process.env", /\bprocess\.env\b/],
  ["CommonJS require", /\brequire\s*\(/],
];
for (const [name, pattern] of forbiddenRuntimeGlobals) {
  if (pattern.test(contentBundle)) {
    throw new Error(`content.js contains unresolved ${name}, which is unavailable in Chrome content scripts.`);
  }
}
