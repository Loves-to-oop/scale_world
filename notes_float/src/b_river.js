
// ---------- the river: nodes every 8 m along its centre line ----------
// Meanders follow a sine-generated curve (Langbein and Leopold): the heading swings back and forth around the valley's direction, with a wavelength of
// about 11 channel widths. The valley wanders slowly but keeps a general direction, so the river never doubles back on itself. Widths grow downstream
// and jump where tributaries come in; the water surface falls gently, and steps down at dams.
const DS = 8, NODES = [], RNG = mulberry(SEED * 977 + 3);
const RIVER_NAMES = ["Kessick", "Wenona", "Tallowash", "Minnaqua", "Sable Fork", "Okaw Creek", "Cattail", "Quillan", "Arrowmouth", "Tamsen", "Big Wapello", "Mesquakie Fork"];
const T1 = ["Oak", "Cedar", "Willow", "Maple", "Elm", "Pine", "Fox", "Mill", "Stone", "Clear", "Spring", "Ash", "Birch", "Hickory", "Walnut", "Prairie", "Bluff", "Ferry", "Grand", "New", "Mound", "Iron", "Red", "Black", "White", "Shady", "Pleasant", "Fair", "Sugar", "Plum", "Turkey", "Beaver", "Otter", "Kings", "Harmon", "Lyle"];
const T2 = ["ville", "ton", "burg", "field", "port", "ford", "dale", "wood", " Grove", " Springs", " Landing", " Ferry", " Bend", " City", " Mills", " Point", " Rapids", " Hill", " Junction", " Center"];
const townName = () => { const a = T1[Math.floor(RNG() * T1.length)], b = T2[Math.floor(RNG() * T2.length)]; return a + b; };
const GEN = { s: 0, x: 0, z: 0, valley: 0, phi: RNG() * 6, w: 22, wl: 160, name: RIVER_NAMES[Math.floor(RNG() * 6)], dropAhead: [] };
// regions of country along the river: what grows on the banks
const REGIONS = [], REG_KINDS = ["oakhickory", "bottomland", "farm", "pine", "birch", "prairie", "bluffs", "farm", "bottomland", "swamp"];
const REG_INFO = { oakhickory: "Oak-hickory forest", bottomland: "Bottomland forest: cottonwood, sycamore, silver maple", farm: "Farm country: corn and soybeans, with tree lines", pine: "Pine forest", birch: "Birch, aspen and spruce", prairie: "Restored prairie and oak savanna", bluffs: "Limestone bluffs", swamp: "Cypress swamp" };
function regionAt(s) { for (let i = REGIONS.length - 1; i >= 0; i--) if (s >= REGIONS[i].s0) return REGIONS[i]; return REGIONS[0]; }
// features along the river, in order: towns, cities, bridges, dams, confluences, islands, power lines, fallen trees, mile markers, farms, cabins
const FEATS = [], NEXT = { town: 1800, bridge: 900, hwy: 6000, dam: 7000, conf: 5000, island: 2500, power: 3000, strainer: 300, mile: 1609, farm: 400, cabin: 700, region: 0, heron: 200 };
const busy = (s, r) => FEATS.some(f => (f.type === "town" || f.type === "city" || f.type === "dam" || f.type === "bridge" || f.type === "hwy" || f.type === "conf") && Math.abs(f.s - s) < r + (f.len || 0) / 2);
function schedule(s) { const w = GEN.w, r = RNG;
  if (s >= NEXT.region) { const k = REG_KINDS[Math.floor(r() * REG_KINDS.length)], kind = k === "swamp" && w < 150 ? "bottomland" : k; REGIONS.push({ s0: s, kind }); NEXT.region = s + 3000 + r() * 6000; }
  if (s >= NEXT.town) { const city = w > 140 && r() < 0.35 && !FEATS.some(f => f.type === "city" && s - f.s < 20000); const len = city ? 2200 : 500 + r() * 500; if (!busy(s, len / 2 + 300)) { FEATS.push({ type: city ? "city" : "town", s, len, side: r() < 0.5 ? 1 : -1, both: city || r() < 0.4, name: townName(), seed: Math.floor(r() * 1e6) }); FEATS.push({ type: "bridge", s: s + (r() - 0.5) * len * 0.3, kind: city ? "girder" : r() < 0.5 ? "truss" : "girder", town: true }); if (city) FEATS.push({ type: "hwy", s: s + len * 0.35 }, { type: "bridge", s: s - len * 0.35, kind: "arch", town: true }); }
    NEXT.town = s + (city ? 6000 : 2400 + r() * 3000); }
  if (s >= NEXT.bridge) { if (!busy(s, 250)) FEATS.push({ type: "bridge", s, kind: r() < 0.55 ? "girder" : r() < 0.6 ? "truss" : "rail" }); NEXT.bridge = s + 1200 + r() * 2200; }
  if (s >= NEXT.hwy) { if (w > 70 && !busy(s, 300)) FEATS.push({ type: "hwy", s }); NEXT.hwy = s + 7000 + r() * 5000; }
  if (s >= NEXT.dam) { if (!busy(s, 600)) { const lock = w >= 110; FEATS.push({ type: "dam", s, lock, drop: lock ? 6 : 2.2, side: r() < 0.5 ? 1 : -1, name: lock ? `Lock and Dam No. ${FEATS.filter(f => f.type === "dam" && f.lock).length + 1}` : `${townName()} Dam` }); GEN.dropAhead.push({ s, drop: lock ? 6 : 2.2 }); } NEXT.dam = s + (w >= 110 ? 20000 + r() * 10000 : 9000 + r() * 7000); }
  if (s >= NEXT.conf) { if (w < 320 && !busy(s, 350)) { const big = r() < 0.3, wt = w * (big ? 1.3 : 0.4 + r() * 0.45); FEATS.push({ type: "conf", s, side: r() < 0.5 ? 1 : -1, wt, ang: 0.7 + r() * 0.6, name: big ? RIVER_NAMES[Math.floor(r() * RIVER_NAMES.length)] : RIVER_NAMES[Math.floor(r() * RIVER_NAMES.length)] + (r() < 0.6 ? " Creek" : " River"), big }); } NEXT.conf = s + 3500 + r() * 3000; }
  if (s >= NEXT.island) { if (w > 45 && !busy(s, 400)) { const L = clampN(w * (3 + r() * 3), 120, 700); FEATS.push({ type: "island", s, len: L, off: (r() < 0.5 ? -1 : 1) * w * (0.12 + r() * 0.1), wid: w * (0.18 + r() * 0.12) }); } NEXT.island = s + 1500 + r() * 2500; }
  if (s >= NEXT.power) { if (!busy(s, 150)) FEATS.push({ type: "power", s, ang: (r() - 0.5) * 0.6 }); NEXT.power = s + 5000 + r() * 5000; }
  if (s >= NEXT.strainer) { if (w < 70) FEATS.push({ type: "strainer", s, side: r() < 0.5 ? 1 : -1, len: 6 + r() * 10, ang: 0.3 + r() * 0.9 }); NEXT.strainer = s + 250 + r() * 600; }
  if (s >= NEXT.mile) { if (w >= 100) FEATS.push({ type: "mile", s, n: Math.round(s / 1609.34), side: r() < 0.5 ? 1 : -1 }); NEXT.mile = s + 1609.34; }
  if (s >= NEXT.farm) { if (regionAt(s).kind === "farm" || regionAt(s).kind === "prairie") FEATS.push({ type: "farm", s, side: r() < 0.5 ? 1 : -1, dist: 90 + r() * 220, seed: Math.floor(r() * 1e6) }); NEXT.farm = s + 500 + r() * 900; }
  if (s >= NEXT.cabin) { if (!busy(s, 200)) FEATS.push({ type: "cabin", s, side: r() < 0.5 ? 1 : -1, seed: Math.floor(r() * 1e6) }); NEXT.cabin = s + 900 + r() * 1800; }
  if (s >= NEXT.heron) { FEATS.push({ type: "heron", s, side: r() < 0.5 ? 1 : -1 }); NEXT.heron = s + 250 + r() * 700; } }
