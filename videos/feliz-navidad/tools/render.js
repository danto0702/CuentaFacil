// Frame renderer. NODE_PATH=$(npm root -g) node tools/render.js <outdir> <w> <h> <fps> [from to | at t1,t2,...] (FONDO=foto: photo background) — writes f00000.jpg...
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.dirname(__dirname), MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
(async () => {
  const [out, w, h, fps, a, b] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }).listen(0);
  const br = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await br.newPage({ viewport: { width: +w, height: +h } }); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type() === 'error' && console.log('CON', m.text()));
  await p.goto(`http://localhost:${srv.address().port}/index.html${process.env.FONDO ? '?fondo=' + process.env.FONDO : ''}`); await p.waitForFunction('window.ready', null, { timeout: 180000 });
  const dur = await p.evaluate('DUR'); const list = a === 'at' ? b.split(',').map(Number) : null; const n0 = list ? 0 : +(a ?? 0), n1 = list ? list.length : Math.min(+(b ?? 1e9), Math.round(dur * fps));
  for (let i = n0; i < n1; i++) { const t = list ? list[i] : i / fps; await p.evaluate(t => window.seek(t), t); await p.screenshot({ path: path.join(out, `f${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 95 }); }
  await br.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
