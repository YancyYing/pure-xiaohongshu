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
  "hideMessagesSidebar", "hideMessageBadge",
  "hideAccountAvatar",
  "hideSearchDiscovery",
  "hideSuggestedSearches",
  "hideSearchHistory",
  "hideAskDiandian"
];
const switchKeys = settingKeys.filter(key => key !== "hideHomeFeed");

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

  after(node) {
    node.previousElementSibling = this;
  }

  click(event) {
    if (!this.disabled) this.listeners.get("click")?.(event);
  }
}

function createPopupHarness({ withThemeReveal = false, withTour = false } = {}) {
  const defaults = [true, false, true, true, true, true, false, true, true, true, true, true];
  const settingButtons = switchKeys.map(key => {
    const button = new FakeNode({ setting: key });
    button.setAttribute("aria-checked", String(defaults[settingKeys.indexOf(key)]));
    return button;
  });
  const modeNotes = { "textOnly-note": new FakeNode() };
  const modeInputs = [...popupHtml.matchAll(/<input type="radio" name="([^"]+)" value="([^"]+)"([^>]*)>/g)]
    .map(([, name, value, attrs]) => {
      const input = new FakeNode();
      Object.assign(input, { name, value, checked: attrs.includes("checked") });
      const hint = attrs.match(/aria-describedby="([^"]+)"/)?.[1];
      if (hint) {
        input.setAttribute("aria-describedby", hint);
        modeNotes[hint] = new FakeNode();
      }
      return input;
    });
  const languageToggle = new FakeNode({ targetLanguage: "en" });
  const themeToggle = new FakeNode({ targetTheme: "dark" });
  const bilingualCopies = [
    { dataset: { copyZh: "中文标题", copyEn: "English title" }, primary: new FakeNode(), secondary: new FakeNode() }
  ];
  bilingualCopies[0].querySelector = (selector) => selector === ".copy-primary" ? bilingualCopies[0].primary : bilingualCopies[0].secondary;
  const singleCopies = [new FakeNode({ copyZh: "版本", copyEn: "Version" })];

  const app = new FakeNode();
  const guideNodes = {};
  const groupToggles = [];
  const previews = [];
  if (withTour) {
    for (const [, id] of popupHtml.matchAll(/id="((?:guide|tour)-[\w-]+)"/g)) guideNodes[id] = new FakeNode();
    for (const [, groupToggle] of popupHtml.matchAll(/data-group-toggle="(\w+)"/g)) {
      groupToggles.push(new FakeNode({ groupToggle }));
    }
    const controls = [...Object.values(guideNodes), ...groupToggles, ...modeInputs];
    for (const control of controls) {
      control.focus = () => {};
      control.getBoundingClientRect = () => ({ top: 90, height: 34 });
    }
    app.querySelectorAll = selector => selector === "[data-tour-target]"
      ? controls.filter(control => control.getAttribute("data-tour-target") !== null) : [];
    app.querySelector = selector => app.querySelectorAll(selector)[0];
  }
  const status = new FakeNode();
  const statusText = new FakeNode();
  status.getBoundingClientRect = () => ({ top: 720, bottom: 744 });
  app.getBoundingClientRect = () => ({ top: 0, bottom: 540 });
  const header = new FakeNode();
  const preferenceError = new FakeNode();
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

  if (withThemeReveal) {
    themeToggle.getBoundingClientRect = () => ({ left: 300, top: 20, width: 44, height: 44 });
    app.getBoundingClientRect = () => ({ left: 0, top: 0, width: 380, height: 540, bottom: 540 });
    app.scrollTop = 0;
    app.cloneNode = () => {
      const clone = new FakeNode({ ...app.dataset });
      clone.style = { setProperty(key, value) { this[key] = value; } };
      clone.classList = { add() {} };
      clone.querySelectorAll = () => [];
      clone.animate = (keyframes, options) => {
        themeRevealKeyframes = keyframes;
        themeRevealOptions = options;
        let cancel;
        const finished = new Promise((resolve, reject) => {
          finishThemeReveal = resolve;
          cancel = () => reject(new Error("Animation canceled"));
        });
        return { finished, cancel };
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
    addEventListener() {},
    getElementById(id) {
      return {
        ...modeNotes,
        ...guideNodes,
        app,
        status,
        "status-text": statusText,
        "app-header": header,
        "preference-error": preferenceError,
        "language-toggle": languageToggle,
        "theme-toggle": themeToggle
      }[id];
    },
    querySelectorAll(selector) {
      if (selector === ".setting-switch") return settingButtons;
      if (selector === "[data-group-toggle]") return groupToggles;
      if (selector === ".mode-options input") return modeInputs;
      if (selector === ".bilingual-copy") return bilingualCopies;
      if (selector === ".single-copy") return singleCopies;
      return [];
    }
  };

  const sandbox = {
    document,
    addEventListener() {},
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
  if (withTour) {
    const port = {
      postMessage(message) { previews.push(structuredClone(message)); },
      onMessage: { addListener(callback) { queueMicrotask(() => callback({ ready: true, live: true })); } },
      onDisconnect: { addListener() {} },
      disconnect() { port.closed = true; }
    };
    sandbox.chrome.tabs = { query: async () => [{ id: 7 }], connect: () => port };
    sandbox.chrome.storage.local = { set: async () => {} };
  }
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
    header,
    preferenceError,
    settingButtons,
    guideNodes,
    groupToggles,
    previews,
    diandian: settingButtons.find(button => button.dataset.setting === "hideDiandianSidebar"),
    modeInputs,
    modeNotes,
    selectMode(name, value) {
      const input = modeInputs.find(option => option.name === name && option.value === value);
      for (const option of modeInputs) if (option.name === name) option.checked = option === input;
      input.listeners.get("change")();
      return input;
    },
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
    syncChange(key, newValue) {
      for (const listener of storageListeners) {
        listener({ [key]: { newValue } }, "sync");
      }
    },
    failNextSave() {
      failNextSet = true;
    }
  };
}

async function flushPromises() {
  await new Promise((resolve) => setImmediate(resolve));
}

test("popup presents the brand once with three independently fitted glyphs and a bilingual title", () => {
  const heading = popupHtml.match(/<h1 class="brand-lockup" id="product-title">[\s\S]*?<\/h1>/)?.[0] ?? "";
  const logo = heading.match(/<svg class="brand-icon"[^>]*>/)?.[0] ?? "";
  assert.equal(heading.match(/<image href="\.\.\/\.\.\/assets\/brand\/logo-popup\.png"/g)?.length, 3);
  assert.match(logo, /role="img" aria-label="纯净书"/);
  assert.match(logo, /width="74" height="35"/);
  assert.doesNotMatch(logo, /aria-hidden="true"/);
  assert.match(heading, /data-copy-zh="干净的小红书" data-copy-en="Pure Xiaohongshu"/);
  assert.equal(heading.match(/纯净书/g)?.length, 1);
  assert.match(popupCss, /\.brand-icon\s*\{[^}]*width: 74px;[^}]*height: 35px;[^}]*flex: none;/);
  assert.match(popupCss, /\.brand-copy \.copy-primary\s*\{[^}]*color: var\(--ink\)/);
  assert.match(popupHtml, /<title>纯净书：干净的小红书<\/title>/);
});

