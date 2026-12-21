// launch.js -- a Starship launch from your back porch, at full size, in mixed reality: the launch tower and mount stand in your backyard,
// the whole stack lifts off, the booster comes back and is caught by the tower's arms, and later the ship comes home and is caught too.
// Built into launch.html by build.py.
const IS_HEADSET = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); renderer.setClearColor(0x000000, 0); renderer.setPixelRatio(Math.min(devicePixelRatio, IS_HEADSET ? 1 : 2)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.xr.enabled = true; document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 20000), rig = new THREE.Group(); rig.add(camera); scene.add(rig); camera.position.set(0, 1.6, 0);
addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clampN = THREE.MathUtils.clamp, lerpN = THREE.MathUtils.lerp, UP = V3(0, 1, 0), TAU = Math.PI * 2;
const sstep = (a, b, x) => { const t = clampN((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mulberry = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const RND = mulberry(4021);
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });
const texOf = (draw, w = 256, h = 256) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const ccTex = (name, tile = 1) => { const t = new THREE.TextureLoader().load(CC0[name]); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.repeat.set(tile, tile); return t; };
function box(w, h, d, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; }
function lathe(pts, mat, seg = 40) { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), mat); m.castShadow = m.receiveShadow = true; return m; }
function cylY(r0, r1, h, mat, x = 0, y = 0, z = 0, seg = 16) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, seg).translate(0, h / 2, 0), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; }
// a beam from point a to point b (instanced: written into a list of matrices)
const _bq = new THREE.Quaternion(), _bs = V3(), _bm = new THREE.Matrix4();
function beamMatrix(a, b, w, d = w) { const dir = b.clone().sub(a), len = dir.length(); _bq.setFromUnitVectors(UP, dir.normalize()); _bs.set(w, len, d); return new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), _bq, _bs); }
function instBeams(list, mat) { const g = new THREE.BoxGeometry(1, 1, 1), m = new THREE.InstancedMesh(g, mat, list.length); list.forEach((mx, i) => m.setMatrixAt(i, mx)); m.castShadow = m.receiveShadow = true; m.instanceMatrix.needsUpdate = true; return m; }

// ---------- light: a clear morning over the Gulf coast; the sun casts shadows onto your lawn ----------
const HEMI = new THREE.HemisphereLight(0xdfeaf6, 0x8a8070, 0.9); scene.add(HEMI);
const SUN = new THREE.DirectionalLight(0xfff2e0, 2.8), SUN_DIR = V3(0.55, 0.62, 0.56).normalize(); scene.add(SUN, SUN.target);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; SUN.castShadow = true; SUN.shadow.mapSize.set(2048, 2048); SUN.shadow.bias = -0.0004; SUN.shadow.normalBias = 0.5;
Object.assign(SUN.shadow.camera, { left: -110, right: 110, top: 110, bottom: -110, near: 1, far: 700 });
// the environment for reflections on the stainless steel: a bright sky over a darker ground
{ const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene(); es.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: "varying vec3 vd; void main(){ vd = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: "varying vec3 vd; void main(){ float h = vd.y; vec3 c = h > 0.0 ? mix(vec3(0.92,0.94,0.96), vec3(0.42,0.6,0.88), pow(h, 0.6)) : mix(vec3(0.62,0.6,0.55), vec3(0.32,0.32,0.3), pow(-h, 0.5)); gl_FragColor = vec4(c, 1.0); }" })));
  scene.environment = pm.fromScene(es, 0.02).texture; }

// ---------- where things are: the pad frame (PADG) sits on your lawn; you stand on your porch, DROP metres above the lawn ----------
// Pad frame: the launch mount at the origin, the tower to its left (-x), downrange (the way it flies) along -z, which is turned 35° to the right of your view
const PADG = new THREE.Group(); scene.add(PADG); let DROP = 0.5, PADH = 0.5, SPOT = 30, arMode = false, started = false;
// DROP: how far the lawn by your porch is below your feet; PADH: how far the ground out at the pad is below your feet (more, if your yard slopes away)
const SPOTS = [15, 23, 30, 60, 150, 600, 5000];
// your view of it: drag to look round on a screen
let yaw = 0, pitch = 0.62;
// the lawn for VR and screens; in mixed reality only shadows fall on your real lawn (CATCH)
const YARDG = new THREE.Group(); scene.add(YARDG);
// The ground between you and the pad: level by the porch, then sloping down to the pad's ground, then level beyond it.
// In mixed reality it is not drawn, but it hides whatever would be under your real ground (GROUND), and the shadows fall on it (CATCH).
const GROUND_GEO = new THREE.BufferGeometry(); GROUND_GEO.setAttribute("position", new THREE.BufferAttribute(new Float32Array(8 * 3), 3)); GROUND_GEO.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(8 * 3), 3)); GROUND_GEO.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6, 5, 7, 6]);
const GROUND = new THREE.Mesh(GROUND_GEO, new THREE.MeshBasicMaterial({ colorWrite: false })); GROUND.renderOrder = -5; GROUND.frustumCulled = false; GROUND.visible = false; scene.add(GROUND);
const CATCH = new THREE.Mesh(GROUND_GEO, new THREE.ShadowMaterial({ opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })); CATCH.receiveShadow = true; CATCH.visible = false; CATCH.frustumCulled = false; scene.add(CATCH);
const VLAWN = new THREE.Mesh(GROUND_GEO, M(0xa8d088, { map: ccTex("grass", 1), roughness: 1 })); VLAWN.receiveShadow = true; VLAWN.frustumCulled = false; scene.add(VLAWN);
VLAWN.material.map.repeat.set(0.25, 0.25);
function groundAt(x, z) { const G = GROUND.userData; if (!G.rows) return -DROP; const t = (x - G.eye.x) * G.d.x + (z - G.eye.z) * G.d.z, r = G.rows; for (let i = 0; i < r.length - 1; i++) if (t <= r[i + 1][0]) return lerpN(r[i][1], r[i + 1][1], clampN((t - r[i][0]) / (r[i + 1][0] - r[i][0]), 0, 1)); return r[r.length - 1][1]; }
function shapeGround(eye, d) { const side = V3(-d.z, 0, d.x), W = 2500, pos = GROUND_GEO.attributes.position, nrm = GROUND_GEO.attributes.normal, s1 = Math.max(6, SPOT - 15);
  const rows = [[-40, -DROP], [3, -DROP], [s1, -PADH], [6000, -PADH]]; GROUND.userData = { rows, eye: eye.clone(), d: d.clone() };
  // the fence and trees of the stand-in yard sit on this ground too
  for (const c of YLAWN.children) { if (c.userData.y0 === undefined) c.userData.y0 = c.position.y; c.position.y = c.userData.y0 + groundAt(c.position.x, c.position.z) + DROP; }
  rows.forEach(([dist, y], i) => { for (const k of [0, 1]) { const sgn = k ? 1 : -1; pos.setXYZ(i * 2 + k, eye.x + d.x * dist + side.x * W * sgn, y, eye.z + d.z * dist + side.z * W * sgn); } });
  for (let i = 0; i < 8; i++) { const r = Math.min(2, Math.floor(i / 2)), [a, ya] = rows[r], [b, yb] = rows[r + 1], n = V3(-d.x * (ya - yb), b - a, -d.z * (ya - yb)).normalize(); nrm.setXYZ(i, n.x, n.y, n.z); }
  pos.needsUpdate = nrm.needsUpdate = true; GROUND_GEO.computeBoundingSphere();
  // the lawn texture in metres, along the ground
  const uv = new Float32Array(16); for (let i = 0; i < 8; i++) { uv[i * 2] = pos.getX(i) / 4; uv[i * 2 + 1] = pos.getZ(i) / 4; } GROUND_GEO.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); }
