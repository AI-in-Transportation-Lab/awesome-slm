// Daily refresh: collect new small-language-model papers from arXiv into data/candidates.json.
// Candidates are matched by keyword only. Nobody has read them, and they never enter the curated lists automatically.
//
//   node scripts/update-candidates.js               last 7 days (daily job)
//   node scripts/update-candidates.js --days 30     a wider window
//
// The first run starts at the survey's search date. If arXiv is down, the existing file is kept.
import fs from "node:fs";
import { search } from "./lib/arxiv.js";
import { ROOT, read, readOptional, norm, arxivOf } from "./lib/data.js";

const KEEP_DAYS = 180;
const QUERY = '(ti:"small language model" OR ti:"small language models" OR ti:SLM OR ti:SLMs OR abs:"small language models" OR (ti:"on-device" AND abs:"language model")) AND (cat:cs.* OR cat:eess.* OR cat:stat.ML)';
const inScope = (title, summary) =>
  /small(er)? language model|\bSLMs?\b/i.test(title) ||
  (/on-device|edge|mobile|smartphone/i.test(title) && /\bLLMs?\b|language model/i.test(title)) ||
  (summary.match(/small language model|\bSLMs?\b/gi) ?? []).length >= 2;

const FILE = new URL("data/candidates.json", ROOT);
const day = (offset) => new Date(Date.now() - offset * 864e5).toISOString().slice(0, 10);
const i = process.argv.indexOf("--days");
const from = i > -1 ? day(Number(process.argv[i + 1])) : fs.existsSync(FILE) ? day(7) : read("meta").search_date;

const papers = read("papers"), models = read("models");
const known = new Set([...papers.map((p) => norm(p.title)), ...papers.map((p) => arxivOf(p.url)), ...models.map((m) => arxivOf(m.report))].filter(Boolean));
const byId = new Map(readOptional("candidates", []).map((c) => [c.id, c]));
let added = 0;
try {
  for (const p of await search(QUERY, { pages: 3 })) {
    if (p.published < from || byId.has(p.id) || known.has(p.id) || known.has(norm(p.title)) || !inScope(p.title, p.summary)) continue;
    byId.set(p.id, { id: p.id, title: p.title, authors: p.authors.slice(0, 3), n_authors: p.authors.length, published: p.published, url: p.url });
    added++;
  }
} catch (err) {
  console.warn(`arXiv skipped: ${err.message}`);
}
const out = [...byId.values()]
  .filter((c) => c.published >= day(KEEP_DAYS) && !known.has(c.id) && !known.has(norm(c.title)))
  .sort((a, b) => b.published.localeCompare(a.published) || a.title.localeCompare(b.title));
fs.writeFileSync(FILE, JSON.stringify(out, null, 2) + "\n");
console.log(`candidates: +${added}, total ${out.length} (published from ${from})`);
