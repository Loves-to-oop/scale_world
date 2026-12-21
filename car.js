// car.js -- a see-through car, in your room (mixed reality) or a studio: a front-engined, rear-wheel-drive saloon of ordinary
// proportions (about 4.35 m long, 2.57 m wheelbase) standing on a rolling road (a chassis dynamometer), so its rear wheels can drive
// while it stays put. Its body is glass, and so are the engine block, cylinder head and gearbox casing: every moving part is shown and
// works - the four-stroke cycle in each cylinder, the clutch, the gears of a five-speed manual box, the driveshaft and differential - and
// the fuel, air, exhaust, coolant, oil, electricity and brake fluid move through their systems. Start it, drive it, slow time down.
// Frame: x forward, y up, z to the car's right; ground y = 0; the origin midway between the axles. Units: metres, seconds.
const IS_HEADSET = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight); renderer.xr.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.localClippingEnabled = true;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.01, 200), rig = new THREE.Group(); rig.add(camera); scene.add(rig);
const BG = new THREE.Color(0x1a1d22); scene.background = BG;
addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clampN = THREE.MathUtils.clamp, lerpN = THREE.MathUtils.lerp, TAU = Math.PI * 2;
const sstep = (x, a, b) => { const t = clampN((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// lights: a soft studio (in mixed reality, the same, so the parts read against your room)
scene.add(new THREE.HemisphereLight(0xffffff, 0x404850, 1.6));
const KEY = new THREE.DirectionalLight(0xffffff, 2.2); KEY.position.set(3, 6, 4); scene.add(KEY);
const FILL = new THREE.DirectionalLight(0xbfd4ff, 0.8); FILL.position.set(-4, 3, -3); scene.add(FILL);

// the studio floor (hidden in mixed reality: your own floor is there)
const STUDIO = new THREE.Group(); scene.add(STUDIO);
{ const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d"); g.fillStyle = "#2a2e34"; g.fillRect(0, 0, 512, 512); g.strokeStyle = "#3a4048"; g.lineWidth = 2;
  for (let k = 0; k <= 512; k += 64) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 512); g.stroke(); g.beginPath(); g.moveTo(0, k); g.lineTo(512, k); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(20, 20); t.colorSpace = THREE.SRGBColorSpace;
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 })); STUDIO.add(fl); }

// the car, in its own group (moved and scaled as a whole in mixed reality)
const CAR = new THREE.Group(); scene.add(CAR);
// each system its own group, so it can be shown alone or hidden
const SYS = {}; const SYSN = { body: "Body and cabin", engine: "Engine", drive: "Clutch, gearbox and driveline", fuel: "Fuel", air: "Air intake", exhaust: "Exhaust", cooling: "Cooling",
  oil: "Lubrication", elec: "Electrics", brakes: "Brakes", steer: "Steering", susp: "Suspension and wheels", dyno: "Rolling road" };
for (const k in SYSN) { SYS[k] = new THREE.Group(); SYS[k].name = k; CAR.add(SYS[k]); }
// every part a visitor can point at: { name, sys, info }, kept on the mesh, found by the pointer
const PARTS = [], SIM_PARTS = {};
function part(mesh, sys, name, info) { mesh.userData.part = { name, sys, info }; PARTS.push(mesh); return mesh; }

// materials, by what the part is made of and which system it belongs to (colours are a key, as in a cutaway drawing)
const MAT = {
  steel: new THREE.MeshStandardMaterial({ color: 0xb8bec6, metalness: 0.85, roughness: 0.32 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x3a3e44, metalness: 0.6, roughness: 0.45 }),
  iron: new THREE.MeshStandardMaterial({ color: 0x6e7278, metalness: 0.7, roughness: 0.55 }),
  alu: new THREE.MeshStandardMaterial({ color: 0xd4d8dc, metalness: 0.7, roughness: 0.35 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xc8a050, metalness: 0.8, roughness: 0.35 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x1c1d1f, roughness: 0.85 }),
  gear: new THREE.MeshStandardMaterial({ color: 0xa0a8b0, metalness: 0.9, roughness: 0.28 }),
  gearHot: new THREE.MeshStandardMaterial({ color: 0xffc040, metalness: 0.6, roughness: 0.3, emissive: 0x402800 }),
  fuel: new THREE.MeshStandardMaterial({ color: 0xe8c020, roughness: 0.4 }),
  cool: new THREE.MeshStandardMaterial({ color: 0x30a8e8, roughness: 0.4 }),
  exh: new THREE.MeshStandardMaterial({ color: 0x9a6a50, metalness: 0.6, roughness: 0.5 }),
  oil: new THREE.MeshStandardMaterial({ color: 0xc88a20, roughness: 0.4 }),
  elec: new THREE.MeshStandardMaterial({ color: 0x404040, roughness: 0.5 }),
  red: new THREE.MeshStandardMaterial({ color: 0xc83020, roughness: 0.45 }),
  ceramic: new THREE.MeshStandardMaterial({ color: 0xf0ece4, roughness: 0.5 }),
  belt: new THREE.MeshStandardMaterial({ color: 0x202224, roughness: 0.8 }),
  friction: new THREE.MeshStandardMaterial({ color: 0x5a4a3a, roughness: 0.95 }),
  seat: new THREE.MeshStandardMaterial({ color: 0x404a58, roughness: 0.9, transparent: true, opacity: 0.35, depthWrite: false }) };
// glass: for the body and the castings that would hide the works (engine block, head, gearbox and axle casings): see-through, with a
// faint tint and bright edges where you look across the surface (a Fresnel rim), so the shapes still read
function glassMat(tint, op = 0.12) { const m = new THREE.MeshPhysicalMaterial({ color: tint, roughness: 0.08, metalness: 0.0, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", "float rim = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 3.0);\n diffuseColor.a = clamp(diffuseColor.a + rim * 0.55, 0.0, 0.9); outgoingLight += vec3(0.25, 0.32, 0.4) * rim;\n#include <opaque_fragment>"); };
  m.userData.base = op; return m; }
const GLASS = { body: glassMat(0xa8c8e0, 0.1), block: glassMat(0xc0c8d0, 0.13), head: glassMat(0xc8ccd4, 0.12), box: glassMat(0xd0d0c8, 0.12), sump: glassMat(0xd8c090, 0.14), tank: glassMat(0xf0e090, 0.16), rad: glassMat(0x80b8e0, 0.25) };

// geometry helpers
const I4 = new THREE.Matrix4();
function cyl(r0, r1, a, b, seg = 16, mat = MAT.steel) { const d = b.clone().sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, d.length(), seg), mat);
  m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); return m; }
function box(w, h, d, x, y, z, mat) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; }
function ball(r, x, y, z, mat, seg = 12) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(6, seg * 0.7 | 0)), mat); m.position.set(x, y, z); return m; }
// a pipe or hose along points (Catmull-Rom), and the curve itself (for things flowing along it)
function pipe(pts, r, mat, seg = 48) { const c = new THREE.CatmullRomCurve3(pts, false, "centripetal"); const m = new THREE.Mesh(new THREE.TubeGeometry(c, seg, r, 8, false), mat); m.userData.curve = c; return m; }
// a spur gear: a disc with teeth round its rim (z = its axis), r its pitch radius, w its width
function gearGeo(r, w, teeth, hub = 0.25) { const sh = new THREE.Shape(), n = teeth, ro = r + Math.min(0.006, r * 0.08), ri = r - Math.min(0.006, r * 0.08);
  for (let k = 0; k < n; k++) { const a0 = k / n * TAU, a1 = (k + 0.25) / n * TAU, a2 = (k + 0.5) / n * TAU, a3 = (k + 0.75) / n * TAU;
    if (k === 0) sh.moveTo(Math.cos(a0) * ri, Math.sin(a0) * ri); sh.lineTo(Math.cos(a1) * ro, Math.sin(a1) * ro); sh.lineTo(Math.cos(a2) * ro, Math.sin(a2) * ro); sh.lineTo(Math.cos(a3) * ri, Math.sin(a3) * ri); sh.lineTo(Math.cos((k + 1) / n * TAU) * ri, Math.sin((k + 1) / n * TAU) * ri); }
  const hole = new THREE.Path(); hole.absarc(0, 0, r * hub, 0, TAU, true); sh.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false, curveSegments: 4 }); g.translate(0, 0, -w / 2); return g; }

