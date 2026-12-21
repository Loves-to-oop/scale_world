
// ---------- the river: boats (conjectural, like the river's course) ----------
// The Mari letters tell of boats on the Euphrates carrying grain, wine, oil, timber and stone, and of Terqa on the way. Where the river ran
// by Terqa about 1700 BC is not known; here a cargo boat goes down it, and reed skiffs lie at a landing below the city.
// a hull: a lofted shell, its ends rising, closed on top by a deck or the bundles
function hullGeo(L, B, D, rise, sheer = 0.25) { const NU = 18, NV = 8, pos = [], idx = []; for (let i = 0; i <= NU; i++) { const u = i / NU, z = (u - 0.5) * L, e = Math.abs(2 * u - 1), w = Math.max(0.05, 1 - e ** 2.2), up = rise * e ** 3.2 + sheer * e * e;
    for (let j = 0; j <= NV; j++) { const a = Math.PI * j / NV; pos.push(Math.cos(a) * B / 2 * w, D - Math.sin(a) * D * Math.max(0.35, Math.sqrt(w)) + up, z); } }
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + NV + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const uv = []; for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) uv.push(i / NU * L / 1.5, j / NV * 2); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); return g; }
const PLANK_M = new THREE.MeshStandardMaterial({ map: tex(256, 256, (g, w, h) => { g.fillStyle = "#6a5038"; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) { g.fillStyle = ["#74583c", "#664c34", "#7a5e42"][(y / 32) % 3]; g.fillRect(0, y + 1, w, 30); g.fillStyle = "rgba(30,20,10,.5)"; g.fillRect(0, y, w, 1.5); for (let x = (y * 7) % 64; x < w; x += 64) g.fillRect(x, y + 13, 3, 3); } }), roughness: 0.8, side: THREE.DoubleSide });
const BOATS = [];
function cargoBoat(x, z, ry, cargo) { const G = new THREE.Group(), L = 14, B = 3.6, hull = new THREE.Mesh(hullGeo(L, B, 1.3, 1.4), PLANK_M); hull.castShadow = true; G.add(hull);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(B * 0.82, 0.08, L * 0.7), KM.wood); deck.position.y = 1.05; G.add(deck);
  const mast = new THREE.Mesh(CYL_G, KM.wood); mast.scale.set(0.11, 7, 0.11); mast.position.set(0, 1.05, L * 0.12); G.add(mast); const yard = new THREE.Mesh(CYL_G, KM.wood); yard.scale.set(0.06, 4.5, 0.06); yard.rotation.z = Math.PI / 2; yard.position.set(2.25, 6.6, L * 0.12); G.add(yard);
  const sail = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 4.3, 8), KM.cloth); sail.rotation.z = Math.PI / 2; sail.position.set(0, 6.4, L * 0.12); G.add(sail);   // the sail furled on its yard
  const oar = new THREE.Mesh(CYL_G, KM.wood); oar.scale.set(0.07, 5, 0.07); oar.rotation.x = -1.05; oar.position.set(B * 0.3, 2.2, -L * 0.42); G.add(oar); const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.4, 0.45), KM.wood); blade.position.set(B * 0.3, 0.2, -L * 0.42 - 2.3); blade.rotation.x = -1.05; G.add(blade);
  for (let k = 0; k < 4; k++) { const th = new THREE.Mesh(new THREE.BoxGeometry(B * 0.9, 0.12, 0.25), KM.wood); th.position.set(0, 1.12, -L * 0.3 + k * L * 0.2); G.add(th); }
  if (cargo === "jars") for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const m = new THREE.Mesh(JAR_G, KM.pot); m.position.set((j - 1) * 0.95, 1.1, -3.5 + i * 1.6); m.scale.setScalar(0.9); m.castShadow = true; G.add(m); }
  else for (let k = 0; k < 7; k++) { const lg = new THREE.Mesh(CYL_G, KM.wood); lg.scale.set(0.22, 8, 0.22); lg.rotation.x = Math.PI / 2; lg.position.set((k % 4 - 1.5) * 0.48, 1.32 + Math.floor(k / 4) * 0.42, -4); G.add(lg); }   // timber: logs of cedar and pine from the hills, floated and shipped down
  G.position.set(x, -0.35, z); G.rotation.y = ry; scene.add(G); BOATS.push({ G, x, z, ry, ph: x + z }); return G; }
