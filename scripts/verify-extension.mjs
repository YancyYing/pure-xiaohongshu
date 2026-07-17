import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];

const expectedSettingKeys = [
  "hideHomeFeed",
  "hideGlobalImages",
  "hideDiandianSidebar",
  "hideRedVideoSidebar",
  "hideLiveSidebar",
  "hideMessagesSidebar",
  "hideAccountAvatar",
  "hideSearchDiscovery",
  "hideSuggestedSearches",
  "hideSearchHistory",
  "hideAskDiandian"
];

const expectedDefaults = [true, false, true, true, true, true, true, true, true, true, true];
const runtimeFiles = [
  "manifest.json",
  "_locales/zh_CN/messages.json",
  "_locales/en/messages.json",
  "assets/brand/logo-popup.png",
  "src/shared/settings.js",
  "src/content/rules.js",
  "src/content/main.js",
  "src/popup/popup.html",
  "src/popup/popup.css",
  "src/popup/popup.js"
];

function check(condition, message) {
  if (!condition) {
    failures.push(message);
  }
}

async function fileExists(relativePath) {
  try {
    return (await stat(path.join(root, relativePath))).isFile();
  } catch {
    return false;
  }
}

async function readText(relativePath) {
  return readFile(path.join(root, relativePath), "utf8");
}

async function readJson(relativePath) {
  return JSON.parse(await readText(relativePath));
}

function loadClassicScript(source, sandbox) {
  sandbox.globalThis = sandbox;
  vm.runInNewContext(source, sandbox, { timeout: 1000 });
}

for (const relativePath of runtimeFiles) {
  check(await fileExists(relativePath), `Missing runtime file: ${relativePath}`);
}

const manifest = await readJson("manifest.json");
const packageJson = await readJson("package.json");
const zhMessages = await readJson("_locales/zh_CN/messages.json");
const enMessages = await readJson("_locales/en/messages.json");

check(manifest.manifest_version === 3, "Manifest must use MV3.");
check(manifest.version === "1.0.0", "Manifest version must be 1.0.0.");
check(manifest.default_locale === "zh_CN", "default_locale must be zh_CN.");
check(JSON.stringify(manifest.permissions) === JSON.stringify(["storage"]), "Permission list must contain only storage.");
for (const forbiddenKey of ["host_permissions", "key", "update_url", "_metadata"]) {
  check(!Object.prototype.hasOwnProperty.call(manifest, forbiddenKey), `Manifest contains forbidden key: ${forbiddenKey}`);
}

const contentScript = manifest.content_scripts && manifest.content_scripts[0];
check(manifest.content_scripts.length === 1, "Manifest must contain one static content script declaration.");
check(JSON.stringify(contentScript.matches) === JSON.stringify(["https://www.xiaohongshu.com/*"]), "Content match must be Xiaohongshu HTTPS only.");
check(contentScript.run_at === "document_start", "Content script must run at document_start.");
check(
  JSON.stringify(contentScript.js) === JSON.stringify([
    "src/shared/settings.js",
    "src/content/rules.js",
    "src/content/main.js"
  ]),
  "Content runtime layer order is incorrect."
);

check(zhMessages.extensionName.message === "纯净书：干净的小红书", "Chinese extension name is incorrect.");
check(enMessages.extensionName.message === "Pure Xiaohongshu", "English extension name is incorrect.");
for (const [locale, messages] of [["zh_CN", zhMessages], ["en", enMessages]]) {
  const characterCount = (value) => Array.from(value || "").length;
  check(characterCount(messages.extensionName.message) <= 75, `${locale} extension name must be at most 75 characters.`);
  check(characterCount(messages.extensionShortName.message) <= 12, `${locale} extension short name must be at most 12 characters.`);
  check(characterCount(messages.extensionDescription.message) <= 132, `${locale} extension description must be at most 132 characters.`);
}
check(packageJson.name === "pure-xiaohongshu", "Engineering package name is incorrect.");
check(packageJson.version === "1.0.0" && packageJson.private === true, "Package metadata is incorrect.");
check(packageJson.engines && packageJson.engines.node === ">=20", "Node engine must be >=20.");
check(!packageJson.dependencies && !packageJson.devDependencies, "Package must not have dependencies.");
for (const scriptName of ["verify", "test", "audit", "build", "icons", "store-assets", "store-kit", "audit:public", "public:snapshot", "package", "preview"]) {
  check(typeof packageJson.scripts[scriptName] === "string", `Missing npm script: ${scriptName}`);
}
check(await fileExists("scripts/build-icons.py"), "Deterministic icon build script is missing.");
check(await fileExists("scripts/build-store-kit.ps1"), "Chrome Web Store kit script is missing.");
check(await fileExists("scripts/audit-public-tree.mjs"), "Public tree audit script is missing.");
check(await fileExists("scripts/create-public-snapshot.ps1"), "Public snapshot script is missing.");

