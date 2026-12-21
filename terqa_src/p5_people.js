// ---------- the people: who is where, doing what, on a spring morning ----------
const NC = IS_HEADSET ? 280 : 440, crowd = new Crowd(NC), AG = [];
function agent(role, o) { if (AG.length >= NC) return null; const i = AG.length, L = looks(i, role); crowd.look(i, L); const A = { i, L, role: L.role, h: 0, kind: "stand", ph: i * 1.7, shown: false, ...o };
  if (A.y === undefined) A.y = standH(A.x, A.z, A.yHint ?? terrainH(A.x, A.z) + 0.5); AG.push(A); return A; }
// walkers go back and forth along a path (a list of points), at a walking pace
const walker = (role, path, o = {}) => { const P = line(path), L = path.slice(1).reduce((s, p, k) => s + Math.hypot(p[0] - path[k][0], p[1] - path[k][1]), 0); return agent(role, { x: path[0][0], z: path[0][1], path, plen: L, s: (o.s0 ?? Math.random()) * L, sp: 1.1 + Math.random() * 0.35, kind: o.kind || "walk", back: o.back || "walk", ...o }); };
function pathAt(path, s) { for (let k = 1; k < path.length; k++) { const [ax, az] = path[k - 1], [bx, bz] = path[k], l = Math.hypot(bx - ax, bz - az); if (s <= l || k === path.length - 1) { const f = clampN(s / l, 0, 1); return [ax + (bx - ax) * f, az + (bz - az) * f, Math.atan2(bx - ax, bz - az)]; } s -= l; } return [...path[0], 0]; }