// a coil spring: a helix of wire (radius r, length len along y from 0, turns, wire radius)
function helixGeo(r, len, turns, wire) { const pts = []; for (let k = 0; k <= turns * 24; k++) { const a = k / 24 * TAU; pts.push(V3(Math.cos(a) * r, k / (turns * 24) * len, Math.sin(a) * r)); }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 24, wire, 5, false); }
// ---------- the body: a glass shell, lofted from the side profile and plan of a four-door saloon ----------
// cross-sections along x: [x, bottom of the sides, top (roofline) height, half-width at the shoulder, half-width at the top]
const BODY_PROFILE = [[2.17, 0.30, 0.56, 0.68, 0.55], [2.12, 0.22, 0.72, 0.80, 0.70], [1.95, 0.2, 0.82, 0.83, 0.75], [1.5, 0.2, 0.9, 0.84, 0.76], [0.95, 0.2, 0.95, 0.84, 0.74], [0.6, 0.2, 1.32, 0.84, 0.62],
  [0.25, 0.2, 1.40, 0.84, 0.6], [-0.4, 0.2, 1.41, 0.84, 0.6], [-0.95, 0.2, 1.34, 0.84, 0.62], [-1.35, 0.2, 1.02, 0.84, 0.74], [-1.85, 0.22, 0.98, 0.83, 0.74], [-2.1, 0.26, 0.92, 0.80, 0.68], [-2.18, 0.34, 0.78, 0.72, 0.6]];
{ const secs = [], M = 28; for (const [x, yb, yt, ws, wt] of BODY_PROFILE) { const pts = [];
    for (let j = 0; j < M; j++) { const a = j / M * TAU, s = Math.sin(a), c = Math.cos(a);   // round the section: top (s > 0) narrows to the roof, bottom flat
      const up = s > 0, hw = up ? lerpN(ws, wt, Math.pow(s, 2)) : ws * (0.97 + 0.03 * (1 + s)), yy = up ? lerpN((yb + yt) * 0.5 - 0.05, yt, Math.pow(s, 0.6)) : lerpN((yb + yt) * 0.5 - 0.05, yb, Math.pow(-s, 0.5));
      pts.push([c * hw, yy]); } secs.push({ x, pts }); }
  const pos = [], idx = []; for (const s of secs) for (const [z, y] of s.pts) pos.push(s.x, y, z);
  for (let i = 0; i < secs.length - 1; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + (j + 1) % M; idx.push(a, b, a + M, b, b + M, a + M); }
  for (const [i, flip] of [[0, false], [secs.length - 1, true]]) { const c0 = pos.length / 3; pos.push(secs[i].x, 0.55, 0); for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + (j + 1) % M; if (flip) idx.push(c0, a, b); else idx.push(c0, b, a); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  SYS.body.add(part(new THREE.Mesh(g, GLASS.body), "body", "The body shell", "A steel monocoque: the body is the frame. Here it is shown as glass. Its floor pan, sills, pillars and roof form one stiff box that carries the engine, suspension and passengers and, in a crash, crumples at the front and back while the cabin keeps its shape."));
  // the cabin: seats, dashboard, pedals, steering wheel (the controls you work are here)
  for (const [x, z] of [[-0.05, -0.37], [-0.05, 0.37]]) { SYS.body.add(box(0.5, 0.1, 0.48, x, 0.42, z, MAT.seat)); SYS.body.add(box(0.12, 0.62, 0.46, x - 0.27, 0.72, z, MAT.seat)); }
  SYS.body.add(box(0.55, 0.12, 1.3, -0.95, 0.45, 0, MAT.seat)); SYS.body.add(box(0.14, 0.55, 1.3, -1.2, 0.72, 0, MAT.seat));
  SYS.body.add(part(box(0.25, 0.22, 1.45, 0.62, 0.8, 0, MAT.seat), "body", "The dashboard", "The dashboard: the instruments (speed, engine speed, coolant temperature, fuel), the heater, and behind it the engine control unit (ECU), the computer that times the fuel injection and the sparks.")); }
// ---------- the engine: a 1.8-litre inline four, four-stroke, petrol, mounted lengthwise behind the front axle ----------
// bore 84 mm, stroke 81 mm, connecting rods 140 mm; firing order 1-3-4-2; two valves per cylinder (intake on the left, exhaust on the right),
// two overhead camshafts turning at half the crank's speed, driven by a toothed belt from the crank's nose.
const ENG = { cy: 0.40, r: 0.0405, l: 0.14, bore: 0.084, pitch: 0.091, x1: 1.40, deck: 0, cyls: [], phase: [0, Math.PI, Math.PI, 0], fire: [0, 540, 180, 360] };
// (fire: each cylinder's offset in the 720° cycle, so cylinder 1 fires at 0°, 3 at 180°, 4 at 360°, 2 at 540°)
ENG.deck = ENG.cy + ENG.r + ENG.l + 0.034;
const cylX = i => ENG.x1 - i * ENG.pitch;
{ const E = SYS.engine, cy = ENG.cy, xa = cylX(3) - 0.07, xb = cylX(0) + 0.07, L = xb - xa;
  // the block and head, glass; the cylinder bores drawn as faint sleeves so you see where each piston runs
  E.add(part(box(L, ENG.deck - (cy - 0.1), 0.3, (xa + xb) / 2, (ENG.deck + cy - 0.1) / 2, 0, GLASS.block), "engine", "The cylinder block", "Cast iron or aluminium: the four cylinders, bored smooth, with water passages around them for the coolant and oil galleries to the bearings. The crankshaft turns in bearings along its bottom. (Shown as glass.)"));
  E.add(part(box(L, 0.12, 0.28, (xa + xb) / 2, ENG.deck + 0.06, 0, GLASS.head), "engine", "The cylinder head", "Bolted on top of the block over a thin gasket: it closes the cylinders, holds the valves, spark plugs and camshafts, and carries the ports that lead air in and exhaust out. (Shown as glass.)"));
  E.add(part(box(L, 0.05, 0.26, (xa + xb) / 2, ENG.deck + 0.145, 0, GLASS.head), "engine", "The camshaft cover", "A light cover over the camshafts and valve springs, keeping the oil in."));
  for (let i = 0; i < 4; i++) E.add(cyl(ENG.bore / 2 + 0.003, ENG.bore / 2 + 0.003, V3(cylX(i), cy + 0.06, 0), V3(cylX(i), ENG.deck, 0), 20, glassMat(0xe0e4ea, 0.1)));
  // the crankshaft: main journals on the axis, throws (crankpins) offset by the stroke's half, webs between; counterweights opposite the pins
  const crank = new THREE.Group(); crank.position.set(0, cy, 0); E.add(crank); ENG.crank = crank;
  crank.add(part(cyl(0.026, 0.026, V3(xa - 0.02, 0, 0), V3(xb + 0.06, 0, 0), 16, MAT.steel), "engine", "The crankshaft", "Turns the pistons' up-and-down into rotation. Each piston's connecting rod pushes on a crankpin set off from the shaft's axis by half the stroke, so a push down turns the shaft. Pins 1 and 4 are on one side, 2 and 3 on the other, so the pistons balance each other and the firing comes evenly, every half turn."));
  for (let i = 0; i < 4; i++) { const ph = ENG.phase[i], py = Math.cos(ph) * ENG.r, pz = Math.sin(ph) * ENG.r, x = cylX(i);
    crank.add(cyl(0.022, 0.022, V3(x - 0.012, py, pz), V3(x + 0.012, py, pz), 12, MAT.steel));
    for (const dx of [-0.02, 0.02]) { const w = box(0.012, ENG.r * 2 + 0.05, 0.06, x + dx, py * 0.3, pz * 0.3, MAT.steel); w.rotation.x = -ph; crank.add(w); const cw = box(0.012, 0.045, 0.09, x + dx, -py * 0.9, -pz * 0.9, MAT.iron); cw.rotation.x = -ph; crank.add(cw); } }
  // pistons (with rings) and connecting rods, moved each frame
  for (let i = 0; i < 4; i++) { const pg = new THREE.Group(); E.add(pg);
    const pist = part(cyl(ENG.bore / 2 - 0.001, ENG.bore / 2 - 0.001, V3(0, -0.035, 0), V3(0, 0.035, 0), 24, MAT.alu), "engine", "Piston " + (i + 1), "An aluminium piston, sealed against the cylinder wall by three rings (two to hold the pressure, one to scrape oil). Each stroke it moves 81 mm. On the power stroke the burning mixture pushes it down with a force of several tonnes.");
    pg.add(pist); for (const dy of [0.018, 0.026]) pg.add(cyl(ENG.bore / 2 + 0.0005, ENG.bore / 2 + 0.0005, V3(0, dy - 0.002, 0), V3(0, dy + 0.002, 0), 24, MAT.dark));
    const rod = part(new THREE.Mesh(new THREE.BoxGeometry(0.014, 1, 0.026), MAT.steel), "engine", "Connecting rod " + (i + 1), "Forged steel, 140 mm between centres: it links the piston's pin to the crankpin, swinging as the crank turns.");
    E.add(rod); ENG.cyls.push({ pg, rod, x: cylX(i) }); }
  // the gas above each piston: its colour shows the stroke (blue fuel-air mist; brighter as it is squeezed; a flash and orange fire; grey exhaust)
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(ENG.bore / 2 - 0.002, ENG.bore / 2 - 0.002, 1, 20), new THREE.MeshBasicMaterial({ color: 0x80b0ff, transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false }));
    E.add(m); ENG.cyls[i].gas = m; }
  // camshafts (intake left, z < 0; exhaust right), valves, springs, spark plugs and coils
  ENG.cams = []; for (const sd of [-1, 1]) { const cg = new THREE.Group(); cg.position.set(0, ENG.deck + 0.105, sd * 0.055); E.add(cg); ENG.cams.push(cg);
    cg.add(part(cyl(0.012, 0.012, V3(xa, 0, 0), V3(xb + 0.05, 0, 0), 10, MAT.steel), "engine", sd < 0 ? "The intake camshaft" : "The exhaust camshaft", "Turns at half the crankshaft's speed (one turn per four-stroke cycle). A lobe for each valve pushes it open at exactly the right moment and lets its spring close it. The cams' shape sets how far and how long each valve opens."));
    for (let i = 0; i < 4; i++) { const lobe = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.018, 12), MAT.steel); lobe.rotation.z = Math.PI / 2; lobe.scale.set(1, 1, 1.45); lobe.position.set(cylX(i), 0, 0); cg.add(lobe); ENG.cyls[i]["lobe" + (sd < 0 ? "I" : "E")] = lobe; } }
  for (let i = 0; i < 4; i++) { const C = ENG.cyls[i];
    for (const sd of [-1, 1]) { const vg = new THREE.Group(); vg.position.set(C.x, ENG.deck + 0.01, sd * 0.02); vg.rotation.x = sd * 0.35; E.add(vg);
      vg.add(part(cyl(0.004, 0.004, V3(0, 0, 0), V3(0, 0.085, 0), 6, MAT.steel), "engine", sd < 0 ? "Intake valve" : "Exhaust valve", sd < 0 ? "Opens to let the fuel-air mixture in on the intake stroke; a spring snaps it shut. It seals against a hardened seat in the head." : "Opens near the end of the power stroke to let the burnt gas out; it runs very hot (it is cooled through its seat and stem)."));
      vg.add(cyl(0.017, 0.006, V3(0, 0, 0), V3(0, 0.008, 0), 16, sd < 0 ? MAT.steel : MAT.exh));
      const spring = new THREE.Mesh(helixGeo(0.009, 0.035, 6, 0.0015), MAT.dark); spring.position.y = 0.045; vg.add(spring);
      C["valve" + (sd < 0 ? "I" : "E")] = vg; }
    const plug = part(cyl(0.006, 0.008, V3(C.x, ENG.deck + 0.005, 0), V3(C.x, ENG.deck + 0.16, 0), 8, MAT.ceramic), "elec", "Spark plug " + (i + 1), "Screwed into the head at the top of the cylinder. The ignition coil sends it about 30,000 volts, which jumps its gap as a spark and lights the squeezed fuel-air mixture, just before the piston reaches the top.");
    SYS.elec.add(plug); SYS.elec.add(part(box(0.03, 0.09, 0.03, C.x, ENG.deck + 0.2, 0, MAT.elec), "elec", "Ignition coil " + (i + 1), "A transformer: the engine computer switches 12 volts through its primary winding; when the current stops, the secondary winding, with a hundred times as many turns, makes the spark's high voltage."));
    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true, opacity: 0 })); spark.position.set(C.x, ENG.deck - 0.002, 0); E.add(spark); C.spark = spark; }
  // the timing belt: crank pulley to two cam pulleys, at the front
  const fx = xb + 0.055; ENG.pulleys = [];
  for (const [y, z, r, nm] of [[cy, 0, 0.032, "crank"], [ENG.deck + 0.105, -0.055, 0.06, "camI"], [ENG.deck + 0.105, 0.055, 0.06, "camE"]]) { const pm = new THREE.Mesh(gearGeo(r, 0.022, nm === "crank" ? 20 : 40, 0.3), MAT.dark); pm.rotation.y = Math.PI / 2; pm.position.set(fx, y, z); E.add(pm); ENG.pulleys.push(pm); }
  E.add(part(pipe([V3(fx, cy - 0.035, 0), V3(fx, ENG.deck + 0.105 - 0.06, -0.11), V3(fx, ENG.deck + 0.17, 0), V3(fx, ENG.deck + 0.105 - 0.06, 0.11), V3(fx, cy - 0.035, 0.005)], 0.006, MAT.belt, 60), "engine", "The timing belt", "A toothed rubber belt that drives the camshafts from the crankshaft, two turns of the crank to one of the cams, keeping the valves exactly in step with the pistons. If it snapped, pistons could hit open valves."));
  // the accessory belt at the very front: crank pulley to alternator and water pump
  const ax = xb + 0.09; ENG.acc = { x: ax };
  for (const [y, z, r] of [[cy, 0, 0.07], [cy + 0.2, 0.16, 0.035], [cy + 0.12, 0, 0.05]]) { const pm = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.02, 24), MAT.iron); pm.rotation.z = Math.PI / 2; pm.position.set(ax, y, z); E.add(pm); ENG.pulleys.push(pm); }
  E.add(part(pipe([V3(ax, cy - 0.07, 0), V3(ax, cy + 0.02, -0.08), V3(ax, cy + 0.17, 0.03), V3(ax, cy + 0.235, 0.16), V3(ax, cy + 0.18, 0.2), V3(ax, cy + 0.05, 0.08), V3(ax, cy - 0.07, 0.01)], 0.005, MAT.belt, 60), "engine", "The accessory belt", "A ribbed belt from the crankshaft's pulley that drives the alternator and the water pump (and, in many cars, the power-steering pump and air-conditioning compressor)."));
  // the flywheel, with its toothed ring for the starter, at the back of the crank
  const fw = new THREE.Group(); fw.position.set(xa - 0.04, cy, 0); E.add(fw); ENG.fly = fw;
  const fwd = part(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 40), MAT.iron), "drive", "The flywheel", "A heavy iron disc on the back of the crankshaft. Its weight carries the crank smoothly through the strokes between power strokes, and its face is the driving surface of the clutch. The ring of teeth round its edge is for the starter motor.");
  fwd.rotation.z = Math.PI / 2; fw.add(fwd); const ring = new THREE.Mesh(gearGeo(0.15, 0.025, 72, 0.9), MAT.dark); ring.rotation.y = Math.PI / 2; fw.add(ring);
  // the sump (oil pan) under the block
  SYS.oil.add(part(box(L * 0.95, 0.11, 0.26, (xa + xb) / 2, cy - 0.15, 0, GLASS.sump), "oil", "The sump", "The oil pan under the crankcase: about four litres of engine oil collect here. (Shown as glass, with the oil in it.)"));
  SYS.oil.add(box(L * 0.92, 0.05, 0.24, (xa + xb) / 2, cy - 0.18, 0, new THREE.MeshStandardMaterial({ color: 0xb87a18, transparent: true, opacity: 0.55, roughness: 0.2 }))); }
// move the pistons, rods, valves, cams and pulleys for crank angle th (radians); the gas colour for each cylinder's place in its cycle
function engineDraw(th) { ENG.crank.rotation.x = -th; ENG.fly.rotation.x = -th;
  for (let i = 0; i < 4; i++) { const C = ENG.cyls[i], a = th + ENG.phase[i], s = Math.sin(a), c = Math.cos(a), r = ENG.r, l = ENG.l;
    const pin = V3(C.x, ENG.cy + c * r, s * r), py = ENG.cy + c * r + Math.sqrt(l * l - r * r * s * s);
    C.pg.position.set(C.x, py + 0.02, 0); const mid = V3(C.x, (pin.y + py) / 2, pin.z / 2), d = V3(0, py - pin.y, -pin.z);
    C.rod.position.copy(mid); C.rod.scale.y = d.length(); C.rod.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize());
    // the cycle: 0-180° power, 180-360 exhaust, 360-540 intake, 540-720 compression (in degrees of crank)
    const ph = (((th * 180 / Math.PI - ENG.fire[i]) % 720) + 720) % 720; C.ph = ph;
    const lift = (o, cl) => { const t = ((ph - o) % 720 + 720) % 720; return t < cl ? Math.sin(t / cl * Math.PI) : 0; };
    const li = lift(345, 245), le = lift(135, 245); C.valveI.position.y = ENG.deck + 0.01 - li * 0.012; C.valveE.position.y = ENG.deck + 0.01 - le * 0.012; C.li = li; C.le = le;
    C.lobeI.rotation.x = -th / 2 + i; C.lobeE.rotation.x = -th / 2 + i + 1;
    const top = ENG.deck - 0.003, bot = py + 0.055, g = C.gas; g.position.set(C.x, (top + bot) / 2, 0); g.scale.y = Math.max(0.001, top - bot);
    let col = 0x80b0ff, op = 0.25;
    if (ph < 180) { const k = ph / 180; col = new THREE.Color(1, 0.85 - 0.5 * k, 0.4 - 0.35 * k).getHex(); op = 0.85 - 0.5 * k; }   // the burn
    else if (ph < 360) { col = 0x8a8070; op = 0.45 - 0.3 * (ph - 180) / 180; }                                               // exhaust
    else if (ph < 540) { col = 0x7ab0ff; op = 0.15 + 0.2 * (ph - 360) / 180; }                                                // intake: fuel-air
    else { const k = (ph - 540) / 180; col = new THREE.Color(0.5 + 0.3 * k, 0.75 + 0.1 * k, 1).getHex(); op = 0.35 + 0.35 * k; } // compression
    g.material.color.setHex(col); g.material.opacity = op; C.spark.material.opacity = ph > 705 || ph < 8 ? 1 : 0; }
  for (const p of ENG.pulleys) p.rotation.x = -th * (p === ENG.pulleys[1] || p === ENG.pulleys[2] ? 0.5 : p === ENG.pulleys[4] ? 2 : p === ENG.pulleys[5] ? 1.4 : 1); }