test("all eleven switches use a consistent verb, including their first paint", () => {
  const copies = Array.from(popupHtml.matchAll(/id="label-(hide\w+)" data-copy-zh="([^"]+)" data-copy-en="([^"]+)">\s*<span class="copy-primary" lang="zh-CN">([^<]+)/g));
  assert.equal(copies.length, switchKeys.length);
  for (const [, key, zh, en, initial] of copies) {
    assert.match(zh, /^隐藏.+/, key);
    assert.match(en, /^Hide .+/, key);
    assert.equal(zh, initial);
  }
});

test("native home layouts, list modes, pause options and a three-step guide ship together", () => {
  assert.doesNotMatch(popupHtml, /data-setting="hideHomeFeed"/);
  const homes = [...popupHtml.matchAll(/name="searchOnly" value="([^"]+)"([^>]*)><span class="single-copy" data-copy-zh="([^"]+)" data-copy-en="([^"]+)"/g)];
  assert.deepEqual(homes.map(([, value, attrs, zh, en]) => [value, attrs.includes("checked"), zh, en]), [
    ["off", false, "原样", "Original"], ["hide", true, "隐藏推荐", "Hide feed"], ["on", false, "只搜不逛", "Search only"]
  ]);
  for (const [, value, attrs] of homes) {
    assert.ok(attrs.includes('aria-describedby="home-hint-' + value + '"'));
    assert.ok(popupHtml.includes('id="home-hint-' + value + '" aria-hidden="' + (value !== "hide") + '"'));
  }
  assert.match(popupHtml, /name="textOnly" value="off" checked/);
  assert.match(popupHtml, /name="textOnly" value="on"/);
  assert.match(popupCss, /\.home-mode \.mode-options\s*\{[^}]*repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(popupCss, /\.home-mode \.mode-note span\s*\{[^}]*grid-area: 1 \/ 1/);
  assert.match(popupHtml, /id="tour-next" disabled/);
  assert.match(popupHtml, /class="tour-progress" aria-hidden="true">(?:<span><\/span>){3}<\/div>/);
  for (const [i, group] of ["sidebar", "search", "home"].entries()) {
    assert.ok(popupCss.includes('.app[data-tour="' + (i + 1) + '"] [data-group]:not([data-group="' + group + '"])'));
  }
  assert.deepEqual([...popupHtml.matchAll(/data-pause="(\w+)"/g)].map((m) => m[1]), ["page", "10", "30"]);
  assert.match(popupHtml, /id="guide-open".+aria-controls="tour-card"/);
  assert.match(popupHtml, /id="guide-info".+role="status"/);
  assert.doesNotMatch(popupHtml, /模糊|Blur/);
});

test("popup ships one scrolling document with three rounded setting cards", () => {
  assert.equal((popupHtml.match(/role="switch"/g) || []).length, switchKeys.length);
  assert.equal((popupHtml.match(/class="settings-group"/g) || []).length, 3);
  assert.equal((popupHtml.match(/id="language-toggle"/g) || []).length, 1);
  assert.equal((popupHtml.match(/id="theme-toggle"/g) || []).length, 1);
  assert.match(popupHtml, /纯净书：干净的小红书/);
  assert.match(popupHtml, /Pure Xiaohongshu/);
  assert.match(popupHtml, /<span class="version">V1\.1\.0<\/span>/);
  assert.match(popupHtml, /隐藏问点点和 AI 搜索总结/);
  assert.match(popupHtml, /Hide Ask Diandian and AI summaries/);
  assert.match(popupHtml, /data-copy-zh="隐藏全站图片和视频" data-copy-en="Hide images and videos"/);
  assert.match(popupHtml, /data-copy-zh="隐藏搜索框提示词" data-copy-en="Hide search placeholder"/);
  assert.match(popupHtml, /https:\/\/github\.com\/YancyYing\/pure-xiaohongshu/);
  assert.match(popupHtml, /class="control-panel"/);
  assert.match(popupHtml, /class="settings-content"/);
  assert.match(popupHtml, /class="support-actions"/);
  assert.match(popupHtml, /<a class="support-card store-review-card"[^>]*niaamlnjbbpjhggoldgfjbcfjkjmaakf\/reviews"[^>]*rel="noopener noreferrer"/);
  assert.match(popupHtml, /class="support-card github-star-card"[^>]*href="https:\/\/github\.com\/YancyYing\/pure-xiaohongshu"/);
  assert.doesNotMatch(popupHtml, /settings-scroll/);
  assert.match(popupCss, /width: 380px/);
  assert.match(popupCss, /height: 540px/);
  assert.match(popupCss, /--accent: #ff2442/);
  assert.match(popupCss, /\.header-actions\s*\{/);
  assert.match(popupCss, /\.header-actions\s*\{[^}]*gap: 0/);
  assert.match(popupCss, /\.header-action\s*\{[^}]*width: 44px;[^}]*height: 44px;[^}]*background: transparent/);
  assert.match(popupCss, /\.header-action::before\s*\{[^}]*inset: 5px;[^}]*border: 1px solid var\(--line\);[^}]*border-radius: 9px/);
  assert.doesNotMatch(popupCss, /\.header-actions\s*\{[^}]*(?:border|background):/);
  assert.match(popupCss, /\.app\[data-theme="dark"\]\s*\{/);
  assert.match(popupCss, /\.app\s*\{[\s\S]*overflow-y: auto/);
  assert.match(popupCss, /\.app\s*\{[^}]*max-width: 100vw;[^}]*max-height: 100vh;/);
  assert.match(popupCss, /\.control-panel\s*\{[^}]*container-type: inline-size;/);
  assert.match(popupCss, /@container \(max-width: 325px\)[\s\S]*?\.brand-lockup\s*\{[^}]*flex-direction: column;/);
  assert.match(popupCss, /\.app\s*\{[^}]*padding: 12px 14px 14px/);
  assert.match(popupCss, /\.control-panel\s*\{[^}]*background: transparent/);
  assert.match(popupCss, /\.settings-content\s*\{[^}]*display: grid;[^}]*gap: 16px;[^}]*padding: 14px 0 16px/);
  assert.match(popupCss, /\.settings-group\s*\{[^}]*overflow: hidden;[^}]*border: 1px solid var\(--line\);[^}]*border-radius: var\(--panel-radius\);[^}]*background: var\(--surface\)/);
  assert.doesNotMatch(popupCss, /\.settings-group:(?:hover|has\(:focus-visible\))/);
  assert.match(popupCss, /\.mode-row\s*\{[^}]*min-height: 64px/);
  assert.match(popupCss, /\.setting-label \.copy-secondary\s*\{[^}]*margin-top: 3px/);
  assert.match(popupCss, /\.app-header\s*\{[^}]*border-radius: var\(--panel-radius\)/);
  assert.match(popupCss, /\.app-footer\s*\{[^}]*border-radius: var\(--panel-radius\)/);
  assert.doesNotMatch(popupCss, /flex: 0 0 70px/);
  assert.match(popupCss, /\.app-footer\s*\{[^}]*min-height: 92px/);
  assert.match(popupCss, /\.status\s*\{[^}]*font-size: 12px/);
  assert.match(popupCss, /\.version\s*\{[^}]*min-height: 24px;[^}]*font-size: 12px/);
  assert.match(popupCss, /\.support-actions\s*\{[^}]*display: grid;[^}]*gap: 10px;[^}]*padding-top: 10px/);
  assert.match(popupCss, /\.store-review-card\s*\{[^}]*min-height: 82px/);
  assert.match(popupCss, /\.github-star-card\s*\{[^}]*min-height: 50px;[^}]*background: var\(--action\)/);
  assert.match(popupHtml, /data-copy-zh="在 GitHub 点亮 Star" data-copy-en="Star on GitHub"/);
  assert.match(popupCss, /\.theme-reveal-clone\s*\{[^}]*pointer-events: none;[^}]*mask-image: radial-gradient/);
  assert.doesNotMatch(popupSource, /startViewTransition|await animation\.finished/);
  assert.doesNotMatch(popupSource, /innerHTML/);
});

