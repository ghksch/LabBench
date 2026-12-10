// Builds lab-bench.html: one self-contained file (CSS and JS inlined) that
// works when opened by double-click, even straight from a zip.
// Run: npm run build
const fs = require('fs');
const path = require('path');
const dir = __dirname;
const read = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
let html = read('index.html');
html = html.replace('<link rel="stylesheet" href="styles.css">', () => '<style>\n' + read('styles.css') + '\n</style>');
for (const f of ['calc.js', 'design.js', 'app.js']) {
  const js = read(f);
  if (/<\/script/i.test(js)) throw new Error(f + ' contains </script>, which would break inlining');
  html = html.replace('<script src="' + f + '"></script>', () => '<script>\n' + js + '\n</script>');
}
if (/src="(calc|design|app)\.js"|href="styles\.css"/.test(html)) throw new Error('Something was not inlined');
fs.writeFileSync(path.join(dir, 'lab-bench.html'), html);
console.log('Wrote lab-bench.html (' + Math.round(html.length / 1024) + ' KB)');
