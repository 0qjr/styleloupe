import { expect, test } from "./extension-fixture.js";

const CASES = [
  ["white canvas", "<p>Text</p>", "21:1, WCAG AAA"],
  [
    "stacked transparent backgrounds",
    `<div style="background: #000"><p style="background: rgb(255 255 255 / 0.5); color: #fff">
      Text</p></div>`,
    "3.94:1, below WCAG AA",
  ],
  ["modern color syntax", `<p style="background: oklch(0 0 0); color: white">Text</p>`, "21:1"],
  [
    "gradient",
    `<div style="background: linear-gradient(red, blue)"><p>Text</p></div>`,
    "undetermined",
  ],
  [
    "picture behind an overlaid text",
    `<div style="position: relative"><canvas width="600" height="100"></canvas>
      <p style="position: absolute; top: 0">Text</p></div>`,
    "undetermined",
  ],
  ["opacity", `<div style="opacity: 0.5"><p>Text</p></div>`, "undetermined"],
  [
    "painted pseudo element",
    `<style>div::before { content: ""; position: absolute; inset: 0; background: red; z-index: -1 }
      </style><div style="position: relative; z-index: 0"><p>Text</p></div>`,
    "undetermined",
  ],
  [
    "text over two backgrounds",
    `<div style="position: relative; width: 400px">
      <div style="position: absolute; inset: 0 200px 0 0; background: #000"></div>
      <p style="position: relative">${"Text ".repeat(14)}</p></div>`,
    "undetermined",
  ],
  [
    "decorative line under the text",
    `<style>p::after { content: ""; position: absolute; inset: auto 0 0 0; height: 2px; background: red }
      </style><p style="position: relative; padding: 10px 0">Text</p>`,
    "21:1, WCAG AAA",
  ],
  [
    "decoration that ignores the pointer",
    `<div style="position: absolute; inset: 0; background: #000; pointer-events: none"></div>
      <p style="position: relative">Text</p>`,
    "undetermined",
  ],
  [
    "shortened text",
    `<p style="width: 80px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis">
      ${"Text ".repeat(20)}</p>`,
    "21:1, WCAG AAA",
  ],
  [
    "table row background",
    `<table><tr style="background: #000"><td><p style="color: #fff">Text</p></td></tr></table>`,
    "21:1, WCAG AAA",
  ],
  ["text clipped background", `<p style="background-clip: text">Text</p>`, "undetermined"],
  ["no text", `<p style="height: 40px"></p>`, "no text in this element"],
];

for (const [name, html, expected] of CASES) {
  test(`contrast: ${name}`, async ({ openPage, loupe }) => {
    const page = await openPage(`<!doctype html><body>${html}</body>`);
    await loupe.clickIcon();
    const area = await page.locator("p").boundingBox();
    await page.mouse.move(area.x + 5, area.y + area.height / 2);

    expect(await loupe.readRow("Contrast")).toContain(expected);
  });
}
