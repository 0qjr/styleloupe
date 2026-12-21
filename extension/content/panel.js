const HOST_STYLE = {
  all: "initial",
  display: "block",
  position: "fixed",
  inset: "0",
  "z-index": "2147483647",
  "pointer-events": "none",
};
const COLOR_FORMATS = ["hex", "rgb", "hsl"];
const PANEL_EVENTS = [
  "pointerdown",
  "mousedown",
  "pointerup",
  "mouseup",
  "click",
  "keydown",
  "keyup",
];

function createPanel(panelStyle, handlers) {
  const host = document.createElement("div");
  for (const [property, value] of Object.entries(HOST_STYLE)) {
    host.style.setProperty(property, value, "important");
  }
  host.lang = translate("languageCode");
  host.dir = "ltr";
  host.popover = "manual";
  for (const eventName of PANEL_EVENTS) {
    host.addEventListener(eventName, (event) => event.stopPropagation());
  }
  const parts = createParts(handlers);
  const styleSheet = new CSSStyleSheet();
  styleSheet.replaceSync(panelStyle);
  const shadowRoot = host.attachShadow({ mode: "closed" });
  shadowRoot.adoptedStyleSheets = [styleSheet];
  shadowRoot.append(parts.frame, parts.panel);
  document.documentElement.append(host);
  host.showPopover();
  return { host, ...parts };
}

function createParts(handlers) {
  const frame = createNode("div", { className: "frame", hidden: true });
  const elementTab = createButton("tab", translate("elementView"), handlers.showElementView);
  const pageTab = createButton("tab", translate("pageView"), handlers.showPageView);
  const sideButton = createButton("tool", "", handlers.switchSide);
  const closeButton = createButton("tool", translate("close"), handlers.close);
  const formatSelect = createFormatSelect(handlers.changeFormat);
  const content = createNode("div", { className: "content" });
  const status = createNode("p", { className: "status", role: "status" });
  const panel = createNode("section", { className: "panel", ariaLabel: "styleloupe" }, [
    createNode("header", {}, [elementTab, pageTab, closeButton]),
    content,
    status,
    createNode("footer", {}, [formatSelect, sideButton]),
  ]);
  return { frame, panel, content, status, elementTab, pageTab, sideButton, formatSelect };
}

function createFormatSelect(changeFormat) {
  const options = COLOR_FORMATS.map((format) =>
    createNode("option", { value: format, textContent: format.toUpperCase() }),
  );
  const select = createNode("select", { ariaLabel: translate("colorFormat") }, options);
  select.addEventListener("change", () => changeFormat(select.value));
  return select;
}

function createNode(tagName, properties = {}, children = []) {
  const node = document.createElement(tagName);
  Object.assign(node, properties);
  node.append(...children);
  return node;
}

function createButton(className, label, onClick) {
  const button = createNode("button", { type: "button", className, textContent: label });
  button.addEventListener("click", onClick);
  return button;
}

function translate(key, ...values) {
  return chrome.i18n.getMessage(key, values.map(String));
}

function updateControls(panel, { view, preferences }) {
  panel.panel.dataset.side = preferences.side;
  panel.elementTab.ariaPressed = String(view === "element");
  panel.pageTab.ariaPressed = String(view === "page");
  panel.formatSelect.value = preferences.colorFormat;
  panel.sideButton.textContent = translate(preferences.side === "right" ? "moveLeft" : "moveRight");
}

function moveFrame(frame, element) {
  const area = element?.isConnected ? element.getBoundingClientRect() : null;
  frame.hidden = !area;
  if (area) {
    Object.assign(frame.style, {
      left: `${area.left}px`,
      top: `${area.top}px`,
      width: `${area.width}px`,
      height: `${area.height}px`,
    });
  }
}

