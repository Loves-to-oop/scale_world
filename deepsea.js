// deepsea.js -- DEEPSEA CHALLENGER, the submersible James Cameron took alone to the bottom of the Challenger Deep on 26 March 2012, floating
// upright in a hole in your floor onto the open ocean over the Deep (mixed reality). Ride the lift beside it down through the water to the
// pilot sphere's open hatch and climb in; the hatch shuts behind you. Tell the surface you are ready, the divers let go, and it sinks out of
// your room and falls by its own weight 10.9 km to the bottom, as it did: you trim with steel shot, drive with the thrusters, light the floor,
// and drop the ascent weights to rise back into your room and climb out. Built into deepsea.html by build.py. Everything about the sub and the dive comes from
// deepsea_data/DOSSIER.md; where a size or position was not published it is an estimate, and the notes say so.
const IS_HEADSET = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, stencil: true }); renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(Math.min(devicePixelRatio, IS_HEADSET ? 1 : 2)); renderer.setSize(innerWidth, innerHeight); renderer.localClippingEnabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.xr.enabled = true; document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.01, 2000), rig = new THREE.Group(); rig.add(camera); scene.add(rig); camera.position.set(0, 1.6, 0);
addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clampN = THREE.MathUtils.clamp, lerpN = THREE.MathUtils.lerp, UP = V3(0, 1, 0);
const mulberry = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, ...o });
function texOf(draw, w = 256, h = 256, rep = true) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const BG = new THREE.Color(0x1b2228); scene.background = BG;
const HEMI = new THREE.HemisphereLight(0xdfe8f0, 0x4a4436, 1.5), SUNL = new THREE.DirectionalLight(0xfff4e0, 1.4); SUNL.position.set(3, 8, 4); scene.add(HEMI, SUNL);

// ---------- the sub ----------
// Local frame: y along the sub (it works upright), 0 at the bottom of the lower pod, 7.3 m at the top [C]; +z is its front, the face with the
// LED panel and the hatch [C: panel on the "front face"; hatch on the front: inferred]. The main body is a foam "beam" with a teardrop
// section, round in front, the tail cut off flat [C]; its width (~1.4 m) and front-to-back depth (~2.2 m) were never published [estimates].
// The pilot sphere (1.09 m inside, 1.22 m outside, 6.4 cm steel) hangs under the beam, which fits over it "like a top hat"; the science pod
// and the drop weights are under the sphere [C].
const GREEN = 0x6abb3a, SUBP = { len: 7.3, sphC: V3(0, 1.35, 0.42), sphR: 0.61, sphRi: 0.545, beamY0: 1.62, beamY1: 6.95 };
const SUBMATS = [];   // every material of the sub (so the room can clip it at your walls and floor)
const SM = (c, o) => { const m = M(c, o); SUBMATS.push(m); return m; };
const SUB = new THREE.Group(); const SUBX = new THREE.Group(), INSIDE = new THREE.Group(); SUB.add(SUBX, INSIDE);   // SUBX: outside; INSIDE: the pilot sphere's interior
function teardrop(n = 40) { const P = [], c = 0.4, r = 0.7, a0 = -25 * Math.PI / 180, a1 = Math.PI - a0, k = Math.round(n * 0.75);
  for (let i = 0; i <= k; i++) { const a = a0 + (a1 - a0) * i / k; P.push([Math.cos(a) * r, c + Math.sin(a) * r]); }
  const m = n - k; for (let i = 1; i < m; i++) { const u = i / m, A = [-0.25, -1.1], B = [0.25, -1.1], s = P[k], e = P[0];
    if (u < 0.4) { const v = u / 0.4; P.push([s[0] + (A[0] - s[0]) * v, s[1] + (A[1] - s[1]) * v]); } else if (u < 0.6) { const v = (u - 0.4) / 0.2; P.push([A[0] + (B[0] - A[0]) * v, -1.1]); } else { const v = (u - 0.6) / 0.4; P.push([B[0] + (e[0] - B[0]) * v, B[1] + (e[1] - B[1]) * v]); } }
  return P; }
{ const T = teardrop(48), N = T.length, ys = []; for (let y = SUBP.beamY0; y <= SUBP.beamY1 + 1e-6; y += 0.1) ys.push(y);
  const top = SUBP.beamY1, round = 0.95, sOf = y => y > top - round ? Math.sqrt(Math.max(0.0025, 1 - ((y - (top - round)) / round) ** 2)) : 1;
  const pos = [], idx = []; for (const y of ys) { const s = sOf(y); for (const [x, z] of T) pos.push(x * s, y, z * s); }
  for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N, c2 = (j + 1) * N + i, d = (j + 1) * N + (i + 1) % N; idx.push(a, c2, b, b, c2, d); }
  const cap = pos.length / 3; pos.push(0, top + 0.02, -0.0); for (let i = 0; i < N; i++) idx.push((ys.length - 1) * N + i, cap, (ys.length - 1) * N + (i + 1) % N);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const beam = new THREE.Mesh(g, SM(GREEN, { roughness: 0.55, side: THREE.DoubleSide })); beam.userData.info = ["The foam beam", "The largest part of the sub and most of its volume: slabs of Isofloat syntactic foam (glass microspheres and fibres in epoxy), machined and glued into a layered beam with no steel frame, under a composite skin, bright green. Its section is a teardrop, round in front and cut off flat behind; at the bottom of the Challenger Deep it shrank about 6 cm. Its width and depth were not published: about 1.4 by 2.2 m here (estimates)."]; SUBX.add(beam); }
// the pilot sphere, the hatch on its front (lower front: the viewport in it is "just below the pilot's knees"), the straps it hangs from
const HATCH_DIR = V3(0, -Math.sin(0.35), Math.cos(0.35)).normalize();
{ const hg = new THREE.SphereGeometry(SUBP.sphR, 40, 28, 0, Math.PI * 2, Math.asin(0.215 / SUBP.sphR), Math.PI - Math.asin(0.215 / SUBP.sphR)); hg.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), HATCH_DIR));   // open under the hatch
  const sph = new THREE.Mesh(hg, SM(0x7d8286, { metalness: 0.55, roughness: 0.45, side: THREE.DoubleSide })); sph.position.copy(SUBP.sphC); SUBX.userData.sphere = sph;
  sph.userData.info = ["The pilot sphere", "Forged steel 6.4 cm thick, 1.09 m across inside (1.22 m outside), tested to 1,138 bar. Cameron, 1.9 m tall, rode in it with his knees bent for the whole dive. It hangs from the foam beam on polyester straps."]; SUBX.add(sph);
  for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.TorusGeometry(SUBP.sphR + 0.012, 0.018, 6, 40, Math.PI * 1.1), SM(0x2a2a2a, { roughness: 0.9 })); st.position.copy(SUBP.sphC); st.rotation.set(0, Math.PI / 2, Math.PI * 0.95); st.position.x += s * 0.36; st.scale.set(1, 0.82, 0.82); SUBX.add(st); } }
const HATCH = new THREE.Group(); { const p = SUBP.sphC.clone().addScaledVector(HATCH_DIR, SUBP.sphR); HATCH.position.copy(p); HATCH.quaternion.setFromUnitVectors(V3(0, 0, 1), HATCH_DIR); SUBX.add(HATCH);
  const lid = new THREE.Group(); lid.name = "hatchlid"; HATCH.add(lid); HATCH.userData.lid = lid;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.25, 0.12, 32).rotateX(Math.PI / 2), SM(0x8a8f93, { metalness: 0.5, roughness: 0.4 })); disc.position.z = 0.03; lid.add(disc);
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, b = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 6).rotateX(Math.PI / 2), SM(0x55585c, { metalness: 0.7 })); b.position.set(Math.cos(a) * 0.205, Math.sin(a) * 0.205, 0.1); lid.add(b); }
  const port = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.045, 0.13, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x223040, metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.6 })); port.position.z = 0.035; lid.add(port); SUBMATS.push(port.material);
  disc.userData.info = port.userData.info = ["The hatch and viewport", "The hatch is 46 cm across, weighs 195 kg and was bolted shut. The only window is in it: a cone of acrylic about fist-sized on the inside, much bigger outside, curved to cancel water's magnification; it sits just below the pilot's knees, so Cameron mostly watched a screen fed by a camera on it (his 'virtual viewport'). The hatch's place on the front of the sphere is inferred."];
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.03, 8, 32), SM(0x6f7377, { metalness: 0.6 })); HATCH.add(ring);
}
// the davit and hand winch that lift the hatch (C), holding it open
const DAVIT = new THREE.Group(); { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.7, 8), SM(0xc8c8c0, { metalness: 0.4 })); p.position.set(0, 0.35, 0); DAVIT.add(p);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 8).rotateZ(Math.PI / 2), SM(0xc8c8c0, { metalness: 0.4 })); arm.position.set(0, 0.7, 0); arm.rotation.y = Math.PI / 2; arm.position.z = 0.2; DAVIT.add(arm);
  const w = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 12).rotateZ(Math.PI / 2), SM(0x9a2a24)); w.position.set(0.06, 0.25, 0); DAVIT.add(w);
  DAVIT.position.set(0, 0.18, -0.2); DAVIT.visible = false; HATCH.add(DAVIT);   /* (a deck tool: not shown here, where the hatch swings open on a hinge) */ DAVIT.userData.info = ["The davit and hand winch", "The 195 kg hatch was opened with a small davit and a hand winch, on deck."]; }
const WEIGHTS = [];
// the lower (science) pod, its hydraulic door, and the two main ballast weights on either side, black, held by electromagnets
{ const pod = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.72, 1.3), SM(GREEN, { roughness: 0.55 })); pod.position.set(0, 0.4, 0.1); pod.userData.info = ["The science pod", "Under the sphere: a bay with a hydraulic 'science door', a manipulator arm (it wore a Rolex) on an extension rail, a 'biobox' sample drawer, push cores, a suction 'slurp gun', a CTD sensor, and the hopper of steel shot used to trim the sub. Its size was not published."]; SUBX.add(pod);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.03), SM(0x9da3a6, { metalness: 0.3 })); door.position.set(0, 0.42, 0.765); SUBX.add(door);
  for (const s of [-1, 1]) { const wt = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.8), SM(0x161616, { roughness: 0.6, metalness: 0.3 })); wt.position.set(s * 0.55, 0.38, 0.05); wt.userData.info = ["An ascent weight", "Steel plates on either side, held by electromagnets, about 500 kg of ballast in all with the steel shot. Dropping them (Cameron's red switch) starts the ascent; they also drop by themselves if the power fails, on an acoustic command from the surface, or when a timed wire corrodes through."]; SUBX.add(wt); WEIGHTS.push(wt);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.7, 0.04), SM(0x3a3a3a, { metalness: 0.6 })); rail.position.set(s * 0.61, 0.42, 0.42); SUBX.add(rail); } }
// the LED panel on the front face (a fixed panel about 2.2 m tall: sources give 2.0 to 2.5 m; the number of LEDs is not published)
const LEDTEX = texOf((g, w, h) => { g.fillStyle = "#1c1f22"; g.fillRect(0, 0, w, h); for (let y = 6; y < h; y += 16) for (let x = 6; x < w; x += 16) { g.fillStyle = "#e8eef2"; g.fillRect(x, y, 9, 9); } }, 64, 512, false);
const LEDM = SM(0xffffff, { map: LEDTEX, emissive: 0xffffff, emissiveMap: LEDTEX, emissiveIntensity: 0, roughness: 0.3 });
{ const p = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.2, 0.06), LEDM); p.position.set(0, 4.4, 1.115); p.userData.info = ["The LED panel", "A tower of Ron Allum's pressure-balanced, oil-filled LED housings on the front face, about 2 to 2.5 m tall (sources differ), lighting the water up to about 30 m ahead."]; SUBX.add(p); }
// two hydraulic booms worked from inside: a 2 m camera boom with the 3-D pair at its end, and a 1,000 W spotlight boom (hinges not published)
const BOOMS = []; for (const [s, len, kind] of [[-1, 2.0, "cam"], [1, 1.3, "spot"]]) { const b = new THREE.Group(); b.position.set(s * 0.5, 2.15, 0.95); SUBX.add(b);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, len, 8), SM(0xb8bcc0, { metalness: 0.5 })); arm.position.y = len / 2; b.add(arm);
  const head = kind === "cam" ? new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.08), SM(0x606468, { metalness: 0.6 })) : new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.12, 12), SM(0xd8d8d0, { emissive: 0xffffff, emissiveIntensity: 0 })); head.position.y = len; b.add(head);
  b.userData = { kind, len, head, out: 0, info: kind === "cam" ? ["The camera boom", "A 2 m hydraulic boom carrying a pair of HD cameras for 3-D, on a pan-tilt."] : ["The spotlight boom", "A hydraulic boom carrying a 1,000 W spotlight, on a pan-tilt."] }; arm.userData.info = head.userData.info = b.userData.info; BOOMS.push(b); }
