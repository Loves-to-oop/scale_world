// shaft.js -- one drilled shaft of the new I-270 Mississippi River bridge (the "new Chain of Rocks Bridge"), built in your room in mixed reality.
// The floor of your room is the surface of the Mississippi at the bridge; below it, cut away to the outline of your room, the river, its bed and
// the limestone. At real size, a 9-ft steel casing is driven down through the water and the riverbed to the rock, the soil inside it is dug
// out, a socket is drilled into the limestone, the bottom is checked, the reinforcing cage is lowered in, and concrete is poured from the
// bottom up under water until the shaft is finished. Built into shaft.html by build.py.
//
// What it rests on: IDOT contract 76J90's plans (eastbound pier 13: pier table, sheets 385-457; shaft details, sheets 430-433), the special
// provisions, the structure geotechnical report, and the IDOT/MoDOT presentation to the TEAM conference (2023): see SHAFT_SRC below and the
// notes on each step. What the record does not give (the make of each machine, how long each step took at this pier) is shown as typical
// and said so on the panel.
const IS_HEADSET = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, IS_HEADSET ? 1 : 2)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.xr.enabled = true; renderer.localClippingEnabled = true; document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.03, 400), rig = new THREE.Group(); rig.add(camera); scene.add(rig);
addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clampN = THREE.MathUtils.clamp, lerpN = THREE.MathUtils.lerp, TAU = Math.PI * 2;
const sstep = (a, b, x) => { const t = clampN((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const BG = new THREE.Color(0x1c2328); scene.background = BG;
// the river's murk, thickening with distance (in 'real water' mode you see almost nothing past a foot or two)
const MURK = new THREE.FogExp2(0x6a6248, 0.03); scene.fog = MURK;

// ---------- the shaft: eastbound pier 13 (plan elevations, feet; the room's floor is the river's surface) ----------
const FT = 0.3048, IN = FT / 12;
const SH = (typeof SHAFT_SRC !== "undefined" ? SHAFT_SRC : {});
// pier table (sheet 433, Table 1): top of shaft 415.00, riverbed 363.80, top of rock 346.70, casing bottom at least 344.70 (2 ft into the rock), tip 321.20;
// estimated water surface 412.67 (sheets 216, 432); boring BB-28 (structure geotechnical report): sand to 347.3, weathered limestone to 346.7,
// light grey limestone to 326.7, shaley limestone below
const E = Object.assign({ water: 412.67, top: 415.0, bed: 363.8, weath: 347.3, rock: 346.7, shaley: 326.7, casTip: 344.7, tip: 321.2, casingOD: 9.0, casingT: 0.75, socket: 8.5 }, SH.elev || {});
const Y = el => (el - E.water) * FT;   // metres above the river's surface (your floor)
const R_CAS = E.casingOD * FT / 2, R_IN = R_CAS - E.casingT * IN, R_SOC = E.socket * FT / 2;
const Y_TOP = Y(E.top), Y_BED = Y(E.bed), Y_ROCK = Y(E.rock), Y_TIP = Y(E.tip), Y_PIT = Y_TIP - 2.5;
const CAS_TIP = Y(E.casTip), Y_SHALEY = Y(E.shaley), Y_WEATH = Y(E.weath);   // the casing goes 2 ft into the rock (sheet 432: 'embedded 2 ft into rock')
const CAS_LEN = Y_TOP - CAS_TIP;
// the cage (sheets 432, 433, 435): #14 bars (1.69 in), 22 single bars alternating with 22 bundles of two (66 bars at 44 places), epoxy coated (green);
// a #7 spiral (0.875 in) at 4-in pitch through the casing and 6-in pitch in the socket; 5-in cover in the casing, 2-in in the socket; 8 steel tubes for
// crosshole sonic logging [I: 2-in tubes, the size not in the record]; the bars run 11 ft 5 in up into the transfer beam
const CAGE = Object.assign({ pos: 44, barIn: 1.693, spiralIn: 0.875, pitchCas: 4, pitchSoc: 6, rOut: 4.08, csl: 8, cslIn: 2, aboveTop: 11.42 }, SH.cage || {});

// ---------- materials ----------
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });
const CLIP = [];   // the room's walls as clipping planes: everything below your floor is cut to your room
const clipM = m => { m.clippingPlanes = CLIP; return m; };
const tex = (w, h, draw, rep = [1, 1]) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
let sd = 77; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
const RUST = tex(256, 512, (g, w, h) => { g.fillStyle = "#8a4a26"; g.fillRect(0, 0, w, h); for (let k = 0; k < 9000; k++) { const v = rnd(); g.fillStyle = v < 0.5 ? `rgba(60,30,16,${0.15 + rnd() * 0.2})` : `rgba(190,110,60,${0.1 + rnd() * 0.2})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 5, 1 + rnd() * 9); }
  for (let k = 0; k < 6; k++) { const y = (k + 0.5) * h / 6; g.fillStyle = "rgba(40,22,12,0.5)"; g.fillRect(0, y, w, 2); } }, [3, 2]);   // rust, and the girth welds between casing sections
const MAT = {
  casing: clipM(M(0xffffff, { map: RUST, metalness: 0.45, roughness: 0.65, side: THREE.DoubleSide })),
  steel: clipM(M(0x6e7276, { metalness: 0.6, roughness: 0.5 })), yellow: clipM(M(0xd8a21c, { roughness: 0.6 })), dark: clipM(M(0x2a2c2e, { roughness: 0.7 })),
  rebar: clipM(M(0x4f8a52, { metalness: 0.2, roughness: 0.55 })),   // epoxy-coated reinforcing bars: green csl: clipM(M(0x9aa0a6, { metalness: 0.6, roughness: 0.4 })),
  soil: clipM(M(0x5a4a36, { roughness: 1 })), conc: clipM(M(0xb8b4aa, { roughness: 0.9 })), fresh: clipM(M(0x8e8a82, { roughness: 0.5 })),
  socket: clipM(M(0x56544e, { roughness: 1, side: THREE.BackSide })), cable: clipM(new THREE.LineBasicMaterial({ color: 0x222222 })),
};

// ---------- your room: walls from the Quest's room scan (Space Setup), or your Guardian boundary; otherwise a 5 m room ----------
const ROOM = { walls: [], H: 2.6, cx: 0, cz: 0, src: "a 5 m room (no room scan)" };
function boxWalls(cx, cz, w, d) { const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, P = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  return P.map((a, i) => { const b = P[(i + 1) % 4], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); let nx = -dz / l, nz = dx / l; if (nx * (cx - (a[0] + b[0]) / 2) + nz * (cz - (a[1] + b[1]) / 2) < 0) { nx = -nx; nz = -nz; } return { a, b, n: [nx, nz] }; }); }
// (the room-scan reading is microbes.js's: the floor round your feet, the walls along it, the ceiling over your head)
function roomFromPlanes(frame, ref, head) { const L = []; let ceil = null; const hx = head ? head.x : 0, hz = head ? head.z : 0;
  frame.detectedPlanes.forEach(P => { const pose = frame.getPose(P.planeSpace, ref); if (!pose) return; L.push({ label: P.semanticLabel || "", polygon: P.polygon, m: new THREE.Matrix4().fromArray(pose.transform.matrix) }); });
  const flat = p => p.polygon.map(q => V3(q.x, 0, q.z).applyMatrix4(p.m)), inside = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i].z > z) !== (P[j].z > z) && x < (P[j].x - P[i].x) * (z - P[i].z) / (P[j].z - P[i].z) + P[i].x) c = !c; return c; };
  const segD = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1e-9))); return Math.hypot(x - ax - t * dx, z - az - t * dz); };
  const floors = L.filter(p => /floor/i.test(p.label)).map(flat), myFloor = floors.find(P => inside(P, hx, hz)) || null;
  const ceils = L.filter(p => /ceiling/i.test(p.label)), myCeil = ceils.find(p => inside(flat(p), hx, hz)); if (myCeil) ceil = V3().setFromMatrixPosition(myCeil.m).y;
  if (myFloor) return { walls: polyWalls(myFloor), ceil, src: "your room scan" };
  const all = L.filter(p => /wall/i.test(p.label) && !/art/i.test(p.label)).map(p => { const pos = V3().setFromMatrixPosition(p.m), xa = V3(1, 0, 0).transformDirection(p.m), za = V3(0, 0, 1).transformDirection(p.m), useX = Math.abs(xa.y) < Math.abs(za.y), t = (useX ? xa : za).clone().setY(0).normalize();
    const hv = p.polygon.map(q => useX ? q.x : q.z), lo = Math.min(...hv), hi = Math.max(...hv), c = pos.clone().addScaledVector(t, (lo + hi) / 2), W = hi - lo; return { a: [c.x - t.x * W / 2, c.z - t.z * W / 2], b: [c.x + t.x * W / 2, c.z + t.z * W / 2], m: [c.x, c.z] }; });
  const walls = all.map(w => { const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], l = Math.hypot(dx, dz) || 1; let nx = -dz / l, nz = dx / l; if (nx * (hx - w.m[0]) + nz * (hz - w.m[1]) < 0) { nx = -nx; nz = -nz; } return { a: w.a, b: w.b, n: [nx, nz] }; });
  return { walls, ceil, src: "your room scan" }; }
function polyWalls(P) { const n = P.length; let cx = 0, cz = 0; for (const q of P) { cx += q.x / n; cz += q.z / n; } const out = [];
  for (let k = 0; k < n; k++) { const A = P[k], B = P[(k + 1) % n], dx = B.x - A.x, dz = B.z - A.z, l = Math.hypot(dx, dz); if (l < 0.25) continue; let nx = -dz / l, nz = dx / l; if (nx * (cx - (A.x + B.x) / 2) + nz * (cz - (A.z + B.z) / 2) < 0) { nx = -nx; nz = -nz; } out.push({ a: [A.x, A.z], b: [B.x, B.z], n: [nx, nz] }); }
  return out; }
function roomFromBounds(frame, ref, bs) { const pose = frame.getPose(bs, ref); if (!pose) return null; const m = new THREE.Matrix4().fromArray(pose.transform.matrix); return { walls: polyWalls(bs.boundsGeometry.map(p => V3(p.x, 0, p.z).applyMatrix4(m))), ceil: null, src: "your Guardian boundary" }; }

// ---------- the river, cut away under your room ----------
const PIT = new THREE.Group(); scene.add(PIT);
// the pit's walls: the river water, the riverbed's silt, sand and gravel, and the limestone, by depth (the cut faces of a well under your room)
const STRATA = { water: [0.30, 0.27, 0.18], soil: [0.40, 0.33, 0.24], rock: [0.52, 0.51, 0.48] };
const WALLM = clipM(new THREE.ShaderMaterial({ side: THREE.DoubleSide, clipping: true, uniforms: { uBed: { value: Y_BED }, uRock: { value: Y_ROCK }, uWeath: { value: Y_WEATH }, uShaley: { value: Y_SHALEY }, uMurk: { value: 0 }, uT: { value: 0 } },
  vertexShader: "#include <clipping_planes_pars_vertex>\nvarying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <clipping_planes_vertex>\n}",
  fragmentShader: `#include <clipping_planes_pars_fragment>
uniform float uBed, uRock, uWeath, uShaley, uMurk, uT; varying vec3 vW;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
void main(){
  #include <clipping_planes_fragment>
  float y = vW.y, u = vW.x + vW.z; vec3 c;
  if (y > uBed) { float d = -y; c = mix(vec3(0.42,0.44,0.32), vec3(0.16,0.18,0.14), clamp(d / 14.0, 0.0, 1.0)); c *= 0.85 + 0.15 * n2(vec2(u * 0.9 + uT * 0.4, y * 0.7 - uT * 0.2)); c += vec3(0.08, 0.08, 0.05) * pow(n2(vec2(u * 3.0 + uT, y * 3.0)), 6.0) * smoothstep(-4.0, 0.0, y); }   /* the river: a dim greenish-brown haze, darker with depth, shimmering near the top */
  else if (y > uWeath) { float g = n2(vec2(u * 9.0, y * 12.0)); c = mix(vec3(0.46,0.45,0.41), vec3(0.36,0.35,0.32), g); c *= 0.93 + 0.07 * sin(y * 18.0 + n2(vec2(u, y)) * 3.0); }   // grey sand, fine to coarse, loose (BB-28)
  else if (y > uRock) { c = mix(vec3(0.62,0.58,0.48), vec3(0.45,0.42,0.36), n2(vec2(u * 14.0, y * 30.0))); }   // weathered limestone
  else { float bed = abs(fract(y / 0.55 + 0.3 * n2(vec2(u * 0.4, y))) - 0.5); c = (y > uShaley ? vec3(0.66,0.65,0.61) : vec3(0.44,0.44,0.43)) * (0.86 + 0.14 * n2(vec2(u * 3.0, y * 3.0)));   /* light grey limestone; grey shaley limestone below */ c *= 1.0 - 0.25 * smoothstep(0.47, 0.5, bed) ; c *= 1.0 - 0.3 * step(0.97, n2(vec2(u * 2.0, y * 0.4))); }   // limestone in beds, with joints
  float dk = clamp(-y / 32.0, 0.0, 1.0); c *= 1.0 - 0.25 * dk;
  float tk = abs(fract(-y / 3.048 + 0.5) - 0.5) * 3.048; c = mix(c, vec3(0.85, 0.85, 0.75), 0.55 * (1.0 - smoothstep(0.012, 0.03, tk)));   /* a line every 10 ft of depth */
  gl_FragColor = vec4(pow(c, vec3(2.2)), 1.0);   /* (the colours above are as seen: made linear for the renderer) */
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` }));
const pitWalls = new THREE.Group(); PIT.add(pitWalls);
// the riverbed and the top of the rock: seen through (the water above them is drawn clear enough to see down to the work; "Real river" shows how murky it is)
const plane = (y, mat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), mat); m.position.y = y; PIT.add(m); return m; };
const BEDM = clipM(M(0x6a5a40, { transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide })), ROCKM = clipM(M(0x8a8880, { transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }));
const BED = plane(Y_BED, BEDM), ROCKTOP = plane(Y_ROCK, ROCKM), FLOOR = plane(Y_PIT, clipM(M(0x4a4944, { roughness: 1 })));
// the water's surface: your floor
const WATERM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, clipping: true, clippingPlanes: CLIP, uniforms: { uT: { value: 0 }, uMurk: { value: 0 }, uFlow: { value: new THREE.Vector2(0, 1) } },
  vertexShader: "#include <clipping_planes_pars_vertex>\nvarying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <clipping_planes_vertex>\n}",
  fragmentShader: `#include <clipping_planes_pars_fragment>
uniform float uT, uMurk; uniform vec2 uFlow; varying vec3 vW;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
void main(){
  #include <clipping_planes_fragment>
  vec2 p = vW.xz - uFlow * uT * 1.4;   // the current, about 1.4 m/s past the pier [I: typical of the river here]
  float w = n2(p * 1.6) * 0.6 + n2(p * 4.3 + 7.0) * 0.4, boil = smoothstep(0.62, 0.8, n2(p * 0.5 + 3.0));
  vec3 c = mix(vec3(0.42,0.36,0.24), vec3(0.55,0.49,0.34), w) + vec3(0.06) * boil;
  float a = mix(0.10 + 0.08 * w + 0.1 * boil, 0.96, uMurk);   /* a thin tint: the river drawn clear enough to see down */
  gl_FragColor = vec4(pow(c, vec3(2.2)), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
const WATER = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), WATERM); WATER.renderOrder = 5; scene.add(WATER);
function buildPit() { while (pitWalls.children.length) pitWalls.remove(pitWalls.children[0]); CLIP.length = 0;
  for (const w of ROOM.walls) { const n = V3(w.n[0], 0, w.n[1]); CLIP.push(new THREE.Plane(n.clone(), -(n.x * w.a[0] + n.z * w.a[1]) + 0.01));
    const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], l = Math.hypot(dx, dz), ext = 0.6, H = -Y_PIT;
    const g = new THREE.PlaneGeometry(l + ext * 2, H), m = new THREE.Mesh(g, WALLM); m.position.set((w.a[0] + w.b[0]) / 2, -H / 2, (w.a[1] + w.b[1]) / 2); m.rotation.y = Math.atan2(-dz, dx); m.userData.n = V3(w.n[0], 0, w.n[1]); m.userData.c = V3((w.a[0] + w.b[0]) / 2, 0, (w.a[1] + w.b[1]) / 2); pitWalls.add(m); }
  for (const m of [WALLM, WATERM]) m.needsUpdate = true;
  // the depths, every 10 ft, written on each wall
  for (const w of ROOM.walls) { const cx = (w.a[0] + w.b[0]) / 2 + w.n[0] * 0.02, cz = (w.a[1] + w.b[1]) / 2 + w.n[1] * 0.02, ry = Math.atan2(w.n[0], w.n[1]);
    for (let d = 10; d * FT < -Y_PIT; d += 10) { const c = document.createElement("canvas"); c.width = 256; c.height = 96; const g = c.getContext("2d"); g.fillStyle = "rgba(240,236,220,0.85)"; g.font = "600 56px -apple-system,Helvetica,sans-serif"; g.fillText(d + " ft", 14, 66);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.19), clipM(new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false })));
      m.position.set(cx, -d * FT + 0.12, cz); m.rotation.y = ry; pitWalls.add(m); m.userData.n = V3(w.n[0], 0, w.n[1]); m.userData.c = V3(cx, 0, cz); } } }