// ---------- the driveline: clutch, five-speed manual gearbox, driveshaft, differential, half-shafts ----------
// Gearbox: a constant-mesh box. The input shaft (from the clutch) drives the countershaft below it through a pair of gears that are always in
// mesh; the countershaft carries a gear for each speed, each meshing with a gear that spins freely on the output (main) shaft. A gear is
// "engaged" when a sliding collar (with its synchroniser) locks that free gear to the output shaft. 4th locks the input straight to the output
// (direct drive, 1:1). Reverse goes through an extra idler gear, so the output turns the other way. Ratios: 3.6, 2.1, 1.4, 1.0, 0.8, R 3.4.
const DRV = { R: 0.31, final: 3.9, ratios: { R: -3.4, N: 0, 1: 3.6, 2: 2.1, 3: 1.4, 4: 1.0, 5: 0.8 }, k: 1.4, C: 0.075, gears: {}, collars: {} };
{ const D = SYS.drive, ay = ENG.cy, cyy = ENG.cy - DRV.C;
  // the clutch: flywheel face (above), friction disc on the gearbox input shaft's splines, pressure plate with its diaphragm spring, release bearing
  const cx = cylX(3) - 0.07 - 0.075; DRV.clutchX = cx;
  const disc = new THREE.Group(); disc.position.set(cx, ay, 0); D.add(disc); DRV.disc = disc;
  const dm = part(new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.009, 36), MAT.friction), "drive", "The clutch disc", "A steel disc faced with friction material, sliding on splines on the gearbox's input shaft. Clamped between the flywheel and the pressure plate, it turns with the engine; when you press the clutch pedal it is released, so the engine turns without driving the gearbox - to start off, and to change gear.");
  dm.rotation.z = Math.PI / 2; disc.add(dm); for (let k = 0; k < 6; k++) { const sp = box(0.004, 0.02, 0.03, 0, Math.cos(k / 6 * TAU) * 0.05, Math.sin(k / 6 * TAU) * 0.05, MAT.steel); disc.add(sp); }
  const pp = new THREE.Group(); pp.position.set(cx - 0.02, ay, 0); D.add(pp); DRV.pp = pp;
  const ppm = part(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 36), MAT.iron), "drive", "The pressure plate", "Bolted to the flywheel and turning with it, its diaphragm spring clamps the clutch disc against the flywheel with a force of about 400 kg. Pressing the pedal pushes the release bearing against the spring's fingers, which lifts the plate away and frees the disc.");
  ppm.rotation.z = Math.PI / 2; pp.add(ppm); for (let k = 0; k < 18; k++) { const f = box(0.004, 0.05, 0.012, -0.012, Math.cos(k / 18 * TAU) * 0.06, Math.sin(k / 18 * TAU) * 0.06, MAT.steel); f.rotation.x = -k / 18 * TAU; pp.add(f); }
  DRV.bearing = cyl(0.03, 0.03, V3(cx - 0.06, ay, 0), V3(cx - 0.045, ay, 0), 16, MAT.steel); D.add(DRV.bearing);
  // the gearbox casing (glass), input shaft, countershaft, output shaft
  const gx0 = cx - 0.08, gx1 = 0.33; DRV.gx0 = gx0; DRV.gx1 = gx1;
  D.add(part(box(gx0 - gx1 + 0.06, 0.24, 0.22, (gx0 + gx1) / 2, ay - 0.04, 0, GLASS.box), "drive", "The gearbox casing", "An aluminium case holding the shafts and gears, half full of gear oil. (Shown as glass.)"));
  D.add(part(cyl(0.16, 0.12, V3(cx + 0.05, ay, 0), V3(gx0 + 0.01, ay, 0), 30, GLASS.box), "drive", "The bellhousing", "The bell-shaped front of the gearbox, bolted to the engine, enclosing the flywheel and clutch."));
  const inS = new THREE.Group(); inS.position.set(0, ay, 0); D.add(inS); DRV.inS = inS;
  inS.add(part(cyl(0.014, 0.014, V3(cx + 0.02, 0, 0), V3(gx0 - 0.07, 0, 0), 10, MAT.steel), "drive", "The input shaft", "Driven by the clutch disc; it turns at engine speed when the clutch is engaged. Its gear is always in mesh with the countershaft."));
  const outS = new THREE.Group(); outS.position.set(0, ay, 0); D.add(outS); DRV.outS = outS;
  outS.add(part(cyl(0.016, 0.016, V3(gx0 - 0.075, 0, 0), V3(gx1 - 0.03, 0, 0), 10, MAT.steel), "drive", "The output (main) shaft", "Carries the free-spinning gears of each speed and the sliding collars that lock one of them to the shaft. It drives the driveshaft to the back axle."));
  const cS = new THREE.Group(); cS.position.set(0, cyy, 0); D.add(cS); DRV.cS = cS;
  cS.add(part(cyl(0.012, 0.012, V3(gx0 - 0.02, 0, 0), V3(gx1 + 0.02, 0, 0), 10, MAT.steel), "drive", "The countershaft (layshaft)", "Below the main shaft, turned by the input shaft's gear and turning a little slower; its gears drive the free gears on the output shaft, all the time, in every gear."));
  // the gears: along the box from the front: constant-mesh pair, 4th/3rd collar, 3rd, 2nd, 1st/2nd collar, 1st, reverse, 5th/R collar, 5th
  const C = DRV.C, q0 = DRV.k, rm0 = C / (1 + q0), rc0 = C - rm0, gw = 0.022;
  const addG = (grp, r, x, teeth, name, info) => { const m = part(new THREE.Mesh(gearGeo(r, gw, teeth), MAT.gear), "drive", name, info); m.rotation.y = Math.PI / 2; m.position.x = x; grp.add(m); return m; };
  DRV.gears.in = addG(inS, rm0, gx0 - 0.03, 20, "Input gear (constant mesh)", "Always in mesh with the countershaft's drive gear: the countershaft turns 1/1.4 as fast as the engine, the other way.");
  DRV.gears.c0 = addG(cS, rc0, gx0 - 0.03, 28, "Countershaft drive gear", "Driven all the time by the input gear.");
  const xs = { 3: gx0 - 0.11, 2: gx0 - 0.16, 1: gx0 - 0.24, R: gx0 - 0.3, 5: gx0 - 0.38 };
  for (const g of ["1", "2", "3", "5", "R"]) { const q = Math.abs(DRV.ratios[g]) / DRV.k, rm = g === "R" ? 0.05 : C * q / (1 + q), rc = g === "R" ? 0.02 : C - rm, nm = g === "R" ? "reverse" : g + ["", "st", "nd", "rd", "th", "th"][+g];
    DRV.gears["m" + g] = addG(outS, rm, xs[g], Math.round(rm * 700), "Main-shaft gear, " + nm, "Spins freely on the output shaft, driven by its partner on the countershaft. It drives the car only when the collar beside it slides across and locks it to the shaft.");
    DRV.gears["c" + g] = addG(cS, rc, xs[g], Math.round(rc * 700), "Countershaft gear, " + nm, "Fixed to the countershaft. The ratio between it and its main-shaft partner sets the gear: a small gear driving a big one gives low speed and high force (1st), a big one driving a small one high speed (5th)."); }
  // the reverse idler: between the two reverse gears, so the output turns backwards
  const idl = new THREE.Group(); idl.position.set(xs.R, (ay + cyy) / 2 + 0.005, 0.055); D.add(idl); DRV.idler = idl;
  const im = part(new THREE.Mesh(gearGeo(0.024, gw, 17), MAT.gear), "drive", "Reverse idler gear", "In reverse it is slid in between the countershaft's and the main shaft's reverse gears: an extra gear in the train turns the output shaft the other way."); im.rotation.y = Math.PI / 2; idl.add(im);
  // the collars (synchronisers): one each for 1-2, 3-4 and 5-R
  for (const [k, x, nm] of [["12", (xs[1] + xs[2]) / 2, "1st and 2nd"], ["34", (xs[3] + gx0 - 0.03) / 2, "3rd and 4th"], ["5R", (xs[5] + xs.R) / 2, "5th and reverse"]]) {
    const m = part(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.022, 24), MAT.brass), "drive", "Selector collar and synchroniser, " + nm, "Splined to the output shaft and turning with it, it slides toward a gear to lock it on. Before its teeth (dogs) engage, a brass cone rubs against the gear's cone and brings both to the same speed - the synchroniser - so the gears do not crunch. A fork moved by the gear lever slides it.");
    m.rotation.z = Math.PI / 2; m.position.x = x; outS.add(m); DRV.collars[k] = { m, x0: x }; }
  // the gear lever, through the floor
  DRV.lever = new THREE.Group(); DRV.lever.position.set(0.25, 0.5, 0); D.add(DRV.lever);
  DRV.lever.add(part(cyl(0.008, 0.008, V3(0, 0, 0), V3(0, 0.38, 0), 8, MAT.dark), "drive", "The gear lever", "Moves the selector forks inside the box: across to pick the collar (1-2, 3-4 or 5-R), forward or back to slide it onto a gear.")); DRV.lever.add(ball(0.022, 0, 0.4, 0, MAT.dark));
  // the driveshaft, with universal joints, to the differential: an outer group aimed along the shaft, an inner one that spins
  const p0 = V3(gx1 - 0.03, ay, 0), p1 = V3(-1.15, DRV.R + 0.02, 0), dir = p1.clone().sub(p0), plen = dir.length(); dir.normalize();
  const ps = new THREE.Group(); ps.position.copy(p0); ps.quaternion.setFromUnitVectors(V3(1, 0, 0), dir); D.add(ps); const spinP = new THREE.Group(); ps.add(spinP); DRV.propSpin = spinP;
  const pg0 = new THREE.CylinderGeometry(0.032, 0.032, plen, 14); pg0.rotateZ(-Math.PI / 2); pg0.translate(plen / 2, 0, 0);
  spinP.add(part(new THREE.Mesh(pg0, MAT.steel), "drive", "The driveshaft (propeller shaft)", "A steel tube carrying the drive from the gearbox to the rear axle. Universal joints at each end let it bend as the axle moves up and down on the springs."));
  spinP.add(box(0.05, 0.012, 0.012, plen * 0.3, 0.036, 0, MAT.dark));   // (a balance weight, so you can see it turn)
  for (const a of [p0, p1]) { const u = ball(0.04, a.x, a.y, a.z, MAT.iron, 10); D.add(part(u, "drive", "Universal joint", "A cross-shaped joint (a Hooke's joint) that passes rotation through an angle.")); }
  // the differential: pinion on the driveshaft, crown (ring) wheel on the carrier, spider and side gears, half-shafts to the wheels
  const dx = -1.285, dy = DRV.R; DRV.dx = dx;
  { const hm = part(new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 14), GLASS.box), "drive", "The differential housing", "Holds the final-drive gears in oil. (Shown as glass.)"); hm.position.set(dx, dy, 0); D.add(hm); }
  const pin = new THREE.Group(); pin.position.set(dx + 0.13, dy, 0); D.add(pin); DRV.pinion = pin;
  const pg = part(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.05, 14), MAT.gear), "drive", "The pinion", "On the end of the driveshaft, it turns the crown wheel: 10 teeth to 39 here, so the wheels turn 3.9 times slower than the driveshaft (the final drive). Its gears are cut at an angle to turn the drive through a right angle.");
  pg.rotation.z = Math.PI / 2; pin.add(pg);
  const car = new THREE.Group(); car.position.set(dx, dy, 0); D.add(car); DRV.carrier = car;
  const crown = part(new THREE.Mesh(gearGeo(0.11, 0.025, 39, 0.75), MAT.gear), "drive", "The crown wheel", "The big gear of the final drive, turned by the pinion, bolted to the differential's carrier.");
  crown.position.z = -0.04; car.add(crown); car.add(part(box(0.02, 0.15, 0.02, 0, 0, 0, MAT.steel), "drive", "The spider gears' cross-pin", "Carries the two small spider gears round with the carrier."));
  DRV.spiders = []; for (const sd of [-1, 1]) { const sg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.025, 12), MAT.gear); sg.position.y = sd * 0.05; sg.rotation.z = sd > 0 ? 0 : Math.PI; car.add(part(sg, "drive", "Spider gear", "Turns round with the carrier and drives both side gears. Going straight it does not spin on its pin; in a turn, when the outer wheel must turn faster than the inner, it spins, letting the wheels turn at different speeds while both are driven. That is what a differential is for.")); DRV.spiders.push(sg); }
  DRV.half = []; for (const sd of [-1, 1]) { const hs = new THREE.Group(); hs.position.set(dx, dy, 0); D.add(hs); DRV.half.push(hs);
    hs.add(part(cyl(0.018, 0.018, V3(0, 0, sd * 0.06), V3(0, 0, sd * 0.66), 10, MAT.steel), "drive", "Half-shaft", "From the differential's side gear out to the wheel hub: it turns the wheel."));
    const sg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.025, 0.025, 14), MAT.gear); sg.rotation.x = Math.PI / 2; sg.position.z = sd * 0.06; hs.add(sg); } }

