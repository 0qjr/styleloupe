import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test as base, chromium } from "@playwright/test";

const EXTENSION_FOLDER = fileURLToPath(new URL("../../extension", import.meta.url));

function copyExtensionWithLocalAccess(folder) {
  cpSync(EXTENSION_FOLDER, folder, { recursive: true });
  const manifestFile = join(folder, "manifest.json");
  const manifest = JSON.parse(readFileSync(manifestFile, "utf8"));
  manifest.host_permissions = ["http://127.0.0.1/*"];
  writeFileSync(manifestFile, JSON.stringify(manifest));
}

function startServer(pages) {
  const server = createServer((request, response) => {
    const page = pages[request.url];
    response.writeHead(page ? 200 : 404, {
      "Content-Type": "text/html; charset=utf-8",
      ...page?.headers,
    });
    response.end(page?.html);
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

export const test = base.extend({
  browserLanguage: ["en-US", { option: true }],
  context: async ({ browserLanguage }, use) => {
    const folder = mkdtempSync(join(tmpdir(), "styleloupe-"));
    const extension = join(folder, "extension");
    copyExtensionWithLocalAccess(extension);
    const context = await chromium.launchPersistentContext(join(folder, "profile"), {
      channel: "chromium",
      viewport: { width: 1000, height: 700 },
      args: [
        `--disable-extensions-except=${extension}`,
        `--load-extension=${extension}`,
        `--lang=${browserLanguage}`,
      ],
      env: { ...process.env, LANGUAGE: browserLanguage.replace("-", "_") },
    });
    await use(context);
    await context.close();
    rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
  },
  worker: async ({ context }, use) => {
    await use(context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker")));
  },
  openPage: async ({ context }, use) => {
    const servers = [];
    await use(async (html, headers = {}) => {
      const server = await startServer({ "/": { html, headers } });
      servers.push(server);
      const page = context.pages()[0];
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      return page;
    });
    for (const server of servers) {
      server.close();
      server.closeAllConnections();
    }
  },
  loupe: async ({ worker }, use) => {
    await use(createLoupe(worker));
  },
});

function createLoupe(worker) {
  const readPanel = (selector) =>
    worker.evaluate(async (wantedSelector) => {
      const [tab] = await chrome.tabs.query({ active: true });
      const [{ result }] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        args: [wantedSelector],
        func: (query) => {
          const host = document.documentElement.lastElementChild;
          const root = host instanceof HTMLElement && chrome.dom.openOrClosedShadowRoot(host);
          return [...(root ? root.querySelectorAll(query) : [])].map((node) => {
            const { x, y, width, height } = node.getBoundingClientRect();
            return { text: node.textContent, x, y, width, height };
          });
        },
      });
      return result;
    }, selector);

  return {
    readPanel,
    clickIcon: () =>
      worker.evaluate(async () => {
        const [tab] = await chrome.tabs.query({ active: true });
        await toggleInspection(tab);
      }),
    readRow: async (label) => {
      const rows = await readPanel(".row");
      const row = rows.find(({ text }) => text.startsWith(label));
      return row?.text.slice(label.length).trim();
    },
    clickButton: async (page, label) => {
      const buttons = await readPanel("button");
      const button = buttons.find(({ text }) => text.trim() === label);
      await page.mouse.click(button.x + button.width / 2, button.y + button.height / 2);
    },
  };
}

export { expect } from "@playwright/test";