const settingsSource = await readText("src/shared/settings.js");
const settingsSandbox = {};
loadClassicScript(settingsSource, settingsSandbox);
const Settings = settingsSandbox.PureXHSSettings;
check(Boolean(Settings), "Shared settings contract did not initialize.");
check(Settings.SCHEMA_VERSION === 3, "Settings schemaVersion must be 3.");
check(JSON.stringify(Array.from(Settings.SETTING_KEYS)) === JSON.stringify(expectedSettingKeys), "Setting key order is incorrect.");
check(
  JSON.stringify(expectedSettingKeys.map((key) => Settings.DEFAULTS[key])) === JSON.stringify(expectedDefaults),
  "Default values are incorrect."
);
check(JSON.stringify(Array.from(Settings.UI_LANGUAGES)) === JSON.stringify(["zh", "en"]), "UI languages must be zh/en.");
check(JSON.stringify(Array.from(Settings.UI_THEMES)) === JSON.stringify(["light", "dark"]), "UI themes must be light/dark.");
check(Settings.DEFAULTS.uiTheme === "light", "Popup theme must default to light.");
check(Settings.LEGACY_KEYS.hideHomeFeed.includes("hideFeed"), "hideFeed migration is missing.");
check(Settings.LEGACY_KEYS.hideGlobalImages.includes("hideImages"), "hideImages migration is missing.");
check(
  JSON.stringify(Array.from(Settings.LEGACY_KEYS.hideMessagesSidebar)) === JSON.stringify(["hideNotificationEntry", "hideNotificationBadge"]),
  "Message legacy migration order is incorrect."
);

const rulesSource = await readText("src/content/rules.js");
const rulesSandbox = {};
loadClassicScript(rulesSource, rulesSandbox);
const rules = Array.from(rulesSandbox.PureXHSRuleRegistry.RULES);
check(JSON.stringify(rules.map((rule) => rule.key)) === JSON.stringify(expectedSettingKeys), "Rule order must match setting order.");
check(new Set(rules.map((rule) => rule.styleId)).size === 11, "Rule style IDs must be unique.");
check(rules.every((rule) => rule.styleId.startsWith("pure-xhs-")), "Rule style IDs must use pure-xhs prefix.");

const ruleMap = Object.fromEntries(rules.map((rule) => [rule.key, rule.cssText]));
check(
  [".feeds-container#exploreFeeds", ".feeds-container", ".reds-sticky-box", ".channel-container"]
    .every((selector) => ruleMap.hideHomeFeed.includes(selector)),
  "Homepage cleanup selector coverage is incomplete."
);
check(
  ["img", "picture", "video", "[style*=\"background-image\"]"]
    .every((selector) => ruleMap.hideGlobalImages.includes(selector))
    && ruleMap.hideGlobalImages.includes("visibility: hidden")
    && !ruleMap.hideGlobalImages.includes("canvas")
    && !ruleMap.hideGlobalImages.includes("role=\"img\""),
  "Global image rule must preserve layout and exact media scope."
);
check(ruleMap.hideDiandianSidebar.includes("a[href^=\"/ai_chat\"]"), "Diandian selector is missing.");
check(ruleMap.hideRedVideoSidebar.includes("a[href^=\"/red_video\"]"), "RED video selector is missing.");
check(ruleMap.hideLiveSidebar.includes("a[href^=\"/livelist\"]"), "Live selector is missing.");
check(ruleMap.hideMessagesSidebar.includes("a[href^=\"/notification\"]"), "Messages selector is missing.");
check(
  ruleMap.hideAccountAvatar.includes(".side-bar .user.side-bar-component > div > a.link-wrapper > .reds-avatar")
    && ruleMap.hideAccountAvatar.includes("visibility: hidden")
    && !ruleMap.hideAccountAvatar.includes("display: none"),
  "Avatar rule must preserve the My click area with visibility hidden."
);
check(ruleMap.hideSearchDiscovery.includes("#search-input::placeholder") && ruleMap.hideSearchDiscovery.includes("#search-input-in-feeds::placeholder"), "Discovery placeholder selectors are missing.");
check(
  [".ai-dropdown-panel .suggestion-section", ".sug-box"]
    .every((selector) => ruleMap.hideSuggestedSearches.includes(selector)),
  "Suggestion selector coverage is incomplete."
);
check(
  [".ai-dropdown-panel .history-section", ".search-history", ".history-list"]
    .every((selector) => ruleMap.hideSearchHistory.includes(selector)),
  "History selector coverage is incomplete."
);
check(
  [
    ".ai-dropdown-panel .wendian-btn",
    ".search-region .wendian-btn",
    ".search-area .wendian-btn",
    ".search-area-in-header .wendian-btn",
    ".search-box-in-content .wendian-btn",
    ".input-box .wendian-btn"
  ].every((selector) => ruleMap.hideAskDiandian.includes(selector)),
  "Ask Diandian selector coverage is incomplete."
);

