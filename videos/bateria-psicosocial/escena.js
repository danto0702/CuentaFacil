// Psychosocial risk battery explained in 3D: one deterministic Three.js world driven only by window.seek(t). No clocks, no Math.random. Helpers and models come from ../pesv-3d.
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

// ---------- shared pieces
const sit = (p, k) => { p.userData.mouth = grp(p.userData.head, .315, -.13, 0); const m = mesh(new THREE.TorusGeometry(.1, .022, 8, 18, Math.PI), M('#5B2A1E', .6), 0, 0, 0, p.userData.mouth); m.rotation.y = Math.PI / 2; mood(p, k); return p; };
const mood = (p, k) => { const m = p.userData.mouth; m.scale.y = k; m.position.y = -.13 - .05 * (k > 0 ? 1 : 0); }; // 1 sad arc .. -1 smile
const P = (o, x, z, s, ry, p, k = -1) => { const g = sit(person(o), k); g.scale.setScalar(s); g.position.set(x, 0, z); g.rotation.y = ry; p.add(g); return g; };
const FRONT = -Math.PI / 2;
function card(w, h, draw, p, x, y, z, glowK = .35) { const t = canvasTex(Math.round(w * 220), Math.round(h * 220), draw); const g = grp(p, x, y, z); mesh(rb(w, h, .16, .12), M('#FFFFFF', .6), 0, 0, -.09, g); const o = panel(w - .04, h - .04, t, g, 0, 0, .005); o.material.emissive = new THREE.Color('#fff'); o.material.emissiveMap = t; o.material.emissiveIntensity = glowK; o.material.toneMapped = true; return g; }
const txt = (c, s, x, y, size, col = G, al = 'center') => { c.font = `800 ${size}px M`; c.fillStyle = col; c.textAlign = al; c.textBaseline = 'middle'; c.fillText(s, x, y); };
const RED_ = '#E53935', GRN = '#26C281', BLU = '#29B6F6', TEAL = '#0E7C86';
const lvlCol = l => l > .5 ? GRN : l > .22 ? Y : RED_;
// phone-style battery: glass tube, cap, fill that follows the level
const glass = new THREE.MeshStandardMaterial({ color: '#DDEFF5', transparent: true, opacity: .28, roughness: .08, metalness: .1, depthWrite: false });
function battery(p, s = 1) {
  const g = grp(p); g.scale.setScalar(s); mesh(cyl(1.02, .3, 48), M('#2B2F33', .35, .5), 0, .15, 0, g); const top = grp(g, 0, 3.85, 0); mesh(cyl(1.02, .3, 48), M('#2B2F33', .35, .5), 0, 0, 0, top); mesh(cyl(.42, .34, 32), M('#C9CDD1', .25, .8), 0, .3, 0, top);
  const fm = new THREE.MeshStandardMaterial({ color: GRN, emissive: GRN, emissiveIntensity: .55, roughness: .35 }); const fill = mesh(cyl(.86, 1, 48), fm, 0, 0, 0, g); const tube = mesh(cyl(1, 3.4, 48), glass, 0, 2, 0, g); tube.castShadow = false; tube.renderOrder = 4;
  g.userData = { top, set(l) { const h = Math.max(.04, l * 3.36); fill.scale.y = h; fill.position.y = .32 + h / 2; fm.color.set(lvlCol(l)); fm.emissive.set(lvlCol(l)); }, fm, fill, tube }; g.userData.set(1); return g;
}
const checkS = (k = 1) => new THREE.Shape([[-.85, .05], [-.45, .45], [-.12, .1], [.75, 1], [1.15, .6], [-.12, -.7]].map(p => new THREE.Vector2(p[0] * k - .1 * k, p[1] * k - .1 * k)));
const check3 = (c, k, p) => mesh(new THREE.ExtrudeGeometry(checkS(k), { depth: .25 * k, bevelEnabled: true, bevelSize: .04 * k, bevelThickness: .04 * k }), M(c, .35), 0, 0, 0, p);
const cross3 = (c, k, p) => { const g = grp(p); for (const s of [-1, 1]) mesh(rb(2.4 * k, .5 * k, .35 * k, .1 * k), M(c, .4), 0, 0, 0, g).rotation.z = s * Math.PI / 4; return g; };
const woodT = canvasTex(1024, 1024, (c, w, h) => { for (let i = 0; i < 8; i++) for (let j = -1; j < 2; j++) { c.fillStyle = ['#C4955F', '#CDA271', '#BE8F5B', '#C99C68'][(i * 3 + j + 4) % 4]; c.fillRect((j + (i % 2) * .5) * 512, i * 128, 510, 126); } }); woodT.wrapS = woodT.wrapT = THREE.RepeatWrapping; woodT.repeat.set(12, 12);
const room = (i, wall, floor, zw = -9) => { const g = grp(scene, i * 200, 0, 0); const f = mesh(new THREE.PlaneGeometry(110, 110), floor ? M(floor, .85) : new THREE.MeshStandardMaterial({ map: woodT, roughness: .7 }), 0, 0, 0, g); f.rotation.x = -Math.PI / 2; mesh(new THREE.BoxGeometry(110, 50, .4), M(wall, .95), 0, 25, zw, g); mesh(new THREE.BoxGeometry(110, .7, .3), M('#FFFFFF', .7), 0, .35, zw + .3, g); return g; };
const podium = (p, x, z, r, c) => { const g = grp(p, x, 0, z); mesh(cyl(r, .5, 72), M('#FFFDF6', .8), 0, .25, 0, g); mesh(new THREE.TorusGeometry(r, .12, 12, 90), M(c, .4), 0, .5, 0, g).rotation.x = Math.PI / 2; return grp(g, 0, .5, 0); };
function desk(p, x, z, s, c = '#9C6B41') { const g = grp(p, x, 0, z); g.scale.setScalar(s); mesh(rb(3.4, .16, 1.6, .06), M(c, .55), 0, 1.45, 0, g); mesh(rb(3.2, 1.1, .1, .03), M('#F4F1EA', .8), 0, .85, .6, g); for (const q of [-1, 1]) mesh(rb(.12, 1.45, 1.4, .03), M('#F4F1EA', .8), q * 1.6, .72, 0, g); mesh(rb(1.3, .06, .85, .03), M('#C9CDD1', .3, .6), 0, 1.56, 0, g); const l = mesh(rb(1.3, .85, .06, .04), M('#C9CDD1', .3, .6), 0, 1.98, .48, g); l.rotation.x = .22; mesh(sph(.09), M('#FFFFFF', .4), 0, 2, .53, g); return g; }
const plant = (p, x, z, s) => { const g = grp(p, x, 0, z); g.scale.setScalar(s); mesh(cyl(.55, 1.1, 24, .75), M('#FFFFFF', .5), 0, .55, 0, g); for (let i = 0; i < 9; i++) { const l = mesh(new THREE.SphereGeometry(.5, 12, 10), M(['#5C8A4A', '#6E9A4B', '#83AB55'][i % 3], .7), 0, 0, 0, g); const a = i * 2.4, q = .25 + (i % 3) * .28; l.scale.set(.42, 1.5, .16); l.position.set(Math.cos(a) * q, 2 + (i % 4) * .28, Math.sin(a) * q); l.rotation.set(Math.sin(a) * .7, -a, -Math.cos(a) * .7); } };

