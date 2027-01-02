// boston_people.js -- the people of Boston on the Lord's Day, 17 January 1706 (6 January 1705/6): households walking from their own doors to
// meeting and home again, by the 1706 streets (boston1706.js), at the hours of the two meetings. Built into boston1706.html after boston1706.js.
//
// Who and when (boston1706_data/people/DRESS_1706.md; each point there is marked known, inferred or typical):
// - Two public meetings: the bell about nine, the forenoon meeting about 9:30 to noon, dinner at home, the afternoon meeting about 1:30 to 4, ending
//   near sunset. No clock times are recorded for 1706; these follow Earle and the length of the day [inferred].
// - Each household goes to its nearest Congregational meeting (First, the Mathers' North, the South, Brattle Street) or, a few, to the Queen's
//   Chapel, the Quakers or the Baptists. Men walk ahead, women and children behind. The law of 1692 forbade walking the streets without need, so
//   between the meetings the streets are all but empty: servants and enslaved people on works of necessity (water from the pump, a doorstep
//   swept), tithingmen with the black two-foot staff tipped with brass (Province Laws 1693-94), a ship-keeper on a wharf.
// - Josiah Franklin carries his son Benjamin, born that morning, across the street to the South meetinghouse, where Samuel Willard baptized him
//   "On the 6th of January, 1706" (Old South record). The father held the child at the font and the mother stayed in childbed (Sewall's own
//   practice); the afternoon is the likelier time (Sewall's notes of Old South baptisms), but it is not recorded [inferred].
// - Dress: the Boston advertisements of 1704-07 (grey, mixt grey and white homespun, sad colour, black; black felt hats, grey yarn stockings,
//   leather breeches, watch coats, mittens), portraits, and Sewall on wigs (Willard, Pemberton and Sewall wore their own hair; Belcher's first wig
//   came a week later). The colour shares are those of the dossier's table 4.1.
//
// The nearest people (up to 22, 10 on the headset) are MakeHuman bodies (CC0) dressed in Blender (boston1706_data/people/src), moving with motion
// capture of modern people (Carnegie Mellon University) shared with London (london_data/people/clips.glb); everyone further off is a simple
// figure in the same colours. The households, their houses and their numbers are typical, not known: the town had some 7,500 people.

const BP = { ready: false, protos: {}, free: {}, clips: {}, clipSrc: null, byP: new Map(), R: IS_HEADSET ? 14 : 28, MAX: IS_HEADSET ? 5 : 16, FAR: IS_HEADSET ? 140 : 280, FARMAX: IS_HEADSET ? 420 : 1100, HH: [], on: false };
const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];

// ---------- the streets as a network to walk on ----------
const NET = { x: [], z: [], hw: [], adj: [], comp: null, G: new Map() };
function netNode(x, z, hw) { const cx = Math.floor(x / 4), cz = Math.floor(z / 4);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const i of NET.G.get((cx + a) * 100000 + cz + b) || []) if (Math.hypot(NET.x[i] - x, NET.z[i] - z) < 2.5) { NET.hw[i] = Math.max(NET.hw[i], hw); return i; }
  const i = NET.x.length; NET.x.push(x); NET.z.push(z); NET.hw.push(hw); NET.adj.push([]); const k = cx * 100000 + cz; if (!NET.G.has(k)) NET.G.set(k, []); NET.G.get(k).push(i); return i; }
function netLink(a, b) { if (a === b || NET.adj[a].some(e => e[0] === b)) return; const d = Math.hypot(NET.x[a] - NET.x[b], NET.z[a] - NET.z[b]); NET.adj[a].push([b, d]); NET.adj[b].push([a, d]); }
function netNear(x, z, R = 40) { let best = -1, bd = R; const cx = Math.floor(x / 4), cz = Math.floor(z / 4), n = Math.ceil(R / 4);
  for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (const i of NET.G.get((cx + a) * 100000 + cz + b) || []) { if (NET.comp && !NET.comp[i]) continue; const d = Math.hypot(NET.x[i] - x, NET.z[i] - z); if (d < bd) { bd = d; best = i; } } return best; }
function buildNet() {
  for (const S of STREETS) { const hw = SW[S.kind] / 2, P = S.P; let prev = -1;   // points every 6 m or less along each street
    for (let i = 0; i < P.length; i++) { if (i > 0) { const [ax, az] = P[i - 1], [bx, bz] = P[i], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 6); for (let k = 1; k < n; k++) { const j = netNode(ax + (bx - ax) * k / n, az + (bz - az) * k / n, hw); if (prev >= 0) netLink(prev, j); prev = j; } }
      const j = netNode(P[i][0], P[i][1], hw); if (prev >= 0) netLink(prev, j); prev = j; } }
  const N = NET.x.length;   // crossings and streets that end on another: join points closer than 6 m
  for (let i = 0; i < N; i++) { const cx = Math.floor(NET.x[i] / 4), cz = Math.floor(NET.z[i] / 4);
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const j of NET.G.get((cx + a) * 100000 + cz + b) || []) if (j > i && Math.hypot(NET.x[i] - NET.x[j], NET.z[i] - NET.z[j]) < 6) netLink(i, j); }
  for (let i = 0; i < N; i++) if (NET.adj[i].length === 1) { let best = -1, bd = 14; const cx = Math.floor(NET.x[i] / 4), cz = Math.floor(NET.z[i] / 4);   // a dead end close to another street: joined to it
    for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) for (const j of NET.G.get((cx + a) * 100000 + cz + b) || []) { if (j === i || NET.adj[i].some(e => e[0] === j) || NET.adj[i].some(e => NET.adj[e[0]].some(f => f[0] === j))) continue; const d = Math.hypot(NET.x[i] - NET.x[j], NET.z[i] - NET.z[j]); if (d < bd) { bd = d; best = j; } }
    if (best >= 0) netLink(i, best); }
  const comp = new Int32Array(N).fill(-1); let big = -1, bigN = 0;   // only the largest connected part is walked on
  for (let s = 0, c = 0; s < N; s++) if (comp[s] < 0) { const st = [s]; comp[s] = c; let n = 0; while (st.length) { const i = st.pop(); n++; for (const [j] of NET.adj[i]) if (comp[j] < 0) { comp[j] = c; st.push(j); } } if (n > bigN) { bigN = n; big = c; } c++; }
  NET.comp = new Uint8Array(N); for (let i = 0; i < N; i++) NET.comp[i] = comp[i] === big ? 1 : 0; }
function dijkstra(src) { const N = NET.x.length, D = new Float32Array(N).fill(1e9), NX = new Int32Array(N).fill(-1), H = [src]; D[src] = 0;
  const up = k => { while (k > 0) { const p = (k - 1) >> 1; if (D[H[p]] <= D[H[k]]) break; [H[p], H[k]] = [H[k], H[p]]; k = p; } }, down = k => { for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < H.length && D[H[l]] < D[H[m]]) m = l; if (r < H.length && D[H[r]] < D[H[m]]) m = r; if (m === k) break; [H[m], H[k]] = [H[k], H[m]]; k = m; } };
  const done = new Uint8Array(N);
  while (H.length) { const i = H[0], last = H.pop(); if (H.length) { H[0] = last; down(0); } if (done[i]) continue; done[i] = 1;
    for (const [j, d] of NET.adj[i]) { const nd = D[i] + d * (NET.hw[j] < 2.5 ? 1.15 : 1); if (nd < D[j]) { D[j] = nd; NX[j] = i; H.push(j); up(H.length - 1); } } }
  return { D, NX }; }
