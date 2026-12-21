// terqa.js -- Terqa (Tell Ashara, Syria), capital of the kingdom of Hana (Khana), in the reign of King Kashtiliashu, about 1700 BC
// (middle chronology; about 1640 BC on the low chronology), walked at real size, alone or with a partner. Built into terqa.html by build.py.
//
// What it rests on: the excavations of G. Buccellati and M. Kelly-Buccellati (IIMAS, 1976-86) and their publications: "Terqa: An
// Introduction to the Site" (1983), "Terqa: The First Eight Seasons" (AAAS 33, 1983), the preliminary reports; R. Liggett, "Ancient Terqa
// and its Temple of Ninkarrak" (NEASB 19, 1982); O. Rouault, L'Archive de Puzurum (Terqa Final Reports 1, 1984), whose Fig. 1, the plan of
// Area C in the Kashtiliashu phase, is traced here wall for wall (see terqa_areaC.js). Area C, the temple of Ninkarrak and the house of
// Puzurum across the alley from it, is as excavated, with the finds where they were found; the parts the river has destroyed, and the rest
// of the city beyond the excavations, are reconstructions, and each thing's card says which.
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
const SEED = 1700; let s0 = 48271 * 7; const rnd = () => (s0 = (s0 * 16807) % 2147483647) / 2147483647;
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
// the houses of the town: square mud bricks about 36 x 36 x 11 cm (Puzurum's house: 35 x 35 x 11-12; Haradum: 36-37 x 36-37 x 11), laid in
// courses in mud mortar under a plaster of mud and straw, smoothed by hand, worn by rain to the brick in places; 2 m square
const HOUSE_TEX = tex(512, 512, (g, w, h) => { const bc = document.createElement("canvas"); bc.width = w; bc.height = h; const b = bc.getContext("2d"), CH = 33.3, BW = 97.3;
  b.fillStyle = "#6e5a42"; b.fillRect(0, 0, w, h); for (let r = 0; r < 16; r++) { const off = r % 2 ? BW / 2 : 0; for (let x = -BW + off; x < w; x += BW) { b.fillStyle = ["#a48a66", "#9c8260", "#ac926c", "#967c5a", "#a8906a"][(rnd() * 5) | 0]; b.fillRect(x + 3, r * CH + 3, BW - 6, CH - 6); } }
  g.fillStyle = "#b8986e"; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 80; k++) { const x = rnd() * w, y = rnd() * h, r = 30 + rnd() * 90, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rnd() < 0.5 ? "rgba(210,186,148,.35)" : "rgba(150,122,88,.3)"); gr.addColorStop(1, "rgba(180,148,110,0)"); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  g.lineWidth = 1.2; for (let k = 0; k < 60; k++) { const x = rnd() * w, y = rnd() * h, r = 20 + rnd() * 50, a = rnd() * TAU; g.strokeStyle = "rgba(218,196,158,.18)"; g.beginPath(); g.arc(x, y, r, a, a + 0.8 + rnd()); g.stroke(); }
  for (let k = 0; k < 40; k++) { const x = rnd() * w, y0 = rnd() * h, L = 60 + rnd() * 260, wd = 2 + rnd() * 7, gr = g.createLinearGradient(0, y0, 0, y0 + L); gr.addColorStop(0, "rgba(120,96,70,.25)"); gr.addColorStop(1, "rgba(120,96,70,0)"); g.fillStyle = gr; g.fillRect(x, y0, wd, L); }
  for (let k = 0; k < 4; k++) { const cx = rnd() * w, cy = rnd() * h, rx = 40 + rnd() * 70, ry = 25 + rnd() * 40;
    for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { const path = () => { g.beginPath(); for (let q = 0; q <= 18; q++) { const a = q / 18 * TAU, f = 0.7 + 0.2 * Math.sin(a * 3 + k) + 0.15 * Math.sin(a * 7 + 2 * k); g.lineTo(cx + dx + Math.cos(a) * rx * f, cy + dy + Math.sin(a) * ry * f); } g.closePath(); };
      g.save(); path(); g.clip(); g.globalAlpha = 0.28; g.drawImage(bc, 0, 0); g.restore(); g.strokeStyle = "rgba(212,192,156,.12)"; g.lineWidth = 1.2; path(); g.stroke(); } }
  for (let k = 0; k < 800; k++) { g.strokeStyle = rnd() < 0.7 ? "rgba(224,200,140,.5)" : "rgba(120,96,62,.4)"; g.lineWidth = 0.8 + rnd() * 0.7; const x = rnd() * w, y = rnd() * h, a = rnd() * TAU, L = 3 + rnd() * 9; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); }
  g.strokeStyle = "rgba(96,74,50,.35)"; g.lineWidth = 0.7; for (let k = 0; k < 16; k++) { let x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); for (let q = 0; q < 6; q++) { x += (rnd() - 0.5) * 26; y += 4 + rnd() * 12; g.lineTo(x, y); } g.stroke(); } });
// river pebbles laid as a drain down the middle of a lane (Haradum)
const PEBBLE_TEX = tex(256, 256, (g, w, h) => { g.fillStyle = "#7a6a56"; g.fillRect(0, 0, w, h); for (let k = 0; k < 420; k++) { const x = rnd() * w, y = rnd() * h, r = 4 + rnd() * 9; g.fillStyle = ["#b4a890", "#9a907e", "#c2b8a2", "#8a8070", "#a89a84"][(rnd() * 5) | 0]; g.beginPath(); g.ellipse(x, y, r, r * (0.6 + rnd() * 0.4), rnd() * 3, 0, TAU); g.fill(); g.fillStyle = "rgba(255,250,235,.18)"; g.beginPath(); g.ellipse(x - r * 0.25, y - r * 0.25, r * 0.4, r * 0.3, 0, 0, TAU); g.fill(); } });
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
// The city about 1700 BC, after Buccellati, "Terqa: An Introduction to the Site" (1983) and Liggett, NEASB 19 (1982):
//  - a walled circle almost 2 km round (the reconstruction projects the circle over the part since eroded by the river): three contiguous
//    rings of mud brick on boulder footings, about 20 m thick in all (inner 5-6 m, middle 9-10 m, outer 4-6.5 m), towers, and a moat;
//    built 2900-2700 BC and still in use, repaired, in the Khana period;
//  - Area C (the temple of Ninkarrak and the house of Puzurum) in the south-east of the city, about 100 m inside the south wall (Area B);
//  - the city's ground: its own accumulated ruins, some metres above the plain (the wall today stands 6 m above a plain that is itself
//    about 8 m above the ancient one);
//  - the Euphrates to the east. Its course then is not known: the river has since eaten away the eastern part of the city (about half,
//    the excavators estimate), so it ran further east than it does today. Here it is put beyond the walls and the moat: a conjecture.
const WATER = 0;
const riverX = z => 545 + 45 * Math.sin((z + 600) / 1500) + 20 * Math.sin(z / 420), RIVER_HW = 110;
const bankW = z => riverX(z) - RIVER_HW;   // the west bank
const CITY = { cx: 0, cz: 0, r: 310 };   // the inner face of the inner ring
const RING = { inner: [310, 315.5], middle: [315.5, 325], outer: [325, 330], moat: [336, 358] };
const cityR = (x, z) => Math.hypot(x - CITY.cx, z - CITY.cz) / CITY.r;   // 1 at the inner face of the walls
const AC = { x: 188, z: 132 };   // where Area C stands in the city (the plan's origin)
const PLAIN = 2.1, TOWN = 10.4;   // the plain about 2 m above the river in spring; the town's streets about 8 m higher
function terrainH(x, z) { const n1 = fbm(x / 140, z / 140, 3), n2 = fbm(x / 900 + 7, z / 900, 3), bw = bankW(z), r = Math.hypot(x - CITY.cx, z - CITY.cz);
  let h = PLAIN + 0.6 * (n2 - 0.5) + 0.25 * (n1 - 0.5);                                                                      // the floodplain
  h += 26 * sstepN(-x, 2300, 3200) + 30 * sstepN(x, 4300, 5400) + 3 * (fbm(x / 400 + 3, z / 400, 3) - 0.5) * sstepN(Math.abs(x - 900), 2800, 3400);   // the valley's edges
  // the town on its mound: level within the walls (rising a little to the middle), the walls' foot, the moat outside
  if (r < 372) { const town = TOWN + 1.6 * Math.exp(-((r / 230) ** 2)) + 0.25 * (n1 - 0.5); h = r < 330 ? Math.max(h, lerpN(town, PLAIN + 0.8, sstepN(r, 316, 334))) : h;
    if (r > RING.moat[0] - 4 && r < RING.moat[1] + 4) h = Math.min(h, lerpN(PLAIN - 2.6, h, sstepN(Math.abs(r - (RING.moat[0] + RING.moat[1]) / 2), (RING.moat[1] - RING.moat[0]) / 2 - 5, (RING.moat[1] - RING.moat[0]) / 2 + 3))); }
  // the river between its banks
  const be = riverX(z) + RIVER_HW; if (x > bw - 30 && x < be + 30) { const dW = x - bw, dE = be - x, inn = Math.min(dW, dE);
    if (inn < 0) h = lerpN(h, Math.min(h, 1.2 + inn * 0.03), sstepN(inn, -30, 0)); else h = Math.min(h, -0.3 - 3.5 * sstepN(inn, 0, 40)); }
  for (const C of CANALS) { const d = C.d(x, z); if (d < 6) h = Math.min(h, lerpN(-0.5, h, sstepN(d, 1.4, 4.5))); else if (d < 9) h += 0.35 * (1 - sstepN(d, 6, 9)); }
  for (const [sx, sz, sr] of BARS) { const d = Math.hypot((x - sx) / 1.0, (z - sz) / 2.6); if (d < sr) h = Math.max(h, 0.35 * (1 - d / sr) + 0.15 - 0.5 * sstepN(d, sr * 0.7, sr)); }
  for (const f of EXTRA_H) { const e = f(x, z); if (e > h) h = e; }
  return h; }
// a canal: a polyline with a distance test
function line(P) { const S = []; for (let i = 1; i < P.length; i++) S.push([P[i - 1][0], P[i - 1][1], P[i][0], P[i][1]]); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  return { P, d(x, z) { if (x < x0 - 30 || x > x1 + 30 || z < z0 - 30 || z > z1 + 30) return 1e9; let best = 1e18; for (const [ax, az, bx, bz] of S) { const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, t = l2 ? clampN(((x - ax) * dx + (z - az) * dz) / l2, 0, 1) : 0, ex = ax + t * dx - x, ez = az + t * dz - z; best = Math.min(best, ex * ex + ez * ez); } return Math.sqrt(best); } }; }
// irrigation canals off the river, watering the fields of the valley (the Mari letters speak of the canals of the district of Terqa)
const CANALS = [line([[bankW(-2400) + 4, -2400], [-200, -1900], [-900, -1500], [-1500, -900], [-1900, -200], [-2000, 600]]), line([[-900, -1500], [-700, -800], [-560, -520]]),
  line([[riverX(-1800) + RIVER_HW - 4, -1800], [1100, -900], [1250, 200], [1300, 1400], [1150, 2600]]), line([[-1500, -900], [-1300, 800], [-900, 1900], [-200, 2600]])];
const BARS = [[riverX(-900) + 40, -900, 70], [riverX(700) - 20, 700, 90], [riverX(1900) + 30, 1900, 80]];
const EXTRA_H = [];
// land use, for the colour of the ground and what grows
const inCity = (x, z) => cityR(x, z) < 1.0;
function landUse(x, z) { if (inCity(x, z)) return "city"; const h = terrainH(x, z), r = Math.hypot(x - CITY.cx, z - CITY.cz);
  if (h < 0.15) return "water"; if (r < RING.outer[1] + 2) return "wall"; if (r < RING.moat[1] + 14) return "glacis";
  if (h > 9 && Math.abs(x - 900) > 2400) return "steppe"; const n = fbm(x / 260 + 4, z / 260, 3), dr = Math.min(Math.abs(x - bankW(z)), Math.abs(x - (riverX(z) + RIVER_HW)));
  if (h < 1.2) return "reeds"; if (dr < 380 + 200 * n) return n > 0.45 ? "palms" : "barley"; return n > 0.56 ? "fallow" : "barley"; }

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
  if (lu === "city") c.setRGB(0.6 + 0.04 * n1, 0.5 + 0.04 * n1, 0.38); else if (lu === "wall") c.setRGB(0.6, 0.52, 0.4); else if (lu === "glacis") { c.setRGB(0.42 + 0.05 * n2, 0.47 + 0.05 * n1, 0.27); c.lerp(_c1.setRGB(0.58, 0.5, 0.38), 0.25 * n1); }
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
  plain: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), wall: new THREE.MeshStandardMaterial({ map: WALL_TEX, vertexColors: true, roughness: 0.97 }),
  house: new THREE.MeshStandardMaterial({ map: HOUSE_TEX, vertexColors: true, roughness: 0.96 }), pebble: new THREE.MeshStandardMaterial({ map: PEBBLE_TEX, vertexColors: true, roughness: 0.9 }) };
const TEX_M = { mud: 2, brick: 3, pave: 1.4, wood: 1.5, reed: 1.5, dark: 1, plain: 1, wall: 4, house: 2, pebble: 0.8 };   // metres per texture tile
// GEOM_LAYER: "" always drawn; "N" drawn only near you, "F" its plain stand-in drawn only further off (both in 48 m squares)
let GEOM_LAYER = ""; const GEOM_LOD = [];
function geomFor(mat, x, z) { const cs = GEOM_LAYER ? 48 : 160, i = Math.floor(x / cs), j = Math.floor(z / cs), key = mat + "@" + i + "," + j + GEOM_LAYER; if (!GEOM.has(key)) GEOM.set(key, { mat, p: [], n: [], u: [], c: [], layer: GEOM_LAYER, cx: (i + 0.5) * cs, cz: (j + 0.5) * cs }); return GEOM.get(key); }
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
    g.computeBoundingSphere(); const m = new THREE.Mesh(g, MATS[G.mat]); m.castShadow = G.layer !== "F"; m.receiveShadow = true; scene.add(m); meshes.push(m); if (G.layer) { m.userData.lod = G; GEOM_LOD.push(m); } } GEOM.clear(); return meshes; }
// the town's houses in full near you, as plain blocks further off
const NEAR_R = IS_HEADSET ? 46 : 110; let geoLodT = 0;
function geoLod(force) { if (!force && (geoLodT -= 1) > 0) return; geoLodT = 12; for (const m of GEOM_LOD) { const G = m.userData.lod, near = Math.hypot(G.cx - P_.x, G.cz - P_.z) < NEAR_R + 34; m.visible = G.layer === "N" ? near : !near; } }

// ---------- the people of Terqa ----------
// Dress about 1700 BC, after the nearest pictures in time and place, the wall paintings of the palace of Mari (18th century BC; the
// "Investiture of Zimri-Lim" and the sacrifice scenes) and Old Syrian seals: men in long garments of wool, wrapped round the body and
// edged with fringe, a fringed shawl over the shoulder, a rounded cap, a beard; women in long dresses with shawls; workers in kilts. No
// pictures of people have been found at Terqa itself (a seal impression there shows the "hem of the garment" used as a seal), so all of
// this is inferred from Mari.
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
    case "man": case "elder": Object.assign(L, { robe: h(20) < 0.75, shawl: h(21) < 0.8, beard: h(10) < 0.85, longHair: h(22) < 0.6, cap: h(12) < 0.45, capC: pick([0xece4d0, 0xd8ccb0, 0x8a3a2a, 0x3a4a6a], 25), fillet: h(12) >= 0.45 && h(26) < 0.5, seal: h(23) < 0.2 }); break;
    case "worker": Object.assign(L, { cloth: pick(UNDYED.concat(BROWNS), 7), beard: h(10) < 0.6, fillet: h(12) < 0.3 }); break;
    case "woman": Object.assign(L, { shawl: h(9) < 0.6, veil: h(24) < 0.45, beads: h(11) < 0.6, fillet: h(12) < 0.3, cloth: h(7) < 0.7 ? pick(UNDYED, 7) : pick(DYED, 7) }); break;
    case "child": L.s = 0.58 + h(5) * 0.18; break;
    case "boatman": Object.assign(L, { cloth: pick(BROWNS, 7), beard: h(10) < 0.5, sandals: false }); break;
    case "scribe": Object.assign(L, { robe: true, shawl: h(21) < 0.6, beard: h(10) < 0.7, seal: true, longHair: h(22) < 0.5, cap: h(12) < 0.5 }); break;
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
    // sleeves: short, on a woman's dress
    case "sleeveL": case "sleeveR": return r === "woman"; case "cuffL": case "cuffR": return false; case "seal": return !!L.seal; case "cap": return L.cap; case "helmet": return L.helmet; case "veil": return L.veil;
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


