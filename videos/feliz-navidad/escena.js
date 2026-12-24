// PascalIA Christmas greeting: 3D living room (Three.js) under a 2D layer of sparks and lettering, driven only by window.seek(t).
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
await Promise.all([document.fonts.load('800 40px M'), document.fonts.load('600 40px I'), document.fonts.load('40px K')]);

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
// ---------- shared pieces
const face = (p, k) => { const h = p.userData.head; p.userData.mouth = grp(h, .315, -.13, 0); const m = mesh(new THREE.TorusGeometry(.1, .022, 8, 18, Math.PI), M('#5B2A1E', .6), 0, 0, 0, p.userData.mouth); m.rotation.y = Math.PI / 2; mood(p, k); return p; };
const mood = (p, k) => { p.userData.mouth.scale.y = k; p.userData.mouth.position.y = k > 0 ? -.18 : -.13; }; // 1 sad .. -1 smile

const FRONT = -Math.PI / 2, RED2 = '#B3202A', GOLD = M('#FFC94D', .25, .75), PINE = '#1F5B3A';
const pic = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = s; });
const [flower, logo, qr] = await Promise.all(['flower.svg', 'logo-horizontal-blanco.png', 'qr-pascalia.png'].map(n => pic('assets/brand/' + n)));

// ---------- the living room on Christmas Eve
sky.visible = false; scene.fog = null; scene.background = new THREE.Color('#1a0f0c'); scene.environmentIntensity = .2; hemi.intensity = .16; sun.color.set('#FFC48A'); sun.intensity = .5;
const A = grp(scene); { const f = mesh(new THREE.PlaneGeometry(40, 30), M('#7A4A2C', .55), 0, 0, 0, A); f.rotation.x = -Math.PI / 2; for (let i = -9; i < 10; i++) mesh(rb(.03, .02, 16, .01), M('#5C3520'), i * 1.1, .005, 0, A); mesh(new THREE.BoxGeometry(40, 30, .4), M('#6E2F28', .95), 0, 15, -6, A); mesh(rb(40, .8, .3, .05), M('#5C3520', .7), 0, .4, -5.7, A); }
{ const r = mesh(cyl(4.3, .06, 64), M(RED2, .95), 0, .04, 1.6, A); r.scale.z = .6; const r2 = mesh(cyl(3.9, .07, 64), M('#F3E3C6', .95), 0, .045, 1.6, A); r2.scale.z = .56; const r3 = mesh(cyl(3.6, .08, 64), M(RED2, .95), 0, .05, 1.6, A); r3.scale.z = .53; }
// window with the night outside
const win = grp(A, .1, 9.3, -5.75); mesh(rb(3.7, 4.6, .3, .1), M('#F3E3C6', .7), 0, 0, 0, win); mesh(rb(3.2, 4.1, .32, .05), glow('#142A4A', .55), 0, 0, .02, win); for (const [w, h] of [[.14, 4.1], [3.2, .14]]) mesh(rb(w, h, .4, .04), M('#F3E3C6', .7), 0, 0, .04, win); const moon = mesh(sph(.38), glow('#FFF3CF', 1.6), .85, 1.15, .1, win); moon.scale.z = .2;
const flakes = Array.from({ length: 34 }, () => { const o = mesh(sph(.05), glow('#fff', 1), 0, 0, .3, win); o.castShadow = false; o.userData = [rnd(), rnd(), rnd()]; return o; });
// tree
const TR = grp(A, -3.1, 0, -2.6); mesh(cyl(.42, 1.3), M('#6B4226', .9), 0, .65, 0, TR); const bulbs = [];
for (let i = 0; i < 5; i++) { const r = 2.75 - i * .5, y = 1.9 + i * 1.35; const c = mesh(new THREE.ConeGeometry(r, 2.5, 40, 1), M(PINE, .9), 0, y + .6, 0, TR); c.rotation.y = i; for (let j = 0; j < 40; j++) { const a = j / 40 * 6.283; const n = mesh(new THREE.ConeGeometry(.17, .55, 7), M(j % 2 ? '#2A7349' : PINE, .9), Math.cos(a) * r * .93, y - .62, Math.sin(a) * r * .93, TR); n.rotation.x = Math.PI; } const m = 11 - i * 1; for (let j = 0; j < m; j++) { const a = j / m * 6.283 + i * .7, q = .55 + (j % 3) * .18, rr = r * q + .1, yy = y + 1.85 - 2.5 * q; if (j % 2) { const col = ['#FFC107', '#FF5A4F', '#FFE9B0', '#5BC8F5'][(i + j) % 4]; const o = mesh(sph(.11), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 2 }), Math.cos(a) * rr, yy, Math.sin(a) * rr, TR); o.castShadow = false; o.userData.p = rnd() * 6; bulbs.push(o); } else mesh(sph(.24), j % 4 ? GOLD : M('#D42B36', .2, .35), Math.cos(a) * rr, yy, Math.sin(a) * rr, TR); } }
const topper = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshBasicMaterial({ map: canvasTex(400, 400, (c, w, h) => c.drawImage(flower, 0, 0, w, h)), transparent: true, toneMapped: false })); topper.position.set(0, 9.6, .3); TR.add(topper);
const treeL = new THREE.PointLight('#FFC46B', 62, 15, 1.6); treeL.position.set(-1.4, 4.4, 1.2); A.add(treeL);
// fireplace
const FP = grp(A, 3.4, 0, -4.2); { const st = M('#C9B8A2', .85), br = M('#8F4A3A', .9); mesh(rb(4.6, 6.2, 1.8, .06), br, 0, 3.1, -.6, FP); mesh(rb(5.4, .5, 2.6, .08), M('#6B4226', .6), 0, 5.4, -.2, FP); for (const s of [-1, 1]) mesh(rb(.8, 5, .5, .06), st, s * 1.95, 2.5, .4, FP); mesh(rb(4.7, .8, .5, .06), st, 0, 4.7, .4, FP); mesh(rb(3.1, 4, .1, .02), M('#17100D', 1), 0, 2.1, .34, FP); mesh(rb(5.4, .3, 2, .06), st, 0, .15, .7, FP); for (const s of [-1, 1]) { const l = mesh(cyl(.2, 2), M('#4A2C1A', .9), 0, .62 + (s > 0 ? .25 : 0), .75, FP); l.rotation.z = Math.PI / 2 + s * .16; }
  [-1.25, 0, 1.25].forEach((x, i) => { const s = grp(FP, x, 4.55, .85); mesh(rb(.62, .3, .24, .08), M('#FFF7E8', .95), 0, 0, 0, s); mesh(rb(.5, 1, .2, .1), M([RED2, '#1F6B45', RED2][i], .95), 0, -.55, 0, s); mesh(rb(.75, .4, .2, .16), M([RED2, '#1F6B45', RED2][i], .95), .14, -1.05, 0, s); }); for (const x of [-2, -1.6, 2]) { mesh(cyl(.16, .8), M('#FFF3D9', .5), x, 6.05, .3, FP); } }
