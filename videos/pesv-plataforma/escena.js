// PESV platform ad in 3D: one deterministic Three.js world driven only by window.seek(t). No clocks, no Math.random. Helpers and models come from ../pesv-3d.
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

// ---------- platform material: stills and clip frames drawn on canvases that act as the 3D screens
const PL = 'assets/plataforma/', img = {};
const load = async u => { const b = await (await fetch(u)).blob(); return createImageBitmap(b); };
await Promise.all(['pc-pesv', 'pc-plan-anual', 'pc-alerta-pesv', 'hoja-1', 'hoja-3'].map(async n => { img[n] = await load(PL + n + '.jpg'); }));
const FR = { 1: 468, 3: 294, 4: 192 }, cache = new Map();
async function frame(c, sec) { const i = Math.round(clamp(sec * 30, 0, FR[c] - 1)) + 1, k = `assets/cuadros/${c}/f${String(i).padStart(4, '0')}.jpg`; if (!cache.has(k)) { if (cache.size > 40) { const o = cache.keys().next().value; cache.get(o).close(); cache.delete(o); } cache.set(k, await load(k)); } return cache.get(k); }
function screen(w, h, cw, ch, p) { // canvas-backed screen: w,h world size; cw,ch pixels
  const c = document.createElement('canvas'); c.width = cw; c.height = ch; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.generateMipmaps = true;
  const o = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, fog: false }), 0, 0, 0, p); o.castShadow = o.receiveShadow = false; return { c, x: c.getContext('2d'), t, o, cw, ch };
}
// crop = [x, y, w] in source pixels; ring = [x, y, w, h, colour, progress]
function draw(s, im, crop, ring, on = 1) {
  const g = s.x; g.fillStyle = '#FFFDF7'; g.fillRect(0, 0, s.cw, s.ch); g.imageSmoothingQuality = 'high'; const k = s.cw / crop[2]; if (im) g.drawImage(im, -crop[0] * k, -crop[1] * k, im.width * k, im.height * k);
  if (ring && ring[5] > 0) { const [x, y, w, h, c, u] = ring, e = lerp(60, 0, out(u)); g.strokeStyle = c; g.lineWidth = 12; g.globalAlpha = clamp(u * 2); g.beginPath(); g.roundRect((x - crop[0]) * k - e, (y - crop[1]) * k - e, w * k + 2 * e, h * k + 2 * e, 26); g.stroke(); g.globalAlpha = 1; }
  if (on < 1) { g.fillStyle = `rgba(20,20,20,${1 - on})`; g.fillRect(0, 0, s.cw, s.ch); } s.t.needsUpdate = true;
}
const L3 = (a, b, u) => a.map((v, i) => lerp(v, b[i], u));

