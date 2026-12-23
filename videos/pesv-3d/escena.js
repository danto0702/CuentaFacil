// PESV in 3D: one deterministic Three.js world, driven only by window.seek(t). No clocks, no Math.random.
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

// ---------- SET A: hook street (straight road along +x)
const A = grp(scene, 0, 0, 0);
mesh(new THREE.PlaneGeometry(900, 900), M('#B9BE86', .95), 0, -.06, 0, A).rotation.x = -Math.PI / 2;
const flat = (w, d, m, x, y, z, p) => { const o = mesh(new THREE.PlaneGeometry(w, d), m, x, y, z, p); o.rotation.x = -Math.PI / 2; o.castShadow = false; return o; };
const ASPH = M('#4A4A4D', .92), WHITE = M('#F5F3EC', .8), PAINT = M(Y, .7);
flat(420, 9, ASPH, 0, 0, 0, A);
for (const s of [-1, 1]) { mesh(new THREE.BoxGeometry(420, .3, 4), M('#D8CFBE', .9), 0, .1, s * 6.6, A); }
for (let x = -120; x < 160; x += 5) if (Math.abs(x - 40.5) > 4) flat(2.6, .18, PAINT, x, .015, 0, A);
for (let i = 0; i < 8; i++) flat(3.4, .62, WHITE, 40.6, .02, -3.9 + i * 1.12, A);
for (let i = -6; i < 11; i++) for (const s of [-1, 1]) { if (s > 0 && i > -2) continue; const w = 9 + rnd() * 5, h = 8 + rnd() * 16; building(w, h, 9, BC[Math.floor(rnd() * 6)], A, i * 15 + rnd() * 2, s * 15); if (i % 1 === 0) tree(1, i * 15 + 7.4, s * 7.4, A); }
function lamp(p, x, z, s) { const g = grp(p, x, 0, z); mesh(cyl(.09, 6, 10), M('#3A3A3A', .5, .4), 0, 3, 0, g); mesh(rb(.18, .12, 2, .05), M('#3A3A3A'), 0, 6, -s * .9, g); mesh(rb(.3, .1, .8, .04), LITE, 0, 5.92, -s * 1.6, g); }
for (let i = -5; i < 9; i++) for (const s of i > -2 ? [-1] : [-1, 1]) lamp(A, i * 15, s * 5.2, s);
// hero van with a visible driver
const hero = grp(A); {
  const c = M('#FFFFFF', .35, .05), y = M(Y, .4);
  mesh(rb(3.4, 2.25, 2.1, .2), c, -1.15, 1.72, 0, hero); mesh(rb(3.42, .5, 2.13, .06), y, -1.15, 1.25, 0, hero);
  mesh(rb(2.2, .62, 2.08, .2), c, 1.55, .92, 0, hero); mesh(rb(.75, .42, 1.95, .16), c, 2.25, 1.25, 0, hero);
  mesh(rb(1.5, .14, 2.02, .06), c, 1.05, 2.78, 0, hero);
  for (const s of [-1, 1]) { const p = mesh(rb(.12, 1.65, .12, .04), c, 2.02, 2.05, s * .95, hero); p.rotation.z = .38; mesh(rb(.14, .3, .34, .06), M(G), 1.95, 1.75, s * 1.22, hero); }
  const ws = mesh(new THREE.PlaneGeometry(1.75, 1.45), new THREE.MeshStandardMaterial({ color: '#BFE3F2', transparent: true, opacity: .16, roughness: .05, metalness: .2, depthWrite: false }), 2.03, 2.05, 0, hero); ws.rotation.set(0, Math.PI / 2, 0); ws.castShadow = false;
  mesh(rb(.35, .3, 1.8, .1), M('#333'), 1.75, 1.42, 0, hero); mesh(rb(.1, .5, 1, .04), M(G), 2.68, .72, 0, hero);
  wheels(hero, [-1.75, 1.75], .98, .5, .4); lights(hero, -2.86, 2.62, 1.02, .72);
}
const drv = person({ shirt: '#1E88E5', cap: G }); drv.scale.setScalar(.8); drv.position.set(1.0, .72, -.42); drv.userData.legs.forEach(l => l.rotation.z = 1.4); drv.userData.arms[0].rotation.z = 1.35; drv.userData.arms[1].rotation.set(0, 0, 1.75); drv.userData.head.rotation.z = -.38; hero.add(drv);
const sw = mesh(new THREE.TorusGeometry(.26, .045, 10, 24), M(G), 1.62, 1.72, -.5, hero); sw.rotation.y = Math.PI / 2;
const cel = grp(hero, 1.62, 1.92, .06); cel.rotation.set(0, 0, .35); mesh(rb(.05, .42, .23, .02), M('#E53935', .3), 0, 0, 0, cel); mesh(rb(.02, .37, .19, .01), glow('#7FD8FF', 2.2), -.03, 0, 0, cel); const cl = new THREE.PointLight('#7FD8FF', .9, 3); cl.position.set(-.35, .15, 0); cel.add(cl);
// pedestrian
const ped = person({ shirt: '#E53935', pants: '#2F4858', pack: '#29B6F6' }); ped.scale.setScalar(.92); A.add(ped);
// ruler painted on the road behind the van: 0..33 m
const ruler = flat(1, 1.5, new THREE.MeshStandardMaterial({ color: '#E53935', roughness: .6, emissive: '#E53935', emissiveIntensity: .35 }), 0, .03, 0, A);
const ticks = [0, 10, 20, 33].map((m, i) => { const g = grp(A, m, 0, 5.3); const b = text3(m + (i ? ' m' : ''), 1.3, .3, M(Y, .4)); b.rotation.y = -.0; g.add(b); mesh(rb(.22, .06, 7, .02), WHITE, 0, .05, -5.3, g).castShadow = false; g.userData.m = m; return g; });
const skid = [-1, 1].map(s => flat(1, .34, M('#1a1a1a', 1), 0, .035, s * .98, A));
const puffs = Array.from({ length: 16 }, (_, i) => { const o = mesh(new THREE.IcosahedronGeometry(.22 + rnd() * .35, 1), M('#F4EBDD', 1, 0, { flatShading: true }), 0, 0, 0, A); o.userData = { a: rnd(), b: rnd(), c: rnd(), s: i % 2 ? 1 : -1 }; return o; });
// floating chat bubble over the van
const bub = grp(A); { const t = canvasTex(1024, 420, (c, w, h) => { c.fillStyle = '#fff'; c.beginPath(); c.roundRect(20, 20, w - 40, 300, 80); c.fill(); c.beginPath(); c.moveTo(180, 300); c.lineTo(170, 405); c.lineTo(330, 300); c.fill(); c.fillStyle = '#1F1F1F'; c.font = '800 118px M'; c.textBaseline = 'middle'; c.fillText('¿Ya vienes?', 100, 176); c.fillStyle = '#E53935'; c.beginPath(); c.arc(w - 92, 92, 66, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = '800 84px M'; c.fillText('1', w - 116, 98); }); const p = panel(3.6, 1.48, t, bub, 0, 0, 0); p.material.emissive = new THREE.Color('#fff'); p.material.emissiveMap = t; p.material.emissiveIntensity = .55; }

// ---------- SET B: the ring world
const B = grp(scene, 0, 0, 3000); const RR = 40;
{ const g = mesh(new THREE.CircleGeometry(900, 64), M('#A9BC72', .95), 0, -.08, 0, B); g.rotation.x = -Math.PI / 2; }
const ringG = (a, b, m, y) => { const o = mesh(new THREE.RingGeometry(a, b, 160), m, 0, y, 0, B); o.rotation.x = -Math.PI / 2; o.castShadow = false; return o; };
ringG(RR - 5.6, RR + 5.6, M('#E4DCCB', .9), -.01); ringG(RR - 4.6, RR + 4.6, ASPH, .02); ringG(0, 21, M('#C4CF8C', .95), -.02); ringG(20.4, 21, WHITE, .0);
for (let i = 0; i < 64; i += 1) { const a = i / 64 * Math.PI * 2; const d = flat(.2, 2.1, PAINT, Math.cos(a) * RR, .05, Math.sin(a) * RR, B); d.rotation.set(-Math.PI / 2, 0, -a); }
const STA = [225, 315, 45, 135].map(d => d * Math.PI / 180), SR_ = 60;
const near = (x, z) => STA.some(a => Math.hypot(x - Math.cos(a) * SR_, z - Math.sin(a) * SR_) < 17);
for (let i = 0; i < 190; i++) { const a = rnd() * 6.283, r = i < 34 ? 24 + rnd() * 9 : 50 + rnd() * 90; const x = Math.cos(a) * r, z = Math.sin(a) * r; if (near(x, z) || (z > 0 && Math.abs(x) < 26 && r < 130)) continue; tree(rnd() < .6, x, z, B); }
for (let i = 0; i < 74; i++) { const a = rnd() * 6.283, r = 98 + rnd() * 80; const x = Math.cos(a) * r, z = Math.sin(a) * r; if (z > 60 && Math.abs(x) < 60) continue; const h = 10 + rnd() * 30; const b = building(9 + rnd() * 7, h, 9 + rnd() * 6, BC[Math.floor(rnd() * 6)], B, x, z); b.rotation.y = -a; }
for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283 + rnd() * .2; const h = 50 + rnd() * 70; const m = mesh(new THREE.ConeGeometry(70 + rnd() * 50, h, 7), M(['#8FA66B', '#7D9764', '#9DAE76'][i % 3], 1, 0, { flatShading: true }), Math.cos(a) * 420, h / 2 - 6, Math.sin(a) * 420, B); m.castShadow = false; }
const traffic = [[car, '#E53935'], [van, '#FFFFFF'], [bus, '#29B6F6'], [moto, '#E53935'], [truck, '#26A69A'], [car, '#FFFFFF'], [van, '#FFC107', G], [car, '#29B6F6'], [truck, '#E53935'], [moto, '#FFC107'], [bus, '#FF7043'], [car, '#FFC107']].map(([f, c, b], i) => { const o = f(c, b); B.add(o); const inn = i % 2 === 0; const rk = Math.floor(i / 2) / 6; o.userData.th = rk * Math.PI * 2 + (inn ? 0 : .5); o.userData.inn = inn; return o; });
// letters
const letters = [...'PESV'].map((ch, i) => { const g = grp(B); const l = text3(ch, 8.2, 2.6, [M(Y, .35, .05), M(G, .5)], .05); g.add(l); g.userData.w = l.userData.w; return g; });
{ const gap = 1, tot = letters.reduce((a, l) => a + l.userData.w, 0) + gap * 3; let x = -tot / 2; for (const l of letters) { l.position.x = x + l.userData.w / 2; x += l.userData.w + gap; } }
const hat = grp(B); mesh(new THREE.SphereGeometry(3.1, 40, 20, 0, 7, 0, 1.5), M('#FFFFFF', .3), 0, 0, 0, hat); mesh(cyl(3.85, .32, 48), M('#FFFFFF', .3), 0, .15, .35, hat); mesh(rb(.7, 1, 6.1, .3), M('#26C281', .4), 0, 2.45, 0, hat);
// 24 steps: 8 + 11 + 3 + 2 posts around the ring
const PH = [8, 11, 3, 2]; const steps = []; { let k = 0; PH.forEach((n, p) => { for (let j = 0; j < n; j++, k++) { const a = Math.PI + k / 24 * Math.PI * 2 + .13; const g = grp(B, Math.cos(a) * 48.8, 0, Math.sin(a) * 48.8); mesh(cyl(.35, 3.4, 12), M(G), 0, 1.7, 0, g); mesh(sph(2.5), M(COL[p], .35, .05), 0, 5, 0, g); const t = canvasTex(128, 128, (c) => { c.fillStyle = '#1F1F1F'; c.font = '800 84px M'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(k + 1, 64, 70); }); const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true, fog: false })); sp.scale.setScalar(4.3); sp.userData.lab = 1; g.add(sp); g.userData.sp = sp; steps.push(g); } }); }

