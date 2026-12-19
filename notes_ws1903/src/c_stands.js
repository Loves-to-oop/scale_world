DIAG.stage("building the stands");

// ---------- the stands, traced from the 1902 atlas: a horseshoe of wooden stands round home plate ----------
// The covered grand stand is the curved section behind the plate; the open bleachers are the two wings, up the third-base side and out along
// the first-base side beside New Gravelly Point Road. The gaps between them are the passages in from outside. Each section is a strip between
// its front (field side) and back edge as drawn on the map; its rows of benches step up from front to back.
const SECTIONS = [], SEATS = [], WHITEWALL = M(0xe8e6dc); let _archM = null; const ARCHM = t => _archM || (_archM = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }));
const STRIPS = [{ name: "third-base bleachers", I: [[330, 820], [485, 548]], O: [[240, 795], [435, 473]], rows: 18, roof: false, stairEnds: [0, 1] },
  { name: "grand stand", I: [[318, 840], [298, 920], [305, 1000], [330, 1050], [395, 1098]], O: [[205, 800], [178, 900], [190, 1010], [240, 1110], [345, 1205]], rows: 22, roof: true, narrowEnd: 1 },
  { name: "first-base bleachers", I: [[405, 1105], [500, 1125], [600, 1125], [700, 1105], [780, 1068]], O: [[388, 1190], [480, 1205], [600, 1200], [700, 1180], [812, 1145]], rows: 16, roof: false, stairEnds: [1] }];