// the porch (deck and rails) stays at your floor; the lawn and everything on it (YLAWN) is DROP below
const YLAWN = new THREE.Group(); YARDG.add(YLAWN);
{ const wood = texOf((g, w, h) => { for (let x = 0; x < w; x += 32) { g.fillStyle = `rgb(${150 + Math.random() * 25},${115 + Math.random() * 20},${80 + Math.random() * 15})`; g.fillRect(x, 0, 32, h); g.fillStyle = "rgba(40,25,10,0.5)"; g.fillRect(x, 0, 2, h); } }, 256, 256); wood.repeat.set(3, 2);
  YARDG.add(box(5, 0.1, 3.6, M(0xffffff, { map: wood, roughness: 0.9 }), 0, -0.05, 0.9));
  const rail = M(0xe8e4dc, { roughness: 0.7 }); for (const x of [-2.45, 2.45]) YARDG.add(box(0.08, 1.0, 3.6, rail, x, 0.5, 0.9)); YARDG.add(box(1.6, 1.0, 0.08, rail, -1.7, 0.5, -0.86), box(1.6, 1.0, 0.08, rail, 1.7, 0.5, -0.86));
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000).rotateX(-Math.PI / 2), M(0xa8d088, { map: ccTex("grass", 10000), roughness: 1 })); lawn.receiveShadow = true; YLAWN.add(lawn); lawn.visible = false;
  const fence = M(0xc8b090); for (let x = -40; x <= 40; x += 2.4) { if (Math.abs(x) > 3) YLAWN.add(box(2.3, 1.8, 0.05, fence, x, 0.9, -9)); }
  const trunk = M(0x5a4030), leaf = M(0x3e5e2a, { roughness: 1 }); for (const [x, z, h] of [[-14, -6, 11], [16, -4, 13], [-90, -60, 16], [94, -80, 18], [-120, -140, 14], [130, -40, 15]]) { YLAWN.add(cylY(0.35, 0.25, h * 0.45, trunk, x, 0, z, 8)); const c = new THREE.Mesh(new THREE.IcosahedronGeometry(h * 0.3, 1), leaf); c.position.set(x, h * 0.62, z); c.castShadow = true; YLAWN.add(c); }
  const sky = new THREE.Mesh(new THREE.SphereGeometry(19000, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: "varying vec3 vd; void main(){ vd = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: "varying vec3 vd; void main(){ float h = max(vd.y, 0.0); vec3 c = mix(vec3(0.82,0.87,0.92), vec3(0.32,0.52,0.86), pow(h, 0.55)); gl_FragColor = vec4(c, 1.0); }" })); sky.renderOrder = -10; YARDG.add(sky); }
function setDrop(d) { if (PADH === DROP) PADH = d; DROP = d; YLAWN.position.y = -DROP; if (typeof placePad === "function" && started) placePad(); }
function setPadH(h) { PADH = Math.round(clampN(h, 0, 20) * 10) / 10; if (started) placePad(); }
// ---------- the flight, worked out once: every position is a function of the mission clock, so you can skip to any moment ----------
// The pad frame: x = metres downrange (along the ground, away from the pad), h = metres up, c = metres across. Heights are of each vehicle's base (its engines).
// Earth's curvature is added when the paths are drawn: something d metres away appears d² / 2R lower, so the ship sinks below your horizon.
const OLM_TOP = 19, BOOSTER_L = 71, SHIP_L = 52, PIN_B = 66, PIN_S = 41;
const CATCH_B = 104, CATCH_S = 100, REST_B = OLM_TOP + PIN_B;
const T_MECO = 161, T_SEP = 164, T_SECO = 510;
const EARTH_R = 6.371e6;
const TRJ = { dt: 0.05, stack: [], booster: [], ship: [] };
// air: density falls by e every 8.5 km; sound speed (m/s) by height
const rhoAt = h => 1.225 * Math.exp(-Math.max(0, h) / 8500);
const soundAt = h => h < 11000 ? 340 - 0.0039 * h : h < 20000 ? 295 : 295 + (h - 20000) * 0.0009;
// the ascent: thrust-to-weight about 1.5 at liftoff, rising as the propellant burns; the stack pitches over gradually into a gravity turn
function buildAscent() { const dt = TRJ.dt, b = 0.000206; let x = 0, h = 0, v = 0;
  for (let t = 0; t <= T_SEP + 1e-9; t += dt) { const tt = Math.min(t, T_MECO), a = t <= T_MECO ? 3.7 + 0.05 * tt + b * tt * tt : 0.6;
    const p = Math.min(1, Math.max(0, (t - 11) / (T_MECO - 11))), gam = (90 - 58 * Math.pow(p, 0.75)) * Math.PI / 180;
    TRJ.stack.push({ t, x, h: h + OLM_TOP, c: 0, vx: v * Math.cos(gam), vh: v * Math.sin(gam), pitch: Math.PI / 2 - gam });
    v += a * dt; x += v * Math.cos(gam) * dt; h += v * Math.sin(gam) * dt; } }
// the booster after separation: it flips, relights 13 engines to kill its speed away from the pad and send it back (the boostback),
// coasts up and over, falls back through the air, and lights its engines again just above the tower (the landing burn)
const BOOST = { flip: [T_SEP, 174], back: [174, 0], lb: 0, catchT: 0, A: 0, hLB: 4000, settle: 9 };
function flyBooster(A, store) { const dt = TRJ.dt, s0 = TRJ.stack[TRJ.stack.length - 1]; let { x, h, vx, vh } = s0, t = T_SEP, burnEnd = 0, out = [];
  // the boostback: 44 s at a push A (worked out below so that it comes down over the pad); beta = mass per drag area, kg/m²
  const beta = 2600; let burning = false;
  while (t < 1500) { let ax = 0, ah = -9.81; const v = Math.hypot(vx, vh), dr = rhoAt(h) * v * v / (2 * beta);
    if (v > 0) { ax -= dr * vx / v; ah -= dr * vh / v; }
    if (t >= BOOST.flip[1] && !burnEnd) { burning = true; ax -= A; ah += 3.0; }
    if (burning && t - BOOST.flip[1] > 44) { burning = false; burnEnd = t; }
    if (store) out.push({ t, x, h, c: 0, vx, vh, burn: burning ? 13 : 0 });
    vx += ax * dt; vh += ah * dt; x += vx * dt; h += vh * dt; t += dt;
    if (h <= BOOST.hLB && vh < 0) break; }
  return { x, h, vx, vh, t, burnEnd, out }; }
function buildBooster() { let lo = 0, hi = 60;
  // find the boostback push that brings it down over the pad
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2, r = flyBooster(m, false); if (r.x > 0) lo = m; else hi = m; }
  BOOST.A = (lo + hi) / 2; const r = flyBooster(BOOST.A, true); BOOST.back[1] = r.burnEnd; BOOST.lb = r.t; TRJ.booster = r.out;
  // the grid fins steer out what little miss is left over the last minutes of the fall
  const miss = r.x, n = TRJ.booster.length; for (let i = 0; i < n; i++) { const k = Math.max(0, Math.min(1, (TRJ.booster[i].t - (r.t - 150)) / 150)); TRJ.booster[i].x -= miss * k * k * (3 - 2 * k); }
  // the landing burn: down from its height at the burn to just over the catch, slowing to walking pace, then easing in between the arms
  const hEnd = CATCH_B - PIN_B + 30, dh = r.h - hEnd, T1 = 2.6 * dh / -r.vh, x0 = 0, vx0 = r.vx * 0.05;
  for (let s = TRJ.dt; s <= T1 + 1e-9; s += TRJ.dt) { const u = s / T1, H = herm(u, r.h, r.vh * T1, hEnd, -3 * T1), X = herm(u, x0, vx0 * T1, 0, 0);
    TRJ.booster.push({ t: r.t + s, x: X, h: H, c: 0, vx: 0, vh: dherm(u, r.h, r.vh * T1, hEnd, -3 * T1) / T1, burn: s < T1 * 0.55 ? 13 : 3 }); }
  const t2 = r.t + T1, T2 = BOOST.settle; for (let s = TRJ.dt; s <= T2 + 1e-9; s += TRJ.dt) { const u = s / T2, H = herm(u, hEnd, -3 * T2, CATCH_B - PIN_B, 0);
    TRJ.booster.push({ t: t2 + s, x: 0, h: H, c: 0, vx: 0, vh: dherm(u, hEnd, -3 * T2, CATCH_B - PIN_B, 0) / T2, burn: u < 0.93 ? 3 : 0 }); }
  BOOST.catchT = t2 + T2; }
// cubic Hermite: position and its derivative (per unit u) from end values and end slopes
function herm(u, p0, m0, p1, m1) { const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * p1 + (u3 - u2) * m1; }
function dherm(u, p0, m0, p1, m1) { const u2 = u * u; return (6 * u2 - 6 * u) * p0 + (3 * u2 - 4 * u + 1) * m0 + (-6 * u2 + 6 * u) * p1 + (3 * u2 - 2 * u) * m1; }
// the ship after separation: its six engines push it on to almost orbital speed by T+8:30, flattening out about 150-190 km up
function buildShip() { const s0 = TRJ.stack[TRJ.stack.length - 1], dt = TRJ.dt; let x = s0.x, h = s0.h, v = Math.hypot(s0.vx, s0.vh), gam = Math.atan2(s0.vh, s0.vx);
  for (let t = T_SEP; t <= 900; t += dt) { const burn = t < T_SECO, a = burn ? 9 + 14 * (t - T_SEP) / (T_SECO - T_SEP) : 0;
    // the guidance steers the climb flat by the end of the burn; gravity is largely balanced by the speed (orbit)
    const target = burn ? Math.max(0, 0.2 * (1 - (t - T_SEP) / (T_SECO - T_SEP - 60))) : 0; gam += (target - gam) * Math.min(1, dt * 0.03);
    TRJ.ship.push({ t, x, h, c: 0, vx: v * Math.cos(gam), vh: v * Math.sin(gam), burn: burn ? 6 : 0 });
    v += a * dt; x += v * Math.cos(gam) * dt; h += v * Math.sin(gam) * dt; } }
// the ship's return, about an hour and a half later: it comes in from behind the launch site (from the west, having gone round the Earth),
// glowing as it slows from 7 km/s high in the atmosphere, falls belly-first, flips upright 600 m up, lights its engines and settles into the arms
const SR0 = 5100, RET = [];
const RET_KEYS = [[0, -1250e3, 0, 86e3, 7200, 0, -40], [130, -420e3, 6e3, 66e3, 4400, -10, -60], [250, -110e3, 2e3, 50e3, 1700, -10, -90], [335, -18e3, 400, 34e3, 520, -4, -170],
  [430, -1.6e3, 40, 11e3, 35, 0, -175], [495, -120, 0, 600, 4, 0, -88]];
function buildReturn() { for (let i = 0; i < RET_KEYS.length - 1; i++) { const [t0, x0, c0, h0, vx0, vc0, vh0] = RET_KEYS[i], [t1, x1, c1, h1, vx1, vc1, vh1] = RET_KEYS[i + 1], T = t1 - t0;
    for (let s = 0; s < T - 1e-9; s += TRJ.dt) { const u = s / T; RET.push({ t: SR0 + t0 + s, x: herm(u, x0, vx0 * T, x1, vx1 * T), c: herm(u, c0, vc0 * T, c1, vc1 * T), h: herm(u, h0, vh0 * T, h1, vh1 * T),
      vx: dherm(u, x0, vx0 * T, x1, vx1 * T) / T, vc: dherm(u, c0, vc0 * T, c1, vc1 * T) / T, vh: dherm(u, h0, vh0 * T, h1, vh1 * T) / T, burn: 0, flip: 0 }); } }
  // the flip and the landing burn: 600 m to the catch in 17 s
  const [tl, xl, cl, hl, vxl, vcl, vhl] = RET_KEYS[RET_KEYS.length - 1], T = 17, hc = CATCH_S - PIN_S, t0 = SR0 + tl;
  for (let s = 0; s <= T + 1e-9; s += TRJ.dt) { const u = s / T, hh = herm(u, hl, vhl * T, hc + 25, -2 * T);
    RET.push({ t: t0 + s, x: herm(u, xl, vxl * T, 0, 0), c: 0, h: hh, vx: 0, vc: 0, vh: dherm(u, hl, vhl * T, hc + 25, -2 * T) / T, burn: s < 1.2 ? 0 : s < 9 ? 3 : 2, flip: Math.min(1, s / 4) }); }
  const t1 = t0 + T; for (let s = TRJ.dt; s <= 8 + 1e-9; s += TRJ.dt) { const u = s / 8; RET.push({ t: t1 + s, x: 0, c: 0, h: herm(u, hc + 25, -2 * 8, hc, 0), vx: 0, vc: 0, vh: dherm(u, hc + 25, -16, hc, 0) / 8, burn: u < 0.92 ? 2 : 0, flip: 1 }); }
  RET.catchT = t1 + 8; }
// a vehicle's state at any time, from its table
function sample(tab, t) { if (!tab.length || t < tab[0].t) return null; const t0 = tab[0].t, dt = TRJ.dt, f = (t - t0) / dt, i = Math.floor(f);
  if (i >= tab.length - 1) return null; const a = tab[i], b = tab[i + 1], k = f - i, o = {}; for (const key in a) o[key] = typeof a[key] === "number" ? a[key] + (b[key] - a[key]) * k : a[key]; return o; }
buildAscent(); buildBooster(); buildShip(); buildReturn();

// ---------- the launch site, at full size ----------
// The tower: a steel lattice 11 m square and 146 m tall (to the top of its lightning mast), 25.5 m from the middle of the mount.
// Its two "chopsticks" ride on a carriage up and down the face towards the mount; they swing open and closed on hinges, and catch the booster
// (and later the ship) by pins under its top.
const STEEL = M(0x868b90, { metalness: 0.55, roughness: 0.55 }), DARKSTEEL = M(0x4a4e52, { metalness: 0.5, roughness: 0.6 }), CONC = M(0xcfcac2, { map: ccTex("concrete", 1), roughness: 0.95 });
const TOWER = { x: -25.5, half: 5.5, h: 136, face: -20, hc: 120, open: 1, armL: 34 };
const SITE = new THREE.Group(); PADG.add(SITE);
{ const beams = [], bay = 6.8, H = TOWER.h, s = TOWER.half, cx = TOWER.x, C = [[-s, -s], [s, -s], [s, s], [-s, s]];
  for (const [a, b] of C) beams.push(beamMatrix(V3(cx + a, -8, b), V3(cx + a, H, b), 1.0));
  for (let y = 0; y < H - 1e-6; y += bay) for (let k = 0; k < 4; k++) { const [a0, b0] = C[k], [a1, b1] = C[(k + 1) % 4];
    beams.push(beamMatrix(V3(cx + a0, y + bay, b0), V3(cx + a1, y + bay, b1), 0.5));
    beams.push(beamMatrix(V3(cx + a0, y, b0), V3(cx + a1, y + bay, b1), 0.32), beamMatrix(V3(cx + a1, y, b1), V3(cx + a0, y + bay, b0), 0.32)); }
  SITE.add(instBeams(beams, STEEL));
  // the top: a platform, and the lightning mast to 146 m
  SITE.add(box(12.5, 1.2, 12.5, DARKSTEEL, cx, H + 0.6, 0), cylY(0.35, 0.12, 9, STEEL, cx, H + 1.2, 0, 8));
  // stairs and the lift shaft inside: a darker core
  SITE.add(box(3.2, H + 8, 3.2, M(0x5a5e62, { metalness: 0.4, roughness: 0.7 }), cx - 1.6, (H - 8) / 2, -1.6));
  // the concrete: an apron under the mount and the tower
  const fade = texOf((g, w, h) => { const img = g.createImageData(w, h), rnd = mulberry(11); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const e = Math.min(x, w - 1 - x, y, h - 1 - y) / (w * 0.07) + (rnd() - 0.5) * 0.35, a = Math.max(0, Math.min(1, e)); const i = (y * w + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = a * 255; img.data[i + 3] = 255; } g.putImageData(img, 0, 0); }, 256, 192);
  fade.wrapS = fade.wrapT = THREE.ClampToEdgeWrapping; const cmap = ccTex("concrete", 1); cmap.repeat.set(18, 13);
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(90, 64).rotateX(-Math.PI / 2), M(0xd8d3ca, { map: cmap, alphaMap: fade, transparent: true, depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  apron.position.set(-12, 0.02, 0); apron.receiveShadow = true; apron.renderOrder = -2; SITE.add(apron); SITE.userData.apron = apron; }
// the carriage and the arms
const CARRIAGE = new THREE.Group(); SITE.add(CARRIAGE);
const ARMS = [];
{ const s = TOWER.half + 0.9, cx = TOWER.x; for (const [a, b, w, d] of [[cx, -s, 2 * s + 1, 1], [cx, s, 2 * s + 1, 1], [cx - s, 0, 1, 2 * s], [cx + s, 0, 1, 2 * s]]) CARRIAGE.add(box(w, 7, d, DARKSTEEL, a, -2, b));
  for (const side of [-1, 1]) { const hinge = new THREE.Group(); hinge.position.set(TOWER.face, 0, side * 6.2); CARRIAGE.add(hinge);
    const L = TOWER.armL, ht = 2.8, wd = 1.8, list = [];
    for (const [y, z] of [[0, -wd / 2], [0, wd / 2], [-ht, -wd / 2], [-ht, wd / 2]]) list.push(beamMatrix(V3(0, y, z), V3(L, y, z), 0.42));
    for (let x = 0; x <= L + 1e-6; x += L / 10) for (const z of [-wd / 2, wd / 2]) list.push(beamMatrix(V3(x, -ht, z), V3(x, 0, z), 0.28));
    for (let x = 0; x < L - 1e-6; x += L / 10) for (const z of [-wd / 2, wd / 2]) list.push(beamMatrix(V3(x, -ht, z), V3(x + L / 10, 0, z), 0.2));
    const arm = instBeams(list, M(0x9aa0a6, { metalness: 0.5, roughness: 0.5 })); hinge.add(arm);
    // the catch rails along the top, where the pins land, and a hydraulic ram at the root
    hinge.add(box(L * 0.55, 0.3, 1.2, M(0xd8c050, { roughness: 0.6 }), L * 0.62, 0.15, 0), box(3, 1.4, 1.4, DARKSTEEL, 1.5, -1.4, 0));
    ARMS.push({ hinge, side }); } }
// arm angle: closed, the arms converge to hold the 9 m booster between them; open, they swing 38° apart
function setArms(hc, open) { CARRIAGE.position.y = hc; for (const a of ARMS) a.hinge.rotation.y = -a.side * (lerpN(-0.059, 0.66, open)); }
// the ship quick-disconnect arm: a truss that fills the ship and holds its lines, swinging back to the tower before launch
const QD = new THREE.Group(); QD.position.set(TOWER.face, OLM_TOP + BOOSTER_L + 3.5, -TOWER.half + 0.5); SITE.add(QD);
{ const L = 14.8, list = []; for (const [y, z] of [[0, -1], [0, 1], [3, -1], [3, 1]]) list.push(beamMatrix(V3(0, y, z), V3(L, y, z), 0.35)); for (let x = 0; x < L; x += 1.85) for (const z of [-1, 1]) list.push(beamMatrix(V3(x, 0, z), V3(x + 1.85, 3, z), 0.2), beamMatrix(V3(x, 0, z), V3(x, 3, z), 0.22));
  const q = instBeams(list, STEEL); q.position.z = TOWER.half - 0.5; QD.add(q); QD.add(box(1.6, 3.6, 3.2, DARKSTEEL, L, 1.5, TOWER.half - 0.5)); }
function setQD(k) { QD.rotation.y = k * 1.45; }
// The orbital launch mount: a steel table on six legs; the booster stands on 20 clamps round a ring 19 m up, its engines over a hole.
// Under it, the flame deflector: a steel plate full of holes that sprays water up into the exhaust (the deluge).
{ const legM = M(0x9a9690, { metalness: 0.3, roughness: 0.7 }); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + Math.PI / 6; SITE.add(cylY(1.4, 1.1, 24, legM, Math.cos(a) * 10.5, -8, Math.sin(a) * 10.5, 12)); }
  SITE.add(lathe([[5.4, 15.8], [12.4, 15.8], [12.4, 19.0], [5.4, 19.0], [5.4, 15.8]], M(0x8a8e92, { metalness: 0.5, roughness: 0.55 }), 48));
  for (let k = 0; k < 20; k++) { const a = k / 20 * TAU, c = box(0.7, 1.6, 0.9, DARKSTEEL, Math.cos(a) * 5.0, OLM_TOP + 0.6, Math.sin(a) * 5.0); c.rotation.y = -a; SITE.add(c); }
  // the booster quick disconnect, which fed the booster its propellant, on the side towards the tower
  SITE.add(box(4, 5, 3, DARKSTEEL, -8.5, OLM_TOP + 2.5, 0));
  const plate = texOf((g, w, h) => { g.fillStyle = "#6a6c6e"; g.fillRect(0, 0, w, h); g.fillStyle = "#2a2c2e"; for (let y = 4; y < h; y += 10) for (let x = 4 + (y / 10 % 2) * 5; x < w; x += 10) { g.beginPath(); g.arc(x, y, 2, 0, TAU); g.fill(); } }, 256, 256); plate.repeat.set(4, 4);
  const dfl = new THREE.Mesh(new THREE.CircleGeometry(13, 48).rotateX(-Math.PI / 2), M(0xffffff, { map: plate, metalness: 0.6, roughness: 0.5 })); dfl.position.y = 0.06; dfl.receiveShadow = true; SITE.add(dfl); }

// ---------- the vehicles ----------
// Both are stainless steel, 9 m across. Frost forms on the steel wherever the super-cold propellant is inside: liquid oxygen (-183 °C)
// in the lower tank, liquid methane (-162 °C) above it; the band between is the dome that separates them.
function steelTex(L, frost) { return texOf((g, w, h) => { g.fillStyle = "#d4d7da"; g.fillRect(0, 0, w, h);
  // the welded rings, 1.83 m each
  for (let y = 0; y < L; y += 1.83) { const py = h - y / L * h; g.fillStyle = "rgba(80,85,90,0.35)"; g.fillRect(0, py, w, 1.5); }
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(255,255,255,${0.05 + Math.random() * 0.08})`; g.fillRect(Math.random() * w, Math.random() * h, 20 + Math.random() * 40, 1.5); }
  for (const [a, b] of frost) { const y0 = h - b / L * h, y1 = h - a / L * h; for (let i = 0; i < 2600; i++) { const y = y0 + Math.random() * (y1 - y0); g.fillStyle = `rgba(250,252,255,${0.25 + Math.random() * 0.35})`; g.fillRect(Math.random() * w, y, 3 + Math.random() * 10, 2 + Math.random() * 7); }
    g.fillStyle = "rgba(245,248,252,0.45)"; g.fillRect(0, y0, w, y1 - y0); } }, 512, 1024); }
function bell(rExit, len, mat, seg = 14) { return lathe([[rExit, 0], [rExit * 0.82, len * 0.35], [rExit * 0.5, len * 0.8], [rExit * 0.42, len]], mat, seg); }
const ENGM = M(0x3a3634, { metalness: 0.7, roughness: 0.45, side: THREE.DoubleSide });
// Super Heavy: 71 m; 33 Raptor engines (3 in the middle, 10 round them, 20 round the edge); 4 grid fins; the vented ring on top for hot staging
const BENG = []; for (let i = 0; i < 33; i++) { const ring = i < 3 ? 0.95 : i < 13 ? 2.35 : 3.7, n = i < 3 ? 3 : i < 13 ? 10 : 20, j = i < 3 ? i : i < 13 ? i - 3 : i - 13, a = j / n * TAU + (i < 3 ? 0.5 : 0); BENG.push({ x: Math.cos(a) * ring, z: Math.sin(a) * ring, r: 0.62 }); }
function makeBooster() { const G = new THREE.Group(), R = 4.5, L = 69, pts = [[4.1, 1.6], [4.5, 2.6]];
  for (let y = 4; y <= L; y += 3) pts.push([R, Math.min(y, L)]); pts.push([R, L]);
  const body = lathe(pts, M(0xffffff, { map: steelTex(L, [[3, 41.5], [43.5, 64]]), metalness: 0.75, roughness: 0.3 }), 48); G.add(body);
  // the hot-staging ring: an open steel cage with vents, 2 m high, and the top dome inside it
  const vents = texOf((g, w, h) => { g.fillStyle = "#3a3c40"; g.fillRect(0, 0, w, h); g.fillStyle = "#111"; for (let x = 4; x < w; x += 16) g.fillRect(x, 10, 8, h - 20); }, 512, 64);
  vents.repeat.set(3, 1); G.add(lathe([[R, L], [R, L + 2]], M(0xffffff, { map: vents, metalness: 0.6, roughness: 0.5, side: THREE.DoubleSide }), 48), lathe([[R - 0.05, L], [3, L + 1.0], [0, L + 1.4]], DARKSTEEL, 32));
  // the engine skirt and its heat shield, and the engines
  G.add(lathe([[4.15, 1.0], [4.15, 1.7], [0, 1.7]], M(0x2c2a28, { roughness: 0.8 }), 40));
  const b = bell(0.65, 1.7, ENGM); const eng = new THREE.InstancedMesh(b.geometry, ENGM, 33); BENG.forEach((e, i) => eng.setMatrixAt(i, new THREE.Matrix4().makeTranslation(e.x, 0, e.z))); eng.castShadow = true; G.add(eng);
  // the chines (strakes down the sides), the raceway carrying cables, the catch pins (±z), the grid fins (at 45° between them)
  for (const s of [-1, 1]) G.add(box(0.5, 58, 1.0, M(0xc4c8cc, { metalness: 0.7, roughness: 0.35 }), s * (R + 0.2), 33, 0));
  G.add(box(0.7, 62, 0.9, M(0xb8bcc0, { metalness: 0.6, roughness: 0.4 }), -R * 0.7, 34, -R * 0.75));
  for (const s of [-1, 1]) G.add(box(1.4, 0.9, 1.2, DARKSTEEL, 0, PIN_B, s * (R + 0.55)));
  const grid = texOf((g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = "#45484c"; g.lineWidth = 5; for (let k = -h; k < w + h; k += 22) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + h, h); g.stroke(); g.beginPath(); g.moveTo(k + h, 0); g.lineTo(k, h); g.stroke(); } g.lineWidth = 12; g.strokeRect(0, 0, w, h); }, 256, 256);
  const gm = M(0xffffff, { map: grid, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, metalness: 0.6, roughness: 0.5 });
  for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + Math.PI / 4, f = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.0), gm); f.position.set(Math.cos(a) * (R + 2.3), 64.8, Math.sin(a) * (R + 2.3)); f.rotation.set(Math.PI / 2, -a, 0, "YXZ"); f.castShadow = true; G.add(f); }
  return G; }
// Starship (the ship): 52 m; 3 sea-level Raptors and 3 vacuum Raptors with big bells; black hexagonal heat tiles over its belly (-z);
// two forward and two aft flaps; catch pins under the forward flaps (±x)
const SENG = []; for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + Math.PI / 2; SENG.push({ x: Math.cos(a) * 1.05, z: Math.sin(a) * 1.05, r: 0.65, y: 0.9 }); } for (let k = 0; k < 3; k++) { const a = k / 3 * TAU - Math.PI / 2; SENG.push({ x: Math.cos(a) * 3.0, z: Math.sin(a) * 3.0, r: 1.15, y: 0 }); }
function makeShip() { const G = new THREE.Group(), R = 4.5, pts = [[3.9, 2.4], [R, 3.4]];
  for (let y = 5; y <= 36; y += 2.5) pts.push([R, y]); for (let i = 1; i <= 16; i++) { const y = 36 + i, t = i / 16; pts.push([R * Math.sqrt(Math.max(0, 1 - t * t * 0.985)), y]); } pts.push([0, 52]);
  const tex = texOf((g, w, h) => { g.fillStyle = "#d4d7da"; g.fillRect(0, 0, w, h); for (let y = 0; y < 52; y += 1.83) { g.fillStyle = "rgba(80,85,90,0.35)"; g.fillRect(0, h - y / 52 * h, w, 1.5); }
    for (const [a, b] of [[4, 22], [24, 33]]) { const y0 = h - b / 52 * h, y1 = h - a / 52 * h; g.fillStyle = "rgba(245,248,252,0.4)"; g.fillRect(0, y0, w, y1 - y0); for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(250,252,255,${0.2 + Math.random() * 0.35})`; g.fillRect(Math.random() * w, y0 + Math.random() * (y1 - y0), 3 + Math.random() * 8, 2 + Math.random() * 5); } }
    // the heat tiles: hexagons, black, a few lighter replacements
    const x0 = w * 0.23, x1 = w * 0.77; for (let y = 0, row = 0; y < h; y += 7, row++) for (let x = x0 + (row % 2) * 4; x < x1; x += 8) { g.fillStyle = Math.random() < 0.02 ? "#8a8a88" : `rgb(${18 + Math.random() * 10},${18 + Math.random() * 10},${20 + Math.random() * 10})`; g.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; g.lineTo(x + Math.cos(a) * 4.2, y + Math.sin(a) * 4.2); } g.fill(); } }, 512, 1024);
  G.add(lathe(pts, M(0xffffff, { map: tex, metalness: 0.6, roughness: 0.35 }), 48));
  G.add(lathe([[3.9, 2.4], [3.9, 2.0], [0, 2.0]], M(0x2c2a28, { roughness: 0.8 }), 40));
  const flapM = M(0x1c1d1f, { roughness: 0.55, metalness: 0.2 });
  const flap = (y0, len, w0, w1) => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(w0, 0.8); sh.lineTo(w1, len - 0.6); sh.lineTo(0, len); sh.closePath(); const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.45, bevelEnabled: false });
    for (const s of [-1, 1]) { const f = new THREE.Mesh(geo, flapM); f.castShadow = true; f.rotation.y = s > 0 ? 0 : Math.PI; f.position.set(s * (R - 0.25), y0, s > 0 ? -1.2 : -0.75); G.add(f); } };
  flap(3.5, 11, 4.4, 3.4); flap(41.5, 8.5, 2.6, 1.6);
  for (const s of [-1, 1]) G.add(box(1.1, 0.8, 1.3, DARKSTEEL, s * (R + 0.5), PIN_S, 0.8));
  for (const e of SENG) { const b = e.r > 1 ? bell(1.15, 2.9, ENGM, 18) : bell(0.65, 1.6, ENGM); b.position.set(e.x, e.y, e.z); G.add(b); }
  return G; }
