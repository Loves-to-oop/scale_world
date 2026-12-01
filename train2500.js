// train2500.js -- mixed reality: your room is a car of a modern train running from Uruk to Giza about 2560 BC, late in the reign of Khufu,
// in spring (barley harvest). Built into train2500.html by build.py. No one outside can see the train, its rails or its stations.
// Through the windows of your own room (from the headset's space setup), or windows the program adds to your walls, you see the land as it
// then was: the canals, palms and reed marshes of Sumer; the cities of the Early Dynastic kings; the Euphrates north to Mari; the steppe and
// Ebla; Byblos loading cedar for Egypt; the Levant; the Sinai; the Delta; and Giza with Khufu's newly finished pyramid in white limestone.
// Things are marked known, inferred or typical. Absent because they did not yet exist: the Sphinx, Khafre's pyramid, camels, horses, chickens.
const IS_HEADSET = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, stencil: true }); renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(Math.min(devicePixelRatio, IS_HEADSET ? 1 : 2)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.xr.enabled = true; document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 60000), rig = new THREE.Group(); rig.add(camera); camera.position.y = 1.6;
addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
const O3 = new THREE.Object3D(), clampN = THREE.MathUtils.clamp, sstepN = THREE.MathUtils.smoothstep, lerpN = THREE.MathUtils.lerp, UP = V3(0, 1, 0);
let s0 = 48271; const rnd = () => (s0 = (s0 * 16807) % 2147483647) / 2147483647;
const seeded = n => { let s = (Math.imul(n | 0, 2654435761) ^ 40503) >>> 0 || 1; return () => (s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296; };
function hash(i, j) { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + 982451653) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, z) { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz); const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function fbm(x, z, n = 4) { let a = 0, f = 1, w = 0.5, s = 0; for (let k = 0; k < n; k++) { a += w * vnoise(x * f, z * f); s += w; f *= 2.03; w *= 0.5; } return a / s; }
const tex = (w, h, draw, rep = [1, 1]) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const speckle = (base, n, cols, sw = 2, sh = 2) => (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let k = 0; k < n; k++) { g.fillStyle = cols[(rnd() * cols.length) | 0]; g.globalAlpha = 0.25 + rnd() * 0.4; g.fillRect(rnd() * w, rnd() * h, sw * (0.5 + rnd()), sh * (0.5 + rnd())); } g.globalAlpha = 1; };
// merging small parts into one geometry, with a vertex shade (darker on undersides and where a part carries a darker shade)
function mergeG(parts) { let n = 0; const gs = parts.map(([g, m]) => { const q = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(m); n += q.attributes.position.count; return q; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
  for (const q of gs) { const c = q.attributes.position.count; pos.set(q.attributes.position.array, o * 3); nor.set(q.attributes.normal.array, o * 3); for (let i = 0; i < c; i++) { const sh = q.attributes.color ? q.attributes.color.getX(i) : 1, ny = q.attributes.normal.getY(i), v = sh * (0.8 + 0.2 * (ny * 0.5 + 0.5)); col[(o + i) * 3] = col[(o + i) * 3 + 1] = col[(o + i) * 3 + 2] = v; } o += c; }
  const out = new THREE.BufferGeometry(); out.setAttribute("position", new THREE.BufferAttribute(pos, 3)); out.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); out.setAttribute("color", new THREE.BufferAttribute(col, 3)); return out; }
const MT = (x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) => new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), V3(sx, sy, sz));
const shade = (g, v) => { g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(v), 3)); return g; };
// ---------- the map: latitude and longitude to metres (x east, z south), centred about 32.5 N, 38.5 E ----------
const LAT0 = 32.5, LON0 = 38.5, KX = 111320 * Math.cos(LAT0 * Math.PI / 180), KZ = 110574;
const LL = (lat, lon) => [(lon - LON0) * KX, -(lat - LAT0) * KZ];
function poly(pts) { const P = pts.map(([a, b]) => LL(a, b)); let x0 = 1e12, x1 = -1e12, z0 = 1e12, z1 = -1e12; for (const [x, z] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  return { P, box: [x0, x1, z0, z1], inside(x, z) { if (x < x0 || x > x1 || z < z0 || z > z1) return false; let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; },
    edge(x, z) { let b = 1e12; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, az] = P[j], [bx, bz] = P[i], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, t = l2 ? clampN(((x - ax) * dx + (z - az) * dz) / l2, 0, 1) : 0; b = Math.min(b, Math.hypot(x - ax - t * dx, z - az - t * dz)); } return b; } }; }
function line(pts) { const P = pts.map(([a, b]) => LL(a, b)); let x0 = 1e12, x1 = -1e12, z0 = 1e12, z1 = -1e12; for (const [x, z] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  return { P, box: [x0, x1, z0, z1], d(x, z, m = 1e12) { if (x < x0 - m || x > x1 + m || z < z0 - m || z > z1 + m) return 1e12; let b = 1e12; for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, t = l2 ? clampN(((x - ax) * dx + (z - az) * dz) / l2, 0, 1) : 0; b = Math.min(b, Math.hypot(x - ax - t * dx, z - az - t * dz)); } return b; } }; }
// ---------- sea: the eastern Mediterranean, and the head of the Gulf (then some way north of today's coast: the marshes reached toward Ur) ----------
const MED = poly([[37.0, 27.0], [36.8, 30.5], [36.6, 32.5], [36.8, 34.6], [36.6, 35.6], [36.2, 35.85], [35.6, 35.75], [35.15, 35.9], [34.75, 35.95], [34.43, 35.8], [34.12, 35.63], [33.9, 35.48], [33.56, 35.36],
  [33.27, 35.2], [32.83, 34.98], [32.5, 34.88], [32.08, 34.75], [31.6, 34.5], [31.32, 34.25], [31.18, 33.9], [31.1, 33.4], [31.15, 32.9], [31.08, 32.4], [31.25, 32.0], [31.45, 31.6], [31.55, 31.1], [31.5, 30.6],
  [31.4, 30.2], [31.25, 29.9], [31.0, 29.5], [30.9, 28.5], [31.2, 27.0]]);
const GULF = poly([[30.95, 46.6], [30.6, 46.9], [30.2, 47.6], [29.9, 48.3], [29.4, 48.6], [28.5, 49.5], [28.5, 51.0], [29.5, 50.5], [30.2, 49.4], [30.7, 48.3], [31.0, 47.4]]);
function seaDist(x, z) { const inM = MED.inside(x, z), inG = GULF.inside(x, z); let d = Math.min(MED.edge(x, z), GULF.edge(x, z)); return inM || inG ? d : -d; }
// ---------- relief: the Lebanon and Anti-Lebanon, the hills of Palestine, the Syrian plateau, the Zagros far to the east; the Nile and its desert edges ----------
const LEBANON = line([[34.65, 36.2], [34.2, 35.95], [33.85, 35.75], [33.5, 35.6], [33.25, 35.5]]), ANTILEB = line([[34.35, 36.6], [33.9, 36.3], [33.4, 35.85]]);
const PALEST = line([[33.0, 35.4], [32.6, 35.3], [32.2, 35.25], [31.8, 35.15], [31.4, 35.05]]), CARMEL = line([[32.75, 34.98], [32.55, 35.2]]);
const BISHRI = line([[35.6, 39.0], [35.25, 39.6]]), ZAGROS = line([[35.5, 45.5], [34.0, 46.5], [33.0, 47.0], [32.0, 48.0]]);
const RIVERS = [
  ["the Euphrates", line([[31.0, 46.15], [31.33, 45.65], [31.8, 45.15], [32.3, 44.65], [32.55, 44.55], [33.05, 44.2], [33.4, 43.6], [33.64, 42.83], [34.1, 42.35], [34.4, 41.95], [34.47, 41.3], [34.55, 40.9], [35.0, 40.4], [35.45, 39.95], [35.95, 39.05], [36.05, 38.3], [36.3, 38.2], [37.0, 38.0]]), 260],
  ["the Tigris", line([[31.0, 47.4], [32.2, 46.0], [33.3, 44.4], [34.2, 43.9], [35.5, 43.25], [36.35, 43.15]]), 220],
  ["the Shatt en-Nil canal", line([[32.6, 44.6], [32.13, 45.23], [31.78, 45.51], [31.4, 45.75]]), 40], ["the Balikh", line([[35.95, 39.05], [36.5, 39.0], [36.9, 39.1]]), 30],
  ["the Orontes", line([[36.2, 35.9], [36.1, 36.15], [35.8, 36.45], [35.15, 36.6], [34.8, 36.7], [34.5, 36.55], [34.25, 36.4]]), 50], ["the Jordan", line([[33.2, 35.6], [32.7, 35.57], [32.2, 35.55], [31.8, 35.55]]), 30],
  ["the Nile", line([[29.4, 31.25], [29.85, 31.25], [30.05, 31.23], [30.15, 31.15]]), 750], ["the Canopic branch", line([[30.15, 31.15], [30.6, 30.85], [31.0, 30.5], [31.3, 30.3]]), 300],
  ["the Pelusiac branch", line([[30.15, 31.15], [30.5, 31.5], [30.8, 31.95], [31.05, 32.5]]), 280], ["the Sebennytic branch", line([[30.15, 31.15], [30.6, 31.1], [31.0, 31.15], [31.45, 31.2]]), 250]];
const NILE = RIVERS[6][1], DELTA = poly([[30.15, 31.2], [30.55, 30.55], [31.1, 30.0], [31.45, 30.5], [31.55, 31.1], [31.25, 32.0], [31.05, 32.55], [30.6, 31.95], [30.25, 31.5]]);
function mountainH(x, z) { let h = 0; const m = (L, r, top, w, s) => { const d = L.d(x, z, r); if (d < r) h = Math.max(h, (1 - sstepN(d, w, r)) * (top + top * 0.5 * (fbm(x / s, z / s, 4) - 0.5))); };
  m(LEBANON, 3e4, 2300, 4e3, 6000); m(ANTILEB, 2.8e4, 1900, 5e3, 6000); m(PALEST, 3e4, 650, 8e3, 5000); m(CARMEL, 1e4, 450, 2e3, 3000); m(BISHRI, 3e4, 650, 6e3, 7000); m(ZAGROS, 9e4, 2200, 2e4, 9000); return h; }
// the land's climate along the way: alluvial Sumer and Akkad, the Euphrates valley through the steppe, northern Syria, the Levant, the Sinai, the Delta, the Nile valley and its desert
function zoneOf(x, z) { const lat = LAT0 - z / KZ, lon = LON0 + x / KX;
  if (lon > 43.4) return "sumer"; if (lon > 39.4) return "euphrates"; if (lat > 34.9 && lon > 36.2) return "syria"; if (lon > 34.4 && lat > 31.3) return "levant"; if (lon > 32.6) return "sinai"; return DELTA.inside(x, z) ? "delta" : "egypt"; }
// ---------- the route: Uruk to Giza, along the ways a traveller of the time would go ----------
// Up the Euphrates (the river road of Sumer and Akkad, past Nippur and Kish to Sippar, then by Hit's bitumen springs to Mari and Tuttul),
// west across the plateau to Ebla, south by the Orontes and through the Homs gap to the coast at Byblos (Egypt's cedar port), down the coast,
// through the Carmel pass to Megiddo, along the coastal plain, across the north of Sinai by the 'Ways of Horus', into the eastern Delta, past
// Bubastis and Heliopolis, over the Nile to Giza. [name, lat, lon, ground elevation (m), station?] Names only for places that existed then.
const WAY = [["Uruk", 31.3225, 45.6363, 8, 1], ["", 31.55, 45.58, 10], ["Shuruppak", 31.776, 45.51, 12, 1], ["", 31.95, 45.37, 15], ["Nippur", 32.127, 45.233, 18, 1], ["", 32.35, 44.9, 25], ["Kish", 32.546, 44.604, 32, 1],
  ["", 32.8, 44.42, 36], ["Sippar", 33.06, 44.25, 38, 1], ["", 33.35, 43.65, 50], ["Hit", 33.64, 42.83, 60, 1], ["", 34.05, 42.4, 120], ["", 34.46, 41.95, 150], ["", 34.48, 41.35, 165], ["Mari", 34.549, 40.888, 175, 1],
  ["Terqa", 34.98, 40.44, 190, 0], ["", 35.45, 39.95, 215], ["Tuttul", 35.95, 39.05, 250, 1], ["", 36.05, 38.3, 330], ["", 35.95, 37.6, 380], ["Ebla", 35.798, 36.798, 400, 1], ["", 35.4, 36.72, 320],
  ["the Orontes valley", 34.84, 36.8, 420, 1], ["", 34.62, 36.45, 480], ["", 34.45, 35.95, 120], ["", 34.3, 35.75, 30], ["Byblos", 34.119, 35.646, 25, 1], ["", 33.9, 35.52, 25], ["Sidon", 33.56, 35.37, 20, 0],
  ["Tyre", 33.27, 35.2, 15, 0], ["", 32.9, 35.08, 25], ["", 32.68, 35.12, 60], ["Megiddo", 32.585, 35.185, 150, 1], ["", 32.45, 35.0, 80], ["", 32.08, 34.85, 30], ["", 31.7, 34.6, 40], ["", 31.52, 34.45, 40],
  ["", 31.25, 34.1, 40], ["", 31.12, 33.6, 30], ["the Ways of Horus", 31.05, 33.1, 20, 1], ["", 31.0, 32.7, 8], ["", 31.0, 32.45, 5], ["", 30.85, 32.1, 6], ["", 30.7, 31.75, 8], ["Bubastis", 30.57, 31.51, 12, 1],
  ["", 30.35, 31.4, 16], ["Heliopolis", 30.13, 31.30, 22, 1], ["", 30.08, 31.2, 20], ["", 30.02, 31.17, 20], ["Giza", 29.9805, 31.1465, 20, 1]];
const ROUTE = (() => { const P = WAY.map(w => { const [x, z] = LL(w[1], w[2]); return new THREE.Vector3(x, w[3], z); });
  const curve = new THREE.CatmullRomCurve3(P, false, "centripetal"); curve.arcLengthDivisions = 30000;
  const L = curve.getLength(), n = Math.ceil(L / 40), X = new Float64Array(n + 1), Z = new Float64Array(n + 1), E = new Float32Array(n + 1), HY = new Float64Array(n + 1);
  for (let i = 0; i <= n; i++) { const p = curve.getPointAt(i / n); X[i] = p.x; Z[i] = p.z; E[i] = p.y; }
  for (let pass = 0; pass < 3; pass++) { const c = E.slice(); for (let i = 0; i <= n; i++) { let s = 0, k = 0; for (let j = -40; j <= 40; j++) { const q = i + j; if (q >= 0 && q <= n) { s += c[q]; k++; } } E[i] = s / k; } }
  let prev = 0; for (let i = 0; i <= n; i++) { const a = Math.max(0, i - 8), b = Math.min(n, i + 8); let y = Math.atan2(-(X[b] - X[a]), -(Z[b] - Z[a])); if (i) y = prev + Math.atan2(Math.sin(y - prev), Math.cos(y - prev)); HY[i] = prev = y; }
  const stops = WAY.map(w => { const [x, z] = LL(w[1], w[2]); let best = 0, bd = 1e18; for (let i = 0; i <= n; i += 2) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < bd) { bd = d; best = i; } } return { name: w[0], s: best * (L / n), i: best, stop: !!w[4] }; }).filter(s => s.name);
  return { X, Z, E, HY, n, step: L / n, L, stops, stations: stops.filter(s => s.stop) }; })();
function routeAt(s) { const f = clampN(s / ROUTE.step, 0, ROUTE.n - 1e-6), i = Math.floor(f), u = f - i, R = ROUTE; return { x: R.X[i] + (R.X[i + 1] - R.X[i]) * u, z: R.Z[i] + (R.Z[i + 1] - R.Z[i]) * u, y: R.E[i] + (R.E[i + 1] - R.E[i]) * u, h: R.HY[i] + (R.HY[i + 1] - R.HY[i]) * u }; }
const RGRID = new Map(); for (let i = 0; i <= ROUTE.n; i += 5) { const k = Math.floor(ROUTE.X[i] / 4000) + "," + Math.floor(ROUTE.Z[i] / 4000); if (!RGRID.has(k)) RGRID.set(k, []); RGRID.get(k).push(i); }
function routeNear(x, z) { const gx = Math.floor(x / 4000), gz = Math.floor(z / 4000); let best = -1, bd = 1e18;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const i of RGRID.get((gx + a) + "," + (gz + b)) || []) { const d = (ROUTE.X[i] - x) ** 2 + (ROUTE.Z[i] - z) ** 2; if (d < bd) { bd = d; best = i; } }
  if (best < 0) return null; for (let i = Math.max(0, best - 5); i <= Math.min(ROUTE.n, best + 5); i++) { const d = (ROUTE.X[i] - x) ** 2 + (ROUTE.Z[i] - z) ** 2; if (d < bd) { bd = d; best = i; } } return { i: best, d: Math.sqrt(bd), e: ROUTE.E[best] }; }
// ---------- the ground's height ----------
const WATER = 0, RGRID2 = new Map(); for (let i = 0; i <= ROUTE.n; i += 25) { const k = Math.floor(ROUTE.X[i] / 20000) + "," + Math.floor(ROUTE.Z[i] / 20000); if (!RGRID2.has(k)) RGRID2.set(k, []); RGRID2.get(k).push(i); }
function baseLevel(x, z) { const gx = Math.floor(x / 20000), gz = Math.floor(z / 20000); let bd = 1e18, e = 200;
  for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const i of RGRID2.get((gx + a) + "," + (gz + b)) || []) { const d = (ROUTE.X[i] - x) ** 2 + (ROUTE.Z[i] - z) ** 2; if (d < bd) { bd = d; e = ROUTE.E[i]; } } return e; }
const [GZX, GZZ] = LL(29.9792, 31.1342);   // the Great Pyramid
function riverLevel(x, z) { return baseLevel(x, z) - 1.2; }
function naturalH(x, z) { const sd = seaDist(x, z); if (sd > 0) return -Math.min(40, 3 + sd / 200); const zn = zoneOf(x, z), b = baseLevel(x, z);
  let h = b + (zn === "sumer" ? 1.5 * fbm(x / 3000, z / 3000, 3) : zn === "delta" ? 1.2 * fbm(x / 2500, z / 2500, 3) : zn === "egypt" ? 2 * fbm(x / 3000, z / 3000, 3) : 35 * fbm(x / 9000 + 7, z / 9000, 4) + 12 * (fbm(x / 2500, z / 2500 + 9, 3) - 0.5));
  if (zn === "sinai") h += 14 * Math.pow(Math.abs(Math.sin(x / 140 + 3 * fbm(x / 900, z / 900, 2)) * fbm(x / 600, z / 600, 2)), 1.4);   // dunes
  if (zn === "egypt" || zn === "delta") { const dn = NILE.d(x, z, 3e4); if (zn === "egypt" && dn < 3e4) h += (45 + 25 * fbm(x / 4000, z / 4000, 3)) * sstepN(dn, 5500, 7500); }   // the desert plateaus either side of the valley
  { const gx = x - GZX, gz = z - GZZ, gd = Math.hypot(gx, gz); if (gd < 4000) { const plat = sstepN(gx, 900, 400) * (1 - sstepN(gd, 2500, 3800)); h = Math.max(h, lerpN(h, 60 + 6 * fbm(x / 400, z / 400, 2), plat)); } }   // the Giza plateau, 40 m above the valley
  h = Math.max(h, mountainH(x, z) + b * 0.3); h *= sstepN(-sd, 0, 2500); h = Math.max(h, 1.5 * sstepN(-sd, 0, 300));
  for (const [, R, w] of RIVERS) { const d = R.d(x, z, 4000); if (d < w + 2500) { const lv = riverLevel(x, z); h = lerpN(Math.min(h, lv - 2.5), Math.max(h, lv + 0.6), sstepN(d, w * 0.5, w * 0.5 + 400)); } }
  return h; }
