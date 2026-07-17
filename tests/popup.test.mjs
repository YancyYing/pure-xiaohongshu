import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const settingsSource = await readFile(path.join(root, "src/shared/settings.js"), "utf8");
const popupSource = await readFile(path.join(root, "src/popup/popup.js"), "utf8");
const popupHtml = await readFile(path.join(root, "src/popup/popup.html"), "utf8");
const popupCss = await readFile(path.join(root, "src/popup/popup.css"), "utf8");

const settingKeys = [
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

class FakeNode {
  constructor(dataset = {}) {
    this.dataset = dataset;
    this.attributes = new Map();
    this.listeners = new Map();
    this.disabled = false;
    this.textContent = "";
    this.lang = "";
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
  }

  getAttribute(name) {
    return this.attributes.get(name) ?? null;
  }

  removeAttribute(name) {
    this.attributes.delete(name);
  }

  addEventListener(type, listener) {
    this.listeners.set(type, listener);
  }

  click(event) {
    this.listeners.get("click")?.(event);
  }
}

function createPopupHarness({ withThemeReveal = false, withNativeThemeReveal = false } = {}) {
  const defaults = [true, false, true, true, true, true, true, true, true, true, true];
  const settingButtons = settingKeys.map((key, index) => {
    const button = new FakeNode({ setting: key });
    button.setAttribute("aria-checked", String(defaults[index]));
    return button;
  });
  const languageToggle = new FakeNode({ targetLanguage: "en" });
  const themeToggle = new FakeNode({ targetTheme: "dark" });
  const bilingualCopies = [
    { dataset: { copyZh: "中文标题", copyEn: "English title" }, primary: new FakeNode(), secondary: new FakeNode() }
  ];
  bilingualCopies[0].querySelector = (selector) => selector === ".copy-primary" ? bilingualCopies[0].primary : bilingualCopies[0].secondary;
  const singleCopies = [new FakeNode({ copyZh: "版本", copyEn: "Version" })];

  const app = new FakeNode();
  const status = new FakeNode();
  const statusText = new FakeNode();
  const documentElement = new FakeNode();
  const body = new FakeNode();
  const frames = [];
  const timers = [];
  const storageListeners = [];
  let failNextSet = false;
  const runtime = { lastError: null };
  const store = Object.fromEntries(settingKeys.map((key, index) => [key, defaults[index]]));
  Object.assign(store, { schemaVersion: 3, uiLanguage: "zh", uiTheme: "light" });
  let themeRevealClone = null;
  let themeRevealKeyframes = null;
  let themeRevealOptions = null;
  let finishThemeReveal = null;
  let nativeThemeRevealKeyframes = null;
  let nativeThemeRevealOptions = null;
  let finishNativeThemeReveal = null;
  let finishNativeTransition = null;

  if (withThemeReveal || withNativeThemeReveal) {
    themeToggle.getBoundingClientRect = () => ({ left: 300, top: 20, width: 44, height: 44 });
    app.getBoundingClientRect = () => ({ left: 0, top: 0, width: 380, height: 540 });
    app.scrollTop = 0;
  }

  if (withThemeReveal) {
    app.cloneNode = () => {
      const clone = new FakeNode({ ...app.dataset });
      clone.style = {};
      clone.classList = { add() {} };
      clone.querySelectorAll = () => [];
      clone.animate = (keyframes, options) => {
        themeRevealKeyframes = keyframes;
        themeRevealOptions = options;
        return {
          finished: new Promise((resolve) => {
            finishThemeReveal = resolve;
          })
        };
      };
      clone.remove = () => {
        clone.removed = true;
      };
      return clone;
    };
    body.appendChild = (clone) => {
      themeRevealClone = clone;
      return clone;
    };
  }

  const document = {
    body,
    documentElement,
    getElementById(id) {
      return {
        app,
        status,
        "status-text": statusText,
        "language-toggle": languageToggle,
        "theme-toggle": themeToggle
      }[id];
    },
    querySelectorAll(selector) {
      if (selector === ".setting-switch") return settingButtons;
      if (selector === ".bilingual-copy") return bilingualCopies;
      if (selector === ".single-copy") return singleCopies;
      return [];
    }
  };

  if (withNativeThemeReveal) {
    document.startViewTransition = (update) => {
      update();
      return {
        ready: Promise.resolve(),
        finished: new Promise((resolve) => {
          finishNativeTransition = resolve;
        })
      };
    };
    documentElement.animate = (keyframes, options) => {
      nativeThemeRevealKeyframes = keyframes;
      nativeThemeRevealOptions = options;
      return {
        finished: new Promise((resolve) => {
          finishNativeThemeReveal = resolve;
        })
      };
    };
  }

  const sandbox = {
    document,
    requestAnimationFrame(callback) {
      frames.push(callback);
    },
    setTimeout(callback, delay) {
      timers.push({ callback, delay });
      return timers.length;
    },
    clearTimeout() {},
    chrome: {
      runtime,
      storage: {
        sync: {
          get(_keys, callback) {
            callback({ ...store });
          },
          set(patch, callback) {
            if (failNextSet) {
              failNextSet = false;
              runtime.lastError = { message: "write failed" };
              callback();
              runtime.lastError = null;
              return;
            }
            Object.assign(store, patch);
            callback();
          },
          remove(_keys, callback) {
            callback();
          }
        },
        onChanged: {
          addListener(listener) {
            storageListeners.push(listener);
          }
        }
      }
    }
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(settingsSource, sandbox);
  vm.runInNewContext(popupSource, sandbox);

  return {
    sandbox,
    frames,
    timers,
    store,
    app,
    status,
    statusText,
    settingButtons,
    languageToggle,
    themeToggle,
    bilingualCopies,
    singleCopies,
    getThemeReveal() {
      return {
        clone: themeRevealClone,
        keyframes: themeRevealKeyframes,
        options: themeRevealOptions
      };
    },
    finishThemeReveal() {
      finishThemeReveal?.();
    },
    getNativeThemeReveal() {
      return {
        keyframes: nativeThemeRevealKeyframes,
        options: nativeThemeRevealOptions
      };
    },
    finishNativeThemeReveal() {
      finishNativeThemeReveal?.();
      finishNativeTransition?.();
    },
    failNextSave() {
      failNextSet = true;
    }
  };
}

async function flushPromises() {
  await new Promise((resolve) => setImmediate(resolve));
}

test("popup ships one scrolling document with three rounded setting cards", () => {
  const brandIconMarkup = popupHtml.match(/<img class="brand-icon"[^>]*>/)?.[0] ?? "";
  assert.equal((popupHtml.match(/role="switch"/g) || []).length, 11);
  assert.equal((popupHtml.match(/class="settings-group"/g) || []).length, 3);
  assert.equal((popupHtml.match(/id="language-toggle"/g) || []).length, 1);
  assert.equal((popupHtml.match(/id="theme-toggle"/g) || []).length, 1);
  assert.match(popupHtml, /纯净书：干净的小红书/);
  assert.match(popupHtml, /Pure Xiaohongshu/);
  assert.match(popupHtml, /<span class="version">V1\.0\.0<\/span>/);
  assert.match(popupHtml, /https:\/\/github\.com\/BeiningYing\/pure-xiaohongshu/);
  assert.match(popupHtml, /class="control-panel"/);
  assert.match(popupHtml, /class="settings-content"/);
  assert.match(popupHtml, /class="support-actions"/);
  assert.match(popupHtml, /class="support-card store-review-card"[^>]*disabled/);
  assert.match(popupHtml, /class="support-card github-star-card"[^>]*href="https:\/\/github\.com\/BeiningYing\/pure-xiaohongshu"/);
  assert.doesNotMatch(popupHtml, /settings-scroll/);
  assert.match(popupCss, /width: 380px/);
  assert.match(popupCss, /height: 540px/);
  assert.match(popupCss, /--accent: #ff2442/);
  assert.doesNotMatch(popupCss, /--accent-text/);
  assert.match(brandIconMarkup, /src="\.\.\/\.\.\/assets\/brand\/logo-popup\.png"/);
  assert.match(brandIconMarkup, /width="58"/);
  assert.match(brandIconMarkup, /height="30"/);
  assert.match(popupCss, /\.brand-icon\s*\{[^}]*width: 58px;[^}]*height: 30px;[^}]*object-fit: fill/);
  assert.doesNotMatch(brandIconMarkup, /icon(?:48|128)\.png/);
  assert.doesNotMatch(popupHtml, /<span class="brand-icon"/);
  assert.match(popupCss, /\.header-actions\s*\{/);
  assert.match(popupCss, /\.header-actions\s*\{[^}]*gap: 0/);
  assert.match(popupCss, /\.header-action\s*\{[^}]*width: 44px;[^}]*height: 44px;[^}]*background: transparent/);
  assert.match(popupCss, /\.header-action::before\s*\{[^}]*inset: 5px;[^}]*border: 1px solid var\(--line\);[^}]*border-radius: 9px/);
  assert.doesNotMatch(popupCss, /\.header-actions\s*\{[^}]*(?:border|background):/);
  assert.match(popupCss, /\.app\[data-theme="dark"\]\s*\{/);
  assert.match(popupCss, /\.app\s*\{[\s\S]*overflow-y: auto/);
  assert.match(popupCss, /\.app\s*\{[^}]*padding: 12px 14px 14px/);
  assert.match(popupCss, /\.control-panel\s*\{[^}]*background: transparent/);
  assert.match(popupCss, /\.settings-content\s*\{[^}]*display: grid;[^}]*gap: 10px;[^}]*padding: 10px 0/);
  assert.match(popupCss, /\.settings-group\s*\{[^}]*overflow: hidden;[^}]*border: 1px solid var\(--line\);[^}]*border-radius: var\(--panel-radius\);[^}]*background: var\(--surface\)/);
  assert.match(popupCss, /\.settings-group:hover,[\s\S]*\.settings-group:focus-within\s*\{[^}]*translateY\(-1px\)/);
  assert.match(popupCss, /\.app-header\s*\{[^}]*border-radius: var\(--panel-radius\)/);
  assert.match(popupCss, /\.app-footer\s*\{[^}]*border-radius: var\(--panel-radius\)/);
  assert.doesNotMatch(popupCss, /flex: 0 0 70px/);
  assert.match(popupCss, /\.app-footer\s*\{[^}]*min-height: 92px/);
  assert.match(popupCss, /\.status\s*\{[^}]*font-size: 12px/);
  assert.match(popupCss, /\.version\s*\{[^}]*min-height: 24px;[^}]*font-size: 12px/);
  assert.match(popupCss, /\.support-actions\s*\{[^}]*display: grid;[^}]*gap: 10px;[^}]*padding-top: 10px/);
  assert.match(popupCss, /\.store-review-card\s*\{[^}]*min-height: 82px/);
  assert.match(popupCss, /\.github-star-card\s*\{[^}]*min-height: 50px;[^}]*background: var\(--accent\)/);
  assert.match(popupHtml, /data-copy-zh="在 GitHub 点亮 Star" data-copy-en="Star on GitHub"/);
  assert.match(popupCss, /::view-transition-image-pair\(root\)\s*\{[^}]*isolation: auto/);
  assert.match(popupCss, /::view-transition-old\(root\),\s*::view-transition-new\(root\)\s*\{[^}]*animation: none/);
  assert.match(popupCss, /\.theme-reveal-clone\s*\{[^}]*position: fixed;[^}]*will-change: clip-path/);
  assert.match(popupSource, /document\.startViewTransition/);
  assert.match(popupSource, /await transition\.ready/);
  assert.match(popupSource, /pseudoElement: "::view-transition-new\(root\)"/);
  assert.match(popupSource, /const THEME_REVEAL_EASING = "cubic-bezier\(0\.4, 0, 0\.2, 1\)"/);
  assert.match(popupSource, /app\.cloneNode\(true\)/);
  assert.match(popupSource, /clone\.animate\(\[/);
  assert.match(popupSource, /await animation\.finished/);
  assert.match(popupSource, /button\.getBoundingClientRect\(\)/);
  assert.match(popupSource, /Math\.hypot/);
  assert.doesNotMatch(popupSource, /innerHTML/);
});

