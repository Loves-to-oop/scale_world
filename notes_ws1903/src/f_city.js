DIAG.stage("building the streets");

// ---------- the neighbourhood, as the 1903 photographs show it: brick row houses on Rogers Street, the huge Boston Storage Warehouse across
// Huntington Avenue beyond left field (the famous bird's-eye photo of the park was taken from its roof), the railroad yards and a roundhouse
// beyond the first-base side, the South End Grounds across the tracks, and stables and works beyond right field ----------
// Facades are drawn bay by bay: brick in running bond, two-over-two sash windows with stone lintels and sills; a stone base course and a
// projecting cornice are separate pieces, so the windows keep their real size on every building.
function facadeTex(brick, kind) { return tex(128, 128, (g, w, h) => { const r = mulberry(brick.length * 7 + kind.length); g.fillStyle = "#8a8070"; g.fillRect(0, 0, w, h); const bc = new THREE.Color(brick);
    for (let y = 0; y < h; y += 4) for (let x = (y / 4) % 2 * 5; x < w + 10; x += 10) { const c = bc.clone().offsetHSL(0, 0, (r() - 0.5) * 0.08); g.fillStyle = "#" + c.getHexString(); g.fillRect(x - 5, y, 9, 3); }
    if (kind === "plain") return;
    if (kind === "clap") { g.fillStyle = "#c8c0b0"; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) { g.fillStyle = "rgba(0,0,0,0.18)"; g.fillRect(0, y + 6, w, 2); } }
    const ww = kind === "store" ? 84 : kind === "ware" ? 40 : kind === "clap" ? 34 : kind === "low" ? 70 : 44, wh = kind === "store" ? 76 : kind === "ware" ? 56 : 64, x0 = (w - ww) / 2, y0 = kind === "store" ? 24 : 30;
    if (kind === "ware") { g.fillStyle = "#c8b8a0"; g.beginPath(); g.arc(w / 2, y0 + 4, ww / 2 + 5, Math.PI, 0); g.fill(); g.fillStyle = "#1e2228"; g.beginPath(); g.arc(w / 2, y0 + 4, ww / 2, Math.PI, 0); g.fill(); }
    else { g.fillStyle = kind === "clap" ? "#f0ece0" : "#d0c4ac"; g.fillRect(x0 - 5, y0 - 9, ww + 10, 8); }
    g.fillStyle = kind === "clap" ? "#f0ece0" : "#d8ccb4"; g.fillRect(x0 - 4, y0 + wh, ww + 8, 6); g.fillStyle = "#e8e0cc"; g.fillRect(x0, y0, ww, wh);
    const gl = g.createLinearGradient(0, y0, 0, y0 + wh); gl.addColorStop(0, "#5a6a78"); gl.addColorStop(0.5, "#262c34"); gl.addColorStop(1, "#1a1e24"); g.fillStyle = gl; const f = 3; g.fillRect(x0 + f, y0 + f, ww - 2 * f, wh / 2 - f * 1.5); g.fillRect(x0 + f, y0 + wh / 2 + f / 2, ww - 2 * f, wh / 2 - f * 1.5);
    g.fillStyle = "#e8e0cc"; g.fillRect(w / 2 - 1.5, y0, 3, wh); if (kind === "store") { g.fillStyle = "#3a2a1e"; g.fillRect(0, 0, w, 18); } }); }