// ---------- stations (local +z looks at the centre of the ring)
const st = STA.map((a, i) => { const g = grp(B, Math.cos(a) * SR_, 0, Math.sin(a) * SR_); g.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a)); const b = mesh(cyl(11.2, .7, 72), M('#FBF6EA', .8), 0, .3, 0, g); mesh(new THREE.TorusGeometry(11.2, .22, 12, 90), M(COL[i], .4), 0, .62, 0, g).rotation.x = Math.PI / 2; const in_ = grp(g, 0, .65, 0); const n = grp(in_, -5.9, 0, 6.4); mesh(cyl(1.7, .7, 40), M(G), 0, .35, 0, n); const d = text3(String(i + 1), 2.9, .8, M(COL[i], .35, .05)); d.position.y = .75; n.add(d); in_.userData.n = d; return in_; });
const face = (p, a = -Math.PI / 2) => { p.rotation.y = a; return p; }; // persons look to +z
// 1 plan: giant clipboard
const clip = grp(st[0], .6, 0, -1.5); const checks = []; {
  const b = grp(clip); b.rotation.x = -.1; mesh(rb(9.4, 12, .5, .3), M('#8D5B35', .7), 0, 6.3, 0, b); mesh(rb(8.4, 10.4, .12, .05), M('#FFFFFF', .8), 0, 5.9, .3, b); mesh(rb(3.6, 1.1, .7, .2), M('#8b8f94', .3, .7), 0, 11.9, .25, b);
  const t = canvasTex(1024, 1268, (c) => { c.fillStyle = Y; c.beginPath(); c.roundRect(60, 60, 904, 170, 40); c.fill(); c.fillStyle = G; c.font = '800 92px M'; c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillText('PLAN VIAL', 512, 150); c.textAlign = 'left'; ['Líder', 'Política', 'Riesgos'].forEach((s, i) => { const y = 420 + i * 290; c.lineWidth = 16; c.strokeStyle = G; c.beginPath(); c.roundRect(80, y - 90, 180, 180, 34); c.stroke(); c.font = '800 124px M'; c.fillStyle = G; c.fillText(s, 320, y + 6); }); }); panel(8.4, 10.4, t, b, 0, 5.9, .4);
  for (let i = 0; i < 3; i++) { const y = 5.9 + 5.2 - (420 + i * 290) / 1268 * 10.4; const g = grp(b, -4.2 + 170 / 1024 * 8.4, y, .75); const sh = new THREE.Shape([[-.85, .05], [-.45, .45], [-.12, .1], [.75, 1], [1.15, .6], [-.12, -.7]].map(p => new THREE.Vector2(...p))); const m = mesh(new THREE.ExtrudeGeometry(sh, { depth: .3, bevelEnabled: true, bevelSize: .05, bevelThickness: .05 }), M('#26C281', .35), 0, 0, 0, g); checks.push(g); }
}
const lead = face(person({ shirt: '#1F1F1F', vest: 1, helmet: Y })); lead.scale.setScalar(2.1); lead.position.set(5.6, 0, 4.4); lead.rotation.y = -Math.PI / 2 - .35; st[0].add(lead);
// 2 do: route board, car lift, training
const map = grp(st[1], -.4, 0, -4.2); mesh(rb(14, 9, .5, .3), M(G), 0, 8, 0, map); for (const s of [-1, 1]) mesh(cyl(.25, 4), M(G), s * 5, 2, 0, map);
const MW = 1300, MH = 800, route = [[130, 640], [330, 640], [330, 400], [620, 400], [620, 200], [900, 200], [900, 420], [1160, 420], [1160, 180]];
const segL = route.slice(1).map((p, i) => Math.hypot(p[0] - route[i][0], p[1] - route[i][1])), RL = segL.reduce((a, b) => a + b);
const at = u => { let d = u * RL; for (let i = 0; i < segL.length; i++) { if (d <= segL[i]) { const k = d / segL[i]; return [lerp(route[i][0], route[i + 1][0], k), lerp(route[i][1], route[i + 1][1], k), i]; } d -= segL[i]; } return [...route.at(-1), segL.length - 1]; };
const mapC = document.createElement('canvas'); mapC.width = MW; mapC.height = MH; const mapT = new THREE.CanvasTexture(mapC); mapT.colorSpace = THREE.SRGBColorSpace; mapT.anisotropy = 8; panel(13.4, 13.4 * MH / MW, mapT, map, 0, 8, .3);
function drawMap(u) { const c = mapC.getContext('2d'); c.fillStyle = '#E9EFDC'; c.fillRect(0, 0, MW, MH); c.fillStyle = '#C9DDB0'; c.fillRect(400, 480, 400, 260); c.fillRect(60, 60, 200, 260); c.fillStyle = '#A8D8EF'; c.fillRect(1000, 520, 240, 230); c.strokeStyle = '#fff'; c.lineWidth = 46; c.lineCap = c.lineJoin = 'round'; for (const y of [200, 420, 640]) { c.beginPath(); c.moveTo(0, y); c.lineTo(MW, y); c.stroke(); } for (const x of [330, 620, 900, 1160]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, MH); c.stroke(); } const e = at(u); c.strokeStyle = '#1E88E5'; c.lineWidth = 30; c.beginPath(); c.moveTo(...route[0]); for (let i = 1; i <= e[2]; i++) c.lineTo(...route[i]); c.lineTo(e[0], e[1]); c.stroke(); mapT.needsUpdate = true; return e; }
const pin = (c, p) => { const g = grp(p); const k = mesh(new THREE.ConeGeometry(.55, 1.5, 24), M(c, .35), 0, .75, 0, g); k.rotation.x = Math.PI; mesh(sph(.72), M(c, .35), 0, 1.7, 0, g); mesh(sph(.3), M('#fff'), 0, 1.7, .55, g); return g; };
const mp = p => [(p[0] / MW - .5) * 13.4, 8 + (.5 - p[1] / MH) * 13.4 * MH / MW]; const pinA = pin('#26C281', map), pinB = pin('#E53935', map); pinA.position.set(...mp(route[0]), .7);
const lift = grp(st[1], 3.4, 0, 2.6); for (const s of [-1, 1]) { mesh(cyl(.28, 3.4), M('#1E88E5', .4, .3), s * 1.4, 1.2, 0, lift); } const lc = grp(lift); mesh(rb(5.4, .25, 2.6, .08), M('#1E88E5', .4), 0, 0, 0, lc); const lcar = car('#FFC107'); lcar.scale.setScalar(1.25); lcar.position.y = .1; lc.add(lcar); lift.rotation.y = -.35;
const wr = grp(lift, 2.2, 5.2, 2.2); mesh(rb(.45, 2.6, .3, .1), M('#C9CDD1', .25, .8), 0, 0, 0, wr); const wt = mesh(new THREE.TorusGeometry(.55, .22, 12, 24, 4.6), M('#C9CDD1', .25, .8), 0, 1.7, 0, wr); wt.rotation.z = 2.4;
const crew = [['#29B6F6', Y], ['#26C281', G]].map(([s, c], i) => { const p = face(person({ shirt: s, cap: c })); p.scale.setScalar(1.75); p.position.set(-4.6 + i * 2.3, 0, 2.6 - i * .6); st[1].add(p); return p; });
// 3 check: bars, arrow, magnifier, audit sheet
const BH = [3, 4.4, 5.4, 7, 9]; const bars = BH.map((h, i) => { const g = grp(st[2], -5 + i * 2.5, 0, -2.4); const b = mesh(rb(1.8, 1, 1.8, .12), M(i === 4 ? '#26C281' : ['#FFC107', '#FFB300', '#A5D66F', '#66CB78'][i], .4), 0, .5, 0, g); return g; });
const audit = grp(st[2], 3.9, 0, 3.4); { mesh(rb(5, 6.2, .3, .15), M('#FFFFFF', .8), 0, 3.4, 0, audit); audit.rotation.set(-.12, -.18, 0); const t = canvasTex(800, 992, (c) => { c.fillStyle = '#26C281'; c.beginPath(); c.roundRect(50, 50, 700, 170, 36); c.fill(); c.fillStyle = '#fff'; c.font = '800 98px M'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('AUDITORÍA', 400, 140); c.fillStyle = G; c.font = '800 84px M'; c.fillText('1 vez al año', 400, 330); c.fillStyle = '#D9D9D9'; for (let i = 0; i < 3; i++) { c.beginPath(); c.roundRect(90, 440 + i * 80, 620 - i * 90, 32, 16); c.fill(); } }); panel(5, 6.2, t, audit, 0, 3.4, .18); }
const stamp = grp(audit, .9, 1.5, .5); mesh(cyl(1.25, .3, 48), M('#26C281', .35), 0, 0, 0, stamp).rotation.x = Math.PI / 2; { const sh = new THREE.Shape([[-.85, .05], [-.45, .45], [-.12, .1], [.75, 1], [1.15, .6], [-.12, -.7]].map(p => new THREE.Vector2(p[0] * .75 - .1, p[1] * .75 - .1))); mesh(new THREE.ExtrudeGeometry(sh, { depth: .2, bevelEnabled: false }), M('#fff', .4), 0, 0, .1, stamp); }
const mag = grp(st[2]); mesh(new THREE.TorusGeometry(1.7, .28, 16, 48), M(G, .3, .3), 0, 0, 0, mag); const lens = mesh(new THREE.CircleGeometry(1.6, 40), new THREE.MeshStandardMaterial({ color: '#CDEFFF', transparent: true, opacity: .35, roughness: .05 }), 0, 0, 0, mag); lens.castShadow = false; const mh = mesh(cyl(.32, 2.8), M(Y, .4), 2.1, -2.1, 0, mag); mh.rotation.z = Math.PI / 4;
// 4 improve: loop of two arrows around a shield, team talking
const loop = grp(st[3], .4, 7.2, -2); [0, 1].forEach(i => { const g = grp(loop); g.rotation.z = i * Math.PI; const c = M(i ? '#FF7043' : Y, .35, .05); mesh(new THREE.TorusGeometry(5.2, .62, 18, 60, 2.55), c, 0, 0, 0, g); const h = mesh(new THREE.ConeGeometry(1.6, 2.4, 32), c, Math.cos(2.72) * 5.2, Math.sin(2.72) * 5.2, 0, g); h.rotation.z = 2.72; });
const shield = grp(st[3], .4, 7.2, -2); { const s = new THREE.Shape(); s.moveTo(0, 3); s.bezierCurveTo(1, 2.4, 1.9, 2.2, 2.6, 2.2); s.bezierCurveTo(2.7, -.6, 1.7, -2.3, 0, -3.2); s.bezierCurveTo(-1.7, -2.3, -2.7, -.6, -2.6, 2.2); s.bezierCurveTo(-1.9, 2.2, -1, 2.4, 0, 3); mesh(new THREE.ExtrudeGeometry(s, { depth: .7, bevelEnabled: true, bevelSize: .15, bevelThickness: .15 }), M('#26C281', .35, .05), 0, 0, -.4, shield); const k = new THREE.Shape([[-.85, .05], [-.45, .45], [-.12, .1], [.75, 1], [1.15, .6], [-.12, -.7]].map(p => new THREE.Vector2(p[0] * 1.5 - .1, p[1] * 1.5 - .1))); mesh(new THREE.ExtrudeGeometry(k, { depth: .35, bevelEnabled: true, bevelSize: .05, bevelThickness: .05 }), M('#fff', .4), 0, 0, .5, shield); }
const team = [['#29B6F6', null], ['#FFC107', G], ['#E53935', null]].map(([s, c], i) => { const p = face(person({ shirt: s, cap: c, skin: ['#8D5B3E', '#C68863', '#E0AC86'][i] })); p.scale.setScalar(1.75); p.position.set(-2.4 + i * 3.4, 0, 4.4 - (i === 1 ? .6 : 0)); st[3].add(p); return p; });
const says = [0, 1, 2].map(i => { const g = grp(st[3], -1.5 + i * 3.4, 5.1, 4.6 - (i === 1 ? .6 : 0)); mesh(rb(2.3, 1.35, .35, .3), M('#FFFFFF', .5), 0, 0, 0, g); const k = mesh(new THREE.ConeGeometry(.3, .7, 4), M('#FFFFFF', .5), -.5, -.85, 0, g); k.rotation.z = Math.PI - .3; for (let j = -1; j < 2; j++) mesh(sph(.17), M(COL[(i + 1) % 4]), j * .55, 0, .2, g); return g; });

