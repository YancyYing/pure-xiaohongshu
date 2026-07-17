(function initializePureXHSPopup(global) {
  "use strict";

  const Settings = global.PureXHSSettings;
  const app = global.document.getElementById("app");
  const status = global.document.getElementById("status");
  const statusText = global.document.getElementById("status-text");
  const settingButtons = Array.from(global.document.querySelectorAll(".setting-switch"));
  const languageToggle = global.document.getElementById("language-toggle");
  const themeToggle = global.document.getElementById("theme-toggle");
  const bilingualCopies = Array.from(global.document.querySelectorAll(".bilingual-copy"));
  const singleCopies = Array.from(global.document.querySelectorAll(".single-copy"));

  const STATUS_MESSAGES = Object.freeze({
    ready: Object.freeze({ zh: "已就绪", en: "Ready" }),
    loading: Object.freeze({ zh: "正在同步", en: "Syncing" }),
    saving: Object.freeze({ zh: "正在保存", en: "Saving" }),
    saved: Object.freeze({ zh: "已保存", en: "Saved" }),
    loadError: Object.freeze({ zh: "同步失败，已使用默认设置", en: "Sync failed; using defaults" }),
    saveError: Object.freeze({ zh: "保存失败，已恢复", en: "Save failed; restored" })
  });
  const THEME_REVEAL_DURATION = 608;
  const THEME_REVEAL_EASING = "cubic-bezier(0.4, 0, 0.2, 1)";

  let state = Settings ? { ...Settings.DEFAULTS } : { uiLanguage: "zh", uiTheme: "light" };
  let currentStatus = "ready";
  let resetStatusTimer = null;

  function secondaryLanguage(language) {
    return language === "en" ? "zh" : "en";
  }

  function htmlLanguage(language) {
    return language === "en" ? "en" : "zh-CN";
  }

  function renderBilingualCopy(copy, language) {
    const primary = copy.querySelector(".copy-primary");
    const secondary = copy.querySelector(".copy-secondary");
    if (!primary || !secondary) {
      return;
    }

    const otherLanguage = secondaryLanguage(language);
    primary.textContent = copy.dataset[`copy${language === "en" ? "En" : "Zh"}`];
    secondary.textContent = copy.dataset[`copy${otherLanguage === "en" ? "En" : "Zh"}`];
    primary.lang = htmlLanguage(language);
    secondary.lang = htmlLanguage(otherLanguage);
  }

  function renderSingleCopy(copy, language) {
    copy.textContent = copy.dataset[`copy${language === "en" ? "En" : "Zh"}`];
    copy.lang = htmlLanguage(language);
  }

  function renderStatus(code, tone) {
    currentStatus = code;
    const language = state.uiLanguage === "en" ? "en" : "zh";
    const otherLanguage = secondaryLanguage(language);
    const message = STATUS_MESSAGES[code] || STATUS_MESSAGES.ready;
    statusText.textContent = `${message[language]} · ${message[otherLanguage]}`;
    status.dataset.tone = tone || (code === "saveError" || code === "loadError" ? "error" : code);
  }

  function renderLanguage() {
    const language = state.uiLanguage === "en" ? "en" : "zh";
    app.dataset.language = language;
    global.document.documentElement.lang = htmlLanguage(language);

    for (const copy of bilingualCopies) {
      renderBilingualCopy(copy, language);
    }

    for (const copy of singleCopies) {
      renderSingleCopy(copy, language);
    }

    const targetLanguage = language === "zh" ? "en" : "zh";
    const languageLabel = language === "zh" ? "切换到英文" : "Switch to Chinese";
    languageToggle.dataset.targetLanguage = targetLanguage;
    languageToggle.setAttribute("aria-label", languageLabel);
    languageToggle.setAttribute("title", languageLabel);

    renderStatus(currentStatus);
  }

  function renderTheme() {
    const theme = state.uiTheme === "dark" ? "dark" : "light";
    const language = state.uiLanguage === "en" ? "en" : "zh";
    const targetTheme = theme === "light" ? "dark" : "light";
    const themeLabel = language === "zh"
      ? (targetTheme === "dark" ? "切换到深色模式" : "切换到浅色模式")
      : (targetTheme === "dark" ? "Switch to dark mode" : "Switch to light mode");
    app.dataset.theme = theme;
    themeToggle.dataset.targetTheme = targetTheme;
    themeToggle.setAttribute("aria-label", themeLabel);
    themeToggle.setAttribute("title", themeLabel);
  }

  function renderSettings() {
    for (const button of settingButtons) {
      const value = Boolean(state[button.dataset.setting]);
      button.setAttribute("aria-checked", String(value));
    }
  }

  function renderAll() {
    renderSettings();
    renderLanguage();
    renderTheme();
  }

  function scheduleReadyStatus() {
    if (resetStatusTimer !== null) {
      global.clearTimeout(resetStatusTimer);
    }
    resetStatusTimer = global.setTimeout(() => renderStatus("ready", "ready"), 1100);
  }

  function shouldReduceMotion() {
    return typeof global.matchMedia === "function"
      && global.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function commitTheme(nextTheme) {
    state.uiTheme = nextTheme;
    renderAll();
  }

  function revealGeometry(button, bounds, activationEvent) {
    const rect = button.getBoundingClientRect();
    const centerX = rect.left + (rect.width / 2);
    const centerY = rect.top + (rect.height / 2);
    const right = Number.isFinite(rect.right) ? rect.right : rect.left + rect.width;
    const bottom = Number.isFinite(rect.bottom) ? rect.bottom : rect.top + rect.height;
    const pointerIsInsideButton = activationEvent
      && activationEvent.detail > 0
      && Number.isFinite(activationEvent.clientX)
      && Number.isFinite(activationEvent.clientY)
      && activationEvent.clientX >= rect.left
      && activationEvent.clientX <= right
      && activationEvent.clientY >= rect.top
      && activationEvent.clientY <= bottom;
    const viewportX = pointerIsInsideButton ? activationEvent.clientX : centerX;
    const viewportY = pointerIsInsideButton ? activationEvent.clientY : centerY;
    const localX = viewportX - bounds.left;
    const localY = viewportY - bounds.top;
    if (![viewportX, viewportY, localX, localY, bounds.width, bounds.height].every(Number.isFinite)) {
      return null;
    }
    return {
      viewportX,
      viewportY,
      localX,
      localY,
      radius: Math.ceil(Math.hypot(
        Math.max(localX, bounds.width - localX),
        Math.max(localY, bounds.height - localY)
      )) + 2
    };
  }

  async function runCloneThemeReveal(nextTheme, button, activationEvent) {
    const body = global.document.body;
    if (!body
      || typeof body.appendChild !== "function"
      || typeof app.cloneNode !== "function"
      || typeof app.getBoundingClientRect !== "function") {
      return false;
    }

    const appRect = app.getBoundingClientRect();
    const geometry = revealGeometry(button, appRect, activationEvent);
    if (!geometry) {
      return false;
    }
    const clone = app.cloneNode(true);
    clone.removeAttribute("id");
    clone.setAttribute("aria-hidden", "true");
    clone.dataset.theme = nextTheme;
    clone.classList.add("theme-reveal-clone");
    for (const identifiedNode of clone.querySelectorAll("[id]")) {
      identifiedNode.removeAttribute("id");
    }

    Object.assign(clone.style, {
      left: `${appRect.left}px`,
      top: `${appRect.top}px`,
      width: `${appRect.width}px`,
      height: `${appRect.height}px`,
      clipPath: `circle(0 at ${geometry.localX}px ${geometry.localY}px)`
    });
    body.appendChild(clone);
    clone.scrollTop = app.scrollTop;

    if (typeof clone.animate !== "function") {
      clone.remove();
      return false;
    }

    try {
      const animation = clone.animate([
        { clipPath: `circle(0 at ${geometry.localX}px ${geometry.localY}px)` },
        { clipPath: `circle(${geometry.radius}px at ${geometry.localX}px ${geometry.localY}px)` }
      ], {
        duration: THEME_REVEAL_DURATION,
        easing: THEME_REVEAL_EASING,
        fill: "both"
      });
      await animation.finished;
      commitTheme(nextTheme);
      return true;
    } catch (error) {
      return false;
    } finally {
      clone.remove();
    }
  }

  async function runNativeThemeReveal(nextTheme, button, activationEvent) {
    const root = global.document.documentElement;
    const startViewTransition = global.document.startViewTransition;
    if (typeof startViewTransition !== "function"
      || !root
      || typeof root.animate !== "function"
      || typeof app.getBoundingClientRect !== "function") {
      return false;
    }

    const geometry = revealGeometry(button, app.getBoundingClientRect(), activationEvent);
    if (!geometry) {
      return false;
    }

    let transition;
    try {
      transition = startViewTransition.call(global.document, () => commitTheme(nextTheme));
    } catch (error) {
      return false;
    }

    try {
      await transition.ready;
      const animation = root.animate([
        { clipPath: `circle(0 at ${geometry.viewportX}px ${geometry.viewportY}px)` },
        { clipPath: `circle(${geometry.radius}px at ${geometry.viewportX}px ${geometry.viewportY}px)` }
      ], {
        duration: THEME_REVEAL_DURATION,
        easing: THEME_REVEAL_EASING,
        fill: "both",
        pseudoElement: "::view-transition-new(root)"
      });
      await animation.finished;
    } catch (error) {
      // The DOM update is still valid when the visual enhancement is skipped.
    }

    try {
      await transition.finished;
    } catch (error) {
      // A skipped transition still runs its update callback, so the theme is committed.
    }
    return true;
  }

  async function applyThemeWithReveal(nextTheme, button, activationEvent) {
    if (shouldReduceMotion()
      || typeof button.getBoundingClientRect !== "function") {
      commitTheme(nextTheme);
      return;
    }

    if (await runNativeThemeReveal(nextTheme, button, activationEvent)) {
      return;
    }

    if (!await runCloneThemeReveal(nextTheme, button, activationEvent)) {
      commitTheme(nextTheme);
    }
  }

  async function saveBooleanSetting(button) {
    const key = button.dataset.setting;
    const previousValue = Boolean(state[key]);
    const nextValue = !previousValue;

    state[key] = nextValue;
    button.setAttribute("aria-checked", String(nextValue));
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    renderStatus("saving", "saving");

    try {
      await Settings.save({ [key]: nextValue });
      renderStatus("saved", "ready");
      scheduleReadyStatus();
    } catch (error) {
      state[key] = previousValue;
      button.setAttribute("aria-checked", String(previousValue));
      renderStatus("saveError", "error");
    } finally {
      button.disabled = false;
      button.removeAttribute("aria-busy");
    }
  }

  async function saveUiPreference(key, nextValue, button, activationEvent) {
    if (nextValue === state[key]) {
      return;
    }

    const previousValue = state[key];
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    renderStatus("saving", "saving");
    if (key === "uiTheme") {
      await applyThemeWithReveal(nextValue, button, activationEvent);
    } else {
      state[key] = nextValue;
      renderAll();
    }

    try {
      await Settings.save({ [key]: nextValue });
      renderStatus("saved", "ready");
      scheduleReadyStatus();
    } catch (error) {
      state[key] = previousValue;
      renderAll();
      renderStatus("saveError", "error");
    } finally {
      button.disabled = false;
      button.removeAttribute("aria-busy");
    }
  }

  function installEventListeners() {
    for (const button of settingButtons) {
      button.addEventListener("click", () => {
        if (Settings) {
          void saveBooleanSetting(button);
        }
      });
    }

    languageToggle.addEventListener("click", () => {
      if (Settings) {
        const nextLanguage = state.uiLanguage === "en" ? "zh" : "en";
        void saveUiPreference("uiLanguage", nextLanguage, languageToggle);
      }
    });

    themeToggle.addEventListener("click", (event) => {
      if (Settings) {
        const nextTheme = state.uiTheme === "dark" ? "light" : "dark";
        void saveUiPreference("uiTheme", nextTheme, themeToggle, event);
      }
    });

    const onChanged = global.chrome
      && global.chrome.storage
      && global.chrome.storage.onChanged;
    if (onChanged && typeof onChanged.addListener === "function") {
      onChanged.addListener((changes, areaName) => {
        if (areaName !== "sync") {
          return;
        }

        let changed = false;
        for (const key of Settings.SETTING_KEYS) {
          if (changes[key] && typeof changes[key].newValue === "boolean") {
            state[key] = changes[key].newValue;
            changed = true;
          }
        }
        if (changes.uiLanguage && Settings.UI_LANGUAGES.includes(changes.uiLanguage.newValue)) {
          state.uiLanguage = changes.uiLanguage.newValue;
          changed = true;
        }
        if (changes.uiTheme && Settings.UI_THEMES.includes(changes.uiTheme.newValue)) {
          state.uiTheme = changes.uiTheme.newValue;
          changed = true;
        }
        if (changed) {
          renderAll();
        }
      });
    }
  }

  async function hydrate() {
    if (!Settings) {
      for (const button of [...settingButtons, languageToggle, themeToggle]) {
        button.disabled = true;
      }
      renderStatus("loadError", "error");
      return;
    }

    renderStatus("loading", "saving");
    try {
      state = await Settings.load({ migrate: true });
      renderAll();
      renderStatus("ready", "ready");
    } catch (error) {
      renderAll();
      renderStatus("loadError", "error");
    }
  }

  installEventListeners();

  // Let the complete static HTML render once before async storage migration begins.
  if (typeof global.requestAnimationFrame === "function") {
    global.requestAnimationFrame(() => void hydrate());
  } else {
    global.setTimeout(() => void hydrate(), 0);
  }
})(globalThis);
