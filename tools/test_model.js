/* node tools/test_model.js : the site's calculations against the paper's Tables 4 and 10. */
const fs = require('fs'), path = require('path'), M = require('../js/model.js');
const w = {}; new Function('window', fs.readFileSync(path.join(__dirname, '../js/data.js'), 'utf8'))(w); const D = w.SLM;
let n = 0, bad = 0; const eq = (l, a, b, tol) => { n++; if (Math.abs(a - b) > tol) { bad++; console.log('MISMATCH', l, a, b); } };
D.fitTable.forEach(r => { const m = D.fit.find(x => x.name === r.name);
  M.DEVICES.forEach((d, i) => { const e = M.envelope(m, d, 4.5, 4096), p = r.bounds[i];
    if (p === null) { n++; if (e.fits) { bad++; console.log('should not fit', r.name, d.name); } } else { if (!e.fits) { bad++; console.log('should fit', r.name, d.name); } eq(r.name + ' ' + d.name, e.bound, p, Math.max(.051, p * 6e-4)); } });
  const e = M.envelope(m, M.DEVICES[3], 4.5, 4096); eq(r.name + ' F', e.F, m.F, .0101); eq(r.name + ' K', e.K, m.K, .0051); });
const f = { 'On-device only': () => M.onDevice(), 'Cloud only': M.cloudOnly, 'Split, hidden states': M.split, synchronous: (a, b) => M.speculative(a, b, false), asynchronous: (a, b) => M.speculative(a, b, true) };
D.netTable.forEach(r => { if (!f[r.name]) return; M.NETS.forEach((net, i) => { const o = f[r.name](net, M.CLOUDS.fast);
  eq(r.name + ' T ' + net.id, o.T, r.v[3 + i], Math.max(.051, r.v[3 + i] * .002)); eq(r.name + ' E ' + net.id, o.E, r.v[8 + i], Math.max(.051, r.v[8 + i] * .002));
  if (i === 1) { eq(r.name + ' up', o.up / 1e3, r.v[0], Math.max(.051, r.v[0] * 1e-3)); eq(r.name + ' down', o.down / 1e3, r.v[1], .051); eq(r.name + ' trips', o.trips, r.v[2], .5); } }); });
console.log(n - bad + ' of ' + n + ' values match the paper'); process.exit(bad ? 1 : 0);