// twelve ducted thrusters, six horizontal and (inferred) six vertical, on the port and starboard sides; their exact places are not published
const THRUSTERS = []; { const duct = new THREE.TorusGeometry(0.13, 0.03, 8, 20), hub = new THREE.CylinderGeometry(0.04, 0.04, 0.16, 8);
  for (const s of [-1, 1]) for (const [y, vert] of [[2.4, false], [3.3, true], [4.5, false], [5.3, true], [6.1, false], [6.5, true]]) {
    const g = new THREE.Group(); g.position.set(s * (vert ? 0.86 : 0.83), y, vert ? -0.35 : 0.2); const d = new THREE.Mesh(duct, SM(0x2b2d30, { metalness: 0.4 })), h = new THREE.Mesh(hub, SM(0x8a8e92, { metalness: 0.5 }));
    if (vert) { d.rotation.x = Math.PI / 2; } else { h.rotation.x = Math.PI / 2; } g.add(d, h); const br = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.05), SM(0x3a3a3a)); br.position.x = -s * 0.13; g.add(br);
    g.userData.info = d.userData.info = ["A thruster", "One of 12 ducted thrusters (propellers from motor-yacht bow thrusters, driven by oil-filled, pressure-compensated motors): six push it along, the rest up and down. On the dive Cameron lost all those on the starboard side. Their exact places are not published."]; g.userData.side = s; g.userData.vert = vert; SUBX.add(g); THRUSTERS.push(g); } }
// batteries in oil-filled boxes behind clear panels on the sides (about 70 packs, more than 1,000 cells)
{ const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.17, 0.26), SM(0x2c3034, { roughness: 0.6 }), 64), m4 = new THREE.Matrix4(); let n = 0;
  for (const s of [-1, 1]) for (let r = 0; r < 16; r++) for (let c = 0; c < 2; c++) m4.makeTranslation(s * 0.68, 2.35 + r * 0.21, -0.08 + c * 0.32), im.setMatrixAt(n++, m4);
  im.userData.info = ["The batteries", "About 70 bread-loaf-size lithium-polymer packs in oil-filled plastic boxes, behind clear panels on the sides of the foam."]; SUBX.add(im);
  for (const s of [-1, 1]) { const pan = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 3.5), SM(0xbfd8e0, { transparent: true, opacity: 0.25, roughness: 0.1, side: THREE.DoubleSide })); pan.position.set(s * 0.705, 3.95, 0.08); pan.rotation.y = s * Math.PI / 2; SUBX.add(pan); } }
// two small stabilising fins (they exist and set it on a spiral as it rises; where they were is not published)
for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.5, 0.32), SM(GREEN)); f.position.set(s * 0.3, 6.0, -1.22); f.userData.info = ["A stabilising fin", "Two fins added late to steady the sub's spin; on the way up they set it on a spiral path. Where they were mounted is not published: a guess."]; SUBX.add(f); }
// the top: GPS beacons in glass spheres, the strobe and LED beacons, the VHF antenna, the acoustic modems, the lifting point
{ const T = SUBP.beamY1; for (const s of [-1, 1]) { const gl = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), SM(0xd0e8f0, { transparent: true, opacity: 0.45, roughness: 0.05 })); gl.position.set(s * 0.15, T - 0.02, 0.15); SUBX.add(gl); }
  const strobe = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.12, 10), SM(0xf4f4f0, { emissive: 0xffffff, emissiveIntensity: 0 })); strobe.position.set(0, T + 0.06, -0.15); SUBX.add(strobe); SUBX.userData.strobe = strobe;
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.01, 1.0, 5), SM(0x222222)); ant.position.set(0.05, T + 0.5, -0.3); SUBX.add(ant);
  for (const s of [-1, 1]) { const mo = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 10), SM(0x9aa0a4, { metalness: 0.6 })); mo.position.set(s * 0.32, T - 0.2, -0.45); SUBX.add(mo); }
  const lift = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 6, 16), SM(0x8a8a8a, { metalness: 0.7 })); lift.position.set(0, T + 0.08, 0.05); SUBX.add(lift);
  SUBX.children.slice(-7).forEach(m => m.userData.info = ["The top of the sub", "The 'upper pod': two GPS beacons in glass spheres, a radio direction finder, a VHF radio and antenna, LED beacons and a strobe that comes on 9 m below the surface on the way up, two acoustic modems (L-3 Nautronix GPM 300) and the lifting point the crane hook goes on."]); }

// ---------- inside the sphere (1.09 m across): the seat, the screens in front of his face, the switches on his left, scrubbers and oxygen on his right ----------
const C0 = SUBP.sphC, HEAD = C0.clone().add(V3(0, 0.13, -0.15));   // the pilot's eyes, sitting with his knees bent, looking at the screens ahead
const IB = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, ...o });   // the inside is lit only by its own lamps and screens (not by the floodlights outside)
{ const pad = texOf((g, w, h) => { g.fillStyle = "#4e5357"; g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(20,22,24,0.6)"; g.lineWidth = 2; for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "rgba(255,255,255,0.12)"); gr.addColorStop(1, "rgba(0,0,0,0.35)"); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  pad.repeat.set(4, 2); const shell = new THREE.Mesh(new THREE.SphereGeometry(SUBP.sphRi, 40, 28), IB(0xffffff, { map: pad, side: THREE.BackSide })); shell.position.copy(C0); INSIDE.add(shell);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.36), IB(0x2c2f33)); seat.position.copy(C0).add(V3(0, -0.36, -0.2)); INSIDE.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.4, 0.06), IB(0x34383c)); back.position.copy(C0).add(V3(0, -0.12, -0.42)); back.rotation.x = 0.25; INSIDE.add(back);
  for (const s of [-1, 1]) { const can = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.28, 14), IB(s > 0 ? 0xcfd3d6 : 0x2e6b3a)); can.position.copy(C0).add(V3(-0.36, -0.1 + s * 0.05, -0.08 + s * 0.13)); can.rotation.z = -0.35; INSIDE.add(can); }
  const o2 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.34, 12), IB(0xe8e8e8)); o2.position.copy(C0).add(V3(-0.32, -0.25, 0.12)); o2.rotation.x = 0.5; INSIDE.add(o2);
  const ext = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 10), IB(0xb02020)); ext.position.copy(C0).add(V3(0.3, -0.33, -0.15)); INSIDE.add(ext);
  const bar = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.012, 6, 16, Math.PI), IB(0xc0c0c0)); bar.position.copy(C0).add(V3(0, 0.42, 0.0)); bar.rotation.x = -0.2; INSIDE.add(bar);
  for (let k = 0; k < 7; k++) { const j = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.07, 8), IB(0x1a1a1a)); const a = -0.9 + k * 0.3; j.position.copy(C0).add(V3(Math.sin(a) * 0.3, -0.2 + (k % 2) * 0.03, 0.12 + Math.cos(a) * 0.08)); INSIDE.add(j); } }
const INLIGHT = new THREE.PointLight(0xfff0dc, 0.6, 2); INLIGHT.position.copy(C0).add(V3(0, 0.3, 0)); SUB.add(INLIGHT);
// screens: the virtual viewport (a camera on the viewport, the Red Epic), the touch screen of systems, the switch panel on his left
const VRT = new THREE.WebGLRenderTarget(IS_HEADSET ? 512 : 768, IS_HEADSET ? 320 : 480); VRT.texture.colorSpace = THREE.SRGBColorSpace;
const VIEWSCR = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.16), IB(0xffffff, { map: VRT.texture })); VIEWSCR.position.copy(HEAD).add(V3(0, -0.03, 0.29)); VIEWSCR.lookAt(HEAD); INSIDE.add(VIEWSCR);
VIEWSCR.userData.info = ["The virtual viewport", "A high-definition screen inches from Cameron's face showing the view from a camera (a Red Epic) on the viewport, which was below his knees. Here it shows what that camera sees."];
const PORTIN = new THREE.Mesh(new THREE.CircleGeometry(0.045, 24), IB(0xffffff, { map: VRT.texture })); { const p = C0.clone().addScaledVector(HATCH_DIR, SUBP.sphRi - 0.01); PORTIN.position.copy(p); PORTIN.lookAt(C0); INSIDE.add(PORTIN); }
function canvasPanel(w, h, pw, ph) { const c = document.createElement("canvas"); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const me = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), IB(0xffffff, { map: t, toneMapped: false })); return { c, t, me, btn: [] }; }
const SYSP = canvasPanel(640, 420, 0.21, 0.138); SYSP.me.position.copy(HEAD).add(V3(-0.2, -0.07, 0.24)); SYSP.me.lookAt(HEAD); INSIDE.add(SYSP.me);
const DASH = canvasPanel(720, 560, 0.27, 0.21); DASH.me.position.copy(HEAD).add(V3(0.27, -0.16, 0.17)); DASH.me.lookAt(HEAD); INSIDE.add(DASH.me);   // on his left
SYSP.me.userData.info = ["The touch screen", "A colour touch screen beside the viewport screen showed the batteries, oxygen and other systems; smaller screens showed the other cameras, the sonar and data."];
const OVH = []; for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.08), IB(0x10161a)); m.position.copy(HEAD).add(V3(s * 0.1, 0.12, 0.2)); m.lookAt(HEAD); INSIDE.add(m); OVH.push(m); }
SUB.add(INSIDE);

// ---------- your room: a hole in your floor onto the open ocean over the Challenger Deep, the sub floating upright in it, a lift down to its hatch ----------
// The sub floats upright with only its top out of the water [C]; how much shows was not published: 1.3 m here [estimate]. The hole, the lift
// and climbing in through the hatch under water are made up so that you can get in: Cameron got in on deck, with the sub lying on its side in
// its cradle, and it was craned over the side of the Mermaid Sapphire with him inside [C].
const TOP = new THREE.Group(); scene.add(TOP);
const ROOM = { walls: [], H: 2.6, cx: 0, cz: 0, windows: [], src: "a pretend room" };
const CLIP = [0, 1, 2, 3, 4, 5, 6, 7].map(() => new THREE.Plane(V3(0, 1, 0), 1e5));   // your walls (unused ones far away)
const FLOOR_UP = new THREE.Plane(V3(0, 1, 0), 0), FLOOR_DN = new THREE.Plane(V3(0, -1, 0), 0);
function setClip(walls) { for (let i = 0; i < CLIP.length; i++) { const w = walls[i]; if (!w) { CLIP[i].set(V3(0, 1, 0), 1e5); continue; } const n = V3(w.n[0], 0, w.n[1]); CLIP[i].setFromNormalAndCoplanarPoint(n, V3(w.a[0], 0, w.a[1])); } }
// the opening writes 1 into the stencil; while your eyes are above the water, what is under the floor draws only there, so your real floor stays all round it
const UNDER = []; function under(m) { m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = THREE.EqualStencilFunc; m.stencilFail = m.stencilZFail = m.stencilZPass = THREE.KeepStencilOp; UNDER.push(m); return m; }
function setPortal(on) { for (const m of UNDER) m.stencilFunc = on ? THREE.EqualStencilFunc : THREE.AlwaysStencilFunc; }
const MP = new THREE.Group(); TOP.add(MP);   // the hole, the sub and the lift, placed together in your room
const WATER_Y = -0.12, FLOAT_TOP = 1.3, SUB_Y0 = FLOAT_TOP - SUBP.len, HOLE = { r: 1.8, z: 0.5 };
const HATCH_P = SUBP.sphC.clone().addScaledVector(HATCH_DIR, SUBP.sphR).add(V3(0, SUB_Y0, 0));   // the hatch, in the hole's frame
const LIFT_BOT = HATCH_P.y - 1.2, PLAT = { z: HATCH_P.z + 0.62, w: 1.0, d: 0.85 };   // the lift stops with the hatch at your chest
{ const open = new THREE.Mesh(new THREE.CircleGeometry(HOLE.r, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp, stencilFunc: THREE.AlwaysStencilFunc, clippingPlanes: CLIP }));
  open.position.set(0, 0.001, HOLE.z); open.renderOrder = -10; MP.add(open); MP.userData.open = open;
  // the cut edge of your floor
  const edge = new THREE.Mesh(new THREE.CylinderGeometry(HOLE.r, HOLE.r, 0.3, 64, 1, true), under(M(0x8a8680, { side: THREE.BackSide, roughness: 0.95, clippingPlanes: CLIP, fog: false }))); edge.position.set(0, -0.15, HOLE.z); MP.add(edge);
  // the sea's surface: seen from above in the hole (clear, blue-green); from below, a bright ceiling over everything
  const sTex = texOf((g, w, h) => { const R = mulberry(3); g.fillStyle = "#808080"; g.fillRect(0, 0, w, h); for (let i = 0; i < 400; i++) { g.strokeStyle = `rgba(255,255,255,${0.05 + R() * 0.1})`; g.lineWidth = 1 + R() * 3; g.beginPath(); const x = R() * w, y = R() * h; g.moveTo(x, y); g.bezierCurveTo(x + 20, y + R() * 20, x + 40, y - R() * 20, x + 60, y); g.stroke(); } }, 256, 256);
  const up = new THREE.Mesh(new THREE.CircleGeometry(HOLE.r, 64).rotateX(-Math.PI / 2), under(new THREE.MeshStandardMaterial({ color: 0x2a7f8e, transparent: true, opacity: 0.42, roughness: 0.05, metalness: 0.2, bumpMap: sTex, bumpScale: 0.02, depthWrite: false, clippingPlanes: CLIP, fog: false })));
  up.position.set(0, WATER_Y, HOLE.z); up.renderOrder = 6; MP.add(up); MP.userData.surfTex = sTex;
  const dn = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x7fc4d8, side: THREE.BackSide, fog: true })); dn.position.y = WATER_Y; MP.add(dn); MP.userData.surfDown = dn;
  // the open ocean under it: blue, and black far down (seen through the hole while you are above the water)
  const ag = new THREE.CylinderGeometry(120, 120, 400, 32, 8, true), col = []; const pa = ag.attributes.position; for (let i = 0; i < pa.count; i++) { const k = clampN((-pa.getY(i) + 200) / 400, 0, 1); const c = new THREE.Color(0x2a8aa8).lerp(new THREE.Color(0x000810), Math.pow(k, 0.5)); col.push(c.r, c.g, c.b); } ag.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  const abyss = new THREE.Mesh(ag, under(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }))); abyss.position.set(0, WATER_Y - 200.5, HOLE.z); MP.add(abyss);
  const bot = new THREE.Mesh(new THREE.CircleGeometry(120, 32).rotateX(Math.PI / 2 * -1), under(new THREE.MeshBasicMaterial({ color: 0x000610, side: THREE.DoubleSide, fog: false }))); bot.position.set(0, WATER_Y - 400, HOLE.z); MP.add(bot);
  for (const o of [edge, up]) o.userData.info = ["A hole onto the open ocean", "Made up: your room over the Challenger Deep, 10.9 km of water under the floor. The sub floats in it as it did at the surface before a dive, upright, with only its top out of the water (how much showed was not published: 1.3 m here)."]; }
