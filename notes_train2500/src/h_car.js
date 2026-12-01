// ---------- the train: in VR and on a screen, a modern car you stand in; in mixed reality your own room is the car ----------
// Train coordinates: x across (+ right), z along (- toward the front), y up from the floor.
const TRAIN = new THREE.Group(); scene.add(TRAIN); TRAIN.add(rig);
const CAR = new THREE.Group(); TRAIN.add(CAR); const CAR_L = 20, CAR_W = 2.9, CAR_H = 2.4;
const box = (g, w, h, d, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; };
const IM = { floor: M(0x3a3e44, { roughness: 0.9 }), wall: M(0xe8e6e0, { roughness: 0.6 }), trim: M(0x2a6a8a, { roughness: 0.5 }), seat: M(0x2a3e5a, { roughness: 0.95 }), head: M(0xe0dcd0, { roughness: 0.9 }), metal: M(0xb8bcc2, { metalness: 0.7, roughness: 0.3 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x9ab0b8, transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.3, depthWrite: false }), lamp: new THREE.MeshBasicMaterial({ color: 0xfff4e0, toneMapped: false }), dark: M(0x1a1c20, { roughness: 0.6 }), red: M(0xc8282a, { roughness: 0.5 }) };
{ const L = CAR_L, W = CAR_W, H = CAR_H, wy0 = 0.78, wy1 = 1.92; box(CAR, W, 0.06, L, 0, -0.03, 0, IM.floor);
  for (const sd of [-1, 1]) { box(CAR, 0.08, wy0, L, sd * W / 2, wy0 / 2, 0, IM.wall); box(CAR, 0.08, H - wy1, L, sd * W / 2, (H + wy1) / 2, 0, IM.wall); box(CAR, 0.1, 0.08, L, sd * (W / 2 - 0.05), wy0 - 0.04, 0, IM.trim);
    for (let p = -L / 2; p <= L / 2 + 0.01; p += 2.2) box(CAR, 0.12, wy1 - wy0, 0.22, sd * W / 2, (wy0 + wy1) / 2, p, IM.wall); box(CAR, 0.02, wy1 - wy0, L, sd * W / 2, (wy0 + wy1) / 2, 0, IM.glass);
    box(CAR, 0.42, 0.04, L - 2, sd * (W / 2 - 0.25), 1.98, 0, IM.metal); box(CAR, 0.03, 0.12, L - 2, sd * (W / 2 - 0.45), 2.02, 0, IM.metal); }   // luggage racks
  box(CAR, W, 0.06, L, 0, H, 0, IM.wall); for (const sd of [-0.5, 0.5]) box(CAR, 0.12, 0.03, L - 1, sd, H - 0.04, 0, IM.lamp);
  for (const e of [-1, 1]) { box(CAR, (W - 1.0) / 2, H, 0.08, -(W + 1.0) / 4, H / 2, e * L / 2, IM.wall); box(CAR, (W - 1.0) / 2, H, 0.08, (W + 1.0) / 4, H / 2, e * L / 2, IM.wall); box(CAR, 1.0, H, 0.06, 0, H / 2, e * L / 2 + e * 0.04, IM.dark); }
  for (let r = 0; r < 8; r++) { const z = -L / 2 + 2.2 + r * 2.1; for (const sd of [-1, 1]) for (const k of [0, 1]) { const x = sd * (0.55 + k * 0.5); box(CAR, 0.46, 0.12, 0.48, x, 0.45, z, IM.seat); box(CAR, 0.46, 0.7, 0.1, x, 0.85, z + 0.26, IM.seat); box(CAR, 0.3, 0.12, 0.08, x, 1.25, z + 0.27, IM.head); } } }