// a walk as a polyline with heights and running length (the street's middle, moved to one side by the household's own lane)
function polyline(pts, lane) { const n = pts.length, X = new Float32Array(n), Z = new Float32Array(n), Y = new Float32Array(n), C = new Float32Array(n);
  for (let i = 0; i < n; i++) { let [x, z, hw] = pts[i]; if (hw && lane) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; const o = lane * Math.max(0, hw - 1.1); x += -dz / l * o; z += dx / l * o; }
    X[i] = x; Z[i] = z; Y[i] = ground(x, z); C[i] = i ? C[i - 1] + Math.hypot(x - X[i - 1], z - Z[i - 1]) : 0; }
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < n; i++) { x0 = Math.min(x0, X[i]); x1 = Math.max(x1, X[i]); z0 = Math.min(z0, Z[i]); z1 = Math.max(z1, Z[i]); }
  return { X, Z, Y, C, L: C[n - 1], box: [x0, z0, x1, z1] }; }
const _pa = { x: 0, y: 0, z: 0, yaw: 0 };
function polyAt(P, s, side, out = _pa) { const C = P.C, n = C.length; s = clampN(s, 0, P.L); let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (C[m] <= s) lo = m; else hi = m; }
  const t = (s - C[lo]) / Math.max(1e-6, C[hi] - C[lo]), dx = P.X[hi] - P.X[lo], dz = P.Z[hi] - P.Z[lo], l = Math.hypot(dx, dz) || 1;
  out.x = P.X[lo] + dx * t - dz / l * side; out.z = P.Z[lo] + dz * t + dx / l * side; out.y = P.Y[lo] + (P.Y[hi] - P.Y[lo]) * t; out.yaw = Math.atan2(-dx, -dz); return out; }

// ---------- the meetinghouses' doors, and the places before them where people stand until they go in ----------
const DOORS = {};
function inBuilding(x, z) { const p = { x, z }; collide(p, 0.45); return Math.hypot(p.x - x, p.z - z) > 0.01; }
function buildDoors() {
  for (const id in MH) { const M = MH[id]; if (id === "latinschool") continue;
    let list = (M.porches.length ? M.porches : [[1, 0], [-1, 0], [0, 1], [0, -1]]).map(([u, v]) => { const [ox, oz] = at(M.x, M.z, M.yaw, u * (M.L / 2 + (M.porches.length ? 4.2 : 2.2)), v * (M.W / 2 + (M.porches.length ? 4.2 : 2.2))), [ix, iz] = at(M.x, M.z, M.yaw, u * (M.L / 2 + (M.porches.length ? 1.6 : -0.5)), v * (M.W / 2 + (M.porches.length ? 1.6 : -0.5))), s = streetNear(ox, oz, 60); return { ox, oz, ix, iz, sd: s ? s.d : 60 }; });
    if (!M.porches.length) list = [list.sort((a, b) => a.sd - b.sd)[0]];
    DOORS[id] = list.map(d => { const r = rng(Math.round(d.ox * 31 + d.oz * 17)), spots = [];
      for (let k = 0; k < 400 && spots.length < 40; k++) { const a = r() * 6.283, rr = 1.5 + r() * 12, x = d.ox + Math.cos(a) * rr, z = d.oz + Math.sin(a) * rr;
        if (!isLand(x, z) || inBuilding(x, z) || Math.hypot(x - M.x, z - M.z) < Math.max(M.L, M.W) / 2 + 1.5 || spots.some(s => Math.hypot(s[0] - x, s[1] - z) < 2.4)) continue; spots.push([x, z, ground(x, z)]); }
      if (!spots.length) spots.push([d.ox, d.oz, ground(d.ox, d.oz)]);
      const node = netNear(d.ox, d.oz, 60); return { ...d, id, spots, node, iy: ground(d.ix, d.iz), tree: node >= 0 ? dijkstra(node) : null }; }).filter(d => d.tree); } }

// ---------- dress: the palette of DRESS_1706.md 4.1, and who wears what (part 5, types C1-C14) ----------
const PAL = { W1: 0xd3c9af, W2: 0x8f8a80, W3: 0x7b7871, W4: 0x4c4a46, W5: 0x6a5443, S1: 0x4a4133, S2: 0x35302a, D1: 0xa69a80, R1: 0x7b4c36, K1: 0x25221f, K2: 0x1c1b1d, B1: 0x3f5571, B2: 0x28344a,
  C1: 0x9b2b27, C2: 0x9a4734, G1: 0x4f5d3f, O1: 0x7d7451, L1: 0xb3a383, L2: 0xd9d0bb, L3: 0xece8de, L4: 0xa8936e, X1: 0x9aa3b2, H1: 0x1f1d1c, H2: 0x2e2824, F1: 0x221e1b, F2: 0x8a6a48, F3: 0xb89a6c, P1: 0x5c4330, P2: 0xd5c493, P3: 0xe3ddd0, CL: 0x5a2a2a };
const OUTER = {   // the colour of outer garments by group (table 4.1): grey / sad / black / other
  lab: [[0.55, ["W2", "W3", "W1", "W4"]], [0.30, ["S1", "W5", "R1", "S2"]], [0.10, ["K1"]], [0.05, ["B1", "G1"]]],
  mid: [[0.25, ["W3", "W4", "W2", "D1"]], [0.45, ["S1", "S2", "W5"]], [0.20, ["K1"]], [0.10, ["B2", "G1"]]],
  elite: [[0.05, ["W4"]], [0.40, ["S1", "S2", "O1"]], [0.35, ["K2", "K1"]], [0.20, ["B2", "CL", "D1"]]],
  women: [[0.15, ["W3", "W4"]], [0.30, ["S1", "W5"]], [0.35, ["K1"]], [0.20, ["C1", "B1"]]] };
