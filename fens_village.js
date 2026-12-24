// fens_village.js -- what people made in the Flag Fen basin c. 900 BC: farmsteads of roundhouses on the dry fen edge with their fields and
// yards, the Flag Fen post alignment and its platform, offerings in the water, logboats; and the people and animals. Part of fens.html.
//
// Evidence: Must Farm (Knight et al. 2024, built c. 850 BC: houses 31-54 m2, wattle walls with no daub found, turf roofs with clay round the apex
// and no secure thatch; equipment on the east side; emmer, six-row barley and flax; 9 logboats and fish weirs in the channel); dryland roundhouses
// of the region 4.4-11.5 m across, mean 7.7 m (Bradley Fen/King's Dyke, Knight & Brudenell 2020), entrances usually between NE and S; four-post
// granaries and waterholes on dryland sites; Flag Fen: a post alignment of five rows about 1 km long with a platform part-way, built and repaired
// from just after 1300 BC to just before 900 BC, with a very large metalwork assemblage from its western end. Where each farmstead stands, how
// many houses it has and where its fields are is GENERATED, not known.
let ANIMALS_INFO = null;
const INFO = [];   // things you can point at: { p, r, t, s: found|inferred|invented|generated, x }
function info(p, r, t, s, x) { const o = { p: p.clone ? p.clone() : V3(...p), r, t, s, x }; INFO.push(o); return o; }
const STAT = { found: "Found from this time", inferred: "Inferred", invented: "Not known: invented", generated: "Placed by the generator" };

// ---------- materials ----------
const wattleTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#5a4a36"; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 9) { for (let x = -20; x < w; x += 32) { const o = (y / 9) % 2 ? 16 : 0, v = 110 + rnd() * 50 | 0; g.fillStyle = `rgb(${v},${v - 18},${v - 45})`;
    g.beginPath(); g.ellipse(x + o + 8, y + 4.5, 15, 4.6, 0, 0, TAU); g.fill(); g.strokeStyle = "rgba(30,22,12,.5)"; g.stroke(); } }
  for (let x = 0; x < w; x += 32) { g.fillStyle = "#4a3a28"; g.fillRect(x + 14, 0, 5, h); } }, [6, 1]);
const turfTex = canvasTex(512, 512, (g, w, h) => { g.fillStyle = "#615c3a"; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 220; k++) { const x = rnd() * w, y = rnd() * h, r = 10 + rnd() * 40, v = rnd(); g.fillStyle = v < 0.5 ? `rgba(${80 + v * 40 | 0},${85 + v * 40 | 0},${45},.35)` : `rgba(${105 + v * 30 | 0},${88 + v * 20 | 0},${58},.35)`; g.beginPath(); g.ellipse(x, y, r, r * 0.6, 0, 0, TAU); g.fill(); }
  for (let k = 0; k < 16000; k++) { const x = rnd() * w, y = rnd() * h, l = 3 + rnd() * 7, v = rnd(); g.strokeStyle = v < 0.6 ? `rgba(${75 + v * 70 | 0},${95 + v * 60 | 0},${40 + v * 15 | 0},.7)` : `rgba(${130 + v * 40 | 0},${115 + v * 30 | 0},${70},.6)`;
    g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 3, y + l); g.stroke(); }
  for (let y = 0; y < h; y += 42) { g.strokeStyle = "rgba(45,36,22,.35)"; g.lineWidth = 2; g.beginPath(); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * 0.05 + y) * 3 + rnd() * 2); g.stroke(); } }, [4, 2]);
const timberTex = canvasTex(128, 256, (g, w, h) => { g.fillStyle = "#6b5a44"; g.fillRect(0, 0, w, h); for (let k = 0; k < 220; k++) { const x = rnd() * w, v = 80 + rnd() * 50 | 0; g.strokeStyle = `rgba(${v},${v - 15},${v - 35},.5)`; g.lineWidth = 1 + rnd() * 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (rnd() - 0.5) * 10, h); g.stroke(); } }, [1, 1]);
const M_WATTLE = new THREE.MeshStandardMaterial({ map: wattleTex, roughness: 0.95, side: THREE.DoubleSide });
const M_TURF = new THREE.MeshStandardMaterial({ map: turfTex, roughness: 1, vertexColors: true, side: THREE.DoubleSide });
const M_WOOD = new THREE.MeshStandardMaterial({ map: timberTex, roughness: 0.9, color: 0xe0d2b8 });
const M_WET_WOOD = new THREE.MeshStandardMaterial({ map: timberTex, roughness: 0.6, color: 0xd8c8a8 });
const M_CLAY = new THREE.MeshStandardMaterial({ color: 0x6a5546, roughness: 0.95 });
const M_POT = new THREE.MeshStandardMaterial({ color: 0x3b3029, roughness: 0.6 });
const M_STONE = new THREE.MeshStandardMaterial({ color: 0x7d776c, roughness: 0.95 });
const M_BRONZE = new THREE.MeshStandardMaterial({ color: 0xc9935a, metalness: 1, roughness: 0.3 });
const M_STRAW = new THREE.MeshStandardMaterial({ color: 0xa08a52, roughness: 1 });
const M_EMBER = new THREE.MeshBasicMaterial({ color: 0xff7a2a });
const M_FLOOR = new THREE.MeshStandardMaterial({ color: 0x5e5040, roughness: 1 });