const VR_WALK = [-0.3, 0.3, -CAR_L / 2 + 0.4, CAR_L / 2 - 0.4];
// ---------- displays: the next-station sign, the route map, the clock ----------
const SIGNC = document.createElement("canvas"); SIGNC.width = 1024; SIGNC.height = 192; const signT = new THREE.CanvasTexture(SIGNC); signT.colorSpace = THREE.SRGBColorSpace;
const MAPC = document.createElement("canvas"); MAPC.width = 1024; MAPC.height = 640; const mapT = new THREE.CanvasTexture(MAPC); mapT.colorSpace = THREE.SRGBColorSpace;
const signMat = new THREE.MeshBasicMaterial({ map: signT, toneMapped: false }), mapMat = new THREE.MeshBasicMaterial({ map: mapT, toneMapped: false });   // (facing into the room)
const mkSign = () => { const g = new THREE.Group(); box(g, 1.06, 0.22, 0.05, 0, 0, -0.02, IM.dark); const p = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.1875), signMat); p.position.z = 0.006; g.add(p); return g; };
const mkMap = () => { const g = new THREE.Group(); box(g, 1.02, 0.66, 0.04, 0, 0, -0.02, IM.dark); const p = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.6), mapMat); p.position.z = 0.005; g.add(p); return g; };
for (const e of [-1, 1]) { const s = mkSign(); s.position.set(0, 2.18, e * (CAR_L / 2 - 0.08)); s.rotation.y = e > 0 ? Math.PI : 0; CAR.add(s); const m = mkMap(); m.position.set(-0.95, 1.45, e * (CAR_L / 2 - 0.08)); m.rotation.y = e > 0 ? Math.PI : 0; CAR.add(m); }
// ---------- mixed reality: your room is the car ----------
// The headset's space setup gives the room's walls, door and windows (WebXR plane detection). The train runs along the room's longest wall; each
// window you marked becomes a train window (an invisible pane writing 2 into the stencil buffer, the world drawn only where the stencil is 2); if
// none are marked, two windows are added to each long wall. Train fittings go on the walls only, nowhere you might sit or lean.
const ROOM = { g: new THREE.Group(), wins: new Map(), fit: null, yaw: 0, have: false, asked: false, t0: 0, virtual: false, planes: [] }; rig.add(ROOM.g);
const WIN_MAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide, stencilWrite: true, stencilRef: 2, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
const FRAME_M = new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.5, metalness: 0.3, side: THREE.DoubleSide }), PANE_M = new THREE.MeshStandardMaterial({ color: 0x000000, transparent: true, opacity: 0.1, roughness: 0.04, metalness: 0.4, depthWrite: false, side: THREE.DoubleSide });
// a window with a train window's frame: a dark rubber-and-aluminium surround with rounded corners, the glass catching the light
function trainWindow(W, D) { const g = new THREE.Group(), r = Math.min(0.12, W / 5, D / 5), s = new THREE.Shape(), hw = W / 2, hd = D / 2;
  s.moveTo(-hw + r, -hd); s.lineTo(hw - r, -hd); s.quadraticCurveTo(hw, -hd, hw, -hd + r); s.lineTo(hw, hd - r); s.quadraticCurveTo(hw, hd, hw - r, hd); s.lineTo(-hw + r, hd); s.quadraticCurveTo(-hw, hd, -hw, hd - r); s.lineTo(-hw, -hd + r); s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  const pane = new THREE.Mesh(new THREE.ShapeGeometry(s, 6).rotateX(-Math.PI / 2), WIN_MAT); pane.renderOrder = 2; g.add(pane); const gl = new THREE.Mesh(new THREE.ShapeGeometry(s, 6).rotateX(-Math.PI / 2), PANE_M); gl.renderOrder = 6; g.add(gl);
  const fr = new THREE.Shape(); fr.moveTo(-hw - 0.07, -hd - 0.07); fr.lineTo(hw + 0.07, -hd - 0.07); fr.lineTo(hw + 0.07, hd + 0.07); fr.lineTo(-hw - 0.07, hd + 0.07); fr.lineTo(-hw - 0.07, -hd - 0.07); fr.holes.push(new THREE.Path(s.getPoints(8)));
  const fm = new THREE.Mesh(new THREE.ExtrudeGeometry(fr, { depth: 0.05, bevelEnabled: false, curveSegments: 6 }).rotateX(-Math.PI / 2).translate(0, 0.025, 0), FRAME_M); g.add(fm); g.traverse(o => { o.frustumCulled = false; }); return g; }