// ---------- SET 0: the office and its batteries
const A = room(0, '#F0DDB8'); const DS = 1.9; const dk = desk(A, 0, 0, DS);
const hero = P({ shirt: '#1E88E5', skin: '#C68863' }, 0, -2.1, 2.15, FRONT, A, -1); const bat = battery(A, 1);
const pctC = canvasTex(512, 256, () => {}); const pct = new THREE.Sprite(new THREE.SpriteMaterial({ map: pctC, depthTest: false, fog: false, toneMapped: false })); pct.renderOrder = 9; pct.scale.set(2.7, 1.35, 1); A.add(pct); let pctV = '';
const setPct = v => { const s = Math.round(v * 100) + '%'; if (s === pctV) return; pctV = s; const c = pctC.image.getContext('2d'); c.clearRect(0, 0, 512, 256); c.lineJoin = 'round'; c.font = '800 190px M'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeStyle = G; c.lineWidth = 34; c.strokeText(s, 256, 134); c.fillStyle = '#fff'; c.fillText(s, 256, 134); pctC.needsUpdate = true; };
const mates = [[-6.2, -4.6, '#FFC107', '#8D5B3E', .62], [6.2, -4.6, '#26C281', '#E0AC86', .4], [-11.5, -5.4, '#FF7043', '#C68863', .5], [11.5, -5.4, '#7E57C2', '#8D5B3E', .7]].map(([x, z, s, k, l0], i) => { desk(A, x, z + 1.5, 1.45); const m = P({ shirt: s, skin: k }, x, z, 1.65, FRONT, A); const b = battery(A, .52); b.position.set(x, 5.1, z); return { m, b, l0, i }; });
const papers = Array.from({ length: 22 }, (_, i) => { const m = mesh(rb(1.15, .1, 1.45, .02), M(['#FFFFFF', '#FFF4D6', '#F1F1F1'][i % 3], .9), 2.25 + (rnd() - .5) * .2, 0, .1 + (rnd() - .5) * .15, A); m.rotation.y = (rnd() - .5) * .35; m.material = m.material.clone(); m.material.emissive = new THREE.Color('#fff'); m.material.emissiveIntensity = .28; return m; });
mesh(cyl(.3, .7), M(Y, .4), -2.4, 3.15, .4, A); plant(A, -9, -7.6, 1.8); plant(A, 9.2, -7.6, 1.7);
// what drains people
const clock = grp(A); mesh(cyl(1.35, .35, 60), M(G, .4), 0, 0, 0, clock).rotation.x = Math.PI / 2; mesh(cyl(1.17, .38, 60), M('#FFFFFF', .5), 0, 0, .02, clock).rotation.x = Math.PI / 2; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; mesh(rb(.09, .22, .06, .02), M(G), Math.sin(a) * .98, Math.cos(a) * .98, .23, clock).rotation.z = -a; } const hh = grp(clock, 0, 0, .26), mm = grp(clock, 0, 0, .3); mesh(rb(.13, .62, .06, .03), M(G), 0, .28, 0, hh); mesh(rb(.09, .92, .06, .03), M(RED_), 0, .42, 0, mm); mesh(cyl(.1, .1), M(G), 0, 0, .33, clock).rotation.x = Math.PI / 2;
const bubble = (s, col, w) => { const g = grp(A); const t = canvasTex(w, 330, (c, W_, H_) => { c.fillStyle = col; c.beginPath(); c.roundRect(10, 10, W_ - 20, 230, 70); c.fill(); c.beginPath(); c.moveTo(W_ * .62, 235); c.lineTo(W_ * .74, 320); c.lineTo(W_ * .78, 235); c.fill(); txt(c, s, W_ / 2, 130, 104, '#fff'); }); const p = panel(w / 270, 330 / 270, t, g, 0, 0, 0); p.material.emissive = new THREE.Color('#fff'); p.material.emissiveMap = t; p.material.emissiveIntensity = .5; return g; };
const bub = [bubble('¡Es para ya!', RED_, 780), bubble('¿Y el informe?', '#37474F', 900)];
const dom = card(2.5, 2.3, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = RED_; c.fillRect(0, 0, w, 150); txt(c, 'DOMINGO', w / 2, 78, 88, '#fff'); txt(c, 'Reunión', w / 2, 260, 96); txt(c, '7:00 a. m.', w / 2, 385, 88, RED_); }, A, 0, 0, 0);
// the questionnaires that come out of the battery
const quest = [['Intralaboral', TEAL], ['Extralaboral', '#7E57C2'], ['Estrés', RED_]].map(([s, col], i) => card(2.9, 3.9, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = col; c.fillRect(0, 0, w, 170); txt(c, s, w / 2, 90, 90, '#fff'); for (let r = 0; r < 6; r++) { const y = 235 + r * 102; c.fillStyle = '#CBD3D6'; c.beginPath(); c.roundRect(44, y, 300 - (r % 3) * 45, 26, 13); c.fill(); for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(410 + k * 56, y + 14, 19, 0, 7); c.lineWidth = 5; c.strokeStyle = '#90A0A6'; c.stroke(); if (k === (r * 2 + i) % 4) { c.fillStyle = col; c.beginPath(); c.arc(410 + k * 56, y + 14, 12, 0, 7); c.fill(); } } } }, A, 0, 0, 0, .12));
const halo = new THREE.PointLight('#FFC94D', 0, 20, 1.3); A.add(halo);
const sparks = Array.from({ length: 30 }, () => { const o = mesh(new THREE.OctahedronGeometry(.07 + rnd() * .09, 0), glow('#FFD54F', 2), 0, 0, 0, A); o.castShadow = false; o.userData = { a: rnd(), b: rnd(), c: rnd() }; return o; });