// each vehicle: an outer group placed and pitched in the pad frame, an inner group for its roll, the model, and its flames
function vehicle(model) { const outer = new THREE.Group(), inner = new THREE.Group(); outer.add(inner); inner.add(model); PADG.add(outer); return { outer, inner, model }; }
const BOOSTER = vehicle(makeBooster()), SHIP = vehicle(makeShip());

// ---------- flames ----------
// Raptor burns liquid methane and oxygen: a clean flame, orange-pink at sea level with bright "shock diamonds" just below each engine.
// Higher up the thin air lets each plume spread, until 60 km up they merge into one glowing cloud far wider than the rocket.
// The geometry is a unit cone, nozzle at y = 0, tail at y = -1; the shader stretches and widens it.
const FLAME_VS = `uniform float uLen, uR0, uSpread; varying float vS; varying vec3 vN, vV;
  void main() { float s = -position.y; vS = s; float r = uR0 * (1.0 + uSpread * pow(s, 0.65)); vec3 p = vec3(position.x * r, -s * uLen, position.z * r);
    vec4 wp = vec4(p, 1.0);
    #ifdef USE_INSTANCING
    wp = instanceMatrix * wp;
    #endif
    vec4 mv = modelViewMatrix * wp; vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const FLAME_FS = `uniform float uPow, uTime, uDiam, uLen; varying float vS; varying vec3 vN, vV;
  void main() { float core = pow(abs(dot(vN, vV)), 1.6); float tail = pow(1.0 - vS, 1.7);
    float dia = 1.0 + uDiam * 0.6 * smoothstep(0.55, 1.0, sin(vS * uLen / 2.6 * 6.2832)) * (1.0 - smoothstep(0.0, 0.45, vS));
    float flick = 0.85 + 0.15 * fract(sin(dot(vec2(floor(uTime * 30.0), floor(vS * 12.0)), vec2(12.9898, 78.233))) * 43758.5453);
    vec3 c = mix(vec3(1.0, 0.5, 0.22), vec3(1.0, 0.93, 0.78), clamp(core * (1.2 - vS * 1.6), 0.0, 1.0)); float a = clamp(uPow * tail * (0.35 + 0.65 * core) * dia * flick, 0.0, 1.0);
    gl_FragColor = vec4(c, a); }`;
function flameMat(r0) { return new THREE.ShaderMaterial({ vertexShader: FLAME_VS, fragmentShader: FLAME_FS, uniforms: { uLen: { value: 10 }, uR0: { value: r0 }, uSpread: { value: 0.6 }, uPow: { value: 0 }, uTime: { value: 0 }, uDiam: { value: 1 } },
  transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }); }
const CONE = new THREE.CylinderGeometry(1, 1, 1, 20, 12, true).translate(0, -0.5, 0);
function addFlames(V, engines) { const each = new THREE.InstancedMesh(CONE, flameMat(0.5), engines.length); engines.forEach((e, i) => each.setMatrixAt(i, new THREE.Matrix4().makeTranslation(e.x, e.y ?? 0, e.z)));
  each.frustumCulled = false; each.count = 0; V.inner.add(each);
  const big = new THREE.Mesh(CONE, flameMat(engines === BENG ? 4.2 : 2.6)); big.frustumCulled = false; big.visible = false; V.inner.add(big); V.each = each; V.big = big; }
addFlames(BOOSTER, BENG); addFlames(SHIP, SENG);
// burning engines n (in the order listed: the middle ones first), at height h (m); grow and spread with height as the air thins
function setFlames(V, n, h, t, gas = 1) { V.each.count = n; const thin = sstep(0, 1, Math.max(0, h) / 60000), p = n > 0 ? 1 : 0, eu = V.each.material.uniforms, bu = V.big.material.uniforms;
  eu.uLen.value = lerpN(9, 60, thin); eu.uSpread.value = lerpN(0.55, 4, thin); eu.uPow.value = 0.9 * p * gas * (1 - 0.6 * thin); eu.uTime.value = t; eu.uDiam.value = 1 - thin;
  V.big.visible = n > 0; const k = n / (V === BOOSTER ? 33 : 6); bu.uLen.value = lerpN(55, 2600, Math.pow(thin, 1.4)) * (0.5 + 0.5 * k); bu.uSpread.value = lerpN(0.35, 110, Math.pow(thin, 1.8)); bu.uPow.value = (0.35 + 0.25 * k) * gas * lerpN(1, 0.22, thin); bu.uTime.value = t; bu.uDiam.value = 0; }
// a bright point at each burning vehicle so you can find it when it is a speck: about as bright as the real plume looks from the ground
function glint(color) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW_TEX, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: false })); s.scale.setScalar(0.03); s.visible = false; s.renderOrder = 5; PADG.add(s); return s; }
const GLOW_TEX = texOf((g, w, h) => { const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.2, "rgba(255,230,190,0.8)"); r.addColorStop(0.5, "rgba(255,150,80,0.2)"); r.addColorStop(1, "rgba(255,120,60,0)"); g.fillStyle = r; g.fillRect(0, 0, w, h); }, 128, 128);
BOOSTER.glint = glint(0xffd8b0); SHIP.glint = glint(0xffd8b0);
// the glow of the air ahead of the ship's heat shield on its way back from orbit, and the streak it leaves
const PLASMA = glint(0xff9a7a);
const TRAIL = (() => { const n = 240, pos = new Float32Array(n * 3), col = new Float32Array(n * 4), g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 4));
  const l = new THREE.Line(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })); l.frustumCulled = false; l.visible = false; PADG.add(l); return { l, n, pos, col, hist: [] }; })();
// the light of the flames on the tower, the mount and the steam
const FLARE = new THREE.PointLight(0xffa060, 0, 0, 2); PADG.add(FLARE);

// ---------- steam, dust and vapour: soft billboards (each a camera-facing square with a cloudy texture) ----------
const PUFF_N = 420, PUFF_TEX = texOf((g, w, h) => { const img = g.createImageData(w, h), rnd = mulberry(7); const blobs = Array.from({ length: 22 }, () => [w * (0.25 + rnd() * 0.5), h * (0.25 + rnd() * 0.5), w * (0.1 + rnd() * 0.18)]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let a = 0; for (const [bx, by, br] of blobs) a += Math.max(0, 1 - Math.hypot(x - bx, y - by) / br); const r = Math.hypot(x - w / 2, y - h / 2) / (w / 2); a = Math.min(1, a * 0.7) * Math.max(0, 1 - r * r);
    const i = (y * w + x) * 4, sh = 205 + 50 * (1 - y / h); img.data[i] = sh; img.data[i + 1] = sh; img.data[i + 2] = sh + 4; img.data[i + 3] = a * 255; } g.putImageData(img, 0, 0); }, 128, 128);
const PUFFS = (() => { const geo = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); geo.index = q.index; geo.setAttribute("position", q.attributes.position); geo.setAttribute("uv", q.attributes.uv);
  const iPos = new THREE.InstancedBufferAttribute(new Float32Array(PUFF_N * 3), 3), iSz = new THREE.InstancedBufferAttribute(new Float32Array(PUFF_N * 3), 3), iTint = new THREE.InstancedBufferAttribute(new Float32Array(PUFF_N * 3), 3);
  for (const a of [iPos, iSz, iTint]) a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute("iPos", iPos); geo.setAttribute("iSz", iSz); geo.setAttribute("iTint", iTint); geo.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({ uniforms: { map: { value: PUFF_TEX } }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 iPos, iTint; attribute vec3 iSz; varying vec2 vUv; varying float vA; varying vec3 vT;
      void main() { vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), U = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 c = (modelMatrix * vec4(iPos, 1.0)).xyz; float rot = iSz.z; vec2 p = mat2(cos(rot), sin(rot), -sin(rot), cos(rot)) * position.xy;
        vec3 wp = c + (R * p.x + U * p.y) * iSz.x; vec4 mv = viewMatrix * vec4(wp, 1.0); float d = -mv.z;
        vUv = uv; vT = iTint; vA = iSz.y * smoothstep(iSz.x * 0.25 + 2.0, iSz.x * 0.6 + 8.0, d); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying float vA; varying vec3 vT; void main() { vec4 t = texture2D(map, vUv); float a = t.a * vA; if (a < 0.004) discard; gl_FragColor = vec4(t.rgb * vT, a); }` });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 3; PADG.add(mesh); return { list: [], iPos, iSz, iTint, geo, mesh }; })();