const outer = (r, g) => { let u = r(); for (const [p, a] of OUTER[g]) { if (u < p) return PAL[pick(r, a)]; u -= p; } return PAL.S1; };
const HAIR = [0x3a2a1e, 0x4a3626, 0x5a4230, 0x2a2018, 0x6a4e34, 0x7a6040], HAIR_OLD = [0x8a8680, 0xb8b4ac, 0x6a625a, 0xc8c4bc];
// one person: role (the dossier's type), sex and age; returns the body, the garments in their colours, and the simple figure's colours
function person(r, role, o = {}) {
  const P = { role, parts: {}, old: !!o.old, black: !!o.black, prop: o.prop || null, baby: !!o.baby, v: 1 }, w = P.parts, put = (k, c) => { w[k] = c; };
  const man = ["C1", "C2", "C3", "C4", "C7", "C8", "C9", "C12", "C14"].includes(role), woman = ["C5", "C6", "C10"].includes(role);
  if (man) {
    P.sex = "m"; P.body = P.black ? "m3" : P.old ? "m2" : "m1"; P.s = (1.64 + r() * 0.12) / (P.black ? 1.71 : P.old ? 1.68 : 1.72); if (o.young) P.s *= 0.98;
    const hair = P.black ? 0x16120f : P.old ? pick(r, HAIR_OLD) : pick(r, HAIR), grp = role === "C1" || role === "C2" ? "elite" : role === "C8" || role === "C9" || role === "C12" || role === "C7" ? "lab" : "mid";
    let coat = outer(r, grp); if (role === "C3") coat = PAL.K2; if (role === "C9") coat = r() < 0.6 ? PAL.W2 : pick(r, [PAL.W3, PAL.S1]);
    put("shoes06", PAL.F1); put("stockings06", role === "C3" ? PAL.K1 : P.black && r() < 0.5 ? PAL.S1 : [PAL.W3, PAL.W4, PAL.K1, PAL.W3, PAL.R1, PAL.S1][Math.floor(r() * 6)]);
    put("breeches06", role === "C8" || (role === "C7" && r() < 0.5) ? (r() < 0.6 ? PAL.F2 : PAL.F3) : role === "C9" ? (r() < 0.5 ? PAL.W1 : PAL.W3) : role === "C12" ? PAL.L1 : coat);
    put("neckcloth06", role === "C9" ? PAL.X1 : role === "C1" ? PAL.L3 : r() < 0.5 ? PAL.L3 : PAL.L2);
    if (role === "C3") { delete w.neckcloth06; put("bands06", PAL.L3); }
    if (role === "C2" && r() < 0.5) { delete w.neckcloth06; put("bands06", PAL.L3); }
    if (role === "C12") put("jacket06", pick(r, [PAL.W3, PAL.B1, PAL.R1, PAL.W4]));
    else if (role === "C7" && r() < 0.6) put("jacket06", r() < 0.7 ? PAL.S1 : PAL.W5);   // "two Jackets ... the uppermost of Home-spun Kersey dyed of a pretty sad Colour"
    else { put("coat06", coat); put("cuffs06", coat); }
    if ((role === "C8" && r() < 0.5) || (role === "C12" && r() < 0.4) || (role === "C4" && r() < 0.25) || (role === "C7" && r() < 0.15)) { put("watchcoat06", role === "C4" ? pick(r, [PAL.S1, PAL.W3, PAL.W4]) : pick(r, [PAL.W1, PAL.W2, PAL.W3])); delete w.cuffs06; }   // a watch coat in the cold ("a new white Cape cloth Watch Coat")
    else if (role === "C1" || role === "C2" || role === "C3" || (role === "C4" && r() < 0.45)) put("cloak06", role === "C3" ? PAL.K2 : role === "C4" ? outer(r, "mid") : r() < 0.5 ? PAL.K2 : PAL.S1);
    const wig = { C1: 0.5, C2: 0.1, C3: 0, C4: 0.17, C7: 0.1, C8: 0.03, C9: 0, C12: 0.03, C14: 0.15 }[role] ?? 0;
    if (!o.ownHair && r() < wig) put("wig06", P.old ? PAL.P3 : r() < 0.6 ? PAL.P1 : PAL.P2);
    else put(role === "C9" || role === "C8" && r() < 0.5 || role === "C12" && r() < 0.5 ? "hair06s" : "hair06", hair);
    if ((P.old || role === "C3") && !w.wig06 && r() < (role === "C3" || role === "C2" ? 0.9 : 0.35)) put("skullcap06", PAL.K2);
    if (role === "C12" && r() < 0.6) put("cap06", pick(r, [PAL.W4, PAL.R1, PAL.B1, PAL.W3]));   // a knitted Monmouth cap
    else put(role === "C3" || role === "C2" || (role === "C8" && r() < 0.3) ? "hat06b" : "hat06", r() < 0.8 ? PAL.H1 : PAL.H2);
    if (r() < (role === "C3" ? 1 : 0.75)) put("mittens06", role === "C3" || role === "C1" ? PAL.K1 : pick(r, [PAL.W3, PAL.W2, PAL.W4, PAL.W5]));
    P.fig = "M"; P.cBody = w.watchcoat06 ?? w.cloak06 ?? w.coat06 ?? w.jacket06; P.cHat = w.hat06 ?? w.hat06b ?? w.cap06 ?? (w.wig06 || hair);
  } else if (woman) {
    P.sex = "f"; P.body = P.black ? "f3" : P.old ? "f2" : "f1"; P.s = (1.52 + r() * 0.1) / (P.black ? 1.60 : P.old ? 1.57 : 1.60);
    const gown = role === "C6" ? pick(r, [PAL.O1, PAL.K2, PAL.B2, PAL.S1]) : role === "C10" ? pick(r, [PAL.W3, PAL.R1, PAL.B1, PAL.L4]) : pick(r, [PAL.S1, PAL.K1, PAL.W4, PAL.R1, PAL.B1, PAL.W3, PAL.S2]);
    put("gown06", gown); put("cuffs06w", PAL.L3); put("shoes06w", PAL.F1); put("stockings06", pick(r, [PAL.W3, PAL.R1, PAL.K1])); put("kerchief06", role === "C10" ? (r() < 0.5 ? PAL.X1 : PAL.L2) : PAL.L3);
    put("cap06w", role === "C10" ? PAL.L2 : PAL.L3);
    if (role === "C10" ? r() < 0.8 : r() < 0.5) put("apron06", role === "C10" ? pick(r, [PAL.L4, PAL.L1]) : r() < 0.7 ? PAL.L3 : PAL.L2);   // a fine white apron on the Sabbath; crocus for the enslaved
    if (r() < 0.9) put("hood06", role === "C6" ? (r() < 0.5 ? PAL.C1 : PAL.K2) : role === "C10" ? pick(r, [PAL.W3, PAL.K1]) : r() < 0.78 ? PAL.K1 : PAL.C1);   // black hoods, and the odd scarlet one
    if (r() < 0.85) put("cloak06w", role === "C6" ? (r() < 0.45 ? PAL.C1 : PAL.K2) : role === "C10" ? pick(r, [PAL.W3, PAL.W2, PAL.W5]) : outer(r, "women"));
    if (r() < 0.8) put("mittens06", pick(r, [PAL.W3, PAL.W4, PAL.R1, PAL.K1]));
    P.fig = "F"; P.cBody = w.cloak06w ?? gown; P.cHat = w.hood06 ?? w.cap06w;
  } else {   // children: breeched boys from about seven; girls, and all small children, in petticoats
    const small = !!o.small, girl = role === "girl" || small; P.sex = girl ? "g" : "b"; P.body = girl ? "g1" : "b1";
    const h = small ? 0.86 + r() * 0.26 : girl ? 1.16 + r() * 0.36 : 1.2 + r() * 0.38; P.s = h / (girl ? 1.26 : 1.30); P.child = true; P.small = small;
    if (!girl) { const coat = outer(r, "mid"); put("coat06", coat); put("cuffs06", coat); put("breeches06", r() < 0.6 ? coat : PAL.F2); put("stockings06", pick(r, [PAL.W3, PAL.W4, PAL.R1])); put("shoes06", PAL.F1); put("neckcloth06", PAL.L2); put("hair06s", P.black ? 0x16120f : pick(r, HAIR)); if (r() < 0.7) put("hat06b", PAL.H1); if (r() < 0.8) put("mittens06", pick(r, [PAL.W3, PAL.R1, PAL.W4])); P.fig = "M"; P.cBody = coat; P.cHat = w.hat06b ?? w.hair06s; }
    else { const gown = pick(r, [PAL.R1, PAL.B1, PAL.W3, PAL.S1, PAL.C2, PAL.W4]); put("gown06", gown); put("cuffs06w", PAL.L3); put("shoes06w", PAL.F1); put("stockings06", PAL.W3); put("kerchief06", PAL.L3); put("cap06w", PAL.L3); if (r() < 0.5) put("apron06", PAL.L2);
      if (r() < 0.75) put("hood06", r() < 0.8 ? PAL.K1 : PAL.C1); if (r() < 0.6) put("cloak06w", outer(r, "women")); if (r() < 0.8) put("mittens06", pick(r, [PAL.W3, PAL.R1])); P.fig = "F"; P.cBody = w.cloak06w ?? gown; P.cHat = w.hood06 ?? PAL.L3; }
  }
  P.skin = P.black ? pick(r, [0x5a3c2c, 0x6a4a36, 0x4a3226]) : pick(r, [0xe8c4aa, 0xf0cdb4, 0xdeb89c, 0xe9bfa6]);
  P.hash = Math.floor(r() * 1e9); return P; }

// ---------- households and their day ----------
// a leg of the day: hidden (at home or inside the meetinghouse), standing at a spot, or walking a polyline; a walk's start and end say where
// the ones still behind and those already arrived are (hidden, or standing round a spot)
function household(r, kind) {
  const M = [], add = (role, o) => M.push(person(r, role, o));
  if (kind === "elite") { const old = r() < 0.3; add(old ? "C2" : "C1", { old }); add("C6", { old }); for (let k = 0, n = Math.floor(r() * 3.5); k < n; k++) kidAdd(r, M); if (r() < 0.45) add(r() < 0.6 ? "C9" : "C10", { black: true }); }
  else if (kind === "middling") { const old = r() < 0.2; add("C4", { old }); if (r() < 0.9) add("C5", { old }); for (let k = 0, n = Math.floor(r() * 4.5); k < n; k++) kidAdd(r, M); if (r() < 0.3) add("C7", { young: true }); if (r() < 0.06) add(r() < 0.5 ? "C9" : "C10", { black: true }); }
  else if (kind === "labour") { add("C8", {}); if (r() < 0.85) add("C5", {}); for (let k = 0, n = Math.floor(r() * 3.5); k < n; k++) kidAdd(r, M); }
  else if (kind === "widow") { add("C5", { old: r() < 0.7 }); if (r() < 0.4) kidAdd(r, M, "girl"); }
  else if (kind === "young") { add("C7", { young: true }); if (r() < 0.6) add("C7", { young: true }); }
  else if (kind === "oldcouple") { add("C4", { old: true }); add("C5", { old: true }); }
  else if (kind === "black") { add(r() < 0.5 ? "C9" : "C10", { black: true }); if (r() < 0.5) add(r() < 0.5 ? "C9" : "C10", { black: true }); }
  for (const P of M) if (P.sex === "f" && !P.old && P.role !== "C10" && r() < 0.05 && !M.some(q => q.baby)) P.baby = true;   // a mother with her swaddled infant (about 3 in 100 of the crowd)
  return M; }
