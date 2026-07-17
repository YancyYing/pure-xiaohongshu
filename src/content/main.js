(function initializePureXHSLifecycle(global) {
  "use strict";

  const Settings = global.PureXHSSettings;
  const Registry = global.PureXHSRuleRegistry;

  if (!Settings || !Registry) {
    return;
  }

  const NAVIGATION_EVENT = "pure-xhs:navigation";
  const managedStyleIds = new Set(Registry.RULES.map((rule) => rule.styleId));
  let currentSettings = { ...Settings.DEFAULTS };
  let waitingForStyleHost = false;
  let started = false;
  let loadSequence = Promise.resolve();
  let lastLocationFingerprint = "";

  function getLocation() {
    return global.location || { pathname: "/" };
  }

  function getStyleHost() {
    return global.document && (global.document.head || global.document.documentElement);
  }

  function removeRuleStyle(rule) {
    const styleElement = global.document && global.document.getElementById(rule.styleId);
    if (styleElement && managedStyleIds.has(styleElement.id)) {
      styleElement.remove();
    }
  }

  function ensureRuleStyle(rule) {
    if (!global.document) {
      return;
    }

    const existing = global.document.getElementById(rule.styleId);
    if (existing) {
      if (existing.textContent !== rule.cssText) {
        existing.textContent = rule.cssText;
      }
      return;
    }

    const host = getStyleHost();
    if (!host) {
      waitForStyleHost();
      return;
    }

    const styleElement = global.document.createElement("style");
    styleElement.id = rule.styleId;
    styleElement.dataset.pureXhsRule = rule.key;
    styleElement.textContent = rule.cssText;
    host.appendChild(styleElement);
  }

  function waitForStyleHost() {
    if (waitingForStyleHost || !global.document) {
      return;
    }
    waitingForStyleHost = true;

    if (typeof global.MutationObserver === "function") {
      const observer = new global.MutationObserver(() => {
        if (!getStyleHost()) {
          return;
        }
        observer.disconnect();
        waitingForStyleHost = false;
        reconcileRules();
      });
      observer.observe(global.document, { childList: true, subtree: true });
      return;
    }

    global.setTimeout(() => {
      waitingForStyleHost = false;
      reconcileRules();
    }, 0);
  }

  function reconcileRules() {
    const context = { settings: currentSettings, location: getLocation() };
    for (const rule of Registry.RULES) {
      if (rule.shouldApply(context)) {
        ensureRuleStyle(rule);
      } else {
        removeRuleStyle(rule);
      }
    }
  }

  function dispatchResizeSignal() {
    if (!global.document) {
      return;
    }

    const feed = global.document.querySelector(".feeds-container#exploreFeeds");
    if (feed && typeof feed.getBoundingClientRect === "function") {
      void feed.getBoundingClientRect().width;
    } else if (global.document.documentElement) {
      void global.document.documentElement.offsetWidth;
    }

    if (typeof global.dispatchEvent === "function" && typeof global.Event === "function") {
      global.dispatchEvent(new global.Event("resize"));
    }
  }

  function forceHomeFeedLayoutRepair() {
    dispatchResizeSignal();

    const requestFrame = typeof global.requestAnimationFrame === "function"
      ? global.requestAnimationFrame.bind(global)
      : (callback) => global.setTimeout(callback, 16);

    requestFrame(() => {
      dispatchResizeSignal();
      requestFrame(dispatchResizeSignal);
    });

    global.setTimeout(dispatchResizeSignal, 160);
  }

  function applySettings(nextSettings) {
    const normalized = Settings.migrate(nextSettings);
    const shouldRepairHomeFeed = currentSettings.hideHomeFeed === true
      && normalized.hideHomeFeed === false;

    currentSettings = normalized;
    reconcileRules();

    if (shouldRepairHomeFeed) {
      forceHomeFeedLayoutRepair();
    }
  }

  function refreshFromStorage() {
    loadSequence = loadSequence
      .catch(() => undefined)
      .then(() => Settings.load({ migrate: true }))
      .then(applySettings)
      .catch(() => {
        // Static defaults remain active when sync storage is temporarily unavailable.
      });
    return loadSequence;
  }

  function handleNavigation() {
    lastLocationFingerprint = getLocationFingerprint();
    reconcileRules();
  }

  function getLocationFingerprint() {
    const location = getLocation();
    return typeof location.href === "string" ? location.href : location.pathname;
  }

  function reconcileWhenLocationChanges() {
    const nextFingerprint = getLocationFingerprint();
    if (nextFingerprint === lastLocationFingerprint) {
      return;
    }
    lastLocationFingerprint = nextFingerprint;
    reconcileRules();
  }

  function installDomNavigationObserver() {
    if (!global.document || typeof global.MutationObserver !== "function") {
      return;
    }

    const observer = new global.MutationObserver(reconcileWhenLocationChanges);
    observer.observe(global.document, { childList: true, subtree: true });
  }

  function installNavigationHooks() {
    if (typeof global.addEventListener !== "function") {
      return;
    }

    global.addEventListener("popstate", handleNavigation);
    global.addEventListener("hashchange", handleNavigation);
    global.addEventListener(NAVIGATION_EVENT, handleNavigation);

    if (!global.history) {
      return;
    }

    for (const methodName of ["pushState", "replaceState"]) {
      const original = global.history[methodName];
      if (typeof original !== "function" || original.__pureXhsWrapped) {
        continue;
      }

      function wrappedHistoryMethod(...args) {
        const result = original.apply(this, args);
        global.dispatchEvent(new global.Event(NAVIGATION_EVENT));
        return result;
      }
      Object.defineProperty(wrappedHistoryMethod, "__pureXhsWrapped", { value: true });
      global.history[methodName] = wrappedHistoryMethod;
    }
  }

  function installStorageListener() {
    const onChanged = global.chrome
      && global.chrome.storage
      && global.chrome.storage.onChanged;

    if (!onChanged || typeof onChanged.addListener !== "function") {
      return;
    }

    const relevantKeys = new Set([
      "schemaVersion",
      "uiLanguage",
      ...Settings.SETTING_KEYS,
      ...Settings.LEGACY_STORAGE_KEYS
    ]);

    onChanged.addListener((changes, areaName) => {
      if (areaName !== "sync" || !Object.keys(changes).some((key) => relevantKeys.has(key))) {
        return;
      }
      void refreshFromStorage();
    });
  }

  function start() {
    if (started) {
      return;
    }
    started = true;
    lastLocationFingerprint = getLocationFingerprint();

    // Apply schema defaults synchronously at document_start, then reconcile with sync storage.
    reconcileRules();
    installNavigationHooks();
    installDomNavigationObserver();
    installStorageListener();
    void refreshFromStorage();
  }

  global.PureXHSLifecycle = Object.freeze({
    NAVIGATION_EVENT,
    start,
    applySettings,
    reconcileRules,
    forceHomeFeedLayoutRepair,
    getSettings() {
      return { ...currentSettings };
    }
  });

  start();
})(globalThis);