{ const R = seeded(2024), at = ([x, z]) => [AC.x + x, AC.z + z];
  // the temple of Ninkarrak: a priest at the altar, one by the hearth; people at prayer in the courtyard; a pupil scribe in the sacristy
  // with the practice tablets; a servant grinding grain in the service rooms
  { const [x, z] = at(NINK.altar); agent("priest", { x: x + 1.6, z: z, y: FY, kind: "pray", h: NINK.face + Math.PI }); const [hx, hz] = at(NINK.hearth); agent("priest", { x: hx + 1.0, z: hz + 0.4, y: FY, kind: "talk", h: -1.2 });
    for (let k = 0; k < 3; k++) agent(k === 1 ? "woman" : "man", { x: hx - 1.5 + k * 1.1, z: hz - 1.8, y: FY, kind: k === 1 ? "pray" : "bow", h: NINK.face + Math.PI });
    const [sx, sz] = at(NINK.sacristy); agent("scribe", { x: sx, z: sz + 0.75, y: FY + 0.0, kind: "write", h: Math.PI });
    const [gx, gz] = at(spotIn("T8", R, 0.6)); agent("woman", { x: gx, z: gz, y: FY, kind: "kneel", h: R() * TAU }); }
  // the house of Puzurum: Puzurum, his cylinder seal at his neck; the household at the hearth and the oven; a child
  { const [cx, cz] = at(PUZ.hearth), [ox, oz] = at(PUZ.oven); agent("scribe", { x: cx + 1.4, z: cz + 1.2, y: FY, kind: "talk", h: -2.2 }); agent("woman", { x: cx + 0.55, z: cz, y: FY, kind: "kneel", h: -Math.PI / 2 });
    agent("woman", { x: ox - 0.7, z: oz, y: FY, kind: "knead", h: Math.PI / 2 }); agent("child", { x: cx + 2.4, z: cz - 0.6, y: FY, kind: "sitground", h: 1 }); }
  // the plaza and the streets: people coming and going; at the gate and the sally port, guards
  for (let k = 0; k < 10; k++) walker(null, [[AC.x + 6 + R() * 4, AC.z + 20 + R() * 4], [AC.x - 30, AC.z + 30], [Math.cos(GATE.a) * 230 + 20, Math.sin(GATE.a) * 230]], { kind: R() < 0.25 ? "carry" : "walk" });
  for (let k = 0; k < 6; k++) walker(null, [[AC.x - 8, AC.z - 22], [AC.x - 20, AC.z - 60], [40, -60]]);
  for (let k = 0; k < 10; k++) walker(null, STREETS[0].P.map(([x, z]) => [x + (R() - 0.5) * 2, z + (R() - 0.5) * 2]), { kind: R() < 0.3 ? "shoulder" : "walk" });
  for (let k = 0; k < 4; k++) walker("child", [[AC.x - 4, AC.z + 18], [AC.x + 8, AC.z + 28]], { sp: 1.6 });
  for (const s of [-1, 1]) { const a = GATE.a + s * 0.012; agent("soldier", { x: Math.cos(a) * 306, z: Math.sin(a) * 306, kind: "guard", h: -GATE.a + Math.PI / 2 }); }
  agent("soldier", { x: Math.cos(SALLY.a) * 308, z: Math.sin(SALLY.a) * 308 + 1.6, kind: "guard", h: Math.PI / 2 });
  // the houses: women grinding and baking in courtyards, spinning; men at their doors; someone on a roof (all part of the reconstructed town)
  for (const H of HOUSES) { if (R() > 0.2) continue; const ccx = (H.cx0 + H.cx1) / 2, ccz = (H.cz0 + H.cz1) / 2 + 0.6, r = R();
    if (r < 0.35) agent("woman", { x: ccx + 0.8, z: ccz - 0.45, kind: "kneel", h: 0, y: H.fy }); else if (r < 0.55) agent("woman", { x: H.cx1 - 1.4, z: H.cz1 - 0.7, kind: "knead", h: Math.PI / 2, y: H.fy }); else if (r < 0.7) agent("woman", { x: ccx - 0.8, z: ccz, kind: "spin", h: R() * TAU, y: H.fy });
    else if (r < 0.85) { const dx = H.door === "E" ? H.x1 + 0.7 : H.door === "W" ? H.x0 - 0.7 : (H.x0 + H.x1) / 2 + 1.2, dz = H.door === "S" ? H.z1 + 0.7 : H.door === "N" ? H.z0 - 0.7 : (H.z0 + H.z1) / 2 + 1.2; agent("man", { x: dx, z: dz, kind: "talk", h: R() * TAU }); agent(R() < 0.5 ? "man" : "elder", { x: dx + 0.9, z: dz + 0.5, kind: "talk", h: R() * TAU }); }
    else agent(R() < 0.5 ? "woman" : "child", { x: H.x0 + 2, z: H.z0 + 1.6, kind: "sitground", h: R() * TAU, y: H.fy + H.H + 0.3 }); }
  // outside the walls: reapers in the barley (it ripens in April and May), shepherds with the flocks, gardeners
  let reap = 0; for (let k = 0; k < 4000 && reap < 14; k++) { const a = R() * TAU, r = 420 + R() * 500, x = Math.cos(a) * r, z = Math.sin(a) * r; if (landUse(x, z) !== "barley") continue; for (let q = 0; q < 2; q++) agent(q ? "woman" : "worker", { x: x + q * 2.5, z: z + q * 0.6, kind: "reap", h: R() * TAU }); reap += 2; }
  for (const [x, z] of FLOCKS) agent("worker", { x: x + 12, z: z - 6, kind: "guard", h: R() * TAU });
  for (const [x0, x1, z0, z1] of GARDENS.slice(0, 10)) agent("worker", { x: (x0 + x1) / 2, z: (z0 + z1) / 2, kind: "hoe", h: R() * TAU }); }

const SHOW_R = IS_HEADSET ? 140 : 260;
function peopleStep(dt, t) { for (const A of AG) { if (A.path) { A.s += A.sp * dt * (A.dir || 1); if (A.s > A.plen) { A.s = A.plen; A.dir = -1; } else if (A.s < 0) { A.s = 0; A.dir = 1; } const [x, z, h] = pathAt(A.path, A.s); A.x = x; A.z = z; A.h = (A.dir || 1) > 0 ? h : h + Math.PI; A.y = standH(x, z, A.y + 0.5); A.cur = (A.dir || 1) > 0 ? A.kind : A.back; }
    const d = Math.hypot(A.x - P_.x, A.z - P_.z); if (d > SHOW_R) { if (A.shown) { crowd.hide(A.i); A.shown = false; } continue; }
    A.shown = true; crowd.set(A.i, A.x, A.y, A.z, A.h, A.cur || A.kind, t + A.ph, A.path ? 1 : 0); }
  crowd.done(); }

