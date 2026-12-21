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


