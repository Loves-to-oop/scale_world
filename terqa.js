// terqa.js -- Terqa (Tell Ashara, Syria), capital of the Kingdom of Hana, about 1450 BC, when Hana was a vassal of Mittani: the city on
// its terrace above the Euphrates, walked at real size, alone or with a partner. Built into terqa.html by build.py.
//
// What it rests on: the excavations at Terqa by Giorgio Buccellati and Marilyn Kelly-Buccellati (IIMAS, 1976-86) and Olivier Rouault
// (1987-2010): the triple city wall of the early third millennium, the temple of Ninkarrak, and the house of Puzurum with its archive of
// Hana contracts and its jar of cloves; the Hana texts (land sales and royal grants, with their year-names of Hana's kings); the Mari
// letters, which make Terqa the city of Dagan; and for dress and equipment the Egyptian tomb paintings of Syrians of this very time (the
// tomb of Rekhmire, about 1450 BC), Mittani seals, and the chariots of the Late Bronze Age. Much is not known: where the temple of Dagan
// stood, the plan of the streets, the course of the river then. Those are reconstructed, and each thing's card says how well it is known.
const IS_HEADSET = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
const PAGE_KEY = "terqa";
const renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: !IS_HEADSET });
renderer.setPixelRatio(Math.min(devicePixelRatio, IS_HEADSET ? 1 : 2)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.82; renderer.xr.enabled = true;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.08, 40000);
const rig = new THREE.Group(); rig.add(camera); scene.add(rig); camera.position.y = 1.6;
addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
const O3 = new THREE.Object3D(), clampN = THREE.MathUtils.clamp, sstepN = THREE.MathUtils.smoothstep, lerpN = THREE.MathUtils.lerp, UP = V3(0, 1, 0), TAU = Math.PI * 2;
const SEED = 1450; let s0 = 48271 * 7; const rnd = () => (s0 = (s0 * 16807) % 2147483647) / 2147483647;
const seeded = n => { let s = (Math.imul(n | 0, 2654435761) ^ (SEED * 40503)) >>> 0 || 1; return () => (s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296; };

// ---------- noise ----------
function hash(i, j) { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(SEED, 982451653)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, z) { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz), a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function fbm(x, z, n = 4) { let a = 0, f = 1, w = 0.5, s = 0; for (let k = 0; k < n; k++) { a += w * vnoise(x * f, z * f); s += w; f *= 2.03; w *= 0.5; } return a / s; }

// ---------- textures (drawn on canvases) ----------
const tex = (w, h, draw, rep = [1, 1]) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
// walls of sun-dried mud brick plastered with mud and straw, smoothed by hand; at the foot, darker where rain splashes; 2 m square
const MUD_TEX = tex(512, 512, (g, w, h) => { g.fillStyle = "#b8986e"; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 70; k++) { const x = rnd() * w, y = rnd() * h, r = 30 + rnd() * 90, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rnd() < 0.5 ? "rgba(210,186,148,.35)" : "rgba(150,122,88,.3)"); gr.addColorStop(1, "rgba(180,148,110,0)"); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  g.lineWidth = 1.2; for (let k = 0; k < 60; k++) { const x = rnd() * w, y = rnd() * h, r = 20 + rnd() * 50, a = rnd() * TAU; g.strokeStyle = "rgba(218,196,158,.18)"; g.beginPath(); g.arc(x, y, r, a, a + 0.8 + rnd()); g.stroke(); }
  for (let k = 0; k < 700; k++) { g.strokeStyle = rnd() < 0.7 ? "rgba(224,200,140,.5)" : "rgba(120,96,62,.4)"; g.lineWidth = 0.8 + rnd() * 0.7; const x = rnd() * w, y = rnd() * h, a = rnd() * TAU, L = 3 + rnd() * 9; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); }
  g.strokeStyle = "rgba(96,74,50,.35)"; g.lineWidth = 0.7; for (let k = 0; k < 14; k++) { let x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); for (let q = 0; q < 6; q++) { x += (rnd() - 0.5) * 26; y += 4 + rnd() * 12; g.lineTo(x, y); } g.stroke(); } });
// the city walls and the temple: big mud bricks (about 40 cm) laid in courses, the plaster worn off in places so the courses show
const BRICK_TEX = tex(512, 512, (g, w, h) => { g.fillStyle = "#b49470"; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? -20 : 0; x < w; x += 40) { g.fillStyle = ["#b8986e", "#ae8e66", "#bea076", "#a88a62"][(rnd() * 4) | 0]; g.fillRect(x + 1.5, y + 1.5, 37, 13); }
  for (let k = 0; k < 70; k++) { const x = rnd() * w, y = rnd() * h, r = 30 + rnd() * 80, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, "rgba(196,170,132,.7)"); gr.addColorStop(1, "rgba(196,170,132,0)"); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  for (let k = 0; k < 400; k++) { g.strokeStyle = "rgba(224,200,140,.4)"; g.lineWidth = 0.8; const x = rnd() * w, y = rnd() * h, a = rnd() * TAU; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6); g.stroke(); } });
// the city walls: courses of big mud bricks, the plaster mostly weathered away, darker streaks where rain has run down; 4 m to the tile
const WALL_TEX = tex(512, 512, (g, w, h) => { g.fillStyle = "#8e7050"; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 13) for (let x = (y / 13) % 2 ? -26 : 0; x < w; x += 52) { g.fillStyle = ["#a88a64", "#9e8060", "#b0926a", "#a4865e", "#96785a"][(rnd() * 5) | 0]; g.fillRect(x + 1.5, y + 1.5, 49, 10.5); }
  for (let k = 0; k < 40; k++) { const x = rnd() * w, y = rnd() * h, r = 30 + rnd() * 80, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, "rgba(190,164,124,.75)"); gr.addColorStop(1, "rgba(190,164,124,0)"); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  for (let k = 0; k < 26; k++) { const x = rnd() * w, wd = 2 + rnd() * 6, gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "rgba(70,52,36,.0)"); gr.addColorStop(0.15, "rgba(70,52,36,.35)"); gr.addColorStop(1, "rgba(70,52,36,.05)"); g.fillStyle = gr; g.fillRect(x, 0, wd, h * (0.4 + rnd() * 0.6)); }
  for (let k = 0; k < 300; k++) { g.fillStyle = "rgba(60,44,30,.35)"; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 5, 1.5); } });
// baked brick, square (about 33 cm), set in bitumen: the temple courtyard's paving
const PAVE_TEX = tex(256, 256, (g, w, h) => { g.fillStyle = "#5a4636"; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) { g.fillStyle = ["#8e6a52", "#86644e", "#927058", "#82624e", "#8a6c56", "#967460"][(rnd() * 6) | 0]; g.fillRect(x + 1.5, y + 1.5, 29, 29); g.fillStyle = `rgba(60,40,30,${rnd() * 0.25})`; g.fillRect(x + 1.5, y + 1.5, 29, 29);
  g.fillStyle = "rgba(255,230,200,.08)"; g.fillRect(x + 3, y + 3, 12 + rnd() * 10, 4); } });
// the ground: river silt, a little mottled, with clods, small cracks, straw and grass; drawn near white, as the land's colour multiplies it
const GROUND_TEX = tex(512, 512, (g, w, h) => { g.fillStyle = "#e6e0d4"; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 160; k++) { g.fillStyle = `rgba(${rnd() < 0.5 ? "190,178,158" : "250,246,236"},${0.12 + rnd() * 0.12})`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 14 + rnd() * 50, 10 + rnd() * 36, rnd() * 3, 0, TAU); g.fill(); }
  for (let k = 0; k < 2600; k++) { const r = 0.6 + rnd() * 2.2, x = rnd() * w, y = rnd() * h; g.fillStyle = `rgba(150,136,112,${0.25 + rnd() * 0.3})`; g.beginPath(); g.ellipse(x, y, r, r * 0.8, rnd() * 3, 0, TAU); g.fill(); g.fillStyle = "rgba(255,252,244,.35)"; g.beginPath(); g.ellipse(x - r * 0.3, y - r * 0.3, r * 0.5, r * 0.4, 0, 0, TAU); g.fill(); }
  g.strokeStyle = "rgba(120,104,82,.3)"; g.lineWidth = 0.8; for (let k = 0; k < 40; k++) { let x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); for (let q = 0; q < 5; q++) { x += (rnd() - 0.5) * 22; y += (rnd() - 0.5) * 22; g.lineTo(x, y); } g.stroke(); }
  for (let k = 0; k < 220; k++) { g.strokeStyle = rnd() < 0.6 ? "rgba(196,170,110,.55)" : "rgba(110,130,70,.4)"; g.lineWidth = 0.8 + rnd() * 0.6; const x = rnd() * w, y = rnd() * h, a = rnd() * TAU, L = 4 + rnd() * 10; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); } });
const REEDMAT_TEX = tex(256, 256, (g, w, h) => { g.fillStyle = "#b8a070"; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 16) { g.fillStyle = (x / 16 + y / 8) % 2 ? "#c8b080" : "#a89060"; g.fillRect(x + ((y / 8) % 2 ? 8 : 0), y, 15, 7); } for (let k = 0; k < 600; k++) { g.fillStyle = "rgba(80,60,30,.15)"; g.fillRect(rnd() * w, rnd() * h, 1, 4 + rnd() * 8); } });
const WOOD_TEX = tex(256, 256, (g, w, h) => { g.fillStyle = "#7a5e44"; g.fillRect(0, 0, w, h); for (let k = 0; k < 120; k++) { g.strokeStyle = `rgba(${rnd() < 0.5 ? "60,44,30" : "150,120,90"},.35)`; g.lineWidth = 1 + rnd() * 2; const y = rnd() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + (rnd() - 0.5) * 10, w * 0.7, y + (rnd() - 0.5) * 10, w, y); g.stroke(); } });

// ---------- where things are: metres, x east, z south, y up; level 0 is the river's surface in spring ----------
// The Euphrates runs south-east past the city, along its east side; the city stands on a terrace about 12 m above the water, its edge a
// steep bluff (the river has since cut away the eastern part of the tell). Below the bluff, a strip of bank for the harbour. Up- and
// downstream the floodplain (the zor), 2 m above the water, carries the palm groves and the barley; across the river the plain is wide;
// a few kilometres off, the valley's edge rises to the steppe.
const WATER = 0;
const riverX = z => 415 + 70 * Math.sin((z + 600) / 1500) + 25 * Math.sin(z / 420), RIVER_HW = 110;
const bankW = z => riverX(z) - RIVER_HW;   // the west bank
const CITY = { rx: 380, rz: 330, cx: -10, cz: 10 };   // the walled city: an oval closed by the bluff on the east
const cityR = (x, z) => Math.hypot((x - CITY.cx) / CITY.rx, (z - CITY.cz) / CITY.rz);   // 1 at the inner wall
const BLUFF_X = z => bankW(z) - 48;   // the top of the bluff
function terrainH(x, z) { const n1 = fbm(x / 140, z / 140, 3), n2 = fbm(x / 900 + 7, z / 900, 3), bw = bankW(z);
  let h = 2.1 + 0.6 * (n2 - 0.5) + 0.25 * (n1 - 0.5);                                                                    // the floodplain
  // the valley sides: up to the steppe, about 2.5 km west and 4 km east of the river
  h += 26 * sstepN(-x, 2300, 3200) + 30 * sstepN(x, 4300, 5400) + 3 * (fbm(x / 400 + 3, z / 400, 3) - 0.5) * sstepN(Math.abs(x - 900), 2800, 3400);
  // the terrace the city stands on (a little wider than the walls), and the tell: centuries of the city's own ruins, highest near the temple
  const cr = cityR(x, z), terrace = 1 - sstepN(cr, 1.13, 1.32); if (terrace > 0) { const tell = 8.5 * Math.exp(-(((x - 120) / 260) ** 2 + ((z + 20) / 230) ** 2)); h = lerpN(h, 12.5 + tell + 0.5 * (n1 - 0.5), terrace); }
  // the bluff: east of its top the ground drops to the harbour strip
  const bx = BLUFF_X(z); if (x > bx - 6 && terrace > 0.01) { const t = sstepN(x, bx - 2, bx + 20); h = lerpN(h, 2.6 + 0.2 * (n1 - 0.5), t); }
  // the river: banks, then the bed
  // the river between its banks: shelving down from each bank to a bed about 4 m deep; the east bank rising again to the floodplain
  const be = riverX(z) + RIVER_HW; if (x > bw - 30 && x < be + 30) { const dW = x - bw, dE = be - x, inn = Math.min(dW, dE);
    if (inn < 0) h = lerpN(h, Math.min(h, 1.2 + inn * 0.03), sstepN(inn, -30, 0)); else h = Math.min(h, -0.3 - 3.5 * sstepN(inn, 0, 40)); }
  // the irrigation canals, taken off the river upstream, and a few sandbanks in the stream
  for (const C of CANALS) { const d = C.d(x, z); if (d < 6) h = Math.min(h, lerpN(-0.5, h, sstepN(d, 1.4, 4.5))); else if (d < 9) h += 0.35 * (1 - sstepN(d, 6, 9)); }
  for (const [sx, sz, sr] of BARS) { const d = Math.hypot((x - sx) / 1.0, (z - sz) / 2.6); if (d < sr) h = Math.max(h, 0.35 * (1 - d / sr) + 0.15 - 0.5 * sstepN(d, sr * 0.7, sr)); }
  for (const f of EXTRA_H) { const e = f(x, z); if (e > h) h = e; }
  return h; }
// a canal: a polyline with a distance test
function line(P) { const S = []; for (let i = 1; i < P.length; i++) S.push([P[i - 1][0], P[i - 1][1], P[i][0], P[i][1]]); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  return { P, d(x, z) { if (x < x0 - 30 || x > x1 + 30 || z < z0 - 30 || z > z1 + 30) return 1e9; let best = 1e18; for (const [ax, az, bx, bz] of S) { const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, t = l2 ? clampN(((x - ax) * dx + (z - az) * dz) / l2, 0, 1) : 0, ex = ax + t * dx - x, ez = az + t * dz - z; best = Math.min(best, ex * ex + ez * ez); } return Math.sqrt(best); } }; }
const CANALS = [line([[bankW(-2400) + 4, -2400], [-200, -1900], [-900, -1500], [-1500, -900], [-1900, -200], [-2000, 600]]), line([[-900, -1500], [-700, -800], [-640, -480]]), line([[bankW(-1200) + 4, -1200], [300, -900], [80, -620]]),
  line([[riverX(-1800) + RIVER_HW - 4, -1800], [1100, -900], [1250, 200], [1300, 1400], [1150, 2600]]), line([[-1500, -900], [-1300, 800], [-900, 1900], [-200, 2600]])];
const BARS = [[riverX(-900) + 40, -900, 70], [riverX(700) - 20, 700, 90], [riverX(1900) + 30, 1900, 80]];
const EXTRA_H = [];
// land use, for the colour of the ground and what grows: city, harbour, palm grove, barley, fallow, reeds, steppe
const inCity = (x, z) => cityR(x, z) < 1.0 && x < BLUFF_X(z) - 2;
function landUse(x, z) { if (inCity(x, z)) return "city"; const h = terrainH(x, z), bw = bankW(z);
  if (h < 0.15) return "water"; if (x > BLUFF_X(z) && x < bw && Math.abs(z - 40) < 260) return "harbour"; if (cityR(x, z) < 1.32) return "glacis";
  if (h > 9 && Math.abs(x - 900) > 2400) return "steppe"; const n = fbm(x / 260 + 4, z / 260, 3), dr = Math.min(Math.abs(x - bw), Math.abs(x - (riverX(z) + RIVER_HW)));
  if (h < 1.2) return "reeds"; if (dr < 420 + 200 * n) return n > 0.42 ? "palms" : "barley"; return n > 0.56 ? "fallow" : "barley"; }

// ---------- sky, sun and haze: late morning in spring (mid April), 35.0 N ----------
// The sun about 60 degrees up in the south-east; a pale blue sky, whitening to a warm haze over the river and the plain.
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sunDir: { value: V3() } },
  vertexShader: "varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
  fragmentShader: "uniform vec3 sunDir; varying vec3 vp; void main(){ float y = max(vp.y, 0.0); vec3 hor = vec3(0.86, 0.85, 0.8), up = vec3(0.3, 0.5, 0.82); vec3 c = mix(hor, up, pow(y, 0.45)); float s = max(dot(vp, sunDir), 0.0); c += vec3(1.0, 0.92, 0.75) * (0.25 * pow(s, 12.0) + 0.9 * pow(s, 600.0)); if (vp.y < 0.0) c = hor * 0.92; gl_FragColor = vec4(c, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" });
const sky = new THREE.Mesh(new THREE.SphereGeometry(30000, 32, 16), skyMat); sky.renderOrder = -1; scene.add(sky);
scene.fog = new THREE.FogExp2(0xd8d6cc, IS_HEADSET ? 0.00026 : 0.0002);
const SUN_DIR = V3(0.42, 0.86, 0.29).normalize();   // from the south-east, high
skyMat.uniforms.sunDir.value.copy(SUN_DIR);
const sun = new THREE.DirectionalLight(0xfff0d6, 2.6); scene.add(sun, sun.target); sun.castShadow = true; sun.shadow.mapSize.set(IS_HEADSET ? 1024 : 2048, IS_HEADSET ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 400 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.4;
const hemi = new THREE.HemisphereLight(0xd8e2ec, 0x6a5a44, 0.95); scene.add(hemi);
// water: the Euphrates in spring flood, silty, green-brown, with the sky in it
const WATER_ENV = tex(256, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#9ab8d8"); gr.addColorStop(0.47, "#e2e0d6"); gr.addColorStop(0.53, "#7a7262"); gr.addColorStop(1, "#4a4438"); g.fillStyle = gr; g.fillRect(0, 0, w, h); }); WATER_ENV.mapping = THREE.EquirectangularReflectionMapping;
const waterMat = new THREE.MeshStandardMaterial({ color: 0x66705a, roughness: 0.12, metalness: 0, envMap: WATER_ENV, envMapIntensity: 0.6, transparent: true, opacity: 0.94,
  normalMap: (() => { const t = tex(256, 256, (g, w, h) => { const img = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = Math.sin(x / w * TAU * 4 + Math.sin(y / h * TAU * 3) * 1.5), b = Math.sin(y / h * TAU * 6 + Math.sin(x / w * TAU * 2) * 2), i = (y * w + x) * 4; img.data[i] = 128 + 30 * a; img.data[i + 1] = 128 + 30 * b; img.data[i + 2] = 255; img.data[i + 3] = 255; } g.putImageData(img, 0, 0); }, [1600, 1600]); t.colorSpace = THREE.NoColorSpace; return t; })(), normalScale: new THREE.Vector2(0.22, 0.22) });
const water = new THREE.Mesh(new THREE.PlaneGeometry(30000, 30000).rotateX(-Math.PI / 2), waterMat); water.position.y = WATER; water.receiveShadow = true; scene.add(water);

// ---------- the ground: nested grids that follow you, each twice as coarse as the last ----------
const GN = IS_HEADSET ? 96 : 128, NLV = IS_HEADSET ? 7 : 8;
const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, map: GROUND_TEX });
const LEVELS = []; for (let k = 0; k < NLV; k++) { const n = GN + 1, geo = new THREE.BufferGeometry(), idx = new Uint16Array(GN * GN * 6); let o = 0;
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.set([a, c, b, b, c, d], o); o += 6; }
  geo.setIndex(new THREE.BufferAttribute(idx, 1)); for (const [a, s] of [["position", 3], ["color", 3], ["uv", 2], ["normal", 3]]) geo.setAttribute(a, new THREE.BufferAttribute(new Float32Array(n * n * s), s));
  const mesh = new THREE.Mesh(geo, groundMat); mesh.frustumCulled = false; mesh.receiveShadow = k < 2; scene.add(mesh); LEVELS.push({ c: 2 ** k, ox: NaN, oz: NaN, H: new Float32Array(n * n), C: new Float32Array(n * n * 3), geo, dirty: true }); }
const _gc = new THREE.Color(), _c1 = new THREE.Color();
// the colours of the land in spring: the floodplain green with young barley and weeds, the groves' shade, the reeds, the trodden earth of the
// streets and the harbour, the steppe pale grey-beige above the valley
function groundColor(x, z, h, c) { const n1 = fbm(x / 40, z / 40, 3), n2 = fbm(x / 500 + 5, z / 500, 3), lu = landUse(x, z);
  c.setRGB(0.42 + 0.06 * n2, 0.5 + 0.05 * n1, 0.26 + 0.03 * n1);
  if (lu === "city") c.setRGB(0.6 + 0.04 * n1, 0.5 + 0.04 * n1, 0.38); else if (lu === "harbour") c.setRGB(0.46 + 0.04 * n1, 0.41, 0.33); else if (lu === "glacis") { c.setRGB(0.42 + 0.05 * n2, 0.47 + 0.05 * n1, 0.27); c.lerp(_c1.setRGB(0.58, 0.5, 0.38), 0.25 * n1); }
  else if (lu === "steppe") c.setRGB(0.74 + 0.04 * n1, 0.68 + 0.04 * n1, 0.56); else if (lu === "reeds") c.setRGB(0.36, 0.42, 0.24); else if (lu === "palms") c.lerp(_c1.setRGB(0.36, 0.4, 0.24), 0.6);
  else if (lu === "barley") { const row = Math.sin((x * 0.3 + z) * 2.2) > 0.2; c.setRGB(row ? 0.44 : 0.5, row ? 0.56 : 0.52, row ? 0.24 : 0.3); } else if (lu === "fallow") c.lerp(_c1.setRGB(0.6, 0.55, 0.4), 0.5);
  if (h < 0.6 && lu !== "water") c.lerp(_c1.setRGB(0.42, 0.38, 0.3), clampN((0.6 - h) * 1.4, 0, 0.8));   // wet mud at the water's edge
  for (const P of PAVED) if (x > P[0] && x < P[1] && z > P[2] && z < P[3]) c.setRGB(1, 1, 1);
  // the colours above are as you would pick them on a screen; the renderer works in linear light
  return c.convertSRGBToLinear(); }
const PAVED = [];
function levelRecentre(L, cx, cz) { const c = L.c, n = GN + 1, step = 2 * c, ox = Math.round(cx / step) * step, oz = Math.round(cz / step) * step; if (ox === L.ox && oz === L.oz) return false;
  const H2 = new Float32Array(n * n), C2 = new Float32Array(n * n * 3), had = !isNaN(L.ox), di = had ? Math.round((ox - L.ox) / c) : 0, dj = had ? Math.round((oz - L.oz) / c) : 0;
  for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) { const k = j * n + i, si = i + di, sj = j + dj;
    if (had && si >= 0 && si <= GN && sj >= 0 && sj <= GN) { const q = sj * n + si; H2[k] = L.H[q]; C2[3 * k] = L.C[3 * q]; C2[3 * k + 1] = L.C[3 * q + 1]; C2[3 * k + 2] = L.C[3 * q + 2]; continue; }
    const x = ox + (i - GN / 2) * c, z = oz + (j - GN / 2) * c, h = terrainH(x, z); H2[k] = h; groundColor(x, z, h, _gc); C2[3 * k] = _gc.r; C2[3 * k + 1] = _gc.g; C2[3 * k + 2] = _gc.b; }
  L.H = H2; L.C = C2; L.ox = ox; L.oz = oz; L.dirty = true; return true; }
function levelWrite(L, F) { const c = L.c, n = GN + 1, p = L.geo.attributes.position.array, uv = L.geo.attributes.uv.array, half = F ? GN / 2 * F.c - c * 1.01 : 0;
  for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) { const k = j * n + i, x = L.ox + (i - GN / 2) * c, z = L.oz + (j - GN / 2) * c, ex = F ? Math.max(Math.abs(x - F.ox), Math.abs(z - F.oz)) : 1e9, inner = ex < half, edge = !inner && ex < half + c * 0.99;
    p[3 * k] = x; p[3 * k + 1] = inner ? L.H[k] - 60 : edge ? L.H[k] - 0.15 - 0.03 * c : L.H[k]; p[3 * k + 2] = z; uv[2 * k] = x / 4; uv[2 * k + 1] = z / 4; }
  const nr = L.geo.attributes.normal.array, H = L.H; for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) { const k = j * n + i, i0 = Math.max(0, i - 1), i1 = Math.min(GN, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(GN, j + 1), gx = (H[j * n + i1] - H[j * n + i0]) / ((i1 - i0) * c), gz = (H[j1 * n + i] - H[j0 * n + i]) / ((j1 - j0) * c), l = Math.hypot(gx, 1, gz); nr[3 * k] = -gx / l; nr[3 * k + 1] = 1 / l; nr[3 * k + 2] = -gz / l; }
  L.geo.attributes.color.array.set(L.C); for (const a of ["position", "color", "uv", "normal"]) L.geo.attributes[a].needsUpdate = true; L.dirty = false; }
function updateGround(x, z, budget = 3) { const moved = []; for (let k = 0; k < NLV; k++) if (budget > 0 && levelRecentre(LEVELS[k], x, z)) { budget--; moved[k] = true; } for (let k = 0; k < NLV; k++) { const L = LEVELS[k]; if (isNaN(L.ox)) continue; if (L.dirty || moved[k - 1]) levelWrite(L, k ? LEVELS[k - 1] : null); } }

// ---------- building: boxes merged by material and by area, and the same boxes marked as solid for walking ----------
// The solid map: 0.5 m cells over the city and harbour, each holding the height of the top of whatever stands there (0 = nothing).
const SX0 = -520, SZ0 = -480, SC = 0.5, SW = 2000, SH = 2000, SOLID = new Uint16Array(SW * SH);   // heights in 5 cm steps
const sIdx = (x, z) => { const i = Math.floor((x - SX0) / SC), j = Math.floor((z - SZ0) / SC); return i < 0 || j < 0 || i >= SW || j >= SH ? -1 : j * SW + i; };
const solidTop = (x, z) => { const k = sIdx(x, z); return k < 0 ? 0 : SOLID[k] * 0.05; };
function markSolid(x0, x1, z0, z1, top) { for (let z = z0 + SC / 2; z < z1; z += SC) for (let x = x0 + SC / 2; x < x1; x += SC) { const k = sIdx(x, z); if (k >= 0) SOLID[k] = Math.max(SOLID[k], Math.round(top / 0.05)); } }
// walkable surfaces above the ground: roofs, stairs, ramps, terraces (a box with a top that may slope along x or z)
const SURF = [], SURF_GRID = new Map(), sgKey = (i, j) => i * 10007 + j;
function addSurf(x0, x1, z0, z1, y0, y1 = y0, axis = "x") { const S = { x0, x1, z0, z1, y0, y1, axis }; SURF.push(S); for (let i = Math.floor(x0 / 20); i <= Math.floor(x1 / 20); i++) for (let j = Math.floor(z0 / 20); j <= Math.floor(z1 / 20); j++) { const q = sgKey(i, j); if (!SURF_GRID.has(q)) SURF_GRID.set(q, []); SURF_GRID.get(q).push(S); } return S; }
const surfTop = (S, x, z) => S.y0 === S.y1 ? S.y0 : S.axis === "x" ? lerpN(S.y0, S.y1, (x - S.x0) / (S.x1 - S.x0)) : lerpN(S.y0, S.y1, (z - S.z0) / (S.z1 - S.z0));
// the height you stand at: the highest surface you can step onto from where you are (so you stay inside a room under its roof)
function standH(x, z, y) { let h = terrainH(x, z); const L = SURF_GRID.get(sgKey(Math.floor(x / 20), Math.floor(z / 20)));
  if (L) for (const S of L) if (x >= S.x0 && x <= S.x1 && z >= S.z0 && z <= S.z1) { const t = surfTop(S, x, z); if (t > h && t <= y + 0.65) h = t; }
  const st = solidTop(x, z); if (st > h && st <= y + 0.65) h = st;   // the top of a wall you can step onto
  return h; }
