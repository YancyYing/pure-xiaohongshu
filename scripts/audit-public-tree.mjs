import { execFileSync } from "node:child_process";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptPath = fileURLToPath(import.meta.url);
const repositoryRoot = path.resolve(path.dirname(scriptPath), "..");

function parseArguments(argv) {
  const options = {
    targetRoot: path.join(repositoryRoot, "outputs", "public-candidate"),
    gitRepo: null,
    gitRef: null,
    requireHeadRoot: false
  };

  let targetWasSet = false;
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--git-repo" || argument === "--git-ref") {
      const value = argv[index + 1];
      if (!value) {
        throw new Error(`${argument} requires a value`);
      }
      options[argument === "--git-repo" ? "gitRepo" : "gitRef"] = value;
      index += 1;
      continue;
    }
    if (argument === "--require-head-root") {
      options.requireHeadRoot = true;
      continue;
    }
    if (argument.startsWith("--")) {
      throw new Error(`Unknown option: ${argument}`);
    }
    if (targetWasSet) {
      throw new Error("Only one public tree path may be provided");
    }
    options.targetRoot = argument;
    targetWasSet = true;
  }

  if (Boolean(options.gitRepo) !== Boolean(options.gitRef)) {
    throw new Error("--git-repo and --git-ref must be provided together");
  }
  if (options.requireHeadRoot && !options.gitRef) {
    throw new Error("--require-head-root requires --git-repo and --git-ref");
  }

  return options;
}

const options = parseArguments(process.argv.slice(2));
const targetRoot = path.resolve(options.targetRoot);
const findings = [];
let fileCount = 0;

const forbiddenDirectoryNames = new Set([
  ".git",
  ".codex",
  ".agents",
  ".impeccable",
  "dist",
  "release",
  "outputs",
  "node_modules",
  "coverage",
  ".cache",
  "backup",
  "backups",
  "key",
  "keys"
]);
const forbiddenExtensions = new Set([
  ".zip",
  ".crx",
  ".pem",
  ".key",
  ".p12",
  ".pfx"
]);
const textRules = [
  {
    id: "absolute-windows-user-path",
    pattern: /[A-Za-z]:[\\/]+Users[\\/]+[^\s"'<>]+/i
  },
  {
    id: "absolute-unix-home-path",
    pattern: /\/(?:Users|home)\/[^\s"'<>]+/i
  },
  {
    id: "github-token",
    pattern: /(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}/
  },
  {
    id: "github-fine-grained-token",
    pattern: /github_pat_[A-Za-z0-9_]{20,}/
  },
  {
    id: "google-api-key",
    pattern: /AIza[0-9A-Za-z_-]{30,}/
  },
  {
    id: "aws-access-key",
    pattern: /AKIA[0-9A-Z]{16}/
  },
  {
    id: "openai-style-secret",
    pattern: /sk-[A-Za-z0-9_-]{20,}/
  },
  {
    id: "slack-token",
    pattern: /xox[baprs]-[A-Za-z0-9-]{20,}/
  },
  {
    id: "private-key-material",
    pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/
  },
  {
    id: "bearer-token",
    pattern: /\bBearer\s+[A-Za-z0-9._~-]{20,}/i
  },
  {
    id: "assigned-secret",
    pattern: /(?:api[_-]?key|client[_-]?secret|access[_-]?token)\s*[:=]\s*["']?[A-Za-z0-9._~-]{16,}/i
  }
];

function relative(filePath) {
  return path.relative(targetRoot, filePath).split(path.sep).join("/");
}

function record(rule, relativePath) {
  findings.push({ rule, path: relativePath || "." });
}

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);
    const entryRelative = relative(entryPath);

    if (entry.isSymbolicLink()) {
      record("symbolic-link", entryRelative);
      continue;
    }

    if (entry.isDirectory()) {
      if (
        forbiddenDirectoryNames.has(entry.name.toLowerCase()) ||
        /\.backup-/i.test(entry.name)
      ) {
        record("forbidden-directory", entryRelative);
        continue;
      }
      await walk(entryPath);
      continue;
    }

    if (!entry.isFile()) {
      record("unsupported-filesystem-entry", entryRelative);
      continue;
    }

    fileCount += 1;
    const lowerName = entry.name.toLowerCase();
    const extension = path.extname(lowerName);
    if (
      lowerName === "_metadata" ||
      lowerName.startsWith(".env") ||
      lowerName.endsWith(".log") ||
      forbiddenExtensions.has(extension)
    ) {
      record("forbidden-file", entryRelative);
    }

    const buffer = await readFile(entryPath);
    const content = buffer.toString("utf8");
    for (const rule of textRules) {
      if (rule.pattern.test(content)) {
        record(rule.id, entryRelative);
      }
    }
  }
}

