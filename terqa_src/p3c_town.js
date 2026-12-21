
// ---------- the rest of the town: a reconstruction, on the pattern of Haradum ----------
// Terqa's plan beyond the excavations is not known: the modern town of Ashara covers most of the mound. The town here follows the one
// Old Babylonian town of the Middle Euphrates dug almost whole, Haradum, 90 km downstream, a town of the 18th-17th centuries BC under the
// kings of Babylon and then of Hana (Kepinski-Lecomte, Haradum I, 1992): blocks of houses built wall to wall, two rows deep, between a
// main street about 2 m wide and lanes of 1-2 m, some of them dead ends; houses of 35 to 240 m2 (most 60-110), rooms on two or three sides
// of a central space, entered through a vestibule from the one street door; walls of square mud bricks 1.5-2 bricks thick, plastered with
// mud and straw; flat roofs reached by ladders (one stair was found); in the courts, bread ovens (tannurs) 70-80 cm across, hearths edged
// with bricks set on edge, low benches, jars sunk in the floor; waste water let out into the lanes, which had drains of river pebbles.
// Terqa was a capital, far older and bigger, which grew rather than being laid out: so the blocks here are irregular, cut across by older
// streets (the street in from the conjectural south gate, one from the plaza of Area C, and one round inside the walls), thick with houses
// near the temple and thinning to the west among walled gardens and pens. All of it is a reconstruction.
const STREETS = [[[Math.cos(GATE.a) * 300, Math.sin(GATE.a) * 300], [Math.cos(GATE.a) * 160, Math.sin(GATE.a) * 160], [-20, 30], [-60, -40]], [[AC.x + 4, AC.z + 26], [AC.x - 30, AC.z + 30], [Math.cos(GATE.a) * 230 + 20, Math.sin(GATE.a) * 230]],
  [[AC.x + 6, AC.z - 30], [AC.x - 20, AC.z - 60], [40, -60], [-60, -40]], Array.from({ length: 73 }, (_, k) => [Math.cos(k / 72 * TAU) * 300, Math.sin(k / 72 * TAU) * 300])].map(line);
const STREET_HW = [1.6, 1.4, 1.4, 1.3];   // half-widths: the street from the gate about 3 m, the others 2.6-2.8 m (Tell Harmal's main street: 3-4 m)
const RESERVED = [], GARDENS = [], PALMS_AT = [], PENS = [], DRAINS = [];
const reserve = (x0, x1, z0, z1) => RESERVED.push([x0, x1, z0, z1]);
const reserved = (x0, x1, z0, z1, m = 1) => RESERVED.some(([a0, a1, b0, b1]) => x1 + m > a0 && x0 - m < a1 && z1 + m > b0 && z0 - m < b1);
reserve(AC.x - 16, AC.x + 30, AC.z - 24, AC.z + 50);   // Area C, its plaza, the building across it
const onStreet = (x0, x1, z0, z1) => { for (let k = 0; k < STREETS.length; k++) { const S = STREETS[k], m = STREET_HW[k] + 0.4, nx = Math.max(1, Math.ceil((x1 - x0) / 1.4)), nz = Math.max(1, Math.ceil((z1 - z0) / 1.4));
  for (let q = 0; q <= nx; q++) { const x = x0 + (x1 - x0) * q / nx; if (S.d(x, z0) < m || S.d(x, z1) < m) return true; } for (let q = 0; q <= nz; q++) { const z = z0 + (z1 - z0) * q / nz; if (S.d(x0, z) < m || S.d(x1, z) < m) return true; } } return false; };
const HOUSES = [], HGRID = new Map();
const houseAt = (x, z) => { const L = HGRID.get(sgKey(Math.floor(x / 20), Math.floor(z / 20))); if (L) for (const H of L) if (x > H.x0 && x < H.x1 && z > H.z0 && z < H.z1) return H; return null; };