test("each setting has one full-row button, a visible focus indicator and readable wrapping labels", () => {
  const rows = [...popupHtml.matchAll(/<button class="setting-switch"([^>]*)>([\s\S]*?)<\/button>/g)];
  assert.deepEqual(rows.map(([, attrs]) => attrs.match(/data-setting="([^"]+)"/)[1]), switchKeys);
  for (const [, attrs, row] of rows) {
    const key = attrs.match(/data-setting="([^"]+)"/)[1];
    assert.ok(attrs.includes(`aria-labelledby="label-${key}"`));
    assert.ok(row.includes(`id="label-${key}"`));
    assert.match(row, /class="copy-secondary" aria-hidden="true"/);
    assert.match(row, /class="switch-track" aria-hidden="true"/);
    assert.doesNotMatch(row, /<button|<a\b|tabindex/);
  }
  assert.match(popupCss, /\.setting-switch\s*\{[^}]*width: 100%;[^}]*min-height: 60px/);
  assert.match(popupCss, /\.setting-switch:focus-visible\s*\{[^}]*outline-offset: -4px/);
  assert.doesNotMatch(popupCss, /font-size: (?:[0-9]|10|11)px|text-overflow: ellipsis/);
  assert.doesNotMatch(popupHtml, /<a [^>]*github-star-card[^>]*aria-label=/);
});

