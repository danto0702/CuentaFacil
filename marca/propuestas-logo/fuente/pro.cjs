// Renders boards to PNG at 2x. node fuente/pro.cjs [13 14 15 comparacion-7 ...]
const { chromium } = require('playwright'), path = require('path');
const list = process.argv.length > 2 ? process.argv.slice(2) : ['13', '14', '15', 'comparacion-7'];
(async () => { const b = await chromium.launch(); await Promise.all(list.map(async f => { const p = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 }); await p.goto('file://' + path.join(__dirname, f + '.html')); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: path.join(__dirname, '..', (isNaN(f) ? f : 'pro-' + f) + '.png'), fullPage: true }); })); await b.close(); })();