// a puff: where, how fast, how big and how fast it grows, how long it lasts, its whiteness, how fast the air slows it
function puff(x, y, z, vx, vy, vz, size, grow, life, alpha, shade = 1, drag = 0.3, rise = 0) { if (PUFFS.list.length >= PUFF_N) PUFFS.list.shift(); PUFFS.list.push({ x, y, z, vx, vy, vz, size, grow, life, age: 0, alpha, shade, drag, rise, rot: Math.random() * TAU }); }
const WIND = V3(3.5, 0, 1.2);
function puffsStep(dt, glow) { const L = PUFFS.list; for (let i = L.length - 1; i >= 0; i--) { const p = L[i]; p.age += dt; if (p.age > p.life) { L.splice(i, 1); continue; }
    const k = Math.exp(-p.drag * dt); p.vx = WIND.x + (p.vx - WIND.x) * k; p.vz = WIND.z + (p.vz - WIND.z) * k; p.vy = p.rise + (p.vy - p.rise) * k;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < p.size * 0.3) { p.y = p.size * 0.3; p.vy = Math.abs(p.vy) * 0.2; } p.size += p.grow * dt * Math.exp(-p.age / (p.life * 0.5)); }
  const n = L.length; for (let i = 0; i < n; i++) { const p = L[i], f = Math.min(1, p.age / 1.2) * (1 - sstep(p.life * 0.55, p.life, p.age));
    PUFFS.iPos.setXYZ(i, p.x, p.y, p.z); PUFFS.iSz.setXYZ(i, p.size, p.alpha * f, p.rot);
    // lit orange from below by the flames when they are near
    let gr = 0, gg = 0, gb = 0; if (glow.on) { const d = Math.hypot(p.x - glow.x, p.y - glow.y, p.z - glow.z), w = glow.k * Math.exp(-d / 70); gr = 0.9 * w; gg = 0.45 * w; gb = 0.15 * w; }
    PUFFS.iTint.setXYZ(i, p.shade + gr, p.shade + gg, p.shade * 1.02 + gb); }
  PUFFS.geo.instanceCount = n; PUFFS.iPos.needsUpdate = PUFFS.iSz.needsUpdate = PUFFS.iTint.needsUpdate = true; }

// ---------- the mission clock: MT seconds from liftoff (negative in the countdown) ----------
let MT = -60, SPEED = 1, RUNNING = false;
const DEG = Math.PI / 180;
// the booster's attitude: nose along its flight on the way up; flipped nose-back for the boostback; then engines-first for the fall
function boosterPitch(t, s) { if (t < T_SEP) return s.pitch; const p0 = sample(TRJ.stack, T_SEP - 0.01).pitch, pbb = -80 * DEG;
  if (t < BOOST.flip[1]) return lerpN(p0, pbb, sstep(T_SEP, BOOST.flip[1], t));
  if (t < BOOST.back[1]) return pbb;
  const fall = s.vh < 0 ? clampN(Math.atan2(-s.vx, -s.vh), -30 * DEG, 30 * DEG) : 0;
  return lerpN(pbb, fall, sstep(BOOST.back[1], BOOST.back[1] + 35, t)) * (1 - sstep(BOOST.lb - 2, BOOST.lb + 6, t)); }
// the state of everything at time t
const ST = { b: { x: 0, h: OLM_TOP, c: 0, p: 0, n: 0, show: true, roll: 0, v: 0 }, s: { x: 0, h: OLM_TOP + BOOSTER_L, c: 0, p: 0, n: 0, show: true, roll: 0, v: 0 }, hc: 120, open: 1, qd: 0, phase: "" };
function stateAt(t) { const B = ST.b, S = ST.s; B.show = S.show = true; B.roll = S.roll = 0;
  // the booster
  if (t < T_SEP) { const s = sample(TRJ.stack, Math.max(0, t)); Object.assign(B, { x: s.x, h: s.h, c: 0, p: s.pitch, v: t > 0 ? Math.hypot(s.vx, s.vh) : 0, vh: s.vh });
    B.n = t < -3 ? 0 : t < 0 ? Math.round(33 * sstep(-3, -0.9, t)) : t < T_MECO ? 33 : 3; }
  else if (t < BOOST.catchT) { const s = sample(TRJ.booster, t) || TRJ.booster[TRJ.booster.length - 1]; Object.assign(B, { x: s.x, h: s.h, c: 0, p: boosterPitch(t, s), n: Math.round(s.burn), v: Math.hypot(s.vx, s.vh), vh: s.vh }); }
  else { const hc = t < BOOST.catchT + 50 ? CATCH_B : lerpN(CATCH_B, REST_B, sstep(BOOST.catchT + 50, BOOST.catchT + 110, t)); Object.assign(B, { x: 0, h: hc - PIN_B, c: 0, p: 0, n: 0, v: 0, vh: 0 }); if (t > SR0 - 30) B.show = false; }
  // the ship: on top of the booster until it separates; then on to orbit; then, much later, home
  if (t < T_SEP) { Object.assign(S, { x: B.x + Math.sin(B.p) * BOOSTER_L, h: B.h + Math.cos(B.p) * BOOSTER_L, c: 0, p: B.p, v: B.v, vh: B.vh }); S.n = t > T_SEP - 1.6 ? 6 : 0; }
  else if (t < SR0) { const s = sample(TRJ.ship, t); if (!s) { S.show = false; S.n = 0; } else Object.assign(S, { x: s.x, h: s.h, c: 0, p: Math.atan2(s.vx, s.vh), n: s.burn, v: Math.hypot(s.vx, s.vh), vh: s.vh }); }
  else { const s = sample(RET, t); if (!s) { Object.assign(S, { x: 0, h: CATCH_S - PIN_S, c: 0, p: 0, n: 0, v: 0, vh: 0 }); S.roll = Math.PI / 2; }
    else { const flop = lerpN(30 * DEG, 90 * DEG, sstep(SR0 + 300, SR0 + 420, t)); Object.assign(S, { x: s.x, h: s.h, c: s.c, p: flop * (1 - s.flip), n: Math.round(s.burn), v: Math.hypot(s.vx, s.vh, s.vc), vh: s.vh }); S.roll = s.flip * Math.PI / 2; } }
  // the tower: arms parked high and open for launch; down to the catch height as the booster returns; closing round it at the last moment
  if (t < SR0 - 30) { ST.hc = t < 120 ? 120 : t < BOOST.catchT ? lerpN(120, CATCH_B, sstep(150, 230, t)) : B.h + PIN_B; ST.open = t < BOOST.catchT - 7 ? 1 : 1 - sstep(BOOST.catchT - 7, BOOST.catchT - 1.2, t); }
  else { ST.hc = CATCH_S; ST.open = 1 - sstep(RET.catchT - 7, RET.catchT - 1.2, t); }
  ST.qd = t < SR0 - 30 ? sstep(-42, -30, t) : 1;
  ST.phase = t < -3 ? "countdown" : t < 0 ? "ignition" : t < T_MECO ? "ascent" : t < BOOST.catchT ? "return" : t < SR0 - 30 ? "after" : t < RET.catchT ? "shipreturn" : "done";
  return ST; }