const REEDBOAT_G = hullGeo(5.5, 1.1, 0.5, 0.9, 0.1);
function skiff(x, z, ry) { const m = new THREE.Mesh(REEDBOAT_G, KM.bitumen); m.position.set(x, -0.12, z); m.rotation.y = ry; m.castShadow = true; scene.add(m); BOATS.push({ G: m, x, z, ry, ph: x * 3 + z, small: true }); return m; }
cargoBoat(riverX(-300) + 30, -300, -0.3, "jars");   // under way downstream, mid-river
skiff(bankW(140) + 3, 140, Math.PI / 2 + 0.1); skiff(bankW(150) + 3.5, 150, Math.PI / 2 - 0.2); skiff(riverX(40) - 50, 40, 0.4);

// ---------- animals: built at their real size, from their body plan ----------
function quadGeo(o) { const parts = [], col = o.col, leg = o.leg ?? col, legH = o.H * 0.58, by = legH + o.g * 0.36, L = o.L, g = o.g;
  const add = (geo, m, c) => parts.push([geo, m, c]);
  // a tapered limb from point a to point b
  const limb = (a, b, r0, r1, c) => { const A = V3(...a), B = V3(...b), d = B.clone().sub(A), len = d.length(), q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()); add(new THREE.CylinderGeometry(r1, r0, len, 6, 1, true).translate(0, len / 2, 0), new THREE.Matrix4().compose(A, q, V3(1, 1, 1)), c); add(new THREE.SphereGeometry(r1, 5, 3), new THREE.Matrix4().makeTranslation(B.x, B.y, B.z), c); };
  const blob = (x, y, z, sx, sy, sz, c = col) => add(new THREE.SphereGeometry(1, 10, 7), MT(x, y, z, sx, sy, sz), c);
  blob(0, by, 0, g * 0.5, g * 0.52, L * 0.46); blob(0, by + g * 0.08, L * 0.3, g * 0.47, g * 0.55, g * 0.55); blob(0, by + g * (o.rump ?? 0.1), -L * 0.3, g * 0.5, g * 0.52, g * 0.55);   // the barrel, the chest and shoulders, the rump
  const wither = [0, by + g * 0.35, L * 0.34], poll = [0, by + o.nr, L * 0.34 + o.nf], muzzle = [0, poll[1] - o.hl * Math.cos(o.ha), poll[2] + o.hl * Math.sin(o.ha)];
  limb([0, by + g * 0.05, L * 0.3], poll, g * 0.36, g * 0.2, col);                                                              // the neck
  limb(poll, muzzle, g * 0.2, g * 0.12, o.face ?? col); blob(poll[0], poll[1] - 0.02, poll[2] + 0.04, g * 0.19, g * 0.22, g * 0.24, o.face ?? col);   // the head and jowl
  for (const sx of [-1, 1]) limb([sx * g * 0.1, poll[1] + 0.02, poll[2] - 0.03], [sx * (g * 0.1 + o.ear * 0.35), poll[1] + o.ear * 0.9, poll[2] - o.ear * 0.35], g * 0.06, 0.01, col);   // the ears
  if (o.mane) limb([0, wither[1], wither[2] - 0.05], [0, poll[1] + 0.06, poll[2] - 0.06], 0.04, 0.03, o.mane);
  // the legs: forelegs straight under the shoulder; hind legs bent back at the hock
  for (const sx of [-1, 1]) { const x = sx * g * 0.27, fz = L * 0.3, hz = -L * 0.33, hoof = (a) => add(new THREE.CylinderGeometry(g * 0.07, g * 0.085, 0.07, 8), MT(a[0], 0.035, a[2]), 0x2a221a);
    limb([x, by - g * 0.15, fz], [x, legH * 0.48, fz + 0.03], g * 0.14, g * 0.08, col); limb([x, legH * 0.48, fz + 0.03], [x, 0.08, fz + 0.02], g * 0.07, g * 0.06, leg); hoof([x, 0, fz + 0.03]);
    limb([x, by - g * 0.05, hz], [x, legH * 0.55, hz - L * 0.1], g * 0.17, g * 0.08, col); limb([x, legH * 0.55, hz - L * 0.1], [x, 0.08, hz - L * 0.05], g * 0.07, g * 0.06, leg); hoof([x, 0, hz - L * 0.05]); }
  limb([0, by + g * 0.3, -L * 0.48], [0, by + g * 0.3 - o.tail * Math.cos(o.ta ?? 0.35), -L * 0.48 - o.tail * Math.sin(o.ta ?? 0.35)], o.tw ?? 0.03, (o.tw ?? 0.03) * 0.6, o.tailC ?? col);
  if (o.fat) blob(0, by - g * 0.12, -L * 0.52, g * 0.3, g * 0.4, g * 0.2);                                                         // the fat tail of the Near Eastern sheep
  if (o.horns) for (const sx of [-1, 1]) add(new THREE.TorusGeometry(0.11, 0.02, 4, 8, Math.PI * 0.85), new THREE.Matrix4().compose(V3(sx * 0.05, poll[1] + 0.05, poll[2] - 0.04), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, -0.6 * sx)), V3(1, 1, 1)), 0x5a4a3a);
  if (o.beard) limb([0, muzzle[1] - 0.02, muzzle[2] - 0.08], [0, muzzle[1] - 0.15, muzzle[2] - 0.1], 0.025, 0.01, 0x2a221c);
  if (o.pack) { for (const sx of [-1, 1]) blob(sx * g * 0.58, by - 0.03, 0, 0.15, 0.24, 0.32, o.pack); add(new THREE.BoxGeometry(g * 1.0, 0.06, 0.55), MT(0, by + g * 0.5, 0), 0x6a4a2a); }   // woven saddlebags across a pad
  const gs = parts.map(([geo, m, c]) => { const q = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(m), n = q.attributes.position.count, cc = new THREE.Color(c), arr = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const sh = 0.8 + 0.2 * (q.attributes.normal.getY(i) * 0.5 + 0.5); arr[i * 3] = cc.r * sh; arr[i * 3 + 1] = cc.g * sh; arr[i * 3 + 2] = cc.b * sh; } q.setAttribute("color", new THREE.BufferAttribute(arr, 3)); q.deleteAttribute("uv"); return q; });
  const out = new THREE.BufferGeometry(); for (const [k, n] of [["position", 3], ["normal", 3], ["color", 3]]) out.setAttribute(k, new THREE.Float32BufferAttribute(gs.flatMap(q => [...q.attributes[k].array]), n)); return out; }