// ---------- SET 1: the three things it looks at
const B = room(1, '#DCEBE8', '#C9DDD6', -10); const PX = [-13, 0, 13];
const pods = PX.map((x, i) => { const g = podium(B, x, 0, 5.1, [TEAL, '#7E57C2', RED_][i]); const n = text3(String(i + 1), 1.7, .5, M([TEAL, '#7E57C2', RED_][i], .35)); n.position.set(-3.4, .02, 3.1); g.add(n); return g; });
{ const g = pods[0]; desk(g, .3, .6, 1.3); P({ shirt: '#1E88E5', skin: '#E0AC86' }, .3, -.9, 1.5, FRONT, g, 1); const jefe = P({ shirt: '#37474F', skin: '#C68863' }, 3.2, -.6, 1.7, FRONT - .75, g, .3); jefe.userData.arms[0].rotation.z = 1.5; g.userData.jefe = jefe; mesh(rb(1, 1.5, .8, .04), M('#FFFFFF', .9), -1.3, 2.65, .5, g); card(3, 1.9, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); txt(c, 'Metas', w / 2, 70, 80, TEAL); [120, 190, 150, 250].forEach((b, i) => { c.fillStyle = [Y, BLU, GRN, RED_][i]; c.fillRect(90 + i * 125, h - 40 - b, 80, b); }); }, g, -1.6, 5.4, -2.4); }
{ const g = pods[1]; const h = grp(g, -1.2, 0, -1.3); mesh(rb(3.6, 2.7, 3, .08), M('#FFF1D6', .8), 0, 1.35, 0, h); const roof = mesh(new THREE.ConeGeometry(3.05, 1.7, 4), M('#D9573F', .7), 0, 3.5, 0, h); roof.rotation.y = Math.PI / 4; mesh(rb(.8, 1.6, .1, .04), M('#8D5B35'), .8, .8, 1.52, h); mesh(rb(1, .9, .1, .04), glow('#FFE9A8', .5), -.8, 1.6, 1.52, h); const pa = P({ shirt: '#7E57C2', skin: '#C68863' }, 1.6, 1.6, 1.25, FRONT - .3, g), ni = P({ shirt: Y, skin: '#C68863' }, 2.75, 1.9, .8, FRONT + .2, g); const b = bus('#29B6F6'); b.scale.setScalar(.55); b.position.set(-1.2, 0, 3); g.add(b); g.userData = { pa, ni, b }; }
const heart = grp(pods[2], 1.3, 4.7, -.9), heartS = (() => { const s = new THREE.Shape(); s.moveTo(0, -1.5); s.bezierCurveTo(-2.4, .1, -1.9, 1.7, -.95, 1.7); s.bezierCurveTo(-.4, 1.7, 0, 1.3, 0, .95); s.bezierCurveTo(0, 1.3, .4, 1.7, .95, 1.7); s.bezierCurveTo(1.9, 1.7, 2.4, .1, 0, -1.5); return s; })(); mesh(new THREE.ExtrudeGeometry(heartS, { depth: .7, bevelEnabled: true, bevelSize: .2, bevelThickness: .2, bevelSegments: 5, curveSegments: 20 }), M(RED_, .3, .05), 0, 0, -.35, heart);
const strs = P({ shirt: '#FF7043', skin: '#8D5B3E' }, -1.1, 1.2, 1.75, FRONT, pods[2], 1); strs.userData.arms.forEach((a, i) => { a.rotation.z = 2.75; a.rotation.x = (i ? -1 : 1) * .35; });
const ecgC = document.createElement('canvas'); ecgC.width = 900; ecgC.height = 300; const ecgT = new THREE.CanvasTexture(ecgC); ecgT.colorSpace = THREE.SRGBColorSpace; const ecg = panel(5, 1.67, ecgT, pods[2], WIDE ? 2 : .3, 7.6, -1.4); ecg.material.emissive = new THREE.Color('#fff'); ecg.material.emissiveMap = ecgT; ecg.material.emissiveIntensity = .6;
function drawEcg(t) { const c = ecgC.getContext('2d'); c.fillStyle = G; c.beginPath(); c.roundRect(0, 0, 900, 300, 50); c.fill(); c.strokeStyle = '#FF6B61'; c.lineWidth = 13; c.lineJoin = 'round'; c.beginPath(); for (let x = 40; x <= 860; x += 6) { const q = ((x / 260 + t * 1.6) % 1 + 1) % 1; const y = q > .4 && q < .46 ? -45 : q >= .46 && q < .52 ? 105 : q >= .52 && q < .58 ? -80 : q > .7 && q < .82 ? 24 : 0; c.lineTo(x, 160 - y); } c.stroke(); ecgT.needsUpdate = true; }