// as the September 1903 panorama shows: the seats start above a solid, head-high whitewashed wall; you reach them from behind, up stairs from the
// passages to a walkway along the front, then by the aisle staircases in the grand stand, or simply across the benches in the bleachers
const RH = 0.36, F0 = 0.12, FW = 0.02, B0 = 1.6;
// the height of the floor anywhere in the stands, kept on a 20-cm grid
const RAS = { x0: -100, z0: -70, cell: 0.2, nx: 0, nz: 0, h: null }; RAS.nx = Math.ceil(200 / RAS.cell); RAS.nz = Math.ceil(190 / RAS.cell); RAS.h = new Float32Array(RAS.nx * RAS.nz);
function rasterPoly(P, hgt) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of P) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  for (let i = Math.max(0, Math.floor((x0 - RAS.x0) / RAS.cell)); i <= Math.min(RAS.nx - 1, Math.ceil((x1 - RAS.x0) / RAS.cell)); i++) for (let j = Math.max(0, Math.floor((z0 - RAS.z0) / RAS.cell)); j <= Math.min(RAS.nz - 1, Math.ceil((z1 - RAS.z0) / RAS.cell)); j++) { const x = RAS.x0 + (i + 0.5) * RAS.cell, z = RAS.z0 + (j + 0.5) * RAS.cell; if (inPoly(P, x, z)) RAS.h[j * RAS.nx + i] = Math.max(RAS.h[j * RAS.nx + i], hgt); } }
const lerpLine = (A, B, f) => A.map((a, i) => a.clone().lerp(B[i], f));
function polyLen(L) { let d = 0; for (let i = 1; i < L.length; i++) d += L[i].distanceTo(L[i - 1]); return d; }
function alongLine(L, s) { for (let i = 1; i < L.length; i++) { const d = L[i].distanceTo(L[i - 1]); if (s <= d || i === L.length - 1) { const t = Math.min(1, s / d); return [L[i - 1].clone().lerp(L[i], t), L[i].clone().sub(L[i - 1]).normalize()]; } s -= d; } return [L[L.length - 1].clone(), V3(1, 0, 0)]; }
function buildStrip(def) { const I = def.I.map(([x, y]) => fromCrop(x, y)), O = def.O.map(([x, y]) => fromCrop(x, y)), n = def.rows, S = { name: def.name, I, O, rows: n, rowH: RH, roof: def.roof }; SECTIONS.push(S);
  const toField = (I[0].clone().add(I[I.length - 1]).multiplyScalar(0.5)).sub(O[0].clone().add(O[O.length - 1]).multiplyScalar(0.5)).normalize();
  const pos = [], quad = (a, b, c, d) => pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z), seatPos = [];
  const fAt = k => F0 + (1 - F0) * k / n; const AIS = def.roof; S.rowLine = (k, frac = 0.55) => lerpLine(I, O, fAt(k + frac));
  const FR0 = lerpLine(I, O, F0), LF0 = polyLen(FR0), GAPF = []; if (AIS) for (let s0 = 6; s0 < LF0 - 3; s0 += 10) GAPF.push(s0 / LF0);
  { const A = lerpLine(I, O, FW), B = lerpLine(I, O, F0); for (let i = 0; i < A.length - 1; i++) { quad(A[i].clone().setY(B0), A[i + 1].clone().setY(B0), B[i + 1].clone().setY(B0), B[i].clone().setY(B0)); quad(A[i].clone().setY(0), A[i + 1].clone().setY(0), A[i + 1].clone().setY(B0), A[i].clone().setY(B0)); } rasterPoly([...A, ...B.slice().reverse()], B0); }
  for (let k = 0; k < n; k++) { const A = lerpLine(I, O, fAt(k)), B = lerpLine(I, O, fAt(k + 1)), y0 = B0 + k * RH, y1 = B0 + (k + 1) * RH;
    for (let i = 0; i < A.length - 1; i++) { const a0 = A[i].clone().setY(y1), a1 = A[i + 1].clone().setY(y1), b1 = B[i + 1].clone().setY(y1), b0 = B[i].clone().setY(y1); quad(a0, a1, b1, b0); quad(A[i].clone().setY(y0), A[i + 1].clone().setY(y0), a1, a0); }
    rasterPoly([...A, ...B.slice().reverse()], y1);
    // the benches along the row, and a seat every 56 cm
    const C = S.rowLine(k), L = polyLen(C); for (let s = 0.4; s < L - 0.4; s += 0.56) { if (GAPF.some(f => Math.abs(s - f * L) < 0.85)) continue; const [p, t] = alongLine(C, s); let nrm = V3(-t.z, 0, t.x); if (nrm.dot(toField) < 0) nrm.negate(); SEATS.push({ p: p.setY(y1 + 0.42), face: Math.atan2(-nrm.x, -nrm.z), sec: def.name, row: k, taken: false }); }
    const Bn = lerpLine(I, O, fAt(k + 0.5)), Bn2 = lerpLine(I, O, fAt(k + 0.62)); for (let i = 0; i < Bn.length - 1; i++) { const a = Bn[i].clone().setY(y1 + 0.42), b = Bn[i + 1].clone().setY(y1 + 0.42), c = Bn2[i + 1].clone().setY(y1 + 0.42), d = Bn2[i].clone().setY(y1 + 0.42); seatPos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x7a6448, roughness: 0.9, side: THREE.DoubleSide })); m.receiveShadow = true; m.castShadow = true; scene.add(m);
  const gb = new THREE.BufferGeometry(); gb.setAttribute("position", new THREE.Float32BufferAttribute(seatPos, 3)); gb.computeVertexNormals(); const mb = new THREE.Mesh(gb, new THREE.MeshStandardMaterial({ color: 0x5a4a38, roughness: 0.85, side: THREE.DoubleSide })); scene.add(mb);
  const top = B0 + n * RH, hb = def.roof ? top + 3.2 : top + 1.1, wall = (a, b, h, mat, front) => { const L = a.distanceTo(b); if (L < 0.05) return; const bg = new THREE.BoxGeometry(L, h, front ? 0.1 : 0.25), uv = bg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * L / 7); const w = new THREE.Mesh(bg, mat); w.position.copy(a).add(b).multiplyScalar(0.5).setY(h / 2); w.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); w.castShadow = w.receiveShadow = true; scene.add(w); if (!front) WALLS.push({ a: a.clone(), b: b.clone(), h: 20 }); };
  // the back wall (on the grand stand, the row of round arches the 1903 panorama shows), the ends, and a low white wall along the front
  const archT = tex(256, 128, (gg, w, h) => { gg.fillStyle = "#8a8070"; gg.fillRect(0, 0, w, h); gg.fillStyle = "#2a2622"; for (let k = 0; k < 2; k++) { const cx = 64 + k * 128; gg.beginPath(); gg.moveTo(cx - 34, h - 10); gg.lineTo(cx - 34, 58); gg.arc(cx, 58, 34, Math.PI, 0); gg.lineTo(cx + 34, h - 10); gg.fill(); } });
  for (let i = 0; i < O.length - 1; i++) wall(O[i], O[i + 1], hb, def.roof ? [MAT.board, MAT.board, MAT.board, MAT.board, ARCHM(archT), ARCHM(archT)] : MAT.board);
  wall(I[0].clone().lerp(O[0], F0), O[0], top + 0.4, MAT.board); wall(I[I.length - 1].clone().lerp(O[O.length - 1], F0), O[O.length - 1], top + 0.4, MAT.board); wall(I[0], I[0].clone().lerp(O[0], FW), B0 + 0.95, WHITEWALL); wall(I[I.length - 1], I[I.length - 1].clone().lerp(O[O.length - 1], FW), B0 + 0.95, WHITEWALL);
  // the solid whitewashed wall along the front, head-high, as in the photograph
  const FR = lerpLine(I, O, FW * 0.5); for (let i = 0; i < FR.length - 1; i++) { const L = FR[i].distanceTo(FR[i + 1]), N = Math.max(1, Math.ceil(L / 3)); for (let k = 0; k < N; k++) { const a = FR[i].clone().lerp(FR[i + 1], k / N), b = FR[i].clone().lerp(FR[i + 1], (k + 1) / N); wall(a, b, B0 + 0.95, WHITEWALL, true); WALLS.push({ a: a.clone(), b: b.clone(), h: 3 }); } }
  // the aisle staircases in the grand stand (lighter boards)
  const AISLE = M(0xa89878, { polygonOffset: true, polygonOffsetFactor: -2 }), ap = [];
  for (const fr of GAPF) for (let k = 0; k < n; k++) { const A = lerpLine(I, O, fAt(k)), B = lerpLine(I, O, fAt(k + 1)), LA = polyLen(A), LB = polyLen(B), y = B0 + (k + 1) * RH + 0.005; const [a0] = alongLine(A, LA * fr - 0.6), [a1] = alongLine(A, LA * fr + 0.6), [b1] = alongLine(B, LB * fr + 0.6), [b0] = alongLine(B, LB * fr - 0.6); ap.push(a0.x, y, a0.z, a1.x, y, a1.z, b1.x, y, b1.z, a0.x, y, a0.z, b1.x, y, b1.z, b0.x, y, b0.z); }
  if (ap.length) { const ag = new THREE.BufferGeometry(); ag.setAttribute("position", new THREE.Float32BufferAttribute(ap, 3)); ag.computeVertexNormals(); const am = new THREE.Mesh(ag, AISLE); am.receiveShadow = true; scene.add(am); }
  // stairs up through the passage beside each end of the section, from the back to the walkway at the front
  const STEP = M(0x8a7458); S.stairs = []; for (const end of (def.stairEnds || [0, 1])) { const ia = end ? I.length - 1 : 0, ib = end ? I.length - 2 : 1, tOut = I[ia].clone().sub(I[ib]).normalize(), d = I[ia].clone().sub(O[ia]).normalize(), sw = def.narrowEnd === end ? 0.9 : 1.4, W = I[ia].clone().lerp(O[ia], (FW + F0) / 2).addScaledVector(tOut, sw / 2 + 0.05), across = tOut.clone(), nS = Math.ceil(B0 / 0.2), ry = -Math.atan2(d.z, d.x);
    for (let k = 0; k < nS; k++) { const c = W.clone().addScaledVector(d, -(0.15 + k * 0.3)), h = B0 - (k + 0.5) * B0 / nS; const st = box(0.3, h, sw, STEP, c.x, h / 2, c.z, ry); st.castShadow = false;
      rasterPoly([c.clone().addScaledVector(d, -0.15).addScaledVector(across, -sw / 2), c.clone().addScaledVector(d, 0.15).addScaledVector(across, -sw / 2), c.clone().addScaledVector(d, 0.15).addScaledVector(across, sw / 2), c.clone().addScaledVector(d, -0.15).addScaledVector(across, sw / 2)], Math.max(0.01, h)); }
    rasterPoly([W.clone().addScaledVector(d, 0.6).addScaledVector(across, -sw / 2 - 0.1), W.clone().addScaledVector(d, -0.05).addScaledVector(across, -sw / 2 - 0.1), W.clone().addScaledVector(d, -0.05).addScaledVector(across, sw / 2), W.clone().addScaledVector(d, 0.6).addScaledVector(across, sw / 2)], B0);
    S.stairs.push(W.clone().addScaledVector(d, -(0.3 * nS + 1.2))); }
  S.aisles = GAPF.map(f => alongLine(FR0, f * LF0)[0]);
  if (def.roof) { const rf = 28 * FT, ridge = hb + 3.4, Fr = lerpLine(I, O, F0 * 0.4), Rg = lerpLine(I, O, 0.55), rp = [];
    for (let i = 0; i < Fr.length - 1; i++) { const a = Fr[i].clone().setY(rf), b = Fr[i + 1].clone().setY(rf), c = Rg[i + 1].clone().setY(ridge), d = Rg[i].clone().setY(ridge), e = O[i + 1].clone().setY(hb), f = O[i].clone().setY(hb); for (const [p, q, r, s] of [[a, b, c, d], [d, c, e, f]]) rp.push(p.x, p.y, p.z, q.x, q.y, q.z, r.x, r.y, r.z, p.x, p.y, p.z, r.x, r.y, r.z, s.x, s.y, s.z); }
    const rg = new THREE.BufferGeometry(); rg.setAttribute("position", new THREE.Float32BufferAttribute(rp, 3)); rg.computeVertexNormals(); const rm = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ color: 0x4a4846, roughness: 0.75, side: THREE.DoubleSide })); rm.castShadow = true; scene.add(rm);
    const L = polyLen(Fr); for (let s = 0; s <= L + 0.01; s += L / Math.ceil(L / 6)) { const [p] = alongLine(Fr, s); const cl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, rf, 8), MAT.col); cl.position.set(p.x, rf / 2, p.z); cl.castShadow = true; scene.add(cl); } }
  return S; }