// merged geometry: every box goes into its material's list for its 160 m area, built once at the end
const GEOM = new Map();
const MATS = { mud: new THREE.MeshStandardMaterial({ map: MUD_TEX, vertexColors: true, roughness: 0.95 }), brick: new THREE.MeshStandardMaterial({ map: BRICK_TEX, vertexColors: true, roughness: 0.95 }),
  pave: new THREE.MeshStandardMaterial({ map: PAVE_TEX, vertexColors: true, roughness: 0.8 }), wood: new THREE.MeshStandardMaterial({ map: WOOD_TEX, vertexColors: true, roughness: 0.85 }),
  reed: new THREE.MeshStandardMaterial({ map: REEDMAT_TEX, vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), dark: new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 1, vertexColors: true }),
  plain: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), wall: new THREE.MeshStandardMaterial({ map: WALL_TEX, vertexColors: true, roughness: 0.97 }) };
const TEX_M = { mud: 2, brick: 3, pave: 1.4, wood: 1.5, reed: 1.5, dark: 1, plain: 1, wall: 4 };   // metres per texture tile
function geomFor(mat, x, z) { const key = mat + "@" + Math.floor(x / 160) + "," + Math.floor(z / 160); if (!GEOM.has(key)) GEOM.set(key, { mat, p: [], n: [], u: [], c: [] }); return GEOM.get(key); }
const _bv = V3(), _bn = V3();
// a box from (x0,y0,z0) to (x1,y1,z1), optionally turned by ry about its centre; texture tiled in metres; a colour tint and a shade toward the foot
function addBox(mat, x0, x1, y0, y1, z0, z1, o = {}) { const G = geomFor(mat, (x0 + x1) / 2, (z0 + z1) / 2), tm = TEX_M[mat], tint = new THREE.Color(o.col ?? 0xffffff), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ry = o.ry || 0, cs = Math.cos(ry), sn = Math.sin(ry);
  const faces = [[[1, 0, 0], [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]]], [[-1, 0, 0], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]]], [[0, 1, 0], [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]]], [[0, -1, 0], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]], [[0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]], [[0, 0, -1], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]]]];
  for (const [nrm, q] of faces) { if (o.noBottom && nrm[1] === -1) continue; if (o.noTop && nrm[1] === 1) continue; _bn.set(...nrm); if (ry) _bn.set(nrm[0] * cs + nrm[2] * sn, nrm[1], -nrm[0] * sn + nrm[2] * cs);
    const vs = q.map(([x, y, z]) => { if (!ry) return [x, y, z]; const dx = x - cx, dz = z - cz; return [cx + dx * cs + dz * sn, y, cz - dx * sn + dz * cs]; });
    const uvOf = ([x, y, z], k) => { const L = q[k]; return nrm[1] !== 0 ? [L[0] / tm, L[2] / tm] : nrm[0] !== 0 ? [L[2] / tm, L[1] / tm] : [L[0] / tm, L[1] / tm]; };
    for (const k of [0, 1, 2, 0, 2, 3]) { const v = vs[k]; G.p.push(v[0], v[1], v[2]); G.n.push(_bn.x, _bn.y, _bn.z); const [u, w] = uvOf(v, k); G.u.push(u, w); const foot = o.footShade ? 1 - 0.18 * (1 - clampN((v[1] - y0) / 1.2, 0, 1)) : 1, sh = nrm[1] === -1 ? 0.55 : 1; G.c.push(tint.r * foot * sh, tint.g * foot * sh, tint.b * foot * sh); } }
  if (o.solid !== false && !ry) markSolid(Math.min(x0, x1), Math.max(x0, x1), Math.min(z0, z1), Math.max(z0, z1), y1); }
function buildGeometry() { const meshes = []; for (const [key, G] of GEOM) { if (!G.p.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(G.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(G.n, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(G.u, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(G.c, 3));
    g.computeBoundingSphere(); const m = new THREE.Mesh(g, MATS[G.mat]); m.castShadow = m.receiveShadow = true; scene.add(m); meshes.push(m); } GEOM.clear(); return meshes; }

// ---------- the people of Terqa ----------
// Dress about 1450 BC, from the Egyptian tomb paintings of Syrians of this very time (the tomb of Rekhmire), Syrian and Mittani seals and
// figurines: men in a long robe of wool or linen wound round the body in a spiral, its edge a coloured, often fringed border, or in a kilt for
// work; hair to the shoulders held by a band, and a beard; women in a long dress with a fringed shawl, often a cloth over the head; most
// people in sandals or barefoot. The Mittani envoy in a fine robe, a cap and a cylinder seal; soldiers in pointed bronze helmets.
const SKINS = [0xb88a64, 0xa87a56, 0xc49670, 0x9a6c4a, 0xb08060, 0x8e6242];
const UNDYED = [0xece4d0, 0xe2d8c0, 0xd6caae, 0xc8b898], BROWNS = [0x9a8a6e, 0x7a6a52, 0x8a7a60, 0x6e5e48], DYED = [0x8a3a2a, 0x3a4a7a, 0xa8742e, 0x6a2a3a, 0x5a6a4a];
const BANDS = [0x9a2a22, 0x2a3a7a, 0xb0802a, 0x5a2a4a, 0x2a5a4a];   // the borders: madder red, blue, yellow, purple, green
const HAIRS = [0x1a120c, 0x2a1c12, 0x241810, 0x3a2618];
// geometry helpers: parts carry a vertex shade (darker in fold valleys and on undersides, a cheap stand-in for soft shadow)
function mergeG(parts) { let n = 0; const gs = parts.map(([g, m]) => { const q = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(m); n += q.attributes.position.count; return q; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
  for (const q of gs) { const c = q.attributes.position.count; pos.set(q.attributes.position.array, o * 3); nor.set(q.attributes.normal.array, o * 3);
    for (let i = 0; i < c; i++) { const sh = q.attributes.color ? q.attributes.color.getX(i) : 1, ny = q.attributes.normal.getY(i), v = sh * (0.8 + 0.2 * (ny * 0.5 + 0.5)); col[(o + i) * 3] = col[(o + i) * 3 + 1] = col[(o + i) * 3 + 2] = v; } o += c; }
  const out = new THREE.BufferGeometry(); out.setAttribute("position", new THREE.BufferAttribute(pos, 3)); out.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); out.setAttribute("color", new THREE.BufferAttribute(col, 3)); return out; }
const MT = (x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) => new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), V3(sx, sy, sz));
const G1 = (g, m = MT(0, 0, 0)) => mergeG([[g, m]]);
// cloth that hangs in folds: a tapered tube whose radius ripples more toward the hem, shaded in the valleys
function foldTube(rTop, rBot, h, segs, folds, amp, open = 0, thetaStart = 0, seed = 0) { const g = new THREE.CylinderGeometry(rTop, rBot, h, segs, 4, true, thetaStart, Math.PI * 2 - open), p = g.attributes.position, sh = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = (h / 2 - y) / h, a = Math.atan2(x, z), wv = Math.sin(a * folds + seed) + 0.4 * Math.sin(a * folds * 2.3 + seed * 3), k = 1 + amp * t * wv;
    p.setXYZ(i, x * k, y - t * t * 0.015 * (1 + Math.sin(a * 3 + seed)), z * k); const s = 0.86 + 0.14 * wv * t - 0.08 * t; sh[i * 3] = sh[i * 3 + 1] = sh[i * 3 + 2] = s; }
  g.setAttribute("color", new THREE.BufferAttribute(sh, 3)); g.computeVertexNormals(); return g; }
// a head: a sphere shaped into skull, cheeks and jaw, with nose, ears and brow
function headGeo() { const g = new THREE.SphereGeometry(0.1, 12, 9), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i) / 0.1, y = p.getY(i) / 0.1, z = p.getZ(i) / 0.1;
    x *= 0.84; y *= 1.12; if (y < 0) { x *= 1 - 0.28 * -y; if (z > 0) z = z * (1 - 0.1 * -y) + 0.06 * -y; } if (z < 0) z *= 1.06; if (z > 0.6 && y > 0.32 && y < 0.5) z += 0.025;   // jaw narrows, chin forward, brow
    p.setXYZ(i, x * 0.1, y * 0.1, z * 0.1); } g.computeVertexNormals();
  return mergeG([[g, MT(0, 0.67, 0)], [new THREE.ConeGeometry(0.016, 0.05, 4).rotateX(-Math.PI / 2 - 0.35), MT(0, 0.663, 0.104)], [new THREE.SphereGeometry(0.02, 6, 4), MT(0.087, 0.668, -0.005, 0.35, 1.2, 0.9)], [new THREE.SphereGeometry(0.02, 6, 4), MT(-0.087, 0.668, -0.005, 0.35, 1.2, 0.9)],
    [new THREE.CylinderGeometry(0.045, 0.05, 0.1, 10), MT(0, 0.55, -0.005)]]); }
// a cap of hair or cloth over the head that stops at the hairline in front (leaving the face open) and comes lower at the sides and back
function faceCap(r, backT, frontT, width, segs = 14) { const g = new THREE.SphereGeometry(r, segs, 9, 0, Math.PI * 2, 0, backT), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), th = Math.acos(clampN(y / r, -1, 1)), a = Math.atan2(x, z), f = clampN(1 - Math.abs(a) / width, 0, 1), fs = f * f * (3 - 2 * f), mt = backT + (frontT - backT) * fs;
    if (th > mt) p.setXYZ(i, r * Math.sin(mt) * Math.sin(a), r * Math.cos(mt), r * Math.sin(mt) * Math.cos(a)); }
  g.computeVertexNormals(); return g; }

const HIPY = 0.92, THIGH = 0.44, SHIN = 0.42, UARM = 0.28, FARM = 0.26;
// the shawl: a band of cloth following the torso's surface, high over the left shoulder and low under the right arm
function shawlBand() { const P = [[0.14, -0.02], [0.13, 0.12], [0.15, 0.25], [0.165, 0.34], [0.17, 0.42], [0.12, 0.49], [0.055, 0.52]], rAt = y => { for (let i = 1; i < P.length; i++) if (y <= P[i][1]) { const [r0, y0] = P[i - 1], [r1, y1] = P[i]; return r0 + (r1 - r0) * (y - y0) / (y1 - y0); } return 0.055; };
  const N = 28, K = 4, pos = [], idx = []; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, yc = 0.3 + 0.11 * Math.cos(a); for (let j = 0; j <= K; j++) { const y = yc - 0.085 + 0.17 * j / K, r = rAt(y) + 0.016; pos.push(r * Math.cos(a), y, -r * Math.sin(a) * 0.7); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) { const a = i * (K + 1) + j, b = a + K + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }
const PG = {
  thigh: G1(new THREE.CylinderGeometry(0.078, 0.058, THIGH, 7).translate(0, -THIGH / 2, 0)),
  shin: mergeG([[new THREE.SphereGeometry(0.058, 7, 5), MT(0, 0, 0)], [new THREE.LatheGeometry([[0.044, -SHIN], [0.048, -SHIN * 0.75], [0.058, -SHIN * 0.35], [0.055, -0.04], [0.05, 0]].map(([r, y]) => new THREE.Vector2(r, y)), 9), MT(0, 0, 0)]]),
  shoe: mergeG([[new THREE.BoxGeometry(0.09, 0.065, 0.2), MT(0, -0.035, 0.035)], [new THREE.SphereGeometry(0.046, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), MT(0, -0.068, 0.13, 1, 0.9, 1.15)], [new THREE.SphereGeometry(0.048, 7, 4), MT(0, -0.03, -0.035, 1, 0.8, 1)]]),
  uarm: mergeG([[new THREE.SphereGeometry(0.062, 8, 6), MT(0, 0, 0)], [new THREE.CylinderGeometry(0.058, 0.047, UARM, 7).translate(0, -UARM / 2, 0), MT(0, 0, 0)]]),
  farm: mergeG([[new THREE.SphereGeometry(0.048, 7, 5), MT(0, 0, 0)], [new THREE.CylinderGeometry(0.047, 0.036, FARM, 7).translate(0, -FARM / 2, 0), MT(0, 0, 0)]]),
  hand: mergeG([[new THREE.SphereGeometry(0.038, 7, 5), MT(0, -0.05, 0.005, 0.85, 1.35, 0.6)], [new THREE.SphereGeometry(0.016, 5, 4), MT(0.03, -0.03, 0.02, 1, 1.9, 1, 0, 0.5)]]),
  torso: mergeG([[new THREE.LatheGeometry([[0.14, -0.02], [0.13, 0.12], [0.15, 0.25], [0.165, 0.34], [0.17, 0.42], [0.12, 0.49], [0.055, 0.52]].map(([r, y]) => new THREE.Vector2(r, y)), 10), MT(0, 0, 0, 1, 1, 0.68)],
    [new THREE.SphereGeometry(0.07, 8, 6), MT(0.155, 0.43, 0)], [new THREE.SphereGeometry(0.07, 8, 6), MT(-0.155, 0.43, 0)]]),
  head: headGeo(),
  eyeW: mergeG([[new THREE.SphereGeometry(0.014, 6, 4), MT(0.033, 0.694, 0.089, 1, 0.75, 0.55)], [new THREE.SphereGeometry(0.014, 6, 4), MT(-0.033, 0.694, 0.089, 1, 0.75, 0.55)]]),
  eyes: mergeG([[new THREE.SphereGeometry(0.0065, 5, 4), MT(0.033, 0.694, 0.096)], [new THREE.SphereGeometry(0.0065, 5, 4), MT(-0.033, 0.694, 0.096)], [new THREE.BoxGeometry(0.03, 0.004, 0.008), MT(0, 0.632, 0.097)]]),
  brows: mergeG([[new THREE.BoxGeometry(0.03, 0.005, 0.008), MT(0.033, 0.712, 0.097, 1, 1, 1, 0, -0.12)], [new THREE.BoxGeometry(0.03, 0.005, 0.008), MT(-0.033, 0.712, 0.097, 1, 1, 1, 0, 0.12)]]),
  hairShort: G1(faceCap(0.108, Math.PI * 0.5, Math.PI * 0.3, Math.PI * 0.42).scale(0.9, 1.12, 1.04).translate(0, 0.672, -0.006)),
  hairLong: mergeG([[faceCap(0.108, Math.PI * 0.56, Math.PI * 0.3, Math.PI * 0.42), MT(0, 0.672, -0.006, 0.9, 1.12, 1.04)], [foldTube(0.085, 0.1, 0.34, 12, 9, 0.12, Math.PI * 0.85, Math.PI * 0.425), MT(0, 0.5, -0.025)]]),
  bun: mergeG([[faceCap(0.11, Math.PI * 0.55, Math.PI * 0.3, Math.PI * 0.42), MT(0, 0.672, -0.006, 0.9, 1.12, 1.04)], [new THREE.SphereGeometry(0.065, 8, 6), MT(0, 0.75, -0.1, 1, 0.9, 1)]]),   // the hair gathered up behind
  fillet: G1(new THREE.TorusGeometry(0.104, 0.012, 4, 20).rotateX(Math.PI / 2).scale(0.93, 1, 1.06).translate(0, 0.73, -0.005)),   // a band round the head
  kilt: G1(foldTube(0.15, 0.24, 0.5, 16, 8, 0.07, 0, 0, 3).scale(1, 1, 0.82).translate(0, -0.18, 0)),   // a wrapped kilt, waist to knee
  wrap: G1(foldTube(0.15, 0.3, 0.88, 16, 9, 0.07, 0, 0, 2).scale(1, 1, 0.82).translate(0, -0.38, 0)),   // a wrap to the ankle
  wraptop: G1(new THREE.LatheGeometry([[0.146, -0.04], [0.136, 0.12], [0.158, 0.25], [0.172, 0.34], [0.175, 0.4]].map(([r, y]) => new THREE.Vector2(r, y)), 14).scale(1, 1, 0.7)),   // the wrap's upper part, over the breast
  shawl: mergeG([[shawlBand(), MT(0, 0, 0)], [new THREE.SphereGeometry(0.083, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), MT(0.155, 0.425, 0, 1, 0.75, 1)]]),   // a shawl over the left shoulder, wound round the body under the right arm
  loincloth: mergeG([[new THREE.BoxGeometry(0.22, 0.32, 0.012), MT(0, -0.1, 0.15)], [new THREE.BoxGeometry(0.22, 0.3, 0.012), MT(0, -0.1, -0.14)], [new THREE.CylinderGeometry(0.143, 0.143, 0.05, 14, 1, true), MT(0, 0.05, 0, 1, 1, 0.72)]]),
  seal: mergeG([[new THREE.CylinderGeometry(0.012, 0.012, 0.035, 8), MT(0.04, 0.37, 0.13)], [new THREE.TorusGeometry(0.075, 0.003, 3, 14).rotateX(Math.PI / 2 - 0.5), MT(0, 0.44, 0.06)]]),   // a cylinder seal on a cord round the neck
  marks: mergeG([1, -1].flatMap(sx => [[0.155, 0.469, 0.059], [0.183, 0.444, 0.064], [0.127, 0.451, 0.061], [0.16, 0.49, 0.02]].map(([x, y, z]) => [new THREE.SphereGeometry(0.011, 5, 4), MT(sx * x, y, z, 1, 1, 0.5)]))),   // dots on the shoulders, painted or tattooed, as on the Ubaid figurines
  beads: G1(new THREE.TorusGeometry(0.09, 0.016, 5, 16).rotateX(Math.PI / 2 - 0.3).translate(0, 0.47, 0.035)),
  belt: mergeG([[new THREE.CylinderGeometry(0.146, 0.146, 0.03, 14, 1, true), MT(0, 0.06, 0, 1, 1, 0.72)]]),
  beard: G1(new THREE.SphereGeometry(0.07, 10, 6, 0, Math.PI * 2, Math.PI * 0.38, Math.PI * 0.62).scale(0.9, 1.2, 0.8).translate(0, 0.625, 0.04)),
  cap: G1(faceCap(0.114, Math.PI * 0.42, Math.PI * 0.27, Math.PI * 0.42).scale(0.95, 1.22, 1.05).translate(0, 0.676, -0.006)),   // a rounded cap of felt or cloth
  helmet: mergeG([[new THREE.ConeGeometry(0.105, 0.16, 14, 1, true).translate(0, 0.08, 0), MT(0, 0.745, -0.006, 0.95, 1, 1.05)], [faceCap(0.116, Math.PI * 0.4, Math.PI * 0.3, Math.PI * 0.4), MT(0, 0.672, -0.006, 0.92, 1.1, 1.05)]]),   // a pointed bronze helmet
  veil: mergeG([[faceCap(0.12, Math.PI * 0.62, Math.PI * 0.29, Math.PI * 0.42), MT(0, 0.672, -0.006, 0.92, 1.12, 1.06)], [foldTube(0.1, 0.17, 0.44, 12, 8, 0.1, Math.PI * 0.9, Math.PI * 0.45), MT(0, 0.46, -0.03)]]),   // a cloth over the head and down the back
  hem: G1((() => { const g = new THREE.CylinderGeometry(0.296, 0.31, 0.1, 32, 1, true), q = g.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) < 0) q.setY(i, q.getY(i) - ((i % 2) ? 0.05 : 0)); g.computeVertexNormals(); return g; })().scale(1, 1, 0.82).translate(0, -0.8, 0)),   // the border, fringed
  sleeve: mergeG([[new THREE.CylinderGeometry(0.074, 0.068, UARM + 0.04, 8, 1, true).translate(0, -UARM / 2 + 0.02, 0), MT(0, 0, 0)], [new THREE.SphereGeometry(0.076, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), MT(0, 0.02, 0)]]),   // closed over the shoulder
  cuff: G1(new THREE.CylinderGeometry(0.06, 0.07, FARM - 0.02, 8, 1, true).translate(0, -FARM / 2 + 0.01, 0)) };   // the coloured border at the robe's foot
const PARTS = ["legL", "legR", "shinL", "shinR", "shoeL", "shoeR", "armL", "armR", "foreL", "foreR", "handL", "handR", "torso", "head", "eyeW", "eyes", "brows", "hairShort", "hairLong", "bun", "fillet", "kilt", "wrap", "wraptop", "shawl", "loincloth", "beads", "marks", "seal", "belt", "beard", "cap", "helmet", "veil", "hem", "sleeveL", "sleeveR", "cuffL", "cuffR"];
const PGEO = { sleeveL: PG.sleeve, sleeveR: PG.sleeve, cuffL: PG.cuff, cuffR: PG.cuff, legL: PG.thigh, legR: PG.thigh, shinL: PG.shin, shinR: PG.shin, shoeL: PG.shoe, shoeR: PG.shoe, armL: PG.uarm, armR: PG.uarm, foreL: PG.farm, foreR: PG.farm, handL: PG.hand, handR: PG.hand };
for (const k in PG) if (!PG[k].attributes.color) PG[k] = G1(PG[k]);
const METAL = new Set(["helmet"]);
const personMat = new THREE.MeshStandardMaterial({ roughness: 0.88, side: THREE.DoubleSide, vertexColors: true });
// roles: man, woman, child, elder, worker (in a kilt), boatman, scribe, priest, soldier, envoy (of Mittani), charioteer, alewife
function looks(i, role) { const h = k => hash(i * 13 + k, 77), pick = (A, k) => A[(h(k) * A.length) | 0];
  const r = role || (h(1) < 0.4 ? "woman" : h(2) < 0.25 ? "child" : h(3) < 0.1 ? "elder" : h(4) < 0.35 ? "worker" : "man");
  const L = { role: r, s: 0.92 + h(5) * 0.12, skin: pick(SKINS, 4), hair: r === "elder" && h(6) < 0.7 ? 0x8a8478 : pick(HAIRS, 6), cloth: pick(UNDYED, 7), cloth2: pick(BANDS, 8), hemC: pick(BANDS, 9), capC: 0xe8e0cc,
    shawl: false, beard: false, beads: false, fillet: false, sandals: h(13) < 0.55, girl: h(14) < 0.5, naked: r === "child" && h(15) < 0.35, shaven: false, robe: false, longHair: false, cap: false, helmet: false, veil: false, seal: false };
  switch (r) {
    case "man": case "elder": Object.assign(L, { robe: h(20) < 0.8, shawl: h(21) < 0.7, beard: h(10) < 0.8, longHair: h(22) < 0.7, fillet: h(12) < 0.5, seal: h(23) < 0.2 }); break;
    case "worker": Object.assign(L, { cloth: pick(UNDYED.concat(BROWNS), 7), beard: h(10) < 0.6, fillet: h(12) < 0.3 }); break;
    case "woman": Object.assign(L, { shawl: h(9) < 0.6, veil: h(24) < 0.45, beads: h(11) < 0.6, fillet: h(12) < 0.3, cloth: h(7) < 0.7 ? pick(UNDYED, 7) : pick(DYED, 7) }); break;
    case "child": L.s = 0.58 + h(5) * 0.18; break;
    case "boatman": Object.assign(L, { cloth: pick(BROWNS, 7), beard: h(10) < 0.5, sandals: false }); break;
    case "scribe": Object.assign(L, { robe: true, shawl: h(21) < 0.5, beard: h(10) < 0.6, seal: true, longHair: h(22) < 0.5 }); break;
    case "priest": Object.assign(L, { robe: true, cloth: 0xeee8da, cloth2: 0xeee8da, hemC: 0xd8d0be, shaven: true, beard: false, shawl: true, sandals: false }); break;
    case "soldier": Object.assign(L, { cloth: pick(UNDYED, 7), helmet: true, beard: h(10) < 0.7, sandals: true }); break;
    case "envoy": Object.assign(L, { robe: true, shawl: true, cloth: pick([0xece4d0, 0xdcd2ba], 7), cloth2: pick([0x2a3a8a, 0x8a2a2a, 0x5a2a5a], 8), hemC: pick([0x2a3a8a, 0x8a2a2a], 9), beard: true, longHair: true, cap: true, capC: pick([0xece4d0, 0x8a2a2a, 0x2a3a6a], 25), seal: true, sandals: true, s: 1.0 + h(5) * 0.05 }); break;
    case "charioteer": Object.assign(L, { robe: true, cloth: 0x9a8058, cloth2: 0x7a6440, hemC: 0x5a4a30, helmet: true, beard: h(10) < 0.7, sandals: true }); break;   // a long coat of bronze scales over linen (shown plain)
    case "alewife": Object.assign(L, { role: "woman", veil: h(24) < 0.4, beads: true, shawl: false }); L.alewife = true; break; }
  return L; }
const isWoman = L => L.role === "woman" || (L.role === "child" && L.girl);
function shows(L, p) { const r = L.role, w = isWoman(L), man = !w && r !== "child", covered = L.cap || L.helmet || L.veil;
  switch (p) {
    case "hairShort": return man && !L.shaven && !L.longHair && !covered; case "hairLong": return (r === "child" && L.girl) || (man && L.longHair && !L.helmet); case "bun": return r === "woman" && !L.veil;
    case "fillet": return L.fillet && !L.shaven && !covered && r !== "child";
    case "kilt": return (man && r !== "boatman" && !L.robe) || (r === "child" && !L.girl && !L.naked); case "wrap": return r === "woman" || (r === "child" && L.girl && !L.naked) || L.robe; case "wraptop": return r === "woman" || L.robe;
    case "hem": return L.robe || (r === "woman" && L.hemC !== L.cloth); case "shawl": return L.shawl; case "loincloth": return r === "boatman"; case "beads": return L.beads; case "marks": return false;
    case "belt": return (man && r !== "boatman") || r === "woman"; case "beard": return L.beard;
    // sleeves: long on the robe (as on the Syrians painted in Rekhmire's tomb), short on a woman's dress
    case "sleeveL": case "sleeveR": return L.robe || r === "woman"; case "cuffL": case "cuffR": return L.robe; case "seal": return !!L.seal; case "cap": return L.cap; case "helmet": return L.helmet; case "veil": return L.veil;
    default: return !(r === "child" && L.naked && false); } }
function colorOf(L, p) {
  if (p.startsWith("leg") || p.startsWith("shin") || p.startsWith("hand") || p === "head" || p === "torso" || p.startsWith("arm") || p.startsWith("fore")) return L.skin; if (p.startsWith("shoe")) return L.sandals ? 0x6a4a2a : L.skin;
  switch (p) { case "eyes": return 0x1e140c; case "eyeW": return 0xe8e4dc; case "brows": case "hairShort": case "hairLong": case "bun": case "beard": return L.hair; case "fillet": return 0x8a3a2a;
    case "kilt": case "wrap": case "wraptop": case "loincloth": case "sleeveL": case "sleeveR": case "cuffL": case "cuffR": return L.cloth; case "shawl": return L.cloth2; case "hem": return L.hemC; case "cap": return L.capC; case "helmet": return 0xb08a4a; case "veil": return L.veil && L.cloth2 !== L.cloth ? (L.alewife ? 0xd8ccb0 : 0xe2d8c0) : 0xe2d8c0;
    case "beads": return 0xd8b060; case "seal": return 0x2a3a6a; case "belt": return 0x6a4a2a; } return 0xffffff; }
