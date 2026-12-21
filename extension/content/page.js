const MAXIMUM_ELEMENTS = 20_000;
const BORDER_SIDES = ["Top", "Right", "Bottom", "Left"];

function describePage(excludedElement) {
  const { elements, isComplete } = listVisibleElements(excludedElement);
  const colors = new Map();
  const fonts = new Map();
  const detectedFonts = new Map();
  for (const element of elements) {
    const style = getComputedStyle(element);
    const hasText = findOwnText(element) !== undefined;
    for (const color of listColors(style, hasText)) {
      countItem(colors, formatHex(color), { color });
    }
    if (hasText) {
      const font = detectFontOnce(detectedFonts, style);
      countItem(fonts, font.name, { name: font.name, isCertain: font.isCertain });
    }
  }
  return { colors: sortByCount(colors), fonts: sortByCount(fonts), isComplete };
}

function listVisibleElements(excludedElement) {
  const elements = [];
  const roots = [document.documentElement];
  while (roots.length > 0) {
    const root = roots.pop();
    const candidates =
      root instanceof Element ? [root, ...root.querySelectorAll("*")] : root.querySelectorAll("*");
    for (const element of candidates) {
      if (elements.length === MAXIMUM_ELEMENTS) {
        return { elements, isComplete: false };
      }
      if (element === excludedElement) {
        continue;
      }
      if (element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
        elements.push(element);
      }
      const shadowRoot = getShadowRoot(element);
      if (shadowRoot) {
        roots.push(shadowRoot);
      }
    }
  }
  return { elements, isComplete: true };
}

function getShadowRoot(element) {
  return element instanceof HTMLElement ? chrome.dom.openOrClosedShadowRoot(element) : null;
}

function listColors(style, hasText) {
  const values = new Set([style.backgroundColor]);
  if (hasText) {
    values.add(style.webkitTextFillColor);
  }
  for (const side of BORDER_SIDES) {
    if (style[`border${side}Width`] !== "0px") {
      values.add(style[`border${side}Color`]);
    }
  }
  return [...values].map((value) => parseColor(value)).filter((color) => color.alpha > 0);
}

function detectFontOnce(detectedFonts, style) {
  const key = [style.fontFamily, style.fontWeight, style.fontStyle].join("|");
  if (!detectedFonts.has(key)) {
    detectedFonts.set(key, detectFont(style, ""));
  }
  return detectedFonts.get(key);
}

function countItem(items, key, details) {
  const item = items.get(key) ?? { ...details, count: 0 };
  item.count += 1;
  items.set(key, item);
}

function sortByCount(items) {
  return [...items.values()].sort((first, second) => second.count - first.count);
}