// ---------- the works ----------
const WORK = new THREE.Group(); scene.add(WORK);   // centred on the shaft
const CYL = new THREE.CylinderGeometry(1, 1, 1, 40, 1, true), CYLC = new THREE.CylinderGeometry(1, 1, 1, 24), BOX = new THREE.BoxGeometry(1, 1, 1);
const mesh = (g, m, x, y, z, sx, sy, sz, parent = WORK) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); parent.add(o); return o; };
// the template: a steel frame on pipe piles, holding the casings in line while they are driven (one per pier; here only its part round this shaft)
const TEMPLATE = new THREE.Group(); WORK.add(TEMPLATE);
{ const s = R_CAS + 0.35, yT = 0.45; for (const [x, z] of [[-s, -s], [s, -s], [s, s], [-s, s]]) { mesh(CYLC, MAT.steel, x, (yT + Y_BED - 6) / 2, z, 0.3, yT - Y_BED + 6, 0.3, TEMPLATE); }   // 24-in pipe piles [I: size typical]
  for (const y of [yT, yT - 2.2]) { const b = 0.2; mesh(BOX, MAT.yellow, 0, y, -s, s * 2 + 0.3, b, b, TEMPLATE); mesh(BOX, MAT.yellow, 0, y, s, s * 2 + 0.3, b, b, TEMPLATE); mesh(BOX, MAT.yellow, -s, y, 0, b, b, s * 2 + 0.3, TEMPLATE); mesh(BOX, MAT.yellow, s, y, 0, b, b, s * 2 + 0.3, TEMPLATE); }   // two tiers of beams, the lower one under water
  for (const [x, z] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { mesh(BOX, MAT.steel, x * (R_CAS + 0.12), yT, z * (R_CAS + 0.12), x ? 0.2 : 0.6, 0.22, z ? 0.2 : 0.6, TEMPLATE); mesh(BOX, MAT.steel, x * (s / 2 + R_CAS / 2 + 0.1), yT, z * (s / 2 + R_CAS / 2 + 0.1), x ? s - R_CAS - 0.1 : 0.16, 0.16, z ? s - R_CAS - 0.1 : 0.16, TEMPLATE); } }   // guide blocks round the casing
// the casing: 9 ft across, its wall 3/4 in, in sections welded together
const CASING = new THREE.Group(); WORK.add(CASING);
mesh(CYL, MAT.casing, 0, -CAS_LEN / 2, 0, R_CAS, CAS_LEN, R_CAS, CASING); mesh(CYL, MAT.casing, 0, -CAS_LEN / 2, 0, R_IN, CAS_LEN, R_IN, CASING);
CASING.add(new THREE.Mesh(new THREE.RingGeometry(R_IN, R_CAS, 48).rotateX(-Math.PI / 2), MAT.casing));   // its rim (the group's origin is the casing's top)
// the soil inside the casing after it is driven (dug out in step 3), and the water inside it
const PLUG = mesh(CYLC, MAT.soil, 0, 0, 0, R_IN * 0.99, 1, R_IN * 0.99);
// the socket drilled into the rock (its rough wall), deepening as it is drilled
const SOCKET = mesh(CYL, MAT.socket, 0, 0, 0, R_SOC, 1, R_SOC); const SOCKBOT = new THREE.Mesh(new THREE.CircleGeometry(R_SOC, 40).rotateX(-Math.PI / 2), MAT.socket); WORK.add(SOCKBOT);
// concrete, rising from the bottom
const CONC = new THREE.Group(); WORK.add(CONC); const CONC_S = mesh(CYLC, MAT.conc, 0, 0, 0, R_SOC * 0.995, 1, R_SOC * 0.995, CONC), CONC_C = mesh(CYLC, MAT.conc, 0, 0, 0, R_IN * 0.995, 1, R_IN * 0.995, CONC);
const CONC_TOP = new THREE.Mesh(new THREE.CircleGeometry(R_IN * 0.99, 40).rotateX(-Math.PI / 2), MAT.fresh); CONC.add(CONC_TOP);
// the reinforcing cage: vertical bars on a circle, hoops (or a spiral) round them, and steel access tubes for testing the concrete
const CAGEG = new THREE.Group(); WORK.add(CAGEG); let CAGE_LEN = 0;
function buildCage() { while (CAGEG.children.length) CAGEG.remove(CAGEG.children[0]);
  const rc = CAGE.rOut * FT - CAGE.barIn * IN / 2 - CAGE.spiralIn * IN, top = Y_TOP + CAGE.aboveTop * FT, bot = Y_TIP + 3 * IN; CAGE_LEN = top - bot; const br = CAGE.barIn * IN / 2;
  const n = CAGE.pos + CAGE.pos / 2, bars = new THREE.InstancedMesh(new THREE.CylinderGeometry(br, br, CAGE_LEN, 6), MAT.rebar, n), m4 = new THREE.Matrix4(); let k = 0;
  for (let p = 0; p < CAGE.pos; p++) { const a = p / CAGE.pos * TAU; bars.setMatrixAt(k++, m4.makeTranslation(Math.cos(a) * rc, -CAGE_LEN / 2, Math.sin(a) * rc));
    if (p % 2) { const a2 = a + br * 2.2 / rc; bars.setMatrixAt(k++, m4.makeTranslation(Math.cos(a2) * rc, -CAGE_LEN / 2, Math.sin(a2) * rc)); } }   // singles alternating with bundles of two
  bars.count = k; CAGEG.add(bars);
  // the spiral: 4-in pitch through the casing, 6-in in the socket (drawn as hoops at the same pitch)
  const yRock = Y_ROCK - top, yBot = -CAGE_LEN + 0.05, ys = []; for (let y = -(CAGE.aboveTop * FT); y > yRock; y -= CAGE.pitchCas * IN) ys.push(y); for (let y = yRock; y > yBot; y -= CAGE.pitchSoc * IN) ys.push(y);
  const hoops = new THREE.InstancedMesh(new THREE.TorusGeometry(rc + br + CAGE.spiralIn * IN / 2, CAGE.spiralIn * IN / 2, 4, 40), MAT.rebar, ys.length); ys.forEach((y, i) => hoops.setMatrixAt(i, m4.makeRotationX(Math.PI / 2).setPosition(0, y, 0))); CAGEG.add(hoops);
  const tr = CAGE.cslIn * IN / 2 + 0.004, tl = CAGE_LEN - CAGE.aboveTop * FT + 1.0; for (let q = 0; q < CAGE.csl; q++) { const a = (q + 0.5) / CAGE.csl * TAU; mesh(new THREE.CylinderGeometry(tr, tr, tl, 8), MAT.csl, Math.cos(a) * (rc - br * 3), -CAGE_LEN + tl / 2, Math.sin(a) * (rc - br * 3), 1, 1, 1, CAGEG); }
  // rolling spacers: within 2 ft of the top and bottom and at most every 10 ft, one per foot of diameter (special provisions)
  for (let y = -(CAGE.aboveTop * FT) - 0.6; y > yBot; y -= 3.0) for (let q = 0; q < 9; q++) { const a = (q + 0.25) / 9 * TAU; mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.035, 12), MAT.dark, Math.cos(a) * (rc + 0.09), y, Math.sin(a) * (rc + 0.09), 1, 1, 1, CAGEG).rotation.set(0, -a, Math.PI / 2); } }
