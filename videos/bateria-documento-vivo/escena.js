// Unified psychosocial battery video in 3D (what it is + platform as a living document): one deterministic Three.js world driven only by window.seek(t). Screens are captures of the real app run locally with invented data.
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
const img = {}; await Promise.all(['tablero', 'sesion', 'sesion2', 'reserva', 'grupo', 'comite', 'res2024', 'res2025'].map(async n => { img[n] = await createImageBitmap(await (await fetch(`assets/plataforma/${n}.jpg`)).blob()); }));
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

const TEAL = '#0E7C86';
function card(w, h, draw, p, x, y, z, glowK = .35) { const t = canvasTex(Math.round(w * 220), Math.round(h * 220), draw); const g = grp(p, x, y, z); mesh(rb(w, h, .16, .12), M('#FFFFFF', .6), 0, 0, -.09, g); const o = panel(w - .04, h - .04, t, g, 0, 0, .005); o.material.emissive = new THREE.Color('#fff'); o.material.emissiveMap = t; o.material.emissiveIntensity = glowK; o.material.toneMapped = true; return g; }
const txt = (c, s, x, y, size, col = G, al = 'center') => { c.font = `800 ${size}px M`; c.fillStyle = col; c.textAlign = al; c.textBaseline = 'middle'; c.fillText(s, x, y); };
const checkS = (k = 1) => new THREE.Shape([[-.85, .05], [-.45, .45], [-.12, .1], [.75, 1], [1.15, .6], [-.12, -.7]].map(p => new THREE.Vector2(p[0] * k - .1 * k, p[1] * k - .1 * k)));
const check3 = (c, k, p) => mesh(new THREE.ExtrudeGeometry(checkS(k), { depth: .25 * k, bevelEnabled: true, bevelSize: .04 * k, bevelThickness: .04 * k }), M(c, .35), 0, 0, 0, p);
// ---------- SET A: the team behind smiling masks
const A = grp(scene); room(A, '#E7DCC6', '#C9A273'); plant(A, WIDE ? -8.6 : -4.4, -3.6); plant(A, WIDE ? 8.6 : 4.4, -3.6);
const PEO = [{ shirt: '#26A69A', skin: '#C68863' }, { shirt: '#5E35B1', skin: '#8D5B3E' }, { shirt: '#EF6C00', skin: '#E0AC84' }, { shirt: '#1E88E5', skin: '#6B4630' }, { shirt: '#C62828', skin: '#C68863' }];
const N_ = WIDE ? 5 : 3, GAP = WIDE ? 2.75 : 2.35; const team = PEO.slice(0, N_).map((o, i) => { const p = face(person(o), 1); p.scale.setScalar(2.1); p.position.set((i - (N_ - 1) / 2) * GAP, 0, -1.4 - (i % 2) * .5); p.rotation.y = FRONT; A.add(p); return p; });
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

const lic = card(4.3, 2.75, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = TEAL; c.fillRect(0, 0, w, 130); txt(c, 'LICENCIA SST', w / 2, 70, 84, '#fff'); c.fillStyle = '#D8E6F2'; c.beginPath(); c.roundRect(44, 176, 220, 260, 24); c.fill(); c.fillStyle = '#8D5B3E'; c.beginPath(); c.arc(154, 270, 58, 0, 7); c.fill(); c.fillStyle = TEAL; c.beginPath(); c.ellipse(154, 436, 92, 88, 0, Math.PI, 0); c.fill(); txt(c, 'Psicología', 310, 220, 82, G, 'left'); txt(c, 'con posgrado', 310, 318, 72, G, 'left'); txt(c, 'en SST', 310, 402, 72, G, 'left'); c.fillStyle = GRN; c.beginPath(); c.roundRect(44, 470, w - 88, 104, 40); c.fill(); txt(c, 'VIGENTE', w / 2, 525, 78, '#10261b'); }, B, 0, 0, 0);
const two = [0, 1].map(i => { const w = WIDE ? 6.4 : 5.6, h = WIDE ? 4 : 3.5, g = grp(C); const b = board(g, w, h); b.userData.s.o.position.z = .02; const l = card(1.9, .85, (c, W_, H_) => { c.fillStyle = i ? Y : G; c.fillRect(0, 0, W_, H_); txt(c, i ? '2025' : '2024', W_ / 2, H_ / 2 + 4, 120, i ? G : '#fff'); }, g, w / 2 - 1.1, h / 2 + .3, .3, .3); g.userData.s = b.userData.s; return g; });