// Area C at Terqa in the reign of Kastiliasu (about 1700 BC): walls, rooms and doorways traced from O. Rouault, Terqa Final Reports 1 (1984), Fig. 1
// (schematic plan of Area C, Kastiliasu phase); room numbers after R. Liggett, NEASB 19 (1982), Fig. 6. Metres; x east, z south; origin arbitrary.
const AREA_C = {"walls":[{"outer":[[9.007,-17.816],[8.953,-17.455],[8.664,-17.13],[8.664,-16.859],[9.152,-16.444],[10.181,-15.217],[10.217,-15.072],[8.809,-13.971],[8.628,-13.971],[8.484,-14.278],[8.321,-14.332],[7.924,-14.061],[7.888,-13.736],[7.599,-13.682],[7.545,-13.52],[7.581,-13.231],[7.816,-13.159],[8.285,-12.437],[8.628,-12.04],[8.646,-11.895],[7.852,-11.065],[6.751,-10.108],[6.697,-9.964],[6.823,-9.729],[6.787,-9.657],[6.588,-9.639],[6.318,-9.729],[6.083,-9.603],[5.866,-9.693],[5.776,-9.639],[5.722,-9.404],[5.632,-9.368],[5.469,-9.693],[5.253,-9.693],[5.162,-9.495],[5.415,-9.097],[5.397,-8.881],[4.549,-8.141],[4.332,-8.032],[4.097,-8.321],[3.177,-10.036],[3.357,-10.235],[4.26,-10.686],[4.458,-10.596],[4.747,-10.162],[4.892,-10.126],[5.307,-10.397],[5.343,-10.523],[5.054,-10.993],[5.018,-11.227],[4.765,-11.282],[4.567,-11.173],[4.477,-11.3],[4.26,-11.372],[3.863,-11.191],[3.845,-10.975],[3.755,-10.848],[3.592,-10.884],[3.592,-11.155],[3.484,-11.245],[3.321,-11.245],[3.069,-11.119],[2.942,-10.939],[2.798,-10.975],[2.726,-11.191],[2.545,-11.227],[2.437,-11.137],[2.419,-10.884],[2.581,-10.56],[2.455,-10.433],[2.256,-10.578],[1.949,-11.155],[1.805,-11.191],[1.679,-11.029],[3.574,-7.599],[4.296,-6.715],[4.404,-6.3],[5.939,-4.495],[6.011,-4.188],[6.462,-3.646],[6.643,-3.61],[6.895,-3.971],[6.877,-4.188],[6.968,-4.422],[7.184,-4.458],[7.365,-4.314],[7.401,-4.097],[7.202,-3.953],[7.094,-3.61],[7.13,-3.357],[7.292,-3.267],[7.653,-3.303],[8.249,-2.635],[8.177,-2.527],[7.96,-2.617],[7.617,-2.563],[7.563,-2.437],[7.599,-2.292],[9.567,0.108],[9.838,0.343],[10.271,1.047],[10.433,1.101],[10.65,0.921],[10.74,0.74],[10.614,0.433],[10.578,0.054],[10.632,-0.271],[10.56,-0.451],[10.56,-0.921],[10.686,-1.498],[10.542,-1.913],[10.614,-2.455],[10.505,-2.69],[10.487,-3.032],[10.325,-3.087],[10.181,-2.996],[10.144,-2.888],[10.271,-0.939],[10.181,-0.903],[9.783,-1.318],[9.567,-1.715],[8.827,-2.491],[8.466,-3.087],[8.087,-3.43],[7.888,-3.791],[7.978,-4.007],[7.924,-4.26],[7.383,-4.874],[7.076,-4.928],[6.823,-5.181],[6.534,-5.596],[6.119,-6.011],[6.011,-6.227],[5.866,-6.3],[5.451,-6.787],[5.253,-7.112],[5.379,-7.347],[5.903,-7.78],[6.173,-8.123],[6.39,-8.213],[6.643,-8.538],[6.751,-8.538],[7.112,-7.978],[7.545,-7.581],[7.762,-7.22],[8.321,-6.679],[8.412,-6.426],[8.502,-6.372],[8.466,-6.155],[7.726,-5.487],[7.671,-5.325],[7.744,-5.126],[8.141,-4.657],[8.321,-4.531],[8.466,-4.531],[9.152,-5.054],[9.242,-5.199],[9.639,-5.451],[10.018,-5.866],[10.343,-6.101],[10.361,-6.39],[10.144,-6.697],[10.217,-6.787],[10.451,-6.823],[10.487,-6.949],[10.361,-7.274],[10.668,-7.527],[10.776,-7.834],[10.722,-7.96],[10.578,-7.996],[10.379,-7.888],[10.108,-7.563],[10.054,-7.383],[10.126,-7.184],[10.108,-6.877],[10.0,-6.877],[9.765,-7.058],[9.422,-7.004],[8.736,-7.762],[8.484,-8.159],[8.069,-8.556],[7.978,-8.773],[7.545,-9.188],[7.545,-9.296],[9.404,-10.975],[10.018,-10.217],[10.253,-10.072],[10.921,-9.386],[11.227,-8.971],[11.047,-8.502],[10.812,-8.267],[10.848,-8.051],[11.065,-8.051],[12.184,-9.224],[12.04,-10.09],[11.841,-10.235],[11.679,-10.523],[11.732,-10.668],[11.284,-11.116],[11.282,-11.065],[11.408,-10.74],[11.282,-10.65],[11.065,-10.812],[10.993,-11.209],[10.668,-11.282],[10.487,-11.588],[10.181,-11.805],[9.874,-12.256],[9.567,-12.491],[11.39,-13.953],[11.528,-14.028],[12.376,-14.876],[12.515,-14.879],[12.491,-14.964],[12.202,-15.181],[12.04,-15.487],[11.769,-15.56],[11.498,-15.848],[11.48,-16.011],[11.588,-16.245],[11.552,-16.354],[11.372,-16.408],[11.209,-16.282],[11.137,-16.3],[9.585,-18.087],[9.404,-18.123]],"holes":[[[8.646,-2.166],[8.935,-1.715],[9.314,-1.318],[9.314,-0.921],[9.549,-0.903],[9.621,-0.812],[9.513,-0.668],[9.314,-0.74],[9.296,-0.884],[9.17,-0.903],[8.466,-1.751],[8.357,-1.986],[8.412,-2.256]]]},{"outer":[[-10.65,9.242],[-7.617,16.769],[-7.401,16.895],[-6.227,16.155],[-5.866,16.191],[-5.686,16.101],[-5.596,15.722],[-2.599,13.773],[-2.401,13.502],[-2.292,13.105],[0.776,11.245],[2.599,10.018],[4.17,9.061],[4.892,8.809],[5.415,8.466],[5.83,8.069],[7.545,7.058],[7.599,6.913],[7.78,6.787],[7.816,6.39],[7.31,5.632],[7.166,5.596],[5.668,6.715],[4.801,7.202],[4.224,6.264],[3.935,6.083],[3.736,6.083],[3.087,6.516],[3.051,6.661],[3.61,7.69],[3.574,7.888],[-0.036,10.072],[-0.199,10.217],[-0.271,10.505],[-0.397,10.686],[-0.614,10.704],[-0.812,10.632],[-2.942,12.076],[-3.123,12.094],[-3.845,11.913],[-4.224,12.13],[-4.314,12.365],[-4.061,12.924],[-4.061,13.123],[-6.769,14.91],[-6.931,14.838],[-8.069,12.13],[-7.996,12.022],[-6.083,10.921],[-6.011,10.83],[-6.011,10.65],[-6.245,10.181],[-6.444,10.126],[-8.249,11.191],[-8.448,11.245],[-9.116,9.711],[-9.025,9.585],[-6.318,8.231],[-6.227,8.303],[-5.65,9.513],[-5.65,9.639],[-5.812,9.892],[-5.596,10.379],[-5.451,10.487],[-5.235,10.469],[-4.928,11.065],[-4.783,11.173],[-4.332,10.993],[-4.17,10.812],[-4.043,10.126],[-4.819,8.141],[-4.693,7.996],[-4.242,7.762],[-4.152,7.545],[-4.549,6.733],[-4.783,6.625],[-5.866,7.094],[-6.011,7.076],[-6.173,6.823],[-6.336,6.787],[-7.78,7.563],[-7.888,7.545],[-8.61,4.332],[-8.791,4.17],[-9.224,4.242],[-9.386,4.35],[-9.422,4.477],[-8.7,7.996],[-8.863,8.159],[-10.469,9.007]],"holes":[]},{"outer":[[-12.365,-3.52],[-12.347,-3.339],[-12.076,-3.123],[-12.292,-2.762],[-12.166,-2.545],[-12.112,-2.22],[-11.895,-2.04],[-11.083,-0.469],[-10.903,-0.307],[-10.542,-0.469],[-10.415,-0.415],[-9.856,2.256],[-10.0,2.437],[-11.841,3.051],[-12.13,3.087],[-12.292,3.574],[-12.094,3.845],[-9.838,3.123],[-9.711,3.141],[-9.621,3.375],[-9.495,3.466],[-9.025,3.394],[-8.845,3.249],[-8.881,2.816],[-8.809,2.69],[-6.282,1.697],[-5.036,4.043],[-4.892,4.152],[-4.657,4.152],[-4.296,4.783],[-4.116,4.856],[-3.484,4.458],[-3.448,4.35],[-3.845,3.592],[-3.989,3.484],[-4.567,3.791],[-4.693,3.736],[-5.812,1.552],[-5.686,1.408],[-3.989,0.74],[-3.267,1.841],[-1.552,4.765],[-1.643,4.928],[-2.671,5.523],[-2.834,5.451],[-3.051,5.018],[-3.213,4.874],[-3.412,4.928],[-3.935,5.289],[-3.953,5.469],[-3.682,5.993],[-3.736,6.336],[-3.357,7.094],[-3.231,7.184],[-2.834,7.04],[-0.668,5.866],[1.679,4.368],[1.859,4.44],[2.509,5.668],[2.726,5.776],[3.303,5.397],[3.412,5.253],[3.484,4.946],[3.285,4.531],[3.375,4.386],[4.134,3.953],[6.588,2.292],[6.733,2.347],[7.184,3.141],[8.357,4.747],[8.357,4.928],[8.141,5.108],[8.105,5.235],[8.52,5.884],[8.845,6.011],[9.097,5.993],[9.603,5.722],[10.036,5.289],[10.036,5.108],[9.711,4.549],[9.44,4.278],[9.404,4.134],[8.863,3.357],[8.718,3.267],[8.448,2.744],[7.924,1.986],[7.671,1.751],[7.617,1.57],[7.292,1.119],[7.292,0.975],[7.581,0.722],[7.563,0.523],[7.31,0.162],[7.076,0.126],[5.379,-2.491],[4.801,-2.13],[6.173,-0.036],[6.101,0.199],[6.661,1.029],[6.606,1.227],[3.032,3.538],[2.87,3.574],[2.726,3.448],[2.419,2.834],[2.329,2.491],[0.993,0.325],[0.776,0.217],[0.325,0.487],[0.217,0.704],[1.083,2.166],[1.101,2.365],[-1.047,3.773],[-1.155,3.736],[-2.599,1.372],[-2.527,1.191],[-1.137,0.253],[-1.119,0.054],[-1.48,-0.542],[-1.661,-0.578],[-3.051,0.343],[-3.267,0.361],[-4.91,-2.31],[-4.838,-2.473],[-2.762,-3.953],[-2.635,-3.971],[-2.455,-3.791],[-2.31,-3.755],[-1.733,-4.188],[-1.733,-4.422],[-2.058,-4.946],[-2.202,-5.054],[-2.401,-5.0],[-5.884,-2.455],[-5.848,-2.202],[-4.477,-0.144],[-4.422,0.108],[-5.072,0.433],[-8.863,1.841],[-9.007,1.805],[-9.242,0.271],[-9.332,0.036],[-9.296,-0.126],[-9.422,-1.083],[-9.332,-1.209],[-5.433,-3.502],[-2.834,-5.126],[0.722,-7.599],[0.884,-7.527],[3.303,-3.935],[2.996,-3.592],[2.563,-3.375],[2.491,-3.267],[1.823,-2.87],[1.733,-2.744],[1.3,-2.527],[1.209,-2.383],[1.011,-2.329],[0.704,-2.058],[-0.036,-1.606],[-0.162,-1.643],[-1.354,-3.484],[-1.552,-3.52],[-1.841,-3.339],[-1.986,-3.177],[-1.986,-3.032],[-0.866,-1.282],[-0.866,-1.119],[-1.065,-0.957],[-1.101,-0.83],[-0.758,-0.235],[-0.65,-0.162],[-0.397,-0.199],[-0.126,0.054],[0.072,0.0],[0.433,-0.289],[0.343,-0.65],[0.397,-0.776],[3.791,-3.069],[3.899,-3.051],[4.296,-2.563],[4.495,-2.599],[5.054,-3.014],[5.036,-3.267],[1.3,-8.845],[1.047,-9.116],[0.848,-9.061],[-4.982,-4.982],[-10.668,-1.715],[-10.83,-1.787],[-11.769,-3.628],[-12.13,-3.791]],"holes":[]}],"rooms":[{"name":"T7","c":[-7.184,-0.487],"poly":[[-9.35,-0.957],[-9.116,1.101],[-8.863,1.48],[-8.574,1.606],[-8.159,1.552],[-5.144,0.415],[-4.838,0.181],[-4.729,-0.054],[-4.801,-0.578],[-5.939,-2.383],[-6.137,-2.599],[-6.426,-2.726],[-6.787,-2.69],[-9.097,-1.336]]},{"name":"T5","c":[-6.57,4.711],"poly":[[-8.682,2.762],[-8.953,3.502],[-8.953,3.827],[-8.592,4.332],[-8.087,6.697],[-7.816,7.13],[-7.31,7.256],[-6.336,6.769],[-5.939,6.931],[-5.614,6.949],[-4.783,6.606],[-4.224,6.606],[-3.917,6.372],[-3.791,5.975],[-4.061,5.036],[-4.368,4.711],[-4.513,4.422],[-5.054,4.043],[-5.993,2.202],[-6.191,1.986],[-6.48,1.859],[-6.769,1.877],[-8.303,2.491]]},{"name":"T4","c":[-7.365,9.711],"poly":[[-8.917,10.162],[-8.718,10.65],[-8.52,10.866],[-8.231,10.993],[-7.942,10.975],[-6.588,10.181],[-6.047,9.982],[-5.83,9.711],[-5.794,9.278],[-6.011,8.791],[-6.191,8.592],[-6.48,8.466],[-6.805,8.484],[-8.628,9.404],[-8.881,9.711]]},{"name":"T3","c":[-5.993,12.617],"poly":[[-7.112,14.332],[-6.733,14.603],[-6.3,14.585],[-4.567,13.466],[-4.296,13.195],[-4.206,12.852],[-4.332,12.365],[-4.206,11.859],[-4.26,11.588],[-4.477,11.318],[-4.856,11.155],[-5.199,10.776],[-5.433,10.686],[-5.794,10.722],[-7.563,11.787],[-7.816,12.04],[-7.888,12.563]]},{"name":"T5a","c":[-3.682,2.96],"poly":[[-5.289,1.282],[-5.505,1.552],[-5.542,2.022],[-4.91,3.267],[-4.477,3.538],[-3.917,3.502],[-3.448,4.278],[-3.357,4.675],[-2.834,5.199],[-2.383,5.289],[-2.058,5.144],[-1.805,4.765],[-1.841,4.296],[-3.7,1.173],[-4.007,0.939],[-4.35,0.903]]},{"name":"T9","c":[-2.87,-1.805],"poly":[[-4.657,-2.473],[-4.711,-2.184],[-4.585,-1.769],[-3.646,-0.253],[-3.249,0.108],[-2.888,0.144],[-2.617,0.036],[-1.733,-0.56],[-1.336,-0.686],[-1.065,-0.993],[-1.065,-1.534],[-1.949,-2.924],[-2.094,-3.484],[-2.437,-3.773],[-2.834,-3.809],[-3.069,-3.718],[-4.44,-2.744]]},{"name":"T2","c":[-0.794,8.249],"poly":[[-4.206,11.588],[-3.809,11.895],[-3.285,12.04],[-2.924,12.004],[-0.975,10.686],[-0.487,10.523],[-0.036,10.054],[3.303,7.978],[3.412,7.744],[3.412,7.419],[3.051,6.733],[3.014,6.137],[2.798,5.866],[2.491,5.668],[2.148,5.0],[1.913,4.729],[1.625,4.603],[1.282,4.639],[-0.668,5.884],[-3.123,7.202],[-3.682,7.166],[-4.043,7.419],[-4.17,7.708],[-4.567,8.069],[-4.657,8.412],[-4.025,10.126],[-4.079,10.56],[-4.278,11.083]]},{"name":"T10","c":[-0.722,1.751],"poly":[[-2.383,1.336],[-2.383,1.661],[-1.444,3.249],[-1.083,3.502],[-0.758,3.52],[-0.523,3.43],[0.632,2.671],[0.903,2.274],[0.866,1.841],[0.217,0.776],[0.126,0.307],[-0.343,-0.036],[-0.668,-0.054],[-0.957,0.072],[-1.191,0.325],[-2.13,0.957]]},{"name":"T8","c":[0.415,-4.585],"poly":[[-2.094,-5.433],[-2.058,-4.964],[-1.697,-4.386],[-1.625,-3.755],[-1.318,-3.466],[-0.469,-2.112],[-0.108,-1.859],[0.271,-1.859],[2.744,-3.484],[3.051,-3.917],[3.051,-4.242],[2.924,-4.513],[1.155,-7.094],[0.794,-7.347],[0.505,-7.365],[0.271,-7.274],[-1.841,-5.812]]},{"name":"T11","c":[3.52,0.181],"poly":[[0.469,-0.596],[0.542,-0.072],[1.011,0.325],[2.347,2.491],[2.491,2.942],[2.708,3.195],[2.924,3.303],[3.249,3.321],[3.52,3.213],[6.137,1.516],[6.426,1.101],[6.426,0.758],[6.083,0.199],[5.957,-0.343],[4.747,-2.238],[4.567,-2.437],[3.863,-2.834],[3.502,-2.834],[3.159,-2.653],[0.83,-1.065],[0.578,-0.83]]},{"name":"T1","c":[5.74,4.765],"poly":[[3.43,5.578],[3.682,5.957],[4.26,6.282],[4.621,6.823],[5.126,6.949],[5.65,6.679],[7.058,5.632],[7.581,5.614],[7.87,5.487],[8.141,5.09],[8.177,4.621],[6.986,2.834],[6.679,2.599],[6.3,2.563],[5.83,2.798],[3.592,4.35],[3.484,4.585]]},{"name":"B1","c":[4.35,-9.44],"poly":[[3.682,-10.361],[3.466,-10.09],[3.43,-9.657],[3.863,-8.809],[4.296,-8.394],[4.639,-8.357],[4.874,-8.448],[5.126,-8.682],[5.235,-8.917],[5.235,-9.26],[5.054,-9.874],[4.35,-10.469],[4.007,-10.505]]},{"name":"P1","c":[6.895,-6.697],"poly":[[5.523,-7.347],[5.469,-7.076],[5.56,-6.733],[6.606,-5.487],[6.931,-5.235],[7.274,-5.199],[7.509,-5.289],[8.267,-6.065],[8.321,-6.354],[8.195,-6.751],[7.509,-7.581],[6.841,-8.159],[6.48,-8.195],[6.245,-8.105]]},{"name":"P2","c":[9.44,-8.989],"poly":[[7.852,-9.386],[7.852,-9.043],[8.105,-8.556],[8.953,-7.563],[9.422,-7.274],[9.657,-7.274],[9.946,-7.401],[10.379,-7.906],[10.758,-8.195],[11.065,-8.718],[11.065,-9.043],[10.939,-9.314],[9.711,-10.542],[9.422,-10.668],[8.917,-10.542],[8.032,-9.711]]},{"name":"P3","c":[11.451,-12.554],"poly":[[9.992,-12.45],[12.064,-10.378],[12.104,-10.989],[12.104,-11.732],[12.104,-11.734],[12.141,-12.363],[12.067,-12.956],[12.067,-12.959],[12.067,-12.962],[12.067,-12.965],[12.068,-12.968],[12.069,-12.971],[12.254,-13.451],[12.346,-14.209],[12.365,-14.671],[12.352,-14.81]]}],"doors":[[[-12.184,-2.365],[-12.184,-2.545],[-12.31,-2.762],[-12.112,-3.051],[-12.112,-3.177],[-12.365,-3.339],[-12.383,-3.61],[-12.635,-3.592],[-12.635,-2.455]],[[-9.404,3.484],[-9.296,3.827],[-9.296,4.224],[-8.863,4.152],[-8.971,3.827],[-8.971,3.412]],[[-6.516,-2.744],[-5.884,-2.473],[-2.401,-5.018],[-2.112,-5.072],[-2.112,-5.542],[-2.256,-5.523],[-4.603,-3.989],[-6.498,-2.87]],[[-6.227,10.09],[-5.975,10.74],[-5.668,10.668],[-5.144,10.74],[-5.235,10.487],[-5.451,10.505],[-5.614,10.379],[-5.83,9.892]],[[-4.513,6.661],[-4.17,7.437],[-4.061,7.437],[-3.736,7.166],[-3.412,7.13],[-3.755,6.3],[-3.863,6.3],[-4.224,6.625]],[[-3.989,5.199],[-3.863,5.199],[-3.321,4.874],[-3.43,4.531],[-3.556,4.531],[-4.097,4.856]],[[-2.238,-3.773],[-2.004,-3.303],[-1.552,-3.538],[-1.715,-4.079],[-1.859,-4.061]],[[-1.426,-0.632],[-1.426,-0.487],[-1.101,0.09],[-0.686,-0.054],[-1.101,-0.776]],[[0.018,0.036],[0.199,0.469],[0.343,0.469],[0.704,0.235],[0.487,-0.181]],[[1.769,-8.249],[2.166,-7.527],[4.152,-4.621],[4.278,-4.639],[4.314,-4.892],[4.549,-5.181],[4.838,-5.307],[5.144,-5.307],[5.144,-5.415],[4.386,-6.3],[4.278,-6.715],[3.556,-7.599],[2.834,-8.899],[2.726,-8.899],[2.653,-8.574],[2.401,-8.321],[2.166,-8.231]],[[2.816,5.74],[2.816,5.866],[3.032,6.137],[3.069,6.39],[3.213,6.39],[3.7,6.083],[3.7,5.975],[3.448,5.686],[3.394,5.415]],[[4.513,-2.491],[4.783,-2.202],[4.892,-2.202],[5.271,-2.437],[5.289,-2.563],[5.09,-2.924],[4.982,-2.924],[4.531,-2.617]],[[4.946,-10.144],[5.126,-9.711],[5.469,-9.711],[5.596,-9.404],[5.704,-9.404],[5.758,-9.747],[5.451,-9.982],[5.343,-10.325]],[[7.076,-3.502],[7.184,-3.953],[7.383,-4.097],[7.347,-4.314],[7.22,-4.422],[6.968,-4.404],[6.913,-3.971],[6.787,-3.863],[6.769,-3.592]],[[6.931,-5.199],[7.076,-4.946],[7.31,-4.928],[7.527,-4.765],[7.96,-4.206],[8.069,-4.206],[8.267,-4.44],[8.267,-4.549],[7.726,-5.126],[7.671,-5.307],[7.274,-5.181]],[[7.509,2.329],[7.383,2.798],[7.762,3.375],[7.942,3.412],[8.014,3.249],[7.924,2.942],[7.96,2.653],[7.653,2.347]],[[7.419,5.632],[7.78,6.264],[7.906,6.264],[8.141,6.029],[8.448,5.939],[8.141,5.361],[8.014,5.361],[7.708,5.596]],[[7.437,-3.249],[7.617,-2.617],[8.213,-2.563],[8.213,-2.69],[7.96,-2.888],[7.653,-3.285]],[[8.412,-2.238],[8.394,-1.931],[8.484,-1.751],[9.188,-0.903],[9.314,-0.884],[9.332,-0.74],[9.513,-0.686],[9.585,-0.866],[9.296,-0.921],[9.296,-1.318],[8.917,-1.715],[8.628,-2.166]],[[9.224,-2.166],[9.224,-2.04],[9.585,-1.715],[9.801,-1.318],[10.144,-0.939],[10.253,-0.939],[10.181,-2.473],[10.054,-2.473],[9.657,-2.166]],[[10.65,-11.48],[10.668,-11.3],[11.011,-11.209],[11.083,-10.812],[11.372,-10.686],[11.372,-10.884],[11.264,-11.065],[11.264,-11.516]],[[11.787,-13.069],[11.895,-13.069],[11.859,-14.152],[11.661,-14.116],[11.101,-13.682],[11.101,-13.574],[11.534,-13.448]]]};
// ---------- small things, many times over: instanced by kind ----------
const KIT = {};
// the small things of the town's houses (jars, ovens, ladders, pole ends...) are drawn in 48 m squares, only as near as the houses' detail
const KIT_FAR = /^(pop|wil|tam|pile|b:horse)/, KIT_TOWN = new Set(["jar", "sjar", "oven", "ovenfire", "polend", "ladder", "socket", "ash", "quern", "rubber"]); let KIT_TOWN_ON = false;
function put(key, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0) { const town = KIT_TOWN_ON && KIT_TOWN.has(key), cs = town ? 48 : 140; if (!KIT_FAR.test(key)) key += (town ? "#" : "@") + Math.floor(x / cs) + "," + Math.floor(z / cs); if (!KIT[key]) KIT[key] = { geo, mat, list: [], near: !KIT_FAR.test(key), town, cx: (Math.floor(x / cs) + 0.5) * cs, cz: (Math.floor(z / cs) + 0.5) * cs }; KIT[key].list.push([x, y, z, sx, sy, sz, ry, rx, rz]); }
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
const KM = { pot: M(0xd8cca8, { roughness: 0.9 }), potRed: M(0xd0c09c, { roughness: 0.9 }),   // Khana pottery: pale yellow to white
  clay: M(0x8a7254, { roughness: 1 }), seal: M(0x9a7a58, { roughness: 1 }), bitumen: M(0x1e1812, { roughness: 0.4 }), wood: new THREE.MeshStandardMaterial({ map: WOOD_TEX, roughness: 0.85 }),
  reed: new THREE.MeshStandardMaterial({ map: REEDMAT_TEX, roughness: 0.95, side: THREE.DoubleSide }), straw: M(0xc8b07a), cloth: M(0xd8ccb0, { side: THREE.DoubleSide }), stone: M(0x8a8478, { roughness: 0.9 }), tablet: M(0xa08462, { roughness: 0.95 }), basket: M(0xb09060, { roughness: 1 }),
  bronze: M(0xa8803a, { metalness: 0.75, roughness: 0.35 }), dark: M(0x1a140e, { roughness: 1 }), ash: M(0x4a4440, { roughness: 1 }), fire: new THREE.MeshBasicMaterial({ color: 0xff8a3a }) };