buildCage();
// the crane's line, hook and block, coming down through your ceiling (the crawler crane stands on a deck barge beside the pier)
const HOOK = new THREE.Group(); WORK.add(HOOK); const LINE = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(0, 0, 0), V3(0, 60, 0)]), MAT.cable); HOOK.add(LINE);
mesh(BOX, MAT.yellow, 0, 0.35, 0, 0.5, 0.7, 0.3, HOOK); mesh(new THREE.TorusGeometry(0.16, 0.05, 8, 16, Math.PI * 1.4), MAT.steel, 0, -0.1, 0, 1, 1, 1, HOOK);
// the casing rotator: a ring-shaped machine set on the template that grips the casing and turns it back and forth while pushing it down, the
// cutting teeth on the casing's foot cutting through the sand and 2 ft into the rock ("screwed into the ground to bedrock", the 404 permit
// application). [I: the machine actually used is not named in the record; this follows the method the permit application describes]
const ROT = new THREE.Group(); WORK.add(ROT);
{ const rr = R_CAS + 0.25; mesh(new THREE.CylinderGeometry(rr + 0.55, rr + 0.55, 0.6, 8, 1, false), MAT.yellow, 0, 0.3, 0, 1, 1, 1, ROT); mesh(new THREE.CylinderGeometry(rr, rr, 0.62, 40, 1, true), MAT.dark, 0, 0.3, 0, 1, 1, 1, ROT);
  for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + 0.4; mesh(CYLC, MAT.steel, Math.cos(a) * (rr + 0.4), 1.0, Math.sin(a) * (rr + 0.4), 0.11, 1.0, 0.11, ROT); }   // the thrust cylinders
  mesh(new THREE.CylinderGeometry(rr + 0.05, rr + 0.05, 0.5, 40, 1, true), MAT.yellow, 0, 1.55, 0, 1, 1, 1, ROT);   // the upper clamp ring
  for (const s of [-1, 1]) ROT.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(s * (rr + 0.55), 0.4, 0), V3(s * (rr + 1.6), 1.2, 1.0), V3(s * 4, 3, 7)]), new THREE.LineBasicMaterial({ color: 0x111111 }))); }   // hydraulic hoses to the power pack on the barge
