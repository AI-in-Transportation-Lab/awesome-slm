# Contributing

Issues and pull requests are welcome.

## What belongs here

- **Models** with public weights that are small in the sense of the survey: they can fit a phone, laptop or single edge device.
- **Papers** about small language models, or about methods that small models depend on.
- **Tools** that are public, documented and maintained.
- **Corrections** to links, licenses, sizes and dates.

## Edit the data, not the README

`README.md` and `NEW.md` are generated. Edit these files instead:

| File | Contents |
| --- | --- |
| `data/papers.json` | Curated papers. `topic` must be an id from `data/topics.json`. |
| `data/models.json` | Models. Sizes are in billions: `stored_b` for all parameters, `active_b` for those used per token. |
| `data/tools.json` | Tools, with the date somebody last checked the link and license. |
| `data/candidates.json` | Written by the daily job. Do not edit it. |

A paper entry looks like this:

```json
{
  "id": "liu2024mobilellm",
  "title": "MobileLLM: Optimizing Sub-billion Parameter Language Models for On-Device Use Cases",
  "authors": "Liu et al.",
  "year": 2024,
  "venue": "ICML",
  "url": "https://arxiv.org/abs/2402.14905",
  "topic": "model-reports"
}
```

Link to the DOI or the arXiv abstract page, not to a PDF. Then run this with Node 20 or later. There is nothing to install.

```bash
npm run build
```

It checks the data and regenerates both Markdown files. Commit them together with your change.

## New arXiv papers

`scripts/update-candidates.js` runs every day and adds keyword matches to `NEW.md`. To promote one, add it to `data/papers.json`. The next run removes it from the candidates.

## Website

The site is on the `gh-pages` branch and has its own README.