// poses: hip flex (l), knee bend (k), shoulder swing (a), elbow bend (e, negative = forearm forward), skirt tilt (sk)
function poseOf(kind, t, ph, walkAmt = 1) { const c = t * 7 + ph, w = Math.sin(c), sway = 0.04 * Math.sin(t * 0.8 + ph);
  const P = { drop: 0, lean: 0, lL: 0, lR: 0, kL: 0.05, kR: 0.05, aL: sway, aR: -sway, eL: -0.15, eR: -0.15, sk: 0 };
  const walk = (amp = 1) => { const A = walkAmt * amp; P.lL = 0.42 * w * A; P.lR = -0.42 * w * A; P.kL = 0.08 + 0.6 * Math.max(0, Math.cos(c)) * A; P.kR = 0.08 + 0.6 * Math.max(0, -Math.cos(c)) * A; P.lean = 0.05; P.aL = -0.35 * w * A; P.aR = 0.35 * w * A; P.eL = -0.25 - 0.15 * Math.max(0, -w) * A; P.eR = -0.25 - 0.15 * Math.max(0, w) * A; };
  const sit = () => Object.assign(P, { drop: HIPY - 0.47, lL: -1.5, lR: -1.45, kL: 1.5, kR: 1.45, lean: -0.04, sk: -1.15 });
  switch (kind) {
    case "walk": walk(); break;
    case "carry": walk(0.9); Object.assign(P, { aL: -0.45, aR: -0.45, eL: -1.15, eR: -1.15 }); break;
    case "shoulder": walk(0.85); Object.assign(P, { aL: -2.6, eL: -1.0, aR: 0.35 * w, eR: -0.3 }); break;   // a load on the shoulder, steadied with one hand
    case "pull": walk(0.7); Object.assign(P, { lean: 0.45, aL: -1.2, aR: -1.0, eL: -0.3, eR: -0.4 }); break;   // hauling on the towline, leaning into it
    case "guard": Object.assign(P, { aR: -0.3, eR: -1.05, aL: -0.15, eL: -0.6 }); break;
    case "kneel": Object.assign(P, { drop: HIPY - 0.5, lL: 0.05, lR: 0.05, kL: 1.55, kR: 1.55, lean: 0.06, aL: -0.45, aR: -0.45, eL: -1.25, eR: -1.25 }); break;
    case "pray": Object.assign(P, { drop: HIPY - 0.5, lL: 0.05, lR: 0.05, kL: 1.55, kR: 1.55, lean: 0.12, aL: -0.7, aR: -0.7, eL: -1.55, eR: -1.55 }); break;
    case "sit": sit(); Object.assign(P, { aL: -0.55, aR: -0.5, eL: -0.95, eR: -1.0 - 0.15 * Math.max(0, Math.sin(t * 0.9 + ph)) }); break;
    case "write": Object.assign(P, { drop: HIPY - 0.12, lL: -1.4, lR: -1.3, kL: 0.4, kR: 0.6, lean: -0.05, aL: -1.05, aR: -1.05, eL: -1.25, eR: -1.15 - 0.12 * Math.max(0, Math.sin(t * 2.9 + ph)), spL: -0.35, spR: 0.3, sk: -1.0 }); break;   // sitting, a tablet in the left hand, the stylus in the right
    case "sitground": Object.assign(P, { drop: HIPY - 0.12, lL: -1.4, lR: -1.3, kL: 0.4, kR: 0.6, lean: -0.15, aL: -0.3, aR: -0.4, eL: -0.6, eR: -0.8 - 0.2 * Math.max(0, Math.sin(t * 0.5 + ph)), sk: -1.0 }); break;   // sitting on the ground, legs out
    case "row": { sit(); const r = Math.sin(t * 2.4); Object.assign(P, { lean: 0.22 * r, aL: -1.05 - 0.35 * r, aR: -1.05 - 0.35 * r, eL: -0.4 + 0.35 * r, eR: -0.4 + 0.35 * r }); break; }
    case "paddle": { const r = Math.sin(t * 2.1 + ph); Object.assign(P, { drop: HIPY - 0.5, lL: 0.05, lR: 0.05, kL: 1.55, kR: 1.55, lean: 0.25 + 0.15 * r, aL: -1.4 - 0.4 * r, aR: -0.6 - 0.5 * r, eL: -0.3, eR: -0.6 }); break; }   // kneeling in a dugout, paddling
    case "pole": { const q = (t * 0.35 + ph) % 1; Object.assign(P, { lean: 0.35 + 0.3 * Math.sin(q * 6.283), aL: -1.5 + 0.6 * q, aR: -1.3 + 0.6 * q, eL: -0.3, eR: -0.4, lL: 0.2, lR: -0.2 }); walk(0.5); break; }   // walking aft on the keelboat's running board, pushing on the setting pole
    case "hammer": { const q = (t * 1.6 + ph) % 1, up = q < 0.6 ? q / 0.6 : 1 - (q - 0.6) / 0.4; Object.assign(P, { lean: 0.22, lL: -0.1, lR: 0.12, kL: 0.15, kR: 0.1, aL: -0.55, eL: -0.9, aR: -0.5 - 1.9 * up, eR: -0.4 - 0.6 * up }); break; }
    case "reap": { const q = Math.sin(t * 2.2 + ph); Object.assign(P, { lean: 0.75, lL: -0.35, lR: 0.1, kL: 0.4, kR: 0.25, aL: -0.9, eL: -0.6, aR: -0.6 - 0.45 * q, eR: -0.5 - 0.3 * q }); break; }   // bent to the sickle
    case "net": { const q = (t * 0.4 + ph) % 1, up = q < 0.3 ? q / 0.3 : 1 - (q - 0.3) / 0.7; Object.assign(P, { lean: 0.1 - 0.2 * up, aL: -0.6 - 1.6 * up, aR: -0.6 - 1.8 * up, eL: -0.6, eR: -0.5 }); break; }   // casting a net
    case "hoe": { const q = (t * 0.9 + ph) % 1, up = q < 0.5 ? q / 0.5 : 1 - (q - 0.5) / 0.5; Object.assign(P, { lean: 0.35 + 0.2 * (1 - up), lL: -0.25, lR: 0.15, kL: 0.3, kR: 0.15, aL: -0.9 - 1.0 * up, aR: -0.7 - 1.0 * up, eL: -0.5, eR: -0.6 }); break; }   // hoeing the corn
    case "lever": { const q = Math.sin(t * 0.8 + ph); Object.assign(P, { lean: 0.3 + 0.25 * q, aL: -1.6 - 0.5 * q, aR: -1.6 - 0.5 * q, eL: -0.2, eR: -0.2, lL: -0.2, lR: 0.25, kL: 0.2, kR: 0.1 }); break; }   // bearing down on the press lever
    case "knead": { const q = Math.sin(t * 3 + ph); Object.assign(P, { lean: 0.3, aL: -0.9 - 0.15 * q, aR: -0.9 + 0.15 * q, eL: -0.9, eR: -0.9 }); break; }
    case "talk": { const g = Math.pow(Math.max(0, Math.sin(t * 0.55 + ph)), 4); Object.assign(P, { aL: 0.04, eL: -0.2, aR: -0.08 - 0.45 * g, eR: -0.28 - 0.85 * g - 0.15 * g * Math.sin(t * 2.1 + ph) }); break; }
    case "ride": Object.assign(P, { drop: HIPY - 0.5, lL: -0.4, lR: -0.4, kL: 0.95, kR: 0.95, spr: 0.42, aL: -0.45, aR: -0.45, eL: -0.95, eR: -0.95, lean: 0.05 }); break;
    case "dance": { const q = Math.sin(t * 4 + ph); walk(0.6); Object.assign(P, { aL: -0.6 + 0.3 * q, aR: -1.4 - 0.3 * q, eL: -0.6, eR: -0.5, lean: -0.03 }); break; }
    case "fiddle": Object.assign(P, { aL: -1.25, eL: -1.4, aR: -0.6 - 0.25 * Math.sin(t * 7 + ph), eR: -1.2 }); break;
    case "spin": Object.assign(P, { aL: -0.55, eL: -1.55, aR: -0.35, eR: -0.75 - 0.25 * Math.sin(t * 3 + ph) }); break;
    case "bow": Object.assign(P, { lean: 0.38, aL: -0.15, aR: -0.15, eL: -0.3, eR: -0.3 }); break;
    case "sell": { const g = Math.pow(Math.max(0, Math.sin(t * 0.45 + ph)), 3); Object.assign(P, { lean: 0.06, aL: -0.12, eL: -0.35, aR: -0.1 - 0.5 * g, eR: -0.3 - 0.75 * g }); break; } }
  return P; }
const _b = new THREE.Matrix4(), _hm = new THREE.Matrix4(), _sk = new THREE.Matrix4(), _j = new THREE.Matrix4(), _tmp = new THREE.Matrix4(), _q2 = new THREE.Quaternion(), _e2 = new THREE.Euler(), ZEROM = new THREE.Matrix4().makeScale(0, 0, 0), _p = V3(0, 0, 0), _s = V3(1, 1, 1);

const _M = {}, LIMB = new Set(["legL", "legR", "shinL", "shinR", "shoeL", "shoeR", "armL", "armR", "foreL", "foreR", "handL", "handR", "sleeveL", "sleeveR", "cuffL", "cuffR"]), SKIRT = new Set(["kilt", "wrap", "loincloth", "hem"]);
function partMatrices(x, y, z, h, L, P, out) { _e2.set(0, h, 0); _q2.setFromEuler(_e2); _b.compose(_p.set(x, y, z), _q2, _s.set(L.s, L.s, L.s));
  _hm.copy(_b).multiply(_tmp.makeTranslation(0, HIPY - P.drop, 0)).multiply(_j.makeRotationX(P.lean)); _sk.copy(_hm).multiply(_j.makeRotationX(P.sk - P.lean * 0.5));
  const leg = (sx, l, k, side) => { const th = _b.clone().multiply(_tmp.makeTranslation(sx, HIPY - P.drop, 0)); if (P.spr) th.multiply(_tmp.makeRotationZ(P.spr * Math.sign(sx))); th.multiply(_j.makeRotationX(l));
    const sh = th.clone().multiply(_tmp.makeTranslation(0, -THIGH, 0)).multiply(_j.makeRotationX(k));
    _M["leg" + side] = th; _M["shin" + side] = sh; _M["shoe" + side] = sh.clone().multiply(_tmp.makeTranslation(0, -SHIN, 0)).multiply(_j.makeRotationX(-(l + k) * 0.85)); };
  leg(0.085, P.lL, P.kL, "L"); leg(-0.085, P.lR, P.kR, "R");
  const arm = (sx, a, e, sp, side) => { const u = _hm.clone().multiply(_tmp.makeTranslation(sx, 0.43, 0)).multiply(_j.makeRotationX(a)).multiply(_tmp.makeRotationZ(sp)), f = u.clone().multiply(_tmp.makeTranslation(0, -UARM, 0)).multiply(_j.makeRotationX(e)), hd = f.clone().multiply(_tmp.makeTranslation(0, -FARM, 0));
    _M["arm" + side] = u; _M["fore" + side] = f; _M["hand" + side] = hd; _M["sleeve" + side] = u; _M["cuff" + side] = f; return [f, hd]; };
  arm(0.19, P.aL, P.eL, P.spL ?? -0.07, "L"); arm(-0.19, P.aR, P.eR, P.spR ?? 0.07, "R");
  for (const p of PARTS) { if (!shows(L, p)) { out.push(ZEROM); continue; } out.push(LIMB.has(p) ? _M[p] : SKIRT.has(p) ? _sk.clone() : _hm.clone()); } }
// the crowd: one instanced mesh per garment or part; each packs only the people wearing it into its first slots, so nothing unworn is drawn
class Crowd { constructor(n) { this.n = n; this.L = []; this.P = PARTS.map(p => { const im = new THREE.InstancedMesh(PGEO[p] || PG[p], METAL.has(p) ? new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.7, vertexColors: true }) : personMat, n);
      im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.setColorAt(0, new THREE.Color()); im.count = 0; scene.add(im); return { p, im, slot: new Int32Array(n).fill(-1), who: new Int32Array(n), count: 0 }; });
    this.ms = []; this._m = new THREE.Matrix4(); this._c = new THREE.Color(); this.count = 0; this.on = new Uint8Array(n); }
  free(Q, i) { const s = Q.slot[i]; if (s < 0) return; const last = --Q.count, j = Q.who[last];
    if (s !== last) { Q.im.getMatrixAt(last, this._m); Q.im.setMatrixAt(s, this._m); Q.im.getColorAt(last, this._c); Q.im.setColorAt(s, this._c); Q.slot[j] = s; Q.who[s] = j; } Q.slot[i] = -1; Q.dirty = true; }
  look(i, L) { this.L[i] = L; for (const Q of this.P) if (Q.slot[i] >= 0) { if (shows(L, Q.p)) { Q.im.setColorAt(Q.slot[i], this._c.setHex(colorOf(L, Q.p))); Q.dirty = true; } else this.free(Q, i); } }
  set(i, x, y, z, h, kind, t, walkAmt = 1) { const L = this.L[i]; this.ms.length = 0; partMatrices(x, y, z, h, L, poseOf(kind, t, i * 1.7, walkAmt), this.ms); if (!this.on[i]) { this.on[i] = 1; this.count++; }
    this.P.forEach((Q, k) => { const m = this.ms[k]; if (m === ZEROM) { if (Q.slot[i] >= 0) this.free(Q, i); return; }
      if (Q.slot[i] < 0) { const s = Q.count++; Q.slot[i] = s; Q.who[s] = i; Q.im.setColorAt(s, this._c.setHex(colorOf(L, Q.p))); Q.dirty = true; } Q.im.setMatrixAt(Q.slot[i], m); }); }
  hide(i) { if (this.on[i]) { this.on[i] = 0; this.count--; } for (const Q of this.P) this.free(Q, i); }
  done() { for (const Q of this.P) { Q.im.count = Q.count; Q.im.instanceMatrix.needsUpdate = true; if (Q.dirty && Q.im.instanceColor) { Q.im.instanceColor.needsUpdate = true; Q.dirty = false; } } } }


// ---------- small things, many times over: instanced by kind ----------
const KIT = {};
const KIT_FAR = /^(pop|wil|tam|pile|b:horse)/; function put(key, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0) { if (!KIT_FAR.test(key)) key += "@" + Math.floor(x / 140) + "," + Math.floor(z / 140); if (!KIT[key]) KIT[key] = { geo, mat, list: [], near: !KIT_FAR.test(key), cx: (Math.floor(x / 140) + 0.5) * 140, cz: (Math.floor(z / 140) + 0.5) * 140 }; KIT[key].list.push([x, y, z, sx, sy, sz, ry, rx, rz]); }
function buildKits() { for (const k in KIT) { const K = KIT[k]; if (!K.list.length) continue; const im = new THREE.InstancedMesh(K.geo, K.mat, K.list.length); K.list.forEach(([x, y, z, sx, sy, sz, ry, rx, rz], i) => { O3.position.set(x, y, z); O3.rotation.set(rx, ry, rz); O3.scale.set(sx, sy, sz); O3.updateMatrix(); im.setMatrixAt(i, O3.matrix); });
    im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); K.im = im; } }
const lathe = (pts, seg = 10) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
// a storage jar (pithos), about 1 m tall, its mouth stopped with clay and sealed; a water jar; a beer vat; a bowl; the bread oven (tannur)
const JAR_G = lathe([[0.02, 0], [0.18, 0.04], [0.34, 0.3], [0.38, 0.55], [0.32, 0.8], [0.16, 0.95], [0.15, 1.02], [0.17, 1.05], [0.0, 1.07]]);
const SJAR_G = lathe([[0.02, 0], [0.12, 0.03], [0.2, 0.2], [0.21, 0.32], [0.13, 0.45], [0.08, 0.5], [0.1, 0.53], [0.0, 0.53]]);
const VAT_G = lathe([[0.02, 0], [0.4, 0.06], [0.58, 0.45], [0.6, 0.8], [0.52, 1.1], [0.46, 1.18], [0.5, 1.22], [0.42, 1.22], [0.36, 1.0]], 12);
const BOWL_G = lathe([[0.0, 0], [0.12, 0.01], [0.17, 0.06], [0.18, 0.08], [0.16, 0.08], [0.11, 0.03], [0, 0.03]]);
const OVEN_G = lathe([[0.42, 0], [0.42, 0.5], [0.3, 0.85], [0.16, 0.95], [0.14, 0.92], [0.27, 0.82]], 9);
const CYL_G = new THREE.CylinderGeometry(1, 1, 1, 8).translate(0, 0.5, 0), BOX_G = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), SPHERE_G = new THREE.SphereGeometry(1, 10, 7);
const KM = { pot: M(0xb88a5e, { roughness: 0.9 }), potRed: M(0xa8644a, { roughness: 0.85 }), clay: M(0x8a7254, { roughness: 1 }), seal: M(0x9a7a58, { roughness: 1 }), bitumen: M(0x1e1812, { roughness: 0.4 }), wood: new THREE.MeshStandardMaterial({ map: WOOD_TEX, roughness: 0.85 }),
  reed: new THREE.MeshStandardMaterial({ map: REEDMAT_TEX, roughness: 0.95, side: THREE.DoubleSide }), straw: M(0xc8b07a), cloth: M(0xd8ccb0, { side: THREE.DoubleSide }), stone: M(0x8a8478, { roughness: 0.9 }), tablet: M(0xa08462, { roughness: 0.95 }), basket: M(0xb09060, { roughness: 1 }),
  bronze: M(0xa8803a, { metalness: 0.75, roughness: 0.35 }), dark: M(0x1a140e, { roughness: 1 }), ash: M(0x4a4440, { roughness: 1 }), fire: new THREE.MeshBasicMaterial({ color: 0xff8a3a }) };
const jar = (x, z, s = 1, y) => put("jar", JAR_G, KM.pot, x, y ?? standH(x, z, 99), z, s, s, s, hash(x | 0, z | 0) * 6);
const sjar = (x, z, s = 1, y) => put("sjar", SJAR_G, KM.potRed, x, y ?? standH(x, z, 99), z, s, s, s, hash(x | 0, z | 0) * 6);
const oven = (x, z, y) => { const gy = y ?? standH(x, z, 99); put("oven", OVEN_G, KM.clay, x, gy, z); put("ovenfire", CYL_G, KM.fire, x, gy + 0.05, z, 0.25, 0.04, 0.25); };

// ---------- the walls: three rings on the landward side, one behind another; a single wall along the bluff over the river ----------
// Terqa's triple defences were built early in the third millennium BC, each ring of mud brick many metres thick; a thousand years later
// they still stood, patched and rebuilt, round the city of Hana. Here the inner ring is the tallest; each steps in as it rises.
const RINGS = [{ k: 1.0, t: 9, h: 10.5 }, { k: 1.075, t: 7, h: 8 }, { k: 1.15, t: 6, h: 6 }];
const GATES = [{ a: Math.PI, w: 5.5, name: "west" }, { a: -Math.PI * 0.58, w: 5, name: "north" }, { a: Math.PI * 0.6, w: 5, name: "south" }];   // angles round the oval (0 = east)
const ringPt = (k, a) => [CITY.cx + Math.cos(a) * CITY.rx * k, CITY.cz + Math.sin(a) * CITY.rz * k];
const atGate = (k, a) => GATES.some(G => { const d = Math.abs(Math.atan2(Math.sin(a - G.a), Math.cos(a - G.a))) * CITY.rx * k; return d < G.w / 2; });
// a box in a wall's own frame: centred `along` the wall and `across` it (negative across = outward, away from the city) from (cx, cz)
function wb(mat, cx, cz, ry, along, across, hl, ha, y0, y1, o = {}) { const th = -ry, x = cx + Math.cos(th) * along - Math.sin(th) * across, z = cz + Math.sin(th) * along + Math.cos(th) * across; addBox(mat, x - hl, x + hl, y0, y1, z - ha, z + ha, { ...o, ry }); }
{ const RR = seeded(4321);
  for (const R of RINGS) { const per = TAU * CITY.rx * R.k, n = Math.ceil(per / 4), towerEvery = R.k === 1.0 ? 22 : R.k < 1.1 ? 30 : 0; let since = 0;
    for (let i = 0; i < n; i++) { const a0 = i / n * TAU, a1 = (i + 1) / n * TAU, am = (a0 + a1) / 2, [x0, z0] = ringPt(R.k, a0), [x1, z1] = ringPt(R.k, a1), [xm, zm] = ringPt(R.k, am);
      if (xm > BLUFF_X(zm) - 8 || atGate(R.k, am)) { since = 0; continue; } const L = Math.hypot(x1 - x0, z1 - z0) + 0.12, ry = -Math.atan2(z1 - z0, x1 - x0), g = Math.min(terrainH(x0, z0), terrainH(x1, z1), terrainH(xm, zm)) - 1.2;
      // each stretch a little different in colour and height: patched, rebuilt, weathered over a thousand years
      const o = { col: 0xffffff - (((RR() * 14) | 0) * 0x010101) - (RR() < 0.15 ? 0x0a0806 : 0), solid: false }, H = R.h * (0.96 + RR() * 0.06), T = R.t;
      wb("wall", xm, zm, ry, 0, 0, L / 2, T * 0.6, g, g + 2.2, { ...o, footShade: true });   // the battered foot, wider
      wb("wall", xm, zm, ry, 0, 0, L / 2, T * 0.52, g + 2.2, g + 3.4, o); wb("wall", xm, zm, ry, 0, 0, L / 2, T * 0.42, g + 3.4, g + H + 1.2, o);
      // the crenels: stepped merlons along the outer edge of the top, a lower parapet on the inner edge
      for (const f of [-0.25, 0.25]) { wb("wall", xm, zm, ry, f * L, -T * 0.42 + 0.35, L * 0.13, 0.35, g + H + 1.2, g + H + 2.1, o); wb("wall", xm, zm, ry, f * L, -T * 0.42 + 0.35, L * 0.07, 0.35, g + H + 2.1, g + H + 2.5, o); }
      wb("wall", xm, zm, ry, 0, T * 0.42 - 0.3, L / 2, 0.3, g + H + 1.2, g + H + 1.8, o);
      // towers, projecting outward, two metres higher, crenellated
      since += L; if (towerEvery && since >= towerEvery) { since = 0; const across = -T * 0.42 - 1.2, Tw = T * 0.84 + 2.4;
        wb("wall", xm, zm, ry, 0, across + 1.2 - Tw / 2 + T * 0.42, 3.6, Tw / 2, g, g + H + 3.4, { ...o, footShade: true });
        for (const fa of [-2.6, 0, 2.6]) wb("wall", xm, zm, ry, fa, -Tw + 0.35, 0.55, 0.35, g + H + 3.4, g + H + 4.3, o); } } }
  // the gates: a passage through each ring between two big towers
  for (const G of GATES) for (const R of RINGS) { const da = G.w / 2 / (CITY.rx * R.k) + 0.012; for (const sg of [-1, 1]) { const a = G.a + sg * (da + 0.014), [x, z] = ringPt(R.k, a), g = terrainH(x, z) - 1.2, ry = -Math.atan2(Math.cos(a) * CITY.rz, -Math.sin(a) * CITY.rx);
      wb("wall", x, z, ry, 0, 0, 3.8, R.t * 0.8, g, g + R.h + 4.4, { footShade: true, col: 0xf0e6d4, solid: false }); for (const fa of [-2.6, 0, 2.6]) wb("wall", x, z, ry, fa, -R.t * 0.8 + 0.35, 0.55, 0.35, g + R.h + 4.4, g + R.h + 5.3, { solid: false, col: 0xf0e6d4 }); } } }
// walking into the walls: blocked inside a ring's band, except at the gates; the bluff wall likewise, except at the river gate
const RIVER_GATE = { z0: 76, z1: 82 }, OVERLOOK = { z0: -52, z1: 8 };
function wallBlocks(x, z) { const r = cityR(x, z); if (r > 0.97 && r < 1.19 && x < BLUFF_X(z) - 7) { const a = Math.atan2((z - CITY.cz) / CITY.rz, (x - CITY.cx) / CITY.rx);
    for (const R of RINGS) { const halfK = R.t / 2 / CITY.rx * 1.05; if (Math.abs(r - R.k) < halfK && !atGate(R.k, a)) return true; } }
  const bx = BLUFF_X(z); if (cityR(x, z) < 1.05 && x > bx - 5.5 && x < bx - 1 && !(z > RIVER_GATE.z0 && z < RIVER_GATE.z1)) return true; return false; }
// the bluff wall, along the top of the bluff; low (a parapet) at the overlook, cut by the river gate
{ for (let z = -330; z < 340; z += 4) { const zm = z + 2; if (cityR(BLUFF_X(zm) - 3, zm) > 1.02) continue; if (zm > RIVER_GATE.z0 - 1 && zm < RIVER_GATE.z1 + 1) continue; if (zm > OVERLOOK.z0 + 1 && zm < OVERLOOK.z1 - 1) continue; const bx = BLUFF_X(zm), g = terrainH(bx - 3, zm) - 1.5;
    addBox("wall", bx - 5.5, bx - 1, g, g + 7.5, z, z + 4.05, { footShade: true, col: 0xf0e6d4, solid: false }); for (const f of [0.6, 2.6]) addBox("wall", bx - 1.7, bx - 1, g + 7.5, g + 8.4, z + f, z + f + 1.1, { solid: false, col: 0xf0e6d4 });
    if (((z + 330) / 4) % 6 === 0) { addBox("wall", bx - 6, bx + 1.5, g, g + 9.5, z - 2, z + 4, { footShade: true, col: 0xf0e6d4, solid: false }); for (const f of [-1.5, 1, 3.5]) addBox("wall", bx + 0.6, bx + 1.5, g + 9.5, g + 10.4, z + f - 0.5, z + f + 0.5, { solid: false, col: 0xf0e6d4 }); } }
  // the river gate: two towers, and a timber lintel over the passage
  const gz = (RIVER_GATE.z0 + RIVER_GATE.z1) / 2, bx = BLUFF_X(gz), gy = terrainH(bx - 6, gz);
  for (const z of [RIVER_GATE.z0 - 4.5, RIVER_GATE.z1 + 4.5]) addBox("brick", bx - 7, bx + 0.5, gy - 3, gy + 9.5, z - 3.5, z + 3.5, { footShade: true, col: 0xf0e6d4 });
  addBox("wood", bx - 6.5, bx + 0.2, gy + 4.2, gy + 4.6, RIVER_GATE.z0 - 1, RIVER_GATE.z1 + 1, { solid: false }); addBox("brick", bx - 6.5, bx + 0.2, gy + 4.6, gy + 9.5, RIVER_GATE.z0 - 1, RIVER_GATE.z1 + 1, { solid: false }); }

