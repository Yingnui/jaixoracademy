import { readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
const root = process.cwd();
const allowed = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".mjs",
  ".json",
  ".sql",
  ".css",
  ".md",
  ".toml",
  ".example",
]);
const keyPattern =
  /(?:sk-(?:proj-)?[A-Za-z0-9_-]{32,}|sb_secret_[A-Za-z0-9_-]{30,}|eyJ[A-Za-z0-9_-]{24,}\.[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,}|postgres(?:ql)?:\/\/[^\s:'"]+:[^\s@'"]+@)/g;
const failed = [];
const generatedDirectories = new Set([
  ".git",
  "node_modules",
  ".next",
  "test-results",
  "playwright-report",
  "coverage",
]);
async function scan(folder) {
  for (const item of await readdir(folder, { withFileTypes: true })) {
    if (
      generatedDirectories.has(item.name) ||
      (item.name.startsWith(".env") && item.name !== ".env.example")
    )
      continue;
    const path = join(folder, item.name);
    if (item.isDirectory()) {
      await scan(path);
      continue;
    }
    const extension = item.name.endsWith(".example")
      ? ".example"
      : item.name.slice(item.name.lastIndexOf("."));
    if (!allowed.has(extension)) continue;
    const content = await readFile(path, "utf8");
    for (const match of content.matchAll(keyPattern))
      failed.push(resolve(path) + ":" + content.slice(0, match.index).split("\n").length);
  }
}
await scan(root);
if (failed.length) {
  console.error(
    "Possible credential values in source files. Remove them and rotate affected keys.",
  );
  for (const path of failed) console.error(path);
  process.exitCode = 1;
} else console.log("Credential pattern scan passed.");