// ---------- SET C: depot (who must have it)
const C = grp(scene, 0, 0, -3000); flat(900, 900, M('#B9BE86', .95), 0, -.06, 0, C); flat(27, 40, ASPH, 0, 0, -1, C); mesh(new THREE.BoxGeometry(28.4, .3, 41.4), M('#E4DCCB', .9), 0, -.17, -1, C);
building(27, 12, 9, '#FFF6E2', C, 0, -27); { const s = text3('TU EMPRESA', 2.5, .5, M(G)); s.position.set(0, 7.4, -22.1); C.add(s); }
for (let i = 0; i < 90; i++) { const x = (rnd() - .5) * 190, z = -(rnd() * 120) + 24; if (Math.abs(x) < 18 && z > -36) continue; tree(rnd() < .6, x, z, C); }
for (let i = 0; i < 26; i++) { const x = (rnd() - .5) * 260; building(12, 14 + rnd() * 26, 12, BC[Math.floor(rnd() * 6)], C, x, -75 - rnd() * 60); }
const FL = [[van, '#FFFFFF'], [car, '#E53935'], [truck, '#26A69A'], [moto, '#E53935'], [van, '#FFFFFF'], [car, '#FFFFFF'], [bus, '#29B6F6'], [car, '#FFC107'], [moto, '#29B6F6'], [truck, '#E53935'], [van, '#FFC107', G]];
const fleet = FL.map(([f, c, b], i) => { const col = i % 3, row = Math.floor(i / 3); const g = grp(C, (col - 1) * 7.6 + (row === 3 ? 3.8 : 0), 0, -14 + row * 8.4); const o = f(c, b); o.rotation.y = -Math.PI / 2; g.add(o); return g; });
for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) flat(.2, 6, WHITE, (c - 1.5) * 7.6, .02, -14 + r * 8.4, C);
const drivers = [['#1E88E5', G], ['#FFC107', G], ['#26C281', Y]].map(([s, c], i) => { const p = face(person({ shirt: s, cap: c, skin: ['#C68863', '#8D5B3E', '#E0AC86'][i] })); p.scale.setScalar(3.1); p.position.set((i - 1) * 5.4, 0, 21); C.add(p); return p; });