test("failed optimistic switch save disables, then rolls back and reports error", async () => {
  const harness = createPopupHarness();
  harness.frames.shift()();
  await flushPromises();

  const button = harness.settingButtons[0];
  assert.equal(button.getAttribute("aria-checked"), "true");
  harness.failNextSave();
  button.click();

  assert.equal(button.disabled, true);
  assert.equal(button.getAttribute("aria-checked"), "false", "optimistic state should paint immediately");
  await flushPromises();

  assert.equal(button.disabled, false);
  assert.equal(button.getAttribute("aria-checked"), "true", "failed save must roll back");
  assert.equal(harness.status.dataset.tone, "error");
  assert.match(harness.statusText.textContent, /保存失败/);
});

test("single globe button toggles bilingual hierarchy both ways and persists", async () => {
  const harness = createPopupHarness();
  harness.frames.shift()();
  await flushPromises();

  const copy = harness.bilingualCopies[0];
  assert.equal(copy.primary.textContent, "中文标题");
  assert.equal(harness.languageToggle.dataset.targetLanguage, "en");
  harness.languageToggle.click();

  assert.equal(copy.primary.textContent, "English title");
  assert.equal(copy.secondary.textContent, "中文标题");
  assert.equal(harness.app.dataset.language, "en");
  assert.equal(harness.languageToggle.dataset.targetLanguage, "zh");
  assert.equal(harness.languageToggle.getAttribute("aria-label"), "Switch to Chinese");
  await flushPromises();
  assert.equal(harness.store.uiLanguage, "en");

  harness.languageToggle.click();
  assert.equal(copy.primary.textContent, "中文标题");
  assert.equal(harness.app.dataset.language, "zh");
  await flushPromises();
  assert.equal(harness.store.uiLanguage, "zh");
});

