const CONTENT_FILES = [
  "content/colors.js",
  "content/fonts.js",
  "content/backdrop.js",
  "content/element.js",
  "content/page.js",
  "content/export.js",
  "content/panel.js",
  "content/inspector.js",
].map((file) => `/${file}`);
const PANEL_STYLE_FILE = "content/panel.css";
const DEFAULT_PREFERENCES = { colorFormat: "hex", side: "right" };
const BLOCKED_PAGE_POPUP = "blocked.html";

chrome.action.onClicked.addListener(toggleInspection);

async function toggleInspection(tab) {
  const target = { tabId: tab.id };
  const [answer] = await chrome.scripting
    .executeScript({ target, func: isInspectorLoaded })
    .catch(() => []);
  if (!answer) {
    await explainBlockedPage(tab);
    return;
  }
  if (!answer.result) {
    await chrome.scripting.executeScript({ target, files: CONTENT_FILES });
  }
  const [panelStyle, preferences] = await Promise.all([
    readPanelStyle(),
    chrome.storage.local.get(DEFAULT_PREFERENCES),
  ]);
  const args = [panelStyle, preferences];
  await chrome.scripting.executeScript({ target, func: switchInspection, args });
}

function isInspectorLoaded() {
  return typeof globalThis.toggleInspector === "function";
}

function switchInspection(panelStyle, preferences) {
  globalThis.toggleInspector(panelStyle, preferences);
}

async function readPanelStyle() {
  const response = await fetch(chrome.runtime.getURL(PANEL_STYLE_FILE));
  return response.text();
}

async function explainBlockedPage(tab) {
  await chrome.action.setPopup({ tabId: tab.id, popup: BLOCKED_PAGE_POPUP });
  await chrome.action.openPopup({ windowId: tab.windowId });
  await chrome.action.setPopup({ tabId: tab.id, popup: "" });
}