const TEETH = new THREE.InstancedMesh(new THREE.ConeGeometry(0.035, 0.12, 5), MAT.dark, 32); { const m4 = new THREE.Matrix4(); for (let k = 0; k < 32; k++) { const a = k / 32 * TAU; TEETH.setMatrixAt(k, m4.makeRotationX(Math.PI).setPosition(Math.cos(a) * (R_CAS - 0.01), -CAS_LEN - 0.05, Math.sin(a) * (R_CAS - 0.01))); } } CASING.add(TEETH);   // the cutting teeth on its foot
// digging the sand out of the casing as it goes down: a heavy grab on the crane line, dropped in and lifted out full [I: the tool is not named; a hammer grab or a drilling bucket]
const BUCKET = new THREE.Group(); WORK.add(BUCKET); mesh(CYLC, MAT.steel, 0, 0.7, 0, R_IN * 0.92, 1.4, R_IN * 0.92, BUCKET); mesh(CYLC, MAT.dark, 0, 8, 0, 0.14, 14, 0.14, BUCKET); const SPOIL = mesh(CYLC, MAT.soil, 0, 0.75, 0, R_IN * 0.88, 1.2, R_IN * 0.88, BUCKET);
// the pile-top drill for the rock socket, clamped on top of the casing: a reverse-circulation rig (the contractor's fleet included a Wirth pile-top rig);
// its drill string of double-walled pipe, weight collars and a roller-cutter bit the size of the socket; the cuttings are lifted up the pipe by air
const RIG = new THREE.Group(); WORK.add(RIG);
mesh(BOX, MAT.yellow, 0, 0.3, 0, R_CAS * 2 + 0.4, 0.5, 1.4, RIG); for (const s of [-1, 1]) mesh(BOX, MAT.yellow, s * (R_CAS - 0.2), 1.4, 0, 0.35, 2.4, 0.35, RIG); mesh(BOX, MAT.yellow, 0, 2.7, 0, R_CAS * 2, 0.45, 0.8, RIG);
mesh(CYLC, MAT.dark, 0, 1.6, 0, 0.55, 1.0, 0.55, RIG); mesh(BOX, MAT.steel, R_CAS + 0.4, 0.9, 0.6, 0.8, 0.9, 0.7, RIG);
const DISCH = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(0, 3.0, 0), V3(0.5, 4.0, 1.5), V3(2.5, 4.4, 5), V3(6, 4.4, 12)]), new THREE.LineBasicMaterial({ color: 0x1a1a1a })); RIG.add(DISCH);   // the discharge hose to the barge
const STRING = new THREE.Group(); WORK.add(STRING);   // drill pipe + bit; its origin at the bit's bottom
mesh(CYLC, MAT.steel, 0, 30, 0, 0.2, 60, 0.2, STRING); mesh(CYLC, MAT.dark, 0, 1.5, 0, R_SOC * 0.55, 1.6, R_SOC * 0.55, STRING); mesh(CYLC, MAT.steel, 0, 0.45, 0, R_SOC * 0.98, 0.5, R_SOC * 0.98, STRING);
const CUTTERS = new THREE.InstancedMesh(new THREE.ConeGeometry(0.09, 0.2, 8), MAT.dark, 14); { const m4 = new THREE.Matrix4(); for (let k = 0; k < 14; k++) { const a = k / 14 * TAU, r = (k % 2 ? 0.45 : 0.85) * R_SOC; m4.makeRotationX(Math.PI).setPosition(Math.cos(a) * r, 0.1, Math.sin(a) * r); CUTTERS.setMatrixAt(k, m4); } } STRING.add(CUTTERS);
// the tremie: a steel pipe from a hopper above, its foot kept buried in the fresh concrete
const TREMIE = new THREE.Group(); WORK.add(TREMIE); mesh(CYLC, MAT.steel, 0, 30, 0, 0.15, 60, 0.15, TREMIE); const HOPPER = mesh(new THREE.CylinderGeometry(0.75, 0.15, 1.0, 16), MAT.steel, 0, 0, 0, 1, 1, 1, TREMIE);
// the sounding weight on its tape, and the inspection camera bell [I]
const SOUND = new THREE.Group(); WORK.add(SOUND); mesh(CYLC, MAT.dark, 0, 0.15, 0, 0.08, 0.3, 0.08, SOUND); SOUND.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(0, 0.3, 0), V3(0, 60, 0)]), new THREE.LineBasicMaterial({ color: 0xeeeeee })));
// cuttings and bubbles going up the drill pipe and out at the barge; water pushed out of the casing by the concrete
const BUBS = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 6, 4), clipM(M(0xd8d4c8, { transparent: true, opacity: 0.7 })), 80); BUBS.count = 0; WORK.add(BUBS);