// a thing that reaches both above and below your floor is drawn twice: clipped above the floor (as normal), and below it (only through the hole while you are above the water)
function splitCopy(src, below) { const g = src.clone(true), mm = new Map();
  g.traverse(o => { if (o.isLight) { o.visible = false; return; } if (!o.material) return; const s0 = o.material; let m = mm.get(s0); if (!m) { m = s0.clone(); m.clippingPlanes = [...CLIP, below ? FLOOR_DN : FLOOR_UP]; m.fog = below; if (below) under(m); mm.set(s0, m); } o.material = m; if (below) o.renderOrder = 1; }); return g; }
function split(src, parent) { const up = splitCopy(src, false), dn = splitCopy(src, true); parent.add(up, dn); return [up, dn]; }
// the lift: a platform on two rails, down beside the sub to its hatch (made up, so that you can get in; on the expedition the pilot climbed in on deck)
const LIFTP = new THREE.Group(), RAILP = new THREE.Group(), LIFTS = { y: 0, goal: null, v: 0, btn: [] };
{ const rail = M(0xd8b020, { roughness: 0.5, metalness: 0.3 }), grate = texOf((g, w, h) => { g.fillStyle = "#3a3c3e"; g.fillRect(0, 0, w, h); g.fillStyle = "#16181a"; for (let x = 4; x < w; x += 12) for (let y = 4; y < h; y += 12) g.fillRect(x, y, 8, 8); }, 128, 128);
  const info = ["The lift", "Made up so that you can get in: a platform on two rails down beside the sub to its hatch. Cameron got in on deck, with the sub on its side in its cradle. Stand on it; point at the box on its rail (or use your wrist) for DOWN and UP."];
  for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.08, -LIFT_BOT + 1.4, 0.08), rail); r.position.set(s * (PLAT.w / 2 + 0.06), (1.1 + LIFT_BOT - 0.3) / 2, PLAT.z + PLAT.d / 2); r.userData.info = info; RAILP.add(r); }
  const top = new THREE.Mesh(new THREE.BoxGeometry(PLAT.w + 0.2, 0.08, 0.08), rail); top.position.set(0, 1.1, PLAT.z + PLAT.d / 2); top.userData.info = info; RAILP.add(top);
  const pf = new THREE.Mesh(new THREE.BoxGeometry(PLAT.w, 0.05, PLAT.d), M(0xffffff, { map: grate, roughness: 0.8 })); pf.position.set(0, -0.025, PLAT.z); pf.userData.info = info; LIFTP.add(pf);
  const hr = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), rail); m.position.set(x, 1.0, z); m.userData.info = info; LIFTP.add(m); for (const e of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.0, 0.04), rail); p.position.set(x + (w > d ? e * (w / 2 - 0.02) : 0), 0.5, z + (d > w ? e * (d / 2 - 0.02) : 0)); LIFTP.add(p); } };
  hr(0.04, PLAT.d, -PLAT.w / 2 + 0.02, PLAT.z); hr(0.04, PLAT.d, PLAT.w / 2 - 0.02, PLAT.z); hr(PLAT.w, 0.04, 0, PLAT.z + PLAT.d / 2 - 0.02);   // open on the side toward the sub
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.16), M(0xd8b020)); box.position.set(PLAT.w / 2 + 0.02, 1.05, PLAT.z - 0.15); LIFTP.add(box);
  for (const [k, lab, y, c] of [["down", "DOWN", 1.1, "#2e7a4a"], ["up", "UP", 1.0, "#2a5a8a"]]) { const t = texOf((g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = "#fff"; g.font = "bold 40px sans-serif"; g.fillText(lab, 14, 46); }, 128, 64, false);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.06), new THREE.MeshBasicMaterial({ map: t })); b.position.set(PLAT.w / 2 - 0.021, y, PLAT.z - 0.15); b.rotation.y = -Math.PI / 2; b.userData.lift = k; LIFTP.add(b); } }
const LIFT = split(LIFTP, MP); split(RAILP, MP);
LIFT.forEach(g => g.traverse(o => { if (o.userData.lift) LIFTS.btn.push(o); }));
// the sub in the hole, two copies: above your floor, and under it (seen only through the hole while you are above the water)
const SUB_UP = new THREE.Group(), SUB_DN = new THREE.Group(); MP.add(SUB_UP, SUB_DN);
function placeSubInHole() { for (const c of [SUB_UP, SUB_DN]) c.clear(); SUBX.visible = true; SUBX.userData.sphere.visible = true; HATCH.visible = true; for (const o of INSIDE.children) o.visible = true; for (const w of WEIGHTS) w.visible = true;   /* (the dive hides some of these) */ for (const [c, below] of [[SUB_UP, false], [SUB_DN, true]]) { const g = splitCopy(SUB, below); g.position.set(0, SUB_Y0, 0); c.add(g); c.userData.g = g; } }
// gear in front of your windows: dive-control racks like those in the ship's comms room (an underwater telephone, navigation and data computers,
// the life-support telemetry), gas bottles, and cases; built to cover each window completely (no views out)
const GEAR = new THREE.Group(); TOP.add(GEAR);
function rackFace(kind, seed) { return texOf((g, w, h) => { const R = mulberry(seed); g.fillStyle = "#26292d"; g.fillRect(0, 0, w, h); let y = 8;
    while (y < h - 30) { const u = 1 + Math.floor(R() * 4), hh = u * 18; g.fillStyle = ["#3a3e43", "#2f3338", "#46494d"][Math.floor(R() * 3)]; g.fillRect(8, y, w - 16, hh - 2);
      const r = R(); if (r < 0.28) { g.fillStyle = "#0c1a14"; g.fillRect(20, y + 4, w * 0.55, hh - 10); g.fillStyle = "#4bd18a"; g.font = "bold 11px monospace"; g.fillText(kind === "tel" ? "UT 3000  CH 1" : kind === "nav" ? "HYPACK  RNG 10.9km" : "O2 21.0  CO2 0.3  T 24C", 24, y + 15); }
      else if (r < 0.5) { for (let k = 0; k < 6; k++) { g.fillStyle = R() < 0.5 ? "#e0b030" : "#3ac060"; g.beginPath(); g.arc(24 + k * 18, y + hh / 2, 3, 0, 7); g.fill(); } }
      else if (r < 0.7) { g.fillStyle = "#15181b"; for (let k = 0; k < 10; k++) g.fillRect(18 + k * 22, y + 4, 14, hh - 10); }
      for (const xx of [12, w - 16]) { g.fillStyle = "#8a8e92"; g.fillRect(xx, y + 2, 4, 4); g.fillRect(xx, y + hh - 8, 4, 4); } y += hh; } }, 256, 512, false); }
function addGearFor(win, k) { const W = win.w + 0.3, top = Math.min(ROOM.H - 0.03, win.y1 + 0.15), n = Math.max(1, Math.ceil(W / 0.6)), w = W / n, g = new THREE.Group();
  for (let i = 0; i < n; i++) { const x = -W / 2 + w * (i + 0.5), kind = ["tel", "nav", "ls"][(k + i) % 3], dark = M(0x1e2125), cab = new THREE.Mesh(new THREE.BoxGeometry(w - 0.01, top, 0.7), [dark, dark, M(0x2a2d31), dark, M(0xffffff, { map: rackFace(kind, k * 10 + i), roughness: 0.6 }), dark]);
    cab.position.set(x, top / 2, 0.36); cab.userData.info = kind === "tel" ? ["Dive control: the underwater telephone", "In a small dark room by the ship's bridge the dive team talked to Cameron through an L-3 ELAC UT 3000 underwater telephone (a 19-inch rack console) and swapped text over acoustic modems; his voice took about 7 s to come up from the bottom. These racks are like those (their exact fit-out is not documented); here they also cover your window."] : kind === "nav" ? ["Dive control: navigation", "A Hypack navigation computer plotted the sub's range from the ship and the comms boat. (Typical racks; they cover your window.)"] : ["Dive control: life support", "Every 3 minutes the sub sent up its oxygen, carbon dioxide, temperature, depth and battery for the ship's doctor. (Typical racks; they cover your window.)"]; g.add(cab); }
  const end = new THREE.Group(); for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.45, 14), M(i % 2 ? 0x707478 : 0x3a6a3a, { metalness: 0.3 })); b.position.set(i * 0.24, 0.73, 0); end.add(b); const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), b.material); cap.position.set(i * 0.24, 1.455, 0); end.add(cap); }
  end.position.set(W / 2 + 0.2, 0, 0.3); end.children.forEach(m => m.userData.info = ["Gas bottles", "Compressed gas: the sub's soft-ballast float bag was charged from a 3,500 psi nitrogen bottle, and the pilot breathed oxygen from two cylinders (good for 56 hours). Typical bottles."]); g.add(end);
  for (let i = 0; i < 2; i++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.32, 0.45), M(i ? 0x1a1a1a : 0xd8a820, { roughness: 0.5 })); c.position.set(-W / 2 - 0.4, 0.16 + i * 0.32, 0.35); c.userData.info = ["Equipment cases", "Hard cases for cameras and spares (typical)."]; g.add(c); }
  g.position.set(win.c.x, 0, win.c.z); g.rotation.y = Math.atan2(win.n.x, win.n.z); g.traverse(o => { if (o.material) for (const m of [].concat(o.material)) { m.clippingPlanes = CLIP; m.fog = false; } }); GEAR.add(g); }
function buildGear() { GEAR.clear(); ROOM.windows.forEach(addGearFor); }
// the pretend room (VR without your room, and the screen): walls, a floor with the hole in it, one window
const FAKE = new THREE.Group(); TOP.add(FAKE);
function buildFake() { FAKE.clear(); const W = 7.0, D = 6.0, H = 2.6, wm = M(0xd8d2c6, { side: THREE.BackSide, fog: false });
  const room = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), [wm, wm, wm, new THREE.MeshBasicMaterial({ visible: false }), wm, wm]); room.position.y = H / 2; FAKE.add(room);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), M(0x8a6a48, { fog: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilZPass: THREE.KeepStencilOp })); fl.renderOrder = -5; FAKE.add(fl);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.2), M(0xbfd8e8, { emissive: 0x8ab0c8, emissiveIntensity: 0.6, fog: false })); win.position.set(1.4, 1.5, -D / 2 + 0.01); FAKE.add(win);
  ROOM.walls = [{ a: [-W / 2, -D / 2], b: [W / 2, -D / 2], n: [0, 1] }, { a: [W / 2, -D / 2], b: [W / 2, D / 2], n: [-1, 0] }, { a: [W / 2, D / 2], b: [-W / 2, D / 2], n: [0, -1] }, { a: [-W / 2, D / 2], b: [-W / 2, -D / 2], n: [1, 0] }];
  ROOM.windows = [{ c: V3(1.4, 0, -D / 2 + 0.02), n: V3(0, 0, 1), w: 1.6, y0: 0.9, y1: 2.1 }]; ROOM.H = H; ROOM.cx = 0; ROOM.cz = 0; ROOM.src = "a pretend room"; }
function placeHole(x, z, ang) { MP.position.set(x, 0, z); MP.rotation.y = ang; }
function fitTop() { setClip(ROOM.walls); buildGear(); placeHole(ROOM.cx, ROOM.cz - HOLE.z, 0); }

