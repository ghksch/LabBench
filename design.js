/*
 * LabDesign: experiment-design logic (plate maps, dose-response series,
 * factorial designs, sample size). Pure functions, no page code.
 * Browser: window.LabDesign. Node: require('./design.js').
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LabDesign = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  function need(cond, msg) { if (!cond) throw new Error(msg); }
  const pos = (x) => typeof x === 'number' && isFinite(x) && x > 0;

  // Seeded random numbers (Park–Miller), so a layout can be reproduced from its seed.
  function rng(seed) {
    let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  }
  function shuffle(arr, seed) {
    const a = arr.slice(), r = rng(seed);
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // ---------- Plate maps ----------
  const PLATES = {
    6: { rows: 2, cols: 3 }, 12: { rows: 3, cols: 4 }, 24: { rows: 4, cols: 6 },
    48: { rows: 6, cols: 8 }, 96: { rows: 8, cols: 12 }, 384: { rows: 16, cols: 24 },
  };
  const rowName = (i) => String.fromCharCode(65 + i);
  const wellName = (r, c) => rowName(r) + (c + 1);

  // conditions: [{name, reps}] in the order they should appear.
  // order: 'rows' (fill across), 'cols' (fill down) or 'random'.
  // skipEdge: leave the outer ring empty (fill it with medium/PBS against edge effects).
  function plateMap({ size = 96, conditions, order = 'rows', skipEdge = false, seed = 1 }) {
    const P = PLATES[size];
    need(P, 'Choose a plate size.');
    need(conditions.length > 0, 'Add at least one condition.');
    const usable = [];
    const inner = (r, c) => !skipEdge || (r > 0 && c > 0 && r < P.rows - 1 && c < P.cols - 1);
    if (order === 'cols') { for (let c = 0; c < P.cols; c++) for (let r = 0; r < P.rows; r++) if (inner(r, c)) usable.push([r, c]); }
    else { for (let r = 0; r < P.rows; r++) for (let c = 0; c < P.cols; c++) if (inner(r, c)) usable.push([r, c]); }
    const samples = [];
    conditions.forEach((cond, ci) => { for (let k = 0; k < cond.reps; k++) samples.push({ cond: ci, rep: k + 1 }); });
    const needed = samples.length;
    const placed = order === 'random' ? shuffle(samples, seed) : samples;
    const grid = Array.from({ length: P.rows }, () => Array(P.cols).fill(null));
    const n = Math.min(placed.length, usable.length);
    for (let i = 0; i < n; i++) { const [r, c] = usable[i]; grid[r][c] = placed[i]; }
    if (skipEdge) for (let r = 0; r < P.rows; r++) for (let c = 0; c < P.cols; c++) if (!inner(r, c)) grid[r][c] = { edge: true };
    return { grid, rows: P.rows, cols: P.cols, needed, available: usable.length, fits: needed <= usable.length };
  }

  // Plate map as tab-separated grid (pastes into Excel as a plate) and as a long CSV list.
  function plateToTSV(map, names) {
    const head = [''].concat(Array.from({ length: map.cols }, (_, c) => String(c + 1)));
    const body = map.grid.map((row, r) => [rowName(r)].concat(row.map((w) => !w ? '' : w.edge ? 'edge (medium)' : names[w.cond] + ' #' + w.rep)));
    return [head].concat(body).map((r) => r.join('\t')).join('\n');
  }
  function plateToCSV(map, names) {
    const lines = ['well,condition,replicate'];
    map.grid.forEach((row, r) => row.forEach((w, c) => { if (w && !w.edge) lines.push(wellName(r, c) + ',' + csvCell(names[w.cond]) + ',' + w.rep); }));
    return lines.join('\n');
  }
  const csvCell = (s) => /[",\n]/.test(s) ? '"' + String(s).replace(/"/g, '""') + '"' : String(s);

  // ---------- Dose-response series ----------
  // top: highest final concentration; fold: step between points (√10 ≈ 3.16 for half-log).
  function doseSeries({ top, fold, points, vehicle = true }) {
    need(pos(top), 'Enter the highest concentration.');
    need(pos(fold) && fold > 1, 'The step between doses must be bigger than 1 (for example 3).');
    need(Number.isInteger(points) && points >= 2 && points <= 24, 'Choose between 2 and 24 doses.');
    const doses = Array.from({ length: points }, (_, i) => top / fold ** i);
    return { doses, span: fold ** (points - 1), logUnits: Math.log10(fold ** (points - 1)), vehicle };
  }
  // How to make each dose: an intermediate (k×) serial series in medium, then add `add` of it to `inWell` in the well.
  // stock: compound stock concentration (same unit as top); solventPct: % solvent (e.g. DMSO) in the stock = 100.
  function doseRecipe({ top, fold, points, stock, wellVol, addVol, seriesVol }) {
    const s = doseSeries({ top, fold, points });
    need(pos(stock) && pos(wellVol) && pos(addVol) && pos(seriesVol), 'Enter stock, well volume, added volume and series volume.');
    need(addVol < wellVol, 'The volume you add must be smaller than the final well volume.');
    const k = wellVol / addVol;                 // intermediate is k× the final dose
    const topInter = top * k;
    need(topInter <= stock, 'Your stock is too weak for this top dose: the intermediate would need ' + topInter + ' but the stock is ' + stock + '.');
    const transfer = seriesVol / (fold - 1) ;   // as in a serial dilution, each tube keeps seriesVol
    const firstStock = (topInter / stock) * (seriesVol + transfer); // stock into the first tube
    const solventTop = (100 * top) / stock;     // % solvent in the top well if stock is pure solvent
    return { ...s, k, topInter, transfer, firstStock, firstDiluent: seriesVol + transfer - firstStock, solventTop };
  }

  // ---------- Factorial designs ----------
  // factors: [{name, levels:[...]}]; returns every combination, replicated and optionally randomised.
  function factorial({ factors, reps = 1, randomise = true, seed = 1 }) {
    need(factors.length > 0, 'Add at least one factor.');
    factors.forEach((f) => need(f.levels.length >= 1, (f.name || 'A factor') + ' needs at least one level.'));
    let combos = [[]];
    for (const f of factors) combos = combos.flatMap((c) => f.levels.map((l) => c.concat([l])));
    let runs = [];
    combos.forEach((c, i) => { for (let r = 1; r <= reps; r++) runs.push({ condition: i + 1, rep: r, levels: c }); });
    if (randomise) runs = shuffle(runs, seed);
    runs.forEach((r, i) => { r.run = i + 1; });
    return { combos: combos.length, runs };
  }
  function factorialCSV(res, factors) {
    const head = ['run', 'condition', 'replicate'].concat(factors.map((f) => csvCell(f.name)));
    return [head.join(',')].concat(res.runs.map((r) => [r.run, r.condition, r.rep].concat(r.levels.map(csvCell)).join(','))).join('\n');
  }

  // ---------- Sample size ----------
  // Inverse standard normal (Acklam's algorithm, error < 1.2e-9).
  function qnorm(p) {
    need(p > 0 && p < 1, 'Probability must be between 0 and 1.');
    const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
    const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
    const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
    const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
    const pl = 0.02425;
    if (p < pl) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    if (p > 1 - pl) return -qnorm(1 - p);
    const q = p - 0.5, r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  }
  const pnorm = (x) => 0.5 * (1 + erf(x / Math.SQRT2));
  function erf(x) { // Abramowitz–Stegun 7.1.26
    const s = Math.sign(x); x = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * x);
    const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return s * y;
  }
  // Student t quantile from the normal one (Cornish–Fisher expansion; good for df ≥ 5).
  function qt(p, df) {
    const z = qnorm(p), z3 = z ** 3, z5 = z ** 5, z7 = z ** 7;
    return z + (z3 + z) / (4 * df) + (5 * z5 + 16 * z3 + 3 * z) / (96 * df * df) + (3 * z7 + 19 * z5 + 17 * z3 - 15 * z) / (384 * df ** 3);
  }
  // Two-group comparison (unpaired t-test): n per group.
  // n = 2·((t₁₋α/₂ + t_power) / d)², iterated because t depends on df = 2n − 2.
  // Matches G*Power for the usual cases (d = 1 → 17, d = 0.5 → 64 at 80 % power).
  function sampleSize({ diff, sd, alpha = 0.05, power = 0.8, sides = 2 }) {
    need(pos(diff) && pos(sd), 'Enter the difference you want to detect and the standard deviation.');
    need(alpha > 0 && alpha < 0.5 && power > 0.5 && power < 1, 'Alpha must be below 0.5 and power between 0.5 and 1.');
    const d = diff / sd;
    let n = (2 * (qnorm(1 - alpha / sides) + qnorm(power)) ** 2) / (d * d);
    for (let i = 0; i < 30; i++) {
      const df = Math.max(2 * Math.max(n, 3) - 2, 4);
      n = (2 * (qt(1 - alpha / sides, df) + qt(power, df)) ** 2) / (d * d);
    }
    return { n: Math.max(2, Math.ceil(n - 1e-9)), exact: n, effect: d };
  }
  // Power you have with n per group.
  function powerFor({ diff, sd, n, alpha = 0.05, sides = 2 }) {
    need(pos(diff) && pos(sd) && pos(n) && n >= 2, 'Enter the difference, standard deviation and n (2 or more).');
    const d = diff / sd, df = Math.max(2 * n - 2, 2);
    return pnorm(d * Math.sqrt(n / 2) - qt(1 - alpha / sides, df));
  }

  return { rng, shuffle, PLATES, rowName, wellName, plateMap, plateToTSV, plateToCSV, doseSeries, doseRecipe, factorial, factorialCSV, qnorm, pnorm, qt, sampleSize, powerFor };
});
