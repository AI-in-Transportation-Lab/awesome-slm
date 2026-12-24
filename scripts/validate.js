// Check everything under data/. Run by CI and by `npm run build`.
import { read, readOptional, norm } from "./lib/data.js";

const errors = [];
const fail = (m) => errors.push(m);
const isWeb = (u) => /^https:\/\/\S+$/.test(u ?? "");
const need = (o, keys, where) => { for (const k of keys) if (o[k] === undefined || o[k] === null || o[k] === "") fail(`${where}: missing ${k}`); };
const unique = (items, key, where) => {
  const seen = new Set();
  for (const i of items) { const k = key(i); if (seen.has(k)) fail(`${where}: duplicate ${k}`); seen.add(k); }
};

const meta = read("meta"), topics = read("topics"), papers = read("papers"), models = read("models"), tools = read("tools"), problems = read("open-problems");
const candidates = readOptional("candidates", []);
need(meta, ["name", "tagline", "repo", "site", "search_date", "paper"], "meta.json");

const topicIds = new Set(topics.map((t) => t.id));
for (const p of papers) {
  need(p, ["id", "title", "authors", "year", "venue", "url", "topic"], `paper ${p.id}`);
  if (!topicIds.has(p.topic)) fail(`paper ${p.id}: unknown topic ${p.topic}`);
  if (!isWeb(p.url)) fail(`paper ${p.id}: bad url ${p.url}`);
}
unique(papers, (p) => p.id, "papers.json");
unique(papers, (p) => norm(p.title), "papers.json title");
unique(papers, (p) => p.url, "papers.json url");
for (const t of topics) if (!papers.some((p) => p.topic === t.id)) fail(`topic ${t.id}: no papers`);

for (const m of models) {
  need(m, ["name", "developer", "released", "stored_b", "active_b", "architecture", "context", "license", "weights", "report"], `model ${m.name}`);
  if (!/^\d{4}-\d{2}$/.test(m.released)) fail(`model ${m.name}: bad release month ${m.released}`);
  if (m.active_b > m.stored_b) fail(`model ${m.name}: more active than stored parameters`);
  if (!isWeb(m.weights) || !isWeb(m.report)) fail(`model ${m.name}: bad url`);
}
unique(models, (m) => m.name, "models.json");
unique(models, (m) => m.weights, "models.json weights");

for (const t of tools) {
  need(t, ["group", "name", "url", "description", "language", "license", "verified"], `tool ${t.name}`);
  if (!isWeb(t.url)) fail(`tool ${t.name}: bad url ${t.url}`);
  if (/\.$/.test(t.description)) fail(`tool ${t.name}: description ends with a full stop`);
}
unique(tools, (t) => t.url, "tools.json");
if (problems.length !== 12) fail(`open-problems.json: expected 12, found ${problems.length}`);

const listed = new Set(papers.map((p) => norm(p.title)));
for (const c of candidates) {
  need(c, ["id", "title", "published", "url"], `candidate ${c.id}`);
  if (listed.has(norm(c.title))) fail(`candidate ${c.id}: already in papers.json`);
}
unique(candidates, (c) => c.id, "candidates.json");

if (errors.length) { console.error(errors.map((e) => `- ${e}`).join("\n")); process.exit(1); }
console.log(`ok: ${papers.length} papers, ${models.length} models, ${tools.length} tools, ${candidates.length} candidates`);