// ---------- camera shots: target, azimuth (0 = from +z), elevation, framed half-width
const hw = Math.tan(cam.fov * Math.PI / 360) * Math.min(1, W / H);
function place(o, t) {
  const r = o.r * (WIDE ? (o.wide ?? 1.12) : 1), d = r / hw; const ce = Math.cos(o.el);
  const p = V(Math.sin(o.az) * ce, Math.sin(o.el), Math.cos(o.az) * ce).multiplyScalar(d).add(o.t); if (p.y < .5) p.y = .5;
  cam.position.copy(p); cam.up.set(Math.sin(o.roll ?? 0), Math.cos(o.roll ?? 0), 0); cam.lookAt(o.t); cam.updateMatrixWorld();
  cam.near = d > 110 ? .3 + (d - 110) * .12 : .3; cam.updateProjectionMatrix(); // far shots need depth precision (no flicker on the road)
  scene.fog.near = Math.max(60, d * 1.35); scene.fog.far = d * 3.2 + 260;
  const R0 = o.sh ?? r * 2.4; const c = sun.shadow.camera; c.left = c.bottom = -R0; c.right = c.top = R0; c.near = 1; c.far = R0 * 6 + 80; c.updateProjectionMatrix();
  sun.target.position.copy(o.t); sun.position.copy(o.t).addScaledVector(SUN, R0 * 3); sun.target.updateMatrixWorld(); sky.position.copy(p);
}
const stT = i => V(Math.cos(STA[i]) * SR_, 0, Math.sin(STA[i]) * SR_ + 3000);
const stA = i => Math.atan2(-Math.cos(STA[i]), -Math.sin(STA[i]));
const station = (i, u) => ({ t: stT(i).add(V(0, WIDE ? 5 : 5.4, 0)), az: stA(i) + lerp(.42, -.32, u), el: lerp(.36, .22, u), r: lerp(10.4, 9.5, u), sh: 24 });
const shots = {
  p2: u => ({ t: V(0, lerp(4.5, 3, u), 3000), az: lerp(-.5, .12, ss(u)), el: lerp(.1, .5, ss(u)), r: lerp(15, 20, ss(u)), wide: 1, sh: 70 }),
  p4: u => station(0, u), p5: u => station(1, u), p6: u => station(2, u), p7: u => station(3, u),
  p8: u => ({ t: V(0, 0, 3000), az: lerp(-.35, .3, u), el: lerp(1.0, .82, u), r: lerp(59, 56, u), wide: 1.2, sh: 85 }),
  c: u => ({ t: V(0, 4, 3000), az: lerp(.3, .75, u), el: .5, r: 26, wide: 1, sh: 80 }),
};
const FLY = { p5: 1, p6: 1, p7: 1, p8: 1.3, c: 1.2 }; const order = ['p2', 'p4', 'p5', 'p6', 'p7', 'p8', 'c'];
function mix(a, b, u) { const k = io(u); let da = b.az - a.az; da = Math.atan2(Math.sin(da), Math.cos(da)); const h = Math.sin(Math.PI * k); return { t: a.t.clone().lerp(b.t, k), az: a.az + da * k, el: lerp(a.el, b.el, k) + h * .22, r: Math.exp(lerp(Math.log(a.r), Math.log(b.r), k)) * (1 + h * .55), wide: lerp(a.wide ?? 1.12, b.wide ?? 1.12, k), sh: lerp(a.sh, b.sh, k) + h * 20 }; }