// ---------- what happens, and what it means ----------
const EVENTS = [
  [-60, "T−1:00", "One minute to launch. Starship stands fully loaded: about 5,000 tonnes, most of it liquid oxygen and liquid methane, the heaviest and most powerful rocket ever flown. The white frost shows where the super-cold propellant is inside the steel; the white vapour is propellant boiling off and venting."],
  [-42, "QD arm", "The ship's quick-disconnect arm, which filled the ship and held its lines, swings back to the tower."],
  [-20, "T−20 s", "Twenty seconds. The chopsticks are parked high and wide open, out of the way of the rocket."],
  [-4, "Deluge", "The deluge: the steel plate under the launch mount sprays water up into where the exhaust will hit, to soak up heat and noise."],
  [-3, "Ignition", "Raptor ignition: all 33 engines light in quick sequence, over about two seconds. Clamps hold the rocket down until all of them are running."],
  [0, "Liftoff", "Liftoff! About 7,500 tonnes of thrust, roughly twice the Saturn V's. It rises slowly at first and takes about 8 seconds to clear the 146 m tower. (Here you are about 30 m away. Nobody really could be: the sound alone would be deadly. Spectators stand about 5-6 km back.)"],
  [12, "Clear", "Clear of the tower. The clouds are mostly steam from the deluge water, with dust thrown out across the pad."],
  [32, "Crackle", "Listen to the crackle: shock waves in the supersonic exhaust. At a distance it sounds like tearing canvas."],
  [58, "Max Q", "Max Q: about 1 minute in, 8 km up and passing the speed of sound: the moment of greatest air pressure on the rocket."],
  [T_MECO, "MECO", "Main engine cutoff: about 65 km up at about 5,500 km/h. 30 of the booster's engines shut down; the 3 middle ones keep running."],
  [T_SEP - 1.6, "Hot staging", "Hot staging: the ship lights its six engines while still sitting on the booster. Their flame blasts out through the vented ring on top of the booster, then the two separate."],
  [BOOST.flip[1], "Boostback", "Boostback: Super Heavy has flipped round and relit 13 engines to cancel its speed away from you and send itself back towards the tower."],
  [BOOST.back[1] + 10, "Coast", "The booster coasts up to about 100 km, then falls back, engines first, steering with its four grid fins. The ship carries on towards orbit."],
  [BOOST.lb - 50, "Falling", "Super Heavy is falling back at up to 4 times the speed of sound. Its sonic booms will reach you before long."],
  [BOOST.lb, "Landing burn", "Landing burn: 13 engines relight about 4 km up, then all but the middle 3 shut down. Each stage is heard a few seconds after you see it, the time sound takes to get to you."],
  [BOOST.catchT - 7, "Arms close", "The chopsticks close..."],
  [BOOST.catchT, "Caught!", "Caught! The booster's two pins come to rest on the arms, which give a little to soak up the weight. The tower's catch saves the legs and the weight that landing on the ground would need, and the booster can fly again."],
  [T_SECO, "Ship SECO", "Far downrange and now just at your horizon, about 185 km up, the ship shuts off its engines at about 26,000 km/h."],
  [BOOST.catchT + 50, "Lowered", "The chopsticks lower the booster back onto the launch mount it left 8 minutes ago."],
  [SR0 - 30, "Ship return", "About an hour and a half later, after going round the Earth once. (Meanwhile the booster has been lifted off and taken away.) The arms wait for the ship. Catching the ship works just like catching the booster."],
  [SR0, "Entry", "Entry: the ship is about 86 km up and 1,250 km away, below your horizon behind you, coming in at 7 km/s. The air ahead of its heat shield glows at about 1,400 °C."],
  [SR0 + 120, "In sight", "There it is: low in the sky behind you, a glowing streak, still flying at more than 15,000 km/h."],
  [SR0 + 335, "Overhead", "Slowing past 2,000 km/h about 34 km up, almost over the pad. Its sonic booms are on their way."],
  [SR0 + 420, "Belly flop", "The belly flop: falling belly-first like a skydiver at about 600 km/h, steering with its four flaps."],
  [SR0 + 495, "Flip", "The flip: 600 m up, it swings upright, lights its three sea-level engines and slows hard..."],
  [RET.catchT, "Caught!", "Caught! The ship's pins rest on the arms, 52 m of steel held 59 m up. Both stages are home, ready to fly again."]];
EVENTS.sort((a, b) => a[0] - b[0]);
let evNext = 0;
function resetEvents() { evNext = EVENTS.findIndex(e => e[0] > MT); if (evNext < 0) evNext = EVENTS.length; }

// ---------- steam, vapour and dust, made as time passes ----------
let spawnAcc = {};
function rate(key, perSec, dt) { spawnAcc[key] = (spawnAcc[key] || 0) + perSec * dt; const n = Math.floor(spawnAcc[key]); spawnAcc[key] -= n; return n; }
function spawn(t, dt) { const r = () => Math.random();
  // venting: cold vapour from the vents near the tops of the tanks, sinking as it drifts
  if (t < -3) { for (let i = rate("vent", 4, dt); i--;) { const top = r() < 0.5, a = r() * TAU, y = top ? OLM_TOP + 64 : OLM_TOP + BOOSTER_L + 33; puff(Math.cos(a) * 4.8, y, Math.sin(a) * 4.8, Math.cos(a) * 3, 0.5, Math.sin(a) * 3, 2.5, 2.2, 9, 0.5, 1.0, 0.4, -1.2); }
    for (let i = rate("qdv", 2, dt); i--;) puff(-8.5 + r() * 2, OLM_TOP + 4, r() * 3 - 1.5, r() * 2, -0.5, r() * 2 - 1, 2, 2, 7, 0.4, 1, 0.4, -1); }
  // the deluge
  if (t > -4 && t < 10) for (let i = rate("del", 40, dt); i--;) { const a = r() * TAU, rr = 6 + r() * 6; puff(Math.cos(a) * rr, 1, Math.sin(a) * rr, Math.cos(a) * 3, 14 + r() * 14, Math.sin(a) * 3, 1.6, 3, 2.5, 0.55, 1.05, 0.5, -6); }
  // ignition and liftoff: the exhaust hits the deflector and throws steam and dust out across the pad
  const k = sstep(-3, -1, t) * (1 - sstep(8, 20, t)); if (k > 0) for (let i = rate("steam", 26 * k, dt); i--;) { const a = r() * TAU, rr = 7 + r() * 6, sp = 30 + r() * 40, dust = r() < 0.3;
    puff(Math.cos(a) * rr, 3 + r() * 5, Math.sin(a) * rr, Math.cos(a) * sp, 4 + r() * 8, Math.sin(a) * sp, 11 + r() * 7, 9 + r() * 7, 50 + r() * 35, dust ? 0.55 : 0.7, dust ? 0.74 : 0.97, 0.2, dust ? 0.4 : 2.2); }
  // the landing burns kick up spray and dust from the pad
  for (const [V, key] of [[ST.b, "lb"], [ST.s, "ls"]]) if (V.show && V.n > 0 && V.h < 160 && Math.hypot(V.x, V.c) < 200) for (let i = rate(key, 14 * (1 - V.h / 160), dt); i--;) { const a = r() * TAU, sp = 12 + r() * 18;
    puff(Math.cos(a) * 6, 2, Math.sin(a) * 6, Math.cos(a) * sp, 2 + r() * 3, Math.sin(a) * sp, 5, 4, 18 + r() * 10, 0.45, 0.9, 0.3, 1); } }

// ---------- sound: synthesised; each source heard where it was when the sound left it (sound takes 3 s to cross a kilometre) ----------
const SND = (() => { let ctx = null, master, src = {}, pad = {}, boomBuf, clankBuf, booms = [];
  const noise = (len, kind) => { const b = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate), d = b.getChannelData(0); let last = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (kind === "brown") { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else if (kind === "crackle") { d[i] = 0; } else d[i] = w; }
    if (kind === "crackle") { for (let n = 0; n < len * 260; n++) { const at = Math.floor(Math.random() * d.length), amp = Math.pow(Math.random(), 3) * (Math.random() < 0.5 ? -1 : 1), L = Math.floor(ctx.sampleRate * (0.001 + Math.random() * 0.004)); for (let j = 0; j < L && at + j < d.length; j++) d[at + j] += amp * Math.exp(-j / (L * 0.3)) * (Math.random() * 2 - 1); } }
    return b; };
  const loop = (buf) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s; };
  const panner = () => { const p = ctx.createPanner(); p.panningModel = IS_HEADSET ? "equalpower" : "HRTF"; p.distanceModel = "linear"; p.rolloffFactor = 0; p.connect(master); return p; };
  function chain(nb, nw, nc) { const out = ctx.createGain(); out.gain.value = 0; const air = ctx.createBiquadFilter(); air.type = "lowpass"; air.frequency.value = 8000; const p = panner(); air.connect(out); out.connect(p);
    const r = ctx.createBiquadFilter(); r.type = "lowpass"; r.frequency.value = 160; loop(nb).connect(r); const gr = ctx.createGain(); gr.gain.value = 1.4; r.connect(gr); gr.connect(air);
    const m = ctx.createBiquadFilter(); m.type = "bandpass"; m.frequency.value = 450; m.Q.value = 0.6; loop(nw).connect(m); const gm = ctx.createGain(); gm.gain.value = 0.55; m.connect(gm); gm.connect(air);
    const c = ctx.createBiquadFilter(); c.type = "highpass"; c.frequency.value = 600; loop(nc).connect(c); const gc = ctx.createGain(); gc.gain.value = 0.9; c.connect(gc); gc.connect(air); return { out, air, p, gc }; }
  function init() { if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; } ctx = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 6; master = ctx.createGain(); master.gain.value = 0.8; master.connect(comp); comp.connect(ctx.destination);
    const nb = noise(4, "brown"), nw = noise(3, "white"), nc = noise(4, "crackle"); src.b = chain(nb, nw, nc); src.s = chain(nb, nw, nc);
    // at the pad: the rush of the deluge water, the hiss of venting
    pad.p = panner(); for (const [k, type, f] of [["del", "bandpass", 1400], ["vent", "highpass", 3500]]) { const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; const g = ctx.createGain(); g.gain.value = 0; loop(nw).connect(fl); fl.connect(g); g.connect(pad.p); pad[k] = g; }
    // a sonic boom: two N-waves (the pressure jumps up, falls through zero, and jumps back), one from the nose and one from the tail
    boomBuf = ctx.createBuffer(1, ctx.sampleRate * 1.2, ctx.sampleRate); { const d = boomBuf.getChannelData(0), sr = ctx.sampleRate; for (const [t0, a] of [[0.02, 1], [0.2, 0.85], [0.52, 0.5]]) { const L = Math.floor(sr * 0.13), s0 = Math.floor(t0 * sr); for (let j = 0; j < L; j++) d[s0 + j] += a * (1 - 2 * j / L); }
      for (let i = 1; i < d.length; i++) d[i] = d[i] * 0.35 + d[i - 1] * 0.65; for (let i = 0; i < d.length; i++) d[i] += (Math.random() * 2 - 1) * 0.04 * Math.exp(-i / (sr * 0.4)); }
    // the clank of the arms taking the weight
    clankBuf = ctx.createBuffer(1, ctx.sampleRate * 2.5, ctx.sampleRate); { const d = clankBuf.getChannelData(0), sr = ctx.sampleRate; for (const f of [97, 151, 233, 410, 677, 1130]) for (let i = 0; i < d.length; i++) d[i] += Math.sin(TAU * f * i / sr) * Math.exp(-i / (sr * (0.9 - f / 1600))) * 0.16; for (let i = 0; i < sr * 0.02; i++) d[i] += (Math.random() * 2 - 1) * 0.6; } }
  function oneShot(buf, gain, pos, lp = 20000) { if (!ctx) return; const s = ctx.createBufferSource(); s.buffer = buf; const g = ctx.createGain(); g.gain.value = gain; const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = lp; const p = panner(); p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; s.connect(f); f.connect(g); g.connect(p); s.start(); }
  // the pad frame position of a vehicle at time t, as heard: find when the sound now arriving left it
  const P = V3(), Q = V3();
  function heard(key, t, ear) { let tau = t; for (let k = 0; k < 5; k++) { stateAt(tau); const V = ST[key]; padPos(V, P); const d = P.distanceTo(ear); tau = t - d / 340; } stateAt(tau); const V = ST[key]; padPos(V, P); return { V: { ...V }, d: P.distanceTo(ear), pos: PADG.localToWorld(P.clone()) }; }
  function step(t, ear, earWorld, cam) { if (!ctx) return; const now = ctx.currentTime, L = ctx.listener, f = V3(0, 0, -1).applyQuaternion(cam.quaternion), u = V3(0, 1, 0).applyQuaternion(cam.quaternion);
    if (L.positionX) { L.positionX.value = earWorld.x; L.positionY.value = earWorld.y; L.positionZ.value = earWorld.z; L.forwardX.value = f.x; L.forwardY.value = f.y; L.forwardZ.value = f.z; L.upX.value = u.x; L.upY.value = u.y; L.upZ.value = u.z; } else { L.setPosition(earWorld.x, earWorld.y, earWorld.z); L.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); }
    let loud = 0; for (const key of ["b", "s"]) { const h = heard(key, t, ear), S = src[key], V = h.V, strength = V.show ? (key === "b" ? V.n / 33 : V.n / 6 * 0.45) : 0, g = strength * Math.min(1, Math.pow(110 / Math.max(1, h.d), 0.8));
      S.out.gain.setTargetAtTime(RUNNING && SPEED <= 5 ? g : 0, now, 0.08); S.air.frequency.setTargetAtTime(17000 * Math.exp(-h.d / 2600) + 160, now, 0.1); S.gc.gain.setTargetAtTime(0.5 + 0.8 * sstep(200, 3000, h.d), now, 0.2);
      S.p.positionX.value = h.pos.x; S.p.positionY.value = h.pos.y; S.p.positionZ.value = h.pos.z; loud = Math.max(loud, g); }
    stateAt(t);
    // the pad sounds come from the deflector; the venting from the tanks
    const pw = PADG.localToWorld(V3(0, 4, 0)), dp = pw.distanceTo(earWorld), near = Math.min(1, 60 / Math.max(10, dp)); pad.p.positionX.value = pw.x; pad.p.positionY.value = pw.y; pad.p.positionZ.value = pw.z;
    pad.del.gain.setTargetAtTime(RUNNING && t > -4 && t < 10 ? 0.35 * near : 0, now, 0.3); pad.vent.gain.setTargetAtTime(RUNNING && t < -3 ? 0.07 * near : 0, now, 0.4);
    return loud; }
  return { init, step, oneShot, get ctx() { return ctx; }, get boomBuf() { return boomBuf; }, get clankBuf() { return clankBuf; } }; })();
