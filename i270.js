// i270.js -- the new I-270 Mississippi River bridges (the "new Chain of Rocks Bridge"), from the first studies in 2015 to the finished twin
// bridges in 2027, at full size, to explore freely in VR or on a screen: walk, fly, go out on the river, stand under a pier, and set the
// date to any day of the project. Built into i270.html by build.py.
//
// What it rests on: IDOT contract 76J90's bid plans (875 sheets, sealed March 22, 2022, Horner & Shifrin with Parsons): spans, stations,
// profile, piers, drilled shafts, girders, deck (i270_data/bridge_data.js gives the sheet for each number); the structure geotechnical report
// (SCI Engineering, 2021) for the rock; the Phase I Project Report (2018) and its 2020 addendum for the planning; the special provisions,
// the 404 permit file and the IDOT/MoDOT presentation to the TEAM conference (2023) for the rules and the staging; the project's own
// announcements (270mrb.com) and news reports for the dates. Where the record gives a milestone and not the days between, the order of work
// is inferred from the methods described and the construction photographs; every card says which.
const IS_HEADSET = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
const renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: !IS_HEADSET });
renderer.setPixelRatio(Math.min(devicePixelRatio, IS_HEADSET ? 1 : 2)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.xr.enabled = true; document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 30000), rig = new THREE.Group(); rig.add(camera); scene.add(rig); camera.position.y = 1.6;
addEventListener("resize", () => { if (TL && MODE === "explore") { TL = null; drawBar(); } }); addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clampN = THREE.MathUtils.clamp, lerpN = THREE.MathUtils.lerp, DEG = Math.PI / 180, TAU = Math.PI * 2;
const sstep = (a, b, x) => { const t = clampN((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
let sd0 = 20260; const rnd = () => (sd0 = (sd0 * 16807) % 2147483647) / 2147483647;
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });
const tex = (w, h, draw, rep) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) t.repeat.set(...rep); return t; };

// ---------- where things are: metres; x east along the EB baseline from the west abutment's bearing, z south, y up from normal water ----------
const B = BRIDGE, FT = 0.3048, ST0 = B.stations[0][1], EL0 = B.waterEWSE;
const X = sta => (sta - ST0) * FT, Y = el => (el - EL0) * FT;
const Z_WB = 0, Z_EB = (B.deckWidth + B.gap) * FT;   // the deck centres: WB on the old bridge's line, EB 73'-10" to the south (sheet 231)
const SKEW = B.skewDeg * DEG, SK = Math.tan(SKEW);   // the piers turned 12 degrees to the current: going south, a pier line runs a little west
const SUP = B.stations.map(([n, sta, el]) => ({ name: n, x: X(sta), y: Y(el) }));   // 27 supports along the EB baseline: W abutment, piers 1-25, E abutment
const supX = (k, z) => SUP[k].x - (z - Z_EB) * SK;   // a support's line at any z
const NS = SUP.length - 1;   // 26 spans
// the profile grade along x (linear between supports; the plans' vertical curves fall between them closely enough)
function gradeY(x) { if (x <= SUP[0].x) return SUP[0].y + (x - SUP[0].x) * 0.005; for (let k = 0; k < NS; k++) if (x <= SUP[k + 1].x) return lerpN(SUP[k].y, SUP[k + 1].y, (x - SUP[k].x) / (SUP[k + 1].x - SUP[k].x)); return SUP[NS].y - (x - SUP[NS].x) * 0.005; }
const L_BRIDGE = SUP[NS].x - SUP[0].x;

// ---------- the date ----------
// the show runs on a date: decimal years. D(2024, 12, 8) is the day eastbound traffic moved onto the new bridge.
const D = (y, m = 1, d = 1) => y + ((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 864e5) / 365.25;
const fmtDate = t => { const y = Math.floor(t), ms = Date.UTC(y, 0, 1) + (t - y) * 365.25 * 864e5, dt = new Date(ms); return dt.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }); };
const T0 = D(2015, 1, 1), T1 = D(2027, 6, 1);
let NOW = D(2023, 7, 15);   // start in the middle of the work

// ---------- light, sky, haze ----------
const SUN_DIR = V3(-0.45, 0.62, 0.42).normalize(), sun = new THREE.DirectionalLight(0xfff1dc, 2.4), hemi = new THREE.HemisphereLight(0xc8d8ea, 0x6a6450, 1.0); scene.add(sun, sun.target, hemi);
scene.fog = new THREE.Fog(0xc0ccd6, 1500, 9000);
const sky = new THREE.Mesh(new THREE.SphereGeometry(20000, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uSun: { value: SUN_DIR } },
  vertexShader: "varying vec3 vd; void main(){ vd = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
  fragmentShader: "uniform vec3 uSun; varying vec3 vd; void main(){ float h = max(vd.y, 0.0); vec3 c = mix(vec3(0.78,0.83,0.88), vec3(0.36,0.55,0.82), pow(h, 0.5)); c += vec3(1.0,0.9,0.7) * pow(max(dot(vd, uSun), 0.0), 64.0) * 0.6; gl_FragColor = vec4(c, 1.0); }" }));
sky.renderOrder = -10; scene.add(sky);

// ---------- the ground and the river ----------
// Across the line of the bridge the riverbed and banks follow the plans' pier table (ground or riverbed at each pier); up and down stream
// the channel is kept straight, a simplification. West: the Missouri bank (Riverview Drive, St. Louis County); east: Chouteau Island, Illinois.
const GROUND_PTS = [[-2000, 425], [-300, 423], [-60, 421], [SUP[0].x, 421]].concat(B.piers.map((p, k) => [SUP[k + 1].x, p[3]])).concat([[SUP[NS].x, 416], [SUP[NS].x + 300, 416], [SUP[NS].x + 4000, 418]]);
const groundEl = (x) => { const P = GROUND_PTS; if (x <= P[0][0]) return P[0][1]; for (let k = 0; k < P.length - 1; k++) if (x <= P[k + 1][0]) { const f = (x - P[k][0]) / (P[k + 1][0] - P[k][0]); return lerpN(P[k][1], P[k + 1][1], f * f * (3 - 2 * f)); } return P[P.length - 1][1]; };
const ROCK_PTS = [[-2000, 386], [SUP[0].x, 386]].concat(B.piers.map((p, k) => [SUP[k + 1].x, p[4]])).concat([[SUP[NS].x, 330], [SUP[NS].x + 4000, 330]]);
const rockEl = x => { const P = ROCK_PTS; for (let k = 0; k < P.length - 1; k++) if (x <= P[k + 1][0]) return lerpN(P[k][1], P[k + 1][1], (x - P[k][0]) / (P[k + 1][0] - P[k][0])); return P[P.length - 1][1]; };
const meander = z => 40 * Math.sin(z / 900) + 18 * Math.sin(z / 350 + 1.3);   // the banks wander a little up and down stream
const groundY = (x, z) => Y(groundEl(x - meander(z) * sstep(400, 1200, Math.abs(z))));
const GT = tex(256, 256, (g, w, h) => { g.fillStyle = "#808080"; g.fillRect(0, 0, w, h); for (let k = 0; k < 9000; k++) { const v = 100 + rnd() * 70; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); } }, [400, 400]);
const TERRAIN = (() => { const nx = 260, nz = 200, X0 = -2500, X1 = 4500, Z0 = -3000, Z1 = 3000, g = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, nx, nz).rotateX(-Math.PI / 2), p = g.attributes.position, col = new Float32Array(p.count * 3), nat = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) + (X0 + X1) / 2, z = p.getZ(i), y = groundY(x, z); p.setXYZ(i, x, y, z);
    if (y < -0.3) c.setRGB(0.36, 0.31, 0.24); else if (y < 0.3) c.setRGB(0.52, 0.47, 0.36); else { const n = Math.sin(x * 0.013) * Math.cos(z * 0.011); c.setRGB(0.36 + 0.06 * n, 0.44 + 0.05 * n, 0.24); }
    // Chouteau Island near the line: cleared and graded for the work (photos); the Missouri bank's work pad
    nat[i * 3] = c.r; nat[i * 3 + 1] = c.g; nat[i * 3 + 2] = c.b;
    if (x > SUP[18].x - 40 && x < SUP[NS].x + 120 && Math.abs(z - 10) < 140 && y > 0) c.setRGB(0.62, 0.55, 0.42);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); g.userData.work = col; g.userData.nat = nat;
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, map: GT, roughness: 1, transparent: true, opacity: 1 })); m.receiveShadow = true; scene.add(m); return m; })();
// the rock: limestone, dipping east (geotechnical report); seen only with the river and riverbed made see-through
const ROCK = (() => { const nx = 160, nz = 30, g = new THREE.PlaneGeometry(SUP[NS].x + 400, 500, nx, nz).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) + (SUP[NS].x + 400) / 2 - 200, z = p.getZ(i) + 10; p.setXYZ(i, x, Y(rockEl(x)), z); } g.computeVertexNormals();
  const m = new THREE.Mesh(g, M(0x8a8a82, { roughness: 1, transparent: true, opacity: 0.85 })); m.visible = false; scene.add(m); return m; })();
// the water: the Mississippi here is brown with silt; it flows south (+z)
const WATER = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000, 1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true,
  uniforms: { uT: { value: 0 }, uA: { value: 0.97 }, uSun: { value: SUN_DIR }, fogColor: { value: scene.fog.color }, fogNear: { value: scene.fog.near }, fogFar: { value: scene.fog.far } },
  vertexShader: "#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec3 vW; varying float vFog; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vec4 mv = viewMatrix * w; vFog = -mv.z; gl_Position = projectionMatrix * mv;\n#include <logdepthbuf_vertex>\n}",
  fragmentShader: `#include <logdepthbuf_pars_fragment>
uniform float uT, uA, fogNear, fogFar; uniform vec3 uSun, fogColor; varying vec3 vW; varying float vFog;
float w(vec2 p){ return sin(p.x * 0.9 + p.y * 0.4) * 0.5 + sin(p.x * 0.31 - p.y * 0.77 + 1.7) * 0.5 + sin(p.x * 2.3 + p.y * 1.9) * 0.25; }
void main(){
#include <logdepthbuf_fragment>
  vec2 p = vW.xz * 0.35 + vec2(0.0, -uT * 0.9); float e = 0.05; vec3 n = normalize(vec3(-(w(p + vec2(e,0.0)) - w(p)) / e * 0.06, 1.0, -(w(p + vec2(0.0,e)) - w(p)) / e * 0.06));
  vec3 v = normalize(cameraPosition - vW); float fr = pow(1.0 - max(dot(n, v), 0.0), 3.0); vec3 col = mix(vec3(0.40, 0.37, 0.27), vec3(0.58, 0.62, 0.64), 0.12 + 0.45 * fr);
  col += vec3(1.0, 0.95, 0.85) * pow(max(dot(reflect(-uSun, n), v), 0.0), 120.0) * 0.6;
  col = mix(col, fogColor, smoothstep(fogNear, fogFar, vFog)); gl_FragColor = vec4(col, uA); }` }));
WATER.renderOrder = 5; scene.add(WATER);
// trees: cottonwoods and willows on the banks and the island, cleared near the work
{ const g = new THREE.IcosahedronGeometry(1, 1), m = new THREE.MeshStandardMaterial({ color: 0x5a6e3c, roughness: 1, flatShading: true }), tr = new THREE.CylinderGeometry(0.2, 0.35, 1, 6).translate(0, 0.5, 0), tm = M(0x5a4a3a);
  const pts = []; for (let k = 0; k < 4000 && pts.length < (IS_HEADSET ? 900 : 1800); k++) { const x = -2400 + rnd() * 6800, z = -2900 + rnd() * 5800, y = groundY(x, z); if (y < 1.0) continue; if (Math.abs(z - 11) < 120 && x > -400 && x < SUP[NS].x + 400) continue; if (x < -150 && Math.abs(z) < 300) continue; pts.push([x, y, z, 6 + rnd() * 9]); }
  const crowns = new THREE.InstancedMesh(g, m, pts.length), trunks = new THREE.InstancedMesh(tr, tm, pts.length), O = new THREE.Object3D();
  pts.forEach(([x, y, z, h], i) => { O.position.set(x, y + h * 0.75, z); O.scale.set(h * 0.38, h * 0.42, h * 0.38); O.rotation.set(0, rnd() * 6, 0); O.updateMatrix(); crowns.setMatrixAt(i, O.matrix); O.position.set(x, y, z); O.scale.set(1, h * 0.6, 1); O.updateMatrix(); trunks.setMatrixAt(i, O.matrix); });
  scene.add(crowns, trunks); }

