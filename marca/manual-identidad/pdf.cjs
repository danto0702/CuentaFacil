// Prints manual-ligero.html to PDF and checks that nothing overflows. node pdf.cjs [folder for page previews]
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1400, height: 992 } });
  await p.goto('file://' + path.join(__dirname, 'manual-ligero.html')); await p.evaluate(() => document.fonts.ready);
  // Grow short pages (up to 16 %) so the content fills the sheet; the minimum-size page keeps its real scale
  await p.evaluate(() => document.querySelectorAll('.pg').forEach(s => { const d = s.querySelector('.body'), f = s.querySelector('.foot'); if (!d || !f || /Tamaño mínimo|Espacio libre alrededor/.test(s.textContent)) return;
    const ok = () => { const r = s.getBoundingClientRect(), q = d.getBoundingClientRect(); return q.bottom < f.getBoundingClientRect().top - 26 && [...d.querySelectorAll('*')].every(e => e.closest('.box,.bc,.sheet,svg') || e.getBoundingClientRect().right <= r.right - 80); };
    for (let z = 1.16; z > 1; z -= .01) { d.style.zoom = z; if (ok()) return; } d.style.zoom = 1; }));
  const bad = await p.evaluate(() => [...document.querySelectorAll('.pg')].flatMap((s, i) => { const r = s.getBoundingClientRect(), f = s.querySelector('.foot'), lim = f ? f.getBoundingClientRect().top - 8 : r.bottom; const o = [];
    const bd = s.querySelector('.body'); if (bd && bd.getBoundingClientRect().bottom > lim) o.push(`p${i + 1}: contenido baja ${Math.round(bd.getBoundingClientRect().bottom - lim)} px de más`);
    s.querySelectorAll('.body *').forEach(e => { const q = e.getBoundingClientRect(); if (q.right > r.right - 40 && e.tagName !== 'IMG' && !e.closest('.box,.bc,.sheet,svg')) o.push(`p${i + 1}: se sale a la derecha ${e.tagName}`); });
    s.querySelectorAll('img').forEach(e => { if (!e.naturalWidth) o.push(`p${i + 1}: imagen rota ${e.src}`); });
    return [...new Set(o)]; }));
  console.log(bad.length ? bad.join('\n') : 'sin desbordes ni imágenes rotas');
  await p.pdf({ path: path.join(__dirname, 'Manual-de-identidad-PascaliA.pdf'), width: '1400px', height: '992px', printBackground: true, tagged: true, outline: true });
  await b.close();
})();
