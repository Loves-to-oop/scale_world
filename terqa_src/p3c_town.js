
// ---------- the rest of the town: a reconstruction ----------
// Terqa's plan beyond the excavations is not known; the modern town of Ashara covers two thirds of the mound. The houses here are of the
// kind found in Area C and in Khana-period houses elsewhere on the Middle Euphrates, packed along conjectural streets: a street in from the
// (conjectural) south gate, one from the plaza of Area C to it, and a street running round inside the walls.
const STREETS = [[[Math.cos(GATE.a) * 300, Math.sin(GATE.a) * 300], [Math.cos(GATE.a) * 160, Math.sin(GATE.a) * 160], [-20, 30], [-60, -40]], [[AC.x + 4, AC.z + 26], [AC.x - 30, AC.z + 30], [Math.cos(GATE.a) * 230 + 20, Math.sin(GATE.a) * 230]],
  [[AC.x + 6, AC.z - 30], [AC.x - 20, AC.z - 60], [40, -60], [-60, -40]], Array.from({ length: 73 }, (_, k) => [Math.cos(k / 72 * TAU) * 300, Math.sin(k / 72 * TAU) * 300])].map(line);
const RESERVED = [], GARDENS = [], PALMS_AT = [], PENS = [];
const reserve = (x0, x1, z0, z1) => RESERVED.push([x0, x1, z0, z1]);
const reserved = (x0, x1, z0, z1, m = 1) => RESERVED.some(([a0, a1, b0, b1]) => x1 + m > a0 && x0 - m < a1 && z1 + m > b0 && z0 - m < b1);
reserve(AC.x - 16, AC.x + 30, AC.z - 24, AC.z + 50);   // Area C, its plaza, the building across it
// ---------- houses: mud-brick courtyard houses, packed wall to wall along streets and narrow alleys ----------
// A house of the Middle Euphrates in the second millennium: rooms round an open courtyard, the walls of mud brick plastered with mud,
// flat roofs of poles, reed mats and packed earth, reached by a stair of mud brick from the courtyard; in the courtyard a bread oven, jars,
// a grindstone, an awning of reed matting on poles against the sun. The street door opens into a passage, so no one sees in.
const HOUSES = [];
function addHouse(x0, z0, w, d, door, o = {}) { let fy = -1e9, gmin = 1e9; for (let x = x0; x <= x0 + w; x += 2) for (let z = z0; z <= z0 + d; z += 2) { const h = terrainH(x, z); fy = Math.max(fy, h); gmin = Math.min(gmin, h); } fy += 0.08;
  const t = 0.6, H = o.H ?? 3.1, x1 = x0 + w, z1 = z0 + d, col = o.col ?? (0xffffff - ((hash(x0 | 0, z0 | 0) * 12) | 0) * 0x010101), cw = w * 0.42, cd = d * 0.42, cx0 = x0 + (w - cw) / 2, cz0 = z0 + (d - cd) / 2, cx1 = cx0 + cw, cz1 = cz0 + cd;
  addBox("mud", x0, x1, gmin - 0.4, fy, z0, z1, { solid: false, col }); addSurf(x0, x1, z0, z1, fy);   // the floor, built up level
  // the outer walls, a door (1 m) in the middle of the street side; a parapet round the roof
  const wall = (ax0, ax1, az0, az1, y0, y1) => addBox("mud", ax0, ax1, y0, y1, az0, az1, { col, footShade: true });
  const side = (s) => { const dz = s === "N" || s === "S", dx0 = dz ? x0 : s === "W" ? x0 : x1 - t, dx1 = dz ? x1 : dx0 + t, dzz0 = dz ? (s === "N" ? z0 : z1 - t) : z0, dzz1 = dz ? dzz0 + t : z1;
    if (door === s) { const mid = dz ? (x0 + x1) / 2 : (z0 + z1) / 2; if (dz) { wall(dx0, mid - 0.55, dzz0, dzz1, fy, fy + H + 0.6); wall(mid + 0.55, dx1, dzz0, dzz1, fy, fy + H + 0.6); addBox("mud", mid - 0.55, mid + 0.55, fy + 2.1, fy + H + 0.6, dzz0, dzz1, { col, solid: false }); addBox("wood", mid - 0.6, mid + 0.6, fy + 2.0, fy + 2.15, dzz0 - 0.05, dzz1 + 0.05, { solid: false }); }
      else { wall(dx0, dx1, dzz0, mid - 0.55, fy, fy + H + 0.6); wall(dx0, dx1, mid + 0.55, dzz1, fy, fy + H + 0.6); addBox("mud", dx0, dx1, fy + 2.1, fy + H + 0.6, mid - 0.55, mid + 0.55, { col, solid: false }); addBox("wood", dx0 - 0.05, dx1 + 0.05, fy + 2.0, fy + 2.15, mid - 0.6, mid + 0.6, { solid: false }); } }
    else wall(dx0, dx1, dzz0, dzz1, fy, fy + H + 0.6); };
  for (const s of ["N", "S", "W", "E"]) side(s);
  // the courtyard's walls, each with a doorway into the rooms behind
  const inner = (ax0, ax1, az0, az1, alongX) => { if (alongX) { const m = (ax0 + ax1) / 2 + (hash(ax0 | 0, 3) - 0.5) * cw * 0.4; wall(ax0, m - 0.45, az0, az1, fy, fy + H); wall(m + 0.45, ax1, az0, az1, fy, fy + H); addBox("mud", m - 0.45, m + 0.45, fy + 1.95, fy + H, az0, az1, { col, solid: false }); }
    else { const m = (az0 + az1) / 2 + (hash(az0 | 0, 5) - 0.5) * cd * 0.4; wall(ax0, ax1, az0, m - 0.45, fy, fy + H); wall(ax0, ax1, m + 0.45, az1, fy, fy + H); addBox("mud", ax0, ax1, fy + 1.95, fy + H, m - 0.45, m + 0.45, { col, solid: false }); } };
  inner(cx0, cx1, cz0 - 0.5, cz0, true); inner(cx0, cx1, cz1, cz1 + 0.5, true); inner(cx0 - 0.5, cx0, cz0 - 0.5, cz1 + 0.5, false); inner(cx1, cx1 + 0.5, cz0 - 0.5, cz1 + 0.5, false);
  // partitions between the rooms, at the courtyard's corners
  for (const [px, pz, alongX] of [[cx0, z0 + t, false], [cx1, z0 + t, false], [cx0, cz1 + 0.5, false], [cx1, cz1 + 0.5, false]]) wall(px - 0.25, px + 0.25, pz, pz === z0 + t ? cz0 - 0.5 : z1 - t, fy, fy + H);
  // the passage from the street door into the courtyard: a gap through the room on that side
  // the roof over the rooms, leaving the courtyard open: poles, matting and earth, its edge showing the pole ends
  const R = fy + H, roofs = [[x0, x1, z0, cz0 - 0.5], [x0, x1, cz1 + 0.5, z1], [x0, cx0 - 0.5, cz0 - 0.5, cz1 + 0.5], [cx1 + 0.5, x1, cz0 - 0.5, cz1 + 0.5]];
  for (const [a0, a1, b0, b1] of roofs) { addBox("mud", a0, a1, R, R + 0.3, b0, b1, { col, solid: false }); addSurf(a0, a1, b0, b1, R + 0.3); }
  for (let x = cx0 + 0.3; x < cx1; x += 1.0) for (const z of [cz0 - 0.55, cz1 + 0.55]) put("polend", BOX_G, KM.wood, x, R + 0.02, z, 0.12, 0.12, 0.14);
  // the stair to the roof, along the courtyard's north side: 11 steps of brick
  const sx0 = cx0 + 0.1, sz = cz0 + 0.05, n = 6, sw = Math.min(0.5, (cw - 0.4) / n); for (let k = 0; k < n; k++) { const yk = fy + (k + 1) * (H + 0.3) / n; addBox("mud", sx0 + k * sw, sx0 + (k + 1) * sw + 0.01, fy, yk, sz, sz + 0.9, { col, solid: false }); addSurf(sx0 + k * sw, sx0 + (k + 1) * sw + 0.01, sz, sz + 0.9, yk); }
  // the courtyard: an oven, jars, a grindstone, and an awning on four poles
  const R2 = seeded((x0 * 31 + z0 * 17) | 0), ccx = (cx0 + cx1) / 2, ccz = (cz0 + cz1) / 2 + 0.6;
  if (R2() < 0.8) oven(cx1 - 0.7, cz1 - 0.7, fy); for (let k = 0; k < 1 + (R2() * 3 | 0); k++) jar(cx0 + 0.6 + k * 0.8, cz1 - 0.55, 0.85 + R2() * 0.2, fy);
  if (R2() < 0.6) { put("quern", BOX_G, KM.stone, ccx + 0.8, fy, ccz, 0.55, 0.18, 0.32, R2()); put("rubber", BOX_G, KM.stone, ccx + 0.8, fy + 0.18, ccz, 0.25, 0.08, 0.14, R2()); }
  if (R2() < 0.75) { const ax0 = ccx - cw * 0.3, ax1 = ccx + cw * 0.3, az0 = ccz - cd * 0.2, az1 = ccz + cd * 0.3; for (const [px, pz] of [[ax0, az0], [ax1, az0], [ax0, az1], [ax1, az1]]) put("pole", CYL_G, KM.wood, px, fy, pz, 0.05, 2.5, 0.05); addBox("reed", ax0 - 0.2, ax1 + 0.2, fy + 2.45, fy + 2.5, az0 - 0.2, az1 + 0.2, { solid: false }); }
  // the street door's wooden leaf, standing open against the passage wall; small vents high in the outer walls
  { const mid = door === "N" || door === "S" ? (x0 + x1) / 2 : (z0 + z1) / 2; if (door === "S") addBox("wood", mid + 0.45, mid + 0.52, fy, fy + 1.95, z1 - t - 0.95, z1 - t, { solid: false }); else if (door === "N") addBox("wood", mid + 0.45, mid + 0.52, fy, fy + 1.95, z0 + t, z0 + t + 0.95, { solid: false });
    else if (door === "E") addBox("wood", x1 - t - 0.95, x1 - t, fy, fy + 1.95, mid + 0.45, mid + 0.52, { solid: false }); else addBox("wood", x0 + t, x0 + t + 0.95, fy, fy + 1.95, mid + 0.45, mid + 0.52, { solid: false });
    for (const f of [0.25, 0.75]) { addBox("dark", x0 + w * f - 0.18, x0 + w * f + 0.18, fy + 2.35, fy + 2.6, z0 - 0.02, z0 + 0.1, { solid: false }); addBox("dark", x0 + w * f - 0.18, x0 + w * f + 0.18, fy + 2.35, fy + 2.6, z1 - 0.1, z1 + 0.02, { solid: false }); } }
  // on some roofs a room (for sleeping in the hot months, or storage); on others firewood, reed bundles, jars, a mat
  { const RR = seeded((x0 * 7 + z0 * 13) | 0), rr = RR(); if (rr < 0.22) { const rx0 = x0 + 0.1, rz0 = z0 + 0.1, rw = Math.min(4.2, (w - cw) / 2 + 2), rd = 3.6, ry0 = R + 0.3; for (const [a0, a1, b0, b1] of [[rx0, rx0 + rw, rz0, rz0 + 0.5], [rx0, rx0 + 0.5, rz0, rz0 + rd], [rx0 + rw - 0.5, rx0 + rw, rz0, rz0 + rd]]) addBox("mud", a0, a1, ry0, ry0 + 2.4, b0, b1, { col });
      addBox("mud", rx0, rx0 + rw * 0.3, ry0, ry0 + 2.4, rz0 + rd - 0.5, rz0 + rd, { col }); addBox("mud", rx0 + rw * 0.3 + 0.9, rx0 + rw, ry0, ry0 + 2.4, rz0 + rd - 0.5, rz0 + rd, { col }); addBox("mud", rx0, rx0 + rw, ry0 + 2.4, ry0 + 2.65, rz0, rz0 + rd, { col, solid: false }); }
    else if (rr < 0.6) { const ry0 = R + 0.3, bx = x1 - 2.2, bz = z1 - 2; for (let k = 0; k < 3; k++) put("firewood", CYL_G, KM.wood, bx - k * 0.3, ry0 + 0.15, bz, 0.12, 1.5, 0.12, 0.2 * k, 0, Math.PI / 2); for (let k = 0; k < 2; k++) put("reedbundle", CYL_G, KM.straw, x0 + 1.5, ry0 + 0.2 + k * 0.35, z1 - 2 - k * 0.1, 0.18, 2.6, 0.18, Math.PI / 2, Math.PI / 2); if (RR() < 0.5) sjar(x1 - 1.2, z0 + 1.2, 0.9, ry0); addBox("reed", x0 + 1, x0 + 2.8, ry0 + 0.01, ry0 + 0.03, z0 + 1, z0 + 2.2, { solid: false }); } }
  const Hh = { x0, z0, x1, z1, w, d, fy, H, door, cx0, cx1, cz0, cz1, col, ...o }; HOUSES.push(Hh); return Hh; }

