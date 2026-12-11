/* Lab bench: page code. All maths lives in calc.js (LabCalc) and design.js (LabDesign). */
{
const L = window.LabCalc, D = window.LabDesign;
const F = L.fmt, FA = L.fmtAuto;
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const strip = (h) => String(h).replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const li = (a) => a.filter(Boolean).map((s) => '<li>' + s + '</li>').join('');
const vol = (v, k) => L.toBase(v[k], v[k + '_u']);
const pct = (x, s = 3) => F(x, s) + ' %';
const aPct = (n) => ([8, 11, 18].includes(n) || (n >= 80 && n < 90) ? 'an ' : 'a ') + n + ' %';

// ---------- Site owner (Impressum and privacy page) ----------
// With an empty name, the Impressum link and the hosting part of the privacy page are hidden.
const OWNER = {
  name: '',
  street: '',
  city: '',          // postcode and town
  country: 'Germany',
  email: '',
  host: '',          // hosting provider with address
};

// ---------- Storage ----------
const KEY = 'labbench.v2';
let store = { vals: {}, saved: [] };
try { store = Object.assign(store, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} };

function parseNum(s) {
  s = String(s ?? '').trim().replace(/\s/g, '').replace(',', '.').replace(/[x×*]10\^?/i, 'e');
  return s === '' ? NaN : Number(s);
}

const US = {
  molar: ['M', 'mM', 'µM', 'nM'],
  conc: ['M', 'mM', 'µM', 'nM', 'mg/mL', 'µg/mL', 'ng/µL', '% w/v', '×'],
  vol: ['L', 'mL', 'µL'],
  mass: ['g', 'mg', 'µg'],
  mix: ['M', 'mM', 'µM', 'mg/mL', 'µg/mL', '% w/v', '% v/v', '×'],
};

// ---------- Icons ----------
const IC = {
  home: 'M3 11l9-7 9 7M5 10v10h14V10',
  weigh: 'M12 4v16M6 20h12M4 7h16M7 7l-3 7a3 3 0 0 0 6 0zM17 7l-3 7a3 3 0 0 0 6 0z',
  dilute: 'M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z',
  serial: 'M4 4h16M6 4v12a2 2 0 0 0 4 0V4M14 4v12a2 2 0 0 0 4 0V4',
  buffer: 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M7.5 15h9',
  seed: 'M3 6h18v12H3zM7.5 10h.01M12 10h.01M16.5 10h.01M7.5 14h.01M12 14h.01M16.5 14h.01',
  growth: 'M3 20h18M4 18c7 0 8-12 16-13',
  absorb: 'M3 12c2-5 4-5 6 0s4 5 6 0 4-5 6 0',
  plate: 'M3 4h18v16H3zM3 9.3h18M3 14.6h18M9 4v16M15 4v16',
  dose: 'M3 21h18M3 17h4c4 0 6-11 10-11h4',
  doe: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  power: 'M4 20h16M7 16v-4M12 16V8M17 16V5',
  simulator: 'M7 4l12 8-12 8z',
};
const icon = (k, s = 20) => '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + IC[k] + '"/></svg>';

// ---------- Shared option lists ----------
const reagentOpts = [['', 'Other (type the MW)']].concat(L.REAGENTS.map(([n, mw]) => [String(mw) + '|' + n, n + '  ·  ' + mw]));
const vesselOpts = L.VESSELS.map((x) => [x.id, x.name]);
const ves = (id) => L.VESSELS.find((x) => x.id === id);
const recipe = (id) => L.RECIPES.find((r) => r.id === id) || L.RECIPES[0];
const buf = (id) => L.BUFFERS.find((b) => b.id === id) || L.BUFFERS[0];
const PALETTE = ['#1f63d6', '#00875a', '#e07b00', '#8e44ad', '#d43f5e', '#0a9a9a', '#6b8e23', '#b5651d', '#4b5bd6', '#c2185b', '#455a64', '#f2a33a'];

// ---------- Pictures ----------
function tubesSVG(c0, tubes, unit) {
  return { h: 190, draw(W, H) {
    const all = [{ conc: c0 }].concat(tubes), k = all.length, gap = W / k, tw = Math.min(30, gap * 0.5), th = H - 56;
    const lmax = Math.log10(c0), lmin = Math.log10(all[k - 1].conc), step = W < 480 && k > 6 ? 2 : 1;
    return all.map((t, i) => {
      const x = gap * i + gap / 2 - tw / 2, liq = th * 0.7;
      const op = 0.1 + 0.9 * (Math.log10(t.conc) - lmin) / ((lmax - lmin) || 1);
      const lab = i % step === 0 || i === k - 1 ? '<text x="' + (x + tw / 2) + '" y="' + (th + 22) + '" text-anchor="middle">' + (i ? 'Tube ' + i : 'Stock') + '</text><text x="' + (x + tw / 2) + '" y="' + (th + 40) + '" text-anchor="middle" style="fill:#10282f">' + esc(F(t.conc, 2)) + '</text>' : '';
      return '<path d="M' + x + ' 10 v' + (th - 10 - tw / 2) + ' a' + tw / 2 + ' ' + tw / 2 + ' 0 0 0 ' + tw + ' 0 v' + -(th - 10 - tw / 2) + '" fill="#fff" stroke="#10282f" stroke-width="2"/>' +
        '<path d="M' + (x + 2) + ' ' + (th - liq) + ' v' + (liq - tw / 2) + ' a' + (tw / 2 - 2) + ' ' + (tw / 2 - 2) + ' 0 0 0 ' + (tw - 4) + ' 0 v' + -(liq - tw / 2) + 'z" fill="#1f63d6" fill-opacity="' + op.toFixed(2) + '"/>' + lab;
    }).join('');
  } };
}
function curveSVG({ h = 230, xs, ys, xLabel, yMax, yLabelTop, mark, hline, band, xTicks, logX, vline }) {
  return { h, draw(W, H) {
    const m = { l: 52, r: 16, t: 18, b: 34 }, w = W - m.l - m.r, hh = H - m.t - m.b;
    const tx = (x) => logX ? Math.log10(x) : x;
    const x0 = tx(xs[0]), x1 = tx(xs[xs.length - 1]);
    const X = (x) => m.l + (tx(x) - x0) / ((x1 - x0) || 1) * w, Y = (y) => m.t + hh - Math.min(y, yMax) / yMax * hh;
    let out = '';
    if (band) out += '<rect x="' + X(band[0]) + '" y="' + m.t + '" width="' + Math.max(0, X(band[1]) - X(band[0])) + '" height="' + hh + '" fill="#eef8f4"/>' + (band[2] ? '<text x="' + (X(band[0]) + X(band[1])) / 2 + '" y="' + (band[3] === 'bottom' ? m.t + hh - 8 : m.t + 14) + '" text-anchor="middle">' + band[2] + '</text>' : '');
    if (hline) out += '<line x1="' + m.l + '" x2="' + (m.l + w) + '" y1="' + Y(hline[0]) + '" y2="' + Y(hline[0]) + '" stroke="#10282f" stroke-dasharray="4 4"/><text x="' + (m.l + 6) + '" y="' + (Y(hline[0]) - 7) + '">' + hline[1] + '</text>';
    out += '<line x1="' + m.l + '" x2="' + (m.l + w) + '" y1="' + (m.t + hh) + '" y2="' + (m.t + hh) + '" stroke="#10282f"/>';
    const ticks = xTicks(W);
    out += ticks.map(([x, t]) => '<line x1="' + X(x) + '" x2="' + X(x) + '" y1="' + (m.t + hh) + '" y2="' + (m.t + hh + 5) + '" stroke="#56707a"/><text x="' + X(x) + '" y="' + (H - 10) + '" text-anchor="middle">' + t + '</text>').join('');
    out += '<text x="' + (m.l - 8) + '" y="' + (Y(yMax) + 4) + '" text-anchor="end">' + yLabelTop + '</text><text x="' + (m.l - 8) + '" y="' + (Y(0) + 4) + '" text-anchor="end">0</text>';
    out += '<path d="' + xs.map((x, i) => (i ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Y(ys[i]).toFixed(1)).join('') + '" fill="none" stroke="#00875a" stroke-width="3" stroke-linejoin="round"/>';
    if (vline) out += '<line x1="' + X(vline[0]) + '" x2="' + X(vline[0]) + '" y1="' + m.t + '" y2="' + (m.t + hh) + '" stroke="#e07b00" stroke-width="2"/><text x="' + (X(vline[0]) + (X(vline[0]) > m.l + w * 0.8 ? -6 : 6)) + '" y="' + (m.t + 30) + '" text-anchor="' + (X(vline[0]) > m.l + w * 0.8 ? 'end' : 'start') + '" style="fill:#e07b00;font-weight:600">' + vline[1] + '</text>';
    if (mark) {
      const mx = X(mark[0]), my = Y(mark[1]), right = mx > m.l + w * 0.6;
      out += '<line x1="' + mx + '" x2="' + mx + '" y1="' + (m.t + hh) + '" y2="' + my + '" stroke="#1f63d6" stroke-dasharray="3 3"/><circle cx="' + mx + '" cy="' + my + '" r="6.5" fill="#1f63d6" stroke="#fff" stroke-width="2"/>' +
        '<text x="' + (mx + (right ? -12 : 12)) + '" y="' + (my + (mark[1] / yMax > 0.75 ? 22 : -12)) + '" text-anchor="' + (right ? 'end' : 'start') + '" style="fill:#10282f;font-weight:600">' + mark[2] + '</text>';
    }
    if (xLabel) out += '<text x="' + (m.l + w) + '" y="' + (m.t + hh - 8) + '" text-anchor="end">' + xLabel + '</text>';
    return out;
  } };
}
function plateHTML(rows, cols, cellFn, small) {
  let h = '<div class="plate" style="grid-template-columns:' + (small ? '' : 'auto ') + 'repeat(' + cols + ',minmax(0,1fr))">';
  if (!small) { h += '<i class="h"></i>'; for (let c = 0; c < cols; c++) h += '<i class="h">' + (cols > 12 && c % 2 ? '' : c + 1) + '</i>'; }
  for (let r = 0; r < rows; r++) {
    if (!small) h += '<i class="h">' + (rows > 8 && r % 2 ? '' : D.rowName(r)) + '</i>';
    for (let c = 0; c < cols; c++) h += cellFn(r, c);
  }
  return h + '</div>';
}

// Balance with a powder pile, and a volumetric flask filled to the mark.
// Pile and flask grow (on a log scale) with the mass and volume you enter.
function weighSVG(grams, litres, massTxt, volTxt) {
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const gs = clamp((Math.log10(grams) + 3) / 6);      // 1 mg … 1 kg
  const vs = clamp((Math.log10(litres) + 3) / 3);     // 1 mL … 1 L
  return { h: 250, draw(W, H) {
    const base = H - 34, narrow = W < 460;
    // balance
    const bx = narrow ? W * 0.27 : W * 0.3, bw = Math.min(190, W * 0.42);
    let s = '<rect x="' + (bx - bw / 2) + '" y="' + (base - 34) + '" width="' + bw + '" height="34" rx="8" fill="#10282f"/>' +
      '<rect x="' + (bx - bw / 2 + 12) + '" y="' + (base - 26) + '" width="' + (bw - 24) + '" height="18" rx="4" fill="#0f3a2c"/>' +
      '<text x="' + bx + '" y="' + (base - 12.5) + '" text-anchor="middle" style="fill:#7ee2b8;stroke:none;font-weight:700;font-size:13px">' + esc(massTxt) + '</text>' +
      '<rect x="' + (bx - 6) + '" y="' + (base - 46) + '" width="12" height="12" fill="#56707a"/>' +
      '<ellipse cx="' + bx + '" cy="' + (base - 48) + '" rx="' + bw * 0.42 + '" ry="7" fill="#dbe7e4" stroke="#10282f" stroke-width="1.5"/>';
    // weighing boat and pile
    const pw = 26 + 70 * gs, ph = 6 + 52 * gs, py = base - 53;
    s += '<path d="M' + (bx - pw / 2 - 10) + ' ' + (py - 6) + 'h' + (pw + 20) + 'l-8 8h' + -(pw + 4) + 'z" fill="#fff" stroke="#10282f" stroke-width="1.3"/>';
    s += '<path class="pile" d="M' + (bx - pw / 2) + ' ' + (py - 6) + 'Q' + bx + ' ' + (py - 6 - ph * 2) + ' ' + (bx + pw / 2) + ' ' + (py - 6) + 'z" fill="#f4f1e8" stroke="#b9b39d" stroke-width="1"/>';
    // spatula and falling grains
    const sy = py - 6 - ph - 52;
    s += '<path d="M' + (bx + 70) + ' ' + (sy - 22) + 'L' + (bx + 6) + ' ' + sy + '" stroke="#56707a" stroke-width="4" stroke-linecap="round"/><ellipse cx="' + (bx + 2) + '" cy="' + (sy + 1) + '" rx="9" ry="4" fill="#f4f1e8" stroke="#b9b39d"/>';
    for (let i = 0; i < 6; i++) s += '<circle class="grain" cx="' + (bx - 3 + (i % 3) * 3) + '" cy="' + (sy + 6) + '" r="1.8" fill="#b9b39d" style="--d:' + (ph + 40) + 'px;animation-delay:' + (i * 0.27).toFixed(2) + 's"/>';
    // arrow
    const fx = narrow ? W * 0.75 : W * 0.72;
    s += '<path d="M' + (bx + bw / 2 + 8) + ' ' + (base - 60) + 'H' + (fx - 52) + '" stroke="#b9cdc8" stroke-width="2" stroke-dasharray="4 5" marker-end="url(#arw)"/>' +
      '<defs><marker id="arw" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#b9cdc8"/></marker>' +
      '<clipPath id="fl"><path id="flp" d=""/></clipPath></defs>';
    // volumetric flask, scaled with volume
    const k = 0.35 + 0.65 * vs, bulb = 46 * k, neckW = 12 * k, neckH = 70 * k, cy = base - bulb;
    const flask = 'M' + (fx - neckW / 2) + ' ' + (cy - bulb - neckH) + 'V' + (cy - bulb * 0.8) + 'A' + bulb + ' ' + bulb + ' 0 1 0 ' + (fx + neckW / 2) + ' ' + (cy - bulb * 0.8) + 'V' + (cy - bulb - neckH) + 'z';
    s = s.replace('<path id="flp" d=""/>', '<path d="' + flask + '"/>');
    const mark = cy - bulb - neckH * 0.45;
    s += '<g clip-path="url(#fl)"><rect class="rise" x="' + (fx - bulb - 2) + '" y="' + mark + '" width="' + (bulb * 2 + 4) + '" height="' + (base - mark + 2) + '" fill="#1f63d6" fill-opacity=".28"/></g>' +
      '<path d="' + flask + '" fill="none" stroke="#10282f" stroke-width="2"/>' +
      '<line x1="' + (fx - neckW / 2 - 4) + '" x2="' + (fx + neckW / 2 + 4) + '" y1="' + mark + '" y2="' + mark + '" stroke="#10282f" stroke-width="1.5"/>' +
      '<rect x="' + (fx - neckW / 2 - 2) + '" y="' + (cy - bulb - neckH - 8) + '" width="' + (neckW + 4) + '" height="8" rx="2" fill="#00875a"/>';
    s += '<text x="' + bx + '" y="' + (H - 10) + '" text-anchor="middle">weigh</text><text x="' + fx + '" y="' + (H - 10) + '" text-anchor="middle">fill up to ' + esc(volTxt) + '</text>';
    s += '<line x1="8" x2="' + (W - 8) + '" y1="' + base + '" y2="' + base + '" stroke="#dbe7e4" stroke-width="2"/>';
    return s;
  } };
}

// Dish or flask seen from above, with cells scattered at the density you seed.
function vesselSVG(x, cellsPerCm2) {
  const frac = Math.max(0.02, Math.min(1, cellsPerCm2 / 1.5e5));
  const n = Math.round(30 + frac * 360);
  return { h: 220, draw(W, H) {
    const rnd = D.rng(7), dots = [];
    let s = '', inside;
    if (x.id.startsWith('d')) {
      const r = Math.min(H / 2 - 14, W / 2 - 20), cx = W / 2, cy = H / 2;
      s += '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r + 6) + '" fill="#fff" stroke="#10282f" stroke-width="2"/><circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="#d9e6fb" fill-opacity=".55" stroke="#b9cdc8"/>';
      inside = () => { const a = rnd() * 2 * Math.PI, d = Math.sqrt(rnd()) * (r - 4); return [cx + d * Math.cos(a), cy + d * Math.sin(a)]; };
    } else {
      const bw = Math.min(W - 90, 330), bh = Math.min(H - 30, bw * 0.55), x0 = (W - bw - 56) / 2, y0 = (H - bh) / 2;
      const nx = x0 + bw, neck = bh * 0.32, ny = H / 2 - neck / 2;
      s += '<path d="M' + x0 + ' ' + (y0 + 12) + 'q0-12 12-12H' + (nx - 10) + 'l26 ' + (ny - y0) + 'h18v' + neck + 'h-18L' + (nx - 10) + ' ' + (y0 + bh) + 'H' + (x0 + 12) + 'q-12 0-12-12z" fill="#fff" stroke="#10282f" stroke-width="2"/>' +
        '<rect x="' + (x0 + 6) + '" y="' + (y0 + 6) + '" width="' + (bw - 16) + '" height="' + (bh - 12) + '" rx="8" fill="#d9e6fb" fill-opacity=".55"/>' +
        '<rect x="' + (nx + 34) + '" y="' + (ny - 5) + '" width="16" height="' + (neck + 10) + '" rx="4" fill="#00875a"/>';
      inside = () => [x0 + 10 + rnd() * (bw - 24), y0 + 10 + rnd() * (bh - 20)];
    }
    for (let i = 0; i < n; i++) { const [px, py] = inside(); dots.push('<circle class="cell" cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="' + (2 + rnd() * 1.4).toFixed(1) + '" fill="#00875a" fill-opacity=".75" style="animation-delay:' + (i * 3) + 'ms"/>'); }
    return s + dots.join('') + '<text x="' + (W - 8) + '" y="' + (H - 6) + '" text-anchor="end">' + esc(x.name) + ', ' + x.area + ' cm²</text>';
  } };
}

// Light from a UV lamp through the cuvette; what passes is 10^−A of what goes in.
function beamSVG(A, nm) {
  const T = Math.pow(10, -Math.max(0, A));
  return { h: 150, draw(W, H) {
    const cy = H / 2 - 6, lx = 30, cx0 = W * 0.42, cw = 46, dx = W - 46;
    const tv = Math.max(0.07, T);
    let s = '<defs><radialGradient id="glow"><stop offset="0" stop-color="#b9a8ff"/><stop offset="1" stop-color="#b9a8ff" stop-opacity="0"/></radialGradient></defs>' +
      '<circle cx="' + lx + '" cy="' + cy + '" r="26" fill="url(#glow)"/><circle cx="' + lx + '" cy="' + cy + '" r="9" fill="#6a5cff"/>' +
      '<rect x="' + lx + '" y="' + (cy - 7) + '" width="' + (cx0 - lx) + '" height="14" fill="#6a5cff" fill-opacity=".22"/>' +
      '<line class="photon" x1="' + (lx + 12) + '" x2="' + cx0 + '" y1="' + cy + '" y2="' + cy + '" stroke="#6a5cff" stroke-width="3" stroke-dasharray="6 14" stroke-linecap="round"/>' +
      '<rect x="' + (cx0 + cw) + '" y="' + (cy - 7) + '" width="' + (dx - cx0 - cw) + '" height="14" fill="#6a5cff" fill-opacity="' + (0.22 * tv).toFixed(3) + '"/>' +
      '<line class="photon" x1="' + (cx0 + cw) + '" x2="' + dx + '" y1="' + cy + '" y2="' + cy + '" stroke="#6a5cff" stroke-opacity="' + tv.toFixed(3) + '" stroke-width="3" stroke-dasharray="6 14" stroke-linecap="round"/>' +
      '<rect x="' + cx0 + '" y="' + (cy - 44) + '" width="' + cw + '" height="80" rx="3" fill="#fff" stroke="#10282f" stroke-width="2"/>' +
      '<rect x="' + (cx0 + 3) + '" y="' + (cy - 22) + '" width="' + (cw - 6) + '" height="55" fill="#1f63d6" fill-opacity="' + (0.1 + 0.5 * (1 - tv)).toFixed(2) + '"/>' +
      '<rect x="' + dx + '" y="' + (cy - 20) + '" width="18" height="40" rx="3" fill="#10282f"/>';
    s += '<text x="' + lx + '" y="' + (H - 8) + '" text-anchor="middle">' + nm + ' nm</text><text x="' + (cx0 + cw / 2) + '" y="' + (H - 8) + '" text-anchor="middle">your sample</text>' +
      '<text x="' + (dx + 9) + '" y="' + (H - 8) + '" text-anchor="end">detector</text>' +
      '<text x="' + ((cx0 + cw + dx) / 2) + '" y="' + (cy + 30) + '" text-anchor="middle" style="fill:#10282f;font-weight:600">' + F(100 * T, 2) + ' % passes</text>';
    return s;
  } };
}

// Spectrum through your readings (smooth line joining the points; an illustration, not a scan).
function spectrumSVG(pts) {
  return { h: 210, draw(W, H) {
    const m = { l: 40, r: 14, t: 18, b: 32 }, w = W - m.l - m.r, hh = H - m.t - m.b;
    const x0 = 220, x1 = 330, yMax = Math.max(...pts.map((p) => p[1])) * 1.25 || 1;
    const X = (nm) => m.l + (nm - x0) / (x1 - x0) * w, Y = (a) => m.t + hh - Math.max(0, a) / yMax * hh;
    const P = pts.map(([n, a]) => [X(n), Y(a)]);
    const ext = [[X(x0), Y(pts[0][1] * 1.35)]].concat(P, [[X(x1), Y(pts[pts.length - 1][1] * 0.6)]]);
    let d = 'M' + ext[0][0] + ' ' + ext[0][1];
    for (let i = 0; i < ext.length - 1; i++) {
      const p0 = ext[Math.max(0, i - 1)], p1 = ext[i], p2 = ext[i + 1], p3 = ext[Math.min(ext.length - 1, i + 2)];
      d += 'C' + (p1[0] + (p2[0] - p0[0]) / 6) + ' ' + (p1[1] + (p2[1] - p0[1]) / 6) + ' ' + (p2[0] - (p3[0] - p1[0]) / 6) + ' ' + (p2[1] - (p3[1] - p1[1]) / 6) + ' ' + p2[0] + ' ' + p2[1];
    }
    let s = '<defs><linearGradient id="spg" x1="0" x2="1"><stop offset="0" stop-color="#6a5cff" stop-opacity=".35"/><stop offset=".5" stop-color="#1f63d6" stop-opacity=".25"/><stop offset="1" stop-color="#00875a" stop-opacity=".18"/></linearGradient></defs>' +
      '<path class="rise" d="' + d + 'L' + X(x1) + ' ' + Y(0) + 'L' + X(x0) + ' ' + Y(0) + 'z" fill="url(#spg)"/>' +
      '<path d="' + d + '" fill="none" stroke="#6a5cff" stroke-width="2.5"/>' +
      '<line x1="' + m.l + '" x2="' + (m.l + w) + '" y1="' + Y(0) + '" y2="' + Y(0) + '" stroke="#10282f"/>';
    for (let nm = 220; nm <= 320; nm += W < 460 ? 40 : 20) s += '<text x="' + X(nm) + '" y="' + (H - 10) + '" text-anchor="middle">' + nm + ' nm</text>';
    for (const [n, a] of pts) s += '<line x1="' + X(n) + '" x2="' + X(n) + '" y1="' + Y(0) + '" y2="' + Y(a) + '" stroke="#10282f" stroke-dasharray="2 3"/><circle cx="' + X(n) + '" cy="' + Y(a) + '" r="5" fill="#fff" stroke="#10282f" stroke-width="2"/><text x="' + X(n) + '" y="' + (Y(a) - 10) + '" text-anchor="middle" style="fill:#10282f;font-weight:600">' + F(a, 2) + '</text>';
    return s + '<text x="' + (m.l + w) + '" y="' + (m.t + 4) + '" text-anchor="end">your readings, joined smoothly</text>';
  } };
}

// The culture seen from above at a given confluence: cells spread out from
// small colonies until they cover the well, dish or flask.
const CONF_CACHE = {};
function confluenceSVG(x, pctNow, caption) {
  return { h: 230, draw(W, H) {
    const flask = x.id.startsWith('t');
    const shape = flask ? (() => { const bw = Math.min(W - 80, 330), bh = Math.min(H - 50, bw * 0.55), x0 = (W - bw - 56) / 2, y0 = (H - bh) / 2 + 8; return { flask: true, x0, y0, bw, bh }; })()
      : { r: Math.min(H / 2 - 22, W / 2 - 20), cx: W / 2, cy: H / 2 + 8 };
    const key = x.id + '|' + W + '|' + H;
    let pts = CONF_CACHE[key];
    if (!pts) {
      const rnd = D.rng(11), s = 9, list = [];
      const inside = (px, py) => shape.flask ? px > shape.x0 + 8 && px < shape.x0 + shape.bw - 14 && py > shape.y0 + 8 && py < shape.y0 + shape.bh - 8 : Math.hypot(px - shape.cx, py - shape.cy) < shape.r - 5;
      for (let yy = 0, row = 0; yy < H; yy += s * 0.87, row++) for (let xx = (row % 2) * s / 2; xx < W; xx += s) if (inside(xx, yy)) list.push([xx + (rnd() - 0.5) * 3, yy + (rnd() - 0.5) * 3, rnd() * 180]);
      const seeds = list.length ? Array.from({ length: 14 }, () => list[Math.floor(rnd() * list.length)]) : [];
      for (const p of list) p.push(Math.min(...seeds.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1]))) + rnd() * 26);
      list.sort((a, b) => a[3] - b[3]);
      pts = CONF_CACHE[key] = list;
    }
    const k = Math.round(pts.length * Math.max(0, Math.min(100, pctNow)) / 100);
    let s = '';
    if (shape.flask) {
      const { x0, y0, bw, bh } = shape, nx = x0 + bw, neck = bh * 0.32, ny = y0 + bh / 2 - neck / 2;
      s += '<path d="M' + x0 + ' ' + (y0 + 12) + 'q0-12 12-12H' + (nx - 10) + 'l26 ' + (ny - y0) + 'h18v' + neck + 'h-18L' + (nx - 10) + ' ' + (y0 + bh) + 'H' + (x0 + 12) + 'q-12 0-12-12z" fill="#fff" stroke="#10282f" stroke-width="2"/>' +
        '<rect x="' + (x0 + 5) + '" y="' + (y0 + 5) + '" width="' + (bw - 14) + '" height="' + (bh - 10) + '" rx="8" fill="#fbe9ef"/><rect x="' + (nx + 34) + '" y="' + (ny - 5) + '" width="16" height="' + (neck + 10) + '" rx="4" fill="#00875a"/>';
    } else s += '<circle cx="' + shape.cx + '" cy="' + shape.cy + '" r="' + (shape.r + 6) + '" fill="#fff" stroke="#10282f" stroke-width="2"/><circle cx="' + shape.cx + '" cy="' + shape.cy + '" r="' + shape.r + '" fill="#fbe9ef"/>';
    const over = pctNow >= 100;
    for (let i = 0; i < k; i++) { const [px, py, rot] = pts[i]; s += '<ellipse cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" rx="6.2" ry="3.6" transform="rotate(' + rot.toFixed(0) + ' ' + px.toFixed(1) + ' ' + py.toFixed(1) + ')" fill="' + (over ? '#e07b00' : '#00875a') + '" fill-opacity=".62"/>'; }
    s += '<text x="10" y="18" style="fill:#10282f;font-weight:700">' + F(pctNow, 2) + ' % confluent</text><text x="' + (W - 10) + '" y="18" text-anchor="end">' + esc(caption) + '</text>';
    return s;
  } };
}

