document.documentElement.lang = chrome.i18n.getMessage("languageCode");

for (const element of document.querySelectorAll("[data-message]")) {
  element.textContent = chrome.i18n.getMessage(element.dataset.message);
}
