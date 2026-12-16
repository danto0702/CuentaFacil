// Screenshot of a local HTML page. Usage: NODE_PATH=$(npm root -g) node captura.js <abs html> <out.png|jpg> [w] [h]
const { chromium } = require('playwright');
(async () => {
  const [f, out, w = 1080, h = 1920] = process.argv.slice(2);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
  await p.goto('file://' + f); await p.waitForTimeout(500);
  await p.screenshot({ path: out, type: out.endsWith('.jpg') ? 'jpeg' : 'png', quality: out.endsWith('.jpg') ? 92 : undefined });
  await b.close();
})();
