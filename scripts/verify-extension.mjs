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
  "hideMessagesSidebar", "hideMessageBadge",
  "hideAccountAvatar",
  "hideSearchDiscovery",
  "hideSuggestedSearches",
  "hideSearchHistory",
  "hideAskDiandian"
];

const expectedDefaults = [true, false, true, true, true, true, false, true, true, true, true, true];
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
check(manifest.version === "1.1.0", "Manifest version must be 1.1.0.");
check(manifest.background?.service_worker === "src/tour-launcher.js", "The toolbar handoff worker is missing.");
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
    "src/content/guide.js",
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
check(packageJson.version === manifest.version && packageJson.private === true, "Package metadata is incorrect.");
check(packageJson.engines && packageJson.engines.node === ">=20", "Node engine must be >=20.");
check(!packageJson.dependencies && !packageJson.devDependencies, "Package must not have dependencies.");
for (const scriptName of ["verify", "test", "audit", "build", "package"]) {
  check(typeof packageJson.scripts[scriptName] === "string", `Missing npm script: ${scriptName}`);
}

const settingsSource = await readText("src/shared/settings.js");
const settingsSandbox = {};
loadClassicScript(settingsSource, settingsSandbox);
const Settings = settingsSandbox.PureXHSSettings;
check(Boolean(Settings), "Shared settings contract did not initialize.");
check(Settings.SCHEMA_VERSION === 4, "Settings schemaVersion must be 4.");
check(JSON.stringify(Array.from(Settings.SETTING_KEYS)) === JSON.stringify(expectedSettingKeys), "Setting key order is incorrect.");
check(
  JSON.stringify(expectedSettingKeys.map((key) => Settings.DEFAULTS[key])) === JSON.stringify(expectedDefaults),
  "Default values are incorrect."
);
check(JSON.stringify(Array.from(Settings.UI_LANGUAGES)) === JSON.stringify(["zh", "en"]), "UI languages must be zh/en.");
check(JSON.stringify(Array.from(Settings.UI_THEMES)) === JSON.stringify(["light", "dark"]), "UI themes must be light/dark.");
check(Settings.DEFAULTS.uiTheme === "light", "Popup theme must default to light.");
check(Settings.MODE_KEYS.join(",") === "searchOnly,textOnly" && Settings.MODE_KEYS.every(key => Settings.DEFAULTS[key] === false), "The two new modes must be opt-in.");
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
check(new Set(rules.map((rule) => rule.styleId)).size === expectedSettingKeys.length, "Rule style IDs must be unique.");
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
for (const [key, route] of Object.entries({
  hideDiandianSidebar: "/ai_chat",
  hideRedVideoSidebar: "/red_video",
  hideLiveSidebar: "/livelist",
  hideMessagesSidebar: "/notification"
})) {
  check(ruleMap[key].includes(`[href="${route}"]`) && ruleMap[key].includes(`[href^="${route}?"]`)
    && ruleMap[key].includes(".popover-container:has("), `Missing sidebar row or link for ${route}.`);
}
check(
  ruleMap.hideAccountAvatar.includes(".side-bar .user.side-bar-component > div > a.link-wrapper > .reds-avatar")
    && ruleMap.hideAccountAvatar.includes("visibility: hidden")
    && !ruleMap.hideAccountAvatar.includes("display: none"),
  "Avatar rule must preserve the My click area with visibility hidden."
);
check(ruleMap.hideSearchDiscovery.includes("#search-input::placeholder") && ruleMap.hideSearchDiscovery.includes("#search-input-ai::placeholder") && ruleMap.hideSearchDiscovery.includes("#search-input-in-feeds::placeholder"), "Discovery placeholder selectors are missing.");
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
    ".input-box .wendian-btn",
    ".ai-feeds-page > .search-layout-wrapper #ask_diandian",
    ".ai-feeds-page > .search-layout-wrapper ~ .ai-chat-section-divider",
    ".ai-feeds-page > .search-layout-wrapper ~ .ai-chat-section {"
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
// The existing home-feed preference now shares one layout control with
// searchOnly. Keep the twelve storage/rule keys and eleven independent switches.
const switchKeys = expectedSettingKeys.filter(key => key !== "hideHomeFeed");
check(JSON.stringify(popupButtons.map(entry => entry.key)) === JSON.stringify(switchKeys), "Popup must contain eleven switches in contract order.");
check(popupButtons.every(entry => entry.checked === Settings.DEFAULTS[entry.key]), "Static switch states must match defaults.");
const homeOptions = [...popupHtml.matchAll(/<input type="radio" name="searchOnly" value="([^"]+)"([^>]*)>/g)];
check(homeOptions.map(option => option[1]).join(",") === "off,hide,on", "Home page must offer Original, Hide feed and Search only in order.");
check(homeOptions.filter(option => /\bchecked\b/.test(option[2])).map(option => option[1]).join(",") === "hide", "Home page must default to Hide feed.");
check((popupHtml.match(/class="settings-group"/g) || []).length === 3, "Popup must contain three static groups.");
check((popupHtml.match(/id="language-toggle"/g) || []).length === 1, "Popup must contain one language toggle.");
check((popupHtml.match(/id="theme-toggle"/g) || []).length === 1, "Popup must contain one theme toggle.");
check(popupHtml.includes("https://github.com/YancyYing/pure-xiaohongshu"), "Popup GitHub project link is missing.");
check(popupHtml.includes(`<span class="version">V${manifest.version}</span>`), "Popup and manifest versions must agree.");
check(popupHtml.includes('class="control-panel"') && popupHtml.includes('class="settings-content"'), "Popup must use one whole-document scroll structure.");
check(!popupHtml.includes("settings-scroll"), "Popup must scroll as one document instead of a fixed middle region.");
check(popupHtml.includes('class="support-card store-review-card" href="https://chromewebstore.google.com/detail/纯净书：干净的小红书/niaamlnjbbpjhggoldgfjbcfjkjmaakf/reviews"'), "Review link must use the published Chrome Web Store item.");
check(/class="support-card github-star-card"[^>]*href="https:\/\/github\.com\/YancyYing\/pure-xiaohongshu"/.test(popupHtml), "Popup GitHub Star action must link directly to the open-source project.");
check(popupHtml.includes('data-copy-zh="在 GitHub 点亮 Star" data-copy-en="Star on GitHub"'), "Popup GitHub Star copy is incorrect.");
check(!popupJs.includes("innerHTML"), "Popup must not rebuild markup with innerHTML.");
check(popupJs.includes("requestAnimationFrame(load)") && popupJs.includes("resolve(hydrate())"), "Popup hydration must start after static first paint.");
check(popupJs.includes('control.setAttribute("aria-busy", "true")') && popupJs.includes("state[key] = savedValue"), "Cleanup switches must report pending saves and restore the last saved value on failure.");
check(/\.setting-switch\s*\{[^}]*width: 100%;[^}]*min-height: 60px/.test(popupCss), "The entire setting row must be clickable.");
check(popupJs.includes("shouldReduceMotion()") && popupJs.includes("button.getBoundingClientRect()") && popupJs.includes("Math.hypot"), "Theme reveal must support button-centered keyboard activation and reduced motion.");
check(popupCss.includes("width: 380px") && popupCss.includes("height: 540px"), "Popup must be fixed at 380x540.");
check(popupCss.includes("--accent: #ff2442") && popupCss.includes("--panel-radius: 16px"), "Popup color/radius tokens are incorrect.");
check(popupCss.includes('.app[data-theme="dark"]') && /\.app\s*\{[\s\S]*overflow-y: auto/.test(popupCss), "Popup dark theme or whole-document scrolling is missing.");
check(/\.app\s*\{[^}]*padding: 12px 14px 14px/.test(popupCss), "Popup canvas safe area is incorrect.");
check(!popupCss.includes("flex: 0 0 70px")
  && !/\.app-header\s*\{[^}]*(?:position:\s*(?:fixed|sticky))/.test(popupCss)
  && !/\.app-footer\s*\{[^}]*(?:position:\s*(?:fixed|sticky))/.test(popupCss), "Popup header/footer must stay in the whole-document scroll flow.");
check(/\.control-panel\s*\{[^}]*background: transparent/.test(popupCss), "Popup outer structure must not visually merge the setting groups.");
check(/\.settings-content\s*\{[^}]*display: grid;[^}]*gap: 16px;[^}]*padding: 14px 0 16px/.test(popupCss), "Popup setting cards must have consistent vertical spacing.");
check(/\.settings-group\s*\{[^}]*overflow: hidden;[^}]*border: 1px solid var\(--line\);[^}]*border-radius: var\(--panel-radius\);[^}]*background: var\(--surface\)/.test(popupCss), "Each popup setting group must be an independent rounded card.");
check(!/\.settings-group:(?:hover|has\(:focus-visible\))/.test(popupCss), "Setting cards must stay still while rows receive focus.");
check(/\.app-header\s*\{[^}]*border-radius: var\(--panel-radius\)/.test(popupCss) && /\.app-footer\s*\{[^}]*border-radius: var\(--panel-radius\)/.test(popupCss), "Popup header and footer must remain rounded scrolling cards.");
check(/\.header-actions\s*\{[^}]*gap: 0/.test(popupCss), "Popup header action targets must align without a joined visual container.");
check(/\.header-action\s*\{[^}]*width: 44px;[^}]*height: 44px;[^}]*background: transparent/.test(popupCss), "Popup header actions must retain 44x44 accessible targets.");
check(/\.header-action::before\s*\{[^}]*inset: 5px;[^}]*border: 1px solid var\(--line\);[^}]*border-radius: 9px/.test(popupCss), "Popup header actions must render as independent 34x34 controls.");
check(!/\.header-actions\s*\{[^}]*(?:border|background):/.test(popupCss), "Popup header actions must not share a joined visual container.");
check(/\.app-footer\s*\{[^}]*min-height: 92px/.test(popupCss), "Popup footer must provide a readable information zone.");
check(/\.status\s*\{[^}]*font-size: 12px/.test(popupCss) && /\.version\s*\{[^}]*min-height: 24px;[^}]*font-size: 12px/.test(popupCss), "Popup status and version hierarchy is too small.");
check(/\.brand-icon\s*\{[^}]*flex: none;[^}]*border-radius: 999px;[^}]*background-color: var\(--accent\)/.test(popupCss), "Popup wordmark must keep a fixed, solid capsule across languages.");
check(/\.support-actions\s*\{[^}]*display: grid;[^}]*gap: 10px;[^}]*padding-top: 10px/.test(popupCss) && /\.store-review-card\s*\{[^}]*min-height: 82px/.test(popupCss) && /\.github-star-card\s*\{[^}]*min-height: 50px;[^}]*background: var\(--action\)/.test(popupCss), "Popup support actions must preserve their approved hierarchy.");
check(/\.theme-reveal-clone\s*\{[^}]*pointer-events: none;[^}]*mask-image: radial-gradient/.test(popupCss)
  && popupCss.includes("@property --theme-radius")
  && popupJs.includes("clone.inert = true")
  && popupJs.includes("app.getBoundingClientRect()")
  && popupJs.includes("activationEvent.clientX")
  && popupJs.includes("animation.cancel()")
  && !popupJs.includes("startViewTransition"), "Theme reveal must animate a non-interactive layer and allow interruption.");
