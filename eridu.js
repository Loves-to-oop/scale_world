// eridu.js -- Eridu in the late Ubaid period, about 4500 BC: the temple town on its sand ridge at the edge of the southern marshes, with
// the river, its canals and fields, the date groves, the reed beds and lagoon, the desert to the west, and the hamlets round about.
// Built into eridu.html by build.py. A walkable reconstruction at real size.
//
// What it rests on: Fuad Safar, Mohammed Ali Mustafa and Seton Lloyd's excavations at Eridu (Tell Abu Shahrain) in 1946-49, which
// found eighteen temples built one over another from the beginning of the Ubaid period to the Uruk (Temples XVIII-I), the Ubaid
// cemetery of about a thousand mudbrick-lined graves, and remains of reed huts and mudbrick houses; Ubaid houses excavated at Tell
// Abada, Kheit Qasim and Tell el-Oueili (the tripartite house with its T-shaped central hall); Joan Oates and others on Ubaid
// economy, pottery and boats (the boat model from an Eridu grave; the sailing-boat painting from H3 in Kuwait); environmental work on
// the mid-Holocene head of the Gulf and its marshes; and the Marsh Arabs' reed building, which carries an old tradition. Much is not
// known (the town's extent and plan, its houses, how people dressed): it is filled with typical things, and every marker says whether
// a thing is known, inferred, or typical.
const IS_HEADSET = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
const Q = new URLSearchParams(location.search), SEED = Math.max(1, Number(Q.get("seed") || 1) | 0);
const ERA = Q.get("era") === "2040" ? 2040 : -4500, LATE = ERA === 2040;   // the late Ubaid (about 4500 BC), or the reign of Amar-Sin of Ur (about 2040 BC)
const renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: !IS_HEADSET });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.xr.enabled = true;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 60000);
const rig = new THREE.Group(); rig.add(camera); scene.add(rig); camera.position.y = 1.6;
addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
const O3 = new THREE.Object3D(), clampN = THREE.MathUtils.clamp, sstepN = THREE.MathUtils.smoothstep, lerpN = THREE.MathUtils.lerp;
let s0 = (SEED * 48271) % 2147483647 || 1; const rnd = () => (s0 = (s0 * 16807) % 2147483647) / 2147483647;
const seeded = n => { let s = (Math.imul(n | 0, 2654435761) ^ (SEED * 40503)) >>> 0 || 1; return () => (s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296; };

// ---------- noise ----------
function hash(i, j) { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(SEED, 982451653)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, z) { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function fbm(x, z, n = 4) { let a = 0, f = 1, w = 0.5, s = 0; for (let k = 0; k < n; k++) { a += w * vnoise(x * f, z * f); s += w; f *= 2.03; w *= 0.5; } return a / s; }

// ---------- textures ----------
const tex = (w, h, draw, rep = [1, 1]) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const speckle = (base, n, cols, sw = 2, sh = 2) => (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let k = 0; k < n; k++) { g.fillStyle = cols[(rnd() * cols.length) | 0]; g.globalAlpha = 0.25 + rnd() * 0.4; g.fillRect(rnd() * w, rnd() * h, sw * (0.5 + rnd()), sh * (0.5 + rnd())); } g.globalAlpha = 1; };


// ---------- the people of Eridu ----------
// How Ubaid people dressed is not known: no cloth survives, and the clay figurines (from Eridu and Ur, the "lizard-headed" figures) are
// mostly naked, with painted or applied marks on the shoulders that may be tattoos, scarification or ornament, and tall coiffures of
// bitumen. Spindle whorls and loom weights show spinning and weaving, of sheep's wool and of flax. In a hot land the likely dress is
// what later Sumerians wore: men in a wrapped kilt or a loincloth, some with a shawl; women in a wrap to the ankle and a shawl; children
// often naked; most people barefoot; beads of shell, stone and clay. Treat all dress here as inferred.
const SKINS = [0xb88a64, 0xa87a56, 0xc49670, 0x9a6c4a, 0xb08060, 0x8e6242];
// cloth: undyed linen and cotton (off-white), indigo blues, browns and butternut, checked and striped cottons (shown plain), madras red and yellow
const WOOL = [0xe0d6c0, 0xd2c6aa, 0xc0b292, 0x9a8a6e, 0x7a6a52, 0x5e5040, 0x8a7a66], LINEN = [0xe8e2d2, 0xdcd4c0, 0xd6ccb4], OCHRE = [0xa8582e, 0x8a4a2a, 0xb87a3a];
const LEATHER = [0x8a6a4a, 0x7a5a3a, 0x9a7a56, 0x6e5238], UNDYED = [0xe6dcc6, 0xd8ccb0, 0xc8b898, 0xb0a07e, 0x8a7a60], DYED = [0x8a3a2a, 0x4a4a7a, 0xa8742e, 0x6a2a3a];   // Ubaid: linen and leather; Ur III: wool, mostly undyed, colour for the better-off
const HAIRS = [0x1a120c, 0x2a1c12, 0x241810, 0x3a2618];
// geometry helpers: parts carry a vertex shade (darker in fold valleys and on undersides, a cheap stand-in for soft shadow)
function mergeG(parts) { let n = 0; const gs = parts.map(([g, m]) => { const q = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(m); n += q.attributes.position.count; return q; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
  for (const q of gs) { const c = q.attributes.position.count; pos.set(q.attributes.position.array, o * 3); nor.set(q.attributes.normal.array, o * 3);
    for (let i = 0; i < c; i++) { const sh = q.attributes.color ? q.attributes.color.getX(i) : 1, ny = q.attributes.normal.getY(i), v = sh * (0.8 + 0.2 * (ny * 0.5 + 0.5)); col[(o + i) * 3] = col[(o + i) * 3 + 1] = col[(o + i) * 3 + 2] = v; } o += c; }
  const out = new THREE.BufferGeometry(); out.setAttribute("position", new THREE.BufferAttribute(pos, 3)); out.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); out.setAttribute("color", new THREE.BufferAttribute(col, 3)); return out; }
const MT = (x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) => new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), V3(sx, sy, sz));
const G1 = (g, m = MT(0, 0, 0)) => mergeG([[g, m]]);
// cloth that hangs in folds: a tapered tube whose radius ripples more toward the hem, shaded in the valleys
function foldTube(rTop, rBot, h, segs, folds, amp, open = 0, thetaStart = 0, seed = 0) { const g = new THREE.CylinderGeometry(rTop, rBot, h, segs, 4, true, thetaStart, Math.PI * 2 - open), p = g.attributes.position, sh = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = (h / 2 - y) / h, a = Math.atan2(x, z), wv = Math.sin(a * folds + seed) + 0.4 * Math.sin(a * folds * 2.3 + seed * 3), k = 1 + amp * t * wv;
    p.setXYZ(i, x * k, y - t * t * 0.015 * (1 + Math.sin(a * 3 + seed)), z * k); const s = 0.86 + 0.14 * wv * t - 0.08 * t; sh[i * 3] = sh[i * 3 + 1] = sh[i * 3 + 2] = s; }
  g.setAttribute("color", new THREE.BufferAttribute(sh, 3)); g.computeVertexNormals(); return g; }
// a head: a sphere shaped into skull, cheeks and jaw, with nose, ears and brow
function headGeo() { const g = new THREE.SphereGeometry(0.1, 16, 12), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i) / 0.1, y = p.getY(i) / 0.1, z = p.getZ(i) / 0.1;
    x *= 0.84; y *= 1.12; if (y < 0) { x *= 1 - 0.28 * -y; if (z > 0) z = z * (1 - 0.1 * -y) + 0.06 * -y; } if (z < 0) z *= 1.06; if (z > 0.6 && y > 0.32 && y < 0.5) z += 0.025;   // jaw narrows, chin forward, brow
    p.setXYZ(i, x * 0.1, y * 0.1, z * 0.1); } g.computeVertexNormals();
  return mergeG([[g, MT(0, 0.67, 0)], [new THREE.ConeGeometry(0.016, 0.05, 4).rotateX(-Math.PI / 2 - 0.35), MT(0, 0.663, 0.104)], [new THREE.SphereGeometry(0.02, 6, 4), MT(0.087, 0.668, -0.005, 0.35, 1.2, 0.9)], [new THREE.SphereGeometry(0.02, 6, 4), MT(-0.087, 0.668, -0.005, 0.35, 1.2, 0.9)],
    [new THREE.CylinderGeometry(0.045, 0.05, 0.1, 10), MT(0, 0.55, -0.005)]]); }
// a cap of hair or cloth over the head that stops at the hairline in front (leaving the face open) and comes lower at the sides and back
function faceCap(r, backT, frontT, width, segs = 14) { const g = new THREE.SphereGeometry(r, segs, 9, 0, Math.PI * 2, 0, backT), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), th = Math.acos(clampN(y / r, -1, 1)), a = Math.atan2(x, z), f = clampN(1 - Math.abs(a) / width, 0, 1), fs = f * f * (3 - 2 * f), mt = backT + (frontT - backT) * fs;
    if (th > mt) p.setXYZ(i, r * Math.sin(mt) * Math.sin(a), r * Math.cos(mt), r * Math.sin(mt) * Math.cos(a)); }
  g.computeVertexNormals(); return g; }

const HIPY = 0.92, THIGH = 0.44, SHIN = 0.42, UARM = 0.28, FARM = 0.26;
// the shawl: a band of cloth following the torso's surface, high over the left shoulder and low under the right arm
function shawlBand() { const P = [[0.14, -0.02], [0.13, 0.12], [0.15, 0.25], [0.165, 0.34], [0.17, 0.42], [0.12, 0.49], [0.055, 0.52]], rAt = y => { for (let i = 1; i < P.length; i++) if (y <= P[i][1]) { const [r0, y0] = P[i - 1], [r1, y1] = P[i]; return r0 + (r1 - r0) * (y - y0) / (y1 - y0); } return 0.055; };
  const N = 28, K = 4, pos = [], idx = []; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, yc = 0.3 + 0.11 * Math.cos(a); for (let j = 0; j <= K; j++) { const y = yc - 0.085 + 0.17 * j / K, r = rAt(y) + 0.016; pos.push(r * Math.cos(a), y, -r * Math.sin(a) * 0.7); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) { const a = i * (K + 1) + j, b = a + K + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }
const PG = {
  thigh: G1(new THREE.CylinderGeometry(0.078, 0.058, THIGH, 9).translate(0, -THIGH / 2, 0)),
  shin: mergeG([[new THREE.SphereGeometry(0.058, 7, 5), MT(0, 0, 0)], [new THREE.LatheGeometry([[0.044, -SHIN], [0.048, -SHIN * 0.75], [0.058, -SHIN * 0.35], [0.055, -0.04], [0.05, 0]].map(([r, y]) => new THREE.Vector2(r, y)), 9), MT(0, 0, 0)]]),
  shoe: mergeG([[new THREE.BoxGeometry(0.09, 0.065, 0.2), MT(0, -0.035, 0.035)], [new THREE.SphereGeometry(0.046, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), MT(0, -0.068, 0.13, 1, 0.9, 1.15)], [new THREE.SphereGeometry(0.048, 7, 4), MT(0, -0.03, -0.035, 1, 0.8, 1)]]),
  uarm: mergeG([[new THREE.SphereGeometry(0.062, 8, 6), MT(0, 0, 0)], [new THREE.CylinderGeometry(0.058, 0.047, UARM, 9).translate(0, -UARM / 2, 0), MT(0, 0, 0)]]),
  farm: mergeG([[new THREE.SphereGeometry(0.048, 7, 5), MT(0, 0, 0)], [new THREE.CylinderGeometry(0.047, 0.036, FARM, 9).translate(0, -FARM / 2, 0), MT(0, 0, 0)]]),
  hand: mergeG([[new THREE.SphereGeometry(0.038, 7, 5), MT(0, -0.05, 0.005, 0.85, 1.35, 0.6)], [new THREE.SphereGeometry(0.016, 5, 4), MT(0.03, -0.03, 0.02, 1, 1.9, 1, 0, 0.5)]]),
  torso: mergeG([[new THREE.LatheGeometry([[0.14, -0.02], [0.13, 0.12], [0.15, 0.25], [0.165, 0.34], [0.17, 0.42], [0.12, 0.49], [0.055, 0.52]].map(([r, y]) => new THREE.Vector2(r, y)), 14), MT(0, 0, 0, 1, 1, 0.68)],
    [new THREE.SphereGeometry(0.07, 8, 6), MT(0.155, 0.43, 0)], [new THREE.SphereGeometry(0.07, 8, 6), MT(-0.155, 0.43, 0)]]),
  head: headGeo(),
  eyeW: mergeG([[new THREE.SphereGeometry(0.014, 6, 4), MT(0.033, 0.694, 0.089, 1, 0.75, 0.55)], [new THREE.SphereGeometry(0.014, 6, 4), MT(-0.033, 0.694, 0.089, 1, 0.75, 0.55)]]),
  eyes: mergeG([[new THREE.SphereGeometry(0.0065, 5, 4), MT(0.033, 0.694, 0.096)], [new THREE.SphereGeometry(0.0065, 5, 4), MT(-0.033, 0.694, 0.096)], [new THREE.BoxGeometry(0.03, 0.004, 0.008), MT(0, 0.632, 0.097)]]),
  brows: mergeG([[new THREE.BoxGeometry(0.03, 0.005, 0.008), MT(0.033, 0.712, 0.097, 1, 1, 1, 0, -0.12)], [new THREE.BoxGeometry(0.03, 0.005, 0.008), MT(-0.033, 0.712, 0.097, 1, 1, 1, 0, 0.12)]]),
  hairShort: G1(faceCap(0.108, Math.PI * 0.5, Math.PI * 0.3, Math.PI * 0.42).scale(0.9, 1.12, 1.04).translate(0, 0.672, -0.006)),
  hairLong: mergeG([[faceCap(0.108, Math.PI * 0.56, Math.PI * 0.3, Math.PI * 0.42), MT(0, 0.672, -0.006, 0.9, 1.12, 1.04)], [foldTube(0.085, 0.1, 0.34, 12, 9, 0.12, Math.PI * 0.85, Math.PI * 0.425), MT(0, 0.5, -0.025)]]),
  bun: mergeG([[faceCap(0.11, Math.PI * 0.55, Math.PI * 0.3, Math.PI * 0.42), MT(0, 0.672, -0.006, 0.9, 1.12, 1.04)], [new THREE.SphereGeometry(0.065, 8, 6), MT(0, 0.75, -0.1, 1, 0.9, 1)]]),   // the hair gathered up behind
  fillet: G1(new THREE.TorusGeometry(0.104, 0.012, 4, 20).rotateX(Math.PI / 2).scale(0.93, 1, 1.06).translate(0, 0.73, -0.005)),   // a band round the head
  kilt: G1(foldTube(0.15, 0.24, 0.5, 20, 8, 0.07, 0, 0, 3).scale(1, 1, 0.82).translate(0, -0.18, 0)),   // a wrapped kilt, waist to knee
  wrap: G1(foldTube(0.15, 0.3, 0.88, 22, 9, 0.07, 0, 0, 2).scale(1, 1, 0.82).translate(0, -0.38, 0)),   // a wrap to the ankle
  wraptop: G1(new THREE.LatheGeometry([[0.146, -0.04], [0.136, 0.12], [0.158, 0.25], [0.172, 0.34], [0.175, 0.4]].map(([r, y]) => new THREE.Vector2(r, y)), 14).scale(1, 1, 0.7)),   // the wrap's upper part, over the breast
  shawl: mergeG([[shawlBand(), MT(0, 0, 0)], [new THREE.SphereGeometry(0.083, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), MT(0.155, 0.425, 0, 1, 0.75, 1)]]),   // a shawl over the left shoulder, wound round the body under the right arm
  loincloth: mergeG([[new THREE.BoxGeometry(0.22, 0.32, 0.012), MT(0, -0.1, 0.15)], [new THREE.BoxGeometry(0.22, 0.3, 0.012), MT(0, -0.1, -0.14)], [new THREE.CylinderGeometry(0.143, 0.143, 0.05, 14, 1, true), MT(0, 0.05, 0, 1, 1, 0.72)]]),
  seal: mergeG([[new THREE.CylinderGeometry(0.012, 0.012, 0.035, 8), MT(0.04, 0.37, 0.13)], [new THREE.TorusGeometry(0.075, 0.003, 3, 14).rotateX(Math.PI / 2 - 0.5), MT(0, 0.44, 0.06)]]),   // a cylinder seal on a cord round the neck
  marks: mergeG([1, -1].flatMap(sx => [[0.155, 0.469, 0.059], [0.183, 0.444, 0.064], [0.127, 0.451, 0.061], [0.16, 0.49, 0.02]].map(([x, y, z]) => [new THREE.SphereGeometry(0.011, 5, 4), MT(sx * x, y, z, 1, 1, 0.5)]))),   // dots on the shoulders, painted or tattooed, as on the Ubaid figurines
  beads: G1(new THREE.TorusGeometry(0.09, 0.016, 5, 16).rotateX(Math.PI / 2 - 0.3).translate(0, 0.47, 0.035)),
  belt: mergeG([[new THREE.CylinderGeometry(0.146, 0.146, 0.03, 14, 1, true), MT(0, 0.06, 0, 1, 1, 0.72)]]),
  beard: G1(new THREE.SphereGeometry(0.07, 10, 6, 0, Math.PI * 2, Math.PI * 0.38, Math.PI * 0.62).scale(0.9, 1.2, 0.8).translate(0, 0.625, 0.04)) };
const PARTS = ["legL", "legR", "shinL", "shinR", "shoeL", "shoeR", "armL", "armR", "foreL", "foreR", "handL", "handR", "torso", "head", "eyeW", "eyes", "brows", "hairShort", "hairLong", "bun", "fillet", "kilt", "wrap", "wraptop", "shawl", "loincloth", "beads", "marks", "seal", "belt", "beard"];
const PGEO = { legL: PG.thigh, legR: PG.thigh, shinL: PG.shin, shinR: PG.shin, shoeL: PG.shoe, shoeR: PG.shoe, armL: PG.uarm, armR: PG.uarm, foreL: PG.farm, foreR: PG.farm, handL: PG.hand, handR: PG.hand };
for (const k in PG) if (!PG[k].attributes.color) PG[k] = G1(PG[k]);
const METAL = new Set([]);
const personMat = new THREE.MeshStandardMaterial({ roughness: 0.88, side: THREE.DoubleSide, vertexColors: true });
// roles: man, woman, child, elder, fisher (a fisherman or boatman in a loincloth), temple (a temple attendant: inferred)
function looks(i, role) { const h = k => hash(i * 13 + k, 77), pick = (A, k) => A[(h(k) * A.length) | 0];
  const r = role || (h(1) < 0.38 ? "woman" : h(2) < 0.3 ? "child" : h(3) < 0.1 ? "elder" : h(4) < 0.18 ? "fisher" : "man");
  const L = { role: r, s: 0.9 + h(5) * 0.12, skin: pick(SKINS, 4), hair: r === "elder" && h(6) < 0.7 ? 0x8a8478 : pick(HAIRS, 6), cloth: h(7) < 0.75 ? pick(WOOL, 7) : pick(LINEN, 7), cloth2: pick(WOOL.concat(OCHRE), 8),
    shawl: r === "elder" ? h(9) < 0.8 : r === "woman" ? h(9) < 0.5 : r === "man" ? h(9) < 0.15 : false, beard: (r === "man" || r === "elder" || r === "fisher") && h(10) < 0.6, beads: h(11) < 0.45, fillet: h(12) < 0.25, sandals: h(13) < 0.2, girl: h(14) < 0.5, naked: r === "child" && h(15) < 0.5, shaven: r === "temple" };
  if (!LATE) Object.assign(L, { cloth: h(7) < 0.65 ? pick(LINEN, 7) : pick(LEATHER, 7), shawl: false, beads: h(11) < 0.7, marks: r !== "child" && r !== "temple" && h(21) < 0.35 });   // no shawls (a later fashion); beads common; marks on the shoulders as on the figurines
  else Object.assign(L, { cloth: h(7) < 0.85 ? pick(UNDYED, 7) : pick(DYED, 7), cloth2: h(8) < 0.7 ? pick(UNDYED, 8) : pick(DYED, 8), fillet: r === "woman" ? L.fillet : false, beard: (r === "man" || r === "elder" || r === "worker") && h(10) < 0.5, shaven: (r === "man" || r === "worker") && h(22) < 0.2, beads: r === "woman" ? h(11) < 0.5 : h(11) < 0.12 });
  if (r === "child") L.s = 0.58 + h(5) * 0.18; if (r === "temple") Object.assign(L, { cloth: 0xeee8da, beard: false, shawl: false, s: 0.95 + h(5) * 0.08 });
  if (LATE && !role && r === "man" && h(16) < 0.18) L.role = h(17) < 0.5 ? "official" : "scribe";
  if (L.role === "official") Object.assign(L, { cloth: pick([0xe8e0cc, 0xd8ccb0, 0xc8b898], 18), cloth2: pick([0xe8e0cc, 0x9a6a3a, 0x6a5a8a, 0x8a3a2a], 19), shawl: true, seal: true, shaven: h(20) < 0.65, beard: h(20) >= 0.65 && h(10) < 0.6, beads: false });   // a long robe and a fringed shawl over the left shoulder
  if (L.role === "scribe") Object.assign(L, { seal: true, shaven: h(20) < 0.6, beard: h(20) >= 0.6 && h(10) < 0.5, fillet: false });
  if (LATE && L.role === "woman") Object.assign(L, { shawl: h(9) < 0.75, fillet: h(12) < 0.6 });
  if (LATE && L.role === "temple") L.shaven = true;
  return L; }
const isWoman = L => L.role === "woman" || (L.role === "child" && L.girl);
const robed = L => L.role === "official" || L.role === "temple";
function shows(L, p) { const r = L.role, w = isWoman(L), man = !w && r !== "child";
  switch (p) {
    case "hairShort": return !w && !L.shaven; case "hairLong": return r === "child" && L.girl; case "bun": return r === "woman"; case "fillet": return L.fillet && !L.shaven && r !== "child";
    case "kilt": return (man && r !== "fisher" && !robed(L)) || (r === "child" && !L.girl && !L.naked); case "wrap": return r === "woman" || (r === "child" && L.girl && !L.naked) || robed(L); case "seal": return !!L.seal; case "wraptop": return r === "woman" || r === "official";
    case "shawl": return L.shawl; case "loincloth": return r === "fisher"; case "beads": return L.beads; case "marks": return !!L.marks; case "belt": return (man && r !== "fisher") || r === "woman"; case "beard": return L.beard;
    default: return true; } }
function colorOf(L, p) {
  if (p.startsWith("leg") || p.startsWith("shin") || p.startsWith("hand") || p === "head" || p === "torso" || p.startsWith("arm") || p.startsWith("fore")) return L.skin; if (p.startsWith("shoe")) return L.sandals ? 0x6a4a2a : L.skin;
  switch (p) { case "eyes": return 0x1e140c; case "eyeW": return 0xe8e4dc; case "brows": case "hairShort": case "hairLong": case "bun": case "beard": return L.hair; case "fillet": return 0x8a3a2a;
    case "kilt": case "wrap": case "wraptop": return L.cloth; case "shawl": return L.cloth2; case "loincloth": return L.cloth; case "beads": return 0xd8c8a0; case "marks": return 0x2e2018; case "seal": return 0x3a4a5a; case "belt": return 0x6a4a2a; } return 0xffffff; }
// poses: hip flex (l), knee bend (k), shoulder swing (a), elbow bend (e, negative = forearm forward), skirt tilt (sk)
function poseOf(kind, t, ph, walkAmt = 1) { const c = t * 7 + ph, w = Math.sin(c), sway = 0.04 * Math.sin(t * 0.8 + ph);
  const P = { drop: 0, lean: 0, lL: 0, lR: 0, kL: 0.05, kR: 0.05, aL: sway, aR: -sway, eL: -0.15, eR: -0.15, sk: 0 };
  const walk = (amp = 1) => { const A = walkAmt * amp; P.lL = 0.42 * w * A; P.lR = -0.42 * w * A; P.kL = 0.08 + 0.6 * Math.max(0, Math.cos(c)) * A; P.kR = 0.08 + 0.6 * Math.max(0, -Math.cos(c)) * A; P.lean = 0.05; P.aL = -0.35 * w * A; P.aR = 0.35 * w * A; P.eL = -0.25 - 0.15 * Math.max(0, -w) * A; P.eR = -0.25 - 0.15 * Math.max(0, w) * A; };
  const sit = () => Object.assign(P, { drop: HIPY - 0.47, lL: -1.5, lR: -1.45, kL: 1.5, kR: 1.45, lean: -0.04, sk: -1.15 });
  switch (kind) {
    case "walk": walk(); break;
    case "carry": walk(0.9); Object.assign(P, { aL: -0.45, aR: -0.45, eL: -1.15, eR: -1.15 }); break;
    case "shoulder": walk(0.85); Object.assign(P, { aL: -2.6, eL: -1.0, aR: 0.35 * w, eR: -0.3 }); break;   // a load on the shoulder, steadied with one hand
    case "pull": walk(0.7); Object.assign(P, { lean: 0.45, aL: -1.2, aR: -1.0, eL: -0.3, eR: -0.4 }); break;   // hauling on the towline, leaning into it
    case "guard": Object.assign(P, { aR: -0.3, eR: -1.05, aL: -0.15, eL: -0.6 }); break;
    case "kneel": Object.assign(P, { drop: HIPY - 0.5, lL: 0.05, lR: 0.05, kL: 1.55, kR: 1.55, lean: 0.06, aL: -0.45, aR: -0.45, eL: -1.25, eR: -1.25 }); break;
    case "pray": Object.assign(P, { drop: HIPY - 0.5, lL: 0.05, lR: 0.05, kL: 1.55, kR: 1.55, lean: 0.12, aL: -0.7, aR: -0.7, eL: -1.55, eR: -1.55 }); break;
    case "sit": sit(); Object.assign(P, { aL: -0.55, aR: -0.5, eL: -0.95, eR: -1.0 - 0.15 * Math.max(0, Math.sin(t * 0.9 + ph)) }); break;
    case "write": Object.assign(P, { drop: HIPY - 0.12, lL: -1.4, lR: -1.3, kL: 0.4, kR: 0.6, lean: -0.05, aL: -1.05, aR: -1.05, eL: -1.25, eR: -1.15 - 0.12 * Math.max(0, Math.sin(t * 2.9 + ph)), spL: -0.35, spR: 0.3, sk: -1.0 }); break;   // sitting, a tablet in the left hand, the stylus in the right
    case "sitground": Object.assign(P, { drop: HIPY - 0.12, lL: -1.4, lR: -1.3, kL: 0.4, kR: 0.6, lean: -0.15, aL: -0.3, aR: -0.4, eL: -0.6, eR: -0.8 - 0.2 * Math.max(0, Math.sin(t * 0.5 + ph)), sk: -1.0 }); break;   // sitting on the ground, legs out
    case "row": { sit(); const r = Math.sin(t * 2.4); Object.assign(P, { lean: 0.22 * r, aL: -1.05 - 0.35 * r, aR: -1.05 - 0.35 * r, eL: -0.4 + 0.35 * r, eR: -0.4 + 0.35 * r }); break; }
    case "paddle": { const r = Math.sin(t * 2.1 + ph); Object.assign(P, { drop: HIPY - 0.5, lL: 0.05, lR: 0.05, kL: 1.55, kR: 1.55, lean: 0.25 + 0.15 * r, aL: -1.4 - 0.4 * r, aR: -0.6 - 0.5 * r, eL: -0.3, eR: -0.6 }); break; }   // kneeling in a dugout, paddling
    case "pole": { const q = (t * 0.35 + ph) % 1; Object.assign(P, { lean: 0.35 + 0.3 * Math.sin(q * 6.283), aL: -1.5 + 0.6 * q, aR: -1.3 + 0.6 * q, eL: -0.3, eR: -0.4, lL: 0.2, lR: -0.2 }); walk(0.5); break; }   // walking aft on the keelboat's running board, pushing on the setting pole
    case "hammer": { const q = (t * 1.6 + ph) % 1, up = q < 0.6 ? q / 0.6 : 1 - (q - 0.6) / 0.4; Object.assign(P, { lean: 0.22, lL: -0.1, lR: 0.12, kL: 0.15, kR: 0.1, aL: -0.55, eL: -0.9, aR: -0.5 - 1.9 * up, eR: -0.4 - 0.6 * up }); break; }
    case "reap": { const q = Math.sin(t * 2.2 + ph); Object.assign(P, { lean: 0.75, lL: -0.35, lR: 0.1, kL: 0.4, kR: 0.25, aL: -0.9, eL: -0.6, aR: -0.6 - 0.45 * q, eR: -0.5 - 0.3 * q }); break; }   // bent to the sickle
    case "net": { const q = (t * 0.4 + ph) % 1, up = q < 0.3 ? q / 0.3 : 1 - (q - 0.3) / 0.7; Object.assign(P, { lean: 0.1 - 0.2 * up, aL: -0.6 - 1.6 * up, aR: -0.6 - 1.8 * up, eL: -0.6, eR: -0.5 }); break; }   // casting a net
    case "hoe": { const q = (t * 0.9 + ph) % 1, up = q < 0.5 ? q / 0.5 : 1 - (q - 0.5) / 0.5; Object.assign(P, { lean: 0.35 + 0.2 * (1 - up), lL: -0.25, lR: 0.15, kL: 0.3, kR: 0.15, aL: -0.9 - 1.0 * up, aR: -0.7 - 1.0 * up, eL: -0.5, eR: -0.6 }); break; }   // hoeing the corn
    case "lever": { const q = Math.sin(t * 0.8 + ph); Object.assign(P, { lean: 0.3 + 0.25 * q, aL: -1.6 - 0.5 * q, aR: -1.6 - 0.5 * q, eL: -0.2, eR: -0.2, lL: -0.2, lR: 0.25, kL: 0.2, kR: 0.1 }); break; }   // bearing down on the press lever
    case "knead": { const q = Math.sin(t * 3 + ph); Object.assign(P, { lean: 0.3, aL: -0.9 - 0.15 * q, aR: -0.9 + 0.15 * q, eL: -0.9, eR: -0.9 }); break; }
    case "talk": { const g = Math.pow(Math.max(0, Math.sin(t * 0.55 + ph)), 4); Object.assign(P, { aL: 0.04, eL: -0.2, aR: -0.08 - 0.45 * g, eR: -0.28 - 0.85 * g - 0.15 * g * Math.sin(t * 2.1 + ph) }); break; }
    case "ride": Object.assign(P, { drop: HIPY - 0.5, lL: -0.4, lR: -0.4, kL: 0.95, kR: 0.95, spr: 0.42, aL: -0.45, aR: -0.45, eL: -0.95, eR: -0.95, lean: 0.05 }); break;
    case "dance": { const q = Math.sin(t * 4 + ph); walk(0.6); Object.assign(P, { aL: -0.6 + 0.3 * q, aR: -1.4 - 0.3 * q, eL: -0.6, eR: -0.5, lean: -0.03 }); break; }
    case "fiddle": Object.assign(P, { aL: -1.25, eL: -1.4, aR: -0.6 - 0.25 * Math.sin(t * 7 + ph), eR: -1.2 }); break;
    case "spin": Object.assign(P, { aL: -0.55, eL: -1.55, aR: -0.35, eR: -0.75 - 0.25 * Math.sin(t * 3 + ph) }); break;
    case "bow": Object.assign(P, { lean: 0.38, aL: -0.15, aR: -0.15, eL: -0.3, eR: -0.3 }); break;
    case "sell": { const g = Math.pow(Math.max(0, Math.sin(t * 0.45 + ph)), 3); Object.assign(P, { lean: 0.06, aL: -0.12, eL: -0.35, aR: -0.1 - 0.5 * g, eR: -0.3 - 0.75 * g }); break; } }
  return P; }
const _b = new THREE.Matrix4(), _hm = new THREE.Matrix4(), _sk = new THREE.Matrix4(), _j = new THREE.Matrix4(), _tmp = new THREE.Matrix4(), _q2 = new THREE.Quaternion(), _e2 = new THREE.Euler(), ZEROM = new THREE.Matrix4().makeScale(0, 0, 0), _p = V3(0, 0, 0), _s = V3(1, 1, 1);

const _M = {}, LIMB = new Set(["legL", "legR", "shinL", "shinR", "shoeL", "shoeR", "armL", "armR", "foreL", "foreR", "handL", "handR"]), SKIRT = new Set(["kilt", "wrap", "loincloth"]);
function partMatrices(x, y, z, h, L, P, out) { _e2.set(0, h, 0); _q2.setFromEuler(_e2); _b.compose(_p.set(x, y, z), _q2, _s.set(L.s, L.s, L.s));
  _hm.copy(_b).multiply(_tmp.makeTranslation(0, HIPY - P.drop, 0)).multiply(_j.makeRotationX(P.lean)); _sk.copy(_hm).multiply(_j.makeRotationX(P.sk - P.lean * 0.5));
  const leg = (sx, l, k, side) => { const th = _b.clone().multiply(_tmp.makeTranslation(sx, HIPY - P.drop, 0)); if (P.spr) th.multiply(_tmp.makeRotationZ(P.spr * Math.sign(sx))); th.multiply(_j.makeRotationX(l));
    const sh = th.clone().multiply(_tmp.makeTranslation(0, -THIGH, 0)).multiply(_j.makeRotationX(k));
    _M["leg" + side] = th; _M["shin" + side] = sh; _M["shoe" + side] = sh.clone().multiply(_tmp.makeTranslation(0, -SHIN, 0)).multiply(_j.makeRotationX(-(l + k) * 0.85)); };
  leg(0.085, P.lL, P.kL, "L"); leg(-0.085, P.lR, P.kR, "R");
  const arm = (sx, a, e, sp, side) => { const u = _hm.clone().multiply(_tmp.makeTranslation(sx, 0.43, 0)).multiply(_j.makeRotationX(a)).multiply(_tmp.makeRotationZ(sp)), f = u.clone().multiply(_tmp.makeTranslation(0, -UARM, 0)).multiply(_j.makeRotationX(e)), hd = f.clone().multiply(_tmp.makeTranslation(0, -FARM, 0));
    _M["arm" + side] = u; _M["fore" + side] = f; _M["hand" + side] = hd; return [f, hd]; };
  arm(0.19, P.aL, P.eL, P.spL ?? -0.07, "L"); arm(-0.19, P.aR, P.eR, P.spR ?? 0.07, "R");
  for (const p of PARTS) { if (!shows(L, p)) { out.push(ZEROM); continue; } out.push(LIMB.has(p) ? _M[p] : SKIRT.has(p) ? _sk.clone() : _hm.clone()); } }
// the crowd: one instanced mesh per garment or part; each packs only the people wearing it into its first slots, so nothing unworn is drawn
class Crowd { constructor(n) { this.n = n; this.L = []; this.P = PARTS.map(p => { const im = new THREE.InstancedMesh(PGEO[p] || PG[p], METAL.has(p) ? new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.7, vertexColors: true }) : personMat, n);
      im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.setColorAt(0, new THREE.Color()); im.count = 0; scene.add(im); return { p, im, slot: new Int32Array(n).fill(-1), who: new Int32Array(n), count: 0 }; });
    this.ms = []; this._m = new THREE.Matrix4(); this._c = new THREE.Color(); this.count = 0; this.on = new Uint8Array(n); }
  free(Q, i) { const s = Q.slot[i]; if (s < 0) return; const last = --Q.count, j = Q.who[last];
    if (s !== last) { Q.im.getMatrixAt(last, this._m); Q.im.setMatrixAt(s, this._m); Q.im.getColorAt(last, this._c); Q.im.setColorAt(s, this._c); Q.slot[j] = s; Q.who[s] = j; } Q.slot[i] = -1; Q.dirty = true; }
  look(i, L) { this.L[i] = L; for (const Q of this.P) if (Q.slot[i] >= 0) { if (shows(L, Q.p)) { Q.im.setColorAt(Q.slot[i], this._c.setHex(colorOf(L, Q.p))); Q.dirty = true; } else this.free(Q, i); } }
  set(i, x, y, z, h, kind, t, walkAmt = 1) { const L = this.L[i]; this.ms.length = 0; partMatrices(x, y, z, h, L, poseOf(kind, t, i * 1.7, walkAmt), this.ms); if (!this.on[i]) { this.on[i] = 1; this.count++; }
    this.P.forEach((Q, k) => { const m = this.ms[k]; if (m === ZEROM) { if (Q.slot[i] >= 0) this.free(Q, i); return; }
      if (Q.slot[i] < 0) { const s = Q.count++; Q.slot[i] = s; Q.who[s] = i; Q.im.setColorAt(s, this._c.setHex(colorOf(L, Q.p))); Q.dirty = true; } Q.im.setMatrixAt(Q.slot[i], m); }); }
  hide(i) { if (this.on[i]) { this.on[i] = 0; this.count--; } for (const Q of this.P) this.free(Q, i); }
  done() { for (const Q of this.P) { Q.im.count = Q.count; Q.im.instanceMatrix.needsUpdate = true; if (Q.dirty && Q.im.instanceColor) { Q.im.instanceColor.needsUpdate = true; Q.dirty = false; } } } }



// ---------- the map: metres from the temple (x east, z south) ----------
// Eridu is Tell Abu Shahrain, 30.816 N, 45.996 E, in southern Iraq, about 19 km south-west of Ur.
const LAT0 = 30.8158, LON0 = 45.9961, KX = 111320 * Math.cos(LAT0 * Math.PI / 180), KZ = 110574;
const LL = (lat, lon) => [(lon - LON0) * KX, -(lat - LAT0) * KZ];
function line(pts) { const P = pts, S = [], cum = [0];
  for (let i = 1; i < P.length; i++) { S.push([P[i - 1][0], P[i - 1][1], P[i][0], P[i][1]]); cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); }
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const BK = new Map(), BC = 250, bkey = (i, j) => i * 100003 + j;   // segments bucketed by 250 m square, so distance tests only look nearby
  S.forEach((sg, k) => { const [ax, az, bx, bz] = sg; for (let i = Math.floor((Math.min(ax, bx) - 300) / BC); i <= Math.floor((Math.max(ax, bx) + 300) / BC); i++) for (let j = Math.floor((Math.min(az, bz) - 300) / BC); j <= Math.floor((Math.max(az, bz) + 300) / BC); j++) { const q = bkey(i, j); if (!BK.has(q)) BK.set(q, []); BK.get(q).push(sg); } });
  return { P, S, cum, L: cum[cum.length - 1], box: [x0, x1, z0, z1],
    near(x, z, m) { return x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m && BK.has(bkey(Math.floor(x / BC), Math.floor(z / BC))); },
    d(x, z) { const SB = BK.get(bkey(Math.floor(x / BC), Math.floor(z / BC))); if (!SB) return 1e9; let best = 1e18; for (const [ax, az, bx, bz] of SB) { const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, t = l2 ? clampN(((x - ax) * dx + (z - az) * dz) / l2, 0, 1) : 0, ex = ax + t * dx - x, ez = az + t * dz - z, d2 = ex * ex + ez * ez; if (d2 < best) best = d2; } return Math.sqrt(best); },
    at(s) { s = clampN(s, 0, this.L); let i = 1; while (i < cum.length - 1 && cum[i] < s) i++; const f = (s - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * f, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * f, Math.atan2(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])]; } }; }
// a line with gentle wiggles added, from a few points (procedural meanders)
function wiggle(pts, amp, seed) { const R = seeded(seed), out = []; for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.round(L / 120)), nx = -(bz - az) / L, nz = (bx - ax) / L, ph = R() * 6;
    for (let k = 0; k < n; k++) { const f = k / n, w = Math.sin(f * Math.PI) * amp * Math.sin(f * 6.283 * (1 + R()) + ph); out.push([ax + (bx - ax) * f + nx * w, az + (bz - az) * f + nz * w]); } } out.push(pts[pts.length - 1]); return line(out); }

// ---------- the land and the water ----------
// SOURCES: Eridu stood on a low sand ridge in a shallow basin at the edge of the southern marshes; to the west and south-west the
// desert (the edge of the Arabian plateau) came close. In the mid-Holocene the sea stood higher and the head of the Gulf and its
// marshes reached far inland, so freshwater lagoons and reed beds lay near the town (the later Sumerians called the sweet waters under
// the earth the Abzu, and Eridu was the city of Enki, their lord). A branch of the Euphrates watered the basin; canals led off it to
// fields of barley, flax and emmer, with date palms along their banks. The courses of the river and canals in 4500 BC are not known:
// those here are generated, on the lines of the region's ancient channels. Level 0 is the water of the marsh and river.
const WATER = 0;
const RIVER = wiggle([[-9000, -7000], [-6000, -5200], [-3500, -3600], [-1800, -2300], [-500, -1450], [700, -950], [1500, -250], [2200, 650], [3000, 1600]], 70, 11), RIVER_HW = 34;
const CANALS = [wiggle([[-1800, -2300], [-1550, -1300], [-1350, -450], [-1150, 500], [-900, 1300]], 25, 21), wiggle([[-500, -1450], [-330, -800], [-200, -420]], 12, 22), wiggle([[700, -950], [420, -250], [560, 500], [420, 1300]], 22, 23),
  wiggle([[-3500, -3600], [-3450, -2300], [-3100, -1000], [-2800, 200]], 30, 24), wiggle([[-1550, -1300], [-2400, -1100], [-3000, -700]], 20, 25), wiggle([[1500, -250], [1100, 300], [900, 900]], 18, 26)];
if (LATE) CANALS.push(wiggle([[1500, -250], [1150, 250], [950, 800], [700, 1300], [300, 1700]], 20, 31), wiggle([[-1150, 500], [-500, 800], [100, 1100], [600, 1600]], 18, 32), wiggle([[-500, -1450], [-200, -900], [300, -600], [900, -500]], 16, 33), wiggle([[700, -950], [1000, -1500], [1500, -1900]], 14, 34));   // by 2040 BC: more canals, and the fields along them, where the marsh had been
const LAGOON = { x: 3600, z: 2700, r: LATE ? 2000 : 2900 };
const MARSH_IN = LATE ? 1500 : 340;   // where the wetland begins, toward the lagoon: close to the town in the Ubaid, further off by 2040 BC
const marshMask = (x, z) => { const p = x * 0.8 + z * 0.6, q = -x * 0.6 + z * 0.8, n = fbm(x / 700 + 3, z / 700, 3), inner = MARSH_IN + n * 300 + Math.max(0, Math.abs(q) - 700) * 0.35;
  return sstepN(p - inner, 0, 320) * (1 - sstepN(Math.abs(q), 2600 + p * 0.4, 3400 + p * 0.4)); };   // 0 on dry land; 1 deep in the wetland
const desertness = (x, z) => sstepN((z - x) * 0.707 - 2900 + 500 * (fbm(x / 1500 + 9, z / 1500, 2) - 0.5), 0, 1400);   // the desert lies west and south-west, beyond the fields
// about 2040 BC: the precinct and the small town's quarters (precinct coordinates: u along the stair axis, v across), and outside them the
// low mounds of the larger earlier town, abandoned
const LATE_BOXES = [[-100, 118, -88, 88], [124, 215, -140, 140], [-50, 118, 94, 165], [-30, 118, -165, -94]];
function lateRuin(x, z) { const u = (x - z) * 0.7071, v = (x + z) * 0.7071; let dm = 1e9; for (const Q of LATE_BOXES) { const du = Math.max(Q[0] - u, 0, u - Q[1]), dv = Math.max(Q[2] - v, 0, v - Q[3]); dm = Math.min(dm, Math.hypot(du, dv)); } if (dm < 8) return 0;
  const f = fbm(x / 38 + 11, z / 38 + 3, 3); return (3.6 * sstepN(f, 0.52, 0.74) + 0.8 * sstepN(f, 0.4, 0.52)) * sstepN(dm, 8, 30) * (1 - sstepN(Math.hypot(x, z / 0.88), 400, 520)); }
function baseH(x, z) { const n1 = fbm(x / 160, z / 160, 3), n2 = fbm(x / 1100 + 7, z / 1100, 3);
  let h = 0.9 + 0.5 * n2 + 0.25 * (n1 - 0.5);                                                                                   // the alluvial plain
  h += 3.4 * Math.exp(-((x / 400) ** 2 + (z / 340) ** 2));                                                                      // the ridge the town stands on, and centuries of its rebuilding
  if (LATE && x * x + z * z < 2.9e5) h += lateRuin(x, z);   // the mounds of the old town
  const ds = desertness(x, z); if (ds > 0) h += ds * (1.6 + 2.2 * n2 + 1.8 * Math.pow(Math.abs(Math.sin((x * 0.6 - z * 0.8) / 70 + 4 * n1)), 3));   // the desert: sand, low dunes
  const mm = marshMask(x, z); if (mm > 0) {   // the wetland: reed beds in shallow water and mud, open pools, winding channels, low dry islands; further out the open lagoon
    const isl = fbm(x / 260 + 21, z / 260 + 7, 3), pool = fbm(x / 140 + 5, z / 140 + 13, 3), ch = 1 - Math.abs(2 * fbm(x / 320 + 31, z / 320 + 2, 3) - 1), far = sstepN(Math.hypot((x - LAGOON.x) * 0.85, z - LAGOON.z), LAGOON.r, LAGOON.r - 1400);
    let t = 0.12 + (fbm(x / 45, z / 45, 2) - 0.5) * 0.5; if (pool > 0.6) t = lerpN(t, -1.5, sstepN(pool, 0.6, 0.68)); if (ch > 0.93) t = lerpN(t, -1.4, sstepN(ch, 0.93, 0.97)); t = lerpN(t, -1.8 - 1.0 * n2, far);
    if (isl > 0.63 + far * 0.05) t = lerpN(t, 0.8 + (isl - 0.63) * 3, sstepN(isl, 0.63 + far * 0.05, 0.69 + far * 0.05)); h = lerpN(h, t, sstepN(mm, 0, 1)); }
  if (RIVER.near(x, z, 260)) { const d = RIVER.d(x, z); h += 1.5 * (1 - sstepN(d, RIVER_HW, 200)) * sstepN(d, RIVER_HW * 0.8, RIVER_HW + 6); if (d < RIVER_HW + 10) h = Math.min(h, lerpN(-2.8, h, sstepN(d, RIVER_HW * 0.5, RIVER_HW + 10))); }   // the river on its levees
  for (const C of CANALS) if (C.near(x, z, 30)) { const d = C.d(x, z); if (d < 26) { h += 0.5 * (1 - sstepN(d, 3, 22)) * sstepN(d, 2.4, 4.5); if (d < 4) h = Math.min(h, lerpN(-0.9, h, sstepN(d, 1.5, 4))); } }
  for (const f of EXTRA_H) { const e = f(x, z); if (e > h) h = e; }   // built earth: the builders' ramp
  if (FLATS.length && x > FLAT_BB[0] && x < FLAT_BB[1] && z > FLAT_BB[2] && z < FLAT_BB[3]) for (const R of FLATS) { const dx = x - R.x, dz = z - R.z; if (dx * dx + dz * dz > R.r2) continue; const lx = dx * R.c - dz * R.s, lz = dx * R.s + dz * R.c; if (Math.abs(lx) < R.hw && Math.abs(lz) < R.hd) h = R.exact ? lerpN(h, R.y, Math.min(1, (R.hw - Math.abs(lx)) / 3, (R.hd - Math.abs(lz)) / 3)) : Math.min(h, R.y); }
  return h; }
const FLAT_BB = [1e9, -1e9, 1e9, -1e9], FLATS = [], flatUnder = (F, w, d, y, exact = false) => { const r = Math.hypot(w, d) / 2 + 2; FLAT_BB[0] = Math.min(FLAT_BB[0], F.x - r); FLAT_BB[1] = Math.max(FLAT_BB[1], F.x + r); FLAT_BB[2] = Math.min(FLAT_BB[2], F.z - r); FLAT_BB[3] = Math.max(FLAT_BB[3], F.z + r); return FLATS.push({ x: F.x, z: F.z, c: F.c, s: F.s, hw: w / 2, hd: d / 2, y, exact, r2: (w * w + d * d) / 4 + 4 }); };
const EXTRA_H = [], SOLID_H = [];   // EXTRA_H: built earth, drawn as ground; SOLID_H: masonry drawn by its own geometry, felt underfoot but not drawn
const groundH = (x, z) => { let h = baseH(x, z); for (const f of SOLID_H) { const e = f(x, z); if (e > h) h = e; } return h; };
const nearWater = (x, z, m) => RIVER.d(x, z) < RIVER_HW + m || CANALS.some(C => C.near(x, z, m) && C.d(x, z) < 4 + m);

// ---------- the land-use raster: 2.5 m cells, for ground colour, placing things, and the map ----------
// 0 open, 1 path, 2 building, 3 yard, 4 temple precinct, 5 field, 6 steppe grazing, 7 wall, 8 garden, 9 palm grove, 10 cemetery, 11 brick yard, 12 threshing floor
const RX0 = -5000, RZ0 = -5000, RC = 2.5, RW = 4000, RH = 4000, RAS = new Uint8Array(RW * RH), CROP = new Uint8Array(RW * RH);
const rIdx = (x, z) => { const i = Math.floor((x - RX0) / RC), j = Math.floor((z - RZ0) / RC); return i < 0 || j < 0 || i >= RW || j >= RH ? -1 : j * RW + i; };
const rGet = (x, z) => { const k = rIdx(x, z); return k < 0 ? 0 : RAS[k]; };
function rRect(x, z, w, d, ry, v, test, crop) { const c = Math.cos(ry), s = Math.sin(ry), R = Math.hypot(w, d) / 2 + RC;
  for (let zz = z - R; zz <= z + R; zz += RC) for (let xx = x - R; xx <= x + R; xx += RC) { const dx = xx - x, dz = zz - z, lx = dx * c - dz * s, lz = dx * s + dz * c;
    if (Math.abs(lx) > w / 2 || Math.abs(lz) > d / 2) continue; const k = rIdx(xx, zz); if (k < 0) { if (test) return false; continue; }
    if (test) { if (RAS[k] !== 0 && RAS[k] !== 3 && RAS[k] !== 6) return false; } else if (v !== 3 || RAS[k] === 0) { RAS[k] = v; if (crop !== undefined) CROP[k] = crop; } }
  return true; }
function rLine(L, w, v) { for (const [ax, az, bx, bz] of L.S) { const len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / 1.5);
  for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; for (let u = -w / 2; u <= w / 2; u += 1.5) for (let q = -w / 2; q <= w / 2; q += 1.5) { const kk = rIdx(x + u, z + q); if (kk >= 0 && u * u + q * q <= w * w / 4) RAS[kk] = v; } } } }

// ---------- sky, sun and haze ----------
// A day in spring, at the barley harvest (in southern Mesopotamia barley ripens in April-May): latitude 30.8 N, the sun's declination
// about +14 degrees; it rises about 5:30 and sets about 18:40, and stands 73 degrees high at noon. Hot by midday; a dusty haze.
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { up: { value: new THREE.Color() }, hor: { value: new THREE.Color() } },
  vertexShader: "varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
  fragmentShader: "uniform vec3 up, hor; varying vec3 vp; void main(){ float y = max(vp.y, 0.0); gl_FragColor = vec4(mix(hor, up, pow(y, 0.42)), 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" });
const sky = new THREE.Mesh(new THREE.SphereGeometry(30000, 32, 16), skyMat); sky.renderOrder = -1; scene.add(sky);
scene.fog = new THREE.FogExp2(0xd8d0c0, IS_HEADSET ? 0.00034 : 0.00024);
const sun = new THREE.DirectionalLight(0xfff0d8, 1.6); scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xd4dce4, 0x6a5a44, 1.1); scene.add(hemi);
const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(260, 24), new THREE.MeshBasicMaterial({ color: 0xfff4d8, fog: false, toneMapped: false })); scene.add(sunDisc);
function sunAt(hour) { const lat = 30.8 * Math.PI / 180, dec = 14.0 * Math.PI / 180, H = (hour - 12) * 15 * Math.PI / 180;
  const el = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H)), az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(lat) - Math.tan(dec) * Math.cos(lat));
  return { el, dir: V3(Math.sin(az) * Math.cos(el) * -1, Math.sin(el), Math.cos(az) * Math.cos(el)).normalize() }; }
// water: the river silty, the lagoon clearer and greener, reflecting the sky
const SKY_ENV = tex(256, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#9ab8d8"); gr.addColorStop(0.47, "#dcdcd4"); gr.addColorStop(0.53, "#7a7262"); gr.addColorStop(1, "#4a4438"); g.fillStyle = gr; g.fillRect(0, 0, w, h); }); SKY_ENV.mapping = THREE.EquirectangularReflectionMapping; SKY_ENV.wrapS = SKY_ENV.wrapT = THREE.ClampToEdgeWrapping; SKY_ENV.repeat.set(1, 1);
const water = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: 0x5a6250, roughness: 0.14, metalness: 0.0, envMap: SKY_ENV, envMapIntensity: 0.5, map: tex(256, 256, speckle("#ffffff", 1500, ["#d8d8c8", "#ffffff", "#c4c8b8"], 7, 1.2), [3000, 3000]) }));
water.position.y = WATER; scene.add(water);

// ---------- the ground: nested grids, each twice as coarse as the last, that follow you ----------

const GN = IS_HEADSET ? 96 : 128, NLV = IS_HEADSET ? 7 : 8, CELL0 = 1;
// the ground's surface: fine river silt, a little mottled, with clods, small cracks, bits of straw and grass; it is multiplied by the
// land's colour (green where grass grows, tan on the lanes), so it is drawn close to white
const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97,
  map: tex(512, 512, (g, w, h) => { g.fillStyle = "#e6e0d4"; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 160; k++) { g.fillStyle = `rgba(${rnd() < 0.5 ? "190,178,158" : "250,246,236"},${0.12 + rnd() * 0.12})`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 14 + rnd() * 50, 10 + rnd() * 36, rnd() * 3, 0, 6.283); g.fill(); }
    for (let k = 0; k < 2600; k++) { const r = 0.6 + rnd() * 2.2, x = rnd() * w, y = rnd() * h; g.fillStyle = `rgba(150,136,112,${0.25 + rnd() * 0.3})`; g.beginPath(); g.ellipse(x, y, r, r * 0.8, rnd() * 3, 0, 6.283); g.fill(); g.fillStyle = "rgba(255,252,244,.35)"; g.beginPath(); g.ellipse(x - r * 0.3, y - r * 0.3, r * 0.5, r * 0.4, 0, 0, 6.283); g.fill(); }
    g.strokeStyle = "rgba(120,104,82,.3)"; g.lineWidth = 0.8; for (let k = 0; k < 40; k++) { let x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); for (let q = 0; q < 5; q++) { x += (rnd() - 0.5) * 22; y += (rnd() - 0.5) * 22; g.lineTo(x, y); } g.stroke(); }
    for (let k = 0; k < 220; k++) { g.strokeStyle = rnd() < 0.6 ? "rgba(196,170,110,.55)" : "rgba(110,130,70,.4)"; g.lineWidth = 0.8 + rnd() * 0.6; const x = rnd() * w, y = rnd() * h, a = rnd() * 6.283, L = 4 + rnd() * 10; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); } }) });
const LEVELS = [];
for (let k = 0; k < NLV; k++) { const n = GN + 1, geo = new THREE.BufferGeometry(), idx = new Uint16Array(GN * GN * 6); let o = 0;
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.set([a, c, b, b, c, d], o); o += 6; }
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * n * 3), 3)); geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * n * 3), 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n * n * 2), 2)); geo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(n * n * 3), 3));
  const mesh = new THREE.Mesh(geo, groundMat); mesh.frustumCulled = false; scene.add(mesh);
  LEVELS.push({ c: CELL0 * 2 ** k, ox: NaN, oz: NaN, H: new Float32Array(n * n), C: new Float32Array(n * n * 3), geo, mesh, dirty: true }); }
const _gc = new THREE.Color(), _c1 = new THREE.Color(); let GC_CELL = 1;   // the ground cell being coloured: fine patterns fade where cells are too coarse to show them
function levelRecentre(L, cx, cz) { const c = L.c, n = GN + 1, step = 2 * c, ox = Math.round(cx / step) * step, oz = Math.round(cz / step) * step;
  if (ox === L.ox && oz === L.oz) return false;
  const H2 = new Float32Array(n * n), C2 = new Float32Array(n * n * 3), had = !isNaN(L.ox), di = had ? Math.round((ox - L.ox) / c) : 0, dj = had ? Math.round((oz - L.oz) / c) : 0;
  for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) { const k = j * n + i, si = i + di, sj = j + dj;
    if (had && si >= 0 && si <= GN && sj >= 0 && sj <= GN) { const q = sj * n + si; H2[k] = L.H[q]; C2[3 * k] = L.C[3 * q]; C2[3 * k + 1] = L.C[3 * q + 1]; C2[3 * k + 2] = L.C[3 * q + 2]; continue; }
    const x = ox + (i - GN / 2) * c, z = oz + (j - GN / 2) * c, h = baseH(x, z); H2[k] = h; GC_CELL = c; groundColor(x, z, h, _gc); C2[3 * k] = _gc.r; C2[3 * k + 1] = _gc.g; C2[3 * k + 2] = _gc.b; }
  L.H = H2; L.C = C2; L.ox = ox; L.oz = oz; L.dirty = true; return true; }
function levelWrite(L, F) { const c = L.c, n = GN + 1, p = L.geo.attributes.position.array, uv = L.geo.attributes.uv.array, half = F ? GN / 2 * F.c - c * 1.01 : 0;
  for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) { const k = j * n + i, x = L.ox + (i - GN / 2) * c, z = L.oz + (j - GN / 2) * c;
    const ex = F ? Math.max(Math.abs(x - F.ox), Math.abs(z - F.oz)) : 1e9, inner = ex < half, edge = !inner && ex < half + c * 0.99;
    p[3 * k] = x; p[3 * k + 1] = inner ? L.H[k] - 60 : edge ? L.H[k] - 0.15 - 0.03 * c : L.H[k]; p[3 * k + 2] = z; uv[2 * k] = x / 4; uv[2 * k + 1] = z / 4; }
  const nr = L.geo.attributes.normal.array, H = L.H;
  for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) { const k = j * n + i, gx = (H[j * n + Math.min(GN, i + 1)] - H[j * n + Math.max(0, i - 1)]) / ((Math.min(GN, i + 1) - Math.max(0, i - 1)) * c),
    gz = (H[Math.min(GN, j + 1) * n + i] - H[Math.max(0, j - 1) * n + i]) / ((Math.min(GN, j + 1) - Math.max(0, j - 1)) * c), l = Math.hypot(gx, 1, gz); nr[3 * k] = -gx / l; nr[3 * k + 1] = 1 / l; nr[3 * k + 2] = -gz / l; }
  L.geo.attributes.color.array.set(L.C);
  for (const a of ["position", "color", "uv", "normal"]) L.geo.attributes[a].needsUpdate = true; L.dirty = false; }
function updateGround(x, z, budget = 3) { const moved = [];
  for (let k = 0; k < NLV; k++) { const L = LEVELS[k]; if (budget > 0 && levelRecentre(L, x, z)) { budget--; moved[k] = true; } }
  for (let k = 0; k < NLV; k++) { const L = LEVELS[k]; if (isNaN(L.ox)) continue; if (L.dirty || moved[k - 1]) levelWrite(L, k ? LEVELS[k - 1] : null); } }

// spring colours: the pale grey-brown alluvium with a flush of green, the desert's sand, the marsh greens and mud, the ripe barley
// (yellow, some already reaped), green flax, the dark ground under the palms, the town's beaten earth and the white-plastered precinct
function groundColor(x, z, h, c) {
  const n1 = fbm(x / 40, z / 40, 3), n2 = fbm(x / 600 + 5, z / 600, 3);
  c.setRGB(0.6 + 0.06 * n2, 0.53 + 0.05 * n1, 0.4 + 0.03 * n1); c.lerp(_c1.setRGB(0.42 + 0.06 * n2, 0.52 + 0.04 * n1, 0.26), clampN((n1 - 0.28) * 2.0, 0.25, 0.8));   // alluvium under a spring flush of grass and weeds
  const ds = desertness(x, z); if (ds > 0) c.lerp(_c1.setRGB(0.82 + 0.05 * n1, 0.72 + 0.05 * n1, 0.54), ds);
  if (LATE && x * x + z * z < 2.9e5) { const m = lateRuin(x, z); if (m > 0.05) c.lerp(_c1.setRGB(0.6 + 0.08 * n1, 0.52 + 0.06 * n1, 0.44), Math.min(0.85, m * 0.6)); }   // ruin mounds: eroded mud brick and sherds
  const mm = marshMask(x, z); if (mm > 0.02) { const rb = h < 0.6, tw = fbm(x / 90 + 2, z / 90 + 9, 2); c.lerp(rb ? _c1.setRGB(0.28 + 0.2 * tw, 0.4 + 0.08 * tw, 0.16 + 0.08 * tw) : _c1.setRGB(0.4 + 0.05 * n1, 0.48 + 0.05 * n1, 0.26), clampN(mm * 2, 0, 0.92)); }   // reed beds, green and tawny; islands grassy
  if (nearWater(x, z, 40) && h > 0.3) c.lerp(_c1.setRGB(0.34, 0.48, 0.22), 0.6);                                                   // greener along the water
  if (h < WATER + 0.4) c.lerp(_c1.setRGB(0.4, 0.36, 0.28), clampN((WATER + 0.4 - h) * 1.5, 0, 0.9));
  const k = rIdx(x, z), r = k < 0 ? 0 : RAS[k];
  if (r === 0 && x * x + z * z < 440 * 440) c.lerp(_c1.setRGB(0.64 + 0.04 * n1, 0.55 + 0.04 * n1, 0.41), 0.82 * (1 - sstepN(Math.hypot(x, z), 380, 440)));   // open ground in the town: trodden bare
  if (r === 1) c.setRGB(0.66 + 0.05 * n1, 0.56 + 0.05 * n1, 0.42);
  else if (r === 2) c.lerp(_c1.setRGB(0.5, 0.42, 0.32), 0.9); else if (r === 3) { c.lerp(_c1.setRGB(0.6 + 0.04 * n1, 0.51, 0.38), 0.75); if (n1 > 0.58) c.lerp(_c1.setRGB(0.44, 0.5, 0.28), 0.5); }
  else if (r === 4) c.setRGB(0.8 + 0.03 * n1, 0.74 + 0.03 * n1, 0.62);
  else if (r === 5) { const cr = CROP[k], row = Math.sin((x + z) * 1.9) > 0.3;
    if (cr === 1) c.setRGB(0.84 + 0.04 * n1 - (row ? 0.05 : 0), 0.72 + 0.04 * n1 - (row ? 0.05 : 0), 0.4); else if (cr === 2) c.setRGB(0.78 + 0.04 * n1, 0.7, 0.5); else if (cr === 3) c.setRGB(0.4, 0.52, 0.44 + (fbm(x / 3, z / 3, 2) > 0.62 ? 0.12 : 0));
    else if (cr === 4) c.setRGB(0.74, 0.64, 0.36); else if (cr === 6) c.setRGB(row ? 0.32 : 0.46, row ? 0.46 : 0.4, row ? 0.22 : 0.3); else c.setRGB(0.6 + 0.04 * n1, 0.55, 0.42); }
  else if (r === 9) c.lerp(_c1.setRGB(0.42 + 0.05 * n1, 0.44 + 0.05 * n1, 0.28), 0.8);
  else if (r === 10) c.lerp(_c1.setRGB(0.72, 0.66, 0.54), 0.7);
  else if (r === 11) { const b = (Math.floor(x / 0.6) + Math.floor(z / 1.2)) % 2; c.setRGB(b ? 0.62 : 0.68, b ? 0.52 : 0.58, b ? 0.4 : 0.44); }
  else if (r === 12) c.setRGB(0.78 + 0.04 * n1, 0.7 + 0.04 * n1, 0.5);
  else if (r === 8) { const row = Math.sin(x * 2.6) > 0.2; c.setRGB(row ? 0.34 : 0.46, row ? 0.46 : 0.38, row ? 0.22 : 0.28); }
  return c.convertSRGBToLinear(); }   // the colours above are written as sRGB; the vertex colours are linear

// markers (defined here so that everything can use them)
const MARKS = [];
const mark = (name, x, z, tag, text, o = {}) => { const m = { name, x, z, tag, text, y: o.y, r: o.r || 25, range: o.range || 700, big: !!o.big, follow: o.follow, hidden: !!o.hidden }; MARKS.push(m); return m; };

// ---------- buildings as real geometry, merged by area ----------
const GT = (w, h, draw, metres) => { const t = tex(w, h, draw); t.repeat.set(1 / metres, 1 / metres); return t; };
const G_TEX = {
  // walls of sun-dried mud brick, plastered with mud and chopped straw, smoothed by hand: 2 m square
  mud: GT(512, 512, (g, w, h) => { g.fillStyle = "#b49470"; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 70; k++) { const x = rnd() * w, y = rnd() * h, r = 30 + rnd() * 90, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rnd() < 0.5 ? "rgba(206,182,146,.35)" : "rgba(150,122,90,.3)"); gr.addColorStop(1, "rgba(180,148,112,0)"); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    g.lineWidth = 1.2; for (let k = 0; k < 60; k++) { const x = rnd() * w, y = rnd() * h, r = 20 + rnd() * 50, a = rnd() * 6.28; g.strokeStyle = "rgba(214,192,156,.18)"; g.beginPath(); g.arc(x, y, r, a, a + 0.8 + rnd()); g.stroke(); }
    for (let k = 0; k < 700; k++) { g.strokeStyle = rnd() < 0.7 ? "rgba(222,198,140,.55)" : "rgba(120,96,62,.4)"; g.lineWidth = 0.8 + rnd() * 0.7; const x = rnd() * w, y = rnd() * h, a = rnd() * 6.283, L = 3 + rnd() * 9; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); }
    g.strokeStyle = "rgba(96,74,50,.35)"; g.lineWidth = 0.7; for (let k = 0; k < 14; k++) { let x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); for (let q = 0; q < 6; q++) { x += (rnd() - 0.5) * 26; y += 4 + rnd() * 12; g.lineTo(x, y); } g.stroke(); }
    const foot = g.createLinearGradient(0, h - 60, 0, h); foot.addColorStop(0, "rgba(96,72,48,0)"); foot.addColorStop(1, "rgba(96,72,48,.4)"); g.fillStyle = foot; g.fillRect(0, h - 60, w, 60); }, 2),
  // the walls of Ubaid houses: mould-made mud bricks about 50 x 25 x 8 cm, courses of headers and stretchers (Tell Abada III; Eridu Hut
  // Sounding, 41-49 x 18-26 x 6-10 cm), under a mud plaster smoothed by hand and worn through in places by wind and rain: 2 m square
  ubaid: GT(512, 512, (g, w, h) => { const bc = document.createElement("canvas"); bc.width = w; bc.height = h; const b = bc.getContext("2d"), CH = 25.6;
    b.fillStyle = "#6e5a42"; b.fillRect(0, 0, w, h); for (let r = 0; r < 20; r++) { const L = r % 2 ? 64 : 128, off = (r % 4) * L / 4; for (let x = -L + off; x < w; x += L) { b.fillStyle = ["#9c8464", "#a48c6a", "#94805f", "#aa9270", "#8e7a5a"][(rnd() * 5) | 0]; b.fillRect(x + 2, r * CH + 2, L - 4, CH - 4); } }
    g.fillStyle = "#b09a78"; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 80; k++) { const x = rnd() * w, y = rnd() * h, r = 30 + rnd() * 90, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rnd() < 0.5 ? "rgba(200,182,150,.35)" : "rgba(140,118,90,.3)"); gr.addColorStop(1, "rgba(176,154,120,0)"); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    g.lineWidth = 1.2; for (let k = 0; k < 60; k++) { const x = rnd() * w, y = rnd() * h, r = 20 + rnd() * 50, a = rnd() * 6.28; g.strokeStyle = "rgba(212,194,160,.2)"; g.beginPath(); g.arc(x, y, r, a, a + 0.8 + rnd()); g.stroke(); }   // the sweep of the hand
    for (let k = 0; k < 40; k++) { const x = rnd() * w, y0 = rnd() * h, L = 60 + rnd() * 260, wd = 2 + rnd() * 7, gr = g.createLinearGradient(0, y0, 0, y0 + L); gr.addColorStop(0, "rgba(120,98,72,.28)"); gr.addColorStop(1, "rgba(120,98,72,0)"); g.fillStyle = gr; g.fillRect(x, y0, wd, L); }   // rain runs
    for (let k = 0; k < 5; k++) { const cx = rnd() * w, cy = rnd() * h, rx = 50 + rnd() * 90, ry = 30 + rnd() * 50;   // where the plaster has fallen away, the bricks
      for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { g.save(); g.beginPath(); for (let q = 0; q <= 14; q++) { const a = q / 14 * 6.283, f = 0.75 + 0.35 * Math.sin(a * 3 + k); g.lineTo(cx + dx + Math.cos(a) * rx * f, cy + dy + Math.sin(a) * ry * f); } g.closePath(); g.clip(); g.globalAlpha = 0.45; g.drawImage(bc, 0, 0); g.restore();
        g.strokeStyle = "rgba(208,190,156,.25)"; g.lineWidth = 1.5; g.beginPath(); for (let q = 0; q <= 14; q++) { const a = q / 14 * 6.283, f = 0.75 + 0.35 * Math.sin(a * 3 + k); g.lineTo(cx + dx + Math.cos(a) * rx * f, cy + dy + Math.sin(a) * ry * f); } g.stroke(); } }
    for (let k = 0; k < 800; k++) { g.strokeStyle = rnd() < 0.7 ? "rgba(220,198,140,.5)" : "rgba(110,90,60,.4)"; g.lineWidth = 0.8 + rnd() * 0.7; const x = rnd() * w, y = rnd() * h, a = rnd() * 6.283, L = 3 + rnd() * 9; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); }   // chopped straw in the plaster
    g.strokeStyle = "rgba(90,70,48,.35)"; g.lineWidth = 0.8; for (let k = 0; k < 16; k++) { let x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); for (let q = 0; q < 6; q++) { x += (rnd() - 0.5) * 26; y += 4 + rnd() * 12; g.lineTo(x, y); } g.stroke(); } }, 2),
  // the temple's walls: mud brick laid in courses, under a pale plaster
  brick: GT(256, 256, (g, w, h) => { g.fillStyle = "#c8ae88"; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? -16 : 0; x < w; x += 32) { g.fillStyle = ["#c6ac86", "#c0a680", "#ccb28c", "#bea47e"][(rnd() * 4) | 0]; g.fillRect(x + 1, y + 1, 30, 14); }
    // the plaster over the bricks: mud and straw, thicker in places so the courses show only faintly
    for (let k = 0; k < 60; k++) { const x = rnd() * w, y = rnd() * h, r = 20 + rnd() * 60, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, "rgba(206,186,150,.55)"); gr.addColorStop(1, "rgba(206,186,150,0)"); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    for (let k = 0; k < 300; k++) { g.strokeStyle = "rgba(224,204,150,.45)"; g.lineWidth = 0.8; const x = rnd() * w, y = rnd() * h, a = rnd() * 6.283; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6); g.stroke(); } }, 2),
  // reed matting over the huts' arches; reed bundles
  reedmat: GT(256, 256, (g, w, h) => { g.fillStyle = "#a89262"; g.fillRect(0, 0, w, h);   // split reeds woven in a checker of 2-over-2 strips, as Marsh Arab mats still are
    for (let by = 0; by < h; by += 32) for (let bx = 0; bx < w; bx += 32) { const hor = ((bx + by) / 32) % 2 === 0; for (let k = 0; k < 8; k++) { const sh = ["#b8a272", "#a68e5c", "#b09a68", "#9c8656"][(rnd() * 4) | 0]; g.fillStyle = sh; if (hor) g.fillRect(bx, by + k * 4, 32, 3.2); else g.fillRect(bx + k * 4, by, 3.2, 32); }
      g.fillStyle = "rgba(60,44,24,.18)"; if (hor) g.fillRect(bx, by, 1, 32); else g.fillRect(bx, by, 32, 1); }
    for (let k = 0; k < 500; k++) { g.fillStyle = "rgba(70,52,28,.12)"; g.fillRect(rnd() * w, rnd() * h, 1, 3 + rnd() * 6); } }, 1.0),
  reed: GT(128, 256, (g, w, h) => { g.fillStyle = "#a8925e"; g.fillRect(0, 0, w, h); for (let k = 0; k < 400; k++) { g.strokeStyle = ["#c0aa74", "#8a7444", "#b49c66", "#9a844e"][(rnd() * 4) | 0]; g.lineWidth = 1 + rnd() * 1.5; const x = rnd() * w; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (rnd() - 0.5) * 3, h); g.stroke(); }
    for (let y = 20; y < h; y += 60) { g.fillStyle = "rgba(60,40,20,.5)"; g.fillRect(0, y, w, 4); } }, 1),
  palm: GT(128, 128, (g, w, h) => { g.fillStyle = "#6a5a44"; g.fillRect(0, 0, w, h); for (let k = 0; k < 160; k++) { g.fillStyle = ["rgba(110,92,66,.5)", "rgba(40,30,20,.5)"][k % 2]; g.fillRect(rnd() * w, 0, 1 + rnd() * 2, h); } }, 1),
  plank: GT(256, 256, (g, w, h) => { g.fillStyle = "#7a6a58"; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 32) { g.fillStyle = ["#8a7a66", "#76665a", "#948472"][(x / 32) % 3]; g.fillRect(x + 1, 0, 30, h); } }, 2),
  dark: GT(16, 16, (g, w, h) => { g.fillStyle = "#1a140e"; g.fillRect(0, 0, w, h); }, 1) };
const G_MAT = {}; for (const k in G_TEX) G_MAT[k] = new THREE.MeshStandardMaterial({ map: G_TEX[k], vertexColors: true, roughness: 0.95 });
G_MAT.reedmat.side = THREE.DoubleSide; G_MAT.lod = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
const GCOL = new Map(), GCHUNK = 500;
function gcol(key) { if (!GCOL.has(key)) GCOL.set(key, { pos: [], nor: [], uv: [], col: [], mat: key.split("|")[1] }); return GCOL.get(key); }
// a frame: where a building stands; local x across, z along its length, y up from its base
const FR = (x, z, ry, gy, chunkKey) => ({ x, z, gy, c: Math.cos(ry), s: Math.sin(ry), key: chunkKey ?? `${Math.floor(x / GCHUNK)},${Math.floor(z / GCHUNK)}` });
const _gp = [0, 0, 0];
function gw(F, lx, ly, lz) { return [F.x + lx * F.c + lz * F.s, F.gy + ly, F.z - lx * F.s + lz * F.c]; }
let GTINT = [1, 1, 1];
// a polygon of 3 or 4 local points, uvs given; if `out` (a local direction) is given, the winding is turned to face it
function gpoly(F, mat, P, UV, out) { const C = gcol(F.key + "|" + mat), W = P.map(p => gw(F, ...p));
  const ax = W[1][0] - W[0][0], ay = W[1][1] - W[0][1], az = W[1][2] - W[0][2], bx = W[2][0] - W[0][0], by = W[2][1] - W[0][1], bz = W[2][2] - W[0][2];
  let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
  if (out) { const ox = out[0] * F.c + out[2] * F.s, oy = out[1], oz = -out[0] * F.s + out[2] * F.c; if (nx * ox + ny * oy + nz * oz < 0) { W.reverse(); UV = UV.slice().reverse(); nx = -nx; ny = -ny; nz = -nz; } }
  const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
  const idx = W.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2];
  for (const i of idx) { C.pos.push(...W[i]); C.nor.push(nx, ny, nz); C.uv.push(...UV[i]); C.col.push(...GTINT); } }
// an axis-aligned box in the frame, centre (cx, cy, cz), sizes; skip faces with skip = "b" bottom, "t" top
function gbox(F, mat, cx, cy, cz, sx, sy, sz, skip = "b") { const hx = sx / 2, hy = sy / 2, hz = sz / 2;
  const f = (n, P, U) => gpoly(F, mat, P, U, n);
  f([1, 0, 0], [[cx + hx, cy - hy, cz + hz], [cx + hx, cy - hy, cz - hz], [cx + hx, cy + hy, cz - hz], [cx + hx, cy + hy, cz + hz]], [[0, cy - hy], [sz, cy - hy], [sz, cy + hy], [0, cy + hy]]);
  f([-1, 0, 0], [[cx - hx, cy - hy, cz - hz], [cx - hx, cy - hy, cz + hz], [cx - hx, cy + hy, cz + hz], [cx - hx, cy + hy, cz - hz]], [[0, cy - hy], [sz, cy - hy], [sz, cy + hy], [0, cy + hy]]);
  f([0, 0, 1], [[cx - hx, cy - hy, cz + hz], [cx + hx, cy - hy, cz + hz], [cx + hx, cy + hy, cz + hz], [cx - hx, cy + hy, cz + hz]], [[0, cy - hy], [sx, cy - hy], [sx, cy + hy], [0, cy + hy]]);
  f([0, 0, -1], [[cx + hx, cy - hy, cz - hz], [cx - hx, cy - hy, cz - hz], [cx - hx, cy + hy, cz - hz], [cx + hx, cy + hy, cz - hz]], [[0, cy - hy], [sx, cy - hy], [sx, cy + hy], [0, cy + hy]]);
  if (!skip.includes("t")) f([0, 1, 0], [[cx - hx, cy + hy, cz + hz], [cx + hx, cy + hy, cz + hz], [cx + hx, cy + hy, cz - hz], [cx - hx, cy + hy, cz - hz]], [[0, 0], [sx, 0], [sx, sz], [0, sz]]);
  if (!skip.includes("b")) f([0, -1, 0], [[cx - hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz + hz], [cx - hx, cy - hy, cz + hz]], [[0, 0], [sx, 0], [sx, sz], [0, sz]]); }
// a round-headed opening (dark), facing `out`, centred at (cx, cz) on a wall, sill at y0, width w, height h to the top of the arch
function garch(F, mat, cx, y0, cz, w, h, out) { const r = w / 2, ys = y0 + h - r, N = 6, along = out[0] ? [0, 0, 1] : [1, 0, 0], P = (u, y) => [cx + along[0] * u + out[0] * 0.03, y, cz + along[2] * u + out[2] * 0.03];
  gpoly(F, mat, [P(-r, y0), P(r, y0), P(r, ys), P(-r, ys)], [[0, 0], [1, 0], [1, 1], [0, 1]], out);
  for (let k = 0; k < N; k++) { const a0 = Math.PI * k / N, a1 = Math.PI * (k + 1) / N; gpoly(F, mat, [P(0, ys), P(r * Math.cos(a0), ys + r * Math.sin(a0)), P(r * Math.cos(a1), ys + r * Math.sin(a1))], [[0, 0], [1, 0], [1, 1]], out); } }
// a thatched or shingled roof with real thickness: gabled (ridge along z) or hipped; eaves overhang e, verge overhang g
function groof(F, mat, w, d, wh, rh, o = {}) { const t = o.t ?? (mat === "thatch" ? 0.38 : 0.16), e = o.e ?? (mat === "thatch" ? 0.5 : 0.35), g = o.g ?? 0.3, k = rh / (w / 2), W2 = w / 2 + e, ye = wh - e * k, yr = wh + rh, tv = t * Math.hypot(1, k), under = o.under || mat;
  const sl = Math.hypot(W2, yr - ye);
  if (!o.hip) { const L = d / 2 + g;
    for (const sx of [-1, 1]) { const A = [sx * W2, ye + tv, -L], B = [sx * W2, ye + tv, L], C = [0, yr + tv, L], D = [0, yr + tv, -L], uv = [[0, 0], [2 * L, 0], [2 * L, sl], [0, sl]];
      gpoly(F, mat, [A, B, C, D], uv, [sx, 1, 0]);
      gpoly(F, under, [[sx * W2, ye, -L], [sx * W2, ye, L], [0, yr, L], [0, yr, -L]], uv, [-sx * 0.3, -1, 0]);
      gpoly(F, mat, [[sx * W2, ye, -L], [sx * W2, ye, L], B, A], [[0, 0], [2 * L, 0], [2 * L, t], [0, t]], [sx, 0, 0]);
      for (const sz of [-1, 1]) gpoly(F, mat, [[sx * W2, ye, sz * L], [0, yr, sz * L], [0, yr + tv, sz * L], [sx * W2, ye + tv, sz * L]], [[0, 0], [sl, 0], [sl, t], [0, t]], [0, 0, sz]); }
    if (mat === "thatch") for (let q = 0; q < 6; q++) { const a0 = Math.PI * q / 6, a1 = Math.PI * (q + 1) / 6, r = 0.3, y0 = yr + tv - 0.12; gpoly(F, "thatch", [[r * Math.cos(a0), y0 + r * Math.sin(a0) * 0.8, -L - 0.05], [r * Math.cos(a0), y0 + r * Math.sin(a0) * 0.8, L + 0.05], [r * Math.cos(a1), y0 + r * Math.sin(a1) * 0.8, L + 0.05], [r * Math.cos(a1), y0 + r * Math.sin(a1) * 0.8, -L - 0.05]], [[0, 0], [2 * L, 0], [2 * L, 0.3], [0, 0.3]], [Math.cos((a0 + a1) / 2), Math.sin((a0 + a1) / 2), 0]); }
    else gbox(F, "oak", 0, yr + tv + 0.04, 0, 0.22, 0.12, 2 * L + 0.1); }
  else { const Le = d / 2 + e, Rz = Math.max(0.25, d / 2 - w / 2), slz = Math.hypot(Le - Rz, yr - ye);
    for (const sx of [-1, 1]) { gpoly(F, mat, [[sx * W2, ye + tv, -Le], [sx * W2, ye + tv, Le], [0, yr + tv, Rz], [0, yr + tv, -Rz]], [[0, 0], [2 * Le, 0], [Le + Rz, sl], [Le - Rz, sl]], [sx, 1, 0]);
      gpoly(F, under, [[sx * W2, ye, -Le], [sx * W2, ye, Le], [0, yr, Rz], [0, yr, -Rz]], [[0, 0], [2 * Le, 0], [Le + Rz, sl], [Le - Rz, sl]], [-sx * 0.3, -1, 0]);
      gpoly(F, mat, [[sx * W2, ye, -Le], [sx * W2, ye, Le], [sx * W2, ye + tv, Le], [sx * W2, ye + tv, -Le]], [[0, 0], [2 * Le, 0], [2 * Le, t], [0, t]], [sx, 0, 0]); }
    for (const sz of [-1, 1]) { gpoly(F, mat, [[-W2, ye + tv, sz * Le], [W2, ye + tv, sz * Le], [0, yr + tv, sz * Rz]], [[0, 0], [2 * W2, 0], [W2, slz]], [0, 1, sz]);
      gpoly(F, under, [[-W2, ye, sz * Le], [W2, ye, sz * Le], [0, yr, sz * Rz]], [[0, 0], [2 * W2, 0], [W2, slz]], [0, -1, -sz * 0.3]);
      gpoly(F, mat, [[-W2, ye, sz * Le], [W2, ye, sz * Le], [W2, ye + tv, sz * Le], [-W2, ye + tv, sz * Le]], [[0, 0], [2 * W2, 0], [2 * W2, t], [0, t]], [0, 0, sz]);
      if (mat === "thatch") { const ys = yr + tv - (yr - ye) * 0.12 / (Le - Rz) * 4, zz = sz * (Rz + 0.48); gpoly(F, "dark", [[-0.3, ys - 0.02, zz], [0.3, ys - 0.02, zz], [0, yr + tv - 0.05, sz * (Rz + 0.05)]], [[0, 0], [1, 0], [0.5, 1]], [0, 1, sz]); }   // a smoke hole near the top of the hip
    }
    if (mat === "thatch") gbox(F, "thatch", 0, yr + tv - 0.05, 0, 0.5, 0.25, 2 * Rz + 0.4); } }
function gFlush(target) { const out = [];
  for (const [key, C] of GCOL) { if (!C.pos.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(C.pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(C.nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(C.uv, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(C.col.map(v => clampN(v, 0, 1.6)), 3)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, G_MAT[C.mat]); m.userData.key = key; (target || scene).add(m); out.push(m); }
  GCOL.clear(); return out; }

// a gabled roof over a 1 x 1 base, 1 tall; the ridge runs along z, the gable ends face +z and -z
function gableGeo() { const v = [-0.5, 0, -0.5, 0.5, 0, -0.5, 0, 1, -0.5, -0.5, 0, 0.5, 0.5, 0, 0.5, 0, 1, 0.5], T = [];
  const P = i => [v[3 * i], v[3 * i + 1], v[3 * i + 2]], tri = (a, b, c, uv) => { T.push([...P(a), ...P(b), ...P(c), uv]); };
  const pos = [], uv = [], add = (a, b, c, ua, ub, uc) => { pos.push(...P(a), ...P(b), ...P(c)); uv.push(...ua, ...ub, ...uc); };
  add(3, 4, 5, [0, 0], [1, 0], [0.5, 0.5]); add(1, 0, 2, [0, 0], [1, 0], [0.5, 0.5]);                                        // gable ends
  add(0, 3, 5, [0, 0], [1, 0], [1, 1]); add(0, 5, 2, [0, 0], [1, 1], [0, 1]); add(4, 1, 2, [0, 0], [1, 0], [1, 1]); add(4, 2, 5, [0, 0], [1, 1], [0, 1]);   // the two slopes
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; }
const GABLE_G = gableGeo(), BOX_G = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), CYL_G = new THREE.CylinderGeometry(0.5, 0.5, 1, 10).translate(0, 0.5, 0), CONE4_G = new THREE.ConeGeometry(0.7071, 1, 4, 1).rotateY(Math.PI / 4).translate(0, 0.5, 0);
const PLANE_G = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
// the kit: lists of [x, y, z, sx, sy, sz, rotY] per part and material, drawn as one instanced mesh each
const KIT = {}; const kit = (key, geo, mat) => KIT[key] || (KIT[key] = { geo, mat, list: [] });
// small things drawn only near you, batched by 250 m square: [name prefix, distance in m]
const KIT_NEAR = [["ptrunk", 1600], ["pcrown", 1600], ["tamarisk", 900], ["jar", 260], ["oven", 350], ["grave", 500], ["brickstack", 500], ["tk:", 260], ["rboat", 1200], ["tfish", 80]];
const kitNear = key => { for (const [p, r] of KIT_NEAR) if (key.startsWith(p)) return r; return 0; };
const put = (key, geo, mat, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) => { if (kitNear(key)) key = key + "@" + lodKey(x, z); kit(key, geo, mat).list.push([x, y, z, sx, sy, sz, ry, rx, rz]); return KIT[key].list.length - 1; };
function buildKit(group) { for (const k in KIT) { const K = KIT[k]; if (!K.list.length || K.im) continue; const im = new THREE.InstancedMesh(K.geo, K.mat, K.list.length), c = new THREE.Color();
  K.list.forEach(([x, y, z, sx, sy, sz, ry, rx, rz], i) => { O3.position.set(x, y, z); O3.rotation.set(rx || 0, ry, rz || 0, "YXZ"); O3.scale.set(sx, sy, sz); O3.updateMatrix(); im.setMatrixAt(i, O3.matrix); c.setHSL(0.08, 0.1 + 0.15 * hash(i, 3), 0.78 + 0.22 * hash(i, 5)); im.setColorAt(i, c); });
  im.frustumCulled = false; K.im = im; group.add(im); } }
function kitHide(key, i) { const K = KIT[key]; if (!K?.im) return; K.im.setMatrixAt(i, ZEROM); K.im.instanceMatrix.needsUpdate = true; }
function kitShow(key, i) { const K = KIT[key]; if (!K?.im) return; const [x, y, z, sx, sy, sz, ry, rx, rz] = K.list[i]; O3.position.set(x, y, z); O3.rotation.set(rx || 0, ry, rz || 0, "YXZ"); O3.scale.set(sx, sy, sz); O3.updateMatrix(); K.im.setMatrixAt(i, O3.matrix); K.im.instanceMatrix.needsUpdate = true; }

const COLL = new Map(), CC = 16;
function solid(x, z, w, d, ry, tag) { const r = { x, z, hw: w / 2, hd: d / 2, c: Math.cos(ry), s: Math.sin(ry), tag, on: true }, R = Math.hypot(w, d) / 2;
  for (let i = Math.floor((x - R) / CC); i <= Math.floor((x + R) / CC); i++) for (let j = Math.floor((z - R) / CC); j <= Math.floor((z + R) / CC); j++) { const k = i * 100003 + j; if (!COLL.has(k)) COLL.set(k, []); COLL.get(k).push(r); }
  return r; }
function pushOut(p, rad = 0.3) { const L = COLL.get(Math.floor(p.x / CC) * 100003 + Math.floor(p.z / CC)); if (!L) return;
  for (const r of L) { if (!r.on || (r.ymax !== undefined && p.y > r.ymax)) continue; const dx = p.x - r.x, dz = p.z - r.z, lx = dx * r.c - dz * r.s, lz = dx * r.s + dz * r.c, ex = r.hw + rad - Math.abs(lx), ez = r.hd + rad - Math.abs(lz);
    if (ex <= 0 || ez <= 0) continue; let nx = lx, nz = lz; if (ex < ez) nx = Math.sign(lx || 1) * (r.hw + rad); else nz = Math.sign(lz || 1) * (r.hd + rad);
    p.x = r.x + nx * r.c + nz * r.s; p.z = r.z - nx * r.s + nz * r.c; } }

const MAT = { wood: M(0x5a4634), dark: M(0x18120c, { roughness: 1, side: THREE.DoubleSide }), mud: new THREE.MeshStandardMaterial({ map: G_TEX.mud, roughness: 1 }), reed: new THREE.MeshStandardMaterial({ map: G_TEX.reed, roughness: 1 }), reedmat: new THREE.MeshStandardMaterial({ map: G_TEX.reedmat, roughness: 1, side: THREE.DoubleSide }),
  clay: M(0xb08a62), pot: M(0xd8c8a4), fired: M(0xc8a87a), bitumen: M(0x1a1612, { roughness: 0.4 }), palm: new THREE.MeshStandardMaterial({ map: G_TEX.palm, roughness: 1 }), cloth: M(0xe0d6c0, { side: THREE.DoubleSide }), fish: M(0x8a9098, { metalness: 0.3, roughness: 0.5 }) };
const LOD_CELL = 250, lodKey = (x, z) => Math.floor(x / LOD_CELL) + "," + Math.floor(z / LOD_CELL);
const putG = (key, geo, mat, x, y, z, sx, sy, sz, ry = 0, rx = 0) => put(key, geo, mat, x, groundH(x, z) + y, z, sx, sy, sz, ry, rx);
const POT_G = new THREE.LatheGeometry([[0, 0], [0.18, 0.02], [0.3, 0.2], [0.32, 0.4], [0.24, 0.62], [0.13, 0.7], [0.15, 0.78], [0, 0.78]].map(([r, y]) => new THREE.Vector2(r, y)), 12);   // a storage jar
const OVEN_G = new THREE.CylinderGeometry(0.42, 0.55, 0.9, 12, 1, true).translate(0, 0.45, 0), BOWL_G = new THREE.SphereGeometry(0.2, 10, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);

// ---------- houses: mud brick and reed ----------
// SOURCES: Ubaid houses excavated at Tell Abada, Kheit Qasim, Tell Madhhur and Tell el-Oueili are of mud brick, "tripartite": a long
// central hall, often T-shaped, with rows of smaller rooms down each side, about 10-20 m long, with a hearth or oven in the hall, flat
// roofs of palm trunks, reeds and mud reached by a stair, and courtyards. At Eridu Safar and Lloyd also found the remains of reed huts
// (the "hut sounding", levels XII-X): walls of upright reeds plastered with clay on both faces, rectangular in plan.
const HOUSES = [];
function addHouse(x, z, w, d, ry, o = {}) { const gy = Math.min(...[[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => groundH(x + Math.cos(ry) * a * w / 2 + Math.sin(ry) * b * d / 2, z - Math.sin(ry) * a * w / 2 + Math.cos(ry) * b * d / 2))) - 0.05, R = seeded((x * 31 + z * 17) | 0);
  const H = { x, z, w, d, ry, gy, kind: o.kind || "house", reed: !!o.reed, court: o.court ?? (LATE && !o.reed), wh: o.wh ?? (o.reed ? (o.flat ? 2.0 + R() * 0.2 : 0) : 2.9 + R() * 0.5), flat: !!o.flat, face: o.face ?? (R() < 0.5 ? 1 : -1), name: o.name, tint: 0.88 + R() * 0.2 };
  const c = Math.cos(ry), s = Math.sin(ry), fx = H.reed ? 0 : H.face * (w / 2 + 0.7), fz = H.reed ? H.face * (d / 2 + 0.7) : 0;
  H.dp = [x + fx * c + fz * s, z - fx * s + fz * c, Math.atan2(fx * c + fz * s, -fx * s + fz * c)];
  if (!H.reed && !H.court) ubaidPlan(H, R);
  H.coll = solid(x, z, w + 0.1, d + 0.1, ry, H); rRect(x, z, w + 1, d + 1, ry, 2); HOUSES.push(H); return H; }
function gMudHouse(H) { const F = FR(H.x, H.z, H.ry, H.gy, "H" + lodKey(H.x, H.z)), w = H.w, d = H.d, wh = H.wh, R = seeded((H.x * 7 + H.z * 13) | 0), t = H.tint;
  GTINT = [t, t * 0.97, t * 0.93]; gbox(F, "mud", 0, wh / 2, 0, w, wh, d); gbox(F, "mud", 0, wh + 0.25, 0, w + 0.1, 0.5, d + 0.1, "b");   // walls and the parapet
  GTINT = [t * 0.95, t * 0.92, t * 0.88]; gbox(F, "mud", 0, wh + 0.06, 0, w - 0.4, 0.1, d - 0.4, "b");   // the roof's mud surface inside the parapet
  GTINT = [0.7, 0.62, 0.5]; for (let k = 1; k < Math.round(d / 0.9); k++) for (const sx of [-1, 1]) gbox(F, "palm", sx * (w / 2 + 0.12), wh - 0.2, -d / 2 + k * 0.9, 0.24, 0.16, 0.16, "");   // the ends of the palm-trunk beams
  GTINT = [1, 1, 1]; const fx = H.face * (w / 2 + 0.03), n = [H.face, 0, 0]; gpoly(F, "dark", [[fx, 0, -0.5], [fx, 0, 0.5], [fx, 1.9, 0.5], [fx, 1.9, -0.5]], [[0, 0], [1, 0], [1, 1], [0, 1]], n);   // the doorway
  for (const sz of [-1, 1]) for (const a of [-0.3, 0.3]) { const z = sz * d / 2 * 0.6 + a; gpoly(F, "dark", [[fx, wh - 0.8, z - 0.12], [fx, wh - 0.8, z + 0.12], [fx, wh - 0.45, z + 0.12], [fx, wh - 0.45, z - 0.12]], [[0, 0], [1, 0], [1, 1], [0, 1]], n); }   // small high windows
  for (const sx of [-1, 1]) for (const z of [-d / 4, d / 4]) gpoly(F, "dark", [[-fx * sx * 0 + sx * (w / 2 + 0.03), wh - 0.8, z - 0.12], [sx * (w / 2 + 0.03), wh - 0.8, z + 0.12], [sx * (w / 2 + 0.03), wh - 0.45, z + 0.12], [sx * (w / 2 + 0.03), wh - 0.45, z - 0.12]], [[0, 0], [1, 0], [1, 1], [0, 1]], [sx, 0, 0]);
  if (R() < 0.45) { GTINT = [0.95, 0.88, 0.72]; const sx = -H.face * w * 0.2; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) gbox(F, "palm", sx + a * 1.2, wh + 0.9, b * 1.4, 0.1, 1.8, 0.1, "b"); gbox(F, "reedmat", sx, wh + 1.85, 0, 2.8, 0.08, 3.2, "");   // a reed shade on the roof, for sleeping in the heat
    GTINT = [1, 1, 1]; }
  GTINT = [t * 0.9, t * 0.86, t * 0.8]; const sz = R() < 0.5 ? 1 : -1; for (let k = 0; k < 6; k++) gbox(F, "mud", H.face * (w / 2 + 0.45), (k + 1) * wh / 12, sz * (d / 2 - 0.8 - k * 0.42), 0.8, (k + 1) * wh / 6, 0.42, "b");   // an outside stair to the roof
  GTINT = [1, 1, 1];
  const L = FR(H.x, H.z, H.ry, H.gy, "L" + lodKey(H.x, H.z)); GTINT = [0.46 * t, 0.38 * t, 0.28 * t]; gbox(L, "lod", 0, (wh + 0.5) / 2, 0, w, wh + 0.5, d); GTINT = [1, 1, 1]; }
// The Ubaid house (about 4500 BC). No whole house of this date has been dug at Eridu itself: Safar and Lloyd found only "parts of
// characteristic 'Ubaid dwelling-houses" of mud brick, and a street running north-east to south-west, the walls on the temple's lines
// (Eridu 1981, 117, 248-56). The houses here follow the ones excavated whole elsewhere: the "tripartite" house, a long central hall
// with rows of small rooms down both sides, the hall often widened into a cross (cruciform) or a T by side arms. Tell Abada II (Jasim
// 2021): ten free-standing houses between streets and open squares, 10-20 m long, the hall 6-11 m by 2-3 m, side rooms down to under
// a metre square, walls about half a metre thick with buttresses on the outside at the wall junctions, doors 80 cm wide on stone
// sockets, benches 30 cm high, roofs of wooden beams, reed matting and mud. Tell Madhhur (Roaf 1984): about 14 x 14 m, a cruciform hall
// about 11 x 4 m with a hearth, paired niches in its end walls, intact windows and doors, two narrow rooms for a stair to the flat roof,
// walls standing 2 m and once over 3.5 m high, a low plastered skirt along the foot of the outer wall, charred palm(?) beams and clay
// with reed impressions from the roof. Raising the hall above the side rooms, lit by high windows, is Roaf's reconstruction, not seen.
const ubaidPlan = (H, R) => { const w = H.w, d = H.d; H.hw = clampN(w * 0.28, 2.9, 4.2); H.a = clampN(d * 0.11, 1.2, 1.9); H.rise = 0.9 + R() * 0.35;
  H.type = w >= 9.5 ? (R() < 0.6 ? "cross" : "arm") : (R() < 0.55 ? "arm" : "plain"); H.butt = R() < 0.55; H.gyp = R() < 0.2; };
const ubaidArm = (H, sx) => H.type === "cross" || (H.type === "arm" && sx === H.face);
// the high windows of the hall, over the side roofs: [side, z]
const ubaidClere = H => { const out = [], D = H.d / 2; for (const sx of [-1, 1]) { const segs = ubaidArm(H, sx) ? [[-D, -H.a], [H.a, D]] : [[-D, D]]; for (const [z0, z1] of segs) { const n = Math.max(1, Math.floor((z1 - z0) / 1.8)); for (let k = 0; k < n; k++) out.push([sx, z0 + (k + 0.5) * (z1 - z0) / n]); } } return out; };
function gUbaidHouse(H) { const F = FR(H.x, H.z, H.ry, H.gy, "H" + lodKey(H.x, H.z)), w = H.w, d = H.d, wh = H.wh, R = seeded((H.x * 7 + H.z * 13) | 0), t = H.tint, hw = H.hw, a = H.a, top = wh + H.rise, W = w / 2, D = d / 2, h2 = hw / 2;
  const tint = k => { GTINT = H.gyp ? [t * k * 1.1, t * k * 1.08, t * k * 1.02] : [t * k, t * k * 0.97, t * k * 0.92]; };
  const wallX = (sx, z0, z1, y0, y1, x = sx * W, m = "ubaid") => gpoly(F, m, [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], [[z0, y0], [z1, y0], [z1, y1], [z0, y1]], [sx, 0, 0]);
  const wallZ = (sz, x0, x1, y0, y1, z = sz * D, m = "ubaid") => gpoly(F, m, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], [0, 0, sz]);
  const roof = (x0, x1, z0, z1, y) => gpoly(F, "mud", [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], [0, 1, 0]);
  const dark = (P, n) => gpoly(F, "dark", P, [[0, 0], [1, 0], [1, 1], [0, 1]], n);
  // the outer walls, the hall and its arms rising above the side rooms
  tint(1); for (const sx of [-1, 1]) { wallX(sx, -D, D, 0, wh); if (ubaidArm(H, sx)) wallX(sx, -a, a, wh, top); }
  for (const sz of [-1, 1]) { wallZ(sz, -W, W, 0, wh); wallZ(sz, -h2, h2, wh, top); }
  tint(0.96); for (const sx of [-1, 1]) { const segs = ubaidArm(H, sx) ? [[-D, -a], [a, D]] : [[-D, D]]; for (const [z0, z1] of segs) wallX(sx, z0, z1, wh, top, sx * h2); if (ubaidArm(H, sx)) for (const sz of [-1, 1]) wallZ(sz, Math.min(sx * h2, sx * W), Math.max(sx * h2, sx * W), wh, top, sz * a); }
  // the flat roofs: mud over reed matting over beams
  tint(0.9); for (const sx of [-1, 1]) { const x0 = Math.min(sx * h2, sx * W), x1 = Math.max(sx * h2, sx * W); if (ubaidArm(H, sx)) { roof(x0, x1, a, D, wh); roof(x0, x1, -D, -a, wh); roof(x0, x1, -a, a, top); } else roof(x0, x1, -D, D, wh); }
  roof(-h2, h2, -D, D, top);
  // a roll of mud along the roof edges, against the rain
  tint(0.86); for (const sx of [-1, 1]) { gbox(F, "mud", sx * (W - 0.1), wh + 0.06, 0, 0.22, 0.12, d, "b"); gbox(F, "mud", sx * (h2 - 0.1), top + 0.06, 0, 0.22, 0.12, d, "b"); } for (const sz of [-1, 1]) { gbox(F, "mud", 0, wh + 0.06, sz * (D - 0.1), w, 0.12, 0.22, "b"); gbox(F, "mud", 0, top + 0.06, sz * (D - 0.1), hw, 0.12, 0.22, "b"); }
  // the ends of the roof beams in the wall faces: across the side rooms, across the hall, along the arms
  GTINT = [0.62, 0.54, 0.42]; for (const sx of [-1, 1]) for (let z = -D + 0.5; z < D - 0.3; z += 0.85) { if (ubaidArm(H, sx) && Math.abs(z) < a + 0.2) continue; gbox(F, "palm", sx * (W + 0.07), wh - 0.18, z, 0.14, 0.15, 0.15, "b"); gbox(F, "palm", sx * (h2 + 0.07), top - 0.18, z, 0.14, 0.15, 0.15, "b"); }
  for (const sx of [-1, 1]) if (ubaidArm(H, sx)) for (let x = h2 + 0.5; x < W - 0.2; x += 0.85) for (const sz of [-1, 1]) gbox(F, "palm", sx * x, top - 0.18, sz * (a + 0.07), 0.15, 0.15, 0.14, "b");
  // the foot of the wall: buttresses at the wall junctions (Tell Abada) or a low plastered skirt (Tell Madhhur); damp and salt at the base
  if (H.butt) { tint(0.97); for (const sx of [-1, 1]) for (let k = 0, n = Math.max(3, Math.round(d / 2.3)); k <= n; k++) { const z = -D + 0.25 + k * (d - 0.5) / n; if (sx === H.face && Math.abs(z) < 0.9) continue; gbox(F, "ubaid", sx * (W + 0.11), wh / 2, z, 0.22, wh, 0.5, "b"); }
    for (const sz of [-1, 1]) for (let k = 1, n = Math.max(2, Math.round(w / 2.3)); k < n; k++) gbox(F, "ubaid", -W + k * w / n, wh / 2, sz * (D + 0.11), 0.5, wh, 0.22, "b"); }
  else { tint(1.04); for (const sx of [-1, 1]) { gbox(F, "mud", sx * (W + 0.06), 0.22, -D / 2 - 0.25, 0.12, 0.44, D - 0.5, "b"); gbox(F, "mud", sx * (W + 0.06), 0.22, D / 2 + 0.25, 0.12, 0.44, D - 0.5, "b"); } for (const sz of [-1, 1]) gbox(F, "mud", 0, 0.22, sz * (D + 0.06), w + 0.24, 0.44, 0.12, "b"); }
  GTINT = [0.72 * t, 0.66 * t, 0.58 * t]; for (const sx of [-1, 1]) wallX(sx, -D, D, 0, 0.35, sx * (W + 0.012)); for (const sz of [-1, 1]) wallZ(sz, -W, W, 0, 0.35, sz * (D + 0.012));
  // the door, 80 cm wide, under a wooden lintel, a stone threshold; small windows high in the side rooms; the hall's high windows
  GTINT = [1, 1, 1]; const fx = H.face * (W + (H.butt ? 0.03 : 0.08)); dark([[fx, 0, -0.42], [fx, 0, 0.42], [fx, 1.8, 0.42], [fx, 1.8, -0.42]], [H.face, 0, 0]);
  GTINT = [0.6, 0.52, 0.4]; gbox(F, "palm", H.face * (W + 0.05), 1.9, 0, 0.18, 0.18, 1.3, "b"); GTINT = [0.72, 0.7, 0.64]; gbox(F, "mud", H.face * (W + 0.22), 0.03, 0, 0.45, 0.06, 1.0, "b");
  GTINT = [1, 1, 1]; for (const sx of [-1, 1]) for (const z of [-D * 0.62, D * 0.62]) { const x = sx * (W + (H.butt ? 0.025 : 0.015)); dark([[x, wh - 0.95, z - 0.18], [x, wh - 0.95, z + 0.18], [x, wh - 0.55, z + 0.18], [x, wh - 0.55, z - 0.18]], [sx, 0, 0]); }
  for (const [sx, z] of ubaidClere(H)) { const x = sx * (h2 + 0.015), y0 = wh + 0.25, y1 = Math.min(top - 0.35, wh + 0.7); dark([[x, y0, z - 0.2], [x, y0, z + 0.2], [x, y1, z + 0.2], [x, y1, z - 0.2]], [sx, 0, 0]); }
  // on the roof: the head of the stair (a hatch), and on some a reed shade for sleeping out in the heat, or dates drying on a mat
  { const sx = -H.face, x = sx * (h2 + (W - h2) / 2), z = D - 1.3; dark([[x - 0.35, wh + 0.012, z - 0.5], [x + 0.35, wh + 0.012, z - 0.5], [x + 0.35, wh + 0.012, z + 0.5], [x - 0.35, wh + 0.012, z + 0.5]], [0, 1, 0]); }
  const rr = R(); if (rr < 0.3) { GTINT = [0.95, 0.88, 0.72]; const sx = H.face, x = sx * (h2 + (W - h2) / 2), bw = Math.min(2.4, W - h2 - 0.6); for (const [p, q] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) gbox(F, "palm", x + p * bw / 2, wh + 0.9, -D / 2 + q * 1.3, 0.09, 1.8, 0.09, "b"); gbox(F, "reedmat", x, wh + 1.82, -D / 2, bw + 0.3, 0.06, 3.0, ""); }
  else if (rr < 0.55) { GTINT = [0.9, 0.84, 0.7]; const sx = H.face, x = sx * (h2 + (W - h2) / 2); gbox(F, "reedmat", x, wh + 0.03, -D / 2, Math.min(2.2, W - h2 - 0.5), 0.03, 2.6, "b"); GTINT = [0.55, 0.3, 0.16]; gbox(F, "mud", x, wh + 0.07, -D / 2, Math.min(1.8, W - h2 - 0.8), 0.05, 2.2, "b"); }
  GTINT = [1, 1, 1];
  const L = FR(H.x, H.z, H.ry, H.gy, "L" + lodKey(H.x, H.z)); GTINT = [0.46 * t, 0.38 * t, 0.28 * t]; gbox(L, "lod", 0, wh / 2, 0, w, wh, d); gbox(L, "lod", 0, top / 2, 0, hw, top, d); GTINT = [1, 1, 1]; }
// the courtyard house of Sumerian towns (excavated at Ur, Nippur, Tell Asmar): rooms round an open court, the outer walls blank but for the
// door, flat roofs over the rooms, the court open to the sky; a vestibule inside the door, a reception room, a kitchen, stores, stairs
function gCourtHouse(H) { const F = FR(H.x, H.z, H.ry, H.gy, "H" + lodKey(H.x, H.z)), w = H.w, d = H.d, wh = H.wh, t = H.tint, th = 0.55, rg = Math.min(3.2, w * 0.3, d * 0.3);
  GTINT = [t, t * 0.97, t * 0.93]; for (const sx of [-1, 1]) gbox(F, "mud", sx * (w / 2 - th / 2), (wh + 0.5) / 2, 0, th, wh + 0.5, d); for (const sz of [-1, 1]) gbox(F, "mud", 0, (wh + 0.5) / 2, sz * (d / 2 - th / 2), w - 2 * th, wh + 0.5, th);   // the outer walls and parapet
  const cw = w - 2 * rg, cd = d - 2 * rg, gp = 0.6, sg = (L, f) => { const a = (L / 2 + gp) / 2, l = L / 2 - gp; for (const q of [-1, 1]) f(q * a, l); f(0, 2 * gp, true); };   // the court's walls, a doorway in the middle of each side
  for (const sx of [-1, 1]) sg(cd + 0.35, (c, l, top) => top ? gbox(F, "mud", sx * cw / 2, (wh + 2.1) / 2, 0, 0.35, wh - 2.1, l) : gbox(F, "mud", sx * cw / 2, wh / 2, c, 0.35, wh, l)); for (const sz of [-1, 1]) sg(cw - 0.35, (c, l, top) => top ? gbox(F, "mud", 0, (wh + 2.1) / 2, sz * cd / 2, l, wh - 2.1, 0.35) : gbox(F, "mud", c, wh / 2, sz * cd / 2, l, wh, 0.35));
  GTINT = [t * 0.93, t * 0.9, t * 0.85]; for (const sx of [-1, 1]) gbox(F, "mud", sx * (w / 2 - rg / 2), wh + 0.05, 0, rg - th, 0.12, d - 2 * th, "b"); for (const sz of [-1, 1]) gbox(F, "mud", 0, wh + 0.05, sz * (d / 2 - rg / 2), cw, 0.12, rg - th, "b");   // roofs over the rooms
  GTINT = [0.7, 0.62, 0.5]; for (let k = 1; k < Math.round(d / 1.0); k++) for (const sx of [-1, 1]) gbox(F, "palm", sx * (w / 2 + 0.08), wh - 0.2, -d / 2 + k * 1.0, 0.18, 0.14, 0.14, "");
  GTINT = [1, 1, 1]; const fx = H.face * (w / 2 + 0.03); gpoly(F, "dark", [[fx, 0, -0.55], [fx, 0, 0.55], [fx, 2.0, 0.55], [fx, 2.0, -0.55]], [[0, 0], [1, 0], [1, 1], [0, 1]], [H.face, 0, 0]);
  GTINT = [0.4, 0.34, 0.28]; gpoly(F, "dark", [[-cw / 2 + 0.2, 0.06, -cd / 2 + 0.2], [cw / 2 - 0.2, 0.06, -cd / 2 + 0.2], [cw / 2 - 0.2, 0.06, cd / 2 - 0.2], [-cw / 2 + 0.2, 0.06, cd / 2 - 0.2]], [[0, 0], [1, 0], [1, 1], [0, 1]], [0, 1, 0]);   // the court's beaten floor
  GTINT = [1, 1, 1]; const L = FR(H.x, H.z, H.ry, H.gy, "L" + lodKey(H.x, H.z)); GTINT = [0.46 * t, 0.38 * t, 0.28 * t]; gbox(L, "lod", 0, (wh + 0.5) / 2, 0, w, wh + 0.5, d); GTINT = [1, 1, 1]; }
// a reed hut of the kind found at Eridu itself, in the lowest levels of the "Hut Sounding" (levels XII-X, a little before this time):
// walls of reeds set upright, plastered with clay on both faces, 10-15 cm thick in all, rectangular in plan (Eridu 1981, 248-56). Their
// height, roof and size are not known: here a flat roof of reed matting and mud on poles, about 2 m up.
function gReedFlat(H) { const F = FR(H.x, H.z, H.ry, H.gy, "H" + lodKey(H.x, H.z)), w = H.w, d = H.d, wh = H.wh, t = H.tint, W = w / 2, D = d / 2;
  GTINT = [t * 0.95, t * 0.92, t * 0.86]; for (const sx of [-1, 1]) gbox(F, "mud", sx * (W - 0.06), wh / 2, 0, 0.12, wh, d); for (const sz of [-1, 1]) gbox(F, "mud", 0, wh / 2, sz * (D - 0.06), w - 0.24, wh, 0.12);
  GTINT = [t * 0.85, t * 0.8, t * 0.66]; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) gbox(F, "reed", a * (W - 0.02), wh / 2 + 0.05, b * (D - 0.02), 0.16, wh + 0.1, 0.16);   // the corner bundles
  for (const sx of [-1, 1]) for (let z = -D + 0.9; z < D - 0.5; z += 0.9) if ((z * 7 + sx) % 3 > 1.6) gbox(F, "reed", sx * (W + 0.005), wh * 0.35, z, 0.02, wh * 0.5, 0.18);   // reeds showing where the clay has fallen off
  GTINT = [t * 0.82, t * 0.76, t * 0.62]; gbox(F, "reedmat", 0, wh + 0.05, 0, w + 0.4, 0.1, d + 0.4, ""); GTINT = [t * 0.88, t * 0.8, t * 0.68]; gbox(F, "mud", 0, wh + 0.14, 0, w + 0.2, 0.08, d + 0.2, "b");   // matting, mud on top
  GTINT = [0.6, 0.52, 0.4]; for (let x = -W + 0.3; x < W; x += 0.7) for (const sz of [-1, 1]) gbox(F, "palm", x, wh - 0.02, sz * (D + 0.12), 0.08, 0.08, 0.3, "");   // the ends of the roof poles
  GTINT = [1, 1, 1]; const fz = H.face * (D + 0.01); gpoly(F, "dark", [[-0.38, 0, fz], [0.38, 0, fz], [0.38, 1.6, fz], [-0.38, 1.6, fz]], [[0, 0], [1, 0], [1, 1], [0, 1]], [0, 0, H.face]);
  const L = FR(H.x, H.z, H.ry, H.gy, "L" + lodKey(H.x, H.z)); GTINT = [0.46 * t, 0.4 * t, 0.3 * t]; gbox(L, "lod", 0, wh / 2, 0, w, wh, d); GTINT = [1, 1, 1]; }
// a reed hut: arches of bundled reeds, covered with mats, the ends closed with a lattice of reeds and a door. No hut like this has been found
// from the Ubaid: arched reed buildings are first seen on carvings and seals of about 3300 BC, and in the marshes today. Here only in the
// fishing camps on the marsh islands, as an analogy.
const reedBundle = (F, x, z, y0, y1, r0, r1) => { for (let k = 0; k < 8; k++) { const a0 = k / 8 * Math.PI * 2, a1 = (k + 1) / 8 * Math.PI * 2, am = (a0 + a1) / 2; gpoly(F, "reed", [[x + Math.cos(a0) * r0, y0, z + Math.sin(a0) * r0], [x + Math.cos(a1) * r0, y0, z + Math.sin(a1) * r0], [x + Math.cos(a1) * r1, y1, z + Math.sin(a1) * r1], [x + Math.cos(a0) * r1, y1, z + Math.sin(a0) * r1]], [[0, 0], [0.3, 0], [0.3, y1 - y0], [0, y1 - y0]], [Math.cos(am), 0, Math.sin(am)]); } };   // a tapering column of bundled reeds
function gReedHut(H) { const F = FR(H.x, H.z, H.ry, H.gy, "H" + lodKey(H.x, H.z)), w = H.w, d = H.d, hh = Math.min(3.4, w * 0.75), N = 10, t = H.tint;
  const arc = a => [Math.cos(a) * w / 2, Math.sin(a) * hh];
  for (let k = 0; k < N; k++) { const a0 = Math.PI * k / N, a1 = Math.PI * (k + 1) / N, [x0, y0] = arc(a0), [x1, y1] = arc(a1), nx = Math.cos((a0 + a1) / 2), ny = Math.sin((a0 + a1) / 2), L = Math.hypot(x1 - x0, y1 - y0);
    GTINT = [t, t * 0.96, t * 0.88]; gpoly(F, "reedmat", [[x0, y0, -d / 2], [x0, y0, d / 2], [x1, y1, d / 2], [x1, y1, -d / 2]], [[0, 0], [d, 0], [d, L], [0, L]], [nx, ny, 0]);
    GTINT = [t * 0.8, t * 0.74, t * 0.6]; for (let q = 0; q <= Math.round(d / 1.2); q++) { const z = -d / 2 + q * d / Math.round(d / 1.2); gpoly(F, "reed", [[x0 * 1.03, y0 * 1.03, z - 0.09], [x0 * 1.03, y0 * 1.03, z + 0.09], [x1 * 1.03, y1 * 1.03, z + 0.09], [x1 * 1.03, y1 * 1.03, z - 0.09]], [[0, 0], [0.2, 0], [0.2, L], [0, L]], [nx, ny, 0]); } }   // the arches, standing proud of the matting
  for (const sz of [-1, 1]) { GTINT = [t * 0.92, t * 0.88, t * 0.78]; for (let k = 0; k < N; k++) { const a0 = Math.PI * k / N, a1 = Math.PI * (k + 1) / N, [x0, y0] = arc(a0), [x1, y1] = arc(a1); gpoly(F, "reed", [[0, 0, sz * d / 2], [x0, y0, sz * d / 2], [x1, y1, sz * d / 2]], [[0.5, 0], [0, 1], [1, 1]], [0, 0, sz]); }
    if (sz === H.face) { GTINT = [1, 1, 1]; gpoly(F, "dark", [[-0.45, 0, sz * (d / 2 + 0.03)], [0.45, 0, sz * (d / 2 + 0.03)], [0.45, 1.7, sz * (d / 2 + 0.03)], [-0.45, 1.7, sz * (d / 2 + 0.03)]], [[0, 0], [1, 0], [1, 1], [0, 1]], [0, 0, sz]); }
    for (const sx of [-1, 1]) { const bx = sx * (w / 2 - 0.12), bz = sz * (d / 2 - 0.05), bh = hh + 0.45; GTINT = [t * 0.8, t * 0.74, t * 0.6]; reedBundle(F, bx, bz, 0, bh, 0.2, 0.09); GTINT = [t * 0.55, t * 0.48, t * 0.36]; for (let q = 1; q <= 5; q++) reedBundle(F, bx, bz, bh * q / 6 - 0.04, bh * q / 6 + 0.04, 0.215 - 0.11 * q / 6 + 0.012, 0.215 - 0.11 * q / 6 + 0.01); } }   // the end bundles of reeds, tapering, bound with cord, the arches springing from them
  GTINT = [1, 1, 1]; const L = FR(H.x, H.z, H.ry, H.gy, "L" + lodKey(H.x, H.z)); GTINT = [0.48 * t, 0.42 * t, 0.28 * t]; gbox(L, "lod", 0, hh * 0.45, 0, w * 0.9, hh * 0.9, d); GTINT = [1, 1, 1]; }
// a courtyard by the house: a low mud wall, a bread oven (tannur), storage jars, a hearth, a goat pen
function yard(H, R) { const c = Math.cos(H.ry), s = Math.sin(H.ry), at = (lx, lz) => [H.x + lx * c + lz * s, H.z - lx * s + lz * c], dep = 7 + R() * 4, fx = H.reed ? 0 : H.face, fz = H.reed ? H.face : 0, ox = fx * (H.w / 2 + dep / 2 + 0.2), oz = fz * (H.d / 2 + dep / 2 + 0.2);
  const [yx, yz] = at(ox, oz), yw = H.reed ? H.w + 3 : dep, yd = H.reed ? dep : H.d + 2; if (!rRect(yx, yz, yw, yd, H.ry, 0, true)) return null; rRect(yx, yz, yw, yd, H.ry, 3);
  if (!H.reed) { const F = FR(yx, yz, H.ry, groundH(yx, yz) - 0.1, "H" + lodKey(yx, yz)); GTINT = [H.tint * 0.95, H.tint * 0.9, H.tint * 0.84]; for (const sz of [-1, 1]) { gbox(F, "mud", 0, 0.75, sz * yd / 2, yw, 1.5, 0.35); solid(...gw(F, 0, 0, sz * yd / 2).filter((_, i) => i !== 1), yw, 0.4, H.ry); }
    gbox(F, "mud", fx * yw / 2, 0.75, -yd / 4 - 0.6, 0.35, 1.5, yd / 2 - 1.2); gbox(F, "mud", fx * yw / 2, 0.75, yd / 4 + 0.6, 0.35, 1.5, yd / 2 - 1.2); GTINT = [1, 1, 1]; }
  const [ox2, oz2] = at(ox + (R() - 0.5) * 2, oz + (R() - 0.5) * 2); put("oven", OVEN_G, MAT.clay, ox2, groundH(ox2, oz2) - 0.05, oz2, 1, 1, 1); OVENS.push([ox2, oz2]);
  for (let k = 0; k < 2 + R() * 3; k++) { const [px, pz] = at(ox + (R() - 0.5) * 3, oz + (R() - 0.5) * 3); put("jar", POT_G, MAT.pot, px, groundH(px, pz) - 0.02, pz, 1, 0.8 + R() * 0.5, 1, R() * 6); }
  YARD_SPOTS.push([yx, yz]); return [yx, yz]; }
const OVENS = [], YARD_SPOTS = [];

// ---------- the temple ----------
// SOURCES: Safar and Lloyd, Eridu (1981): eighteen temples, one over another. The earliest (XVII-XV, about 5300 BC) were single rooms
// about 3 m square with a niche and an offering table; by Temple VII and VI (late Ubaid, about 4500 BC) the plan had become the
// "tripartite" temple of Mesopotamia: a long central hall, an altar or podium at one end and an offering table, with rows of rooms
// along both sides, the outer walls broken by buttresses and recesses, the whole raised on a platform of mud brick reached by a stair,
// its corners toward the cardinal points. Temple VII measured about 26 by 16 m (here 25 by 14). The floors of several temples were
// covered with layers of fish bones and ash: offerings, to the god whom later Sumerians called Enki, lord of the sweet waters. Plan
// and size known; the height, roof and doors are inferred.
const TEMPLE = { x: 0, z: 0, ry: Math.PI / 4, pw: 36, pd: 26, ph: 2.2, w: 14, d: 25, wh: 5.4 };
if (!LATE) { const T0 = TEMPLE, gy0 = groundH(0, 0) - 0.5, top = gy0 + T0.ph, F = FR(0, 0, T0.ry, gy0, "temple"), FT = FR(0, 0, T0.ry, top, "temple"), w = T0.w, d = T0.d, wh = T0.wh, th = 1.0;
  T0.top = top; flatUnder(F, T0.pw, T0.pd, top, true); rRect(0, 0, T0.pw + 30, T0.pd + 30, T0.ry, 4);
  GTINT = [0.96, 0.92, 0.84]; gbox(F, "brick", 0, T0.ph / 2, 0, T0.pw, T0.ph, T0.pd, "b");   // the platform
  for (let k = 0; k < 9; k++) gbox(F, "brick", T0.pw / 2 + 4.5 - k * 0.5, (k + 1) * T0.ph / 18, 0, 0.5, (k + 1) * T0.ph / 9, 5.5, "b");   // the stair, on the south-east side
  // the walls: buttressed outside, with doorways; the central hall, its side rooms
  const wall = (x0, z0, x1, z1, hgt = wh, buttress = false) => { const L = Math.hypot(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, along = x0 === x1, wF = FR(...gw(FT, cx, 0, cz).filter((_, i) => i !== 1), T0.ry, top, "temple");
    GTINT = [0.98, 0.95, 0.88]; gbox(wF, "brick", 0, hgt / 2, 0, along ? th : L, hgt, along ? L : th); const [sx, , sz] = gw(FT, cx, 0, cz); solid(sx, sz, along ? th : L, along ? L : th, T0.ry);
    if (buttress) { const n = Math.floor(L / 1.7); for (let k = 0; k <= n; k++) { const f = -L / 2 + k * L / n, o = (along ? Math.sign(x0) : Math.sign(z0)) * (th / 2 + 0.18); gbox(wF, "brick", along ? o : f, hgt / 2, along ? f : o, along ? 0.36 : 0.62, hgt + 0.1, along ? 0.62 : 0.36); } } };
  const W2 = w / 2, D2 = d / 2, hall = 2.6, door = 1.4;
  // outer walls, with a door in the middle of each long side and one at the hall's end
  for (const sx of [-1, 1]) { wall(sx * W2, -D2, sx * W2, -door / 2, wh, true); wall(sx * W2, door / 2, sx * W2, D2, wh, true); }
  wall(-W2, -D2, -hall / 2 - 0.4, -D2, wh, true); wall(hall / 2 + 0.4, -D2, W2, -D2, wh, true); wall(-W2, D2, W2, D2, wh, true);
  // the hall's side walls (with openings into the side rooms) and the cross walls of the rooms
  for (const sx of [-1, 1]) { const hx = sx * (hall + th / 2); for (const [a, b] of [[-D2 + th / 2, -7], [-5, -1.6], [1.6, 5], [7, D2 - th / 2]]) wall(hx, a, hx, b, wh + 1.2);
    for (const z of [-8, -2.5, 2.5, 8]) wall(sx * (hall + th), z, sx * (W2 - th / 2), z, wh); }
  // the roof: flat over the side rooms; the hall higher, lit by a clerestory (inferred)
  GTINT = [0.9, 0.85, 0.76]; for (const sx of [-1, 1]) gbox(FT, "mud", sx * (hall + (W2 - hall) / 2 + th / 4), wh + 0.15, 0, W2 - hall + th / 2, 0.3, d, ""); gbox(FT, "mud", 0, wh + 1.35, 0, hall * 2 + th * 2, 0.3, d, "");
  // inside: the podium (altar) at the north-west end of the hall, the offering table, fish offerings on the floor
  GTINT = [0.98, 0.95, 0.88]; gbox(FT, "brick", 0, 0.5, D2 - 1.6, 2.2, 1.0, 1.6); gbox(FT, "brick", 0, 0.45, -D2 + 4.5, 1.4, 0.9, 1.0); GTINT = [1, 1, 1]; solid(...gw(FT, 0, 0, D2 - 1.6).filter((_, i) => i !== 1), 2.2, 1.6, T0.ry); solid(...gw(FT, 0, 0, -D2 + 4.5).filter((_, i) => i !== 1), 1.4, 1.0, T0.ry);
  for (let k = 0; k < 40; k++) { const R = seeded(400 + k), [fx, , fz] = gw(FT, (R() - 0.5) * 3.6, 0, -D2 + 3 + R() * 4); put("tfish", new THREE.ConeGeometry(0.06, 0.32, 5).rotateZ(Math.PI / 2), MAT.fish, fx, top + 0.02, fz, 1, 0.5, 1, R() * 6); }
  const [lx, ly, lz] = gw(FT, 0, wh - 0.6, 0); TEMPLE.light = new THREE.PointLight(0xffc890, 0, 22, 1.4); TEMPLE.light.position.set(lx, ly, lz); scene.add(TEMPLE.light);
  TEMPLE.inHall = (x, z) => { const dx = x, dz = z, c = Math.cos(T0.ry), s = Math.sin(T0.ry), lx2 = dx * c - dz * s, lz2 = dx * s + dz * c; return Math.abs(lx2) < W2 && Math.abs(lz2) < D2; };
  GTINT = [1, 1, 1]; }


// ---------- about 2040 BC: the ziggurat and the sacred precinct of Enki ----------
// SOURCES: Safar and Lloyd found, over the eighteen Ubaid and Uruk temples, the ziggurat of the Third Dynasty of Ur: begun by Ur-Nammu
// (about 2110 BC) and rebuilt on a larger plan by Amar-Sin (about 2046-2038 BC), whose bricks are stamped with his name; it seems never
// to have been finished. Eridu was by then above all a holy city, the seat of Enki (Ea), lord of the Abzu, the sweet waters, and of
// wisdom and crafts, in his temple the E-abzu; a buttressed wall enclosed the precinct. The ziggurat's form here follows the better-
// preserved ziggurat of Ur (Woolley): a solid core of mud brick laid with layers of reed matting, a casing of baked brick set in
// bitumen, walls with a slight batter and shallow buttresses, a triple stairway on the north-east face (one stair straight out from the
// front, two along it), a second stage, and a shrine on top. Plan and size approximate; the shrine and the precinct's buildings typical.
if (LATE) {
  G_TEX.bbrick = GT(256, 256, (g, w, h) => { g.fillStyle = "#2a2018"; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 12) for (let x = (y / 12) % 2 ? -14 : 0; x < w; x += 28) { g.fillStyle = ["#9a6a46", "#8a5e3e", "#a8784e", "#7e5438"][(rnd() * 4) | 0]; g.fillRect(x + 1.5, y + 1.5, 25, 9); }   // baked bricks in black bitumen mortar
    for (let y = 72; y < h; y += 96) { g.fillStyle = "rgba(200,170,110,.5)"; g.fillRect(0, y, w, 3); } }, 1.5);   // and, every few courses, a layer of reed matting
  G_MAT.bbrick = new THREE.MeshStandardMaterial({ map: G_TEX.bbrick, vertexColors: true, roughness: 0.9 });
  const Z = { ry: Math.PI / 4, c: Math.cos(Math.PI / 4), s: Math.sin(Math.PI / 4), w1: 46, d1: 62, h1: 11, x2: -3, w2: 26, d2: 38, h2: 6 }, ZB = baseH(0, 0) - 0.3; Z.base = ZB;
  const toL = (x, z) => [x * Z.c - z * Z.s, x * Z.s + z * Z.c];
  // the built ground: the stages, the stairs, and the builders' earth ramp up the south-west face
  SOLID_H.push((x, z) => { const [lx, lz] = toL(x, z), az = Math.abs(lz); let h = -1e9;
    if (Math.abs(lx) < Z.w1 / 2 && az < Z.d1 / 2) h = ZB + Z.h1; if (Math.abs(lx - Z.x2) < Z.w2 / 2 && az < Z.d2 / 2) h = ZB + Z.h1 + Z.h2;
    if (lx >= Z.w1 / 2 - 0.5 && lx < Z.w1 / 2 + 38 && az < 4) h = Math.max(h, ZB + Z.h1 * (Z.w1 / 2 + 38 - lx) / 38);                                  // the central stair
    if (lx >= Z.w1 / 2 - 0.5 && lx < Z.w1 / 2 + 4.5 && az >= 4 && az < Z.d1 / 2) h = Math.max(h, ZB + Z.h1 * clampN((Z.d1 / 2 - az) / (Z.d1 / 2 - 4), 0, 1));   // the two side stairs, along the face
    if (lx > Z.x2 + Z.w2 / 2 - 0.5 && lx < Z.w1 / 2 && az < 3) h = Math.max(h, ZB + Z.h1 + Z.h2 * clampN((Z.w1 / 2 - lx) / (Z.w1 / 2 - Z.x2 - Z.w2 / 2), 0, 1));   // the upper stair
    return h; });
  EXTRA_H.push((x, z) => { const [lx, lz] = toL(x, z); return lx < -Z.w1 / 2 + 0.5 && lx > -Z.w1 / 2 - 46 && lz > 6 && lz < 18 ? ZB + Z.h1 * (lx + Z.w1 / 2 + 46) / 46 : -1e9; });   // the earth ramp
  const F = FR(0, 0, Z.ry, ZB, "zig"), T1 = ZB + Z.h1, F2 = FR(0, 0, Z.ry, T1, "zig");
  const stage = (Fs, cx, w, d, h, casedSides) => { GTINT = [1, 1, 1]; gbox(Fs, "bbrick", cx, h / 2, 0, w, h, d, "b");
    for (const sx of [-1, 1]) for (let k = 0; k <= Math.floor(d / 4); k++) { const z = -d / 2 + k * d / Math.floor(d / 4), side = sx > 0 ? "ne" : "sw"; gbox(Fs, casedSides.includes(side) ? "bbrick" : "mud", cx + sx * (w / 2 + 0.18), h / 2, z, 0.36, h, 1.3, "b"); }
    for (const sz of [-1, 1]) for (let k = 0; k <= Math.floor(w / 4); k++) { const x = cx - w / 2 + k * w / Math.floor(w / 4); gbox(Fs, "bbrick", x, h / 2, sz * (d / 2 + 0.18), 1.3, h, 0.36, "b"); } };
  stage(F, 0, Z.w1, Z.d1, Z.h1, ["ne"]); stage(F2, Z.x2, Z.w2, Z.d2, Z.h2, ["ne", "sw"]);
  GTINT = [1.05, 1.0, 0.95]; gbox(F, "mud", -Z.w1 / 2 - 0.4, Z.h1 / 2, 0, 0.8, Z.h1, Z.d1 - 1, "b");   // the south-west face: the new work, its mud-brick core not yet cased
  // the stairs: steps of baked brick, with parapets
  for (let k = 0; k < 32; k++) { const f = k / 32, x = Z.w1 / 2 + 38 * (1 - f) - 0.6, y = Z.h1 * f; gbox(F, "bbrick", x, y / 2 + 0.17, 0, 1.2, y + 0.34, 8, "b"); }
  for (const sz of [-1, 1]) { for (let k = 0; k < 24; k++) { const f = k / 24, z = sz * (Z.d1 / 2 - (Z.d1 / 2 - 4) * f) - sz * 0.6, y = Z.h1 * f; gbox(F, "bbrick", Z.w1 / 2 + 2.25, y / 2 + 0.2, z, 4.5, y + 0.4, 1.15, "b"); }
    for (let k = 0; k < 16; k++) { const f = (k + 0.5) / 16, x = Z.w1 / 2 + 38 * (1 - f), y = Z.h1 * f + 0.9; gbox(F, "bbrick", x, y / 2, sz * 4.4, 38 / 16 + 0.02, y, 0.8, "b"); } }   // walls flanking the stair, stepping up with it
  for (let k = 0; k < 12; k++) { const f = k / 12, x = Z.w1 / 2 - (Z.w1 / 2 - Z.x2 - Z.w2 / 2) * f - 0.5, y = Z.h2 * f; gbox(F2, "bbrick", x, y / 2 + 0.25, 0, 1.0, y + 0.5, 6, "b"); }
  // the shrine on top: the house of the god, plastered white, with a door toward the stair
  const T2 = T1 + Z.h2, FS = FR((Z.x2 - 3) * Z.c, -(Z.x2 - 3) * Z.s, Z.ry, T2, "zig"), sw = 10, sd = 18, sh = 5;
  { const wall = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, along = x0 === x1; GTINT = [1, 0.98, 0.94]; gbox(FS, "brick", cx, sh / 2, cz, along ? 0.9 : L, sh, along ? L : 0.9); const [wx, , wz] = gw(FS, cx, 0, cz); solid(wx, wz, along ? 0.9 : L, along ? L : 0.9, Z.ry); };
    wall(-sw / 2, -sd / 2, -sw / 2, sd / 2); wall(-sw / 2, -sd / 2, sw / 2, -sd / 2); wall(-sw / 2, sd / 2, sw / 2, sd / 2); wall(sw / 2, -sd / 2, sw / 2, -1); wall(sw / 2, 1, sw / 2, sd / 2);
    GTINT = [0.9, 0.85, 0.76]; gbox(FS, "mud", 0, sh + 0.15, 0, sw + 0.4, 0.3, sd + 0.4, ""); GTINT = [1, 0.98, 0.94]; gbox(FS, "brick", -sw / 2 + 1.2, 0.5, 0, 1.2, 1.0, 3, ""); GTINT = [1, 1, 1];   // the roof; inside, the god's dais
    const [lx, ly, lz] = gw(FS, 0, sh - 0.8, 0); TEMPLE.light = new THREE.PointLight(0xffc890, 0, 16, 1.4); TEMPLE.light.position.set(lx, ly, lz); scene.add(TEMPLE.light); }
  Object.assign(TEMPLE, { pw: (Z.w1 / 2 + 38) * 2, top: T2, ZIG: Z, FS, inHall: (x, z) => { const dx = x - FS.x, dz = z - FS.z, lx = dx * FS.c - dz * FS.s, lz = dx * FS.s + dz * FS.c; return Math.abs(lx) < sw / 2 && Math.abs(lz) < sd / 2; } });
  // scaffolding against the south-west face, where the casing goes on
  for (let k = 0; k < 14; k++) for (const o of [0.6, 2.4]) { const [px, , pz] = gw(F, -Z.w1 / 2 - o, 0, -Z.d1 / 2 + 3 + k * 4.2); put("scaff", CYL_G, MAT.palm, px, ZB, pz, 0.14, Z.h1 + 1.5, 0.14); }
  for (let y = 2.5; y < Z.h1; y += 2.6) for (let k = 0; k < 4; k++) { const [px, , pz] = gw(F, -Z.w1 / 2 - 1.5, 0, -Z.d1 / 2 + 10 + k * 13); put("scaffdeck", BOX_G, MAT.reedmat, px, ZB + y, pz, 2.2, 0.08, 13, Z.ry); }
  { GTINT = [0.92, 0.82, 0.66]; const r0 = -Z.w1 / 2, r1 = -Z.w1 / 2 - 46; gpoly(F, "mud", [[r1, 0, 6], [r1, 0, 18], [r0, Z.h1, 18], [r0, Z.h1, 6]], [[0, 0], [12, 0], [12, 47], [0, 47]], [-0.3, 1, 0]); for (const sz of [6, 18]) gpoly(F, "mud", [[r1, 0, sz], [r0, 0, sz], [r0, Z.h1, sz]], [[0, 0], [46, 0], [46, 11]], [0, 0, sz < 12 ? -1 : 1]); GTINT = [1, 1, 1]; }
  // the precinct wall, with gates; inside, a paved court and the temple's buildings
  const PW = { x0: -100, x1: 118, z0: -88, z1: 88, th: 2.6, h: 6 }; TEMPLE.PW = PW;
  { const seg = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, along = x0 === x1, [wx, wz] = [cx * Z.c + cz * Z.s, -cx * Z.s + cz * Z.c], gy = baseH(wx, wz) - 0.4, Fw = FR(wx, wz, Z.ry, gy, "H" + lodKey(wx, wz));
      GTINT = [0.98, 0.94, 0.86]; gbox(Fw, "mud", 0, PW.h / 2, 0, along ? PW.th : L, PW.h, along ? L : PW.th); for (let k = 0; k <= Math.floor(L / 5); k++) { const f = -L / 2 + k * L / Math.floor(L / 5); gbox(Fw, "mud", along ? 0 : f, PW.h / 2, along ? f : 0, along ? PW.th + 0.8 : 1.4, PW.h + 0.2, along ? 1.4 : PW.th + 0.8); }
      const Lf = FR(wx, wz, Z.ry, gy, "L" + lodKey(wx, wz)); GTINT = [0.5, 0.44, 0.34]; gbox(Lf, "lod", 0, PW.h / 2, 0, along ? PW.th : L, PW.h, along ? L : PW.th); GTINT = [1, 1, 1]; solid(wx, wz, along ? PW.th : L, along ? L : PW.th, Z.ry); };
    seg(PW.x1, PW.z0, PW.x1, -5); seg(PW.x1, 5, PW.x1, PW.z1); seg(PW.x0, PW.z0, PW.x0, PW.z1); seg(PW.x0, PW.z0, -6, PW.z0); seg(6, PW.z0, PW.x1, PW.z0); seg(PW.x0, PW.z1, PW.x1, PW.z1);
    const [cx, cz] = [((PW.x0 + PW.x1) / 2) * Z.c, -((PW.x0 + PW.x1) / 2) * Z.s]; rRect(cx, cz, PW.x1 - PW.x0, PW.z1 - PW.z0, Z.ry, 4); const [gx, gz] = [(PW.x1 + 45) * Z.c, -(PW.x1 + 45) * Z.s]; rRect(gx, gz, 90, 12, Z.ry, 1); }   // and a clear way out from the main gate
  const IN = (lx, lz) => [lx * Z.c + lz * Z.s, -lx * Z.s + lz * Z.c]; TEMPLE.IN = IN;
  const PREC = []; for (const [lx, lz, w, d, kind, name] of [[-80, -60, 12, 30, "store", "Storehouses"], [-80, -20, 12, 30, "store", "Storehouses"], [-80, 30, 12, 26, "store", "Storehouses"], [90, -60, 14, 16, "scribes", "The scribes' house"], [90, 55, 14, 16, "priests", "A priest's house"], [60, 70, 12, 12, "priests", "A priest's house"], [-40, 72, 16, 12, "kitchen", "The temple kitchen and brewery"]]) {
    const [x, z] = IN(lx, lz); const H = addHouse(x, z, w, d, Z.ry, { court: true, kind, face: lx < 0 ? 1 : -1, name }); PREC.push(H);
    mark(name, x, z, kind === "store" ? "typical" : "typical", { store: "The temple's storerooms: barley, dates, oil, wool, cloth, tools and offerings, every delivery and issue written down by the scribes. The E-abzu, like every great temple, was a landlord and employer: fields, flocks, fishermen, weavers.", scribes: "Where the temple's accounts are kept: scribes writing on clay tablets with reed styluses, archives of tablets in baskets and jars. Ur III Mesopotamia left more than 100,000 such tablets.", priests: "A house of the temple's priests, by the sacred precinct: a courtyard house like the town's.", kitchen: "The temple kitchen and brewery: the god's meals were cooked and served twice a day, then shared out to the temple's people; beer was brewed from barley bread." }[kind], { y: 6, r: 14, range: 400 }); }
  // the temple of Enki at the foot of the ziggurat: a court, then the broad cella, the god's statue on its dais opposite the door, seen straight through from the gate
  { const [ex, ez] = IN(32, -62), gy = baseH(ex, ez), FT = FR(ex, ez, Z.ry, gy, "zig"), tw = 28, td = 22, t = 1.4, h = 7; flatUnder(FT, tw + 2, td + 2, gy, true); rRect(ex, ez, tw, td, Z.ry, 2);
    const wall = (x0, z0, x1, z1, th = t, wh = h) => { const L = Math.hypot(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, along = x0 === x1; gbox(FT, "mud", cx, wh / 2, cz, along ? th : L, wh, along ? L : th); const [wx, , wz] = gw(FT, cx, 0, cz); solid(wx, wz, along ? th : L, along ? L : th, Z.ry); };
    GTINT = [1.0, 0.95, 0.88]; const X = tw / 2 - t / 2, Zn = td / 2 - t / 2;
    wall(-X, -td / 2, -X, td / 2); wall(X, -td / 2, X, td / 2); wall(-tw / 2, -Zn, tw / 2, -Zn); wall(-tw / 2, Zn, -1.3, Zn); wall(1.3, Zn, tw / 2, Zn);   // the outer walls, the gate in the north side
    for (const sx of [-1, 1]) wall(sx * 2.3, Zn + 0.5, sx * 2.3, Zn + 2.3, 1.8, 8.4); gbox(FT, "mud", 0, (h + 3.6) / 2 + 0.6, Zn, 2.6, h - 3.0, t);   // gate towers and the lintel
    for (let k = -4; k <= 4; k++) if (Math.abs(k) > 1) gbox(FT, "mud", k * 3.1, h / 2, td / 2 + 0.25, 0.9, h, 0.5);   // buttresses along the front
    wall(-tw / 2 + t, -2, -1.1, -2, 1.2); wall(1.1, -2, tw / 2 - t, -2, 1.2); gbox(FT, "mud", 0, (h + 3.2) / 2, -2, 2.2, h - 3.2, 1.2);   // the cella's front wall and door
    GTINT = [0.85, 0.8, 0.72]; gbox(FT, "mud", 0, h + 0.1, -(td / 2 - t + 2) / 2 - 1, tw - 2 * t + 0.2, 0.4, td / 2 - t - 2 + 0.6, "");   // the cella's roof; the court is open to the sky
    GTINT = [1, 1, 1]; gpoly(FT, "bbrick", [[-tw / 2 + t, 0.04, -td / 2 + t], [tw / 2 - t, 0.04, -td / 2 + t], [tw / 2 - t, 0.04, td / 2 - t], [-tw / 2 + t, 0.04, td / 2 - t]], [[0, 0], [6, 0], [6, 5], [0, 5]], [0, 1, 0]);   // paving of baked brick
    gbox(FT, "bbrick", 0, 0.4, -td / 2 + t + 1.0, 3.4, 0.8, 2.0, "b"); { const [x, , z] = gw(FT, 0, 0, -td / 2 + t + 1.0); solid(x, z, 3.4, 2.0, Z.ry); }   // the dais
    for (const sx of [-1, 1]) gbox(FT, "mud", sx * 2.2, h / 2, -td / 2 + t + 0.3, 0.8, h, 0.6);   // pilasters framing the god
    GTINT = [0.95, 0.92, 0.86]; gbox(FT, "brick", 0, 0.45, -td / 2 + t + 2.9, 1.5, 0.9, 0.7, "b"); { const [x, , z] = gw(FT, 0, 0, -td / 2 + t + 2.9); solid(x, z, 1.5, 0.7, Z.ry); } GTINT = [1, 1, 1];   // the offering table
    // the statue: a seated god of wood overlaid with gold, eyes inlaid, beard of lapis lazuli, the horned crown of divinity, holding the flowing vase
    const G = new THREE.Group(), gold = M(0xd4a640, { metalness: 0.85, roughness: 0.32 }), lapis = M(0x1a2c62, { roughness: 0.5 }), robe = M(0xe6dcc6), robe2 = M(0xb8402a), wood = M(0x5a3a22), water = M(0x5a9ac8, { roughness: 0.15, metalness: 0.1 }), white = M(0xf4f0e6, { roughness: 0.3 }), B = (m, x, y, z, sx, sy, sz, geo) => { const o = new THREE.Mesh(geo || BOX_G, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); G.add(o); return o; };
    B(wood, 0, 0.42, -0.05, 0.86, 0.84, 0.8); for (const sx of [-1, 1]) B(gold, sx * 0.43, 0.42, -0.05, 0.03, 0.84, 0.82); B(wood, 0, 0.09, 0.62, 0.7, 0.18, 0.4); B(gold, 0, 0.19, 0.62, 0.72, 0.02, 0.42);   // the stool, edged with gold, and the footstool
    for (let k = 0; k < 6; k++) B(k % 2 ? robe : robe2, 0, 0.26 + k * 0.11, 0.5 - k * 0.006, 0.56 + k * 0.008, 0.12, 0.34);   // the flounced robe over the shins
    B(robe, 0, 0.93, 0.18, 0.58, 0.22, 0.72); B(robe2, 0, 0.82, 0.52, 0.6, 0.04, 0.06);   // over the lap
    B(robe, 0, 1.3, -0.04, 0.5, 0.62, 0.34, new THREE.CylinderGeometry(0.42, 0.5, 1, 14)); B(gold, -0.15, 1.5, -0.02, 0.22, 0.26, 0.3, new THREE.SphereGeometry(0.5, 10, 8));   // the body, the robe over the left shoulder; the right shoulder bare
    for (const sx of [-1, 1]) { B(sx < 0 ? gold : robe, sx * 0.29, 1.38, 0.04, 0.12, 0.34, 0.12, new THREE.CylinderGeometry(0.5, 0.45, 1, 8)).rotation.x = 0.35; B(gold, sx * 0.22, 1.2, 0.26, 0.1, 0.1, 0.3, new THREE.CylinderGeometry(0.5, 0.45, 1, 8)).rotation.x = Math.PI / 2; B(gold, sx * 0.12, 1.2, 0.4, 0.09, 0.08, 0.1, new THREE.SphereGeometry(0.5, 8, 6)); }
    B(gold, 0, 1.24, 0.42, 0.2, 0.26, 0.2, new THREE.LatheGeometry([[0.0, -0.5], [0.3, -0.45], [0.5, -0.1], [0.42, 0.25], [0.22, 0.38], [0.3, 0.5]].map(([r, y]) => new THREE.Vector2(r, y)), 12));   // the vase
    for (const sx of [-1, 1]) { const pts = []; for (let k = 0; k <= 12; k++) { const f = k / 12; pts.push(V3(sx * (0.04 + 0.28 * Math.sin(f * 1.6)), 1.38 - 1.18 * f + 0.25 * Math.sin(f * Math.PI) * 0.4, 0.45 + 0.28 * f)); } B(water, 0, 0, 0, 1, 1, 1, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.028, 6));
      for (const f of [0.35, 0.7]) { const q = pts[Math.round(f * 12)]; B(gold, q.x + sx * 0.03, q.y, q.z + 0.02, 0.09, 0.035, 0.03, new THREE.SphereGeometry(0.5, 6, 4)); } }   // streams of the sweet waters, with fish
    B(gold, 0, 1.68, 0, 0.1, 0.1, 0.1, new THREE.CylinderGeometry(0.5, 0.6, 1, 10)); B(gold, 0, 1.84, 0, 0.24, 0.29, 0.25, new THREE.SphereGeometry(0.5, 14, 10));   // neck and face of gold
    for (const sx of [-1, 1]) { B(white, sx * 0.05, 1.87, 0.11, 0.05, 0.03, 0.02, new THREE.SphereGeometry(0.5, 8, 6)); B(lapis, sx * 0.05, 1.87, 0.122, 0.022, 0.024, 0.01, new THREE.SphereGeometry(0.5, 6, 4)); }   // inlaid eyes of shell and lapis
    B(lapis, 0, 1.6, 0.075, 0.16, 0.2, 0.08); for (let k = 0; k < 4; k++) B(lapis, 0, 1.52 + k * 0.05, 0.117, 0.16, 0.012, 0.012);   // the beard, in rows of curls
    B(gold, 0, 2.08, -0.01, 0.25, 0.3, 0.25, new THREE.CylinderGeometry(0.42, 0.5, 1, 14)); B(gold, 0, 2.25, -0.01, 0.07, 0.06, 0.07, new THREE.SphereGeometry(0.5, 8, 6));   // the crown
    for (let k = 0; k < 4; k++) { const hr = B(gold, 0, 1.97 + k * 0.075, 0.0, 1, 1, 1, new THREE.TorusGeometry(0.14 - k * 0.006, 0.014, 5, 14, Math.PI * 1.15)); hr.rotation.set(Math.PI / 2, 0, -Math.PI * 0.075); hr.scale.set(1, 1.1, 1); }   // four pairs of horns
    const [sx0, , sz0] = gw(FT, 0, 0, -td / 2 + t + 1.1); G.position.set(sx0, gy + 0.8, sz0); G.rotation.y = Math.atan2(FT.s, FT.c); G.scale.setScalar(1.05); scene.add(G);
    const TB = new THREE.Group(); TB.position.set(...gw(FT, 0, 0.9, -td / 2 + t + 2.9)); TB.rotation.y = G.rotation.y; scene.add(TB);   // on the table: bread, a jar of beer, dates, a cut of meat, fish
    for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.05, 10), M(0xc89858)); b.position.set(-0.5 + k * 0.18, 0.03, 0.12); TB.add(b); } { const j = new THREE.Mesh(POT_G, M(0xb08a62)); j.scale.set(0.45, 0.4, 0.45); j.position.set(0.35, 0, 0.05); TB.add(j); const d = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 5), M(0x5a2a18)); d.scale.set(1, 0.4, 1); d.position.set(-0.1, 0.03, -0.15); TB.add(d); const f = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.32, 5).rotateZ(Math.PI / 2), M(0x9aa0a8)); f.position.set(0.05, 0.04, 0.15); TB.add(f); }
    const [lx, ly, lz] = gw(FT, 0, 3.0, -td / 2 + t + 4.0); TEMPLE.light2 = new THREE.PointLight(0xffc890, 0, 18, 1.4); TEMPLE.light2.position.set(lx, ly, lz); scene.add(TEMPLE.light2);
    const loc = (x, z) => { const dx = x - FT.x, dz = z - FT.z; return [dx * FT.c - dz * FT.s, dx * FT.s + dz * FT.c]; };
    TEMPLE.inCella = (x, z) => { const [a, b] = loc(x, z); return Math.abs(a) < tw / 2 - t && b > -td / 2 + t && b < -2; }; TEMPLE.inEcourt = (x, z) => { const [a, b] = loc(x, z); return Math.abs(a) < tw / 2 - t && b >= -2 && b < td / 2 - t; }; TEMPLE.ET = { x: 32, z: -62, td, t };
    mark("The temple of Enki", ...IN(32, -50), "inferred", "The E-abzu, the house of the god in the precinct below his ziggurat: a court, then the cella across the back, where his statue sits on its dais opposite the door, so that from the gate one looks straight through to the god. Where Eridu's temple of this time stood and what its plan was are not known; this follows temples of the Third Dynasty of Ur and the period around it. Ziggurats had temples like this at their feet: at Ur, the temple of Nanna stood beside his ziggurat.", { y: 9.5, r: 10, range: 300 });
    mark("The statue of Enki", ...IN(32, -71), "inferred", "The god himself, present in his statue. Cult statues were of wood overlaid with gold and silver, with inlaid eyes and often a beard of lapis lazuli; they wore real clothes and jewels, were fed twice a day, washed, and carried out in processions. They were 'born' in workshops and brought to life by the rite of washing the mouth. None of the great statues survives. Enki is shown as on seals of the time: seated, in the horned crown of the gods (four pairs of horns), with the flowing vase, from which the sweet waters stream, with fish in them.", { y: 3.6, r: 3, range: 40 });
    mark("The god's table", ...IN(32, -69.2), "known", "The god's meals: twice a day, morning and evening, a main and a lesser course of bread, beer, meat, fish, dates and fruit were set before the statue, with incense and music; afterwards the food went to the king, the priests and the temple's people. Ur III tablets list the offerings in detail.", { y: 1.7, r: 2, range: 25 }); }
  TEMPLE.PREC = PREC;
  mark("The ziggurat of Eridu", 0, 0, "known", "The temple tower built by the kings of the Third Dynasty of Ur: begun by Ur-Nammu and rebuilt larger by Amar-Sin, whose stamped bricks were found here, over the eighteen temples of the Ubaid and Uruk periods, which lie buried inside it. A solid mass of mud brick laid with reed matting, cased in baked brick set in bitumen, a triple stairway up its north-east face, a shrine on top. It was probably never finished: here the builders are at work on the south-west face. Its form follows the ziggurat of Ur; its size here is approximate.", { y: 30, r: 45, range: 5000, big: true });
  mark("The shrine on the top", ...[FS.x, FS.z], "inferred", "A shrine at the summit. What stood on top of a ziggurat, and what it was used for, are not known: none survives, and the texts say little. Many scholars think the god's main statue and his daily meals were in the temple below, and the summit shrine was for particular rites. The dais here is left empty. Its form follows reconstructions of Ur's ziggurat.", { y: Z.h1 + Z.h2 + 6 - 0, r: 10, range: 300 });
  mark("Baked brick and bitumen", ...IN(Z.w1 / 2, -20), "known", "The ziggurat's casing: bricks fired in kilns (costly in fuel, so used only where it mattered) laid in bitumen from the seeps up the Euphrates. Inside, the core is sun-dried mud brick, with layers of reed matting every few courses to bind it and let it drain.", { y: 6, r: 6, range: 120 });
  mark("The precinct wall", ...IN(PW.x1, 30), "inferred", "A wall round the sacred precinct, buttressed, with gates: Eridu's temple enclosure. Its line here is approximate.", { y: 8, r: 10, range: 600 });
  mark("The builders' ramp", ...IN(-Z.w1 / 2 - 25, 12), "inferred", "An earth ramp up the unfinished face, up which the workers carry bricks and bitumen in baskets; scaffolds of palm trunks and reed mats against the wall. How the ziggurats were built is inferred from the buildings themselves.", { y: 6, r: 12, range: 300 }); }


if (!LATE) mark("The temple", 0, 0, "known", "The temple of Eridu, on its platform: the seventh of eighteen temples found one above another (Temple VII, late Ubaid, about 4500 BC). A long central hall with an altar (podium) at one end and an offering table near the other, rows of rooms down both sides, the outer walls buttressed and recessed, all of mud brick; its corners point to the cardinal directions. Excavated by Safar and Lloyd in 1946-49, under the ziggurat Amar-Sin of Ur built over it 2,500 years later. Plan known; height and roof inferred. Walk in by the stair and the side doors.", { y: 12, r: 30, range: 3000, big: true });
if (!LATE) mark("Fish offerings", ...(() => { const c = Math.cos(TEMPLE.ry), s = Math.sin(TEMPLE.ry), lz = -TEMPLE.d / 2 + 5; return [lz * s, lz * c]; })(), "known", "Layers of fish bones (carp and perch from the fresh water) and ash were found on the floors of several temples at Eridu, and fish offerings went on into Sumerian times. Enki, the god of Eridu in later belief, was lord of the sweet waters of the Abzu.", { y: TEMPLE.top - groundH(0, 0) + 1.4, r: 3, range: 30 });

// ---------- the town ----------
// The Ubaid town spread round the temple on its ridge; how far, and how densely, is not known (estimates range from about 10 to 40
// hectares, with perhaps 1,000 to 4,000 people). Here: lanes winding out from the precinct, mud-brick houses with courtyards packed
// near the centre, reed huts toward the marsh, gardens and palm groves at the edge. All typical.
const LANES = [], LATE_SQ = []; if (!LATE) { const R = seeded(4500); for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283 + R() * 0.3, P = [[Math.cos(a) * 28, Math.sin(a) * 22]]; let ang = a; for (let s = 1; s <= 14; s++) { ang += (R() - 0.5) * 0.35; const r = 28 + s * 30; P.push([Math.cos(ang) * r, Math.sin(ang) * r * 0.88]); } LANES.push(line(P)); }
  for (const r of [120, 220, 320]) { const P = []; for (let k = 0; k <= 40; k++) { const a = k / 40 * 6.283; P.push([Math.cos(a) * r * (1 + 0.08 * Math.sin(a * 3 + r)), Math.sin(a) * r * 0.88 * (1 + 0.08 * Math.cos(a * 2 + r))]); } LANES.push(line(P)); }
  for (const L of LANES) rLine(L, 3.5, 1); }
if (!LATE) { const R = seeded(1946); let tries = 0, nM = 0, nR = 0; const capM = IS_HEADSET ? 150 : 210, capR = IS_HEADSET ? 60 : 80;
  while ((nM < capM || nR < capR) && tries++ < 9000) { const a = R() * 6.283, r = 32 + Math.pow(R(), 1.5) * 340, x = Math.cos(a) * r, z = Math.sin(a) * r * 0.88, towardMarsh = Math.cos(a - Math.atan2(LAGOON.z, LAGOON.x)) > 0.3, reed = towardMarsh ? R() < (LATE ? 0.35 : 0.3) : R() < (LATE ? 0.04 : 0.06);
    if ((reed && nR >= capR) || (!reed && nM >= capM)) continue; if (groundH(x, z) < 1.2) continue;
    const ry = Math.PI / 4 + (R() - 0.5) * 0.5, flat = reed && !LATE, w = reed ? (flat ? 3.2 + R() * 1.3 : 3.8 + R() * 1.6) : 8.5 + R() * 5, d = reed ? (flat ? 4.2 + R() * 2 : 7 + R() * 6) : 10.5 + R() * 6;
    if (!rRect(x, z, w + 2.5, d + 2.5, ry, 0, true)) continue; const H = addHouse(x, z, w, d, ry, { reed, flat }); reed ? nR++ : nM++; yard(H, R); } }
if (!LATE) for (const H of HOUSES) { if (H.reed) continue; if (hash(H.x | 0, H.z | 0) < 0.35) { const c = Math.cos(H.ry), s = Math.sin(H.ry), lx = -H.face * (H.w / 2 + 4); const [gx, gz] = [H.x + lx * c, H.z - lx * s]; if (rRect(gx, gz, 6, 8, H.ry, 0, true)) rRect(gx, gz, 6, 8, H.ry, 8); } }   // kitchen gardens behind some houses
// About 2040 BC: Eridu has shrunk to the temple precinct and a small town round it, courtyard houses packed wall to wall in blocks along
// narrow lanes, a few with an upper storey, as excavated at Ur and Nippur; two small squares for workshops; beyond, the mounds of the old
// town. The size is inferred (little of a large town of this date has been found at Eridu); the plan is typical.
if (LATE) { const R = seeded(2040), IN = TEMPLE.IN, ZR = Math.PI / 4, HR = ZR - Math.PI / 2;
  for (const [u, v] of [[160, -72], [168, 74]]) { const [x, z] = IN(u, v); rRect(x, z, 30, 24, ZR, 3); LATE_SQ.push([x, z]); }
  { const [x, z] = IN(0, -133); rRect(x, z, 12, 90, ZR, 1); }   // a clear way from the south gate
  const lane = (u0, v0, u1, v1) => { const L = line([IN(u0, v0), IN(u1, v1)]); LANES.push(L); rLine(L, 2.2, 1); };
  const gap = () => R() < 0.22 ? 5 : 2.4 + R() * 1.2;
  const block = (u, v, bw, bd) => { const rows = bd >= 17 ? 2 : 1;
    for (let r = 0; r < rows; r++) { const dep = bd / rows, cv = v + dep * (r + 0.5), face = rows === 2 ? (r === 0 ? -1 : 1) : (R() < 0.5 ? -1 : 1); let lu = u;
      while (lu < u + bw - 5) { let lw = 7 + R() * 4.5; if (u + bw - (lu + lw) < 6) lw = u + bw - lu; const [x, z] = IN(lu + lw / 2, cv); lu += lw;
        if (groundH(x, z) < 0.3 || !rRect(x, z, dep - 1.6, lw - 1.6, HR, 0, true)) continue; if (R() < 0.05) { rRect(x, z, dep, lw, HR, 3); continue; }
        const two = R() < 0.22, H = addHouse(x, z, dep - 0.15, lw - 0.15, HR, { court: true, face, wh: two ? 5.6 : 2.9 + R() * 0.4 }); H.upper = two; } } };
  for (const Q of LATE_BOXES.slice(1)) { let u = Q[0]; while (u < Q[1] - 10) { const bw = Math.min(20 + R() * 12, Q[1] - u); let v = Q[2];
      while (v < Q[3] - 9) { const bd = Math.min(17 + R() * 11, Q[3] - v); if (bd >= 9) block(u, v, bw, bd); const g = gap(); if (v + bd + g < Q[3] - 9) lane(u, v + bd + g / 2, u + bw, v + bd + g / 2); v += bd + g; }
      const g = gap(); if (u + bw + g < Q[1] - 10) lane(u + bw + g / 2, Q[2], u + bw + g / 2, Q[3]); u += bw + g; } }
  lane(118, 0, 215, 0); lane(0, -88, 0, -170);
  mark("The town", ...IN(185, 30), "inferred", "About 2040 BC: courtyard houses built wall to wall in blocks along narrow, winding lanes, a few with an upper storey, as excavated at Ur and Nippur. Eridu was by now above all a holy city: a small town of the temple's priests, servants and craftsmen, and farmers, perhaps a couple of thousand people, round the precinct. Its real size and plan are not known.", { y: 9, r: 40, range: 900, big: true });
  mark("Mounds of the old town", ...IN(-40, 230), "inferred", "Low mounds of fallen mud brick and broken pottery: the ruins of the larger town of earlier times, the Uruk and Early Dynastic periods, now abandoned. Where and how far they spread here is approximate.", { y: 6, r: 60, range: 900 }); }
// the cemetery: graves lined with mud brick, the dead laid on their backs with pottery, food, and sometimes a model boat; about 1,000
// graves were found at Eridu (some 200 excavated), a few hundred metres from the temple. Where exactly it lay relative to this town is
// placed by eye.
const CEM = { x: -560, z: -420 }; if (!LATE) { const R = seeded(1949); rRect(CEM.x, CEM.z, 150, 110, Math.PI / 4, 10);
  for (let k = 0; k < 160; k++) { const lx = (R() - 0.5) * 140, lz = (R() - 0.5) * 100, c = Math.cos(Math.PI / 4), s = Math.sin(Math.PI / 4), x = CEM.x + lx * c + lz * s, z = CEM.z - lx * s + lz * c; putG("grave", BOX_G, MAT.mud, x, -0.05, z, 0.9, 0.18, 2.1, Math.PI / 4 + (R() - 0.5) * 0.2); }
  mark("The cemetery", CEM.x, CEM.z, "known", "Eridu's Ubaid cemetery: about a thousand graves, each a shaft lined and covered with mud brick, the body laid on its back with painted pots, food offerings (meat, often a fish), beads, and in one grave a clay model of a boat, perhaps with a socket for a mast. Men, women and children were buried alike: little sign of great differences of rank. Its exact place relative to the town is approximate.", { y: 4, r: 70, range: 2000, big: true }); }
// the brick yard by the canal, where mud is mixed with chaff, moulded and laid out in rows to dry
const BRICKYARD = { x: -265, z: -560 }; { rRect(BRICKYARD.x, BRICKYARD.z, 60, 30, Math.PI / 4, 11); const R = seeded(77);
  for (let k = 0; k < 6; k++) { const c = Math.cos(Math.PI / 4), s = Math.sin(Math.PI / 4), lx = -20 + k * 7, x = BRICKYARD.x + lx * c + 8 * s, z = BRICKYARD.z - lx * s + 8 * c; for (let q = 0; q < 6; q++) putG("brickstack", BOX_G, MAT.mud, x + q * 0.6 * s, 0, z + q * 0.6 * c, 0.9, 0.5 + 0.1 * (q % 3), 0.45, Math.PI / 4); } }
// threshing floors at the field edges: hard, round, swept
const THRESH = []; { const R = seeded(12); for (const C of CANALS.slice(0, 3)) for (let k = 0; k < 3; k++) { const [x, z, a] = C.at(C.L * (0.25 + k * 0.25)), ox = x + Math.cos(a) * 60, oz = z - Math.sin(a) * 60; if (groundH(ox, oz) > 0.5 && rRect(ox, oz, 18, 18, 0, 0, true)) { rRect(ox, oz, 16, 16, 0, 12); THRESH.push([ox, oz]); } } }


// ---------- fields, palms, reeds and hamlets: the country round the town (procedurally generated) ----------
// Fields lay along the river and canals, where the water could be led onto them: long strips running back from the banks, sown with
// barley (the main crop; it stands salt better than wheat), some emmer and flax, and lying fallow in turns. Barley was reaped with
// sickles of fired clay (common finds on Ubaid sites) or of flint blades set in bitumen. Date palms grew along the banks: date stones
// occur in Ubaid levels at Eridu. The details here are generated.
const CROPS_P = [[1, 0.42], [2, 0.2], [3, 0.1], [4, 0.1], [6, 0.03], [5, 0.15]];
{ const R = seeded(5000); for (const C of [RIVER, ...CANALS]) { const step = 22, hw = C === RIVER ? RIVER_HW + 14 : 9;
    for (let s = 20; s < C.L - 20; s += step + R() * 6) { const [x, z, a] = C.at(s); if (Math.hypot(x, z) > 4900) continue; for (const sg of [-1, 1]) {
      const len = 110 + R() * 160, nx = Math.cos(a) * sg, nz = -Math.sin(a) * sg, cx = x + nx * (hw + len / 2), cz = z + nz * (hw + len / 2);
      if (desertness(cx, cz) > 0.25 || marshMask(cx, cz) > 0.08 || groundH(cx, cz) < 0.4 || Math.hypot(cx, cz) < 430) continue;
      let r = R(), crop = 5; for (const [cid, p] of CROPS_P) { if (r < p) { crop = cid; break; } r -= p; }
      if (rRect(cx, cz, step - 2, len, a, 0, true)) rRect(cx, cz, step - 2, len, a, 5, false, crop); } } } }
// date palms: along the banks, in groves, round the town; tamarisk scrub on the desert edge
const PTRUNK_G = new THREE.CylinderGeometry(0.17, 0.24, 1, 7).translate(0, 0.5, 0);
const frondGeo = (L, W, droop) => { const g = new THREE.PlaneGeometry(W * 1.25, L, 1, 2).rotateX(-Math.PI / 2).translate(0, 0, L / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), f = z / L; p.setY(i, -droop * f * f * L); p.setX(i, p.getX(i) * (1 - 0.55 * f * f)); } g.computeVertexNormals(); return g; };
const PCROWN_G = (() => { const p = []; for (let k = 0; k < 18; k++) { const a = k / 18 * 6.283 + (k % 2) * 0.17, tier = k % 3; p.push([frondGeo(3.6 - tier * 0.4, 1.3, 0.28 + tier * 0.12), new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeRotationX(-0.55 + tier * 0.38))]); }
  for (let k = 0; k < 5; k++) p.push([frondGeo(2.4, 1.0, 0.1), new THREE.Matrix4().makeRotationY(k * 1.3 + 0.5).multiply(new THREE.Matrix4().makeRotationX(-1.15))]);
  // merged keeping the texture coordinates (the leaflets are a cut-out texture)
  const gs = p.map(([g, m]) => g.toNonIndexed().applyMatrix4(m)), out = new THREE.BufferGeometry();
  for (const [k, n] of [["position", 3], ["normal", 3], ["uv", 2]]) out.setAttribute(k, new THREE.Float32BufferAttribute(gs.flatMap(g => [...g.attributes[k].array]), n)); return out; })();
const FROND_TEX = tex(128, 512, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = "#6a6a3a"; g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
  // stiff grey-green leaflets, close-set in a V along the midrib (date palm leaflets are narrow but there are a hundred or more to a frond)
  for (let y = 4; y < h - 4; y += 4.5) { const f = y / h, L = (w / 2 - 3) * (0.4 + 0.6 * Math.sin(Math.PI * Math.min(1, f * 1.1))); for (const s of [-1, 1]) { g.strokeStyle = ["#5a7448", "#647e4e", "#6e8656", "#52683e", "#7a8c5a"][(rnd() * 5) | 0]; g.lineWidth = 6; g.lineCap = "round"; g.beginPath(); g.moveTo(w / 2, y); g.lineTo(w / 2 + s * L, y + 12 + 10 * f); g.stroke(); } } });
const frondM = new THREE.MeshStandardMaterial({ map: FROND_TEX, alphaTest: 0.3, roughness: 0.85, side: THREE.DoubleSide }), tamM = new THREE.MeshStandardMaterial({ color: 0x6a7a52, roughness: 1, flatShading: true }), TAM_G = new THREE.IcosahedronGeometry(1, 0);
const palm = (x, z, s) => { const h = groundH(x, z), R = seeded((x * 13 + z * 7) | 0), H = (7 + R() * 6) * s, lean = (R() - 0.5) * 0.12; put("ptrunk", PTRUNK_G, MAT.palm, x, h - 0.2, z, s, H, s, R() * 6, lean); put("pcrown", PCROWN_G, frondM, x + Math.sin(lean) * H * 0, h + H - 0.2, z, s, s, s, R() * 6); };
{ const R = seeded(71); let n = 0, cap = IS_HEADSET ? 2600 : 4200;
  for (let k = 0; k < 300000 && n < cap; k++) { const x = RX0 + R() * RW * RC, z = RZ0 + R() * RH * RC, h = groundH(x, z); if (h < 0.5) continue; const r = rGet(x, z); if (r === 1 || r === 2 || r === 4 || r === 10 || r === 11 || r === 12) continue;
    const bank = nearWater(x, z, 16) && !nearWater(x, z, 3) ? 0.6 : 0, grove = r === 9 ? 0.8 : 0, town = Math.hypot(x, z) < 480 && (r === 3 || r === 8 || r === 0) ? 0.4 : 0, ds = desertness(x, z);
    if (ds > 0.5) { if (R() < 0.02) { put("tamarisk", TAM_G, tamM, x, h + 0.6, z, 1.4 + R(), 1 + R() * 0.6, 1.4 + R(), R() * 6); n++; } continue; }
    if (R() < (bank + grove + town) * 0.25) { palm(x, z, 0.8 + R() * 0.45); n++; } } }
// palm groves: stretches along the canals near the town, planted thick
{ const R = seeded(73); for (const C of (LATE ? CANALS.slice(0, 3).concat(CANALS.slice(6)) : CANALS.slice(0, 3))) for (let s = 40; s < C.L * 0.8; s += LATE ? 110 : 160) { const [x, z, a] = C.at(s); for (const sg of [-1, 1]) { const cx = x + Math.cos(a) * sg * 30, cz = z - Math.sin(a) * sg * 30; if (marshMask(cx, cz) > 0.05 || !rRect(cx, cz, 40, 60, a, 0, true)) continue; rRect(cx, cz, 40, 60, a, 9);
      for (let q = 0; q < 26; q++) { const lx = (R() - 0.5) * 36, lz = (R() - 0.5) * 56; palm(cx + lx * Math.cos(a) + lz * Math.sin(a), cz - lx * Math.sin(a) + lz * Math.cos(a), 0.85 + R() * 0.4); } } } }
// the hamlets: small settlements on the channels' levees, a few houses and reed huts each; and fishing camps on reed islands in the marsh
const HAMLETS = []; { const R = seeded(6000); const spots = [[RIVER, 0.18], [RIVER, 0.32], [CANALS[0], 0.75], [CANALS[3], 0.55], [CANALS[2], 0.85], [RIVER, 0.62]];
  for (const [C, f] of spots) { const [x0, z0, a] = C.at(C.L * f), sg = R() < 0.5 ? 1 : -1, hx = x0 + Math.cos(a) * sg * 90, hz = z0 - Math.sin(a) * sg * 90; if (Math.hypot(hx, hz) > 4800) continue; HAMLETS.push([hx, hz]);
    for (let k = 0, n = 0; k < 120 && n < 8 + R() * 8; k++) { const x = hx + (R() - 0.5) * 120, z = hz + (R() - 0.5) * 120, reed = R() < 0.4, flat = reed && !LATE, ry = a + (R() - 0.5) * 0.6, w = reed ? (flat ? 3.2 + R() * 1.2 : 4 + R()) : 7.5 + R() * 3, d = reed ? (flat ? 4.2 + R() * 2 : 7 + R() * 4) : 9.5 + R() * 4;
      if (groundH(x, z) < 0.6 || !rRect(x, z, w + 3, d + 3, ry, 0, true)) continue; const H = addHouse(x, z, w, d, ry, { reed, flat }); yard(H, R); n++; for (let q = 0; q < 3; q++) palm(x + (R() - 0.5) * 30, z + (R() - 0.5) * 30, 0.9 + R() * 0.3); }
    mark("A hamlet", hx, hz, "typical", "A farming hamlet on a levee: a few families, mud-brick houses and reed huts, fields along the channel, a palm grove, sheep, goats and cattle. Ubaid settlement was a scatter of villages and hamlets round larger centres like Eridu and Ur. Generated.", { y: 6, r: 60, range: 2500 }); }
  for (let k = 0, n = 0; k < 3000 && n < 7; k++) { const a = R() * 6.283, r = 600 + R() * 2400, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.hypot(x, z) > 4800) continue; const mm = marshMask(x, z), h = groundH(x, z); if (mm < 0.3 || h < 0.55) continue;   // reed-hut hamlets on the islands
    for (let q = 0; q < 3; q++) { const ux = x + (R() - 0.5) * 30, uz = z + (R() - 0.5) * 30; if (groundH(ux, uz) < 0.15) continue; addHouse(ux, uz, 4 + R(), 7 + R() * 3, R() * 6, { reed: true }); }
    mark("A fishing camp", x, z, "typical", "Reed huts on a reed island in the marsh: fishermen and fowlers, who lived on the water as the Marsh Arabs did until the 1990s. The arched huts are an analogy from the modern marshes and from carvings of about 3300 BC; no Ubaid hut of this kind has been found. Fish was a staple at Eridu: their bones are everywhere in the town's levels. Generated.", { y: 5, r: 40, range: 2000 }); n++; } }
// reed boats on the shores: bundles of reeds lashed into a hull with high curved ends, many coated with bitumen against the water
function reedBoatGeo() { const NU = 14, NV = 6, pos = [], idx = []; for (let i = 0; i <= NU; i++) { const u = i / NU, z = u - 0.5, e = Math.abs(2 * u - 1), tp = Math.max(0.06, 1 - e ** 2.4), rise = 0.9 * e ** 3.5;
    for (let j = 0; j <= NV; j++) { const v = j / NV, a = Math.PI * v; pos.push(Math.cos(a) * 0.5 * tp, 0.5 - Math.sin(a) * 0.5 * Math.max(0.3, Math.sqrt(tp)) + rise, z); } }
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + NV + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const d0 = pos.length / 3; for (let i = 0; i <= NU; i++) for (const j of [0, NV]) { const k = (i * (NV + 1) + j) * 3; pos.push(pos[k], pos[k + 1] - 0.04, pos[k + 2]); } for (let i = 0; i < NU; i++) { const a = d0 + i * 2, b = a + 2; idx.push(a, b, a + 1, a + 1, b, b + 1); }   // the top: the bundles (or a floor), so the hull is closed and dry
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }
const RBOAT_G = reedBoatGeo(), boatBitM = M(0x221c16, { roughness: 0.45, side: THREE.DoubleSide }), boatReedM = M(0xb09a64, { side: THREE.DoubleSide });
{ const R = seeded(808); let n = 0; for (let k = 0; k < 4000 && n < 40; k++) { const a = R() * 6.283, r = 300 + R() * 2500, x = Math.cos(a) * r, z = Math.sin(a) * r, h = groundH(x, z); if (h < -0.2 || h > 0.15) continue; if (marshMask(x, z) < 0.05 && !nearWater(x, z, 6)) continue;
    put(R() < 0.6 ? "rboatb" : "rboatr", RBOAT_G, R() < 0.6 ? boatBitM : boatReedM, x, WATER - 0.12, z, 1.1, 0.7, 6 + R() * 4, R() * 6); n++; } }
// tall reeds round you in the marsh and along the water: Phragmites, three or four metres high
const REED_CLEAR = [], REED_N = IS_HEADSET ? 2200 : 4000, REEDS = new THREE.InstancedMesh((() => { const parts = [0, Math.PI / 3, Math.PI * 2 / 3].map(a => new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0).rotateY(a).toNonIndexed()), out = new THREE.BufferGeometry();
  for (const k of ["position", "normal", "uv"]) out.setAttribute(k, new THREE.Float32BufferAttribute(parts.flatMap(g => [...g.attributes[k].array]), k === "uv" ? 2 : 3)); return out; })(),
  new THREE.MeshStandardMaterial({ map: tex(256, 512, (g, w, h) => { g.clearRect(0, 0, w, h); for (let k = 0; k < 90; k++) { const x = rnd() * w, tx = x + (rnd() - 0.5) * 24, ty = rnd() * 60; g.strokeStyle = ["#7a8a48", "#8a9a52", "#a8a064", "#6a7a3a"][(rnd() * 4) | 0]; g.lineWidth = 1.2 + rnd() * 0.8; g.beginPath(); g.moveTo(x, h); g.lineTo(tx, ty + 20); g.stroke();   // stems about a finger thick
      g.fillStyle = ["#c8b890", "#b8a47a", "#d0c09a"][(rnd() * 3) | 0]; g.beginPath(); g.ellipse(tx, ty + 14, 4, 16, (rnd() - 0.5) * 0.4, 0, 6.283); g.fill(); if (k % 2 === 0) { g.strokeStyle = "#6a8a3a"; g.lineWidth = 1.4; g.beginPath(); const y = 120 + rnd() * 300, xm = x + (tx - x) * (1 - y / h); g.moveTo(xm, y); g.lineTo(xm + (rnd() < 0.5 ? -26 : 26), y - 46); g.stroke(); } } }), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 1 }), REED_N);
REEDS.frustumCulled = false; REEDS.count = 0; scene.add(REEDS); let reedAt = [1e9, 1e9];
// scatter plants on a fixed jittered grid in the world, nearest first: the same spot always holds the same plant, so nothing jumps as you walk
function stableScatter(IM, cap, sp, radius, accept, place) { const offs = IM.userData.offs || (IM.userData.offs = (() => { const o = [], n = Math.ceil(radius / sp); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) if (Math.hypot(i, j) * sp <= radius) o.push([i, j]); return o.sort((a, b) => Math.hypot(...a) - Math.hypot(...b)); })());
  const ci = Math.round(P_.x / sp), cj = Math.round(P_.z / sp); let n = 0;
  for (const [di, dj] of offs) { if (n >= cap) break; const i = ci + di, j = cj + dj, x = (i + hash(i, j * 7 + 1) - 0.5) * sp, z = (j + hash(i * 3 + 5, j) - 0.5) * sp; if (!accept(x, z, i, j)) continue;
    place(x, z, hash(i * 11, j * 13), hash(i * 17 + 3, j * 19 + 7)); IM.setMatrixAt(n++, O3.matrix); }
  IM.count = n; IM.instanceMatrix.needsUpdate = true; }
function reedStep() { if (Math.hypot(P_.x - reedAt[0], P_.z - reedAt[1]) < 6) return; reedAt = [P_.x, P_.z];
  stableScatter(REEDS, REED_N, 1.6, 85, (x, z) => { const h = groundH(x, z); if (h < -0.7 || h > 0.9 || rGet(x, z) === 2) return false; for (const [cx, cz, cr] of REED_CLEAR) if ((x - cx) ** 2 + (z - cz) ** 2 < cr * cr) return false; const mm = marshMask(x, z); return mm > 0.1 || (nearWater(x, z, 5) && fbm(x / 45 + 7, z / 45 + 3, 2) > 0.52); },
    (x, z, r1, r2) => { const s = 0.8 + r1 * 0.5; O3.position.set(x, Math.max(groundH(x, z), WATER - 0.6) - 0.05, z); O3.rotation.set(0, r2 * 3, 0); O3.scale.set(s * 1.3, s * (2.6 + r2 * 1.4), s * 1.3); O3.updateMatrix(); }); }
// standing barley (and emmer) round you in the fields, ripe for the sickle
const CROPV_N = IS_HEADSET ? 2600 : 4500, CROPV = new THREE.InstancedMesh(REEDS.geometry, new THREE.MeshStandardMaterial({ map: tex(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); for (let k = 0; k < 60; k++) { const x = rnd() * w, top = 10 + rnd() * 30; g.strokeStyle = ["#c8a850", "#d8b860", "#b89848", "#a88a40"][(rnd() * 4) | 0]; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, h); g.lineTo(x + (rnd() - 0.5) * 8, top); g.stroke(); g.fillStyle = "#e0c060"; g.beginPath(); g.ellipse(x + (rnd() - 0.5) * 8, top, 3, 9, 0.2, 0, 6.283); g.fill(); } }), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 1 }), CROPV_N);
CROPV.frustumCulled = false; CROPV.count = 0; scene.add(CROPV); let cropAt = [1e9, 1e9];
function cropStep() { if (Math.hypot(P_.x - cropAt[0], P_.z - cropAt[1]) < 5) return; cropAt = [P_.x, P_.z];
  stableScatter(CROPV, CROPV_N, 1.05, 58, (x, z) => { const kk = rIdx(x, z); return kk >= 0 && RAS[kk] === 5 && (CROP[kk] === 1 || CROP[kk] === 4); },
    (x, z, r1, r2) => { const s = 0.8 + r1 * 0.3; O3.position.set(x, groundH(x, z) - 0.03, z); O3.rotation.set(0, r2 * 3, 0); O3.scale.set(s * 0.9, s * (0.85 + r2 * 0.2), s * 0.9); O3.updateMatrix(); }); }
// grass and weeds round you: in spring after the winter rains the alluvium greens over wherever it is not trodden or tilled; weeds grow
// along the walls and in the yards of the town, thick grass and flowers on the banks (yellow buttercups, white chamomile, red poppies)
const GRASS_N = IS_HEADSET ? 3000 : 6000, GRASS = new THREE.InstancedMesh(REEDS.geometry, new THREE.MeshStandardMaterial({ map: tex(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h);
    for (let k = 0; k < 150; k++) { const x = 8 + rnd() * (w - 16), top = 30 + rnd() * 150, bend = (rnd() - 0.5) * 50; g.strokeStyle = ["#5a7a32", "#6a8a3a", "#4a6a2a", "#7a8a44", "#8a8a4a", "#a49a5a"][(rnd() * 6) | 0]; g.lineWidth = 1.5 + rnd() * 1.6;
      g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + bend * 0.3, (h + top) / 2, x + bend, top); g.stroke(); }
    for (let k = 0; k < 14; k++) { const x = 10 + rnd() * (w - 20), y = 60 + rnd() * 120; g.strokeStyle = "#6a8a3a"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, h); g.lineTo(x, y); g.stroke();
      g.fillStyle = ["#e8c830", "#f4f0e4", "#c8302a", "#e8c830"][k % 4]; g.beginPath(); g.arc(x, y, 3.2 + rnd() * 2, 0, 6.283); g.fill(); } }), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.95 }), GRASS_N);
GRASS.frustumCulled = false; GRASS.count = 0; scene.add(GRASS); let grassAt = [1e9, 1e9];
function grassWhere(x, z, i, j) { const k = rIdx(x, z), r = k < 0 ? 0 : RAS[k]; if (r === 1 || r === 2 || r === 4 || r === 10 || r === 11 || r === 12 || r === 7) return 0;
  if (r === 5) return CROP[k] === 5 || CROP[k] === 2 ? 0.55 : 0; const h = groundH(x, z); if (h < 0.2) return 0; if (desertness(x, z) > 0.5) return 0.05;
  const town = Math.hypot(x, z) < 460; if (nearWater(x, z, 22)) return 1; if (r === 9) return 0.85; if (r === 8) return 0.5; if (r === 6) return 0.6; if (!town) return 0.8;
  // in the town people and animals tread everything bare except close under the walls and in the corners of yards
  let wall = false; for (const [dx, dz] of [[2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]]) if (rGet(x + dx, z + dz) === 2 || rGet(x + dx, z + dz) === 7) { wall = true; break; }
  return wall ? (r === 3 ? 0.4 : 0.3) : r === 3 ? 0.06 : 0.04; }
function grassStep() { if (INSIDE || Math.hypot(P_.x - grassAt[0], P_.z - grassAt[1]) < 4) return; grassAt = [P_.x, P_.z];
  stableScatter(GRASS, GRASS_N, 0.9, 40, (x, z, i, j) => hash(i * 5 + 1, j * 3 + 2) < grassWhere(x, z, i, j),
    (x, z, r1, r2) => { const s = 0.45 + r1 * 0.5; O3.position.set(x, groundH(x, z) - 0.02, z); O3.rotation.set(0, r2 * 6, 0); O3.scale.set(s * 1.3, s * (0.55 + r2 * 0.5), s * 1.3); O3.updateMatrix(); }); }
// trees along the river and canals: Euphrates poplars (Populus euphratica, the native tree of the river banks, grey-green), willows,
// and tamarisk thickets; the native riverine woodland of southern Mesopotamia, before people cleared most of it
{ const R = seeded(909), trunkM = M(0x6a5a48, { roughness: 1 }), popM = new THREE.MeshStandardMaterial({ color: 0x7a9068, roughness: 0.95, flatShading: true }), wilM = new THREE.MeshStandardMaterial({ color: 0x6a8a4a, roughness: 0.95, flatShading: true }), tamB = new THREE.MeshStandardMaterial({ color: 0x8a9a70, roughness: 1, flatShading: true }), CAN = new THREE.IcosahedronGeometry(1, 1);
  let n = 0; for (const C of [RIVER, ...CANALS]) { const big = C === RIVER, hw = big ? RIVER_HW : 3; for (let s = 10; s < C.L; s += (big ? 26 : 42) + R() * 30) { const [x0, z0, a] = C.at(s); if (Math.hypot(x0, z0) > 4800) continue;
    for (const sg of [-1, 1]) { if (R() < 0.35) continue; const off = hw + 3 + R() * (big ? 14 : 7), x = x0 + Math.cos(a) * sg * off, z = z0 - Math.sin(a) * sg * off, h = groundH(x, z), rr = rGet(x, z); if (h < 0.3 || rr === 2 || rr === 1 || rr === 5 || Math.hypot(x, z) < 420 || desertness(x, z) > 0.4) continue;
      const kind = R(); if (kind < 0.45) { const H = 8 + R() * 6; put("poptrunk", PTRUNK_G, trunkM, x, h - 0.2, z, 1.2, H * 0.6, 1.2, R() * 6); for (let q = 0; q < 3; q++) put("popcan", CAN, popM, x + (R() - 0.5) * 2.4, h + H * (0.55 + q * 0.14), z + (R() - 0.5) * 2.4, 2.2 + R() * 1.4, 1.7 + R(), 2.2 + R() * 1.4, R() * 6); }
      else if (kind < 0.65) { const H = 6 + R() * 3; put("wiltrunk", PTRUNK_G, trunkM, x, h - 0.2, z, 1.6, H * 0.45, 1.6, R() * 6, (R() - 0.5) * 0.3); put("wilcan", CAN, wilM, x, h + H * 0.62, z, 3 + R(), 2.2 + R(), 3 + R(), R() * 6); }
      else for (let q = 0; q < 3; q++) put("tamb", CAN, tamB, x + (R() - 0.5) * 4, h + 0.9, z + (R() - 0.5) * 4, 1.4 + R(), 1.2 + R() * 0.8, 1.4 + R(), R() * 6);
      n++; } } } }
mark("The marsh", ...(LATE ? [1500, 1150] : [760, 560]), "inferred", LATE ? "The marshes, smaller and further off than in earlier times: the head of the Gulf had moved south as the rivers built out their delta, and canals and fields had taken land from the wetland. Reeds were still cut here in great quantities for building, mats, boats and fuel; fish and birds went to the temple. Where the edge lay is approximate." : "The wetland east of the town: reed beds standing in shallow water, open pools, winding channels, and low dry islands where people built reed huts and grazed cattle; further out, open lagoons toward the head of the Gulf. Fresh water (the Abzu of later belief), thick with reeds for building, mats, boats and fuel, with fish, birds and wild boar. Eridu probably grew on its sand ridge at the meeting of desert and marsh; how far the marshes reached in 4500 BC, and where the shore of the Gulf lay, are debated.", { y: 5, r: 300, range: 5000, big: true });
mark("The river", ...RIVER.at(RIVER.L * 0.42).slice(0, 2), "inferred", "A branch of the Euphrates, flowing above the plain between its own levees, as rivers in Mesopotamia do: the high ground along its banks was the best land. Canals led water off it to the fields. Its course here is generated: the river's channels then are not known.", { y: 5, r: 80, range: 3000, big: true });
mark("The desert edge", -2600, 2200, "inferred", "To the west and south-west the alluvium gives way to the sand and gravel of the desert, the edge of the Arabian plateau: grazing for sheep and goats after the rains, and the way to the shell, stone and bitumen of other lands.", { y: 4, r: 300, range: 4000, big: true });
{ const [ux, uz] = LL(30.9626, 46.1031); const d = Math.hypot(ux, uz), k = 4600 / d; mark("Toward Ur (19 km)", ux * k, uz * k, "known", "Ur lay 19 km to the north-east, then a village like this one, on the same river; Tell al-Ubaid, which gave the period its name, 6 km beyond it. Both had Ubaid temples or villages under their later cities.", { y: 4, r: 60, range: 5000, big: true }); }


// ---------- carried and held things ----------
const PROP_G = { jar: mergeG([[new THREE.LatheGeometry([[0, 0], [0.12, 0.02], [0.17, 0.12], [0.16, 0.24], [0.08, 0.32], [0.09, 0.36], [0, 0.36]].map(([r, y]) => new THREE.Vector2(r, y)), 10), MT(0, 1.76, 0)]]),   // a water jar on the head
  basket: mergeG([[new THREE.CylinderGeometry(0.26, 0.2, 0.22, 10, 1, true), MT(0, 1.88, 0)], [new THREE.CylinderGeometry(0.2, 0.2, 0.02, 10), MT(0, 1.78, 0)]]),
  sheaf: mergeG([[new THREE.CylinderGeometry(0.16, 0.1, 1.1, 8), MT(0.12, 1.5, -0.05, 1, 1, 1, 1.2, 0.2)], [new THREE.SphereGeometry(0.18, 7, 5), MT(0.12, 1.55, 0.45, 1, 0.7, 1.6)]]),
  sickle: mergeG([[new THREE.TorusGeometry(0.12, 0.018, 4, 10, Math.PI * 1.1), MT(-0.2, 0.75, 0.32, 1, 1, 1, 0.4, 0)]]),   // a sickle of fired clay
  reeds: mergeG([[new THREE.CylinderGeometry(0.14, 0.14, 3.2, 8), MT(0.14, 1.58, -0.1, 1, 1, 1, Math.PI / 2 - 0.15, 0)]]),   // a bundle of reeds on the shoulder
  fish: mergeG([[new THREE.ConeGeometry(0.06, 0.34, 5).rotateZ(Math.PI / 2), MT(-0.22, 0.6, 0.12)], [new THREE.ConeGeometry(0.06, 0.3, 5).rotateZ(Math.PI / 2), MT(-0.24, 0.5, 0.1)], [new THREE.CylinderGeometry(0.004, 0.004, 0.3, 3), MT(-0.22, 0.75, 0.12)]]),
  pole: mergeG([[new THREE.CylinderGeometry(0.025, 0.025, 4.2, 5), MT(0.2, 1.3, 0.35, 1, 1, 1, 0.3, 0)]]), net: mergeG([[new THREE.SphereGeometry(0.3, 6, 4), MT(0, 1.2, 0.35, 1.2, 0.6, 0.8)]]),
  mud: mergeG([[new THREE.CylinderGeometry(0.24, 0.18, 0.16, 9), MT(0, 1.85, 0)]]), staff: mergeG([[new THREE.CylinderGeometry(0.02, 0.02, 1.6, 5), MT(-0.2, 0.9, 0.15)]]) };
const NC = IS_HEADSET ? 420 : 680;
const PROP_COL = { jar: 0xd8c4a0, basket: 0xa88c5a, sheaf: 0xd8b860, sickle: 0xb88a5a, reeds: 0xb8a070, fish: 0x9aa0a8, pole: 0x6a5238, net: 0x8a7a5a, mud: 0x8a6a4a, staff: 0x6a5238 };
const PROPS = {}; for (const k in PROP_G) { const im = new THREE.InstancedMesh(PROP_G[k], M(PROP_COL[k], { vertexColors: true }), NC); im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.count = 0; scene.add(im); PROPS[k] = { im, slot: new Int32Array(NC).fill(-1), who: new Int32Array(NC), n: 0 }; }
const _pm = new THREE.Matrix4();
function propSet(A, y) { const P = PROPS[A.prop]; if (!P) return; if (P.slot[A.i] < 0) { P.slot[A.i] = P.n; P.who[P.n] = A.i; P.n++; P.im.count = P.n; }
  O3.position.set(A.x, y, A.z); O3.rotation.set(0, A.h, 0); const s = A.L.s; O3.scale.set(s, s, s); O3.updateMatrix(); P.im.setMatrixAt(P.slot[A.i], O3.matrix); P.im.instanceMatrix.needsUpdate = true; }
function propHide(A) { const P = PROPS[A.prop]; if (!P) return; const s = P.slot[A.i]; if (s < 0) return; const last = --P.n, j = P.who[last];
  if (s !== last) { P.im.getMatrixAt(last, _pm); P.im.setMatrixAt(s, _pm); P.slot[j] = s; P.who[s] = j; } P.slot[A.i] = -1; P.im.count = P.n; P.im.instanceMatrix.needsUpdate = true; }
// animals
const COW_G = mergeG([[new THREE.CapsuleGeometry(0.36, 0.9, 4, 10).rotateX(Math.PI / 2), MT(0, 0.95, 0, 0.92, 1, 1)], [new THREE.CylinderGeometry(0.15, 0.21, 0.45, 8).rotateX(-1.0), MT(0, 1.02, 0.7)], [new THREE.CapsuleGeometry(0.14, 0.24, 3, 8).rotateX(Math.PI / 2 + 0.5), MT(0, 0.9, 0.97)],
  ...[[0.19, 0.48], [-0.19, 0.48], [0.19, -0.48], [-0.19, -0.48]].map(([x, z]) => [new THREE.CylinderGeometry(0.09, 0.07, 0.68, 7), MT(x, 0.34, z)]), [new THREE.ConeGeometry(0.03, 0.28, 4), MT(0.13, 1.1, 0.98, 1, 1, 1, 0, -1.1)], [new THREE.ConeGeometry(0.03, 0.28, 4), MT(-0.13, 1.1, 0.98, 1, 1, 1, 0, 1.1)]]);
const SHEEP_G = mergeG([[new THREE.SphereGeometry(0.3, 8, 6), MT(0, 0.5, 0, 0.8, 0.75, 1.25)], [new THREE.SphereGeometry(0.11, 6, 4), MT(0, 0.6, 0.42, 0.8, 1, 1.3)], ...[[0.12, 0.22], [-0.12, 0.22], [0.12, -0.22], [-0.12, -0.22]].map(([x, z]) => [new THREE.CylinderGeometry(0.03, 0.025, 0.32, 5), MT(x, 0.16, z)]),
  [new THREE.TorusGeometry(0.05, 0.018, 4, 8, Math.PI * 1.4), MT(0.08, 0.66, 0.36)], [new THREE.TorusGeometry(0.05, 0.018, 4, 8, Math.PI * 1.4), MT(-0.08, 0.66, 0.36)]]);
const DONKEY_G = mergeG([[new THREE.CapsuleGeometry(0.24, 0.7, 4, 10).rotateX(Math.PI / 2), MT(0, 0.9, 0)], [new THREE.CylinderGeometry(0.1, 0.16, 0.55, 8).rotateX(-0.8), MT(0, 1.12, 0.5)], [new THREE.CapsuleGeometry(0.09, 0.32, 3, 8).rotateX(Math.PI / 2 + 0.9), MT(0, 1.25, 0.74)],
  ...[[0.13, 0.38], [-0.13, 0.38], [0.13, -0.38], [-0.13, -0.38]].map(([x, z]) => [new THREE.CylinderGeometry(0.06, 0.045, 0.75, 7), MT(x, 0.37, z)]), [new THREE.ConeGeometry(0.04, 0.3, 4), MT(0.06, 1.5, 0.72)], [new THREE.ConeGeometry(0.04, 0.3, 4), MT(-0.06, 1.5, 0.72)]]);   // donkeys (or donkey-onager crosses) drew carts by now
const PIG_G = mergeG([[new THREE.SphereGeometry(0.3, 8, 6), MT(0, 0.5, 0, 0.75, 0.75, 1.5)], [new THREE.SphereGeometry(0.15, 6, 4), MT(0, 0.55, 0.48, 1, 0.9, 1.2)], ...[[0.13, 0.3], [-0.13, 0.3], [0.13, -0.3], [-0.13, -0.3]].map(([x, z]) => [new THREE.CylinderGeometry(0.04, 0.035, 0.32, 5), MT(x, 0.16, z)])]);

// ---------- work at hand: the crafts and techniques of the Ubaid ----------
const TECH_ANIM = [], TECH_JOBS = [];
const techJob = (role, F, steps, ph = 0) => TECH_JOBS.push({ role, ph, steps: steps.map(([u, v, fu, fv, k, d, c, wc]) => { const [x, , z] = gw(F, u, 0, v), [fx, , fz] = gw(F, fu, 0, fv), st = { p: [x, z], f: [fx, fz], k, d, c: c || null }; if (wc !== undefined) st.wc = wc; return st; }) });
const techLabel = (F, u, v, y, name, text) => { const [x, , z] = gw(F, u, 0, v); mark(name, x, z, "known", text, { y, range: 30, r: 2.5 }); };
const site = (x, z, w, d) => { for (let r = 0; r < 120; r += 4) for (let a = 0; a < 6.28; a += 0.45) { const X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (groundH(X, Z) > 0.6 && rRect(X, Z, w + 4, d + 4, Math.PI / 4, 0, true)) { rRect(X, Z, w + 4, d + 4, Math.PI / 4, 3); return FR(X, Z, Math.PI / 4, groundH(X, Z), "tech"); } } return FR(x, z, Math.PI / 4, groundH(x, z), "tech"); };
const SMOKERS = [];
// the potters: the slow wheel, painting, drying, the two-chamber kiln
if (!LATE) { const F = site(300, -170, 16, 12), gy = F.gy; const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 16), MAT.clay), [wx, , wz] = gw(F, -3, 0, 0); wheel.position.set(wx, gy + 0.38, wz); scene.add(wheel); TECH_ANIM.push((t, dt) => wheel.rotation.y += dt * 2.2);
  put("tk:pivot", CYL_G, MAT.clay, ...gw(F, -3, 0, 0), 0.12, 0.35, 0.12); const pot = new THREE.Mesh(BOWL_G.clone().rotateX(Math.PI), MAT.pot); pot.position.set(wx, gy + 0.44, wz); pot.scale.setScalar(0.9); scene.add(pot); TECH_ANIM.push((t, dt) => pot.rotation.y += dt * 2.2);
  for (let k = 0; k < 18; k++) put("tk:drypot", k % 3 ? POT_G : BOWL_G, k % 2 ? MAT.pot : MAT.fired, ...gw(F, 1 + (k % 6) * 0.7, 0, -3 + Math.floor(k / 6) * 0.8), 0.7, k % 3 ? 0.7 : 0.9, 0.7, k);
  put("tk:mat", BOX_G, MAT.reedmat, ...gw(F, 2.8, 0, -2.2), 4.5, 0.02, 2.8);
  // the kiln: a firebox below, a perforated floor, the pots stacked in the domed chamber above
  const [kx, , kz] = gw(F, 4, 0, 3.5); put("tk:kilnbase", CYL_G, MAT.mud, kx, gy, kz, 2.6, 0.9, 2.6); put("tk:kilndome", new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.45), MAT.mud, kx, gy + 0.9, kz, 1.3, 1.1, 1.3);
  put("tk:firemouth", BOX_G, MAT.dark, ...gw(F, 4, 0, 2.15), 0.6, 0.5, 0.1); const fire = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.12), new THREE.MeshStandardMaterial({ color: 0xff7a20, emissive: 0xff5a10, emissiveIntensity: 1.3 })), [fx, , fz] = gw(F, 4, 0, 2.08); fire.position.set(fx, gy + 0.22, fz); scene.add(fire); TECH_ANIM.push(t => fire.material.emissiveIntensity = 1 + 0.5 * Math.abs(Math.sin(t * 3)));
  SMOKERS.push([kx, gy + 2.0, kz, 2.5]); for (let k = 0; k < 5; k++) put("tk:fuel", BOX_G, MAT.reed, ...gw(F, 5.6, 0, 1.5 + k * 0.3), 0.8, 0.25, 0.25);
  techJob("man", F, [[-3, 0.65, -3, 0, "sit", 30]]); techJob("woman", F, [[1.8, -1.2, 1.8, -2.2, "sitground", 22], [2.5, -1.2, 2.5, -2.2, "sitground", 18]], 4);
  techJob("man", F, [[4, 1.6, 4, 2.15, "kneel", 10], [5.6, 1.0, 5.6, 1.5, "sell", 4, null, "reeds"], [4, 1.6, 4, 2.15, "kneel", 8]], 9);
  techLabel(F, -3, 0, 1.0, "The slow wheel (tournette)", "A turntable of fired clay on a pivot, spun by hand: late Ubaid potters used it to finish and even out pots built up from coils, and to paint bands as the pot turned. The fast wheel came later, in the Uruk period.");
  techLabel(F, 2, -2.5, 1.0, "Painted pottery", "Ubaid ware: fine buff or greenish clay, painted before firing with dark brown or black geometric bands, zigzags, lozenges and dots, in iron-rich paint. The same style ran from the Gulf to Syria and Anatolia: the first such common culture of the Near East.");
  techLabel(F, 4, 3.5, 2.6, "The kiln", "A two-chamber updraft kiln: the fire (of reeds, brush, dung) in a pit below, its heat rising through a perforated clay floor into the domed chamber where the pots stand, reaching 900-1,000°C. Such kilns are known from Ubaid sites.");
  mark("The potters", F.x, F.z, "typical", "A potters' yard at the edge of the town, by the kilns (for the smoke and the risk of fire). Pottery was made in quantity: the Ubaid levels are full of it.", { y: 4, r: 12, range: 400 }); }
// brick-making by the canal: mud trodden with chaff, moulded, dried in the sun (the same in both periods)
{ const F = FR(BRICKYARD.x, BRICKYARD.z, Math.PI / 4, groundH(BRICKYARD.x, BRICKYARD.z), "tech"), gy = F.gy; put("tk:mudpit", CYL_G, M(0x6a5038), ...gw(F, -10, 0, -6), 5, 0.12, 5); put("tk:chaff", CYL_G, MAT.reed, ...gw(F, -14, 0, -9), 1.6, 0.7, 1.6);
  for (let k = 0; k < 4; k++) put("tk:mould", BOX_G, MAT.wood, ...gw(F, -4 + k * 0.6, 0, -6), 0.3, 0.1, 0.55);
  techJob("man", F, [[-10, -6, -10, -5, "walk", 14], [-9, -7, -9, -6, "walk", 12]]); techJob("man", F, [[-4.5, -5.2, -4.5, -6, "kneel", 9, null, "mud"], [-9.5, -4, -10, -6, "kneel", 4]], 3); techJob("child", F, [[-14, -8.2, -14, -9, "kneel", 6], [-10.5, -8, -10, -6, "sell", 4, null, "basket"]], 6);
  techLabel(F, -10, -6, 1.0, "The mixing pit", "Clay-rich mud from the canal bank, trodden with chopped straw or chaff to stop the bricks cracking as they dry."); techLabel(F, -4, -6, 0.8, "Brick moulds", "Wooden frames: the mud is pressed in, the mould lifted off, and the brick left to dry in the sun for a week or two. Ubaid bricks were long and flat; the temple used thousands.");
  mark("The brick yard", F.x, F.z, "typical", "Sun-dried mud brick was the building material of Mesopotamia from the Ubaid on: houses, walls, platforms, the temple. Rows of bricks drying by the canal.", { y: 4, r: 18, range: 400 }); }
// the harvest: reaping barley with clay sickles; sheaves; threshing by trampling cattle; winnowing
{ let best = null; for (let k = 0; k < 4000; k++) { const R = seeded(k), x = (R() - 0.5) * 2400, z = (R() - 0.5) * 2400, kk = rIdx(x, z); if (kk >= 0 && RAS[kk] === 5 && CROP[kk] === 1 && Math.hypot(x, z) < 1200) { best = [x, z]; break; } }
  if (best) { const F = FR(best[0], best[1], Math.PI / 4, groundH(...best), "tech"); for (let k = 0; k < 10; k++) put("tk:sheaf", new THREE.CylinderGeometry(0.16, 0.1, 1, 8).translate(0, 0.5, 0), M(0xd8b860), ...gw(F, -4 + (k % 5) * 1.2, 0, 3 + Math.floor(k / 5) * 1.0), 1, 0.7, 1, k, 0.45 + 0.2 * (k % 3));
      for (let k = 0; k < 5; k++) techJob(k % 2 ? "woman" : (LATE ? "worker" : "man"), F, [[-5 + k * 1.6, -2 - k * 0.3, -5 + k * 1.6, -6, "reap", 14, "sickle"], [-5 + k * 1.6, -3.5 - k * 0.3, -5 + k * 1.6, -6, "reap", 12, "sickle"]], k * 3);
      techJob("child", F, [[-2, 1.5, -4, 3, "kneel", 8], [-3, 3.5, -4, 3, "sell", 3, null, "sheaf"]], 2);
      if (LATE) techLabel(F, -3, -3, 1.2, "Copper sickles", "Sickles of copper or bronze now, or of flint blades set in bitumen: the clay sickles of the Ubaid have gone. The fields belong to the temple, the crown or families; harvest gangs are counted and fed by the scribes."); else techLabel(F, -3, -3, 1.2, "Clay sickles", "Sickles of fired clay, their edges sharp enough to cut straw: one of the commonest finds on Ubaid sites in southern Mesopotamia, where there is no stone. Flint blades set in bitumen were also used.");
      techLabel(F, -2, 3.5, 1.4, "Sheaves", "The barley is cut near the ear, tied in sheaves and carried to the threshing floor. Barley, which stands the salty soil better than wheat, was the staple: for bread, porridge and beer.");
      mark("The barley harvest", F.x, F.z, "typical", "Spring is harvest time in southern Mesopotamia: the barley sown in autumn, watered from the canals through the winter, is ripe by April or May.", { y: 4, r: 15, range: 500 }); } }
if (THRESH.length) { const [tx, tz] = THRESH[0], F = FR(tx, tz, 0, groundH(tx, tz), "tech"); put("tk:straw", CYL_G, M(0xd8c070), tx, groundH(tx, tz), tz, 9, 0.18, 9); put("tk:grain", new THREE.ConeGeometry(1, 1, 10).translate(0, 0.5, 0), M(0xc8a860), ...gw(F, 6, 0, 6), 1.4, 0.8, 1.4);
  THRESH.oxen = [0, 1, 2].map(k => k * 2.1); techJob("man", F, [[0, 0, 3, 0, "stand", 40, "staff"]]); techJob("woman", F, [[6.6, 5.2, 7, 4, "net", 9, "basket"], [6.2, 6.6, 7, 8, "net", 9, "basket"]], 4);
  techLabel(F, 0, 0, 1.4, "The threshing floor", "A circle of hard, swept ground: cattle are driven round and round over the spread sheaves, their hooves knocking the grain from the ears."); techLabel(F, 6, 6, 1.6, "Winnowing", "Tossing the threshed grain into the wind from baskets or wooden forks: the chaff blows away and the grain falls. The chaff is kept, for brick-making and fodder."); }
// boat-building and fishing on the water's edge nearest the town
const SHORE = (() => { for (let k = 0; k < 4000; k++) { const R = seeded(k + 9000), a = Math.atan2(LAGOON.z, LAGOON.x) + (R() - 0.5) * 1.6, r = 380 + R() * 900, x = Math.cos(a) * r, z = Math.sin(a) * r; if (groundH(x, z) > 0.25 && groundH(x, z) < 0.8 && rRect(x, z, 22, 16, 0, 0, true)) return [x, z, a]; } return [500, 400, 0.7]; })();
{ const [sx, sz, a] = SHORE, F = FR(sx, sz, a + Math.PI / 2, groundH(sx, sz), "tech"), gy = F.gy; rRect(sx, sz, 20, 14, a, 3);
  put("tk:bboat", RBOAT_G, boatReedM, ...gw(F, 0, 0.4, 0), 1.3, 0.8, 7.5); for (let k = 0; k < 6; k++) put("tk:bundle", CYL_G, MAT.reed, ...gw(F, -3, 0, -3 + k * 1.1), 0.28, 0.28, 4.5, 0, Math.PI / 2);
  put("tk:bitpot", POT_G, MAT.bitumen, ...gw(F, 3, 0, 1), 0.9, 0.7, 0.9); const fire = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.5, 6), new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })), [fx, , fz] = gw(F, 3, 0, 1); fire.position.set(fx, gy + 0.2, fz); scene.add(fire); TECH_ANIM.push(t => fire.scale.y = 0.8 + 0.4 * Math.sin(t * 11)); SMOKERS.push([fx, gy + 1.2, fz, 1]);
  techJob("man", F, [[-1.2, -1.5, 0, -1.5, "hammer", 12], [-1.2, 1.5, 0, 1.5, "hammer", 10]]); techJob("man", F, [[2.4, 1.6, 3, 1, "kneel", 8], [1.2, 0.5, 0, 0.5, "sell", 10]], 5); techJob("fisher", F, [[-3.6, -2, -3, -2, "kneel", 10, null, "reeds"], [-3.6, 2, -3, 2, "kneel", 10]], 8);
  techLabel(F, 0, 0, 1.8, "A reed boat", "Bundles of reeds bound tight with cord into a hull with high, curving ends: the boats of the marshes for thousands of years. A clay model of a boat with a socket for a mast was found in an Eridu grave, and a painted sail on an Ubaid pot from Kuwait: the earliest evidence of sailing anywhere.");
  techLabel(F, 3, 1, 1.3, "Bitumen", "Natural asphalt from seeps in the region, heated and mixed with sand, straw or mineral grit, smeared over the boat to make it watertight. Ubaid people also used it to haft tools, set inlays, and waterproof baskets and floors.");
  // fishermen at the water: a net cast from the bank, fish drying, nets mended with clay sinkers
  for (let k = 0; k < 4; k++) put("tk:rack", BOX_G, MAT.wood, ...gw(F, 6 + k * 0.9, 0, -4), 0.06, 1.6, 0.06); put("tk:rackbar", BOX_G, MAT.wood, ...gw(F, 7.4, 1.5, -4), 3, 0.06, 0.06); for (let k = 0; k < 10; k++) put("tk:dryfish", new THREE.ConeGeometry(0.06, 0.34, 5), MAT.fish, ...gw(F, 6.2 + k * 0.28, 1.25, -4), 1, 1, 1, 0, Math.PI);
  techJob("fisher", F, [[0, -6, 0, -12, "net", 18, "net"]], 0); techJob("fisher", F, [[7, -2, 7, -3, "sitground", 30]], 3);
  techLabel(F, 7, -4, 1.8, "Drying fish", "Fish split and hung to dry in the sun: carp, catfish, perch from the fresh water, and fish from the sea. Fish bones fill the Ubaid levels of Eridu."); techLabel(F, 7, -2, 0.9, "Net sinkers", "Nets of plant fibre weighted with sinkers of baked clay, pierced or grooved for the cord: a common find."); }
// spinning, weaving, grinding and baking in a courtyard near the temple
if (!LATE) { const yd = YARD_SPOTS.slice().sort((a, b) => Math.hypot(...a) - Math.hypot(...b))[3] || [60, 40], F = FR(yd[0], yd[1], Math.PI / 4, groundH(...yd), "tech");
  for (const [a, b] of [[-1.2, -1], [1.2, -1], [-1.2, 1.4], [1.2, 1.4]]) put("tk:peg", BOX_G, MAT.wood, ...gw(F, a, 0, b), 0.06, 0.25, 0.06); put("tk:warp", BOX_G, M(0xe0d6c0), ...gw(F, 0, 0.12, 0.2), 2.3, 0.01, 2.3); put("tk:beam", BOX_G, MAT.wood, ...gw(F, 0, 0.12, -1), 2.6, 0.06, 0.06);
  put("tk:quern", BOX_G, M(0x8a8478), ...gw(F, -2.6, 0, 2.6), 0.5, 0.18, 0.75); put("tk:flour", BOWL_G, MAT.pot, ...gw(F, -2.6, 0, 3.2), 1, 1, 1);
  techJob("woman", F, [[0, -1.6, 0, 0, "kneel", 40]]); techJob("woman", F, [[2.4, 1.2, 0, 0, "spin", 40]], 6); techJob("woman", F, [[-2.6, 2.1, -2.6, 2.7, "knead", 30]], 11);
  techLabel(F, 0, 0.2, 0.6, "The ground loom", "A horizontal loom pegged out on the ground, the warp stretched between two beams: wool from the flocks and linen from flax were woven so. Clay loom weights and spindle whorls are common Ubaid finds.");
  techLabel(F, 2.4, 1.2, 1.6, "Spinning", "Spinning thread with a drop spindle, a stick with a whorl of baked clay or stone as a flywheel; the fibre held on a distaff or wound round the wrist.");
  techLabel(F, -2.6, 2.6, 0.8, "The saddle quern", "Grain ground into flour by rubbing a hand stone back and forth on a larger one: hours of work every day, mostly women's. The flour is baked into flat loaves on the hot inner wall of the tannur oven."); }


const LATE_AG = []; let TAB_MAT = null;   // the later period's workers, created with the others below

// ---------- about 2040 BC: writing, seals, rations, and the works of the temple ----------
// The Third Dynasty of Ur ran the most documented state of the ancient world: scribes recorded every delivery of barley, wool, reed,
// bitumen and bricks, every worker's ration and day's labour, on clay tablets in Sumerian, in cuneiform (wedge-shaped signs pressed
// with a cut reed), each transaction sealed by the responsible official rolling his cylinder seal across the clay.
if (LATE) {
  const IN = TEMPLE.IN, Z = TEMPLE.ZIG, frIN = (lx, lz, rot = 0) => { const [x, z] = IN(lx, lz); return FR(x, z, Z.ry + rot, groundH(x, z), "tech"); };
  const TABLET_G = new THREE.BoxGeometry(0.07, 0.025, 0.1), tabM = TAB_MAT = M(0xb89870), ENV_G = new THREE.BoxGeometry(0.09, 0.04, 0.12);
  // the scribes, at work under a reed shade in the precinct court, by their house
  { const F = frIN(72, -45), gy = F.gy; for (const [a, b] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) put("tk:shadepost", CYL_G, MAT.palm, ...gw(F, a, 0, b), 0.12, 2.6, 0.12); put("tk:shade", BOX_G, MAT.reedmat, ...gw(F, 0, 2.55, 0), 6.6, 0.06, 6.6, Z.ry); put("tk:mat", BOX_G, MAT.reedmat, ...gw(F, 0, 0, 0), 5, 0.02, 5, Z.ry);
    for (let k = 0; k < 30; k++) put("tk:tablet", TABLET_G, tabM, ...gw(F, 1.8 + (k % 6) * 0.14, 0.45 + Math.floor(k / 6) * 0.0, -2 + Math.floor(k / 6) * 0.18), 1, 1, 1, Z.ry);   // tablets drying on a board
    put("tk:board", BOX_G, MAT.wood, ...gw(F, 2.15, 0, -1.65), 1.0, 0.44, 1.1, Z.ry); for (let k = 0; k < 3; k++) put("tk:archive", POT_G, MAT.pot, ...gw(F, -2.2 + k * 0.8, 0, 2.3), 0.9, 1.1, 0.9); put("tk:clay", CYL_G, M(0x9a7a5a), ...gw(F, -1.6, 0, -1.6), 0.5, 0.25, 0.5);
    for (const [u, v, r] of [[-0.8, -0.6, 0.4], [0.6, -0.8, -0.3], [-0.2, 0.9, Math.PI]]) techJob("scribe", F, [[u, v, u + Math.sin(r), v + Math.cos(r), "sitground", 30]], u * 7);
    techJob("official", F, [[1.2, 1.2, 0, 0, "kneel", 10], [2.6, -0.6, 2.15, -1.65, "sell", 6]], 3);
    techLabel(F, 0, -0.6, 1.2, "Cuneiform", "Writing: signs pressed into damp clay with the cut end of a reed, making wedge-shaped marks (Latin cuneus, a wedge). It began about 3300 BC as a bookkeeping tool at Uruk; by now it writes the Sumerian language in full: accounts, letters, laws, hymns, the stories of the gods. Scribes trained for years in the school, the 'tablet house'.");
    techLabel(F, 2.15, -1.65, 1.0, "Tablets drying", "Clay tablets the size of a palm, written on both sides, left to dry hard in the sun (only a few were baked). Most record deliveries and issues: so many litres of barley, so many days' work, so many bundles of reed.");
    techLabel(F, -1.4, 2.3, 1.4, "The archive", "Tablets filed in baskets and jars, labelled with clay tags: the records of the temple and the state. Tens of thousands of Ur III tablets survive.");
    techLabel(F, 1.2, 1.2, 1.0, "A cylinder seal", "A small cylinder of stone carved with a scene (an official led before a god or the king) and an inscription with its owner's name and office, rolled across the clay of a tablet or its envelope to sign and witness it. Officials wore them on a cord. Cylinder seals had been in use since the Uruk period, over a thousand years.");
    markUV2("The scribes", F.x, F.z, "typical", "The temple's scribes at their work in the court: writing receipts and accounts, checking the builders' rations, sealing the documents. Typical of an Ur III temple; who wrote here is not known.", 4, 10, 400); }
  // barley rations at the storehouses: measured out by the sila (about a litre), recorded on a tablet
  { const F = frIN(-66, -20, Math.PI / 2), gy = F.gy; for (let k = 0; k < 4; k++) put("tk:sack", new THREE.SphereGeometry(0.35, 7, 5).scale(1, 1.2, 1).translate(0, 0.4, 0), MAT.cloth, ...gw(F, -1.5 + k * 0.5, 0, -1.2), 1, 1, 1); put("tk:measure", CYL_G, MAT.wood, ...gw(F, 0, 0, 0), 0.5, 0.45, 0.5); put("tk:heap", new THREE.ConeGeometry(1, 1, 10).translate(0, 0.5, 0), M(0xd0b068), ...gw(F, -1, 0, 0.6), 0.9, 0.6, 0.9);
    techJob("worker", F, [[0, -0.6, 0, 0, "kneel", 12]]); techJob("scribe", F, [[1.2, -0.8, 0, 0, "sitground", 40]], 4);
    for (let k = 0; k < 6; k++) techJob(k % 2 ? "woman" : "worker", F, [[0, 1.0 + k * 0.9, 0, 0, "stand", 20 + k * 3], [0, 0.8, 0, 0, "kneel", 5, null, "basket"], [8 + k, 14 + k, 0, 0, "walk", 2, null, "basket"]], k * 9);
    techLabel(F, 0, 0, 1.0, "Barley rations", "Workers of the temple and the state were paid in barley: about 60 sila (roughly 60 litres) a month for a working man, 30 for a woman, less for children, with wool or cloth once a year and oil. A scribe records each issue.");
    techLabel(F, 1.2, -0.8, 1.0, "Recording the issue", "Each ration list names the workers, their gang and their foreman, and the amount; the tablet is sealed and filed. From such lists historians know how many people worked, and how they were organised."); }
  // building the ziggurat: bricks and bitumen up the ramp; bricklayers on the scaffolds
  { const F = FR(0, 0, Z.ry, Z.base, "tech"), rampFoot = gw(F, -Z.w1 / 2 - 50, 0, 12), rampTop = gw(F, -Z.w1 / 2 + 2, 0, 12), stackP = gw(F, -Z.w1 / 2 - 54, 0, 8);
    for (let k = 0; k < 10; k++) put("tk:bricks", BOX_G, M(0x9a6a46), ...gw(F, -Z.w1 / 2 - 56 + (k % 5) * 1.1, 0, 6 + Math.floor(k / 5) * 1.2), 1.0, 0.6, 0.8, Z.ry);
    const [cx, , cz] = gw(F, -Z.w1 / 2 - 52, 0, 22); put("tk:cauldron", POT_G, MAT.bitumen, cx, groundH(cx, cz), cz, 1.4, 0.9, 1.4); SMOKERS.push([cx, groundH(cx, cz) + 1.2, cz, 1.5]);
    for (let k = 0; k < 10; k++) { const top = gw(F, -Z.w1 / 2 + 2 + (k % 3), 0, 6 + k * 1.1), P = [[stackP[0], stackP[2]], [rampFoot[0], rampFoot[2]], [rampTop[0], rampTop[2]], [top[0], top[2]]];
      LATE_AG.push({ role: k % 3 ? "worker" : "woman", carry: P, ph: k * 31 }); }
    for (let k = 0; k < 8; k++) { const [x, , z] = gw(F, -Z.w1 / 2 - 1.5, 0, -Z.d1 / 2 + 10 + (k % 4) * 13), y = Z.base + 2.5 + 2.6 * Math.floor(k / 4) + 0.04; LATE_AG.push({ role: "worker", fixed: [x, z, Z.ry + Math.PI / 2], kind: "hammer", y }); }
    LATE_AG.push({ role: "official", fixed: [rampFoot[0] + 3, rampFoot[2] - 3, Z.ry], kind: "talk" });
    markUV2("Bricks stamped with the king's name", ...[stackP[0], stackP[2]], "known", "Many of the ziggurat's baked bricks carry a stamped inscription in cuneiform naming Amar-Sin, king of Ur, king of the four quarters of the world, who built the Abzu for Enki: Safar and Lloyd found them here. Kings built temples for the gods, and said so on every brick.", 3, 6, 200);
    markUV2("Boiling bitumen", cx, cz, "known", "Bitumen heated in a cauldron, mixed with sand or chopped straw, for mortar between the baked bricks and for waterproofing. It came down the Euphrates from the seeps at Hit.", 2.5, 5, 150); }
  // the brick kiln and stamping, at the brick yard by the canal
  { const F = FR(BRICKYARD.x + 30, BRICKYARD.z - 25, Math.PI / 4, groundH(BRICKYARD.x + 30, BRICKYARD.z - 25), "tech"), gy = F.gy;
    put("tk:kiln", BOX_G, MAT.mud, ...gw(F, 0, 0, 0), 6, 3.2, 5, Math.PI / 4); for (let k = 0; k < 3; k++) { put("tk:firemouth", BOX_G, MAT.dark, ...gw(F, -1.8 + k * 1.8, 0, 2.52), 0.7, 0.8, 0.06, Math.PI / 4); } SMOKERS.push([F.x, gy + 3.6, F.z, 3]);
    for (let k = 0; k < 18; k++) put("tk:stamped", BOX_G, M(0x9a6a46), ...gw(F, 5 + (k % 6) * 0.38, 0, -2 + Math.floor(k / 6) * 0.38), 0.33, 0.08, 0.33, Math.PI / 4);
    techJob("worker", F, [[5.6, -2.6, 5.6, -2, "hammer", 14], [5.0, -2.6, 5.0, -2, "hammer", 12]]); techJob("worker", F, [[0, 3.4, 0, 2.5, "kneel", 10], [-2, 4.5, -3, 6, "sell", 4, null, "reeds"]], 5);
    techLabel(F, 0, 0, 3.8, "The brick kiln", "Bricks for the casing are fired in kilns to over 900°C, which makes them hard and waterproof. Fuel (reeds, brush, dung, palm wood) was the great cost, so baked brick went only where weather and water would attack.");
    techLabel(F, 5.5, -2, 1.0, "Stamping the bricks", "Each damp brick is pressed with a wooden or baked-clay stamp carved (in reverse) with the king's inscription, before drying and firing."); }
  // the coppersmith: casting copper and bronze in moulds
  { const yd = LATE_SQ[0] || [180, 0], F = FR(yd[0], yd[1], Math.PI / 4, groundH(...yd), "tech"), gy = F.gy;
    put("tk:furnace", CYL_G, MAT.clay, ...gw(F, 0, 0, 0), 0.9, 0.6, 0.9); const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 10), new THREE.MeshStandardMaterial({ color: 0xff7a20, emissive: 0xff5a10, emissiveIntensity: 1.4 })), [gx, , gz] = gw(F, 0, 0, 0); glow.position.set(gx, gy + 0.62, gz); scene.add(glow); TECH_ANIM.push(t => glow.material.emissiveIntensity = 1 + 0.6 * Math.abs(Math.sin(t * 4)));
    for (let k = 0; k < 4; k++) put("tk:mould", BOX_G, M(0x8a8478), ...gw(F, 1.2 + k * 0.4, 0, 0.8), 0.32, 0.1, 0.5); put("tk:ingots", BOX_G, M(0xb86a3a, { metalness: 0.6, roughness: 0.4 }), ...gw(F, -1.2, 0, 1.0), 0.6, 0.1, 0.3);
    techJob("man", F, [[-0.8, 0, 0, 0, "kneel", 14], [1.4, 0.2, 1.4, 0.8, "kneel", 8]]); techJob("child", F, [[0.7, -0.7, 0, 0, "kneel", 30]], 6);
    techLabel(F, 0, 0, 1.0, "The furnace", "A small clay furnace blown hard through reed blowpipes (or bellows of skin), hot enough to melt copper in a clay crucible. Copper came by sea from Magan (Oman) and Dilmun (Bahrain); tin, for bronze, from much further east.");
    techLabel(F, 1.6, 0.8, 0.6, "Moulds", "Open moulds of stone or clay: the molten metal poured in to cast axes, chisels, sickles, spearheads, pins and vessels. Metal tools have replaced the clay sickles of the Ubaid.");
    markUV2("The coppersmith", F.x, F.z, "typical", "A smith casting copper and bronze tools in a courtyard. Craftsmen of every kind worked for the temples and the state, and for themselves.", 3, 8, 300); }
  // the potter at the fast wheel, and the weavers of the temple
  { const yd = LATE_SQ[1] ? [LATE_SQ[1][0] - 7, LATE_SQ[1][1] + 3] : [0, 200], F = FR(yd[0], yd[1], Math.PI / 4, groundH(...yd), "tech"), gy = F.gy;
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.08, 16), MAT.clay), [wx, , wz] = gw(F, 0, 0, 0); wheel.position.set(wx, gy + 0.42, wz); scene.add(wheel); TECH_ANIM.push((t, dt) => wheel.rotation.y += dt * 9);
    for (let k = 0; k < 24; k++) put("tk:bowls", BOWL_G, MAT.pot, ...gw(F, 1 + (k % 6) * 0.4, 0, -1 + Math.floor(k / 6) * 0.4), 0.6, 0.8, 0.6);
    techJob("man", F, [[0, 0.7, 0, 0, "sit", 40]]); techLabel(F, 0, 0, 1.0, "The fast wheel", "A heavy wheel kept spinning fast, so the potter can throw a pot from a lump of clay in a minute: since the Uruk period pottery has been made in quantity, plain and quick, like these conical bowls.");
    const F2 = FR(yd[0] + 14, yd[1] - 6, Math.PI / 4, groundH(yd[0] + 14, yd[1] - 6), "tech"); for (let q = 0; q < 3; q++) { for (const [a, b] of [[-1, -1], [1, -1], [-1, 1.4], [1, 1.4]]) put("tk:peg", BOX_G, MAT.wood, ...gw(F2, a + q * 3, 0, b), 0.06, 0.25, 0.06); put("tk:warp", BOX_G, M(0xe0d6c0), ...gw(F2, q * 3, 0.12, 0.2), 1.9, 0.01, 2.3); techJob("woman", F2, [[q * 3, -1.6, q * 3, 0, "kneel", 40]], q * 5); }
    techLabel(F2, 3, 0, 0.8, "The weavers", "Wool cloth was the great industry of Ur III: the temples and the state employed thousands of women weavers in workshops, paid in rations; the cloth went to their people and abroad, traded for metal, timber and stone.");
    markUV2("Potter and weavers", F.x, F.z, "typical", "A potter at the fast wheel, and women weaving at horizontal looms. Typical of the time.", 3, 10, 300); } }
function markUV2(name, x, z, tag, text, y, r, range) { return mark(name, x, z, tag, text, { y, r, range }); }

// ---------- writing cuneiform: a scribe writes a receipt for barley, sign by sign ----------
// The text follows the standard form of thousands of Ur III receipts; it is composed for the scene, not copied from one tablet:
// "5 gur of barley, from Lu-Enki, Atu received. Year: Amar-Sin the king destroyed Urbilum" (Amar-Sin's second year). The sign shapes are
// outlines taken from the Noto Sans Cuneiform font, which follows the standard Unicode forms: close to the script of the time, not a scribe's hand.
const CUNE = {"5ash":[1309,"M100 317Q105 343 108 372Q110 401 110 432Q110 461 108 492Q105 522 100 552Q127 537 174 520Q221 502 276 486Q331 470 386 460Q440 449 482 449Q481 475 479 501Q477 527 472 552Q499 537 544 520Q590 502 643 486Q696 470 749 460Q802 449 844 449Q843 475 841 501Q839 527 834 552Q862 537 908 520Q953 502 1007 486Q1061 469 1114 459Q1167 449 1209 449V420Q1167 420 1114 410Q1061 400 1007 384Q953 367 908 350Q862 332 834 317Q839 340 841 366Q843 392 844 420Q802 420 749 410Q696 399 643 383Q590 367 544 350Q499 332 472 317Q477 340 479 366Q481 392 482 420Q440 420 386 410Q331 399 276 383Q221 367 174 350Q127 332 100 317ZM100 68Q105 94 108 123Q110 152 110 183Q110 212 108 242Q105 273 100 303Q127 288 174 270Q221 253 276 237Q331 221 386 210Q440 200 482 200Q481 226 479 252Q477 278 472 303Q500 288 546 270Q591 253 645 236Q699 220 752 210Q805 200 847 200V171Q805 171 752 161Q699 151 645 134Q591 118 546 100Q500 83 472 68Q477 91 479 117Q481 143 482 171Q440 171 386 160Q331 150 276 134Q221 118 174 100Q127 83 100 68Z"],"she":[903,"M785 -66Q709 2 657 44Q605 86 560 119Q580 136 612 165Q645 194 683 231Q721 268 757 308Q693 364 647 402Q601 439 560 469Q582 488 618 520Q653 551 694 592Q735 632 772 675L792 664Q758 603 734 555Q709 507 686 469Q703 441 732 397Q762 353 803 299L785 284L778 290Q750 237 728 196Q706 154 686 119Q703 91 732 47Q762 3 803 -51ZM325 -66Q249 2 197 44Q145 86 100 119Q120 136 152 165Q185 194 223 231Q261 268 297 308Q233 364 187 402Q141 439 100 469Q122 488 158 520Q193 551 234 592Q275 632 312 675L332 664Q298 603 274 555Q249 507 226 469Q243 441 272 397Q302 353 343 299L325 284L318 290Q290 237 268 196Q246 154 226 119Q243 91 272 47Q302 3 343 -51ZM393 332Q350 371 324 394Q298 418 278 434Q258 451 231 469Q249 485 270 501Q290 517 320 540Q349 564 393 603L408 593Q386 559 370 528Q355 498 339 469Q355 441 370 410Q386 380 408 345ZM503 332Q460 371 434 394Q408 418 388 434Q368 451 341 469Q359 485 380 501Q400 517 430 540Q459 564 503 603L518 593Q496 559 480 528Q465 498 449 469Q465 441 480 410Q496 380 518 345ZM613 332Q570 371 544 394Q518 418 498 434Q478 451 451 469Q469 485 490 501Q510 517 540 540Q569 564 613 603L628 593Q606 559 590 528Q575 498 559 469Q575 441 590 410Q606 380 628 345ZM393 -18Q350 21 324 44Q298 68 278 84Q258 101 231 119Q249 135 270 151Q290 167 320 190Q349 214 393 253L408 243Q386 209 370 178Q355 148 339 119Q355 91 370 60Q386 30 408 -5ZM503 -18Q460 21 434 44Q408 68 388 84Q368 101 341 119Q359 135 380 151Q400 167 430 190Q459 214 503 253L518 243Q496 209 480 178Q465 148 449 119Q465 91 480 60Q496 30 518 -5ZM613 -18Q570 21 544 44Q518 68 498 84Q478 101 451 119Q469 135 490 151Q510 167 540 190Q569 214 613 253L628 243Q606 209 590 178Q575 148 559 119Q575 91 590 60Q606 30 628 -5Z"],"gur":[1306,"M624 -112Q624 -16 621 69Q507 60 408 48Q308 36 230 22Q151 8 100 -6Q112 45 112 99Q112 153 100 210Q151 196 229 182Q307 168 406 156Q505 144 617 134Q612 234 603 319Q594 404 583 477Q426 464 300 444Q174 424 100 404Q112 455 112 509Q112 563 100 620Q172 600 294 580Q417 561 571 547Q561 603 550 650Q540 697 529 736Q580 724 634 724Q688 724 745 736Q734 695 722 646Q711 596 700 537Q780 532 864 528Q949 525 1036 525Q1026 587 1014 640Q1002 693 990 736Q1041 724 1095 724Q1149 724 1206 736Q1183 653 1161 534Q1139 414 1125 254Q1111 94 1111 -112H1085Q1085 -59 1084 -8Q1083 42 1081 89Q972 89 863 84Q754 80 653 72Q650 -15 650 -112ZM1079 115Q1074 228 1064 324Q1054 420 1041 499Q951 498 863 494Q775 491 692 486Q680 411 670 323Q661 235 656 131Q757 124 864 120Q970 115 1079 115Z"],"ki":[1288,"M644 -209 628 -194Q597 -164 552 -122Q508 -81 456 -34Q405 14 352 61Q300 108 252 149Q203 190 164 220Q124 249 100 261Q133 280 160 302Q187 325 213 357L205 350L189 365Q220 404 262 456Q305 507 350 562Q396 618 436 670Q477 723 506 766Q535 808 544 832Q590 773 643 740Q696 772 743 832Q752 808 781 766Q810 723 850 670Q891 618 936 562Q982 507 1024 456Q1067 404 1098 365L1082 350L1079 352Q1105 322 1131 300Q1157 279 1188 261Q1164 249 1124 218Q1083 188 1032 145Q982 102 928 53Q873 4 820 -44Q766 -93 721 -136Q676 -179 644 -209ZM642 -176Q677 -133 729 -72Q781 -11 836 54Q778 48 720 39Q661 30 613 20Q565 9 535 -3Q541 29 541 69Q541 107 535 140Q562 129 615 118Q668 108 734 99Q799 90 862 85Q888 117 914 148Q939 179 961 208Q903 203 838 196Q774 190 713 182Q652 175 605 166Q558 158 535 149Q541 181 541 221Q541 259 535 292Q555 284 605 276Q655 267 721 260Q787 253 856 247Q926 241 984 237Q1016 278 1039 311Q1062 344 1069 362L1061 369Q1019 365 960 360Q902 355 838 348Q773 342 712 334Q652 327 605 319Q558 311 535 302Q541 334 541 374Q541 412 535 445Q553 438 596 430Q640 423 698 416Q756 409 819 403Q882 397 941 393Q1000 389 1043 387Q1011 417 974 450Q937 483 899 517Q833 510 762 500Q690 491 630 480Q570 468 535 454Q541 486 541 526Q541 564 535 597Q555 589 592 580Q628 572 675 565Q722 558 772 552Q823 546 871 542Q807 598 746 646Q685 694 643 718Q605 696 552 654Q498 612 438 560Q378 509 320 457Q263 405 218 362Q226 342 253 304Q280 265 319 216Q358 166 403 112Q448 57 492 4Q537 -50 576 -96Q616 -143 642 -176Z"],"lu2":[1607,"M669 -151Q669 -110 667 -65Q665 -20 661 23Q547 -7 450 -36Q353 -64 282 -88Q212 -113 176 -132Q175 -73 164 -20Q154 33 131 80Q136 79 141 79Q146 79 151 79Q149 118 146 176Q143 235 138 300Q133 366 128 428Q122 489 115 535Q108 581 100 600Q133 594 163 594Q195 594 225 600Q218 581 211 546Q204 510 199 465Q226 485 246 505Q265 525 282 548Q291 526 320 486Q349 447 389 398Q429 348 472 296Q516 245 556 199Q595 153 622 120Q630 121 638 122Q645 123 652 124Q645 179 638 221Q631 263 624 283Q650 277 675 277Q687 277 699 278Q711 280 724 282V283Q748 277 774 277Q799 277 826 283Q850 277 875 277Q900 277 927 283Q922 268 916 236Q910 204 905 160Q1040 180 1180 203Q1319 226 1453 248Q1093 372 842 444Q592 517 443 532Q504 619 522 734Q574 695 668 643Q761 591 888 529Q1016 467 1172 398Q1329 330 1507 259V231Q1365 199 1207 162Q1049 124 897 85Q892 28 888 -34Q884 -95 882 -151H870Q870 -97 866 -38Q863 20 858 75L794 59Q789 7 786 -47Q783 -101 781 -151H769Q769 -103 766 -52Q764 0 759 49L691 31Q687 -15 684 -61Q682 -107 681 -151ZM437 97 601 117Q570 146 526 186Q481 227 432 271Q384 315 338 355Q291 395 254 424Q218 452 199 461Q194 416 190 366Q185 315 181 265Q205 283 223 302Q241 321 257 343Q267 318 296 276Q325 235 363 188Q401 141 437 97ZM803 145Q814 147 826 148Q837 150 849 152Q843 196 837 230Q831 264 825 281Q820 265 814 228Q808 192 803 145ZM701 130 750 137Q744 185 738 223Q731 261 725 280Q719 261 713 222Q707 182 701 130ZM166 79Q208 78 265 82Q322 85 390 92Q350 127 310 160Q270 193 236 218Q202 243 180 254Z"],"an":[1048,"M494 -112Q494 -15 490 72Q487 159 481 236Q420 157 376 89Q332 21 301 -33Q246 56 148 120Q202 151 270 195Q337 239 417 300Q318 287 239 270Q160 254 100 237Q112 294 112 348Q112 402 100 453Q153 438 220 424Q287 409 369 397Q304 445 248 481Q191 517 144 544Q242 609 297 697Q325 648 364 586Q404 525 457 454Q444 541 429 611Q414 681 399 736Q450 724 504 724Q558 724 615 736Q598 674 582 592Q565 511 551 408Q612 459 678 520Q744 581 815 652L833 634Q762 563 702 498Q642 432 590 371Q669 365 758 362Q848 358 948 358V332Q840 332 744 328Q649 324 566 316Q620 251 686 179Q751 107 829 30L811 12Q736 86 667 150Q598 213 535 266Q528 184 524 90Q520 -5 520 -112Z"],"en":[1129,"M291 -161Q281 -110 268 -82Q256 -54 243 -35Q230 -16 217 6Q189 -1 161 -11Q133 -21 100 -33Q109 20 109 72Q109 124 100 182Q144 166 188 154Q231 141 288 131Q345 121 428 114Q510 107 632 101Q634 101 634 103Q627 206 620 280Q613 355 606 409Q600 463 592 504Q585 546 576 582Q568 617 558 654Q548 690 535 736Q586 724 640 724Q694 724 751 736Q741 699 732 665Q723 631 715 594Q735 590 766 584Q796 578 829 573Q820 612 810 650Q799 687 785 736Q836 724 890 724Q944 724 1001 736Q989 691 978 651Q968 611 960 566Q951 521 944 463Q938 405 932 326Q927 248 923 139Q943 159 963 180Q983 201 1002 223L1019 213Q990 161 969 120Q948 79 928 47Q942 23 968 -14Q993 -52 1029 -99L1013 -112Q977 -80 948 -55Q919 -30 894 -10H892V-8Q873 8 856 21Q838 34 821 47L884 102Q883 131 880 157Q878 183 876 207Q846 203 814 198Q782 194 755 189Q731 145 713 110Q695 76 678 47Q692 23 718 -14Q743 -52 779 -99L763 -112Q727 -80 698 -55Q669 -30 644 -10H642V-8Q623 8 606 21Q588 34 571 47L590 63Q490 52 422 43Q353 34 306 26Q258 17 219 6Q239 2 259 0Q279 -1 300 -1Q321 -1 342 1Q364 3 388 7Q375 -15 362 -34Q348 -54 336 -82Q324 -110 313 -161ZM673 139 713 180 698 175Q700 186 701 196Q702 207 702 218Q702 238 698 255Q709 250 738 244Q768 238 805 232Q842 226 875 222L866 321Q833 316 798 310Q763 305 736 300Q709 295 698 290Q700 301 701 312Q702 322 702 333Q702 353 698 370Q708 366 735 360Q762 354 797 348Q832 343 865 338Q862 365 860 389Q857 413 854 434Q822 430 790 425Q757 420 732 415Q708 410 698 405Q700 416 701 426Q702 437 702 448Q702 468 698 485Q708 481 732 476Q756 470 788 465Q819 460 850 455Q846 481 842 504Q839 526 834 546Q794 540 756 534Q719 528 702 522Q692 458 685 368Q678 277 673 139Z"],"ta":[1387,"M1164 -158Q1164 -90 1160 12Q1156 113 1148 225Q1116 247 1080 270Q1044 294 1005 319Q938 263 870 203Q801 143 739 86Q677 29 628 -20Q580 -69 552 -104Q507 3 429 71Q323 64 242 48Q160 33 100 13Q106 49 106 92Q106 135 100 171Q172 147 274 130Q376 113 515 108L528 114V583L516 588Q377 584 274 567Q172 550 100 526Q106 562 106 605Q106 648 100 684Q160 664 242 649Q323 634 429 626Q507 694 552 801Q581 766 630 716Q678 667 740 610Q801 553 868 494Q936 435 1002 380Q1036 402 1068 422Q1100 443 1129 462Q1117 581 1102 684Q1088 787 1071 848Q1122 836 1176 836Q1230 836 1287 848Q1276 806 1264 732Q1253 659 1242 566Q1232 473 1223 371Q1214 269 1208 170Q1201 71 1198 -14Q1194 -99 1194 -158ZM558 128Q647 172 751 230Q855 289 954 350Q856 410 752 468Q648 526 558 569ZM1145 266Q1143 305 1140 344Q1136 384 1132 422Q1110 406 1087 388Q1064 369 1041 349Q1068 327 1094 306Q1121 285 1145 266Z"],"a":[727,"M513 -112Q504 -22 494 48Q484 118 472 176Q461 233 446 283Q431 333 410 383Q434 379 458 376Q482 373 507 373Q484 511 459 598Q434 686 411 736Q440 732 468 730Q497 727 527 727Q552 727 577 729Q602 731 627 736Q608 688 578 596Q549 504 534 373Q556 374 578 376Q601 379 626 383Q592 300 570 180Q547 61 539 -112ZM195 -112Q195 93 181 253Q167 413 145 533Q123 653 100 736Q151 724 205 724Q259 724 316 736Q293 653 271 534Q249 414 235 254Q221 94 221 -112Z"],"tu":[1836,"M1614 -112Q1614 -80 1612 -41Q1611 -2 1608 40Q1458 57 1348 67Q1238 77 1156 82Q1075 86 1010 86Q943 86 886 82Q830 78 768 70Q801 154 801 253Q801 261 801 269Q801 277 800 284Q830 271 862 258Q894 244 930 230Q926 253 917 273Q908 293 897 312Q905 311 942 320Q978 329 1033 345Q978 360 942 369Q905 378 897 378Q907 395 916 413Q924 431 928 451Q893 438 862 424Q830 411 800 398Q801 406 801 414Q801 422 801 429Q801 528 768 612Q829 605 886 600Q943 595 1010 595Q1070 595 1144 599Q1218 603 1315 612Q1412 621 1541 634Q1536 667 1530 693Q1525 719 1520 736Q1571 724 1625 724Q1679 724 1736 736Q1727 705 1716 646Q1706 588 1695 512Q1684 436 1674 351Q1665 266 1657 181Q1649 96 1644 20Q1640 -55 1640 -112ZM785 334Q709 402 657 444Q605 486 560 519Q582 538 618 570Q653 601 694 642Q735 682 772 725L792 714Q758 653 734 605Q709 557 686 519Q703 491 732 447Q762 403 803 349ZM325 334Q249 402 197 444Q145 486 100 519Q122 538 158 570Q193 601 234 642Q275 682 312 725L332 714Q298 653 274 605Q249 557 226 519Q243 491 272 447Q302 403 343 349ZM613 382Q570 421 544 444Q518 468 498 484Q478 501 451 519Q469 535 490 551Q510 567 540 590Q569 614 613 653L628 643Q606 609 590 578Q575 548 559 519Q575 491 590 460Q606 430 628 395ZM503 382Q460 421 434 444Q408 468 388 484Q368 501 341 519Q359 535 380 551Q400 567 430 590Q459 614 503 653L518 643Q496 609 480 578Q465 548 449 519Q465 491 480 460Q496 430 518 395ZM393 382Q350 421 324 444Q298 468 278 484Q258 501 231 519Q249 535 270 551Q290 567 320 590Q349 614 393 653L408 643Q386 609 370 578Q355 548 339 519Q355 491 370 460Q386 430 408 395ZM1144 377Q1212 397 1285 420Q1358 442 1430 464Q1501 487 1561 507L1547 602Q1401 577 1292 553Q1184 529 1104 506Q1023 484 960 462Q1018 433 1144 377ZM1597 189Q1590 264 1582 340Q1573 417 1564 486Q1488 456 1398 418Q1307 381 1221 344Q1287 316 1355 288Q1423 259 1486 234Q1548 208 1597 189ZM785 -56Q709 12 657 54Q605 96 560 129Q582 148 618 180Q653 211 694 252Q735 292 772 335L792 324Q758 263 734 215Q709 167 686 129Q703 101 732 57Q762 13 803 -41ZM325 -56Q249 12 197 54Q145 96 100 129Q122 148 158 180Q193 211 234 252Q275 292 312 335L332 324Q298 263 274 215Q249 167 226 129Q243 101 272 57Q302 13 343 -41ZM1606 70Q1605 94 1602 120Q1600 145 1598 170Q1542 190 1466 214Q1389 239 1306 264Q1223 290 1147 312Q1079 283 1028 260Q976 236 951 223Q1018 199 1106 174Q1194 150 1316 124Q1438 98 1606 70ZM503 -8Q460 31 434 54Q408 78 388 94Q368 111 341 129Q359 145 380 161Q400 177 430 200Q459 224 503 263L518 253Q496 219 480 188Q465 158 449 129Q465 101 480 70Q496 40 518 5ZM613 -8Q570 31 544 54Q518 78 498 94Q478 111 451 129Q469 145 490 161Q510 177 540 200Q569 224 613 263L628 253Q606 219 590 188Q575 158 559 129Q575 101 590 70Q606 40 628 5ZM393 -8Q350 31 324 54Q298 78 278 94Q258 111 231 129Q249 145 270 161Q290 177 320 200Q349 224 393 263L408 253Q386 219 370 188Q355 158 339 129Q355 101 370 70Q386 40 408 5Z"],"shu":[1037,"M100 -127Q103 -117 106 -98Q108 -78 110 -58Q112 -39 112 -30Q112 -4 110 30Q107 63 100 89Q132 80 167 72Q202 63 231 56Q233 69 234 82Q235 94 235 107Q235 123 234 139Q232 155 227 172Q240 167 280 160Q320 152 378 145Q437 138 508 132Q579 125 656 120Q732 116 806 115Q804 148 802 182Q799 216 795 250Q732 249 660 244Q588 240 517 234Q446 227 385 220Q324 213 282 206Q240 199 227 194Q230 213 232 232Q235 250 235 269Q235 285 233 301Q231 317 227 333Q240 328 278 321Q317 314 374 306Q431 299 500 292Q570 286 645 282Q720 277 793 276L778 411Q715 409 644 404Q574 400 506 394Q437 387 378 380Q320 373 280 366Q240 360 227 355Q230 374 232 392Q235 411 235 430Q235 446 233 462Q231 478 227 494Q243 487 296 478Q349 470 426 461Q504 452 594 446Q684 439 774 437Q770 472 765 506Q760 540 755 571Q693 569 625 564Q557 559 492 553Q426 547 370 540Q315 533 277 527Q239 521 227 516Q230 535 232 554Q235 572 235 591Q235 607 233 623Q231 639 227 655Q242 649 292 640Q343 632 416 624Q490 615 576 608Q663 602 750 599Q735 682 721 736Q751 729 780 726Q808 723 834 723Q888 723 937 736Q921 677 906 596Q892 516 880 424Q868 333 860 238Q851 143 846 53Q842 -37 842 -112H816Q816 -68 814 -16Q812 35 808 90Q745 89 672 84Q598 80 524 74Q451 67 388 60Q325 52 283 45Q346 32 432 20Q518 8 613 1Q708 -6 798 -6V-32Z"],"ba":[994,"M773 -112Q773 -93 773 -75Q773 -57 772 -40Q659 -2 573 21Q487 44 421 56Q355 69 302 74Q248 79 200 81Q151 83 100 86Q159 184 170 291Q212 262 252 234Q291 207 336 179Q381 151 440 122Q500 92 580 59Q661 26 772 -12Q771 69 766 142Q762 215 756 281Q701 275 644 266Q586 257 542 248Q497 239 481 233Q482 248 482 264Q483 281 483 297Q483 314 482 330Q482 346 481 362Q497 356 541 346Q585 337 642 328Q698 319 753 313Q745 393 734 460Q724 528 713 586Q573 533 474 484Q375 436 303 392Q231 347 170 305Q159 412 100 510Q174 514 258 522Q343 530 452 552Q561 574 706 617Q699 650 692 680Q685 710 678 736Q729 724 783 724Q837 724 894 736Q873 660 852 554Q832 447 818 307Q823 306 829 306Q835 306 840 306V289L816 287Q808 201 804 102Q799 2 799 -112Z"],"ti":[1667,"M845 -112Q845 88 831 245Q817 402 797 521Q760 460 728 410Q696 361 671 318Q694 277 737 213Q780 149 840 70L814 49Q746 108 693 153Q640 198 596 234Q552 270 511 300Q375 290 278 266Q181 242 100 210Q112 267 112 321Q112 375 100 426Q181 395 277 370Q373 346 509 336Q542 363 588 402Q635 440 686 487Q738 534 785 584Q777 628 768 666Q759 704 750 736Q801 724 855 724Q909 724 966 736Q948 671 930 584Q913 497 899 386Q910 382 945 376Q980 370 1028 364Q1076 358 1128 353Q1180 348 1226 344Q1272 341 1302 341Q1336 367 1379 402Q1422 437 1466 476Q1510 516 1545 556L1567 544Q1541 486 1506 430Q1472 375 1447 334Q1463 314 1484 283Q1505 252 1527 217Q1549 182 1567 149L1545 134Q1508 169 1466 204Q1424 240 1382 272Q1341 303 1305 326Q1276 326 1230 322Q1183 319 1130 314Q1077 308 1028 302Q979 296 944 290Q909 285 898 280Q900 294 902 308Q904 322 904 336Q904 359 898 384Q886 282 878 158Q871 35 871 -112Z"],"mu":[1391,"M473 -189Q414 -136 372 -94Q329 -52 294 -18Q260 15 225 40Q247 59 282 87Q316 115 357 152Q398 188 438 230Q324 218 238 204Q151 191 100 177Q112 234 112 288Q112 342 100 393Q150 378 236 364Q323 350 436 339Q366 404 320 450Q275 497 229 531Q254 553 296 586Q337 620 385 664Q433 708 477 759L501 746Q461 675 432 625Q403 575 377 531Q402 490 428 444Q454 397 491 333L602 324Q551 371 513 409Q475 447 444 477Q412 507 379 531Q404 553 446 586Q487 620 535 664Q583 708 627 759L651 746Q611 675 582 625Q553 575 527 531Q553 488 580 439Q608 390 648 321Q786 311 944 306Q1101 301 1268 301V269Q1099 269 940 263Q782 257 643 247Q604 180 576 132Q549 83 523 40Q549 -4 578 -54Q607 -104 647 -175L623 -189Q564 -136 522 -94Q479 -52 444 -18Q410 15 375 40Q398 60 436 90Q473 120 516 160Q560 199 602 244Q571 242 542 240Q513 237 485 234Q450 172 424 126Q397 81 373 40Q399 -4 428 -54Q457 -104 497 -175ZM1267 302Q1208 355 1166 397Q1123 439 1088 472Q1054 506 1019 531Q1044 553 1086 586Q1127 620 1175 664Q1223 708 1267 759L1291 746Q1251 675 1222 625Q1193 575 1167 531Q1193 487 1222 437Q1251 387 1291 316ZM1267 -189Q1208 -136 1166 -94Q1123 -52 1088 -18Q1054 15 1019 40Q1044 62 1086 96Q1127 129 1175 173Q1223 217 1267 268L1291 255Q1251 184 1222 134Q1193 84 1167 40Q1193 -4 1222 -54Q1251 -104 1291 -175Z"],"amar":[1468,"M1347 411Q1274 476 1228 523Q1183 570 1141 604Q1010 602 912 596Q813 589 738 580Q664 570 606 558Q548 545 500 530Q452 516 405 500Q417 551 417 615Q417 679 405 736Q464 716 528 698Q592 681 674 666Q757 652 870 643Q984 634 1141 632Q1179 663 1237 712Q1295 761 1347 822L1368 810Q1332 746 1306 702Q1280 657 1257 617Q1280 577 1306 532Q1332 488 1368 423ZM370 -112Q309 -58 262 -18Q214 22 175 53Q136 84 100 110Q122 129 158 158Q195 188 238 226Q282 265 324 307Q251 370 199 412Q147 455 100 489Q126 511 172 550Q219 588 272 636Q325 684 370 736L391 718Q350 644 314 590Q278 535 251 489Q266 462 292 423Q318 384 352 337L370 357L391 339L373 308L391 285L370 267L356 279Q325 227 298 186Q272 146 251 110Q271 76 306 24Q342 -29 391 -94ZM1347 -199Q1275 -135 1230 -88Q1184 -42 1143 -8Q1012 -10 913 -16Q814 -22 739 -32Q664 -42 606 -54Q548 -67 500 -82Q452 -96 405 -112Q417 -61 417 3Q417 67 405 124Q463 104 527 86Q591 69 674 55Q756 41 870 32Q983 23 1139 20Q1164 41 1199 70Q1234 99 1273 135Q1312 171 1347 212L1368 200Q1332 136 1306 92Q1280 47 1257 7Q1280 -33 1306 -78Q1332 -122 1368 -187Z"],"zu":[1175,"M954 -112Q954 -92 954 -71Q954 -50 953 -29Q836 -10 717 4Q598 17 488 24Q378 31 288 31Q229 31 181 28Q133 25 100 18Q136 102 136 202Q136 209 136 216Q136 224 135 231Q175 208 241 182Q307 156 392 130Q391 181 389 226Q387 272 383 312Q325 307 283 300Q241 294 225 288Q231 323 231 356Q231 389 225 426Q238 421 278 415Q317 409 374 404Q367 456 358 496Q349 536 339 564Q272 542 220 522Q167 501 135 483Q136 491 136 498Q136 505 136 512Q136 612 100 696Q160 685 267 685Q350 685 452 691Q554 697 666 708Q777 719 886 734Q879 766 872 792Q866 817 859 836Q910 824 964 824Q1018 824 1075 836Q1060 796 1046 726Q1032 655 1021 564Q1010 473 1001 370H1045V344H999Q990 231 985 113Q980 -5 980 -112ZM933 372Q925 467 914 552Q904 637 891 704Q756 677 621 644Q486 610 374 575Q418 572 471 581Q461 555 450 510Q439 464 431 399L517 393Q501 519 475 581Q510 575 543 575Q576 575 613 581Q602 554 591 506Q580 458 572 389L659 384Q642 520 617 581Q652 575 685 575Q718 575 755 581Q744 554 733 504Q722 453 714 381Q737 380 758 379Q780 378 802 377Q794 447 783 498Q772 550 759 581Q794 575 827 575Q860 575 897 581Q886 554 875 502Q864 449 855 374Q876 373 895 372Q914 372 933 372ZM953 -2Q951 82 946 170Q942 257 935 342Q916 342 895 342Q874 341 852 340Q845 273 841 192Q837 112 837 19Q893 7 953 -2ZM819 22Q819 115 815 194Q811 274 805 338L709 334Q704 274 700 202Q696 131 695 49Q726 42 757 36Q788 29 819 22ZM677 53Q676 133 672 203Q669 273 664 331Q639 330 614 329Q590 328 565 326Q561 274 558 214Q554 154 553 84Q583 76 614 68Q645 61 677 53ZM535 89Q534 157 532 216Q529 274 524 323L422 316Q418 274 416 226Q413 177 412 123Q441 114 472 106Q503 97 535 89Z"],"lugal":[2310,"M528 -112Q528 -80 527 -40Q526 0 524 43Q485 40 434 36Q383 31 330 26Q277 20 229 14Q181 7 146 1Q112 -5 100 -10Q106 23 106 58Q106 73 105 88Q104 104 100 120Q111 115 144 110Q178 104 226 98Q274 92 328 86Q381 80 432 75Q483 70 523 67Q522 102 519 138Q516 173 514 210Q473 207 422 202Q372 197 320 192Q269 186 223 180Q177 175 144 169Q111 163 100 158Q106 191 106 226Q106 241 105 256Q104 272 100 288Q110 284 142 278Q174 273 220 267Q265 261 317 256Q369 250 420 245Q471 240 512 237Q509 272 506 306Q504 341 500 375Q446 371 382 365Q319 359 260 352Q200 345 157 338Q114 332 100 326Q106 359 106 394Q106 409 105 424Q104 440 100 456Q112 451 154 444Q196 438 256 431Q315 424 379 418Q443 412 497 407Q493 442 489 476Q485 510 481 541Q427 537 366 531Q305 525 249 518Q193 512 153 506Q113 500 100 494Q106 527 106 562Q106 577 105 592Q104 608 100 624Q111 619 150 613Q189 607 244 600Q299 594 360 588Q421 583 475 578Q468 625 460 665Q453 705 445 736Q468 730 492 728Q515 725 539 725Q563 725 588 728Q614 730 639 736Q629 698 618 636Q608 574 599 496Q590 419 582 335Q574 251 568 168Q562 86 558 14Q555 -59 555 -112ZM1372 -151Q1372 -110 1370 -65Q1368 -20 1364 23Q1250 -7 1153 -36Q1056 -64 986 -88Q915 -113 879 -132Q878 -73 868 -20Q857 33 834 80Q839 79 844 79Q849 79 854 79Q852 118 849 176Q846 235 841 299Q770 295 723 277Q676 259 645 237Q614 215 591 199Q596 222 598 250Q601 277 601 305Q601 333 598 361Q596 389 591 416Q614 400 646 381Q677 362 724 347Q771 332 839 327Q835 387 829 443Q823 499 816 541Q810 583 803 600Q836 594 866 594Q898 594 928 600Q921 581 914 546Q907 510 902 465Q929 485 948 505Q968 525 985 548Q994 526 1023 486Q1052 447 1092 398Q1132 348 1176 296Q1219 245 1258 199Q1298 153 1325 120Q1333 121 1340 122Q1348 123 1355 124Q1348 179 1341 221Q1334 263 1327 283Q1353 277 1378 277Q1390 277 1402 278Q1414 280 1427 282V283H1429Q1453 277 1477 277Q1501 277 1528 283H1529Q1553 277 1578 277Q1603 277 1630 283Q1625 268 1619 236Q1613 204 1608 160Q1743 180 1882 203Q2022 226 2156 248Q1796 372 1546 444Q1295 517 1146 532Q1207 619 1225 734Q1277 695 1370 643Q1464 591 1592 529Q1719 467 1876 398Q2032 330 2210 259V231Q2068 199 1910 162Q1752 124 1600 85Q1595 28 1591 -34Q1587 -95 1585 -151H1573Q1573 -97 1570 -38Q1566 20 1561 75L1497 59Q1492 7 1489 -47Q1486 -101 1484 -151H1472Q1472 -103 1470 -52Q1467 0 1462 49L1394 31Q1390 -15 1388 -61Q1385 -107 1384 -151ZM1140 97 1304 117Q1273 146 1228 186Q1184 227 1136 271Q1087 315 1040 355Q994 395 958 424Q921 452 902 461Q897 416 892 366Q888 315 884 265Q908 283 926 302Q944 321 960 343Q971 317 1000 276Q1028 236 1065 190Q1102 143 1140 97ZM1506 145Q1517 147 1528 148Q1540 150 1552 152Q1546 196 1540 230Q1534 264 1528 281Q1523 265 1517 228Q1511 192 1506 145ZM1404 130 1453 137Q1447 185 1440 223Q1434 261 1428 280Q1422 261 1416 222Q1410 182 1404 130ZM869 79Q911 78 968 82Q1025 85 1093 92Q1053 127 1013 160Q973 193 939 218Q905 243 883 254Z"],"e":[1021,"M644 -232 619 -225Q642 -135 658 -54Q618 -57 572 -60Q526 -63 478 -68Q477 -84 477 -100Q477 -115 477 -132H451Q451 -116 450 -101Q450 -86 450 -70Q378 -76 308 -84Q239 -91 184 -100Q129 -110 100 -122Q107 -87 107 -47Q107 -29 106 -10Q104 10 100 31Q124 21 178 12Q232 4 302 -2Q373 -9 447 -15Q446 18 442 51Q439 84 435 115Q375 109 319 102Q263 95 220 87Q176 79 150 68Q157 103 157 143Q157 161 156 180Q154 200 150 221Q171 213 212 206Q254 198 310 192Q365 185 426 179Q422 212 416 243Q410 274 404 302Q322 294 254 283Q185 272 150 258Q157 293 157 333Q157 351 156 370Q154 390 150 411Q178 400 243 390Q308 381 387 373Q379 405 371 432Q363 458 356 477Q407 465 461 465Q515 465 572 477Q555 434 537 360Q586 357 631 354Q676 352 713 350L715 389Q736 379 756 371Q776 363 795 356Q774 408 754 447Q735 486 715 518Q662 514 592 509Q523 504 448 498Q374 492 305 485Q236 478 182 468Q128 459 100 448Q107 483 107 523Q107 541 106 560Q104 580 100 601Q122 592 173 584Q224 576 292 569Q360 562 434 556Q508 551 578 547Q647 543 700 541Q678 575 654 606Q631 638 603 675Q654 681 704 696Q754 711 809 736Q810 685 810 642Q810 599 812 556Q813 513 820 462Q826 410 841 342Q861 337 881 334Q901 330 921 328Q851 236 780 94Q710 -49 644 -232ZM695 161Q701 206 706 248Q710 290 712 328Q672 324 624 320Q576 317 526 313Q519 282 512 246Q506 211 501 173Q554 169 604 166Q653 163 695 161ZM663 -28Q672 15 679 56Q686 97 692 136L493 120Q489 86 486 52Q482 17 480 -18Q530 -21 577 -24Q624 -26 663 -28Z"],"ur":[1465,"M100 -217Q112 -166 112 -112Q112 -58 100 -1Q123 -7 158 -13Q194 -19 240 -25Q238 47 232 129Q227 211 219 296Q211 380 200 461Q189 542 176 612Q164 683 149 736Q200 724 254 724Q308 724 365 736Q353 691 341 623Q329 555 318 473Q307 391 298 303Q288 215 282 130Q276 45 273 -29Q356 -39 460 -48Q563 -58 674 -66Q785 -74 892 -80Q998 -86 1089 -90Q1180 -93 1242 -94Q1241 -20 1236 70Q1231 161 1223 255Q1151 253 1068 248Q985 243 899 235Q813 227 731 216Q649 205 576 192Q504 178 450 163Q462 214 462 268Q462 322 450 379Q474 372 506 366Q537 359 574 352Q564 601 519 736Q555 730 592 730Q629 730 665 736Q620 601 609 346Q677 335 755 325Q833 315 914 308Q996 300 1074 294Q1153 289 1220 287Q1212 373 1201 456Q1190 538 1177 610Q1164 683 1149 736Q1200 724 1254 724Q1308 724 1365 736Q1352 687 1338 611Q1325 535 1314 443Q1302 351 1293 254Q1284 158 1278 68Q1273 -22 1272 -94V-124Q1221 -124 1144 -126Q1066 -129 972 -133Q877 -137 774 -143Q671 -149 570 -157Q468 -165 377 -174Q286 -184 214 -194Q142 -205 100 -217Z"],"ne":[1756,"M1535 -112Q1535 -56 1534 -3Q1532 50 1530 99Q1361 81 1234 58Q1107 35 1011 -4Q1016 22 1018 51Q1021 80 1021 111Q1021 140 1018 170Q1016 201 1011 231Q1064 209 1144 188Q1223 167 1321 151Q1419 135 1529 128Q1524 232 1514 320Q1505 409 1493 484Q1337 467 1220 444Q1102 422 1011 385Q1016 411 1018 440Q1021 469 1021 500Q1021 529 1018 560Q1016 590 1011 620Q1086 589 1211 560Q1336 532 1487 520Q1477 585 1464 638Q1452 692 1440 736Q1491 724 1545 724Q1599 724 1656 736Q1633 653 1611 534Q1589 414 1575 254Q1561 94 1561 -112ZM986 -162Q957 -130 913 -99Q869 -68 818 -38Q766 -9 714 18Q663 44 618 66Q691 100 762 152Q734 182 688 212Q643 241 592 268Q542 294 499 315Q551 340 606 379Q660 418 707 467L706 468Q732 481 760 498Q787 514 814 534Q740 527 656 520Q573 513 490 504Q406 496 330 486Q254 476 194 464Q135 452 100 438Q105 464 108 493Q110 522 110 553Q110 582 108 612Q105 643 100 673Q131 660 194 648Q258 635 342 624Q426 612 518 602Q610 592 699 584Q788 577 861 572Q875 583 888 596Q901 608 914 621Q919 586 925 544Q931 502 940 460Q948 418 960 382Q973 346 991 322L969 305Q942 335 896 364Q851 393 800 420Q750 446 708 467Q715 420 724 362Q733 305 747 253Q761 201 784 168Q816 193 848 221Q880 249 909 280Q917 231 926 172Q934 114 946 56Q958 -3 975 -54Q992 -105 1016 -138ZM554 -1Q529 27 488 54Q447 80 403 105Q286 88 216 62Q147 35 100 8Q105 34 108 63Q110 92 110 123Q110 152 108 182Q105 213 100 243Q135 222 178 200Q221 178 291 162Q342 187 398 226Q453 266 499 315Q505 280 511 238Q517 196 526 154Q534 113 546 77Q558 41 576 17Z"],"lum":[2350,"M975 -113Q926 -80 856 -34Q786 11 704 64Q622 116 536 168Q451 220 370 266Q288 313 218 348Q149 382 100 398Q125 425 146 456Q166 486 181 520Q189 511 199 500Q209 489 222 478Q246 504 266 534Q287 565 302 599Q319 580 342 556Q367 583 388 614Q408 644 423 678Q462 633 520 582Q578 530 648 476Q717 423 792 370Q866 318 936 270Q925 293 912 311Q970 319 1043 338Q1116 358 1198 386Q1279 414 1362 446Q1445 479 1522 512Q1543 554 1556 599L1500 610L1506 620Q1410 577 1312 530Q1213 482 1124 430Q1035 379 966 323Q957 358 942 392Q902 418 847 452Q792 485 728 520Q664 555 596 586Q528 618 463 639Q488 666 508 696Q529 727 544 761Q576 723 622 682Q667 640 718 598Q769 557 819 519Q869 481 911 451L908 457Q967 465 1042 486Q1116 506 1199 535Q1282 564 1366 597Q1451 630 1529 664Q1547 702 1559 744Q1618 695 1695 647Q1772 599 1858 554Q1945 508 2033 466Q2121 425 2201 389L2189 362Q2117 394 2034 429Q1952 464 1868 497Q1784 530 1705 556Q1626 583 1560 598Q1619 549 1698 500Q1776 451 1864 406Q1953 360 2042 318Q2131 277 2212 242L2201 214Q2129 247 2045 282Q1961 317 1874 350Q1787 384 1706 411Q1624 438 1557 454Q1616 405 1697 355Q1778 305 1870 257Q1962 209 2054 166Q2146 124 2227 89L2214 60Q2149 90 2073 122Q1997 155 1917 187Q1837 219 1760 246Q1682 274 1614 294Q1546 314 1495 322Q1401 280 1306 234Q1212 188 1127 138Q1042 88 975 33Q1051 49 1142 78Q1232 107 1328 144Q1423 180 1512 218Q1536 261 1548 309Q1595 270 1660 229Q1726 188 1802 147Q1877 106 1956 68Q2035 29 2110 -6Q2186 -41 2250 -70L2237 -99Q2173 -70 2094 -36Q2016 -3 1932 31Q1849 65 1768 94Q1686 124 1615 145Q1544 166 1492 175Q1398 133 1304 87Q1210 41 1126 -9Q1041 -59 975 -113ZM950 98Q943 116 934 133Q925 150 914 166Q927 168 942 170Q956 173 971 176Q968 187 965 198Q962 209 958 219Q862 284 756 350Q650 415 545 470Q440 524 344 555Q385 516 442 470Q498 423 564 374Q629 324 697 274Q765 225 830 180Q895 135 950 98ZM961 -68Q943 -20 916 22Q929 24 943 26Q957 29 972 32Q971 40 967 51Q908 90 834 139Q759 188 676 239Q594 290 512 337Q430 384 356 420Q282 457 224 476Q263 440 319 394Q375 349 442 299Q508 249 579 198Q650 146 720 98Q789 49 851 6Q913 -36 961 -68ZM972 176Q1049 193 1142 222Q1234 252 1332 290Q1429 327 1519 366Q1530 387 1538 409Q1547 431 1554 454Q1524 461 1495 466V467Q1401 425 1306 378Q1210 332 1124 282Q1039 231 972 176Z"],"hul":[1422,"M385 -311Q314 -248 266 -202Q218 -155 180 -119Q142 -83 100 -52Q131 -26 174 19Q217 64 266 120Q256 332 230 484Q204 636 177 736Q228 724 282 724Q336 724 393 736Q367 642 342 501Q318 360 306 165L367 236L395 221Q410 216 456 210Q502 205 570 198Q638 192 718 186Q799 181 884 176Q969 171 1048 168Q1128 166 1193 165Q1190 206 1187 245Q1184 284 1180 320Q1122 319 1044 316Q967 313 882 308Q797 303 715 298Q633 292 564 286Q495 280 449 274Q403 269 392 264Q395 283 398 302Q400 320 400 339Q400 355 398 371Q396 387 392 403Q403 399 446 393Q489 387 555 381Q621 375 700 369Q780 363 864 358Q949 354 1030 350Q1110 347 1177 346Q1168 431 1156 501Q1095 500 1018 496Q942 492 860 488Q777 483 698 478Q620 472 554 466Q489 460 446 454Q403 449 392 445Q395 464 398 482Q400 501 400 520Q400 536 398 552Q396 568 392 584Q403 580 444 574Q485 568 548 562Q610 557 686 551Q762 545 844 540Q926 536 1005 532Q1084 529 1152 527Q1145 570 1137 608Q1129 645 1121 678Q1052 674 984 668Q915 661 856 654Q797 646 756 638Q716 631 702 626L707 659Q628 654 560 648Q492 642 448 636Q403 631 392 626Q395 645 398 664Q400 682 400 701Q400 717 398 733Q396 749 392 765Q403 761 448 755Q492 749 560 742Q628 736 708 730Q707 747 702 765Q720 758 780 748Q840 737 926 728Q1013 718 1112 712L1106 736Q1157 724 1211 724Q1265 724 1322 736Q1299 653 1277 534Q1255 414 1241 254Q1227 94 1227 -112H1201Q1201 -44 1199 19Q1197 82 1194 140Q1137 139 1060 136Q982 133 896 128Q809 123 724 117Q640 111 569 105Q498 99 450 94Q403 88 392 83Q395 102 397 120Q399 139 399 158Q399 172 398 186Q397 201 393 216Q377 173 359 122Q341 72 325 27Q309 -18 298 -47V-55Q304 -70 318 -99Q332 -128 349 -164Q366 -199 382 -232Q399 -266 411 -290Z"]};   // sign: [advance, outline], font units, y up
const TAB_LINES = [[["5ash", "she", "gur"], ["ki", "lu2", "^an", "en", "ki", "ta"], ["a", "tu"], ["shu", "ba", "ti"]], [["mu", "^an", "amar", "^an", "en", "zu"], ["lugal", "e"], ["ur", "ne", "lum", "^ki"], ["mu", "hul"]]];
const TAB_N = TAB_LINES.map(f => f.reduce((n, l) => n + l.length, 0)), CUNE_P = {};
function drawTablet(g, face, n, W, H) {   // a face of the tablet, with its first n signs pressed in
  g.fillStyle = "#b99a72"; g.fillRect(0, 0, W, H); const R = seeded(77 + face); for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(${R() < 0.5 ? "90,64,40" : "220,200,170"},${0.05 + R() * 0.08})`; g.fillRect(R() * W, R() * H, 1 + R() * 3, 1 + R() * 3); }
  const gr = g.createRadialGradient(W / 2, H / 2, W * 0.3, W / 2, H / 2, W * 0.75); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(60,40,20,0.35)"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const lh = H / 4.6, s = W / 7800, x0 = W * 0.07; let i = 0;
  TAB_LINES[face].forEach((line, li) => { const base = H * 0.08 + lh * (li + 0.78); g.strokeStyle = "rgba(80,56,34,0.5)"; g.lineWidth = Math.max(1, W / 300); g.beginPath(); g.moveTo(x0 * 0.6, base + lh * 0.2); g.lineTo(W - x0 * 0.6, base + lh * 0.2); g.stroke();
    let x = x0; for (const k of line) { const det = k[0] === "^", key = det ? k.slice(1) : k, [adv, d] = CUNE[key], sc = det ? s * 0.6 : s; if (i++ >= n) return; const P = CUNE_P[key] || (CUNE_P[key] = new Path2D(d));
      for (const [ox, col] of [[W / 260, "rgba(235,215,185,0.7)"], [0, "rgba(64,42,24,0.92)"]]) { g.save(); g.translate(x + ox, base - (det ? lh * 0.32 : 0) + ox); g.scale(sc, -sc); g.fillStyle = col; g.fill(P); g.restore(); }
      x += (adv - 40) * sc; } }); }
const WRITE = { on: false };
if (LATE) {
  const IN = TEMPLE.IN, Z = TEMPLE.ZIG, [fx, fz] = IN(72, -45), F = FR(fx, fz, Z.ry, groundH(fx, fz), "tech"), [wx, , wz] = gw(F, 1.1, 0, 0.5), [tx, , tz] = gw(F, 1.1, 0, -0.5), W0 = { role: "scribe", fixed: [wx, wz, Math.atan2(tx - wx, tz - wz)], kind: "write", day: true }; LATE_AG.push(W0);
  const cv = [0, 1].map(() => Object.assign(document.createElement("canvas"), { width: 256, height: 288 })), tx2 = cv.map(c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; });
  const side = M(0xa88a64), tab = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.028, 0.105), [side, side, new THREE.MeshStandardMaterial({ map: tx2[0], roughness: 0.9 }), new THREE.MeshStandardMaterial({ map: tx2[1], roughness: 0.9 }), side, side]);
  const sty = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.17, 6).translate(0, 0.085, 0), M(0xc8b080)), grp = new THREE.Group(); grp.add(tab); scene.add(grp, sty); grp.visible = sty.visible = false;
  const look = document.createElement("div"); look.style.cssText = "position:fixed;left:14px;bottom:14px;z-index:5;background:rgba(30,22,16,0.88);color:#f0e4cc;font:12px -apple-system,sans-serif;padding:8px;border-radius:8px;display:none;text-align:center;pointer-events:none"; look.innerHTML = '<div style="margin-bottom:5px"><b>A closer look:</b> the tablet in his hand, <span></span></div>'; cv.forEach(c => { c.style.cssText = "width:240px;height:270px;border-radius:5px;display:none"; look.appendChild(c); }); document.body.appendChild(look);   // a close-up of the tablet as it is written
  Object.assign(WRITE, { on: true, W0, cv, tx2, tab, grp, sty, look, shown: [-1, -1] });
  { const big = document.createElement("canvas"); big.width = 1040; big.height = 580; const g = big.getContext("2d"); g.fillStyle = "#2a2018"; g.fillRect(0, 0, 1040, 580); for (const f of [0, 1]) { g.save(); g.translate(20 + f * 510, 20); const c = document.createElement("canvas"); c.width = 490; c.height = 540; drawTablet(c.getContext("2d"), f, 99, 490, 540); g.drawImage(c, 0, 0); g.restore(); }
    WRITE.img = big.toDataURL("image/jpeg", 0.85); if (TAB_MAT) { const c = document.createElement("canvas"); c.width = 128; c.height = 144; drawTablet(c.getContext("2d"), 0, 99, 128, 144); TAB_MAT.map = new THREE.CanvasTexture(c); TAB_MAT.map.colorSpace = THREE.SRGBColorSpace; TAB_MAT.color.set(0xffffff); TAB_MAT.needsUpdate = true; } }   // the finished tablets drying on the board carry the same text
  mark("A receipt being written", wx, wz, "typical", `A scribe writes a receipt on a tablet of damp clay held in his left hand, pressing the cut end of a reed in at a slant: each press makes one wedge, each sign is a few wedges. He writes the front, turns the tablet over its bottom edge, and writes the date on the back. The finished tablet (front, back):<br><img src="${WRITE.img}" style="width:100%;max-width:520px;border-radius:6px;margin:6px 0"><br><i>Front:</i> 5(aš) še gur / ki Lu₂-<sup>d</sup>En-ki-ta / A-tu / šu ba-ti. <i>Back:</i> mu <sup>d</sup>Amar-<sup>d</sup>Suen / lugal-e / Ur-bi₂-lum<sup>ki</sup> / mu-ḫul.<br>"5 gur of barley (about 1,500 litres), from Lu-Enki: Atu received it. Year: Amar-Sin the king destroyed Urbilum" (his second year, about 2045 BC by the usual dating). The small raised signs are silent classifiers: <i>d</i> before a god's name, <i>ki</i> after a place. The wording follows thousands of real receipts; this one is composed for the scene, and the sign shapes come from a modern font that follows the standard Unicode forms, close to but not exactly a scribe's hand of this time. Atu would then roll his seal across it.`, { y: 1.6, r: 1.5, range: 14 }); }
function writeStep() { if (!WRITE.on) return; const A = WRITE.W0.A, { grp, sty, tab, look } = WRITE, dd = A ? Math.hypot(A.x - P_.x, A.z - P_.z) : 1e9; if (!A || !A.shown || dd > 25) { grp.visible = sty.visible = false; look.style.display = "none"; return; }
  const T = performance.now() / 1000, cyc = TAB_N[0] + TAB_N[1], per = 2.2, L = cyc * per + 10, u = T % L, n = Math.floor(u / per), f0 = Math.min(n, TAB_N[0]), f1 = Math.max(0, Math.min(n - TAB_N[0], TAB_N[1])), flip = clampN((u - TAB_N[0] * per) / 1.2, 0, 1) * (u > TAB_N[0] * per ? 1 : 0);
  for (const [f, k] of [[0, f0], [1, f1]]) if (WRITE.shown[f] !== k) { drawTablet(WRITE.cv[f].getContext("2d"), f, k, 256, 288); WRITE.tx2[f].needsUpdate = true; WRITE.shown[f] = k; }
  look.style.display = dd < 2.5 && !renderer.xr.isPresenting ? "block" : "none"; if (look.style.display === "block") { const back = n >= TAB_N[0] && flip > 0.5; WRITE.cv[0].style.display = back ? "none" : "inline-block"; WRITE.cv[1].style.display = back ? "inline-block" : "none"; look.querySelector("span").textContent = back ? "the back: the date" : "the front: the receipt"; }
  partMatrices(A.x, groundH(A.x, A.z), A.z, A.h, A.L, poseOf("write", 0, 0, 1), []); const hl = new THREE.Vector3().setFromMatrixPosition(_M.handL), hr = new THREE.Vector3().setFromMatrixPosition(_M.handR);
  grp.position.copy(hl); grp.position.y += 0.01; grp.rotation.set(0, A.h, 0); tab.rotation.set(-0.75 + flip * Math.PI, 0, 0); tab.position.set(-0.03, 0.0, 0.0); grp.visible = true;
  const tap = Math.max(0, Math.sin((u % per) / per * Math.PI * 2)) * 0.012, tgt = tab.localToWorld(new THREE.Vector3(0.0, 0.013 + tap, 0.0)); sty.position.copy(hr); sty.lookAt(tgt); sty.rotateX(Math.PI / 2); sty.visible = flip === 0 || flip === 1; }


// ---------- inside the houses ----------
// Built when you go in, from what Ubaid houses held (Tell Abada, Tell Madhhur, Kheit Qasim, Oueili): the long central hall with a round
// clay hearth, a mud bench along a wall, reed mats on a floor of beaten earth, storage jars and bins, a saddle quern, baskets, painted
// bowls, a spindle; side rooms opening off it for sleeping and storage; overhead, palm-trunk beams carrying reeds and mud. In a reed
// hut, the arches overhead, mats, a hearth, bedding, the fishing gear.
let INSIDE = null;
const _uvScale = (g, sx, sy) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy); return g; };
const IMAT = { plaster: new THREE.MeshStandardMaterial({ map: G_TEX.mud, roughness: 1 }), earth: new THREE.MeshStandardMaterial({ map: tex(256, 256, speckle("#8a7458", 3000, ["#9a8466", "#7a644a", "#a08a6a"], 3, 3)), roughness: 1 }),
  mat: new THREE.MeshStandardMaterial({ map: G_TEX.reedmat, roughness: 1, side: THREE.DoubleSide }), reed: new THREE.MeshStandardMaterial({ map: G_TEX.reed, roughness: 1, side: THREE.DoubleSide }), palm: new THREE.MeshStandardMaterial({ map: G_TEX.palm, roughness: 1 }),
  clay: M(0xb08a62), pot: M(0xd8c8a4), fired: M(0xc8a87a), paint: M(0x3a2a20), net: new THREE.MeshStandardMaterial({ map: tex(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = "#8a7656"; g.lineWidth = 2; for (let k = -w; k < 2 * w; k += 16) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + h, h); g.stroke(); g.beginPath(); g.moveTo(k, h); g.lineTo(k + h, 0); g.stroke(); } }, [3, 3]), transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 1 }), wool: M(0xd8ccb0), stone: M(0x8a8478), basket: M(0xa88c5a), barley: M(0xd8b860), dark: M(0x1a120c, { roughness: 1 }), glow: new THREE.MeshBasicMaterial({ color: 0xe8e0cc }),
  fire: new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }) };
const houseLight = new THREE.PointLight(0xffa860, 0, 12, 1.4); scene.add(houseLight);
function iBox(G, mat, F, lx, ly, lz, sx, sy, sz, ry = 0, geo) { const m = new THREE.Mesh(geo || new THREE.BoxGeometry(1, 1, 1), mat); const [x, y, z] = gw(F, lx, ly, lz); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.y = Math.atan2(F.s, F.c) + ry; G.add(m); return m; }
function iPlane(G, mat, F, lx, ly, lz, w, h, ry) { const m = new THREE.Mesh(_uvScale(new THREE.PlaneGeometry(1, 1), w / 1.5, h / 1.5), mat); const [x, y, z] = gw(F, lx, ly, lz); m.position.set(x, y, z); m.scale.set(w, h, 1); m.rotation.y = Math.atan2(F.s, F.c) + ry; G.add(m); return m; }
const ITEM_TXT = {
  hearth: "The hearth: a round basin of baked clay in the middle of the hall, for warmth on winter nights, light, and cooking in pots; bread is baked outside in the tannur.",
  jars: "Storage jars: barley, dates, lentils, oil, dried fish, kept in big jars and in bins of mud brick against damp and mice.",
  bench: "A bench of mud brick along the wall, plastered: for sitting, sleeping, setting things on.",
  quern: "A saddle quern: grain is ground by rubbing a hand stone back and forth on the large stone, kneeling. Hours of work each day.",
  mats: "Reed mats on the floor of beaten earth: for sitting, eating and sleeping. Impressions of matting are found on Ubaid floors.",
  bowls: "Painted bowls and cups of Ubaid ware: buff clay, dark geometric bands. The household's everyday dishes.",
  spindle: "A spindle with a whorl of baked clay, and a basket of wool: spinning filled women's spare moments.",
  basket: "A basket of barley, the household's staple, from the harvest.",
  roof: "The roof: palm-trunk beams across the walls, reeds and matting laid over them, and a thick layer of mud on top, reached by a stair. On hot nights people slept on the roof.",
  nets: "Fishing nets and a fish spear: for the household of a fisherman, the marsh was the field.",
  tablets: "A basket of clay tablets: the family's documents (a house bought, a loan of barley or silver and its interest, a marriage contract, an adoption), each sealed by the parties and witnesses. Ordinary people used writing too, through scribes.",
  seal: "The householder's cylinder seal on its cord, of stone: rolled on documents to sign them.",
  chapel: "A household altar: a small bench with offerings and a clay figurine of the family's protective god. In houses of the time at Ur, family members were buried under the floor of the chapel room.",
  upper: "Above, an upper storey: rooms over these, reached by the ladder or a stair, with a wooden gallery round the court. Some houses of the time at Ur had one; most were single-storey.",
  court: "The open court in the middle of the house, open to the sky: light and air for the rooms, which open off it. Houses of about this time excavated at Ur and Nippur are built round a court like this; bigger ones had an upper storey with a wooden gallery.",
  drain: "A drain in the middle of the court, of baked brick and clay pipe rings, to take away rain and washing water. Courtyard drains like this were found in the houses at Ur.",
  ladder: "A ladder of palm wood up to the roof (better houses had a stair of brick): the roof is used for drying dates and grain, and on hot nights the household sleeps up there.",
  kitchen: "The kitchen: cooking pots on a low clay hearth, the smoke going out through the door; bread is baked in a tannur oven in the court.",
  dishes: "Everyday pots, bowls and cups: plain, wheel-made by the thousand in standard sizes. The painted pottery of the Ubaid is two thousand years gone.",
  stores: "A storeroom of the temple: jars of oil and dates, sacks of barley and wool, each lot with a clay label, sealed. The doors themselves were sealed with clay over a peg, and the sealings broken and replaced each time the store was opened.",
  arches: "Inside the hut: the arches of bundled reeds, bent over and tied, carrying the mats. The same way of building is used in the marshes today." };
// what you can read inside an Ubaid house: sources Jasim 2021 (Tell Abada), Roaf 1984 (Tell Madhhur), Safar, Mustafa and Lloyd 1981 (Eridu)
const ITEM_NAME = { hut: "The hut", uhearth: "The hearth", ubench: "A bench", niches: "Paired niches", burial: "A child's grave", stair: "The stair to the roof", ubowls: "Ubaid painted pottery", sickles: "Clay sickles and bent clay nails", tokens: "Clay tokens", bin: "A grain bin", sleep: "A side room", clere: "The hall's high windows", uroof: "The roof", unets: "Fishing gear" };
Object.assign(ITEM_TXT, {
  uhearth: "The hearth in the middle of the hall, as in the hall of the house at Tell Madhhur and room 152 at Tell Abada: warmth on winter nights, light, and cooking. Bread was baked outside in domed ovens; at Abada three stood together in an open space between the houses.",
  ubench: "A low bench of mud brick, plastered. Building A at Tell Abada had six benches about 30 cm high.",
  niches: "Paired niches in the end wall of the hall, as in the Madhhur house and other late Ubaid houses. They may have marked the place of honour in the room; what they were for is not known.",
  burial: "A baby's grave: a newborn laid in a pot and buried under the floor. Infant burials in pots under house floors turn up again and again in Ubaid houses (one lies in the hall of the Madhhur house); grown people were buried outside the town, at Eridu in a cemetery of graves lined with mud brick.",
  stair: "A stair of mud brick up to the flat roof, in a narrow room at the side, as the two narrow rooms of the Madhhur house probably held. The roof was for work, for drying things and for sleeping on hot nights; there was no upper storey.",
  ubowls: "Ubaid pottery: pale buff or greenish clay painted in dark brown or black, by the late Ubaid mostly with plain bands, turned on a slow wheel. Bowls, cups and jars like these are found by the thousand at Eridu.",
  sickles: "Sickles of hard-fired clay, their edges sharp enough to reap barley: among the commonest things on southern Ubaid sites, where stone had to be brought from far away. With them, the bent clay 'nails', found by the hundred; what they were for is still argued over.",
  tokens: "Small clay tokens (cones, spheres, discs) kept in a jar: counters, perhaps for keeping account of goods. Tokens were found stored in jars in Building A at Tell Abada. Writing was more than a thousand years in the future.",
  bin: "A bin of mud brick for grain, plastered against damp and mice. Bins and storage jars stood in the small rooms off the hall.",
  sleep: "A small side room with mats and wool bedding. Many side rooms in these houses were tiny (at Abada some under a metre across) and were probably stores; where the household slept is not known.",
  clere: "Light from high windows over the side rooms' roofs. That the hall rose above the side rooms and was lit this way is a modern reconstruction (Roaf, for Tell Madhhur), not something found; it would explain how the long hall in the middle of the house got its light.",
  uroof: "The roof: wooden beams (palm trunks, perhaps) across the walls, reed matting over them, mud on top. At Tell Abada charred beams and clay with reed impressions lay fallen on the hall floors; at Madhhur, charred beams and clay pressed with reeds.",
  hut: "A hut of reeds: reeds set upright and plastered with clay on both faces, the wall 10 to 15 cm thick in all. Huts like this were found at Eridu in the lowest levels of Safar and Lloyd's 'Hut Sounding', a little before the time shown; their roofs, height and size are not known.",
  unets: "Fishing gear: a net with weights of baked clay, and a fish spear. Fish from the fresh water were a staple at Eridu: their bones lie in layers on the temple floors." });
function enterBuilding(B) { const G = new THREE.Group(), F = B.F, w = B.w, d = B.d, wh = B.wh; scene.add(G);
  const marks = [], solids = [], folk = [], itm = (key, lx, lz, y = 1.4, tag = "typical") => { const [x, , z] = gw(F, lx, 0, lz); marks.push(mark(ITEM_NAME[key] || key[0].toUpperCase() + key.slice(1), x, z, tag, ITEM_TXT[key], { y: y + (F.gy - groundH(x, z)), range: 12, r: 1.8 })); }, block = (lx, lz, sx, sz) => solids.push([lx, lz, sx / 2 + 0.2, sz / 2 + 0.2]);
  iBox(G, IMAT.earth, F, 0, 0.03, 0, w, 0.04, d);
  if (B.court) {   // a courtyard house: rooms round an open court, each with a doorway onto it
    const Hw = w + 1, Hd = d + 1, rg = Math.min(3.2, Hw * 0.3, Hd * 0.3), ch = wh > 4.5 ? 2.9 : wh, cw = Hw - 2 * rg, cd = Hd - 2 * rg, fs = B.face, wall = (cx, cz, sx, sz) => solids.push([cx, cz, sx / 2, sz / 2]), ex = (w / 2 - cw / 2) / 2 + cw / 2, ez = (d / 2 - cd / 2) / 2 + cd / 2;
    for (const sx of [-1, 1]) iBox(G, IMAT.plaster, F, sx * (w / 2 - 0.05), ch / 2, 0, 0.1, ch, d); for (const sz of [-1, 1]) iBox(G, IMAT.plaster, F, 0, ch / 2, sz * (d / 2 - 0.05), w, ch, 0.1);
    for (const sx of [-1, 1]) { const L = (cd + 0.35) / 2 - 0.6, c = ((cd + 0.35) / 2 + 0.6) / 2; for (const q of [-1, 1]) wall(sx * cw / 2, q * c, 0.35, L); } for (const sz of [-1, 1]) { const L = (cw - 0.35) / 2 - 0.6, c = ((cw - 0.35) / 2 + 0.6) / 2; for (const q of [-1, 1]) wall(q * c, sz * cd / 2, L, 0.35); }   // the court's walls (drawn with the house)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const L = d / 2 - cd / 2; iBox(G, IMAT.plaster, F, sx * cw / 2, ch / 2, sz * (cd / 2 + L / 2), 0.3, ch, L); wall(sx * cw / 2, sz * (cd / 2 + L / 2), 0.3, L); }   // cross walls closing the corners
    for (const sx of [-1, 1]) { iBox(G, IMAT.mat, F, sx * ex, ch + 0.02, 0, w / 2 - cw / 2, 0.04, d); for (let k = 0; k < Math.floor(d / 0.9); k++) iBox(G, IMAT.palm, F, sx * ex, ch - 0.1, -d / 2 + 0.45 + k * 0.9, w / 2 - cw / 2, 0.2, 0.2); }
    for (const sz of [-1, 1]) { iBox(G, IMAT.mat, F, 0, ch + 0.02, sz * ez, cw, 0.04, d / 2 - cd / 2); for (let k = 0; k < Math.floor(cw / 0.9); k++) iBox(G, IMAT.palm, F, -cw / 2 + 0.45 + k * 0.9, ch - 0.1, sz * ez, 0.2, 0.2, d / 2 - cd / 2); }
    iPlane(G, IMAT.glow, F, fs * (w / 2 - 0.11), 0.95, 0, 1.0, 1.9, fs > 0 ? -Math.PI / 2 : Math.PI / 2);   // the street door's light
    iBox(G, IMAT.clay, F, 0, 0.06, 0, 0.5, 0.06, 0.5, 0, new THREE.CylinderGeometry(0.5, 0.5, 1, 12)); iBox(G, M(0x1a1410), F, 0, 0.08, 0, 0.3, 0.02, 0.3, 0, new THREE.CylinderGeometry(0.5, 0.5, 1, 12)); itm("drain", 0, 0, 0.6); itm("court", fs * cw * 0.25, cd * 0.25, 2.4);
    { const lx = -fs * (cw / 2 - 0.3), lz = cd * 0.3; for (const q of [-1, 1]) iBox(G, IMAT.palm, F, lx, wh / 2 + 0.3, lz + q * 0.25, 0.08, wh + 0.6, 0.08, 0.0); for (let k = 0; k < 9; k++) iBox(G, IMAT.palm, F, lx, 0.35 + k * (wh / 9), lz, 0.06, 0.06, 0.55); itm("ladder", lx, lz, 2.2); }
    if (B.kind === "store") {   // the temple's storerooms: jars and sacks in rows
      for (const sx of [-1, 1]) for (let k = 0; k < Math.floor((d - 2) / 0.9); k++) { const z = -d / 2 + 1 + k * 0.9; if (sx === fs && Math.abs(z) < 1.4) continue; iBox(G, IMAT.pot, F, sx * (w / 2 - 0.6), 0, z, 1.0, 1.1 + (k % 3) * 0.15, 1.0, k, POT_G); }
      for (const sz of [-1, 1]) for (let k = 0; k < Math.floor((cw - 0.6) / 0.8); k++) iBox(G, IMAT.basket, F, -cw / 2 + 0.6 + k * 0.8, 0.35, sz * (d / 2 - 0.6), 0.65, 0.7, 0.65, k, new THREE.CylinderGeometry(0.45, 0.5, 1, 9));
      for (const sx of [-1, 1]) block(sx * (w / 2 - 0.6), 0, 1.0, d); for (const sz of [-1, 1]) block(0, sz * (d / 2 - 0.6), cw, 0.8); itm("stores", -fs * ex, d * 0.25, 1.6); itm("tablets", -fs * ex, -d * 0.2, 1.1);
      iBox(G, IMAT.basket, F, -fs * ex, 0.25, -d * 0.2, 0.45, 0.32, 0.45, 0, new THREE.CylinderGeometry(0.5, 0.42, 1, 10)); folk.push([fs * cw * 0.2, -cd * 0.2, 0.6, "talk", "official"], [-fs * cw * 0.1, cd * 0.2, 2.4, "talk", "man"]); }
    else {
      const rx = -fs * ex; iBox(G, IMAT.mat, F, rx, 0.06, 0, w / 2 - cw / 2 - 0.6, 0.02, Math.min(4, d - 2)); itm("mats", rx, 0.6, 0.6);   // the reception room, opposite the door
      iBox(G, IMAT.basket, F, rx, 0.2, -1.6, 0.45, 0.32, 0.45, 0, new THREE.CylinderGeometry(0.5, 0.42, 1, 10)); for (let k = 0; k < 6; k++) iBox(G, M(0xb89870), F, rx - 0.08 + (k % 3) * 0.08, 0.38, -1.64 + Math.floor(k / 3) * 0.08, 0.07, 0.025, 0.1); itm("tablets", rx, -1.6, 1.1);
      iBox(G, M(0x3a4a5a), F, rx + 0.4, 0.1, -1.2, 0.03, 0.05, 0.03, 0, new THREE.CylinderGeometry(0.5, 0.5, 1, 8)); itm("seal", rx + 0.4, -1.1, 0.7);
      const kz = ez; iBox(G, IMAT.clay, F, -cw * 0.25, 0.08, kz, 0.9, 0.14, 0.9, 0, new THREE.CylinderGeometry(0.5, 0.55, 1, 14)); const fire = iBox(G, IMAT.fire, F, -cw * 0.25, 0.2, kz, 0.35, 0.35, 0.35, 0, new THREE.ConeGeometry(0.5, 1, 7).translate(0, 0.5, 0)); fire.userData.fire = true; block(-cw * 0.25, kz, 0.9, 0.9); itm("kitchen", -cw * 0.25, kz, 1.0);   // the kitchen
      iBox(G, IMAT.stone, F, cw * 0.25, 0.09, kz, 0.45, 0.18, 0.7); itm("quern", cw * 0.25, kz, 0.8); for (let k = 0; k < 3; k++) iBox(G, IMAT.pot, F, -cw / 2 + 0.5, 0, kz + (k - 1) * 0.6, 0.8, 1.0, 0.8, k, POT_G); block(-cw / 2 + 0.5, kz, 0.8, 1.8); itm("jars", -cw / 2 + 0.6, kz, 1.4);
      for (let k = 0; k < 4; k++) iBox(G, k % 2 ? IMAT.pot : IMAT.clay, F, cw * 0.1 + (k - 1.5) * 0.3, 0.06, kz + 0.7, 0.5, 0.5, 0.5, 0, BOWL_G.clone().rotateX(Math.PI)); itm("dishes", cw * 0.1, kz + 0.7, 0.8);
      const cz = -ez; iBox(G, IMAT.plaster, F, -fs * (cw / 2 - 0.5), 0.4, cz, 0.6, 0.8, 1.2); iBox(G, IMAT.clay, F, -fs * (cw / 2 - 0.5), 0.95, cz, 0.12, 0.3, 0.1); block(-fs * (cw / 2 - 0.5), cz, 0.6, 1.2); itm("chapel", -fs * (cw / 2 - 0.5), cz, 1.4);   // the chapel room, and sleeping mats
      iBox(G, IMAT.mat, F, fs * cw * 0.1, 0.06, cz, cw * 0.5, 0.02, d / 2 - cd / 2 - 0.6); itm(wh > 4.5 ? "upper" : "roof", fs * cw * 0.1, cz, ch - 0.3);
      const h = SIM / 3600, meal = (h > 11.5 && h < 13) || (h > 18.5 && h < 20); folk.push([cw * 0.25, kz - 0.6, 0, "knead", "woman"]);
      if (meal) folk.push([0.9, 0.8, -2.3, "sitground", "man"], [-0.9, 0.7, 2.3, "sitground", "child"], [0.1, -0.9, 0, "sitground", "elder"], [-0.2, 1.2, Math.PI, "sitground", "woman"]);
      else folk.push([-cw * 0.2, -cd * 0.2, 0.8, "spin", "woman"], [rx + 0.5 * fs, -0.9, -fs * Math.PI / 2, "sitground", B.kind === "scribes" ? "scribe" : "man"], [cw * 0.15, cd * 0.15, 1.2, "sitground", "child"]); } }
  else if (B.H?.type) {   // an Ubaid tripartite house: the long hall, the rooms down both sides, the stair to the roof (Tell Abada, Tell Madhhur)
    const H = B.H, h2 = H.hw / 2, a = H.a, hi = h2 - 0.2, Wi = w / 2 - 0.05, Di = d / 2 - 0.05, fs = H.face, ch = wh - 0.3, ct = wh + H.rise - 0.3, sw = Wi - h2 - 0.2, R = seeded((H.x * 3 + H.z * 5) | 0);
    const tint = k => { GTINT = H.gyp ? [1.0 * k, 1.0 * k, 0.98 * k] : [0.84 * k, 0.82 * k, 0.8 * k]; };
    const wallB = (x0, x1, z0, z1, y1) => { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, sx = Math.abs(x1 - x0), sz = Math.abs(z1 - z0); gbox(F, "mud", cx, y1 / 2, cz, sx, y1, sz, "b"); solids.push([cx, cz, sx / 2, sz / 2]); };
    const quadX = (x, z0, z1, y0, y1, n) => gpoly(F, "mud", [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], [[z0, y0], [z1, y0], [z1, y1], [z0, y1]], [n, 0, 0]);
    const quadZ = (z, x0, x1, y0, y1, n) => gpoly(F, "mud", [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], [0, 0, n]);
    const ceil = (x0, x1, z0, z1, y, along) => { if (x1 - x0 < 0.05 || z1 - z0 < 0.05) return; GTINT = [0.62, 0.58, 0.5]; gbox(F, "reedmat", (x0 + x1) / 2, y + 0.02, (z0 + z1) / 2, x1 - x0, 0.04, z1 - z0, "");
      GTINT = [0.55, 0.47, 0.36]; if (along === "x") for (let z = z0 + 0.35; z < z1 - 0.1; z += 0.75) gbox(F, "palm", (x0 + x1) / 2, y - 0.08, z, x1 - x0, 0.16, 0.16, ""); else for (let x = x0 + 0.35; x < x1 - 0.1; x += 0.75) gbox(F, "palm", x, y - 0.08, (z0 + z1) / 2, 0.16, 0.16, z1 - z0, ""); };
    // the outer walls, plastered inside; the street door
    tint(1); quadX(-fs * Wi, -Di, Di, 0, ct, fs); quadX(fs * Wi, -Di, -0.42, 0, ct, -fs); quadX(fs * Wi, 0.42, Di, 0, ct, -fs); quadX(fs * Wi, -0.42, 0.42, 1.8, ct, -fs);
    for (const sz of [-1, 1]) quadZ(sz * Di, -Wi, Wi, 0, ct, -sz);
    iPlane(G, IMAT.glow, F, fs * (Wi + 0.1), 0.9, 0, 0.84, 1.8, fs > 0 ? -Math.PI / 2 : Math.PI / 2);
    // the rooms down each side: cut into rooms of 2-3 m by cross walls, each with a doorway onto the hall
    const rooms = []; for (const sx of [-1, 1]) { const arm = ubaidArm(H, sx), ranges = arm ? [[-Di, -a - 0.3], [a + 0.3, Di]] : [[-Di, Di]], xin = sx * (h2 + 0.2), xout = sx * Wi;
      if (arm) for (const sz of [-1, 1]) { tint(1); wallB(sx * (h2 - 0.2), xout, sz * a, sz * (a + 0.3), ct); }
      for (const [z0, z1] of ranges) { let n = Math.max(1, Math.round((z1 - z0) / 2.6)); if (!arm && sx === fs && n % 2 === 0) n++; const L = (z1 - z0 - 0.3 * (n - 1)) / n;
        for (let k = 0; k < n; k++) { const r0 = z0 + k * (L + 0.3), r1 = r0 + L; rooms.push({ sx, z0: r0, z1: r1, cz: (r0 + r1) / 2, cx: sx * (h2 + 0.2 + sw / 2) }); if (k < n - 1) { tint(1); wallB(xin, xout, r1, r1 + 0.3, ch); } } } }
    // the hall's long walls, rising above the side rooms to the high windows, with a doorway into each room
    for (const sx of [-1, 1]) { const arm = ubaidArm(H, sx), segs = arm ? [[-Di, -a], [a, Di]] : [[-Di, Di]], doors = rooms.filter(r => r.sx === sx).map(r => r.cz);
      for (const [z0, z1] of segs) { let z = z0; for (const dz of doors.filter(q => q > z0 && q < z1).sort((p, q) => p - q)) { tint(1); wallB(sx * (h2 - 0.2), sx * (h2 + 0.2), z, dz - 0.4, ct); gbox(F, "mud", sx * h2, (1.8 + ct) / 2, dz, 0.4, ct - 1.8, 0.8, "b"); GTINT = [0.55, 0.47, 0.36]; gbox(F, "palm", sx * h2, 1.86, dz, 0.42, 0.12, 1.0, ""); z = dz + 0.4; } tint(1); wallB(sx * (h2 - 0.2), sx * (h2 + 0.2), z, z1, ct); } }
    for (const [sx, z] of ubaidClere(H)) iPlane(G, IMAT.glow, F, sx * (hi - 0.01), wh + 0.475, z, 0.4, 0.45, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
    for (const sx of [-1, 1]) for (const z of [-d / 2 * 0.62, d / 2 * 0.62]) iPlane(G, IMAT.glow, F, sx * (Wi - 0.01), wh - 0.75, z, 0.36, 0.4, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
    // the stair to the roof, in a narrow room at the back; its top under the hatch
    const st = rooms.filter(r => r.sx === -fs).sort((p, q) => q.z1 - p.z1)[0]; st.role = "stair";
    { const n = Math.ceil(ch / 0.24), z0 = st.z0 + 0.4, z1 = Di - 0.8, tr = (z1 - z0) / n; tint(0.96); for (let k = 0; k < n; k++) gbox(F, "mud", st.cx, (k + 1) * ch / n / 2, z0 + (k + 0.5) * tr, sw - 0.1, (k + 1) * ch / n, tr, "b");
      solids.push([st.cx, (z0 + 0.4 + Di) / 2, sw / 2, (Di - z0 - 0.4) / 2]); itm("stair", st.cx, z0 + 0.3, 1.4, "inferred"); }
    // the ceilings: beams, reed matting, mud above (the hatch left open over the stair)
    ceil(-h2, h2, -Di, Di, ct, "x"); for (const sx of [-1, 1]) if (ubaidArm(H, sx)) ceil(Math.min(sx * h2, sx * Wi), Math.max(sx * h2, sx * Wi), -a, a, ct, "z");
    for (const r of rooms) { const x0 = Math.min(r.sx * (h2 + 0.2), r.sx * Wi), x1 = Math.max(r.sx * (h2 + 0.2), r.sx * Wi); if (r.role === "stair") { ceil(x0, x1, r.z0, Math.min(r.z1, Di - 1.8), ch, "x"); ceil(x0, x1, Di - 0.8, r.z1, ch, "x"); } else ceil(x0, x1, r.z0, r.z1, ch, "x"); }
    itm("uroof", 0, -Di * 0.4, ct - 0.3); itm("clere", 0, Di * 0.4, ct - 0.4, "reconstructed");
    // the hall: hearth, bench, the paired niches, mats, a child's grave under the floor
    const hz = 0; iBox(G, IMAT.clay, F, 0, 0.05, hz, 0.85, 0.1, 0.85, 0, new THREE.CylinderGeometry(0.5, 0.55, 1, 14)); iBox(G, M(0x2a2018), F, 0, 0.1, hz, 0.6, 0.02, 0.6, 0, new THREE.CylinderGeometry(0.5, 0.5, 1, 14));
    { const fire = iBox(G, IMAT.fire, F, 0, 0.12, hz, 0.35, 0.35, 0.35, 0, new THREE.ConeGeometry(0.5, 1, 7).translate(0, 0.5, 0)); fire.userData.fire = true; } solids.push([0, hz, 0.42, 0.42]); itm("uhearth", 0, hz, 1.0, "inferred");
    tint(1.02); gbox(F, "mud", 0, 0.15, -Di + 0.25, 2 * hi, 0.3, 0.5, "b"); solids.push([0, -Di + 0.25, hi, 0.25]); itm("ubench", 0, -Di + 0.3, 0.8, "inferred");
    tint(1); for (const [x0, x1] of [[-hi, -hi + 0.4], [-0.25, 0.25], [hi - 0.4, hi]]) gbox(F, "mud", (x0 + x1) / 2, ct / 2, Di - 0.1, x1 - x0, ct, 0.2, "b"); tint(0.7); quadZ(Di - 0.004, -hi + 0.4, -0.25, 0, ct, -1); quadZ(Di - 0.004, 0.25, hi - 0.4, 0, ct, -1); itm("niches", 0, Di - 0.5, 2.0, "inferred");
    iBox(G, IMAT.mat, F, 0, 0.04, -Di / 2 - 0.3, 2 * hi - 0.3, 0.02, Math.max(1.5, Di - a - 1.5)); itm("mats", 0.3, -Di / 2, 0.6);
    { const bx = -fs * (hi - 0.45), bz = Di - 1.3; iBox(G, M(0x5e4a36), F, bx, 0.012, bz, 0.62, 0.02, 0.62, 0, new THREE.CylinderGeometry(0.5, 0.5, 1, 14)); iBox(G, IMAT.clay, F, bx, 0.02, bz, 0.4, 0.02, 0.4, 0, new THREE.CylinderGeometry(0.5, 0.5, 1, 14)); itm("burial", bx, bz, 0.6, "inferred"); }
    // painted bowls on the bench, a spindle and a basket of wool
    for (let k = 0; k < 4; k++) { const x = -hi + 0.5 + k * 0.35; iBox(G, IMAT.pot, F, x, 0.3, -Di + 0.25, 0.55, 0.5, 0.55, 0, BOWL_G.clone().rotateX(Math.PI)); iBox(G, IMAT.paint, F, x, 0.38, -Di + 0.25, 0.2, 0.025, 0.2, 0, new THREE.CylinderGeometry(0.5, 0.5, 1, 14, 1, true)); } itm("ubowls", -hi + 0.9, -Di + 0.25, 0.9);
    iBox(G, IMAT.basket, F, hi - 0.4, 0.3, -Di + 0.25, 0.4, 0.28, 0.4, 0, new THREE.CylinderGeometry(0.5, 0.42, 1, 10)); iBox(G, IMAT.wool, F, hi - 0.4, 0.47, -Di + 0.25, 0.34, 0.08, 0.34, 0, new THREE.SphereGeometry(0.5, 8, 5)); itm("spindle", hi - 0.4, -Di + 0.3, 0.9);
    // the side rooms: stores, a grinding room, sleeping rooms, the fishing gear
    const roles = ["store", "work", "sleep", "fish", "store", "sleep", "tokens", "sleep"], free = rooms.filter(r => r.role !== "stair"); free.sort((p, q) => Math.abs(p.cz) - Math.abs(q.cz)); free.forEach((r, k) => r.role = roles[k % roles.length]);
    let grind = null;
    for (const r of free) { const xo = r.sx * (Wi - 0.4), len = r.z1 - r.z0;
      if (r.role === "store") { const n = Math.max(1, Math.min(4, Math.floor((len - 0.2) / 0.7))); for (let k = 0; k < n; k++) iBox(G, IMAT.pot, F, xo, 0, r.z0 + 0.45 + k * (len - 0.9) / Math.max(1, n - 1), 1.0, 1.1 + (k % 2) * 0.2, 1.0, k, POT_G); solids.push([xo, r.cz, 0.45, len / 2]); itm("jars", xo, r.cz, 1.5);
        if (sw > 1.6) { tint(1); gbox(F, "mud", r.sx * (h2 + 0.65), 0.35, r.z0 + 0.45, 0.8, 0.7, 0.7, "b"); solids.push([r.sx * (h2 + 0.65), r.z0 + 0.45, 0.4, 0.35]); itm("bin", r.sx * (h2 + 0.65), r.z0 + 0.45, 1.0); } }
      else if (r.role === "work") { iBox(G, IMAT.stone, F, xo + r.sx * 0.05, 0.09, r.cz, 0.42, 0.18, 0.7); iBox(G, IMAT.stone, F, xo + r.sx * 0.05, 0.22, r.cz, 0.3, 0.08, 0.14); itm("quern", xo, r.cz, 0.8); grind = [xo - r.sx * 0.55, r.cz, r.sx > 0 ? Math.PI / 2 : -Math.PI / 2];
        for (let k = 0; k < 3; k++) iBox(G, IMAT.fired, F, xo - r.sx * 0.2 + k * 0.03, 0.015, r.z0 + 0.35 + k * 0.12, 0.06, 0.02, 0.26, 0.4 + k * 0.3); for (let k = 0; k < 4; k++) iBox(G, IMAT.fired, F, xo - r.sx * 0.5, 0.03, r.z1 - 0.35 - k * 0.08, 0.035, 0.035, 0.11, 0.2 * k, new THREE.CylinderGeometry(0.5, 0.4, 1, 6)); itm("sickles", xo - r.sx * 0.3, r.z0 + 0.5, 0.6); }
      else if (r.role === "sleep") { iBox(G, IMAT.mat, F, r.cx, 0.04, r.cz, sw - 0.3, 0.02, Math.min(2.0, len - 0.3)); iBox(G, IMAT.wool, F, xo, 0.12, r.cz, 0.5, 0.22, Math.min(1.6, len - 0.5)); itm("sleep", r.cx, r.cz, 0.8); }
      else if (r.role === "fish") { iBox(G, IMAT.net, F, r.sx * (Wi - 0.06), 1.3, r.cz, 0.04, 1.3, Math.min(1.4, len - 0.4)); for (let k = 0; k < 6; k++) iBox(G, IMAT.fired, F, r.sx * (Wi - 0.1), 0.7, r.cz - 0.6 + k * 0.24, 0.06, 0.08, 0.06, 0, new THREE.SphereGeometry(0.5, 6, 4)); iBox(G, IMAT.palm, F, r.sx * (Wi - 0.15), 1.2, r.z0 + 0.25, 0.04, 2.4, 0.04); itm("unets", r.sx * (Wi - 0.3), r.cz, 1.3, "inferred"); }
      else if (r.role === "tokens") { iBox(G, IMAT.pot, F, xo, 0, r.cz, 0.5, 0.5, 0.5, 0, POT_G); for (let k = 0; k < 5; k++) iBox(G, IMAT.clay, F, xo - r.sx * 0.35 + (k % 3) * 0.04, 0.02, r.cz + (k - 2) * 0.05, 0.025, 0.035, 0.025, 0, k % 2 ? new THREE.ConeGeometry(0.5, 1, 6) : new THREE.SphereGeometry(0.5, 6, 4)); solids.push([xo, r.cz, 0.3, 0.3]); itm("tokens", xo - r.sx * 0.2, r.cz, 0.7, "inferred"); } }
    gFlush(G); GTINT = [1, 1, 1]; B.hz = hz;
    const h = SIM / 3600, meal = (h > 11.5 && h < 13) || (h > 18.5 && h < 20); if (grind) folk.push([grind[0], grind[1], grind[2], "knead", "woman"]); else folk.push([0.6, hz - 1.0, 0, "knead", "woman"]);
    if (meal) folk.push([-0.75, hz, Math.PI / 2, "sitground", "man"], [0.75, hz + 0.5, -Math.PI / 2, "sitground", "child"], [0.1, hz - 0.85, 0, "sitground", "elder"], [-0.2, hz + 0.9, Math.PI, "sitground", "woman"]);
    else folk.push([hi - 0.5, -Di + 0.9, Math.PI, "spin", "woman"], [-0.7, hz - 0.6, 0.9, "sitground", "child"]); }
  else if (!B.reed) {   // a mud-brick house: plastered walls, beams, the hall and its side rooms
    for (const sx of [-1, 1]) iBox(G, IMAT.plaster, F, sx * (w / 2 - 0.05), wh / 2, 0, 0.1, wh, d); for (const sz of [-1, 1]) iBox(G, IMAT.plaster, F, 0, wh / 2, sz * (d / 2 - 0.05), w, wh, 0.1);
    iBox(G, IMAT.mat, F, 0, wh + 0.02, 0, w, 0.04, d); for (let k = 0; k < Math.floor(d / 0.9); k++) iBox(G, IMAT.palm, F, 0, wh - 0.1, -d / 2 + 0.45 + k * 0.9, w, 0.2, 0.2);
    const hw = w * 0.22; for (const sx of [-1, 1]) for (const [a, b] of [[-d / 2, -d * 0.3], [-d * 0.2, -0.75], [0.75, d / 2]]) { const L = b - a; iBox(G, IMAT.plaster, F, sx * hw, wh / 2, (a + b) / 2, 0.25, wh, L); block(sx * hw, (a + b) / 2, 0.25, L); }   // the hall's walls, with doorways to the side rooms
    for (const sx of [-1, 1]) for (const z of [-d * 0.17, d * 0.17]) iPlane(G, IMAT.glow, F, sx * (w / 2 - 0.11), wh - 0.6, z, 0.24, 0.32, sx > 0 ? -Math.PI / 2 : Math.PI / 2);   // the small high windows
    iPlane(G, IMAT.glow, F, B.face * (w / 2 - 0.11), 0.95, 0, 1.0, 1.9, B.face > 0 ? -Math.PI / 2 : Math.PI / 2);   // the doorway's light
    const hearth = iBox(G, IMAT.clay, F, 0, 0.08, d * 0.22, 1.0, 0.14, 1.0, 0, new THREE.CylinderGeometry(0.5, 0.55, 1, 14)), fire = iBox(G, IMAT.fire, F, 0, 0.2, d * 0.22, 0.4, 0.4, 0.4, 0, new THREE.ConeGeometry(0.5, 1, 7).translate(0, 0.5, 0)); fire.userData.fire = true; block(0, d * 0.22, 1.0, 1.0); itm("hearth", 0, d * 0.22, 1.0);
    iBox(G, IMAT.plaster, F, -hw + 0.4, 0.22, -d * 0.3, 0.6, 0.44, d * 0.3); block(-hw + 0.4, -d * 0.3, 0.6, d * 0.3); itm("bench", -hw + 0.4, -d * 0.3, 0.9);
    for (let k = 0; k < 4; k++) iBox(G, IMAT.pot, F, hw + 0.55 + (k % 2) * 0.7, 0, d * 0.32 + Math.floor(k / 2) * 0.75, 1.1, 1.2 + (k % 2) * 0.2, 1.1, k, POT_G); block(hw + 0.9, d * 0.36, 1.6, 1.6); itm("jars", hw + 1, d * 0.36, 1.6);   // storage jars in a side room
    iBox(G, IMAT.mat, F, 0, 0.06, -d * 0.25, hw * 1.6, 0.02, 2.2); itm("mats", 0.3, -d * 0.25, 0.6); iBox(G, IMAT.stone, F, hw * 0.5, 0.09, d * 0.3, 0.45, 0.18, 0.7); itm("quern", hw * 0.5, d * 0.3, 0.8);
    for (let k = 0; k < 4; k++) iBox(G, k % 2 ? IMAT.pot : IMAT.clay, F, -hw + 0.4 + (k - 1.5) * 0.3, 0.5, -d * 0.36, 0.7, 0.7, 0.7, 0, BOWL_G.clone().rotateX(Math.PI)); itm("bowls", -hw + 0.4, -d * 0.4, 1.0);
    iBox(G, IMAT.basket, F, hw * 0.6, 0.2, -d * 0.1, 0.5, 0.4, 0.5, 0, new THREE.CylinderGeometry(0.5, 0.4, 1, 10)); iBox(G, IMAT.barley, F, hw * 0.6, 0.41, -d * 0.1, 0.45, 0.05, 0.45, 0, new THREE.CylinderGeometry(0.5, 0.5, 1, 10)); itm("basket", hw * 0.6, -d * 0.1, 0.9);
    itm("roof", 0, -d * 0.05, wh - 0.3);
    if (LATE) { iBox(G, IMAT.basket, F, -hw + 0.4, 0.5, -d * 0.22, 0.45, 0.32, 0.45, 0, new THREE.CylinderGeometry(0.5, 0.42, 1, 10)); for (let k = 0; k < 6; k++) iBox(G, M(0xb89870), F, -hw + 0.32 + (k % 3) * 0.08, 0.68, -d * 0.22 + Math.floor(k / 3) * 0.08 - 0.04, 0.07, 0.025, 0.1); itm("tablets", -hw + 0.4, -d * 0.22, 1.1);
      iBox(G, M(0x3a4a5a), F, -hw + 0.5, 0.48, -d * 0.36, 0.03, 0.05, 0.03, 0, new THREE.CylinderGeometry(0.5, 0.5, 1, 8)); itm("seal", -hw + 0.5, -d * 0.4, 0.8);
      iBox(G, IMAT.plaster, F, hw + 1.0, 0.4, -d * 0.4, 1.2, 0.8, 0.5); iBox(G, IMAT.clay, F, hw + 1.0, 0.95, -d * 0.4, 0.12, 0.3, 0.1); itm("chapel", hw + 1.0, -d * 0.4, 1.4); }
    for (const sx of [-1, 1]) for (const z of [-d * 0.33, -d * 0.04 - 0.8]) iBox(G, IMAT.mat, F, sx * (hw + (w / 2 - hw) / 2), 0.08, z, w / 2 - hw - 0.4, 0.08, 1.8);   // sleeping mats in the side rooms
    const h = SIM / 3600, meal = (h > 11.5 && h < 13) || (h > 18.5 && h < 20); folk.push([0.4, d * 0.22 - 0.9, 0, "knead", "woman"], [hw * 0.5, d * 0.3 - 0.6, 0, "knead", "woman"]);
    if (meal) folk.push([-0.8, d * 0.22, Math.PI / 2, "sitground", "man"], [0.9, d * 0.22 + 0.6, -Math.PI / 2, "sitground", "child"], [-0.4, d * 0.22 + 1.0, Math.PI, "sitground", "elder"]); else folk.push([-hw + 0.5, -d * 0.3, Math.PI / 2, "spin", "woman"], [0.5, -d * 0.25, 1.2, "sitground", "child"]); }
  else if (B.H?.flat) {   // a reed hut with clay-plastered walls and a flat roof (the Eridu Hut Sounding)
    const W = w / 2 - 0.05, D = d / 2 - 0.05, fs = B.face; GTINT = [0.8, 0.76, 0.7]; for (const sx of [-1, 1]) gpoly(F, "mud", [[sx * W, 0, -D], [sx * W, 0, D], [sx * W, wh, D], [sx * W, wh, -D]], [[-D, 0], [D, 0], [D, wh], [-D, wh]], [-sx, 0, 0]);
    for (const sz of [-1, 1]) gpoly(F, "mud", [[-W, 0, sz * D], [W, 0, sz * D], [W, wh, sz * D], [-W, wh, sz * D]], [[-W, 0], [W, 0], [W, wh], [-W, wh]], [0, 0, -sz]);
    GTINT = [0.62, 0.58, 0.5]; gbox(F, "reedmat", 0, wh + 0.02, 0, w, 0.04, d, ""); GTINT = [0.5, 0.44, 0.34]; for (let x = -W + 0.25; x < W; x += 0.7) gbox(F, "palm", x, wh - 0.05, 0, 0.09, 0.09, d, ""); gFlush(G); GTINT = [1, 1, 1];
    iPlane(G, IMAT.glow, F, 0, 0.8, fs * (D - 0.02), 0.76, 1.6, fs > 0 ? Math.PI : 0);
    iBox(G, IMAT.mat, F, 0, 0.04, -fs * 0.4, w - 0.6, 0.02, d - 1.6); itm("mats", 0.3, -fs * 0.4, 0.6);
    const hz = -fs * (D - 1.2); iBox(G, IMAT.clay, F, -W + 0.6, 0.04, hz, 0.6, 0.08, 0.6, 0, new THREE.CylinderGeometry(0.5, 0.55, 1, 12)); const fire = iBox(G, IMAT.fire, F, -W + 0.6, 0.08, hz, 0.28, 0.28, 0.28, 0, new THREE.ConeGeometry(0.5, 1, 7).translate(0, 0.5, 0)); fire.userData.fire = true; solids.push([-W + 0.6, hz, 0.32, 0.32]); itm("hearth", -W + 0.6, hz, 0.8); B.hz = hz;
    for (let k = 0; k < 2; k++) iBox(G, IMAT.pot, F, W - 0.4, 0, hz + k * 0.6, 0.75, 0.8, 0.75, k, POT_G); solids.push([W - 0.4, hz + 0.3, 0.4, 0.7]); itm("jars", W - 0.5, hz + 0.3, 1.3);
    iBox(G, IMAT.net, F, W - 0.05, 1.1, fs * 0.4, 0.04, 1.1, 1.0); itm("unets", W - 0.3, fs * 0.4, 1.3, "inferred"); itm("hut", 0, 0, wh - 0.3, "known");
    folk.push([-W + 1.2, hz + 0.3, -Math.PI / 2, "sitground", "fisher"], [0.2, hz + 0.6, Math.PI, "knead", "woman"]); }
  else {   // a reed hut: the vault is the reed matting itself; inner end walls, mats, a hearth, nets
    for (const sz of [-1, 1]) iPlane(G, IMAT.reed, F, 0, wh * 0.45, sz * (d / 2 - 0.05), w, wh * 0.9, sz > 0 ? Math.PI : 0);
    iPlane(G, IMAT.glow, F, 0, 0.85, B.face * (d / 2 - 0.08), 0.85, 1.65, B.face > 0 ? Math.PI : 0);
    iBox(G, IMAT.mat, F, 0, 0.06, 0, w - 1, 0.02, d - 1.2); itm("mats", 0.6, 0, 0.6); const fire = iBox(G, IMAT.fire, F, 0, 0.05, -B.face * d * 0.15, 0.35, 0.35, 0.35, 0, new THREE.ConeGeometry(0.5, 1, 7).translate(0, 0.5, 0)); fire.userData.fire = true; itm("hearth", 0, -B.face * d * 0.15, 0.8); block(0, -B.face * d * 0.15, 0.8, 0.8);
    for (let k = 0; k < 3; k++) iBox(G, IMAT.pot, F, -w / 2 + 0.6, 0, -d * 0.3 + k * 0.6, 0.8, 0.8, 0.8, k, POT_G); iBox(G, IMAT.wool, F, w / 2 - 0.7, 0.15, d * 0.2, 0.7, 0.3, 1.8); itm("arches", 0, 0, wh - 0.6);
    iBox(G, IMAT.net, F, w / 2 - 0.6, 1.2, -d * 0.25, 0.08, 1.2, 1.2); itm("nets", w / 2 - 0.8, -d * 0.25, 1.4);
    folk.push([0.5, -B.face * d * 0.15 + 0.7, Math.PI, "sitground", "fisher"], [-0.6, -B.face * d * 0.15 - 0.4, 0.3, "knead", "woman"]); }
  if (B.coll) B.coll.on = false;
  INSIDE = { B, G, marks, solids, folk }; const [lx, ly, lz] = gw(F, 0, 1.0, B.reed || B.court ? 0 : B.hz ?? d * 0.22); houseLight.position.set(lx, ly, lz);
  INDOOR.forEach((A, k) => { if (!A) return; const f = folk[k]; if (!f) return; A.L = looks(A.i, f[4]); crowd.look(A.i, A.L); });
  const [dx, , dz] = gw(F, B.door[0], 0, B.door[1]); P_.x = dx; P_.z = dz; P_.y = F.gy; yaw = Math.atan2(F.s, F.c) + (B.reed ? (B.face > 0 ? 0 : Math.PI) : B.face * Math.PI / 2); if (renderer.xr.isPresenting) vrTurn = yaw;
  say(B.H?.flat ? "Inside a reed hut: walls of upright reeds plastered with clay, like the huts found in the lowest levels at Eridu. E near things to read; E at the door to go out." : B.reed ? "Inside a reed hut. E near things to read; E at the door to go out." : B.H?.type ? "Inside an Ubaid house: the long central hall with its hearth, small rooms down both sides, a stair to the roof. The plan follows houses excavated whole at Tell Abada and Tell Madhhur; at Eridu itself only parts of houses of this time have been found. E near things to read; E at the door to go out." : B.court ? "Inside a courtyard house: the rooms open onto a court open to the sky. E near things to read; E at the door to go out." : "Inside a mud-brick house: the central hall, with rooms to either side. E near things to read; E at the door to go out.", 9); }
function leaveBuilding() { if (!INSIDE) return; const { B, G, marks } = INSIDE; scene.remove(G); G.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); for (const m of marks) { const i = MARKS.indexOf(m); if (i >= 0) MARKS.splice(i, 1); if (m.spr) LBL.remove(m.spr); }
  if (B.coll) B.coll.on = true; houseLight.intensity = 0; INSIDE = null; P_.x = B.out[0]; P_.z = B.out[1]; P_.y = groundH(P_.x, P_.z); yaw = B.out[2]; if (renderer.xr.isPresenting) vrTurn = yaw; }
function insideClamp(p) { const { B } = INSIDE, F = B.F, dx = p.x - F.x, dz = p.z - F.z; let lx = dx * F.c - dz * F.s, lz = dx * F.s + dz * F.c; const r = 0.28, hwid = B.reed && !B.H?.flat ? B.w / 2 * 0.75 : B.w / 2 - 0.1;
  lx = clampN(lx, -hwid + r, hwid - r); lz = clampN(lz, -B.d / 2 + 0.1 + r, B.d / 2 - 0.1 - r);
  for (const [sx, sz, hx, hz] of INSIDE.solids) { const ex = hx + r - Math.abs(lx - sx), ez = hz + r - Math.abs(lz - sz); if (ex > 0 && ez > 0) { if (ex < ez) lx = sx + Math.sign(lx - sx || 1) * (hx + r); else lz = sz + Math.sign(lz - sz || 1) * (hz + r); } }
  p.x = F.x + lx * F.c + lz * F.s; p.z = F.z - lx * F.s + lz * F.c; }
function buildingAtDoor(x, z) { let best = null, bd = 2.6; for (const H of HOUSES) { const dd = Math.hypot(H.dp[0] - x, H.dp[1] - z); if (dd < bd) { bd = dd; best = H; } } if (!best) return null; const H = best, F = FR(H.x, H.z, H.ry, H.gy + 0.05, "int");
  const sh = H.court && !H.reed ? 1.0 : 0.2; return { F, w: H.w - sh, d: H.d - sh, court: H.court && !H.reed, kind: H.kind, wh: H.reed && !H.flat ? Math.min(3.4, H.w * 0.75) : H.wh, reed: H.reed, face: H.face, door: H.reed ? [0, H.face * (H.d / 2 - 0.9)] : [H.face * (H.w / 2 - 0.9), 0], out: [H.dp[0], H.dp[1], H.dp[2] + Math.PI], coll: H.coll, H }; }
const insideFolk = A => { if (!INSIDE) return null; const f = INSIDE.folk[A.indoor]; if (!f) return null; const [x, , z] = gw(INSIDE.B.F, f[0], 0, f[1]); return [x, z, Math.atan2(INSIDE.B.F.s, INSIDE.B.F.c) + f[2], f[3], false, 0, INSIDE.B.F.gy - WATER]; };


// ---------- the day's clock ----------
// A spring day at harvest time, about 4500 BC. No events are recorded for any single day so long before writing: the order of this
// one is typical, from what the excavations show of life and work. SIM is seconds after midnight.
const hms = (h, m = 0, s = 0) => h * 3600 + m * 60 + s;
let SIM = hms(6, 0), timeRate = 1;
const T = { offer: hms(5, 50), boats: hms(6, 30), work: hms(7, 0), sail: hms(10, 0), rest: hms(12, 0), work2: hms(15, 0), herds: hms(17, 30), eve: hms(18, 40) };
const MOMENTS = [["Dawn: offerings at the temple", hms(5, 55)], ["The boats go out", T.boats], ["The harvest", hms(8, 0)], ["A boat from the Gulf", T.sail - 60], ["Midday: rest in the shade", hms(12, 30)], ["Afternoon", hms(15, 30)], ["The herds come home", T.herds], ["Evening at the ovens", T.eve], ["Night", hms(21, 0)]];
const NARR = [
  [hms(5, 50), "Dawn at Eridu, a spring morning about 4500 BC, at the barley harvest. On the ridge the temple stands white above the flat roofs and the reed huts; beyond lie the canals, the fields, the palm groves, the marsh. People climb to the temple with fish and other offerings for the god of the sweet waters."],
  [T.boats, "The fishermen pole their reed boats out into the marsh and the river; nets and spears; some go after wildfowl."],
  [T.work, "Work begins: the barley harvest in the fields with clay sickles, the threshing floors, the potters and their kilns, the brick yard, the boat-builders with their reeds and bitumen; in the courtyards women grind grain, bake, spin and weave."],
  [T.sail, "A boat with a sail comes in from the lagoon, from the coast of the Gulf: Ubaid pottery is found on the shores of Arabia, and trade brought shell, bitumen, stone and obsidian (volcanic glass from Anatolia)."],
  [T.rest, "Midday. It is already hot: people rest in the shade of the houses and palms; the work stops until the heat lessens."],
  [T.work2, "Work again until the evening."],
  [T.herds, "The herds come home from the grazing on the desert edge: sheep and goats, a few cattle. Pigs root in the town."],
  [T.eve, "Sunset. Bread from the tannur ovens, fish, barley porridge, dates, perhaps beer. On hot nights families sleep on the roofs."]];
if (LATE) { MOMENTS.length = 0; MOMENTS.push(["Dawn: the god's morning meal", hms(5, 55)], ["The builders start", hms(6, 45)], ["The scribes at work", hms(8, 0)], ["A cargo boat arrives", T.sail - 60], ["Midday", hms(12, 30)], ["Barley rations", hms(14, 40)], ["The herds come home", T.herds], ["Evening", T.eve], ["Night", hms(21, 0)]);
  NARR.length = 0; NARR.push([hms(5, 50), "Dawn at Eridu, about 2040 BC, in the reign of Amar-Sin, king of Ur, king of the four quarters of the world. Over the town rises the ziggurat of Enki, lord of the sweet waters and of wisdom, still being built: under it lie the eighteen temples of the Ubaid and Uruk, two thousand years of them. Temple servants carry the god's morning meal from the kitchen to his statue in the temple at the foot of the ziggurat: bread, beer, meat, fish, dates."],
    [hms(6, 40), "The builders start: gangs of workers carry baked bricks and bitumen up the earth ramp on the unfinished south-west face; bricklayers on the scaffolds set them in hot bitumen; overseers count."],
    [hms(7, 0), "In the precinct the scribes begin the day's records: bricks, reed, bitumen received; workers present; rations issued. Each tablet is sealed with an official's cylinder seal."],
    [T.sail, "A cargo boat comes in to the canal quay with bitumen from upriver: the canals are the roads of Sumer."],
    [T.rest, "Midday: heat; rest in the shade. In the fields the barley harvest waits for the cooler afternoon."],
    [hms(14, 30), "At the storehouses, barley rations are measured out to the workers by the sila, a scribe writing down every issue."],
    [T.herds, "The herds come home: the temple's flocks of sheep and goats, counted by their herdsmen, who must answer for every animal."],
    [T.eve, "Evening: the god's evening meal is set before his statue; work ends. Bread, beer, onions, fish; and in the heat, the roofs for the night."]); }
let narrI = -1;

// ---------- the people ----------
const crowd = new Crowd(NC), AG2 = [];
let nextI = 0;
function agent(role, o = {}) { const i = nextI++; if (i >= NC) return null; const L = looks(i, role); crowd.look(i, L); const A = { i, L, role: L.role, x: 0, z: 0, y: 0, h: 0, kind: "stand", walk: 0, shown: false, ...o }; AG2.push(A); return A; }
function routeAt(P, s) { let i = 1; for (; i < P.length; i++) { const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (s <= l) { const f = s / l; return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * f, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * f, Math.atan2(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]), false]; } s -= l; }
  const n = P.length - 1; return [P[n][0], P[n][1], n ? Math.atan2(P[n][0] - P[n - 1][0], P[n][1] - P[n - 1][1]) : 0, true]; }
const routeLen = P => P.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - P[i][0], p[1] - P[i][1]), 0);
const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
const working = () => (SIM > T.work && SIM < T.rest) || (SIM > T.work2 && SIM < T.eve - 600);
const TL = (lx, lz) => { const c = Math.cos(TEMPLE.ry), s = Math.sin(TEMPLE.ry); return [lx * c + lz * s, -lx * s + lz * c]; };   // the temple's local frame to the map
// bearers of offerings: from the town up the stair, in by the side door, to the offering table, and back
const OFFER_PATH = [TL(TEMPLE.pw / 2 + 30, 0), TL(TEMPLE.pw / 2 + 5, 0), TL(TEMPLE.pw / 2 - 1, 0), TL(TEMPLE.w / 2 + 0.6, 0), TL(TEMPLE.w / 2 - 1.5, 0), TL(1.2, 0), TL(0.8, -TEMPLE.d / 2 + 5.2)];
if (LATE) { const IN = TEMPLE.IN, Z = TEMPLE.ZIG, PW = TEMPLE.PW; OFFER_PATH.length = 0; OFFER_PATH.push(IN(-20, 58), IN(40, 48), IN(72, 10), IN(72, -12), IN(32, -44), IN(32, -52), IN(32, -63), IN(32, -68.4)); }   // from the temple kitchen to the god's table
const OFFER = []; for (let k = 0; k < 12; k++) { const A = agent(k % 3 ? "woman" : k % 2 ? "man" : "elder", { offer: k, prop: k % 2 ? "fish" : "basket" }); if (A) OFFER.push(A); }
const ATTEND = LATE ? [agent("temple", { fixed: [...TEMPLE.IN(30.4, -68.6), face(...TEMPLE.IN(30.4, -68.6), ...TEMPLE.IN(32, -72))], kind: "pray", attend: true }), agent("temple", { fixed: [...TEMPLE.IN(33.6, -68.6), face(...TEMPLE.IN(33.6, -68.6), ...TEMPLE.IN(32, -72))], kind: "sell", attend: true })] : [agent("temple", { fixed: [...TL(0.9, -TEMPLE.d / 2 + 4.0), face(...TL(0.9, -TEMPLE.d / 2 + 4.0), ...TL(0, -TEMPLE.d / 2 + 4.5))], kind: "sell", attend: true }), agent("temple", { fixed: [...TL(0, TEMPLE.d / 2 - 3.0), face(...TL(0, TEMPLE.d / 2 - 3.0), ...TL(0, TEMPLE.d / 2 - 1.6))], kind: "pray", attend: true })];
// fishing boats poled about the marsh and the river; the sailing boat from the Gulf
const rboatMesh = (bit = true, sail = false) => { const g = new THREE.Group(), h = new THREE.Mesh(RBOAT_G, bit ? boatBitM : boatReedM); h.scale.set(1.2, 0.75, sail ? 11 : 7); g.add(h); if (sail) { const m = new THREE.Mesh(CYL_G, MAT.wood); m.scale.set(0.12, 6, 0.12); m.position.set(0, 0.3, 1.5); g.add(m); const s = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.2), MAT.cloth); s.position.set(0, 3.8, 1.3); s.rotation.y = Math.PI / 2; g.add(s); } scene.add(g); return g; };
const BOATS = []; { const R = seeded(31); for (let k = 0; k < 6; k++) { let P = null; for (let t = 0; t < 300 && !P; t++) { const cx = LAGOON.x - 1800 + R() * 2400, cz = LAGOON.z - 1600 + R() * 1800, pts = []; for (let q = 0; q < 6; q++) { const a = q / 6 * 6.283, x = cx + Math.cos(a) * (180 + R() * 140), z = cz + Math.sin(a) * (180 + R() * 140); if (groundH(x, z) > -0.25) break; pts.push([x, z]); } if (pts.length === 6) P = [...pts, pts[0]]; }
    if (!P) continue; const B = { P, L: routeLen(P), g: rboatMesh(R() < 0.6), ph: R() * 1000, men: [agent("fisher", { boat: BOATS.length, seat: 0 }), agent(R() < 0.3 ? "child" : "fisher", { boat: BOATS.length, seat: 1 })] }; BOATS.push(B); } }
const SAIL = { g: rboatMesh(true, true), P: [[SHORE[0] + Math.cos(SHORE[2]) * 1600, SHORE[1] + Math.sin(SHORE[2]) * 1600], [SHORE[0] + Math.cos(SHORE[2]) * 60, SHORE[1] + Math.sin(SHORE[2]) * 60]], men: [agent("man", { sail: 0 }), agent("fisher", { sail: 1 }), agent("fisher", { sail: 2 })] };
const sailState = () => { const t = SIM - T.sail; if (t < -1800) return null; const f = clampN((t + 1800) / 3000, 0, 1), [x, z, h] = routeAt(SAIL.P, f * routeLen(SAIL.P)); return { x, z, h, moving: f < 1 }; };
// herders with their flocks on the desert edge; home at evening
const FLOCKS = []; { const R = seeded(44); for (let k = 0; k < 3; k++) { const a = Math.PI * 0.75 + (k - 1) * 0.5, gx = Math.cos(a) * (1600 + k * 300), gz = Math.sin(a) * (1600 + k * 300) * 0.9, home = [Math.cos(a) * 380, Math.sin(a) * 340]; FLOCKS.push({ g: [gx, gz], home, pos: home.slice(), h: 0, moving: false, n: 18 + k * 6, herder: agent(k === 1 ? "child" : "man", { flock: k, prop: "staff" }) }); } }
// reapers in the ripe fields round the town
const REAPERS = []; { const R = seeded(55); for (let k = 0, n = 0; k < 20000 && n < 40; k++) { const x = (R() - 0.5) * 3000, z = (R() - 0.5) * 3000, kk = rIdx(x, z); if (kk < 0 || RAS[kk] !== 5 || CROP[kk] !== 1) continue; const A = agent(R() < 0.45 ? "woman" : "man", { fixed: [x, z, R() * 6.28], kind: "reap", prop: "sickle", field: true }); if (A) { REAPERS.push(A); n++; } } }
for (const J of TECH_JOBS) agent(J.role, { job: J.steps, jobPh: J.ph, x: J.steps[0].p[0], z: J.steps[0].p[1] });
for (const W of LATE_AG) W.A = agent(W.role, { lateW: W });
// donkey carts with solid wheels, on the road to the precinct gate (later period)
const CARTS = []; if (LATE) { const IN = TEMPLE.IN, PW = TEMPLE.PW; for (let k = 0; k < 3; k++) { const P = [IN(PW.x1 + 420, -60 + k * 50), IN(PW.x1 + 150, k * 10 - 10), IN(PW.x1 + 4, 0)], g = new THREE.Group(), bed = new THREE.Mesh(BOX_G, MAT.wood); bed.scale.set(1.3, 0.5, 2.0); bed.position.y = 0.6; g.add(bed);
    for (const sx of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.12, 14).rotateZ(Math.PI / 2), MAT.wood); w.position.set(sx * 0.75, 0.45, 0); g.add(w); }   // solid wheels of planks
    for (const sx of [-0.35, 0.35]) { const d = new THREE.Mesh(DONKEY_G, M(0x7a6a5a, { vertexColors: true })); d.position.set(sx, 0, 2.4); g.add(d); } scene.add(g); CARTS.push({ P, L: routeLen(P), g, ph: k * 700, A: agent("worker", { cartK: k }) }); } }
const INDOOR = Array.from({ length: 6 }, (_, k) => agent("woman", { indoor: k }));
const AMB = []; { const N = NC - nextI - 4; for (let k = 0; k < N; k++) { const A = agent(null, { amb: true }); if (A) AMB.push(A); } }
const DRESS = {
  man: LATE ? "A man of Eridu in the time of the kings of Ur: a wrapped kilt or a long fringed garment of wool, mostly undyed (coloured cloth cost more); men of rank are often shown with the head and face shaved, others with long hair and beard; as statues and seals show." : "A man of Eridu: here in a kilt of linen or leather, bare-chested in the heat, barefoot, with beads of shell or stone. How Ubaid people dressed is not known: no cloth survives and there are no pictures. Flax was grown and spun (spindle whorls are common), hides were worked, and sheep kept for wool became common only later. Some wear dots on the shoulders, as the clay figurines of the time from Ur and Eridu have: paint, tattoos or scars, no one knows.",
  woman: LATE ? "A woman of Sumer: a long robe draped over the left shoulder, the hair gathered in a chignon held by a band, as statues show. Women worked as weavers, millers and brewers for the temples, and ran households and businesses." : "A woman of Eridu: a wrap of linen or leather, the hair gathered up, beads of shell or stone. Clay figurines of the time show women nude, with tall coiffures (some painted with bitumen) and dots on the shoulders, perhaps paint, tattoos or scars; whether that is everyday dress no one knows. (Dress inferred.)",
  child: "A child: in the heat, often naked. Children worked from an early age: herding, scaring birds from the crops, fetching water, helping at harvest.",
  elder: LATE ? "An older man of Eridu, in a long wrapped garment of wool." : "An older man. Ubaid graves show little difference of rank, but elders and the families who kept the temple probably led the town.",
  fisher: "A fisherman in a loincloth: fish were as important to Eridu as barley. He poles a reed boat and casts a net weighted with clay sinkers.",
  official: "An official: a long robe and a fringed shawl over the left shoulder, a cylinder seal on a cord round the neck (his signature, rolled on every document he answers for). Sumerian dress is known from statues, seals and reliefs.",
  scribe: "A scribe, with his cylinder seal: he trained for years in the tablet house to write Sumerian in cuneiform, and keeps the temple's accounts.",
  worker: "A worker of the temple or the state, in a kilt: one of a gang under a foreman, paid in barley, oil and wool, called up for building, canal digging and harvest.",
  temple: "A temple attendant, here shaven and in a long white wrap as Sumerian priests were later. Who served the Ubaid temples, and how, is not known: the offerings and the care of the building show that someone did." };
if (LATE) mark("Priests of Enki", ...TEMPLE.IN(32, -67.6), "inferred", "Priests before the statue of Enki: shaven-headed, as Sumerian priests are shown, serving the god his meals and tending his statue. Eridu's temple had many priests and servants, singers, lamenters, cooks and craftsmen.", { y: 2.6, r: 4, range: 40 });
else mark("Temple attendants", ...TL(0.5, -TEMPLE.d / 2 + 4.0), "inferred", "People tending the offering table and the altar. Who served the Ubaid temple is not known: perhaps the heads of leading families; later Sumerian temples had priests, singers and many servants.", { y: TEMPLE.top - groundH(...TL(0.5, -TEMPLE.d / 2 + 4.0)) + 2.2, r: 4, range: 40 });

// ---------- daily life about the town: placed near you as you go ----------
const ACTIVE = () => { const h = SIM / 3600; return h < 5 ? 0.05 : h < 6 ? 0.4 : h < 12 ? 1 : h < 15 ? 0.35 : h < 19 ? 1 : h < 21 ? 0.55 : 0.08; };
const nearestOf = (L, x, z, max = 200) => { let best = null, bd = max; for (const W of L) { const d = Math.hypot(W[0] - x, W[1] - z); if (d < bd) { bd = d; best = W; } } return best; };
const WATERPTS = []; { for (const C of CANALS.slice(0, 3)) for (let s = 0, k = 0; s < C.L; s += 60, k++) { const [x, z, a] = C.at(s), sg = k % 2 ? 1 : -1; if (typeof CITY !== "undefined" && Math.hypot(x - CITY.x, z - CITY.z) < CITY.r + 40) continue; for (let off = 0.5; off < 14; off += 0.5) { const px = x + Math.cos(a) * sg * off, pz = z - Math.sin(a) * sg * off; if (groundH(px, pz) > WATER - 0.1) { WATERPTS.push([px, pz]); break; } } } }   // at the water's edge, not in mid-stream
function placeAmbient(A, px, pz) { const R = Math.random; propHide(A); A.prop = null; A.yOff = 0;
  if (R() > ACTIVE()) { A.mode = "off"; return false; } const H = HOUSES[(R() * HOUSES.length) | 0]; if (Math.hypot(H.dp[0] - px, H.dp[1] - pz) > 320) { A.mode = "off"; return false; }
  const role = A.L.role, r = R(), door = [H.dp[0], H.dp[1]], hot = SIM > T.rest && SIM < T.work2;
  if (role === "child" && r < 0.5) { A.mode = "play"; A.c = [door[0] + (R() - 0.5) * 8, door[1] + (R() - 0.5) * 8]; A.ph = R() * 6; A.x = A.c[0]; A.z = A.c[1]; return true; }
  if (hot || r < 0.25) { A.mode = "fixed"; A.x = door[0] + (R() - 0.5) * 3; A.z = door[1] + (R() - 0.5) * 3; A.h = R() * 6.28; A.kind = R() < 0.6 ? "sitground" : "talk"; return true; }   // in the shade by the door
  if (!H.reed && SIM > T.eve && r < 0.55) { A.mode = "fixed"; const lx = H.court ? (R() < 0.5 ? -1 : 1) * (H.w / 2 - 1.3) : H.type ? (R() < 0.5 ? -1 : 1) * (H.hw / 2 + (H.w - H.hw) / 4) : (R() - 0.5) * H.w * 0.5, lz = H.type ? (R() < 0.5 ? -1 : 1) * (H.a + (H.d / 2 - H.a) / 2) : (R() - 0.5) * H.d * (H.court ? 0.7 : 0.5); A.x = H.x + lx * Math.cos(H.ry) + lz * Math.sin(H.ry); A.z = H.z - lx * Math.sin(H.ry) + lz * Math.cos(H.ry); A.h = R() * 6.28; A.kind = R() < 0.5 ? "sitground" : "talk"; A.yOff = H.gy + H.wh + 0.12; return true; }   // up on the roof in the cool
  if (r < 0.55) { const W = nearestOf(WATERPTS, door[0], door[1], 700); if (W) { A.mode = "loop"; A.path = [door, W]; A.prop = role === "woman" || role === "child" ? "jar" : null; A.pause = "kneel"; A.x = door[0]; A.z = door[1]; A.v = 0.9 + R() * 0.3; A.u = R() * 60; return true; } }   // fetching water from the canal, the jar on the head
  if (r < 0.75) { const L = LANES[(R() * LANES.length) | 0], [sx, sz] = L.at(R() * L.L); if (Math.hypot(sx - door[0], sz - door[1]) < 200) { A.mode = "loop"; A.path = [[sx, sz], door]; A.prop = R() < 0.5 ? "basket" : role === "man" && R() < 0.4 ? "reeds" : null; A.pause = "stand"; A.x = sx; A.z = sz; A.v = 0.9 + R() * 0.4; A.u = R() * 60; return true; } }
  const L = LANES[(R() * LANES.length) | 0], s = R() * L.L, [x, z] = L.at(s); if (Math.hypot(x - px, z - pz) > 330) { A.mode = "off"; return false; }
  A.mode = "walk"; A.S = L; A.s = s; A.dir = R() < 0.5 ? 1 : -1; A.lane = (R() - 0.5) * 1.6; A.v = 0.9 + R() * 0.4; A.kind = "walk"; return true; }
function taskStep(A, dt, rate) { if (A.mode === "play") { A.ph += dt * rate * 1.6; A.x = A.c[0] + Math.cos(A.ph) * 3 + Math.cos(A.ph * 2.3) * 1.2; A.z = A.c[1] + Math.sin(A.ph) * 3; A.h = A.ph + Math.PI; A.kind = "walk"; A.walk = 2; return; }
  if (A.mode === "fixed") return; const P = A.path, L = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]), cyc = 2 * L / A.v + 30; A.u = (A.u + dt * rate) % cyc; const u = A.u;
  if (u < L / A.v) { const f = u * A.v / L; A.x = P[0][0] + (P[1][0] - P[0][0]) * f; A.z = P[0][1] + (P[1][1] - P[0][1]) * f; A.h = Math.atan2(P[1][0] - P[0][0], P[1][1] - P[0][1]); A.kind = A.prop === "basket" || A.prop === "jar" ? "walk" : A.prop ? "carry" : "walk"; A.walk = 1; }
  else if (u < L / A.v + 15) { A.x = P[1][0]; A.z = P[1][1]; A.kind = A.pause; A.walk = 0; }
  else if (u < 2 * L / A.v + 15) { const f = 1 - (u - L / A.v - 15) * A.v / L; A.x = P[0][0] + (P[1][0] - P[0][0]) * f; A.z = P[0][1] + (P[1][1] - P[0][1]) * f; A.h = Math.atan2(P[0][0] - P[1][0], P[0][1] - P[1][1]); A.kind = "walk"; A.walk = 1; }
  else { A.x = P[0][0]; A.z = P[0][1]; A.kind = "stand"; A.walk = 0; } }
for (const A of AMB) A.mode = "off";

// ---------- moving everyone, by the clock ----------
function jobProp(A, key) { key = key || null; if (A.prop === key) return; if (A.prop) propHide(A); A.prop = key; }
function jobPose(A, S) { const J = A.job; if (!J.T) { J.T = 0; J.forEach((st, i) => { const pv = J[(i + J.length - 1) % J.length]; st.w = Math.hypot(st.p[0] - pv.p[0], st.p[1] - pv.p[1]) / 0.9; J.T += st.w + st.d; }); }
  let u = (S + (A.jobPh || 0)) % J.T;
  for (let i = 0; i < J.length; i++) { const st = J[i], pv = J[(i + J.length - 1) % J.length];
    if (u < st.w) { const f = u / st.w, carry = st.wc !== undefined ? st.wc : pv.c; jobProp(A, carry); return [pv.p[0] + (st.p[0] - pv.p[0]) * f, pv.p[1] + (st.p[1] - pv.p[1]) * f, Math.atan2(st.p[0] - pv.p[0], st.p[1] - pv.p[1]), carry === "reeds" || carry === "sheaf" ? "shoulder" : carry && carry !== "basket" && carry !== "mud" ? "carry" : "walk", true, 0.9]; }
    u -= st.w; if (u < st.d) { jobProp(A, st.c); return [st.p[0], st.p[1], face(st.p[0], st.p[1], st.f[0], st.f[1]), st.k]; } u -= st.d; }
  return [J[0].p[0], J[0].p[1], 0, "stand"]; }
const OFFER_L = routeLen(OFFER_PATH);
function agentState(A) { const S = SIM; if (A.job) return working() ? jobPose(A, S) : null;
  if (A.indoor !== undefined) return insideFolk(A);
  if (A.lateW) { const W = A.lateW; if (W.day ? SIM < hms(6, 0) || SIM > hms(18, 30) : !working()) return null; if (W.fixed) return [W.fixed[0], W.fixed[1], W.fixed[2], W.kind, false, 0, W.y !== undefined ? W.y - WATER : undefined];
    const P = W.carry, L = W.L || (W.L = routeLen(P)), u = (S * 0.8 + W.ph * 5) % (2 * L + 20); if (u < 10) { jobProp(A, "basket"); return [P[0][0], P[0][1], 0, "kneel"]; } if (u < L + 10) { jobProp(A, "basket"); const [x, z, h] = routeAt(P, u - 10); return [x, z, h, "walk", true, 0.8]; } if (u < L + 20) { jobProp(A, null); const p = P[P.length - 1]; return [p[0], p[1], 0, "kneel"]; } jobProp(A, null); const [x, z, h] = routeAt(P, 2 * L + 20 - u); return [x, z, h + Math.PI, "walk", true, 0.8]; }
  if (A.cartK !== undefined) { const C = CARTS[A.cartK]; return C.pos ? [C.pos[0], C.pos[1], C.pos[2], "walk", true, 0.9] : null; }
  if (A.offer !== undefined) { const start = T.offer + A.offer * 55, u = (S - start) * 0.85; if (u < 0 || S > hms(8, 30)) return null; const cyc = 2 * OFFER_L + 40, q = u % cyc, mine = OFFER_PATH.map(([x, z], i) => i === 0 ? [x + (A.offer % 4 - 1.5) * 8, z + (A.offer % 3 - 1) * 8] : [x, z]);
    if (q < OFFER_L) { const [x, z, h] = routeAt(mine, q); return [x, z, h, "walk", true, 0.85]; } if (q < OFFER_L + 40) { const [x, z] = mine[mine.length - 1]; return [x, z, face(x, z, ...TL(0, -TEMPLE.d / 2 + 4.5)), q < OFFER_L + 20 ? "kneel" : "pray"]; }
    const [x, z, h] = routeAt(mine, 2 * OFFER_L + 40 - q); return [x, z, h + Math.PI, "walk", true, 0.85]; }
  if (A.attend) return [...A.fixed, A.kind];
  if (A.boat !== undefined) { const B = BOATS[A.boat]; if (!B || SIM < T.boats || SIM > T.eve) return null; const [x, z, h] = B.pos, lz = A.seat ? -2.2 : 2.2; return [x + Math.sin(h) * lz, z + Math.cos(h) * lz, h, A.seat ? "pole" : "net", false, 0, 0.27]; }
  if (A.sail !== undefined) { const B = sailState(); if (!B) return null; const lz = [-3.5, 0, 3][A.sail]; return [B.x + Math.sin(B.h) * lz, B.z + Math.cos(B.h) * lz, B.h, B.moving ? (A.sail ? "pole" : "stand") : "talk", false, 0, 0.28]; }
  if (A.flock !== undefined) { const F = FLOCKS[A.flock], [x, z] = F.pos; return [x - 3, z - 3, F.h, F.moving ? "walk" : "stand", F.moving, 0.9]; }
  if (A.field) return working() ? [...A.fixed, "reap"] : null;
  if (A.fixed) return [...A.fixed, A.kind];
  return null; }
let frameN = 0;
function lifeStep(dt, t) { frameN++; const px = P_.x, pz = P_.z, rate = Math.min(timeRate, 8);
  for (const A of AG2) {
    if (A.amb) { if (A.mode === "off" || Math.hypot(A.x - px, A.z - pz) > 400) { if ((frameN + A.i) % 30 === 0) placeAmbient(A, px, pz); if (A.mode === "off" || Math.hypot(A.x - px, A.z - pz) > 400) { if (A.shown) { crowd.hide(A.i); propHide(A); A.shown = false; } continue; } }
      if ((frameN + A.i) % 600 === 0 && Math.random() > ACTIVE()) { A.mode = "off"; continue; }
      if (A.mode === "loop" || A.mode === "fixed" || A.mode === "play") taskStep(A, dt, rate);
      if (A.mode === "walk") { A.s += A.dir * A.v * dt * rate; if (A.s < 0 || A.s > A.S.L) { A.dir *= -1; A.s = clampN(A.s, 0, A.S.L); } const [x, z, a] = A.S.at(A.s); A.x = x + Math.cos(a) * A.lane; A.z = z - Math.sin(a) * A.lane; A.h = A.dir > 0 ? a : a + Math.PI; }
      const d = Math.hypot(A.x - px, A.z - pz), step = d < 35 ? 1 : d < 120 ? 3 : 8; if ((frameN + A.i) % step && A.shown) continue;
      if (d > (IS_HEADSET ? 170 : 300) || (rGet(A.x, A.z) === 2 && !A.yOff) || groundH(A.x, A.z) < WATER - 0.45) { if (A.shown) {   // far away, or passing through a house: not drawn
        crowd.hide(A.i); propHide(A); A.shown = false; } continue; }
      const ay = A.yOff || groundH(A.x, A.z); crowd.set(A.i, A.x, ay, A.z, A.h, A.kind, t, A.mode === "walk" ? A.v * rate : A.walk ? Math.min(2, A.walk * rate) : 1); A.shown = true; if (A.prop) propSet(A, ay); continue; }
    const st = agentState(A); if (!st) { if (A.shown) { crowd.hide(A.i); propHide(A); A.shown = false; } continue; }
    let [x, z, h, kind, moving, sp, yw] = st; A.x = x; A.z = z; A.h = h; A.kind = kind; const d = Math.hypot(x - px, z - pz);
    if (d > (A.boat !== undefined || A.sail !== undefined || A.flock !== undefined ? 800 : 320)) { if (A.shown) { crowd.hide(A.i); if (A.prop) propHide(A); A.shown = false; } continue; }
    const step = d < 35 ? 1 : d < 120 ? 3 : 8; if ((frameN + A.i) % step && A.shown) continue;
    if (yw === undefined && groundH(x, z) < WATER - 0.45) { if (A.shown) { crowd.hide(A.i); if (A.prop) propHide(A); A.shown = false; } continue; }   // no walking through deep water
    const y = yw !== undefined ? WATER + yw : Math.max(groundH(x, z), WATER - 0.4);
    crowd.set(A.i, x, y, z, h, kind, t, moving ? Math.min(2, (sp || 0.9) / 1.2) * Math.min(rate, 3) : 1); A.shown = true; if (A.prop) propSet(A, y); else propHide(A); }
  crowd.done(); }
// boats, flocks and the oxen on the threshing floor
function boatsStep(t) { for (const C of CARTS) { const on = working(); C.g.visible = on; if (!on) { C.pos = null; continue; } const u = (SIM * 0.9 + C.ph) % (2 * C.L), back = u > C.L, s = back ? 2 * C.L - u : u, [x, z, h0] = routeAt(C.P, s), h = back ? h0 + Math.PI : h0; C.g.position.set(x, groundH(x, z), z); C.g.rotation.y = h; C.pos = [x + Math.sin(h) * 3.6 + Math.cos(h) * 0.9, z + Math.cos(h) * 3.6 - Math.sin(h) * 0.9, h]; } for (const B of BOATS) { const on = SIM > T.boats && SIM < T.eve; B.g.visible = on; const s = ((SIM * 0.7 + B.ph) % B.L), [x, z, h] = routeAt(B.P, s); B.pos = [x, z, h]; if (on) { B.g.position.set(x, WATER - 0.12, z); B.g.rotation.y = h; } }
  const S2 = sailState(); SAIL.g.visible = !!S2; if (S2) { SAIL.g.position.set(S2.x, WATER - 0.12, S2.z); SAIL.g.rotation.y = S2.h; } }
const BEASTS = [], beastIM = {};
{ const R = seeded(301); for (const F of FLOCKS) for (let k = 0; k < F.n; k++) BEASTS.push({ sp: R() < 0.6 ? "sheep" : "goat", flock: F, off: [(R() - 0.5) * 24, (R() - 0.5) * 24], ph: R() * 100 });
  for (let k = 0; k < 24; k++) { const H = HOUSES[(R() * HOUSES.length) | 0]; if (Math.hypot(H.x, H.z) > 500) continue; BEASTS.push({ sp: "pig", home: [H.dp[0] + (R() - 0.5) * 8, H.dp[1] + (R() - 0.5) * 8], ph: R() * 100 }); }
  for (let k = 0; k < 18; k++) { const W = WATERPTS[(R() * WATERPTS.length) | 0]; BEASTS.push({ sp: "cow", home: [W[0] + (R() - 0.5) * 60 + 30, W[1] + (R() - 0.5) * 60], ph: R() * 100 }); }
  if (THRESH.length) for (const off of THRESH.oxen) BEASTS.push({ sp: "cow", thresh: off });
  for (const [sp, geo, col] of [["sheep", SHEEP_G, 0xd8ccb0], ["goat", SHEEP_G, 0x4a3a2a], ["pig", PIG_G, 0x4a3e36], ["cow", COW_G, 0x7a5a3e]]) { const n = BEASTS.filter(b => b.sp === sp).length, im = new THREE.InstancedMesh(geo, M(col, { vertexColors: true }), Math.max(1, n)); im.frustumCulled = false; im.count = n; scene.add(im); beastIM[sp] = im; } }
function flockStep() { const h = SIM / 3600; for (const F of FLOCKS) { const going = h > 6.5 && h < 7.5, home = h < 6.5 || h > 18.5, coming = h > T.herds / 3600 && h <= 18.5; const f = going ? (h - 6.5) : coming ? 1 - (h - T.herds / 3600) : home ? 0 : 1;
  F.pos = [lerpN(F.home[0], F.g[0], clampN(f, 0, 1)) + (f === 1 ? Math.sin(SIM * 0.002 + F.n) * 40 : 0), lerpN(F.home[1], F.g[1], clampN(f, 0, 1))]; F.moving = going || coming; F.h = Math.atan2(F.g[0] - F.home[0], F.g[1] - F.home[1]) + (coming ? Math.PI : 0); } }
function beastStep(t) { flockStep(); const cnt = { sheep: 0, goat: 0, pig: 0, cow: 0 };
  for (const B of BEASTS) { let x, z, h; if (B.flock) { x = B.flock.pos[0] + B.off[0] + Math.sin(t * 0.3 + B.ph) * 1.5; z = B.flock.pos[1] + B.off[1]; h = B.flock.moving ? B.flock.h : t * 0.1 + B.ph; }
    else if (B.thresh !== undefined) { const [tx, tz] = THRESH[0], a = SIM * 0.12 + B.thresh, r = 3.6; x = tx + Math.cos(a) * r; z = tz + Math.sin(a) * r; h = a + Math.PI; if (!working()) { x = tx + 12 + B.thresh * 2; z = tz + 10; } }
    else { const a = t * 0.04 + B.ph; x = B.home[0] + Math.cos(a) * 3; z = B.home[1] + Math.sin(a * 1.3) * 3; h = a + Math.PI / 2; }
    B.px = x; B.pz = z; const im = beastIM[B.sp], i = cnt[B.sp]++; if (Math.hypot(x - P_.x, z - P_.z) > 600) { im.setMatrixAt(i, ZEROM); continue; } O3.position.set(x, groundH(x, z), z); O3.rotation.set(0, h, 0); O3.scale.set(1, 1, 1); O3.updateMatrix(); im.setMatrixAt(i, O3.matrix); }
  for (const k in beastIM) beastIM[k].instanceMatrix.needsUpdate = true; }

// ---------- smoke: ovens and kilns ----------
class Smoke { constructor(n, size, col, op) { this.n = n; this.P = []; const pos = new Float32Array(n * 3).fill(-9999); this.geo = new THREE.BufferGeometry(); this.geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const st = tex(64, 64, (g, w) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
    this.pts = new THREE.Points(this.geo, new THREE.PointsMaterial({ size, map: st, color: col, transparent: true, opacity: op, depthWrite: false, sizeAttenuation: true })); this.pts.frustumCulled = false; scene.add(this.pts);
    for (let k = 0; k < n; k++) this.P.push({ age: 1e9, life: 1 }); this.k = 0; }
  emit(x, y, z, vy, life, spread = 0.4) { const p = this.P[this.k]; this.k = (this.k + 1) % this.n; Object.assign(p, { x: x + (Math.random() - 0.5) * spread, y, z: z + (Math.random() - 0.5) * spread, vy: vy * (0.8 + Math.random() * 0.4), age: 0, life }); }
  step(dt) { const a = this.geo.attributes.position.array; for (let k = 0; k < this.n; k++) { const p = this.P[k]; if (p.age > p.life) { a[3 * k + 1] = -9999; continue; } p.age += dt; p.y += p.vy * dt; p.x += 0.4 * dt * (0.3 + p.age / p.life); p.z += 0.1 * dt;
    a[3 * k] = p.x; a[3 * k + 1] = p.y; a[3 * k + 2] = p.z; } this.geo.attributes.position.needsUpdate = true; } }
const ovenSmoke = new Smoke(IS_HEADSET ? 260 : 500, 2.6, 0xc8c4bc, 0.22);
let smokeOv = [], smokeT = 0;
function smokeStep(dt) { smokeT -= dt; const cooking = (SIM > hms(5, 30) && SIM < hms(8, 0)) || (SIM > hms(17, 30) && SIM < hms(20, 0));
  if (smokeT <= 0) { smokeT = 2; smokeOv = OVENS.filter(o => hash(o[0] | 0, o[1] | 0) < 0.5 && Math.abs(o[0] - P_.x) < 250 && Math.abs(o[1] - P_.z) < 250).slice(0, 80); }
  if (smokeOv.length && cooking) for (let n = 0; n < Math.ceil(dt * 20); n++) { const o = smokeOv[(Math.random() * smokeOv.length) | 0]; ovenSmoke.emit(o[0], groundH(o[0], o[1]) + 1.0, o[1], 0.6, 10, 0.3); }
  if (working()) for (const [x, y, z, k] of SMOKERS) if (Math.random() < dt * 6 * k) ovenSmoke.emit(x, y, z, 1.0, 14, 0.6);
  ovenSmoke.step(dt); }


// ---------- you ----------
const SPEEDS = [[1.4, "walking"], [4, "jogging"], [12, "fast"], [40, "very fast"]];
const keys = {}; let yaw = 0, pitch = -0.05, dragging = false, started = false, speedI = 0, flying = false, labelsOn = true;
const START = { at: [62, 46], look: [0, 0] };   // in a lane south-east of the temple, looking up at it
const P_ = { x: START.at[0], z: START.at[1], y: 0 }; yaw = Math.atan2(-(START.look[0] - START.at[0]), -(START.look[1] - START.at[1]));
const intro = document.getElementById("intro");
let SITTING = localStorage.getItem("vrPosture") === "sitting";
if (LATE && intro) { const c = intro.querySelector(".card"), ps = c.querySelectorAll("p"); document.title = "Eridu, about 2040 BC: the ziggurat of Amar-Sin"; c.querySelector("h1").textContent = "Eridu, about 2040 BC";   // the later time: a different introduction
  ps[0].innerHTML = "Two and a half thousand years after the Ubaid town, Eridu is an ancient holy city in the kingdom of Ur, under King Amar-Sin. The temple of Enki, the E-abzu, now stands on a ziggurat of mud brick cased in baked brick set in bitumen, and the king is rebuilding it: workers carry bricks up an earth ramp to the scaffolds, each brick stamped with his name. Round it is the walled precinct, with storehouses, the temple kitchen and the scribes' house; beyond, a town of courtyard houses, canals, fields and date groves.";
  ps[1].innerHTML = "Writing is everywhere: scribes press cuneiform into clay tablets for every ration, delivery and sale, and roll cylinder seals across them to sign. Watch the barley rations measured out, the coppersmith, the potter at the fast wheel, the brick kiln, donkey carts on solid wheels, cargo boats on the canal. Go into the houses (E at a door). The country round is generated; the ziggurat follows Amar-Sin's at Eridu and Ur-Nammu's at Ur, and the precinct is typical of its time.";
  c.querySelector("p.dim").innerHTML = "After the excavations at Eridu (Safar, Mustafa and Lloyd, 1946-49), Woolley's at Ur, and the many thousands of Ur III tablets. Much is unknown: every marker says whether a thing is known, inferred, or typical. Click to begin."; }
{ const card = intro?.querySelector(".card"), row = document.createElement("p"); row.innerHTML = 'In VR, are you <button data-p="standing">🧍 standing</button> or <button data-p="sitting">🪑 sitting</button>?';
  const paint = () => row.querySelectorAll("button").forEach(b => { b.style.cssText = "font:600 14px -apple-system,sans-serif;padding:6px 12px;margin:0 4px;border-radius:8px;cursor:pointer;border:2px solid #5a3a1e;" + ((b.dataset.p === "sitting") === SITTING ? "background:#5a3a1e;color:#fff" : "background:#fff;color:#5a3a1e"); });
  { const dr = document.createElement("p"); dr.innerHTML = 'When? <button data-d="ubaid">🏺 About 4500 BC: the Ubaid temple town</button> <button data-d="ur3">𒀭 About 2040 BC: the ziggurat, cuneiform and seals</button> <button data-d="uruk">𒌷 Uruk, about 3200 BC: the first city</button>';
    const cur = LATE ? "ur3" : "ubaid"; dr.querySelectorAll("button").forEach(b => b.style.cssText = "font:600 14px -apple-system,sans-serif;padding:6px 12px;margin:2px 4px;border-radius:8px;cursor:pointer;border:2px solid #5a3a1e;" + (b.dataset.d === cur ? "background:#5a3a1e;color:#fff" : "background:#fff;color:#5a3a1e"));
    dr.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; e.stopPropagation(); if (b.dataset.d === "uruk") { location.href = "uruk.html"; return; } if (b.dataset.d !== cur) { const q = new URLSearchParams(location.search); if (b.dataset.d === "ur3") q.set("era", "2040"); else q.delete("era"); location.search = q.toString(); } }); card?.insertBefore(dr, card.lastElementChild); }
  row.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; e.stopPropagation(); SITTING = b.dataset.p === "sitting"; localStorage.setItem("vrPosture", b.dataset.p); paint(); }); paint(); card?.insertBefore(row, card.lastElementChild); }
const CSS = "background:rgba(30,24,18,.78);color:#f2e8d6;border-radius:10px;font:13.5px/1.5 -apple-system,Helvetica,sans-serif";
const HUD = document.createElement("div"); HUD.style.cssText = `position:fixed;left:14px;top:12px;z-index:2;padding:10px 14px;max-width:620px;${CSS}`;
const MSG = document.createElement("div"); MSG.style.cssText = `position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2;padding:12px 18px;max-width:780px;display:none;${CSS};font-size:15px`;
const GUIDE = document.createElement("div"); GUIDE.style.cssText = `position:fixed;right:14px;top:12px;z-index:2;padding:10px 12px;max-height:calc(100vh - 290px);overflow-y:auto;width:250px;${CSS};font-size:13px`;
const MAPC = document.createElement("canvas"); MAPC.width = MAPC.height = 240; MAPC.style.cssText = "position:fixed;right:14px;bottom:14px;z-index:2;border-radius:10px;border:2px solid rgba(200,160,80,.7);width:240px;height:240px";
document.body.append(HUD, MSG, GUIDE, MAPC);
let msgT = 0, msgText = "", vrDirty = true;
function say(t, secs = 12) { msgText = t; msgT = secs; MSG.innerHTML = t; MSG.style.display = "block"; vrDirty = true; }
function start() { SOUND.init(); if (started) return; started = true; intro?.classList.add("gone"); if (LATE) return say("Eridu, about 2040 BC, in the reign of Amar-Sin, king of Ur: dawn on a spring day. Before you, the ziggurat of Enki in its walled precinct, still being built (workers are on the ramp up its south-west face); its triple stair climbs to the shrine on top. In the precinct, the scribes write cuneiform on clay and seal their tablets with cylinder seals; rations are measured out at the storehouses. Around it, the town of courtyard houses, the canals, the fields at harvest, the marshes. Walk anywhere: up the stair to the shrine, into the houses (E at a door). Markers say how well we know each thing: E to read. To watch cuneiform being written, click <b>Watch a scribe write cuneiform</b> under Things to do (top right).", 30);
  say("Eridu, about 4500 BC: dawn on a spring day at the barley harvest. Before you, the temple on its platform, white above the flat roofs of mud brick; around you the town, its courtyards and bread ovens; reed huts toward the marsh. Beyond: the river on its levees, the canals, the fields and palm groves, the great reed marshes and the lagoon, the desert to the west. People are climbing to the temple with offerings. Walk anywhere; go into the temple by the stair and the side doors, and into the houses (E at a door). Markers name things and say how well we know them: E near one to read it.", 26); }
addEventListener("keydown", e => { keys[e.code] = true; start();
  if (e.code === "Equal") speedI = Math.min(SPEEDS.length - 1, speedI + 1); if (e.code === "Minus") speedI = Math.max(0, speedI - 1);
  if (e.code === "KeyF") flying = !flying; if (e.code === "KeyE") interact(); if (e.code === "KeyM") MAPC.style.display = MAPC.style.display === "none" ? "" : "none";
  if (e.code === "KeyL") labelsOn = !labelsOn; if (e.code === "KeyT") cycleRate(); if (e.code === "KeyN") nextMoment(); });
addEventListener("keyup", e => keys[e.code] = false);
addEventListener("wheel", e => { if (renderer.xr.isPresenting) return; speedI = clampN(speedI + (e.deltaY < 0 ? 1 : -1), 0, SPEEDS.length - 1); });
renderer.domElement.addEventListener("pointerdown", () => { dragging = true; start(); }); addEventListener("pointerup", () => dragging = false);
addEventListener("pointermove", e => { if (!dragging) return; yaw -= e.movementX * 0.004; pitch = clampN(pitch - e.movementY * 0.004, -1.5, 1.5); });
intro?.addEventListener("click", start);
const RATES = [1, 10, 60]; function cycleRate() { timeRate = RATES[(RATES.indexOf(timeRate) + 1) % RATES.length]; say(`Time runs ${timeRate === 1 ? "at its real pace" : timeRate + " times faster"}.`, 4); drawGuide(); }
function groundAt(x, z) { if (INSIDE) return INSIDE.B.F.gy + 0.05; return Math.max(groundH(x, z), WATER - 1.4); }
// for the river and the marsh: a dry spot on the bank with open water in front of you, looking out across it
function waterView(m) { if (m.name !== "The river" && m.name !== "The marsh") return null;
  if (m.name === "The river") { const [x, z, a] = RIVER.at(RIVER.L * 0.42); for (const sg of [1, -1]) { const nx = Math.cos(a) * sg, nz = -Math.sin(a) * sg, bx = x + nx * (RIVER_HW + 9), bz = z + nz * (RIVER_HW + 9); if (groundH(bx, bz) > 0.4 && rGet(bx, bz) !== 2) return [bx, bz, x - nx * RIVER_HW, z - nz * RIVER_HW]; } return null; }
  let best = null; for (let r = 20; r < 500 && !best; r += 15) for (let a = 0; a < 6.28; a += 0.2) { const x = m.x + Math.cos(a) * r, z = m.z + Math.sin(a) * r; if (groundH(x, z) > -1.0) continue;
    for (let d = 4; d < 40; d += 3) { const bx = x - Math.cos(a) * d, bz = z - Math.sin(a) * d; if (groundH(bx, bz) > 0.25) { best = [bx, bz, x + Math.cos(a) * 60, z + Math.sin(a) * 60]; break; } } if (best) break; }
  if (best) { for (let k = 0; k <= 6; k++) { const f = k / 6; REED_CLEAR.push([best[0] + (best[2] - best[0]) * f * 0.35, best[1] + (best[3] - best[1]) * f * 0.35, 9]); } reedAt = [1e9, 1e9]; }
  return best; }
function standSpot(x, z) { for (let r = 0; r < 80; r += 4) for (let a = 0; a < 6.28; a += r ? 0.5 : 7) { const X = x + Math.cos(a) * (r + 8), Z = z + Math.sin(a) * (r + 8), v = rGet(X, Z);
  if (groundH(X, Z) < 0.4 || v === 2 || v === 7) continue; const p = { x: X, z: Z }; pushOut(p); if (Math.hypot(p.x - X, p.z - Z) < 0.01) return [X, Z]; } return [x + 12, z + 12]; }
function teleport(x, z, lx, lz) { if (INSIDE) leaveBuilding(); P_.x = x; P_.z = z; P_.y = groundAt(x, z); yaw = Math.atan2(-(lx - x), -(lz - z)); if (renderer.xr.isPresenting) vrTurn = yaw; flying = false; updateGround(x, z, 99); if (typeof lodStep === "function") lodStep(true); }
// places and things to do
if (LATE) { const p = TEMPLE.IN(TEMPLE.PW.x1 + 30, 4); START.at = p; START.look = [0, 0]; P_.x = p[0]; P_.z = p[1]; yaw = Math.atan2(-(0 - p[0]), -(0 - p[1])); }
const PLACES = [{ name: LATE ? "Before the precinct gate (start)" : "Below the temple (start)", at: START.at, look: START.look }];
for (const m of MARKS) if (m.tag !== "person" && m.tag !== "typical" && !m.hidden && m.range > 200) PLACES.push({ name: m.name, m });
if (LATE) { const m = MARKS.find(q => q.name === "The statue of Enki"); if (m) PLACES.push({ name: m.name, m }); }
if (LATE && WRITE.on) PLACES.push({ name: "A scribe writing cuneiform", write: true });
function goPlace(p) { start(); if (p.write) { const [x, z, h] = WRITE.W0.fixed, m = MARKS.find(q => q.name === "A receipt being written"); if (SIM < hms(6, 0) || SIM > hms(18, 30)) SIM = hms(9, 0); const tp = WRITE.grp.visible ? WRITE.grp.position : V3(x + Math.sin(h) * 0.3, 0, z + Math.cos(h) * 0.3); teleport(x - Math.sin(h) * 0.3 + Math.cos(h) * 0.28, z - Math.cos(h) * 0.3 - Math.sin(h) * 0.28, tp.x, tp.z); pitch = -1.05; say(`<b>${m.name}</b> · <span style="color:${TAGC[m.tag]}">${TAGN[m.tag]}</span> · ${m.text}`, 40); return; } if (p.at) { teleport(p.at[0], p.at[1], p.look[0], p.look[1]); say(`<b>${p.name}</b>`, 5); return; } const wv = waterView(p.m); if (wv) teleport(wv[0], wv[1], wv[2], wv[3]); else { const [x, z] = standSpot(p.m.x, p.m.z + Math.min(40, p.m.r + 8)); teleport(x, z, p.m.x, p.m.z); } say(`<b>${p.m.name}</b> · <span style="color:${TAGC[p.m.tag]}">${TAGN[p.m.tag]}</span> · ${p.m.text}`, 24); }
const TODO_LATE = LATE ? [["Watch a scribe write cuneiform", null, null, null, false, "@write"], ["Climb the ziggurat", TEMPLE.IN(TEMPLE.ZIG.w1 / 2 + 46, 6), [0, 0]], ["The scribes: tablets and seals", null, null, hms(9, 0), false, "The scribes"], ["The statue of Enki", null, null, null, false, "The statue of Enki"], ["Barley rations", null, null, hms(14, 35), false, "Barley rations"], ["The builders on the ramp", null, null, hms(8, 0), false, "The builders' ramp"],
  ["The brick kiln and stamped bricks", null, null, null, false, "The brick kiln"], ["The coppersmith", null, null, null, false, "The coppersmith"], ["Potter and weavers", null, null, null, false, "Potter and weavers"], ["The barley harvest", null, null, null, false, "The barley harvest"],
  ["Boat-builders and fishermen", null, null, null, false, "A reed boat"], ["Out into the marsh", null, null, null, false, "A fishing camp"], ["A hamlet on the river", null, null, null, false, "A hamlet"], ["The cargo boat (10:00)", null, null, T.sail - 300, false, "A reed boat"]] : null;
const TODO = TODO_LATE || [["Into the temple", TL(TEMPLE.pw / 2 + 6, 0), [0, 0], null, true], ["The potters and the kiln", null, null, null, false, "The potters"], ["The brick yard", null, null, null, false, "The brick yard"], ["The barley harvest", null, null, null, false, "The barley harvest"],
  ["Boat-builders and fishermen", null, null, null, false, "A reed boat"], ["Spinning, weaving, grinding", null, null, null, false, "The ground loom"], ["The cemetery", [CEM.x + 90, CEM.z + 60], [CEM.x, CEM.z]], ["Out into the marsh", null, null, null, false, "A fishing camp"],
  ["A hamlet on the river", null, null, null, false, "A hamlet"], ["The desert edge", [-2300, 1900], [-2900, 2400]], ["The boat from the Gulf (10:00)", null, null, T.sail - 300, false, "A reed boat"], ["The herds come home (17:30)", [FLOCKS[1].home[0] * 1.2, FLOCKS[1].home[1] * 1.2], FLOCKS[1].g, T.herds + 900]];
function goTodo(k) { start(); const [name, at, look, tm, temple, mk] = TODO[k]; if (mk === "@write") return goPlace({ write: true }); if (tm !== undefined && tm !== null) { SIM = tm; narrI = -1; }
  let A = at, L = look; if (mk) { const m = MARKS.find(q => q.name === mk); if (m) { A = standSpot(m.x, m.z + 8); L = [m.x, m.z]; } }
  if (A) teleport(A[0], A[1], L[0], L[1]); say(`<b>${name}</b>`, 5); momentI = -1; drawGuide(); }
function goMoment(k) { start(); SIM = MOMENTS[k][1]; narrI = -1; momentI = k; drawGuide(); }
let momentI = 0; function nextMoment() { goMoment((momentI + 1) % MOMENTS.length); }
const TAGC = { known: "#9ad87a", inferred: "#f0c060", typical: "#8ab8f0", reconstructed: "#e0a070", absent: "#e08a8a", person: "#d8a8f0" }, TAGN = { known: "known", inferred: "inferred: likely, not certain", typical: "typical: a stand-in", reconstructed: "reconstructed: a modern conjecture", absent: "not yet", person: "person" };
const hm = s => `${String(Math.floor(s / 3600)).padStart(2, "0")}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}`;
function drawGuide() { GUIDE.innerHTML = `<div style="margin-bottom:4px"><span data-era="1" style="cursor:pointer;color:#ffe9a8;text-decoration:underline">go to ${LATE ? "about 4500 BC (the Ubaid)" : "about 2040 BC (the ziggurat)"}</span> · <span data-era="uruk" style="cursor:pointer;color:#ffe9a8;text-decoration:underline">Uruk, about 3200 BC</span></div><b>${LATE ? "A spring day, about 2040 BC" : "A spring day, about 4500 BC"}</b> <span style="color:#c8b898">· click to go to the time</span>` + MOMENTS.map(([n, tm], i) => `<div data-m="${i}" style="cursor:pointer;padding:1px 4px">${hm(tm)} ${n}</div>`).join("") +
  `<b>Things to do</b> <span style="color:#c8b898">· click to go</span>` + TODO.map(([n], i) => `<div data-t="${i}" style="cursor:pointer;padding:1px 4px">✦ ${n}</div>`).join("") +
  `<div style="margin:6px 0 2px"><span data-r="1" style="cursor:pointer;padding:2px 8px;border-radius:6px;background:rgba(200,160,80,.25)">time ×${timeRate} (T)</span> <span data-l="1" style="cursor:pointer;padding:2px 8px;border-radius:6px;background:rgba(200,160,80,.25)">markers ${labelsOn ? "on" : "off"} (L)</span></div>` +
  `<b>Places</b> <span style="color:#c8b898">· click to go</span>` + PLACES.map((p, i) => `<div data-i="${i}" style="cursor:pointer;padding:1px 4px">${p.m ? `<span style="color:${TAGC[p.m.tag]}">●</span> ` : "◆ "}${p.name}</div>`).join("") +
  `<div style="color:#c8b898;font-size:11.5px;margin-top:6px"><span style="color:${TAGC.known}">●</span> known &nbsp;<span style="color:${TAGC.inferred}">●</span> inferred &nbsp;<span style="color:${TAGC.typical}">●</span> typical &nbsp;<span style="color:${TAGC.person}">●</span> people</div>`; }
GUIDE.addEventListener("click", e => { e.stopPropagation(); const d = e.target.closest("[data-i],[data-m],[data-r],[data-l],[data-t],[data-era]"); if (!d) return; if (d.dataset.era === "uruk") { location.href = "uruk.html"; return; } if (d.dataset.era) { const q = new URLSearchParams(location.search); if (LATE) q.delete("era"); else q.set("era", "2040"); location.search = q.toString(); return; } if (d.dataset.t) return goTodo(+d.dataset.t); if (d.dataset.i) goPlace(PLACES[+d.dataset.i]); else if (d.dataset.m) goMoment(+d.dataset.m); else if (d.dataset.r) cycleRate(); else { labelsOn = !labelsOn; drawGuide(); } });
drawGuide();
function interact() { if (!started) return start();
  if (INSIDE) { const F = INSIDE.B.F, [dx, , dz] = gw(F, INSIDE.B.door[0], 0, INSIDE.B.door[1]); if (Math.hypot(P_.x - dx, P_.z - dz) < 1.6) return leaveBuilding(); }
  else { const B = buildingAtDoor(P_.x, P_.z); if (B) return enterBuilding(B); }
  let best = null, bd = 1e9; for (const m of MARKS) { const [x, z] = m.follow ? [m.follow.x, m.follow.z] : [m.x, m.z], d = Math.hypot(x - P_.x, z - P_.z); if (d < m.r && d / m.r < bd && (!m.follow || m.follow.shown)) { bd = d / m.r; best = m; } }
  let pa = null, pd = 3; for (const A of AG2) { if (!A.shown) continue; const d = Math.hypot(A.x - P_.x, A.z - P_.z); if (d < pd) { pd = d; pa = A; } }
  const named = pa && MARKS.find(m => m.follow === pa); if (named) best = named;
  if (best && (!pa || named || bd < 0.5)) return say(`<b>${best.name}</b> · <span style="color:${TAGC[best.tag]}">${TAGN[best.tag]}</span> · ${best.text}`, 26);
  if (pa) return say(DRESS[pa.L.role] || "A person of Eridu.", 14);
  if (best) return say(`<b>${best.name}</b> · <span style="color:${TAGC[best.tag]}">${TAGN[best.tag]}</span> · ${best.text}`, 26);
  say("Nothing to read right here. Walk up to a marker (or a person) and press E.", 6); }

// ---------- floating markers ----------
const zoneOf = () => null, INSIDE_H = null, inAbbey = () => false, personY = (x, z) => groundH(x, z), AB_F = 0;
// ---------- floating markers ----------
// A small tag hangs on a thin pin over each thing; the colour bar says how well it is known. Nearer and more important ones win
// when tags would overlap; the one you can read now (within reach) is lit and says "E to read".
const LBL = new THREE.Group(); scene.add(LBL);
const PIN_N = 256, pinGeo = new THREE.BufferGeometry(); pinGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(PIN_N * 6), 3));
const pins = new THREE.LineSegments(pinGeo, new THREE.LineBasicMaterial({ color: 0xf2e8d6, transparent: true, opacity: 0.6, fog: false })); pins.frustumCulled = false; scene.add(pins);
const dotGeo = new THREE.BufferGeometry(); dotGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(PIN_N * 3), 3)); dotGeo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(PIN_N * 3), 3));
const dots = new THREE.Points(dotGeo, new THREE.PointsMaterial({ size: 7, sizeAttenuation: false, vertexColors: true, fog: false })); dots.frustumCulled = false; scene.add(dots);
function labelTex(m, active) { const c = document.createElement("canvas"); c.width = 512; c.height = 128; const g = c.getContext("2d"), name = m.name, sub = m.tag === "person" ? "person" : TAGN[m.tag].split(":")[0];
  g.font = "600 44px -apple-system, Helvetica, sans-serif"; const w = Math.min(500, Math.max(g.measureText(name).width + 56, 180));
  g.fillStyle = active ? "rgba(58,44,26,.92)" : "rgba(26,20,14,.72)"; g.beginPath(); g.roundRect((512 - w) / 2, 6, w, 110, 22); g.fill();
  if (active) { g.strokeStyle = "#ffe9a8"; g.lineWidth = 4; g.stroke(); }
  g.fillStyle = TAGC[m.tag]; g.beginPath(); g.roundRect((512 - w) / 2 + 12, 22, 9, 78, 4); g.fill();
  g.fillStyle = "#fff6e4"; g.textAlign = "center"; g.fillText(name, 256 + 8, 60, w - 46); g.font = "29px -apple-system, Helvetica, sans-serif"; g.fillStyle = active ? "#ffe9a8" : TAGC[m.tag]; g.fillText(active ? sub + "  ·  press E to read" : sub, 256 + 8, 98, w - 46);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function labelSprite(m) { m.tex = [labelTex(m, false), null]; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: m.tex[0], depthTest: true, fog: false, transparent: true })); s.center.set(0.5, 0); s.renderOrder = 10; LBL.add(s); return s; }
let ACTIVE_M = null; const _v = V3(0, 0, 0), _tc = new THREE.Color();
function readableMark() { let best = null, bd = 1e9; for (const m of MARKS) { const [x, z] = m.follow ? [m.follow.x, m.follow.z] : [m.x, m.z], d = Math.hypot(x - P_.x, z - P_.z); if (d < m.r && d / m.r < bd && (!m.follow || m.follow.shown)) { bd = d / m.r; best = m; } } return best; }
function updateLabels() { const cx = P_.x, cz = P_.z, cy = P_.y + 1.6, myZone = zoneOf(cx, cz), tanH = Math.tan(camera.fov * Math.PI / 360), asp = camera.aspect || 1.6, placed = [], cand = [];
  ACTIVE_M = readableMark();
  for (const m of MARKS) { let x = m.x, z = m.z, ay; if (m.follow) { if (!m.follow.shown) { if (m.spr) m.spr.visible = false; continue; } x = m.follow.x; z = m.follow.z; ay = personY(x, z) + 1.95; }
    const d = Math.hypot(x - cx, z - cz), mz = zoneOf(x, z), vis = labelsOn && !m.hidden && d < m.range && !INSIDE_H && (mz === myZone || d > 60 || m.big);
    if (!vis) { if (m.spr) m.spr.visible = false; continue; } if (ay === undefined) ay = (inAbbey(x, z) ? AB_F : groundH(x, z)) + (m.y ?? 8);
    cand.push({ m, x, z, ay, d, pri: (m === ACTIVE_M ? 1e6 : 0) + (m.big ? 1e4 : 0) - d }); }
  cand.sort((a, b) => b.pri - a.pri); let n = 0; const pp = pinGeo.attributes.position.array, dp = dotGeo.attributes.position.array, dc = dotGeo.attributes.color.array;
  for (const c of cand) { const m = c.m, D = Math.max(1, Math.hypot(c.d, c.ay - cy)), h = clampN(D * 0.033, 0.22, 46), pin = Math.min(h * 1.1, 6), ly = c.ay + pin;
    _v.set(c.x, ly + h / 2, c.z).project(camera); const hn = h / (D * tanH), wn = hn * 4 / asp, box = [_v.x - wn / 2, _v.y - hn / 2, _v.x + wn / 2, _v.y + hn / 2];
    const onScreen = _v.z < 1 && Math.abs(_v.x) < 1.3 && Math.abs(_v.y) < 1.3; if (onScreen && placed.some(b => b[0] < box[2] && b[2] > box[0] && b[1] < box[3] && b[3] > box[1])) { if (m.spr) m.spr.visible = false; continue; }
    if (onScreen) placed.push(box); if (!m.spr) m.spr = labelSprite(m); const act = m === ACTIVE_M; if (act && !m.tex[1]) m.tex[1] = labelTex(m, true);
    const want = m.tex[act ? 1 : 0]; if (m.spr.material.map !== want) { m.spr.material.map = want; m.spr.material.needsUpdate = true; }
    m.spr.material.opacity = act ? 1 : clampN(1.25 - c.d / m.range, 0.45, 1); m.spr.position.set(c.x, ly, c.z); m.spr.scale.set(h * 4, h, 1); m.spr.visible = true;
    if (n < PIN_N) { pp.set([c.x, c.ay, c.z, c.x, ly + h * 0.05, c.z], n * 6); dp.set([c.x, c.ay, c.z], n * 3); _tc.set(TAGC[m.tag]); dc.set([_tc.r, _tc.g, _tc.b], n * 3); n++; } }
  pinGeo.setDrawRange(0, n * 2); dotGeo.setDrawRange(0, n); pinGeo.attributes.position.needsUpdate = true; dotGeo.attributes.position.needsUpdate = true; dotGeo.attributes.color.needsUpdate = true; }

// ---------- the map ----------
const MX0 = RX0, MZ0 = RZ0, MW = RW * RC, MH = RH * RC, MPX = 10, MAPBASE = document.createElement("canvas"); MAPBASE.width = Math.ceil(MW / MPX); MAPBASE.height = Math.ceil(MH / MPX);
{ const g = MAPBASE.getContext("2d"), W = MAPBASE.width, Hh = MAPBASE.height, img = g.createImageData(W, Hh);
  for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) { const x = MX0 + i * MPX, z = MZ0 + j * MPX, k = 4 * (j * W + i), v = rGet(x, z), h = baseH(x, z); let r = 176, gr = 160, b = 120;
    if (h < WATER) { r = 80; gr = 104; b = 100; } else if (marshMask(x, z) > 0.1) { r = 104; gr = 128; b = 80; } else if (desertness(x, z) > 0.4) { r = 214; gr = 190; b = 140; } else if (v === 1) { r = 200; gr = 180; b = 140; } else if (v === 2) { r = 130; gr = 96; b = 64; } else if (v === 4) { r = 236; gr = 226; b = 200; } else if (v === 5) { r = 210; gr = 190; b = 110; } else if (v === 9) { r = 90; gr = 120; b = 70; } else if (v === 10) { r = 190; gr = 176; b = 150; } else if (v === 3 || v === 8) { r = 170; gr = 150; b = 110; }
    img.data[k] = r; img.data[k + 1] = gr; img.data[k + 2] = b; img.data[k + 3] = 255; }
  g.putImageData(img, 0, 0); for (const H of HOUSES) { const i = (H.x - MX0) / MPX, j = (H.z - MZ0) / MPX; g.fillStyle = H.reed ? "#c8b080" : "#e8dcc4"; g.fillRect(i - 1.2, j - 1.2, 2.4, 2.4); } }
function drawMap(target, size, span) { const g = target.getContext("2d"), k0 = 1 / MPX, px = (P_.x - MX0) * k0, pz = (P_.z - MZ0) * k0, sp = span * k0;
  g.fillStyle = "#3a3228"; g.fillRect(0, 0, size, size); g.drawImage(MAPBASE, px - sp / 2, pz - sp / 2, sp, sp, 0, 0, size, size);
  const k = size / span, to = (x, z) => [size / 2 + (x - P_.x) * k, size / 2 + (z - P_.z) * k];
  g.font = `600 ${Math.round(size / 24)}px -apple-system, Helvetica, sans-serif`; g.textAlign = "center";
  for (const m of MARKS) { if (m.follow || m.tag === "typical" || m.hidden || (!m.big && m.range < span * 0.6)) continue; const [u, v] = to(m.x, m.z); if (u < -40 || v < -20 || u > size + 40 || v > size + 20) continue;
    g.fillStyle = TAGC[m.tag]; g.beginPath(); g.arc(u, v, size / 90, 0, 6.283); g.fill(); g.fillStyle = "#fff6dc"; g.fillText(m.name.replace(/\(.*\)/, ""), u, v - size / 50); }
  g.save(); g.translate(size / 2, size / 2); g.rotate(-yawNow()); g.fillStyle = "#ff5a3a"; g.beginPath(); g.moveTo(0, -size / 28); g.lineTo(size / 50, size / 50); g.lineTo(-size / 50, size / 50); g.closePath(); g.fill(); g.restore();
  g.fillStyle = "#f4ead8"; g.textAlign = "left"; g.fillText(`N ↑ · ${span >= 1000 ? span / 1000 + " km" : span + " m"} across · click to zoom`, 8, size - 8); }
const MAP_SPANS = [600, 2000, 8000]; let mapSpanI = 1;
MAPC.addEventListener("click", e => { e.stopPropagation(); mapSpanI = (mapSpanI + 1) % MAP_SPANS.length; });
function yawNow() { const d = V3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())); return Math.atan2(-d.x, -d.z); }

// ---------- VR ----------
// ---------- VR ----------
const VRB = document.getElementById("vr"), prevB = {}; let snap = true, vrTurn = 0, placeI = 0;
const tap = (k, gp, i) => { const p = !!gp.buttons[i]?.pressed, was = prevB[k + i]; prevB[k + i] = p; return p && !was; };
const stick = a => { if (!a) return [0, 0]; const q = a.length >= 4 && Math.abs(a[2]) + Math.abs(a[3]) >= Math.abs(a[0]) + Math.abs(a[1]) ? 2 : 0;
  const x = a[q] || 0, y = a[q + 1] || 0; return [Math.abs(x) > 0.15 ? x : 0, Math.abs(y) > 0.15 ? y : 0]; };
const vrC = document.createElement("canvas"); vrC.width = 1024; vrC.height = 360; const vrT = new THREE.CanvasTexture(vrC); vrT.colorSpace = THREE.SRGBColorSpace;
const vrPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.197), new THREE.MeshBasicMaterial({ map: vrT, transparent: true, depthTest: false, toneMapped: false, fog: false }));
vrPanel.renderOrder = 20; vrPanel.position.set(0, -0.3, -0.75); vrPanel.rotation.x = -0.35; vrPanel.visible = false; camera.add(vrPanel);
function drawVR(line1, line2) { const g = vrC.getContext("2d"); g.clearRect(0, 0, 1024, 360); g.fillStyle = "rgba(30,24,18,.82)"; g.beginPath(); g.roundRect(0, 0, 1024, 360, 22); g.fill();
  const wrap = (txt, y, sz, col, maxLines) => { g.fillStyle = col; g.font = `${sz}px -apple-system, Helvetica, sans-serif`; const words = txt.replace(/<[^>]+>/g, "").split(" "); let ln = "", n = 0;
    for (const w of words) { if (g.measureText(ln + w).width > 970) { g.fillText(ln, 26, y); y += sz * 1.25; ln = ""; if (++n >= maxLines) return; } ln += w + " "; } g.fillText(ln, 26, y); };
  wrap(line1, 52, 32, "#ffe9a8", 2); if (line2) wrap(line2, 140, 25, "#f4ead8", 8); vrT.needsUpdate = true; }
const wristC = document.createElement("canvas"); wristC.width = wristC.height = 512; const wristT = new THREE.CanvasTexture(wristC); wristT.colorSpace = THREE.SRGBColorSpace;
const wrist = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshBasicMaterial({ map: wristT, toneMapped: false, fog: false })); wrist.position.set(0, 0.05, 0.06); wrist.rotation.x = -1.0; wrist.visible = false;
for (const i of [0, 1]) { const grip = renderer.xr.getControllerGrip(i); rig.add(grip); grip.addEventListener("connected", e => { if (e.data.handedness === "left") grip.add(wrist); }); }
if (navigator.xr) navigator.xr.isSessionSupported("immersive-vr").then(ok => { if (!ok) return; VRB.style.display = "block";
  VRB.onclick = async () => { const s = await navigator.xr.requestSession("immersive-vr", { optionalFeatures: ["local-floor"] });
    renderer.xr.setReferenceSpaceType("local-floor"); renderer.xr.setFoveation(1.0); renderer.xr.setFramebufferScaleFactor(0.8);
    await renderer.xr.setSession(s); start(); camera.position.set(0, 0, 0); vrTurn = yaw; vrPanel.visible = true; wrist.visible = true; vrDirty = true;
    s.addEventListener("end", () => { camera.position.set(0, 1.6, 0); rig.rotation.set(0, 0, 0); vrPanel.visible = false; wrist.visible = false; }); }; });

// ---------- sound: the town, the fields, the river and the marsh, made in the browser as you go ----------
// Only what belongs here: cattle, sheep, goats and dogs (donkeys only in 2040 BC: they were not yet in use in the Ubaid; no chickens,
// which reached Mesopotamia far later); the birds of the marshes and the town; frogs, crickets, jackals and owls at night; and the
// work: querns grinding grain, potters and brick-makers slapping clay, sickles in the barley, the coppersmith's hammer. The birds and
// animals, the frogs and crickets, the water at the bank and the wind in the palms are real recordings (SAMPLES); the work is made here.
// Each sound comes from where it is; inside a house the outside is muffled and the hearth crackles; the temple's hall echoes.
const SOUND = (() => { let ctx = null, master, outBus, outLP, verbSend, beds = {}, last = null, stepAcc = 0, babble = 0, gust = 0.5, gustT = 0, fireNodes = [];
  const R = Math.random, P = V3(), FWD = V3(), UPV = V3(), _q = new THREE.Quaternion();
  const buf = (sec, fill) => { const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * sec), ctx.sampleRate), d = b.getChannelData(0); fill(d, ctx.sampleRate); return b; };
  let WHITE, BROWN, CRACKLE;
  const loop = (b, rate = 1) => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = rate; s.start(0, R() * b.duration); return s; };
  const filt = (type, f, q = 0.7) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
  const gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const chain = (...ns) => { for (let i = 0; i < ns.length - 1; i++) ns[i].connect(ns[i + 1]); return ns[ns.length - 1]; };
  // a sound placed in the world: everything for one call goes through a panner at (x, y, z)
  function at(x, y, z, vol = 1, ref = 6) { const p = ctx.createPanner(); p.panningModel = IS_HEADSET ? "equalpower" : "HRTF"; p.distanceModel = "inverse"; p.refDistance = ref; p.rolloffFactor = 1.1; p.maxDistance = 3000;
    p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; const g = gain(vol); g.connect(p); p.connect(outBus); return g; }
  const env = (g, t, a, hold, d, peak) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setValueAtTime(peak, t + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + d); };
  function tone(out, t, type, f0, f1, dur, peak, a = 0.01, filter) { const o = ctx.createOscillator(), g = gain(0); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    env(g, t, a, dur * 0.3, dur * 0.7, peak); if (filter) chain(o, filter, g, out); else chain(o, g, out); o.start(t); o.stop(t + a + dur + 0.05); return o; }
  function hiss(out, t, dur, type, f, q, peak, a = 0.005) { const s = ctx.createBufferSource(); s.buffer = WHITE; const fl = filt(type, f, q), g = gain(0); env(g, t, a, dur * 0.2, dur * 0.8, peak); chain(s, fl, g, out); s.start(t, R() * 2); s.stop(t + a + dur + 0.05); return fl; }
  // a voice: a buzzing glottal tone through the resonances of a vowel
  function voice(out, t, f0, dur, peak) { const vow = [[730, 1090, 2440], [530, 1840, 2480], [300, 870, 2240], [570, 840, 2410], [660, 1720, 2410]][(R() * 5) | 0], o = ctx.createOscillator(), g = gain(0), sum = gain(1);
    o.type = "sawtooth"; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * (0.85 + R() * 0.4), t + dur); for (const [k, F] of vow.entries()) { const b = filt("bandpass", F * (f0 > 250 ? 1.15 : 1), 6); const bg = gain([1, 0.6, 0.25][k]); chain(o, b, bg, sum); }
    env(g, t, 0.04, dur * 0.5, dur * 0.5, peak); chain(sum, g, out); o.start(t); o.stop(t + dur + 0.1); }
  const CALLS = {
    sparrow(o, t) { const n = 3 + (R() * 5 | 0); for (let k = 0; k < n; k++) tone(o, t + k * (0.09 + R() * 0.08), "sine", 3600 + R() * 1400, 3000 + R() * 1200, 0.06, 0.12); },
    dove(o, t) { const f = 470 + R() * 60; [0, 0.42, 0.9].forEach((d, k) => tone(o, t + d, "sine", f * (k === 1 ? 1.1 : 1), f * (k === 1 ? 1.02 : 0.94), k === 1 ? 0.38 : 0.28, 0.16, 0.06, filt("lowpass", 1200))); },
    crow(o, t) { const n = 2 + (R() * 2 | 0); for (let k = 0; k < n; k++) tone(o, t + k * 0.45, "sawtooth", 640, 520, 0.32, 0.07, 0.02, filt("bandpass", 1300, 2)); },
    warbler(o, t) { const n = 6 + (R() * 8 | 0); for (let k = 0; k < n; k++) { const hi = k % 4 === 3; tone(o, t + k * 0.16, "sawtooth", hi ? 3800 : 1800 + R() * 600, hi ? 3200 : 1500, hi ? 0.08 : 0.12, 0.05, 0.005, filt("bandpass", hi ? 3500 : 2200, 3)); } },
    francolin(o, t) { [0, 0.25, 0.5, 0.62, 0.86].forEach((d, k) => tone(o, t + d, "square", k === 3 ? 2600 : 2100, k === 3 ? 2900 : 1900, 0.1, 0.04, 0.005, filt("bandpass", 2300, 4))); },
    heron(o, t) { tone(o, t, "sawtooth", 520, 380, 0.45, 0.1, 0.01, filt("bandpass", 900, 1.5)); hiss(o, t, 0.4, "bandpass", 1200, 1, 0.05); },
    duck(o, t) { for (let k = 0; k < 3 + (R() * 3 | 0); k++) tone(o, t + k * 0.22, "sawtooth", 340, 260, 0.14, 0.08, 0.01, filt("bandpass", 1000, 3)); },
    frog(o, t) { const n = 8 + (R() * 10 | 0), f = 900 + R() * 500; for (let k = 0; k < n; k++) tone(o, t + k * 0.055, "square", f * (1 - k * 0.012), f * (1 - k * 0.012) * 0.9, 0.035, 0.05, 0.003, filt("bandpass", 1500, 2)); },
    cricket(o, t) { const f = 4300 + R() * 600; for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) tone(o, t + c * 0.32 + k * 0.035, "sine", f, f, 0.02, 0.05, 0.002); },
    jackal(o, t) { const v = 2 + (R() * 3 | 0); for (let k = 0; k < v; k++) { const s = t + k * 0.3 + R() * 0.4, f = 600 + R() * 300; const os = ctx.createOscillator(), g = gain(0); os.frequency.setValueAtTime(f, s); os.frequency.linearRampToValueAtTime(f * 1.5, s + 0.5); os.frequency.linearRampToValueAtTime(f * 1.1, s + 1.4); env(g, s, 0.15, 0.7, 0.6, 0.05); chain(os, g, o); os.start(s); os.stop(s + 1.6); } },
    owl(o, t) { tone(o, t, "sine", 1650, 1250, 0.4, 0.09, 0.03); },
    cow(o, t) { const f = 105 + R() * 30; tone(o, t, "sawtooth", f, f * 1.25, 1.3, 0.22, 0.2, filt("lowpass", 700, 1.5)); },
    sheep(o, t) { const f = 380 + R() * 140, os = ctx.createOscillator(), g = gain(0), lfo = ctx.createOscillator(), lg = gain(f * 0.06); os.type = "sawtooth"; os.frequency.value = f; lfo.frequency.value = 22 + R() * 10; chain(lfo, lg); lg.connect(os.frequency);
      env(g, t, 0.05, 0.3, 0.3, 0.09); chain(os, filt("bandpass", 1400, 2), g, o); os.start(t); lfo.start(t); os.stop(t + 0.75); lfo.stop(t + 0.75); },
    pig(o, t) { for (let k = 0; k < 2 + (R() * 3 | 0); k++) { tone(o, t + k * 0.24, "sawtooth", 95, 80, 0.14, 0.14, 0.01, filt("lowpass", 600, 3)); hiss(o, t + k * 0.24, 0.12, "lowpass", 500, 1, 0.08); } },
    dog(o, t) { for (let k = 0; k < 2 + (R() * 3 | 0); k++) { const s = t + k * (0.25 + R() * 0.15); tone(o, s, "sawtooth", 420, 260, 0.12, 0.16, 0.005, filt("bandpass", 900, 1.5)); hiss(o, s, 0.08, "bandpass", 1200, 1, 0.08); } },
    donkey(o, t) { for (let k = 0; k < 4; k++) { const s = t + k * 0.55; tone(o, s, "sawtooth", 880, 820, 0.25, 0.12, 0.02, filt("bandpass", 1500, 2)); tone(o, s + 0.27, "sawtooth", 260, 220, 0.25, 0.14, 0.02, filt("lowpass", 900)); } },
    child(o, t) { voice(o, t, 280 + R() * 80, 0.35 + R() * 0.3, 0.1); },
    woman(o, t) { voice(o, t, 200 + R() * 40, 0.4 + R() * 0.4, 0.09); if (R() < 0.5) voice(o, t + 0.55, 210 + R() * 30, 0.3, 0.07); },
    man(o, t) { voice(o, t, 115 + R() * 30, 0.4 + R() * 0.4, 0.1); if (R() < 0.5) voice(o, t + 0.55, 120 + R() * 20, 0.35, 0.08); },
    sickle(o, t) { const f = hiss(o, t, 0.22, "bandpass", 2400, 1.5, 0.12); f.frequency.exponentialRampToValueAtTime(5200, t + 0.2); },
    slap(o, t) { hiss(o, t, 0.06, "lowpass", 900, 1, 0.3, 0.001); tone(o, t, "sine", 90, 60, 0.08, 0.25, 0.002); },
    thud(o, t) { tone(o, t, "sine", 75, 50, 0.14, 0.3, 0.003); hiss(o, t, 0.08, "lowpass", 400, 1, 0.12); },
    beat(o, t) { tone(o, t, "triangle", 160, 120, 0.06, 0.15, 0.002); hiss(o, t, 0.04, "bandpass", 1500, 1, 0.06); },
    clink(o, t) { for (const [f, v] of [[1850, 0.12], [2930, 0.08], [4710, 0.05]]) tone(o, t, "sine", f, f * 0.995, 0.35, v, 0.001); },
    quern(o, t) { const f = hiss(o, t, 0.5, "bandpass", 500, 1.2, 0.12, 0.08); f.frequency.linearRampToValueAtTime(900, t + 0.45); },
    splash(o, t) { hiss(o, t, 0.25, "lowpass", 1600, 0.7, 0.2, 0.002); for (let k = 0; k < 3; k++) tone(o, t + 0.04 + R() * 0.12, "sine", 600 + R() * 600, 1400 + R() * 800, 0.05, 0.04, 0.002); } };
  const stats = {};
  const SVOL = { sparrow: 0.45, crow: 0.6, hoopoe: 0.55, swift: 0.35, warbler: 0.6, francolin: 0.8, heron: 0.6, egret: 0.5, kingfisher: 0.55, beeeater: 0.45, frog: 0.5, owl: 0.55, jackal: 0.8, sheep: 0.6, goat: 0.6, cow: 0.9, dog: 0.55, donkey: 0.9 };
  function call(kind, x, y, z, vol = 1, ref = 6) { if (!ctx) return; stats[kind] = (stats[kind] || 0) + 1; const t = ctx.currentTime + 0.02;
    if (SAMPLES.has(kind)) return void SAMPLES.play(ctx, kind, at(x, y, z, vol * (SVOL[kind] ?? 0.6), ref), t); if (CALLS[kind]) CALLS[kind](at(x, y, z, vol, ref), t); }
  function init() { if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; } try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    SAMPLES.load(ctx).then(() => { for (const [k, v] of [["crickets", 0], ["frogs", 0], ["lapping", 0], ["palms", 0]]) { const g = gain(v); g.connect(outBus); SAMPLES.loop(ctx, k, g); beds["rec_" + k] = g; } });
    WHITE = buf(3, d => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
    BROWN = buf(4, d => { let l = 0; for (let i = 0; i < d.length; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; } });
    CRACKLE = buf(4, (d, sr) => { for (let n = 0; n < 4 * 60; n++) { const s0 = Math.floor(Math.random() * d.length), L = Math.floor(sr * (0.002 + Math.random() * 0.01)), a = 0.3 + Math.random() * 0.7; for (let j = 0; j < L && s0 + j < d.length; j++) d[s0 + j] += a * (Math.random() * 2 - 1) * Math.exp(-j / (L * 0.3)); } });
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; master = gain(0.85); master.connect(comp); comp.connect(ctx.destination);
    outLP = filt("lowpass", 18000, 0.5); outBus = gain(1); chain(outBus, outLP, master);
    // the temple hall's echo: a short, dense reverberation of plastered mud brick
    const verb = ctx.createConvolver(); verb.buffer = buf(1.8, (d, sr) => { for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sr * 0.45)); }); verbSend = gain(0); outLP.connect(verbSend); chain(verbSend, verb, master);
    // the steady sounds: wind, the rustle of palms and reeds, water at the bank, the murmur of the town, a hearth indoors
    const bed = (src, ...fs) => { const g = gain(0); chain(src, ...fs, g, outBus); return g; };
    beds.wind = bed(loop(BROWN, 0.7), filt("lowpass", 420)); beds.rustle = bed(loop(WHITE), filt("bandpass", 3200, 0.6)); beds.water = bed(loop(WHITE, 0.9), filt("bandpass", 650, 0.9)); beds.waterLow = bed(loop(BROWN), filt("lowpass", 240));
    beds.murmur = bed(loop(WHITE, 0.8), filt("bandpass", 520, 1.4), filt("peaking", 1300, 1)); beds.murmur2 = bed(loop(BROWN, 1.3), filt("bandpass", 260, 1.2));
    const fg = gain(0); chain(loop(CRACKLE), filt("highpass", 900), fg, master); const fl = gain(0); chain(loop(BROWN), filt("lowpass", 260), fl, master); beds.fire = fg; beds.fireLow = fl;
    // the kilns: a roar where they burn
    beds.kilns = MARKS.filter(m => /kiln|potters/i.test(m.name)).map(m => { const g = at(m.x, groundH(m.x, m.z) + 1.5, m.z, 0, 4); chain(loop(BROWN, 1.6), filt("lowpass", 500), g); const g2 = at(m.x, groundH(m.x, m.z) + 1.5, m.z, 0, 4); chain(loop(CRACKLE, 0.8), filt("highpass", 1200), g2); return { m, g, g2 }; }); }
  const set = (g, v, k = 0.4) => g.gain.setTargetAtTime(v, ctx.currentTime, k);
  // where can a sound come from: a random spot round you, 10 to 90 m off, that suits it
  function spot(minR, maxR, ok, tries = 8) { for (let k = 0; k < tries; k++) { const a = R() * 6.283, r = minR + R() * (maxR - minR), x = P_.x + Math.cos(a) * r, z = P_.z + Math.sin(a) * r; if (!ok || ok(x, z)) return [x, z]; } return null; }
  const wet = (x, z) => marshMask(x, z) > 0.15 || nearWater(x, z, 6), dry = (x, z) => !wet(x, z);
  const CRAFT = [["potters", ["slap"], 0.9], ["Potter and weavers", ["slap", "beat"], 0.9], ["brick yard", ["slap", "splash"], 1.1], ["barley harvest", ["sickle", "sickle", "man", "woman"], 1.6], ["reed boat", ["thud"], 0.5], ["ground loom", ["beat"], 0.8], ["coppersmith", ["clink"], 1.8], ["builders' ramp", ["thud", "man"], 0.9]];
  function step(dt) { if (!ctx || dt <= 0) return; const hour = SIM / 3600, night = hour < 5.2 || hour > 19.6, dawn = hour >= 5.2 && hour < 7.8, dusk = hour > 17.3 && hour <= 19.6, dayK = night ? 0.15 : 1;
    camera.getWorldPosition(P); camera.getWorldQuaternion(_q); FWD.set(0, 0, -1).applyQuaternion(_q); UPV.set(0, 1, 0).applyQuaternion(_q); const L = ctx.listener;
    if (L.positionX) { L.positionX.value = P.x; L.positionY.value = P.y; L.positionZ.value = P.z; L.forwardX.value = FWD.x; L.forwardY.value = FWD.y; L.forwardZ.value = FWD.z; L.upX.value = UPV.x; L.upY.value = UPV.y; L.upZ.value = UPV.z; } else { L.setPosition(P.x, P.y, P.z); L.setOrientation(FWD.x, FWD.y, FWD.z, UPV.x, UPV.y, UPV.z); }
    const x = P_.x, z = P_.z, dc = Math.hypot(x, z), town = 1 - sstepN(dc, 260, 520), mm = marshMask(x, z), nw = nearWater(x, z, 6) ? 1 : nearWater(x, z, 30) ? 0.45 : nearWater(x, z, 80) ? 0.12 : 0, ds = desertness(x, z), r = rGet(x, z), inside = !!INSIDE;
    const hall = !inside && TEMPLE.inHall(x, z) && P_.y > TEMPLE.top - 0.5;
    // muffled indoors; the hall's echo
    outLP.frequency.setTargetAtTime(inside ? 650 : hall ? 6000 : 18000, ctx.currentTime, 0.2); set(outBus, inside ? 0.55 : hall ? 0.6 : 1, 0.2); set(verbSend, hall ? 0.55 : 0, 0.3);
    set(beds.fire, inside ? 0.16 : 0); set(beds.fireLow, inside ? 0.1 : 0);
    // the wind in gusts: stronger out on the open plain and the desert than among the houses
    gustT -= dt; if (gustT <= 0) { gustT = 1.5 + R() * 4; gust = 0.35 + R() * 0.65; } const open = 1 - 0.65 * town;
    set(beds.wind, (0.06 + 0.1 * ds) * open * gust * (night ? 0.6 : 1), 1.2);
    const recW = !!beds.rec_lapping, palmsNear = r === 9 ? 1 : town > 0.2 ? 0.25 : 0.1; set(beds.rustle, (0.03 * mm + 0.02 * nw + 0.006) * gust * open, 0.8); if (beds.rec_palms) set(beds.rec_palms, 0.22 * palmsNear * (0.5 + 0.5 * gust) * (night ? 0.5 : 1) * (inside ? 0.3 : 1), 1.2);
    set(beds.water, recW ? 0.01 * nw : 0.05 * nw + 0.03 * Math.max(0, mm - 0.4), 0.6); set(beds.waterLow, (recW ? 0.03 : 0.08) * nw, 0.6); if (recW) set(beds.rec_lapping, 0.5 * nw + 0.15 * Math.max(0, mm - 0.4), 0.6);
    if (beds.rec_crickets) set(beds.rec_crickets, (night ? 0.16 : dusk ? 0.06 : 0) * (1 - 0.5 * town) * (inside ? 0.4 : 1), 2); if (beds.rec_frogs) set(beds.rec_frogs, (night || dusk ? 0.45 : 0.05) * Math.min(1, mm + nw) * (inside ? 0.3 : 1), 2);
    // the town's murmur: people near you talking, working, children; at night only a little
    let near = 0; for (const A of AG2) if (A.shown && Math.abs(A.x - x) < 30 && Math.abs(A.z - z) < 30) near++;
    babble += (R() - 0.5) * dt * 6; babble = clampN(babble, 0.3, 1); const mur = Math.min(1, near / 14) * dayK * babble; set(beds.murmur, 0.05 * mur, 0.15); set(beds.murmur2, 0.04 * mur, 0.15);
    // the kilns roar while they are fired
    for (const K of beds.kilns) { const d = Math.hypot(K.m.x - x, K.m.z - z), on = working() && d < 120 ? 1 : 0; set(K.g, 0.5 * on, 1); set(K.g2, 0.25 * on, 1); }
    // occasional sounds, each at its own rate (per second)
    const roll = (rate) => R() < rate * dt;
    const bird = (kind, rate, habitat, vol = 1, h = 4) => { if (roll(rate)) { const s = spot(12, 90, habitat); if (s) call(kind, s[0], groundH(s[0], s[1]) + h * (0.5 + R()), s[1], vol); } };
    if (!night) { const k = dawn ? 2.2 : dusk ? 1.4 : 0.8;
      const wt = Math.min(1, mm + nw);
      bird("sparrow", 0.12 * k * (0.3 + town), dry, 1, 3); bird("crow", 0.015 * k, null, 1, 10); bird("hoopoe", 0.006 * k * (0.3 + (r === 9 ? 1 : town)), dry, 1, 2); bird("swift", 0.03 * k * (0.2 + town) * (hour > 7 && hour < 19 ? 1 : 0.3), null, 1, 22);
      bird("warbler", 0.1 * k * wt, wet, 1, 2); bird("francolin", (dawn || dusk ? 0.05 : 0.012) * (1 - town), dry, 1, 0.5); bird("heron", 0.012 * wt, wet, 1, 3); bird("egret", 0.012 * wt, wet, 1, 4);
      bird("kingfisher", 0.025 * k * (nw > 0.3 ? 1 : mm * 0.5), wet, 1, 3); bird("beeeater", 0.02 * k * (1 - town) * (hour > 8 && hour < 18 ? 1 : 0), dry, 1, 14); }
    bird("frog", (night || dusk ? 0.15 : 0.04) * Math.min(1, mm + nw), wet, 1, 0.1); if (!beds.rec_crickets && night) bird("cricket", 1.2 * (1 - 0.5 * town), dry, 0.7, 0.1);
    if (night) { bird("jackal", 0.006 * (1 - town), dry, 1, 0.5); bird("owl", 0.012, null, 1, 5); }
    // the animals: the nearest of each kind calls now and then
    for (const [sp, kind, rate] of [["cow", "cow", 0.03], ["sheep", "sheep", 0.06], ["goat", "goat", 0.04]]) if (roll(rate * dayK)) { let best = null, bd = 90; for (const B of BEASTS) if (B.sp === sp && B.px !== undefined) { const d = Math.hypot(B.px - x, B.pz - z); if (d < bd) { bd = d; best = B; } }
      if (best) call(kind, best.px, groundH(best.px, best.pz) + 1, best.pz, sp === "pig" ? 0.6 : 1); }
    if (roll(0.015 * (0.3 + town) * (night ? 0.6 : 1))) { const s = spot(25, 120, dry); if (s) call("dog", s[0], groundH(s[0], s[1]) + 0.6, s[1]); }
    if (LATE && roll(0.015 * dayK)) { const s = spot(30, 150, dry); if (s) call("donkey", s[0], groundH(s[0], s[1]) + 1.2, s[1]); }
    // people: someone near you speaks or calls; the querns grinding in the yards in the morning
    if (roll(0.5 * dayK * Math.min(1, near / 6))) { let pick = null; for (let k = 0; k < 6 && !pick; k++) { const A = AG2[(R() * AG2.length) | 0]; if (A && A.shown && Math.hypot(A.x - x, A.z - z) < 35) pick = A; }
      if (pick) call(pick.role === "child" ? "child" : pick.role === "woman" ? "woman" : "man", pick.x, pick.y + 1.5, pick.z, 1, 3); }
    if (!LATE && town > 0.3 && hour > 6 && hour < 11 && roll(0.6 * town)) { const s = spot(8, 45, (sx, sz) => rGet(sx, sz) === 3); if (s) for (let k = 0; k < 3; k++) setTimeout(() => call("quern", s[0], groundH(s[0], s[1]) + 0.4, s[1], 0.8, 3), k * 650); }
    // the crafts, where they are worked
    if (working()) for (const m of MARKS) { if (m.hidden || Math.abs(m.x - x) > 90 || Math.abs(m.z - z) > 90) continue; const C = CRAFT.find(c => m.name.includes(c[0])); if (!C || !roll(C[2])) continue;
      const k = C[1][(R() * C[1].length) | 0], ox = (R() - 0.5) * 8, oz = (R() - 0.5) * 8; call(k, m.x + ox, groundH(m.x + ox, m.z + oz) + 0.8, m.z + oz, 1, 4); }
    last = [x, z]; }
  return { init, step, call, stats, get ctx() { return ctx; } }; })();

// ---------- the loop ----------
const clock = new THREE.Clock(), fwd = V3(0, 0, 0), side = V3(0, 0, 0), UP = V3(0, 1, 0);
let hudT = 0, mapT = 0, lblT = 0, loopErrs = 0;
const dayUp = new THREE.Color(), dayHor = new THREE.Color(), _c3 = new THREE.Color();
for (const H of HOUSES) { if (H.reed && H.flat) gReedFlat(H); else if (H.reed) gReedHut(H); else if (H.court) gCourtHouse(H); else if (H.type) gUbaidHouse(H); else gMudHouse(H); } gFlush(); buildKit(scene);
// the 250 m squares of houses: full detail near you, plain blocks further off
const LODS = new Map(); scene.traverse(o => { const k = o.userData && o.userData.key; if (!o.isMesh || typeof k !== "string" || !/^[HL]-?\d/.test(k)) return; const c = k.slice(1).split("|")[0]; if (!LODS.has(c)) { const [i, j] = c.split(",").map(Number); LODS.set(c, { x: (i + 0.5) * LOD_CELL, z: (j + 0.5) * LOD_CELL, H: [], L: [], near: null, far: null }); } LODS.get(c)[k[0]].push(o); });
for (const k in KIT) { const at = k.indexOf("@"); if (at < 0 || !KIT[k].im) continue; const c = k.slice(at + 1); if (!LODS.has(c)) { const [i, j] = c.split(",").map(Number); LODS.set(c, { x: (i + 0.5) * LOD_CELL, z: (j + 0.5) * LOD_CELL, H: [], L: [], near: null, far: null }); } (LODS.get(c).K ||= []).push([KIT[k].im, kitNear(k) * (IS_HEADSET ? 0.75 : 1)]); }
const LOD_LIST = [...LODS.values()], LOD_NEAR = IS_HEADSET ? 300 : 400, LOD_FAR = IS_HEADSET ? 3600 : 5200; let lodTick = 0;
function lodStep(force) { if (!force && (lodTick++ % 8)) return; for (const C of LOD_LIST) { const d = Math.hypot(C.x - P_.x, C.z - P_.z), near = d < LOD_NEAR + (C.near ? 60 : 0), far = d > LOD_FAR; if (near === C.near && far === C.far) continue; C.near = near; C.far = far; for (const m of C.H) m.visible = near; for (const m of C.L) m.visible = !near && !far; }
  for (const C of LOD_LIST) if (C.K) { const d = Math.hypot(C.x - P_.x, C.z - P_.z); for (const [im, r] of C.K) im.visible = d < r; } }
P_.y = groundAt(P_.x, P_.z); updateGround(P_.x, P_.z, 99); lodStep(true);
renderer.setAnimationLoop(() => { try { frame(); } catch (e) { if (loopErrs++ < 5) console.error(e.stack || e); renderer.render(scene, camera); } });
function frame() {
  const dt = Math.min(clock.getDelta(), 0.1), t = clock.elapsedTime, vr = renderer.xr.isPresenting;
  if (started) SIM += dt * timeRate; if (SIM > hms(24)) SIM -= hms(24);
  let ni = -1; for (let k = 0; k < NARR.length; k++) if (SIM >= NARR[k][0]) ni = k;
  if (ni !== narrI) { narrI = ni; if (ni >= 0 && started) say(`<b>${hm(NARR[ni][0])}</b> · ${NARR[ni][1]}`, 24); }
  let mx = 0, my = 0, run = 1, up = 0;
  if (vr) { const s = renderer.xr.getSession();
    for (const src of s?.inputSources || []) { const gp = src.gamepad; if (!gp) continue; const [ax, ay] = stick(gp.axes);
      if (src.handedness === "left") { mx += ax; my += ay; if (tap("L", gp, 4)) nextMoment(); if (tap("L", gp, 5)) cycleRate(); }
      else { if (gp.buttons[0]?.value > 0.3) run = 3; if (tap("R", gp, 4)) interact(); if (tap("R", gp, 5)) { placeI = (placeI + 1) % PLACES.length; goPlace(PLACES[placeI]); }
        if (Math.abs(ax) > 0.7 && snap) { vrTurn -= Math.sign(ax) * Math.PI / 6; snap = false; } else if (Math.abs(ax) < 0.3 && Math.abs(ay) < 0.3) snap = true; } }
    rig.rotation.y = vrTurn; fwd.set(0, 0, -1).applyQuaternion(camera.quaternion).applyQuaternion(rig.quaternion); }
  else { camera.rotation.set(pitch, yaw, 0, "YXZ"); camera.getWorldDirection(fwd); if (keys.KeyW || keys.ArrowUp) my -= 1; if (keys.KeyS || keys.ArrowDown) my += 1; if (keys.KeyD) mx += 1; if (keys.KeyA) mx -= 1;
    if (keys.ShiftLeft || keys.ShiftRight) run = 3; if (keys.ArrowLeft) yaw += 1.6 * dt; if (keys.ArrowRight) yaw -= 1.6 * dt; if (flying) up = (keys.Space ? 1 : 0) - (keys.KeyC ? 1 : 0); }
  fwd.y = 0; fwd.normalize(); side.crossVectors(fwd, UP).normalize();
  const sp = SPEEDS[speedI][0] * run;
  if (mx || my) { const ox = P_.x, oz = P_.z; P_.x += (fwd.x * -my + side.x * mx) * sp * dt; P_.z += (fwd.z * -my + side.z * mx) * sp * dt;
    const high = flying && P_.y > groundAt(P_.x, P_.z) + 6; if (INSIDE) { flying = false; insideClamp(P_); } else if (!high) pushOut(P_);
    if (!flying && groundAt(P_.x, P_.z) < -0.8 && groundH(P_.x, P_.z) < groundH(ox, oz)) { P_.x = ox; P_.z = oz; }   // too deep to wade further in; but you can always wade out
    if (!flying && !INSIDE && groundAt(P_.x, P_.z) > P_.y + 0.75) { P_.x = ox; P_.z = oz; } }   // too high a step: a wall   // the river is too deep to wade
  const g = groundAt(P_.x, P_.z);
  if (flying) P_.y = Math.max(g, P_.y + up * Math.max(4, sp) * dt); else P_.y = g > P_.y ? Math.min(g, P_.y + Math.max(3.2, sp * 1.2) * dt) : Math.max(g, P_.y - Math.max(7, sp) * dt);
  rig.position.set(P_.x, P_.y + (vr && SITTING ? 0.45 : 0), P_.z);
  updateGround(P_.x, P_.z);
  boatsStep(t); lifeStep(dt, t); beastStep(t); reedStep(); cropStep(); grassStep(); GRASS.visible = !INSIDE; writeStep(); smokeStep(dt); lodStep();
  for (const f of TECH_ANIM) f(t, dt);
  if (INSIDE) { const ub = !!(INSIDE.B.H?.type || INSIDE.B.H?.flat); sun.intensity *= 0.1; hemi.intensity *= ub ? 0.42 : 0.22; houseLight.intensity = (INSIDE.B.H?.flat ? 2.2 : ub ? 4.5 : 9) * (0.88 + 0.08 * Math.sin(t * 13) + 0.04 * Math.sin(t * 29)); INSIDE.G.traverse(o => { if (o.userData.fire) o.scale.y = o.userData.fire0 ?? (o.userData.fire0 = o.scale.y), o.scale.y = o.userData.fire0 * (0.8 + 0.3 * Math.sin(t * 11 + o.id)); }); }
  TEMPLE.light.intensity = !INSIDE && TEMPLE.inHall(P_.x, P_.z) && P_.y > TEMPLE.top - 0.5 ? 40 : 0; if (LATE) TEMPLE.light2.intensity = !INSIDE && TEMPLE.inCella(P_.x, P_.z) && P_.y < TEMPLE.ZIG.base + 4 ? 30 : 0; if (TEMPLE.light.intensity || (LATE && TEMPLE.light2.intensity)) { sun.intensity *= 0.25; hemi.intensity *= 0.45; }
  // the sun, sky and light
  const hour = SIM / 3600, S = sunAt(hour), el = S.el, day = clampN(el * 7 + 0.35, 0, 1), dusk = clampN(1 - el * 9, 0, 1) * (el > -0.12 ? 1 : 0);
  sun.position.copy(rig.position).addScaledVector(S.dir, 800); sun.target.position.copy(rig.position);
  sun.intensity = 3.0 * clampN(el * 6, 0, 1); sun.color.setRGB(1, 0.9 - 0.25 * dusk, 0.78 - 0.4 * dusk); hemi.intensity = 0.3 + 1.3 * day; hemi.color.setRGB(0.55 + 0.45 * day, 0.62 + 0.38 * day, 0.85 + 0.15 * day);   // a little moon and starlight at night
  dayUp.setRGB(0.2, 0.4, 0.78).multiplyScalar(0.04 + 0.96 * day); dayHor.setRGB(0.76, 0.8, 0.84).multiplyScalar(0.05 + 0.95 * day); dayHor.lerp(_c3.setRGB(0.98, 0.6, 0.38), dusk * 0.55);
  skyMat.uniforms.up.value.copy(dayUp); skyMat.uniforms.hor.value.copy(dayHor); scene.fog.color.copy(dayHor); sky.position.copy(rig.position);
  sunDisc.position.copy(rig.position).addScaledVector(S.dir, 20000); sunDisc.lookAt(rig.position); sunDisc.visible = el > -0.03;
  water.position.x = Math.round(P_.x / 500) * 500; water.position.z = Math.round(P_.z / 500) * 500;
  lblT -= dt; if (lblT <= 0) { lblT = 0.15; updateLabels(); }
  msgT -= dt; if (msgT <= 0 && MSG.style.display !== "none") { MSG.style.display = "none"; msgText = ""; vrDirty = true; }
  mapT -= dt; if (mapT <= 0) { mapT = 0.25; if (MAPC.style.display !== "none" && !vr) drawMap(MAPC, 240, MAP_SPANS[mapSpanI]); if (vr) { drawMap(wristC, 512, MAP_SPANS[mapSpanI]); wristT.needsUpdate = true; } }
  hudT -= dt; if (hudT <= 0) { hudT = 0.3;
    let nearM = null, nd = 1e9; for (const m of MARKS) { if (m.follow || m.hidden) continue; const d = Math.hypot(m.x - P_.x, m.z - P_.z); if (d < m.r && d < nd) { nd = d; nearM = m; } }
    const street = TEMPLE.inHall(P_.x, P_.z) && P_.y > TEMPLE.top - 0.5 ? (LATE ? "in the shrine on the top of the ziggurat" : "inside the temple") : LATE && TEMPLE.inCella(P_.x, P_.z) ? "in the temple of Enki, before his statue" : LATE && TEMPLE.inEcourt(P_.x, P_.z) ? "in the court of the temple of Enki" : LATE && P_.y > TEMPLE.ZIG.base + 3 && Math.hypot(P_.x, P_.z) < 70 ? "on the ziggurat" : Math.hypot(P_.x, P_.z) < 420 ? "in the town" : marshMask(P_.x, P_.z) > 0.15 ? "in the marsh" : desertness(P_.x, P_.z) > 0.4 ? "on the desert edge" : "in the country round Eridu";
    const DB = INSIDE ? null : buildingAtDoor(P_.x, P_.z), where = INSIDE ? "inside · E near things to read · E at the door to go out" : DB ? "at a door · <b>E: go inside</b>" : nearM ? `at <b>${nearM.name}</b> · E to read` : street;
    HUD.innerHTML = `<b>Eridu, a spring day about ${LATE ? "2040 BC, in the reign of Amar-Sin" : "4500 BC"}</b> · ${hm(SIM)}${timeRate > 1 ? ` (time ×${timeRate})` : ""} · ${flying ? "flying" : SPEEDS[speedI][1] + (run > 1 ? ", running" : "")}<br>${where}<br><span style="color:#c8b898;font-size:12.5px">WASD walk · drag to look · shift run · − / = pace · E read · N next moment · T time speed · L markers · F fly · M map</span>`;
    if (vr && (vrDirty || ((t * 3) | 0) % 3 === 0)) { drawVR(`${hm(SIM)} · ${where.replace(/<[^>]+>/g, "")}`, msgText || "Left stick walk · right stick turn · trigger run · A read · B next place · X next moment · Y time speed"); vrDirty = false; } }
  SOUND.step(dt);
  renderer.render(scene, camera);
}