const flames = Array.from({ length: 9 }, (_, i) => { const o = mesh(new THREE.ConeGeometry(.3, 1.5, 12), glow(['#FF7A1A', '#FFB52E', '#FFE08A'][i % 3], 2.2), (i - 4) * .24, 1.4, .8 + (i % 3) * .12, FP); o.castShadow = false; o.userData.i = i; return o; });
const fireL = new THREE.PointLight('#FF8A3A', 60, 16, 1.5); fireL.position.set(2.6, 2.2, -1.6); A.add(fireL);
const cand = [-2, -1.6, 2].map(x => { const o = mesh(sph(.1), glow('#FFD27A', 3), x, 6.6, .3, FP); o.scale.y = 1.9; o.castShadow = false; return o; });
// presents
const gift = (x, z, w, h, c, r, ry) => { const g = grp(A, x, 0, z); g.rotation.y = ry; mesh(rb(w, h, w, .06), M(c, .6), 0, h / 2, 0, g); mesh(rb(w * .18, h + .03, w + .03, .02), M(r, .4), 0, h / 2, 0, g); mesh(rb(w + .03, h + .03, w * .18, .02), M(r, .4), 0, h / 2, 0, g); for (const s of [-1, 1]) { const b = mesh(new THREE.TorusGeometry(w * .17, w * .055, 10, 24), M(r, .4), s * w * .17, h + w * .12, 0, g); b.rotation.z = s * .5; } return g; };
gift(-3.5, .9, 1.2, 1, RED2, '#FFC94D', .3); gift(-2.6, -.1, .9, 1.25, '#F3E3C6', RED2, -.3); gift(-4.1, -.2, 1.1, 1.5, '#1F6B45', '#FFC94D', .1); gift(3.7, .2, 1.1, .9, '#FFC94D', RED2, -.4); gift(3.2, -1.2, .9, 1.4, RED2, '#F3E3C6', .2);
// the family, with Santa hats
const hat = (p, c = RED2) => { const h = p.userData.head; mesh(new THREE.TorusGeometry(.33, .1, 12, 30), M('#FFF7E8', .95), 0, .17, 0, h).rotation.x = Math.PI / 2; const k = mesh(new THREE.ConeGeometry(.34, .72, 28), M(c, .9), -.04, .5, 0, h); k.rotation.z = .2; mesh(sph(.12), M('#FFF7E8', .95), -.13, .87, 0, h); };
const FAM = [['#1F6B45', '#C68863', 1.42, -2.55], ['#F3E3C6', '#8D5B3E', 1.62, -1.35], ['#FFC107', '#C68863', 1.02, -.3], [RED2, '#C68863', 1.7, .75], ['#5E35B1', '#E0AC84', 1.0, 1.85], ['#37608A', '#8D5B3E', 1.5, 2.75]].map(([shirt, skin, s, x], i) => { const p = face(person({ shirt, skin, pants: i % 2 ? '#37474F' : '#4A2C3A' }), -1); hat(p, i % 3 === 2 ? '#1F6B45' : RED2); p.scale.setScalar(s); p.userData.x = x; p.userData.s = s; p.position.set(x, 0, s < 1.2 ? 2.2 : 1 + (i % 2) * .35); p.rotation.y = FRONT; A.add(p); return p; });
// a laptop that gets the night off
const lap = grp(A, 1.05, .12, 3.1); lap.rotation.y = -.3; mesh(rb(1.3, .09, .85, .04), M('#C9CDD1', .3, .6), 0, 0, 0, lap); const lid = grp(lap, 0, .06, -.42); mesh(rb(1.3, .85, .05, .03), M('#C9CDD1', .3, .6), 0, .42, 0, lid); const scr = mesh(rb(1.18, .72, .02, .02), glow('#BFE3F2', 1.2), 0, .42, .03, lid);