// ---------- a roundhouse (after Must Farm and the region's dryland houses) ----------
function roundhouse(diam, doorBearing, seed) { sd = 3000 + seed * 31; const r = diam / 2, wallH = rr(1.5, 1.8), roofH = r * rr(1.05, 1.2) + 0.6, g = new THREE.Group();
  const gap = 1.3 / r, door = Math.PI / 2 - doorBearing;   // the doorway in the wall, as an angle round the circle (three.js cylinder angles start at +z... handled below)
  const wall = new THREE.CylinderGeometry(r, r, wallH, 40, 1, true, 0, TAU - gap); wall.rotateY(doorAngle(doorBearing) + gap / 2); wall.translate(0, wallH / 2, 0);
  g.add(Object.assign(new THREE.Mesh(wall, M_WATTLE), { castShadow: true, receiveShadow: true }));
  // the posts: an outer ring in the wall and an inner ring holding the roof (10 and 6 at Must Farm)
  const post = new THREE.CylinderGeometry(0.09, 0.11, 1, 6);
  for (let k = 0; k < 10; k++) { const a = doorAngle(doorBearing) + gap / 2 + (TAU - gap) * k / 9; const m = new THREE.Mesh(post, M_WOOD); m.scale.y = wallH + 0.15; m.position.set(Math.sin(a) * r, (wallH + 0.15) / 2, Math.cos(a) * r); g.add(m); }
  const ri = r * 0.55, hi = wallH + (roofH * (1 - ri / (r + 0.7))) - 0.7;
  for (let k = 0; k < 6; k++) { const a = TAU * k / 6 + 0.3; const m = new THREE.Mesh(post, M_WOOD); m.scale.set(1.4, hi, 1.4); m.position.set(Math.sin(a) * ri, hi / 2, Math.cos(a) * ri); g.add(m); }
  // the roof: turf over a lining, with clay round the apex (Must Farm)
  const roof = new THREE.ConeGeometry(r + 0.7, roofH, 32, 6, true); roof.translate(0, wallH - 0.25 + roofH / 2, 0);
  const p = roof.attributes.position, col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const y = (p.getY(i) - wallH) / roofH, k = y > 0.86 ? 0.55 : 0.85 + hash2(p.getX(i) * 3, p.getZ(i) * 3) * 0.3;
    col.set(y > 0.86 ? [0.75 * k, 0.6 * k, 0.48 * k] : [k, k, k], i * 3); const lump = 1 + (hash2(Math.round(p.getX(i) * 4), Math.round(p.getZ(i) * 4)) - 0.5) * 0.07 + (y < 0.05 ? (hash2(p.getX(i) * 9, 1) - 0.5) * 0.08 : 0); p.setXYZ(i, p.getX(i) * lump, p.getY(i) + (y < 0.05 ? (hash2(p.getZ(i) * 9, 2) - 0.5) * 0.12 : 0), p.getZ(i) * lump); }
  roof.setAttribute("color", new THREE.BufferAttribute(col, 3)); roof.computeVertexNormals(); g.add(Object.assign(new THREE.Mesh(roof, M_TURF), { castShadow: true, receiveShadow: true }));
  // porch posts either side of the door
  const da = doorAngle(doorBearing), dx = Math.sin(da), dz = Math.cos(da), px = Math.cos(da), pz = -Math.sin(da);
  for (const s of [-1, 1]) { const m = new THREE.Mesh(post, M_WOOD); m.scale.set(1.2, wallH + 0.3, 1.2); m.position.set(dx * (r + 1.4) + px * s * 0.85, (wallH + 0.3) / 2, dz * (r + 1.4) + pz * s * 0.85); g.add(m); }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 0.14), M_WOOD); lintel.position.set(dx * (r + 1.4), wallH + 0.25, dz * (r + 1.4)); lintel.rotation.y = da; g.add(lintel);
  // inside: the hearth in the middle, the working side to the east (Must Farm: equipment on the east side, the north-west quarter kept clear)
  const hearth = new THREE.Group(); for (let k = 0; k < 9; k++) { const a = TAU * k / 9, s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), M_STONE); s.position.set(Math.cos(a) * 0.55, 0.06, Math.sin(a) * 0.55); s.rotation.set(k, k * 2, 0); hearth.add(s); }
  const em = new THREE.Mesh(new THREE.CircleGeometry(0.42, 12).rotateX(-Math.PI / 2), M_EMBER); em.position.y = 0.03; hearth.add(em); g.add(hearth);
  const ash = new THREE.Mesh(new THREE.CircleGeometry(0.75, 16).rotateX(-Math.PI / 2), M_CLAY); ash.position.y = 0.11; g.add(ash);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(r - 0.03, 32).rotateX(-Math.PI / 2), M_FLOOR); floor.position.y = 0.1; g.add(floor);
  // a warp-weighted loom against the east wall (Must Farm: loom weights in a row in Structure 1)
  const loom = new THREE.Group(), up = new THREE.BoxGeometry(0.08, 1.9, 0.08); for (const s of [-0.7, 0.7]) { const m = new THREE.Mesh(up, M_WOOD); m.position.set(s, 0.95, 0); m.rotation.x = -0.18; loom.add(m); }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 6).rotateZ(Math.PI / 2), M_WOOD); beam.position.set(0, 1.85, -0.17); loom.add(beam);
  const warp = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.5), new THREE.MeshStandardMaterial({ color: 0xb5ab90, transparent: true, opacity: 0.75, side: THREE.DoubleSide })); warp.position.set(0, 1.1, -0.06); warp.rotation.x = -0.18; loom.add(warp);
  for (let k = 0; k < 8; k++) { const w = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.13, 4), M_CLAY); w.position.set(-0.55 + k * 0.157, 0.32, 0.08); loom.add(w); }
  loom.position.set(r - 1.0, 0, 0); loom.rotation.y = -Math.PI / 2; g.add(loom);
  // pots, a saddle quern, bedding
  const pot = new THREE.LatheGeometry([[0.001, 0], [0.13, 0.01], [0.19, 0.12], [0.2, 0.22], [0.15, 0.34], [0.16, 0.37]].map(([a, b]) => new THREE.Vector2(a, b)), 10);
  for (let k = 0; k < 5; k++) { const m = new THREE.Mesh(pot, M_POT); const a = -0.9 + k * 0.42; m.position.set(Math.cos(a) * (r - 0.55), 0, Math.sin(a) * (r - 0.55)); m.scale.setScalar(0.8 + (k % 3) * 0.3); g.add(m); }
  const quern = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.16, 0.38), M_STONE); quern.position.set(r * 0.45, 0.08, r * 0.45); quern.rotation.y = 0.5; g.add(quern);
  const rubber = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.14), M_STONE); rubber.position.set(r * 0.45, 0.2, r * 0.45); rubber.rotation.y = 0.5; g.add(rubber);
  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.18, 1.1), M_STRAW); bed.position.set(-r * 0.6, 0.09, r * 0.15); bed.rotation.y = 1.4; g.add(bed);
  g.userData = { r, wallH, roofH, doorBearing, hearthLocal: V3(0, 0, 0), quernLocal: quern.position.clone(), loomLocal: loom.position.clone() };
  return g; }