// ---------- labels: depth marks beside the shaft ----------
const LABELS = new THREE.Group(); WORK.add(LABELS);
function label(text, sub, y, col = "#ffe9a8") { const c = document.createElement("canvas"); c.width = 768; c.height = 150; const g = c.getContext("2d");
  g.fillStyle = "rgba(10,20,28,0.82)"; g.beginPath(); g.roundRect(0, 0, 768, 150, 22); g.fill(); g.fillStyle = col; g.font = "600 52px -apple-system,Helvetica,sans-serif"; g.fillText(text, 26, 66); g.fillStyle = "#d8e4ea"; g.font = "38px -apple-system,Helvetica,sans-serif"; g.fillText(sub, 26, 122);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(1.25, 0.245, 1); s.position.set(R_CAS + 1.0, y, 0); s.renderOrder = 50; s.userData.y = y; LABELS.add(s);
  const tick = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(R_CAS + 0.05, y, 0), V3(R_CAS + 0.38, y, 0)]), new THREE.LineBasicMaterial({ color: col, depthTest: false })); tick.renderOrder = 50; LABELS.add(tick); return s; }
const ft1 = el => (Math.round(el * 10) / 10).toFixed(1);
label("River surface: your floor", `elevation ${ft1(E.water)} ft (normal water)`, 0.0, "#9ad0ff");
label("Riverbed", `${ft1(E.water - E.bed)} ft below the surface · el. ${ft1(E.bed)}`, Y_BED, "#e0c090");
label("Top of the limestone", `${ft1(E.bed - E.rock)} ft of silt, sand and gravel above · el. ${ft1(E.rock)}`, Y_ROCK, "#d0d0d0");
label("Bottom of the socket", `${ft1(E.rock - E.tip)} ft into the rock · el. ${ft1(E.tip)} · ${ft1(E.water - E.tip)} ft below the surface`, Y_TIP, "#ffb08a");
label("Top of the casing", `${ft1(E.top - E.water)} ft above normal water · el. ${ft1(E.top)}`, Y_TOP + 0.05, "#ffe9a8");

// ---------- the steps ----------
// each: its title, what happens (and the source), how long it really takes [time], and how long it plays here (s)
const STEPS = (SH.steps || []).length ? SH.steps : [
  { t: "The river at pier 13", s: 16, time: "", x: "You stand on the Mississippi at pier 13 of the new eastbound I-270 bridge (the new Chain of Rocks Bridge), about two-thirds of the way across from the Missouri bank. Your floor is the river's surface at the plans' estimated water level (elevation 412.67 ft); under it, cut away to your room, the river is 49 ft deep, then 16.5 ft of loose grey sand, then limestone. A steel template on pipe piles stands in the water to hold the pier's three casings in line. (Plans, sheets 216, 432, 433; boring BB-28.)" },
  { t: "Setting the casing", s: 22, time: "an hour or two", x: "A crane on a deck barge lowers the steel casing through the template until its foot rests on the riverbed: 9 ft across, its wall at least 3/4 in thick, 70 ft 3 1/2 in long, with cutting teeth round its foot. It will stay in the ground for good, the outer shell of the shaft. (Plans, sheets 432-433; IDOT bid answers, 2022.)" },
  { t: "Turning the casing down to the rock", s: 36, time: "a day or more", x: "The casing is 'screwed into the ground to bedrock', as the permit application put it: a rotator clamped on the template turns it back and forth and pushes it down, its teeth cutting through the sand, while a grab digs the sand out from inside, load by load. It goes 2 ft into the limestone and stops at elevation 344.7. Blasting is not allowed. (404 permit application; plans, sheet 432; special provisions. The machines used are not named in the record: these are typical.)" },
  { t: "Drilling the rock socket", s: 36, time: "days", x: "A drill set on top of the casing grinds the socket into the limestone: 8 ft 6 in across and 25 ft 6 in deep, down to elevation 321.2, through hard light-grey limestone into grey shaley limestone below 326.7. Here the rock is very strong (it took 820-1,400 tons per square foot to crush the core samples). Its heavy string turns a roller-cutter bit; air pumped down the pipe lifts the cuttings up inside it to the barge. The shaft holds its load mostly by friction in this socket. (Plans; geotechnical report. The contractor's fleet included a Wirth pile-top rig; that it drilled this shaft is not recorded.)" },
  { t: "Cleaning and checking the bottom", s: 16, time: "hours", x: "The bottom of the socket is cleaned until no more than 1/2 in of sediment is left, then sounded and inspected. The water in the shaft is replaced by pumping from the bottom. Concrete has to start within an hour of the final cleaning. (Special provisions, section 516.)" },
  { t: "Lowering the reinforcing cage", s: 30, time: "a few hours", x: "The cage is lifted with slings at several points and lowered to the bottom: 66 epoxy-coated #14 bars (1.7 in thick), single bars alternating with pairs round a circle 8 ft across, wrapped in a #7 spiral every 4 in (every 6 in in the rock). Rolling spacers keep it centred, at least every 10 ft. Eight steel tubes tied inside run its length, for testing the concrete. The bars stand 11 ft 5 in above the shaft to tie into the transfer beam. (Plans, sheets 432-435; special provisions.)" },
  { t: "Pouring the concrete under water", s: 40, time: "most of a day", x: "About 215 cubic yards of 5,000-psi concrete go in from the bottom up, through a pipe (the tremie) kept buried at least 10 ft deep in the fresh concrete, so it never falls through the water. It rises and pushes the water up and out of the casing; the pour does not stop until 18 in of clean concrete has spilled out of the top. (Special provisions, section 516; plans, sheet 214 and the pier 13 quantities.)" },
  { t: "The finished shaft", s: 16, time: "", x: "The finished drilled shaft: reinforced concrete 9 ft across in its steel casing, 94 ft from its top down to the bottom of the socket, carrying its share of the pier mostly by friction in the rock. Within 21 days, sound is sent between the steel tubes (crosshole sonic logging) to check the concrete for flaws. Pier 13 has three of these, 25 ft apart; a transfer beam 61 ft long and 12 ft deep is cast across their tops next. (Plans; special provisions.)" },
];
const SRC_NOTE = SH.note || "Sources: IDOT contract 76J90 plans (sheets 214-216, 430-435), special provisions (sec. 516), structure geotechnical report (boring BB-28), USACE 404 application. Machine makes and step times are typical, not recorded.";

