// cor_world.js -- what is down there: the river's surface, the bridges' piers, the water intake towers, the low-water dam, Homer Dike, the
// fish and the mussels. Each thing's source is in its comment and in what the panel says about it.

// ---------- what the riverbed is, here ----------
function bedSource(x, z) { const f = bedFlag(x, z), s = f & 3, rock = f & 4 ? "limestone; " : "";
  return BED.placeholder ? "placeholder" : s === 1 ? rock + "Army Corps survey" : s === 2 ? rock + "interpolated (no survey)" : "land (USGS lidar)"; }

// ---------- the river's surface: at the month's level, a step down at the dam ----------
const SURF = (() => { const nx = 90, nz = 110, g = new THREE.PlaneGeometry(BED.nx * BED.dx, BED.nz * BED.dx, nx, nz).rotateX(-Math.PI / 2);
  g.translate(BED.x0 + BED.nx * BED.dx / 2, 0, BED.z0 + BED.nz * BED.dx / 2);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x6b5a3e, roughness: 0.25, metalness: 0.1, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })); m.renderOrder = 4; scene.add(m); return m; })();
let surfMonth = -1;
function surfaceForMonth() { if (surfMonth === MONTH) return; surfMonth = MONTH; const p = SURF.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, waterAt(p.getX(i), p.getZ(i))); p.needsUpdate = true; SURF.geometry.computeVertexNormals(); }

// ---------- materials ----------
const STONE = M(0xb8a993, { roughness: 0.95 }), REDSTONE = M(0x8a5442, { roughness: 0.95 }), PALE = M(0xd9d0bf, { roughness: 0.9 }), COPPER = M(0x6fa08a, { roughness: 0.6 }), CONC = M(0xbab5aa, { roughness: 0.95 }),
  CONCOLD = M(0x9c958a, { roughness: 1 }), RIPRAP = M(0x7d776d, { roughness: 1, flatShading: true }), STEELG = M(0x4f6a4a, { roughness: 0.7, metalness: 0.3 }), CASING = M(0x7a4a2e, { roughness: 0.8, metalness: 0.3 }), WHITE = M(0xeeeae2, { roughness: 0.8 });
const BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 24), CYL8 = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
const WORLD = new THREE.Group(); scene.add(WORLD);
function put(geo, mat, x, y, z, sx, sy, sz, ry = 0, par = WORLD) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.y = ry; par.add(m); return m; }
const yawOf = v => Math.atan2(v.x, v.z);   // rotation.y that turns local +z to v
const PLACES = [];   // [name, x, z, radius] for the panel's "Near"
function segDist(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, t = clampN(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(px - ax - t * dx, pz - az - t * dz); }
function nearestPlace() { let best = "open river", bd = 1e9; for (const P of PLACES) { const d = P.seg ? segDist(sub.pos.x, sub.pos.z, ...P.seg) : Math.hypot(sub.pos.x - P[1], sub.pos.z - P[2]) - P[3]; if (d < bd) { bd = d; best = P[0]; } }
  return bd < 15 ? best : bd < 400 ? `${best}, ${Math.round(bd)} m` : "open river"; }

// ---------- the new I-270 bridges (2023-2026) ----------
// Their piers at the stations of the IDOT plans (contract 76J90), placed on the map by the 53 structure borings whose logs give both a
// station-offset and a latitude-longitude (fit: 1.3 m rms); every pier as in the plans' pier table: three 9-ft drilled shafts in steel
// casings to the rock, a transfer beam, three 7-ft columns, a cap, turned 12 degrees. The westbound bridge is drawn with the eastbound's
// pier table (its own table was not read).
if (typeof BRIDGE !== "undefined" && BED.staFit) { const F = BED.staFit, Bd = BRIDGE, sk = Bd.skewDeg * DEG;
  const toLocal = (sm, om) => { const E = F.cx[0] * sm + F.cx[1] * om + F.cx[2], N = F.cy[0] * sm + F.cy[1] * om + F.cy[2]; return V3(E - F.E0, 0, F.N0 - N); };
  const dirOf = (ds, dof) => { const a = toLocal(1000 + ds, dof), b = toLocal(1000, 0); return a.sub(b).normalize(); };
  const axisDir = dirOf(-Math.sin(sk), Math.cos(sk)), along = dirOf(1, 0);
  const g = new THREE.Group(); WORLD.add(g);
  for (const off of [0, -(Bd.deckWidth + Bd.gap) * FT]) for (let p = 1; p <= 25; p++) { const P = Bd.piers[p - 1], s = Bd.stations[p][1] * FT, c = toLocal(s, off), exp = Bd.expansionPiers.includes(p);
    const capTop = P[0] * FT, shaftTop = P[1] * FT, tip = P[2] * FT, rock = P[4] * FT, tfTop = shaftTop + Bd.transfer[2] * FT, capBot = capTop - Bd.cap[2] * FT, ry = yawOf(axisDir);
    for (const o of [-1, 0, 1]) { const q = c.clone().addScaledVector(axisDir, o * Bd.shaftSpacing * FT), r = Bd.shaftDia * FT; put(CYL, CASING, q.x, (shaftTop + rock) / 2, q.z, r, shaftTop - rock, r, 0, g); put(CYL, CONC, q.x, (tfTop + capBot) / 2, q.z, Bd.colDia * FT, capBot - tfTop, Bd.colDia * FT, 0, g); }
    put(CYL, CONC, c.x, (shaftTop + tfTop) / 2, c.z, 1, 1, 1, 0, g).geometry = roundSlab(Bd.transfer[0] * FT, Bd.transfer[1] * FT, tfTop - shaftTop, ry);
    put(CYL, CONC, c.x, (capBot + capTop) / 2, c.z, 1, 1, 1, 0, g).geometry = roundSlab(Bd.cap[0] * FT, (exp ? 15 : 8) * FT, capTop - capBot, ry);
    if (off === 0 && p >= 3 && p <= 18) PLACES.push([`New I-270 bridges, pier ${p}`, c.x, c.z, 12]); }
  // deck and girders (above the water; seen from the surface)
  for (const off of [0, -(Bd.deckWidth + Bd.gap) * FT]) for (let k = 0; k < 26; k++) { const a = toLocal(Bd.stations[k][1] * FT, off), b = toLocal(Bd.stations[k + 1][1] * FT, off), m = a.clone().add(b).multiplyScalar(0.5), L = a.distanceTo(b), y = (Bd.stations[k][2] + Bd.stations[k + 1][2]) / 2 * FT;
    const d = put(BOX, CONC, m.x, y - 0.12, m.z, Bd.deckWidth * FT, 0.25, L, yawOf(along), g); put(BOX, M(0xa9b3b8, { metalness: 0.3, roughness: 0.55 }), m.x, y - 1.5, m.z, Bd.deckWidth * FT - 2, 2.2, L, yawOf(along), g); } }
function roundSlab(len, wid, h, ry) { const sh = new THREE.Shape(), r = wid / 2, L = len / 2; sh.moveTo(-L + r, -r); sh.lineTo(L - r, -r); sh.absarc(L - r, 0, r, -Math.PI / 2, Math.PI / 2); sh.lineTo(-L + r, r); sh.absarc(-L + r, 0, r, Math.PI / 2, Math.PI * 1.5);
  return new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: 10 }).rotateX(-Math.PI / 2).translate(0, -h / 2, 0).rotateY(ry - Math.PI / 2); }

// ---------- the Old Chain of Rocks Bridge (1929) ----------
// Its seven river piers at their OpenStreetMap positions (the bend at the fifth); massive concrete piers (photographs; "standing 55 feet
// above the high-water mark", NPS), long side along the current. Their size and footings are not documented: estimated from photographs.
{ const P = BED.oldPiers.map(([x, z]) => V3(x, 0, z)), top = 485 * FT, ry = yawOf(DOWN);
  P.forEach((q, i) => { const bed = bedAt(q.x, q.z), base = bed - 2, wl = 425 * FT;
    put(BOX, CONCOLD, q.x, (base + wl) / 2, q.z, 9, wl - base, 22, ry); put(BOX, CONCOLD, q.x, (wl + top) / 2, q.z, 7.5, top - wl, 18, ry);
    PLACES.push([`Old Chain of Rocks Bridge, river pier ${i + 1}`, q.x, q.z, 12]); });
  // the steel trusses between them: chords and diagonals (green, as now)
  for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], L = a.distanceTo(b), dir = b.clone().sub(a).normalize(), n = V3(-dir.z, 0, dir.x), H = i === 4 || i === 3 ? 22 : 12;
    for (const s of [-1, 1]) { const o = n.clone().multiplyScalar(s * 3.2), m = a.clone().add(b).multiplyScalar(0.5).add(o);
      put(BOX, STEELG, m.x, top + 0.5, m.z, 0.6, 0.8, L, yawOf(dir)); put(BOX, STEELG, m.x, top + H, m.z, 0.6, 0.8, L * 0.8, yawOf(dir));
      const nd = Math.max(4, Math.round(L / 12)); for (let k = 0; k < nd; k++) { const f = (k + 0.5) / nd, c = a.clone().lerp(b, f).add(o), dg = put(BOX, STEELG, c.x, top + H / 2, c.z, 0.4, Math.hypot(H, L / nd), 0.4, yawOf(dir)); dg.rotateX((k % 2 ? 1 : -1) * Math.atan2(L / nd, H)); } } } }