// ---------- the dive: the water, the trench floor, the life on it ----------
const DIVE = new THREE.Group(); DIVE.visible = false; scene.add(DIVE);
const WORLD = new THREE.Group(); DIVE.add(WORLD);   // the sea floor and everything fixed to the Earth: moved round the sub (which stays put with you inside)
const FLOOR_D = 10908;   // the deepest point he reached, as recalculated (10,898 m read on landing) [C]
// the floor: flat, tan, very fine, "almost gelatinous" sediment; he drove over it and climbed about 45 m up a slope [C]; its lie here is made up
const SED = texOf((g, w, h) => { const R = mulberry(5); g.fillStyle = "#9c8a6a"; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const v = 120 + R() * 60; g.fillStyle = `rgba(${v},${v * 0.9},${v * 0.7},0.25)`; g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); }
  for (let i = 0; i < 40; i++) { g.fillStyle = "rgba(70,60,45,0.12)"; g.beginPath(); g.ellipse(R() * w, R() * h, 6 + R() * 18, 4 + R() * 12, R() * 3, 0, 7); g.fill(); } }, 512, 512); SED.repeat.set(60, 60);
const FLOOR = (() => { const S = 600, N = 160, g = new THREE.PlaneGeometry(S, S, N, N).rotateX(-Math.PI / 2), p = g.attributes.position, R = mulberry(9);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), slope = 45 * THREE.MathUtils.smoothstep(-z, 40, 190) * (1 + 0.15 * Math.sin(x * 0.02)); p.setY(i, slope + 0.25 * Math.sin(x * 0.11 + z * 0.07) + 0.15 * Math.sin(x * 0.31 - z * 0.23)); }
  g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: SED, roughness: 1, color: 0xffffff })); m.userData.info = ["The floor of the Challenger Deep", "Cameron: 'very lunar, very isolated', a flat, tan, very soft plain with nothing on it that he could see; video later showed sea cucumbers, amphipods and xenophyophores. The slope here, rising 45 m to the north, stands in for the one he climbed; its exact lie is made up."]; WORLD.add(m); return m; })();
function floorY(x, z) { return 45 * THREE.MathUtils.smoothstep(-z, 40, 190) * (1 + 0.15 * Math.sin(x * 0.02)) + 0.25 * Math.sin(x * 0.11 + z * 0.07) + 0.15 * Math.sin(x * 0.31 - z * 0.23); }
// elpidiid holothurians (sea cucumbers), the deepest ever seen, an abundant population in his video [C]; xenophyophores, single cells the size of
// a walnut building shells of mud [C]; amphipods, none longer than ~2.5 cm, the only free swimmers he saw [C]. Shapes and numbers here are typical.
const LIFE = []; { const R = mulberry(21), holo = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.035, 0.12, 4, 8).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe8d2cc, transparent: true, opacity: 0.85, roughness: 0.4 }), 90), m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let i = 0; i < 90; i++) { const sp = i < 50 ? 30 : 120, x = (R() - 0.5) * sp, z = (R() - 0.5) * sp + 6; q.setFromAxisAngle(UP, R() * 6.3); m4.compose(V3(x, floorY(x, z) + 0.03, z), q, V3(1, 1, 1)); holo.setMatrixAt(i, m4); }
  holo.userData.info = ["Sea cucumbers (elpidiid holothurians)", "Small, pale, soft-bodied relatives of starfish that plough the sediment for food. Cameron's video showed an abundant population: the deepest sea cucumbers ever seen. Their shape and numbers here are typical, not counted."]; WORLD.add(holo);
  const xg = new THREE.IcosahedronGeometry(0.04, 1), xp = xg.attributes.position; for (let i = 0; i < xp.count; i++) { const k = 1 + 0.35 * Math.sin(xp.getX(i) * 90 + xp.getY(i) * 70); xp.setXYZ(i, xp.getX(i) * k, xp.getY(i) * k * 0.7, xp.getZ(i) * k); } xg.computeVertexNormals();
  const xen = new THREE.InstancedMesh(xg, new THREE.MeshStandardMaterial({ color: 0xb8a888, roughness: 1 }), 260); for (let i = 0; i < 260; i++) { const sp = i < 140 ? 30 : 140, x = (R() - 0.5) * sp, z = (R() - 0.5) * sp + 6; m4.compose(V3(x, floorY(x, z) + 0.02, z), q.setFromAxisAngle(UP, R() * 6), V3(1, 1, 1).multiplyScalar(0.6 + R())); xen.setMatrixAt(i, m4); }
  xen.userData.info = ["Xenophyophores", "Giant single cells, the size of a walnut or bigger, that glue sediment grains into fragile shells; they were among the life seen in Cameron's video. Shapes here are typical."]; WORLD.add(xen); }
const AMPH = (() => { const n = 60, g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), R = mulberry(31); for (let i = 0; i < n; i++) pos.set([(R() - 0.5) * 6, 0.5 + R() * 3, 1 + R() * 6], i * 3); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const tex = texOf((c, w, h) => { c.fillStyle = "rgba(0,0,0,0)"; c.clearRect(0, 0, w, h); c.fillStyle = "#f0e6dc"; c.beginPath(); c.ellipse(w / 2, h / 2, w * 0.4, h * 0.16, 0.3, 0, 7); c.fill(); }, 32, 32, false);
  const p = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.025, map: tex, transparent: true, depthWrite: false })); p.userData = { R, n, ph: new Float32Array(n).map(() => R() * 9) }; p.visible = false; DIVE.add(p); return p; })();
// marine snow and the odd flash of bioluminescence in mid-water: generic deep-sea sights (no first-hand report from this descent was found)
const SNOW = (() => { const n = IS_HEADSET ? 1500 : 3000, g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), R = mulberry(41); for (let i = 0; i < n; i++) pos.set([(R() - 0.5) * 30, (R() - 0.5) * 30 + 2, (R() - 0.5) * 30], i * 3); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xd8dcd0, size: 0.03, transparent: true, opacity: 0.7, depthWrite: false })); DIVE.add(p); return p; })();
const GLOWS = []; for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texOf((c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, "rgba(140,220,255,1)"); gr.addColorStop(0.3, "rgba(60,160,255,0.6)"); gr.addColorStop(1, "rgba(0,40,120,0)"); c.fillStyle = gr; c.fillRect(0, 0, w, h); }, 64, 64, false), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.visible = false; s.userData.t = -1; DIVE.add(s); GLOWS.push(s); }
const PLUME = []; { const tx = texOf((c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, "rgba(170,150,120,0.55)"); gr.addColorStop(1, "rgba(170,150,120,0)"); c.fillStyle = gr; c.fillRect(0, 0, w, h); }, 64, 64, false);
  for (let i = 0; i < 24; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false, opacity: 0 })); s.userData.life = 0; WORLD.add(s); PLUME.push(s); } }
// the sub's own lights out in the water
const LEDL = new THREE.SpotLight(0xf2f6ff, 0, 50, 0.95, 0.5, 1.0); LEDL.position.set(0, 4.4, 1.3); const LEDT = new THREE.Object3D(); LEDT.position.set(0, 0, 14); LEDL.target = LEDT;
const SPOTL = new THREE.SpotLight(0xfff2dc, 0, 50, 0.35, 0.5, 1.2); const SPOTT = new THREE.Object3D(); SPOTL.target = SPOTT;
const DAMB = new THREE.AmbientLight(0x9ab0c0, 0); DIVE.add(LEDL, LEDT, SPOTL, SPOTT, DAMB);
// the camera on the viewport (the Red Epic): looking out of the hatch, forward and down
const VCAM = new THREE.PerspectiveCamera(62, VRT.width / VRT.height, 0.05, 300);

// ---------- the dive's numbers (DOSSIER.md section 3) ----------
// Falling: 05:15 release; 1,219 m at 05:25 (4.1 knots); 4,511 m at ~06:10; slowing to 2 knots below 9,754 m; on the bottom at 07:52, 2 h 36 min
// down [C]. Speeds between are read off those times (falling speed against depth; the sub gets lighter as the foam compresses less than water).
const VT = [[0, 2.3], [1219, 1.75], [2500, 1.25], [4511, 1.12], [9754, 1.02], [11000, 0.98]];
const vFall = d => { for (let i = 1; i < VT.length; i++) if (d <= VT[i][0]) { const [a, va] = VT[i - 1], [b, vb] = VT[i]; return va + (vb - va) * (d - a) / (b - a); } return 0.98; };
// Rising: 5.7 knots at first, 4.8 near the top on his 8 km dive; about 70 min (some sources 90) from 10.9 km [C]
const vRise = d => 2.45 + 0.5 * Math.min(1, d / 10900);
const D = { state: "room", depth: 0, vz: 0, excess: 1, x: 0, z: 0, yaw: 0, spin: 0, t: 0, tBottom: 0, clock0: 5 * 3600 + 15 * 60, speed: 1, lights: false, spot: false, cam: false, auto: false,
  fails: true, failed: { leak: false, arm: false, stbd: false }, sampled: false, trimDrops: 0, tempIn: 39, oxygen: 56, battery: 100, log: [], said: {}, landed: false, floatBag: false, surfT: 0, outside: false };
const LOG = (t) => { D.log.unshift(t); if (D.log.length > 6) D.log.pop(); };
const altitude = () => FLOOR_D - floorY(D.x, D.z) - D.depth;   // metres from the bottom of the sub to the floor under it
const waterTemp = d => d < 100 ? 28.5 - d * 0.02 : d < 1000 ? 26.5 - 22.5 * Math.pow((d - 100) / 900, 0.55) : d < 4000 ? 4 - 2.5 * (d - 1000) / 3000 : 1.5 + 1.1 * (d - 4000) / 6900;   // Kaikō measured 2.6 °C at the bottom [C]; above, a typical tropical profile
const pressureBar = d => 1.013 + d * 0.10215;   // about 1,115 bar at the bottom (Kaikō measured 1,113 bar) [C]
const MARKS = [[200, "Out of the sunlight zone: below 200 m there is too little light for anything to grow."], [1000, "1,000 m: no sunlight at all from here down. Cameron: 'within a minute or two I'm out of sunlight, and you're in total darkness for most of this dive.'"],
  [3810, "3,810 m: the depth of the Titanic."], [3960, "About 3,960 m: the abyssal zone, where the expedition expected glowing animals (no sighting on this descent was reported)."], [4877, "4,877 m: the Bismarck."], [6000, "6,000 m: the hadal zone begins, the trenches."], [6096, "6,096 m: the deepest the Mir submersibles could go."],
  [8221, "8,221 m: Cameron's dive in the New Britain Trench three weeks before, his record until today."], [8849, "8,849 m: deeper than Everest is high. (Paul Allen tweeted it at 9.8 km: 'deeper than everest at 32160 speed 2.0 knots'.)"], [9754, "9,754 m: on 26 March the sub slowed to 2 knots here."]];

// ---------- messages ----------
const MSG = document.createElement("div"); MSG.style.cssText = "position:fixed;left:50%;bottom:80px;transform:translateX(-50%);max-width:760px;background:rgba(8,18,26,.9);color:#e8f0f4;font:15px/1.45 -apple-system,sans-serif;padding:10px 16px;border-radius:10px;display:none;z-index:4"; document.body.appendChild(MSG);
let msgT = 0; const TOAST = (() => { const c = document.createElement("canvas"); c.width = 1024; c.height = 200; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.12), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, toneMapped: false })); m.renderOrder = 90; m.position.set(0, -0.2, -0.75); m.visible = false; camera.add(m); return { c, t, m }; })();
function wrapT(g, text, x, y, w, lh, max = 9) { const words = String(text).split(" "); let line = "", n = 0; for (const wd of words) { if (g.measureText(line + wd).width > w && line) { g.fillText(line, x, y); y += lh; line = ""; if (++n >= max) return y; } line += wd + " "; } g.fillText(line, x, y); return y + lh; }
function say(t, s = 6) { MSG.textContent = t; MSG.style.display = "block"; msgT = s; const g = TOAST.c.getContext("2d"); g.font = "26px -apple-system,sans-serif"; const lines = Math.min(6, Math.ceil(g.measureText(t).width / 960) + 1), H = 28 + lines * 32; if (TOAST.c.height !== H) { TOAST.c.height = H; TOAST.m.geometry.dispose(); TOAST.m.geometry = new THREE.PlaneGeometry(0.62, 0.62 * H / 1024); }
  g.clearRect(0, 0, 1024, H); g.fillStyle = "rgba(8,18,26,0.92)"; g.beginPath(); g.roundRect(0, 0, 1024, H, 20); g.fill(); g.fillStyle = "#e8f0f4"; g.font = "26px -apple-system,sans-serif"; wrapT(g, t, 22, 40, 980, 32, 6); TOAST.t.needsUpdate = true; TOAST.m.visible = renderer.xr.isPresenting; }