function terrainH(x, z) { const h = naturalH(x, z); if (h < 0) return h; const r = routeNear(x, z); if (!r || r.d > 2500 || h <= r.e - 0.5) return h; return lerpN(r.e - 0.5, h, sstepN(r.d, 40, h > r.e + 60 ? 2500 : 1000)); }
// ---------- the moving origin: everything outside is drawn relative to ORIGIN, which jumps to keep up with the train ----------
const ORIGIN = { x: 0, z: 0 }, WORLD = new THREE.Group(); scene.add(WORLD); const ANCHORED = [];
function anchor(obj, x, y, z) { obj.position.set(x - ORIGIN.x, y, z - ORIGIN.z); ANCHORED.push({ obj, x, y, z }); WORLD.add(obj); return obj; }
function unanchor(obj) { const i = ANCHORED.findIndex(a => a.obj === obj); if (i >= 0) ANCHORED.splice(i, 1); WORLD.remove(obj); }
function recentre(x, z) { ORIGIN.x = Math.round(x / 1000) * 1000; ORIGIN.z = Math.round(z / 1000) * 1000; for (const a of ANCHORED) a.obj.position.set(a.x - ORIGIN.x, a.y, a.z - ORIGIN.z); for (const L of LEVELS) L.dirty = true; }
// ---------- sky, sun, haze: a clear spring sky with a little high cloud, dust haze low down ----------
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { up: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sd: { value: V3(0, 1, 0) }, tm: { value: 0 } },
  vertexShader: "varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
  fragmentShader: `#define OCT ${IS_HEADSET ? 3 : 4}
uniform vec3 up, hor, sd; uniform float tm; varying vec3 vp;
float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float nn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hh(i), hh(i + vec2(1.0, 0.0)), f.x), mix(hh(i + vec2(0.0, 1.0)), hh(i + vec2(1.0, 1.0)), f.x), f.y); }
float fb(vec2 p){ float s = 0.0, a = 0.5; for (int k = 0; k < OCT; k++) { s += a * nn(p); p = p * 2.03 + 17.0; a *= 0.5; } return s; }
void main(){ vec3 d = normalize(vp); float y = max(d.y, 0.0); vec3 c = mix(hor, up, pow(y, 0.5)); float s = max(dot(d, sd), 0.0), sv = smoothstep(-0.06, 0.02, sd.y);
  c += vec3(1.0, 0.85, 0.65) * (pow(s, 6.0) * 0.25 + pow(s, 64.0) * 0.6) * sv;
  if (d.y > 0.0) { vec2 q = d.xz / (d.y + 0.15) * 0.8 + vec2(tm * 0.0005, 0.0); float f = fb(q * vec2(1.0, 3.0)); float cl = smoothstep(0.62, 0.85, f) * smoothstep(0.02, 0.15, d.y) * 0.55; c = mix(c, vec3(max(max(hor.r, hor.g), hor.b) * 1.05), cl); }
  gl_FragColor = vec4(c, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
const sky = new THREE.Mesh(new THREE.SphereGeometry(50000, 32, 16), skyMat); sky.renderOrder = -1; WORLD.add(sky);
scene.fog = new THREE.FogExp2(0xd8d0c0, IS_HEADSET ? 0.00011 : 0.00008);
const sun = new THREE.DirectionalLight(0xfff2dc, 2.8), hemi = new THREE.HemisphereLight(0xc8d8ea, 0x8a7a5a, 1.0); WORLD.add(sun, sun.target, hemi);
const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(400, 24), new THREE.MeshBasicMaterial({ color: 0xfff6e0, fog: false, toneMapped: false })); WORLD.add(sunDisc);
// ripples for the sea and the rivers: a tileable normal map
const RIPPLE = (() => { const c = document.createElement("canvas"), W = 256; c.width = c.height = W; const g = c.getContext("2d"), D = g.createImageData(W, W), H = new Float32Array(W * W), r = seeded(77), wv = [];
  for (let k = 0; k < 24; k++) wv.push([1 + (r() * 9 | 0), (r() * 9 | 0) - 4, r() * 6.28, 0.3 + r()]); for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { let v = 0; for (const [a, b, p, s] of wv) v += Math.sin((a * i + b * j) / W * 6.283 + p) / (a + Math.abs(b)) * s; H[j * W + i] = v; }
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const dx = H[j * W + (i + 1) % W] - H[j * W + (i + W - 1) % W], dy = H[((j + 1) % W) * W + i] - H[((j + W - 1) % W) * W + i], l = Math.hypot(dx * 6, dy * 6, 1), k = 4 * (j * W + i); D.data[k] = (-dx * 6 / l * 0.5 + 0.5) * 255; D.data[k + 1] = (-dy * 6 / l * 0.5 + 0.5) * 255; D.data[k + 2] = (1 / l * 0.5 + 0.5) * 255; D.data[k + 3] = 255; }
  g.putImageData(D, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
const seaMat = new THREE.MeshStandardMaterial({ color: 0x2e5a66, roughness: 0.12, metalness: 0.1, normalMap: RIPPLE, normalScale: new THREE.Vector2(0.4, 0.4) }); seaMat.normalMap.repeat.set(3000, 3000);
const water = new THREE.Mesh(new THREE.PlaneGeometry(120000, 120000).rotateX(-Math.PI / 2), seaMat); water.position.y = WATER; WORLD.add(water);
// the rivers: ribbons of water at their own level, rebuilt round the train as it goes (the Euphrates at Mari is 175 m above the sea)
const riverMat = new THREE.MeshStandardMaterial({ color: 0x5a6a58, roughness: 0.14, metalness: 0.05, normalMap: RIPPLE.clone(), normalScale: new THREE.Vector2(0.35, 0.35) }); riverMat.normalMap.repeat.set(1, 1);
const RIBBONS = []; let ribbonAt = { x: 1e12, z: 1e12 };
function buildRivers(cx, cz) { for (const m of RIBBONS) { unanchor(m); m.geometry.dispose(); } RIBBONS.length = 0; ribbonAt = { x: cx, z: cz };
  for (const [, R, w] of RIVERS) { if (R.d(cx, cz, 2e4) > 2e4) continue; const pos = [], uv = [], idx = []; let n = 0, prevOk = false;
    for (let i = 1; i < R.P.length; i++) { const [ax, az] = R.P[i - 1], [bx, bz] = R.P[i], L = Math.hypot(bx - ax, bz - az), steps = Math.ceil(L / 150), nx = -(bz - az) / L, nz = (bx - ax) / L;
      for (let k = 0; k <= steps; k++) { const t = k / steps, x = ax + (bx - ax) * t, z = az + (bz - az) * t, ok = Math.hypot(x - cx, z - cz) < 24000; if (!ok) { prevOk = false; continue; }
        const y = riverLevel(x, z) - 0.6; for (const e of [-1, 1]) { pos.push(x + nx * e * w / 2 - cx, y, z + nz * e * w / 2 - cz); uv.push(e * w / 60, (i * 1000 + k * 150) / 60); }
        if (prevOk) { const q = 2 * n; idx.push(q - 2, q, q - 1, q - 1, q, q + 1); } prevOk = true; n++; } }
    if (n < 2) continue; const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, riverMat); m.frustumCulled = false; RIBBONS.push(anchor(m, cx, 0, cz)); } }
// the sun for a date and place: about 10 April (spring; the barley harvest), declination +7.5°
function sunDir(hour, latDeg) { const dec = 7.5 * Math.PI / 180, lat = latDeg * Math.PI / 180, H = (hour - 12) * 15 * Math.PI / 180;
  const el = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H)), az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(lat) - Math.sin(lat) * Math.cos(H));
  return { el, v: V3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)) }; }
// ---------- the ground: nested grids, each twice as coarse as the last, following the train ----------
const GN = IS_HEADSET ? 96 : 128, NLV = IS_HEADSET ? 9 : 10, CELL0 = 2;
const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, map: tex(256, 256, speckle("#c8c8c8", 7000, ["#eeeeee", "#8a8a8a", "#a8a8a8", "#d8d8d8"], 1.5, 3)) });
const LEVELS = [];
for (let k = 0; k < NLV; k++) { const n = GN + 1, geo = new THREE.BufferGeometry(), idx = new Uint16Array(GN * GN * 6); let o = 0;
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.set([a, c, b, b, c, d], o); o += 6; }
  geo.setIndex(new THREE.BufferAttribute(idx, 1)); for (const [nm, sz] of [["position", 3], ["color", 3], ["uv", 2], ["normal", 3]]) geo.setAttribute(nm, new THREE.BufferAttribute(new Float32Array(n * n * sz), sz));
  const mesh = new THREE.Mesh(geo, groundMat); mesh.frustumCulled = false; WORLD.add(mesh); LEVELS.push({ c: CELL0 * 2 ** k, ox: NaN, oz: NaN, H: new Float32Array(n * n), C: new Float32Array(n * n * 3), geo, mesh, dirty: true }); }
const _gc = new THREE.Color(), _c1 = new THREE.Color();
function levelRecentre(L, cx, cz) { const c = L.c, n = GN + 1, step = 2 * c, ox = Math.round(cx / step) * step, oz = Math.round(cz / step) * step; if (ox === L.ox && oz === L.oz) return false;
  const H2 = new Float32Array(n * n), C2 = new Float32Array(n * n * 3), had = !isNaN(L.ox), di = had ? Math.round((ox - L.ox) / c) : 0, dj = had ? Math.round((oz - L.oz) / c) : 0;
  for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) { const k = j * n + i, si = i + di, sj = j + dj; if (had && si >= 0 && si <= GN && sj >= 0 && sj <= GN) { const q = sj * n + si; H2[k] = L.H[q]; C2[3 * k] = L.C[3 * q]; C2[3 * k + 1] = L.C[3 * q + 1]; C2[3 * k + 2] = L.C[3 * q + 2]; continue; }
    const x = ox + (i - GN / 2) * c, z = oz + (j - GN / 2) * c, h = terrainH(x, z); H2[k] = h; groundColor(x, z, h, _gc, c); C2[3 * k] = _gc.r; C2[3 * k + 1] = _gc.g; C2[3 * k + 2] = _gc.b; }
  L.H = H2; L.C = C2; L.ox = ox; L.oz = oz; L.dirty = true; return true; }
function levelWrite(L, F) { const c = L.c, n = GN + 1, p = L.geo.attributes.position.array, uv = L.geo.attributes.uv.array, half = F ? GN / 2 * F.c - c * 1.01 : 0;
  for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) { const k = j * n + i, x = L.ox + (i - GN / 2) * c, z = L.oz + (j - GN / 2) * c, ex = F ? Math.max(Math.abs(x - F.ox), Math.abs(z - F.oz)) : 1e9, inner = ex < half, edge = !inner && ex < half + c * 0.99;
    p[3 * k] = x - ORIGIN.x; p[3 * k + 1] = inner ? L.H[k] - 80 : edge ? L.H[k] - 0.15 - 0.03 * c : L.H[k]; p[3 * k + 2] = z - ORIGIN.z; uv[2 * k] = (x % 6000) / 6; uv[2 * k + 1] = (z % 6000) / 6; }
  const nr = L.geo.attributes.normal.array, H = L.H;
  for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) { const k = j * n + i, i0 = Math.max(0, i - 1), i1 = Math.min(GN, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(GN, j + 1), gx = (H[j * n + i1] - H[j * n + i0]) / ((i1 - i0) * c), gz = (H[j1 * n + i] - H[j0 * n + i]) / ((j1 - j0) * c), l = Math.hypot(gx, 1, gz); nr[3 * k] = -gx / l; nr[3 * k + 1] = 1 / l; nr[3 * k + 2] = -gz / l; }
  L.geo.attributes.color.array.set(L.C); for (const a of ["position", "color", "uv", "normal"]) L.geo.attributes[a].needsUpdate = true; L.dirty = false; }
function updateGround(x, z, budget = 2) { const moved = []; for (let k = 0; k < NLV; k++) if (budget > 0 && levelRecentre(LEVELS[k], x, z)) { budget--; moved[k] = true; }
  for (let k = 0; k < NLV; k++) { const L = LEVELS[k]; if (isNaN(L.ox)) continue; if (L.dirty || moved[k - 1]) levelWrite(L, k ? LEVELS[k - 1] : null); } }
// ---------- the colour of the land, region by region (in April: barley ripening and being cut, the steppe green after the winter rains) ----------
function riverD(x, z, m = 3e4) { let d = 1e12; for (const [, R, w] of RIVERS) d = Math.min(d, R.d(x, z, m) - w / 2); return d; }
function wetland(x, z) { const zn = zoneOf(x, z), d = riverD(x, z, 3e4); if (zn === "sumer") return 1 - sstepN(d, 9000, 16000); if (zn === "euphrates") return 1 - sstepN(d, 1200, 3500); if (zn === "delta") return 1; if (zn === "egypt") return 1 - sstepN(NILE.d(x, z, 2e4), 4500, 6200); return 0; }
function groundColor(x, z, h, c, cell = 2) { const n1 = fbm(x / 70, z / 70, 3), n2 = fbm(x / 900 + 5, z / 900, 3), zn = zoneOf(x, z), fine = cell < 60;
  if (h < 0) { c.setRGB(0.62, 0.58, 0.46); return c; }
  if (typeof TOWNS !== "undefined") for (const T of TOWNS) { if (T.far) continue; const d = Math.hypot(x - T.x, z - T.z); if (d < T.r * 0.95) { c.setRGB(0.70 + 0.06 * n1, 0.62 + 0.05 * n1, 0.48 + 0.04 * n2); return c; } }   // beaten earth and dust in the towns
  const desert = () => c.setRGB(0.80 + 0.06 * n2, 0.70 + 0.05 * n1, 0.52 + 0.04 * n1), steppe = () => c.setRGB(0.62 + 0.08 * n2, 0.58 + 0.06 * n1, 0.40 + 0.03 * n1);
  if (zn === "sinai") { desert(); c.lerp(_c1.setRGB(0.92, 0.86, 0.68), 0.35 * n1); if (seaDist(x, z) > -6000) c.lerp(_c1.setRGB(0.82, 0.80, 0.74), 0.5 * sstepN(-6000, -1000, seaDist(x, z))); return c; }
  if (zn === "levant") { c.setRGB(0.42 + 0.08 * n2, 0.46 + 0.07 * n1, 0.26); const forest = sstepN(fbm(x / 5000 + 31, z / 5000 - 7, 4), 0.48, 0.62); c.lerp(_c1.setRGB(0.20, 0.28, 0.14), forest * 0.7);
    if (fine && fbm(x / 800, z / 800, 2) > 0.55) c.lerp(_c1.setRGB(0.52, 0.52, 0.34), 0.5); if (h > 1400) c.lerp(_c1.setRGB(0.6, 0.58, 0.52), sstepN(h, 1400, 1900)); if (h > 1950) c.lerp(_c1.setRGB(0.95, 0.96, 0.98), sstepN(h, 1950, 2250)); return c; }
  if (zn === "syria") { steppe(); c.lerp(_c1.setRGB(0.46, 0.54, 0.26), 0.55 * sstepN(fbm(x / 7000, z / 7000, 3), 0.42, 0.55)); }
  else if (zn === "euphrates") { steppe(); c.lerp(_c1.setRGB(0.55, 0.58, 0.36), 0.3); }
  else desert();
  const wet = wetland(x, z); if (wet > 0.02) {
    const strip = Math.floor((x * 0.6 + z * 0.8) / 30 + 5 * fbm(x / 500, z / 500, 2)) + Math.floor((z * 0.6 - x * 0.8) / 260) * 17, kind = hash(strip, 7);
    const fc = kind < 0.42 ? _c1.setRGB(0.80, 0.70, 0.36) : kind < 0.58 ? _c1.setRGB(0.70, 0.62, 0.40) : kind < 0.78 ? _c1.setRGB(0.42, 0.55, 0.22) : _c1.setRGB(0.52, 0.42, 0.30);   // ripe barley, stubble, green flax and onions, ploughed
    c.lerp(fine ? fc : _c1.setRGB(0.6, 0.6, 0.32), wet * 0.9);
    const palm = sstepN(fbm(x / 1400 + 9, z / 1400, 3), 0.55, 0.66) * wet; c.lerp(_c1.setRGB(0.18, 0.28, 0.12), palm * 0.8);
    if (zn === "sumer") { const salt = sstepN(fbm(x / 3000 - 4, z / 3000, 3), 0.64, 0.7) * wet; c.lerp(_c1.setRGB(0.86, 0.84, 0.78), salt * 0.7); const marsh = sstepN(fbm(x / 6000 + 2, z / 6000 + 9, 3), 0.56, 0.66) * (1 - sstepN(LAT0 - z / KZ, 31.4, 31.9)); c.lerp(_c1.setRGB(0.24, 0.36, 0.18), marsh * 0.85); }
    if (zn === "delta") { const pap = sstepN(fbm(x / 4000 + 7, z / 4000, 3), 0.58, 0.68); c.lerp(_c1.setRGB(0.16, 0.30, 0.12), pap * 0.85); }
    if (fine && (zn === "sumer" || zn === "delta" || zn === "egypt")) { const can = Math.abs(((x * 0.8 - z * 0.6) / 700 + 3 * fbm(x / 3000, z / 3000, 2)) % 1); if (can < 0.006 * wet) c.setRGB(0.32, 0.38, 0.34); } }
  return c; }
// ---------- textures, at true scale (1 texture unit = 1 m on landmark walls) ----------
// Early Dynastic Sumerian walls: plano-convex mudbricks (flat below, domed above) laid on edge in herringbone courses between flat courses;
// Egyptian walls: mudbrick under white or grey mud plaster; Khufu's pyramid and temples: fine white Tura limestone casing, close-jointed.
const T = {
  pcbrick: tex(256, 256, (g, w, h) => { g.fillStyle = "#a88a62"; g.fillRect(0, 0, w, h); const R = seeded(301); for (let y = 0; y < h; y += 32) { const herring = (y / 32) % 2 === 0;
      for (let x = 0; x < w; x += herring ? 10 : 26) { g.save(); g.translate(x + 5, y + 16); if (herring) g.rotate(((x / 10) % 2 ? 1 : -1) * 0.5); g.fillStyle = ["#b8986c", "#a4845a", "#c0a274", "#9a7c54"][(R() * 4) | 0]; g.beginPath(); herring ? g.ellipse(0, 0, 4, 13, 0, 0, 6.283) : g.ellipse(8, 0, 12, 7, 0, 0, 6.283); g.fill(); g.restore(); } }
    for (let k = 0; k < 800; k++) { g.fillStyle = `rgba(${R() < 0.5 ? "60,44,26" : "220,200,170"},0.12)`; g.fillRect(R() * w, R() * h, 2, 2); } }, [1, 1]),
  mud: tex(256, 256, speckle("#b49a74", 3000, ["#c4aa84", "#a48a64", "#bca07a", "#9a8060"], 3, 3)),
  plaster: tex(256, 256, (g, w, h) => { speckle("#e6dfcf", 2500, ["#efe8d8", "#dcd4c0", "#e8e0cc"], 3, 3)(g, w, h); const R = seeded(302); for (let k = 0; k < 30; k++) { g.fillStyle = `rgba(150,130,100,0.08)`; g.beginPath(); g.ellipse(R() * w, R() * h, 10 + R() * 40, 8 + R() * 30, R() * 3, 0, 6.283); g.fill(); } }),
  tura: tex(256, 256, (g, w, h) => { speckle("#f0ebe0", 1800, ["#f6f2ea", "#e8e2d4", "#ece6da"], 2, 2)(g, w, h); g.fillStyle = "rgba(160,150,130,0.35)"; for (let y = 0; y < h; y += 64) { g.fillRect(0, y, w, 1); for (let x = (y / 64) % 2 ? 0 : 50; x < w; x += 100) g.fillRect(x, y, 1, 64); } }),
  lime: tex(256, 256, (g, w, h) => { speckle("#cdbf9e", 3000, ["#d8cba8", "#bcae8c", "#c8b896", "#b0a282"], 3, 3)(g, w, h); g.fillStyle = "rgba(90,76,56,0.4)"; for (let y = 0; y < h; y += 48) { g.fillRect(0, y, w, 1.5); for (let x = (y / 48) % 2 ? 0 : 40; x < w; x += 80 + ((y * 7) % 30)) g.fillRect(x, y, 1.5, 48); } }),
  stone: tex(256, 256, (g, w, h) => { g.fillStyle = "#9a9080"; g.fillRect(0, 0, w, h); const R = seeded(303); for (let k = 0; k < 500; k++) { g.fillStyle = ["#a89e8c", "#8a8070", "#b0a694", "#7a7262"][(R() * 4) | 0]; g.beginPath(); g.ellipse(R() * w, R() * h, 6 + R() * 12, 4 + R() * 8, R() * 3, 0, 6.283); g.fill(); } }),
  reed: tex(128, 128, (g, w, h) => { g.fillStyle = "#b8a470"; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 3) { g.fillStyle = ["#c8b47e", "#a89460", "#bca86e"][(x / 3) % 3]; g.fillRect(x, 0, 2, h); } g.fillStyle = "rgba(60,48,24,0.4)"; for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 3); }),
  wood: tex(128, 128, (g, w, h) => { g.fillStyle = "#6e5236"; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(${40 + 30 * Math.sin(y * 0.3)},28,16,0.25)`; g.fillRect(0, y, w, 1); } }) };