// ---------- the water intake towers ----------
// Intake Tower 1 (1894, at the end of Homer Dike): a red stone base and a small white round turret with a green pointed copper roof;
// Intake Tower 2 (1915, mid-river): a massive stone base with a pointed upstream nose, a two-storey classical stone house with green
// copper roofs and a balustrade (photographs, public domain and CC BY-SA). Sizes estimated from the photographs; their foundations
// (on the bedrock, "swept bare of sand by the current", 1917 report) and the tunnels to the shore are not drawn.
{ const ry = yawOf(DOWN), [t1, t2] = BED.towers.map(([x, z]) => V3(x, 0, z));
  { const bed = bedAt(t1.x, t1.z), top = 440 * FT; put(CYL8, REDSTONE, t1.x, (bed + top) / 2, t1.z, 9, top - bed, 9, ry); put(CYL, WHITE, t1.x, top + 3.5, t1.z, 3.6, 7, 3.6);
    const roof = put(new THREE.ConeGeometry(0.5, 1, 16), COPPER, t1.x, top + 9, t1.z, 4.2, 5, 4.2); PLACES.push(["Intake Tower 1 (1894)", t1.x, t1.z, 6]); }
  { const bed = bedAt(t2.x, t2.z), top = 440 * FT, g = new THREE.Group(); g.position.set(t2.x, 0, t2.z); g.rotation.y = ry; WORLD.add(g);
    put(BOX, STONE, 0, (bed + top) / 2, 2, 15, top - bed, 18, 0, g); const nose = put(CYL8, STONE, 0, (bed + top) / 2, -7, 10.6, top - bed, 10.6, Math.PI / 8, g); nose.scale.z = 7;   // the pointed upstream nose
    put(BOX, PALE, 0, top + 4.5, 1, 13, 9, 15, 0, g); put(BOX, COPPER, 0, top + 9.3, 1, 13.6, 0.6, 15.6, 0, g); put(BOX, PALE, 0, top + 12.5, 1, 7, 6, 7, 0, g); put(BOX, COPPER, 0, top + 15.8, 1, 7.6, 0.6, 7.6, 0, g);
    put(BOX, M(0x2a2a2a), 0, top + 0.6, 1, 15.4, 1.0, 18.4, 0, g); PLACES.push(["Intake Tower 2 (1915)", t2.x, t2.z, 10]); } }

// ---------- the low-water dam (Dam 27, 1959-1964) and Homer Dike ----------
// The dam's line from OpenStreetMap's weir, checked against the step in the lidar water surface; "a 2,500-foot non-movable, low-water,
// fixed-crest rock dam" (USACE). Its crest elevation and cross-section are not documented: the crest is set at 387 ft, just below the
// lowest pool logged above it (388.5 ft, October 2020 boring logs), and the section as a rockfill weir with gentle faces (illustrative).
const DAM_CREST = 387 * FT;
{ const D = BED.dam.map(([x, z]) => V3(x, 0, z)); for (let i = 0; i < D.length - 1; i++) { const a = D[i], b = D[i + 1], L = a.distanceTo(b), dir = b.clone().sub(a).normalize(), nrm = V3(-dir.z, 0, dir.x);
    const n = Math.ceil(L / 6); for (let k = 0; k <= n; k++) { const c = a.clone().lerp(b, k / n), bed = Math.min(bedAt(c.x + nrm.x * 25, c.z + nrm.z * 25), bedAt(c.x - nrm.x * 25, c.z - nrm.z * 25)), h = DAM_CREST - bed;
      if (h < 0.3) continue; const w = 8 + h * 5;   // crest 8 m, faces about 1 on 2.5
      const blk = put(BOX, RIPRAP, c.x, bed + h / 2, c.z, 7, h, w, yawOf(nrm)); }
    const P = ["The low-water dam (Dam 27)", 0, 0, 0]; P.seg = [a.x, a.z, b.x, b.z]; PLACES.push(P); }
  // rock and concrete rubble below it, where the "rapids" are ("submerged concrete hazards and old construction rebar", MDC): a few blocks, illustrative
  const [rx, rz] = BED.rapids; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 40; k++) { const x = rx + (r() - 0.5) * 120, z = rz + (r() - 0.2) * 60, b = bedAt(x, z); put(BOX, k % 3 ? RIPRAP : CONCOLD, x, b + 0.4, z, 1 + r() * 2.5, 0.6 + r() * 1.2, 1 + r() * 2.5, r() * 3); if (k % 5 === 0) { const rb = put(CYL8, M(0x5a3020, { metalness: 0.5 }), x, b + 1.5, z, 0.05, 2.5, 0.05); rb.rotation.z = r() - 0.5; } }
  PLACES.push(["The rapids below the dam", rx, rz, 50]);
  // Homer Dike: from the Missouri bank out to Intake Tower 1; its crest "about 5 ft above the low-water reference plane" (1939), riprap
  const t1 = V3(BED.towers[0][0], 0, BED.towers[0][1]), crest = 395.3 * FT; let x = t1.x;
  for (let k = 0; k < 80; k++) { x -= 6; const b = bedAt(x, t1.z); if (b > crest) break; put(BOX, RIPRAP, x, (b + crest) / 2, t1.z, 6.2, crest - b, 9 + (crest - b) * 4); }
  const HD = ["Homer Dike", 0, 0, 0]; HD.seg = [x, t1.z, t1.x, t1.z]; PLACES.push(HD); }

