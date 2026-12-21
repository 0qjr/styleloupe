const PICTURE_ELEMENTS = new Set(["IMG", "VIDEO", "CANVAS", "IFRAME", "OBJECT", "EMBED", "svg"]);
const PSEUDO_ELEMENTS = ["::before", "::after"];
const SAMPLE_POSITIONS = [0.05, 0.5, 0.95];

function findOwnText(element) {
  return [...element.childNodes].find(
    (node) => node.nodeType === Node.TEXT_NODE && node.data.trim() !== "",
  );
}

function findBackdrop(element) {
  if (hasVisualEffect(element)) {
    return null;
  }
  const colors = listSamplePoints(element)
    .filter(([x, y]) => isVisibleAt(element, x, y))
    .map(([x, y]) => findColorBehind(element, x, y));
  const isUniform = new Set(colors.map((color) => color && formatHex(color))).size === 1;
  return isUniform ? colors[0] : null;
}

function hasVisualEffect(element) {
  for (let current = element; current; current = findParent(current)) {
    const style = getComputedStyle(current);
    const isPlain =
      style.opacity === "1" &&
      style.filter === "none" &&
      style.mixBlendMode === "normal" &&
      style.maskImage === "none";
    if (!isPlain) {
      return true;
    }
  }
  return false;
}

function findParent(element) {
  return element.assignedSlot ?? element.parentElement ?? element.getRootNode().host ?? null;
}

function listSamplePoints(element) {
  const range = document.createRange();
  range.selectNodeContents(findOwnText(element) ?? element);
  const [area] = range.getClientRects();
  if (!area) {
    return [];
  }
  const y = area.top + area.height / 2;
  return SAMPLE_POSITIONS.map((position) => [area.left + area.width * position, y]).filter(
    ([x]) => x >= 0 && x < innerWidth && y >= 0 && y < innerHeight,
  );
}

function isVisibleAt(element, x, y) {
  return element.getRootNode().elementsFromPoint(x, y).includes(element);
}

function findColorBehind(element, x, y) {
  const layers = listLayersBehind(element, x, y);
  if (!layers) {
    return null;
  }
  let color = { red: 0, green: 0, blue: 0, alpha: 0 };
  for (const layer of layers) {
    if (isPictureAt(layer, x, y)) {
      return null;
    }
    color = placeOver(color, parseColor(getComputedStyle(layer).backgroundColor));
    if (color.alpha === 1) {
      return color;
    }
  }
  return usesDarkCanvas() ? null : placeOver(color, WHITE);
}

function listLayersBehind(element, x, y) {
  const layers = new Set();
  for (let current = element; current; current = current.getRootNode().host) {
    const stack = current.getRootNode().elementsFromPoint(x, y);
    const position = stack.indexOf(current);
    if (position < 0) {
      return null;
    }
    for (const layer of stack.slice(position).flatMap(addTableParts)) {
      layers.add(layer);
    }
  }
  return hasUnreachableBackground(element, layers) || hasUntouchableDecoration(element, x, y)
    ? null
    : [...layers, document.body, document.documentElement].filter(isFirstOccurrence);
}

function addTableParts(element) {
  const layers = [element];
  if (getComputedStyle(element).display === "table-cell") {
    let part = element.parentElement;
    while (part && getComputedStyle(part).display.startsWith("table-")) {
      layers.push(part);
      part = part.parentElement;
    }
  }
  return layers;
}

function isFirstOccurrence(item, index, items) {
  return item !== null && items.indexOf(item) === index;
}

function hasUnreachableBackground(element, layers) {
  for (let current = element; current; current = findParent(current)) {
    const isPageRoot = current === document.body || current === document.documentElement;
    if (!isPageRoot && !layers.has(current) && hasBackground(getComputedStyle(current))) {
      return true;
    }
  }
  return false;
}

function hasUntouchableDecoration(element, x, y) {
  for (let current = element; current; current = current.getRootNode().host) {
    for (const candidate of current.getRootNode().querySelectorAll("*")) {
      if (isUntouchableDecoration(candidate, x, y)) {
        return true;
      }
    }
  }
  return false;
}

function isUntouchableDecoration(element, x, y) {
  if (!contains(element.getBoundingClientRect(), x, y)) {
    return false;
  }
  const style = getComputedStyle(element);
  return (
    style.pointerEvents === "none" &&
    element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
    (hasBackground(style) || isPictureAt(element, x, y))
  );
}

function contains({ left, top, right, bottom }, x, y) {
  return x >= left && x <= right && y >= top && y <= bottom;
}

function hasBackground(style) {
  return style.backgroundImage !== "none" || parseColor(style.backgroundColor).alpha > 0;
}

function isPictureAt(element, x, y) {
  const style = getComputedStyle(element);
  return (
    PICTURE_ELEMENTS.has(element.tagName) ||
    style.backgroundImage !== "none" ||
    style.backdropFilter !== "none" ||
    PSEUDO_ELEMENTS.some((pseudoElement) => isPaintedAt(element, pseudoElement, x, y))
  );
}

function isPaintedAt(element, pseudoElement, x, y) {
  const style = getComputedStyle(element, pseudoElement);
  const isGenerated = style.content !== "none" && style.content !== "normal";
  const isOverlay = style.position === "absolute" || style.position === "fixed";
  if (!isGenerated || !isOverlay || !hasBackground(style)) {
    return false;
  }
  const area = locatePseudoElement(element, style);
  return area === null || contains(area, x, y);
}

function locatePseudoElement(element, style) {
  const isPlacedInElement =
    style.position === "absolute" &&
    style.transform === "none" &&
    getComputedStyle(element).position !== "static";
  if (!isPlacedInElement) {
    return null;
  }
  const parent = element.getBoundingClientRect();
  const left = parent.left + element.clientLeft + Number.parseFloat(style.left);
  const top = parent.top + element.clientTop + Number.parseFloat(style.top);
  return {
    left,
    top,
    right: left + sumLengths(style, ["width", "paddingLeft", "paddingRight"]),
    bottom: top + sumLengths(style, ["height", "paddingTop", "paddingBottom"]),
  };
}

function sumLengths(style, properties) {
  return properties.reduce((total, property) => total + Number.parseFloat(style[property]), 0);
}

function usesDarkCanvas() {
  return getComputedStyle(document.documentElement).colorScheme.includes("dark");
}
