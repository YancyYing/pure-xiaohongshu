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

test("settings contract exposes schema v4 and the exact ordered defaults", () => {
  const { contract } = createContract();
  const keys = [
    "hideHomeFeed",
    "hideGlobalImages",
    "hideDiandianSidebar",
    "hideRedVideoSidebar",
    "hideLiveSidebar",
    "hideMessagesSidebar", "hideMessageBadge",
    "hideAccountAvatar",
    "hideSearchDiscovery",
    "hideSuggestedSearches",
    "hideSearchHistory",
    "hideAskDiandian"
  ];

  assert.equal(contract.SCHEMA_VERSION, 4);
  assert.deepEqual(Array.from(contract.SETTING_KEYS), keys);
  assert.deepEqual(keys.map((key) => contract.DEFAULTS[key]), [true, false, true, true, true, true, false, true, true, true, true, true]);
  assert.deepEqual(Array.from(contract.UI_LANGUAGES), ["zh", "en"]);
  assert.deepEqual(Array.from(contract.UI_THEMES), ["light", "dark"]);
  assert.equal(contract.DEFAULTS.uiTheme, "light");
  assert.deepEqual(
    Array.from(contract.GROUPS, (group) => [group.id, group.titleZh, group.titleEn]),
    [
      ["home", "浏览", "Browsing"],
      ["sidebar", "边栏", "Sidebar"],
      ["search", "搜索", "Search"]
    ]
  );
});

test("v3 upgrade keeps all 11 choices and the appearance, with both modes opt-in", async () => {
  const { contract } = createContract();
  const previous = Object.fromEntries(contract.SETTING_KEYS.map((key, i) => [key, i % 2 === 1]));
  Object.assign(previous, { schemaVersion: 3, uiTheme: "dark", uiLanguage: "en" });
  const harness = createContract(previous);
  const result = await harness.contract.load();
  assert.deepEqual({ ...result }, { ...previous, schemaVersion: 4, searchOnly: false, textOnly: false });
  await harness.contract.save({ searchOnly: true, textOnly: true });
  const after = await harness.contract.load();
  assert.deepEqual({ ...after }, { ...result, searchOnly: true, textOnly: true });
  assert.equal(harness.calls.set.length, 2);
  assert.throws(() => contract.validatePatch({ textOnly: "blur" }), /boolean/);
  assert.throws(() => contract.validatePatch({ pauseUntil: 1234 }), /Unknown setting/);
  assert.throws(() => contract.validatePatch({ guideSeen: true }), /Unknown setting/);
});

test("local pause follows the newest deadline, survives reopen and expires on wake", async () => {
  let now = 1000000;
  const events = {}, local = {}, timers = new Map(), changes = [], listeners = [];
  let nextTimer = 0;
  const emit = (value) => listeners.forEach((fn) => fn({ pauseUntil: { newValue: value } }, "local"));
  const sandbox = {
    Date: { now: () => now },
    setTimeout(fn, ms) { timers.set(++nextTimer, { fn, ms }); return nextTimer; },
    clearTimeout(id) { timers.delete(id); },
    document: { addEventListener(name, cb) { events[name] = cb; } },
    addEventListener(name, cb) { events[name] = cb; },
    chrome: { storage: {
      onChanged: { addListener(cb) { listeners.push(cb); } },
      local: {
        async get() { return { ...local }; },
        async set(patch) { Object.assign(local, patch); emit(patch.pauseUntil); },
        async remove(key) { delete local[key]; emit(undefined); }
      }
    } }
  };
  vm.runInNewContext(source, sandbox);
  const { watchPause, setPauseMinutes } = sandbox.PureXHSSettings;
  watchPause((deadline) => changes.push(deadline));
  await setPauseMinutes(10); // races with the first read
  assert.deepEqual(changes, [now + 600000]);
  assert.deepEqual(Object.keys(local), ["pauseUntil"]);
  assert.equal([...timers.values()][0].ms, 600000);
  const reopened = [];
  watchPause((deadline) => reopened.push(deadline));
  await new Promise(setImmediate);
  assert.deepEqual(reopened, changes);
  await setPauseMinutes(30);
  assert.equal(timers.size, 2);
  assert.equal(changes.at(-1), now + 1800000);
  now += 1800001;
  events.visibilitychange();
  for (const { fn } of [...timers.values()]) fn();
  assert.equal(timers.size, 0);
  assert.equal(changes.at(-1), 0);
  assert.equal(reopened.at(-1), 0);
  await setPauseMinutes(10);
  await setPauseMinutes(0);
  assert.deepEqual(local, {});
  assert.equal(timers.size, 0);
  await assert.rejects(setPauseMinutes(5), /Invalid/);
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

  assert.equal(loaded.schemaVersion, 4);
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
  assert.equal(harness.store.schemaVersion, 4);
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
