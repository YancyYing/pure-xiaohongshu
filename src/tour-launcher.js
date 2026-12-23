"use strict";

// Opening a tab closes the old toolbar popup. Keep just the handoff alive
// for that tab. No navigation listener, URL history or stored account state.
const popup = chrome.runtime.getURL("src/popup/popup.html");
const launches = new Map();

async function openHome(sourceId, explicit) {
  const [source] = await chrome.tabs.query({ currentWindow: true, active: true });
  if (!source || source.id !== sourceId) return;
  const tab = await chrome.tabs.create({ windowId: source.windowId, active: true,
    url: "https://www.xiaohongshu.com/explore" });
  const expires = Date.now() + 9000;
  while (Date.now() < expires) {
    await new Promise(resolve => setTimeout(resolve, 220));
    const current = await chrome.tabs.get(tab.id);
    if (!current.active || current.windowId !== source.windowId) return;
    const status = await chrome.tabs.sendMessage(tab.id,
      { type: "pure-xhs:guide-status" }, { frameId: 0 }).catch(() => null);
    if (!status) continue;
    // A manually opened login page must remain usable. Never obscure a
    // challenge or send input on the user's behalf.
    if (status.login && explicit) return;
    if (!status.live && !status.login && Date.now() < expires - 300) continue;
    const [active] = await chrome.tabs.query({ currentWindow: true, active: true });
    if (active?.id !== tab.id) return;
    if (!status.live && explicit) return;
    launches.set(tab.id, Date.now() + 5000);
    setTimeout(() => launches.delete(tab.id), 5100);
    await chrome.action.openPopup({ windowId: source.windowId });
    return;
  }
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || sender.url !== popup || !Number.isInteger(message?.tabId)) return;
  if (message.type === "pure-xhs:open-home") {
    void openHome(message.tabId, message.explicit === true).catch(() => {});
    respond(true);
  } else if (message.type === "pure-xhs:continue-tour") {
    const deadline = launches.get(message.tabId);
    launches.delete(message.tabId);
    respond(deadline > Date.now());
  }
});