const FACADE = {}, facadeMat = (brick, kind) => { const k = brick + kind; if (!FACADE[k]) { const t = facadeTex(brick, kind); FACADE[k] = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }); } return FACADE[k]; };
const STONE = M(0xb8ae98), CORNICE = M(0x4a443c), ROOFM = M(0x3a3632), TAR = M(0x2a2a2a);
// a building: lu along the u axis, lw along w, h tall; bayW and floorH set how big each window bay is
function bldg(u0, w0, u1, w1, h, brick = "#8a4a34", kind = "row", o = {}) { const lu = Math.abs(u1 - u0), lw = Math.abs(w1 - w0), c = P2((u0 + u1) / 2, (w0 + w1) / 2), ry = -Math.atan2(UA.z, UA.x), bay = o.bay || 3.2, fl = o.floor || 3.6;
  const g = new THREE.BoxGeometry(lu, h, lw), uv = g.attributes.uv; const faceDims = [[lw, h], [lw, h], [lu, lw], [lu, lw], [lu, h], [lu, h]]; for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(faceDims[f][0] / bay)), uv.getY(i) * Math.max(1, Math.round(faceDims[f][1] / fl))); }
  const m = new THREE.Mesh(g, facadeMat(brick, kind)); m.position.set(c.x, h / 2, c.z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; scene.add(m);
  const cap = box(lu + 0.6, 0.55, lw + 0.6, CORNICE, c.x, h + 0.2, c.z, ry); const roof = box(lu, 0.1, lw, TAR, c.x, h + 0.05, c.z, ry); const base = box(lu + 0.12, 0.9, lw + 0.12, STONE, c.x, 0.45, c.z, ry);
  if (o.chimneys) { const r = mulberry(Math.round(u0 * 13 + w0)); for (let k = 0; k < o.chimneys; k++) { const p = P2(u0 + (k + 0.5) * lu / o.chimneys, w0 + (r() - 0.5) * lw * 0.5); box(0.7, 1.6, 0.9, facadeMat(brick, "plain"), p.x, h + 0.8, p.z, ry); } }
  return m; }
function shed(u0, w0, u1, w1, h, ridgeAlongU = true) { const lu = Math.abs(u1 - u0), lw = Math.abs(w1 - w0), c = P2((u0 + u1) / 2, (w0 + w1) / 2), ry = -Math.atan2(UA.z, UA.x); const m = new THREE.Mesh(new THREE.BoxGeometry(lu, h, lw), facadeMat("#8a6a4a", "clap")); m.position.set(c.x, h / 2, c.z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; scene.add(m);
  const span = ridgeAlongU ? lw : lu, len = ridgeAlongU ? lu : lw, sh = new THREE.Shape([new THREE.Vector2(-span / 2 - 0.3, 0), new THREE.Vector2(span / 2 + 0.3, 0), new THREE.Vector2(0, span * 0.35)]), rf = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: len + 0.4, bevelEnabled: false }).translate(0, 0, -(len + 0.4) / 2), ROOFM);
  rf.position.set(c.x, h, c.z); rf.rotation.y = ry + (ridgeAlongU ? Math.PI / 2 : 0); rf.castShadow = true; scene.add(rf); }
// the South End's signature house: a four-storey brick row house with a rounded bow front, brownstone steps up to a raised first floor,
// and a steep slate mansard roof with dormer windows (most of the South End was built this way in the 1850s-70s)
const SLATE = M(0x4a4650, { roughness: 0.8 }), BROWN = M(0x6a4a3a, { roughness: 0.9 });
function mansard(u0, u1, w0, w1, y, hgt, mat = SLATE) { const lu = Math.abs(u1 - u0), d = Math.abs(w1 - w0), c = P2((u0 + u1) / 2, (w0 + w1) / 2), ry = -Math.atan2(UA.z, UA.x), inset = Math.min(1.4, d * 0.18);
  const sh = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(d / 2 - inset, hgt), new THREE.Vector2(-d / 2 + inset, hgt)]), g = new THREE.ExtrudeGeometry(sh, { depth: lu, bevelEnabled: false }).translate(0, 0, -lu / 2).rotateY(Math.PI / 2);
  const m = new THREE.Mesh(g, mat); m.position.set(c.x, y, c.z); m.rotation.y = ry; m.castShadow = true; scene.add(m); }
