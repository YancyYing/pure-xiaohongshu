import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const settingsSource = await readFile(path.join(root, "src/shared/settings.js"), "utf8");
const rulesSource = await readFile(path.join(root, "src/content/rules.js"), "utf8");
const mainSource = await readFile(path.join(root, "src/content/main.js"), "utf8");

class FakeElement {
  constructor(tagName, document) {
    this.tagName = tagName.toUpperCase();
    this.ownerDocument = document;
    this.dataset = {};
    this.children = [];
    this.parentNode = null;
    this.textContent = "";
    this.offsetWidth = 960;
    this._id = "";
  }

  get id() {
    return this._id;
  }

  set id(value) {
    this._id = value;
  }

  appendChild(child) {
    child.parentNode = this;
    this.children.push(child);
    if (child.id) {
      this.ownerDocument.elements.set(child.id, child);
    }
    return child;
  }

  remove() {
    if (this.parentNode) {
      this.parentNode.children = this.parentNode.children.filter((child) => child !== this);
    }
    if (this.id) {
      this.ownerDocument.elements.delete(this.id);
    }
  }

  getBoundingClientRect() {
    this.ownerDocument.layoutReads += 1;
    return { width: 960 };
  }
}

function createContentHarness(pathname = "/explore") {
  const elements = new Map();
  const document = {
    elements,
    events: new Map(),
    addEventListener(name, fn) { this.events.set(name, fn); },
    layoutReads: 0,
    head: null,
    documentElement: null,
    createElement(tagName) {
      return new FakeElement(tagName, document);
    },
    getElementById(id) {
      return elements.get(id) || null;
    },
    querySelector(selector) {
      return selector === ".feeds-container#exploreFeeds" ? feed : null;
    }
  };
  document.documentElement = new FakeElement("html", document);
  document.head = new FakeElement("head", document);
  document.documentElement.appendChild(document.head);

  const unrelated = new FakeElement("style", document);
  unrelated.id = "legacy-cleanup-style";
  unrelated.textContent = ".legacy { display: none; }";
  document.head.appendChild(unrelated);

  const feed = new FakeElement("main", document);
  const location = { pathname, href: `https://www.xiaohongshu.com${pathname}` };
  const listeners = new Map();
  const animationFrames = [];
  const timers = [];
  const storageListeners = [];
  const resizeEvents = [];
  const mutationObservers = [];
  const messages = [];

  class FakeEvent {
    constructor(type) {
      this.type = type;
    }
  }

  const store = {
    schemaVersion: 3,
    uiLanguage: "zh",
    hideHomeFeed: true,
    hideGlobalImages: false,
    hideDiandianSidebar: true,
    hideRedVideoSidebar: true,
    hideLiveSidebar: true,
    hideMessagesSidebar: true,
    hideMessageBadge: false,
    hideAccountAvatar: true,
    hideSearchDiscovery: true,
    hideSuggestedSearches: true,
    hideSearchHistory: true,
    hideAskDiandian: true
  };

  const sandbox = {
    document,
    location,
    Event: FakeEvent,
    MutationObserver: class {
      constructor(callback) {
        this.callback = callback;
        mutationObservers.push(this);
      }
      targets = new Map();
      observe(target, options) { this.targets.set(target, options); }
      disconnect() { this.targets.clear(); }
    },
    chrome: {
      runtime: { lastError: null, id: "extension", onMessage: { addListener(fn) { messages.push(fn); } } },
      storage: {
        sync: {
          get(_keys, callback) {
            callback({ ...store });
          },
          set(patch, callback) {
            Object.assign(store, patch);
            callback();
          },
          remove(keys, callback) {
            for (const key of keys) {
              delete store[key];
            }
            callback();
          }
        },
        onChanged: {
          addListener(listener) {
            storageListeners.push(listener);
          }
        }
      }
    },
    history: {
      pushState(_state, _title, url) {
        if (typeof url === "string") {
          location.pathname = new URL(url, location.href).pathname;
          location.href = `https://www.xiaohongshu.com${location.pathname}`;
        }
      },
      replaceState(_state, _title, url) {
        if (typeof url === "string") {
          location.pathname = new URL(url, location.href).pathname;
          location.href = `https://www.xiaohongshu.com${location.pathname}`;
        }
      }
    },
    addEventListener(type, listener) {
      const entries = listeners.get(type) || [];
      entries.push(listener);
      listeners.set(type, entries);
    },
    dispatchEvent(event) {
      if (event.type === "resize") {
        resizeEvents.push(event);
      }
      for (const listener of listeners.get(event.type) || []) {
        listener(event);
      }
      return true;
    },
    requestAnimationFrame(callback) {
      animationFrames.push(callback);
      return animationFrames.length;
    },
    setTimeout(callback, delay) {
      timers.push({ callback, delay });
      return timers.length;
    }
  };
  sandbox.globalThis = sandbox;

  vm.runInNewContext(settingsSource, sandbox);
  vm.runInNewContext(rulesSource, sandbox);
  vm.runInNewContext(mainSource, sandbox);

  function pageAction(action, id = "extension") {
    let result;
    messages[0]({ type: sandbox.PureXHSSettings.PAGE_MESSAGE, action }, { id }, (response) => { result = response.pausedHere; });
    return result;
  }
  return { sandbox, document, store, storageListeners, resizeEvents, animationFrames, timers, mutationObservers, pageAction };
}

