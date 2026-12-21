import assert from "node:assert/strict";
import { test } from "node:test";
import { loadContent } from "./load-content.js";

const { exportAsCss, exportAsJson } = loadContent("colors.js", "export.js");
const COLORS = [
  { color: { red: 255, green: 255, blue: 255, alpha: 1 }, count: 12 },
  { color: { red: 0, green: 0, blue: 0, alpha: 0.5 }, count: 3 },
];

test("the palette is exported as CSS variables", () => {
  assert.equal(
    exportAsCss(COLORS, "hex"),
    ":root {\n  --color-1: #ffffff;\n  --color-2: #00000080;\n}\n",
  );
});

test("the palette is exported as JSON with its frequency", () => {
  assert.deepEqual(JSON.parse(exportAsJson(COLORS, "rgb")), {
    colors: [
      { value: "rgb(255 255 255)", count: 12 },
      { value: "rgb(0 0 0 / 0.5)", count: 3 },
    ],
  });
});
