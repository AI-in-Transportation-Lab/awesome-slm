(function () {
  'use strict';
  const D = window.SLM, M = window.Model, $ = id => document.getElementById(id);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const el = (t, a = {}, ...kids) => { const e = document.createElement(t); for (const k in a) k === 'text' ? e.textContent = a[k] : e.setAttribute(k, a[k]); e.append(...kids); return e; };
  const NS = 'http://www.w3.org/2000/svg', sv = (t, a = {}, txt) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (txt != null) e.textContent = txt; return e; };
  const units = t => t.replace(/(\d) ([BM])\b/g, '$1$2');
  const sig = v => v >= 100 ? Math.round(v).toLocaleString('en-US') : v >= 10 ? String(Math.round(v)) : v.toFixed(1);

  /* one-of-many buttons with arrow keys */
  function pick(box, opts, start, fn) {
    if (opts) { box.setAttribute('role', 'radiogroup'); const lg = box.closest('fieldset'); if (lg) box.setAttribute('aria-label', lg.querySelector('legend').textContent);
      opts.forEach(o => box.append(el('button', { type: 'button', role: 'radio', 'data-v': o[0], text: o[1] }))); }
    const bs = [...box.querySelectorAll('button')];
    const set = (b, quiet) => { bs.forEach(q => { q.setAttribute('aria-checked', q === b); q.tabIndex = q === b ? 0 : -1; }); if (!quiet) fn(b.dataset.v); };
    bs.forEach((b, i) => { b.type = 'button'; b.addEventListener('click', () => set(b));
      b.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); const n = bs[(i + d + bs.length) % bs.length]; n.focus(); set(n); } }); });
    set(bs.find(b => b.dataset.v === String(start)) || bs[0], true);
  }
  function whenSeen(node, fn, off) { new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? fn() : off && off()), { threshold: .15 }).observe(node); }

  /* bar */
  const nav = [...document.querySelectorAll('.bar nav a')], secs = nav.map(a => document.querySelector(a.getAttribute('href')));
  function bar() {
    document.querySelector('.bar').classList.toggle('on', scrollY > innerHeight * .6);
    let k = 0; secs.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * .4) k = i; });
    nav.forEach((a, i) => { if (i === k) { if (!a.hasAttribute('aria-current')) { a.setAttribute('aria-current', 'true'); const n = a.parentElement; n.scrollLeft = a.offsetLeft - n.offsetLeft - n.clientWidth / 2 + a.offsetWidth / 2; } } else a.removeAttribute('aria-current'); });
  }
  addEventListener('scroll', bar, { passive: true }); bar();

  pick($('cutoffs'), null, 10, v => window.Story.cutoff(v));

  /* ---------- does it fit ---------- */
  (function () {
    const st = { m: 'Qwen2.5-7B', d: 'phone', bits: 4.5, ctx: 4096, r: 5 };
    pick($('fit-model'), D.fit.map(m => [m.name, m.name]), st.m, v => { st.m = v; show(); });
    pick($('fit-device'), M.DEVICES.map(d => [d.id, d.name]), st.d, v => { st.d = v; show(); });
    pick($('fit-bits'), [[4.5, '4.5 bits'], [8, '8 bits'], [16, '16 bits']], st.bits, v => { st.bits = +v; show(); });
    pick($('fit-rate'), [[5, 'Reading along'], [25, 'Quick back and forth']], st.r, v => { st.r = +v; show(); });
    $('fit-ctx').addEventListener('input', e => { st.ctx = 2 ** +e.target.value; show(); });
    const TEXT = 'The device writes this line one token at a time, and before each one it reads the model out of memory again. If the words arrive more slowly than you read them, the wait is all you notice. '.split(/(?<= )/);
    let timer = 0, on = false, rate = 0, start = 0;
    function type(now) { if (!on) return; const box = $('fit-typed'), n = Math.floor((now - start) / 1000 * rate); box.textContent = rate ? TEXT.slice(0, n % (TEXT.length + Math.ceil(rate))).join('') : ''; timer = requestAnimationFrame(type); }
    function show() {
      const m = D.fit.find(q => q.name === st.m), d = M.DEVICES.find(q => q.id === st.d), e = M.envelope(m, d, st.bits, st.ctx);
      $('fit-ctx-out').textContent = (st.ctx / 1024) + 'K tokens'; $('fit-ctx').setAttribute('aria-valuetext', st.ctx / 1024 + ' thousand tokens');
      const max = Math.max(e.need, d.M) * 1.02, t = $('fit-tank'), pc = v => v / max * 100 + '%';
      t.querySelector('.tank-w').style.width = pc(e.F); t.querySelector('.tank-k').style.width = pc(e.K); t.querySelector('.tank-line').style.left = pc(d.M); t.classList.toggle('over', !e.fits);
      const k = $('fit-key'); k.textContent = ''; [['Weights', e.F], ['Cache', e.K], ['Memory you can use', d.M]].forEach(r => k.append(el('div', {}, el('dt', { text: r[0] }), el('dd', { text: (r[1] < 1 ? r[1].toFixed(2) : r[1].toFixed(1)) + ' GB' }))));
      const on = { phone: 'this phone', pi: 'a Raspberry Pi 5', m4: 'a 16 GB laptop', agx: 'a Jetson AGX Orin', 4090: 'an RTX 4090' }[d.id], use = st.r === 5 ? 'reading along' : 'quick back and forth';
      $('fit-verdict').textContent = !e.fits ? `Not small on ${on}. It needs ${e.need.toFixed(1)} GB and gets ${d.M}.`
        : e.bound < st.r ? `It fits on ${on}, but it is too slow for ${use}.`
        : e.bound >= 2.7 * st.r ? `Small on ${on}.` : `Perhaps small on ${on}. Measure it.`;
      $('fit-typed-cap').textContent = !e.fits ? 'Nothing to run. Try fewer bits, a shorter conversation, or another device.' : `At its ceiling, ${sig(e.bound)} tokens per second, it writes like this. ` + (e.bound >= 2.7 * st.r ? 'Even the least efficient case on record would keep up.' : e.bound < st.r ? 'Real runs are slower still.' : 'Real runs reach a third to nine tenths of that.');
      rate = e.fits ? e.bound : 0; start = performance.now(); if (still.matches) $('fit-typed').textContent = e.fits ? TEXT.join('') : '';
    }
    show(); $('fit-form').addEventListener('submit', e => e.preventDefault());
    if (!still.matches) whenSeen($('fit-typed'), () => { if (!on) { on = true; start = performance.now(); type(start); } }, () => { on = false; cancelAnimationFrame(timer); });
  })();

  /* ---------- frontier ---------- */
  (function () {
    const NAME = { 'Function calling, seen': 'Calling functions, familiar app', 'Function calling, unseen': 'Calling functions, new app', 'GSM8K, base': 'Grade-school maths', 'HumanEval': 'Short programs', 'RULER, 4K tokens': 'Finding facts in 4K tokens', 'MMLU, base': 'General knowledge', 'BIG-Bench Hard, base': 'Mixed hard reasoning', 'IFEval, strict prompt': 'Following instructions', 'KAMI v0.1': 'File and database agent work', 'MATH, base': 'Competition maths', 'MMLU-Pro, base': 'Harder knowledge', 'LiveCodeBench': 'Recent coding contests', 'RULER, 128K tokens': 'Finding facts in 128K tokens' };
    const t = $('heat'), head = el('tr', {}, el('th', { scope: 'col', text: 'Parameters' })); D.sizes.forEach(s => head.append(el('th', { scope: 'col', text: s + 'B' }))); t.append(el('thead', {}, head));
    const body = el('tbody'); t.append(body);
    D.frontier.forEach(r => { const tr = el('tr', {}, el('th', { scope: 'row', text: NAME[r.task], title: r.task })); r.v.forEach((v, i) => tr.append(el('td', { class: v === null ? 'nil' : i > 3 ? 'big' : '', text: v === null ? 'n/a' : v.toFixed(1) }))); body.append(tr); });
    const inp = $('share');
    function show() {
      const q = +inp.value / 100; $('share-out').textContent = inp.value + '% of the 72B score'; let small = 0;
      D.frontier.forEach((r, j) => { const need = r.v[6] * q, first = r.v.findIndex(v => v !== null && v >= need - 1e-9); if (first < 4) small++;
        [...body.rows[j].cells].slice(1).forEach((c, i) => { const v = r.v[i]; if (v === null) return; c.classList.toggle('hit', i === first); c.classList.toggle('ok', i !== first && v >= need - 1e-9); }); });
      $('frontier-says').textContent = `At ${inp.value}%, a model under 10B is enough for ${small} of these 13 tasks.` + (inp.value === '90' ? ' They are the short, well-specified ones. Many steps, broad knowledge and long inputs still want more parameters.' : '');
    }
    inp.addEventListener('input', show); show();
  })();

  /* ---------- six paradigms ---------- */
  (function () {
    const P = { you: [80, 150], slm: [350, 150], llm: [740, 150] };
    const K = [
      { n: 'Routing', s: [['you', 'slm', 'q', 'A router reads your question and predicts how hard it is.'], ['slm', 'you', 'd', 'Easy ones stay with the small model.'], ['you', 'llm', 'q', 'Hard ones go straight to the large model.'], ['llm', 'you', 'c', 'Only one model ever answers.']] },
      { n: 'Cascading', s: [['you', 'slm', 'q', 'The small model always answers first.'], ['slm', 'slm', 'd', 'A check looks at how sure it is.'], ['slm', 'llm', 'd', 'If the answer looks shaky, the question moves up.'], ['llm', 'you', 'c', 'The large model answers instead. A confident mistake is never caught.']] },
      { n: 'Splitting the task', s: [['you', 'llm', 'q', 'The large model writes a plan.'], ['llm', 'slm', 'c', 'It hands out the simple pieces.'], ['slm', 'llm', 'd', 'The small model works through them and reports back.'], ['llm', 'you', 'c', 'The results are merged into one answer.']] },
      { n: 'Drafting together', s: [['you', 'slm', 'q', 'The small model starts writing.'], ['slm', 'llm', 'd', 'Every few tokens, its draft goes up.'], ['llm', 'slm', 'c', 'The large model keeps the good part and corrects the rest.'], ['slm', 'you', 'd', 'Repeat until the answer is done. In our example, about 49 round trips.']] },
      { n: 'Keeping secrets', s: [['you', 'slm', 'q', 'Your private details stop at the phone.'], ['slm', 'llm', 'd', 'A cleaned-up request goes out.'], ['llm', 'slm', 'c', 'A generic outline comes back.'], ['slm', 'you', 'd', 'The small model fills your details in. One such system still leaked 7.5% of private information.']] },
      { n: 'Learning together', s: [['llm', 'slm', 'c', 'Before anyone uses it, the large model writes training data.'], ['slm', 'slm', 'd', 'The small model learns from it, next to private data that stays put.'], ['slm', 'llm', 'd', 'It sends back scores or updates.'], ['llm', 'llm', 'c', 'The large model improves as well.']] }
    ];
    const svg = $('par-svg'), wrap = svg.closest('.par'), draw = (a, t) => { const e = sv(a, t); svg.append(e); return e; };
    draw('path', { d: 'M80 150H740', stroke: '#c5cfe2', 'stroke-width': 3 });
    draw('path', { d: 'M80 150C260 -20 560 -20 740 150', stroke: '#c5cfe2', 'stroke-width': 3, fill: 'none', id: 'arc' });
    draw('rect', { x: 42, y: 112, width: 76, height: 76, fill: '#10204a' }); draw('rect', { x: 308, y: 78, width: 84, height: 144, rx: 12, fill: '#2448e0' }); draw('rect', { x: 640, y: 50, width: 200, height: 200, fill: '#f26b21' });
    [[80, 156, 'You', 'in'], [350, 146, 'Small', 'in'], [350, 168, 'model', 'in'], [740, 156, 'Large model', ''], [350, 252, 'On the phone', ''], [740, 280, 'In the cloud', '']].forEach(t => svg.append(sv('text', { x: t[0], y: t[1], 'text-anchor': 'middle', class: t[3] }, t[2])));
    const ring = draw('rect', { fill: 'none', stroke: '#ffc21a', 'stroke-width': 8, opacity: 0 }), pk = draw('g', { opacity: 0 });
    for (let i = 0; i < 4; i++) pk.append(sv('rect', { x: (i % 2) * 15 - 14, y: (i > 1 ? 15 : 0) - 14, width: 12, height: 12, stroke: '#fff', 'stroke-width': 2 }));
    let cur = K[0], t0 = 0, raf = 0, play = !still.matches, seen = false, last = -1; const T = 2600;
    const pos = (a, b, t) => { if (P[a][0] + P[b][0] === 820 && a !== b && a !== 'slm' && b !== 'slm') { const u0 = .13 + .62 * t, u = a === 'you' ? u0 : .88 - u0 + 0, v = 1 - u; return [v * v * v * 80 + 3 * v * v * u * 260 + 3 * v * u * u * 560 + u * u * u * 740, v * v * v * 150 - 60 * v * v * u - 60 * v * u * u + u * u * u * 150]; } const E = { you: [118, 118], slm: [308, 392], llm: [640, 640] }, r = P[b][0] > P[a][0], p = E[a][r ? 1 : 0] + (r ? 18 : -18), q = E[b][r ? 0 : 1] + (r ? -18 : 18); return [p + (q - p) * t, 150]; };
    function tick(now) {
      raf = 0; if (!t0) t0 = now; const el2 = (now - t0) % (T * cur.s.length), i = Math.floor(el2 / T), t = (el2 % T) / T, s = cur.s[i];
      if (i !== last) { last = i; [...$('par-steps').children].forEach((l, j) => l.classList.toggle('now', j === i)); pk.querySelectorAll('rect').forEach(r => r.setAttribute('fill', { q: '#10204a', d: '#2448e0', c: '#f26b21' }[s[2]])); }
      if (s[0] === s[1]) { pk.setAttribute('opacity', 0); const b = s[0] === 'slm' ? [308, 78, 84, 144, 12] : [640, 50, 200, 200, 0]; ['x', 'y', 'width', 'height', 'rx'].forEach((k, j) => ring.setAttribute(k, b[j])); ring.setAttribute('opacity', Math.sin(Math.PI * t)); }
      else { ring.setAttribute('opacity', 0); const u = Math.min(1, t / .6), e = u < .5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u), q = pos(s[0], s[1], e); pk.setAttribute('transform', `translate(${q[0]} ${q[1]})`); pk.setAttribute('opacity', t < .08 ? t / .08 : t > .75 ? Math.max(0, 1 - (t - .75) / .1) : 1); }
      if (play && seen) raf = requestAnimationFrame(tick);
    }
    const run = () => { wrap.classList.toggle('playing', play); $('par-play').textContent = play ? 'Pause' : 'Play'; if (play && seen && !raf) raf = requestAnimationFrame(tick); };
    const pretty = t => { const f = document.createDocumentFragment(); if (!t.includes('$')) { f.append(t); return f; } t = t.replace(/[${}]/g, ''); t.split(/(T_[A-Z]|p|[+()−-])/).forEach(q => { if (/^T_/.test(q)) f.append(el('i', { text: 'T' }), el('sub', { text: q[2] })); else if (q === '+' || q === '-') f.append(q === '+' ? ' + ' : ' − '); else f.append(q); }); return f; };
    function show(v) {
      cur = K[v]; const r = D.paradigms[v]; $('par-steps').replaceChildren(...cur.s.map(s => el('li', { text: s[3] })));
      $('par-facts').replaceChildren(...[['They exchange', r.exchange], ['Expected time', null], ['Quality', r.quality], ['Main risk', r.risk]].map(f => { const d = el('dd'); d.append(f[1] === null ? pretty(r.latencyTex) : f[1]); return el('div', {}, el('dt', { text: f[0] }), d); }));
      t0 = 0; last = -1; run();
    }
    pick($('par-pick'), K.map((k, i) => [i, k.n]), 0, show); show(0);
    $('par-play').addEventListener('click', () => { play = !play; t0 = 0; run(); });
    whenSeen(svg, () => { seen = true; run(); }, () => { seen = false; });
  })();

  /* ---------- speculative decoding ---------- */
  (function () {
    const S = ['the', 'small', 'model', 'runs', 'on', 'a', 'phone', 'and', 'sends', 'its', 'guesses', 'up'], a = $('sp-a'), k = $('sp-k'), box = $('sp-tiles'); let busy = 0;
    const tile = (w, c, n) => { const t = el('div', { class: 'tile ' + c }); t.append(w); if (n) t.append(el('small', { text: n })); return t; };
    function idle() { clearTimeout(busy); $('sp-a-out').textContent = a.value + '%'; $('sp-k-out').textContent = k.value; box.replaceChildren(...S.slice(0, +k.value).map(w => tile(w, '', 'draft'))); $('sp-says').textContent = '';
      const e = M.tokensPerRound(a.value / 100, +k.value); $('sp-exp').textContent = `On average a round yields ${e.toFixed(2)} tokens for one pass of the large model.`; }
    [a, k].forEach(i => i.addEventListener('input', idle)); idle();
    $('sp-run').addEventListener('click', () => {
      idle(); const n = +k.value; let ok = 0; while (ok < n && Math.random() < a.value / 100) ok++;
      const steps = [...box.children]; let i = 0;
      const done = () => { box.append(tile(ok < n ? 'fix' : S[n], 'llm', 'from the cloud')); $('sp-says').textContent = ok === n ? `All ${n} accepted, plus one from the cloud. ${n + 1} tokens in one pass.` : `${ok} of ${n} accepted. The cloud replaces the first bad one, and the phone throws the rest away. ${ok + 1} ${ok ? 'tokens' : 'token'} in one pass.`; };
      const next = () => { if (i < n) { const good = i < ok; steps[i].className = 'tile ' + (good ? 'yes' : 'no'); steps[i].querySelector('small').textContent = good ? 'kept' : i === ok ? 'rejected' : 'dropped'; i++; if (still.matches) next(); else busy = setTimeout(next, 170); } else done(); };
      if (still.matches) next(); else busy = setTimeout(next, 250);
    });
  })();

  /* ---------- race ---------- */
  (function () {
    const end = () => Math.max(...res.map(r => r.T).filter(v => v < 25)) + .15;
    const L = [['On the phone', 'Small model alone', () => M.onDevice(), 1], ['In the cloud', 'Large model alone', (n, c) => M.cloudOnly(n, c), 0], ['Drafting, taking turns', 'Phone guesses, cloud checks', (n, c) => M.speculative(n, c, false), 2], ['Drafting ahead', 'Phone keeps guessing while it waits', (n, c) => M.speculative(n, c, true), 2], ['Split after layer one', 'First layer on the phone, the rest in the cloud', (n, c) => M.split(n, c), 2]];
    let net = '4G', cl = 'fast', t0 = 0, raf = 0, res = [], ended = false; const lanes = $('lanes');
    const ui = L.map(l => { const c = el('canvas', { 'aria-hidden': 'true' }), t = el('div', { class: 'time' }), r = el('div', { class: 'lane' }, el('div', {}, el('b', { text: l[0] }), el('span', { text: l[1] })), c, t); lanes.append(r); return { c, t }; });
    const clock = s => s < 90 ? s.toFixed(1) + ' s' : Math.round(s / 60) + ' min', data = b => b < 1 ? 'nothing sent' : b < 1e6 ? (b / 1e3).toFixed(1) + ' kB sent' : Math.round(b / 1e6) + ' MB sent';
    function paint(el2) {
      res.forEach((r, i) => { const { c, t } = ui[i], w = c.clientWidth, h = c.clientHeight, dpr = Math.min(2, devicePixelRatio || 1); if (c.width !== Math.round(w * dpr)) { c.width = w * dpr; c.height = h * dpr; } const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
        let n = el2 >= r.T ? 129 : el2 < r.first ? 0 : 1 + (el2 - r.first) / (r.T - r.first) * 128; if (r.rounds && n > 1 && n < 129) { const per = 128 / r.rounds; n = 1 + Math.floor((n - 1) / per) * per; } n = Math.floor(n);
        const q = w / 129; for (let k = 0; k < 129; k++) { g.fillStyle = k < n ? L[i][3] === 1 ? '#2448e0' : L[i][3] === 0 ? '#10204a' : '#fff' : '#d95a14'; g.fillRect(k * q, 0, Math.max(1, q - (q > 4 ? 1.5 : .7)), h); }
        t.replaceChildren(el2 >= r.T ? clock(r.T) : el2 ? el2.toFixed(1) + ' s' : '', ...(el2 >= r.T ? [el('small', { text: `phone uses ${sig(r.E)} J` }), el('small', { text: data(r.up) })] : ended ? [el('small', { text: `needs ${clock(r.T)}` })] : [])); });
    }
    function setup() { cancelAnimationFrame(raf); raf = 0; t0 = 0; ended = false; const n = M.NETS.find(q => q.id === net); res = L.map(l => l[2](n, M.CLOUDS[cl])); paint(0); $('race-go').textContent = 'Start the race'; $('race-says').textContent = 'Who finishes first? Place your bet, then start.'; }
    function finish() { const order = res.map((r, i) => [r.T, i]).sort((a, b) => a[0] - b[0]), c = res[1].T, s = res[2].T;
      $('race-says').textContent = `${L[order[0][1]][0]} finishes first on ${net === 'Unstable' ? 'an unstable link' : net}. ` + (s > c ? `Drafting with the cloud takes ${(s / c).toFixed(1)} times as long as using the cloud alone, because it waits for about 49 round trips.` : 'Drafting beats the cloud alone here.') + (res[4].T > 25 ? ` The split model uploads 19 MB and would need ${clock(res[4].T)}, so we stopped waiting.` : ''); $('race-go').textContent = 'Race again'; }
    function tick(now) { if (!t0) t0 = now; const e = (now - t0) / 1000, cap = end(); if (e >= cap) { ended = true; paint(cap); raf = 0; finish(); return; } paint(e); raf = requestAnimationFrame(tick); }
    const go = () => { setup(); if (still.matches) { ended = true; paint(end()); finish(); } else { $('race-go').textContent = 'Restart'; $('race-says').textContent = 'Running.'; raf = requestAnimationFrame(tick); } };
    pick($('race-net'), M.NETS.map(n => [n.id, n.id]), net, v => { net = v; go(); }); pick($('race-cloud'), [['fast', '28 ms per token'], ['slow', '94 ms per token']], cl, v => { cl = v; go(); });
    $('race-go').addEventListener('click', go); setup(); addEventListener('resize', () => { if (!raf) ended ? paint(end()) : paint(0); });
  })();

  /* ---------- languages ---------- */
  (function () {
    const box = $('langs'), rows = D.langs.map(l => { const i = el('i'), n = el('span'); box.append(el('div', { class: 'lang' }, el('span', { text: l.name.replace(' (Simplified)', '') }), el('div', {}, i), n)); return [i, n]; });
    let cur = 1; const max = Math.max(...D.langs.flatMap(l => l.t));
    function show() { const w = rows[0][0].parentElement.clientWidth, dp = devicePixelRatio || 1, fine = Math.floor(w / max * dp) / dp, tick = fine >= 2 ? fine : w / max; box.classList.toggle('ticks', fine >= 2); box.style.setProperty('--tick', tick + 'px'); D.langs.forEach((l, j) => { rows[j][0].style.width = l.t[cur] * tick + 'px'; rows[j][1].textContent = Math.round(l.t[cur]); });
      const en = D.langs.find(l => l.name === 'English').t[cur], top = D.langs.reduce((a, b) => b.t[cur] > a.t[cur] ? b : a), z = D.tokenizers[cur];
      $('lang-says').textContent = `With ${z.name}, whose vocabulary holds ${z.vocab.toLocaleString('en-US')} pieces, ${top.name} takes ${(top.t[cur] / en).toFixed(1)} times as many tokens as English. At 20 tokens per second that is ${Math.round(top.t[cur] / 20)} seconds for a sentence that takes ${(en / 20).toFixed(1)} in English.`; }
    pick($('lang-pick'), D.tokenizers.map((t, i) => [i, t.name]), cur, v => { cur = +v; show(); }); show(); addEventListener('resize', show);
  })();

  /* ---------- trust ---------- */
  (function () {
    const f = $('forget'); const order = Array.from({ length: 100 }, (_, i) => i).sort((a, b) => (a * 37 % 101) - (b * 37 % 101)); const c = order.map(() => f.appendChild(el('b')));
    const show = v => { order.forEach((o, r) => c[o].classList.toggle('on', r < v)); $('forget-says').textContent = +v === 21 ? 'They still held 21% of what they were told to forget.' : 'They held 83% of it. Nobody retrained them. Rounding undid the edit.'; };
    pick($('forget-pick'), null, 21, show); show(21); for (let i = 0; i < 59; i++) $('jail').append(el('b', i < 36 ? { class: 'on' } : {}));
  })();

  /* ---------- energy ---------- */
  (function () {
    const Q = [
      { q: 'You answer 2,400 prompts on one H100. Which uses less electricity?', o: ['A 1B model on a nearly idle server', 'A 13B model on a full one'], r: 1, b: [['1B, nearly idle', .160, '0.160 kWh'], ['13B, full', .034, '0.034 kWh', 1]], a: 'The bigger one, by almost five times. How busy the server is can matter more than how large the model is.' },
      { q: 'You tune a 14B model instead of a 0.5B one to summarize dialogue. What happens to CO₂?', o: ['About twice as much', 'About six times as much', 'About twenty times as much'], r: 1, b: [['0.5B', 25.3, '25.3 g'], ['14B', 153.7, '153.7 g', 1]], a: 'Six times. It also bought something, since the ROUGE-1 score rose from 0.42 to about 0.51. Whether that is worth it depends on the job.' },
      { q: 'An iPhone 15 Pro runs a model locally. Where do most of the phone\'s lifetime emissions come from?', o: ['Charging it', 'Making it'], r: 1, b: [['Making it', 83, '83%'], ['Everything else', 17, '17%', 1]], a: 'Manufacture is 83% of the total. Running a model on a phone people already own is a different case from buying one for it.' }
    ];
    Q.forEach(q => { const ans = el('div', { class: 'ans', 'aria-live': 'polite' }), opts = el('div', { class: 'opts' }), max = Math.max(...q.b.map(b => b[1]));
      q.o.forEach((t, i) => { const b = el('button', { type: 'button', text: t }); b.addEventListener('click', () => { [...opts.children].forEach((o, j) => { o.disabled = true; if (j === q.r) o.classList.add('right'); }); if (i !== q.r) b.classList.add('wrong');
        const bars = el('div', { class: 'qbar' }); q.b.forEach(v => { const bar = el('i', v[3] ? { class: 'c' } : {}); bar.style.width = v[1] / max * 68 + '%'; const line = el('div', { style: 'display:flex;gap:.7rem;align-items:center' }, bar, el('span', { text: v[2] })); bars.append(el('span', { text: v[0] }), line); });
        ans.append(bars, el('p', { text: (i === q.r ? 'Right. ' : 'No. ') + q.a })); }); opts.append(b); });
      $('quiz').append(el('div', { class: 'q' }, el('h3', { text: q.q }), opts, ans)); });
  })();

  /* ---------- catalog ---------- */
  (function () {
    const svg = $('cat-svg'), W = 1000, H = 560, L = 58, R = 20, T = 26, B = 44; svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const mo = d => { const [y, m] = d.split('-').map(Number); return y + (m - 1) / 12; }, X = d => { const t = mo(d); return t < 2023 ? L + (t - 2019.5) / 3.5 * 170 : L + 170 + (t - 2023) / 4 * (W - L - R - 170); };
    const Y = v => T + (Math.log10(20) - Math.log10(v)) / (Math.log10(20) - Math.log10(.01)) * (H - T - B);
    [[.01, '10M'], [.1, '100M'], [1, '1B'], [10, '10B']].forEach(t => { svg.append(sv('line', { x1: L, x2: W - R, y1: Y(t[0]), y2: Y(t[0]), stroke: '#c5cfe2', 'stroke-width': 1.5 }), sv('text', { x: L - 10, y: Y(t[0]) + 5, 'text-anchor': 'end' }, t[1])); });
    [2020, 2023, 2024, 2025, 2026].forEach(y => { const x = X(y + '-01'); svg.append(sv('line', { x1: x, x2: x, y1: H - B, y2: H - B + 8, stroke: '#52608a' }), sv('text', { x, y: H - 14, 'text-anchor': 'middle' }, y)); });
    // models of similar size in the same month sit side by side
    const nudge = []; D.catalog.forEach((m, i) => { let k = 0; const near = o => D.catalog.some((q, j) => j < i && q.date === m.date && Math.abs(Y(q.active) - Y(m.active)) < 15 && nudge[j] === o); while (near([0, 15, -15, 30, -30][k])) k++; nudge.push([0, 15, -15, 30, -30][k]); });
    const name = sv('text', { class: 'name' }), marks = D.catalog.map((m, i) => {
      const x = X(m.date) + nudge[i], g = sv('g', { class: 'm', tabindex: -1, role: 'button', 'aria-label': `${m.name}, ${m.date}` }), y = Y(m.active), ys = Y(m.stored), two = m.stored / m.active > 1.05;
      if (two) g.append(sv('line', { x1: x, x2: x, y1: y, y2: ys + 7 }), sv('rect', { class: 's', x: x - 6, y: ys - 6, width: 12, height: 12 }));
      g.append(sv('rect', { class: 'a', x: x - 6.5, y: y - 6.5, width: 13, height: 13 }), sv('rect', { class: 'hitbox', x: x - 12, y: Math.min(y, ys) - 12, width: 24, height: Math.abs(y - ys) + 24 }));
      const choose = () => sel(i); g.addEventListener('mouseenter', choose); g.addEventListener('click', choose); g.addEventListener('focus', choose);
      g.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); let j = i; do j = (j + d + marks.length) % marks.length; while (marks[j].classList.contains('dim')); marks[j].focus(); } }); svg.append(g); return g; });
    svg.append(name); let cur = -1;
    const fmt = v => v < 1 ? +(v * 1000).toFixed(1) + 'M' : +v.toFixed(2) + 'B', MON = 'January February March April May June July August September October November December'.split(' ');
    function sel(i) { if (i === cur) return; cur = i; const m = D.catalog[i]; marks.forEach((g, j) => { g.classList.toggle('sel', j === i); g.setAttribute('tabindex', j === i ? 0 : -1); });
      const x = X(m.date) + nudge[i], right = x > W - 220; name.textContent = m.name; name.setAttribute('x', right ? x - 14 : x + 14); name.setAttribute('text-anchor', right ? 'end' : 'start'); name.setAttribute('y', Y(m.stored) - 11);
      const [yy, mm] = m.date.split('-'), rows = [['Parameters', m.stored / m.active > 1.05 ? `${fmt(m.stored)} stored, ${fmt(m.active)} active` : fmt(m.stored)], ['Architecture', m.arch], ['Context', m.ctx + ' tokens'], ['Languages', m.lang], ['Trained on', m.tokens === 'not reported' ? m.tokens : m.tokens.replace(/T/, ' trillion tokens')], ['License', m.license]];
      const dl = el('dl'); rows.forEach(r => dl.append(el('dt', { text: r[0] }), el('dd', { text: r[1] }))); $('cat-card').replaceChildren(el('h3', { text: m.name }), el('div', { text: `${m.dev}, ${MON[mm - 1]} ${yy}` }), dl); }
    const F = { all: () => true, moe: m => /MoE/.test(m.arch), hyb: m => /Mamba|convolution|recurrence|DeltaNet/.test(m.arch), sub: m => m.active < 1, long: m => /(128|256|512)K/.test(m.ctx), nr: m => m.tokens === 'not reported' };
    const cnt = k => D.catalog.filter(F[k]).length;
    pick($('cat-pick'), [['all', 'All 48'], ['moe', `Mixture of experts (${cnt('moe')})`], ['hyb', `Hybrids (${cnt('hyb')})`], ['sub', `Under 1B active (${cnt('sub')})`], ['long', `128K context or more (${cnt('long')})`], ['nr', `Training tokens not reported (${cnt('nr')})`]], 'all', v => { marks.forEach((g, i) => g.classList.toggle('dim', !F[v](D.catalog[i]))); const j = D.catalog.findLastIndex(F[v]); sel(j); });
    sel(47); const sc = document.querySelector('.cat-scroll'); sc.scrollLeft = sc.scrollWidth;
  })();

  /* ---------- open problems, paper ---------- */
  [['First, agree on how to measure', 0, 4], ['Then, make methods work at small scale', 4, 8], ['Last, give assurance', 8, 12]].forEach(t => { const d = el('div', { class: 'tier' }, el('h3', { text: t[0] })); D.problems.slice(t[1], t[2]).forEach(p => d.append(el('details', {}, el('summary', {}, el('b', { text: p.n }), el('span', { text: units(p.q) })), el('p', { text: units(p.why) + '.' })))); $('problems').append(d); });
  $('works').textContent = D.works; $('bib').textContent = window.SITE.bibtex;
  const links = window.SITE.links.filter(l => l.url); if (links.length) { $('paper-links').hidden = false; links.forEach(l => $('paper-links').append(el('a', { href: l.url, text: l.label }), ' ')); }
  $('copy').addEventListener('click', async e => { try { await navigator.clipboard.writeText(window.SITE.bibtex); e.target.textContent = 'Copied'; } catch (x) { getSelection().selectAllChildren($('bib')); e.target.textContent = 'Selected. Press Ctrl or Command and C'; } setTimeout(() => e.target.textContent = 'Copy citation', 2500); });
})();
