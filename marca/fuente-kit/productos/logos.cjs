// Rasterizes the kit logos used by actualiza_logo.py at 1600 px wide, transparent.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1600 } }); fs.mkdirSync(path.join(__dirname, '.logo'), { recursive: true });
  for (const n of ['logo-vertical', 'logo-vertical-una-tinta', 'wordmark', 'flor']) { await p.setContent(`<body style="margin:0;background:transparent">${fs.readFileSync(path.join(__dirname, '../../kit-marca-pascalia/logos', n + '.svg'), 'utf8').replace(/width="\d+" height="\d+"/, 'style="width:1600px;display:block"')}`); await (await p.$('svg')).screenshot({ path: path.join(__dirname, '.logo', n + '.png'), omitBackground: true }); }
  await b.close(); })();