// ---------- SET 2: is it mandatory?
const C = grp(scene, 400, 0, 0); mesh(new THREE.PlaneGeometry(500, 500), M('#B5C686', .95), 0, -.02, 0, C).rotation.x = -Math.PI / 2; mesh(cyl(13, .3, 90), M('#EFE7D6', .85), 0, .1, 0, C);
const ask = grp(C, 0, 7.6, 1); ask.add(text3('?', 6.2, 1.5, [M(Y, .35), M(G, .5)])); const yes = grp(C, 0, WIDE ? 6.5 : 8.1, 1); yes.add(text3('SÍ', 4.9, 1.6, [M(GRN, .35), M(G, .5)]));
const sign = (s, col, w) => canvasTex(w, 170, (c, W_, H_) => { c.fillStyle = col; c.beginPath(); c.roundRect(0, 0, W_, H_, 36); c.fill(); txt(c, s, W_ / 2, 90, 96, '#fff'); });
const gov = grp(C, -4.4, .25, -1.2); { const m = M('#FFFDF4', .7); mesh(rb(6.4, .5, 4, .06), m, 0, .25, 0, gov); mesh(rb(5.8, 3.6, 3, .05), M('#EFE3C8', .8), 0, 2.2, -.3, gov); for (let i = 0; i < 5; i++) mesh(cyl(.24, 3.2, 20), m, -2.4 + i * 1.2, 2.1, 1.5, gov); mesh(rb(6.4, .5, 4, .06), m, 0, 3.95, 0, gov); const s = new THREE.Shape(); s.moveTo(-3.2, 0); s.lineTo(3.2, 0); s.lineTo(0, 1.4); mesh(new THREE.ExtrudeGeometry(s, { depth: 3.6, bevelEnabled: false }), m, 0, 4.2, -1.8, gov); mesh(cyl(.05, 1.8), M('#888'), 0, 6.3, 0, gov); [['#FCD116', .3, .15], ['#003893', .15, -.08], ['#CE1126', .15, -.23]].forEach(([c, h, y]) => mesh(rb(1.2, h, .06, .01), M(c, .6), .62, 6.85 + y, 0, gov)); panel(4.1, .95, sign('PÚBLICAS', '#1565C0', 730), gov, 0, 4.05, 2.25); }
const priv = grp(C, 4.4, .25, -1.2); { building(4, 6.4, 3.4, '#F3C98B', priv, -.9, -.4); const sh = grp(priv, 2.1, 0, .6); mesh(rb(2.4, 2.4, 2.4, .06), M('#FFFFFF', .7), 0, 1.2, 0, sh); for (let i = 0; i < 6; i++) mesh(rb(.42, .12, 1, .03), M(i % 2 ? '#FFFFFF' : '#FF7043', .6), -1.05 + i * .42, 2.3, 1.45, sh).rotation.x = .4; mesh(rb(1.3, 1, .06, .03), GLASS, -.2, 1.2, 1.22, sh); panel(4.1, .95, sign('PRIVADAS', '#C2410C', 730), priv, 0, 4.05, 2.5); }
for (let i = 0; i < 80; i++) { const a = rnd() * 6.283, r = 17 + rnd() * 50, x = Math.cos(a) * r, z = Math.sin(a) * r; if (z > 2 && Math.abs(x) < 16) continue; tree(rnd() < .6, x, z, C); } for (let i = 0; i < 16; i++) building(10, 12 + rnd() * 20, 10, BC[Math.floor(rnd() * 6)], C, -90 + i * 12, -62 - rnd() * 14);
const crowd = [['#1E88E5', '#C68863'], [Y, '#8D5B3E'], [GRN, '#E0AC86'], ['#FF7043', '#C68863'], ['#7E57C2', '#8D5B3E']].map(([s, k], i) => P({ shirt: s, skin: k, helmet: i === 1 ? Y : null, cap: i === 3 ? G : null }, (i - 2) * 2.1, 4.4 + (i % 2) * .5, 1.25, FRONT, C));

// ---------- SET 3: how often (gauge + calendars)
const D = room(3, '#F6E2C0', '#E9CF9E', -7); const dial = grp(D, 0, 5.7, -1); const seg = (a0, a1, c) => { const m = mesh(new THREE.TorusGeometry(3.6, .62, 20, 50, a1 - a0), M(c, .4), 0, 0, 0, dial); m.rotation.z = a0; return m; }; seg(2.13, Math.PI, GRN); seg(1.08, 2.07, Y); seg(0, 1.02, RED_);
const needle = grp(dial, 0, 0, .7); { const n = mesh(new THREE.ConeGeometry(.24, 3.1, 20), M(G, .35, .2), 0, 1.5, 0, needle); n.castShadow = true; mesh(cyl(.5, .4, 32), M(G, .35, .2), 0, 0, 0, needle).rotation.x = Math.PI / 2; }
[['Bajo', 2.62], ['Medio', 1.57], ['Alto', .52]].forEach(([s, a]) => { const t = canvasTex(420, 150, (c, w, h) => { txt(c, s, w / 2, h / 2 + 4, 116); }); panel(2.1, .75, t, dial, Math.cos(a) * 4.95, Math.sin(a) * (4.75) + .1, .2); });
const cal = (n, u, col, x) => card(3.1, 3, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = col; c.fillRect(0, 0, w, 130); for (const q of [.25, .75]) { c.fillStyle = G; c.beginPath(); c.roundRect(w * q - 14, -20, 28, 84, 14); c.fill(); } txt(c, 'CADA', w / 2, 82, 70, '#fff'); txt(c, n, w / 2, 325, 300, col === Y ? '#8A6500' : col); txt(c, u, w / 2, 560, 104); }, D, x, 2.35, 1.2);
const cals = [cal('1', 'año', RED_, 1.75), cal('2', 'años', GRN, -1.75)];

// ---------- SET 4: who applies it
const E = room(4, '#D8E6F2', '#BFD3E4', -7); plant(E, -7, -5, 1.6); plant(E, 7.2, -5, 1.6);
const any = P({ shirt: '#90A4AE', skin: '#E0AC86', cap: '#546E7A' }, -1.9, 0, 2.2, FRONT, E, -1), psy = P({ shirt: '#FFFFFF', pants: '#2F4858', skin: '#8D5B3E' }, 1.9, 0, 2.2, FRONT, E, -1); { mesh(rb(.06, 1.02, .16, .02), M(TEAL), .32, 1.32, 0, psy); const cb = grp(any, .55, 1.35, 0); mesh(rb(.08, .75, .55, .03), M('#8D5B35'), 0, 0, 0, cb); any.userData.arms.forEach(a => { a.rotation.z = 1.1; }); }
const noX = cross3(RED_, 1.35, E); const lic = card(4.3, 2.75, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = TEAL; c.fillRect(0, 0, w, 130); txt(c, 'LICENCIA SST', w / 2, 70, 84, '#fff'); c.fillStyle = '#D8E6F2'; c.beginPath(); c.roundRect(44, 176, 220, 260, 24); c.fill(); c.fillStyle = '#8D5B3E'; c.beginPath(); c.arc(154, 270, 58, 0, 7); c.fill(); c.fillStyle = TEAL; c.beginPath(); c.ellipse(154, 436, 92, 88, 0, Math.PI, 0); c.fill(); txt(c, 'Psicología', 310, 220, 82, G, 'left'); txt(c, 'con posgrado', 310, 318, 72, G, 'left'); txt(c, 'en SST', 310, 402, 72, G, 'left'); c.fillStyle = GRN; c.beginPath(); c.roundRect(44, 470, w - 88, 104, 40); c.fill(); txt(c, 'VIGENTE', w / 2, 525, 78, '#10261b'); }, E, 0, 0, 0);