// ---------- wheels, brakes, steering, suspension; and the rolling road ----------
const WHEELS = [];
{ const Rw = DRV.R;
  const tyreG = new THREE.TorusGeometry(Rw - 0.06, 0.07, 14, 40); tyreG.scale(1, 1, 1.35);
  for (const [x, z, front] of [[1.285, -0.70, 1], [1.285, 0.70, 1], [-1.285, -0.70, 0], [-1.285, 0.70, 0]]) {
    const steer = new THREE.Group(); steer.position.set(x, Rw, z); SYS.susp.add(steer);
    const spin = new THREE.Group(); steer.add(spin);
    spin.add(part(new THREE.Mesh(tyreG, MAT.rubber), "susp", "Tyre", "195/65 R15: an air-filled rubber tyre, about 62 cm across. Only a patch the size of your hand of each touches the road: everything the car does - drive, brake, steer - goes through those four patches."));
    const rim = part(new THREE.Mesh(new THREE.CylinderGeometry(Rw - 0.11, Rw - 0.11, 0.17, 28, 1, true), MAT.alu), "susp", "Wheel rim", "A 15-inch wheel, bolted to the hub."); rim.rotation.x = Math.PI / 2; spin.add(rim);
    for (let k = 0; k < 5; k++) { const s = box(0.03, Rw - 0.12, 0.02, 0, 0, Math.sign(z) * 0.06, MAT.alu); s.geometry.translate(0, (Rw - 0.12) / 2, 0); s.rotation.z = k / 5 * TAU; spin.add(s); }
    // the brake: a disc that turns with the wheel, and a caliper (fixed) that squeezes it
    const dsc = part(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.022, 32), MAT.iron), "brakes", "Brake disc", "A cast-iron disc that turns with the wheel. Braking turns the car's movement into heat in it: after a hard stop it can glow."); dsc.rotation.x = Math.PI / 2; dsc.position.z = -Math.sign(z) * 0.02; spin.add(dsc);
    const cal = part(box(0.08, 0.06, 0.07, -0.0, 0.11, -Math.sign(z) * 0.02, MAT.red), "brakes", "Brake caliper", "Fixed to the hub carrier, astride the disc. When you brake, fluid pressure from the pedal pushes its pistons, which press the pads against both faces of the disc."); steer.add(cal);
    const padsY = []; for (const sd of [-1, 1]) { const pd = box(0.06, 0.04, 0.008, 0, 0.11, -Math.sign(z) * 0.02 + sd * 0.018, MAT.friction); steer.add(pd); padsY.push(pd); }
    WHEELS.push({ steer, spin, front, z, x, pads: padsY, disc: dsc });
    // suspension: a coil spring and a damper from the hub carrier up to the body
    const top = V3(x + (front ? -0.03 : 0.05), 0.72, z * 0.78);
    SYS.susp.add(part(cyl(0.022, 0.022, V3(x, Rw + 0.08, z * 0.9), top, 10, MAT.dark), "susp", front ? "MacPherson strut (damper)" : "Damper (shock absorber)", "An oil-filled cylinder: a piston forced through small holes as the wheel moves up and down, damping the bounce of the spring so the car does not keep bouncing."));
    { const b0 = V3(x, Rw + 0.16, z * 0.88), d0 = top.clone().sub(b0), spr = part(new THREE.Mesh(helixGeo(0.065, d0.length() * 0.75, 6, 0.009), MAT.red), "susp", "Coil spring", "Carries the car's weight (about 300 kg at each corner) and lets the wheel ride over bumps.");
      spr.position.copy(b0); spr.quaternion.setFromUnitVectors(V3(0, 1, 0), d0.normalize()); SYS.susp.add(spr); }
    SYS.susp.add(part(cyl(0.015, 0.015, V3(x, Rw - 0.08, z * 0.9), V3(x + (front ? -0.1 : 0.25), Rw - 0.06, z * 0.35), 8, MAT.dark), "susp", front ? "Lower control arm" : "Trailing arm", "Locates the wheel, letting it move up and down but not back and forth or sideways.")); }
  // the rolling road: a pair of rollers under each rear wheel, set into a pit, turned by the wheels (the rollers' brake loads the engine like the road would)
  DRV.rollers = []; for (const z of [-0.7, 0.7]) for (const dxr of [-0.18, 0.18]) { const r = new THREE.Group(); r.position.set(-1.285 + dxr, 0.07, z); SYS.dyno.add(r);
    const rm = part(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.42, 24), MAT.iron), "dyno", "The rolling road", "A chassis dynamometer: the driven wheels sit on rollers, so the car can be driven at speed while standing still. A brake on the rollers loads the engine as the road, the air and the car's own weight would. Workshops use them to measure power and to test cars."); rm.rotation.x = Math.PI / 2; r.add(rm); DRV.rollers.push(r); }
  SYS.dyno.add(box(1.0, 0.04, 2.2, -1.285, 0.02, 0, MAT.dark)); SYS.dyno.add(box(0.5, 0.06, 0.4, 1.285, 0.03, -0.7, MAT.dark)); SYS.dyno.add(box(0.5, 0.06, 0.4, 1.285, 0.03, 0.7, MAT.dark));
  // steering: wheel, column, rack and pinion, track rods to the front hubs
  const sw = new THREE.Group(); sw.position.set(0.32, 0.86, -0.37); sw.rotation.z = 1.15; SYS.steer.add(sw); DRV.swheel = sw;
  const swm = part(new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.015, 8, 40), MAT.dark), "steer", "The steering wheel", "About three turns from lock to lock. Its column turns a small pinion gear on the steering rack."); swm.rotation.y = Math.PI / 2; sw.add(swm);
  for (let k = 0; k < 3; k++) { const sp = box(0.01, 0.17, 0.02, 0, 0.085, 0, MAT.dark); sp.geometry.translate(0, 0, 0); const g = new THREE.Group(); g.rotation.x = k / 3 * TAU; g.add(sp); sw.add(g); }
  SYS.steer.add(part(cyl(0.012, 0.012, V3(0.32, 0.86, -0.37), V3(1.12, 0.34, -0.3), 8, MAT.steel), "steer", "The steering column", "A shaft (with universal joints) from the wheel down to the rack's pinion; built to collapse in a crash."));
  DRV.rack = part(cyl(0.02, 0.02, V3(1.12, 0.34, -0.45), V3(1.12, 0.34, 0.45), 10, MAT.steel), "steer", "The steering rack", "A toothed bar sliding sideways, pushed by a small pinion gear on the end of the column: rack and pinion. Its ends push and pull the track rods, which swing the front wheels."); SYS.steer.add(DRV.rack);
  DRV.trackRods = []; for (const sd of [-1, 1]) { const tr = part(cyl(0.01, 0.01, V3(1.12, 0.34, sd * 0.45), V3(1.18, 0.33, sd * 0.62), 8, MAT.steel), "steer", "Track rod", "Joins the rack to the steering arm on the wheel's hub, with ball joints at each end."); SYS.steer.add(tr); DRV.trackRods.push(tr); } }
// the brake hydraulics: pedal, servo and master cylinder, pipes to the four calipers
const BRK = {};
{ const B = SYS.brakes; BRK.pedal = new THREE.Group(); BRK.pedal.position.set(0.72, 0.55, -0.42); B.add(BRK.pedal);
  BRK.pedal.add(part(box(0.02, 0.22, 0.02, 0, -0.11, 0, MAT.dark), "brakes", "The brake pedal", "Pushes a rod into the servo and master cylinder.")); BRK.pedal.add(box(0.03, 0.02, 0.07, 0, -0.22, 0, MAT.rubber));
  B.add(part(cyl(0.11, 0.11, V3(0.78, 0.7, -0.42), V3(0.95, 0.7, -0.42), 24, MAT.dark), "brakes", "The brake servo (booster)", "A drum that uses the engine's intake vacuum to multiply your push on the pedal several times."));
  B.add(part(cyl(0.025, 0.025, V3(0.95, 0.7, -0.42), V3(1.12, 0.7, -0.42), 12, MAT.alu), "brakes", "The master cylinder", "Your push on its pistons pressurises the brake fluid - up to about 100 times atmospheric pressure in a hard stop. With a reservoir of fluid on top, and two separate circuits, so one leak cannot leave you with no brakes."));
  BRK.lines = []; for (const w of WHEELS) { const p = pipe([V3(1.12, 0.7, -0.42), V3(w.x > 0 ? 1.15 : 0.6, 0.5, w.z * 0.5), V3(w.x > 0 ? 1.2 : -0.8, 0.3, w.z * 0.8), V3(w.x, DRV.R + 0.11, w.z * 0.95)], 0.004, MAT.red, 30);
    B.add(part(p, "brakes", "Brake pipe", "Steel pipe and, at the wheels, flexible hose, full of brake fluid: incompressible, so the pedal's pressure reaches the calipers at once.")); BRK.lines.push(p); } }
// ---------- what flows: fuel, air, exhaust, coolant, oil, current - beads moving along the pipes at the speed things really go ----------
// A flow: beads along a curve; rate() says how fast (lengths of the pipe per second, scaled to the engine), on() whether to show them now.
const FLOWS = [];
function flow(curve, sys, color, n, size, rate, on = () => true) { const pts = curve.getSpacedPoints(160);
  const im = new THREE.InstancedMesh(new THREE.SphereGeometry(size, 6, 4), new THREE.MeshBasicMaterial({ color, toneMapped: false }), n); im.frustumCulled = false; SYS[sys].add(im);
  const F = { pts, im, n, u: Array.from({ length: n }, (_, k) => k / n), rate, on }; FLOWS.push(F); return F; }
const M4 = new THREE.Matrix4(), Q0 = new THREE.Quaternion(), S1 = V3(1, 1, 1), S0 = V3(0, 0, 0);
function flowsStep(dt) { for (const F of FLOWS) { const on = F.on(), r = F.rate(); for (let k = 0; k < F.n; k++) { F.u[k] = (F.u[k] + dt * r) % 1; if (F.u[k] < 0) F.u[k] += 1;
      const p = F.pts[Math.min(F.pts.length - 1, Math.floor(F.u[k] * (F.pts.length - 1)))]; M4.compose(p, Q0, on ? S1 : S0); F.im.setMatrixAt(k, M4); } F.im.instanceMatrix.needsUpdate = true; } }
