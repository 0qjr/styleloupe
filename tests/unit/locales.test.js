import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

const EXTENSION = new URL("../../extension/", import.meta.url);
const read = (path) => readFileSync(new URL(path, EXTENSION), "utf8");
const loadMessages = (language) => JSON.parse(read(`_locales/${language}/messages.json`));
const english = loadMessages("en");
const french = loadMessages("fr");

test("both languages have the same messages and placeholders", () => {
  assert.deepEqual(Object.keys(english), Object.keys(french));
  for (const [key, { placeholders }] of Object.entries(english)) {
    assert.deepEqual(placeholders, french[key].placeholders, key);
  }
});

test("messages do not use dashes as punctuation", () => {
  for (const { message } of [...Object.values(english), ...Object.values(french)]) {
    assert.doesNotMatch(message, /[\u2013\u2014]|\s-\s/);
  }
});

test("every message key used in the code exists", () => {
  const files = ["blocked.html", "manifest.json"].concat(
    readdirSync(new URL("content/", EXTENSION)).map((file) => `content/${file}`),
  );
  const source = files.map(read).join("\n");
  const patterns = [
    /translate\("(\w+)"/g,
    /create(?:Row|ColorRow|FixedText)\(\s*"(\w+)"/g,
    /data-message="(\w+)"/g,
    /__MSG_(\w+)__/g,
  ];
  const keys = patterns.flatMap((pattern) => [...source.matchAll(pattern)].map(([, key]) => key));

  assert.ok(keys.length > 30);
  assert.deepEqual(
    keys.filter((key) => !(key in english)),
    [],
  );
});

test("permissions stay limited", () => {
  const manifest = JSON.parse(read("manifest.json"));

  assert.deepEqual(manifest.permissions, ["activeTab", "scripting", "storage"]);
  assert.equal(manifest.host_permissions, undefined);
  assert.equal(manifest.web_accessible_resources, undefined);
});
