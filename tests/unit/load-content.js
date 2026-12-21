import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";

const CONTENT_FOLDER = new URL("../../extension/content/", import.meta.url);

export function loadContent(...files) {
  const context = createContext({});
  for (const file of files) {
    runInContext(readFileSync(new URL(file, CONTENT_FOLDER), "utf8"), context);
  }
  return context;
}

export function toPlainValue(value) {
  return JSON.parse(JSON.stringify(value));
}
