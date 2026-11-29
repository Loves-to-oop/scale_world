// neanderthals.js -- Neumark-Nord, near Halle in Germany, about 125,000 years ago (the Eemian interglacial): a Neanderthal group at a lakeshore,
// working the carcass of a straight-tusked elephant. A procedurally laid-out landscape of the plants and animals found there; you walk among them unseen.
// Their voices are an invented language (no one knows how Neanderthals spoke), with translations of what they are plausibly saying. Built into neanderthals.html by build.py.
const IS_HEADSET = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); renderer.setClearColor(0x000000, 0); renderer.setPixelRatio(Math.min(devicePixelRatio, IS_HEADSET ? 1 : 2)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.xr.enabled = true; document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 4000), rig = new THREE.Group(); rig.add(camera); scene.add(rig); camera.position.set(0, 1.6, 0);
addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clampN = THREE.MathUtils.clamp, lerpN = THREE.MathUtils.lerp, UP = V3(0, 1, 0), TAU = Math.PI * 2;
const mulberry = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const RND = mulberry(2024);
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });
const VCM = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, ...o });
const texOf = (draw, w = 256, h = 256) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; };
const HEMI = new THREE.HemisphereLight(0xcfe0f4, 0x5a5a3a, 0.65); scene.add(HEMI); const KEY = new THREE.DirectionalLight(0xfff0d8, 2.1); const SUN_DIR = V3(-0.55, 0.62, 0.45).normalize(); KEY.position.copy(SUN_DIR); scene.add(KEY, KEY.target);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; KEY.castShadow = true; KEY.shadow.mapSize.set(2048, 2048); KEY.shadow.bias = -0.0005; KEY.shadow.normalBias = 0.02;
// photo textures (CC0, from ambientCG), tiled at their real size
const CC0_TEX = {}; const ccTex = (name, tile = 1) => { const t = new THREE.TextureLoader().load(CC0[name]); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.repeat.set(tile, tile); return t; };
// a box whose texture repeats every tileW by tileH metres, whatever its size
function boxUV(w, h, d, tileW, tileH) { const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, spans = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * spans[f][0] / tileW, uv.getY(i) * spans[f][1] / tileH); } return g; }
// a smooth body grown along a spine: at each spine point an ellipse (rx sideways, ry up), coloured by colorFn(t along, angle around, height -1..1)
function loft(spine, radii, colorFn, segs = 14, capEnds = true) { const pos = [], col = [], uv = [], idx = [], n = spine.length, c = new THREE.Color();
  for (let i = 0; i < n; i++) { const p = spine[i], T = spine[Math.min(n - 1, i + 1)].clone().sub(spine[Math.max(0, i - 1)]).normalize(), side = V3().crossVectors(T, UP); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize(); const up = V3().crossVectors(side, T).normalize(); const [rx, ry] = radii[i];
    for (let k = 0; k <= segs; k++) { const a = k / segs * TAU, ca = Math.cos(a), sa = Math.sin(a), q = p.clone().addScaledVector(side, ca * rx).addScaledVector(up, sa * ry); pos.push(q.x, q.y, q.z); c.set(colorFn ? colorFn(i / (n - 1), a, sa) : 0xffffff); col.push(c.r, c.g, c.b); uv.push(k / segs, i / (n - 1)); } }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < segs; k++) { const a = i * (segs + 1) + k, b = a + segs + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  if (capEnds) for (const [i, flip] of [[0, true], [n - 1, false]]) { const ci = pos.length / 3, p = spine[i]; pos.push(p.x, p.y, p.z); const cc = col.slice((i * (segs + 1)) * 3, (i * (segs + 1)) * 3 + 3); col.push(...cc); uv.push(0.5, i / (n - 1)); for (let k = 0; k < segs; k++) { const a = i * (segs + 1) + k; flip ? idx.push(ci, a + 1, a) : idx.push(ci, a, a + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; }
// a spine from control points, smoothed (Catmull-Rom), with n samples; radii from a profile function of t
function spineOf(pts, n) { const c = new THREE.CatmullRomCurve3(pts.map(p => V3(...p))); return c.getPoints(n - 1); }
const radiiOf = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
// joining many small geometries into one (all with position, normal and color; indexed or not)
function mergeG(list) { let nv = 0; const pos = [], nor = [], col = [], idx = []; for (const g0 of list) { const g = g0.index ? g0 : g0; const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color; for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); col.push(C ? C.getX(i) : 1, C ? C.getY(i) : 1, C ? C.getZ(i) : 1); } if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + nv); else for (let i = 0; i < P.count; i++) idx.push(i + nv); nv += P.count; }
  const out = new THREE.BufferGeometry(); out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); out.setIndex(idx); return out; }
const paint = (g, c) => { const col = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; } g.setAttribute("color", new THREE.BufferAttribute(a, 3)); return g; };