const mainSource = await readText("src/content/main.js");
check(mainSource.includes("chrome.storage.onChanged"), "Content runtime must listen to storage changes.");
check(mainSource.includes("pushState") && mainSource.includes("replaceState") && mainSource.includes("popstate"), "SPA navigation hooks are incomplete.");
check(mainSource.includes("requestAnimationFrame") && mainSource.includes("setTimeout(dispatchResizeSignal, 160)"), "Home feed layout repair timing is incomplete.");
check(!mainSource.includes("querySelectorAll(\"style\")"), "Runtime must not scan or remove unrelated styles.");

const popupHtml = await readText("src/popup/popup.html");
const popupCss = await readText("src/popup/popup.css");
const popupJs = await readText("src/popup/popup.js");
const popupButtons = [];
for (const match of popupHtml.matchAll(/<button\b([^>]*)>/g)) {
  const attributes = match[1];
  if (!/class="setting-switch"/.test(attributes)) {
    continue;
  }
  const setting = attributes.match(/data-setting="([^"]+)"/);
  const checked = attributes.match(/aria-checked="(true|false)"/);
  check(/role="switch"/.test(attributes), "Every setting button must have role=switch.");
  if (setting && checked) {
    popupButtons.push({ key: setting[1], checked: checked[1] === "true" });
  }
}
check(JSON.stringify(popupButtons.map((entry) => entry.key)) === JSON.stringify(expectedSettingKeys), "Popup must contain all 11 switches in contract order.");
check(JSON.stringify(popupButtons.map((entry) => entry.checked)) === JSON.stringify(expectedDefaults), "Static switch states must match defaults.");
check((popupHtml.match(/class="settings-group"/g) || []).length === 3, "Popup must contain three static groups.");
check((popupHtml.match(/id="language-toggle"/g) || []).length === 1, "Popup must contain one language toggle.");
check((popupHtml.match(/id="theme-toggle"/g) || []).length === 1, "Popup must contain one theme toggle.");
check(popupHtml.includes("https://github.com/BeiningYing/pure-xiaohongshu"), "Popup GitHub project link is missing.");
check(popupHtml.includes('<span class="version">V1.0.0</span>'), "Popup must display release version V1.0.0.");
check(popupHtml.includes('class="control-panel"') && popupHtml.includes('class="settings-content"'), "Popup must use one whole-document scroll structure.");
check(!popupHtml.includes("settings-scroll"), "Popup must scroll as one document instead of a fixed middle region.");
check(/class="support-card store-review-card"[^>]*disabled/.test(popupHtml), "Chrome Web Store review prompt must stay disabled until the listing is live.");
check(/class="support-card github-star-card"[^>]*href="https:\/\/github\.com\/BeiningYing\/pure-xiaohongshu"/.test(popupHtml), "Popup GitHub Star action must link directly to the open-source project.");
check(popupHtml.includes('data-copy-zh="在 GitHub 点亮 Star" data-copy-en="Star on GitHub"'), "Popup GitHub Star copy is incorrect.");
check(!popupJs.includes("innerHTML"), "Popup must not rebuild markup with innerHTML.");
check(popupJs.includes("requestAnimationFrame(() => void hydrate())"), "Popup hydration must start after static first paint.");
check(popupJs.includes("button.disabled = true") && popupJs.includes("state[key] = previousValue"), "Popup save must disable and roll back on error.");
check(popupJs.includes("document.startViewTransition") && popupJs.includes("button.getBoundingClientRect()") && popupJs.includes("Math.hypot"), "Popup theme change must reveal from the theme-button center with a safe fallback.");
check(popupCss.includes("width: 380px") && popupCss.includes("height: 540px"), "Popup must be fixed at 380x540.");
check(popupCss.includes("--accent: #ff2442") && popupCss.includes("--panel-radius: 16px"), "Popup color/radius tokens are incorrect.");
check(popupCss.includes('.app[data-theme="dark"]') && /\.app\s*\{[\s\S]*overflow-y: auto/.test(popupCss), "Popup dark theme or whole-document scrolling is missing.");
check(/\.app\s*\{[^}]*padding: 12px 14px 14px/.test(popupCss), "Popup canvas safe area is incorrect.");
check(!popupCss.includes("flex: 0 0 70px")
  && !/\.app-header\s*\{[^}]*(?:position:\s*(?:fixed|sticky))/.test(popupCss)
  && !/\.app-footer\s*\{[^}]*(?:position:\s*(?:fixed|sticky))/.test(popupCss), "Popup header/footer must stay in the whole-document scroll flow.");
check(/\.control-panel\s*\{[^}]*background: transparent/.test(popupCss), "Popup outer structure must not visually merge the setting groups.");
check(/\.settings-content\s*\{[^}]*display: grid;[^}]*gap: 10px;[^}]*padding: 10px 0/.test(popupCss), "Popup setting cards must have consistent vertical spacing.");
check(/\.settings-group\s*\{[^}]*overflow: hidden;[^}]*border: 1px solid var\(--line\);[^}]*border-radius: var\(--panel-radius\);[^}]*background: var\(--surface\)/.test(popupCss), "Each popup setting group must be an independent rounded card.");
check(/\.settings-group:hover,[\s\S]*\.settings-group:focus-within\s*\{[^}]*translateY\(-1px\)/.test(popupCss), "Popup setting cards must keep the restrained hover/focus lift.");
check(/\.app-header\s*\{[^}]*border-radius: var\(--panel-radius\)/.test(popupCss) && /\.app-footer\s*\{[^}]*border-radius: var\(--panel-radius\)/.test(popupCss), "Popup header and footer must remain rounded scrolling cards.");
check(/\.header-actions\s*\{[^}]*gap: 0/.test(popupCss), "Popup header action targets must align without a joined visual container.");
check(/\.header-action\s*\{[^}]*width: 44px;[^}]*height: 44px;[^}]*background: transparent/.test(popupCss), "Popup header actions must retain 44x44 accessible targets.");
check(/\.header-action::before\s*\{[^}]*inset: 5px;[^}]*border: 1px solid var\(--line\);[^}]*border-radius: 9px/.test(popupCss), "Popup header actions must render as independent 34x34 controls.");
check(!/\.header-actions\s*\{[^}]*(?:border|background):/.test(popupCss), "Popup header actions must not share a joined visual container.");
check(/\.app-footer\s*\{[^}]*min-height: 92px/.test(popupCss), "Popup footer must provide a readable information zone.");
check(/\.status\s*\{[^}]*font-size: 12px/.test(popupCss) && /\.version\s*\{[^}]*min-height: 24px;[^}]*font-size: 12px/.test(popupCss), "Popup status and version hierarchy is too small.");
check(/\.brand-icon\s*\{[^}]*width: 58px;[^}]*height: 30px;[^}]*object-fit: fill/.test(popupCss), "Popup wordmark must use the approved taller, narrower display box.");
check(/\.support-actions\s*\{[^}]*display: grid;[^}]*gap: 10px;[^}]*padding-top: 10px/.test(popupCss) && /\.store-review-card\s*\{[^}]*min-height: 82px/.test(popupCss) && /\.github-star-card\s*\{[^}]*min-height: 50px;[^}]*background: var\(--accent\)/.test(popupCss), "Popup support actions must preserve their approved hierarchy.");
check(/::view-transition-image-pair\(root\)\s*\{[^}]*isolation: auto/.test(popupCss)
  && /::view-transition-old\(root\),\s*::view-transition-new\(root\)\s*\{[^}]*animation: none/.test(popupCss)
  && /\.theme-reveal-clone\s*\{[^}]*position: fixed;[^}]*will-change: clip-path/.test(popupCss)
  && popupJs.includes("const THEME_REVEAL_DURATION = 608")
  && popupJs.includes('const THEME_REVEAL_EASING = "cubic-bezier(0.4, 0, 0.2, 1)"')
  && popupJs.includes("await transition.ready")
  && popupJs.includes('pseudoElement: "::view-transition-new(root)"')
  && popupJs.includes("app.getBoundingClientRect()")
  && popupJs.includes("activationEvent.clientX")
  && popupJs.includes("app.cloneNode(true)"), "Popup theme transition must use the button-origin, panel-bounded circular reveal contract.");
