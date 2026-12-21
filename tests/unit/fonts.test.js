import assert from "node:assert/strict";
import { test } from "node:test";
import { loadContent, toPlainValue } from "./load-content.js";

const { splitFontFamilies, findUsedFont } = loadContent("fonts.js");
const REFERENCE_WIDTHS = { monospace: 10, serif: 20, "sans-serif": 30 };

function measureWith(installedWidths) {
  return (families) => {
    const [first, reference] = families.split(", ");
    return installedWidths[first]?.[reference] ?? REFERENCE_WIDTHS[reference ?? first];
  };
}

const sameWidth = (width) => ({ monospace: width, serif: width, "sans-serif": width });

test("font lists are split with their quotes and commas", () => {
  const families = toPlainValue(splitFontFamilies('"Open, Sans", Arial, sans-serif, "serif"'));

  assert.deepEqual(families, [
    { name: "Open, Sans", isGeneric: false },
    { name: "Arial", isGeneric: false },
    { name: "sans-serif", isGeneric: true },
    { name: "serif", isGeneric: false },
  ]);
});

test("the first available font is found", () => {
  const measure = measureWith({ '"Arial"': sameWidth(25) });

  assert.deepEqual(toPlainValue(findUsedFont("Missing, Arial, serif", "text", measure)), {
    name: "Arial",
    isCertain: true,
  });
});

test("a font equal to a reference font is still found", () => {
  const measure = measureWith({ '"Courier New"': sameWidth(10) });

  assert.equal(findUsedFont('"Courier New", serif', "text", measure).name, "Courier New");
});

test("a font that lacks some characters is uncertain", () => {
  const measure = measureWith({ '"Partial"': { monospace: 15, serif: 18, "sans-serif": 21 } });

  assert.deepEqual(toPlainValue(findUsedFont("Partial, serif", "text", measure)), {
    name: "Partial",
    isCertain: false,
  });
});

test("generic, missing and incomparable fonts are uncertain", () => {
  assert.deepEqual(toPlainValue(findUsedFont("Missing, system-ui", "text", measureWith({}))), {
    name: "system-ui",
    isCertain: false,
  });
  assert.deepEqual(toPlainValue(findUsedFont("Missing", "text", measureWith({}))), {
    name: null,
    isCertain: false,
  });
  assert.equal(findUsedFont("Arial", "text", () => 10).isCertain, false);
});