// one mesh per material for a built group (far fewer draw calls)
function mergeGroup(g) { g.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(), by = new Map();
  g.traverse(o => { if (!o.isMesh) return; let q = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); if (q.index) q = q.toNonIndexed();
    for (const k of Object.keys(q.attributes)) if (!["position", "normal", "uv", "color"].includes(k)) q.deleteAttribute(k); if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(q); });
  const out = new THREE.Group(); out.position.copy(g.position); out.rotation.copy(g.rotation); out.userData = g.userData;
  for (const [m, list] of by) { const keys = list.map(q => Object.keys(q.attributes).sort().join()); const want = keys.reduce((a, b) => a.length <= b.length ? a : b).split(",");
    for (const q of list) for (const k of Object.keys(q.attributes)) if (!want.includes(k)) q.deleteAttribute(k);
    const mg = BufferGeometryUtils.mergeGeometries(list); if (!mg) continue; const mesh = new THREE.Mesh(mg, m); mesh.castShadow = m !== M_EMBER; mesh.receiveShadow = true; mesh.userData.detail = !(m === M_TURF || m === M_WATTLE); out.add(mesh); }
  return out; }
function doorAngle(bearing) { return Math.atan2(Math.sin(bearing * DEG), -Math.cos(bearing * DEG)); }   // bearing from north (clockwise) -> angle about y with 0 = +z (south)
function bearingVec(b) { return V3(Math.sin(b * DEG), 0, -Math.cos(b * DEG)); }

// ---------- other farm structures ----------
function granary(seed) { const g = new THREE.Group(), post = new THREE.CylinderGeometry(0.1, 0.12, 1.4, 6); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const m = new THREE.Mesh(post, M_WOOD); m.position.set(x * 1.1, 0.7, z * 1.1); g.add(m); }
  const floor = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 2.6), M_WOOD); floor.position.y = 1.4; g.add(floor);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.1, 2.3), M_WATTLE); wall.position.y = 2.0; g.add(wall);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.3, 4, 1, false, Math.PI / 4).translate(0, 3.2, 0), M_TURF); roof.geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(roof.geometry.attributes.position.count * 3).fill(0.9), 3)); g.add(roof);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g; }
function hurdle(len) { const g = new THREE.Group(); const n = Math.max(2, Math.round(len / 1.8)); const stake = new THREE.CylinderGeometry(0.04, 0.05, 1.15, 5);
  for (let k = 0; k <= n; k++) { const m = new THREE.Mesh(stake, M_WOOD); m.position.set(-len / 2 + len * k / n, 0.55, 0); g.add(m); }
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.95), M_WATTLE); panel.position.y = 0.52; g.add(panel); return g; }
function woodpile() { const g = new THREE.Group(), log = new THREE.CylinderGeometry(0.09, 0.1, 1.6, 6).rotateZ(Math.PI / 2); for (let k = 0; k < 14; k++) { const m = new THREE.Mesh(log, M_WOOD); m.position.set((k % 5) * 0.02, 0.1 + Math.floor(k / 5) * 0.17, (k % 5) * 0.19 - 0.38 + Math.floor(k / 5) * 0.09); m.rotation.y = (k % 3 - 1) * 0.08; g.add(m); } return g; }
function logboat(len) { const s = new THREE.Shape(); s.moveTo(-len / 2, 0); s.quadraticCurveTo(-len / 2 + 0.6, 0.38, 0, 0.38); s.quadraticCurveTo(len / 2 - 0.6, 0.38, len / 2, 0); s.quadraticCurveTo(len / 2 - 0.6, -0.38, 0, -0.38); s.quadraticCurveTo(-len / 2 + 0.6, -0.38, -len / 2, 0);
  const hull = new THREE.ExtrudeGeometry(s, { depth: 0.45, bevelEnabled: false, curveSegments: 8 }).rotateX(Math.PI / 2); hull.translate(0, 0.25, 0);
  const g = new THREE.Group(); g.add(new THREE.Mesh(hull, M_WET_WOOD)); const inner = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false, curveSegments: 8 }).rotateX(Math.PI / 2).scale(0.9, 1, 0.75).translate(0, 0.27, 0), new THREE.MeshStandardMaterial({ color: 0x3e342a, roughness: 0.8 })); g.add(inner); return g; }

// ---------- the farmsteads: the main one on the fen edge by the Must Farm channel, others along the edge (GENERATED) ----------
const FARMS = [], FIELDS = [];
function siteNear(x0, z0, maxR) { let best = null; for (let r = 60; r < maxR; r += 50) for (let a = 0; a < TAU; a += 0.25) { const x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r;
    if (clsAt(x, z) !== 0 || wetAt(x, z) > 0) continue; const h = rawH(x, z); if (h < WATER_Y + 1.2 || h > 14) continue;
    let slope = 0; for (const [dx, dz] of [[25, 0], [-25, 0], [0, 25], [0, -25]]) slope = Math.max(slope, Math.abs(rawH(x + dx, z + dz) - h)); if (slope > 1.2) continue;
    let near = false; for (let k = 0; k < 16 && !near; k++) { const b = TAU * k / 16; if (clsAt(x + Math.cos(b) * 160, z + Math.sin(b) * 160) === 1) near = true; } if (!near) continue;
    let ok = true; for (let k = 0; k < 16 && ok; k++) { const b = TAU * k / 16; if (wetAt(x + Math.cos(b) * 45, z + Math.sin(b) * 45) > 0) ok = false; } if (!ok) continue;
    return { x, z }; } return best; }