// ---------- the play state ----------
let STEP = 0, U = 0, RUN = true, SPEED = 1, XRAY = true, SHOWLAB = true, started = false;
function placeWork(x, z) { WORK.position.set(x, 0, z); }
function setStep(i) { STEP = (i + STEPS.length) % STEPS.length; U = 0; panelKey = ""; say(STEPS[STEP].t + (STEPS[STEP].time ? " (in reality: " + STEPS[STEP].time + ")" : "") + ". " + STEPS[STEP].x, 30); drawBar(); }
// where everything is at step i, fraction u (0-1)
function pose(i, u) {
  const vis = (o, v) => { o.visible = v; };
  [BUCKET, RIG, STRING, TREMIE, SOUND, CAGEG, CONC, SOCKET, SOCKBOT, PLUG].forEach(o => vis(o, false)); BUBS.count = 0;
  HOOK.visible = true; let hookY = Y_TOP + 6, casTop = Y_TOP, plugTop = null, sockD = 0, cageY = null, concY = null;
  const topAtBed = Y_BED + CAS_LEN;   // the casing's top when its foot touches the riverbed
  ROT.visible = i >= 1 && i <= 2; ROT.position.y = 0.56;
  if (i === 0) { casTop = Y_TOP + CAS_LEN + 2; hookY = casTop + 0.5; }
  else if (i === 1) { casTop = lerpN(Y_TOP + CAS_LEN + 2, topAtBed, sstep(0.05, 0.95, u)); hookY = casTop + 0.5; }
  else if (i === 2) { const f = sstep(0.03, 0.97, u); casTop = lerpN(topAtBed, Y_TOP, f); CASING.rotation.y = Math.sin(u * 60) * 0.35;   // turned back and forth as it is pushed down
    const tipNow = casTop - CAS_LEN; PLUG.visible = tipNow < Y_BED - 0.3; plugTop = Math.min(Y_BED, Math.max(tipNow, Y_ROCK) + 0.8);
    const cyc = (u * 9) % 1, down = cyc < 0.5; BUCKET.visible = u < 0.98; const by = down ? lerpN(Y_TOP + 4, plugTop, cyc * 2) : lerpN(plugTop, Y_TOP + 4, (cyc - 0.5) * 2); BUCKET.position.y = by; SPOIL.visible = !down; hookY = by + 15; }
  else if (i === 3) { sockD = sstep(0.12, 0.95, u) * (Y_ROCK - Y_TIP); RIG.visible = true; RIG.position.y = Y_TOP; STRING.visible = true; const by = u < 0.12 ? lerpN(Y_ROCK + 3, Y_ROCK, u / 0.12) : Y_ROCK - sockD; STRING.position.y = by; STRING.rotation.y = u * 160;
    hookY = Y_TOP + 6; if (u > 0.12 && u < 0.96) { BUBS.count = 60; const m4 = new THREE.Matrix4(); for (let k = 0; k < 60; k++) { const f = ((k / 60) + performance.now() * 0.0004) % 1; m4.makeTranslation(Math.cos(k * 2.4) * 0.07, lerpN(by + 1, Y_TOP + 3, f), Math.sin(k * 2.4) * 0.07); BUBS.setMatrixAt(k, m4); } BUBS.instanceMatrix.needsUpdate = true; } }
  else if (i === 4) { sockD = Y_ROCK - Y_TIP; SOUND.visible = true; const f = u < 0.5 ? sstep(0, 0.5, u) : 1 - sstep(0.6, 1, u); SOUND.position.y = lerpN(Y_TOP + 1, Y_TIP + 0.02, f); }
  else if (i === 5) { sockD = Y_ROCK - Y_TIP; CAGEG.visible = true; cageY = lerpN(Y_TOP + 1 + CAGE_LEN, Y_TIP + 3 * IN + CAGE_LEN, sstep(0.05, 0.95, u)); CAGEG.position.y = cageY; hookY = cageY + 1.5; }
  else if (i >= 6) { sockD = Y_ROCK - Y_TIP; CAGEG.visible = true; CAGEG.position.y = Y_TIP + 3 * IN + CAGE_LEN; concY = i === 6 ? lerpN(Y_TIP, Y_TOP, sstep(0.05, 0.97, u)) : Y_TOP;
    if (i === 6) { TREMIE.visible = u < 0.985; TREMIE.position.y = Math.max(Y_TIP + 0.3, concY - 3); HOPPER.position.y = Math.max(Y_TOP + 2.5 - TREMIE.position.y, 0); hookY = TREMIE.position.y + 61; }
    else HOOK.visible = false; }
  if (i !== 2) CASING.rotation.y = 0; CASING.position.y = casTop; CASING.visible = true;
  if (PLUG.visible) { const top = plugTop, bot = Y_ROCK; PLUG.visible = top - bot > 0.02; PLUG.position.y = (top + bot) / 2; PLUG.scale.y = Math.max(0.01, top - bot); }
  if (sockD > 0.01) { SOCKET.visible = SOCKBOT.visible = true; SOCKET.position.y = Y_ROCK - sockD / 2; SOCKET.scale.y = sockD; SOCKBOT.position.y = Y_ROCK - sockD; }
  if (concY !== null) { CONC.visible = true; const s1 = Math.min(concY, Y_ROCK) - Y_TIP; CONC_S.visible = s1 > 0.01; CONC_S.position.y = Y_TIP + s1 / 2; CONC_S.scale.y = Math.max(s1, 0.01);
    const s2 = concY - Y_ROCK; CONC_C.visible = s2 > 0.01; CONC_C.position.y = Y_ROCK + s2 / 2; CONC_C.scale.y = Math.max(s2, 0.01); CONC_TOP.position.y = concY + 0.002; CONC_TOP.material = i === 6 ? MAT.fresh : MAT.conc; }
  HOOK.position.y = hookY; }

