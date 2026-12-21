
// ---------- the walls: three rings of mud brick, one against the next, about 20 m thick in all ----------
// After Buccellati 1983 (Fig. 4) and "The First Eight Seasons": inner ring 5-6 m wide on a glacis of limestone boulders, middle ring 9-10 m
// with a girdle of boulders, outer ring 4-6.5 m; towers projecting from the inner and the outer rings; a wide moat. Built 2900-2700 BC and
// still in use, repaired, about 1700 BC. Their height then is not known (they stand some 6 m today); the heights here are a reconstruction,
// as are the towers' spacing and the parapet. No gate has been found; a small stone-built sally port was (Area D, on the west).
const GATE = { a: Math.PI * 0.4, w: 4.2 }, SALLY = { a: Math.PI, w: 1.1 };   // the gate is conjectural: where the excavators expected one, between Areas A and B
const angDist = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const inGap = (a, r, G) => angDist(a, G.a) * r < G.w / 2;
function wb(mat, cx, cz, ry, along, across, hl, ha, y0, y1, o = {}) { const th = -ry, x = cx + Math.cos(th) * along - Math.sin(th) * across, z = cz + Math.sin(th) * along + Math.cos(th) * across; addBox(mat, x - hl, x + hl, y0, y1, z - ha, z + ha, { ...o, ry }); }
{ const RR = seeded(4321), tops = { inner: TOWN + 6.5, middle: TOWN + 4.8, outer: TOWN + 2.8 }, n = Math.ceil(TAU * 330 / 4);
  for (let i = 0; i < n; i++) { const a0 = i / n * TAU, a1 = (i + 1) / n * TAU, am = (a0 + a1) / 2, ry = -(am + Math.PI / 2), col = 0xffffff - (((RR() * 12) | 0) * 0x010101) - (RR() < 0.12 ? 0x0a0806 : 0);
    for (const k of ["inner", "middle", "outer"]) { const [r0, r1] = RING[k], rm = (r0 + r1) / 2; if (inGap(am, rm, GATE) || inGap(am, rm, SALLY)) continue; const L = TAU * rm / n + 0.12, cx = Math.cos(am) * rm, cz = Math.sin(am) * rm;
      wb("wall", cx, cz, ry, 0, 0, L / 2, (r1 - r0) / 2 + 0.02, PLAIN - 1.5, tops[k] * (0.985 + RR() * 0.03), { col, solid: false, footShade: true }); }
    // the boulder footings, showing at the outer foot of the outer ring above the moat
    const rb = RING.outer[1] + 0.4; if (!inGap(am, rb, GATE)) for (let q = 0; q < 3; q++) { const aa = a0 + (q + RR()) / 3 * (a1 - a0); put("boulder", SPHERE_G, KM.stone, Math.cos(aa) * rb, PLAIN + 0.2 + RR() * 0.3, Math.sin(aa) * rb, 0.55 + RR() * 0.3, 0.4 + RR() * 0.2, 0.55 + RR() * 0.3, RR() * 6); }
    // towers: outward from the outer ring every 30 m, inward from the inner ring every 40 m
    const per = TAU * 330 / n * i; if (per % 30 < TAU * 330 / n && !inGap(am, 332, GATE) && !inGap(am, 332, SALLY)) wb("wall", Math.cos(am) * 333, Math.sin(am) * 333, ry, 0, 0, 3.2, 3.2, PLAIN - 1.5, tops.outer + 1.6, { col, solid: false, footShade: true });
    if (per % 40 < TAU * 330 / n && !inGap(am, 307, GATE) && !inGap(am, 307, SALLY)) wb("wall", Math.cos(am) * 307.5, Math.sin(am) * 307.5, ry, 0, 0, 3, 2.6, TOWN - 1, tops.inner + 1.4, { col, solid: false }); }
  // the gate (conjectural): a passage through all three rings, a tower each side, a timber lintel
  for (const s of [-1, 1]) { const a = GATE.a + s * (GATE.w / 2 + 3.2) / 320, ry = -(a + Math.PI / 2); wb("wall", Math.cos(a) * 320, Math.sin(a) * 320, ry, 0, 0, 3.2, 11.5, PLAIN - 1.5, tops.inner + 1.6, { solid: false, footShade: true, col: 0xf2e8d8 }); }
  { const a = GATE.a, ry = -(a + Math.PI / 2); wb("wood", Math.cos(a) * 310.5, Math.sin(a) * 310.5, ry, 0, 0, GATE.w / 2 + 0.4, 0.5, TOWN + 3.6, TOWN + 4.0, { solid: false }); wb("wall", Math.cos(a) * 310.5, Math.sin(a) * 310.5, ry, 0, 0, GATE.w / 2 + 0.4, 0.5, TOWN + 4.0, tops.inner, { solid: false }); }
  // the sally port (Area D): a narrow passage lined with stone, under a great stone lintel at its inner end
  { const a = SALLY.a, ry = -(a + Math.PI / 2); for (const s of [-1, 1]) wb("plain", Math.cos(a) * 313, Math.sin(a) * 313, ry, s * 0.75, 0, 0.2, 3.6, TOWN - 0.5, TOWN + 1.9, { col: 0xb8b0a0, solid: false });
    wb("plain", Math.cos(a) * 310.3, Math.sin(a) * 310.3, ry, 0, 0, 1.15, 0.45, TOWN + 1.9, TOWN + 2.45, { col: 0xc4bcac, solid: false }); wb("wall", Math.cos(a) * 310.3, Math.sin(a) * 310.3, ry, 0, 0, 1.15, 0.45, TOWN + 2.45, tops.inner, { solid: false }); } }