// ---------- the ramp: from the river gate down the face of the bluff to the harbour ----------
const RAMP = (() => { const gz = (RIVER_GATE.z0 + RIVER_GATE.z1) / 2, x0 = BLUFF_X(gz) + 0.5, y0 = terrainH(BLUFF_X(gz) - 6, gz), z1 = 210, x1 = BLUFF_X(z1) + 22, y1 = 2.75, W = 5;
  // a level landing outside the gate, then the ramp, built of earth faced with brick, a low wall on its outer side
  addSurf(x0 - 7, x0 + 6, gz - 4, gz + 6, y0); addBox("brick", x0, x0 + 6, y0 - 8, y0, gz - 4, gz + 6, { solid: false, footShade: true });
  const zs = gz + 6, n = Math.ceil((z1 - zs) / 2); const at = f => [lerpN(x0 + 3, x1, f), lerpN(zs, z1, f), lerpN(y0, y1, f)];
  for (let i = 0; i < n; i++) { const [xa, za, ya] = at(i / n), [xb, zb, yb] = at((i + 1) / n); const xm = (xa + xb) / 2;
    addSurf(xm - W / 2, xm + W / 2, za, zb + 0.01, ya, yb, "z"); const base = Math.min(ya, yb) - 6;
    addBox("brick", xm - W / 2, xm + W / 2, base, Math.max(ya, yb) - 0.12, za, zb + 0.02, { solid: false, footShade: true, col: 0xe8dccb });
    addBox("brick", xm + W / 2, xm + W / 2 + 0.6, Math.min(ya, yb) - 0.5, Math.max(ya, yb) + 0.9, za, zb + 0.02, { solid: false }); }
  return { x0, y0, gz, x1, z1, y1, W, at, n }; })();
function rampBlocks(x, z, y) { if (z < RAMP.gz + 6 || z > RAMP.z1) return false; const f = (z - RAMP.gz - 6) / (RAMP.z1 - RAMP.gz - 6), [xm, , ym] = RAMP.at(f);
  if (Math.abs(y - ym) > 1.2) return false; return x > xm + RAMP.W / 2 - 0.1 && x < xm + RAMP.W / 2 + 0.8; }

// ---------- the temple of Dagan, on the summit of the tell ----------
// Dagan was the great god of the Middle Euphrates, "lord of Terqa" in the letters from Mari; kings of Mari and of Hana brought him offerings.
// His temple at Terqa is known from texts, but has not been found. This one follows the temples of the region in this period (Emar,
// Ekalte, Munbaqa): a long room entered at one end through a porch between the side walls ("in antis"), the god's image at the far end,
// raised on a podium; the outer walls articulated with buttresses and recesses in the old Mesopotamian way; a courtyard paved with baked
// brick set in bitumen; a precinct wall.
const TEMPLE = (() => { const cx = 120, cz = -24, W = 76, D = 60; let top = -1e9; for (let x = cx - W / 2; x <= cx + W / 2; x += 4) for (let z = cz - D / 2; z <= cz + D / 2; z += 4) top = Math.max(top, terrainH(x, z)); top += 0.6;
  // the platform, faced with brick, paved on top; steps up on the west, where the street arrives
  const low = terrainH(cx - W / 2, cz); addBox("brick", cx - W / 2, cx + W / 2, low - 3, top - 0.15, cz - D / 2, cz + D / 2, { solid: false, footShade: true, col: 0xf0e6d6 });
  addBox("pave", cx - W / 2, cx + W / 2, top - 0.15, top, cz - D / 2, cz + D / 2, { solid: false }); addSurf(cx - W / 2, cx + W / 2, cz - D / 2, cz + D / 2, top);
  const steps = Math.ceil((top - low) / 0.3); for (let k = 0; k < steps; k++) { const y = low + (k + 1) * (top - low) / steps, x = cx - W / 2 - (steps - k) * 0.4; addBox("brick", x, x + 0.42, low - 1, y, cz - 4, cz + 4, { solid: false, col: 0xf0e6d6 }); addSurf(x, x + 0.42, cz - 4, cz + 4, y); }
  // the precinct wall, with its gateway on the west
  const pw = 0.9, ph = 3.4; for (const [x0, x1, z0, z1] of [[cx - W / 2, cx + W / 2, cz - D / 2, cz - D / 2 + pw], [cx - W / 2, cx + W / 2, cz + D / 2 - pw, cz + D / 2], [cx + W / 2 - pw, cx + W / 2, cz - D / 2, cz + D / 2], [cx - W / 2, cx - W / 2 + pw, cz - D / 2, cz - 4.5], [cx - W / 2, cx - W / 2 + pw, cz + 4.5, cz + D / 2]])
    addBox("mud", x0, x1, top - 0.2, top + ph, z0, z1, { col: 0xf6eee2 });
  for (const s of [-1, 1]) addBox("mud", cx - W / 2 - 0.6, cx - W / 2 + 2.2, top - 0.2, top + ph + 1.6, cz + s * 6 - 1.5, cz + s * 6 + 1.5, { col: 0xf6eee2 });
  // the temple: 30 m by 15 m outside, walls 2.6 m thick, 10 m high, a porch between the projecting side walls, the cella behind
  const tx0 = cx - 8, tx1 = tx0 + 30, tz0 = cz - 7.5, tz1 = cz + 7.5, tw = 2.6, th = 10, y = top, porch = 6;
  addBox("brick", tx0 + porch, tx1, y, y + th, tz0, tz0 + tw, { col: 0xf4ecde }); addBox("brick", tx0 + porch, tx1, y, y + th, tz1 - tw, tz1, { col: 0xf4ecde }); addBox("brick", tx1 - tw, tx1, y, y + th, tz0, tz1, { col: 0xf4ecde });
  for (const s of [-1, 1]) addBox("brick", tx0, tx0 + porch, y, y + th - 1, s < 0 ? tz0 : tz1 - tw, s < 0 ? tz0 + tw : tz1, { col: 0xf4ecde });   // the antae: the side walls run forward to frame the porch
  addBox("brick", tx0 + porch, tx0 + porch + tw, y, y + th, tz0 + tw, cz - 1.6, { col: 0xf4ecde }); addBox("brick", tx0 + porch, tx0 + porch + tw, y, y + th, cz + 1.6, tz1 - tw, { col: 0xf4ecde });   // the front wall of the cella, its door 3.2 m wide
  addBox("brick", tx0 + porch, tx0 + porch + tw, y + 5.2, y + th, cz - 1.6, cz + 1.6, { col: 0xf4ecde, solid: false }); addBox("wood", tx0 + porch - 0.1, tx0 + porch + tw + 0.1, y + 4.9, y + 5.2, cz - 2, cz + 2, { solid: false });
  addBox("wood", tx0 + porch + tw, tx1 - tw, y + th - 0.4, y + th, tz0 + tw, tz1 - tw, { solid: false }); addBox("mud", tx0 + porch + tw, tx1 - tw, y + th, y + th + 0.4, tz0 + tw, tz1 - tw, { solid: false });   // the roof: timber beams under earth
  addBox("wood", tx0, tx0 + porch, y + th - 1.3, y + th - 1, tz0 + tw, tz1 - tw, { solid: false });
  // the buttresses and recesses down the long sides and the back: a rhythm of light and shadow
  for (let x = tx0 + 1.6; x < tx1 - 1; x += 2.4) for (const s of [-1, 1]) addBox("brick", x - 0.6, x + 0.6, y, y + th + 0.3, s < 0 ? tz0 - 0.45 : tz1, s < 0 ? tz0 : tz1 + 0.45, { col: 0xf8f0e2, solid: false });
  for (let z = tz0 + 1.5; z < tz1 - 1; z += 2.4) addBox("brick", tx1, tx1 + 0.45, y, y + th + 0.3, z - 0.6, z + 0.6, { col: 0xf8f0e2, solid: false });
  // inside: the podium at the far end with the god's seated image; an offering table, incense stands, lamps
  const cella = { x0: tx0 + porch + tw, x1: tx1 - tw, z0: tz0 + tw, z1: tz1 - tw };
  addBox("brick", cella.x1 - 3, cella.x1, y, y + 1.1, cz - 2.5, cz + 2.5, { col: 0xe8dcc8 }); addSurf(cella.x1 - 3, cella.x1, cz - 2.5, cz + 2.5, y + 1.1);
  for (let k = 0; k < 4; k++) addBox("brick", cella.x1 - 3 - (k + 1) * 0.35, cella.x1 - 3 - k * 0.35, y, y + 1.1 * (4 - k) / 5, cz - 1.2, cz + 1.2, { col: 0xe8dcc8, solid: false });
  addBox("plain", cella.x1 - 5.6, cella.x1 - 4.6, y, y + 0.9, cz - 0.9, cz + 0.9, { col: 0x8a6a48 });
  for (const s of [-1, 1]) { put("incense", CYL_G, KM.potRed, cella.x1 - 4, y, cz + s * 2.8, 0.18, 1.1, 0.18); put("lamp", BOWL_G, KM.pot, cella.x1 - 4, y + 1.1, cz + s * 2.8, 0.8, 0.8, 0.8); }
  // the image: Dagan seated, bearded, in a horned cap (his look is not known: the horns mark a god), of wood overlaid with gold and silver
  // The image of Dagan. How he was shown is not known; this follows the seated gods of Syria in this period (the gilded bronze figures from
  // Ugarit; the god El on his throne): a long robe with a fringed border, a horned crown, the right hand raised in blessing, a cup in the
  // left. Cult images were of wood overlaid with gold, the eyes inlaid, the beard of lapis lazuli, dressed in costly garments.
  const god = new THREE.Group(), gold = M(0xd4aa48, { metalness: 0.85, roughness: 0.28 }), lapis = M(0x1c2a5a, { roughness: 0.45 }), robeM = M(0x6a2430, { roughness: 0.6 }), band = M(0xb8902e, { metalness: 0.6, roughness: 0.4 }), wood = KM.wood;
  { const L = { role: "man", s: 1.35, skin: 0, hair: 0, cloth: 0, cloth2: 0, hemC: 0, robe: true, shawl: true, beard: true, longHair: true, sandals: true }, P = poseOf("sit", 0, 0); Object.assign(P, { aR: -1.45, eR: -1.65, spR: 0.35, aL: -0.55, eL: -1.05 });
    const out = []; partMatrices(0, 0, 0, 0, L, P, out); const matFor = pn => /^(leg|shin|arm|fore|hand|head|torso)/.test(pn) ? gold : /hair|beard|brows/.test(pn) ? lapis : pn === "eyes" ? M(0x101010) : pn === "eyeW" ? M(0xf0ece0) : /hem|shawl|belt|seal/.test(pn) ? band : /shoe/.test(pn) ? gold : robeM;
    PARTS.forEach((pn, k) => { if (out[k] === ZEROM) return; const m = new THREE.Mesh(PGEO[pn] || PG[pn], matFor(pn)); m.applyMatrix4(out[k]); m.castShadow = true; god.add(m); });
    const head = out[PARTS.indexOf("head")], crown = new THREE.Group(); crown.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.115, 0.3, 14), gold)); crown.children[0].position.y = 0.15;
    for (let k = 0; k < 3; k++) for (const sx of [-1, 1]) { const hn = new THREE.Mesh(new THREE.TorusGeometry(0.085 - k * 0.01, 0.012, 4, 10, Math.PI * 0.75), gold); hn.position.set(sx * 0.07, 0.05 + k * 0.08, 0.02); hn.rotation.set(0, Math.PI / 2, sx > 0 ? -0.2 : Math.PI + 0.2); crown.add(hn); }
    crown.applyMatrix4(new THREE.Matrix4().copy(head).multiply(new THREE.Matrix4().makeTranslation(0, 0.755, -0.006))); god.add(crown);
    const cup = new THREE.Mesh(BOWL_G, gold); cup.applyMatrix4(new THREE.Matrix4().copy(out[PARTS.indexOf("handL")]).multiply(new THREE.Matrix4().makeTranslation(0, -0.08, 0.04).multiply(new THREE.Matrix4().makeScale(0.6, 0.7, 0.6)))); god.add(cup);
    // the throne, its seat at the height of his knees; a footstool
    const seat = 0.47 * 1.35; for (const [w, h, d, y, z] of [[0.95, seat, 0.75, 0, -0.05], [0.95, 1.0, 0.12, seat, -0.42], [0.8, 0.18, 0.4, 0, 0.55]]) { const b = new THREE.Mesh(BOX_G, wood); b.scale.set(w, h, d); b.position.set(0, y, z); b.castShadow = true; god.add(b); }
    const gtrim = new THREE.Mesh(BOX_G, band); gtrim.scale.set(0.97, 0.04, 0.77); gtrim.position.set(0, seat - 0.02, -0.05); god.add(gtrim); }
  god.rotation.y = -Math.PI / 2; god.position.set(cella.x1 - 1.4, y + 1.1, cz); scene.add(god);
  const light = new THREE.PointLight(0xffb070, 0, 14, 1.6); light.position.set(cella.x1 - 4, y + 2, cz); scene.add(light);
  // in the courtyard: the altar for burnt offerings, a basin, a stand of jars
  addBox("brick", cx - 22, cx - 19, top, top + 1.1, cz - 1.5, cz + 1.5, { col: 0xf0e6d6 }); put("basin", BOWL_G, KM.stone, cx - 30, top, cz + 14, 7, 4, 7); for (let k = 0; k < 5; k++) jar(cx + 30, cz - 26 + k * 1.2, 1, top);
  return { cx, cz, W, D, top, tx0, tx1, tz0, tz1, cella, god, light, inCella: (x, z) => x > cella.x0 && x < cella.x1 && z > cella.z0 && z < cella.z1 }; })();
// the overlook: a terrace on the bluff behind the temple, at its parapet the whole valley up and down stream
const OVER = (() => { const z0 = OVERLOOK.z0 + 2, z1 = OVERLOOK.z1 - 2, xb = BLUFF_X((z0 + z1) / 2), x1 = xb - 5.5, x0 = x1 - 26; let y = -1e9, ylo = 1e9; for (let x = x0; x < x1; x += 2) for (let z = z0; z < z1; z += 2) { const h = terrainH(x, z); y = Math.max(y, h); ylo = Math.min(ylo, h); } y += 1.2;
  addBox("brick", x0, x1, ylo - 2, y - 0.1, z0, z1, { solid: false, footShade: true, col: 0xf0e6d6 }); addBox("pave", x0, x1, y - 0.1, y, z0, z1, { solid: false }); addSurf(x0, x1, z0, z1, y);
  addBox("brick", x1, x1 + 0.7, ylo - 2, y + 0.95, z0 - 1, z1 + 1, { col: 0xf0e6d6 }); addBox("brick", x1 + 0.7, x1 + 4.5, ylo - 2, y - 0.3, z0 - 1, z1 + 1, { col: 0xf0e6d6, solid: false });   // the parapet, waist high, at the brink
  // steps up from the street on the west
  const gy = terrainH(x0 - 3, (z0 + z1) / 2), n = Math.max(2, Math.ceil((y - gy) / 0.3)); for (let k = 0; k < n; k++) { const yy = gy + (k + 1) * (y - gy) / n, xx = x0 - (n - k) * 0.4; addBox("brick", xx, xx + 0.42, gy - 1, yy, (z0 + z1) / 2 - 3, (z0 + z1) / 2 + 3, { solid: false, col: 0xf0e6d6 }); addSurf(xx, xx + 0.42, (z0 + z1) / 2 - 3, (z0 + z1) / 2 + 3, yy); }
  return { x0, x1, z0, z1, y }; })();

// ---------- houses: mud-brick courtyard houses, packed wall to wall along streets and narrow alleys ----------
// A house of the Middle Euphrates in the second millennium: rooms round an open courtyard, the walls of mud brick plastered with mud,
// flat roofs of poles, reed mats and packed earth, reached by a stair of mud brick from the courtyard; in the courtyard a bread oven, jars,
// a grindstone, an awning of reed matting on poles against the sun. The street door opens into a passage, so no one sees in.
const HOUSES = [];
function addHouse(x0, z0, w, d, door, o = {}) { let fy = -1e9, gmin = 1e9; for (let x = x0; x <= x0 + w; x += 2) for (let z = z0; z <= z0 + d; z += 2) { const h = terrainH(x, z); fy = Math.max(fy, h); gmin = Math.min(gmin, h); } fy += 0.08;
  const t = 0.6, H = o.H ?? 3.1, x1 = x0 + w, z1 = z0 + d, col = o.col ?? (0xffffff - ((hash(x0 | 0, z0 | 0) * 12) | 0) * 0x010101), cw = w * 0.42, cd = d * 0.42, cx0 = x0 + (w - cw) / 2, cz0 = z0 + (d - cd) / 2, cx1 = cx0 + cw, cz1 = cz0 + cd;
  addBox("mud", x0, x1, gmin - 0.4, fy, z0, z1, { solid: false, col }); addSurf(x0, x1, z0, z1, fy);   // the floor, built up level
  // the outer walls, a door (1 m) in the middle of the street side; a parapet round the roof
  const wall = (ax0, ax1, az0, az1, y0, y1) => addBox("mud", ax0, ax1, y0, y1, az0, az1, { col, footShade: true });
  const side = (s) => { const dz = s === "N" || s === "S", dx0 = dz ? x0 : s === "W" ? x0 : x1 - t, dx1 = dz ? x1 : dx0 + t, dzz0 = dz ? (s === "N" ? z0 : z1 - t) : z0, dzz1 = dz ? dzz0 + t : z1;
    if (door === s) { const mid = dz ? (x0 + x1) / 2 : (z0 + z1) / 2; if (dz) { wall(dx0, mid - 0.55, dzz0, dzz1, fy, fy + H + 0.6); wall(mid + 0.55, dx1, dzz0, dzz1, fy, fy + H + 0.6); addBox("mud", mid - 0.55, mid + 0.55, fy + 2.1, fy + H + 0.6, dzz0, dzz1, { col, solid: false }); addBox("wood", mid - 0.6, mid + 0.6, fy + 2.0, fy + 2.15, dzz0 - 0.05, dzz1 + 0.05, { solid: false }); }
      else { wall(dx0, dx1, dzz0, mid - 0.55, fy, fy + H + 0.6); wall(dx0, dx1, mid + 0.55, dzz1, fy, fy + H + 0.6); addBox("mud", dx0, dx1, fy + 2.1, fy + H + 0.6, mid - 0.55, mid + 0.55, { col, solid: false }); addBox("wood", dx0 - 0.05, dx1 + 0.05, fy + 2.0, fy + 2.15, mid - 0.6, mid + 0.6, { solid: false }); } }
    else wall(dx0, dx1, dzz0, dzz1, fy, fy + H + 0.6); };
  for (const s of ["N", "S", "W", "E"]) side(s);
  // the courtyard's walls, each with a doorway into the rooms behind
  const inner = (ax0, ax1, az0, az1, alongX) => { if (alongX) { const m = (ax0 + ax1) / 2 + (hash(ax0 | 0, 3) - 0.5) * cw * 0.4; wall(ax0, m - 0.45, az0, az1, fy, fy + H); wall(m + 0.45, ax1, az0, az1, fy, fy + H); addBox("mud", m - 0.45, m + 0.45, fy + 1.95, fy + H, az0, az1, { col, solid: false }); }
    else { const m = (az0 + az1) / 2 + (hash(az0 | 0, 5) - 0.5) * cd * 0.4; wall(ax0, ax1, az0, m - 0.45, fy, fy + H); wall(ax0, ax1, m + 0.45, az1, fy, fy + H); addBox("mud", ax0, ax1, fy + 1.95, fy + H, m - 0.45, m + 0.45, { col, solid: false }); } };
  inner(cx0, cx1, cz0 - 0.5, cz0, true); inner(cx0, cx1, cz1, cz1 + 0.5, true); inner(cx0 - 0.5, cx0, cz0 - 0.5, cz1 + 0.5, false); inner(cx1, cx1 + 0.5, cz0 - 0.5, cz1 + 0.5, false);
  // partitions between the rooms, at the courtyard's corners
  for (const [px, pz, alongX] of [[cx0, z0 + t, false], [cx1, z0 + t, false], [cx0, cz1 + 0.5, false], [cx1, cz1 + 0.5, false]]) wall(px - 0.25, px + 0.25, pz, pz === z0 + t ? cz0 - 0.5 : z1 - t, fy, fy + H);
  // the passage from the street door into the courtyard: a gap through the room on that side
  // the roof over the rooms, leaving the courtyard open: poles, matting and earth, its edge showing the pole ends
  const R = fy + H, roofs = [[x0, x1, z0, cz0 - 0.5], [x0, x1, cz1 + 0.5, z1], [x0, cx0 - 0.5, cz0 - 0.5, cz1 + 0.5], [cx1 + 0.5, x1, cz0 - 0.5, cz1 + 0.5]];
  for (const [a0, a1, b0, b1] of roofs) { addBox("mud", a0, a1, R, R + 0.3, b0, b1, { col, solid: false }); addSurf(a0, a1, b0, b1, R + 0.3); }
  for (let x = cx0 + 0.3; x < cx1; x += 1.0) for (const z of [cz0 - 0.55, cz1 + 0.55]) put("polend", BOX_G, KM.wood, x, R + 0.02, z, 0.12, 0.12, 0.14);
  // the stair to the roof, along the courtyard's north side: 11 steps of brick
  const sx0 = cx0 + 0.1, sz = cz0 + 0.05, n = 6, sw = Math.min(0.5, (cw - 0.4) / n); for (let k = 0; k < n; k++) { const yk = fy + (k + 1) * (H + 0.3) / n; addBox("mud", sx0 + k * sw, sx0 + (k + 1) * sw + 0.01, fy, yk, sz, sz + 0.9, { col, solid: false }); addSurf(sx0 + k * sw, sx0 + (k + 1) * sw + 0.01, sz, sz + 0.9, yk); }
  // the courtyard: an oven, jars, a grindstone, and an awning on four poles
  const R2 = seeded((x0 * 31 + z0 * 17) | 0), ccx = (cx0 + cx1) / 2, ccz = (cz0 + cz1) / 2 + 0.6;
  if (R2() < 0.8) oven(cx1 - 0.7, cz1 - 0.7, fy); for (let k = 0; k < 1 + (R2() * 3 | 0); k++) jar(cx0 + 0.6 + k * 0.8, cz1 - 0.55, 0.85 + R2() * 0.2, fy);
  if (R2() < 0.6) { put("quern", BOX_G, KM.stone, ccx + 0.8, fy, ccz, 0.55, 0.18, 0.32, R2()); put("rubber", BOX_G, KM.stone, ccx + 0.8, fy + 0.18, ccz, 0.25, 0.08, 0.14, R2()); }
  if (R2() < 0.75) { const ax0 = ccx - cw * 0.3, ax1 = ccx + cw * 0.3, az0 = ccz - cd * 0.2, az1 = ccz + cd * 0.3; for (const [px, pz] of [[ax0, az0], [ax1, az0], [ax0, az1], [ax1, az1]]) put("pole", CYL_G, KM.wood, px, fy, pz, 0.05, 2.5, 0.05); addBox("reed", ax0 - 0.2, ax1 + 0.2, fy + 2.45, fy + 2.5, az0 - 0.2, az1 + 0.2, { solid: false }); }
  // the street door's wooden leaf, standing open against the passage wall; small vents high in the outer walls
  { const mid = door === "N" || door === "S" ? (x0 + x1) / 2 : (z0 + z1) / 2; if (door === "S") addBox("wood", mid + 0.45, mid + 0.52, fy, fy + 1.95, z1 - t - 0.95, z1 - t, { solid: false }); else if (door === "N") addBox("wood", mid + 0.45, mid + 0.52, fy, fy + 1.95, z0 + t, z0 + t + 0.95, { solid: false });
    else if (door === "E") addBox("wood", x1 - t - 0.95, x1 - t, fy, fy + 1.95, mid + 0.45, mid + 0.52, { solid: false }); else addBox("wood", x0 + t, x0 + t + 0.95, fy, fy + 1.95, mid + 0.45, mid + 0.52, { solid: false });
    for (const f of [0.25, 0.75]) { addBox("dark", x0 + w * f - 0.18, x0 + w * f + 0.18, fy + 2.35, fy + 2.6, z0 - 0.02, z0 + 0.1, { solid: false }); addBox("dark", x0 + w * f - 0.18, x0 + w * f + 0.18, fy + 2.35, fy + 2.6, z1 - 0.1, z1 + 0.02, { solid: false }); } }
  // on some roofs a room (for sleeping in the hot months, or storage); on others firewood, reed bundles, jars, a mat
  { const RR = seeded((x0 * 7 + z0 * 13) | 0), rr = RR(); if (rr < 0.22) { const rx0 = x0 + 0.1, rz0 = z0 + 0.1, rw = Math.min(4.2, (w - cw) / 2 + 2), rd = 3.6, ry0 = R + 0.3; for (const [a0, a1, b0, b1] of [[rx0, rx0 + rw, rz0, rz0 + 0.5], [rx0, rx0 + 0.5, rz0, rz0 + rd], [rx0 + rw - 0.5, rx0 + rw, rz0, rz0 + rd]]) addBox("mud", a0, a1, ry0, ry0 + 2.4, b0, b1, { col });
      addBox("mud", rx0, rx0 + rw * 0.3, ry0, ry0 + 2.4, rz0 + rd - 0.5, rz0 + rd, { col }); addBox("mud", rx0 + rw * 0.3 + 0.9, rx0 + rw, ry0, ry0 + 2.4, rz0 + rd - 0.5, rz0 + rd, { col }); addBox("mud", rx0, rx0 + rw, ry0 + 2.4, ry0 + 2.65, rz0, rz0 + rd, { col, solid: false }); }
    else if (rr < 0.6) { const ry0 = R + 0.3, bx = x1 - 2.2, bz = z1 - 2; for (let k = 0; k < 3; k++) put("firewood", CYL_G, KM.wood, bx - k * 0.3, ry0 + 0.15, bz, 0.12, 1.5, 0.12, 0.2 * k, 0, Math.PI / 2); for (let k = 0; k < 2; k++) put("reedbundle", CYL_G, KM.straw, x0 + 1.5, ry0 + 0.2 + k * 0.35, z1 - 2 - k * 0.1, 0.18, 2.6, 0.18, Math.PI / 2, Math.PI / 2); if (RR() < 0.5) sjar(x1 - 1.2, z0 + 1.2, 0.9, ry0); addBox("reed", x0 + 1, x0 + 2.8, ry0 + 0.01, ry0 + 0.03, z0 + 1, z0 + 2.2, { solid: false }); } }
  const Hh = { x0, z0, x1, z1, w, d, fy, H, door, cx0, cx1, cz0, cz1, col, ...o }; HOUSES.push(Hh); return Hh; }

// ---------- the streets ----------
// River Street runs in from the river gate; the West Street from the west gate; streets from the north and south gates meet it; a street
// climbs north to the temple's gate. The rest is alleys between the houses, two or three metres wide.
const GZ = (RIVER_GATE.z0 + RIVER_GATE.z1) / 2;
const STREETS = [[[BLUFF_X(GZ) - 6, GZ], [-120, GZ]], [[ringPt(1, Math.PI)[0] + 6, ringPt(1, Math.PI)[1]], [60, 10]], [[60, GZ], [60, -24], [TEMPLE.cx - TEMPLE.W / 2 - 4, -24]],
  [[ringPt(1, GATES[1].a)[0], ringPt(1, GATES[1].a)[1] + 6], [-104, 10]], [[ringPt(1, GATES[2].a)[0], ringPt(1, GATES[2].a)[1] - 6], [-127, 10]], [[-120, GZ], [-120, 10]], [[OVER.x0 - 6, (OVER.z0 + OVER.z1) / 2], [TEMPLE.cx + TEMPLE.W / 2 + 2, (OVER.z0 + OVER.z1) / 2]]].map(line);