// ---------- the houses of the town ----------
// Thick in the east, by the river, the temple and River Street; thinner to the west, among walled gardens, pens and open ground.
{ const R = seeded(1450); const sp = 16.5; let n = 0;
  for (let gz = -320; gz < 330; gz += sp) { const shift = (R() - 0.5) * 6; for (let gx = -380; gx < 300; gx += sp) { const w = 11.5 + R() * 3, d = 11.5 + R() * 3, x0 = gx + shift + (R() - 0.5) * 1.5, z0 = gz + (R() - 0.5) * 1.5, x1 = x0 + w, z1 = z0 + d, cxm = (x0 + x1) / 2, czm = (z0 + z1) / 2;
      if (cityR(x0, z0) > 0.95 || cityR(x1, z1) > 0.95 || cityR(x0, z1) > 0.95 || cityR(x1, z0) > 0.95) continue;
      if (reserved(x0, x1, z0, z1, 1.5)) continue; let st = false; for (const S of STREETS) if (S.d(cxm, czm) < Math.max(w, d) / 2 + 3.2) { st = true; break; } if (st) continue;
      const far = Math.hypot(cxm - AC.x, czm - AC.z) > 230, keep = far ? R() < 0.45 : R() < 0.9; if (!keep) { if (far && R() < 0.35) { GARDENS.push([x0, x1, z0, z1]); } continue; }
      // the door: toward the nearest street if one is close, else to the south (the alley)
      let door = "S", best = 1e9; for (const [s, px, pz] of [["N", cxm, z0 - 3], ["S", cxm, z1 + 3], ["W", x0 - 3, czm], ["E", x1 + 3, czm]]) { const dd = Math.min(...STREETS.map(S => S.d(px, pz))); if (dd < best) { best = dd; door = s; } } if (best > 12) door = ["S", "S", "E", "W", "N"][(R() * 5) | 0];
      addHouse(x0, z0, w, d, door); reserve(x0, x1, z0, z1); n++; } }
  console.log("houses", n); }
buildGardens();
// walled gardens and pens in the west of the town: a low mud wall round a plot of vegetables, a few palms, a pen for sheep and goats
function buildGardens() { const R = seeded(808); for (const [x0, x1, z0, z1] of GARDENS) { const gy = terrainH((x0 + x1) / 2, (z0 + z1) / 2), pen = R() < 0.4, col = 0xf2e8da;
    for (const [a0, a1, b0, b1] of [[x0, x1, z0, z0 + 0.4], [x0, x1, z1 - 0.4, z1], [x0, x0 + 0.4, z0, z1], [x1 - 0.4, x1, z0, (z0 + z1) / 2 - 0.6], [x1 - 0.4, x1, (z0 + z1) / 2 + 0.6, z1]]) addBox("mud", a0, a1, gy - 0.5, gy + (pen ? 1.3 : 1.6), b0, b1, { col });
    if (!pen) for (let k = 0; k < 2; k++) PALMS_AT.push([x0 + 2 + R() * (x1 - x0 - 4), z0 + 2 + R() * (z1 - z0 - 4)]); else PENS.push([(x0 + x1) / 2, (z0 + z1) / 2]); } }