function kidAdd(r, M, force) { const small = r() < 0.37, girl = force === "girl" || r() < 0.5; M.push(person(r, girl ? "girl" : "boy", { small, black: M[0] && M[0].black })); }
const MEET = ["northchurch", "firstchurch", "oldsouth", "brattle"], MEETW = { northchurch: 0.34, firstchurch: 0.24, oldsouth: 0.27, brattle: 0.15 };
function doorFor(r, node) {   // the household's meeting: usually the nearest Congregational one, sometimes another (the churches were gathered, not parishes)
  const u = r(); let id;
  if (u < 0.045 && DOORS.queenschapel) id = "queenschapel"; else if (u < 0.055 && DOORS.quakers) id = "quakers"; else if (u < 0.065 && DOORS.baptists) id = "baptists";
  else if (r() < 0.68) { let bd = 1e12; for (const m of MEET) for (const d of DOORS[m] || []) if (d.tree.D[node] < bd) { bd = d.tree.D[node]; id = m; } }
  else { let v = r(); for (const m of MEET) { v -= MEETW[m]; if (v <= 0) { id = m; break; } } id = id || "oldsouth"; }
  const L = DOORS[id] || DOORS.oldsouth; let best = L[0]; for (const d of L) if (d.tree.D[node] < best.tree.D[node]) best = d; return best; }
function homeDoor(H) { const s = streetNear(H.x, H.z, 40); if (!s) return null; const dx = s.x - H.x, dz = s.z - H.z, l = Math.hypot(dx, dz) || 1, c = Math.cos(H.yaw), sn = Math.sin(H.yaw);
  const lu = Math.abs(dx * c - dz * sn) / l, lv = Math.abs(dx * sn + dz * c) / l, half = Math.min(H.w / 2 / Math.max(lu, 1e-3), H.d / 2 / Math.max(lv, 1e-3)) + 0.35;   // where the line to the street leaves the house
  return [H.x + dx / l * half, H.z + dz / l * half]; }
function pathPts(node, tree) { const pts = []; let i = node, g = 0; while (i >= 0 && g++ < 5000) { pts.push([NET.x[i], NET.z[i], NET.hw[i]]); i = tree.NX[i]; } return pts; }
// the legs of a meeting-going household's day
function meetingDay(h, r) {
  const v = h.v, legs = h.legs = [], lagMax = h.lag[h.lag.length - 1], wT = L => (L + lagMax) / v / 3600, P = h.P, spot = h.spot;
  const go = (arrive, standTo) => { const t0 = arrive - P.L / v / 3600; legs.push({ t0, k: "walk", P, dir: 1, from: "hide", to: "spot" }); const tA = t0 + wT(P.L), tIn = Math.max(tA + 0.5 / 60, standTo);
    legs.push({ t0: tA, k: "stand" }); legs.push({ t0: tIn, k: "walk", P: h.E, dir: 1, from: "spot", to: "hide" }); legs.push({ t0: tIn + wT(h.E.L), k: "hide" }); };
  const back = (out, talk) => { legs.push({ t0: out, k: "walk", P: h.E, dir: -1, from: "hide", to: "spot" }); const tS = out + wT(h.E.L); legs.push({ t0: tS, k: "stand" }); legs.push({ t0: tS + talk, k: "walk", P, dir: -1, from: "spot", to: "hide" }); legs.push({ t0: tS + talk + wT(P.L), k: "hide" }); };
  legs.push({ t0: -1, k: "hide" });
  const a1 = h.a1 ?? 9.0 + Math.pow(r(), 0.8) * 0.5, a2 = h.a2 ?? 13.2 + Math.pow(r(), 0.8) * 0.33;
  go(a1, Math.min(9.5 + r() * 0.03, a1 + (2 + r() * 10) / 60)); back(12.0 + r() * 0.13, r() * 6 / 60);
  go(a2, Math.min(13.5 + r() * 0.03, a2 + (2 + r() * 8) / 60)); back(16.0 + r() * 0.15, r() * 4 / 60);
  legs.push({ t0: 99, k: "hide" }); }
function makeMeetingHH(r, home, kind, fixed) {
  const door = homeDoor(home); if (!door) return null; const node = netNear(door[0], door[1], 40); if (node < 0) return null;
  const D = fixed?.door || doorFor(r, node); if (!D || D.tree.D[node] > 2400) return null;
  const members = fixed?.members || household(r, kind); if (!members.length) return null;
  const lane = (r() - 0.5) * 1.5, spot = D.spots[Math.floor(r() * D.spots.length)], pts = pathPts(node, D.tree);
  const P = polyline([[door[0], door[1], 0], ...pts, [spot[0], spot[1], 0]], lane), E = polyline([[spot[0], spot[1], 0], [D.ox, D.oz, 0], [D.ix, D.iz, 0]], 0);
  const slow = members.some(m => m.old) ? 0.78 : members.some(m => m.small) ? 0.92 : kind === "young" ? 1.3 : 1.12;
  const h = { members, P, E, spot, door: D, v: fixed?.v ?? slow * (0.94 + r() * 0.12), lag: members.map((m, k) => Math.floor(k / 2) * 1.35), side: members.map((m, k) => members.length === 1 ? 0 : k % 2 ? 0.42 : -0.42), box: P.box, kind, ...(fixed?.times || {}) };
  if (fixed?.a1) h.a1 = fixed.a1; if (fixed?.a2) h.a2 = fixed.a2; if (!fixed && P.L / h.v > 1700) return null;   // (a walk of over half an hour: the noon interval would be too short)
  meetingDay(h, r); return h; }
// servants and enslaved people on works of necessity: out to the pump or a neighbour's and back, all day, the meeting hours too
function randomWalk(r, start, n) { const pts = [start]; let prev = -1, i = start; for (let k = 0; k < n; k++) { const nb = NET.adj[i].filter(([j]) => j !== prev && NET.comp[j]); if (!nb.length) break; prev = i; i = pick(r, nb)[0]; pts.push(i); } return pts; }
function makeErrandHH(r, home) {
  const door = homeDoor(home); if (!door) return null; const node = netNear(door[0], door[1], 40); if (node < 0) return null;
  const black = r() < 0.55, role = black ? (r() < 0.5 ? "C9" : "C10") : r() < 0.6 ? "C7" : "C5", m = person(r, role, { black, young: role === "C7", prop: "bucket" });
  const nodes = randomWalk(r, node, 8 + Math.floor(r() * 18)), P = polyline([[door[0], door[1], 0], ...nodes.map(i => [NET.x[i], NET.z[i], NET.hw[i]])], (r() - 0.5) * 1.4);
  const h = { members: [m], P, spot: [P.X[P.X.length - 1], P.Z[P.Z.length - 1], P.Y[P.Y.length - 1]], v: 1.05 + r() * 0.2, lag: [0], side: [0], box: P.box, kind: "errand", legs: [{ t0: -1, k: "hide" }] };
  for (let t = 8.3 + r() * 0.8; t < 16.6;) { const w = P.L / h.v / 3600, st = (1 + r() * 2.5) / 60; h.legs.push({ t0: t, k: "walk", P, dir: 1, from: "hide", to: "spot" }, { t0: t + w, k: "stand" }, { t0: t + w + st, k: "walk", P, dir: -1, from: "spot", to: "hide" }, { t0: t + 2 * w + st, k: "hide" }); t += 2 * w + st + 0.3 + r() * 0.7; }
  h.legs.push({ t0: 99, k: "hide" }); return h; }