// SIM (below) holds the engine's state; these read it
const rpmK = () => SIM.rpm / 3000;
const portI = i => V3(cylX(i), ENG.deck + 0.04, -0.1), portE = i => V3(cylX(i), ENG.deck + 0.04, 0.1);
{ // ---- air: filter box, intake duct, throttle body (its butterfly turns with the pedal), plenum, a runner to each intake port
  const A = SYS.air; A.add(part(box(0.28, 0.12, 0.22, 1.78, 0.66, -0.45, glassMat(0x404448, 0.35)), "air", "The air filter", "A paper element in a box behind the grille: it stops dust and grit that would wear the cylinders."));
  const duct = pipe([V3(1.7, 0.68, -0.38), V3(1.62, 0.74, -0.3), V3(1.52, 0.76, -0.27)], 0.035, glassMat(0x303438, 0.35), 20); A.add(part(duct, "air", "The intake duct", "Carries filtered air to the throttle."));
  A.add(part(cyl(0.035, 0.035, V3(1.52, 0.76, -0.27), V3(1.46, 0.76, -0.27), 20, glassMat(0x9aa0a8, 0.3)), "air", "The throttle body", "Your accelerator pedal turns the round butterfly valve inside it: open, it lets more air in, and the engine computer adds fuel to match - that is how the pedal makes power."));
  SIM_PARTS.throttle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.003, 20), MAT.alu); SIM_PARTS.throttle.position.set(1.49, 0.76, -0.27); SIM_PARTS.throttle.rotation.z = Math.PI / 2; A.add(SIM_PARTS.throttle);
  A.add(part(box(0.38, 0.07, 0.08, 1.25, 0.79, -0.27, glassMat(0x9aa0a8, 0.25)), "air", "The intake manifold (plenum)", "A chamber the air enters from the throttle; from it a runner leads to each cylinder's intake port. Its vacuum also powers the brake servo."));
  const air0 = flow(duct.userData.curve, "air", 0xbfe8ff, 10, 0.008, () => 0.4 + rpmK() * (0.4 + SIM.thr), () => SIM.rpm > 50);
  for (let i = 0; i < 4; i++) { const rn = pipe([V3(cylX(i), 0.79, -0.27), V3(cylX(i), 0.78, -0.18), portI(i)], 0.018, glassMat(0x9aa0a8, 0.22), 16); A.add(part(rn, "air", "Intake runner " + (i + 1), "Leads air from the plenum to the intake valve of one cylinder."));
    flow(rn.userData.curve, "air", 0xbfe8ff, 5, 0.006, () => 0.6 + rpmK() * 1.5, () => ENG.cyls[i].li > 0.08 && SIM.rpm > 50); } }
{ // ---- fuel: tank under the back seat, its pump, the line forward, the fuel rail, an injector at each intake port
  const F = SYS.fuel; F.add(part(box(0.55, 0.22, 0.75, -0.95, 0.32, 0, GLASS.tank), "fuel", "The fuel tank", "About 55 litres of petrol, under the rear seat, where it is best protected in a crash."));
  SIM_PARTS.fuelLevel = box(0.53, 0.12, 0.73, -0.95, 0.27, 0, new THREE.MeshStandardMaterial({ color: 0xe8c020, transparent: true, opacity: 0.4, roughness: 0.1 })); F.add(SIM_PARTS.fuelLevel);
  F.add(part(cyl(0.025, 0.025, V3(-0.95, 0.22, 0.25), V3(-0.95, 0.4, 0.25), 12, MAT.dark), "fuel", "The fuel pump", "An electric pump inside the tank, running whenever the engine runs, pushing petrol forward at about 3-4 times atmospheric pressure."));
  const line = pipe([V3(-0.95, 0.42, 0.25), V3(-0.7, 0.18, 0.4), V3(0.2, 0.17, 0.42), V3(0.9, 0.3, 0.2), V3(1.05, 0.62, -0.2), V3(1.07, 0.71, -0.2)], 0.006, MAT.fuel, 60);
  F.add(part(line, "fuel", "The fuel line", "Steel pipe along the underside of the car, from the tank to the engine."));
  F.add(part(cyl(0.008, 0.008, V3(1.07, 0.71, -0.2), V3(1.45, 0.71, -0.2), 10, MAT.fuel), "fuel", "The fuel rail", "Holds petrol at pressure for the four injectors."));
  flow(line.userData.curve, "fuel", 0xffe040, 14, 0.007, () => 0.03 + 0.12 * rpmK() * (0.3 + SIM.thr), () => SIM.running || SIM.cranking);
  for (let i = 0; i < 4; i++) { const ix = cylX(i), inj = part(cyl(0.007, 0.005, V3(ix, 0.71, -0.2), V3(ix, 0.68, -0.15), 8, MAT.dark), "fuel", "Fuel injector " + (i + 1), "An electrically opened valve: the engine computer opens it for a few thousandths of a second as the intake valve opens, spraying a fine mist of petrol into the port to mix with the air. The longer it is held open, the more fuel.");
    F.add(inj); const spray = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.05, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe880, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    spray.position.set(ix, 0.66, -0.13); spray.rotation.x = -2.4; F.add(spray); ENG.cyls[i].spray = spray; } }
{ // ---- exhaust: a branch from each exhaust port, joining; the down pipe, the catalytic converter, the silencer, the tailpipe
  const X = SYS.exhaust; const j = V3(1.0, 0.42, 0.24);
  for (let i = 0; i < 4; i++) { const br = pipe([portE(i), V3(cylX(i), ENG.deck - 0.02, 0.2), V3(cylX(i) * 0.5 + j.x * 0.5, 0.48, 0.24), j], 0.017, MAT.exh, 20);
    X.add(part(br, "exhaust", "Exhaust manifold, branch " + (i + 1), "Collects the hot burnt gas - at up to 900 °C - from one cylinder's exhaust port; the four branches join.")); flow(br.userData.curve, "exhaust", 0x9a9088, 6, 0.008, () => 1 + rpmK() * 2.5, () => ENG.cyls[i].le > 0.08 && SIM.running); }
  const dp = pipe([j, V3(0.8, 0.25, 0.26), V3(0.62, 0.2, 0.26)], 0.024, MAT.exh, 20); X.add(part(dp, "exhaust", "The down pipe", "Leads the exhaust down under the car."));
  X.add(part(cyl(0.06, 0.06, V3(0.62, 0.2, 0.26), V3(0.32, 0.2, 0.26), 18, MAT.exh), "exhaust", "The catalytic converter", "A ceramic honeycomb coated with platinum, palladium and rhodium. At its working heat (about 400 °C and up) it turns most of the poisonous carbon monoxide, unburnt fuel and nitrogen oxides in the exhaust into carbon dioxide, water and nitrogen."));
  const mid = pipe([V3(0.32, 0.2, 0.26), V3(-0.5, 0.2, 0.3), V3(-1.55, 0.26, 0.35)], 0.022, MAT.exh, 40); X.add(part(mid, "exhaust", "The exhaust pipe", "Runs back under the floor."));
  X.add(part(cyl(0.1, 0.1, V3(-1.55, 0.26, 0.35), V3(-1.95, 0.26, 0.35), 20, MAT.exh), "exhaust", "The silencer (muffler)", "Chambers and perforated tubes inside it break up and absorb the pressure pulses of the exhaust - which leave each cylinder as a bang - so the car is quiet."));
  const tp = pipe([V3(-1.95, 0.26, 0.38), V3(-2.12, 0.25, 0.4), V3(-2.25, 0.25, 0.4)], 0.022, MAT.exh, 12); X.add(part(tp, "exhaust", "The tailpipe", "Where the exhaust leaves: mostly nitrogen, carbon dioxide and water vapour."));
  for (const c of [dp, mid, tp]) flow(c.userData.curve, "exhaust", 0x9a9088, 12, 0.01, () => (0.2 + rpmK() * 1.2) * (c === mid ? 0.35 : 1), () => SIM.running);
  SIM_PARTS.cat = X.children.find(c => c.userData.part?.name === "The catalytic converter"); }
{ // ---- cooling: water pump, the jackets round the cylinders, thermostat, hoses, radiator and fan
  const W = SYS.cooling, ax = ENG.acc.x;
  W.add(part(box(0.06, 0.46, 0.62, 1.97, 0.53, 0, GLASS.rad), "cooling", "The radiator", "Thin tubes and fins at the front of the car: coolant from the engine runs through it and gives its heat to the air rushing through (or blown by the fan). A car this size must shed as much heat here as the engine turns into driving power."));
  for (let k = 0; k < 9; k++) W.add(box(0.05, 0.4, 0.004, 1.97, 0.53, -0.28 + k * 0.07, MAT.cool));
  SIM_PARTS.fan = new THREE.Group(); SIM_PARTS.fan.position.set(1.9, 0.53, 0); W.add(SIM_PARTS.fan);
  for (let k = 0; k < 7; k++) { const b = box(0.01, 0.16, 0.05, 0, 0.09, 0, MAT.dark); b.rotation.y = 0.4; const g = new THREE.Group(); g.rotation.x = k / 7 * TAU; g.add(b); SIM_PARTS.fan.add(g); }
  W.add(part(ball(0.06, 1.9, 0.53, 0, MAT.dark), "cooling", "The cooling fan", "An electric fan that switches on when the coolant gets hot and the car is not moving fast enough for the air to cool the radiator by itself - as on a rolling road."));
  W.add(part(cyl(0.045, 0.045, V3(ax - 0.035, ENG.cy + 0.12, 0), V3(ax - 0.075, ENG.cy + 0.12, 0), 16, MAT.alu), "cooling", "The water pump", "Driven by the accessory belt, its impeller pushes coolant (water and antifreeze) round the engine's water jackets and the radiator."));
  W.add(part(ball(0.03, 1.48, ENG.deck + 0.1, 0.06, MAT.alu), "cooling", "The thermostat", "A wax-filled valve: closed while the engine is cold, so it warms quickly; at about 88 °C the wax melts and expands and opens it, letting coolant through the radiator. Watch the flow start through the radiator when it opens."));
  const top = pipe([V3(1.48, ENG.deck + 0.1, 0.06), V3(1.7, ENG.deck + 0.1, 0.18), V3(1.94, 0.72, 0.22)], 0.02, MAT.cool, 20); W.add(part(top, "cooling", "The top hose", "Hot coolant from the engine to the radiator."));
  const bot = pipe([V3(1.94, 0.34, -0.22), V3(1.75, 0.38, -0.18), V3(ax - 0.05, ENG.cy + 0.12, -0.04)], 0.02, MAT.cool, 20); W.add(part(bot, "cooling", "The bottom hose", "Cooled coolant from the radiator back to the pump."));
  const jacket = pipe([V3(cylX(0) + 0.05, ENG.cy + 0.12, -0.13), V3(cylX(3) - 0.05, ENG.cy + 0.12, -0.13), V3(cylX(3) - 0.05, ENG.deck - 0.02, 0.13), V3(cylX(0) + 0.06, ENG.deck + 0.02, 0.1), V3(1.48, ENG.deck + 0.1, 0.06)], 0.01, glassMat(0x30a8e8, 0.3), 40);
  W.add(part(jacket, "cooling", "The water jackets", "Passages cast round the cylinders and through the head, where the coolant picks up heat."));
  const hot = () => sstep(SIM.temp, 84, 92); flow(jacket.userData.curve, "cooling", 0x60c8ff, 16, 0.007, () => 0.15 + 0.4 * rpmK(), () => SIM.rpm > 50);
  flow(top.userData.curve, "cooling", 0xff8a60, 8, 0.008, () => (0.15 + 0.4 * rpmK()) * hot(), () => SIM.rpm > 50 && hot() > 0.05);
  flow(bot.userData.curve, "cooling", 0x60c8ff, 8, 0.008, () => (0.15 + 0.4 * rpmK()) * hot(), () => SIM.rpm > 50 && hot() > 0.05); }
{ // ---- oil: pump, pick-up in the sump, filter, galleries to the bearings and up to the camshafts
  const O = SYS.oil; O.add(part(box(0.06, 0.06, 0.1, cylX(0) + 0.03, ENG.cy - 0.09, 0, MAT.oil), "oil", "The oil pump", "Driven by the crankshaft, it draws oil from the sump and pushes it at several bar through the filter to every bearing, and up to the camshafts. The engine's moving parts ride on thin films of it, never touching metal to metal."));
  O.add(part(cyl(0.035, 0.035, V3(cylX(1), ENG.cy + 0.02, 0.16), V3(cylX(1), ENG.cy - 0.08, 0.16), 14, MAT.oil), "oil", "The oil filter", "Catches the fine metal and soot the oil picks up."));
  const gal = pipe([V3(cylX(0) + 0.03, ENG.cy - 0.17, 0), V3(cylX(0) + 0.03, ENG.cy - 0.06, 0.05), V3(cylX(1), ENG.cy - 0.06, 0.15), V3(cylX(1), ENG.cy + 0.03, 0.15), V3(cylX(2), ENG.cy + 0.03, 0.12), V3(cylX(3), ENG.cy + 0.02, 0.1), V3(cylX(3) - 0.03, ENG.deck + 0.05, 0.1), V3(cylX(0), ENG.deck + 0.1, 0.06)], 0.006, MAT.oil, 60);
  O.add(part(gal, "oil", "The oil galleries", "Drillings through the block and head carrying oil to the crankshaft's and camshafts' bearings; it drains back to the sump.")); flow(gal.userData.curve, "oil", 0xffb030, 18, 0.006, () => 0.1 + 0.35 * rpmK(), () => SIM.rpm > 50); }
{ // ---- electrics: battery, starter motor (its pinion meets the flywheel's ring gear), alternator, engine computer, wires
  const L = SYS.elec, ax = ENG.acc.x;
  L.add(part(box(0.24, 0.18, 0.17, 1.72, 0.68, 0.44, MAT.elec), "elec", "The battery", "A 12-volt lead-acid battery: it powers the starter and everything electrical while the engine is off. Once the engine runs, the alternator recharges it."));
  L.add(box(0.02, 0.02, 0.02, 1.66, 0.78, 0.4, MAT.red));
  SIM_PARTS.starter = new THREE.Group(); SIM_PARTS.starter.position.set(DRV.clutchX + 0.06, ENG.cy - 0.06, -0.17); L.add(SIM_PARTS.starter);
  SIM_PARTS.starter.add(part(cyl(0.04, 0.04, V3(0, 0, 0), V3(-0.16, 0, 0), 16, MAT.dark), "elec", "The starter motor", "A powerful electric motor. When you turn the key a solenoid pushes its small pinion forward into the flywheel's ring gear, and it spins the engine at about 200 rpm until it fires. Then the pinion springs back."));
  SIM_PARTS.starterPin = new THREE.Mesh(gearGeo(0.018, 0.02, 10), MAT.steel); SIM_PARTS.starterPin.rotation.y = Math.PI / 2; SIM_PARTS.starterPin.position.set(0.02, 0, 0.04); SIM_PARTS.starter.add(SIM_PARTS.starterPin);
  L.add(part(cyl(0.05, 0.05, V3(ax - 0.02, ENG.cy + 0.2, 0.16), V3(ax - 0.12, ENG.cy + 0.2, 0.16), 18, MAT.alu), "elec", "The alternator", "Driven by the belt at about twice engine speed: a spinning electromagnet inside coils makes the electricity that runs the car and charges the battery once the engine is running."));
  L.add(part(box(0.18, 0.04, 0.14, 0.62, 0.72, 0.3, MAT.elec), "elec", "The engine computer (ECU)", "Reads sensors - crankshaft position, air flow, throttle, coolant temperature, the oxygen left in the exhaust - hundreds of times a second, and decides when each injector opens and for how long, and when each spark fires."));
  const c1 = pipe([V3(1.66, 0.78, 0.4), V3(1.4, 0.5, 0.0), V3(0.9, 0.36, -0.15), V3(DRV.clutchX - 0.05, ENG.cy - 0.06, -0.17)], 0.008, MAT.red, 30); L.add(part(c1, "elec", "The starter cable", "A heavy cable: the starter draws 100-200 amps while cranking."));
  const c2 = pipe([V3(ax - 0.07, ENG.cy + 0.2, 0.16), V3(1.6, 0.7, 0.35), V3(1.78, 0.78, 0.4)], 0.005, MAT.red, 20); L.add(part(c2, "elec", "The charging cable", "From the alternator to the battery."));
  const c3 = pipe([V3(0.62, 0.72, 0.3), V3(0.95, 0.85, 0.1), V3(1.26, ENG.deck + 0.22, 0)], 0.004, MAT.elec, 20); L.add(part(c3, "elec", "The ignition and injector wiring", "From the engine computer to the coils and injectors."));
  flow(c1.userData.curve, "elec", 0xfff060, 10, 0.006, () => 2.5, () => SIM.cranking); flow(c2.userData.curve, "elec", 0xfff060, 6, 0.005, () => 0.8, () => SIM.running);
  flow(c3.userData.curve, "elec", 0xfff060, 6, 0.004, () => 1 + rpmK(), () => SIM.running || SIM.cranking); }
// the brake fluid: beads in the pipes while you brake
for (const p of BRK.lines) flow(p.userData.curve, "brakes", 0xff6040, 8, 0.006, () => 0.6, () => SIM.brake > 0.05);
// ---------- the simulation: the engine, the clutch, the gearbox, the car on the rollers ----------
// Engine: torque from the throttle along a torque curve (peak ~170 Nm at ~4,200 rpm), less friction and pumping losses (engine braking);
// an idle governor holds ~850 rpm; a rev limiter at 6,600. The clutch passes torque up to its grip (about 280 Nm fully engaged), slipping
// until both sides turn together. The car (1,250 kg, the rollers' inertia standing in for its mass) is pushed by the drive and held back
// by rolling resistance, air drag and the brakes. If the engine is dragged below ~380 rpm it stalls. All of it runs in slowed time.
const SIM = { running: false, cranking: false, crankT: 0, rpm: 0, th: 0, thrIn: 0, thr: 0, clutchIn: 0, clutch: 0, gear: "N", v: 0, wAng: 0, temp: 22, brake: 0, steer: 0, ts: 0.2, paused: false,
  wd: 0, wo: 0, angIn: 0, angC: 0, angO: 0, angM: {}, brakeHeat: 0, tcl: 0, msg: "" };
const GEAR_POS = { R: [-0.07, 0.06], 1: [0.07, -0.06], 2: [-0.07, -0.06], 3: [0.07, 0], 4: [-0.07, 0], 5: [0.07, 0.06], N: [0, 0] };   // the lever's H pattern [fore-aft, across]
const SIM_LOCK = { R: "5R", 1: "12", 2: "12", 3: "34", 4: "34", 5: "5R" };
function torqueCurve(rpm) { return Math.max(40, 170 * (1 - ((rpm - 4200) / 5200) ** 2)); }
function simStep(h) { const S = SIM; let we = S.rpm * TAU / 60;
  S.thr += (S.thrIn - S.thr) * Math.min(1, h * 8); 
  // the pedal goes down quickly, and comes up the way a careful driver lets it, over a second and a half
  // (and lingers at the biting point while the disc is still slipping a lot, so the engine is not dragged down and stalled)
  const g0 = DRV.ratios[S.gear] ?? 0, slip0 = we - S.v / DRV.R * g0 * DRV.final, bite = g0 !== 0 && S.clutch > 0.25 && S.clutch < 0.7 && Math.abs(slip0) > 15;
  S.clutch += (S.clutchIn - S.clutch) * Math.min(1, h * (S.clutchIn > S.clutch ? 8 : bite ? 0.5 : 1.6));
  const g = DRV.ratios[S.gear] ?? 0, eng = 1 - S.clutch, wWheel = S.v / DRV.R, wIn = wWheel * g * DRV.final;
  let T = 0; if (S.running) { const idle = clampN((900 - S.rpm) / 250, 0, 0.6) + 0.05, te = Math.max(S.thr, idle); T = S.rpm > 6600 ? 0 : te * torqueCurve(S.rpm); }
  const Ts = S.cranking ? (S.rpm < 230 ? 70 : 20) : 0, Tf = S.rpm > 1 ? 10 + 0.0025 * S.rpm + 10 * (1 - S.thr) * S.rpm / 3000 : 0;
  let Tcl = 0; if (g !== 0) { const Tc = 280 * eng * eng; Tcl = clampN((we - wIn) * 60, -Tc, Tc); }
  we = Math.max(0, we + h * (T + Ts - Tf - Tcl) / 0.2); S.rpm = we * 60 / TAU; S.tcl = Tcl;
  const Fd = Tcl * g * DRV.final * 0.92 / DRV.R, Fr = Math.abs(S.v) > 0.03 ? Math.sign(S.v) * (130 + 0.42 * S.v * S.v) : 0, Fb = S.brake * 9000;
  let dv = h * (Fd - Fr) / 1250; const bv = h * Fb / 1250; S.v += dv; if (Math.abs(S.v) <= bv) S.v = 0; else S.v -= Math.sign(S.v) * bv;
  if (Math.abs(S.v) < 0.02 && Math.abs(Fd) < 140) S.v = 0;   // (the tyres' rolling resistance holds a car that is barely pushed)
  S.brakeHeat = Math.max(0, S.brakeHeat + h * (S.brake * Math.abs(S.v) * 0.03 - 0.02));
  // starting and stalling
  if (S.cranking) { S.crankT += h; if (S.rpm > 180) { S.cranking = false; S.running = true; S.runT = 0; say("The engine has started. Watch the four strokes in each cylinder - slow time down to follow them."); }
    else if (S.crankT > 3) { S.cranking = false; say("It did not start. Try again."); } }
  if (S.running) S.runT += h;
  // (just after it catches the engine is still rising to idle: give it a moment before calling it a stall)
  if (S.running && S.rpm < 380 && !S.cranking && S.runT > 1.2) { S.running = false; say("Stalled! The engine was dragged below its idling speed: let the clutch out more gently, with a little more throttle. Press the clutch, then Start."); }
  // coolant temperature: the engine's waste heat in, a little lost from the block; the radiator takes more once the thermostat opens at ~88 °C
  const heat = S.running ? 0.35 + 1.6 * S.thr * S.rpm / 6000 : 0, cool = (S.temp - 20) * 0.002 + Math.max(0, S.temp - 88) * 0.12;
  S.temp += h * (heat - cool);
  // the turning parts
  S.th += we * h;
  // the clutch disc and input shaft: in gear they turn with the wheels (through the box); in neutral with the engine when the clutch is up
  S.wd = g !== 0 ? wIn : (eng > 0.5 ? we : S.wd * Math.exp(-h * 0.5));
  S.angIn += S.wd * h; S.angC += -S.wd / DRV.k * h; S.wo = wWheel * DRV.final; S.angO += S.wo * h; S.wAng += wWheel * h; }