// ---------- SET 5: private answers
const F = room(5, '#E5DCF0', '#CFC2DF', -7); const safe = grp(F, -.9, 0, -.8); { const m = M('#4B5B66', .4, .4), z = M('#3A4750', .5, .4); mesh(rb(4.4, .3, 3.4, .08), m, 0, .3, 0, safe); mesh(rb(4.4, .3, 3.4, .08), m, 0, 4.6, 0, safe); for (const s of [-1, 1]) mesh(rb(.3, 4.5, 3.4, .08), m, s * 2.05, 2.45, 0, safe); mesh(rb(4.4, 4.5, .3, .08), z, 0, 2.45, -1.55, safe); }
const door = grp(safe, -2.1, 2.45, 1.75); mesh(rb(4.2, 4.3, .35, .12), M('#5E717D', .35, .45), 2.1, 0, 0, door); const wheel = grp(door, 2.1, .1, .35); mesh(new THREE.TorusGeometry(.75, .11, 12, 40), M(Y, .3, .4), 0, 0, 0, wheel); for (let i = 0; i < 3; i++) mesh(rb(1.5, .12, .12, .04), M(Y, .3, .4), 0, 0, 0, wheel).rotation.z = i * Math.PI / 3;
const ans = quest.map((q, i) => { const g = card(2, 2.7, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = [TEAL, '#7E57C2', RED_][i]; c.fillRect(0, 0, w, 90); txt(c, 'Respuestas', w / 2, 48, 62, '#fff'); for (let r = 0; r < 6; r++) { c.fillStyle = '#CBD3D6'; c.beginPath(); c.roundRect(40, 140 + r * 74, 230 - (r % 3) * 40, 24, 12); c.fill(); c.fillStyle = [TEAL, '#7E57C2', RED_][i]; c.beginPath(); c.arc(330 + ((r + i) % 2) * 50, 152 + r * 74, 17, 0, 7); c.fill(); } }, F, 0, 0, 0); return g; });
const lock = grp(F, -.9, 6.4, 1.9); mesh(rb(1.7, 1.35, .6, .18), M(Y, .3, .25), 0, 0, 0, lock); const shk = mesh(new THREE.TorusGeometry(.56, .15, 14, 30, Math.PI), M('#C9CDD1', .25, .8), 0, .66, 0, lock); mesh(cyl(.17, .66), M(G), 0, .08, 0, lock).rotation.x = Math.PI / 2; mesh(rb(.13, .4, .66, .03), M(G), 0, -.2, 0, lock);
const boss = P({ shirt: '#37474F', pants: '#263238', skin: '#C68863' }, 3.2, 1.2, 2.3, FRONT - .85, F, .4); mesh(rb(.06, .75, .15, .02), M(RED_), .34, 1.3, 0, boss); const bq = grp(F, 3.2, 6.6, 1.2); bq.add(text3('?', 1.5, .4, M(RED_, .4)));

// ---------- camera
const hw = Math.tan(cam.fov * Math.PI / 360) * Math.min(1, W / H);
function place(o) {
  const r = o.r, d = r / hw, ce = Math.cos(o.el); const p = V(Math.sin(o.az) * ce, Math.sin(o.el), Math.cos(o.az) * ce).multiplyScalar(d).add(o.t); if (p.y < .4) p.y = .4;
  if (o.shake) p.add(V(Math.sin(o.shake * 91) * .06 * o.shake, Math.cos(o.shake * 77) * .08 * o.shake, 0));
  cam.position.copy(p); cam.up.set(0, 1, 0); cam.lookAt(o.t); cam.updateMatrixWorld(); scene.fog.near = 70; scene.fog.far = 260;
  const R0 = o.sh ?? 17; const c = sun.shadow.camera; c.left = c.bottom = -R0; c.right = c.top = R0; c.near = 1; c.far = R0 * 6 + 60; c.updateProjectionMatrix(); sun.target.position.copy(o.t); sun.position.copy(o.t).addScaledVector(SUN, R0 * 2.6); sun.target.updateMatrixWorld(); sky.position.copy(p);
}
const mixC = (a, b, k) => ({ t: a.t.clone().lerp(b.t, k), az: lerp(a.az, b.az, k), el: lerp(a.el, b.el, k), r: Math.exp(lerp(Math.log(a.r), Math.log(b.r), k)), sh: lerp(a.sh ?? 17, b.sh ?? 17, k) });
const c3 = (x, y, z, az, el, rt, rw) => ({ t: V(x, WIDE ? y[1] ?? y : y[0] ?? y, z), az, el, r: WIDE ? rw : rt });

