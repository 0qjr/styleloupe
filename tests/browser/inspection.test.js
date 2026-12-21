import { expect, test } from "./extension-fixture.js";

const ARTICLE = `<!doctype html><html lang="en"><head><style>
  body { margin: 40px; background: #ffffff; font-family: Missing, monospace; }
  h1 { font-size: 32px; font-weight: 700; color: #767676; margin: 0 0 20px; }
  a { color: rgb(0, 0, 238); padding: 4px 8px; border-radius: 6px; }
</style></head><body>
  <h1 id="title" class="big">A page title</h1>
  <a href="/other">A link</a>
  <button onclick="document.title = 'clicked'">A button</button>
</body></html>`;

test("hovering shows the style of the element", async ({ openPage, loupe }) => {
  const page = await openPage(ARTICLE);
  await loupe.clickIcon();
  await page.hover("h1");

  expect((await loupe.readPanel("h2"))[0].text).toBe("h1#title.big");
  expect(await loupe.readRow("Font used")).toBe("monospace (not certain)");
  expect(await loupe.readRow("Size")).toBe("32px");
  expect(await loupe.readRow("Weight")).toBe("700");
  expect(await loupe.readRow("Text color")).toBe("#767676");
  expect(await loupe.readRow("Background")).toBe("transparent");
  expect(await loupe.readRow("Contrast")).toBe("4.54:1, WCAG AAA");
  expect(await loupe.readRow("Margin")).toBe("0px 0px 20px");

  const [frame] = await loupe.readPanel(".frame");
  const title = await page.locator("h1").boundingBox();
  expect(frame).toMatchObject(title);
});

test("clicking freezes the element without triggering the page", async ({ openPage, loupe }) => {
  const page = await openPage(ARTICLE);
  const address = page.url();
  await loupe.clickIcon();
  await page.getByText("A button").click();
  await page.getByText("A link").click();
  await page.hover("h1");

  expect(page.url()).toBe(address);
  expect(await page.title()).toBe("");
  expect((await loupe.readPanel("h2"))[0].text).toBe("a");
  expect(await loupe.readRow("Padding")).toBe("4px 8px");

  await loupe.clickButton(page, "Unfreeze");
  await page.hover("h1");
  expect((await loupe.readPanel("h2"))[0].text).toBe("h1#title.big");
});

test("a clicked value is copied", async ({ openPage, loupe, context }) => {
  await context.grantPermissions(["clipboard-read"]);
  const page = await openPage(ARTICLE);
  await loupe.clickIcon();
  await page.click("a");
  await loupe.clickButton(page, "#0000ee");

  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("#0000ee");
  expect((await loupe.readPanel(".status"))[0].text).toBe("Copied: #0000ee");
});

for (const closeWith of ["Escape", "Close", "icon"]) {
  test(`closing with ${closeWith} leaves nothing in the page`, async ({ openPage, loupe }) => {
    const page = await openPage(ARTICLE);
    const htmlBefore = await page.content();
    const listenersBefore = await countWindowListeners(page);
    await loupe.clickIcon();
    await page.click("h1");
    expect(await countWindowListeners(page)).toBeGreaterThan(listenersBefore);

    if (closeWith === "Escape") {
      await page.keyboard.press("Escape");
    } else if (closeWith === "Close") {
      await loupe.clickButton(page, "Close");
    } else {
      await loupe.clickIcon();
    }

    expect(await page.content()).toBe(htmlBefore);
    expect(await countWindowListeners(page)).toBe(listenersBefore);
    await page.getByText("A button").click();
    expect(await page.title()).toBe("clicked");

    await loupe.clickIcon();
    await page.hover("h1");
    expect(await loupe.readRow("Size")).toBe("32px");
  });
}

async function countWindowListeners(page) {
  const session = await page.context().newCDPSession(page);
  const worlds = [];
  session.on("Runtime.executionContextCreated", ({ context }) => worlds.push(context));
  await session.send("Runtime.enable");
  const counts = await Promise.all(
    worlds.map(async ({ uniqueId }) => {
      const { result } = await session.send("Runtime.evaluate", {
        expression: "window",
        uniqueContextId: uniqueId,
      });
      const { listeners } = await session.send("DOMDebugger.getEventListeners", {
        objectId: result.objectId,
      });
      return listeners.length;
    }),
  );
  await session.detach();
  return counts.reduce((total, count) => total + count, 0);
}

test("a hostile page cannot restyle or block the panel", async ({ openPage, loupe }) => {
  const page = await openPage(
    `<!doctype html><html><head><style>
      * { display: none !important; font-size: 90px !important; }
      html, head, body, p { display: block !important; }
      html { font-size: 40px; }
    </style></head><body><p>Text</p></body></html>`,
    { "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'" },
  );
  await loupe.clickIcon();
  await page.hover("p");

  const [panel] = await loupe.readPanel(".panel");
  expect(panel.width).toBe(320);
  expect(panel.x + panel.width).toBe(984);
  expect(await loupe.readRow("Size")).toBe("90px");
});

test("elements inside closed shadow roots are reached", async ({ openPage, loupe }) => {
  const page = await openPage(`<!doctype html><body style="background: #fff"><div id="host"></div>
    <script>
      const root = document.getElementById("host").attachShadow({ mode: "closed" });
      root.innerHTML = "<p style='color: #000; font-size: 18px'>Inside</p>";
    </script></body>`);
  await loupe.clickIcon();
  await page.mouse.move(20, 35);

  expect((await loupe.readPanel("h2"))[0].text).toBe("p");
  expect(await loupe.readRow("Contrast")).toBe("21:1, WCAG AAA");
});

test("preferences are kept for the next inspection", async ({ openPage, loupe, worker }) => {
  await worker.evaluate(() => chrome.storage.local.set({ colorFormat: "hsl" }));
  const page = await openPage(ARTICLE);
  await loupe.clickIcon();
  await loupe.clickButton(page, "Move to the left");
  await page.keyboard.press("Escape");
  await loupe.clickIcon();
  await page.hover("h1");

  expect((await loupe.readPanel(".panel"))[0].x).toBe(16);
  expect(await loupe.readRow("Text color")).toBe("hsl(0 0% 46%)");
});

test("a protected page opens an explanation", async ({ context, loupe, worker }) => {
  const page = context.pages()[0];
  await page.goto("chrome://version");
  await loupe.clickIcon();
  const popups = await worker.evaluate(() =>
    chrome.runtime.getContexts({ contextTypes: ["POPUP"] }),
  );
  expect(popups.map(({ documentUrl }) => new URL(documentUrl).pathname)).toEqual(["/blocked.html"]);

  await page.goto(popups[0].documentUrl);
  await expect(page.locator("h1")).toHaveText("This page cannot be inspected");
  await expect(page.locator("p")).toContainText("Open a website");
});

test.describe("in French", () => {
  test.use({ browserLanguage: "fr" });

  test("the panel follows the browser language", async ({ openPage, loupe }) => {
    const page = await openPage(ARTICLE);
    await loupe.clickIcon();
    await page.hover("h1");

    expect(await loupe.readRow("Taille")).toBe("32px");
  });
});
