const L = require('../calc.js');
let fails = 0;
function eq(name, got, want, tol = 1e-3) {
  const ok = Math.abs(got - want) <= Math.abs(want) * tol + 1e-12;
  if (!ok) fails++;
  console.log((ok ? 'PASS ' : 'FAIL ') + name + ': got ' + got + ', want ' + want);
}
// 1. Molarity/mass
eq('1 L of 1 M NaCl = 58.44 g', L.massToWeigh({conc:1,vol:1,mw:58.44}).grams, 58.44);
eq('500 mL 0.5 M Tris base = 30.285 g', L.massToWeigh({conc:0.5,vol:500,volUnit:'mL',mw:121.14}).grams, 30.285);
eq('100 mL 10 mM glucose = 0.18016 g', L.massToWeigh({conc:10,concUnit:'mM',vol:100,volUnit:'mL',mw:180.16}).grams, 0.18016);
eq('purity 98%: 1 L 1 M NaCl = 59.63 g', L.massToWeigh({conc:1,vol:1,mw:58.44,purity:98}).grams, 59.6327);
eq('5.844 g NaCl in 100 mL = 1 M', L.molarityFromMass({mass:5.844,vol:100,volUnit:'mL',mw:58.44}).molar, 1);
// 2. C1V1
eq('10 mM -> 100 µM in 1 mL: V1 = 10 µL', L.dilution({c1:{value:10,unit:'mM'},c2:{value:100,unit:'µM'},v2:{value:1,unit:'mL'},solve:'v1'}).base, 10e-6);
eq('... diluent 990 µL', L.dilution({c1:{value:10,unit:'mM'},c2:{value:100,unit:'µM'},v2:{value:1,unit:'mL'},solve:'v1'}).diluent, 990e-6);
eq('10× PBS -> 1× 500 mL: 50 mL', L.dilution({c1:{value:10,unit:'×'},c2:{value:1,unit:'×'},v2:{value:500,unit:'mL'},solve:'v1'}).base, 0.05);
eq('1 mg/mL, 20 µL into 1 mL -> 20 µg/mL', L.dilution({c1:{value:1,unit:'mg/mL'},v1:{value:20,unit:'µL'},v2:{value:1,unit:'mL'},solve:'c2'}).base, 0.02);
let err=''; try{L.dilution({c1:{value:1,unit:'mM'},c2:{value:1,unit:'mg/mL'},v2:{value:1,unit:'mL'},solve:'v1'})}catch(e){err=e.message}
console.log((err?'PASS ':'FAIL ')+'mixing molar + mass units is refused: '+err); if(!err) fails++;
// 3. Serial
const s = L.serialDilution({c0:1,factor:10,steps:5,volPerTube:900e-6});
eq('10-fold, 900 µL per tube: transfer 100 µL', s.transfer, 100e-6);
eq('tube 5 = 1e-5 of start', s.tubes[4].conc, 1e-5);
eq('2-fold, 100 µL per tube: transfer 100 µL', L.serialDilution({c0:1,factor:2,steps:3,volPerTube:100e-6}).transfer, 100e-6);
// 4. Counting / seeding
eq('50 cells/square, 1:1 trypan -> 1e6 cells/mL', L.hemocytometer({avgPerSquare:50,dilution:2}), 1e6);
eq('viability 90 live 10 dead = 90%', L.viability(90,10), 90);
const sd = L.seeding({stockPerMl:1e6,cellsPerWell:1e4,volPerWell:100e-6,wells:96,extraPct:0});
eq('1e4 cells in 100 µL needs 1e5 cells/mL', sd.neededPerMl, 1e5);
eq('96 wells: 0.96 mL of 1e6/mL cells', sd.suspension, 0.96e-3);
eq('... plus 8.64 mL medium', sd.medium, 8.64e-3);
// 5. Growth
eq('1e5 HeLa, Td 24 h, 72 h, no lag -> 8e5', L.cellsAt({n0:1e5,hours:72,td:24}), 8e5);
eq('lag 24 h: 72 h -> 4e5', L.cellsAt({n0:1e5,hours:72,td:24,lag:24}), 4e5);
eq('want 8e5 at 72 h -> seed 1e5', L.seedForTarget({target:8e5,hours:72,td:24}), 1e5);
const c = L.seedForConfluence({area:75,confluentPerCm2:1.12e5,pct:100,hours:72,td:24});
eq('T75 HeLa confluent (8.4e6) in 3 days: seed 1.05e6', c.n0, 1.05e6);
eq('hours from 2.1e6 to confluent 8.4e6 (Td 24) = 48 h', L.hoursToConfluence({n0:2.1e6,area:75,confluentPerCm2:1.12e5,td:24}), 48);
// 6. Buffers
eq('acetate pH 5.00: ratio 1.738', L.hh({pH:5,pKa:4.76,total:0.1}).ratio, 1.7378);
eq('acetate 0.1 M pH 5: [A-] 0.0635 M', L.hh({pH:5,pKa:4.76,total:0.1}).base, 0.06348);
eq('pH = pKa -> 50/50', L.hh({pH:7.2,pKa:7.2,total:1}).fBase, 0.5);
eq('pH from ratio 10:1 = pKa+1', L.phFromRatio({pKa:4.76,base:10,acid:1}), 5.76);
const B = (id) => L.BUFFERS.find((b) => b.id === id);
const tris = B('tris');
eq('Tris pKa at 37 °C ≈ 7.75 (van t Hoff, Goldberg 2002)', L.pKaAt(tris, 37), 7.750, 2e-3);
eq('Tris pKa at 4 °C ≈ 8.70', L.pKaAt(tris, 4), 8.70, 2e-3);
eq('Tris pH 7.5 at 4 °C reads ≈ 6.87 at 25 °C', L.phAtTemp({ buffer: tris, pH: 7.5, useC: 4, setC: 25 }), 6.87, 3e-3);
eq('HEPES pKa at 37 °C ≈ 7.42', L.pKaAt(B('hepes'), 37), 7.42, 3e-3);
eq('Ionic strength of 0.1 M NaCl = 0.1', L.bufferIonicStrength({ z: 1, acidM: 0, baseM: 0, saltM: 0.1 }), 0.1);
eq('Ionic strength of 0.1 M Na2HPO4 = 0.3', L.bufferIonicStrength({ z: -1, acidM: 0, baseM: 0.1 }), 0.3);
eq('Gomori: 0.05 M Tris pH 8.0 needs 58.4 % as Tris-HCl', L.solveBuffer({ buffer: tris, pH: 8, total: 0.05 }).fAcid, 0.584, 0.02);
eq('CSH: 0.1 M Na phosphate pH 7.4 is 77.4 % dibasic', L.solveBuffer({ buffer: B('phosphate'), pH: 7.4, total: 0.1 }).fBase, 0.774, 0.05);
eq('CSH: 0.1 M Na phosphate pH 7.0 is 57.7 % dibasic', L.solveBuffer({ buffer: B('phosphate'), pH: 7.0, total: 0.1 }).fBase, 0.577, 0.06);
eq('Without ionic correction, pH = pKa gives 50/50', L.solveBuffer({ buffer: B('mops'), pH: 7.184, total: 0.05, ionic: false }).fBase, 0.5);
const pb = L.bufferRecipe({ buffer: B('phosphate'), pH: 7.198, conc: 0.1, vol: 1, ionic: false });
eq('0.1 M phosphate at pH = pKa (no I correction): 6.90 g NaH2PO4·H2O', pb.mix.acidG, 6.8995);
const tr = L.bufferRecipe({ buffer: tris, pH: 8.072, conc: 1, vol: 1, ionic: false });
eq('1 M Tris at pH = pKa: 121.14 g Tris base', tr.titrate.startG, 121.14);
eq('... titrate with 0.5 mol HCl', tr.titrate.mol, 0.5);
eq('PIPES free acid: 1 mol NaOH per mol before buffering', L.bufferRecipe({ buffer: B('pipes'), pH: 7.141, conc: 1, vol: 1, ionic: false }).titrate.mol, 1.5);
// Ready recipes
const R = (id) => L.RECIPES.find((r) => r.id === id);
const pbs = L.scaleRecipe({ recipe: R('pbs'), vol: 1 });
eq('CSH 1× PBS: 8.0 g NaCl per L', pbs.lines[0].g, 8.0, 0.01);
eq('CSH 1× PBS: 0.2 g KCl per L', pbs.lines[1].g, 0.2, 0.01);
eq('CSH 1× PBS: 1.44 g Na2HPO4 per L', pbs.lines[2].g, 1.44, 0.02);
eq('CSH 1× PBS: 0.245 g KH2PO4 per L', pbs.lines[3].g, 0.245, 0.01);
const tae = L.scaleRecipe({ recipe: R('tae'), vol: 1, fold: 50 });
eq('CSH 50× TAE: 242 g Tris', tae.lines[0].g, 242, 0.002);
eq('CSH 50× TAE: 57.1 mL acetic acid', tae.lines[1].mL, 57.1, 0.005);
eq('CSH 50× TAE: 100 mL 0.5 M EDTA', tae.lines[2].stock.mL, 100);
const tbe = L.scaleRecipe({ recipe: R('tbe'), vol: 1, fold: 10 });
eq('CSH 10× TBE: 108 g Tris', tbe.lines[0].g, 108, 0.002);
eq('CSH 10× TBE: 55 g boric acid', tbe.lines[1].g, 55, 0.002);
eq('CSH 10× TBE: 40 mL 0.5 M EDTA', tbe.lines[2].stock.mL, 40);
const run = L.scaleRecipe({ recipe: R('running'), vol: 1, fold: 10 });
eq('10× running buffer: 30.3 g Tris', run.lines[0].g, 30.3, 0.002);
eq('10× running buffer: 144 g glycine', run.lines[1].g, 144, 0.002);
eq('10× running buffer: 10 g SDS', run.lines[2].g, 10);
const t1 = L.scaleRecipe({ recipe: R('tris1m'), vol: 1, pH: 8.0 });
const hclMl = t1.titrant.mol / 12.1 * 1000;
console.log((hclMl > 40 && hclMl < 53 ? 'PASS ' : 'FAIL ') + '1 M Tris pH 8.0: conc. HCl ' + hclMl.toFixed(1) + ' mL (CSH quotes 42 mL; estimate band 40–53)'); if (!(hclMl > 40 && hclMl < 53)) fails++;
eq('RIPA 50 mL: 2.5 mL of 1 M Tris', L.scaleRecipe({ recipe: R('ripa'), vol: 50, volUnit: 'mL' }).lines[0].stock.mL, 2.5);
// Mixer
const mix = L.mixFromStocks({ vol: 50, volUnit: 'mL', rows: [
  { name: 'Tris', stock: 1, stockUnit: 'M', final: 50, finalUnit: 'mM' },
  { name: 'NaCl', stock: 5, stockUnit: 'M', final: 150, finalUnit: 'mM' },
  { name: 'NP-40', stock: 10, stockUnit: '% v/v', final: 1, finalUnit: '% v/v' },
  { name: 'DOC', stock: 10, stockUnit: '% w/v', final: 0.5, finalUnit: '% w/v' },
  { name: 'SDS', stock: 10, stockUnit: '% w/v', final: 0.1, finalUnit: '% w/v' },
  { name: 'PBS', stock: 10, stockUnit: '×', final: 1, finalUnit: '×' }] });
