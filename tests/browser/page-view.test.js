import { expect, test } from "./extension-fixture.js";

const PAGE = `<!doctype html><html><head><style>
  body { margin: 40px; background: #fafafa; color: #222222; font-family: monospace; }
  li { border-top: 1px solid #cccccc; }
  .hidden { display: none; color: #ff0000; }
</style></head><body>
  <ul><li>One</li><li>Two</li><li>Three</li></ul><p class="hidden">Hidden</p>
</body></html>`;

test("colors and fonts are sorted by frequency", async ({ openPage, loupe }) => {
  const page = await openPage(PAGE);
  await loupe.clickIcon();
  await loupe.clickButton(page, "Page");

  const rows = (await loupe.readPanel("li")).map(({ text }) => text);
  expect(rows).toEqual(["#2222223", "#cccccc3", "#fafafa1", "monospace (not certain)3"]);
});

test("the palette is copied as CSS and JSON", async ({ openPage, loupe, context }) => {
  await context.grantPermissions(["clipboard-read"]);
  const page = await openPage(PAGE);
  const readClipboard = () => page.evaluate(() => navigator.clipboard.readText());
  await loupe.clickIcon();
  await loupe.clickButton(page, "Page");

  await loupe.clickButton(page, "Copy as CSS");
  expect((await readClipboard()).replaceAll("\r", "")).toContain(":root {\n  --color-1: #222222;");
  expect((await loupe.readPanel(".status"))[0].text).toBe("Palette copied");
  await loupe.clickButton(page, "Copy as JSON");
  expect(JSON.parse(await readClipboard()).colors[2]).toEqual({ value: "#fafafa", count: 1 });
});
