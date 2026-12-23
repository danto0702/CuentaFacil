// Kuadra presentation in 3D: one deterministic Three.js world driven only by window.seek(t). No clocks, no Math.random. Screens are real captures of the public demo (fictitious data).
import * as THREE from 'three';
import { TTFLoader } from './assets/vendor/TTFLoader.js';
import { Font } from './assets/vendor/FontLoader.js';
import { TextGeometry } from './assets/vendor/TextGeometry.js';
import { RoundedBoxGeometry } from './assets/vendor/RoundedBoxGeometry.js';
import { RoomEnvironment } from './assets/vendor/RoomEnvironment.js';

const W = innerWidth, H = innerHeight, WIDE = W > H;
document.body.classList.add(WIDE ? 'wide' : 'tall');
const T = await (await fetch('tools/timing.json')).json();
const S = Object.fromEntries(T.scenes.map(s => [s.id, s]));
const font = new Font(await new TTFLoader().loadAsync('assets/fonts/m800.ttf'));
await Promise.all([document.fonts.load('800 40px M'), document.fonts.load('600 40px I')]);

// ---------- helpers
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;
const ss = u => { u = clamp(u); return u * u * (3 - 2 * u); };
const io = u => { u = clamp(u); return u < .5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2; };
const out = u => 1 - (1 - clamp(u)) ** 3;
const back = u => { u = clamp(u); const c = 1.9; return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2; };
const bounce = u => { u = clamp(u); const n = 7.5625, d = 2.75; if (u < 1 / d) return n * u * u; if (u < 2 / d) return n * (u -= 1.5 / d) * u + .75; if (u < 2.5 / d) return n * (u -= 2.25 / d) * u + .9375; return n * (u -= 2.625 / d) * u + .984375; };
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Y = '#FFC107', G = '#1F1F1F', COL = ['#FFC107', '#29B6F6', '#26C281', '#FF7043'];
const mats = {};
const M = (c, r = .55, m = 0, o = {}) => mats[c + r + m + JSON.stringify(o)] ??= new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
const glow = (c, i = 1) => M(c, .5, 0, { emissive: c, emissiveIntensity: i });
function mesh(g, m, x = 0, y = 0, z = 0, p) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p?.add(o); return o; }
const rb = (w, h, d, r = .15) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const cyl = (r, h, n = 28, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n);
const sph = (r) => new THREE.SphereGeometry(r, 24, 18);
const grp = (p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); p?.add(g); return g; };
function text3(s, size, depth, mat, bevel = .06) {
  const g = new TextGeometry(s, { font, size, height: depth, curveSegments: 10, bevelEnabled: true, bevelThickness: bevel * size, bevelSize: bevel * size * .5, bevelSegments: 3 });
  g.computeBoundingBox(); const b = g.boundingBox; g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -depth / 2);
  const o = mesh(g, mat); o.userData.w = b.max.x - b.min.x; return o;
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function panel(w, h, tex, p, x, y, z) { const o = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: .7, transparent: true }), x, y, z, p); o.castShadow = false; return o; }