// spatial hash of nodes (and tributary nodes) for "where is the nearest river?"
const HASH = new Map(), HC = 48, hkey = (i, j) => i * 73856093 ^ j * 19349663;
const CHASH = new Map(), CHC = 256; let hashN = 0;
function hashAdd(n) { const k = hkey(Math.floor(n.x / HC), Math.floor(n.z / HC)); let a = HASH.get(k); if (!a) HASH.set(k, a = []); a.push(n); if (hashN++ % 4 === 0) { const kc = hkey(Math.floor(n.x / CHC), Math.floor(n.z / CHC)); let c = CHASH.get(kc); if (!c) CHASH.set(kc, c = []); c.push(n); } }
// grow the river by one node
function growNode() { const g = GEN, r = RNG, s = g.s;
  schedule(s);
  // width: grows slowly, jumps after confluences (over 300 m)
  for (const f of FEATS) if (f.type === "conf" && !f.done && s >= f.s) { f.w0 = g.w; f.w1 = Math.min(420, Math.sqrt(g.w * g.w + f.wt * f.wt) * 1.04); f.done = true; if (f.big) { f.oldName = g.name; g.name = f.name.replace(/ (Creek|River)$/, ""); } }
  let w = g.w < 400 ? g.w * (1 + DS * 0.000006) : g.w; for (const f of FEATS) if (f.type === "conf" && f.done && s - f.s < 300 && s >= f.s) w = lerpN(f.w0, f.w1, smooth(0, 300, s - f.s)); g.w = w;
  // the sine-generated meander: wavelength ~11 widths, amplitude wandering between nearly straight and strongly meandering
  const lam = 11 * w * (0.85 + 0.3 * vnoise(s / 3000, 1.7)), thMax = clampN(0.75 + 0.55 * vnoise(s / 5000, 9.1) + (regionAt(s).kind === "bluffs" ? -0.35 : 0), 0.15, 1.35);
  g.phi += DS * 2 * Math.PI / lam; g.valley = clampN(g.valley + DS * 0.00009 * vnoise(s / 4000, 3.3) * 3, -0.9, 0.9);
  const psi = g.valley + thMax * Math.sin(g.phi), tx = Math.sin(psi), tz = Math.cos(psi);
  const prev = NODES[NODES.length - 1]; g.x += tx * DS; g.z += tz * DS;
  // water level: gentle fall (steeper for small rivers), dam steps, slack water above dams; current faster in narrow water, slow in pools above dams
  const slope = clampN(0.0009 - w * 0.0000022, 0.00012, 0.0009); g.wl -= slope * DS; for (const d of g.dropAhead) if (!d.done && s >= d.s) { g.wl -= d.drop; d.done = true; }
  let v = clampN(0.55 + w * 0.0018, 0.5, 1.25); const pool = FEATS.find(f => f.type === "dam" && f.s > s && f.s - s < 2500); if (pool) v *= lerpN(1, 0.35, smooth(2500, 300, pool.s - s));
  const riffle = w < 60 ? Math.max(0, vnoise(s / 220, 4.4) - 0.55) * 2.2 : 0; v += riffle * 0.6;
  const n = { i: NODES.length, s, x: g.x, z: g.z, tx, tz, w, wl: g.wl, v, depth: clampN(0.8 + w * 0.025, 0.8, 9) * (1 - riffle * 0.5), kap: prev ? (psi - prev.psi) / DS : 0, psi, name: g.name, riffle };
  NODES.push(n); hashAdd(n); g.s += DS; }