// ---------- SET A: the office (cabinet, bin, desk with the monitor)
const A = grp(scene); const CX = -3.4, BX = 1.2, DX = 11;
{ const t = canvasTex(1024, 1024, (c, w, h) => { c.fillStyle = '#C89B68'; c.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { c.fillStyle = ['#C4955F', '#CDA271', '#BE8F5B', '#C99C68'][(i * 3 + j) % 4]; c.fillRect((j + (i % 2) * .5) * 512 + 2, i * 128 + 2, 508, 124); } c.fillStyle = '#A97C4C'; for (let i = 0; i < 9; i++) c.fillRect(0, i * 128 - 2, w, 4); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(14, 14); const f = mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ map: t, roughness: .7 }), 0, 0, 0, A); f.rotation.x = -Math.PI / 2; }
mesh(new THREE.BoxGeometry(120, 40, .4), M('#F3E3C3', .95), 0, 20, -3.2, A); mesh(new THREE.BoxGeometry(120, .7, .3), M('#FFFFFF', .7), 0, .35, -2.9, A);
function shelf(x, y, n) { const g = grp(A, x, y, -2.5); mesh(rb(4.4, .2, 1.1, .05), M('#8D5B35', .7), 0, 0, 0, g); for (let i = 0; i < n; i++) { const h = 1.1 + rnd() * .5; mesh(rb(.34, h, .8, .04), M(COL.concat(['#F4F1EA', '#546E7A'])[Math.floor(rnd() * 6)], .6), -1.8 + i * .42, .1 + h / 2, 0, g); } }
shelf(BX + 4.6, 7.4, 8); shelf(BX - .4, 9.6, 6);
function plant(x, z, s) { const g = grp(A, x, 0, z); g.scale.setScalar(s); mesh(cyl(.55, 1.1, 24, .75), M('#FFFFFF', .5), 0, .55, 0, g); for (let i = 0; i < 9; i++) { const l = mesh(new THREE.SphereGeometry(.5, 12, 10), M(['#5C8A4A', '#6E9A4B', '#83AB55'][i % 3], .7), 0, 0, 0, g); const a = i * 2.4, q = .25 + (i % 3) * .28; l.scale.set(.42, 1.5, .16); l.position.set(Math.cos(a) * q, 2 + (i % 4) * .28, Math.sin(a) * q); l.rotation.set(Math.sin(a) * .7, -a, -Math.cos(a) * .7); } }
plant(BX + 4.4, -1.5, 1.5); plant(DX + 9, -1.4, 1.7); plant(CX - 4.6, -1.6, 1.3);
// cabinet: two deep drawers
const cab = grp(A, CX, 0, 0), STEEL = M('#8FA0A8', .45, .35), STEEL2 = M('#A9B8BF', .4, .35), DK = M('#4B565C', .8);
mesh(rb(3.2, .25, 3, .05), STEEL, 0, .12, 0, cab); mesh(rb(3.2, .2, 3, .05), STEEL, 0, 5.9, 0, cab); mesh(rb(3.2, 5.9, .12, .03), DK, 0, 2.95, -1.44, cab); for (const s of [-1, 1]) mesh(rb(.14, 5.9, 3, .04), STEEL, s * 1.53, 2.95, 0, cab); mesh(rb(3.1, .12, 2.9, .03), STEEL, 0, 3, 0, cab);
function drawer(y) { const g = grp(cab, 0, y, 0); mesh(rb(2.94, 2.64, .16, .08), STEEL2, 0, 0, 1.46, g); mesh(rb(2.7, .1, 2.8, .02), DK, 0, -1.2, 0, g); for (const s of [-1, 1]) mesh(rb(.08, 1.3, 2.8, .02), STEEL, s * 1.33, -.6, 0, g); mesh(rb(2.7, 1.3, .08, .02), STEEL, 0, -.6, -1.36, g); mesh(rb(1.1, .16, .22, .06), M('#D9D9D9', .25, .8), 0, .1, 1.66, g); return g; }
const dTop = drawer(4.44), dLow = drawer(1.62);
const label = (g, s) => { const t = canvasTex(512, 180, (c, w, h) => { c.fillStyle = '#FFFDF4'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8b8f94'; c.lineWidth = 12; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = G; c.font = '800 84px M'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, w / 2, h / 2 + 6); }); panel(1.5, .53, t, g, 0, .78, 1.56); };
label(dTop, 'ARCHIVO'); label(dLow, '2019');
const web = panel(1.9, 1.9, canvasTex(512, 512, (c, w) => { c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 5; const n = 6; const P = (i, r) => { const a = i / n * Math.PI / 2; return [Math.cos(a) * r, Math.sin(a) * r]; }; for (let i = 0; i <= n; i++) { c.beginPath(); c.moveTo(0, 0); c.lineTo(...P(i, w)); c.stroke(); } for (let r = 90; r < w; r += 82) { c.beginPath(); c.moveTo(...P(0, r)); for (let i = 0; i < n; i++) { const m = P(i + .5, r * .86); c.quadraticCurveTo(...m, ...P(i + 1, r)); } c.stroke(); } }), cab, -.62, 4.86, 1.72);
web.material.depthWrite = false; web.renderOrder = 5;
const dustTop = mesh(rb(3.1, .16, 2.9, .07), M('#D8D2C6', 1), 0, 6.02, 0, cab);
// the plan: a binder that can open
const plan = grp(A); const PW = 1.9, PH_ = 2.35;
{ mesh(rb(PW, PH_, .1, .04), M(Y, .5), 0, PH_ / 2, -.22, plan); mesh(rb(.1, PH_, .5, .04), M('#E0A800', .5), -PW / 2, PH_ / 2, 0, plan); mesh(rb(PW - .16, PH_ - .14, .36, .02), M('#FFFFFF', .9), .02, PH_ / 2, -.01, plan); }
const cover = grp(plan, -PW / 2, 0, .22); mesh(rb(PW, PH_, .1, .04), M(Y, .5), PW / 2, PH_ / 2, 0, cover);
panel(PW - .1, PH_ - .1, canvasTex(760, 948, (c, w, h) => { c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = G; c.beginPath(); c.roundRect(50, 60, w - 100, 330, 40); c.fill(); c.fillStyle = Y; c.font = '800 236px M'; c.letterSpacing = '-8px'; c.fillText('PESV', w / 2, 236); c.letterSpacing = '0px'; c.fillStyle = G; c.font = '800 88px M'; ['Plan', 'Estratégico', 'de Seguridad', 'Vial'].forEach((s, i) => c.fillText(s, w / 2, 490 + i * 108)); }), cover, PW / 2, PH_ / 2, .065);
const tagP = grp(plan, PW / 2 - .1, PH_ - .15, .34); { const t = canvasTex(512, 300, (c, w, h) => { c.fillStyle = '#C21F1F'; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(110, 0); c.lineTo(w, 0); c.lineTo(w, h); c.lineTo(110, h); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(100, h / 2, 26, 0, 7); c.fill(); c.font = '800 190px M'; c.textBaseline = 'middle'; c.fillText('$$$', 150, h / 2 + 8); }); const p = panel(1.35, .79, t, tagP, .55, 0, .02); p.material.side = THREE.DoubleSide; }
// flying pages
const sheetT = canvasTex(256, 330, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#0E5F6B'; c.fillRect(24, 24, w - 48, 40); c.fillStyle = '#CFD6D8'; for (let i = 0; i < 8; i++) c.fillRect(24, 90 + i * 27, (w - 48) * (i % 3 === 2 ? .6 : 1), 12); });
const pages = Array.from({ length: 16 }, () => { const p = mesh(new THREE.PlaneGeometry(1.1, 1.42), new THREE.MeshStandardMaterial({ map: sheetT, side: THREE.DoubleSide, roughness: .8, emissive: '#fff', emissiveMap: sheetT, emissiveIntensity: .25 }), 0, 0, 0, A); p.userData = { a: rnd(), b: rnd(), c: rnd() }; return p; });
// coins
const GOLD = M('#FFC83D', .25, .75), coinG = cyl(.3, .08, 30), coinR = new THREE.TorusGeometry(.27, .035, 8, 30); const dG = new TextGeometry('$', { font, size: .34, height: .1, curveSegments: 6, bevelEnabled: false }); dG.computeBoundingBox(); { const b = dG.boundingBox; dG.translate(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, -.05); }
const coin = () => { const g = grp(A); const i = grp(g); mesh(coinG, GOLD, 0, 0, 0, i).rotation.x = Math.PI / 2; mesh(coinR, M('#E09F00', .3, .7), 0, 0, .04, i); mesh(dG, M('#B87900', .4, .6), 0, 0, 0, i); g.userData = { a: rnd(), b: rnd(), c: rnd(), d: rnd() }; return g; };
const coins = Array.from({ length: 46 }, coin);
// waste bin
const bin = grp(A, BX, 0, .5); { const o = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.2, 2.5, 40, 1, true), new THREE.MeshStandardMaterial({ color: '#37474F', roughness: .5, metalness: .3, side: THREE.DoubleSide })); o.position.y = 1.25; o.castShadow = o.receiveShadow = true; bin.add(o); const r = mesh(new THREE.TorusGeometry(1.56, .09, 12, 50), M('#263238', .4, .4), 0, 2.5, 0, bin); r.rotation.x = Math.PI / 2; mesh(cyl(1.2, .1), M('#263238'), 0, .06, 0, bin); }
const motes = Array.from({ length: 46 }, () => { const o = mesh(new THREE.IcosahedronGeometry(.018 + rnd() * .032, 0), M('#E9E1D0', 1), 0, 0, 0, A); o.castShadow = false; o.userData = { a: rnd(), b: rnd(), c: rnd() }; return o; });
const spark = Array.from({ length: 34 }, () => { const o = mesh(new THREE.OctahedronGeometry(.07 + rnd() * .09, 0), glow('#FFD54F', 2), 0, 0, 0, A); o.castShadow = false; o.userData = { a: rnd(), b: rnd(), c: rnd() }; return o; });
const halo = new THREE.PointLight('#FFC94D', 0, 16, 1.4); A.add(halo);
// desk + monitor
const desk = grp(A, DX, 0, 0); mesh(rb(13, .28, 4.4, .08), M('#9C6B41', .55), 0, 2.4, .2, desk); for (const s of [-1, 1]) for (const z of [-1.4, 1.8]) mesh(cyl(.12, 2.3), M(G, .5, .3), s * 6, 1.2, z, desk);
const SW = WIDE ? 9.2 : 5.3, SH = WIDE ? 5.75 : 6.63, MY = 3.35 + SH / 2; // monitor adapts to the format so the interface is readable
const mon = grp(desk, 0, MY, -.4); mesh(rb(SW + .34, SH + .34, .3, .16), M('#1B1B1B', .4, .2), 0, 0, -.17, mon); mesh(rb(1.2, 1.6, .24, .08), M('#2A2A2A', .4, .4), 0, -SH / 2 - .5, -.3, mon); mesh(rb(3, .14, 1.7, .07), M('#2A2A2A', .4, .4), 0, 2.61 - MY, -.1, mon);
const ms = screen(SW, SH, WIDE ? 1600 : 1080, WIDE ? 1000 : 1351, mon); ms.o.position.z = .02;
mesh(rb(3.2, .12, 1, .05), M('#F4F1EA', .5), -.2, 2.6, 1.6, desk); mesh(rb(.5, .16, .75, .08), M('#F4F1EA', .5), 2.1, 2.62, 1.6, desk); const mug = mesh(cyl(.32, .75), M(Y, .4), -2.9, 2.92, 1.4, desk); mesh(new THREE.TorusGeometry(.2, .06, 10, 20), M(Y, .4), -.36, 0, 0, mug);
// who runs it: a technician or a professional, backed by PascalIA's licensed team
const team = [['Técnico', { shirt: '#FF7043', skin: '#C68863', helmet: '#FFC107' }], ['Profesional', { shirt: '#FFFFFF', pants: '#2F4858', skin: '#8D5B3E' }]].map(([s, o], i) => {
  const g = new THREE.Group(); A.add(g); const p = person(o); p.scale.setScalar(2.1); p.rotation.y = -Math.PI / 2 + (i ? -.2 : .2); g.add(p); if (i) mesh(rb(.06, 1.02, .16, .02), M('#0E7C86'), .32, 1.32, 0, p);
  const cv2 = document.createElement('canvas'); cv2.width = 620; cv2.height = 150; const x = cv2.getContext('2d'); x.fillStyle = '#1F1F1F'; x.beginPath(); x.roundRect(0, 0, 620, 150, 46); x.fill(); x.font = '800 88px M'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#FFC107'; x.fillText(s, 310, 80);
  const tx = new THREE.CanvasTexture(cv2); tx.colorSpace = THREE.SRGBColorSpace; const l = new THREE.Mesh(new THREE.PlaneGeometry(2.6, .63), new THREE.MeshBasicMaterial({ map: tx, transparent: true, toneMapped: false, fog: false })); l.position.set(0, 2.5, 1.15); g.add(l); g.userData = { p, l }; return g; });
const cred = (() => { const c2 = document.createElement('canvas'); c2.width = 1160; c2.height = 560; const x = c2.getContext('2d'); x.fillStyle = '#FFFFFF'; x.beginPath(); x.roundRect(0, 0, 1160, 560, 60); x.fill(); x.fillStyle = '#1F1F1F'; x.beginPath(); x.roundRect(0, 0, 1160, 170, [60, 60, 0, 0]); x.fill(); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '800 92px M'; x.fillStyle = '#FFC107'; x.fillText('Equipo PascalIA', 580, 90); x.fillStyle = '#1F1F1F'; x.font = '800 78px M'; x.fillText('Profesionales', 580, 250); x.fillText('especializados', 580, 340); x.fillStyle = '#26C281'; x.beginPath(); x.roundRect(90, 412, 980, 112, 50); x.fill(); x.fillStyle = '#10261B'; x.font = '800 70px M'; x.fillText('Con licencia en SST', 580, 471); const tx = new THREE.CanvasTexture(c2); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.22), new THREE.MeshBasicMaterial({ map: tx, transparent: true, toneMapped: false, fog: false })); A.add(m); return m; })();
const leader = person({ shirt: '#26C281', skin: '#C68863' }); leader.scale.setScalar(2.5); leader.position.set(DX + SW / 2 + 2.5, 0, .2); leader.rotation.y = -Math.PI / 2 - .5; A.add(leader);
// printed sheets that come out of the screen
const SHH = 6.3, SHW = SHH * 1445 / 1870; const still = n => { const c = document.createElement('canvas'); c.width = 1445; c.height = 1870; const x = c.getContext('2d'); x.drawImage(img[n], 0, 0, 1445, 1870); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return { c, x, t }; };
const sheets = ['hoja-1', 'hoja-3'].map(n => { const g = grp(A); const s = still(n); const o = mesh(new THREE.PlaneGeometry(SHW, SHH), new THREE.MeshBasicMaterial({ map: s.t, toneMapped: false }), 0, 0, 0, g); o.receiveShadow = false; mesh(rb(SHW + .04, SHH + .04, .05, .02), M('#E8E2D4', .9), 0, 0, -.04, g); g.userData = s; return g; });
const pen = grp(A); mesh(cyl(.13, 2.6), M(G, .3, .2), 0, 1.75, 0, pen); mesh(cyl(.14, .3), M(Y, .3, .3), 0, .6, 0, pen); const nib = mesh(new THREE.ConeGeometry(.13, .46, 24), M('#D9D9D9', .25, .8), 0, .23, 0, pen); nib.rotation.x = Math.PI;
const SIGN = [980, 1262, 380, 120]; // empty signature space of the (invented) SST professional on hoja-3, in its pixels
const sig = u => [SIGN[0] + 30 + u * 300, SIGN[1] - 55 - Math.sin(u * 21) * 38 * (1 - u * .5) - Math.sin(u * 9) * 14];