// ---------- SET D: the archive where the report ends up
const D = grp(scene, 1200, 0, 0); room(D, '#D9D2C3', '#A98F6B'); const DW = 3.5, DH = 2.5;
const cabM = M('#7F929C', .45, .35), cabF = M('#93A6B0', .42, .35), HX0 = WIDE ? 4 : 2;
const drawer = (x, y) => { const g = grp(D, x, y, -1.6); mesh(rb(DW - .22, DH - .22, .24, .08), cabF, 0, 0, 0, g); mesh(rb(1.1, .16, .3, .06), M('#D7DDE0', .25, .8), 0, -.55, .2, g); mesh(rb(1.7, .62, .06, .03), M('#FFFDF4', .8), 0, .35, .14, g); return g; };
const drs = []; for (let i = -HX0; i <= HX0; i++) for (let j = 0; j < (WIDE ? 4 : 6); j++) { const d = drawer(i * DW, .2 + DH * (j + .5)); d.userData = { i, j }; drs.push(d); }
mesh(new THREE.BoxGeometry(DW * (2 * HX0 + 1) + .3, DH * (WIDE ? 4 : 6) + .4, 4), M('#5F717B', .6, .3), 0, .2 + DH * (WIDE ? 2 : 3), -3.75, D);
const hd = drs.find(d => d.userData.i === 0 && d.userData.j === 1), HY = hd.position.y; { const m = M('#6B7C86', .6, .3); for (const s of [-1, 1]) mesh(rb(.1, DH - .7, 3.6, .03), m, s * (DW / 2 - .25), -.2, -1.85, hd); mesh(rb(DW - .5, .1, 3.6, .03), m, 0, -DH / 2 + .3, -1.85, hd); }
const lamp = new THREE.PointLight('#FFC94D', 0, 22, 1.2); D.add(lamp);
const rep = card(2.7, 3.5, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = TEAL; c.fillRect(0, 0, w, 210); txt(c, 'INFORME', w / 2, 78, 100, '#fff'); txt(c, 'Riesgo psicosocial', w / 2, 164, 50, '#fff'); [[Y, .5], ['#F2994A', .8], [RED_, .35], [GRN, .65]].forEach(([b, l], i) => { c.fillStyle = '#E3E8EA'; c.beginPath(); c.roundRect(60, 270 + i * 84, w - 120, 44, 22); c.fill(); c.fillStyle = b; c.beginPath(); c.roundRect(60, 270 + i * 84, (w - 120) * l, 44, 22); c.fill(); }); for (let i = 0; i < 2; i++) { c.fillStyle = '#CBD3D6'; c.beginPath(); c.roundRect(60, 628 + i * 52, w - 120 - i * 150, 24, 12); c.fill(); } }, D, 0, 0, 0, .15); for (let i = 1; i < 4; i++) mesh(rb(2.66, 3.46, .1, .05), M(i % 2 ? '#F1EEE4' : '#FFFFFF', .9), i * .03, -i * .03, -.12 - i * .1, rep);
const billT = canvasTex(512, 240, (c, w, h) => { c.fillStyle = '#3FA66B'; c.fillRect(0, 0, w, h); c.strokeStyle = '#D9F2E2'; c.lineWidth = 12; c.strokeRect(18, 18, w - 36, h - 36); c.fillStyle = '#D9F2E2'; c.beginPath(); c.arc(w / 2, h / 2, 76, 0, 7); c.fill(); txt(c, '$', w / 2, h / 2 + 6, 120, '#2C7A4C'); });
const bills = Array.from({ length: 64 }, (_, i) => { const o = new THREE.Mesh(new THREE.BoxGeometry(1.9, .9, .04), new THREE.MeshStandardMaterial({ map: billT, roughness: .8, emissive: '#fff', emissiveMap: billT, emissiveIntensity: .25 })); o.castShadow = true; o.userData = { a: rnd(), b: rnd(), c: rnd(), i }; D.add(o); return o; });
const dust = Array.from({ length: 26 }, () => { const o = mesh(sph(.22), new THREE.MeshStandardMaterial({ color: '#E8DFCB', transparent: true, opacity: .5, roughness: 1 }), 0, 0, 0, D); o.castShadow = false; o.userData = { a: rnd(), b: rnd(), c: rnd() }; return o; });
const steps = ['Se aplica', 'Se imprime', 'Se archiva'].map((s, i) => card(3, .95, (c, w, h) => { c.fillStyle = i === 2 ? RED_ : G; c.fillRect(0, 0, w, h); txt(c, s, w / 2, h / 2 + 4, 106, i === 2 ? '#fff' : Y); }, D, 0, 0, 0, .4));
const big = card(6.4, 1.5, (c, w, h) => { c.fillStyle = Y; c.fillRect(0, 0, w, h); txt(c, 'Batería de riesgo psicosocial', w / 2, h / 2 + 5, 88); }, D, 0, 0, 0, .4);
const bD = board(D, SW, SH), spD = spk(D, 34);