const fmtClock = s => { s = ((s % 86400) + 86400) % 86400; const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = Math.floor(s % 60); return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(ss).padStart(2, "0")}`; };
const fmtDur = s => { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? `${h} h ${m} min` : `${m} min`; };

// ---------- the controls in the sphere ----------
// On his left, the "dashboard" of switches and breakers; the red switch that drops the ascent weights; trim shot, lights, cameras, booms [C].
// Seven joysticks drove the thrusters, the arm and the booms [C]: here the controller sticks (right: drive and turn; left: up and down).
function dashButtons() { const s = D.state, L = [];
  if (s === "boarded") L.push(["ready", "READY TO DIVE", "#2e7a4a", "Tell the surface you are ready; the divers let go"]);
  L.push(["lights", D.lights ? "LED PANEL: ON" : "LED PANEL: OFF", D.lights ? "#c8a020" : "#3a4048"], ["spot", D.spot ? "SPOTLIGHT: ON" : "SPOTLIGHT: OFF", D.spot ? "#c8a020" : "#3a4048"], ["cam", D.cam ? "CAMERA BOOM: OUT" : "CAMERA BOOM: IN", D.cam ? "#2a6a8a" : "#3a4048"]);
  L.push(["trim", "TRIM SHOT: DROP 25 kg", "#4a5058"], ["auto", D.auto ? "AUTO ALTITUDE: ON" : "AUTO ALTITUDE: OFF", D.auto ? "#2a6a8a" : "#3a4048"], ["sample", "SAMPLE (SLURP GUN)", "#4a5058"]);
  L.push(["drop", s === "ascent" || s === "surfaced" ? "WEIGHTS DROPPED" : "DROP ASCENT WEIGHTS", "#b01c1c"]);
  if (s === "surfaced" && HT.t > 0.9 && !renderer.xr.isPresenting) L.push(["out", "CLIMB OUT", "#2e7a4a"]);
  return L; }
function drawDash() { const P = DASH, g = P.c.getContext("2d"), W = P.c.width, H = P.c.height; g.fillStyle = "#15181b"; g.fillRect(0, 0, W, H); g.fillStyle = "#9aa4ac"; g.font = "bold 22px monospace"; g.fillText("DEEPSEA CHALLENGER  -  MAIN PANEL", 18, 32);
  P.btn = []; const L = dashButtons(); L.forEach(([id, lab, col], i) => { const c = i % 2, r = Math.floor(i / 2), x = 16 + c * 352, y = 52 + r * 100, w = 336, h = 86; P.btn.push({ id, x, y, w, h });
    g.fillStyle = HOVER === "d:" + id ? "#5a6670" : col; g.beginPath(); g.roundRect(x, y, w, h, 10); g.fill(); if (id === "drop") { g.strokeStyle = "#ffd040"; g.lineWidth = 4; g.setLineDash([12, 8]); g.strokeRect(x + 4, y + 4, w - 8, h - 8); g.setLineDash([]); }
    g.fillStyle = "#f4f6f8"; g.font = "bold 24px -apple-system,sans-serif"; wrapT(g, lab, x + 14, y + 36, w - 24, 28, 2); });
  P.t.needsUpdate = true; }
function drawTouch() { const P = SYSP, g = P.c.getContext("2d"), W = P.c.width, H = P.c.height, alt = altitude(); g.fillStyle = "#06121a"; g.fillRect(0, 0, W, H);
  const row = (lab, val, y, col = "#7fe0ff") => { g.fillStyle = "#6e8896"; g.font = "20px monospace"; g.fillText(lab, 16, y); g.fillStyle = col; g.font = "bold 26px monospace"; g.fillText(val, 230, y); };
  const dclock = D.state === "room" || D.state === "boarded" ? "--:--:--" : fmtClock(D.clock0 + D.t);
  row("DEPTH", `${Math.round(D.depth).toLocaleString()} m  ${Math.round(D.depth / 0.3048).toLocaleString()} ft`, 36, "#ffffff");
  row(D.vz >= 0 ? "DESCENT" : "ASCENT", `${(Math.abs(D.vz) * 1.944).toFixed(1)} kn  ${Math.round(Math.abs(D.vz) * 60)} m/min`, 72);
  row("ALTITUDE", alt < 160 ? `${alt.toFixed(1)} m (sonar)` : "---", 108, alt < 120 ? "#ffd040" : "#7fe0ff");
  row("HEADING", `${String(Math.round(((-D.yaw * 180 / Math.PI) % 360 + 360) % 360)).padStart(3, "0")} deg`, 144);
  row("CLOCK", `${dclock} ChST  dive ${fmtDur(D.t)}`, 180);
  row("WATER", `${waterTemp(D.depth).toFixed(1)} C   ${Math.round(pressureBar(D.depth)).toLocaleString()} bar`, 216);
  row("SPHERE", `${D.tempIn.toFixed(0)} C   O2 ${D.oxygen.toFixed(0)} h   BATT ${D.battery.toFixed(0)}%`, 252);
  g.fillStyle = "#4bd18a"; g.font = "18px monospace"; let y = 292; for (const l of D.log.slice(0, 4)) { y = wrapT(g, l, 16, y, W - 32, 22, 2); }
  P.t.needsUpdate = true; }
function press(id) {
  if (id === "ready" && D.state === "boarded") { LOG("Pilot: ready to dive."); say("You tell the surface you are ready. Divers in the water unhook the lift bags..."); setTimeout(() => { if (D.state !== "boarded") return; LOG("Surface: release, release, release!"); D.state = "descent"; D.t = 0; say("\"Release, release, release!\" At 05:15 on 26 March 2012 the sub left the starlit surface and fell, spinning slowly to hold its course, as it does now.", 9); }, 3500); }
  else if (id === "lights") { D.lights = !D.lights; } else if (id === "spot") { D.spot = !D.spot; } else if (id === "cam") { D.cam = !D.cam; }
  else if (id === "trim") { if (D.state === "descent" || D.state === "bottom") { D.trimDrops++; D.excess -= 0.45; LOG(`Trim shot released (${D.trimDrops * 25} kg).`); say(D.excess > 0.15 ? "25 kg of steel shot dropped from the hopper: the sub falls more slowly. (On his 8 km dive Cameron dumped about 23 kg near the bottom to trim it neutral, then drove the last 100 m down on thrust.)" : D.excess > -0.2 ? "Close to neutral now: the vertical thrusters (left stick) do the rest." : "Too light: the sub is rising. Push it down with the vertical thrusters (left stick), or let it go.", 7); } }
  else if (id === "auto") { D.auto = !D.auto; say(D.auto ? "Auto Altitude: the vertical thrusters hold the sub 2 m above the floor (one of its modes, with Cruise)." : "Auto Altitude off.", 4); }
  else if (id === "sample") { const alt = altitude(); if (alt > 2) say("Too high to sample: get within a metre or two of the floor.", 4); else if (D.fails && D.failed.arm) say("The manipulator arm has failed, as it did for Cameron: no more samples this dive.", 5); else { D.sampled = true; LOG("Sample taken."); say("The suction sampler draws in a little sediment. Cameron brought back one partial sample: about 50 ml of muddy seawater.", 6); puff(0.6); } }
  else if (id === "drop") { if (D.state === "descent" || D.state === "bottom") { D.state = "ascent"; D.excess = -1.2; for (const w of WEIGHTS) w.visible = false; LOG("Ascent weights dropped."); say("SHOONK. The weights run down their rails and fall away; he pulled the breaker on the shot hopper too. The sub shoots upward: 'we took off so fast... the whole thing was just shaking.' About 70 minutes to the surface.", 9); } }
  else if (id === "out") { climbOut(); }
  else if (WRIST_ACT[id]) WRIST_ACT[id]();
  drawDash(); panelKey = ""; }
function puff(k = 1) { for (const s of PLUME) if (s.userData.life <= 0 && Math.random() < 0.5 * k) { const a = Math.random() * 6.28, r = Math.random() * 1.5; const p = V3(D.x + Math.sin(D.yaw) * 0.5 + Math.cos(a) * r, 0, D.z + Math.cos(D.yaw) * 0.5 + Math.sin(a) * r); p.y = floorY(p.x, p.z) + 0.2; s.position.copy(p); s.userData.life = 6 + Math.random() * 5; s.userData.v = V3((Math.random() - 0.5) * 0.15, 0.04 + Math.random() * 0.05, (Math.random() - 0.5) * 0.15); s.scale.setScalar(0.4); } }

// ---------- getting in, the dive, getting out: all one place, no cuts ----------
let mode = "room";   // "room": you are in your room or on the lift; "dive": you are in the sphere
const VEH = new THREE.Group(); scene.add(VEH); VEH.visible = false; const SUBREL = new THREE.Group(); SUBREL.position.y = SUB_Y0; VEH.add(SUBREL); SUBREL.add(SUB, SNOW, AMPH, ...GLOWS);
SUB.add(LEDL, LEDT, SPOTL, SPOTT, VCAM);
function setHatchT(root, t) { const lid = root.getObjectByName("hatchlid"); if (!lid) return; const H0 = V3(0.25, 0, 0.07), a = 1.95 * t, q = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), a);   /* swung aside on a hinge at its edge */ lid.quaternion.copy(q); lid.position.copy(H0).add(H0.clone().negate().applyQuaternion(q)); }
const HT = { t: 1, goal: 1 };   // the hatch: 1 open, 0 shut
const SEAT = { glide: 0, from: null, to: null };
function eyeWorld() { return camera.getWorldPosition(V3()); }
function vehPose() { VEH.position.set(MP.position.x, MP.position.y - D.depth, MP.position.z); VEH.rotation.set(0, MP.rotation.y, 0); DIVE.position.copy(MP.position); DIVE.rotation.y = MP.rotation.y; }
function board() { if (mode !== "room") return; mode = "dive"; D.depth = 0; vehPose(); VEH.visible = true; DIVE.visible = true; SUB_UP.visible = SUB_DN.visible = false; setOutside(false);
  Object.assign(D, { state: "boarded", vz: 0, excess: 1, x: 0, z: 0, yaw: 0, t: 0, tBottom: 0, trimDrops: 0, tempIn: 39, oxygen: 56, battery: 100, landed: false, floatBag: false, surfT: 0, sampled: false, failed: { leak: false, arm: false, stbd: false }, said: {}, outside: false }); D.log = []; for (const w of WEIGHTS) w.visible = true;
  HT.t = 1; HT.goal = 0; VEH.attach(rig); LIFTS.goal = 0;
  if (renderer.xr.isPresenting) { SEAT.glide = -1; say("You are in. The hatch swings shut behind you and is bolted (on the expedition this was done on deck). Turn round to face the screens: the switches are on your left, the systems screen on your right. Press READY TO DIVE when you are ready.", 12); }
  else say("The hatch is shut and bolted behind you. Press READY TO DIVE on the panel on your left.", 9);
  drawDash(); drawBar(); }
function unboard() { if (mode !== "dive") return; mode = "room"; scene.attach(rig); VEH.visible = false; DIVE.visible = false; SUB_UP.visible = SUB_DN.visible = true; placeSubInHole(); setHatchT(SUB_UP.userData.g, 1); setHatchT(SUB_DN.userData.g, 1); D.state = "room";
  if (renderer.xr.isPresenting) { rig.position.y = MP.position.y + LIFTS.y; say("You are out, on the lift. Press UP on the box on its rail to ride up into your room.", 8); } drawBar(); }
// on a screen, climbing in and out is shown: from the lift, through the hatch, round to the seat
const PATH = { t: -1, pts: null, yaws: null, then: null, dur: 3.2 };
function lookYaw(fromW, toW) { return Math.atan2(-(toW.x - fromW.x), -(toW.z - fromW.z)); }
function climbIn() { if (renderer.xr.isPresenting || mode !== "room" || Math.abs(LIFTS.y - LIFT_BOT) > 0.05) return; const L = p => MP.localToWorld(p.clone()), hp = L(HATCH_P), sc = L(SUBP.sphC.clone().add(V3(0, SUB_Y0, 0))), head = L(HEAD.clone().add(V3(0, SUB_Y0, 0)));
  const p0 = camera.getWorldPosition(V3()), p1 = L(HATCH_P.clone().addScaledVector(HATCH_DIR, 0.45)), y0 = lookYaw(p0, hp);
  PATH.pts = [p0, p1, hp, sc, head]; PATH.yaws = [y0, y0, y0, y0 + Math.PI * 0.5, MP.rotation.y + Math.PI]; PATH.pitch = [-0.3, -0.35, -0.3, 0, -0.15]; PATH.t = 0; PATH.then = () => { board(); rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); camera.position.copy(HEAD.clone().add(V3(0, SUB_Y0, 0))); yaw = Math.PI; pitch = -0.15; }; }
function climbOut() { if (D.state !== "surfaced" || HT.t < 0.9) { say("Wait until the hatch is open.", 3); return; }
  if (renderer.xr.isPresenting) { say("Turn round and lean out through the open hatch onto the lift.", 6); return; }
  const L = p => VEH.localToWorld(p.clone()), hp = L(HATCH_P), sc = L(SUBP.sphC.clone().add(V3(0, SUB_Y0, 0))), head = camera.getWorldPosition(V3()), out = MP.localToWorld(V3(0, LIFT_BOT + 1.6, PLAT.z + 0.15));
  scene.attach(rig); rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); camera.position.copy(head);
  const y1 = MP.rotation.y + Math.PI; PATH.pts = [head, sc, hp, L(HATCH_P.clone().addScaledVector(HATCH_DIR, 0.45)), out]; PATH.yaws = [y1, y1 - Math.PI * 0.5, y1 - Math.PI, y1 - Math.PI, y1 - Math.PI]; PATH.pitch = [-0.15, -0.2, -0.3, -0.2, -0.1]; PATH.t = 0;
  PATH.then = () => { unboard(); DESK.onLift = true; }; }
function pathStep(dt) { if (PATH.t < 0) return; PATH.t += dt / PATH.dur; const u = Math.min(1, PATH.t), n = PATH.pts.length - 1, k = Math.min(n - 1, Math.floor(u * n)), f = u * n - k, e = f * f * (3 - 2 * f);
  camera.position.lerpVectors(PATH.pts[k], PATH.pts[k + 1], e); yaw = lerpN(PATH.yaws[k], PATH.yaws[k + 1], e); pitch = lerpN(PATH.pitch[k], PATH.pitch[k + 1], e);
  if (PATH.t >= 1) { PATH.t = -1; const f2 = PATH.then; PATH.then = null; f2 && f2(); } }
// the lift
function liftPress(k) { if (k === "down") { LIFTS.goal = LIFT_BOT; say("Going down beside the sub, to its hatch.", 3); } else { LIFTS.goal = 0; } }
function liftStep(dt) { if (LIFTS.goal === null) return; const d = LIFTS.goal - LIFTS.y, sp = Math.min(0.45, 0.25 + Math.abs(d) * 0.3); if (Math.abs(d) < sp * dt) { LIFTS.y = LIFTS.goal; LIFTS.goal = null; if (LIFTS.y === LIFT_BOT && mode === "room" && D.state !== "room-out") say(renderer.xr.isPresenting ? "The open hatch is in front of you, 46 cm across. Lean in through it, head first (or point at it and pull the trigger)." : "The open hatch is in front of you. Press Climb in.", 8); } else LIFTS.y += Math.sign(d) * sp * dt; for (const g of LIFT) g.position.y = LIFTS.y; }
const onLiftXZ = p => { const l = MP.worldToLocal(p.clone()); return Math.abs(l.x) < PLAT.w / 2 - 0.05 && Math.abs(l.z - PLAT.z) < PLAT.d / 2 - 0.02; };

// ---------- each frame of the dive ----------
const _v = V3();
function diveStep(dt, rdt) { const s = D.state; const h = s === "boarded" || s === "surfaced" ? 0 : dt * D.speed; D.t += h;
  D.oxygen = Math.max(0, D.oxygen - h / 3600 * 0.5); D.battery = Math.max(5, D.battery - h / 3600 * 5); D.tempIn += (Math.max(6, waterTemp(D.depth) + 7) - D.tempIn) * Math.min(1, h / 2400);
  const st = stick(); let fwd = st.fwd, turn = st.turn; if (D.fails && D.failed.stbd) { turn += fwd * 0.6; fwd *= 0.55; }   // only the port thrusters left: pushing forward turns it ("just spinning in a circle")
  const alt = altitude();
  if (s === "descent" || s === "bottom") {
    let target = (D.excess > 0 ? vFall(D.depth) * Math.sqrt(D.excess) : -0.8 * Math.sqrt(-D.excess)) - st.vert * 1.3;   // weight, less the vertical thrusters (up to 2.5 knots)
    if (D.auto && alt < 30) target = clampN((alt - 2) * 0.3, -1.3, 1.3);   // Auto Altitude: hold 2 m off the floor
    D.vz += (target - D.vz) * Math.min(1, h / 6);
    let dz = D.vz * h; if (dz > alt) { dz = Math.max(0, alt); if (!D.landed && D.vz > 0.05) { D.landed = true; LOG("Pilot: on the bottom. All systems OK."); say(`On the bottom, ${Math.round(D.depth + dz).toLocaleString()} m down. On 26 March Cameron touched down at 07:52 after 2 h 36 min and texted 'All systems OK'. 'It was bleak... it looked like the moon.' Turn on the LED panel; drive with the right stick.`, 12); } D.vz = 0; puff(1); }
    D.depth = Math.max(0, D.depth + dz);
    if (alt < 3 && s === "descent") D.state = "bottom"; if (s === "bottom" && alt > 40) D.state = "descent";
    if (s === "descent" && alt < 120 && !D.said.alert) { D.said.alert = true; LOG("SONAR: bottom in range, 120 m."); say("The sonar has the bottom 120 m below (the sub's bottom-detect alert). Drop trim shot to slow the fall, then the vertical thrusters (left stick) or Auto Altitude to land gently.", 9); }
    for (const [d, t] of MARKS) if (D.depth >= d && !D.said[d]) { D.said[d] = true; if (D.depth < d + 200) say(t, 8); }
    if (s === "bottom") { D.tBottom += h; if (D.fails) { if (D.tBottom > 2400 && !D.failed.leak) { D.failed.leak = true; LOG("ALARM: hydraulic pressure low."); say("A hydraulic leak: oil is clouding the viewport, as it did for Cameron.", 7); } if (D.tBottom > 4200 && !D.failed.arm) { D.failed.arm = true; LOG("FAULT: manipulator."); say("The manipulator arm has failed, as it did on 26 March.", 6); } if (D.tBottom > 6000 && !D.failed.stbd) { D.failed.stbd = true; LOG("FAULT: starboard thrusters offline."); say("All the starboard thrusters have stopped, as they did for Cameron: pushing forward now turns you in a circle. He started up after 2 h 34 min on the bottom.", 9); } } } }
  else if (s === "ascent") { const target = -vRise(D.depth); D.vz += (target - D.vz) * Math.min(1, h / 8); D.depth = Math.max(0, D.depth + D.vz * h);
    if (D.depth < 200 && !D.floatBag) { D.floatBag = true; LOG("Float bag deployed."); say("200 m: the soft-ballast float bag pops out of its hatch (400 kg of lift, filled from a nitrogen bottle).", 6); }
    if (D.depth < 9 && !D.said.strobe) { D.said.strobe = true; LOG("Strobe on."); }
    if (D.depth <= 0) { D.state = "surfaced"; D.surfT = 0; D.vz = 0; LOG("Surface."); say("Splash-up: the sub bobs down about 5 m, comes back and settles upright, in the hole in your room. On 26 March this was about noon; divers fastened float bags, and the crane lifted it onto the deck before the hatch was opened (here the hatch opens in the water so you can climb out).", 10); } }
  else if (s === "surfaced") { D.surfT += rdt; if (D.surfT > 4 && HT.goal === 0) { HT.goal = 1; LIFTS.goal = LIFT_BOT; LOG("Hatch open."); say("The hatch is unbolted and swings open; the lift comes down to it. Turn round and climb out.", 8); drawDash(); } }
  // driving: forward 3 knots at most, turning; the spin while falling (on purpose, to hold its course) and the spiral on the way up (out of sight of your room)
  const sp = 1.5 * fwd; D.yaw -= turn * 0.25 * h; if (((s === "descent" && alt > 50) || s === "ascent") && D.depth > 40) D.yaw += (s === "ascent" ? 0.05 : 0.03) * h;
  if (alt < 60 && s !== "ascent") { D.x += Math.sin(D.yaw) * sp * h; D.z += Math.cos(D.yaw) * sp * h; if (alt < 2.5 && Math.abs(fwd) + Math.abs(st.vert) > 0.2 && Math.random() < 0.3) puff(0.4); }
  // the sub moves down and up; the floor turns and slides under it as it turns and drives (so your room above always lines up with the hole)
  vehPose(); const c = Math.cos(D.yaw), sn = Math.sin(D.yaw); WORLD.rotation.set(0, -D.yaw, 0); WORLD.position.set(-(D.x * c - D.z * sn), SUB_Y0 - FLOOR_D, -(D.x * sn + D.z * c)); WORLD.visible = altitude() < 400;
  TOP.visible = D.depth < 300; SNOW.rotation.y = -D.yaw;
  LEDM.emissiveIntensity = D.lights ? 1.4 : 0; LEDL.intensity = D.lights ? 110 : 0; SPOTL.intensity = D.spot ? 110 : 0;
  BOOMS.forEach(b => { const out = b.userData.kind === "cam" ? D.cam : D.spot; b.userData.out += ((out ? 1 : 0) - b.userData.out) * Math.min(1, rdt * 1.5); b.rotation.x = 1.25 * b.userData.out; b.rotation.z = (b.position.x > 0 ? -1 : 1) * 0.25 * b.userData.out; if (b.userData.kind === "spot") b.userData.head.material.emissiveIntensity = D.spot ? 2 : 0; });
  { const b = BOOMS[1], hd = b.userData.head.getWorldPosition(_v); SPOTL.position.copy(SUB.worldToLocal(hd.clone())); SPOTT.position.copy(SPOTL.position).add(V3(0, -0.8, 1)); }
  SUBX.userData.strobe.material.emissiveIntensity = D.said.strobe && Math.floor(performance.now() / 700) % 2 === 0 ? 3 : 0;
  const ps = SNOW.geometry.attributes.position, mvY = -D.vz * h; for (let i = 0; i < ps.count; i++) { let y = ps.getY(i) - mvY; if (y > 17) y -= 30; if (y < -13) y += 30; ps.setY(i, y); } ps.needsUpdate = true; SNOW.material.opacity = 0.65 * clampN((D.depth - 30) / 200, 0.15, 1) * (altitude() < 30 ? 0.4 : 1);
  for (const g of GLOWS) { if (g.userData.t < 0) { if (D.depth > 200 && D.depth < 5000 && Math.random() < 0.004 * rdt * 60) { g.userData.t = 0; g.position.set((Math.random() - 0.5) * 16, 1 + (Math.random() - 0.3) * 12, 3 + Math.random() * 14); g.scale.setScalar(0.3 + Math.random() * 0.6); g.visible = true; } }
    else { g.userData.t += rdt; const a = g.userData.t < 0.3 ? g.userData.t / 0.3 : Math.max(0, 1 - (g.userData.t - 0.3) / 1.2); g.material.opacity = a; if (g.userData.t > 1.6) { g.userData.t = -1; g.visible = false; } } }
  AMPH.visible = alt < 12 && (D.lights || D.spot); if (AMPH.visible) { const p = AMPH.geometry.attributes.position, U = AMPH.userData; for (let i = 0; i < U.n; i++) { U.ph[i] += rdt * (0.8 + (i % 5) * 0.2); p.setXYZ(i, Math.sin(U.ph[i] * 0.7 + i) * 2.2, 1.2 + Math.sin(U.ph[i] * 1.3 + i * 2) * 1.0 + (i % 4) * 0.5, 3 + Math.cos(U.ph[i] * 0.5 + i) * 2.5); } p.needsUpdate = true; }
  for (const s2 of PLUME) { if (s2.userData.life > 0) { s2.userData.life -= rdt; s2.position.addScaledVector(s2.userData.v, rdt); s2.scale.multiplyScalar(1 + rdt * 0.35); s2.material.opacity = Math.min(0.55, s2.userData.life * 0.08); } else s2.material.opacity = 0; } }
// the water you see: by the depth of your eyes (blue near the surface, black below a few hundred metres)
const ROOMFOG = new THREE.FogExp2(0x1f6a80, 0.07), SEAFOG = new THREE.FogExp2(0x0d5a7a, 0.05);
function waterCol(d) { const k = clampN(d / 700, 0, 1); return new THREE.Color(0x1a7a98).lerp(new THREE.Color(0x01070c), Math.pow(k, 0.6)).lerp(new THREE.Color(0x000000), clampN((d - 700) / 800, 0, 1)); }
function viewStep() { const e = eyeWorld(), eyeD = MP.position.y + WATER_Y - e.y, below = eyeD > 0; setPortal(e.y > MP.position.y + 0.02 && !below);
  if (below) { const col = waterCol(eyeD); SEAFOG.color.copy(col); SEAFOG.density = eyeD < 60 ? 0.035 : 0.045; scene.fog = SEAFOG; scene.background = col; VRT.bg = col; const day = Math.pow(clampN(1 - eyeD / 300, 0, 1), 2); HEMI.intensity = 1.3 * day; SUNL.intensity = 1.2 * day; DAMB.intensity = 0.02 + 1.2 * day; }
  else { scene.fog = ROOMFOG; scene.background = arMode ? null : BG; HEMI.intensity = 1.5; SUNL.intensity = 1.4; DAMB.intensity = 0; VRT.bg = waterCol(Math.max(0, D.depth)); }
  MP.userData.surfDown.visible = below; }
function renderViewport() { if (D.outside) return; const p = SUB.localToWorld(SUBP.sphC.clone().addScaledVector(HATCH_DIR, SUBP.sphR + 0.14)), t = SUB.localToWorld(SUBP.sphC.clone().addScaledVector(HATCH_DIR, SUBP.sphR + 1.2).add(V3(0, -0.3, 0)));
  VCAM.parent && VCAM.parent.remove(VCAM); VCAM.position.copy(p); VCAM.lookAt(t); VCAM.updateMatrixWorld();
  const vis = INSIDE.visible, xv = SUBX.visible; INSIDE.visible = false; SUBX.visible = true; SUBX.userData.sphere.visible = true; HATCH.visible = true; const bg = scene.background, fog = scene.fog; scene.background = VRT.bg || waterCol(D.depth); SEAFOG.color.copy(scene.background); scene.fog = SEAFOG; const xr = renderer.xr.enabled; renderer.xr.enabled = false;
  renderer.setRenderTarget(VRT); renderer.render(scene, VCAM); renderer.setRenderTarget(null); renderer.xr.enabled = xr; scene.background = bg; scene.fog = fog; INSIDE.visible = vis; SUBX.visible = xv;
  VIEWSCR.material.color.setHex(D.fails && D.failed.leak ? 0xb8a890 : 0xffffff); }
function setOutside(on) { D.outside = on; for (const o of INSIDE.children) o.visible = !on; SUBX.visible = on; SUBX.userData.sphere.visible = !on; HATCH.visible = !on; if (on) say("Outside the hull: something Cameron could not do (the sphere has one fist-sized window). You float where the sphere is, with the sub around you.", 7); }

// ---------- the panel on your wrist (headset) and the bar (screen): the lift, time, skipping ahead, settings ----------
const SPEEDS = [[1, "Real time"], [10, "10x"], [60, "60x"], [300, "300x"]];
function skipTo(d, label) { if (mode !== "dive" || D.state === "boarded" || D.state === "surfaced") { say("Get in and start the dive first.", 3); return; } let t = 0, z = 0; while (z < d) { z += vFall(z) * 10; t += 10; } D.depth = Math.min(d, FLOOR_D - 0.5); if (D.state !== "ascent") { D.t = t; D.state = "descent"; D.vz = vFall(D.depth); } for (const [m] of MARKS) if (m <= d) D.said[m] = true; say(`Skipped to ${Math.round(d).toLocaleString()} m: ${label}. On the real dive this was about ${fmtDur(t)} after the release.`, 7); }
const WRIST_ACT = {};
SPEEDS.forEach(([v, n]) => WRIST_ACT["sp" + v] = () => { D.speed = v; say(v === 1 ? "Real time: the descent took 2 h 36 min, the ascent about 70 min." : `Time ${n} faster than the real dive.`, 4); });
const SKIPS = [[1000, "the end of all sunlight"], [3810, "the Titanic's depth"], [6000, "the start of the hadal zone"], [8849, "as deep as Everest is high"], [FLOOR_D - 150, "150 m above the bottom"]];
SKIPS.forEach(([d, l], i) => WRIST_ACT["sk" + i] = () => skipTo(d, l));
WRIST_ACT.surf = () => { if (D.state !== "ascent") { say("Drop the ascent weights first (the red switch).", 3); return; } D.depth = 120; say("Skipped to 120 m below your room, rising.", 4); };
WRIST_ACT.fails = () => { D.fails = !D.fails; say(D.fails ? "Faults as on 26 March: on (a hydraulic leak, the arm, the starboard thrusters)." : "Faults off: everything keeps working.", 4); };
WRIST_ACT.outside = () => { if (mode === "dive") setOutside(!D.outside); };
WRIST_ACT.ldown = () => liftPress("down"); WRIST_ACT.lup = () => liftPress("up"); WRIST_ACT.climbin = climbIn; WRIST_ACT.place = () => { aiming = true; say("Point at the floor where the hole should be and pull the trigger.", 5); };
WRIST_ACT.onlift = () => { DESK.onLift = true; orbit.on = false; camera.position.copy(MP.localToWorld(V3(0, LIFTS.y + 1.6, PLAT.z + 0.15))); yaw = MP.rotation.y; pitch = -0.25; drawBar(); };
WRIST_ACT.offlift = () => { if (Math.abs(LIFTS.y) > 0.05) { say("Ride the lift up first.", 3); return; } DESK.onLift = false; orbit.on = true; drawBar(); };
const DESK = { onLift: false };
function wristItems() { const L = [];
  if (mode === "dive") { SPEEDS.forEach(([v, n]) => L.push(["sp" + v, (D.speed === v ? "> " : "") + n, "#9ad0f0"])); SKIPS.forEach(([d, l], i) => L.push(["sk" + i, "Skip: " + l, "#c8a070"])); L.push(["surf", "Skip: near the surface", "#c8a070"], ["outside", D.outside ? "Back inside the sphere" : "See outside the hull (not possible for real)", "#e0a0a0"], ["fails", D.fails ? "Faults as on the day: on" : "Faults as on the day: off", "#a9c6d4"]); if (D.state === "surfaced" && !renderer.xr.isPresenting) L.push(["out", "Climb out", "#ffe9a8"]); }
  else { if (!renderer.xr.isPresenting) { if (!DESK.onLift) L.push(["onlift", "Step onto the lift", "#ffe9a8"]); else { L.push(["ldown", "Lift: DOWN", "#9ad0f0"], ["lup", "Lift: UP", "#9ad0f0"]); if (Math.abs(LIFTS.y - LIFT_BOT) < 0.05) L.push(["climbin", "Climb in through the hatch", "#ffe9a8"]); if (Math.abs(LIFTS.y) < 0.05) L.push(["offlift", "Step off the lift", "#a9c6d4"]); } }
    else { L.push(["ldown", "Lift: DOWN", "#9ad0f0"], ["lup", "Lift: UP", "#9ad0f0"]); if (arMode) L.push(["place", "Move the hole", "#a9c6d4"]); } }
  return L; }
const PANEL = canvasPanel(960, 520, 0.27, 0.146); PANEL.me.material.depthTest = false; PANEL.me.renderOrder = 60; PANEL.me.visible = false;
let HOVER = null, panelKey = "";
function drawPanel() { const items = wristItems(), key = items.map(i => i[1]).join("|") + HOVER + D.state + Math.round(D.depth / 50); if (key === panelKey) return; panelKey = key; const g = PANEL.c.getContext("2d"), W = 960, H = 520; g.clearRect(0, 0, W, H); g.fillStyle = "rgba(8,20,30,.92)"; g.beginPath(); g.roundRect(0, 0, W, H, 18); g.fill();
  g.fillStyle = "#ffe9a8"; g.font = "bold 28px -apple-system,sans-serif"; g.fillText(mode === "dive" ? `${Math.round(D.depth).toLocaleString()} m  ·  ${D.state}` : "DEEPSEA CHALLENGER in your room", 18, 38);
  PANEL.btn = []; items.forEach(([id, lab, col], i) => { const c = i % 3, r = Math.floor(i / 3), x = 12 + c * 314, y = 58 + r * 74, w = 302, h = 64; PANEL.btn.push({ id, x, y, w, h }); g.fillStyle = HOVER === "w:" + id ? "#3e5a6e" : "#1c2e3a"; g.beginPath(); g.roundRect(x, y, w, h, 10); g.fill(); g.fillStyle = col; g.font = "600 22px -apple-system,sans-serif"; wrapT(g, lab, x + 12, y + 28, w - 20, 24, 2); });
  PANEL.t.needsUpdate = true; }
const BAR = document.createElement("div"); BAR.style.cssText = "position:fixed;left:0;right:0;bottom:0;z-index:3;background:rgba(10,24,36,.92);padding:7px 10px;display:none;flex-wrap:wrap;gap:6px 8px;font:13px -apple-system,sans-serif"; document.body.appendChild(BAR);
let barKey = ""; function drawBar() { const items = wristItems(), key = items.map(i => i[0] + i[1]).join(); if (key === barKey) return; barKey = key; BAR.innerHTML = ""; for (const [id, lab, col] of items) { const b = document.createElement("button"); b.textContent = lab; b.style.cssText = `font:600 13px -apple-system,sans-serif;padding:6px 10px;border:0;border-radius:7px;background:#243846;color:${col};cursor:pointer`; b.onclick = e => { e.stopPropagation(); press(id); barKey = ""; drawBar(); }; BAR.appendChild(b); } }