// gear changes: only with the clutch down (or the synchronisers crunch); the lever and collars move
function setGear(gr) { if (gr === SIM.gear) return; if (SIM.clutch < 0.85 && SIM.clutchIn < 0.85 && (SIM.running || Math.abs(SIM.v) > 0.3)) { SOUNDC.grind(); say("Crunch! Press the clutch first: it disconnects the engine so the synchronisers can bring the gears to the same speed."); return; }
  SIM.gear = gr; SOUNDC.clunk(); say(gr === "N" ? "Neutral: no gear is locked to the output shaft - all the main-shaft gears spin freely." : gr === "R" ? "Reverse: the idler gear slides in between the reverse gears, so the output shaft turns backwards." : gr === "4" ? "4th: the collar locks the input shaft straight to the output shaft - direct drive, 1:1." : `Gear ${gr}: the collar slides across and locks the ${gr}${["", "st", "nd", "rd", "th", "th"][+gr]} gear to the output shaft (ratio ${DRV.ratios[gr]}:1).`); }
function startEngine() { if (SIM.running) { SIM.running = false; say("Engine off."); return; } if (SIM.gear !== "N" && SIM.clutchIn < 0.85) { say("Press the clutch (or put it in neutral) before starting, or the car will lurch on the starter."); return; }
  SIM.cranking = true; SIM.crankT = 0; SOUNDC.starter(); say("Cranking: the starter's pinion meshes with the flywheel's ring gear and spins the engine; the fuel pump runs, the injectors spray, the plugs spark..."); }
// draw the moving parts from the state
function driveDraw(dt) { const S = SIM;
  engineDraw(S.th);
  // the clutch: the pressure plate lifts when the pedal is pressed; the disc turns with the input shaft
  DRV.pp.position.x = DRV.clutchX - 0.02 - S.clutch * 0.006; DRV.pp.rotation.x = -S.th; DRV.bearing.position.x = DRV.clutchX - 0.0525 + S.clutch * 0.008; DRV.disc.rotation.x = -S.angIn;
  DRV.inS.rotation.x = -S.angIn; DRV.cS.rotation.x = -S.angC; DRV.outS.rotation.x = -S.angO;
  // the main-shaft gears spin on the output shaft at their own speeds (driven by the countershaft): counter-rotate them against the shaft
  for (const gg of ["1", "2", "3", "5", "R"]) { const q = Math.abs(DRV.ratios[gg]) / DRV.k, w = (gg === "R" ? -1 : 1) * S.wd / (DRV.k * q); S.angM[gg] = (S.angM[gg] ?? 0) + w * dt * S.ts;
    const locked = SIM_LOCK[S.gear] && S.gear === gg; DRV.gears["m" + gg].rotation.x = locked ? 0 : -(S.angM[gg] - S.angO); }
  DRV.idler.rotation.x = S.angC * 0.8;
  for (const k in DRV.collars) { const C = DRV.collars[k], gx = S.gear, xs = { 1: DRV.gears.m1.position.x, 2: DRV.gears.m2.position.x, 3: DRV.gears.m3.position.x, 4: DRV.gears.in.position.x, 5: DRV.gears.m5.position.x, R: DRV.gears.mR.position.x };
    const tgt = SIM_LOCK[gx] === k ? C.x0 + Math.sign(xs[gx] - C.x0) * 0.016 : C.x0; C.m.position.x += (tgt - C.m.position.x) * Math.min(1, dt * 10); }
  // the gears carrying the drive glow gold
  const hot = new Set(); if (S.gear !== "N" && Math.abs(S.tcl) > 2) { hot.add(DRV.gears.in); hot.add(DRV.collars[SIM_LOCK[S.gear]].m); if (S.gear !== "4") { hot.add(DRV.gears.c0); hot.add(DRV.gears["c" + S.gear]); hot.add(DRV.gears["m" + S.gear]); } }
  for (const k in DRV.gears) DRV.gears[k].material = hot.has(DRV.gears[k]) ? MAT.gearHot : MAT.gear; for (const k in DRV.collars) DRV.collars[k].m.material = hot.has(DRV.collars[k].m) ? MAT.gearHot : MAT.brass;
  const [lf, lz] = GEAR_POS[S.gear]; DRV.lever.rotation.set(lz * 3, 0, -lf * 3);
  // driveshaft, differential, half-shafts, rear wheels, rollers
  DRV.propSpin.rotation.x = S.angO; DRV.pinion.rotation.x = -S.angO; DRV.carrier.rotation.z = -S.wAng; for (const hs of DRV.half) hs.rotation.z = -S.wAng;
  for (const W of WHEELS) { if (!W.front) W.spin.rotation.z = -S.wAng; else W.steer.rotation.y = -S.steer * 0.55; }
  for (const r of DRV.rollers) r.rotation.z = S.wAng * DRV.R / 0.1;
  DRV.swheel.rotation.x = S.steer * 4.5; DRV.rack.position.z = S.steer * 0.06; for (const tr of DRV.trackRods) tr.position.z = S.steer * 0.06;
  // brakes: pedal, pads, discs warming
  BRK.pedal.rotation.z = -S.brake * 0.35; for (const W of WHEELS) { W.pads[0].position.z = -Math.sign(W.z) * 0.02 - 0.018 + S.brake * 0.003; W.pads[1].position.z = -Math.sign(W.z) * 0.02 + 0.018 - S.brake * 0.003;
    W.disc.material = S.brakeHeat > 0.3 ? discHot(S.brakeHeat) : MAT.iron; }
  // throttle butterfly, the starter pinion, the fan, fuel level, the injector sprays, the converter's heat
  SIM_PARTS.throttle.rotation.y = S.thr * 1.3; SIM_PARTS.starterPin.position.x = S.cranking ? -0.015 : 0.02; if (S.cranking) SIM_PARTS.starterPin.rotation.x -= dt * S.ts * 60;
  if (S.temp > 95 || (S.temp > 92 && S.v < 3)) SIM_PARTS.fan.rotation.x += dt * S.ts * 120;
  for (let i = 0; i < 4; i++) { const C = ENG.cyls[i]; C.spray.material.opacity = (S.running || S.cranking) && C.li > 0.15 && C.li < 0.8 && C.ph < 470 ? 0.7 : 0; }
  if (SIM_PARTS.cat) SIM_PARTS.cat.material = catMat(S.running ? clampN(S.temp / 90, 0, 1) * (0.3 + S.thr) : 0); }
const DISC_HOT = {}; function discHot(h) { const k = Math.min(9, Math.round(h * 3)); return DISC_HOT[k] ?? (DISC_HOT[k] = new THREE.MeshStandardMaterial({ color: 0x6e7278, metalness: 0.6, roughness: 0.5, emissive: new THREE.Color(0.25 * k / 9, 0.04 * k / 9, 0) })); }
const CAT_M = {}; function catMat(h) { const k = Math.min(8, Math.round(h * 8)); return CAT_M[k] ?? (CAT_M[k] = new THREE.MeshStandardMaterial({ color: 0x9a6a50, metalness: 0.6, roughness: 0.5, emissive: new THREE.Color(0.18 * k / 8, 0.05 * k / 8, 0) })); }
// "drive for me": a demonstration, step by step, with what to watch
const DEMO = { on: false, t: 0, step: 0 };
const DEMO_STEPS = [[0, () => { SIM.temp = 82; SIM.clutchIn = 1; setGear("N"); say("Demonstration. Clutch down, neutral. Starting the engine..."); }], [1.5, () => startEngine()],
  [5, () => say("Idling at about 850 rpm. Each cylinder in turn: intake (blue), compression (brighter), the spark and the burn (orange), exhaust (grey).")],
  [9, () => { setGear("1"); }], [10.5, () => SIM.thrIn = 0.25], [11, () => { SIM.clutchIn = 0.45; say("Letting the clutch out with a little throttle: it slips, then grips. The gold gears carry the drive.") }], [13, () => SIM.clutchIn = 0], [14, () => SIM.thrIn = 0.6],
  [16, () => { SIM.thrIn = 0; SIM.clutchIn = 1; }], [16.6, () => setGear("2")], [17.3, () => { SIM.clutchIn = 0; SIM.thrIn = 0.6; }],
  [21, () => { SIM.thrIn = 0; SIM.clutchIn = 1; }], [21.6, () => setGear("3")], [22.3, () => { SIM.clutchIn = 0; SIM.thrIn = 0.7; }],
  [27, () => { SIM.thrIn = 0; SIM.clutchIn = 1; }], [27.6, () => setGear("4")], [28.3, () => { SIM.clutchIn = 0; SIM.thrIn = 0.6; say("4th: direct drive. The countershaft still turns, but carries no power."); }],
  [34, () => { SIM.thrIn = 0; SIM.brake = 0.6; say("Braking: the pedal pressurises the fluid, the calipers squeeze the discs.") }], [35.2, () => { SIM.clutchIn = 1; }], [40, () => { SIM.brake = 0; setGear("N"); SIM.clutchIn = 0; say("Stopped, in neutral, idling. Your turn: the controls are yours."); DEMO.on = false; }]];
function demoStep(dt) { if (!DEMO.on) return; DEMO.t += dt; while (DEMO.step < DEMO_STEPS.length && DEMO.t >= DEMO_STEPS[DEMO.step][0]) DEMO_STEPS[DEMO.step++][1](); }
function startDemo() { DEMO.on = true; DEMO.t = 0; DEMO.step = 0; if (SIM.ts < 0.5) setTS(1); }

// ---------- sound: the engine's firing (thumps you can count in slow motion; a growl at speed), the starter, the gears ----------
const SOUNDC = (() => { let ctx = null, master, noise, eng, engG, engF, thumpG, intake, inG, starterO, starterG, lastFire = 0, firings = 0;
  const init = () => { if (ctx) { ctx.resume(); return; } ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
    const n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; noise = b;
    eng = ctx.createOscillator(); eng.type = "sawtooth"; engF = ctx.createBiquadFilter(); engF.type = "lowpass"; engF.frequency.value = 500; engG = ctx.createGain(); engG.gain.value = 0; eng.connect(engF).connect(engG).connect(master); eng.start();
    const ns = ctx.createBufferSource(); ns.buffer = noise; ns.loop = true; intake = ctx.createBiquadFilter(); intake.type = "bandpass"; intake.frequency.value = 900; intake.Q.value = 0.8; inG = ctx.createGain(); inG.gain.value = 0; ns.connect(intake).connect(inG).connect(master); ns.start();
    starterO = ctx.createOscillator(); starterO.type = "square"; starterO.frequency.value = 160; const sf = ctx.createBiquadFilter(); sf.type = "lowpass"; sf.frequency.value = 1200; starterG = ctx.createGain(); starterG.gain.value = 0; starterO.connect(sf).connect(starterG).connect(master); starterO.start(); };
  const burst = (f, q, dur, vol, type = "lowpass") => { if (!ctx) return; const s = ctx.createBufferSource(); s.buffer = noise; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ctx.createGain(), t0 = ctx.currentTime;
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0005, t0 + dur); s.connect(fl).connect(g).connect(master); s.start(t0, Math.random()); s.stop(t0 + dur + 0.05); };
  return { init, get ctx() { return ctx; },
    clunk() { burst(400, 1, 0.12, 0.5); }, grind() { burst(2500, 0.6, 0.5, 0.4, "bandpass"); }, starter() { if (!ctx) return; starterG.gain.setTargetAtTime(0.06, ctx.currentTime, 0.02); },
    fire(i) { if (!ctx) return; const t0 = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(90, t0); o.frequency.exponentialRampToValueAtTime(40, t0 + 0.15); g.gain.setValueAtTime(0.5, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.2); o.connect(g).connect(master); o.start(t0); o.stop(t0 + 0.25); burst(300, 0.7, 0.12, 0.35); },
    step(dt) { if (!ctx) return; const S = SIM, f = S.rpm / 30 * S.ts, cont = sstep(f, 18, 35), on = S.running ? 1 : 0, t = ctx.currentTime;   // (f: firings per real second)
      eng.frequency.setTargetAtTime(Math.max(10, f), t, 0.03); engF.frequency.setTargetAtTime(300 + 600 * S.thr + f * 2, t, 0.05); engG.gain.setTargetAtTime(on * cont * (0.12 + 0.12 * S.thr), t, 0.05);
      inG.gain.setTargetAtTime(on * cont * S.thr * 0.12, t, 0.05); intake.frequency.setTargetAtTime(600 + f * 6, t, 0.05);
      starterG.gain.setTargetAtTime(S.cranking ? 0.05 : 0, t, 0.03); starterO.frequency.setTargetAtTime(120 + S.rpm * 0.3 * S.ts + 40, t, 0.05); } }; })();