// ---------- the fish ----------
// Which fish, and how many of each: the share of fish 250 mm and longer in the LTRM catches of the Open River reach, 2012-2025 (the nearest
// monitored reach below the Missouri; no survey counts fish inside the Chain of Rocks reach), and their measured lengths (10th-90th
// percentile). How many fish there are in a given volume of river is not documented: the number around the sub is illustrative.
// Models: scans of real specimens (MTSU, CC BY; ffish.asia, CC0) and artist models (Fayer Wildlife 3D, CC BY); where a species has no
// model, a relative's scan stands in, recoloured toward the live fish's description (MDC field guide), and its card says so.
const SPECIES = [
  ["Common carp", 20.3, [0.47, 0.71], "common_carp_anim_cc0", "bottom", null, "", "Brassy olive; scales dark-edged; barbels. Adults prefer deeper pools."],
  ["Smallmouth buffalo", 17.0, [0.41, 0.63], "smallmouth_buffalo", "mid", null, "", "Deep body, long sickle dorsal fin; slate-grey."],
  ["Shortnose gar", 14.9, [0.43, 0.64], "spotted_gar", "upper", 0x8a7a58, "a spotted gar scan (same genus) stands in", "Basks just under the surface; gulps air."],
  ["Channel catfish", 12.5, [0.30, 0.57], "channel_catfish", "bottom", null, "", "Forked tail, barbels; deep water, around snags. The commonest fish in the bottom trawls."],
  ["Black buffalo", 6.7, [0.51, 0.72], "smallmouth_buffalo", "current", 0x5a5f63, "the smallmouth buffalo model, darkened, stands in", "Darker than the other buffalo; in current, below dams."],
  ["Freshwater drum", 5.5, [0.25, 0.41], "yellow_bass", "bottom", 0xb9bec0, "no drum model exists: a yellow bass scan, silvered, stands in", "Silvery, humpbacked; sandy bottoms; drums with its swim bladder."],
  ["Longnose gar", 4.7, [0.40, 0.87], "spotted_gar", "upper", 0x9a8a62, "a spotted gar scan stands in (its snout is shorter)", "Long narrow snout; larger, deeper pools."],
  ["Flathead catfish", 4.0, [0.30, 0.64], "flathead_catfish", "bottom", null, "", "Broad flat head; mottled; solitary, slow water near cover."],
  ["River carpsucker", 2.9, [0.30, 0.49], "black_redhorse", "bottom", 0xc4bfae, "a black redhorse scan (same family), silvered, stands in", "Silvery, deep, sickle dorsal; silty pools."],
  ["Blue catfish", 2.1, [0.30, 0.73], "channel_catfish", "bottom", 0x7f8c9b, "the channel catfish model, blue-grey and unspotted, stands in", "Swift chutes, current, sand and gravel."],
  ["Silver carp", 2.0, [0.55, 0.70], "silver_carp", "mid", null, "", "Invasive (here since about 2000). Schools in open water; adults leap at a boat's motor. 8.8% of large fish just upstream (Pool 26)."],
  ["Gizzard shad", 1.7, [0.20, 0.30], "gizzard_shad", "upper", null, "", "Silvery, deep; schools near the surface and the banks."],
  ["Bigmouth buffalo", 1.2, [0.43, 0.60], "smallmouth_buffalo", "mid", 0x6c6252, "the smallmouth buffalo model, recoloured, stands in", "Schools in midwater or near the bottom."],
  ["White bass", 0.8, [0.25, 0.33], "yellow_bass", "mid", 0xc9cdd2, "a yellow bass scan (same genus), silvered, stands in", "Silvery with dark streaks; firm sand and rock bottoms."],
  ["Goldeye", 0.6, [0.30, 0.40], "goldeye", "upper", null, "", "Large eyes; open water of big rivers; tolerant of turbidity. (Share: rare, under 1%.)"],
  ["Sauger", 0.5, [0.30, 0.40], "sauger", "bottom", null, "", "Dark saddles; swift water; active in low light. (Rare.) Scan of a museum specimen: its colours are faded."],
  ["Shovelnose sturgeon", 0.4, [0.50, 0.70], "lake_sturgeon", "bottom", 0xa88d6c, "a lake sturgeon scan stands in (no shovelnose or pallid model exists)", "Open flowing channels over sand and gravel; 1.7% of samples. The endangered pallid sturgeon's migrations end in this reach (telemetry, Garvey et al. 2009)."],
  ["Paddlefish", 0.2, [0.70, 1.10], "paddlefish", "upper", null, "", "Swims continuously near the surface of big rivers. (Rare: 0.5% of samples.) Scan of a young museum specimen."]];
