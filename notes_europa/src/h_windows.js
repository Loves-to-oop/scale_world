// ---------- mixed reality: Europa through the windows of your own room ----------
// A Quest's space setup can mark the room's windows. The page asks for them (WebXR plane detection), and each window becomes an invisible pane that
// writes 2 into the stencil buffer; Europa (its ground, sky, Jupiter, Io, stars) is drawn only where the stencil is 2, so you see it through your
// windows and nowhere else, the way the floor hole shows the shaft. The booth hides them once you step in.
const WIN = { g: new THREE.Group(), map: new Map(), n: 0, asked: false, mat: new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide, stencilWrite: true, stencilRef: 2, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }) };
rig.add(WIN.g);
// the black sky behind Europa (in VR the background is black anyway; through a window the room would show), and ground under where the house stood
{ const sky = new THREE.Mesh(new THREE.SphereGeometry(4500, 24, 12), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide, fog: false })); sky.userData.arOnly = true; EUR.add(sky);
  const pad = new THREE.Mesh(new THREE.CircleGeometry(24, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8a7462 })); pad.position.y = GRADE - 0.08; pad.userData.arOnly = true; EUR.add(pad); }
const EUR_MATS = []; EUR.traverse(o => { if (!o.material) return; o.renderOrder = 3; for (const m of [].concat(o.material)) { if (EUR_MATS.includes(m)) continue; m.stencilWrite = true; m.stencilRef = 2; m.stencilFail = m.stencilZFail = m.stencilZPass = THREE.KeepStencilOp; m.stencilFunc = THREE.AlwaysStencilFunc; EUR_MATS.push(m); } });
let eurStencil = false; function eurThroughWindows(on) { if (on === eurStencil) return; eurStencil = on; for (const m of EUR_MATS) m.stencilFunc = on ? THREE.EqualStencilFunc : THREE.AlwaysStencilFunc; EUR.traverse(o => { if (o.userData.arOnly) o.visible = on; }); }
eurThroughWindows(false);
// planes: [{ id, polygon: [{x, z}], matrix: 16 numbers (pose in the reference space, so in the rig's frame), t: last changed }]
function winSync(planes) { const seen = new Set();
  for (const p of planes) { seen.add(p.id); let m = WIN.map.get(p.id); if (!m) { m = new THREE.Mesh(new THREE.BufferGeometry(), WIN.mat); m.matrixAutoUpdate = false; m.renderOrder = 2; m.frustumCulled = false; WIN.g.add(m); WIN.map.set(p.id, m); m.userData.t = -1; }
    if (m.userData.t !== p.t) { m.userData.t = p.t; const pos = [], idx = [], P = p.polygon; for (const q of P) pos.push(q.x, 0, q.z); for (let i = 1; i < P.length - 1; i++) idx.push(0, i, i + 1); m.geometry.dispose(); m.geometry = new THREE.BufferGeometry(); m.geometry.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); m.geometry.setIndex(idx); }
    m.matrix.fromArray(p.matrix); }
  for (const [id, m] of WIN.map) if (!seen.has(id)) { WIN.g.remove(m); m.geometry.dispose(); WIN.map.delete(id); } WIN.n = WIN.map.size; }
let winIds = new WeakMap(), winNext = 1, winT0 = 0;
function winUpdate() { const xr = renderer.xr.isPresenting, atTop = rig.position.y - HOLE.position.y > -0.5;
  if (arMode && xr) { const f = renderer.xr.getFrame(), ref = renderer.xr.getReferenceSpace(); if (f && f.detectedPlanes && ref) { const L = []; f.detectedPlanes.forEach(pl => { if (!/window/i.test(pl.semanticLabel || "")) return; const pose = f.getPose(pl.planeSpace, ref); if (!pose) return; if (!winIds.has(pl)) winIds.set(pl, winNext++); L.push({ id: winIds.get(pl), polygon: pl.polygon, matrix: pose.transform.matrix, t: pl.lastChangedTime }); }); winSync(L); }
    if (!WIN.asked) { if (!winT0) winT0 = performance.now(); if (performance.now() - winT0 > 4000) { WIN.asked = true; if (!WIN.n) say(f && f.detectedPlanes ? "No windows found in your space setup. To see Europa through them, mark your windows in the headset's Settings > Physical space > Space setup, then start again." : "This browser didn't share your room's layout, so Europa can't show through your windows. The shaft and the ocean work the same.", 9); else say(`Europa is outside your ${WIN.n === 1 ? "window" : WIN.n + " windows"}: look out.`, 5); } } }
  else if (!arMode) { winT0 = 0; WIN.asked = false; if (WIN.n) winSync([]); }
  WIN.g.visible = arMode && atTop; eurThroughWindows(arMode); EUR.visible = arMode ? WIN.n > 0 && atTop : ROOM.visible; }