const MATS = { pcbrick: M(0xffffff, { map: T.pcbrick, roughness: 0.95 }), mud: M(0xffffff, { map: T.mud, roughness: 0.95 }), plaster: M(0xffffff, { map: T.plaster, roughness: 0.9 }), tura: M(0xffffff, { map: T.tura, roughness: 0.55 }),
  lime: M(0xffffff, { map: T.lime, roughness: 0.9 }), stone: M(0xffffff, { map: T.stone, roughness: 0.95 }), reed: M(0xffffff, { map: T.reed, roughness: 1 }), wood: M(0xffffff, { map: T.wood, roughness: 0.85 }),
  dark: M(0x1a140e, { roughness: 1 }), red: M(0x9a3a2a, { roughness: 0.8 }), basalt: M(0x2e2e30, { roughness: 0.6 }), granite: M(0x8a5048, { roughness: 0.5 }), gold: M(0xd8b04a, { metalness: 0.85, roughness: 0.3 }), bitumen: M(0x101010, { roughness: 0.3, metalness: 0.2 }) };
// ---------- landmark builder: boxes, tapered blocks, cylinders, merged by material, textures laid at true size ----------
class LB { constructor() { this.P = {}; }
  push(mat, g, m) { (this.P[mat] ||= []).push([g, m]); }
  box(mat, x, y, z, sx, sy, sz, ry = 0) { const g = new THREE.BoxGeometry(sx, sy, sz), uv = g.attributes.uv, dims = [[sz, sy], [sz, sy], [sx, sz], [sx, sz], [sx, sy], [sx, sy]]; for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / 2, uv.getY(i) * dims[f][1] / 2); }
    this.push(mat, g, new THREE.Matrix4().compose(V3(x, y + sy / 2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), V3(1, 1, 1))); }
  trunc(mat, x, y, z, w0, d0, w1, d1, h, ry = 0) { const g = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4), p = g.attributes.position, uv = g.attributes.uv;   // a block that tapers from w0 x d0 at the foot to w1 x d1 at the top
    for (let i = 0; i < p.count; i++) { const top = p.getY(i) > 0, sx = top ? w1 : w0, sz = top ? d1 : d0; p.setXYZ(i, p.getX(i) * sx, (p.getY(i) + 0.5) * h, p.getZ(i) * sz); uv.setXY(i, uv.getX(i) * (w0 + d0) * 2 / 2, uv.getY(i) * h / 2); } g.computeVertexNormals();
    this.push(mat, g, new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), V3(1, 1, 1))); }
  cyl(mat, x, y, z, r0, r1, h, seg = 16, ry = 0) { const g = new THREE.CylinderGeometry(r1, r0, h, seg), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.PI * (r0 + r1) / 2, uv.getY(i) * h / 2); this.push(mat, g, new THREE.Matrix4().compose(V3(x, y + h / 2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), V3(1, 1, 1))); }
  geo(mat, g, x, y, z, ry = 0, s = 1) { this.push(mat, g, new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), V3(s, s, s))); }
  build() { const grp = new THREE.Group(); for (const k in this.P) { const parts = this.P[k]; let n = 0; const gs = parts.map(([g, m]) => { const q = (g.index ? g.toNonIndexed() : g).applyMatrix4(m); n += q.attributes.position.count; return q; });
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0; for (const q of gs) { pos.set(q.attributes.position.array, o * 3); nor.set(q.attributes.normal.array, o * 3); if (q.attributes.uv) uv.set(q.attributes.uv.array, o * 2); o += q.attributes.position.count; }
      const out = new THREE.BufferGeometry(); out.setAttribute("position", new THREE.BufferAttribute(pos, 3)); out.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); out.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); const m = new THREE.Mesh(out, MATS[k]); m.castShadow = m.receiveShadow = true; grp.add(m); } return grp; } }
// ---------- animals: one sculpted body plan shaped per kind (smaller and rangier than modern breeds) ----------
function quadGeo(P) { const parts = [], R = seeded(P.seed || 7), L = P.L, H = P.H, ry = P.ry, rx = P.rx, cy = H - ry;
  const body = new THREE.SphereGeometry(1, 12, 8), p = body.attributes.position;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const t = z, bulge = 1 + 0.07 * Math.exp(-((t - 0.55) ** 2) / 0.04) + 0.06 * Math.exp(-((t + 0.6) ** 2) / 0.05), taper = 1 - (P.taper || 0.12) * t * t;
    let sx = rx * bulge * taper, sy = ry * bulge * taper * (y < 0 ? 1 + (P.belly || 0.08) * (1 - Math.abs(t)) : 1); if (P.fleece) { const nz = Math.sin(x * 9 + z * 7) * Math.sin(y * 8 - z * 5) * P.fleece; sx *= 1 + nz; sy *= 1 + nz; }
    if (P.fatTail && t < -0.7 && y < 0.3) { sx *= 1.25; sy *= 1.15; } p.setXYZ(i, x * sx, cy + y * sy, z * L / 2); }
  body.computeVertexNormals(); parts.push([body, MT(0, 0, 0)]);
  const nb = V3(0, cy + ry * 0.35, L / 2 * 0.72), na = P.neckAng, nl = P.neckL, ne = V3(0, nb.y + Math.sin(na) * nl, nb.z + Math.cos(na) * nl);
  parts.push([new THREE.CylinderGeometry(P.neckR * 0.72, P.neckR, nl, 9, 2).rotateX(Math.PI / 2 - na), MT(0, (nb.y + ne.y) / 2, (nb.z + ne.z) / 2)]);
  if (P.mane) parts.push([shade(new THREE.BoxGeometry(0.04, P.neckR * 0.6, nl).rotateX(-na), 0.45), MT(0, (nb.y + ne.y) / 2 + P.neckR * 0.7, (nb.z + ne.z) / 2 - P.neckR * 0.2)]);
  const ha = P.headAng, hl = P.headL, hc = V3(0, ne.y + Math.sin(ha) * hl * 0.45, ne.z + Math.cos(ha) * hl * 0.45), head = new THREE.SphereGeometry(1, 8, 6), hp = head.attributes.position;
  for (let i = 0; i < hp.count; i++) { const z = hp.getZ(i), k = 1 - (P.snoutTaper || 0.35) * (z * 0.5 + 0.5); hp.setXYZ(i, hp.getX(i) * P.headR * k, hp.getY(i) * P.headR * 0.95 * k, z * hl / 2); } head.computeVertexNormals(); head.rotateX(-ha); parts.push([head, MT(hc.x, hc.y, hc.z)]);
  for (const sx of [-1, 1]) { parts.push([shade(new THREE.SphereGeometry(0.016 * (P.eyeK || 1), 5, 4), 0.12), MT(sx * P.headR * 0.72, hc.y + P.headR * 0.35, hc.z + hl * 0.12)]);
    parts.push([new THREE.ConeGeometry(P.earR, P.earL, 6).rotateZ(-sx * (P.earAng ?? 0.5)).rotateX(-0.25), MT(sx * P.headR * 0.55, hc.y + P.headR * 0.85, hc.z - hl * 0.25)]);
    if (P.horn) parts.push([shade(P.lyre ? new THREE.TorusGeometry(P.horn, 0.025, 5, 10, Math.PI * 0.9).rotateZ(sx > 0 ? -0.2 : Math.PI + 0.2) : P.curl ? new THREE.TorusGeometry(0.06, 0.02, 5, 10, Math.PI * 1.5).rotateY(Math.PI / 2) : new THREE.ConeGeometry(0.03, P.horn, 6).rotateZ(-sx * 0.5).rotateX(-0.6), 0.75), MT(sx * P.headR * (P.lyre ? 0.3 + P.horn : 0.7), hc.y + P.headR * 0.9 + (P.lyre ? P.horn * 0.4 : 0), hc.z - hl * 0.3)]); }
  const ll = cy - ry * 0.55;
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const lx = sx * rx * 0.55, lz = sz * L / 2 * 0.64, hind = sz < 0, top = cy - ry * 0.35, knee = ll * 0.45, kz = lz + (hind ? -0.05 : 0.02);
    parts.push([new THREE.CylinderGeometry(P.legR * (hind ? 1.5 : 1.25), P.legR, top - knee, 5).translate(0, (top + knee) / 2, 0), new THREE.Matrix4().makeTranslation(lx, 0, (lz + kz) / 2)]);
    parts.push([new THREE.CylinderGeometry(P.legR * 0.8, P.legR * 0.72, knee - 0.05, 5).translate(0, knee / 2 + 0.025, 0), new THREE.Matrix4().makeTranslation(lx, 0, kz)]); parts.push([shade(new THREE.CylinderGeometry(P.legR * 0.8, P.legR, 0.05, 6).translate(0, 0.025, 0), 0.3), new THREE.Matrix4().makeTranslation(lx, 0, kz)]); }
  { const tl = P.tailL; parts.push([shade(new THREE.CylinderGeometry(P.tailR * 0.5, P.tailR, tl, 5).translate(0, -tl / 2, 0).rotateX(P.tailAng ?? 0.3), P.tailDark ? 0.5 : 1), MT(0, cy + ry * 0.55, -L / 2 * 0.96)]); }
  if (P.pack) { parts.push([shade(new THREE.BoxGeometry(rx * 2.8, ry * 1.2, L * 0.35), 0.8), MT(0, cy + ry * 0.75, 0.05)]); }   // panniers on a pack donkey
  return mergeG(parts); }
const DONKEY_G = quadGeo({ seed: 31, L: 1.0, H: 1.05, ry: 0.22, rx: 0.17, neckAng: 0.7, neckL: 0.38, neckR: 0.1, headAng: -0.85, headL: 0.42, headR: 0.085, snoutTaper: 0.3, earR: 0.03, earL: 0.22, earAng: 0.15, mane: true, legR: 0.03, tailL: 0.45, tailR: 0.025, tailDark: true });
const PACKDONKEY_G = quadGeo({ seed: 31, L: 1.0, H: 1.05, ry: 0.22, rx: 0.17, neckAng: 0.7, neckL: 0.38, neckR: 0.1, headAng: -0.85, headL: 0.42, headR: 0.085, snoutTaper: 0.3, earR: 0.03, earL: 0.22, earAng: 0.15, mane: true, legR: 0.03, tailL: 0.45, tailR: 0.025, tailDark: true, pack: true });
const SHEEP_G = quadGeo({ seed: 32, L: 0.85, H: 0.66, ry: 0.22, rx: 0.2, fleece: 0.06, fatTail: true, belly: 0.1, neckAng: 0.5, neckL: 0.2, neckR: 0.09, headAng: -0.6, headL: 0.22, headR: 0.07, snoutTaper: 0.4, earR: 0.025, earL: 0.09, earAng: 1.3, horn: 0.1, curl: true, legR: 0.022, tailL: 0.12, tailR: 0.04, tailAng: 0.1 });
const GOAT_G = quadGeo({ seed: 33, L: 0.8, H: 0.7, ry: 0.18, rx: 0.15, neckAng: 0.7, neckL: 0.22, neckR: 0.07, headAng: -0.7, headL: 0.22, headR: 0.06, snoutTaper: 0.4, earR: 0.02, earL: 0.1, earAng: 1.0, horn: 0.22, legR: 0.02, tailL: 0.1, tailR: 0.02, tailAng: -0.6 });
const CATTLE_G = quadGeo({ seed: 34, L: 1.5, H: 1.2, ry: 0.3, rx: 0.26, belly: 0.1, neckAng: 0.15, neckL: 0.34, neckR: 0.16, headAng: -0.75, headL: 0.45, headR: 0.12, snoutTaper: 0.3, earR: 0.035, earL: 0.12, earAng: 1.4, horn: 0.32, lyre: true, legR: 0.05, tailL: 0.75, tailR: 0.025, tailDark: true });
// ---------- people (small, instanced): a skin part (head, arms, legs) and a clothes part, each coloured per person ----------
// Sumer: men bare-chested in wool skirts (the tufted kaunakes for the better-off), heads often shaved; women in a wrapped shawl dress. Egypt: men
// in white linen kilts, women in white sheath dresses, short black hair or wigs. The Levant and Syria: wool tunics, often coloured.
const PERSON_SKIN = mergeG([[new THREE.SphereGeometry(0.11, 8, 6), MT(0, 1.6, 0, 0.85, 1.05, 0.95)], [shade(new THREE.SphereGeometry(0.116, 8, 4, 0, Math.PI * 2, 0, 1.25), 0.25), MT(0, 1.62, -0.012, 0.9, 1, 1)], [new THREE.CylinderGeometry(0.12, 0.16, 0.5, 8), MT(0, 1.27, 0, 1, 1, 0.7)], [new THREE.CylinderGeometry(0.035, 0.03, 0.62, 6), MT(0.2, 1.18, 0, 1, 1, 1, 0, 0.12)], [new THREE.CylinderGeometry(0.035, 0.03, 0.62, 6), MT(-0.2, 1.18, 0, 1, 1, 1, 0, -0.12)], [new THREE.CylinderGeometry(0.05, 0.04, 0.55, 6), MT(0.08, 0.28, 0)], [new THREE.CylinderGeometry(0.05, 0.04, 0.55, 6), MT(-0.08, 0.28, 0)]]);
const PERSON_KILT = mergeG([[new THREE.CylinderGeometry(0.17, 0.24, 0.5, 9), MT(0, 0.76, 0, 1, 1, 0.8)]]);   // a kilt or wool skirt
const PERSON_GOWN = mergeG([[new THREE.CylinderGeometry(0.14, 0.26, 1.15, 9), MT(0, 0.8, 0, 1, 1, 0.8)], [new THREE.CylinderGeometry(0.13, 0.14, 0.35, 9), MT(0, 1.32, 0, 1, 1, 0.75)]]);
// ---------- plants and boats ----------
const PALM_G = (() => { const parts = [[shade(new THREE.CylinderGeometry(0.17, 0.26, 10, 6).translate(0, 5, 0), 0.75), MT(0, 0, 0)]]; for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2, f = new THREE.PlaneGeometry(0.55, 3.6, 1, 2).translate(0, 1.8, 0), p = f.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, -0.13 * y * y); } f.rotateX(-0.9 - (k % 3) * 0.3).rotateY(a); parts.push([shade(f, 1), MT(0, 10, 0)]); } return mergeG(parts); })();   // a date palm about 10 m tall
const TREE_G = shade(new THREE.IcosahedronGeometry(1, 0), 1), TRUNK_G = new THREE.CylinderGeometry(0.15, 0.25, 1, 5).translate(0, 0.5, 0), CEDAR_G = mergeG([[new THREE.ConeGeometry(1, 0.5, 8), MT(0, 0.3, 0, 1.6, 1, 1.6)], [new THREE.ConeGeometry(1, 0.5, 8), MT(0, 0.65, 0, 1.25, 1, 1.25)], [new THREE.ConeGeometry(1, 0.5, 8), MT(0, 0.95, 0, 0.85, 1, 0.85)]]);
const NILEBOAT_G = mergeG([[new THREE.CylinderGeometry(0.9, 0.9, 9, 10, 1, false, Math.PI / 2, Math.PI).rotateZ(Math.PI / 2), MT(0, 0.9, 0, 1, 0.6, 1)], [shade(new THREE.CylinderGeometry(0.06, 0.08, 7, 5), 0.6), MT(0, 4.4, 0.5)], [new THREE.BoxGeometry(0.05, 4.2, 2.6), MT(0, 4.8, 0.4)], [shade(new THREE.BoxGeometry(0.1, 0.1, 2.8), 0.6), MT(0, 6.9, 0.4)], [shade(new THREE.BoxGeometry(0.1, 0.1, 2.8), 0.6), MT(0, 2.7, 0.4)]]);
const REEDBOAT_G = mergeG([[new THREE.CylinderGeometry(0.45, 0.45, 6, 10, 1, false, Math.PI / 2, Math.PI).rotateZ(Math.PI / 2), MT(0, 0.45, 0, 1, 0.55, 1)], [new THREE.TorusGeometry(0.9, 0.18, 6, 10, Math.PI / 2), MT(0, 0.7, 2.6, 1, 1, 1, 0, Math.PI / 2)]]);
const KG = { box: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10).translate(0, 0.5, 0), cone: new THREE.ConeGeometry(0.5, 1, 8).translate(0, 0.5, 0), dome: new THREE.SphereGeometry(0.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2),
  vault: new THREE.CylinderGeometry(0.5, 0.5, 1, 10, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).rotateY(Math.PI / 2), palm: PALM_G, tree: TREE_G, trunk: TRUNK_G, cedar: CEDAR_G, donkey: DONKEY_G, packdonkey: PACKDONKEY_G, sheep: SHEEP_G, goat: GOAT_G, cattle: CATTLE_G,
  skin: PERSON_SKIN, kilt: PERSON_KILT, gown: PERSON_GOWN, nileboat: NILEBOAT_G, reedboat: REEDBOAT_G };