// ---------- renderer, light, sky
const cv = document.getElementById('gl');
const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
R.setPixelRatio(1); R.setSize(W, H, false);
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.1;
const scene = new THREE.Scene(); const HAZE = new THREE.Color('#F7D79A'); scene.fog = new THREE.Fog(HAZE, 80, 400);
const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
scene.traverse(() => {});
const cam = new THREE.PerspectiveCamera(38, W / H, .3, 2500);
const hemi = new THREE.HemisphereLight('#FFF1D0', '#6B7A4B', .55); scene.add(hemi);
const sun = new THREE.DirectionalLight('#FFD9A0', 2.7); sun.castShadow = true; sun.shadow.mapSize.set(WIDE ? 3072 : 3072, 3072); sun.shadow.bias = -.0004; sun.shadow.normalBias = .06; scene.add(sun, sun.target);
const SUN = V(-.62, .72, .5).normalize();
const sky = mesh(new THREE.SphereGeometry(1500, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec3 p;void main(){float h=clamp(p.y,0.,1.);vec3 a=vec3(.97,.84,.60),b=vec3(.98,.68,.33),c=vec3(.36,.52,.66);vec3 k=mix(a,b,smoothstep(0.,.16,h));k=mix(k,c,smoothstep(.12,.62,h));gl_FragColor=vec4(k,1.);}' }), 0, 0, 0, scene);
sky.castShadow = sky.receiveShadow = false;

// ---------- models (all face +x)
const RUB = M('#262626', .85), HUB = M('#D9D9D9', .35, .6), GLASS = M('#27323A', .12, .3), LITE = glow('#FFF3C4', 1.4), RED = glow('#E53935', .9);
function wheels(g, xs, z, r, w = .34) { const a = []; for (const x of xs) for (const s of [-1, 1]) { const o = grp(g, x, r, s * z); const t = mesh(cyl(r, w), RUB, 0, 0, 0, o); t.rotation.x = Math.PI / 2; const h = mesh(cyl(r * .55, w + .04, 5), HUB, 0, 0, 0, o); h.rotation.x = Math.PI / 2; a.push(o); } g.userData.wheels = a; g.userData.wr = r; }
function lights(g, x0, x1, y, z) { for (const s of [-1, 1]) { mesh(rb(.12, .24, .42, .05), LITE, x1, y, s * z, g); mesh(rb(.12, .24, .36, .05), RED, x0, y, s * z, g); } }
function car(c) { const g = new THREE.Group(); mesh(rb(4.2, .85, 1.85, .3), M(c, .35, .15), 0, .82, 0, g); mesh(rb(2.3, .8, 1.6, .32), GLASS, -.2, 1.5, 0, g); mesh(rb(1.7, .14, 1.5, .07), M(c, .35, .15), -.2, 1.9, 0, g); wheels(g, [-1.3, 1.3], .86, .42); lights(g, -2.08, 2.08, .9, .62); return g; }
function van(c, band = Y) { const g = new THREE.Group(); mesh(rb(3.7, 2, 2, .22), M(c, .4, .05), -.75, 1.55, 0, g); mesh(rb(1.6, 1.05, 1.95, .28), M(c, .4, .05), 1.75, 1.05, 0, g); mesh(rb(1.2, .85, 1.8, .25), GLASS, 1.45, 1.9, 0, g); mesh(rb(3.72, .32, 2.03, .05), M(band), -.75, 1.3, 0, g); wheels(g, [-1.6, 1.6], .92, .46); lights(g, -2.6, 2.53, .95, .7); return g; }
function truck(c) { const g = new THREE.Group(); mesh(rb(5, 2.7, 2.4, .12), M('#F4F1EA', .6), -1, 2.2, 0, g); mesh(rb(5.02, .4, 2.43, .05), M(Y), -1, 1.6, 0, g); mesh(rb(1.8, 2.1, 2.3, .3), M(c, .4, .1), 2.6, 1.7, 0, g); mesh(rb(.5, .85, 2, .1), GLASS, 3.3, 2.2, 0, g); mesh(rb(6.8, .3, 1.8, .1), M(G), 0, .7, 0, g); wheels(g, [-2.6, -1.4, 2.4], 1.02, .55, .4); lights(g, -3.5, 3.5, 1, .8); return g; }
function bus(c) { const g = new THREE.Group(); mesh(rb(7.6, 2.5, 2.4, .35), M(c, .4, .08), 0, 1.85, 0, g); mesh(rb(6.9, .85, 2.46, .12), GLASS, -.1, 2.25, 0, g); mesh(rb(.3, 1.2, 2.1, .1), GLASS, 3.72, 2.1, 0, g); for (let i = -2; i <= 2; i++) mesh(rb(.16, .9, 2.5, .03), M(c, .4, .08), i * 1.35, 2.25, 0, g); wheels(g, [-2.4, 2.4], 1.05, .55, .4); lights(g, -3.78, 3.8, 1.1, .8); return g; }
function person(o = {}) {
  const { shirt = '#29B6F6', pants = '#37474F', skin = '#C68863', cap, helmet, vest, pack } = o; const g = new THREE.Group(); const P = g.userData;
  P.legs = [-1, 1].map(s => { const l = grp(g, 0, .82, s * .17); mesh(new THREE.CapsuleGeometry(.14, .55, 6, 12), M(pants), 0, -.4, 0, l); mesh(rb(.42, .17, .24, .08), M('#2B2B2B'), .07, -.75, 0, l); return l; });
  mesh(new THREE.CapsuleGeometry(.33, .5, 8, 18), M(shirt), 0, 1.25, 0, g);
  if (vest) { mesh(new THREE.CapsuleGeometry(.355, .36, 8, 18), M('#FF9800', .6), 0, 1.25, 0, g); mesh(cyl(.372, .1), glow('#FFF59D', .5), 0, 1.2, 0, g); }
  P.arms = [-1, 1].map(s => { const a = grp(g, 0, 1.58, s * .4); mesh(new THREE.CapsuleGeometry(.105, .5, 6, 12), M(shirt), 0, -.3, 0, a); mesh(sph(.12), M(skin), 0, -.66, 0, a); return a; });
  const h = P.head = grp(g, 0, 2.12, 0); mesh(sph(.34), M(skin, .7), 0, 0, 0, h); for (const s of [-1, 1]) mesh(sph(.045), M('#1b1b1b', .3), .31, .04, s * .12, h);
  if (cap) { const d = mesh(new THREE.SphereGeometry(.365, 24, 12, 0, 7, 0, 1.45), M(cap), 0, .03, 0, h); mesh(rb(.4, .06, .5, .03), M(cap), .42, .08, 0, h); }
  else if (helmet) { mesh(new THREE.SphereGeometry(.4, 24, 12, 0, 7, 0, 1.5), M(helmet, .3), 0, .05, 0, h); mesh(cyl(.47, .05), M(helmet, .3), .05, .08, 0, h); }
  else mesh(new THREE.SphereGeometry(.365, 24, 12, 0, 7, 0, 1.35), M('#2A1B14', .9), -.04, .04, 0, h);
  if (pack) mesh(rb(.32, .7, .55, .12), M(pack), -.42, 1.3, 0, g);
  return g;
}
function moto(c) { const g = new THREE.Group(); wheels(g, [-.75, .75], 0.0001, .4, .16); mesh(rb(1.2, .4, .34, .15), M(c, .35, .2), 0, .85, 0, g); mesh(rb(.7, .16, .36, .07), M(G), -.35, 1.1, 0, g); const f = mesh(cyl(.05, .95), HUB, .68, .85, 0, g); f.rotation.z = .3; mesh(rb(.08, .08, .8, .03), M(G), .5, 1.3, 0, g); const p = person({ shirt: '#455A64', helmet: c }); p.position.set(-.2, .28, 0); p.userData.legs.forEach(l => l.rotation.z = 1.1); p.userData.arms.forEach(a => a.rotation.z = 1.1); g.add(p); mesh(rb(.55, .5, .6, .06), M(Y), -.95, 1.4, 0, g); return g; }
function tree(k, x, z, p) { const g = grp(p, x, 0, z); const s = .8 + rnd() * .8; g.scale.setScalar(s); mesh(cyl(.28, 2, 10, .2), M('#7A5A3C', .9), 0, 1, 0, g); const c = ['#6E9A4B', '#83AB55', '#5C8A4A', '#A7B955'][Math.floor(rnd() * 4)]; if (k) { mesh(new THREE.IcosahedronGeometry(1.7, 1), M(c, .9, 0, { flatShading: true }), 0, 3.2, 0, g); mesh(new THREE.IcosahedronGeometry(1.1, 1), M(c, .9, 0, { flatShading: true }), .9, 4.2, .4, g); } else for (let i = 0; i < 3; i++) mesh(new THREE.ConeGeometry(1.8 - i * .45, 2, 9), M(c, .9, 0, { flatShading: true }), 0, 2.6 + i * 1.15, 0, g); return g; }
const winTex = [0, 1].map(k => canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = k ? '#FFD98A' : '#5E7480'; c.fillRect(26, 24, 76, 80); c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(26, 24, 34, 80); }));
winTex.forEach(t => t.wrapS = t.wrapT = THREE.RepeatWrapping);
function building(w, h, d, c, p, x, z) {
  const g = grp(p, x, 0, z); const tx = winTex[rnd() < .3 ? 1 : 0]; const side = (a) => { const t = tx.clone(); t.repeat.set(Math.max(1, Math.round(a / 2.6)), Math.max(1, Math.round(h / 3))); t.needsUpdate = true; return new THREE.MeshStandardMaterial({ map: t, color: c, roughness: .8 }); };
  const A = side(d), B = side(w), P = M(c, .85); const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [A, A, P, P, B, B]); o.position.y = h / 2; o.castShadow = o.receiveShadow = true; g.add(o);
  mesh(new THREE.BoxGeometry(w + .5, .5, d + .5), M('#EDE6D6', .8), 0, h + .2, 0, g); if (rnd() < .6) mesh(rb(1.6, 1.2, 1.6, .1), M('#B9B2A3'), w * .2, h + 1, 0, g); return g;
}
const BC = ['#F6E7CB', '#F3C98B', '#E9A46A', '#FFFFFF', '#D9E2DC', '#F2B8A0'];
const roll = (g, dist) => g.userData.wheels?.forEach(w => w.rotation.z = -dist / g.userData.wr);
function screen(w, h, cw, ch, p) { // canvas-backed screen: w,h world size; cw,ch pixels
  const c = document.createElement('canvas'); c.width = cw; c.height = ch; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.generateMipmaps = true;
  const o = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, fog: false }), 0, 0, 0, p); o.castShadow = o.receiveShadow = false; return { c, x: c.getContext('2d'), t, o, cw, ch };
}
// crop = [x, y, w] in source pixels; ring = [x, y, w, h, colour, progress]
function draw(s, im, crop, ring, on = 1) {
  const g = s.x; g.fillStyle = '#FFFDF7'; g.fillRect(0, 0, s.cw, s.ch); g.imageSmoothingQuality = 'high'; const k = s.cw / crop[2]; if (im) g.drawImage(im, -crop[0] * k, -crop[1] * k, im.width * k, im.height * k);
  if (ring && ring[6] && ring[5] > 0) { g.fillStyle = `rgba(20,20,20,${.88 * clamp(ring[5] * 3)})`; g.beginPath(); g.rect(0, 0, s.cw, s.ch); g.roundRect((ring[0] - crop[0]) * k, (ring[1] - crop[1]) * k, ring[2] * k, ring[3] * k, 26); g.fill('evenodd'); } // spotlight
  if (ring && ring[5] > 0) { const [x, y, w, h, c, u] = ring, e = lerp(60, 0, out(u)); g.strokeStyle = c; g.lineWidth = 12; g.globalAlpha = clamp(u * 2); g.beginPath(); g.roundRect((x - crop[0]) * k - e, (y - crop[1]) * k - e, w * k + 2 * e, h * k + 2 * e, 26); g.stroke(); g.globalAlpha = 1; }
  if (on < 1) { g.fillStyle = `rgba(20,20,20,${1 - on})`; g.fillRect(0, 0, s.cw, s.ch); } s.t.needsUpdate = true;
}
const L3 = (a, b, u) => a.map((v, i) => lerp(v, b[i], u));
const img = {}; await Promise.all(['m1-ruta', 'm3-hoja', 'm4-efectivo', 'm5-registrado', 'm6-sin-enviar', 'm7-enviado', 'm8-caja', 'd-caja', 'd-verificacion', 'd-reportes'].map(async n => { img[n] = await createImageBitmap(await (await fetch(`assets/plataforma/${n}.jpg`)).blob()); }));
const ESPR = [60, 1470, 780, 100, Y, 0]; // expected cash row on m8-caja
const RED_ = '#E53935', GRN = '#26C281';