function rowhouses(u0, n, wFront, depth, floors, brick, rng) { const W = 5.6, h = floors * 3.4 + 1.2, ry = -Math.atan2(UA.z, UA.x), back = wFront - depth;
  for (let k = 0; k < n; k++) { const ua = u0 + k * W, ub = ua + W, um = (ua + ub) / 2; bldg(ua, back, ub, wFront, h, brick, "row", { bay: W / 3, floor: 3.4 });
    const bow = new THREE.CylinderGeometry(1.9, 1.9, h - 1.2, 12, 1, true, 0, Math.PI), uv = bow.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * floors); const bm = new THREE.Mesh(bow, facadeMat(brick, "row")), bp = P2(um, wFront, (h - 1.2) / 2 + 1.2); bm.position.copy(bp); bm.rotation.y = ry - Math.PI / 2; bm.castShadow = true; scene.add(bm);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 0.4, 12, 1, false, 0, Math.PI), CORNICE); cap.position.copy(P2(um, wFront, h - 0.1)); cap.rotation.y = ry - Math.PI / 2; scene.add(cap);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 1.95, 1.2, 12, 1, false, 0, Math.PI), BROWN); base.position.copy(P2(um, wFront, 0.6)); base.rotation.y = ry - Math.PI / 2; scene.add(base);
    const sp = P2(ub - 0.9, wFront + 1.5); box(1.5, 1.2, 3.0, BROWN, sp.x, 0.6, sp.z, ry); for (let st = 0; st < 3; st++) { const q = P2(ub - 0.9, wFront + 1.5 + 1.0 + st * 0.35); box(1.5, 0.15, 0.35, BROWN, q.x, 1.05 - st * 0.35, q.z, ry); }
    const dp = P2(um, wFront - 0.7, h + 1.5); box(1.2, 1.5, 0.9, facadeMat(brick, "clap"), dp.x, dp.y, dp.z, ry); box(1.4, 0.15, 1.1, SLATE, dp.x, dp.y + 0.82, dp.z, ry);
    const ch = P2(ua + 0.4, (wFront + back) / 2, h + 3.2); box(0.6, 1.6, 1.2, facadeMat(brick, "plain"), ch.x, ch.y, ch.z, ry); }
  mansard(u0, u0 + n * W, back, wFront, h, 3.2); }
// a building with the exact footprint drawn in the atlas (pink is brick or stone, yellow is wood); walls get window bays at their real size
const FACADE_X = new Map();
function mapBldg(pts, h, brick, kind, o = {}) { const P = pts.map(([x, y]) => (o.crop ? fromCrop(x, y) : fromPlate(x, y))), bay = o.bay || 3.3, fl = o.floor || 3.6, pos = [], uv = [];
  let area = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; area += a.x * b.z - b.x * a.z; } const cw = area > 0;
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], L = a.distanceTo(b), u1 = Math.max(1, Math.round(L / bay)), v1 = Math.max(1, Math.round(h / fl)), [p, q] = cw ? [b, a] : [a, b];
    pos.push(p.x, 0, p.z, q.x, 0, q.z, q.x, h, q.z, p.x, 0, p.z, q.x, h, q.z, p.x, h, p.z); uv.push(0, 0, u1, 0, u1, v1, 0, 0, u1, v1, 0, v1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, o.mat || facadeMat(brick, kind)); m.castShadow = m.receiveShadow = true; scene.add(m);
  const sh = new THREE.Shape(P.map(p => new THREE.Vector2(p.x, -p.z))), roof = new THREE.Mesh(new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2), o.roofMat || TAR); roof.position.y = h; scene.add(roof);
  if (o.gable) { const a = P[0], b = P[1], c = P[2], len = a.distanceTo(b), span = b.distanceTo(c), mid = a.clone().add(c).multiplyScalar(0.5), sh2 = new THREE.Shape([new THREE.Vector2(-span / 2 - 0.3, 0), new THREE.Vector2(span / 2 + 0.3, 0), new THREE.Vector2(0, span * 0.33)]), rf = new THREE.Mesh(new THREE.ExtrudeGeometry(sh2, { depth: len + 0.6, bevelEnabled: false }).translate(0, 0, -(len + 0.6) / 2), o.roofMat || ROOFM);
    rf.position.set(mid.x, h, mid.z); rf.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); rf.castShadow = true; scene.add(rf); }
  if (!o.gable && !o.noCornice) for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], L = a.distanceTo(b); const c = box(L + 0.5, 0.5, 0.5, CORNICE, (a.x + b.x) / 2, h + 0.15, (a.z + b.z) / 2); c.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); }
  if (o.mansard) { const c = P.reduce((s, p) => s.add(p), V3(0, 0, 0)).multiplyScalar(1 / P.length); const sh3 = new THREE.Shape(P.map(p => new THREE.Vector2(p.x, -p.z))), mg = new THREE.ExtrudeGeometry(sh3, { depth: 2.8, bevelEnabled: false }); mg.rotateX(-Math.PI / 2); const pa = mg.attributes.position; for (let i = 0; i < pa.count; i++) if (pa.getY(i) > 1) { pa.setX(i, lerpN(pa.getX(i), c.x, 0.12)); pa.setZ(i, lerpN(pa.getZ(i), c.z, 0.12)); } mg.computeVertexNormals(); const mm = new THREE.Mesh(mg, SLATE); mm.position.y = h; mm.castShadow = true; scene.add(mm); }
  if (o.chimneys) for (const [x, y, ch] of o.chimneys) { const c = o.crop ? fromCrop(x, y) : fromPlate(x, y), st = new THREE.Mesh(new THREE.CylinderGeometry(ch > 25 ? 1.2 : 0.7, ch > 25 ? 1.8 : 0.9, ch, 12), facadeMat("#7a4434", "plain")); st.position.set(c.x, ch / 2, c.z); st.castShadow = true; scene.add(st); (window.SMOKE_AT = window.SMOKE_AT || []).push(V3(c.x, ch + 0.5, c.z)); }
  return m; }
