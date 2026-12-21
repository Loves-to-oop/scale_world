
// ---------- Area C furnished: what was found in each room, where it was found (Liggett 1982; Buccellati 1983; Rouault 1984) ----------
const inPoly = (x, z, Q) => { let c = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const [xi, zi] = Q[i], [xj, zj] = Q[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
const centroid = Q => [Q.reduce((s, p) => s + p[0], 0) / Q.length, Q.reduce((s, p) => s + p[1], 0) / Q.length];
// a random spot inside a room (local metres), away from its walls
function spotIn(name, R, margin = 0.35) { const Q = roomOf(name).poly; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of Q) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  for (let k = 0; k < 200; k++) { const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0); if (inPoly(x, z, Q) && acTop(AC.x + x, AC.z + z) === 0 && acTop(AC.x + x + margin, AC.z + z) === 0 && acTop(AC.x + x - margin, AC.z + z) === 0 && acTop(AC.x + x, AC.z + z + margin) === 0 && acTop(AC.x + x, AC.z + z - margin) === 0) return [x, z]; } return centroid(Q); }
// a doorway between two rooms: the door polygon nearest the midpoint of their centres; its width direction and its normal
function doorBetween(a, b) { const A = roomOf(a).c, B = roomOf(b).c, mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]; let best = null, bd = 1e9;
  for (const d of AREA_C.doors) { const c = centroid(d), dd = Math.hypot(c[0] - mid[0], c[1] - mid[1]); if (dd < bd) { bd = dd; best = d; } }
  const c = centroid(best); let sxx = 0, szz = 0, sxz = 0; for (const [x, z] of best) { sxx += (x - c[0]) ** 2; szz += (z - c[1]) ** 2; sxz += (x - c[0]) * (z - c[1]); }
  const ang = 0.5 * Math.atan2(2 * sxz, sxx - szz), w = [Math.cos(ang), Math.sin(ang)], n = [-w[1], w[0]]; let ext = 0; for (const [x, z] of best) ext = Math.max(ext, Math.abs((x - c[0]) * w[0] + (z - c[1]) * w[1]));
  const towardB = (B[0] - c[0]) * n[0] + (B[1] - c[1]) * n[1] > 0 ? 1 : -1; return { c, w, n: [n[0] * towardB, n[1] * towardB], half: ext }; }