// ---------- shared pieces
const face = (p, k) => { const h = p.userData.head; p.userData.mouth = grp(h, .315, -.13, 0); const m = mesh(new THREE.TorusGeometry(.1, .022, 8, 18, Math.PI), M('#5B2A1E', .6), 0, 0, 0, p.userData.mouth); m.rotation.y = Math.PI / 2; mood(p, k); return p; };
const mood = (p, k) => { p.userData.mouth.scale.y = k; p.userData.mouth.position.y = k > 0 ? -.18 : -.13; }; // 1 sad .. -1 smile
const FRONT = -Math.PI / 2, OUTFIT = { shirt: '#1E88E5', pants: '#37474F', skin: '#C68863', cap: Y };
const GOLD = M('#FFC83D', .25, .75), dG = new TextGeometry('$', { font, size: .34, height: .1, curveSegments: 6, bevelEnabled: false }); { dG.computeBoundingBox(); const b = dG.boundingBox; dG.translate(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, -.05); }
const coin = p => { const g = grp(p); mesh(cyl(.3, .08, 30), GOLD, 0, 0, 0, g).rotation.x = Math.PI / 2; mesh(new THREE.TorusGeometry(.27, .035, 8, 30), M('#E09F00', .3, .7), 0, 0, .04, g); mesh(dG, M('#B87900', .4, .6), 0, 0, 0, g); g.userData = { a: rnd(), b: rnd(), c: rnd(), d: rnd() }; return g; };
const billT = canvasTex(420, 200, (c, w, h) => { c.fillStyle = '#A5D6A7'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2E7D32'; c.lineWidth = 12; c.strokeRect(14, 14, w - 28, h - 28); c.fillStyle = '#2E7D32'; c.beginPath(); c.arc(w / 2, h / 2, 58, 0, 7); c.fill(); c.fillStyle = '#E8F5E9'; c.font = '800 84px M'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$', w / 2, h / 2 + 5); });
const bill = p => { const g = grp(p); const o = mesh(new THREE.BoxGeometry(1.3, .05, .62), [M('#8BC58E'), M('#8BC58E'), new THREE.MeshStandardMaterial({ map: billT, roughness: .8 }), M('#8BC58E'), M('#8BC58E'), M('#8BC58E')], 0, 0, 0, g); g.userData = { a: rnd(), b: rnd(), c: rnd() }; return g; };
const FW = 3.2, FH = FW * 1948 / 900;
const phoneOf = p => { const g = grp(p); mesh(rb(FW + .26, FH + .3, .3, .32), M('#1B1B1B', .3, .4), 0, 0, -.17, g); const s = screen(FW, FH, 1080, Math.round(1080 * 1948 / 900), g); s.o.position.z = .012; g.userData.s = s; return g; };
const tapO = () => { const g = new THREE.Group(); const mt = new THREE.MeshBasicMaterial({ color: G, transparent: true, opacity: .4, toneMapped: false, depthWrite: false }); const a = new THREE.Mesh(new THREE.CircleGeometry(.24, 32), mt); const b = new THREE.Mesh(new THREE.RingGeometry(.26, .32, 40), mt.clone()); g.add(a, b); g.userData = { a, b }; return g; };
const pxy = (x, y) => [(x / 900 - .5) * FW, (.5 - y / 1948) * FH];
const spk = (p, n) => Array.from({ length: n }, () => { const o = mesh(new THREE.OctahedronGeometry(.07 + rnd() * .09, 0), glow('#FFD54F', 2), 0, 0, 0, p); o.castShadow = false; o.userData = { a: rnd(), b: rnd(), c: rnd() }; return o; });
const txtT = (s, w, col, bg) => canvasTex(w, 170, (c, W_, H_) => { c.fillStyle = bg; c.beginPath(); c.roundRect(0, 0, W_, H_, 50); c.fill(); c.font = '800 92px M'; c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, W_ / 2, 90); });

// ---------- SET A: the end of the day at the table (cash box, notebook)
const A = grp(scene); { const f = mesh(new THREE.PlaneGeometry(110, 80), M('#C79A66', .8), 0, 0, 0, A); f.rotation.x = -Math.PI / 2; mesh(new THREE.BoxGeometry(110, 40, .4), M('#EBCF9B', .95), 0, 20, -7, A); mesh(new THREE.BoxGeometry(110, .7, .3), M('#FFFFFF', .7), 0, .35, -6.7, A); }
{ const w = grp(A, WIDE ? -6.5 : -3.1, 8.6, -6.6); mesh(rb(3.6, 3.6, .3, .08), M('#FFFFFF', .6), 0, 0, 0, w); mesh(rb(3.1, 3.1, .32, .02), glow('#2B3A67', .35), 0, 0, .02, w); mesh(sph(.42), glow('#FFF3C4', 1.4), .7, .6, .2, w); mesh(rb(.12, 3.2, .4, .02), M('#FFFFFF', .6), 0, 0, .05, w); mesh(rb(3.2, .12, .4, .02), M('#FFFFFF', .6), 0, 0, .05, w); }
mesh(rb(10, .3, 4.6, .1), M('#8D5B35', .55), 0, 2.7, .6, A); for (const s of [-1, 1]) for (const z of [-1.2, 2.4]) mesh(cyl(.14, 2.6), M('#6D4426', .6), s * 4.4, 1.3, z, A);
const TY = 2.86; const cob = face(person(OUTFIT), 1); cob.scale.setScalar(2.35); cob.position.set(0, 0, -2.5); cob.rotation.y = FRONT; A.add(cob);
const box = grp(A, WIDE ? 2.7 : 1.75, TY, 1.1); { const m = M('#2E7D32', .4, .2); mesh(rb(2.5, .12, 1.7, .05), m, 0, .06, 0, box); for (const s of [-1, 1]) { mesh(rb(.12, .75, 1.7, .04), m, s * 1.2, .4, 0, box); mesh(rb(2.5, .75, .12, .04), m, 0, .4, s * .8, box); } mesh(rb(.08, .6, 1.5, .03), m, .1, .36, 0, box); const lid = grp(box, 0, .78, -.8); mesh(rb(2.5, 1.6, .12, .05), m, 0, .8, 0, lid); lid.rotation.x = -.25; mesh(rb(.5, .2, .1, .04), GOLD, 0, 1.35, .1, lid); }
const note = grp(A, WIDE ? -2.5 : -1.7, TY, 1.4); note.rotation.y = .18; const noteT = canvasTex(620, 800, (c, w, h) => { c.fillStyle = '#FFFDF2'; c.fillRect(0, 0, w, h); c.strokeStyle = '#BBD3E8'; c.lineWidth = 3; for (let y = 90; y < h; y += 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } c.strokeStyle = '#E57373'; c.beginPath(); c.moveTo(80, 0); c.lineTo(80, h); c.stroke(); c.strokeStyle = '#263A8C'; c.lineWidth = 7; c.lineCap = 'round'; for (let r = 0; r < 9; r++) { c.beginPath(); for (let i = 0; i < 24; i++) c.lineTo(110 + i * (9 + (r % 3) * 2), 82 + r * 64 + Math.sin(i * 1.7 + r * 3) * 13); c.stroke(); if (r % 4 === 2) { c.strokeStyle = '#D32F2F'; c.beginPath(); c.moveTo(100, 78 + r * 64); c.lineTo(380, 70 + r * 64); c.stroke(); c.strokeStyle = '#263A8C'; } else { c.font = '800 46px M'; c.fillStyle = '#263A8C'; c.fillText(['?', '5.000', '', '10.000'][r % 4], 440, 86 + r * 64); } } });
mesh(rb(3.4, .1, 2.2, .04), M('#B71C1C', .6), 0, .05, 0, note); for (const s of [-1, 1]) { const p = panel(1.6, 2.06, noteT, note, s * .82, .115, 0); p.rotation.x = -Math.PI / 2; } for (let i = 0; i < 9; i++) { const r = mesh(new THREE.TorusGeometry(.09, .022, 8, 16), HUB, 0, .13, -.9 + i * .225, note); r.rotation.y = 0; }
const flyT = canvasTex(256, 330, (c, w, h) => { c.fillStyle = '#FFFDF2'; c.fillRect(0, 0, w, h); c.strokeStyle = '#263A8C'; c.lineWidth = 6; for (let r = 0; r < 7; r++) { c.beginPath(); for (let i = 0; i < 18; i++) c.lineTo(26 + i * 10, 44 + r * 40 + Math.sin(i * 1.9 + r) * 9); c.stroke(); } });
const fly = Array.from({ length: 16 }, () => { const o = mesh(new THREE.PlaneGeometry(.95, 1.22), new THREE.MeshStandardMaterial({ map: flyT, side: THREE.DoubleSide, roughness: .8, emissive: '#fff', emissiveMap: flyT, emissiveIntensity: .2 }), 0, 0, 0, A); o.userData = { a: rnd(), b: rnd(), c: rnd() }; return o; });
const coins = Array.from({ length: 26 }, () => coin(A)), bills = Array.from({ length: 12 }, () => bill(A));
const minus = grp(A); minus.add(text3('−$5.000', WIDE ? 1.55 : 1.02, .5, [M(RED_, .35), M('#7F1D1D', .5)]));
const asks = [['¿Quién pagó?', 760], ['¿Cuánto se gastó?', 980], ['¿Quedó anotado?', 930]].map(([s, w], i) => { const g = grp(A); const p = new THREE.Mesh(new THREE.PlaneGeometry(w / 255, 170 / 255), new THREE.MeshBasicMaterial({ map: txtT(s, w, i === 1 ? G : '#fff', ['#C62828', Y, '#37474F'][i]), transparent: true, toneMapped: false, fog: false })); g.add(p); return g; });
const phA = phoneOf(A), sparkA = spk(A, 34), halo = new THREE.PointLight('#FFC94D', 0, 18, 1.3); A.add(halo); const okS = new THREE.Shape([[-.85, .05], [-.45, .45], [-.12, .1], [.75, 1], [1.15, .6], [-.12, -.7]].map(p => new THREE.Vector2(...p))); const ok = grp(A); mesh(new THREE.ExtrudeGeometry(okS, { depth: .3, bevelEnabled: true, bevelSize: .05, bevelThickness: .05 }), M(GRN, .35), -.12, -.15, 0, ok);
const word = grp(A); word.add(text3('Kuadra', WIDE ? 1.2 : .98, .4, [M(Y, .35), M(G, .5)]));

// ---------- SET B: the route (street with shops, motorbike, antenna)
const B = grp(scene, 400, 0, 0); { const g = mesh(new THREE.PlaneGeometry(600, 300), M('#B9C98C', .95), 0, -.06, 0, B); g.rotation.x = -Math.PI / 2; const r = mesh(new THREE.PlaneGeometry(600, 7), M('#55565B', .9), 0, 0, 0, B); r.rotation.x = -Math.PI / 2; for (let i = -40; i < 40; i++) { const l = mesh(new THREE.PlaneGeometry(1.8, .2), M('#FFFFFF', .8), i * 4, .02, 0, B); l.rotation.x = -Math.PI / 2; l.castShadow = false; } mesh(new THREE.BoxGeometry(600, .3, 4), M('#E6DDCB', .9), 0, .12, -5.5, B); }
const SHOPS = [['Droguería', '#26A69A', '#F6E7CB'], ['Ferretería', '#EF6C00', '#D9E2DC'], ['Panadería', '#C62828', '#F3C98B'], ['Papelería', '#5E35B1', '#FFFFFF'], ['Cafetería', '#6D4C41', '#F2B8A0']];
for (let i = -5; i < 12; i++) { const [s, col, wall] = SHOPS[(i + 10) % 5]; const g = grp(B, i * 6.4, 0, -10.2); mesh(rb(5.9, 5.4, 5, .08), M(wall, .85), 0, 2.7, 0, g); mesh(rb(6.1, .35, 5.2, .06), M('#EDE6D6', .8), 0, 5.5, 0, g); mesh(rb(1.3, 2.5, .1, .04), M('#6D4426', .6), -1.6, 1.4, 2.52, g); mesh(rb(2.5, 1.7, .1, .04), GLASS, .95, 1.8, 2.52, g); for (let k = 0; k < 8; k++) mesh(rb(.7, .1, 1.3, .03), M(k % 2 ? '#FFFFFF' : col, .6), -2.45 + k * .7, 3.15, 3, g).rotation.x = .38; panel(4.4, .95, canvasTex(790, 170, (c, w, h) => { c.fillStyle = col; c.beginPath(); c.roundRect(0, 0, w, h, 30); c.fill(); c.font = '800 100px M'; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, w / 2, 90); }), g, 0, 4.3, 2.56); }
for (let i = 0; i < 26; i++) tree(rnd() < .6, -40 + i * 5.5 + rnd() * 3, -17 - rnd() * 9, B); for (let i = 0; i < 16; i++) building(11, 14 + rnd() * 18, 10, BC[Math.floor(rnd() * 6)], B, -70 + i * 13, -40 - rnd() * 12);
const bike = moto('#1E88E5'); bike.scale.setScalar(1.75); bike.position.z = 1; B.add(bike); const phB = phoneOf(B), tap = tapO(); phB.add(tap); tap.position.z = .06;
const ant = grp(B); { mesh(cyl(.14, 6, 12, .07), M('#90A4AE', .4, .5), 0, 3, 0, ant); mesh(cyl(.5, .3), M('#607D8B', .5), 0, .15, 0, ant); mesh(sph(.28), M(RED_, .3), 0, 6.1, 0, ant); } const waves = [1, 1.7, 2.4].flatMap((r, i) => [0, Math.PI].map(a => { const m = mesh(new THREE.TorusGeometry(r, .11, 10, 30, 1.3), new THREE.MeshStandardMaterial({ color: GRN, emissive: GRN, emissiveIntensity: .7, transparent: true }), 0, 6.1, 0, ant); m.rotation.z = a - .65; m.castShadow = false; m.userData.i = i; return m; }));
const noSig = grp(ant, 0, 6.1, .5); for (const s of [-1, 1]) mesh(rb(3, .55, .4, .12), M(RED_, .4), 0, 0, 0, noSig).rotation.z = s * Math.PI / 4;