const ANIMAL_M = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
const FLOCKS = [];
const BEAST_G = {   // nr, nf: how high and how far forward the poll is from the withers; hl, ha: the head's length and its angle from straight down
  horse: quadGeo({ L: 1.45, H: 1.38, g: 0.58, nr: 0.72, nf: 0.42, hl: 0.55, ha: 0.75, ear: 0.13, tail: 0.75, tw: 0.07, col: 0x6a4028, leg: 0x2a1c12, mane: 0x1e140c, tailC: 0x1e140c, rump: 0.16 }),   // small horses: about 1.4 m at the withers
  horse2: quadGeo({ L: 1.45, H: 1.36, g: 0.56, nr: 0.7, nf: 0.45, hl: 0.55, ha: 0.8, ear: 0.13, tail: 0.75, tw: 0.07, col: 0x8a5a34, leg: 0x3a2818, mane: 0x2a1c12, tailC: 0x2a1c12, rump: 0.16 }),
  donkey: quadGeo({ L: 1.2, H: 1.12, g: 0.5, nr: 0.5, nf: 0.32, hl: 0.5, ha: 0.85, ear: 0.26, tail: 0.55, col: 0x8a7a6a, face: 0xb0a492, mane: 0x4a3e34, tailC: 0x3a322a }),
  donkeyPack: quadGeo({ L: 1.2, H: 1.12, g: 0.5, nr: 0.5, nf: 0.32, hl: 0.5, ha: 0.85, ear: 0.26, tail: 0.55, col: 0x7a6a5c, face: 0xa89a88, mane: 0x4a3e34, tailC: 0x3a322a, pack: 0x9a6a3a }),
  sheep: quadGeo({ L: 0.95, H: 0.72, g: 0.6, nr: 0.3, nf: 0.25, hl: 0.26, ha: 0.9, ear: 0.08, tail: 0.15, col: 0xe2d8c2, face: 0x4a3a2e, leg: 0x4a3a2e, fat: true }),
  goat: quadGeo({ L: 0.9, H: 0.74, g: 0.42, nr: 0.4, nf: 0.18, hl: 0.28, ha: 0.95, ear: 0.1, tail: 0.12, ta: -0.6, col: 0x2a221c, horns: true, beard: true }),
  dog: quadGeo({ L: 0.75, H: 0.62, g: 0.3, nr: 0.32, nf: 0.2, hl: 0.26, ha: 1.3, ear: 0.1, tail: 0.4, ta: -0.9, col: 0xc8a070 }) };   // a saluki-like hound
