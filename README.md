# How small is small?

Companion site for "Small Language Models: A Unified Survey". Plain HTML, CSS and JavaScript. There is no build step, and the page loads nothing from other servers.

**Open it.** Double-click `index.html`.

**Hosting.** This is the `gh-pages` branch of [awesome-slm](https://github.com/AI-in-Transportation-Lab/awesome-slm). GitHub Pages serves it as it is. The list of papers, models and tools is on `main`.

**Add links to the paper.** Fill in the URLs in `js/config.js`. Empty links stay hidden. Update the BibTeX entry there too once the paper has a DOI.

**Update the numbers after editing the paper.**

    python3 tools/build_data.py <folder with the LaTeX source>
    node tools/test_model.js

The first command reads the paper's LaTeX tables and rewrites `js/data.js`. The second recomputes Tables 4 and 10 with the page's own code and compares every value with the printed one. Numbers inside sentences are in `index.html`, `js/story.js` and `js/app.js` and must be edited by hand, as must section and table numbers.

| File | What it does |
|---|---|
| `js/story.js` | Opening scroll story. One square is ten million parameters. |
| `js/model.js` | The paper's equations: memory and speed tests, network model. |
| `js/app.js` | Every interactive section after the story. |

Fonts are Anybody and Hanken Grotesk, both under the SIL Open Font License (texts in `fonts/`).