function makeFarm(c, nHouses, seed, main) { sd = 7000 + seed * 13; const F = { x: c.x, z: c.z, houses: [], spots: [], main, seed };
  // the fen lies this way: fields go inland (the other way), houses open to the east-south-east (entrances usually NE to S)
  let fx = 0, fz = 0; for (let k = 0; k < 24; k++) { const b = TAU * k / 24; if (clsAt(c.x + Math.cos(b) * 200, c.z + Math.sin(b) * 200) === 1) { fx += Math.cos(b); fz += Math.sin(b); } }
  const toFen = Math.atan2(fz, fx), inland = toFen + Math.PI;
  const diams = main ? [8.2, 7.2, 9.0, 6.6] : [7.7, 6.8, 8.4]; const angs = [0.3, 2.2, 4.0, 5.3];
  for (let k = 0; k < nHouses; k++) { const a = angs[k] + rr(-0.3, 0.3), d = rr(12, 17), x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d, dia = diams[k % diams.length], door = rr(105, 150);
    const y = rawH(x, z) + 0.05; FLAT.list.push({ x, z, r: dia / 2 + 2.5, y });
    const h = mergeGroup(roundhouse(dia, door, seed * 10 + k)); h.position.set(x, y, z); scene.add(h); F.houses.push({ g: h, x, z, y, r: dia / 2, door, dia });
    const dv = bearingVec(door); F.spots.push({ x: x + dv.x * (dia / 2 + 2.6), z: z + dv.z * (dia / 2 + 2.6), kind: "door" }); }
  const gr = mergeGroup(granary(seed)); const ga = inland + 0.8, gx = c.x + Math.cos(ga) * 24, gz = c.z + Math.sin(ga) * 24; gr.position.set(gx, rawH(gx, gz), gz); gr.rotation.y = rnd(); scene.add(gr); FLAT.list.push({ x: gx, z: gz, r: 2.5, y: rawH(gx, gz) });
  F.granary = { x: gx, z: gz }; F.spots.push({ x: gx + 2.5, z: gz, kind: "granary" });
  const wp = woodpile(); const wa = inland - 0.9, wx = c.x + Math.cos(wa) * 20, wz = c.z + Math.sin(wa) * 20; wp.position.set(wx, rawH(wx, wz), wz); wp.rotation.y = rnd() * 3; scene.add(wp); F.spots.push({ x: wx + 1.4, z: wz, kind: "wood" });
  // a waterhole towards the fen edge
  const wh = { x: c.x + Math.cos(toFen) * 34, z: c.z + Math.sin(toFen) * 34 }; F.waterhole = wh; F.spots.push({ x: wh.x + 2.2, z: wh.z, kind: "water" });
  const pit = new THREE.Mesh(new THREE.CircleGeometry(1.6, 16).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2c3329, roughness: 0.1 })); pit.position.set(wh.x, rawH(wh.x, wh.z) + 0.02, wh.z); scene.add(pit);
  const ladder = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.2, 6), M_WET_WOOD); ladder.position.set(wh.x + 0.9, rawH(wh.x, wh.z) + 0.2, wh.z); ladder.rotation.z = 1.0; scene.add(ladder);
  // a paddock of hurdles and the yard's fire
  const pk = { x: c.x + Math.cos(inland - 0.2) * 34, z: c.z + Math.sin(inland - 0.2) * 34 }; for (let t = 0; t < 12 && F.houses.some(h => Math.hypot(h.x - pk.x, h.z - pk.z) < h.r + 9); t++) { pk.x += Math.cos(inland - 0.2) * 4; pk.z += Math.sin(inland - 0.2) * 4; } F.paddock = pk;
  for (let k = 0; k < 8; k++) { const a = TAU * k / 8, h = hurdle(5.4); h.position.set(pk.x + Math.cos(a + TAU / 16) * 6.6, rawH(pk.x, pk.z), pk.z + Math.sin(a + TAU / 16) * 6.6); h.rotation.y = -(a + TAU / 16) + Math.PI / 2; if (k !== 3) scene.add(h); }
  F.spots.push({ x: pk.x + Math.cos(inland - 0.2 + 2.4) * 8, z: pk.z + Math.sin(inland - 0.2 + 2.4) * 8, kind: "paddock" });
  F.fire = { x: c.x, z: c.z }; F.spots.push({ x: c.x + 1.6, z: c.z + 0.8, kind: "fire" });
  const fire = new THREE.Group(); for (let k = 0; k < 7; k++) { const a = TAU * k / 7, s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 0), M_STONE); s.position.set(Math.cos(a) * 0.5, 0.07, Math.sin(a) * 0.5); fire.add(s); }
  const em = new THREE.Mesh(new THREE.CircleGeometry(0.38, 10).rotateX(-Math.PI / 2), M_EMBER); em.position.y = 0.04; fire.add(em); fire.position.set(c.x, rawH(c.x, c.z) + 0.02, c.z); scene.add(fire);
  CLEAR.list.push({ x: c.x, z: c.z, r: 42 }); CLEAR.list.push({ x: pk.x, z: pk.z, r: 8 });
  // fields: small rectangular plots inland, laid out on one axis with ditched boundaries (GENERATED; crops after Must Farm: emmer, barley, flax)
  const crops = [["emmer", 0xa89a5a], ["barley", 0xb7a866], ["flax", 0x6f8a6a], ["emmer", 0xa69656], ["fallow", 0x7d8048]];
  const ax = V3(Math.cos(inland), 0, Math.sin(inland)), ay = V3(-ax.z, 0, ax.x);
  for (let k = 0; k < (main ? 6 : 4); k++) { const row = Math.floor(k / 2), col = k % 2, w = rr(40, 60), L = rr(55, 85);
    const cx = c.x + ax.x * (60 + row * 70 + L / 2) + ay.x * (col ? 1 : -1) * (w / 2 + 3), cz = c.z + ax.z * (60 + row * 70 + L / 2) + ay.z * (col ? 1 : -1) * (w / 2 + 3);
    if (clsAt(cx, cz) !== 0 || wetAt(cx, cz) > 0) continue; const cr = crops[(k + seed) % crops.length];
    FIELDS.push({ x: cx, z: cz, ax, ay, L, w, crop: cr[0], c: new THREE.Color(cr[1]), farm: F }); CLEAR.list.push({ x: cx, z: cz, r: Math.max(L, w) * 0.6 }); F.spots.push({ x: cx, z: cz, kind: "field" }); }
  FARMS.push(F); return F; }