// a firing: when a cylinder's cycle passes its spark (heard as a thump in slow motion)
const FIRED = [0, 0, 0, 0];
function firingSounds() { for (let i = 0; i < 4; i++) { const ph = ENG.cyls[i].ph, prev = FIRED[i]; if (SIM.running && prev > 600 && ph < 120 && SIM.rpm / 30 * SIM.ts < 25) SOUNDC.fire(i); FIRED[i] = ph; } }
// ---------- messages ----------
const MSG = document.createElement("div"); MSG.style.cssText = "position:fixed;left:50%;bottom:150px;transform:translateX(-50%);max-width:720px;background:rgba(12,16,22,.85);color:#e8eef4;font:15px/1.4 -apple-system,Helvetica,sans-serif;padding:10px 16px;border-radius:10px;display:none;z-index:5;text-align:center";
document.body.appendChild(MSG); let msgT = 0;
function say(t, s = 7) { MSG.textContent = t; MSG.style.display = "block"; msgT = s; SIM.msg = t; XRP.dirty = true; }
function setTS(v) { SIM.ts = v; SIM.paused = false; say(v === 1 ? "Real time. (At idle the crankshaft turns 14 times a second - slow time down to see the strokes.)" : `Time slowed ${Math.round(1 / v)} times.`); }

// ---------- the controls, on screen ----------
const SYS_KEYS = ["engine", "drive", "fuel", "air", "exhaust", "cooling", "oil", "elec", "brakes", "steer", "susp", "body"];
const SYS_COL = { engine: "#b8bec6", drive: "#ffc040", fuel: "#e8c020", air: "#bfe8ff", exhaust: "#c8907a", cooling: "#30a8e8", oil: "#e09a30", elec: "#f0e060", brakes: "#e05040", steer: "#a0a8b0", susp: "#e05a40", body: "#a8c8e0" };
const UI = document.createElement("div"); UI.style.cssText = "position:fixed;left:0;right:0;bottom:0;background:rgba(12,16,22,.88);color:#dfe6ee;font:13px -apple-system,Helvetica,sans-serif;padding:8px 12px;z-index:4;display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center";
document.body.appendChild(UI);
const btn = (label, fn, title = "") => { const b = document.createElement("button"); b.textContent = label; b.title = title; b.style.cssText = "font:600 13px -apple-system,sans-serif;padding:5px 10px;border-radius:7px;border:0;background:#2c3440;color:#e8eef4;cursor:pointer"; b.onclick = e => { e.stopPropagation(); SOUNDC.init(); fn(b); }; return b; };
const grp = (title, ...els) => { const d = document.createElement("span"); d.style.cssText = "display:inline-flex;gap:4px;align-items:center"; if (title) { const t = document.createElement("span"); t.textContent = title; t.style.color = "#8a98a8"; d.appendChild(t); } els.forEach(e => d.appendChild(e)); UI.appendChild(d); return d; };
const holdBtn = (label, on, off) => { const b = btn(label, () => {}); b.onpointerdown = e => { e.stopPropagation(); SOUNDC.init(); on(); }; b.onpointerup = b.onpointerleave = () => off(); return b; };
const READ = document.createElement("span"); READ.style.cssText = "font:600 13px ui-monospace,monospace;color:#9ae8de;min-width:330px";
grp("", btn("Start / stop (E)", () => startEngine()), btn("Drive for me (D)", () => startDemo()));
grp("Pedals:", holdBtn("Throttle (W)", () => SIM.thrIn = 0.7, () => SIM.thrIn = 0), holdBtn("Brake (S)", () => SIM.brake = 1, () => SIM.brake = 0), btn("Clutch (C)", b => { SIM.clutchIn = SIM.clutchIn > 0.5 ? 0 : 1; }));
grp("Gear:", ...["R", "N", "1", "2", "3", "4", "5"].map(g => btn(g, () => setGear(g))));
grp("Time:", ...[[1, "1×"], [0.2, "1/5"], [0.04, "1/25"], [0.01, "1/100"]].map(([v, l]) => btn(l, () => setTS(v))), btn("Pause (P)", () => { SIM.paused = !SIM.paused; }));
grp("Show:", ...SYS_KEYS.map(k => { const b = btn(SYSN[k].split(" ")[0].replace(",", ""), bb => { SYS[k].visible = !SYS[k].visible; bb.style.opacity = SYS[k].visible ? 1 : 0.4; }); b.style.borderBottom = "3px solid " + SYS_COL[k]; return b; }), btn("Labels (L)", () => setLabels(!LABELS.on)));
UI.appendChild(READ);

// ---------- pointing at parts: a name; click for its card ----------
const TIP = document.createElement("div"); TIP.style.cssText = "position:fixed;pointer-events:none;background:rgba(12,16,22,.9);color:#fff;font:600 13px -apple-system,sans-serif;padding:4px 8px;border-radius:6px;display:none;z-index:6";
document.body.appendChild(TIP);
const CARDD = document.createElement("div"); CARDD.style.cssText = "position:fixed;right:16px;top:16px;width:360px;background:rgba(12,16,22,.94);color:#e8eef4;font:14px/1.5 -apple-system,Helvetica,sans-serif;padding:14px 18px;border-radius:12px;display:none;z-index:6";
document.body.appendChild(CARDD); CARDD.onclick = () => CARDD.style.display = "none";
const visibleIn = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
const RAY = new THREE.Raycaster();
function pick(origin, dir) { RAY.set(origin, dir); const hits = RAY.intersectObjects(PARTS.filter(visibleIn), false); let first = null;
  // the glass body is in front of nearly everything: point through it to the part behind, unless there is nothing behind
  for (const h of hits) { const p = h.object.userData.part; if (!p) continue; if (p.sys !== "body") return h; first ??= h; } return first; }
const HILITE = new THREE.BoxHelper(undefined, 0xffe060); HILITE.visible = false; scene.add(HILITE);
function hilite(o) { if (!o) { HILITE.visible = false; return; } HILITE.setFromObject(o); HILITE.visible = true; }
function showCard(p) { CARDD.innerHTML = `<div style="font:600 19px Georgia,serif;color:#fff3da">${p.name}</div><div style="color:${SYS_COL[p.sys] ?? "#9ae8de"};font-weight:600;margin:2px 0 8px">${SYSN[p.sys]}</div><div>${p.info}</div><div style="color:#7a8a98;font-size:12px;margin-top:10px">click to close</div>`; CARDD.style.display = "block"; XRP.card = p; XRP.dirty = true; }
const PTR = new THREE.Vector2(); let hoverP = null, downXY = null;
renderer.domElement.addEventListener("pointermove", e => { PTR.set(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1); RAY.setFromCamera(PTR, camera); const h = pick(RAY.ray.origin, RAY.ray.direction);
  hoverP = h?.object ?? null; hilite(hoverP); if (h) { TIP.textContent = h.object.userData.part.name; TIP.style.left = e.clientX + 14 + "px"; TIP.style.top = e.clientY + 10 + "px"; TIP.style.display = "block"; } else TIP.style.display = "none"; });
renderer.domElement.addEventListener("click", e => { if (downXY && Math.hypot(e.clientX - downXY[0], e.clientY - downXY[1]) > 5) return; if (hoverP) showCard(hoverP.userData.part); });

// labels over the main assemblies (L)
const LABELS = { on: false, list: [] };
function labelSprite(text, col) { const c = document.createElement("canvas"); c.width = 512; c.height = 96; const g = c.getContext("2d"); g.fillStyle = "rgba(12,16,22,.85)"; g.beginPath(); g.roundRect(4, 4, 504, 88, 20); g.fill(); g.fillStyle = col; g.fillRect(4, 4, 12, 88);
  g.fillStyle = "#fff"; g.font = "600 40px -apple-system,Helvetica,sans-serif"; g.fillText(text, 30, 62); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true })); s.scale.set(0.42, 0.08, 1); s.renderOrder = 50; return s; }
for (const [t, sys, x, y, z] of [["Engine", "engine", 1.27, 1.02, 0], ["Clutch", "drive", DRV.clutchX, 0.72, -0.25], ["Gearbox", "drive", 0.6, 0.66, 0.25], ["Driveshaft", "drive", -0.4, 0.55, 0], ["Differential", "drive", -1.285, 0.62, 0], ["Radiator", "cooling", 1.97, 0.95, 0],
  ["Battery", "elec", 1.72, 0.95, 0.44], ["Fuel tank", "fuel", -0.95, 0.62, 0], ["Catalytic converter", "exhaust", 0.47, 0.42, 0.45], ["Silencer", "exhaust", -1.75, 0.5, 0.5], ["Brake master cylinder", "brakes", 1.0, 0.95, -0.55], ["Steering rack", "steer", 1.12, 0.52, 0.55],
  ["Air filter", "air", 1.78, 0.88, -0.45], ["Rolling road", "dyno", -1.285, 0.25, 1.15]]) { const s = labelSprite(t, SYS_COL[sys] ?? "#9ae8de"); s.position.set(x, y, z); s.visible = false; CAR.add(s); LABELS.list.push(s); }
function setLabels(on) { LABELS.on = on; for (const s of LABELS.list) s.visible = on; }

// ---------- keys, and the camera on a computer: drag to turn round the car, wheel to come closer, right-drag to move ----------
const KEYS = {};
addEventListener("keydown", e => { if (KEYS[e.code]) return; KEYS[e.code] = true; SOUNDC.init(); start();
  if (e.code === "KeyE") startEngine(); if (e.code === "KeyD") startDemo(); if (e.code === "KeyC") SIM.clutchIn = SIM.clutchIn > 0.5 ? 0 : 1; if (e.code === "KeyP") SIM.paused = !SIM.paused; if (e.code === "KeyL") setLabels(!LABELS.on);
  const gk = { Digit1: "1", Digit2: "2", Digit3: "3", Digit4: "4", Digit5: "5", KeyR: "R", KeyN: "N" }[e.code]; if (gk) setGear(gk);
  if (e.code === "BracketLeft") setTS([1, 0.2, 0.04, 0.01][Math.min(3, [1, 0.2, 0.04, 0.01].indexOf(SIM.ts) + 1)]); if (e.code === "BracketRight") setTS([1, 0.2, 0.04, 0.01][Math.max(0, [1, 0.2, 0.04, 0.01].indexOf(SIM.ts) - 1)]); });
addEventListener("keyup", e => { KEYS[e.code] = false; });
const ORB = { yaw: 0.9, pitch: 0.32, dist: 6.2, tgt: V3(0, 0.55, 0) }; let drag = null;
renderer.domElement.addEventListener("pointerdown", e => { downXY = [e.clientX, e.clientY]; drag = { x: e.clientX, y: e.clientY, b: e.button }; SOUNDC.init(); start(); });
addEventListener("pointerup", () => drag = null);
addEventListener("pointermove", e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
  if (drag.b === 2 || e.shiftKey) { const r = V3(Math.cos(ORB.yaw), 0, -Math.sin(ORB.yaw)); ORB.tgt.addScaledVector(r, -dx * 0.004 * ORB.dist / 5).y += dy * 0.004 * ORB.dist / 5; } else { ORB.yaw -= dx * 0.006; ORB.pitch = clampN(ORB.pitch + dy * 0.005, -0.2, 1.4); } });
renderer.domElement.addEventListener("contextmenu", e => e.preventDefault());
addEventListener("wheel", e => { ORB.dist = clampN(ORB.dist * (1 + e.deltaY * 0.001), 0.4, 15); }, { passive: true });
function orbit() { const cp = Math.cos(ORB.pitch); camera.position.set(ORB.tgt.x + Math.sin(ORB.yaw) * cp * ORB.dist, ORB.tgt.y + Math.sin(ORB.pitch) * ORB.dist, ORB.tgt.z + Math.cos(ORB.yaw) * cp * ORB.dist); camera.lookAt(ORB.tgt); }
let started = false; const intro = document.getElementById("intro");
function start() { if (started) return; started = true; intro?.classList.add("gone"); say("Point at any part to see what it is; click it to read about it. Start the engine (E), or let it drive itself (D).", 9); }
intro?.addEventListener("click", () => { SOUNDC.init(); start(); });

// ---------- in the headset: mixed reality (the car in your room) or VR; a panel on your left wrist; point with your right hand ----------
// Right hand: trigger = press a button or pick a part. Right stick: forward = throttle, back = brake. Left grip: hold the clutch down.
// Left stick: steer. A / B: gear up / down. X: start or stop the engine. Y: drive for me.
const XRP = (() => { const c = document.createElement("canvas"); c.width = 1024; c.height = 760; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3 * 760 / 1024), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, toneMapped: false })); mesh.renderOrder = 60; mesh.visible = false;
  const cardC = document.createElement("canvas"); cardC.width = 1024; cardC.height = 560; const cardT = new THREE.CanvasTexture(cardC); cardT.colorSpace = THREE.SRGBColorSpace;
  const card = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.3), new THREE.MeshBasicMaterial({ map: cardT, transparent: true, depthTest: false, toneMapped: false })); card.renderOrder = 61; card.visible = false; scene.add(card);
  return { c, t, mesh, btns: [], hover: null, dirty: true, card: null, cardMesh: card, cardC, cardT, size: 1, mr: false }; })();
function xrButtons() { const B = [], add = (id, label, x, y, w = 150, h = 62) => B.push({ id, label, x, y, w, h });
  add("start", SIM.running ? "Stop" : "Start", 20, 20, 190); add("demo", "Drive for me", 220, 20, 230); add("clutch", SIM.clutchIn > 0.5 ? "Clutch: down" : "Clutch: up", 460, 20, 260); add("labels", LABELS.on ? "Labels: on" : "Labels: off", 730, 20, 274);
  ["R", "N", "1", "2", "3", "4", "5"].forEach((g, k) => add("g" + g, g, 20 + k * 142, 92, 130)); [[1, "1×"], [0.2, "1/5"], [0.04, "1/25"], [0.01, "1/100"]].forEach(([v, l], k) => add("t" + v, l, 20 + k * 150, 164, 140)); add("pause", SIM.paused ? "Resume" : "Pause", 620, 164, 180);
  SYS_KEYS.forEach((k, i) => add("sys_" + k, SYSN[k].split(" ")[0].replace(",", ""), 20 + (i % 6) * 166, 236 + Math.floor(i / 6) * 72, 156));
  add("size", XRP.size === 1 ? "Size: full" : "Size: table", 20, 390, 240); add("place", "Place the car where I point", 270, 390, 420); add("exit", "Exit", 700, 390, 150); return B; }