// ---------- materials ----------
const CONC = tex(256, 256, (g, w, h) => { g.fillStyle = "#c9c6be"; g.fillRect(0, 0, w, h); for (let k = 0; k < 4000; k++) { const v = 180 + rnd() * 50; g.fillStyle = `rgba(${v},${v - 3},${v - 10},.5)`; g.fillRect(rnd() * w, rnd() * h, 2, 2); } }, [1, 1]);
const MAT = {
  conc: new THREE.MeshStandardMaterial({ color: 0xd8d4ca, map: CONC, roughness: 0.9 }), concNew: new THREE.MeshStandardMaterial({ color: 0xe6e2d8, map: CONC, roughness: 0.85 }),
  concOld: new THREE.MeshStandardMaterial({ color: 0xa8a49a, map: CONC, roughness: 0.95 }),
  steel: M(0xa9b3b8, { metalness: 0.3, roughness: 0.55 }),            // the new girders: painted gray, Munsell 5B 7/1 (sheet 221)
  steelOld: M(0x7d8784, { metalness: 0.25, roughness: 0.7 }),         // the 1966 girders: paint colour not documented
  casing: M(0xa0582e, { metalness: 0.4, roughness: 0.7 }),            // the permanent steel casings, rusting orange-brown above the water (photos)
  socket: M(0xb8b4aa, { roughness: 0.9 }),
  forms: M(0x5c7aa0, { metalness: 0.3, roughness: 0.6 }),             // EFCO steel pier forms
  wood: M(0xb08a5a, { roughness: 1 }),
  rebar: new THREE.MeshStandardMaterial({ color: 0x8a4a2a, metalness: 0.5, roughness: 0.6, transparent: true, alphaTest: 0.5, map: tex(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = "#fff"; g.fillRect(0, 0, w, 10); g.fillRect(0, 0, 10, h); }, [140, 30]) }),   // the mats of bars over the deck forms
  barge: M(0x6a4a34, { roughness: 0.9 }), bargeDeck: M(0x8a7a62, { roughness: 1 }), crane: M(0xc0262a, { roughness: 0.6 }), craneDark: M(0x2a2a2a, { roughness: 0.7 }), yellow: M(0xe0b020, { roughness: 0.6 }),
  white: M(0xeeeeea, { roughness: 0.6 }), teal: M(0x2a7a80, { roughness: 0.6 }), glass: M(0x223040, { roughness: 0.2, metalness: 0.5 }),
  ghost: new THREE.MeshBasicMaterial({ color: 0x6ab0ff, transparent: true, opacity: 0.5, depthWrite: false }), ghostRed: new THREE.MeshBasicMaterial({ color: 0xff9a6a, transparent: true, opacity: 0.42, depthWrite: false }),
  nav: new THREE.MeshBasicMaterial({ color: 0x60ff90, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }),
  asphalt: new THREE.MeshStandardMaterial({ map: tex(256, 512, (g, w, h) => { g.fillStyle = "#b8b6b0"; g.fillRect(0, 0, w, h); for (let k = 0; k < 3000; k++) { const v = 160 + rnd() * 50; g.fillStyle = `rgb(${v},${v},${v - 4})`; g.fillRect(rnd() * w, rnd() * h, 2, 2); } }), roughness: 0.95 }) };

// ---------- the parts, as instanced meshes: each part has a place, and a state that depends on the date ----------
const O3 = new THREE.Object3D(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const KINDS = {};   // name -> { geo, mat, items: [{ matrix, info, sched }] }
function kind(name, geo, mat) { return KINDS[name] || (KINDS[name] = { name, geo, mat, items: [] }); }
let CUR_FEAT = false;   // marks the parts of the pier shown close up in "How it is built", hidden while its steps are shown
function addPart(name, geo, mat, pos, rotY, scale, info, sched, extra = {}) { O3.position.copy(pos); O3.rotation.set(extra.rx || 0, rotY, extra.rz || 0, "YXZ"); O3.scale.copy(scale); O3.updateMatrix(); const K = kind(name, geo, mat); K.items.push({ m: O3.matrix.clone(), info, sched, feat: CUR_FEAT, ...extra }); return K.items.length - 1; }
const BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 20), CYL8 = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
// a slab with round ends (transfer beams, pier caps, the old piers' walls), at its real length and width, 1 m tall (scaled to height); its
// length along local x
const RG = {}; function roundedGeo(len, wid) { const key = len.toFixed(2) + "x" + wid.toFixed(2); if (RG[key]) return RG[key]; const s = new THREE.Shape(), r = wid / 2, L = len / 2;
  s.moveTo(-L + r, -r); s.lineTo(L - r, -r); s.absarc(L - r, 0, r, -Math.PI / 2, Math.PI / 2); s.lineTo(-L + r, r); s.absarc(-L + r, 0, r, Math.PI / 2, Math.PI * 1.5);
  return RG[key] = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 10 }).rotateX(-Math.PI / 2).translate(0, -0.5, 0); }

// what each part is, for the cards: [title, text, how well it is known]
const INFO = {
  shaft: ["Drilled shaft", "Each pier stands on three drilled shafts, 9 ft across, at 25 ft centres: a steel casing driven through the silt and sand to the rock, the soil drilled out of it, then a socket 8.5 ft across drilled 25.5 ft into the limestone (13.5 ft under piers 19-25), a cage of reinforcing steel lowered in, and the hole filled with concrete (5,000 psi). Every shaft was tested for flaws by crosshole sonic logging through 8 tubes cast into it. (Plans, sheets 430-433; special provisions.)", "known"],
  transfer: ["Transfer beam", "A beam of reinforced concrete 61 ft 2 in long, 9 ft 8 in wide and 12 ft deep, with round ends, cast on top of the three shafts just above normal water (its bottom at elevation 415.0): it carries the columns and spreads their load to the shafts. Formed with EFCO steel forms. (Plans, sheets 430-433; EFCO.)", "known"],
  column: ["Column", "Three round columns, 7 ft across, between the transfer beam and the pier cap: 5 to 22 ft tall, tallest at the crest of the bridge over the navigation spans. (Plans, pier table.)", "known"],
  cap: ["Pier cap", "The cap, 64 ft long, 8 ft wide and 8 ft deep with round ends (15 ft wide at the piers where one unit of the bridge ends and the next begins, which carry two lines of bearings and a modular expansion joint). The whole pier is turned 12 degrees to line up with the current. (Plans, sheets 215-218, 430-433.)", "known"],
  girder: ["Steel plate girder", "Welded steel plate girders, painted gray: webs 60 to 83 in deep (80 in over most of the river), joined by bolted field splices, no welding in the field; continuous over 3, 7, 7, 7 and 2 spans. Six girders under each bridge over the river, seven in the wider western units. Each bridge took about 15 million pounds of structural steel. Erected by crawler cranes on barges and on the island, held by temporary shoring towers at the splices until the span was complete. (Plans, sheets 215-231; 270mrb.com.)", "known"],
  frame: ["Cross frame", "Cross frames of steel angles tie the girders together and keep them from twisting while the deck is poured: X-frames between the supports, K-frames at the piers. The westbound bridge alone has 1,669 of them. (Plans, sheet 331; 270mrb.com.)", "known"],
  deckForm: ["Deck formwork", "Before the deck is poured, forms are hung between the girders, and two mats of reinforcing steel are tied above them. Whether the forms here were removable or left in place is not documented.", "inferred"],
  deck: ["Concrete deck", "The deck: 8 1/4 in of reinforced concrete (4,000 psi), made composite with the girders by 98,000 shear studs on the eastbound bridge; poured in a set sequence, the middles of the spans first and the parts over the piers after, at least 72 hours apart. 58 ft 10 in wide (66 ft 10 in in the western units), with 44-in concrete parapets. (Plans, sheets 231, 270-289.)", "known"],
  parapet: ["Parapet", "A 44-in constant-slope concrete parapet along each edge, with conduit for the lighting cast in. (Plans, sheets 215-218, 290-291.)", "known"],
  abut: ["Abutment", "The bridge's ends: stub abutments on steel H-piles, with a 30-ft approach slab. (Plans, sheets 215, 218, 376.)", "known"],
  oldPier: ["Pier of the 1966 bridge", "The old bridge's piers: two 9-ft columns with hammerhead caps on a wall 47 ft by 12 ft with round noses, standing on spread footings on the rock. By 2017 the river had scoured most of the river piers down to the bottom of their footings; strengthening them for today's earthquake rules would have cost as much as new piers, which was one of the reasons for replacing the bridge. (1962 Sverdrup & Parcel plans; Phase I Project Report, 2018.)", "known"],
  oldSpan: ["The 1966 bridge", "I-270's river bridge of 1966: 5,411 ft long, 62 ft 9 in wide, 43 spans of continuous steel plate girders (two girders with floorbeams and stringers under each roadway), joined by pins and link plates. Rated structurally deficient in 1991; on August 10, 1994 pins at an expansion joint failed and the Illinois end dropped about 4 in. By 2015 it carried over 51,000 vehicles a day on four 12-ft lanes with shoulders under a foot wide, and its crash rate was twice the Illinois interstate average. (Plans; Phase I Project Report.)", "known"] };

// ---------- the new bridges ----------
// Each support's line runs at the skew; each girder line meets it where it crosses. EB first (south), WB second (on the old line).
const SCH = { EB: {}, WB: {} };   // schedules, filled in below: per pier [shafts, transfer, columns, cap], per span [girders, deck forms, deck, parapets]
function bridgeParts(br, zc) {
  const S = SCH[br], dzW = br === "WB" ? Z_WB - Z_EB : 0;
  const px = k => supX(k, zc);
  // abutments
  for (const k of [0, NS]) addPart("abut", BOX, MAT.concNew, V3(px(k) + (k ? 3 : -3), SUP[k].y - 2.4, zc), -SKEW, V3(3, 3.2, B.deckWidthW * FT + 2), INFO.abut, S.abut[k ? 1 : 0]);
  // piers 1-25
  for (let p = 1; p <= 25; p++) { const P = B.piers[p - 1], xc = px(p), rot = -SKEW, ax = V3(-Math.sin(SKEW), 0, Math.cos(SKEW)), capTop = Y(P[0]), shaftTop = Y(P[1]), tip = Y(P[2]), rock = Y(P[4]), exp = B.expansionPiers.includes(p);
    const tfTop = shaftTop + B.transfer[2] * FT, capBot = capTop - B.cap[2] * FT, sch = S.piers[p - 1]; CUR_FEAT = br === "EB" && p === 13;
    for (const o of [-1, 0, 1]) { const off = ax.clone().multiplyScalar(o * B.shaftSpacing * FT), c = V3(xc, 0, zc).add(off), r = B.shaftDia * FT;
      addPart("casing", CYL, MAT.casing, V3(c.x, (shaftTop + rock) / 2, c.z), 0, V3(r, shaftTop - rock, r), INFO.shaft, sch.shafts);
      addPart("socket", CYL, MAT.socket, V3(c.x, (rock + tip) / 2, c.z), 0, V3(r * 0.94, rock - tip, r * 0.94), INFO.shaft, sch.shafts, { under: true });
      addPart("column", CYL, MAT.concNew, V3(c.x, (tfTop + capBot) / 2, c.z), 0, V3(B.colDia * FT, capBot - tfTop, B.colDia * FT), INFO.column, sch.columns); }
    const ry = -Math.PI / 2 - SKEW, cw = (exp ? 15 : 8) * FT;   // local x along the pier's axis
    addPart("transfer", roundedGeo(B.transfer[0] * FT, B.transfer[1] * FT), MAT.concNew, V3(xc, (shaftTop + tfTop) / 2, zc), ry, V3(1, tfTop - shaftTop, 1), INFO.transfer, sch.transfer);
    addPart(exp ? "capX" : "cap", roundedGeo(B.cap[0] * FT, cw), MAT.concNew, V3(xc, (capBot + capTop) / 2, zc), ry, V3(1, capTop - capBot, 1), INFO.cap, sch.cap);
    // the steel forms while each is being cast
    addPart("formT", roundedGeo(B.transfer[0] * FT + 0.4, B.transfer[1] * FT + 0.4), MAT.forms, V3(xc, (shaftTop + tfTop) / 2, zc), ry, V3(1, tfTop - shaftTop + 0.3, 1), INFO.transfer, sch.transfer, { during: true });
    addPart(exp ? "formCX" : "formC", roundedGeo(B.cap[0] * FT + 0.4, cw + 0.4), MAT.forms, V3(xc, (capBot + capTop) / 2, zc), ry, V3(1, capTop - capBot + 0.3, 1), INFO.cap, sch.cap, { during: true });
    for (const o of [-1, 0, 1]) { const c = V3(xc, 0, zc).add(ax.clone().multiplyScalar(o * B.shaftSpacing * FT)); addPart("formCol", CYL, MAT.forms, V3(c.x, (tfTop + capBot) / 2, c.z), 0, V3(B.colDia * FT + 0.3, capBot - tfTop, B.colDia * FT + 0.3), INFO.column, sch.columns, { during: true }); } }
  CUR_FEAT = false;
  // girders, cross frames and deck, span by span
  for (let s = 0; s < NS; s++) { const wide = s < 10, n = wide ? 7 : 6, sp = (wide ? 10 : 10.417) * FT, web = B.web[s] / 12 * FT, w = (wide ? B.deckWidthW : B.deckWidth) * FT, sch = S.spans[s];
    const offs = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * sp);
    offs.forEach((o, i) => { const z = zc + o, x0 = supX(s, z), x1 = supX(s + 1, z), L = x1 - x0, xm = (x0 + x1) / 2, top = gradeY(xm) - B.deckThick * FT - 0.05, pitch = Math.atan2(gradeY(x1) - gradeY(x0), L);
      const g = { ...sch.girders, k: i / n };   // the girders of a span go up one line after another
      addPart("web", BOX, MAT.steel, V3(xm, top - web / 2 - 0.05, z), 0, V3(L, web, 0.016), INFO.girder, g, { rz: pitch });
      addPart("flange", BOX, MAT.steel, V3(xm, top - 0.03, z), 0, V3(L, 0.05, 0.5), INFO.girder, g, { rz: pitch });
      addPart("flange", BOX, MAT.steel, V3(xm, top - web - 0.07, z), 0, V3(L, 0.06, 0.6), INFO.girder, g, { rz: pitch });
      if (i < n - 1) for (let k = 1; k < Math.max(3, Math.round(L / 7.6)); k++) { const f = k / Math.max(3, Math.round(L / 7.6)), xx = lerpN(x0, x1, f), yy = gradeY(xx) - B.deckThick * FT - web / 2 - 0.1;
        for (const sgn of [-1, 1]) addPart("frame", BOX, MAT.steel, V3(xx, yy, z + sp / 2), 0, V3(0.08, Math.hypot(sp, web * 0.8), 0.08), INFO.frame, sch.girders, { rx: sgn * Math.atan2(sp, web * 0.8) }); } });
    // the deck of the span, its forms, its parapets
    const x0 = supX(s, zc), x1 = supX(s + 1, zc), L = x1 - x0, xm = (x0 + x1) / 2, pitch = Math.atan2(gradeY(x1) - gradeY(x0), L), y = gradeY(xm);
    addPart("deckForm", BOX, MAT.wood, V3(xm, y - B.deckThick * FT - 0.03, zc), 0, V3(L, 0.04, w), INFO.deckForm, sch.forms, { rz: pitch, during: true });
    addPart("rebar", BOX, MAT.rebar, V3(xm, y - B.deckThick * FT * 0.4, zc), 0, V3(L, 0.06, w - 0.3), INFO.deckForm, sch.rebar, { rz: pitch, during: true });
    addPart("deck", BOX, MAT.concNew, V3(xm, y - B.deckThick * FT / 2, zc), 0, V3(L + 0.02, B.deckThick * FT, w), INFO.deck, sch.deck, { rz: pitch });
    for (const e of [-1, 1]) addPart("parapet", BOX, MAT.concNew, V3(xm, y + B.parapetH * FT / 2, zc + e * (w / 2 - B.parapetW * FT / 2)), 0, V3(L + 0.02, B.parapetH * FT, B.parapetW * FT), INFO.parapet, sch.parapet, { rz: pitch }); } }

