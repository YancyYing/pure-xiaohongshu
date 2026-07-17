import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

async function listFiles(directory, prefix = "") {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      files.push(...await listFiles(path.join(directory, entry.name), relative));
    } else {
      files.push(relative);
    }
  }
  return files.sort();
}

test("build output is an allowlisted runtime-only MV3 tree", async () => {
  await import(`${pathToFileURL(path.join(root, "scripts/build.mjs")).href}?black-box-test=1`);

  const files = await listFiles(path.join(root, "dist"));
  assert.deepEqual(files, [
    "_locales/en/messages.json",
    "_locales/zh_CN/messages.json",
    "assets/brand/logo-popup.png",
    "icons/icon128.png",
    "icons/icon16.png",
    "icons/icon32.png",
    "icons/icon48.png",
    "manifest.json",
    "src/content/main.js",
    "src/content/rules.js",
    "src/popup/popup.css",
    "src/popup/popup.html",
    "src/popup/popup.js",
    "src/shared/settings.js"
  ]);
  assert.ok(!files.some((file) => file.startsWith("tests/") || file.startsWith("scripts/") || file === "package.json"));

  const builtManifest = JSON.parse(await readFile(path.join(root, "dist/manifest.json"), "utf8"));
  assert.equal(builtManifest.manifest_version, 3);
  assert.deepEqual(builtManifest.permissions, ["storage"]);
  assert.equal(builtManifest.action.default_popup, "src/popup/popup.html");
});

test("source verifier passes the clean-room runtime contract", async () => {
  const previousExitCode = process.exitCode;
  await import(`${pathToFileURL(path.join(root, "scripts/verify-extension.mjs")).href}?black-box-test=1`);
  assert.equal(process.exitCode, previousExitCode);
});