// ---------- input: screen ----------
const keys = {}; let started = false, yaw = 0, pitch = 0, drag = null; const orbit = { on: true, yaw: 0.6, pitch: 0.5, dist: 6.5 };
addEventListener("keydown", e => { keys[e.code] = true; if (!started) return; if (e.code === "KeyO" && mode === "dive") press("outside"); for (const [k, v] of [["Digit1", 1], ["Digit2", 10], ["Digit3", 60], ["Digit4", 300]]) if (e.code === k && mode === "dive") press("sp" + v); });
addEventListener("keyup", e => keys[e.code] = false);
renderer.domElement.addEventListener("pointerdown", e => { if (!started) return; drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; });
addEventListener("pointermove", e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; if (mode === "room" && orbit.on) { orbit.yaw -= dx * 0.005; orbit.pitch = clampN(orbit.pitch + dy * 0.005, -0.6, 1.4); } else { yaw -= dx * 0.004; pitch = clampN(pitch - dy * 0.004, -1.3, 1.3); } });
addEventListener("pointerup", e => { if (drag && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 5 && e.target === renderer.domElement) { const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1), camera); clickRay(rc.ray); } drag = null; });
addEventListener("wheel", e => { orbit.dist = clampN(orbit.dist * (1 + Math.sign(e.deltaY) * 0.08), 2, 16); });
function panelHit(P, ray, pre) { const h = new THREE.Raycaster(ray.origin, ray.direction).intersectObject(P.me, false)[0]; if (!h || !h.uv) return null; const x = h.uv.x * P.c.width, y = (1 - h.uv.y) * P.c.height, b = P.btn.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h); return { id: b ? pre + b.id : null, d: h.distance, p: h.point }; }
function liftHit(ray) { const h = new THREE.Raycaster(ray.origin, ray.direction, 0, 4).intersectObjects(LIFTS.btn, false)[0]; return h ? { id: "l:" + h.object.userData.lift, d: h.distance, p: h.point } : null; }
function infoHit(ray) { const roots = mode === "dive" ? [D.outside ? DIVE : INSIDE] : [TOP]; const h = new THREE.Raycaster(ray.origin, ray.direction, 0, 20).intersectObjects(roots, true).find(h => { let o = h.object; while (o && !o.userData.info) o = o.parent; return !!o; }); if (!h) return null; let o = h.object; while (o && !o.userData.info) o = o.parent; return { info: o.userData.info, d: h.distance }; }
function clickRay(ray) { const hits = [mode === "dive" ? panelHit(DASH, ray, "d:") : null, renderer.xr.isPresenting ? panelHit(PANEL, ray, "w:") : null, mode === "room" ? liftHit(ray) : null].filter(Boolean).filter(h => h.id).sort((a, b) => a.d - b.d);
  if (hits.length) { const id = hits[0].id; if (id.startsWith("l:")) liftPress(id.slice(2)); else press(id.slice(2)); return; }
  if (mode === "room" && Math.abs(LIFTS.y - LIFT_BOT) < 0.05) { const hh = new THREE.Raycaster(ray.origin, ray.direction, 0, 3).intersectObject(SUB_DN, true)[0] || new THREE.Raycaster(ray.origin, ray.direction, 0, 3).intersectObject(SUB_UP, true)[0]; if (hh && hh.point.distanceTo(MP.localToWorld(HATCH_P.clone())) < 0.5) { if (renderer.xr.isPresenting) say("Lean in through the hatch, head first.", 4); else climbIn(); return; } }
  const ih = infoHit(ray); if (ih) say(ih.info[0] + ": " + ih.info[1], 10); }
