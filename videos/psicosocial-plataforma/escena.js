// Psychosocial platform video in 3D: one deterministic Three.js world driven only by window.seek(t). Screens are captures of the real app run locally with invented data.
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
const img = {}; await Promise.all(['tablero', 'asistidas', 'sesion', 'sesion2', 'reserva', 'individual', 'grupo', 'comite'].map(async n => { img[n] = await createImageBitmap(await (await fetch(`assets/plataforma/${n}.jpg`)).blob()); }));
const RED_ = '#E53935', GRN = '#26C281', NAVY = '#14377D';

// ---------- shared pieces
const face = (p, k) => { const h = p.userData.head; p.userData.mouth = grp(h, .315, -.13, 0); const m = mesh(new THREE.TorusGeometry(.1, .022, 8, 18, Math.PI), M('#5B2A1E', .6), 0, 0, 0, p.userData.mouth); m.rotation.y = Math.PI / 2; mood(p, k); return p; };
const mood = (p, k) => { p.userData.mouth.scale.y = k; p.userData.mouth.position.y = k > 0 ? -.18 : -.13; }; // 1 sad .. -1 smile
const FRONT = -Math.PI / 2, OUTFIT = { shirt: '#1E88E5', pants: '#37474F', skin: '#C68863', cap: Y };
const spk = (p, n) => Array.from({ length: n }, () => { const o = mesh(new THREE.OctahedronGeometry(.07 + rnd() * .09, 0), glow('#FFD54F', 2), 0, 0, 0, p); o.castShadow = false; o.userData = { a: rnd(), b: rnd(), c: rnd() }; return o; });
const board = (p, w, h) => { const g = grp(p); mesh(rb(w + .34, h + .34, .3, .16), M('#1B1B1B', .4, .2), 0, 0, -.17, g); const s = screen(w, h, WIDE ? 1600 : 1100, Math.round((WIDE ? 1600 : 1100) * h / w), g); s.o.position.z = .02; g.userData.s = s; return g; };
const SW = WIDE ? 9.6 : 5.4, SH = WIDE ? 6 : 6.6;
const room = (g, wall, floor) => { const f = mesh(new THREE.PlaneGeometry(110, 80), M(floor, .8), 0, 0, 0, g); f.rotation.x = -Math.PI / 2; mesh(new THREE.BoxGeometry(110, 40, .4), M(wall, .95), 0, 20, -6, g); mesh(new THREE.BoxGeometry(110, .7, .3), M('#FFFFFF', .7), 0, .35, -5.7, g); };
const plant = (g, x, z) => { const o = grp(g, x, 0, z); mesh(cyl(.6, 1.1, 24, .75), M('#FFFFFF', .6), 0, .55, 0, o); for (let i = 0; i < 9; i++) { const l = mesh(new THREE.SphereGeometry(.42, 14, 10), M(i % 2 ? '#5C8A4A' : '#7FA653', .9), Math.cos(i * 2.4) * .5, 1.7 + i * .17, Math.sin(i * 2.4) * .4, o); l.scale.set(1, 1.5, .5); l.rotation.z = Math.cos(i * 2.4) * -.6; } };