check(popupCss.includes("width: 44px") && popupCss.includes("height: 24px"), "Switch visual must be 44x24.");
check(popupCss.includes("prefers-reduced-motion: reduce"), "Reduced-motion support is missing.");
check(!popupCss.includes("linear-gradient") && !popupCss.includes("backdrop-filter"), "Decorative gradients or glass effects are forbidden.");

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
    const size = popupHtml.match(/<svg class="brand-icon"[^>]*width="(\d+)" height="(\d+)"/);
    check((popupHtml.match(/<image href="\.\.\/\.\.\/assets\/brand\/logo-popup\.png" width="512" height="192"/g) || []).length === 3,
      "The three popup glyphs must use the packaged artwork.");
    const cssSize = popupCss.match(/\.brand-icon\s*\{[^}]*?width:\s*(\d+)px;\s*height:\s*(\d+)px;/);
    check(size && cssSize && size[1] === cssSize[1] && size[2] === cssSize[2],
      "Popup logo dimensions must agree in CSS and HTML.");
  }
}

if (failures.length > 0) {
  for (const failure of failures) {
    console.error(`FAIL: ${failure}`);
  }
  process.exitCode = 1;
} else {
  console.log(`Verified MV3 contract, ${expectedSettingKeys.length} rules, ${switchKeys.length} switches, three home layouts, content lifecycle, and packaging policy.`);
}