// ---------- the old bridge ----------
const OLD = { x0: 1.5, spans: B.old.spans.map(v => v * FT), z: Z_WB, w: B.old.width * FT };   // its west end set about at the new west abutment (its exact offset not taken from the plans)
OLD.sup = [OLD.x0]; for (const s of OLD.spans) OLD.sup.push(OLD.sup[OLD.sup.length - 1] + s);
function oldParts() { const n = OLD.spans.length, S = SCH.old;
  for (let k = 0; k <= n; k++) { const x = OLD.sup[k], y = gradeY(x), gy = groundY(x, OLD.z), sch = S.piers[k];
    if (k === 0 || k === n) { addPart("oldAbut", BOX, MAT.concOld, V3(x, y - 2.5, OLD.z), 0, V3(3, 3, OLD.w + 1), INFO.oldSpan, sch); continue; }
    const big = OLD.spans[k - 1] > 40 && OLD.spans[k] > 40 && gy < 1.5, foot = Math.max(Y(rockEl(x)), gy - 6), cap = y - 2.6 - (OLD.spans[k] > 70 ? 2.2 : 1.2);
    if (big) { addPart("oldWall", roundedGeo(47 * FT, 12 * FT), MAT.concOld, V3(x, (foot + 2) / 2, OLD.z), Math.PI / 2, V3(1, 2 - foot, 1), INFO.oldPier, sch);
      for (const s of [-1, 1]) addPart("oldCol", CYL, MAT.concOld, V3(x, (2 + cap) / 2, OLD.z + s * 6.5), 0, V3(9 * FT, cap - 2, 9 * FT), INFO.oldPier, sch);
      addPart("oldCap", BOX, MAT.concOld, V3(x, cap + 0.6, OLD.z), 0, V3(9 * FT, 1.6, OLD.w * 0.92), INFO.oldPier, sch); }
    else { for (const s of [-1, -0.33, 0.33, 1]) addPart("oldCol", CYL, MAT.concOld, V3(x, (gy + cap) / 2, OLD.z + s * OLD.w * 0.4), 0, V3(0.9, cap - gy, 0.9), INFO.oldPier, sch);
      addPart("oldCap", BOX, MAT.concOld, V3(x, cap + 0.5, OLD.z), 0, V3(1.2, 1.2, OLD.w * 0.92), INFO.oldPier, sch); } }
  for (let s = 0; s < n; s++) { const x0 = OLD.sup[s], x1 = OLD.sup[s + 1], L = x1 - x0, xm = (x0 + x1) / 2, y = gradeY(xm), pitch = Math.atan2(gradeY(x1) - gradeY(x0), L), d = L > 60 ? 2.7 : L > 30 ? 2.0 : 1.2, sch = S.spans[s];
    for (const gz of [-23.5, -4.5, 4.5, 23.5]) { addPart("oldWeb", BOX, MAT.steelOld, V3(xm, y - 0.5 - d / 2, OLD.z + gz * FT), 0, V3(L, d, 0.02), INFO.oldSpan, sch.steel, { rz: pitch });
      addPart("oldFl", BOX, MAT.steelOld, V3(xm, y - 0.5 - d, OLD.z + gz * FT), 0, V3(L, 0.05, 0.45), INFO.oldSpan, sch.steel, { rz: pitch }); }
    addPart("oldDeck", BOX, MAT.concOld, V3(xm, y - 0.25, OLD.z), 0, V3(L, 0.45, OLD.w), INFO.oldSpan, sch.deck, { rz: pitch });
    for (const e of [-1, 1]) addPart("oldRail", BOX, MAT.concOld, V3(xm, y + 0.4, OLD.z + e * (OLD.w / 2 - 0.25)), 0, V3(L, 0.8, 0.4), INFO.oldSpan, sch.deck, { rz: pitch });
    addPart("oldRail", BOX, MAT.concOld, V3(xm, y + 0.35, OLD.z), 0, V3(L, 0.7, 0.5), INFO.oldSpan, sch.deck, { rz: pitch }); } }

// ---------- the schedule ----------
// Attested (cards say "known"): bids July 15, 2022; contracts executed Aug 23, 2022; first substructure pours February 2023; first river shaft
// June 2023; first girders late November 2023; first river deck pour late March 2024; last EB girder July 21, 2024; EB traffic onto the new
// bridge December 8, 2024; WB traffic onto it January 3-4, 2025; last WB girder May 2026; ribbon cutting November 9, 2026; WB open about
// November 22, 2026; three lanes each way spring 2027. Low water held up three Missouri-side piers from August 2023 to April 2024.
// Inferred: the order and dates of each pier and span between those milestones, and the old bridge's demolition through 2025.
const span = (a, b) => ({ a, b });
function makeSchedule() {
  const mo = 1 / 12;
  // EB piers: Missouri bank and the island from February 2023; the river piers from June 2023, east to west; piers 3-5 after the low water
  const EBp = []; for (let p = 1; p <= 25; p++) { let a;
    if (p <= 2) a = D(2023, 2, 15) + (p - 1) * mo; else if (p >= 18) a = D(2023, 2, 1) + (25 - p) * 0.6 * mo; else if (p <= 5) a = D(2024, 4, 1) + (p - 3) * 0.6 * mo; else a = D(2023, 6, 1) + (17 - p) * 0.6 * mo;
    const sh = span(a, a + 1.6 * mo), tr = span(sh.b, sh.b + 0.9 * mo), co = span(tr.b, tr.b + 0.5 * mo), ca = span(co.b, co.b + 0.9 * mo); EBp.push({ shafts: sh, transfer: tr, columns: co, cap: ca }); }
  // EB girders: the island spans first (late November 2023), then the river from the east, the westernmost spans last (to July 21, 2024)
  const EBs = []; for (let s = 0; s < NS; s++) { let a;
    if (s >= 17) a = D(2023, 11, 25) + (25 - s) * 0.42 * mo; else if (s >= 5) a = D(2024, 3, 5) + (16 - s) * 0.3 * mo; else a = D(2024, 6, 20) + (4 - s) * 0.2 * mo;
    const g = span(a, a + 0.5 * mo), unit = B.units.findIndex(([u0, u1]) => s >= u0 && s < u1), dk = [D(2024, 8, 20), D(2024, 7, 25), D(2024, 6, 15), D(2024, 3, 25), D(2024, 9, 5)][unit] + ((s % 3) * 0.2) * mo;
    const fo = span(Math.max(g.b, dk - 1.2 * mo), dk - 0.4 * mo), re = span(dk - 0.8 * mo, dk), de = span(dk, dk + 0.1 * mo), pa = span(dk + 1.2 * mo, dk + 1.8 * mo); EBs.push({ girders: g, forms: fo, rebar: re, deck: de, parapet: pa }); }
  SCH.EB = { piers: EBp, spans: EBs, abut: [span(D(2023, 2, 1), D(2023, 5, 15)), span(D(2023, 3, 1), D(2023, 7, 15))] };
  // the old bridge comes down after all traffic is on the new EB bridge (January 2025): decks first, then girders cut up onto barges, then piers
  const n = OLD.spans.length, OLDs = [], OLDp = []; for (let s = 0; s < n; s++) { const f = s / n, a = D(2025, 1, 20) + f * 5 * mo; OLDs.push({ deck: span(-1e9, a), steel: span(-1e9, a + 1.5 * mo) }); }
  for (let k = 0; k <= n; k++) OLDp.push(span(-1e9, D(2025, 4, 1) + (k / n) * 5 * mo));
  SCH.old = { spans: OLDs, piers: OLDp };
  // WB: piers through 2025 as the old bridge clears; girders November 2025 to May 2026; deck and parapets through October 2026
  const WBp = []; for (let p = 1; p <= 25; p++) { let a; if (p >= 18) a = D(2025, 3, 1) + (25 - p) * 0.6 * mo; else if (p <= 2) a = D(2025, 4, 1) + (p - 1) * mo; else a = D(2025, 5, 1) + (17 - p) * 0.45 * mo;
    const sh = span(a, a + 1.5 * mo), tr = span(sh.b, sh.b + 0.9 * mo), co = span(tr.b, tr.b + 0.5 * mo), ca = span(co.b, co.b + 0.9 * mo); WBp.push({ shafts: sh, transfer: tr, columns: co, cap: ca }); }
  const WBs = []; for (let s = 0; s < NS; s++) { let a; if (s >= 17) a = D(2025, 11, 10) + (25 - s) * 0.3 * mo; else if (s >= 3) a = D(2026, 1, 20) + (16 - s) * 0.22 * mo; else a = D(2026, 4, 25) + (2 - s) * 0.2 * mo;
    const g = span(a, a + 0.45 * mo), unit = B.units.findIndex(([u0, u1]) => s >= u0 && s < u1), dk = [D(2026, 8, 20), D(2026, 7, 20), D(2026, 6, 10), D(2026, 4, 15), D(2026, 9, 1)][unit] + ((s % 3) * 0.2) * mo;
    const fo = span(Math.max(g.b, dk - 1.2 * mo), dk - 0.4 * mo), re = span(dk - 0.8 * mo, dk), de = span(dk, dk + 0.1 * mo), pa = span(dk + 1.2 * mo, dk + 1.8 * mo); WBs.push({ girders: g, forms: fo, rebar: re, deck: de, parapet: pa }); }
  SCH.WB = { piers: WBp, spans: WBs, abut: [span(D(2025, 4, 1), D(2025, 7, 1)), span(D(2025, 3, 15), D(2025, 6, 15))] }; }
makeSchedule(); bridgeParts("EB", Z_EB); bridgeParts("WB", Z_WB); oldParts();

