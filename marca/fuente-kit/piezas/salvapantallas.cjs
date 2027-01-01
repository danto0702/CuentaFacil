// Animated screensaver: the flower makes one turn per minute (brand motion rule). 60 degrees = a seamless 10 s loop, repeated 6 times.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
(async () => {
  const { css, pieces } = JSON.parse(fs.readFileSync('piezas.json')), h = pieces.find(p => p.path.includes('salvapantallas')), N = 300, W = 3, b = await chromium.launch(), t = path.resolve('.tsalva.html'), out = path.resolve('../../kit-marca-pascalia/piezas/pantallas/salvapantallas-1920x1080.mp4');
  fs.writeFileSync(t, `<!doctype html><meta charset=utf-8><style>${css}</style><body>${h.html}`); const fr = [];
  await Promise.all([...Array(W).keys()].map(async k => { const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); await p.goto('file://' + t); for (let i = k; i < N; i += W) { await p.evaluate(a => { document.querySelector('#rot').style.transform = `rotate(${a}deg)`; }, i * 60 / N); fr[i] = await p.screenshot({ type: 'jpeg', quality: 95 }); } }));
  await b.close(); fs.unlinkSync(t); const d = fs.mkdtempSync('/tmp/salva'); fr.forEach((f, i) => fs.writeFileSync(`${d}/${String(i).padStart(3, '0')}.jpg`, f));
  spawn('ffmpeg', ['-y', '-v', 'error', '-framerate', '30', '-stream_loop', '5', '-i', `${d}/%03d.jpg`, '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: 'inherit' }).on('exit', c => { fs.rmSync(d, { recursive: true }); console.log('salvapantallas', c, fs.statSync(out).size); });
})();