const lw = ([x, z], y) => [AC.x + x, y, AC.z + z];
// a small box in the local frame, turned by `ry`
const lbox = (mat, x, z, y0, y1, hx, hz, ry, col) => { const [X, , Z] = lw([x, z], 0); addBox(mat, X - hx, X + hx, y0, y1, Z - hz, Z + hz, { ry, col, solid: false }); };
const FY = AC_FY;
// pottery of the Khana period at Terqa: wheel-made, pale yellow to white, mostly plain (Kelly-Buccellati and Shelby 1977): button-base goblets,
// ovoid jars with mould-made lower parts, spheroid jars, cooking pots of a coarse ware with gypsum grit
const PALE = M(0xdccfae, { roughness: 0.9, side: THREE.DoubleSide }), PALE2 = M(0xd2c4a0, { roughness: 0.9, side: THREE.DoubleSide }), COARSE = M(0x8a7a66, { roughness: 1 });
const GOBLET_G = lathe([[0.0, 0], [0.018, 0], [0.02, 0.012], [0.01, 0.025], [0.022, 0.05], [0.038, 0.1], [0.045, 0.15], [0.046, 0.17], [0.04, 0.17], [0.035, 0.12], [0.0, 0.03]], 10);
const OVOID_G = lathe([[0.0, 0], [0.05, 0.02], [0.16, 0.2], [0.2, 0.38], [0.18, 0.5], [0.09, 0.6], [0.07, 0.64], [0.085, 0.68], [0.0, 0.66]], 10);
// Khana vessel types from the drawings of TPR 4 (Kelly-Buccellati and Shelby 1977), at catalogued sizes, as [radius, height] in metres,
// outside up to the rim and back down the inside: goblet (TPR 4 44, H 10, button base, funnel neck); small biconical jar (TPR 4 26, H 20);
// tall jar with concave sides (TPR 4 32-33, H 21-24); medium ovoid jar (TPR 4 24, H 38); ring stand (TPR 4 54, H 11.5, D 18); globular pot
// (TPR 4 16, H 15); shallow bowl (TPR 4 7-8, H 5.5); deep bowl (TPR 4 2, H 22, D 35); bottle (TPR 4 38, H 16); platter (TPR 4 13); the
// lentoid "spheroid" flask (TPR 4 18, H 50) made of two wheel-thrown halves, its neck and double handle on the rim of the disc
const KG = { goblet: lathe([[0, 0], [0.01, 0], [0.012, 0.008], [0.04, 0.035], [0.05, 0.05], [0.035, 0.065], [0.032, 0.075], [0.038, 0.1], [0.034, 0.1], [0.028, 0.075], [0.03, 0.065], [0.042, 0.05], [0.033, 0.035], [0, 0.012]], 12),
  small: lathe([[0, 0], [0.03, 0], [0.035, 0.01], [0.07, 0.05], [0.085, 0.09], [0.06, 0.14], [0.036, 0.16], [0.035, 0.185], [0.05, 0.2], [0.045, 0.2], [0.03, 0.185], [0.03, 0.16], [0, 0.15]], 12),
  tall: lathe([[0, 0], [0.06, 0], [0.07, 0.03], [0.065, 0.08], [0.06, 0.14], [0.065, 0.19], [0.08, 0.22], [0.085, 0.232], [0.078, 0.232], [0.06, 0.2], [0.055, 0.02], [0, 0.02]], 12),
  ovoid: lathe([[0, 0], [0.06, 0.01], [0.12, 0.06], [0.155, 0.15], [0.16, 0.24], [0.14, 0.31], [0.09, 0.345], [0.07, 0.355], [0.075, 0.375], [0.085, 0.385], [0.072, 0.385], [0.062, 0.36], [0, 0.34]], 12),
  stand: lathe([[0.092, 0], [0.088, 0.02], [0.07, 0.06], [0.085, 0.1], [0.092, 0.115], [0.08, 0.115], [0.06, 0.06], [0.076, 0.0]], 12),
  pot: lathe([[0, 0], [0.04, 0], [0.08, 0.04], [0.09, 0.08], [0.075, 0.12], [0.06, 0.13], [0.066, 0.15], [0.056, 0.15], [0, 0.13]], 12),
  sbowl: lathe([[0, 0], [0.03, 0], [0.06, 0.045], [0.066, 0.055], [0.058, 0.055], [0.025, 0.008], [0, 0.008]], 12),
  deep: lathe([[0, 0], [0.045, 0], [0.05, 0.01], [0.12, 0.12], [0.16, 0.19], [0.165, 0.205], [0.178, 0.218], [0.17, 0.218], [0.15, 0.2], [0.11, 0.12], [0.04, 0.02], [0, 0.02]], 14),
  bottle: lathe([[0, 0], [0.012, 0], [0.05, 0.06], [0.055, 0.075], [0.02, 0.12], [0.014, 0.15], [0.028, 0.164], [0.02, 0.164], [0, 0.15]], 10),
  platter: lathe([[0, 0], [0.09, 0], [0.13, 0.05], [0.12, 0.05], [0.08, 0.012], [0, 0.012]], 14),
  spheroid: (() => { const I = new THREE.Matrix4(), g = new THREE.SphereGeometry(0.2, 16, 10).scale(1, 0.6, 1), neck = new THREE.CylinderGeometry(0.035, 0.042, 0.13, 10).rotateZ(Math.PI / 2).translate(0.25, 0, 0),
    rim = new THREE.TorusGeometry(0.045, 0.012, 6, 12).rotateY(Math.PI / 2).translate(0.315, 0, 0), h1 = new THREE.TorusGeometry(0.05, 0.01, 5, 10, Math.PI).rotateX(Math.PI / 2).translate(0.2, 0, 0);
    return mergeG([[g, I], [neck, I], [rim, I], [h1, I]]); })() };
