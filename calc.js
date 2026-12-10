/*
 * LabCalc: the calculation logic for the lab calculator.
 * Pure functions only (no page code), so this file can move as-is into a
 * future app or repository. Works in the browser (window.LabCalc) and in
 * Node (require('./calc.js')).
 *
 * Base units used inside every function:
 *   amount concentration  mol/L (M)
 *   mass concentration    g/L  (= mg/mL)
 *   volume                L
 *   mass                  g
 *   time                  hours
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LabCalc = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- Units ----------
  const UNITS = {
    molar: { M: 1, mM: 1e-3, 'µM': 1e-6, nM: 1e-9, pM: 1e-12 },
    massConc: { 'mg/mL': 1, 'g/L': 1, 'µg/mL': 1e-3, 'ng/µL': 1e-3, 'µg/µL': 1, 'ng/mL': 1e-6, '% w/v': 10 },
    fold: { '×': 1 },
    volume: { L: 1, mL: 1e-3, 'µL': 1e-6 },
    mass: { kg: 1e3, g: 1, mg: 1e-3, 'µg': 1e-6, ng: 1e-9 },
  };

  function unitInfo(u) {
    for (const fam of ['molar', 'massConc', 'fold', 'volume', 'mass']) {
      if (u in UNITS[fam]) return { family: fam, factor: UNITS[fam][u] };
    }
    throw new Error('Unknown unit: ' + u);
  }
  const toBase = (v, u) => v * unitInfo(u).factor;
  const fromBase = (v, u) => v / unitInfo(u).factor;

  // Pick the unit that shows a value between 1 and 1000 where possible.
  const LADDERS = {
    molar: ['M', 'mM', 'µM', 'nM', 'pM'],
    massConc: ['mg/mL', 'µg/mL', 'ng/mL'],
    volume: ['L', 'mL', 'µL'],
    mass: ['kg', 'g', 'mg', 'µg', 'ng'],
  };
  function autoUnit(base, family) {
    const lad = LADDERS[family];
    if (!isFinite(base) || base === 0) return { value: base, unit: lad[1] || lad[0] };
    for (const u of lad) {
      const v = Math.abs(base) / UNITS[family][u];
      if (v >= 1 && v < 1000) return { value: base / UNITS[family][u], unit: u };
    }
    const last = Math.abs(base) >= UNITS[family][lad[0]] ? lad[0] : lad[lad.length - 1];
    return { value: base / UNITS[family][last], unit: last };
  }

  // Round to significant figures, then print without scientific notation for normal ranges.
  function fmt(x, sig = 3) {
    if (x === null || x === undefined || !isFinite(x)) return '–';
    if (x === 0) return '0';
    const a = Math.abs(x);
    if (a >= 1e6 || a < 1e-4) {
      const e = Math.floor(Math.log10(a));
      const m = x / 10 ** e;
      return Number(m.toPrecision(sig)) + ' × 10' + sup(e);
    }
    const r = Number(x.toPrecision(sig));
    return r.toLocaleString('en-US', { maximumFractionDigits: 10 });
  }
  function sup(n) {
    const m = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
    return String(n).split('').map((c) => m[c]).join('');
  }
  const fmtAuto = (base, family, sig = 3) => {
    const a = autoUnit(base, family);
    return fmt(a.value, sig) + ' ' + a.unit;
  };

  function need(cond, msg) { if (!cond) throw new Error(msg); }
  const pos = (x) => typeof x === 'number' && isFinite(x) && x > 0;

  // ---------- 1. Molarity and mass ----------
  // mass (g) = concentration (mol/L) × volume (L) × MW (g/mol) ÷ purity
  function massToWeigh({ conc, concUnit = 'M', vol, volUnit = 'L', mw, purity = 100 }) {
    need(pos(conc) && pos(vol) && pos(mw), 'Enter a concentration, volume and molecular weight above zero.');
    need(pos(purity) && purity <= 100, 'Purity must be between 0 and 100 %.');
    const M = toBase(conc, concUnit), L = toBase(vol, volUnit);
    const mol = M * L;
    return { grams: (mol * mw) / (purity / 100), mol };
  }
  // concentration (mol/L) = mass (g) ÷ MW ÷ volume (L)
  function molarityFromMass({ mass, massUnit = 'g', vol, volUnit = 'L', mw, purity = 100 }) {
    need(pos(mass) && pos(vol) && pos(mw), 'Enter a mass, volume and molecular weight above zero.');
    const g = toBase(mass, massUnit) * (purity / 100);
    return { molar: g / mw / toBase(vol, volUnit), mol: g / mw };
  }

  // ---------- 2. Dilution C1V1 = C2V2 ----------
  // Give three of c1, v1, c2, v2 (each {value, unit}); the missing one is solved.
  function dilution({ c1, v1, c2, v2, solve }) {
    const conc = [c1, c2].filter((c) => solve !== (c === c1 ? 'c1' : 'c2'));
    const fams = conc.map((c) => unitInfo(c.unit).family);
    need(fams.length < 2 || fams[0] === fams[1], 'Stock and final concentration must both be molar, both mass/volume, or both ×.');
    const b = (q) => toBase(q.value, q.unit);
    let out;
    if (solve === 'v1') { need(b(c2) <= b(c1), 'The final concentration is higher than the stock. Use a stronger stock.'); out = (b(c2) * b(v2)) / b(c1); }
    else if (solve === 'c1') out = (b(c2) * b(v2)) / b(v1);
    else if (solve === 'c2') out = (b(c1) * b(v1)) / b(v2);
    else if (solve === 'v2') { out = (b(c1) * b(v1)) / b(c2); need(out >= b(v1), 'The final concentration is higher than the stock.'); }
    else throw new Error('Choose what to solve for.');
    need(isFinite(out) && out > 0, 'Fill in the three known values with numbers above zero.');
    const res = { base: out };
    if (solve === 'v1') res.diluent = b(v2) - out; // L of buffer/medium to add
    if (solve === 'v2') res.diluent = out - b(v1);
    return res;
  }

  // ---------- 3. Serial dilution ----------
  // Each tube gets `volPerTube` of diluent; you move volPerTube/(D−1) forward,
  // so every tube ends holding volPerTube (the last tube keeps the extra
  // unless you discard it).
  function serialDilution({ c0, factor, steps, volPerTube }) {
    need(pos(c0), 'Enter a starting concentration.');
    need(pos(factor) && factor > 1, 'The dilution factor must be bigger than 1 (for example 2 or 10).');
    need(Number.isInteger(steps) && steps >= 1 && steps <= 24, 'Choose between 1 and 24 tubes.');
    need(pos(volPerTube), 'Enter the volume you want in each tube.');
    const transfer = volPerTube / (factor - 1);
    const tubes = [];
    for (let i = 1; i <= steps; i++) tubes.push({ n: i, conc: c0 / factor ** i, fold: factor ** i });
    return { transfer, diluent: volPerTube, tubes, totalDiluent: volPerTube * steps };
  }

  // ---------- 4. Cell counting and seeding ----------
  // Neubauer haemocytometer: one large square holds 0.1 µL, so ×10⁴ gives cells/mL.
  function hemocytometer({ avgPerSquare, dilution = 1 }) {
    need(pos(avgPerSquare), 'Enter the average number of cells per large square.');
    need(pos(dilution), 'The dilution factor must be 1 or more (2 for a 1:1 mix with trypan blue).');
    return avgPerSquare * dilution * 1e4;
  }
  function viability(live, dead) {
    need(live >= 0 && dead >= 0 && live + dead > 0, 'Enter live and dead counts.');
    return (100 * live) / (live + dead);
  }
  // stockPerMl: cells/mL in your tube; cellsPerWell; volPerWell in L; extraPct: overage for pipetting loss.
  function seeding({ stockPerMl, cellsPerWell, volPerWell, wells, extraPct = 10 }) {
    need(pos(stockPerMl), 'Enter your cell count (cells per mL).');
    need(pos(cellsPerWell) && pos(volPerWell) && pos(wells), 'Enter cells per well, volume per well and number of wells.');
    const f = 1 + extraPct / 100;
    const totalVol = volPerWell * wells * f;              // L
    const totalCells = cellsPerWell * wells * f;
    const neededPerMl = cellsPerWell / (volPerWell * 1000);
    const suspension = totalCells / (stockPerMl * 1000);  // L of cell suspension
    const ok = suspension <= totalVol;
    return { neededPerMl, totalVol, totalCells, suspension, medium: Math.max(0, totalVol - suspension), ok };
  }

  // Common vessels: growth area (cm²) and typical medium volume (mL).
  // Areas and medium from Thermo Fisher "Useful numbers for cell culture".
  const VESSELS = [
    { id: '96', name: '96-well plate', area: 0.32, mediumMl: 0.1, wells: 96 },
    { id: '48', name: '48-well plate', area: 1.1, mediumMl: 0.3, wells: 48 },
    { id: '24', name: '24-well plate', area: 1.9, mediumMl: 0.5, wells: 24 },
    { id: '12', name: '12-well plate', area: 3.5, mediumMl: 1, wells: 12 },
    { id: '6', name: '6-well plate', area: 9.6, mediumMl: 2, wells: 6 },
    { id: 'd35', name: '35 mm dish', area: 8.8, mediumMl: 2, wells: 1 },
    { id: 'd60', name: '60 mm dish', area: 21.5, mediumMl: 5, wells: 1 },
    { id: 'd100', name: '100 mm dish', area: 56.7, mediumMl: 10, wells: 1 },
    { id: 't25', name: 'T-25 flask', area: 25, mediumMl: 5, wells: 1 },
    { id: 't75', name: 'T-75 flask', area: 75, mediumMl: 12, wells: 1 },
    { id: 't175', name: 'T-175 flask', area: 175, mediumMl: 35, wells: 1 },
  ];

  // ---------- 5. Growth-based seeding ----------
  // Typical doubling times (h) and rough confluent density (cells/cm²).
  // These vary with medium, serum, passage and lab: always replace with your own.
  const CELL_LINES = [
    { id: 'hela', name: 'HeLa', td: 24, confl: 1.2e5 },
    { id: 'hek293', name: 'HEK293', td: 30, confl: 2.0e5 },
    { id: 'hek293t', name: 'HEK293T', td: 24, confl: 2.0e5 },
    { id: 'chok1', name: 'CHO-K1', td: 16, confl: 1.5e5 },
    { id: 'a549', name: 'A549', td: 22, confl: 1.2e5 },
    { id: 'mcf7', name: 'MCF-7', td: 36, confl: 1.5e5 },
    { id: 'hepg2', name: 'HepG2', td: 48, confl: 2.0e5 },
    { id: 'hct116', name: 'HCT116', td: 20, confl: 2.0e5 },
    { id: 'u2os', name: 'U2OS', td: 30, confl: 1.0e5 },
    { id: 'nih3t3', name: 'NIH/3T3', td: 20, confl: 5.0e4 },
    { id: 'vero', name: 'Vero', td: 24, confl: 1.0e5 },
    { id: 'shsy5y', name: 'SH-SY5Y', td: 48, confl: 1.5e5 },
    { id: 'caco2', name: 'Caco-2', td: 60, confl: 2.0e5 },
  ];

  // Exponential growth after a lag: N(t) = N0 × 2^((t − lag) / Td)
  function cellsAt({ n0, hours, td, lag = 0 }) {
    need(pos(n0) && pos(td) && hours >= 0 && lag >= 0, 'Enter a start count, a doubling time and the time.');
    return n0 * 2 ** (Math.max(0, hours - lag) / td);
  }
  // Inverse: how many to seed so you reach `target` cells after `hours`.
  function seedForTarget({ target, hours, td, lag = 0 }) {
    need(pos(target) && pos(td) && hours >= 0 && lag >= 0, 'Enter a target, a doubling time and the time.');
    return target / 2 ** (Math.max(0, hours - lag) / td);
  }
  // Plan by confluence: target % of a vessel area after `hours`.
  function seedForConfluence({ area, confluentPerCm2, pct, hours, td, lag = 0 }) {
    need(pos(area) && pos(confluentPerCm2), 'Enter the growth area and confluent density.');
    need(pos(pct) && pct <= 100, 'Target confluence must be between 1 and 100 %.');
    const target = area * confluentPerCm2 * (pct / 100);
    const n0 = seedForTarget({ target, hours, td, lag });
    return { target, n0, perCm2: n0 / area, startPct: (100 * n0) / (area * confluentPerCm2) };
  }
  // Hours until a culture reaches `pct` confluence from n0.
  function hoursToConfluence({ n0, area, confluentPerCm2, pct = 100, td, lag = 0 }) {
    const target = area * confluentPerCm2 * (pct / 100);
    if (n0 >= target) return 0;
    return lag + td * Math.log2(target / n0);
  }

  // ---------- 6. Buffers (Henderson–Hasselbalch) ----------
  // pKa at 25 °C, temperature change of pKa per °C, molar masses (g/mol)
  // of the acid form (HA) and base form (A⁻) as usually bought.
  const BUFFERS = [
    { id: 'acetate', name: 'Acetate', pKa: 4.76, dT: 0.0002,
      acid: { name: 'Acetic acid (glacial, liquid)', mw: 60.05, density: 1.049 }, base: { name: 'Sodium acetate trihydrate', mw: 136.08 } },
    { id: 'mes', name: 'MES', pKa: 6.15, dT: -0.011,
      acid: { name: 'MES free acid (monohydrate)', mw: 213.25 }, base: { name: 'MES sodium salt', mw: 217.22 }, titrate: 'NaOH' },
    { id: 'pipes', name: 'PIPES', pKa: 6.76, dT: -0.0085,
      acid: { name: 'PIPES free acid', mw: 302.37 }, base: { name: 'PIPES sesquisodium salt', mw: 335.33 }, titrate: 'NaOH' },
    { id: 'mops', name: 'MOPS', pKa: 7.20, dT: -0.013,
      acid: { name: 'MOPS free acid', mw: 209.26 }, base: { name: 'MOPS sodium salt', mw: 231.25 }, titrate: 'NaOH' },
    { id: 'phosphate', name: 'Sodium phosphate', pKa: 7.20, dT: -0.0028,
      acid: { name: 'NaH₂PO₄ · H₂O (monobasic)', mw: 137.99 }, base: { name: 'Na₂HPO₄ (dibasic, anhydrous)', mw: 141.96 } },
    { id: 'hepes', name: 'HEPES', pKa: 7.48, dT: -0.014,
      acid: { name: 'HEPES free acid', mw: 238.30 }, base: { name: 'HEPES sodium salt', mw: 260.29 }, titrate: 'NaOH' },
    { id: 'tris', name: 'Tris', pKa: 8.06, dT: -0.028,
      acid: { name: 'Tris-HCl', mw: 157.60 }, base: { name: 'Tris base', mw: 121.14 }, titrate: 'HCl' },
    { id: 'bicine', name: 'Bicine', pKa: 8.26, dT: -0.018,
      acid: { name: 'Bicine free acid', mw: 163.17 }, base: { name: 'Bicine sodium salt', mw: 185.15 }, titrate: 'NaOH' },
  ];

  const pKaAt = (b, tempC = 25) => b.pKa + (b.dT || 0) * (tempC - 25);

  // ratio [A⁻]/[HA] = 10^(pH − pKa)
  function hh({ pH, pKa, total }) {
    need(isFinite(pH) && isFinite(pKa), 'Enter a target pH.');
    const ratio = 10 ** (pH - pKa);
    const fBase = ratio / (1 + ratio);
    return { ratio, fBase, fAcid: 1 - fBase, base: total * fBase, acid: total * (1 - fBase) };
  }
  // pH from a known ratio (or amounts) of base and acid forms.
  const phFromRatio = ({ pKa, base, acid }) => pKa + Math.log10(base / acid);

  function bufferRecipe({ buffer, pH, conc, concUnit = 'M', vol, volUnit = 'L', tempC = 25 }) {
    need(pos(conc) && pos(vol), 'Enter the buffer concentration and volume.');
    const pKa = pKaAt(buffer, tempC);
    const total = toBase(conc, concUnit), L = toBase(vol, volUnit);
    const r = hh({ pH, pKa, total });
    const molBase = r.base * L, molAcid = r.acid * L;
    const res = {
      pKa, ratio: r.ratio, fBase: r.fBase, fAcid: r.fAcid,
      baseM: r.base, acidM: r.acid,
      mix: { acidG: molAcid * buffer.acid.mw, baseG: molBase * buffer.base.mw },
      outOfRange: Math.abs(pH - pKa) > 1,
    };
    if (buffer.acid.density) res.mix.acidMl = res.mix.acidG / buffer.acid.density;
    // Single-form route: weigh one form, then titrate with strong acid/base.
    if (buffer.titrate === 'NaOH') res.titrate = { start: buffer.acid, startG: total * L * buffer.acid.mw, reagent: 'NaOH', mol: molBase };
    if (buffer.titrate === 'HCl') res.titrate = { start: buffer.base, startG: total * L * buffer.base.mw, reagent: 'HCl', mol: molAcid };
    return res;
  }

  // ---------- 7. Absorbance ----------
  // Standard conversion factors (µg/mL per 1.0 A260 in a 1 cm path).
  const NA_FACTORS = { dsDNA: 50, ssDNA: 33, RNA: 40, oligo: 33 };

  function nucleicAcid({ a260, a280, a230, a320 = 0, type = 'dsDNA', factor, dilution = 1, path = 1, length }) {
    need(isFinite(a260) && a260 > 0, 'Enter the A260 reading.');
    need(pos(path) && pos(dilution), 'Path length and dilution must be above zero.');
    const f = factor || NA_FACTORS[type];
    const a = a260 - (a320 || 0);
    const ugPerMl = (a * f * dilution) / path;
    const out = { ugPerMl, factor: f };
    if (pos(a280)) out.r260_280 = a / (a280 - (a320 || 0));
    if (pos(a230)) out.r260_230 = a / (a230 - (a320 || 0));
    if (pos(length)) {
      out.mw = nucleicMW(type, length);
      out.molar = ugPerMl / 1000 / out.mw; // (g/L) / (g/mol)
    }
    return out;
  }
  // NEB formulas for average molecular weight.
  function nucleicMW(type, length) {
    if (type === 'dsDNA') return length * 617.96 + 36.04;
    if (type === 'RNA') return length * 320.5 + 159.0;
    return length * 308.97 + 18.02; // ssDNA / oligo
  }

  // Beer–Lambert: A = ε × c × l  →  c (M) = A ÷ (ε × l)
  function proteinBeer({ a280, eps, mw, path = 1, dilution = 1 }) {
    need(isFinite(a280) && a280 > 0, 'Enter the A280 reading.');
    need(pos(eps), 'Enter the extinction coefficient (M⁻¹ cm⁻¹).');
    const molar = (a280 * dilution) / (eps * path);
    return { molar, mgPerMl: pos(mw) ? molar * mw : null, abs01: pos(mw) ? eps / mw : null };
  }
  // E1% = absorbance of a 1 % (10 mg/mL) solution in 1 cm.
  function proteinE1pct({ a280, e1pct, path = 1, dilution = 1 }) {
    need(pos(e1pct), 'Enter E1%.');
    return { mgPerMl: (a280 * dilution * 10) / (e1pct * path) };
  }
  // Pace et al. 1995: ε280 = 5500·Trp + 1490·Tyr + 125·cystine (S–S bonds)
  const epsFromSequence = ({ W = 0, Y = 0, C = 0 }) => 5500 * W + 1490 * Y + 125 * C;
  // Warburg–Christian style estimate when nucleic acid is present (mg/mL).
  const warburg = ({ a280, a260 }) => 1.55 * a280 - 0.76 * a260;

  const PROTEINS = [
    { id: 'bsa', name: 'BSA', eps: 43824, mw: 66430 },
    { id: 'igg', name: 'IgG (human, typical)', eps: 210000, mw: 150000 },
    { id: 'lys', name: 'Lysozyme (hen egg)', eps: 37970, mw: 14313 },
    { id: 'egfp', name: 'EGFP', eps: 22015, mw: 26940 },
  ];

  // Common reagents and their molar masses (g/mol), as usually supplied.
  const REAGENTS = [
    ['NaCl', 58.44], ['KCl', 74.55], ['MgCl₂ · 6H₂O', 203.30], ['CaCl₂ · 2H₂O', 147.01],
    ['Tris base', 121.14], ['Tris-HCl', 157.60], ['HEPES', 238.30], ['MOPS', 209.26],
    ['EDTA disodium · 2H₂O', 372.24], ['EGTA', 380.35], ['Glucose', 180.16], ['Sucrose', 342.30],
    ['Glycine', 75.07], ['SDS', 288.38], ['DTT', 154.25], ['Imidazole', 68.08],
    ['NaOH', 40.00], ['Na₂HPO₄', 141.96], ['NaH₂PO₄ · H₂O', 137.99], ['KH₂PO₄', 136.09],
    ['(NH₄)₂SO₄', 132.14], ['Sodium acetate · 3H₂O', 136.08], ['Urea', 60.06], ['Guanidine HCl', 95.53],
  ];

  return {
    UNITS, unitInfo, toBase, fromBase, autoUnit, fmt, fmtAuto,
    massToWeigh, molarityFromMass, dilution, serialDilution,
    hemocytometer, viability, seeding, VESSELS,
    CELL_LINES, cellsAt, seedForTarget, seedForConfluence, hoursToConfluence,
    BUFFERS, pKaAt, hh, phFromRatio, bufferRecipe,
    NA_FACTORS, nucleicAcid, nucleicMW, proteinBeer, proteinE1pct, epsFromSequence, warburg, PROTEINS,
    REAGENTS,
  };
});