const beast = (kind, x, z, ry, y) => put("b:" + kind, BEAST_G[kind], ANIMAL_M, x, y ?? standH(x, z, 99), z, 1, 1, 1, ry);
// donkeys on the quay, some with packs, tethered by the jars; sheep and goats on the fallow and the stubble outside the walls; dogs in the town
// donkeys tethered in the town; sheep and goats outside the walls on the fallow, and in pens; dogs about the lanes
{ const R = seeded(55); for (let k = 0; k < 4; k++) { const x = AC.x + 16 + R() * 3, z = AC.z + 22 + k * 2.4; beast(k % 2 ? "donkeyPack" : "donkey", x, z, Math.PI / 2 + (R() - 0.5) * 0.8); }
  for (let f = 0; f < 4; f++) { const a = Math.PI * (0.75 + f * 0.2), r = 420 + f * 70, cx = Math.cos(a) * r, cz = Math.sin(a) * r * 0.95; FLOCKS.push([cx, cz]); for (let k = 0; k < 22; k++) { const x = cx + (R() - 0.5) * 30, z = cz + (R() - 0.5) * 26; beast(R() < 0.65 ? "sheep" : "goat", x, z, R() * TAU); } }
  for (const [x, z] of PENS) for (let k = 0; k < 6; k++) beast(R() < 0.6 ? "sheep" : "goat", x + (R() - 0.5) * 7, z + (R() - 0.5) * 7, R() * TAU);
  for (let k = 0; k < 10; k++) { const H = HOUSES[(R() * HOUSES.length) | 0]; if (!H) break; const x = H.door === "S" ? (H.x0 + H.x1) / 2 + 1.4 : H.x0 - 1.2, z = H.door === "S" ? H.z1 + 1.2 : (H.z0 + H.z1) / 2; beast("dog", x, z, R() * TAU, standH(x, z, 99)); } }

// ---------- planting: date palms, trees on the banks, barley, reeds and grass ----------
// Date palms in groves on the floodplain and along the canals, in the town's gardens; Euphrates poplars, tamarisk and willow on the banks.
const PALMS = []; { const R = seeded(1451);
  for (let k = 0; k < 220000 && PALMS.length < (IS_HEADSET ? 7000 : 10000); k++) { const x = -2600 + R() * 6400, z = -3400 + R() * 6800, lu = landUse(x, z);
    if (lu === "palms" && R() < 0.6) PALMS.push([x, z, 0.85 + R() * 0.4]); else if ((lu === "barley" || lu === "fallow") && R() < 0.02) PALMS.push([x, z, 0.8 + R() * 0.4]); }
  for (const C of CANALS) for (let i = 1; i < C.P.length; i++) { const [ax, az] = C.P[i - 1], [bx, bz] = C.P[i], L = Math.hypot(bx - ax, bz - az); for (let s = 0; s < L; s += 14 + R() * 10) { const f = s / L, nx = -(bz - az) / L, nz = (bx - ax) / L, sd = R() < 0.5 ? -1 : 1; PALMS.push([ax + (bx - ax) * f + nx * sd * (7 + R() * 4), az + (bz - az) * f + nz * sd * (7 + R() * 4), 0.9 + R() * 0.3]); } } }
