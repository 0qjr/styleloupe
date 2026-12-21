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
  const colors = listSamplePoints(element).map(([x, y]) => findColorBehind(element, x, y));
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

function findColorBehind(element, x, y) {
  const layers = listLayersBehind(element, x, y);
  if (!layers) {
    return null;
  }
  let color = { red: 0, green: 0, blue: 0, alpha: 0 };
  for (const layer of layers) {
    if (isPicture(layer)) {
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
    for (const layer of stack.slice(position)) {
      layers.add(layer);
    }
  }
  return hasUnreachableBackground(element, layers)
    ? null
    : [...layers, document.body, document.documentElement].filter(isFirstOccurrence);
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

function hasBackground(style) {
  return style.backgroundImage !== "none" || parseColor(style.backgroundColor).alpha > 0;
}

function isPicture(element) {
  const style = getComputedStyle(element);
  return (
    PICTURE_ELEMENTS.has(element.tagName) ||
    style.backgroundImage !== "none" ||
    style.backdropFilter !== "none" ||
    PSEUDO_ELEMENTS.some((pseudoElement) => hasPaintedPseudoElement(element, pseudoElement))
  );
}

function hasPaintedPseudoElement(element, pseudoElement) {
  const style = getComputedStyle(element, pseudoElement);
  const isGenerated = style.content !== "none" && style.content !== "normal";
  const isOverlay = style.position === "absolute" || style.position === "fixed";
  return isGenerated && isOverlay && hasBackground(style);
}

function usesDarkCanvas() {
  return getComputedStyle(document.documentElement).colorScheme.includes("dark");
}