const jar = (x, z, s = 1, y) => put("jar", JAR_G, KM.pot, x, y ?? standH(x, z, 99), z, s, s, s, hash(x | 0, z | 0) * 6);
const sjar = (x, z, s = 1, y) => put("sjar", SJAR_G, KM.potRed, x, y ?? standH(x, z, 99), z, s, s, s, hash(x | 0, z | 0) * 6);
const oven = (x, z, y) => { const gy = y ?? standH(x, z, 99); put("oven", OVEN_G, KM.clay, x, gy, z); put("ovenfire", CYL_G, KM.fire, x, gy + 0.05, z, 0.25, 0.04, 0.25); };


// ---------- the walls: three rings of mud brick, one against the next, about 20 m thick in all ----------
// After Buccellati 1983 (Fig. 4) and "The First Eight Seasons": inner ring 5-6 m wide on a glacis of limestone boulders, middle ring 9-10 m
// with a girdle of boulders, outer ring 4-6.5 m; towers projecting from the inner and the outer rings; a wide moat. Built 2900-2700 BC and
// still in use, repaired, about 1700 BC. Their height then is not known (they stand some 6 m today); the heights here are a reconstruction,
// as are the towers' spacing and the parapet. No gate has been found; a small stone-built sally port was (Area D, on the west).
const GATE = { a: Math.PI * 0.4, w: 4.2 }, SALLY = { a: Math.PI, w: 1.1 };   // the gate is conjectural: where the excavators expected one, between Areas A and B
const angDist = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const inGap = (a, r, G) => angDist(a, G.a) * r < G.w / 2;
function wb(mat, cx, cz, ry, along, across, hl, ha, y0, y1, o = {}) { const th = -ry, x = cx + Math.cos(th) * along - Math.sin(th) * across, z = cz + Math.sin(th) * along + Math.cos(th) * across; addBox(mat, x - hl, x + hl, y0, y1, z - ha, z + ha, { ...o, ry }); }
{ const RR = seeded(4321), tops = { inner: TOWN + 6.5, middle: TOWN + 4.8, outer: TOWN + 2.8 }, n = Math.ceil(TAU * 330 / 4);
  for (let i = 0; i < n; i++) { const a0 = i / n * TAU, a1 = (i + 1) / n * TAU, am = (a0 + a1) / 2, ry = -(am + Math.PI / 2), col = 0xffffff - (((RR() * 12) | 0) * 0x010101) - (RR() < 0.12 ? 0x0a0806 : 0);
    for (const k of ["inner", "middle", "outer"]) { const [r0, r1] = RING[k], rm = (r0 + r1) / 2; if (inGap(am, rm, GATE) || inGap(am, rm, SALLY)) continue; const L = TAU * rm / n + 0.12, cx = Math.cos(am) * rm, cz = Math.sin(am) * rm;
      wb("wall", cx, cz, ry, 0, 0, L / 2, (r1 - r0) / 2 + 0.02, PLAIN - 1.5, tops[k] * (0.985 + RR() * 0.03), { col, solid: false, footShade: true }); }
    // the boulder footings, showing at the outer foot of the outer ring above the moat
    const rb = RING.outer[1] + 0.4; if (!inGap(am, rb, GATE)) for (let q = 0; q < 3; q++) { const aa = a0 + (q + RR()) / 3 * (a1 - a0); put("boulder", SPHERE_G, KM.stone, Math.cos(aa) * rb, PLAIN + 0.2 + RR() * 0.3, Math.sin(aa) * rb, 0.55 + RR() * 0.3, 0.4 + RR() * 0.2, 0.55 + RR() * 0.3, RR() * 6); }
    // towers: outward from the outer ring every 30 m, inward from the inner ring every 40 m
    const per = TAU * 330 / n * i; if (per % 30 < TAU * 330 / n && !inGap(am, 332, GATE) && !inGap(am, 332, SALLY)) wb("wall", Math.cos(am) * 333, Math.sin(am) * 333, ry, 0, 0, 3.2, 3.2, PLAIN - 1.5, tops.outer + 1.6, { col, solid: false, footShade: true });
    if (per % 40 < TAU * 330 / n && !inGap(am, 307, GATE) && !inGap(am, 307, SALLY)) wb("wall", Math.cos(am) * 307.5, Math.sin(am) * 307.5, ry, 0, 0, 3, 2.6, TOWN - 1, tops.inner + 1.4, { col, solid: false }); }
  // the gate (conjectural): a passage through all three rings, a tower each side, a timber lintel
  for (const s of [-1, 1]) { const a = GATE.a + s * (GATE.w / 2 + 3.2) / 320, ry = -(a + Math.PI / 2); wb("wall", Math.cos(a) * 320, Math.sin(a) * 320, ry, 0, 0, 3.2, 11.5, PLAIN - 1.5, tops.inner + 1.6, { solid: false, footShade: true, col: 0xf2e8d8 }); }
  { const a = GATE.a, ry = -(a + Math.PI / 2); wb("wood", Math.cos(a) * 310.5, Math.sin(a) * 310.5, ry, 0, 0, GATE.w / 2 + 0.4, 0.5, TOWN + 3.6, TOWN + 4.0, { solid: false }); wb("wall", Math.cos(a) * 310.5, Math.sin(a) * 310.5, ry, 0, 0, GATE.w / 2 + 0.4, 0.5, TOWN + 4.0, tops.inner, { solid: false }); }
  // the sally port (Area D): a narrow passage lined with stone, under a great stone lintel at its inner end
  { const a = SALLY.a, ry = -(a + Math.PI / 2); for (const s of [-1, 1]) wb("plain", Math.cos(a) * 313, Math.sin(a) * 313, ry, s * 0.75, 0, 0.2, 3.6, TOWN - 0.5, TOWN + 1.9, { col: 0xb8b0a0, solid: false });
    wb("plain", Math.cos(a) * 310.3, Math.sin(a) * 310.3, ry, 0, 0, 1.15, 0.45, TOWN + 1.9, TOWN + 2.45, { col: 0xc4bcac, solid: false }); wb("wall", Math.cos(a) * 310.3, Math.sin(a) * 310.3, ry, 0, 0, 1.15, 0.45, TOWN + 2.45, tops.inner, { solid: false }); } }
// a ramp of earth from the gate down across the moat (a causeway): conjectural like the gate
EXTRA_H.push((x, z) => { const r = Math.hypot(x, z), a = Math.atan2(z, x); if (r < 310 || r > 372 || angDist(a, GATE.a) * r > 3.2) return -1e9; return lerpN(TOWN, PLAIN + 0.4, sstepN(r, 312, 370)); });
function wallBlocks(x, z) { const r = Math.hypot(x, z); if (r < RING.inner[0] - 0.2 || r > RING.outer[1] + 0.2) return false; const a = Math.atan2(z, x); return !(inGap(a, r, GATE) || inGap(a, r, SALLY)); }

// ---------- Area C: the temple of Ninkarrak and the house of Puzurum, as excavated ----------
// The walls, rooms and doorways are traced from the plan of Area C in the reign of Kashtiliashu (Rouault 1984, Fig. 1), placed at AC.
const AC_FY = TOWN + 0.4;   // the floors and the alley, built up level
EXTRA_H.push((x, z) => (x > AC.x - 16 && x < AC.x + 30 && z > AC.z - 24 && z < AC.z + 40) ? AC_FY - 0.02 : -1e9);
const acW = ([x, z]) => [AC.x + x, AC.z + z];
// a polygon wall (or roof, or lintel) as an extruded prism, merged into one geometry per material
const PRISMS = {};
function prism(mat, outer, holes, y0, y1, tint = 0xffffff) { const sh = new THREE.Shape(outer.map(([x, z]) => new THREE.Vector2(AC.x + x, -(AC.z + z)))); for (const h of holes || []) sh.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(AC.x + x, -(AC.z + z)))));
  const g = new THREE.ExtrudeGeometry(sh, { depth: y1 - y0, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y0, 0); const tm = TEX_M[mat] || 2, uv = g.attributes.uv, p = g.attributes.position, nr = g.attributes.normal, c = new THREE.Color(tint), col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const ny = Math.abs(nr.getY(i)), nx = Math.abs(nr.getX(i)); uv.setXY(i, ny > 0.5 ? p.getX(i) / tm : (nx > 0.7 ? p.getZ(i) : p.getX(i) + p.getZ(i) * 0.3) / tm, ny > 0.5 ? p.getZ(i) / tm : p.getY(i) / tm); const foot = 1 - 0.16 * (1 - clampN((p.getY(i) - y0) / 1.2, 0, 1)); col[i * 3] = c.r * foot; col[i * 3 + 1] = c.g * foot; col[i * 3 + 2] = c.b * foot; }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3)); (PRISMS[mat] = PRISMS[mat] || []).push(g); return g; }
function buildPrisms() { for (const k in PRISMS) { const gs = PRISMS[k], out = new THREE.BufferGeometry(); for (const a of ["position", "normal", "uv", "color"]) out.setAttribute(a, new THREE.Float32BufferAttribute(gs.flatMap(g => [...(g.index ? g.toNonIndexed() : g).attributes[a].array]), a === "uv" ? 2 : 3));
    const m = new THREE.Mesh(out, MATS[k]); m.castShadow = m.receiveShadow = true; scene.add(m); } }