// ---------- Tools ----------
const S_CALC = 'Calculators', S_DES = 'Experiment design';
const TOOLS = [
// 1. Weigh
{ id: 'weigh', sec: S_CALC, grp: 'Solutions', icon: 'weigh', title: 'Weigh powder', short: 'How many grams for a concentration and volume.',
  intro: 'Find out how much to weigh for a solution, or what concentration you made.',
  fields: [
    { id: 'mode', t: 'seg', label: 'I want to know', def: 'mass', opts: [['mass', 'How much to weigh'], ['conc', 'What I made']] },
    { id: 'chem', t: 'sel', label: 'Chemical', def: '121.14|Tris base', opts: reagentOpts, set: (v, s) => { if (v.chem) s('mw', v.chem.split('|')[0]); }, hint: 'Pick one to fill in its molecular weight, or choose Other.' },
    { id: 'mw', t: 'num', label: 'Molecular weight', fix: 'g/mol', def: '121.14', hint: 'Check the bottle: a hydrate (· H₂O) weighs more.' },
    { id: 'c', t: 'unit', us: 'molar', label: 'Concentration you want', def: '0.5', du: 'M', show: (v) => v.mode === 'mass', half: true },
    { id: 'g', t: 'unit', us: 'mass', label: 'Mass you weighed', def: '30.29', du: 'g', show: (v) => v.mode === 'conc', half: true },
    { id: 'v', t: 'unit', us: 'vol', label: 'Final volume', def: '500', du: 'mL', half: true },
    { id: 'p', t: 'num', label: 'Purity', fix: '%', def: '100', hint: 'Leave at 100 % unless the label says less.' },
  ],
  compute(v) {
    const name = v.chem ? v.chem.split('|')[1] : 'the chemical';
    const vt = F(v.v) + ' ' + v.v_u;
    if (v.mode === 'mass') {
      const r = L.massToWeigh({ conc: v.c, concUnit: v.c_u, vol: v.v, volUnit: v.v_u, mw: v.mw, purity: v.p || 100 });
      const g = FA(r.grams, 'mass', 4);
      return { label: 'Weigh out', big: esc(g), svg: weighSVG(r.grams, vol(v, 'v'), g, vt), say: 'Weigh <b>' + esc(g) + '</b> of ' + esc(name) + ', dissolve it in about 80 % of the volume, then fill up to <b>' + vt + '</b>.',
        how: F(v.c) + ' ' + v.c_u + ' × ' + vt + ' × ' + F(v.mw, 5) + ' g/mol' + (v.p < 100 ? ' ÷ ' + F(v.p) + ' %' : '') + ' = <b>' + esc(g) + '</b><br>That is ' + FA(r.mol, 'molar').replace('M', 'mol') + '.',
        copy: 'Weigh ' + g + ' ' + name + ' (MW ' + v.mw + ') for ' + vt + ' of ' + F(v.c) + ' ' + v.c_u };
    }
    const r = L.molarityFromMass({ mass: v.g, massUnit: v.g_u, vol: v.v, volUnit: v.v_u, mw: v.mw, purity: v.p || 100 });
    const c = FA(r.molar, 'molar', 4);
    return { label: 'You made', big: esc(c), svg: weighSVG(L.toBase(v.g, v.g_u), vol(v, 'v'), F(v.g) + ' ' + v.g_u, vt), say: F(v.g) + ' ' + v.g_u + ' of ' + esc(name) + ' in ' + vt + ' is <b>' + c + '</b>.',
      how: F(v.g) + ' ' + v.g_u + ' ÷ ' + F(v.mw, 5) + ' g/mol ÷ ' + vt + ' = <b>' + c + '</b>', copy: F(v.g) + ' ' + v.g_u + ' ' + name + ' in ' + vt + ' = ' + c };
  } },
// 2. Dilute
{ id: 'dilute', sec: S_CALC, grp: 'Solutions', icon: 'dilute', title: 'Dilute a stock', short: 'C1V1 = C2V2 for any missing value.',
  intro: 'Fill in what you know; the calculator works out the rest.',
  fields: [
    { id: 'solve', t: 'sel', label: 'Work out', def: 'v1', opts: [['v1', 'How much stock to take'], ['v2', 'The final volume I can make from my stock'], ['c2', 'The final concentration'], ['c1', 'The stock concentration I need']] },
    { id: 'c1', t: 'unit', us: 'conc', label: 'Stock concentration', def: '10', du: 'mM', half: true, show: (v) => v.solve !== 'c1' },
    { id: 'v1', t: 'unit', us: 'vol', label: 'Stock volume', def: '10', du: 'µL', half: true, show: (v) => v.solve !== 'v1' },
    { id: 'c2', t: 'unit', us: 'conc', label: 'Final concentration', def: '100', du: 'µM', half: true, show: (v) => v.solve !== 'c2' },
    { id: 'v2', t: 'unit', us: 'vol', label: 'Final volume', def: '1', du: 'mL', half: true, show: (v) => v.solve !== 'v2', hint: 'Stock and final can use different units (mM and µM), or × for 10× buffers.' },
  ],
  compute(v) {
    const q = (k) => ({ value: v[k], unit: v[k + '_u'] });
    const a = { solve: v.solve };
    for (const k of ['c1', 'v1', 'c2', 'v2']) if (k !== v.solve) a[k] = q(k);
    const r = L.dilution(a);
    const V1 = v.solve === 'v1' ? r.base : vol(v, 'v1'), V2 = v.solve === 'v2' ? r.base : vol(v, 'v2');
    const dil = V2 - V1, fold = V2 / V1;
    const cU = v.solve === 'c1' ? v.c2_u : v.c1_u;
    const C1 = v.solve === 'c1' ? F(L.fromBase(r.base, v.c2_u), 4) + ' ' + v.c2_u : F(v.c1) + ' ' + v.c1_u;
    const C2 = v.solve === 'c2' ? F(L.fromBase(r.base, v.c1_u), 4) + ' ' + v.c1_u : F(v.c2) + ' ' + v.c2_u;
    const sF = Math.max(3, 100 / fold);
    const pic = '<div class="tube"><div class="tb"><div class="d" style="height:' + (100 - sF) + '%"></div><div class="s" style="height:' + sF + '%"></div></div><div class="tleg">' +
      '<div><span class="sw" style="background:#d9e6fb;border:1px solid #b9cdc8"></span>Water or buffer <b>' + FA(dil, 'volume') + '</b></div><div><span class="sw" style="background:#1f63d6"></span>Stock <b>' + FA(V1, 'volume') + '</b></div><div>Total <b>' + FA(V2, 'volume') + '</b>, a ' + F(fold) + '-fold dilution</div></div></div>';
    const say = 'Mix <b>' + FA(V1, 'volume') + '</b> of ' + esc(C1) + ' stock with <b>' + FA(dil, 'volume') + '</b> of water or buffer to get ' + FA(V2, 'volume') + ' at ' + esc(C2) + '.';
    const big = v.solve === 'v1' ? FA(V1, 'volume') : v.solve === 'v2' ? FA(V2, 'volume') : v.solve === 'c2' ? C2 : C1;
    const labels = { v1: 'Take this much stock', v2: 'Final volume you can make', c2: 'Final concentration', c1: 'Stock you need' };
    return { label: labels[v.solve], big: esc(big), say, pic, how: 'C1 × V1 = C2 × V2<br>' + esc(C1) + ' × ' + FA(V1, 'volume') + ' = ' + esc(C2) + ' × ' + FA(V2, 'volume'), copy: strip(say) };
  } },
// 3. Serial
{ id: 'serial', sec: S_CALC, grp: 'Solutions', icon: 'serial', title: 'Serial dilution', short: 'A row of tubes, each diluted by the same factor.',
  intro: 'Same volume of diluent in every tube, then carry a fixed volume from tube to tube.',
  fields: [
    { id: 'c0', t: 'unit', us: 'conc', label: 'Starting concentration', def: '1', du: 'mg/mL' },
    { id: 'f', t: 'num', label: 'Dilute each step by', fix: '×', def: '10', half: true, hint: '2 for 1:2, 10 for 1:10' },
    { id: 'n', t: 'num', label: 'Number of tubes', def: '6', half: true },
    { id: 'v', t: 'unit', us: 'vol', label: 'Volume you want in each tube', def: '900', du: 'µL' },
  ],
  compute(v) {
    const V = vol(v, 'v');
    const r = L.serialDilution({ c0: v.c0, factor: v.f, steps: Math.round(v.n), volPerTube: V });
    const t = FA(r.transfer, 'volume'), u = v.c0_u;
    return { label: 'Carry forward each time', big: esc(t),
      say: 'Put <b>' + FA(V, 'volume') + '</b> of diluent in each of ' + Math.round(v.n) + ' tubes, then move <b>' + t + '</b> from tube to tube.',
      svg: tubesSVG(v.c0, r.tubes, u),
      steps: ['Put ' + FA(V, 'volume') + ' diluent in each tube (' + FA(r.totalDiluent, 'volume') + ' in total).', 'Add ' + t + ' of stock to tube 1 and mix well.', 'Move ' + t + ' from tube 1 to tube 2, mix, and so on. Use a fresh tip each time.', 'Remove ' + t + ' from the last tube so every tube holds ' + FA(V, 'volume') + '.'],
      table: { head: ['Tube', 'Dilution', 'Concentration'], rows: r.tubes.map((x) => [x.n, '1 : ' + F(x.fold), F(x.conc) + ' ' + esc(u)]) },
      how: 'Volume to carry = volume per tube ÷ (factor − 1) = ' + FA(V, 'volume') + ' ÷ ' + F(v.f - 1) + ' = <b>' + t + '</b>',
      copy: Math.round(v.n) + ' tubes with ' + FA(V, 'volume') + ' diluent; carry ' + t + '. ' + r.tubes.map((x) => 'Tube ' + x.n + ': ' + F(x.conc) + ' ' + u).join('; ') };
  } },
// 4. Buffers
{ id: 'buffer', sec: S_CALC, grp: 'Solutions', icon: 'buffer', title: 'Buffers', short: 'Ready recipes, mixing from stocks, or design your own pH.',
  intro: 'Pick a standard recipe, mix a working buffer from your stock solutions, or design a buffer for any pH.',
  fields: [
    { id: 'mode', t: 'seg', label: 'What do you want to do?', def: 'recipe', opts: [['recipe', 'Ready recipes'], ['stocks', 'Mix from stocks'], ['design', 'Design my own']] },
    // ready recipes
    { id: 'rec', t: 'sel', label: 'Recipe', def: 'pbs', show: (v) => v.mode === 'recipe', opts: L.RECIPES.map((r) => [r.id, r.name + ' · ' + r.long, r.group]),
      set: (v, s) => { const r = recipe(v.rec); s('fold', String(r.fold)); if (r.pH) s('rph', String(r.pH)); } },
    { id: 'rv', t: 'unit', us: 'vol', label: 'Volume to make', def: '1', du: 'L', half: true, show: (v) => v.mode === 'recipe' },
    { id: 'fold', t: 'sel', label: 'Strength', def: '1', half: true, show: (v) => v.mode === 'recipe', opts: (v) => recipe(v.rec).folds.map((f) => [String(f), f + '×' + (f === 1 ? ' (ready to use)' : f < 1 ? '' : ' (stock)')]) },
    { id: 'rph', t: 'num', label: 'pH', def: '7.4', half: true, show: (v) => v.mode === 'recipe' && !!recipe(v.rec).titr },
    { id: 'rt', t: 'num', label: 'Used at', fix: '°C', def: '25', half: true, show: (v) => v.mode === 'recipe' && !!recipe(v.rec).titr, hint: '4 for the cold room, 37 for cells' },
    { id: 'toStocks', t: 'acts', show: (v) => v.mode === 'recipe', acts: [{ label: 'Make this from stock solutions instead', alt: true, run: recipeToStocks }] },
    // mixer
    { id: 'mv', t: 'unit', us: 'vol', label: 'Final volume', def: '50', du: 'mL', show: (v) => v.mode === 'stocks' },
    { id: 'mx', t: 'rows', label: 'Ingredients', hint: 'For each one: the stock you have, then the final concentration you want.', show: (v) => v.mode === 'stocks', cls: 'mxrow',
      cols: [{ k: 'name', t: 'txt', ph: 'Ingredient', head: 'Ingredient' }, { k: 'stock', t: 'num', ph: 'Stock', head: 'Stock' }, { k: 'su', t: 'sel', opts: US.mix, head: 'unit' }, { k: 'final', t: 'num', ph: 'Final', head: 'Final' }, { k: 'fu', t: 'sel', opts: US.mix, head: 'unit' }],
      blank: { name: '', stock: '', su: 'M', final: '', fu: 'mM' },
      def: [{ name: 'Tris-HCl pH 8.0', stock: '1', su: 'M', final: '50', fu: 'mM' }, { name: 'NaCl', stock: '5', su: 'M', final: '150', fu: 'mM' }, { name: 'NP-40', stock: '10', su: '% v/v', final: '1', fu: '% v/v' }, { name: 'Sodium deoxycholate', stock: '10', su: '% w/v', final: '0.5', fu: '% w/v' }, { name: 'SDS', stock: '10', su: '% w/v', final: '0.1', fu: '% w/v' }] },
    { id: 'sname', t: 'txt', label: 'Save these ingredients as', def: 'My RIPA', half: true, show: (v) => v.mode === 'stocks' },
    { id: 'saveA', t: 'acts', half: true, show: (v) => v.mode === 'stocks', acts: [{ label: 'Save recipe', run: saveRecipe }], pad: true },
    { id: 'spick', t: 'sel', label: 'My saved recipes', def: '', half: true, show: (v) => v.mode === 'stocks' && store.saved.length > 0, opts: () => store.saved.map((s, i) => [String(i), s.name]) },
    { id: 'loadA', t: 'acts', half: true, pad: true, show: (v) => v.mode === 'stocks' && store.saved.length > 0, acts: [{ label: 'Load', run: loadRecipe }, { label: 'Delete', alt: true, run: deleteRecipe }] },
    // design
    { id: 'buf', t: 'sel', label: 'Buffer', def: 'hepes', show: (v) => v.mode === 'design', opts: L.BUFFERS.map((b) => [b.id, b.name + ' · pKa ' + b.pKa.toFixed(2) + ' · ' + b.range]) },
    { id: 'ph', t: 'num', label: 'pH you want', def: '7.4', half: true, show: (v) => v.mode === 'design' },
    { id: 'bc', t: 'unit', us: 'molar', label: 'Buffer concentration', def: '50', du: 'mM', half: true, show: (v) => v.mode === 'design' },
    { id: 'bv', t: 'unit', us: 'vol', label: 'Volume', def: '500', du: 'mL', half: true, show: (v) => v.mode === 'design' },
    { id: 'salt', t: 'num', label: 'Added NaCl or KCl', fix: 'mM', def: '0', half: true, show: (v) => v.mode === 'design', hint: 'Salt raises ionic strength, which shifts the pKa.' },
    { id: 'useT', t: 'num', label: 'Temperature you use it at', fix: '°C', def: '25', half: true, show: (v) => v.mode === 'design' },
    { id: 'setT', t: 'num', label: 'Temperature you set the pH at', fix: '°C', def: '22', half: true, show: (v) => v.mode === 'design' },
    { id: 'ionic', t: 'chk', label: 'Correct for ionic strength (Davies equation)', def: true, show: (v) => v.mode === 'design', hint: 'Recommended. Untick to get the textbook Henderson–Hasselbalch answer.' },
  ],
  compute(v) { return v.mode === 'recipe' ? recipeResult(v) : v.mode === 'stocks' ? mixResult(v) : designResult(v); } },
// 5. Count & seed
{ id: 'seed', sec: S_CALC, grp: 'Cells', icon: 'seed', title: 'Count & seed cells', short: 'From a cell count to the volumes you pipette.',
  intro: 'Turn your cell count into how much suspension and medium to mix for a plate.',
  fields: [
    { id: 'cg', t: 'grp', label: 'Your cell count' },
    { id: 'cm', t: 'seg', label: 'I have', def: 'known', opts: [['known', 'Cells per mL'], ['hemo', 'Haemocytometer counts']] },
    { id: 'k', t: 'num', label: 'Cells per mL in your tube', def: '1.2e6', show: (v) => v.cm === 'known', hint: 'You can type 1.2e6 or 1.2x10^6.' },
    { id: 'sq', t: 'num', label: 'Average cells per large square', def: '50', half: true, show: (v) => v.cm === 'hemo' },
    { id: 'df', t: 'num', label: 'Dilution in trypan blue', fix: '×', def: '2', half: true, show: (v) => v.cm === 'hemo', hint: '1:1 mix = 2' },
    { id: 'live', t: 'num', label: 'Live cells counted', def: '180', half: true, show: (v) => v.cm === 'hemo' },
    { id: 'dead', t: 'num', label: 'Dead (blue) cells', def: '12', half: true, show: (v) => v.cm === 'hemo' },
    { id: 'pg', t: 'grp', label: 'What you are seeding' },
    { id: 'vs', t: 'sel', label: 'Plate or flask', def: '96', opts: vesselOpts, set: (v, s) => { const x = ves(v.vs); s('vpw', String(x.mediumMl >= 1 ? x.mediumMl : x.mediumMl * 1000)); s('vpw_u', x.mediumMl >= 1 ? 'mL' : 'µL'); s('w', String(x.wells)); } },
    { id: 'cpw', t: 'num', label: 'Cells per well', def: '1e4', half: true },
    { id: 'w', t: 'num', label: 'Number of wells or vessels', def: '60', half: true },
    { id: 'vpw', t: 'unit', us: 'vol', label: 'Medium per well', def: '100', du: 'µL', half: true },
    { id: 'x', t: 'num', label: 'Extra for pipetting', fix: '%', def: '10', half: true },
  ],
  compute(v) {
    let stock = v.k, how = '', notes = [];
    if (v.cm === 'hemo') {
      stock = L.hemocytometer({ avgPerSquare: v.sq, dilution: v.df });
      how = 'Cells/mL = ' + F(v.sq) + ' × ' + F(v.df) + ' × 10⁴ = <b>' + F(stock) + '</b> (one large square holds 0.1 µL).<br>';
      if (v.live + v.dead > 0) { const via = L.viability(v.live, v.dead); notes.push(['info', 'Viability ' + pct(via) + (via < 90 ? '. Below 90 %: check your cells before an experiment.' : '.')]); }
    }
    const x = ves(v.vs), wells = Math.round(v.w), vpw = vol(v, 'vpw');
    const r = L.seeding({ stockPerMl: stock, cellsPerWell: v.cpw, volPerWell: vpw, wells, extraPct: v.x || 0 });
    if (!r.ok) notes.unshift(['warn', 'Your cells are too dilute for this. Spin them down, resuspend in less than ' + FA(r.totalVol, 'volume') + ', count again and recalculate.']);
    const pw = x.wells;
    const pic = pw > 1 ? plateHTML(D.PLATES[pw].rows, D.PLATES[pw].cols, (rr, c) => { const i = rr * D.PLATES[pw].cols + c; return '<i class="' + (i < wells ? 'on' : '') + '"' + (i < wells ? ' style="animation-delay:' + Math.min(i * 12, 900) + 'ms"' : '') + '></i>'; }, false) + (wells > pw ? '<p class="info">That is ' + F(wells / pw, 2) + ' plates.</p>' : '') : '';
    const into = pw > 1 ? 'in each of ' + wells + ' wells' : wells > 1 ? 'into each of ' + wells + ' vessels' : 'into the ' + esc(x.name);
    const say = 'Mix <b>' + FA(r.suspension, 'volume') + '</b> of cells with <b>' + FA(r.medium, 'volume') + '</b> of medium, then put <b>' + FA(vpw, 'volume') + '</b> ' + into + '.';
    return { label: 'Mix', big: FA(r.suspension, 'volume') + ' <small>cells + ' + FA(r.medium, 'volume') + ' medium</small>', bar: FA(r.suspension, 'volume') + ' cells', say, pic, svg: pw > 1 ? null : vesselSVG(x, v.cpw / x.area), notes,
      steps: ['The mix has ' + F(r.neededPerMl) + ' cells/mL, ' + FA(r.totalVol, 'volume') + ' in total.', pw > 1 ? 'Mix gently before every few wells so cells don’t settle.' : 'Rock it gently in a cross pattern so the cells spread evenly.', 'That is ' + F(v.cpw / x.area) + ' cells/cm² on a ' + esc(x.name) + ' (' + x.area + ' cm²' + (pw > 1 ? ' per well' : '') + ').'],
      how: how + 'Cells needed = ' + F(v.cpw) + ' × ' + wells + ' wells × ' + F(1 + (v.x || 0) / 100) + ' = ' + F(r.totalCells) + '<br>Suspension = ' + F(r.totalCells) + ' ÷ ' + F(stock) + ' cells/mL = <b>' + FA(r.suspension, 'volume') + '</b>',
      copy: strip(say) + ' (' + F(v.cpw) + ' cells per well)' };
  } },
// 6. Growth
{ id: 'growth', sec: S_CALC, grp: 'Cells', icon: 'growth', title: 'Plan by growth', short: 'How many to seed, and when cells will be overgrown.',
  intro: 'Uses the cell line’s doubling time to plan seeding and to predict when a culture fills up.',
  fields: [
    { id: 'line', t: 'sel', label: 'Cell line', def: 'hela', opts: L.CELL_LINES.map((c) => [c.id, c.name + ' · doubles in about ' + c.td + ' h']).concat([['', 'Other (type your own)']]),
      set: (v, s) => { const c = L.CELL_LINES.find((x) => x.id === v.line); if (c) { s('td', String(c.td)); s('cd', c.confl.toExponential(1).replace('e+', 'e')); } } },
    { id: 'td', t: 'num', label: 'Doubling time', fix: 'h', def: '24', half: true },
    { id: 'lag', t: 'num', label: 'Lag after seeding', fix: 'h', def: '12', half: true, hint: 'Time to attach and restart, often 12–24 h' },
    { id: 'cd', t: 'num', label: 'Cells per cm² when confluent', def: '1.2e5', hint: 'A rough typical value. Best: count a confluent well of your own cells once.' },
    { id: 'gv', t: 'sel', label: 'Plate or flask', def: '6', opts: vesselOpts },
    { id: 'gm', t: 'seg', label: 'I want to know', def: 'seeded', opts: [['seeded', 'When my cells get overgrown'], ['conf', 'How many to seed for a confluence'], ['count', 'How many to seed for a cell number']] },
    { id: 'n0', t: 'num', label: 'Cells seeded per well or vessel', def: '3e5', show: (v) => v.gm === 'seeded' },
    { id: 'pct', t: 'num', label: 'Confluence wanted', fix: '%', def: '80', half: true, show: (v) => v.gm === 'conf' },
    { id: 'tn', t: 'num', label: 'Cells wanted per well', def: '5e5', half: true, show: (v) => v.gm === 'count' },
    { id: 'days', t: 'num', label: 'Days until you use them', fix: 'days', def: '3', half: true, show: (v) => v.gm !== 'seeded' },
    { id: 'when', t: 'dt', label: 'Seeded at (or seeding at)', def: '', hint: 'Leave empty to count from now.' },
    { id: 'look', t: 'range', label: 'Look at the culture on day', def: '2', min: 0, max: 10, step: 0.25, unit: 'days' },
  ],
  compute(v) {
    const x = ves(v.gv), lag = v.lag || 0, full = x.area * v.cd, td = v.td;
    if (!(td > 0) || !(v.cd > 0)) throw new Error('Enter a doubling time and a confluent density above zero.');
    let n0, target = null, pEnd = null, hours = null;
    if (v.gm === 'seeded') { n0 = v.n0; if (!(n0 > 0)) throw new Error('Enter how many cells you seeded.'); }
    else {
      hours = v.days * 24;
      if (v.gm === 'conf') { const r = L.seedForConfluence({ area: x.area, confluentPerCm2: v.cd, pct: v.pct, hours, td, lag }); n0 = r.n0; target = r.target; pEnd = v.pct; }
      else { target = v.tn; n0 = L.seedForTarget({ target, hours, td, lag }); pEnd = 100 * target / full; }
    }
    const start = v.when ? new Date(v.when) : new Date();
    if (isNaN(start)) throw new Error('The seeding time is not a valid date.');
    const at = (h) => new Date(start.getTime() + h * 3600e3);
    const fmtT = (d) => d.toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    const hTo = (p) => L.hoursToConfluence({ n0, area: x.area, confluentPerCm2: v.cd, pct: p, td, lag });
    const confAt = (h) => Math.min(100, 100 * L.cellsAt({ n0, hours: h, td, lag }) / full);
    const p0 = 100 * n0 / full, t80 = hTo(80), t100 = hTo(100);
    const per = x.wells > 1 ? 'well' : x.name;
    const dur = (h) => h <= 0 ? 'already' : h < 48 ? F(h, 2) + ' h' : F(h / 24, 2) + ' days';
    const miles = [[50, '50 % · half covered'], [80, '80 % · time to split'], [90, '90 % · nearly full'], [100, '100 % · full, overgrows after']].map(([p, lab]) => { const h = hTo(p); return [lab, h <= 0 ? 'already' : 'after ' + dur(h), h <= 0 ? '–' : fmtT(at(h))]; });
    const notes = [];
    if (p0 >= 100) notes.push(['warn', 'This many cells already covers the whole ' + esc(per) + ': seed fewer or use a bigger vessel.']);
    else if (p0 < 5) notes.push(['warn', 'A very sparse start (under 5 %) often grows more slowly than the doubling time suggests.']);
    if (pEnd !== null && pEnd > 80) notes.push(['warn', 'Growth slows above about 80 % confluence, so real numbers may come in lower than this curve.']);
    if (pEnd !== null && p0 > pEnd) notes.push(['warn', 'There is no time for growth: you would seed more than your target.']);
    notes.push(['info', 'After 100 % the cells stop dividing and start to suffer (detaching, differentiating, acidic medium). Split or use them before then.']);
    const look = Math.max(0, v.look || 0) * 24, cLook = confAt(look);
    const tMax = Math.min(24 * 14, Math.max(48, (hours || 0) * 1.3, t100 * 1.2, look * 1.05)), xs = [], ys = [];
    for (let i = 0; i <= 90; i++) { const t = tMax * i / 90; xs.push(t); ys.push(Math.min(full, L.cellsAt({ n0, hours: t, td, lag }))); }
    const svgCurve = curveSVG({ xs, ys, yMax: full * 1.12, yLabelTop: '', hline: [full, '100 % confluent'], band: [t80, Math.max(t80, Math.min(t100, tMax)), 'split', 'bottom'],
      vline: [look, 'day ' + F(look / 24, 3)], mark: hours !== null ? [hours, Math.min(full, L.cellsAt({ n0, hours, td, lag })), 'your day'] : [Math.min(t100, tMax), full, 'confluent'],
      xTicks: (W) => { const st = tMax / 24 > (W < 480 ? 5 : 9) ? 2 : 1, a = []; for (let d = 0; d * 24 <= tMax; d += st) a.push([d * 24, d ? 'day ' + d : 'seed']); return a; } });
    const look2 = confluenceSVG(x, cLook, 'Day ' + F(look / 24, 3) + ' · ' + fmtT(at(look)));
    const table = { head: ['Stage', 'When', 'Date and time'], rows: miles };
    const how = 'Cells grow as N = N₀ × 2<sup>(t − lag) ÷ doubling time</sup>. Time to a confluence = lag + doubling time × log₂(target cells ÷ N₀). 100 % here = ' + F(full) + ' cells (' + F(v.cd) + ' cells/cm² × ' + x.area + ' cm²).';
    if (v.gm === 'seeded') {
      const say = F(n0) + ' cells start at ' + pct(p0, 2) + ' confluence. Split them by <b>' + (t80 <= 0 ? 'now' : fmtT(at(t80))) + '</b>; they are full on <b>' + (t100 <= 0 ? 'now' : fmtT(at(t100))) + '</b>.';
      return { label: 'Overgrown (100 %) in', big: (t100 <= 0 ? 'now' : esc(dur(t100))), bar: 'Full in ' + dur(t100), say, notes, svgs: [svgCurve, look2], table, how, copy: strip(say) + ' (' + (L.CELL_LINES.find((c) => c.id === v.line)?.name || 'own values') + ', doubling ' + td + ' h, lag ' + lag + ' h)' };
    }
    const say = 'Seed <b>' + F(n0) + ' cells per ' + esc(per) + '</b> to have about ' + F(target) + ' cells (' + pct(pEnd) + ' confluent) on ' + fmtT(at(hours)) + '.';
    return { label: 'Seed per ' + per, big: F(n0) + ' <small>cells</small>', say, notes, svgs: [svgCurve, look2], table,
      how: how + '<br>N₀ = ' + F(target) + ' ÷ 2<sup>(' + F(hours) + ' − ' + F(lag) + ') ÷ ' + F(td) + '</sup> = <b>' + F(n0) + '</b>',
      copy: strip(say) + ' Doubling ' + td + ' h, lag ' + lag + ' h. Full on ' + fmtT(at(t100)) + '.' };
  } },
// 7. Absorbance
{ id: 'absorb', sec: S_CALC, grp: 'Measure', icon: 'absorb', title: 'Absorbance', short: 'DNA, RNA and protein concentration and purity.',
  intro: 'Concentration from A260 or A280, with purity checks.',
  fields: [
    { id: 'am', t: 'seg', label: 'Sample', def: 'na', opts: [['na', 'DNA or RNA'], ['prot', 'Protein']] },
    { id: 'type', t: 'sel', label: 'Type', def: 'dsDNA', show: (v) => v.am === 'na', opts: [['dsDNA', 'Double-stranded DNA (50 µg/mL per A260)'], ['RNA', 'RNA (40)'], ['ssDNA', 'Single-stranded DNA (33)'], ['oligo', 'Oligo, my own factor']] },
    { id: 'af', t: 'num', label: 'µg/mL per 1.0 A260', def: '33', show: (v) => v.am === 'na' && v.type === 'oligo' },
    { id: 'a260', t: 'num', label: 'A260', def: '0.45', half: true, show: (v) => v.am === 'na' },
    { id: 'a280', t: 'num', label: 'A280', def: '0.24', half: true, show: (v) => v.am === 'na' },
    { id: 'a230', t: 'num', label: 'A230 (optional)', def: '0.21', half: true, show: (v) => v.am === 'na' },
    { id: 'a320', t: 'num', label: 'A320 background (optional)', def: '', half: true, show: (v) => v.am === 'na' },
    { id: 'len', t: 'num', label: 'Length (optional)', fix: 'bp or nt', def: '5000', show: (v) => v.am === 'na', hint: 'Gives the molar concentration too.' },
    { id: 'pm', t: 'sel', label: 'Method', def: 'eps', show: (v) => v.am === 'prot', opts: [['eps', 'I know ε and the molecular weight'], ['e1', 'I know E1% (absorbance of 10 mg/mL)'], ['wc', 'Unknown mix with some DNA (Warburg–Christian)'], ['one', 'Quick guess: A280 of 1 ≈ 1 mg/mL']] },
    { id: 'prot', t: 'sel', label: 'Protein', def: 'bsa', show: (v) => v.am === 'prot' && v.pm === 'eps', opts: L.PROTEINS.map((p) => [p.id, p.name]).concat([['', 'Other (type ε and MW)']]),
      set: (v, s) => { const p = L.PROTEINS.find((x) => x.id === v.prot); if (p) { s('eps', String(p.eps)); s('mw', String(p.mw)); } } },
    { id: 'eps', t: 'num', label: 'ε at 280 nm', fix: 'M⁻¹ cm⁻¹', def: '43824', half: true, show: (v) => v.am === 'prot' && v.pm === 'eps', hint: 'From ProtParam, or below from the sequence' },
    { id: 'mw', t: 'num', label: 'Molecular weight', fix: 'Da', def: '66430', half: true, show: (v) => v.am === 'prot' && v.pm === 'eps' },
    { id: 'W', t: 'num', label: 'Trp (W) count', def: '', half: true, show: (v) => v.am === 'prot' && v.pm === 'eps' },
    { id: 'Y', t: 'num', label: 'Tyr (Y) count', def: '', half: true, show: (v) => v.am === 'prot' && v.pm === 'eps' },
    { id: 'CC', t: 'num', label: 'Disulfide bonds', def: '', half: true, show: (v) => v.am === 'prot' && v.pm === 'eps' },
    { id: 'useEps', t: 'acts', half: true, pad: true, show: (v) => v.am === 'prot' && v.pm === 'eps', acts: [{ label: 'Use ε from these counts', alt: true, run: (raw, api) => { api.set('eps', String(L.epsFromSequence({ W: parseNum(raw.W) || 0, Y: parseNum(raw.Y) || 0, C: parseNum(raw.CC) || 0 }))); api.set('prot', ''); } }] },
    { id: 'e1', t: 'num', label: 'E1%', def: '13.7', show: (v) => v.am === 'prot' && v.pm === 'e1', hint: 'IgG ≈ 13.7' },
    { id: 'p280', t: 'num', label: 'A280', def: '0.66', half: true, show: (v) => v.am === 'prot' },
    { id: 'p260', t: 'num', label: 'A260', def: '0.30', half: true, show: (v) => v.am === 'prot' && v.pm === 'wc' },
    { id: 'dil', t: 'num', label: 'Diluted before reading', fix: '×', def: '1', half: true, hint: '1 if not diluted' },
    { id: 'path', t: 'num', label: 'Path length', fix: 'cm', def: '1', half: true, hint: 'NanoDrop already reports per 1 cm' },
  ],
  compute(v) {
    const dil = v.dil || 1, path = v.path || 1;
    if (v.am === 'na') {
      const r = L.nucleicAcid({ a260: v.a260, a280: v.a280, a230: v.a230, a320: v.a320 || 0, type: v.type, factor: v.type === 'oligo' ? v.af : undefined, dilution: dil, path, length: v.len });
      const good = v.type === 'RNA' ? [1.9, 2.15, 'about 2.0 is clean RNA'] : [1.75, 1.95, 'about 1.8 is clean DNA'];
      const meter = (lab, val, lo, hi, min, max, hint) => { const P = (x) => Math.max(0, Math.min(100, (x - min) / (max - min) * 100)); return '<div class="meter"><div class="t"><span>' + lab + ' <b>' + F(val, 3) + '</b></span><span style="color:#56707a">' + hint + '</span></div><div class="bar"><div class="ok" style="left:' + P(lo) + '%;width:' + (P(hi) - P(lo)) + '%"></div><div class="p" style="left:' + P(val) + '%"></div></div></div>'; };
      const notes = [];
      if (r.r260_280 && r.r260_280 < good[0]) notes.push(['warn', 'A260/A280 is low: possible protein or phenol contamination.']);
      if (r.r260_230 && r.r260_230 < 1.8) notes.push(['warn', 'A260/A230 is low: possible salt, guanidine or phenol carry-over.']);
      const spts = [[230, v.a230], [260, v.a260], [280, v.a280], [320, v.a320]].filter((p) => p[1] > 0 || (p[0] === 320 && p[1] === 0));
      return { label: (v.type === 'RNA' ? 'RNA' : 'DNA') + ' concentration', big: F(r.ugPerMl) + ' <small>ng/µL</small>', notes, svgs: [beamSVG(v.a260, 260)].concat(spts.length >= 2 ? [spectrumSVG(spts)] : []),
        say: r.molar ? 'That is ' + FA(r.molar, 'molar') + ' for ' + F(v.len) + (v.type === 'dsDNA' ? ' bp' : ' nt') + '.' : '',
        pic: (r.r260_280 ? meter('A260/A280', r.r260_280, good[0], good[1], 1.2, 2.4, good[2]) : '') + (r.r260_230 ? meter('A260/A230', r.r260_230, 2.0, 2.2, 0.5, 2.8, '2.0–2.2 is clean') : ''),
        how: '(A260' + (v.a320 ? ' − A320' : '') + ') × ' + r.factor + ' µg/mL × dilution ÷ path = ' + F(v.a260 - (v.a320 || 0)) + ' × ' + r.factor + ' × ' + F(dil) + ' ÷ ' + F(path) + ' = <b>' + F(r.ugPerMl) + ' µg/mL</b> (the same as ng/µL)',
        copy: v.type + ': ' + F(r.ugPerMl) + ' ng/µL' + (r.r260_280 ? ', A260/280 ' + F(r.r260_280, 3) : '') + (r.r260_230 ? ', A260/230 ' + F(r.r260_230, 3) : '') };
    }
    if (!(v.p280 > 0)) throw new Error('Enter the A280 reading.');
    let mg, how, say = '';
    if (v.pm === 'eps') {
      const r = L.proteinBeer({ a280: v.p280, eps: v.eps, mw: v.mw, path, dilution: dil });
      if (r.mgPerMl === null) throw new Error('Enter the molecular weight to get mg/mL.');
      mg = r.mgPerMl; say = 'That is ' + FA(r.molar, 'molar') + '. A 1 mg/mL solution of this protein reads ' + F(r.abs01, 3) + '.';
      how = 'c = A280 × dilution ÷ (ε × path) = ' + F(v.p280) + ' × ' + F(dil) + ' ÷ (' + F(v.eps, 6) + ' × ' + F(path) + ') = ' + FA(r.molar, 'molar') + '; × ' + F(v.mw, 6) + ' g/mol = <b>' + F(mg) + ' mg/mL</b>';
    } else if (v.pm === 'e1') {
      mg = L.proteinE1pct({ a280: v.p280, e1pct: v.e1, path, dilution: dil }).mgPerMl;
      how = 'c = A280 × 10 × dilution ÷ (E1% × path) = <b>' + F(mg) + ' mg/mL</b>';
    } else if (v.pm === 'wc') {
      mg = L.warburg({ a280: v.p280, a260: v.p260 }) * dil / path;
      say = v.p280 / v.p260 < 1 ? 'A280/A260 is below 1: lots of nucleic acid, so this is only a rough estimate.' : '';
      how = 'c ≈ (1.55 × A280 − 0.76 × A260) × dilution = <b>' + F(mg) + ' mg/mL</b>';
    } else { mg = v.p280 * dil / path; how = 'Assumes 1 mg/mL reads 1.0, which can be off by half for many proteins. Use ε when you know the protein.'; }
    return { label: 'Protein concentration', big: F(mg) + ' <small>mg/mL</small>', svgs: [beamSVG(v.p280, 280)], say, how, copy: 'Protein: ' + F(mg) + ' mg/mL (A280 ' + v.p280 + ')' };
  } },

// ---------- Experiment design ----------
{ id: 'plate', sec: S_DES, icon: 'plate', title: 'Plate map', short: 'Lay out conditions and replicates on a plate.',
  intro: 'List your conditions and replicates; get a plate layout you can paste into Excel.',
  fields: [
    { id: 'size', t: 'sel', label: 'Plate', def: '96', half: true, opts: [['6', '6-well'], ['12', '12-well'], ['24', '24-well'], ['48', '48-well'], ['96', '96-well'], ['384', '384-well']] },
    { id: 'order', t: 'sel', label: 'Layout', def: 'rows', half: true, opts: [['rows', 'Fill across rows'], ['cols', 'Fill down columns'], ['random', 'Randomised']] },
    { id: 'conds', t: 'rows', label: 'Conditions', cls: 'cdrow', cols: [{ k: 'name', t: 'txt', ph: 'Condition', head: 'Condition' }, { k: 'reps', t: 'num', ph: 'Replicates', head: 'Replicates' }],
      blank: { name: '', reps: '3' },
      def: [{ name: 'Untreated', reps: '3' }, { name: 'Vehicle (0.1 % DMSO)', reps: '3' }, { name: 'Drug 0.1 µM', reps: '3' }, { name: 'Drug 1 µM', reps: '3' }, { name: 'Drug 10 µM', reps: '3' }, { name: 'Positive control', reps: '3' }, { name: 'Blank (medium only)', reps: '3' }] },
    { id: 'edge', t: 'chk', label: 'Leave the outer wells empty', def: true, hint: 'Fill them with medium or PBS: outer wells evaporate faster (edge effect).' },
    { id: 'seed', t: 'num', label: 'Random seed', def: '1', half: true, show: (v) => v.order === 'random', hint: 'The same seed always gives the same layout.' },
    { id: 'shuf', t: 'acts', half: true, pad: true, show: (v) => v.order === 'random', acts: [{ label: 'Shuffle again', alt: true, run: (raw, api) => api.set('seed', String((parseNum(raw.seed) || 0) + 1)) }] },
  ],
  compute(v) {
    const conds = v.conds.filter((c) => c.name || c.reps).map((c, i) => ({ name: c.name || 'Condition ' + (i + 1), reps: Math.max(0, Math.round(c.reps || 0)) }));
    const map = D.plateMap({ size: Number(v.size), conditions: conds, order: v.order, skipEdge: v.edge, seed: v.seed || 1 });
    const names = conds.map((c) => c.name);
    const pic = plateHTML(map.rows, map.cols, (r, c) => {
      const w = map.grid[r][c];
      if (!w) return '<i title="' + D.wellName(r, c) + ' empty"></i>';
      if (w.edge) return '<i class="edge" title="' + D.wellName(r, c) + ' medium/PBS"></i>';
      return '<i class="on" style="background:' + PALETTE[w.cond % PALETTE.length] + ';border-color:' + PALETTE[w.cond % PALETTE.length] + '" title="' + esc(D.wellName(r, c) + ': ' + names[w.cond] + ' #' + w.rep) + '">' + (map.cols <= 12 ? w.rep : '') + '</i>';
    }) + '<div class="legend">' + conds.map((c, i) => '<span><span class="sw" style="background:' + PALETTE[i % PALETTE.length] + '"></span>' + esc(c.name) + ' ×' + c.reps + '</span>').join('') + (v.edge ? '<span><span class="sw" style="background:#e3ecea"></span>Medium/PBS</span>' : '') + '</div>';
    const notes = [];
    if (!map.fits) notes.push(['warn', 'You need ' + map.needed + ' wells but only ' + map.available + ' are free. Use a bigger plate, fewer replicates, or a second plate.']);
    if (v.order !== 'random') notes.push(['info', 'Tip: a randomised layout protects against position effects (temperature, pipetting order).']);
    return { label: 'Wells used', big: Math.min(map.needed, map.available) + ' <small>of ' + map.available + ' free wells</small>', bar: map.needed + ' wells', pic, notes,
      say: conds.length + ' conditions with ' + map.needed + ' wells in total.',
      copies: [{ label: 'Copy for Excel (plate grid)', text: D.plateToTSV(map, names) }, { label: 'Copy as CSV list', text: D.plateToCSV(map, names) }] };
  } },
{ id: 'dose', sec: S_DES, soon: true, icon: 'dose', title: 'Dose-response series', short: 'Plan doses and how to pipette them.',
  intro: 'Choose a top dose and step; get every dose, how to make them, and the solvent level.',
  fields: [
    { id: 'top', t: 'unit', us: 'molar', label: 'Highest final dose', def: '10', du: 'µM', half: true },
    { id: 'pts', t: 'num', label: 'Number of doses', def: '8', half: true },
    { id: 'step', t: 'sel', label: 'Step between doses', def: '3', half: true, opts: [['2', '2-fold'], ['3', '3-fold'], ['3.1623', 'Half-log (√10, about 3.16-fold)'], ['10', '10-fold']] },
    { id: 'stock', t: 'unit', us: 'molar', label: 'Stock concentration', def: '10', du: 'mM', half: true, hint: 'Usually in DMSO' },
    { id: 'wv', t: 'num', label: 'Final volume per well', fix: 'µL', def: '100', half: true },
    { id: 'av', t: 'num', label: 'Volume you add per well', fix: 'µL', def: '10', half: true, hint: 'Added on top of cells already in medium' },
    { id: 'sv', t: 'num', label: 'Volume per dilution tube', fix: 'µL', def: '200', half: true, hint: 'Enough for all replicates plus extra' },
  ],
  compute(v) {
    const fam = L.unitInfo(v.top_u).family;
    const topB = L.toBase(v.top, v.top_u), stB = L.toBase(v.stock, v.stock_u);
    const u = v.top_u, f = L.UNITS.molar[u];
    const r = D.doseRecipe({ top: topB / f, fold: Number(v.step), points: Math.round(v.pts), stock: stB / f, wellVol: v.wv, addVol: v.av, seriesVol: v.sv });
    const k = F(r.k, 3);
    const doses = r.doses, lo = doses[doses.length - 1];
    const xs = [], ys = [], mid = Math.sqrt(doses[0] * lo);
    for (let i = 0; i <= 80; i++) { const x = lo / 2 * (doses[0] * 2 / (lo / 2)) ** (i / 80); xs.push(x); ys.push(1 / (1 + (mid / x) ** 1.2)); }
    const notes = [];
    if (r.solventTop > 0.5) notes.push(['warn', 'The top dose has ' + pct(r.solventTop, 2) + ' solvent. Most cells tolerate up to about 0.1–0.5 % DMSO: use a stronger stock or add less.']);
    if (r.firstStock < 1) notes.push(['warn', 'Under 1 µL of stock is hard to pipette accurately: make a 10× weaker intermediate stock first.']);
    notes.push(['info', 'Give the vehicle control the same solvent level as the top dose (' + pct(r.solventTop, 2) + ').']);
    return { label: 'Doses', big: Math.round(v.pts) + ' <small>doses, ' + esc(FA(lo * f, 'molar') + ' to ' + FA(doses[0] * f, 'molar')) + '</small>', bar: Math.round(v.pts) + ' doses', notes,
      say: 'The series spans ' + F(r.logUnits, 2) + ' log units (' + F(r.span) + '-fold). Aim for the expected IC50 or EC50 to sit in the middle.',
      svg: curveSVG({ h: 200, xs, ys, logX: true, yMax: 1.05, yLabelTop: '', mark: null,
        xTicks: (W) => { const a = []; for (let e = Math.ceil(Math.log10(xs[0])); e <= Math.floor(Math.log10(xs[xs.length - 1])); e++) a.push([10 ** e, FA(10 ** e * f, 'molar', 2)]); return W < 420 ? a.filter((_, i) => i % 2 === 0) : a; },
        band: [lo, doses[0], 'your doses'] }),
      steps: ['Tube 1 (' + k + '× the top dose, ' + FA(r.topInter * f, 'molar') + '): ' + F(r.firstStock, 3) + ' µL stock + ' + F(r.firstDiluent, 3) + ' µL medium.', 'Tubes 2–' + Math.round(v.pts) + ': put ' + F(v.sv) + ' µL medium in each, then carry ' + F(r.transfer, 3) + ' µL from tube to tube, mixing each time.', 'Add ' + F(v.av) + ' µL of each tube to wells holding ' + F(v.wv - v.av) + ' µL of cells in medium.'],
      table: { head: ['Dose', 'In the well', 'In the tube (' + k + '×)'], rows: doses.map((d, i) => [i + 1, FA(d * f, 'molar'), FA(d * r.k * f, 'molar')]) },
      how: 'Each dose = top ÷ step<sup>n</sup>. Tubes are ' + k + '× because ' + F(v.av) + ' µL goes into ' + F(v.wv) + ' µL final. Carry volume = ' + F(v.sv) + ' ÷ (' + F(Number(v.step), 4) + ' − 1).',
      copies: [{ label: 'Copy dose list', text: 'dose,well_conc_' + u + ',tube_conc_' + u + '\n' + doses.map((d, i) => (i + 1) + ',' + Number(d.toPrecision(4)) + ',' + Number((d * r.k).toPrecision(4))).join('\n') }] };
  } },
{ id: 'doe', sec: S_DES, soon: true, icon: 'doe', title: 'Factorial design', short: 'Every combination of your factors, in a run order.',
  intro: 'List the factors you change and their levels; get every combination with replicates, in random order.',
  fields: [
    { id: 'fac', t: 'rows', label: 'Factors and levels', cls: 'fcrow', cols: [{ k: 'name', t: 'txt', ph: 'Factor', head: 'Factor' }, { k: 'levels', t: 'txt', ph: 'Levels, separated by commas', head: 'Levels (comma-separated)' }],
      blank: { name: '', levels: '' }, def: [{ name: 'Drug', levels: '0, 1 µM, 10 µM' }, { name: 'Time', levels: '24 h, 48 h' }, { name: 'Cell line', levels: 'HeLa, HEK293' }] },
    { id: 'reps', t: 'num', label: 'Replicates of each combination', def: '3', half: true },
    { id: 'seedd', t: 'num', label: 'Random seed', def: '1', half: true, show: (v) => v.rand },
    { id: 'rand', t: 'chk', label: 'Randomise the run order', def: true, hint: 'Spreads out drift over time or position.' },
  ],
  compute(v) {
    const factors = v.fac.filter((f) => f.name || f.levels).map((f, i) => ({ name: f.name || 'Factor ' + (i + 1), levels: String(f.levels).split(',').map((s) => s.trim()).filter(Boolean) }));
    const r = D.factorial({ factors, reps: Math.max(1, Math.round(v.reps || 1)), randomise: v.rand, seed: v.seedd || 1 });
    const notes = [];
    if (r.runs.length > 96) notes.push(['warn', r.runs.length + ' runs is more than one 96-well plate. Consider fewer levels, or a fractional design for screening.']);
    const shown = r.runs.slice(0, 60);
    return { label: 'Runs', big: r.runs.length + ' <small>runs (' + r.combos + ' combinations × ' + Math.round(v.reps || 1) + ')</small>', bar: r.runs.length + ' runs', notes,
      say: factors.map((f) => esc(f.name) + ' (' + f.levels.length + ')').join(' × ') + ' = ' + r.combos + ' combinations.',
      table: { head: ['Run', 'Combination', 'Rep'].concat(factors.map((f) => esc(f.name))), rows: shown.map((x) => [x.run, x.condition, x.rep].concat(x.levels.map(esc))) },
      after: r.runs.length > 60 ? '<p class="info">Showing the first 60 runs. Copy the CSV for all of them.</p>' : '',
      copies: [{ label: 'Copy run list (CSV)', text: D.factorialCSV(r, factors) }] };
  } },
{ id: 'power', sec: S_DES, icon: 'power', title: 'Sample size', short: 'How many replicates you need to see a difference.',
  intro: 'For comparing two groups (unpaired t-test). Use biological replicates, not repeat wells of one culture.',
  fields: [
    { id: 'pm', t: 'seg', label: 'I want to know', def: 'n', opts: [['n', 'How many replicates'], ['pw', 'The power I have']] },
    { id: 'diff', t: 'num', label: 'Smallest difference that matters', def: '20', half: true, hint: 'In your units, e.g. 20 (% of control)' },
    { id: 'sd', t: 'num', label: 'Standard deviation', def: '15', half: true, hint: 'Same units, from a pilot or past experiments' },
    { id: 'alpha', t: 'sel', label: 'Significance level α', def: '0.05', half: true, opts: [['0.05', '0.05'], ['0.01', '0.01']] },
    { id: 'pow', t: 'sel', label: 'Power wanted', def: '0.8', half: true, show: (v) => v.pm === 'n', opts: [['0.8', '80 %'], ['0.9', '90 %'], ['0.95', '95 %']] },
    { id: 'nn', t: 'num', label: 'Replicates per group', def: '4', half: true, show: (v) => v.pm === 'pw' },
  ],
  compute(v) {
    const alpha = Number(v.alpha);
    const n = v.pm === 'n' ? D.sampleSize({ diff: v.diff, sd: v.sd, alpha, power: Number(v.pow) }).n : Math.round(v.nn);
    const p = D.powerFor({ diff: v.diff, sd: v.sd, n, alpha });
    const nMax = Math.max(10, Math.ceil(n * 2)), xs = [], ys = [];
    for (let k = 2; k <= nMax; k++) { xs.push(k); ys.push(D.powerFor({ diff: v.diff, sd: v.sd, n: k, alpha })); }
    const d = v.diff / v.sd;
    const say = v.pm === 'n' ? 'Use <b>' + n + ' per group</b> for ' + aPct(Math.round(Number(v.pow) * 100)) + ' chance of detecting a difference of ' + F(v.diff) + ' when the SD is ' + F(v.sd) + '.'
      : 'With ' + n + ' per group you have about a <b>' + Math.round(p * 100) + ' %</b> chance of detecting a difference of ' + F(v.diff) + '.';
    const notes = [];
    if (d > 3) notes.push(['info', 'A very large effect (' + F(d, 2) + ' SDs): still use at least 3 biological replicates.']);
    if (v.pm === 'pw' && p < 0.8) notes.push(['warn', 'Under 80 % power: a real effect would often be missed.']);
    return { label: v.pm === 'n' ? 'Replicates per group' : 'Power', big: v.pm === 'n' ? n + ' <small>per group</small>' : Math.round(p * 100) + ' <small>%</small>', say, notes,
      svg: curveSVG({ h: 210, xs, ys, yMax: 1, yLabelTop: '100 %', hline: [0.8, '80 % power'], mark: [n, p, 'n = ' + n + ', ' + Math.round(p * 100) + ' %'],
        xTicks: (W) => { const st = Math.ceil(nMax / (W < 480 ? 5 : 10)); const a = []; for (let k = 2; k <= nMax; k += st) a.push([k, String(k)]); return a; } }),
      how: 'Effect size d = difference ÷ SD = ' + F(d, 3) + '. n = 2 × (t<sub>1−α/2</sub> + t<sub>power</sub>)² ÷ d², with t from the t-distribution (matches G*Power).',
      copy: strip(say) + ' (two-sided α = ' + alpha + ', unpaired t-test)' };
  } },
];