check(popupCss.includes("width: 44px") && popupCss.includes("height: 24px"), "Switch visual must be 44x24.");
check(popupCss.includes("prefers-reduced-motion: reduce"), "Reduced-motion support is missing.");
check(!popupCss.includes("linear-gradient") && !popupCss.includes("backdrop-filter"), "Decorative gradients or glass effects are forbidden.");

const publicProjectUrl = "https://github.com/BeiningYing/pure-xiaohongshu";
const listingZh = await readText("docs/store/LISTING_ZH_CN.md");
const listingEn = await readText("docs/store/LISTING_EN.md");
const reviewNotes = await readText("docs/store/REVIEW_NOTES.md");
const privacyDisclosure = await readText("docs/store/PRIVACY_DISCLOSURE.md");
for (const [label, documentText] of [
  ["Chinese store listing", listingZh],
  ["English store listing", listingEn],
  ["store reviewer notes", reviewNotes],
  ["store privacy disclosure", privacyDisclosure]
]) {
  check(documentText.includes(publicProjectUrl), `${label} must include the public open-source project link.`);
}
check(listingZh.includes("本来只想搜索特定内容") && listingZh.includes("误触 RED 短视频或直播"), "Chinese store listing must explain the search and profile attention-detour scenarios.");
check(listingEn.includes("search for something specific") && listingEn.includes("misclick sends you into RED videos or Live"), "English store listing must explain the search and profile attention-detour scenarios.");
const storeAssetBuilder = await readText("scripts/build-store-assets.py");
check(storeAssetBuilder.includes("github.com/BeiningYing/pure-xiaohongshu"), "Generated store artwork must display the public project path.");