// fine collision for Area C: 10 cm cells, filled from the wall polygons (the coarse map's half-metre cells would close the doorways)
const ACG = { x0: AC.x - 16, z0: AC.z - 24, c: 0.1, w: 460, h: 640 }; ACG.top = new Float32Array(ACG.w * ACG.h);
function acFill(poly, holes, top) { const P = poly.map(acW), Hs = (holes || []).map(h => h.map(acW)), inside = (x, z, Q) => { let c = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const [xi, zi] = Q[i], [xj, zj] = Q[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  for (let j = Math.max(0, Math.floor((z0 - ACG.z0) / ACG.c)); j <= Math.min(ACG.h - 1, Math.ceil((z1 - ACG.z0) / ACG.c)); j++) for (let i = Math.max(0, Math.floor((x0 - ACG.x0) / ACG.c)); i <= Math.min(ACG.w - 1, Math.ceil((x1 - ACG.x0) / ACG.c)); i++) {
    const x = ACG.x0 + (i + 0.5) * ACG.c, z = ACG.z0 + (j + 0.5) * ACG.c; if (inside(x, z, P) && !Hs.some(H => inside(x, z, H))) ACG.top[j * ACG.w + i] = Math.max(ACG.top[j * ACG.w + i], top); } }
const acTop = (x, z) => { const i = Math.floor((x - ACG.x0) / ACG.c), j = Math.floor((z - ACG.z0) / ACG.c); return i < 0 || j < 0 || i >= ACG.w || j >= ACG.h ? 0 : ACG.top[j * ACG.w + i]; };
// which walls are the temple's, which the houses': by where they stand (the houses lie east of the alley)
const AC_ROOM = Object.fromEntries(AREA_C.rooms.map(r => [r.name, r]));
const TEMPLE_H = 5.2, HOUSE_H = 3.3;   // reconstructed heights: the walls stand some 2 m today
const roomOf = n => AC_ROOM[n];
{ for (const w of AREA_C.walls) { const cx = w.outer.reduce((s, p) => s + p[0], 0) / w.outer.length, isTemple = w.outer.length > 150 || cx < 3; const H = isTemple ? TEMPLE_H : HOUSE_H;
    prism("mud", w.outer, w.holes, AC_FY - 0.6, AC_FY + H + (isTemple ? 0.5 : 0.45), isTemple ? 0xfaf4ea : 0xf2e8d8); acFill(w.outer, w.holes, AC_FY + H + 0.5); }
  // over every doorway a lintel of wood and the wall above it
  for (const d of AREA_C.doors) { const cx = d.reduce((s, p) => s + p[0], 0) / d.length, isT = cx < 3, H = isT ? TEMPLE_H : HOUSE_H; prism("wood", d, null, AC_FY + 2.05, AC_FY + 2.2); prism("mud", d, null, AC_FY + 2.2, AC_FY + H + 0.45, isT ? 0xfaf4ea : 0xf2e8d8); } }
// roofs: poles, matting and packed earth over each room; the temple's courtyard (T2) and Puzurum's courtyard open to the sky
const grow = (poly, k) => { const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cz = poly.reduce((s, p) => s + p[1], 0) / poly.length; return poly.map(([x, z]) => { const dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz) || 1; return [x + dx / l * k, z + dz / l * k]; }); };
for (const r of AREA_C.rooms) { if (r.name === "T2") continue; const H = r.name[0] === "T" ? TEMPLE_H : HOUSE_H; prism("mud", grow(r.poly, 0.75), null, AC_FY + H - 0.05, AC_FY + H + 0.3, 0xe8dcc8); }

// ---------- the parts the river has destroyed, and what stood round Area C: reconstructions ----------
// Puzurum's house: "part of the house, perhaps half, was actually lost to river erosion" (Buccellati 1983). Its courtyard (STCA 4) is
// completed here to the east, with two rooms beyond it and the street door on the east (the house had no door onto the alley).
// A box in Area C's own frame, turned to the house's walls (they run with the alley), drawn and made solid in the fine collision map.
const HU = [-0.47, -0.88], HV = [0.88, -0.47];   // along the alley (north-north-west), and across it (east-north-east), from the plan
function hbox(cu, cv, hu, hv, y0, y1, o = {}) { const c = [AREA_LOST.o[0] + HU[0] * cu + HV[0] * cv, AREA_LOST.o[1] + HU[1] * cu + HV[1] * cv], ry = Math.atan2(HU[1], HU[0]) * -1;
  const corners = [[-hu, -hv], [hu, -hv], [hu, hv], [-hu, hv]].map(([a, b]) => [c[0] + HU[0] * a + HV[0] * b, c[1] + HU[1] * a + HV[1] * b]);
  addBox(o.mat || "mud", AC.x + c[0] - hu, AC.x + c[0] + hu, y0, y1, AC.z + c[1] - hv, AC.z + c[1] + hv, { ...o, ry, solid: false }); if (o.solid !== false) acFill(corners, null, y1); }
const AREA_LOST = { o: [12.6, -6.2] };   // the middle of the lost east part of Puzurum's house (local metres), beyond the cliff's line
// Puzurum's house: "part of the house, perhaps half, was actually lost to river erosion" (Buccellati 1983). Here the courtyard (STCA 4)
// runs on east of the cliff's line, with a range of two rooms beyond it and the street door in the east wall (the house had no door
// onto the alley). The rooms that survive are as excavated; this part is a reconstruction.
const LOST = (() => { const H = HOUSE_H + 0.45, t = 0.38, col = { col: 0xf2e8d8, footShade: true };
  hbox(-5.75, 3.3, 0.85, t, AC_FY - 0.6, AC_FY + H, col); hbox(1.45, 3.3, 5.15, t, AC_FY - 0.6, AC_FY + H, col); hbox(-4.3, 3.3, 0.6, t, AC_FY + 2.1, AC_FY + H, { ...col, solid: false });   // the east wall, the street door in it
  hbox(6.6, 0, t, 3.3, AC_FY - 0.6, AC_FY + H, col); hbox(-6.6, 0, t, 3.3, AC_FY - 0.6, AC_FY + H, col);   // the north and south walls
  hbox(-3.4, 0.2, 3.2, t, AC_FY - 0.6, AC_FY + H, col); hbox(4.2, 0.2, 2.4, t, AC_FY - 0.6, AC_FY + H, col);   // the courtyard's east side, a doorway into the rooms
  hbox(1.0, 1.8, t, 1.5, AC_FY - 0.6, AC_FY + H, col);                                             // between the two rooms
  hbox(2.4, 1.75, 4.2, 1.55, AC_FY + HOUSE_H, AC_FY + HOUSE_H + 0.3, { col: 0xe8dcc8, solid: false });     // the roof over the rooms
  const court = [AREA_LOST.o[0] + HU[0] * -2 + HV[0] * -1.5, AREA_LOST.o[1] + HU[1] * -2 + HV[1] * -1.5];
  return { court }; })();
// the plaza south of the temple, onto which its entry opened; a stone trough draining west (Liggett 1982); across it, a public building
// excavated in part, which held a ceremonial double axe and a bronze scimitar inscribed with the goddess's name: its plan here is conjectural
const PLAZA = { x0: AC.x - 12, x1: AC.x + 22, z0: AC.z + 15, z1: AC.z + 34 };
{ const tx = AC.x + 3, tz = AC.z + 24; addBox("plain", tx - 4, tx + 4, AC_FY - 0.3, AC_FY + 0.35, tz - 0.6, tz + 0.6, { col: 0xa89c88, solid: false }); addBox("plain", tx - 3.8, tx + 3.8, AC_FY + 0.2, AC_FY + 0.36, tz - 0.42, tz + 0.42, { col: 0x5a6a62, solid: false });
  addBox("plain", tx - 18, tx - 4, AC_FY - 0.3, AC_FY + 0.06, tz - 0.25, tz + 0.25, { col: 0x8a8070, solid: false });   // the drain, running west
  const bx0 = AC.x - 6, bz0 = AC.z + 34, W = 18, D = 12, t = 1.1, H = 4.4, col = 0xf2e8d8, b = (a0, a1, c0, c1) => addBox("mud", a0, a1, AC_FY - 0.6, AC_FY + H, c0, c1, { col, footShade: true });
  b(bx0, bx0 + W / 2 - 1, bz0, bz0 + t); b(bx0 + W / 2 + 1, bx0 + W, bz0, bz0 + t); addBox("mud", bx0 + W / 2 - 1, bx0 + W / 2 + 1, AC_FY + 2.3, AC_FY + H, bz0, bz0 + t, { solid: false, col }); b(bx0, bx0 + W, bz0 + D - t, bz0 + D); b(bx0, bx0 + t, bz0, bz0 + D); b(bx0 + W - t, bx0 + W, bz0, bz0 + D);
  addBox("mud", bx0, bx0 + W, AC_FY + H, AC_FY + H + 0.35, bz0, bz0 + D, { solid: false, col: 0xe8dcc8 }); }

// ---------- the rest of the town: a reconstruction, on the pattern of Haradum ----------
// Terqa's plan beyond the excavations is not known: the modern town of Ashara covers most of the mound. The town here follows the one
// Old Babylonian town of the Middle Euphrates dug almost whole, Haradum, 90 km downstream, a town of the 18th-17th centuries BC under the
// kings of Babylon and then of Hana (Kepinski-Lecomte, Haradum I, 1992): blocks of houses built wall to wall, two rows deep, between a
// main street about 2 m wide and lanes of 1-2 m, some of them dead ends; houses of 35 to 240 m2 (most 60-110), rooms on two or three sides
// of a central space, entered through a vestibule from the one street door; walls of square mud bricks 1.5-2 bricks thick, plastered with
// mud and straw; flat roofs reached by ladders (one stair was found); in the courts, bread ovens (tannurs) 70-80 cm across, hearths edged
// with bricks set on edge, low benches, jars sunk in the floor; waste water let out into the lanes, which had drains of river pebbles.
// Terqa was a capital, far older and bigger, which grew rather than being laid out: so the blocks here are irregular, cut across by older
// streets (the street in from the conjectural south gate, one from the plaza of Area C, and one round inside the walls), thick with houses
// near the temple and thinning to the west among walled gardens and pens. All of it is a reconstruction.
const STREETS = [[[Math.cos(GATE.a) * 300, Math.sin(GATE.a) * 300], [Math.cos(GATE.a) * 160, Math.sin(GATE.a) * 160], [-20, 30], [-60, -40]], [[AC.x + 4, AC.z + 26], [AC.x - 30, AC.z + 30], [Math.cos(GATE.a) * 230 + 20, Math.sin(GATE.a) * 230]],
  [[AC.x + 6, AC.z - 30], [AC.x - 20, AC.z - 60], [40, -60], [-60, -40]], Array.from({ length: 73 }, (_, k) => [Math.cos(k / 72 * TAU) * 300, Math.sin(k / 72 * TAU) * 300])].map(line);
const STREET_HW = [1.6, 1.4, 1.4, 1.3];   // half-widths: the street from the gate about 3 m, the others 2.6-2.8 m (Tell Harmal's main street: 3-4 m)
const RESERVED = [], GARDENS = [], PALMS_AT = [], PENS = [], DRAINS = [];
const reserve = (x0, x1, z0, z1) => RESERVED.push([x0, x1, z0, z1]);
const reserved = (x0, x1, z0, z1, m = 1) => RESERVED.some(([a0, a1, b0, b1]) => x1 + m > a0 && x0 - m < a1 && z1 + m > b0 && z0 - m < b1);
reserve(AC.x - 16, AC.x + 30, AC.z - 24, AC.z + 50);   // Area C, its plaza, the building across it
const onStreet = (x0, x1, z0, z1) => { for (let k = 0; k < STREETS.length; k++) { const S = STREETS[k], m = STREET_HW[k] + 0.4, nx = Math.max(1, Math.ceil((x1 - x0) / 1.4)), nz = Math.max(1, Math.ceil((z1 - z0) / 1.4));
  for (let q = 0; q <= nx; q++) { const x = x0 + (x1 - x0) * q / nx; if (S.d(x, z0) < m || S.d(x, z1) < m) return true; } for (let q = 0; q <= nz; q++) { const z = z0 + (z1 - z0) * q / nz; if (S.d(x0, z) < m || S.d(x1, z) < m) return true; } } return false; };
const HOUSES = [], HGRID = new Map();
const houseAt = (x, z) => { const L = HGRID.get(sgKey(Math.floor(x / 20), Math.floor(z / 20))); if (L) for (const H of L) if (x > H.x0 && x < H.x1 && z > H.z0 && z < H.z1) return H; return null; };

// ---------- a house ----------
// x0..x1, z0..z1: the plot, wall to wall with its neighbours; front: the side on the lane ("N", "S", "E", "W"); lanes: which other sides
// are on a lane (their walls a full 70 cm; walls shared with a neighbour are half of a party wall, 35 cm, so two make 70 cm)
function addHouse(x0, z0, x1, z1, front, lanes, R) {
  KIT_TOWN_ON = true;
  const alongX = front === "N" || front === "S", W = alongX ? x1 - x0 : z1 - z0, D = alongX ? z1 - z0 : x1 - x0;
  // local frame: u along the street front (0..W), v from the front wall in (0..D)
  const P = (u0, u1, v0, v1) => front === "N" ? [x0 + u0, x0 + u1, z0 + v0, z0 + v1] : front === "S" ? [x0 + u0, x0 + u1, z1 - v1, z1 - v0] : front === "W" ? [x0 + v0, x0 + v1, z0 + u0, z0 + u1] : [x1 - v1, x1 - v0, z0 + u0, z0 + u1];
  const W2 = (u, v) => { const [a, , c] = P(u, u, v, v); return [a, c]; };
  let fy = -1e9, gmin = 1e9; for (let x = x0; x <= x1; x += 2) for (let z = z0; z <= z1; z += 2) { const h = terrainH(x, z); fy = Math.max(fy, h); gmin = Math.min(gmin, h); } fy += 0.15;   // floors a little above the lane
  const Hh = 2.6 + R() * 0.35, top = fy + Hh + 0.3, col = 0xffffff - ((R() * 14) | 0) * 0x010101, tF = 0.7, tB = lanes.back ? 0.7 : 0.35, tL = lanes.left ? 0.7 : 0.35, tR = lanes.right ? 0.7 : 0.35, TI = 0.42;
  const box = (mat, u0, u1, v0, v1, y0, y1, o = {}) => { const [a, b, c, d] = P(Math.min(u0, u1), Math.max(u0, u1), Math.min(v0, v1), Math.max(v0, v1)); addBox(mat, a, b, y0, y1, c, d, { col, ...o }); };
  const wallU = (v0, v1, u0, u1, doors, y1 = fy + Hh, outer = false) => { let u = u0; for (const [d0, d1] of doors.slice().sort((p, q) => p[0] - q[0])) { if (d0 - u > 0.02) box("house", u, d0, v0, v1, fy, y1, { footShade: outer, noBottom: true }); box("house", d0, d1, v0, v1, fy + 1.95, y1, { solid: false, noBottom: true }); box("wood", d0 - 0.05, d1 + 0.05, v0 - 0.03, v1 + 0.03, fy + 1.88, fy + 1.98, { solid: false, col: 0xffffff }); u = d1; } if (u1 - u > 0.02) box("house", u, u1, v0, v1, fy, y1, { footShade: outer, noBottom: true }); };
  const wallV = (u0, u1, v0, v1, doors, y1 = fy + Hh, outer = false) => { let v = v0; for (const [d0, d1] of doors.slice().sort((p, q) => p[0] - q[0])) { if (d0 - v > 0.02) box("house", u0, u1, v, d0, fy, y1, { footShade: outer, noBottom: true }); box("house", u0, u1, d0, d1, fy + 1.95, y1, { solid: false, noBottom: true }); box("wood", u0 - 0.03, u1 + 0.03, d0 - 0.05, d1 + 0.05, fy + 1.88, fy + 1.98, { solid: false, col: 0xffffff }); v = d1; } if (v1 - v > 0.02) box("house", u0, u1, v, v1, fy, y1, { footShade: outer, noBottom: true }); };
  const H = { x0, z0, x1, z1, w: x1 - x0, d: z1 - z0, fy, H: Hh, door: front, col, court: false };
  // the floor: beaten earth, built up level
  GEOM_LAYER = "N"; box("mud", 0, W, 0, D, gmin - 0.4, fy, { solid: false }); { const [a, b, c, d] = P(0, W, 0, D); addSurf(a, b, c, d, fy); }
  const left = R() < 0.5, sd0 = left ? tL + 0.2 : W - tR - 1.15, sd1 = sd0 + 0.95;   // the street door, in a corner of the front
  const roofs = []; let court = null, store = null;
  if (W * D < 46) {   // a small house of two rooms, one behind the other (Haradum: 33-36 m2; houses, shops, stores or pens)
    const vm = D * (0.45 + R() * 0.1), dd = left ? [W - tR - 1.2, W - tR - 0.35] : [tL + 0.35, tL + 1.2];
    wallU(vm - TI / 2, vm + TI / 2, tL, W - tR, [dd]); roofs.push([0, W, 0, D]); store = [tL + 0.4, W - tR - 0.4, vm + 0.6, D - tB - 0.4];
  } else {
    // the court in the middle; rooms across the front (with the vestibule), across the back if the house is deep, down one or both sides if wide
    const back = D >= 10.5, nS = W >= 12.5 ? 2 : W >= 9.5 ? 1 : 0, sL = nS === 2 || (nS === 1 && R() < 0.5), sR = nS === 2 || (nS === 1 && !sL);
    const rbF = clampN(D * 0.3, 2.6, 3.6), rbB = back ? clampN(D * 0.27, 2.5, 3.6) : 0, sbw = clampN(W * 0.22, 2.3, 3.3);
    const cu0 = tL + (sL ? sbw + TI : 0), cu1 = W - tR - (sR ? sbw + TI : 0), cv0 = tF + rbF + TI, cv1 = D - tB - (back ? rbB + TI : 0);
    court = [cu0, cu1, cv0, cv1]; H.court = cv1 - cv0 > 2 && cu1 - cu0 > 2;
    // the vestibule: the street door in one corner, the door to the court at its far end, so no one sees in from the street
    const vEnd = left ? cu0 + 1.7 : cu1 - 1.7, vd = left ? [vEnd - 1.15, vEnd - 0.3] : [vEnd + 0.3, vEnd + 1.15];
    const roomsAlong = (a, b) => { const out = []; let n = Math.max(1, Math.round((b - a) / (2.8 + R() * 1.0))), L = (b - a - (n - 1) * 0.36) / n; for (let k = 0; k < n; k++) out.push([a + k * (L + 0.36), a + k * (L + 0.36) + L]); return out; };
    // the front rooms (after the vestibule), the back rooms, the side rooms; each opens on the court by a door at one end of it
    const fr = left ? roomsAlong(vEnd + 0.36, W - tR) : roomsAlong(tL, vEnd - 0.36), br = back ? roomsAlong(tL, W - tR) : [], sl = sL ? roomsAlong(cv0, cv1) : [], sr = sR ? roomsAlong(cv0, cv1) : [];
    const courtDoor = ([a, b], lo, hi) => { const a2 = Math.max(a, lo + 0.1), b2 = Math.min(b, hi - 0.1); if (b2 - a2 < 1.0) return null; return R() < 0.5 ? [a2 + 0.15, a2 + 1.0] : [b2 - 1.0, b2 - 0.15]; };
    const dF = [vd], dB = [];
    for (const r of fr) { const dr = courtDoor(r, cu0, cu1); if (dr) dF.push(dr); }
    for (const r of br) { const dr = courtDoor(r, cu0, cu1); if (dr) dB.push(dr); }
    wallU(cv0 - TI, cv0, tL, W - tR, dF); if (back) wallU(cv1, cv1 + TI, tL, W - tR, dB);
    if (sL) wallV(cu0 - TI, cu0, cv0, cv1, sl.map(r => courtDoor(r, cv0, cv1)).filter(Boolean)); if (sR) wallV(cu1, cu1 + TI, cv0, cv1, sr.map(r => courtDoor(r, cv0, cv1)).filter(Boolean));
    // partitions between the rooms (corner rooms that do not reach the court open into the room beside them)
    const parts = (rooms, along, a0, a1, lo, hi) => { for (let k = 0; k < rooms.length - 1; k++) { const p0 = rooms[k][1], p1 = rooms[k + 1][0], cornerish = !courtDoor(rooms[k], lo, hi) || !courtDoor(rooms[k + 1], lo, hi), dm = (a0 + a1) / 2, dd = cornerish ? [[dm - 0.42, dm + 0.42]] : [];
      if (along === "u") wallV(p0, p1, a0, a1, dd); else wallU(p0, p1, a0, a1, dd); } };
    parts(fr, "u", tF, cv0 - TI, cu0, cu1); parts(br, "u", cv1 + TI, D - tB, cu0, cu1); parts(sl, "v", tL, cu0 - TI, cv0, cv1); parts(sr, "v", cu1 + TI, W - tR, cv0, cv1);
    wallV(left ? vEnd : vEnd - 0.36, left ? vEnd + 0.36 : vEnd, tF, cv0 - TI, []);   // the vestibule's inner wall
    // the side bands meet the front and back bands: doors through, where a corner room has none
    roofs.push([0, W, 0, cv0], ...(back ? [[0, W, cv1, D]] : []), ...(sL ? [[0, cu0, cv0, cv1]] : []), ...(sR ? [[cu1, W, cv0, cv1]] : []));
    store = back ? [br[br.length > 1 ? 1 : 0][0] + 0.3, br[br.length > 1 ? 1 : 0][1] - 0.3, cv1 + TI + 0.3, D - tB - 0.3] : sl.length ? [tL + 0.3, cu0 - TI - 0.3, sl[0][0] + 0.3, sl[0][1] - 0.3] : null;
    // the court: a bread oven in a corner, a hearth edged with bricks on edge, a low bench, jars sunk in the floor, a grindstone
    const cw = cu1 - cu0, cd = cv1 - cv0, at = (u, v) => W2(cu0 + u, cv0 + v);
    if (R() < 0.8) { const [ox, oz] = at(R() < 0.5 ? 0.55 : cw - 0.55, cd - 0.55); oven(ox, oz, fy); }
    if (R() < 0.55) { const [hx, hz] = at(cw * 0.5, cd * 0.55); for (const [a, b, c, d] of [[-0.32, 0.32, -0.32, -0.26], [-0.32, 0.32, 0.26, 0.32], [-0.32, -0.26, -0.26, 0.26], [0.26, 0.32, -0.26, 0.26]]) addBox("house", hx + a, hx + b, fy, fy + 0.18, hz + c, hz + d, { col: 0xc8b090, solid: false }); put("ash", BOX_G, KM.ash, hx, fy, hz, 0.5, 0.03, 0.5); }
    if (R() < 0.5 && cd > 3) box("house", cu0, cu0 + 0.45, cv0 + 0.4, cv1 - 0.4, fy, fy + 0.3, { solid: false });   // a bench along the court's wall
    for (let k = 0, n = R() < 0.5 ? 1 + (R() * 2 | 0) : 0; k < n; k++) { const [jx, jz] = at(cw - 0.5, 0.5 + k * 0.8); jar(jx, jz, 0.85, fy - 0.55); }   // storage jars sunk in the floor
    if (R() < 0.45) { const [qx, qz] = at(cw * 0.3, cd * 0.3); put("quern", BOX_G, KM.stone, qx, fy, qz, 0.55, 0.18, 0.32, R()); put("rubber", BOX_G, KM.stone, qx, fy + 0.18, qz, 0.25, 0.08, 0.14, R()); }
    // to the roof: a stair of brick in a few of the bigger houses (Haradum had one), otherwise a ladder
    if (W * D > 110 && R() < 0.25 && cw > 3) { const n = 7, sw = Math.min(0.42, (cw - 1) / n); for (let k = 0; k < n; k++) { const yk = fy + (k + 1) * (Hh + 0.3) / n; const [a, b, c, d] = P(cu0 + 0.1 + k * sw, cu0 + 0.1 + (k + 1) * sw + 0.01, cv0 + 0.05, cv0 + 0.9); addBox("house", a, b, fy, yk, c, d, { col }); addSurf(a, b, c, d, yk); } }
    else { const [lx, lz] = at(cw - 0.35, cd * 0.5), ry = alongX ? 0 : Math.PI / 2; put("ladder", BOX_G, KM.wood, lx, fy, lz, 0.06, Hh + 0.6, 0.06, ry); const [lx2, lz2] = at(cw - 0.35, cd * 0.5 + 0.45); put("ladder", BOX_G, KM.wood, lx2, fy, lz2, 0.06, Hh + 0.6, 0.06, ry);
      for (let k = 0; k < 8; k++) { const [rx, rz] = at(cw - 0.35, cd * 0.5 + 0.225); put("ladder", BOX_G, KM.wood, rx, fy + 0.3 + k * 0.33, rz, alongX ? 0.04 : 0.5, 0.04, alongX ? 0.5 : 0.04); } }
    // the court's floor, and the ends of the roof poles along its edges
    for (let u = cu0 + 0.3; u < cu1 - 0.1; u += 1.1) for (const v of [cv0 - 0.02, cv1 + 0.02]) { const [px, pz] = W2(u, v); put("polend", BOX_G, KM.wood, px, fy + Hh + 0.04, pz, 0.1, 0.1, 0.1); }
    const [ca, cb, cc, cdd] = P(cu0, cu1, cv0, cv1); H.cx0 = ca; H.cx1 = cb; H.cz0 = cc; H.cz1 = cdd; }
  // the outer walls: the front with the street door (stone threshold, pivot stone, the wooden door standing open)
  wallU(0, tF, 0, W, [[sd0, sd1]], top + 0.12, true); wallU(D - tB, D, 0, W, [], top + 0.12, true); wallV(0, tL, tF, D - tB, [], top + 0.12, true); wallV(W - tR, W, tF, D - tB, [], top + 0.12, true);
  box("plain", sd0 - 0.1, sd1 + 0.1, -0.4, tF, fy - 0.12, fy + 0.03, { solid: false, col: 0x8e887c }); { const [px, pz] = W2(left ? sd0 + 0.1 : sd1 - 0.1, tF + 0.15); put("socket", CYL_G, KM.stone, px, fy, pz, 0.14, 0.06, 0.14); }
  box("wood", left ? sd0 + 0.05 : sd1 - 0.1, left ? sd0 + 0.1 : sd1 - 0.05, tF, tF + 0.9, fy, fy + 1.86, { solid: false, col: 0xffffff });
  // the roofs: poles, matting and beaten earth, 30 cm thick, walkable
  for (const [u0, u1, v0, v1] of roofs) { box("mud", u0, u1, v0, v1, fy + Hh, top, { solid: false }); const [a, b, c, d] = P(u0, u1, v0, v1); addSurf(a, b, c, d, top); }
  // the storeroom: jars of grain, oil and beer, and the family's tablets (Haradum: "each house its storeroom")
  if (store) { const [s0, s1, t0, t1] = store; for (let k = 0, n = Math.min(4, Math.floor((s1 - s0) / 0.75)); k < n; k++) { const [jx, jz] = W2(s0 + 0.35 + k * 0.75, t1 - 0.35); jar(jx, jz, 0.8 + R() * 0.25, fy); } if (R() < 0.6) { const [jx, jz] = W2(s0 + 0.4, t0 + 0.4); sjar(jx, jz, 0.9, fy); } }
  // seen from further off: the same house as plain blocks
  GEOM_LAYER = "F"; for (const [u0, u1, v0, v1] of roofs) box("house", u0, u1, v0, v1, fy - 0.3, top, { solid: false, noBottom: true });
  for (const [u0, u1, v0, v1] of [[0, W, 0, tF], [0, W, D - tB, D], [0, tL, 0, D], [W - tR, W, 0, D]]) box("house", u0, u1, v0, v1, fy - 0.3, top + 0.12, { solid: false, noBottom: true }); GEOM_LAYER = "";
  const [dx, dz] = W2((sd0 + sd1) / 2, -0.7); H.dp = [dx, dz]; if (!court) { const [a, b, c, d] = P(W / 2, W / 2, D / 2, D / 2); H.cx0 = H.cx1 = a; H.cz0 = H.cz1 = c; }
  KIT_TOWN_ON = false; HOUSES.push(H); for (let i = Math.floor(x0 / 20); i <= Math.floor(x1 / 20); i++) for (let j = Math.floor(z0 / 20); j <= Math.floor(z1 / 20); j++) { const q = sgKey(i, j); if (!HGRID.has(q)) HGRID.set(q, []); HGRID.get(q).push(H); }
  return H; }

// ---------- the blocks ----------
// The town cut into big blocks of 50-85 m by lanes; each block into strips two rows of houses deep (15-23 m), with lanes of 1.3-2 m
// between them, cut across every 20-50 m by alleys, some of which end blind against the houses of the second row.
{ const R = seeded(1700); let n = 0, small = 0;
  const cuts = (a, b, lo, hi) => { const out = [a]; let v = a; while (v < b - lo) { v += lo + R() * (hi - lo); out.push(Math.min(v, b)); } return out; };
  const XS = cuts(-330, 330, 50, 85), ZS = cuts(-330, 330, 50, 85);
  const lane = (x0, x1, z0, z1) => DRAINS.push([x0, x1, z0, z1]);
  const keepP = (x, z) => { const dA = Math.hypot(x - AC.x, z - AC.z); return dA < 150 ? 0.92 : x > -60 ? 0.62 : x > -180 ? 0.42 : 0.28; };
  const plot = (x0, x1, z0, z1, front, lanes) => { if (x1 - x0 < 4.5 || z1 - z0 < 4.5) return;
    for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) if (cityR(x, z) > 0.95) return; if (reserved(x0, x1, z0, z1, 1.2) || onStreet(x0, x1, z0, z1)) return;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; if (R() > keepP(cx, cz)) { if (cx < -60 && R() < 0.5) GARDENS.push([x0, x1, z0, z1]); return; } if (R() < 0.03) return;   // now and then an open space
    const H = addHouse(x0, z0, x1, z1, front, lanes, R); n++; if (!H.court) small++; };
  const row = (a0, a1, b0, b1, alongX, frontLow, backLane, cutsRow) => {   // one row of houses between a0..a1 along the strip, b0..b1 across
    for (let s = 0; s < cutsRow.length - 1; s++) { const s0 = cutsRow[s][1], s1 = cutsRow[s + 1][0]; let a = s0;
      while (a < s1 - 4.5) { let f = 5 + R() * 8; if (R() < 0.08) f = 13 + R() * 4; if (s1 - (a + f) < 5) f = s1 - a; const p0 = a, p1 = a + f, first = p0 === s0, last = Math.abs(p1 - s1) < 0.01;
        const front = alongX ? (frontLow ? "N" : "S") : (frontLow ? "W" : "E"), lanes = { back: backLane, left: alongX ? first : (frontLow ? first : first), right: last };
        if (alongX) plot(p0, p1, b0, b1, front, lanes); else plot(b0, b1, p0, p1, front, lanes); a = p1; } } };
  for (let i = 0; i < XS.length - 1; i++) for (let j = 0; j < ZS.length - 1; j++) { const hl = 0.9 + R() * 0.45, X0 = XS[i] + hl, X1 = XS[i + 1] - hl, Z0 = ZS[j] + hl, Z1 = ZS[j + 1] - hl, alongX = R() < 0.5;
    const A0 = alongX ? X0 : Z0, A1 = alongX ? X1 : Z1, B0 = alongX ? Z0 : X0, B1 = alongX ? Z1 : X1;
    let b = B0; while (b < B1 - 7) { const Db = Math.min(B1 - b, 15 + R() * 8), two = Db > 13.5, split = b + Db * (0.42 + R() * 0.16);
      // the alleys across the strip: some go through both rows, some only into the first (a dead end)
      const thru = [[A0, A0]], blind = [[A0, A0]]; let a = A0; while (true) { a += 20 + R() * 30; if (a > A1 - 8) break; const w = 1.2 + R() * 0.5; (R() < 0.6 ? (thru.push([a, a + w]), blind.push([a, a + w])) : blind.push([a, a + w])); a += w; }
      thru.push([A1, A1]); blind.push([A1, A1]);
      row(A0, A1, b, two ? split : b + Db, alongX, true, !two, blind); if (two) row(A0, A1, split, b + Db, alongX, false, false, thru);
      for (const [c0, c1] of blind.slice(1, -1)) { const e = thru.some(t => t[0] === c0) ? b + Db : split; if (alongX) lane(c0, c1, b, e); else lane(b, e, c0, c1); }
      const nb = b + Db + 1.3 + R() * 0.7; if (alongX) lane(A0, A1, b + Db, nb); else lane(b + Db, nb, A0, A1); b = nb; } }
  console.log("houses", n, "small", small); }