LANDUSE.at = (x, z) => { for (const f of FIELDS) { const dx = x - f.x, dz = z - f.z; if (Math.abs(dx) > 70 || Math.abs(dz) > 70) continue; const u = dx * f.ax.x + dz * f.ax.z, v = dx * f.ay.x + dz * f.ay.z;
    const eu = f.L / 2 - Math.abs(u), ev = f.w / 2 - Math.abs(v); if (eu > -1.5 && ev > -1.5) { if (Math.min(eu, ev) < 1.2) return { c: COL.mud, k: 0.7, bare: true }; return { c: f.c, k: 0.75, bare: f.crop !== "fallow" }; } }
  for (const F of FARMS) { const d = Math.hypot(x - F.x, z - F.z); if (d < 34) return { c: COL.track, k: 0.55 * (1 - sstep(d, 20, 34)) + (fbm2(x / 3, z / 3) > 0.55 ? 0.15 : 0), bare: d < 26 }; }
  return null; };

// ---------- the Flag Fen post alignment and platform ----------
const CAUSE = (() => { const [a, b] = FENS.causeway, A = V3(a[0], 0, a[1]), B = V3(b[0], 0, b[1]), L = A.distanceTo(B), dir = B.clone().sub(A).normalize(), nrm = V3(-dir.z, 0, dir.x);
  const posts = [], planks = [];
  for (let row = 0; row < 5; row++) { const off = (row - 2) * 1.9; for (let s = 0; s < L; s += rr(0.55, 1.0)) { const p = A.clone().addScaledVector(dir, s).addScaledVector(nrm, off + rr(-0.15, 0.15)); posts.push([p.x, p.z, rr(0.07, 0.13), rr(0.1, 1.3)]); } }
  for (let s = 0; s < L; s += 0.42) for (const off of [-0.95, 0.95]) { const p = A.clone().addScaledVector(dir, s).addScaledVector(nrm, off + rr(-0.3, 0.3)); planks.push([p.x, p.z, rr(-0.25, 0.25)]); }
  // drawn in sections along the line so the ones out of view are skipped
  const postG = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true).toNonIndexed(), plankG = new THREE.BoxGeometry(1.6, 0.09, 0.22), o = new THREE.Object3D(), ang = Math.atan2(-dir.z, dir.x), NSEC = 12, secs = [];
  for (let k = 0; k < NSEC; k++) secs.push({ posts: [], planks: [] });
  const sec = (x, z) => clampN(Math.floor(V3(x, 0, z).sub(A).dot(dir) / L * NSEC), 0, NSEC - 1);
  for (const p of posts) secs[sec(p[0], p[1])].posts.push(p); for (const p of planks) secs[sec(p[0], p[1])].planks.push(p);
  for (const S of secs) { const pm = new THREE.InstancedMesh(postG, M_WET_WOOD, S.posts.length);
    S.posts.forEach(([x, z, r, up], i) => { const g = Math.max(rawH(x, z), WATER_Y - 0.6), top = WATER_Y + up, h = top - g + 0.6; o.position.set(x, g - 0.6 + h / 2, z); o.rotation.set(rr(-0.06, 0.06), 0, rr(-0.06, 0.06)); o.scale.set(r, h, r); o.updateMatrix(); pm.setMatrixAt(i, o.matrix); });
    pm.computeBoundingSphere(); pm.castShadow = true; scene.add(pm);
    const km = new THREE.InstancedMesh(plankG, M_WET_WOOD, S.planks.length);
    S.planks.forEach(([x, z, t], i) => { o.position.set(x, WATER_Y + 0.06 + rr(0, 0.05), z); o.rotation.set(0, ang + Math.PI / 2 + t, rr(-0.03, 0.03)); o.scale.set(1, 1, 1); o.updateMatrix(); km.setMatrixAt(i, o.matrix); });
    km.computeBoundingSphere(); scene.add(km); S.meshes = [pm, km]; }
  for (let s = 0; s < L; s += 10) { const p = A.clone().addScaledVector(dir, s); CLEAR.list.push({ x: p.x, z: p.z, r: 6 }); }
  // the platform part-way along (an irregular timber floor at the water: size here APPROXIMATE)
  const sh = new THREE.Shape(); for (let k = 0; k <= 24; k++) { const a = TAU * k / 24, R = 1 + (hash2(k, 3) - 0.5) * 0.25; const x = Math.cos(a) * 34 * R, z = Math.sin(a) * 24 * R; k ? sh.lineTo(x, z) : sh.moveTo(x, z); }
  const pg = new THREE.ShapeGeometry(sh, 4).rotateX(Math.PI / 2); const ptex = timberTex.clone(); ptex.repeat.set(10, 6); ptex.needsUpdate = true;
  const plat = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ map: ptex, color: 0x7a6c58, roughness: 0.7, side: THREE.DoubleSide })); plat.position.set(0, WATER_Y + 0.1, 0); plat.rotation.y = -ang; plat.receiveShadow = true; scene.add(plat);
  CLEAR.list.push({ x: 0, z: 0, r: 40 }); FLAT.list.push({ x: 0, z: 0, r: 30, y: WATER_Y + 0.05 });
  info(A.clone().lerp(B, 0.3).setY(WATER_Y + 1), 6, "The Flag Fen post alignment", "found",
    "Five rows of posts about a kilometre long across the wet fen from Fengate to Northey, more than 60,000 timbers in all, with walkways between the rows. It was built and repaired for over 360 years, from just after 1300 BC to just before 900 BC, so you see it here in its last years of use. Its exact line here is approximate (it is drawn to the nearest dry ground either side of the known site), and so is the size of the platform.");
  info(V3(0, WATER_Y + 1, 0), 30, "The platform", "found", "Part-way across the alignment a timber platform stood in the fen (archaeologists have called it a small artificial island). Its size and outline here are approximate. Many objects were placed in the water around it.");
  return { A, B, L, dir, nrm, ang, posts: posts.length, secs }; })();