// a ramp of earth from the gate down across the moat (a causeway): conjectural like the gate
EXTRA_H.push((x, z) => { const r = Math.hypot(x, z), a = Math.atan2(z, x); if (r < 310 || r > 372 || angDist(a, GATE.a) * r > 3.2) return -1e9; return lerpN(TOWN, PLAIN + 0.4, sstepN(r, 312, 370)); });
function wallBlocks(x, z) { const r = Math.hypot(x, z); if (r < RING.inner[0] - 0.2 || r > RING.outer[1] + 0.2) return false; const a = Math.atan2(z, x); return !(inGap(a, r, GATE) || inGap(a, r, SALLY)); }

// ---------- Area C: the temple of Ninkarrak and the house of Puzurum, as excavated ----------
// The walls, rooms and doorways are traced from the plan of Area C in the reign of Kashtiliashu (Rouault 1984, Fig. 1), placed at AC.
const AC_FY = TOWN + 0.4;   // the floors and the alley, built up level
EXTRA_H.push((x, z) => (x > AC.x - 16 && x < AC.x + 30 && z > AC.z - 24 && z < AC.z + 40) ? AC_FY - 0.02 : -1e9);
const acW = ([x, z]) => [AC.x + x, AC.z + z];
// a polygon wall (or roof, or lintel) as an extruded prism, merged into one geometry per material
const PRISMS = {};
function prism(mat, outer, holes, y0, y1, tint = 0xffffff) { const sh = new THREE.Shape(outer.map(([x, z]) => new THREE.Vector2(AC.x + x, -(AC.z + z)))); for (const h of holes || []) sh.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(AC.x + x, -(AC.z + z)))));
  const g = new THREE.ExtrudeGeometry(sh, { depth: y1 - y0, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y0, 0); const tm = TEX_M[mat] || 2, uv = g.attributes.uv, p = g.attributes.position, nr = g.attributes.normal, c = new THREE.Color(tint), col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const ny = Math.abs(nr.getY(i)), nx = Math.abs(nr.getX(i)); uv.setXY(i, ny > 0.5 ? p.getX(i) / tm : (nx > 0.7 ? p.getZ(i) : p.getX(i) + p.getZ(i) * 0.3) / tm, ny > 0.5 ? p.getZ(i) / tm : p.getY(i) / tm); const foot = 1 - 0.16 * (1 - clampN((p.getY(i) - y0) / 1.2, 0, 1)); col[i * 3] = c.r * foot; col[i * 3 + 1] = c.g * foot; col[i * 3 + 2] = c.b * foot; }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3)); (PRISMS[mat] = PRISMS[mat] || []).push(g); return g; }
function buildPrisms() { for (const k in PRISMS) { const gs = PRISMS[k], out = new THREE.BufferGeometry(); for (const a of ["position", "normal", "uv", "color"]) out.setAttribute(a, new THREE.Float32BufferAttribute(gs.flatMap(g => [...(g.index ? g.toNonIndexed() : g).attributes[a].array]), a === "uv" ? 2 : 3));
    const m = new THREE.Mesh(out, MATS[k]); m.castShadow = m.receiveShadow = true; scene.add(m); } }