test("light and dark popup palettes keep labels, knobs and tracks distinguishable", () => {
  const palette = (block) => Object.fromEntries([...block.matchAll(/--([\w-]+): #([\da-f]{6});/gi)]
    .map(([, key, value]) => [key, value]));
  const light = palette(popupCss.match(/:root\s*\{[^}]*\}/)[0]);
  const dark = { ...light, ...palette(popupCss.match(/\.app\[data-theme="dark"\]\s*\{[^}]*\}/)[0]) };
  function luminance(hex) {
    const [r, g, b] = hex.match(/../g).map((part) => {
      const c = Number.parseInt(part, 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  function checkContrast(a, b, min) {
    const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
    assert.ok((high + 0.05) / (low + 0.05) >= min, `#${a} on #${b} needs ${min}:1`);
  }
  for (const colors of [light, dark]) {
    for (const bg of [colors.surface, colors["row-hover"]]) {
      checkContrast(colors.ink, bg, 4.5);
      checkContrast(colors.muted, bg, 4.5);
      for (const track of [colors.accent, colors["switch-off"]]) {
        checkContrast(track, bg, 3);
        checkContrast("ffffff", track, 3);
      }
    }
    checkContrast(colors.emphasis, colors["section-tint"], 4.5);
    checkContrast(colors.emphasis, colors["accent-soft"], 4.5);
    checkContrast("ffffff", colors.action, 4.5);
    checkContrast(colors.danger, colors.canvas, 4.5);
  }
});

function assertHomeLayout(h, expected) {
  const options = h.modeInputs.filter(input => input.name === "searchOnly");
  assert.deepEqual(options.filter(input => input.checked).map(input => input.value), [expected]);
  for (const option of options) {
    const hint = h.modeNotes[option.getAttribute("aria-describedby")];
    assert.equal(hint.getAttribute("aria-hidden"), String(option.value !== expected));
  }
}

test("the tour previews sidebar, search and home without saving, and suspends the layout on Back", async () => {
  const h = createPopupHarness({ withTour: true });
  h.frames.shift()();
  await flushPromises();
  const initial = { ...h.store };
  const controls = h.guideNodes;
  const next = controls["tour-next"];
  const back = controls["tour-back"];
  const current = () => h.previews.at(-1);
  const target = () => h.app.querySelector("[data-tour-target]");
  const group = name => h.groupToggles.find(button => button.dataset.groupToggle === name);
  controls["guide-open"].click();
  await flushPromises();
  assert.equal(current().scene, "sidebar");
  assert.equal(controls["tour-position"].textContent, "1 / 3");
  assert.equal(target(), group("sidebar"));
  assert.equal(next.disabled, true);
  assert.equal(back.hidden, true);
  assert.deepEqual(Object.keys(current().settings).sort(), switchKeys.filter(key => key !== "hideGlobalImages").sort());
  assert.ok(Object.values(current().settings).every(value => value === false));
  h.diandian.click();
  assert.equal(current().settings.hideDiandianSidebar, true);
  assert.equal(next.disabled, false);
  assert.equal(target(), group("sidebar"));
  next.click();
  assert.equal(current().scene, "search");
  assert.equal(next.disabled, true);
  assert.equal(back.hidden, false);
  assert.equal(target(), group("search"));
  group("search").click();
  assert.equal(target(), next);
  assert.equal(current().settings.hideSearchHistory, true);
  next.click();
  assert.equal(current().scene, "home");
  assert.equal(controls["tour-position"].textContent, "3 / 3");
  assert.equal(next.disabled, false);
  assert.equal(target().name, "searchOnly");
  assert.equal(target().value, "on");
  assertHomeLayout(h, "off");
  for (const layout of ["hide", "off", "on"]) {
    h.selectMode("searchOnly", layout);
    assertHomeLayout(h, layout);
    assert.equal(target(), next);
    assert.equal(current().settings.searchOnly, layout === "on");
    assert.equal(current().settings.hideHomeFeed, layout !== "off");
  }
  back.click();
  assert.equal(current().scene, "search");
  assert.equal("searchOnly" in current().settings, false);
  assert.equal("hideHomeFeed" in current().settings, false);
  assert.equal(current().settings.hideSearchHistory, true);
  back.click();
  assert.equal(current().scene, "sidebar");
  assert.equal(current().settings.hideDiandianSidebar, true);
  next.click();
  next.click();
  assertHomeLayout(h, "on");
  next.click();
  await flushPromises();
  assert.equal(h.app.dataset.tour, undefined);
  assertHomeLayout(h, "hide");
  assert.deepEqual(h.store, initial);
});

test("all four stored home combinations map to three layouts without changing sync on open", async () => {
  for (const [searchOnly, hideHomeFeed, layout] of [
    [false, false, "off"], [false, true, "hide"], [true, false, "on"], [true, true, "on"]
  ]) {
    const h = createPopupHarness();
    Object.assign(h.store, { schemaVersion: 4, searchOnly, hideHomeFeed, textOnly: false });
    const before = { ...h.store };
    h.frames.shift()();
    await flushPromises();
    assertHomeLayout(h, layout);
    assert.deepEqual(h.store, before);
  }
});

test("layout changes commit both preferences in one patch and leave unrelated choices alone", async () => {
  const h = createPopupHarness();
  h.frames.shift()();
  await flushPromises();
  h.selectMode("textOnly", "on");
  h.diandian.click();
  await flushPromises();
  const sync = h.sandbox.chrome.storage.sync;
  const save = sync.set;
  const patches = [];
  sync.set = (patch, done) => {
    patches.push({ ...patch });
    save(patch, done);
  };
  for (const [layout, searchOnly, hideHomeFeed] of [
    ["off", false, false], ["on", true, true], ["hide", false, true]
  ]) {
    h.selectMode("searchOnly", layout);
    assertHomeLayout(h, layout);
    await flushPromises();
    assert.equal(h.store.searchOnly, searchOnly);
    assert.equal(h.store.hideHomeFeed, hideHomeFeed);
    assert.equal(h.store.textOnly, true);
    assert.equal(h.store.hideDiandianSidebar, false);
  }
  assert.equal(patches.length, 3);
  assert.deepEqual(patches[1], { schemaVersion: 4, searchOnly: true, hideHomeFeed: true });
});

test("rapid layout changes coalesce both keys and a failed save restores the previous layout and hint", async () => {
  const h = createPopupHarness();
  h.selectMode("searchOnly", "off");
  h.frames.shift()();
  await flushPromises();
  assertHomeLayout(h, "off");
  const sync = h.sandbox.chrome.storage.sync;
  const save = sync.set;
  const writes = [];
  sync.set = (patch, done) => writes.push(() => save(patch, done));
  h.selectMode("searchOnly", "on");
  h.selectMode("searchOnly", "off");
  h.selectMode("searchOnly", "hide");
  assertHomeLayout(h, "hide");
  assert.equal(writes.length, 1);
  writes.shift()();
  await flushPromises();
  h.syncChange("searchOnly", true);
  assertHomeLayout(h, "hide");
  assert.equal(writes.length, 1);
  writes.shift()();
  await flushPromises();
  assert.equal(h.store.searchOnly, false);
  assert.equal(h.store.hideHomeFeed, true);
  sync.set = save;
  h.selectMode("searchOnly", "off");
  await flushPromises();
  h.failNextSave();
  h.selectMode("searchOnly", "on");
  assertHomeLayout(h, "on");
  await flushPromises();
  assertHomeLayout(h, "off");
  assert.equal(h.status.dataset.tone, "error");
  assert.equal(h.store.searchOnly, false);
  assert.equal(h.store.hideHomeFeed, false);
});

test("failed switch save keeps the button usable, rolls back and shows an inline error until retry", async () => {
  const harness = createPopupHarness();
  harness.frames.shift()();
  await flushPromises();

  const button = harness.diandian;
  assert.equal(button.getAttribute("aria-checked"), "true");
  harness.failNextSave();
  button.click();

  assert.equal(button.disabled, false);
  assert.equal(button.getAttribute("aria-busy"), "true");
  assert.equal(button.getAttribute("aria-checked"), "false", "optimistic state should paint immediately");
  await flushPromises();

  assert.equal(button.disabled, false);
  assert.equal(button.getAttribute("aria-busy"), null);
  assert.equal(button.getAttribute("aria-checked"), "true", "failed save must roll back");
  assert.equal(harness.status.dataset.tone, "error");
  assert.match(harness.statusText.textContent, /保存失败/);
  assert.equal(harness.preferenceError.previousElementSibling, button);
  assert.equal(harness.preferenceError.hidden, false);
  assert.match(harness.preferenceError.textContent, /保存失败/);
  button.click();
  await flushPromises();
  assert.equal(harness.preferenceError.hidden, true);
  assert.equal(harness.store.hideDiandianSidebar, false);
});

test("a visible footer reports errors once, without shifting nearby controls", async () => {
  const h = createPopupHarness();
  h.frames.shift()();
  await flushPromises();
  h.status.getBoundingClientRect = () => ({ top: 400, bottom: 440 });
  h.failNextSave();
  h.settingButtons.at(-1).click();
  await flushPromises();
  assert.equal(h.status.dataset.tone, "error");
  assert.equal(h.preferenceError.hidden, true);
  assert.equal(h.settingButtons.at(-1).getAttribute("aria-checked"), "true");
});

test("an initial sync error is visible near the header and a retry clears it", async () => {
  const h = createPopupHarness();
  h.sandbox.chrome.storage.sync.get = () => { throw new Error("offline"); };
  h.frames.shift()();
  await flushPromises();
  assert.equal(h.status.dataset.tone, "error");
  assert.equal(h.preferenceError.hidden, false);
  assert.equal(h.preferenceError.previousElementSibling, h.header);
  assert.match(h.preferenceError.textContent, /同步失败/);
  h.languageToggle.click();
  await flushPromises();
  assert.equal(h.preferenceError.hidden, true);
  assert.equal(h.store.uiLanguage, "en");
});

test("switches accept repeated clicks during sync without losing the last choice", async () => {
  const h = createPopupHarness();
  h.frames.shift()();
  await flushPromises();
  const sync = h.sandbox.chrome.storage.sync;
  const save = sync.set;
  const writes = [];
  sync.set = (patch, done) => writes.push(() => save(patch, done));
  const button = h.diandian;
  for (let i = 0; i < 4; i++) {
    button.click();
    assert.equal(button.getAttribute("aria-checked"), String(i % 2 === 1));
    assert.equal(button.disabled, false);
  }
  assert.equal(writes.length, 1);
  writes.shift()();
  await flushPromises();
  h.syncChange("hideDiandianSidebar", false);
  assert.equal(button.getAttribute("aria-checked"), "true");
  assert.equal(button.getAttribute("aria-busy"), "true");
  assert.equal(writes.length, 1);
  writes.shift()();
  await flushPromises();
  assert.equal(h.store.hideDiandianSidebar, true);
  assert.equal(button.getAttribute("aria-busy"), null);
  assert.equal(writes.length, 0);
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
  assert.equal(harness.diandian.getAttribute("aria-checked"), "true");
});

test("theme saves immediately while a non-interactive copy of the old theme animates", async () => {
  const harness = createPopupHarness({ withThemeReveal: true });
  harness.frames.shift()();
  await flushPromises();
  harness.app.scrollTop = 12;
  harness.themeToggle.click();
  assert.equal(harness.app.dataset.theme, "dark");
  assert.equal(harness.themeToggle.disabled, false);
  await flushPromises();
  const { clone, keyframes, options } = harness.getThemeReveal();
  assert.equal(clone.dataset.theme, "light");
  assert.equal(clone.inert, true);
  assert.equal(clone.getAttribute("aria-hidden"), "true");
  assert.equal(clone.scrollTop, 12);
  assert.equal(harness.store.uiTheme, "dark");
  assert.equal(clone.style["--theme-origin"], "322px 42px");
  assert.equal(keyframes[0]["--theme-radius"], "0px");
  assert.equal(options.duration, 240);
  assert.equal(options.easing, "cubic-bezier(0.4, 0, 0.2, 1)");
  harness.finishThemeReveal();
  await flushPromises();
  assert.equal(clone.removed, true);
  assert.equal(harness.app.dataset.theme, "dark");
});

test("reveal starts at the click and reaches the furthest panel corner", async () => {
  const harness = createPopupHarness({ withThemeReveal: true });
  harness.frames.shift()();
  await flushPromises();
  harness.themeToggle.click({ detail: 1, clientX: 310, clientY: 36 });
  const { clone, keyframes } = harness.getThemeReveal();
  assert.equal(clone.style["--theme-origin"], "310px 36px");
  assert.equal(keyframes[1]["--theme-radius"], "594px");
  harness.finishThemeReveal();
  await flushPromises();
});

test("rapid theme clicks interrupt earlier reveals and persist the last click", async () => {
  const h = createPopupHarness({ withThemeReveal: true });
  h.frames.shift()();
  await flushPromises();
  for (let n = 0; n < 6; n++) {
    h.themeToggle.click();
    assert.equal(h.app.dataset.theme, n % 2 ? "light" : "dark");
    assert.equal(h.themeToggle.disabled, false);
    if (n % 2) assert.equal(h.getThemeReveal().clone.removed, true);
  }
  await flushPromises();
  assert.equal(h.store.uiTheme, "light");
  h.themeToggle.click();
  h.languageToggle.click();
  assert.equal(h.getThemeReveal().clone.removed, true);
  await flushPromises();
  assert.equal(h.store.uiTheme, "dark");
  assert.equal(h.store.uiLanguage, "en");
  assert.equal(h.themeToggle.getAttribute("aria-label"), "Switch to light mode");
});

test("slow sync writes are serialized, and stale echoes cannot revert the latest choice", async () => {
  const h = createPopupHarness({ withThemeReveal: true });
  h.frames.shift()();
  await flushPromises();
  const sync = h.sandbox.chrome.storage.sync;
  const save = sync.set;
  const writes = [];
  sync.set = (patch, callback) => writes.push(() => save(patch, callback));
  for (let i = 0; i < 4; i++) h.themeToggle.click();
  assert.equal(writes.length, 1);
  h.syncChange("uiTheme", "dark");
  assert.equal(h.app.dataset.theme, "light");
  writes.shift()();
  await flushPromises();
  assert.equal(h.store.uiTheme, "dark");
  assert.equal(writes.length, 1);
  assert.equal(h.themeToggle.disabled, false);
  writes.shift()();
  await flushPromises();
  assert.equal(h.store.uiTheme, "light");
  assert.equal(writes.length, 0);
  h.syncChange("uiTheme", "dark");
  assert.equal(h.app.dataset.theme, "dark");
});

test("a failed write restores the last saved choice and removes the obsolete mask", async () => {
  const h = createPopupHarness({ withThemeReveal: true });
  h.frames.shift()();
  await flushPromises();
  h.failNextSave();
  h.themeToggle.click();
  await flushPromises();
  assert.equal(h.themeToggle.disabled, false);
  assert.equal(h.getThemeReveal().clone.removed, true);
  assert.equal(h.app.dataset.theme, "light");
  assert.equal(h.status.dataset.tone, "error");
  h.themeToggle.click();
  await flushPromises();
  assert.equal(h.store.uiTheme, "dark");
  h.finishThemeReveal();
});

test("startup sync preserves clicks made before the first storage read", async () => {
  const h = createPopupHarness();
  h.themeToggle.click();
  h.languageToggle.click();
  h.diandian.click();
  assert.equal(h.app.dataset.theme, "dark");
  assert.equal(h.app.dataset.language, "en");
  assert.equal(h.store.uiTheme, "light");
  h.frames.shift()();
  await flushPromises();
  assert.equal(h.store.uiTheme, "dark");
  assert.equal(h.store.uiLanguage, "en");
  assert.equal(h.store.hideDiandianSidebar, false);
  assert.equal(h.diandian.disabled, false);
});

test("reduced motion skips the reveal, and scrolling cancels an active reveal", async () => {
  const h = createPopupHarness({ withThemeReveal: true });
  h.frames.shift()();
  await flushPromises();
  h.sandbox.matchMedia = () => ({ matches: true });
  h.themeToggle.click();
  assert.equal(h.getThemeReveal().clone, null);
  assert.equal(h.app.dataset.theme, "dark");
  h.sandbox.matchMedia = () => ({ matches: false });
  h.themeToggle.click();
  h.app.listeners.get("scroll")();
  assert.equal(h.getThemeReveal().clone.removed, true);
  await flushPromises();
  assert.equal(h.store.uiTheme, "light");
});
