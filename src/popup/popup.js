(function initializePureXHSPopup(global) {
  "use strict";

  const Settings = global.PureXHSSettings;
  const app = global.document.getElementById("app");
  const status = global.document.getElementById("status");
  const statusText = global.document.getElementById("status-text");
  const header = global.document.getElementById("app-header");
  const preferenceError = global.document.getElementById("preference-error");
  const settingButtons = Array.from(global.document.querySelectorAll(".setting-switch"));
  const languageToggle = global.document.getElementById("language-toggle");
  const themeToggle = global.document.getElementById("theme-toggle");
  const bilingualCopies = Array.from(global.document.querySelectorAll(".bilingual-copy"));
  const singleCopies = Array.from(global.document.querySelectorAll(".single-copy"));
  const modeInputs = Array.from(global.document.querySelectorAll(".mode-options input"));
  const pauseCard = global.document.getElementById("pause-card");
  const pauseOptions = global.document.getElementById("pause-options");
  const pauseButtons = Array.from(global.document.querySelectorAll("[data-pause]"));
  const pauseTitle = global.document.getElementById("pause-title");
  const pauseClock = global.document.getElementById("pause-clock");
  const pauseInfo = global.document.getElementById("pause-info");
  const resumeButton = global.document.getElementById("resume");
  let pausedHere = false;
  let pausedUntil = 0;
  let pauseError = "";
  let updatingPause = false;
  let pauseRevision = 0;
  let clockTimer;
  const guideOpen = global.document.getElementById("guide-open");
  const guideInfo = global.document.getElementById("guide-info");

  const STATUS_MESSAGES = Object.freeze({
    ready: Object.freeze({ zh: "已就绪", en: "Ready" }),
    loading: Object.freeze({ zh: "正在同步", en: "Syncing" }),
    saving: Object.freeze({ zh: "正在保存", en: "Saving" }),
    saved: Object.freeze({ zh: "已保存", en: "Saved" }),
    loadError: Object.freeze({ zh: "同步失败，已使用默认设置", en: "Sync failed. Using defaults." }),
    saveError: Object.freeze({ zh: "保存失败，已恢复原设置", en: "Save failed. Previous setting restored." })
  });
  const THEME_REVEAL_DURATION = 240;
  const THEME_REVEAL_EASING = "cubic-bezier(0.4, 0, 0.2, 1)";

  let state = Settings ? { ...Settings.DEFAULTS } : { uiLanguage: "zh", uiTheme: "light" };
  let currentStatus = "loading";
  let resetStatusTimer = null;
  let activeReveal = null;
  const savingPreferences = new Set();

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

  function renderStatus(code, tone, control) {
    if (resetStatusTimer !== null && code !== "saved") {
      global.clearTimeout(resetStatusTimer);
      resetStatusTimer = null;
    }
    currentStatus = code;
    const language = state.uiLanguage === "en" ? "en" : "zh";
    const otherLanguage = secondaryLanguage(language);
    const message = STATUS_MESSAGES[code] || STATUS_MESSAGES.ready;
    statusText.textContent = `${message[language]} · ${message[otherLanguage]}`;
    status.dataset.tone = tone || (code === "saveError" || code === "loadError" ? "error" : code);
    // The live region stays in the footer. Mirror errors beside the affected
    // control so a failed save is visible even at the top of the scroll area.
    preferenceError.hidden = true;
    if (status.dataset.tone !== "error") {
      return;
    }
    const viewport = app.getBoundingClientRect();
    if (status.getBoundingClientRect().bottom <= viewport.bottom) {
      return;
    }
    preferenceError.textContent = message[language];
    if (control || code === "loadError") {
      const anchor = control?.dataset.setting ? control : control?.closest?.(".mode-row, .group-heading") || header;
      anchor.after(preferenceError);
    }
    preferenceError.hidden = false;
    if (control && control === global.document.activeElement) {
      const row = control.getBoundingClientRect();
      if (row.bottom > viewport.top && row.top < viewport.bottom) {
        preferenceError.scrollIntoView({ block: "nearest" });
      }
    }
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

    renderSettings();
    renderPause();
    renderTour();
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

  const groupButtons = Array.from(global.document.querySelectorAll("[data-group-toggle]"));
  function groupKeys(group) {
    return Settings.SETTING_DEFINITIONS.filter(item => item.group === group).map(item => item.key);
  }

  function renderSettings() {
    const values = tour ? tour.settings : state;
    // Older versions allowed search-only with either feed preference.
    // Display both combinations without rewriting them on popup open.
    const homeLayout = values.searchOnly ? "on" : values.hideHomeFeed ? "hide" : "off";
    for (const input of modeInputs) {
      if (input.name === "searchOnly") {
        input.checked = input.value === homeLayout;
        const hint = global.document.getElementById(input.getAttribute("aria-describedby"));
        hint.setAttribute("aria-hidden", String(!input.checked));
      } else {
        input.checked = values[input.name] === (input.value === "on");
        global.document.getElementById(input.name + "-note").hidden = !values[input.name];
      }
    }
    for (const button of settingButtons) {
      const value = Boolean(values[button.dataset.setting]);
      button.setAttribute("aria-checked", String(value));
      button.hidden = button.dataset.setting === "hideGlobalImages" && values.textOnly;
    }
    for (const button of groupButtons) {
      const group = button.dataset.groupToggle;
      const hidden = groupKeys(group).every(key => values[key]);
      const zh = state.uiLanguage === "zh";
      button.textContent = hidden ? (zh ? "全部显示" : "Show all") : (zh ? "一键隐藏" : "Hide all");
      const name = Settings.GROUPS.find(item => item.id === group);
      button.setAttribute("aria-label", button.textContent + " · " + (zh ? name.titleZh : name.titleEn));
    }
  }

  // Both the tour and everyday use share the same controls. Only temporary
  // values go to the connected home page or local example during a lesson.
  const tourGroups = ["sidebar", "search", "home"];
  const tourKeys = Settings ? [...groupKeys("sidebar"), ...groupKeys("search")] : [];
  const tourCard = global.document.getElementById("tour-card");
  const tourStart = global.document.getElementById("tour-start");
  const tourSkip = global.document.getElementById("tour-skip");
  const tourBack = global.document.getElementById("tour-back");
  const tourExit = global.document.getElementById("tour-exit");
  const tourNext = global.document.getElementById("tour-next");
  const tourActions = global.document.getElementById("tour-actions");
  const tourTitle = global.document.getElementById("tour-title");
  const tourHint = global.document.getElementById("tour-hint");
  const tourPosition = global.document.getElementById("tour-position");
  const tourPrivacy = global.document.getElementById("tour-privacy");
  const tourSite = global.document.getElementById("tour-site");
  let tour = null;
  let pendingPort = null;
  let invitation = false;
  let outsideSite = false;
  let tourAttempt = 0;

  function renderTour() {
    if (!tourCard) return;
    const t = (zh, en) => state.uiLanguage === "en" ? en : zh;
    const step = tour?.step;
    tourCard.hidden = !tour && !invitation;
    guideOpen.setAttribute("aria-expanded", String(!tourCard.hidden));
    tourStart.hidden = tourSkip.hidden = !invitation;
    tourBack.hidden = !tour || step === 1;
    tourActions.hidden = tourExit.hidden = !tour;
    tourExit.textContent = t("退出", "Exit");
    tourPosition.textContent = tour ? step + " / " + tourGroups.length : "";
    for (const el of app.querySelectorAll("[data-tour-target]")) el.removeAttribute("data-tour-target");
    if (!tour) {
      delete app.dataset.tour;
      tourTitle.textContent = t("三步，整理你的小红书首页", "Tidy up your home page in three steps");
      tourHint.textContent = t("已登录时会在小红书首页练习，必要时另开首页。也可用本地示例，退出即恢复。",
        "Use your signed-in home page (a new tab may open) or a local demo. Your settings stay intact.");
      return;
    }
    app.dataset.tour = step;
    const group = tourGroups[step - 1];
    const tried = tour.tried.has(step);
    const home = group === "home";
    tourPrivacy.textContent = tour.live
      ? t("首页练习，退出即恢复", "Live preview · No changes")
      : t("本地示例，不改设置", "Local demo · No changes");
    if (tourSite) {
      tourSite.hidden = tour.live || !tour.toolbar || step !== 1;
      tourSite.textContent = t("打开小红书", "Open Xiaohongshu");
    }
    tourNext.disabled = !home && !tried;
    tourNext.textContent = home ? (tried ? t("结束练习", "End tour") : t("跳过这步", "Skip step")) : t("下一步", "Next");
    if (home) {
      tourTitle.textContent = tried ? t("这次练习不会保存", "This is a preview")
        : t("只想查点东西？", "Just here to search?");
      tourHint.textContent = tried
        ? t("结束后会恢复原样。想长期使用，在面板里再选一次。", "End the tour to restore your page. Choose the layout again in the panel to keep it.")
        : t("在面板点「只搜不逛」，看看只留搜索框的首页。", "Choose Search only in the panel to try a home page with just a search box.");
      const searchOnly = modeInputs.find(input => input.name === "searchOnly" && input.value === "on");
      (tried ? tourNext : searchOnly).setAttribute("data-tour-target", "");
      sendTourAnchor();
      return;
    }
    const search = group === "search";
    const keys = groupKeys(group);
    const count = keys.filter(key => tour.settings[key]).length;
    const all = count === keys.length;
    tourTitle.textContent = search ? t("想让搜索框清爽一点？", "Want a cleaner search box?")
      : t("想少看短视频和直播？", "Fewer videos and live streams?");
    tourHint.textContent = search
      ? t("在面板试试「隐藏搜索历史」，或点「一键隐藏」。", "Try Hide search history in the panel, or choose Hide all.")
      : t("在面板点「一键隐藏」，也可以单独隐藏入口。", "Choose Hide all in the panel, or hide individual shortcuts.");
    if (tried) {
      tourTitle.textContent = count
        ? t("已隐藏 " + count + " 项", count + (count === 1 ? " item hidden" : " items hidden"))
        : t("这组已全部显示", "All items visible");
      tourHint.textContent = search
        ? t("隐藏历史不会删除记录。点「下一步」试试首页布局。", "Hidden history is never deleted. Choose Next to try home layouts.")
        : t("「我」入口会保留。点「下一步」整理搜索框。", "Your profile stays accessible. Choose Next to tidy up search.");
    }
    const toggle = groupButtons.find(button => button.dataset.groupToggle === group);
    (all ? tourNext : toggle).setAttribute("data-tour-target", "");
    sendTourAnchor();
  }

  function sendTourAnchor() {
    if (!tour?.port) return;
    const target = app.querySelector("[data-tour-target]") || tourExit;
    const rect = target.getBoundingClientRect();
    const anchor = {
      x: global.screenX, y: global.screenY, width: global.outerWidth, height: global.outerHeight,
      viewport: global.innerHeight, innerWidth: global.innerWidth, scale: global.devicePixelRatio,
      top: rect.top, h: rect.height, toolbar: tour.toolbar
    };
    // Retain the layout on Back but stop applying it while the user needs
    // the sidebar or dropdown. Never send a stored preference to the page.
    const scene = tourGroups[tour.step - 1];
    const keys = scene === "home" ? [...tourKeys, "searchOnly", "hideHomeFeed"] : tourKeys;
    const settings = Object.fromEntries(keys.map(key => [key, tour.settings[key]]));
    try {
      tour.port.postMessage({
        anchor, language: state.uiLanguage, step: tour.step, settings, scene,
        title: tourTitle.textContent, hint: tourHint.textContent
      });
    } catch {
      stopTour();
    }
  }

  function stopTour() {
    const current = tour;
    tour = null;
    invitation = false;
    const port = pendingPort || current?.port;
    pendingPort = null;
    tourAttempt++;
    port?.disconnect();
    renderSettings();
    renderPause();
    renderTour();
    if (current) app.scrollTop = current.scroll;
    guideOpen.focus({ preventScroll: true });
  }

  function setTourStep(step) {
    if (!tour || !tourGroups[step - 1]) return;
    tour.step = step;
    app.scrollTop = 0;
    renderSettings();
    renderTour();
    app.querySelector("[data-tour-target]")?.focus({ preventScroll: true });
  }

  function toggleSettings(keys, control) {
    const values = tour ? tour.settings : state;
    const next = !keys.every(key => values[key]);
    if (!tour) return void savePreference(Object.fromEntries(keys.map(key => [key, next])), control);
    for (const key of keys) values[key] = next;
    tour.tried.add(tour.step);
    renderSettings();
    renderTour();
  }

  const demoPath = "/src/content/demo.html";
  function isDemoTab(tabId) {
    // getViews is limited to documents owned by this extension.
    return Number.isInteger(tabId) && global.chrome.extension?.getViews?.({ type: "tab", tabId })
      .some(view => view.location.pathname === demoPath);
  }

  async function launchDemoTab(tabId, attempt) {
    try {
      const [active] = await global.chrome.tabs.query({ active: true, currentWindow: true });
      if (attempt !== tourAttempt || active?.id !== tabId) return;
      await global.chrome.tabs.create({ url: global.chrome.runtime.getURL(demoPath + "#start") });
    } catch {
      guideInfo.hidden = false;
    }
  }

  async function probeTab(id) {
    try {
      return await Promise.race([
        global.chrome.tabs.sendMessage(id, { type: "pure-xhs:guide-status" }, { frameId: 0 }),
        new Promise(resolve => global.setTimeout(() => resolve(null), 450))
      ]);
    } catch {
      return null; // No matching content script.
    }
  }

  // Only a deliberate tour request checks for a signed-in page. Ask our
  // own content scripts for booleans, never tab titles, URLs or account IDs.
  async function shouldOpenHome(tab) {
    const current = await probeTab(tab.id);
    if (current?.live || current?.login) return false;
    if (current?.signedIn) return true;
    const candidates = await global.chrome.tabs.query({ currentWindow: true, discarded: false });
    const results = await Promise.all(candidates.filter(other => other.id !== tab.id)
      .map(other => probeTab(other.id)));
    return results.some(status => status?.signedIn);
  }

  async function requestHome(tabId, explicit) {
    try {
      return await global.chrome.runtime.sendMessage({ type: "pure-xhs:open-home", tabId, explicit });
    } catch {
      return false;
    }
  }

  async function continueHomeTour() {
    if (!global.chrome?.extension?.getViews?.({ type: "popup" }).includes(global)) return false;
    const [active] = await global.chrome.tabs.query({ active: true, currentWindow: true });
    if (!active || tourAttempt) return false;
    try {
      const requested = await global.chrome.runtime.sendMessage({ type: "pure-xhs:continue-tour", tabId: active.id });
      if (!requested || tourAttempt) return false;
      await openGuide(true);
      return true;
    } catch {
      return false;
    }
  }

  async function openGuide(continuing = false) {
    if (tour || pendingPort) return;
    stopThemeReveal();
    const attempt = ++tourAttempt;
    guideInfo.hidden = true;
    try {
      const [tab] = await global.chrome.tabs.query({ active: true, currentWindow: true });
      if (attempt !== tourAttempt) return;
      if (!Number.isInteger(tab?.id)) throw new Error("No active tab.");
      const demo = isDemoTab(tab.id);
      const toolbar = global.chrome.extension?.getViews?.({ type: "popup" }).includes(global) ?? false;
      if (toolbar && !demo && continuing !== true) {
        const openHome = await shouldOpenHome(tab);
        if (attempt !== tourAttempt) return;
        if (openHome && await requestHome(tab.id, false)) return;
      }
      if (outsideSite && !demo) {
        await launchDemoTab(tab.id, attempt);
        return;
      }
      const port = demo
        ? global.chrome.runtime.connect({ name: Settings.GUIDE_MESSAGE + ":" + tab.id })
        : global.chrome.tabs.connect(tab.id, { name: Settings.GUIDE_MESSAGE, frameId: 0 });
      pendingPort = port;
      port.onDisconnect.addListener(() => {
        void global.chrome.runtime.lastError;
        if (pendingPort === port) {
          pendingPort = null;
          if (demo) guideInfo.hidden = false;
          else void launchDemoTab(tab.id, attempt);
        } else if (tour?.port === port) {
          tour.port = null;
          stopTour();
        }
      });
      port.onMessage.addListener(message => {
        if (message?.ready !== true || pendingPort !== port) return;
        pendingPort = null;
        invitation = false;
        tour = { port, toolbar, live: message.live === true, scroll: app.scrollTop, step: 1, tried: new Set(),
          settings: Object.fromEntries(Settings.BOOLEAN_KEYS.map(key => [key, false])) };
        void global.chrome.storage.local.set({ guideSeen: true }).catch(() => {});
        // Chrome can report provisional coordinates while opening a native
        // popup. Measure after layout and recheck once its frame settles.
        if (toolbar) {
          const start = () => {
            if (tour?.port !== port) return;
            setTourStep(1);
            global.setTimeout(() => { if (tour?.port === port) sendTourAnchor(); }, 120);
          };
          global.requestAnimationFrame(() => global.requestAnimationFrame(start));
        } else setTourStep(1);
      });
    } catch {
      pendingPort = null;
      guideInfo.hidden = false;
    }
  }

  function installTour() {
    if (!tourCard || !Settings) return;
    guideOpen.addEventListener("click", openGuide);
    tourStart.addEventListener("click", openGuide);
    tourSite?.addEventListener("click", async () => {
      const session = tour;
      const [tab] = await global.chrome.tabs.query({ active: true, currentWindow: true });
      if (session && tour === session && tab && !await requestHome(tab.id, true)) stopTour();
    });
    tourSkip.addEventListener("click", stopTour);
    tourExit.addEventListener("click", stopTour);
    app.addEventListener("scroll", sendTourAnchor, { passive: true });
    global.addEventListener("resize", sendTourAnchor);
    tourBack.addEventListener("click", () => {
      if (tour) setTourStep(tour.step - 1);
    });
    tourNext.addEventListener("click", () => {
      if (!tour) return;
      if (tour.step === tourGroups.length) stopTour();
      else if (tour.tried.has(tour.step)) setTourStep(tour.step + 1);
    });
    global.document.addEventListener("keydown", event => {
      if ((tour || invitation) && event.key === "Escape") {
        event.preventDefault();
        stopTour();
      }
    });
    global.addEventListener("pagehide", () => {
      const port = pendingPort || tour?.port;
      pendingPort = null;
      tour = null;
      port?.disconnect();
    });
  }

  async function offerTourOutsideSite() {
    // A normal tab containing the popup document is not the toolbar. Opening
    // a local demo is always initiated by the user clicking a tour control.
    if (!global.chrome?.tabs?.getCurrent || await global.chrome.tabs.getCurrent()) return;
    const [tab] = await global.chrome.tabs.query({ active: true, currentWindow: true });
    if (tourAttempt) return;
    if (isDemoTab(tab?.id)) {
      await openGuide();
    } else {
      outsideSite = true;
      await offerTour();
    }
  }

  async function offerTour() {
    if (!tourCard || !global.chrome?.storage?.local || tourAttempt) return;
    try {
      const { guideSeen } = await global.chrome.storage.local.get("guideSeen");
      if (guideSeen || tourAttempt || app.scrollTop) return;
      invitation = true;
      renderTour();
      await global.chrome.storage.local.set({ guideSeen: true });
    } catch {
      // The permanent replay button remains available.
    }
  }

  function updateClock() {
    global.clearTimeout(clockTimer);
    const ms = pausedUntil - Date.now();
    if (ms <= 0) {
      if (pausedUntil) {
        pausedUntil = 0;
        renderPause();
      }
      return;
    }
    const seconds = Math.ceil(ms / 1000);
    pauseClock.textContent = [Math.floor(seconds / 60), seconds % 60]
      .map((part) => String(part).padStart(2, "0")).join(":");
    clockTimer = global.setTimeout(updateClock, ms % 1000 || 1000);
  }

  function renderPause() {
    if (!pauseCard) return;
    if (tour) {
      global.clearTimeout(clockTimer);
      return;
    }
    const zh = state.uiLanguage !== "en";
    const timed = pausedUntil > Date.now();
    const active = timed || pausedHere;
    const pageHint = zh ? "仅此页，刷新或换页后恢复净化。" : "Cleanup resumes on refresh or navigation.";
    const timerHint = zh ? "本浏览器的所有小红书标签页，到时自动恢复净化。" : "Cleanup resumes automatically in all Xiaohongshu tabs.";
    pauseTitle.textContent = active
      ? (zh ? "已暂停净化" : "Paused")
      : (zh ? "临时恢复" : "Pause");
    for (const button of pauseButtons) {
      button.title = button.dataset.pause === "page" ? pageHint : timerHint;
    }
    pauseCard.dataset.active = String(active);
    pauseOptions.hidden = active;
    pauseClock.hidden = !timed;
    resumeButton.hidden = !active;
    pauseInfo.hidden = !active && !pauseError;
    pauseInfo.dataset.error = String(Boolean(pauseError));
    pauseInfo.textContent = pauseError === "page"
      ? (zh ? "请在小红书网页版使用。已打开时请刷新页面。" : "Open or refresh a Xiaohongshu tab and try again.")
      : pauseError ? (zh ? "未能更改暂停时间，请重试。" : "Could not change the timer. Try again.")
        : timed ? timerHint : pausedHere ? pageHint : "";
    updateClock();
  }

  async function messageActivePage(message) {
    const [tab] = await global.chrome.tabs.query({ active: true, currentWindow: true });
    if (!Number.isInteger(tab?.id)) throw new Error("No active tab.");
    return global.chrome.tabs.sendMessage(tab.id, message, { frameId: 0 });
  }

  async function pageAction(action) {
    const response = await messageActivePage({ type: Settings.PAGE_MESSAGE, action });
    if (typeof response?.pausedHere !== "boolean") throw new Error("No page response.");
    return response.pausedHere;
  }

  async function changePause(action) {
    if (tour) return;
    if (updatingPause) return;
    stopThemeReveal();
    updatingPause = true;
    pauseRevision++;
    pauseError = "";
    const forPage = action === "page" || (action === "resume" && pausedHere && !pausedUntil);
    const keepFocus = pauseCard.contains(global.document.activeElement);
    try {
      if (forPage) {
        pausedHere = await pageAction(action === "page" ? "pause" : "resume");
      } else {
        pausedUntil = await Settings.setPauseMinutes(action === "resume" ? 0 : Number(action));
        pausedHere = false;
      }
    } catch {
      pauseError = forPage ? "page" : "timer";
    } finally {
      updatingPause = false;
      renderPause();
      if (keepFocus && !pauseError) (resumeButton.hidden ? pauseButtons[0] : resumeButton).focus({ preventScroll: true });
    }
  }

  function installPauseControls() {
    if (!pauseCard || !Settings) return;
    Settings.watchPause((deadline) => {
      pausedUntil = deadline;
      if (deadline) {
        pausedHere = false;
        pauseRevision++;
      }
      pauseError = "";
      renderPause();
    });
    const revision = pauseRevision;
    void pageAction("status").then((paused) => {
      if (revision === pauseRevision && !pausedUntil) {
        pausedHere = paused;
        renderPause();
      }
      void continueHomeTour().then(started => { if (!started) void offerTour(); });
    }).catch(offerTourOutsideSite).catch(() => {}); // Unsupported tab or closing popup.
    for (const button of pauseButtons) {
      button.addEventListener("click", () => void changePause(button.dataset.pause));
    }
    resumeButton.addEventListener("click", () => void changePause("resume"));
  }

  function renderAll() {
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
      localX,
      localY,
      radius: Math.ceil(Math.hypot(
        Math.max(localX, bounds.width - localX),
        Math.max(localY, bounds.height - localY)
      )) + 2
    };
  }

  function stopThemeReveal() {
    if (!activeReveal) {
      return;
    }
    const { animation, clone } = activeReveal;
    activeReveal = null;
    animation.cancel();
    clone.remove();
  }

  // Only the old appearance is animated. The live popup stays clickable throughout.
  function startThemeReveal(activationEvent) {
    if (shouldReduceMotion()
      || typeof themeToggle.getBoundingClientRect !== "function"
      || typeof app.getBoundingClientRect !== "function"
      || typeof app.cloneNode !== "function") {
      return;
    }

    const bounds = app.getBoundingClientRect();
    const geometry = revealGeometry(themeToggle, bounds, activationEvent);
    if (!geometry) {
      return;
    }

    const clone = app.cloneNode(true);
    if (typeof clone.animate !== "function") {
      return;
    }
    clone.removeAttribute("id");
    clone.setAttribute("aria-hidden", "true");
    clone.inert = true;
    clone.classList.add("theme-reveal-clone");
    for (const node of clone.querySelectorAll("[id]")) {
      node.removeAttribute("id");
    }
    // A second checked radio with the same name would uncheck the live one.
    for (const input of clone.querySelectorAll("input[name]")) input.removeAttribute("name");
    Object.assign(clone.style, {
      left: `${bounds.left}px`,
      top: `${bounds.top}px`,
      width: `${bounds.width}px`,
      height: `${bounds.height}px`
    });
    clone.style.setProperty("--theme-origin", `${geometry.localX}px ${geometry.localY}px`);
    global.document.body.appendChild(clone);
    clone.scrollTop = app.scrollTop;

    function cleanup() {
      clone.remove();
      if (activeReveal?.clone === clone) {
        activeReveal = null;
      }
    }

    try {
      const animation = clone.animate([
        { "--theme-radius": "0px" },
        { "--theme-radius": `${geometry.radius}px` }
      ], {
        duration: THEME_REVEAL_DURATION,
        easing: THEME_REVEAL_EASING,
        fill: "both"
      });
      activeReveal = { animation, clone };
      animation.finished.then(cleanup, cleanup);
    } catch {
      cleanup();
    }
  }

  async function savePreference(changes, control, activationEvent) {
    if (tour) return;
    const keys = Object.keys(changes);
    const saved = new Map(keys.filter(k => !savingPreferences.has(k)).map(k => [k, state[k]]));
    if (activeReveal) {
      // A second action interrupts the reveal without flashing a fresh full-size mask.
      stopThemeReveal();
    } else if (changes.uiTheme) {
      startThemeReveal(activationEvent);
    }
    Object.assign(state, changes);
    if (changes.uiTheme) {
      renderTheme();
    } else if (changes.uiLanguage) {
      renderAll();
    } else {
      renderSettings();
    }

    // Keep one write per key in flight. Further clicks update the UI immediately
    // and only the latest choice needs to be written after the pending save.
    if (!saved.size) return;
    for (const k of saved.keys()) savingPreferences.add(k);
    control.setAttribute("aria-busy", "true");
    renderStatus("saving", "saving");
    try {
      if (initialLoad) {
        const stored = await initialLoad;
        for (const k of saved.keys()) saved.set(k, stored?.[k] ?? saved.get(k));
      }
      // Save a group atomically. Clicks during this write are coalesced
      // into the next patch without blocking the other groups.
      while (true) {
        const delta = [...saved.keys()].filter(k => state[k] !== saved.get(k));
        if (!delta.length) break;
        const patch = Object.fromEntries(delta.map(k => [k, state[k]]));
        await Settings.save(patch);
        for (const k of delta) saved.set(k, patch[k]);
      }
    } catch {
      stopThemeReveal();
      for (const [key, savedValue] of saved) state[key] = savedValue;
      renderAll();
      renderStatus("saveError", "error", control);
      return;
    } finally {
      for (const k of saved.keys()) savingPreferences.delete(k);
      control.removeAttribute("aria-busy");
    }
    if (savingPreferences.size === 0 && currentStatus !== "saveError") {
      renderStatus("saved", "ready");
      scheduleReadyStatus();
    }
  }

  function installEventListeners() {
    app.addEventListener("scroll", stopThemeReveal, { passive: true });
    installPauseControls();
    installTour();
    for (const input of modeInputs) {
      input.addEventListener("change", () => {
        if (!Settings || !input.checked) return;
        const changes = input.name === "searchOnly"
          ? { searchOnly: input.value === "on", hideHomeFeed: input.value !== "off" }
          : { [input.name]: input.value === "on" };
        if (!tour) return void savePreference(changes, input);
        if (tourGroups[tour.step - 1] !== "home" || input.name !== "searchOnly") return;
        Object.assign(tour.settings, changes);
        tour.tried.add(tour.step);
        renderSettings();
        renderTour();
      });
    }
    for (const button of settingButtons) {
      button.addEventListener("click", () => {
        if (Settings) {
          const key = button.dataset.setting;
          toggleSettings([key], button);
        }
      });
    }

    for (const button of groupButtons) {
      button.addEventListener("click", () => toggleSettings(groupKeys(button.dataset.groupToggle), button));
    }

    languageToggle.addEventListener("click", () => {
      if (Settings) {
        const nextLanguage = state.uiLanguage === "en" ? "zh" : "en";
        void savePreference({ uiLanguage: nextLanguage }, languageToggle);
      }
    });

    themeToggle.addEventListener("click", (event) => {
      if (Settings) {
        const nextTheme = state.uiTheme === "dark" ? "light" : "dark";
        void savePreference({ uiTheme: nextTheme }, themeToggle, event);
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
        for (const key of Settings.BOOLEAN_KEYS) {
          const value = changes[key]?.newValue;
          if (!savingPreferences.has(key) && value !== state[key] && typeof value === "boolean") {
            state[key] = value;
            changed = true;
          }
        }
        // A sync echo for an earlier click must not override a newer local choice.
        for (const key of ["uiLanguage", "uiTheme"]) {
          const value = changes[key]?.newValue;
          const allowed = key === "uiTheme" ? Settings.UI_THEMES : Settings.UI_LANGUAGES;
          if (!savingPreferences.has(key) && value !== state[key] && allowed.includes(value)) {
            state[key] = value;
            changed = true;
          }
        }
        if (changed) {
          stopThemeReveal();
          renderAll();
        }
      });
    }
  }

  async function hydrate() {
    if (!Settings) {
      for (const button of [...settingButtons, ...modeInputs, ...pauseButtons, languageToggle, themeToggle]) {
        button.disabled = true;
      }
      renderStatus("loadError", "error");
      return;
    }

    renderStatus("loading", "saving");
    try {
      const stored = await Settings.load({ migrate: true });
      // Keep clicks made during the first paint or storage migration.
      for (const [key, value] of Object.entries(stored)) {
        if (!savingPreferences.has(key)) {
          state[key] = value;
        }
      }
      renderAll();
      renderStatus(savingPreferences.size ? "saving" : "ready");
      return stored;
    } catch {
      renderAll();
      renderStatus("loadError", "error");
    }
  }

  installEventListeners();

  // Let the static popup paint first. Writes wait for migration, never for animation.
  let initialLoad = new Promise((resolve) => {
    const load = () => resolve(hydrate());
    if (typeof global.requestAnimationFrame === "function") {
      global.requestAnimationFrame(load);
    } else {
      global.setTimeout(load, 0);
    }
  });
  initialLoad.then(() => { initialLoad = null; });
})(globalThis);