// ---------- Buffer helpers ----------
function recipeResult(v) {
  const rc = recipe(v.rec), fold = Number(v.fold) || rc.fold;
  const r = L.scaleRecipe({ recipe: rc, vol: v.rv, volUnit: v.rv_u, fold, pH: v.rph, tempC: isFinite(v.rt) ? v.rt : 25 });
  const V = vol(v, 'rv'), vt = FA(V, 'volume');
  const rows = r.lines.map((x) => {
    const c = x.u === 'w/v' || x.u === 'v/v' ? F(x.conc) + ' % (' + x.u + ')' : FA(x.M, 'molar');
    const amt = x.g !== undefined ? (x.mL !== undefined ? FA(x.mL / 1000, 'volume', 3) + ' <small>(' + FA(x.g, 'mass', 3) + ')</small>' : FA(x.g, 'mass', 3)) : FA(x.mL / 1000, 'volume', 3);
    return [esc(x.name) + (x.fresh ? '<small>add just before use</small>' : ''), c, amt, x.stock ? FA(x.stock.mL / 1000, 'volume', 3) + '<small>of ' + esc(x.stock.label) + '</small>' : '–'];
  });
  const solids = r.lines.filter((x) => x.g !== undefined && x.mL === undefined).map((x) => x.name);
  const liquids = r.lines.filter((x) => x.mL !== undefined).map((x) => x.name);
  const steps = [];
  if (solids.length) steps.push('Dissolve ' + esc(solids.join(', ')) + ' in about 80 % of the final volume of water.');
  if (liquids.length) steps.push('Add ' + esc(liquids.join(', ')) + '.');
  if (r.titrant) {
    const t = r.titrant, strong = t.reagent === 'HCl' ? 12.1 : 10;
    steps.push('Adjust to <b>pH ' + v.rph + '</b> with ' + t.reagent + ': expect about ' + FA(t.mol, 'volume') + ' of 1 M or ' + FA(t.mol / strong, 'volume') + ' of ' + (t.reagent === 'HCl' ? 'concentrated (37 %)' : '10 M') + ' ' + t.reagent + '. Add it slowly and stop at the pH.');
  } else if (rc.adjust) steps.push('Check the pH is ' + rc.pH + '; adjust with a little ' + rc.adjust + ' if needed.');
  else if (rc.noAdjust) steps.push(rc.noAdjust);
  steps.push('Fill up to <b>' + vt + '</b> with water.');
  if (fold > 1) steps.push('To use: dilute 1 in ' + F(fold) + ' (' + FA(1 / fold, 'volume') + ' stock + ' + FA(1 - 1 / fold, 'volume') + ' water per litre of 1×).');
  const notes = rc.notes.map((n) => ['info', esc(n)]);
  if (r.titrant && isFinite(v.rt) && Math.abs(v.rt - 22) > 4 && rc.titr.buffer === 'tris') notes.unshift(['warn', 'Tris pH changes about 0.03 per °C. Set the pH at ' + v.rt + ' °C, or at room temperature to ' + F(L.phAtTemp({ buffer: buf('tris'), pH: v.rph, useC: v.rt, setC: 22 }), 3) + ' (22 °C).']);
  const title = F(fold) + '× ' + rc.name;
  const copy = vt + ' ' + title + ': ' + r.lines.map((x) => x.name + ' ' + strip(x.g !== undefined && x.mL === undefined ? FA(x.g, 'mass', 3) : FA(x.mL / 1000, 'volume', 3))).join(', ') + (r.titrant ? '; pH ' + v.rph + ' with ' + r.titrant.reagent : '');
  return { label: 'Recipe for', big: esc(vt + ' of ' + title), small: true, bar: vt + ' ' + title, say: esc(rc.long) + '.',
    table: { head: ['Ingredient', 'Final', 'Weigh or measure', 'Or from stock'], rows }, steps, notes, after: '<p class="info">Source: ' + esc(rc.src) + '.</p>', copy };
}
function mixResult(v) {
  const rows = v.mx.filter((x) => x.name || x.stock || x.final).map((x) => ({ name: x.name, stock: x.stock, stockUnit: x.su, final: x.final, finalUnit: x.fu }));
  const r = L.mixFromStocks({ rows, vol: v.mv, volUnit: v.mv_u });
  const say = 'Add each stock below to <b>' + FA(r.water, 'volume') + '</b> of water for ' + FA(r.V, 'volume') + ' in total.';
  return { label: 'Water to add', big: FA(r.water, 'volume'), say,
    table: { head: ['Stock', 'Add', 'Dilution'], rows: r.rows.map((x, i) => [esc(x.name) + '<small>' + esc(F(rows[i].stock) + ' ' + rows[i].stockUnit + ' → ' + F(rows[i].final) + ' ' + rows[i].finalUnit) + '</small>', FA(x.vol, 'volume', 3), '1 : ' + F(x.fold, 3)]) },
    steps: ['Start with the water, then add the stocks one by one and mix.', 'Add detergents last to avoid foam; add inhibitors or DTT just before use.'],
    how: 'Each volume = final ÷ stock × total volume (C1V1 = C2V2). Water = total − all stock volumes.',
    copy: FA(r.V, 'volume') + ': ' + r.rows.map((x) => FA(x.vol, 'volume', 3) + ' ' + x.name).join(', ') + ', water ' + FA(r.water, 'volume') };
}
function designResult(v) {
  const b = buf(v.buf), useT = isFinite(v.useT) ? v.useT : 25, setT = isFinite(v.setT) ? v.setT : useT;
  const r = L.bufferRecipe({ buffer: b, pH: v.ph, conc: v.bc, concUnit: v.bc_u, vol: v.bv, volUnit: v.bv_u, tempC: useT, saltM: (v.salt || 0) / 1000, ionic: v.ionic });
  const vt = F(v.bv) + ' ' + v.bv_u;
  const steps = [];
  if (r.mix) steps.push('<b>Mix both forms:</b> ' + FA(r.mix.acidG, 'mass', 4) + ' ' + esc(b.acid.name) + (r.mix.acidMl ? ' (' + FA(r.mix.acidMl / 1000, 'volume', 3) + ')' : '') + ' + ' + FA(r.mix.baseG, 'mass', 4) + ' ' + esc(b.base.name) + ', dissolve in 80 % of ' + vt + ', check the pH, fill up.');
  if (r.titrate) {
    const strong = r.titrate.reagent === 'HCl' ? 12.1 : 10;
    steps.push('<b>Or titrate one form:</b> ' + FA(r.titrate.startG, 'mass', 4) + ' ' + esc(r.titrate.start.name) + ' in 80 % of ' + vt + ', then about ' + FA(r.titrate.mol, 'volume') + ' of 1 M ' + r.titrate.reagent + ' (' + FA(r.titrate.mol / strong, 'volume') + ' of ' + (r.titrate.reagent === 'HCl' ? 'conc.' : '10 M') + ') until the meter reads the pH, then fill up.');
  }
  const meterPH = L.phAtTemp({ buffer: b, pH: v.ph, useC: useT, setC: setT });
  if (Math.abs(setT - useT) >= 1) steps.unshift('Set the pH meter to read <b>pH ' + F(meterPH, 3) + '</b> at ' + F(setT) + ' °C; it becomes pH ' + v.ph + ' at ' + F(useT) + ' °C.');
  const notes = [];
  if (r.outOfRange) notes.push(['warn', 'pH ' + v.ph + ' is more than 1 unit from the pKa (' + r.pKa.toFixed(2) + '), so this buffer will hold its pH poorly. Try one whose range includes your pH.']);
  if (b.id === 'tris' || b.id === 'glycine') notes.push(['info', b.name + ' is very temperature-sensitive: always set its pH at the temperature you use it.']);
  const temps = [4, 20, 25, 37];
  const table = { head: ['Temperature', 'pKa', 'pH of this buffer'], rows: temps.map((t) => [t + ' °C', L.pKaAt(b, t).toFixed(2), F(L.phAtTemp({ buffer: b, pH: v.ph, useC: useT, setC: t }), 3)]) };
  const fp = r.fBase;
  const xs = [], ys = [], lo = Math.floor(r.pKa - 3), hi = Math.ceil(r.pKa + 3);
  for (let i = 0; i <= 80; i++) { const p = lo + (hi - lo) * i / 80; xs.push(p); ys.push(1 / (1 + 10 ** (r.pKa - p))); }
  return { label: 'Base form : acid form', big: F(r.ratio, 3) + ' <small>: 1</small>', bar: 'ratio ' + F(r.ratio, 3) + ' : 1',
    say: pct(100 * fp) + ' of the ' + esc(b.name) + ' is in the base form at pH ' + v.ph + ' and ' + F(useT) + ' °C.',
    svg: curveSVG({ h: 200, xs, ys, yMax: 1, yLabelTop: '100 %', band: [r.pKa - 1, r.pKa + 1, 'buffers well'], mark: [Math.max(lo, Math.min(hi, v.ph)), fp, 'pH ' + v.ph], xTicks: () => { const a = []; for (let p = lo; p <= hi; p++) a.push([p, 'pH ' + p]); return a; } }),
    steps, notes, table,
    how: 'pKa at ' + F(useT) + ' °C = ' + r.pKaT.toFixed(3) + ' (from 25 °C with the van ’t Hoff equation). ' + (v.ionic ? 'At ionic strength ' + F(r.I, 2) + ' M the apparent pKa is <b>' + r.pKa.toFixed(3) + '</b> (Davies). ' : '') + 'Ratio = 10<sup>pH − pKa</sup> = 10<sup>' + v.ph + ' − ' + r.pKa.toFixed(3) + '</sup> = <b>' + F(r.ratio, 3) + '</b>. Values: Goldberg et al. 2002.',
    copy: F(v.bc) + ' ' + v.bc_u + ' ' + b.name + ' pH ' + v.ph + ' at ' + useT + ' °C, ' + vt + ': ' + steps.map(strip).join(' ') };
}
function recipeToStocks(raw, api) {
  const rc = recipe(raw.rec), fold = Number(raw.fold) || rc.fold;
  const unitMap = { M: 'M', mM: 'mM', 'w/v': '% w/v', 'v/v': '% v/v' };
  raw.mx = rc.comps.map((c) => c.stock
    ? { name: c.stock.label, stock: String(c.stock.c), su: unitMap[c.stock.u], final: String(Number((c.c * fold).toPrecision(6))), fu: unitMap[c.u] }
    : { name: c.n + ' (type your stock)', stock: '', su: c.u === 'mM' ? 'M' : unitMap[c.u], final: String(Number((c.c * fold).toPrecision(6))), fu: unitMap[c.u] });
  raw.mv = raw.rv; raw.mv_u = raw.rv_u; raw.sname = F(fold) + '× ' + rc.name;
  api.set('mode', 'stocks'); api.rerender();
}
function saveRecipe(raw, api) {
  const name = String(raw.sname || '').trim() || 'My recipe';
  const i = store.saved.findIndex((s) => s.name === name);
  const item = { name, rows: JSON.parse(JSON.stringify(raw.mx)), vol: raw.mv, vu: raw.mv_u };
  if (i >= 0) store.saved[i] = item; else store.saved.push(item);
  raw.spick = String(i >= 0 ? i : store.saved.length - 1);
  persist(); api.rerender(); api.flash('Saved “' + name + '” in this browser.');
}
function loadRecipe(raw, api) {
  const s = store.saved[Number(raw.spick)]; if (!s) return;
  raw.mx = JSON.parse(JSON.stringify(s.rows)); raw.mv = s.vol; raw.mv_u = s.vu; raw.sname = s.name; api.rerender();
}
function deleteRecipe(raw, api) {
  const i = Number(raw.spick); if (!store.saved[i]) return;
  const n = store.saved[i].name; store.saved.splice(i, 1); raw.spick = '0'; persist(); api.rerender(); api.flash('Deleted “' + n + '”.');
}