const WOOD_DARK = M(0x4e4238, { roughness: 0.95 }), WOOD_GREY = M(0x8a8478, { roughness: 0.95 });
{ // the ground outside the park: streets, and vacant lots grown up in weeds (most of the land round the park was still unbuilt in 1903)
  const lotT = tex(256, 256, (g, w, h) => { g.fillStyle = "#7a7458"; g.fillRect(0, 0, w, h); const r = mulberry(31); for (let i = 0; i < 4000; i++) { const v = r(); g.fillStyle = v < 0.4 ? "#6a6a44" : v < 0.7 ? "#8a8060" : v < 0.85 ? "#5a6a3a" : "#9a8a6a"; g.fillRect(r() * w, r() * h, 2 + r() * 3, 1 + r() * 3); } }, [120, 120]);
  const vac = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: lotT, roughness: 1 })); vac.position.y = -0.06; vac.receiveShadow = true; scene.add(vac);
  const strip = (a, b, w, mat, y = -0.03) => { const L = a.distanceTo(b), m = new THREE.Mesh(new THREE.PlaneGeometry(L, w).rotateX(-Math.PI / 2), mat); m.position.copy(a).add(b).multiplyScalar(0.5).setY(y); m.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); m.receiveShadow = true; scene.add(m); return m; };
  const STREET = new THREE.MeshStandardMaterial({ map: streetT, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 }), GRASS2 = M(0x5a7a3a, { polygonOffset: true, polygonOffsetFactor: -2 }), WALK = M(0xa8a090, { polygonOffset: true, polygonOffsetFactor: -1 });
  // Huntington Avenue: two roadways either side of the grass reservation with the trolley tracks, and brick sidewalks
  const hA = HUNT_S[0], hB = HUNT_S[1], off = (p, d) => p.clone().addScaledVector(HUNT_N, -d), hw = 30.5;
  strip(off(hA, -hw / 2), off(hB, -hw / 2), hw, STREET); strip(off(hA, -hw / 2), off(hB, -hw / 2), 8, GRASS2, -0.02); strip(off(hA, -1.6), off(hB, -1.6), 2.6, WALK, -0.025); strip(off(hA, -hw + 1.6), off(hB, -hw + 1.6), 2.8, WALK, -0.025);
  for (const o of [-13.2, -14.6, -16.4, -17.8]) { const a = off(hA, o), b = off(hB, o), m = box(a.distanceTo(b), 0.04, 0.07, MAT.iron, (a.x + b.x) / 2, 0.02, (a.z + b.z) / 2); m.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); }
  { const L = hA.distanceTo(hB); for (let s = 0; s < L; s += 32) { const p = off(hA.clone().addScaledVector(HUNT_DIR, s), -hw / 2); box(0.22, 7.5, 0.22, MAT.wood, p.x, 3.75, p.z); const arm = box(5.5, 0.12, 0.12, MAT.wood, p.x, 7.2, p.z); arm.rotation.y = -Math.atan2(HUNT_N.z, HUNT_N.x); } }
  for (const [s, k] of [[180, 0], [330, 1]]) { const c = off(hA.clone().addScaledVector(HUNT_DIR, s), k ? -17.1 : -13.9), car = new THREE.Group(); car.position.set(c.x, 0, c.z); car.rotation.y = -Math.atan2(HUNT_DIR.z, HUNT_DIR.x); scene.add(car);
    box(10, 2.4, 2.4, M(0x6a4a24), 0, 1.6, 0, 0, car); box(10.4, 0.3, 2.6, M(0x3a3028), 0, 3.0, 0, 0, car); box(9.6, 0.9, 2.42, M(0xd8c8a0), 0, 2.2, 0, 0, car); const pole = box(0.05, 3, 0.05, MAT.iron, 2, 4.4, 0, 0, car); pole.rotation.z = 0.6; }
  // Rogers Avenue over the Stony Brook culvert, and New Gravelly Point Road along the railroad
  strip(ROGERS_L[0], ROGERS_L[1], 18, STREET); strip(ROAD_L[0], ROAD_L[1], 12, STREET); strip(ROAD_L[1], ROAD_L[2], 12, STREET);
  // the Boston & Providence Railroad yards beyond the road
  const rd = ROAD_L[1].clone().sub(ROAD_L[0]).normalize(), rn = V3(rd.z, 0, -rd.x), r = mulberry(5); { const m = ROAD_L[1].clone().lerp(ROAD_L[0], 0.3); if (inLot(m.x + rn.x * 15, m.z + rn.z * 15)) rn.negate(); }
  for (let k = 0; k < 9; k++) { const o = 22 + k * 4.6, a = ROAD_L[0].clone().addScaledVector(rn, o).addScaledVector(rd, -100), b = ROAD_L[1].clone().addScaledVector(rn, o).addScaledVector(rd, 200); for (const e of [-0.72, 0.72]) { const pa = a.clone().addScaledVector(rn, e), pb = b.clone().addScaledVector(rn, e), m = box(pa.distanceTo(pb), 0.12, 0.08, MAT.iron, (pa.x + pb.x) / 2, 0.08, (pa.z + pb.z) / 2); m.rotation.y = -Math.atan2(pb.z - pa.z, pb.x - pa.x); }
    for (let s = r() * 30; s < a.distanceTo(b); s += 14 + r() * 40) { if (r() < 0.5) continue; const c = a.clone().addScaledVector(rd, s), fc = box(11, 3.2, 2.8, M([0x6a3424, 0x5a3020, 0x4a3a30, 0x7a4a2a][r() * 4 | 0]), c.x, 1.9, c.z); fc.rotation.y = -Math.atan2(rd.z, rd.x); } } }