// build the instanced meshes; a part shows when the date is inside its window (built: after its start; "during": only while it is going on;
// old parts: until their end)
const IM = []; for (const k in KINDS) { const K = KINDS[k], im = new THREE.InstancedMesh(K.geo, K.mat, K.items.length); im.frustumCulled = false; im.userData.kind = K; im.castShadow = !IS_HEADSET; im.receiveShadow = true; scene.add(im); IM.push(im); K.im = im; }
let HIDE_FEAT = false;
function partShown(it, t) { if (it.feat && HIDE_FEAT) return false; const s = it.sched; if (!s) return true; if (it.during) return t >= s.a && t < s.b; if (s.a < -1e8) return t < s.b; if (it.k !== undefined) return t >= s.a + (s.b - s.a) * it.k; return t >= s.a + (s.b - s.a) * 0.15; }
let XRAY = false;
function applyDate(t) { for (const im of IM) { const K = im.userData.kind; K.items.forEach((it, i) => im.setMatrixAt(i, partShown(it, t) ? it.m : ZERO)); im.instanceMatrix.needsUpdate = true; } }

// ---------- the people and machines at work: placed each time the date changes, at whatever is being built ----------
const EQ = new THREE.Group(); scene.add(EQ);
function lattice(len, w, mat) { const g = new THREE.Group(); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const c = new THREE.Mesh(BOX, mat); c.scale.set(0.12, len, 0.12); c.position.set(a * w / 2, len / 2, b * w / 2); g.add(c); }
  for (let k = 0; k < len / w; k++) for (const s of [-1, 1]) { const d = new THREE.Mesh(BOX, mat); d.scale.set(0.06, w * 1.42, 0.06); d.position.set(s * w / 2, k * w + w / 2, 0); d.rotation.x = Math.PI / 4 * (k % 2 ? 1 : -1); g.add(d); } return g; }
function crawlerCrane(boomDeg = 62, len = 55) { const g = new THREE.Group(), body = new THREE.Mesh(BOX, MAT.crane); body.scale.set(5, 2.6, 4.2); body.position.y = 2.4; g.add(body);
  for (const s of [-1, 1]) { const tr = new THREE.Mesh(BOX, MAT.craneDark); tr.scale.set(8, 1.2, 1.3); tr.position.set(0, 0.6, s * 2.4); g.add(tr); }
  const cab = new THREE.Mesh(BOX, MAT.glass); cab.scale.set(1.6, 1.8, 1.4); cab.position.set(2.6, 3.0, -1.6); g.add(cab); const cw = new THREE.Mesh(BOX, MAT.craneDark); cw.scale.set(1.8, 2.6, 4); cw.position.set(-3.2, 3.0, 0); g.add(cw);
  const boom = lattice(len, 1.6, MAT.crane); boom.position.set(2, 3, 0); boom.rotation.z = -(90 - boomDeg) * DEG; g.add(boom); g.userData.tip = () => boom.localToWorld(V3(0, len, 0)); g.userData.boom = boom; g.userData.len = len;
  const line = new THREE.Mesh(BOX, MAT.craneDark); line.scale.set(0.05, 1, 0.05); g.add(line); g.userData.line = line; return g; }
function deckBarge(L = 60, W = 16) { const g = new THREE.Group(), h = new THREE.Mesh(BOX, MAT.barge); h.scale.set(L, 3, W); h.position.y = 0.3; g.add(h); const d = new THREE.Mesh(BOX, MAT.bargeDeck); d.scale.set(L - 0.4, 0.1, W - 0.4); d.position.y = 1.85; g.add(d);
  for (const [a, b] of [[-1, -1], [1, 1]]) { const sp = new THREE.Mesh(CYL8, MAT.craneDark); sp.scale.set(0.7, 16, 0.7); sp.position.set(a * (L / 2 - 1), 1.5, b * (W / 2 - 1)); g.add(sp); } return g; }   // spuds: pipes dropped to the riverbed to hold the barge
function towboat() { const g = new THREE.Group(), h = new THREE.Mesh(BOX, MAT.white); h.scale.set(18, 2.4, 7); h.position.y = 0.6; g.add(h); const c = new THREE.Mesh(BOX, MAT.white); c.scale.set(6, 3, 5.5); c.position.set(-2, 3.2, 0); g.add(c);
  const p = new THREE.Mesh(BOX, MAT.teal); p.scale.set(4, 2.2, 5); p.position.set(-2, 5.6, 0); g.add(p); const gl = new THREE.Mesh(BOX, MAT.glass); gl.scale.set(4.1, 1.0, 5.1); gl.position.set(-2, 5.9, 0); g.add(gl); return g; }
function drillRig() { const g = new THREE.Group(), base = new THREE.Mesh(BOX, MAT.yellow); base.scale.set(4, 2, 4); base.position.y = 1; g.add(base); const mast = lattice(18, 1.0, MAT.yellow); mast.position.set(0, 2, 0); g.add(mast);
  const kelly = new THREE.Mesh(CYL8, MAT.craneDark); kelly.scale.set(0.5, 16, 0.5); kelly.position.set(0, 9, 0); g.add(kelly); return g; }
function template(len = 20) { const g = new THREE.Group(); for (const s of [-1, 1]) { const b = new THREE.Mesh(BOX, MAT.craneDark); b.scale.set(len, 0.8, 0.5); b.position.set(0, 3, s * 2.2); g.add(b); }
  for (const a of [-1, 1]) for (const s of [-1, 1]) { const p = new THREE.Mesh(CYL8, MAT.casing); p.scale.set(0.8, 14, 0.8); p.position.set(a * len / 2, -3, s * 2.2); g.add(p); } return g; }   // pipe-pile template holding the casings in place
function shoringTower(h) { const g = lattice(h, 2.4, MAT.yellow); return g; }
function excavator() { const g = new THREE.Group(), b = new THREE.Mesh(BOX, MAT.yellow); b.scale.set(4, 2, 3); b.position.y = 2; g.add(b); for (const s of [-1, 1]) { const tr = new THREE.Mesh(BOX, MAT.craneDark); tr.scale.set(5, 1, 0.9); tr.position.set(0, 0.5, s * 1.4); g.add(tr); }
  const a1 = new THREE.Mesh(BOX, MAT.yellow); a1.scale.set(6, 0.6, 0.6); a1.position.set(3.5, 4, 0); a1.rotation.z = 0.5; g.add(a1); const a2 = new THREE.Mesh(BOX, MAT.yellow); a2.scale.set(4, 0.5, 0.5); a2.position.set(7, 3.2, 0); a2.rotation.z = -1.0; g.add(a2);
  const h = new THREE.Mesh(CYL8, MAT.craneDark); h.scale.set(0.4, 1.6, 0.4); h.position.set(8.2, 1.3, 0); g.add(h); return g; }
function worker() { const g = new THREE.Group(), b = new THREE.Mesh(BOX, new THREE.MeshStandardMaterial({ color: 0xd8f028, roughness: 0.7 })); b.scale.set(0.45, 0.65, 0.3); b.position.y = 1.15; g.add(b);
  const l = new THREE.Mesh(BOX, M(0x2a3a5a)); l.scale.set(0.4, 0.8, 0.25); l.position.y = 0.4; g.add(l); const hd = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), M(0xb08060)); hd.position.y = 1.62; g.add(hd);
  const hat = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 4, 0, TAU, 0, Math.PI / 2), MAT.white); hat.position.y = 1.66; g.add(hat); return g; }
// pools
const POOL = { crane: [], barge: [], tug: [], drill: [], template: [], shoring: [], exc: [], worker: [] };
function take(kindName, make) { const P = POOL[kindName]; let o = P.find(q => !q.visible); if (!o) { o = make(); EQ.add(o); P.push(o); } o.visible = true; return o; }
const EQ_INFO = {
  crane: ["Crawler crane", "Lattice-boom crawler cranes did the heavy lifting: setting casings and reinforcing cages, pouring concrete by bucket, and lifting the girders. In the river they worked from deck barges; on the island, from the ground, sometimes two together on one girder. Which models were used is not documented. (Photos; equipment list in Construction Equipment Guide.)", "known"],
  barge: ["Deck barge", "Deck barges were the work platforms on the river: the permit allowed no causeways and no cofferdams, so everything was done from the water. Steel pipes (spuds) dropped through the barge's corners into the riverbed hold it still against the current. (404 permit; photos.)", "known"],
  tug: ["Towboat", "Towboats moved the barges of equipment, steel and concrete between the piers and the work pads on the banks. (Photos.)", "known"],
  drill: ["Drill rig", "Drilling the shafts: the casing set in a pipe-pile template, the soil inside cleaned out, then the rock socket drilled to depth with a rotating tool, the cuttings lifted out. The contractor's fleet included several drill rigs, among them a Wirth pile-top rig. (Construction Equipment Guide; special provisions.)", "known"],
  template: ["Pile template", "A steel frame on pipe piles, set at each river pier to hold the 9-ft casings exactly in place while they were driven and drilled. (Photos, May 2023.)", "inferred"],
  shoring: ["Shoring tower", "A temporary tower holding up girder ends at a field splice until the whole span is bolted together. (Photos.)", "inferred"],
  exc: ["Excavator with breaker", "Taking down the old bridge without explosives and without dropping anything in the river: the deck cut into pieces from the bridge itself, the girders cut and lifted onto barges, the piers broken down to the riverbed by excavators with hydraulic breakers working from barges. (IDOT memo in the 404 permit file, 2021; the method planned, the actual work not documented.)", "inferred"],
  worker: ["Ironworkers, carpenters, operators", "The work was done under a Project Labor Agreement with Illinois union trades: ironworkers for the steel and reinforcing, carpenters for the forms, operating engineers on the cranes and drills, laborers and cement masons for the concrete. The size of the workforce is not documented.", "inferred"] };
let eqKey = "";
function placeEquipment(t, force) { const key = Math.round(t * 120) + "|" + Math.round(P_.x / 200); if (key === eqKey && !force) return; eqKey = key; for (const k in POOL) POOL[k].forEach(o => o.visible = false);
  const W = [];   // [x, z, what]
  for (const br of ["EB", "WB"]) { const zc = br === "EB" ? Z_EB : Z_WB, S = SCH[br];
    S.piers.forEach((P, i) => { const p = i + 1, x = supX(p, zc), wet = B.piers[i][3] < EL0 - 1; for (const [st, what] of [[P.shafts, "drill"], [P.transfer, "form"], [P.columns, "form"], [P.cap, "form"]]) if (t >= st.a && t < st.b) W.push({ x, z: zc, wet, what, p }); });
    S.spans.forEach((P, s) => { const xm = (supX(s, zc) + supX(s + 1, zc)) / 2, wet = groundY(xm, zc) < 0; if (t >= P.girders.a && t < P.girders.b) W.push({ x: xm, z: zc, wet, what: "girder", s }); if (t >= P.forms.a && t < P.deck.b) W.push({ x: xm, z: zc, wet, what: "deck", s }); }); }
  SCH.old.spans.forEach((P, s) => { const xm = (OLD.sup[s] + OLD.sup[s + 1]) / 2; if (t >= P.deck.b - 0.03 && t < P.steel.b) W.push({ x: xm, z: Z_WB, wet: groundY(xm, 0) < 0, what: "demo" }); });
  const cap = { drill: 6, form: 6, girder: 4, deck: 3, demo: 3 }, cnt = {}; W.sort((a, b) => Math.abs(a.x - P_.x) - Math.abs(b.x - P_.x));
  for (const w of W) { cnt[w.what] = (cnt[w.what] || 0) + 1; if (cnt[w.what] > cap[w.what]) continue; const off = w.z === Z_EB ? 1 : -1;   // the barge on the far side from the other bridge
    if (w.wet) { const b = take("barge", () => deckBarge()); b.position.set(w.x, 0, w.z + off * 22); b.rotation.y = 0; const c = take("crane", () => crawlerCrane()); c.position.set(w.x - 10, 2, w.z + off * 22); c.rotation.y = off > 0 ? Math.PI / 2 : -Math.PI / 2; c.userData.target = V3(w.x, 0, w.z);
      if (w.p && w.what === "drill") { const tp = take("template", () => template()); tp.position.set(w.x, 0, w.z); tp.rotation.y = -SKEW + Math.PI / 2; const d = take("drill", () => drillRig()); d.position.set(w.x, Y(415) + 0.5, w.z); }
      if (rnd() < 0.6 || w.what === "girder") { const tg = take("tug", () => towboat()); tg.position.set(w.x + 32, 0, w.z + off * 30); tg.rotation.y = 0.2; } }
    else { const c = take("crane", () => crawlerCrane(68, 45)); c.position.set(w.x - 6, groundY(w.x - 6, w.z + off * 18), w.z + off * 18); c.rotation.y = off > 0 ? Math.PI / 2 : -Math.PI / 2; c.userData.target = V3(w.x, 0, w.z); if (w.p && w.what === "drill") { const d = take("drill", () => drillRig()); d.position.set(w.x, groundY(w.x, w.z), w.z); } }
    if (w.what === "girder") { const h = gradeY(w.x) - 2.5, gy = w.wet ? 0 : groundY(w.x, w.z); const st = take("shoring", () => shoringTower(1)); st.scale.set(1, Math.max(1, h - gy), 1); st.position.set(w.x + 15, gy, w.z); }
    if (w.what === "demo") { const e = take("exc", () => excavator()); e.position.set(w.x, gradeY(w.x) + 0.2, w.z); e.rotation.y = Math.PI; }
    const n = w.what === "deck" ? 6 : 3; for (let k = 0; k < n; k++) { const wk = take("worker", () => worker()); const y = w.what === "deck" || w.what === "demo" || w.what === "girder" ? gradeY(w.x) : w.wet ? 2 : groundY(w.x, w.z); wk.position.set(w.x + (k - n / 2) * 3, y, w.z + (k % 2 ? 4 : -4)); wk.rotation.y = k; } }
  // the crane lines hang toward their work
  for (const c of POOL.crane) if (c.visible) { c.updateMatrixWorld(true); const tip = c.userData.tip(), L = c.userData.line, local = c.worldToLocal(tip.clone()); L.position.set(local.x, local.y / 2, local.z); L.scale.set(0.05, local.y, 0.05); } }