const FISH_MODELS = {}, FISH = [], NFISH = IS_HEADSET ? 14 : 28, FISH_R = 26;
const fishLoader = typeof GLTFLoader !== "undefined" ? new GLTFLoader.GLTFLoader() : null;
function normalizeModel(name, gltf) { const ax = COR_AXES[name]; gltf.scene.updateMatrixWorld(true); const parts = [];
  let a = V3(...ax.axis); if (name === "paddlefish") a.negate();   // its paddle, not its tail, is the long thin end (checked by eye)
  const c = V3(...ax.center), zA = a.normalize(), xA = V3(0, 1, 0).cross(zA).normalize(), yA = zA.clone().cross(xA), R = new THREE.Matrix4().makeBasis(xA, yA, zA).invert(), S = new THREE.Matrix4().makeScale(1 / ax.len, 1 / ax.len, 1 / ax.len), T = new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z);
  const N = S.multiply(R).multiply(T);
  gltf.scene.traverse(o => { if (o.isMesh) { const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld.clone().premultiply(N)); for (const k of ["skinIndex", "skinWeight"]) if (g.attributes[k]) g.deleteAttribute(k); parts.push([g, o.material]); } });
  return parts; }
// the swimming: a wave down the body, growing toward the tail (head at +z, tail at -z in the normalized model)
function swimMaterial(base, tint) { const m = base.clone(); if (tint) { m.color = new THREE.Color(tint); if (m.map) m.color.multiplyScalar(1.6); } m.side = THREE.DoubleSide; m.userData.u = { uPh: { value: 0 }, uAmp: { value: 0.06 } };
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, m.userData.u); sh.vertexShader = "uniform float uPh, uAmp;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n float tl = clamp(0.5 - position.z, 0.0, 1.0); transformed.x += uAmp * tl * tl * sin(uPh - position.z * 7.0);"); };
  m.customProgramCacheKey = () => "swim"; return m; }
async function loadFishModels() { if (!fishLoader || typeof COR_MODELS === "undefined") return; const need = new Set(SPECIES.map(s => s[3]).concat(["zebra_mussels", "fragile_papershell"]));
  for (const n of need) { if (!COR_MODELS[n]) continue; try { const buf = await (await fetch(COR_MODELS[n])).arrayBuffer(); const g = await new Promise((res, rej) => fishLoader.parse(buf, "", res, rej)); FISH_MODELS[n] = normalizeModel(n, g); } catch (e) { console.log("model " + n + ": " + e); } }
  placeBedLife(); }