for (const d of STRIPS) buildStrip(d);
const GS = 19;
// the wire screen behind home plate
{ const a = fromCrop(360, 790), b = fromCrop(345, 1010), L = a.distanceTo(b), mid = fromCrop(330, 900), scr = new THREE.Mesh(new THREE.PlaneGeometry(L, 7), new THREE.MeshStandardMaterial({ map: tex(64, 64, (g) => { g.strokeStyle = "rgba(40,40,40,0.9)"; g.lineWidth = 2; for (let i = -64; i <= 128; i += 8) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 64, 64); g.stroke(); g.beginPath(); g.moveTo(i, 64); g.lineTo(i + 64, 0); g.stroke(); } }, [L * 2, 14]), transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }));
  scr.position.copy(a).add(b).multiplyScalar(0.5).setY(3.5); scr.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); scene.add(scr); }
// the dugouts, as the 1903 World Series photograph shows Boston's: a whitewashed board shelter with a roof, open to the field, in front of the stands
const BENCH = {}; { const DUG = M(0xe4e0d4); const mk = (tm, S, frac) => { const [p, t] = alongLine(S.I, polyLen(S.I) * frac); let n = V3(-t.z, 0, t.x); const tf = V3(0, 0, 0).sub(p); if (n.dot(tf) < 0) n.negate(); const c = p.clone().addScaledVector(n, 3.0), ry = -Math.atan2(t.z, t.x);
    box(9, 2.3, 0.15, DUG, ...c.clone().addScaledVector(n, -1.0).toArray(), ry).position.y = 1.15; box(9.4, 0.12, 2.4, DUG, c.x, 2.35, c.z, ry); for (const s of [-1, 1]) { const e = c.clone().addScaledVector(t, s * 4.5); box(0.15, 2.3, 2.2, DUG, e.x, 1.15, e.z, ry); }
    box(8.6, 0.45, 0.45, MAT.wood, ...c.clone().addScaledVector(n, -0.6).toArray(), ry).position.y = 0.22; BENCH[tm] = { p: c.clone().addScaledVector(n, -0.55), along: t.clone(), back: n.clone().negate(), face: Math.atan2(-n.x, -n.z) }; };
  mk("BOS", SECTIONS[0], 0.22); mk("PIT", SECTIONS[2], 0.18); }
function floorAt(x, z) { const i = Math.floor((x - RAS.x0) / RAS.cell), j = Math.floor((z - RAS.z0) / RAS.cell); if (i >= 0 && j >= 0 && i < RAS.nx && j < RAS.nz) { const h = RAS.h[j * RAS.nx + i]; if (h > 0) return h; }
  const dm = Math.hypot(x - PM.x, z - PM.z); return dm < 2.9 ? 0.3 * clampN((2.9 - dm) / 1.3, 0, 1) : 0; }
