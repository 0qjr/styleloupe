const BLOCKED_EVENTS = [
  "pointerdown",
  "mousedown",
  "pointerup",
  "mouseup",
  "click",
  "dblclick",
  "auxclick",
  "dragstart",
];
const MAXIMUM_STATUS_LENGTH = 40;

let closeActiveInspection = null;

function toggleInspector(panelStyle, preferences) {
  if (closeActiveInspection) {
    closeActiveInspection();
  } else {
    closeActiveInspection = startInspection(panelStyle, preferences);
  }
}

function startInspection(panelStyle, preferences) {
  const listeners = new AbortController();
  const state = { view: "element", element: null, isFrozen: false, preferences };
  const handlers = {
    close,
    copy,
    copyPalette,
    showElementView: () => update({ view: "element" }),
    showPageView: () => update({ view: "page" }),
    unfreeze: () => update({ isFrozen: false }),
    changeFormat: (colorFormat) => changePreferences({ colorFormat }),
    switchSide: () =>
      changePreferences({ side: state.preferences.side === "right" ? "left" : "right" }),
  };
  const panel = createPanel(panelStyle, handlers);

  function update(changes) {
    Object.assign(state, changes);
    updateControls(panel, state);
    panel.status.textContent = "";
    panel.content.replaceChildren(...renderView());
    followElement();
  }

  function renderView() {
    const { colorFormat } = state.preferences;
    if (state.view === "page") {
      return renderPageView(describePage(panel.host), colorFormat, handlers);
    }
    const description = state.element ? describeElement(state.element) : null;
    return renderElementView(description, state.isFrozen, colorFormat, handlers);
  }

  function changePreferences(changes) {
    const preferences = { ...state.preferences, ...changes };
    chrome.storage.local.set(preferences);
    update({ preferences });
  }

  function followElement() {
    moveFrame(panel.frame, state.view === "element" ? state.element : null);
  }

  function copy(text) {
    showCopyResult(copyText(text), translate("copied", shorten(text)));
  }

  function copyPalette(text) {
    showCopyResult(copyText(text), translate("paletteCopied"));
  }

  function showCopyResult(isCopied, message) {
    panel.status.textContent = isCopied ? message : translate("copyFailed");
  }

  function hover(event) {
    const element = event.target === panel.host ? null : findElementAt(event);
    if (element && element !== state.element && state.view === "element" && !state.isFrozen) {
      update({ element });
    }
  }

  function interceptPageEvent(event) {
    if (event.target === panel.host || !event.isTrusted) {
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.type === "pointerdown" && event.button === 0) {
      update({ view: "element", element: findElementAt(event), isFrozen: true });
    }
  }

  function closeOnEscape(event) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopImmediatePropagation();
      close();
    }
  }

  function close() {
    listeners.abort();
    panel.host.remove();
    closeActiveInspection = null;
  }

  const options = { capture: true, signal: listeners.signal };
  addEventListener("pointermove", hover, options);
  addEventListener("keydown", closeOnEscape, options);
  addEventListener("scroll", followElement, { ...options, passive: true });
  addEventListener("resize", followElement, options);
  for (const eventName of BLOCKED_EVENTS) {
    addEventListener(eventName, interceptPageEvent, options);
  }
  update({});
  return close;
}

function findElementAt({ clientX, clientY, target }) {
  let element = target instanceof Element ? target : document.documentElement;
  for (let root = getShadowRoot(element); root; root = getShadowRoot(element)) {
    const inner = root.elementFromPoint(clientX, clientY);
    if (!inner || inner === element) {
      return element;
    }
    element = inner;
  }
  return element;
}

function copyText(text) {
  const provideText = (event) => {
    event.clipboardData.setData("text/plain", text);
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  addEventListener("copy", provideText, { capture: true });
  const isCopied = document.execCommand("copy");
  removeEventListener("copy", provideText, { capture: true });
  return isCopied;
}

function shorten(text) {
  return text.length > MAXIMUM_STATUS_LENGTH ? `${text.slice(0, MAXIMUM_STATUS_LENGTH)}…` : text;
}