// ---------- Form engine ----------
function defaults(tool) {
  const o = {};
  for (const f of tool.fields) {
    if (f.t === 'grp' || f.t === 'acts') continue;
    if (f.t === 'rows') o[f.id] = JSON.parse(JSON.stringify(f.def));
    else o[f.id] = f.def;
    if (f.t === 'unit') o[f.id + '_u'] = f.du;
  }
  return o;
}
function rawFor(tool) {
  const d = defaults(tool), s = store.vals[tool.id] || {};
  for (const k in d) if (k in s) d[k] = s[k];
  store.vals[tool.id] = d;
  return d;
}
function parsed(tool, raw) {
  const v = {};
  for (const f of tool.fields) {
    if (f.t === 'grp' || f.t === 'acts') continue;
    if (f.t === 'num' || f.t === 'unit') v[f.id] = parseNum(raw[f.id]);
    else if (f.t === 'rows') v[f.id] = raw[f.id].map((r) => { const o = {}; for (const c of f.cols) o[c.k] = c.t === 'num' ? parseNum(r[c.k]) : r[c.k]; return o; });
    else v[f.id] = raw[f.id];
    if (f.t === 'unit') v[f.id + '_u'] = raw[f.id + '_u'];
  }
  return v;
}
const optsOf = (f, v) => typeof f.opts === 'function' ? f.opts(v) : f.opts;
function optionsHTML(list, val) {
  let h = '', g = null;
  for (const o of list) {
    const [value, label, group] = Array.isArray(o) ? o : [o, o];
    if (group !== undefined && group !== g) { if (g !== null) h += '</optgroup>'; h += '<optgroup label="' + esc(group) + '">'; g = group; }
    h += '<option value="' + esc(value) + '"' + (String(value) === String(val) ? ' selected' : '') + '>' + esc(label) + '</option>';
  }
  return h + (g !== null ? '</optgroup>' : '');
}
function rowsHTML(f, list) {
  const tmpl = 'class="row ' + (f.cls || '') + '"';
  return list.map((r, i) => '<div ' + tmpl + '>' + f.cols.map((c) => c.t === 'sel'
    ? '<select data-r="' + f.id + '" data-i="' + i + '" data-c="' + c.k + '" aria-label="' + esc(c.head) + '">' + optionsHTML(c.opts, r[c.k]) + '</select>'
    : '<input type="text"' + (c.t === 'num' ? ' inputmode="decimal"' : '') + ' data-r="' + f.id + '" data-i="' + i + '" data-c="' + c.k + '" value="' + esc(r[c.k]) + '" placeholder="' + esc(c.ph) + '" aria-label="' + esc(c.head) + '">').join('') +
    '<button type="button" class="x" data-del="' + f.id + '" data-i="' + i + '" aria-label="Remove row">×</button></div>').join('');
}
function fieldHTML(f, raw, v) {
  const id = 'f-' + f.id;
  const wrap = (inner, lbl = true) => '<div class="fld' + (f.half ? ' half' : '') + '" data-f="' + f.id + '">' + (lbl && f.label ? '<label for="' + id + '">' + esc(f.label) + '</label>' : '') + inner + (f.hint ? '<span class="hint">' + esc(f.hint) + '</span>' : '') + '</div>';
  switch (f.t) {
    case 'grp': return '<div class="grp" data-f="' + f.id + '">' + esc(f.label) + '</div>';
    case 'num': case 'txt':
      return wrap('<div class="in"><input type="text" id="' + id + '"' + (f.t === 'num' ? ' inputmode="decimal"' : '') + ' data-k="' + f.id + '" value="' + esc(raw[f.id]) + '">' + (f.fix ? '<span class="fix">' + esc(f.fix) + '</span>' : '') + '</div>');
    case 'unit':
      return wrap('<div class="in"><input type="text" id="' + id + '" inputmode="decimal" data-k="' + f.id + '" value="' + esc(raw[f.id]) + '"><select data-k="' + f.id + '_u" aria-label="Unit">' + optionsHTML(US[f.us], raw[f.id + '_u']) + '</select></div>');
    case 'dt': return wrap('<input type="datetime-local" id="' + id + '" data-k="' + f.id + '" value="' + esc(raw[f.id]) + '">');
    case 'range': return '<div class="fld" data-f="' + f.id + '"><label for="' + id + '">' + esc(f.label) + ' <b class="rv">' + esc(raw[f.id]) + '</b> ' + esc(f.unit || '') + '</label><input type="range" id="' + id + '" data-k="' + f.id + '" min="' + f.min + '" max="' + f.max + '" step="' + f.step + '" value="' + esc(raw[f.id]) + '"></div>';
    case 'sel': return wrap('<select id="' + id + '" data-k="' + f.id + '">' + optionsHTML(optsOf(f, v), raw[f.id]) + '</select>');
    case 'seg': return '<div class="fld" data-f="' + f.id + '"><span class="lbl">' + esc(f.label) + '</span><div class="seg" role="group" aria-label="' + esc(f.label) + '">' + f.opts.map(([val, lab]) => '<button type="button" data-seg="' + f.id + '" data-v="' + val + '" aria-pressed="' + (raw[f.id] === val) + '">' + esc(lab) + '</button>').join('') + '</div></div>';
    case 'chk': return '<div class="fld" data-f="' + f.id + '"><label class="chk"><input type="checkbox" id="' + id + '" data-k="' + f.id + '"' + (raw[f.id] ? ' checked' : '') + '><span>' + esc(f.label) + '</span></label>' + (f.hint ? '<span class="hint" style="margin-left:32px">' + esc(f.hint) + '</span>' : '') + '</div>';
    case 'rows': return '<div class="fld" data-f="' + f.id + '"><span class="lbl">' + esc(f.label) + '</span><div class="rowhead row ' + (f.cls || '') + '">' + f.cols.map((c) => '<span>' + esc(c.head) + '</span>').join('') + '<span></span></div><div class="rows" data-rows="' + f.id + '">' + rowsHTML(f, raw[f.id]) + '</div><button type="button" class="add" data-add="' + f.id + '">+ Add a row</button>' + (f.hint ? '<span class="hint">' + esc(f.hint) + '</span>' : '') + '</div>';
    case 'acts': return '<div class="fld' + (f.half ? ' half' : '') + '" data-f="' + f.id + '"' + (f.pad ? ' style="padding-top:28px"' : '') + '><div class="acts">' + f.acts.map((a, i) => '<button type="button" class="btn' + (a.alt ? ' alt' : '') + '" data-act="' + f.id + '" data-i="' + i + '">' + esc(a.label) + '</button>').join('') + '</div></div>';
  }
  return '';
}