const nearStreet = (x, z, m) => STREETS.some(S => S.d(x, z) < m);
// the districts' own buildings are placed first; houses fill round them
const RESERVED = [], GARDENS = [], PALMS_AT = [], PENS = [];
const reserve = (x0, x1, z0, z1) => RESERVED.push([x0, x1, z0, z1]);
const reserved = (x0, x1, z0, z1, m = 1) => RESERVED.some(([a0, a1, b0, b1]) => x1 + m > a0 && x0 - m < a1 && z1 + m > b0 && z0 - m < b1);
reserve(TEMPLE.cx - TEMPLE.W / 2 - 8, TEMPLE.cx + TEMPLE.W / 2 + 2, TEMPLE.cz - TEMPLE.D / 2 - 2, TEMPLE.cz + TEMPLE.D / 2 + 2); reserve(OVER.x0 - 8, OVER.x1 + 6, OVER.z0 - 2, OVER.z1 + 2);

// ---------- River Street: shops and workshops open to the street, and the inn by the gate ----------
// The shops: a room open on the street, its goods set out at the front: pots, baskets, cloth, copper, oil and wine in jars.
const SHOPS = [];
{ const R = seeded(77); for (const side of [-1, 1]) for (let x = 120; x < BLUFF_X(GZ) - 30; x += 5.2) { if (side > 0 && x > 214) continue; const z0 = side < 0 ? GZ - 3 - 5.5 : GZ + 3, z1 = z0 + 5.5, fy = Math.max(terrainH(x, z0), terrainH(x + 5, z1)) + 0.08, H = 3.0, col = 0xfaf2e6 - ((R() * 10) | 0) * 0x010101;
    addBox("mud", x, x + 5.2, fy - 1, fy, z0, z1, { solid: false, col }); addSurf(x, x + 5.2, z0, z1, fy);
    addBox("mud", x, x + 0.5, fy, fy + H, z0, z1, { col }); const back = side < 0 ? [z0, z0 + 0.5] : [z1 - 0.5, z1]; addBox("mud", x, x + 5.2, fy, fy + H, back[0], back[1], { col });
    addBox("mud", x, x + 5.2, fy + H, fy + H + 0.35, z0, z1, { col, solid: false });   // the roof; the street side open, with a reed awning out over the street
    const fz = side < 0 ? z1 : z0; for (const px of [x + 0.4, x + 4.8]) put("pole", CYL_G, KM.wood, px, fy, side < 0 ? z1 + 1.6 : z0 - 1.6, 0.05, 2.4, 0.05); addBox("reed", x, x + 5.2, fy + 2.35, fy + 2.4, side < 0 ? z1 : z0 - 1.8, side < 0 ? z1 + 1.8 : z0, { solid: false });
    const kind = ["pots", "baskets", "cloth", "copper", "jars", "pots", "bread", "sandals"][(R() * 8) | 0], gz = side < 0 ? z1 - 1.2 : z0 + 1.2, S = { x: x + 2.6, z: (z0 + z1) / 2, fz, side, kind, fy }; SHOPS.push(S);
    for (let k = 0; k < 5; k++) { const gx = x + 0.9 + k * 0.85; if (kind === "pots") put("bowl", BOWL_G, KM.potRed, gx, fy, gz, 1.3, 1.3, 1.3); else if (kind === "baskets") put("basket", CYL_G, KM.basket, gx, fy, gz, 0.28, 0.32, 0.28); else if (kind === "cloth") for (let q = 0; q < 4 + (k % 3); q++) addBox("plain", gx - 0.3 + (q % 2) * 0.02, gx + 0.3 - (q % 3) * 0.02, fy + q * 0.06, fy + q * 0.06 + 0.055, gz - 0.38 + (q % 2) * 0.03, gz + 0.38, { col: [0xe6dcc4, 0x8a4a36, 0x4a5272, 0xd0c4a6, 0xa08048, 0x6a5a48][(k + q) % 6], solid: false });
      else if (kind === "copper") put("ingot", BOX_G, KM.bronze, gx, fy, gz, 0.5, 0.05, 0.3, R()); else if (kind === "jars") sjar(gx, gz, 1, fy); else if (kind === "bread") put("loaf", SPHERE_G, KM.straw, gx, fy + 0.05, gz, 0.15, 0.04, 0.15); else put("sandal", BOX_G, KM.wood, gx, fy, gz, 0.1, 0.02, 0.26); }
    reserve(x, x + 5.2, Math.min(z0, z0 - 2), Math.max(z1, z1 + 2)); } }
// The inn by the river gate: where boatmen, drivers and travellers drank and slept. Beer was brewed from barley in big jars and drunk
// through long reed straws to leave the husks behind; the alewife ran the house (in Babylonian law the keeper of a beer house was usually a
// woman). A front room open to the street with benches of mud brick under reed mats; behind, the courtyard with the ovens and the vats.
const INN = (() => { const x0 = BLUFF_X(GZ) - 36, x1 = x0 + 24, z0 = GZ + 3, z1 = z0 + 20; reserve(x0 - 2, x1 + 2, z0 - 2, z1 + 2);
  let fy = -1e9; for (let x = x0; x <= x1; x += 2) for (let z = z0; z <= z1; z += 2) fy = Math.max(fy, terrainH(x, z)); fy += 0.08; const H = 3.4, t = 0.6, col = 0xf6eee0;
  addBox("mud", x0, x1, fy - 1.5, fy, z0, z1, { solid: false, col }); addSurf(x0, x1, z0, z1, fy);
  // the front room: open to the street between brick piers, its roof on palm-trunk posts
  for (const px of [x0, x0 + 8, x0 + 16, x1 - 0.6]) addBox("mud", px, px + 0.6, fy, fy + H, z0, z0 + 0.6, { col }); addBox("mud", x0, x1, fy + H - 0.5, fy + H, z0, z0 + 0.6, { col, solid: false });
  addBox("mud", x0, x0 + t, fy, fy + H, z0, z1, { col }); addBox("mud", x1 - t, x1, fy, fy + H, z0, z1, { col }); addBox("mud", x0, x1, fy, fy + H, z1 - t, z1, { col });
  const fr = z0 + 7; addBox("mud", x0, x0 + 10, fy, fy + H, fr, fr + 0.6, { col }); addBox("mud", x0 + 11.4, x1, fy, fy + H, fr, fr + 0.6, { col });
  addBox("mud", x0, x1, fy + H, fy + H + 0.35, z0, fr + 0.6, { col, solid: false }); addBox("wood", x0, x1, fy + H - 0.3, fy + H, z0, z0 + 0.4, { solid: false });
  // the benches: mud brick under reed mats, round the front room's walls; low tables of wood
  for (const [a0, a1, b0, b1] of [[x0 + 0.6, x0 + 1.3, z0 + 1, fr - 0.2], [x1 - 1.3, x1 - 0.6, z0 + 1, fr - 0.2], [x0 + 1.5, x0 + 9.5, fr - 0.9, fr - 0.1], [x0 + 12, x1 - 1.5, fr - 0.9, fr - 0.1]]) { addBox("mud", a0, a1, fy, fy + 0.45, b0, b1, { col, solid: false }); addBox("reed", a0, a1, fy + 0.45, fy + 0.48, b0, b1, { solid: false }); }
  for (const [tx, tz] of [[x0 + 5, z0 + 3.5], [x0 + 12, z0 + 3.5], [x0 + 19, z0 + 3.5]]) { addBox("wood", tx - 0.6, tx + 0.6, fy + 0.38, fy + 0.45, tz - 0.4, tz + 0.4, { solid: false }); for (const [lx, lz] of [[-0.5, -0.3], [0.5, -0.3], [-0.5, 0.3], [0.5, 0.3]]) put("tleg", BOX_G, KM.wood, tx + lx, fy, tz + lz, 0.05, 0.38, 0.05); sjar(tx, tz, 0.6, fy + 0.45); put("bowl", BOWL_G, KM.potRed, tx - 0.35, fy + 0.45, tz + 0.1); }
  // the courtyard: the beer vats in a row along the back, three bread ovens, jars of barley and of malt, a trough for the mash
  const VATS = []; for (let k = 0; k < 6; k++) { const vx = x0 + 2 + k * 3.3, vz = z1 - 1.6; put("vat", VAT_G, KM.pot, vx, fy - 0.3, vz, 1, 1, 1, k); VATS.push([vx, vz]); for (let q = 0; q < 2; q++) put("straw", CYL_G, KM.straw, vx + (q - 0.5) * 0.3, fy + 0.6, vz + 0.1, 0.012, 1.4, 0.012, 0, 0.5 - q, 0.3); }
  for (let k = 0; k < 3; k++) oven(x0 + 3 + k * 2.4, fr + 3, fy); for (let k = 0; k < 6; k++) jar(x1 - 1.2, fr + 2 + k * 1.1, 0.9, fy); addBox("mud", x0 + 10, x0 + 14, fy, fy + 0.7, fr + 5, fr + 6.2, { col, solid: false });
  return { x0, x1, z0, z1, fy, fr, VATS }; })();

// ---------- the scribe's house, like Puzurum's ----------
// The house of Puzurum, excavated at Terqa, held an archive of tablets, contracts of the Hana kingdom (sales of houses and fields, loans,
// with their year-names and the seals of the witnesses), and a small jar of cloves: the earliest cloves known outside the Moluccas,
// carried more than 7,000 km. That house is older than this day by some two and a half centuries; this house is in its manner. In the room
// inside the street door: the scribe's workroom, with baskets of damp clay from the river, styluses of reed and bone, cylinder seals,
// tablets drying, and wooden shelves of tablets: land sales and royal grants, each in its clay envelope.
const SCRIBE = (() => { const x0 = 98, z0 = GZ - 3 - 16.3, H = addHouse(x0, z0, 16, 16, "S", { col: 0xfaf2e4 }); reserve(x0 - 1, x0 + 17, z0 - 1, z0 + 17);
  const fy = H.fy, rz0 = H.cz1 + 0.5, rz1 = H.z1 - 0.6, rx0 = H.cx0, rx1 = H.cx1;   // the middle room on the street side
  // shelves along the room's side walls, three planks high, stacked with tablets
  for (const sx of [rx0 + 0.3, rx1 - 0.3]) { for (const y of [0.5, 1.05, 1.6]) { addBox("wood", sx - 0.25, sx + 0.25, fy + y, fy + y + 0.04, rz0 + 0.2, rz1 - 0.2, { solid: false });
      for (let z = rz0 + 0.35; z < rz1 - 0.3; z += 0.13) if (hash(z * 100 | 0, y * 10 | 0) < 0.85) put("tablet", BOX_G, KM.tablet, sx, fy + y + 0.04, z, 0.08 + hash(z * 50 | 0, 3) * 0.04, 0.1 + hash(z * 70 | 0, 9) * 0.05, 0.11, 0, 0, (hash(z * 30 | 0, 1) - 0.5) * 0.3); }
    for (const z of [rz0 + 0.25, rz1 - 0.25]) put("shelfpost", BOX_G, KM.wood, sx, fy, z, 0.06, 1.75, 0.06); }
  const bx = (rx0 + rx1) / 2 + 1.2, bz = (rz0 + rz1) / 2;
  addBox("mud", bx - 0.9, bx + 0.9, fy, fy + 0.4, bz - 0.35, bz + 0.35, { col: 0xf0e6d8, solid: false }); addBox("reed", bx - 0.9, bx + 0.9, fy + 0.4, fy + 0.43, bz - 0.35, bz + 0.35, { solid: false });   // the scribe's bench
  for (let k = 0; k < 3; k++) { put("clay", CYL_G, KM.basket, bx - 2 + k * 0.55, fy, bz + 0.9, 0.22, 0.3, 0.22); put("clayin", CYL_G, KM.clay, bx - 2 + k * 0.55, fy + 0.27, bz + 0.9, 0.19, 0.04, 0.19); }   // baskets of damp clay
  const tray = [bx - 0.5, fy + 0.43, bz]; for (let k = 0; k < 4; k++) put("tabletdry", BOX_G, KM.tablet, tray[0] - 0.9 + k * 0.17, fy, bz - 0.9, 0.1, 0.03, 0.13);   // tablets drying on a board
  for (let k = 0; k < 3; k++) put("stylus", CYL_G, k ? KM.straw : M(0xe8e0d0), bx - 0.2 + k * 0.05, fy + 0.44, bz + 0.15, 0.006, 0.16, 0.006, 0, Math.PI / 2, 0.3);   // styluses: two of reed, one of bone
  for (let k = 0; k < 3; k++) put("cseal", CYL_G, KM.stone, bx + 0.3 + k * 0.06, fy + 0.44, bz + 0.18, 0.011, 0.03, 0.011);   // cylinder seals
  sjar(rx0 + 0.9, rz1 - 0.5, 0.45, fy + 1.05 + 0.04); put("lid", CYL_G, KM.clay, rx0 + 0.9, fy + 1.05 + 0.04 + 0.24, rz1 - 0.5, 0.05, 0.02, 0.05);   // on the top shelf, a little jar: cloves
  jar(rx1 - 1, rz0 + 0.6, 0.8, fy); return { H, fy, rx0, rx1, rz0, rz1, bx, bz }; })();

// ---------- the houses of the town ----------
// Thick in the east, by the river, the temple and River Street; thinner to the west, among walled gardens, pens and open ground.
{ const R = seeded(1450); const sp = 16.5; let n = 0;
  for (let gz = -320; gz < 330; gz += sp) { const shift = (R() - 0.5) * 6; for (let gx = -380; gx < 300; gx += sp) { const w = 11.5 + R() * 3, d = 11.5 + R() * 3, x0 = gx + shift + (R() - 0.5) * 1.5, z0 = gz + (R() - 0.5) * 1.5, x1 = x0 + w, z1 = z0 + d, cxm = (x0 + x1) / 2, czm = (z0 + z1) / 2;
      if (cityR(x0, z0) > 0.93 || cityR(x1, z1) > 0.93 || cityR(x0, z1) > 0.93 || cityR(x1, z0) > 0.93 || x1 > BLUFF_X(czm) - 9) continue;
      if (reserved(x0, x1, z0, z1, 1.5)) continue; let st = false; for (const S of STREETS) if (S.d(cxm, czm) < Math.max(w, d) / 2 + 3.2) { st = true; break; } if (st) continue;
      const west = cxm < -110, keep = west ? R() < 0.32 : R() < 0.93; if (!keep) { if (west && R() < 0.35) { GARDENS.push([x0, x1, z0, z1]); } continue; }
      // the door: toward the nearest street if one is close, else to the south (the alley)
      let door = "S", best = 1e9; for (const [s, px, pz] of [["N", cxm, z0 - 3], ["S", cxm, z1 + 3], ["W", x0 - 3, czm], ["E", x1 + 3, czm]]) { const dd = Math.min(...STREETS.map(S => S.d(px, pz))); if (dd < best) { best = dd; door = s; } } if (best > 12) door = ["S", "S", "E", "W", "N"][(R() * 5) | 0];
      addHouse(x0, z0, w, d, door); reserve(x0, x1, z0, z1); n++; } }
  console.log("houses", n); }
buildGardens();
// walled gardens and pens in the west of the town: a low mud wall round a plot of vegetables, a few palms, a pen for sheep and goats
function buildGardens() { const R = seeded(808); for (const [x0, x1, z0, z1] of GARDENS) { const gy = terrainH((x0 + x1) / 2, (z0 + z1) / 2), pen = R() < 0.4, col = 0xf2e8da;
    for (const [a0, a1, b0, b1] of [[x0, x1, z0, z0 + 0.4], [x0, x1, z1 - 0.4, z1], [x0, x0 + 0.4, z0, z1], [x1 - 0.4, x1, z0, (z0 + z1) / 2 - 0.6], [x1 - 0.4, x1, (z0 + z1) / 2 + 0.6, z1]]) addBox("mud", a0, a1, gy - 0.5, gy + (pen ? 1.3 : 1.6), b0, b1, { col });
    if (!pen) for (let k = 0; k < 2; k++) PALMS_AT.push([x0 + 2 + R() * (x1 - x0 - 4), z0 + 2 + R() * (z1 - z0 - 4)]); else PENS.push([(x0 + x1) / 2, (z0 + z1) / 2]); } }

// ---------- the harbour: a quay faced with brick along the bank, timber jetties, boats, jars and donkeys ----------
// The Euphrates was the road of the Middle Euphrates: the Mari letters tell of boats carrying grain, wine, oil, timber and stone up and down
// it, and of Terqa as a stopping place. Boats went down with the current and were towed or sailed back up. Rafts on inflated skins (keleks)
// carried goods downstream and were broken up at the end; reed skiffs coated with bitumen served the fishermen and the ferry.
const HARB = { z0: -110, z1: 262, y: 2.4 };
EXTRA_H.push((x, z) => (z > HARB.z0 && z < HARB.z1 && x > BLUFF_X(z) + 15 && x < bankW(z) + 0.6) ? HARB.y + 0.05 * Math.sin(x * 0.7 + z * 0.3) * 0 : -1e9);
{ for (let z = HARB.z0; z < HARB.z1; z += 4) { const bw = bankW(z + 2); addBox("brick", bw - 0.2, bw + 0.8, -2.5, HARB.y, z, z + 4.05, { col: 0xe0d2bc, footShade: true }); } }
const JETTIES = [10, 70, 130, 190].map(z => { const bw = bankW(z), x0 = bw + 0.8, x1 = x0 + 16, deck = 1.05;
  addBox("wood", x0, x1, deck - 0.18, deck, z - 1.6, z + 1.6, { solid: false }); addSurf(x0 - 0.2, x1, z - 1.6, z + 1.6, deck);
  for (let x = x0 + 1; x < x1; x += 3) for (const s of [-1, 1]) put("pile", CYL_G, KM.wood, x, -2.5, z + s * 1.5, 0.13, 3.5 + deck - 0.2, 0.13);
  // steps down from the quay
  for (let k = 0; k < 4; k++) { const y = HARB.y - (k + 1) * (HARB.y - deck) / 4, xx = bw - 0.2 - (3 - k) * 0.5; addBox("brick", bw - 2.4 + k * 0.5, bw - 1.9 + k * 0.5 + 0.01, deck - 1, HARB.y - k * (HARB.y - deck) / 4, z - 1.4, z + 1.4, { solid: false, col: 0xe0d2bc }); }
  addSurf(bw - 2.4, bw + 0.9, z - 1.4, z + 1.4, deck, HARB.y, "x"); for (let k = 0; k < 2; k++) put("bollard", CYL_G, KM.wood, x1 - 1 - k * 7, deck, z + 1.4, 0.12, 0.6, 0.12);
  return { z, x0, x1, deck }; });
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
function kelek(x, z, ry) { const G = new THREE.Group(), skin = M(0x4a3424, { roughness: 0.6 });
  for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) { const s = new THREE.Mesh(SPHERE_G, skin); s.scale.set(0.32, 0.26, 0.5); s.position.set((i - 1.5) * 0.9, 0.05, (j - 2) * 1.15); G.add(s); }
  for (let k = 0; k < 9; k++) { const p = new THREE.Mesh(CYL_G, KM.wood); p.scale.set(0.06, 6, 0.06); p.rotation.x = Math.PI / 2; p.position.set((k - 4) * 0.42, 0.33, -3); G.add(p); }
  for (let k = 0; k < 5; k++) { const p = new THREE.Mesh(CYL_G, KM.wood); p.scale.set(0.05, 3.8, 0.05); p.rotation.z = Math.PI / 2; p.position.set(1.9, 0.4, (k - 2) * 1.3); G.add(p); }
  for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(JAR_G, KM.pot); m.position.set(((k % 2) - 0.5) * 1, 0.42, (Math.floor(k / 2) - 0.5) * 1.3); m.scale.setScalar(0.75); G.add(m); }
  G.position.set(x, 0, z); G.rotation.y = ry; scene.add(G); BOATS.push({ G, x, z, ry, ph: z, raft: true }); return G; }
cargoBoat(JETTIES[1].x0 + 8, JETTIES[1].z + 3.9, 0 + Math.PI / 2 + 0.02, "jars"); cargoBoat(JETTIES[2].x0 + 9, JETTIES[2].z - 3.9, Math.PI / 2 - 0.03, "timber");
cargoBoat(riverX(-300) + 30, -300, -0.3, "jars");   // one under way downstream, mid-river
skiff(JETTIES[0].x0 + 4, JETTIES[0].z + 2.6, Math.PI / 2 + 0.1); skiff(JETTIES[0].x0 + 11, JETTIES[0].z + 2.4, Math.PI / 2 - 0.2); skiff(JETTIES[3].x0 + 6, JETTIES[3].z - 2.5, Math.PI / 2 + 0.15); skiff(riverX(40) - 60, 40, 0.4); skiff(riverX(260) - 40, 260, -0.2);
kelek(bankW(235) + 9, 235, 0.05);
// on the quay: storage jars, sealed, waiting to go up to the city or out on the boats; reed bundles; a heap of grain sacks
{ const R = seeded(31); const bx = z => bankW(z) - 8; for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) { const x = bx(40) - i * 1.05, z = 30 + j * 1.05 + (i % 2) * 0.5; jar(x, z, 0.95 + R() * 0.12, HARB.y); put("stopper", SPHERE_G, KM.seal, x, HARB.y + 1.04, z, 0.18, 0.1, 0.18); }
  for (let j = 0; j < 8; j++) { const x = bx(100) - (j % 2) * 1.1, z = 95 + j * 0.8; put("sack", SPHERE_G, KM.cloth, x, HARB.y + 0.28, z, 0.45, 0.3, 0.32, R()); }
  for (let j = 0; j < 6; j++) put("reedbundle", CYL_G, KM.straw, bx(155) - 2, HARB.y + 0.25 + (j % 2) * 0.4, 150 + j * 0.7, 0.25, 4, 0.25, Math.PI / 2, Math.PI / 2); }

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
{ const R = seeded(55); for (let k = 0; k < 7; k++) { const z = 48 + k * 3.2, x = bankW(z) - 14 - R() * 3; beast(k % 3 ? "donkeyPack" : "donkey", x, z, Math.PI / 2 + (R() - 0.5) * 0.8, HARB.y); }
  for (let f = 0; f < 4; f++) { const a = Math.PI * (0.75 + f * 0.17), r = 560 + f * 90, cx = CITY.cx + Math.cos(a) * r, cz = CITY.cz + Math.sin(a) * r * 0.9; FLOCKS.push([cx, cz]); for (let k = 0; k < 22; k++) { const x = cx + (R() - 0.5) * 30, z = cz + (R() - 0.5) * 26; beast(R() < 0.65 ? "sheep" : "goat", x, z, R() * TAU); } }
  for (const [x, z] of PENS) for (let k = 0; k < 6; k++) beast(R() < 0.6 ? "sheep" : "goat", x + (R() - 0.5) * 7, z + (R() - 0.5) * 7, R() * TAU);
  for (let k = 0; k < 12; k++) { const H = HOUSES[(R() * HOUSES.length) | 0]; if (!H) break; const x = H.door === "S" ? (H.x0 + H.x1) / 2 + 1.4 : H.x0 - 1.2, z = H.door === "S" ? H.z1 + 1.2 : (H.z0 + H.z1) / 2; beast("dog", x, z, R() * TAU, standH(x, z, 99)); } }

// ---------- the envoy from Mittani: a chariot and pair, at the foot of the ramp below the river gate ----------
// Hana in the fifteenth century BC owed allegiance to the kings of Mittani, whose power rested on chariots: light two-wheeled cars of bent wood
// and leather, with six-spoked wheels, drawn by a pair of small horses under a yoke, crewed by a driver and an archer (the maryannu, the
// chariot nobility). The horse-training manual of Kikkuli, a Mittanian, survives in Hittite. An envoy came with gifts and letters sealed in clay.
const ENVOY = (() => { const x = RAMP.x1 - 1.5, z = RAMP.z1 + 14, y = HARB.y, G = new THREE.Group(), leather = M(0x8a5a32, { roughness: 0.8 }), wood = KM.wood;
  const wheel = () => { const W = new THREE.Group(), rim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.035, 6, 24), wood); W.add(rim); for (let k = 0; k < 6; k++) { const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.9, 5), wood); sp.rotation.z = k / 6 * Math.PI; W.add(sp); }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 8), wood); hub.rotation.x = Math.PI / 2; W.add(hub); W.rotation.y = Math.PI / 2; return W; };
  for (const s of [-1, 1]) { const w = wheel(); w.position.set(s * 0.82, 0.48, -0.25); G.add(w); }
  const axle = new THREE.Mesh(CYL_G, wood); axle.scale.set(0.035, 1.85, 0.035); axle.rotation.z = Math.PI / 2; axle.position.set(0.92, 0.48, -0.25); G.add(axle);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.06, 0.55), wood); floor.position.set(0, 0.62, -0.05); G.add(floor);
  for (const [w, d, px, pz] of [[1.0, 0.04, 0, 0.22], [0.04, 0.55, 0.5, -0.05], [0.04, 0.55, -0.5, -0.05]]) { const sd = new THREE.Mesh(new THREE.BoxGeometry(w, 0.7, d), leather); sd.position.set(px, 0.98, pz); G.add(sd); }
  const pole = new THREE.Mesh(CYL_G, wood); pole.scale.set(0.045, 2.9, 0.045); pole.rotation.x = Math.PI / 2 - 0.22; pole.position.set(0, 0.62, 0.2); G.add(pole);
  const yoke = new THREE.Mesh(CYL_G, wood); yoke.scale.set(0.04, 1.4, 0.04); yoke.rotation.z = Math.PI / 2; yoke.position.set(0.7, 1.25, 3.0); G.add(yoke);
  const quiver = new THREE.Mesh(CYL_G, leather); quiver.scale.set(0.09, 0.8, 0.09); quiver.rotation.z = 0.5; quiver.position.set(0.55, 0.7, 0.05); G.add(quiver);   // the bow case and quiver on the side
  G.traverse(o => { if (o.isMesh) o.castShadow = true; }); G.position.set(x, y, z); G.rotation.y = Math.PI; scene.add(G);
  for (const s of [-1, 1]) { const h = new THREE.Mesh(BEAST_G[s < 0 ? "horse" : "horse2"], ANIMAL_M); h.position.set(x - s * 0.45, y, z - 3.1); h.rotation.y = Math.PI; h.castShadow = true; scene.add(h); }
  // the gifts, carried by donkeys behind: chests and jars
  for (let k = 0; k < 3; k++) beast("donkeyPack", x + 2.5, z + 3 + k * 2.6, Math.PI, y);
  for (let k = 0; k < 2; k++) addBox("wood", x - 2.6 - k * 0.8, x - 2.0 - k * 0.8, y, y + 0.45, z + 1, z + 1.5, { solid: false, col: 0xd8b880 });
  return { x, y, z, G }; })();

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
  for (let z = -3200; z < 3200; z += 18 + R() * 22) for (const side of [-1, 1]) { if (R() < 0.35) continue; const xb = side < 0 ? bankW(z) - 4 - R() * 18 : riverX(z) + RIVER_HW + 4 + R() * 18; if (side < 0 && z > HARB.z0 - 30 && z < HARB.z1 + 20) continue; if (cityR(xb, z) < 1.3) continue;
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
  stableScatter(REEDS, REEDS.instanceMatrix.count, 1.5, 70, (x, z) => { const h = terrainH(x, z); if (h < -0.6 || h > 1.25) return false; if (z > HARB.z0 && z < HARB.z1 && x < bankW(z) + 20 && x > BLUFF_X(z)) return false; return fbm(x / 40 + 7, z / 40 + 3, 2) > 0.42; },
    (x, z, r1, r2) => { const s = 0.8 + r1 * 0.5; O3.position.set(x, Math.max(terrainH(x, z), WATER - 0.5) - 0.05, z); O3.rotation.set(0, r2 * 3, 0); O3.scale.set(s * 1.3, s * (2.6 + r2 * 1.4), s * 1.3); O3.updateMatrix(); });
  stableScatter(GRASS, GRASS.instanceMatrix.count, 0.9, 40, (x, z, i, j) => { const lu = landUse(x, z); let p = lu === "palms" || lu === "fallow" ? 0.85 : lu === "glacis" ? 0.6 : lu === "steppe" ? 0.25 : lu === "harbour" ? 0.05 : lu === "city" ? 0 : lu === "barley" ? 0.1 : 0;
      if (lu === "city") { for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (solidTop(x + dx, z + dz) > 0) { p = 0.3; break; } } if (standH(x, z, 99) > terrainH(x, z) + 0.05) p = 0; return hash(i * 5 + 1, j * 3 + 2) < p; },
    (x, z, r1, r2) => { const s = 0.45 + r1 * 0.5; O3.position.set(x, terrainH(x, z) - 0.02, z); O3.rotation.set(0, r2 * 6, 0); O3.scale.set(s * 1.3, s * (0.55 + r2 * 0.5), s * 1.3); O3.updateMatrix(); }); }

