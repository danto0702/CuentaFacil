const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
(async () => { const b = await chromium.launch(), p = await b.newPage(); await p.goto('file://' + path.join(__dirname, 'muestras.html')); await p.evaluate(() => document.fonts.ready);
  const src = await p.$$eval('img', e => [...new Set(e.map(i => i.getAttribute('src')))]), q = await b.newPage({ viewport: { width: 1600, height: 1600 } });
  for (const s of src) { const t = fs.readFileSync(path.join(__dirname, s), 'utf8'); if (!/<mask|<clipPath/.test(t)) continue; // masks and clips -> transparent PNG
    const [, , w, h] = t.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number), H = Math.round(1600 * h / w); await q.setViewportSize({ width: 1600, height: H }); await q.setContent(`<style>*{margin:0}svg{display:block;width:1600px;height:${H}px}</style>${t}`);
    const u = 'data:image/png;base64,' + (await q.screenshot({ omitBackground: true })).toString('base64'); await p.$$eval('img', (e, [s, u]) => e.forEach(i => { if (i.getAttribute('src') === s) i.src = u; }), [s, u]); }
  const bad = await p.$$eval('img', e => Promise.all(e.map(i => i.decode().then(() => 0, () => i.src.slice(0, 80)))).then(r => r.filter(Boolean))); if (bad.length) throw new Error('sin cargar: ' + bad);
  await p.pdf({ path: path.join(__dirname, 'Muestras-de-logotipos-PascaliA.pdf'), preferCSSPageSize: true, printBackground: true }); await b.close(); })().catch(e => { console.error(e); process.exit(1); });