// ---------- traffic: on whichever bridge carries it on the date ----------
// Before December 8, 2024: both directions on the old bridge (two lanes each way). Then EB on the new EB bridge, WB on the old; from January
// 4, 2025, both directions on the new EB bridge (two 11-ft lanes each way, a temporary barrier between); from about November 22, 2026, each
// direction on its own new bridge; three lanes each way from spring 2027. (Special provisions; IDOT; 270mrb.com.)
function lanesAt(t) { const L = [];   // [z, direction +1 east / -1 west]
  if (t < D(2024, 12, 8)) { for (const z of [-7.5, -4]) L.push([OLD.z + z, -1]); for (const z of [4, 7.5]) L.push([OLD.z + z, 1]); }
  else if (t < D(2025, 1, 4)) { for (const z of [-7.5, -4]) L.push([OLD.z + z, -1]); for (const z of [-1.8, 1.8]) L.push([Z_EB + z, 1]); }
  else if (t < D(2026, 11, 22)) { for (const z of [-6.8, -3.6]) L.push([Z_EB + z, -1]); for (const z of [3.6, 6.8]) L.push([Z_EB + z, 1]); }
  else { const three = t >= D(2027, 4, 1); for (const z of three ? [-1.8, 1.8, 5.4] : [-1.8, 1.8]) { L.push([Z_WB - z, -1]); L.push([Z_EB + z, 1]); } }
  return L; }
const NCAR = IS_HEADSET ? 60 : 110, CARS = (() => { const g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), m = new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.3 }), im = new THREE.InstancedMesh(g, m, NCAR), c = new THREE.Color();
  const cars = []; for (let i = 0; i < NCAR; i++) { const truck = rnd() < 0.18; cars.push({ truck, s: rnd(), v: 26 + rnd() * 6, lane: i }); im.setColorAt(i, c.setHSL(rnd(), truck ? 0.1 : 0.5, truck ? 0.85 : 0.25 + rnd() * 0.5)); }
  im.instanceColor.needsUpdate = true; im.frustumCulled = false; scene.add(im); return { im, cars }; })();
function trafficStep(dt, t) { const L = lanesAt(t), x0 = -400, x1 = SUP[NS].x + 400, len = x1 - x0;
  CARS.cars.forEach((c, i) => { const ln = L[i % L.length]; c.s = (c.s + c.v * dt / len) % 1; const x = ln[1] > 0 ? x0 + c.s * len : x1 - c.s * len, y = x < SUP[0].x || x > SUP[NS].x ? gradeY(x) : gradeY(x);
    O3.position.set(x, y, ln[0]); O3.rotation.set(0, ln[1] > 0 ? 0 : Math.PI, 0); O3.scale.set(c.truck ? 16 : 4.6, c.truck ? 4 : 1.5, c.truck ? 2.6 : 1.9); O3.updateMatrix(); CARS.im.setMatrixAt(i, O3.matrix); });
  CARS.im.instanceMatrix.needsUpdate = true; }
// the approach roadways on embankments at each end
{ const mk = (xa, xb, z, w) => { const xm = (xa + xb) / 2, L = Math.abs(xb - xa), m = new THREE.Mesh(BOX, MAT.conc); m.scale.set(L, 0.5, w); m.position.set(xm, gradeY(xm) - 0.25, z); m.rotation.z = Math.atan2(gradeY(xb) - gradeY(xa), xb - xa); scene.add(m);
    const h = Math.max(0.5, gradeY(xm) - groundY(xm, z)), sh = new THREE.Shape(); sh.moveTo(-w / 2 - 2 * h, 0); sh.lineTo(w / 2 + 2 * h, 0); sh.lineTo(w / 2, h); sh.lineTo(-w / 2, h); sh.closePath();
    const e = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-L / 2, 0, 0), M(0x7a8a54, { roughness: 1 })); e.position.set(xm, gradeY(xm) - 0.5 - h, z); scene.add(e); };
  for (const z of [Z_WB, Z_EB]) { mk(-420, SUP[0].x - 1, z, 20); mk(SUP[NS].x + 1, SUP[NS].x + 420, z, 20); } }

// ---------- planning, on the site: the alternatives, the chosen design, the navigation openings, the borings ----------
// Five alignments drawn at the charrette (November 2016) and studied to June 2017 (Phase I report 2.8.4): Far North 370 ft north, Adjacent North
// 170 ft north, Existing, Adjacent South 140 ft south, Far South 420 ft south. The chosen one, D-S3: twin bridges, one adjacent south, one on
// the old line. The Coast Guard's three 220-ft navigation openings (letter of January 15, 2020).
const PLAN = new THREE.Group(); scene.add(PLAN);
// a callout in the scene, as on an engineering drawing: white lettering with a dark halo, a thin leader line down to a dot on the thing itself (anchored there; constant size on screen)
function label(text, col = "#f2b24a") { const c = document.createElement("canvas"); c.width = 1024; c.height = 256; const g = c.getContext("2d"); let fs = 58; g.font = `600 ${fs}px system-ui,-apple-system,Helvetica,sans-serif`; while (g.measureText(text).width > 980 && fs > 30) { fs -= 2; g.font = `600 ${fs}px system-ui,-apple-system,Helvetica,sans-serif`; }
  const x0 = 16, yT = 70, yD = 236; g.strokeStyle = "rgba(0,0,0,.55)"; g.lineWidth = 9; g.beginPath(); g.moveTo(x0, yT + 14); g.lineTo(x0, yD); g.stroke(); g.strokeStyle = col; g.lineWidth = 4; g.beginPath(); g.moveTo(x0, yT + 14); g.lineTo(x0, yD); g.stroke();
  g.fillStyle = "rgba(0,0,0,.55)"; g.beginPath(); g.arc(x0, yD, 13, 0, TAU); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(x0, yD, 9, 0, TAU); g.fill(); g.fillRect(x0 - 2, yT + 4, 4, 12);
  g.lineJoin = "round"; g.strokeStyle = "rgba(4,8,12,.8)"; g.lineWidth = 11; g.strokeText(text, x0 + 14, yT); g.fillStyle = "#fff"; g.fillText(text, x0 + 14, yT);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, toneMapped: false, sizeAttenuation: false })); s.scale.set(0.3, 0.075, 1); s.renderOrder = 80; s.center.set(x0 / 1024, (256 - yD) / 256); return s; }
const ALTS = [["Far North", -370], ["Adjacent North", -170], ["Existing", 0], ["Adjacent South", 140], ["Far South", 420]].map(([n, dz]) => { const m = new THREE.Mesh(BOX, n === "Adjacent South" ? MAT.ghost : MAT.ghostRed);
  m.scale.set(L_BRIDGE, 1.5, 18.5); m.position.set(L_BRIDGE / 2, gradeY(L_BRIDGE / 2) + 0.5, dz * FT); PLAN.add(m); for (const fx of [0.12, 0.5, 0.88]) { const lb = label(n + (n === "Adjacent South" ? " (chosen)" : ""), n === "Adjacent South" ? "#9ad0ff" : "#ffb89a"); lb.position.set(L_BRIDGE * fx, gradeY(L_BRIDGE * fx) + 9, dz * FT); m.add(lb); lb.position.sub(m.position); lb.position.divide(m.scale); lb.scale.divide(m.scale); } m.userData.info = [`Alternative alignment: ${n}`, `One of the five alignments drawn at the three-day design charrette of November 14-16, 2016 (led by FHWA with IDOT and MoDOT): ${n === "Existing" ? "rebuilding on the old bridge's line, reusing its piers" : Math.abs(dz) + " ft " + (dz < 0 ? "north" : "south") + " of the old bridge"}. ${n.startsWith("Far") ? "Dropped: the far north line ran into the Missouri Welcome Center, the far south into a landfill and a curved structure." : n === "Existing" ? "Dropped: reusing the old substructure would have locked in its span lengths, and strengthening its scoured footings for today's earthquake rules cost about as much as new piers." : n === "Adjacent South" ? "Chosen, as part of alternative D-S3: a new bridge here first, while traffic stays on the old one, then a second on the old line." : "Studied and dropped in favour of the adjacent south line."} (Phase I Project Report, 2018.)`, "known"]; return { m, n }; });
const CHOSEN = new THREE.Group(); PLAN.add(CHOSEN); for (const z of [Z_EB, Z_WB]) { const m = new THREE.Mesh(BOX, MAT.ghost); m.scale.set(L_BRIDGE, 2.4, B.deckWidth * FT); m.position.set(L_BRIDGE / 2, gradeY(L_BRIDGE / 2) - 1, z); m.userData.info = ["The chosen design (Phase I, July 2018)", "Alternative D-S3: twin bridges of steel plate girders, the eastbound one built first just south of the old bridge while traffic stays on the old one, then the old bridge removed and the westbound one built on its line; four lanes open throughout. Twins were cheaper than one wide bridge (which needed more bracing and an extra drilled shaft at each river pier) and could be inspected with the equipment the states have. Approved by FHWA as a Categorical Exclusion in July 2018. (Phase I Project Report; newsletter, December 2018.)", "known"]; CHOSEN.add(m); }
const NAVBOX = new THREE.Group(); PLAN.add(NAVBOX); for (const s of B.navSpans) { const x0 = supX(s - 1, (Z_EB + Z_WB) / 2), x1 = supX(s, (Z_EB + Z_WB) / 2), xm = (x0 + x1) / 2, h = Y(B.lowSteelNav);
  const m = new THREE.Mesh(BOX, MAT.nav); m.scale.set(220 * FT, h, 120); m.position.set(xm, h / 2, (Z_EB + Z_WB) / 2); m.userData.info = ["Navigation opening", "The Coast Guard required three navigation openings at least 220 ft wide here (spans 14, 15 and 16) and the low steel kept no lower than on the old bridge (about elevation 452.5): clearance of 23 ft 5 in over design high water, 44 ft 2 in over normal water. This reach is not commercially navigable (barges use the Chain of Rocks Canal and Lock 27 to the east, around the rock ledges and the low-water dam downstream); span 15 carries an 85-ft sign, DANGER DAM BLOCKS RIVER. (Coast Guard letter, January 15, 2020; plans, sheets 216-217, 224.)", "known"]; NAVBOX.add(m); }
// the boring barge: Phase II fieldwork from September 2018, initial borings January 2020, supplemental to 2021: 66 borings in all
const BORER = (() => { const g = new THREE.Group(), b = deckBarge(24, 9); g.add(b); const d = drillRig(); d.position.set(4, 2, 0); g.add(d); g.userData.info = ["Soil borings", "Before anything could be designed, the ground had to be known: 66 borings with rock cores (2018 and 2020-21, many drilled from a barge in the river) and 7 cone soundings, by SCI Engineering. They found soft silt, sand and gravel over limestone, its top 2 to 37 ft below the riverbed, dipping to the east: 391.5 ft at the west end, 340.7 at the deepest river pier, about 330 under the island. That set the depth of every drilled shaft. (Structure geotechnical report, rev. October 2021.)", "known"]; scene.add(g); return g; })();
function placePlanning(t) { const charrette = t >= D(2016, 11, 14) && t < D(2017, 6, 13); ALTS.forEach(A => A.m.visible = charrette); CHOSEN.visible = t >= D(2017, 6, 13) && t < D(2022, 8, 23); NAVBOX.visible = t >= D(2020, 1, 15) && t < D(2023, 6, 1);
  const bor = (t >= D(2018, 9, 1) && t < D(2018, 12, 15)) || (t >= D(2020, 1, 6) && t < D(2021, 6, 1)); BORER.visible = bor; if (bor) { const f = ((t - D(2018, 9, 1)) * 40) % 1, p = 3 + Math.floor(f * 15); BORER.position.set(supX(p, Z_EB) - 12, 0, Z_EB + 30); } }