test("page pause is scoped, reversible and resumes the latest preferences on SPA navigation", () => {
  const { sandbox, document, pageAction } = createContentHarness();
  const active = () => [...document.elements.keys()].filter((id) => id.startsWith("pure-xhs-style-"));
  assert.equal(pageAction("pause", "other"), undefined);
  assert.equal(pageAction("status"), false);
  assert.equal(pageAction("pause"), true);
  assert.equal(active().length, 0);
  assert.ok(document.getElementById("legacy-cleanup-style"));
  sandbox.PureXHSLifecycle.applySettings({ hideLiveSidebar: false, textOnly: true });
  assert.equal(active().length, 0);
  assert.equal(pageAction("status"), true);
  sandbox.history.pushState({}, "", "/search_result_ai");
  assert.equal(pageAction("status"), false);
  assert.ok(active().includes("pure-xhs-style-text-only"));
  assert.ok(!active().includes("pure-xhs-style-hide-live-sidebar"));
  assert.equal(pageAction("pause"), true);
  assert.equal(pageAction("resume"), false);
  assert.ok(active().includes("pure-xhs-style-text-only"));
});

test("text mode leaves opened media visible without erasing the global switch", () => {
  const { sandbox, document } = createContentHarness("/search_result_ai");
  const { applySettings, getSettings } = sandbox.PureXHSLifecycle;
  applySettings({ hideGlobalImages: true, textOnly: true });
  assert.equal(document.getElementById("pure-xhs-style-hide-global-images"), null);
  assert.equal(getSettings().hideGlobalImages, true);
  const text = document.getElementById("pure-xhs-style-text-only").textContent;
  assert.match(text, /\.note-detail-mask/);
  assert.match(text, /查看笔记/);
  assert.doesNotMatch(text, /blur\(/);
  applySettings({ ...getSettings(), textOnly: false });
  assert.ok(document.getElementById("pure-xhs-style-hide-global-images"));
  assert.equal(document.getElementById("pure-xhs-style-text-only"), null);
});

test("search-only focuses a usable native field once, releases it on exit and tolerates missing inputs", () => {
  const { sandbox, document, animationFrames, mutationObservers } = createContentHarness();
  const box = {
    isConnected: true, setAttribute() { this.marked = true; }, removeAttribute() { this.marked = false; },
    getBoundingClientRect() { return { width: 200, height: 48 }; }
  };
  const input = { ...box, closest() { return box; }, focus() { this.focuses = (this.focuses || 0) + 1; } };
  const hidden = { ...input, getBoundingClientRect() { return { width: 0, height: 0 }; } };
  const nodes = [hidden];
  document.querySelectorAll = (selector) => selector.includes("#search-input") ? nodes : [];
  sandbox.getComputedStyle = () => ({ visibility: "visible", opacity: "1" });
  sandbox.PureXHSLifecycle.applySettings({ searchOnly: true });
  animationFrames.shift()();
  assert.equal(document.getElementById("pure-xhs-style-search-only"), null);
  nodes.push(input);
  mutationObservers[0].callback();
  animationFrames.shift()();
  assert.equal(input.focuses, 1);
  assert.equal(hidden.focuses, undefined);
  assert.ok(box.marked);
  sandbox.dispatchEvent(new sandbox.Event("resize"));
  animationFrames.shift()();
  assert.equal(input.focuses, 1);
  sandbox.history.pushState({}, "", "/explore/example");
  assert.equal(box.marked, false);
  assert.equal(document.getElementById("pure-xhs-style-search-only"), null);
});

test("search-only follows delayed visibility and replaced inputs without focusing again", () => {
  const { sandbox, document, animationFrames, mutationObservers } = createContentHarness();
  const parent = { opacity: 0 };
  function makeField(wrapper) {
    const box = {
      isConnected: true,
      parentElement: wrapper,
      setAttribute() { this.marked = true; },
      removeAttribute() { this.marked = false; }
    };
    return {
      isConnected: true,
      parentElement: box,
      closest() { return box; },
      focusCount: 0,
      focus() { this.focusCount++; },
      checkVisibility(options) { return !options.checkOpacity || wrapper.opacity > 0; },
      getBoundingClientRect() { return { width: 300, height: 44 }; }
    };
  }
  const hidden = makeField(parent);
  const later = makeField({ opacity: 1 });
  later.readOnly = true;
  const fields = [hidden, later];
  document.querySelectorAll = (selector) => selector.includes("#search-input") ? fields : [];
  sandbox.getComputedStyle = () => ({ visibility: "visible", opacity: "1" });
  sandbox.PureXHSLifecycle.applySettings({ searchOnly: true });
  animationFrames.shift()();
  const [dom, visibility] = mutationObservers;
  assert.equal(document.getElementById("pure-xhs-style-search-only"), null);
  assert.ok(visibility.targets.get(parent).attributeFilter.includes("style"));
  assert.ok(visibility.targets.get(later).attributeFilter.includes("readonly"));
  assert.ok(!visibility.targets.has(document), "no document-wide attribute observation");
  document.events.get("transitionend")({ target: {} });
  assert.equal(animationFrames.length, 0, "ignore unrelated animations");
  parent.opacity = 1;
  parent.clientHeight = 0;
  sandbox.getComputedStyle = (el) => ({ visibility: "visible", opacity: "1", overflowY: el === parent ? "hidden" : "visible" });
  document.events.get("transitionend")({ target: parent });
  animationFrames.shift()();
  assert.equal(hidden.focusCount, 0, "do not use a collapsed header");
  later.readOnly = false;
  visibility.callback();
  visibility.callback();
  assert.equal(animationFrames.length, 1);
  animationFrames.shift()();
  assert.equal(hidden.focusCount, 0);
  assert.equal(later.focusCount, 1);
  assert.equal(later.parentElement.marked, true);
  later.isConnected = false;
  fields.pop();
  parent.clientHeight = 48;
  dom.callback([]);
  animationFrames.shift()();
  assert.equal(later.parentElement.marked, false);
  assert.equal(hidden.parentElement.marked, true);
  assert.equal(hidden.focusCount, 0, "layout changes must not steal focus");
  sandbox.history.pushState({}, "", "/search_result_ai");
  assert.equal(visibility.targets.size, 0);
  assert.equal(hidden.parentElement.marked, false);
});

test("text-only keeps the native cover link for missing, zero-height or not-yet-loaded titles", () => {
  const { sandbox, document, mutationObservers } = createContentHarness("/search_result_ai");
  let watcher;
  sandbox.ResizeObserver = class {
    constructor(fn) { this.fn = fn; watcher = this; }
    targets = new Set();
    observe(target) { this.targets.add(target); }
    disconnect() { this.targets.clear(); }
    size(target, height) { this.fn([{ target, contentRect: { width: 120, height } }], this); }
  };
  const empty = {
    toggleAttribute(key, value) { this[key] = value; },
    removeAttribute(key) { delete this[key]; }
  };
  const marker = "data-pure-xhs-empty-title";
  const incoming = { ...empty, nodeType: 1, matches: (selector) => selector.includes("a.title") };
  document.querySelectorAll = (selector) => selector.includes(marker) ? [empty, incoming] : [empty];
  sandbox.PureXHSLifecycle.applySettings({ textOnly: true });
  const css = document.getElementById("pure-xhs-style-text-only").textContent;
  assert.match(css, /a\.title\[href\].*\[data-pure-xhs-empty-title\].*a\.cover/);
  assert.ok(watcher.targets.has(empty));
  watcher.size(empty, 0);
  assert.equal(empty[marker], true);
  watcher.size(empty, 18);
  assert.equal(empty[marker], false);
  mutationObservers[0].callback([{ addedNodes: [incoming] }]);
  assert.ok(watcher.targets.has(incoming));
  watcher.size(incoming, 0);
  assert.equal(incoming[marker], true);
  sandbox.PureXHSLifecycle.applySettings({ textOnly: false });
  assert.equal(watcher.targets.size, 0);
  assert.equal(incoming[marker], undefined);
});

test("registry owns 12 independent styles with exact behavior selectors", () => {
  const harness = createContentHarness();
  const rules = Array.from(harness.sandbox.PureXHSRuleRegistry.RULES);
  const map = Object.fromEntries(rules.map((rule) => [rule.key, rule]));

  assert.equal(rules.length, 12);
  assert.equal(new Set(rules.map((rule) => rule.styleId)).size, 12);
  assert.ok(rules.every((rule) => rule.styleId.startsWith("pure-xhs-")));
  assert.match(map.hideAccountAvatar.cssText, /visibility: hidden/);
  assert.doesNotMatch(map.hideAccountAvatar.cssText, /display: none/);
  for (const selector of [".feeds-container#exploreFeeds", ".feeds-container", ".reds-sticky-box", ".channel-container"]) {
    assert.ok(map.hideHomeFeed.cssText.includes(selector));
  }
  for (const selector of ["img", "picture", "video", "[style*=\"background-image\"]"]) {
    assert.ok(map.hideGlobalImages.cssText.includes(selector));
  }
  assert.match(map.hideGlobalImages.cssText, /visibility: hidden/);
  assert.doesNotMatch(map.hideGlobalImages.cssText, /canvas|role="img"/);
  for (const selector of [".ai-dropdown-panel .suggestion-section", ".sug-box"]) {
    assert.ok(map.hideSuggestedSearches.cssText.includes(selector));
  }
  for (const selector of [".ai-dropdown-panel .history-section", ".search-history", ".history-list"]) {
    assert.ok(map.hideSearchHistory.cssText.includes(selector));
  }
  for (const selector of [
    ".ai-dropdown-panel .wendian-btn",
    ".search-region .wendian-btn",
    ".search-area .wendian-btn",
    ".search-area-in-header .wendian-btn",
    ".search-box-in-content .wendian-btn",
    ".input-box .wendian-btn"
  ]) {
    assert.ok(map.hideAskDiandian.cssText.includes(selector));
  }
});

test("sidebar controls remove their own row without hiding chat or unrelated links", () => {
  const { sandbox, document } = createContentHarness();
  const routes = {
    hideDiandianSidebar: "/ai_chat",
    hideRedVideoSidebar: "/red_video",
    hideLiveSidebar: "/livelist",
    hideMessagesSidebar: "/notification"
  };
  const rules = sandbox.PureXHSRuleRegistry.RULES.filter(({ key }) => key in routes);
  for (const rule of rules) {
    const path = routes[rule.key];
    assert.ok(rule.cssText.includes('.channel-list-content > .popover-container:has(> .popover-trigger > li > a:is([href="' + path + '"]'));
    assert.ok(rule.cssText.includes('[href^="' + path + '?"]'));
    assert.doesNotMatch(rule.cssText, /href[^\]]*"\/chat|^a\[href/m);
    sandbox.PureXHSLifecycle.applySettings({ [rule.key]: false });
    for (const candidate of rules) {
      assert.equal(Boolean(document.getElementById(candidate.styleId)), rule !== candidate);
    }
  }
});

test("search cleanup follows the existing Ask preference independently of sidebar cleanup", () => {
  const { sandbox, document, animationFrames, resizeEvents } = createContentHarness("/search_result_ai");
  const ask = "pure-xhs-style-hide-ask-diandian";
  const side = "pure-xhs-style-hide-diandian-sidebar";
  const css = document.getElementById(ask).textContent;
  for (const suffix of ["#ask_diandian", "~ .ai-chat-section-divider", "~ .ai-chat-section {"]) {
    assert.ok(css.includes(".ai-feeds-page > .search-layout-wrapper " + suffix));
  }
  assert.doesNotMatch(css, /feeds-container|note-item|^\.ai-chat-section/m);
  document.querySelector = (selector) => selector.endsWith("~ .ai-chat-section") ? {} : null;
  sandbox.PureXHSLifecycle.applySettings({ hideAskDiandian: false });
  assert.equal(document.getElementById(ask), null);
  assert.ok(document.getElementById(side));
  animationFrames.shift()();
  sandbox.PureXHSLifecycle.applySettings({ hideDiandianSidebar: false });
  assert.ok(document.getElementById(ask));
  assert.equal(document.getElementById(side), null);
  animationFrames.shift()();
  assert.equal(resizeEvents.length, 2);
  sandbox.PureXHSLifecycle.applySettings({ hideLiveSidebar: false });
  assert.equal(animationFrames.length, 0);
});

test("changing Ask outside split search does not force page layout", () => {
  const { sandbox, animationFrames, resizeEvents } = createContentHarness("/ai_chat");
  sandbox.PureXHSLifecycle.applySettings({ hideAskDiandian: false });
  assert.equal(animationFrames.length, 0);
  assert.equal(resizeEvents.length, 0);
});

test("inline search summary cleanup is scoped to the card and leaves the filter container alone", () => {
  const { sandbox, document } = createContentHarness("/search_result_ai");
  const id = "pure-xhs-style-hide-ask-diandian";
  const css = document.getElementById(id).textContent;
  assert.ok(css.includes(".ai-feeds-page > .search-layout-wrapper .search-layout__middle > .xhs-ai-message-card,"));
  assert.doesNotMatch(css, /\.search-layout__middle\s*[,\{]|tag-search-sticky-ai|\.reds-sticky-box/);
  sandbox.PureXHSLifecycle.applySettings({ hideAskDiandian: false });
  assert.equal(document.getElementById(id), null);
});

test("only collapsed avatar-only links get a non-intercepting profile label", () => {
  const { sandbox, document } = createContentHarness("/search_result_ai");
  const id = "pure-xhs-style-hide-account-avatar";
  const css = document.getElementById(id).textContent;
  assert.match(css, /\.side-bar-collapse .*:has\(> \.reds-avatar:only-child\)::after/);
  assert.ok(css.includes('content: "我"') && css.includes('content: "Me"'));
  assert.ok(css.includes("pointer-events: none"));
  sandbox.PureXHSLifecycle.applySettings({ hideAccountAvatar: false });
  assert.equal(document.getElementById(id), null);
});

test("document_start applies defaults and never removes unrelated styles", () => {
  const harness = createContentHarness();
  const activeIds = Array.from(harness.document.elements.keys()).filter((id) => id.startsWith("pure-xhs-"));

  assert.equal(activeIds.length, 10, "all default-on rules should be installed independently");
  assert.equal(harness.document.getElementById("pure-xhs-style-hide-global-images"), null);
  assert.ok(harness.document.getElementById("pure-xhs-style-hide-home-feed"));
  assert.ok(harness.document.getElementById("legacy-cleanup-style"));

  harness.sandbox.PureXHSLifecycle.applySettings({
    ...harness.sandbox.PureXHSSettings.DEFAULTS,
    hideDiandianSidebar: false
  });
  assert.equal(harness.document.getElementById("pure-xhs-style-hide-diandian-sidebar"), null);
  assert.ok(harness.document.getElementById("legacy-cleanup-style"));
});

test("home feed restore forces a layout read and four resize signals without refresh", () => {
  const harness = createContentHarness();
  harness.sandbox.PureXHSLifecycle.applySettings({
    ...harness.sandbox.PureXHSSettings.DEFAULTS,
    hideHomeFeed: false
  });

  assert.equal(harness.document.getElementById("pure-xhs-style-hide-home-feed"), null);
  assert.equal(harness.resizeEvents.length, 1, "first resize is immediate");

  harness.animationFrames.shift()();
  assert.equal(harness.resizeEvents.length, 2, "second resize is on first frame");
  harness.animationFrames.shift()();
  assert.equal(harness.resizeEvents.length, 3, "third resize is on second frame");

  const delayed = harness.timers.find((timer) => timer.delay === 160);
  assert.ok(delayed, "160ms resize must be scheduled");
  delayed.callback();
  assert.equal(harness.resizeEvents.length, 4);
  assert.equal(harness.document.layoutReads, 4);
});

test("SPA history navigation re-evaluates homepage-only rules", () => {
  const harness = createContentHarness();
  assert.ok(harness.document.getElementById("pure-xhs-style-hide-home-feed"));

  harness.sandbox.history.pushState({}, "", "/search_result");
  assert.equal(harness.document.getElementById("pure-xhs-style-hide-home-feed"), null);

  harness.sandbox.history.replaceState({}, "", "/explore");
  assert.ok(harness.document.getElementById("pure-xhs-style-hide-home-feed"));
  assert.equal(harness.storageListeners.length, 1);
});

test("DOM navigation observer catches page-world SPA URL changes", () => {
  const harness = createContentHarness();
  assert.ok(harness.document.getElementById("pure-xhs-style-hide-home-feed"));
  assert.equal(harness.mutationObservers.length, 1);

  harness.sandbox.location.pathname = "/search_result";
  harness.sandbox.location.href = "https://www.xiaohongshu.com/search_result";
  harness.mutationObservers[0].callback();
  assert.equal(harness.document.getElementById("pure-xhs-style-hide-home-feed"), null);

  harness.sandbox.location.pathname = "/explore";
  harness.sandbox.location.href = "https://www.xiaohongshu.com/explore";
  harness.mutationObservers[0].callback();
  assert.ok(harness.document.getElementById("pure-xhs-style-hide-home-feed"));
});