const KM = { wall: M(0xffffff, { map: tex(128, 128, speckle("#f2ece0", 1500, ["#ffffff", "#ddd4c4", "#e8e0d0"], 3, 3)), roughness: 0.95 }), plaster: M(0xffffff, { map: T.plaster, roughness: 0.9 }), reed: M(0xffffff, { map: T.reed, roughness: 1 }), leaf: M(0xffffff, { roughness: 0.9, flatShading: true, side: THREE.DoubleSide, vertexColors: true }),
  wood: M(0x6a4a2c), beast: M(0xffffff, { vertexColors: true, roughness: 0.85 }), body: M(0xffffff, { vertexColors: true, roughness: 0.8 }), cloth: M(0xffffff, { vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), stone: M(0xffffff, { map: T.stone, roughness: 0.95 }), sail: M(0xf0e8d4, { side: THREE.DoubleSide, roughness: 0.9 }) };
class Kit { constructor() { this.L = {}; }
  add(shape, mat, x, y, z, sx, sy, sz, ry, col) { (this.L[shape + "|" + mat] ||= []).push([x, y, z, sx, sy, sz, ry || 0, col ?? 0xffffff]); }
  build() { const g = new THREE.Group(), c = new THREE.Color(); for (const key in this.L) { const [shape, mat] = key.split("|"), list = this.L[key], im = new THREE.InstancedMesh(KG[shape], KM[mat], list.length);
      list.forEach(([x, y, z, sx, sy, sz, ry, col], i) => { O3.position.set(x, y, z); O3.rotation.set(0, ry, 0); O3.scale.set(sx, sy, sz); O3.updateMatrix(); im.setMatrixAt(i, O3.matrix); im.setColorAt(i, c.setHex(col)); });
      im.computeBoundingSphere(); g.add(im); } return g; } }
// a person: skin and clothes by region (sx: build; ry: facing)
const SKINS = { sumer: [0xb88a62, 0xa87a54, 0xc8986e], egypt: [0xa87450, 0x98684a, 0xb8825c], levant: [0xc09068, 0xb0825a, 0xd0a07a] }, WOOL = [0xd8ccb0, 0xc0b090, 0x8a7a62, 0xa89878, 0x6a5a48], DYED = [0x8a3a2a, 0x3a4a6a, 0x6a5a2a, 0x8a6a3a];
function person(K, x, y, z, ry, zn, r) { const reg = zn === "egypt" || zn === "delta" || zn === "sinai" ? "egypt" : zn === "sumer" || zn === "euphrates" ? "sumer" : "levant", woman = r() < 0.4, s = 0.92 + r() * 0.12;
  K.add("skin", "body", x, y, z, s, s, s, ry, SKINS[reg][(r() * 3) | 0]);
  const col = reg === "egypt" ? 0xf2eee2 : reg === "sumer" ? WOOL[(r() * 5) | 0] : r() < 0.4 ? DYED[(r() * 4) | 0] : WOOL[(r() * 5) | 0];
  K.add(woman || reg === "levant" ? "gown" : "kilt", "cloth", x, y, z, s, s, s, ry, col); }
// ---------- the countryside, generated 1 km square by 1 km square around the train ----------
const TILE = 1000, TR = IS_HEADSET ? 2 : 3, TILES = new Map();
function nearTown(x, z) { for (const T of TOWNS) { const d = Math.hypot(x - T.x, z - T.z); if (d < T.r + 200) return T; } return null; }
const clearOfLine = (x, z, m = 35) => { const rn = routeNear(x, z); return !rn || rn.d > m; };
function village(K, cx, cz, x0, z0, zn, r, n) { const egypt = zn === "egypt" || zn === "delta", stone = zn === "levant";
  for (let q = 0; q < n; q++) { const a = r() * 6.28, d = 8 + Math.sqrt(r()) * (14 + n * 2.2), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, h = terrainH(x, z); if (h < 0.5 || !clearOfLine(x, z) || riverD(x, z, 400) < 20) continue;
    const w = 4 + r() * 4, dd = 4 + r() * 5, hh = 2.4 + r() * 0.8, ry = Math.round((a + (r() - 0.5) * 0.3) / (Math.PI / 2)) * Math.PI / 2 + (r() - 0.5) * 0.2;
    if (zn === "sumer" && r() < 0.3) { K.add("vault", "reed", x - x0, h, z - z0, w * 0.8, hh * 1.3, dd * 1.4, ry); continue; }   // a reed house, barrel-vaulted on bundles of reeds
    K.add("box", stone ? "stone" : egypt && r() < 0.6 ? "plaster" : "wall", x - x0, h - 0.3, z - z0, w, hh + 0.3, dd, ry, stone ? 0xd8d0c0 : egypt ? 0xf4ecdc : [0xe0cca8, 0xd4bc96, 0xe8d6b4][(r() * 3) | 0]);
    if (r() < 0.35) K.add("box", "wall", x - x0 + Math.cos(ry) * w * 0.7, h - 0.3, z - z0 - Math.sin(ry) * w * 0.7, w * 0.8, 1.5, dd * 1.2, ry, 0xd0bc98);   // a courtyard wall
    if (r() < 0.5) person(K, x - x0 + 2.5, h, z - z0 + 2.5, r() * 6.28, zn, r); }
  if (egypt || zn === "sumer" || zn === "euphrates") for (let q = 0; q < 10; q++) { const a = r() * 6.28, d = 20 + r() * 70, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, h = terrainH(x, z); if (h > 0.5 && clearOfLine(x, z)) K.add("palm", "leaf", x - x0, h, z - z0, 0.75 + r() * 0.55, 0.75 + r() * 0.55, 0.75 + r() * 0.55, r() * 6, 0x5a7a3a); } }
function genTile(ti, tj) { const r = seeded(ti * 7919 + tj * 104729 + 11), x0 = ti * TILE, z0 = tj * TILE, K = new Kit(), zn = zoneOf(x0 + 500, z0 + 500), wetC = wetland(x0 + 500, z0 + 500);
  const pt = () => { const x = x0 + r() * TILE, z = z0 + r() * TILE; return [x, z, terrainH(x, z)]; };
  // trees: palm groves along water; olives and oaks in the Levant, cedars on the mountains; tamarisk and acacia in the dry lands; sycamore figs in Egypt
  for (let k = 0; k < (IS_HEADSET ? 140 : 220); k++) { const [x, z, h] = pt(); if (h < 0.5 || nearTown(x, z) || !clearOfLine(x, z, 25) || riverD(x, z, 300) < 8) continue; const wet = wetland(x, z);
    if (wet > 0.1) { const grove = sstepN(fbm(x / 1400 + 9, z / 1400, 3), 0.55, 0.66); if (r() < grove * wet) K.add("palm", "leaf", x - x0, h, z - z0, 0.7 + r() * 0.6, 0.7 + r() * 0.6, 0.7 + r() * 0.6, r() * 6, 0x5a7a3a); else if ((zn === "egypt" || zn === "delta") && r() < 0.03 * wet) { K.add("trunk", "wood", x - x0, h, z - z0, 1.4, 3, 1.4); K.add("tree", "leaf", x - x0, h + 5, z - z0, 4.5, 3.2, 4.5, r() * 6, 0x3e5a2a); } }
    else if (zn === "levant") { const forest = sstepN(fbm(x / 5000 + 31, z / 5000 - 7, 4), 0.48, 0.62); if (h > 1100 && h < 1900 && r() < 0.5 + forest * 0.4) K.add("cedar", "leaf", x - x0, h - 0.5, z - z0, 6 + r() * 4, 14 + r() * 10, 6 + r() * 4, r() * 6, 0x2e4426); else if (r() < 0.25 + forest * 0.6) { const olive = h < 600 && r() < 0.5; K.add("trunk", "wood", x - x0, h, z - z0, olive ? 1.2 : 1, olive ? 1.6 : 3, olive ? 1.2 : 1); K.add("tree", "leaf", x - x0, h + (olive ? 2.6 : 4.5), z - z0, olive ? 2.6 : 3.4, olive ? 1.8 : 2.8, olive ? 2.6 : 3.4, r() * 6, olive ? 0x7a8a62 : 0x3e5a2c); } }
    else if (r() < (zn === "sinai" ? 0.012 : 0.03)) { K.add("trunk", "wood", x - x0, h, z - z0, 0.8, 1.5, 0.8); K.add("tree", "leaf", x - x0, h + 2.2, z - z0, 2.6, 1.0, 2.6, r() * 6, 0x6a7a4a); } }   // acacia or tamarisk
  // a village, more often where there is water to farm with
  const [cx, cz, ch] = pt(); const pv = zn === "sinai" ? 0.03 : wetC > 0.3 ? 0.5 : zn === "levant" ? 0.35 : zn === "syria" ? 0.3 : 0.08;
  if (ch > 0.5 && r() < pv && !nearTown(cx, cz) && clearOfLine(cx, cz, 120) && riverD(cx, cz, 500) > 60) village(K, cx, cz, x0, z0, zn, r, zn === "sinai" ? 3 : 6 + Math.floor(r() * 14));
  const g = K.build(); return anchor(g, x0, 0, z0); }
// people, animals and boats: only in the squares near the train (beyond a kilometre or so they are specks), built and dropped as it goes
const LIFE = new Map(), LIFE_R = 1;
function genLife(ti, tj) { const r = seeded(ti * 31337 + tj * 7331 + 5), x0 = ti * TILE, z0 = tj * TILE, K = new Kit(), zn = zoneOf(x0 + 500, z0 + 500); const pt = () => { const x = x0 + r() * TILE, z = z0 + r() * TILE; return [x, z, terrainH(x, z)]; };
  // people at work in the fields (the barley harvest: reapers with sickles, binders), and animals
  for (let k = 0; k < 14; k++) { const [x, z, h] = pt(); if (h < 0.5 || nearTown(x, z) || !clearOfLine(x, z) || riverD(x, z, 300) < 10) continue; const wet = wetland(x, z);
    if (wet > 0.3 && r() < 0.5) { for (let q = 0; q < 2 + r() * 4; q++) person(K, x - x0 + q * 1.6, h, z - z0 + r() * 2, r() * 6.28, zn, r); continue; }
    if (r() < 0.35) { const kind = zn === "egypt" || zn === "delta" ? (r() < 0.5 ? "cattle" : "goat") : r() < 0.6 ? "sheep" : "goat", n = kind === "cattle" ? 3 + r() * 5 : 8 + r() * 18, col = kind === "cattle" ? [0x8a5a32, 0xd8ccb0, 0x3a2a20, 0xb07a40] : kind === "sheep" ? [0xd8ccb0, 0xc8b898, 0x8a6a4a, 0x3a2e24] : [0x3a2e24, 0x6a4a2a, 0xc8b8a0, 0x2a2018];
      for (let q = 0; q < n; q++) { const xx = x + (r() - 0.5) * 30, zz = z + (r() - 0.5) * 30, hh = terrainH(xx, zz); if (hh > 0.5 && clearOfLine(xx, zz)) K.add(kind, "beast", xx - x0, hh, zz - z0, 1, 1, 1, r() * 6.28, col[(r() * col.length) | 0]); } person(K, x - x0 + 18, h, z - z0, r() * 6.28, zn, r); }
    else if (r() < 0.2) { const ry = r() * 6.28; for (let q = 0; q < 3 + r() * 5; q++) { const xx = x + Math.sin(ry) * q * 2.4, zz = z + Math.cos(ry) * q * 2.4, hh = terrainH(xx, zz); if (hh > 0.5 && clearOfLine(xx, zz)) K.add(r() < 0.8 ? "packdonkey" : "donkey", "beast", xx - x0, hh, zz - z0, 1, 1, 1, ry, [0x8a7a6a, 0x6a5a4a, 0x9a8a78][(r() * 3) | 0]); } person(K, x - x0 - Math.sin(ry) * 2, h, z - z0 - Math.cos(ry) * 2, ry, zn, r); } }   // a donkey caravan: the only pack animal of the age (no camels yet)
  // boats on the rivers
  for (let k = 0; k < 30; k++) { const [x, z] = pt(), rd = riverD(x, z, 400); if (rd > -15) continue; const egy = zn === "egypt" || zn === "delta", y = riverLevel(x, z) - 0.5; K.add(egy ? "nileboat" : "reedboat", egy ? "sail" : "reed", x - x0, y, z - z0, 1, 1, 1, r() * 6.28); if (r() < 0.7) person(K, x - x0, y + 0.6, z - z0, r() * 6.28, zn, r); if (r() < 0.6) break; }
  return anchor(K.build(), x0, 0, z0); }
function streamLife(x, z) { const ci = Math.floor(x / TILE), cj = Math.floor(z / TILE); let made = 0; for (let i = ci - LIFE_R; i <= ci + LIFE_R; i++) for (let j = cj - LIFE_R; j <= cj + LIFE_R; j++) { const k = i + "," + j; if (!LIFE.has(k) && made < 1) { LIFE.set(k, genLife(i, j)); made++; } }
  for (const [k, g] of LIFE) { const [i, j] = k.split(",").map(Number); if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) > LIFE_R + 1) { unanchor(g); g.traverse(o => o.isInstancedMesh && o.dispose()); LIFE.delete(k); } } }
function streamTiles(x, z) { const ci = Math.floor(x / TILE), cj = Math.floor(z / TILE); let made = 0;
  for (let d = 0; d <= TR; d++) for (let i = ci - d; i <= ci + d; i++) for (let j = cj - d; j <= cj + d; j++) { if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== d) continue; const k = i + "," + j; if (!TILES.has(k) && made < 2) { TILES.set(k, genTile(i, j)); made++; } }
  for (const [k, g] of TILES) { const [i, j] = k.split(",").map(Number); if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) > TR + 1) { unanchor(g); g.traverse(o => o.isInstancedMesh && o.dispose()); TILES.delete(k); } } }
// ---------- the cities along the way, as they stood about 2560 BC ----------
// Sources (via the research literature): Uruk's wall (about 9 km, Early Dynastic I, credited to Gilgamesh in legend) with semicircular towers;
// the Anu terrace and White Temple (Late Uruk, still a high mound); Eanna (Inanna's precinct). Nippur's Ekur (Enlil's temple, on a terrace;
// the ziggurat comes later, about 2100 BC). Kish: Palace A and the Ingharra temple platforms. Mari, City II: a round city about 1.9 km across,
// an outer dyke and inner wall, the Pre-Sargonic palace and temples (Parrot, Margueron). Ebla's acropolis and Royal Palace G. Byblos: walls and
// the temple of Baalat Gebal; Old Kingdom Egyptian objects (Khufu's name among them) show the cedar trade. Megiddo: the Great Round Altar and
// temples of Early Bronze III. Giza (Lehner and Hawass): Khufu's pyramid (230.3 m square, 146.6 m high, cased in white Tura limestone), its
// mortuary temple with a basalt pavement, causeway, valley temple and harbour (Merer's journal, Wadi al-Jarf papyri), three queens' pyramids,
// a satellite pyramid, boat pits, the Eastern and Western mastaba fields. The Sphinx, Khafre's and Menkaure's pyramids are still in the future.
const TOWNS = [], TCUR = { x: 0, z: 0 };
function town(name, lat, lon, r, o) { const [x, z] = LL(lat, lon); TOWNS.push({ name, x, z, r, ...o }); }
// mudbrick houses filling a town, kept off the line
function houses(K, t, n, rad, r, opts = {}) { const zn = zoneOf(t.x, t.z); let made = 0, tries = 0;   // houses packed wall to wall in blocks between narrow lanes, as excavated at Ur, Uruk, Abu Salabikh and Giza's workers' town
  while (made < n && tries++ < n) { const a = r() * 6.28, d = (opts.inner || 0) + Math.sqrt(r()) * (rad - (opts.inner || 0)), bx = Math.cos(a) * d * (opts.sx || 1), bz = Math.sin(a) * d, ry = (opts.ry ?? 0) + (r() - 0.5) * 0.5, c = Math.cos(ry), s = Math.sin(ry), nx = 3 + (r() * 6 | 0), nz = 3 + (r() * 5 | 0), cell = 6.4 + r() * 1.2;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { if (r() < 0.12) continue; const lx = (i - (nx - 1) / 2) * cell, lz = (j - (nz - 1) / 2) * cell + (j >= nz / 2 ? 1.6 : 0), x = bx + lx * c + lz * s, z = bz - lx * s + lz * c;
      if (opts.skip?.(x, z) || !clearOfLine(t.x + x, t.z + z, 40) || riverD(t.x + x, t.z + z, 300) < 15) continue; const h = terrainH(t.x + x, t.z + z) + (opts.lift || 0);
      K.add("box", opts.mat || "wall", x, h - 0.5, z, cell - 0.15, 3 + r() * 1.6, cell - 0.15, ry, opts.col ? opts.col(r) : [0xd8c4a0, 0xccb48e, 0xe0ccaa, 0xc8b090][(r() * 4) | 0]); made++;
      if (r() < 0.1) person(K, x + cell * 0.6, h, z, r() * 6.28, zn, r); } } }const ringWall = (B, mat, cx, cz, rx, rz, th, h, gy, towers, tr, skipA) => { const N = Math.ceil(2 * Math.PI * Math.max(rx, rz) / 12); for (let k = 0; k < N; k++) { const a = k / N * Math.PI * 2; if (skipA && skipA(a)) continue; if (!clearOfLine(TCUR.x + cx + Math.cos(a) * rx, TCUR.z + cz + Math.sin(a) * rz, 30)) continue; const x = cx + Math.cos(a) * rx, z = cz + Math.sin(a) * rz, a2 = (k + 1) / N * Math.PI * 2, x2 = cx + Math.cos(a2) * rx, z2 = cz + Math.sin(a2) * rz, L = Math.hypot(x2 - x, z2 - z) + 0.4;
    B.box(mat, (x + x2) / 2, gy(x, z) - 1, (z + z2) / 2, th, h + 1, L, Math.atan2(x2 - x, z2 - z)); if (towers && k % towers === 0) B.cyl(mat, x + Math.cos(a) * th * 0.4, gy(x, z) - 1, z + Math.sin(a) * th * 0.4, tr, tr, h + 2.5, 12); } };
// Uruk
town("Uruk", 31.3225, 45.6363, 1500, { tag: "known", build(B, K, t) { const g = (x, z) => terrainH(t.x + x, t.z + z), r = seeded(101);
  ringWall(B, "pcbrick", 0, 0, 1450, 1250, 5, 7, g, 1, 3.4, a => Math.abs(Math.sin(a * 3)) < 0.02);
  { const ax = -250, az = 150, y = g(ax, az); B.trunc("pcbrick", ax, y - 0.5, az, 90, 80, 70, 62, 7); B.trunc("pcbrick", ax, y + 6.5, az, 66, 58, 50, 44, 6.5); B.box("plaster", ax, y + 13, az, 22, 7.5, 17.5, 0.1);   // the Anu terrace with the White Temple on top
    for (let k = -4; k <= 4; k++) for (const s of [-1, 1]) B.box("plaster", ax + k * 2.4, y + 13, az + s * 8.9, 0.8, 7.5, 0.5, 0.1); B.box("dark", ax, y + 13, az - 8.95, 2, 3.4, 0.2, 0.1); }
  { const ex = 300, ez = -100, y = g(ex, ez); B.box("pcbrick", ex, y - 0.5, ez, 230, 3.5, 190, 0.15); for (const [dx, dz, w, d, h] of [[-40, -20, 60, 34, 10], [50, 30, 48, 30, 9], [10, 70, 70, 26, 8], [-60, 60, 30, 30, 7]]) { B.box("plaster", ex + dx, y + 3, ez + dz, w, h, d, 0.15); for (let k = -w / 2; k < w / 2; k += 2.2) B.box("plaster", ex + dx + k, y + 3, ez + dz - d / 2 - 0.25, 0.9, h, 0.5, 0.15); } }   // Eanna, Inanna's precinct: temples on a platform, their walls niched and buttressed
  houses(K, t, 14000, 1350, r, { sx: 1.1, skip: (x, z) => Math.hypot(x + 250, z - 150) < 80 || (Math.abs(x - 300) < 130 && Math.abs(z + 100) < 110) || ((x / 1450) ** 2 + (z / 1250) ** 2 > 0.94) });
  for (let q = 0; q < 400; q++) { const a = r() * 6.28, d = 300 + r() * 1100, x = Math.cos(a) * d, z = Math.sin(a) * d, h = g(x, z); if (clearOfLine(t.x + x, t.z + z) && (x / 1450) ** 2 + (z / 1250) ** 2 < 0.9) K.add("palm", "leaf", x, h, z, 0.75 + r() * 0.55, 0.75 + r() * 0.55, 0.75 + r() * 0.55, r() * 6, 0x5a7a3a); } } });