const BURNT = M(0xa89e88, { roughness: 0.95, side: THREE.DoubleSide }), BURNT2 = M(0x7c7466, { roughness: 1, side: THREE.DoubleSide });   // secondarily burnt in the house fire: greyed and smoke-blackened
const STAND_G = lathe([[0.12, 0], [0.09, 0.08], [0.1, 0.16], [0.13, 0.18], [0.0, 0.18]], 10);
// ---- the temple ----
const NINK = (() => { const T = {};
  // the south facade toward the plaza: semi-engaged columns of mould-made half-round bricks, its whole length
  const A = [-7.4, 16.25], B = [7.22, 6.5], L = Math.hypot(B[0] - A[0], B[1] - A[1]), u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], out = [-u[1], u[0]];   // the wall's line, and outward (south-east, to the plaza)
  const HCOL_G = new THREE.CylinderGeometry(1, 1, 1, 10, 1, false, 0, Math.PI).translate(0, 0.5, 0), HCOL_M = new THREE.MeshStandardMaterial({ map: MUD_TEX, roughness: 0.95, color: 0xf4ecde }); for (let s = 0.6; s < L - 0.4; s += 1.05) { const x = A[0] + u[0] * s + out[0] * 0.62, z = A[1] + u[1] * s + out[1] * 0.62; if (acTop(AC.x + A[0] + u[0] * s, AC.z + A[1] + u[1] * s) === 0) continue; put("hcol", HCOL_G, HCOL_M, AC.x + x, FY, AC.z + z, 0.24, TEMPLE_H + 0.3, 0.24, Math.atan2(out[0], out[1]) - Math.PI / 2); }
  // the cella's doorway, rabbeted (recessed in steps), and three semi-engaged columns to its right; the entry's doorways rabbeted too
  const D = doorBetween("T2", "T3"), D1 = doorBetween("T1", "T2"); T.cellaDoor = D;
  for (const Dd of [D, D1]) for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const off = Dd.half + 0.1 + k * 0.22, x = Dd.c[0] + Dd.w[0] * s * off - Dd.n[0] * (0.55 - k * 0.14), z = Dd.c[1] + Dd.w[1] * s * off - Dd.n[1] * (0.55 - k * 0.14); lbox("mud", x, z, FY, FY + TEMPLE_H - 0.6 + k * 0.2, 0.11, 0.11, -Math.atan2(Dd.w[1], Dd.w[0]), 0xfaf6ee); }
  for (let k = 0; k < 3; k++) { const off = D.half + 0.7 + k * 0.62, x = D.c[0] + D.w[0] * off - D.n[0] * 0.6, z = D.c[1] + D.w[1] * off - D.n[1] * 0.6; put("hcol2", CYL_G, HCOL_M, AC.x + x, FY, AC.z + z, 0.2, TEMPLE_H, 0.2); }
  // the courtyard: a hearth in the middle, low benches along the walls; benches in the entry room too
  const c2 = roomOf("T2").c; lbox("plain", c2[0], c2[1], FY, FY + 0.12, 0.5, 0.5, 0, 0x7a5a44); lbox("plain", c2[0], c2[1], FY + 0.12, FY + 0.14, 0.36, 0.36, 0, 0x3a3430); T.hearth = c2;
  for (const rn of ["T2", "T1"]) { const Q = roomOf(rn).poly, C = centroid(Q); for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1.6) continue;
      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; let nn = [-t[1], t[0]]; if ((C[0] - m[0]) * nn[0] + (C[1] - m[1]) * nn[1] < 0) nn = [-nn[0], -nn[1]];
      lbox("mud", m[0] - nn[0] * 0.05, m[1] - nn[1] * 0.05, FY, FY + 0.42, l / 2 - 0.3, 0.22, -Math.atan2(t[1], t[0]), 0xf2eadc); } }
  // the cella: the altar at its far (west) end, plastered and whitewashed, the goddess's image on it; beside it the little bronze dog,
  // her animal, on its spike; on the floor nearby, hidden in a cloth bag, the hoard of 6,737 beads
  const Q3 = roomOf("T3").poly, c3 = centroid(Q3); let wx = 1e9, wz = 0; for (const [x, z] of Q3) if (x < wx) { wx = x; wz = z; }
  const al = [wx + 1.0, (wz + c3[1]) / 2], face = Math.atan2(D.c[0] - al[0], D.c[1] - al[1]); lbox("mud", al[0], al[1], FY, FY + 1.0, 0.75, 0.6, 0, 0xfbf8f2); lbox("mud", al[0] + 0.45, al[1], FY, FY + 0.35, 0.45, 0.5, 0, 0xfbf8f2); T.altar = al; T.face = face;
  put("dog", (() => { const g = quadGeo({ L: 0.09, H: 0.07, g: 0.04, nr: 0.04, nf: 0.03, hl: 0.03, ha: 1.3, ear: 0.015, tail: 0.04, ta: -0.9, col: 0x6a5a3a }); return g; })(), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.7, roughness: 0.4 }), AC.x + al[0] + 0.95, FY + 0.35, AC.z + al[1] + 0.25, 1, 1, 1, face);
  put("beadbag", SPHERE_G, M(0xc8bc9c), AC.x + al[0] + 1.1, FY + 0.1, AC.z + al[1] - 0.55, 0.13, 0.1, 0.13);
  // the sacristy (T4): tablets, among them mathematical exercises and blank tablets ready for use: a place where scribes were trained
  { const R = seeded(44), [sx, sz] = spotIn("T4", R, 0.4); lbox("mud", sx, sz, FY, FY + 0.45, 0.6, 0.3, 0, 0xf0e6d6); for (let k = 0; k < 8; k++) put("tab4", BOX_G, KM.tablet, AC.x + sx - 0.5 + k * 0.13, FY + 0.45, AC.z + sz + (R() - 0.5) * 0.3, 0.06, 0.025, 0.08, R()); T.sacristy = [sx, sz]; }
  // room 5 (off the courtyard by an arched doorway of corbelled brick): two plastered tables of mud brick, about 80 cm high
  { const D5 = doorBetween("T2", "T5"); for (const k of [1.2, 2.3]) { const x = D5.c[0] + D5.n[0] * 1.3 + D5.w[0] * k, z = D5.c[1] + D5.n[1] * 1.3 + D5.w[1] * k; lbox("mud", x, z, FY, FY + 0.8, 0.4, 0.4, -Math.atan2(D5.w[1], D5.w[0]), 0xf6f0e4); }
    // the arch: corbelled courses stepping in over the doorway
    for (let k = 0; k < 4; k++) for (const s of [-1, 1]) lbox("mud", D5.c[0] + D5.w[0] * s * (D5.half - k * 0.12), D5.c[1] + D5.w[1] * s * (D5.half - k * 0.12), FY + 1.7 + k * 0.12, FY + 1.82 + k * 0.12, 0.12, 0.5, -Math.atan2(D5.w[1], D5.w[0]), 0xf2eadc); }
  // room 7: a heap of sheep and goat bones, bronze tools; rooms 8-9: a grindstone, a tripod bowl of stone; storage jars in the service rooms
  { const R = seeded(77), [bx, bz] = spotIn("T7", R, 0.5); for (let k = 0; k < 40; k++) put("bone", CYL_G, M(0xe8dcc0), AC.x + bx + (R() - 0.5) * 0.7, FY + R() * 0.12, AC.z + bz + (R() - 0.5) * 0.6, 0.015, 0.12 + R() * 0.15, 0.015, R() * 6, 1.2 + R(), R());
    put("saw", BOX_G, KM.bronze, AC.x + bx + 0.7, FY, AC.z + bz, 0.03, 0.01, 0.3, 0.5);
    const [gx, gz] = spotIn("T8", R, 0.5); put("quern", BOX_G, KM.stone, AC.x + gx, FY, AC.z + gz, 0.55, 0.18, 0.32, 0.4); put("rubber", BOX_G, KM.stone, AC.x + gx, FY + 0.18, AC.z + gz, 0.25, 0.08, 0.14, 0.4);
    const [tx, tz] = spotIn("T9", R, 0.5); put("tripod", lathe([[0, 0.12], [0.16, 0.14], [0.2, 0.2], [0.18, 0.22], [0, 0.18]], 10), KM.stone, AC.x + tx, FY, AC.z + tz); for (let k = 0; k < 3; k++) put("tripleg", CYL_G, KM.stone, AC.x + tx + Math.cos(k * 2.1) * 0.1, FY, AC.z + tz + Math.sin(k * 2.1) * 0.1, 0.025, 0.13, 0.025);
    for (const rn of ["T10", "T11"]) for (let k = 0; k < 3; k++) { const [x, z] = spotIn(rn, R, 0.4); put("pjar", OVOID_G, PALE, AC.x + x, FY, AC.z + z, 1.5, 1.5, 1.5, R() * 6); } }
  // in the entry room, the bullae rolled with the seal that names Ninkarrak; before an arched doorway, the tablet listing offerings, Ninkarrak first
  { const R = seeded(12), [ex, ez] = spotIn("T1", R, 0.5); for (let k = 0; k < 2; k++) put("bulla", SPHERE_G, KM.seal, AC.x + ex + k * 0.2, FY + 0.02, AC.z + ez, 0.04, 0.025, 0.035);
    const D5 = doorBetween("T2", "T5"); put("offlist", BOX_G, KM.tablet, AC.x + D5.c[0] - D5.n[0] * 0.8, FY, AC.z + D5.c[1] - D5.n[1] * 0.8, 0.05, 0.02, 0.07, 0.3); }
  return T; })();