let current = null, drawFn = null, flashT = null;
const roFig = new ResizeObserver(() => { if (drawFn) drawFn(); });

function renderTool(tool) {
  const raw = rawFor(tool), v = parsed(tool, raw);
  const view = $('#view');
  view.innerHTML = '<div class="th"><div><p class="crumb">' + esc(tool.sec + (tool.grp ? ' · ' + tool.grp : '')) + '</p><h1>' + esc(tool.title) + '</h1><p class="intro">' + esc(tool.intro) + '</p></div><button type="button" class="ghost" id="reset">Reset to example</button></div>' +
    '<div class="tool"><form class="card inputs" id="form" autocomplete="off"><div class="grid">' + tool.fields.map((f) => fieldHTML(f, raw, v)).join('') + '</div><p class="info hide" id="flash" role="status"></p></form>' +
    '<section class="card result" id="result" aria-live="polite" aria-label="Result"></section></div>' +
    '<button type="button" class="rbar" id="rbar"><span></span><b></b></button>';
  current = tool;
  sync(tool, raw);
  const form = $('#form');
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', (e) => onEdit(tool, raw, e.target));
  form.addEventListener('change', (e) => onEdit(tool, raw, e.target, true));
  form.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.seg) { raw[b.dataset.seg] = b.dataset.v; for (const x of form.querySelectorAll('[data-seg="' + b.dataset.seg + '"]')) x.setAttribute('aria-pressed', x === b); sync(tool, raw); }
    else if (b.dataset.add) { const f = tool.fields.find((x) => x.id === b.dataset.add); raw[f.id].push(Object.assign({}, f.blank)); redrawRows(tool, raw, f); const ins = form.querySelectorAll('[data-rows="' + f.id + '"] .row:last-child input'); if (ins[0]) ins[0].focus(); sync(tool, raw); }
    else if (b.dataset.del) { const f = tool.fields.find((x) => x.id === b.dataset.del); raw[f.id].splice(Number(b.dataset.i), 1); redrawRows(tool, raw, f); sync(tool, raw); }
    else if (b.dataset.act) { const f = tool.fields.find((x) => x.id === b.dataset.act); f.acts[Number(b.dataset.i)].run(raw, api(tool, raw)); sync(tool, raw); }
  });
  $('#reset').addEventListener('click', () => { store.vals[tool.id] = defaults(tool); persist(); renderTool(tool); });
  $('#rbar').addEventListener('click', () => $('#result').scrollIntoView({ behavior: 'smooth', block: 'start' }));
}
function redrawRows(tool, raw, f) { $('[data-rows="' + f.id + '"]').innerHTML = rowsHTML(f, raw[f.id]); }
function api(tool, raw) {
  return {
    set(k, val) { raw[k] = val; const el = $('#form [data-k="' + k + '"]'); if (el) { if (el.type === 'checkbox') el.checked = !!val; else el.value = val; } for (const x of document.querySelectorAll('[data-seg="' + k + '"]')) x.setAttribute('aria-pressed', x.dataset.v === val); },
    rerender() { persist(); renderTool(tool); },
    flash(msg) { const el = $('#flash'); if (!el) return; el.textContent = msg; el.classList.remove('hide'); clearTimeout(flashT); flashT = setTimeout(() => el.classList.add('hide'), 3500); },
  };
}
function onEdit(tool, raw, el, changed) {
  if (el.dataset.r) { raw[el.dataset.r][Number(el.dataset.i)][el.dataset.c] = el.value; }
  else if (el.dataset.k) {
    raw[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.value;
    if (el.type === 'range') { const b = el.parentNode.querySelector('.rv'); if (b) b.textContent = el.value; }
    const f = tool.fields.find((x) => x.id === el.dataset.k);
    if (f && f.set && changed) f.set(raw, api(tool, raw).set);
  } else return;
  sync(tool, raw);
}
function sync(tool, raw) {
  const v = parsed(tool, raw);
  for (const f of tool.fields) {
    const el = $('#form [data-f="' + f.id + '"]'); if (!el) continue;
    el.classList.toggle('hide', !!f.show && !f.show(v));
    if (f.t === 'sel' && typeof f.opts === 'function') {
      const list = optsOf(f, v), sel = el.querySelector('select');
      if (!list.some((o) => String(o[0]) === String(raw[f.id]))) raw[f.id] = list.length ? String(list[0][0]) : '';
      const html = optionsHTML(list, raw[f.id]);
      if (sel.dataset.sig !== html) { sel.innerHTML = html; sel.dataset.sig = html; }
    }
  }
  persist();
  renderResult(tool, parsed(tool, raw));
}
function renderResult(tool, v) {
  const box = $('#result'), bar = $('#rbar');
  drawFn = null; roFig.disconnect();
  let r;
  try { r = tool.compute(v); }
  catch (e) { box.innerHTML = '<p class="rl">Result</p><p class="err">' + esc(e.message || 'Check the numbers above.') + '</p>'; bar.querySelector('span').textContent = 'Check your inputs'; bar.querySelector('b').textContent = ''; return; }
  let h = '<p class="rl">' + esc(r.label) + '</p><div class="big' + (r.small ? ' small' : '') + '">' + r.big + '</div>';
  if (r.say) h += '<p class="say">' + r.say + '</p>';
  if (r.pic) h += r.pic;
  const svgs = (r.svgs || []).concat(r.svg ? [r.svg] : []);
  h += svgs.map((g) => '<div class="fig" style="height:' + g.h + 'px"><svg role="img" aria-label="Picture for ' + esc(r.label) + '"></svg></div>').join('');
  if (r.steps && r.steps.length) h += '<ol>' + li(r.steps) + '</ol>';
  if (r.table) h += '<div class="tblw"><table><thead><tr>' + r.table.head.map((x, i) => '<th' + (i === 0 ? ' class="l"' : '') + '>' + x + '</th>').join('') + '</tr></thead><tbody>' + r.table.rows.map((row) => '<tr>' + row.map((c, i) => '<td' + (i === 0 ? ' class="l"' : '') + '>' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
  if (r.after) h += r.after;
  for (const [k, t] of r.notes || []) h += '<p class="' + (k === 'warn' ? 'note' : 'info') + '">' + t + '</p>';
  if (r.how) h += '<details class="how"><summary>How this is worked out</summary><div>' + r.how + '</div></details>';
  const copies = r.copies || (r.copy ? [{ label: 'Copy result', text: r.copy }] : []);
  if (copies.length) h += '<div class="copies">' + copies.map((c, i) => '<button type="button" class="copy" data-ci="' + i + '">' + esc(c.label) + '</button>').join('') + '</div>';
  box.innerHTML = h;
  for (const b of box.querySelectorAll('.copy')) b.addEventListener('click', () => {
    const t = copies[Number(b.dataset.ci)].text;
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(t).then(() => { const o = b.textContent; b.textContent = 'Copied'; setTimeout(() => { b.textContent = o; }, 1400); }).catch(() => { b.textContent = 'Copy blocked here'; });
  });
  if (svgs.length) {
    const els = [...box.querySelectorAll('.fig > svg')];
    drawFn = () => els.forEach((s, i) => { const W = s.clientWidth, H = s.clientHeight; if (W) s.innerHTML = svgs[i].draw(W, H); });
    drawFn(); els.forEach((s) => roFig.observe(s));
  }
  bar.querySelector('span').textContent = r.label;
  bar.querySelector('b').textContent = strip(r.bar || r.big);
}

// ---------- Menu, home, routing ----------
const SECTIONS = [S_CALC, S_DES];
function menuHTML() {
  let h = '<a href="#home" data-v="home">' + icon('home') + 'Home</a>';
  for (const s of SECTIONS) {
    h += '<h3>' + s + '</h3>';
    let g = null;
    for (const t of TOOLS.filter((x) => x.sec === s).sort((a, b) => !!a.soon - !!b.soon)) {
      if (t.grp && t.grp !== g) { h += '<h4>' + t.grp + '</h4>'; g = t.grp; }
      h += '<a href="#' + t.id + '" data-v="' + t.id + '">' + icon(t.icon) + esc(t.title) + (t.soon ? '<span class="tbd">In preparation</span>' : '') + '</a>';
    }
  }
  return h + '<h3>Simulator</h3><a href="#simulator" data-v="simulator">' + icon('simulator') + 'Experiment simulator<span class="tbd">In preparation</span></a>';
}
function homeHTML() {
  const card = (t) => '<a class="cardlink' + (t.soon ? ' off' : '') + '" href="#' + t.id + '" data-q="' + esc((t.title + ' ' + t.short + ' ' + (t.grp || '')).toLowerCase()) + '"><span class="ic">' + icon(t.icon, 22) + '</span><span><b>' + esc(t.title) + (t.soon ? ' <span class="tbd">In preparation</span>' : '') + '</b><span>' + esc(t.short) + '</span></span></a>';
  return '<div class="hero"><h1>Make the math part easy.</h1><p>Calculators for the bench and tools to plan experiments. Every answer shows how it was worked out, and your inputs stay in this browser. Always check results against your protocol before you use them.</p>' +
    '<input type="search" class="search" id="q" placeholder="Search, e.g. PBS, dilution, plate" aria-label="Search tools"></div>' +
    SECTIONS.map((s) => '<h2 class="sect">' + s + '<small>' + (s === S_CALC ? 'quick answers at the bench' : 'plan before you pipette') + '</small></h2><div class="cards">' + TOOLS.filter((t) => t.sec === s).sort((a, b) => !!a.soon - !!b.soon).map(card).join('') + '</div>').join('') +
    '<h2 class="sect">Simulator<small>in preparation</small></h2><div class="cards"><a class="cardlink off" href="#simulator"><span class="ic">' + icon('simulator', 22) + '</span><span><b>Experiment simulator <span class="tbd">In preparation</span></b><span>Try an experiment on screen before using real cells and reagents.</span></span></a></div>';
}
const fill = (x, what) => x ? esc(x) : '<mark class="blank">' + what + '</mark>';
function ownerHTML() {
  return '<p>' + fill(OWNER.name, 'Name') + '<br>' + fill(OWNER.street, 'Street and number') + '<br>' + fill(OWNER.city, 'Postcode and town') + '<br>' + esc(OWNER.country) + '</p>' +
    '<p>Email: ' + (OWNER.email ? '<a href="mailto:' + esc(OWNER.email) + '">' + esc(OWNER.email) + '</a>' : fill('', 'Email address')) + '</p>';
}
function impressumHTML() {
  return '<div class="legal"><p class="crumb">Legal notice</p><h1>Impressum</h1>' +
    '<h2>Provider (§ 5 DDG)</h2>' + ownerHTML() +
    '<h2>Responsible for the content (§ 18 Abs. 2 MStV)</h2><p>' + fill(OWNER.name, 'Name') + ', address as above.</p>' +
    '<h2>Use of the results</h2><p>Lab bench is a planning aid. The calculations are checked against textbook and reference values, but mistakes and rounding are always possible, and reference values (for example doubling times of cell lines, pKa values and recipe amounts) can differ from your materials. Check every result against your protocol and the product information before you use it. Use is at your own risk; no guarantee is given that the results are correct, complete or suitable for a particular purpose.</p>' +
    '<h2>Links</h2><p>Links to other websites are checked when they are added. The operators of those sites are responsible for their content.</p>' +
    '<p><a href="#privacy">Privacy</a> · <a href="#home">Back to all tools</a></p></div>';
}
function privacyHTML() {
  return '<div class="legal"><p class="crumb">Datenschutzerklärung</p><h1>Privacy</h1>' +
    '<p><b>In short:</b> Lab bench has no accounts, no cookies, no analytics and no ads, and it loads nothing from other websites. What you type stays in your browser.</p>' +
    (OWNER.name ? '<h2>Who is responsible</h2>' + ownerHTML() : '') +
    '<h2>What is stored in your browser</h2><p>Your inputs and the buffer recipes you save are kept in your browser\'s local storage on your own device, so the tools remember them next time. They are never sent to us or anyone else. This storage is strictly necessary for a function you use (§ 25 Abs. 2 Nr. 2 TDDDG), so no consent is needed. You can delete it at any time with the button below or by clearing this site\'s data in your browser.</p>' +
    '<p><button type="button" class="ghost" id="clearData">Delete my saved inputs and recipes</button></p>' +
    '<h2>Fonts and other content</h2><p>The font (Figtree) and all scripts are part of the page itself. Your browser makes no requests to Google or any other outside service.</p>' +
    (!OWNER.name ? '' : '<h2>Hosting</h2><p>When you open the website, your browser connects to the server of our hosting provider (' + fill(OWNER.host, 'Hosting provider and address') + '). To deliver the page and keep it secure, the server briefly records technical data such as your IP address, the date and time, the page requested and your browser type. This is our legitimate interest in running the site safely (Art. 6 Abs. 1 lit. f GDPR). We do not combine this data with other data. If you use the downloaded file lab-bench.html, no data is sent at all.</p>') +
    '<h2>Your rights</h2><p>You have the right to information about your data, to correction, deletion and restriction of processing, to data portability and to object to processing (Art. 15 to 21 GDPR).' + (OWNER.name ? ' Contact us at the address above.' : '') + ' You can also complain to a data protection supervisory authority, for example the one in your federal state.</p>' +
    '<p>' + (OWNER.name ? '<a href="#impressum">Impressum</a> · ' : '') + '<a href="#home">Back to all tools</a></p></div>';
}
function route() {
  const h = location.hash.slice(1) || 'home';
  const tool = TOOLS.find((t) => t.id === h);
  const view = $('#view');
  drawFn = null; roFig.disconnect();
  if (tool && tool.soon) {
    view.innerHTML = '<div class="tbdpage"><span class="pill">In preparation</span><h1>' + esc(tool.title) + '</h1><p>' + esc(tool.short) + ' This tool is being reworked and will be back soon.</p><p><a href="#home">Back to all tools</a></p></div>';
    document.title = tool.title + ' · Lab bench';
  } else if (tool) { renderTool(tool); document.title = tool.title + ' · Lab bench'; }
  else if (h === 'simulator') {
    view.innerHTML = '<div class="tbdpage"><span class="pill">In preparation</span><h1>Experiment simulator</h1><p>In preparation. The concept behind Lab Simulator is to try out an experiment on screen, before using real cells and reagents. This might help you save time and other resources.</p><p><a href="#home">Back to all tools</a></p></div>';
    document.title = 'Simulator · Lab bench';
  } else if (h === 'privacy' || h === 'impressum') {
    view.innerHTML = h === 'privacy' ? privacyHTML() : impressumHTML();
    document.title = (h === 'privacy' ? 'Privacy' : 'Impressum') + ' · Lab bench';
    const c = $('#clearData');
    if (c) c.addEventListener('click', () => { try { localStorage.removeItem(KEY); } catch (e) {} store = { vals: {}, saved: [] }; c.textContent = 'Deleted'; c.disabled = true; });
  } else {
    view.innerHTML = homeHTML(); document.title = 'Lab bench · lab calculators and experiment design';
    const q = $('#q');
    q.addEventListener('input', () => { const s = q.value.trim().toLowerCase(); for (const c of view.querySelectorAll('.cardlink[data-q]')) c.classList.toggle('hide', !!s && !c.dataset.q.includes(s)); });
  }
  for (const a of document.querySelectorAll('.menu a')) { if (a.dataset.v === (tool ? tool.id : h === 'simulator' ? 'simulator' : h === 'privacy' || h === 'impressum' ? '' : 'home')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
  $('.app').classList.remove('open');
  window.scrollTo(0, 0);
}
$('#menu').innerHTML = menuHTML();
if (!OWNER.name) { const imp = $('.foot a[href="#impressum"]'); if (imp) imp.nextSibling.remove(), imp.remove(); }
$('#menubtn').addEventListener('click', () => $('.app').classList.toggle('open'));
$('.scrim').addEventListener('click', () => $('.app').classList.remove('open'));
window.addEventListener('hashchange', route);
route();
}