function drawXRPanel() { const g = XRP.c.getContext("2d"); g.clearRect(0, 0, 1024, 760); g.fillStyle = "rgba(12,16,22,.92)"; g.beginPath(); g.roundRect(0, 0, 1024, 760, 30); g.fill();
  XRP.btns = xrButtons(); for (const b of XRP.btns) { const on = (b.id === "g" + SIM.gear) || (b.id === "t" + SIM.ts) || (b.id.startsWith("sys_") && SYS[b.id.slice(4)].visible);
    g.fillStyle = b.id === XRP.hover ? "#4a5a70" : on ? "#2e5a50" : "#2c3440"; g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 12); g.fill(); if (b.id.startsWith("sys_")) { g.fillStyle = SYS_COL[b.id.slice(4)]; g.fillRect(b.x + 8, b.y + b.h - 8, b.w - 16, 4); }
    g.fillStyle = "#eef2f6"; g.font = "600 30px -apple-system,Helvetica,sans-serif"; g.fillText(b.label, b.x + 14, b.y + 41, b.w - 20); }
  g.fillStyle = "#9ae8de"; g.font = "600 30px ui-monospace,monospace"; g.fillText(readout(), 24, 500); g.fillStyle = "#e8eef4"; g.font = "26px -apple-system,Helvetica,sans-serif";
  const words = (SIM.msg || "").split(" "); let line = "", y = 550; for (const w of words) { if (g.measureText(line + w).width > 970) { g.fillText(line, 24, y); y += 34; line = ""; if (y > 740) break; } line += w + " "; } if (y <= 740) g.fillText(line, 24, y);
  XRP.t.needsUpdate = true; XRP.dirty = false; }
function xrPress(id) { if (id === "start") startEngine(); else if (id === "demo") startDemo(); else if (id === "clutch") SIM.clutchIn = SIM.clutchIn > 0.5 ? 0 : 1; else if (id === "labels") setLabels(!LABELS.on);
  else if (id[0] === "g") setGear(id.slice(1)); else if (id[0] === "t") setTS(+id.slice(1)); else if (id === "pause") SIM.paused = !SIM.paused; else if (id.startsWith("sys_")) SYS[id.slice(4)].visible = !SYS[id.slice(4)].visible;
  else if (id === "size") { XRP.size = XRP.size === 1 ? 0.25 : 1; placeCar(null); } else if (id === "place") XRP.placing = true; else if (id === "exit") renderer.xr.getSession()?.end(); XRP.dirty = true; }
function drawXRCard(p) { const g = XRP.cardC.getContext("2d"); g.clearRect(0, 0, 1024, 560); g.fillStyle = "rgba(12,16,22,.94)"; g.beginPath(); g.roundRect(0, 0, 1024, 560, 30); g.fill();
  g.fillStyle = "#fff3da"; g.font = "600 46px Georgia,serif"; g.fillText(p.name, 30, 66, 960); g.fillStyle = SYS_COL[p.sys] ?? "#9ae8de"; g.font = "600 28px -apple-system,sans-serif"; g.fillText(SYSN[p.sys], 30, 108);
  g.fillStyle = "#e8eef4"; g.font = "28px -apple-system,Helvetica,sans-serif"; let line = "", y = 158; for (const w of p.info.split(" ")) { if (g.measureText(line + w).width > 960) { g.fillText(line, 30, y); y += 36; line = ""; } line += w + " "; } g.fillText(line, 30, y);
  g.fillStyle = "#7a8a98"; g.font = "22px -apple-system,sans-serif"; g.fillText("point at another part, or at the card to close it", 30, 540); XRP.cardT.needsUpdate = true; }
// the car's place in your room: in front of you, side-on; full size on the floor, or a quarter size at table height
function placeCar(at) { const cam = camera.getWorldPosition(V3()), f = camera.getWorldDirection(V3()); f.y = 0; f.normalize(); const s = XRP.size;
  const p = at ?? cam.clone().addScaledVector(f, s === 1 ? 2.8 : 0.9); CAR.position.set(p.x, s === 1 ? 0 : 0.72, p.z); CAR.scale.setScalar(s); CAR.rotation.y = Math.atan2(-f.x, -f.z); }
const HANDS = [0, 1].map(i => { const c = renderer.xr.getController(i); rig.add(c); c.addEventListener("connected", e => { c.userData.hand = e.data.handedness; c.userData.gp = e.data.gamepad; }); return c; });
const GRIPS = [0, 1].map(i => { const g = renderer.xr.getControllerGrip(i); rig.add(g); g.addEventListener("connected", e => { if (e.data.handedness === "left") { XRP.mesh.position.set(0, 0.06, 0.02); XRP.mesh.rotation.set(-1.0, 0, 0); g.add(XRP.mesh); } }); return g; });
const BEAM = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 1, 6).translate(0, -0.5, 0).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x80d0ff, transparent: true, opacity: 0.6, depthTest: false })); BEAM.renderOrder = 62;
for (const c of HANDS) c.addEventListener("selectstart", () => { if (c.userData.hand !== "right") return; SOUNDC.init();
  if (XRP.hover) { xrPress(XRP.hover); return; }
  if (XRP.placing) { const o = c.getWorldPosition(V3()), d = V3(0, 0, -1).applyQuaternion(c.getWorldQuaternion(new THREE.Quaternion())), y0 = XRP.size === 1 ? 0 : 0.72; if (d.y < -0.05) { const t = (y0 - o.y) / d.y; placeCar(o.addScaledVector(d, t)); } XRP.placing = false; return; }
  if (XRP.cardMesh.visible && XRP.cardHit) { XRP.cardMesh.visible = false; return; }
  if (XRP.point) { const p = XRP.point.userData.part; drawXRCard(p); const cam = camera.getWorldPosition(V3()), f = camera.getWorldDirection(V3()); XRP.cardMesh.position.copy(cam).addScaledVector(f, 0.7); XRP.cardMesh.position.y -= 0.12; XRP.cardMesh.lookAt(cam); XRP.cardMesh.visible = true; } });
function xrInput(dt) { let thr = 0, brk = 0, clutch = null, steer = 0;
  for (const c of HANDS) { const gp = c.userData.gp; if (!gp) continue; const ax = gp.axes, sx = ax[2] ?? 0, sy = ax[3] ?? 0, b = gp.buttons;
    if (c.userData.hand === "right") { thr = Math.max(0, -sy); brk = Math.max(0, sy); if (b[4]?.pressed && !c.userData.a) gearStep(1); if (b[5]?.pressed && !c.userData.b) gearStep(-1); c.userData.a = b[4]?.pressed; c.userData.b = b[5]?.pressed; }
    else { clutch = !!b[1]?.pressed; steer = sx; if (b[4]?.pressed && !c.userData.x) startEngine(); if (b[5]?.pressed && !c.userData.y) startDemo(); c.userData.x = b[4]?.pressed; c.userData.y = b[5]?.pressed; } }
  if (!DEMO.on) { SIM.thrIn = thr > 0.05 ? thr : 0; SIM.brake = brk > 0.1 ? brk : 0; if (clutch !== null && (clutch || XRP.gripWas)) SIM.clutchIn = clutch ? 1 : 0; XRP.gripWas = clutch; SIM.steer = steer; }
  // the right hand's pointer: the wrist panel first, then the card, then the car's parts
  const rc = HANDS.find(c => c.userData.hand === "right"); XRP.hover = null; XRP.point = null; XRP.cardHit = false; if (!rc) return; if (BEAM.parent !== rc) rc.add(BEAM);
  const o = rc.getWorldPosition(V3()), d = V3(0, 0, -1).applyQuaternion(rc.getWorldQuaternion(new THREE.Quaternion())); RAY.set(o, d); let len = 3;
  const ph = XRP.mesh.parent ? RAY.intersectObject(XRP.mesh)[0] : null;
  if (ph) { const x = ph.uv.x * 1024, y = (1 - ph.uv.y) * 760, b = XRP.btns.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h); XRP.hover = b?.id ?? null; len = ph.distance; }
  else { const ch = XRP.cardMesh.visible ? RAY.intersectObject(XRP.cardMesh)[0] : null; if (ch) { XRP.cardHit = true; len = ch.distance; } else { const h = pick(o, d); if (h) { XRP.point = h.object; len = h.distance; } } }
  hilite(XRP.point); BEAM.scale.z = len; if (XRP.hover !== XRP.lastHover) { XRP.lastHover = XRP.hover; XRP.dirty = true; }
  if (XRP.point !== XRP.lastPoint) { XRP.lastPoint = XRP.point; if (XRP.point) { TAGM.visible = true; drawTag(XRP.point.userData.part); } else TAGM.visible = false; }
  if (TAGM.visible && XRP.point) { const p = HILITE.geometry.boundingSphere ? XRP.point.getWorldPosition(V3()) : o; TAGM.position.copy(o).addScaledVector(d, Math.max(0.2, len - 0.05)); TAGM.position.y += 0.06; TAGM.lookAt(camera.getWorldPosition(V3())); } }
function gearStep(k) { const seq = ["R", "N", "1", "2", "3", "4", "5"], i = seq.indexOf(SIM.gear); setGear(seq[clampN(i + k, 0, seq.length - 1)]); }
const TAGC = document.createElement("canvas"); TAGC.width = 512; TAGC.height = 80; const TAGT = new THREE.CanvasTexture(TAGC); TAGT.colorSpace = THREE.SRGBColorSpace;
const TAGM = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.0375), new THREE.MeshBasicMaterial({ map: TAGT, transparent: true, depthTest: false, toneMapped: false })); TAGM.renderOrder = 63; TAGM.visible = false; scene.add(TAGM);
function drawTag(p) { const g = TAGC.getContext("2d"); g.clearRect(0, 0, 512, 80); g.fillStyle = "rgba(12,16,22,.9)"; g.beginPath(); g.roundRect(0, 0, 512, 80, 16); g.fill(); g.fillStyle = "#fff"; g.font = "600 34px -apple-system,sans-serif"; g.fillText(p.name, 16, 52, 480); TAGT.needsUpdate = true; }
async function enterXR(mode) { SOUNDC.init(); start(); const s = await navigator.xr.requestSession(mode, { optionalFeatures: ["local-floor"] }); renderer.xr.setReferenceSpaceType("local-floor"); await renderer.xr.setSession(s);
  XRP.mr = mode === "immersive-ar"; scene.background = XRP.mr ? null : BG; STUDIO.visible = !XRP.mr; camera.position.set(0, 0, 0); XRP.mesh.visible = true; XRP.needPlace = true; XRP.dirty = true;
  s.addEventListener("end", () => { scene.background = BG; STUDIO.visible = true; XRP.mesh.visible = false; XRP.cardMesh.visible = false; TAGM.visible = false; CAR.position.set(0, 0, 0); CAR.scale.setScalar(1); CAR.rotation.set(0, 0, 0); BEAM.parent?.remove(BEAM); }); }
{ const ARB = document.createElement("button"); ARB.textContent = "Put the car in your room (mixed reality)"; ARB.style.cssText = "display:none;position:fixed;right:18px;top:18px;z-index:7;padding:12px 20px;font:600 15px -apple-system,sans-serif;border:0;border-radius:10px;background:#2e6a5a;color:#fff;cursor:pointer";
  document.body.appendChild(ARB); const VRB = document.getElementById("vr");
  if (navigator.xr) { navigator.xr.isSessionSupported("immersive-ar").then(ok => { if (ok) { ARB.style.display = "block"; ARB.onclick = e => { e.stopPropagation(); enterXR("immersive-ar"); }; } }).catch(() => {});
    navigator.xr.isSessionSupported("immersive-vr").then(ok => { if (ok && VRB) { VRB.style.display = "block"; VRB.style.top = "70px"; VRB.style.bottom = "auto"; VRB.onclick = e => { e.stopPropagation(); enterXR("immersive-vr"); }; } }).catch(() => {}); } }

// ---------- the loop ----------
const readout = () => `${Math.round(SIM.rpm).toString().padStart(4)} rpm · ${(Math.abs(SIM.v) * 3.6).toFixed(0).padStart(3)} km/h · gear ${SIM.gear} · ${SIM.temp.toFixed(0)} °C · ${SIM.ts === 1 ? "real time" : "1/" + Math.round(1 / SIM.ts) + " time"}${SIM.paused ? " · paused" : ""}`;
const STROKE = ph => ph < 180 ? "power" : ph < 360 ? "exhaust" : ph < 540 ? "intake" : "compression";
const clock = new THREE.Clock(); let readT = 0;
renderer.setAnimationLoop(() => { const dt = Math.min(clock.getDelta(), 0.1), xr = renderer.xr.isPresenting;
  if (xr) { if (XRP.needPlace) { placeCar(null); XRP.needPlace = false; } xrInput(dt); }
  else { orbit(); if (!DEMO.on) { if (KEYS.KeyW) SIM.thrIn = 0.7; else if (SIM.thrIn === 0.7 && !KEYS.KeyW && !UI.matches(":hover")) SIM.thrIn = 0; SIM.brake = KEYS.KeyS ? 1 : (SIM.brake === 1 && !UI.matches(":hover") ? 0 : SIM.brake); SIM.steer += ((KEYS.ArrowLeft ? -1 : 0) + (KEYS.ArrowRight ? 1 : 0) - SIM.steer) * Math.min(1, dt * 3); } }
  const sdt = SIM.paused ? 0 : dt * SIM.ts; demoStep(dt); const n = Math.max(1, Math.ceil(sdt / 0.002)); for (let k = 0; k < n; k++) simStep(sdt / n);
  driveDraw(SIM.paused ? 0 : dt); flowsStep(sdt); firingSounds(); SOUNDC.step(dt);
  msgT -= dt; if (msgT <= 0 && MSG.style.display !== "none") MSG.style.display = "none";
  readT -= dt; if (readT <= 0) { readT = 0.2; READ.textContent = readout() + " · cyl 1: " + STROKE(ENG.cyls[0].ph ?? 0); if (xr) XRP.dirty = true; }
  if (xr && XRP.dirty) drawXRPanel();
  renderer.render(scene, camera); });
