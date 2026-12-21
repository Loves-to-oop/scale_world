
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
const PALE = M(0xdccfae, { roughness: 0.9 }), PALE2 = M(0xd2c4a0, { roughness: 0.9 }), COARSE = M(0x8a7a66, { roughness: 1 });
const GOBLET_G = lathe([[0.0, 0], [0.018, 0], [0.02, 0.012], [0.01, 0.025], [0.022, 0.05], [0.038, 0.1], [0.045, 0.15], [0.046, 0.17], [0.04, 0.17], [0.035, 0.12], [0.0, 0.03]], 10);
const OVOID_G = lathe([[0.0, 0], [0.05, 0.02], [0.16, 0.2], [0.2, 0.38], [0.18, 0.5], [0.09, 0.6], [0.07, 0.64], [0.085, 0.68], [0.0, 0.66]], 10);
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
  // the room by it: a large bin, a door socket and threshold; here the letter "To my brother" was found
  { const [x, z] = spotIn("P2", R, 0.6); lbox("mud", x, z, FY, FY + 0.7, 0.6, 0.4, R(), 0xe8dcc6); }
  // the pantry (STCA 3), nearest the cliff, half of it lost: 76 vessels on the floor, big jars on stands, goblets nested round a cylindrical
  // vessel, grinders; and among them a jar with its neck broken off, holding a handful of cloves
  for (let k = 0; k < 40; k++) { const [x, z] = spotIn("P3", R, 0.12); const r = R(); if (r < 0.35) { put("pgob", GOBLET_G, PALE, AC.x + x, FY, AC.z + z, 1.1, 1.1, 1.1, R()); } else if (r < 0.7) { put("pjar", OVOID_G, PALE, AC.x + x, FY, AC.z + z, 0.9 + R() * 0.5, 0.9 + R() * 0.5, 0.9 + R() * 0.5, R() * 6); } else if (r < 0.85) { put("pstand", STAND_G, PALE2, AC.x + x, FY, AC.z + z, 1.4, 1.4, 1.4); put("pjar", OVOID_G, PALE, AC.x + x, FY + 0.25, AC.z + z, 1.4, 1.4, 1.4, R() * 6); } else put("grinder", BOX_G, KM.stone, AC.x + x, FY, AC.z + z, 0.3, 0.08, 0.18, R() * 6); }
  { const [x, z] = spotIn("P3", R, 0.2); put("clovejar", lathe([[0.0, 0], [0.05, 0.01], [0.1, 0.1], [0.11, 0.17], [0.06, 0.24], [0.055, 0.24], [0.0, 0.22]], 10), PALE, AC.x + x, FY, AC.z + z, 1, 1, 1, 0, 0.6, 0.2); T.cloves = [x, z]; }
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
