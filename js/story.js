/* The opening story: 17,500 squares on one canvas, one square per ten million parameters. */
(function () {
  'use strict';
  const cv = document.getElementById('cells'), g = cv.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const N = 17500, COL = ['#f26b21', '#2448e0', '#ffc21a', '#9fb0d8'], INK = '#10204a';
  const F = () => new Float32Array(N);
  const x = F(), y = F(), s = F(), x0 = F(), y0 = F(), s0 = F(), x1 = F(), y1 = F(), s1 = F(), late = F();
  const c = new Uint8Array(N), c1 = new Uint8Array(N), lit = new Uint8Array(N);
  let W = 0, Hh = 0, dpr = 1, scene = '', t0 = 0, raf = 0, cutoff = 10, labels = [], phone = null, lastTok = -1, said = 0, visible = true;
  const DUR = 1500;
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < N; i++) late[i] = rnd();

  const four = [['Llama 3.2 1B', 1.24, 124], ['Llama 3.2 3B', 3.21, 321], ['Qwen2.5-7B', 7.62, 762], ['Phi-4', 14.66, 1466]];
  const mobile = () => W <= 860;
  function box() { // the part of the screen the text leaves free
    if (!mobile()) { const m = parseFloat(getComputedStyle(document.querySelector('.step')).paddingLeft); return { l: m + (W - 2 * m) * .46, t: 80, r: W - m, b: Hh - 60 }; }
    const card = document.querySelector('.step[data-scene="' + scene + '"] .copy');
    return { l: 20, t: 66, r: W - 20, b: Math.max(Hh * .36, Hh - (card ? card.offsetHeight : Hh * .5) - 18) };
  }
  function grid(i0, n, cols, l, b, size, gap, col) { // fill from the bottom, row by row
    for (let k = 0; k < n; k++) { const i = i0 + k; x1[i] = l + (k % cols) * size; y1[i] = b - (Math.floor(k / cols) + 1) * size; s1[i] = size - gap; c1[i] = col; }
  }
  function away(i0) { for (let i = i0; i < N; i++) { x1[i] = x[i] + (late[i] - .5) * 60; y1[i] = -40 - late[i] * Hh * .5; s1[i] = 0; c1[i] = 0; } }

  function layout() {
    labels = []; phone = null;
    if (scene === 'field') {
      // the squares keep clear of each line of the title and of the paragraphs
      const off = scrollY - document.getElementById('story').offsetTop, pad = mobile() ? 12 : 24, R = [];
      if (mobile()) R.push(document.querySelector('.hero .copy').getBoundingClientRect());
      else { document.querySelectorAll('#title .w').forEach(e => R.push(e.getBoundingClientRect())); document.querySelectorAll('.hero p').forEach(e => R.push(e.getBoundingClientRect())); }
      const Z = R.map(r => [r.left - pad, r.right + pad, r.top + off - pad, r.bottom + off + pad]);
      const free = (px, py, q) => !Z.some(z => px + q > z[0] && px < z[1] && py + q > z[2] && py < z[3]);
      let q = Math.sqrt(W * Hh / N), pts;
      for (;;) { pts = []; for (let py = 0; py < Hh; py += q) for (let px = 0; px < W; px += q) if (free(px, py, q)) pts.push(px, py); if (pts.length / 2 >= N) break; q *= .992; }
      const spare = pts.length / 2 - N; // drop the surplus from the last rows
      for (let i = 0; i < N; i++) { x1[i] = pts[2 * i]; y1[i] = pts[2 * i + 1]; s1[i] = q * .72; c1[i] = 0; }
      return spare;
    }
    const b = box(), w = b.r - b.l, h = b.b - b.t;
    if (scene === 'cutoffs') {
      const cols = four.map(m => Math.ceil(Math.sqrt(m[2]))), sum = cols.reduce((p, q) => p + q, 0);
      const lab = mobile() ? 34 : 54, gapX = mobile() ? 14 : 34;
      const q = Math.min((w - 3 * gapX) / sum, (h - lab) / 39); let l = b.l + (w - q * sum - 3 * gapX) / 2, i0 = 0;
      const base = b.b - lab - Math.max(0, (h - lab - 39 * q) / 2);
      four.forEach((m, j) => { const small = m[1] <= cutoff; grid(i0, m[2], cols[j], l, base, q, q > 5 ? 1.6 : 1, small ? 1 : 0);
        labels.push({ t: W < 1250 ? m[0].replace('Llama 3.2 ', 'Llama ').replace('Qwen2.5-7B', 'Qwen 7B') : m[0], u: m[1] + 'B', x: l + cols[j] * q / 2, y: base + (mobile() ? 16 : 24) }); l += cols[j] * q + gapX; i0 += m[2]; });
      away(i0); return;
    }
    // the phone: its inside area stands for 8.5 GB, and squares are drawn to the same scale
    const over = scene === 'overflow', bits = over ? 16 : 4.5, n = scene === 'sparse' ? 834 : 762, GB = .01 * bits / 8;
    const near = scene === 'read' || scene === 'sparse', ph = Math.min(h * (near ? .84 : .52), w * (mobile() ? 1.04 : .8)), pw = ph * .5, A = pw * ph;
    const cx = b.l + w * (mobile() ? .36 : .4), bot = near ? b.b - (h - ph) / 2 : b.b - 6, left = cx - pw / 2;
    const want = Math.sqrt(A * GB / 8.5), cols = Math.round(pw / want), size = pw / cols;
    phone = { l: left, t: bot - ph, w: pw, h: ph };
    grid(0, n, cols, left, bot, size, size > 9 ? 2 : 1.2, 1);
    if (over) for (let i = 0; i < n; i++) if (y1[i] < bot - ph - 1) c1[i] = 0;
    away(n);
  }

  function go(name) {
    if (name === scene) return; scene = name; begin();
  }
  function begin(now) {
    x0.set(x); y0.set(y); s0.set(s); layout(); lastTok = -1; said = 0; lit.fill(0);
    t0 = performance.now(); if (still.matches || now) t0 -= 1e5;
    kick();
  }
  const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.pow(1 - t, 3);
  const WORDS = 'Your train leaves at nine from platform four and it is running on time today'.split(' ');

  function frame(now) {
    raf = 0; const el = now - t0; let moving = el < DUR;
    for (let i = 0; i < N; i++) {
      const p = ease((el - late[i] * 500) / (DUR - 500));
      x[i] = x0[i] + (x1[i] - x0[i]) * p; y[i] = y0[i] + (y1[i] - y0[i]) * p; s[i] = s0[i] + (s1[i] - s0[i]) * p; if (p > .35) c[i] = c1[i];
    }
    // reading memory, slowed 40 times
    let sweep = -1;
    if ((scene === 'read' || scene === 'sparse') && el > DUR) {
      const dense = scene === 'read', per = 1000 * 40 / (dense ? 20.1 : 91.5), k = Math.floor((el - DUR) / per), n = dense ? 762 : 834;
      if (still.matches) { if (lastTok < 0) { lastTok = 0; for (let i = 0; i < n; i++) lit[i] = dense || i % 834 * 156 % 834 < 156 ? 1 : 0; said = 6; } }
      else {
        moving = true; said = k;
        if (dense) sweep = ((el - DUR) % per) / per * n;
        else if (k !== lastTok) { lastTok = k; lit.fill(0); const id = Array.from({ length: n }, (_, i) => i); for (let i = 0; i < 156; i++) { const j = i + Math.floor(rnd() * (n - i)); [id[i], id[j]] = [id[j], id[i]]; lit[id[i]] = 1; } }
      }
    }
    draw(sweep); if (moving && visible) kick();
  }
  function draw(sweep) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, Hh);
    if (phone) { const p = phone, m = 9; g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.roundRect(p.l - m, p.t - m, p.w + 2 * m, p.h + 2 * m, 18); g.fill(); g.stroke(); }
    const pale = scene === 'sparse';
    for (let k = 0; k < 4; k++) {
      g.fillStyle = COL[k]; 
      for (let i = 0; i < N; i++) {
        if (s[i] < .15) continue;
        let q = c[i]; if (lit[i] || (sweep >= 0 && i < sweep && i > sweep - 190)) q = 2; else if (pale && q === 1 && i < 834 && said >= 0 && performance.now() - t0 > DUR) q = 3;
        if (q === k) g.fillRect(x[i], y[i], s[i], s[i]);
      }
    }
    g.fillStyle = INK; g.textAlign = 'center'; const small = mobile();
    const shown = Math.min(1, Math.max(0, (performance.now() - t0 - 600) / 400)); g.globalAlpha = still.matches ? 1 : shown;
    labels.forEach(l => { g.font = '700 ' + (small ? 13 : W < 1250 ? 15 : 18) + 'px Hanken'; g.fillText(l.t, l.x, l.y); g.font = '500 ' + (small ? 13 : 17) + 'px Hanken'; g.fillText(l.u, l.x, l.y + (small ? 15 : 23)); });
    if (phone) {
      const p = phone, tx = p.l + p.w + 34; g.textAlign = 'left'; const f = small ? 14 : 19;
      const note = (t, yy, w) => { g.font = (w || 500) + ' ' + f + 'px Hanken'; g.fillText(t, tx, yy); };
      if (scene === 'overflow') { note('15.2 GB', Math.max(p.t - p.h * .55, 90), 700); note('of weights', Math.max(p.t - p.h * .55, 90) + f * 1.25); note('8.5 GB', p.t + p.h * .5, 700); note('to spare', p.t + p.h * .5 + f * 1.25); }
      if (scene === 'packed') { note('4.0 GB', p.t + p.h * .25, 700); note('left over', p.t + p.h * .25 + f * 1.25); note('4.3 GB', p.t + p.h * .72, 700); note('of weights', p.t + p.h * .72 + f * 1.25); }
      if (scene === 'read' || scene === 'sparse') {
        const wd = said ? WORDS.slice(0, (said - 1) % WORDS.length + 1) : [], room = Math.min(W - tx - 14, 300); let ln = '', yy = p.t + f;
        g.font = '650 ' + (small ? 16 : 25) + 'px Hanken'; const lh = small ? 21 : 33;
        wd.forEach(v => { const t = ln ? ln + ' ' + v : v; if (g.measureText(t).width > room && ln) { g.fillText(ln, tx, yy); yy += lh; ln = v; } else ln = t; }); g.fillText(ln, tx, yy);
        note(scene === 'read' ? 'up to 20 tokens' : 'up to 91 tokens', p.t + p.h - f * 1.4, 700); note('per second', p.t + p.h - f * .15);
      }
    }
    g.globalAlpha = 1;
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  function size() {
    const r = cv.parentElement.getBoundingClientRect(), nw = Math.round(r.width), nh = Math.round(r.height);
    if (nw === W && nh === Hh) return; W = nw; Hh = nh; dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = Hh * dpr; begin(true);
  }

  // title: each letter is a little narrower than the last
  const h1 = document.getElementById('title'), words = ['How small', 'is small?'], total = 16; let k = 0;
  h1.textContent = ''; words.forEach(line => { const w = document.createElement('span'); w.className = 'w'; w.setAttribute('aria-hidden', 'true');
    [...line].forEach(ch => { const e = document.createElement('span'); e.textContent = ch; if (ch !== ' ') { e.style.fontStretch = Math.round(138 - 88 * k / total) + '%'; k++; } w.append(e); }); h1.append(w); });

  const steps = [...document.querySelectorAll('.step')];
  function pick() {
    const mid = innerHeight * (mobile() ? .8 : .62); let cur = steps[0];
    for (const st of steps) { const r = st.querySelector('.copy').getBoundingClientRect(); if (r.top < mid) cur = st; }
    const end = document.getElementById('story').getBoundingClientRect().bottom; visible = end > 0;
    go(cur.dataset.scene); if (visible) kick();
  }
  addEventListener('scroll', pick, { passive: true });
  addEventListener('resize', () => { size(); pick(); });

  const says = document.getElementById('cutoff-says');
  const who = { 1: 'At 1B, none of them. The smallest misses by a quarter of a billion.', 5: 'At 5B, two of the four.', 8: 'At 8B, three of the four.', 10: 'At 10B, three of the four. Yet Phi-4, the one left out, fits on a 16 GB laptop once its weights are rounded to about 4.5 bits.' };
  window.Story = { cutoff(v) { cutoff = +v; says.textContent = who[v]; if (scene === 'cutoffs') begin(); } };
  says.textContent = who[10];

  scene = 'field'; size();
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { W = 0; size(); pick(); });
})();