// planes: [{ id, label, polygon, matrix, t }] in the rig's frame
function roomSync(planes) { ROOM.planes = planes; const seen = new Set();
  for (const p of planes) { if (!/window/i.test(p.label || "")) continue; seen.add(p.id); let m = ROOM.wins.get(p.id); if (!m || m.userData.t !== p.t) { if (m) ROOM.g.remove(m); const xs = p.polygon.map(q => q.x), zs = p.polygon.map(q => q.z), W = Math.max(...xs) - Math.min(...xs), D = Math.max(...zs) - Math.min(...zs), cx = (Math.max(...xs) + Math.min(...xs)) / 2, cz = (Math.max(...zs) + Math.min(...zs)) / 2;
      m = new THREE.Group(); const w = trainWindow(W, D); w.position.set(cx, 0, cz); m.add(w); m.matrixAutoUpdate = false; m.userData.t = p.t; ROOM.g.add(m); ROOM.wins.set(p.id, m); } m.matrix.fromArray(p.matrix); }
  for (const [id, m] of ROOM.wins) if (!seen.has(id) && !String(id).startsWith("v")) { ROOM.g.remove(m); ROOM.wins.delete(id); }
  const W0 = planes.filter(p => /wall/i.test(p.label || "")), ctr = V3(0, 0, 0); W0.forEach(p => ctr.add(V3(0, 0, 0).applyMatrix4(new THREE.Matrix4().fromArray(p.matrix)))); if (W0.length) ctr.multiplyScalar(1 / W0.length);
  const walls = W0.map(p => { const mm = new THREE.Matrix4().fromArray(p.matrix), pos = V3(0, 0, 0).applyMatrix4(mm), xa = V3(1, 0, 0).transformDirection(mm), za = V3(0, 0, 1).transformDirection(mm), useX = Math.abs(xa.y) < Math.abs(za.y), t = (useX ? xa : za).clone().setY(0).normalize(), vals = p.polygon.map(q => useX ? q.x : q.z), W = Math.max(...vals) - Math.min(...vals);
    let n = V3(0, 1, 0).transformDirection(mm).setY(0).normalize(); if (n.dot(ctr.clone().sub(pos)) < 0) n.negate(); return { W, pos, n, t, m: mm, p, useX }; });
  if (walls.length && !ROOM.fit) { const long = walls.slice().sort((a, b) => b.W - a.W)[0]; ROOM.yaw = Math.PI - Math.atan2(long.t.x, long.t.z); buildFittings(walls, long); }
  if (!ROOM.wins.size && walls.length && !ROOM.virtual) addVirtualWindows(walls); }
function addVirtualWindows(walls) { ROOM.virtual = true; const L = walls.slice().sort((a, b) => b.W - a.W), longD = L[0].t; let k = 0;
  for (const w of L) { if (Math.abs(w.t.dot(longD)) < 0.7 || w.W < 1.6) continue; const n = Math.min(2, Math.floor(w.W / 1.8));
    for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * 1.9, m = new THREE.Group(); m.matrixAutoUpdate = false; const pos = w.pos.clone().addScaledVector(w.t, u), y = 1.35; m.matrix.copy(w.m); m.matrix.setPosition(pos.x, y, pos.z); const win = trainWindow(1.5, 0.95); if (!w.useX) win.rotation.y = Math.PI / 2; m.add(win); ROOM.g.add(m); ROOM.wins.set("v" + k++, m); } if (k >= 4) break; }
  if (!k) addFreeWindows(); }
