// Renders the boards to PNG. NODE_PATH=$(npm root -g) node fuente/png.cjs
const { chromium } = require('playwright'), path = require('path');
(async () => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 900 } }); for (const [f, o] of [['A', 'propuesta-A'], ['B', 'propuesta-B'], ['C', 'propuesta-C'], ['comparacion', 'comparacion']]) { await p.goto('file://' + path.join(__dirname, f + '.html')); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: path.join(__dirname, '..', o + '.png'), fullPage: true }); } await b.close(); })();