// the drains of river pebbles down the middle of the lanes, where the lanes have houses on them
{ GEOM_LAYER = "N"; for (const [x0, x1, z0, z1] of DRAINS) { const alongX = x1 - x0 > z1 - z0, L = alongX ? x1 - x0 : z1 - z0, m = alongX ? (z0 + z1) / 2 : (x0 + x1) / 2;
    for (let s = 0; s < L; s += 3) { const e = Math.min(L, s + 3), a = (alongX ? x0 : z0) + s, b = (alongX ? x0 : z0) + e, cx = alongX ? (a + b) / 2 : m, cz = alongX ? m : (a + b) / 2;
      if (landUse(cx, cz) !== "city" || houseAt(cx, cz) || reserved(cx, cx, cz, cz, 0.5) || cityR(cx, cz) > 0.94) continue; const h = terrainH(cx, cz) + 0.015;
      if (alongX) addBox("pebble", a, b, h - 0.1, h, m - 0.18, m + 0.18, { solid: false, noBottom: true }); else addBox("pebble", m - 0.18, m + 0.18, h - 0.1, h, a, b, { solid: false, noBottom: true }); } } GEOM_LAYER = ""; }
buildGardens();
// walled gardens and pens in the west of the town: a low mud wall round a plot of vegetables, a few palms, a pen for sheep and goats
function buildGardens() { const R = seeded(808); for (const [x0, x1, z0, z1] of GARDENS) { const gy = terrainH((x0 + x1) / 2, (z0 + z1) / 2), pen = R() < 0.4, col = 0xf2e8da;
    for (const [a0, a1, b0, b1] of [[x0, x1, z0, z0 + 0.4], [x0, x1, z1 - 0.4, z1], [x0, x0 + 0.4, z0, z1], [x1 - 0.4, x1, z0, (z0 + z1) / 2 - 0.6], [x1 - 0.4, x1, (z0 + z1) / 2 + 0.6, z1]]) addBox("mud", a0, a1, gy - 0.5, gy + (pen ? 1.3 : 1.6), b0, b1, { col });
    if (!pen) for (let k = 0; k < 2; k++) PALMS_AT.push([x0 + 2 + R() * (x1 - x0 - 4), z0 + 2 + R() * (z1 - z0 - 4)]); else PENS.push([(x0 + x1) / 2, (z0 + z1) / 2]); } }

// ---------- the river: boats (conjectural, like the river's course) ----------
// The Mari letters tell of boats on the Euphrates carrying grain, wine, oil, timber and stone, and of Terqa on the way. Where the river ran
// by Terqa about 1700 BC is not known; here a cargo boat goes down it, and reed skiffs lie at a landing below the city.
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
cargoBoat(riverX(-300) + 30, -300, -0.3, "jars");   // under way downstream, mid-river
skiff(bankW(140) + 3, 140, Math.PI / 2 + 0.1); skiff(bankW(150) + 3.5, 150, Math.PI / 2 - 0.2); skiff(riverX(40) - 50, 40, 0.4);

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
// donkeys tethered in the town; sheep and goats outside the walls on the fallow, and in pens; dogs about the lanes
{ const R = seeded(55); for (let k = 0; k < 4; k++) { const x = AC.x + 16 + R() * 3, z = AC.z + 22 + k * 2.4; beast(k % 2 ? "donkeyPack" : "donkey", x, z, Math.PI / 2 + (R() - 0.5) * 0.8); }
  for (let f = 0; f < 4; f++) { const a = Math.PI * (0.75 + f * 0.2), r = 420 + f * 70, cx = Math.cos(a) * r, cz = Math.sin(a) * r * 0.95; FLOCKS.push([cx, cz]); for (let k = 0; k < 22; k++) { const x = cx + (R() - 0.5) * 30, z = cz + (R() - 0.5) * 26; beast(R() < 0.65 ? "sheep" : "goat", x, z, R() * TAU); } }
  for (const [x, z] of PENS) for (let k = 0; k < 6; k++) beast(R() < 0.6 ? "sheep" : "goat", x + (R() - 0.5) * 7, z + (R() - 0.5) * 7, R() * TAU);
  for (let k = 0; k < 10; k++) { const H = HOUSES[(R() * HOUSES.length) | 0]; if (!H) break; const x = H.dp[0] + 0.8, z = H.dp[1] + 0.4; beast("dog", x, z, R() * TAU, standH(x, z, 99)); } }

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
  for (let z = -3200; z < 3200; z += 18 + R() * 22) for (const side of [-1, 1]) { if (R() < 0.35) continue; const xb = side < 0 ? bankW(z) - 4 - R() * 18 : riverX(z) + RIVER_HW + 4 + R() * 18; if (cityR(xb, z) < 1.25) continue;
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
  stableScatter(REEDS, REEDS.instanceMatrix.count, 1.5, 70, (x, z) => { const h = terrainH(x, z); if (h < -0.6 || h > 1.25) return false; return fbm(x / 40 + 7, z / 40 + 3, 2) > 0.42; },
    (x, z, r1, r2) => { const s = 0.8 + r1 * 0.5; O3.position.set(x, Math.max(terrainH(x, z), WATER - 0.5) - 0.05, z); O3.rotation.set(0, r2 * 3, 0); O3.scale.set(s * 1.3, s * (2.6 + r2 * 1.4), s * 1.3); O3.updateMatrix(); });
  stableScatter(GRASS, GRASS.instanceMatrix.count, 0.9, 40, (x, z, i, j) => { const lu = landUse(x, z); let p = lu === "palms" || lu === "fallow" ? 0.85 : lu === "glacis" ? 0.6 : lu === "steppe" ? 0.25 : lu === "wall" ? 0 : lu === "city" ? 0 : lu === "barley" ? 0.1 : 0;
      if (lu === "city") { for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (solidTop(x + dx, z + dz) > 0) { p = 0.12; break; } } if (standH(x, z, 99) > terrainH(x, z) + 0.05) p = 0; return hash(i * 5 + 1, j * 3 + 2) < p; },
    (x, z, r1, r2) => { const s = 0.45 + r1 * 0.5; O3.position.set(x, terrainH(x, z) - 0.02, z); O3.rotation.set(0, r2 * 6, 0); O3.scale.set(s * 1.3, s * (0.55 + r2 * 0.5), s * 1.3); O3.updateMatrix(); }); }


// ---------- Area C furnished: what was found in each room, where it was found (Liggett 1982; Buccellati 1983; Rouault 1984) ----------
const inPoly = (x, z, Q) => { let c = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const [xi, zi] = Q[i], [xj, zj] = Q[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
const centroid = Q => [Q.reduce((s, p) => s + p[0], 0) / Q.length, Q.reduce((s, p) => s + p[1], 0) / Q.length];
// a random spot inside a room (local metres), away from its walls
function spotIn(name, R, margin = 0.35) { const Q = roomOf(name).poly; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of Q) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  for (let k = 0; k < 200; k++) { const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0); if (inPoly(x, z, Q) && acTop(AC.x + x, AC.z + z) === 0 && acTop(AC.x + x + margin, AC.z + z) === 0 && acTop(AC.x + x - margin, AC.z + z) === 0 && acTop(AC.x + x, AC.z + z + margin) === 0 && acTop(AC.x + x, AC.z + z - margin) === 0) return [x, z]; } return centroid(Q); }
// a doorway between two rooms: the door polygon nearest the midpoint of their centres; its width direction and its normal
function doorBetween(a, b) { const A = roomOf(a).c, B = roomOf(b).c, mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]; let best = null, bd = 1e9;
  for (const d of AREA_C.doors) { const c = centroid(d), dd = Math.hypot(c[0] - mid[0], c[1] - mid[1]); if (dd < bd) { bd = dd; best = d; } }
  const c = centroid(best); let sxx = 0, szz = 0, sxz = 0; for (const [x, z] of best) { sxx += (x - c[0]) ** 2; szz += (z - c[1]) ** 2; sxz += (x - c[0]) * (z - c[1]); }
  const ang = 0.5 * Math.atan2(2 * sxz, sxx - szz), w = [Math.cos(ang), Math.sin(ang)], n = [-w[1], w[0]]; let ext = 0; for (const [x, z] of best) ext = Math.max(ext, Math.abs((x - c[0]) * w[0] + (z - c[1]) * w[1]));
  const towardB = (B[0] - c[0]) * n[0] + (B[1] - c[1]) * n[1] > 0 ? 1 : -1; return { c, w, n: [n[0] * towardB, n[1] * towardB], half: ext }; }
const lw = ([x, z], y) => [AC.x + x, y, AC.z + z];
// a small box in the local frame, turned by `ry`
const lbox = (mat, x, z, y0, y1, hx, hz, ry, col) => { const [X, , Z] = lw([x, z], 0); addBox(mat, X - hx, X + hx, y0, y1, Z - hz, Z + hz, { ry, col, solid: false }); };
const FY = AC_FY;
// pottery of the Khana period at Terqa: wheel-made, pale yellow to white, mostly plain (Kelly-Buccellati and Shelby 1977): button-base goblets,
// ovoid jars with mould-made lower parts, spheroid jars, cooking pots of a coarse ware with gypsum grit
const PALE = M(0xdccfae, { roughness: 0.9, side: THREE.DoubleSide }), PALE2 = M(0xd2c4a0, { roughness: 0.9, side: THREE.DoubleSide }), COARSE = M(0x8a7a66, { roughness: 1 });
const GOBLET_G = lathe([[0.0, 0], [0.018, 0], [0.02, 0.012], [0.01, 0.025], [0.022, 0.05], [0.038, 0.1], [0.045, 0.15], [0.046, 0.17], [0.04, 0.17], [0.035, 0.12], [0.0, 0.03]], 10);
const OVOID_G = lathe([[0.0, 0], [0.05, 0.02], [0.16, 0.2], [0.2, 0.38], [0.18, 0.5], [0.09, 0.6], [0.07, 0.64], [0.085, 0.68], [0.0, 0.66]], 10);
// Khana vessel types from the drawings of TPR 4 (Kelly-Buccellati and Shelby 1977), at catalogued sizes, as [radius, height] in metres,
// outside up to the rim and back down the inside: goblet (TPR 4 44, H 10, button base, funnel neck); small biconical jar (TPR 4 26, H 20);
// tall jar with concave sides (TPR 4 32-33, H 21-24); medium ovoid jar (TPR 4 24, H 38); ring stand (TPR 4 54, H 11.5, D 18); globular pot
// (TPR 4 16, H 15); shallow bowl (TPR 4 7-8, H 5.5); deep bowl (TPR 4 2, H 22, D 35); bottle (TPR 4 38, H 16); platter (TPR 4 13); the
// lentoid "spheroid" flask (TPR 4 18, H 50) made of two wheel-thrown halves, its neck and double handle on the rim of the disc
const KG = { goblet: lathe([[0, 0], [0.01, 0], [0.012, 0.008], [0.04, 0.035], [0.05, 0.05], [0.035, 0.065], [0.032, 0.075], [0.038, 0.1], [0.034, 0.1], [0.028, 0.075], [0.03, 0.065], [0.042, 0.05], [0.033, 0.035], [0, 0.012]], 12),
  small: lathe([[0, 0], [0.03, 0], [0.035, 0.01], [0.07, 0.05], [0.085, 0.09], [0.06, 0.14], [0.036, 0.16], [0.035, 0.185], [0.05, 0.2], [0.045, 0.2], [0.03, 0.185], [0.03, 0.16], [0, 0.15]], 12),
  tall: lathe([[0, 0], [0.06, 0], [0.07, 0.03], [0.065, 0.08], [0.06, 0.14], [0.065, 0.19], [0.08, 0.22], [0.085, 0.232], [0.078, 0.232], [0.06, 0.2], [0.055, 0.02], [0, 0.02]], 12),
  ovoid: lathe([[0, 0], [0.06, 0.01], [0.12, 0.06], [0.155, 0.15], [0.16, 0.24], [0.14, 0.31], [0.09, 0.345], [0.07, 0.355], [0.075, 0.375], [0.085, 0.385], [0.072, 0.385], [0.062, 0.36], [0, 0.34]], 12),
  stand: lathe([[0.092, 0], [0.088, 0.02], [0.07, 0.06], [0.085, 0.1], [0.092, 0.115], [0.08, 0.115], [0.06, 0.06], [0.076, 0.0]], 12),
  pot: lathe([[0, 0], [0.04, 0], [0.08, 0.04], [0.09, 0.08], [0.075, 0.12], [0.06, 0.13], [0.066, 0.15], [0.056, 0.15], [0, 0.13]], 12),
  sbowl: lathe([[0, 0], [0.03, 0], [0.06, 0.045], [0.066, 0.055], [0.058, 0.055], [0.025, 0.008], [0, 0.008]], 12),
  deep: lathe([[0, 0], [0.045, 0], [0.05, 0.01], [0.12, 0.12], [0.16, 0.19], [0.165, 0.205], [0.178, 0.218], [0.17, 0.218], [0.15, 0.2], [0.11, 0.12], [0.04, 0.02], [0, 0.02]], 14),
  bottle: lathe([[0, 0], [0.012, 0], [0.05, 0.06], [0.055, 0.075], [0.02, 0.12], [0.014, 0.15], [0.028, 0.164], [0.02, 0.164], [0, 0.15]], 10),
  platter: lathe([[0, 0], [0.09, 0], [0.13, 0.05], [0.12, 0.05], [0.08, 0.012], [0, 0.012]], 14),
  spheroid: (() => { const I = new THREE.Matrix4(), g = new THREE.SphereGeometry(0.2, 16, 10).scale(1, 0.6, 1), neck = new THREE.CylinderGeometry(0.035, 0.042, 0.13, 10).rotateZ(Math.PI / 2).translate(0.25, 0, 0),
    rim = new THREE.TorusGeometry(0.045, 0.012, 6, 12).rotateY(Math.PI / 2).translate(0.315, 0, 0), h1 = new THREE.TorusGeometry(0.05, 0.01, 5, 10, Math.PI).rotateX(Math.PI / 2).translate(0.2, 0, 0);
    return mergeG([[g, I], [neck, I], [rim, I], [h1, I]]); })() };