// ---------- the people: who is where, doing what, on a spring morning ----------
const NC = IS_HEADSET ? 280 : 440, crowd = new Crowd(NC), AG = [];
function agent(role, o) { if (AG.length >= NC) return null; const i = AG.length, L = looks(i, role); crowd.look(i, L); const A = { i, L, role: L.role, h: 0, kind: "stand", ph: i * 1.7, shown: false, ...o };
  if (A.y === undefined) A.y = standH(A.x, A.z, A.yHint ?? terrainH(A.x, A.z) + 0.5); AG.push(A); return A; }
// walkers go back and forth along a path (a list of points), at a walking pace
const walker = (role, path, o = {}) => { const P = line(path), L = path.slice(1).reduce((s, p, k) => s + Math.hypot(p[0] - path[k][0], p[1] - path[k][1]), 0); return agent(role, { x: path[0][0], z: path[0][1], path, plen: L, s: (o.s0 ?? Math.random()) * L, sp: 1.1 + Math.random() * 0.35, kind: o.kind || "walk", back: o.back || "walk", ...o }); };
function pathAt(path, s) { for (let k = 1; k < path.length; k++) { const [ax, az] = path[k - 1], [bx, bz] = path[k], l = Math.hypot(bx - ax, bz - az); if (s <= l || k === path.length - 1) { const f = clampN(s / l, 0, 1); return [ax + (bx - ax) * f, az + (bz - az) * f, Math.atan2(bx - ax, bz - az)]; } s -= l; } return [...path[0], 0]; }
{ const R = seeded(2024), bw = z => bankW(z);
  // the harbour: porters carry jars between the boat and the quay; boatmen; a scribe tallies the jars; donkey drivers
  const J1 = JETTIES[1]; for (let k = 0; k < 4; k++) walker(k % 2 ? "worker" : "boatman", [[J1.x0 + 7, J1.z - 0.8 + k * 0.5], [bw(J1.z) - 2.2, J1.z], [bw(40) - 9, 36 + k]], { kind: "shoulder", back: "walk", s0: k / 4 });
  for (let k = 0; k < 2; k++) agent("boatman", { x: JETTIES[1].x0 + 6 + k * 3, z: JETTIES[1].z + 3.9 + (k - 0.5), y: 0.72, kind: k ? "lever" : "talk", h: Math.PI / 2 });
  agent("scribe", { x: bw(40) - 6.5, z: 33, kind: "write", h: -Math.PI / 2, y: HARB.y }); agent("man", { x: bw(40) - 6.2, z: 34.5, kind: "talk", h: -Math.PI / 2 - 0.6, y: HARB.y });
  for (let k = 0; k < 3; k++) agent(k ? "man" : "worker", { x: bw(55) - 16 - k * 1.5, z: 52 + k * 5, kind: k === 1 ? "talk" : "stand", h: R() * TAU, y: HARB.y });
  agent("boatman", { x: bw(235) + 9, z: 235, y: 0.5, kind: "pole" }); for (const [sx, sz, sy] of [[riverX(40) - 60, 40, 0.1], [riverX(260) - 40, 260, 0.1]]) agent("boatman", { x: sx, z: sz, y: sy, kind: "paddle", h: 0.4 });
  for (let k = 0; k < 4; k++) walker(k % 2 ? "worker" : "woman", RAMP_PATH(), { kind: k % 2 ? "shoulder" : "carry", back: "walk", s0: k / 4 });
  // the envoy's party: the envoy, his attendants, the charioteer in the car, an official of Hana come down to greet him; soldiers at the ramp's foot and the gate
  const E = ENVOY; agent("envoy", { x: E.x - 1.6, z: E.z - 0.5, kind: "talk", h: Math.PI, y: E.y }); agent("charioteer", { x: E.x, z: E.z - 0.05, y: E.y + 0.64, kind: "guard", h: Math.PI });
  agent("man", { x: E.x - 1.7, z: E.z - 2.4, kind: "bow", h: 0, y: E.y }); for (let k = 0; k < 2; k++) agent("worker", { x: E.x + 1.4 + k * 0.8, z: E.z + 1.6, kind: "carry", h: Math.PI, y: E.y });
  for (const s of [-1, 1]) agent("soldier", { x: RAMP.x1 + s * 3.2, z: RAMP.z1 - 1, kind: "guard", h: Math.PI, y: HARB.y }); for (const s of [-1, 1]) agent("soldier", { x: BLUFF_X(GZ) - 1, z: GZ + s * 3.6, kind: "guard", h: -Math.PI / 2 });
  // River Street: the shopkeepers, their customers, people passing
  SHOPS.forEach((S, k) => { if (k % 2) return; agent(R() < 0.25 ? "woman" : "man", { x: S.x, z: S.z + S.side * 0.6, kind: R() < 0.5 ? "sitground" : "sell", h: S.side < 0 ? 0 : Math.PI, y: S.fy }); if (R() < 0.4) agent(R() < 0.5 ? "woman" : "man", { x: S.x + 0.6, z: S.fz + (S.side < 0 ? 1.6 : -1.6), kind: "talk", h: S.side < 0 ? Math.PI : 0 }); });
  const RS = STREETS[0].P, WS = STREETS[1].P, TS = STREETS[2].P; for (let k = 0; k < 16; k++) walker(null, [[RS[0][0] - 4, GZ + (R() - 0.5) * 3], [RS[1][0] + 30, GZ + (R() - 0.5) * 3]], { kind: R() < 0.25 ? "carry" : "walk", back: R() < 0.3 ? "carry" : "walk" });
  for (let k = 0; k < 12; k++) walker(null, [[WS[0][0] + 4, WS[0][1] + (R() - 0.5) * 3], [WS[1][0], WS[1][1] + (R() - 0.5) * 3]]); for (let k = 0; k < 6; k++) walker(null, TS.map(([x, z]) => [x + (R() - 0.5) * 2, z]));
  for (let k = 0; k < 6; k++) walker("child", [[40 + R() * 60, GZ - 1], [100 + R() * 60, GZ + 1]], { sp: 1.6 });
  // the inn: the alewife at the vats, drinkers on the benches with their cups and at the vats with their straws, a baker at the ovens
  const I = INN; agent("alewife", { x: I.VATS[2][0] + 1.6, z: I.VATS[2][1] - 1.2, kind: "talk", h: 0, y: I.fy }); for (let k = 0; k < 2; k++) agent(k ? "boatman" : "man", { x: I.VATS[k * 3 + 1][0], z: I.VATS[k * 3 + 1][1] - 1.0, kind: "bow", h: 0, y: I.fy });
  for (const [bx, bz, h] of [[I.x0 + 1, I.z0 + 2.5, Math.PI / 2], [I.x0 + 1, I.z0 + 4.5, Math.PI / 2], [I.x1 - 1, I.z0 + 3.5, -Math.PI / 2], [I.x0 + 4, I.fr - 0.5, Math.PI], [I.x0 + 7, I.fr - 0.5, Math.PI], [I.x0 + 14, I.fr - 0.5, Math.PI]]) agent(R() < 0.3 ? "boatman" : "man", { x: bx, z: bz, kind: "sit", h, y: I.fy });
  agent("woman", { x: I.x0 + 3, z: I.fr + 2.2, kind: "kneel", h: 0, y: I.fy });
  // the scribe at his bench, an apprentice with the clay
  const SC = SCRIBE; agent("scribe", { x: SC.bx, z: SC.bz, kind: "write", h: Math.PI, y: SC.fy + 0.31 }); agent("child", { x: SC.bx - 1.6, z: SC.bz + 0.4, kind: "sitground", h: Math.PI, y: SC.fy });
  // the houses: women grinding grain and baking in the courtyards, spinning; men at their doors; someone on a roof
  for (const H of HOUSES) { if (R() > 0.22) continue; const ccx = (H.cx0 + H.cx1) / 2, ccz = (H.cz0 + H.cz1) / 2 + 0.6, r = R();
    if (r < 0.35) agent("woman", { x: ccx + 0.8, z: ccz - 0.45, kind: "kneel", h: 0, y: H.fy }); else if (r < 0.55) agent("woman", { x: H.cx1 - 1.4, z: H.cz1 - 0.7, kind: "knead", h: Math.PI / 2, y: H.fy }); else if (r < 0.7) agent("woman", { x: ccx - 0.8, z: ccz, kind: "spin", h: R() * TAU, y: H.fy });
    else if (r < 0.85) { const dx = H.door === "E" ? H.x1 + 0.7 : H.door === "W" ? H.x0 - 0.7 : (H.x0 + H.x1) / 2 + 1.2, dz = H.door === "S" ? H.z1 + 0.7 : H.door === "N" ? H.z0 - 0.7 : (H.z0 + H.z1) / 2 + 1.2; agent("man", { x: dx, z: dz, kind: "talk", h: R() * TAU }); agent(R() < 0.5 ? "man" : "elder", { x: dx + 0.9, z: dz + 0.5, kind: "talk", h: R() * TAU }); }
    else agent(R() < 0.5 ? "woman" : "child", { x: H.x0 + 2, z: H.z0 + 1.6, kind: "sitground", h: R() * TAU, y: H.fy + H.H + 0.3 }); }
  // the temple: priests before the god and at the altar, worshippers in the court; the door-keeper
  const T = TEMPLE; agent("priest", { x: T.cella.x1 - 5, z: T.cz - 1.2, kind: "pray", h: Math.PI / 2, y: T.top }); agent("priest", { x: T.cella.x1 - 5.2, z: T.cz + 1.5, kind: "stand", h: Math.PI / 2, y: T.top });
  agent("priest", { x: T.cx - 20.5, z: T.cz + 2.3, kind: "talk", h: Math.PI, y: T.top }); for (let k = 0; k < 4; k++) agent(k % 2 ? "woman" : "man", { x: T.cx - 25 + k * 1.3, z: T.cz + 5 + (k % 2), kind: k % 2 ? "pray" : "bow", h: Math.PI / 2, y: T.top });
  agent("soldier", { x: T.cx - T.W / 2 - 1.5, z: T.cz - 5.5, kind: "guard", h: -Math.PI / 2, y: T.top - 0.2 }); for (let k = 0; k < 2; k++) agent(k ? "woman" : "elder", { x: OVER.x1 - 1, z: OVER.z0 + 10 + k * 1.2, kind: "stand", h: Math.PI / 2, y: OVER.y });
  // at the gates, guards; outside, reapers in the barley, shepherds with the flocks, gardeners
  for (const G of GATES) { const [x, z] = ringPt(1.18, G.a); for (const s of [-1, 1]) agent("soldier", { x: x + s * 3.5 * Math.sin(G.a), z: z - s * 3.5 * Math.cos(G.a), kind: "guard", h: G.a + Math.PI / 2 }); }
  let reap = 0; for (let k = 0; k < 4000 && reap < 14; k++) { const a = R() * TAU, r = 520 + R() * 500, x = CITY.cx + Math.cos(a) * r, z = CITY.cz + Math.sin(a) * r; if (landUse(x, z) !== "barley") continue; for (let q = 0; q < 2; q++) agent(q ? "woman" : "worker", { x: x + q * 2.5, z: z + q * 0.6, kind: "reap", h: R() * TAU }); reap += 2; }
  for (const [x, z] of FLOCKS) agent("worker", { x: x + 12, z: z - 6, kind: "guard", h: R() * TAU });
  for (const [x0, x1, z0, z1] of GARDENS.slice(0, 10)) agent("worker", { x: (x0 + x1) / 2, z: (z0 + z1) / 2, kind: "hoe", h: R() * TAU }); }
function RAMP_PATH() { const pts = [[RAMP.x0 - 6, RAMP.gz]]; for (let k = 0; k <= 8; k++) { const [x, z] = RAMP.at(k / 8); pts.push([x - 0.8, z]); } pts.push([RAMP.x1 - 1, RAMP.z1 + 3]); return pts; }
const SHOW_R = IS_HEADSET ? 140 : 260;
function peopleStep(dt, t) { for (const A of AG) { if (A.path) { A.s += A.sp * dt * (A.dir || 1); if (A.s > A.plen) { A.s = A.plen; A.dir = -1; } else if (A.s < 0) { A.s = 0; A.dir = 1; } const [x, z, h] = pathAt(A.path, A.s); A.x = x; A.z = z; A.h = (A.dir || 1) > 0 ? h : h + Math.PI; A.y = standH(x, z, A.y + 0.5); A.cur = (A.dir || 1) > 0 ? A.kind : A.back; }
    const d = Math.hypot(A.x - P_.x, A.z - P_.z); if (d > SHOW_R) { if (A.shown) { crowd.hide(A.i); A.shown = false; } continue; }
    A.shown = true; crowd.set(A.i, A.x, A.y, A.z, A.h, A.cur || A.kind, t + A.ph, A.path ? 1 : 0); }
  crowd.done(); }

// ---------- look and learn: no signs in the world; look at a thing (or point at it) and press E (or A) to read about it ----------
// known: from excavation or texts; inferred: from evidence elsewhere in the region and time; reconstructed: how it may have been, filling a gap.
const INFO = [];
const info = (name, x, y, z, r, tag, text) => INFO.push({ name, x, y, z, r, tag, text });
{ const bw = bankW;
  info("The Euphrates", riverX(40), 1, 40, 150, "known", "The Euphrates in spring flood, fed by the snows of the Taurus: wide, fast and brown with silt. It was the road of the Middle Euphrates: the Mari letters tell of boats carrying grain, wine, oil, timber and stone, and of Terqa as a stopping place. The river has since moved and cut away the eastern part of the tell.");
  info("The bluff", BLUFF_X(-150) + 8, 8, -150, 40, "known", "Terqa stands on the edge of a terrace over the river. Over the centuries the Euphrates has eaten into the tell from the east, so the city's eastern part is gone. Here the bluff is shown as it may have stood, with the harbour at its foot.");
  info("The river gate", BLUFF_X(GZ) - 3, 6, GZ, 10, "reconstructed", "The gate from the harbour into the city, between two towers, its passage spanned by timber. That a river gate existed is likely; its form here is reconstructed. The ramp leads down the face of the bluff to the quays.");
  info("The ramp", RAMP.at(0.5)[0], RAMP.at(0.5)[2] + 1, RAMP.at(0.5)[1], 6, "reconstructed", "A ramp of earth faced with mud brick, down the bluff from the river gate to the harbour: the way up for every jar, sack and log landed at the quays, carried on men's shoulders and donkeys' backs.");
  info("The quay and jetties", bw(70) - 2, 2.6, 70, 8, "reconstructed", "A quay faced with mud brick along the bank, timber jetties on piles out into the stream. No quay of Terqa has been excavated; river harbours of the time are known from texts, and this is how such a landing may have looked.");
  info("A cargo boat", JETTIES[1].x0 + 8, 1.5, JETTIES[1].z + 3.9, 8, "inferred", "A planked river boat about 14 m long, with a mast and a sail furled on its yard, steered by a big oar at the stern. Boats went downstream with the current and were towed or sailed back up. This one carries storage jars: oil, wine, grain.");
  info("A timber boat", JETTIES[2].x0 + 9, 1.5, JETTIES[2].z - 3.9, 8, "inferred", "Logs of pine and cedar, cut in the hills to the west and north, came down the Euphrates to the treeless south; the Mari letters speak of such cargoes, and of the tolls levied on the boats.");
  info("Reed skiffs", JETTIES[0].x0 + 7, 0.5, JETTIES[0].z + 2.5, 6, "inferred", "Small boats of reed bundles coated with bitumen against the water: the fishermen's boats, and the ferry across the river. Boats of this kind are as old as Mesopotamia.");
  info("A raft on skins", bw(235) + 9, 0.5, 235, 6, "inferred", "A raft of poles on inflated goatskins (a kelek), loaded with jars. Keleks carried goods downstream; at the end of the voyage the poles were sold and the skins deflated and carried back up by donkey. They are shown on Assyrian reliefs and were used on the Euphrates and Tigris into the 20th century.");
  info("Sealed storage jars", bw(40) - 9, 3.2, 34, 5, "known", "Pithoi, big storage jars, their mouths stopped with clay and sealed: a seal rolled over the wet clay of the stopper showed whose they were and that no one had opened them. Jar sealings with seal impressions are common finds at Terqa.");
  info("Pack donkeys", bw(55) - 15, 3.4, 58, 7, "known", "Donkeys were the trucks of the Bronze Age: caravans of them carried tin, textiles and goods between the cities. These wear woven saddlebags across a pad. A donkey carried about 75 kg.");
  info("The envoy from Mittani", ENVOY.x - 1.6, 4, ENVOY.z - 0.5, 4, "inferred", "In the fifteenth century BC Hana was a vassal of Mittani, the Hurrian kingdom whose heartland lay up the Khabur. An envoy brings letters, sealed in clay envelopes, and gifts. His dress follows Syrian and Mittani images of the time: a long robe with a coloured border wound round the body, a cap, a beard, a cylinder seal at the neck.");
  info("The chariot", ENVOY.x, 1.5, ENVOY.z - 1, 4, "known", "A Mittani war chariot: a light car of bent wood and leather on six-spoked wheels, carrying a driver and an archer, a bow case and quiver at its side, drawn by two small horses under a yoke. Mittani's power rested on such chariots and their crews, the maryannu; the oldest horse-training manual, by Kikkuli of Mittani, survives in Hittite.");
  info("The horses", ENVOY.x, 1.5, ENVOY.z - 3.2, 4, "known", "Horses of the Late Bronze Age were small, about 1.4 m at the withers. They were costly and prestigious, kept for chariots, not for farm work.");
  info("River Street", 180, 2, GZ, 25, "reconstructed", "The street in from the river gate: shops and workshops open to the street under reed awnings. Pots, baskets, cloth, copper, oil and wine. The plan of Terqa's streets is not known; a street like this one ran in from every gate.");
  info("Copper ingots", SHOPS.find(S => S.kind === "copper")?.x ?? 0, 2.6, SHOPS.find(S => S.kind === "copper")?.z ?? 0, 3, "known", "Copper came down the river and across the steppe in flat ingots, much of it from Cyprus and Anatolia; mixed with tin it made bronze. Prices in the Hana texts are reckoned in silver by weight.");
  info("The inn", (INN.x0 + INN.x1) / 2, INN.fy + 1.6, INN.z0 + 3, 9, "inferred", "A beer house by the gate, where boatmen, donkey drivers and travellers ate, drank and slept. In the laws of Hammurabi the keeper of a beer house is a woman, the alewife. Here the front room opens to the street, with benches of mud brick under reed mats.");
  info("Beer vats", INN.VATS[2][0], INN.fy + 1.2, INN.VATS[2][1], 5, "known", "Beer was brewed from barley in big jars and drunk through long straws to leave the husks and dregs behind, as seals and plaques of the time show. Barley beer was a staple: rations were paid in it.");
  info("A bread oven", INN.x0 + 3, INN.fy + 0.6, INN.fr + 3, 3, "known", "The tannur: a clay oven like a beehive, fired inside; flat loaves were slapped onto its hot inner wall. Ovens like this are found in houses all over the ancient Near East, and are still used.");
  info("The scribe's workroom", (SCRIBE.rx0 + SCRIBE.rx1) / 2, SCRIBE.fy + 1.2, (SCRIBE.rz0 + SCRIBE.rz1) / 2, 5, "known", "A scribe's room, like the archive found in the house of Puzurum at Terqa. Baskets of damp river clay; styluses of reed and bone; cylinder seals; tablets drying; shelves of tablets in their clay envelopes: sales of houses and fields, loans, royal grants of land with the curses that protect them, each dated by a year-name of a king of Hana.");
  info("Tablets on the shelves", SCRIBE.rx0 + 0.3, SCRIBE.fy + 1.1, (SCRIBE.rz0 + SCRIBE.rz1) / 2, 3, "known", "Contracts of the Hana kingdom, in Akkadian cuneiform. A sale of a house or a field names the parties, the price in silver, the witnesses, and the year by a king's deed; the tablet was sealed and often sealed again inside a clay envelope bearing a copy, so the text could not be altered.");
  info("A jar of cloves", SCRIBE.rx0 + 0.9, SCRIBE.fy + 1.35, SCRIBE.rz1 - 0.5, 1.6, "known", "In the house of Puzurum the excavators found a little jar of cloves: the earliest cloves known outside the Moluccas in Indonesia, more than 7,000 km away, where they grew. That house is older than this day by some 250 years; this jar remembers it.");
  info("Cylinder seals", SCRIBE.bx + 0.36, SCRIBE.fy + 0.5, SCRIBE.bz + 0.18, 1.2, "known", "Small cylinders of stone carved with a scene in reverse, rolled across wet clay to sign a tablet or seal a jar. Seals of the Mittani style of this time show sacred trees, winged creatures, gods and worshippers.");
  info("The walls", ringPt(1.075, Math.PI * 0.85)[0], 12, ringPt(1.075, Math.PI * 0.85)[1], 40, "known", "Terqa's defences: three walls, one behind another, of mud brick, many metres thick. They were built early in the third millennium BC, more than a thousand years before this day, and still stood, patched and rebuilt. Their height and the stepped form here are reconstructed.");
  info("The temple of Dagan", (TEMPLE.tx0 + TEMPLE.tx1) / 2, TEMPLE.top + 5, TEMPLE.cz, 16, "inferred", "Dagan, the great god of the Middle Euphrates, 'lord of Terqa' in the letters from Mari. His temple at Terqa is named in texts but has not been found. This one follows the temples of the region at this time (Emar, Ekalte): a long room entered through a porch between the projecting side walls, the outer walls buttressed and recessed in the old Mesopotamian manner.");
  info("The image of Dagan", TEMPLE.god.position.x, TEMPLE.god.position.y + 1.5, TEMPLE.god.position.z, 2.5, "reconstructed", "The god's image on its podium at the end of the cella, fed, clothed and served daily by his priests. How Dagan was shown is not known; the horned cap marks a god. Cult images were of wood overlaid with gold and silver and dressed in costly garments.");
  info("The temple courtyard", TEMPLE.cx - 20, TEMPLE.top + 1, TEMPLE.cz, 12, "inferred", "Paved with baked brick set in bitumen, with an altar for burnt offerings. Kings of Mari and Hana sent sacrifices of sheep to Dagan of Terqa.");
  info("The overlook", (OVER.x0 + OVER.x1) / 2, OVER.y + 1, (OVER.z0 + OVER.z1) / 2, 12, "reconstructed", "From the brink of the bluff the valley lies open up and down stream: the river, the palm groves and the barley on the floodplain, and a few kilometres off the valley's edge rising to the steppe. Some 20 km upstream the Khabur joins the Euphrates; about 70 km downstream lay Mari, destroyed by Hammurabi three centuries before.");
 }
// a few kinds of thing, found by what is near you rather than by a place
const NEAR_INFO = [
  { name: "A courtyard house", tag: "known", test: (x, z) => HOUSES.find(H => x > H.x0 - 1 && x < H.x1 + 1 && z > H.z0 - 1 && z < H.z1 + 1), text: "A house of the Middle Euphrates: rooms round an open courtyard, mud-brick walls plastered with mud, a flat roof of poles, reed matting and packed earth, reached by a stair of mud brick from the courtyard. In the courtyard the bread oven, the grindstone, jars, an awning of reed matting. People slept on the roofs in the hot months." },
  { name: "Date palms", tag: "known", test: (x, z) => landUse(x, z) === "palms", text: "The date palm: fruit for food and syrup, fronds for roofs, mats and baskets, trunks for beams. Groves grew on the floodplain by the river and along the canals, with barley and vegetables in their shade." },
  { name: "Barley", tag: "known", test: (x, z) => landUse(x, z) === "barley", text: "Barley, sown in autumn after the floods and watered from the canals, ripening in April and May. The main crop of the valley: bread, beer and rations." },
  { name: "Fat-tailed sheep and goats", tag: "known", test: (x, z) => FLOCKS.some(([fx, fz]) => Math.hypot(fx - x, fz - z) < 40), text: "Flocks grazed the fallow and the steppe. The fat-tailed sheep of the Near East, its tail a store of fat, appears in Mesopotamian art from the third millennium. Wool was the great product of the herds." }];