// offerings: bronze in the shallow water at the western end (the very large metalwork assemblage came from there)
const OFFER = (() => { const g = new THREE.Group(); const at = s => CAUSE.A.clone().addScaledVector(CAUSE.dir, s);
  const sword = (len) => { const s = new THREE.Shape(); s.moveTo(0, -0.02); s.lineTo(len * 0.45, -0.022); s.quadraticCurveTo(len * 0.8, -0.03, len, 0); s.quadraticCurveTo(len * 0.8, 0.03, len * 0.45, 0.022); s.lineTo(0, 0.02);
    return new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: false }).rotateX(Math.PI / 2), M_BRONZE); };
  const pieces = [[sword(0.3), 60, 2.4, 0.4], [sword(0.28), 61, 2.0, 2.8], [new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.2, 6).rotateZ(Math.PI / 2), M_BRONZE), 85, -2.5, 1], [new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 14).rotateX(Math.PI / 2), M_BRONZE), 72, 3.2, 0],
    [new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.18, 4).rotateZ(Math.PI / 2), M_BRONZE), 95, 2.8, 2]];
  for (const [m, s, off, rot] of pieces) { const p = at(s).addScaledVector(CAUSE.nrm, off); m.position.set(p.x, Math.max(rawH(p.x, p.z), WATER_Y - 0.35) + 0.01, p.z); m.rotation.y = rot; g.add(m); }
  scene.add(g); const c = at(75).addScaledVector(CAUSE.nrm, 2.5);
  info(V3(c.x, WATER_Y, c.z), 5, "Bronze in the water", "found", "Swords, spearheads, pins, rings and other bronze were put into the water along the western end of the alignment, many of them deliberately broken first: a broken sword here is in two pieces. Why is not known; most archaeologists read it as offering. These pieces are stand-ins for the kinds found, not copies of particular objects.");
  return g; })();

// ---------- logboats ----------
const BOATS = [];
function placeBoat(x, z, rot, len = 6.5) { const b = logboat(len); b.position.set(x, WATER_Y - 0.12, z); b.rotation.y = rot; scene.add(b); BOATS.push(b); return b; }
const MY_BOAT = logboat(6.0); MY_BOAT.visible = false; scene.add(MY_BOAT);

// ---------- build the farmsteads ----------
const MAIN = (() => { const mf = FENS.places["Must Farm"], s = siteNear(mf[0], mf[1], 1800) || { x: mf[0] - 300, z: mf[1] + 200 }; return makeFarm(s, 4, 1, true); })();
(() => { const want = IS_HEADSET ? 5 : 8; let tries = 0; while (FARMS.length < want + 1 && tries++ < 400) { const x = XMIN + 1500 + hash2(tries, 77) * (G.n * G.dx - 3000), z = ZMIN + 1500 + hash2(91, tries) * (G.n * G.dx - 3000);
    const s = siteNear(x, z, 500); if (!s) continue; if (FARMS.some(F => Math.hypot(F.x - s.x, F.z - s.z) < 1400)) continue; makeFarm(s, 2 + (tries % 2), FARMS.length + 3, false); } })();
// a logboat at each farmstead's landing, and two at the alignment's ends
for (const F of FARMS) { let best = null; for (let r = 40; r < 400 && !best; r += 10) for (let a = 0; a < TAU; a += 0.2) { const x = F.x + Math.cos(a) * r, z = F.z + Math.sin(a) * r; if (rawH(x, z) < WATER_Y - 0.2) { best = { x, z, a }; break; } }
  if (best) { const b = placeBoat(best.x, best.z, best.a + Math.PI / 2); F.boat = best; } }
{ const a = CAUSE.A.clone().addScaledVector(CAUSE.dir, 20).addScaledVector(CAUSE.nrm, 6); placeBoat(a.x, a.z, CAUSE.ang + 0.2); const b = CAUSE.B.clone().addScaledVector(CAUSE.dir, -25).addScaledVector(CAUSE.nrm, -6); placeBoat(b.x, b.z, CAUSE.ang - 0.3); }
info(V3(MAIN.x, rawH(MAIN.x, MAIN.z) + 2, MAIN.z), 30, "A farmstead on the fen edge", "generated", "Four roundhouses, a raised granary, a woodpile, a hurdle paddock, a waterhole and small fields, on dry ground at the edge of the fen near the channel where the Must Farm houses would be built about 50 years later. Farmsteads of this kind are known along the fen edge here (Bradley Fen and King's Dyke, just west of Must Farm); this one's layout is generated, not a plan of a dug site.");
for (const F of FARMS) for (const h of F.houses) info(V3(h.x, h.y + 2.4, h.z), h.r + 0.6, "A roundhouse, " + h.dia.toFixed(1) + " m across", "inferred", "Round houses of the fen edge here were 4.4 to 11.5 m across (7.7 m on average), with doorways usually facing between north-east and south. The walls are woven wattle on posts, the roof turf with clay round the top, after the Must Farm houses (no daub on the walls and no certain thatch was found there). Whether dryland houses were roofed the same way is not known. Inside: the hearth in the middle, the loom, quern and pots on the east side, the north-west kept clear, as at Must Farm.");
for (const F of FARMS) { info(V3(F.granary.x, rawH(F.granary.x, F.granary.z) + 2, F.granary.z), 2.5, "A four-post granary", "inferred", "A small store raised on four posts, out of reach of damp and vermin. Four-post structures are found on many dryland Late Bronze Age sites and are usually read as granaries; what they looked like above ground is a guess.");
  info(V3(F.waterhole.x, rawH(F.waterhole.x, F.waterhole.z) + 0.5, F.waterhole.z), 2, "A waterhole", "found", "Fen-edge farms dug waterholes, some lined with timber or with a log ladder (one at Bradley Fen held human bone). This one is placed by the generator."); }
for (const f of FIELDS) info(V3(f.x, rawH(f.x, f.z) + 0.8, f.z), Math.min(f.L, f.w) / 2, "A field of " + f.crop, f.crop === "fallow" ? "generated" : "found",
  { emmer: "Emmer wheat, the main cereal at Must Farm (stored as spikelets and ground on saddle querns into a fine meal).", barley: "Hulled six-row barley, the second cereal at Must Farm.", flax: "Flax, grown for linen and its oily seed: abundant seed caches at Must Farm, harvested in mid to late August.", fallow: "Resting ground, grazed." }[f.crop] + " The field's size and place are generated; small rectangular fields with ditched boundaries are known from the Fengate and Bradley Fen landscapes, mostly older (Middle Bronze Age).");
