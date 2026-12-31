// Draws the invented signature on photographed-looking paper and cleans it with the published Pascal Sign code (limpiafirma.js).
// NODE_PATH=$(npm root -g) node foto.cjs <limpiafirma.js> "<svg path>" <out dir>
const { chromium } = require('playwright'), fs = require('fs'); const [LIB, D, OUT] = process.argv.slice(2);
(async () => { const b = await chromium.launch(), p = await b.newPage(); await p.goto('about:blank'); await p.addScriptTag({ path: LIB });
  const r = await p.evaluate(async D => {
    const W = 1200, H = 1500, mk = () => Object.assign(document.createElement('canvas'), { width: W, height: H }); let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const base = mk(), c = base.getContext('2d'); c.fillStyle = '#ece8de'; c.fillRect(0, 0, W, H);
    const fibra = c.getImageData(0, 0, W, H); for (let i = 0; i < fibra.data.length; i += 4) { const n = (rnd() - .5) * 9; for (let k = 0; k < 3; k++) fibra.data[i + k] += n; } c.putImageData(fibra, 0, 0);
    for (const [y, a] of [[1010, .16], [492, .09]]) { const g = c.createLinearGradient(0, y - 22, 0, y + 26); g.addColorStop(0, 'rgba(70,60,40,0)'); g.addColorStop(.48, `rgba(70,60,40,${a})`); g.addColorStop(.52, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, y - 22, W, 48); }
    const luz = x => { let g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, 'rgba(255,240,205,.35)'); g.addColorStop(.45, 'rgba(120,105,80,.10)'); g.addColorStop(1, 'rgba(45,42,60,.50)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.save(); x.filter = 'blur(46px)'; x.fillStyle = 'rgba(38,34,48,.38)'; x.beginPath(); x.moveTo(1300, 640); x.bezierCurveTo(980, 700, 860, 820, 800, 1010); x.bezierCurveTo(760, 1150, 700, 1330, 620, 1600); x.lineTo(1300, 1600); x.fill(); x.restore(); };
    const firma = (x, col) => { const q = new Path2D(D); x.save(); x.translate(110, 540); x.scale(.98, .98); x.rotate(-.05); x.strokeStyle = col; x.lineCap = x.lineJoin = 'round'; x.lineWidth = 8.5; x.stroke(q); x.globalAlpha = .5; x.lineWidth = 11; x.setLineDash([60, 90, 25, 120]); x.stroke(q); x.restore(); };
    const f = mk(), y = f.getContext('2d'); y.drawImage(base, 0, 0); firma(y, '#26379c'); luz(y); luz(c);
    const limpia = PascalLimpiaFirma.limpiar(f); const src = typeof limpia === 'string' ? limpia : limpia.toDataURL ? limpia.toDataURL() : limpia.src || JSON.stringify(Object.keys(limpia));
    return { vacia: base.toDataURL('image/jpeg', .9), foto: f.toDataURL('image/jpeg', .9), limpia: src }; }, D);
  const w = (n, s) => fs.writeFileSync(`${OUT}/${n}`, Buffer.from(s.split(',')[1], 'base64')); console.log(r.limpia.slice(0, 40)); w('papel.jpg', r.vacia); w('foto.jpg', r.foto); w('firma.png', r.limpia); await b.close(); })();