test("moon button toggles the popup theme without changing cleanup settings", async () => {
  const harness = createPopupHarness();
  harness.frames.shift()();
  await flushPromises();

  assert.equal(harness.app.dataset.theme, "light");
  assert.equal(harness.themeToggle.dataset.targetTheme, "dark");
  harness.themeToggle.click();

  assert.equal(harness.app.dataset.theme, "dark");
  assert.equal(harness.themeToggle.dataset.targetTheme, "light");
  assert.equal(harness.themeToggle.getAttribute("aria-label"), "切换到浅色模式");
  await flushPromises();
  assert.equal(harness.store.uiTheme, "dark");
  assert.equal(harness.settingButtons[0].getAttribute("aria-checked"), "true");
});

test("theme fallback reveals the next theme from the button center before persisting", async () => {
  const harness = createPopupHarness({ withThemeReveal: true });
  harness.frames.shift()();
  await flushPromises();

  harness.themeToggle.click();
  await flushPromises();
  const reveal = harness.getThemeReveal();
  assert.equal(harness.app.dataset.theme, "light", "the old theme remains below the expanding mask");
  assert.equal(reveal.clone.dataset.theme, "dark");
  assert.equal(harness.themeToggle.disabled, true);
  assert.equal(harness.store.uiTheme, "light", "storage waits for the visual transition");
  assert.equal(reveal.keyframes[0].clipPath, "circle(0 at 322px 42px)");
  assert.match(reveal.keyframes[1].clipPath, /^circle\(\d+px at 322px 42px\)$/);
  assert.equal(reveal.options.duration, 608);
  assert.equal(reveal.options.easing, "cubic-bezier(0.4, 0, 0.2, 1)");

  harness.finishThemeReveal();
  await flushPromises();
  assert.equal(harness.app.dataset.theme, "dark");
  assert.equal(harness.store.uiTheme, "dark");
  assert.equal(harness.themeToggle.disabled, false);
  assert.equal(reveal.clone.removed, true);
});