function makeSweepHH(r, home) {   // a doorstep swept of Saturday night's snow before meeting (not the street: that stayed as it fell)
  const door = homeDoor(home); if (!door) return null; const s = streetNear(door[0], door[1], 40); if (!s) return null; const dx = s.x - door[0], dz = s.z - door[1], l = Math.hypot(dx, dz) || 1;
  const x = door[0] + dx / l * 0.7, z = door[1] + dz / l * 0.7, black = r() < 0.5, m = person(r, black ? "C9" : "C7", { black, young: !black, prop: "broom" }), t = 8.75 + r() * 0.55;
  const P = polyline([[x, z, 0], [x + dx / l * 0.2, z + dz / l * 0.2, 0]], 0);
  return { members: [m], P, spot: [x, z, ground(x, z)], face: Math.atan2(-dx, -dz), v: 1, lag: [0], side: [0], box: P.box, kind: "sweep", legs: [{ t0: -1, k: "hide" }, { t0: t, k: "stand", act: "sweep" }, { t0: t + (5 + r() * 9) / 60, k: "hide" }, { t0: 99, k: "hide" }] }; }
// tithingmen walking their rounds before and between the meetings, with the black staff tipped with brass
function makeTithingHH(r, node) {
  const nodes = randomWalk(r, node, 40 + Math.floor(r() * 40)), P = polyline(nodes.map(i => [NET.x[i], NET.z[i], NET.hw[i]]), (r() - 0.5));
  const m = person(r, "C14", { prop: "staff", old: r() < 0.3 }); delete m.parts.cloak06;
  const h = { members: [m], P, v: 0.72 + r() * 0.12, lag: [0], side: [0], box: P.box, kind: "tithing", legs: [{ t0: -1, k: "hide" }] };
  for (const [a, b] of [[8.7, 9.6], [12.0, 13.55], [16.0, 16.7]]) h.legs.push({ t0: a + r() * 0.1, k: "patrol", off: r() * P.L * 2 }, { t0: b, k: "hide" });
  h.legs.push({ t0: 99, k: "hide" }); return h; }
function makeWharfHH(r, W) {   // a ship-keeper on a wharf (a work of necessity: the ships in the ice needed watching)
  const z = W.z + (r() - 0.5) * (W.w - 2), P = polyline([[W.x0 + 4, z, 0], [W.x1 - 3, z, 0]], 0); P.Y.fill(2.0);
  const m = person(r, "C12", {}); m.wharf = true; return { members: [m], P, v: 0.6 + r() * 0.2, lag: [0], side: [0], box: P.box, kind: "wharf", legs: [{ t0: -1, k: "patrol", off: r() * P.L * 2 }, { t0: 99, k: "patrol", off: 0 }] }; }
// the moments of the day to jump to (J and N)
const MOMENTS = [
  { t: 9.1, name: "the bell rings and the town walks to the forenoon meeting", at: "oldsouth" },
  { t: 9.75, name: "the forenoon meeting: the streets empty but for works of necessity", at: null },
  { t: 12.05, name: "out of meeting and home to dinner", at: "oldsouth" },
  { t: 13.395, name: "Josiah Franklin carries Benjamin across the street to be baptized (the time of day is inferred)", at: "franklin" },
  { t: 16.05, name: "home from the afternoon meeting, near sunset", at: "oldsouth" }];
function goMoment(i) { if (i < 0) { i = MOMENTS.findIndex(M => M.t > tHour + 0.02); if (i < 0) i = 0; } const M = MOMENTS[i]; tHour = M.t; if (M.at) { const k = PL.findIndex(p => p.id === M.at); if (k >= 0) goPlace(k); } note(`<b>${fmtClock(M.t)}</b>: ${M.name}.`, 6); hudT = 0; WR.dirty = true; }
function peopleStatus() { const t = tHour;
  const s = t < 8.7 ? "early on the Lord's Day: hardly anyone abroad" : t < 9.55 ? "the bell: the town walks to meeting" : t < 12 ? "the forenoon meeting: no one may walk the streets without need" : t < 12.5 ? "out of meeting, home to dinner" : t < 13.15 ? "the noon interval: dinner at home" : t < 13.55 ? "the afternoon meeting gathers" : t < 16 ? "the afternoon meeting" : t < 16.8 ? "home from meeting at dusk" : "the evening of the Lord's Day";
  return s + " (meeting hours inferred)"; }

function initPeople() {
  buildNet(); buildDoors(); const HH = BP.HH, r = rng(1706);
  // Josiah Franklin and his household: some of the children in the forenoon; in the afternoon Benjamin in his arms, and a woman of the household
  // or the midwife beside him (inferred), Abiah in childbed at home
  const F = KNOWN.franklin, OS = DOORS.oldsouth;
  if (F && OS) { const fr = rng(6), jos = () => { const p = person(fr, "C4", { ownHair: true }); p.parts = { shoes06: PAL.F1, stockings06: PAL.W4, breeches06: PAL.S1, neckcloth06: PAL.L2, coat06: PAL.S1, cuffs06: PAL.S1, hair06: 0x4e3c2e, hat06: PAL.H1, mittens06: PAL.W3 }; p.cBody = PAL.S1; p.cHat = PAL.H1; p.s = 1.70 / 1.72; p.name = "Josiah Franklin"; return p; };
    const door = OS.slice().sort((a, b) => Math.hypot(a.ox - F.x, a.oz - F.z) - Math.hypot(b.ox - F.x, b.oz - F.z))[0];
    const kids = [person(fr, "boy", {}), person(fr, "boy", {}), person(fr, "girl", {}), person(fr, "boy", {})]; kids[0].s = 1.58 / 1.3; kids[1].s = 1.5 / 1.3; kids[2].s = 1.42 / 1.26; kids[3].s = 1.3 / 1.3;
    const am = makeMeetingHH(fr, F, "middling", { door, members: [jos(), ...kids], a1: 9.3, a2: 13.62 });
    const baby = jos(); baby.baby = true; baby.holdBaby = true; const wom = person(fr, "C5", {}); wom.parts.cloak06w = PAL.K1; wom.parts.hood06 = PAL.K1;
    const pm = makeMeetingHH(fr, F, "middling", { door, members: [baby, wom, kids[0], kids[2]], a1: 30, a2: 13.42, v: 0.8 });   // slowly, with the newborn
    if (am && pm) { am.legs = am.legs.filter(l => l.t0 < 12.9 || l.t0 > 98); am.legs.push({ t0: 12.95, k: "hide" }); pm.legs = pm.legs.filter(l => l.t0 < 0 || (l.t0 > 12.9 && l.t0 < 25) || l.t0 > 98);
      for (const h of [am, pm]) h.legs.sort((a, b) => a.t0 - b.t0); HH.push(am, pm); BP.franklin = pm; } }
  const homes = HOMES.filter(H => !F || Math.hypot(H.x - F.x, H.z - F.z) > 4), nHH = IS_HEADSET ? 520 : 1000;
  const kinds = [["middling", 0.42], ["labour", 0.18], ["elite", 0.08], ["widow", 0.09], ["young", 0.11], ["oldcouple", 0.07], ["black", 0.05]];
  for (let k = 0, tries = 0; k < nHH && tries < nHH * 3; tries++) { const H = homes[Math.floor(r() * homes.length)]; let u = r(), kind = "middling"; for (const [n, p] of kinds) { if (u < p) { kind = n; break; } u -= p; }
    const h = makeMeetingHH(r, H, kind); if (h) { HH.push(h); k++; } }
  for (let k = 0; k < (IS_HEADSET ? 24 : 48); k++) { const h = makeErrandHH(r, homes[Math.floor(r() * homes.length)]); if (h) HH.push(h); }
  for (let k = 0; k < (IS_HEADSET ? 12 : 24); k++) { const h = makeSweepHH(r, homes[Math.floor(r() * homes.length)]); if (h) HH.push(h); }
  const osN = OS ? OS[0].node : 0; for (let k = 0; k < 16; k++) { const start = k < 6 ? osN : netNear(homes[Math.floor(r() * homes.length)].x, homes[Math.floor(r() * homes.length)].z, 80); if (start >= 0) HH.push(makeTithingHH(r, start)); }   // sixteen tithingmen in 1705-06
  for (const W of WHARVES.slice(0, 10)) if (r() < 0.7) HH.push(makeWharfHH(r, W));
  for (const h of HH) for (const m of h.members) m.yawS = null;
  buildFigures(); BP.on = true;
  console.log("people: network", NET.x.length, "nodes; households", HH.length, "people", HH.reduce((a, h) => a + h.members.length, 0)); }