const BURNT = M(0xa89e88, { roughness: 0.95, side: THREE.DoubleSide }), BURNT2 = M(0x7c7466, { roughness: 1, side: THREE.DoubleSide });   // secondarily burnt in the house fire: greyed and smoke-blackened
const STAND_G = lathe([[0.12, 0], [0.09, 0.08], [0.1, 0.16], [0.13, 0.18], [0.0, 0.18]], 10);
// ---- the temple ----
const NINK = (() => { const T = {};
  // the south facade toward the plaza: semi-engaged columns of mould-made half-round bricks, its whole length
  const A = [-7.4, 16.25], B = [7.22, 6.5], L = Math.hypot(B[0] - A[0], B[1] - A[1]), u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], out = [-u[1], u[0]];   // the wall's line, and outward (south-east, to the plaza)
  const HCOL_G = new THREE.CylinderGeometry(1, 1, 1, 10, 1, false, 0, Math.PI).translate(0, 0.5, 0), HCOL_M = new THREE.MeshStandardMaterial({ map: MUD_TEX, roughness: 0.95, color: 0xf4ecde }); for (let s = 0.6; s < L - 0.4; s += 1.05) { const x = A[0] + u[0] * s + out[0] * 0.62, z = A[1] + u[1] * s + out[1] * 0.62; if (acTop(AC.x + A[0] + u[0] * s, AC.z + A[1] + u[1] * s) === 0) continue; put("hcol", HCOL_G, HCOL_M, AC.x + x, FY, AC.z + z, 0.24, TEMPLE_H + 0.3, 0.24, Math.atan2(out[0], out[1]) - Math.PI / 2); }
  // the cella's doorway, rabbeted (recessed in steps), and three semi-engaged columns to its right; the entry's doorways rabbeted too
  const D = doorBetween("T2", "T3"), D1 = doorBetween("T1", "T2"); T.cellaDoor = D;
  for (const Dd of [D, D1]) for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const off = Dd.half + 0.1 + k * 0.22, x = Dd.c[0] + Dd.w[0] * s * off - Dd.n[0] * (0.55 - k * 0.14), z = Dd.c[1] + Dd.w[1] * s * off - Dd.n[1] * (0.55 - k * 0.14); lbox("mud", x, z, FY, FY + TEMPLE_H - 0.6 + k * 0.2, 0.11, 0.11, -Math.atan2(Dd.w[1], Dd.w[0]), 0xfaf6ee); }
  for (let k = 0; k < 3; k++) { const off = D.half + 0.7 + k * 0.62, x = D.c[0] + D.w[0] * off - D.n[0] * 0.6, z = D.c[1] + D.w[1] * off - D.n[1] * 0.6; put("hcol2", CYL_G, HCOL_M, AC.x + x, FY, AC.z + z, 0.2, TEMPLE_H, 0.2); }
  // the courtyard: a hearth in the middle, low benches along the walls; benches in the entry room too
  const c2 = roomOf("T2").c; lbox("plain", c2[0], c2[1], FY, FY + 0.12, 0.5, 0.5, 0, 0x7a5a44); lbox("plain", c2[0], c2[1], FY + 0.12, FY + 0.14, 0.36, 0.36, 0, 0x3a3430); T.hearth = c2;
  for (const rn of ["T2", "T1"]) { const Q = roomOf(rn).poly, C = centroid(Q); for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1.6) continue;
      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; let nn = [-t[1], t[0]]; if ((C[0] - m[0]) * nn[0] + (C[1] - m[1]) * nn[1] < 0) nn = [-nn[0], -nn[1]];
      lbox("mud", m[0] - nn[0] * 0.05, m[1] - nn[1] * 0.05, FY, FY + 0.42, l / 2 - 0.3, 0.22, -Math.atan2(t[1], t[0]), 0xf2eadc); } }
  // the cella: the altar at its far (west) end, plastered and whitewashed, the goddess's image on it; beside it the little bronze dog,
  // her animal, on its spike; on the floor nearby, hidden in a cloth bag, the hoard of 6,737 beads
  const Q3 = roomOf("T3").poly, c3 = centroid(Q3); let wx = 1e9, wz = 0; for (const [x, z] of Q3) if (x < wx) { wx = x; wz = z; }
  const al = [wx + 1.0, (wz + c3[1]) / 2], face = Math.atan2(D.c[0] - al[0], D.c[1] - al[1]); lbox("mud", al[0], al[1], FY, FY + 1.0, 0.75, 0.6, 0, 0xfbf8f2); lbox("mud", al[0] + 0.45, al[1], FY, FY + 0.35, 0.45, 0.5, 0, 0xfbf8f2); T.altar = al; T.face = face;
  put("dog", (() => { const g = quadGeo({ L: 0.09, H: 0.07, g: 0.04, nr: 0.04, nf: 0.03, hl: 0.03, ha: 1.3, ear: 0.015, tail: 0.04, ta: -0.9, col: 0x6a5a3a }); return g; })(), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.7, roughness: 0.4 }), AC.x + al[0] + 0.95, FY + 0.35, AC.z + al[1] + 0.25, 1, 1, 1, face);
  put("beadbag", SPHERE_G, M(0xc8bc9c), AC.x + al[0] + 1.1, FY + 0.1, AC.z + al[1] - 0.55, 0.13, 0.1, 0.13);
  // the sacristy (T4): tablets, among them mathematical exercises and blank tablets ready for use: a place where scribes were trained
  { const R = seeded(44), [sx, sz] = spotIn("T4", R, 0.4); lbox("mud", sx, sz, FY, FY + 0.45, 0.6, 0.3, 0, 0xf0e6d6); for (let k = 0; k < 8; k++) put("tab4", BOX_G, KM.tablet, AC.x + sx - 0.5 + k * 0.13, FY + 0.45, AC.z + sz + (R() - 0.5) * 0.3, 0.06, 0.025, 0.08, R()); T.sacristy = [sx, sz]; }
  // room 5 (off the courtyard by an arched doorway of corbelled brick): two plastered tables of mud brick, about 80 cm high
  { const D5 = doorBetween("T2", "T5"); for (const k of [1.2, 2.3]) { const x = D5.c[0] + D5.n[0] * 1.3 + D5.w[0] * k, z = D5.c[1] + D5.n[1] * 1.3 + D5.w[1] * k; lbox("mud", x, z, FY, FY + 0.8, 0.4, 0.4, -Math.atan2(D5.w[1], D5.w[0]), 0xf6f0e4); }
    // the arch: corbelled courses stepping in over the doorway
    for (let k = 0; k < 4; k++) for (const s of [-1, 1]) lbox("mud", D5.c[0] + D5.w[0] * s * (D5.half - k * 0.12), D5.c[1] + D5.w[1] * s * (D5.half - k * 0.12), FY + 1.7 + k * 0.12, FY + 1.82 + k * 0.12, 0.12, 0.5, -Math.atan2(D5.w[1], D5.w[0]), 0xf2eadc); }
  // room 7: a heap of sheep and goat bones, bronze tools; rooms 8-9: a grindstone, a tripod bowl of stone; storage jars in the service rooms
  { const R = seeded(77), [bx, bz] = spotIn("T7", R, 0.5); for (let k = 0; k < 40; k++) put("bone", CYL_G, M(0xe8dcc0), AC.x + bx + (R() - 0.5) * 0.7, FY + R() * 0.12, AC.z + bz + (R() - 0.5) * 0.6, 0.015, 0.12 + R() * 0.15, 0.015, R() * 6, 1.2 + R(), R());
    put("saw", BOX_G, KM.bronze, AC.x + bx + 0.7, FY, AC.z + bz, 0.03, 0.01, 0.3, 0.5);
    const [gx, gz] = spotIn("T8", R, 0.5); put("quern", BOX_G, KM.stone, AC.x + gx, FY, AC.z + gz, 0.55, 0.18, 0.32, 0.4); put("rubber", BOX_G, KM.stone, AC.x + gx, FY + 0.18, AC.z + gz, 0.25, 0.08, 0.14, 0.4);
    const [tx, tz] = spotIn("T9", R, 0.5); put("tripod", lathe([[0, 0.12], [0.16, 0.14], [0.2, 0.2], [0.18, 0.22], [0, 0.18]], 10), KM.stone, AC.x + tx, FY, AC.z + tz); for (let k = 0; k < 3; k++) put("tripleg", CYL_G, KM.stone, AC.x + tx + Math.cos(k * 2.1) * 0.1, FY, AC.z + tz + Math.sin(k * 2.1) * 0.1, 0.025, 0.13, 0.025);
    for (const rn of ["T10", "T11"]) for (let k = 0; k < 3; k++) { const [x, z] = spotIn(rn, R, 0.4); put("pjar", OVOID_G, PALE, AC.x + x, FY, AC.z + z, 1.5, 1.5, 1.5, R() * 6); } }
  // in the entry room, the bullae rolled with the seal that names Ninkarrak; before an arched doorway, the tablet listing offerings, Ninkarrak first
  { const R = seeded(12), [ex, ez] = spotIn("T1", R, 0.5); for (let k = 0; k < 2; k++) put("bulla", SPHERE_G, KM.seal, AC.x + ex + k * 0.2, FY + 0.02, AC.z + ez, 0.04, 0.025, 0.035);
    const D5 = doorBetween("T2", "T5"); put("offlist", BOX_G, KM.tablet, AC.x + D5.c[0] - D5.n[0] * 0.8, FY, AC.z + D5.c[1] - D5.n[1] * 0.8, 0.05, 0.02, 0.07, 0.3); }
  return T; })();
// ---- the house of Puzurum ----
const PUZ = (() => { const T = {}, R = seeded(1725);
  // the "archive" (STCA 1): not an archive at all but a storeroom of things out of use (Buccellati): some 100 pieces of tablets and their
  // opened envelopes scattered in the debris, over 5,000 sherds, a broken oval tub (68 x 78 x 63 cm), a hematite weight in the shape of a duck,
  // a silver crescent, deer antler, tokens, lids, bullae and tags
  for (let k = 0; k < 70; k++) { const [x, z] = spotIn("P1", R, 0.15); put("tabfrag", BOX_G, KM.tablet, AC.x + x, FY + R() * 0.03, AC.z + z, 0.02 + R() * 0.04, 0.015, 0.02 + R() * 0.05, R() * 6, R() * 0.4, R() * 0.4); }
  for (let k = 0; k < 90; k++) { const [x, z] = spotIn("P1", R, 0.1); put("sherd", BOX_G, PALE2, AC.x + x, FY + R() * 0.02, AC.z + z, 0.03 + R() * 0.05, 0.008, 0.02 + R() * 0.05, R() * 6, R() * 0.5, R() * 0.5); }
  { const [x, z] = spotIn("P1", R, 0.5); const tub = lathe([[0.0, 0], [0.3, 0.02], [0.36, 0.3], [0.39, 0.6], [0.37, 0.63], [0.33, 0.33], [0.0, 0.05]], 14); put("tub", tub, PALE2, AC.x + x, FY, AC.z + z, 1, 1.05, 0.87, R()); T.tub = [x, z]; }
  { const [x, z] = spotIn("P1", R, 0.3); put("duck", SPHERE_G, M(0x2a2a2e, { metalness: 0.5, roughness: 0.3 }), AC.x + x, FY + 0.01, AC.z + z, 0.012, 0.008, 0.02); put("antler", CYL_G, M(0xd8cab0), AC.x + x + 0.3, FY + 0.03, AC.z + z + 0.1, 0.02, 0.4, 0.02, 1.0, Math.PI / 2 - 0.1, 0.2); T.archive = [x, z]; }
  // the rest of what lay in the 'attic' (TPR 10, 38-40): a large jar and a jar stand, a perforated platter, three jar stoppers, a fragment of a
  // clay model cart, a stone mortar (perhaps reused as a door socket), a burnt wooden panel (perhaps the door), a perforated stone disc,
  // barley, mud bricks stacked without mortar, and two half-round installations full of ash
  { const [x, z] = spotIn("P1", R, 0.6); put("pv:big", JAR_G, PALE, AC.x + x, FY + 0.08, AC.z + z, 0.75, 0.75, 0.75, R()); put("pv:stand", KG.stand, PALE2, AC.x + x, FY, AC.z + z, 1.7, 1.2, 1.7); T.bigjar = [x, z]; }
  { const [x, z] = spotIn("P1", R, 0.4); put("pv:platter", KG.platter, PALE2, AC.x + x, FY, AC.z + z, 1.4, 1, 1.4); for (let k = 0; k < 3; k++) put("pv:stopper", CYL_G, KM.clay, AC.x + x + 0.3 + k * 0.12, FY, AC.z + z + 0.25, 0.045, 0.035, 0.045); }
  { const [x, z] = spotIn("P1", R, 0.3); put("cart", BOX_G, KM.clay, AC.x + x, FY, AC.z + z, 0.09, 0.05, 0.13, R()); put("cartw", CYL_G, KM.clay, AC.x + x + 0.07, FY + 0.03, AC.z + z, 0.03, 0.012, 0.03, 0, 0, Math.PI / 2); T.cart = [x, z]; }
  { const [x, z] = spotIn("P1", R, 0.4); put("mortar", CYL_G, KM.stone, AC.x + x, FY, AC.z + z, 0.2, 0.16, 0.2); put("disc", CYL_G, KM.stone, AC.x + x + 0.35, FY, AC.z + z - 0.1, 0.07, 0.025, 0.07); }
  { const [x, z] = spotIn("P1", R, 0.6); put("panel", BOX_G, M(0x1c1814, { roughness: 1 }), AC.x + x, FY, AC.z + z, 0.85, 0.04, 1.6, R() * 3); T.panel = [x, z]; }
  { const [x, z] = spotIn("P1", R, 0.5); for (let k = 0; k < 6; k++) lbox("mud", x + (k % 2) * 0.37, z, FY + Math.floor(k / 2) * 0.115, FY + Math.floor(k / 2) * 0.115 + 0.11, 0.35, 0.35, 0, 0xe0d2b8); T.bricks = [x, z]; }
  for (let q = 0; q < 2; q++) { const [x, z] = spotIn("P1", R, 0.5); for (let k = 0; k < 7; k++) { const a = k / 6 * Math.PI; lbox("mud", x + Math.cos(a) * 0.32, z + Math.sin(a) * 0.32, FY, FY + 0.14, 0.16, 0.1, a, 0xd8c8b0); } put("ash", BOX_G, KM.ash, AC.x + x, FY, AC.z + z + 0.12, 0.55, 0.03, 0.28); }
  for (let k = 0; k < 120; k++) { const [x, z] = spotIn("P1", R, 0.2); put("barley", SPHERE_G, M(0x3a2a18), AC.x + x, FY + 0.005, AC.z + z, 0.004, 0.003, 0.008, R() * 6); }   // carbonised barley grains
  // the room by it: a large bin, a door socket and threshold; here the letter "To my brother" was found
  { const [x, z] = spotIn("P2", R, 0.6); lbox("mud", x, z, FY, FY + 0.7, 0.6, 0.4, R(), 0xe8dcc6); }
  // the pantry (STCA 3 = SG4 FT13), nearest the cliff, half of it lost: 76 things on a floor of a little over 3 m2, mostly pots, a few stone
  // tools, all burnt in the fire that destroyed the house. Placed from the excavators' sketch plan (TPR 1, fig. 7; its corner is the angle of
  // the two surviving walls), each pot drawn from the type drawings of TPR 4 at its catalogued size; the pots the plan does not identify are
  // given the type their outline on the plan suggests (by size). The type collection of Khana pottery: wheel-made, pale yellow to white.
  { const ax = 9.95, az = -12.45, at = (px, py) => { const u = (px - 210) / 190, v = (737 - py) / 190; return [ax + 0.707 * (u + v), az + 0.707 * (u - v)]; };
    const burnt = [PALE, PALE2, BURNT, PALE, BURNT2], pk = (k, geo, x, z, s = 1, y = FY, rx = 0, rz = 0) => put("pv:" + k, geo, burnt[(Math.abs(x * 97 + z * 31) | 0) % burnt.length], AC.x + x, y, AC.z + z, s, s, s, R() * 6, rx, rz);
    // [field number, x, y on the plan (px), what]
    const PLAN = [[51, 230, 130, "gob"], [67, 228, 143, "gob"], [43, 225, 158, "gob"], [42, 240, 170, "gobL"], [57, 225, 183, "gob"], [66, 222, 197, "mini"], [41, 232, 193, "stand"], [39, 265, 205, "tall"], [34, 290, 225, "gob"], [38, 232, 228, "gob"],
      [36, 290, 240, "gob"], [49, 255, 243, "gob"], [63, 275, 262, "gobS"], [68, 290, 265, "mini"], [50, 230, 262, "gob"], [45, 230, 292, "gob"], [44, 262, 292, "gobS"], [48, 290, 290, "gob"], [58, 218, 300, "mini"], [46, 240, 318, "gob"], [47, 275, 322, "gobS"],
      [32, 320, 400, "small"], [31, 297, 448, "small"], [53, 268, 497, "bigjar"], [23, 215, 520, "pot"], [22, 265, 555, "pot"], [21, 215, 580, "standL"], [20, 215, 640, "standL"], [19, 250, 690, "sbowl"], [18, 290, 715, "mini"], [75, 325, 695, "gobS"], [56, 335, 705, "mini"],
      [52, 350, 680, "gob"], [55, 375, 682, "sbowl"], [16, 355, 715, "gob"], [15, 385, 720, "stand"], [30, 375, 450, "ovoid"], [69, 375, 425, "grind"], [28, 420, 415, "sherd"], [9, 438, 447, "ovoid"], [40, 470, 460, "gob"], [70, 385, 500, "bottle"], [27, 405, 525, "gob"],
      [35, 455, 510, "small"], [26, 390, 555, "small"], [25, 445, 560, "ovoid"], [37, 465, 568, "gobS"], [10, 525, 565, "ovoid"], [24, 380, 600, "pot"], [54, 440, 610, "gob"], [11, 460, 598, "sherd"], [12, 450, 650, "grind"], [14, 440, 690, "deep"], [13, 440, 690, "tall"],
      [1, 528, 660, "spheroid"], [64, 575, 620, "gob"], [61, 590, 590, "gobS"], [2, 605, 600, "tall"], [77, 485, 718, "sherd"], [71, 500, 730, "gob"], [6, 580, 730, "sbowl"], [17, 620, 735, "platter"], [3, 625, 650, "small"], [62, 635, 680, "gob"], [7, 680, 665, "gob"],
      [60, 650, 700, "mini"], [4, 655, 700, "cloves"], [8, 690, 688, "gob"], [5, 690, 715, "sbowl"], [59, 660, 650, "gobS"]];
    for (const [n, px, py, what] of PLAN) { const [x, z] = at(px, py); T.pantry ??= []; T.pantry.push([x, z, what, n]);
      if (what === "gob") pk("gob", KG.goblet, x, z, 0.95 + R() * 0.1); else if (what === "gobS") pk("gobS", KG.goblet, x, z, 0.72); else if (what === "gobL") pk("gobL", KG.goblet, x, z, 1.5);
      else if (what === "mini") pk("mini", KG.small, x, z, 0.32); else if (what === "small") pk("small", KG.small, x, z, 0.95 + R() * 0.15); else if (what === "tall") pk("tall", KG.tall, x, z, 1 + R() * 0.08);
      else if (what === "stand") pk("stand", KG.stand, x, z); else if (what === "standL") { pk("stand", KG.stand, x, z, 1.1); pk("ovoid", KG.ovoid, x, z, 1, FY + 0.09); }   // a jar on its ring stand
      else if (what === "ovoid") pk("ovoid", KG.ovoid, x, z, 0.85 + R() * 0.2); else if (what === "pot") pk("pot", KG.pot, x, z, 1 + R() * 0.3); else if (what === "sbowl") pk("sbowl", KG.sbowl, x, z);
      else if (what === "bottle") pk("bottle", KG.bottle, x, z); else if (what === "platter") pk("platter", KG.platter, x, z); else if (what === "deep") pk("deep", KG.deep, x, z);
      else if (what === "bigjar") { pk("stand", KG.stand, x, z, 1.6); pk("big", JAR_G, x, z, 0.62, FY + 0.1); }   // a large jar on a ring stand
      else if (what === "spheroid") { pk("sbowlB", KG.deep, x + 0.05, z, 0.9, FY, 0.5); put("pv:sph", KG.spheroid, BURNT, AC.x + x, FY + 0.2, AC.z + z, 1, 1, 1, 0.7, Math.PI / 2 - 0.25); T.spheroid = [x, z]; }   // the big lentoid flask, propped on its side on a broken bowl
      else if (what === "cloves") T.clovesAt = [x, z];   // ASH2-89, the small jar with its neck broken off, that held the cloves
      else if (what === "grind") { put("pv:grind", BOX_G, KM.stone, AC.x + x, FY, AC.z + z, 0.28, 0.08, 0.18, R() * 3); }
      else if (what === "sherd") for (let q = 0; q < 4; q++) put("sherd", BOX_G, PALE2, AC.x + x + (R() - 0.5) * 0.2, FY + 0.01, AC.z + z + (R() - 0.5) * 0.2, 0.06, 0.01, 0.05, R() * 6, R() * 0.4); }
    { const [x, z] = at(445, 688); T.deepbowl = [x, z]; } { const [x, z] = at(255, 250); T.goblets = [x, z]; }
    // under the floor, a child's burial in a globular pot (TPR 4 15); in the pantry also a clay jar stopper baked in the fire, a bronze pin, a pendant of white stone
    { const [x, z] = at(330, 560); put("pv:stopper", CYL_G, KM.clay, AC.x + x, FY, AC.z + z, 0.049, 0.037, 0.049); } }
  { const [x, z] = T.clovesAt; put("clovejar", lathe([[0.0, 0], [0.05, 0.01], [0.1, 0.1], [0.11, 0.17], [0.06, 0.24], [0.055, 0.24], [0.0, 0.22]], 10), PALE, AC.x + x, FY, AC.z + z, 1, 1, 1, 0, 0.6, 0.2); T.cloves = [x, z]; }
  // the courtyard (STCA 4): a small hearth shaped to fit a cooking pot, an oven, a bin of packed mud; the walls plastered, worn by rain and
  // patched with mud and sherds
  const C = LOST.court; { const x = C[0] - 1.6, z = C[1] - 0.8; lbox("plain", x, z, FY, FY + 0.18, 0.32, 0.32, 0, 0x7a5a44); put("cookpot", lathe([[0.0, 0], [0.12, 0.02], [0.17, 0.12], [0.15, 0.22], [0.13, 0.24], [0.0, 0.22]], 10), COARSE, AC.x + x, FY + 0.1, AC.z + z); T.hearth = [x, z]; }
  { const x = C[0] + 1.2, z = C[1] - 1.6; put("oven", OVEN_G, KM.clay, AC.x + x, FY, AC.z + z); T.oven = [x, z]; lbox("mud", C[0] + 0.2, C[1] + 1.8, FY, FY + 0.6, 0.55, 0.45, 0.3, 0xe8dcc6); }
  return T; })();

