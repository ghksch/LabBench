# lab-calcs

Lab calculators for biochemistry and cell biology. Private for now.

## What's in it

| File | What it is |
|---|---|
| `calc.js` | All the maths, as plain functions with no page code. Reusable in any future app. |
| `index.html` | The calculator page. Open it in a browser; it loads `calc.js` next to it. |
| `test/calc.test.js` | 43 checks against textbook answers. Run `npm test` (needs Node.js). |

## Calculators

1. Weigh powder from molecular weight (and the reverse: what concentration did I make)
2. Dilution, C1V1 = C2V2, solving for any one value
3. Serial dilutions
4. Cell counting (haemocytometer, viability) and plate seeding volumes
5. Seeding plans from doubling times of common cell lines (HeLa, HEK293, CHO-K1, A549, MCF-7, HepG2, …)
6. Buffer recipes with Henderson–Hasselbalch, including temperature-corrected pKa
7. DNA/RNA (A260) and protein (A280) concentration, with purity ratios

## Sources for reference values

- Vessel areas and HeLa confluent counts: Thermo Fisher, "Useful numbers for cell culture".
- Nucleic acid molecular weights: NEB formulas.
- Protein ε from sequence: Pace et al. (1995), Protein Science 4:2411.
- Doubling times and confluent densities are rounded typical values: replace them with your own.