// ---------- messages, the bar on a screen, the wrist panel ----------
const MSG = document.createElement("div"); MSG.style.cssText = "position:fixed;left:14px;top:12px;z-index:2;background:rgba(10,24,36,.88);color:#e6f3f9;font:15px/1.45 -apple-system,Helvetica,sans-serif;padding:12px 16px;border-radius:10px;display:none;max-width:min(560px,44vw)"; document.body.appendChild(MSG);
let lastMsg = "", msgT = 0, panelKey = "";
function say(t, s = 12) { lastMsg = t; MSG.textContent = t; MSG.style.display = started && !renderer.xr.isPresenting ? "block" : "none"; msgT = s; panelKey = ""; }
const BAR = document.createElement("div"); BAR.style.cssText = "position:fixed;left:0;right:0;bottom:0;z-index:2;background:rgba(10,24,36,.92);padding:7px 10px;display:none;flex-wrap:wrap;gap:5px 10px;align-items:center;font:13px -apple-system,sans-serif;color:#9ab"; document.body.appendChild(BAR);
function buttons() { return [["prev", "◀ Back"], ["go", RUN ? "Pause" : "Play", RUN], ["next", "Next ▶"], ...STEPS.map((s, k) => ["st" + k, (k + 1) + ". " + s.t, STEP === k]), ["sp", "Speed " + SPEED + "×"], ["xray", XRAY ? "Water: clear (to see)" : "Water: real (murky)", !XRAY], ["lab", SHOWLAB ? "Depths: on" : "Depths: off", SHOWLAB], ...(renderer.xr.isPresenting ? [["move", aiming ? "Pointing…" : "Move the shaft"]] : [])]; }
let aiming = false;
function press(id) { if (id === "prev") setStep(STEP - 1); else if (id === "next") setStep(STEP + 1); else if (id === "go") RUN = !RUN; else if (id.startsWith("st")) setStep(+id.slice(2));
  else if (id === "sp") SPEED = { 1: 2, 2: 4, 4: 0.5, 0.5: 1 }[SPEED]; else if (id === "xray") { XRAY = !XRAY; say(XRAY ? "The water is drawn clear enough to see the work." : "This is the real river: brown with silt, you could not see your hand a foot down. The crews work blind; they measure everything.", 10); }
  else if (id === "lab") SHOWLAB = !SHOWLAB; else if (id === "move") { aiming = !aiming; if (aiming) say("Point at the spot on your floor where the shaft should stand, and pull the trigger.", 8); }
  panelKey = ""; drawBar(); }
function drawBar() { BAR.innerHTML = ""; for (const [id, lab, on] of buttons()) { const b = document.createElement("button"); b.textContent = lab; b.style.cssText = `font:600 13px -apple-system,sans-serif;padding:5px 9px;border:0;border-radius:7px;background:${on ? "#2e6a5a" : "#243846"};color:#e6f3f9;cursor:pointer`; b.onclick = e => { e.stopPropagation(); press(id); }; BAR.appendChild(b); } }
const wrapText = (g, text, x, y, maxW, lh, maxY) => { let line = ""; for (const w of text.split(" ")) { if (g.measureText(line + w).width > maxW) { g.fillText(line, x, y); line = ""; y += lh; if (y > maxY) return y; } line += w + " "; } g.fillText(line, x, y); return y; };
const PANEL = (() => { const c = document.createElement("canvas"); c.width = 1024; c.height = 900; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const me = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26 * 900 / 1024), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthTest: false })); me.renderOrder = 60; me.visible = false; return { c, t, me }; })();
let PBTN = [], HOVER = null;
function drawPanel() { const key = [STEP, Math.floor(U * 20), HOVER, RUN, SPEED, XRAY, SHOWLAB, aiming, lastMsg].join(); if (key === panelKey) return; panelKey = key;
  const g = PANEL.c.getContext("2d"); g.clearRect(0, 0, 1024, 900); g.fillStyle = "rgba(10,24,36,.93)"; g.beginPath(); g.roundRect(0, 0, 1024, 900, 22); g.fill();
  PBTN = []; buttons().forEach(([id, lab, on], i) => { const cols = 4, w = 244, h = 62, x = 12 + (i % cols) * 251, y = 14 + Math.floor(i / cols) * 70; PBTN.push({ id, x, y, w, h }); g.fillStyle = HOVER === id ? "#3e5a6e" : on ? "#2e6a5a" : "#203442"; g.beginPath(); g.roundRect(x, y, w, h, 10); g.fill(); g.fillStyle = "#fff"; g.font = "600 23px -apple-system,sans-serif"; wrapText(g, lab, x + 10, y + 27, w - 16, 25, y + h); });
  const y0 = 14 + Math.ceil(PBTN.length / 4) * 70 + 10; g.fillStyle = "#2e6a5a"; g.fillRect(12, y0, 1000 * ((STEP + U) / STEPS.length), 8);
  g.fillStyle = "#ffe9a8"; g.font = "700 30px -apple-system,sans-serif"; g.fillText((STEP + 1) + ". " + STEPS[STEP].t + (STEPS[STEP].time ? "  (really: " + STEPS[STEP].time + ")" : ""), 16, y0 + 50);
  g.fillStyle = "#d8e6ee"; g.font = "25px -apple-system,sans-serif"; wrapText(g, STEPS[STEP].x, 16, y0 + 92, 990, 31, 860); g.fillStyle = "#8aa0ae"; g.font = "19px -apple-system,sans-serif"; wrapText(g, SRC_NOTE, 16, 878, 990, 22, 900); PANEL.t.needsUpdate = true; }

// ---------- controls ----------
let orbit = { yaw: 0.7, pitch: 0.55, dist: 7.5, ty: -2 }, drag = null; const keys = {};
function begin() { if (started) return; started = true; document.getElementById("intro")?.classList.add("gone"); BAR.style.display = renderer.xr.isPresenting ? "none" : "flex"; if (!renderer.xr.isPresenting) { ROOM.walls = boxWalls(0, 0, 5, 5); ROOM.H = 2.6; buildPit(); placeWork(0, 0); } setStep(0); }
document.getElementById("intro")?.addEventListener("click", () => { if (IS_HEADSET && AR_OK && !renderer.xr.isPresenting) enterXR("immersive-ar"); else begin(); });
renderer.domElement.addEventListener("pointerdown", e => { begin(); drag = { x: e.clientX, y: e.clientY }; });
addEventListener("pointermove", e => { if (!drag) return; orbit.yaw -= (e.clientX - drag.x) * 0.005; orbit.pitch = clampN(orbit.pitch + (e.clientY - drag.y) * 0.005, -0.4, 1.45); drag.x = e.clientX; drag.y = e.clientY; });
addEventListener("pointerup", () => drag = null);
addEventListener("wheel", e => { orbit.dist = clampN(orbit.dist * (1 + Math.sign(e.deltaY) * 0.08), 1.5, 45); });
addEventListener("keydown", e => { keys[e.code] = true; if (!started) { begin(); return; } const m = { Space: "go", ArrowRight: "next", ArrowLeft: "prev", KeyX: "xray", KeyL: "lab" }; if (m[e.code]) { e.preventDefault(); press(m[e.code]); } if (e.code === "ArrowUp") orbit.ty += 1; if (e.code === "ArrowDown") orbit.ty -= 1; });
addEventListener("keyup", e => keys[e.code] = false);
// headset
let AR_OK = false; const MRS = { on: false, fitted: false, t0: 0, bounded: null, diag: "" };
const VRB = document.getElementById("vr"), ARB = document.createElement("button"); ARB.style.cssText = "display:none;position:fixed;left:50%;transform:translateX(-50%);top:18px;z-index:5;padding:16px 28px;font:700 19px -apple-system,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.45);border:0;border-radius:10px;background:#2e5a7a;color:#fff;cursor:pointer"; document.body.appendChild(ARB);
async function enterXR(mode) { let s; try { s = await navigator.xr.requestSession(mode, { optionalFeatures: ["local-floor", "bounded-floor", "plane-detection"] }); } catch (err) { begin(); say("The headset would not start (" + (err.message || err) + ").", 12); return; }
  renderer.xr.setReferenceSpaceType("local-floor"); await renderer.xr.setSession(s); started = false; begin(); camera.position.set(0, 0, 0); camera.rotation.set(0, 0, 0);
  MRS.on = mode === "immersive-ar"; MRS.fitted = false; MRS.t0 = performance.now(); MRS.bounded = null; if (MRS.on) s.requestReferenceSpace("bounded-floor").then(b => { MRS.bounded = b; }).catch(() => {});
  scene.background = MRS.on ? null : BG; PANEL.me.visible = true; BAR.style.display = "none"; MSG.style.display = "none"; ROOM.walls = boxWalls(0, -1.5, 5, 5); buildPit(); placeWork(0, -1.8);
  s.addEventListener("end", () => { MRS.on = false; scene.background = BG; PANEL.me.visible = false; ROOM.walls = boxWalls(0, 0, 5, 5); buildPit(); placeWork(0, 0); BAR.style.display = "flex"; }); }
