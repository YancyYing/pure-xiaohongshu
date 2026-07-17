(function initializePopupPreviewStorage(global) {
  "use strict";

  const searchParams = new URL(global.location.href).searchParams;
  const language = searchParams.get("lang") === "en" ? "en" : "zh";
  const theme = searchParams.get("theme") === "dark" ? "dark" : "light";
  const store = { uiLanguage: language, uiTheme: theme };
  const listeners = [];

  global.chrome = {
    runtime: { lastError: null },
    storage: {
      sync: {
        get(_keys, callback) {
          callback({ ...store });
        },
        set(patch, callback) {
          const changes = {};
          for (const [key, value] of Object.entries(patch)) {
            changes[key] = { oldValue: store[key], newValue: value };
            store[key] = value;
          }
          callback();
          for (const listener of listeners) {
            listener(changes, "sync");
          }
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
          listeners.push(listener);
        }
      }
    }
  };
})(globalThis);
