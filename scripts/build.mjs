import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { build } from "vite";

await build({ configFile: "vite.config.ts" });
await build({ configFile: "vite.content.config.ts" });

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