// the vehicle's position in the pad frame: downrange is -z, across is +x; Earth's curvature drops far things below the horizon
function padPos(V, out) { const d2 = V.x * V.x + V.c * V.c; return out.set(V.c, V.h - d2 / (2 * EARTH_R), -V.x); }
// the sonic booms: each heard once, when the shock that left the falling vehicle reaches you
const BOOMS = (() => { const list = []; const find = (tab, h0) => { for (let i = 1; i < tab.length; i++) if (tab[i].vh < 0 && tab[i - 1].h >= h0 && tab[i].h < h0) return tab[i]; return null; };
  const b = find(TRJ.booster, 15000), s = find(RET, 30000); if (b) list.push({ t: b.t, x: b.x, h: b.h, c: 0, who: "Super Heavy", at: "15 km" }); if (s) list.push({ t: s.t, x: s.x, h: s.h, c: s.c, who: "the ship", at: "30 km" }); return list; })();

// ---------- placing the pad: SPOT metres in front of you, the flight heading off 35° to the right of your view, the tower to the left ----------
let HEADING = V3(0, 0, -1);
function placePad() { const eye = renderer.xr.isPresenting ? camera.getWorldPosition(V3()) : V3(0, 1.6, 0), d = HEADING.clone().setY(0).normalize();
  PADG.position.set(eye.x + d.x * SPOT, -PADH, eye.z + d.z * SPOT); shapeGround(V3(eye.x, 0, eye.z), d); PADG.rotation.y = Math.atan2(-d.x, -d.z) - 35 * DEG;
  SUN.target.position.copy(PADG.position).add(V3(-10, 0, 0)); SUN.position.copy(SUN.target.position).addScaledVector(SUN_DIR, 350); placeScreen(); }
// pointing at the lawn (mixed reality: the headset finds your real ground; otherwise the flat lawn DROP below)
const MARK = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.4, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.85, depthTest: false })); MARK.renderOrder = 70; MARK.visible = false; scene.add(MARK);
let aiming = false, aimP = null, aimGround; const HITS = {}; let XR_REF = null;

// ---------- the tracking camera: a long lens from where you stand, like the launch broadcasts; a screen beside you in the headset, an inset on a screen ----------
const TRACK = { on: true, cam: new THREE.PerspectiveCamera(10, 16 / 9, 1, 20000), rt: new THREE.WebGLRenderTarget(768, 432, { samples: 2 }), target: "auto", who: null };
TRACK.rt.texture.colorSpace = THREE.SRGBColorSpace;
const SCREEN = new THREE.Group(); scene.add(SCREEN);
// no backdrop: the close-up floats over your real sky, inside a thin frame
{ const fm = new THREE.MeshBasicMaterial({ color: 0x1a2430 }); for (const [w, h, x, y] of [[3.3, 0.05, 0, 0.925], [3.3, 0.05, 0, -0.925], [0.05, 1.9, -1.625, 0], [0.05, 1.9, 1.625, 0]]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), fm); b.position.set(x, y, 0); SCREEN.add(b); }
  const img = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.8), new THREE.MeshBasicMaterial({ map: TRACK.rt.texture, toneMapped: false, transparent: true, premultipliedAlpha: true, depthWrite: false })); SCREEN.add(img); SCREEN.userData.img = img;
  const c = document.createElement("canvas"); c.width = 1024; c.height = 96; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const lab = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 0.31), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false })); lab.position.y = 1.17; SCREEN.add(lab); SCREEN.userData.lab = { c, t }; }
SCREEN.visible = false;
function placeScreen() { const eye = renderer.xr.isPresenting ? camera.getWorldPosition(V3()) : V3(0, 1.6, 0), d = HEADING.clone().setY(0).normalize().applyAxisAngle(UP, 48 * DEG);
  SCREEN.position.copy(eye).addScaledVector(d, 5.5); SCREEN.position.y = eye.y + 0.9; SCREEN.lookAt(eye.x, SCREEN.position.y - 0.4, eye.z); }
function trackWho() { if (TRACK.target === "booster") return ST.b.show ? "b" : "s"; if (TRACK.target === "ship") return ST.s.show ? "s" : "b";
  if (MT < T_SEP) return "stack"; if (MT < SR0 - 30) return ST.b.show && MT < BOOST.catchT + 120 ? "b" : "s"; return "s"; }
const _tp = V3(), _ta = V3();
function aimTrack(eye) { const who = trackWho(); TRACK.who = who; const V = who === "s" ? SHIP : BOOSTER, st = who === "s" ? ST.s : ST.b, len = who === "stack" ? 123 : who === "s" ? SHIP_L : BOOSTER_L;
  if (who !== "stack" && !st.show) return false;
  // aim at the middle of the vehicle (the stack: halfway up), in the scaled stand-in position when it is far away
  _ta.set(0, len / 2, 0); V.outer.localToWorld(_tp.copy(_ta)); TRACK.cam.position.copy(eye); TRACK.cam.lookAt(_tp);
  padPos(st, _ta); const dTrue = PADG.localToWorld(_ta.clone()).distanceTo(eye), span = len * 1.4 + (st.n > 0 ? clampN(st.h / 40, 0, 2500) : 0);
  TRACK.cam.fov = clampN(2 * Math.atan(span / 2 / Math.max(1, dTrue)) / DEG, 0.05, 50); TRACK.cam.updateProjectionMatrix(); return true; }
function drawScreenLabel() { const { c, t } = SCREEN.userData.lab, g = c.getContext("2d"); g.clearRect(0, 0, 1024, 96); g.fillStyle = "rgba(10,14,20,.9)"; g.fillRect(0, 0, 1024, 96);
  g.fillStyle = "#ffe9a8"; g.font = "700 44px -apple-system,Helvetica,sans-serif"; g.fillText(clockText(), 20, 64); g.fillStyle = "#e6f3f9"; g.font = "600 34px -apple-system,Helvetica,sans-serif";
  const who = TRACK.who === "stack" ? "Starship + Super Heavy" : TRACK.who === "s" ? "Ship" : "Super Heavy", st = TRACK.who === "s" ? ST.s : ST.b; g.fillText(`${who}  ${Math.round(st.v * 3.6).toLocaleString()} km/h  ${(Math.max(0, st.h - (TRACK.who === "s" ? 0 : 0)) / 1000).toFixed(st.h < 10000 ? 2 : 0)} km`, 270, 62); t.needsUpdate = true; }
function renderTrack(eye) { if (!TRACK.on || !aimTrack(eye)) { SCREEN.userData.img.visible = false; return false; } SCREEN.userData.img.visible = true;
  const hide = [BOOSTER.glint, SHIP.glint, PLASMA, SCREEN, MARK, TOAST.m, PANEL.me]; const was = hide.map(o => o.visible); hide.forEach(o => o.visible = false);
  if (renderer.xr.isPresenting) { const xr = renderer.xr.enabled; renderer.xr.enabled = false; const prevRT = renderer.getRenderTarget(); renderer.setRenderTarget(TRACK.rt); renderer.setClearColor(arMode ? 0x000000 : 0x8fb0d4, arMode ? 0 : 1); renderer.clear(); renderer.render(scene, TRACK.cam); renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(prevRT); renderer.xr.enabled = xr; }
  else { const w = Math.round(Math.min(innerWidth * 0.34, 520)), h = Math.round(w * 9 / 16), x = innerWidth - w - 14, y = 14; renderer.setScissorTest(true); renderer.setScissor(x, y, w, h); renderer.setViewport(x, y, w, h); TRACK.cam.aspect = w / h; TRACK.cam.updateProjectionMatrix();
    renderer.autoClear = true; renderer.setClearColor(0x9cb8d8, 1); renderer.render(scene, TRACK.cam); renderer.setClearColor(0x000000, 0); renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); TRACK.cam.aspect = 16 / 9; }
  hide.forEach((o, i) => o.visible = was[i]); return true; }

// ---------- messages, the screen display and the wrist panel ----------
const MSG = document.createElement("div"); MSG.style.cssText = "position:fixed;left:50%;bottom:64px;transform:translateX(-50%);z-index:2;background:rgba(10,24,36,.9);color:#e6f3f9;font:15px/1.45 -apple-system,Helvetica,sans-serif;padding:10px 14px;border-radius:10px;display:none;max-width:min(760px,80vw)"; document.body.appendChild(MSG); let msgT = 0;
const TOAST = (() => { const c = document.createElement("canvas"); c.width = 1024; c.height = 220; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.193), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, toneMapped: false })); m.position.set(0, -0.3, -1.1); m.renderOrder = 999; m.visible = false; camera.add(m); return { c, t, m }; })();
function wrapText(g, text, x, y, maxW, lh, maxY) { let line = ""; for (const w of text.split(" ")) { if (g.measureText(line + w).width > maxW) { g.fillText(line, x, y); line = ""; y += lh; if (y > maxY) return y; } line += w + " "; } g.fillText(line, x, y); return y; }
let lastMsg = "";
function say(text, s = 9) { lastMsg = text; MSG.textContent = text; MSG.style.display = "block"; msgT = s; const g = TOAST.c.getContext("2d"); g.clearRect(0, 0, 1024, 220); g.fillStyle = "rgba(10,24,36,0.9)"; g.beginPath(); g.roundRect(0, 0, 1024, 220, 28); g.fill(); g.fillStyle = "#e6f3f9"; g.font = "500 30px -apple-system, Helvetica, sans-serif"; wrapText(g, text, 30, 48, 964, 37, 210); TOAST.t.needsUpdate = true; TOAST.m.visible = renderer.xr.isPresenting; panelKey = ""; }
const clockText = () => { const a = Math.abs(MT), h = Math.floor(a / 3600), m = Math.floor(a % 3600 / 60), s = Math.floor(a % 60); return `T${MT < 0 ? "−" : "+"}${h ? h + ":" + String(m).padStart(2, "0") : m}:${String(s).padStart(2, "0")}`; };
const telem = (V) => V.show ? `${Math.round(V.v * 3.6).toLocaleString()} km/h · ${V.h < 10000 ? (V.h / 1000).toFixed(2) : Math.round(V.h / 1000)} km` : "—";
const SKIPS = [["Countdown", -62], ["Ignition", -12], ["Staging", 150], ["Booster return", () => BOOST.lb - 75], ["Ship return", () => SR0 - 31]];
const SPEEDS = [1, 2, 5, 10, 20];
{ const st = document.createElement("style"); st.textContent = `#lhud{position:fixed;left:14px;top:12px;z-index:2;background:rgba(10,30,45,.78);color:#e6f3f9;padding:10px 14px;border-radius:10px;font:13.5px/1.5 -apple-system,Helvetica,sans-serif;min-width:300px;display:none}
  #lhud .clk{font:700 30px ui-monospace,Menlo,monospace;color:#ffe9a8} #lhud b{color:#a9d6ea;font-weight:600}
  #lbar{position:fixed;left:0;right:0;bottom:0;z-index:2;background:rgba(10,24,36,.9);padding:7px 10px;display:none;flex-wrap:wrap;gap:5px 12px;align-items:center;font:13px -apple-system,sans-serif;color:#9ab}
  #lbar button{font:600 13px -apple-system,sans-serif;padding:5px 9px;border:0;border-radius:7px;background:#243846;color:#e6f3f9;cursor:pointer} #lbar button.on{background:#2e6a5a}`; document.head.appendChild(st); }