// ---------- SET 2: is it mandatory?
const CI = grp(scene, 1600, 0, 0); mesh(new THREE.PlaneGeometry(500, 500), M('#B5C686', .95), 0, -.02, 0, CI).rotation.x = -Math.PI / 2; mesh(cyl(13, .3, 90), M('#EFE7D6', .85), 0, .1, 0, CI);
const sign = (s, col, w) => canvasTex(w, 170, (c, W_, H_) => { c.fillStyle = col; c.beginPath(); c.roundRect(0, 0, W_, H_, 36); c.fill(); txt(c, s, W_ / 2, 90, 96, '#fff'); });
const gov = grp(CI, -4.4, .25, -1.2); { const m = M('#FFFDF4', .7); mesh(rb(6.4, .5, 4, .06), m, 0, .25, 0, gov); mesh(rb(5.8, 3.6, 3, .05), M('#EFE3C8', .8), 0, 2.2, -.3, gov); for (let i = 0; i < 5; i++) mesh(cyl(.24, 3.2, 20), m, -2.4 + i * 1.2, 2.1, 1.5, gov); mesh(rb(6.4, .5, 4, .06), m, 0, 3.95, 0, gov); const s = new THREE.Shape(); s.moveTo(-3.2, 0); s.lineTo(3.2, 0); s.lineTo(0, 1.4); mesh(new THREE.ExtrudeGeometry(s, { depth: 3.6, bevelEnabled: false }), m, 0, 4.2, -1.8, gov); mesh(cyl(.05, 1.8), M('#888'), 0, 6.3, 0, gov); [['#FCD116', .3, .15], ['#003893', .15, -.08], ['#CE1126', .15, -.23]].forEach(([c, h, y]) => mesh(rb(1.2, h, .06, .01), M(c, .6), .62, 6.85 + y, 0, gov)); panel(4.1, .95, sign('PÚBLICAS', '#1565C0', 730), gov, 0, 4.05, 2.25); }
const priv = grp(CI, 4.4, .25, -1.2); { building(4, 6.4, 3.4, '#F3C98B', priv, -.9, -.4); const sh = grp(priv, 2.1, 0, .6); mesh(rb(2.4, 2.4, 2.4, .06), M('#FFFFFF', .7), 0, 1.2, 0, sh); for (let i = 0; i < 6; i++) mesh(rb(.42, .12, 1, .03), M(i % 2 ? '#FFFFFF' : '#FF7043', .6), -1.05 + i * .42, 2.3, 1.45, sh).rotation.x = .4; mesh(rb(1.3, 1, .06, .03), GLASS, -.2, 1.2, 1.22, sh); panel(4.1, .95, sign('PRIVADAS', '#C2410C', 730), priv, 0, 4.05, 2.5); }
for (let i = 0; i < 80; i++) { const a = rnd() * 6.283, r = 17 + rnd() * 50, x = Math.cos(a) * r, z = Math.sin(a) * r; if (z > 2 && Math.abs(x) < 16) continue; tree(rnd() < .6, x, z, CI); } for (let i = 0; i < 16; i++) building(10, 12 + rnd() * 20, 10, BC[Math.floor(rnd() * 6)], C, -90 + i * 12, -62 - rnd() * 14);

