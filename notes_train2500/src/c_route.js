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