for (const b of BOATS) info(V3(b.position.x, WATER_Y + 0.4, b.position.z), 3.5, "A logboat", "found", "A boat hollowed from one oak trunk. Nine logboats were found in the old river channel at Must Farm, dated from about 1700 BC to the Iron Age, along with fish weirs and traps. Step out into deep water and you will be in one.");
info(V3(FENS.places["Must Farm"][0], WATER_Y + 1, FENS.places["Must Farm"][1]), 25, "The Must Farm channel", "inferred", "About 50 years from now, around 850 BC, a settlement of five houses on stilts will be built over a river channel here, burn within a year and sink into the silt, preserving everything inside. In 900 BC it does not exist yet. The river's course here follows the lowest ground through the site and is approximate.");

// ---------- people (MakeHuman bodies, CMU motion capture) and their day ----------
const PEOPLE = []; let PEOPLE_READY = false;
async function loadPeople() { const L = new GLTFLoader.GLTFLoader(), protos = [];
  for (const [k, url] of Object.entries(BRZ_MODELS)) { if (!/^villager/.test(k)) continue; const buf = await (await fetch(url)).arrayBuffer(); const g = await new Promise((res, rej) => L.parse(buf, "", res, rej));
    g.scene.traverse(o => { if (o.isMesh) { const m = o.material; if (/braid|eyebrow|hair|short|long/i.test(m.name)) { m.transparent = false; m.alphaTest = 0.45; m.alphaToCoverage = true; m.depthWrite = true; } else if (m.transparent) { m.transparent = false; m.opacity = 1; m.depthWrite = true; } o.castShadow = true; o.frustumCulled = false; } });
    protos.push({ key: k, scene: g.scene, clips: g.animations }); }
  if (!protos.length) return;
  let n = 0; for (const F of FARMS) { const count = F.main ? (IS_HEADSET ? 6 : 9) : 2;
    for (let k = 0; k < count; k++) { const P = protos[(n++) % protos.length], body = SkeletonUtils.clone(P.scene); scene.add(body); const mix = new THREE.AnimationMixer(body), act = {};
      for (const c of P.clips) act[c.name] = mix.clipAction(c); act.stand.play(); act.stand.time = rnd() * 4;
      const s0 = F.spots[(k * 3) % F.spots.length]; const pp = { body, mix, act, mode: "stand", F, x: s0.x + rr(-2, 2), z: s0.z + rr(-2, 2), yaw: rnd() * TAU, goal: null, wait: rr(2, 12), task: s0.kind };
      body.position.set(pp.x, groundH(pp.x, pp.z), pp.z); PEOPLE.push(pp); } }
  PEOPLE_READY = true; }
const TASKS = { door: "going in and out of the house", granary: "fetching grain from the granary", wood: "at the woodpile", water: "drawing water", paddock: "seeing to the animals", fire: "tending the fire", field: "working in the field" };
function stepPeople(dt) { if (!PEOPLE_READY) return;
  for (const p of PEOPLE) { const d = Math.hypot(p.x - camPos.x, p.z - camPos.z), near = d < (IS_HEADSET ? 90 : 160); p.body.visible = near;
    if (p.goal) { const dx = p.goal.x - p.x, dz = p.goal.z - p.z, L = Math.hypot(dx, dz); if (L < 0.6) { p.goal = null; p.wait = rr(6, 25); setPMode(p, "stand"); }
      else { const sp = 0.8 * dt; p.x += dx / L * sp; p.z += dz / L * sp; const want = Math.atan2(dx, dz); let dy = want - p.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); p.yaw += dy * Math.min(1, dt * 4);
        for (const h of p.F.houses) { const hx = p.x - h.x, hz = p.z - h.z, hd = Math.hypot(hx, hz); if (hd < h.r + 0.5 && hd > 0.01) { p.x = h.x + hx / hd * (h.r + 0.5); p.z = h.z + hz / hd * (h.r + 0.5); } } } }
    else if ((p.wait -= dt) < 0) { const s = p.F.spots[Math.floor(rnd() * p.F.spots.length)]; p.goal = { x: s.x + rr(-2.5, 2.5), z: s.z + rr(-2.5, 2.5) }; p.task = s.kind; setPMode(p, "walk"); }
    if (near) { p.mix.update(dt); p.body.position.set(p.x, groundH(p.x, p.z), p.z); p.body.rotation.y = p.yaw; } } }
function setPMode(p, m) { if (p.mode === m) return; const a = p.act[p.mode], b = p.act[m]; b.reset().play(); a.crossFadeTo(b, 0.4, false); p.mode = m; }
function personInfo(p) { return { t: "A villager, " + (TASKS[p.task] || "about the day"), s: "inferred", x: "Everyone here is built from the same evidence: unbleached linen clothes in loose, simple shapes (the cut of any garment of this date is unknown), no dyes, ornaments kept for some. Bodies are MakeHuman (CC0); movements are motion capture of modern people (Carnegie Mellon University). What they are doing follows the daily work found at Must Farm and fen-edge farms: grinding grain, weaving, fetching water and wood, minding animals, working the fields." }; }

// what is drawn depends on distance: house insides and yard things only near, the causeway sections only within a few hundred metres on the headset
function lodStep() { const D2 = IS_HEADSET ? 70 : 120, FAR2 = IS_HEADSET ? 2600 : 4500;
  for (const F of FARMS) { const d = Math.hypot(F.x - camPos.x, F.z - camPos.z); for (const h of F.houses) { h.g.visible = d < FAR2; const near = Math.hypot(h.x - camPos.x, h.z - camPos.z) < D2; h.g.children.forEach(m => { if (m.userData.detail) m.visible = near; }); } }
  for (const S of CAUSE.secs) { const c = S.meshes[0].boundingSphere.center, d = Math.hypot(c.x - camPos.x, c.z - camPos.z); for (const m of S.meshes) m.visible = d < (IS_HEADSET ? 700 : 1500); } }