// ---- the house of Puzurum ----
const PUZ = (() => { const T = {}, R = seeded(1725);
  // the "archive" (STCA 1): not an archive at all but a storeroom of things out of use (Buccellati): some 100 pieces of tablets and their
  // opened envelopes scattered in the debris, over 5,000 sherds, a broken oval tub (68 x 78 x 63 cm), a hematite weight in the shape of a duck,
  // a silver crescent, deer antler, tokens, lids, bullae and tags
  for (let k = 0; k < 70; k++) { const [x, z] = spotIn("P1", R, 0.15); put("tabfrag", BOX_G, KM.tablet, AC.x + x, FY + R() * 0.03, AC.z + z, 0.02 + R() * 0.04, 0.015, 0.02 + R() * 0.05, R() * 6, R() * 0.4, R() * 0.4); }
  for (let k = 0; k < 90; k++) { const [x, z] = spotIn("P1", R, 0.1); put("sherd", BOX_G, PALE2, AC.x + x, FY + R() * 0.02, AC.z + z, 0.03 + R() * 0.05, 0.008, 0.02 + R() * 0.05, R() * 6, R() * 0.5, R() * 0.5); }
  { const [x, z] = spotIn("P1", R, 0.5); const tub = lathe([[0.0, 0], [0.3, 0.02], [0.36, 0.3], [0.39, 0.6], [0.37, 0.63], [0.33, 0.33], [0.0, 0.05]], 14); put("tub", tub, PALE2, AC.x + x, FY, AC.z + z, 1, 1.05, 0.87, R()); T.tub = [x, z]; }
  { const [x, z] = spotIn("P1", R, 0.3); put("duck", SPHERE_G, M(0x2a2a2e, { metalness: 0.5, roughness: 0.3 }), AC.x + x, FY + 0.01, AC.z + z, 0.012, 0.008, 0.02); put("antler", CYL_G, M(0xd8cab0), AC.x + x + 0.3, FY + 0.03, AC.z + z + 0.1, 0.02, 0.4, 0.02, 1.0, Math.PI / 2 - 0.1, 0.2); T.archive = [x, z]; }
  // the rest of what lay in the 'attic' (TPR 10, 38-40): a large jar and a jar stand, a perforated platter, three jar stoppers, a fragment of a
  // clay model cart, a stone mortar (perhaps reused as a door socket), a burnt wooden panel (perhaps the door), a perforated stone disc,
  // barley, mud bricks stacked without mortar, and two half-round installations full of ash
  { const [x, z] = spotIn("P1", R, 0.6); put("pv:big", JAR_G, PALE, AC.x + x, FY + 0.08, AC.z + z, 0.75, 0.75, 0.75, R()); put("pv:stand", KG.stand, PALE2, AC.x + x, FY, AC.z + z, 1.7, 1.2, 1.7); T.bigjar = [x, z]; }
  { const [x, z] = spotIn("P1", R, 0.4); put("pv:platter", KG.platter, PALE2, AC.x + x, FY, AC.z + z, 1.4, 1, 1.4); for (let k = 0; k < 3; k++) put("pv:stopper", CYL_G, KM.clay, AC.x + x + 0.3 + k * 0.12, FY, AC.z + z + 0.25, 0.045, 0.035, 0.045); }
  { const [x, z] = spotIn("P1", R, 0.3); put("cart", BOX_G, KM.clay, AC.x + x, FY, AC.z + z, 0.09, 0.05, 0.13, R()); put("cartw", CYL_G, KM.clay, AC.x + x + 0.07, FY + 0.03, AC.z + z, 0.03, 0.012, 0.03, 0, 0, Math.PI / 2); T.cart = [x, z]; }
  { const [x, z] = spotIn("P1", R, 0.4); put("mortar", CYL_G, KM.stone, AC.x + x, FY, AC.z + z, 0.2, 0.16, 0.2); put("disc", CYL_G, KM.stone, AC.x + x + 0.35, FY, AC.z + z - 0.1, 0.07, 0.025, 0.07); }
  { const [x, z] = spotIn("P1", R, 0.6); put("panel", BOX_G, M(0x1c1814, { roughness: 1 }), AC.x + x, FY, AC.z + z, 0.85, 0.04, 1.6, R() * 3); T.panel = [x, z]; }
  { const [x, z] = spotIn("P1", R, 0.5); for (let k = 0; k < 6; k++) lbox("mud", x + (k % 2) * 0.37, z, FY + Math.floor(k / 2) * 0.115, FY + Math.floor(k / 2) * 0.115 + 0.11, 0.35, 0.35, 0, 0xe0d2b8); T.bricks = [x, z]; }
  for (let q = 0; q < 2; q++) { const [x, z] = spotIn("P1", R, 0.5); for (let k = 0; k < 7; k++) { const a = k / 6 * Math.PI; lbox("mud", x + Math.cos(a) * 0.32, z + Math.sin(a) * 0.32, FY, FY + 0.14, 0.16, 0.1, a, 0xd8c8b0); } put("ash", BOX_G, KM.ash, AC.x + x, FY, AC.z + z + 0.12, 0.55, 0.03, 0.28); }
  for (let k = 0; k < 120; k++) { const [x, z] = spotIn("P1", R, 0.2); put("barley", SPHERE_G, M(0x3a2a18), AC.x + x, FY + 0.005, AC.z + z, 0.004, 0.003, 0.008, R() * 6); }   // carbonised barley grains
  // the room by it: a large bin, a door socket and threshold; here the letter "To my brother" was found
  { const [x, z] = spotIn("P2", R, 0.6); lbox("mud", x, z, FY, FY + 0.7, 0.6, 0.4, R(), 0xe8dcc6); }
  // the pantry (STCA 3 = SG4 FT13), nearest the cliff, half of it lost: 76 things on a floor of a little over 3 m2, mostly pots, a few stone
  // tools, all burnt in the fire that destroyed the house. Placed from the excavators' sketch plan (TPR 1, fig. 7; its corner is the angle of
  // the two surviving walls), each pot drawn from the type drawings of TPR 4 at its catalogued size; the pots the plan does not identify are
  // given the type their outline on the plan suggests (by size). The type collection of Khana pottery: wheel-made, pale yellow to white.
  { const ax = 9.95, az = -12.45, at = (px, py) => { const u = (px - 210) / 190, v = (737 - py) / 190; return [ax + 0.707 * (u + v), az + 0.707 * (u - v)]; };
    const burnt = [PALE, PALE2, BURNT, PALE, BURNT2], pk = (k, geo, x, z, s = 1, y = FY, rx = 0, rz = 0) => put("pv:" + k, geo, burnt[(Math.abs(x * 97 + z * 31) | 0) % burnt.length], AC.x + x, y, AC.z + z, s, s, s, R() * 6, rx, rz);
    // [field number, x, y on the plan (px), what]
    const PLAN = [[51, 230, 130, "gob"], [67, 228, 143, "gob"], [43, 225, 158, "gob"], [42, 240, 170, "gobL"], [57, 225, 183, "gob"], [66, 222, 197, "mini"], [41, 232, 193, "stand"], [39, 265, 205, "tall"], [34, 290, 225, "gob"], [38, 232, 228, "gob"],
      [36, 290, 240, "gob"], [49, 255, 243, "gob"], [63, 275, 262, "gobS"], [68, 290, 265, "mini"], [50, 230, 262, "gob"], [45, 230, 292, "gob"], [44, 262, 292, "gobS"], [48, 290, 290, "gob"], [58, 218, 300, "mini"], [46, 240, 318, "gob"], [47, 275, 322, "gobS"],
      [32, 320, 400, "small"], [31, 297, 448, "small"], [53, 268, 497, "bigjar"], [23, 215, 520, "pot"], [22, 265, 555, "pot"], [21, 215, 580, "standL"], [20, 215, 640, "standL"], [19, 250, 690, "sbowl"], [18, 290, 715, "mini"], [75, 325, 695, "gobS"], [56, 335, 705, "mini"],
      [52, 350, 680, "gob"], [55, 375, 682, "sbowl"], [16, 355, 715, "gob"], [15, 385, 720, "stand"], [30, 375, 450, "ovoid"], [69, 375, 425, "grind"], [28, 420, 415, "sherd"], [9, 438, 447, "ovoid"], [40, 470, 460, "gob"], [70, 385, 500, "bottle"], [27, 405, 525, "gob"],
      [35, 455, 510, "small"], [26, 390, 555, "small"], [25, 445, 560, "ovoid"], [37, 465, 568, "gobS"], [10, 525, 565, "ovoid"], [24, 380, 600, "pot"], [54, 440, 610, "gob"], [11, 460, 598, "sherd"], [12, 450, 650, "grind"], [14, 440, 690, "deep"], [13, 440, 690, "tall"],
      [1, 528, 660, "spheroid"], [64, 575, 620, "gob"], [61, 590, 590, "gobS"], [2, 605, 600, "tall"], [77, 485, 718, "sherd"], [71, 500, 730, "gob"], [6, 580, 730, "sbowl"], [17, 620, 735, "platter"], [3, 625, 650, "small"], [62, 635, 680, "gob"], [7, 680, 665, "gob"],
      [60, 650, 700, "mini"], [4, 655, 700, "cloves"], [8, 690, 688, "gob"], [5, 690, 715, "sbowl"], [59, 660, 650, "gobS"]];
    for (const [n, px, py, what] of PLAN) { const [x, z] = at(px, py); T.pantry ??= []; T.pantry.push([x, z, what, n]);
      if (what === "gob") pk("gob", KG.goblet, x, z, 0.95 + R() * 0.1); else if (what === "gobS") pk("gobS", KG.goblet, x, z, 0.72); else if (what === "gobL") pk("gobL", KG.goblet, x, z, 1.5);
      else if (what === "mini") pk("mini", KG.small, x, z, 0.32); else if (what === "small") pk("small", KG.small, x, z, 0.95 + R() * 0.15); else if (what === "tall") pk("tall", KG.tall, x, z, 1 + R() * 0.08);
      else if (what === "stand") pk("stand", KG.stand, x, z); else if (what === "standL") { pk("stand", KG.stand, x, z, 1.1); pk("ovoid", KG.ovoid, x, z, 1, FY + 0.09); }   // a jar on its ring stand
      else if (what === "ovoid") pk("ovoid", KG.ovoid, x, z, 0.85 + R() * 0.2); else if (what === "pot") pk("pot", KG.pot, x, z, 1 + R() * 0.3); else if (what === "sbowl") pk("sbowl", KG.sbowl, x, z);
      else if (what === "bottle") pk("bottle", KG.bottle, x, z); else if (what === "platter") pk("platter", KG.platter, x, z); else if (what === "deep") pk("deep", KG.deep, x, z);
      else if (what === "bigjar") { pk("stand", KG.stand, x, z, 1.6); pk("big", JAR_G, x, z, 0.62, FY + 0.1); }   // a large jar on a ring stand
      else if (what === "spheroid") { pk("sbowlB", KG.deep, x + 0.05, z, 0.9, FY, 0.5); put("pv:sph", KG.spheroid, BURNT, AC.x + x, FY + 0.2, AC.z + z, 1, 1, 1, 0.7, Math.PI / 2 - 0.25); T.spheroid = [x, z]; }   // the big lentoid flask, propped on its side on a broken bowl
      else if (what === "cloves") T.clovesAt = [x, z];   // ASH2-89, the small jar with its neck broken off, that held the cloves
      else if (what === "grind") { put("pv:grind", BOX_G, KM.stone, AC.x + x, FY, AC.z + z, 0.28, 0.08, 0.18, R() * 3); }
      else if (what === "sherd") for (let q = 0; q < 4; q++) put("sherd", BOX_G, PALE2, AC.x + x + (R() - 0.5) * 0.2, FY + 0.01, AC.z + z + (R() - 0.5) * 0.2, 0.06, 0.01, 0.05, R() * 6, R() * 0.4); }
    { const [x, z] = at(445, 688); T.deepbowl = [x, z]; } { const [x, z] = at(255, 250); T.goblets = [x, z]; }
    // under the floor, a child's burial in a globular pot (TPR 4 15); in the pantry also a clay jar stopper baked in the fire, a bronze pin, a pendant of white stone
    { const [x, z] = at(330, 560); put("pv:stopper", CYL_G, KM.clay, AC.x + x, FY, AC.z + z, 0.049, 0.037, 0.049); } }
  { const [x, z] = T.clovesAt; put("clovejar", lathe([[0.0, 0], [0.05, 0.01], [0.1, 0.1], [0.11, 0.17], [0.06, 0.24], [0.055, 0.24], [0.0, 0.22]], 10), PALE, AC.x + x, FY, AC.z + z, 1, 1, 1, 0, 0.6, 0.2); T.cloves = [x, z]; }
  // the courtyard (STCA 4): a small hearth shaped to fit a cooking pot, an oven, a bin of packed mud; the walls plastered, worn by rain and
  // patched with mud and sherds
  const C = LOST.court; { const x = C[0] - 1.6, z = C[1] - 0.8; lbox("plain", x, z, FY, FY + 0.18, 0.32, 0.32, 0, 0x7a5a44); put("cookpot", lathe([[0.0, 0], [0.12, 0.02], [0.17, 0.12], [0.15, 0.22], [0.13, 0.24], [0.0, 0.22]], 10), COARSE, AC.x + x, FY + 0.1, AC.z + z); T.hearth = [x, z]; }
  { const x = C[0] + 1.2, z = C[1] - 1.6; put("oven", OVEN_G, KM.clay, AC.x + x, FY, AC.z + z); T.oven = [x, z]; lbox("mud", C[0] + 0.2, C[1] + 1.8, FY, FY + 0.6, 0.55, 0.45, 0.3, 0xe8dcc6); }
  return T; })();

