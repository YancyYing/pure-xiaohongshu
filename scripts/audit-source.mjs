import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ignoredDirectories = new Set([
  ".git",
  ".codex",
  ".agents",
  ".impeccable",
  "dist",
  "release",
  "outputs",
  "node_modules",
  "coverage",
  ".cache"
]);
const forbiddenExtensions = new Set([".zip", ".crx", ".pem", ".key"]);
const binaryExtensions = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".ico"]);
const findings = [];

function relative(filePath) {
  return path.relative(root, filePath).split(path.sep).join("/");
}

function record(filePath, reason) {
  findings.push(`${relative(filePath)}: ${reason}`);
}

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory() && ignoredDirectories.has(entry.name)) {
      continue;
    }

    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (/\.backup-/i.test(entry.name) || /^backups?$/i.test(entry.name)) {
        record(entryPath, "backup directory must not be published");
        continue;
      }
      await walk(entryPath);
      continue;
    }

    if (!entry.isFile()) {
      continue;
    }

    const lowerName = entry.name.toLowerCase();
    if (lowerName === "_metadata" || lowerName.startsWith(".env")) {
      record(entryPath, "local identity or environment file");
    }
    if (forbiddenExtensions.has(path.extname(lowerName))) {
      record(entryPath, "packaged or signing file must not be tracked");
    }
    if (binaryExtensions.has(path.extname(lowerName)) || relative(entryPath) === "scripts/audit-source.mjs") {
      continue;
    }

    const content = await readFile(entryPath, "utf8");
    const checks = [
      [/(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}/, "possible GitHub credential"],
      [/github_pat_[A-Za-z0-9_]{20,}/, "possible GitHub fine-grained credential"],
      [/AIza[0-9A-Za-z_-]{30,}/, "possible Google API key"],
      [/AKIA[0-9A-Z]{16}/, "possible AWS access key"],
      [/sk-[A-Za-z0-9_-]{20,}/, "possible API secret"],
      [/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/, "private key material"],
      [/[A-Za-z]:\\Users\\[^\\\r\n]+/i, "absolute Windows user path"],
      [/(?:^|[\s"'`])\/(?:Users|home)\/[^\s"'`]+/m, "absolute user-home path"]
    ];
    for (const [pattern, reason] of checks) {
      if (pattern.test(content)) {
        record(entryPath, reason);
      }
    }
  }
}

await walk(root);

if (findings.length > 0) {
  for (const finding of findings) {
    console.error(`FAIL: ${finding}`);
  }
  process.exitCode = 1;
} else {
  console.log("Source audit passed: no known secret patterns, signing identity, backup tree, or local user paths found.");
}