// tributaries: a short length of the other river coming in from the side, so you see it join
const TRIBS = [];
function makeTrib(f) { const c = nodeAt(f.s), side = f.side, a = Math.atan2(c.tx, c.tz) - side * (Math.PI - f.ang), L = 1400, nodes = []; let x = c.x + (-c.tz * side) * c.w * 0.4, z = c.z + (c.tx * side) * c.w * 0.4, ph = RNG() * 6;
  for (let d = 0; d <= L; d += DS) { const psi = a + 0.6 * Math.sin(ph + d * 2 * Math.PI / (11 * f.wt)), tx = Math.sin(psi), tz = Math.cos(psi); const n = { s: c.s, x, z, tx: -tx, tz: -tz, w: f.wt, wl: c.wl + d * 0.0006, v: 0.6, depth: clampN(0.8 + f.wt * 0.025, 0.8, 8), kap: 0, psi, trib: f, name: f.name }; nodes.push(n); hashAdd(n); x += tx * DS; z += tz * DS; }
  TRIBS.push({ f, nodes }); f.trib = nodes; }
const nodeAt = s => { while (NODES.length * DS < s + 50) growNode(); return NODES[clampN(Math.round(s / DS), 0, NODES.length - 1)]; };
function ensureRiver(s) { while (GEN.s < s) growNode(); for (const f of FEATS) if (f.type === "conf" && !f.trib && f.s < GEN.s - 200) makeTrib(f); }
// the nearest river to a point: the node, the distance from its centre line, which side (+ is the right bank going downstream), how far along
function riverAt(x, z, rad = 3) { const ci = Math.floor(x / HC), cj = Math.floor(z / HC); let best = null, bd = 1e18;
  for (let di = -rad; di <= rad; di++) for (let dj = -rad; dj <= rad; dj++) { const a = HASH.get(hkey(ci + di, cj + dj)); if (!a) continue; for (const n of a) { const dx = x - n.x, dz = z - n.z, d2 = Math.sqrt(dx * dx + dz * dz) - n.w * 0.5; if (d2 < bd) { bd = d2; best = n; } } }
  if (!best) { const ci2 = Math.floor(x / CHC), cj2 = Math.floor(z / CHC); for (let di = -4; di <= 4; di++) for (let dj = -4; dj <= 4; dj++) { const a = CHASH.get(hkey(ci2 + di, cj2 + dj)); if (!a) continue; for (const n of a) { const d2 = Math.hypot(x - n.x, z - n.z) - n.w * 0.5; if (d2 < bd) { bd = d2; best = n; } } } }
  if (!best) return null; const dx = x - best.x, dz = z - best.z, lat = dx * -best.tz + dz * best.tx, along = dx * best.tx + dz * best.tz; return { n: best, lat, along, dist: Math.abs(lat) + Math.max(0, Math.abs(along) - DS) }; }
const featsNear = (type, s, r) => FEATS.filter(f => f.type === type && Math.abs(f.s - s) < r);
// forget what is far behind: old nodes, features and hash cells (keeps memory flat on a long trip)
function pruneBehind(s) { const cut = s - 2500; for (let i = FEATS.length - 1; i >= 0; i--) if (FEATS[i].s + (FEATS[i].len || 0) < cut && FEATS[i].type !== "dam" && FEATS[i].type !== "conf") FEATS.splice(i, 1);
  for (const H of [HASH, CHASH]) for (const [k, a] of H) { const b = a.filter(n => n.s > cut - 1500 || (n.trib && n.trib.s > cut - 1500)); if (b.length) H.set(k, b); else H.delete(k); }
  for (let i = TRIBS.length - 1; i >= 0; i--) if (TRIBS[i].f.s < cut - 1500) TRIBS.splice(i, 1); }
