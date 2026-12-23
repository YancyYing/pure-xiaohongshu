import { copyFile, mkdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outputRoot = path.join(root, "dist");

const runtimeFiles = [
  "manifest.json",
  "_locales/zh_CN/messages.json",
  "_locales/en/messages.json",
  "assets/brand/logo-popup.png",
  "src/shared/settings.js",
  "src/tour-launcher.js",
  "src/content/rules.js",
  "src/content/demo.html",
  "src/content/guide.js",
  "src/content/main.js",
  "src/popup/popup.html",
  "src/popup/popup.css",
  "src/popup/popup.js"
];

const iconFiles = [16, 32, 48, 128].map((size) => `icons/icon${size}.png`);

async function exists(filePath) {
  try {
    return (await stat(filePath)).isFile();
  } catch {
    return false;
  }
}

async function copyRelative(relativePath) {
  const source = path.join(root, relativePath);
  const destination = path.join(outputRoot, relativePath);
  if (!(await exists(source))) {
    throw new Error(`Required runtime file is missing: ${relativePath}`);
  }
  await mkdir(path.dirname(destination), { recursive: true });
  await copyFile(source, destination);
}

await rm(outputRoot, { recursive: true, force: true });
await mkdir(outputRoot, { recursive: true });

for (const relativePath of runtimeFiles) {
  await copyRelative(relativePath);
}

for (const relativePath of iconFiles) {
  await copyRelative(relativePath);
}

console.log(`Built ${runtimeFiles.length + iconFiles.length} runtime files in dist.`);