town("Shuruppak", 31.776, 45.51, 500, { tag: "known", build(B, K, t) { const g = (x, z) => terrainH(t.x + x, t.z + z), r = seeded(102); ringWall(B, "pcbrick", 0, 0, 480, 400, 4, 6, g, 3, 2.6); houses(K, t, 1600, 450, r); B.trunc("pcbrick", 40, g(40, 20) - 0.5, 20, 50, 40, 40, 32, 5); B.box("plaster", 40, g(40, 20) + 4.5, 20, 18, 6, 12); } });
town("Nippur", 32.127, 45.233, 700, { tag: "known", build(B, K, t) { const g = (x, z) => terrainH(t.x + x, t.z + z), r = seeded(103); ringWall(B, "pcbrick", 0, 0, 680, 560, 5, 7, g, 3, 3);
  const ex = -120, ez = -80, y = g(ex, ez); B.box("pcbrick", ex, y - 0.5, ez, 140, 4, 110, 0.6); B.trunc("pcbrick", ex, y + 3.5, ez, 60, 44, 48, 34, 6, 0.6); B.box("plaster", ex, y + 9.5, ez, 26, 8, 15, 0.6);   // Ekur, Enlil's house, on its terrace (the later ziggurat is not here yet)
  houses(K, t, 3000, 640, r, { skip: (x, z) => Math.hypot(x - ex, z - ez) < 90 }); } });
town("Kish", 32.546, 44.604, 650, { tag: "known", build(B, K, t) { const g = (x, z) => terrainH(t.x + x, t.z + z), r = seeded(104); ringWall(B, "pcbrick", 0, 0, 620, 520, 5, 7, g, 3, 3);
  { const px = 180, pz = -60, y = g(px, pz); B.box("pcbrick", px, y - 0.5, pz, 80, 9, 60); for (let k = -38; k <= 38; k += 4) for (const s of [-1, 1]) B.box("pcbrick", px + k, y - 0.5, pz + s * 30.4, 1.6, 9, 0.8); B.box("dark", px, y, pz + 30.6, 3, 4, 0.3); }   // Palace A, its outer walls buttressed
  for (const [ix, iz] of [[-160, 40], [-200, -60]]) { const y = g(ix, iz); B.trunc("pcbrick", ix, y - 0.5, iz, 50, 40, 36, 28, 8); B.box("plaster", ix, y + 7.5, iz, 16, 6, 10); }   // the Ingharra temple platforms
  houses(K, t, 2600, 600, r, { skip: (x, z) => Math.hypot(x - 180, z + 60) < 60 || Math.hypot(x + 180, z) < 90 }); } });
town("Sippar", 33.06, 44.25, 500, { tag: "known", build(B, K, t) { const g = (x, z) => terrainH(t.x + x, t.z + z), r = seeded(105); ringWall(B, "pcbrick", 0, 0, 480, 420, 5, 7, g, 3, 3); const y = g(60, 40); B.trunc("pcbrick", 60, y - 0.5, 40, 60, 50, 46, 38, 6); B.box("plaster", 60, y + 5.5, 40, 24, 7, 14); houses(K, t, 1800, 450, r, { skip: (x, z) => Math.hypot(x - 60, z - 40) < 50 }); } });
town("Hit", 33.64, 42.83, 300, { tag: "known", build(B, K, t) { const g = (x, z) => terrainH(t.x + x, t.z + z), r = seeded(106); houses(K, t, 500, 260, r);
  for (let q = 0; q < 14; q++) { const a = r() * 6.28, d = 320 + r() * 250, x = Math.cos(a) * d, z = Math.sin(a) * d; if (!clearOfLine(t.x + x, t.z + z)) continue; B.geo("bitumen", new THREE.CircleGeometry(4 + r() * 9, 14).rotateX(-Math.PI / 2), x, g(x, z) + 0.08, z); person(K, x + 8, g(x, z), z, r() * 6.28, "sumer", r); } } });   // the bitumen springs: the tar that waterproofed every boat, basket and drain in Sumer
town("Mari", 34.549, 40.888, 1000, { tag: "known", build(B, K, t) { const g = (x, z) => terrainH(t.x + x, t.z + z), r = seeded(107);
  ringWall(B, "mud", 0, 0, 950, 950, 12, 6, g, 0, 0, a => Math.abs(Math.sin(a * 2 + 0.5)) < 0.03); ringWall(B, "pcbrick", 0, 0, 640, 640, 6, 8, g, 4, 3.4, a => Math.abs(Math.sin(a * 2 + 0.5)) < 0.03);   // the outer dyke against floods, and the city wall: Mari was built round
  { const px = 60, pz = -40, y = g(px, pz); B.box("pcbrick", px, y - 0.5, pz, 110, 8, 80); B.box("plaster", px, y + 7.5, pz, 30, 4, 20); B.box("dark", px - 55.2, y, pz, 0.3, 4, 3.5); }   // the Pre-Sargonic palace
  for (const [ix, iz, w, d] of [[-60, 70, 34, 22], [-110, -30, 26, 20], [10, 110, 40, 30]]) { const y = g(ix, iz); B.box("plaster", ix, y - 0.5, iz, w, 8, d); }   // temples of Ishtar, Ninhursag, and the 'red massif' terrace
  houses(K, t, 4500, 620, r, { inner: 30, skip: (x, z) => Math.hypot(x - 60, z + 40) < 80 || Math.hypot(x + 60, z - 70) < 30 }); } });
town("Terqa", 34.98, 40.44, 300, { tag: "known", build(B, K, t) { const g = (x, z) => terrainH(t.x + x, t.z + z), r = seeded(108); ringWall(B, "mud", 0, 0, 280, 240, 4, 6, g, 3, 2.5); houses(K, t, 700, 260, r); } });
town("Tuttul", 35.95, 39.05, 400, { tag: "known", build(B, K, t) { const g = (x, z) => terrainH(t.x + x, t.z + z), r = seeded(109); B.trunc("mud", 0, g(0, 0) - 1, 0, 700, 520, 560, 400, 10); ringWall(B, "mud", 0, 0, 330, 240, 5, 6, (x, z) => g(x, z) + 9, 3, 2.6); houses(K, t, 1200, 300, r, { lift: 9 }); } });
town("Ebla", 35.798, 36.798, 600, { tag: "known", build(B, K, t) { const g = (x, z) => terrainH(t.x + x, t.z + z), r = seeded(110); B.trunc("mud", 0, g(0, 0) - 1, 0, 1050, 1000, 900, 860, 8); B.trunc("mud", 0, g(0, 0) + 7, 0, 260, 240, 170, 160, 16);   // the city mound and its acropolis
  { const y = g(0, 0) + 23; B.box("pcbrick", -40, y - 0.5, 20, 90, 9, 60); B.box("stone", -40, y - 1.5, 20, 92, 1.2, 62); B.box("plaster", -20, y + 8.5, 10, 26, 4, 18); }   // Royal Palace G (its great archive of clay tablets is a century or so in the future)
  houses(K, t, 3000, 500, r, { inner: 170, lift: 7, col: rr => [0xd8c4a0, 0xcab48e, 0xe0ccaa][(rr() * 3) | 0] }); } });
town("Byblos", 34.119, 35.646, 450, { tag: "known", build(B, K, t) { const g = (x, z) => terrainH(t.x + x, t.z + z), r = seeded(111); ringWall(B, "stone", 0, 0, 210, 190, 4, 7, g, 3, 2.8, a => Math.cos(a) < -0.5);
  { const y = g(30, 20); B.box("stone", 30, y - 0.5, 20, 40, 7, 26); B.box("lime", 30, y + 6.5, 20, 30, 2, 18); for (let k = -1; k <= 1; k++) B.cyl("lime", 30 + k * 8, y + 6.5, 33.5, 0.7, 0.7, 5, 10); }   // the temple of Baalat Gebal, the Lady of Byblos, whom Egyptians identified with Hathor
  { const y = g(-60, 60); B.box("stone", -60, y - 0.5, 60, 26, 5, 14); B.box("stone", -54, y - 0.5, 72, 14, 5, 22); }   // the L-shaped temple
  houses(K, t, 900, 190, r, { mat: "stone", col: () => 0xd8d0c0, skip: (x, z) => Math.hypot(x - 30, z - 20) < 30 });
  { const hx = -320, hz = 40; for (let k = 0; k < 3; k++) { const sx = hx - 30 - k * 28, sz = hz + (k - 1) * 30; K.add("nileboat", "beast", sx, 0.1, sz, 2.6, 1.7, 2.6, Math.PI / 2 + 0.2, 0xb89a70); }   // Egyptian 'Byblos ships' come for cedar and pine, oil and wine
    for (let k = 0; k < 40; k++) B.cyl("wood", hx + 40 + (k % 8) * 1.4, g(hx + 40, hz) - 0.2 + Math.floor(k / 8) * 1.2, hz - 6 + (k % 3), 0.6, 0.6, 14, 8, 0); for (let q = 0; q < 24; q++) person(K, hx + 30 + r() * 30, g(hx + 30, hz), hz - 15 + r() * 30, r() * 6.28, "levant", r); } } });   // cedar logs from the mountains waiting on the shore
town("Sidon", 33.56, 35.37, 250, { tag: "known", build(B, K, t) { const r = seeded(112); houses(K, t, 700, 230, r, { mat: "stone", col: () => 0xd8d0c0 }); } });
town("Tyre", 33.27, 35.2, 250, { tag: "known", build(B, K, t) { const r = seeded(113); houses(K, t, 600, 200, r, { mat: "stone", col: () => 0xd8d0c0 }); } });
town("Megiddo", 32.585, 35.185, 350, { tag: "known", build(B, K, t) { const g = (x, z) => terrainH(t.x + x, t.z + z), r = seeded(114), y0 = g(0, 0); B.trunc("mud", 0, y0 - 1, 0, 420, 360, 300, 260, 20); ringWall(B, "stone", 0, 0, 150, 130, 4, 6, () => y0 + 19, 3, 2.6);
  { const y = y0 + 19; B.cyl("stone", -40, y, 20, 4.2, 4, 1.4, 20); B.cyl("stone", -40, y + 1.4, 20, 3.0, 3.0, 0.1, 20); for (let k = 0; k < 6; k++) B.box("stone", -44.6, y, 20 - 1.5 + k * 0.5, 1.2, 0.25 * (k + 1), 0.5); for (const [dx, dz] of [[-10, -6], [6, -12], [18, 4]]) { B.box("stone", -40 + dx, y - 0.5, 20 + dz - 26, 10, 5, 18); B.box("dark", -40 + dx, y, 20 + dz - 35.1, 1.6, 2.2, 0.2); } }   // the Great Round Altar, steps up one side, and the temples beside it
  houses(K, t, 600, 140, r, { mat: "stone", lift: 19, col: () => 0xd0c8b8, skip: (x, z) => Math.hypot(x + 40, z - 20) < 40 }); } });
town("Bubastis", 30.57, 31.51, 450, { tag: "known", build(B, K, t) { const g = (x, z) => terrainH(t.x + x, t.z + z), r = seeded(115); B.box("mud", 0, g(0, 0) - 1, 0, 160, 8, 120); B.box("lime", 0, g(0, 0) - 0.5, 0, 34, 7, 22); houses(K, t, 1800, 420, r, { mat: "plaster", col: () => 0xf2eadc, skip: (x, z) => Math.abs(x) < 90 && Math.abs(z) < 70 }); } });   // the temple of Bastet (Khufu's and Khafre's names have been found here)
town("Heliopolis", 30.13, 31.30, 700, { tag: "known", build(B, K, t) { const g = (x, z) => terrainH(t.x + x, t.z + z), r = seeded(116); const y = g(0, 0); for (const [x, z, w, d] of [[0, -300, 620, 14], [0, 300, 620, 14], [-300, 0, 14, 600], [300, 0, 14, 600]]) B.box("mud", x, y - 1, z, w, 12, d);   // the great enclosure of the sun god Ra-Atum
  B.box("lime", 0, y - 0.5, 0, 60, 9, 40); B.box("lime", 0, y + 8.5, 0, 20, 5, 14); houses(K, t, 2000, 680, r, { mat: "plaster", col: () => 0xf2eadc, inner: 330 }); } });
// Giza, about 2560 BC
town("Giza", 29.9792, 31.1342, 2600, { tag: "known", build(B, K, t) { const g = (x, z) => terrainH(t.x + x, t.z + z), r = seeded(117), gy = g(0, 0), S = 230.3, H = 146.6;
  B.trunc("tura", 0, gy - 0.4, 0, S, S, 0.6, 0.6, H); B.box("lime", 0, gy - 0.6, 0, S + 22, 0.5, S + 22);   // Khufu's pyramid, cased in white Tura limestone, on its pavement
  for (const [x, z, w, d] of [[0, -S / 2 - 12, S + 26, 2], [0, S / 2 + 12, S + 26, 2], [-S / 2 - 12, 0, 2, S + 26], [S / 2 + 12, 0, 2, S + 26]]) B.box("lime", x, gy - 0.5, z, w, 8, d);   // the enclosure wall
  const mx = S / 2 + 38; B.box("basalt", mx, gy - 0.4, 0, 52, 0.7, 40); for (let k = -3; k <= 3; k++) for (const s of [-1, 1]) B.box("granite", mx + k * 6, gy, s * 15, 1.2, 6, 1.2); B.box("lime", mx + 22, gy - 0.4, 0, 8, 8, 40); B.box("lime", mx - 22, gy - 0.4, 0, 8, 8, 40);   // the mortuary temple: basalt pavement, red granite pillars
  { const ca = -0.245, L = 810, cx0 = mx + 26, x1 = cx0 + Math.cos(ca) * L, z1 = Math.sin(ca) * L, steps = 30; for (let k = 0; k < steps; k++) { const t0 = k / steps, t1 = (k + 1) / steps, xa = cx0 + (x1 - cx0) * t0, za = z1 * t0, xb = cx0 + (x1 - cx0) * t1, zb = z1 * t1, ya = g(xa, za), yb = g(xb, zb);
      B.box("lime", (xa + xb) / 2, Math.min(ya, yb) - 1, (za + zb) / 2, 9, Math.max(ya, yb) - Math.min(ya, yb) + 3.5, L / steps + 0.3, Math.PI / 2 - ca); }   // the causeway down to the valley
    const vy = g(x1, z1); B.box("lime", x1 + 30, vy - 1, z1, 50, 9, 46); B.geo("dark", new THREE.PlaneGeometry(260, 160).rotateX(-Math.PI / 2), x1 + 190, vy - 0.4, z1 + 20); const hb = new THREE.Mesh(new THREE.PlaneGeometry(250, 150).rotateX(-Math.PI / 2), riverMat); hb.position.set(x1 + 190, vy - 0.3, z1 + 20); t.harbour = hb;   // the valley temple and the harbour ('She-Khufu' in Merer's journal)
    for (let k = 0; k < 5; k++) K.add("nileboat", "beast", x1 + 120 + k * 32, vy - 0.4, z1 + (k % 2 ? 40 : -10), 1.4, 1.3, 1.4, (k % 2) * 0.6 + 1.4, 0xb89a70);
    for (let k = 0; k < 30; k++) { const bx = x1 + 70 + r() * 40, bz = z1 - 50 + r() * 30; B.box("tura", bx, g(bx, bz), bz, 1.6, 1.0, 1.1, r() * 0.3); }   // casing blocks from Tura, landed at the harbour
    // Khufu's palace (inferred): its place is unknown; a royal residence would stand near the harbour and the pyramid town, mudbrick, whitewashed, with the recessed 'palace facade' of royal buildings
    const px = x1 + 150, pz = z1 + 230, py = g(px, pz); for (const [dx, dz, w, d] of [[0, -60, 160, 3], [0, 60, 160, 3], [-80, 0, 3, 120], [80, 0, 3, 120]]) { B.box("plaster", px + dx, py - 0.5, pz + dz, w, 7, d); const along = w > d; for (let u = -(along ? w : d) / 2 + 2; u < (along ? w : d) / 2; u += 4) B.box("plaster", px + dx + (along ? u : (dx > 0 ? 1.8 : -1.8)), py - 0.5, pz + dz + (along ? (dz > 0 ? 1.8 : -1.8) : u), along ? 1.6 : 0.8, 7, along ? 0.8 : 1.6); }
    B.box("plaster", px - 20, py - 0.5, pz - 10, 70, 9, 40); B.box("plaster", px + 40, py - 0.5, pz + 20, 30, 6, 30); B.geo("dark", new THREE.PlaneGeometry(26, 14).rotateX(-Math.PI / 2), px + 30, py + 0.06, pz - 30); for (let q = 0; q < 24; q++) K.add("palm", "leaf", px + 10 + r() * 60, py, pz - 50 + r() * 30, 0.75 + r() * 0.55, 0.75 + r() * 0.55, 0.75 + r() * 0.55, r() * 6, 0x5a7a3a);
    t.palace = [t.x + px, t.z + pz]; t.harbourAt = [t.x + x1 + 190, t.z + z1 + 20]; }
  for (const [k, qz] of [[0, -35], [1, 15], [2, 62]]) { const qx = S / 2 + 72, qs = k === 0 ? 49.5 : 46, qy = g(qx, qz); B.trunc("tura", qx, qy - 0.4, qz, qs, qs, 0.5, 0.5, qs * 0.64); }   // the queens' pyramids (G1a-c)
  B.trunc("tura", S / 2 + 25, gy - 0.4, S / 2 + 20, 21.7, 21.7, 0.3, 0.3, 13.8);   // the satellite pyramid
  for (const [bx, bz, l, ry] of [[S / 2 + 18, -70, 50, 0.1], [S / 2 + 18, 70, 50, -0.1], [S / 2 + 80, 100, 45, 0], [40, S / 2 + 18, 32, Math.PI / 2], [-40, S / 2 + 18, 32, Math.PI / 2]]) B.box("lime", bx, gy - 0.2, bz, 5, 0.4, l, ry);   // boat pits (the two on the south are sealed with blocks: one holds Khufu's cedar boat)
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const ex = S / 2 + 140 + j * 75, ez = -90 + i * 60, y = g(ex, ez); B.trunc("lime", ex, y - 0.4, ez, 60, 30, 56, 26, 7.5); }   // the Eastern Field: the great double mastabas of Khufu's family
  for (let i = 0; i < 6; i++) for (let j = 0; j < 7; j++) { const wx = -S / 2 - 70 - i * 36, wz = -150 + j * 42, y = g(wx, wz); if (r() < 0.85) B.trunc("lime", wx, y - 0.4, wz, 24, 11, 22, 9.5, 5.5); }   // the Western Field: streets of officials' mastabas
  for (let q = 0; q < 160; q++) { const qx = -60 + r() * 380, qz = S / 2 + 90 + r() * 260, y = g(qx, qz); if (r() < 0.5) B.box("lime", qx, y - 0.5 - r() * 2, qz, 6 + r() * 14, 1 + r() * 2.5, 6 + r() * 12, 0); }   // the quarry south of the pyramid, cut in steps
  { const kx = 420, kz = 340, y = g(kx, kz); B.trunc("lime", kx, y - 1, kz, 70, 26, 54, 18, 18, 0); }   // a knoll of hard rock left in the quarry, from which Khafre's sculptors will one day carve the Sphinx
  { const wx = 900, wz = 1000; for (let i = 0; i < 6; i++) { const y = g(wx + i * 40, wz); B.box("mud", wx + i * 40, y - 0.5, wz, 32, 3, 9); B.box("mud", wx + i * 40, y - 0.5, wz + 30, 32, 3, 9); } for (let q = 0; q < 80; q++) person(K, wx + r() * 260, g(wx, wz), wz - 30 + r() * 90, r() * 6.28, "egypt", r); }   // the workers' town: galleries, bakeries and breweries
  for (let q = 0; q < 70; q++) person(K, mx + 20 + r() * 300, g(mx + 100, 0), -60 + r() * 120, r() * 6.28, "egypt", r);
  houses(K, t, 600, 600, r, { mat: "plaster", col: () => 0xf2eadc, inner: 480, skip: (x, z) => x < 600 || Math.abs(z) > 700 }); } });