const pickSpecies = (() => { const tot = SPECIES.reduce((a, s) => a + s[1], 0); return () => { let r = Math.random() * tot; for (const s of SPECIES) { if ((r -= s[1]) <= 0) return s; } return SPECIES[0]; }; })();
function zoneY(zone, x, z) { const b = bedAt(x, z), w = waterAt(x, z), d = w - b; if (d < 0.6) return null; const f = zone === "bottom" ? 0.05 + Math.random() * 0.15 : zone === "upper" ? 0.7 + Math.random() * 0.25 : zone === "current" ? 0.2 + Math.random() * 0.5 : 0.3 + Math.random() * 0.4; return b + 0.3 + f * (d - 0.6); }
function spawnFish(near) { const sp = pickSpecies(), parts = FISH_MODELS[sp[3]]; if (!parts) return; const school = /Silver carp|Gizzard shad/.test(sp[0]) ? 4 + Math.floor(Math.random() * 7) : 1;
  const a = Math.random() * TAU, r = near ? 6 + Math.random() * (FISH_R - 6) : FISH_R * (0.85 + Math.random() * 0.15), x0 = sub.pos.x + Math.cos(a) * r, z0 = sub.pos.z + Math.sin(a) * r;
  for (let k = 0; k < school && FISH.length < NFISH + 8; k++) { const x = x0 + (Math.random() - 0.5) * 4, z = z0 + (Math.random() - 0.5) * 4, y = zoneY(sp[4], x, z); if (y == null) continue;
    const L = lerpN(sp[2][0], sp[2][1], Math.random()), g = new THREE.Group(); for (const [geo, mat] of parts) { const m = new THREE.Mesh(geo, swimMaterial(mat, sp[5])); m.userData.info = fishInfo(sp, L); g.add(m); }
    g.scale.setScalar(L); g.position.set(x, y, z); scene.add(g); FISH.push({ g, sp, L, ph: Math.random() * TAU, swim: 0.15 + Math.random() * 0.25, wander: Math.random() * TAU, schoolId: school > 1 ? x0 : 0 }); } }
function fishInfo(sp, L) { return [sp[0], `${sp[7]} About ${(L * 100).toFixed(0)} cm long. ${sp[1] >= 1 ? sp[1].toFixed(1) + "% of fish 250 mm and over" : "rare"} in the monitoring catches of the open river below the Missouri (LTRM 2012-2025). ${sp[6] ? "Model: " + sp[6] + "." : ""}`, sp[6] ? "inferred" : "known"]; }
function fishStep(dt, t) { if (!Object.keys(FISH_MODELS).length) return; while (FISH.length < NFISH) { const n = FISH.length; spawnFish(n < NFISH * 0.6 && !fishStep.started); if (FISH.length === n) break; } fishStep.started = true;
  for (let i = FISH.length - 1; i >= 0; i--) { const f = FISH[i], p = f.g.position;
    if (p.distanceTo(sub.pos) > FISH_R + 8) { scene.remove(f.g); FISH.splice(i, 1); continue; }
    // hold against the current, facing upstream, with a slow wander; shy of the sub within 3 m
    f.wander += (Math.random() - 0.5) * dt * 0.8; const up = DOWN.clone().negate(), dir = up.clone().applyAxisAngle(V3(0, 1, 0), Math.sin(f.wander) * 0.6);
    const cur = currentAt(p.x, p.z, p.y).multiplyScalar(0.25), sw = dir.multiplyScalar(f.swim);   // near-bed fish feel a fraction of the mean current
    const away = p.clone().sub(sub.pos); const dS = away.length(); if (dS < 3) sw.addScaledVector(away.normalize(), 0.8 * (3 - dS));
    p.addScaledVector(cur.add(sw), dt); const b = bedAt(p.x, p.z), w = waterAt(p.x, p.z); p.y = clampN(p.y, b + 0.25, w - 0.3);
    f.g.visible = p.distanceTo(sub.pos) < (CLEAR ? 70 : 6); f.g.rotation.y = Math.atan2(dir.x, dir.z); f.ph += dt * (6 + f.swim * 10); for (const m of f.g.children) { m.material.userData.u.uPh.value = f.ph; m.material.userData.u.uAmp.value = 0.05 + f.swim * 0.05; } } }