const BR = ["#8a4a34", "#7a3e2e", "#94563c", "#6e4434", "#9a6a4a"];
// across Huntington Avenue
// the Massachusetts Fireproof Storage & Warehouse Co. (Andrews, Jaques & Rantoul, 1896), from its photograph: a huge dark-red brick block with tiny windows far apart, the company's name painted across the top
facadeBuilding([[430, 292], [562, 326], [547, 398], [416, 362]].map(([x, y]) => fromPlate(x, y)), 31, { brick: "#7e3c2c", mortar: "#6a5a4e", stone: "#8a5444", floors: 8, bayW: 5.2, winW: 0.55, winH: 0.32, frame: "#5a4a40", attic: 2.4, lettering: [{ text: "MASSACHUSETTS FIREPROOF STORAGE AND WAREHOUSE COMPANY", size: 1.15, y: 29.2, color: "#e8e0cc" }] });
mapBldg([[524, 266], [556, 275], [552, 292], [520, 284]], 10, "#8a4a34", "row");
// Tufts Medical College (1901), from the photograph of the crowd at the entrance: pale brick, four storeys over a stone basement, windows in pairs, a central entrance under a porch
{ const P = [[205, 410], [275, 412], [300, 466], [268, 535], [242, 522], [220, 474]].map(([x, y]) => fromPlate(x, y)); let near = 0, bd = 1e9; P.forEach((p, i) => { const q = P[(i + 1) % P.length], m = p.clone().add(q).multiplyScalar(0.5), d = m.distanceTo(GATES[0].c); if (d < bd) { bd = d; near = i; } });
  const fo = []; fo[near] = { door: [P[near].distanceTo(P[(near + 1) % P.length]) / 2, 2.6, 3.4] }; facadeBuilding(P, 19, { brick: "#c0aa86", mortar: "#a89880", stone: "#ddd2ba", floors: 4, base: 2.0, baseColor: "#b8ae98", bands: [2.0], bayW: 4.2, pairs: true, winW: 0.75, winH: 0.6, attic: 1.2 }, fo);
  const a = P[near], b = P[(near + 1) % P.length], m = a.clone().add(b).multiplyScalar(0.5), t = b.clone().sub(a).normalize(), cen = P.reduce((s2, p) => s2.add(p), V3(0, 0, 0)).multiplyScalar(1 / P.length); let n = V3(t.z, 0, -t.x); if (n.dot(m.clone().sub(cen)) < 0) n.negate();
  const ry = -Math.atan2(t.z, t.x); const pc = m.clone().addScaledVector(n, 1.6); box(5.2, 0.3, 3.0, M(0xd0c6ae), pc.x, 3.9, pc.z, ry); for (const sx of [-1, 1]) { const q = pc.clone().addScaledVector(t, sx * 2.3).addScaledVector(n, 1.2); const col = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 3.8, 12), M(0xd8ceb6)); col.position.set(q.x, 1.9, q.z); scene.add(col); } for (let k = 0; k < 4; k++) { const q = m.clone().addScaledVector(n, 3.2 + k * 0.35); box(4.4, 0.18, 0.4, M(0xb8ae98), q.x, 0.9 - k * 0.22, q.z, ry); } }