// pyramids seen far off from Giza: Djoser's at Saqqara, Sneferu's at Dahshur
town("Saqqara", 29.8713, 31.2165, 300, { far: 42000, tag: "known", build(B, K, t) { const g = (x, z) => terrainH(t.x + x, t.z + z), y = g(0, 0); const st = [[121, 109], [103, 92], [86, 76], [70, 61], [55, 47], [41, 34]]; st.forEach(([w, d], k) => B.trunc("lime", 0, y - 0.4 + k * 10.4, 0, w, d, w - 7, d - 7, 10.4)); } });   // Djoser's Step Pyramid, about a century old
town("Dahshur", 29.8086, 31.2061, 300, { far: 42000, tag: "known", build(B, K, t) { const g = (x, z) => terrainH(t.x + x, t.z + z); B.trunc("tura", 0, g(0, 0) - 0.4, 0, 220, 220, 0.5, 0.5, 104); B.trunc("tura", 400, g(400, 2000) - 0.4, 2000, 188, 188, 123, 123, 47); B.trunc("tura", 400, g(400, 2000) + 46.6, 2000, 123, 123, 0.5, 0.5, 54); } });   // Sneferu's Red Pyramid and, south of it, the Bent Pyramid
function streamTowns(x, z) { for (const t of TOWNS) { const d = Math.hypot(x - t.x, z - t.z), R = t.far || (IS_HEADSET ? 9000 : 12000);
    if (d < R && !t.built) { const B = new LB(), K = new Kit(); TCUR.x = t.x; TCUR.z = t.z; t.build(B, K, t); const grp = new THREE.Group(); grp.add(B.build(), K.build()); if (t.harbour) grp.add(t.harbour); t.built = anchor(grp, t.x, 0, t.z); worldMats(grp); }
    else if (d > R * 1.35 && t.built) { unanchor(t.built); t.built.traverse(o => { if (o.isInstancedMesh) o.dispose(); else if (o.geometry && o !== t.harbour) o.geometry.dispose(); }); t.built = null; t.harbour = null; } } }
// ---------- the train: in VR and on a screen, a modern car you stand in; in mixed reality your own room is the car ----------
// Train coordinates: x across (+ right), z along (- toward the front), y up from the floor.
const TRAIN = new THREE.Group(); scene.add(TRAIN); TRAIN.add(rig);
const CAR = new THREE.Group(); TRAIN.add(CAR); const CAR_L = 20, CAR_W = 2.9, CAR_H = 2.4;
const box = (g, w, h, d, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; };
const IM = { floor: M(0x3a3e44, { roughness: 0.9 }), wall: M(0xe8e6e0, { roughness: 0.6 }), trim: M(0x2a6a8a, { roughness: 0.5 }), seat: M(0x2a3e5a, { roughness: 0.95 }), head: M(0xe0dcd0, { roughness: 0.9 }), metal: M(0xb8bcc2, { metalness: 0.7, roughness: 0.3 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x9ab0b8, transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.3, depthWrite: false }), lamp: new THREE.MeshBasicMaterial({ color: 0xfff4e0, toneMapped: false }), dark: M(0x1a1c20, { roughness: 0.6 }), red: M(0xc8282a, { roughness: 0.5 }) };
{ const L = CAR_L, W = CAR_W, H = CAR_H, wy0 = 0.78, wy1 = 1.92; box(CAR, W, 0.06, L, 0, -0.03, 0, IM.floor);
  for (const sd of [-1, 1]) { box(CAR, 0.08, wy0, L, sd * W / 2, wy0 / 2, 0, IM.wall); box(CAR, 0.08, H - wy1, L, sd * W / 2, (H + wy1) / 2, 0, IM.wall); box(CAR, 0.1, 0.08, L, sd * (W / 2 - 0.05), wy0 - 0.04, 0, IM.trim);
    for (let p = -L / 2; p <= L / 2 + 0.01; p += 2.2) box(CAR, 0.12, wy1 - wy0, 0.22, sd * W / 2, (wy0 + wy1) / 2, p, IM.wall); box(CAR, 0.02, wy1 - wy0, L, sd * W / 2, (wy0 + wy1) / 2, 0, IM.glass);
    box(CAR, 0.42, 0.04, L - 2, sd * (W / 2 - 0.25), 1.98, 0, IM.metal); box(CAR, 0.03, 0.12, L - 2, sd * (W / 2 - 0.45), 2.02, 0, IM.metal); }   // luggage racks
  box(CAR, W, 0.06, L, 0, H, 0, IM.wall); for (const sd of [-0.5, 0.5]) box(CAR, 0.12, 0.03, L - 1, sd, H - 0.04, 0, IM.lamp);
  for (const e of [-1, 1]) { box(CAR, (W - 1.0) / 2, H, 0.08, -(W + 1.0) / 4, H / 2, e * L / 2, IM.wall); box(CAR, (W - 1.0) / 2, H, 0.08, (W + 1.0) / 4, H / 2, e * L / 2, IM.wall); box(CAR, 1.0, H, 0.06, 0, H / 2, e * L / 2 + e * 0.04, IM.dark); }
  for (let r = 0; r < 8; r++) { const z = -L / 2 + 2.2 + r * 2.1; for (const sd of [-1, 1]) for (const k of [0, 1]) { const x = sd * (0.55 + k * 0.5); box(CAR, 0.46, 0.12, 0.48, x, 0.45, z, IM.seat); box(CAR, 0.46, 0.7, 0.1, x, 0.85, z + 0.26, IM.seat); box(CAR, 0.3, 0.12, 0.08, x, 1.25, z + 0.27, IM.head); } } }
const VR_WALK = [-0.3, 0.3, -CAR_L / 2 + 0.4, CAR_L / 2 - 0.4];
// ---------- displays: the next-station sign, the route map, the clock ----------
const SIGNC = document.createElement("canvas"); SIGNC.width = 1024; SIGNC.height = 192; const signT = new THREE.CanvasTexture(SIGNC); signT.colorSpace = THREE.SRGBColorSpace;
const MAPC = document.createElement("canvas"); MAPC.width = 1024; MAPC.height = 640; const mapT = new THREE.CanvasTexture(MAPC); mapT.colorSpace = THREE.SRGBColorSpace;
const signMat = new THREE.MeshBasicMaterial({ map: signT, toneMapped: false }), mapMat = new THREE.MeshBasicMaterial({ map: mapT, toneMapped: false });   // (facing into the room)
const mkSign = () => { const g = new THREE.Group(); box(g, 1.06, 0.22, 0.05, 0, 0, -0.02, IM.dark); const p = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.1875), signMat); p.position.z = 0.006; g.add(p); return g; };
const mkMap = () => { const g = new THREE.Group(); box(g, 1.02, 0.66, 0.04, 0, 0, -0.02, IM.dark); const p = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.6), mapMat); p.position.z = 0.005; g.add(p); return g; };
for (const e of [-1, 1]) { const s = mkSign(); s.position.set(0, 2.18, e * (CAR_L / 2 - 0.08)); s.rotation.y = e > 0 ? Math.PI : 0; CAR.add(s); const m = mkMap(); m.position.set(-0.95, 1.45, e * (CAR_L / 2 - 0.08)); m.rotation.y = e > 0 ? Math.PI : 0; CAR.add(m); }
// ---------- mixed reality: your room is the car ----------
// The headset's space setup gives the room's walls, door and windows (WebXR plane detection). The train runs along the room's longest wall; each
// window you marked becomes a train window (an invisible pane writing 2 into the stencil buffer, the world drawn only where the stencil is 2); if
// none are marked, two windows are added to each long wall. Train fittings go on the walls only, nowhere you might sit or lean.
const ROOM = { g: new THREE.Group(), wins: new Map(), fit: null, yaw: 0, have: false, asked: false, t0: 0, virtual: false, planes: [] }; rig.add(ROOM.g);
const WIN_MAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide, stencilWrite: true, stencilRef: 2, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
const FRAME_M = new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.5, metalness: 0.3, side: THREE.DoubleSide }), PANE_M = new THREE.MeshStandardMaterial({ color: 0x000000, transparent: true, opacity: 0.1, roughness: 0.04, metalness: 0.4, depthWrite: false, side: THREE.DoubleSide });
// a window with a train window's frame: a dark rubber-and-aluminium surround with rounded corners, the glass catching the light
function trainWindow(W, D) { const g = new THREE.Group(), r = Math.min(0.12, W / 5, D / 5), s = new THREE.Shape(), hw = W / 2, hd = D / 2;
  s.moveTo(-hw + r, -hd); s.lineTo(hw - r, -hd); s.quadraticCurveTo(hw, -hd, hw, -hd + r); s.lineTo(hw, hd - r); s.quadraticCurveTo(hw, hd, hw - r, hd); s.lineTo(-hw + r, hd); s.quadraticCurveTo(-hw, hd, -hw, hd - r); s.lineTo(-hw, -hd + r); s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  const pane = new THREE.Mesh(new THREE.ShapeGeometry(s, 6).rotateX(-Math.PI / 2), WIN_MAT); pane.renderOrder = 2; g.add(pane); const gl = new THREE.Mesh(new THREE.ShapeGeometry(s, 6).rotateX(-Math.PI / 2), PANE_M); gl.renderOrder = 6; g.add(gl);
  const fr = new THREE.Shape(); fr.moveTo(-hw - 0.07, -hd - 0.07); fr.lineTo(hw + 0.07, -hd - 0.07); fr.lineTo(hw + 0.07, hd + 0.07); fr.lineTo(-hw - 0.07, hd + 0.07); fr.lineTo(-hw - 0.07, -hd - 0.07); fr.holes.push(new THREE.Path(s.getPoints(8)));
  const fm = new THREE.Mesh(new THREE.ExtrudeGeometry(fr, { depth: 0.05, bevelEnabled: false, curveSegments: 6 }).rotateX(-Math.PI / 2).translate(0, 0.025, 0), FRAME_M); g.add(fm); g.traverse(o => { o.frustumCulled = false; }); return g; }
// planes: [{ id, label, polygon, matrix, t }] in the rig's frame
function roomSync(planes) { ROOM.planes = planes; const seen = new Set();
  for (const p of planes) { if (!/window/i.test(p.label || "")) continue; seen.add(p.id); let m = ROOM.wins.get(p.id); if (!m || m.userData.t !== p.t) { if (m) ROOM.g.remove(m); const xs = p.polygon.map(q => q.x), zs = p.polygon.map(q => q.z), W = Math.max(...xs) - Math.min(...xs), D = Math.max(...zs) - Math.min(...zs), cx = (Math.max(...xs) + Math.min(...xs)) / 2, cz = (Math.max(...zs) + Math.min(...zs)) / 2;
      m = new THREE.Group(); const w = trainWindow(W, D); w.position.set(cx, 0, cz); m.add(w); m.matrixAutoUpdate = false; m.userData.t = p.t; ROOM.g.add(m); ROOM.wins.set(p.id, m); } m.matrix.fromArray(p.matrix); }
  for (const [id, m] of ROOM.wins) if (!seen.has(id) && !String(id).startsWith("v")) { ROOM.g.remove(m); ROOM.wins.delete(id); }
  const W0 = planes.filter(p => /wall/i.test(p.label || "")), ctr = V3(0, 0, 0); W0.forEach(p => ctr.add(V3(0, 0, 0).applyMatrix4(new THREE.Matrix4().fromArray(p.matrix)))); if (W0.length) ctr.multiplyScalar(1 / W0.length);
  const walls = W0.map(p => { const mm = new THREE.Matrix4().fromArray(p.matrix), pos = V3(0, 0, 0).applyMatrix4(mm), xa = V3(1, 0, 0).transformDirection(mm), za = V3(0, 0, 1).transformDirection(mm), useX = Math.abs(xa.y) < Math.abs(za.y), t = (useX ? xa : za).clone().setY(0).normalize(), vals = p.polygon.map(q => useX ? q.x : q.z), W = Math.max(...vals) - Math.min(...vals);
    let n = V3(0, 1, 0).transformDirection(mm).setY(0).normalize(); if (n.dot(ctr.clone().sub(pos)) < 0) n.negate(); return { W, pos, n, t, m: mm, p, useX }; });
  if (walls.length && !ROOM.fit) { const long = walls.slice().sort((a, b) => b.W - a.W)[0]; ROOM.yaw = Math.PI - Math.atan2(long.t.x, long.t.z); buildFittings(walls, long); }
  if (!ROOM.wins.size && walls.length && !ROOM.virtual) addVirtualWindows(walls); }
function addVirtualWindows(walls) { ROOM.virtual = true; const L = walls.slice().sort((a, b) => b.W - a.W), longD = L[0].t; let k = 0;
  for (const w of L) { if (Math.abs(w.t.dot(longD)) < 0.7 || w.W < 1.6) continue; const n = Math.min(2, Math.floor(w.W / 1.8));
    for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * 1.9, m = new THREE.Group(); m.matrixAutoUpdate = false; const pos = w.pos.clone().addScaledVector(w.t, u), y = 1.35; m.matrix.copy(w.m); m.matrix.setPosition(pos.x, y, pos.z); const win = trainWindow(1.5, 0.95); if (!w.useX) win.rotation.y = Math.PI / 2; m.add(win); ROOM.g.add(m); ROOM.wins.set("v" + k++, m); } if (k >= 4) break; }
  if (!k) addFreeWindows(); }
function addFreeWindows() { ROOM.virtual = true; for (const sd of [-1, 1]) { const m = new THREE.Group(); m.position.set(sd * 1.6, 1.35, 0); m.rotation.set(0, 0, sd * Math.PI / 2); m.add(trainWindow(1.0, 1.6)); ROOM.g.add(m); ROOM.wins.set("v" + (sd > 0 ? "R" : "L"), m); } }
// the fittings, on your walls: a luggage rack with bags along the longest wall, the next-station sign and the route map on an end wall (over the door if there is one), a clock, an emergency handle
function buildFittings(walls, long) { const F = new THREE.Group(); ROOM.g.add(F); ROOM.fit = F; const onWall = (w, u, y, out = 0.04) => { const p = w.pos.clone().addScaledVector(w.t, u).addScaledVector(w.n, out); p.y = y; return p; }, face = (o, w) => { o.lookAt(o.position.clone().add(w.n)); };
  { const len = Math.min(long.W - 0.4, 3.6), rk = new THREE.Group(); rk.position.copy(onWall(long, 0, 1.98, 0.2)); face(rk, long); F.add(rk); box(rk, len, 0.03, 0.36, 0, 0, 0, IM.metal); for (const z of [-0.17, 0.17]) box(rk, len, 0.03, 0.025, 0, 0.06, z, IM.metal); for (let u = -len / 2; u <= len / 2 + 0.01; u += len / 3) box(rk, 0.03, 0.25, 0.03, u, -0.1, -0.17, IM.metal);
    const BAGS = [[0.55, 0.36, 0.24, 0x2a3a5a], [0.45, 0.3, 0.22, 0x8a2a2a], [0.6, 0.38, 0.26, 0x3a3a3a], [0.35, 0.42, 0.2, 0x4a6a3a]]; let u = -len / 2 + 0.4; for (const [w, h, d, c] of BAGS) { if (u + w > len / 2) break; box(rk, w, h, d, u + w / 2, h / 2 + 0.03, 0, M(c, { roughness: 0.7 })); box(rk, 0.16, 0.03, 0.03, u + w / 2, h + 0.05, 0, IM.dark); u += w + 0.15; }
  }
  const door = ROOM.planes.find(p => /door/i.test(p.label || "")), ends = walls.filter(w => Math.abs(w.t.dot(long.t)) < 0.5).sort((a, b) => b.W - a.W), end = ends[0] || walls.find(w => w !== long) || long;
  { const s = mkSign(); if (door) { const mm = new THREE.Matrix4().fromArray(door.matrix), pos = V3(0, 0, 0).applyMatrix4(mm), n = V3(0, 1, 0).transformDirection(mm); s.position.set(pos.x + n.x * 0.06, 2.12, pos.z + n.z * 0.06); s.lookAt(s.position.clone().add(n)); } else { s.position.copy(onWall(end, 0, 2.05, 0.06)); face(s, end); } F.add(s); }
  { const m = mkMap(); m.position.copy(onWall(end, end.W > 1.6 ? -0.6 : 0, 1.45, 0.05)); face(m, end); F.add(m); }
  { const h = new THREE.Group(); h.position.copy(onWall(long, long.W / 2 - 0.35, 1.7, 0.05)); face(h, long); box(h, 0.14, 0.22, 0.04, 0, 0, 0, IM.red); box(h, 0.08, 0.03, 0.06, 0, -0.06, 0.04, IM.metal); F.add(h); }
  F.traverse(o => o.frustumCulled = false); }
// read the room's planes from the headset each frame (if it shares them)
let planeIds = new WeakMap(), planeNext = 1;
function roomUpdate() { const xr = renderer.xr.isPresenting; if (!(arMode && xr)) return; const f = renderer.xr.getFrame(), ref = renderer.xr.getReferenceSpace(); if (f && f.detectedPlanes && ref) { const L = []; f.detectedPlanes.forEach(pl => { const pose = f.getPose(pl.planeSpace, ref); if (!pose) return; if (!planeIds.has(pl)) planeIds.set(pl, planeNext++); L.push({ id: planeIds.get(pl), label: pl.semanticLabel || "", polygon: pl.polygon, matrix: pose.transform.matrix, t: pl.lastChangedTime }); }); if (L.length) roomSync(L); }
  if (!ROOM.asked) { if (!ROOM.t0) ROOM.t0 = performance.now(); if (performance.now() - ROOM.t0 > 4500) { ROOM.asked = true; if (!ROOM.wins.size) { addFreeWindows(); say("No room layout from the headset, so two train windows have been added beside you. To use your own windows, mark them in Settings > Physical space > Space setup.", 9); } else say(ROOM.virtual ? "No windows were marked in your space setup, so train windows have been added to your long walls." : `Your ${ROOM.wins.size === 1 ? "window is" : ROOM.wins.size + " windows are"} the train's windows: look out.`, 7); } } }
// the world outside drawn only through the windows in mixed reality: every material in the world gets a stencil test
const WMATS = new Set(); let worldStencil = null;
function worldMats(obj) { obj.traverse(o => { if (!o.material) return; for (const m of [].concat(o.material)) { if (WMATS.has(m)) continue; WMATS.add(m); m.stencilWrite = true; m.stencilRef = 2; m.stencilFail = m.stencilZFail = m.stencilZPass = THREE.KeepStencilOp; m.stencilFunc = worldStencil ? THREE.EqualStencilFunc : THREE.AlwaysStencilFunc; } if (o.isMesh || o.isPoints || o.isSprite) o.renderOrder = Math.max(o.renderOrder, o === sky ? -1 : 3); }); }
function setWorldStencil(on) { if (on === worldStencil) return; worldStencil = on; for (const m of WMATS) m.stencilFunc = on ? THREE.EqualStencilFunc : THREE.AlwaysStencilFunc; }
// ---------- the journey: driven like a modern intercity train ----------
// Amtrak-like figures: accelerating at about 0.45 m/s² (eased in and out, so the pull builds and fades), cruising at 241 km/h (150 mph) where
// the line is straight, slowing for curves so the sideways push stays under 1 m/s², braking at 0.8 m/s² to stop at each platform, a minute or so
// standing at each station. Time can be sped up (the train still accelerates and brakes the same way, just faster).
const VMAX = 241 / 3.6, ACC = 0.45, BRK = 0.8, JERK = 0.35, DWELL = 70;
const VCURVE = (() => { const R = ROUTE, n = R.n, v = new Float32Array(n + 1); for (let i = 0; i <= n; i++) { const a = Math.max(0, i - 6), b = Math.min(n, i + 6), dh = Math.abs(R.HY[b] - R.HY[a]), ds = (b - a) * R.step, curv = dh / Math.max(ds, 1); v[i] = Math.min(VMAX, Math.sqrt(1.0 / Math.max(curv, 1e-6))); }
  for (let pass = 0; pass < 2; pass++) { for (let i = 1; i <= n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * ACC * R.step)); for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * BRK * R.step)); } return v; })();