// ---------- sound: the river, the wind in the palms, the town, the animals and birds; made in the browser, each sound from where it is ----------
const SOUND = (() => { let ctx = null, master, outBus, outLP, verbSend, beds = {}, last = null, stepAcc = 0, gust = 0.5, gustT = 0, muted = false;
  const R = Math.random, P = V3(), F = V3(), U = V3(), _q = new THREE.Quaternion();
  const buf = (sec, fill) => { const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * sec), ctx.sampleRate); fill(b.getChannelData(0), ctx.sampleRate); return b; };
  let WHITE, BROWN;
  const loop = (b, rate = 1) => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = rate; s.start(0, R() * b.duration); return s; };
  const filt = (type, f, q = 0.7) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; }, gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const chain = (...ns) => { for (let i = 0; i < ns.length - 1; i++) ns[i].connect(ns[i + 1]); return ns[ns.length - 1]; };
  function at(x, y, z, vol = 1, ref = 6) { const p = ctx.createPanner(); p.panningModel = IS_HEADSET ? "equalpower" : "HRTF"; p.distanceModel = "inverse"; p.refDistance = ref; p.rolloffFactor = 1.1; p.maxDistance = 3000; p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; const g = gain(vol); g.connect(p); p.connect(outBus); return g; }
  const env = (g, t, a, hold, d, peak) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setValueAtTime(peak, t + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + d); };
  function tone(out, t, type, f0, f1, dur, peak, a = 0.01, filter) { const o = ctx.createOscillator(), g = gain(0); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); env(g, t, a, dur * 0.3, dur * 0.7, peak); if (filter) chain(o, filter, g, out); else chain(o, g, out); o.start(t); o.stop(t + a + dur + 0.05); }
  function hiss(out, t, dur, type, f, q, peak, a = 0.005) { const s = ctx.createBufferSource(); s.buffer = WHITE; const fl = filt(type, f, q), g = gain(0); env(g, t, a, dur * 0.2, dur * 0.8, peak); chain(s, fl, g, out); s.start(t, R() * 2); s.stop(t + a + dur + 0.05); return fl; }
  function voice(out, t, f0, dur, peak) { const vow = [[730, 1090, 2440], [530, 1840, 2480], [300, 870, 2240], [570, 840, 2410], [660, 1720, 2410]][(R() * 5) | 0], o = ctx.createOscillator(), g = gain(0), sum = gain(1);
    o.type = "sawtooth"; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * (0.85 + R() * 0.4), t + dur); vow.forEach((F, k) => chain(o, filt("bandpass", F * (f0 > 250 ? 1.15 : 1), 6), gain([1, 0.6, 0.25][k]), sum)); env(g, t, 0.04, dur * 0.5, dur * 0.5, peak); chain(sum, g, out); o.start(t); o.stop(t + dur + 0.1); }
  const CALLS = {
    sparrow(o, t) { for (let k = 0, n = 3 + (R() * 5 | 0); k < n; k++) tone(o, t + k * (0.09 + R() * 0.08), "sine", 3600 + R() * 1400, 3000 + R() * 1200, 0.06, 0.12); },
    dove(o, t) { const f = 470 + R() * 60; [0, 0.42, 0.9].forEach((d, k) => tone(o, t + d, "sine", f * (k === 1 ? 1.1 : 1), f * (k === 1 ? 1.02 : 0.94), k === 1 ? 0.38 : 0.28, 0.16, 0.06, filt("lowpass", 1200))); },
    swift(o, t) { for (let k = 0, n = 2 + (R() * 3 | 0); k < n; k++) tone(o, t + k * 0.12, "sawtooth", 5200 + R() * 800, 4200, 0.28, 0.03, 0.01, filt("bandpass", 5000, 3)); },   // screaming swifts, back from Africa in April
    hoopoe(o, t) { const f = 520 + R() * 40; for (let k = 0; k < 3; k++) tone(o, t + k * 0.22, "sine", f, f * 0.96, 0.12, 0.14, 0.01, filt("lowpass", 900)); },
    beeeater(o, t) { for (let k = 0, n = 2 + (R() * 3 | 0); k < n; k++) tone(o, t + k * 0.35, "triangle", 2600, 2300, 0.14, 0.07, 0.01, filt("bandpass", 2500, 3)); },   // bee-eaters passing over the river in spring
    kingfisher(o, t) { for (let k = 0; k < 6; k++) tone(o, t + k * 0.08, "square", 3300, 3000, 0.05, 0.035, 0.003, filt("bandpass", 3200, 4)); },
    heron(o, t) { tone(o, t, "sawtooth", 520, 380, 0.45, 0.1, 0.01, filt("bandpass", 900, 1.5)); hiss(o, t, 0.4, "bandpass", 1200, 1, 0.05); },
    frog(o, t) { const n = 8 + (R() * 8 | 0), f = 900 + R() * 400; for (let k = 0; k < n; k++) tone(o, t + k * 0.055, "square", f * (1 - k * 0.012), f * (1 - k * 0.012) * 0.9, 0.035, 0.04, 0.003, filt("bandpass", 1500, 2)); },
    donkey(o, t) { for (let k = 0; k < 4; k++) { const s = t + k * 0.55; tone(o, s, "sawtooth", 880, 820, 0.25, 0.12, 0.02, filt("bandpass", 1500, 2)); tone(o, s + 0.27, "sawtooth", 260, 220, 0.25, 0.14, 0.02, filt("lowpass", 900)); } },
    horse(o, t) { if (R() < 0.5) { hiss(o, t, 0.5, "bandpass", 700, 1.2, 0.18, 0.02); tone(o, t, "sawtooth", 70, 50, 0.4, 0.1, 0.02, filt("lowpass", 400)); } else { const os = ctx.createOscillator(), g = gain(0), lfo = ctx.createOscillator(), lg = gain(60); os.type = "sawtooth"; os.frequency.setValueAtTime(900, t); os.frequency.linearRampToValueAtTime(500, t + 1.1); lfo.frequency.value = 18; chain(lfo, lg); lg.connect(os.frequency); env(g, t, 0.05, 0.6, 0.5, 0.08); chain(os, filt("bandpass", 1400, 1.5), g, o); os.start(t); lfo.start(t); os.stop(t + 1.3); lfo.stop(t + 1.3); } },
    sheep(o, t) { const f = 380 + R() * 140, os = ctx.createOscillator(), g = gain(0), lfo = ctx.createOscillator(), lg = gain(f * 0.06); os.type = "sawtooth"; os.frequency.value = f; lfo.frequency.value = 22 + R() * 10; chain(lfo, lg); lg.connect(os.frequency); env(g, t, 0.05, 0.3, 0.3, 0.09); chain(os, filt("bandpass", 1400, 2), g, o); os.start(t); lfo.start(t); os.stop(t + 0.75); lfo.stop(t + 0.75); },
    dog(o, t) { for (let k = 0, n = 2 + (R() * 3 | 0); k < n; k++) { const s = t + k * (0.25 + R() * 0.15); tone(o, s, "sawtooth", 420, 260, 0.12, 0.16, 0.005, filt("bandpass", 900, 1.5)); hiss(o, s, 0.08, "bandpass", 1200, 1, 0.08); } },
    child(o, t) { voice(o, t, 280 + R() * 80, 0.35 + R() * 0.3, 0.1); }, woman(o, t) { voice(o, t, 200 + R() * 40, 0.4 + R() * 0.4, 0.09); if (R() < 0.5) voice(o, t + 0.55, 210 + R() * 30, 0.3, 0.07); },
    man(o, t) { voice(o, t, 115 + R() * 30, 0.4 + R() * 0.4, 0.1); if (R() < 0.5) voice(o, t + 0.55, 120 + R() * 20, 0.35, 0.08); }, laugh(o, t) { const f = 140 + R() * 80; for (let k = 0; k < 4; k++) voice(o, t + k * 0.16, f * (1 - k * 0.04), 0.12, 0.07); },
    quern(o, t) { const f = hiss(o, t, 0.5, "bandpass", 500, 1.2, 0.12, 0.08); f.frequency.linearRampToValueAtTime(900, t + 0.45); }, slap(o, t) { hiss(o, t, 0.06, "lowpass", 900, 1, 0.3, 0.001); tone(o, t, "sine", 90, 60, 0.08, 0.25, 0.002); },
    clink(o, t) { for (const [f, v] of [[1400, 0.06], [2210, 0.04]]) tone(o, t, "sine", f, f * 0.99, 0.18, v, 0.001); }, oar(o, t) { hiss(o, t, 0.35, "lowpass", 1100, 0.7, 0.14, 0.05); }, creak(o, t) { tone(o, t, "sawtooth", 180 + R() * 60, 150, 0.5, 0.025, 0.08, filt("bandpass", 700, 6)); },
    gurgle(o, t) { for (let k = 0, n = 1 + (R() * 3 | 0); k < n; k++) { const s = t + k * (0.05 + R() * 0.12), f = 300 + R() * 500; tone(o, s, "sine", f, f * (1.6 + R()), 0.06 + R() * 0.05, 0.05, 0.004); } },
    splash(o, t) { hiss(o, t, 0.25, "lowpass", 1600, 0.7, 0.2, 0.002); for (let k = 0; k < 3; k++) tone(o, t + 0.04 + R() * 0.12, "sine", 600 + R() * 600, 1400 + R() * 800, 0.05, 0.04, 0.002); } };
  function call(kind, x, y, z, vol = 1, ref = 6) { if (!ctx || muted) return; CALLS[kind](at(x, y, z, vol, ref), ctx.currentTime + 0.02); }
  function init() { if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; } try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    WHITE = buf(3, d => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }); BROWN = buf(4, d => { let l = 0; for (let i = 0; i < d.length; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; } });
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; master = gain(0.85); master.connect(comp); comp.connect(ctx.destination);
    outLP = filt("lowpass", 18000, 0.5); outBus = gain(1); chain(outBus, outLP, master);
    const verb = ctx.createConvolver(); verb.buffer = buf(2.2, (d, sr) => { for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sr * 0.55)); }); verbSend = gain(0); outLP.connect(verbSend); chain(verbSend, verb, master);
    const bed = (src, ...fs) => { const g = gain(0); chain(src, ...fs, g, outBus); return g; };
    // the river: the hiss and rush of the current, its low roar, the lap of water on the quay
    beds.river = bed(loop(WHITE, 0.9), filt("bandpass", 1900, 1.6)); beds.riverLow = bed(loop(BROWN, 0.9), filt("lowpass", 180)); beds.lap = bed(loop(BROWN, 1.8), filt("bandpass", 520, 2.5));
    beds.wind = bed(loop(BROWN, 0.7), filt("lowpass", 420)); beds.palms = bed(loop(WHITE), filt("bandpass", 3400, 0.5)); beds.reeds = bed(loop(WHITE, 1.1), filt("highpass", 2500));
    beds.murmur = bed(loop(WHITE, 0.8), filt("bandpass", 520, 1.4), filt("peaking", 1300, 1)); beds.murmur2 = bed(loop(BROWN, 1.3), filt("bandpass", 260, 1.2)); }
  const set = (g, v, k = 0.4) => g.gain.setTargetAtTime(v, ctx.currentTime, k);
  function spot(minR, maxR, ok, tries = 8) { for (let k = 0; k < tries; k++) { const a = R() * TAU, r = minR + R() * (maxR - minR), x = P_.x + Math.cos(a) * r, z = P_.z + Math.sin(a) * r; if (!ok || ok(x, z)) return [x, z]; } return null; }
  function step(dt) { if (!ctx || dt <= 0) return; master.gain.setTargetAtTime(muted ? 0 : 0.85, ctx.currentTime, 0.1);
    camera.getWorldPosition(P); camera.getWorldQuaternion(_q); F.set(0, 0, -1).applyQuaternion(_q); U.set(0, 1, 0).applyQuaternion(_q); const L = ctx.listener;
    if (L.positionX) { L.positionX.value = P.x; L.positionY.value = P.y; L.positionZ.value = P.z; L.forwardX.value = F.x; L.forwardY.value = F.y; L.forwardZ.value = F.z; L.upX.value = U.x; L.upY.value = U.y; L.upZ.value = U.z; } else { L.setPosition(P.x, P.y, P.z); L.setOrientation(F.x, F.y, F.z, U.x, U.y, U.z); }
    const x = P_.x, z = P_.z, y = P_.y, bw = bankW(z), dWater = Math.min(Math.abs(x - bw), Math.abs(x - riverX(z) - RIVER_HW)), lu = landUse(x, z), city = lu === "city", hall = TEMPLE.inCella(x, z) && y > TEMPLE.top - 0.5;
    let roofed = false; { const L2 = SURF_GRID.get(sgKey(Math.floor(x / 20), Math.floor(z / 20))); if (L2) for (const S of L2) if (x >= S.x0 && x <= S.x1 && z >= S.z0 && z <= S.z1 && surfTop(S, x, z) > y + 1.8) { roofed = true; break; } }
    outLP.frequency.setTargetAtTime(roofed ? 1400 : 18000, ctx.currentTime, 0.2); set(verbSend, hall ? 0.6 : 0, 0.3);
    // the river is loud at the quay, a steady rush on the bluff above, faint in the town's lanes; the town's walls shelter it
    const rv = Math.exp(-Math.max(0, dWater - 3) / 60) * (city ? 0.35 : 1) * (y > 8 && !city ? 0.8 : 1); set(beds.river, 0.025 * rv, 0.8); set(beds.riverLow, 0.02 * rv, 0.8); set(beds.lap, dWater < 12 ? 0.05 * (0.6 + 0.4 * Math.sin(ctx.currentTime * 1.3) * Math.sin(ctx.currentTime * 0.47)) : 0, 0.3);
    if (rv > 0.15 && R() < dt * 3 * rv) { const gx = bankW(z) + 2 + R() * 25, gz = z + (R() - 0.5) * 60; call("gurgle", gx, 0.1, gz, 0.6 * rv, 4); }
    gustT -= dt; if (gustT <= 0) { gustT = 1.5 + R() * 4; gust = 0.35 + R() * 0.65; } const open = city ? 0.4 : 1;
    let palms = 0; if (palmCrowns.count) for (const [px, pz] of PALMS_NEAR()) if (Math.abs(px - x) < 50 && Math.abs(pz - z) < 50) palms++;
    set(beds.wind, (0.05 + (y > 15 ? 0.04 : 0)) * open * gust, 1.2); set(beds.palms, Math.min(0.06, palms * 0.004) * gust, 0.8); set(beds.reeds, lu === "reeds" || dWater < 25 ? 0.02 * gust : 0, 0.8);
    let near = 0; for (const A of AG) if (A.shown && Math.abs(A.x - x) < 30 && Math.abs(A.z - z) < 30) near++; const mur = Math.min(1, near / 12); set(beds.murmur, 0.05 * mur, 0.3); set(beds.murmur2, 0.04 * mur, 0.3);
    const roll = rate => R() < rate * dt, bird = (kind, rate, ok, vol = 1, h = 4) => { if (roll(rate)) { const s = spot(12, 90, ok); if (s) call(kind, s[0], terrainH(s[0], s[1]) + h * (0.5 + R()), s[1], vol); } };
    const nearRiver = (sx, sz) => Math.abs(sx - bankW(sz)) < 60 || Math.abs(sx - riverX(sz) - RIVER_HW) < 60;
    bird("sparrow", 0.5 * (city ? 1 : 0.4), null, 1, 3); bird("dove", 0.15, null, 1, 6); bird("swift", city ? 0.25 : 0.08, null, 0.8, 25); bird("hoopoe", city ? 0.02 : 0.05, null, 0.9, 1.5);
    bird("beeeater", 0.06 * rv, nearRiver, 0.9, 20); bird("kingfisher", 0.05 * rv, nearRiver, 0.9, 1.5); bird("heron", 0.015 * rv, nearRiver, 1, 2); bird("frog", 0.2 * Math.max(rv, lu === "reeds" ? 1 : 0), nearRiver, 0.7, 0.1);
    // the animals: the nearest of each kind calls now and then
    if (roll(0.05)) { const d = Math.hypot(ENVOY.x - x, ENVOY.z - z); if (d < 120) call("horse", ENVOY.x, ENVOY.y + 1.6, ENVOY.z - 3, 1); }
    if (roll(0.025)) { const DL = Object.keys(KIT).filter(k => k.startsWith("b:donkey")).flatMap(k => KIT[k].list); const D = DL.reduce((b, p) => !b || Math.hypot(p[0] - x, p[2] - z) < Math.hypot(b[0] - x, b[2] - z) ? p : b, null); if (D && Math.hypot(D[0] - x, D[2] - z) < 150) call("donkey", D[0], D[1] + 1.3, D[2], 1); }
    if (roll(0.1)) { const F2 = FLOCKS.find(([fx, fz]) => Math.hypot(fx - x, fz - z) < 120); if (F2) call("sheep", F2[0] + (R() - 0.5) * 20, terrainH(F2[0], F2[1]) + 0.6, F2[1] + (R() - 0.5) * 20); }
    if (city && roll(0.03)) { const s = spot(20, 90); if (s) call("dog", s[0], terrainH(s[0], s[1]) + 0.6, s[1]); }
    // people: someone near you speaks; in the inn, talk and laughter; querns in the courtyards; dough slapped on the ovens
    if (roll(0.6 * Math.min(1, near / 6))) { let pick = null; for (let k = 0; k < 6 && !pick; k++) { const A = AG[(R() * AG.length) | 0]; if (A && A.shown && Math.hypot(A.x - x, A.z - z) < 35) pick = A; } if (pick) call(pick.role === "child" ? "child" : pick.role === "woman" ? "woman" : "man", pick.x, pick.y + 1.5, pick.z, 1, 3); }
    const inInn = x > INN.x0 - 6 && x < INN.x1 + 6 && z > INN.z0 - 8 && z < INN.z1 + 4; if (inInn && roll(0.35)) call(R() < 0.35 ? "laugh" : R() < 0.5 ? "clink" : "man", INN.x0 + R() * 24, INN.fy + 1.2, INN.z0 + 1 + R() * 6, 1, 3);
    if (city && roll(0.3)) { const A = AG.find(B => B.shown && (B.kind === "kneel" || B.kind === "knead") && Math.hypot(B.x - x, B.z - z) < 40); if (A) call(A.kind === "kneel" ? "quern" : "slap", A.x, A.y + 0.4, A.z, 0.8, 3); }
    if (rv > 0.3 && roll(0.25)) { const B = BOATS[(R() * BOATS.length) | 0]; if (Math.hypot(B.x - x, B.z - z) < 90) call(B.small ? "oar" : "creak", B.x, 1, B.z, 0.8, 4); }
    last = [x, z]; }
  return { init, step, call, context: () => ctx, get muted() { return muted; }, set muted(v) { muted = v; } }; })();
const PALMS_NEAR = (() => { let cache = [], at = [1e9, 1e9]; return () => { if (Math.hypot(P_.x - at[0], P_.z - at[1]) > 30) { at = [P_.x, P_.z]; cache = PALMS.concat(PALMS_AT.map(([x, z]) => [x, z, 1])).filter(([x, z]) => Math.abs(x - P_.x) < 60 && Math.abs(z - P_.z) < 60); } return cache; }; })();

// ---------- together: a host (in the headset or at a computer) and a guest at a laptop ----------
// The host clicks Host and gets a four-letter room code and a link; the guest opens the link (or types the code) and clicks Join. The free
// PeerJS service only introduces the two; then everything goes directly between them: where each is (head and right hand, 30 times a
// second), whether the pointer is on, and your voices. Each sees the other as an explorer in a broad hat, with a glowing pointer beam.
const NET = { peer: null, conn: null, call: null, role: null, code: "", mic: null, micMuted: false, voice: null, av: null, sendT: 0, follow: false, fθ: 0, silent: null };
const NET_PREFIX = "scaleworld-terqa-", NET_ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const NET_COL = { host: 0xffb040, guest: 0x40e0d0 };
function netStatus(s) { const el = document.getElementById("netStatus"); if (el) el.innerHTML = s; NET.msg = s.replace(/<[^>]+>/g, ""); }
const netLink = () => location.origin + location.pathname + "?join=" + NET.code;
function netSilent() { if (!NET.silent) { const ctx = SOUND.context(); NET.silent = ctx ? ctx.createMediaStreamDestination().stream : new MediaStream(); } return NET.silent; }
// the microphone: asked for while you click; the room opens at once, a silent track standing in until you allow it
function netMic() { if (NET.micAsked) return; NET.micAsked = true; navigator.mediaDevices?.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(m => { NET.mic = m; m.getAudioTracks()[0].enabled = !NET.micMuted;
  for (const sd of NET.call?.peerConnection?.getSenders?.() ?? []) if (sd.track?.kind === "audio" || !sd.track) sd.replaceTrack(m.getAudioTracks()[0]); }).catch(() => say("No microphone: your partner will not hear you, but you will hear them.", 6)); }
const netOut = () => NET.mic || netSilent();
function setMicMuted(v) { NET.micMuted = v; for (const tr of NET.mic?.getAudioTracks() ?? []) tr.enabled = !v; drawButtons(); }
function netHost() { if (NET.peer) return; SOUND.init(); NET.role = "host"; netMic();
  const tryCode = () => { NET.code = Array.from({ length: 4 }, () => NET_ALPHA[(Math.random() * NET_ALPHA.length) | 0]).join(""); if (window.NETCODE) NET.code = window.NETCODE; netStatus(`Opening room <b>${NET.code}</b>…`); const p = new Peer(NET_PREFIX + NET.code, { debug: 0 }); NET.peer = p;
    p.on("open", () => { netStatus(`Room <b style="font-size:22px;letter-spacing:3px">${NET.code}</b> is open. Send your partner this link: <br><input id="netLink" readonly value="${netLink()}" style="width:100%;font:13px monospace;padding:4px;margin:6px 0"> <button id="netCopy">Copy the link</button><br>Waiting for them… you can begin now (click anywhere else, or Enter VR).`);
      document.getElementById("netCopy")?.addEventListener("click", e => { e.stopPropagation(); navigator.clipboard?.writeText(netLink()); e.target.textContent = "Copied"; }); document.getElementById("netLink")?.addEventListener("click", e => { e.stopPropagation(); e.target.select(); }); drawButtons(); });
    p.on("error", e => { if (e.type === "unavailable-id") { p.destroy(); NET.peer = null; tryCode(); } else netStatus(`Could not open the room (${e.type}). Check the internet connection and try again.`); });
    p.on("connection", c => { if (NET.conn?.open) { c.on("open", () => { c.send({ t: "full" }); setTimeout(() => c.close(), 800); }); return; } netWire(c); });
    p.on("call", call => { NET.call = call; call.answer(netOut()); call.on("stream", netVoice); }); };
  tryCode(); }
function netJoin(code) { if (NET.peer) return; code = (code || document.getElementById("netCode")?.value || "").trim().toUpperCase(); if (code.length !== 4) { netStatus("Type the four-letter room code first."); return; }
  SOUND.init(); NET.role = "guest"; NET.code = code; netMic(); netStatus(`Joining room <b>${code}</b>…`); const p = new Peer(undefined, { debug: 0 }); NET.peer = p;
  p.on("open", () => { const c = p.connect(NET_PREFIX + code, { serialization: "json" }); netWire(c); c.on("open", () => { const call = p.call(NET_PREFIX + code, netOut()); NET.call = call; call?.on("stream", netVoice); }); });
  p.on("error", e => netStatus(e.type === "peer-unavailable" ? `No room <b>${code}</b> is open. Check the code, and that your partner has clicked Host.` : `Could not join (${e.type}). Check the internet connection and try again.`)); }
function netWire(c) { NET.conn = c;
  c.on("open", () => { c.send({ t: "hello", role: NET.role }); if (NET.role === "guest") { netStatus(`Connected to room <b>${NET.code}</b>. Click anywhere to begin; <b>Follow Guide</b> keeps you beside your partner.`); } else { netStatus(`Your partner has joined room <b>${NET.code}</b>.`); say("Your partner has joined. You will hear them from where they stand.", 6); } drawButtons(); });
  c.on("data", netData); c.on("close", netGone); c.on("error", netGone); }
function netGone() { if (!NET.conn) return; NET.conn = null; NET.follow = false; if (NET.av) { scene.remove(NET.av.g, NET.av.beam, NET.av.dot); NET.av = null; } if (NET.voice) { try { NET.voice.src.disconnect(); } catch (e) {} NET.voice = null; } say("Your partner has left.", 6); netStatus(NET.role === "host" ? `Room <b>${NET.code}</b>: your partner left. They can join again with the same link.` : "Disconnected."); drawButtons(); }
function netData(m) { if (m.t === "full") { netStatus("That room already has two people in it."); return; }
  if (m.t === "s") { if (!NET.av) NET.av = netAvatar(NET.role === "host" ? NET_COL.guest : NET_COL.host); const A = NET.av; A.th.fromArray(m.h, 0); A.tq.fromArray(m.h, 3); A.tr.fromArray(m.r, 0); A.trq.fromArray(m.r, 3); A.beamOn = !!m.b; A.vr = !!m.vr; A.yaw = m.y; if (!A.seen) { A.seen = true; A.h.copy(A.th); A.q.copy(A.tq); A.r.copy(A.tr); A.rq.copy(A.trq); } } }
// the explorer: khaki shirt and trousers, a broad-brimmed hat with a coloured band, a satchel; a hand, and the pointer's beam
function netAvatar(col) { const g = new THREE.Group(), khaki = M(0xb8a47a), dark = M(0x5a4a36), skin = M(0xc8946a), band = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.6 });
  const add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; g.add(m); return m; };
  const body = new THREE.Group(); g.add(body); const ab = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; body.add(m); return m; };
  ab(new THREE.CapsuleGeometry(0.19, 0.42, 4, 10), khaki, 0, -0.58, 0, 1, 1, 0.75); for (const s of [-1, 1]) ab(new THREE.CapsuleGeometry(0.07, 0.72, 3, 8), dark, s * 0.1, -1.18, 0); ab(new THREE.BoxGeometry(0.28, 0.3, 0.12), dark, 0.05, -0.55, -0.17);
  for (const s of [-1, 1]) ab(new THREE.CapsuleGeometry(0.055, 0.42, 3, 8), khaki, s * 0.25, -0.62, 0.02, 1, 1, 1);
  const head = new THREE.Group(); g.add(head); const ah = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; head.add(m); return m; };
  ah(new THREE.SphereGeometry(0.11, 14, 10), skin, 0, 0, 0, 0.92, 1.1, 1); ah(new THREE.CylinderGeometry(0.26, 0.26, 0.02, 24), khaki, 0, 0.08, 0); ah(new THREE.CylinderGeometry(0.11, 0.125, 0.13, 16), khaki, 0, 0.15, 0); ah(new THREE.CylinderGeometry(0.127, 0.127, 0.035, 16), band, 0, 0.11, 0);
  for (const s of [-1, 1]) ah(new THREE.SphereGeometry(0.015, 6, 4), M(0x1a1410), s * 0.035, 0.015, -0.098);
  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), skin); scene.add(hand);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 6).translate(0, 0.5, 0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false })); beam.scale.z = 8; scene.add(beam);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: col })); scene.add(dot); scene.add(g);
  return { g, body, head, hand, beam, dot, h: V3(), q: new THREE.Quaternion(), r: V3(), rq: new THREE.Quaternion(), th: V3(), tq: new THREE.Quaternion(), tr: V3(), trq: new THREE.Quaternion(), dist: 0, seen: false, yaw: 0 }; }
const _nv = V3(), _nq = new THREE.Quaternion(), _ne = new THREE.Euler(), _nf = V3();
// your head and right hand, in the world: in the headset the controller; at a computer a hand below and right of your eyes, pointing where you look
function myPose() { const head = camera.getWorldPosition(V3()), hq = camera.getWorldQuaternion(new THREE.Quaternion()); let hand, rq, beam = !!POINTER.on;
  const rc = renderer.xr.isPresenting ? CTRL.find(c => c.userData.hand === "right") : null; if (rc) { hand = rc.getWorldPosition(V3()); rq = rc.getWorldQuaternion(new THREE.Quaternion()); beam = true; }
  else { hand = head.clone().add(V3(0.22, -0.32, -0.3).applyQuaternion(hq)); rq = hq.clone(); } return { head, hq, hand, rq, beam }; }
function netStep(dt) { if (!NET.conn?.open) return; NET.sendT -= dt;
  if (NET.sendT <= 0) { NET.sendT = 1 / 30; const p = myPose(); _ne.setFromQuaternion(p.hq, "YXZ"); NET.conn.send({ t: "s", h: [p.head.x, p.head.y, p.head.z, p.hq.x, p.hq.y, p.hq.z, p.hq.w], r: [p.hand.x, p.hand.y, p.hand.z, p.rq.x, p.rq.y, p.rq.z, p.rq.w], b: p.beam ? 1 : 0, vr: renderer.xr.isPresenting ? 1 : 0, y: _ne.y }); }
  const A = NET.av; if (!A?.seen) return; const k = 1 - Math.exp(-dt * 14); A.h.lerp(A.th, k); A.q.slerp(A.tq, k); A.r.lerp(A.tr, k); A.rq.slerp(A.trq, k);
  A.head.position.copy(A.h); A.head.quaternion.copy(A.q); _ne.setFromQuaternion(A.q, "YXZ"); A.body.position.copy(A.h); A.body.rotation.set(0, _ne.y, 0);
  A.hand.position.copy(A.r); A.beam.position.copy(A.r); A.beam.quaternion.copy(A.rq); A.beam.visible = A.dot.visible = A.beamOn;
  // the beam stops where it meets the ground or a wall (stepping along it)
  _nf.set(0, 0, -1).applyQuaternion(A.rq); let L = 12; for (let s = 0.3; s < 12; s += 0.3) { _nv.copy(A.r).addScaledVector(_nf, s); if (_nv.y < standH(_nv.x, _nv.z, _nv.y + 0.4) + 0.02 || solidTop(_nv.x, _nv.z) > _nv.y) { L = s; break; } }
  A.beam.scale.z = L; A.dot.position.copy(A.r).addScaledVector(_nf, L); A.dist = A.h.distanceTo(camera.getWorldPosition(_nv));
  if (NET.voice) { const pn = NET.voice.pan; pn.positionX.value = A.h.x; pn.positionY.value = A.h.y; pn.positionZ.value = A.h.z; } }