// ---------- SET C: the owner's desk
const C = grp(scene, 800, 0, 0); { const f = mesh(new THREE.PlaneGeometry(110, 80), M('#D8B98A', .8), 0, 0, 0, C); f.rotation.x = -Math.PI / 2; mesh(new THREE.BoxGeometry(110, 40, .4), M('#F4EAD6', .95), 0, 20, -6, C); mesh(new THREE.BoxGeometry(110, .7, .3), M('#FFFFFF', .7), 0, .35, -5.7, C); }
mesh(rb(14, .28, 4.4, .08), M('#9C6B41', .55), 0, 2.4, .2, C); for (const s of [-1, 1]) for (const z of [-1.4, 1.8]) mesh(cyl(.12, 2.3), M(G, .5, .3), s * 6.4, 1.2, z, C);
const SW = WIDE ? 9.6 : 5.4, SH = WIDE ? 6 : 6.6, MY = 3.35 + SH / 2; const mon = grp(C, 0, MY, -.4); mesh(rb(SW + .34, SH + .34, .3, .16), M('#1B1B1B', .4, .2), 0, 0, -.17, mon); mesh(rb(1.2, 1.6, .24, .08), M('#2A2A2A', .4, .4), 0, -SH / 2 - .5, -.3, mon); mesh(rb(3, .14, 1.7, .07), M('#2A2A2A', .4, .4), 0, 2.61 - MY, -.1, mon); const ms = screen(SW, SH, WIDE ? 1600 : 1100, WIDE ? 1000 : Math.round(1100 * SH / SW), mon); ms.o.position.z = .02;
mesh(rb(3.2, .12, 1, .05), M('#F4F1EA', .5), -.2, 2.6, 1.6, C); mesh(cyl(.32, .75), M(Y, .4), -3, 2.92, 1.4, C); const owner = face(person({ shirt: Y, pants: '#263238', skin: '#8D5B3E' }), -1); owner.scale.setScalar(2.4); owner.position.set(SW / 2 + 1.9, 0, 1.2); owner.rotation.y = FRONT - .5; C.add(owner);