// ---------- on the bed: zebra mussels on hard surfaces (recorded at the dam and the bridge, 2012); native mussel shells very sparse ----------
// LTRM grabs in the open river found unionid mussels in none of 395; INHS lots from the dam (2012) are shells of pink papershell. Shown:
// clusters of zebra mussels on the dam's rocks and the old piers' bases, and a few papershell shells near the dam (a fragile papershell
// scan stands in for the pink papershell).
const BEDLIFE = [];   // drawn only within sight, like the fish
function placeBedLife() { const zm = FISH_MODELS.zebra_mussels, ps = FISH_MODELS.fragile_papershell; let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const addAt = (parts, x, z, size, yOff, info) => { if (!parts) return; const g = new THREE.Group(); for (const [geo, mat] of parts) { const m = new THREE.Mesh(geo, mat); m.userData.info = info; g.add(m); } g.scale.setScalar(size); g.position.set(x, bedAt(x, z) + yOff, z); g.rotation.y = r() * TAU; WORLD.add(g); BEDLIFE.push(g); };
  const ZI = ["Zebra mussels", "Invasive zebra mussels, established here: specimens from the Chain of Rocks bridge and the first wing dam below the dam (INHS, 2012). They fasten to hard surfaces with byssal threads. Model: a museum scan of a cluster on a stone (Universitat de Valencia, CC BY).", "known"];
  const D = BED.dam; for (let k = 0; k < 30; k++) { const i = Math.floor(r() * (D.length - 1)), f = r(), x = lerpN(D[i][0], D[i + 1][0], f) + (r() - 0.5) * 10, z = lerpN(D[i][1], D[i + 1][1], f) + (r() - 0.5) * 10; addAt(zm, x, z, 0.25 + r() * 0.15, 0.05, ZI); }
  for (const [x, z] of BED.oldPiers) for (let k = 0; k < 4; k++) addAt(zm, x + (r() - 0.5) * 14, z + (r() - 0.5) * 26, 0.25, 0.05, ZI);
  const PI_ = ["Papershell (shell)", "Shells of pink papershell were collected at the Chain of Rocks dam in 2012 (INHS); whether alive or dead is not recorded, and no mussel bed is documented in this reach. Model: a fragile papershell scan (Smithsonian/atolin) stands in.", "inferred"];
  for (let k = 0; k < 8; k++) { const x = BED.rapids[0] + (r() - 0.5) * 200, z = BED.rapids[1] - 60 + (r() - 0.5) * 80; addAt(ps, x, z, 0.1, 0.02, PI_); } }
mergeStatics(); loadFishModels();
let hudT = 0; function worldStep(dt) { surfaceForMonth(); fishStep(dt); const lr = CLEAR ? 60 : 6; for (const g of BEDLIFE) g.visible = g.position.distanceTo(sub.pos) < lr; if ((hudT -= dt) <= 0) { hudT = 0.25; fishHUD(); } audioStep(); }

// ---------- one mesh per material for everything built above (hundreds of draw calls down to a few) ----------
function mergeStatics() { WORLD.updateMatrixWorld(true); const by = new Map(); WORLD.traverse(o => { if (o.isMesh && !o.userData.info) { const L = by.get(o.material) || []; L.push(o); by.set(o.material, L); } });
  for (const [mat, L] of by) { const geos = L.map(o => { let g = o.geometry.clone().applyMatrix4(o.matrixWorld); if (g.index) g = g.toNonIndexed(); for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; });
    const m = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(geos), mat); scene.add(m); for (const o of L) o.removeFromParent(); } }

// ---------- going to the landmarks (keys 1-6; on a headset, the right grip) ----------
const GOTO = [["The new I-270 bridges", () => [START.x, START.z], () => [START.x + DOWN.x * 20, START.z + DOWN.z * 20]],
  ["Intake Tower 2 (1915)", () => [BED.towers[1][0] - DOWN.x * 30, BED.towers[1][1] - DOWN.z * 30], () => BED.towers[1]],
  ["Intake Tower 1 and Homer Dike", () => [BED.towers[0][0] - DOWN.x * 25 + 8, BED.towers[0][1] - DOWN.z * 25], () => BED.towers[0]],
  ["The Old Chain of Rocks Bridge", () => [BED.oldPiers[4][0] - DOWN.x * 30, BED.oldPiers[4][1] - DOWN.z * 30], () => BED.oldPiers[4]],
  ["The low-water dam", () => { const d = BED.dam[1]; return [d[0] + 60 - DOWN.x * 40, d[1] - DOWN.z * 40]; }, () => [BED.dam[1][0] + 60, BED.dam[1][1]]],
  ["The rapids below the dam", () => [BED.rapids[0] + DOWN.x * 40, BED.rapids[1] + DOWN.z * 40], () => BED.rapids]];