mapBldg([[862, 68], [892, 72], [1010, 245], [1040, 385], [1010, 392], [982, 255], [868, 98]], 13, "#8a4a34", "row", { bay: 2.8, floor: 3.4, mansard: true });   // the row houses on Gainsborough Street
mapBldg([[1022, 385], [1068, 392], [1066, 445], [1024, 440]], 15, "#8a8478", "plain", { gable: true, mat: M(0x8a8478) });   // the Church of the Messiah
mapBldg([[875, 455], [1065, 515], [1060, 545], [870, 485]], 12, "#7a3e2e", "row", { bay: 2.8, floor: 3.4, mansard: true });
mapBldg([[880, 540], [970, 560], [960, 600], [880, 585]], 6, "#8a6a4a", "clap", { mat: WOOD_GREY });   // Connecticut River Lumber Co.
mapBldg([[985, 575], [1085, 605], [1080, 640], [980, 620]], 14, "#94563c", "row");
mapBldg([[1120, 495], [1370, 495], [1370, 560], [1120, 560]], 13, "#8a4a34", "row", { bay: 2.8, floor: 3.4, mansard: true });
mapBldg([[1060, 270], [1100, 270], [1100, 450], [1060, 450]], 13, "#7a3e2e", "row", { mansard: true }); mapBldg([[1160, 230], [1200, 230], [1200, 455], [1160, 455]], 13, "#94563c", "row", { mansard: true }); mapBldg([[1250, 200], [1300, 200], [1300, 455], [1250, 455]], 13, "#8a4a34", "row", { mansard: true });
facadeBuilding([[1125, 575], [1290, 575], [1290, 640], [1125, 640]].map(([x, y]) => fromPlate(x, y)), 15, { brick: "#94563c", stone: "#d4c8b0", floors: 3, base: 1.5, bands: [1.5], bayW: 3.4, attic: 1.2 });   // Children's Hospital
// Symphony Hall (McKim, Mead & White, 1900), after the architect's rendering: red brick and white stone, tall arched windows, and on Huntington Avenue a temple front: a portico of columns under a pediment
{ const P = [[1378, 505], [1470, 505], [1470, 640], [1378, 640]].map(([x, y]) => fromPlate(x, y)); facadeBuilding(P, 22, { brick: "#8a3a2a", stone: "#e4dccc", floors: 2, base: 4.5, baseColor: "#e0d8c6", bands: [4.5, 13], bayW: 5, winW: 2.2, winH: 0.7, arch: true, archAll: true, attic: 2.5 });
  const a = P[2], b = P[3], m = a.clone().add(b).multiplyScalar(0.5), t = b.clone().sub(a).normalize(), n = V3(t.z, 0, -t.x), cen = P.reduce((s2, p) => s2.add(p), V3(0, 0, 0)).multiplyScalar(0.25); if (n.dot(m.clone().sub(cen)) < 0) n.negate(); const ry = -Math.atan2(t.z, t.x), WH = M(0xe8e0d0);
  for (let k = 0; k < 6; k++) { const q = m.clone().addScaledVector(t, (k - 2.5) * 3.2).addScaledVector(n, 4); const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 12, 16), WH); col.position.set(q.x, 6, q.z); col.castShadow = true; scene.add(col); }
  const ent = m.clone().addScaledVector(n, 4); box(20, 1.4, 6, WH, ent.x, 12.7, ent.z, ry); const ped = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-10.5, 0), new THREE.Vector2(10.5, 0), new THREE.Vector2(0, 4.2)]), { depth: 6.5, bevelEnabled: false }).translate(0, 0, -3.25), WH); ped.position.set(ent.x, 13.4, ent.z); ped.rotation.y = ry; ped.castShadow = true; scene.add(ped);
  for (let k = 0; k < 5; k++) { const q = m.clone().addScaledVector(n, 7.5 + k * 0.45); box(22, 0.2, 0.45, WH, q.x, 0.9 - k * 0.2, q.z, ry); } }