// Follow Guide: for the guest; you glide to a spot beside and a little behind your partner, slowly circling, and look where they look
function followStep(dt) { if (!NET.follow || !NET.av?.seen || renderer.xr.isPresenting) return; const A = NET.av; NET.fθ += dt * 0.07;
  const fwd = V3(0, 0, -1).applyQuaternion(A.q); fwd.y = 0; if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1); fwd.normalize(); const side = Math.sin(NET.fθ) > 0 ? 1 : -1, ang = Math.PI * 0.75 * side + 0.35 * Math.sin(NET.fθ * 0.7);
  const off = fwd.clone().applyAxisAngle(UP, ang).multiplyScalar(2.8), tx = A.h.x + off.x, tz = A.h.z + off.z, k = 1 - Math.exp(-dt * 1.4);
  const nx = P_.x + (tx - P_.x) * k, nz = P_.z + (tz - P_.z) * k; if (!blocked(nx, nz, P_.y) || Math.hypot(tx - P_.x, tz - P_.z) > 12) { P_.x = nx; P_.z = nz; } if (Math.hypot(tx - P_.x, tz - P_.z) > 40) { P_.x = tx; P_.z = tz; } P_.y = standH(P_.x, P_.z, A.h.y - 1.0);
  const look = A.h.clone().addScaledVector(V3(0, 0, -1).applyQuaternion(A.q), 6), dx = look.x - P_.x, dy = look.y - (P_.y + 1.6), dz = look.z - P_.z, ty = Math.atan2(-dx, -dz), tp = Math.atan2(dy, Math.hypot(dx, dz));
  yaw += Math.atan2(Math.sin(ty - yaw), Math.cos(ty - yaw)) * Math.min(1, dt * 1.6); pitch += (clampN(tp, -0.8, 0.8) - pitch) * Math.min(1, dt * 1.6); }
function netVoice(stream) { const ctx = SOUND.context(); if (!ctx || NET.voice) return; const el = document.createElement("audio"); el.srcObject = stream; el.muted = true; el.play?.().catch(() => {});
  const src = ctx.createMediaStreamSource(stream), pan = ctx.createPanner(); pan.panningModel = "HRTF"; pan.distanceModel = "inverse"; pan.refDistance = 2; pan.rolloffFactor = 0.6; const g = ctx.createGain(); g.gain.value = 1.4; src.connect(g); g.connect(pan); pan.connect(ctx.destination); NET.voice = { src, pan, el }; }

// ---------- you ----------
const START = { x: bankW(150) - 9, z: 150, lx: RAMP.at(0.5)[0], lz: RAMP.at(0.3)[1] };
const P_ = { x: START.x, z: START.z, y: HARB.y }; let yaw = Math.atan2(-(START.lx - START.x), -(START.lz - START.z)), pitch = 0.12, started = false, vrYaw = 0;
const keys = {}, POINTER = { on: true };
// can you step there? not into a wall, not over the edge of the ramp, not into deep water
function blocked(x, z, y) { if (wallBlocks(x, z) && y < 40) return true; if (rampBlocks(x, z, y)) return true; if (solidTop(x, z) > y + 0.65) return true; if (terrainH(x, z) < -0.85 && standH(x, z, y) < -0.85) return true; return false; }
function teleport(x, z, lx, lz, y) { P_.x = x; P_.z = z; P_.y = y ?? standH(x, z, terrainH(x, z) + 0.5); yaw = Math.atan2(-(lx - x), -(lz - z)); pitch = 0.05; if (renderer.xr.isPresenting) { vrYaw = yaw; } NET.follow = false; updateGround(x, z, 99); palmStep(true); plantAt = [1e9, 1e9]; drawButtons(); }
const PLACES = [["The harbour", START.x, START.z, START.lx, START.lz], ["The envoy and the chariot", ENVOY.x - 5, ENVOY.z - 7, ENVOY.x, ENVOY.z - 1], ["River Street", 200, GZ + 0.5, 100, GZ], ["The inn", INN.x0 + 12, INN.z0 + 4, INN.x0 + 12, INN.z1],
  ["The scribe's house", (SCRIBE.rx0 + SCRIBE.rx1) / 2 - 1, SCRIBE.rz1 - 0.6, SCRIBE.bx, SCRIBE.bz, SCRIBE.fy], ["The temple of Dagan", TEMPLE.cx - 30, TEMPLE.cz, TEMPLE.cx, TEMPLE.cz, TEMPLE.top], ["Before the god", TEMPLE.cella.x0 + 2, TEMPLE.cz, TEMPLE.cella.x1, TEMPLE.cz, TEMPLE.top],
  ["The overlook", OVER.x1 - 1.2, (OVER.z0 + OVER.z1) / 2, OVER.x1 + 120, (OVER.z0 + OVER.z1) / 2 + 160, OVER.y], ["The west gate", ringPt(1.3, Math.PI)[0], ringPt(1.3, Math.PI)[1], CITY.cx, CITY.cz], ["The fields", ringPt(1.6, Math.PI * 0.7)[0], ringPt(1.6, Math.PI * 0.7)[1], CITY.cx, CITY.cz]];
function goPlace(k) { const [name, x, z, lx, lz, y] = PLACES[k]; teleport(x, z, lx, lz, y); if (name === "The overlook") pitch = -0.18; say(`<b>${name}</b>`, 3); }
function district(x, z, y) { if (TEMPLE.inCella(x, z) && y > TEMPLE.top - 0.5) return "in the temple of Dagan, before the god"; if (x > TEMPLE.cx - TEMPLE.W / 2 && x < TEMPLE.cx + TEMPLE.W / 2 && z > TEMPLE.cz - TEMPLE.D / 2 && z < TEMPLE.cz + TEMPLE.D / 2) return "in the precinct of Dagan";
  if (x > OVER.x0 && x < OVER.x1 + 5 && z > OVER.z0 && z < OVER.z1) return "on the overlook above the river"; if (x > INN.x0 && x < INN.x1 && z > INN.z0 && z < INN.z1) return "in the inn by the river gate"; if (x > SCRIBE.H.x0 && x < SCRIBE.H.x1 && z > SCRIBE.H.z0 && z < SCRIBE.H.z1) return "in the scribe's house";
  const lu = landUse(x, z); if (lu === "harbour" || (z > HARB.z0 && z < HARB.z1 && x > BLUFF_X(z))) return "at the harbour, below the bluff"; if (lu === "city") { if (Math.abs(z - GZ) < 6 && x > 60) return "on River Street"; const H = HOUSES.find(H => x > H.x0 && x < H.x1 && z > H.z0 && z < H.z1); if (H) return y > H.fy + 2 ? "on a roof" : "in a house"; return x > -110 ? "in the lanes of the town" : "among the gardens in the west of the town"; }
  if (lu === "glacis") return "outside the walls"; if (lu === "water") return "in the river"; return { palms: "in a palm grove", barley: "in the barley", fallow: "on the fallow", reeds: "in the reeds", steppe: "on the steppe" }[lu] || "in the valley"; }

// ---------- the screen: what you are looking at, the card, the buttons ----------
const CSS = "background:rgba(30,24,18,.8);color:#f2e8d6;border-radius:10px;font:14px/1.5 -apple-system,Helvetica,sans-serif";
const HUD = document.createElement("div"); HUD.style.cssText = `position:fixed;left:14px;top:12px;z-index:3;padding:9px 13px;max-width:560px;display:none;${CSS}`; document.body.appendChild(HUD);
const CARD = document.createElement("div"); CARD.style.cssText = `position:fixed;left:50%;bottom:64px;transform:translateX(-50%);z-index:3;padding:12px 18px;max-width:760px;display:none;${CSS};font-size:15px`; document.body.appendChild(CARD);
const BAR = document.createElement("div"); BAR.style.cssText = "position:fixed;left:0;right:0;bottom:0;z-index:3;display:none;flex-wrap:wrap;gap:5px 8px;padding:7px 10px;background:rgba(30,24,18,.85)"; document.body.appendChild(BAR);
const TAGN = { known: "known from excavation or texts", inferred: "inferred from the region and the time", reconstructed: "reconstructed" }, TAGC = { known: "#8ad08a", inferred: "#e8c86a", reconstructed: "#e8a07a" };
let cardT = 0, cardText = "";
function say(t, secs = 14) { cardText = t; CARD.innerHTML = t; CARD.style.display = renderer.xr.isPresenting ? "none" : "block"; cardT = secs; WRIST.dirty = true; }
function drawButtons() { if (!started) return; BAR.style.display = renderer.xr.isPresenting ? "none" : "flex"; BAR.innerHTML = "";
  const b = (label, fn, on) => { const e = document.createElement("button"); e.textContent = label; e.style.cssText = `font:600 13px -apple-system,sans-serif;padding:6px 10px;border:0;border-radius:7px;cursor:pointer;color:#f2e8d6;background:${on ? "#6a4a24" : "#3a2e22"}`; e.onclick = ev => { ev.stopPropagation(); fn(); drawButtons(); }; BAR.appendChild(e); };
  b(SOUND.muted ? "🔇 Sound off (M)" : "🔈 Sound on (M)", () => SOUND.muted = !SOUND.muted, !SOUND.muted);
  if (NET.role) b(NET.micMuted ? "🎙 Mic muted (V)" : "🎙 Mic on (V)", () => setMicMuted(!NET.micMuted), !NET.micMuted);
  if (NET.role === "guest" && NET.conn?.open) b(NET.follow ? "👣 Following your guide (F)" : "👣 Follow Guide (F)", () => NET.follow = !NET.follow, NET.follow);
  if (!NET.role) b("👥 Host a session", () => { netHost(); say("Opening a room... the code and the link will appear here.", 6); setTimeout(() => say(NET.msg || "", 30), 2500); });
  else b(`👥 Room ${NET.code}${NET.conn?.open ? " · together" : ""}`, () => { if (NET.role === "host") { navigator.clipboard?.writeText(netLink()); say(`Room <b>${NET.code}</b>. The link is copied: <span style="font-family:monospace">${netLink()}</span>`, 12); } });
  b(POINTER.on ? "🔦 Pointer on (P)" : "🔦 Pointer off (P)", () => POINTER.on = !POINTER.on, POINTER.on);
  const sel = document.createElement("select"); sel.style.cssText = "font:600 13px -apple-system,sans-serif;padding:5px;border-radius:7px;background:#3a2e22;color:#f2e8d6;border:0"; sel.innerHTML = `<option>Go to…</option>` + PLACES.map((p, k) => `<option value="${k}">${k + 1}. ${p[0]}</option>`).join(""); sel.onchange = () => { if (sel.value !== "Go to…") goPlace(+sel.value); sel.blur(); }; sel.onclick = e => e.stopPropagation(); BAR.appendChild(sel); }
// what you are looking at (or pointing at, in the headset): the nearest thing within a few degrees of your line of sight
let LOOK = null, lookT = 0;
function pickInfo() { const head = camera.getWorldPosition(V3()); let o, d; const rc = renderer.xr.isPresenting ? CTRL.find(c => c.userData.hand === "right") : null;
  if (rc) { o = rc.getWorldPosition(V3()); d = V3(0, 0, -1).applyQuaternion(rc.getWorldQuaternion(new THREE.Quaternion())); } else { o = head; d = camera.getWorldDirection(V3()); }
  let best = null, bs = 1e9; for (const I of INFO) { const v = V3(I.x - o.x, I.y - o.y, I.z - o.z), dist = v.length(); if (dist > Math.max(25, I.r * 6)) continue; const ang = v.normalize().angleTo(d), lim = Math.max(0.07, Math.atan(I.r / Math.max(1, dist))); if (ang < lim && dist * ang < bs) { bs = dist * ang + dist * 0.02; best = I; } }
  if (!best) for (const N of NEAR_INFO) if (N.test(P_.x, P_.z)) { best = N; break; } return best; }
function readLook() { if (!LOOK) return; say(`<b>${LOOK.name}</b> · <span style="color:${TAGC[LOOK.tag]}">${TAGN[LOOK.tag]}</span><br>${LOOK.text}`, 40); }

// ---------- controls on a computer ----------
addEventListener("keydown", e => { if (e.target.tagName === "INPUT") return; keys[e.code] = true; if (!started) return; if (e.code === "KeyE") readLook(); if (e.code === "KeyM") { SOUND.muted = !SOUND.muted; drawButtons(); } if (e.code === "KeyV" && NET.role) setMicMuted(!NET.micMuted);
  if (e.code === "KeyF" && NET.role === "guest") { NET.follow = !NET.follow; drawButtons(); say(NET.follow ? "Following your guide. Move (W A S D) or drag to go on your own." : "On your own again.", 4); } if (e.code === "KeyP") { POINTER.on = !POINTER.on; drawButtons(); }
  if (/^Digit[1-9]$/.test(e.code)) goPlace(+e.code.slice(5) - 1); if (e.code === "Digit0") goPlace(9); if (["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown"].includes(e.code) && NET.follow) { NET.follow = false; drawButtons(); } });
addEventListener("keyup", e => keys[e.code] = false);
let drag = null; renderer.domElement.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY }; start(); });
addEventListener("pointermove", e => { if (!drag) return; yaw -= (e.clientX - drag.x) * 0.0045; pitch = clampN(pitch - (e.clientY - drag.y) * 0.0045, -1.3, 1.3); if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 3 && NET.follow) { NET.follow = false; drawButtons(); } drag.x = e.clientX; drag.y = e.clientY; });
addEventListener("pointerup", () => drag = null);
const intro = document.getElementById("intro");
function start() { SOUND.init(); if (started) return; started = true; intro?.classList.add("gone"); HUD.style.display = "block"; drawButtons(); updateGround(P_.x, P_.z, 99); palmStep(true);
  say("Terqa, capital of the land of Hana, a spring morning about 1450 BC. You stand on the quay below the city's bluff. Look at anything and press <b>E</b> to read about it; the menu below takes you to each quarter.", 14); }
intro?.addEventListener("click", start);
// on the intro card: host or join a session
{ const card = intro?.querySelector(".card"), q = new URLSearchParams(location.search), jc = (q.get("join") || "").toUpperCase(); if (card) { const box = document.createElement("div"); box.style.cssText = "margin:10px 0;padding:10px 12px;border-radius:10px;background:rgba(90,60,30,.12)";
  box.innerHTML = `<b>Together</b> (optional): one of you hosts, the other joins from any browser.<br>
    <button id="netHostB">Host Session (VR or Desktop)</button> &nbsp; or join: <input id="netCode" maxlength="4" placeholder="CODE" value="${jc}" style="width:70px;font:600 15px monospace;text-transform:uppercase;padding:3px 6px"> <button id="netJoinB">${jc ? "Join " + jc : "Join"}</button>
    <div id="netStatus" style="margin-top:6px;font-size:13px"></div>`; card.insertBefore(box, card.lastElementChild);
  box.addEventListener("click", e => e.stopPropagation()); box.querySelector("#netHostB").onclick = () => netHost(); box.querySelector("#netJoinB").onclick = () => netJoin(); box.querySelectorAll("button").forEach(b => b.style.cssText = "font:600 14px -apple-system,sans-serif;padding:6px 12px;border-radius:8px;border:2px solid #5a3a1e;background:#5a3a1e;color:#fff;cursor:pointer");
  if (jc) netStatus(`Your partner's room is <b>${jc}</b>: click <b>Join ${jc}</b>.`); } }

// ---------- in the headset: walk with the left stick, turn with the right (in steps), point and pull the trigger to read; a panel on your left wrist ----------
const CTRL = [0, 1].map(i => { const c = renderer.xr.getController(i); rig.add(c); c.addEventListener("connected", e => { c.userData.hand = e.data.handedness; c.userData.gp = e.data.gamepad; });
  const ln = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 6).translate(0, 0.5, 0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: NET_COL.host, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false })); ln.scale.z = 6; ln.visible = false; c.add(ln); c.userData.beam = ln;
  c.addEventListener("selectstart", () => { if (c.userData.hand !== "right") return; SOUND.init(); if (WRIST.hover) { wristPress(WRIST.hover); return; } readLook(); }); return c; });
const GRIPS = [0, 1].map(i => { const g = renderer.xr.getControllerGrip(i); rig.add(g); g.add(new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.025, 0.1), M(0x3a3028))); g.addEventListener("connected", e => { if (e.data.handedness === "left") { WRIST.mesh.position.set(0, 0.06, 0.04); WRIST.mesh.rotation.set(-1.0, 0, 0); g.add(WRIST.mesh); } }); return g; });
const WRIST = (() => { const c = document.createElement("canvas"); c.width = 1024; c.height = 640; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.1625), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, toneMapped: false })); mesh.renderOrder = 60; mesh.visible = false; return { c, t, mesh, btns: [], hover: null, dirty: true, key: "" }; })();
function wrap(g, text, x, y, w, lh, maxY) { let line = ""; for (const word of text.split(" ")) { if (g.measureText(line + word).width > w) { g.fillText(line, x, y); line = ""; y += lh; if (y > maxY) return; } line += word + " "; } g.fillText(line, x, y); }
function drawWrist() { const key = [WRIST.hover, cardText, LOOK?.name, SOUND.muted, NET.micMuted, NET.conn?.open, NET.code].join("|"); if (key === WRIST.key) return; WRIST.key = key; const g = WRIST.c.getContext("2d"); g.clearRect(0, 0, 1024, 640); g.fillStyle = "rgba(30,24,18,.92)"; g.beginPath(); g.roundRect(0, 0, 1024, 640, 24); g.fill();
  WRIST.btns = [["snd", SOUND.muted ? "Sound: off" : "Sound: on"], ["mic", NET.role ? (NET.micMuted ? "Mic: muted" : "Mic: on") : "Host a session"], ["next", "Next place"], ["read", "Read"]].map(([id, lab], k) => ({ id, lab, x: 14 + k * 252, y: 14, w: 240, h: 70 }));
  for (const B of WRIST.btns) { g.fillStyle = WRIST.hover === B.id ? "#7a5a34" : "#4a3a28"; g.beginPath(); g.roundRect(B.x, B.y, B.w, B.h, 12); g.fill(); g.fillStyle = "#fff"; g.font = "600 30px -apple-system,sans-serif"; g.fillText(B.lab, B.x + 18, B.y + 46); }
  g.fillStyle = "#e8c86a"; g.font = "600 28px -apple-system,sans-serif"; g.fillText(NET.role ? `Room ${NET.code}${NET.conn?.open ? " · together" : " · waiting"}` : "", 20, 124); g.fillText(LOOK ? "Pointing at: " + LOOK.name + "  (trigger: read)" : "Point at something and pull the trigger to read about it", 20, 160, 980);
  g.fillStyle = "#f2e8d6"; g.font = "26px -apple-system,sans-serif"; wrap(g, cardText.replace(/<[^>]+>/g, ""), 20, 206, 984, 33, 625); WRIST.t.needsUpdate = true; }
let placeK = 0; function wristPress(id) { if (id === "snd") SOUND.muted = !SOUND.muted; else if (id === "mic") { if (NET.role) setMicMuted(!NET.micMuted); else netHost(); } else if (id === "next") { placeK = (placeK + 1) % PLACES.length; goPlace(placeK); } else if (id === "read") readLook(); WRIST.key = ""; }
let snapReady = true, wasBtn = {};
function vrInput(dt) { let mx = 0, my = 0, run = 1; const s = renderer.xr.getSession(); for (const src of s?.inputSources || []) { const gp = src.gamepad; if (!gp) continue; const ax = gp.axes.length >= 4 ? gp.axes[2] : gp.axes[0], ay = gp.axes.length >= 4 ? gp.axes[3] : gp.axes[1], tap = i => { const k = src.handedness + i, on = gp.buttons[i]?.pressed; const r = on && !wasBtn[k]; wasBtn[k] = on; return r; };
    if (src.handedness === "left") { mx += Math.abs(ax) > 0.15 ? ax : 0; my += Math.abs(ay) > 0.15 ? ay : 0; if (gp.buttons[1]?.pressed) run = 3; if (tap(4)) { SOUND.muted = !SOUND.muted; } if (tap(5) && NET.role) setMicMuted(!NET.micMuted); }
    else { if (Math.abs(ax) > 0.7 && snapReady) { vrYaw -= Math.sign(ax) * Math.PI / 6; snapReady = false; } else if (Math.abs(ax) < 0.3) snapReady = true; if (tap(4)) readLook(); if (tap(5)) { placeK = (placeK + 1) % PLACES.length; goPlace(placeK); } } }
  // the wrist panel: the right hand's ray
  WRIST.hover = null; const rc = CTRL.find(c => c.userData.hand === "right"); if (rc) { rc.userData.beam.visible = true; const o = rc.getWorldPosition(V3()), d = V3(0, 0, -1).applyQuaternion(rc.getWorldQuaternion(new THREE.Quaternion())), ray = new THREE.Raycaster(o, d), hit = WRIST.mesh.parent ? ray.intersectObject(WRIST.mesh)[0] : null;
    if (hit) { const x = hit.uv.x * 1024, y = (1 - hit.uv.y) * 640; WRIST.hover = WRIST.btns.find(B => x > B.x && x < B.x + B.w && y > B.y && y < B.y + B.h)?.id ?? null; rc.userData.beam.scale.z = hit.distance; } else rc.userData.beam.scale.z = 6; }
  return { mx, my, run }; }
document.getElementById("vr")?.addEventListener("click", async e => { e.stopPropagation(); SOUND.init(); start(); const sess = await navigator.xr.requestSession("immersive-vr", { optionalFeatures: ["local-floor"] }); renderer.xr.setReferenceSpaceType("local-floor"); await renderer.xr.setSession(sess);
  camera.position.set(0, 0, 0); vrYaw = yaw; WRIST.mesh.visible = true; BAR.style.display = CARD.style.display = HUD.style.display = "none"; sess.addEventListener("end", () => { WRIST.mesh.visible = false; camera.position.set(0, 1.6, 0); HUD.style.display = "block"; drawButtons(); }); });
if (navigator.xr) navigator.xr.isSessionSupported("immersive-vr").then(ok => { const b = document.getElementById("vr"); if (ok && b) { b.textContent = "Enter VR"; b.style.display = "block"; } }).catch(() => {});

// ---------- each frame ----------
buildGeometry(); buildKits();
// the small things are drawn only near you
const KIT_R = IS_HEADSET ? 170 : 340; let kitT = 0; function kitLod() { if ((kitT -= 1) > 0) return; kitT = 20; for (const k in KIT) { const K = KIT[k]; if (K.im && K.near) K.im.visible = Math.hypot(K.cx - P_.x, K.cz - P_.z) < KIT_R + 70; } }
const clock = new THREE.Clock(), fwd = V3(), side = V3(); let hudT = 0;
renderer.setAnimationLoop(() => { const dt = Math.min(clock.getDelta(), 0.1), t = clock.elapsedTime, vr = renderer.xr.isPresenting; let mx = 0, my = 0, run = 1;
  if (vr) { const v = vrInput(dt); mx = v.mx; my = v.my; run = v.run; rig.rotation.y = vrYaw; fwd.set(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())); }
  else { camera.rotation.set(pitch, yaw, 0, "YXZ"); camera.getWorldDirection(fwd); if (keys.KeyW || keys.ArrowUp) my -= 1; if (keys.KeyS || keys.ArrowDown) my += 1; if (keys.KeyD) mx += 1; if (keys.KeyA) mx -= 1; if (keys.ShiftLeft || keys.ShiftRight) run = 3; if (keys.ArrowLeft) yaw += 1.6 * dt; if (keys.ArrowRight) yaw -= 1.6 * dt; }
  fwd.y = 0; fwd.normalize(); side.crossVectors(fwd, UP).normalize();
  if (started && (mx || my)) { const sp = 1.4 * run, nx = P_.x + (fwd.x * -my + side.x * mx) * sp * dt, nz = P_.z + (fwd.z * -my + side.z * mx) * sp * dt;
    if (!blocked(nx, nz, P_.y)) { P_.x = nx; P_.z = nz; } else if (!blocked(nx, P_.z, P_.y)) P_.x = nx; else if (!blocked(P_.x, nz, P_.y)) P_.z = nz; }
  if (started) followStep(dt);
  const g = standH(P_.x, P_.z, P_.y); P_.y = g > P_.y ? Math.min(g, P_.y + 4 * dt) : Math.max(g, P_.y - 9 * dt);
  rig.position.set(P_.x, P_.y, P_.z);
  updateGround(P_.x, P_.z); palmStep(); plantStep(); peopleStep(dt, t);
  for (const B of BOATS) { const bob = Math.sin(t * (B.small ? 1.3 : 0.8) + B.ph); B.G.position.y = (B.raft ? 0 : B.small ? -0.12 : -0.35) + bob * (B.small ? 0.04 : 0.025); B.G.rotation.z = bob * 0.012; }
  BOATS[2].G.position.z = -300 + ((t * 1.2) % 900); BOATS[2].G.position.x = riverX(BOATS[2].G.position.z) + 30;   // the boat under way drifts downstream with the current
  waterMat.normalMap.offset.set(t * 0.004, t * 0.012); water.position.x = Math.round(P_.x / 400) * 400; water.position.z = Math.round(P_.z / 400) * 400;
  sky.position.copy(rig.position); sun.position.copy(rig.position).addScaledVector(SUN_DIR, 200); sun.target.position.copy(rig.position);
  TEMPLE.light.intensity = TEMPLE.inCella(P_.x, P_.z) ? 30 * (0.9 + 0.1 * Math.sin(t * 9)) : 0;
  netStep(dt); SOUND.step(dt); kitLod();
  lookT -= dt; if (lookT <= 0) { lookT = 0.15; LOOK = started ? pickInfo() : null; }
  cardT -= dt; if (cardT <= 0 && CARD.style.display !== "none") { CARD.style.display = "none"; cardText = ""; }
  hudT -= dt; if (hudT <= 0) { hudT = 0.25; if (!vr && started) HUD.innerHTML = `<b>Terqa, land of Hana · about 1450 BC</b> · ${district(P_.x, P_.z, P_.y)}<br>` + (LOOK ? `<span style="color:#e8c86a">E: read about <b>${LOOK.name}</b></span>` : `<span style="color:#c8b898">look at something to read about it</span>`)
      + (NET.av?.seen ? ` · <span style="color:#${(NET.role === "host" ? NET_COL.guest : NET_COL.host).toString(16)}">your partner is ${NET.av.dist.toFixed(0)} m away</span>` : "") + `<br><span style="color:#a89878;font-size:12.5px">WASD walk · drag to look · shift run · E read · 1-9 places · M sound${NET.role ? " · V mic" : ""}${NET.role === "guest" ? " · F follow guide" : ""}</span>`;
    if (vr) drawWrist(); }
  renderer.render(scene, camera); });