// ---------- DOM layer
const $ = id => document.getElementById(id);
const pop = (el, u, dy = 40) => { el.style.opacity = clamp(u * 2); el.style.transform = `translateY(${(1 - out(u)) * dy}px) scale(${lerp(.86, 1, back(u))})`; };
const TAG = { p2: ['', 'Plan Estratégico de<br>Seguridad Vial'], p3: ['', '¿Quién debe tenerlo?'], p4: [1, 'Planear'], p5: [2, 'Hacer'], p6: [3, 'Verificar'], p7: [4, 'Mejorar'], p8: ['', 'Hasta <b>24 pasos</b>'] };

window.DUR = T.total;
window.seek = t => {
  let k = T.scenes.length - 1; while (k > 0 && t < T.scenes[k].start) k--; const s = T.scenes[k], id = s.id, lt = t - s.start, u = clamp(lt / s.dur), vu = clamp((t - s.vo[0]) / s.vo[1]);
  A.visible = id === 'p1' || id === 'p1b'; C.visible = id === 'p3'; B.visible = !A.visible && !C.visible;
  if (A.visible) {
    const p1 = S.p1, cut = p1.vo[0] + p1.vo[1] * .47, hit = p1.start + p1.dur - .75; // hit = time freezes
    const frz = clamp((t - hit) / .35); // 0 moving .. 1 frozen
    const x = t < cut ? -8 + t * 2.6 : lerp(0, 33, clamp((t - cut) / (hit - cut))); const slow = t > hit ? out((t - hit) / 2.2) * .28 : 0; const X = x + slow;
    hero.position.set(X, .02 * Math.sin(t * 31) * (1 - frz), 1.6 * 0); hero.rotation.z = -.05 * ss(frz); roll(hero, X); hero.rotation.y = 0;
    cel.position.y = 1.92 + .02 * Math.sin(t * 5); drv.userData.head.rotation.z = lerp(-.42, .1, out(frz));
    const go = t >= cut; ruler.visible = go; const L = Math.max(.01, x - 0); ruler.scale.x = L; ruler.position.x = L / 2 - 1.5; ruler.position.z = 0;
    ticks.forEach(g => { const w = clamp((x - g.userData.m + .5) / 3); g.visible = go && w > 0; g.scale.setScalar(Math.max(.001, back(w))); g.position.y = 0; g.children[0].quaternion.identity(); g.children[0].rotation.y = .25; });
    skid.forEach(m => { m.visible = t > hit - .28; const l = 3.6 * clamp((t - hit + .28) / .3) + .01; m.scale.x = l; m.position.x = X - 1.2 - l / 2; });
    puffs.forEach(o => { const d = o.userData; const v = clamp((t - hit + .2) / .4); o.visible = v > 0; const g = out(v) + slow * 1.5; o.position.set(X - 2 - d.a * 3.2 * g, .3 + d.b * 1.5 * g, d.s * (1.1 + d.c * 1.3 * g)); o.scale.setScalar(.35 + g * .8); });
    // pedestrian crosses, then turns the head to the van
    const pz = lerp(5.2, .3, clamp((t - cut) / (hit - cut))) - slow; ped.position.set(39.6, .02, pz); ped.rotation.y = Math.PI / 2; const w = Math.sin(pz * 3.2) * .6; ped.userData.legs[0].rotation.z = w; ped.userData.legs[1].rotation.z = -w; ped.userData.arms[0].rotation.z = lerp(-w, 1.9, out(frz)); ped.userData.arms[1].rotation.z = lerp(w, 2.2, out(frz)); ped.userData.head.rotation.y = lerp(0, Math.PI / 2, out(frz * 1.2));
    bub.visible = t < hit; const bu = back(clamp((t + .1) / .35));
    if (t < cut) { // through the windshield
      const q = clamp(t / cut); place({ t: V(X + 1.15, lerp(2.3, 2.15, q), -.1), az: lerp(1.0, 1.2, q), el: lerp(.12, .07, q), r: lerp(2.3, 1.95, q), wide: 1.25, roll: .05, sh: 16 });
      bub.position.set(X + 1.3, 3.36, -.55); bub.scale.setScalar(.5 * bu); bub.quaternion.copy(cam.quaternion);
    } else {
      const q = clamp((t - cut) / (hit - cut)), f = ss((t - hit + .12) / .75), o = clamp((t - hit) / (S.p1b.start + S.p1b.dur - hit));
      const a = { t: V(lerp(X - 1, X - 5.5, q), 1.4, .2), az: lerp(.62, .36, q), el: lerp(.36, .5, q), r: lerp(7, 10.5, q), sh: 34, wide: .95 };
      const b = { t: V(36.6, 1.5, .3), az: lerp(.35, 1.0, ss(o)), el: lerp(.2, .1, o), r: lerp(4.9, 4.5, o), sh: 22, wide: .95, roll: .04 };
      place(f <= 0 ? a : { ...mix(a, b, f), roll: .04 * f }); bub.position.set(X + .4, 4.3, 0); bub.scale.setScalar(1.25); bub.quaternion.copy(cam.quaternion);
    }
    $('hk').style.display = ''; const m = Math.round(clamp((t - cut) / (hit - cut)) * 33);
    $('hkA').style.opacity = t < cut ? 1 : 0; $('hkB').style.opacity = go && id === 'p1' ? 1 : 0; $('hkM').textContent = m; $('hkS').textContent = clamp(t / cut * 2, 0, 2).toFixed(1).replace('.', ',');
    pop($('hkC'), id === 'p1b' ? lt / .35 : 0, 60);
    $('vig').style.opacity = .9 * ss(frz);
  } else { $('hk').style.display = 'none'; $('vig').style.opacity = 0; }
  if (C.visible) {
    const nT = .1, step = .19; let n = 0; fleet.forEach((g, i) => { const v = (lt - nT - i * step) / .55; g.visible = v > 0; if (v > .3) n = i + 1; g.position.y = lerp(20, 0, bounce(v)); });
    const dv = s.vo[1] * .64; drivers.forEach((p, i) => { const v = clamp((lt - dv - i * .16) / .45); p.visible = v > 0; p.scale.setScalar(Math.max(.01, 3.1 * back(v))); p.userData.arms[1].rotation.z = v * (2.6 + .3 * Math.sin((t + i) * 9)); });
    const q = io((lt - dv + .35) / .9); place({ t: V(0, lerp(1, 3.8, q), lerp(-3001, -2987, q)), az: lerp(-.42, .2, u), el: lerp(.72, .3, q), r: lerp(14.5, 10.6, q), wide: lerp(1.25, 1, q), sh: 48 });
    $('cnt').style.display = ''; const c2 = q > .5; $('cntN').textContent = c2 ? 'o' : n > 10 ? '+10' : n; $('cntL').textContent = c2 ? 'contrata o administra conductores' : n > 10 ? 'vehículos' : n === 1 ? 'vehículo' : 'vehículos'; $('cntN').classList.toggle('sm', c2); pop($('cnt'), c2 ? (lt - dv) / .4 + .4 : lt / .3);
  } else $('cnt').style.display = 'none';
  if (B.visible) {
    traffic.forEach(o => { const d = o.userData, th = d.inn ? d.th + t * .2 : -d.th - t * .16, r = d.inn ? RR - 2.3 : RR + 2.3; o.position.set(Math.cos(th) * r, .03, Math.sin(th) * r); o.rotation.y = -(th + (d.inn ? 1 : -1) * Math.PI / 2); roll(o, t * 8); });
    const l0 = t - S.p2.start + .05; letters.forEach((g, i) => { const v = (l0 - i * .17) / .75; g.visible = v > 0; g.position.y = lerp(34, 0, bounce(v)); g.rotation.z = (1 - clamp(v)) * (i % 2 ? -.4 : .4); });
    const g4 = (n, f, w = .4) => clamp((t - S[n].vo[0] - S[n].vo[1] * f) / w);
    // station 1
    [.46, .64, .87].forEach((f, i) => checks[i].scale.setScalar(Math.max(.001, back(g4('p4', f, .3)))));
    lead.userData.arms[1].rotation.z = 1.9 + .25 * Math.sin(t * 5); lead.userData.arms[0].rotation.z = .2;
    // station 2
    const e = drawMap(Math.max(.002, ss(g4('p5', .62, 1.5)))); pinB.position.set(...mp(e), .7);
    lc.position.y = 1 + 1.7 * ss(g4('p5', .3, .8)); lcar.userData.wheels.forEach(w => w.rotation.z = -t * 5); wr.rotation.z = -.5 + .5 * Math.sin(t * 7) * g4('p5', .38); wr.position.y = 4.6 + lc.position.y * .5;
    crew.forEach((p, i) => { const v = g4('p5', .14 + i * .05); p.userData.arms[1].rotation.z = 2.9 * back(v); p.position.y = Math.abs(Math.sin(t * 6 + i)) * .25 * v; });
    // station 3
    bars.forEach((g, i) => g.scale.y = Math.max(.02, BH[i] * back(g4('p6', .2 + i * .06, .5)))); const mu = ss(g4('p6', .3, 1.5)); mag.position.set(lerp(-5, 4.6, mu), 4.6 + mu * 3 + Math.sin(t * 2) * .2, .4);
    audit.position.y = lerp(-8, 0, back(g4('p6', .52, .5))); { const v = g4('p6', .8, .28); stamp.visible = v > 0; stamp.scale.setScalar(lerp(2.6, 1, out(v))); }
    // station 4
    loop.rotation.z = -t * 1.5; shield.rotation.y = Math.sin(t * 1.6) * .35; shield.scale.setScalar(Math.max(.01, back(g4('p7', .12, .5))));
    says.forEach((g, i) => { const v = g4('p7', .62 + i * .1, .35); g.scale.setScalar(Math.max(.001, back(v))); g.position.y = 5.2 + .12 * Math.sin(t * 4 + i); }); team.forEach((p, i) => { p.userData.arms[1].rotation.z = g4('p7', .62 + i * .1) * (1.6 + .4 * Math.sin(t * 8 + i)); });
    st.forEach((g, i) => { const n = 'p' + (i + 4); g.userData.n.rotation.y = .35 * Math.sin(t * 1.4) ; const v = clamp((t - S[n].start - .35) / .5); g.userData.n.scale.setScalar(v < 1 && id === n ? lerp(.7, 1, back(v)) : 1); });
    // 24 steps + helmet (SG-SST)
    const show = id === 'p8' || id === 'c'; steps.forEach((g, i) => { const v = clamp((lt - .75 - i * .065) / .35); g.visible = id === 'c' || (show && v > 0); g.scale.setScalar(id === 'c' ? 1 : Math.max(.001, back(v))); });
    const hv = g4('p8', .56, .8); hat.visible = show && hv > 0; hat.position.set(0, lerp(50, 0, bounce(hv)), 13); hat.rotation.set(0, 0, 0); hat.scale.setScalar(1.7);
    const j = order.indexOf(id); let o = shots[id](u); if (FLY[id] && lt < FLY[id]) o = mix(shots[order[j - 1]](1), o, lt / FLY[id]); place(o);
    if (show) steps.forEach(g => { const d = V().subVectors(cam.position, g.getWorldPosition(V())).normalize(); g.userData.sp.position.set(d.x * 2.7, 5 + d.y * 2.7, d.z * 2.7); });
  }
  if (0) V();
  // tags
  const tg = TAG[id]; $('tag').style.display = tg ? '' : 'none';
  if (tg) { $('tagN').style.display = tg[0] ? '' : 'none'; $('tagN').textContent = tg[0]; $('tagN').style.background = tg[0] ? COL[tg[0] - 1] : ''; $('tagT').innerHTML = tg[1]; pop($('tag'), (lt - (FLY[id] ? .25 : .05)) / .4, -40); }
  $('steps').style.display = id === 'p8' ? '' : 'none'; if (id === 'p8') pop($('steps'), (lt - .9) / .4);
  $('sst').style.display = id === 'p8' ? '' : 'none'; if (id === 'p8') pop($('sst'), (t - s.vo[0] - s.vo[1] * .62) / .4);
  // captions
  const cap = s.caps.find((c, i) => t >= c[1] && (t < c[2] || (i === s.caps.length - 1 && t < c[2] + .3))); $('cap').innerHTML = cap && id !== 'p1b' ? `<span>${cap[0]}</span>` : '';
  // closing card
  const end = id === 'c'; $('end').style.display = end ? '' : 'none'; const e2 = end ? ss((lt - .1) / .7) : 0; cv.style.filter = end ? `blur(${e2 * 9}px)` : ''; cv.style.transform = end ? `scale(${1 + e2 * .04})` : '';
  if (end) { $('endB').style.opacity = e2 * .8; pop($('eL'), (lt - .25) / .4); pop($('eQ'), (lt - .35) / .45); pop($('eU'), (lt - .55) / .45); }
  // fast white flash on the two hard cuts
  let fl = 0; for (const n of ['p2', 'p3', 'p4']) fl = Math.max(fl, 1 - Math.abs(t - S[n].start) / .13); $('fl').style.opacity = clamp(fl) * .85;
  R.render(scene, cam);
};
window.seek(0); window.ready = true;
