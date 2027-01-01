// Exports the traced product logos to transparent PNG, 2000 px wide.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 2000, height: 900 } }), S = path.join(__dirname, '../../kit-marca-pascalia/sub-marcas');
  for (const d of ['kuadra', 'pascaldent']) for (const f of fs.readdirSync(path.join(S, d)).filter(f => /^(kuadra-palabra|pascaldent-).*svg$/.test(f))) { await p.setContent(`<body style="margin:0;background:transparent">${fs.readFileSync(path.join(S, d, f), 'utf8').replace(/width="\d+" height="\d+"/, 'style="width:2000px;display:block"')}`); await (await p.$('svg')).screenshot({ path: path.join(S, d, f.replace('.svg', '.png')), omitBackground: true }); }
  await b.close(); })();