// ---------- SET B: the yard (van, driver, barrier, phone)
const C = grp(scene, 0, 0, 3000); mesh(new THREE.PlaneGeometry(900, 900), M('#A9BC72', .95), 0, -.08, 0, C).rotation.x = -Math.PI / 2;
{ const f = mesh(new THREE.PlaneGeometry(60, 34), M('#5A5A5E', .92), 0, 0, 0, C); f.rotation.x = -Math.PI / 2; for (let i = -5; i < 6; i++) { const l = mesh(new THREE.PlaneGeometry(.2, 8), M('#F5F3EC', .8), i * 5.2, .02, -8, C); l.rotation.x = -Math.PI / 2; l.castShadow = false; } }
for (let i = 0; i < 44; i++) { const x = (rnd() - .5) * 120, z = -20 - rnd() * 40; tree(rnd() < .6, x, z, C); } for (let i = 0; i < 18; i++) building(12, 14 + rnd() * 24, 12, BC[Math.floor(rnd() * 6)], C, -110 + i * 13, -76 - rnd() * 20);
const amb = van('#FFFFFF', '#E53935'); C.add(amb); amb.scale.setScalar(1.45); amb.position.set(1.2, 0, -5); amb.rotation.y = -.35; { const k = grp(amb, -.75, 2.72, 0); mesh(rb(1, .22, 1.3, .08), glow('#E53935', 1.6), 0, 0, 0, k); const c = grp(amb, -.75, 1.95, 1.01); mesh(rb(.62, .2, .05, .02), M('#E53935'), 0, 0, 0, c); mesh(rb(.2, .62, .05, .02), M('#E53935'), 0, 0, 0, c); }
[['#29B6F6', -13], ['#FFC107', 14]].forEach(([c, x]) => { const v = car(c); v.scale.setScalar(1.4); v.position.set(x, 0, -8); v.rotation.y = Math.PI / 2; C.add(v); });
const cond = person({ shirt: '#1E88E5', cap: G }); cond.scale.setScalar(1.75); C.add(cond); cond.userData.arms[0].rotation.z = 1.25; cond.userData.arms[1].rotation.z = 1.5; cond.userData.head.rotation.z = -.3; { const m = grp(cond, .72, 1.62, 0); m.rotation.z = .5; mesh(rb(.06, .46, .26, .02), M(G, .3), 0, 0, 0, m); mesh(rb(.02, .4, .22, .01), glow('#7FD8FF', 1.6), -.035, 0, 0, m); }
const bar = grp(C, 0, 0, 0); mesh(rb(.7, 2.4, .7, .1), M(Y, .5), 0, 1.2, 0, bar); const arm = grp(bar, 0, 2.1, .4); for (let i = 0; i < 10; i++) mesh(rb(.99, .34, .16, .03), M(i % 2 ? '#FFFFFF' : '#E53935', .4), .9 + i * 1, 0, 0, arm); const stopT = canvasTex(400, 400, (c, w) => { c.fillStyle = '#E53935'; c.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; c.lineTo(200 + 196 * Math.cos(a), 200 + 196 * Math.sin(a)); } c.fill(); c.lineWidth = 16; c.strokeStyle = '#fff'; c.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; c.lineTo(200 + 172 * Math.cos(a), 200 + 172 * Math.sin(a)); } c.closePath(); c.stroke(); c.fillStyle = '#fff'; c.font = '800 108px M'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('PARE', 200, 206); }); panel(1.7, 1.7, stopT, arm, 4.8, 0, .14);
const redL = new THREE.PointLight('#FF3B30', 0, 30, 1.2); redL.position.set(2, 5, 0); C.add(redL);
const phone = grp(C); const FW = 3.6, FH = 6.4; mesh(rb(FW + .26, FH + .42, .3, .3), M('#1B1B1B', .3, .4), 0, 0, -.17, phone); const ps = screen(FW, FH, 1080, 1920, phone); ps.o.position.z = .012;