function stick() { const o = { fwd: 0, turn: 0, vert: 0 }; if (!renderer.xr.isPresenting) { o.fwd = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0); o.turn = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0); o.vert = (keys.KeyR ? 1 : 0) - (keys.KeyF ? 1 : 0); return o; }
  for (const src of renderer.xr.getSession().inputSources) { const gp = src.gamepad; if (!gp) continue; const ax = gp.axes.length >= 4 ? [gp.axes[2], gp.axes[3]] : [gp.axes[0], gp.axes[1]], dz = v => Math.abs(v) < 0.15 ? 0 : v;
    if (src.handedness === "right") { o.fwd = -dz(ax[1]); o.turn = dz(ax[0]); } else o.vert = -dz(ax[1]); } return o; }

// ---------- headsets ----------
let arMode = false, aiming = false; const MRS = { on: false, fitted: false, t0: 0 };
function windowsFromPlanes(frame, ref) { const W = []; frame.detectedPlanes.forEach(P => { if (!/window/i.test(P.semanticLabel || "")) return; const pose = frame.getPose(P.planeSpace, ref); if (!pose) return; const m = new THREE.Matrix4().fromArray(pose.transform.matrix);
    const pts = P.polygon.map(q => V3(q.x, q.y, q.z).applyMatrix4(m)); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const n = V3(0, 1, 0).transformDirection(m).setY(0).normalize(), t = V3(-n.z, 0, n.x), c0 = V3().setFromMatrixPosition(m);
    for (const p of pts) { const u = p.clone().sub(c0).dot(t); x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    const c = c0.clone().addScaledVector(t, (x0 + x1) / 2); c.y = 0; if (n.dot(V3(ROOM.cx - c.x, 0, ROOM.cz - c.z)) < 0) n.negate(); W.push({ c: c.addScaledVector(n, 0.02), n, w: x1 - x0, y0, y1 }); }); return W; }
function roomFromPlanes(frame, ref, head) { const L = []; let ceil = null;
  frame.detectedPlanes.forEach(P => { const pose = frame.getPose(P.planeSpace, ref); if (!pose) return; L.push({ label: P.semanticLabel || "", polygon: P.polygon, m: new THREE.Matrix4().fromArray(pose.transform.matrix) }); });
  const flat = p => p.polygon.map(q => V3(q.x, 0, q.z).applyMatrix4(p.m)), inside = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i].z > z) !== (P[j].z > z) && x < (P[j].x - P[i].x) * (z - P[i].z) / (P[j].z - P[i].z) + P[i].x) c = !c; return c; };
  const myFloor = L.filter(p => /floor/i.test(p.label)).map(flat).find(P => inside(P, head.x, head.z)), myCeil = L.filter(p => /ceiling/i.test(p.label)).find(p => inside(flat(p), head.x, head.z)); if (myCeil) ceil = V3().setFromMatrixPosition(myCeil.m).y;
  return myFloor ? { walls: polyWalls(myFloor), ceil } : null; }