// ---------- sparks: every shape is a list of N points in 1080x1920 pixels
const N = 3600, CX = 540, CY = 730;
const along = (pts, closed = true) => { const P = closed ? [...pts, pts[0]] : pts, L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return u => { const d = u * L.at(-1); let i = 1; while (i < L.length - 1 && L[i] < d) i++; const q = (d - L[i - 1]) / (L[i] - L[i - 1] || 1); return [lerp(P[i - 1][0], P[i][0], q), lerp(P[i - 1][1], P[i][1], q)]; }; };
const R1 = Array.from({ length: N }, () => [rnd(), rnd(), rnd(), rnd()]);
const gauss = i => (R1[i][0] + R1[i][1] + R1[i][2] - 1.5) * 1.2;
const build = parts => { const o = []; let i = 0; parts.forEach(([f, share, w], k) => { const n = k === parts.length - 1 ? N - i : Math.round(N * share); for (let j = 0; j < n; j++, i++) { const [x, y] = f(j / n), th = w * (.35 + .65 * Math.abs(Math.sin(j / n * 9.4 + k))); o.push([x + gauss(i) * th, y + (R1[i][3] - .5) * th * 1.6]); } }); return o; };
const circ = (r, a0 = -Math.PI / 2) => u => [CX + Math.cos(a0 + u * 6.283) * r, CY + Math.sin(a0 + u * 6.283) * r];
const heart = k => u => { const a = u * 6.283 + Math.PI; return [CX + 16 * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 1.75 * 30.5 * k, CY - 5 - (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 31 * k]; };
const starP = (x, y, r, q = .42) => along(Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r * q : r; return [x + Math.cos(a) * d, y + Math.sin(a) * d]; }));
const flowerPts = (() => { const c = document.createElement('canvas'); c.width = c.height = 200; const g = c.getContext('2d'); g.drawImage(flower, 0, 0, 200, 200); const d = g.getImageData(0, 0, 200, 200).data, a = []; for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) if (d[(y * 200 + x) * 4 + 3] > 128) a.push([x, y]); return a; })();
const SH = {
  n1: build([[u => [CX + Math.sin(u * 9) * 2, lerp(-30, 262, u)], .1, 7], [along([[492, 262], [588, 262], [588, 322], [492, 322]]), .06, 5], [circ(412), .5, 17], [circ(366), .34, 8]]),
  n2: build([[heart(1), .6, 20], [heart(.955), .4, 7]]),
  n3: build([[along([[150, 1120], [150, 610], [72, 640], [540, 225], [1008, 640], [930, 610], [930, 1120]]), .8, 16], [along([[742, 400], [742, 262], [832, 262], [832, 480]], false), .1, 9], [u => [787 + Math.sin(u * 11) * 26 * u, 235 - u * 170], .1, 16]]),
  n4: build([[starP(540, 285, 165), .4, 9], [starP(540, 285, 95), .15, 6], [u => { const a = u * 6.283, k = Math.floor(u * 8) / 8 * 6.283 + .39, q = (u * 8) % 1; return [540 + Math.cos(k) * lerp(185, k > 1.2 && k < 2 ? 250 : 270, q), 285 + Math.sin(k) * lerp(185, 270, q)]; }, .12, 5], [u => { const a = lerp(-.12, Math.PI + .12, u); return [CX + Math.cos(a) * 455, 700 + Math.sin(a) * 440]; }, .33, 18]]),
  c: R1.map((r, i) => { const p = flowerPts[Math.floor(r[0] * flowerPts.length)]; return [540 + (p[0] - 100) * 1.75 + r[1], 262 + (p[1] - 100) * 1.75 + r[2]]; }) };