const HUD = document.createElement("div"); HUD.id = "lhud"; document.body.appendChild(HUD); const BAR = document.createElement("div"); BAR.id = "lbar"; document.body.appendChild(BAR);
function buttons() { return [["go", RUNNING ? "Pause" : MT < -59 ? "Launch" : "Go on", true], ["restart", "Restart"], ...SPEEDS.map(s => ["sp" + s, s + "×", SPEED === s]), ...SKIPS.map((k, i) => ["sk" + i, k[0]]),
  ["track", TRACK.on ? "Tracking camera: on" : "Tracking camera: off", TRACK.on], ["tgt", "Track: " + TRACK.target], ["far", "Pad: " + (SPOT < 100 ? Math.round(SPOT / 0.3048) + " ft" : SPOT < 1000 ? SPOT + " m" : SPOT / 1000 + " km")], ["move", aiming ? "Pointing…" : "Move the pad"], ["drop", "Porch: " + DROP + " m"], ["padDn", "Pad ground ▼"], ["padUp", "Pad ground ▲ (" + PADH.toFixed(1) + " m below you)"], ["apron", SITE.userData.apron.visible ? "Concrete: on" : "Concrete: off", SITE.userData.apron.visible], ["follow", FOLLOW ? "Follow: on" : "Follow: off", FOLLOW], ["snd", MUTE ? "Sound: off" : "Sound: on", !MUTE]]; }
let FOLLOW = false, MUTE = false;
function press(id) { SND.init(); if (id === "go") { if (MT >= RET.catchT + 30) skipTo(-60); RUNNING = !RUNNING; if (RUNNING && MT <= -59.9) say("The countdown is running. Watch the white vapour venting, and the arm swinging back from the ship."); }
  else if (id === "restart") { skipTo(-60); RUNNING = false; say("Back to T−1:00. Press Launch."); }
  else if (id.startsWith("sp")) SPEED = +id.slice(2);
  else if (id.startsWith("sk")) { const k = SKIPS[+id.slice(2)]; skipTo(typeof k[1] === "function" ? k[1]() : k[1]); RUNNING = true; }
  else if (id === "track") TRACK.on = !TRACK.on; else if (id === "tgt") TRACK.target = { auto: "booster", booster: "ship", ship: "auto" }[TRACK.target];
  else if (id === "far") { SPOT = SPOTS[(SPOTS.indexOf(SPOT) + 1) % SPOTS.length] ?? 30; placePad(); say(`The launch mount is now ${SPOT < 100 ? SPOT + " m (" + Math.round(SPOT / 0.3048) + " ft)" : SPOT < 1000 ? SPOT + " m" : SPOT / 1000 + " km"} from you.${SPOT >= 5000 ? " That is about where spectators really stand." : ""}`, 5); }
  else if (id === "move") { aiming = !aiming; if (aiming) say("Point at the spot on your lawn where the launch mount should stand, and pull the trigger (or click it). The tower goes to its left.", 8); }
  else if (id === "drop") { const D = [0, 0.3, 0.5, 0.8, 1.2, 2]; setDrop(D[(D.indexOf(DROP) + 1) % D.length]); }
  else if (id === "padDn" || id === "padUp") { setPadH(PADH + (id === "padDn" ? 0.1 : -0.1)); say(`The ground at the pad is ${PADH.toFixed(1)} m below your feet. Lower the pad until the feet of the legs and the tower meet your real ground; the left stick up and down does it smoothly.`, 6); }
  else if (id === "apron") SITE.userData.apron.visible = !SITE.userData.apron.visible;
  else if (id === "follow") FOLLOW = !FOLLOW; else if (id === "snd") { MUTE = !MUTE; if (SND.ctx) MUTE ? SND.ctx.suspend() : SND.ctx.resume(); }
  panelKey = ""; drawBar(); }
function drawBar() { BAR.innerHTML = ""; for (const [id, lab, on] of buttons()) { const b = document.createElement("button"); b.textContent = lab; if (on) b.className = "on"; b.onclick = e => { e.stopPropagation(); press(id); }; BAR.appendChild(b); } }
function drawHUD() { const show = started && !renderer.xr.isPresenting; HUD.style.display = show ? "block" : "none"; BAR.style.display = show ? "flex" : "none"; if (!show) return;
  const ev = EVENTS[Math.max(0, evNext - 1)]; HUD.innerHTML = `<div class="clk">${clockText()}</div><b>Super Heavy</b> ${telem(ST.b)}<br><b>Starship</b> ${telem(ST.s)}<br><span style="color:#9ab">${RUNNING ? (SPEED > 1 ? SPEED + "× speed · " : "") + (ev && MT >= ev[0] ? ev[1] : "") : "paused"}</span>`; }
// the wrist panel on your left controller
const PANEL = (() => { const c = document.createElement("canvas"); c.width = 1024; c.height = 720; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const me = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26 * 720 / 1024), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthTest: false })); me.renderOrder = 60; me.visible = false; return { c, t, me }; })();
let PBTN = [], HOVER = null, panelKey = "";
function drawPanel() { const key = [Math.floor(MT), HOVER, RUNNING, SPEED, TRACK.on, TRACK.target, SPOT, DROP, aiming, FOLLOW, MUTE, lastMsg].join(); if (key === panelKey) return; panelKey = key;
  const g = PANEL.c.getContext("2d"); g.clearRect(0, 0, 1024, 720); g.fillStyle = "rgba(10,24,36,.92)"; g.beginPath(); g.roundRect(0, 0, 1024, 720, 22); g.fill();
  g.fillStyle = "#ffe9a8"; g.font = "700 50px ui-monospace,Menlo,monospace"; g.fillText(clockText(), 20, 58); g.fillStyle = "#e6f3f9"; g.font = "600 28px -apple-system,sans-serif"; g.fillText("Super Heavy " + telem(ST.b), 330, 36); g.fillText("Starship " + telem(ST.s), 330, 70);
  PBTN = []; buttons().forEach(([id, lab, on], i) => { const cols = 5, w = 194, h = 66, x = 12 + (i % cols) * 201, y = 92 + Math.floor(i / cols) * 74; PBTN.push({ id, x, y, w, h }); g.fillStyle = HOVER === id ? "#3e5a6e" : on ? "#2e6a5a" : "#203442"; g.beginPath(); g.roundRect(x, y, w, h, 10); g.fill(); g.fillStyle = "#fff"; g.font = "600 24px -apple-system,sans-serif"; wrapText(g, lab, x + 10, y + 28, w - 16, 26, y + h); });
  g.fillStyle = "#cfe0ea"; g.font = "24px -apple-system,sans-serif"; wrapText(g, lastMsg, 20, 420, 984, 30, 710); PANEL.t.needsUpdate = true; }

// ---------- jumping to a moment ----------
const DONE = { booms: new Set(), clankB: false, clankS: false };
function skipTo(t) { MT = t; PUFFS.list.length = 0; spawnAcc = {}; resetEvents(); TRAIL.hist.length = 0; const ear = PADG.worldToLocal(camera.getWorldPosition(V3()));
  DONE.booms = new Set(BOOMS.filter(b => MT >= b.t + padPos(b, V3()).distanceTo(ear) / 340).map(b => b.t)); DONE.clankB = MT > BOOST.catchT; DONE.clankS = MT > RET.catchT; DONE.autoSkip = MT > SR0 - 31; DONE.end = MT > RET.catchT + 30;
  // landing in the middle of the launch: the cloud is already there
  if (t > -3 && t < 60) { const n = Math.min(300, (Math.min(t, 15) + 3) * 22); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, age = Math.random() * Math.max(1, t + 3), rr = 12 + age * 9 * Math.exp(-age * 0.05); puff(Math.cos(a) * rr, 4 + age * 0.6, Math.sin(a) * rr, Math.cos(a) * 5, 1, Math.sin(a) * 5, 8 + age * 3.5, 2, 60, 0.6, 0.95, 0.22, 1.2); PUFFS.list[PUFFS.list.length - 1].age = Math.min(age, 20); } } }

// ---------- controls: screen ----------
const keys = {}; addEventListener("keydown", e => { keys[e.code] = true; if (!started) { begin(); return; } const m = { Space: "go", KeyR: "restart", KeyT: "track", KeyF: "follow", KeyM: "snd", KeyP: "move", KeyG: "far" }; if (m[e.code]) { e.preventDefault(); press(m[e.code]); }
  if (e.code === "BracketRight") press("sp" + SPEEDS[Math.min(SPEEDS.length - 1, SPEEDS.indexOf(SPEED) + 1)]); if (e.code === "BracketLeft") press("sp" + SPEEDS[Math.max(0, SPEEDS.indexOf(SPEED) - 1)]);
  if (/^Digit[1-5]$/.test(e.code)) press("sk" + (+e.code.slice(5) - 1)); }); addEventListener("keyup", e => keys[e.code] = false);
let drag = null; renderer.domElement.addEventListener("pointerdown", e => { SND.init(); drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; begin(); });
addEventListener("pointermove", e => { if (!drag) return; const k = camera.fov / 70; yaw -= (e.clientX - drag.x) * 0.004 * k; pitch = clampN(pitch - (e.clientY - drag.y) * 0.004 * k, -1.2, 1.55); drag.x = e.clientX; drag.y = e.clientY; if (Math.abs(e.clientX - drag.x0) + Math.abs(e.clientY - drag.y0) > 6) FOLLOW = false; });
addEventListener("pointerup", e => { if (drag && aiming && Math.abs(e.clientX - drag.x0) + Math.abs(e.clientY - drag.y0) < 5) { const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1), camera); const d = rc.ray.direction; if (d.y < -0.001) { const p = rc.ray.origin.clone().addScaledVector(d, (rc.ray.origin.y + PADH) / -d.y); setPadAt(p); } } drag = null; });
renderer.domElement.addEventListener("wheel", e => { if (renderer.xr.isPresenting) return; camera.fov = clampN(camera.fov * Math.exp(e.deltaY * 0.001), 3, 80); camera.updateProjectionMatrix(); e.preventDefault(); }, { passive: false });
function setPadAt(p, groundY) { const eye = renderer.xr.isPresenting ? camera.getWorldPosition(V3()) : V3(0, 1.6, 0), d = V3(p.x - eye.x, 0, p.z - eye.z); SPOT = Math.round(clampN(d.length(), 12, 5000)); HEADING = d.normalize(); if (groundY !== undefined) PADH = Math.round(clampN(-groundY, 0, 20) * 10) / 10; placePad(); aiming = false; MARK.visible = false; say(`The launch mount stands ${SPOT} m (${Math.round(SPOT / 0.3048)} ft) from you.`, 5); }
function begin() { if (started) return; started = true; document.getElementById("intro")?.classList.add("gone"); SND.init(); placePad(); drawBar(); say("Starship on the pad, about 100 ft away, at T−1:00. Press Launch (or Space). Drag to look round, scroll to zoom like binoculars; F follows the rocket.", 10); }
// on a headset, tapping to begin goes straight into mixed reality (your real backyard); the flat page and VR mode have a stand-in porch, lawn and sky
let AR_OK = false;
document.getElementById("intro")?.addEventListener("click", () => { if (IS_HEADSET && AR_OK && !renderer.xr.isPresenting) enterXR("immersive-ar"); else begin(); });

// ---------- controls: headset ----------
const VRB = document.getElementById("vr"), ARB = document.createElement("button"); ARB.style.cssText = "display:none;position:fixed;left:50%;transform:translateX(-50%);top:18px;z-index:5;padding:16px 28px;font:700 19px -apple-system,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.45);border:0;border-radius:10px;background:#2e5a7a;color:#fff;cursor:pointer"; document.body.appendChild(ARB);
async function enterXR(xm) { SND.init(); let s; try { s = await navigator.xr.requestSession(xm, { optionalFeatures: xm === "immersive-ar" ? ["local-floor", "hit-test"] : ["local-floor"] }); } catch (err) { begin(); say(`The headset would not start ${xm === "immersive-ar" ? "mixed reality" : "VR"} (${err.message || err}). What you see now is the flat preview, with a pretend sky.`, 15); return; } renderer.xr.setReferenceSpaceType("local-floor"); arMode = xm === "immersive-ar"; await renderer.xr.setSession(s);
  camera.position.set(0, 0, 0); camera.rotation.set(0, 0, 0); camera.fov = 70; YARDG.visible = !arMode; CATCH.visible = GROUND.visible = arMode; VLAWN.visible = !arMode; scene.background = null; started = true; document.getElementById("intro")?.classList.add("gone"); PANEL.me.visible = true; SCREEN.visible = TRACK.on; XRSTART = true;
  XR_REF = renderer.xr.getReferenceSpace(); const addHits = () => { for (const src of s.inputSources) if (src.targetRaySpace && !HITS[src.handedness] && s.requestHitTestSource) s.requestHitTestSource({ space: src.targetRaySpace }).then(h => { HITS[src.handedness] = h; }).catch(() => {}); }; addHits(); s.addEventListener("inputsourceschange", addHits);
  s.addEventListener("end", () => { arMode = false; aiming = false; YARDG.visible = true; CATCH.visible = GROUND.visible = false; VLAWN.visible = true; PANEL.me.visible = false; SCREEN.visible = false; TOAST.m.visible = false; for (const k in HITS) delete HITS[k]; camera.position.set(0, 1.6, 0); HEADING = V3(0, 0, -1); placePad(); }); }
