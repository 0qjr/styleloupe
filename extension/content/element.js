const MAXIMUM_CLASSES_SHOWN = 3;

function describeElement(element) {
  const style = getComputedStyle(element);
  const ownText = findOwnText(element);
  return {
    label: buildLabel(element),
    font: detectFont(style, ownText?.data ?? ""),
    size: style.fontSize,
    weight: style.fontWeight,
    lineHeight: style.lineHeight,
    textColor: parseColor(style.webkitTextFillColor),
    backgroundColor: parseColor(style.backgroundColor),
    margin: style.margin,
    padding: style.padding,
    radius: style.borderRadius,
    contrast: ownText ? describeContrast(element, style) : { state: "noText" },
  };
}

function buildLabel(element) {
  const identifier = element.id ? `#${element.id}` : "";
  const classes = [...element.classList].slice(0, MAXIMUM_CLASSES_SHOWN);
  return element.localName + identifier + classes.map((name) => `.${name}`).join("");
}

function describeContrast(element, style) {
  const backdrop = findBackdrop(element);
  if (!backdrop || style.backgroundClip === "text") {
    return { state: "undetermined" };
  }
  const ratio = measureContrast(parseColor(style.webkitTextFillColor), backdrop);
  const isLarge = isLargeText(Number.parseFloat(style.fontSize), Number(style.fontWeight));
  return { state: "measured", ratio: formatRatio(ratio), level: findWcagLevel(ratio, isLarge) };
}