function addFreeWindows() { ROOM.virtual = true; for (const sd of [-1, 1]) { const m = new THREE.Group(); m.position.set(sd * 1.6, 1.35, 0); m.rotation.set(0, 0, sd * Math.PI / 2); m.add(trainWindow(1.0, 1.6)); ROOM.g.add(m); ROOM.wins.set("v" + (sd > 0 ? "R" : "L"), m); } }
// the fittings, on your walls: a luggage rack with bags along the longest wall, the next-station sign and the route map on an end wall (over the door if there is one), a clock, an emergency handle
function buildFittings(walls, long) { const F = new THREE.Group(); ROOM.g.add(F); ROOM.fit = F; const onWall = (w, u, y, out = 0.04) => { const p = w.pos.clone().addScaledVector(w.t, u).addScaledVector(w.n, out); p.y = y; return p; }, face = (o, w) => { o.lookAt(o.position.clone().add(w.n)); };
  { const len = Math.min(long.W - 0.4, 3.6), rk = new THREE.Group(); rk.position.copy(onWall(long, 0, 1.98, 0.2)); face(rk, long); F.add(rk); box(rk, len, 0.03, 0.36, 0, 0, 0, IM.metal); for (const z of [-0.17, 0.17]) box(rk, len, 0.03, 0.025, 0, 0.06, z, IM.metal); for (let u = -len / 2; u <= len / 2 + 0.01; u += len / 3) box(rk, 0.03, 0.25, 0.03, u, -0.1, -0.17, IM.metal);
    const BAGS = [[0.55, 0.36, 0.24, 0x2a3a5a], [0.45, 0.3, 0.22, 0x8a2a2a], [0.6, 0.38, 0.26, 0x3a3a3a], [0.35, 0.42, 0.2, 0x4a6a3a]]; let u = -len / 2 + 0.4; for (const [w, h, d, c] of BAGS) { if (u + w > len / 2) break; box(rk, w, h, d, u + w / 2, h / 2 + 0.03, 0, M(c, { roughness: 0.7 })); box(rk, 0.16, 0.03, 0.03, u + w / 2, h + 0.05, 0, IM.dark); u += w + 0.15; }
  }
  const door = ROOM.planes.find(p => /door/i.test(p.label || "")), ends = walls.filter(w => Math.abs(w.t.dot(long.t)) < 0.5).sort((a, b) => b.W - a.W), end = ends[0] || walls.find(w => w !== long) || long;
  { const s = mkSign(); if (door) { const mm = new THREE.Matrix4().fromArray(door.matrix), pos = V3(0, 0, 0).applyMatrix4(mm), n = V3(0, 1, 0).transformDirection(mm); s.position.set(pos.x + n.x * 0.06, 2.12, pos.z + n.z * 0.06); s.lookAt(s.position.clone().add(n)); } else { s.position.copy(onWall(end, 0, 2.05, 0.06)); face(s, end); } F.add(s); }
  { const m = mkMap(); m.position.copy(onWall(end, end.W > 1.6 ? -0.6 : 0, 1.45, 0.05)); face(m, end); F.add(m); }
  { const h = new THREE.Group(); h.position.copy(onWall(long, long.W / 2 - 0.35, 1.7, 0.05)); face(h, long); box(h, 0.14, 0.22, 0.04, 0, 0, 0, IM.red); box(h, 0.08, 0.03, 0.06, 0, -0.06, 0.04, IM.metal); F.add(h); }
  F.traverse(o => o.frustumCulled = false); }
// read the room's planes from the headset each frame (if it shares them)
let planeIds = new WeakMap(), planeNext = 1;
function roomUpdate() { const xr = renderer.xr.isPresenting; if (!(arMode && xr)) return; const f = renderer.xr.getFrame(), ref = renderer.xr.getReferenceSpace(); if (f && f.detectedPlanes && ref) { const L = []; f.detectedPlanes.forEach(pl => { const pose = f.getPose(pl.planeSpace, ref); if (!pose) return; if (!planeIds.has(pl)) planeIds.set(pl, planeNext++); L.push({ id: planeIds.get(pl), label: pl.semanticLabel || "", polygon: pl.polygon, matrix: pose.transform.matrix, t: pl.lastChangedTime }); }); if (L.length) roomSync(L); }
  if (!ROOM.asked) { if (!ROOM.t0) ROOM.t0 = performance.now(); if (performance.now() - ROOM.t0 > 4500) { ROOM.asked = true; if (!ROOM.wins.size) { addFreeWindows(); say("No room layout from the headset, so two train windows have been added beside you. To use your own windows, mark them in Settings > Physical space > Space setup.", 9); } else say(ROOM.virtual ? "No windows were marked in your space setup, so train windows have been added to your long walls." : `Your ${ROOM.wins.size === 1 ? "window is" : ROOM.wins.size + " windows are"} the train's windows: look out.`, 7); } } }
// the world outside drawn only through the windows in mixed reality: every material in the world gets a stencil test
const WMATS = new Set(); let worldStencil = null;
function worldMats(obj) { obj.traverse(o => { if (!o.material) return; for (const m of [].concat(o.material)) { if (WMATS.has(m)) continue; WMATS.add(m); m.stencilWrite = true; m.stencilRef = 2; m.stencilFail = m.stencilZFail = m.stencilZPass = THREE.KeepStencilOp; m.stencilFunc = worldStencil ? THREE.EqualStencilFunc : THREE.AlwaysStencilFunc; } if (o.isMesh || o.isPoints || o.isSprite) o.renderOrder = Math.max(o.renderOrder, o === sky ? -1 : 3); }); }
function setWorldStencil(on) { if (on === worldStencil) return; worldStencil = on; for (const m of WMATS) m.stencilFunc = on ? THREE.EqualStencilFunc : THREE.AlwaysStencilFunc; }