function renderElementView(description, isFrozen, colorFormat, handlers) {
  if (!description) {
    return [createNode("p", { className: "hint", textContent: translate("hoverHint") })];
  }
  const { copy } = handlers;
  return [
    createNode("h2", { textContent: description.label }),
    createNode("div", { className: "hint" }, [
      translate(isFrozen ? "copyHint" : "clickHint"),
      ...(isFrozen ? [createButton("tool", translate("unfreeze"), handlers.unfreeze)] : []),
    ]),
    createNode("dl", {}, [
      createFontRow(description.font, copy),
      createRow("size", createValue(description.size, copy)),
      createRow("weight", createValue(description.weight, copy)),
      createRow("lineHeight", createValue(description.lineHeight, copy)),
      createColorRow("textColor", description.textColor, colorFormat, copy),
      createColorRow("backgroundColor", description.backgroundColor, colorFormat, copy),
      createRow("contrast", createContrastValue(description.contrast, copy)),
      createRow("margin", createValue(description.margin, copy)),
      createRow("padding", createValue(description.padding, copy)),
      createRow("radius", createValue(description.radius, copy)),
    ]),
  ];
}

function createRow(labelKey, value) {
  return createNode("div", { className: "row" }, [
    createNode("dt", { textContent: translate(labelKey) }),
    createNode("dd", {}, [value]),
  ]);
}

function createValue(text, copy, label = text) {
  return createButton("value", label, () => copy(text));
}

function createFontRow(font, copy) {
  return createRow(
    "font",
    font.name ? createValue(font.name, copy, labelFont(font)) : createFixedText("fontUnknown"),
  );
}

function labelFont({ name, isCertain }) {
  if (name === null) {
    return translate("fontUnknown");
  }
  return isCertain ? name : translate("fontUncertain", name);
}

function createFixedText(messageKey) {
  return createNode("span", { className: "fixed", textContent: translate(messageKey) });
}

function createColorRow(labelKey, color, format, copy) {
  return createRow(
    labelKey,
    color.alpha === 0 ? createFixedText("transparent") : createColorValue(color, format, copy),
  );
}

function createColorValue(color, format, copy) {
  const text = formatColor(color, format);
  const button = createValue(text, copy);
  const swatch = createNode("span", { className: "swatch" });
  swatch.style.setProperty("--swatch", formatHex(color));
  button.prepend(swatch);
  return button;
}

function createContrastValue({ state, ratio, level }, copy) {
  if (state === "undetermined") {
    return createFixedText("contrastUndetermined");
  }
  if (state === "noText") {
    return createFixedText("contrastNoText");
  }
  const label = level
    ? translate("contrastPassed", ratio, level)
    : translate("contrastFailed", ratio);
  const button = createValue(ratio, copy, label);
  button.classList.toggle("failed", level === null);
  return button;
}

function renderPageView(page, colorFormat, { copy, copyPalette }) {
  const notice = createNode("p", { className: "hint", textContent: translate("incompletePage") });
  return [
    ...(page.isComplete ? [] : [notice]),
    createNode("h2", { textContent: translate("colors") }),
    createNode("div", { className: "exports" }, [
      createButton("tool", translate("copyCss"), () =>
        copyPalette(exportAsCss(page.colors, colorFormat)),
      ),
      createButton("tool", translate("copyJson"), () =>
        copyPalette(exportAsJson(page.colors, colorFormat)),
      ),
    ]),
    createList(page.colors, ({ color }) => createColorValue(color, colorFormat, copy)),
    createNode("h2", { textContent: translate("fonts") }),
    createList(page.fonts, (font) => createValue(font.name ?? "", copy, labelFont(font))),
  ];
}

function createList(items, createItemValue) {
  return createNode(
    "ul",
    {},
    items.map((item) =>
      createNode("li", { className: "row" }, [
        createItemValue(item),
        createNode("span", {
          className: "count",
          textContent: String(item.count),
          title: translate("usageCount", item.count),
        }),
      ]),
    ),
  );
}