let XRSTART = false;
if (navigator.xr) { navigator.xr.isSessionSupported("immersive-vr").then(ok => { if (ok && VRB) { VRB.textContent = "VR instead (a pretend porch and sky)"; VRB.style.display = "block"; VRB.onclick = () => enterXR("immersive-vr"); } }).catch(() => {});
  navigator.xr.isSessionSupported("immersive-ar").then(ok => { if (ok) { AR_OK = true; ARB.textContent = "Start in mixed reality: your real backyard"; ARB.style.display = "block"; ARB.onclick = e => { e.stopPropagation(); enterXR("immersive-ar"); }; } }).catch(() => {}); }
const GRIPS = [0, 1].map(i => { const g = renderer.xr.getControllerGrip(i); rig.add(g); g.addEventListener("connected", e => { if (e.data.handedness === "left") { PANEL.me.position.set(0, 0.06, 0.04); PANEL.me.rotation.set(-1.0, 0, 0); g.add(PANEL.me); } }); return g; });
const CTRL = [0, 1].map(i => { const c = renderer.xr.getController(i); rig.add(c); c.addEventListener("connected", e => { c.userData.hand = e.data.handedness; c.userData.gp = e.data.gamepad; });
  c.addEventListener("selectstart", () => { SND.init(); if (c.userData.hand === "right" && HOVER) { press(HOVER); return; } if (aiming && aimP) setPadAt(aimP, aimGround); });
  const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(0, 0, 0), V3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xffe9a8 })); ln.scale.z = 3; ln.visible = false; c.add(ln); c.userData.line = ln; return c; });
const _pr = new THREE.Raycaster(), _pm = new THREE.Matrix4();
function rayOf(c) { _pm.identity().extractRotation(c.matrixWorld); return { o: V3().setFromMatrixPosition(c.matrixWorld), d: V3(0, 0, -1).applyMatrix4(_pm) }; }
function xrInput(dt, frame) { const rc = CTRL.find(c => c.userData.hand === "right"); HOVER = null; for (const c of CTRL) c.userData.line.visible = false; if (!rc) return;
  const { o, d } = rayOf(rc); _pr.set(o, d); const hit = PANEL.me.parent ? _pr.intersectObject(PANEL.me, false)[0] : null;
  if (hit) { const x = hit.uv.x * 1024, y = (1 - hit.uv.y) * 720, b = PBTN.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h); HOVER = b ? b.id : null; rc.userData.line.visible = true; rc.userData.line.scale.z = hit.distance; }
  // aiming at the lawn
  MARK.visible = false; aimP = null; if (aiming) { rc.userData.line.visible = true; rc.userData.line.scale.z = 60; aimGround = undefined; const hs = HITS.right; if (frame && hs && XR_REF) { const r = frame.getHitTestResults(hs); if (r.length) { const pose = r[0].getPose(XR_REF); if (pose) { const p = pose.transform.position; if (p.y < 0.2) { aimP = V3(p.x, p.y, p.z); aimGround = p.y; } } } }
    if (!aimP && d.y < -0.002) aimP = o.clone().addScaledVector(d, (o.y + PADH) / -d.y); if (aimP) { MARK.visible = true; MARK.position.copy(aimP).add(V3(0, 0.03, 0)); MARK.scale.setScalar(Math.max(1, aimP.distanceTo(o) * 0.05)); } }
  // buttons: A launch/pause, B faster, X tracking camera, Y next skip; right stick forward/back moves the pad farther/closer
  for (const c of CTRL) { const gp = c.userData.gp; if (!gp) continue; const b = gp.buttons, was = c.userData.was || (c.userData.was = []), edge = i => b[i]?.pressed && !was[i];
    if (c.userData.hand === "right") { if (edge(4)) press("go"); if (edge(5)) press("sp" + SPEEDS[(SPEEDS.indexOf(SPEED) + 1) % SPEEDS.length]); const sy = gp.axes[3] ?? 0; if (Math.abs(sy) > 0.6 && !hit) { SPOT = clampN(SPOT * Math.exp(-sy * dt * 0.8), 12, 5000); placePad(); } }
    else { const ly = gp.axes[3] ?? 0; if (Math.abs(ly) > 0.5) { setPadH(PADH + ly * dt * 0.6); panelKey = ""; } if (edge(4)) press("track"); if (edge(5)) { const i = SKIPS.findIndex(k => (typeof k[1] === "function" ? k[1]() : k[1]) > MT + 1); press("sk" + (i < 0 ? 0 : i)); } }
    b.forEach((x, i) => was[i] = x.pressed); } }
function haptic(k) { if (!renderer.xr.isPresenting || k < 0.05) return; for (const c of CTRL) { const h = c.userData.gp?.hapticActuators?.[0]; if (h?.pulse) h.pulse(Math.min(1, k), 60); } }

// ---------- each frame ----------
const clock = new THREE.Clock(); let frameN = 0, hudT = 0, hapT = 0;
const _cam = V3(), _loc = V3(), _p = V3();
function placeVehicle(V, S, camLocal) { V.outer.visible = S.show; if (!S.show) { V.glint.visible = false; V.each.count = 0; V.big.visible = false; return; }
  padPos(S, _p); V.outer.rotation.set(-S.p, 0, 0); V.inner.rotation.y = S.roll || 0; const d = _p.distanceTo(camLocal), FAR = 3000;
  if (d > FAR) { V.outer.position.copy(camLocal).addScaledVector(_p.sub(camLocal), FAR / d); V.outer.scale.setScalar(FAR / d); } else { V.outer.position.copy(_p); V.outer.scale.setScalar(1); }
  setFlames(V, S.n, S.h, MT); const el = Math.atan2(V.outer.position.y - camLocal.y, Math.hypot(V.outer.position.x - camLocal.x, V.outer.position.z - camLocal.z));
  V.glint.visible = S.n > 0 && d > 1500 && el > -0.002; if (V.glint.visible) { V.glint.position.copy(V.outer.position); V.glint.scale.setScalar(0.012 + 0.02 * Math.min(1, S.n / 13) * (1 - sstep(80000, 400000, d))); } }
renderer.setAnimationLoop((time, frame) => { const dt = Math.min(clock.getDelta(), 0.05), xr = renderer.xr.isPresenting; frameN++;
  if (xr && XRSTART) { XRSTART = false; HEADING = V3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize(); placePad(); say(arMode ? "Starship stands on your lawn, about 100 ft away. The panel on your left wrist runs everything: Launch to start the countdown. Point and pull the trigger to press. To move the pad, press Move the pad and point at your lawn." : "Starship stands past your porch, about 100 ft away. The panel on your left wrist runs everything: Launch to start.", 12); }
  if (!xr) { if (FOLLOW) { const V = ST.b.show && (MT < SR0 - 30) && MT < BOOST.catchT + 60 ? BOOSTER : SHIP; V.outer.getWorldPosition(_p); _p.add(V3(0, 40 * V.outer.scale.x, 0)); const d = _p.sub(camera.getWorldPosition(V3())).normalize(); const ty = Math.atan2(-d.x, -d.z), tp = Math.asin(clampN(d.y, -1, 1)); yaw += Math.atan2(Math.sin(ty - yaw), Math.cos(ty - yaw)) * Math.min(1, dt * 3); pitch += (tp - pitch) * Math.min(1, dt * 3); } camera.rotation.set(pitch, yaw, 0, "YXZ"); }
  else xrInput(dt, frame);
  // the clock
  const sdt = RUNNING ? dt * SPEED : 0; if (RUNNING) MT += sdt;
  if (RUNNING && !DONE.autoSkip && MT > BOOST.catchT + 140) { DONE.autoSkip = true; skipTo(SR0 - 31); RUNNING = true; }
  if (RUNNING && !DONE.end && MT > RET.catchT + 30) { DONE.end = true; RUNNING = false; say("That was the whole flight: launch, the booster's return and catch, and the ship's return and catch. Restart to see it again, or jump to any part.", 15); drawBar(); }
  stateAt(MT); setArms(ST.hc, ST.open); setQD(ST.qd);
  const eye = camera.getWorldPosition(_cam), camLocal = PADG.worldToLocal(eye.clone());
  placeVehicle(BOOSTER, ST.b, camLocal); placeVehicle(SHIP, ST.s, camLocal);
  // the ship's glowing entry, and its streak across the sky
  const glowing = ST.s.show && MT > SR0 && MT < SR0 + 360 && ST.s.v > 1800; PLASMA.visible = glowing; if (glowing) { PLASMA.position.copy(SHIP.outer.position); PLASMA.scale.setScalar(0.02 + 0.025 * sstep(1800, 6000, ST.s.v)); }
  if (glowing && frameN % 3 === 0) { TRAIL.hist.push(SHIP.outer.position.clone().sub(camLocal).normalize()); if (TRAIL.hist.length > TRAIL.n) TRAIL.hist.shift(); } if (!glowing && TRAIL.hist.length && frameN % 2 === 0) TRAIL.hist.shift();
  TRAIL.l.visible = TRAIL.hist.length > 1; if (TRAIL.l.visible) { const n = TRAIL.hist.length; for (let i = 0; i < TRAIL.n; i++) { const h = TRAIL.hist[Math.min(i, n - 1)], k = i < n ? i / n : 0; TRAIL.pos[i * 3] = camLocal.x + h.x * 2900; TRAIL.pos[i * 3 + 1] = camLocal.y + h.y * 2900; TRAIL.pos[i * 3 + 2] = camLocal.z + h.z * 2900; TRAIL.col[i * 4] = 1; TRAIL.col[i * 4 + 1] = 0.6; TRAIL.col[i * 4 + 2] = 0.5; TRAIL.col[i * 4 + 3] = k * 0.9; } TRAIL.l.geometry.attributes.position.needsUpdate = TRAIL.l.geometry.attributes.color.needsUpdate = true; TRAIL.l.geometry.setDrawRange(0, TRAIL.n); }
  // the flames light the pad
  const lit = [ST.b, ST.s].find(V => V.show && V.n > 0 && V.h < 2500); FLARE.intensity = lit ? 9000 * (lit === ST.b ? lit.n / 33 : lit.n / 6 * 0.4) * (0.9 + 0.1 * Math.random()) : 0; if (lit) padPos(lit, FLARE.position).y -= 12;
  // steam and dust
  if (RUNNING) spawn(MT, sdt); const near = lit && lit.h < 400; puffsStep(sdt, { on: !!near, x: FLARE.position.x, y: FLARE.position.y, z: FLARE.position.z, k: near ? 1.1 * (1 - lit.h / 400) : 0 });
  // what is said
  while (evNext < EVENTS.length && EVENTS[evNext][0] <= MT) { if (RUNNING) say(EVENTS[evNext][2], 11); evNext++; }
  const earL = camLocal; for (const b of BOOMS) if (!DONE.booms.has(b.t) && MT >= b.t + padPos(b, _loc).distanceTo(earL) / 340) { DONE.booms.add(b.t); if (RUNNING) { SND.oneShot(SND.boomBuf, b.who === "the ship" ? 0.9 : 1.1, PADG.localToWorld(padPos(b, _loc).clone()), 1600); haptic(0.8); say(`BOOM-boom! The sonic boom from ${b.who}, made as it fell through ${b.at} up faster than sound, has just reached you.`, 8); } }
  if (!DONE.clankB && MT >= BOOST.catchT) { DONE.clankB = true; if (RUNNING) SND.oneShot(SND.clankBuf, 0.8, PADG.localToWorld(V3(0, CATCH_B, 0))); }
  if (!DONE.clankS && MT >= RET.catchT) { DONE.clankS = true; if (RUNNING) SND.oneShot(SND.clankBuf, 0.8, PADG.localToWorld(V3(0, CATCH_S, 0))); }
  if (!MUTE) { const loud = SND.step(MT, camLocal, eye, camera) || 0; if ((hapT -= dt) <= 0) { hapT = 0.07; haptic(loud * 0.7); } }
  if (msgT > 0) { msgT -= dt; if (msgT <= 0) { MSG.style.display = "none"; TOAST.m.visible = false; } }
  if ((hudT -= dt) <= 0) { hudT = 0.2; drawHUD(); if (xr) drawPanel(); if (!xr && frameN % 10 === 0) drawBar(); if (SCREEN.visible) drawScreenLabel(); }
  // the tracking camera: in the headset every other frame into the screen beside you; on a screen as an inset
  if (xr) { SCREEN.visible = TRACK.on; if (TRACK.on && frameN % 2 === 0) renderTrack(eye); renderer.render(scene, camera); }
  else { renderer.render(scene, camera); if (started && TRACK.on) { renderer.autoClear = false; renderTrack(eye); renderer.autoClear = true; } } });