const dot = (() => { const mk = (a, b) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(.18, a); q.addColorStop(.5, b); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return c; }; return [mk('rgba(255,250,235,.95)', 'rgba(255,214,130,.16)'), mk('rgba(255,205,90,.95)', 'rgba(255,170,40,.2)')]; })();

// ---------- composition
const ov = document.getElementById('ov'), X = ov.getContext('2d'); const bl = document.createElement('canvas'); bl.width = 540; bl.height = 960; const BX = bl.getContext('2d'); const tc = document.createElement('canvas'); tc.width = 1080; tc.height = 1920; const TX = tc.getContext('2d');
const ids = T.scenes.map(s => s.id), PH = { n1: ['Gracias por confiar', 'en nosotros este año'], n2: ['Que esta noche', 'sobren los abrazos'], n3: ['Que el trabajo descanse', 'y la familia se junte'], n4: ['Y que el Niño Dios', 'llene tu hogar de paz'] };
const write = (s, x, y, size, u, col = '#fff') => { if (u <= 0) return; TX.clearRect(0, 0, 1080, 1920); TX.globalCompositeOperation = 'source-over'; TX.font = size + 'px K'; TX.textAlign = 'center'; TX.textBaseline = 'alphabetic'; TX.fillStyle = col; TX.shadowColor = 'rgba(0,0,0,.55)'; TX.shadowBlur = 22; TX.fillText(s, x, y); TX.shadowBlur = 0; const w = TX.measureText(s).width; if (u < 1) { const e = x - w / 2 - 90 + (w + 260) * u, g = TX.createLinearGradient(e - 90, 0, e, 0); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); TX.globalCompositeOperation = 'destination-in'; TX.fillStyle = g; TX.fillRect(0, 0, 1080, 1920); } X.drawImage(tc, 0, 0); };
const say = (s, y, size, a, dy = 0, f = '800 ' + size + 'px M', col = '#fff') => { if (a <= 0) return; X.save(); X.globalAlpha = clamp(a); X.font = f; X.textAlign = 'center'; X.textBaseline = 'alphabetic'; X.shadowColor = 'rgba(0,0,0,.75)'; X.shadowBlur = 20; X.fillStyle = col; X.fillText(s, 540, y + dy); X.restore(); };
// second version: the owner's own photo as background (index.html?fondo=foto), no characters; lights, candle and fire flicker on top
const photo = new URLSearchParams(location.search).get('fondo') === 'foto' ? await pic('assets/fondo/foto.jpg') : null;
const BULB = [[153, 40, 1], [148, 117, 1.2], [70, 228, 1.1], [234, 208, .9], [204, 370, 1.1], [312, 409, 1], [343, 467, 1.1], [298, 487, 1], [208, 527, 1.1], [118, 733, 1], [445, 244, 1.2], [501, 268, 1.1], [573, 255, 1.1], [637, 203, 1.1], [463, 382, 1.1], [482, 351, 1.1], [718, 296, 1.1], [782, 259, 1.1], [841, 235, 1.1], [843, 274, 1.2], [880, 298, 1.1], [291, 297, .8]];
function backdrop(t) { // photo coordinates are on a 900 px wide image
  const z = 1 + .07 * ss(t / T.total), k = 1.2 * z, ox = 540 - 540 * z, oy = 760 - 790 * z, P = (x, y) => [ox + x * k, oy + y * k]; X.globalCompositeOperation = 'source-over'; X.globalAlpha = 1; X.imageSmoothingQuality = 'high'; X.drawImage(photo, ox, oy, 900 * k, 900 * k * photo.height / photo.width);
  X.globalCompositeOperation = 'lighter'; const gl = (x, y, r, a) => { const [u, v] = P(x, y); X.globalAlpha = clamp(a); X.drawImage(dot[1], u - r, v - r, 2 * r, 2 * r); };
  BULB.forEach(([x, y, q], i) => gl(x, y, 62 * q, .12 + .55 * Math.max(0, Math.sin(t * (1.3 + (i % 5) * .3) + i * 2.1)) ** 2)); const f = .5 + .2 * Math.sin(t * 9) + .15 * Math.sin(t * 14.7) + .1 * Math.sin(t * 23); gl(98, 1218, 250 + 20 * f, .2 + .4 * f); gl(98, 1218, 90, .25 + .5 * f); gl(850, 910, 210, .1 + .35 * (1 - f)); gl(828, 838, 110, .1 + .3 * f);
  X.globalCompositeOperation = 'source-over'; X.globalAlpha = 1; const foc = io((t - .35) / 1.3), v = X.createRadialGradient(540, 740, 80, 540, 740, 620); v.addColorStop(0, `rgba(12,5,3,${.66 * foc})`); v.addColorStop(.6, `rgba(12,5,3,${.45 * foc})`); v.addColorStop(1, 'rgba(12,5,3,0)'); X.fillStyle = v; X.fillRect(0, 0, 1080, 1400);
}
window.DUR = T.total; const LAP = S.n3.vo[0] + S.n3.vo[1] * .35, HUG = S.n2.vo[0] + .3, JOY = S.c.start + .5;
window.seek = t => {
  let k = T.scenes.length - 1; while (k > 0 && t < T.scenes[k].start) k--; const s = T.scenes[k], id = s.id, lt = t - s.start, g = (t0, w = .5) => clamp((t - t0) / w);
  if (photo) backdrop(t); else {
  // room
  flakes.forEach(o => { const [a, b, c] = o.userData; o.position.x = (a - .5) * 2.9 + Math.sin(t + b * 6) * .1; o.position.y = 1.9 - ((b + t * (.07 + c * .06)) % 1) * 3.8; });
  bulbs.forEach(o => { o.material.emissiveIntensity = 1.2 + 1.8 * (.5 + .5 * Math.sin(t * 3 + o.userData.p)); }); flames.forEach(o => { const i = o.userData.i, f = .75 + .3 * Math.sin(t * 11 + i * 1.7) + .15 * Math.sin(t * 17 + i * 3); o.scale.set(1, f * (1.25 - Math.abs(i - 4) * .16), 1); o.position.y = .8 + .75 * o.scale.y; }); fireL.intensity = 85 + 14 * Math.sin(t * 9) + 8 * Math.sin(t * 15.3); cand.forEach((o, i) => { o.scale.x = .9 + .15 * Math.sin(t * 9 + i); }); topper.rotation.z = .06 * Math.sin(t * 1.4);
  const hug = io(g(HUG, .9)), joy = ss(g(JOY, .4)); FAM.forEach((p, i) => { const d = p.userData; p.position.x = d.x * lerp(1.08, .84, hug); p.position.y = joy * Math.abs(Math.sin((t - JOY) * 5.2 + i * .5)) * .3 * clamp(2.6 - (t - JOY)); const wave = (1 - hug) * (i === 1 || i === 4 ? 1 : 0); d.arms.forEach((a, j) => { const open = lerp(.12, .95, hug); a.rotation.x = (j ? -1 : 1) * open * (1 - joy); a.rotation.z = lerp(.15 + (j === 0 ? wave * (2.5 + .25 * Math.sin(t * 8)) : 0), .55, hug) * (1 - joy) + joy * 2.75; }); d.head.rotation.x = lerp(0, (i % 2 ? 1 : -1) * .2, hug) * (1 - joy) + .04 * Math.sin(t * 1.7 + i); d.head.rotation.z = id === 'n4' ? .22 * ss(lt / .8) : 0; });
  lid.rotation.x = lerp(-.25, 1.53, bounce(g(LAP, .6))); scr.material.emissiveIntensity = 1.2 * (1 - g(LAP + .4, .2));
  const z = ss(t / T.total), az = lerp(-.1, .1, z), d = lerp(23.5, 21.6, z); cam.position.set(Math.sin(az) * d, 7.2, Math.cos(az) * d); cam.lookAt(0, 6.05, 0); cam.updateMatrixWorld(); const c = sun.shadow.camera; c.left = c.bottom = -10; c.right = c.top = 10; c.near = 1; c.far = 70; c.updateProjectionMatrix(); sun.target.position.set(0, 3, 0); sun.position.set(-10, 22, 20); sun.target.updateMatrixWorld(); R.toneMappingExposure = 1.12; R.render(scene, cam);
  // focus: the family stays sharp, the upper part melts into bokeh once the greeting starts
  const foc = io(g(.35, 1.3)); X.globalCompositeOperation = 'source-over'; X.globalAlpha = 1; X.drawImage(cv, 0, 0, 1080, 1920);
  if (foc > 0) { BX.globalCompositeOperation = 'source-over'; BX.filter = `blur(${7 * foc}px) brightness(${1 - .32 * foc})`; BX.drawImage(cv, 0, 0, 540, 960); BX.filter = 'none'; const m = BX.createLinearGradient(0, 580, 0, 690); m.addColorStop(0, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)'); BX.globalCompositeOperation = 'destination-in'; BX.fillStyle = m; BX.fillRect(0, 0, 540, 960); X.drawImage(bl, 0, 0, 1080, 1920);
    const v = X.createRadialGradient(540, 720, 60, 540, 720, 640); v.addColorStop(0, `rgba(20,6,4,${.5 * foc})`); v.addColorStop(1, 'rgba(20,6,4,0)'); X.fillStyle = v; X.fillRect(0, 0, 1080, 1400); const b = X.createLinearGradient(0, 1600, 0, 1920); b.addColorStop(0, 'rgba(10,4,3,0)'); b.addColorStop(1, 'rgba(10,4,3,.7)'); X.fillStyle = b; X.fillRect(0, 1600, 1080, 320); }
  }
  // sparks
  if (id === 'c') { X.globalAlpha = ss((lt - .9) / .7) * .95; X.drawImage(flower, 540 - 175, 262 - 175, 350, 350); X.globalAlpha = 1; }
  X.globalCompositeOperation = 'lighter'; const cur = SH[id], prev = k ? SH[ids[k - 1]] : null, draw0 = clamp((t - .35) / 2);
  for (let i = 0; i < N; i++) { const r = R1[i]; let x, y, a = 1; if (!prev) { const u = i / N, q = (io(draw0) * 1.12 - u) / .12; if (q <= 0) continue; const e = clamp(q); x = cur[i][0] + (1 - e) * (r[0] - .5) * 60; y = cur[i][1] + (1 - e) * (r[1] - .5) * 60; a = 1 + (1 - e) * 1.5; } else { const e = io((lt - r[3] * .45) / 1.05), sw = Math.sin(e * Math.PI); x = lerp(prev[i][0], cur[i][0], e) + sw * Math.cos(r[0] * 6.283 + e * 3) * 150 * r[1]; y = lerp(prev[i][1], cur[i][1], e) + sw * Math.sin(r[0] * 6.283 + e * 3) * 150 * r[1]; a = 1; }
    x += Math.sin(t * 1.3 + r[2] * 40) * 3; y += Math.cos(t * 1.1 + r[1] * 40) * 3; const tw = .45 + .55 * Math.sin(t * (2 + r[0] * 4) + r[3] * 40) ** 2, sz = (id === 'c' ? lerp(r[2] ** 5 * 26 + 7, r[2] ** 5 * 16 + 5, clamp(lt)) : r[2] ** 5 * 26 + 7) * a; X.globalAlpha = clamp(tw * a * (.35 + .65 * r[1])) * (id === 'c' ? lerp(1, .5, clamp(lt)) : 1); X.drawImage(dot[r[0] < (id === 'c' ? .85 : .45) ? 1 : 0], x - sz / 2, y - sz / 2, sz, sz); }
  if (!prev && draw0 > 0 && draw0 < 1) { const p = cur[Math.min(N - 1, Math.floor(io(draw0) * N))]; X.globalAlpha = 1; X.drawImage(dot[1], p[0] - 90, p[1] - 90, 180, 180); X.drawImage(dot[0], p[0] - 40, p[1] - 40, 80, 80); }
  if (id === 'n4' || id === 'c') { const a = id === 'n4' ? ss((lt - .7) / .8) : 1 - ss(lt / .4), q = 620 + 40 * Math.sin(t * 3); X.globalAlpha = .55 * a; X.drawImage(dot[1], 540 - q / 2, 285 - q / 2, q, q); }
  for (let i = 0; i < 46; i++) { const r = R1[i * 7], y = ((r[1] + t * (.02 + r[2] * .035)) % 1) * 2000 - 40, q = 8 + r[3] * 22; X.globalAlpha = .28 + .3 * r[2]; X.drawImage(dot[0], r[0] * 1080 + Math.sin(t * .8 + r[2] * 9) * 26, y, q, q); }
  X.globalCompositeOperation = 'source-over'; X.globalAlpha = 1;
  // words
  if (id !== 'c') { const o = id === 'n4' ? 1 : 1; write('Feliz', 540, 690 + (id === 'n4' ? 0 : 0), 196, clamp((t - 1.3) / .7)); write('Navidad', 540, 865, 196, clamp((t - 1.85) / .9)); const p = PH[id], v0 = s.vo[0] + (id === 'n1' ? 1.05 : -.1), ot = 1 - ss((t - (s.start + s.dur - .3)) / .3); p.forEach((w, i) => { const a = out((t - v0 - i * .28) / .5); say(w, 965 + i * 66, 50, a * ot, (1 - a) * 26, "600 50px I"); }); X.globalAlpha = clamp((t - 2.4) / .5) * .9; X.fillStyle = Y; X.fillRect(540 - 110 * out((t - 2.4) / .6), 897, 220 * out((t - 2.4) / .6), 5); X.globalAlpha = 1; }
  else { write('Feliz Navidad', 540, 610, 150, clamp((lt - .3) / 1)); const a = out((lt - .95) / .5); say('te desea', 690, 46, a, (1 - a) * 20, '600 46px I'); const b = back((lt - 1.15) / .5); if (lt > 1.15) { X.globalAlpha = clamp((lt - 1.15) / .25); const w = 470 * b, h = w * logo.height / logo.width; X.drawImage(logo, 540 - w / 2, 775 - h / 2, w, h); X.globalAlpha = 1; } const q = back((lt - 1.45) / .5); if (lt > 1.45) { X.globalAlpha = clamp((lt - 1.45) / .25); const w = 270 * q; X.fillStyle = '#fff'; X.beginPath(); X.roundRect(540 - w / 2, 990 - w / 2, w, w, 26); X.fill(); X.lineWidth = 6; X.strokeStyle = Y; X.stroke(); X.imageSmoothingQuality = 'high'; X.drawImage(qr, 540 - w * .44, 990 - w * .44, w * .88, w * .88); X.globalAlpha = 1; } const u = out((lt - 1.7) / .4); if (u > 0) { X.save(); X.globalAlpha = u; X.font = '800 58px M'; const w = X.measureText('pascalia.lat').width + 60; X.fillStyle = 'rgba(31,31,31,.92)'; X.beginPath(); X.roundRect(540 - w / 2, 1150, w, 88, 24); X.fill(); X.restore(); say('pascalia.lat', 1213, 58, u, 0, '800 58px M', Y); } }
  const fi = 1 - ss(t / .35); if (fi > 0) { X.fillStyle = `rgba(10,4,3,${fi * .6})`; X.fillRect(0, 0, 1080, 1920); }
};
window.seek(0); window.ready = true;
