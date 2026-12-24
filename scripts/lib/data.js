// Load the files under data/.
import fs from "node:fs";

export const ROOT = new URL("../../", import.meta.url);
export const read = (name) => JSON.parse(fs.readFileSync(new URL(`data/${name}.json`, ROOT), "utf8"));
export const readOptional = (name, fallback) => (fs.existsSync(new URL(`data/${name}.json`, ROOT)) ? read(name) : fallback);
export const norm = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "");
export const arxivOf = (url) => (String(url ?? "").match(/arxiv\.org\/abs\/([^v\s]+)/) || [])[1] ?? null;