// the near palms: trunk and crown of fronds (leaflets on a curved midrib); far palms: a painted cut-out, much cheaper
const frondGeo = (L, W, droop) => { const g = new THREE.PlaneGeometry(W * 1.25, L, 1, 2).rotateX(-Math.PI / 2).translate(0, 0, L / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), f = z / L; p.setY(i, -droop * f * f * L); p.setX(i, p.getX(i) * (1 - 0.55 * f * f)); } g.computeVertexNormals(); return g; };
const PCROWN_G = (() => { const p = []; for (let k = 0; k < 18; k++) { const a = k / 18 * TAU + (k % 2) * 0.17, tier = k % 3; p.push([frondGeo(3.6 - tier * 0.4, 1.3, 0.28 + tier * 0.12), new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeRotationX(-0.55 + tier * 0.38))]); }
  for (let k = 0; k < 5; k++) p.push([frondGeo(2.4, 1.0, 0.1), new THREE.Matrix4().makeRotationY(k * 1.3 + 0.5).multiply(new THREE.Matrix4().makeRotationX(-1.15))]);
  const gs = p.map(([g, m]) => g.toNonIndexed().applyMatrix4(m)), out = new THREE.BufferGeometry(); for (const [k, n] of [["position", 3], ["normal", 3], ["uv", 2]]) out.setAttribute(k, new THREE.Float32BufferAttribute(gs.flatMap(g => [...g.attributes[k].array]), n)); return out; })();
const FROND_M = new THREE.MeshStandardMaterial({ map: tex(128, 512, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = "#6a6a3a"; g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
  for (let y = 4; y < h - 4; y += 4.5) { const f = y / h, L = (w / 2 - 3) * (0.4 + 0.6 * Math.sin(Math.PI * Math.min(1, f * 1.1))); for (const s of [-1, 1]) { g.strokeStyle = ["#5a7448", "#647e4e", "#6e8656", "#52683e", "#7a8c5a"][(rnd() * 5) | 0]; g.lineWidth = 6; g.lineCap = "round"; g.beginPath(); g.moveTo(w / 2, y); g.lineTo(w / 2 + s * L, y + 12 + 10 * f); g.stroke(); } } }), alphaTest: 0.3, roughness: 0.85, side: THREE.DoubleSide });
const TRUNK_M = new THREE.MeshStandardMaterial({ map: tex(128, 128, (g, w, h) => { g.fillStyle = "#6a5a44"; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 10) { g.fillStyle = "rgba(40,30,20,.45)"; g.fillRect(0, y, w, 3); } for (let k = 0; k < 120; k++) { g.fillStyle = ["rgba(110,92,66,.5)", "rgba(40,30,20,.4)"][k % 2]; g.fillRect(rnd() * w, rnd() * h, 2, 6); } }, [2, 6]), roughness: 1 });
const PTRUNK_G = new THREE.CylinderGeometry(0.17, 0.24, 1, 7, 1, true).translate(0, 0.5, 0);
const PALM_IMP_G = (() => { const a = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), b = a.clone().rotateY(Math.PI / 2), out = new THREE.BufferGeometry(); for (const [k, n] of [["position", 3], ["normal", 3], ["uv", 2]]) out.setAttribute(k, new THREE.Float32BufferAttribute([...a.toNonIndexed().attributes[k].array, ...b.toNonIndexed().attributes[k].array], n)); return out; })();
const PALM_IMP_M = new THREE.MeshStandardMaterial({ map: tex(128, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = "#5a4a38"; g.lineWidth = 7; g.beginPath(); g.moveTo(w / 2, h); g.quadraticCurveTo(w / 2 + 6, h * 0.6, w / 2, h * 0.28); g.stroke();
  for (let k = 0; k < 26; k++) { const a = -Math.PI * 0.05 - (k / 26) * Math.PI * 0.9 - (rnd() - 0.5) * 0.2, L = 34 + rnd() * 26; g.strokeStyle = ["#4e6a3a", "#5e7a46", "#466034"][k % 3]; g.lineWidth = 7; g.lineCap = "round"; g.beginPath(); g.moveTo(w / 2, h * 0.28); g.quadraticCurveTo(w / 2 + Math.cos(a) * L * 0.6, h * 0.28 + Math.sin(a) * L * 0.6 - 10, w / 2 + Math.cos(a) * L, h * 0.28 + Math.sin(a) * L * 0.4 + 16); g.stroke(); } }), alphaTest: 0.4, roughness: 0.9, side: THREE.DoubleSide });