// ---------- SET A: the team behind smiling masks
const A = grp(scene); room(A, '#E7DCC6', '#C9A273'); plant(A, WIDE ? -8.6 : -4.4, -3.6); plant(A, WIDE ? 8.6 : 4.4, -3.6);
{ const w = grp(A, 0, 9.4, -5.7); mesh(rb(6.4, 3.4, .3, .08), M('#FFFFFF', .6), 0, 0, 0, w); mesh(rb(5.9, 2.9, .32, .02), glow('#BFE3F2', .35), 0, 0, .02, w); for (const x of [-1, 1]) mesh(rb(.12, 3, .4, .02), M('#FFFFFF', .6), x, 0, .05, w); }
const PEO = [{ shirt: '#26A69A', skin: '#C68863' }, { shirt: '#5E35B1', skin: '#8D5B3E' }, { shirt: '#EF6C00', skin: '#E0AC84' }, { shirt: '#1E88E5', skin: '#6B4630' }, { shirt: '#C62828', skin: '#C68863' }];
const N_ = WIDE ? 5 : 3, GAP = WIDE ? 2.75 : 2.35; const team = PEO.slice(0, N_).map((o, i) => { const p = face(person(o), 1); p.scale.setScalar(2.1); p.position.set((i - (N_ - 1) / 2) * GAP, 0, -1.4 - (i % 2) * .5); p.rotation.y = FRONT; A.add(p); return p; });
const maskOf = () => { const g = new THREE.Group(); mesh(cyl(1, .16, 48), M(Y, .45), 0, 0, 0, g).rotation.x = Math.PI / 2; for (const s of [-1, 1]) { const e = mesh(sph(.13), M(G, .3), s * .34, .26, .1, g); e.scale.set(1, 1.5, .5); } const m = mesh(new THREE.TorusGeometry(.5, .075, 10, 30, Math.PI), M(G, .4), 0, -.08, .1, g); m.rotation.z = Math.PI; mesh(cyl(.06, 1.5), M('#8D5B35', .6), 0, -1.65, -.02, g); return g; };
const masks = team.map(() => { const m = maskOf(); A.add(m); return m; });
const says = team.map((_, i) => { const g = grp(A); g.add(new THREE.Mesh(new THREE.PlaneGeometry(1.95, .56), new THREE.MeshBasicMaterial({ map: canvasTex(592, 170, (c, W_, H_) => { c.fillStyle = '#fff'; c.beginPath(); c.roundRect(0, 0, W_, H_, 60); c.fill(); c.font = '800 88px M'; c.fillStyle = G; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Estoy bien', W_ / 2, 90); }), transparent: true, toneMapped: false, fog: false }))); return g; });
const bA = board(A, SW, SH), sparkA = spk(A, 34);

// ---------- SET B: the session (the psychologist reads, the worker answers)
const B = grp(scene, 400, 0, 0); room(B, '#DCE6EA', '#C79A66'); plant(B, WIDE ? 9.4 : 4.3, -4);
const HX = WIDE ? 6.7 : 2.35, PZ = WIDE ? .4 : 1.6; mesh(rb(WIDE ? 3.4 : 2.3, .22, 2, .1), M('#8D5B35', .55), WIDE ? -6.7 : 0, 1.9, WIDE ? 1.9 : 2.2, B); mesh(cyl(.16, 1.8), M(G, .5, .3), WIDE ? -6.7 : 0, .95, WIDE ? 1.9 : 2.2, B);
const psyO = { shirt: '#FFFFFF', pants: '#2F4858', skin: '#8D5B3E' }, psy = face(person(psyO), -.6), wk = face(person({ shirt: '#26A69A', skin: '#C68863', cap: Y }), -.6); psy.scale.setScalar(WIDE ? 2 : 1.7); wk.scale.setScalar(WIDE ? 2 : 1.7);
psy.position.set(WIDE ? -8.3 : -HX, 0, PZ); wk.position.set(WIDE ? -4.9 : HX, 0, PZ); psy.rotation.y = -.45; wk.rotation.y = Math.PI + .45; B.add(psy, wk); mesh(rb(.08, .5, .34, .02), M(NAVY, .4), .38, 1.32, 0, psy);
const bB = board(B, SW, WIDE ? SH : 4.9); const bub = (s, bg, fg) => { const g = grp(B); g.add(new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.05), new THREE.MeshBasicMaterial({ map: canvasTex(300, 210, (c, w, h) => { c.fillStyle = bg; c.beginPath(); c.roundRect(0, 0, w, h, 70); c.fill(); c.font = '800 130px M'; c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, w / 2, h / 2 + 8); }), transparent: true, toneMapped: false, fog: false }))); return g; }; const bq = bub('¿?', Y, G), ba = bub('···', '#fff', G);

// ---------- SET C: the psychologist's desk
const C = grp(scene, 800, 0, 0); room(C, '#F4EAD6', '#D8B98A'); plant(C, WIDE ? -8.8 : -4.6, -3.4);
mesh(rb(14, .28, 4.4, .08), M('#9C6B41', .55), 0, 2.4, .2, C); for (const s of [-1, 1]) for (const z of [-1.4, 1.8]) mesh(cyl(.12, 2.3), M(G, .5, .3), s * 6.4, 1.2, z, C);
const MY = 3.35 + SH / 2; const mon = board(C, SW, SH); mon.position.set(0, MY, -.4); mesh(rb(1.2, 1.6, .24, .08), M('#2A2A2A', .4, .4), 0, -SH / 2 - .5, -.3, mon); mesh(rb(3, .14, 1.7, .07), M('#2A2A2A', .4, .4), 0, 2.61 - MY, -.1, mon); const ms = mon.userData.s;
mesh(rb(3.2, .12, 1, .05), M('#F4F1EA', .5), -.2, 2.6, 1.6, C); mesh(cyl(.32, .75), M(Y, .4), -3, 2.92, 1.4, C); const psC = face(person(psyO), -.8); psC.scale.setScalar(2.4); psC.position.set(SW / 2 + 1.9, 0, 1.2); psC.rotation.y = FRONT - .5; C.add(psC);
const lock = grp(C); mesh(rb(1.5, 1.2, .5, .16), M(Y, .35, .2), 0, 0, 0, lock); const shk = mesh(new THREE.TorusGeometry(.48, .12, 12, 30, Math.PI), M('#9AA3A8', .3, .7), 0, .6, 0, lock); mesh(cyl(.14, .56), M(G, .4), 0, .06, 0, lock).rotation.x = Math.PI / 2;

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
const DROP = at('p1', .62), UP = at('p2', .42), PICK = at('p3', .62), EST = at('p4', .4), LEV = at('p5', .55), LK = at('p6', .42), IND = at('p7', .48), COM = at('p8', .42), ACT = at('p9', .55);
const TAG = { p3: 'Aplica <b>la batería</b>', p4: 'Avance <b>al día</b>', p5: 'Riesgo <b>por grupos</b>', p6: 'Reserva <b>protegida</b>', p7: 'Informes <b>firmados</b>', p8: 'Comité de <b>Convivencia</b>' };
window.DUR = T.total; const sets = [A, B, C];
window.seek = t => {
  let k = T.scenes.length - 1; while (k > 0 && t < T.scenes[k].start) k--; const s = T.scenes[k], id = s.id, lt = t - s.start, u = clamp(lt / s.dur), g = (t0, w = .45) => clamp((t - t0) / w);
  const set = { p3: B, p4: B, p5: C, p6: C, p7: C, p8: C }[id] ?? A; sets.forEach(o => { o.visible = o === set; }); let shot, gloom = 0; hemi.intensity = .6;
  if (set === A) {
    const late = id === 'p9' || id === 'c', p2 = id === 'p2', act = late ? ss((t - ACT) / .5) : 0; gloom = late ? .35 * (1 - act) : ss((t - DROP) / .5) * (1 - .75 * ss((t - UP) / .6));
    team.forEach((p, i) => { mood(p, late ? lerp(.6, -1, act) : 1); const d = i * .09, hold = late ? 0 : 1 - ss((t - DROP - d) / .25), ch = act * back(g(ACT + d, .5)); p.userData.arms.forEach((a, j) => { a.rotation.z = lerp(.12, 2.1, j ? hold : 0) + ch * (j === i % 2 ? 2.7 : .3); a.rotation.x = ch * (j ? .45 : -.45); }); p.userData.head.rotation.z = late ? -.06 : lerp(-.02, -.36, 1 - hold); p.position.y = act * Math.abs(Math.sin((t - ACT) * 6 + i)) * .28 * clamp(1.6 - (t - ACT)); });
    masks.forEach((m, i) => { const p = team[i], q = Math.max(0, t - DROP - i * .09); m.visible = !late && q < 1.1; m.position.set(p.position.x + q * (i % 2 ? .5 : -.5), 4.42 + .05 * Math.sin(t * 3 + i) - 9 * q * q, p.position.z + 1.05 + q * .9); m.rotation.set(q * 3.2, 0, .06 * Math.sin(t * 2.4 + i) + q * (i % 2 ? -2 : 2)); });
    says.forEach((o, i) => { const v = g(.15 + i * .22, .35), x = ss((t - DROP + .1) / .2); o.visible = id === 'p1' && v > 0 && x < 1; o.position.set(team[i].position.x, 6.15 + (i % 2) * .75, .2); o.scale.setScalar(Math.max(.01, back(v) * (1 - x)) * (WIDE ? 1.15 : 1.05)); });
    const up = p2 ? out(g(UP, .9)) : 0; bA.visible = up > 0; bA.position.set(0, lerp(-5, WIDE ? 5.4 : 6.2, up), 2.4); bA.rotation.y = (1 - up) * 1.6 + .04 * Math.sin(t * 1.5); bA.scale.setScalar(WIDE ? .86 : .9); if (up) draw(bA.userData.s, img.tablero, WIDE ? [0, 0, 2560] : [1520, 290, 1010], null);
    sparkA.forEach(o => { const d = o.userData, a = d.a * 6.28, q = (d.c + t * .6) % 1, on = late ? act : 0; o.visible = on > 0; o.position.set(Math.cos(a) * (2 + q * 5), 3 + d.b * 7 + q, Math.sin(a) * 2); o.scale.setScalar((1.4 - q) * on + .001); });
    const a0 = c3(0, [4.9, 4.2], -.6, -.16, .1, [3.75, 4.6]), a1 = c3(0, [5.1, 4.4], -.6, .02, .05, [3.7, 4.4]), a2 = c3(0, [6.1, 5.2], 1, .06, .05, [3.8, 4.7]);
    shot = id === 'p1' ? mixC(a0, a1, io((t - DROP + .5) / .7)) : p2 ? mixC(a1, a2, io((t - UP + .2) / .9)) : mixC(c3(0, [5, 4.3], -.6, .16, .08, [3.5, 4.2]), a1, ss(lt / 4)); if (id === 'p1' && t > DROP + .45) shot.shake = Math.exp(-(t - DROP - .45) * 7) * .7;
  } else if (set === B) {
    const p4 = id === 'p4'; bB.position.set(WIDE ? 1.7 : 0, WIDE ? 4.6 : 7.95, WIDE ? .6 : -.6); bB.rotation.y = WIDE ? -.06 : 0; bB.scale.setScalar(WIDE ? .98 : lerp(1.18, 1, p4 ? io(lt / .9) : 0));
    const rd_ = !p4 && t < at('p3', .5), an = !p4 && t >= at('p3', .5); psy.userData.arms[1].rotation.z = 1.1 + (rd_ ? .25 * Math.sin(t * 7) : 0); psy.userData.arms[0].rotation.z = .9; wk.userData.arms.forEach((a, i) => { a.rotation.z = .5 + (an ? .5 + .2 * Math.sin(t * 7 + i) : 0); }); psy.userData.head.rotation.z = rd_ ? -.12 + .05 * Math.sin(t * 8) : -.05; wk.userData.head.rotation.z = an ? .06 * Math.sin(t * 8) : 0;
    const hy = WIDE ? 5.9 : 4.85, vq = g(at('p3', .12), .35) * (1 - g(at('p3', .5), .2)), va = g(at('p3', .5), .35) * (1 - g(at('p3', .92), .2)); bq.visible = !p4 && vq > 0; ba.visible = !p4 && va > 0; bq.position.set(psy.position.x + .3, hy, PZ + .8); ba.position.set(wk.position.x - .3, hy, PZ + .8); bq.scale.setScalar(Math.max(.01, back(vq))); ba.scale.setScalar(Math.max(.01, back(va)));
    const sB = bB.userData.s; if (!p4) draw(sB, img[t < PICK ? 'sesion' : 'sesion2'], WIDE ? [540, 180, 1980] : [775, 370, 1500], t < PICK ? [812, 732, 1370, 74, Y, (t - at('p3', .15)) / .35] : [1103, 817, 280, 202, GRN, (t - PICK - .05) / .3]); else draw(sB, img.asistidas, WIDE ? L3([540, 690, 1960], [540, 468, 1960], io((t - at('p4', .5)) / .6)) : [540, 468, 1480], t < at('p4', .66) ? [1735, 1318, 250, 484, GRN, (t - EST) / .35] : [1735, 546, 250, 762, Y, (t - at('p4', .66)) / .35]);
    const b0 = WIDE ? c3(398.6, 4.5, 0, .22, .08, 5.2) : c3(400, 6.7, 0, .2, .06, 4.1), b1 = WIDE ? c3(398.6, 4.4, 0, -.02, .03, 4.9) : c3(400, 6.9, 0, -.03, .02, 3.75), b2 = WIDE ? c3(401.6, 4.5, .6, .03, .02, 3.6) : c3(400, 7.1, 0, .05, .01, 3.1); shot = p4 ? mixC(b1, b2, io(lt / .9)) : mixC(b0, b1, ss(lt / 2.2)); shot.sh = 17;
  } else {
    psC.userData.arms[0].rotation.z = .2; psC.userData.arms[1].rotation.z = 1.5 + .12 * Math.sin(t * 5); psC.userData.head.rotation.y = .5;
    const full = [0, 0, 2560], z = io((t - LEV + .5) / .7), W1 = WIDE ? [560, 560, 1960] : [550, 555, 1340];
    if (id === 'p5') draw(ms, img.tablero, WIDE ? L3(full, [1000, 290, 1560], z) : L3([1240, 180, 1300], [1520, 290, 1010], z), [1572, 588, 892, 102, RED_, (t - LEV) / .35]);
    else if (id === 'p6') draw(ms, img.reserva, WIDE ? L3([540, 330, 1980], [900, 540, 1560], io(lt / 1.2)) : L3([550, 330, 1300], [1420, 520, 1080], io(lt / 1.2)), [1638, 786, 556, 60, Y, (t - LK) / .35]);
    else if (id === 'p7') { if (t < IND) draw(ms, img.grupo, W1, [WIDE ? 560 : 565, 714, WIDE ? 1945 : 1305, 142, GRN, (t - at('p7', .22)) / .35]); else draw(ms, img.individual, WIDE ? [560, 560, 1960] : [580, 560, 1340], [598, 938, WIDE ? 1562 : 1300, 92, Y, (t - IND - .3) / .35]); }
    else draw(ms, img.comite, WIDE ? [0, 100, 2400] : [0, 330, 1240], [18, 888, 450, 222, Y, (t - COM) / .35]);
    lock.visible = id === 'p6' && t > LK - .1; const lv = g(LK - .1, .4); lock.scale.setScalar(Math.max(.01, back(lv)) * (WIDE ? 1.15 : .95)); lock.position.set(WIDE ? SW / 2 - .4 : 1.7, WIDE ? 4.3 : MY - 2.1, .9); lock.rotation.y = .25 * Math.sin(t * 2.2); shk.position.y = lerp(.95, .6, out(g(LK + .3, .25)));
    const m0 = c3([800.7, 801.2], [MY - .9, MY - .7], 0, .38, .1, [4.4, 5.6]), m1 = c3(800, [MY - .35, MY - .25], 0, -.06, .03, [3.05, 4]); shot = id === 'p5' ? mixC(m0, m1, io((lt - .2) / 1.5)) : mixC({ ...m1, az: .08 * (id === 'p7' ? -1 : 1) }, { ...m1, r: m1.r * 1.04 }, ss(lt / 4));
  }
  R.toneMappingExposure = lerp(1.06, .7, gloom); place(shot); R.render(scene, cam);
  // ----- DOM
  $('vig').style.opacity = .8 * gloom; const tg = TAG[id], t0 = s.start + .15; $('tag').style.display = tg && t >= t0 ? '' : 'none'; $('tagN').style.display = 'none'; if (tg) { if ($('tagT').dataset.v !== tg) { $('tagT').dataset.v = tg; $('tagT').innerHTML = tg; } pop($('tag'), (t - t0) / .4, -40); }
  $('ej').style.opacity = t > UP + .4 && !['p9', 'c'].includes(id) ? 1 : 0;
  const cap = s.caps.find((c, i) => t >= c[1] && (t < c[2] || (i === s.caps.length - 1 && t < c[2] + .3))); $('cap').innerHTML = cap ? `<span>${cap[0]}</span>` : '';
  const end = id === 'c'; $('end').style.display = end ? '' : 'none'; const e2 = end ? ss((lt - .1) / .7) : 0; cv.style.filter = end ? `blur(${e2 * 9}px)` : ''; cv.style.transform = end ? `scale(${1 + e2 * .04})` : ''; if (end) { $('endB').style.opacity = e2 * .84; pop($('eL'), (lt - .25) / .4); pop($('eQ'), (lt - .35) / .45); pop($('eU'), (lt - .55) / .45); }
  let fl = 0; for (const n of ['p3', 'p5', 'p9']) fl = Math.max(fl, 1 - Math.abs(t - S[n].start) / .13); $('fl').style.opacity = clamp(fl) * .85;
};
window.seek(0); window.ready = true;