// ---------- where everyone is now ----------
const VIS = [];
function ringAt(h, k, n, out) { const S = h.spot; if (n === 1) { out.x = S[0]; out.z = S[1]; out.y = S[2]; out.yaw = h.face ?? Math.atan2(-(h.door ? h.door.ix - S[0] : 0), -(h.door ? h.door.iz - S[1] : 1)); return out; }
  const a = (k / n) * 6.283 + (h.members[0].hash % 100) * 0.06, rr = 0.55 + 0.14 * n; out.x = S[0] + Math.cos(a) * rr; out.z = S[1] + Math.sin(a) * rr; out.y = S[2]; out.yaw = Math.atan2(Math.cos(a), Math.sin(a)); return out; }
const _ev = { x: 0, y: 0, z: 0, yaw: 0 };
function evalHH(h, t, px, pz, R) {
  const L = h.legs; let li = 0; for (let i = 1; i < L.length; i++) { if (L[i].t0 <= t) li = i; else break; }
  const leg = L[li]; if (leg.k === "hide") return;
  const n = h.members.length;
  for (let k = 0; k < n; k++) { const m = h.members[k]; let act = "stand", v = 0;
    if (leg.k === "stand") { ringAt(h, k, n, _ev); if (leg.act) act = leg.act; }
    else if (leg.k === "patrol") { const P = h.P, q = ((t - leg.t0) * 3600 * h.v + leg.off) % (2 * P.L), fwd = q < P.L; polyAt(P, fwd ? q : 2 * P.L - q, 0, _ev); if (!fwd) _ev.yaw += Math.PI; act = "walk"; v = h.v; }
    else { const P = leg.P, q = (t - leg.t0) * 3600 * h.v - h.lag[k];
      if (q < 0) { if (leg.from === "hide") continue; ringAt(h, k, n, _ev); }
      else if (q > P.L) { if (leg.to === "hide") continue; ringAt(h, k, n, _ev); }
      else { polyAt(P, leg.dir > 0 ? q : P.L - q, h.side[k] * (q > 1.5 && q < P.L - 1.5 ? 1 : 0.2), _ev); if (leg.dir < 0) _ev.yaw += Math.PI; act = "walk"; v = h.v; } }
    const dx = _ev.x - px, dz = _ev.z - pz, d2 = dx * dx + dz * dz; if (d2 > R * R) continue;
    if (m.yawS === null) m.yawS = _ev.yaw;
    VIS.push({ m, x: _ev.x, y: _ev.y, z: _ev.z, yaw: _ev.yaw, act, v, d2 }); } }

// ---------- the simple figures further off: one instanced mesh for each part, coloured per person ----------
const FIG = {};
function buildFigures() {
  const U = BufferGeometryUtils, nonIdx = g => g.index ? g.toNonIndexed() : g;
  const coat = U.mergeGeometries([nonIdx(new THREE.CylinderGeometry(0.19, 0.27, 0.85, 7).translate(0, 0.95, 0)), nonIdx(new THREE.CylinderGeometry(0.12, 0.19, 0.12, 7).translate(0, 1.42, 0)), nonIdx(new THREE.BoxGeometry(0.1, 0.55, 0.11).translate(-0.08, 0.28, 0)), nonIdx(new THREE.BoxGeometry(0.1, 0.55, 0.11).translate(0.08, 0.28, 0))]);
  const gown = U.mergeGeometries([nonIdx(new THREE.CylinderGeometry(0.17, 0.33, 1.32, 8).translate(0, 0.66, 0)), nonIdx(new THREE.CylinderGeometry(0.1, 0.17, 0.1, 8).translate(0, 1.37, 0))]);
  const head = new THREE.SphereGeometry(0.1, 8, 6).translate(0, 1.54, 0), hat = U.mergeGeometries([nonIdx(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 10).translate(0, 1.6, 0)), nonIdx(new THREE.CylinderGeometry(0.095, 0.105, 0.12, 8).translate(0, 1.67, 0))]);
  const hood = new THREE.SphereGeometry(0.125, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.62).scale(1, 1.1, 1.05).translate(0, 1.53, 0.012);
  const mat = () => new THREE.MeshStandardMaterial({ roughness: 0.95 }), mk = (g, n) => { const M = new THREE.InstancedMesh(g, mat(), n); M.instanceMatrix.setUsage(THREE.DynamicDrawUsage); M.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); M.frustumCulled = false; M.castShadow = false; M.count = 0; scene.add(M); return M; };
  FIG.coat = mk(coat, BP.FARMAX); FIG.gown = mk(gown, BP.FARMAX); FIG.head = mk(head, BP.FARMAX); FIG.hat = mk(hat, BP.FARMAX); FIG.hood = mk(hood, BP.FARMAX); }
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s3 = new THREE.Vector3(), _p3 = new THREE.Vector3(), _col = new THREE.Color(), _Y = new THREE.Vector3(0, 1, 0);
function drawFigures(list) { for (const k in FIG) FIG[k].count = 0;
  for (const e of list) { const m = e.m, sc = m.s * (m.child ? 0.98 : 1) * 1.0; _q.setFromAxisAngle(_Y, (m.yawS ?? e.yaw) + Math.PI); _s3.set(sc, sc, sc); _p3.set(e.x, e.y, e.z);
    if (e.act === "walk") _p3.y += Math.abs(Math.sin((performance.now() / 1000) * 5.6 * (e.v / 1.1) + m.hash)) * 0.03 * sc;
    _m4.compose(_p3, _q, _s3); const put = (M, c) => { const i = M.count++; M.setMatrixAt(i, _m4); M.setColorAt(i, _col.setHex(c)); };
    if (m.fig === "M") { put(FIG.coat, m.cBody); put(FIG.hat, m.cHat); } else { put(FIG.gown, m.cBody); put(FIG.hood, m.cHat); }
    put(FIG.head, m.skin); }
  for (const k in FIG) { FIG[k].instanceMatrix.needsUpdate = true; if (FIG[k].instanceColor) FIG[k].instanceColor.needsUpdate = true; } }