const PALM_NEAR = IS_HEADSET ? 520 : 800, palmTrunks = new THREE.InstancedMesh(PTRUNK_G, TRUNK_M, 1800), palmCrowns = new THREE.InstancedMesh(PCROWN_G, FROND_M, 1800), palmImp = new THREE.InstancedMesh(PALM_IMP_G, PALM_IMP_M, 12000);
for (const m of [palmTrunks, palmCrowns, palmImp]) { m.frustumCulled = false; m.castShadow = m !== palmImp; scene.add(m); m.count = 0; }
let palmAt = [1e9, 1e9];
function palmStep(force) { if (!force && Math.hypot(P_.x - palmAt[0], P_.z - palmAt[1]) < 60) return; palmAt = [P_.x, P_.z]; let n = 0, f = 0; const all = PALMS.concat(PALMS_AT.map(([x, z]) => [x, z, 1]));
  for (const [x, z, s] of all) { const R = hash(x | 0, z | 0), H = (7 + R * 6) * s, d = Math.hypot(x - P_.x, z - P_.z), y = terrainH(x, z) - 0.2;
    if (d < PALM_NEAR && n < 1800) { O3.position.set(x, y, z); O3.rotation.set((R - 0.5) * 0.1, R * 6, 0); O3.scale.set(s, H, s); O3.updateMatrix(); palmTrunks.setMatrixAt(n, O3.matrix); O3.position.set(x, y + H, z); O3.rotation.set(0, R * 6, 0); O3.scale.set(s, s, s); O3.updateMatrix(); palmCrowns.setMatrixAt(n, O3.matrix); n++; }
    else if (d < 7000 && f < 12000) { O3.position.set(x, y, z); O3.rotation.set(0, R * 6, 0); O3.scale.set(7.5 * s, H + 3.5 * s, 7.5 * s); O3.updateMatrix(); palmImp.setMatrixAt(f++, O3.matrix); } }
  palmTrunks.count = palmCrowns.count = n; palmImp.count = f; for (const m of [palmTrunks, palmCrowns, palmImp]) m.instanceMatrix.needsUpdate = true; }
// trees on the river banks: Euphrates poplars (grey-green), willows, tamarisk thickets
{ const R = seeded(909), trunkM = M(0x6a5a48, { roughness: 1 }), popM = new THREE.MeshStandardMaterial({ color: 0x7a9068, roughness: 0.95, flatShading: true }), wilM = new THREE.MeshStandardMaterial({ color: 0x6a8a4a, roughness: 0.95, flatShading: true }), tamM = new THREE.MeshStandardMaterial({ color: 0x8a9a70, roughness: 1, flatShading: true }), CAN = new THREE.IcosahedronGeometry(1, 1);
  for (let z = -3200; z < 3200; z += 18 + R() * 22) for (const side of [-1, 1]) { if (R() < 0.35) continue; const xb = side < 0 ? bankW(z) - 4 - R() * 18 : riverX(z) + RIVER_HW + 4 + R() * 18; if (cityR(xb, z) < 1.25) continue;
    const h = terrainH(xb, z); if (h < 0.4) continue; const k = R(); if (k < 0.45) { const H = 8 + R() * 6; put("poptrunk", PTRUNK_G, trunkM, xb, h - 0.2, z, 1.2, H * 0.6, 1.2, R() * 6); for (let q = 0; q < 3; q++) put("popcan", CAN, popM, xb + (R() - 0.5) * 2.4, h + H * (0.55 + q * 0.14), z + (R() - 0.5) * 2.4, 2.2 + R() * 1.4, 1.7 + R(), 2.2 + R() * 1.4, R() * 6); }
    else if (k < 0.65) { const H = 6 + R() * 3; put("wiltrunk", PTRUNK_G, trunkM, xb, h - 0.2, z, 1.6, H * 0.45, 1.6, R() * 6, (R() - 0.5) * 0.3); put("wilcan", CAN, wilM, xb, h + H * 0.62, z, 3 + R(), 2.2 + R(), 3 + R(), R() * 6); }
    else for (let q = 0; q < 3; q++) put("tam", CAN, tamM, xb + (R() - 0.5) * 4, h + 0.9, z + (R() - 0.5) * 4, 1.4 + R(), 1.2 + R() * 0.8, 1.4 + R(), R() * 6); } }