if (navigator.xr) { navigator.xr.isSessionSupported("immersive-ar").then(ok => { if (ok) { AR_OK = true; ARB.textContent = "Mixed reality: the river under your room"; ARB.style.display = "block"; ARB.onclick = e => { e.stopPropagation(); enterXR("immersive-ar"); }; } }).catch(() => {});
  navigator.xr.isSessionSupported("immersive-vr").then(ok => { if (ok && VRB) { VRB.textContent = "VR instead (a pretend room)"; VRB.style.display = "block"; VRB.onclick = () => enterXR("immersive-vr"); } }).catch(() => {}); }
function tryFit() { const fr = renderer.xr.getFrame(), ref = renderer.xr.getReferenceSpace(); if (!fr || !ref) return false; const planes = fr.detectedPlanes ? fr.detectedPlanes.size : -1; let R = null;
  if (planes > 0) { const r = roomFromPlanes(fr, ref, camera.getWorldPosition(V3())); if (r.walls.length >= 3) R = r; }
  if (!R && MRS.bounded && MRS.bounded.boundsGeometry && MRS.bounded.boundsGeometry.length >= 3) { const r = roomFromBounds(fr, ref, MRS.bounded); if (r && r.walls.length >= 3) R = r; }
  if (!R) return false; ROOM.walls = R.walls; ROOM.H = R.ceil && R.ceil > 2 ? R.ceil : 2.6; ROOM.src = R.src; let cx = 0, cz = 0, n = 0; for (const w of R.walls) { cx += w.a[0] + w.b[0]; cz += w.a[1] + w.b[1]; n += 2; } ROOM.cx = cx / n; ROOM.cz = cz / n;
  buildPit(); placeWork(ROOM.cx, ROOM.cz); MRS.fitted = true; say(`The river now fills ${R.src === "your room scan" ? "your room, from your room scan" : "your Guardian boundary"}. The shaft stands in the middle; "Move the shaft" on your wrist puts it elsewhere.`, 10); return true; }
const GRIPS = [0, 1].map(i => { const g = renderer.xr.getControllerGrip(i); rig.add(g); g.addEventListener("connected", e => { if (e.data.handedness === "left") { PANEL.me.position.set(0, 0.07, 0.05); PANEL.me.rotation.set(-1.0, 0, 0); g.add(PANEL.me); } }); return g; });
const CTRL = [0, 1].map(i => { const c = renderer.xr.getController(i); rig.add(c); c.addEventListener("connected", e => { c.userData.hand = e.data.handedness; c.userData.gp = e.data.gamepad; });
  c.addEventListener("selectstart", () => { if (c.userData.hand === "right" && HOVER) { press(HOVER); return; } if (aiming && aimP) { placeWork(aimP.x, aimP.z); aiming = false; MARK.visible = false; panelKey = ""; } });
  // the pointing ray: drawn in front of the wrist panel, so you can see where you are pointing on it
  const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(0, 0, 0), V3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xffe9a8, depthTest: false })); ln.renderOrder = 70; ln.visible = false; c.add(ln); c.userData.line = ln;
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.004, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe9a8, depthTest: false })); dot.renderOrder = 71; dot.visible = false; scene.add(dot); c.userData.dot = dot; return c; });
const MARK = new THREE.Mesh(new THREE.RingGeometry(R_CAS - 0.05, R_CAS, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe9a8, depthTest: false })); MARK.visible = false; scene.add(MARK); let aimP = null;
const _pr = new THREE.Raycaster(), _pm = new THREE.Matrix4();
function xrInput(dt) { const rc = CTRL.find(c => c.userData.hand === "right"); HOVER = null; for (const c of CTRL) { c.userData.line.visible = false; c.userData.dot.visible = false; } if (!rc) return;
  _pm.identity().extractRotation(rc.matrixWorld); const o = V3().setFromMatrixPosition(rc.matrixWorld), d = V3(0, 0, -1).applyMatrix4(_pm); _pr.set(o, d);
  const hit = PANEL.me.parent ? _pr.intersectObject(PANEL.me, false)[0] : null;
  if (hit) { const x = hit.uv.x * 1024, y = (1 - hit.uv.y) * 900, b = PBTN.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h); HOVER = b ? b.id : null; rc.userData.line.visible = true; rc.userData.line.scale.z = hit.distance; rc.userData.dot.visible = true; rc.userData.dot.position.copy(hit.point); }
  MARK.visible = false; aimP = null; if (aiming && !hit && d.y < -0.05) { aimP = o.clone().addScaledVector(d, o.y / -d.y); MARK.visible = true; MARK.position.set(aimP.x, 0.01, aimP.z); rc.userData.line.visible = true; rc.userData.line.scale.z = o.distanceTo(aimP); }
  for (const c of CTRL) { const gp = c.userData.gp; if (!gp) continue; const b = gp.buttons, was = c.userData.was || (c.userData.was = []), edge = i => b[i]?.pressed && !was[i];
    if (c.userData.hand === "right") { if (edge(4)) press("go"); if (edge(5)) press("next"); } else { if (edge(4)) press("xray"); if (edge(5)) press("prev"); }
    b.forEach((x, i) => was[i] = x.pressed); } }

// ---------- each frame ----------
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => { const dt = Math.min(clock.getDelta(), 0.1), t = performance.now() / 1000, xr = renderer.xr.isPresenting;
  if (started && RUN) { U += dt * SPEED / STEPS[STEP].s; if (U >= 1) { if (STEP < STEPS.length - 1) setStep(STEP + 1); else { U = 1; RUN = false; drawBar(); } } }
  pose(STEP, Math.min(U, 1));
  WATERM.uniforms.uT.value = t; WATERM.uniforms.uMurk.value = XRAY ? 0 : 1; MURK.density = XRAY ? 0.032 : 1.6; WALLM.uniforms.uT.value = t; BEDM.opacity = XRAY ? 0.42 : 1; ROCKM.opacity = XRAY ? 0.32 : 1; LABELS.visible = SHOWLAB;
  if (xr) { if (MRS.on && !MRS.fitted && performance.now() - MRS.t0 > 600) tryFit(); xrInput(dt); drawPanel(); }
  else { for (const m of pitWalls.children) m.visible = true; const tx = WORK.position.x, tz = WORK.position.z; camera.position.set(tx + Math.sin(orbit.yaw) * Math.cos(orbit.pitch) * orbit.dist, orbit.ty + Math.sin(orbit.pitch) * orbit.dist, tz + Math.cos(orbit.yaw) * Math.cos(orbit.pitch) * orbit.dist); camera.lookAt(tx, orbit.ty, tz);
    if (msgT > 0) msgT -= dt;
    for (const m of pitWalls.children) m.visible = camera.position.clone().setY(0).sub(m.userData.c).dot(m.userData.n) > 0; }   // on a screen you look in from outside: the near walls are left out, like a doll's house
  renderer.render(scene, camera); });
const hemi = new THREE.HemisphereLight(0xdfe8f0, 0x4a4436, 1.6), sunL = new THREE.DirectionalLight(0xfff4e0, 1.6); sunL.position.set(3, 8, 4); scene.add(hemi, sunL);