// ---------- camera
const hw = Math.tan(cam.fov * Math.PI / 360) * Math.min(1, W / H);
function place(o) {
  const r = o.r, d = r / hw, ce = Math.cos(o.el); const p = V(Math.sin(o.az) * ce, Math.sin(o.el), Math.cos(o.az) * ce).multiplyScalar(d).add(o.t); if (p.y < .4) p.y = .4;
  if (o.shake) p.add(V(Math.sin(o.shake * 91) * .06 * o.shake, Math.cos(o.shake * 77) * .08 * o.shake, 0));
  cam.position.copy(p); cam.up.set(0, 1, 0); cam.lookAt(o.t); cam.updateMatrixWorld(); scene.fog.near = 70; scene.fog.far = 260;
  const R0 = o.sh ?? 15; const c = sun.shadow.camera; c.left = c.bottom = -R0; c.right = c.top = R0; c.near = 1; c.far = R0 * 6 + 60; c.updateProjectionMatrix(); sun.target.position.copy(o.t); sun.position.copy(o.t).addScaledVector(SUN, R0 * 2.6); sun.target.updateMatrixWorld(); sky.position.copy(p);
}
const mixC = (a, b, k) => ({ t: a.t.clone().lerp(b.t, k), az: lerp(a.az, b.az, k), el: lerp(a.el, b.el, k), r: Math.exp(lerp(Math.log(a.r), Math.log(b.r), k)), sh: a.sh });
const v2 = a => Array.isArray(a) ? a[WIDE ? 1 : 0] : a; const c3 = (x, y, z, az, el, r) => ({ t: V(v2(x), v2(y), z), az, el, r: v2(r) });