// what grows round you: barley (green-gold in April, the first fields ripening), reeds at the water, grass and weeds everywhere else that is not trodden
const CROSS_G = (() => { const parts = [0, Math.PI / 3, Math.PI * 2 / 3].map(a => new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0).rotateY(a).toNonIndexed()), out = new THREE.BufferGeometry(); for (const k of ["position", "normal", "uv"]) out.setAttribute(k, new THREE.Float32BufferAttribute(parts.flatMap(g => [...g.attributes[k].array]), k === "uv" ? 2 : 3)); return out; })();
const cardMat = draw => new THREE.MeshStandardMaterial({ map: tex(256, 256, draw), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.95 });
const BARLEY = new THREE.InstancedMesh(CROSS_G, cardMat((g, w, h) => { g.clearRect(0, 0, w, h); for (let k = 0; k < 90; k++) { const x = 6 + rnd() * (w - 12), top = 20 + rnd() * 60, ripe = rnd() < 0.45; g.strokeStyle = ripe ? "#b8a050" : "#6a8a3a"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, h); g.lineTo(x + (rnd() - 0.5) * 10, top); g.stroke();
  g.fillStyle = ripe ? "#d0b45a" : "#8aa048"; g.beginPath(); g.ellipse(x + (rnd() - 0.5) * 6, top, 3.5, 13, (rnd() - 0.5) * 0.4, 0, TAU); g.fill(); for (let q = 0; q < 4; q++) { g.strokeStyle = ripe ? "#c8b060" : "#8aa048"; g.lineWidth = 0.7; g.beginPath(); g.moveTo(x, top - 10 + q * 5); g.lineTo(x + 6, top - 22 + q * 5); g.stroke(); } } }), IS_HEADSET ? 2600 : 4500);
const REEDS = new THREE.InstancedMesh(CROSS_G, cardMat((g, w, h) => { g.clearRect(0, 0, w, h); for (let k = 0; k < 70; k++) { const x = rnd() * w, tx = x + (rnd() - 0.5) * 24, ty = rnd() * 40; g.strokeStyle = ["#7a8a48", "#8a9a52", "#a8a064", "#6a7a3a"][(rnd() * 4) | 0]; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, h); g.lineTo(tx, ty + 20); g.stroke(); g.fillStyle = ["#c8b890", "#b8a47a"][k % 2]; g.beginPath(); g.ellipse(tx, ty + 14, 4, 14, 0, 0, TAU); g.fill(); } }), IS_HEADSET ? 1800 : 3200);
const GRASS = new THREE.InstancedMesh(CROSS_G, cardMat((g, w, h) => { g.clearRect(0, 0, w, h); for (let k = 0; k < 150; k++) { const x = 8 + rnd() * (w - 16), top = 30 + rnd() * 150, bend = (rnd() - 0.5) * 50; g.strokeStyle = ["#5a7a32", "#6a8a3a", "#4a6a2a", "#7a8a44", "#8a8a4a", "#a49a5a"][(rnd() * 6) | 0]; g.lineWidth = 1.5 + rnd() * 1.6; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + bend * 0.3, (h + top) / 2, x + bend, top); g.stroke(); }
  for (let k = 0; k < 12; k++) { const x = 10 + rnd() * (w - 20), y = 60 + rnd() * 120; g.strokeStyle = "#6a8a3a"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, h); g.lineTo(x, y); g.stroke(); g.fillStyle = ["#e8c830", "#f4f0e4", "#c8302a", "#c070c0"][k % 4]; g.beginPath(); g.arc(x, y, 3.2 + rnd() * 2, 0, TAU); g.fill(); } }), IS_HEADSET ? 2800 : 5500);