// ---------- animals: cattle and sheep at pasture, pigs and dogs about the yard (modern models recoloured and resized: look-alikes) ----------
const ANIMALS = []; let ANIMALS_READY = false;
const AKIND = { cattle: { speed: 0.6, n: [4, 2], t: "Cattle", s: "inferred", x: "Bronze Age cattle in Britain were small and short-horned, roughly 1.0-1.2 m at the shoulder, far smaller than modern breeds (sizes from general zooarchaeological studies, not yet checked against the reports). They were a staple of diets at the time, though almost absent at Must Farm. The model is a modern cow recoloured and shrunk: a look-alike, not a reconstruction." },
  sheep: { speed: 0.35, n: [9, 4], t: "Sheep", s: "inferred", x: "Sheep were small and Soay-like, about 0.5-0.6 m at the shoulder, horned, and probably shed their wool rather than growing a continuous fleece. At Must Farm lambs three to six months old were kept inside the houses in late summer, with fodder gathered from late July. The model is a wild bighorn sheep recoloured: a stand-in." },
  pig: { speed: 0.45, n: [2, 1], t: "A pig", s: "inferred", x: "Pigs were lean, long-legged and bred with wild boar (Must Farm). The model is a wild boar: a stand-in." },
  dog: { speed: 0.4, n: [1, 1], t: "A dog", s: "found", x: "Dogs were medium-sized; dog dung at Must Farm is full of fish bones. The model is a modern dog recoloured." } };
async function loadAnimals() { const L = new GLTFLoader.GLTFLoader(), P = {};
  for (const k of Object.keys(AKIND)) { const url = BRZ_MODELS["animal_" + k]; if (!url) continue; const g = await new Promise((res, rej) => L.parse(Uint8Array.from(atob(url.split(",")[1]), c => c.charCodeAt(0)).buffer, "", res, rej));
    g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } }); P[k] = g; }
  for (const F of FARMS) { const nIdx = F.main ? 0 : 1; const pasture = FIELDS.find(f => f.farm === F && f.crop === "fallow") || { x: F.paddock.x + 25, z: F.paddock.z + 25 };
    const anchors = { cattle: { x: pasture.x, z: pasture.z, r: 22 }, sheep: { x: F.paddock.x, z: F.paddock.z, r: 5.5 }, pig: { x: F.paddock.x + (F.paddock.x - F.x) * 0.4, z: F.paddock.z + (F.paddock.z - F.z) * 0.4, r: 7 }, dog: { x: F.x, z: F.z, r: 9 } };
    for (const [k, A] of Object.entries(AKIND)) { if (!P[k]) continue; const n = Math.round(A.n[nIdx] * (IS_HEADSET ? 0.7 : 1)); for (let i = 0; i < n; i++) {
      const body = SkeletonUtils.clone(P[k].scene); scene.add(body); const mix = new THREE.AnimationMixer(body), act = {}; for (const c of P[k].animations) act[c.name] = mix.clipAction(c);
      const first = act.graze && k === "cattle" ? "graze" : "idle"; (act[first] || Object.values(act)[0]).play(); if (act[first]) act[first].time = rnd() * 3;
      const an = anchors[k], a = rnd() * TAU, r = Math.sqrt(rnd()) * an.r; ANIMALS.push({ k, body, mix, act, mode: first, x: an.x + Math.cos(a) * r, z: an.z + Math.sin(a) * r, yaw: rnd() * TAU, an, goal: null, wait: rr(2, 15) }); } } }
  ANIMALS_READY = true; }
function setAMode(a, m) { if (a.mode === m || !a.act[m]) return; const from = a.act[a.mode], to = a.act[m]; to.reset().play(); if (from) from.crossFadeTo(to, 0.35, false); a.mode = m; }
function stepAnimals(dt) { if (!ANIMALS_READY) return; for (const a of ANIMALS) { const d = Math.hypot(a.x - camPos.x, a.z - camPos.z), near = d < (IS_HEADSET ? 90 : 160); a.body.visible = near;
    if (a.goal) { const dx = a.goal.x - a.x, dz = a.goal.z - a.z, L = Math.hypot(dx, dz); if (L < 0.4) { a.goal = null; a.wait = rr(5, 30); setAMode(a, a.act.graze && rnd() < 0.7 ? "graze" : "idle"); }
      else { const sp = AKIND[a.k].speed * dt; a.x += dx / L * sp; a.z += dz / L * sp; for (const F of FARMS) { if (Math.abs(F.x - a.x) > 45 || Math.abs(F.z - a.z) > 45) continue; for (const h of F.houses) { const hx = a.x - h.x, hz = a.z - h.z, hd = Math.hypot(hx, hz); if (hd < h.r + 1 && hd > 0.01) { a.x = h.x + hx / hd * (h.r + 1); a.z = h.z + hz / hd * (h.r + 1); a.goal = null; a.wait = 1; setAMode(a, "idle"); } } } const want = Math.atan2(dx, dz); let dy = want - a.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); a.yaw += dy * Math.min(1, dt * 2.5); } }
    else if ((a.wait -= dt) < 0) { const an = a.an, ang = rnd() * TAU, r = Math.sqrt(rnd()) * an.r; a.goal = { x: an.x + Math.cos(ang) * r, z: an.z + Math.sin(ang) * r }; setAMode(a, "walk"); }
    if (near) { a.mix.update(dt); a.body.position.set(a.x, groundH(a.x, a.z), a.z); a.body.rotation.y = a.yaw; } } }
ANIMALS_INFO = (o, d, bd) => { let best = null; const q = V3(); for (const a of ANIMALS) { if (!a.body.visible) continue; q.set(a.x, groundH(a.x, a.z) + 0.5, a.z).sub(o); const t = q.dot(d); if (t < 0 || t > 80 || t > bd) continue;
    if (q.addScaledVector(d, -t).length() < (a.k === "cattle" ? 1.0 : 0.6)) { bd = t; const A = AKIND[a.k]; best = { t: A.t, s: A.s, x: A.x }; } } return best; };