// fine collision for Area C: 10 cm cells, filled from the wall polygons (the coarse map's half-metre cells would close the doorways)
const ACG = { x0: AC.x - 16, z0: AC.z - 24, c: 0.1, w: 460, h: 640 }; ACG.top = new Float32Array(ACG.w * ACG.h);
function acFill(poly, holes, top) { const P = poly.map(acW), Hs = (holes || []).map(h => h.map(acW)), inside = (x, z, Q) => { let c = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const [xi, zi] = Q[i], [xj, zj] = Q[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  for (let j = Math.max(0, Math.floor((z0 - ACG.z0) / ACG.c)); j <= Math.min(ACG.h - 1, Math.ceil((z1 - ACG.z0) / ACG.c)); j++) for (let i = Math.max(0, Math.floor((x0 - ACG.x0) / ACG.c)); i <= Math.min(ACG.w - 1, Math.ceil((x1 - ACG.x0) / ACG.c)); i++) {
    const x = ACG.x0 + (i + 0.5) * ACG.c, z = ACG.z0 + (j + 0.5) * ACG.c; if (inside(x, z, P) && !Hs.some(H => inside(x, z, H))) ACG.top[j * ACG.w + i] = Math.max(ACG.top[j * ACG.w + i], top); } }
const acTop = (x, z) => { const i = Math.floor((x - ACG.x0) / ACG.c), j = Math.floor((z - ACG.z0) / ACG.c); return i < 0 || j < 0 || i >= ACG.w || j >= ACG.h ? 0 : ACG.top[j * ACG.w + i]; };
// which walls are the temple's, which the houses': by where they stand (the houses lie east of the alley)
const AC_ROOM = Object.fromEntries(AREA_C.rooms.map(r => [r.name, r]));
const TEMPLE_H = 5.2, HOUSE_H = 3.3;   // reconstructed heights: the walls stand some 2 m today
const roomOf = n => AC_ROOM[n];
{ for (const w of AREA_C.walls) { const cx = w.outer.reduce((s, p) => s + p[0], 0) / w.outer.length, isTemple = w.outer.length > 150 || cx < 3; const H = isTemple ? TEMPLE_H : HOUSE_H;
    prism("mud", w.outer, w.holes, AC_FY - 0.6, AC_FY + H + (isTemple ? 0.5 : 0.45), isTemple ? 0xfaf4ea : 0xf2e8d8); acFill(w.outer, w.holes, AC_FY + H + 0.5); }
  // over every doorway a lintel of wood and the wall above it
  for (const d of AREA_C.doors) { const cx = d.reduce((s, p) => s + p[0], 0) / d.length, isT = cx < 3, H = isT ? TEMPLE_H : HOUSE_H; prism("wood", d, null, AC_FY + 2.05, AC_FY + 2.2); prism("mud", d, null, AC_FY + 2.2, AC_FY + H + 0.45, isT ? 0xfaf4ea : 0xf2e8d8); } }
// roofs: poles, matting and packed earth over each room; the temple's courtyard (T2) and Puzurum's courtyard open to the sky
const grow = (poly, k) => { const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cz = poly.reduce((s, p) => s + p[1], 0) / poly.length; return poly.map(([x, z]) => { const dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz) || 1; return [x + dx / l * k, z + dz / l * k]; }); };
for (const r of AREA_C.rooms) { if (r.name === "T2") continue; const H = r.name[0] === "T" ? TEMPLE_H : HOUSE_H; prism("mud", grow(r.poly, 0.75), null, AC_FY + H - 0.05, AC_FY + H + 0.3, 0xe8dcc8); }

// ---------- the parts the river has destroyed, and what stood round Area C: reconstructions ----------
// Puzurum's house: "part of the house, perhaps half, was actually lost to river erosion" (Buccellati 1983). Its courtyard (STCA 4) is
// completed here to the east, with two rooms beyond it and the street door on the east (the house had no door onto the alley).
// A box in Area C's own frame, turned to the house's walls (they run with the alley), drawn and made solid in the fine collision map.
const HU = [-0.47, -0.88], HV = [0.88, -0.47];   // along the alley (north-north-west), and across it (east-north-east), from the plan
function hbox(cu, cv, hu, hv, y0, y1, o = {}) { const c = [AREA_LOST.o[0] + HU[0] * cu + HV[0] * cv, AREA_LOST.o[1] + HU[1] * cu + HV[1] * cv], ry = Math.atan2(HU[1], HU[0]) * -1;
  const corners = [[-hu, -hv], [hu, -hv], [hu, hv], [-hu, hv]].map(([a, b]) => [c[0] + HU[0] * a + HV[0] * b, c[1] + HU[1] * a + HV[1] * b]);
  addBox(o.mat || "mud", AC.x + c[0] - hu, AC.x + c[0] + hu, y0, y1, AC.z + c[1] - hv, AC.z + c[1] + hv, { ...o, ry, solid: false }); if (o.solid !== false) acFill(corners, null, y1); }
const AREA_LOST = { o: [12.6, -6.2] };   // the middle of the lost east part of Puzurum's house (local metres), beyond the cliff's line
// Puzurum's house: "part of the house, perhaps half, was actually lost to river erosion" (Buccellati 1983). Here the courtyard (STCA 4)
// runs on east of the cliff's line, with a range of two rooms beyond it and the street door in the east wall (the house had no door
// onto the alley). The rooms that survive are as excavated; this part is a reconstruction.
const LOST = (() => { const H = HOUSE_H + 0.45, t = 0.38, col = { col: 0xf2e8d8, footShade: true };
  hbox(-5.75, 3.3, 0.85, t, AC_FY - 0.6, AC_FY + H, col); hbox(1.45, 3.3, 5.15, t, AC_FY - 0.6, AC_FY + H, col); hbox(-4.3, 3.3, 0.6, t, AC_FY + 2.1, AC_FY + H, { ...col, solid: false });   // the east wall, the street door in it
  hbox(6.6, 0, t, 3.3, AC_FY - 0.6, AC_FY + H, col); hbox(-6.6, 0, t, 3.3, AC_FY - 0.6, AC_FY + H, col);   // the north and south walls
  hbox(-3.4, 0.2, 3.2, t, AC_FY - 0.6, AC_FY + H, col); hbox(4.2, 0.2, 2.4, t, AC_FY - 0.6, AC_FY + H, col);   // the courtyard's east side, a doorway into the rooms
  hbox(1.0, 1.8, t, 1.5, AC_FY - 0.6, AC_FY + H, col);                                             // between the two rooms
  hbox(2.4, 1.75, 4.2, 1.55, AC_FY + HOUSE_H, AC_FY + HOUSE_H + 0.3, { col: 0xe8dcc8, solid: false });     // the roof over the rooms
  const court = [AREA_LOST.o[0] + HU[0] * -2 + HV[0] * -1.5, AREA_LOST.o[1] + HU[1] * -2 + HV[1] * -1.5];
  return { court }; })();
// the plaza south of the temple, onto which its entry opened; a stone trough draining west (Liggett 1982); across it, a public building
// excavated in part, which held a ceremonial double axe and a bronze scimitar inscribed with the goddess's name: its plan here is conjectural
const PLAZA = { x0: AC.x - 12, x1: AC.x + 22, z0: AC.z + 15, z1: AC.z + 34 };
{ const tx = AC.x + 3, tz = AC.z + 24; addBox("plain", tx - 4, tx + 4, AC_FY - 0.3, AC_FY + 0.35, tz - 0.6, tz + 0.6, { col: 0xa89c88, solid: false }); addBox("plain", tx - 3.8, tx + 3.8, AC_FY + 0.2, AC_FY + 0.36, tz - 0.42, tz + 0.42, { col: 0x5a6a62, solid: false });
  addBox("plain", tx - 18, tx - 4, AC_FY - 0.3, AC_FY + 0.06, tz - 0.25, tz + 0.25, { col: 0x8a8070, solid: false });   // the drain, running west
  const bx0 = AC.x - 6, bz0 = AC.z + 34, W = 18, D = 12, t = 1.1, H = 4.4, col = 0xf2e8d8, b = (a0, a1, c0, c1) => addBox("mud", a0, a1, AC_FY - 0.6, AC_FY + H, c0, c1, { col, footShade: true });
  b(bx0, bx0 + W / 2 - 1, bz0, bz0 + t); b(bx0 + W / 2 + 1, bx0 + W, bz0, bz0 + t); addBox("mud", bx0 + W / 2 - 1, bx0 + W / 2 + 1, AC_FY + 2.3, AC_FY + H, bz0, bz0 + t, { solid: false, col }); b(bx0, bx0 + W, bz0 + D - t, bz0 + D); b(bx0, bx0 + t, bz0, bz0 + D); b(bx0 + W - t, bx0 + W, bz0, bz0 + D);
  addBox("mud", bx0, bx0 + W, AC_FY + H, AC_FY + H + 0.35, bz0, bz0 + D, { solid: false, col: 0xe8dcc8 }); }