// ---------- a house ----------
// x0..x1, z0..z1: the plot, wall to wall with its neighbours; front: the side on the lane ("N", "S", "E", "W"); lanes: which other sides
// are on a lane (their walls a full 70 cm; walls shared with a neighbour are half of a party wall, 35 cm, so two make 70 cm)
function addHouse(x0, z0, x1, z1, front, lanes, R) {
  KIT_TOWN_ON = true;
  const alongX = front === "N" || front === "S", W = alongX ? x1 - x0 : z1 - z0, D = alongX ? z1 - z0 : x1 - x0;
  // local frame: u along the street front (0..W), v from the front wall in (0..D)
  const P = (u0, u1, v0, v1) => front === "N" ? [x0 + u0, x0 + u1, z0 + v0, z0 + v1] : front === "S" ? [x0 + u0, x0 + u1, z1 - v1, z1 - v0] : front === "W" ? [x0 + v0, x0 + v1, z0 + u0, z0 + u1] : [x1 - v1, x1 - v0, z0 + u0, z0 + u1];
  const W2 = (u, v) => { const [a, , c] = P(u, u, v, v); return [a, c]; };
  let fy = -1e9, gmin = 1e9; for (let x = x0; x <= x1; x += 2) for (let z = z0; z <= z1; z += 2) { const h = terrainH(x, z); fy = Math.max(fy, h); gmin = Math.min(gmin, h); } fy += 0.15;   // floors a little above the lane
  const Hh = 2.6 + R() * 0.35, top = fy + Hh + 0.3, col = 0xffffff - ((R() * 14) | 0) * 0x010101, tF = 0.7, tB = lanes.back ? 0.7 : 0.35, tL = lanes.left ? 0.7 : 0.35, tR = lanes.right ? 0.7 : 0.35, TI = 0.42;
  const box = (mat, u0, u1, v0, v1, y0, y1, o = {}) => { const [a, b, c, d] = P(Math.min(u0, u1), Math.max(u0, u1), Math.min(v0, v1), Math.max(v0, v1)); addBox(mat, a, b, y0, y1, c, d, { col, ...o }); };
  const wallU = (v0, v1, u0, u1, doors, y1 = fy + Hh, outer = false) => { let u = u0; for (const [d0, d1] of doors.slice().sort((p, q) => p[0] - q[0])) { if (d0 - u > 0.02) box("house", u, d0, v0, v1, fy, y1, { footShade: outer, noBottom: true }); box("house", d0, d1, v0, v1, fy + 1.95, y1, { solid: false, noBottom: true }); box("wood", d0 - 0.05, d1 + 0.05, v0 - 0.03, v1 + 0.03, fy + 1.88, fy + 1.98, { solid: false, col: 0xffffff }); u = d1; } if (u1 - u > 0.02) box("house", u, u1, v0, v1, fy, y1, { footShade: outer, noBottom: true }); };
  const wallV = (u0, u1, v0, v1, doors, y1 = fy + Hh, outer = false) => { let v = v0; for (const [d0, d1] of doors.slice().sort((p, q) => p[0] - q[0])) { if (d0 - v > 0.02) box("house", u0, u1, v, d0, fy, y1, { footShade: outer, noBottom: true }); box("house", u0, u1, d0, d1, fy + 1.95, y1, { solid: false, noBottom: true }); box("wood", u0 - 0.03, u1 + 0.03, d0 - 0.05, d1 + 0.05, fy + 1.88, fy + 1.98, { solid: false, col: 0xffffff }); v = d1; } if (v1 - v > 0.02) box("house", u0, u1, v, v1, fy, y1, { footShade: outer, noBottom: true }); };
  const H = { x0, z0, x1, z1, w: x1 - x0, d: z1 - z0, fy, H: Hh, door: front, col, court: false };
  // the floor: beaten earth, built up level
  GEOM_LAYER = "N"; box("mud", 0, W, 0, D, gmin - 0.4, fy, { solid: false }); { const [a, b, c, d] = P(0, W, 0, D); addSurf(a, b, c, d, fy); }
  const left = R() < 0.5, sd0 = left ? tL + 0.2 : W - tR - 1.15, sd1 = sd0 + 0.95;   // the street door, in a corner of the front
  const roofs = []; let court = null, store = null;
  if (W * D < 46) {   // a small house of two rooms, one behind the other (Haradum: 33-36 m2; houses, shops, stores or pens)
    const vm = D * (0.45 + R() * 0.1), dd = left ? [W - tR - 1.2, W - tR - 0.35] : [tL + 0.35, tL + 1.2];
    wallU(vm - TI / 2, vm + TI / 2, tL, W - tR, [dd]); roofs.push([0, W, 0, D]); store = [tL + 0.4, W - tR - 0.4, vm + 0.6, D - tB - 0.4];
  } else {
    // the court in the middle; rooms across the front (with the vestibule), across the back if the house is deep, down one or both sides if wide
    const back = D >= 10.5, nS = W >= 12.5 ? 2 : W >= 9.5 ? 1 : 0, sL = nS === 2 || (nS === 1 && R() < 0.5), sR = nS === 2 || (nS === 1 && !sL);
    const rbF = clampN(D * 0.3, 2.6, 3.6), rbB = back ? clampN(D * 0.27, 2.5, 3.6) : 0, sbw = clampN(W * 0.22, 2.3, 3.3);
    const cu0 = tL + (sL ? sbw + TI : 0), cu1 = W - tR - (sR ? sbw + TI : 0), cv0 = tF + rbF + TI, cv1 = D - tB - (back ? rbB + TI : 0);
    court = [cu0, cu1, cv0, cv1]; H.court = cv1 - cv0 > 2 && cu1 - cu0 > 2;
    // the vestibule: the street door in one corner, the door to the court at its far end, so no one sees in from the street
    const vEnd = left ? cu0 + 1.7 : cu1 - 1.7, vd = left ? [vEnd - 1.15, vEnd - 0.3] : [vEnd + 0.3, vEnd + 1.15];
    const roomsAlong = (a, b) => { const out = []; let n = Math.max(1, Math.round((b - a) / (2.8 + R() * 1.0))), L = (b - a - (n - 1) * 0.36) / n; for (let k = 0; k < n; k++) out.push([a + k * (L + 0.36), a + k * (L + 0.36) + L]); return out; };
    // the front rooms (after the vestibule), the back rooms, the side rooms; each opens on the court by a door at one end of it
    const fr = left ? roomsAlong(vEnd + 0.36, W - tR) : roomsAlong(tL, vEnd - 0.36), br = back ? roomsAlong(tL, W - tR) : [], sl = sL ? roomsAlong(cv0, cv1) : [], sr = sR ? roomsAlong(cv0, cv1) : [];
    const courtDoor = ([a, b], lo, hi) => { const a2 = Math.max(a, lo + 0.1), b2 = Math.min(b, hi - 0.1); if (b2 - a2 < 1.0) return null; return R() < 0.5 ? [a2 + 0.15, a2 + 1.0] : [b2 - 1.0, b2 - 0.15]; };
    const dF = [vd], dB = [];
    for (const r of fr) { const dr = courtDoor(r, cu0, cu1); if (dr) dF.push(dr); }
    for (const r of br) { const dr = courtDoor(r, cu0, cu1); if (dr) dB.push(dr); }
    wallU(cv0 - TI, cv0, tL, W - tR, dF); if (back) wallU(cv1, cv1 + TI, tL, W - tR, dB);
    if (sL) wallV(cu0 - TI, cu0, cv0, cv1, sl.map(r => courtDoor(r, cv0, cv1)).filter(Boolean)); if (sR) wallV(cu1, cu1 + TI, cv0, cv1, sr.map(r => courtDoor(r, cv0, cv1)).filter(Boolean));
    // partitions between the rooms (corner rooms that do not reach the court open into the room beside them)
    const parts = (rooms, along, a0, a1, lo, hi) => { for (let k = 0; k < rooms.length - 1; k++) { const p0 = rooms[k][1], p1 = rooms[k + 1][0], cornerish = !courtDoor(rooms[k], lo, hi) || !courtDoor(rooms[k + 1], lo, hi), dm = (a0 + a1) / 2, dd = cornerish ? [[dm - 0.42, dm + 0.42]] : [];
      if (along === "u") wallV(p0, p1, a0, a1, dd); else wallU(p0, p1, a0, a1, dd); } };
    parts(fr, "u", tF, cv0 - TI, cu0, cu1); parts(br, "u", cv1 + TI, D - tB, cu0, cu1); parts(sl, "v", tL, cu0 - TI, cv0, cv1); parts(sr, "v", cu1 + TI, W - tR, cv0, cv1);
    wallV(left ? vEnd : vEnd - 0.36, left ? vEnd + 0.36 : vEnd, tF, cv0 - TI, []);   // the vestibule's inner wall
    // the side bands meet the front and back bands: doors through, where a corner room has none
    roofs.push([0, W, 0, cv0], ...(back ? [[0, W, cv1, D]] : []), ...(sL ? [[0, cu0, cv0, cv1]] : []), ...(sR ? [[cu1, W, cv0, cv1]] : []));
    store = back ? [br[br.length > 1 ? 1 : 0][0] + 0.3, br[br.length > 1 ? 1 : 0][1] - 0.3, cv1 + TI + 0.3, D - tB - 0.3] : sl.length ? [tL + 0.3, cu0 - TI - 0.3, sl[0][0] + 0.3, sl[0][1] - 0.3] : null;
    // the court: a bread oven in a corner, a hearth edged with bricks on edge, a low bench, jars sunk in the floor, a grindstone
    const cw = cu1 - cu0, cd = cv1 - cv0, at = (u, v) => W2(cu0 + u, cv0 + v);
    if (R() < 0.8) { const [ox, oz] = at(R() < 0.5 ? 0.55 : cw - 0.55, cd - 0.55); oven(ox, oz, fy); }
    if (R() < 0.55) { const [hx, hz] = at(cw * 0.5, cd * 0.55); for (const [a, b, c, d] of [[-0.32, 0.32, -0.32, -0.26], [-0.32, 0.32, 0.26, 0.32], [-0.32, -0.26, -0.26, 0.26], [0.26, 0.32, -0.26, 0.26]]) addBox("house", hx + a, hx + b, fy, fy + 0.18, hz + c, hz + d, { col: 0xc8b090, solid: false }); put("ash", BOX_G, KM.ash, hx, fy, hz, 0.5, 0.03, 0.5); }
    if (R() < 0.5 && cd > 3) box("house", cu0, cu0 + 0.45, cv0 + 0.4, cv1 - 0.4, fy, fy + 0.3, { solid: false });   // a bench along the court's wall
    for (let k = 0, n = R() < 0.5 ? 1 + (R() * 2 | 0) : 0; k < n; k++) { const [jx, jz] = at(cw - 0.5, 0.5 + k * 0.8); jar(jx, jz, 0.85, fy - 0.55); }   // storage jars sunk in the floor
    if (R() < 0.45) { const [qx, qz] = at(cw * 0.3, cd * 0.3); put("quern", BOX_G, KM.stone, qx, fy, qz, 0.55, 0.18, 0.32, R()); put("rubber", BOX_G, KM.stone, qx, fy + 0.18, qz, 0.25, 0.08, 0.14, R()); }
    // to the roof: a stair of brick in a few of the bigger houses (Haradum had one), otherwise a ladder
    if (W * D > 110 && R() < 0.25 && cw > 3) { const n = 7, sw = Math.min(0.42, (cw - 1) / n); for (let k = 0; k < n; k++) { const yk = fy + (k + 1) * (Hh + 0.3) / n; const [a, b, c, d] = P(cu0 + 0.1 + k * sw, cu0 + 0.1 + (k + 1) * sw + 0.01, cv0 + 0.05, cv0 + 0.9); addBox("house", a, b, fy, yk, c, d, { col }); addSurf(a, b, c, d, yk); } }
    else { const [lx, lz] = at(cw - 0.35, cd * 0.5), ry = alongX ? 0 : Math.PI / 2; put("ladder", BOX_G, KM.wood, lx, fy, lz, 0.06, Hh + 0.6, 0.06, ry); const [lx2, lz2] = at(cw - 0.35, cd * 0.5 + 0.45); put("ladder", BOX_G, KM.wood, lx2, fy, lz2, 0.06, Hh + 0.6, 0.06, ry);
      for (let k = 0; k < 8; k++) { const [rx, rz] = at(cw - 0.35, cd * 0.5 + 0.225); put("ladder", BOX_G, KM.wood, rx, fy + 0.3 + k * 0.33, rz, alongX ? 0.04 : 0.5, 0.04, alongX ? 0.5 : 0.04); } }
    // the court's floor, and the ends of the roof poles along its edges
    for (let u = cu0 + 0.3; u < cu1 - 0.1; u += 1.1) for (const v of [cv0 - 0.02, cv1 + 0.02]) { const [px, pz] = W2(u, v); put("polend", BOX_G, KM.wood, px, fy + Hh + 0.04, pz, 0.1, 0.1, 0.1); }
    const [ca, cb, cc, cdd] = P(cu0, cu1, cv0, cv1); H.cx0 = ca; H.cx1 = cb; H.cz0 = cc; H.cz1 = cdd; }
  // the outer walls: the front with the street door (stone threshold, pivot stone, the wooden door standing open)
  wallU(0, tF, 0, W, [[sd0, sd1]], top + 0.12, true); wallU(D - tB, D, 0, W, [], top + 0.12, true); wallV(0, tL, tF, D - tB, [], top + 0.12, true); wallV(W - tR, W, tF, D - tB, [], top + 0.12, true);
  box("plain", sd0 - 0.1, sd1 + 0.1, -0.4, tF, fy - 0.12, fy + 0.03, { solid: false, col: 0x8e887c }); { const [px, pz] = W2(left ? sd0 + 0.1 : sd1 - 0.1, tF + 0.15); put("socket", CYL_G, KM.stone, px, fy, pz, 0.14, 0.06, 0.14); }
  box("wood", left ? sd0 + 0.05 : sd1 - 0.1, left ? sd0 + 0.1 : sd1 - 0.05, tF, tF + 0.9, fy, fy + 1.86, { solid: false, col: 0xffffff });
  // the roofs: poles, matting and beaten earth, 30 cm thick, walkable
  for (const [u0, u1, v0, v1] of roofs) { box("mud", u0, u1, v0, v1, fy + Hh, top, { solid: false }); const [a, b, c, d] = P(u0, u1, v0, v1); addSurf(a, b, c, d, top); }
  // the storeroom: jars of grain, oil and beer, and the family's tablets (Haradum: "each house its storeroom")
  if (store) { const [s0, s1, t0, t1] = store; for (let k = 0, n = Math.min(4, Math.floor((s1 - s0) / 0.75)); k < n; k++) { const [jx, jz] = W2(s0 + 0.35 + k * 0.75, t1 - 0.35); jar(jx, jz, 0.8 + R() * 0.25, fy); } if (R() < 0.6) { const [jx, jz] = W2(s0 + 0.4, t0 + 0.4); sjar(jx, jz, 0.9, fy); } }
  // seen from further off: the same house as plain blocks
  GEOM_LAYER = "F"; for (const [u0, u1, v0, v1] of roofs) box("house", u0, u1, v0, v1, fy - 0.3, top, { solid: false, noBottom: true });
  for (const [u0, u1, v0, v1] of [[0, W, 0, tF], [0, W, D - tB, D], [0, tL, 0, D], [W - tR, W, 0, D]]) box("house", u0, u1, v0, v1, fy - 0.3, top + 0.12, { solid: false, noBottom: true }); GEOM_LAYER = "";
  const [dx, dz] = W2((sd0 + sd1) / 2, -0.7); H.dp = [dx, dz]; if (!court) { const [a, b, c, d] = P(W / 2, W / 2, D / 2, D / 2); H.cx0 = H.cx1 = a; H.cz0 = H.cz1 = c; }
  KIT_TOWN_ON = false; HOUSES.push(H); for (let i = Math.floor(x0 / 20); i <= Math.floor(x1 / 20); i++) for (let j = Math.floor(z0 / 20); j <= Math.floor(z1 / 20); j++) { const q = sgKey(i, j); if (!HGRID.has(q)) HGRID.set(q, []); HGRID.get(q).push(H); }
  return H; }