// the image of Ninkarrak on the altar: nothing of it survives and her form is not known. Here a seated figure in the dress of goddesses in
// Old Babylonian art (a tiered, flounced robe, a horned crown), gilded, stands for it; the dog, her animal, is the excavated find beside it.
{ const G = new THREE.Group(), gold = M(0xd4aa48, { metalness: 0.85, roughness: 0.28 }), lapis = M(0x1c2a5a, { roughness: 0.45 }), robeM = M(0xe8e0cc, { roughness: 0.6 }), band = M(0xb8902e, { metalness: 0.6, roughness: 0.4 });
  const L = { role: "woman", s: 0.95, robe: false, shawl: true, veil: false, beads: true, sandals: true }, P = poseOf("sit", 0, 0); Object.assign(P, { aR: -0.7, eR: -1.2, aL: -0.6, eL: -1.1 });
  const out = []; partMatrices(0, 0, 0, 0, L, P, out); const matFor = pn => /^(leg|shin|arm|fore|hand|head|torso)/.test(pn) ? gold : /hair|bun|brows/.test(pn) ? lapis : pn === "eyes" ? M(0x101010) : pn === "eyeW" ? M(0xf0ece0) : /shawl|belt|beads|hem/.test(pn) ? band : /shoe/.test(pn) ? gold : robeM;
  PARTS.forEach((pn, k) => { if (out[k] === ZEROM) return; const m = new THREE.Mesh(PGEO[pn] || PG[pn], matFor(pn)); m.applyMatrix4(out[k]); m.castShadow = true; G.add(m); });
  const head = out[PARTS.indexOf("head")], crown = new THREE.Group(); crown.add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.12, 14), gold)); crown.children[0].position.y = 0.06;
  for (let k = 0; k < 2; k++) for (const sx of [-1, 1]) { const hn = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.011, 4, 10, Math.PI * 0.75), gold); hn.position.set(sx * 0.06, 0.03 + k * 0.06, 0.03); hn.rotation.set(0, Math.PI / 2, sx > 0 ? -0.2 : Math.PI + 0.2); crown.add(hn); }
  crown.applyMatrix4(new THREE.Matrix4().copy(head).multiply(new THREE.Matrix4().makeTranslation(0, 0.755, -0.006))); G.add(crown);
  const seat = new THREE.Mesh(BOX_G, KM.wood); seat.scale.set(0.6, 0.45, 0.55); seat.position.set(0, 0, -0.08); G.add(seat);
  G.position.set(AC.x + NINK.altar[0], FY + 1.0, AC.z + NINK.altar[1]); G.rotation.y = NINK.face; G.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(G); }
// a lamp burning in the cella, before the goddess
const NINK_LIGHT = new THREE.PointLight(0xffb070, 0, 12, 1.6); NINK_LIGHT.position.set(AC.x + NINK.altar[0] + 1.6, FY + 2.0, AC.z + NINK.altar[1]); scene.add(NINK_LIGHT);
// ---------- the people: who is where, doing what, on a spring morning ----------
const NC = IS_HEADSET ? 280 : 440, crowd = new Crowd(NC), AG = [];
function agent(role, o) { if (AG.length >= NC) return null; const i = AG.length, L = looks(i, role); crowd.look(i, L); const A = { i, L, role: L.role, h: 0, kind: "stand", ph: i * 1.7, shown: false, ...o };
  if (A.y === undefined) A.y = standH(A.x, A.z, A.yHint ?? terrainH(A.x, A.z) + 0.5); AG.push(A); return A; }
// walkers go back and forth along a path (a list of points), at a walking pace
const walker = (role, path, o = {}) => { const P = line(path), L = path.slice(1).reduce((s, p, k) => s + Math.hypot(p[0] - path[k][0], p[1] - path[k][1]), 0); return agent(role, { x: path[0][0], z: path[0][1], path, plen: L, s: (o.s0 ?? Math.random()) * L, sp: 1.1 + Math.random() * 0.35, kind: o.kind || "walk", back: o.back || "walk", ...o }); };
function pathAt(path, s) { for (let k = 1; k < path.length; k++) { const [ax, az] = path[k - 1], [bx, bz] = path[k], l = Math.hypot(bx - ax, bz - az); if (s <= l || k === path.length - 1) { const f = clampN(s / l, 0, 1); return [ax + (bx - ax) * f, az + (bz - az) * f, Math.atan2(bx - ax, bz - az)]; } s -= l; } return [...path[0], 0]; }

{ const R = seeded(2024), at = ([x, z]) => [AC.x + x, AC.z + z];
  // the temple of Ninkarrak: a priest at the altar, one by the hearth; people at prayer in the courtyard; a pupil scribe in the sacristy
  // with the practice tablets; a servant grinding grain in the service rooms
  { const [x, z] = at(NINK.altar); agent("priest", { x: x + 1.6, z: z, y: FY, kind: "pray", h: NINK.face + Math.PI }); const [hx, hz] = at(NINK.hearth); agent("priest", { x: hx + 1.0, z: hz + 0.4, y: FY, kind: "talk", h: -1.2 });
    for (let k = 0; k < 3; k++) agent(k === 1 ? "woman" : "man", { x: hx - 1.5 + k * 1.1, z: hz - 1.8, y: FY, kind: k === 1 ? "pray" : "bow", h: NINK.face + Math.PI });
    const [sx, sz] = at(NINK.sacristy); agent("scribe", { x: sx, z: sz + 0.75, y: FY + 0.0, kind: "write", h: Math.PI });
    const [gx, gz] = at(spotIn("T8", R, 0.6)); agent("woman", { x: gx, z: gz, y: FY, kind: "kneel", h: R() * TAU }); }
  // the house of Puzurum: Puzurum, his cylinder seal at his neck; the household at the hearth and the oven; a child
  { const [cx, cz] = at(PUZ.hearth), [ox, oz] = at(PUZ.oven); agent("scribe", { x: cx + 1.4, z: cz + 1.2, y: FY, kind: "talk", h: -2.2 }); agent("woman", { x: cx + 0.55, z: cz, y: FY, kind: "kneel", h: -Math.PI / 2 });
    agent("woman", { x: ox - 0.7, z: oz, y: FY, kind: "knead", h: Math.PI / 2 }); agent("child", { x: cx + 2.4, z: cz - 0.6, y: FY, kind: "sitground", h: 1 }); }
  // the plaza and the streets: people coming and going; at the gate and the sally port, guards
  for (let k = 0; k < 10; k++) walker(null, [[AC.x + 6 + R() * 4, AC.z + 20 + R() * 4], [AC.x - 30, AC.z + 30], [Math.cos(GATE.a) * 230 + 20, Math.sin(GATE.a) * 230]], { kind: R() < 0.25 ? "carry" : "walk" });
  for (let k = 0; k < 6; k++) walker(null, [[AC.x - 8, AC.z - 22], [AC.x - 20, AC.z - 60], [40, -60]]);
  for (let k = 0; k < 10; k++) walker(null, STREETS[0].P.map(([x, z]) => [x + (R() - 0.5) * 2, z + (R() - 0.5) * 2]), { kind: R() < 0.3 ? "shoulder" : "walk" });
  for (let k = 0; k < 4; k++) walker("child", [[AC.x - 4, AC.z + 18], [AC.x + 8, AC.z + 28]], { sp: 1.6 });
  for (const s of [-1, 1]) { const a = GATE.a + s * 0.012; agent("soldier", { x: Math.cos(a) * 306, z: Math.sin(a) * 306, kind: "guard", h: -GATE.a + Math.PI / 2 }); }
  agent("soldier", { x: Math.cos(SALLY.a) * 308, z: Math.sin(SALLY.a) * 308 + 1.6, kind: "guard", h: Math.PI / 2 });
  // the houses: women grinding and baking in courtyards, spinning; men at their doors; someone on a roof (all part of the reconstructed town)
  for (const H of HOUSES) { if (R() > 0.2) continue; const ccx = (H.cx0 + H.cx1) / 2, ccz = (H.cz0 + H.cz1) / 2, r = H.court ? R() : 0.7 + R() * 0.3;
    if (r < 0.35) agent("woman", { x: ccx + 0.8, z: ccz - 0.45, kind: "kneel", h: 0, y: H.fy }); else if (r < 0.55) agent("woman", { x: ccx + 0.6, z: ccz + 0.6, kind: "knead", h: Math.PI / 2, y: H.fy }); else if (r < 0.7) agent("woman", { x: ccx - 0.8, z: ccz, kind: "spin", h: R() * TAU, y: H.fy });
    else if (r < 0.85) { const [dx, dz] = H.dp; agent("man", { x: dx, z: dz, kind: "talk", h: R() * TAU }); agent(R() < 0.5 ? "man" : "elder", { x: dx + 0.9, z: dz + 0.5, kind: "talk", h: R() * TAU }); }
    else { const rx = H.court ? H.x0 + 1.2 : (H.x0 + H.x1) / 2, rz = H.court ? H.z0 + 1.2 : (H.z0 + H.z1) / 2; agent(R() < 0.5 ? "woman" : "child", { x: rx, z: rz, kind: "sitground", h: R() * TAU, y: standH(rx, rz, 99) }); } }
  // outside the walls: reapers in the barley (it ripens in April and May), shepherds with the flocks, gardeners
  let reap = 0; for (let k = 0; k < 4000 && reap < 14; k++) { const a = R() * TAU, r = 420 + R() * 500, x = Math.cos(a) * r, z = Math.sin(a) * r; if (landUse(x, z) !== "barley") continue; for (let q = 0; q < 2; q++) agent(q ? "woman" : "worker", { x: x + q * 2.5, z: z + q * 0.6, kind: "reap", h: R() * TAU }); reap += 2; }
  for (const [x, z] of FLOCKS) agent("worker", { x: x + 12, z: z - 6, kind: "guard", h: R() * TAU });
  for (const [x0, x1, z0, z1] of GARDENS.slice(0, 10)) agent("worker", { x: (x0 + x1) / 2, z: (z0 + z1) / 2, kind: "hoe", h: R() * TAU }); }

const SHOW_R = IS_HEADSET ? 140 : 260;
function peopleStep(dt, t) { for (const A of AG) { if (A.path) { A.s += A.sp * dt * (A.dir || 1); if (A.s > A.plen) { A.s = A.plen; A.dir = -1; } else if (A.s < 0) { A.s = 0; A.dir = 1; } const [x, z, h] = pathAt(A.path, A.s); A.x = x; A.z = z; A.h = (A.dir || 1) > 0 ? h : h + Math.PI; A.y = standH(x, z, A.y + 0.5); A.cur = (A.dir || 1) > 0 ? A.kind : A.back; }
    const d = Math.hypot(A.x - P_.x, A.z - P_.z); if (d > SHOW_R) { if (A.shown) { crowd.hide(A.i); A.shown = false; } continue; }
    A.shown = true; crowd.set(A.i, A.x, A.y, A.z, A.h, A.cur || A.kind, t + A.ph, A.path ? 1 : 0); }
  crowd.done(); }


// ---------- look and learn: no signs in the world; look at a thing (or point at it) and press E (or the trigger) to read about it ----------
// known: excavated or written; inferred: from evidence elsewhere (Mari, the Middle Euphrates) or a specialist's reading; reconstructed: how
// it may have looked, where the evidence runs out. Sources: B83 = Buccellati, Terqa: An Introduction to the Site (1983); L82 = Liggett,
// NEASB 19 (1982); R84 = Rouault, L'Archive de Puzurum, Terqa Final Reports 1 (1984); KS77 = Kelly-Buccellati and Shelby, TPR 4 (1977).
const INFO = [];
const info = (name, lx, y, lz, r, tag, text, world = false) => INFO.push({ name, x: world ? lx : AC.x + lx, y, z: world ? lz : AC.z + lz, r, tag, text });
{ const c = n => roomOf(n).c, Y = FY;
  info("The temple of Ninkarrak", c("T2")[0], Y + 4, c("T2")[1], 9, "known", "The temple of Ninkarrak, goddess of healing, in its third phase, built under King Kashtiliashu about 1690 BC (middle chronology). Its plan here is traced wall for wall from the excavators' plan. You enter from the plaza on the south into an entry room, turn left into the courtyard, and face the cella beyond it: the 'bent axis' approach of Mesopotamian temples. Behind lie the service rooms. The identification as Ninkarrak's is probable rather than certain. (L82, B83, R84.)");
  info("The half-columns of the facade", -1, Y + 2.5, 12.5, 6, "known", "The whole southern facade, toward the plaza, was decorated with semi-engaged columns built of mould-made half-round bricks, plastered. They are still visible in the excavated walls. Their height here is reconstructed. (L82, B83.)");
  info("The courtyard and its hearth", c("T2")[0], Y + 0.3, c("T2")[1], 2.5, "known", "The ceremonial courtyard, with a hearth in its centre and low benches along the walls (benches line the entry room too). Its floor was a thick, plastered surface. Whether the courtyard was open to the sky is not known; here it is. (L82.)");
  info("The cella", c("T3")[0], Y + 2.5, c("T3")[1], 4, "known", "The cella, the goddess's room: a large altar for her statue (only its base survived medieval pits), a doorway with stepped recesses ('rabbeted') on its jambs, and semi-engaged columns beside the door, all plastered and whitewashed. (L82, B83.)");
  info("The image of the goddess", NINK.altar[0], Y + 1.6, NINK.altar[1], 1.6, "reconstructed", "The statue of Ninkarrak stood on the altar; nothing of it was found. Her form is not known. This simple image stands for it; the dog, her animal, is what the excavators found beside the altar.");
  info("The bronze dog", NINK.altar[0] + 0.95, Y + 0.4, NINK.altar[1] + 0.25, 0.8, "known", "A small bronze figure of a seated dog wearing a collar, mounted on a spike to stand on a base, found in the cella next to the altar. The dog is the symbol of the goddess of healing, Ninkarrak (Gula in Akkadian): one of the clues to whose temple this was. (L82, B83.)");
  info("The hoard of beads", NINK.altar[0] + 1.1, Y + 0.15, NINK.altar[1] - 0.55, 0.8, "known", "Here, a few feet from the altar, a small bag had been left on the floor and forgotten: 6,737 beads, over 10 pounds of them, in a bag about 10 inches across. Carnelian and agate, lapis lazuli, rock crystal, hematite, gypsum and frit; a few shaped as ducks, frogs and a cow; and seven scarabs of Egyptian type. (B83, L82.)");
  info("The sacristy and its tablets", NINK.sacristy[0], Y + 0.7, NINK.sacristy[1], 2, "known", "A small room beside the cella. Here, and in the cella, lay tablets of this phase: practice mathematical texts, and many blank tablets ready for use, signs that scribes were trained in the temple. (L82.)");
  info("Room 5 and its tables", c("T5")[0], Y + 1, c("T5")[1], 3, "known", "A large chamber off the courtyard, reached through a doorway with a corbelled arch (later bricked up). Inside, east of the door, two square tables of mud brick about 80 cm high, plastered, one with a step to a narrow partition. (L82.)");
  info("Bones and bronze tools", c("T7")[0], Y + 0.3, c("T7")[1], 3, "known", "In this service room, a heap of sheep and goat bones and bronze tools, among them a saw with an antler handle: remains of sacrifice and of the temple's work. Elsewhere in the service rooms were a grindstone, an oven, and a tripod offering bowl of stone. (L82.)");
  info("The list of offerings", c("T2")[0], Y + 0.1, c("T2")[1], 1.5, "known", "A small tablet found on the floor before an arched doorway, pierced at the top to be hung up: a list of personal names with Ninkarrak named first and then 'king', dated by a year-name of Kashtiliashu. (L82, B83.)");
  info("The alley", 2.8, Y + 2, -3.2, 5, "known", "An alley ran between the temple and a row of private houses. The house of Puzurum had no doorway onto it; the temple had at most a service door. (B83, R84.)");
  info("The house of Puzurum", 9, Y + 2, -7, 6, "known", "The house of Puzurum son of Namishum, a man of middle rank who bought houses and land round Terqa. A central courtyard where most of the household's work went on, and three storerooms on its north side. About half the house has since been lost to the river; the part shown east of the cliff's line is a reconstruction. It burned in a fierce fire, early in the reign of Kashtiliashu (about 1700 BC), which preserved what was inside. (B83, R84.)");
  info("The 'archive'", PUZ.archive[0], Y + 0.5, PUZ.archive[1], 2.5, "known", "Not an archive at all, the excavators say, but an 'attic': a storeroom for things out of use. About 100 pieces of tablets lay scattered with the debris, 15 well preserved: twelve tablets in all, most of them contracts in which Puzurum buys land or houses, many in clay envelopes (one in a rare double envelope), the envelopes broken open and the pieces tossed in. They name about 300 people. A broken bathtub was stored here too. (B83, R84.)");
  info("Contracts in clay envelopes", PUZ.archive[0] + 0.5, Y + 0.1, PUZ.archive[1] + 0.3, 1.2, "known", "A sale contract was written on a small pillow-shaped tablet, then sealed inside a clay envelope bearing a copy and the witnesses' seals; in a dispute the envelope was broken before a judge. The penalty for breaking a Khana contract: a fine to the palace, and hot asphalt poured on the offender's head. Most of these were dated under King Yadih-Abu (about 1725 BC). (B83, R84.)");
  info("The broken tub", PUZ.tub[0], Y + 0.6, PUZ.tub[1], 1, "known", "An oval tub of fired clay, about 68 by 78 cm and 63 cm high, stored broken in the 'attic'. (L82 and the preliminary reports.)");
  info("Out of use", PUZ.bricks[0], Y + 0.5, PUZ.bricks[1], 1.2, "known", "Also in the 'attic': mud bricks stacked without mortar, a big jar on its stand, a perforated platter, jar stoppers, a fragment of a clay model cart, a stone mortar (perhaps reused as a door socket), a burnt wooden panel (perhaps the door), a perforated stone disc, barley, and two half-round installations full of ash. Some 5,000 sherds, 500 bones and 500 stones came out of its fill. (TPR 10.)");
  info("The hematite duck", PUZ.archive[0], Y + 0.05, PUZ.archive[1], 0.6, "known", "A weight of polished hematite in the shape of a duck, under 2 cm long: a merchant's or a household's weight for silver. Also in this room: a silver crescent, deer antler, tokens, lids, bullae and tags. (L82.)");
  info("The pantry", c("P3")[0], Y + 0.5, c("P3")[1], 2.5, "known", "The small room nearest the river, only two of its walls left, the rest lost with the cliff. On a floor of a little over 3 square metres lay 76 things, mostly pots, intact where they had stood, all burnt in the fire: big jars on ring stands, small jars, bottles, bowls, goblets nested round a jar, a flask, grindstones, a clay stopper, a bronze pin. They are placed here from the excavators' sketch plan of the floor; each is drawn from the type drawings of the pots, at its catalogued size. Found in 1976, they became the type collection for Khana pottery: wheel-made, pale yellow to white, mostly plain, now and then with combed bands or wavy lines. Under the floor a baby had been buried in a pot. (TPR 1, fig. 7; KS77; B83.)");
  info("The flask", PUZ.spheroid[0], Y + 0.4, PUZ.spheroid[1], 0.8, "known", "A big flask, 50 cm across, lentoid: thrown on the wheel in two halves joined by a band, with a narrow neck and a double handle. It lay on its side, propped on a broken bowl. (TPR 4 18.)");
  info("A bowl with a jar in it", PUZ.deepbowl[0], Y + 0.35, PUZ.deepbowl[1], 0.7, "known", "A deep bowl 35 cm across, used as a container: inside it stood a tall slender jar. (TPR 4 2 and 33; TPR 1.)");
  info("Goblets round a jar", PUZ.goblets[0], Y + 0.25, PUZ.goblets[1], 0.8, "known", "A cluster of small goblets, 7-11 cm high, on button bases with tall funnel necks, nestled round a taller jar: the commonest drinking cup of the Khana period. (TPR 4 43-50; TPR 1 ills. 14-16.)");
  info("A jar of cloves", PUZ.cloves[0], Y + 0.2, PUZ.cloves[1], 0.8, "known", "In a partly overturned jar of medium size, its neck broken off: a handful of cloves. Cloves grew only in the Molucca islands of Indonesia, thousands of kilometres away: evidence of a long chain of trade reaching even a middle-class house at Terqa. (B83, L82.)");
  info("The courtyard of Puzurum's house", PUZ.hearth[0] + 1, Y + 0.4, PUZ.hearth[1] + 0.5, 3, "known", "A small hearth shaped to fit a cooking pot, an oven, and a bin of packed mud (an unbaked tablet was found inside its mud). The courtyard walls were plastered but worn by rain, and patched with mud, tablet fragments and rows of sherds. The roof debris fell up to half a metre deep. (L82.)");
  info("The lost half of the house", LOST.court[0] + 3, Y + 2, LOST.court[1] + 2, 5, "reconstructed", "East of the line of today's cliff, the river has taken the rest of the house. Its layout here (the courtyard completed, two rooms beyond, the street door on the east) is a reconstruction, on the pattern of the excavated part and of village houses of the region.");
  info("The plaza and its trough", 3, Y + 0.6, 24, 6, "known", "The plaza onto which the temple opened: its ground a greenish organic deposit, a stone trough or pool draining west. (L82.) Its extent, and the trough's form, are reconstructed.");
  info("The building across the plaza", 3, Y + 2.5, 40, 9, "inferred", "Public buildings stood across the plaza, facing the temple; in them, a ceremonial double axe and a bronze scimitar inscribed with the goddess's name. Built under Kashtiliashu like the temple (B83, L82). Only parts were excavated: this building's plan is conjectural.");
  info("The city walls", Math.cos(Math.PI * 0.3) * 318, TOWN + 4, Math.sin(Math.PI * 0.3) * 318, 30, "known", "Three rings of mud brick, each built against the last, about 20 m thick in all (inner 5-6 m, middle 9-10 m, outer 4-6.5 m), on rows of boulders, with towers and a moat. Built about 2900-2700 BC, the largest early wall known in Syria and Mesopotamia, and still in regular use, repaired, in the Khana period. Their height then is not known; they stand some 6 m today. (B83, 'The First Eight Seasons'.)", true);
  info("The sally port", Math.cos(SALLY.a) * 312, TOWN + 1.5, Math.sin(SALLY.a) * 312, 4, "known", "A narrow passage into the wall, built of stone and topped by a large stone lintel, found in Area D on the west. No main gate has yet been found. (L82.)", true);
  info("The gate", Math.cos(GATE.a) * 315, TOWN + 3, Math.sin(GATE.a) * 315, 8, "reconstructed", "No gate of Terqa has been found. The excavators expected one between Areas A and B, on the south; it is put there, in conjectural form.", true);
  info("The moat", Math.cos(Math.PI * 0.25) * 347, PLAIN, Math.sin(Math.PI * 0.25) * 347, 20, "known", "A wide moat ringed the walls; its slopes held pottery of the early third millennium. Its width and depth here are reconstructed. (B83.)", true);
  info("The Euphrates", riverX(132) - 40, 1, 132, 120, "reconstructed", "The river ran past Terqa then as now, carrying the boats of the Middle Euphrates; but it has since moved west and destroyed perhaps half of the ancient city. Where its bed lay about 1700 BC is not known; here it is put beyond the walls.", true); }
