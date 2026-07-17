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
      observe() {}
      disconnect() {}
    },
    chrome: {
      runtime: { lastError: null },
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

  return { sandbox, document, store, storageListeners, resizeEvents, animationFrames, timers, mutationObservers };
}

test("registry owns 11 independent styles with exact behavior selectors", () => {
  const harness = createContentHarness();
  const rules = Array.from(harness.sandbox.PureXHSRuleRegistry.RULES);
  const map = Object.fromEntries(rules.map((rule) => [rule.key, rule]));

  assert.equal(rules.length, 11);
  assert.equal(new Set(rules.map((rule) => rule.styleId)).size, 11);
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
