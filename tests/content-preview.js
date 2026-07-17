(function initializeContentPreview(global) {
  "use strict";

  const Settings = global.PureXHSSettings;
  const Lifecycle = global.PureXHSLifecycle;
  const checkboxes = Array.from(global.document.querySelectorAll("[data-setting]"));
  const routeButtons = Array.from(global.document.querySelectorAll("[data-route]"));
  const state = { ...Settings.DEFAULTS };

  function applyPreviewSettings() {
    Lifecycle.applySettings(state);
  }

  for (const checkbox of checkboxes) {
    checkbox.checked = Boolean(state[checkbox.dataset.setting]);
    checkbox.addEventListener("change", () => {
      state[checkbox.dataset.setting] = checkbox.checked;
      applyPreviewSettings();
    });
  }

  for (const button of routeButtons) {
    button.addEventListener("click", () => {
      global.history.pushState({}, "", button.dataset.route);
      for (const candidate of routeButtons) {
        candidate.setAttribute("aria-pressed", String(candidate === button));
      }
    });
  }

  applyPreviewSettings();
})(globalThis);