// ---------- the detailed bodies nearby (after london_people.js: the same clips put on each body's rest pose, the same dressing by parts) ----------
async function bpLoad() {
  if (typeof BP_MODELS === "undefined") return;
  await meshopt_decoder.MeshoptDecoder.ready;
  const loader = new GLTFLoader.GLTFLoader(); loader.setMeshoptDecoder(meshopt_decoder.MeshoptDecoder);
  for (const [k, url] of Object.entries(BP_MODELS)) {
    const buf = Uint8Array.from(atob(url.split(",")[1]), c => c.charCodeAt(0)).buffer;
    const g = await new Promise((res, rej) => loader.parse(buf, "", res, rej));
    if (k === "clips") { BP.clipSrc = g; continue; }
    g.scene.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; const m = o.material;
      if (/eyebrow/i.test(m.name)) { m.transparent = false; m.alphaTest = 0.45; m.depthWrite = true; } else { m.transparent = false; m.opacity = 1; m.depthWrite = true; }
      if (/hair|wig/i.test(o.name)) m.side = THREE.DoubleSide;
      const n = o.name.replace(/^Human\.?/, "").replace(/[._]?\d{3}$/, ""), push = BP_EASE[n];   // the outer garments eased out a little from what they cover (in the rest pose, before skinning)
      if (push && o.geometry.attributes.normal) { const P = o.geometry.attributes.position, N = o.geometry.attributes.normal; for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) + N.getX(i) * push, P.getY(i) + N.getY(i) * push, P.getZ(i) + N.getZ(i) * push); P.needsUpdate = true; o.geometry.computeBoundingSphere(); } });
    BP.protos[k] = g; BP.free[k] = []; }
  if (!BP.clipSrc) return;
  for (const k in BP.protos) BP.clips[k] = bpRebase(BP.protos[k], BP.clipSrc);
  BP.ready = true; }
const BP_EASE = { cloak06w: 0.014, cloak06: 0.011, watchcoat06: 0.006, kerchief06: 0.007, hood06: 0.009, apron06: 0.005, hat06: 0.004, hat06b: 0.004 };
const BP_LEVEL = { Neck: 1, Neck1: 1, Head: 1 }, BP_FINGERS = { LeftFingerBase: [0.35, 0.85], RightFingerBase: [0.35, 0.85], LeftHandFinger1: [0.45, 0.95], RightHandFinger1: [0.45, 0.95], LThumb: [0.15, 0.35], RThumb: [0.15, 0.35] };
const BP_LEGS = new Set(["Hips", "LHipJoint", "RHipJoint", "LeftUpLeg", "LeftLeg", "LeftFoot", "LeftToeBase", "RightUpLeg", "RightLeg", "RightFoot", "RightToeBase"]);
function bpRebase(proto, src) {
  const r0 = {}, r1 = {}, out = {};
  src.scene.traverse(o => { if (o.isBone) r0[o.name] = { q: o.quaternion.clone(), p: o.position.clone() }; });
  proto.scene.traverse(o => { if (o.isBone) r1[o.name] = { q: o.quaternion.clone(), p: o.position.clone() }; });
  const q = new THREE.Quaternion(), v3 = new THREE.Vector3(), fx = new THREE.Vector3(1, 0, 0), curl = new THREE.Quaternion();
  for (const clip of src.animations) {
    const lv = /^idle/.test(clip.name) ? 0.55 : /^(talk|baby)/.test(clip.name) ? 0.3 : 0, grip = /^(sweep|baby)/.test(clip.name) ? 1 : 0;
    const tracks = clip.tracks.map(t => {
      const dot = t.name.lastIndexOf("."), bone = t.name.slice(0, dot), prop = t.name.slice(dot + 1), a = r0[bone], b = r1[bone];
      if (!a || !b) return t.clone();
      if (BP_FINGERS[bone]) return null;
      const v = t.values.slice();
      if (prop === "quaternion") { const C = b.q.clone().multiply(a.q.clone().invert()); for (let k = 0; k < v.length; k += 4) { q.fromArray(v, k).premultiply(C); if (lv && BP_LEVEL[bone]) q.slerp(b.q, lv); q.toArray(v, k); } }
      else if (prop === "position") { const s = b.p.length() / Math.max(1e-6, a.p.length()); for (let k = 0; k < v.length; k += 3) v3.fromArray(v, k).sub(a.p).multiplyScalar(s).add(b.p).toArray(v, k); }
      else return t.clone();
      return new t.constructor(t.name, t.times, v); }).filter(Boolean);
    for (const bone in BP_FINGERS) if (r1[bone]) { const c = r1[bone].q.clone().multiply(curl.setFromAxisAngle(fx, BP_FINGERS[bone][grip])); tracks.push(new THREE.QuaternionKeyframeTrack(bone + ".quaternion", [0, clip.duration], [...c.toArray(), ...c.toArray()])); }
    out[clip.name] = new THREE.AnimationClip(clip.name, clip.duration, tracks); }
  // walking with the baby: the legs of the walk, the arms and body of the mother holding her baby (recorded standing)
  if (out.walk && out.baby) { const legs = t => BP_LEGS.has(t.name.slice(0, t.name.lastIndexOf(".")));
    out.walkLegs = new THREE.AnimationClip("walkLegs", out.walk.duration, out.walk.tracks.filter(legs));
    out.babyArms = new THREE.AnimationClip("babyArms", out.baby.duration, out.baby.tracks.filter(t => !legs(t))); }
  return out; }
bpLoad().catch(e => console.warn("Boston people did not load:", e));
// the layers from the skin out: each drawn a little nearer the eye than the one beneath, so where cloth skinned separately comes close (or an arm
// in motion pushes one layer through another) the outer layer still shows (depth offset in proportion to the layer)
const BP_LAYER = n => /^(cloak|watchcoat)/.test(n) ? 3 : /^(hood|hat|wig|cap06|skullcap)/.test(n) ? 4 : /^(kerchief|apron|bands|neckcloth|cuffs|mittens)/.test(n) ? 2 : /^(coat|jacket|gown)/.test(n) ? 1 : 0;
function bpMake(k) {
  const Pr = BP.protos[k], root = SkeletonUtils.clone(Pr.scene), parts = new Map(), skin = [];
  root.traverse(o => { if (!o.isMesh) return; o.material = o.material.clone(); const n = o.name.replace(/^Human\.?/, "").replace(/[._]?\d{3}$/, "");
    if (/^(male|female)\d+/.test(n)) skin.push(o); else if (!/^(low-poly|eyebrow)/.test(n)) parts.set(n, o);
    const Ly = BP_LAYER(n); if (Ly) { o.material.polygonOffset = true; o.material.polygonOffsetFactor = -1.5 * Ly; o.material.polygonOffsetUnits = -40 * Ly; o.renderOrder = Ly; } });
  const mix = new THREE.AnimationMixer(root); scene.add(root); const bones = {};
  root.traverse(o => { if (o.isBone) bones[o.name] = o; });
  return { k, root, parts, skin, mix, act: {}, bones, cur: null, acts: [], m: null, seen: 0, baby: null, tools: {} }; }
function bpDress(H, m) {
  const skirt = !!m.parts.gown06;   // under a skirt to the ground the stockings are never seen; the linen at the elbow flickers against the sleeve: neither drawn
  for (const [name, o] of H.parts) { const c = skirt && (name === "stockings06" || name === "cuffs06w" || name === "kerchief06" && m.parts.cloak06w) ? undefined : m.parts[name];   /* (and the kerchief under a cloak) */ o.visible = c !== undefined; if (c !== undefined) o.material.color.setHex(c); }
  for (const o of H.skin) o.material.color.setHex(0xffffff).lerp(new THREE.Color(m.black ? 0xffffff : 0xffd8cc), 0.2);
  H.root.scale.setScalar(m.s); }
const BP_COMBO = { babywalk: ["walkLegs", "babyArms"] };
function bpAction(H, name) { let a = H.act[name]; if (a) return a; a = H.act[name] = H.mix.clipAction(BP.clips[H.k][name]); return a; }
function bpPlay(H, name) {
  if (H.cur === name) return; for (const a of H.acts) a.fadeOut(0.45);
  H.acts = (BP_COMBO[name] || [name]).filter(n => BP.clips[H.k][n]).map(n => { const b = bpAction(H, n); b.reset(); b.enabled = true; b.setEffectiveTimeScale(1); b.setEffectiveWeight(1); b.time = (hash(H.m.hash % 100000, n.length) * b.getClip().duration) % b.getClip().duration; b.fadeIn(0.45).play(); return b; });
  H.cur = name; }