async function verifyLedgerTemplates() {
  const templateRoot = path.join(repositoryRoot, "scripts", "public-ledger-templates");
  for (const ledgerName of ["AGENT_LEDGER.md", "HUMAN_DECISION_LEDGER.md"]) {
    const templatePath = path.join(templateRoot, ledgerName);
    const publicPath = path.join(targetRoot, "docs", "context", ledgerName);
    try {
      const [template, candidate] = await Promise.all([
        readFile(templatePath),
        readFile(publicPath)
      ]);
      if (!template.equals(candidate)) {
        record("public-ledger-template-mismatch", `docs/context/${ledgerName}`);
      }
    } catch {
      record("public-ledger-template-missing", `docs/context/${ledgerName}`);
    }
  }

  const productRelative = path.join("docs", "context", "PRODUCT_LEDGER.md");
  const sourceProductPath = path.join(repositoryRoot, productRelative);
  const publicProductPath = path.join(targetRoot, productRelative);
  try {
    const [sourceProduct, publicProduct] = await Promise.all([
      readFile(sourceProductPath),
      readFile(publicProductPath)
    ]);
    if (!sourceProduct.equals(publicProduct)) {
      record("product-ledger-not-preserved", "docs/context/PRODUCT_LEDGER.md");
    }
  } catch {
    record("product-ledger-missing", "docs/context/PRODUCT_LEDGER.md");
  }
}

function findForbiddenManifestKeys(value, location = "manifest") {
  if (Array.isArray(value)) {
    value.forEach((item, index) => findForbiddenManifestKeys(item, `${location}[${index}]`));
    return;
  }
  if (!value || typeof value !== "object") {
    return;
  }

  for (const [key, child] of Object.entries(value)) {
    if (["key", "update_url", "_metadata"].includes(key)) {
      record("manifest-identity-field", `manifest.json:${location}.${key}`);
    }
    findForbiddenManifestKeys(child, `${location}.${key}`);
  }
}

async function verifyManifest() {
  const manifestPath = path.join(targetRoot, "manifest.json");
  let manifest;
  try {
    manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  } catch {
    record("manifest-missing-or-invalid", "manifest.json");
    return;
  }

  if (manifest.manifest_version !== 3) {
    record("manifest-version", "manifest.json");
  }
  findForbiddenManifestKeys(manifest);
}

function verifyGitHistory() {
  if (!options.gitRepo || !options.gitRef) {
    return;
  }

  if (
    options.gitRef.startsWith("-") ||
    options.gitRef.includes("..") ||
    !/^[A-Za-z0-9._/-]+$/.test(options.gitRef)
  ) {
    record("git-ref-invalid", "git-history");
    return;
  }

  const runGit = (argumentsList) =>
    execFileSync("git", ["-C", path.resolve(options.gitRepo), ...argumentsList], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"]
    }).trim();

  try {
    runGit(["rev-parse", "--verify", `${options.gitRef}^{commit}`]);
    const roots = runGit(["rev-list", "--max-parents=0", options.gitRef])
      .split(/\r?\n/)
      .filter(Boolean);
    if (roots.length !== 1) {
      record("git-history-root-count", "git-history");
    }

    if (options.requireHeadRoot) {
      const headWithParents = runGit(["rev-list", "--parents", "-n", "1", options.gitRef])
        .split(/\s+/)
        .filter(Boolean);
      if (headWithParents.length !== 1) {
        record("git-head-is-not-root", "git-history");
      }
    }
  } catch {
    record("git-history-inspection-failed", "git-history");
  }
}

try {
  if (!(await stat(targetRoot)).isDirectory()) {
    throw new Error("target is not a directory");
  }
} catch {
  console.error("FAIL [public-tree-missing] .");
  process.exit(1);
}

await walk(targetRoot);
await verifyLedgerTemplates();
await verifyManifest();
verifyGitHistory();

if (findings.length > 0) {
  findings
    .sort((left, right) =>
      `${left.path}:${left.rule}`.localeCompare(`${right.path}:${right.rule}`)
    )
    .forEach((finding) => {
      console.error(`FAIL [${finding.rule}] ${finding.path}`);
    });
  process.exitCode = 1;
} else {
  const historySuffix = options.gitRef ? ", Git history boundary verified" : "";
  console.log(
    `Public tree audit passed: ${fileCount} files, public ledger templates exact, Manifest identity clean${historySuffix}.`
  );
}