const vCurveAt = s => VCURVE[clampN(Math.round(s / ROUTE.step), 0, ROUTE.n)];
const JR = { s: ROUTE.stations[0].s, v: 0, a: 0, dwell: 25, hold: false, rate: 1, at: 0, lastSaid: "", stopped: true };
let hour = 6.67, started = false;
function nextStation() { return ROUTE.stations.find(st => st.s > JR.s + 30) || ROUTE.stations[ROUTE.stations.length - 1]; }
function prevStation() { let p = ROUTE.stations[0]; for (const st of ROUTE.stations) if (st.s <= JR.s + 30) p = st; return p; }
function journeyStep(dt) { if (!started) return; const st = nextStation(), toGo = st.s - JR.s, last = st === ROUTE.stations[ROUTE.stations.length - 1] && toGo < 30;
  if (JR.v === 0 && JR.dwell > 0) { JR.dwell -= dt; if (JR.dwell <= 0 && !JR.hold && !last) { JR.stopped = false; say(`The doors are closing. Next station: <b>${nextStation().name}</b>.`, 6); chime(); speak(`Next station, ${nextStation().name}.`); } else return; }
  if (JR.hold && JR.v === 0) return;
  const brakeV = Math.sqrt(Math.max(0, 2 * BRK * 0.92 * Math.max(0, toGo - 2))), target = JR.hold ? 0 : Math.min(vCurveAt(JR.s + JR.v * 4), brakeV, VMAX);
  let aWant = clampN((target - JR.v) * 0.6, -BRK, ACC); if (target < JR.v && JR.v - target > 0.5) aWant = Math.max(-BRK, Math.min(aWant, -(JR.v * JR.v - target * target) / (2 * Math.max(1, toGo - 2)) - 0.05));
  JR.a += clampN(aWant - JR.a, -JERK * dt, JERK * dt); JR.v = Math.max(0, JR.v + JR.a * dt); JR.s += JR.v * dt;
  if (JR.v < 0.15 && toGo < 6 && !JR.stopped) { JR.v = 0; JR.a = 0; JR.s = st.s; JR.stopped = true; JR.dwell = last ? 1e9 : DWELL; arrive(st); }
  if (JR.v === 0 && JR.hold && !JR.stopped) JR.stopped = true; }
function arrive(st) { chime(); const isLast = st === ROUTE.stations[ROUTE.stations.length - 1]; say(`<b>${st.name}</b>${isLast ? ", the end of the line" : ""}. ${NOTES[st.name] || ""}`, 26); speak(`${st.name}.${isLast ? " This train terminates here." : ""}`); }
function jumpTo(st, approach = true) { fadeDo(() => { JR.s = Math.max(0, st.s - (approach ? 2500 : 0)); JR.v = approach ? Math.min(VMAX, Math.sqrt(2 * BRK * 0.9 * 2500)) : 0; JR.a = approach ? -0.4 : 0; JR.dwell = approach ? 0 : DWELL; JR.stopped = !approach; hour += 0.25; const R = routeAt(JR.s); recentre(R.x, R.z); resetWorld(); say(approach ? `Approaching <b>${st.name}</b>.` : `<b>${st.name}</b>.`, 6); }); }
// ---------- what you are passing: notes for the guide ----------
const NOTES = {
  Uruk: "Uruk, perhaps 40,000 people or more, among the largest cities in the world. Its wall, about 9 km round with hundreds of half-round towers, was already old; later poems say Gilgamesh built it. On the high Anu terrace stands the whitewashed White Temple; in Eanna, the precinct of Inanna, temples with niched and buttressed walls. Writing was invented here, about 3300 BC: scribes are pressing reeds into clay all over the city. The great ziggurat you may know is still 500 years in the future.",
  Shuruppak: "Shuruppak, the town of Ziusudra, the Sumerian Noah, who in the legend survived the flood. Its houses and school texts survive; it burned about this time.",
  Nippur: "Nippur, the holy city of Sumer: Ekur, the house of Enlil, the chief god, who gave kingship to the cities. Kings came here to have their rule recognised. No king ruled Nippur itself.",
  Kish: "Kish: 'King of Kish' is the grandest title a Sumerian ruler can claim. Palace A, its walls buttressed, and the temple platforms of Ingharra.",
  Sippar: "Sippar, city of the sun god Utu (Shamash in Akkadian). North of here people speak a Semitic language, the ancestor of Akkadian; south of here, Sumerian.",
  Hit: "Hit, at the bitumen springs: pools of black tar seep from the ground. Bitumen waterproofed boats, baskets, drains and roofs all over Mesopotamia and set the inlay in their art.",
  Mari: "Mari, built round: a city about 1.9 km across inside a ring dyke against the Euphrates' floods, with a canal through it. It controls the river trade between Sumer and Syria. Its kings write to Ebla, and fight it.",
  Terqa: "Terqa, a walled town upstream of Mari.", Tuttul: "Tuttul, where the Balikh joins the Euphrates: a city on its mound.",
  Ebla: "Ebla, a great city of northern Syria (perhaps 20,000 people), trading textiles and metal far and wide. On the acropolis stands the royal palace; in its rooms a few generations from now archaeologists will find 17,000 clay tablets, in a Semitic language written with Sumerian signs.",
  "the Orontes valley": "The Orontes valley: wheat and barley green after the winter rains, and villages on their mounds.",
  Byblos: "Byblos, Egypt's port in the Levant. Egyptian ships come for cedar and pine from the mountains (there are no big trees in Egypt), oil, wine and resin, and pay in gold, linen and stone vessels; vessels with Khufu's name have been found here. On the shore, cedar logs wait for the ships.",
  Sidon: "Sidon, a harbour town.", Tyre: "Tyre, on its island; later legend dates its founding to about 2750 BC.",
  Megiddo: "Megiddo, guarding the pass through the Carmel ridge: on its mound, a city wall and the Great Round Altar, 8 m across, with temples beside it.",
  "the Ways of Horus": "The north of Sinai: the 'Ways of Horus', the desert road between Egypt and the Levant, a week's walk with donkeys from well to well along the coast lagoons.",
  Bubastis: "Bubastis, city of the cat goddess Bastet, in the eastern Delta. Khufu's and Khafre's names have been found in its temple.",
  Heliopolis: "Heliopolis (Iunu), city of the sun god Ra-Atum, whose priests' teachings shaped Egyptian kingship. The obelisks for which it is famous come later: the oldest still standing was raised about 1950 BC.",
  Giza: "Giza, about 2560 BC, late in the reign of Khufu. His pyramid is finished: 146.6 m high, 230 m square, cased in fine white limestone from Tura across the river, polished and close-jointed. Below its east face: the mortuary temple (black basalt floor, red granite pillars), three small pyramids for his queens, boat pits, and the stone tombs (mastabas) of his family in streets to the east and of his officials to the west. A causeway runs down to the valley temple at the harbour, where boats land stone; Merer's journal, found at Wadi al-Jarf, records his crew bringing Tura limestone here. To the south: the quarry, and the workers' town with its bakeries. Not here yet: Khafre's pyramid, Menkaure's, and the Sphinx. Far to the south you may see Djoser's Step Pyramid at Saqqara and Sneferu's two pyramids at Dahshur." };
const REGION_NOTE = { sumer: "Sumer: flat alluvial land between the rivers, farmed with canals. Barley is being cut. The white patches are salt, left by centuries of irrigation. Date palms, reed marshes and reed houses; donkeys and flocks; reed boats on the canals.",
  euphrates: "The Euphrates valley through the steppe: a green ribbon of fields and palms along the river, dry grassland beyond, where herders move their sheep and goats. No camels yet (they are not used here for another 1,500 years), and no horses: donkeys carry everything.",
  syria: "Northern Syria: rolling wheat and barley land, green after the winter rains, dotted with villages on the mounds of older villages.",
  levant: "The Levant: olives and vines, oak woods, villages of stone; on the mountains, the cedar forests Egypt prizes.", sinai: "The north of Sinai: sand and salt flats along the coast, almost empty but for herders.",
  delta: "The Delta: the Nile's branches spread across flat green land, papyrus marshes, fields, villages on mounds above the flood.", egypt: "The Nile valley: green fields and palms on the black silt; beyond, the desert rises in pale cliffs." };
// ---------- sound: the train's hum, the wind past the windows, the chime; announcements by speech if the browser has it ----------
let AC = null, AG = {}, soundOn = true, speechOn = true;
function audioStart() { if (AC) return; try { AC = new (window.AudioContext || window.webkitAudioContext)(); const noise = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate), d = noise.getChannelData(0); let last = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    const src = AC.createBufferSource(); src.buffer = noise; src.loop = true; const lp = AC.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 220; const g1 = AC.createGain(); g1.gain.value = 0; src.connect(lp).connect(g1).connect(AC.destination);
    const src2 = AC.createBufferSource(); src2.buffer = noise; src2.loop = true; src2.playbackRate.value = 3; const bp = AC.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 900; bp.Q.value = 0.6; const g2 = AC.createGain(); g2.gain.value = 0; src2.connect(bp).connect(g2).connect(AC.destination);
    const osc = AC.createOscillator(); osc.type = "sawtooth"; osc.frequency.value = 60; const g3 = AC.createGain(); g3.gain.value = 0; const lp3 = AC.createBiquadFilter(); lp3.type = "lowpass"; lp3.frequency.value = 300; osc.connect(lp3).connect(g3).connect(AC.destination);
    src.start(); src2.start(); osc.start(); AG = { g1, g2, g3, osc }; } catch (e) { AC = null; } }
function audioStep() { if (!AC) return; const v = JR.v / VMAX, on = soundOn ? 1 : 0; AG.g1.gain.value = on * (0.04 + 0.22 * Math.min(1, v * 1.5)) * (started ? 1 : 0); AG.g2.gain.value = on * 0.12 * v * v; AG.g3.gain.value = on * 0.025 * Math.min(1, Math.abs(JR.a) / ACC + 0.2) * (JR.v > 0.2 ? 1 : 0.3); AG.osc.frequency.value = 50 + 140 * v; }
function chime() { if (!AC || !soundOn) return; const t = AC.currentTime; for (const [f, dt] of [[659, 0], [523, 0.45]]) { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = f; o.type = "sine"; g.gain.setValueAtTime(0, t + dt); g.gain.linearRampToValueAtTime(0.18, t + dt + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + dt + 1.2); o.connect(g).connect(AC.destination); o.start(t + dt); o.stop(t + dt + 1.3); } }
function speak(txt) { if (!speechOn || !soundOn || !window.speechSynthesis) return; try { const u = new SpeechSynthesisUtterance(txt); u.rate = 0.95; setTimeout(() => speechSynthesis.speak(u), 1100); } catch (e) {} }
// ---------- messages, fades, labels ----------
let arMode = false, labelsOn = true, msgT = 0, msgText = "", vrDirty = true;
const HUD = document.createElement("div"); HUD.style.cssText = "position:fixed;left:14px;top:12px;z-index:2;background:rgba(40,30,18,.78);color:#f6ecd8;padding:10px 14px;border-radius:10px;font:13.5px/1.55 -apple-system,Helvetica,sans-serif;max-width:560px;display:none";
const MSG = document.createElement("div"); MSG.style.cssText = "position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:2;background:rgba(40,30,18,.88);color:#f6ecd8;padding:12px 18px;border-radius:12px;font:15px/1.5 -apple-system,Helvetica,sans-serif;max-width:min(760px,86vw);display:none";
const GUIDE = document.createElement("div"); GUIDE.style.cssText = "position:fixed;right:14px;top:12px;z-index:2;background:rgba(40,30,18,.78);color:#f6ecd8;padding:10px 12px;border-radius:10px;font:13px -apple-system,Helvetica,sans-serif;display:none;flex-direction:column;gap:3px;width:250px;max-height:calc(100vh - 40px);overflow:auto";
const FADE = document.createElement("div"); FADE.style.cssText = "position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .5s;z-index:5"; document.body.append(HUD, MSG, GUIDE, FADE);
const FADE3 = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), new THREE.MeshBasicMaterial({ color: 0, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false })); FADE3.renderOrder = 1000; FADE3.visible = false; camera.add(FADE3);
const TOAST = (() => { const c = document.createElement("canvas"); c.width = 1024; c.height = 220; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.193), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, toneMapped: false })); m.position.set(0, -0.3, -1.0); m.renderOrder = 999; m.visible = false; camera.add(m); return { c, t, m }; })();
function toast(text) { const g = TOAST.c.getContext("2d"); g.clearRect(0, 0, 1024, 220); g.fillStyle = "rgba(40,30,18,0.9)"; g.beginPath(); g.roundRect(0, 0, 1024, 220, 26); g.fill(); g.fillStyle = "#f6ecd8"; g.font = "30px -apple-system, Helvetica, sans-serif"; const words = text.replace(/<br>/g, " ").replace(/<[^>]+>/g, "").split(" "); let ln = "", y = 46, n = 0; for (const w of words) { if (g.measureText(ln + w).width > 970) { g.fillText(ln, 26, y); y += 36; ln = ""; if (++n >= 5) { ln += "…"; break; } } ln += w + " "; } g.fillText(ln, 26, y); TOAST.t.needsUpdate = true; }
function say(t, secs = 14) { msgText = t; msgT = secs; MSG.innerHTML = t; MSG.style.display = "block"; vrDirty = true; toast(t); TOAST.m.visible = renderer.xr.isPresenting; }
let fadeT = -1, fadeFn = null; function fadeDo(fn) { fadeFn = fn; fadeT = 0; FADE.style.opacity = 1; FADE3.visible = true; }
function fadeStep(dt) { if (fadeT < 0) return; fadeT += dt; const o = fadeT < 0.35 ? fadeT / 0.35 : fadeT < 0.6 ? 1 : 1 - (fadeT - 0.6) / 0.35; FADE3.material.opacity = clampN(o, 0, 1); if (fadeT >= 0.35 && fadeFn) { fadeFn(); fadeFn = null; FADE.style.opacity = 0; } if (fadeT > 0.95) { fadeT = -1; FADE3.visible = false; } }
const LABELS = [];
function label(text, tag, x, z, yOff) { const c = document.createElement("canvas"); c.width = 512; c.height = 112; const g = c.getContext("2d"); g.fillStyle = "rgba(40,30,18,0.82)"; g.beginPath(); g.roundRect(0, 0, 512, 112, 18); g.fill(); g.fillStyle = "#f6ecd8"; g.font = "600 40px -apple-system, Helvetica, sans-serif"; let s = text; while (g.measureText(s).width > 480 && s.length > 4) s = s.slice(0, -2); g.fillText(s, 18, 50);
  g.font = "28px -apple-system, Helvetica, sans-serif"; g.fillStyle = { known: "#9fe0a8", inferred: "#f0d070", typical: "#a8c8f0" }[tag] || "#ccc"; g.fillText(tag, 18, 92); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, sizeAttenuation: false, toneMapped: false, fog: false })); sp.scale.set(0.11, 0.024, 1); sp.renderOrder = 50; sp.visible = false; LABELS.push({ sp, x, z, yOff }); anchor(sp, x, 0, z); worldMats(sp); return sp; }
for (const t of TOWNS) label(t.name, t.tag, t.x, t.z, t.name === "Giza" ? 175 : t.far ? 130 : 45);
{ const G = TOWNS.find(t => t.name === "Giza"), S = 230.3, mx = S / 2 + 38, ca = -0.245, x1 = mx + 26 + Math.cos(ca) * 810, z1 = Math.sin(ca) * 810;
  for (const [n, tag, x, z, y] of [["The mortuary temple", "known", mx, 0, 25], ["The queens' pyramids", "known", S / 2 + 72, 15, 50], ["Mastabas of Khufu's family", "known", S / 2 + 180, -10, 22], ["Officials' mastabas", "known", -S / 2 - 160, 0, 20], ["The causeway", "known", mx + 26 + Math.cos(ca) * 400, Math.sin(ca) * 400, 20],
    ["The valley temple and harbour", "known", x1 + 60, z1, 20], ["Khufu's palace", "inferred", x1 + 150, z1 + 230, 22], ["The quarry", "known", 130, S / 2 + 220, 15], ["The rock that will be the Sphinx", "inferred", 420, 340, 30], ["The workers' town", "inferred", 1030, 1030, 15]]) label(n, tag, G.x + x, G.z + z, y); }
// ---------- the signs: next station in orange lights; the route map ----------
const hm = h => `${String(Math.floor(h) % 24).padStart(2, "0")}:${String(Math.floor(h % 1 * 60)).padStart(2, "0")}`;
function etaMin() { const st = nextStation(), d = st.s - JR.s; return d / Math.max(10, Math.min(VMAX, Math.max(JR.v, 40))) / 60; }
function drawSign() { const g = SIGNC.getContext("2d"), W = 1024, H = 192; g.fillStyle = "#120a04"; g.fillRect(0, 0, W, H); g.fillStyle = "#ff9a1e"; g.shadowColor = "#ff7a00"; g.shadowBlur = 12; g.font = "bold 64px Menlo, monospace";
  const st = nextStation(), here = JR.v === 0 && JR.stopped && Math.abs(prevStation().s - JR.s) < 50; g.fillText(here ? `${prevStation().name}`.toUpperCase().slice(0, 22) : `NEXT: ${st.name}`.toUpperCase().slice(0, 22), 24, 80);
  g.font = "bold 44px Menlo, monospace"; g.fillText(`${hm(hour)}  ${String(Math.round(JR.v * 3.6)).padStart(3, " ")} KM/H  ${here ? "" : Math.round((st.s - JR.s) / 1000) + " KM"}`, 24, 156); g.shadowBlur = 0; signT.needsUpdate = true; }
