(function initializePureXHSSettings(global) {
  "use strict";

  const SCHEMA_VERSION = 3;
  const UI_LANGUAGES = Object.freeze(["zh", "en"]);
  const UI_THEMES = Object.freeze(["light", "dark"]);

  const GROUPS = Object.freeze([
    Object.freeze({ id: "home", titleZh: "主页", titleEn: "Home" }),
    Object.freeze({ id: "sidebar", titleZh: "边栏", titleEn: "Sidebar" }),
    Object.freeze({ id: "search", titleZh: "搜索框屏蔽", titleEn: "Search blocking" })
  ]);

  const SETTING_DEFINITIONS = Object.freeze([
    Object.freeze({ key: "hideHomeFeed", group: "home", defaultValue: true }),
    Object.freeze({ key: "hideGlobalImages", group: "home", defaultValue: false }),
    Object.freeze({ key: "hideDiandianSidebar", group: "sidebar", defaultValue: true }),
    Object.freeze({ key: "hideRedVideoSidebar", group: "sidebar", defaultValue: true }),
    Object.freeze({ key: "hideLiveSidebar", group: "sidebar", defaultValue: true }),
    Object.freeze({ key: "hideMessagesSidebar", group: "sidebar", defaultValue: true }),
    Object.freeze({ key: "hideAccountAvatar", group: "sidebar", defaultValue: true }),
    Object.freeze({ key: "hideSearchDiscovery", group: "search", defaultValue: true }),
    Object.freeze({ key: "hideSuggestedSearches", group: "search", defaultValue: true }),
    Object.freeze({ key: "hideSearchHistory", group: "search", defaultValue: true }),
    Object.freeze({ key: "hideAskDiandian", group: "search", defaultValue: true })
  ]);

  const LEGACY_KEYS = Object.freeze({
    hideHomeFeed: Object.freeze(["hideFeed"]),
    hideGlobalImages: Object.freeze(["hideImages"]),
    hideMessagesSidebar: Object.freeze(["hideNotificationEntry", "hideNotificationBadge"]),
    hideSearchDiscovery: Object.freeze(["hideSearchPlaceholder"]),
    hideSuggestedSearches: Object.freeze(["hideSearchSuggest"])
  });

  const SETTING_KEYS = Object.freeze(SETTING_DEFINITIONS.map((definition) => definition.key));
  const LEGACY_STORAGE_KEYS = Object.freeze(
    Array.from(new Set(Object.values(LEGACY_KEYS).flat()))
  );

  const DEFAULTS = Object.freeze(
    SETTING_DEFINITIONS.reduce(
      (settings, definition) => {
        settings[definition.key] = definition.defaultValue;
        return settings;
      },
      { schemaVersion: SCHEMA_VERSION, uiLanguage: "zh", uiTheme: "light" }
    )
  );

  function owns(object, key) {
    return Object.prototype.hasOwnProperty.call(object, key);
  }

  function resolveBoolean(rawSettings, definition) {
    if (typeof rawSettings[definition.key] === "boolean") {
      return rawSettings[definition.key];
    }

    const legacyCandidates = LEGACY_KEYS[definition.key] || [];
    for (const legacyKey of legacyCandidates) {
      if (typeof rawSettings[legacyKey] === "boolean") {
        return rawSettings[legacyKey];
      }
    }

    return definition.defaultValue;
  }

  function migrate(rawSettings) {
    const raw = rawSettings && typeof rawSettings === "object" ? rawSettings : {};
    const migrated = {
      schemaVersion: SCHEMA_VERSION,
      uiLanguage: UI_LANGUAGES.includes(raw.uiLanguage) ? raw.uiLanguage : DEFAULTS.uiLanguage,
      uiTheme: UI_THEMES.includes(raw.uiTheme) ? raw.uiTheme : DEFAULTS.uiTheme
    };

    for (const definition of SETTING_DEFINITIONS) {
      migrated[definition.key] = resolveBoolean(raw, definition);
    }

    return migrated;
  }

  function migrationIsRequired(rawSettings, migratedSettings) {
    const raw = rawSettings && typeof rawSettings === "object" ? rawSettings : {};

    if (
      raw.schemaVersion !== SCHEMA_VERSION
      || !UI_LANGUAGES.includes(raw.uiLanguage)
      || !UI_THEMES.includes(raw.uiTheme)
    ) {
      return true;
    }

    for (const key of SETTING_KEYS) {
      if (raw[key] !== migratedSettings[key]) {
        return true;
      }
    }

    return LEGACY_STORAGE_KEYS.some((key) => owns(raw, key));
  }

  function storageArea() {
    if (!global.chrome || !global.chrome.storage || !global.chrome.storage.sync) {
      throw new Error("Chrome storage.sync is unavailable.");
    }
    return global.chrome.storage.sync;
  }

  function chromeLastError() {
    return global.chrome && global.chrome.runtime ? global.chrome.runtime.lastError : null;
  }

  function callStorage(method, argument) {
    return new Promise((resolve, reject) => {
      const area = storageArea();
      const callback = (result) => {
        const lastError = chromeLastError();
        if (lastError) {
          reject(new Error(lastError.message || "Chrome storage operation failed."));
          return;
        }
        resolve(result);
      };

      try {
        area[method](argument, callback);
      } catch (error) {
        reject(error);
      }
    });
  }

  async function load(options) {
    const shouldMigrate = !options || options.migrate !== false;
    const raw = await callStorage("get", null);
    const migrated = migrate(raw);

    if (shouldMigrate && migrationIsRequired(raw, migrated)) {
      await callStorage("set", migrated);
      const legacyKeysToRemove = LEGACY_STORAGE_KEYS.filter((key) => owns(raw, key));
      if (legacyKeysToRemove.length > 0) {
        await callStorage("remove", legacyKeysToRemove);
      }
    }

    return migrated;
  }

  function validatePatch(patch) {
    if (!patch || typeof patch !== "object" || Array.isArray(patch)) {
      throw new TypeError("Settings patch must be an object.");
    }

    const validated = { schemaVersion: SCHEMA_VERSION };
    for (const [key, value] of Object.entries(patch)) {
      if (key === "uiLanguage") {
        if (!UI_LANGUAGES.includes(value)) {
          throw new TypeError("uiLanguage must be zh or en.");
        }
        validated.uiLanguage = value;
        continue;
      }

      if (key === "uiTheme") {
        if (!UI_THEMES.includes(value)) {
          throw new TypeError("uiTheme must be light or dark.");
        }
        validated.uiTheme = value;
        continue;
      }

      if (!SETTING_KEYS.includes(key)) {
        throw new TypeError(`Unknown setting: ${key}`);
      }
      if (typeof value !== "boolean") {
        throw new TypeError(`${key} must be boolean.`);
      }
      validated[key] = value;
    }

    return validated;
  }

  async function save(patch) {
    const validated = validatePatch(patch);
    await callStorage("set", validated);
    return validated;
  }

  global.PureXHSSettings = Object.freeze({
    SCHEMA_VERSION,
    UI_LANGUAGES,
    UI_THEMES,
    GROUPS,
    SETTING_DEFINITIONS,
    SETTING_KEYS,
    LEGACY_KEYS,
    LEGACY_STORAGE_KEYS,
    DEFAULTS,
    migrate,
    migrationIsRequired,
    load,
    save,
    validatePatch
  });
})(globalThis);
