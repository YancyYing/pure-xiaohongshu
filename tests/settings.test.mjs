import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = await readFile(path.join(root, "src/shared/settings.js"), "utf8");

function createContract(initialStore = {}) {
  const store = { ...initialStore };
  const calls = { get: [], set: [], remove: [] };
  const runtime = { lastError: null };
  let failNextSet = null;

  const chrome = {
    runtime,
    storage: {
      sync: {
        get(keys, callback) {
          calls.get.push(keys);
          callback({ ...store });
        },
        set(patch, callback) {
          calls.set.push({ ...patch });
          if (failNextSet) {
            runtime.lastError = { message: failNextSet };
            failNextSet = null;
            callback();
            runtime.lastError = null;
            return;
          }
          Object.assign(store, patch);
          callback();
        },
        remove(keys, callback) {
          calls.remove.push([...keys]);
          for (const key of keys) {
            delete store[key];
          }
          callback();
        }
      }
    }
  };

  const sandbox = { chrome };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(source, sandbox);

  return {
    contract: sandbox.PureXHSSettings,
    store,
    calls,
    failSet(message) {
      failNextSet = message;
    }
  };
}

test("settings contract exposes schema v3 and the exact ordered defaults", () => {
  const { contract } = createContract();
  const keys = [
    "hideHomeFeed",
    "hideGlobalImages",
    "hideDiandianSidebar",
    "hideRedVideoSidebar",
    "hideLiveSidebar",
    "hideMessagesSidebar",
    "hideAccountAvatar",
    "hideSearchDiscovery",
    "hideSuggestedSearches",
    "hideSearchHistory",
    "hideAskDiandian"
  ];

  assert.equal(contract.SCHEMA_VERSION, 3);
  assert.deepEqual(Array.from(contract.SETTING_KEYS), keys);
  assert.deepEqual(keys.map((key) => contract.DEFAULTS[key]), [true, false, true, true, true, true, true, true, true, true, true]);
  assert.deepEqual(Array.from(contract.UI_LANGUAGES), ["zh", "en"]);
  assert.deepEqual(Array.from(contract.UI_THEMES), ["light", "dark"]);
  assert.equal(contract.DEFAULTS.uiTheme, "light");
  assert.deepEqual(
    Array.from(contract.GROUPS, (group) => [group.id, group.titleZh, group.titleEn]),
    [
      ["home", "主页", "Home"],
      ["sidebar", "边栏", "Sidebar"],
      ["search", "搜索框屏蔽", "Search blocking"]
    ]
  );
});

test("load migrates every legacy key to sync storage without overriding new keys", async () => {
  const harness = createContract({
    schemaVersion: 1,
    uiLanguage: "en",
    uiTheme: "dark",
    hideHomeFeed: true,
    hideFeed: false,
    hideImages: true,
    hideNotificationEntry: false,
    hideNotificationBadge: true,
    hideSearchPlaceholder: false,
    hideSearchSuggest: false
  });

  const loaded = await harness.contract.load({ migrate: true });

  assert.equal(loaded.schemaVersion, 3);
  assert.equal(loaded.uiLanguage, "en");
  assert.equal(loaded.uiTheme, "dark");
  assert.equal(loaded.hideHomeFeed, true, "new key must win over hideFeed");
  assert.equal(loaded.hideGlobalImages, true);
  assert.equal(loaded.hideMessagesSidebar, false, "hideNotificationEntry has migration priority");
  assert.equal(loaded.hideSearchDiscovery, false);
  assert.equal(loaded.hideSuggestedSearches, false);
  assert.equal(harness.calls.set.length, 1);
  assert.deepEqual(
    harness.calls.remove[0],
    ["hideFeed", "hideImages", "hideNotificationEntry", "hideNotificationBadge", "hideSearchPlaceholder", "hideSearchSuggest"]
  );
  assert.equal(harness.store.schemaVersion, 3);
  assert.equal(Object.hasOwn(harness.store, "hideFeed"), false);
});

test("save validates patches and reports storage failures", async () => {
  const harness = createContract();

  assert.throws(() => harness.contract.validatePatch({ mystery: true }), /Unknown setting/);
  assert.throws(() => harness.contract.validatePatch({ hideHomeFeed: "yes" }), /must be boolean/);
  assert.throws(() => harness.contract.validatePatch({ uiLanguage: "fr" }), /must be zh or en/);
  assert.throws(() => harness.contract.validatePatch({ uiTheme: "sepia" }), /must be light or dark/);

  harness.failSet("sync quota exceeded");
  await assert.rejects(harness.contract.save({ hideHomeFeed: false }), /sync quota exceeded/);
});
