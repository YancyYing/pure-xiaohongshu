(function initializePureXHSLifecycle(global) {
  "use strict";

  const Settings = global.PureXHSSettings;
  const Registry = global.PureXHSRuleRegistry;

  if (!Settings || !Registry) {
    return;
  }

  const NAVIGATION_EVENT = "pure-xhs:navigation";
  const [searchRule, textRule] = Registry.MODE_RULES;
  const managedStyleIds = new Set([...Registry.RULES, ...Registry.MODE_RULES].map((rule) => rule.styleId));
  let currentSettings = { ...Settings.DEFAULTS };
  let waitingForStyleHost = false;
  let started = false;
  let loadSequence = Promise.resolve();
  let lastLocationFingerprint = "";
  let pausedHere = false;
  let practice = null;
  let pausedUntil = 0;
  let searchRequested = false;
  let searchBox = null;
  let searchInput = null;
  let searchObserver = null;
  let watchedSearchNodes = new Set();
  let searchFramePending = false;
  let focusPending = false;
  let titleObserver = null;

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

  function isPaused() {
    return pausedHere || pausedUntil > Date.now();
  }

  function releaseSearchBox() {
    searchBox?.removeAttribute("data-pure-xhs-search");
    searchBox = null;
    searchInput = null;
    removeRuleStyle(searchRule);
  }

  function visible(element) {
    if (!element?.isConnected) return false;
    // The site also keeps inactive copies inside transparent header wrappers.
    if (element.checkVisibility && !element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
    const rect = element.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return false;
    const style = global.getComputedStyle(element);
    return style.visibility === "visible" && Number(style.opacity) > 0.01;
  }

  function usableInput(node) {
    if (node.disabled || node.readOnly || !visible(node)
      || node.matches?.(':disabled, [inert], [inert] *, [aria-hidden="true"], [aria-hidden="true"] *')) return false;
    // A collapsed, clipped header may contain a full-size input even while
    // hidden. A box already centered with position:fixed escapes that clipping.
    for (let el = node.parentElement; el; el = el.parentElement) {
      const style = global.getComputedStyle(el);
      if (Number(style.opacity) <= 0.01) return false;
      if ((el.clientHeight === 0 && /^(hidden|clip)$/.test(style.overflowY))
        || (el.clientWidth === 0 && /^(hidden|clip)$/.test(style.overflowX))) return false;
      if (style.position === "fixed") break;
    }
    return true;
  }

  function watchSearchVisibility(nodes) {
    if (!global.MutationObserver) return;
    // Resolve class-only layout changes without observing every style mutation
    // in the recommendation feed. The extension's own marker is not watched.
    const watched = new Set();
    for (const node of nodes) {
      for (let el = node; el && !watched.has(el); el = el.parentElement) {
        watched.add(el);
      }
    }
    if (watched.size === watchedSearchNodes.size && [...watched].every(node => watchedSearchNodes.has(node))) return;
    watchedSearchNodes = watched;
    searchObserver ??= new global.MutationObserver(scheduleSearch);
    searchObserver.disconnect();
    const options = {
      attributeFilter: ["id", "class", "style", "hidden", "aria-hidden", "aria-modal", "inert", "readonly", "disabled", "open"]
    };
    for (const node of watched) searchObserver.observe(node, options);
  }

  function searchTransitionFinished(event) {
    if (watchedSearchNodes.has(event.target)) scheduleSearch();
  }

  function alignSearchBox() {
    searchFramePending = false;
    if (!searchRequested || !global.document?.querySelectorAll) return;
    const candidates = [...global.document.querySelectorAll(
      "#global .input-box :is(#search-input-in-feeds, #search-input, #search-input-ai)"
    )];
    const blockers = focusPending
      ? [...global.document.querySelectorAll('dialog[open], [aria-modal="true"], .login-container, .note-detail-mask')]
      : [];
    watchSearchVisibility([...candidates, ...blockers]);
    // The active rule hides alternate boxes, so release it before measuring
    // replacements, even when only the input inside the old wrapper changed.
    if (searchInput && (!candidates.includes(searchInput) || !usableInput(searchInput)
      || searchInput.closest(".input-box") !== searchBox)) releaseSearchBox();
    const input = searchInput || candidates.find(usableInput);
    if (!input) {
      releaseSearchBox();
      return;
    }
    const box = input.closest(".input-box");
    if (box !== searchBox) {
      releaseSearchBox();
      searchBox = box;
      searchInput = input;
      box.setAttribute("data-pure-xhs-search", "");
      ensureRuleStyle(searchRule);
    }
    if (!focusPending || global.document.hidden) return;
    const active = global.document.activeElement;
    if (active && active !== global.document.body && active !== global.document.documentElement) {
      focusPending = false;
      return;
    }
    if (blockers.some(visible)) return;
    focusPending = false;
    input.focus({ preventScroll: true });
  }

  function scheduleSearch() {
    if (!searchRequested || searchFramePending) return;
    searchFramePending = true;
    global.requestAnimationFrame(alignSearchBox);
  }

  const titleSelector = ".feeds-container > .note-item .footer a.title";

  function observeTitles(node) {
    if (node.matches?.(titleSelector)) titleObserver.observe(node);
    for (const title of node.querySelectorAll?.(titleSelector) || []) titleObserver.observe(title);
  }

  function watchTitles(enabled) {
    if (enabled && !titleObserver && global.ResizeObserver) {
      // An empty span or whitespace has no rendered height. Only inspect
      // dimensions so a late title can replace the fallback without reading text.
      titleObserver = new global.ResizeObserver((entries, observer) => {
        if (observer !== titleObserver) return;
        for (const { target, contentRect } of entries) {
          target.toggleAttribute("data-pure-xhs-empty-title", !contentRect.width || !contentRect.height);
        }
      });
      observeTitles(global.document);
    } else if (!enabled && titleObserver) {
      titleObserver.disconnect();
      titleObserver = null;
      for (const title of global.document.querySelectorAll("[data-pure-xhs-empty-title]")) {
        title.removeAttribute("data-pure-xhs-empty-title");
      }
    }
  }

  function reconcileRules() {
    const paused = !practice && isPaused();
    const location = getLocation();
    const settings = { ...currentSettings, ...practice };
    // A mode wins over its conflicting switch without rewriting the user's choice.
    if (settings.textOnly) settings.hideGlobalImages = false;
    const context = { settings, location };
    const wantsSearch = !paused && searchRule.shouldApply(context);
    if (wantsSearch !== searchRequested) {
      searchRequested = wantsSearch;
      focusPending = wantsSearch && !practice;
      if (!wantsSearch) {
        searchObserver?.disconnect();
        watchedSearchNodes.clear();
        releaseSearchBox();
      }
    }
    if (Registry.isHomepage(location) && (settings.hideHomeFeed || wantsSearch)) settings.textOnly = false;
    for (const rule of [...Registry.RULES, textRule]) {
      if (!paused && rule.shouldApply(context)) {
        ensureRuleStyle(rule);
      } else {
        removeRuleStyle(rule);
      }
    }
    watchTitles(!paused && settings.textOnly);
    scheduleSearch();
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
    const shouldRepairHomeFeed = (currentSettings.hideHomeFeed && !normalized.hideHomeFeed)
      || (currentSettings.searchOnly && !normalized.searchOnly && Registry.isHomepage(getLocation()))
      || currentSettings.textOnly !== normalized.textOnly;
    const searchLayoutChanged = currentSettings.hideAskDiandian !== normalized.hideAskDiandian
      && global.document?.querySelector(".ai-feeds-page > .search-layout-wrapper ~ .ai-chat-section");

    currentSettings = normalized;
    reconcileRules();

    if (!isPaused() && shouldRepairHomeFeed) {
      forceHomeFeedLayoutRepair();
    } else if (searchLayoutChanged) {
      // Search cards are positioned by the site using pixel transforms.
      global.requestAnimationFrame(dispatchResizeSignal);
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
    const next = getLocationFingerprint();
    if (next !== lastLocationFingerprint) {
      pausedHere = false;
      global.PureXHSGuide?.dismiss();
    }
    lastLocationFingerprint = next;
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
    handleNavigation();
  }

  function installDomNavigationObserver() {
    if (!global.document || typeof global.MutationObserver !== "function") {
      return;
    }

    const observer = new global.MutationObserver((records) => {
      reconcileWhenLocationChanges();
      if (!searchInput?.isConnected || focusPending) scheduleSearch();
      if (titleObserver) {
        for (const record of records) {
          for (const node of record.addedNodes) if (node.nodeType === 1) observeTitles(node);
        }
      }
    });
    observer.observe(global.document, { childList: true, subtree: true });
  }

  function installNavigationHooks() {
    if (typeof global.addEventListener !== "function") {
      return;
    }

    global.addEventListener("popstate", handleNavigation);
    global.addEventListener("hashchange", handleNavigation);
    global.navigation?.addEventListener("currententrychange", reconcileWhenLocationChanges);
    global.addEventListener("resize", scheduleSearch);
    global.document?.addEventListener?.("visibilitychange", scheduleSearch);
    global.document?.addEventListener?.("transitionend", searchTransitionFinished, true);
    global.document?.addEventListener?.("animationend", searchTransitionFinished, true);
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
      ...Settings.BOOLEAN_KEYS,
      ...Settings.LEGACY_STORAGE_KEYS
    ]);

    onChanged.addListener((changes, areaName) => {
      if (areaName !== "sync" || !Object.keys(changes).some((key) => relevantKeys.has(key))) {
        return;
      }
      void refreshFromStorage();
    });
  }

  function installPauses() {
    Settings.watchPause((deadline) => {
      pausedUntil = deadline;
      if (deadline) pausedHere = false;
      reconcileRules();
      forceHomeFeedLayoutRepair();
    });
    global.addEventListener("pagehide", () => { pausedHere = false; });
    global.addEventListener("pageshow", handleNavigation);
    global.chrome?.runtime?.onMessage?.addListener((message, sender, reply) => {
      if (sender.id !== global.chrome.runtime.id || message?.type !== Settings.PAGE_MESSAGE) return;
      reconcileWhenLocationChanges();
      if (message.action === "pause" || message.action === "resume") {
        pausedHere = message.action === "pause" && pausedUntil <= Date.now();
        reconcileRules();
        forceHomeFeedLayoutRepair();
      }
      reply({ pausedHere });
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
    installPauses();
    void refreshFromStorage();
  }

  global.PureXHSLifecycle = Object.freeze({
    NAVIGATION_EVENT,
    start,
    applySettings,
    reconcileRules,
    forceHomeFeedLayoutRepair,
    previewTour(settings) {
      // Practice is per document. It never overwrites preferences or pauses.
      if (!settings && !practice) return;
      const previous = practice;
      practice = settings;
      focusPending = false;
      reconcileRules();
      // Neither entering nor restoring the original layout may steal focus.
      focusPending = false;
      if (!previous || !settings || previous.hideHomeFeed !== settings.hideHomeFeed || previous.searchOnly !== settings.searchOnly) {
        forceHomeFeedLayoutRepair();
      }
    },
    getSettings() {
      return { ...currentSettings };
    }
  });

  start();
})(globalThis);