// ---------- the blocks ----------
// The town cut into big blocks of 50-85 m by lanes; each block into strips two rows of houses deep (15-23 m), with lanes of 1.3-2 m
// between them, cut across every 20-50 m by alleys, some of which end blind against the houses of the second row.
{ const R = seeded(1700); let n = 0, small = 0;
  const cuts = (a, b, lo, hi) => { const out = [a]; let v = a; while (v < b - lo) { v += lo + R() * (hi - lo); out.push(Math.min(v, b)); } return out; };
  const XS = cuts(-330, 330, 50, 85), ZS = cuts(-330, 330, 50, 85);
  const lane = (x0, x1, z0, z1) => DRAINS.push([x0, x1, z0, z1]);
  const keepP = (x, z) => { const dA = Math.hypot(x - AC.x, z - AC.z); return dA < 150 ? 0.92 : x > -60 ? 0.62 : x > -180 ? 0.42 : 0.28; };
  const plot = (x0, x1, z0, z1, front, lanes) => { if (x1 - x0 < 4.5 || z1 - z0 < 4.5) return;
    for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) if (cityR(x, z) > 0.95) return; if (reserved(x0, x1, z0, z1, 1.2) || onStreet(x0, x1, z0, z1)) return;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; if (R() > keepP(cx, cz)) { if (cx < -60 && R() < 0.5) GARDENS.push([x0, x1, z0, z1]); return; } if (R() < 0.03) return;   // now and then an open space
    const H = addHouse(x0, z0, x1, z1, front, lanes, R); n++; if (!H.court) small++; };
  const row = (a0, a1, b0, b1, alongX, frontLow, backLane, cutsRow) => {   // one row of houses between a0..a1 along the strip, b0..b1 across
    for (let s = 0; s < cutsRow.length - 1; s++) { const s0 = cutsRow[s][1], s1 = cutsRow[s + 1][0]; let a = s0;
      while (a < s1 - 4.5) { let f = 5 + R() * 8; if (R() < 0.08) f = 13 + R() * 4; if (s1 - (a + f) < 5) f = s1 - a; const p0 = a, p1 = a + f, first = p0 === s0, last = Math.abs(p1 - s1) < 0.01;
        const front = alongX ? (frontLow ? "N" : "S") : (frontLow ? "W" : "E"), lanes = { back: backLane, left: alongX ? first : (frontLow ? first : first), right: last };
        if (alongX) plot(p0, p1, b0, b1, front, lanes); else plot(b0, b1, p0, p1, front, lanes); a = p1; } } };
  for (let i = 0; i < XS.length - 1; i++) for (let j = 0; j < ZS.length - 1; j++) { const hl = 0.9 + R() * 0.45, X0 = XS[i] + hl, X1 = XS[i + 1] - hl, Z0 = ZS[j] + hl, Z1 = ZS[j + 1] - hl, alongX = R() < 0.5;
    const A0 = alongX ? X0 : Z0, A1 = alongX ? X1 : Z1, B0 = alongX ? Z0 : X0, B1 = alongX ? Z1 : X1;
    let b = B0; while (b < B1 - 7) { const Db = Math.min(B1 - b, 15 + R() * 8), two = Db > 13.5, split = b + Db * (0.42 + R() * 0.16);
      // the alleys across the strip: some go through both rows, some only into the first (a dead end)
      const thru = [[A0, A0]], blind = [[A0, A0]]; let a = A0; while (true) { a += 20 + R() * 30; if (a > A1 - 8) break; const w = 1.2 + R() * 0.5; (R() < 0.6 ? (thru.push([a, a + w]), blind.push([a, a + w])) : blind.push([a, a + w])); a += w; }
      thru.push([A1, A1]); blind.push([A1, A1]);
      row(A0, A1, b, two ? split : b + Db, alongX, true, !two, blind); if (two) row(A0, A1, split, b + Db, alongX, false, false, thru);
      for (const [c0, c1] of blind.slice(1, -1)) { const e = thru.some(t => t[0] === c0) ? b + Db : split; if (alongX) lane(c0, c1, b, e); else lane(b, e, c0, c1); }
      const nb = b + Db + 1.3 + R() * 0.7; if (alongX) lane(A0, A1, b + Db, nb); else lane(b + Db, nb, A0, A1); b = nb; } }
  console.log("houses", n, "small", small); }