// the image of Ninkarrak on the altar: nothing of it survives and her form is not known. Here a seated figure in the dress of goddesses in
// Old Babylonian art (a tiered, flounced robe, a horned crown), gilded, stands for it; the dog, her animal, is the excavated find beside it.
{ const G = new THREE.Group(), gold = M(0xd4aa48, { metalness: 0.85, roughness: 0.28 }), lapis = M(0x1c2a5a, { roughness: 0.45 }), robeM = M(0xe8e0cc, { roughness: 0.6 }), band = M(0xb8902e, { metalness: 0.6, roughness: 0.4 });
  const L = { role: "woman", s: 0.95, robe: false, shawl: true, veil: false, beads: true, sandals: true }, P = poseOf("sit", 0, 0); Object.assign(P, { aR: -0.7, eR: -1.2, aL: -0.6, eL: -1.1 });
  const out = []; partMatrices(0, 0, 0, 0, L, P, out); const matFor = pn => /^(leg|shin|arm|fore|hand|head|torso)/.test(pn) ? gold : /hair|bun|brows/.test(pn) ? lapis : pn === "eyes" ? M(0x101010) : pn === "eyeW" ? M(0xf0ece0) : /shawl|belt|beads|hem/.test(pn) ? band : /shoe/.test(pn) ? gold : robeM;
  PARTS.forEach((pn, k) => { if (out[k] === ZEROM) return; const m = new THREE.Mesh(PGEO[pn] || PG[pn], matFor(pn)); m.applyMatrix4(out[k]); m.castShadow = true; G.add(m); });
  const head = out[PARTS.indexOf("head")], crown = new THREE.Group(); crown.add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.12, 14), gold)); crown.children[0].position.y = 0.06;
  for (let k = 0; k < 2; k++) for (const sx of [-1, 1]) { const hn = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.011, 4, 10, Math.PI * 0.75), gold); hn.position.set(sx * 0.06, 0.03 + k * 0.06, 0.03); hn.rotation.set(0, Math.PI / 2, sx > 0 ? -0.2 : Math.PI + 0.2); crown.add(hn); }
  crown.applyMatrix4(new THREE.Matrix4().copy(head).multiply(new THREE.Matrix4().makeTranslation(0, 0.755, -0.006))); G.add(crown);
  const seat = new THREE.Mesh(BOX_G, KM.wood); seat.scale.set(0.6, 0.45, 0.55); seat.position.set(0, 0, -0.08); G.add(seat);
  G.position.set(AC.x + NINK.altar[0], FY + 1.0, AC.z + NINK.altar[1]); G.rotation.y = NINK.face; G.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(G); }
// a lamp burning in the cella, before the goddess
const NINK_LIGHT = new THREE.PointLight(0xffb070, 0, 12, 1.6); NINK_LIGHT.position.set(AC.x + NINK.altar[0] + 1.6, FY + 2.0, AC.z + NINK.altar[1]); scene.add(NINK_LIGHT);