// ---------- what happened: the record, by date ----------
const EVENTS = [
  [D(2015, 5, 4), "IDOT begins the study (Environmental Survey Request filed May 4, 2015), with MoDOT as partner. The 1966 bridge carries 51,000 vehicles a day; its crash rate is twice the Illinois interstate average.", "known"],
  [D(2016, 6, 30), "Public meeting no. 1 (June 30 in Granite City, July 13 in Florissant).", "known"],
  [D(2016, 10, 18), "Community Advisory Group meets: the problem statement.", "known"],
  [D(2016, 11, 14), "Three-day design charrette led by FHWA: five alignments, three ways of building the cross-section, six interchange designs. (Shown on the river now.)", "known"],
  [D(2017, 6, 13), "Findings: replace, don't rehabilitate; alternative D-S3, twin bridges, the first adjacent south. (Shown as ghosts.)", "known"],
  [D(2017, 11, 13), "Value Engineering study.", "known"],
  [D(2018, 1, 17), "Public meeting no. 2, Granite City: the preferred alternative.", "known"],
  [D(2018, 7, 11), "Phase I approved: design approval and the federal environmental clearance (a Categorical Exclusion).", "known"],
  [D(2018, 9, 1), "Phase II begins: survey, and borings from land and from a barge in the river.", "known"],
  [D(2020, 1, 15), "Coast Guard letter: three 220-ft navigation openings, low steel no lower than the old bridge. (Shown in green.)", "known"],
  [D(2020, 10, 1), "Type, Size and Location plan signed: 26 spans of steel plate girders, up to 236 ft.", "known"],
  [D(2020, 11, 16), "FHWA approves the re-evaluation: shoulders cut to 10 ft, profile lowered, less right-of-way. Cost estimate $246 million.", "known"],
  [D(2021, 10, 5), "Final geotechnical report: limestone 2 to 37 ft under the riverbed.", "known"],
  [D(2022, 3, 22), "Plans sealed: 875 sheets (Horner & Shifrin, Parsons).", "known"],
  [D(2022, 7, 1), "Army Corps 404 permit: no causeways, no cofferdams, no explosives, nothing dropped in the river.", "known"],
  [D(2022, 7, 15), "Bids opened: Walsh Construction $496.2 million; Massman/Traylor $576.4 million. (With MoDOT's Riverview Drive interchange, $531.7 million.)", "known"],
  [D(2022, 8, 23), "Contracts executed with Walsh Construction.", "known"],
  [D(2023, 2, 1), "Work begins on the island and the Missouri bank: access roads, work pads, the first drilled shafts and substructure pours.", "known"],
  [D(2023, 6, 1), "First drilled shafts in the river, from barges; the governors of Illinois and Missouri mark the start on June 13.", "known"],
  [D(2023, 8, 15), "Extremely low water: three piers near the Missouri bank can't be reached until April 2024.", "known"],
  [D(2023, 11, 25), "The first girders go up.", "known"],
  [D(2024, 3, 25), "The first deck pour over the river.", "known"],
  [D(2024, 7, 21), "The last eastbound girder.", "known"],
  [D(2024, 12, 8), "Eastbound traffic moves onto the new bridge.", "known"],
  [D(2025, 1, 4), "Westbound traffic joins it, by a crossover: the old bridge is closed and taken down, cut up from above and carried off on barges.", "known"],
  [D(2026, 5, 15), "The last westbound girder: 14.8 million pounds of steel, 296 girders, 1,669 cross frames, 74,745 bolts.", "known"],
  [D(2026, 11, 9), "Ribbon cutting.", "known"],
  [D(2026, 11, 22), "The westbound bridge opens (a week late, for expansion joint work).", "known"],
  [D(2027, 4, 1), "Three lanes each way.", "known"]];

// ---------- the screen: date, story, controls ----------
const css = document.createElement("style"); css.textContent = `
:root{--ink:#f3f5f7;--dim:#a7b4c0;--acc:#f2b24a;--glass:rgba(14,19,26,.62)}
#hud{position:fixed;left:0;top:0;z-index:3;padding:18px 26px 40px 22px;max-width:min(560px,46vw);color:var(--ink);font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;display:none;pointer-events:none;
  background:radial-gradient(130% 110% at 0 0,rgba(6,10,16,.78) 0,rgba(6,10,16,.55) 50%,rgba(6,10,16,0) 80%);text-shadow:0 1px 3px rgba(0,0,0,.6)}
#hud .d{font:300 34px/1.1 system-ui,-apple-system,sans-serif;letter-spacing:-.01em}
#hud .ph{display:inline-block;margin-top:6px;font:600 11.5px system-ui,sans-serif;letter-spacing:.09em;text-transform:uppercase;padding:3px 9px;border-radius:99px;color:#10151b;text-shadow:none}
#hud .lbl{margin-top:14px;font:600 11px system-ui,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:var(--acc)}
#hud .w{margin-top:3px;padding-left:12px;position:relative} #hud .w:before{content:"";position:absolute;left:0;top:.62em;width:5px;height:5px;border-radius:50%;background:var(--acc)}
#hud .ev{margin-top:8px;color:#dde4ea;font-size:13px} #hud .ev i{font-style:normal;color:var(--acc)} #hud .note{color:var(--dim);font-size:11.5px;margin-top:4px}
#bar{position:fixed;left:0;right:0;bottom:0;z-index:3;display:none;flex-direction:column;gap:8px;padding:30px 18px 12px;color:var(--ink);font:13px system-ui,-apple-system,sans-serif;
  background:linear-gradient(to top,rgba(6,10,16,.86) 0,rgba(6,10,16,.7) 55%,rgba(6,10,16,0) 100%)}
#bar .row{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
#tl{position:relative;height:46px;margin:0 6px;cursor:pointer;touch-action:none} #tl .trk{position:absolute;left:0;right:0;top:20px;height:6px;border-radius:3px;overflow:hidden;display:flex}
#tl .seg{height:100%;opacity:.85} #tl .tk{position:absolute;top:16px;width:1px;height:14px;background:rgba(255,255,255,.55)} #tl .tl{position:absolute;font-size:11px;color:var(--dim);white-space:nowrap;transform:translateX(-50%);cursor:pointer} #tl .tl:hover{color:var(--ink)}
#tl .tl.up{top:0} #tl .tl.dn{top:32px} #tl .head{position:absolute;top:13px;width:4px;height:20px;margin-left:-2px;border-radius:2px;background:#fff;box-shadow:0 0 0 2px rgba(0,0,0,.35),0 0 12px rgba(255,255,255,.5)}
#stp{display:flex;gap:4px;height:34px;align-items:stretch;margin:0 6px} #stp div{flex:1;border-radius:6px;background:rgba(255,255,255,.12);color:var(--dim);font:600 12px system-ui,sans-serif;display:flex;align-items:center;justify-content:center;cursor:pointer;transition:background .15s}
#stp div:hover{background:rgba(255,255,255,.24);color:var(--ink)} #stp div.on{background:var(--acc);color:#14181d} #stp div.done{background:rgba(242,178,74,.35);color:var(--ink)}
#bar .pp{width:42px;height:42px;border-radius:50%;border:0;background:var(--ink);color:#14181d;font-size:16px;cursor:pointer;display:flex;align-items:center;justify-content:center;flex:none}
#bar .pp:hover{background:#fff} #bar .chip{border:1px solid rgba(255,255,255,.28);background:rgba(255,255,255,.06);color:var(--ink);font:500 12.5px system-ui,sans-serif;padding:6px 12px;border-radius:99px;cursor:pointer}
#bar .chip:hover{background:rgba(255,255,255,.16)} #bar .chip.on{background:var(--ink);color:#14181d;border-color:var(--ink)}
#bar .seg3{display:flex;background:rgba(255,255,255,.1);border-radius:99px;padding:3px} #bar .seg3 button{border:0;background:none;color:var(--dim);font:600 12.5px system-ui,sans-serif;padding:6px 14px;border-radius:99px;cursor:pointer}
#bar .seg3 button.on{background:var(--ink);color:#14181d} #bar .seg3 button:hover:not(.on){color:var(--ink)}
#bar .spd{display:flex;align-items:center;gap:8px;color:var(--dim)} #bar .spd b{color:var(--ink);font-weight:500;min-width:118px}
#bar input[type=range]{-webkit-appearance:none;appearance:none;width:120px;height:4px;border-radius:2px;background:rgba(255,255,255,.3);outline:none}
#bar input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:14px;height:14px;border-radius:50%;background:var(--ink);cursor:pointer}
#bar select{background:rgba(255,255,255,.06);color:var(--ink);border:1px solid rgba(255,255,255,.28);border-radius:99px;padding:6px 10px;font:500 12.5px system-ui,sans-serif}
#bar select option{background:#1a222c} #bar .sp{flex:1}
#card{position:fixed;right:16px;top:16px;z-index:3;max-width:min(420px,38vw);background:var(--glass);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);color:var(--ink);font:14px/1.55 system-ui,-apple-system,sans-serif;
  padding:16px 18px 16px;border-radius:14px;display:none;box-shadow:0 10px 40px rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.08)} #card b{display:block;font:600 18px/1.25 system-ui,sans-serif;margin-right:20px}
#card .tag{display:inline-block;margin:6px 0 8px;font:600 10.5px system-ui,sans-serif;letter-spacing:.09em;text-transform:uppercase;padding:2px 8px;border-radius:99px;background:rgba(111,168,220,.25);color:#bcd8f2} #card .tag.inf{background:rgba(242,178,74,.22);color:#f6d08e}
#card .x{position:absolute;right:10px;top:8px;border:0;background:none;color:var(--dim);font-size:20px;cursor:pointer}
#xh{position:fixed;left:50%;top:50%;width:6px;height:6px;margin:-3px;background:rgba(255,255,255,.85);border-radius:50%;box-shadow:0 0 0 1.5px rgba(0,0,0,.35);z-index:2;pointer-events:none;display:none}`; document.head.appendChild(css);
const HUD = document.createElement("div"); HUD.id = "hud"; document.body.appendChild(HUD); const BAR = document.createElement("div"); BAR.id = "bar"; document.body.appendChild(BAR); const CARD = document.createElement("div"); CARD.id = "card"; document.body.appendChild(CARD); const XH = document.createElement("div"); XH.id = "xh"; document.body.appendChild(XH);
const SLIDER = document.createElement("input"); SLIDER.type = "range"; SLIDER.min = T0; SLIDER.max = T1; SLIDER.step = 0.001; SLIDER.oninput = () => setDate(+SLIDER.value);
let PLAY = false, SPV = 0.57, RATE = 0.08;   // the speed slider, 0-1, on a log scale: the dates run from a day to a year a second (RATE: years per second); a step's animation from a quarter to 4 times normal
function setSpeed(v) { SPV = clampN(v, 0, 1); RATE = Math.pow(10, -2.5626 * (1 - SPV)); SPD.value = SPV; SPL.textContent = speedName(); panelKey = ""; }
const aniSpeed = () => 0.25 * Math.pow(16, SPV);
function speedName() { if (typeof MODE !== "undefined" && MODE !== "explore") return `${aniSpeed() < 1 ? aniSpeed().toFixed(2) : aniSpeed().toFixed(1)}× normal`; const d = RATE * 365.25;
  return d < 1.5 ? "1 day a second" : d < 10 ? `${Math.round(d)} days a second` : d < 45 ? `${Math.round(d / 7)} weeks a second` : d < 340 ? `${Math.round(d / 30.4)} months a second` : "1 year a second"; }
const SPD = document.createElement("input"); SPD.type = "range"; SPD.min = 0; SPD.max = 1; SPD.step = 0.01;  SPD.oninput = () => setSpeed(+SPD.value); const SPL = document.createElement("b");
const JUMPS = [["2015 study", D(2015, 6, 1)], ["Charrette 2016", D(2016, 11, 20)], ["Chosen 2017", D(2017, 7, 1)], ["Borings 2018", D(2018, 10, 1)], ["Navigation 2020", D(2020, 2, 1)], ["Bids 2022", D(2022, 7, 20)],
  ["Shafts 2023", D(2023, 7, 15)], ["Girders 2024", D(2024, 4, 20)], ["Deck 2024", D(2024, 9, 1)], ["EB opens", D(2024, 12, 10)], ["Old bridge down", D(2025, 3, 15)], ["WB girders 2026", D(2026, 3, 1)], ["Done 2027", D(2027, 5, 1)]];
// yaw: 0 looks north (upstream), -90 east toward Illinois, 90 west toward Missouri
const PLACES = [["Missouri bank", -60, -70, "ground", -115 * DEG], ["On the river, at a pier", () => supX(9, Z_EB) - 25, Z_EB + 45, "water", -25 * DEG], ["Under the navigation spans", () => supX(14, Z_EB) + 30, Z_EB / 2, "water", 90 * DEG],
  ["On the deck", () => supX(12, Z_EB), Z_EB + 5, "deck", -90 * DEG], ["Chouteau Island", () => supX(21, Z_EB) + 30, Z_EB + 60, "ground", 45 * DEG], ["Above it all", () => supX(9, 0), 520, 170, 10 * DEG]];
