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
const tris = L.BUFFERS.find(b=>b.id==='tris');
eq('Tris pKa at 37 °C ≈ 7.72', L.pKaAt(tris,37), 7.724);
const pb = L.bufferRecipe({buffer:L.BUFFERS.find(b=>b.id==='phosphate'),pH:7.2,conc:0.1,vol:1});
eq('0.1 M phosphate pH 7.2 1 L: 6.90 g NaH2PO4·H2O', pb.mix.acidG, 6.8995);
eq('... and 7.10 g Na2HPO4', pb.mix.baseG, 7.098);
const tr = L.bufferRecipe({buffer:tris,pH:8.06,conc:1,vol:1});
eq('1 M Tris pH 8.06: 121.14 g Tris base', tr.titrate.startG, 121.14);
eq('... titrate with 0.5 mol HCl', tr.titrate.mol, 0.5);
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
console.log('fmt checks:', L.fmtAuto(0.030285,'mass'), '|', L.fmtAuto(1e-5,'volume'), '|', L.fmt(1.05e6), '|', L.fmtAuto(2.697e-8,'molar'));
console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