const NEAR_INFO = [
  { name: "A house of the town", tag: "reconstructed", test: (x, z) => houseAt(x, z) || houseAt(x + 1, z) || houseAt(x - 1, z) || houseAt(x, z + 1) || houseAt(x, z - 1), text: "Terqa's plan beyond the excavated areas is not known: the modern town of Ashara covers most of the mound. These houses follow the Old Babylonian town of Haradum, 90 km downstream, dug almost whole (Kepinski-Lecomte 1992), and Puzurum's house here: houses built wall to wall in blocks between narrow lanes, one street door into a vestibule, rooms on two or three sides of a court, walls of square mud bricks plastered with mud, flat roofs reached by a ladder; in the court a bread oven, a hearth, a bench, jars sunk in the floor; a storeroom for the jars and the family's tablets. Their number, size and the lanes between them are a reconstruction." },
  { name: "Date palms", tag: "inferred", test: (x, z) => landUse(x, z) === "palms", text: "Dates were found among the plant remains at Terqa; palms grew on the floodplain by the river and along the canals." },
  { name: "Barley", tag: "known", test: (x, z) => landUse(x, z) === "barley", text: "Barley, wheat, legumes and oilseeds are among the plant remains from Terqa. Barley, sown in autumn and watered from the canals, ripens in April and May." },
  { name: "Sheep and goats", tag: "known", test: (x, z) => FLOCKS.some(([fx, fz]) => Math.hypot(fx - x, fz - z) < 40), text: "Sheep and goats: their bones lay heaped in the temple's service room. The flocks grazed the fallow and the steppe." }];
// ---------- sound: the river, the wind in the palms, the town, the animals and birds, each sound from where it is ----------
// The birds and animals, the water at the bank and the wind in the palms are real recordings (SAMPLES; credits on the title card), today's
// birds of the Middle Euphrates standing in for those of the time; the river's rush, the town's murmur and the work are made here.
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
  const SVOL = { sparrow: 0.45, crow: 0.6, hoopoe: 0.55, swift: 0.35, warbler: 0.6, francolin: 0.8, heron: 0.6, egret: 0.5, kingfisher: 0.55, beeeater: 0.45, frog: 0.5, sheep: 0.6, goat: 0.6, cow: 0.9, dog: 0.55, donkey: 0.9 };
  function call(kind, x, y, z, vol = 1, ref = 6) { if (!ctx || muted) return; const t = ctx.currentTime + 0.02; if (SAMPLES.has(kind)) return void SAMPLES.play(ctx, kind, at(x, y, z, vol * (SVOL[kind] ?? 0.6), ref), t); if (CALLS[kind]) CALLS[kind](at(x, y, z, vol, ref), t); }
  function init() { if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; } try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    SAMPLES.load(ctx).then(() => { for (const k of ["lapping", "palms"]) { const g = gain(0); g.connect(outBus); SAMPLES.loop(ctx, k, g); beds["rec_" + k] = g; } });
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
    const x = P_.x, z = P_.z, y = P_.y, bw = bankW(z), dWater = Math.min(Math.abs(x - bw), Math.abs(x - riverX(z) - RIVER_HW)), lu = landUse(x, z), city = lu === "city", hall = inRoom("T3", x, z) || inRoom("T4", x, z);
    let roofed = false; { const L2 = SURF_GRID.get(sgKey(Math.floor(x / 20), Math.floor(z / 20))); if (L2) for (const S of L2) if (x >= S.x0 && x <= S.x1 && z >= S.z0 && z <= S.z1 && surfTop(S, x, z) > y + 1.8) { roofed = true; break; } }
    outLP.frequency.setTargetAtTime(roofed ? 1400 : 18000, ctx.currentTime, 0.2); set(verbSend, hall ? 0.6 : 0, 0.3);
    // the river is loud at the quay, a steady rush on the bluff above, faint in the town's lanes; the town's walls shelter it
    const rv = Math.exp(-Math.max(0, dWater - 3) / 60) * (city ? 0.35 : 1) * (y > 8 && !city ? 0.8 : 1); set(beds.river, 0.025 * rv, 0.8); set(beds.riverLow, 0.02 * rv, 0.8); set(beds.lap, beds.rec_lapping ? 0 : dWater < 12 ? 0.05 * (0.6 + 0.4 * Math.sin(ctx.currentTime * 1.3) * Math.sin(ctx.currentTime * 0.47)) : 0, 0.3); if (beds.rec_lapping) set(beds.rec_lapping, 0.55 * Math.exp(-Math.max(0, dWater - 2) / 14) * (roofed ? 0.3 : 1), 0.4);
    if (rv > 0.15 && R() < dt * 3 * rv) { const gx = bankW(z) + 2 + R() * 25, gz = z + (R() - 0.5) * 60; call("gurgle", gx, 0.1, gz, 0.6 * rv, 4); }
    gustT -= dt; if (gustT <= 0) { gustT = 1.5 + R() * 4; gust = 0.35 + R() * 0.65; } const open = city ? 0.4 : 1;
    let palms = 0; if (palmCrowns.count) for (const [px, pz] of PALMS_NEAR()) if (Math.abs(px - x) < 50 && Math.abs(pz - z) < 50) palms++;
    set(beds.wind, (0.05 + (y > 15 ? 0.04 : 0)) * open * gust, 1.2); if (beds.rec_palms) { set(beds.palms, 0, 0.8); set(beds.rec_palms, Math.min(0.3, palms * 0.02) * (0.5 + 0.5 * gust) * (roofed ? 0.3 : 1), 1.2); } else set(beds.palms, Math.min(0.06, palms * 0.004) * gust, 0.8); set(beds.reeds, lu === "reeds" || dWater < 25 ? 0.02 * gust : 0, 0.8);
    let near = 0; for (const A of AG) if (A.shown && Math.abs(A.x - x) < 30 && Math.abs(A.z - z) < 30) near++; const mur = Math.min(1, near / 12); set(beds.murmur, 0.05 * mur, 0.3); set(beds.murmur2, 0.04 * mur, 0.3);
    const roll = rate => R() < rate * dt, bird = (kind, rate, ok, vol = 1, h = 4) => { if (roll(rate)) { const s = spot(12, 90, ok); if (s) call(kind, s[0], terrainH(s[0], s[1]) + h * (0.5 + R()), s[1], vol); } };
    const nearRiver = (sx, sz) => Math.abs(sx - bankW(sz)) < 60 || Math.abs(sx - riverX(sz) - RIVER_HW) < 60;
    const reedy = Math.max(rv, lu === "reeds" ? 1 : 0), fields = lu === "barley" || lu === "fallow" || lu === "steppe" ? 1 : 0;
    bird("sparrow", 0.12 * (city ? 1 : 0.4), null, 1, 3); bird("crow", 0.012, null, 1, 10); bird("swift", city ? 0.04 : 0.015, null, 1, 25); bird("hoopoe", city ? 0.004 : 0.008, null, 1, 1.5);
    bird("beeeater", 0.02 * rv, nearRiver, 1, 20); bird("kingfisher", 0.025 * rv, nearRiver, 1, 1.5); bird("heron", 0.01 * rv, nearRiver, 1, 2); bird("egret", 0.008 * rv, nearRiver, 1, 3);
    bird("warbler", 0.08 * reedy, nearRiver, 1, 1.5); bird("frog", 0.04 * reedy, nearRiver, 1, 0.1); bird("francolin", 0.012 * (city ? 0.1 : fields + 0.3), null, 1, 0.5);
    // the animals: the nearest of each kind calls now and then
    if (roll(0.025)) { const DL = Object.keys(KIT).filter(k => k.startsWith("b:donkey")).flatMap(k => KIT[k].list); const D = DL.reduce((b, p) => !b || Math.hypot(p[0] - x, p[2] - z) < Math.hypot(b[0] - x, b[2] - z) ? p : b, null); if (D && Math.hypot(D[0] - x, D[2] - z) < 150) call("donkey", D[0], D[1] + 1.3, D[2], 1); }
    if (roll(0.05)) { const F2 = FLOCKS.find(([fx, fz]) => Math.hypot(fx - x, fz - z) < 120); if (F2) call(R() < 0.6 ? "sheep" : "goat", F2[0] + (R() - 0.5) * 20, terrainH(F2[0], F2[1]) + 0.6, F2[1] + (R() - 0.5) * 20); }
    if (city && roll(0.012)) { const s = spot(20, 90); if (s) call("dog", s[0], terrainH(s[0], s[1]) + 0.6, s[1]); }
    // people: someone near you speaks; in the inn, talk and laughter; querns in the courtyards; dough slapped on the ovens
    if (roll(0.6 * Math.min(1, near / 6))) { let pick = null; for (let k = 0; k < 6 && !pick; k++) { const A = AG[(R() * AG.length) | 0]; if (A && A.shown && Math.hypot(A.x - x, A.z - z) < 35) pick = A; } if (pick) call(pick.role === "child" ? "child" : pick.role === "woman" ? "woman" : "man", pick.x, pick.y + 1.5, pick.z, 1, 3); }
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
const START = { x: AC.x + 3.5, z: AC.z + 23, lx: AC.x - 1, lz: AC.z + 10 };   // on the plaza, facing the temple's facade
const P_ = { x: START.x, z: START.z, y: AC_FY }; let yaw = Math.atan2(-(START.lx - START.x), -(START.lz - START.z)), pitch = 0.1, started = false, vrYaw = 0;
const keys = {}, POINTER = { on: true };
// can you step there? not into a wall, not over the edge of the ramp, not into deep water
function blocked(x, z, y) { if (wallBlocks(x, z) && y < 40) return true; if (acTop(x, z) > y + 0.65) return true; if (solidTop(x, z) > y + 0.65) return true; if (terrainH(x, z) < -0.85 && standH(x, z, y) < -0.85) return true; return false; }
function teleport(x, z, lx, lz, y) { P_.x = x; P_.z = z; P_.y = y ?? standH(x, z, terrainH(x, z) + 0.5); yaw = Math.atan2(-(lx - x), -(lz - z)); pitch = 0.05; if (renderer.xr.isPresenting) { vrYaw = yaw; } NET.follow = false; updateGround(x, z, 99); palmStep(true); plantAt = [1e9, 1e9]; drawButtons(); }
const lp = (n, dx = 0, dz = 0) => { const c = roomOf(n).c; return [AC.x + c[0] + dx, AC.z + c[1] + dz]; };
const PLACES = [["The plaza before the temple", START.x, START.z, START.lx, START.lz, AC_FY], ["The temple courtyard", ...lp("T2", 1.5, -1.5), ...lp("T3"), AC_FY], ["The cella of Ninkarrak", ...lp("T3", 0.8, 0), AC.x + NINK.altar[0], AC.z + NINK.altar[1], AC_FY],
  ["The sacristy", ...lp("T4"), AC.x + NINK.sacristy[0], AC.z + NINK.sacristy[1], AC_FY], ["Room 5", ...lp("T5"), ...lp("T5a"), AC_FY], ["The alley", AC.x + 1.5, AC.z - 4, AC.x + 9, AC.z - 12, AC_FY],
  ["The courtyard of Puzurum", AC.x + PUZ.hearth[0] + 2.4, AC.z + PUZ.hearth[1] + 1.2, AC.x + PUZ.hearth[0], AC.z + PUZ.hearth[1], AC_FY], ["Puzurum's 'archive'", ...lp("P1"), AC.x + PUZ.archive[0], AC.z + PUZ.archive[1], AC_FY], ["The pantry and the cloves", ...lp("P3"), AC.x + PUZ.cloves[0], AC.z + PUZ.cloves[1], AC_FY],
  ["The walls, from the moat", Math.cos(Math.PI * 0.3) * 362, Math.sin(Math.PI * 0.3) * 362, 0, 0], ["The sally port", Math.cos(SALLY.a) * 303, Math.sin(SALLY.a) * 303, Math.cos(SALLY.a) * 340, 0], ["The gate (conjectural)", Math.cos(GATE.a) * 372, Math.sin(GATE.a) * 372, 0, 0],
  ["The fields", Math.cos(Math.PI * 0.7) * 560, Math.sin(Math.PI * 0.7) * 560, 0, 0], ["The river", bankW(132) - 10, 132, bankW(132) + 200, 132]];
function goPlace(k) { const [name, x, z, lx, lz, y] = PLACES[k]; teleport(x, z, lx, lz, y); if (/archive|pantry|sacristy/.test(name)) pitch = -0.55; say(`<b>${name}</b>`, 3); }
const ROOM_G = Object.fromEntries(AREA_C.rooms.map(r => [r.name, grow(r.poly, 0.7)]));   // the rooms' outlines out to the walls' middle
const inRoom = (n, x, z) => inPoly(x - AC.x, z - AC.z, ROOM_G[n]);
// indoors (under a roof): you carry an oil lamp, as people did; rooms had no windows and were lit by their doorways and by lamps
const LAMP = new THREE.PointLight(0xffc488, 0, 9, 1.4); LAMP.position.set(0.25, -0.35, -0.2); camera.add(LAMP);
function indoors(x, z, y) { for (const r of AREA_C.rooms) if (r.name !== "T2" && inRoom(r.name, x, z)) return true; const H = houseAt(x, z); if (H && y < H.fy + 2) return !(H.court && x > H.cx0 && x < H.cx1 && z > H.cz0 && z < H.cz1); const lx = x - AC.x, lz = z - AC.z; return false; }
function district(x, z, y) { const R2 = { T1: "in the temple's entry room", T2: "in the courtyard of the temple of Ninkarrak", T3: "in the cella of Ninkarrak, before the altar", T4: "in the temple's sacristy", T5: "in room 5 of the temple", T5a: "in room 5 of the temple",
    T7: "in the temple's service rooms", T8: "in the temple's service rooms", T9: "in the temple's service rooms", T10: "in the temple's service rooms", T11: "in the temple's service rooms", P1: "in Puzurum's storeroom, the 'archive'", P2: "in a storeroom of Puzurum's house", P3: "in Puzurum's pantry", B1: "in the house next to Puzurum's" };
  for (const r of AREA_C.rooms) if (inRoom(r.name, x, z)) return R2[r.name] || "in Area C";
  const lx = x - AC.x, lz = z - AC.z; if (Math.hypot(lx - LOST.court[0], lz - LOST.court[1]) < 7 && lx > 9) return "in Puzurum's house (this part reconstructed)"; if (lx > -2 && lx < 12 && lz > -16 && lz < 2) return "in the alley between the temple and the houses";
  if (x > PLAZA.x0 && x < PLAZA.x1 && z > PLAZA.z0 && z < PLAZA.z1) return "on the plaza before the temple";
  const lu = landUse(x, z); if (lu === "city") { const H = houseAt(x, z); if (H) return y > H.fy + 2 ? "on a roof (the town is reconstructed)" : "in a house (the town is reconstructed)"; return "in the streets (the town is reconstructed)"; }
  if (lu === "wall") return "in the walls"; if (lu === "glacis") return "outside the walls, by the moat"; if (lu === "water") return "in the river"; return { palms: "in a palm grove", barley: "in the barley", fallow: "on the fallow", reeds: "in the reeds", steppe: "on the steppe" }[lu] || "in the valley"; }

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
  say("Terqa, capital of the land of Hana, a spring morning in the reign of King Kashtiliashu, about 1700 BC. You stand on the plaza before the temple of Ninkarrak; across the alley beyond it is the house of Puzurum. Both are as the excavators found them. Look at anything and press <b>E</b> to read about it; the menu below takes you to each quarter.", 14); }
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
buildGeometry(); buildPrisms(); buildKits(); geoLod(true);
// the small things are drawn only near you
const KIT_R = IS_HEADSET ? 170 : 340; let kitT = 0; function kitLod() { if ((kitT -= 1) > 0) return; kitT = 20; for (const k in KIT) { const K = KIT[k]; if (K.im && K.near) K.im.visible = Math.hypot(K.cx - P_.x, K.cz - P_.z) < (K.town ? NEAR_R + 34 : KIT_R + 70); } }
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
  BOATS[0].G.position.z = -300 + ((t * 1.2) % 900); BOATS[0].G.position.x = riverX(BOATS[0].G.position.z) + 30;   // the boat under way drifts downstream with the current
  waterMat.normalMap.offset.set(t * 0.004, t * 0.012); water.position.x = Math.round(P_.x / 400) * 400; water.position.z = Math.round(P_.z / 400) * 400;
  sky.position.copy(rig.position); sun.position.copy(rig.position).addScaledVector(SUN_DIR, 200); sun.target.position.copy(rig.position);
  NINK_LIGHT.intensity = Math.hypot(P_.x - NINK_LIGHT.position.x, P_.z - NINK_LIGHT.position.z) < 30 ? 9 * (0.9 + 0.1 * Math.sin(t * 9)) : 0;
  { const on = indoors(P_.x, P_.z, P_.y); LAMP.intensity += ((on ? 5 * (0.92 + 0.08 * Math.sin(t * 11) * Math.sin(t * 7.3)) : 0) - LAMP.intensity) * Math.min(1, dt * 4); }
  netStep(dt); SOUND.step(dt); kitLod(); geoLod();
  lookT -= dt; if (lookT <= 0) { lookT = 0.15; LOOK = started ? pickInfo() : null; }
  cardT -= dt; if (cardT <= 0 && CARD.style.display !== "none") { CARD.style.display = "none"; cardText = ""; }
  hudT -= dt; if (hudT <= 0) { hudT = 0.25; if (!vr && started) HUD.innerHTML = `<b>Terqa, land of Hana · about 1700 BC, under King Kashtiliashu</b> · ${district(P_.x, P_.z, P_.y)}<br>` + (LOOK ? `<span style="color:#e8c86a">E: read about <b>${LOOK.name}</b></span>` : `<span style="color:#c8b898">look at something to read about it</span>`)
      + (NET.av?.seen ? ` · <span style="color:#${(NET.role === "host" ? NET_COL.guest : NET_COL.host).toString(16)}">your partner is ${NET.av.dist.toFixed(0)} m away</span>` : "") + `<br><span style="color:#a89878;font-size:12.5px">WASD walk · drag to look · shift run · E read · 1-9 places · M sound${NET.role ? " · V mic" : ""}${NET.role === "guest" ? " · F follow guide" : ""}</span>`;
    if (vr) drawWrist(); }
  renderer.render(scene, camera); });