let FLY = false, yaw = -100 * DEG, pitch = -0.05;
const P_ = V3(-60, 0, -70);
function buttons() { const modes = [["mExplore", "Explore freely", MODE === "explore"], ["mDesign", "How it was planned", MODE === "design"], ["mBuild", "How it is built", MODE === "build"]];
  if (MODE !== "explore") return [...modes, ["back", "◀ Back"], ["next", "Next ▶"], ["play", APAUSE ? "Play" : "Pause", APAUSE], ["slow", "Slower"], ["fast", "Faster"], ["fly", FLY ? "Flying" : "Walking", FLY], ["xray", XRAY ? "See-through: on" : "See-through", XRAY], ...seqList().map((S, i) => ["s" + i, `${i + 1}. ${S.t}`, i === STEP])];
  return [...modes, ["play", PLAY ? "Pause" : "Play", PLAY], ["slow", "Slower"], ["fast", "Faster"], ...JUMPS.map((j, i) => ["j" + i, j[0]]), ["fly", FLY ? "Flying" : "Walking", FLY], ["xray", XRAY ? "See-through river: on" : "See-through river", XRAY], ...PLACES.map((p, i) => ["p" + i, "Go: " + p[0]])]; }
function press(id) { if (id === "mExplore") startMode("explore"); else if (id === "mDesign") startMode("design"); else if (id === "mBuild") startMode("build"); else if (id === "back") gotoStep(STEP - 1); else if (id === "next") gotoStep(STEP + 1); else if (/^s\d+$/.test(id)) gotoStep(+id.slice(1));
  else if (id === "play") { if (MODE === "explore") PLAY = !PLAY; else APAUSE = !APAUSE; } else if (id === "slow") setSpeed(SPV - 0.1); else if (id === "fast") setSpeed(SPV + 0.1); else if (/^j\d+$/.test(id)) setDate(JUMPS[+id.slice(1)][1]);
  else if (id === "fly") FLY = !FLY; else if (id === "xray") { XRAY = !XRAY; setXray(); } else if (/^p\d+$/.test(id)) goPlace(PLACES[+id.slice(1)]); drawBar(); panelKey = ""; }
// the dock at the bottom: the timeline (phases in colour, milestones marked; click or drag to set the date) or, in a guided mode, the steps; then the controls
const PHASES = [[T0, "Study (Phase I)", "#6fa8dc"], [D(2018, 7, 11), "Design (Phase II)", "#8e9fe0"], [D(2022, 7, 15), "Bids", "#c27ba0"], [D(2022, 8, 23), "Getting ready", "#b4a7d6"], [D(2023, 2, 1), "Building eastbound", "#e69138"],
  [D(2024, 12, 8), "Old bridge down; westbound piers", "#cc5a3a"], [D(2025, 11, 1), "Building westbound", "#f1c232"], [D(2026, 11, 22), "Finished", "#6aa84f"]];
const phaseAt = t => { let k = 0; PHASES.forEach((P, i) => { if (t >= P[0]) k = i; }); return PHASES[k]; };
const tlX = t => (t - T0) / (T1 - T0) * 100;
let TL = null, TLH = null;
function buildTimeline() { const d = document.createElement("div"); d.id = "tl"; const trk = document.createElement("div"); trk.className = "trk"; d.appendChild(trk);
  PHASES.forEach((P, i) => { const e = document.createElement("div"); e.className = "seg"; e.style.background = P[2]; e.style.width = (tlX(i + 1 < PHASES.length ? PHASES[i + 1][0] : T1) - tlX(P[0])) + "%"; e.title = P[1]; trk.appendChild(e); });
  const tw = Math.max(400, innerWidth - 48), ends = { up: -1e9, dn: -1e9 };   // labels above or below the track, wherever they don't collide
  JUMPS.forEach(([n, t], i) => { const k = document.createElement("div"); k.className = "tk"; k.style.left = tlX(t) + "%"; d.appendChild(k); const px = tlX(t) / 100 * tw, hw = n.length * 3.4 + 6, rowN = px - hw > ends.up ? "up" : px - hw > ends.dn ? "dn" : null; k.title = n; k.style.cursor = "pointer"; k.onpointerdown = e => { e.stopPropagation(); setDate(t); }; if (!rowN) return; ends[rowN] = px + hw; const l = document.createElement("div"); l.className = "tl " + rowN; l.style.left = tlX(t) + "%"; l.textContent = n; l.onpointerdown = e => { e.stopPropagation(); setDate(t); }; d.appendChild(l); });
  TLH = document.createElement("div"); TLH.className = "head"; d.appendChild(TLH);
  const at = e => { const r = d.getBoundingClientRect(); setDate(T0 + clampN((e.clientX - r.left) / r.width, 0, 1) * (T1 - T0)); };
  d.onpointerdown = e => { e.stopPropagation(); d.setPointerCapture(e.pointerId); at(e); d.onpointermove = at; }; d.onpointerup = () => d.onpointermove = null; TL = d; }
function tlUpdate() { if (TLH) TLH.style.left = tlX(NOW) + "%"; }
const PLAY_ICON = "&#9654;", PAUSE_ICON = "&#10074;&#10074;";
function drawBar() { BAR.innerHTML = ""; const r1 = document.createElement("div"), r2 = document.createElement("div"); r2.className = "row";
  if (MODE === "explore") { if (!TL) buildTimeline(); r1.appendChild(TL); tlUpdate(); }
  else { r1.id = "stp"; seqList().forEach((S, i) => { const c = document.createElement("div"); c.textContent = i + 1; c.title = S.t; c.className = i === STEP ? "on" : i < STEP ? "done" : ""; c.onclick = e => { e.stopPropagation(); gotoStep(i); }; r1.appendChild(c); }); }
  const btn = (cls, html, fn, title) => { const b = document.createElement("button"); b.className = cls; b.innerHTML = html; if (title) b.title = title; b.onclick = e => { e.stopPropagation(); fn(); }; return b; };
  const playing = MODE === "explore" ? PLAY : !APAUSE; r2.appendChild(btn("pp", playing ? PAUSE_ICON : PLAY_ICON, () => press("play"), playing ? "Pause (Space)" : "Play (Space)"));
  if (MODE !== "explore") { r2.appendChild(btn("chip", "&#9664; Back", () => press("back"))); r2.appendChild(btn("chip", "Next &#9654;", () => press("next"))); }
  const sp = document.createElement("div"); sp.className = "spd"; sp.append(MODE === "explore" ? "Speed" : "Animation", SPD, SPL); r2.appendChild(sp);
  const seg = document.createElement("div"); seg.className = "seg3"; for (const [id, lab, m] of [["mExplore", "Explore", "explore"], ["mDesign", "How it was planned", "design"], ["mBuild", "How it is built", "build"]]) { const b = btn(MODE === m ? "on" : "", lab, () => press(id)); seg.appendChild(b); } r2.appendChild(seg);
  const gap = document.createElement("div"); gap.className = "sp"; r2.appendChild(gap);
  if (MODE === "explore") { const se = document.createElement("select"); se.innerHTML = `<option value="">Go to…</option>` + PLACES.map((P, i) => `<option value="${i}">${P[0]}</option>`).join(""); se.onchange = () => { if (se.value !== "") goPlace(PLACES[+se.value]); se.value = ""; }; se.onclick = e => e.stopPropagation(); r2.appendChild(se); }
  r2.appendChild(btn("chip" + (FLY ? " on" : ""), FLY ? "Flying" : "Fly", () => press("fly"), "F")); r2.appendChild(btn("chip" + (XRAY ? " on" : ""), "See through the river", () => press("xray"), "X"));
  BAR.append(r1, r2); SPL.textContent = speedName(); if (typeof layoutCam === "function") layoutCam(); }
function goPlace(P) { const x = typeof P[1] === "function" ? P[1]() : P[1], z = P[2], mode = P[3]; P_.x = x; P_.z = z; FLY = typeof mode === "number"; P_.y = FLY ? mode : standY(x, z); yaw = P[4]; pitch = FLY ? -0.35 : -0.02; if (renderer.xr.isPresenting) vrYaw = yaw; drawBar(); }
function setXray() { WATER.material.uniforms.uA.value = XRAY ? 0.25 : 0.97; TERRAIN.material.opacity = XRAY ? 0.35 : 1; TERRAIN.material.depthWrite = !XRAY; ROCK.visible = XRAY; }
// the ground on Chouteau Island near the line: as it was until the work began (early 2023), cleared and graded after (photos)
let terrainWork = null; function terrainForDate(t) { const w = t >= D(2023, 1, 1); if (w === terrainWork) return; terrainWork = w; const G = TERRAIN.geometry; G.attributes.color.array.set(w ? G.userData.work : G.userData.nat); G.attributes.color.needsUpdate = true; }
function setDate(t) { NOW = clampN(t, T0, T1); applyDate(NOW); terrainForDate(NOW); placeEquipment(NOW); placePlanning(NOW); SLIDER.value = NOW; tlUpdate(); panelKey = ""; }
function currentEvents(t) { const past = EVENTS.filter(e => e[0] <= t); return past.slice(-3); }
function phaseName(t) { return phaseAt(t)[1]; }
function drawHUD() { HUD.style.display = MODE === "explore" && started ? "block" : "none"; const ev = currentEvents(NOW).slice(-2), now = activeWork(NOW), P = phaseAt(NOW);
  HUD.innerHTML = `<div class="d">${fmtDate(NOW)}</div><span class="ph" style="background:${P[2]}">${P[1]}</span><div class="lbl">Happening now</div>${now.map(w => `<div class="w">${w}</div>`).join("")}<div class="note">Milestones documented; which pier or span when is inferred.</div>` + ev.map(e => `<div class="ev"><i>${fmtDate(e[0])}</i> — ${e[1]}</div>`).join(""); }
function showCard(info) { if (!info) { CARD.style.display = "none"; cardInfo = null; panelKey = ""; return; } CARD.innerHTML = `<button class="x" title="Close">&times;</button><b>${info[0]}</b><span class="tag${info[2] === "known" ? "" : " inf"}">${info[2] === "known" ? "Documented" : "Inferred: how it was very likely done"}</span><div>${info[1]}</div>`;
  CARD.querySelector(".x").onclick = e => { e.stopPropagation(); showCard(null); }; CARD.style.display = "block"; cardInfo = info; panelKey = ""; }
let cardInfo = null;

// ---------- pointing at things ----------
const RC = new THREE.Raycaster(); RC.far = 3000;
function pick(origin, dir) { RC.set(origin, dir); const hits = RC.intersectObjects([...IM, CARS.im, EQ, PLAN, BORER], true); for (const h of hits) { if (!h.object.visible) continue;
    if (h.object.isInstancedMesh && h.object.userData.kind) { const it = h.object.userData.kind.items[h.instanceId]; if (it && partShown(it, NOW)) return it.info; continue; }
    if (h.object === CARS.im) return ["Traffic", "I-270 carried over 51,000 vehicles a day here when the study began (2015), 18% of them trucks, and is expected to carry 69,000 by 2045. The contract kept two lanes open each way on weekdays from 5 AM to 9 PM throughout; closures went to weekend nights. (Phase I report; 270mrb.com.)", "known"];
    let o = h.object; while (o && !o.userData.info && o.parent) { if (POOL.crane.includes(o)) return EQ_INFO.crane; if (POOL.barge.includes(o)) return EQ_INFO.barge; if (POOL.tug.includes(o)) return EQ_INFO.tug; if (POOL.drill.includes(o)) return EQ_INFO.drill; if (POOL.template.includes(o)) return EQ_INFO.template; if (POOL.shoring.includes(o)) return EQ_INFO.shoring; if (POOL.exc.includes(o)) return EQ_INFO.exc; if (POOL.worker.includes(o)) return EQ_INFO.worker; o = o.parent; }
    if (o && o.userData.info) return o.userData.info; } return null; }