function polyWalls(P) { const n = P.length; let cx = 0, cz = 0; for (const q of P) { cx += q.x / n; cz += q.z / n; } const out = []; for (let k = 0; k < n; k++) { const A = P[k], B = P[(k + 1) % n], dx = B.x - A.x, dz = B.z - A.z, l = Math.hypot(dx, dz); if (l < 0.25) continue; let nx = -dz / l, nz = dx / l; if (nx * (cx - (A.x + B.x) / 2) + nz * (cz - (A.z + B.z) / 2) < 0) { nx = -nx; nz = -nz; } out.push({ a: [A.x, A.z], b: [B.x, B.z], n: [nx, nz] }); } return out; }
function tryFit() { const fr = renderer.xr.getFrame(), ref = renderer.xr.getReferenceSpace(); if (!fr || !ref || !fr.detectedPlanes || !fr.detectedPlanes.size) return false; const R = roomFromPlanes(fr, ref, eyeWorld()); if (!R || R.walls.length < 3) return false;
  ROOM.walls = R.walls.slice(0, 8); ROOM.H = R.ceil && R.ceil > 2 ? R.ceil : 2.5; let cx = 0, cz = 0, n = 0; for (const w of R.walls) { cx += w.a[0] + w.b[0]; cz += w.a[1] + w.b[1]; n += 2; } ROOM.cx = cx / n; ROOM.cz = cz / n; ROOM.windows = windowsFromPlanes(fr, ref); ROOM.src = "your room scan";
  fitTop(); MRS.fitted = true; say(`A hole onto the open ocean over the Challenger Deep is in the middle of your floor, the sub floating upright in it${ROOM.windows.length ? `; dive-control gear stands in front of your ${ROOM.windows.length === 1 ? "window" : ROOM.windows.length + " windows"}` : ""}. Step onto the lift beside it and press DOWN on its box (or on your wrist).`, 12); return true; }
const VRB = document.getElementById("vr"), ARB = document.createElement("button"); ARB.style.cssText = "display:none;position:fixed;left:50%;transform:translateX(-50%);top:18px;z-index:5;padding:16px 28px;font:700 19px -apple-system,sans-serif;border:0;border-radius:10px;background:#2e5a7a;color:#fff;cursor:pointer"; document.body.appendChild(ARB);
async function enterXR(m) { let s; try { s = await navigator.xr.requestSession(m, { optionalFeatures: ["local-floor", "bounded-floor", "plane-detection"] }); } catch (err) { begin(); say("The headset would not start (" + (err.message || err) + ").", 10); return; }
  renderer.xr.setReferenceSpaceType("local-floor"); await renderer.xr.setSession(s); arMode = m === "immersive-ar"; started = false; begin(); camera.position.set(0, 0, 0); camera.rotation.set(0, 0, 0); scene.attach(rig); rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); orbit.on = false; DESK.onLift = false;
  MRS.on = arMode; MRS.fitted = false; MRS.t0 = performance.now(); FAKE.visible = !arMode; PANEL.me.visible = true; BAR.style.display = "none"; MSG.style.display = "none";
  if (arMode) { ROOM.walls = []; ROOM.windows = []; ROOM.cx = 0; ROOM.cz = -2.3; ROOM.H = 2.5; fitTop(); } else { buildFake(); fitTop(); }
  s.addEventListener("end", () => { arMode = false; MRS.on = false; PANEL.me.visible = false; BAR.style.display = "flex"; if (mode === "dive") unboard(); scene.attach(rig); rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); FAKE.visible = true; buildFake(); fitTop(); orbit.on = true; camera.position.set(0, 1.6, 4); }); }
if (navigator.xr) { navigator.xr.isSessionSupported("immersive-ar").then(ok => { if (ok) { ARB.textContent = "Mixed reality: the sub in your room"; ARB.style.display = "block"; ARB.onclick = e => { e.stopPropagation(); enterXR("immersive-ar"); }; } }).catch(() => {});
  navigator.xr.isSessionSupported("immersive-vr").then(ok => { if (ok && VRB) { VRB.textContent = "VR (a pretend room)"; VRB.style.display = "block"; VRB.onclick = () => enterXR("immersive-vr"); } }).catch(() => {}); }
[0, 1].forEach(i => { const g = renderer.xr.getControllerGrip(i); rig.add(g); g.addEventListener("connected", e => { if (e.data.handedness === "left") { PANEL.me.position.set(0, 0.07, 0.05); PANEL.me.rotation.set(-1.0, 0, 0); g.add(PANEL.me); } }); });
const _pm = new THREE.Matrix4();
const CTRL = [0, 1].map(i => { const c = renderer.xr.getController(i); rig.add(c); c.addEventListener("connected", e => { c.userData.hand = e.data.handedness; });
  c.addEventListener("selectstart", () => { if (c.userData.hand !== "right") return; if (HOVER) { if (HOVER.startsWith("l:")) liftPress(HOVER.slice(2)); else press(HOVER.slice(2)); return; } if (aiming && aimP) { aiming = false; MARK.visible = false; placeHole(aimP.x, aimP.z - HOLE.z, MP.rotation.y); return; }
    _pm.identity().extractRotation(c.matrixWorld); clickRay(new THREE.Ray(V3().setFromMatrixPosition(c.matrixWorld), V3(0, 0, -1).applyMatrix4(_pm))); });
  const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(0, 0, 0), V3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xffe9a8, depthTest: false })); ln.renderOrder = 70; ln.scale.z = 3; c.add(ln); c.userData.line = ln;
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.004, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe9a8, depthTest: false })); dot.renderOrder = 71; dot.visible = false; scene.add(dot); c.userData.dot = dot; return c; });
const MARK = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.36, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe9a8, depthTest: false })); MARK.visible = false; scene.add(MARK); let aimP = null;
function xrInput() { const rc = CTRL.find(c => c.userData.hand === "right"); HOVER = null; for (const c of CTRL) c.userData.dot.visible = false; if (!rc) return; _pm.identity().extractRotation(rc.matrixWorld); const ray = new THREE.Ray(V3().setFromMatrixPosition(rc.matrixWorld), V3(0, 0, -1).applyMatrix4(_pm));
  const hits = [panelHit(PANEL, ray, "w:"), mode === "dive" ? panelHit(DASH, ray, "d:") : liftHit(ray)].filter(h => h && h.id).sort((a, b) => a.d - b.d), h = hits[0];
  if (h) { HOVER = h.id; rc.userData.line.scale.z = h.d / rc.matrixWorld.getMaxScaleOnAxis(); rc.userData.dot.visible = true; rc.userData.dot.position.copy(h.p); } else rc.userData.line.scale.z = mode === "dive" ? 0.5 : 3;
  MARK.visible = false; aimP = null; if (aiming && !h && ray.direction.y < -0.05) { aimP = ray.origin.clone().addScaledVector(ray.direction, ray.origin.y / -ray.direction.y); MARK.visible = true; MARK.position.set(aimP.x, 0.01, aimP.z); } }
// your body in the headset: riding the lift, leaning in through the hatch, sitting down, leaning out again, back up into your room
function xrBody(dt) { const e = eyeWorld();
  if (mode === "room") { const sc = MP.localToWorld(SUBP.sphC.clone().add(V3(0, SUB_Y0, 0)));
    if (onLiftXZ(e) && (Math.abs(rig.position.y - MP.position.y - LIFTS.y) < 0.4 || LIFTS.goal !== null)) rig.position.y = MP.position.y + LIFTS.y;
    else if (rig.position.y < MP.position.y - 0.05 && !onLiftXZ(e)) { /* stepped off the lift under water: back onto it */ rig.position.y = MP.position.y + LIFTS.y; }
    if (Math.abs(LIFTS.y - LIFT_BOT) < 0.05 && e.distanceTo(sc) < SUBP.sphRi - 0.1) board();
    if (LIFTS.y > -0.02 && LIFTS.goal === null && (Math.abs(rig.position.x) > 0.001 || Math.abs(rig.position.z) > 0.001)) { rig.position.x *= Math.max(0, 1 - dt * 2); rig.position.z *= Math.max(0, 1 - dt * 2); if (Math.hypot(rig.position.x, rig.position.z) < 0.01) rig.position.set(0, rig.position.y, 0); } }
  else { // after the hatch shuts, your head is brought to the pilot's (you choose which way to face)
    if (SEAT.glide === -1 && HT.t < 0.05) { const want = HEAD.clone().add(V3(0, SUB_Y0, 0)), now = VEH.worldToLocal(e.clone()); SEAT.from = rig.position.clone(); SEAT.to = rig.position.clone().add(want.sub(now)); SEAT.glide = 0; }
    if (SEAT.glide >= 0 && SEAT.glide < 1) { SEAT.glide = Math.min(1, SEAT.glide + dt / 1.2); const u = SEAT.glide * SEAT.glide * (3 - 2 * SEAT.glide); rig.position.lerpVectors(SEAT.from, SEAT.to, u); }
    if (D.state === "surfaced" && HT.t > 0.95) { const sc = SUB.localToWorld(SUBP.sphC.clone()); if (e.distanceTo(sc) > SUBP.sphR + 0.12) unboard(); } } }

// ---------- start ----------
function begin() { if (started) return; started = true; document.getElementById("intro")?.classList.add("gone"); if (!renderer.xr.isPresenting) { BAR.style.display = "flex"; buildFake(); fitTop(); drawBar(); say("DEEPSEA CHALLENGER floats in a hole onto the open ocean in the floor, over the Challenger Deep. Step onto the lift, ride it down to the hatch and climb in. Drag to look round.", 9); } }
document.getElementById("intro")?.addEventListener("click", () => begin());
placeSubInHole(); setHatchT(SUB, 1); setHatchT(SUB_UP.userData.g, 1); setHatchT(SUB_DN.userData.g, 1); buildFake(); fitTop(); drawDash(); camera.position.set(0, 1.6, 4);
const clock = new THREE.Clock(); let frame = 0;
renderer.setAnimationLoop(() => { const rdt = Math.min(clock.getDelta(), 0.1); frame++; const xr = renderer.xr.isPresenting;
  liftStep(rdt); pathStep(rdt); MP.userData.surfTex.offset.x += rdt * 0.01;
  if (HT.t !== HT.goal) { HT.t += Math.sign(HT.goal - HT.t) * Math.min(Math.abs(HT.goal - HT.t), rdt / 1.6); setHatchT(SUB, HT.t); }
  if (xr) { if (MRS.on && !MRS.fitted && performance.now() - MRS.t0 > 800 && frame % 30 === 0) tryFit(); xrInput(); xrBody(rdt); drawPanel(); }
  if (mode === "room") { if (!xr) { if (orbit.on && PATH.t < 0) { const c = MP.localToWorld(V3(0, 0.3, HOLE.z)); camera.position.set(c.x + Math.sin(orbit.yaw) * Math.cos(orbit.pitch) * orbit.dist, c.y + Math.sin(orbit.pitch) * orbit.dist, c.z + Math.cos(orbit.yaw) * Math.cos(orbit.pitch) * orbit.dist); camera.lookAt(c); }
      else { if (DESK.onLift && PATH.t < 0) camera.position.copy(MP.localToWorld(V3(0, LIFTS.y + 1.6, PLAT.z + 0.15))); camera.rotation.set(pitch, yaw, 0, "YXZ"); } } }
  else { diveStep(rdt, rdt); if (!xr && PATH.t < 0) camera.rotation.set(pitch, yaw, 0, "YXZ"); else if (!xr) camera.rotation.set(pitch, yaw, 0, "YXZ"); if (!IS_HEADSET || frame % 2 === 0) renderViewport(); if (frame % 6 === 0) drawTouch(); if (frame % 20 === 0) drawDash(); }
  if (!xr && frame % 15 === 0) drawBar();
  viewStep();
  if (msgT > 0) { msgT -= rdt; if (msgT <= 0) { MSG.style.display = "none"; TOAST.m.visible = false; } }
  renderer.render(scene, camera); });