// ---------- DOM layer and cues
const $ = id => document.getElementById(id);
const pop = (el, u, dy = 40) => { el.style.opacity = clamp(u * 2); el.style.transform = `translateY(${(1 - out(u)) * dy}px) scale(${lerp(.86, 1, back(u))})`; };
const at = (n, f) => S[n].vo[0] + S[n].vo[1] * f;
const NO = at('p1', .74), Q = [at('p2', .02), at('p2', .3), at('p2', .62)], UP = S.p3.start + .1, KU = at('p3', .12), OKT = at('p3', .72), CARD = at('p4', .5), AMT = at('p4', .8), T1 = at('p5', .06), T2 = at('p5', .28), T3 = at('p5', .52), REG = at('p5', .62), OFF = S.p6.start + .1, BACK = at('p6', .74), ESP = at('p7', .56), LOW = at('p8', .72), VER = S.p9.start, REP = at('p9', .66);
const TAG = { p4: 'Tu ruta <b>del día</b>', p5: 'Cobro <b>en segundos</b>', p6: 'Funciona <b>sin señal</b>', p7: 'Caja <b>al día</b>', p8: 'El dueño <b>lo ve todo</b>', p9: 'Pagos digitales <b>y reportes</b>' };
window.DUR = T.total; const sets = [A, B, C];
const PX = WIDE ? 3.1 : 0; // the phone sits at the right in the horizontal version
window.seek = t => {
  let k = T.scenes.length - 1; while (k > 0 && t < T.scenes[k].start) k--; const s = T.scenes[k], id = s.id, lt = t - s.start, u = clamp(lt / s.dur), g = (t0, w = .45) => clamp((t - t0) / w);
  const set = { p4: B, p5: B, p6: B, p8: C, p9: C, c: C }[id] ?? A; sets.forEach(o => { o.visible = o === set; }); let shot; R.toneMappingExposure = 1.06; hemi.intensity = .6; let gloom = 0;
  if (set === A) {
    const late = id === 'p7', p3 = id === 'p3'; gloom = late ? 0 : p3 ? 1 - ss((t - UP) / .8) : ss((t - NO + .2) / .5); R.toneMappingExposure = lerp(1.08, .72, gloom);
    const sad = late || (p3 && t > KU) ? -1 : t > NO ? 1 : -.4; mood(cob, sad); const hands = t > NO && !late && !p3 ? back(g(NO + .1, .4)) : 0; cob.userData.arms.forEach((a, i) => { a.rotation.z = lerp(late ? 2.6 * back(g(ESP, .5)) + .3 : 1 + .25 * Math.sin(t * 9 + i * 3), 2.75, hands); a.rotation.x = hands * (i ? -.35 : .35) + (late ? (i ? .6 : -.6) * back(g(ESP, .5)) : 0); }); cob.userData.head.rotation.z = -.3 * (late ? 0 : 1 - hands * .4); cob.userData.head.rotation.y = hands * .3 * Math.sin(t * 5);
    coins.forEach((c, i) => { const d = c.userData, t0 = late ? S.p7.start + .5 + i * .07 : -.4 + i * .075, v = clamp((t - t0) / .5), w = v * v; c.visible = v > 0; const X = box.position.x + (d.a - .5) * 1.1 + (i % 2 ? .55 : -.5), Z = box.position.z + (d.b - .5) * 1; c.position.set(X, lerp(11, TY + .22 + Math.floor(i / 7) * .1, w), Z); c.rotation.set(v < 1 ? t * 9 + i : Math.PI / 2 + (d.c - .5) * .4, v < 1 ? t * 6 : 0, d.d * 6); });
    bills.forEach((b, i) => { const d = b.userData; b.position.set(lerp(-.1, .25, d.a) + (WIDE ? .2 : -.05), TY + .04 + i * .055, 2.35 + d.b * .12); b.rotation.set(0, (d.c - .5) * .5, 0); b.visible = true; });
    const mv = g(NO, .3); minus.visible = mv > 0 && t < Q[0] + .05; minus.scale.setScalar(lerp(3, 1, out(mv))); minus.position.set(0, WIDE ? 7 : 8.7, 1.4); minus.rotation.set(-.05, .12 * Math.sin(t * 3), .03);
    asks.forEach((a, i) => { const v = g(Q[i], .4), x = ss((t - UP) / .35); a.visible = v > 0 && x < 1 && (id === 'p2' || p3); a.position.set(WIDE ? [-4.5, 0, 4.4][i] : [-.75, .55, -.2][i], WIDE ? [8, 9.1, 8][i] : [10.6, 9.4, 8.2][i], 1.6); a.scale.setScalar(Math.max(.01, back(v) * (1 - x)) * (WIDE ? 1.15 : 1)); a.rotation.z = [.05, -.04, .03][i] + .02 * Math.sin(t * 3 + i); });
    fly.forEach((f, i) => { const d = f.userData; if (id === 'p2') { const v = clamp((t - S.p2.start - .1 - d.a * 2.4) / 1.5); f.visible = v > 0 && v < 1; f.position.set(note.position.x + (d.b - .5) * 9 * v, TY + .4 + Math.sin(Math.PI * Math.pow(v, .7)) * (2.5 + 2.5 * d.c), 1 + (d.c - .3) * 3 * v); } else if (p3) { const v = clamp((t - UP - d.a * .8) / .8), e = io(v); f.visible = v > 0 && v < 1; f.position.set(lerp((d.b - .5) * 9, 0, e), lerp(3 + d.c * 5, 6.4, e), lerp(3, 1.9, e)); } else f.visible = false; f.rotation.set(t * 3 * d.a + i, t * 3 * d.b, i); if (p3) f.scale.setScalar(lerp(1, .25, clamp((t - UP - d.a * .8) / .8))); else f.scale.setScalar(1); });
    const pu = p3 ? out(g(UP, .9)) : late ? 1 : 0; phA.visible = pu > 0; if (p3) { phA.position.set(0, lerp(1.5, WIDE ? 5.35 : 6.9, pu), 2.2); phA.rotation.set(0, (1 - pu) * 6.28 + .12 * Math.sin(t * 2), 0); phA.scale.setScalar(lerp(.3, WIDE ? .7 : .74, pu)); draw(phA.userData.s, img['m1-ruta'], [0, 0, 900]); }
    if (late) { const e = io(g(S.p7.start, .7)); phA.position.set(WIDE ? -2.7 : 0, lerp(3, WIDE ? 5.75 : 6.7, e), WIDE ? 2.6 : 2.9); phA.rotation.set(0, WIDE ? .16 : -.05 + .05 * Math.sin(t), 0); phA.scale.setScalar(WIDE ? .88 : .82); }
    if (late) { const r = ESPR.slice(); r[5] = (t - ESP) / .35; draw(phA.userData.s, img['m8-caja'], [0, 0, 900], r); }
    word.visible = p3 && t > KU; word.scale.setScalar(Math.max(.01, back(g(KU, .45)))); word.position.set(0, WIDE ? 8.15 : 9.85, 2.6); word.rotation.y = .1 * Math.sin(t * 2); const kv = p3 ? g(OKT, .4) : late ? g(ESP + .3, .4) : 0; ok.visible = kv > 0; ok.scale.setScalar(Math.max(.01, back(kv)) * 1.15); ok.position.set(box.position.x + (WIDE ? 0 : .1), TY + 1.75, box.position.z + .9);
    halo.intensity = p3 ? 40 * g(UP, .5) : 0; halo.position.set(0, 7, 4); sparkA.forEach(o => { const d = o.userData, a = d.a * 6.28 + t * 1.6, q = (d.c + t * .6) % 1; o.visible = p3 && t > UP; o.position.set(phA.position.x + Math.cos(a) * (1.8 + q * 1.8), phA.position.y + (d.b - .5) * 6 + q, 2.2 + Math.sin(a) * (1 + q)); o.scale.setScalar(1.3 - q); });
    if (WIDE) cob.position.x = late ? 1.5 : 0;
    const a0 = c3(0, [4.6, 4.7], .8, -.3, .3, [2.9, 3.2]), a1 = c3(0, [6.1, 5.9], .4, .08, .12, [4.1, 4.4]); if (id === 'p1') { shot = mixC(a0, a1, io((t - NO + .55) / .6)); shot.shake = t > NO + .2 ? Math.exp(-(t - NO - .2) * 7) : 0; } else if (id === 'p2') shot = mixC(a1, c3(0, [6.4, 6.1], .4, -.08, .1, [4.2, 4.5]), u); else if (p3) shot = mixC(c3(0, [6.4, 6.1], .4, -.08, .1, [4.2, 4.5]), c3(0, [6.6, 6.4], 1, .08, .06, [3.7, 4.6]), io(lt / 1.2)); else shot = mixC(c3([0, 0], [6.3, 5.9], 1, .1, .08, [3.7, 4.5]), c3([0, -.6], [6.3, 5.9], 1.5, -.04, .06, [2.9, 4]), ss(lt / 3));
  } else if (set === B) {
    const ride = t - S.p4.start, bx = Math.min(ride, 3.4) * 5 - 9 + (ride > 3.4 ? 0 : 0), brake = ss((ride - 2.8) / .6); const X = lerp(ride * 5 - 9, 6.5, brake); bike.position.x = X - (WIDE ? 3.4 : 0); bike.position.y = .03 * Math.sin(t * 24) * (1 - brake); roll(bike, X * 1.2); const CX = lerp(ride * 5 - 9, 6.5, ss(ride / 3.4)) * .92 + .5;
    const off = id === 'p6' && t > OFF && t < BACK, close = id === 'p5' ? io(g(S.p5.start - .1, .7)) : 0; const s = phB.userData.s; ant.visible = id === 'p6';
    phB.position.set(CX + PX, WIDE ? 5 : 6.3, 5.2); phB.rotation.set(0, (WIDE ? -.12 : 0) + .05 * Math.sin(t * 1.3), 0); phB.scale.setScalar((WIDE ? .95 : .82) * out(g(S.p4.start + .25, .6)) + .001);
    tap.visible = false; const doTap = (x, y, t0) => { const d = t - t0; if (d < -.25 || d > .45) return; const [a, b] = pxy(x, y); tap.visible = true; tap.position.x = a; tap.position.y = b; tap.userData.a.scale.setScalar(d < 0 ? 1.3 : 1); tap.userData.a.material.opacity = .42 * clamp(1 - d * 2); tap.userData.b.scale.setScalar(1 + Math.max(0, d) * 4); tap.userData.b.material.opacity = clamp(.6 - d * 1.6); };
    if (id === 'p4') draw(s, img['m1-ruta'], [0, 0, 900], t < AMT ? [44, 1430, 812, 350, Y, (t - CARD) / .35] : [70, 1590, 420, 62, Y, (t - AMT) / .3]);
    else if (id === 'p5') { const im = t < T1 + .15 ? 'm1-ruta' : t < T2 + .08 ? 'm3-hoja' : t < REG ? 'm4-efectivo' : 'm5-registrado'; draw(s, img[im], [0, 0, 900], im === 'm5-registrado' ? [30, 395, 850, 690, GRN, (t - REG + .2) / .35, 1] : null); doTap(450, 1600, T1); doTap(175, 1512, T2); doTap(450, 1700, T3); }
    else { draw(s, img[t < BACK ? 'm6-sin-enviar' : 'm7-enviado'], [0, 0, 900], t < BACK ? [25, 108, 670, 95, RED_, (t - OFF - .4) / .35] : [25, 108, 590, 95, GRN, (t - BACK - .1) / .3]); }
    ant.position.set(CX + (WIDE ? -1.2 : 2.6), 0, WIDE ? -2.6 : -1); if (!WIDE) ant.position.set(CX + 3.15, 3.7, -1.5); noSig.visible = off; noSig.scale.setScalar(.75 * Math.max(.01, back(g(OFF + .15, .35)))); waves.forEach(w => { w.visible = !off; w.material.opacity = .35 + .65 * Math.max(0, Math.sin(t * 6 - w.userData.i)); }); gloom = off ? .55 * ss((t - OFF) / .4) : id === 'p6' ? .55 * (1 - ss((t - BACK) / .3)) : 0; R.toneMappingExposure = lerp(1.06, .72, gloom);
    const w0 = c3(400 + CX + (WIDE ? .3 : 0), [5.4, 4.6], 2, -.18, .08, [4.5, 5]), w1 = c3(400 + CX + (WIDE ? .6 : 0), [5.7, 4.7], 3, .05, .05, [3.5, 4.5]), cl = c3(400 + CX + (WIDE ? 2.2 : 0), [5.75, 4.3], 5.2, .02, .02, [2.05, 2.75]); shot = id === 'p4' ? mixC(w0, w1, ss(ride / 2.6)) : id === 'p5' ? mixC(mixC(w1, cl, close), { ...cl, t: cl.t.clone().add(V(0, WIDE ? 1.1 : .3, 0)), r: cl.r * 1.05 }, io((t - REG) / .5)) : mixC(mixC({ ...cl, r: cl.r * 1.05 }, w1, io(lt / .8)), c3(400 + CX + (WIDE ? .6 : .1), [5.7, 4.9], 3, .1, .05, [3.4, 4.5]), u); shot.sh = 17;
  } else {
    owner.userData.arms[0].rotation.z = .2; owner.userData.arms[1].rotation.z = id === 'p8' ? 1.6 + .2 * Math.sin(t * 6) * clamp(1 - (t - LOW)) : .2; owner.userData.head.rotation.y = .5;
    const full = WIDE ? [0, 0, 2560] : [600, 0, 1300], norte = WIDE ? [1100, 820, 1100] : [1210, 760, 900], z = io((t - LOW + .45) / .7);
    if (id === 'p8') draw(ms, img['d-caja'], L3(full, norte, z), [1262, 942, 596, 545, RED_, (t - LOW) / .35]); else if (id === 'p9' && t < REP) draw(ms, img['d-verificacion'], WIDE ? [500, 60, 2060] : [1500, 260, 1040], [1596, 1042, 412, 108, Y, (t - at('p9', .3)) / .35]); else draw(ms, img['d-reportes'], WIDE ? [500, 60, 2060] : [600, 190, 1330], [660, 686, 582, 404, Y, (t - REP - .15) / .35]);
    const m0 = c3([800.7, 801.2], [MY - .9, MY - .7], 0, .38, .1, [4.4, 5.6]), m1 = c3(800, [MY - .35, MY - .25], 0, -.06, .03, [3.05, 4]); shot = id === 'p8' ? mixC(m0, m1, io((lt - .2) / 1.5)) : mixC(m1, { ...m1, az: .1, r: m1.r * 1.05 }, ss((t - VER) / 4));
  }
  place(shot); R.render(scene, cam);
  // ----- DOM
  $('vig').style.opacity = .8 * gloom; const tg = TAG[id], t0 = s.start + .15; $('tag').style.display = tg && t >= t0 ? '' : 'none'; $('tagN').style.display = 'none'; if (tg) { if ($('tagT').dataset.v !== tg) { $('tagT').dataset.v = tg; $('tagT').innerHTML = tg; } pop($('tag'), (t - t0) / .4, -40); }
  $('ej').style.opacity = t > UP + .6 && id !== 'c' ? 1 : 0;
  const cap = s.caps.find((c, i) => t >= c[1] && (t < c[2] || (i === s.caps.length - 1 && t < c[2] + .3))); $('cap').innerHTML = cap ? `<span>${cap[0]}</span>` : '';
  const end = id === 'c'; $('end').style.display = end ? '' : 'none'; const e2 = end ? ss((lt - .1) / .7) : 0; cv.style.filter = end ? `blur(${e2 * 9}px)` : ''; cv.style.transform = end ? `scale(${1 + e2 * .04})` : ''; if (end) { $('endB').style.opacity = e2 * .84; pop($('eL'), (lt - .25) / .4); pop($('eQ'), (lt - .35) / .45); pop($('eU'), (lt - .55) / .45); }
  let fl = 0; for (const n of ['p4', 'p7', 'p8']) fl = Math.max(fl, 1 - Math.abs(t - S[n].start) / .13); $('fl').style.opacity = clamp(fl) * .85;
};
window.seek(0); window.ready = true;
