import assert from "node:assert/strict";
import { test } from "node:test";
import { loadContent, toPlainValue } from "./load-content.js";

const {
  parseColor,
  formatColor,
  placeOver,
  measureContrast,
  findWcagLevel,
  isLargeText,
  formatRatio,
} = loadContent("colors.js");

const color = (red, green, blue, alpha = 1) => ({ red, green, blue, alpha });
const WHITE = color(255, 255, 255);
const BLACK = color(0, 0, 0);

test("rgb and rgba values are parsed", () => {
  assert.deepEqual(toPlainValue(parseColor("rgb(12, 34, 56)")), color(12, 34, 56));
  assert.deepEqual(toPlainValue(parseColor("rgba(12, 34, 56, 0.5)")), color(12, 34, 56, 0.5));
});

test("modern color formats are drawn without their transparency", () => {
  const requested = [];
  const rasterize = (text) => {
    requested.push(text);
    return [1, 2, 3, 255];
  };

  assert.deepEqual(
    toPlainValue(parseColor("oklch(0.5 0.1 20 / 0.25)", rasterize)),
    color(1, 2, 3, 0.25),
  );
  assert.deepEqual(toPlainValue(parseColor("color(srgb 1 0 0)", rasterize)), color(1, 2, 3));
  assert.deepEqual(requested, ["oklch(0.5 0.1 20)", "color(srgb 1 0 0)"]);
});

test("colors are formatted in the three formats", () => {
  const cases = [
    [WHITE, "#ffffff", "rgb(255 255 255)", "hsl(0 0% 100%)"],
    [color(255, 0, 0), "#ff0000", "rgb(255 0 0)", "hsl(0 100% 50%)"],
    [color(0, 128, 0), "#008000", "rgb(0 128 0)", "hsl(120 100% 25%)"],
    [color(51, 102, 204), "#3366cc", "rgb(51 102 204)", "hsl(220 60% 50%)"],
    [color(255, 0, 1), "#ff0001", "rgb(255 0 1)", "hsl(0 100% 50%)"],
    [color(0, 0, 0, 0.5), "#00000080", "rgb(0 0 0 / 0.5)", "hsl(0 0% 0% / 0.5)"],
  ];
  for (const [value, hex, rgb, hsl] of cases) {
    assert.equal(formatColor(value, "hex"), hex);
    assert.equal(formatColor(value, "rgb"), rgb);
    assert.equal(formatColor(value, "hsl"), hsl);
  }
});

test("a transparent color is blended with the color behind it", () => {
  assert.deepEqual(toPlainValue(placeOver(color(0, 0, 0, 0.5), WHITE)), color(128, 128, 128));
  assert.deepEqual(toPlainValue(placeOver(color(9, 9, 9, 0), WHITE)), WHITE);
  assert.equal(placeOver(color(0, 0, 0, 0), color(0, 0, 0, 0)).alpha, 0);
  for (const alpha of [0.1, 0.3, 0.7, 0.9]) {
    assert.equal(placeOver(color(0, 0, 0, alpha), WHITE).alpha, 1);
  }
});

test("contrast matches the WCAG reference values", () => {
  assert.equal(measureContrast(BLACK, WHITE), 21);
  assert.equal(measureContrast(WHITE, WHITE), 1);
  assert.equal(measureContrast(color(119, 119, 119), WHITE).toFixed(2), "4.48");
  assert.equal(measureContrast(color(118, 118, 118), WHITE).toFixed(2), "4.54");
  assert.equal(measureContrast(color(0, 0, 0, 0), WHITE), 1);
});

test("contrast is never rounded up to the next level", () => {
  assert.equal(formatRatio(4.4999), "4.49:1");
  assert.equal(formatRatio(21), "21:1");
});

test("the WCAG level depends on the text size", () => {
  assert.equal(findWcagLevel(7, false), "AAA");
  assert.equal(findWcagLevel(4.5, false), "AA");
  assert.equal(findWcagLevel(4.49, false), null);
  assert.equal(findWcagLevel(4.5, true), "AAA");
  assert.equal(findWcagLevel(3, true), "AA");
  assert.equal(findWcagLevel(2.9, true), null);
  assert.equal(isLargeText(24, 400), true);
  assert.equal(isLargeText(20, 400), false);
  assert.equal(isLargeText(20, 700), true);
});