// the drains of river pebbles down the middle of the lanes, where the lanes have houses on them
{ GEOM_LAYER = "N"; for (const [x0, x1, z0, z1] of DRAINS) { const alongX = x1 - x0 > z1 - z0, L = alongX ? x1 - x0 : z1 - z0, m = alongX ? (z0 + z1) / 2 : (x0 + x1) / 2;
    for (let s = 0; s < L; s += 3) { const e = Math.min(L, s + 3), a = (alongX ? x0 : z0) + s, b = (alongX ? x0 : z0) + e, cx = alongX ? (a + b) / 2 : m, cz = alongX ? m : (a + b) / 2;
      if (landUse(cx, cz) !== "city" || houseAt(cx, cz) || reserved(cx, cx, cz, cz, 0.5) || cityR(cx, cz) > 0.94) continue; const h = terrainH(cx, cz) + 0.015;
      if (alongX) addBox("pebble", a, b, h - 0.1, h, m - 0.18, m + 0.18, { solid: false, noBottom: true }); else addBox("pebble", m - 0.18, m + 0.18, h - 0.1, h, a, b, { solid: false, noBottom: true }); } } GEOM_LAYER = ""; }
buildGardens();
// walled gardens and pens in the west of the town: a low mud wall round a plot of vegetables, a few palms, a pen for sheep and goats
function buildGardens() { const R = seeded(808); for (const [x0, x1, z0, z1] of GARDENS) { const gy = terrainH((x0 + x1) / 2, (z0 + z1) / 2), pen = R() < 0.4, col = 0xf2e8da;
    for (const [a0, a1, b0, b1] of [[x0, x1, z0, z0 + 0.4], [x0, x1, z1 - 0.4, z1], [x0, x0 + 0.4, z0, z1], [x1 - 0.4, x1, z0, (z0 + z1) / 2 - 0.6], [x1 - 0.4, x1, (z0 + z1) / 2 + 0.6, z1]]) addBox("mud", a0, a1, gy - 0.5, gy + (pen ? 1.3 : 1.6), b0, b1, { col });
    if (!pen) for (let k = 0; k < 2; k++) PALMS_AT.push([x0 + 2 + R() * (x1 - x0 - 4), z0 + 2 + R() * (z1 - z0 - 4)]); else PENS.push([(x0 + x1) / 2, (z0 + z1) / 2]); } }