test("theme reveal starts at the actual pointer position inside the theme button", async () => {
  const harness = createPopupHarness({ withThemeReveal: true });
  harness.frames.shift()();
  await flushPromises();

  harness.themeToggle.click({ detail: 1, clientX: 308, clientY: 34 });
  await flushPromises();
  const reveal = harness.getThemeReveal();
  assert.equal(reveal.keyframes[0].clipPath, "circle(0 at 308px 34px)");
  assert.match(reveal.keyframes[1].clipPath, /^circle\(\d+px at 308px 34px\)$/);

  harness.finishThemeReveal();
  await flushPromises();
});

test("native theme reveal targets the new root snapshot with panel-bounded geometry", async () => {
  const harness = createPopupHarness({ withNativeThemeReveal: true });
  harness.frames.shift()();
  await flushPromises();

  harness.themeToggle.click({ detail: 1, clientX: 310, clientY: 36 });
  await flushPromises();
  const reveal = harness.getNativeThemeReveal();
  assert.equal(reveal.keyframes[0].clipPath, "circle(0 at 310px 36px)");
  assert.equal(reveal.keyframes[1].clipPath, "circle(594px at 310px 36px)");
  assert.equal(reveal.options.duration, 608);
  assert.equal(reveal.options.easing, "cubic-bezier(0.4, 0, 0.2, 1)");
  assert.equal(reveal.options.pseudoElement, "::view-transition-new(root)");

  harness.finishNativeThemeReveal();
  await flushPromises();
  assert.equal(harness.store.uiTheme, "dark");
});