function drawMap() { const g = MAPC.getContext("2d"), W = 1024, H = 640; g.fillStyle = "#e8dcc0"; g.fillRect(0, 0, W, H); const x0 = LL(0, 29.6)[0], x1 = LL(0, 47.2)[0], z0 = LL(37.2, 0)[1], z1 = LL(29.0, 0)[1], sx = x => 20 + (x - x0) / (x1 - x0) * (W - 40), sz = z => 20 + (z - z0) / (z1 - z0) * (H - 120);
  g.fillStyle = "#a8c8d4"; for (const P of [MED, GULF]) { g.beginPath(); P.P.forEach(([x, z], i) => i ? g.lineTo(sx(x), sz(z)) : g.moveTo(sx(x), sz(z))); g.closePath(); g.fill(); }
  g.strokeStyle = "#6a9ab0"; g.lineWidth = 3; for (const [, R] of RIVERS) { g.beginPath(); R.P.forEach(([x, z], i) => i ? g.lineTo(sx(x), sz(z)) : g.moveTo(sx(x), sz(z))); g.stroke(); }
  g.strokeStyle = "#7a2e1e"; g.lineWidth = 5; g.beginPath(); for (let i = 0; i <= ROUTE.n; i += 40) i ? g.lineTo(sx(ROUTE.X[i]), sz(ROUTE.Z[i])) : g.moveTo(sx(ROUTE.X[i]), sz(ROUTE.Z[i])); g.stroke();
  g.font = "600 19px Georgia, serif"; for (const s of ROUTE.stations) { const x = sx(ROUTE.X[s.i]), z = sz(ROUTE.Z[s.i]); g.fillStyle = "#3a2a1a"; g.beginPath(); g.arc(x, z, 5, 0, 6.283); g.fill(); g.fillText(s.name.replace("the ", ""), x + 7, z - 6); }
  const R = routeAt(JR.s); g.fillStyle = "#d8322a"; g.beginPath(); g.arc(sx(R.x), sz(R.z), 10, 0, 6.283); g.fill(); g.fillStyle = "#3a2a1a"; g.font = "600 28px Georgia, serif"; g.fillText("Uruk to Giza, about 2560 BC", 24, H - 62); g.font = "22px Georgia, serif";
  g.fillText(`${hm(hour)} · ${Math.round(JR.v * 3.6)} km/h · next ${nextStation().name} · ${Math.round((ROUTE.L - JR.s) / 1000)} km to Giza`, 24, H - 26); mapT.needsUpdate = true; }
// ---------- controls: the left wrist menu (point with the right hand), keys and buttons on a screen ----------
const RATES = [1, 10, 60, 300];
function act(id) { if (!started) start();
  if (id === "next") { const st = nextStation(); if (st && st.s > JR.s + 30) jumpTo(st); } else if (id === "prev") { const p = ROUTE.stations.filter(st => st.s < JR.s - 400).pop() || ROUTE.stations[0]; jumpTo(p, false); }
  else if (id === "rate") { JR.rate = RATES[(RATES.indexOf(JR.rate) + 1) % RATES.length]; say(`Time ×${JR.rate}${JR.rate > 1 ? ": the train runs and brakes just the same, faster" : ""}.`, 4); }
  else if (id === "hold") { JR.hold = !JR.hold; say(JR.hold ? "The train will stop and wait." : "On we go.", 3); if (!JR.hold) JR.dwell = Math.min(JR.dwell, 3); }
  else if (id === "about") { const z = zoneOf(routeAt(JR.s).x, routeAt(JR.s).z), nt = nearTownNote(); say(nt ? `<b>${nt.name}</b> · ${NOTES[nt.name] || ""}` : REGION_NOTE[z], 24); }
  else if (id === "labels") { labelsOn = !labelsOn; say(labelsOn ? "Labels on" : "Labels off", 2); } else if (id === "sound") { soundOn = !soundOn; say(soundOn ? "Sound on" : "Sound off", 2); } else if (id === "speech") { speechOn = !speechOn; say(speechOn ? "Announcements on" : "Announcements off", 2); }
  drawPanel(); }
function nearTownNote() { const R = routeAt(JR.s); let best = null, bd = 9000; for (const t of TOWNS) { if (!NOTES[t.name]) continue; const d = Math.hypot(t.x - R.x, t.z - R.z); if (d < bd) { bd = d; best = t; } } return best; }
const PANEL = (() => { const c = document.createElement("canvas"); c.width = 900; c.height = 560; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const me = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24 * 560 / 900), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthTest: false })); me.renderOrder = 60; return { c, t, me }; })();
let BTN = [], HOVER = null, flash = null;
function items() { return [["next", "▶▶ Next station"], ["prev", "◀◀ Previous station"], ["rate", `Time ×${JR.rate}`], ["hold", JR.hold ? "▶ Go on" : "■ Stop here"], ["about", "About this place"], ["labels", labelsOn ? "Labels: on" : "Labels: off"], ["sound", soundOn ? "Sound: on" : "Sound: off"], ["speech", speechOn ? "Announcements: on" : "Announcements: off"]]; }
function drawPanel() { const g = PANEL.c.getContext("2d"), W = 900, H = 560; g.clearRect(0, 0, W, H); g.fillStyle = "rgba(40,30,18,.92)"; g.beginPath(); g.roundRect(0, 0, W, H, 20); g.fill(); BTN = [];
  const st = nextStation(); g.fillStyle = "#ffcf7a"; g.font = "700 34px -apple-system, Helvetica, sans-serif"; g.fillText(`${hm(hour)} · ${Math.round(JR.v * 3.6)} km/h`, 22, 46); g.fillStyle = "#f6ecd8"; g.font = "26px -apple-system, Helvetica, sans-serif";
  g.fillText(JR.v === 0 && JR.stopped ? `At ${prevStation().name}` : `Next: ${st.name}, ${Math.round((st.s - JR.s) / 1000)} km (${Math.max(1, Math.round(etaMin()))} min)`, 22, 86); g.fillText(`${Math.round((ROUTE.L - JR.s) / 1000)} km to Giza`, 22, 120);
  items().forEach(([id, n], i) => { const x = 16 + (i % 2) * 438, y = 146 + Math.floor(i / 2) * 100; BTN.push({ id, x, y, w: 426, h: 88 }); g.fillStyle = flash === id ? "#ffcf7a" : HOVER === id ? "#5a4630" : "#3a2c1c"; g.beginPath(); g.roundRect(x, y, 426, 88, 14); g.fill(); g.fillStyle = flash === id ? "#111" : "#f6ecd8"; g.font = "600 32px -apple-system, Helvetica, sans-serif"; g.fillText(n, x + 22, y + 56); });
  PANEL.t.needsUpdate = true; }
function pressBtn(id) { flash = id; setTimeout(() => { flash = null; drawPanel(); }, 250); act(id); }
const keys = {}; let yaw = 0, pitch = -0.04, drag = null; const P_ = { x: -0.95, z: 2 };
addEventListener("keydown", e => { keys[e.code] = true; if (!started) start(); const k = { KeyN: "next", KeyP: "prev", KeyT: "rate", Space: "hold", KeyI: "about", KeyL: "labels", KeyM: "sound" }[e.code]; if (k) { e.preventDefault(); act(k); } });
addEventListener("keyup", e => keys[e.code] = false);
renderer.domElement.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY }; if (!started) start(); }); addEventListener("pointerup", () => drag = null);
addEventListener("pointermove", e => { if (!drag) return; yaw -= (e.clientX - drag.x) * 0.004; pitch = clampN(pitch - (e.clientY - drag.y) * 0.004, -1.4, 1.4); drag.x = e.clientX; drag.y = e.clientY; });
function drawGuide() { GUIDE.innerHTML = "<b>The journey</b>" + items().map(([id, n]) => `<button data-b="${id}" style="all:unset;cursor:pointer;padding:3px 8px;border-radius:6px;background:rgba(255,255,255,.08)">${n}</button>`).join("") + "<b style='margin-top:6px'>Stations</b>" + ROUTE.stations.map((st, i) => `<button data-st="${i}" style="all:unset;cursor:pointer;padding:2px 8px;border-radius:6px;${st === prevStation() ? "background:rgba(255,207,122,.25)" : ""}">${st.name}</button>`).join("");
  GUIDE.querySelectorAll("[data-b]").forEach(b => b.onclick = e => { e.stopPropagation(); act(b.dataset.b); drawGuide(); }); GUIDE.querySelectorAll("[data-st]").forEach(b => b.onclick = e => { e.stopPropagation(); jumpTo(ROUTE.stations[+b.dataset.st], +b.dataset.st > 0); }); GUIDE.onpointerdown = e => e.stopPropagation(); }
const intro = document.getElementById("intro");
function start() { if (started) return; started = true; intro?.classList.add("gone"); audioStart(); drawPanel(); drawGuide(); if (!renderer.xr.isPresenting) { HUD.style.display = "block"; GUIDE.style.display = "flex"; }
  say(`About 2560 BC, a spring morning. You are aboard a modern train that no one in this world can see, standing at an invisible platform in Uruk. The doors close in a moment; next station Shuruppak. ${renderer.xr.isPresenting ? "The menu is on your left wrist." : "N next station · T time speed · space stop · I about this place."}`, 14); JR.dwell = 12; }
intro?.addEventListener("click", start);
// ---------- headsets ----------
const HANDS = [0, 1].map(i => { const grip = renderer.xr.getControllerGrip(i); rig.add(grip); grip.addEventListener("connected", e => { if (e.data.handedness === "left") { PANEL.me.position.set(0, 0.07, 0.05); PANEL.me.rotation.set(-1.0, 0, 0); grip.add(PANEL.me); drawPanel(); } }); return grip; });
const CTRL = [0, 1].map(i => { const c = renderer.xr.getController(i); rig.add(c); c.addEventListener("connected", e => c.userData.hand = e.data.handedness); c.addEventListener("selectstart", () => { if (c.userData.hand === "right" && HOVER) pressBtn(HOVER); }); const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(0, 0, 0), V3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xffe8b0 })); ln.visible = false; c.add(ln); c.userData.line = ln; return c; });
const _wray = new THREE.Raycaster(), _rm = new THREE.Matrix4();
function pointer() { if (!renderer.xr.isPresenting) return; const c = CTRL.find(c => c.userData.hand === "right"); if (!c) return; _rm.identity().extractRotation(c.matrixWorld); _wray.ray.origin.setFromMatrixPosition(c.matrixWorld); _wray.ray.direction.set(0, 0, -1).applyMatrix4(_rm);
  const h = PANEL.me.parent ? _wray.intersectObject(PANEL.me, false)[0] : null; c.userData.line.visible = !!h; let id = null; if (h && h.uv) { const x = h.uv.x * PANEL.c.width, y = (1 - h.uv.y) * PANEL.c.height, B = BTN.find(B => x >= B.x && x <= B.x + B.w && y >= B.y && y <= B.y + B.h); id = B ? B.id : null; c.userData.line.scale.z = h.distance; } if (id !== HOVER) { HOVER = id; drawPanel(); } }
async function enterXR(mode) { const s = await navigator.xr.requestSession(mode, { optionalFeatures: mode === "immersive-ar" ? ["local-floor", "plane-detection"] : ["local-floor"] }); renderer.xr.setReferenceSpaceType("local-floor"); renderer.xr.setFoveation(1.0); arMode = mode === "immersive-ar";
  await renderer.xr.setSession(s); camera.position.set(0, 0, 0); CAR.visible = !arMode; setWorldStencil(arMode); worldMats(WORLD); HUD.style.display = GUIDE.style.display = "none"; start(); TOAST.m.visible = true;
  s.addEventListener("end", () => { arMode = false; CAR.visible = true; setWorldStencil(false); camera.position.set(0, 1.6, 0); rig.rotation.set(0, 0, 0); HUD.style.display = "block"; GUIDE.style.display = "flex"; }); }
const VRB = document.getElementById("vr"), ARB = document.createElement("button"); ARB.textContent = "Enter mixed reality: your room is the train"; ARB.style.cssText = "display:none;position:fixed;right:18px;bottom:70px;z-index:6;padding:12px 20px;font:600 15px -apple-system,sans-serif;border:0;border-radius:10px;background:#7a4a1e;color:#fff;cursor:pointer"; document.body.appendChild(ARB);
if (navigator.xr) { navigator.xr.isSessionSupported("immersive-vr").then(ok => { if (!ok || !VRB) return; VRB.textContent = "Enter VR: the train car"; VRB.style.display = "block"; VRB.onclick = () => enterXR("immersive-vr"); }).catch(() => {}); navigator.xr.isSessionSupported("immersive-ar").then(ok => { if (!ok) return; ARB.style.display = "block"; ARB.onclick = () => enterXR("immersive-ar"); }).catch(() => {}); }
// ---------- the loop ----------
const clock = new THREE.Clock(); let hudT = 0, signT0 = 0, matT = 0, loopErrs = 0, lastZone = "", lastTownSaid = "";
function resetWorld() { for (const [k, g] of TILES) { unanchor(g); g.traverse(o => o.isInstancedMesh && o.dispose()); } TILES.clear(); for (const [, g] of LIFE) { unanchor(g); g.traverse(o => o.isInstancedMesh && o.dispose()); } LIFE.clear(); for (const t of TOWNS) if (t.built) { unanchor(t.built); t.built = null; t.harbour = null; } const R = routeAt(JR.s); buildRivers(R.x, R.z); for (const L of LEVELS) { L.ox = NaN; } updateGround(R.x, R.z, 99); }
{ const R = routeAt(JR.s); recentre(R.x, R.z); updateGround(R.x, R.z, 99); buildRivers(R.x, R.z); worldMats(WORLD); }
renderer.setAnimationLoop(() => { try { frame(); } catch (e) { if (loopErrs++ < 5) console.error(e); renderer.render(scene, camera); } });
function frame() { const dt = Math.min(clock.getDelta(), 0.1), vr = renderer.xr.isPresenting;
  // the train: physics in small steps (time may run fast), the clock
  const simDt = dt * JR.rate, n = Math.max(1, Math.ceil(simDt / 0.05)); for (let k = 0; k < n; k++) journeyStep(simDt / n); if (started) { hour += simDt / 3600; if (hour >= 24) hour -= 24; }
  const R = routeAt(JR.s), Ra = routeAt(JR.s + 40), Rb = routeAt(JR.s - 40); if (Math.hypot(R.x - ORIGIN.x, R.z - ORIGIN.z) > 1500) recentre(R.x, R.z);
  const ty = Math.max(R.y, terrainH(R.x, R.z) + 0.3) + 1.1; TRAIN.position.set(R.x - ORIGIN.x, ty, R.z - ORIGIN.z); TRAIN.rotation.set(0, R.h, 0); TRAIN.rotateX(Math.atan2(Ra.y - Rb.y, 80) * 0.5);
  // you: in mixed reality your room rides along, turned so the train runs along its longest wall; in VR and on a screen you stand in the car's aisle
  if (arMode && vr) { rig.position.set(0, 0, 0); rig.rotation.set(0, ROOM.yaw, 0); roomUpdate(); ROOM.g.visible = true; }
  else { ROOM.g.visible = false; let mx = 0, my = 0;
    if (vr) { for (const src of renderer.xr.getSession()?.inputSources || []) { const gp = src.gamepad; if (!gp || src.handedness !== "left") continue; const ax = gp.axes.length >= 4 ? [gp.axes[2], gp.axes[3]] : [gp.axes[0], gp.axes[1]]; if (Math.hypot(ax[0], ax[1]) > 0.2) { mx = ax[0]; my = ax[1]; } } }
    else { camera.rotation.set(pitch, yaw, 0, "YXZ"); if (keys.KeyW || keys.ArrowUp) my -= 1; if (keys.KeyS || keys.ArrowDown) my += 1; if (keys.KeyD) mx += 1; if (keys.KeyA) mx -= 1; if (keys.ArrowLeft) yaw += 1.6 * dt; if (keys.ArrowRight) yaw -= 1.6 * dt; }
    if (mx || my) { const q = camera.quaternion, f = V3(0, 0, -1).applyQuaternion(q).setY(0).normalize(), s = V3(1, 0, 0).applyQuaternion(q).setY(0).normalize(); P_.x = clampN(P_.x + (f.x * -my + s.x * mx) * 1.2 * dt, VR_WALK[0] - 0.9, VR_WALK[1] + 0.9); P_.z = clampN(P_.z + (f.z * -my + s.z * mx) * 1.2 * dt, VR_WALK[2], VR_WALK[3]); }
    rig.position.set(P_.x, 0, P_.z); rig.rotation.set(0, 0, 0); }
  // the world round the train
  updateGround(R.x, R.z); streamTiles(R.x, R.z); streamLife(R.x, R.z); streamTowns(R.x, R.z); if (Math.hypot(R.x - ribbonAt.x, R.z - ribbonAt.z) > 6000) buildRivers(R.x, R.z);
  if ((matT -= dt) <= 0) { matT = 1.5; worldMats(WORLD); }
  // the sun, the sky
  const lat = LAT0 - R.z / KZ, S = sunDir(hour, lat), el = S.el, dayL = clampN(Math.sin(el) * 4 + 0.35, 0, 1), dusk = clampN(1 - Math.abs(Math.sin(el)) * 5, 0, 1) * (el > -0.2 ? 1 : 0);
  sun.position.copy(TRAIN.position).addScaledVector(S.v, 800); sun.target.position.copy(TRAIN.position); sun.intensity = 2.9 * clampN(Math.sin(el) * 3, 0, 1); sun.color.setRGB(1, 0.92 - 0.3 * dusk, 0.8 - 0.45 * dusk); hemi.intensity = 0.1 + 1.0 * dayL;
  const upC = new THREE.Color(0.30, 0.50, 0.82).multiplyScalar(0.03 + 0.97 * dayL), hor = new THREE.Color(0.86, 0.84, 0.78).multiplyScalar(0.04 + 0.96 * dayL).lerp(new THREE.Color(0.95, 0.55, 0.30), dusk * 0.6);
  skyMat.uniforms.up.value.copy(upC); skyMat.uniforms.hor.value.copy(hor); skyMat.uniforms.sd.value.copy(S.v); skyMat.uniforms.tm.value = hour * 3600; scene.fog.color.copy(hor); sky.position.copy(TRAIN.position);
  sunDisc.position.copy(TRAIN.position).addScaledVector(S.v, 45000); sunDisc.lookAt(TRAIN.position); sunDisc.visible = el > -0.03; water.position.set(TRAIN.position.x, WATER, TRAIN.position.z); seaMat.normalMap.offset.x = (hour * 3600 * 0.00002) % 1; riverMat.normalMap.offset.y = -(hour * 3600 * 0.0004) % 1;
  // labels near the line
  for (const L of LABELS) { const d = Math.hypot(L.x - R.x, L.z - R.z); L.sp.visible = labelsOn && d < 9000 && d > 150; if (L.sp.visible) L.sp.position.y = terrainH(L.x, L.z) + L.yOff; }
  // the guide: a note on each new region, and as each named place comes near
  const zn = zoneOf(R.x, R.z); if (started && zn !== lastZone && msgT <= 0) { lastZone = zn; say(REGION_NOTE[zn], 16); }
  const nt = nearTownNote(); if (started && nt && nt.name !== lastTownSaid && Math.hypot(nt.x - R.x, nt.z - R.z) < 5000 && !ROUTE.stations.some(st => st.name === nt.name)) { lastTownSaid = nt.name; say(`<b>${nt.name}</b> · ${NOTES[nt.name]}`, 16); }
  msgT -= dt; if (msgT <= 0 && MSG.style.display !== "none") { MSG.style.display = "none"; TOAST.m.visible = false; msgText = ""; }
  fadeStep(dt); pointer(); audioStep();
  if ((signT0 -= dt) <= 0) { signT0 = 0.5; drawSign(); drawMap(); if (vr) drawPanel(); }
  if ((hudT -= dt) <= 0) { hudT = 0.4; if (!vr && started) { const st = nextStation(); HUD.innerHTML = `<b>Uruk to Giza, about 2560 BC</b> · ${hm(hour)}${JR.rate > 1 ? ` (time ×${JR.rate})` : ""}<br>${JR.v < 0.1 ? (JR.stopped ? "standing at <b>" + prevStation().name + "</b>" : "stopped") : Math.round(JR.v * 3.6) + " km/h" + (JR.a > 0.05 ? ", accelerating" : JR.a < -0.05 ? ", braking" : "")} · next <b>${st.name}</b> in ${Math.round((st.s - JR.s) / 1000)} km · ${Math.round((ROUTE.L - JR.s) / 1000)} km to Giza<br><span style="color:#d8c8a8">${REGION_NOTE[zn].split(":")[0]}</span><br><span style="color:#c8b898;font-size:12.5px">drag to look · WASD walk the aisle · N next station · P previous · T time speed · space stop / go · I about here · L labels · M sound</span>`; } }
  renderer.render(scene, camera); }