eq('RIPA from stocks: 1.5 mL 5 M NaCl', mix.rows[1].vol, 1.5e-3);
eq('... water 33 mL', mix.water, 33e-3);
// 7. Absorbance
eq('dsDNA A260 0.5 ×10 dilution = 250 µg/mL', L.nucleicAcid({a260:0.5,dilution:10}).ugPerMl, 250);
eq('RNA A260 1.0 = 40 µg/mL', L.nucleicAcid({a260:1,type:'RNA'}).ugPerMl, 40);
eq('ssDNA A260 1.0 = 33 µg/mL', L.nucleicAcid({a260:1,type:'ssDNA'}).ugPerMl, 33);
eq('A260/A280 1.0/0.55 = 1.818', L.nucleicAcid({a260:1,a280:0.55}).r260_280, 1.8182);
eq('NEB: 1000 bp dsDNA MW = 618,000', L.nucleicMW('dsDNA',1000), 617996.04);
eq('50 µg/mL of 3 kb plasmid ≈ 27 nM', L.nucleicAcid({a260:1,length:3000}).molar, 2.697e-8);
const bsa = L.proteinBeer({a280:0.66,eps:43824,mw:66430});
eq('BSA A280 0.66 -> ~1.0 mg/mL', bsa.mgPerMl, 1.0004);
eq('BSA Abs 0.1% = 0.66', bsa.abs01, 0.6597);
eq('IgG E1% 13.7: A280 1.37 -> 1 mg/mL', L.proteinE1pct({a280:1.37,e1pct:13.7}).mgPerMl, 1);
eq('Pace: 2 W + 3 Y + 1 cystine = 15595', L.epsFromSequence({W:2,Y:3,C:1}), 15595);
eq('Warburg: A280 1.0, A260 0.5 -> 1.17 mg/mL', L.warburg({a280:1,a260:0.5}), 1.17);
// formatting
// Experiment design
const D = require('../design.js');
const pm = D.plateMap({ size: 96, conditions: [{ name: 'A', reps: 3 }, { name: 'B', reps: 3 }], order: 'rows' });
eq('plate map: 6 wells needed', pm.needed, 6);
console.log((pm.grid[0][3].cond === 1 ? 'PASS ' : 'FAIL ') + 'plate map row fill: A4 holds condition B'); if (pm.grid[0][3].cond !== 1) fails++;
eq('96-well without edge: 60 usable wells', D.plateMap({ size: 96, conditions: [{ name: 'A', reps: 1 }], skipEdge: true }).available, 60);
const r1 = D.plateMap({ size: 96, conditions: [{ name: 'A', reps: 10 }, { name: 'B', reps: 10 }], order: 'random', seed: 7 });
const r2 = D.plateMap({ size: 96, conditions: [{ name: 'A', reps: 10 }, { name: 'B', reps: 10 }], order: 'random', seed: 7 });
console.log((JSON.stringify(r1.grid) === JSON.stringify(r2.grid) ? 'PASS ' : 'FAIL ') + 'randomised layout is reproducible from its seed');
const ds = D.doseSeries({ top: 10, fold: 3, points: 8 });
eq('8-point 1:3 series from 10 µM: lowest 4.57 nM', ds.doses[7], 10 / 2187);
eq('... spans 3.34 log units', ds.logUnits, Math.log10(2187));
const dr = D.doseRecipe({ top: 10, fold: 3, points: 8, stock: 10000, wellVol: 100, addVol: 10, seriesVol: 200 });
eq('dose recipe: intermediate is 10× (100 µM)', dr.topInter, 100);
eq('dose recipe: carry 100 µL between tubes', dr.transfer, 100);
eq('dose recipe: 3 µL of 10 mM stock into the first tube', dr.firstStock, 3);
eq('dose recipe: DMSO 0.1 % in the top well', dr.solventTop, 0.1);
const fx = D.factorial({ factors: [{ name: 'Drug', levels: ['0', '1', '10'] }, { name: 'Time', levels: ['24 h', '48 h'] }], reps: 3, randomise: false });
eq('3 × 2 factorial with 3 replicates = 18 runs', fx.runs.length, 18);
eq('qnorm(0.975) = 1.95996', D.qnorm(0.975), 1.959964);
eq('n per group, d = 1, α 0.05, power 0.8 → 17', D.sampleSize({ diff: 1, sd: 1 }).n, 17);
eq('n per group, d = 0.5 → 64', D.sampleSize({ diff: 0.5, sd: 1 }).n, 64);
eq('n per group, d = 1, power 0.9 → 23', D.sampleSize({ diff: 1, sd: 1, power: 0.9 }).n, 23);
eq('power with n = 17, d = 1 ≈ 0.80', D.powerFor({ diff: 1, sd: 1, n: 17 }), 0.80, 0.02);
console.log('fmt checks:', L.fmtAuto(0.030285,'mass'), '|', L.fmtAuto(1e-5,'volume'), '|', L.fmt(1.05e6), '|', L.fmtAuto(2.697e-8,'molar'));
console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
