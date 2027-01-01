// Renders piezas.json to PNG (and 1:10 PDF for print) in the kit. node render.cjs [filter]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const { css, pieces } = JSON.parse(fs.readFileSync(path.join(__dirname, 'piezas.json'))), K = path.join(__dirname, '../../kit-marca-pascalia/piezas'), q = pieces.filter(p => !process.argv[2] || p.path.includes(process.argv[2]));
  const b = await chromium.launch(), bad = [];
  await Promise.all([0, 1, 2].map(async () => { let p; while ((p = q.shift())) {
    const d = p.pdf ? Math.min(1, 3000 / p.w, 2) : 1, x = await b.newPage({ viewport: { width: p.w, height: p.h }, deviceScaleFactor: d });
    const f = path.join(__dirname, '.t' + p.path.replace(/\W/g, '_') + '.html'), o = p.path.startsWith('mock/') ? path.join(__dirname, 'tex', p.path.slice(5)) : path.join(K, p.path); fs.mkdirSync(path.dirname(o), { recursive: true });
    fs.writeFileSync(f, `<!doctype html><meta charset=utf-8><style>${css}@page{margin:0}</style><body>${p.html}`); await x.goto('file://' + f); await x.evaluate(() => document.fonts.ready);
    bad.push(...await x.evaluate(([n, w, h]) => [...document.querySelectorAll('div>div,img')].flatMap(e => { const r = e.getBoundingClientRect(); return e.tagName === 'IMG' ? (e.naturalWidth ? [] : [n + ' imagen rota']) : e.textContent.trim() && (r.right > w || r.bottom > h || r.left < 0 || e.scrollWidth > e.clientWidth + 2) ? [n + ' se sale: ' + e.textContent.trim().slice(0, 30)] : []; }), [p.path, p.w, p.h]));
    await x.screenshot({ path: o + '.png' });
    if (p.pdf) await x.pdf({ path: o + '-escala-1-10.pdf', width: p.w / 10 + 'mm', height: p.h / 10 + 'mm', scale: 9.61 / 25.4, printBackground: true, pageRanges: '1' });
    await x.close(); fs.unlinkSync(f); } }));
  console.log(bad.join('\n') || 'todo dentro del lienzo'); await b.close();
})();
