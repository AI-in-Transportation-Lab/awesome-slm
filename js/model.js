/* The paper's two calculations, in plain functions.
   1. Envelope tests, Equation 3: does a model fit a device, and how fast can it decode at most?
   2. Edge-cloud communication, Supplementary Section S4: a port of supplement/commmodel.py.
   tools/test_model.js checks both against the published tables. */
(function (root) {
  'use strict';

  /* ---------- 1. envelope ---------- */
  const DEVICES = [
    { id: 'phone', name: 'Phone', chip: 'Snapdragon 8 Elite', M: 8.5, B: 84.8 },
    { id: 'pi', name: 'Raspberry Pi 5', chip: '8 GB board', M: 6, B: 17 },
    { id: 'm4', name: 'Laptop', chip: 'MacBook Pro M4, 16 GB', M: 12, B: 120 },
    { id: 'agx', name: 'Embedded module', chip: 'Jetson AGX Orin', M: 48, B: 204.8 },
    { id: '4090', name: 'Workstation', chip: 'RTX 4090', M: 21.6, B: 1008 }
  ];
  const cacheGB = (m, n) => 2 * m.L * m.nkv * m.dh * n * 2 / 1e9 + m.state;
  function envelope(m, d, bits, n) {
    const F = m.stored * bits / 8, K = cacheGB(m, n);
    const read = (m.T - cacheGB(m, 4096)) * bits / 4.5; // activated weights read per token
    const T = read + K;
    return { F, K, T, need: F + K, fits: F + K <= d.M, bound: d.B / T };
  }

  /* ---------- 2. communication ---------- */
  const L_P = 1020, N = 129, B_ID = 4, H = 62, D_H = 8192;
  const DEV = { r_pre: 986.8, r_dec: 64.4, e_pre: 5.4e-3, e_dec: 0.11 };
  const CLOUDS = {
    fast: { t_pre: .084, t_tok: .028, t_ver: .028, rho: .5 },
    slow: { t_pre: .155, t_tok: .0942, t_ver: .0942, rho: .5 }
  };
  const NETS = [
    { id: '2G', ul: 55e3, dl: 110e3, rtt: .260, au: 4.5e-6, ad: 4.5e-6, p: .25, loss: 0, rto: 1 },
    { id: '4G', ul: 50e6, dl: 130e6, rtt: .0659, au: 79.5e-9, ad: 15.0e-9, p: .575, loss: 0, rto: 1 },
    { id: '5G', ul: 130e6, dl: 880e6, rtt: .0436, au: 32.2e-9, ad: 15.4e-9, p: .81, loss: 0, rto: 1 },
    { id: 'Wi-Fi', ul: 248e6, dl: 258e6, rtt: .050, au: 283.2e-9, ad: 137.0e-9, p: .133, loss: 0, rto: 1 },
    { id: 'Unstable', ul: 7.5e6, dl: 20e6, rtt: .068, au: 79.5e-9, ad: 15.0e-9, p: .575, loss: .05, rto: 1 }
  ];
  const tokensPerRound = (a, k) => a >= 1 ? k + 1 : (1 - Math.pow(a, k + 1)) / (1 - a);
  const wait = (c, s) => c.rho * s / (2 * (1 - c.rho));
  const stall = n => n.rto * n.loss / (1 - 2 * n.loss);
  const tx = (b, r) => 8 * b / r;
  const radio = (n, up, down, T) => 8 * (n.au * up + n.ad * down) + n.p * T;
  const out = (up, down, trips, T, E, first) => ({ up, down, trips, T, E, first });

  function onDevice() {
    const t1 = L_P / DEV.r_pre;
    return out(0, 0, 0, t1 + N / DEV.r_dec, L_P * DEV.e_pre + N * DEV.e_dec, t1 + 1 / DEV.r_dec);
  }
  function cloudOnly(n, c) {
    const up = L_P * B_ID + H, m = B_ID + H;
    const t1 = tx(up, n.ul) + n.rtt + stall(n) + wait(c, c.t_pre) + c.t_pre + tx(m, n.dl);
    const T = t1 + (N - 1) * Math.max(c.t_tok, tx(m, n.dl)), down = N * m;
    return out(up, down, 1, T, radio(n, up, down, T), t1);
  }
  function split(n, c) {
    const h = 2 * D_H, m = B_ID + H, tp = L_P / DEV.r_pre;
    const t1 = tp + tx(L_P * h + H, n.ul) + n.rtt + stall(n) + wait(c, c.t_pre) + c.t_pre + tx(m, n.dl);
    const step = 1 / DEV.r_dec + tx(h + H, n.ul) + n.rtt + stall(n) + wait(c, c.t_tok) + c.t_tok + tx(m, n.dl);
    const T = t1 + (N - 1) * step, up = L_P * h + H + (N - 1) * (h + H), down = N * m;
    return out(up, down, N, T, radio(n, up, down, T - tp) + L_P * DEV.e_pre + (N - 1) * DEV.e_dec, t1);
  }
  function speculative(n, c, async, a = .675, k = 4) {
    const R = (N - 1) / tokensPerRound(a, k), td = 1 / DEV.r_dec;
    const mu = H + k * B_ID, md = H + 2 * B_ID, up0 = L_P * B_ID + H, m0 = B_ID + H;
    const t1 = Math.max(tx(up0, n.ul) + n.rtt + stall(n) + wait(c, c.t_pre) + c.t_pre + tx(m0, n.dl), L_P / DEV.r_pre);
    const remote = tx(mu, n.ul) + n.rtt + stall(n) + wait(c, c.t_ver) + c.t_ver + tx(md, n.dl);
    let round = k * td + remote, made = k;
    if (async) {
      const ahead = Math.min(k, Math.max(0, remote / td - 1)), hit = Math.pow(a, k + 1);
      round -= hit * ahead * td; made = k - hit * ahead + Math.min(k + 1, remote / td);
    }
    const T = t1 + R * round, up = up0 + R * mu, down = m0 + R * md;
    return Object.assign(out(up, down, 1 + R, T, radio(n, up, down, T) + L_P * DEV.e_pre + R * made * DEV.e_dec, t1), { rounds: R });
  }
  const api = { DEVICES, envelope, cacheGB, NETS, CLOUDS, N, onDevice, cloudOnly, split, speculative, tokensPerRound };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Model = api;
})(this);