const packageScript = await readFile(path.join(root, "scripts/package-extension.ps1"));
check(Array.from(packageScript).every((byte) => byte < 128), "package-extension.ps1 must be ASCII-only.");
check(packageScript.toString("ascii").includes('"pure-xiaohongshu-v$version.zip"'), "Package output naming is incorrect.");

for (const size of [16, 32, 48, 128]) {
  const relativePath = `icons/icon${size}.png`;
  if (!(await fileExists(relativePath))) {
    failures.push(`Missing icon asset: ${relativePath}`);
    continue;
  }

  const bytes = await readFile(path.join(root, relativePath));
  const hasPngHeader = bytes.length >= 24
    && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  check(hasPngHeader, `${relativePath} is not a PNG.`);
  if (hasPngHeader) {
    check(bytes.readUInt32BE(16) === size && bytes.readUInt32BE(20) === size, `${relativePath} must be ${size}x${size}.`);
  }
}

if (await fileExists("assets/brand/logo-popup.png")) {
  const bytes = await readFile(path.join(root, "assets/brand/logo-popup.png"));
  const hasPngHeader = bytes.length >= 24
    && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  check(hasPngHeader, "Popup wordmark is not a PNG.");
  if (hasPngHeader) {
    check(bytes.readUInt32BE(16) === 512 && bytes.readUInt32BE(20) === 192, "Popup wordmark must be 512x192.");
  }
}

if (failures.length > 0) {
  for (const failure of failures) {
    console.error(`FAIL: ${failure}`);
  }
  process.exitCode = 1;
} else {
  console.log(`Verified MV3 contract, ${expectedSettingKeys.length} settings, static popup, content lifecycle, and packaging policy.`);
}