const ck = grp(CI, 0, WIDE ? 9.2 : 11, 1); check3(GRN, 1.3, ck);
// ---------- SET 3: how often (gauge + calendars)
const GA = grp(scene, 2000, 0, 0); room(GA, '#F6E2C0', '#E9CF9E'); const dial = grp(GA, 0, 5.7, -1); const seg = (a0, a1, c) => { const m = mesh(new THREE.TorusGeometry(3.6, .62, 20, 50, a1 - a0), M(c, .4), 0, 0, 0, dial); m.rotation.z = a0; return m; }; seg(2.13, Math.PI, GRN); seg(1.08, 2.07, Y); seg(0, 1.02, RED_);
const needle = grp(dial, 0, 0, .7); { const n = mesh(new THREE.ConeGeometry(.24, 3.1, 20), M(G, .35, .2), 0, 1.5, 0, needle); n.castShadow = true; mesh(cyl(.5, .4, 32), M(G, .35, .2), 0, 0, 0, needle).rotation.x = Math.PI / 2; }
[['Bajo', 2.62], ['Medio', 1.57], ['Alto', .52]].forEach(([s, a]) => { const t = canvasTex(420, 150, (c, w, h) => { txt(c, s, w / 2, h / 2 + 4, 116); }); panel(2.1, .75, t, dial, Math.cos(a) * 4.95, Math.sin(a) * (4.75) + .1, .2); });
const cal = (n, u, col, x) => card(3.1, 3, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = col; c.fillRect(0, 0, w, 130); for (const q of [.25, .75]) { c.fillStyle = G; c.beginPath(); c.roundRect(w * q - 14, -20, 28, 84, 14); c.fill(); } txt(c, 'CADA', w / 2, 82, 70, '#fff'); txt(c, n, w / 2, 325, 300, col === Y ? '#8A6500' : col); txt(c, u, w / 2, 560, 104); }, GA, x, 2.35, 1.2);
const cals = [cal('1', 'año', RED_, 1.75), cal('2', 'años', GRN, -1.75)];