// ---------- moving about ----------
const keys = {}; addEventListener("keydown", e => { keys[e.code] = true; if (!started) begin(); if (e.code === "Space") { e.preventDefault(); press("play"); } if (e.code === "KeyF") press("fly"); if (e.code === "KeyX") press("xray"); if (e.code === "Period") { if (MODE === "explore") setDate(NOW + 1 / 52); else gotoStep(STEP + 1); } if (e.code === "Comma") { if (MODE === "explore") setDate(NOW - 1 / 52); else gotoStep(STEP - 1); } if (e.code === "BracketRight") setSpeed(SPV + 0.1); if (e.code === "BracketLeft") setSpeed(SPV - 0.1); });
addEventListener("keyup", e => keys[e.code] = false);
let drag = null; renderer.domElement.addEventListener("pointerdown", e => { begin(); drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; });
addEventListener("pointermove", e => { if (!drag) return; yaw -= (e.clientX - drag.x) * 0.004; pitch = clampN(pitch - (e.clientY - drag.y) * 0.004, -1.5, 1.5); drag.x = e.clientX; drag.y = e.clientY; });
addEventListener("pointerup", e => { if (drag && Math.abs(e.clientX - drag.x0) + Math.abs(e.clientY - drag.y0) < 5) { const v = new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1), r = new THREE.Raycaster(); r.setFromCamera(v, camera); showCard(pick(r.ray.origin, r.ray.direction)); } drag = null; });
renderer.domElement.addEventListener("wheel", e => { camera.fov = clampN(camera.fov * Math.exp(e.deltaY * 0.001), 10, 90); camera.updateProjectionMatrix(); e.preventDefault(); }, { passive: false });
// where you can stand: the ground, the water's surface (as from a boat), or a deck that has been poured
function standY(x, z) { if (x < -5000) return 0;   // the rooms of i270_plan.js, far off the map, floors at 0
  let y = Math.max(groundY(x, z), WATER.position.y);   // the river's surface (lowered or raised in some planning steps) for (const [br, zc] of [["EB", Z_EB], ["WB", Z_WB]]) { const w = B.deckWidth * FT / 2; if (Math.abs(z - zc) < w && x > SUP[0].x && x < SUP[NS].x) { const s = SUP.findIndex((S, k) => k > 0 && x < supX(k, z)) - 1; if (s >= 0 && NOW >= SCH[br].spans[s].deck.b) y = Math.max(y, gradeY(x)); } }
  if (Math.abs(z - OLD.z) < OLD.w / 2 && x > OLD.sup[0] && x < OLD.sup[OLD.sup.length - 1]) { const s = OLD.sup.findIndex(v => v > x) - 1; if (s >= 0 && NOW < SCH.old.spans[s].deck.b) y = Math.max(y, gradeY(x)); }
  if (x < SUP[0].x || x > SUP[NS].x) for (const zc of [Z_EB, Z_WB]) if (Math.abs(z - zc) < 10 && Math.abs(x - (x < 0 ? -210 : SUP[NS].x + 210)) < 210) y = Math.max(y, gradeY(x)); return y; }

// ---------- headset ----------
let vrYaw = 0, started = false;
const PANEL = (() => { const c = document.createElement("canvas"); c.width = 1024; c.height = 1024; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const me = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthTest: false })); me.renderOrder = 90; me.visible = false; return { c, t, me }; })();
let PBTN = [], HOVER = null, panelKey = "";
function wrap(g, text, x, y, w, lh) { let line = ""; for (const wd of text.split(" ")) { if (g.measureText(line + wd).width > w) { g.fillText(line, x, y); line = ""; y += lh; } line += wd + " "; } g.fillText(line, x, y); return y; }
function drawPanel() { const key = [Math.floor(NOW * 365), HOVER, PLAY, APAUSE, SPV, FLY, XRAY, MODE, STEP, CAPTION_TEXT, cardInfo && cardInfo[0]].join(); if (key === panelKey) return; panelKey = key; const g = PANEL.c.getContext("2d"), F = (w, z) => `${w} ${z}px system-ui,-apple-system,Helvetica,sans-serif`;
  g.clearRect(0, 0, 1024, 1024); const bg = g.createLinearGradient(0, 0, 0, 1024); bg.addColorStop(0, "rgba(16,22,30,.96)"); bg.addColorStop(1, "rgba(22,30,40,.96)"); g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, 1024, 1024, 28); g.fill(); g.strokeStyle = "rgba(255,255,255,.12)"; g.lineWidth = 2; g.stroke();
  const P = phaseAt(NOW); g.fillStyle = "#f3f5f7"; g.font = F(300, 46); g.fillText(fmtDate(NOW), 28, 64); g.font = F(600, 17); const pw = g.measureText(P[1].toUpperCase()).width + 24; g.fillStyle = P[2]; g.beginPath(); g.roundRect(28, 80, pw, 28, 14); g.fill(); g.fillStyle = "#10151b"; g.fillText(P[1].toUpperCase(), 40, 100);
  g.fillStyle = "#a7b4c0"; g.font = F(500, 19); g.fillText(speedName(), 28 + pw + 16, 101);
  PBTN = []; const pill = (id, lab, x, y, w, h, on, small) => { PBTN.push({ id, x, y, w, h }); g.fillStyle = on ? "#f3f5f7" : HOVER === id ? "rgba(255,255,255,.22)" : "rgba(255,255,255,.08)"; g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill(); if (!on) { g.strokeStyle = "rgba(255,255,255,.25)"; g.lineWidth = 1.5; g.stroke(); }
    g.fillStyle = on ? "#14181d" : "#f3f5f7"; g.font = F(600, small ? 17 : 20); const tw = Math.min(g.measureText(lab).width, w - 16); g.fillText(lab, x + (w - tw) / 2, y + h / 2 + 7, w - 16); };
  const row = (items, y, h = 52, x0 = 24, W = 976, gap = 10) => { const tot = items.reduce((a, q) => a + (q[3] || 1), 0), unit = (W - gap * (items.length - 1)) / tot; let x = x0; for (const [id, lab, on, wt, small] of items) { const w = unit * (wt || 1); pill(id, lab, x, y, w, h, on, small); x += w + gap; } };
  row([["mExplore", "Explore", MODE === "explore"], ["mDesign", "How it was planned", MODE === "design", 1.5], ["mBuild", "How it is built", MODE === "build", 1.3]], 128);
  let y = 200; const playing = MODE === "explore" ? PLAY : !APAUSE;
  if (MODE === "explore") { const X0 = 28, X1 = 996, tx = t => X0 + (t - T0) / (T1 - T0) * (X1 - X0); PHASES.forEach((Q, i) => { g.fillStyle = Q[2]; g.fillRect(tx(Q[0]), y + 22, tx(i + 1 < PHASES.length ? PHASES[i + 1][0] : T1) - tx(Q[0]), 12); });
    g.fillStyle = "#fff"; g.fillRect(tx(NOW) - 3, y + 10, 6, 36); PBTN.push({ id: "timeline", x: X0, y, w: X1 - X0, h: 56 }); y += 70;
    row(JUMPS.slice(0, 7).map((j, i) => ["j" + i, j[0], false, 1, true]), y, 44); y += 52; row(JUMPS.slice(7).map((j, i) => ["j" + (i + 7), j[0], false, 1, true]), y, 44); y += 60;
    row([["play", playing ? "Pause" : "Play", playing], ["slow", "Slower"], ["fast", "Faster"], ["fly", FLY ? "Flying" : "Fly", FLY], ["xray", "See-through", XRAY]], y); y += 62;
    row(PLACES.map((Q, i) => ["p" + i, Q[0], false, 1, true]), y, 44); y += 66; }
  else { const L = seqList(); row(L.map((Q, i) => ["s" + i, String(i + 1), i === STEP]), y, 48, 24, 976, 6); y += 60;
    row([["back", "Back"], ["next", "Next"], ["play", playing ? "Pause" : "Play", playing], ["slow", "Slower"], ["fast", "Faster"], ["fly", FLY ? "Flying" : "Fly", FLY], ["xray", "See-through", XRAY]], y); y += 76; }
  g.strokeStyle = "rgba(255,255,255,.1)"; g.beginPath(); g.moveTo(28, y - 10); g.lineTo(996, y - 10); g.stroke(); y += 24;
  const head = (t, c) => { g.fillStyle = c || "#f3f5f7"; g.font = F(600, 28); y = wrap(g, t, 28, y, 968, 34) + 40; }, body = t => { g.fillStyle = "#dfe6ec"; g.font = F(400, 22); wrap(g, t, 28, y, 968, 29); };
  if (cardInfo) { head(cardInfo[0]); body(cardInfo[1]); }
  else if (MODE !== "explore") { const S = seqList()[STEP]; g.fillStyle = "#f2b24a"; g.font = F(600, 16); g.fillText(`STEP ${STEP + 1} OF ${seqList().length}  ·  ${S.tag === "known" ? "DOCUMENTED" : "INFERRED"}`, 28, y - 6); y += 26; head(S.t); body(S.stages ? CAPTION_TEXT : S.x); }
  else { g.fillStyle = "#f2b24a"; g.font = F(600, 16); g.fillText("HAPPENING NOW", 28, y - 6); y += 26; g.fillStyle = "#f3f5f7"; g.font = F(400, 23); for (const w of activeWork(NOW)) { g.fillText("•  " + w, 28, y); y += 32; }
    g.fillStyle = "#8d9aa6"; g.font = F(400, 17); g.fillText("Milestones documented; which pier or span when is inferred.", 28, y + 2); y += 44; const ev = currentEvents(NOW).slice(-1)[0]; if (ev) { g.fillStyle = "#c3ccd4"; g.font = F(400, 21); wrap(g, fmtDate(ev[0]) + " — " + ev[1], 28, y, 968, 28); } }
  PANEL.t.needsUpdate = true; }
const CTRL = [0, 1].map(i => { const c = renderer.xr.getController(i); rig.add(c); c.addEventListener("connected", e => { c.userData.hand = e.data.handedness; c.userData.gp = e.data.gamepad; });
  c.addEventListener("selectstart", () => { if (c.userData.hand === "right" && HOVER) { if (HOVER === "timeline") setDate(T0 + clampN(c.userData.tlx, 0, 1) * (T1 - T0)); else press(HOVER); return; } const { o, d } = rayOf(c); showCard(pick(o, d)); });
  const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(), V3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xffd88a })); ln.scale.z = 30; c.add(ln); return c; });
const GRIPS = [0, 1].map(i => { const g = renderer.xr.getControllerGrip(i); rig.add(g); g.addEventListener("connected", e => { if (e.data.handedness === "left") { PANEL.me.position.set(0, 0.07, 0.03); PANEL.me.rotation.set(-1.0, 0, 0); g.add(PANEL.me); } }); return g; });
const _pm = new THREE.Matrix4(); function rayOf(c) { _pm.identity().extractRotation(c.matrixWorld); return { o: V3().setFromMatrixPosition(c.matrixWorld), d: V3(0, 0, -1).applyMatrix4(_pm) }; }
function xrInput(dt) { let mx = 0, my = 0, up = 0, run = 1; const rc = CTRL.find(c => c.userData.hand === "right"); HOVER = null;
  if (rc) { const { o, d } = rayOf(rc); const r = new THREE.Raycaster(o, d); const hit = PANEL.me.parent ? r.intersectObject(PANEL.me, false)[0] : null; if (hit) { const x = hit.uv.x * 1024, y = (1 - hit.uv.y) * 1024, b = PBTN.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h); HOVER = b ? b.id : null; if (HOVER === "timeline") rc.userData.tlx = (x - 28) / 968; } }
  for (const c of CTRL) { const gp = c.userData.gp; if (!gp) continue; const ax = gp.axes[2] ?? 0, ay = gp.axes[3] ?? 0, was = c.userData.was || (c.userData.was = []), edge = i => gp.buttons[i]?.pressed && !was[i];
    if (c.userData.hand === "left") { mx = Math.abs(ax) > 0.15 ? ax : 0; my = Math.abs(ay) > 0.15 ? ay : 0; if (gp.buttons[1]?.pressed) run = 6; if (edge(4)) press("play"); if (edge(5)) press("fly"); }
    else { if (Math.abs(ax) > 0.7 && !c.userData.snap) { vrYaw -= Math.sign(ax) * 30 * DEG; c.userData.snap = true; } if (Math.abs(ax) < 0.3) c.userData.snap = false; if (Math.abs(ay) > 0.3) up = -ay; if (gp.buttons[1]?.pressed) run = 6; if (edge(4)) { if (MODE === "explore") setDate(NOW + 1 / 12); else gotoStep(STEP + 1); } if (edge(5)) { if (MODE === "explore") setDate(NOW - 1 / 12); else gotoStep(STEP - 1); } }
    gp.buttons.forEach((b, i) => was[i] = b.pressed); }
  return { mx, my, up, run }; }
async function enterVR() { if (!navigator.xr) return; let s; try { s = await navigator.xr.requestSession("immersive-vr", { optionalFeatures: ["local-floor"] }); } catch (err) { alert("The headset would not start VR: " + (err.message || err)); return; }
  renderer.xr.setReferenceSpaceType("local-floor"); await renderer.xr.setSession(s); camera.position.set(0, 0, 0); PANEL.me.visible = true; begin(); BAR.style.display = HUD.style.display = CAP.style.display = "none"; vrYaw = yaw;
  s.addEventListener("end", () => { camera.position.set(0, 1.6, 0); PANEL.me.visible = false; BAR.style.display = "flex"; drawHUD(); drawCaption(); }); }
const VRB = document.getElementById("vr"); if (navigator.xr) navigator.xr.isSessionSupported("immersive-vr").then(ok => { if (ok && VRB) { VRB.textContent = "Enter VR"; VRB.style.display = "block"; VRB.onclick = e => { e.stopPropagation(); enterVR(); }; } }).catch(() => {});
document.getElementById("intro")?.addEventListener("click", () => { if (IS_HEADSET && navigator.xr) enterVR(); else begin(); });
function begin() { if (started) return; started = true; document.getElementById("intro")?.classList.add("gone"); if (!renderer.xr.isPresenting) { BAR.style.display = "flex"; HUD.style.display = "block"; XH.style.display = "block"; } drawBar(); setSpeed(SPV); drawHUD(); }