// on the park's side of the avenue, east of the grounds
facadeBuilding([[1003, 700], [1088, 700], [1088, 830], [1003, 830]].map(([x, y]) => fromPlate(x, y)), 19, { brick: "#8a4632", stone: "#d8ccb4", floors: 4, base: 2.2, baseColor: "#cfc4ac", bands: [2.2, 15], bayW: 3.4, winW: 1.0, winH: 0.6, arch: true, attic: 1.4 });   // New England Conservatory of Music (1902)
mapBldg([[957, 880], [1085, 880], [1085, 1045], [957, 1045]], 8, "#4e4238", "clap", { mat: WOOD_DARK, gable: true });   // Boston Elevated Railway, wooden building
mapBldg([[1112, 700], [1135, 700], [1135, 1050], [1112, 1050]], 12, "#7a3e2e", "row", { mansard: true });
mapBldg([[1195, 940], [1225, 925], [1375, 1080], [1345, 1110]], 7, "#4e4238", "clap", { crop: true, mat: WOOD_DARK, gable: true });   // the barn behind the right-field fence
mapBldg([[1290, 1160], [1330, 1160], [1330, 1192], [1290, 1192]], 4, "", "", { crop: true, mat: WOOD_GREY, noCornice: true });
// the railroad: repair shops and roundhouse (brick), sheds along the road (wood)
mapBldg([[368, 932], [565, 932], [565, 972], [368, 972]], 9, "#7a4434", "low", { bay: 3.0, floor: 4.5, chimneys: [[470, 952, 30], [530, 945, 22]] });
mapBldg([[470, 895], [575, 895], [575, 930], [470, 930]], 9, "#6e4434", "low", { bay: 3.0, floor: 4.5 });
mapBldg([[172, 995], [287, 995], [287, 1018], [172, 1018]], 7, "#7a4434", "low"); mapBldg([[62, 965], [143, 965], [143, 1015], [62, 1015]], 6, "", "", { mat: WOOD_GREY, gable: true });
mapBldg([[600, 1335], [860, 1213], [872, 1238], [612, 1358]], 5, "", "", { crop: true, mat: WOOD_GREY, gable: true }); mapBldg([[855, 1200], [920, 1175], [945, 1232], [880, 1258]], 5, "", "", { crop: true, mat: WOOD_GREY, gable: true });
{ const C = fromPlate(657, 935), R0 = 9, R1 = 30, base = Math.atan2(fromPlate(700, 935).z - C.z, fromPlate(700, 935).x - C.x); for (let k = 0; k < 15; k++) { const a = base + 0.75 + k * (Math.PI * 2 - 1.5) / 14, mid = (R0 + R1) / 2, p = V3(C.x + Math.cos(a) * mid, 0, C.z + Math.sin(a) * mid);
    box(R1 - R0, 7, 5.6, facadeMat("#5e3a2e", "plain"), p.x, 3.5, p.z, -a); box(R1 - R0 + 0.6, 0.4, 6.0, ROOFM, p.x, 7.2, p.z, -a); const j = V3(C.x + Math.cos(a) * (R0 + 6), 0, C.z + Math.sin(a) * (R0 + 6)); box(0.8, 2.2, 0.8, M(0x2a2a2a), j.x, 8.4, j.z, -a); }
  const tt = new THREE.Mesh(new THREE.CylinderGeometry(R0 - 1, R0 - 1, 0.3, 32), M(0x4a4440)); tt.position.set(C.x, 0.05, C.z); scene.add(tt);
  const wt = fromPlate(592, 889); for (const [dx, dz] of [[-1.6, -1.6], [1.6, -1.6], [1.6, 1.6], [-1.6, 1.6]]) box(0.25, 12, 0.25, MAT.wood, wt.x + dx, 6, wt.z + dz); const tk = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 5, 16), M(0x6a5a4a)); tk.position.set(wt.x, 14.5, wt.z); tk.castShadow = true; scene.add(tk); const cone = new THREE.Mesh(new THREE.ConeGeometry(3.3, 1.8, 16), M(0x4a4440)); cone.position.set(wt.x, 17.9, wt.z); scene.add(cone);
  const st = fromPlate(610, 960), sm = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.8, 28, 12), facadeMat("#7a4434", "plain")); sm.position.set(st.x, 14, st.z); scene.add(sm); window.SMOKE_AT.push(V3(st.x, 28.5, st.z)); }
// small wooden houses by Rogers Avenue
mapBldg([[90, 758], [110, 758], [110, 776], [90, 776]], 6, "", "", { mat: WOOD_GREY, gable: true }); mapBldg([[116, 762], [134, 762], [134, 778], [116, 778]], 6, "", "", { mat: WOOD_GREY, gable: true });
// the city further off, beyond the atlas plate: the Back Bay and South End to the north and east as plain blocks of brick
{ const r = mulberry(77); for (let x = -900; x <= 900; x += 40) for (let z = -900; z <= 900; z += 40) { const p = V3(x, 0, z), d = p.length(); if (d < 520 || r() < 0.2) continue; const ang = Math.atan2(x, -z); if (ang > -2.2 && ang < -0.9 && d < 700) continue;
    const h = (3 + (r() * 3 | 0)) * 3.6, w = 24 + r() * 10, dd = 24 + r() * 10; const m = box(w, h, dd, facadeMat(BR[r() * BR.length | 0], "row"), x, h / 2, z); const g = m.geometry.attributes.uv; for (let i = 0; i < g.count; i++) g.setXY(i, g.getX(i) * 7, g.getY(i) * Math.round(h / 3.6)); } }