let GOTO_I = 0, GOTO_MSG = "", GOTO_T = 0;
function gotoPlace(i) { GOTO_I = i; const [n, at, look] = GOTO[i], [x, z] = at(), [lx, lz] = look(), b = bedAt(x, z), w = waterAt(x, z);
  sub.pos.set(x, Math.max(b + 1.6, Math.min(w - 2.5, b + (w - b) * 0.5)), z); sub.vel.set(0, 0, 0); sub.yaw = Math.atan2(-(lx - x), -(lz - z)); for (const f of FISH) scene.remove(f.g); FISH.length = 0; fishStep.started = false; GOTO_MSG = "Went to: " + n; GOTO_T = 4; }

// ---------- which fish is that: a label beside each fish you could actually see (in the murk, within arm's reach of the lamps) ----------
const ID_LABELS = [0, 1, 2].map(() => { const c = document.createElement("canvas"); c.width = 640; c.height = 150; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, toneMapped: false, sizeAttenuation: false, fog: false })); s.scale.set(0.32, 0.075, 1); s.center.set(0.03, 0.15); s.renderOrder = 95; s.visible = false; scene.add(s); s.userData = { c, t, key: "" }; return s; });
let IN_VIEW = [];
function fishHUD() { const cam = camera.getWorldPosition(V3()), fw = V3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())), range = CLEAR ? 25 : Math.max(0.6, secchiAt(sub.pos.x) * 2) + (sub.lights ? 0.8 : 0);
  const seen = FISH.map(f => ({ f, d: f.g.position.distanceTo(cam) })).filter(q => q.d < range && q.f.g.position.clone().sub(cam).normalize().dot(fw) > 0.55).sort((a, b) => a.d - b.d).slice(0, 3);
  IN_VIEW = seen.map(q => `${q.f.sp[0]} (${Math.round(q.f.L * 100)} cm)`);
  ID_LABELS.forEach((s, i) => { const q = seen[i]; s.visible = !!q; if (!q) return; s.position.copy(q.f.g.position).add(V3(0, 0.12 + q.f.L * 0.25, 0)); const key = q.f.sp[0] + q.f.L.toFixed(2); if (s.userData.key === key) return; s.userData.key = key;
    const g = s.userData.c.getContext("2d"); g.clearRect(0, 0, 640, 150); g.strokeStyle = "rgba(0,0,0,.6)"; g.lineWidth = 7; g.beginPath(); g.moveTo(14, 60); g.lineTo(14, 140); g.stroke(); g.strokeStyle = "#f2b24a"; g.lineWidth = 3; g.stroke(); g.fillStyle = "#f2b24a"; g.beginPath(); g.arc(14, 140, 7, 0, TAU); g.fill();
    g.lineJoin = "round"; g.font = "600 46px system-ui,sans-serif"; g.strokeStyle = "rgba(4,8,12,.85)"; g.lineWidth = 10; g.strokeText(q.f.sp[0], 30, 52); g.fillStyle = "#fff"; g.fillText(q.f.sp[0], 30, 52);
    g.font = "32px system-ui,sans-serif"; const sub2 = `${Math.round(q.f.L * 100)} cm${q.f.sp[6] ? " · model: stand-in" : ""}`; g.lineWidth = 8; g.strokeText(sub2, 30, 96); g.fillStyle = "#dde4ea"; g.fillText(sub2, 30, 96); s.userData.t.needsUpdate = true; }); }

// ---------- sound: real recordings (credits on the start screen) ----------
let AC = null; const SND = {};
async function startAudio() { if (AC || typeof COR_SOUNDS === "undefined") return; try { AC = new (window.AudioContext || window.webkitAudioContext)(); const master = AC.createGain(); master.gain.value = 0.9; master.connect(AC.destination);
  for (const [k, url] of Object.entries(COR_SOUNDS)) { const buf = await AC.decodeAudioData(await (await fetch(url)).arrayBuffer()); const src = AC.createBufferSource(), g = AC.createGain(); src.buffer = buf; src.loop = true; g.gain.value = 0; src.connect(g).connect(master); src.start(0, Math.random() * buf.duration); SND[k] = g; } } catch (e) { console.log("audio: " + e); } }
function audioStep() { if (!AC || !SND.hum) return; const under = WATER_Y - camera.getWorldPosition(V3()).y > 0, sp = clampN(sub.vel.length() / (sub.maxV * (sub.boost ? 6 : 1)), 0, 1), t = AC.currentTime, set = (k, v) => SND[k] && SND[k].gain.setTargetAtTime(v, t, 0.3);
  set("river", under ? 0.55 : 0); set("bed", under ? 0.12 : 0); set("surface", under ? 0.04 : 0.5); set("hum", 0.22); set("prop", 0.05 + 0.45 * sp); }