for (const m of [BARLEY, REEDS, GRASS]) { m.frustumCulled = false; m.count = 0; scene.add(m); }
// scatter on a fixed jittered grid in the world, nearest first: the same spot always holds the same plant
function stableScatter(IM, cap, sp, radius, accept, place) { const offs = IM.userData.offs || (IM.userData.offs = (() => { const o = [], n = Math.ceil(radius / sp); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) if (Math.hypot(i, j) * sp <= radius) o.push([i, j]); return o.sort((a, b) => Math.hypot(...a) - Math.hypot(...b)); })());
  const ci = Math.round(P_.x / sp), cj = Math.round(P_.z / sp); let n = 0;
  for (const [di, dj] of offs) { if (n >= cap) break; const i = ci + di, j = cj + dj, x = (i + hash(i, j * 7 + 1) - 0.5) * sp, z = (j + hash(i * 3 + 5, j) - 0.5) * sp; if (!accept(x, z, i, j)) continue; place(x, z, hash(i * 11, j * 13), hash(i * 17 + 3, j * 19 + 7)); IM.setMatrixAt(n++, O3.matrix); }
  IM.count = n; IM.instanceMatrix.needsUpdate = true; }
let plantAt = [1e9, 1e9];
function plantStep() { if (Math.hypot(P_.x - plantAt[0], P_.z - plantAt[1]) < 5) return; plantAt = [P_.x, P_.z];
  stableScatter(BARLEY, BARLEY.instanceMatrix.count, 1.0, 55, (x, z) => landUse(x, z) === "barley", (x, z, r1, r2) => { const s = 0.85 + r1 * 0.3; O3.position.set(x, terrainH(x, z) - 0.03, z); O3.rotation.set(0, r2 * 3, 0); O3.scale.set(s, s * (0.85 + r2 * 0.25), s); O3.updateMatrix(); });
  stableScatter(REEDS, REEDS.instanceMatrix.count, 1.5, 70, (x, z) => { const h = terrainH(x, z); if (h < -0.6 || h > 1.25) return false; return fbm(x / 40 + 7, z / 40 + 3, 2) > 0.42; },
    (x, z, r1, r2) => { const s = 0.8 + r1 * 0.5; O3.position.set(x, Math.max(terrainH(x, z), WATER - 0.5) - 0.05, z); O3.rotation.set(0, r2 * 3, 0); O3.scale.set(s * 1.3, s * (2.6 + r2 * 1.4), s * 1.3); O3.updateMatrix(); });
  stableScatter(GRASS, GRASS.instanceMatrix.count, 0.9, 40, (x, z, i, j) => { const lu = landUse(x, z); let p = lu === "palms" || lu === "fallow" ? 0.85 : lu === "glacis" ? 0.6 : lu === "steppe" ? 0.25 : lu === "wall" ? 0 : lu === "city" ? 0 : lu === "barley" ? 0.1 : 0;
      if (lu === "city") { for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (solidTop(x + dx, z + dz) > 0) { p = 0.3; break; } } if (standH(x, z, 99) > terrainH(x, z) + 0.05) p = 0; return hash(i * 5 + 1, j * 3 + 2) < p; },
    (x, z, r1, r2) => { const s = 0.45 + r1 * 0.5; O3.position.set(x, terrainH(x, z) - 0.02, z); O3.rotation.set(0, r2 * 6, 0); O3.scale.set(s * 1.3, s * (0.55 + r2 * 0.5), s * 1.3); O3.updateMatrix(); }); }