// ---------- camera
const hw = Math.tan(cam.fov * Math.PI / 360) * Math.min(1, W / H);
function place(o) {
  const r = o.r, d = r / hw, ce = Math.cos(o.el); const p = V(Math.sin(o.az) * ce, Math.sin(o.el), Math.cos(o.az) * ce).multiplyScalar(d).add(o.t); if (p.y < .4) p.y = .4;
  if (o.shake) p.add(V(Math.sin(o.shake * 91) * .05 * o.shake, Math.cos(o.shake * 77) * .07 * o.shake, 0));
  cam.position.copy(p); cam.up.set(Math.sin(o.roll ?? 0), Math.cos(o.roll ?? 0), 0); cam.lookAt(o.t); cam.updateMatrixWorld(); scene.fog.near = 60; scene.fog.far = 300;
  const R0 = o.sh ?? 16; const c = sun.shadow.camera; c.left = c.bottom = -R0; c.right = c.top = R0; c.near = 1; c.far = R0 * 6 + 60; c.updateProjectionMatrix(); sun.target.position.copy(o.t); sun.position.copy(o.t).addScaledVector(SUN, R0 * 2.6); sun.target.updateMatrixWorld(); sky.position.copy(p);
}
const mixC = (a, b, k) => ({ t: a.t.clone().lerp(b.t, k), az: lerp(a.az, b.az, k), el: lerp(a.el, b.el, k), r: Math.exp(lerp(Math.log(a.r), Math.log(b.r), k)), roll: lerp(a.roll ?? 0, b.roll ?? 0, k), sh: lerp(a.sh ?? 16, b.sh ?? 16, k) });
const MR = WIDE ? 4.15 : 3.0; // framed half-size at the monitor
const monC = (u, d = 1) => ({ t: V(DX, MY - (WIDE ? 0 : .25), 0), az: d * lerp(-.16, .1, u), el: lerp(.05, .02, u), r: lerp(MR * 1.05, MR, u), sh: 14 });

