const REFERENCE_FONTS = ["monospace", "serif", "sans-serif"];
const DEFAULT_SAMPLE = "mmmWWWiiilll 0123 Hamburgefonstiv";
const MAXIMUM_SAMPLE_LENGTH = 200;
const GENERIC_FONTS = new Set([
  "serif",
  "sans-serif",
  "monospace",
  "cursive",
  "fantasy",
  "system-ui",
  "ui-serif",
  "ui-sans-serif",
  "ui-monospace",
  "ui-rounded",
  "emoji",
  "math",
]);

function splitFontFamilies(fontFamily) {
  const families = fontFamily.match(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[^,"']+/g) ?? [];
  return families
    .map((family) => family.trim())
    .filter(Boolean)
    .map((family) => ({
      name: family.replace(/^["']|["']$/g, "").replace(/\\(.)/g, "$1"),
      isGeneric: GENERIC_FONTS.has(family.toLowerCase()),
    }));
}

function findUsedFont(fontFamily, sample, measureWidth) {
  const referenceWidths = REFERENCE_FONTS.map((reference) => measureWidth(reference, sample));
  const canCompare = new Set(referenceWidths).size > 1;
  for (const { name, isGeneric } of splitFontFamilies(fontFamily)) {
    if (isGeneric || !canCompare) {
      return { name, isCertain: false };
    }
    const widths = REFERENCE_FONTS.map((reference) =>
      measureWidth(`${JSON.stringify(name)}, ${reference}`, sample),
    );
    if (widths.some((width, index) => width !== referenceWidths[index])) {
      return { name, isCertain: new Set(widths).size === 1 };
    }
  }
  return { name: null, isCertain: false };
}

function createWidthMeasurer(fontStyle, fontWeight) {
  const context = document.createElement("canvas").getContext("2d");
  return (families, text) => {
    context.font = `${fontStyle} ${fontWeight} 72px ${families}`;
    return context.measureText(text).width;
  };
}

function detectFont(style, text) {
  const sample = text.trim().slice(0, MAXIMUM_SAMPLE_LENGTH) || DEFAULT_SAMPLE;
  const measureWidth = createWidthMeasurer(style.fontStyle, style.fontWeight);
  return findUsedFont(style.fontFamily, sample, measureWidth);
}
