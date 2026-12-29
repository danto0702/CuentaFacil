// Records the published Pascal Sign (local copy, account API mocked, invented people) signing a contract on a phone.
// Usage: NODE_PATH=$(npm root -g) node grabar.cjs <site dir> <libs dir> <work dir>   -> work/frames/*.jpg, frames.json, marks.json
const { chromium, devices } = require('playwright'); const fs = require('fs'), http = require('http'), path = require('path');
const [SITE, LIBS, W] = process.argv.slice(2); const OUT = W + '/frames'; fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.css': 'text/css', '.webmanifest': 'application/json' };
const srv = http.createServer((q, r) => { let f = path.join(SITE, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }).listen(8799, '127.0.0.1');
const PDF = W + '/Contrato de servicios.pdf';
(async () => {
  const b = await chromium.launch();
  { const p = await b.newPage(); await p.setContent(`<body style="font:21px/1.5 Helvetica,Arial;margin:50px 60px;color:#222">
  <h2 style="text-align:center;margin:10px 0 4px">CONTRATO DE SERVICIOS</h2><p style="text-align:center;margin:0 0 26px;color:#555">Documento de ejemplo</p>
  <p><b>Contratante:</b> Empresa Ejemplo S.A.S.<br><b>Contratista:</b> Julián Rojas</p>
  <p><b>Primera. Objeto.</b> El contratista prestará el servicio de diseño de piezas publicitarias para la campaña de enero.</p>
  <p><b>Segunda. Plazo.</b> El servicio se prestará durante treinta días, contados a partir de la firma de este documento.</p>
  <p><b>Tercera. Entregas.</b> Las piezas se entregarán en formato digital, en las fechas acordadas por las partes.</p>
  <p>En constancia, se firma por las partes.</p>
  <div style="position:absolute;left:60px;top:890px;width:360px;border-top:2px solid #333;padding-top:6px"><b>JULIÁN ROJAS</b><br>Contratista</div></body>`); await p.pdf({ path: PDF, format: 'Letter' }); await p.close(); }
  const ctx = await b.newContext({ ...devices['iPhone 13'], locale: 'es-CO', timezoneId: 'America/Bogota', serviceWorkers: 'block', acceptDownloads: true });
  await ctx.addInitScript(() => {
    try { localStorage.setItem('pascalpdf-sesion', 'demo-token'); localStorage.setItem('pascalsign-tutorial-v1', '1'); localStorage.setItem('pascalia_consentimiento', JSON.stringify({ v: 1, fecha: new Date().toISOString(), necesarias: true, preferencias: true, analitica: false })); } catch (e) {}
    navigator.canShare = () => true; navigator.share = async () => {};   // the phone's own share sheet does not exist in this browser
    addEventListener('DOMContentLoaded', () => { const st = document.createElement('style');
      st.textContent = '#__f{position:fixed;z-index:2147483647;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(255,193,7,.45);box-shadow:0 0 0 3px rgba(255,255,255,.9),0 4px 14px rgba(0,0,0,.35);pointer-events:none;opacity:0;transform:scale(.6)}#__f.on{opacity:1;transform:scale(1)}';
      document.head.appendChild(st); const f = document.createElement('div'); f.id = '__f'; document.body.appendChild(f);
      const mv = e => { f.style.left = e.clientX + 'px'; f.style.top = e.clientY + 'px'; };
      addEventListener('pointerdown', e => { mv(e); f.classList.add('on'); }, true); addEventListener('pointermove', mv, true); addEventListener('pointerup', () => setTimeout(() => f.classList.remove('on'), 140), true); });
  });
  await ctx.route(/cdnjs\.cloudflare\.com|unpkg\.com/, r => { const n = r.request().url().split('/').pop(); fs.existsSync(`${LIBS}/${n}`) ? r.fulfill({ status: 200, contentType: 'application/javascript', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(`${LIBS}/${n}`) }) : r.abort(); });
  await ctx.route(/supabase\.co\/functions/, r => { const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }; if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
    let q = {}; try { q = JSON.parse(r.request().postData()); } catch (e) {} const ok = o => r.fulfill({ status: 200, contentType: 'application/json', headers: H, body: JSON.stringify({ ok: true, ...o }) });
    if (q.accion === 'cuenta') return ok({ cuenta: { correo: 'julian@correo.com', nombre: 'Julián Rojas', plan: 'prueba', activo: true, prueba: true, nivel: 1, vence_en: new Date(Date.now() + 6048e5).toISOString(), firmas_mes: 1, solicitudes: { usadas: 0, cupo: 3, extra: 0 }, productos: {}, admin: false } });
    if (q.accion === 'registrar_firmas') return ok({ registros: q.eventos.map((e, i) => ({ id: 'r' + i, consecutivo: 'JR-0002-2026', firmado_en: new Date().toISOString() })) });
    return ok({ google_cliente: null, otorgadas: [], recibidas: [], eventos: [] }); });
  const p = await ctx.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message)); p.on('dialog', d => { console.log('DIALOG', d.message()); d.accept(); });
  const cdp = await ctx.newCDPSession(p), frames = [], marks = {}; let on = false, n = 0; const S = 3, w = ms => p.waitForTimeout(ms * S), mark = k => { marks[k] = Date.now() / 1000; };
  const loop = async () => { while (on) { const t = Date.now() / 1000; try { const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 90, clip: { x: 0, y: 0, width: 390, height: 664, scale: 2.6 } }); fs.writeFileSync(`${OUT}/${String(n++).padStart(5, '0')}.jpg`, Buffer.from(data, 'base64')); frames.push(t); } catch (e) {} } };
  let cur = [195, 560]; const box = async s => p.locator(s).first().boundingBox(), mid = r => [r.x + r.width / 2, r.y + r.height / 2];
  const glide = async (x, y, k = 14) => { const [a, c] = cur; for (let i = 1; i <= k; i++) { const e = (t => t * t * (3 - 2 * t))(i / k); await p.mouse.move(a + (x - a) * e, c + (y - c) * e); await w(10); } cur = [x, y]; };
  const tap = async (s, z = 400) => { await p.locator(s).first().scrollIntoViewIfNeeded(); await glide(...mid(await box(s))); await p.mouse.down(); await w(110); await p.mouse.up(); await w(z); };
  const drag = async (f, t, k = 34) => { await glide(...f); await p.mouse.down(); await w(100); for (let i = 1; i <= k; i++) { const e = (q => q * q * (3 - 2 * q))(i / k); await p.mouse.move(f[0] + (t[0] - f[0]) * e, f[1] + (t[1] - f[1]) * e); await w(16); } cur = t; await w(100); await p.mouse.up(); await w(250); };
  await p.goto('http://127.0.0.1:8799/PascalSign/', { waitUntil: 'networkidle' }); await p.waitForTimeout(4500);
  await cdp.send('Animation.enable'); await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 / S }); on = true; const lp = loop();
  mark('home'); await w(900); await p.locator('label[for="archivo"]').scrollIntoViewIfNeeded(); await w(300);
  const fc = p.waitForEvent('filechooser', { timeout: 15000 }); await tap('label[for="archivo"]', 250); await (await fc).setFiles(PDF);
  await p.locator('.pagina').first().waitFor(); await w(300); mark('doc'); await w(1500);
  mark('firmar'); await tap('#btn-firmar', 600); await p.locator('#pad').waitFor(); mark('dibujar');
  const d = await box('#pad'), ox = d.x + 55, by = d.y + d.height * .6, pts = [];
  // "J" + run + flourish
  for (let i = 0; i <= 26; i++) { const t = i / 26; pts.push([ox + 44 - 6 * t - (t > .7 ? 60 * (t - .7) * 2 : 0), by - 62 + 92 * Math.min(t / .8, 1) - (t > .8 ? 40 * (t - .8) : 0)]); }
  for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push([ox + 8 + 50 * t, by + 22 - 22 * t - 10 * Math.sin(Math.PI * t)]); }
  let sx = ox + 58; for (const h of [14, 12, 52, 12, 15, 11, 44, 12, 13]) { const q = h > 40 ? 20 : 16; for (let i = 0; i <= 11; i++) { const t = i / 11; pts.push([sx + q * t + (h > 40 ? 6 * Math.sin(t * 6.283) : 0), by - h * Math.sin(Math.PI * t)]); } sx += q; }
  for (let i = 0; i <= 30; i++) { const t = i / 30; pts.push([sx + 22 * Math.sin(t * 2.6) - t * (sx - ox) * .85, by + 4 + 24 * Math.sin(t * 1.9)]); }
  await glide(...pts[0]); await p.mouse.down(); for (const q of pts) { await p.mouse.move(...q); await w(9); } await p.mouse.up(); cur = pts[pts.length - 1]; await w(500);
  mark('datos'); if (!(await p.locator('#nombre').inputValue())) await p.locator('#nombre').fill('Julián Rojas'); await p.locator('#sello-objeto').fill('Contrato de servicios'); await w(150);
  mark('usar'); await tap('#usar', 700); mark('acomodar');
  const pg = await box('.pagina'); let c = await box('.colocada'); let g = [c.x + c.width * .45, c.y + c.height * .4];
  const asa = mid(await box('.colocada .asa')); await drag(asa, [asa[0] - 34, asa[1] - 18], 20);
  c = await box('.colocada'); g = [c.x + c.width * .45, c.y + c.height * .4]; const tx = pg.x + pg.width * .09, ty = pg.y + pg.height * +(process.env.LINEA || .835) - c.height;
  await drag(g, [g[0] + tx - c.x, g[1] + ty - c.y]); await glide(pg.x + pg.width * .85, pg.y + pg.height * .12); await p.mouse.down(); await w(60); await p.mouse.up(); await w(900);
  mark('listo'); await tap('#btn-listo', 1100); mark('compartir'); await tap('#compartir', 300); await w(2200); mark('fin');
  on = false; await lp; fs.writeFileSync(W + '/frames.json', JSON.stringify(frames)); marks.S = S; fs.writeFileSync(W + '/marks.json', JSON.stringify(marks)); console.log('frames', n, JSON.stringify(Object.fromEntries(Object.entries(marks).map(([k, v]) => [k, k === 'S' ? v : +((v - frames[0]) / S).toFixed(2)]))));
  await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