function bpWant(H, e) { const m = e.m;
  if (e.act === "walk") return m.baby ? "babywalk" : e.v < 0.68 ? "slowwalk" : "walk";
  if (e.act === "sweep") return "sweep";
  if (m.baby) return "baby";
  const h = hash(m.hash % 100000, 7);
  if (m.sex === "m" && !m.child && h < 0.55 && e.m.role !== "C14") return "talk";
  if (m.sex === "f" && h < 0.3) return "talk";
  return ["idle1", "idle2", "idle3"][Math.floor(hash(m.hash % 100000, 9) * 3)]; }
// what is carried: the swaddled baby, the tithingman's staff, a water bucket, a besom broom
const BPM = { lin: new THREE.MeshStandardMaterial({ color: 0xe4ddcc, roughness: 0.95 }), wool: new THREE.MeshStandardMaterial({ color: 0xd3c9af, roughness: 1 }), skin: new THREE.MeshStandardMaterial({ color: 0xeac4a8, roughness: 0.8 }),
  black: new THREE.MeshStandardMaterial({ color: 0x141312, roughness: 0.45 }), brass: new THREE.MeshStandardMaterial({ color: 0xb08d3c, roughness: 0.35, metalness: 0.8 }), wood: new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: 0.85 }), twig: new THREE.MeshStandardMaterial({ color: 0x8a7650, roughness: 1 }) };
function bpBaby() {   // swaddled, in a linen biggin, wrapped in a wool blanket against the cold (inferred: DRESS_1706.md 2.6)
  const g = new THREE.Group(), body = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.3, 4, 10), BPM.wool); body.rotation.z = Math.PI / 2; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 8), BPM.skin); head.position.x = 0.22; g.add(head);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.063, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), BPM.lin); cap.position.x = 0.226; cap.rotation.z = -Math.PI / 2 - 0.3; g.add(cap);
  const fold = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 5, 14, Math.PI * 1.3), BPM.wool); fold.position.x = 0.19; fold.rotation.y = Math.PI / 2; fold.rotation.z = -0.6; g.add(fold);
  scene.add(g); return g; }
function bpTool(kind) { const g = new THREE.Group();
  if (kind === "staff") { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.61, 8), BPM.black); g.add(s); const f = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0135, 0.076, 8), BPM.brass); f.position.y = -0.267; g.add(f); }   // two foot long, brass three inches at one end
  else if (kind === "bucket") { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.26, 10, 1, true), BPM.wood); b.material.side = THREE.DoubleSide; b.position.y = -0.3; g.add(b); const bot = new THREE.Mesh(new THREE.CircleGeometry(0.11, 10).rotateX(-Math.PI / 2), BPM.wood); bot.position.y = -0.43; g.add(bot);
    for (const y of [-0.2, -0.38]) { const hoop = new THREE.Mesh(new THREE.TorusGeometry(y > -0.3 ? 0.128 : 0.114, 0.006, 4, 16), BPM.twig); hoop.rotation.x = Math.PI / 2; hoop.position.y = y; g.add(hoop); }
    const bail = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.005, 4, 12, Math.PI), BPM.black); bail.position.y = -0.17; g.add(bail); }
  else { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.2, 6), BPM.wood); h.position.y = 0.6; g.add(h); const b = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.42, 8, 1, true), BPM.twig); b.material.side = THREE.DoubleSide; b.position.y = -0.1; g.add(b); }   // a besom of twigs
  g.visible = false; scene.add(g); return g; }
const _ba = new THREE.Vector3(), _bb = new THREE.Vector3(), _bc = new THREE.Vector3(), _bd = new THREE.Vector3();
function bpTools(H) { const m = H.m, B = H.bones, want = m.prop === "staff" ? "staff" : m.prop === "bucket" ? "bucket" : H.cur === "sweep" ? "broom" : null;
  for (const k in H.tools) H.tools[k].visible = false;
  if (want) { const T = H.tools[want] || (H.tools[want] = bpTool(want)); T.visible = true; T.scale.setScalar(H.root.scale.x); H.root.updateMatrixWorld(true);
    B.RightHand.getWorldPosition(_ba); B.RightForeArm.getWorldPosition(_bb); const fore = _ba.clone().sub(_bb).normalize();
    if (want === "staff") { T.position.copy(_ba).addScaledVector(fore, 0.08); T.quaternion.setFromUnitVectors(_Y, fore.clone().negate()); }   // held in the fist, the brass end down and forward
    else if (want === "bucket") { T.position.copy(_ba); T.quaternion.setFromAxisAngle(_Y, H.root.rotation.y); }
    else { B.LeftHand.getWorldPosition(_bc); const lo = _ba.y < _bc.y ? _ba : _bc, hi = lo === _ba ? _bc : _ba, fwd = new THREE.Vector3().setFromMatrixColumn(H.root.matrixWorld, 2).normalize();
      const ax = lo.clone().sub(hi).normalize().add(fwd.multiplyScalar(0.6).add(new THREE.Vector3(0, -0.8, 0))).normalize(); T.position.copy(_ba).add(_bc).multiplyScalar(0.5).addScaledVector(ax, 0.75); T.quaternion.setFromUnitVectors(_Y, ax.clone().negate()); } }
  const holding = H.cur === "baby" || H.cur === "babywalk";
  if (holding && !H.baby) H.baby = bpBaby();
  if (H.baby) { H.baby.visible = holding && H.root.visible;
    if (holding) { H.root.updateMatrixWorld(true); B.RightHand.getWorldPosition(_ba); B.LeftForeArm.getWorldPosition(_bb); B.LeftHand.getWorldPosition(_bc); B.RightForeArm.getWorldPosition(_bd);
      const mid = _ba.clone().add(_bb).add(_bc).add(_bd).multiplyScalar(0.25); mid.y += 0.05; H.baby.position.copy(mid); const ax = _bb.clone().sub(_ba); ax.y *= 0.3; ax.normalize();
      H.baby.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), ax); H.baby.scale.setScalar(H.root.scale.x); } } }
function bpRelease(m) { const H = BP.byP.get(m); if (!H) return; BP.byP.delete(m); H.root.visible = false; if (H.baby) H.baby.visible = false; for (const k in H.tools) H.tools[k].visible = false; H.m = null; H.cur = null; H.mix.stopAllAction(); H.acts = []; BP.free[H.k].push(H); }
let bpFrame = 0;
function updatePeople(dt) {
  if (!BP.on) return; bpFrame++; VIS.length = 0; const px = FOC.x, pz = FOC.z, R = BP.FAR, t = tHour;
  for (const h of BP.HH) { const b = h.box; if (px < b[0] - R || px > b[2] + R || pz < b[1] - R || pz > b[3] + R) continue; evalHH(h, t, px, pz, R); }
  for (const e of VIS) { const m = e.m, d = Math.atan2(Math.sin(e.yaw - m.yawS), Math.cos(e.yaw - m.yawS)); m.yawS += d * Math.min(1, dt * 5); }
  VIS.sort((a, b) => a.d2 - b.d2);
  const near = new Set(), far = [];
  for (const e of VIS) { if (BP.ready && near.size < BP.MAX && e.d2 < BP.R * BP.R && BP.protos[e.m.body]) near.add(e); else if (far.length < BP.FARMAX) far.push(e); }
  for (const [m, H] of BP.byP) if (![...near].some(e => e.m === m)) bpRelease(m);
  for (const e of near) { const m = e.m; let H = BP.byP.get(m);
    if (!H) { H = BP.free[m.body].pop() || bpMake(m.body); H.m = m; H.root.visible = true; bpDress(H, m); BP.byP.set(m, H); H.cur = null; }
    H.root.position.set(e.x, m.wharf ? 2.0 : ground(e.x, e.z), e.z); H.root.rotation.y = m.yawS + Math.PI;
    bpPlay(H, bpWant(H, e));
    const ts = clampN(e.v / 0.895, 0.6, 1.8); for (const a of H.acts) { const n = a.getClip().name; if (n === "walk" || n === "walkLegs") a.timeScale = ts; else if (n === "slowwalk") a.timeScale = clampN(e.v / 0.51, 0.7, 1.6); else a.timeScale = 1; }
    H.mix.update(dt); bpTools(H); }
  drawFigures(far); }