const quest = [['En el trabajo', TEAL], ['Fuera de él', '#7E57C2'], ['Estrés', RED_]].map(([s, col], i) => card(2.9, 3.9, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = col; c.fillRect(0, 0, w, 170); txt(c, s, w / 2, 90, 80, '#fff'); for (let r = 0; r < 6; r++) { const y = 235 + r * 102; c.fillStyle = '#CBD3D6'; c.beginPath(); c.roundRect(44, y, 300 - (r % 3) * 45, 26, 13); c.fill(); for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(410 + k * 56, y + 14, 19, 0, 7); c.lineWidth = 5; c.strokeStyle = '#90A0A6'; c.stroke(); if (k === (r * 2 + i) % 4) { c.fillStyle = col; c.beginPath(); c.arc(410 + k * 56, y + 14, 12, 0, 7); c.fill(); } } } }, GA, 0, 0, 0, .12));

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
const FALL = at('p1', .6), SLAM = at('p1', .9), ST = [at('p2', .57), at('p2', .7), at('p2', .86)], CK = at('p3', .22), QS = [at('p4', .1), at('p4', .42), at('p4', .74)], HI = at('p5', .2), Y1 = at('p5', .4), LO = at('p5', .62), Y2 = at('p5', .8), OPN = at('p6', .12), ALV = at('p6', .62), PICK = at('p7', .72), LEV = at('p8', .3), RSV = at('p8', .64), SGN = at('p9', .25), COM = at('p10', .5), CMP = at('p11', .8), ACT = at('p12', .62);
const TAG = { p2: 'Directo <b>al archivo</b>', p3: 'Es <b>obligatoria</b>', p4: '¿Qué <b>mide</b>?', p5: '¿Cada <b>cuánto</b>?', p6: 'Documento <b>vivo</b>', p7: 'Aplica <b>la batería</b>', p8: 'Riesgo <b>por grupos</b>', p9: 'Informe <b>firmado</b>', p10: 'Comité de <b>Convivencia</b>', p11: 'Evalúa <b>qué cambió</b>' };
const FIC = ['p6', 'p7', 'p8', 'p9', 'p10', 'p11', 'p12'];
window.DUR = T.total; const sets = [A, B, C, D, CI, GA];
window.seek = t => {
  let k = T.scenes.length - 1; while (k > 0 && t < T.scenes[k].start) k--; const s = T.scenes[k], id = s.id, lt = t - s.start, g = (t0, w = .45) => clamp((t - t0) / w), sc = v => Math.max(.001, back(v));
  const set = { p1: D, p2: D, p3: CI, p4: GA, p5: GA, p6: D, p7: B, p12: A, c: A }[id] ?? C; sets.forEach(o => { o.visible = o === set; }); let shot, gloom = 0; hemi.intensity = .6;
  if (set === D) {
    const p6 = id === 'p6', slam = p6 ? 0 : ss((t - SLAM + .16) / .16), opn = p6 ? back(g(OPN, .5)) : 1 - slam; hd.position.z = -1.6 + 3.3 * opn; gloom = p6 ? .45 * (1 - ss((t - OPN) / .8)) : .45 * ss((t - SLAM) / .6);
    drs.forEach(d => { if (d === hd) return; const q = (t - (p6 ? 1e3 : SLAM)) * 14 - Math.hypot(d.userData.i, d.userData.j - 1) * 2; d.position.z = -1.6 + (q > 0 && q < 6.28 ? .1 * Math.sin(q) : 0); });
    const fall = p6 ? 0 : Math.pow(g(FALL, .55), 2), rise = p6 ? out(g(OPN + .25, 1)) : 0, flip = p6 ? io(g(ALV - .25, .6)) : 0;
    rep.visible = (!p6 && id === 'p1' && t < SLAM) || (p6 && t > OPN + .15 && flip < .5); if (p6) { rep.position.set(0, lerp(HY - .4, 7.6, rise), lerp(.2, 3.4, rise)); rep.rotation.set(0, rise * 6.283 + flip * Math.PI, 0); rep.scale.setScalar(lerp(.7, 1.15, rise)); } else { rep.position.set(0, lerp(8 + .1 * Math.sin(t * 2.5), HY - .3, fall), lerp(1.4, .1, fall)); rep.rotation.set(-.75 * fall, .12 * Math.sin(t * 1.8) * (1 - fall), 0); rep.scale.setScalar(sc(g(-.25, .5)) * lerp(1.12, .85, fall)); }
    bills.forEach(o => { const d = o.userData, q = clamp((t + .55 - d.i * .036) / .85); o.visible = id === 'p1' && q > 0 && q < 1; const s0 = d.i % 2 ? 1 : -1, e = q * q; o.position.set(lerp(s0 * (WIDE ? 8 : 4) * (.55 + d.a * .5), 0, e), lerp(10.5 + d.b * 4 - (d.c * 6), 8, e) + Math.sin(q * 3.14) * 1.2, lerp(4 + d.c * 2, 1.7, e)); o.rotation.set(q * 5 + d.a * 6, q * 4 + d.b * 6, d.c * 3); o.scale.setScalar(lerp(1.2, .5, e)); });
    dust.forEach(o => { const d = o.userData, q = (t - SLAM) / 1.5, on = !p6 && q > 0 && q < 1; o.visible = on; if (on) { const a = d.a * 6.283, r = 1.4 + out(q) * (1.5 + d.b * 2.5); o.position.set(Math.cos(a) * r, HY + Math.sin(a) * r * .75 + q, -.9 + d.c); o.scale.setScalar(.5 + q * 2 * d.c + .3); o.material.opacity = .55 * (1 - q); } });
    { const v = g(at('p2', .26), .4); big.visible = id === 'p2' && v > 0; big.position.set(0, WIDE ? 8.1 : 11.9, 1); big.scale.setScalar(sc(v) * (WIDE ? 1.25 : 1.2)); }
    steps.forEach((o, i) => { const v = g(ST[i], .35); o.visible = id === 'p2' && v > 0; o.position.set(WIDE ? (i - 1) * 4.2 : 0, WIDE ? 5.9 : 10 - i * 1.6, 1); o.rotation.z = (i - 1) * -.03; o.scale.setScalar(sc(v) * (WIDE ? 1.3 : 1.45)); });
    lamp.position.set(0, HY + 1.6, 1.4); lamp.intensity = p6 ? 90 * ss((t - OPN) / .5) : 0; bD.visible = flip >= .5; bD.position.set(0, WIDE ? 6.2 : 7.6, 3.4); bD.rotation.y = (1 - flip) * -Math.PI; bD.scale.setScalar(lerp(.6, WIDE ? .95 : 1, flip)); if (bD.visible) draw(bD.userData.s, img.tablero, WIDE ? [0, 0, 2560] : [1520, 290, 1010], null);
    spD.forEach(o => { const d = o.userData, a = d.a * 6.283, q = (d.c + t * .6) % 1, on = p6 ? ss((t - OPN - .2) / .4) : 0; o.visible = on > 0; o.position.set(Math.cos(a) * (1.5 + q * 4.5), HY + d.b * 6 + q * 2, 2 + Math.sin(a) * 1.5); o.scale.setScalar((1.4 - q) * on + .001); });
    const a0 = c3(1200, [6.6, 6.5], 0, -.24, .16, [4.7, 5.6]), a1 = c3(1200, [5.6, 5.6], 0, .06, .16, [4, 4.6]), a2 = c3(1200, [7.6, 5.6], 0, .02, .05, [4.9, 6.6]), a3 = c3(1200, [7.4, 6], 1.5, .04, .05, [3.85, 4.5]);
    shot = id === 'p1' ? mixC(a0, a1, io((t - FALL + .4) / .9)) : p6 ? mixC(a1, a3, io((t - OPN - .1) / 1.1)) : mixC(a1, a2, io(lt / 1.4)); if (!p6 && t > SLAM) shot.shake = Math.exp(-(t - SLAM) * 6) * 1.1; if (id === 'p2') ST.forEach(q => { if (t > q) shot.shake = Math.max(shot.shake || 0, Math.exp(-(t - q) * 9) * .6); }); shot.sh = 15;
  } else if (set === CI) {
    ck.scale.setScalar(sc(g(CK, .5)) * (WIDE ? 1.5 : 1.7)); ck.rotation.y = .35 * Math.sin(t * 2.2); gov.scale.setScalar(sc(g(at('p3', .5), .5))); priv.scale.setScalar(sc(g(at('p3', .72), .5)));
    shot = mixC(c3(1600, [6.6, 5.6], 0, -.3, .12, [6.6, 8.2]), c3(1600, [6.2, 5.4], 0, .06, .1, [7.4, 8.2]), io(lt / 2.6)); shot.sh = 24;
  } else if (set === GA) {
    const p4 = id === 'p4'; dial.visible = !p4; quest.forEach((o, i) => { const v = g(QS[i], .5); o.visible = p4 && v > 0; o.position.set((i - 1) * (WIDE ? 4.1 : 2.55), lerp(12, WIDE ? 4.6 : 5.6 + (i === 1 ? .9 : 0), back(v)), i === 1 ? .7 : .3); o.rotation.set(0, (1 - v) * 3 + .1 * Math.sin(t * 1.6 + i), (1 - i) * .05); o.scale.setScalar(WIDE ? 1.25 : .87); });
    needle.rotation.z = lerp(lerp(1.1, -1.05, back(g(HI, .5))), .75, io(g(LO, .6))) + .03 * Math.sin(t * 9); cals.forEach((o, i) => { const v = g(i ? Y2 : Y1, .45); o.visible = !p4 && v > 0; o.scale.setScalar(sc(v)); o.rotation.y = (1 - v) * 2; });
    shot = p4 ? mixC(c3(2000, [5.6, 4.7], 0, -.2, .05, [4.3, 5]), c3(2000, [5.6, 4.7], 0, .06, .03, [4, 4.6]), ss(lt / 3)) : mixC(c3(2000, [5.7, 5.3], 0, .22, .06, [5.8, 7.3]), c3(2000, [5.4, 5.2], 0, -.03, .04, [5.5, 7]), ss(lt / 3.5)); shot.sh = 14;
  } else if (set === B) {
    bB.position.set(WIDE ? 1.7 : 0, WIDE ? 4.6 : 7.95, WIDE ? .6 : -.6); bB.rotation.y = WIDE ? -.06 : 0; bB.scale.setScalar(WIDE ? .98 : 1.18); const mid = at('p7', .66), rd_ = t < mid;
    psy.userData.arms[1].rotation.z = 1.1 + (rd_ ? .25 * Math.sin(t * 7) : 0); psy.userData.arms[0].rotation.z = .9; wk.userData.arms.forEach((a, i) => { a.rotation.z = .5 + (rd_ ? 0 : .5 + .2 * Math.sin(t * 7 + i)); }); psy.userData.head.rotation.z = rd_ ? -.12 + .05 * Math.sin(t * 8) : -.05; wk.userData.head.rotation.z = rd_ ? 0 : .06 * Math.sin(t * 8);
    const hy = WIDE ? 5.9 : 4.85, vq = g(at('p7', .42), .3) * (1 - g(mid, .2)), va = g(mid, .3); bq.visible = vq > 0; ba.visible = va > 0; bq.position.set(psy.position.x + .3, hy, PZ + .8); ba.position.set(wk.position.x - .3, hy, PZ + .8); bq.scale.setScalar(sc(vq)); ba.scale.setScalar(sc(va)); lic.visible = true; const lv = g(at('p7', .14), .4) * (1 - g(at('p7', .42), .25)); lic.scale.setScalar(sc(lv) * (WIDE ? .8 : .62)); lic.position.set(psy.position.x + (WIDE ? .6 : .5), hy + (WIDE ? .3 : .15), PZ + 1);
    draw(bB.userData.s, img[t < PICK ? 'sesion' : 'sesion2'], WIDE ? [540, 180, 1980] : [775, 370, 1500], t < PICK ? [812, 732, 1370, 74, Y, (t - at('p7', .42)) / .35] : [1103, 817, 280, 202, GRN, (t - PICK - .05) / .3]);
    shot = mixC(WIDE ? c3(398.6, 4.5, 0, .22, .08, 5.2) : c3(400, 6.7, 0, .2, .06, 4.1), WIDE ? c3(398.6, 4.4, 0, -.02, .03, 4.9) : c3(400, 6.9, 0, -.03, .02, 3.75), ss(lt / 2.2)); shot.sh = 17;
  } else if (set === C) {
    psC.userData.arms[0].rotation.z = .2; psC.userData.arms[1].rotation.z = 1.5 + .12 * Math.sin(t * 5); psC.userData.head.rotation.y = .5; const p11 = id === 'p11'; mon.visible = !p11; psC.visible = !p11;
    two.forEach((o, i) => { const v = g(at('p11', i ? .42 : .22), .5); o.visible = p11 && v > 0; o.position.set(WIDE ? (i ? 3.55 : -3.55) : 0, WIDE ? 5.5 : i ? 5.2 : 9.45, 1); o.rotation.y = (1 - out(v)) * (i ? -1.6 : 1.6) + (WIDE ? (i ? -.08 : .08) : 0); o.scale.setScalar(sc(v)); if (o.visible) draw(o.userData.s, img[i ? 'res2025' : 'res2024'], [560, 490, 1190], [1440, 698, 286, 502, i ? GRN : Y, (t - CMP - i * .12) / .35]); });
    const full = [0, 0, 2560], z = io((t - LEV + .5) / .7);
    if (id === 'p8') { if (t < RSV) draw(ms, img.tablero, WIDE ? L3(full, [1000, 290, 1560], z) : L3([1240, 180, 1300], [1520, 290, 1010], z), [1572, 588, 892, 102, RED_, (t - LEV - .15) / .35]); else draw(ms, img.reserva, WIDE ? [760, 480, 1760] : [1380, 500, 1120], [1638, 786, 556, 60, Y, (t - RSV - .1) / .35]); }
    else if (id === 'p9') draw(ms, img.grupo, WIDE ? [560, 560, 1960] : [550, 555, 1340], [WIDE ? 560 : 565, 714, WIDE ? 1945 : 1305, 142, GRN, (t - SGN) / .35]);
    else if (id === 'p10') draw(ms, img.comite, WIDE ? [0, 100, 2400] : [0, 330, 1240], [18, 888, 450, 222, Y, (t - COM) / .35]);
    lock.visible = id === 'p8' && t > RSV; lock.scale.setScalar(sc(g(RSV, .4)) * (WIDE ? 1.15 : .95)); lock.position.set(WIDE ? SW / 2 - .4 : 1.7, WIDE ? 4.3 : MY - 2.1, .9); lock.rotation.y = .25 * Math.sin(t * 2.2); shk.position.y = lerp(.95, .6, out(g(RSV + .4, .25)));
    const m0 = c3([800.7, 801.2], [MY - .9, MY - .7], 0, .38, .1, [4.4, 5.6]), m1 = c3(800, [MY - .35, MY - .25], 0, -.06, .03, [3.05, 4]); shot = id === 'p8' ? mixC(m0, m1, io((lt - .1) / 1.1)) : p11 ? mixC(c3(800, [7, 5.2], 0, .14, .06, [4.1, 5.2]), c3(800, [7, 5.2], 0, -.03, .03, [3.7, 4.6]), ss(lt / 4)) : mixC({ ...m1, az: id === 'p9' ? -.09 : .09 }, { ...m1, r: m1.r * 1.04 }, ss(lt / 4));
  } else {
    const act = ss((t - ACT) / .5); gloom = .35 * (1 - act); team.forEach((p, i) => { mood(p, lerp(.6, -1, act)); const ch = act * back(g(ACT + i * .09, .5)); p.userData.arms.forEach((a, j) => { a.rotation.z = .12 + ch * (j === i % 2 ? 2.7 : .3); a.rotation.x = ch * (j ? .45 : -.45); }); p.userData.head.rotation.z = lerp(-.3, -.04, act); p.position.y = act * Math.abs(Math.sin((t - ACT) * 6 + i)) * .28 * clamp(1.6 - (t - ACT)); });
    bA.position.set(0, WIDE ? 7.6 : 8.7, -4); bA.scale.setScalar(WIDE ? .82 : .92); draw(bA.userData.s, img.tablero, WIDE ? [0, 0, 2560] : [1520, 290, 1010], null, lerp(.35, 1, act));
    sparkA.forEach(o => { const d = o.userData, a = d.a * 6.28, q = (d.c + t * .6) % 1; o.visible = act > 0; o.position.set(Math.cos(a) * (2 + q * 5), 3 + d.b * 7 + q, Math.sin(a) * 2); o.scale.setScalar((1.4 - q) * act + .001); });
    shot = mixC(c3(0, [5.9, 5.2], -.6, .16, .08, [4, 5]), c3(0, [6.1, 5.3], -.6, .02, .04, [4.3, 5.4]), ss(lt / 4));
  }
  R.toneMappingExposure = lerp(1.06, .7, gloom); place(shot); R.render(scene, cam);
  // ----- DOM
  $('vig').style.opacity = .8 * gloom; const tg = TAG[id], t0 = s.start + .15; $('tag').style.display = tg && t >= t0 ? '' : 'none'; $('tagN').style.display = 'none'; if (tg) { if ($('tagT').dataset.v !== tg) { $('tagT').dataset.v = tg; $('tagT').innerHTML = tg; } pop($('tag'), (t - t0) / .4, -40); }
  $('ej').style.opacity = FIC.includes(id) && t > ALV ? 1 : 0;
  const cap = s.caps.find((c, i) => t >= c[1] && (t < c[2] || (i === s.caps.length - 1 && t < c[2] + .3))); $('cap').innerHTML = cap ? `<span>${cap[0]}</span>` : '';
  const end = id === 'c'; $('end').style.display = end ? '' : 'none'; const e2 = end ? ss((lt - .1) / .7) : 0; cv.style.filter = end ? `blur(${e2 * 9}px)` : ''; cv.style.transform = end ? `scale(${1 + e2 * .04})` : ''; if (end) { $('endB').style.opacity = e2 * .84; pop($('eL'), (lt - .25) / .4); pop($('eQ'), (lt - .35) / .45); pop($('eU'), (lt - .55) / .45); }
  let fl = 0; for (const n of ['p3', 'p4', 'p6', 'p7', 'p8', 'p12']) fl = Math.max(fl, 1 - Math.abs(t - S[n].start) / .13); $('fl').style.opacity = clamp(fl) * .85;
};
window.seek(0); window.ready = true;
