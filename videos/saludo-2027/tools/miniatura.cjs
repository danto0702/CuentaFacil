// NODE_PATH=$(npm root -g) node tools/miniatura.cjs -> portada/miniatura.png
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), R = path.dirname(__dirname);
const M = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
(async () => { const s = http.createServer((q, r) => fs.readFile(path.join(R, q.url.split('?')[0]), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': M[path.extname(q.url)] || 'application/octet-stream' }); r.end(d); })).listen(0);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1080, height: 1920 } }); await p.goto(`http://localhost:${s.address().port}/index.html`); await p.waitForFunction('window.ready');
  await p.evaluate(() => { window.seek(7.8); const c = document.querySelector('#cap'); c.style.cssText += ';font-size:150px;top:190px;padding:0 60px;line-height:1.05'; c.textContent = 'Gracias por abrirnos la puerta'; });
  await p.screenshot({ path: path.join(R, 'portada/miniatura.png') }); await b.close(); s.close(); })();
