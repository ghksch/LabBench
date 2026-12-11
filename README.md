# lab-calcs

Lab calculators and experiment design for biochemistry and cell biology.

Results are a planning aid: check them against your protocol before use. No warranty is given for correctness.

## Open it

Double-click **`lab-bench.html`**. It is one file with everything inside, so it works even straight from a downloaded zip and without internet.

`index.html` is the developer version: it needs the other files next to it, so extract the zip first. After changing the source files, run `npm run build` to refresh `lab-bench.html`.

## What's in it

| File | What it is |
|---|---|
| `calc.js` | Calculator maths as plain functions (no page code). |
| `design.js` | Experiment-design maths: plate maps, dose series, factorial designs, sample size. |
| `app.js`, `styles.css`, `index.html` | The page. Open `index.html` in a browser. |
| `lab-bench.html` | Single-file build of the page (from `npm run build`). |
| `fonts/` | Figtree font files and their licence (SIL OFL 1.1), served locally so the page makes no outside requests. |
| `build.js` | Makes `lab-bench.html` by inlining the CSS and scripts. |
| `test/calc.test.js` | 86 checks against textbook and reference answers. Run `npm test` (needs Node.js). |

## Tools

**Calculators**
1. Weigh powder from molecular weight (and the reverse)
2. Dilute a stock, C1V1 = C2V2, solving for any value
3. Serial dilutions
4. Buffers: 17 ready recipes (PBS, TBS, TE, TAE, TBE, RIPA, Laemmli, running and transfer buffers, stocks) scaled to any volume and strength; mixing a working buffer from stocks, with recipes saved in the browser; designing a buffer for any pH with temperature (van 't Hoff) and ionic-strength (Davies) correction
5. Cell counting and seeding volumes
6. Seeding plans from doubling times of common cell lines
7. DNA/RNA and protein concentration from absorbance

**Experiment design**
- Plate maps (6 to 384 wells; rows, columns or randomised; edge wells left out), copy to Excel or CSV
- Dose-response series with pipetting steps and solvent check
- Full factorial designs with replicates and randomised run order
- Sample size and power for two-group comparisons

**Simulator**: in preparation.

## Before putting it online

Fill in the `OWNER` details at the top of `app.js` (name, address, email, hosting provider). Until a name is filled in, the Impressum link stays hidden and the Privacy page leaves out the contact and hosting parts, which only matter for a website. Then run `npm run build`.

## Sources for reference values

- Vessel areas and HeLa confluent counts: Thermo Fisher, "Useful numbers for cell culture".
- Nucleic acid molecular weights: NEB formulas.
- Protein ε from sequence: Pace et al. (1995), Protein Science 4:2411.
- Buffer pKa and ionisation enthalpies: Goldberg, Kishore & Lennen (2002), J. Phys. Chem. Ref. Data 31:231.
- Buffer recipes: Cold Spring Harbor Protocols unless noted.
- Doubling times and confluent densities are rounded typical values: replace them with your own.