// ---------- DOM layer
const $ = id => document.getElementById(id);
const pop = (el, u, dy = 40) => { el.style.opacity = clamp(u * 2); el.style.transform = `translateY(${(1 - out(u)) * dy}px) scale(${lerp(.86, 1, back(u))})`; };
const TAG = { p4: 'Integral SGSST<small>by PascalIA</small>', p5: 'Responsables <b>y fechas</b>', p6: 'Inspección <b>diaria</b>', p7: 'Inspección <b>diaria</b>', p8: 'Tablero <b>del líder</b>', p9: 'De tus datos <b>al documento</b>', p10: 'Avance <b>del plan</b>', p11: 'Técnico <b>o profesional</b>', p12: 'Con <b>acompañamiento</b>' };
const at = (n, f) => S[n].vo[0] + S[n].vo[1] * f; // moment at a fraction of a voice line
const DROP = .95, SLAM = at('p1', .76), IN = at('p4', .56); // folder falls, drawer closes, folder enters the screen
export const CUES = { DROP, SLAM, BIN: S.p3.start + .55, UP: S.p4.start + .1, IN, LATE: at('p5', .72), NO: at('p7', .42), RED: at('p8', .3), SHEET: at('p9', .34), SIGN: at('p9', .8) };

window.DUR = T.total;
window.seek = async t => {
  let k = T.scenes.length - 1; while (k > 0 && t < T.scenes[k].start) k--; const s = T.scenes[k], id = s.id, lt = t - s.start, u = clamp(lt / s.dur);
  C.visible = id === 'p6' || id === 'p7'; A.visible = !C.visible; let shot;
  const life = clamp((t - S.p4.start - .1) / .9); R.toneMappingExposure = A.visible ? lerp(lerp(1.0, .5, ss((t - SLAM) / 1.2)), 1.08, ss(life)) : 1.1; hemi.intensity = lerp(.35, .6, life); $('vig').style.opacity = A.visible ? (1 - ss(life)) * ss((t - SLAM) / .8) * .9 : 0;
  if (A.visible) {
    // drawer: open, slams, stays shut
    const shut = clamp((t - SLAM + .22) / .22), open = 1 - shut ** 2; dTop.position.z = 2.3 * open; const jolt = t > SLAM ? Math.exp(-(t - SLAM) * 9) : 0; cab.rotation.x = -.02 * jolt * Math.cos((t - SLAM) * 40);
    // binder path
    const dz = 2.3 * open; plan.visible = t < IN + .02; plan.scale.setScalar(1); cover.rotation.y = 0; tagP.rotation.z = -.18 + .16 * Math.sin(t * 6); tagP.visible = t < S.p4.start + .3;
    if (t < S.p3.start) { const f = clamp((t - DROP) / .42), y = lerp(6.55 + .08 * Math.sin(t * 4), 3.28, f * f); plan.position.set(CX, y, lerp(3.2, dz, .0) * 0 + (t < DROP + .42 ? 2.45 : dz + .15)); plan.rotation.set(lerp(-.12, 0, f), lerp(-.22, 0, f) + .1 * Math.sin(t * 2.2) * (1 - f), 0); if (f >= 1) plan.position.y = 3.28; plan.visible = t < SLAM + .05; }
    else if (t < S.p4.start + .1) { const f = clamp((t - S.p3.start - .1) / .5); plan.position.set(BX - .15, lerp(9, 1.0, f * f), .55); plan.rotation.set(-.12, .25 - (1 - f) * 1.4, lerp(1.2, .2, f)); }
    else { const f = clamp((t - S.p4.start - .1) / (IN - S.p4.start - .1)), a = out(clamp(f / .5)), b = io(clamp((f - .45) / .55)); const top = V(BX, 6.6, 2.2); const q = V(BX - .15, 1, .55).lerp(top, a).lerp(V(DX, MY - .4, -.2), b); q.y += Math.sin(Math.PI * b) * 1.6; plan.position.copy(q); const sh = f < .08 ? Math.sin(t * 90) * .06 : 0; plan.rotation.set(lerp(-.12, 0, a), .25 + a * (Math.PI * 2 - .25) + b * .4, lerp(.2, 0, a) + sh); cover.rotation.y = -1.9 * ss((f - .3) / .25); plan.scale.setScalar(lerp(1, .35, b)); }
    // pages follow the binder into the screen
    const pf = (t - S.p4.start - .1) / (IN - S.p4.start - .1); pages.forEach((p, i) => { const d = p.userData, v = clamp((pf - .34 - d.a * .22) / .62); p.visible = v > 0 && v < 1; const e = io(v); p.position.set(lerp(BX, DX + (d.b - .5) * 3, e), lerp(7.4, MY + (d.c - .5) * 3, e) + Math.sin(Math.PI * e) * (2.4 * d.b - .4), lerp(2.4, 0, e) + Math.sin(Math.PI * e) * (1 + d.c * 2.4)); p.rotation.set(t * 3 * d.a + i, t * 4 * d.b, i); p.scale.setScalar(lerp(1.1, .3, e)); });
    // coins: over the drawer in the hook, into the bin later
    coins.forEach((g, i) => { const d = g.userData; g.visible = true; const sp = t * (3 + d.a * 4) + i; if (t < S.p3.start) { if (i > 33) { g.visible = false; return; } const c0 = -.5 + i * .058, v = (t - c0) / .62; if (v < 0 || t > SLAM + .02) { g.visible = false; return; } const w = clamp(v), rest = 3.5 + (i % 11) * .06; g.position.set(CX + (d.a - .5) * (v < 1 ? 2.6 - w * .5 : 2.1), lerp(11.5, rest, w * w), (v < 1 ? 2.3 : dz) + (d.b - .5) * 2); g.rotation.set(v < 1 ? sp : Math.PI / 2 + d.c * .5, v < 1 ? sp * .7 : 0, d.d * 6); }
      else { const v = (t - S.p3.start - .35 - i * .042) / .6; if (v < 0) { g.visible = false; return; } const w = clamp(v), a = d.a * 6.28, r = Math.sqrt(d.b) * .95; const rest = .7 + i * .038; g.position.set(BX + Math.cos(a) * r, lerp(10, rest, w * w), .5 + Math.sin(a) * r); g.rotation.set(v < 1 ? sp : Math.PI / 2 + (d.c - .5) * .7, v < 1 ? sp * .8 : (d.d - .5) * .7, d.d * 6); } });
    // dust and cobweb
    const age = clamp((t - S.p2.start - .3) / 2.2); web.visible = age > 0 && t < S.p4.start; web.material.opacity = age; dustTop.scale.set(1, Math.max(.01, age), 1); dustTop.visible = age > 0;
    motes.forEach(o => { const d = o.userData, b = clamp((t - SLAM) / .4); o.visible = t > SLAM && t < S.p4.start + 1; const ph = (d.a + t * .05 * (1 + d.b)) % 1; o.position.set(lerp(CX, t < S.p3.start ? CX : BX, 1) + (d.b - .5) * 6 * lerp(.6, 1, b), 8.5 - ph * 8, 1.9 + d.c * 2.6 + Math.sin(t + d.a * 9) * .2); });
    halo.intensity = t > S.p4.start && t < IN + .7 ? 90 * ss((t - S.p4.start) / .5) * (1 - ss((t - IN) / .7)) : 0; halo.position.copy(plan.position).add(V(0, 1, 2));
    spark.forEach(o => { const d = o.userData, a = d.a * 6.28 + t * 2, q = (d.c + t * .8) % 1; o.visible = halo.intensity > 0 && t < IN + .15; o.position.copy(plan.position).add(V(Math.cos(a) * (.8 + q * 1.8), 1.2 + (d.b - .5) * 3 - q, Math.sin(a) * (.8 + q * 1.8))); o.scale.setScalar(1.2 - q); });
    // ----- monitor content
    const z = (a, b, n) => ss((t - at(n, a)) / ((b - a) * S[n].vo[1])); const on = ss((t - IN) / .3);
    if (t < S.p5.start) draw(ms, img['pc-pesv'], WIDE ? L3([0, 0, 2880], [470, 60, 2400], u) : L3([520, 90, 1360], [530, 100, 1200], u), null, on);
    else if (id === 'p5') { const m = z(.5, .74, 'p5'); draw(ms, img['pc-plan-anual'], WIDE ? L3(L3([500, 80, 2330], [600, 420, 2180], z(0, .35, 'p5')), [690, 1000, 1640], m) : L3(L3([690, 330, 1130], [690, 470, 1050], z(0, .4, 'p5')), [1290, 640, 1000], m), [...(WIDE ? [705, 1556, 1345, 158] : [1290, 1556, 760, 118]), '#E53935', (t - CUES.LATE) / .35]); }
    else if (id === 'p8') { const m = z(.05, .55, 'p8'); draw(ms, img['pc-alerta-pesv'], WIDE ? L3([480, 60, 2360], [482, 560, 1190], m) : L3([535, 120, 1150], [575, 500, 900], m), [952, 782, 260, 74, '#E53935', (t - CUES.RED) / .35]); }
    else if (id === 'p9') { const f = t < at('p9', .2) ? lerp(.6, 2.6, z(0, .2, 'p9')) : lerp(4.4, 9, z(.2, 1, 'p9')); const d = f < 3.5; draw(ms, await frame(3, f), WIDE ? (d ? [400, 60, 1500] : [400, 60, 1500]) : (d ? [405, 0, 864] : [408, 0, 880])); }
    else { const m = z(0, .5, 'p10'); draw(ms, img['pc-alerta-pesv'], WIDE ? L3([480, 60, 2360], [1668, 745, 1130], m) : L3([1640, 90, 1190], [1655, 420, 1150], m), [1716, 850, 1030, 110, Y, (t - at('p10', .3)) / .35]); }
    // sheets + signature
    const sv = [clamp((t - CUES.SHEET) / .7), clamp((t - CUES.SHEET - (WIDE ? .35 : 1.15)) / .7)], gone = ss((t - S.p10.start) / .45); sheets.forEach((g, i) => { const e = out(sv[i]); g.visible = sv[i] > 0 && gone < 1; const X = WIDE ? DX + (i ? 3.1 : -3.1) : DX + (i ? .12 : lerp(0, -.35, ss(sv[1]))); g.position.set(lerp(DX, X, e), lerp(MY, MY + (WIDE ? -.1 : .1), e) - gone * 12, lerp(-.3, (WIDE ? 1.3 : 1.6) + i * .5, e)); g.rotation.set(0, (1 - e) * (i ? -1.2 : 1.2) + (WIDE ? (i ? -.1 : .1) : 0), i ? -.012 : lerp(.02, .07, ss(sv[1]))); g.scale.setScalar(lerp(.3, WIDE ? .86 : .8, e)); });
    { const g = sheets[1], q = clamp((t - CUES.SIGN) / .85), d = g.userData; pen.visible = t > CUES.SIGN - .5 && gone < .1; d.x.drawImage(img['hoja-3'], 0, 0, 1445, 1870); if (q > 0) { d.x.strokeStyle = '#1437A8'; d.x.lineWidth = 8; d.x.lineCap = d.x.lineJoin = 'round'; d.x.beginPath(); for (let i = 0; i <= 90; i++) { const v = i / 90; if (v > q) break; d.x.lineTo(...sig(v)); } d.x.stroke(); } if (g.visible) d.t.needsUpdate = true; g.updateMatrixWorld(); const [sx, sy] = sig(q); const w = g.localToWorld(V((sx / 1445 - .5) * SHW, (.5 - sy / 1870) * SHH, .04)); const far = 1 - out((t - CUES.SIGN + .5) / .5); pen.position.copy(w).add(V(far * 5, far * 2, far * 2 + ss((t - CUES.SIGN - .85) / .3) * .5)); pen.rotation.set(.75, 0, -.55); pen.scale.setScalar(.85); }
    leader.userData.arms[1].rotation.z = id === 'p8' ? 1.7 + .2 * Math.sin(t * 7) : .15; leader.userData.arms[0].rotation.z = id === 'p10' ? 2.7 * back(clamp((lt - .4) / .5)) : .1; leader.position.y = 0; const late = id === 'p11' || id === 'p12' || id === 'c'; leader.visible = !late; team.forEach((g, i) => { const v = clamp((t - at('p11', i ? .74 : .5)) / .5); g.visible = late && v > 0; g.position.set(DX + (i ? 1.55 : -1.55), -5 * (1 - out(v)), 4.2); g.userData.p.userData.arms[i ? 0 : 1].rotation.z = 2.5 * back(clamp((t - at('p12', .3)) / .5)) + .12 * Math.sin(t * 7); g.userData.l.scale.setScalar(Math.max(.01, back(clamp((t - at('p11', i ? .74 : .5) - .25) / .35))) * .84); }); { const v = clamp((t - at('p12', .22)) / .55); cred.visible = late && v > 0; cred.position.set(DX + (WIDE ? 4.9 : 0), (WIDE ? 4.9 : 6.75) + .06 * Math.sin(t * 2), 4.6); cred.scale.setScalar(Math.max(.01, back(v)) * (WIDE ? .95 : 1)); cred.rotation.y = (1 - out(v)) * 2.5; }
    // ----- camera
    const cabC = { t: V(CX, WIDE ? 6.5 : 6.0, 2), az: .28, el: .34, r: WIDE ? 3.9 : 2.75, sh: 14 };
    if (id === 'p1') { const v = t / SLAM; shot = mixC(cabC, { t: V(CX, 4.9, 1.4), az: .5, el: .3, r: WIDE ? 3.9 : 3.3, sh: 14 }, ss(v)); shot.shake = jolt; }
    else if (id === 'p2') { shot = mixC({ t: V(CX, 4.9, 1.4), az: .5, el: .3, r: WIDE ? 3.9 : 3.3, sh: 14 }, { t: V(CX, WIDE ? 3.7 : 4, .8), az: -.1, el: .1, r: WIDE ? 4.3 : 3.9, sh: 14 }, ss(u)); shot.shake = jolt; }
    else if (id === 'p3') { shot = mixC({ t: V(CX, WIDE ? 3.7 : 4, .8), az: -.1, el: .1, r: WIDE ? 4.3 : 3.9 }, mixC({ t: V(BX, 3, .5), az: .22, el: .42, r: WIDE ? 3.7 : 3.2 }, { t: V(BX, 2.7, .5), az: .05, el: .5, r: WIDE ? 3.3 : 2.8 }, u), io(lt / .55)); }
    else if (id === 'p4') { const f = clamp((t - S.p4.start) / (IN - S.p4.start)), a = { t: V(BX, 2.7, .5), az: .05, el: .5, r: WIDE ? 3.3 : 2.8 }, b = { t: V(BX, 6.6, 1.6), az: -.2, el: .06, r: WIDE ? 3.9 : 3.4 }; shot = mixC(mixC(a, b, ss(f / .42)), monC(ss((t - IN) / 2)), io((f - .42) / .62)); }
    else if (id === 'p5') shot = mixC(monC(1), { ...monC(1), az: -.12, el: .06 }, ss(u));
    else if (id === 'p8') shot = mixC({ t: V(DX + (WIDE ? 1.4 : .6), MY - .9, 0), az: .5, el: .14, r: MR * 1.5 }, { ...monC(1), t: V(DX + (WIDE ? 1.2 : 0), MY - (WIDE ? 0 : .3), 0), az: .08, r: MR }, io(lt / 1));
    else if (id === 'p9') { shot = mixC({ ...monC(1), t: V(DX + (WIDE ? 1.2 : 0), MY - (WIDE ? 0 : .3), 0), az: .08 }, { ...monC(1), az: -.05, r: MR * (WIDE ? .98 : 1.02) }, ss(lt / .8)); const g = sheets[1]; g.updateMatrixWorld(); const w = g.localToWorld(V(((SIGN[0] + (WIDE ? 60 : 0)) / 1445 - .5) * SHW, (.5 - (SIGN[1] - 90) / 1870) * SHH, 0)); shot = mixC(shot, { t: w, az: -.08, el: .06, r: WIDE ? 2.1 : 1.75, sh: 14 }, io((t - CUES.SIGN + .75) / .8)); }
    else if (late) shot = mixC({ t: V(DX + (WIDE ? .8 : .3), MY - .5, 0), az: .3, el: .1, r: MR * 1.12 }, { t: V(DX, WIDE ? 4.3 : 4.9, 3), az: -.06 + .04 * Math.sin(t * .8), el: .05, r: WIDE ? 4.7 : 3.4, sh: 14 }, io((t - S.p11.start) / 1.1));
    else shot = mixC({ ...monC(1), az: -.05 }, { t: V(DX + (WIDE ? .8 : .3), MY - .5, 0), az: .3, el: .1, r: MR * 1.12 }, ss((t - S.p10.start) / 4));
  } else {
    // ----- yard
    const no = clamp((t - CUES.NO) / .4), gone = ss((t - CUES.NO - .95) / .65); const p6 = id === 'p6';
    const f = p6 ? lerp(.7, 5.3, u) : t < CUES.NO ? lerp(5.5, 7, clamp(lt / (CUES.NO - S.p7.start))) : 14; draw(ps, await frame(1, f), [0, 0, 1080]);
    const PX = WIDE ? 3.2 : 0, py = 5.3; phone.position.set(PX - gone * (WIDE ? -1.4 : 1.25), lerp(-6, py, out(p6 ? lt / .6 : 1)) + .05 * Math.sin(t * 2) - gone * (WIDE ? 0 : 1.7), 4); phone.rotation.set(0, WIDE ? -.16 - gone * .1 : lerp(.05, .28, gone), (t > CUES.NO ? Math.sin((t - CUES.NO) * 45) * .05 * Math.exp(-(t - CUES.NO) * 7) : 0)); phone.scale.setScalar(lerp(1, WIDE ? .92 : .62, gone));
    amb.position.x = WIDE ? -3.6 : 1.2; cond.position.set(WIDE ? -.9 : 2.5, 0, WIDE ? 1.6 : 1.4); cond.rotation.y = WIDE ? -Math.PI / 2 + .5 : -Math.PI / 2 - .3; cond.userData.head.rotation.y = 0;
    bar.position.set(WIDE ? -8.4 : -4.4, 0, WIDE ? -.9 : -1.2); const bd = clamp((t - CUES.NO - .55) / .6); arm.rotation.z = lerp(1.35, 0, bounce(bd)); redL.intensity = no * (60 + 45 * Math.sin(t * 13)); 
    const a = WIDE ? { t: V(.6, 4.7, 3), az: .1, el: .06, r: 3.9 } : { t: V(0, 5.0, 4), az: -.08, el: .04, r: 2.9 }, b = WIDE ? { t: V(1.9, 5.4, 3.6), az: -.05, el: .03, r: 2.9 } : { t: V(0, 5.35, 4), az: .04, el: .02, r: 2.42 }, c = WIDE ? { t: V(1.9, 6.2, 3.8), az: -.06, el: .02, r: 2.6 } : { t: V(0, 6.0, 4), az: .02, el: .02, r: 2.3 }, d = WIDE ? { t: V(-.6, 4, 0), az: .05, el: .12, r: 5.4 } : { t: V(.4, 4.2, 0), az: .02, el: .14, r: 4.7 };
    shot = p6 ? mixC(a, b, ss((lt - .8) / (s.dur - .8))) : mixC(mixC(b, c, ss((t - CUES.NO + .15) / .4)), d, gone); shot.sh = 22; shot.t.z += 3000;
  }
  place(shot); R.render(scene, cam);
  // ----- DOM
  const mv = clamp((t - S.p2.start - .35) / 2.3); $('mes').style.display = id === 'p2' ? '' : 'none'; if (id === 'p2') { pop($('mes'), (lt - .1) / .35); const n = Math.min(12, 1 + Math.floor(mv * 11.99)); $('mesN').textContent = n; $('mesL').textContent = n === 1 ? 'mes sin abrirlo' : 'meses sin abrirlo'; }
  $('muerto').style.display = id === 'p3' ? '' : 'none'; if (id === 'p3') { const v = clamp((t - at('p3', .55)) / .25); $('muerto').style.opacity = v; $('muerto').firstElementChild.style.transform = `rotate(-5deg) scale(${lerp(1.7, 1, out(v))})`; }
  const tg = TAG[id]; const t0 = id === 'p4' ? IN - .1 : s.start + .08; $('tag').style.display = tg && t > t0 ? '' : 'none'; if (tg) { $('tagT').innerHTML = tg; pop($('tag'), id === 'p7' ? 1 : (t - t0) / .4, -40); }
  $('vivo').style.display = id === 'p4' ? '' : 'none'; if (id === 'p4') pop($('vivo'), (t - at('p4', .66)) / .4);
  $('ej').style.opacity = t > IN + .4 && id !== 'c' ? 1 : 0;
  const cap = s.caps.find((c, i) => t >= c[1] && (t < c[2] || (i === s.caps.length - 1 && t < c[2] + .3))); $('cap').innerHTML = cap ? `<span>${cap[0]}</span>` : '';
  const end = id === 'c'; $('end').style.display = end ? '' : 'none'; const e2 = end ? ss((lt - .1) / .7) : 0; cv.style.filter = end ? `blur(${e2 * 9}px)` : ''; cv.style.transform = end ? `scale(${1 + e2 * .04})` : ''; if (end) { $('endB').style.opacity = e2 * .84; pop($('eL'), (lt - .25) / .4); pop($('eQ'), (lt - .35) / .45); pop($('eU'), (lt - .55) / .45); }
  let fl = 1 - Math.abs(t - IN) / .16; for (const n of ['p6', 'p8']) fl = Math.max(fl, 1 - Math.abs(t - S[n].start) / .13); $('fl').style.opacity = clamp(fl) * .85;
};
await window.seek(0); window.ready = true;