// ---------- DOM layer and cues
const $ = id => document.getElementById(id);
const pop = (el, u, dy = 40) => { el.style.opacity = clamp(u * 2); el.style.transform = `translateY(${(1 - out(u)) * dy}px) scale(${lerp(.86, 1, back(u))})`; };
const at = (n, f) => S[n].vo[0] + S[n].vo[1] * f;
const DR = [at('p2', .02), at('p2', .2), at('p2', .4)]; const OPEN = at('p3', .2), L4 = [at('p4', .2), at('p4', .48), at('p4', .74)], SI = at('p5', .4), PUB = at('p5', .58), HI = at('p6', .2), Y1 = at('p6', .4), LO = at('p6', .62), Y2 = at('p6', .8), NOX = at('p7', .16), LIC = at('p7', .74), IN = [0, 1, 2].map(i => S.p8.start + .15 + i * .38), SHUT = S.p8.start + 1.55, CHG = at('p9', .52);
window.DUR = T.total; const all = [A, B, C, D, E, F];
window.seek = t => {
  let k = T.scenes.length - 1; while (k > 0 && t < T.scenes[k].start) k--; const s = T.scenes[k], id = s.id, lt = t - s.start, u = clamp(lt / s.dur); const g = (t0, w = .45) => clamp((t - t0) / w);
  const set = { p4: B, p5: C, p6: D, p7: E, p8: F }[id] ?? A; all.forEach(o => { o.visible = o === set; }); let shot; R.toneMappingExposure = 1.06; hemi.intensity = .6; let gloom = 0;
  if (set === A) {
    const after = id === 'p9' || id === 'c'; // battery level tells the story: 80 -> 8, then back up
    const lvl = after ? lerp(.08, .96, ss((t - CHG) / 2)) : t < S.p2.start ? lerp(.8, .34, io(t / (S.p1.start + S.p1.dur))) : lerp(.34, .08, ss((t - S.p2.start) / 4)); const tired = 1 - clamp((lvl - .1) / .6); gloom = after ? 1 - ss((t - CHG) / 1.2) : id === 'p3' ? 1 - ss((lt - .2) / 1) : ss((t - 1) / 5);
    R.toneMappingExposure = lerp(1.08, .62, gloom); hemi.intensity = lerp(.65, .4, gloom);
    bat.userData.set(lvl); bat.userData.fm.emissiveIntensity = lvl < .22 ? .55 + .6 * Math.max(0, Math.sin(t * 9)) : .55; setPct(lvl);
    const front = id === 'p3' ? io(g(S.p3.start + .1, 1.1)) : 0; bat.position.set(0, lerp(6.1, 2.75, front) + .1 * Math.sin(t * 2), lerp(-2.1, 3.2, front)); bat.scale.setScalar(lerp(1, 1.12, front)); bat.rotation.y = front * Math.PI * 2; const open = id === 'p3' ? back(g(OPEN, .5)) : 0; bat.userData.top.position.y = 3.85 + open * 1.2 + (id === 'p3' ? 14 * Math.pow(g(OPEN + .1, .8), 2) : 0); bat.userData.top.rotation.z = open * .3;
    pct.visible = front < .3; pct.position.set(0, bat.position.y + 2.05, bat.position.z + 1.3);
    // body language
    const sl = Math.sin(t * 3) * .04; hero.position.y = .42 - tired * .22 - (after ? 0 : 0) + (after ? .5 * ss(g(CHG + .7, .6)) : 0); hero.userData.head.rotation.z = -tired * .5 + sl; mood(hero, lerp(-1, 1, clamp(tired * 1.3))); const up = after ? back(g(CHG + .9, .5)) : 0; hero.userData.arms.forEach((a, i) => { a.rotation.z = lerp(1.1 + .12 * Math.sin(t * 12 + i * 3) * (1 - tired), 2.8, up); a.rotation.x = up * (i ? -.3 : .3); });
    mates.forEach(({ m, b, l0, i }) => { const l = after ? lerp(.1, .92, ss((t - CHG - .2 - i * .15) / 1.8)) : lerp(l0, .1, ss((t - 1) / 7)); b.userData.set(l); b.position.y = 5.1 + .08 * Math.sin(t * 2 + i); m.position.y = -.2 - (1 - l) * .12; m.userData.head.rotation.z = -(1 - l) * .4; mood(m, l > .45 ? -1 : 1); m.userData.arms.forEach(a => { a.rotation.z = after && l > .6 ? 2.7 : 1.1; }); b.visible = true; });
    papers.forEach((p, i) => { const v = g(.5 + i * .27, .3), z = after ? g(CHG + .3 + (21 - i) * .03, .3) : 0; p.visible = v > 0 && z < 1 && id !== 'c'; p.position.y = lerp(10, 2.92 + i * .105, v * v) + z * 9; });
    // pressures
    const off = after ? g(CHG - .2, .6) : id === 'p3' ? g(S.p3.start, .35) : 0; const sh = o => Math.max(.001, back(g(o, .4)) * (1 - ss(off))); const dx = WIDE ? 5.2 : 2.95;
    clock.visible = bub[0].visible = bub[1].visible = dom.visible = t > DR[0] - .1 && id !== 'c' && off < 1; clock.position.set(WIDE ? -dx : -2.75, WIDE ? 7 : 7.7, .3); clock.scale.setScalar(sh(DR[0]) * (WIDE ? 1.15 : .86)); mm.rotation.z = -t * 9; hh.rotation.z = -t * 1.3; clock.rotation.z = Math.sin(t * 30) * .03;
    bub[0].position.set(dx - .15, WIDE ? 7.6 : 8.1, .3); bub[0].scale.setScalar(sh(DR[1]) * (WIDE ? 1.1 : .92)); bub[1].position.set(dx - (WIDE ? .3 : .6), WIDE ? 6 : 6.5, .7); bub[1].scale.setScalar(sh(DR[1] + .35) * (WIDE ? 1.1 : .92)); dom.position.set(WIDE ? -dx : -2.7, WIDE ? 3.7 : 4.45, 1); dom.rotation.y = .15; dom.scale.setScalar(sh(DR[2]) * (WIDE ? .95 : .82));
    quest.forEach((q, i) => { const v = id === 'p3' ? g(OPEN + .25 + i * .22, .7) : 0, e = out(v); q.visible = v > 0; const X = (i - 1) * (WIDE ? 3.5 : 2.02), YY = WIDE ? 5.2 : [6.5, 7.7, 6.5][i]; q.position.set(X * e, lerp(4.6, YY, e) + Math.sin(Math.PI * v) * 1.4 + .06 * Math.sin(t * 2.4 + i), 3.2 + e * [1.5, .9, 1.5][i]); if (WIDE) q.position.y = lerp(4.6, 5.4, e) + Math.sin(Math.PI * v) * 1.4; q.rotation.set(0, (1 - e) * 4, (1 - i) * .06 * e); q.scale.setScalar(lerp(.2, WIDE ? .88 : .66, e)); });
    if (id === 'p3' && WIDE) bat.position.y = lerp(6.1, .55, front), bat.position.z = lerp(-2.1, 2.6, front);
    const gl = after ? ss((t - CHG) / .5) : id === 'p3' ? ss((t - OPEN) / .4) : 0; halo.intensity = (id === 'p3' ? 14 : 45) * gl * (id === 'c' ? 0 : 1); halo.position.set(0, bat.position.y + 3, bat.position.z + 2); sparks.forEach(o => { const d = o.userData, a = d.a * 6.28 + t * 1.6, q = (d.c + t * .6) % 1; o.visible = gl > 0; o.position.set(bat.position.x + Math.cos(a) * (1.3 + q * 1.6), bat.position.y + q * 5, bat.position.z + Math.sin(a) * (1.3 + q * 1.6)); o.scale.setScalar(1.3 - q); });
    const near = c3(0, [6.7, 6.5], -1, -.2, .04, 2.6, 4.6), mid = c3(0, [5.6, 5.7], 0, .1, .05, 4.5, 5.5), q3 = c3(0, [5.9, 5.2], 3, .05, .05, 3.7, 4.9);
    if (id === 'p1') shot = mixC(near, mixC(c3(0, [5.7, 5.7], 0, -.1, .07, 4.3, 5.4), mid, u), ss((t - .5) / 2)); else if (id === 'p2') shot = mixC(mid, c3(0, [5.6, 5.7], 0, -.08, .04, 4.25, 5.4), u);
    else if (id === 'p3') shot = mixC(c3(0, [5.6, 5.7], 0, -.08, .04, 4.25, 5.4), mixC(q3, { ...q3, az: -.06 }, u), io(lt / 1)); else shot = mixC(c3(0, [5.6, 5.7], 0, -.16, .05, 4.4, 5.4), c3(0, [5.5, 5.6], -1, .12, .09, 5, 5.9), ss((t - S.p9.start - 1) / 4));
  } else if (set === B) {
    const j = t < L4[0] ? -1 : t < L4[1] ? 0 : t < L4[2] ? 1 : 2; const v = i => c3(200 + PX[i] + (i === 2 ? .2 : 0), [4.1, 3.9], 0, [-.2, .15, -.12][i], .16, 4.9, i === 2 ? 5.2 : 4.6); 
    shot = j < 0 ? mixC({ ...v(0), r: v(0).r * 1.35, az: -.5 }, v(0), io(lt / 1.1)) : j === 0 ? v(0) : mixC(v(j - 1), v(j), io((t - L4[j] + .3) / .75)); if (j < 1 && t > L4[1] - .3) shot = mixC(v(0), v(1), io((t - L4[1] + .3) / .75)); if (j === 1 && t > L4[2] - .3) shot = mixC(v(1), v(2), io((t - L4[2] + .3) / .75)); shot.az += .06 * Math.sin(t * .8); shot.sh = 20;
    pods[0].userData.jefe.userData.arms[0].rotation.z = 1.5 + .25 * Math.sin(t * 9); const o = pods[1].userData; o.b.position.x = -1.2 + Math.sin(t * .9) * 1.2; roll(o.b, o.b.position.x); o.ni.userData.arms[1].rotation.z = 2.5 + .4 * Math.sin(t * 9); o.pa.userData.arms[0].rotation.z = .3; const bt = (t * 1.6) % 1; heart.scale.setScalar(.92 + .13 * Math.exp(-bt * 6) + .07 * Math.exp(-Math.abs(bt - .25) * 14)); heart.rotation.y = Math.sin(t) * .25; drawEcg(t); strs.userData.head.rotation.z = -.25 + .05 * Math.sin(t * 8);
  } else if (set === C) {
    const q = g(SI - .16, .2); ask.visible = q < 1; ask.scale.setScalar(Math.max(.01, back(g(s.start + .1, .4)) * (1 - q))); ask.rotation.y = Math.sin(t * 2.5) * .5; const y = g(SI, .34); yes.visible = y > 0; yes.scale.setScalar(lerp(3, 1, out(y))); yes.rotation.y = .12 * Math.sin(t * 2); const j = t > SI + .2 ? Math.exp(-(t - SI - .2) * 7) : 0;
    [[gov, PUB], [priv, PUB + .75]].forEach(([o, t0]) => { const v = g(t0 - .1, .5); o.visible = v > 0; o.scale.set(1, Math.max(.01, back(v)), 1); }); crowd.forEach((p, i) => { const v = g(PUB + .9 + i * .09, .3); p.userData.arms[1].rotation.z = 2.6 * v; p.position.y = .25 + Math.abs(Math.sin(t * 7 + i)) * .2 * v; });
    shot = mixC(c3(400, [7.6, 8.4], 0, -.2, .03, 5.2, 6.3), c3(400, [6.3, 6.9], 0, .12, .07, 7.6, 7.7), io((t - SI - .25) / 1)); shot.shake = j; shot.sh = 24;
  } else if (set === D) {
    const a = t < LO ? lerp(Math.PI - .15, .45, back(g(HI, .7))) : lerp(.45, 2.0, io((t - LO) / .6)); needle.rotation.z = a - Math.PI / 2 + .03 * Math.sin(t * 13); if (t > LO + .6) needle.rotation.z = lerp(2.0, 2.65, ss((t - LO - .6) / .6)) - Math.PI / 2 + .02 * Math.sin(t * 9);
    [Y1, Y2].forEach((t0, i) => { const v = g(t0, .45), c = cals[i]; c.visible = v > 0; c.scale.setScalar(Math.max(.01, back(v)) * (i === 0 && t > LO ? .92 : 1)); c.rotation.set(0, (1 - out(v)) * 3 + (i ? .12 : -.12), 0); if (WIDE) c.position.x = i ? -6.5 : 6.5, c.position.y = 5.6; });
    shot = mixC(c3(600, [6.7, 6.4], 0, -.12, .04, 4.9, 4.9), c3(600, [5.1, 6], 0, .1, .05, 5.6, 5.5), ss((lt - .4) / 1.6));
  } else if (set === E) {
    const v = g(NOX, .3); noX.visible = v > 0 && t < LIC + 9; noX.scale.setScalar(lerp(2.4, 1, out(v)) * (v > 0 ? 1 : .01)); any.userData.head.rotation.x = .12 * Math.sin(t * 7) * v; mood(any, v > .5 ? 1 : -1); const aw = io((t - NOX - .75) / .7); any.position.x = -1.9 - aw * 7; noX.position.set(any.position.x, 3.2, 1.7); psy.position.x = lerp(1.9, WIDE ? -2.4 : 0, aw); psy.userData.arms[1].rotation.z = 2.2 * back(g(LIC - .1, .4)); psy.userData.arms[0].rotation.z = .15; psy.position.y = .05 * Math.sin(t * 3);
    const l = g(at('p7', .36), .55); lic.visible = l > 0; lic.position.set(WIDE ? 3.3 : 0, WIDE ? 4.6 : lerp(-2, 2.75, out(l)), WIDE ? .8 : 2.6); lic.scale.setScalar(Math.max(.01, back(l)) * (WIDE ? 1.05 : .98)); lic.rotation.set(-.05, (1 - out(l)) * 4 - .1 + .12 * Math.sin(t * 1.5), 0); const pu = g(LIC, .4); if (pu > 0 && pu < 1) lic.scale.multiplyScalar(1 + .1 * Math.sin(Math.PI * pu));
    shot = mixC(c3(800, [3.6, 3.8], 0, .12, .06, 4.4, 3.9), c3(800, [3.7, 3.9], 0, -.1, .05, 3.5, 3.7), ss((t - NOX - .8) / 1));
  } else {
    const cl = g(SHUT, .4); door.rotation.y = lerp(-1.95, 0, cl * cl); wheel.rotation.z = -io((t - SHUT - .35) / .7) * 5; ans.forEach((a, i) => { const v = g(IN[i], .7), e = io(v); a.visible = v < 1 || t < SHUT + .3; a.position.set(lerp(-.9 + (i - 1) * 2.1, -.9, e), lerp(7.2, 2.3, e) + Math.sin(Math.PI * e) * .8, lerp(2.6, -.6, e)); a.rotation.set(0, e * 6.28, (1 - e) * (1 - i) * .1); a.scale.setScalar(lerp(.95, .8, e)); });
    const lk = g(SHUT + .7, .4); lock.visible = lk > 0; lock.position.y = lerp(11, 5.45, bounce(lk)); shk.position.y = .66 + (1 - ss((t - SHUT - 1.05) / .2)) * .35; const bv = io((t - SHUT - .1) / .8); boss.position.x = lerp(8, WIDE ? 3.7 : 2.5, bv); boss.position.z = 1.3; boss.userData.head.rotation.x = Math.sin(t * 3) * .15; boss.userData.arms[1].rotation.z = 2.3 + .15 * Math.sin(t * 9); bq.position.set(boss.position.x, 6.3 + .15 * Math.sin(t * 4), 1.3); bq.scale.setScalar(Math.max(.01, back(g(SHUT + .9, .4)))); bq.rotation.y = Math.sin(t * 2) * .5;
    shot = mixC(c3(1000 - .9, [4.9, 4.7], 0, .2, .1, 4, 4.3), c3(1000 + .4, [4.4, 4.2], 0, -.12, .07, 4.4, 4.2), ss((t - SHUT) / 1.2));
  }
  place(shot); R.render(scene, cam);
  // ----- DOM
  $('vig').style.opacity = .85 * gloom; let tg = null, t0 = s.start + .1, n = '', col = '';
  if (id === 'p3') { tg = 'Batería de riesgo<br><b>psicosocial</b>'; t0 = at('p3', .2); } if (id === 'p4' && t >= L4[0] - .1) { const j = t < L4[1] - .05 ? 0 : t < L4[2] - .05 ? 1 : 2; n = j + 1; tg = ['Dentro del trabajo', 'Fuera del trabajo', 'Señales de estrés'][j]; t0 = L4[j] - (j ? .05 : .1); col = [TEAL, '#7E57C2', RED_][j]; }
  if (id === 'p5' && t > SI) { tg = '¿Es obligatoria? <b>Sí</b>'; t0 = SI; } if (id === 'p6') tg = '¿Cada <b>cuánto?</b>'; if (id === 'p7') tg = '¿Quién la <b>aplica?</b>'; if (id === 'p8') tg = 'Respuestas <b>reservadas</b>'; if (id === 'p9' && t > CHG - .3) { tg = 'Medir <b>y actuar</b>'; t0 = CHG - .3; }
  $('tag').style.display = tg && t >= t0 ? '' : 'none'; if (tg) { $('tagN').style.display = n ? '' : 'none'; $('tagN').textContent = n; $('tagN').style.background = col; if ($('tagT').dataset.v !== tg) { $('tagT').dataset.v = tg; $('tagT').innerHTML = tg; } pop($('tag'), (t - t0) / .4, -40); }
  const cap = s.caps.find((c, i) => t >= c[1] && (t < c[2] || (i === s.caps.length - 1 && t < c[2] + .3))); $('cap').innerHTML = cap ? `<span>${cap[0]}</span>` : '';
  const end = id === 'c'; $('end').style.display = end ? '' : 'none'; const e2 = end ? ss((lt - .1) / .7) : 0; cv.style.filter = end ? `blur(${e2 * 9}px)` : ''; cv.style.transform = end ? `scale(${1 + e2 * .04})` : ''; if (end) { $('endB').style.opacity = e2 * .84; pop($('eL'), (lt - .25) / .4); pop($('eQ'), (lt - .35) / .45); pop($('eU'), (lt - .55) / .45); }
  let fl = 0; for (const n of ['p4', 'p5', 'p6', 'p7', 'p8', 'p9']) fl = Math.max(fl, 1 - Math.abs(t - S[n].start) / .13); $('fl').style.opacity = clamp(fl) * .85;
};
window.seek(0); window.ready = true;
