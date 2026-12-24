const PAGE_KEY = "cambrian";   // (rooms for exploring together are kept apart from other worlds')
// cambrian.js -- a day in the Cambrian: you are a biologist who has travelled back to one date, about 518 million years ago, with scuba gear,
// on the coasts and in the seas of five real places of that time. Built into cambrian.html by build.py; the world is generated without end
// (?seed=2 for another). It runs on the same engine as the Devonian page (water, shores, field guide, specimen cards, behaviour, sound,
// weather); the date, air, land and every animal follow the fossil record and the literature (see the notes by each).
const IS_HEADSET = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
const Q = new URLSearchParams(location.search), SEED = Math.max(1, Number(Q.get("seed") || 1) | 0);
const renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: !IS_HEADSET });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.xr.enabled = true;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 60000);
const rig = new THREE.Group(); rig.add(camera); scene.add(rig); camera.position.y = 1.6;
addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
const O3 = new THREE.Object3D(), clampN = THREE.MathUtils.clamp, sstepN = THREE.MathUtils.smoothstep, lerpN = THREE.MathUtils.lerp;
let s0 = (SEED * 48271) % 2147483647 || 1; const rnd = () => (s0 = (s0 * 16807) % 2147483647) / 2147483647;
const seeded = n => { let s = (Math.imul(n | 0, 2654435761) ^ (SEED * 40503)) >>> 0 || 1; return () => (s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296; };

// ---------- noise ----------
function hash(i, j) { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(SEED, 982451653)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, z) { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function fbm(x, z, n = 4) { let a = 0, f = 1, w = 0.5, s = 0; for (let k = 0; k < n; k++) { a += w * vnoise(x * f, z * f); s += w; f *= 2.03; w *= 0.5; } return a / s; }

// ---------- textures ----------
const tex = (w, h, draw, rep = [1, 1]) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const speckle = (base, n, cols, sw = 2, sh = 2) => (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let k = 0; k < n; k++) { g.fillStyle = cols[(rnd() * cols.length) | 0]; g.globalAlpha = 0.25 + rnd() * 0.4; g.fillRect(rnd() * w, rnd() * h, sw * (0.5 + rnd()), sh * (0.5 + rnd())); } g.globalAlpha = 1; };


// ---------- sky, sun, haze ----------
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { up: { value: new THREE.Color() }, hor: { value: new THREE.Color() } },
  vertexShader: "varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
  fragmentShader: "uniform vec3 up, hor; varying vec3 vp; void main(){ float y = max(vp.y, 0.0); gl_FragColor = vec4(mix(hor, up, pow(y, 0.5)), 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" });
const sky = new THREE.Mesh(new THREE.SphereGeometry(50000, 32, 16), skyMat); sky.renderOrder = -1; scene.add(sky);

// ---------- the land and the sea ----------
// No plants anywhere on land: bare rock, sand and gravel, dry braided river washes (with nothing to hold banks, rivers spread
// in wide sheets), dunes, and dark microbial crusts where the ground stays damp. At the coast a broad, gently sloping tidal flat;
// offshore a shallow muddy shelf, deepening slowly. Sea level 0 is mean sea level; the tide moves it up and down.
// Near the start (the origin) the coast runs roughly north-south, land to the west, sea to the east.
// each place you can visit is its own stretch of coast: SG holds its settings (set when you arrive)
const SG = { ox: 0, oz: 0, wetBias: 0, carbonate: false, deep: 1, mud: [0.42, 0.40, 0.33], sand: [0.66, 0.60, 0.47], land: 1, stroma: false, reef: false };
function landMask(x, z) { const r = Math.hypot(x, z);
  return fbm(x / 9000 + 31 + SG.ox, z / 9000 - 17 + SG.oz, 4) - 0.5 + 0.22 * Math.tanh(-(x + 120 * Math.sin(z / 700)) / 2500) * Math.exp(-r / 30000) + 0.03 * (fbm(x / 900, z / 900 + 4, 3) - 0.5); }
// Environments on land (no plants, so they differ by water, rock and microbes, not vegetation): a moisture field across the
// region decides dry red sand seas and gravel plains, or humid lowlands darkened by microbial mats with wet hollows; braided
// river plains run through both; bedrock uplands rise inland; tidal flats with wrinkled mats and small microbial mounds edge the sea.
const wetness = (x, z) => fbm(x / 14000 + 120 + SG.ox, z / 14000 - 60 + SG.oz, 4) + SG.wetBias;
const washW = (x, z) => Math.abs(fbm(x / 2200 + 70, z / 2200 - 30, 3) - 0.5);
// the shore changes as you walk along it: stretches of sandy beach with bars offshore, and stretches of broad, nearly level mud flats cut by
// tidal creeks (an estuary's shores are both, by turns). 0 = sand, 1 = mud.
const shoreMud = (x, z) => sstepN(fbm(x / 900 + 61 + SG.ox, z / 900 - 23 + SG.oz, 3), 0.42, 0.6);
function baseH(x, z) { const c = landMask(x, z); let h = creek(x, z, baseH0(x, z, c), c); if (c > -0.03 && c < 0.012) h -= 0.9 * tidePool(x, z, h); return h; }
// tidal creeks: meandering channels the ebbing tide scours through the flats and a little way inland, more and wider on the muddy stretches;
// they hold water at every tide, so fish come up them
function creek(x, z, h, c) { const zone = 1 - sstepN(Math.abs(c + 0.002), 0.004, 0.016); if (zone <= 0) return h;
  const mud = shoreMud(x, z), cr = Math.abs(fbm(x / 170 + 5 + SG.ox, z / 170 - 11, 3) - 0.5), ww = 0.01 + 0.028 * mud;
  if (cr >= ww) return h; const f = 1 - cr / ww; return Math.min(h, lerpN(h, -0.8 - 1.4 * mud, f * f * zone)); }
function baseH0(x, z, c) {
  if (c < 0) { const d = -c, mud = shoreMud(x, z);                                    // the sea: tidal flats, a shallow shelf, then deeper water
    let h = -lerpN(0, 3, sstepN(d, 0, 0.012 * (1 + 1.6 * mud))) - 27 * SG.deep * sstepN(d, 0.006, 0.09) - 90 * SG.deep * sstepN(d, 0.12, 0.3);   // mud flats broad and level
    h += (fbm(x / 120, z / 120 + 7, 3) - 0.5) * 1.2 * sstepN(d, 0.004, 0.03);         // a gently rolling muddy floor
    h += 1.7 * (1 - mud) * Math.pow(Math.max(0, Math.sin((x * 0.6 + z * 0.8) / 45 + 4 * fbm(x / 260, z / 260 + 3, 2))), 3) * sstepN(d, 0.003, 0.008) * (1 - sstepN(d, 0.02, 0.04));   // sandbars off the sandy stretches, bare at low tide
    return h + 0.25 * Math.sin(x * 0.9 + Math.sin(z * 0.37) * 2) * sstepN(d, 0.0, 0.01) * (1 - sstepN(d, 0.02, 0.05));   // ripple marks in the shallows
  }
  const wet = wetness(x, z), dry = 1 - sstepN(wet, 0.38, 0.5);
  let h = 0.6 + 40 * sstepN(c, 0.0, 0.25) * (0.6 + 0.8 * fbm(x / 2500 + 9, z / 2500, 3)) + 140 * sstepN(c, 0.2, 0.5) * fbm(x / 6000, z / 6000 + 3, 4);
  h += Math.pow(1 - Math.abs(2 * fbm(x / 700 + 2, z / 700 - 5, 4) - 1), 4) * 22 * sstepN(c, 0.006, 0.06) + 6 * Math.pow(fbm(x / 140 + 9, z / 140, 3), 3) * sstepN(c, 0.004, 0.03);   // rocky ridges, knolls and outcrops
  h += (2.2 + 9 * dry) * Math.max(0, Math.sin((x * 0.8 + z * 0.6) / (18 + 30 * dry) + 3 * fbm(x / 300, z / 300, 2))) * Math.max(dry * sstepN(fbm(x / 2500 + 50, z / 2500, 3), 0.42, 0.55), sstepN(fbm(x / 1800 + 50, z / 1800, 3), 0.55, 0.7)) * sstepN(c, 0.01, 0.05);   // dune fields, big in the dry country
  h -= 1.4 * sstepN(fbm(x / 90 + 40, z / 90, 3), 0.55, 0.7) * sstepN(c, 0.01, 0.04) * sstepN(wet, 0.56, 0.6);                                // wet hollows in the humid lowlands (ponds: see freshLevel)
  const w = washW(x, z), ww = 0.05 + 0.03 * (1 - dry);                              // the river's floodplain belt: a wide, flat bed of bars and banks
  if (w < ww) { const B = 0.3 + 6 * sstepN(c, 0, 0.15); h = lerpN(h, Math.min(h, B), sstepN(ww - w, 0, 0.02));
    // and down its middle the channel itself, cut below the bars, with water in it (it was a dry bed: rivers without rivers)
    const wc = RIVER_W; if (w < wc) h = Math.min(h, B - 0.15 - 1.7 * Math.sqrt(1 - (w / wc) ** 2)); }
  return h * sstepN(c, 0, 0.004); }
const RIVER_W = 0.0065;   // the channel's half-width in washW units (~20 m: a channel ~40 m across, meandering with the belt)
// tidal pools: shallow hollows in the flats, between the tides' reach, that keep their water when the tide goes out - and whatever was in it
const tidePool = (x, z, h) => sstepN(fbm(x / 34 + 17 + SG.ox, z / 34 - 9, 3), 0.6, 0.7) * sstepN(h, -0.9, -0.5) * (1 - sstepN(h, 0.7, 1.0));
// Fresh water standing above the sea: the level of the river in its channel, of a pond in a hollow, of a pool left by the tide - or
// -1e9 where there is none. The water you see, swim in and where fish live is the higher of this and the sea (the tide covers them all).
function freshLevel(x, z) { const c = landMask(x, z);
  // (each level runs on smoothly below the ground away from its water, never jumping: a jump showed as a stair-stepped shore on flat ground)
  if (c > -0.03 && c < 0.012) { const h = creek(x, z, baseH0(x, z, c), c), p = tidePool(x, z, h); return h - 0.08 - 3.6 * Math.max(0, 0.15 - p); }   // a pool left by the tide: full nearly to its rim
  if (c <= 0) return -1e9;
  const wet = wetness(x, z), w = washW(x, z), k = sstepN(c, 0, 0.004); let L = -1e9;
  if (w < RIVER_W * 3) L = (0.3 + 6 * sstepN(c, 0, 0.15) - 0.15) * k - 2 * Math.max(0, w - RIVER_W * 1.8) / RIVER_W;   // the river, at its level in the channel
  const S = 1.4 * sstepN(fbm(x / 90 + 40, z / 90, 3), 0.55, 0.7) * sstepN(c, 0.01, 0.04) * sstepN(wet, 0.56, 0.6); if (S > 0.05) L = Math.max(L, baseH(x, z) + S - 0.45);   // a pond in a hollow
  return L; }
const waterLevel = (x, z) => Math.max(SEA, freshLevel(x, z));
function biomeAt(x, z) { const c = landMask(x, z), h = baseH(x, z);
  if (c < 0) { if (h > -0.3) return "tidal"; if (h < -50) return "deep"; if (h > -8) return "shoal"; return "delta"; }
  if (h < 1.6 && c < 0.01) return "tidal"; if (h > 45) return "upland"; if (washW(x, z) < 0.06 + 0.02 * (wetness(x, z) > 0.45)) return "river";
  const wet = wetness(x, z); return wet < 0.42 ? "desert" : wet > 0.53 ? "humid" : "plain"; }
const BIOMES = {
  tidal: ["Tidal flats", "Mud and sand flooded and drained twice a day. Microbial mats (cyanobacteria and other microbes) bind the surface into wrinkled skins and build small domes and mounds: microbial reefs and stromatolites were still common in the Cambrian. Animals had not yet come onto the flats; the first tracks appear about 20 million years later."],
  plain: ["Gravel and sand plain", "Bare, rolling ground of rock fragments and sand. With no roots there is no real soil, only rubble broken by heat, frost and water, and patches of dark microbial crust where moisture lingers."],
  desert: ["Dry sand sea", "The dry interior: red-brown sand piled by the wind into big dunes, and stony flats between. Bare land everywhere made the Cambrian far dustier than today, hazing the sky."],
  humid: ["Humid lowland", "Where rain falls often, much of the ground is dark with biological soil crusts and microbial mats, and water stands in hollows. It is the nearest thing to green on land: no plants, only microbes, and perhaps some algae."],
  river: ["Braided river plain", "With no plants to hold its banks, a river spreads into a wide sheet of shifting channels and gravel and sand bars, flooding across the plain after storms and carrying mud out to the delta, where the Chengjiang animals lived and were buried."],
  upland: ["Bare bedrock uplands", "Bare rock, weathering in place: no soil, no plants, only lichen-free stone (lichens are not known until the Devonian) and scattered rubble."],
  shoal: ["Sandy shallows", "Warm shallow water over rippled sand: the outer delta, stirred by waves."],
  delta: ["The muddy delta front", "Soft grey mud under murky water, fed by river floods: the home of the Chengjiang animals. Floods and storms sometimes buried them alive, which is why they are preserved so well."],
  deep: ["The oxygen-poor deep", "Below about 50 m the outer shelf held an oxygen-poor water mass. Little or nothing lived here."] };
function groundColor(x, z, h, c) { const n1 = fbm(x / 40, z / 40, 3), n2 = fbm(x / 700 + 5, z / 700, 3), m = landMask(x, z);
  if (m < 0) { c.setRGB(SG.mud[0] + 0.06 * n1, SG.mud[1] + 0.05 * n1, SG.mud[2] + 0.03 * n1);                     // the seafloor: mud, or pale lime sand
    if (h > -6 * SG.deep) c.lerp(_c1.setRGB(SG.sand[0] + 0.06 * n1, SG.sand[1] + 0.05 * n1, SG.sand[2]), sstepN(h, -6 * SG.deep, -1.5) * (1 - 0.8 * shoreMud(x, z)));   // sand in the shallows (mud off the muddy stretches)
    if (fbm(x / 60 + 11, z / 60, 3) > 0.6 && h > -25) c.lerp(_c1.setRGB(0.32, 0.32, 0.27), 0.4);                   // darker, organic-rich mud
    if (h > -1.5) c.lerp(_c1.setRGB(0.22 + 0.06 * n1, 0.24 + 0.05 * n1, 0.17), 0.5 * sstepN(fbm(x / 30 + 2, z / 30, 3), 0.45, 0.65));   // wrinkled microbial mats on the low flats
    return c; }
  const wet = wetness(x, z), dry = 1 - sstepN(wet, 0.38, 0.5), hum = sstepN(wet, 0.47, 0.55);
  const L0 = SG.soil ?? [0.55, 0.44, 0.34], D0 = SG.dryLand ?? [0.72, 0.45, 0.30];                                // (each site its own soils and sediments)
  c.setRGB(L0[0] + 0.12 * n2, L0[1] + 0.08 * n2, L0[2] + 0.05 * n1);                                                 // weathered rock and regolith
  c.lerp(_c1.setRGB(D0[0] + 0.06 * n1, D0[1] + 0.05 * n1, D0[2]), dry * 0.75);                                       // dry country: iron-stained, red-brown where the soils were oxidised
  const S0 = SG.sandLand ?? [0.76, 0.62, 0.46], sand = sstepN(fbm(x / 1800 + 50, z / 1800, 3), 0.5, 0.65); c.lerp(_c1.setRGB(S0[0] + 0.05 * n1, S0[1] + 0.05 * n1, S0[2]), sand * 0.6 * (1 - dry * 0.5));
  if (SG.calcrete) c.lerp(_c1.setRGB(0.84, 0.81, 0.73), SG.calcrete * (0.3 + 0.7 * dry) * 0.55 * sstepN(fbm(x / 22 + 13, z / 22 - 4, 3), 0.62, 0.72));   // whitish lime crusts (calcrete) in the drier soils
  const mud = shoreMud(x, z), WS = SG.wetSand ?? [0.60, 0.55, 0.43], WM = SG.wetMud ?? [0.29, 0.29, 0.24];
  if (h < 1.6) c.lerp(SG.carbonate ? _c1.setRGB(0.70 + 0.05 * n1, 0.68, 0.58) : _c1.setRGB(lerpN(WS[0], WM[0], mud) + 0.05 * n1, lerpN(WS[1], WM[1], mud), lerpN(WS[2], WM[2], mud)), sstepN(1.6 - h, 0, 1.2) * 0.85);   // wet sand, or grey estuary mud (lime mud on carbonate coasts)
  const damp = Math.max(sstepN(1 - Math.abs(2 * fbm(x / 160 + 3, z / 160, 3) - 1), 0.75, 0.95) * (h < 6 ? 1 : 0.4), hum * (0.8 + 0.2 * sstepN(n1, 0.3, 0.6)));
  // Damp ground and the forest floor: brown organic soil and litter - shed branch systems and rotting wood (drawn over it near you) - with a
  // faint olive cast only where mosses and low plants grow thickest. It was painted a flat dark green, like a lawn; but there was no grass
  // or anything like it for another 300 million years: low plants grew in patches with bare soil between, and the plants themselves are drawn.
  const above = sstepN(h, 1.2, 1.7);   // above the reach of the tides (high water is at 1.1 m)
  c.lerp(_c1.setRGB(0.27 + 0.07 * n1, 0.21 + 0.05 * n1, 0.14 + 0.03 * n1), damp * 0.85 * above);
  c.lerp(_c1.setRGB(0.25 + 0.04 * n1, 0.27 + 0.04 * n1, 0.17), damp * 0.3 * above * sstepN(fbm(x / 23 + 7, z / 23, 3), 0.55, 0.75));
  c.lerp(_c1.setRGB(0.10 + 0.03 * n1, 0.075 + 0.02 * n1, 0.045 + 0.01 * n1), hum * 0.6 * above);   // under the forest, dark humus: roots and rotting litter were making the first deep soils
  if (wet > 0.58 && fbm(x / 90 + 40, z / 90, 3) > 0.6) c.lerp(_c1.setRGB(0.16, 0.15, 0.11), 0.75);                    // the dark, organic mud of a pond's floor (the pond itself is real water now)
  const w = washW(x, z), G0 = SG.gravel ?? [0.58, 0.56, 0.50]; if (w < 0.08) c.lerp(_c1.setRGB(G0[0] + 0.08 * n1, G0[1] + 0.06 * n1, G0[2]), 0.7 * sstepN(0.08 - w, 0, 0.03) * (0.5 + 0.5 * sstepN(n1, 0.4, 0.6)));   // river gravel bars
  if (m > 0 && w < RIVER_W * 1.05) c.lerp(_c1.setRGB(0.2 + 0.03 * n1, 0.19 + 0.03 * n1, 0.15), 0.8 * sstepN(RIVER_W * 1.05 - w, 0, 0.0015));   // the river channel's bed: dark wet silt (seen through the water near you; far off, it reads as the river)
  if (h > 0.8 && h < 1.6 && m < 0.012) c.lerp(_c1.setRGB(0.22 + 0.04 * n1, 0.17, 0.11), 0.45 * sstepN(h, 0.85, 1.0) * (1 - sstepN(h, 1.3, 1.55)));   // the drift line: a dark band of plant debris left at the top of the tide
  const B0 = SG.bedrock ?? [0.47, 0.45, 0.43]; if (h > 25) c.lerp(_c1.setRGB(B0[0] + 0.08 * n1, B0[1] + 0.06 * n1, B0[2]), sstepN(h, 25, 80));   // bedrock showing on the uplands (each site's own)
  return c; }
const _c1 = new THREE.Color();

// ---------- the ground: nested grids, each twice as coarse as the last, that follow you ----------
// Heights and colours are kept from step to step; only the new rows and columns are worked out.
const GN = IS_HEADSET ? 96 : 128, NLV = IS_HEADSET ? 8 : 9, CELL0 = IS_HEADSET ? 2 : 1;
const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95,
  map: tex(256, 256, speckle("#c4c4c4", 6000, ["#eeeeee", "#8a8a8a", "#a8a8a8", "#d8d8d8"], 1.5, 3)) });
const LEVELS = [];
for (let k = 0; k < NLV; k++) { const n = GN + 1, geo = new THREE.BufferGeometry(), idx = new Uint16Array(GN * GN * 6); let o = 0;
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.set([a, c, b, b, c, d], o); o += 6; }
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * n * 3), 3)); geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * n * 3), 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n * n * 2), 2)); geo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(n * n * 3), 3));
  const mesh = new THREE.Mesh(geo, groundMat); mesh.frustumCulled = false; scene.add(mesh);
  LEVELS.push({ c: CELL0 * 2 ** k, ox: NaN, oz: NaN, H: new Float32Array(n * n), C: new Float32Array(n * n * 3), geo, mesh, dirty: true }); }
const _gc = new THREE.Color();
function levelRecentre(L, cx, cz) { const c = L.c, n = GN + 1, step = 2 * c, ox = Math.round(cx / step) * step, oz = Math.round(cz / step) * step;
  if (ox === L.ox && oz === L.oz) return false;
  const H2 = new Float32Array(n * n), C2 = new Float32Array(n * n * 3), had = !isNaN(L.ox), di = had ? Math.round((ox - L.ox) / c) : 0, dj = had ? Math.round((oz - L.oz) / c) : 0;
  for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) { const k = j * n + i, si = i + di, sj = j + dj;
    if (had && si >= 0 && si <= GN && sj >= 0 && sj <= GN) { const q = sj * n + si; H2[k] = L.H[q]; C2[3 * k] = L.C[3 * q]; C2[3 * k + 1] = L.C[3 * q + 1]; C2[3 * k + 2] = L.C[3 * q + 2]; continue; }
    const x = ox + (i - GN / 2) * c, z = oz + (j - GN / 2) * c, h = baseH(x, z); H2[k] = h; groundColor(x, z, h, _gc); C2[3 * k] = _gc.r; C2[3 * k + 1] = _gc.g; C2[3 * k + 2] = _gc.b; }
  L.H = H2; L.C = C2; L.ox = ox; L.oz = oz; L.dirty = true; return true; }
function levelWrite(L, F) { const c = L.c, n = GN + 1, p = L.geo.attributes.position.array, uv = L.geo.attributes.uv.array, half = F ? GN / 2 * F.c - c * 1.01 : 0;
  for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) { const k = j * n + i, x = L.ox + (i - GN / 2) * c, z = L.oz + (j - GN / 2) * c;
    const ex = F ? Math.max(Math.abs(x - F.ox), Math.abs(z - F.oz)) : 1e9, inner = ex < half, edge = !inner && ex < half + c * 0.99;   // under the finer grid: pushed down out of sight
    p[3 * k] = x; p[3 * k + 1] = inner ? L.H[k] - 60 : edge ? L.H[k] - 0.15 - 0.03 * c : L.H[k]; p[3 * k + 2] = z; uv[2 * k] = x / 6; uv[2 * k + 1] = z / 6; }   // (the overlap row tucked just under it)
  const nr = L.geo.attributes.normal.array, H = L.H;                                     // normals from the true heights, not the sunk ones
  for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) { const k = j * n + i, gx = (H[j * n + Math.min(GN, i + 1)] - H[j * n + Math.max(0, i - 1)]) / ((Math.min(GN, i + 1) - Math.max(0, i - 1)) * c),
    gz = (H[Math.min(GN, j + 1) * n + i] - H[Math.max(0, j - 1) * n + i]) / ((Math.min(GN, j + 1) - Math.max(0, j - 1)) * c), l = Math.hypot(gx, 1, gz); nr[3 * k] = -gx / l; nr[3 * k + 1] = 1 / l; nr[3 * k + 2] = -gz / l; }
  L.geo.attributes.color.array.set(L.C);
  for (const a of ["position", "color", "uv", "normal"]) L.geo.attributes[a].needsUpdate = true; L.dirty = false; }
function updateGround(x, z, budget = 3) { let moved = [];
  for (let k = 0; k < NLV; k++) { const L = LEVELS[k]; if (budget > 0 && levelRecentre(L, x, z)) { budget--; moved[k] = true; } }
  for (let k = 0; k < NLV; k++) { const L = LEVELS[k]; if (isNaN(L.ox)) continue; if (L.dirty || moved[k - 1]) levelWrite(L, k ? LEVELS[k - 1] : null); } }


// ---------- life: body plans built at real size (lengths in metres), placed by habitat and abundance near you ----------
// Colours are unknown for almost all Cambrian animals: they are drawn in muted natural tones (and comb jellies translucent).
function mergeG(parts) { let n = 0; const gs = parts.map(([g, m]) => { const q = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(m); if (q.attributes.uv) q.deleteAttribute("uv"); n += q.attributes.position.count; return q; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0; for (const q of gs) { pos.set(q.attributes.position.array, o * 3); nor.set(q.attributes.normal.array, o * 3); o += q.attributes.position.count; }
  const out = new THREE.BufferGeometry(); out.setAttribute("position", new THREE.BufferAttribute(pos, 3)); out.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); return out; }
const TM = (x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V3(sx, sy, sz));
const SPH = (w = 8, h = 6) => new THREE.SphereGeometry(1, Math.round(w * 1.4), Math.round(h * 1.4)), CYL = (s = 6) => new THREE.CylinderGeometry(1, 1, 1, s + 2), CONE = (s = 6) => new THREE.ConeGeometry(1, 1, s + 2), BOX = () => new THREE.BoxGeometry(1, 1, 1);   // (a little smoother than the Cambrian page)
const between = (a, b, r, seg = 5) => { const d = b.clone().sub(a), m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.clone().normalize()); m.compose(a.clone().add(b).multiplyScalar(0.5), q, V3(r, d.length(), r)); return [CYL(seg), m]; };
// every template builds an animal pointing along +z (head forward), lying on y = 0 for bottom dwellers
const BODY = {
  // segmented arthropod: head shield, tapering trunk, tail; pairs of legs; antennae; optional great appendages, bivalved carapace, eyes
  arthropod(o) { const L = o.L, W = o.W ?? L * 0.4, P = [], n = o.segs ?? 10, hl = L * (o.head ?? 0.25), th = W * (o.flat ?? 0.18);
    P.push([SPH(10, 6), TM(0, th, L / 2 - hl / 2, W / 2 * (o.headW ?? 1), th, hl / 2)]);
    for (let k = 0; k < n; k++) { const f = k / n, z = L / 2 - hl - (L - hl) * (k + 0.5) / n * (o.tailGap ? 0.9 : 1), w = W * (1 - f * (o.taper ?? 0.6)); P.push([SPH(8, 4), TM(0, th * 0.9, z, w / 2, th * 0.85, (L - hl) / n * 0.62)]);
      if (o.legs !== false) for (const sd of [-1, 1]) P.push(between(V3(sd * w * 0.3, th * 0.4, z), V3(sd * w * 0.68, 0, z + 0.004 * L * 10), Math.max(0.0006, L * 0.012), 4)); }
    if (o.tail) P.push([CONE(5), TM(0, th * 0.6, -L / 2 - L * o.tail / 2 + L * 0.05, W * 0.12, L * o.tail, W * 0.08, -Math.PI / 2)]);
    if (o.antennae) for (const sd of [-1, 1]) P.push(between(V3(sd * W * 0.12, th, L / 2 - hl * 0.1), V3(sd * W * 0.5, th * 1.5, L / 2 + L * o.antennae), Math.max(0.0005, L * 0.008), 4));
    if (o.great) for (const sd of [-1, 1]) { const b = V3(sd * W * 0.15, th, L / 2); P.push(between(b, V3(sd * W * 0.3, th * 1.6, L / 2 + L * o.great * 0.5), L * 0.02, 5)); P.push(between(V3(sd * W * 0.3, th * 1.6, L / 2 + L * o.great * 0.5), V3(sd * W * 0.2, th * 0.4, L / 2 + L * o.great), L * 0.012, 4)); }
    if (o.shell) P.push([SPH(12, 6), TM(0, th * 1.4, L * 0.05, W * 0.62, th * 2.2, L * 0.48)]);
    if (o.eyes) for (const sd of [-1, 1]) P.push([SPH(6, 4), TM(sd * W * (o.eyes === "stalk" ? 0.42 : 0.2), th * 1.6, L / 2 - hl * 0.25, L * 0.04, L * 0.04, L * 0.04)]);
    return mergeG(P); },
  trilobite(o) { const L = o.L, W = L * 0.55, P = [], th = L * 0.07;
    P.push([SPH(12, 6), TM(0, th, L * 0.32, W / 2, th, L * 0.2)]); P.push([SPH(6, 4), TM(0, th * 1.6, L * 0.33, W * 0.12, th * 0.9, L * 0.15)]);
    for (const sd of [-1, 1]) { P.push([CONE(4), TM(sd * W * 0.47, th * 0.6, L * 0.08, L * 0.025, L * 0.3, L * 0.02, -Math.PI / 2)]); P.push([SPH(6, 4), TM(sd * W * 0.2, th * 1.9, L * 0.35, L * 0.04, L * 0.035, L * 0.05)]); }
    for (let k = 0; k < (o.segs ?? 14); k++) { const z = L * 0.12 - k * L * 0.042, w = W * (0.92 - k * 0.035); P.push([SPH(8, 3), TM(0, th * 0.9, z, w / 2, th * 0.7, L * 0.022)]); P.push([SPH(6, 3), TM(0, th * 1.4, z, w * 0.13, th * 0.6, L * 0.02)]); }
    P.push([SPH(8, 4), TM(0, th * 0.8, -L * 0.45, W * 0.12, th * 0.6, L * 0.05)]); return mergeG(P); },
  radiodont(o) { const L = o.L, P = [], W = L * 0.3, th = L * 0.08;
    P.push([SPH(12, 8), TM(0, th, L * 0.1, W * 0.35, th, L * 0.38)]); P.push([SPH(10, 6), TM(0, th * 1.1, L * 0.42, W * 0.3, th * 0.8, L * 0.1)]);
    for (let k = 0; k < (o.flaps ?? 11); k++) { const z = L * 0.35 - k * L * 0.065, w = W * (1 - k * 0.05); for (const sd of [-1, 1]) P.push([SPH(6, 3), TM(sd * w * 0.62, th * 0.8, z, w * 0.42, th * 0.12, L * 0.045, 0, sd * 0.35)]); }
    for (const sd of [-1, 1]) { P.push([SPH(5, 4), TM(sd * L * 0.15, th * 0.7, -L * 0.42, L * 0.12, th * 0.1, L * 0.05, 0, sd * 0.6)]); P.push(between(V3(sd * W * 0.25, th * 1.4, L * 0.43), V3(sd * W * 0.55, th * 2.2, L * 0.47), L * 0.012, 4)); P.push([SPH(7, 5), TM(sd * W * 0.58, th * 2.3, L * 0.47, L * 0.045, L * 0.035, L * 0.035)]);
      let a = V3(sd * W * 0.12, th * 0.8, L * 0.5); for (let k = 0; k < 6; k++) { const b = a.clone().add(V3(0, -L * 0.03 * Math.sin(k * 0.5), L * 0.045 * Math.cos(k * 0.35))); P.push(between(a, b, L * (0.025 - k * 0.003), 5)); P.push(between(b, b.clone().add(V3(0, -L * 0.04, 0)), L * 0.004, 3)); a = b; } }
    return mergeG(P); },
  lobopodian(o) { const L = o.L, r = o.r ?? L * 0.05, P = [], n = o.legs ?? 9;
    for (let k = 0; k <= 12; k++) { const z = L / 2 - k * L / 12; P.push([SPH(7, 5), TM(0, r * 2.2, z, r, r, L / 12 * 0.7)]); }
    P.push([SPH(7, 5), TM(0, r * 2.4, L / 2 + r * 0.6, r * 0.9, r * 0.9, r * 1.1)]);
    for (let k = 0; k < n; k++) { const z = L / 2 - L * 0.12 - k * (L * 0.8) / Math.max(1, n - 1); for (const sd of [-1, 1]) P.push(between(V3(sd * r * 0.6, r * 2, z), V3(sd * r * 2.2, 0, z), r * 0.42, 5));
      if (o.spines) P.push(between(V3(0, r * 3, z), V3(0, r * 3 + L * o.spines, z + L * 0.02), r * 0.25, 4));
      if (o.plates) for (const sd of [-1, 1]) P.push([CYL(8), TM(sd * r * 1.2, r * 2.6, z, r * 0.9, r * 0.12, r * 0.9, 0, 0, sd * 0.6)]); }
    return mergeG(P); },
  worm(o) { const L = o.L, r = o.r ?? L * 0.04, P = [], n = 16, curl = o.curl ?? 0.5;
    for (let k = 0; k <= n; k++) { const f = k / n, a = (f - 0.5) * curl * Math.PI, x = Math.sin(a) * L * 0.25, z = L / 2 - f * L; P.push([SPH(7, 5), TM(x, r, z, r * (o.taper ? 1 - f * 0.4 : 1), r, L / n * 0.75)]); }
    if (o.proboscis) { P.push([SPH(7, 5), TM(0, r * 1.1, L / 2 + r * 1.5, r * 1.25, r * 1.25, r * 2)]); for (let k = 0; k < 8; k++) P.push([CONE(4), TM(Math.cos(k) * r, r * 1.1 + Math.sin(k) * r, L / 2 + r * 2.6, r * 0.2, r * 0.8, r * 0.2, Math.PI / 2)]); }
    return mergeG(P); },
  brachiopod(o) { const L = o.L, P = []; P.push([SPH(12, 6), TM(0, L * 0.25, 0, L * 0.45, L * 0.12, L * 0.5)]); P.push([SPH(12, 6), TM(0, L * 0.37, 0, L * 0.43, L * 0.1, L * 0.48)]);
    if (o.pedicle) P.push(between(V3(0, L * 0.25, -L * 0.45), V3(0, 0, -L * (0.45 + o.pedicle)), L * 0.05, 5)); return mergeG(P); },
  hyolith(o) { const L = o.L, P = []; P.push([CONE(10), TM(0, L * 0.12, 0, L * 0.14, L, L * 0.1, Math.PI / 2)]); P.push([CYL(10), TM(0, L * 0.12, L * 0.5, L * 0.15, L * 0.03, L * 0.11, Math.PI / 2)]);
    for (const sd of [-1, 1]) P.push(between(V3(sd * L * 0.1, L * 0.1, L * 0.45), V3(sd * L * 0.5, 0, L * 0.2), L * 0.012, 4)); return mergeG(P); },
  sponge(o) { const H = o.H, R = o.R ?? H * 0.15, P = [];
    if (o.shape === "tube") { P.push([new THREE.CylinderGeometry(1, 0.7, 1, 10, 1, true), TM(0, H / 2, 0, R, H, R)]); for (let k = 0; k < 6; k++) P.push(between(V3(Math.cos(k) * R, H, Math.sin(k) * R), V3(Math.cos(k) * R * 1.6, H * 1.1, Math.sin(k) * R * 1.6), R * 0.05, 3)); }
    else if (o.shape === "disc") { P.push([SPH(12, 5), TM(0, R * 0.25, 0, R, R * 0.25, R)]); for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; P.push(between(V3(Math.cos(a) * R * 0.8, R * 0.2, Math.sin(a) * R * 0.8), V3(Math.cos(a) * R * 2.2, R * 0.05, Math.sin(a) * R * 2.2), R * 0.025, 3)); } }
    else { P.push([new THREE.CylinderGeometry(1, 0.4, 1, 10, 1, true), TM(0, H / 2, 0, R, H, R)]); }
    return mergeG(P); },
  polyp(o) { const H = o.H, R = o.R ?? H * 0.12, P = []; P.push([new THREE.CylinderGeometry(1, 1.2, 1, 10), TM(0, H * 0.4, 0, R, H * 0.8, R)]);
    for (let k = 0; k < (o.tent ?? 18); k++) { const a = k / (o.tent ?? 18) * Math.PI * 2; P.push(between(V3(Math.cos(a) * R * 0.8, H * 0.8, Math.sin(a) * R * 0.8), V3(Math.cos(a) * R * 2.2, H * 1.15, Math.sin(a) * R * 2.2), R * 0.08, 3)); }
    return mergeG(P); },
  ctenophore(o) { const L = o.L, P = []; P.push([SPH(14, 10), TM(0, 0, 0, L * 0.38, L * 0.5, L * 0.38)]); P.push([CONE(10), TM(0, -L * 0.5, 0, L * 0.12, L * 0.08, L * 0.12, Math.PI)]); return mergeG(P); },
  combs(o) { const L = o.L, P = []; for (let k = 0; k < (o.rows ?? 8); k++) { const a = k / (o.rows ?? 8) * Math.PI * 2;   // eight rows of comb plates running pole to pole over the body's surface
    for (let j = 1; j < 12; j++) { const th = j / 12 * Math.PI, r = Math.sin(th) * L * 0.385, y = Math.cos(th) * L * 0.505; P.push([BOX(), TM(Math.cos(a) * r, y, Math.sin(a) * r, L * 0.022, L * 0.012, L * 0.022, 0, -a)]); } } return mergeG(P); },
  fish(o) { const L = o.L, P = []; P.push([SPH(10, 6), TM(0, 0, 0, L * 0.08, L * 0.12, L * 0.5)]); P.push([SPH(6, 4), TM(0, L * 0.11, -L * 0.1, L * 0.012, L * 0.06, L * 0.3)]); P.push([SPH(6, 4), TM(0, -L * 0.08, -L * 0.25, L * 0.012, L * 0.05, L * 0.2)]);
    for (const sd of [-1, 1]) P.push([SPH(5, 4), TM(sd * L * 0.06, L * 0.03, L * 0.38, L * 0.025, L * 0.025, L * 0.025)]); return mergeG(P); },
  vetulicolian(o) { const L = o.L, P = []; P.push([BOX(), TM(0, 0, L * 0.22, L * 0.26, L * 0.3, L * 0.44)]); P.push([SPH(8, 6), TM(0, 0, L * 0.45, L * 0.12, L * 0.14, L * 0.04)]);   // a boxy front with a mouth
    for (let k = 0; k < 5; k++) for (const sd of [-1, 1]) P.push([SPH(6, 4), TM(sd * L * 0.131, L * 0.04, L * 0.34 - k * L * 0.07, L * 0.004, L * 0.06, L * 0.022)]);   // five gill openings each side
    for (let k = 0; k < 7; k++) P.push([SPH(7, 5), TM(0, 0, -L * 0.04 - k * L * 0.07, L * 0.07 * (1 - k * 0.07), L * 0.13 * (1 - k * 0.09), L * 0.04)]); return mergeG(P); },   // a jointed tail of seven segments
  eldonid(o) { const R = o.R, P = []; P.push([SPH(16, 6), TM(0, R * 0.12, 0, R, R * 0.14, R)]); P.push([new THREE.TorusGeometry(R * 0.5, R * 0.06, 6, 20), TM(0, R * 0.2, 0, 1, 1, 1, Math.PI / 2)]);
    for (let k = 0; k < 3; k++) P.push(between(V3(Math.cos(k * 2.1) * R * 0.2, R * 0.1, Math.sin(k * 2.1) * R * 0.2), V3(Math.cos(k * 2.1) * R * 0.45, -R * 0.15, Math.sin(k * 2.1) * R * 0.45), R * 0.05, 4)); return mergeG(P); },
  arrow(o) { const L = o.L, P = []; P.push([SPH(8, 5), TM(0, 0, 0, L * 0.04, L * 0.04, L * 0.5)]); for (const sd of [-1, 1]) P.push([BOX(), TM(sd * L * 0.06, 0, -L * 0.25, L * 0.08, L * 0.004, L * 0.12)]);
    for (let k = 0; k < 8; k++) P.push([CONE(3), TM(Math.cos(k) * L * 0.035, Math.sin(k) * L * 0.035, L * 0.52, L * 0.005, L * 0.06, L * 0.005, Math.PI / 2)]); return mergeG(P); },
  cup(o) { const H = o.H, P = []; P.push(between(V3(0, 0, 0), V3(0, H * 0.6, 0), H * 0.05, 5)); P.push([new THREE.CylinderGeometry(1, 0.3, 1, 10, 1, true), TM(0, H * 0.8, 0, H * 0.18, H * 0.4, H * 0.18)]);
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; P.push(between(V3(Math.cos(a) * H * 0.17, H, Math.sin(a) * H * 0.17), V3(Math.cos(a) * H * 0.26, H * 1.12, Math.sin(a) * H * 0.26), H * 0.012, 3)); } return mergeG(P); },
  alga(o) { const H = o.H, P = []; for (let k = 0; k < (o.n ?? 5); k++) { const a = k * 1.3, x = Math.cos(a) * H * 0.08, z = Math.sin(a) * H * 0.08; let p = V3(x, 0, z);
      for (let s = 0; s < 4; s++) { const q = p.clone().add(V3(Math.sin(a + s) * H * 0.05, H * (0.22 + 0.04 * k / 5), Math.cos(a + s) * H * 0.05)); P.push(between(p, q, H * (0.02 - s * 0.003), 4)); p = q; } } return mergeG(P); } };
// ---------- more body plans: reef builders and the animals of the other sites ----------
// an archaeocyath: a porous, double-walled cup (a reef-building sponge); single, or branching into several cups
BODY.archaeo = o => { const H = o.H, R = o.R ?? H * 0.3, P = [], cup = (x, z, h, r, ry, tilt) => { const m = new THREE.Matrix4().compose(V3(x, 0, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, ry, 0)), V3(1, 1, 1));
    P.push([new THREE.CylinderGeometry(r, r * 0.25, h, 12, 3, true).translate(0, h / 2, 0).applyMatrix4(m), new THREE.Matrix4()]); P.push([new THREE.CylinderGeometry(r * 0.62, r * 0.18, h * 0.96, 10, 1, true).translate(0, h / 2, 0).applyMatrix4(m), new THREE.Matrix4()]);
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; P.push([new THREE.BoxGeometry(r * 0.36, h * 0.9, r * 0.02).translate(Math.cos(a) * r * 0.75, h * 0.47, Math.sin(a) * r * 0.75).applyMatrix4(new THREE.Matrix4().makeRotationY(-a)).applyMatrix4(m), new THREE.Matrix4()]); } };   // the radial partitions (septa)
  if (o.branch) for (let k = 0; k < o.branch; k++) { const a = k * 2.4; cup(Math.cos(a) * R * 0.8 * (k ? 1 : 0), Math.sin(a) * R * 0.8 * (k ? 1 : 0), H * (0.6 + 0.4 * ((k * 7) % 3) / 2), R * 0.6, a, k ? 0.35 : 0); }
  else cup(0, 0, H, R, 0, 0); return mergeG(P); };
// calcimicrobes (Epiphyton): dark, bushy, branching growths of calcified microbes; Renalcis: clotted, kidney-shaped lumps
BODY.bush = o => { const H = o.H, P = []; const grow = (p, d, len, r, depth) => { const q = p.clone().addScaledVector(d, len); P.push(between(p, q, r, 4)); if (depth <= 0) { P.push([new THREE.SphereGeometry(1, 5, 4), TM(q.x, q.y, q.z, r * 2.2, r * 2.2, r * 2.2)]); return; }
    for (let k = 0; k < 3; k++) { const a = k * 2.1 + depth, d2 = d.clone().add(V3(Math.cos(a) * 0.6, 0.15, Math.sin(a) * 0.6)).normalize(); grow(q, d2, len * 0.72, r * 0.72, depth - 1); } };
  for (let k = 0; k < (o.n ?? 4); k++) grow(V3(Math.cos(k * 1.6) * H * 0.08, 0, Math.sin(k * 1.6) * H * 0.08), V3(Math.cos(k * 1.6) * 0.3, 1, Math.sin(k * 1.6) * 0.3).normalize(), H * 0.35, H * 0.035, 3); return mergeG(P); };
BODY.clot = o => { const H = o.H, P = []; for (let k = 0; k < 14; k++) { const a = k * 2.4, r = Math.sqrt(k / 14) * H * 0.5; P.push([new THREE.SphereGeometry(1, 7, 5), TM(Math.cos(a) * r, H * (0.25 + 0.5 * ((k * 5) % 7) / 7), Math.sin(a) * r, H * 0.22, H * 0.18, H * 0.2)]); } return mergeG(P); };
// a chancelloriid: an upright bag-shaped body studded with star-shaped spiny sclerites
BODY.chancellorid = o => { const H = o.H, R = o.R ?? H * 0.18, P = [[new THREE.CylinderGeometry(R, R * 0.5, H, 10, 4), TM(0, H / 2, 0)]];
  for (let k = 0; k < 40; k++) { const y = H * (0.08 + 0.88 * ((k * 0.618) % 1)), a = k * 2.4, rr = R * (0.5 + 0.5 * y / H); for (let s = 0; s < 5; s++) { const b = s / 5 * Math.PI * 2;
      const d = V3(Math.cos(a), 0, Math.sin(a)), up = V3(0, 1, 0), t = d.clone().cross(up), dir = d.clone().multiplyScalar(0.6).addScaledVector(t, Math.cos(b)).addScaledVector(up, Math.sin(b)).normalize();
      const p = V3(Math.cos(a) * rr, y, Math.sin(a) * rr); P.push(between(p, p.clone().addScaledVector(dir, R * 0.6), R * 0.03, 3)); } } return mergeG(P); };
// Halkieria: a flattened slug covered in rows of scale-like sclerites, with a shell at each end
BODY.halkieria = o => { const L = o.L, P = [[SPH(10, 6), TM(0, L * 0.06, 0, L * 0.18, L * 0.06, L * 0.5)]];
  for (let k = 0; k < 22; k++) { const z = L * 0.4 - k * L * 0.036; for (const sd of [-1, 0, 1]) P.push([BOX(), TM(sd * L * 0.1, L * 0.1 + (sd ? 0 : 0.01 * L), z, L * 0.09, L * 0.008, L * 0.035, 0, 0, sd * 0.5)]); }
  for (const z of [0.42, -0.42]) P.push([SPH(10, 5), TM(0, L * 0.12, z * L, L * 0.13, L * 0.05, L * 0.1)]); return mergeG(P); };
// a gilled lobopodian (Kerygmachela, Pambdelurion): a soft body with flaps along its sides, stubby legs, and great frontal limbs
BODY.gilled = o => { const L = o.L, P = [], n = 11, th = L * 0.06;
  for (let k = 0; k < n; k++) { const z = L * 0.38 - k * L * 0.07, w = L * 0.16 * (1 - k * 0.04); P.push([SPH(8, 5), TM(0, th, z, w * 0.5, th, L * 0.045)]);
    for (const sd of [-1, 1]) { P.push([SPH(5, 3), TM(sd * w * 0.75, th, z, w * 0.45, th * 0.12, L * 0.04, 0, sd * 0.3)]); P.push(between(V3(sd * w * 0.3, th * 0.5, z), V3(sd * w * 0.5, -th * 0.4, z), L * 0.012, 4)); } }
  for (const sd of [-1, 1]) { let a = V3(sd * L * 0.04, th, L * 0.44); for (let k = 0; k < 5; k++) { const b = a.clone().add(V3(sd * L * 0.01, -L * 0.012 * k, L * 0.05)); P.push(between(a, b, L * (0.018 - k * 0.002), 4)); a = b; } }
  if (o.tail) for (const sd of [-1, 1]) P.push(between(V3(sd * L * 0.03, th, -L * 0.4), V3(sd * L * 0.08, th, -L * (0.4 + o.tail)), L * 0.008, 3));
  return mergeG(P); };
// ---------- Devonian body plans: fish, reef builders, shelled cephalopods, and land plants ----------
// ---------- fish, built the way fish are built ----------
// (They were a spindle with flat rectangular cards for fins, every species the same shape.) Each body is lofted from its own proportions -
// how deep and wide, where deepest, how long the head, how slender the tail stalk - and carries the fins its group actually had, where they
// were, in their shapes: the three-lobed tail of Eusthenopteron (a tristichopterid: 'three-row fin'); the upturned (heterocercal) tails of
// placoderms, acanthodians, Devonian lungfish, porolepiforms and the early ray-fins; the downturned (hypocercal) tail of the anaspid-like
// Euphanerops; the rounded tail fin of the elpistostegalians, which had no dorsal or anal fins. Fleshy lobed fins on the lobe-finned fishes,
// long leaf-shaped ones on the lungfish, fins of rays on the rest, a spine before every fin of an acanthodian; the bony box and jointed
// 'arms' of Bothriolepis, the head and chest shields of the arthrodires hinged at the neck, the horseshoe head shield of Escuminaspis.
// Every part is tagged - 0 scaled skin, 1 fin, 2 bony armour, 3 eye, 4 dark (pupil, mouth, gill openings) - for its colour, and so the
// swimming wave (in the shader) can leave the armour stiff.
const I4 = new THREE.Matrix4();
const taper = (a, b, r0, r1, seg = 6) => { const d = b.clone().sub(a), q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.clone().normalize());
  return new THREE.CylinderGeometry(r1, r0, d.length(), seg).applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, V3(1, 1, 1))); };
// a closed tube through cross-sections [{ z, pts: [[x, y], ...] }], each with the same number of points, capped at both ends
function loft(secs) { const m = secs[0].pts.length, pos = [], idx = [];
  for (const s of secs) for (const [x, y] of s.pts) pos.push(x, y, s.z);
  for (let i = 0; i < secs.length - 1; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m; idx.push(a, a + m, b, b, a + m, b + m); }
  for (const [i, flip] of [[0, true], [secs.length - 1, false]]) { const s = secs[i]; let cx = 0, cy = 0; for (const [x, y] of s.pts) { cx += x / m; cy += y / m; }
    const c = pos.length / 3; pos.push(cx, cy, s.z); for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m; if (flip) idx.push(c, b, a); else idx.push(c, a, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }
// merge [geometry, matrix, part] into one geometry with a 'part' attribute
function mergeP(parts) { let n = 0; const gs = parts.map(([g, m, t]) => { const q = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(m); n += q.attributes.position.count; return [q, t]; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), prt = new Float32Array(n); let o = 0;
  for (const [q, t] of gs) { const c = q.attributes.position.count; pos.set(q.attributes.position.array, o * 3); nor.set(q.attributes.normal.array, o * 3); prt.fill(t, o, o + c); o += c; }
  const out = new THREE.BufferGeometry(); out.setAttribute("position", new THREE.BufferAttribute(pos, 3)); out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  out.setAttribute("part", new THREE.BufferAttribute(prt, 1)); return out; }
const fin2D = (pts, sx, sy) => new THREE.ShapeGeometry(new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a * sx, b * sy))));
// fin outlines: x runs back from the fin's front (as a fraction of its base length), y out from the body (a fraction of its height); the base
// starts a little inside the body so it meets the skin wherever the body curves
const FINS = { tri: [[0.02, -0.3], [0, 0], [-0.12, 0.85], [-0.38, 1], [-0.72, 0.6], [-1.02, 0.12], [-1, -0.3]],
  long: [[0.02, -0.3], [0, 0], [-0.06, 0.55], [-0.3, 0.85], [-0.75, 0.8], [-1.02, 0.25], [-1, -0.3]],
  round: [[0.02, -0.3], [0, 0], [-0.08, 0.6], [-0.38, 1], [-0.78, 0.75], [-1.03, 0.25], [-1, -0.3]] };
const PAIRS = { ray: [[0, -0.22], [0.5, -0.45], [1, -0.18], [0.96, 0.2], [0.5, 0.42], [0, 0.22]],
  lobe: [[0.12, -0.3], [0.62, -0.5], [1.04, 0], [0.62, 0.5], [0.12, 0.3]], leaf: [[0.08, -0.2], [0.5, -0.5], [1.06, 0], [0.5, 0.5], [0.08, 0.2]] };
BODY.fish3 = o => { const SPH_ = (w, h) => o.lod ? SPH(Math.min(w, 4), Math.min(h, 3)) : SPH(w, h), taper_ = (a, b, r0, r1, seg = 6) => taper(a, b, r0, r1, o.lod ? 4 : seg);   // lod: the far version
  const L = o.L, P = [], H = L * (o.H ?? 0.13) / 2, W = L * (o.W ?? 0.09) / 2, hd = o.head ?? 0.22, tf = o.tailF ?? 0.2, um = o.maxAt ?? 0.3, pedF = o.ped ?? 0.32;
  // s runs from the snout (0) to the tail's tip (1); the body proper ends at sB, where the tail fin begins
  const zN = L / 2, sB = 1 - tf, zS = s => zN - s * L;
  const env = u => u < um ? Math.pow(Math.sin(Math.PI / 2 * u / um), o.nose ?? 0.5) : 1 - (1 - pedF) * sstepN(u, um, 1);
  const hS = s => H * env(clampN(s / sB, 0, 1)) * (o.flatHead ? lerpN(0.6, 1, sstepN(s, 0, hd * 1.3)) : 1);
  const wS = s => W * env(clampN(s / sB, 0, 1)) * (o.flatHead ? lerpN(1.35, 1, sstepN(s, hd * 0.4, hd * 1.5)) : 1);
  const yS = s => H * (o.arch ?? 0.15) * Math.sin(Math.PI * clampN(s / sB, 0, 1));            // the back is more curved than the belly
  const lo = L < 0.15 || o.lod;   // the smallest fish are drawn with fewer facets: there are hundreds of them in a nursery
  { const secs = [], N = o.lod ? 12 : lo ? 18 : 30, M = o.lod ? 8 : lo ? 10 : 14;
    for (let i = 0; i <= N; i++) { const s = sB * Math.pow(i / N, 1.3), h = hS(s), w = wS(s), yc = yS(s), pts = [];
      for (let j = 0; j < M; j++) { const a = j / M * Math.PI * 2, sn = Math.sin(a); pts.push([w * Math.cos(a), yc + h * sn * (sn < 0 && o.flatBelly ? 0.55 : 1)]); }
      secs.push({ z: zS(s), pts }); }
    P.push([loft(secs), I4, 0]); }
  if (o.snout) P.push([taper_(V3(0, yS(0.04), zS(0.04)), V3(0, yS(0) - H * 0.05, zN + L * o.snout), Math.max(hS(0.04), wS(0.04)) * 0.9, H * 0.06, 8), I4, 0]);
  // the tail
  { const T = L * tf, Ht = L * (o.tailH ?? 0.1), zb = zS(sB), yb = yS(sB), pd = Math.max(0.05, hS(sB) / Ht), kind = o.tail ?? "epi";
    const TAILS = { tri: [[0.05, pd], [-0.5, 1], [-0.72, 0.8], [-0.66, 0.2], [-1, 0.07], [-1, -0.07], [-0.66, -0.2], [-0.72, -0.8], [-0.5, -1], [0.05, -pd]],
      epi: [[0.05, pd], [-1, 0.95], [-0.9, 0.7], [-0.62, 0.1], [-0.6, -0.75], [-0.35, -0.55], [0.05, -pd]],
      round: [[0.25, pd], [-0.35, 0.6], [-0.8, 0.3], [-1, 0], [-0.8, -0.3], [-0.35, -0.6], [0.25, -pd]],
      shark: [[0.05, pd], [-1, 1.1], [-0.92, 0.85], [-0.55, 0.05], [-0.45, -0.6], [-0.25, -0.45], [0.05, -pd]] };
    let pts = TAILS[kind === "hypo" ? "epi" : kind]; if (kind === "hypo") pts = pts.map(([a, b]) => [a, -b]);
    P.push([fin2D(pts, T, Ht).rotateY(-Math.PI / 2).translate(0, yb, zb), I4, 1]);
    const tip = { tri: [-1, 0], round: [-0.97, 0], epi: [-0.97, 0.9], shark: [-0.97, 1.02], hypo: [-0.97, -0.9] }[kind];   // the body's axis runs on into the tail
    P.push([taper_(V3(0, yb, zb + L * 0.02), V3(0, yb + tip[1] * Ht, zb + tip[0] * T), hS(sB) * 0.75, L * 0.002, 6), I4, 0]); }
  // the fins along the back and belly: [where they start (from the snout, as a fraction of length), base length, height, outline]
  const median = (f, top) => { if (!f) return; const [s, len, ht, kind = "tri"] = f, sm = s + len / 2, dir = top ? 1 : -1, yb = yS(sm) + dir * hS(sm) * (top || !o.flatBelly ? 0.9 : 0.5);
    P.push([fin2D(FINS[kind], L * len, L * ht * dir).rotateY(-Math.PI / 2).translate(0, yb, zS(s)), I4, 1]);
    if (o.lobed && kind === "round") P.push([SPH_(8, 5), TM(0, yb + dir * L * ht * 0.08, zS(s) - L * len * 0.45, Math.max(wS(sm) * 0.35, L * 0.004), L * ht * 0.28, L * len * 0.42), 0]);   // a scaled, fleshy base
    if (o.spines) P.push([taper_(V3(0, yb - dir * L * 0.01, zS(s) + L * 0.006), V3(0, yb + dir * L * ht * 1.3 * (o.spineL ?? 1.8), zS(s) - L * len * 0.35 * (o.spineL ?? 1.8)), L * 0.014, L * 0.0015, 6), I4, 2]); };
  median(o.d1, true); median(o.d2, true); median(o.anal, false);
  // the paired fins, pectoral and pelvic: [where, length, 'ray' | 'lobe' | 'leaf']
  const paired = (f, pel) => { if (!f) return; const [s, len, kind = "ray"] = f, l = L * len, w = l * (kind === "leaf" ? 0.4 : 0.6);
    for (const sd of [-1, 1]) { const base = V3(sd * wS(s) * 0.8, yS(s) - hS(s) * (pel ? 0.7 : 0.45) * (o.flatBelly ? 0.6 : 1), zS(s));
      const d = V3(sd * (pel ? 0.45 : 0.65), pel ? -0.4 : -0.25, -0.75).normalize(), wv = V3(0, 1, 0).cross(d).normalize(), nn = d.clone().cross(wv).normalize();
      const m = new THREE.Matrix4().makeBasis(d, wv, nn).setPosition(base);
      P.push([fin2D(PAIRS[kind], l, w), m, 1]);
      if (kind !== "ray") { const ll = kind === "leaf" ? 0.85 : 0.5; P.push([SPH_(8, 5), m.clone().multiply(TM(l * ll / 2, 0, 0, l * ll / 2, w * 0.22, w * 0.12)), 0]); }
      if (o.spines) P.push([taper_(base, base.clone().addScaledVector(d, l * 1.1 * (o.spineL ?? 1.8)), L * 0.012, L * 0.0015, 6), I4, 2]); } };
  paired(o.pec, false); paired(o.pel, true);
  if (o.inter && o.pec && o.pel) for (let k = 0; k < o.inter; k++) { const s = o.pec[0] + (o.pel[0] - o.pec[0]) * (k + 1) / (o.inter + 1);   // an acanthodian's spines between its paired fins
    for (const sd of [-1, 1]) { const b = V3(sd * wS(s) * 0.6, yS(s) - hS(s) * 0.85, zS(s)); P.push([taper_(b, b.clone().add(V3(sd * L * 0.02, -L * 0.05, -L * 0.1)), L * 0.009, L * 0.001, 5), I4, 2]); } }
  if (o.gills && !o.lod) for (let k = 0; k < o.gills; k++) { const s = hd * 0.8 + k * 0.011;                // a row of separate gill openings, as in lampreys
    for (const sd of [-1, 1]) P.push([SPH_(4, 3), TM(sd * wS(s) * 0.97, yS(s) - hS(s) * 0.15, zS(s), L * 0.004, L * 0.006, L * 0.003), 4]); }
  // armour
  let ue = o.eyeAt ?? hd * 0.38, ex = wS(ue) * (o.eyesTop ? 0.38 : 0.85), ey = yS(ue) + hS(ue) * (o.eyesTop ? 0.88 : 0.35);
  if (o.armour === "arthrodire") { const hc = hd * 0.5, th = hd + 0.1;
    P.push([SPH_(12, 8), TM(0, yS(hc) + H * 0.05, zS(hc), W * 1.08, H * 1.02, L * hd * 0.56), 2]);                       // the head shield
    P.push([SPH_(12, 8), TM(0, yS(th), zS(th), W * 1.14, H * 1.1, L * 0.1), 2]);                                      // the chest shield, a gap at the neck joint between
    for (const sd of [-1, 1]) P.push([taper_(V3(sd * W * 0.9, yS(th) - H * 0.3, zS(th - 0.04)), V3(sd * W * 1.35, yS(th) - H * 0.45, zS(th + 0.1)), L * 0.018, L * 0.002, 5), I4, 2]);   // spinal plates
    ex = W * 1.02; ey = yS(ue) + H * 0.42; }
  if (o.armour === "antiarch") { const s0 = hd * 0.9, s1 = o.box ?? 0.5, wB = L * (o.boxW ?? 0.15), yb = yS(s0) - H * 1.05, hB = L * (o.boxH ?? 0.12);
    // the trunk armour: broad and rounded, oval seen from above, a low dome over a flat floor (it was a narrow, ridged box; the fossils and
    // the reconstructions show a wide, domed shell)
    const sec = (s, k, kh) => { const pts = []; for (let j = 0; j <= 12; j++) { const a = j / 12 * Math.PI; pts.push([Math.cos(a) * wB * k, yb + Math.pow(Math.sin(a), 0.7) * hB * kh]); } return { z: zS(s), pts }; };
    const secs = []; for (let i = 0; i <= 8; i++) { const t = i / 8, k = 0.55 + 0.45 * Math.pow(Math.sin(Math.PI * (0.18 + 0.74 * t)), 0.6); secs.push(sec(s0 - 0.01 + (s1 - s0 + 0.01) * t, k, 0.55 + 0.45 * k)); }
    P.push([loft(secs), I4, 2]);
    P.push([SPH_(12, 6), TM(0, yb + hB * 0.2, zS(hd * 0.55), wB * 0.62, hB * 0.42, L * hd * 0.62), 2]);                // the head shield, rounded in front
    const arm = o.arm ?? 0.2;   // the jointed, armoured 'arms' (pectoral appendages)
    for (const sd of [-1, 1]) { const a = V3(sd * wB * 0.75, yb + hB * 0.25, zS(s0 + 0.04)), b = V3(sd * (wB * 0.75 + L * 0.08), yb + hB * 0.12, zS(s0 + 0.04 + arm)), c = V3(sd * (wB * 0.75 + L * 0.11), yb + L * 0.01, zS(s0 + 0.04 + 2 * arm));
      P.push([taper_(a, b, L * 0.02, L * 0.016, 6), I4, 2], [SPH_(6, 4), TM(b.x, b.y, b.z, L * 0.019, L * 0.019, L * 0.019), 2], [taper_(b, c, L * 0.016, L * 0.006, 6), I4, 2]); }
    ex = wB * 0.12; ey = yb + hB * 0.62; }                                                                             // the eyes close together on top
  if (o.armour === "osteo") { const c = hd * 0.5;
    P.push([SPH_(14, 6), TM(0, yS(c) + H * 0.15, zS(c), W * 1.6, H * 0.6, L * hd * 0.55), 2]);                         // the head shield, swept back into horns
    for (const sd of [-1, 1]) P.push([taper_(V3(sd * W * 1.3, yS(c), zS(c + 0.06)), V3(sd * W * 1.65, yS(c) - H * 0.15, zS(hd + 0.12)), L * 0.03, L * 0.003, 6), I4, 2]);
    ex = W * 0.22; ey = yS(c) + H * 0.72; }
  // the eyes (iris and pupil) and the line of the mouth
  const er = L * (o.eye ?? 0.02);
  for (const sd of [-1, 1]) { const c = V3(sd * ex, ey, zS(ue)), out = (o.eyesTop || o.armour === "antiarch" || o.armour === "osteo" ? V3(sd * 0.3, 1, 0.1) : V3(sd, 0.15, 0.15)).normalize();
    P.push([SPH_(8, 6), TM(c.x, c.y, c.z, er, er, er), 3], [SPH_(6, 4), TM(c.x + out.x * er * 0.55, c.y + out.y * er * 0.55, c.z + out.z * er * 0.55, er * 0.55, er * 0.55, er * 0.55), 4]); }
  if (!o.armour || o.armour === "arthrodire") { const ml = L * hd * (o.mouth ?? 0.5), sm = hd * (o.mouth ?? 0.5) / 2, ym = yS(sm) - hS(sm) * (o.flatHead ? 0.1 : o.mouthLow ? 0.6 : 0.3);
    for (const sd of [-1, 1]) P.push([SPH_(6, 3), TM(sd * (o.armour ? W * 1.05 : wS(sm) * 0.97), ym, zN - ml / 2, L * 0.0035, L * 0.003, ml / 2, 0, -sd * Math.atan2(wS(sm * 2), ml) * 0.9), 4]);
    // teeth along the jaws, and what each group had besides: big fangs at the front in the lobe-finned predators (Eusthenopteron, the
    // porolepiforms, the elpistostegalians), a whorl of curved tusks at the tip of Onychodus's lower jaw, and in the arthrodires no teeth at
    // all but self-sharpening bony blades. Lungfish had none along the jaws: they crushed food between tooth plates inside the mouth.
    if (o.teeth && !o.lod) { const s1 = hd * (o.mouth ?? 0.5), n = lo ? 6 : 14, ts = L * (o.toothSize ?? 0.004);
      for (const sd of [-1, 1]) {
        if (o.teeth === "blades") { for (let k = 0; k < 3; k++) { const z = zS(s1 * (0.2 + 0.25 * k)), x = sd * W * 1.04;
          P.push([CONE(1), TM(x, ym + 0.001, z, L * 0.005, L * 0.02, L * 0.012, Math.PI), 2], [CONE(1), TM(x, ym - 0.001, z - L * 0.01, L * 0.005, L * 0.02, L * 0.012), 2]); } continue; }
        for (let k = 0; k < n; k++) { const ss = s1 * (0.06 + 0.9 * k / n), x = sd * wS(ss) * 0.99, z = zS(ss);
          P.push([CONE(1), TM(x, ym - ts * 0.3, z, ts * 0.35, ts, ts * 0.35, Math.PI), 6], [CONE(1), TM(x * 0.97, ym - ts, z - ts * 0.5, ts * 0.35, ts, ts * 0.35), 6]); }
        if (o.teeth === "fangs") for (const ss of [s1 * 0.1, s1 * 0.22]) P.push([CONE(1), TM(sd * wS(ss) * 1.0, ym - ts * 0.9, zS(ss), ts * 0.7, ts * 3.2, ts * 0.7, Math.PI), 6]); }
      if (o.teeth === "tusks") for (let k = 0; k < 3; k++) P.push([CONE(1), TM((k - 1) * L * 0.006, ym + ts, zS(0.012), ts * 0.8, ts * 4, ts * 0.8, -0.5), 6]); } }
  const g = mergeP(P);
  // the head of a bony fish is a case of separate dermal bones, ornamented and fitted together along sutures, not scales: tag it so
  if (!o.armour && o.skull !== false) { const p = g.attributes.position, pt = g.attributes.part, zh = zS(hd * 0.97); for (let i = 0; i < p.count; i++) if (pt.getX(i) === 0 && p.getZ(i) > zh) pt.setX(i, 5); }
  return g; };
// colour a fish: dark back and pale belly, fins and armour a shade apart, the gill cover's edge, and blotches where the species is mottled
function paintFish(geo, sp) { const p = geo.attributes.position, n = geo.attributes.normal, pt = geo.attributes.part, col = new Float32Array(p.count * 3), o = sp.o, L = o.L, hd = o.head ?? 0.22;
  const a = new THREE.Color(sp.col), b = new THREE.Color(sp.col2 ?? sp.col), c = new THREE.Color(), fin = a.clone().lerp(b, 0.3).multiplyScalar(0.78), bone = a.clone().lerp(new THREE.Color(0xb4aa92), 0.4);
  const iris = new THREE.Color(0x8c7a4c), dark = new THREE.Color(0x0d0b09), tooth = new THREE.Color(0xcfc3a5);
  for (let i = 0; i < p.count; i++) { const t = pt.getX(i), x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (t === 3) c.copy(iris); else if (t === 4) c.copy(dark); else if (t === 6) c.copy(tooth);
    else { c.copy(b).lerp(a, clampN(0.5 + 0.8 * n.getY(i), 0, 1));
      if (t === 1) c.lerp(fin, 0.65); else if (t === 2) c.lerp(bone, 0.5); else if (t === 5) c.lerp(bone, 0.25).multiplyScalar(0.9);
      if (o.mottle) c.multiplyScalar(0.78 + 0.34 * vnoise(z / L * 16 + 3, y / L * 16 + x / L * 8));
      if (t === 0 && !o.armour && Math.abs((L / 2 - z) / L - hd) < 0.01 && Math.abs(n.getX(i)) > 0.4) c.multiplyScalar(0.72); }
    col.set([c.r, c.g, c.b], i * 3); }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3)); return geo; }
// the fishes' material: the body swims - a wave travels down it, growing toward the tail, the armoured front held stiff - and the skin carries
// its scales: round, overlapping scales on most of the lobe-finned fishes, small rhombic (diamond) scales on the early ray-fins and the
// cosmine-covered osteolepiforms, none drawn on naked skin and armour (where bony tubercles are drawn instead)
const FISHT = { value: 0 };
function fishMaterial(sp, map) { const o = sp.o, swim = sp.habit === "swim" || sp.habit === "hunt";
  const U = { uT: FISHT, uL: { value: o.L }, uAmp: { value: o.eel ? 0.09 : swim ? 0.07 : 0.03 }, uRigid: { value: o.rigid ?? (o.eel ? 0.05 : o.armour === "antiarch" ? 0.5 : o.armour ? 0.42 : 0.3) },
    uWave: { value: o.eel ? 0.6 : 1.0 }, uFreq: { value: 6.2832 * clampN(0.9 / Math.sqrt(o.L), 0.6, 4) * (swim ? 1 : 0.5) },
    uScale: { value: o.scales && !map ? o.L * (o.scaleSize ?? 0.03) : 0 }, uRound: { value: o.scales === "round" ? 1 : 0 }, uArm: { value: o.L * 0.012 } };
  const m = map ? new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, roughness: 0.55, metalness: 0.03, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: o.scales || !o.armour ? 0.42 : 0.55, metalness: 0.05, side: THREE.DoubleSide }); m.customProgramCacheKey = () => map ? "fishmap" : "fish";
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U);
    s.vertexShader = "attribute float part;\nvarying float vPart; varying vec3 vLoc; varying vec3 vLocN;\nuniform float uT, uL, uAmp, uRigid, uWave, uFreq;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      vPart = part; vLoc = position; vLocN = objectNormal;
      float fz = clamp((0.5 * uL - position.z) / uL, 0.0, 1.0), ph = 0.0;
      #ifdef USE_INSTANCING
        ph = dot(instanceMatrix[3].xz, vec2(1.7, 2.3));
      #endif
      transformed.x += uAmp * uL * smoothstep(uRigid, 1.0, fz) * (0.3 + fz) * sin(6.2832 * fz / uWave - uT * uFreq + ph);`);
    s.fragmentShader = `varying float vPart; varying vec3 vLoc; varying vec3 vLocN;
uniform float uScale, uRound, uArm, uL;
vec2 fh2(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
vec3 voro(vec2 x) { vec2 n = floor(x), f = fract(x), id = vec2(0.0); float d1 = 8.0, d2 = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), r = g + fh2(n + g) - f; float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; id = n + g; } else if (d < d2) d2 = d; }
  return vec3(sqrt(d2) - sqrt(d1), sqrt(d1), fh2(id).x); }
` + s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      vec2 tp = abs(vLocN.y) > abs(vLocN.x) ? vLoc.zx : vLoc.zy;
      if (vPart < 0.5 && uScale > 0.0) { vec2 q = vLoc.zy / uScale; float e, h;
        if (uRound > 0.5) { float row = floor(q.y); vec2 cc = vec2(q.x + 0.5 * mod(row, 2.0), q.y); vec2 c = fract(cc); e = 1.0 - smoothstep(0.0, 0.1, abs(length((c - vec2(1.0, 0.5)) * vec2(1.0, 1.2)) - 0.62)); h = fh2(floor(cc)).x; }
        else { vec2 rr = vec2(q.x + q.y, q.x - q.y) * 0.7071, r = abs(fract(rr) - 0.5); e = smoothstep(0.40, 0.48, max(r.x, r.y)); h = fh2(floor(rr)).x; }
        float fade = 1.0 - smoothstep(0.15, 0.45, fwidth(q.x));
        diffuseColor.rgb *= (1.0 - 0.34 * e * fade) * (1.0 + (h - 0.5) * 0.14 * fade); }                 // each scale's edge, and each a little different
      else if (vPart > 4.5 && vPart < 5.5) { vec2 a = tp / (uL * 0.045); vec3 v = voro(a); float fade = 1.0 - smoothstep(0.2, 0.6, fwidth(a.x));
        diffuseColor.rgb *= (1.0 - 0.45 * (1.0 - smoothstep(0.03, 0.09, v.x)) * fade) * (0.92 + 0.12 * v.z);   // the sutures between the skull bones
        vec2 b = tp / (uL * 0.008); vec3 w = voro(b); diffuseColor.rgb *= 1.0 - 0.2 * (1.0 - smoothstep(0.15, 0.3, w.y)) * (1.0 - smoothstep(0.2, 0.6, fwidth(b.x))); }   // their pitted ornament
      else if (vPart > 1.5 && vPart < 2.5) { vec2 a = tp / (uL * 0.1); vec3 v = voro(a); float fade = 1.0 - smoothstep(0.2, 0.6, fwidth(a.x));
        diffuseColor.rgb *= (1.0 - 0.5 * (1.0 - smoothstep(0.02, 0.07, v.x)) * fade) * (0.92 + 0.12 * v.z);      // armour of separate bony plates
        vec2 q = fract(tp / uArm + vec2(0.0, 0.5 * floor(tp.x / uArm))) - 0.5;
        diffuseColor.rgb *= 1.0 + 0.18 * (1.0 - smoothstep(0.15, 0.3, length(q))) * (1.0 - smoothstep(0.2, 0.5, fwidth(tp.x / uArm))); }`)   // with tubercles on them
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n if (vPart > 5.5) roughnessFactor *= 0.5; else if (vPart > 4.5 || (vPart < 0.5 && uScale > 0.0)) roughnessFactor *= 0.75;");   // the enamel of teeth, bone and scales shines a little
  };
  return m; }
// an ammonoid (goniatite): a coiled shell with the animal's arms at the opening; a nautiloid: a long straight cone
BODY.ammonoid = o => { const D = o.D, P = []; for (let k = 0; k < 28; k++) { const a = k / 28 * Math.PI * 4, r = D * 0.07 * Math.exp(a * 0.17); P.push([SPH(8, 6), TM(Math.cos(a) * r, Math.sin(a) * r, 0, r * 0.55, r * 0.55, r * 0.35)]); }
  const a = Math.PI * 4, r = D * 0.07 * Math.exp(a * 0.17); for (let k = 0; k < 8; k++) P.push(between(V3(Math.cos(a) * r, Math.sin(a) * r - r * 0.3, 0), V3(Math.cos(a) * r + D * 0.25, Math.sin(a) * r - r * 0.3 - D * 0.08 + k * D * 0.02, (k - 3.5) * D * 0.02), D * 0.012, 3));
  return mergeG(P).rotateY(Math.PI / 2); };
BODY.nautiloid = o => { const L = o.L, P = [[CONE(10), TM(0, 0, -L * 0.1, L * 0.08, L, L * 0.08, -Math.PI / 2)]]; for (let k = 0; k < 10; k++) P.push(between(V3(0, 0, L * 0.4), V3(Math.sin(k) * L * 0.06, Math.cos(k) * L * 0.06, L * 0.55), L * 0.008, 3)); P.push([SPH(6, 4), TM(L * 0.06, L * 0.03, L * 0.38, L * 0.02, L * 0.02, L * 0.02)]); return mergeG(P); };
// a crinoid: a long jointed stalk, a cup, and feathery arms; a rugose 'horn' coral; a tabulate coral colony; a stromatoporoid dome
BODY.crinoid = o => { const H = o.H, P = [between(V3(0, 0, 0), V3(0, H * 0.75, 0), H * 0.012, 6), [new THREE.CylinderGeometry(1, 0.5, 1, 10), TM(0, H * 0.78, 0, H * 0.04, H * 0.06, H * 0.04)]];
  for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; let p = V3(Math.cos(a) * H * 0.04, H * 0.8, Math.sin(a) * H * 0.04); for (let s = 0; s < 4; s++) { const q = p.clone().add(V3(Math.cos(a) * H * 0.05, H * 0.05 - s * H * 0.01, Math.sin(a) * H * 0.05)); P.push(between(p, q, H * 0.006, 3)); p = q; } }
  return mergeG(P); };
BODY.horncoral = o => { const H = o.H, P = [[new THREE.CylinderGeometry(1, 0.15, 1, 12, 1, false), TM(H * 0.15, H * 0.45, 0, H * 0.22, H, H * 0.22, 0, 0, -0.35)]]; for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; P.push(between(V3(H * 0.32 + Math.cos(a) * H * 0.18, H * 0.92, Math.sin(a) * H * 0.18), V3(H * 0.32 + Math.cos(a) * H * 0.3, H * 1.1, Math.sin(a) * H * 0.3), H * 0.02, 3)); } return mergeG(P); };
BODY.tabulate = o => { const H = o.H, P = []; for (let k = 0; k < 40; k++) { const a = k * 2.4, r = Math.sqrt(k / 40) * H * 0.7, h = H * (1 - (r / (H * 0.7)) ** 2 * 0.6); P.push([new THREE.CylinderGeometry(H * 0.07, H * 0.07, h, 6), TM(Math.cos(a) * r, h / 2, Math.sin(a) * r)]); } return mergeG(P); };
BODY.stromatoporoid = o => { const H = o.H, P = []; for (let k = 0; k < 6; k++) P.push([new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), TM(0, -k * H * 0.03, 0, H * (1.6 - k * 0.12), H * (0.8 - k * 0.1), H * (1.5 - k * 0.12))]); for (let k = 0; k < 30; k++) { const a = k * 2.4, r = Math.sqrt(k / 30) * H * 1.3; P.push([new THREE.SphereGeometry(1, 5, 3), TM(Math.cos(a) * r, H * 0.8 * Math.sqrt(Math.max(0, 1 - (r / (H * 1.55)) ** 2)), Math.sin(a) * r, H * 0.08, H * 0.05, H * 0.08)]); } return mergeG(P); };
BODY.eurypterid = o => { const L = o.L, P = [[SPH(10, 6), TM(0, L * 0.05, L * 0.34, L * 0.16, L * 0.05, L * 0.12)]];
  for (let k = 0; k < 12; k++) { const z = L * 0.2 - k * L * 0.05, w = L * 0.17 * (1 - k * 0.06); P.push([SPH(8, 4), TM(0, L * 0.05, z, w, L * 0.04, L * 0.03)]); }
  P.push([CONE(4), TM(0, L * 0.05, -L * 0.48, L * 0.03, L * 0.14, L * 0.012, -Math.PI / 2)]); for (const sd of [-1, 1]) { for (let k = 0; k < 4; k++) P.push(between(V3(sd * L * 0.1, L * 0.03, L * (0.4 - k * 0.04)), V3(sd * L * 0.28, 0, L * (0.44 - k * 0.07)), L * 0.012, 4));
    P.push([SPH(6, 3), TM(sd * L * 0.25, L * 0.02, L * 0.18, L * 0.1, L * 0.012, L * 0.07)]); P.push([SPH(5, 4), TM(sd * L * 0.08, L * 0.09, L * 0.4, L * 0.025, L * 0.02, L * 0.035)]); }
  return mergeG(P); };
// a stonewort (charophyte): green algal stems with whorls of branchlets at each joint, in a small meadow on the bottom
BODY.charophyte = o => { const H = o.H, P = [];
  for (let k = 0; k < 5; k++) { const a = k * 2.4, base = V3(Math.cos(a) * H * 0.15, 0, Math.sin(a) * H * 0.15); let p = base.clone(), d = V3(Math.cos(a) * 0.15, 1, Math.sin(a) * 0.15).normalize();
    for (let n = 0; n < 4; n++) { const q = p.clone().addScaledVector(d, H * 0.23); P.push(between(p, q, H * 0.008, 1));
      for (let b = 0; b < 5; b++) { const ba = b / 5 * 6.2832 + n, bd = V3(Math.cos(ba), 0.6, Math.sin(ba)).normalize(); P.push(between(q, q.clone().addScaledVector(bd, H * 0.09 * (1 - n * 0.1)), H * 0.004, 1)); }
      p = q; d.x += Math.cos(a) * 0.05; d.normalize(); } }
  return mergeG(P); };
// a freshwater mussel half-buried in the sand, its shell gaping a little, two short siphons drawing in water to filter
BODY.mussel = o => { const L = o.L, P = [];
  for (const sd of [-1, 1]) P.push([SPH(12, 6), TM(sd * L * 0.06, L * 0.2, 0, L * 0.1, L * 0.24, L * 0.5, 0, 0, sd * 0.18)]);
  for (const sd of [-1, 1]) P.push(between(V3(sd * L * 0.03, L * 0.38, -L * 0.38), V3(sd * L * 0.05, L * 0.55, -L * 0.48), L * 0.03, 3));
  return mergeG(P); };
// a horseshoe-crab relative (xiphosuran): a domed, horseshoe-shaped head shield swept back into spines, a smaller hind shield with spines
// along its edges, and a long tail spine
BODY.xiphosuran = o => { const L = o.L, P = [[new THREE.SphereGeometry(1, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), TM(0, 0, L * 0.18, L * 0.32, L * 0.1, L * 0.24)]];
  for (const sd of [-1, 1]) { P.push([CONE(3), TM(sd * L * 0.3, L * 0.01, -L * 0.06, L * 0.03, L * 0.16, L * 0.02, -Math.PI / 2 + 0.2, 0, sd * 0.25)]); P.push([SPH(5, 4), TM(sd * L * 0.12, L * 0.09, L * 0.24, L * 0.025, L * 0.02, L * 0.035)]); }
  P.push([new THREE.SphereGeometry(1, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2), TM(0, 0, -L * 0.12, L * 0.2, L * 0.07, L * 0.14)]);
  for (let k = 0; k < 5; k++) for (const sd of [-1, 1]) P.push([CONE(3), TM(sd * L * 0.2, L * 0.01, -L * (0.04 + k * 0.045), L * 0.012, L * 0.06, L * 0.01, 0, 0, -sd * 1.4)]);
  P.push(between(V3(0, L * 0.02, -L * 0.24), V3(0, L * 0.015, -L * 0.62), L * 0.018, 3)); return mergeG(P); };
// Attercopus, a spider relative (an uraraneid: Selden, Shear & Sutton 2008), drawn after its reconstruction: a smooth rounded carapace
// bearing the eyes, chelicerae and a pair of leg-like pedipalps in front; four pairs of long legs, each jointed (femur arching up to a
// knee above the body, then down to the foot), pale at the joints; a long abdomen of separate plates, pale-banded (a true spider's is a
// soft, unsegmented bag); and, behind, a long thin jointed tail, the flagellum - a spider has none. Coloured here part by part.
BODY.attercopus = o => { const L = o.L, B = [], J = [], E = [], seg = (a, b, r0, r1) => { const p = between(a, b, 1, 4); p[1].compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), b.clone().sub(a).normalize()), V3(1, 1, 1));
    const g = new THREE.CylinderGeometry(r1, r0, a.distanceTo(b), 5, 1, true); return [g, p[1]]; }, joint = (p, r) => J.push([SPH(4, 3), TM(p.x, p.y, p.z, r, r, r)]);
  B.push([SPH(10, 7), TM(0, L * 0.16, L * 0.27, L * 0.23, L * 0.1, L * 0.25)]);                                           // the carapace
  B.push([SPH(5, 4), TM(0, L * 0.245, L * 0.41, L * 0.03, L * 0.022, L * 0.03)]); for (const sd of [-1, 1]) for (const dz of [0, 0.03]) E.push([SPH(3, 2), TM(sd * L * 0.022, L * 0.25, L * (0.43 - dz), L * 0.011, L * 0.011, L * 0.011)]);
  for (const sd of [-1, 1]) { B.push([SPH(6, 4), TM(sd * L * 0.035, L * 0.1, L * 0.48, L * 0.03, L * 0.035, L * 0.045, 0.4)]);   // chelicerae
    const a = V3(sd * L * 0.07, L * 0.12, L * 0.43), k1 = V3(sd * L * 0.12, L * 0.2, L * 0.56), k2 = V3(sd * L * 0.15, L * 0.08, L * 0.68);   // a pedipalp
    B.push(seg(a, k1, L * 0.028, L * 0.024)); B.push(seg(k1, k2, L * 0.024, L * 0.02)); joint(k1, L * 0.027); joint(k2, L * 0.022); }
  // the legs, front pair reaching forward, back pair back: from the side of the carapace up to the knee, down, and out to the foot
  [[0.4, 1.0, 0.85], [0.31, 0.4, 0.72], [0.21, -0.2, 0.72], [0.12, -0.8, 0.9]].forEach(([z, az, ln]) => { for (const sd of [-1, 1]) { const len = L * ln;
    const dir = (h, y) => V3(sd * Math.cos(az) * h, y, Math.sin(az) * h), base = V3(sd * L * 0.18, L * 0.13, L * z);
    const pts = [base, base.clone().add(dir(len * 0.3, L * 0.16)), base.clone().add(dir(len * 0.44, L * 0.15)), base.clone().add(dir(len * 0.7, L * 0.02)), base.clone().add(dir(len * 0.95, -L * 0.13))];
    for (let i = 0; i < 4; i++) { B.push(seg(pts[i], pts[i + 1], L * (0.045 - i * 0.007), L * (0.04 - i * 0.007))); if (i) joint(pts[i], L * (0.044 - i * 0.007)); } } });
  // the abdomen: overlapping plates, pale between, narrowing behind to the base of the flagellum
  for (let k = 0; k < 9; k++) { const f = k / 8, z = L * (0.03 - k * 0.062), w = L * 0.215 * (0.86 + 0.14 * Math.sin(Math.PI * f)) * (1 - 0.45 * f ** 3), h = L * 0.11 * (1 - 0.35 * f * f), y = L * (0.15 - 0.02 * f);
    B.push([SPH(9, 5), TM(0, y, z, w, h, L * 0.045)]); J.push([SPH(9, 3), TM(0, y, z - L * 0.031, w * 0.99, h * 0.975, L * 0.012)]); }
  // the flagellum: a long whip of small joints, rising and curving away behind
  let p = V3(0, L * 0.12, -L * 0.52); for (let k = 0; k < 12; k++) { const t = (k + 1) / 12, q = V3(Math.sin(t * 2.2) * L * 0.12, L * (0.12 + 0.3 * t * t), -L * (0.52 + 0.85 * t));
    B.push(seg(p, q, L * (0.016 - 0.008 * t), L * (0.015 - 0.008 * t))); joint(q, L * (0.017 - 0.008 * t)); p = q; }
  const g = colourParts([[B, 0x8c4a2a], [J, 0xd8a47c], [E, 0x1c1210]]), n = g.attributes.normal, c = g.attributes.color;
  for (let i = 0; i < n.count; i++) { const s = 0.72 + 0.28 * clampN(n.getY(i) * 0.5 + 0.5, 0, 1); c.setXYZ(i, c.getX(i) * s, c.getY(i) * s, c.getZ(i) * s); }   // darker beneath
  return g; };
// A big stylonurine sea scorpion, after the reconstructions of Hallipterus (Tetlie 2008; Commons drawings by Qohelet12 and Ichthyovenator):
// an oval head shield, longer than wide, with a smooth rim and tiny close-set eyes; three short front pairs of legs bristling with flat
// spines (for raking food from the bottom), two long pairs for walking - no swimming paddles; a broad body of six plates, then six narrow
// rings with spiny side-flaps, and a spear-shaped tail spine. Only its head shield and front legs are actually known: the rest is filled
// in from its relatives, as the reconstructions do. Colour unknown.
BODY.stylonurid = o => { const L = o.L, B = [], M = [], E = [], seg = (a, b, r0, r1) => { const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), b.clone().sub(a).normalize()), V3(1, 1, 1));
    return [new THREE.CylinderGeometry(r1, r0, a.distanceTo(b), 6, 1, true), m]; }, knob = (p, r) => M.push([SPH(4, 3), TM(p.x, p.y, p.z, r, r, r)]);
  B.push([SPH(14, 8), TM(0, L * 0.05, L * 0.36, L * 0.125, L * 0.05, L * 0.15)]); M.push([SPH(14, 3), TM(0, L * 0.045, L * 0.36, L * 0.133, L * 0.012, L * 0.158)]);   // the head shield and its rim
  for (const sd of [-1, 1]) E.push([SPH(4, 3), TM(sd * L * 0.017, L * 0.1, L * 0.39, L * 0.008, L * 0.006, L * 0.01)]); B.push([SPH(5, 3), TM(0, L * 0.101, L * 0.395, L * 0.006, L * 0.008, L * 0.022)]);   // the eyes, and the ridge between
  // the body: six broad plates, pale-edged, then six narrow rings with backward-pointing side flaps
  const WPRE = [0.118, 0.128, 0.128, 0.12, 0.106, 0.09];
  for (let k = 0; k < 12; k++) { const pre = k < 6, z = pre ? L * (0.225 - k * 0.05) : L * (0.225 - 5 * 0.05 - 0.04 - (k - 6) * 0.032), w = pre ? L * WPRE[k] : L * (0.068 - (k - 6) * 0.006), h = pre ? L * 0.042 : L * (0.032 - (k - 6) * 0.002), zl = pre ? L * 0.038 : L * 0.026;
    const y = L * (0.05 - (pre ? 0 : 0.004 * (k - 5)));
    B.push([SPH(10, 5), TM(0, y, z, w, h, zl)]); M.push([SPH(10, 3), TM(0, y, z - zl * 0.75, w * 0.99, h * 0.96, zl * 0.25)]);
    if (!pre) for (const sd of [-1, 1]) B.push([CONE(3), TM(sd * w * 1.0, y - h * 0.3, z - zl * 0.7, L * 0.01, L * 0.055, L * 0.006, -Math.PI / 2 + 0.3, 0, -sd * 0.45)]); }
  const zt = L * (0.225 - 5 * 0.05 - 0.04 - 5 * 0.032); B.push([SPH(8, 4), TM(0, L * 0.024, zt - L * 0.09, L * 0.03, L * 0.012, L * 0.1)]); B.push([CONE(4), TM(0, L * 0.024, zt - L * 0.2, L * 0.012, L * 0.05, L * 0.007, -Math.PI / 2)]);   // the tail spine
  // the legs: three short spiny front pairs reaching forward and out, two long walking pairs, the last reaching back
  [[0.44, 1.2, 0.13, 1], [0.41, 0.8, 0.15, 1], [0.38, 0.4, 0.17, 1], [0.33, -0.1, 0.3, 0], [0.29, -0.65, 0.38, 0]].forEach(([z, az, ln, spiny]) => { for (const sd of [-1, 1]) { const len = L * ln;
    const dir = (hh, y) => V3(sd * Math.cos(az) * hh, y, Math.sin(az) * hh), base = V3(sd * L * 0.1, L * 0.03, L * z);
    const pts = [base, base.clone().add(dir(len * 0.3, L * 0.05)), base.clone().add(dir(len * 0.55, L * 0.045)), base.clone().add(dir(len * 0.8, L * 0.01)), base.clone().add(dir(len, -L * 0.03))];
    for (let i = 0; i < 4; i++) { const r0 = L * (0.016 - i * 0.003); B.push(seg(pts[i], pts[i + 1], r0, r0 * 0.85)); if (i) knob(pts[i], r0 * 1.05);
      if (spiny && i) for (const e of [0.35, 0.7]) { const p = pts[i].clone().lerp(pts[i + 1], e), d = pts[i + 1].clone().sub(pts[i]).normalize(); B.push(seg(p, p.clone().addScaledVector(d, L * 0.03).add(V3(0, -L * 0.012, 0)).addScaledVector(V3(-d.z, 0, d.x), L * 0.012), L * 0.003, L * 0.0008)); } } } });
  for (const sd of [-1, 1]) B.push(seg(V3(sd * L * 0.015, L * 0.03, L * 0.48), V3(sd * L * 0.02, L * 0.02, L * 0.53), L * 0.008, L * 0.005));   // the chelicerae
  const g = colourParts([[B, 0x6a5634], [M, 0xa48a5c], [E, 0x16120c]]), n = g.attributes.normal, c = g.attributes.color;
  for (let i = 0; i < n.count; i++) { const k = 0.7 + 0.3 * clampN(n.getY(i) * 0.5 + 0.5, 0, 1); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); }
  return g; };
// The small life that almost never fossilises, drawn at its real, tiny size (look closely):
// a cloud of seed shrimps (ostracods), each a speck 1-3 mm, a two-valved shell round a tiny crustacean, drifting and darting together
BODY.swarm = o => { const r = seeded(611), P = []; for (let k = 0; k < 60; k++) { const a = r() * 6.28, b = Math.acos(2 * r() - 1), d = Math.cbrt(r()) * o.L / 2, s = 0.0008 + r() * 0.0012;
    P.push([SPH(3, 2), TM(Math.sin(b) * Math.cos(a) * d, Math.cos(b) * d * 0.6, Math.sin(b) * Math.sin(a) * d, s, s * 0.75, s * 1.3, r(), r() * 6, 0)]); } return mergeG(P); };
// mites (round, under a millimetre) and springtails (slim, 1-2 mm) on a patch of the litter
BODY.litterbugs = o => { const r = seeded(733), M = [], S = []; for (let k = 0; k < 40; k++) { const x = (r() - 0.5) * o.L, z = (r() - 0.5) * o.L;
    if (k % 3) M.push([SPH(3, 2), TM(x, 0.0004, z, 0.0004, 0.0003, 0.0005)]); else S.push([SPH(3, 2), TM(x, 0.0004, z, 0.0003, 0.0003, 0.0008, 0, r() * 6, 0)]); }
  return colourParts([[M, 0x6a2c1c], [S, 0x8a8478]]); };
// a burrowing worm's doorstep on the mud: coiled casts of mud it has swallowed and passed, and the open mouths of burrows
BODY.wormcasts = o => { const r = seeded(919), C = [], H = []; for (let k = 0; k < 7; k++) { const x = (r() - 0.5) * o.L, z = (r() - 0.5) * o.L;
    if (k % 2) { for (let q = 0; q < 6; q++) { const a = q * 1.1, rr = 0.012 - q * 0.0015; C.push([SPH(5, 3), TM(x + Math.cos(a) * rr, 0.004 + q * 0.003, z + Math.sin(a) * rr, 0.006, 0.004, 0.006)]); } }
    else H.push([new THREE.CylinderGeometry(0.006, 0.004, 0.004, 8), TM(x, 0.0015, z)]); }
  return colourParts([[C, 0x6e6456], [H, 0x1c1a16]]); };
// a centipede: a flattened body of segments, one pair of long legs to each, long feelers, and poison fangs at the front
BODY.centipede = o => { const L = o.L, P = [];
  for (let k = 0; k < 16; k++) { const z = L / 2 - k * L / 16, x = Math.sin(k * 0.4) * L * 0.03; P.push([SPH(6, 3), TM(x, L * 0.025, z, L * 0.045, L * 0.018, L * 0.03)]);
    for (const sd of [-1, 1]) P.push(between(V3(x + sd * L * 0.04, L * 0.02, z), V3(x + sd * L * 0.12, 0, z - L * 0.04), L * 0.004, 3)); }
  for (const sd of [-1, 1]) { P.push(between(V3(sd * L * 0.02, L * 0.03, L * 0.52), V3(sd * L * 0.12, L * 0.04, L * 0.8), L * 0.004, 3)); P.push(between(V3(sd * L * 0.03, L * 0.02, L * 0.5), V3(sd * L * 0.01, L * 0.015, L * 0.58), L * 0.01, 3)); }
  return mergeG(P); };
BODY.millipede = o => { const L = o.L, P = []; for (let k = 0; k < 24; k++) { const z = L / 2 - k * L / 24, x = Math.sin(k * 0.3) * L * 0.04; P.push([SPH(6, 4), TM(x, L * 0.035, z, L * 0.03, L * 0.03, L * 0.025)]); for (const sd of [-1, 1]) P.push(between(V3(x + sd * L * 0.02, L * 0.02, z), V3(x + sd * L * 0.05, 0, z), L * 0.004, 3)); } return mergeG(P); };
BODY.scorpion = o => { const L = o.L, P = [[SPH(8, 5), TM(0, L * 0.05, L * 0.12, L * 0.12, L * 0.05, L * 0.22)]]; let p = V3(0, L * 0.05, -L * 0.1);
  for (let k = 0; k < 6; k++) { const q = p.clone().add(V3(0, L * 0.07, -L * 0.05 + k * L * 0.02)); P.push(between(p, q, L * (0.04 - k * 0.004), 5)); p = q; } P.push([CONE(5), TM(p.x, p.y, p.z + L * 0.03, L * 0.02, L * 0.08, L * 0.02, Math.PI / 2)]);
  for (const sd of [-1, 1]) { for (let k = 0; k < 4; k++) P.push(between(V3(sd * L * 0.08, L * 0.04, L * (0.2 - k * 0.07)), V3(sd * L * 0.22, 0, L * (0.25 - k * 0.1)), L * 0.01, 4)); P.push(between(V3(sd * L * 0.06, L * 0.05, L * 0.32), V3(sd * L * 0.16, L * 0.05, L * 0.48), L * 0.02, 5)); P.push([SPH(6, 4), TM(sd * L * 0.17, L * 0.05, L * 0.52, L * 0.05, L * 0.03, L * 0.06)]); }
  return mergeG(P); };
// land plants. Each returns its woody parts, and its foliage as flat leafy panels carrying a drawn texture: { wood, leaf, kind }.
// ---- the foliage textures, drawn once: real branching and leaf patterns on transparent ground ----
// Seen from afar, a texture is drawn from its smaller copies (mipmaps), in which fine leaves average out to faint, half-transparent smudges
// that fall below the cut-off and vanish: the forest stood leafless, a stand of dead poles, beyond a few tens of metres. So the smaller
// copies are made here, and in each the leaves' opacity is lifted to keep about as much of the spray solid as there is in the full one.
function coverageMips(t) { const lv = [t.image]; let raw = t.image;
  for (let k = 1; raw.width > 1 || raw.height > 1; k++) { const w = Math.max(1, raw.width >> 1), h = Math.max(1, raw.height >> 1), n = document.createElement("canvas"); n.width = w; n.height = h;
    const g = n.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(raw, 0, 0, w, h); raw = n;
    const b = document.createElement("canvas"); b.width = w; b.height = h; const gb = b.getContext("2d"), d = g.getImageData(0, 0, w, h), a = d.data, boost = 1 + 0.6 * k;
    for (let i = 3; i < a.length; i += 4) a[i] = Math.min(255, a[i] * boost); gb.putImageData(d, 0, 0); lv.push(b); }
  t.mipmaps = lv; t.generateMipmaps = false; t.minFilter = THREE.LinearMipmapLinearFilter; return t; }
const leafTex = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.lineCap = "round"; draw(g, w, h, seeded(w * 7 + h * 3));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return coverageMips(t); };
// Archaeopteris: one lateral branch system, flat (planated) like a great fern frond. Three orders of branching, as the fossils show (Beck
// 1962; Carluccio et al. 1966; Trivett 1993): the branch axis up the middle; along it, alternately, frond-like penultimate branches up to
// about a metre long; along those, close-set ultimate branches a few cm to ~10 cm long; and on these, in two rows, small wedge- to
// fan-shaped leaves 1-3 cm long. Drawn for a ~4 m branch (4 mm a pixel), so the foliage is as dense and lacy as the real sprays.
const TEX_ARCH = leafTex(512, 1024, (g, W, H, r) => {
  const leaf = (x, y, ang, len, wid) => { g.save(); g.translate(x, y); g.rotate(ang); g.fillStyle = `hsl(${78 + r() * 22}, ${30 + r() * 20}%, ${24 + r() * 16}%)`; g.beginPath(); g.moveTo(0, 0);
    g.quadraticCurveTo(-wid * 0.9, -len * 0.55, -wid * 0.5, -len); g.quadraticCurveTo(0, -len * 1.12, wid * 0.5, -len); g.quadraticCurveTo(wid * 0.9, -len * 0.55, 0, 0); g.fill(); g.restore(); };
  const line = (x0, y0, x1, y1, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  const cx = W / 2, top = 16, bot = H - 4, n = 30;
  for (let k = 0; k < n; k++) { const t = 0.02 + 0.97 * k / n, y = bot - (bot - top) * t, sd = k % 2 ? 1 : -1, fa = sd * (0.85 + (r() - 0.5) * 0.12);
    const fl = (W / 2 - 14) / Math.sin(0.85) * Math.pow(Math.sin(Math.PI * Math.min(1, 0.14 + t * 0.95)), 0.75) * (1 - 0.25 * t);   // the frond's length: longest toward the middle
    line(cx, y, cx + Math.sin(fa) * fl, y - Math.cos(fa) * fl, 1.6, "#4a4630");
    for (let q = 4; q < fl; q += 7) { const f = q / fl, px = cx + Math.sin(fa) * q, py = y - Math.cos(fa) * q, ua = fa + (Math.floor(q / 7) % 2 ? 1 : -1) * 0.85;
      const ul = 24 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.25 + f * 0.8)), 0.6) * (1 - 0.45 * f) + 4;           // an ultimate branch, shorter toward the frond's tip
      line(px, py, px + Math.sin(ua) * ul, py - Math.cos(ua) * ul, 1, "#4e5230");
      for (let e = 2; e < ul; e += 3.4) { const ex = px + Math.sin(ua) * e, ey = py - Math.cos(ua) * e, s = 1 - 0.35 * e / ul;
        for (const side of [-1, 1]) leaf(ex, ey, ua + side * (0.65 + r() * 0.3), 6 * s * (0.85 + r() * 0.3), 4.2 * s); }
      leaf(px + Math.sin(ua) * ul, py - Math.cos(ua) * ul, ua, 5.5, 4); } }
  line(cx, bot, cx, top, 4.5, "#463c2c"); });
// a lycopsid's leafy shoot: a green stem densely clothed in small, narrow, spirally set leaves (microphylls) a few cm long
const TEX_LYCO = leafTex(64, 512, (g, W, H, r) => { const cx = W / 2;
  for (let y = H - 3; y > 6; y -= 1.8) for (const sd of [-1, 1]) { const a = sd * (0.45 + r() * 0.5), l = 12 + r() * 12; g.strokeStyle = `hsl(${78 + r() * 22}, ${32 + r() * 16}%, ${24 + r() * 14}%)`; g.lineWidth = 3;
    g.beginPath(); g.moveTo(cx + sd * 2, y); g.lineTo(cx + sd * 2 + Math.sin(a) * l, y - Math.cos(a) * l); g.stroke(); }
  g.fillStyle = "#4c5a2e"; g.fillRect(cx - 3, 4, 6, H - 8); });
// the early fern-like plants and the shrubby progymnosperms: no flat leaves yet, but finely forked, three-dimensional ultimate appendages on
// branching axes (as in the iridopterids and aneurophytes)
const TEX_FERN = leafTex(256, 512, (g, W, H, r) => { const cx = W / 2;
  for (let k = 0; k < 20; k++) { const t = 0.05 + 0.9 * k / 20, y = H - 6 - (H - 20) * t, sd = k % 2 ? 1 : -1, len = (W / 2 - 10) * Math.sin(Math.PI * Math.min(1, 0.2 + t)) * (1 - 0.4 * t) + 8, a = sd * 1.0;
    g.strokeStyle = "#566a30"; g.lineWidth = 2.2; g.beginPath(); g.moveTo(cx, y); g.lineTo(cx + Math.sin(a) * len, y - Math.cos(a) * len); g.stroke();
    for (let q = 5; q < len; q += 6) { const px = cx + Math.sin(a) * q, py = y - Math.cos(a) * q;
      for (const s2 of [-1, 1]) { const b = a + s2 * 0.9, l = 10 * (1 - 0.5 * q / len), mx = px + Math.sin(b) * l, my = py - Math.cos(b) * l;
        g.strokeStyle = `hsl(${82 + r() * 16}, ${34 + r() * 14}%, ${24 + r() * 12}%)`; g.lineWidth = 2; g.beginPath(); g.moveTo(px, py); g.lineTo(mx, my);
        g.lineTo(mx + Math.sin(b - 0.45) * l * 0.55, my - Math.cos(b - 0.45) * l * 0.55); g.moveTo(mx, my); g.lineTo(mx + Math.sin(b + 0.45) * l * 0.55, my - Math.cos(b + 0.45) * l * 0.55); g.stroke(); } } }
  g.strokeStyle = "#4e5a2c"; g.lineWidth = 4; g.beginPath(); g.moveTo(cx, H - 4); g.lineTo(cx, 8); g.stroke(); });
// a leaf spray is thin and lets light through: both faces are lit as the upper one (shaded as the back face, they were black from below)
// dead: shed, browning foliage (the drift line), drawn from the leaves' pattern without their green, coloured by each piece
// a whorl of leaves, as a horsetail relative carries at each joint: narrow leaves radiating from the stem, each forked once or twice
const TEX_WHORL = leafTex(256, 256, (g, W, H, r) => { const c = W / 2;
  for (let k = 0; k < 10; k++) { const a = k / 10 * 6.2832 + r() * 0.2, l = W * (0.38 + r() * 0.08), m = l * 0.55, mx = c + Math.cos(a) * m, my = c + Math.sin(a) * m;
    g.strokeStyle = `hsl(${85 + r() * 15}, ${35 + r() * 15}%, ${24 + r() * 12}%)`; g.lineWidth = 6; g.beginPath(); g.moveTo(c, c); g.lineTo(mx, my); g.stroke(); g.lineWidth = 4;
    for (const s2 of [-1, 1]) { const b = a + s2 * 0.32, ex = mx + Math.cos(b) * (l - m), ey = my + Math.sin(b) * (l - m); g.beginPath(); g.moveTo(mx, my); g.lineTo(ex, ey); g.stroke();
      for (const s3 of [-1, 1]) { const b2 = b + s3 * 0.25; g.lineWidth = 2.5; g.beginPath(); g.moveTo(ex, ey); g.lineTo(ex + Math.cos(b2) * l * 0.18, ey + Math.sin(b2) * l * 0.18); g.stroke(); } } } });
// a mat of mosses and liverworts on damp ground: a turf of tiny leafy shoots, and the flat, forking ribbons of thalloid liverworts
const TEX_MOSS = leafTex(256, 256, (g, W, H, r) => { const c = W / 2, pts = [];
  for (let k = 0; k < 14; k++) { const a = k / 14 * 6.2832, rr = W * (0.3 + 0.16 * r()); pts.push([c + Math.cos(a) * rr, c + Math.sin(a) * rr]); }
  g.fillStyle = "#3e5626"; g.beginPath(); pts.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); g.save(); g.clip();
  for (let k = 0; k < 2600; k++) { const x = r() * W, y = r() * H; g.fillStyle = `hsl(${80 + r() * 25}, ${35 + r() * 20}%, ${18 + r() * 20}%)`; g.fillRect(x, y, 2 + r() * 2, 2 + r() * 2); }
  for (let k = 0; k < 7; k++) { let x = c + (r() - 0.5) * W * 0.5, y = c + (r() - 0.5) * H * 0.5, a = r() * 6.28; g.strokeStyle = `hsl(${95 + r() * 10}, 40%, ${20 + r() * 8}%)`; g.lineWidth = 7;
    for (let s2 = 0; s2 < 3; s2++) { const nx = x + Math.cos(a) * 18, ny = y + Math.sin(a) * 18; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; a += (r() - 0.5) * 1.2; } }
  g.restore(); });
const folMat = (t, dead) => { const m = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.85 });
  m.customProgramCacheKey = () => dead ? "dead" : "live";
  m.onBeforeCompile = s => { if (dead) s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\n diffuseColor.rgb = vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)) * 2.2);");
    s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>",   // (the chunk is still an #include at this point: expand it, then edit it)
    THREE.ShaderChunk.normal_fragment_begin.replace("float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;", "float faceDirection = 1.0;") +
    "\n if (dot(normal, normalize(vViewPosition)) < 0.0) diffuseColor.rgb *= 0.62;"); }; return m; };   // seen from beneath, the light comes through, dimmer
const FOLM = { arch: folMat(TEX_ARCH), lyco: folMat(TEX_LYCO), fern: folMat(TEX_FERN), dead: folMat(TEX_ARCH, true), whorl: folMat(TEX_WHORL), moss: folMat(TEX_MOSS) };
// a flat leafy panel: from point a, running along u for length l (the texture's height), w wide along v; tint varies its colour a little
const panel = (Q, a, u, v, l, w, tint = 1) => Q.push({ a: a.clone(), u: u.clone().normalize(), v: v.clone().normalize(), l, w, tint });
function panelsGeo(Q) { const n = Q.length * 6, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3); let o = 0;
  for (const q of Q) { const nn = q.u.clone().cross(q.v).normalize(); if (nn.y < 0) nn.negate();
    for (const [s, t] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 0], [0.5, 1], [-0.5, 1]]) { const p = q.a.clone().addScaledVector(q.v, s * q.w).addScaledVector(q.u, t * q.l);
      pos.set([p.x, p.y, p.z], o * 3); nor.set([nn.x, nn.y, nn.z], o * 3); uv.set([s + 0.5, t], o * 2); col.set(Array.isArray(q.tint) ? q.tint : [q.tint, q.tint, q.tint * 0.95], o * 3); o++; } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); return g; }
// Archaeopteris, the first modern tree (Beck 1960, 1962; Meyer-Berthaud, Scheckler & Wendt 1999). A single straight trunk of Callixylon
// wood, flared at the foot, tapering to a leader; the lower trunk bare, its old branches shed; above, a narrow crown of lateral branches
// set in a spiral, near-horizontal, longest at the bottom, each bearing its leaves in one flat, frond-like branch system (the 'fern'
// in its name: it was first described as a fern). They were deciduous: whole branch systems were shed, and lie on the ground below.
// (These replaced flat green boxes two to three metres square, one per branch.)
const BRANCH_G = new THREE.CylinderGeometry(1, 1, 1, 3, 1, true);
BODY.archaeopteris = o => { const H = o.H, r = seeded(911 + (o.v ?? 0) * 37), P = [], Q = [], up = V3(0, 1, 0);
  // a sapling has a slim trunk and branches nearly to the ground; an old giant, a massive trunk and a broad crown
  const tr = new THREE.CylinderGeometry(H * 0.0035, H * (o.giant ? 0.025 : o.young ? 0.016 : 0.02), H * 0.99, 8, 6, true).translate(0, H * 0.495, 0), tp = tr.attributes.position;
  for (let i = 0; i < tp.count; i++) { const f = 1 + 0.9 * Math.exp(-tp.getY(i) / (H * 0.025)); tp.setX(i, tp.getX(i) * f); tp.setZ(i, tp.getZ(i) * f); }
  tr.computeVertexNormals(); P.push([tr, I4]);
  for (let k = 0; k < 2; k++) { const y = H * (0.18 + 0.2 * r()), az = r() * 6.28; P.push(between(V3(0, y, 0), V3(Math.cos(az) * H * 0.03, y + H * 0.004, Math.sin(az) * H * 0.03), H * 0.003, 1)); }   // stubs of shed branches
  // The crown in tiers, as Retallack draws it: whorl-like layers of branches, widest at the bottom, each a dense flat pad of foliage arching
  // over at its edge, and from beneath them leafy shoots hanging down (the ultimate branches were pendulous). Each branch: the frond-like
  // system in two parts, the outer one bent down; and along it, sprays hanging from it.
  const nt = o.giant ? 10 : o.young ? 4 : 8 + (o.v ?? 0) % 2, per = o.young ? 3 : 5, cb = o.young ? 0.12 + 0.05 * r() : 0.36 + 0.06 * r(), bl = o.giant ? 0.27 : o.young ? 0.3 : 0.24;
  for (let t = 0; t < nt; t++) { const f = t / (nt - 1), ty = H * (cb + (0.93 - cb) * Math.pow(f, 0.9)), az0 = t * 2.39996 + r();
    for (let k = 0; k < per; k++) { const y = ty + H * (r() - 0.5) * 0.012, az = az0 + k * 6.2832 / per + (r() - 0.5) * 0.6;
    const len = H * (bl * Math.pow(1 - f, 0.85) + 0.035) * (0.8 + r() * 0.4), el = lerpN(0.05, 0.35, f) + (r() - 0.5) * 0.1, droop = 0.55 + 0.25 * r();
    const d = V3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)), a = V3(0, y, 0), side = d.clone().cross(up).normalize();
    const mid = a.clone().addScaledVector(d, len * 0.5), d2 = d.clone().applyAxisAngle(side, -droop), tip = mid.clone().addScaledVector(d2, len * 0.5);
    // the branch wood: one open, three-sided stick to where it bends (beyond, it is thin and hidden in its leaves)
    { const bw = between(a, mid, H * 0.0032 * (1 - 0.5 * f) + 0.008, 1); bw[0] = BRANCH_G; P.push(bw); }
    const tilt = (r() - 0.5) * 0.3, u1 = d.clone().applyAxisAngle(side, -0.12), v1 = side.clone().applyAxisAngle(u1, tilt), v2 = side.clone().applyAxisAngle(d2, tilt);
    panel(Q, a.clone().addScaledVector(d, H * 0.01), u1, v1, len * 0.56, len * 0.62, 0.82 + r() * 0.3);
    panel(Q, mid, d2, v2, len * 0.52, len * 0.58, 0.82 + r() * 0.3);
    // the hanging sprays: tips down, a little outward, alternately across and along the branch so they show from every side
    const nh = len > H * 0.1 ? 2 : 1; for (let h = 0; h < nh; h++) { const at = (nh > 1 ? 0.35 + 0.45 * h : 0.55) * (0.9 + 0.2 * r()), p = at < 0.5 ? a.clone().addScaledVector(d, len * at) : mid.clone().addScaledVector(d2, len * (at - 0.5));
      const hl = len * (0.3 + 0.12 * r()), hu = V3(0, -1, 0).addScaledVector(d, 0.35).addScaledVector(side, (r() - 0.5) * 0.4).normalize();
      panel(Q, p, hu, h % 2 ? d.clone().cross(hu) : d, hl, hl * 0.55, 0.8 + r() * 0.3); }
    // an older, longer branch carries further frond-like systems along it, spreading to either side (Trivett 1993), and bending down too
    if (len > H * 0.12) for (const sd of [-1, 1]) { const b = a.clone().addScaledVector(d, len * (0.3 + 0.15 * r())), u2 = u1.clone().applyAxisAngle(up, sd * (0.5 + 0.2 * r())).applyAxisAngle(side, -droop * 0.5), v3 = u2.clone().cross(up).normalize().applyAxisAngle(u2, (r() - 0.5) * 0.4);
      panel(Q, b, u2, v3, len * 0.55, len * 0.3, 0.82 + r() * 0.3); } } }
  for (let k = 0; k < 3; k++) { const az = k * 2.1 + r(), d = V3(Math.cos(az) * 0.45, 0.9, Math.sin(az) * 0.45).normalize(); panel(Q, V3(0, H * 0.94, 0), d, d.clone().cross(up), H * 0.07, H * 0.035, 1); }
  return { wood: mergeG(P), leaf: panelsGeo(Q), kind: "arch" }; };
// a lycopsid: a stem forking at the top (a few metres tall in the tree forms), its crown - or, in the small ones, its whole stem - densely
// clothed in small narrow leaves; relatives of today's clubmosses and quillworts
BODY.lycopsid = o => { const H = o.H, r = seeded(577 + (o.v ?? 0) * 13), P = [], Q = [], big = H > 3, segs = [];
  const top = V3((r() - 0.5) * H * 0.04, H * (big ? 0.7 : 0.55), (r() - 0.5) * H * 0.04), sr = big ? H * 0.0135 : 0.008; P.push(between(V3(0, 0, 0), top, sr, 3));
  if (big) P.push([new THREE.CylinderGeometry(sr, sr * 2.2, H * 0.08, 10, 1, true), TM(0, H * 0.04, 0)]);   // the flanged base (trunks 8-10 cm wide on bases up to 20 cm) segs.push([V3(0, H * (big ? 0.4 : 0.05), 0), top, sr]);
  const fork = (p, d, len, rad, depth) => { const q = p.clone().addScaledVector(d, len); P.push(between(p, q, rad, 2)); segs.push([p, q, rad]); if (depth === 0) return;
    for (const sd of [-1, 1]) { const ax = V3(Math.cos(depth * 1.9 + r() * 2), 0, Math.sin(depth * 1.9 + r() * 2)); fork(q, d.clone().applyAxisAngle(ax, sd * (0.35 + r() * 0.2)).normalize(), len * 0.78, rad * 0.75, depth - 1); } };
  fork(top, V3(0, 1, 0), H * (big ? 0.13 : 0.24), big ? sr * 0.8 : 0.006, big ? 2 : 1);
  // the leaves stand out from the stem's surface: each panel is the stem's width plus a leaf's length either side (narrower, they were hidden inside it)
  for (const [a, b, rad] of segs) { const d = b.clone().sub(a), l = d.length(), wd = 2 * rad + (big ? 0.3 : 0.14); d.normalize(); const s1 = d.clone().cross(V3(1, 0.1, 0.3)).normalize(), s2 = d.clone().cross(s1).normalize();
    panel(Q, a, d, s1, l * 1.1, wd, 0.85 + r() * 0.3); panel(Q, a, d, s2, l * 1.1, wd, 0.85 + r() * 0.3); }
  return { wood: mergeG(P), leaf: panelsGeo(Q), kind: "lyco" }; };
// an early fern-like plant: a low clump of arching, finely divided fronds
BODY.fern = o => { const H = o.H, r = seeded(331 + (o.v ?? 0) * 17), Q = [], P = [between(V3(0, 0, 0), V3(0, H * 0.06, 0), H * 0.025, 2)];
  for (let k = 0; k < 7; k++) { const az = k / 7 * 6.283 + r() * 0.5, el = 0.55 + r() * 0.6, len = H * (0.8 + r() * 0.45), d = V3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
    const side = V3(-Math.sin(az), 0, Math.cos(az)).applyAxisAngle(d, (r() - 0.5) * 0.7); panel(Q, V3(0, H * 0.03, 0), d, side, len, len * 0.45, 0.85 + r() * 0.3); }
  return { wood: mergeG(P), leaf: panelsGeo(Q), kind: "fern" }; };
// a shrubby progymnosperm (an aneurophyte): a small woody bush, its branches ending in tufts of finely forked appendages
BODY.shrub = o => { const H = o.H, r = seeded(733 + (o.v ?? 0) * 19), P = [], Q = [];
  const grow = (p, d, len, rad, n) => { const q = p.clone().addScaledVector(d, len); P.push(between(p, q, rad, 1));
    if (n <= 0) { const s1 = d.clone().cross(V3(0.3, 0, 1)).normalize(), s2 = d.clone().cross(s1).normalize(); panel(Q, p, d, s1, len * 1.7, len * 1.0, 0.9 + r() * 0.2); panel(Q, p, d, s2, len * 1.7, len * 1.0, 0.9 + r() * 0.2); return; }
    for (let k = 0; k < 3; k++) { const a = k * 2.1 + n + r(); grow(q, d.clone().add(V3(Math.cos(a) * 0.6, 0.3, Math.sin(a) * 0.6)).normalize(), len * 0.7, rad * 0.7, n - 1); } };
  grow(V3(0, 0, 0), V3(0, 1, 0), H * 0.35, H * 0.018, 3); return { wood: mergeG(P), leaf: panelsGeo(Q), kind: "fern" }; };
// ---- things you come upon: the dead and the fallen, remains on the shore, traces in the mud ----
// merge [geometry, matrix] keeping each part's own colours
function mergeC(parts) { let n = 0; const gs = parts.map(([g, m]) => { const q = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(m); n += q.attributes.position.count; return q; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
  for (const q of gs) { const c = q.attributes.position.count; pos.set(q.attributes.position.array, o * 3); nor.set(q.attributes.normal.array, o * 3); col.set(q.attributes.color.array, o * 3); o += c; }
  const out = new THREE.BufferGeometry(); out.setAttribute("position", new THREE.BufferAttribute(pos, 3)); out.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); out.setAttribute("color", new THREE.BufferAttribute(col, 3)); return out; }
function colourParts(groups) { return mergeC(groups.map(([list, hex]) => { const g = mergeG(list), n = g.attributes.position.count, c = new THREE.Color(hex), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); return [g, I4]; })); }
// a standing dead tree: the trunk broken off, splintered at the top, stubs of dead branches, bark weathered grey
BODY.snag = o => { const H = o.H, r = seeded(2221 + (o.v ?? 0) * 7), P = [], top = H * (0.55 + 0.3 * r());
  const tr = new THREE.CylinderGeometry(H * 0.011, H * 0.02, top, 9, 6).translate(0, top / 2, 0), tp = tr.attributes.position;
  for (let i = 0; i < tp.count; i++) { const f = 1 + 0.9 * Math.exp(-tp.getY(i) / (H * 0.025)); tp.setX(i, tp.getX(i) * f); tp.setZ(i, tp.getZ(i) * f); } tr.computeVertexNormals(); P.push([tr, I4]);
  for (let k = 0; k < 6; k++) { const a = r() * 6.28; P.push([CONE(4), TM(Math.cos(a) * H * 0.006, top + H * 0.015, Math.sin(a) * H * 0.006, H * 0.005, H * (0.02 + 0.04 * r()), H * 0.005, (r() - 0.5) * 0.4, 0, (r() - 0.5) * 0.4)]); }
  for (let k = 0; k < 8; k++) { const y = top * (0.4 + 0.55 * r()), a = r() * 6.28, l = H * (0.02 + 0.07 * r()); P.push(between(V3(0, y, 0), V3(Math.cos(a) * l, y + l * 0.1, Math.sin(a) * l), H * 0.003, 1)); }
  return mergeG(P); };
// a tree thrown down by a storm: the trunk on the ground, its broken branches, and the root plate torn up on edge with the soil in it
BODY.windthrow = o => { const L = o.L, R = 0.55, D = 3.2, r = seeded(5511 + (o.v ?? 0)), P = [], S = [];
  P.push([new THREE.CylinderGeometry(R * 0.2, R, L, 10).rotateZ(-Math.PI / 2), TM(L / 2 + 0.3, R * 0.9, 0)]);
  for (let k = 0; k < 9; k++) { const x = L * (0.5 + 0.45 * r()), a = (r() - 0.5) * 2.4; P.push(between(V3(x, R * 0.9, 0), V3(x + 1.5 * r(), R + Math.cos(a) * 2.5, Math.sin(a) * 2.5), 0.05, 1)); }
  // the root plate: a ragged mass of soil, clods of it, with roots of every size sticking out of it, most from its lower edge
  const cy = D * 0.7, RT = [];
  for (let k = 0; k < 8; k++) { const a = r() * 6.28, d = Math.sqrt(r()) * D * 0.5; S.push([SPH(7, 5), TM(-0.1 - r() * 0.3, cy + Math.sin(a) * d * 0.8, Math.cos(a) * d, 0.3 + 0.2 * r(), D * (0.35 + 0.2 * r()), D * (0.35 + 0.2 * r()))]); }
  for (let k = 0; k < 26; k++) { const a = r() < 0.6 ? Math.PI * (1.15 + 0.7 * r()) : r() * 6.28, rr = D * (0.35 + 0.5 * r()), o2 = V3(-0.2, cy + Math.sin(a) * rr * 0.8, Math.cos(a) * rr);
    const l = 0.4 + 1.8 * r() * r(), dir = V3(-0.3 - r() * 0.6, Math.sin(a) * 0.8 - 0.3, Math.cos(a)).normalize(); RT.push([taper(o2, o2.clone().addScaledVector(dir, l), 0.025 + 0.05 * r(), 0.005, 5), I4]); }
  return { wood: colourParts([[P, 0x5e5042], [S, 0x3a2e22], [RT, 0x6a5a44]]), painted: true }; };
// a fallen fertile branch: a frond-like branch system with rows of spore sacs (sporangia) among its leaves - drawn a little larger than
// life (they are 1-2 mm) so they can be seen
BODY.fertile = o => { const r = seeded(613 + (o.v ?? 0)), P = [], Q = [], l = 0.9;
  panel(Q, V3(0, 0.005, -l / 2), V3(0, 0, 1), V3(1, 0, 0), l, l * 0.5, [0.75, 0.8, 0.55]);
  for (let k = 0; k < 9; k++) { const z = -l / 2 + l * (0.15 + 0.08 * k), sd = k % 2 ? 1 : -1;
    for (let q = 0; q < 10; q++) { const t = q / 10, x = sd * (0.03 + t * 0.16), zz = z + t * 0.1; for (const e of [-1, 1]) P.push([SPH(5, 4), TM(x + e * 0.006, 0.012, zz + e * 0.004, 0.003, 0.0022, 0.0045)]); } }
  return { wood: mergeG(P), leaf: panelsGeo(Q), kind: "arch" }; };
// the drift line: shed branch systems and broken wood, left in a long low heap at the top of the tide
BODY.wrack = o => { const r = seeded(1777 + (o.v ?? 0) * 5), P = [], Q = [];
  for (let k = 0; k < 13; k++) { const x = (r() - 0.5) * 5, z = (r() - 0.5) * 0.9, a = r() * 6.28, u = V3(Math.cos(a), 0, Math.sin(a)), v = V3(-Math.sin(a), 0, Math.cos(a)), l = 0.8 + r() * 1.6, b = 0.6 + 0.4 * r();
    panel(Q, V3(x, 0.01 + k * 0.006, z).addScaledVector(u, -l / 2), u, v, l, l * 0.5, [0.55 * b + 0.1, 0.42 * b + 0.06, 0.26 * b]); }
  for (let k = 0; k < 4; k++) { const x = (r() - 0.5) * 4, a = r() * 6.28, l = 0.6 + r() * 1.8, rr = 0.03 + r() * 0.09; P.push(between(V3(x, rr, 0), V3(x + Math.cos(a) * l, rr, Math.sin(a) * l * 0.4), rr, 2)); }
  return { wood: mergeG(P), leaf: panelsGeo(Q), kind: "dead" }; };
// a dead fish: the species' own body, its colours dulled, lying on its side (or on its back)
const deadFish = (genus, up) => { const sp = FAUNA.find(q => q.genus === genus), g = paintFish(BODY.fish3(sp.o), sp), c = g.attributes.color;
  for (let i = 0; i < c.count; i++) { const m = (c.getX(i) + c.getY(i) + c.getZ(i)) / 3; c.setXYZ(i, lerpN(c.getX(i), m, 0.45) * 0.8, lerpN(c.getY(i), m, 0.45) * 0.8, lerpN(c.getZ(i), m, 0.45) * 0.78); }
  g.rotateZ(up ? Math.PI : Math.PI / 2); g.computeBoundingBox(); g.translate(0, -g.boundingBox.min.y - 0.004, 0); return g; };
BODY.carcass = o => ({ wood: deadFish(o.sp, o.up), painted: true });
// a bed of dead fish together: mostly Bothriolepis, with a few others, scattered over a few metres
BODY.massdeath = o => { const r = seeded(919 + (o.v ?? 0)), kinds = [["Bothriolepis canadensis", 22], ["Euphanerops longaevus", 4], ["Scaumenacia curta", 2], ["Eusthenopteron foordi", 1]], P = [];
  for (const [g, n] of kinds) { const base = [deadFish(g, true), deadFish(g, false)];
    for (let k = 0; k < n; k++) { const a = r() * 6.28, d = Math.sqrt(r()) * 5; P.push([base[r() < 0.5 ? 0 : 1], TM(Math.cos(a) * d, 0, Math.sin(a) * d, 1, 1, 1, 0, r() * 6.28, 0)]); } }
  return { wood: mergeC(P), painted: true }; };
// an arthropod's trackway across the mud: two rows of small footprints, a few to each step, and in places the drag of a tail
BODY.trackway = o => { const r = seeded(4321 + (o.v ?? 0)), P = []; let x = 0, z = 0, a = 0;
  for (let k = 0; k < 34; k++) { a += (r() - 0.5) * 0.18; const dx = Math.sin(a), dz = Math.cos(a); x += dx * 0.07; z += dz * 0.07;
    for (const sd of [-1, 1]) for (let q = 0; q < 3; q++) { const off = 0.05 + q * 0.018; P.push([new THREE.CylinderGeometry(0.008, 0.008, 0.004, 6), TM(x + dz * sd * off + dx * (q - 1) * 0.02, 0.002, z - dx * sd * off + dz * (q - 1) * 0.02, 1, 1, 0.6 + 0.4 * r())]); }
    if (k % 5 < 3) P.push([BOX(), TM(x, 0.0015, z, 0.006, 0.003, 0.07, 0, a, 0)]); }
  return mergeG(P); };
// a cladoxylopsid (Wattieza/Eospermatopteris-type): a palm-like trunk swollen at the foot, and a crown of branches each dividing into fingers
// covered in fine, forked twiglets, no true leaves; the branches were shed as the trunk grew
BODY.cladoxylopsid = o => { const H = o.H, r = seeded(441 + (o.v ?? 0) * 11), P = [], Q = [];
  const tr = new THREE.CylinderGeometry(H * 0.035, H * 0.06, H, 10, 6).translate(0, H / 2, 0), tp = tr.attributes.position;
  for (let i = 0; i < tp.count; i++) { const f = 1 + 1.3 * Math.exp(-tp.getY(i) / (H * 0.06)); tp.setX(i, tp.getX(i) * f); tp.setZ(i, tp.getZ(i) * f); } tr.computeVertexNormals(); P.push([tr, I4]);
  for (let k = 0; k < 12; k++) { const a = k * 2.4 + r() * 0.3, el = 0.35 + 0.45 * r(), d = V3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)), b0 = V3(0, H * 0.98, 0), l = H * (0.22 + 0.08 * r()), b1 = b0.clone().addScaledVector(d, l);
    P.push(between(b0, b1, H * 0.009, 2));
    for (let f = 0; f < 3; f++) { const d2 = d.clone().applyAxisAngle(V3(0, 1, 0), (f - 1) * 0.35).add(V3(0, -0.25, 0)).normalize(), b2 = b1.clone().addScaledVector(d2, l * 0.6); P.push(between(b1, b2, H * 0.005, 1));
      const s1 = d2.clone().cross(V3(0, 1, 0)).normalize(), s2 = d2.clone().cross(s1).normalize(); panel(Q, b1, d2, s1, l * 0.9, l * 0.55, 0.9 + r() * 0.2); panel(Q, b1, d2, s2, l * 0.9, l * 0.55, 0.9 + r() * 0.2); } }
  return { wood: mergeG(P), leaf: panelsGeo(Q), kind: "fern" }; };
// a horsetail relative (sphenopsid): a jointed stem, a ring at each joint; the small ones carry a whorl of leaves at every joint, the tree
// (Pseudobornia-type) a whorl of branches at its upper joints, with whorls of leaves along them
BODY.sphenopsid = o => { const H = o.H, r = seeded(271 + (o.v ?? 0) * 13), P = [], Q = [], big = H > 3, up = V3(0, 1, 0), nodes = big ? 14 : 7, seg = H * 0.92 / nodes, rad = big ? H * 0.016 : 0.006;
  const whorl = (c, n, dia, tint) => { const u = (n.y > 0.9 ? V3(1, 0, 0) : up.clone().cross(n)).normalize(), v = n.clone().cross(u).normalize(); panel(Q, c.clone().addScaledVector(u, -dia / 2), u, v, dia, dia, tint); };
  if (!big) { for (let st = 0; st < 7; st++) { const a = st * 2.4, rr0 = Math.sqrt(st) * H * 0.09, hs = H * (0.6 + 0.4 * r()), sg = hs / nodes, b = V3(Math.cos(a) * rr0, 0, Math.sin(a) * rr0);   // a clump of stems
      for (let k = 0; k < nodes; k++) { const y0 = k * sg; P.push([new THREE.CylinderGeometry(rad * 0.9, rad, sg, 4, 1, true), TM(b.x, y0 + sg / 2, b.z)]);   // (a clump of 7 stems: kept to a few hundred triangles)
        if (k > 0) whorl(V3(b.x, y0 + sg, b.z), up, H * 0.34 * (1 - 0.45 * k / nodes), 0.9 + r() * 0.2); } }
    return { wood: mergeG(P), leaf: panelsGeo(Q), kind: "whorl" }; }
  for (let k = 0; k < nodes; k++) { const y0 = k * seg, rr = rad * (1 - 0.45 * k / nodes); P.push([new THREE.CylinderGeometry(rr * 0.95, rr, seg, 7), TM(0, y0 + seg / 2, 0)], [new THREE.TorusGeometry(rr * 1.08, rr * 0.2, 4, 8).rotateX(Math.PI / 2), TM(0, y0 + seg, 0)]);
    if (big && k >= nodes * 0.45) for (let b = 0; b < 5; b++) { const a = b / 5 * 6.2832 + k * 0.6, f = (k - nodes * 0.45) / (nodes * 0.55), l = H * (0.2 - 0.12 * f), d = V3(Math.cos(a) * 0.8, 0.45, Math.sin(a) * 0.8).normalize(), p0 = V3(0, y0 + seg, 0);
      P.push(between(p0, p0.clone().addScaledVector(d, l), rr * 0.35, 1)); for (let w = 1; w <= 3; w++) whorl(p0.clone().addScaledVector(d, l * w / 3), d, H * 0.05, 0.9 + r() * 0.2); } }
  if (big) whorl(V3(0, H * 0.93, 0), up, H * 0.06, 1);
  return { wood: mergeG(P), leaf: panelsGeo(Q), kind: "whorl" }; };
// a barinophyte: a few slender stems, each hung with long, flattened spikes in which the spore sacs sit in two rows like strings of beads
BODY.barinophyton = o => { const H = o.H, r = seeded(613 + (o.v ?? 0) * 7), P = [];
  for (let k = 0; k < 6; k++) { const a = k * 2.4, b0 = V3(Math.cos(a) * H * 0.07, 0, Math.sin(a) * H * 0.07), top = b0.clone().add(V3(Math.cos(a) * H * 0.14, H * (0.6 + 0.4 * r()), Math.sin(a) * H * 0.14)); P.push(between(b0, top, 0.005, 1));
    for (let sp = 0; sp < 2; sp++) { let p = top.clone().lerp(b0, sp * 0.3), d = V3(Math.cos(a + sp), -0.2, Math.sin(a + sp)).normalize();
      for (let q = 0; q < 10; q++) { d.y -= 0.09; d.normalize(); p = p.clone().addScaledVector(d, H * 0.035); P.push([SPH(3, 2), TM(p.x, p.y, p.z, 0.011, 0.006, 0.011)]); } } }   // each bead a pair of spore sacs
  return mergeG(P); };
// a clump of leafless, forking green stems (Psilophyton-type early plants)
BODY.psilophyte = o => { const H = o.H, P = []; const fork = (p, d, len, r, n) => { const q = p.clone().addScaledVector(d, len); P.push(between(p, q, r, 3)); if (n <= 0) return;
    for (const sd of [-1, 1]) fork(q, d.clone().applyAxisAngle(V3(Math.cos(n * 1.7), 0, Math.sin(n * 1.7)), sd * 0.4).normalize(), len * 0.75, r * 0.8, n - 1); };
  for (let k = 0; k < 6; k++) { const a = k * 2.4, rr = Math.sqrt(k) * H * 0.1; fork(V3(Math.cos(a) * rr, 0, Math.sin(a) * rr), V3(Math.cos(a) * 0.15, 1, Math.sin(a) * 0.15).normalize(), H * 0.35, H * 0.018, 2); } return mergeG(P); };
// moss and liverwort mats: low, irregular patches of turf on damp ground (they were rounded green blobs, read as circles)
BODY.moss = o => { const H = o.H, r = seeded(39 + (o.v ?? 0)), Q = [];
  for (let k = 0; k < 3; k++) { const a = r() * 6.28, d = k ? H * 2 * r() : 0, sz = H * (4 + 3 * r()), c = V3(Math.cos(a) * d, 0.006 + k * 0.003, Math.sin(a) * d), u = V3(Math.cos(r() * 6.28), 0, 0); u.z = Math.sqrt(1 - u.x * u.x);
    const b = 0.6 + 0.2 * r(); panel(Q, c.clone().addScaledVector(u, -sz / 2), u, V3(-u.z, 0, u.x), sz, sz, [b, b * 1.02, b * 0.8]); }
  return { wood: mergeG([[new THREE.BoxGeometry(0.001, 0.001, 0.001), I4]]), leaf: panelsGeo(Q), kind: "moss" }; };
// a fallen Archaeopteris log
BODY.log = o => { const L = o.L, P = [[new THREE.CylinderGeometry(L * 0.025, L * 0.035, L, 8).rotateZ(Math.PI / 2), TM(0, L * 0.03, 0)]]; for (let k = 0; k < 4; k++) P.push(between(V3(L * (0.1 + k * 0.1) - L / 2, L * 0.03, 0), V3(L * (0.15 + k * 0.1) - L / 2, L * 0.08, L * 0.05 * (k % 2 ? 1 : -1)), L * 0.006, 3)); return mergeG(P); };
// a log jam: Archaeopteris trunks carried down by a flood and dropped in a heap where the channel bends - lying roughly with the current,
// crossing, propped on each other, the lowest half in the water. The wood is rotting: pale bleached streaks of white rot, the work of
// wood-decaying fungi, whose threads are preserved in fossil Archaeopteris wood itself (Stubblefield, Taylor and Beck 1985).
BODY.logjam = o => { const r = seeded(4421 + (o.v ?? 0) * 31), B = [], R = [], S = [];
  for (let k = 0; k < 7; k++) { const L = 5 + r() * 9, rad = 0.18 + r() * 0.24, a = (r() - 0.5) * 1.1 + (k % 3 === 2 ? 1.2 : 0), y = rad + (k > 2 ? r() * 0.6 : 0), ox = (r() - 0.5) * 4, oz = (r() - 0.5) * 3;
    const g = new THREE.CylinderGeometry(rad * 0.75, rad, L, 7, 1).rotateZ(Math.PI / 2), m = TM(ox, y, oz, 1, 1, 1, (r() - 0.5) * 0.15, a, (r() - 0.5) * 0.12); B.push([g, m]);
    // bleached, rotting patches along it, and stubs of broken branches
    for (let q = 0; q < (r() < 0.5 ? 1 : 2); q++) { const t = (r() - 0.5) * L * 0.8; R.push([new THREE.CylinderGeometry(rad * 1.01, rad * 1.01, L * (0.05 + r() * 0.1), 7, 1, true).rotateZ(Math.PI / 2), m.clone().multiply(TM(t, 0, 0, 1, 1, 1, r() * 6.28, 0, 0)).multiply(TM(0, 0, 0, 1, 1, 1, 0, 0, 0))]); }
    for (let q = 0; q < 3; q++) { const t = (r() - 0.5) * L * 0.9; S.push([new THREE.CylinderGeometry(rad * 0.15, rad * 0.25, rad * 2.2, 4, 1), m.clone().multiply(TM(t, rad * 1.1, 0, 1, 1, 1, (r() - 0.5) * 1.4, 0, (r() - 0.5) * 0.8))]); } }
  return { wood: colourParts([[B, 0x3c3226], [R, 0x766c5a], [S, 0x4a3e30]]), painted: true }; };
// Prototaxites: a branchless trunk-like organism up to ~8 m, of uncertain kinship (long thought a giant fungus)
BODY.prototaxites = o => { const H = o.H, P = [[new THREE.CylinderGeometry(H * 0.06, H * 0.08, H, 12), TM(0, H / 2, 0)], [new THREE.SphereGeometry(1, 10, 6), TM(0, H, 0, H * 0.06, H * 0.04, H * 0.06)]]; return mergeG(P); };
BODY.lowplants = o => { const H = o.H, P = []; for (let k = 0; k < 14; k++) { const a = k * 2.4, r = Math.sqrt(k) * H * 0.12; let p = V3(Math.cos(a) * r, 0, Math.sin(a) * r);
    for (let s = 0; s < 3; s++) { const q = p.clone().add(V3((s - 1) * H * 0.05 * Math.cos(k), H * (0.3 + 0.05 * (k % 3)), (s - 1) * H * 0.05 * Math.sin(k))); P.push(between(p, q, H * 0.02, 3)); p = q; } } return mergeG(P); };

// ---------- fish made from their reconstructions ----------
// For a fish with a clean side-view reconstruction on its card, the 3D body is built from that picture: its outline is read from the image,
// the fins are told from the body (they are the narrow parts that stick out), a body of that depth is lofted along it, and the painting is
// wrapped on, with the fins as thin cut-outs. It then looks like its reconstruction by construction, which you can check on its card.
// (Before, every fish was one hand-made spindle with flat fins, and did not look like its pictures.)
const PICFISH = {
  "Eusthenopteron foordi": { pic: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/24/Eusthenopteron_BW.jpg/500px-Eusthenopteron_BW.jpg", headLeft: true, wid: 0.7 },
  "Quebecius quebecensis": { pic: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f1/Quebecius_quebecensis.png/500px-Quebecius_quebecensis.png", headLeft: true, wid: 0.7 },
  "Miguashaia bureaui": { pic: "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d1/Miguashaia_DB112_%28cropped%29.jpg/500px-Miguashaia_DB112_%28cropped%29.jpg", headLeft: true, wid: 0.6 },
  "Diplacanthus": { pic: "https://upload.wikimedia.org/wikipedia/commons/thumb/b/bd/Diplacanthus.png/500px-Diplacanthus.png", headLeft: true, wid: 0.55 },
  "Holoptychius jarviki": { pic: "https://upload.wikimedia.org/wikipedia/commons/thumb/8/85/Holoptychius_sp._2.jpg/500px-Holoptychius_sp._2.jpg", headLeft: true, wid: 0.65, crop: [0.0, 0.12, 1.0, 1.0] },
  "Holoptychius bergmanni": { pic: "https://upload.wikimedia.org/wikipedia/commons/thumb/8/85/Holoptychius_sp._2.jpg/500px-Holoptychius_sp._2.jpg", headLeft: true, wid: 0.65, crop: [0.0, 0.12, 1.0, 1.0] },
  "Gogonasus andrewsae": { pic: "https://upload.wikimedia.org/wikipedia/commons/thumb/d/db/Gogonasus_BW.jpg/500px-Gogonasus_BW.jpg", headLeft: false, wid: 0.7 },
  "Onychodus jandemarrai": { pic: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/93/OnychodusDB15.jpg/500px-OnychodusDB15.jpg", headLeft: true, wid: 0.7, crop: [0.0, 0.0, 1.0, 0.82] },
  "Mcnamaraspis kaprios": { pic: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e1/Mcnamaraspis_kaprios.png/500px-Mcnamaraspis_kaprios.png", headLeft: false, wid: 0.85 },
  "Compagopiscis croucheri": { pic: "https://upload.wikimedia.org/wikipedia/commons/thumb/3/32/Compagopiscis_croucheri.png/500px-Compagopiscis_croucheri.png", headLeft: true, wid: 0.85 },
  "Moythomasia durgaringa": { pic: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a6/Moythomasia.jpg/500px-Moythomasia.jpg", headLeft: true, wid: 0.55, crop: [0.12, 0.0, 0.95, 0.36] },
  "Incisoscutum ritchiei": { pic: "https://upload.wikimedia.org/wikipedia/commons/thumb/5/58/Incisoscutum_ritchiei.png/500px-Incisoscutum_ritchiei.png", headLeft: true, wid: 0.85 },
  "Rolfosteus canningensis": { pic: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9d/Rolfosteus_canningensis.png/500px-Rolfosteus_canningensis.png", headLeft: true, wid: 0.8 } };
function fishFromPicture(sp, cfg, img) {
  const [c0x, c0y, c1x, c1y] = cfg.crop ?? [0, 0, 1, 1], W0 = Math.round((c1x - c0x) * img.width), H0 = Math.round((c1y - c0y) * img.height), rot = cfg.rot ?? 0;
  // a picture drawn at a slant is turned level first (or the fish swims nose-down), on a canvas big enough to hold it turned
  const W = Math.ceil(W0 * Math.abs(Math.cos(rot)) + H0 * Math.abs(Math.sin(rot))) + 2, H = Math.ceil(W0 * Math.abs(Math.sin(rot)) + H0 * Math.abs(Math.cos(rot))) + 2;
  const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"); g.fillStyle = "#ffffff"; g.fillRect(0, 0, W, H);
  g.translate(W / 2, H / 2); g.rotate(-rot); if (!cfg.headLeft) g.scale(-1, 1);   // the head always at the left of the picture
  g.drawImage(img, c0x * img.width, c0y * img.height, W0, H0, -W0 / 2, -H0 / 2, W0, H0); g.setTransform(1, 0, 0, 1, 0, 0);
  const d = g.getImageData(0, 0, W, H), px = d.data, N = W * H, fg = new Uint8Array(N), lab = new Int32Array(N).fill(-1);
  for (let i = 0; i < N; i++) { const r = px[4 * i], gg = px[4 * i + 1], b = px[4 * i + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b); fg[i] = mx < 228 || mx - mn > 30 ? 1 : 0; }
  // the fish is the largest connected piece of the picture (labels, scale bars and other animals are left out)
  let best = -1, bestN = 0; const q = new Int32Array(N);
  for (let i = 0; i < N; i++) { if (!fg[i] || lab[i] >= 0) continue; let h = 0, t = 0, n = 0; q[t++] = i; lab[i] = i;
    while (h < t) { const k = q[h++], x = k % W; n++; for (const m of [k - 1, k + 1, k - W, k + W]) { if (m < 0 || m >= N || (m === k - 1 && x === 0) || (m === k + 1 && x === W - 1)) continue; if (fg[m] && lab[m] < 0) { lab[m] = i; q[t++] = m; } } }
    if (n > bestN) { bestN = n; best = i; } }
  // and its holes are filled: anything the background cannot reach from the edge is fish (a pale belly or eye is not a hole)
  const out = new Uint8Array(N); let h = 0, t = 0;
  for (let x = 0; x < W; x++) for (const y of [0, H - 1]) { const k = y * W + x; if (lab[k] !== best && !out[k]) { out[k] = 1; q[t++] = k; } }
  for (let y = 0; y < H; y++) for (const x of [0, W - 1]) { const k = y * W + x; if (lab[k] !== best && !out[k]) { out[k] = 1; q[t++] = k; } }
  while (h < t) { const k = q[h++], x = k % W; for (const m of [k - 1, k + 1, k - W, k + W]) { if (m < 0 || m >= N || (m === k - 1 && x === 0) || (m === k + 1 && x === W - 1)) continue; if (!out[m] && lab[m] !== best) { out[m] = 1; q[t++] = m; } } }
  for (let i = 0; i < N; i++) px[4 * i + 3] = out[i] ? 0 : 255; g.putImageData(d, 0, 0);
  // its outline: for each column of the picture, the top and bottom of the fish
  let xa = W, xb = 0; const top = new Float32Array(W).fill(-1), bot = new Float32Array(W).fill(-1);
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) if (!out[y * W + x]) { if (top[x] < 0) top[x] = y; bot[x] = y; xa = Math.min(xa, x); xb = Math.max(xb, x); }
  const len = xb - xa + 1, win = Math.max(3, Math.round(len * 0.09));
  // how much it slants: a line fitted through the middle of the fish, nose and tail left out
  if (!cfg.rot) { let n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0; for (let x = xa + Math.round(len * 0.12); x < xa + Math.round(len * 0.8); x++) { if (top[x] < 0) continue; const y = (top[x] + bot[x]) / 2; n++; sx += x; sy += y; sxx += x * x; sxy += x * y; }
    const m = (n * sxy - sx * sy) / Math.max(1e-6, n * sxx - sx * sx), ang = Math.atan(m); if (Math.abs(ang) > 0.05) return fishFromPicture(sp, { ...cfg, rot: ang }, img); }
  // the body, without the fins: the outline with every narrow spike taken off (an opening: the least over a window, then the most)
  const open = (f, sign) => { const e = new Float32Array(W), o = new Float32Array(W);
    for (let x = xa; x <= xb; x++) { let v = Infinity; for (let k = Math.max(xa, x - win); k <= Math.min(xb, x + win); k++) v = Math.min(v, sign * f[k]); e[x] = v; }
    for (let x = xa; x <= xb; x++) { let v = -Infinity; for (let k = Math.max(xa, x - win); k <= Math.min(xb, x + win); k++) v = Math.max(v, e[k]); o[x] = sign * v; } return o; };
  const bt = open(top, 1), bb = open(bot, -1);
  // where the tail fin begins: the narrowest point of the body in its last third; past it the body is only a thin axis inside the fin
  let xt = xb, dmin = Infinity; for (let x = xa + Math.round(len * 0.6); x <= xa + Math.round(len * 0.92); x++) { const dd = bb[x] - bt[x]; if (dd < dmin) { dmin = dd; xt = x; } }
  const L = sp.o.L, sc = L / len, cyRef = (bt[xa + Math.round(len * 0.3)] + bb[xa + Math.round(len * 0.3)]) / 2;
  const build = (NC, M) => { const pos = [], uv = [], idx = [];
    for (let i = 0; i <= NC; i++) { const f = i / NC, x = Math.min(xb, Math.round(xa + f * (len - 1))); let tt = bt[x], b = bb[x];
      if (x > xt) { const k = 1 - (x - xt) / Math.max(1, xb - xt), cm = (bt[xt] + bb[xt]) / 2, hh = (bb[xt] - bt[xt]) / 2 * (0.25 + 0.6 * k); tt = cm - hh; b = cm + hh; }
      if (i === 0 || i === NC) { const cm = (tt + b) / 2; tt = b = cm; }   // closed at the snout and the tail tip
      const hh = (b - tt) / 2, cy = (tt + b) / 2, s = f, wr = cfg.wid * (s < 0.12 ? 0.75 + 2 * s : 1) * (s > 0.7 ? 1 - (s - 0.7) * 1.6 : 1), z = L / 2 - f * L;
      for (let j = 0; j < M; j++) { const a = j / M * Math.PI * 2, yy = cy - hh * Math.sin(a); pos.push(hh * wr * Math.cos(a) * sc, -(yy - cyRef) * sc, z); uv.push(x / W, 1 - yy / H); } }
    for (let i = 0; i < NC; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b2 = i * M + (j + 1) % M; idx.push(a, b2, a + M, b2, b2 + M, a + M); }
    // the fins: the whole outline on a thin sheet down the fish's middle, cut out by the picture's own edge (inside the body it is hidden)
    const o = pos.length / 3, X0 = (xa - 1) / W, X1 = (xb + 1) / W, zA = L / 2 + sc, zB = -L / 2 - sc;
    for (const [zz, u] of [[zA, X0], [zB, X1]]) for (const [yy, v] of [[0, 1], [H, 0]]) { pos.push(0, -(yy - cyRef) * sc, zz); uv.push(u, v); }
    idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    geo.setAttribute("part", new THREE.BufferAttribute(new Float32Array(pos.length / 3), 1)); if (sp.habit === "crawl") restOnBottom(geo); return geo; };
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { near: build(60, 16), far: build(18, 8), mat: fishMaterial(sp, tex) }; }
// paint a body: counter-shaded (top colour above, belly colour below), optional bands along the body
function paint(geo, sp) { if (geo.attributes.color) return geo;   // (a body coloured part by part already)
  const p = geo.attributes.position, n = geo.attributes.normal, col = new Float32Array(p.count * 3), a = new THREE.Color(sp.col), b = new THREE.Color(sp.col2 ?? sp.col), c = new THREE.Color();
  let z0 = 1e9, z1 = -1e9; for (let i = 0; i < p.count; i++) { z0 = Math.min(z0, p.getZ(i)); z1 = Math.max(z1, p.getZ(i)); }
  const tall = sp.habit === "sessile" && ["sponge", "polyp", "cup", "alga", "archaeo", "bush", "clot", "chancellorid", "frond", "tubes", "stromatoporoid", "tabulate", "horncoral", "crinoid", "archaeopteris", "lycopsid", "cladoxylopsid", "lowplants", "fern", "psilophyte", "shrub", "moss", "prototaxites", "sphenopsid", "barinophyton", "charophyte"].includes(sp.plan);
  for (let i = 0; i < p.count; i++) { const up = tall ? 0.5 + 0.5 * clampN(p.getY(i) / ((sp.o.H ?? 0.05) * 1.1), 0, 1) : clampN(0.5 + 0.7 * n.getY(i), 0, 1);
    c.copy(b).lerp(a, up); if (sp.bands) { const f = (p.getZ(i) - z0) / Math.max(1e-6, z1 - z0); if (Math.floor(f * 9) % 2) c.multiplyScalar(0.78); }
    col.set([c.r, c.g, c.b], i * 3); }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3)); return geo; }

// ---------- Cambrian animals built from their reconstructions ----------
// The old builders stacked ellipsoids (a trilobite was a ribbed sausage). These follow the published reconstructions: an arthropod is a
// shield with its real outline, a row of overlapping tergites with their pleural spines, a tail spine, fan or shield, eyes where the
// fossils put them, antennae, legs; a radiodont has its head sclerites, stalked eyes, jointed frontal appendages with their spines, a row
// of swimming flaps and its tail fan; a lobopodian, its soft annulated trunk on lobe-legs with claws, its spines or plates. Measurements
// for each species come from the reconstruction research (per-species options in REC, by name). Colours are guesses (see each card).
// Parts are coloured by tone: 0 back, 1 belly, 2 dark (eyes, joints), 3 limbs, 4 spines, 5 pale soft parts.
function mergeT(parts, sp) { let n = 0; const gs = parts.map(([g, m, t]) => { const q = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(m); if (q.attributes.uv) q.deleteAttribute("uv"); n += q.attributes.position.count; return [q, t]; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
  const A = new THREE.Color(sp?.col ?? 0x8a7a5e), B = new THREE.Color(sp?.col2 ?? sp?.col ?? 0xc8b89a), c = new THREE.Color();
  const tone = [A, B, A.clone().multiplyScalar(0.35), A.clone().lerp(B, 0.55), A.clone().lerp(B, 0.3).multiplyScalar(0.9), B.clone().lerp(new THREE.Color(1, 0.95, 0.9), 0.25)];
  let z0 = 1e9, z1 = -1e9; for (const [q] of gs) { const p = q.attributes.position; for (let i = 0; i < p.count; i++) { z0 = Math.min(z0, p.getZ(i)); z1 = Math.max(z1, p.getZ(i)); } }
  for (const [q, t] of gs) { const p = q.attributes.position, nn = q.attributes.normal, cnt = p.count; pos.set(p.array, o * 3); nor.set(nn.array, o * 3);
    for (let i = 0; i < cnt; i++) { const up = clampN(0.5 + 0.7 * nn.getY(i), 0, 1);
      if (t === 0) c.copy(B).lerp(A, up); else c.copy(tone[t] ?? A);
      if (sp?.bands && t === 0) { const f = (p.getZ(i) - z0) / Math.max(1e-6, z1 - z0); if (Math.floor(f * 11) % 2) c.multiplyScalar(0.84); }
      col.set([c.r, c.g, c.b], (o + i) * 3); } o += cnt; }
  const out = new THREE.BufferGeometry(); out.setAttribute("position", new THREE.BufferAttribute(pos, 3)); out.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); out.setAttribute("color", new THREE.BufferAttribute(col, 3)); return out; }
// a shell: rings along z, each a superellipse of half-width w, height h above yc and depth b below it (exponent e: <1 squarer, 1 elliptical)
function shell(stations, m = 12, e = 0.7) { return loft(stations.map(s => ({ z: s.z, pts: Array.from({ length: m }, (_, j) => { const a = j / m * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a);
  return [Math.sign(cs) * Math.pow(Math.abs(cs), e) * s.w, (s.yc ?? 0) + Math.sign(sn) * Math.pow(Math.abs(sn), e) * (sn > 0 ? s.h : (s.b ?? s.h * 0.35))]; }) }))); }
const lerpArr = (arr, t) => { if (t <= arr[0][0]) return arr[0][1]; for (let i = 1; i < arr.length; i++) if (t <= arr[i][0]) { const [a, va] = arr[i - 1], [b, vb] = arr[i]; return lerpN(va, vb, (t - a) / Math.max(1e-6, b - a)); } return arr[arr.length - 1][1]; };
// a jointed limb along a path of points: one tapered segment per joint
function limb(P, pts, r0, r1, tone = 3, seg = 4) { for (let i = 0; i < pts.length - 1; i++) { const k0 = i / (pts.length - 1), k1 = (i + 1) / (pts.length - 1); P.push([taper(pts[i], pts[i + 1], lerpN(r0, r1, k0), lerpN(r0, r1, k1), seg), I4, tone]); } }
const spineAt = (P, a, b, r, tone = 4) => P.push([taper(a, b, r, r * 0.08, 4), I4, tone]);

// ---- arthropods (artiopods: trilobites, nektaspids, xandarellids; fuxianhuiids; megacheirans; bivalved forms) ----
// o: L; W (max width / L); ceph: { len (fraction of L), outline [[t, half-width fraction of W]] front t=0 to back t=1, genal (spine length / L) };
// segs, trunk: [[t, w]] width along the trunk; pleura (spine length / W); axis (axial lobe width / W; trilobites); thick (/ L);
// tail: { type: pygidium|spine|shield|fan|furca, len, w }; eyes: { type: crescent|stalk|dorsal|ventral, x, z, r }; ant (length / L), antN;
// great: { len, type: whip|claw }; legs (pairs; 0 = hidden under shields), legLen; shellV: { len, h } (a bivalved carapace); spines along the back: dspine
function artio(o) { const sp = o._sp, L = o.L, W = L * (o.W ?? 0.5), P = [], th = L * (o.thick ?? 0.06), C = o.ceph ?? {}, cl = L * (C.len ?? 0.3), zF = L / 2, n = o.segs ?? 10;
  const tail = o.tail ?? {}, tl = L * (tail.len ?? 0.1), trunkL = L - cl - (tail.type === "spine" || tail.type === "furca" ? 0 : tl) * (tail.type === "shield" ? 1 : 0.9);
  const legH = o.legs === 0 ? 0 : L * (o.stand ?? 0.03), yb = legH + th * 0.35;   // body raised on its legs
  // the head shield
  if (!o.shellV || o.shellV.head !== false) { const out = C.outline ?? [[0, 0.3], [0.15, 0.68], [0.4, 0.92], [0.7, 1], [1, 1]], st = [];
    for (let i = 0; i <= 8; i++) { const t = i / 8, w = W / 2 * lerpArr(out, t) * (o.headW ?? 1); st.push({ z: zF - t * cl, w: Math.max(w, W * 0.02), h: th * (C.dome ?? 1.1) * Math.sqrt(Math.max(0.05, lerpArr(out, t))) * (0.85 + 0.15 * Math.sin(Math.PI * t)), b: th * 0.25, yc: yb }); }
    P.push([shell(st, 14, 0.75), I4, 0]);
    if (o.axis) { const g = []; for (let i = 0; i <= 5; i++) { const t = i / 5; g.push({ z: zF - cl * (0.08 + 0.9 * t), w: W / 2 * o.axis * (C.glab ?? 1.3) * (1 - 0.35 * t), h: th * 1.9, b: 0.1 * th, yc: yb }); } P.push([shell(g, 10, 0.85), I4, 0]); }
    if (C.genal) for (const s of [-1, 1]) spineAt(P, V3(s * W / 2 * lerpArr(out, 1) * 0.92, yb, zF - cl * 0.95), V3(s * W / 2 * lerpArr(out, 1) * (1.08 + (C.genalOut ?? 0.1)), yb - th * 0.2, zF - cl - L * C.genal), L * 0.012); }
  // the trunk: overlapping tergites, each a little wider at its rear edge, with its pleural spines
  const trunk = o.trunk ?? [[0, 1], [0.5, 0.9], [1, 0.45]], tz0 = zF - cl, dz = trunkL / n;
  for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, w0 = W / 2 * lerpArr(trunk, t0), w1 = W / 2 * lerpArr(trunk, t1), z0 = tz0 - k * dz, z1 = z0 - dz * 1.15;
    P.push([shell([{ z: z0 + dz * 0.1, w: w0 * 0.96, h: th * 0.9, b: th * 0.25, yc: yb }, { z: z0 - dz * 0.5, w: (w0 + w1) / 2 * 1.02, h: th, b: th * 0.25, yc: yb + th * 0.04 }, { z: z1, w: w1, h: th * 0.75, b: th * 0.2, yc: yb }], 12, 0.75), I4, 0]);
    if (o.axis) P.push([shell([{ z: z0 + dz * 0.05, w: W / 2 * o.axis * (1 - 0.4 * t0), h: th * 1.55, b: 0.1 * th, yc: yb }, { z: z1 + dz * 0.1, w: W / 2 * o.axis * (1 - 0.4 * t1), h: th * 1.4, b: 0.1 * th, yc: yb }], 8, 0.85), I4, 0]);
    if (o.pleura) for (const s of [-1, 1]) spineAt(P, V3(s * (w0 + w1) / 2 * 0.95, yb, z0 - dz * 0.6), V3(s * ((w0 + w1) / 2 + W * o.pleura * (o.pleuraOut ?? 0.4)), yb - th * 0.1, z0 - dz * 0.6 - W * o.pleura * (o.sweep ?? 0.9)), Math.min(dz * 0.3, L * 0.012));
    if (o.dspine && k % (o.dspineEvery ?? 1) === 0) spineAt(P, V3(0, yb + th, z0 - dz * 0.5), V3(0, yb + th + L * o.dspine, z0 - dz * 0.5 - L * o.dspine * 0.5), L * 0.008); }
  // the tail
  const zt = tz0 - trunkL;
  if (tail.type === "pygidium" || tail.type === "shield") { const tw = W / 2 * (tail.w ?? 0.4), st = []; for (let i = 0; i <= 6; i++) { const t = i / 6; st.push({ z: zt - t * tl, w: Math.max(tw * Math.sqrt(Math.max(0, 1 - Math.pow(t, tail.type === "shield" ? 3 : 1.6))), W * 0.01), h: th * 0.8, b: th * 0.2, yc: yb }); } P.push([shell(st, 12, 0.75), I4, 0]);
    if (tail.spines) for (const s of [-1, 1]) spineAt(P, V3(s * tw * 0.6, yb, zt - tl * 0.7), V3(s * tw * 0.9, yb, zt - tl - L * tail.spines), L * 0.008); }
  else if (tail.type === "spine") spineAt(P, V3(0, yb + th * 0.3, zt + L * 0.01), V3(0, yb + th * (tail.up ?? 0.3), zt - tl), L * (tail.r ?? 0.016), 4);
  else if (tail.type === "furca") for (const s of [-1, 1]) spineAt(P, V3(s * W * 0.03, yb, zt), V3(s * W * (tail.spread ?? 0.15), yb, zt - tl), L * 0.01, 3);
  else if (tail.type === "fan") for (const s of [-1, 0, 1]) P.push([SPH(6, 3), TM(s * W * 0.12, yb, zt - tl * 0.45, W * (s ? 0.08 : 0.06), th * 0.15, tl * 0.5, 0, s * 0.35), 0]);
  // eyes
  const E = o.eyes; if (E) { const er = L * (E.r ?? 0.02);
    for (const s of [-1, 1]) { const ex = s * W / 2 * (E.x ?? 0.4), ez = zF - cl * (E.z ?? 0.3);
      if (E.type === "crescent") { P.push([new THREE.TorusGeometry(er * 1.6, er * 0.5, 4, 8, Math.PI), TM(ex, yb + th * 1.15, ez, 1, 1, 1, Math.PI / 2, 0, s > 0 ? Math.PI / 2 : -Math.PI / 2), 2]); }
      else if (E.type === "stalk") { const tip = V3(s * W / 2 * (E.out ?? 0.75), yb + th * (E.up ?? 1.3), zF - cl * (E.z ?? 0.05) + L * 0.02); P.push([taper(V3(s * W * 0.12, yb + th * 0.6, zF - cl * 0.1), tip, er * 0.35, er * 0.3, 4), I4, 3]); P.push([SPH(6, 5), TM(tip.x, tip.y, tip.z, er, er * 0.9, er * 1.2), 2]); }
      else P.push([SPH(6, 5), TM(ex, yb + th * (E.type === "ventral" ? 0.1 : 1.05), ez, er, er * 0.8, er), 2]); } }
  if (o.eye3) P.push([SPH(6, 5), TM(0, yb + th * 1.1, zF - cl * 0.1, L * 0.012, L * 0.01, L * 0.012), 2]);   // Kylinxia's third, median eye
  // antennae: jointed, curving forward and out
  if (o.ant) for (const s of [-1, 1]) { const pts = [], an = o.antN ?? 7, AL = L * o.ant; for (let i = 0; i <= an; i++) { const t = i / an, a = (o.antSpread ?? 0.35) + t * (o.antCurl ?? 0.5); pts.push(V3(s * (W * 0.12 + Math.sin(a) * AL * t), yb + th * 0.4 + AL * 0.08 * Math.sin(t * Math.PI), zF + Math.cos(a) * AL * t * 0.95 - L * 0.02)); } limb(P, pts, L * 0.008, L * 0.002, 3, 4); }
  // great appendages (megacheirans): a stout base and long whips (Leanchoilia) or a short spiny claw (Alalcomenaeus, Haikoucaris)
  if (o.great) for (const s of [-1, 1]) { const G = o.great, GL = L * (G.len ?? 0.3), base = V3(s * W * 0.15, yb + th * 0.2, zF - L * 0.02), elbow = base.clone().add(V3(s * GL * 0.2, th * 0.6, GL * 0.3));
    P.push([taper(base, elbow, L * 0.014, L * 0.011, 5), I4, 3]);
    if (G.type === "whip") for (const f of [-1, 0, 1]) { const pts = [elbow]; for (let i = 1; i <= 6; i++) { const t = i / 6; pts.push(elbow.clone().add(V3(s * GL * (0.15 + 0.2 * f) * t, GL * 0.15 * Math.sin(t * Math.PI) + GL * 0.1 * f * t, GL * t * (1.05 - 0.1 * t)))); } limb(P, pts, L * 0.006, L * 0.0015, 3, 4); }
    else for (let f = 0; f < 4; f++) { const a = elbow.clone().add(V3(0, 0, GL * 0.1 * f)), b = a.clone().add(V3(-s * GL * 0.05, -GL * 0.15, GL * 0.18)); spineAt(P, a, b, L * 0.006, 3); } }
  // legs: biramous limbs under the body, splayed out and down to the floor
  const nl = o.legs ?? Math.min(n + 2, 20); if (nl > 0) { const ll = L * (o.legLen ?? 0.18), span = cl * 0.6 + trunkL * 0.95;
    for (let k = 0; k < nl; k++) { const z = zF - cl * 0.4 - span * k / nl, wb = W / 2 * (k * span / nl < cl ? 0.6 : lerpArr(trunk, clampN((k * span / nl - cl * 0.6) / trunkL, 0, 1))) * 0.55;
      for (const s of [-1, 1]) { const a = V3(s * wb, yb - th * 0.1, z), b = V3(s * (wb + ll * 0.55), yb * 0.65 + th * 0.2, z - ll * 0.05), c = V3(s * (wb + ll * 0.8), 0.0, z - ll * 0.15); limb(P, [a, b, c], L * 0.006, L * 0.003, 3, 4);
        if (o.exopod) P.push([SPH(5, 3), TM(s * (wb + ll * 0.3), yb + th * 0.05, z - ll * 0.08, ll * 0.25, th * 0.06, ll * 0.12, 0, s * 0.3), 5]); } } }
  // a bivalved carapace folded over the body (Isoxys, Canadaspis, Tuzoia, Chuandianella...)
  if (o.shellV) { const S = o.shellV, sl = L * (S.len ?? 0.7), sh = L * (S.h ?? 0.35), zc = zF - sl * 0.5 - L * (S.back ?? 0.02);
    for (const s of [-1, 1]) { const g = new THREE.SphereGeometry(1, 18, 10, s > 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI); P.push([g, TM(s * W * 0.01, yb + sh * 0.12, zc, W * (S.w ?? 0.45) * 0.32, sh * 0.5, sl * 0.5), 0]);   // one valve each side, flattened like a clam's
      if (S.spines) { spineAt(P, V3(s * W * 0.05, yb + sh * 0.55, zc + sl * 0.45), V3(s * W * 0.05, yb + sh * 0.6, zc + sl * 0.5 + L * S.spines), L * 0.01); spineAt(P, V3(s * W * 0.05, yb + sh * 0.55, zc - sl * 0.45), V3(s * W * 0.05, yb + sh * 0.62, zc - sl * 0.5 - L * S.spines), L * 0.01); }
      if (S.margin) for (let k = 0; k < 9; k++) { const a = -Math.PI * 0.85 + k * Math.PI * 0.2, py = yb + sh * 0.15 + Math.sin(a) * sh * 0.55, pz = zc + Math.cos(a) * sl * 0.5; spineAt(P, V3(s * W * (S.w ?? 0.45) * 0.4, py, pz), V3(s * W * (S.w ?? 0.45) * 0.5, py + Math.sin(a) * L * S.margin, pz + Math.cos(a) * L * S.margin), L * 0.004); } } }
  return mergeT(P, sp); }

// ---- radiodonts ----
// o: L, W, headL; app: { segs, len, spine (ventral spine length / app length), alt (alternating long/short), type: grasp|rake|claw }; flaps (pairs) with
// flapW [[t, size]]; fan (pairs of tail blades), fanL; furca (long paired tail rami, Amplectobelua/Lyrarapax-style) ; eyes { r, stalk };
// carapace { H: [length, width] (dorsal head sclerite), P: [length, width] (lateral) }; setae (dark blade bands on the flaps)
function radio(o) { const sp = o._sp, L = o.L, W = L * (o.W ?? 0.32), P = [], th = L * (o.thick ?? 0.07), hl = L * (o.headL ?? 0.22), zF = L / 2, y0 = th * 1.2;
  const body = o.body ?? [[0, 0.55], [0.18, 0.9], [0.4, 1], [0.75, 0.7], [1, 0.25]], st = [];
  for (let i = 0; i <= 14; i++) { const t = i / 14; st.push({ z: zF - t * L * 0.9, w: W / 2 * 0.55 * lerpArr(body, t), h: th * (0.7 + 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.6))), b: th * 0.55, yc: y0 }); }
  P.push([shell(st, 14, 0.8), I4, 0]);
  // head sclerites: the dorsal H element and the lateral P elements (huge in the filter-feeding hurdiids: Cambroraster, Tamisiocaris)
  if (o.carapace) { const H = o.carapace.H, Pe = o.carapace.P; if (H) P.push([SPH(12, 6), TM(0, y0 + th * 0.8, zF - L * H[0] * 0.5, L * H[1] * 0.5, th * 0.35, L * H[0] * 0.5), 0]);
    if (Pe) for (const s of [-1, 1]) P.push([SPH(10, 6), TM(s * L * Pe[1] * 0.45, y0 + th * 0.2, zF - L * Pe[0] * 0.5, L * Pe[1] * 0.35, th * 0.8, L * Pe[0] * 0.5, 0, 0, s * 0.9), 0]); }
  // the swimming flaps along each side, overlapping, with dark bands of setal blades on the back
  const nf = o.flaps ?? 11, fw = o.flapW ?? [[0, 0.6], [0.3, 1], [1, 0.35]];
  for (let k = 0; k < nf; k++) { const t = k / Math.max(1, nf - 1), z = zF - hl - t * (L * 0.9 - hl - L * 0.12), sz = W * 0.42 * lerpArr(fw, t), wb = W / 2 * 0.5 * lerpArr(body, (zF - z) / (L * 0.9));
    for (const s of [-1, 1]) { P.push([SPH(8, 3), TM(s * (wb + sz * 0.75), y0 - th * 0.15, z, sz, th * 0.1, L * 0.042 * (o.flapLen ?? 1), 0, s * 0.18), 0]);
      if (o.setae !== false) P.push([BOX(), TM(s * (wb + sz * 0.3), y0 + th * 0.22, z, sz * 0.5, th * 0.06, L * 0.018, 0, s * 0.18), 2]); } }
  // tail: a fan of blades, and in some, a pair of long furcae
  const zt = zF - L * 0.9; for (let k = 0; k < (o.fan ?? 3); k++) for (const s of [-1, 1]) P.push([SPH(6, 3), TM(s * W * (0.08 + k * 0.08), y0, zt - L * (o.fanL ?? 0.06) * 0.6, W * 0.07, th * 0.08, L * (o.fanL ?? 0.06), 0, s * (0.3 + k * 0.3)), 0]);
  if (o.furca) for (const s of [-1, 1]) spineAt(P, V3(s * W * 0.04, y0, zt), V3(s * W * 0.3, y0, zt - L * o.furca), L * 0.012, 4);
  // eyes on stalks
  const er = L * (o.eyes?.r ?? 0.04); for (const s of [-1, 1]) { const base = V3(s * W * 0.18, y0 + th * 0.5, zF - hl * 0.45), tip = V3(s * W * (o.eyes?.out ?? 0.42), y0 + th * (o.eyes?.up ?? 1.8), zF - hl * 0.3);
    P.push([taper(base, tip, er * 0.25, er * 0.22, 5), I4, 3]); P.push([SPH(8, 6), TM(tip.x, tip.y, tip.z, er, er * 0.85, er * 1.15), 2]); }
  // the mouth: a ring of plates under the head
  P.push([new THREE.TorusGeometry(W * 0.12, W * 0.035, 4, 10), TM(0, y0 - th * 0.5, zF - hl * 0.45, 1, 1, 1, Math.PI / 2), 2]);
  // the frontal appendages: a row of podomeres curling down and back, each with its ventral spines (and the spines' own spinules, too small to draw)
  const A = o.app ?? {}, an = A.segs ?? 13, AL = L * (A.len ?? 0.3);
  for (const s of [-1, 1]) { const pts = []; let p = V3(s * W * 0.12, y0 + th * 0.2, zF - L * 0.02), a = A.type === "rake" ? 0.25 : -0.2;
    for (let i = 0; i <= an; i++) { pts.push(p.clone()); const step = AL / an * (1 - 0.35 * i / an); a += (A.type === "rake" ? 0.1 : 0.22) * (i / an + 0.3); p = p.clone().add(V3(s * step * 0.12, -Math.sin(a) * step, Math.cos(a) * step)); }
    limb(P, pts, AL * 0.06 * (A.thick ?? 1), AL * 0.025 * (A.thick ?? 1), 3, 6);
    for (let i = 1; i < an; i++) { const sl = AL * (A.spine ?? 0.12) * (A.alt && i % 2 ? 0.45 : 1) * (A.type === "rake" ? 1.6 : 1) * (1 - 0.3 * i / an); const q = pts[i], dir = pts[i + 1].clone().sub(pts[i - 1]).normalize(); const down = V3(0, -1, 0).add(dir.clone().multiplyScalar(-0.2)).normalize();
      spineAt(P, q, q.clone().add(down.multiplyScalar(sl)), AL * 0.012); } }
  return mergeT(P, sp); }

// ---- lobopodians ----
// o: L, r (trunk radius / L), legs (pairs), legLen (/ L), claws, spines: [pairs, length / L] (Hallucigenia: 7 pairs), plates (size / L, Microdictyon's
// net plates over each leg pair), front: { n, len, setae } (long feathery front limbs: Luolishania, Facivermis, Jianshanopodia), head: round|small|bulb
function lobo(o) { const sp = o._sp, L = o.L, R = L * (o.r ?? 0.05), P = [], n = o.legs ?? 8, ll = L * (o.legLen ?? 0.12), zF = L / 2, yb = ll * 0.75 + R, st = [];
  for (let i = 0; i <= 18; i++) { const t = i / 18, w = R * (o.taper === false ? 1 : Math.pow(Math.sin(Math.PI * clampN(t * 1.05 + 0.03, 0, 1)), 0.35)) * (o.head === "small" && t < 0.12 ? 0.55 + 4 * t : 1);
    st.push({ z: zF - t * L, w, h: w, b: w, yc: yb + (o.arch ?? 0) * L * Math.sin(Math.PI * t) }); }
  P.push([shell(st, 10, 1), I4, 0]);
  // annulation: thin dark rings along the trunk
  for (let i = 1; i < (o.rings ?? 26); i++) { const t = i / (o.rings ?? 26), w = R * Math.pow(Math.sin(Math.PI * clampN(t * 1.05 + 0.03, 0, 1)), 0.35); P.push([new THREE.TorusGeometry(w * 1.01, w * 0.06, 3, 10), TM(0, yb + (o.arch ?? 0) * L * Math.sin(Math.PI * t), zF - t * L, 1, 1, 1), 2]); }
  const nf = o.front?.n ?? 0, span = L * 0.82;
  for (let k = 0; k < n; k++) { const t = 0.12 + 0.82 * k / Math.max(1, n - 1), z = zF - t * L, yc = yb + (o.arch ?? 0) * L * Math.sin(Math.PI * t), front = k < nf;
    for (const s of [-1, 1]) { if (front) { const FL = L * o.front.len, pts = []; for (let i = 0; i <= 5; i++) { const u = i / 5; pts.push(V3(s * (R * 0.8 + FL * 0.35 * u), yc + FL * 0.7 * Math.sin(u * 1.4), z + FL * 0.5 * u)); } limb(P, pts, R * 0.45, R * 0.15, 3, 5);
        if (o.front.setae) for (let i = 1; i < 6; i++) spineAt(P, pts[Math.min(i, 5)], pts[Math.min(i, 5)].clone().add(V3(0, -FL * 0.15, FL * 0.05)), R * 0.06, 3); continue; }
      const a = V3(s * R * 0.7, yc - R * 0.3, z), b = V3(s * (R + ll * 0.45), yc - R - ll * 0.35, z + ll * 0.05), c = V3(s * (R + ll * 0.6), 0.002, z + ll * 0.1);
      P.push([taper(a, b, R * 0.55, R * 0.42, 6), I4, 5]); P.push([taper(b, c, R * 0.42, R * 0.25, 6), I4, 5]);
      if (o.claws !== false) for (const cdir of [-1, 1]) spineAt(P, c, c.clone().add(V3(s * ll * 0.08, -0.001, ll * 0.12 + cdir * ll * 0.04)), R * 0.08, 2);
      if (o.legSpines) for (let i = 0; i < 3; i++) spineAt(P, a.clone().lerp(c, 0.25 + 0.25 * i), a.clone().lerp(c, 0.25 + 0.25 * i).add(V3(s * ll * 0.15, ll * 0.05, 0)), R * 0.06);
      if (o.plates) P.push([new THREE.CircleGeometry(L * o.plates * 0.5, 8), TM(s * R * 0.95, yc + R * 0.35, z, 1, 1, 1, 0, s * Math.PI / 2 - s * 0.35, 0), 4]);
      if (o.spines && k >= (o.spineFrom ?? 0) && k < (o.spineFrom ?? 0) + o.spines[0]) spineAt(P, V3(s * R * 0.4, yc + R * 0.8, z), V3(s * R * 1.2, yc + R + L * o.spines[1], z - L * o.spines[1] * 0.15), R * 0.22, 4); } }
  // the head: Hallucigenia's small rounded head with its eyes and ring of teeth; others a blunt front
  if (o.eyes) for (const s of [-1, 1]) P.push([SPH(5, 4), TM(s * R * 0.4, yb + R * 0.45, zF - L * 0.015, R * 0.18, R * 0.18, R * 0.18), 2]);
  return mergeT(P, sp); }

// ---- vetulicolians: a box-like front with five gill openings a side, and a segmented tail (Vetulicola, Didazoon, Xidazoon) ----
function vetuli(o) { const sp = o._sp, L = o.L, P = [], fl = L * (o.frontL ?? 0.5), H = L * (o.H ?? 0.22), W = L * (o.W ?? 0.16), zF = L / 2;
  P.push([shell([{ z: zF, w: W * 0.32, h: H * 0.3, b: H * 0.3 }, { z: zF - fl * 0.1, w: W * 0.5, h: H * 0.5, b: H * 0.5 }, { z: zF - fl * 0.6, w: W * 0.52, h: H * 0.52, b: H * 0.5 }, { z: zF - fl, w: W * 0.35, h: H * 0.38, b: H * 0.38 }], 12, o.box ?? 0.55), I4, 0]);
  for (let k = 0; k < 5; k++) for (const s of [-1, 1]) P.push([SPH(6, 4), TM(s * W * 0.5, 0, zF - fl * (0.25 + 0.13 * k), W * 0.03, H * 0.16, fl * 0.04), 2]);   // the gill openings ('lateral pouches')
  if (o.plates) for (let k = 0; k < 4; k++) P.push([BOX(), TM(0, H * 0.5, zF - fl * (0.15 + 0.22 * k), W * 0.9, H * 0.02, fl * 0.02), 2]);   // the front's plate seams (Vetulicola's carapace)
  const tl = L - fl, segs = o.segs ?? 7; for (let k = 0; k < segs; k++) { const t0 = k / segs, t1 = (k + 1) / segs, h0 = H * 0.32 * (1 - 0.55 * t0), h1 = H * 0.32 * (1 - 0.55 * t1);
    P.push([shell([{ z: zF - fl - t0 * tl + 0.002, w: W * 0.24 * (1 - 0.5 * t0), h: h0, b: h0 }, { z: zF - fl - t1 * tl, w: W * 0.22 * (1 - 0.5 * t1), h: h1 * 0.92, b: h1 * 0.92 }], 10, 0.8), I4, 0]); }
  if (o.fin) P.push([fin2D([[0, 0], [-0.5, 0.6], [-1, 0.2], [-1, -0.2], [-0.5, -0.6]], tl * 0.25, H * 0.25), TM(0, 0, zF - L + tl * 0.02, 1, 1, 1, 0, Math.PI / 2, 0), 0]);
  P.push([new THREE.TorusGeometry(W * 0.12, W * 0.04, 4, 10), TM(0, 0, zF, 1, 1, 1), 2]);   // the mouth, ringed
  return mergeT(P, sp); }

// ---- Wiwaxia, Orthrozanclus, Halkieria: an oval soft-bodied slug under rows of overlapping scales (sclerites), with two rows of tall spines ----
function scaly(o) { const sp = o._sp, L = o.L, W = L * (o.W ?? 0.5), P = [], th = L * 0.1, zF = L / 2;
  const st = []; for (let i = 0; i <= 10; i++) { const t = i / 10; st.push({ z: zF - t * L, w: W / 2 * Math.pow(Math.sin(Math.PI * clampN(t * 0.96 + 0.02, 0, 1)), 0.6), h: th * 1.3 * Math.pow(Math.sin(Math.PI * clampN(t, 0.02, 0.98)), 0.5), b: th * 0.1, yc: 0.002 }); }
  P.push([shell(st, 12, 0.8), I4, 5]);
  const rows = o.rows ?? 8, per = o.per ?? 10, sc = L * (o.scale ?? 0.07);
  for (let r = 0; r < rows; r++) { const a = -1.25 + 2.5 * r / (rows - 1); for (let k = 0; k < per; k++) { const t = 0.08 + 0.84 * k / (per - 1), w = W / 2 * Math.pow(Math.sin(Math.PI * t), 0.6), hh = th * 1.3 * Math.pow(Math.sin(Math.PI * t), 0.5);
      const x = Math.sin(a) * w * 0.95, y = 0.002 + Math.cos(a) * hh, z = zF - t * L; P.push([SPH(5, 3), TM(x, y + sc * 0.08, z, sc * 0.35, sc * 0.08, sc * 0.55, -0.5, 0, -a * 0.9), 0]); } }
  if (o.spines) for (let k = 0; k < o.spines; k++) for (const s of [-1, 1]) { const t = 0.2 + 0.6 * k / Math.max(1, o.spines - 1), z = zF - t * L, w = W / 2 * 0.55; spineAt(P, V3(s * w, th * 1.1, z), V3(s * (w + L * 0.08), th * 1.1 + L * (o.spineL ?? 0.3), z - L * 0.08), L * 0.012); }
  if (o.shells) { P.push([SPH(8, 4), TM(0, th * 1.4, zF - L * 0.1, W * 0.25, th * 0.3, L * 0.12), 4]); P.push([SPH(8, 4), TM(0, th * 1.4, zF - L * 0.88, W * 0.25, th * 0.3, L * 0.12), 4]); }   // Halkieria's two shells, front and back
  return mergeT(P, sp); }

// ---- the earliest chordates and vertebrates: Haikouichthys, Myllokunmingia (fish-like, with a dorsal fin fold and gill pouches) are drawn by the
// fish builder (it bends with a swimming wave); these are its settings, chosen in REC
// ---- worms: a palaeoscolecid's ringed trunk studded with plates, a priapulid's spiny proboscis
function wormR(o) { const sp = o._sp, L = o.L, R = L * (o.r ?? 0.03), P = [], n = 16, pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n, a = t * Math.PI * (o.curl ?? 1.2); pts.push(V3(Math.sin(a) * L * 0.12, R, L / 2 - t * L * 0.9)); }
  for (let i = 0; i < n; i++) { const t = i / n; P.push([taper(pts[i], pts[i + 1], R * (o.proboscis && t < 0.15 ? 0.8 : 1) * (1 - 0.3 * t), R * (1 - 0.3 * (t + 1 / n)), 8), I4, 0]); }
  for (let i = 1; i < (o.rings ?? 40); i++) { const t = i / (o.rings ?? 40), k = Math.min(n - 1, Math.floor(t * n)), q = pts[k].clone().lerp(pts[k + 1], t * n - k), d = pts[k + 1].clone().sub(pts[k]).normalize();
    const m = new THREE.Matrix4().compose(q, new THREE.Quaternion().setFromUnitVectors(V3(0, 0, 1), d), V3(1, 1, 1)); P.push([new THREE.TorusGeometry(R * (1 - 0.3 * t) * 1.02, R * 0.07, 3, 8), m, 2]); }
  if (o.proboscis) for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2, base = pts[0].clone().add(V3(Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.8, 0)); spineAt(P, base, base.clone().add(V3(Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5, R * 0.9)), R * 0.12, 4); }
  if (o.tailHooks) for (const s of [-1, 1]) spineAt(P, pts[n], pts[n].clone().add(V3(s * R, 0, -R * 1.5)), R * 0.15, 4);
  return mergeT(P, sp); }
// the Cambrian drift line: empty brachiopod shells, bradoriid valves, pieces of trilobite moults and strands of seaweed (no plant debris: no plants yet)
BODY.shellwrack = o => { const r = seeded(2777 + (o.v ?? 0) * 7), P = [], col = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  const put = (g, m, c) => { const q = g.index ? g.toNonIndexed() : g.clone(); q.applyMatrix4(m); const n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); q.setAttribute("color", new THREE.BufferAttribute(a, 3)); if (q.attributes.uv) q.deleteAttribute("uv"); P.push(q); };
  for (let k = 0; k < 40; k++) { const x = (r() - 0.5) * 4.5, z = (r() - 0.5) * 0.8, s = 0.006 + r() * 0.014, t = r();
    if (t < 0.45) put(new THREE.SphereGeometry(1, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2), TM(x, 0.002, z, s, s * 0.35, s * 1.1, r() < 0.3 ? Math.PI : 0, r() * 6.28, 0), col([0.78, 0.72, 0.6], 0.8 + 0.3 * r()));   // brachiopod and bradoriid valves
    else if (t < 0.7) put(new THREE.BoxGeometry(1, 1, 1), TM(x, 0.002, z, s * 2.2, s * 0.12, s * 1.4, 0, r() * 6.28, 0), col([0.55, 0.47, 0.36], 0.8 + 0.3 * r()));            // pieces of moulted trilobite shield
    else if (t < 0.82) put(new THREE.ConeGeometry(1, 1, 5), TM(x, s * 0.4, z, s * 0.5, s * 3, s * 0.5, Math.PI / 2, r() * 6.28, 0), col([0.7, 0.66, 0.58], 0.9));                   // hyolith cones
    else { const a = r() * 6.28, l = 0.1 + r() * 0.3; put(new THREE.CylinderGeometry(1, 1, 1, 3), TM(x, 0.003, z, 0.002, l, 0.002, Math.PI / 2, a, 0), col([0.2, 0.26, 0.14], 1)); } }   // strands of algae (Fuxianospira-like)
  const n = P.reduce((a, q) => a + q.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), cc = new Float32Array(n * 3); let o2 = 0;
  for (const q of P) { pos.set(q.attributes.position.array, o2 * 3); nor.set(q.attributes.normal.array, o2 * 3); cc.set(q.attributes.color.array, o2 * 3); o2 += q.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.BufferAttribute(cc, 3)); return { wood: g, painted: true }; };
// a microbial mat or crust: a thin, irregular, wrinkled dark skin over the ground
BODY.mat = o => { const r = seeded(991 + (o.v ?? 0) * 13), N = 22, R = (o.R ?? 1.2), pos = [], col = [], c0 = new THREE.Color(o.c1 ?? 0x2e3a24), c1 = new THREE.Color(o.c2 ?? 0x1e281a), c = new THREE.Color();
  const rad = Array.from({ length: N }, () => R * (0.55 + 0.6 * r())); for (let k = 0; k < 2; k++) for (let i = 0; i < N; i++) rad[i] = (rad[i] + rad[(i + 1) % N] + rad[(i + N - 1) % N]) / 3;
  for (let i = 0; i < N; i++) { const a0 = i / N * 6.283, a1 = (i + 1) / N * 6.283, r0 = rad[i], r1 = rad[(i + 1) % N];
    for (const [x, z] of [[0, 0], [Math.cos(a1) * r1, Math.sin(a1) * r1], [Math.cos(a0) * r0, Math.sin(a0) * r0]]) { pos.push(x, 0.004 * Math.sin(x * 40) * Math.cos(z * 37), z); c.copy(c0).lerp(c1, 0.5 + 0.5 * Math.sin(x * 23 + z * 31)); col.push(c.r, c.g, c.b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return { wood: g, painted: true }; };
BODY.artio = artio; BODY.radio = radio; BODY.lobo = lobo; BODY.vetuli = vetuli; BODY.scaly = scaly; BODY.wormR = wormR;

// ---------- the date and the world: Chengjiang, about 518 million years ago ----------
// SOURCES: age 518.03 ± 0.69 Ma (maximum; CA-ID-TIMS U-Pb on detrital zircons, Yang et al. 2018, J. Geol. Soc.); setting a river-fed
// delta front, storm floods, murky water, oxygenated shallows above an oxygen-poor outer shelf (Saleh et al. 2022, Nat. Commun.);
// O2 ~5-15% (Krause et al. 2018; COPSE; GEOCARBSULF), CO2 ~2,800-9,000 ppm (GEOCARB); tropical seas ~28-35 °C; Sun ~95.5% (Gough
// 1981); day ~21 h (growth bands; tidal rhythmites); Moon ~369,000 km (cyclostratigraphy at ~493 Ma), ~4% wider; no land plants or
// land animals yet (Wellman 2015; first trackways ~500 Ma); bare land ~10x dustier (2020 Nat. Commun.), so a paler, hazier sky.
const ENV = { dateLabel: "about 518 million years ago", siteLabel: "the Chengjiang delta coast, South China (Cambrian Stage 3)",
  O2pct: "~10", O2range: "5-15%", CO2ppm: 4500, CO2range: "2,800-9,000", sunL: 0.955, dayH: 21, moonScale: 1.045, seaT: 30, airT: 32, tideAmp: 1.2, tidesPerDay: 2, startHour: 7.5,
  murk: 0.12, skyUp: new THREE.Color(0.42, 0.58, 0.80), skyHor: new THREE.Color(0.87, 0.85, 0.81),
  arrival: "You step out of the time machine onto bare land, about 518 million years ago. There is not a single plant anywhere: just rock, sand and dark microbial crusts, under a hazy, dusty sky. The day is about 21 hours long; the Moon is a little closer and bigger. The air holds perhaps half today's oxygen and over ten times the CO₂, so you breathe from your tank. East, past the tidal flats, is the sea: a warm, murky delta front teeming with animals. Walk in and dive; press E close to animals to examine and log them.",
  landNote: "Bare land: no plants yet, no animals; only microbial crusts where it stays damp. The animals are all in the sea, to the east: walk in and dive.",
  deepNote: "Below about 50 m the water here lost its oxygen: the outer shelf held an oxygen-poor water mass. Nothing lives down here; the animals are in the shallower, oxygenated water toward shore." };
function findStart() {   // a beach: dry land a little above the water, with the sea within ~200 m; you face the sea
  for (let r = 0; r < 80000; r += 250) { const n = Math.max(1, Math.round(r / 250 * 6)); for (let q = 0; q < n; q++) { const a = q / n * 6.283, x = r * Math.cos(a), z = r * Math.sin(a), h = baseH(x, z);
      if (h < 0.4 || h > 4) continue; for (let k = 0; k < 16; k++) { const b = k / 16 * 6.283; if (baseH(x + Math.cos(b) * 150, z + Math.sin(b) * 150) < -2 && baseH(x + Math.cos(b) * 60, z + Math.sin(b) * 60) < 0.6) return { x, z, yaw: Math.atan2(-Math.cos(b), -Math.sin(b)) }; } } }
  return { x: 0, z: 0, yaw: -Math.PI / 2 }; }
let START = { x: 0, z: 0, yaw: 0 };
// more body plans
BODY.medusa = o => { const L = o.L, P = [[new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), TM(0, 0, 0, L * 0.5, L * 0.4, L * 0.5)]];
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; P.push(between(V3(Math.cos(a) * L * 0.45, 0, Math.sin(a) * L * 0.45), V3(Math.cos(a) * L * 0.5, -L * 0.9, Math.sin(a) * L * 0.5), L * 0.008, 3)); } return mergeG(P); };
BODY.plated = o => { const L = o.L, P = [[SPH(10, 6), TM(0, L * 0.12, 0, L * 0.3, L * 0.14, L * 0.5)]];
  for (let k = 0; k < 18; k++) { const z = L * 0.4 - k * L * 0.045; for (const sd of [-1, 1]) P.push([BOX(), TM(sd * L * 0.2, L * 0.2, z, L * 0.18, L * 0.01, L * 0.05, 0, 0, sd * 0.5)]); }
  if (o.spines) for (let k = 0; k < 7; k++) for (const sd of [-1, 1]) P.push(between(V3(sd * L * 0.12, L * 0.25, L * 0.3 - k * L * 0.1), V3(sd * L * 0.35, L * 0.75, L * 0.3 - k * L * 0.1 - L * 0.05), L * 0.012, 3)); return mergeG(P); };
// the animals and algae: [genus, group, journal hint, size note, plan, plan options, colour, habit, depth range, per 100 m², speed (m/s), range (m), height above floor, extra]
const AR = "Arthropoda", RA = "Radiodonta (stem arthropods)", LO = "Lobopodians (Lobopodia)", SC = "Priapulids & palaeoscolecids (Scalidophora)", BR = "Brachiopoda", HY = "Hyolitha", PO = "Porifera (sponges)",
  CN = "Cnidaria (jellyfish & polyps)", CT = "Ctenophora (comb jellies)", CH = "Chordata", VE = "Vetulicolia", CA = "Cambroernida", CG = "Chaetognatha & Gnathifera", MO = "Mollusca (stem group)", EN = "Entoprocta", AL = "Algae";
const F = (genus, phylum, hint, plan, o, col, habit, depth, dens, speed, range, alt, text, extra = {}) => ({ genus, phylum, hint, plan, o, col, habit, depth, dens, speed, range, alt, text, ...extra });
const D = [2, 50];
const FAUNA = [
  F("Kunmingella douvillei", AR, "a tiny bean-shaped arthropod, everywhere", "arthropod", { L: 0.005, W: 0.004, segs: 5, shell: true, legs: true }, 0x8a7a5e, "crawl", D, 90, 0.004, 0.3, 0, "The commonest animal here, about a quarter of all individuals: a bradoriid only 3-6 mm long, its body hidden in a bean-shaped two-valved shell, grubbing through the mud for food. Some fossils are found brooding eggs.", { cap: 90 }),
  F("Eoredlichia intermedia", AR, "a trilobite with crescent eyes", "trilobite", { L: 0.045 }, 0x7a6a52, "crawl", D, 10, 0.012, 0.8, 0, "The commonest trilobite of Chengjiang, up to about 5 cm: a calcified shield with crescent-shaped compound eyes, crawling and scavenging over the mud on many pairs of legs."),
  F("Yunnanocephalus yunnanensis", AR, "a small trilobite", "trilobite", { L: 0.015, segs: 10 }, 0x8a7a62, "crawl", D, 8, 0.008, 0.5, 0, "A small trilobite, 1-2 cm, common on the mud."),
  F("Naraoia spinosa", AR, "an arthropod with two soft shields", "arthropod", { L: 0.035, W: 0.026, segs: 3, head: 0.45, taper: 0.2, antennae: 0.35 }, 0x9a8a6a, "crawl", D, 5, 0.012, 0.7, 0, "A nektaspid: a 'soft-shelled trilobite relative' with just two large shields, the head and the tail, 2-4 cm long. It probably scavenged and hunted small prey on the seafloor."),
  F("Misszhouia longicaudata", AR, "a soft arthropod with a long tail shield", "arthropod", { L: 0.035, W: 0.018, segs: 4, head: 0.3, taper: 0.1, antennae: 0.3 }, 0x8e7e60, "crawl", D, 4, 0.012, 0.7, 0, "Another nektaspid, 2-4 cm, with a long tail shield: unmineralised, so it is known only from sites like this one."),
  F("Fuxianhuia protensa", AR, "a long arthropod with a broad head shield", "arthropod", { L: 0.11, W: 0.03, segs: 16, head: 0.14, taper: 0.7, antennae: 0.25, eyes: "stalk", tail: 0.15 }, 0x7a6448, "crawl", D, 3, 0.015, 1.2, 0, "Up to about 11 cm, with stalked eyes and a long tapering trunk. Fossils preserve its brain and nervous system, and adults found with juveniles suggest parental care: some of the earliest evidence of it."),
  F("Chengjiangocaris longiformis", AR, "a long, many-legged arthropod", "arthropod", { L: 0.1, W: 0.022, segs: 18, head: 0.1, taper: 0.6, antennae: 0.2, tail: 0.1 }, 0x806a4e, "crawl", D, 1.2, 0.015, 1.2, 0, "A fuxianhuiid up to about 10 cm, with dozens of pairs of legs: a deposit feeder or scavenger on the mud."),
  F("Leanchoilia illecebrosa", AR, "a swimmer with whip-tipped claws", "arthropod", { L: 0.04, W: 0.012, segs: 11, head: 0.15, taper: 0.5, great: 0.6, tail: 0.15 }, 0x9a8462, "swim", D, 5, 0.06, 1.2, [0.1, 0.8], "A great-appendage arthropod 2-5 cm long whose front limbs end in long whip-like branches for feeling out or snagging prey; it probably swam just above the mud."),
  F("Alalcomenaeus cambricus", AR, "a great-appendage swimmer", "arthropod", { L: 0.05, W: 0.014, segs: 11, head: 0.15, great: 0.3, tail: 0.12 }, 0x8a7458, "swim", D, 1.5, 0.05, 1.2, [0.1, 0.6], "A great-appendage arthropod, 3-6 cm, with grasping claws at the front: a predator near the bottom. Its preserved nervous system ties these animals to the line leading to spiders and scorpions."),
  F("Haikoucaris ercaiensis", AR, "a small arthropod with claw-tipped arms", "arthropod", { L: 0.03, W: 0.01, segs: 10, great: 0.3, tail: 0.1 }, 0x8a7a5e, "swim", D, 0.5, 0.04, 0.8, [0.1, 0.5], "A rare great-appendage arthropod ~4 cm long whose front limbs end in small claws, perhaps the forerunners of the pincers of spiders and horseshoe crabs."),
  F("Isoxys auritus", AR, "a spined shell with huge eyes", "arthropod", { L: 0.025, W: 0.02, segs: 6, shell: true, eyes: true, legs: true }, 0xa89878, "swim", [2, 55], 5, 0.1, 2.5, [0.5, 4], "A 1-3 cm swimmer in a two-valved shell with long spines at each end, big bulging eyes and spiny grasping front limbs: one of the first open-water hunters, and common here."),
  F("Chuandianella ovata", AR, "a shrimp-like swimmer in an oval shell", "arthropod", { L: 0.02, W: 0.014, segs: 8, shell: true }, 0xb0a080, "swim", [2, 55], 4, 0.07, 1.5, [0.3, 3], "A common shrimp-like arthropod up to 3 cm, an oval shell over its front half and a long forked tail; feathery limbs suggest it swam and strained food particles."),
  F("Xandarella spectaculum", AR, "an arthropod with many small shields", "arthropod", { L: 0.05, W: 0.025, segs: 10, head: 0.2, taper: 0.4, antennae: 0.3, eyes: true }, 0x84704e, "crawl", D, 1.2, 0.012, 0.8, 0, "An artiopod, 4-6 cm, its back covered by a row of shields, with eyes on short stalks under the head shield."),
  F("Sinoburius lunaris", AR, "a small crescent-headed arthropod", "arthropod", { L: 0.02, W: 0.016, segs: 6, head: 0.4, taper: 0.4 }, 0x8a7a5a, "crawl", D, 0.5, 0.008, 0.5, 0, "A rare artiopod about 2 cm long with a crescent head shield."),
  F("Retifacies abnormalis", AR, "an arthropod with a net-patterned shield", "arthropod", { L: 0.08, W: 0.045, segs: 9, head: 0.22, taper: 0.4, antennae: 0.4, tail: 0.12 }, 0x7e6a4c, "crawl", D, 0.8, 0.012, 1, 0, "An artiopod up to about 10 cm, its shields patterned with a fine network, ending in a tail spine."),
  F("Sidneyia sinica", AR, "a broad predatory arthropod", "arthropod", { L: 0.08, W: 0.04, segs: 10, head: 0.18, taper: 0.4, antennae: 0.3, tail: 0.15 }, 0x766248, "crawl", D, 0.3, 0.015, 1, 0, "A rare predator, 5-10 cm, related to the Burgess Shale Sidneyia, which ate small shelled animals."),
  F("Kylinxia zhangi", AR, "an arthropod with radiodont-like claws", "arthropod", { L: 0.05, W: 0.012, segs: 12, great: 0.3, eyes: true, tail: 0.1 }, 0x8a7458, "swim", D, 0.25, 0.04, 0.8, [0.1, 0.5], "A 5 cm arthropod with spiny, Anomalocaris-like grasping claws at the front and jointed legs behind: a link between radiodonts and true arthropods. Described with five eyes (since questioned)."),
  F("Canadaspis laevigata", AR, "a shrimp-like arthropod in a shell", "arthropod", { L: 0.045, W: 0.02, segs: 9, shell: true, antennae: 0.2 }, 0x9a8a6a, "crawl", D, 1.2, 0.015, 0.8, 0, "A hymenocarine, 4-5 cm: a shrimp-like body under a two-valved shell, feeding at the bottom."),
  F("Pectocaris spatiosa", AR, "a large shelled filter feeder", "arthropod", { L: 0.04, W: 0.018, segs: 12, shell: true }, 0xa89878, "swim", [2, 55], 0.8, 0.05, 1.2, [0.5, 3], "A bivalved arthropod up to ~10 cm with a broad shell and a long many-segmented body; bristly comb-like legs filtered food from the water."),
  F("Tuzoia sinensis", AR, "a big shell with a spiny edge", "arthropod", { L: 0.035, W: 0.03, segs: 6, shell: true, eyes: true }, 0xa0906e, "swim", [2, 55], 0.4, 0.06, 1.5, [0.5, 3], "A large bivalved arthropod whose ridged, net-patterned shell had spiny edges; it probably swam near the seafloor, hunting or scavenging. Mostly known from shells."),
  F("Synophalos xynos", AR, "tiny arthropods linked in a chain", "arthropod", { L: 0.012, W: 0.006, segs: 6, shell: true }, 0xb0a080, "swim", [2, 55], 0.6, 0.05, 1.2, [0.5, 3], "Tiny arthropods under 1 cm, found linked head-to-tail in chains of up to 20, perhaps migrating together: one of the oldest records of group behaviour."),
  F("Primicaris larvaformis", AR, "a tiny larva-like arthropod", "arthropod", { L: 0.005, W: 0.004, segs: 3, head: 0.6 }, 0x9a8a6a, "crawl", D, 0.6, 0.004, 0.3, 0, "A marrellomorph only about 5 mm long that looks like a larva."),
  F("Amplectobelua symbrachiata", RA, "a big radiodont with pincer arms", "radiodont", { L: 0.7, flaps: 11 }, 0x6e5a48, "hunt", [3, 55], 0.04, 0.5, 8, [0.6, 3], "Say 'usually a few tens of cm; the largest estimated up to ~90 cm'.", { cap: 4 }),
  F("Houcaris saron", RA, "a radiodont known from its claws", "radiodont", { L: 0.1, flaps: 11 }, 0x7a6450, "hunt", [3, 55], 0.12, 0.25, 4, [0.4, 2.5], "A radiodont known only from its spiny grasping front appendages, up to at least 12 cm long; it was first named as a species of Anomalocaris. The body drawn here is borrowed from its relatives: the body once thought to be its own belongs to Innovatiocaris."),
  F("Lyrarapax unguispinus", RA, "a small radiodont", "radiodont", { L: 0.08, flaps: 11 }, 0x7e6852, "hunt", [3, 55], 0.05, 0.2, 3, [0.3, 2], "A small radiodont ~8 cm long with short spiny grasping arms; its fossils preserve traces of the brain, showing how the front limbs were wired."),
  F("Hallucigenia fortis", LO, "a spiny-backed lobopodian", "lobopodian", { L: 0.025, r: 0.0012, legs: 7, spines: 0.25 }, 0x9a8468, "sessile", D, 0.25, 0, 0, 0, "A lobopodian 1-3 cm long on soft legs, the back ones clawed, with seven pairs of stiff spines along its back; it may have clung to sponges or other objects, but what it ate is unknown. Rarely found here."),
  F("Microdictyon sinicum", LO, "a lobopodian with net-like plates", "lobopodian", { L: 0.06, r: 0.003, legs: 10, plates: true }, 0x8a6e52, "crawl", D, 1.5, 0.008, 0.6, 0, "A lobopodian up to about 8 cm, with a pair of net-patterned plates over each pair of legs: the plates are also found loose, as small fossils, around the world."),
  F("Luolishania longicruris", LO, "a small bristly lobopodian", "lobopodian", { L: 0.015, r: 0.001, legs: 16 }, 0x9a8a6e, "crawl", D, 0.8, 0.005, 0.4, 0, "A tiny lobopodian under 1 cm long, its first five pairs of long, spiny legs forming a basket to sieve food from the water, while its clawed hind legs held on."),
  F("Onychodictyon ferox", LO, "a clawed, spiny lobopodian", "lobopodian", { L: 0.05, r: 0.003, legs: 10, spines: 0.08 }, 0x84684e, "crawl", D, 0.3, 0.007, 0.5, 0, "A lobopodian 2-7 cm long with clawed legs and spiny plates."),
  F("Paucipodia inermis", LO, "a long, smooth lobopodian", "lobopodian", { L: 0.1, r: 0.004, legs: 9 }, 0x8e7458, "crawl", D, 0.25, 0.008, 0.6, 0, "A smooth, unarmoured lobopodian several cm long with few (about nine) pairs of clawed legs; its diet is unknown, perhaps scavenging. (size not confirmed)"),
  F("Cardiodictyon catenulum", LO, "a small lobopodian with tiny plates", "lobopodian", { L: 0.025, r: 0.0012, legs: 24, plates: true }, 0x9a8468, "crawl", D, 0.5, 0.005, 0.4, 0, "A small lobopodian with about 25 pairs of clawed legs and small heart-shaped back plates; a 2022 study reported traces of a simple three-part brain, a claim that is still debated."),
  F("Diania cactiformis", LO, "an armoured, spiny-legged lobopodian", "lobopodian", { L: 0.06, r: 0.003, legs: 10, spines: 0.05 }, 0x7a6450, "crawl", D, 0.15, 0.006, 0.5, 0, "The 'walking cactus', about 6 cm: a lobopodian with stout, spiny, clawless legs; claims that its legs were jointed like an arthropod's were later rejected."),
  F("Facivermis yunnanicus", LO, "a worm in a tube, arms raised", "lobopodian", { L: 0.05, r: 0.002, legs: 5 }, 0x9a8468, "burrow", D, 0.4, 0, 0, 0, "A lobopodian up to about 9 cm that lived anchored in a tube in the mud by its hooked rear, raising five pairs of spiny arms to sieve food from the water; it had lost its hind legs.", { bury: 0.5 }),
  F("Jianshanopodia decora", LO, "a large lobopodian with branched legs", "lobopodian", { L: 0.22, r: 0.012, legs: 10 }, 0x7a5e48, "crawl", D, 0.06, 0.02, 1.5, 0, "A big lobopodian, probably over 20 cm (estimated from incomplete fossils), with grasping front appendages, branched legs and gut glands: a predator or scavenger, and a link between lobopodians and radiodonts."),
  F("Megadictyon haikouensis", LO, "a big predatory lobopodian", "lobopodian", { L: 0.2, r: 0.011, legs: 10 }, 0x7a5e48, "crawl", D, 0.05, 0.02, 1.5, 0, "A large lobopodian, perhaps up to about 20 cm, with spiny grasping front limbs, a radiodont-like ring of mouth plates and digestive glands along its gut: probably a predator."),
  F("Cricocosmia jinningensis", SC, "a ringed worm with armour plates", "worm", { L: 0.06, r: 0.003, taper: true }, 0x8a7458, "burrow", D, 45, 0, 0, 0, "One of the commonest animals here: a burrowing worm a few cm long, each ring of its body bearing a pair of spiny plates, with a spiny proboscis for gripping the mud.", { cap: 60, bury: 0.6 }),
  F("Maotianshania cylindrica", SC, "a long ringed worm", "worm", { L: 0.08, r: 0.003 }, 0x8e7a5e, "burrow", D, 10, 0, 0, 0, "A slender, finely ringed worm up to about 4 cm long, with a hooked, spiny proboscis but no body plates; common in the mud.", { bury: 0.6 }),
  F("Mafangscolex sinensis", SC, "a worm with rows of tiny plates", "worm", { L: 0.07, r: 0.003, taper: true }, 0x86725a, "burrow", D, 8, 0, 0, 0, "A palaeoscolecid worm (formerly 'Palaeoscolex'), 5-10 cm, armoured with tiny plates.", { bury: 0.6 }),
  F("Selkirkia elongata", SC, "a worm in a tube", "worm", { L: 0.04, r: 0.003, proboscis: true, curl: 0.1 }, 0x9a8a6e, "burrow", D, 6, 0, 0, 0, "A priapulid-like worm living in a tapering tube a few cm long, upright in the mud, pushing out its spiny proboscis to feed on whatever it could catch or swallow. Its genus survived into the Ordovician.", { bury: 0.7 }),
  F("Sicyophorus", SC, "a stout priapulid worm", "worm", { L: 0.03, r: 0.004, proboscis: true }, 0x8a7a5e, "burrow", D, 1.5, 0, 0, 0, "A small archaeopriapulid worm, a few cm long, with a spiny proboscis, burrowing in the mud: an early relative of the priapulid worms that still live today.", { bury: 0.5 }),
  F("Diandongia pista", BR, "a small brachiopod, very common", "brachiopod", { L: 0.015 }, 0x9a8c74, "sessile", D, 35, 0, 0, 0, "(OK) Optionally: '...its slim stalk anchored in the mud; its shells often carried young brachiopods and tube animals growing on them.'", { cap: 60 }),
  F("Lingulellotreta malongensis", BR, "a brachiopod on a stalk in a burrow", "brachiopod", { L: 0.01, pedicle: 1.5 }, 0xa09478, "burrow", D, 10, 0, 0, 0, "A lingulid brachiopod about 1 cm long, anchored to the seafloor by a long fleshy stalk (pedicle) and filtering food with a crown of tentacles. Its relatives, such as Lingula, still live today but now burrow, and have changed more than their 'living fossil' reputation suggests.", { bury: 0.2 }),
  F("Heliomedusa orienta", BR, "a round brachiopod with bristles", "brachiopod", { L: 0.025 }, 0x8a7e68, "sessile", D, 5, 0, 0, 0, "A rounded brachiopod a few cm across, first mistaken for a jellyfish (its name means 'sun jellyfish'); its fossils preserve the bristles (setae) around the shell edge and its feeding tentacles."),
  F("Longtancunella chengjiangensis", BR, "brachiopods in clusters", "brachiopod", { L: 0.015, pedicle: 0.8 }, 0x9a8c74, "sessile", D, 2.5, 0, 0, 0, "A small soft-shelled brachiopod about 1 cm across that lived in clusters of about a dozen, stalks attached to the same object, often another brachiopod's shell."),
  F("Linevitus", HY, "a cone-shelled animal with a lid", "hyolith", { L: 0.03 }, 0x9a8e78, "crawl", D, 6, 0.002, 0.2, 0, "(keep)"),
  F("Leptomitus teretiusculus", PO, "a tall tube sponge", "sponge", { H: 0.2, R: 0.012, shape: "tube" }, 0xb4a888, "Keep text; flag size (not confirmed) until checked against Hou et al. 2017 (The Cambrian Fossils of Chengjiang, 2nd ed.).", D, 3, 0, 0, 0, "A tall, thin-walled tube sponge, 5-30 cm high, pumping water through its walls to filter out food."),
  F("Choia xiaolantianensis", PO, "a disc sponge with radiating spines", "sponge", { H: 0.01, R: 0.015, shape: "disc" }, 0xb0a080, "A small disc-shaped sponge 1-4 cm across, ringed by long radiating spicules; it is debated whether these rested it on the mud or held it up above the seafloor.", D, 5, 0, 0, 0, "A small disc-shaped sponge 1-4 cm across, ringed by long radiating spicules that held it on the soft mud."),
  F("Paraleptomitella", PO, "a vase sponge", "sponge", { H: 0.12, R: 0.025 }, 0xb8ac8c, "sessile", D, 1.2, 0, 0, 0, "A vase- or tube-shaped sponge with a net-like spicule wall (Paraleptomitella dictyodroma), one of about 15 sponge genera here."),
  F("Xianguangia sinica", CT, "an anemone-like animal with tentacles", "polyp", { H: 0.07, R: 0.008, tent: 18 }, 0xc0a890, "sessile", D, 0.8, 0, 0, 0, "Once thought to be a sea anemone, this anchored, polyp-like animal several cm tall filtered food with about 18 feathery tentacles. Since 2017 it has been placed either as an early relative of cnidarians or (2019) of comb jellies; the question is still open."),
  F("Dinomischus venustus", CT, "a cup on a long stalk", "cup", { H: 0.04 }, 0xb8a888, "sessile", D, 0.3, 0, 0, 0, "A goblet on a long stalk, a few cm tall, rimmed by about 18 stiff petals, filtering food from the water. In 2019 it was proposed as an early relative of comb jellies; others think it is closer to cnidarians."),
  F("Archisaccophyllia kunmingensis", CN, "a polyp", "polyp", { H: 0.04, R: 0.008, tent: 14 }, 0xc8a890, "sessile", D, 0.25, 0, 0, 0, "A soft, sac-like polyp a few cm tall with a crown of short tentacles; described as one of the oldest sea anemones, though its true affinity is uncertain."),
  F("Yunnanoascus haikouensis", CN, "a small swimming jellyfish", "medusa", { L: 0.04 }, 0xd8e4ec, "drift", [2, 55], 0.12, 0.03, 2, [1, 5], "A true swimming jellyfish a few cm across, with sense organs (rhopalia) round its bell: the earliest known open-water medusa. Rare here.", { glass: true }),
  F("Maotianoascus octonarius", CT, "a comb jelly", "ctenophore", { L: 0.04, rows: 8 }, 0xd8e8f0, "drift", [2, 55], 0.5, 0.03, 1.5, [0.8, 5], "A comb jelly, 2-5 cm: eight rows of beating combs (which scatter light into moving rainbows in living ones) and no tentacles. Cambrian comb jellies were armoured with stiff plates.", { glass: true }),
  F("Haikouichthys ercaicunensis", CH, "a tiny fish", "fish", { L: 0.025 }, 0x9a9488, "swim", [2, 55], 0.5, 0.12, 2, [0.4, 3], "One of the earliest vertebrates, a jawless fish about 2.5 cm long with a fin along its back, gill pouches, a notochord and tiny cartilage vertebrae. Hundreds of fossils are known. A 2026 study found it had a second, smaller pair of eyes on top of its head, so it had four eyes in all."),
  F("Myllokunmingia fengjiaoa", CH, "another tiny fish", "fish", { L: 0.028 }, 0x948e82, "swim", [2, 55], 0.25, 0.12, 2, [0.4, 3], "A jawless fish 2.8 cm long with a sail-like fin on its back and five or six gill pouches, among the oldest vertebrates. It is known from a single fossil, and some researchers think it is the same animal as Haikouichthys."),
  F("Yunnanozoon lividum", CH, "a puzzling segmented filter feeder", "fish", { L: 0.035 }, 0x9a9282, "swim", D, 0.8, 0.04, 1, [0.1, 0.6], "A spindle-shaped animal 2-6 cm long that filtered food through seven pairs of feathery gill arches. Scientists have argued for more than 30 years whether it was an early relative of vertebrates, a lancelet, an acorn worm or a more primitive deuterostome; a 2022 claim of vertebrate-type cartilage in its gills was challenged in 2023 and 2025. Haikouella, described separately from the same rocks, is now usually thought to be the same animal (Cong et al. 2015)."),
  F("Shankouclava", CH, "a tunicate (sea squirt)", "cup", { H: 0.025 }, 0xb8a890, "sessile", D, 0.25, 0, 0, 0, "One of the earliest tunicates, a sea squirt 2-4 cm tall: a sac with a large perforated throat basket that settled on the seafloor and filtered water. Its identification rests on only a few fossils."),
  F("Vetulicola cuneata", VE, "a two-part swimmer with a jointed tail", "vetulicolian", { L: 0.08 }, 0x8a7e66, "swim", [2, 55], 1.5, 0.08, 2, [0.4, 3], "A vetulicolian up to about 9 cm: a stiff, boxy front half with a large mouth and five pairs of side openings (probably gill slits), and a segmented tail it used for swimming. It probably filtered food from the water. First described as an arthropod, it is now usually thought to be an early deuterostome, perhaps near the tunicates, though this is still debated."),
  F("Didazoon haoae", VE, "a vetulicolian near the bottom", "vetulicolian", { L: 0.07 }, 0x84785e, "swim", D, 0.6, 0.05, 1.5, [0.1, 0.8], "A soft-bodied vetulicolian with a flexible, inflated front body with five pairs of gill-like openings, and a segmented tail. Its discovery in 2001 led scientists to treat vetulicolians as early relatives of chordates."),
  F("Stellostomites eumorphus", CA, "a flat disc with a coiled gut", "eldonid", { R: 0.04 }, 0xb0a48a, "sessile", D, 2.5, 0, 0, 0, "An eldonioid (sometimes placed in the Burgess Shale genus Eldonia), a disc several cm across with a coiled gut inside. Whether it lay on the seafloor or drifted is debated. Eldonioids belong to the cambroernids, which may be early relatives of echinoderms and hemichordates."),
  F("Rotadiscus grandis", CA, "a disc tethered to the floor", "eldonid", { R: 0.045 }, 0xa89c82, "sessile", D, 0.8, 0, 0, 0, "A disc-shaped cambroernid several cm across that lay on the seafloor, catching food with a horseshoe-shaped crown of tentacles. A 2023 study suggests it was an early relative of echinoderms and acorn worms."),
  F("Eognathacantha ercainella", CG, "an arrow worm with grasping spines", "arrow", { L: 0.025 }, 0xd0ccc0, "swim", [2, 55], 0.3, 0.1, 1.5, [0.5, 4], "An early arrow worm, 2-3 cm, seizing small prey with spines round its mouth: arrow worms are still major predators of the plankton."),
  F("Amiskwia sinica", CG, "a small finned swimmer", "arrow", { L: 0.015 }, 0xc8c4b8, "swim", [2, 55], 0.25, 0.06, 1.2, [0.5, 3], "A small swimming gnathiferan, 1-2 cm, long a puzzle and now placed with the arrow worms' relatives."),
  F("Wiwaxia papilio", MO, "a little armoured slug with spines", "plated", { L: 0.008, spines: true }, 0x8a7a62, "crawl", D, 0.2, 0.002, 0.2, 0, "A small armoured grazer, its back covered with overlapping scales; only juveniles, about a centimetre or less, are known here. Larger Wiwaxia from the Burgess Shale grew two rows of spines and may have shimmered, although that is debated. It may be close to the common ancestor of molluscs and annelids.", { cap: 10 }),
  F("Orthrozanclus elongata", MO, "a tiny scaly grazer", "plated", { L: 0.01, spines: true }, 0x8e7e66, "crawl", D, 0.2, 0.002, 0.2, 0, "A tiny slug-like animal, a centimetre or two long, covered in scales and fringed with long curved spines, with a small shell at the front. Its relatives are debated: it resembles Halkieria, and may be close to the ancestors of brachiopods rather than molluscs."),
  F("Cotyledion tylodes", EN, "a stalked cup covered in plates", "cup", { H: 0.06 }, 0xb0a088, "sessile", D, 1.2, 0, 0, 0, "An armoured, stalked cup 1-5.5 cm tall, straining food with a ring of tentacles: probably an early relative of the tiny entoprocts living today, but far larger than them."),
  F("Fuxianospira", AL, "thread-like algae", "alga", { H: 0.06, n: 6 }, 0x5e6a42, "sessile", D, 15, 0, 0, 0, "Fuxianospira gyrata: thin, unbranched threads in spiral tangles, about half of all seaweed fossils here. Algae and microbes were the only 'plants' anywhere on Earth."),
  F("Longfengshania", AL, "an alga on a stalk", "alga", { H: 0.05, n: 3 }, 0x6a6a3e, "sessile", D, 1.5, 0, 0, 0, "A tiny stalked organism with an oval blade, probably an alga, attached to the seafloor; the same genus is found in rocks up to a billion years old."),
  F("Sinocylindra", AL, "drifting algal threads", "alga", { H: 0.04, n: 4 }, 0x6e7444, "drift", [2, 55], 1, 0.01, 0.8, [0.3, 3], "A free-floating alga, drifting in the water.")];
FAUNA.forEach((s, k) => s.k = k * 7.3);

// ---------- educated guesses at colour, and how each group relates to animals alive today ----------
// No Cambrian animal's body colour is known (a few fossils keep pigment in eyes, or diffraction gratings that would shimmer).
// The guesses below follow living relatives and common rules: swimmers counter-shaded (dark back, pale belly), seafloor animals
// in mud tones with some pattern, sponges and polyps like their modern kin. Each animal's text says what the guess rests on.
const GROUPS = {
  [AR]: { formal: "phylum Arthropoda", kin: "Living relatives: insects, crustaceans (crabs, shrimp), spiders, scorpions, millipedes. Trilobites died out 252 million years ago; the great-appendage arthropods sit near the line leading to spiders and horseshoe crabs.", col: "Colours guessed from living crustaceans and horseshoe crabs: browns, reds and olives, with a paler underside." },
  [RA]: { formal: "order Radiodonta, in the stem group of Arthropoda (within Panarthropoda)", kin: "No living members. They branched off just before true arthropods: distant aunts and uncles of all insects, crabs and spiders.", col: "Colour guessed: a large open-water predator, so counter-shaded (darker above, paler below), in reds and browns like many crustaceans." },
  [LO]: { formal: "Lobopodia, an informal grade within Panarthropoda", kin: "Living relatives: velvet worms (Onychophora) and tardigrades (water bears) are the nearest; lobopodians also gave rise to arthropods.", col: "Colours guessed from living velvet worms: dusky blue-greys, browns and rusty oranges, often finely banded." },
  [SC]: { formal: "Scalidophora (priapulids and palaeoscolecids), in Ecdysozoa", kin: "Living relatives: priapulid 'penis worms' still live in seafloor mud today; their wider relatives are nematodes and the arthropods (all moult their outer cuticle).", col: "Colours guessed from living priapulids: pinkish to pale brown, with darker rings." },
  [BR]: { formal: "phylum Brachiopoda (lamp shells)", kin: "Still alive: about 400 species today. Lingula and its kin, burrowing on stalks, have barely changed since the Cambrian. Related to phoronid and bryozoan 'moss animals'.", col: "Colours guessed from living Lingula and other brachiopods: green-brown to amber shells." },
  [HY]: { formal: "class Hyolitha, now placed with the Brachiopoda and their kin (Lophophorata)", kin: "No living members (extinct 252 million years ago); closest living relatives are brachiopods and phoronids.", col: "Colour guessed: a dull shell in mud tones, like many brachiopod shells." },
  [PO]: { formal: "phylum Porifera (sponges)", kin: "Still alive everywhere in the sea: some 9,000 species. Sponges are the earliest-branching animals still living.", col: "Colours guessed from living sponges, which are often bright: yellows, oranges, tans and purples (from pigments and symbiotic microbes)." },
  [CN]: { formal: "phylum Cnidaria", kin: "Living relatives: jellyfish, sea anemones, corals and hydras: stinging-celled animals, alive today in great variety.", col: "Colours guessed from living jellyfish and anemones: translucent, tinged pink and amber." },
  [CT]: { formal: "phylum Ctenophora (comb jellies), including stem-group forms", kin: "Living relatives: comb jellies still swim in every ocean; the light rainbows along their comb rows are real (scattered light, not bioluminescence). Some scientists think ctenophores are the earliest-branching animals of all.", col: "Comb jellies are transparent today, so these are drawn glassy; the stalked stem forms are guessed in pale tan." },
  [CH]: { formal: "phylum Chordata (including the earliest vertebrates)", kin: "Living relatives: every fish, amphibian, reptile, bird and mammal, including you. Haikouichthys and Myllokunmingia are among the first vertebrates; tunicates (sea squirts) and lancelets are living chordates too.", col: "Colour partly from evidence: their eyes held dark melanin (2026 study). The bodies are guessed counter-shaded and silvery, as in most small fish." },
  [VE]: { formal: "phylum Vetulicolia (placement debated; probably early deuterostomes)", kin: "No living members. Probably early relatives of the chordates, perhaps near the tunicates: a distant branch of our own lineage.", col: "Colour guessed: a swimmer, so counter-shaded, in olive-browns." },
  [CA]: { formal: "Cambroernida (in Ambulacraria)", kin: "No living members. Probably early relatives of echinoderms (starfish, sea urchins) and hemichordates (acorn worms).", col: "Colour guessed from modern discoid drifters and sea cucumbers: translucent violet-tan." },
  [CG]: { formal: "phylum Chaetognatha (arrow worms) and their gnathiferan relatives", kin: "Living relatives: arrow worms are still major plankton predators today; gnathiferans also include rotifers.", col: "Arrow worms are nearly transparent today: drawn glassy-pale." },
  [MO]: { formal: "stem-group Mollusca (Wiwaxia, Orthrozanclus)", kin: "Living relatives: snails, clams, octopuses and chitons. These armoured grazers sit near the base of the mollusc line.", col: "Colour partly from evidence: Wiwaxia's scales carry diffraction gratings, so they probably shimmered with iridescent colour." },
  [EN]: { formal: "phylum Entoprocta (stem group)", kin: "Living relatives: entoprocts, tiny stalked filter feeders a millimetre or so tall, still alive today.", col: "Colour guessed: pale tan, like living entoprocts." },
  [AL]: { formal: "algae (not animals)", kin: "Living relatives: green, red and brown seaweeds. On land there was nothing but microbes: these algae and cyanobacteria were the only 'plants' on Earth.", col: "Colours guessed from living algae: greens and red-browns." } };
// per-species: back colour, belly or second colour, bands, shimmer (plus a note when it differs from the group's)
const LOOKS = { Kunmingella: [0x9a6a3a, 0xc8a070], Eoredlichia: [0x6a5236, 0xb89a72, 1], Yunnanocephalus: [0x7a5a3e, 0xc0a07a, 1], Naraoia: [0xa8784a, 0xe0c8a0], Misszhouia: [0x8a6e48, 0xd8c09a],
  Fuxianhuia: [0x7a4a2e, 0xc89068, 1], Chengjiangocaris: [0x8a5a34, 0xd0a070, 1], Leanchoilia: [0xb86a3a, 0xf0c8a0], Alalcomenaeus: [0x9a5034, 0xe0b08a], Haikoucaris: [0xa8603a, 0xe8c09a],
  Isoxys: [0x7a7a5a, 0xe8e0c8], Chuandianella: [0x9a8a6a, 0xeee6d0], Xandarella: [0x6a5a3a, 0xb8a078, 1], Sinoburius: [0x7a6a4a, 0xc8b08a], Retifacies: [0x5a4a32, 0xb09870, 1],
  Sidneyia: [0x6a3e2a, 0xb88a64, 1], Kylinxia: [0x9a4a30, 0xe0a880], Canadaspis: [0xa07a50, 0xe8d0a8], Pectocaris: [0xb09a74, 0xf0e8d0], Tuzoia: [0x8a6040, 0xe0c8a0], Synophalos: [0xc0a888, 0xf4ecdc], Primicaris: [0xa08a6a, 0xe0d0b0],
  Amplectobelua: [0x8a3a2a, 0xe0a888, 0], Houcaris: [0xa0442e, 0xe8b498], Lyrarapax: [0x9a5a3a, 0xe0b090],
  Hallucigenia: [0xb8703a, 0xe0b080, 1], Microdictyon: [0x4a4a5a, 0xb08050, 1], Luolishania: [0x6a5a50, 0xc0a080, 1], Onychodictyon: [0x5a3e34, 0xd09060, 1], Paucipodia: [0x8a6a5a, 0xd0b098, 1],
  Cardiodictyon: [0x6a5248, 0xc0987a, 1], Diania: [0x7a5a3a, 0xc89a60, 1], Facivermis: [0xa07a5a, 0xe0c0a0], Jianshanopodia: [0x5a4a40, 0xb88a60, 1], Megadictyon: [0x4e4440, 0xb08458, 1],
  Cricocosmia: [0xb07a6a, 0xe0b8a8, 1], Maotianshania: [0xc08a7a, 0xe8c4b4, 1], Mafangscolex: [0xa87064, 0xdcb0a0, 1], Selkirkia: [0xb88a7a, 0x8a7a5a], Sicyophorus: [0xd09484, 0xecc8b8, 1],
  Diandongia: [0x8a7a4a, 0xc0b080], Lingulellotreta: [0x5a6a3e, 0xa89068], Heliomedusa: [0x7a6a42, 0xc0a878], Longtancunella: [0x6a6a44, 0xb0a07a], Linevitus: [0x8a7a62, 0xc0b090],
  Leptomitus: [0xd8b04a, 0xe8d090], Choia: [0xc8783a, 0xe8c090], Paraleptomitella: [0x8a5a8a, 0xc0a0c0], Xianguangia: [0xd89a8a, 0xf0d0c0], Dinomischus: [0xc8b090, 0xe8dcc0], Archisaccophyllia: [0xc87a6a, 0xf0c0b0],
  Yunnanoascus: [0xf0c8c8, 0xf0c8c8], Maotianoascus: [0xd8ecf4, 0xd8ecf4], Haikouichthys: [0x3e4a4a, 0xd8dcd8], Myllokunmingia: [0x44504e, 0xd8dcd4], Haikouella: [0x6a7a6a, 0xd0d4c8], Yunnanozoon: [0x7a7a5a, 0xd0ccb0], Shankouclava: [0xc0905a, 0xe8c8a0],
  Vetulicola: [0x5a5a3a, 0xc8c0a0, 1], Didazoon: [0x6a5e40, 0xc8b898], Stellostomites: [0x9a7aa8, 0xd0c0d8], Rotadiscus: [0x8a6a9a, 0xc8b0d0], Eognathacantha: [0xe0e4e0, 0xe0e4e0], Amiskwia: [0xd8dcd8, 0xd8dcd8],
  Wiwaxia: [0x4a6a8a, 0xa08060, 0, 1], Orthrozanclus: [0x5a6a7a, 0xa89070, 0, 1], Cotyledion: [0xc8b08a, 0xe8dcc0], Fuxianospira: [0x4a7a3a, 0x6a9a4a], Longfengshania: [0x8a4a3a, 0xb07050], Sinocylindra: [0x5a8a4a, 0x7aa05a] };
for (const sp of FAUNA) { const L = sp.col2 === undefined && LOOKS[sp.genus.split(" ")[0]]; if (L) { sp.col = L[0]; sp.col2 = L[1]; sp.bands = !!L[2]; sp.shimmer = !!L[3]; } }

// ---------- more animals: the rest of the Chengjiang fauna we drew from, and the animals of the other places ----------
// SOURCES: Chengjiang species list (Paleobiota of the Maotianshan Shales, with its citations); Sirius Passet: Harper et al. 2019
// (J. Geol. Soc.); Siberian reefs: Zhuravlev et al. 2022 and the Treatise on the Archaeocyatha; Emu Bay Shale: the 2024 Sci. Adv.
// study of >25,000 specimens; Flinders Ranges: Wilkawillina/Wirrapowie limestone studies. Sizes marked "~" are approximate.
BODY.frond = o => { const H = o.H, P = [between(V3(0, 0, 0), V3(0, H * 0.3, 0), H * 0.03, 5), [SPH(8, 6), TM(0, H * 0.65, 0, H * 0.16, H * 0.38, H * 0.03)]];
  for (let k = 0; k < 10; k++) for (const sd of [-1, 1]) P.push([BOX(), TM(sd * H * 0.1, H * (0.35 + k * 0.06), 0, H * 0.14, H * 0.012, H * 0.02, 0, 0, sd * 0.4)]); return mergeG(P); };
BODY.tubes = o => { const H = o.H, P = []; for (let k = 0; k < (o.n ?? 7); k++) { const a = k * 2.4, r = Math.sqrt(k) * H * 0.12; P.push([new THREE.CylinderGeometry(H * 0.06, H * 0.03, H * (0.6 + 0.4 * ((k * 3) % 5) / 5), 6, 1, true), TM(Math.cos(a) * r, H * 0.4, Math.sin(a) * r, 1, 1, 1, Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2)]); } return mergeG(P); };
const MI = "Calcimicrobes (cyanobacteria)", AN = "Annelida (segmented worms)", CC = "Chancelloriids & problematica", HE = "Hemichordata";
Object.assign(GROUPS, {
  [MI]: { formal: "not animals: probably calcified cyanobacteria (blue-green bacteria)", kin: "Living relatives: cyanobacteria still build microbial mats and stromatolites today (as at Shark Bay, Australia); they made Earth's oxygen in the first place.", col: "Colours guessed from living microbial mats: dark green-brown to near black when alive, grey-white where dead and calcified." },
  [AN]: { formal: "phylum Annelida (segmented worms)", kin: "Living relatives: earthworms, leeches and the marine bristle worms (polychaetes), alive today in huge variety.", col: "Colours guessed from living bristle worms: pinkish-tan with paler bristles." },
  [CC]: { formal: "problematic: chancelloriids and others of uncertain place (chancelloriids may be early relatives of sponges, or of the scale-bearing 'coeloscleritophorans')", kin: "No living members, and no agreed close living relatives.", col: "Colour unknown and guessed: pale tan with darker spines." },
  [HE]: { formal: "phylum Hemichordata", kin: "Living relatives: acorn worms and the tiny colonial pterobranchs; hemichordates are cousins of the echinoderms and, more distantly, of the chordates.", col: "Colour guessed from living pterobranchs: pale amber." } });
GROUPS[PO].kin += " Archaeocyaths (reef-building cups) are an extinct group of sponges that died out in the middle Cambrian; they built the first animal reefs.";
const at = (site, dens, depth, more) => ({ [site]: { dens, ...(depth ? { depth } : {}), ...(more || {}) } });
const S = (genus, phylum, hint, plan, o, col, col2, habit, sites, speed, range, alt, text, extra = {}) => ({ genus, phylum, hint, plan, o, col, col2, habit, at: sites, depth: [1, 200], dens: 0, speed, range, alt, text, ...extra });
const CJ = (d, more) => at("chengjiang", d, [2, 50], more), SP = (d, more) => at("sirius", d, [8, 160], more), RF = (d, reef = 1, more) => at("reef", d, [1, 30], { reef, ...(more || {}) }),
  EB = (d, more) => at("emubay", d, [4, 120], more), FL = (d, reef = 0, more) => at("flinders", d, [0.3, 25], { reef, ...(more || {}) });
const both = (...xs) => Object.assign({}, ...xs);
FAUNA.push(
  // --- Chengjiang: more arthropods
  S("Saperion glumaceum", AR, "an arthropod with one big shield", "arthropod", { L: 0.07, W: 0.04, segs: 3, head: 0.3, taper: 0.1, antennae: 0.3 }, 0x7a5a3a, 0xc8a478, "crawl", CJ(0.6), 0.012, 0.8, 0, "An artiopod ~5-10 cm whose back segments are fused into one trilobite-like shield."),
  S("Kuamaia lata", AR, "a broad, flat arthropod", "arthropod", { L: 0.06, W: 0.04, segs: 6, head: 0.3, taper: 0.3, antennae: 0.3 }, 0x84603e, 0xd0aa80, "crawl", CJ(0.6), 0.012, 0.8, 0, "A broad artiopod ~3-8 cm, found only here."),
  S("Skioldia aldna", AR, "a small flat arthropod", "arthropod", { L: 0.04, W: 0.025, segs: 7, head: 0.3, taper: 0.3, antennae: 0.3 }, 0x8a6a48, 0xd0b088, "crawl", CJ(0.3), 0.01, 0.6, 0, "A small artiopod ~3-5 cm."),
  S("Acanthomeridion serratum", AR, "a spiny-edged arthropod", "arthropod", { L: 0.04, W: 0.022, segs: 9, head: 0.25, taper: 0.5, antennae: 0.3, tail: 0.1 }, 0x7a5638, 0xc89c70, "crawl", CJ(0.5), 0.01, 0.6, 0, "An artiopod ~2-5 cm with spiny side edges."),
  S("Pygmaclypeatus daziensis", AR, "a tiny wide arthropod", "arthropod", { L: 0.014, W: 0.0175, segs: 4, head: 0.4, taper: 0.2 }, 0x8a6a4a, 0xd8bc98, "crawl", CJ(0.3), 0.005, 0.3, 0, "A tiny artiopod, wider than long: 1.4 by 1.75 cm."),
  S("Cindarella eucalla", AR, "an arthropod with eyes under its shield", "arthropod", { L: 0.07, W: 0.03, segs: 12, head: 0.2, taper: 0.5, antennae: 0.3, eyes: true }, 0x6e5034, 0xc09868, "crawl", CJ(0.5), 0.012, 0.8, 0, "A xandarellid ~5-10 cm, whose eyes sat on stalks under the head shield."),
  S("Urokodia aequalis", AR, "a millipede-like arthropod", "arthropod", { L: 0.03, W: 0.012, segs: 14, head: 0.12, taper: 0.4, antennae: 0.25 }, 0x8a6040, 0xd0a480, "crawl", CJ(0.3), 0.008, 0.5, 0, "An artiopod ~2-4 cm with many similar segments, perhaps the most primitive artiopod."),
  S("Jianfengia multisegmentalis", AR, "a long thin great-appendage arthropod", "arthropod", { L: 0.035, W: 0.008, segs: 18, head: 0.1, taper: 0.3, great: 0.25, eyes: "stalk" }, 0xa05a38, 0xe8b890, "swim", CJ(0.6), 0.04, 0.8, [0.05, 0.4], "A very long, slender great-appendage arthropod under 4 cm."),
  S("Fortiforceps foliosa", AR, "a great-appendage arthropod with big eyes", "arthropod", { L: 0.035, W: 0.01, segs: 12, head: 0.15, great: 0.3, eyes: "stalk" }, 0x9a5434, 0xe0b08a, "swim", CJ(0.6), 0.04, 0.8, [0.05, 0.5], "A great-appendage arthropod up to 4 cm with big stalked eyes."),
  S("Parapeytoia yunnanensis", AR, "a larger great-appendage predator", "arthropod", { L: 0.09, W: 0.025, segs: 12, head: 0.15, great: 0.35, eyes: true, tail: 0.1 }, 0x8a442c, 0xd8a07a, "swim", CJ(0.15), 0.05, 1.5, [0.1, 0.6], "A great-appendage predator ~8-10 cm, once mistaken for a radiodont."),
  S("Occacaris oviformis", AR, "a shelled swimmer with grasping claws", "arthropod", { L: 0.02, W: 0.016, segs: 5, shell: true, great: 0.3 }, 0xa08860, 0xece0c8, "swim", CJ(0.25), 0.05, 1, [0.3, 2], "A ~2 cm arthropod in a two-valved shell with grasping great appendages."),
  S("Ercaicunia multinodosa", AR, "a tiny swimmer with a serrated shell", "arthropod", { L: 0.01, W: 0.008, segs: 6, shell: true }, 0xb09a78, 0xf0e8d8, "swim", CJ(0.4), 0.04, 0.8, [0.1, 0.6], "A tiny hymenocarine about 1 cm long with a serrated shell edge."),
  S("Clypecaris serrata", AR, "a small swimmer with spiny claws", "arthropod", { L: 0.02, W: 0.01, segs: 10, shell: true, great: 0.2 }, 0xa89070, 0xf0e4d0, "swim", CJ(0.3), 0.05, 1, [0.3, 2], "A hymenocarine ~1-2.5 cm with spiny grasping limbs."),
  S("Jugatacaris agilis", AR, "a swimmer with a finned shell", "arthropod", { L: 0.04, W: 0.02, segs: 12, shell: true }, 0x9a8a68, 0xeae2cc, "swim", CJ(0.3), 0.06, 1.5, [0.5, 3], "A hymenocarine with a 3-4 cm shell bearing a fin-like ridge on top."),
  S("Branchiocaris yunnanensis", AR, "a shrimp-like swimmer in a shell", "arthropod", { L: 0.05, W: 0.025, segs: 10, shell: true, antennae: 0.2 }, 0x9a7a54, 0xe8d4b0, "swim", CJ(0.2), 0.05, 1.5, [0.5, 3], "A bivalved arthropod ~5 cm."),
  S("Erratus sperare", AR, "an arthropod with flaps and legs", "arthropod", { L: 0.05, W: 0.014, segs: 14, head: 0.12, taper: 0.5 }, 0x9a6040, 0xe0b490, "swim", CJ(0.2), 0.05, 1, [0.05, 0.5], "A basal arthropod 3.7-7.2 cm with both swimming flaps and walking legs: an early step in arthropod evolution."),
  S("Liangwangshania biloba", AR, "a fuxianhuiid", "arthropod", { L: 0.07, W: 0.022, segs: 14, head: 0.14, taper: 0.7, antennae: 0.2, tail: 0.1 }, 0x7a4a2e, 0xc89068, "crawl", CJ(0.2), 0.015, 1, 0, "A fuxianhuiid arthropod ~7 cm."),
  S("Tsunyidiscus niutitangensis", AR, "a tiny trilobite with three segments", "trilobite", { L: 0.005, segs: 3 }, 0x7a6248, 0xc0a880, "crawl", CJ(3), 0.003, 0.2, 0, "An eodiscid trilobite only 3-6 mm long, with just three body segments."),
  S("Kuanyangia pustulosa", AR, "a redlichiid trilobite", "trilobite", { L: 0.035 }, 0x6e5434, 0xb89a70, "crawl", CJ(1.5), 0.01, 0.6, 0, "A redlichiid trilobite ~2-5 cm."),
  S("Wutingaspis tingi", AR, "another redlichiid trilobite", "trilobite", { L: 0.035, segs: 15 }, 0x745838, 0xbc9e74, "crawl", CJ(1.5), 0.01, 0.6, 0, "A redlichiid trilobite ~2-5 cm."),
  S("Kunyangella cheni", AR, "a tiny bean-shelled arthropod", "arthropod", { L: 0.004, W: 0.003, segs: 4, shell: true }, 0x9a7044, 0xd0ac80, "crawl", CJ(12), 0.003, 0.2, 0, "A bradoriid 2-5 mm long, a relative of Kunmingella.", { cap: 50 }),
  // --- Chengjiang: more radiodonts and lobopodians
  S("Ramskoeldia platyacantha", RA, "a big radiodont with crushing arms", "radiodont", { L: 0.4 }, 0x7a3a28, 0xe0a888, "hunt", CJ(0.06), 0.4, 6, [0.4, 2.5], "An amplectobeluid radiodont, the body perhaps 30-50 cm, with jaw-like crushing bases on its arms.", { cap: 4 }),
  S("Innovatiocaris maotianshanensis", RA, "a radiodont", "radiodont", { L: 0.15 }, 0x8a4430, 0xe8b498, "hunt", CJ(0.05), 0.3, 4, [0.4, 2.5], "A radiodont; a young specimen is 15.2 cm long.", { cap: 4 }),
  S("Cambroraster", RA, "a radiodont with a huge head shield", "radiodont", { L: 0.25, flaps: 9 }, 0x6a4a3a, 0xc8a088, "hunt", CJ(0.03), 0.15, 3, [0.1, 0.5], "A hurdiid radiodont, known here only from its broad head shields; in the Burgess Shale it reached ~30 cm and sifted the mud like a living rake.", { cap: 3 }),
  S("Antennacanthopodia gracilis", LO, "a tiny velvet-worm relative", "lobopodian", { L: 0.025, r: 0.001, legs: 10 }, 0x4a4a5a, 0xa07850, "crawl", CJ(0.15), 0.005, 0.4, 0, "A tiny stem velvet worm about 1.4 cm long with two pairs of antennae and nine pairs of stubby legs: an early marine relative of the velvet worms. Only two fossils are known."),
  // --- Chengjiang: worms, tubes, chancelloriids, shells, sponges
  S("Corynetis brevis", SC, "a worm with a spiny proboscis", "worm", { L: 0.03, r: 0.003, proboscis: true }, 0xc08a7a, 0xe8c4b4, "burrow", CJ(2), 0, 0, 0, "(OK) Optionally add: 'a crown of spines around its mouth'.", { bury: 0.5 }),
  S("Xiaoheiqingella peculiaris", SC, "a tiny priapulid", "worm", { L: 0.009, r: 0.001, proboscis: true }, 0xd09484, 0xecc8b8, "burrow", CJ(0.5), 0, 0, 0, "(OK)", { bury: 0.4 }),
  S("Tabelliscolex hexagonus", SC, "a worm with hexagonal plates", "worm", { L: 0.06, r: 0.003 }, 0xa87064, 0xdcb0a0, "burrow", CJ(2), 0, 0, 0, "A rare burrowing worm whose rings bear rows of large plates and paired stubby projections underneath, a cousin of Cricocosmia.", { bury: 0.6 }),
  S("Paraselkirkia jinningensis", SC, "a worm in a cone-shaped tube", "worm", { L: 0.03, r: 0.003, proboscis: true, curl: 0.05 }, 0xb88a7a, 0x8a7a5a, "burrow", CJ(2.5), 0, 0, 0, "Consider merging with Selkirkia, or add: 'a Selkirkia-like tube worm; some researchers treat it as a species of Selkirkia.'", { bury: 0.6 }),
  S("Archotuba conoidalis", CC, "a cluster of small cone tubes", "tubes", { H: 0.04, n: 7 }, 0xb8a888, 0xd8ccb0, "sessile", CJ(1.5), 0, 0, 0, "Clusters of slender conical tubes up to 5 cm long, made by an unknown animal, perhaps a polyp or a tube worm."),
  S("Iotuba chengjiangensis", AN, "a bristly burrowing worm", "worm", { L: 0.05, r: 0.003 }, 0xc0907a, 0xe8c8b0, "burrow", CJ(0.3), 0, 0, 0, "An annelid worm several cm long with a retractable head bearing gills inside a 'cage' of bristles, like living flabelligerid cage worms; first misidentified as a phoronid (also called 'Eophoronis').", { bury: 0.5 }),
  S("Protosagitta spinosa", CG, "an arrow worm", "arrow", { L: 0.02 }, 0xe0e4e0, 0xe0e4e0, "swim", CJ(0.2), 0.08, 1.2, [0.5, 3], "(OK)", { glass: true }),
  S("Allonnia phrixothrix", CC, "a spiny bag-shaped animal", "chancellorid", { H: 0.1 }, 0xb0986e, 0xe0d0b0, "sessile", CJ(0.8), 0, 0, 0, "A chancelloriid: an upright, bag-shaped animal covered in star-shaped sclerites with long, hair-like rays. Many researchers think chancelloriids were unusual sponges that filtered water through an opening at the top, but this is debated."),
  S("Palaeoconotuba yunnanensis", CN, "a polyp in a cone-shaped tube", "polyp", { H: 0.02, R: 0.003, tent: 12 }, 0xc8b49a, 0xe6d8c0, "sessile", CJ(0.6), 0, 0, 0, "Long mistaken for a hyolith (as Burithes yunnanensis): a small polyp living in a cone-shaped tube, with a ring of tentacles round its mouth, an early relative of jellyfish and hydroids (reclassified by Qu, Li and Ou in 2023)."),
  S("Lingulella chengjiangensis", BR, "a small brachiopod on a long stalk", "brachiopod", { L: 0.01, pedicle: 1.4 }, 0x5a6a3e, 0xa89068, "burrow", CJ(6), 0, 0, 0, "A lingulid brachiopod about 1 cm long on a long stalk (pedicle), probably anchored at the surface rather than in a burrow; sometimes placed in the genus Eoglossa.", { bury: 0.2 }),
  S("Yuganotheca elegans", BR, "a tiny two-valved animal on a stalk, its shell made of sand grains", "brachiopod", { L: 0.01, pedicle: 0.5 }, 0x7a6a44, 0xb8a47a, "sessile", CJ(0.4), 0, 0, 0, "A brachiopod-like animal whose 7 mm two-part shell, built of glued mineral grains, sat on a tube and a long stalk anchored in the mud: a mix of brachiopod and phoronid features."),
  S("Saetaspongia densa", PO, "a bristly sponge", "sponge", { H: 0.05, R: 0.015 }, 0xc8903a, 0xe8c088, "sessile", CJ(1), 0, 0, 0, "A small bag-like glass sponge densely covered in fine, bristle-like spicules."),
  S("Triticispongia diagonata", PO, "a small wheat-grain sponge", "sponge", { H: 0.02, R: 0.007 }, 0xd0a050, 0xecd090, "sessile", CJ(1), 0, 0, 0, "A tiny wheat-grain-shaped glass sponge, millimetres to about 1 cm long, with spicules in diagonal rows."),
  S("Quadrolaminiella diagonalis", PO, "a tall sponge", "sponge", { H: 0.12, R: 0.02, shape: "tube" }, 0xa06a9a, 0xd0b0d0, "A tall sponge with a layered wall of spicules, some in diagonal rows; first described as a demosponge, now often grouped with early glass sponges.", CJ(0.8), 0, 0, 0, "A tall tube sponge ~5-20 cm."),
  // --- Chengjiang: cnidarians, comb jellies, fronds, deuterostomes
  S("Batofasciculus ramificans", CT, "an armoured comb jelly", "ctenophore", { L: 0.05, rows: 8 }, 0xdceaf0, 0xdceaf0, "drift", CJ(0.15), 0.03, 1.5, [0.8, 5], "An armoured comb jelly with eight stiff, spiny, branching spokes and eight pairs of comb rows but no tentacles; whether it swam or sat on the seafloor is debated. (Check size before stating a number.)", { glass: true }),
  S("Sinoascus paillatus", CT, "a small comb jelly", "ctenophore", { L: 0.03, rows: 8 }, 0xe0eef4, 0xe0eef4, "drift", CJ(0.2), 0.03, 1.2, [0.8, 5], "A small, sac-shaped comb jelly, known only from poorly preserved fossils, swimming with rows of beating combs.", { glass: true }),
  S("Daihua sanqiong", CT, "a stalked, tentacled cup", "polyp", { H: 0.03, R: 0.006, tent: 18 }, 0xd0b098, 0xece0d0, "sessile", CJ(0.15), 0, 0, 0, "A small, attached cup ringed by 18 feathery tentacles carrying giant cilia, filtering food: named in 2019 as an early relative of comb jellies (debated)."),
  S("Stromatoveris psygmoglena", CT, "a feathery frond", "frond", { H: 0.07 }, 0xc8a87a, 0xe8d8b8, "sessile", CJ(0.15), 0, 0, 0, "A feathery frond several cm long, strikingly like the Ediacaran fronds. In 2006 it was suggested to be an early relative of comb jellies; a 2018 study argued it is a Cambrian survivor of the Ediacaran frond-animals (petalonamids). Still debated."),
  S("Phlogites longus", CA, "a tentacled cup on a stalk", "cup", { H: 0.04 }, 0x9a7aa8, 0xd0c0d8, "sessile", CJ(0.2), 0, 0, 0, "A small stalked cup with branching tentacles around its mouth and a coiled gut, anchored to the mud. It is a cambroernid, possibly an early relative of echinoderms and hemichordates, and may be the same animal as 'Cheungkongella'."),
  S("Herpetogaster collinsi", CA, "a curled, tentacled animal on a stalk", "cup", { H: 0.04 }, 0x8a6a9a, 0xc8b0d0, "sessile", CJ(0.15), 0, 0, 0, "Rename the card to 'Herpetogaster haiyanensis': A cambroernid a few cm long with a curled, segmented body, a pair of branched tentacles and a stalk that anchored it. It is the oldest member of a genus best known from the Burgess Shale."),
  S("Zhongjianichthys rostratus", CH, "a slim tiny fish", "fish", { L: 0.027 }, 0x46524e, 0xd8dcd4, "swim", CJ(0.12), 0.12, 2, [0.4, 3], "A slim, eel-like early vertebrate a few cm long with a blunt snout and no visible fins, although these may simply have rotted before it was fossilised. Some think it is the same animal as Haikouichthys."),
  S("Cathaymyrus diadexus", CH, "a lancelet-like chordate (debated)", "fish", { L: 0.03 }, 0xb0aca0, 0xe8e4dc, "swim", CJ(0.15), 0.06, 1, [0.05, 0.5], "A slender chordate about 2 cm long, with V-shaped muscle blocks like a lancelet and a possible notochord, but no clear head. It is known from very few fossils, so its relationships are uncertain."),
  S("Cheungkongella ancestralis", CH, "an early sea squirt", "cup", { H: 0.02 }, 0xc0905a, 0xe8c8a0, "sessile", CJ(0.1), 0, 0, 0, "A small stalked animal about 2 cm tall, announced in 2001 as one of the earliest sea squirts. Better specimens suggest it had branching tentacles, and it may be the same animal as Phlogites, so its identity is debated."),
  S("Yuyuanozoon magnificissimi", VE, "the largest vetulicolian", "vetulicolian", { L: 0.2 }, 0x54523a, 0xc8c0a0, "swim", CJ(0.05), 0.12, 3, [0.4, 3], "The largest vetulicolian, up to about 20 cm long, with a wide circular front opening, five pairs of side openings and a segmented tail. It was first known from a single specimen; more were described in 2018.", { cap: 6 }),
  S("Beidazoon venustum", VE, "the smallest vetulicolian", "vetulicolian", { L: 0.025 }, 0x6a6448, 0xd0c8a8, "swim", CJ(0.15), 0.06, 1.5, [0.3, 2], "The smallest vetulicolian, only a couple of cm long, with a knobbly hard front shell and a segmented tail. Also described as Bullivetula variola, a later name for the same animal."),
  S("Heteromorphus longicaudatus", VE, "a long-tailed vetulicolian", "vetulicolian", { L: 0.07 }, 0x5e5a3e, 0xc8c0a0, "swim", CJ(0.4), 0.08, 2, [0.4, 3], "A long-tailed vetulicolian whose body has a twist where the front and back halves meet, a relative of the Burgess Shale Banffia."),
  // --- Sirius Passet, North Greenland
  S("Buenellus higginsi", AR, "a trilobite of the dark slope", "trilobite", { L: 0.04 }, 0x5a4a3a, 0xa89070, "crawl", SP(8), 0.01, 0.6, 0, "The commonest trilobite of Sirius Passet, 2-5 cm: a mud-grubbing omnivore, and the fossil that dates the site."),
  S("Arthroaspis bergstroemi", AR, "a large flat arthropod", "arthropod", { L: 0.21, W: 0.09, segs: 12, head: 0.18, taper: 0.4, antennae: 0.2, tail: 0.1 }, 0x5e4630, 0xb08a64, "crawl", SP(1.5), 0.02, 1.5, 0, "A big artiopod over 21 cm and one of the commonest animals here: scavenger burrows cluster around its dead.", { cap: 12 }),
  S("Campanamuta mantonae", AR, "a swimming arthropod near the bottom", "arthropod", { L: 0.06, W: 0.02, segs: 12, head: 0.2, taper: 0.4, antennae: 0.3 }, 0x7a5434, 0xd0a880, "swim", SP(5), 0.05, 1.2, [0.1, 0.8], "A common arthropod ~5-8 cm swimming near the bottom; its gut and muscles survive in three dimensions."),
  S("Kleptothule rasmusseni", AR, "a tiny arthropod", "arthropod", { L: 0.01, W: 0.005, segs: 8 }, 0x9a7a54, 0xe0c8a0, "swim", SP(10), 0.03, 0.6, [0.05, 0.5], "A tiny, abundant arthropod about 1 cm long."),
  S("Isoxys volucris", AR, "a swimmer in a two-valved shell, big eyes", "arthropod", { L: 0.03, W: 0.022, segs: 6, shell: true, eyes: true }, 0x7a7a5a, 0xe8e0c8, "swim", both(SP(8), EB(3), FL(1.5), RF(1.5, -1)), 0.1, 2.5, [0.5, 6], "Isoxys, a swimming arthropod in a folded two-valved shell 2-4 cm long with big eyes: one of the commonest swimmers in Cambrian seas worldwide, perhaps in shoals."),
  S("Kiisortoqia soperi", AR, "a trilobite-like predator with grasping arms", "arthropod", { L: 0.05, W: 0.025, segs: 10, head: 0.2, great: 0.35, tail: 0.1 }, 0x8a4a30, 0xd8a07a, "swim", SP(0.5), 0.05, 1, [0.05, 0.6], "A ~5 cm arthropod with a trilobite-like body and radiodont-like grasping front arms."),
  S("Pambdelurion whittingtoni", LO, "a big gilled swimmer with grasping arms", "gilled", { L: 0.4 }, 0x7a4a3a, 0xd8a890, "hunt", SP(0.15), 0.25, 5, [0.2, 1.5], "A gilled lobopodian ~40 cm, one of the largest and commonest animals here: flaps along its sides for swimming, stubby legs below, and big frontal limbs: a link between lobopodians and radiodonts.", { cap: 6 }),
  S("Kerygmachela kierkegaardi", LO, "a gilled swimmer with a forked tail", "gilled", { L: 0.18, tail: 0.3 }, 0x84503a, 0xe0b098, "hunt", SP(0.1), 0.2, 4, [0.3, 3], "A gilled lobopodian ~10-25 cm with long tail spines; its brain and eyes are preserved.", { cap: 6 }),
  S("Tamisiocaris borealis", RA, "a radiodont that sieves plankton", "radiodont", { L: 0.5 }, 0x7a4632, 0xe0b098, "hunt", SP(0.03), 0.3, 6, [1, 5], "A radiodont, the body perhaps ~50 cm (estimated from 12 cm arms), that swept the water with finely bristled arms like a net, filtering plankton: an early 'gentle giant' filter feeder.", { cap: 3 }),
  S("Halkieria evangelista", MO, "an armoured slug with a shell at each end", "halkieria", { L: 0.06 }, 0x5a5a4a, 0xa89878, "crawl", SP(0.6), 0.003, 0.4, 0, "Up to ~8 cm: a slug-like grazer covered in chain-mail scales, with a small shell at each end; it grazed the microbial mats. Probably near the base of the mollusc line."),
  S("Timorebestia koprii", CG, "a giant arrow worm", "arrow", { L: 0.15 }, 0xd0d4d0, 0xe8ece8, "hunt", SP(0.1), 0.2, 4, [0.5, 4], "A giant early arrow worm up to 30 cm, with fins and jaws: one of the top predators of the open water here.", { glass: true, cap: 6 }),
  S("Ooedigera peeli", VE, "a vetulicolian", "vetulicolian", { L: 0.04 }, 0x5e5a3e, 0xc8c0a0, "swim", SP(0.2), 0.06, 1.5, [0.3, 2], "A vetulicolian ~4 cm."),
  S("Xystoscolex boreogyrus", SC, "a burrowing predatory worm", "worm", { L: 0.05, r: 0.003 }, 0xa87064, 0xdcb0a0, "burrow", SP(2), 0, 0, 0, "A palaeoscolecid worm, a burrowing predator.", { bury: 0.6 }),
  S("Pygocirrus butyricampum", AN, "a small bristle worm", "worm", { L: 0.02, r: 0.0015 }, 0xc0907a, 0xe8c8b0, "crawl", SP(0.5), 0.004, 0.3, 0, "An early polychaete (bristle worm) 1-3 cm."),
  S("Hyolithus", HY, "a hyolith", "hyolith", { L: 0.025 }, 0x8a7c64, 0xc0b498, "crawl", both(SP(2), RF(4, -1), FL(1.5)), 0.002, 0.2, 0, "A hyolith 1-3 cm: cone shell, lid and two struts. On reefs they stood between the cups."),
  S("Hamptonia", PO, "a bristly vase sponge", "sponge", { H: 0.08, R: 0.02 }, 0xc8a050, 0xe8d090, "sessile", SP(1.5), 0, 0, 0, "A sponge 2-10 cm; sponges were the main filter feeders on this dark slope."),
  S("Choia", PO, "a disc sponge with radiating spines", "sponge", { H: 0.01, R: 0.02, shape: "disc" }, 0xc8783a, 0xe8c090, "sessile", SP(2), 0, 0, 0, "A disc sponge ringed with long radiating spicules."),
  // --- the archaeocyath reef, Siberia (and patch reefs off the Flinders coast)
  S("Nochoroicyathus", PO, "a reef cup", "archaeo", { H: 0.04, R: 0.012 }, 0xd8c8a0, 0xa89070, "sessile", both(RF(60), FL(25, 1)), 0, 0, 0, "An archaeocyath, a reef-building sponge 1-3 cm across: a porous double-walled cup like two nested, perforated ice-cream cones joined by radial partitions. Archaeocyaths built the first animal reefs, and were gone by about 510 million years ago.", { cap: 120 }),
  S("Archaeolynthus", PO, "a small single-walled cup", "archaeo", { H: 0.02, R: 0.005 }, 0xe0d0a8, 0xb09878, "sessile", both(RF(40), FL(15, 1)), 0, 0, 0, "A small, single-walled archaeocyath ~1 cm, on the reefs and the outer shelf.", { cap: 80 }),
  S("Dictyocyathus", PO, "a branching reef cup", "archaeo", { H: 0.07, R: 0.015, branch: 6 }, 0xd0b888, 0x9a8060, "sessile", RF(15), 0, 0, 0, "A branching archaeocyath: branching and massive forms built the true framework of the reefs in shallow, current-swept water.", { cap: 60 }),
  S("Coscinocyathus", PO, "a reef cup on the flanks", "archaeo", { H: 0.035, R: 0.012 }, 0xc8b490, 0x9a8464, "sessile", RF(10), 0, 0, 0, "An archaeocyath 1-3 cm, on the reef flanks and in cavities."),
  S("Okulitchicyathus", PO, "a broad, dish-shaped reef cup", "archaeo", { H: 0.015, R: 0.05 }, 0xd8c09a, 0xa89070, "sessile", RF(3), 0, 0, 0, "A discoid archaeocyath, usually several cm across, exceptionally up to 50 cm."),
  S("Epiphyton", MI, "dark bushy microbial tufts", "bush", { H: 0.1, n: 5 }, 0x2e3426, 0x5a5a48, "sessile", both(RF(40), FL(20, 1)), 0, 0, 0, "Calcified microbes forming dark, bushy tufts: tiny branches that build up into shrubby masses centimetres to decimetres across, binding the reef together and hanging down inside its cavities.", { cap: 80 }),
  S("Renalcis", MI, "grey clotted microbial lumps", "clot", { H: 0.12 }, 0x5a5a50, 0x8a8678, "sessile", both(RF(30), FL(15, 1)), 0, 0, 0, "Calcified microbes in clotted, kidney-shaped clusters, forming grey lumpy crusts: much of the reef's bulk.", { cap: 70 }),
  S("Girvanella", MI, "microbe-coated balls on the sand", "clot", { H: 0.03 }, 0x8a8470, 0xb8b0a0, "sessile", both(RF(6, -1), FL(12)), 0, 0, 0, "Tangled microbial tubes that coat grains and pebbles, rolling them into round 'oncoids' a few cm across on the sandy floor."),
  S("Cysticyathus", CN, "a tiny coral-like polyp", "polyp", { H: 0.015, R: 0.004, tent: 12 }, 0xd8a890, 0xf0d0c0, "sessile", RF(6), 0, 0, 0, "A coralomorph: a tiny coral-like animal whose place is uncertain (true corals come later)."),
  S("Fallotaspis", AR, "a reef trilobite", "trilobite", { L: 0.04 }, 0x6e5434, 0xb89a70, "crawl", RF(3, -1), 0.01, 0.6, 0, "A trilobite ~1-5 cm crawling between and inside the reefs."),
  S("Judomia", AR, "another reef trilobite", "trilobite", { L: 0.05 }, 0x765a38, 0xc0a274, "crawl", RF(2, -1), 0.01, 0.6, 0, "A trilobite of the Siberian reefs."),
  S("Chancelloria", CC, "a spiny bag on the reef floor", "chancellorid", { H: 0.06 }, 0xb0986e, 0xe0d0b0, "sessile", both(RF(4, -1), EB(1.5), FL(3)), 0, 0, 0, "A chancelloriid 2-10 cm: an upright spiny bag; whole beds of Cambrian rock are made of their scattered star-shaped spines."),
  S("Lapworthella", BR, "a small spiky cone shell", "cup", { H: 0.012 }, 0xb8a888, 0xd8ccb0, "sessile", RF(3), 0, 0, 0, "A tommotiid: an early relative of brachiopods armoured with small cone-shaped plates."),
  S("Hexactinellid sponge", PO, "a glassy-spiculed sponge", "sponge", { H: 0.08, R: 0.02, shape: "tube" }, 0xe0dcc8, 0xc8c0a8, "sessile", RF(3, -1), 0, 0, 0, "A glass sponge with a skeleton of six-rayed silica spicules, on the reef margins and in deeper water."),
  // --- Emu Bay Shale, Kangaroo Island
  S("Estaingia bilobata", AR, "a small trilobite, everywhere", "trilobite", { L: 0.02 }, 0x6a5236, 0xb89a72, "crawl", EB(60), 0.008, 0.5, 0, "Over 80% of all the animals found here: a small trilobite 1-3 cm that coped with low-oxygen water.", { cap: 90 }),
  S("Redlichia rex", AR, "a giant trilobite", "trilobite", { L: 0.2, segs: 15 }, 0x5a3e2a, 0xb08a64, "crawl", EB(0.3), 0.02, 1.5, 0, "A giant trilobite up to ~25 cm, a predator and scavenger: its spiny legs could tear prey.", { cap: 8 }),
  S("Redlichia takooensis", AR, "a large trilobite", "trilobite", { L: 0.06 }, 0x6a4a30, 0xb89070, "crawl", EB(2), 0.012, 0.8, 0, "A redlichiid trilobite."),
  S("Balcoracania dailyi", AR, "a trilobite with dozens of segments", "trilobite", { L: 0.04, segs: 30 }, 0x7a5a3a, 0xc8a478, "crawl", both(EB(0.3), FL(8)), 0.01, 0.6, 0, "An emuellid trilobite with up to 103 body segments; they swarmed in vast numbers on tidal flats and in pools."),
  S("Megapharanaspis nedini", AR, "a large emuellid trilobite", "trilobite", { L: 0.1, segs: 20 }, 0x6a4a32, 0xb89070, "crawl", EB(0.4), 0.015, 1, 0, "A large emuellid trilobite up to ~10 cm."),
  S("Anomalocaris daleyae", RA, "a big swimming predator with huge eyes", "radiodont", { L: 0.5 }, 0x8a3a2a, 0xe0a888, "hunt", EB(0.05), 0.5, 8, [0.6, 4], "A radiodont ~50 cm. Fossil eyes from this very site, ~2-3 cm across, carry over 16,000 lenses each: among the sharpest eyes of the Cambrian.", { cap: 4 }),
  S("Echidnacaris briggsi", RA, "a radiodont with spiny arms", "radiodont", { L: 0.3 }, 0x8a4430, 0xe0b090, "hunt", EB(0.08), 0.4, 6, [0.5, 3], "A radiodont with spiny grasping arms ~10 cm long.", { cap: 4 }),
  S("Tuzoia australis", AR, "a swimmer with a big spiny shell", "arthropod", { L: 0.1, W: 0.08, segs: 6, shell: true, eyes: true }, 0x8a6040, 0xe0c8a0, "swim", EB(0.4), 0.08, 2, [0.5, 4], "A bivalved arthropod with a large spiny-edged shell ~10 cm."),
  S("Oestokerkus megacholix", AR, "a whip-clawed swimmer", "arthropod", { L: 0.05, W: 0.014, segs: 11, head: 0.15, great: 0.6, tail: 0.15 }, 0xb06a3a, 0xf0c8a0, "swim", both(EB(0.4), FL(0.3)), 0.06, 1.2, [0.1, 1], "A leanchoiliid ~5 cm with long whip-like great appendages."),
  S("Tanglangia longicaudata", AR, "a small great-appendage arthropod", "arthropod", { L: 0.03, W: 0.01, segs: 10, great: 0.3, tail: 0.12 }, 0x9a5434, 0xe0b08a, "swim", EB(0.3), 0.04, 0.8, [0.05, 0.6], "A megacheiran up to 3.5 cm."),
  S("Emucaris fava", AR, "a soft-shielded arthropod", "arthropod", { L: 0.02, W: 0.014, segs: 3, head: 0.45, taper: 0.2, antennae: 0.35 }, 0x9a8a6a, 0xe0c8a0, "crawl", both(EB(1), FL(0.8)), 0.01, 0.6, 0, "A nektaspid ~2 cm."),
  S("Myoscolex ateles", CC, "a mysterious swimming worm", "worm", { L: 0.04, r: 0.003, curl: 0.8 }, 0xb0907a, 0xe0c8b4, "swim", EB(0.8), 0.04, 1.2, [0.2, 2], "A problematic animal, a few cm, whose relationships are still debated."),
  S("Nesonektris aldridgei", VE, "a vetulicolian", "vetulicolian", { L: 0.05 }, 0x5e5a3e, 0xc8c0a0, "swim", EB(0.3), 0.06, 1.5, [0.4, 3], "A vetulicolian ~5 cm."),
  S("Wronascolex", SC, "a plated burrowing worm", "worm", { L: 0.05, r: 0.003 }, 0xa87064, 0xdcb0a0, "burrow", EB(1.5), 0, 0, 0, "A palaeoscolecid worm armoured with tiny plates.", { bury: 0.6 }),
  S("Emu Bay brachiopod", BR, "a brachiopod", "brachiopod", { L: 0.015 }, 0x8a7a4a, 0xc0b080, "sessile", both(EB(2), FL(2)), 0, 0, 0, "Brachiopods and hyoliths under 2 cm were common here, although filter feeders overall were scarce."));
for (const sp of FAUNA) if (!sp.k) sp.k = FAUNA.indexOf(sp) * 7.3;


// per species: which reconstruction builder, and its proportions (from the published reconstructions; see the research notes)
const TRILO = (o) => ({ plan: "artio", o: { W: 0.6, thick: 0.045, ceph: { len: 0.36, outline: [[0, 0.32], [0.12, 0.66], [0.35, 0.9], [0.65, 1], [1, 1]], genal: 0.2, genalOut: 0.05, dome: 0.9, glab: 1.4 }, segs: 15, trunk: [[0, 0.95], [0.6, 0.72], [1, 0.3]], pleura: 0.16, sweep: 1.2, axis: 0.3,
  tail: { type: "pygidium", len: 0.04, w: 0.2 }, eyes: { type: "crescent", x: 0.36, z: 0.38, r: 0.022 }, ant: 0.32, antN: 8, legs: 0, ...o } });
const REC = {
  // trilobites
  "Eoredlichia intermedia": TRILO({}),
  "Yunnanocephalus yunnanensis": TRILO({ W: 0.62, segs: 14, ceph: { len: 0.38, outline: [[0, 0.55], [0.3, 0.9], [1, 1]], genal: 0.05, dome: 1, glab: 1.3 }, pleura: 0.06, tail: { type: "pygidium", len: 0.08, w: 0.3 }, eyes: { type: "crescent", x: 0.32, z: 0.4, r: 0.02 } }),
  "Kuanyangia pustulosa": TRILO({ segs: 14, ceph: { len: 0.38, outline: [[0, 0.5], [0.3, 0.9], [1, 1]], genal: 0.15, dome: 1, glab: 1.4 } }),
  "Wutingaspis tingi": TRILO({ segs: 13, pleura: 0.12 }),
  "Redlichia rex": TRILO({ W: 0.55, segs: 16, ceph: { len: 0.34, outline: [[0, 0.5], [0.25, 0.85], [0.6, 1], [1, 1]], genal: 0.35, genalOut: 0.08, dome: 0.9, glab: 1.4 }, pleura: 0.22, sweep: 1.4 }),
  "Redlichia takooensis": TRILO({ segs: 15, ceph: { len: 0.35, outline: [[0, 0.5], [0.25, 0.85], [0.6, 1], [1, 1]], genal: 0.28, dome: 0.9, glab: 1.4 }, pleura: 0.2 }),
  "Estaingia bilobata": TRILO({ W: 0.58, segs: 14, pleura: 0.1, ceph: { len: 0.38, outline: [[0, 0.55], [0.3, 0.9], [1, 1]], genal: 0.12, dome: 1, glab: 1.4 } }),
  "Balcoracania dailyi": TRILO({ W: 0.4, segs: 40, trunk: [[0, 0.95], [0.4, 0.75], [1, 0.2]], ceph: { len: 0.18, outline: [[0, 0.5], [0.3, 0.9], [1, 1]], genal: 0.12, dome: 1, glab: 1.3 }, pleura: 0.15, tail: { type: "pygidium", len: 0.02, w: 0.1 } }),
  "Megapharanaspis nedini": TRILO({ W: 0.6, segs: 12, ceph: { len: 0.36, outline: [[0, 0.5], [0.25, 0.85], [0.6, 1], [1, 1]], genal: 0.25, dome: 0.9, glab: 1.4 }, pleura: 0.18 }),
  "Fallotaspis": TRILO({ W: 0.55, segs: 17, pleura: 0.2, ceph: { len: 0.32, outline: [[0, 0.5], [0.25, 0.85], [0.6, 1], [1, 1]], genal: 0.3, dome: 0.85, glab: 1.3 } }),
  "Judomia": TRILO({ segs: 15, pleura: 0.15 }),
  "Tsunyidiscus niutitangensis": TRILO({ W: 0.85, segs: 3, ceph: { len: 0.45, outline: [[0, 0.6], [0.3, 0.95], [1, 1]], genal: 0, dome: 1.4, glab: 1.2 }, pleura: 0, trunk: [[0, 0.95], [1, 0.9]], tail: { type: "pygidium", len: 0.4, w: 0.85 }, eyes: null, ant: 0.2 }),
  // nektaspids: two shields, no thorax segments showing
  "Naraoia spinosa": { plan: "artio", o: { W: 0.72, thick: 0.05, ceph: { len: 0.38, outline: [[0, 0.6], [0.25, 0.92], [0.7, 1], [1, 0.95]], dome: 0.9 }, segs: 0, tail: { type: "shield", len: 0.6, w: 0.95, spines: 0.08 }, ant: 0.55, antN: 10, legs: 14, legLen: 0.16, stand: 0.025 } },
  "Misszhouia longicaudata": { plan: "artio", o: { W: 0.5, thick: 0.045, ceph: { len: 0.3, outline: [[0, 0.6], [0.3, 0.95], [1, 1]], dome: 0.9 }, segs: 0, tail: { type: "shield", len: 0.7, w: 0.95 }, ant: 0.5, antN: 10, legs: 16, legLen: 0.15, stand: 0.025 } },
  // other artiopods
  "Xandarella spectaculum": { plan: "artio", o: { W: 0.55, ceph: { len: 0.25, outline: [[0, 0.55], [0.3, 0.95], [1, 1]], dome: 1 }, segs: 11, trunk: [[0, 1], [0.6, 0.85], [1, 0.4]], pleura: 0.08, tail: { type: "pygidium", len: 0.14, w: 0.45, spines: 0.08 }, eyes: { type: "dorsal", x: 0.85, z: 0.5, r: 0.03 }, ant: 0.4, legs: 18, legLen: 0.14 } },
  "Retifacies abnormalis": { plan: "artio", o: { W: 0.55, ceph: { len: 0.3, outline: [[0, 0.6], [0.3, 0.95], [1, 1]], dome: 1 }, segs: 10, trunk: [[0, 1], [0.7, 0.75], [1, 0.4]], pleura: 0.05, tail: { type: "spine", len: 0.3, r: 0.02 }, ant: 0.5, legs: 16, legLen: 0.14 } },
  "Sidneyia sinica": { plan: "artio", o: { W: 0.5, ceph: { len: 0.2, outline: [[0, 0.6], [0.4, 0.95], [1, 1]], dome: 1 }, segs: 12, trunk: [[0, 1], [0.7, 0.95], [0.75, 0.35], [1, 0.3]], pleura: 0.06, tail: { type: "fan", len: 0.12 }, eyes: { type: "stalk", out: 0.45, up: 1.3, r: 0.025, z: 0 }, ant: 0.3, legs: 12, legLen: 0.16 } },
  "Saperion glumaceum": { plan: "artio", o: { W: 0.6, ceph: { len: 0.3, outline: [[0, 0.6], [0.3, 0.95], [1, 1]], dome: 0.8 }, segs: 14, trunk: [[0, 1], [0.6, 0.8], [1, 0.35]], pleura: 0.03, tail: { type: "pygidium", len: 0.06, w: 0.3 }, ant: 0.35, legs: 0 } },
  "Kuamaia lata": { plan: "artio", o: { W: 0.65, ceph: { len: 0.25, outline: [[0, 0.6], [0.3, 0.95], [1, 1]], dome: 1 }, segs: 8, trunk: [[0, 1], [0.7, 0.8], [1, 0.45]], pleura: 0.1, tail: { type: "pygidium", len: 0.15, w: 0.4, spines: 0.08 }, ant: 0.4, legs: 0 } },
  "Acanthomeridion serratum": { plan: "artio", o: { W: 0.5, ceph: { len: 0.25, outline: [[0, 0.6], [0.3, 0.95], [1, 1]], genal: 0.15, dome: 1 }, segs: 11, trunk: [[0, 1], [0.6, 0.85], [1, 0.4]], pleura: 0.2, sweep: 1.1, tail: { type: "spine", len: 0.18 }, ant: 0.35, legs: 0 } },
  "Cindarella eucalla": { plan: "artio", o: { W: 0.45, ceph: { len: 0.25, outline: [[0, 0.55], [0.3, 0.95], [1, 1]], dome: 1 }, segs: 18, trunk: [[0, 1], [0.7, 0.7], [1, 0.3]], pleura: 0.12, tail: { type: "spine", len: 0.12 }, eyes: { type: "stalk", out: 0.5, up: 1.4, r: 0.03, z: 0.05 }, ant: 0.35, legs: 0 } },
  "Sinoburius lunaris": { plan: "artio", o: { W: 0.8, ceph: { len: 0.42, outline: [[0, 0.65], [0.3, 1], [1, 1.05]], genal: 0.18, dome: 1 }, segs: 6, trunk: [[0, 0.9], [1, 0.4]], pleura: 0.08, tail: { type: "pygidium", len: 0.12, w: 0.35 }, ant: 0.3, legs: 0 } },
  "Kunmingella douvillei": { plan: "artio", o: { W: 0.75, ceph: { len: 0.2, outline: [[0, 0.7], [0.5, 1], [1, 1]] }, segs: 4, trunk: [[0, 0.6], [1, 0.4]], tail: { type: "furca", len: 0.15 }, shellV: { len: 0.95, h: 0.55, w: 0.45, back: 0.0 }, ant: 0.3, legs: 6, legLen: 0.15 } },
  // fuxianhuiids: a small head shield with stalked eyes, a wide thorax, a narrow limbless abdomen and tail flukes
  "Fuxianhuia protensa": { plan: "artio", o: { W: 0.3, thick: 0.04, ceph: { len: 0.13, outline: [[0, 0.45], [0.5, 0.85], [1, 0.9]], dome: 1 }, segs: 30, trunk: [[0, 0.55], [0.1, 1], [0.55, 0.95], [0.6, 0.38], [1, 0.25]], pleura: 0.08, sweep: 0.8, tail: { type: "fan", len: 0.08 }, eyes: { type: "stalk", out: 0.4, up: 1.2, r: 0.03, z: 0.0 }, ant: 0.18, antN: 6, legs: 17, legLen: 0.08, exopod: true } },
  "Chengjiangocaris longiformis": { plan: "artio", o: { W: 0.22, thick: 0.035, ceph: { len: 0.08, outline: [[0, 0.45], [0.5, 0.85], [1, 0.9]], dome: 1 }, segs: 40, trunk: [[0, 0.6], [0.08, 1], [0.6, 0.95], [0.66, 0.35], [1, 0.25]], pleura: 0.08, sweep: 0.8, tail: { type: "fan", len: 0.06 }, eyes: { type: "stalk", out: 0.4, up: 1.2, r: 0.025, z: 0.0 }, ant: 0.12, legs: 20, legLen: 0.07 } },
  // megacheirans ('great-appendage' arthropods)
  "Leanchoilia illecebrosa": { plan: "artio", o: { W: 0.3, thick: 0.05, ceph: { len: 0.16, outline: [[0, 0.3], [0.4, 0.85], [1, 1]], dome: 1.1 }, segs: 11, trunk: [[0, 1], [0.6, 0.85], [1, 0.4]], pleura: 0.35, sweep: 1.0, pleuraOut: 0.5, tail: { type: "spine", len: 0.16, r: 0.03, up: 0.1 }, great: { len: 0.55, type: "whip" }, legs: 11, legLen: 0.13, exopod: true } },
  "Alalcomenaeus cambricus": { plan: "artio", o: { W: 0.28, thick: 0.05, ceph: { len: 0.15, outline: [[0, 0.35], [0.4, 0.85], [1, 1]], dome: 1.1 }, segs: 11, trunk: [[0, 1], [0.6, 0.85], [1, 0.45]], pleura: 0.2, tail: { type: "spine", len: 0.12, r: 0.03, up: 0.1 }, great: { len: 0.25, type: "claw" }, eyes: { type: "stalk", out: 0.4, up: 1.4, r: 0.03, z: 0.0 }, legs: 11, legLen: 0.12, exopod: true } },
  "Haikoucaris ercaiensis": { plan: "artio", o: { W: 0.3, ceph: { len: 0.16, outline: [[0, 0.35], [0.4, 0.85], [1, 1]] }, segs: 11, pleura: 0.15, tail: { type: "spine", len: 0.12, r: 0.03 }, great: { len: 0.25, type: "claw" }, legs: 11, legLen: 0.12 } },
  "Kylinxia zhangi": { plan: "artio", o: { W: 0.22, ceph: { len: 0.14, outline: [[0, 0.4], [0.4, 0.85], [1, 1]] }, segs: 26, trunk: [[0, 1], [0.5, 0.9], [1, 0.4]], pleura: 0.05, tail: { type: "fan", len: 0.06 }, great: { len: 0.2, type: "claw" }, eyes: { type: "stalk", out: 0.45, up: 1.4, r: 0.025, z: 0.0 }, eye3: true, legs: 18, legLen: 0.1 } },
  // bivalved arthropods
  "Isoxys auritus": { plan: "artio", o: { W: 0.45, segs: 6, ceph: { len: 0.1 }, trunk: [[0, 0.3], [1, 0.2]], tail: { type: "furca", len: 0.1 }, shellV: { len: 0.8, h: 0.5, w: 0.48, spines: 0.25, head: false }, eyes: { type: "stalk", out: 0.55, up: 0.6, r: 0.06, z: -0.3 }, legs: 8, legLen: 0.18, stand: 0.0 } },
  "Isoxys volucris": { plan: "artio", o: { W: 0.45, segs: 6, ceph: { len: 0.1 }, trunk: [[0, 0.3], [1, 0.2]], tail: { type: "furca", len: 0.1 }, shellV: { len: 0.8, h: 0.5, w: 0.48, spines: 0.35, head: false }, eyes: { type: "stalk", out: 0.55, up: 0.6, r: 0.06, z: -0.3 }, legs: 8, legLen: 0.18, stand: 0.0 } },
  "Canadaspis laevigata": { plan: "artio", o: { W: 0.4, segs: 8, ceph: { len: 0.1 }, trunk: [[0, 0.5], [1, 0.3]], tail: { type: "furca", len: 0.12, spread: 0.2 }, shellV: { len: 0.55, h: 0.4, w: 0.45, head: false }, eyes: { type: "stalk", out: 0.3, up: 0.8, r: 0.03, z: -0.4 }, ant: 0.15, legs: 10, legLen: 0.16 } },
  "Tuzoia sinensis": { plan: "artio", o: { W: 0.5, segs: 4, ceph: { len: 0.1 }, trunk: [[0, 0.3], [1, 0.2]], tail: { type: "furca", len: 0.08 }, shellV: { len: 0.92, h: 0.55, w: 0.5, margin: 0.05, head: false }, eyes: { type: "stalk", out: 0.45, up: 0.5, r: 0.06, z: -0.4 }, legs: 6, legLen: 0.15, stand: 0 } },
  "Tuzoia australis": { plan: "artio", o: { W: 0.5, segs: 4, ceph: { len: 0.1 }, trunk: [[0, 0.3], [1, 0.2]], tail: { type: "furca", len: 0.08 }, shellV: { len: 0.92, h: 0.55, w: 0.5, margin: 0.05, head: false }, eyes: { type: "stalk", out: 0.45, up: 0.5, r: 0.06, z: -0.4 }, legs: 6, legLen: 0.15, stand: 0 } },
  "Chuandianella ovata": { plan: "artio", o: { W: 0.45, segs: 8, ceph: { len: 0.1 }, trunk: [[0, 0.35], [1, 0.2]], tail: { type: "furca", len: 0.12 }, shellV: { len: 0.6, h: 0.42, w: 0.45, head: false }, ant: 0.3, legs: 10, legLen: 0.14 } },
  "Pectocaris spatiosa": { plan: "artio", o: { W: 0.45, segs: 12, ceph: { len: 0.1 }, trunk: [[0, 0.35], [1, 0.2]], tail: { type: "furca", len: 0.12 }, shellV: { len: 0.6, h: 0.5, w: 0.48, head: false }, eyes: { type: "stalk", out: 0.4, up: 0.5, r: 0.04, z: -0.3 }, legs: 14, legLen: 0.22 } },
  "Synophalos xynos": { plan: "artio", o: { W: 0.4, segs: 8, ceph: { len: 0.1 }, trunk: [[0, 0.35], [1, 0.2]], tail: { type: "furca", len: 0.12 }, shellV: { len: 0.55, h: 0.4, w: 0.42, head: false }, legs: 6, legLen: 0.12 } },
  // radiodonts
  "Amplectobelua symbrachiata": { plan: "radio", o: { W: 0.34, headL: 0.2, flaps: 11, app: { segs: 15, len: 0.32, spine: 0.15, type: "grasp", thick: 1.2 }, fan: 0, furca: 0.35, eyes: { r: 0.035 } } },
  "Houcaris saron": { plan: "radio", o: { W: 0.32, headL: 0.2, flaps: 11, app: { segs: 14, len: 0.3, spine: 0.14, alt: true }, fan: 3, furca: 0.25, eyes: { r: 0.045 } } },
  "Lyrarapax unguispinus": { plan: "radio", o: { W: 0.36, headL: 0.18, flaps: 11, app: { segs: 12, len: 0.28, spine: 0.12, type: "grasp" }, fan: 1, furca: 0.3, eyes: { r: 0.04 } } },
  "Anomalocaris daleyae": { plan: "radio", o: { W: 0.3, headL: 0.18, flaps: 13, app: { segs: 14, len: 0.3, spine: 0.13, alt: true }, fan: 3, fanL: 0.08, eyes: { r: 0.04, out: 0.45 } } },
  "Cambroraster": { plan: "radio", o: { W: 0.5, headL: 0.5, flaps: 11, flapW: [[0, 0.5], [0.4, 0.8], [1, 0.4]], app: { segs: 12, len: 0.22, spine: 0.25, type: "rake" }, carapace: { H: [0.55, 0.7], P: [0.45, 0.35] }, fan: 1, eyes: { r: 0.03, out: 0.3, up: 1.0 } } },
  "Tamisiocaris borealis": { plan: "radio", o: { W: 0.34, headL: 0.25, flaps: 11, app: { segs: 18, len: 0.4, spine: 0.22, type: "rake" }, carapace: { H: [0.18, 0.2] }, fan: 2, eyes: { r: 0.03 } } },
  // lobopodians
  "Hallucigenia fortis": { plan: "lobo", o: { r: 0.055, legs: 7, legLen: 0.18, spines: [7, 0.32], spineFrom: 0, front: { n: 0 }, head: "small", eyes: true, arch: 0.04 } },
  "Microdictyon sinicum": { plan: "lobo", o: { r: 0.05, legs: 10, legLen: 0.12, plates: 0.08, eyes: false } },
  "Onychodictyon ferox": { plan: "lobo", o: { r: 0.06, legs: 11, legLen: 0.12, plates: 0.05, spines: [11, 0.06], legSpines: true } },
  "Luolishania longicruris": { plan: "lobo", o: { r: 0.06, legs: 16, legLen: 0.12, front: { n: 6, len: 0.3, setae: true }, legSpines: true } },
  "Paucipodia inermis": { plan: "lobo", o: { r: 0.05, legs: 9, legLen: 0.12, claws: true, rings: 40 } },
  "Cardiodictyon catenulum": { plan: "lobo", o: { r: 0.05, legs: 24, legLen: 0.08, plates: 0.035 } },
  "Diania cactiformis": { plan: "lobo", o: { r: 0.06, legs: 10, legLen: 0.2, legSpines: true, head: "small" } },
  "Jianshanopodia decora": { plan: "lobo", o: { r: 0.08, legs: 10, legLen: 0.12, front: { n: 1, len: 0.25, setae: true } } },
  "Megadictyon haikouensis": { plan: "lobo", o: { r: 0.08, legs: 10, legLen: 0.12, front: { n: 1, len: 0.22, setae: true } } },
  "Facivermis yunnanicus": { plan: "lobo", o: { r: 0.04, legs: 5, legLen: 0.12, front: { n: 5, len: 0.2, setae: true }, rings: 30 } },
  // vetulicolians
  "Vetulicola cuneata": { plan: "vetuli", o: { frontL: 0.55, H: 0.28, W: 0.2, plates: true, segs: 7, box: 0.5 } },
  "Didazoon haoae": { plan: "vetuli", o: { frontL: 0.5, H: 0.22, W: 0.16, segs: 7, box: 0.8 } },
  "Beidazoon venustum": { plan: "vetuli", o: { frontL: 0.55, H: 0.25, W: 0.18, plates: true, segs: 7 } },
  "Yuyuanozoon magnificissimi": { plan: "vetuli", o: { frontL: 0.6, H: 0.25, W: 0.18, plates: true, segs: 7 } },
  // the scaly molluscs
  "Wiwaxia papilio": { plan: "scaly", o: { W: 0.55, rows: 8, per: 10, scale: 0.12, spines: 6, spineL: 0.35 } },
  "Orthrozanclus elongata": { plan: "scaly", o: { W: 0.45, rows: 6, per: 12, scale: 0.08, spines: 14, spineL: 0.4 } },
  "Halkieria evangelista": { plan: "scaly", o: { W: 0.28, rows: 8, per: 18, scale: 0.05, shells: true } },
  // worms
  "Cricocosmia jinningensis": { plan: "wormR", o: { r: 0.035, rings: 60, curl: 1.0, proboscis: true, tailHooks: true } },
  "Maotianshania cylindrica": { plan: "wormR", o: { r: 0.025, rings: 70, curl: 1.4 } },
  "Mafangscolex sinensis": { plan: "wormR", o: { r: 0.035, rings: 60, curl: 1.2, proboscis: true } },
  "Sicyophorus": { plan: "wormR", o: { r: 0.09, rings: 24, curl: 0.4, proboscis: true } },
  "Tabelliscolex hexagonus": { plan: "wormR", o: { r: 0.04, rings: 50, curl: 1.0, proboscis: true } },
  "Corynetis brevis": { plan: "wormR", o: { r: 0.08, rings: 20, curl: 0.4, proboscis: true } },
  "Xiaoheiqingella peculiaris": { plan: "wormR", o: { r: 0.06, rings: 30, curl: 0.5, proboscis: true } },
};
// the earliest vertebrates and their relatives, drawn by the fish builder (it bends with a swimming wave): no paired fins, a dorsal fin fold
const CHORD = (L, H, more) => ({ plan: "fish3", o: { L, H, W: H * 0.45, head: 0.18, tail: "round", tailF: 0.12, tailH: H * 0.6, d1: [0.28, 0.5, H * 0.35, "long"], anal: [0.62, 0.25, H * 0.25, "long"], eye: 0.03, mouth: 0.5, scales: false, ...more } });
Object.assign(REC, {
  "Haikouichthys ercaicunensis": CHORD(0.028, 0.16),
  "Myllokunmingia fengjiaoa": CHORD(0.028, 0.18, { d1: [0.2, 0.55, 0.06, "long"] }),
  "Zhongjianichthys rostratus": CHORD(0.025, 0.12, { snout: 0.08 }),
  "Haikouella lanceolata": CHORD(0.03, 0.16, { d1: [0.15, 0.6, 0.05, "long"], anal: undefined, eye: 0.02 }),
  "Yunnanozoon lividum": CHORD(0.035, 0.16, { d1: [0.15, 0.6, 0.05, "long"], anal: undefined, eye: 0.02 }),
  "Cathaymyrus diadexus": CHORD(0.022, 0.1, { d1: undefined, anal: undefined, eye: 0.0 }) });
// the measured proportions from the reconstruction research (morph_specs.json, converted: outlines, segment and leg counts, eyes, appendages, tails)
const REC_SPEC = {"Amplectobelua symbrachiata": {"plan": "radio","o": {"L": 0.35,"W": 0.5625,"headL": 0.12,"app": {"len": 0.2,"segs": 15,"type": "grasp","alt": true},"flaps": 14,"furca": 0.4,"fan": 2,"eyes": {"r": 0.024}}},"Houcaris saron": {"plan": "radio","o": {"L": 0.25,"W": 0.44999999999999996,"headL": 0.12,"app": {"len": 0.45,"segs": 16,"type": "rake","alt": true},"fan": 0,"eyes": {"r": 0.03}}},"Lyrarapax unguispinus": {"plan": "radio","o": {"L": 0.08,"W": 0.6000000000000001,"headL": 0.1,"app": {"len": 0.25,"segs": 12,"type": "grasp","alt": true},"flaps": 13,"furca": 0.5,"fan": 2,"eyes": {"r": 0.036}}},"Ramskoeldia platyacantha": {"plan": "radio","o": {"L": 0.5,"W": 0.7124999999999999,"headL": 0.12,"app": {"len": 0.25,"segs": 16,"type": "grasp","alt": true},"furca": 0.4,"fan": 2,"eyes": {"r": 0.024}}},"Innovatiocaris maotianshanensis": {"plan": "radio","o": {"L": 0.09,"W": 0.3675,"headL": 0.12,"app": {"len": 0.29,"segs": 11},"flaps": 16,"furca": 0.55,"fan": 2,"eyes": {"r": 0.03}}},"Cambroraster": {"plan": "radio","o": {"L": 0.2,"W": 0.46499999999999997,"headL": 0.74,"app": {"len": 0.2,"segs": 10,"type": "rake","alt": true},"flaps": 11,"fan": 2,"eyes": {"r": 0.024}}},"Anomalocaris daleyae": {"plan": "radio","o": {"L": 0.45,"W": 0.41250000000000003,"headL": 0.12,"app": {"len": 0.4,"segs": 14,"alt": true},"flaps": 16,"fan": 2,"eyes": {"r": 0.048}}},"Echidnacaris briggsi": {"plan": "radio","o": {"L": 0.4,"W": 0.44999999999999996,"headL": 0.12,"app": {"len": 0.42,"segs": 13},"fan": 2,"eyes": {"r": 0.054}}},"Tamisiocaris borealis": {"plan": "radio","o": {"L": 0.3,"W": 0.44999999999999996,"headL": 0.12,"app": {"len": 0.5,"segs": 19,"type": "rake"},"fan": 2,"eyes": {"r": 0.03}}},"Eoredlichia intermedia": {"plan": "artio","o": {"L": 0.045,"W": 0.64,"ceph": {"len": 0.31,"outline": [[0.0,0.08],[0.097,0.406],[0.194,0.594],[0.355,0.812],[0.548,0.969],[0.839,1.0],[1,0.812]],"genal": 0.45,"genalOut": 0.173},"trunk": [[0.215,0.844],[0.477,0.75],[0.723,0.562],[0.892,0.375],[1.0,0.156]],"segs": 15,"tail": {"type": "pygidium","len": 0.04,"w": 0.3},"eyes": {"r": 0.015,"type": "crescent","x": 0.531,"z": 0.548},"ant": 0.33,"legLen": 0.12}},"Redlichia rex": {"plan": "artio","o": {"L": 0.18,"W": 0.64,"ceph": {"len": 0.33,"outline": [[0.0,0.08],[0.091,0.438],[0.242,0.719],[0.455,0.906],[0.758,1.0],[0.97,1.0]],"genal": 0.45,"genalOut": 0.14},"trunk": [[0.016,0.875],[0.188,0.875],[0.422,0.812],[0.656,0.656],[0.844,0.438],[0.969,0.219]],"segs": 16,"tail": {"type": "pygidium","len": 0.03,"w": 0.3},"eyes": {"r": 0.015,"type": "crescent","x": 0.438,"z": 0.545},"ant": 0.35,"legLen": 0.12}},"Naraoia spinosa": {"plan": "artio","o": {"L": 0.03,"W": 0.56,"ceph": {"len": 0.43,"outline": [[0.0,0.08],[0.07,0.464],[0.163,0.643],[0.349,0.857],[0.628,0.964],[0.884,0.929]],"genal": 0.03,"genalOut": 0.109},"segs": 15,"tail": {"type": "shield","len": 0.57,"w": 0.95},"eyes": null,"ant": 0.4,"legs": 19,"legLen": 0.14}},"Misszhouia longicaudata": {"plan": "artio","o": {"L": 0.035,"W": 0.49,"ceph": {"len": 0.29,"outline": [[0.0,0.08],[0.052,0.51],[0.207,0.796],[0.448,0.98],[0.69,1.004],[0.931,0.939],[1,0.816]]},"segs": 20,"tail": {"type": "shield","len": 0.72,"w": 0.95},"eyes": null,"ant": 0.5,"legs": 24,"legLen": 0.12}},"Saperion glumaceum": {"plan": "artio","o": {"L": 0.1,"W": 0.48,"ceph": {"len": 0.2,"outline": [[0.0,0.333],[0.15,0.625],[0.4,0.833],[0.75,0.938]]},"trunk": [[0.062,1.0],[0.25,1.0],[0.438,0.979],[0.625,0.875],[0.75,0.75],[0.875,0.542],[0.95,0.333],[1.0,0.05]],"segs": 19,"eyes": {"r": 0.015,"type": "ventral","x": 0.25,"z": 0.2},"ant": 0.3,"legs": 24,"legLen": 0.1}},"Kuamaia lata": {"plan": "artio","o": {"L": 0.055,"W": 0.68,"ceph": {"len": 0.22,"outline": [[0.0,0.206],[0.136,0.441],[0.364,0.676],[0.636,0.853],[0.955,0.971]]},"trunk": [[0.17,1.0],[0.489,0.988],[0.809,0.912],[1.0,0.853]],"segs": 7,"tail": {"type": "pygidium","len": 0.31,"w": 0.3},"eyes": {"r": 0.03,"type": "stalk","out": 0.412,"up": 1.2,"z": 0.02},"ant": 0.55,"legs": 14,"legLen": 0.13}},"Acanthomeridion serratum": {"plan": "artio","o": {"L": 0.045,"W": 0.72,"ceph": {"len": 0.25,"outline": [[0.0,0.222],[0.12,0.472],[0.28,0.694],[0.64,0.833],[0.88,0.75]],"genal": 0.06,"genalOut": 0.52},"trunk": [[0.013,0.889],[0.133,1.0],[0.267,1.028],[0.4,0.972],[0.533,0.861],[0.667,0.722],[0.8,0.556],[0.907,0.333],[1.0,0.139]],"segs": 11,"tail": {"type": "spine","len": 0.17},"eyes": {"r": 0.0275,"type": "stalk","out": 0.694,"up": 1.2,"z": 0.02},"ant": 0.85,"legs": 15,"legLen": 0.14}},"Retifacies abnormalis": {"plan": "artio","o": {"L": 0.06,"W": 0.6,"ceph": {"len": 0.13,"outline": [[0.0,0.4],[0.231,0.733],[0.615,0.9]],"genal": 0.03,"genalOut": 0.173},"trunk": [[0.033,0.967],[0.283,1.0],[0.533,1.0],[0.783,0.967]],"segs": 10,"tail": {"type": "pygidium","len": 0.27,"w": 0.3},"eyes": null,"ant": 0.3,"legs": 20,"legLen": 0.12}},"Xandarella spectaculum": {"plan": "artio","o": {"L": 0.05,"W": 0.47,"ceph": {"len": 0.4,"outline": [[0.0,0.08],[0.032,0.383],[0.132,0.711],[0.325,0.906],[0.6,0.979],[0.875,0.949]]},"trunk": [[0.025,0.872],[0.2,0.957],[0.525,0.936],[0.8,0.796],[1.0,0.596]],"segs": 10,"tail": {"type": "pygidium","len": 0.2,"w": 0.3},"eyes": {"r": 0.02,"type": "stalk","out": 0.617,"up": 1.2,"z": 0.02},"ant": 0.35,"legs": 24,"legLen": 0.12}},"Cindarella eucalla": {"plan": "artio","o": {"L": 0.07,"W": 0.48,"ceph": {"len": 0.4,"outline": [[0.0,0.208],[0.05,0.5],[0.15,0.792],[0.3,0.958],[0.5,1.0],[0.75,1.0],[0.95,0.958]]},"trunk": [[0.036,0.833],[0.182,0.833],[0.364,0.75],[0.545,0.625],[0.727,0.458],[0.909,0.292]],"segs": 28,"tail": {"type": "pygidium","len": 0.05,"w": 0.3},"eyes": {"r": 0.025,"type": "stalk","out": 0.9,"up": 1.2,"z": 0.02},"ant": 0.6,"legs": 24,"legLen": 0.1}},"Sidneyia sinica": {"plan": "artio","o": {"L": 0.047,"W": 0.44,"ceph": {"len": 0.15,"outline": [[0.0,0.08],[0.133,0.432],[0.4,0.682],[0.667,0.818],[1,0.909]]},"trunk": [[0.094,0.955],[0.294,1.0],[0.447,0.982],[0.541,0.886],[0.588,0.818],[0.647,0.636],[0.694,0.386],[0.741,0.286],[0.835,0.191],[0.941,0.241],[1.0,0.264]],"segs": 12,"tail": {"type": "fan","len": 0.14},"eyes": {"r": 0.015,"type": "stalk","out": 0.727,"up": 1.2,"z": 0.02},"ant": 0.4,"legs": 12,"legLen": 0.14}},"Arthroaspis bergstroemi": {"plan": "artio","o": {"L": 0.15,"W": 0.56,"ceph": {"len": 0.21,"outline": [[0.0,0.08],[0.143,0.5],[0.381,0.75],[0.667,0.893],[1,0.964]]},"trunk": [[0.269,1.0],[0.558,1.0],[0.788,0.964],[0.981,0.893]],"segs": 14,"tail": {"type": "pygidium","len": 0.27,"w": 0.3},"eyes": null,"ant": 0.2,"legLen": 0.12}},"Kunmingella douvillei": {"plan": "artio","o": {"L": 0.0055,"W": 0.36,"ceph": {"len": 0.25,"outline": [[0.0,0.278],[0.2,0.611],[0.6,0.833]]},"trunk": [[0.067,0.944],[0.333,1.0],[0.533,0.944],[0.707,0.778],[0.84,0.444],[0.88,0.222],[0.933,0.167],[1.0,0.111]],"segs": 10,"eyes": {"r": 0.025,"type": "stalk","out": 0.611,"up": 1.2,"z": 0.02},"ant": 0.45,"legs": 10,"legLen": 0.3}},"Fuxianhuia protensa": {"plan": "artio","o": {"L": 0.06,"W": 0.37,"ceph": {"len": 0.14,"outline": [[0.0,0.162],[0.214,0.324],[0.429,0.649],[0.714,0.811]]},"trunk": [[0.023,0.892],[0.093,0.973],[0.186,1.0],[0.279,0.919],[0.36,0.784],[0.442,0.595],[0.512,0.378],[0.558,0.27],[0.709,0.243],[0.86,0.189],[0.93,0.135],[0.965,0.243],[1.0,0.162]],"segs": 30,"tail": {"type": "fan","len": 0.06},"eyes": {"r": 0.015,"type": "stalk","out": 0.405,"up": 1.2,"z": 0.02},"ant": 0.2,"legs": 24,"legLen": 0.14}},"Chengjiangocaris longiformis": {"plan": "artio","o": {"L": 0.08,"W": 0.2,"ceph": {"len": 0.1,"outline": [[0.0,0.3],[0.2,0.6],[0.5,0.9],[0.9,1.0]]},"trunk": [[0.022,0.95],[0.111,1.0],[0.222,0.98],[0.333,0.93],[0.444,0.85],[0.556,0.75],[0.667,0.63],[0.778,0.5],[0.889,0.35],[0.956,0.2],[1.0,0.12]],"segs": 26,"tail": {"type": "fan","len": 0.05},"eyes": {"r": 0.009,"type": "stalk","out": 0.55,"up": 1.2,"z": 0.02},"ant": 0.15,"legs": 24,"legLen": 0.12}},"Leanchoilia illecebrosa": {"plan": "artio","o": {"L": 0.04,"W": 0.3,"ceph": {"len": 0.21,"outline": [[0.0,0.08],[0.238,0.467],[0.476,0.633],[0.714,0.827],[1,0.907]]},"trunk": [[0.114,0.967],[0.241,1.007],[0.304,0.933],[0.367,0.907],[0.494,0.773],[0.62,0.6],[0.734,0.433],[0.747,0.3],[0.873,0.3],[0.937,0.267],[0.987,0.133],[1.0,0.05]],"segs": 11,"tail": {"type": "spine","len": 0.21},"eyes": {"r": 0.01,"type": "ventral","x": 0.333,"z": 0.286},"legs": 13,"legLen": 0.12}},"Alalcomenaeus cambricus": {"plan": "artio","o": {"L": 0.05,"W": 0.22,"ceph": {"len": 0.25,"outline": [[0.0,0.182],[0.2,0.545],[0.48,0.818],[0.8,0.955],[1,1.0]]},"trunk": [[0.133,1.0],[0.267,0.955],[0.4,0.864],[0.533,0.727],[0.627,0.591],[0.72,0.409],[0.76,0.455],[0.84,0.545],[0.933,0.5],[1.0,0.273]],"segs": 11,"tail": {"type": "spine","len": 0.2},"eyes": {"r": 0.015,"type": "stalk","out": 0.545,"up": 1.2,"z": 0.02},"legs": 13,"legLen": 0.14}},"Kylinxia zhangi": {"plan": "radio","o": {"L": 0.05,"W": 0.18,"headL": 0.13,"app": {"len": 0.22,"segs": 16},"flaps": 26,"fan": 2,"eyes": {"r": 0.03}}},"Kiisortoqia soperi": {"plan": "artio","o": {"L": 0.04,"W": 0.5,"ceph": {"len": 0.2,"outline": [[0.0,0.28],[0.25,0.56],[0.6,0.68],[1,0.72]]},"trunk": [[0.125,0.76],[0.25,0.76],[0.375,0.7],[0.5,0.62],[0.625,0.52],[0.75,0.4],[0.875,0.26],[0.95,0.16],[1.0,0.05]],"segs": 16,"eyes": null,"ant": 0.6,"legs": 19,"legLen": 0.12}},"Isoxys auritus": {"plan": "artio","o": {"L": 0.03,"W": 0.26,"ceph": {"len": 0.25,"outline": [[0.0,0.231],[0.6,0.769]]},"trunk": [[0.2,1.0],[0.467,1.0],[0.8,0.692],[0.933,0.308],[1.0,0.231]],"segs": 11,"tail": {"type": "spine","len": 0.06},"eyes": {"r": 0.05,"type": "stalk","out": 0.692,"up": 1.2,"z": 0.02},"legs": 11,"legLen": 0.3}},"Canadaspis laevigata": {"plan": "artio","o": {"L": 0.04,"W": 0.5,"ceph": {"len": 0.25,"outline": [[0.0,0.2],[0.4,0.688],[0.8,0.856]]},"trunk": [[0.067,0.96],[0.267,1.0],[0.467,0.972],[0.6,0.8],[0.653,0.352],[0.733,0.34],[0.867,0.312],[0.947,0.272],[1.0,0.24]],"segs": 19,"tail": {"type": "furca","len": 0.08},"eyes": {"r": 0.01,"type": "stalk","out": 0.16,"up": 1.2,"z": 0.02},"ant": 0.18,"legs": 10,"legLen": 0.2}},"Tuzoia sinensis": {"plan": "artio","o": {"L": 0.07,"W": 0.66,"ceph": {"len": 0.25,"outline": [[0.0,0.152],[0.2,0.455],[0.48,0.727],[1,0.909]]},"trunk": [[0.2,0.939],[0.4,0.939],[0.6,0.879],[0.733,0.758],[0.8,0.545],[0.813,0.545],[0.867,0.606],[1.0,0.606]],"segs": 12,"tail": {"type": "fan","len": 0.18},"eyes": {"r": 0.0275,"type": "stalk","out": 0.242,"up": 1.2,"z": 0.02},"ant": 0.12,"legs": 12,"legLen": 0.2}},"Tuzoia australis": {"plan": "artio","o": {"L": 0.09,"W": 0.66,"ceph": {"len": 0.25,"outline": [[0.0,0.152],[0.2,0.455],[0.48,0.727],[1,0.909]]},"trunk": [[0.2,0.939],[0.4,0.939],[0.6,0.879],[0.733,0.758],[0.8,0.545],[0.813,0.545],[0.867,0.606],[1.0,0.606]],"segs": 12,"tail": {"type": "fan","len": 0.18},"eyes": {"r": 0.03,"type": "stalk","out": 0.242,"up": 1.2,"z": 0.02},"ant": 0.12,"legs": 12,"legLen": 0.2}},"Hallucigenia fortis": {"plan": "lobo","o": {"L": 0.015,"r": 0.022000000000000002,"legs": 8,"legLen": 0.18,"spines": [7,0.11857142857142856]}},"Microdictyon sinicum": {"plan": "lobo","o": {"L": 0.045,"r": 0.023200000000000002,"legs": 10,"legLen": 0.15,"plates": 0.035}},"Onychodictyon ferox": {"plan": "lobo","o": {"L": 0.055,"r": 0.028000000000000004,"legs": 12,"legLen": 0.11,"plates": 0.035}},"Luolishania longicruris": {"plan": "lobo","o": {"L": 0.011,"r": 0.018,"legs": 14}},"Paucipodia inermis": {"plan": "lobo","o": {"L": 0.08,"r": 0.016,"legs": 9,"legLen": 0.112}},"Jianshanopodia decora": {"plan": "lobo","o": {"L": 0.22,"r": 0.12,"legs": 12,"legLen": 0.11875000000000001}},"Kerygmachela kierkegaardi": {"plan": "lobo","o": {"L": 0.045,"r": 0.12}},"Pambdelurion whittingtoni": {"plan": "lobo","o": {"L": 0.25,"r": 0.12,"legs": 11,"legLen": 0.09}}};
for (const [k, v] of Object.entries(REC_SPEC)) { const b = REC[k]; REC[k] = { plan: b?.plan === "fish3" ? "fish3" : v.plan, o: { ...(b?.o ?? {}), ...v.o, ...(b?.o?.shellV ? { shellV: b.o.shellV } : {}), ...(b?.o?.great ? { great: b.o.great } : {}), ...(b?.o?.segs === 0 ? { segs: 0 } : {}) } }; }   // (a nektaspid's trunk segments are fused into one shield)
for (const sp of FAUNA) { const r = REC[sp.genus]; if (!r) continue; const L = sp.o.L; sp.plan = r.plan; sp.o = { ...r.o }; if (sp.o.L === undefined) sp.o.L = L; if (r.plan === "fish3") sp.col2 = sp.col2 ?? 0xd8dcd4; }

// the land's environments in the Cambrian's own words
Object.assign(BIOMES, {
  tidal: ["Tidal flats", "Mud and sand flooded and drained twice a day. Microbial mats (cyanobacteria and other microbes) bind the surface into wrinkled skins and build small domes and mounds: microbial reefs and stromatolites were still common in the Cambrian. Animals had not yet come onto the flats; the first tracks appear about 20 million years later."],
  plain: ["Gravel and sand plain", "Bare, rolling ground of rock fragments and sand. With no roots there is no real soil, only rubble broken by heat, frost and water, and patches of dark microbial crust where moisture lingers."],
  desert: ["Dry sand sea", "The dry interior: red-brown sand piled by the wind into big dunes, and stony flats between. Bare land everywhere made the Cambrian far dustier than today, hazing the sky."],
  humid: ["Humid lowland", "Where rain falls often, much of the ground is dark with biological soil crusts and microbial mats, and water stands in hollows. It is the nearest thing to green on land: no plants, only microbes, and perhaps some algae."],
  river: ["Braided river plain", "With no plants to hold its banks, a river spreads into a wide sheet of shifting channels and gravel and sand bars, flooding across the plain after storms and carrying mud out to the delta, where the Chengjiang animals lived and were buried."],
  upland: ["Bare bedrock uplands", "Bare rock, weathering in place: no soil, no plants, only lichen-free stone (lichens are not known until the Devonian) and scattered rubble."],
  shoal: ["Sandy shallows", "Warm shallow water over rippled sand: the outer delta, stirred by waves."],
  delta: ["The muddy delta front", "Soft grey mud under murky water, fed by river floods: the home of the Chengjiang animals. Floods and storms sometimes buried them alive, which is why they are preserved so well."],
  deep: ["The oxygen-poor deep", "Below about 50 m the outer shelf held an oxygen-poor water mass. Little or nothing lived here."] });
// groups the engine expects (the field guide's colours: life in green, finds in gold, chordates in cyan, the rest amber)
const PT = "Plants", FD = "Things you come upon", LA = "Land animals", MB = "Microbes and algae";
Object.assign(GROUPS, {
  [MB]: { formal: "cyanobacteria and other microbes (not plants)", kin: "Living relatives: microbial mats still grow on tidal flats, in salt marshes and hot springs, and stromatolites still form at Shark Bay, Australia.", col: "Colour from living mats: dark olive-green to black." },
  [FD]: { formal: "the remains and traces of life: what you stumble on", kin: "", col: "" },
  [PT]: { formal: "land plants (none yet: the first are about 470 million years ago)", kin: "", col: "" },
  [LA]: { formal: "land animals (none yet)", kin: "", col: "" } });
// what grows on land, and what you come upon: no plants anywhere (the first land plants are ~470 Ma), only microbial crusts and mats
const FLORA = [
  { genus: "Microbial mats", phylum: MB, yOff: 0.005, band: [0.15, 1.5], hint: "a dark, slimy skin on the upper flats", plan: "mat", variants: 3, o: { H: 0.02, R: 1.4 }, col: 0x2e3a24, col2: 0x22301c, habit: "sessile", dens: 3, cap: 3000, wet: true,
    biomes: { tidal: 1, humid: 0.6 }, at: { chengjiang: 1, sirius: 1, reef: 1, emubay: 1, flinders: 1 }, text: "Mats of cyanobacteria and other microbes binding the mud of the upper flats into a tough, wrinkled skin that curls and cracks as it dries between tides. On Cambrian shores, before grazing animals came onto the flats, mats like these were everywhere; their wrinkle marks are common in tidal-flat rocks of the time." },
  { genus: "Microbial soil crust", phylum: MB, yOff: 0.003, hint: "a dark crust on damp ground", plan: "mat", variants: 3, o: { H: 0.01, R: 1.0, c1: 0x3a342c, c2: 0x2a2620 }, col: 0x34302a, col2: 0x262420, habit: "sessile", dens: 2.5, cap: 3000,
    biomes: { humid: 1, river: 0.5, plain: 0.25 }, at: { chengjiang: 1, sirius: 1, reef: 1, emubay: 1, flinders: 1 }, text: "A thin, dark crust of cyanobacteria and other microbes where the ground stays damp: the only life on land. Crusts like it still grow in deserts today. Whether they were as widespread in the Cambrian as they are now is not known: they leave few traces." },
  { genus: "The drift line", phylum: FD, hint: "shells and moults washed up", plan: "shellwrack", o: { H: 0.25 }, col: 0x7a6a52, col2: 0x5a4c3a, habit: "sessile", wet: true, band: [0.85, 1.5], yOff: 0, dens: 0.3, cap: 600,
    biomes: { tidal: 1 }, at: { chengjiang: 1, sirius: 1, reef: 1, emubay: 1, flinders: 1 }, text: "At the top of the shore the tide leaves a line of what it carried in: empty brachiopod shells, the cast-off moults of trilobites and the little two-shelled bradoriids, hyolith cones, tangles of algae. In the Cambrian the drift line held no plant debris at all: there were no plants." } ];
FAUNA.forEach((s, k) => s.k = s.k ?? k * 7.3);

// ---------- the places you can visit, all at (or very near) the same moment, about 518 million years ago ----------
// Each has its own coast (a different stretch of the generated world), water, seafloor and animals. SITES entries set: where it is,
// its age, the water (colour, murk, temperature), the seafloor, stromatolites and reefs, and which animals live there (sp.at).
let DENS_X = 2;                                   // living seafloors were probably busier than fossil counts suggest: densities doubled
const SITES = {
  chengjiang: { name: "Chengjiang delta, South China", where: "Yunnan, China · then the South China microcontinent, in the tropics", age: "about 518 Ma (518.03 ± 0.69, a maximum age)",
    g: { ox: 0, oz: 0, wetBias: 0.05, carbonate: false, deep: 1, mud: [0.42, 0.40, 0.33], sand: [0.66, 0.60, 0.47], stroma: false, reef: false },
    water: [0.16, 0.30, 0.28], murk: 0.12, seaT: 30, traces: 1, tubes: 1, sky: [[0.42, 0.58, 0.80], [0.87, 0.85, 0.81]],
    arrival: ENV.arrival, deepNote: ENV.deepNote } };
let SITE_KEY = "chengjiang", SITE = SITES.chengjiang;
for (const sp of FAUNA) if (!sp.at) sp.at = { chengjiang: { dens: sp.dens } };
const BIOMES0 = JSON.parse(JSON.stringify(BIOMES));
Object.assign(SITES, {
  sirius: { name: "Sirius Passet, North Greenland", where: "Peary Land, Greenland · then the northern edge of Laurentia, ~15°S", age: "~515-518 Ma (indistinguishable in age from Chengjiang)",
    g: { ox: 300, oz: 40, wetBias: -0.08, carbonate: true, deep: 4, mud: [0.16, 0.16, 0.15], sand: [0.80, 0.78, 0.70], stroma: false, reef: false },
    water: [0.07, 0.13, 0.17], murk: 0.07, seaT: 26, traces: 0.8, tubes: 0.4, sky: [[0.42, 0.58, 0.80], [0.87, 0.85, 0.81]],
    zones: { shoal: ["The platform edge", "White carbonate sand at the edge of a drowned limestone platform; beyond it the sea floor falls away down the slope."], delta: ["The upper slope", "The seafloor slopes into deeper, dimmer water."], deep: ["The dark slope", "Black, finely layered mud below storm wave base, filmed with microbial mats; the water at the bottom was low in oxygen, like a modern oxygen-minimum zone, yet never fully without it. This is where the Sirius Passet animals lived and were buried by mud flows sliding off the platform."] },
    deepNote: "You are on the dark slope where the Sirius Passet animals lived: the bottom water here was low in oxygen, but not empty of it. Predators and swimmers dominate.",
    arrival: "You arrive on a white limestone shore at the edge of Laurentia, the core of what will become North America. Offshore the platform edge drops down a slope into dim, deep water with black muddy floors, low in oxygen. The animals here are mostly swimmers and predators: the 40 cm gilled lobopodian Pambdelurion, Kerygmachela, the plankton-sieving radiodont Tamisiocaris, giant arrow worms, the armoured slug Halkieria. Dive deep, beyond about 30 m, to find them." },
  reef: { name: "Archaeocyath reefs, Siberia", where: "Lena River, Yakutia, Russia · then the Siberian continent, in the tropics", age: "Atdabanian-Botoman reefs, ~521-514 Ma (bracketing 518 Ma)",
    g: { ox: 120, oz: -80, wetBias: -0.12, carbonate: true, deep: 0.6, mud: [0.72, 0.70, 0.60], sand: [0.88, 0.85, 0.75], stroma: true, reef: true },
    water: [0.10, 0.36, 0.46], murk: 0.035, seaT: 28, traces: 0.6, tubes: 0.4, sky: [[0.40, 0.58, 0.84], [0.86, 0.86, 0.84]],
    zones: { shoal: ["The reef shelf", "Clear, warm, shallow water over white lime sand, dotted with reef mounds 1-6 m across: the first animal reefs, built by archaeocyath sponges and calcified microbes."], delta: ["The reef shelf", "Clear, warm, shallow water over white lime sand, dotted with reef mounds 1-6 m across."], deep: ["Below the reefs", "Deeper, quieter water below storm wave base: only small sponges and cavity dwellers."], tidal: ["Carbonate tidal flats", "Lime-mud flats with stromatolites: knobbly domes and columns of layered microbial carbonate, the living mat dark green-brown on top."] },
    deepNote: "Below the reefs: deeper, quieter water where few reef builders live.",
    arrival: "You arrive on a white carbonate shore in Siberia. The water is clear, warm and turquoise, the first animal reefs scattered across the shallow shelf: knee- to head-high mounds of archaeocyath cups (reef-building sponges), dark bushy and clotted calcified microbes, spiny chancelloriids, trilobites and hyoliths. On the tidal flats stand stromatolites. Wade in and snorkel or dive: the reefs start a few metres down." },
  emubay: { name: "Emu Bay, Kangaroo Island, Australia", where: "Kangaroo Island, South Australia · then East Gondwana, in the tropics", age: "~512-514 Ma (a little younger: 4-6 million years after 518)",
    g: { ox: -200, oz: 60, wetBias: -0.18, carbonate: false, deep: 2.6, mud: [0.34, 0.33, 0.30], sand: [0.58, 0.52, 0.42], stroma: false, reef: false },
    water: [0.14, 0.24, 0.24], murk: 0.1, seaT: 27, traces: 0.7, tubes: 0.5, sky: [[0.42, 0.58, 0.82], [0.88, 0.85, 0.80]],
    zones: { delta: ["The fan delta", "Pebble fans pour off rising fault blocks straight into the sea, building a steep fan delta; below, soft, soupy prodelta mud."], deep: ["The prodelta muds", "Soft grey mud 50-100 m down, its bottom water swinging between oxygenated and oxygen-free. Small trilobites (Estaingia) carpet it; big predators swim above."] },
    deepNote: "The prodelta muds: the bottom water here sometimes lost its oxygen; the trilobite Estaingia coped with it.",
    arrival: "You arrive in a rift valley on the edge of Gondwana (today's Australia): steep slopes of pebbles and boulders fanning straight into the sea. Offshore the floor drops into soft mud where the trilobite Estaingia lived in huge numbers, and above it swam Anomalocaris with its 16,000-lens eyes, giant Redlichia trilobites crawling below. This site is a little younger (~513 Ma)." },
  flinders: { name: "Flinders Ranges tidal flats, Australia", where: "Flinders Ranges, South Australia · then East Gondwana, in the tropics", age: "Cambrian Stages 3-4 limestones (bracketing ~518 Ma)",
    g: { ox: 77, oz: 190, wetBias: -0.3, carbonate: true, deep: 0.5, mud: [0.78, 0.76, 0.66], sand: [0.90, 0.87, 0.76], stroma: true, reef: true },
    water: [0.12, 0.40, 0.46], murk: 0.03, seaT: 30, traces: 0.5, tubes: 0.3, sky: [[0.42, 0.58, 0.84], [0.88, 0.86, 0.82]],
    zones: { tidal: ["Stromatolite flats", "Broad carbonate tidal flats in a dry climate: stromatolite domes and columns (dark living mats over layered lime), mud cracks, ripples and salty pans. No animals lived in the stromatolites; they grew where animals were few."], shoal: ["Lagoons and sand shoals", "Warm, clear, shallow lagoons, some very salty, with rolled microbial balls (oncoids) on the sand."], delta: ["Patch reefs offshore", "A little deeper: patch reefs of archaeocyaths and calcified microbes."] },
    deepNote: "Deeper water off the platform.",
    arrival: "You arrive on wide, sun-baked carbonate tidal flats on the dry edge of Gondwana (today's South Australia). The flats are studded with stromatolites, dark living microbial mats over layered lime; trilobites swarm in the pools; offshore lie clear lagoons and small archaeocyath patch reefs." } });

// each place's own rocks, gravel, ground and sea colours (the engine's site settings; colours from the rocks of each formation and its setting)
Object.assign(SITES.chengjiang, { swell: 0.5, shallow: [0.19, 0.18, 0.11], deep: [0.05, 0.12, 0.12] });
Object.assign(SITES.chengjiang.g, { rocks: [[0.56, 0.54, 0.48], [0.42, 0.41, 0.38], [0.64, 0.57, 0.44], [0.50, 0.44, 0.38]], gravel: [0.57, 0.54, 0.47], bedrock: [0.52, 0.48, 0.42], sandLand: [0.70, 0.62, 0.48], dryLand: [0.62, 0.50, 0.40], soil: [0.58, 0.50, 0.40], wetMud: [0.30, 0.30, 0.25], stony: 0.8, outcrop: 0.8 });
Object.assign(SITES.sirius, { swell: 0.75, shallow: [0.10, 0.28, 0.29], deep: [0.02, 0.07, 0.13] });
Object.assign(SITES.sirius.g, { rocks: [[0.84, 0.82, 0.76], [0.64, 0.63, 0.60], [0.30, 0.30, 0.30]], gravel: [0.80, 0.78, 0.72], bedrock: [0.78, 0.76, 0.70], sandLand: [0.86, 0.84, 0.77], dryLand: [0.74, 0.72, 0.66], wetSand: [0.70, 0.68, 0.62], stony: 1.2, outcrop: 1.2, rocky: 0.3 });
Object.assign(SITES.reef, { swell: 0.4, shallow: [0.08, 0.33, 0.33], deep: [0.02, 0.10, 0.18] });
Object.assign(SITES.reef.g, { rocks: [[0.86, 0.83, 0.74], [0.72, 0.68, 0.60], [0.60, 0.56, 0.50]], gravel: [0.82, 0.79, 0.70], bedrock: [0.80, 0.76, 0.68], sandLand: [0.88, 0.85, 0.76], dryLand: [0.76, 0.70, 0.60], wetSand: [0.74, 0.72, 0.64], stony: 0.8, outcrop: 0.9 });
Object.assign(SITES.emubay, { swell: 0.6, shallow: [0.15, 0.20, 0.15], deep: [0.04, 0.10, 0.12] });
Object.assign(SITES.emubay.g, { rocks: [[0.52, 0.49, 0.44], [0.64, 0.56, 0.46], [0.36, 0.35, 0.34], [0.70, 0.66, 0.60]], gravel: [0.56, 0.52, 0.46], bedrock: [0.50, 0.46, 0.42], sandLand: [0.66, 0.58, 0.46], dryLand: [0.58, 0.48, 0.40], stony: 1.6, outcrop: 1.3, rocky: 0.2 });
Object.assign(SITES.flinders, { swell: 0.3, shallow: [0.10, 0.34, 0.32], deep: [0.03, 0.12, 0.18] });
Object.assign(SITES.flinders.g, { rocks: [[0.80, 0.76, 0.66], [0.62, 0.42, 0.34], [0.72, 0.68, 0.58]], gravel: [0.78, 0.72, 0.62], bedrock: [0.70, 0.60, 0.50], sandLand: [0.84, 0.78, 0.66], dryLand: [0.72, 0.56, 0.44], wetSand: [0.76, 0.72, 0.62], wetMud: [0.56, 0.52, 0.44], stony: 0.7, outcrop: 1 });

let applySite = function (key) { SITE_KEY = key; SITE = SITES[key]; SG.rocky = 0; SG.calcrete = 0; Object.assign(SG, SITE.g);
  ENV.siteLabel = SITE.name; ENV.seaT = SITE.seaT; ENV.murk = SITE.murk; ENV.skyUp = new THREE.Color(...SITE.sky[0]); ENV.skyHor = new THREE.Color(...SITE.sky[1]);
  for (const k in BIOMES0) BIOMES[k] = BIOMES0[k].slice(); Object.assign(BIOMES, SITE.zones || {}); ENV.deepNote = SITE.deepNote || ENV.deepNote; ENV.arrival = SITE.arrival; };
applySite("chengjiang"); START = findStart();


// ---------- the land's plants: forests and groves streamed in around you ----------
// Each plant kind (FLORA) has a size and a preference for the environments (biomes) and wetness; 24 m cells are filled from
// their seeds out to a few hundred metres, nearest first, so the same trees always stand in the same places.
const FCELL = 24, FRAD = IS_HEADSET ? 260 : 420, FLIFE = [];
const WOODM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
// Bark, drawn in the shader from each trunk's own shape (its geometry carries no texture coordinates): around the trunk by arc length,
// up it by height, so the pattern keeps its real size whatever the tree's. Finer than a pixel far off, it fades to the plain colour.
//  furrow: Archaeopteris (Callixylon) - its outer bark is hardly known (the trunks found have mostly lost it); large axes are described
//    as largely smooth with some lengthwise ridges (Gess and Berry 2024), so: shallow lengthwise ridges, broken across now and then
//  cushion: the tree lycopsids - diamond-shaped leaf bases up to ~13 mm wide and 11 mm tall in regular spirals round the stem, each
//    with its small leaf scar (Protolepidodendropsis: Berry and Marshall 2015)
//  rib: cladoxylopsids (lengthwise fibrous strands on the lower trunk: Stein et al. 2007) and the horsetail relatives' ribbed stems
const BARK_GLSL = `varying vec3 vBP;
float bH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float bN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(bH(i), bH(i + vec2(1, 0)), f.x), mix(bH(i + vec2(0, 1)), bH(i + vec2(1, 1)), f.x), f.y); }
uniform vec4 uBark;`;
function barkMat(kind, a, b, c, d) { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }); m.customProgramCacheKey = () => "bark-" + kind;
  m.onBeforeCompile = sh => { sh.uniforms.uBark = { value: new THREE.Vector4(a, b, c, d) };
    sh.vertexShader = "varying vec3 vBP;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vBP = position;");
    const pat = {
      furrow: `float u = atan(vBP.z, vBP.x) * max(length(vBP.xz), 0.02) / uBark.x, v = vBP.y / uBark.y;
        float w = u + (bN(vec2(u * 0.3, v * 0.5)) - 0.5) * 2.6 + (bN(vec2(u * 1.3, v * 2.5)) - 0.5) * 0.5, cell = floor(w), fx = abs(fract(w) - 0.5) * 2.0;
        float groove = smoothstep(0.62 + 0.25 * bH(vec2(cell, 7.0)), 0.97, fx), brk = smoothstep(0.86, 0.97, abs(fract(v * 0.8 + bH(vec2(cell, 3.0))) - 0.5) * 2.0) * (1.0 - groove);
        float aa = clamp(1.6 - 1.2 * fwidth(w), 0.0, 1.0);
        float k = mix(1.0, (1.0 - 0.3 * groove - 0.12 * brk) * (0.88 + 0.24 * bN(vec2(u * 3.0, v * 4.0))), aa * uBark.z);`,
      cushion: `float u = atan(vBP.z, vBP.x) * max(length(vBP.xz), 0.005) / uBark.x, v = vBP.y / uBark.y;
        vec2 p = vec2(u + v, u - v) * 0.5; vec2 f = fract(p) - 0.5; float e = 2.0 * max(abs(f.x), abs(f.y));
        float edge = smoothstep(0.76, 0.97, e), scar = 1.0 - smoothstep(0.07, 0.12, length(vec2((f.x + f.y) * 1.5, f.x - f.y - 0.16)));
        float aa = clamp(1.6 - 1.4 * fwidth(u), 0.0, 1.0);
        float k = mix(1.0, (1.08 - 0.55 * edge - 0.45 * scar) * (0.9 + 0.2 * bH(floor(p))), aa * uBark.z);`,
      rib: `float u = atan(vBP.z, vBP.x) * max(length(vBP.xz), 0.01) / uBark.x, v = vBP.y / uBark.y;
        float w = u + (bN(vec2(u * 0.2, v * 0.3)) - 0.5) * 0.8; float rib = abs(fract(w) - 0.5) * 2.0;
        float aa = clamp(1.6 - 1.4 * fwidth(w), 0.0, 1.0);
        float k = mix(1.0, (0.78 + 0.32 * (1.0 - rib)) * (0.9 + 0.2 * bN(vec2(u, v * 2.0))), aa * uBark.z);` }[kind];
    sh.fragmentShader = BARK_GLSL + "\n" + sh.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n { " + pat + "\n diffuseColor.rgb *= k; }"); };
  return m; }
// (furrows: ridge width ~ uBark.x m, broken every ~uBark.y m; cushions: uBark.x wide, uBark.y tall; ribs: uBark.x apart)
const BARKM = { archaeopteris: barkMat("furrow", 0.05, 0.4, 1, 0), lycopsid: barkMat("cushion", 0.0065, 0.0055, 1, 0), cladoxylopsid: barkMat("rib", 0.03, 0.5, 0.8, 0), sphenopsid: barkMat("rib", 0.02, 0.5, 0.7, 0) };
for (const fl of FLORA) { const nv = fl.variants ?? 1;
  for (let v = 0; v < nv; v++) { const b = BODY[fl.plan]({ ...fl.o, v }), cap = Math.ceil((fl.cap ?? 4000) / nv), im = new THREE.InstancedMesh(b.painted ? b.wood : paint(b.wood ?? b, fl), BARKM[fl.plan] ?? WOODM, cap);
    im.count = 0; im.frustumCulled = false; scene.add(im); let lf = null;
    if (b.leaf) { lf = new THREE.InstancedMesh(b.leaf, FOLM[b.kind], cap); lf.count = 0; lf.frustumCulled = false; scene.add(lf); }
    FLIFE.push({ fl, im, lf, share: 1 / nv }); } }
function floraAt(x, z) { const b = biomeAt(x, z); if (["shoal", "delta", "deep"].includes(b)) return null; return b; }
// A real forest is not a plantation. Where an old tree falls it opens a clearing, and young trees, ferns and shrubs crowd into the light;
// lycopsids take the wet hollows where Archaeopteris will not grow. canopyAt is 0 in a clearing, 1 under closed forest.
const canopyAt = (x, z) => sstepN(fbm(x / 110 + 17 + SG.ox, z / 110 - 5, 3), 0.3, 0.45);
const hollowAt = (x, z) => wetness(x, z) > 0.58 ? sstepN(fbm(x / 90 + 40, z / 90, 3), 0.5, 0.66) : 0;
const ROLE = { canopy: (can, hol) => can * (1 - 0.9 * hol), gap: (can, hol) => 0.35 + 2.2 * (1 - can), wet: (can, hol, riv = 0) => 1 + 4 * hol + 3 * riv };   // (wet-ground plants crowd the ponds' edges and the river banks)
let floraAt0 = null;
function refreshFlora() { const ci = Math.floor(P_.x / FCELL), cj = Math.floor(P_.z / FCELL), n = Math.ceil(FRAD / FCELL), cnt = FLIFE.map(() => 0), cells = [];
  for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) { const d = Math.hypot(i - ci, j - cj) * FCELL; if (d <= FRAD) cells.push([d, i, j]); }
  cells.sort((a, b) => a[0] - b[0]);
  const NEAR = IS_HEADSET ? 50 : 80;                                                   // small plants only near you (too small to see farther away)
  for (const [dc, i, j] of cells) { const x0 = i * FCELL, z0 = j * FCELL, b = floraAt(x0 + FCELL / 2, z0 + FCELL / 2); if (!b) continue;
    const patch = 0.4 + 1.2 * fbm(x0 / 220 + 13 + SG.ox, z0 / 220, 3), gap = sstepN(fbm(x0 / 60 + 4 + SG.ox, z0 / 60, 3), 0.35, 0.6);   // open ground is patchy: bare soil between
    const can = canopyAt(x0 + FCELL / 2, z0 + FCELL / 2), hol = hollowAt(x0 + FCELL / 2, z0 + FCELL / 2);
    const riv = landMask(x0 + FCELL / 2, z0 + FCELL / 2) > 0.005 ? sstepN(RIVER_W * 2.4 - washW(x0 + FCELL / 2, z0 + FCELL / 2), 0, RIVER_W) : 0;   // near a river's banks
    // each kind has its own random numbers in each cell, so where one stands never depends on whether another was drawn (small plants are
    // left out far from you; sharing one sequence, everything after them moved as you walked - trees, logs and finds jumped about)
    FLIFE.forEach((F, k) => { const fl = F.fl; if ((fl.o.H ?? 3) < 2 && dc > NEAR) return; const w = (fl.biomes[b] ?? 0) * (fl.at?.[SITE_KEY] ?? (fl.at ? 0 : 1)); if (!w) return;
      const r = seeded(i * 6151 + j * 9133 + 77 + k * 7919);
      let lam = F.share * fl.dens * w * patch * (fl.o.H < 2 && b !== "humid" ? gap : 1) * (fl.role ? ROLE[fl.role](can, hol, riv) : 1) * (fl.riverEdge ? 8 * riv : 1) * FCELL * FCELL / 100, m = Math.floor(lam) + (r() < lam % 1 ? 1 : 0);
      while (m-- > 0 && cnt[k] < F.im.instanceMatrix.count) { const x = x0 + r() * FCELL, z = z0 + r() * FCELL, h = baseH(x, z); if (h < ENV.tideAmp + 0.15 && !fl.wet) continue; if (h < freshLevel(x, z) + (fl.wet ? -0.35 : 0.1)) continue;   // not in the river or pond (marsh plants stand in its edge)   // land plants grow above high water (by the tide of the moment, they came and went with it)
        if (fl.band && (h < fl.band[0] || h > fl.band[1])) continue;                   // things that lie only at one level of the shore (the drift line)
        if (fl.riverEdge) { const ww2 = washW(x, z); if (ww2 < RIVER_W * 0.75 || ww2 > RIVER_W * 1.12) continue; }   // only at the river's edge, half in the water
        const [s0, s1, sp] = fl.size ?? [0.6, 1.3, 1], s = s0 + (s1 - s0) * Math.pow(r(), sp);   // sizes: most trees middling, a few big, giants rare
        O3.position.set(x, h + (fl.yOff ?? -0.05), z); O3.rotation.set((r() - 0.5) * 0.08, r() * 6.28, (r() - 0.5) * 0.08); O3.scale.setScalar(s); O3.updateMatrix(); F.im.setMatrixAt(cnt[k], O3.matrix); F.lf?.setMatrixAt(cnt[k], O3.matrix); cnt[k]++; } }); }
  FLIFE.forEach((F, k) => { F.im.count = cnt[k]; F.im.instanceMatrix.needsUpdate = true; if (F.lf) { F.lf.count = cnt[k]; F.lf.instanceMatrix.needsUpdate = true; } }); }

// ---------- placing and moving the animals ----------
// The seafloor is divided into 16 m cells; each cell's animals are fixed by its seed (species by depth and abundance), so the
// same animals are always in the same places. Only the cells around you are filled (in this murky water you can see ~10-20 m).
const LCELL = 16, LR = IS_HEADSET ? 30 : 40, LIFE = [];
const restOnBottom = g => { g.computeBoundingBox(); g.translate(0, -g.boundingBox.min.y, 0); return g; };   // resting on the bottom, not sunk into it
for (const sp of FAUNA) { const fish = sp.plan === "fish3", geo = fish ? paintFish(BODY.fish3(sp.o), sp) : paint(BODY[sp.plan]({ ...sp.o, _sp: sp }), sp);
  if (fish && sp.habit === "crawl") restOnBottom(geo);
  const mat = fish ? fishMaterial(sp) : sp.glass ? new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.4, roughness: 0.1, depthWrite: false })
    : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: sp.shimmer ? 0.25 : 0.7, metalness: sp.shimmer ? 0.55 : 0.0 }), cap = sp.cap ?? 40, im = new THREE.InstancedMesh(geo, mat, sp.capBig ?? cap);   // room for a gathering
  im.count = 0; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im); const L = { sp, im, cap, act: [] };
  // past a few metres a fish is drawn plainer - fewer facets, no teeth - so a sea full of them costs a fraction as much
  if (fish) { const gf = paintFish(BODY.fish3({ ...sp.o, lod: 1 }), sp); if (sp.habit === "crawl") restOnBottom(gf);
    L.far = new THREE.InstancedMesh(gf, mat, sp.capBig ?? cap); L.far.count = 0; L.far.frustumCulled = false; L.far.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(L.far);
    const pf = PICFISH[sp.genus]; if (pf && typeof PIC_DATA !== "undefined" && PIC_DATA[pf.pic]) { const img = new Image();
      img.onload = () => { try { const r = fishFromPicture(sp, pf, img); L.im.geometry = r.near; L.im.material = r.mat; L.far.geometry = r.far; L.far.material = r.mat; L.fromPicture = true; } catch (e) { console.error(e); } };
      img.src = PIC_DATA[pf.pic]; } }
  // the rest, when small on screen: a plain low shape of the same size and colours (a few metres off, a 3 cm animal is a dozen pixels)
  if (!fish && sp.habit !== "sessile") { geo.computeBoundingBox(); const bb = geo.boundingBox, c = bb.getCenter(V3()), e = bb.getSize(V3()).multiplyScalar(0.5);
    const pg = new THREE.IcosahedronGeometry(1, 1); pg.scale(Math.max(e.x, 1e-4), Math.max(e.y, 1e-4), Math.max(e.z, 1e-4)); pg.translate(c.x, c.y, c.z); pg.computeVertexNormals();
    L.far = new THREE.InstancedMesh(paint(pg, sp), mat, sp.capBig ?? cap); L.far.count = 0; L.far.frustumCulled = false; L.far.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(L.far); L.proxy = true; }
  if (sp.plan === "ctenophore") { L.comb = new THREE.InstancedMesh(BODY.combs(sp.o), new THREE.MeshBasicMaterial({ color: 0x88ffee, transparent: true, opacity: 0.8, toneMapped: false }), cap); L.comb.count = 0; L.comb.frustumCulled = false; scene.add(L.comb); }
  LIFE.push(L); }
function cellAnimals(ci, cj) { const r = seeded(ci * 92821 + cj * 68917 + 3), out = [], x0 = ci * LCELL, z0 = cj * LCELL;
  const hc = baseH(x0 + LCELL / 2, z0 + LCELL / 2), d = Math.max(-hc, freshLevel(x0 + LCELL / 2, z0 + LCELL / 2) - hc), onLand = d < 0.3;   // water animals in the water (sea, river, pond, pool); land animals on land
  const reef = SG.reef ? reefAt(x0 + LCELL / 2, z0 + LCELL / 2) : 0;
  for (const L of LIFE) { const sp = L.sp, at = sp.at?.[SITE_KEY]; if (!at || !!at.land !== onLand || (sp.maxH !== undefined && hc > sp.maxH)) continue;   // (some live only low on the shore) const [d0, d1] = at.depth ?? sp.depth; if (!onLand && (d < d0 || d > d1)) continue;
    // now and then a place where one kind gathers in numbers (a crowd of Bothriolepis, a nursery of young acanthodians): rare, so you stumble on them
    const gather = sp.agg && seeded(ci * 4409 + cj * 9601 + Math.round(sp.k * 10))() < 0.03;
    const lam = at.dens * DENS_X * LCELL * LCELL / 100 * (0.5 + fbm(x0 / 90 + sp.k, z0 / 90, 2)) * (at.reef === 1 ? reef : at.reef === -1 ? 1 - reef : 1) * (gather ? sp.agg : 1);   // patchy; reef builders only on the reefs
    let n = Math.floor(lam) + (r() < lam % 1 ? 1 : 0);
    // the schooling kinds come in shoals: a centre or two in the cell, each fish placed close round one (they were scattered evenly, alone)
    const sch = roleOf(sp) === "school", cs = sch ? Array.from({ length: 1 + Math.floor(n / 40) }, () => [x0 + 3 + r() * (LCELL - 6), z0 + 3 + r() * (LCELL - 6)]) : null;
    while (n-- > 0) { let x = x0 + r() * LCELL, z = z0 + r() * LCELL; if (sch) { const c = cs[Math.floor(r() * cs.length)], a2 = r() * 6.283, rr = Math.sqrt(r()) * 0.5; x = c[0] + Math.cos(a2) * rr; z = c[1] + Math.sin(a2) * rr; }
      out.push({ L, x, z, s: gather && sp.juv ? 0.3 + r() * 0.3 : 0.75 + r() * 0.5, ph: r() * 100, h: r() * 6.28, lift: sch ? 0.5 : r(), g: gather }); } }
  return out; }
const CELLS = new Map(); let lifeAt = null, ACTIVE = [];
function refreshLife() { const ci = Math.floor(P_.x / LCELL), cj = Math.floor(P_.z / LCELL), n = Math.ceil(LR / LCELL), keep = new Set(); ACTIVE = [];
  for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) { const k = i + "," + j; keep.add(k); if (!CELLS.has(k)) CELLS.set(k, cellAnimals(i, j)); }
  for (const k of CELLS.keys()) if (!keep.has(k)) CELLS.delete(k);
  for (const L of LIFE) L.act = [];
  const all = []; for (const k of keep) for (const a of CELLS.get(k)) { a.d = Math.hypot(a.x - P_.x, a.z - P_.z); if (a.d < LR && (a.L.sp.at[SITE_KEY].land || (a.floor ?? baseH(a.x, a.z)) < Math.max(SEA, a.fresh ?? (a.fresh = freshLevel(a.x, a.z))) - clampN((a.L.sp.o.L ?? 0.3) * 0.5, 0.08, 0.3))) all.push(a); }   // none stranded by a low tide
  all.sort((a, b) => a.d - b.d);
  // as many of a kind are drawn as usual, unless you are at one of its gatherings: then the crowd is drawn in full
  for (const L of LIFE) if (L.sp.agg) L.cap = all.some(a => a.L === L && a.g && a.d < 30) ? L.sp.capBig : L.sp.cap;
  for (const a of all) if (a.L.act.length < a.L.cap) { a.L.act.push(a); ACTIVE.push(a); }
  for (const L of LIFE) if (L.sp.agg && !AGG_SAID.has(L.sp) && L.act.filter(a => a.g && a.d < 14).length > L.sp.aggSay) { AGG_SAID.add(L.sp); say(L.sp.aggText, 16); } }
const AGG_SAID = new Set();
// rocks strewn over the bare land: boulders and slabs of weathered bedrock (no soil or plants to hide them)
// Two kinds: rounded stones - boulders, cobbles, pebbles, their corners worn off by water and weather - and slabs of bedded rock, broken
// along their layers and joints, from outcrops. (They were dark, sharp-faceted blocks, the same everywhere, scattered over every kind of ground.)
// Their colours are the site's own rocks (SG.rocks), and the stones lie where stones collect: outcrops and scree on high ground, gravel on
// river bars, a lag of pebbles on dry plains; few on mud flats and almost none on the forest floor.
const ROCK_G = (() => { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, n = g.attributes.normal, v = V3(0, 0, 0);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const f = 1 + 0.16 * Math.sin(5.1 * v.x + 1.3) * Math.sin(4.3 * v.y + 0.7) * Math.sin(3.7 * v.z + 2.1) + 0.06 * Math.sin(11 * v.x + 9 * v.z);
    n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(f); p.setXYZ(i, v.x, Math.max(v.y, -0.35), v.z); } return g; })();   // smooth-shaded: worn round
const SLAB_G = (() => { const g = new THREE.BoxGeometry(1, 1, 1, 2, 2, 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 - 0.12 * Math.sin(7 * x + 3 * z + 2 * y) - 0.08 * (Math.abs(x) + Math.abs(z)); p.setXYZ(i, x * k, y, z * k); }
  g.computeVertexNormals(); return g; })();
const rockMat = slab => { const m = new THREE.MeshStandardMaterial({ roughness: 0.93, flatShading: slab }); m.customProgramCacheKey = () => slab ? "slab" : "stone";
  m.onBeforeCompile = sh => { sh.vertexShader = "varying vec3 vBP;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vBP = position;");
    sh.fragmentShader = BARK_GLSL.replace("uniform vec4 uBark;", "") + "\n" + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
     { float grain = 0.86 + 0.28 * bH(floor(vBP.xz * 90.0) + floor(vBP.y * 90.0));
       ${slab ? "float bed = 0.82 + 0.18 * smoothstep(0.2, 0.8, bN(vec2(vBP.y * 9.0, vBP.x * 0.6 + vBP.z * 0.6)));" : "float bed = 0.9 + 0.2 * bN(vBP.xz * 4.0 + vBP.y * 3.0);"}
       diffuseColor.rgb *= mix(1.0, grain, 0.5) * bed; }`); };   // grains, and in the slabs, the bedding
  return m; };
const ROCKS = new THREE.InstancedMesh(ROCK_G, rockMat(false), 1300); ROCKS.count = 0; ROCKS.frustumCulled = false; scene.add(ROCKS);
const SLABS = new THREE.InstancedMesh(SLAB_G, rockMat(true), 500); SLABS.count = 0; SLABS.frustumCulled = false; scene.add(SLABS);
// reefs: where the shallow carbonate shelf builds mounds of archaeocyath sponges and calcimicrobes
function reefAt(x, z) { const h = baseH(x, z); if (h > -1.5 || h < -25) return 0; return sstepN(fbm(x / 160 + 41 + SG.ox, z / 160 - 9, 3), 0.48, 0.6) * sstepN(-h, 1.5, 3); }
// stromatolites (carbonate coasts only): knobbly domes and columns of layered microbial carbonate, a living dark mat on top
const STROMA_G = (() => { const P = []; for (let k = 0; k < 9; k++) { const a = k * 2.4, r = k ? 0.55 : 0; P.push([new THREE.SphereGeometry(1, 9, 6), TM(Math.cos(a) * r * 0.6, 0.25 + (k ? 0 : 0.15), Math.sin(a) * r * 0.6, k ? 0.45 : 0.75, k ? 0.45 : 0.6, k ? 0.45 : 0.75)]); } return paint(mergeG(P), { col: 0x2e3428, col2: 0x7a7060, plan: "x", o: {} }); })();
// reef mounds (Siberia, Flinders): the first animal reefs were low mounds and domes 1-6 m across, up to head high, built of archaeocyath cups
// (reef-building sponges, a few centimetres wide, packed side by side) bound and crusted by calcified microbes (Epiphyton bushes, Renalcis clots)
const REEF_TEX = tex(256, 256, (g, w, h) => { g.fillStyle = "#b9ae98"; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 140; k++) { const x = rnd() * w, y = rnd() * h, r = 4 + rnd() * 9; g.fillStyle = `rgba(${150 + rnd() * 40 | 0},${130 + rnd() * 30 | 0},${110 + rnd() * 25 | 0},1)`; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
    g.strokeStyle = "rgba(70,60,48,.7)"; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, r * 0.55, 0, 6.283); g.stroke(); }                        // the open mouths of archaeocyath cups
  for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(${40 + rnd() * 30 | 0},${42 + rnd() * 25 | 0},${34},${0.25 + rnd() * 0.4})`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 4, 2 + rnd() * 4); } }, [3, 2]);   // dark microbial clots
const REEF_G = (() => { const P = []; for (let k = 0; k < 7; k++) { const a = k * 2.1, r = k ? 0.45 : 0, sg = new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55); const p = sg.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 1 + 0.12 * Math.sin(7 * x + 3 * z + k) * Math.sin(5 * y + 2 * x); p.setXYZ(i, x * f, y * f, z * f); } sg.computeVertexNormals();
    P.push([sg, TM(Math.cos(a) * r, k ? -0.1 : 0, Math.sin(a) * r, k ? 0.6 : 0.85, k ? 0.65 : 0.8, k ? 0.6 : 0.85)]); }
  const gs = P.map(([g, m]) => g.toNonIndexed().applyMatrix4(m)), n = gs.reduce((a, g) => a + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
  for (const g of gs) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); uv.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; }
  const out = new THREE.BufferGeometry(); out.setAttribute("position", new THREE.BufferAttribute(pos, 3)); out.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); out.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); return out; })();
const REEFM = new THREE.InstancedMesh(REEF_G, new THREE.MeshStandardMaterial({ map: REEF_TEX, roughness: 0.95 }), 260); REEFM.count = 0; REEFM.frustumCulled = false; scene.add(REEFM);
const STROMA = new THREE.InstancedMesh(STROMA_G, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 700); STROMA.count = 0; STROMA.frustumCulled = false; scene.add(STROMA);
// traces on the seafloor: burrow openings, trails, worm tubes, empty shells and moults (the litter of a living seafloor)
const TR_HOLE = new THREE.InstancedMesh(new THREE.TorusGeometry(0.012, 0.006, 4, 8).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a3428, roughness: 1 }), 1500);
const TR_TRAIL = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2e2a22, roughness: 1, transparent: true, opacity: 0.45, depthWrite: false }), 900);
const TR_TUBE = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.004, 0.005, 1, 5).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x9a8a6a, roughness: 1 }), 900);
const TR_SHELL = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb8ac90, roughness: 0.8 }), 900);
for (const m of [TR_HOLE, TR_TRAIL, TR_TUBE, TR_SHELL]) { m.count = 0; m.frustumCulled = false; scene.add(m); }
let tracesAt = null;
function refreshTraces() { const C = 8, ci = Math.floor(P_.x / C), cj = Math.floor(P_.z / C), n = IS_HEADSET ? 3 : 4, cnt = [0, 0, 0, 0], T = [TR_HOLE, TR_TRAIL, TR_TUBE, TR_SHELL], cap = [1500, 900, 900, 900];
  const put = (k, x, y, z, ry, sx, sy, sz) => { if (cnt[k] >= cap[k]) return; O3.position.set(x, y, z); O3.rotation.set(0, ry, 0); O3.scale.set(sx, sy, sz); O3.updateMatrix(); T[k].setMatrixAt(cnt[k]++, O3.matrix); };
  for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) { const x0 = i * C, z0 = j * C, h0 = baseH(x0, z0); if (h0 > -0.4 || h0 < -55) continue;
    const r = seeded(i * 5813 + j * 2711 + 17), bio = SITE.traces * (0.4 + fbm(x0 / 40 + 3, z0 / 40, 2));
    for (let q = 0; q < 14 * bio; q++) { const x = x0 + r() * C, z = z0 + r() * C; put(0, x, baseH(x, z) + 0.003, z, 0, 0.6 + r(), 1, 0.6 + r()); }
    for (let q = 0; q < 5 * bio; q++) { let x = x0 + r() * C, z = z0 + r() * C, a = r() * 6.28; const w = 0.006 + r() * 0.02; for (let s2 = 0; s2 < 6; s2++) { a += (r() - 0.5) * 0.8; const L = 0.06 + r() * 0.08; put(1, x, baseH(x, z) + 0.004, z, a, w, 1, L); x += Math.sin(a) * L; z += Math.cos(a) * L; } }
    for (let q = 0; q < 6 * bio * SITE.tubes; q++) { const x = x0 + r() * C, z = z0 + r() * C; put(2, x, baseH(x, z) - 0.01, z, r() * 6, 1, 0.02 + r() * 0.05, 1); }
    for (let q = 0; q < 5 * bio; q++) { const x = x0 + r() * C, z = z0 + r() * C, sz = 0.003 + r() * 0.01; put(3, x, baseH(x, z), z, r() * 6, sz, sz * 0.4, sz * 1.3); } }
  T.forEach((m, k) => { m.count = cnt[k]; m.instanceMatrix.needsUpdate = true; }); }
// the forest floor: Archaeopteris shed its branch systems whole (they were deciduous: Beck 1962; Meyer-Berthaud et al. 1999), and the ground
// under it was strewn with them, browning as they rotted. Drawn round you wherever the trees grow.
const LITTER_M = new THREE.MeshStandardMaterial({ map: TEX_ARCH, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 1 });
// shed branches are dead: keep the leaves' pattern and shading but not their green, and take the colour from each piece (browns, a few still olive)
LITTER_M.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\n diffuseColor.rgb = vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)) * 2.2);"); };
const LITTER = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 2).translate(0, 1, 0).rotateX(-Math.PI / 2), LITTER_M, 1800);
const UP_ = V3(0, 1, 0), _ql = new THREE.Quaternion(); LITTER.setColorAt(0, new THREE.Color(0x6a5030)); LITTER.count = 0; LITTER.frustumCulled = false; scene.add(LITTER); let litterAt = null;   // (the colour per piece must exist before the first draw, or it is ignored)
function refreshLitter() { const C = 4, ci = Math.floor(P_.x / C), cj = Math.floor(P_.z / C), n = 9, c = new THREE.Color(); let k = 0;
  const w = 0;   // (no plants, so no fallen leaves, in the Cambrian)
  for (let i = ci - n; i <= ci + n && k < 1800; i++) for (let j = cj - n; j <= cj + n && k < 1800; j++) { const x0 = i * C, z0 = j * C, b = biomeAt(x0 + 2, z0 + 2), f = (FLORA[0].biomes[b] ?? 0) * w; if (f < 0.3) continue;
    const r = seeded(i * 3917 + j * 7121 + 41), m = Math.min(6, 2.2 * f + r());
    for (let q = 0; q < m && k < 1800; q++) { const x = x0 + r() * C, z = z0 + r() * C, h = baseH(x, z); if (h < waterLevel(x, z) + 0.2) continue; const s = 0.35 + r() * 0.6;
      // lying on the ground as it slopes (laid flat on a slope, each piece was half buried, a dark sliver edge-on)
      const gn = V3(baseH(x - 0.5, z) - baseH(x + 0.5, z), 1, baseH(x, z - 0.5) - baseH(x, z + 0.5)).normalize();
      O3.position.set(x, h + 0.02 + 0.002 * (k % 7), z); O3.quaternion.setFromUnitVectors(UP_, gn).multiply(_ql.setFromAxisAngle(UP_, r() * 6.28)); O3.scale.set(s, 1, s); O3.updateMatrix(); LITTER.setMatrixAt(k, O3.matrix);
      c.setHSL(0.07 + 0.04 * r(), 0.28 + 0.15 * r(), 0.26 + 0.12 * r()); if (r() < 0.12) c.setHSL(0.19 + 0.04 * r(), 0.3, 0.32); LITTER.setColorAt(k, c); k++; } }
  LITTER.count = k; LITTER.instanceMatrix.needsUpdate = true; if (LITTER.instanceColor) LITTER.instanceColor.needsUpdate = true; }
// The surface of the shore, near you: current ripples on the sand and in the shallows, and on the upper mud flats, which the tide leaves
// to dry in the sun, the polygons of mud cracks. Both are everyday sights on tidal flats and common in tidal-flat rocks of every age.
const TEX_RIPPLE = (() => { const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"), r = seeded(91);
  const T = 6.2832 / 256;   // every wave fits the tile a whole number of times, so tiles meet without a seam
  for (let k = 0; k < 24; k++) { const y0 = k * 256 / 24 + 2, ph = r() * 6, a = 2 + r() * 2;
    for (const [dy, col] of [[0, "rgba(40,34,26,0.34)"], [2.2, "rgba(255,248,230,0.2)"]]) { g.strokeStyle = col; g.lineWidth = 1.6; g.beginPath();
      for (let x = 0; x <= 256; x += 4) { const y = y0 + dy + a * Math.sin(x * T * 2 + ph) + 1.5 * Math.sin(x * T * 5 + ph * 2); if (x) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
const TEX_CRACKS = (() => { const W = 256, c = document.createElement("canvas"); c.width = c.height = W; const g = c.getContext("2d"), r = seeded(77), P = [];
  for (let k = 0; k < 46; k++) P.push([r() * W, r() * W]);
  const img = g.createImageData(W, W);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { let d1 = 1e9, d2 = 1e9;
    for (const [px, py] of P) for (const ox of [-W, 0, W]) for (const oy of [-W, 0, W]) { const d = Math.hypot(x - px - ox, y - py - oy); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    const e = d2 - d1, i = (y * W + x) * 4, crack = e < 1.7 ? 1 : 0, rim = e < 6 ? 1 - e / 6 : 0;   // the crack, and the curled, paler rim of each polygon
    img.data[i] = crack ? 60 : 225; img.data[i + 1] = crack ? 50 : 215; img.data[i + 2] = crack ? 38 : 195; img.data[i + 3] = crack ? 115 : rim * 22; }
  g.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
// each tile fades by the height of the ground under each point of it (a whole tile fading at once left hard square edges), and by
// how muddy or sandy the shore is (carried in the tile's colour)
const decalMat = (t, band) => { const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, roughness: 1 });
  m.customProgramCacheKey = () => "decal";
  m.onBeforeCompile = s => { s.uniforms.uBand = { value: new THREE.Vector4(...band) };
    s.vertexShader = "varying float vWY;\n" + s.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n vec4 wp4 = modelMatrix * vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n wp4 = modelMatrix * instanceMatrix * vec4(transformed, 1.0);\n#endif\n vWY = wp4.y;");
    s.fragmentShader = "varying float vWY; uniform vec4 uBand;\n" + s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n#ifdef USE_INSTANCING_COLOR\n diffuseColor.a *= vColor.r; diffuseColor.rgb /= max(vColor.r, 0.01);\n#endif\n diffuseColor.a *= smoothstep(uBand.x, uBand.y, vWY) * (1.0 - smoothstep(uBand.z, uBand.w, vWY));"); };
  return m; };
const RIPPLES = new THREE.InstancedMesh(new THREE.PlaneGeometry(3, 3).rotateX(-Math.PI / 2), decalMat(TEX_RIPPLE, [-2.5, -1.8, 0.6, 0.95]), 500), CRACKS = new THREE.InstancedMesh(new THREE.PlaneGeometry(3, 3).rotateX(-Math.PI / 2), decalMat(TEX_CRACKS, [0.55, 0.85, 1.45, 1.75]), 500);   // 3 m tiles on a 3 m grid
for (const m of [RIPPLES, CRACKS]) { m.count = 0; m.frustumCulled = false; m.renderOrder = 1; scene.add(m); } let decalAt = null;
const _fc = new THREE.Color(); RIPPLES.setColorAt(0, _fc.setRGB(1, 1, 1)); CRACKS.setColorAt(0, _fc);
function refreshDecals() { const C = 3, ci = Math.floor(P_.x / C), cj = Math.floor(P_.z / C), n = 10; let kr = 0, kc = 0;
  for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) { const x = (i + 0.5) * C, z = (j + 0.5) * C, h = baseH(x, z), mud = shoreMud(x, z), m = landMask(x, z);
    if (Math.abs(m) > 0.03 || SG.carbonate) continue;
    O3.position.set(x, h + 0.01, z); O3.rotation.set(0, 0, 0); O3.scale.setScalar(1); O3.updateMatrix();
    const fc = sstepN(mud, 0.45, 0.7), fr = 1 - sstepN(mud, 0.3, 0.55);
    if (fc > 0.03 && h > 0.3 && h < 2 && kc < 500) { CRACKS.setMatrixAt(kc, O3.matrix); CRACKS.setColorAt(kc++, _fc.setRGB(fc, fc, fc)); }   // the upper flats, drying between tides
    else if (fr > 0.03 && h > -2.8 && h < 1.2 && kr < 500) { RIPPLES.setMatrixAt(kr, O3.matrix); RIPPLES.setColorAt(kr++, _fc.setRGB(fr, fr, fr)); } }   // rippled sand, wet or under water
  RIPPLES.count = kr; CRACKS.count = kc; for (const m of [RIPPLES, CRACKS]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }
let rocksAt = null; const RCELL = 32, RCELLS = []; for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) RCELLS.push([i, j]); RCELLS.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
function refreshRocks() { const ci = Math.floor(P_.x / RCELL), cj = Math.floor(P_.z / RCELL), n = 6, c = new THREE.Color(); let k = 0;
  let km = 0; if (SG.stroma) for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) { const x0 = i * RCELL, z0 = j * RCELL, h0 = baseH(x0, z0); if (h0 > 1.2 || h0 < -4) continue;   // stromatolites: intertidal and just below
    const r = seeded(i * 4421 + j * 9907 + 5), nd = 22 * sstepN(fbm(x0 / 200 + 8, z0 / 200, 3), 0.42, 0.6);
    for (let q = 0; q < nd && km < 700; q++) { const x = x0 + r() * RCELL, z = z0 + r() * RCELL, s = 0.15 + Math.pow(r(), 2) * 0.9, col = r() < 0.3; O3.position.set(x, baseH(x, z) - 0.08, z); O3.rotation.set(0, r() * 6, 0); O3.scale.set(s, s * (col ? 2.2 : 0.8 + 0.4 * r()), s); O3.updateMatrix(); STROMA.setMatrixAt(km++, O3.matrix); } }
  STROMA.count = km; STROMA.instanceMatrix.needsUpdate = true;
  let kf = 0; if (SG.reef) for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) { const x0 = i * RCELL, z0 = j * RCELL, rf = reefAt(x0 + RCELL / 2, z0 + RCELL / 2); if (rf < 0.3) continue;
    const r = seeded(i * 7717 + j * 3301 + 9), nd = Math.floor(rf * 5 + r());
    for (let q = 0; q < nd && kf < 260; q++) { const x = x0 + r() * RCELL, z = z0 + r() * RCELL, d = 1 + Math.pow(r(), 1.6) * 5, hgt = Math.min(1.8, 0.35 + d * (0.15 + 0.15 * r())), h = baseH(x, z); if (h + hgt > -0.25) continue;   // (reefs stay below low water)
      O3.position.set(x, h - 0.15, z); O3.rotation.set(0, r() * 6.28, 0); O3.scale.set(d / 2, hgt, d / 2 * (0.7 + 0.5 * r())); O3.updateMatrix(); REEFM.setMatrixAt(kf++, O3.matrix); } }
  REEFM.count = kf; REEFM.instanceMatrix.needsUpdate = true;
  const pal = SG.rocks ?? [[0.5, 0.47, 0.42]], put = (M, kk, x, z, sx, sy, sz, ry, tilt, sink, r) => { const p = pal[Math.floor(r() * pal.length)], t = 0.85 + 0.3 * r();
    O3.position.set(x, baseH(x, z) - sy * sink, z); O3.rotation.set(tilt * (r() - 0.5), ry, tilt * (r() - 0.5)); O3.scale.set(sx, sy, sz); O3.updateMatrix(); M.setMatrixAt(kk, O3.matrix); M.setColorAt(kk, c.setRGB(p[0] * t, p[1] * t, p[2] * t)); };
  let ks = 0;
  for (const [i, j] of RCELLS.map(([di, dj]) => [ci + di, cj + dj])) { const x0 = i * RCELL, z0 = j * RCELL, m = landMask(x0, z0); if (m < 0.002) continue;   // nearest cells first
    const r = seeded(i * 7717 + j * 3301 + 9), b = biomeAt(x0 + RCELL / 2, z0 + RCELL / 2), h0 = baseH(x0 + RCELL / 2, z0 + RCELL / 2), patch = sstepN(fbm(x0 / 300 + 3, z0 / 300, 3), 0.4, 0.7);
    const bare = SG.rocky ?? 0;   // (on an old, hard-rock coast, such as Gogo's, the bedrock shows nearly everywhere)
    // slabs and blocks: outcrops on high ground and steep slopes, where the bedrock comes to the surface
    const out = ((b === "upland" ? 5 : b === "desert" ? 1.2 : 0.15) * (0.3 + patch) + bare * 4 * patch) * (SG.outcrop ?? 1);
    for (let q = 0; q < out && ks < 500; q++) { const x = x0 + r() * RCELL, z = z0 + r() * RCELL, s = 0.4 + Math.pow(r(), 2) * 2.2;
      put(SLABS, ks++, x, z, s * (1 + r()), s * (0.3 + 0.35 * r()), s * (0.8 + 0.6 * r()), r() * 6.28, 0.35, 0.35, r);
      if (r() < 0.6) for (let e = 0; e < 4 && k < 1300; e++) { const a = r() * 6.28, d = s * (0.9 + r()), t = 0.08 + r() * 0.3;   // scree: broken pieces fallen round it
        put(ROCKS, k++, x + Math.cos(a) * d, z + Math.sin(a) * d, t * (1 + 0.5 * r()), t * 0.6, t, r() * 6.28, 1.2, 0.25, r); } }
    // stones: gravel on river bars, a pebble lag on dry plains, a few anywhere; hardly any under the forest or on mud
    const bar = sstepN(0.08 - washW(x0, z0), 0, 0.03), stones = (({ upland: 6, desert: 7, plain: 3, river: 2, tidal: 0.6, humid: 0.3 }[b] ?? 1) * (0.4 + patch) + bar * 14 + bare * 5) * (SG.stony ?? 1);   // (on muddy coastal plains no stones lie about: gravel only in the channels)
    for (let q = 0; q < stones && k < 1300; q++) { const x = x0 + r() * RCELL, z = z0 + r() * RCELL, big = b === "upland" || bare > 0 ? 0.9 : bar > 0.3 ? 0.25 : 0.35, t = 0.04 + Math.pow(r(), 3) * big;
      put(ROCKS, k++, x, z, t * (0.9 + 0.5 * r()), t * (0.5 + 0.3 * r()), t * (0.8 + 0.4 * r()), r() * 6.28, 0.5, 0.3, r); } }
  SLABS.count = ks; SLABS.instanceMatrix.needsUpdate = true; if (SLABS.instanceColor) SLABS.instanceColor.needsUpdate = true;
  ROCKS.count = k; ROCKS.instanceMatrix.needsUpdate = true; if (ROCKS.instanceColor) ROCKS.instanceColor.needsUpdate = true; }
const _po = V3(0, 0, 0);
function animalPos(a, t, out) { const sp = a.L.sp, L = sp.o.L ?? sp.o.H ?? sp.o.R * 2, w = t * (sp.speed ?? 0.3) / Math.max(0.3, sp.range ?? 1) + a.ph;
  let x = a.x, z = a.z, h = a.h, floor, y;
  if (sp.habit === "crawl" || sp.habit === "swim" || sp.habit === "hunt" || sp.habit === "drift") { const R = (sp.range ?? 1) * (0.6 + a.lift); x = a.x + R * Math.sin(w); z = a.z + R * Math.sin(w * 0.77 + 1.3) * Math.cos(w * 0.31);
    const dx = R * Math.cos(w), dz = R * (0.77 * Math.cos(w * 0.77 + 1.3) * Math.cos(w * 0.31) - 0.31 * Math.sin(w * 0.77 + 1.3) * Math.sin(w * 0.31)); h = Math.atan2(dx, dz); }
  floor = a.floor ?? (a.floor = baseH(a.x, a.z));                                  // the floor where it lives (it barely changes over its small range)
  if (sp.habit === "crawl") y = floor + 0.002; else if (sp.habit === "burrow") y = floor - L * (sp.bury ?? 0.3); else if (sp.habit === "sessile") y = floor;
  else { const [h0, h1] = Array.isArray(sp.alt) ? sp.alt : [0.3, 2]; y = floor + h0 + (h1 - h0) * a.lift + 0.15 * Math.sin(t * 0.7 + a.ph); y = Math.min(y, SEA - 0.4);
    if (sp.air) { const p = (t * 0.015 + a.ph * 0.37) % 1; if (p < 0.08) y = lerpN(y, SEA - 0.06, Math.sin(p / 0.08 * Math.PI)); } }   // a lungfish rising to gulp air
  out.set(x, y, z); return h; }
// ---------- behaviour: the animals near you live, rather than trace fixed loops ----------
// Each animal near you keeps its own position and velocity and acts by its kind - from what the fossils and their living analogues
// suggest, not from anything observed: the small acanthodians school (Miguasha preserves them in hundreds, of every size); the big
// lobe-finned fishes lie in wait and lunge, like pike or gars (their pike-like build, set-back fins and fangs); the active hunters
// patrol; the armoured bottom-dwellers (antiarchs, osteostracans) and the lungfish rest on the bottom, feed, shuffle on, and bolt a
// metre when disturbed; lungfish now and then rise to gulp air; sea scorpions and land arthropods walk and pause. All of them keep
// their distance from you, the small ones most. Predators catch something now and then; most strikes miss.
// Cambrian behaviour (from body plans and living analogues, not observation): the little chained Synophalos and the bivalved swimmers
// in loose swarms; arrow worms lie in wait and dart; radiodonts patrol; walkers walk and pause; everything shies from you.
const ROLE_OF = { "Synophalos xynos": "school", "Chuandianella ovata": "school", "Eognathacantha ercainella": "ambush", "Protosagitta spinosa": "ambush", "Timorebestia koprii": "ambush" };
const roleOf = sp => sp._role ?? (sp._role = sp.habit === "sessile" || sp.habit === "burrow" || sp.habit === "drift" ? null : ROLE_OF[sp.genus] ?? (sp.habit === "crawl" ? (sp.plan === "fish3" ? "bottom" : "walker") : sp.habit === "hunt" ? "cruiser" : "swim"));
const SIMG = new Map(), simKey = (x, z) => Math.floor(x / 2) * 100003 + Math.floor(z / 2);
function simStep(t, dt, cam) { dt = Math.min(dt, 0.1); SIMG.clear();
  for (const a of ACTIVE) { const sp = a.L.sp, role = roleOf(sp); if (!role) continue;
    if (!a.sv) { const p = V3(0, 0, 0), h = animalPos(a, t, p); a.sv = { x: p.x, y: p.y, z: p.z, vx: Math.sin(h) * 0.01, vy: 0, vz: Math.cos(h) * 0.01, h, st: "go", tt: t + Math.random() * 4, fl: null, fx: 1e9, fz: 1e9 }; }
    if (a.dead && t - a.dead > 120) { a.dead = 0; a.sv = null; continue; }   // (after a while another takes its place)
    const k = simKey(a.sv.x, a.sv.z); let b = SIMG.get(k); if (!b) SIMG.set(k, b = []); b.push(a); }
  const near = (x, z, f) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const b = SIMG.get((Math.floor(x / 2) + i) * 100003 + Math.floor(z / 2) + j); if (b) for (const o of b) f(o); } };
  for (const a of ACTIVE) { const s = a.sv; if (!s || a.dead) continue; const sp = a.L.sp, role = roleOf(sp), land = !!sp.at[SITE_KEY]?.land, Ls = (sp.o.L ?? 0.3) * a.s, cruise = Math.max(0.02, sp.speed ?? 0.2);
    if (Math.hypot(s.x - s.fx, s.z - s.fz) > 0.4) { s.fl = groundAt(s.x, s.z); s.fw = freshLevel(s.x, s.z); s.pool = landMask(s.x, s.z) < 0.012; s.fx = s.x; s.fz = s.z; }
    const Wl = Math.max(SEA, s.fw);   // the surface of the water it is in: sea, river, pond or pool
    // cut off in a pool by the falling tide: as the minutes pass the shallow water warms and its oxygen runs low, and gill-breathing fish
    // hang at the surface; the lungfish, which breathe air, just come up to gulp more often
    a.trapT = !land && s.pool && s.fw > SEA + 0.03 && s.fl < s.fw ? (a.trapT ?? 0) + dt : 0; const gasp = a.trapT > 25 && !sp.air && (role === "swim" || role === "school" || role === "ambush" || role === "cruiser");   // the floor under it, read from the ground grids as it moves (cheap)
    let dx = 0, dy = 0, dz = 0, spd = cruise, agil = 2;   // the velocity it wants
    const hx = a.x - s.x, hz = a.z - s.z, hd = Math.hypot(hx, hz), R = Math.max(2, (sp.range ?? 1) * 2.5);
    // you: anything near you gets out of the way - the small ones from further off - unless you are well up out of the water
    const cx = s.x - cam.x, cy = s.y - cam.y, cz = s.z - cam.z, cd = Math.hypot(cx, cy, cz), FD = land ? 0.5 : clampN(2.2 - Ls * 0.8, 0.7, 2.2);
    if (cd < FD && s.st !== "flee" && (land || cam.y < Wl + 1.2 || cd < FD * 0.6)) { s.st = "flee"; s.tt = t + 0.6 + Math.random() * 0.8; s.ax = cx / cd; s.az = cz / cd; }
    if (s.st === "flee" && t < (s.react ?? 0)) { dx = s.vx; dz = s.vz; spd = Math.hypot(s.vx, s.vz); }   // (a moment before it reacts)
    else if (s.st === "flee") { dx = s.ax; dz = s.az; spd = role === "bottom" || role === "walker" ? clampN(3 * Ls, 0.08, 0.8) : clampN(10 * Ls, 0.25, 2.5); agil = 8; if (t > s.tt) { s.st = role === "bottom" || role === "walker" ? "rest" : "go"; s.tt = t + 2 + Math.random() * 6; } }
    else if (role === "school") {   // stay with the shoal, match its heading, keep a little apart, drift about together
      let n = 0, mx = 0, my = 0, mz = 0, ax = 0, az = 0, sx = 0, sz = 0;
      near(s.x, s.z, o => { if (o === a || o.L !== a.L || !o.sv || o.dead) return; const ox = o.sv.x - s.x, oz = o.sv.z - s.z, d = Math.hypot(ox, oz); if (d > 1.2) return; n++; mx += ox; my += o.sv.y - s.y; mz += oz; ax += o.sv.vx; az += o.sv.vz; if (d < Ls * 1.3) { sx -= ox / (d + 1e-3); sz -= oz / (d + 1e-3); } });
      const w = t * 0.3 + a.L.sp.k * 7; dx = Math.sin(w) * 0.25 + (n ? mx / n * 6 + ax / n * 4 + sx * 0.1 : 0); dz = Math.cos(w * 0.8) * 0.25 + (n ? mz / n * 6 + az / n * 4 + sz * 0.1 : 0); dy = n ? my / n * 0.5 : 0; agil = 3; if (hd > R) { dx += hx / hd * 1.5; dz += hz / hd * 1.5; } }
    else if (role === "ambush" || role === "cruiser") {
      if (s.st === "strike") { const p = s.prey; if (!p || p.dead || !p.sv || t > s.tt) { s.st = "rest"; s.tt = t + 25 + Math.random() * 40; s.prey = null; }
        else { const px = p.sv.x - s.x, py = p.sv.y - s.y, pz = p.sv.z - s.z, pd = Math.hypot(px, py, pz); dx = px; dy = py; dz = pz; spd = Math.min(3.5, 4 * Ls + 0.5); agil = 14;
          if (pd < Ls * 0.3 + 0.08) { const got = Math.random() < 0.45; if (s.y > Wl - 0.6) SOUND.splash(s.x, Wl, s.z, clampN(Ls, 0.2, 1)); if (got) p.dead = t; s.st = "rest"; s.tt = t + (got ? 150 + Math.random() * 200 : 25 + Math.random() * 40); s.prey = null; } } }   // most lunges miss; after a meal it rests a long while
      else if (s.st === "rest") { spd = cruise * 0.08; dx = Math.sin(t * 0.2 + a.ph); dz = Math.cos(t * 0.17 + a.ph); agil = 1; if (t > s.tt) { s.st = "go"; s.tt = t + 3 + Math.random() * 8; } }
      else { // lying in wait (ambush) or patrolling (cruiser), watching for something small enough to take, close and in front
        const w = t * (role === "cruiser" ? 0.25 : 0.06) + a.ph; dx = Math.sin(w) + hx / R * (hd > R ? 2 : 0.3); dz = Math.cos(w * 0.9) + hz / R * (hd > R ? 2 : 0.3); spd = role === "cruiser" ? cruise : cruise * 0.25; agil = 1.5;
        if (t > s.tt) { s.tt = t + 1 + Math.random() * 2; const reach = role === "ambush" ? 0.8 * Ls + 0.3 : 1.5 * Ls + 0.5, fwx = Math.sin(s.h), fwz = Math.cos(s.h); let best = null, bd = reach;
          near(s.x, s.z, o => { if (o.dead || !o.sv || o.L === a.L || !roleOf(o.L.sp) || roleOf(o.L.sp) === "walker") return; const ol = (o.L.sp.o.L ?? 0.3) * o.s; if (ol > Ls * 0.45) return;
            const ox = o.sv.x - s.x, oy = o.sv.y - s.y, oz = o.sv.z - s.z, d = Math.hypot(ox, oy, oz); if (d < bd && (ox * fwx + oz * fwz) / (d + 1e-3) > 0.2) { bd = d; best = o; } });
          if (best && Math.random() < (role === "ambush" ? 0.3 : 0.15)) { s.st = "strike"; s.prey = best; s.tt = t + 0.8; if (best.sv) { best.sv.st = "flee"; best.sv.tt = t + 1.2; best.sv.react = t + 0.12; const ex = best.sv.x - s.x, ez = best.sv.z - s.z, ed = Math.hypot(ex, ez) + 1e-3; best.sv.ax = ex / ed; best.sv.az = ez / ed; } } } } }
    else if (role === "bottom" || role === "walker" || role === "swim") {   // rest or feed a while, then move on a little
      if (s.st === "air") { dy = 1; spd = cruise * 3; agil = 3; if (s.y > Wl - 0.12) { s.st = "go"; s.tt = t + 3; SOUND.splash(s.x, Wl, s.z, 0.25); } }   // a gulp of air at the surface
      else if (s.st === "rest") { spd = role === "swim" ? cruise * 0.15 : 0; dx = Math.sin(t * 0.3 + a.ph); dz = Math.cos(t * 0.3 + a.ph); agil = 2; if (t > s.tt) { s.st = "go"; s.tt = t + 1 + Math.random() * (role === "swim" ? 10 : 4); } }
      else { const w = t * 0.15 + a.ph; dx = Math.sin(w) + hx / R * (hd > R ? 2 : 0.4); dz = Math.cos(w * 1.3) + hz / R * (hd > R ? 2 : 0.4); spd = cruise * (role === "swim" ? 1 : 2.5); agil = 2.5;
        if (t > s.tt) { s.st = sp.air && Math.random() < (a.trapT > 25 ? 0.5 : 0.12) ? "air" : "rest"; s.tt = t + (role === "swim" ? 2 + Math.random() * 6 : 3 + Math.random() * 15); } } }
    // keep to water (or land): heading into the shallows (or the water) turns it back toward home
    const tooShallow = !land && s.fl > Wl - clampN(Ls * 0.5, 0.08, 0.3), wet = land && s.fl < Wl + 0.05; if (tooShallow || wet) { dx = hx; dz = hz; if (s.st === "flee") s.st = "go"; }
    if (gasp && s.st !== "flee") spd *= 0.4;
    const dl = Math.hypot(dx, dz) || 1, tvx = dx / dl * spd, tvz = dz / dl * spd, k = Math.min(1, dt * agil);
    s.vx += (tvx - s.vx) * k; s.vz += (tvz - s.vz) * k; s.x += s.vx * dt; s.z += s.vz * dt;
    // height: crawlers on the floor; swimmers at their usual height over it, never above the surface
    if (role === "bottom" || role === "walker") { if (s.st === "air" || (role === "bottom" && sp.habit !== "crawl")) { const ty = s.st === "air" ? Wl - 0.06 : s.fl + 0.08 + Ls * 0.2; s.y += (ty - s.y) * Math.min(1, dt * 1.5); } else s.y = s.fl + 0.002; }
    else { const [h0, h1] = Array.isArray(sp.alt) ? sp.alt : [0.3, 2], ty = gasp ? Wl - 0.05 - Ls * 0.12 : Math.min(s.fl + h0 + (h1 - h0) * a.lift + (role === "school" ? dy * 0.3 : 0), Wl - 0.3); s.y += (ty - s.y) * Math.min(1, dt * 0.8); s.y = Math.max(s.y, s.fl + 0.04); }
    const v = Math.hypot(s.vx, s.vz); if (v > 0.004) s.h = Math.atan2(s.vx, s.vz); s.v = v; } }
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _sc = V3(1, 1, 1), _mm = new THREE.Matrix4(), _cc = new THREE.Color(), _cw = V3(0, 0, 0);
function updateLife(t, dt) { FISHT.value = t; if (!decalAt || Math.hypot(P_.x - decalAt[0], P_.z - decalAt[1]) > 6) { refreshDecals(); decalAt = [P_.x, P_.z]; }
  if (!litterAt || Math.hypot(P_.x - litterAt[0], P_.z - litterAt[1]) > 8) { refreshLitter(); litterAt = [P_.x, P_.z]; }
  if (!rocksAt || Math.hypot(P_.x - rocksAt[0], P_.z - rocksAt[1]) > 40) { refreshRocks(); rocksAt = [P_.x, P_.z]; }
  if (!tracesAt || Math.hypot(P_.x - tracesAt[0], P_.z - tracesAt[1]) > 8) { refreshTraces(); tracesAt = [P_.x, P_.z]; } if (!lifeAt || Math.hypot(P_.x - lifeAt[0], P_.z - lifeAt[1]) > 4 || t - lifeAt[2] > 2) { refreshLife(); lifeAt = [P_.x, P_.z, t]; }
  const cam = camera.getWorldPosition(_cw); simStep(t, dt, cam);
  // most Cambrian animals are a few centimetres long: past a few metres they are smaller than a pixel, so they are not drawn there at all
  const MINANG = IS_HEADSET ? 0.004 : 0.0025;
  for (const L of LIFE) { const sp = L.sp, size0 = sp.o.L ?? sp.o.H ?? sp.o.D ?? (sp.o.R ? sp.o.R * 2 : 0.05); let nn = 0, nf = 0, nc = 0; L.act.forEach((a, i) => { const S = a.sv, h = S ? (_po.set(S.x, S.y, S.z), S.h) : animalPos(a, t, _po); a.px = _po.x; a.py = _po.y; a.pz = _po.z;
      const dcam = _po.distanceTo(cam); a.seen = size0 * a.s / Math.max(dcam, 0.01) >= MINANG; if (!a.seen) return;
      const sway = sp.habit === "sessile" || sp.habit === "burrow" ? 0.12 * Math.sin(t * 0.8 + a.ph) : 0, roll = sp.habit === "drift" ? t * 0.3 + a.ph : 0;
      _e.set(sway + (sp.habit === "swim" || sp.habit === "hunt" ? 0.08 * Math.sin(t * 2 + a.ph) : 0), sp.habit === "sessile" || sp.habit === "burrow" ? a.h : h, sway * 0.6, "YXZ"); _q.setFromEuler(_e);
      if (roll) _q.multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), roll)); _sc.setScalar(a.dead ? 0 : a.s); _mm.compose(_po, _q, _sc);   // (one taken by a predator is gone)
      if (L.far && (L.proxy ? size0 * a.s / Math.max(dcam, 0.01) < (IS_HEADSET ? 0.03 : 0.02) : dcam > 8)) L.far.setMatrixAt(nf++, _mm); else L.im.setMatrixAt(nn++, _mm);
      if (L.comb) { L.comb.setMatrixAt(nc, _mm); _cc.setHSL((t * 0.25 + a.ph * 0.1 + i * 0.07) % 1, 0.9, 0.6); L.comb.setColorAt(nc++, _cc); } });   // comb rows scatter light into moving rainbows
    L.im.count = nn; L.im.instanceMatrix.needsUpdate = true; if (L.far) { L.far.count = nf; L.far.instanceMatrix.needsUpdate = true; } if (L.comb) { L.comb.count = nc; L.comb.instanceMatrix.needsUpdate = true; if (L.comb.instanceColor) L.comb.instanceColor.needsUpdate = true; } } }
function nearestAnimal(r) { const c = camera.getWorldPosition(V3(0, 0, 0)); let best = null, bd = r;
  for (const a of ACTIVE) { if (a.px === undefined) continue; const d = Math.hypot(a.px - c.x, a.py - c.y, a.pz - c.z); if (d < bd) { bd = d; best = a; } } return best ? { sp: best.L.sp, a: best } : null; }

// ---------- the day: air, sun, moon, tides (values from the literature: see ENV) ----------
const DAY_REAL_MIN = 30;                                    // real minutes for one whole day
let clockH = ENV.startHour;                                  // local solar time, on a day of ENV.dayH hours
scene.fog = new THREE.FogExp2(0xc8d0d4, IS_HEADSET ? 0.00016 : 0.00011);
const sun = new THREE.DirectionalLight(0xfff2dc, 2.4); scene.add(sun, sun.target);
// the sky's light, and light bounced up off brown ground (not a green lawn)
const hemi = new THREE.HemisphereLight(0xc4d4e4, 0x6a5e48, 1.0); scene.add(hemi); const fill = new THREE.DirectionalLight(0xbfd4ff, 0.35); fill.position.set(-1, 0.6, -0.4); scene.add(fill);
const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(420, 24), new THREE.MeshBasicMaterial({ color: 0xfff6e0, fog: false, toneMapped: false })); scene.add(sunDisc);
const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(420 * ENV.moonScale, 32), new THREE.MeshBasicMaterial({ color: 0xe8e8e0, fog: false, transparent: true })); scene.add(moonDisc);
// the water: real water, not a flat speckled sheet. Waves run across it, small in the sheltered shallows and growing into a swell over deep water;
// they die in a line of surf on the beach. The surface takes the sky's colour at a glancing angle and throws back the sun; looking down into the
// shallows you see the bottom through it. Its own colour runs from the murky brown-green of the estuary's shallows, thick with river mud, to the
// clearer blue-green of deep water.
// the ground's height anywhere near you, read from the terrain grids already made (cheap: no noise to work out again)
function groundAt(x, z) { for (const L of LEVELS) { if (isNaN(L.ox)) continue; const n = GN + 1, fi = (x - L.ox) / L.c + GN / 2, fj = (z - L.oz) / L.c + GN / 2;
    if (fi < 0 || fj < 0 || fi >= GN || fj >= GN) continue; const i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j, H = L.H, k = j * n + i;
    return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + n] * (1 - u) + H[k + n + 1] * u) * v; }
  return baseH(x, z); }
const WAVES = `
float waves(vec2 p, float amp, float t, int n, float px, out vec2 g) {   // a few long-crested waves from the open water, each moving at its own speed (px: the size of a pixel here: waves finer than it are left out, or they shimmer)
  vec2 D[6]; D[0] = normalize(vec2(1.0, 0.3)); D[1] = normalize(vec2(0.8, -0.6)); D[2] = normalize(vec2(0.3, 1.0)); D[3] = normalize(vec2(-0.5, 0.9)); D[4] = normalize(vec2(0.9, 0.9)); D[5] = normalize(vec2(-0.9, 0.4));
  float L[6]; L[0] = 11.0; L[1] = 6.3; L[2] = 3.1; L[3] = 1.7; L[4] = 0.9; L[5] = 0.55;
  float A[6]; A[0] = 0.5; A[1] = 0.3; A[2] = 0.12; A[3] = 0.06; A[4] = 0.03; A[5] = 0.018;
  float h = 0.0; g = vec2(0.0);
  for (int i = 0; i < 6; i++) { if (i >= n) break; float k = 6.2832 / L[i], ph = k * dot(D[i], p) - sqrt(9.81 * k) * t, a = A[i] * amp * (1.0 - smoothstep(L[i] * 0.12, L[i] * 0.4, px)); h += a * sin(ph); g += a * k * cos(ph) * D[i]; }
  return h; }
float swellAt(float d, float s) { return s * smoothstep(0.0, 3.0, d) * (1.0 + 1.6 * smoothstep(8.0, 40.0, d)); }
`;
const WATER_U = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uT: { value: 0 }, uSea: { value: 0 }, uSwell: { value: 0.45 }, uSky: { value: new THREE.Color() }, uHor: { value: new THREE.Color() },
  uSun: { value: V3(0, 1, 0) }, uSunC: { value: new THREE.Color() }, uShallow: { value: new THREE.Color() }, uDeep: { value: new THREE.Color() }, uUnder: { value: 0 }, uDay: { value: 1 } }]);
const waterMat = new THREE.ShaderMaterial({ uniforms: WATER_U, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
  vertexShader: `#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
attribute float gh, lv; uniform float uT, uSea, uSwell; varying vec3 vW; varying float vDepth, vFresh;
${WAVES}
void main() { vec4 wp = modelMatrix * vec4(position, 1.0); float surf = max(uSea, lv), fr = step(uSea + 0.03, lv), d = surf - gh; vec2 g;
  wp.y = surf + (1.0 - fr) * waves(wp.xz, swellAt(d, uSwell), uT, 2, 0.0, g);   // (a river or pond above the sea: calm, its own level)
  vW = wp.xyz; vDepth = d; vFresh = fr; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}`,
  fragmentShader: `#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
uniform float uT, uSea, uSwell, uUnder, uDay; uniform vec3 uSky, uHor, uSun, uSunC, uShallow, uDeep; varying vec3 vW; varying float vDepth, vFresh;
${WAVES}
float n2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(n2(i), n2(i + vec2(1.0, 0.0)), f.x), mix(n2(i + vec2(0.0, 1.0)), n2(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  #include <logdepthbuf_fragment>
  float d = vDepth; vec2 g; waves(vW.xz, mix(max(swellAt(d, uSwell), 0.05), 0.025, vFresh), uT, 6, length(fwidth(vW.xz)), g);
  vec3 N = normalize(vec3(-g.x, 1.0, -g.y)), V = normalize(cameraPosition - vW);
  if (uUnder > 0.5) { float rip = 0.75 + 0.6 * (vn(vW.xz * 0.7 + vec2(uT * 0.35, uT * 0.2)) - 0.5) + 6.0 * dot(g, g);   // from below: the surface glows with daylight, rippled by the waves
    gl_FragColor = vec4(uShallow * 2.2 * (0.2 + 0.8 * uDay) * rip + uSunC * 0.4 * pow(max(dot(-V, uSun), 0.0), 8.0), 0.6);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
    return; }
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec3 R = reflect(-V, N); R.y = abs(R.y);
  vec3 sky = mix(uHor, uSky, pow(R.y, 0.5));
  vec3 body = mix(mix(uShallow, uDeep, smoothstep(0.5, 14.0, d)), vec3(0.13, 0.13, 0.07), vFresh * 0.8) * (0.25 + 0.75 * uDay);   // rivers and ponds: turbid, olive-brown with silt and the tannins of rotting plants
  float sd = max(dot(R, uSun), 0.0), spec = pow(sd, 300.0) * 8.0 + pow(sd, 40.0) * 0.3;
  vec3 col = mix(body, sky * 0.78, fres * mix(0.7, 0.45, vFresh)) + uSunC * spec;   // (the full reflection of a pale sky turned the water milky white)
  // surf: white water where the waves die on the beach, broken and moving
  float foam = (1.0 - smoothstep(0.0, 0.12 + uSwell * 0.5, d)) * smoothstep(-0.05, 0.03, d) * (1.0 - vFresh);   // (no surf on a river or pond)
  foam *= smoothstep(0.35, 0.75, vn(vW.xz * 1.3 + vec2(uT * 0.4, uT * 0.15)) * 0.6 + 0.5 * (0.5 + 0.5 * sin(uT * 1.1 - d * 9.0)));
  col = mix(col, vec3(0.9, 0.91, 0.88) * (0.3 + 0.7 * uDay), clamp(foam, 0.0, 1.0) * 0.9);
  float a = max(max(mix(mix(0.3, 0.94, smoothstep(0.15, 5.0, d)), mix(0.6, 0.97, smoothstep(0.05, 0.9, d)), vFresh), fres), foam * 0.9);   // clear in the sea's shallows, so you see the bottom; murky in the rivers
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}` });
// near you, a fine grid that carries the waves and knows the depth under every point; beyond it, a ring out to the horizon
const WGRID = IS_HEADSET ? 120 : 160, WSIZE = 600;
const waterNear = new THREE.Mesh(new THREE.PlaneGeometry(WSIZE, WSIZE, WGRID, WGRID).rotateX(-Math.PI / 2), waterMat);
waterNear.geometry.setAttribute("gh", new THREE.BufferAttribute(new Float32Array((WGRID + 1) * (WGRID + 1)), 1)); waterNear.geometry.setAttribute("lv", new THREE.BufferAttribute(new Float32Array((WGRID + 1) * (WGRID + 1)).fill(-1e9), 1)); waterNear.frustumCulled = false; waterNear.renderOrder = 2; scene.add(waterNear);
// the ring: rings of vertices spaced wider and wider out to the horizon, each knowing the depth under it (with one depth for the whole ring
// the shallows turned deep blue at its inner edge, a visible circle 300 m out)
const waterFar = (() => { const NA = 96, radii = [WSIZE / 2 - 1]; while (radii[radii.length - 1] < 60000) radii.push(radii[radii.length - 1] * 1.45);
  const pos = [], idx = []; for (const R of radii) for (let a = 0; a < NA; a++) pos.push(Math.cos(a / NA * 6.2832) * R, 0, Math.sin(a / NA * 6.2832) * R);
  for (let r = 0; r < radii.length - 1; r++) for (let a = 0; a < NA; a++) { const p = r * NA + a, q = r * NA + (a + 1) % NA; idx.push(p, q, p + NA, q, q + NA, p + NA); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.setAttribute("gh", new THREE.BufferAttribute(new Float32Array(pos.length / 3), 1)); g.setAttribute("lv", new THREE.BufferAttribute(new Float32Array(pos.length / 3).fill(-1e9), 1));
  const m = new THREE.Mesh(g, waterMat); m.frustumCulled = false; m.renderOrder = 2; scene.add(m); return m; })();
let waterAt = null;
// The near grid is re-centred every 30 m. Working out the fresh water's level at each of its ~15,000 points is slow (it is the land's own
// noise), so it is done a slice at a time over the next frames, into a spare copy, and the grid moves only when the copy is complete.
let waterJob = null;
function placeWater() { const cx = Math.round(P_.x / 30) * 30, cz = Math.round(P_.z / 30) * 30, p = waterNear.geometry.attributes.position, gh = waterNear.geometry.attributes.gh, lv = waterNear.geometry.attributes.lv;
  if ((!waterAt || waterAt[0] !== cx || waterAt[1] !== cz) && (!waterJob || waterJob.cx !== cx || waterJob.cz !== cz)) waterJob = { cx, cz, i: 0, G: new Float32Array(p.count), V: new Float32Array(p.count) };
  if (!waterJob) return; const J = waterJob, end = waterAt ? Math.min(p.count, J.i + 2500) : p.count;   // (all at once the first time)
  for (; J.i < end; J.i++) { const x = cx + p.getX(J.i), z = cz + p.getZ(J.i); J.G[J.i] = groundAt(x, z); J.V[J.i] = freshLevel(x, z); }
  if (J.i < p.count) return;
  waterAt = [J.cx, J.cz]; waterJob = null; waterNear.position.set(J.cx, 0, J.cz); waterFar.position.set(J.cx, 0, J.cz); gh.array.set(J.G); lv.array.set(J.V); gh.needsUpdate = true; lv.needsUpdate = true;
  const fp = waterFar.geometry.attributes.position, fg = waterFar.geometry.attributes.gh; for (let i = 0; i < fp.count; i++) fg.setX(i, baseH(J.cx + fp.getX(i), J.cz + fp.getZ(i))); fg.needsUpdate = true; }
const water = waterNear;   // (kept for anything that asks where the water is)
let SEA = 0, WL = 0;                                          // the sea level now (the tide); the water level where you are
// particles drifting in the water: organic flecks, silt ("marine snow")
const NSNOW = IS_HEADSET ? 500 : 1200, snowPos = new Float32Array(NSNOW * 3); for (let i = 0; i < NSNOW * 3; i++) snowPos[i] = (rnd() - 0.5) * 30;
const snow = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(snowPos, 3)), new THREE.PointsMaterial({ color: 0xc8c8b0, size: 0.03, transparent: true, opacity: 0.6 }));
snow.frustumCulled = false; scene.add(snow);

// ---------- you: a biologist with scuba gear ----------
const keys = {}; let yaw = START.yaw ?? -Math.PI / 2, pitch = -0.08, dragging = false, started = false, flying = false, fast = 0;
const P_ = { x: START.x, z: START.z, y: 0 }; yaw = START.yaw; P_.y = baseH(P_.x, P_.z);
const TANK = { bar: 200, litres: 12 }, PACE = [1, 3, 10, 30, 100, 400]; let swimming = false, depthNow = 0, maxDepth = 0, diveMin = 0;
const intro = document.getElementById("intro");
const HUD = document.createElement("div"); HUD.style.cssText = "position:fixed;left:14px;top:12px;z-index:2;background:rgba(12,24,28,.74);color:#e6f0ee;padding:10px 14px;border-radius:10px;font:13.5px/1.55 -apple-system,Helvetica,sans-serif;max-width:600px";
const MSG = document.createElement("div"); MSG.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2;background:rgba(12,24,28,.86);color:#e6f0ee;padding:12px 18px;border-radius:12px;font:15px/1.5 -apple-system,Helvetica,sans-serif;max-width:780px;display:none";
const JOURNAL = document.createElement("div"); JOURNAL.style.cssText = "position:fixed;right:14px;top:12px;z-index:2;background:rgba(12,24,28,.74);color:#e6f0ee;padding:10px 12px;border-radius:10px;font:12.5px/1.45 -apple-system,Helvetica,sans-serif;max-height:calc(100vh - 300px);overflow-y:auto;min-width:230px;max-width:290px";
const WRISTC = document.createElement("canvas"); WRISTC.width = 512; WRISTC.height = 400; WRISTC.style.cssText = "position:fixed;right:14px;bottom:14px;z-index:2;border-radius:14px;width:280px;height:219px;border:2px solid rgba(90,200,190,.6)";
document.body.append(HUD, MSG, JOURNAL, WRISTC);
let msgT = 0, msgText = "", vrDirty = true;
function say(t, secs = 14) { msgText = t; msgT = secs; MSG.innerHTML = t; MSG.style.display = "block"; vrDirty = true; }
// ---------- sound ----------
// A Devonian soundscape has no birdsong, no frogs and no insect song: nothing yet sang or called (stridulating insects, frogs and
// birds are all far later; whether fishes grunted, as many do today, is unknown, so none is invented). What there was: wind, the
// rustle of leafy branch systems, surf and lapping water, splashes, your own steps. All made here from filtered noise, no recordings.
const SOUND = (() => { let ctx = null, on = true, master, uw, beds = {}, noise, lastStep = null, gust = 0.5, gustT = 0, shoreR = 80, shoreT = 0, lapT = 0, shoreFresh = false;
  const noiseBuf = () => { const n = ctx.sampleRate * 3, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); let p = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; p = 0.97 * p + 0.03 * w; d[i] = w * 0.5 + p * 2.5; } return b; };   // white with some weight below
  const bed = (type, f, q) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.playbackRate.value = 0.8 + Math.random() * 0.4; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = ctx.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(uw); s.start(0, Math.random() * 2); return { g, fl }; };
  const level = (b, v, k = 0.08) => { b.v = v; b.g.gain.setTargetAtTime(v, ctx.currentTime, k); };
  // a short burst of filtered noise at a place: a splash, a step
  let steps = 0;
  function burst(x, y, z, { f = 900, q = 0.8, type = "bandpass", dur = 0.25, vol = 0.5, at = 0.005, pos = true } = {}) { if (!ctx || !on) return;
    const s = ctx.createBufferSource(); s.buffer = noise; s.playbackRate.value = 0.7 + Math.random() * 0.6; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = ctx.createGain(), t0 = ctx.currentTime; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + at); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    let out = g; if (pos) { const p = ctx.createPanner(); p.panningModel = "HRTF"; p.distanceModel = "inverse"; p.refDistance = 1.5; p.rolloffFactor = 1.2; p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; g.connect(p); out = p; }
    s.connect(fl).connect(g); out.connect(uw); s.start(0, Math.random() * 2); s.stop(t0 + dur + 0.05); }
  return {
    get on() { return on; },
    context() { return ctx; },
    levels() { return ctx ? { state: ctx.state, shoreR, ...Object.fromEntries(Object.entries(beds).map(([k, b]) => [k, +(b.v ?? 0).toFixed(3)])), steps }  : null; },   // (for checking)
    init() { if (ctx) { ctx.resume(); return; } const AL = new THREE.AudioListener(); camera.add(AL); ctx = AL.context; ctx.resume(); noise = noiseBuf();
      master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination); uw = ctx.createBiquadFilter(); uw.type = "lowpass"; uw.frequency.value = 18000; uw.connect(master);
      beds.wind = bed("bandpass", 420, 0.6); beds.rustle = bed("highpass", 3200, 0.5); beds.rain = bed("highpass", 2600, 0.3); beds.patter = bed("bandpass", 1100, 0.9); beds.surf = bed("lowpass", 650, 0.7); beds.under = bed("lowpass", 160, 0.7); },
    toggle() { on = !on; if (master) master.gain.setTargetAtTime(on ? 0.9 : 0, ctx.currentTime, 0.1); return on; },
    // thunder: after the flash, by its distance - a sharp crack close by, a long low rumble far off
    thunder(delay, km) { if (!ctx || !on) return; setTimeout(() => { const near = km < 2.5;
      burst(0, 0, 0, { type: "lowpass", f: near ? 400 : 160, q: 0.5, dur: 3 + km * 0.6, vol: 0.9 / Math.sqrt(km), at: near ? 0.01 : 0.4, pos: false });
      if (near) burst(0, 0, 0, { type: "highpass", f: 1800, q: 0.4, dur: 0.5, vol: 0.5, pos: false }); }, delay * 1000); },
    splash(x, y, z, size = 0.3) { burst(x, y, z, { f: 1400 - size * 600, q: 0.6, dur: 0.25 + size * 0.5, vol: 0.25 + size * 0.6 }); },
    step(dt, cam, under, t) { if (!ctx || !on || ctx.state !== "running") return;
      // the wind: gusting, stronger on high open ground, softer down among trees; leafy branches rustle with it
      gustT -= dt; if (gustT < 0) { gustT = 2 + Math.random() * 6; gust = (0.25 + Math.random() * 0.75) * (1 + 0.5 * WEATHER.rain + 1.4 * WEATHER.storm); }
      const g0 = groundAt(P_.x, P_.z), b = biomeAt(P_.x, P_.z), forest = b === "humid" || b === "river" ? 1 : b === "plain" ? 0.3 : 0, high = clampN((g0 - 2) / 30, 0, 1);
      level(beds.wind, under ? 0 : 0.05 + 0.16 * gust * (0.5 + 0.7 * high) * (1 - 0.5 * forest), 1.2); beds.wind.fl.frequency.setTargetAtTime(300 + 260 * gust, ctx.currentTime, 1);
      level(beds.rustle, under ? 0 : 0.11 * forest * gust * gust, 0.8);
      level(beds.rain, under ? 0.02 : 0.22 * WEATHER.rain * (0.8 + 0.4 * forest), 1); level(beds.patter, under ? 0 : 0.12 * WEATHER.rain * (forest ? 1.4 : 1), 1);   // rain: a hiss, and its patter on leaves
      // the shore: how far to the nearest water, looked up now and then; surf rises and falls with the swell
      shoreT -= dt; if (shoreT < 0) { shoreT = 0.6; shoreR = 120; for (const r of [1.5, 4, 9, 18, 35, 70, 120]) { for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; const qx = P_.x + Math.cos(a) * r, qz = P_.z + Math.sin(a) * r; if (groundAt(qx, qz) < waterLevel(qx, qz)) { shoreR = r; shoreFresh = freshLevel(qx, qz) > SEA; break; } } if (shoreR <= r) break; } }
      const sw = SITE.swell ?? 0.3, wave = 0.55 + 0.45 * Math.sin(t * 2 * Math.PI / 8) * Math.sin(t * 2 * Math.PI / 21 + 1), near = shoreR >= 120 ? 0 : clampN(1 - shoreR / 160, 0, 1) ** 1.5;   // (surf carries a long way)
      level(beds.surf, under ? 0.05 : shoreFresh ? 0 : (0.03 + 0.4 * sw) * near * wave, 0.4);   // (a river or pond has no surf, only lapping)
      lapT -= dt; if (!under && shoreR < 5 && lapT < 0) { lapT = 0.4 + Math.random() * 1.6; const a = Math.random() * 6.283; burst(P_.x + Math.cos(a) * shoreR, WL, P_.z + Math.sin(a) * shoreR, { f: 700 + Math.random() * 600, q: 1.2, dur: 0.35, vol: shoreFresh ? 0.08 : 0.12 + 0.2 * sw }); }   // water lapping at the edge
      // under water: the world above goes dull and distant, a low hum of moving water instead
      uw.frequency.setTargetAtTime(under ? 420 : 18000, ctx.currentTime, 0.15); level(beds.under, under ? 0.35 : 0, 0.3);
      // your steps: every ~0.7 m when walking on the ground - dry sand and gravel, crackling litter under trees, wet mud, splashing in shallows
      if (!lastStep) lastStep = [P_.x, P_.z]; const md = Math.hypot(P_.x - lastStep[0], P_.z - lastStep[1]);
      if (md > 3) lastStep = [P_.x, P_.z]; else if (md > 0.7 && !under && !flying) { lastStep = [P_.x, P_.z]; const wade = g0 < WL, wet = g0 < WL + 0.6;
        steps++; burst(P_.x, g0 + 0.05, P_.z, wade ? { f: 900, q: 0.5, dur: 0.35, vol: 0.35 } : forest > 0.5 && !wet ? { f: 2600, q: 0.7, dur: 0.12, vol: 0.28 } : wet ? { f: 380, q: 1.1, dur: 0.18, vol: 0.4 } : { f: 1500, q: 0.6, dur: 0.11, vol: 0.22 }); } } }; })();
function start() { SOUND.init(); if (started) return; started = true; intro?.classList.add("gone"); say(ENV.arrival, 22); }
addEventListener("keydown", e => { if (e.target?.tagName === "INPUT") return;   // (typing a name or a room code)
  keys[e.code] = true; start(); if (e.code === "KeyE") interact(); if (e.code === "KeyM") say(SOUND.toggle() ? "Sound on (M to turn off)." : "Sound off (M to turn on).", 3); if (e.code === "KeyF") flying = !flying; if (e.code === "Equal") fast = Math.min(5, fast + 1); if (e.code === "KeyT") toggleTravel(); if (e.code === "KeyH") { GUIDE.on = !GUIDE.on; localStorage.setItem("devonian_guide", GUIDE.on ? "on" : "off"); say(GUIDE.on ? "Field guide labels on (H to hide)." : "Field guide labels off (H to show).", 4); } if (e.code === "Minus") fast = Math.max(0, fast - 1); });
addEventListener("keyup", e => keys[e.code] = false);
let downAt = null; renderer.domElement.addEventListener("pointerdown", e => { dragging = true; downAt = [e.clientX, e.clientY]; start(); });
addEventListener("pointerup", e => { dragging = false; if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 5 && e.target === renderer.domElement) { const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1), camera); guideRay(rc.ray.origin, rc.ray.direction); } downAt = null; });
addEventListener("pointermove", e => { if (!dragging) return; yaw -= e.movementX * 0.004; pitch = clampN(pitch - e.movementY * 0.004, -1.5, 1.5); });
intro?.addEventListener("click", start);
// the wrist computer: date and time, the air (on land) or depth, water and tank (in the sea), and your species count
function drawWrist(g, W, H) { g.clearRect(0, 0, W, H); g.fillStyle = "rgba(8,20,24,.92)"; g.beginPath(); g.roundRect(0, 0, W, H, 26); g.fill();
  g.strokeStyle = "#5ac8be"; g.lineWidth = 4; g.stroke(); const t = (s, x, y, sz, col = "#e6f0ee", w = 400) => { g.fillStyle = col; g.font = `${w} ${sz}px -apple-system, Helvetica, sans-serif`; g.fillText(s, x, y); };
  const hh = Math.floor(clockH), mm = Math.floor((clockH % 1) * 60);
  t(`${ENV.dateLabel.replace("about ", "~").replace(" million years ago", " Ma")} · ${SITE.name.split(",")[0]}`, 22, 42, 26, "#9ae8de", 700); t(`${hh}:${String(mm).padStart(2, "0")} of a ${ENV.dayH}-hour day  ·  tide ${SEA >= 0 ? "+" : ""}${SEA.toFixed(1)} m`, 22, 78, 22);
  if (swimming || depthNow > 0.3) { const air = TANK.bar, low = air < 50;
    t(`depth ${depthNow.toFixed(1)} m  (max ${maxDepth.toFixed(1)})`, 22, 128, 34, "#ffffff", 700);
    t(`air tank ${Math.round(air)} bar${low ? "  · LOW: surface!" : ""}`, 22, 172, 30, low ? "#ff8a6a" : "#ffe9a8", 700);
    t(`water ${ENV.seaT} °C  ·  dive ${Math.floor(diveMin)} min`, 22, 212, 24);
    t(`pressure ${(1 + depthNow / 10.06).toFixed(2)} atm`, 22, 246, 22, "#a8c8c4"); }
  else { t(`air: O₂ ${ENV.O2pct}%  (est. ${ENV.O2range}; today 21%)`, 22, 128, 28, "#ffffff", 700); t(ENV.CO2text, 22, 168, 21, "#ffe9a8", 600);
    t(`air ${ENV.airT} °C  ·  sun ${Math.round(ENV.sunL * 100)}% of today's`, 22, 206, 22); t(`air tank ${Math.round(TANK.bar)} bar (a full tank is 200 bar)`, 22, 240, 22, "#a8c8c4"); }
  const hd = ((Math.round(-yawNow() * 180 / Math.PI) % 360) + 360) % 360; t(`heading ${hd}° ${["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(hd / 45) % 8]}`, 22, 290, 22);
  if (biomeNow) t(BIOMES[biomeNow][0], 300, 290, 20, "#ffe9a8", 600);
  t(NET.role ? `room ${NET.code}  ·  ${NET.conn?.open ? `with ${NET.otherName}${NET.av ? `, ${NET.av.dist.toFixed(0)} m away` : ""}` : "waiting for your partner"}` : `species identified: ${LOGGED.size}  ·  T: travel anywhere`, 22, 330, 22, "#9ae8de", 600);
  t(swimming ? "E: examine the nearest animal" : "walk into the sea to dive; E: examine", 22, 370, 18, "#7a9a98"); }
function yawNow() { const d = V3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())); return Math.atan2(-d.x, -d.z); }
// the species journal: an animal is logged when you examine it (E) close up
const ALLSP = [...FAUNA, ...FLORA], LOGGED = new Set(), PLACES_SEEN = new Set(); let biomeNow = null, biomeT = 0;
function drawJournal() { const byP = {}; for (const s of ALLSP) if (s.at[SITE_KEY] || LOGGED.has(s)) (byP[s.phylum] = byP[s.phylum] || []).push(s);
  JOURNAL.innerHTML = `<b>Environments</b> · ${PLACES_SEEN.size} of ${Object.keys(BIOMES).length}<br>` + Object.entries(BIOMES).map(([k, [n]]) => PLACES_SEEN.has(k) ? `<div data-b="${k}" style="padding-left:8px;cursor:pointer">✦ ${n}</div>` : `<div style="padding-left:8px;color:#5a7a78">· ?</div>`).join("") + `<div style="margin-top:8px"></div><b>Field notebook</b> · ${LOGGED.size} species identified<br><span style="color:#8ab0ac;font-size:11.5px">swim close to an animal and press E to examine it</span>` +
    Object.entries(byP).map(([p, L]) => `<div style="margin-top:5px;color:#9ae8de;font-weight:600">${p} <span style="color:#6a8a88;font-weight:400">${L.filter(s => LOGGED.has(s)).length}/${L.length}</span></div>` +
      L.map(s => LOGGED.has(s) ? `<div data-g="${ALLSP.indexOf(s)}" style="padding-left:8px;cursor:pointer">✦ <i>${s.genus}</i></div>` : `<div style="padding-left:8px;color:#5a7a78">· ${s.hint}</div>`).join("")).join(""); }
// travel between the places of this moment (the time machine hops across the globe, not through time)
function goSite(key) { waterAt = null; waterJob = null; applySite(key); START = findStart(); P_.x = START.x; P_.z = START.z; P_.y = baseH(P_.x, P_.z); yaw = START.yaw; if (renderer.xr.isPresenting) vrTurn = yaw; flying = false;
  for (const L of LEVELS) { L.ox = NaN; L.oz = NaN; } CELLS.clear(); lifeAt = null; floraAt0 = null; rocksAt = null; tracesAt = null; decalAt = null; litterAt = null; biomeNow = null; TANK.bar = 200; updateGround(P_.x, P_.z, 99); drawJournal();
  say(`<b>${SITE.name}</b> · ${SITE.where} · ${SITE.age}<br>${SITE.arrival}`, 30); }
// the travel panel: jump to any of the places, or click anywhere on the map of the land and sea around you
const TRAVEL = document.createElement("div"); TRAVEL.style.cssText = "position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:4;background:rgba(10,22,26,.95);color:#e6f0ee;padding:16px 18px;border-radius:14px;font:14px/1.5 -apple-system,Helvetica,sans-serif;display:none;box-shadow:0 20px 60px rgba(0,0,0,.5)";
const TBTN = document.createElement("button"); TBTN.textContent = "🌍 Travel (T)"; TBTN.style.cssText = "position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:3;padding:8px 16px;font:600 14px -apple-system,sans-serif;border:0;border-radius:10px;background:#2a6a66;color:#fff;cursor:pointer";
document.body.append(TRAVEL, TBTN); TBTN.onclick = e => { e.stopPropagation(); start(); toggleTravel(); };
const TMAP = document.createElement("canvas"); TMAP.width = TMAP.height = 420; TMAP.style.cssText = "width:420px;height:420px;border-radius:10px;cursor:crosshair;display:block;margin-top:8px";
let mapSpan = 40000;
function drawTravelMap() { const g = TMAP.getContext("2d"), N = 140, img = g.createImageData(N, N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = P_.x + (i / N - 0.5) * mapSpan, z = P_.z + (j / N - 0.5) * mapSpan, h = baseH(x, z), k = 4 * (j * N + i); let r, gg, b;
    if (h < 0) { const d = Math.min(1, -h / (60 * SG.deep)); r = 70 - 40 * d; gg = 140 - 70 * d; b = 150 - 40 * d; } else { const w = wetness(x, z); r = 190 - 60 * Math.min(1, h / 120) - 60 * Math.max(0, w - 0.5) * 4; gg = 160 - 50 * Math.min(1, h / 120) - 30 * Math.max(0, w - 0.5) * 4; b = 120 - 30 * Math.min(1, h / 120); }
    img.data[k] = r; img.data[k + 1] = gg; img.data[k + 2] = b; img.data[k + 3] = 255; }
  const tmp = document.createElement("canvas"); tmp.width = tmp.height = N; tmp.getContext("2d").putImageData(img, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(tmp, 0, 0, 420, 420);
  g.fillStyle = "#ff5a3a"; g.beginPath(); g.arc(210, 210, 6, 0, 6.283); g.fill(); g.fillStyle = "#fff"; g.font = "600 13px -apple-system,sans-serif"; g.fillText(`you · map ${mapSpan / 1000} km across · north is up · click anywhere to go there`, 10, 410); }
function toggleTravel() { if (TRAVEL.style.display !== "none") { TRAVEL.style.display = "none"; return; }
  TRAVEL.innerHTML = `<b style="font-size:17px">Travel</b> · about 380 million years ago (sites within ~±5 million years)<div style="color:#8ab0ac;font-size:12.5px">Jump to another place on Earth at this time, or click the map to go anywhere nearby. Everything is open; there is nothing to unlock.</div>` +
    Object.entries(SITES).map(([k, S]) => `<div data-s="${k}" style="padding:4px 8px;margin-top:3px;border-radius:7px;cursor:pointer;background:${k === SITE_KEY ? "#2a4a46" : "#16282c"}">${k === SITE_KEY ? "▸" : "⤳"} <b>${S.name}</b> <span style="color:#8ab0ac;font-size:12px">· ${S.age}</span></div>`).join("") +
    `<div style="margin-top:6px">Map: <button data-z="10000">10 km</button> <button data-z="40000">40 km</button> <button data-z="150000">150 km</button> &nbsp; <button data-x="1">close</button></div>`;
  TRAVEL.append(TMAP); drawTravelMap(); TRAVEL.style.display = "block"; }
TRAVEL.addEventListener("click", e => { e.stopPropagation(); const s = e.target.closest("[data-s]"); if (s) { TRAVEL.style.display = "none"; goSite(s.dataset.s); return; }
  if (e.target.dataset.z) { mapSpan = +e.target.dataset.z; drawTravelMap(); return; } if (e.target.dataset.x) { TRAVEL.style.display = "none"; return; }
  if (e.target === TMAP) { const r = TMAP.getBoundingClientRect(), x = P_.x + ((e.clientX - r.left) / r.width - 0.5) * mapSpan, z = P_.z + ((e.clientY - r.top) / r.height - 0.5) * mapSpan; TRAVEL.style.display = "none"; jumpTo(x, z); } });
function jumpTo(x, z) { waterAt = null; waterJob = null; P_.x = x; P_.z = z; const g = baseH(x, z), wl = waterLevel(x, z); P_.y = g < wl - 1.3 ? wl + 0.3 - camera.position.y : g; flying = false; lifeAt = null; rocksAt = null; tracesAt = null; decalAt = null; litterAt = null; updateGround(P_.x, P_.z, 99);
  floraAt0 = null; say(g < wl - 1.3 ? `You are floating at the surface, over ${(-g).toFixed(0)} m of water. Dive with C (or look down and swim).` : "You arrive on land.", 8); }
// the hand lens: an examined animal floats in front of you, magnified, turning slowly, until you look away or press E again
const LENS = new THREE.Group(); LENS.visible = false; camera.add(LENS); let lensT = 0;
const lensLight = new THREE.PointLight(0xffffff, 1.2, 2, 1); lensLight.position.set(0.2, 0.3, 0.2); LENS.add(lensLight);
const lensC = document.createElement("canvas"); lensC.width = 512; lensC.height = 96; const lensTex = new THREE.CanvasTexture(lensC); lensTex.colorSpace = THREE.SRGBColorSpace;
const lensLabel = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.06), new THREE.MeshBasicMaterial({ map: lensTex, transparent: true, depthTest: false, toneMapped: false, fog: false })); lensLabel.position.set(0, -0.15, 0); lensLabel.renderOrder = 21; LENS.add(lensLabel);
function showLens(sp) { while (LENS.children.length > 2) LENS.remove(LENS.children[2]); const L = LIFE.find(q => q.sp === sp) || FLIFE.find(q => q.fl === sp), size = sp.o.L ?? sp.o.H ?? sp.o.D ?? sp.o.R * 2, k = 0.22 / size;
  const m = new THREE.Mesh(L.im.geometry, L.im.material.clone()); m.material.fog = false; if (sp.glass) m.material.opacity = 0.5; m.scale.setScalar(k); const piv = new THREE.Group(); piv.add(m);
  const box = new THREE.Box3().setFromObject(m); m.position.sub(box.getCenter(V3(0, 0, 0))); LENS.add(piv); LENS.userData.piv = piv;
  if (L.comb) { const c = new THREE.Mesh(L.comb.geometry, L.comb.material); c.scale.setScalar(k); c.position.copy(m.position); piv.add(c); }
  if (L.lf) { const c = new THREE.Mesh(L.lf.geometry, L.lf.material); c.scale.setScalar(k); c.position.copy(m.position); piv.add(c); }
  const g = lensC.getContext("2d"); g.clearRect(0, 0, 512, 96); g.fillStyle = "rgba(8,20,24,.8)"; g.beginPath(); g.roundRect(0, 0, 512, 96, 16); g.fill();
  g.fillStyle = "#9ae8de"; g.font = "italic 600 34px -apple-system, Helvetica, sans-serif"; g.fillText(sp.genus.split(" ")[0], 18, 42);
  g.fillStyle = "#e6f0ee"; g.font = "26px -apple-system, Helvetica, sans-serif"; g.fillText(`shown ×${k >= 10 ? Math.round(k) : k.toFixed(1)}  ·  real length ${size >= 0.1 ? (size * 100).toFixed(0) : (size * 100).toFixed(1)} cm`, 18, 80); lensTex.needsUpdate = true;
  LENS.position.set(0, -0.02, -0.55); LENS.visible = true; lensT = 22; }
function speciesCard(sp, first) { const G = GROUPS[sp.phylum] || {}; return `<b><i>${sp.genus}</i></b> <span style="color:#9ae8de">· ${G.formal || sp.phylum}</span>${first ? " · <b>new to your journal</b>" : ""}<br>${sp.text}${G.kin ? `<br><span style="color:#bfe8c8">🧬 ${G.kin}</span>` : ""}${G.col ? `<br><span style="color:#a8b8b4;font-size:13px">🎨 ${G.col}</span>` : ""}`; }
JOURNAL.addEventListener("click", e => { const ss = e.target.closest("[data-s]"); if (ss) { e.stopPropagation(); start(); goSite(ss.dataset.s); return; } const bb = e.target.closest("[data-b]"); if (bb) { e.stopPropagation(); const [n, tx] = BIOMES[bb.dataset.b]; say(`<b>${n}</b> · ${tx}`, 20); return; } const d = e.target.closest("[data-g]"); if (!d) return; e.stopPropagation(); const sp = ALLSP[+d.dataset.g]; showLens(sp); say(speciesCard(sp, false), 32); });
function nearestPlant(r) { const c = camera.getWorldPosition(V3(0, 0, 0)), m = new THREE.Matrix4(), p = V3(0, 0, 0); let best = null, bd = r;
  for (const F of FLIFE) for (let i = 0; i < F.im.count; i++) { F.im.getMatrixAt(i, m); p.setFromMatrixPosition(m); const d = Math.hypot(p.x - c.x, p.z - c.z); if (d < bd) { bd = d; best = F.fl; } } return best ? { sp: best } : null; }
// the finds near you: things worth stopping for (each has its own reach: you notice a giant tree from farther off than a trackway)
function nearestFind() { const c = camera.getWorldPosition(V3(0, 0, 0)), m = new THREE.Matrix4(), p = V3(0, 0, 0); let best = null, bd = 1e9;
  for (const F of FLIFE) { if (!F.fl.find) continue; const R = F.fl.near ?? 5; for (let i = 0; i < F.im.count; i++) { F.im.getMatrixAt(i, m); p.setFromMatrixPosition(m); const d = Math.hypot(p.x - c.x, p.z - c.z); if (d < R && d < bd) { bd = d; best = F.fl; } } }
  return best ? { sp: best } : null; }
const NOTICED = new Set();
function interact() { if (!started) return start(); if (CARD.G.visible) { closeCard(); return; } if (LENS.visible) { LENS.visible = false; return; } const nf = swimming ? null : nearestFind();   // something you have come upon and not yet looked at comes first
  const s = (nf && !LOGGED.has(nf.sp) ? nf : null) || nearestAnimal(swimming ? 3.5 : 2.5) || nf || (!swimming ? nearestPlant(4) : null);
  if (s) { const first = !LOGGED.has(s.sp); LOGGED.add(s.sp); drawJournal(); showLens(s.sp); say(speciesCard(s.sp, first), 32); return; }
  say(swimming ? "No animal close enough to examine. Look along the seafloor and in the water around you; many are only a few centimetres long." : ENV.landNote, 14); }

// ---------- the field guide: labels on the plants and animals around you ----------
// The nearest of each kind in front of you gets corner brackets sized to it, a leader line, and a card: its name, its group, what it is
// and how big. Anything not yet in your journal is marked NEW, so finding and examining things (E) is still yours to do. Labels are not
// drawn through hills. H turns the guide off and on (in the headset: click the right thumbstick).
const GUIDE = { on: localStorage.getItem("devonian_huide") !== "off", slots: [], t: 0 };
const FISHG = [CH];
const guideColour = ph => ph === PT || ph === AL || ph === MB ? "#a6ec8a" : ph === FD ? "#ffe07a" : ph === LA ? "#ffb070" : FISHG.includes(ph) ? "#8fe4ff" : "#ffcf7a";
const BRT = (() => { const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"); g.strokeStyle = "#ffffff"; g.lineWidth = 10; g.lineCap = "round";
  g.shadowColor = "rgba(0,0,0,0.8)"; g.shadowBlur = 8;
  for (const [x, y, sx, sy] of [[14, 14, 1, 1], [242, 14, -1, 1], [14, 242, 1, -1], [242, 242, -1, -1]]) { g.beginPath(); g.moveTo(x, y + sy * 54); g.lineTo(x, y); g.lineTo(x + sx * 54, y); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const sizeWords = m => m >= 1 ? `${m < 10 ? m.toFixed(1) : Math.round(m)} m` : m >= 0.01 ? `${Math.round(m * 100)} cm` : `${Math.max(1, Math.round(m * 1000))} mm`;
function guideSlot() { const c = document.createElement("canvas"); c.width = 1024; c.height = 300; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const mk = m => { const o = new THREE.Sprite(m); o.visible = false; scene.add(o); return o; }, sm = map => new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false });
  const card = mk(sm(t)); card.center.set(0, 0.5); card.renderOrder = 31;
  const br = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(16 * 3), 3)), new THREE.LineBasicMaterial({ transparent: true, depthTest: false, fog: false, toneMapped: false }));
  br.renderOrder = 30; br.frustumCulled = false; br.visible = false; scene.add(br);   // the corner brackets: thin lines (a stretched texture made thick bars up close)
  const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(0, 0, 0), V3(0, 0, 0)]), new THREE.LineBasicMaterial({ transparent: true, depthTest: false, fog: false, toneMapped: false }));
  ln.renderOrder = 30; ln.frustumCulled = false; ln.visible = false; scene.add(ln);
  return { c, t, card, br, ln, key: "", a: 0, it: null, on: false }; }
// the card: name (in italics when it is a Latin name), its group in the group's colour, what it is and its size; a NEW badge until examined
function drawCard(S, it) { const sp = it.sp, isNew = !LOGGED.has(sp), key = sp.genus + "|" + isNew + "|" + it.sizeTxt; if (S.key === key) return; S.key = key;
  const g = S.c.getContext("2d"), col = guideColour(sp.phylum), latin = /^[A-Z][a-z]+( [a-z]+)?$/.test(sp.genus), det = sp.hint + (it.sizeTxt ? "  ·  " + it.sizeTxt : ""), grp = sp.phylum || "";
  const nameFont = `${latin ? "italic " : ""}600 64px Georgia, serif`, small = "500 34px -apple-system, Helvetica, sans-serif";
  g.clearRect(0, 0, 1024, 300); g.font = nameFont; const w1 = g.measureText(sp.genus).width + (isNew ? 230 : 0); g.font = small; const w2 = Math.max(g.measureText(grp).width, g.measureText(det).width);
  const W = Math.min(1012, Math.max(w1, w2) + 76);
  g.fillStyle = "rgba(6,14,18,0.78)"; g.beginPath(); g.roundRect(6, 22, W, 256, 24); g.fill(); g.strokeStyle = col + "99"; g.lineWidth = 3; g.stroke();
  g.fillStyle = col; g.beginPath(); g.roundRect(6, 22, 14, 256, [24, 0, 0, 24]); g.fill();
  g.fillStyle = "#fff3da"; g.font = nameFont; g.fillText(sp.genus, 42, 104, isNew ? 700 : 960);
  if (isNew) { const x = 42 + Math.min(g.measureText(sp.genus).width, 700) + 22; g.fillStyle = col; g.beginPath(); g.roundRect(x, 56, 196, 56, 28); g.fill();
    g.fillStyle = "#081418"; g.font = "700 28px -apple-system, Helvetica, sans-serif"; g.fillText("NEW · press E", x + 14, 94); }
  g.fillStyle = col; g.font = "600 34px -apple-system, Helvetica, sans-serif"; g.fillText(grp, 42, 168, 960);
  g.fillStyle = "#d6e2e0"; g.font = small; g.fillText(det, 42, 232, 960); S.t.needsUpdate = true; }
// not through a hill: a few points along the sight line must be clear of the ground
const guideClear = (cam, p) => { for (const f of [0.25, 0.5, 0.75]) { const x = cam.x + (p.x - cam.x) * f, y = cam.y + (p.y - cam.y) * f, z = cam.z + (p.z - cam.z) * f; if (baseH(x, z) > y + 0.2) return false; } return true; };
// which to label: the nearest individual of each kind within its reach (bigger things are labelled from farther off), in front of you
function guidePick() { const cam = camera.getWorldPosition(V3(0, 0, 0)), fwd = camera.getWorldDirection(V3(0, 0, 0)), best = new Map(), m = new THREE.Matrix4(), p = V3(0, 0, 0), under = depthNow > 0.05;
  const consider = (sp, x, y, z, size, w, h, ref, R, sizeTxt) => { const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z, d = Math.hypot(dx, dy, dz); if (d > R || d < 0.25) return;
    if ((dx * fwd.x + dy * fwd.y + dz * fwd.z) / d < 0.62) return; const sc = d / R, b = best.get(sp); if (!b || sc < b.sc) best.set(sp, { sp, pos: V3(x, y, z), size, w, h, ref, d, sc, sizeTxt }); };
  for (const a of ACTIVE) { if (a.px === undefined) continue; const sp = a.L.sp, L = (sp.o.L ?? sp.o.H ?? sp.o.D ?? 0.1) * a.s; if (under && sp.at?.[SITE_KEY]?.land) continue;
    consider(sp, a.px, a.py + (sp.habit === "crawl" || sp.habit === "sessile" || sp.habit === "burrow" ? L * 0.15 : 0), a.pz, L, L, L * 0.6, a, clampN(3 + L * 12, 3.5, under ? 14 : 9), sp.sizeNote ?? `${sizeWords(L)} ${sp.o.L ? "long" : "tall"}`); }
  if (!under) for (const F of FLIFE) { const fl = F.fl, H0 = fl.o.H ?? 1; for (let i = 0; i < F.im.count; i++) { F.im.getMatrixAt(i, m); p.setFromMatrixPosition(m); const s = Math.hypot(m.elements[4], m.elements[5], m.elements[6]), H = H0 * s;
      consider(fl, p.x, p.y + H * 0.5, p.z, H, Math.max(H * (H > 3 ? 0.45 : 1), 0.5), Math.max(H, 0.4), null, clampN(6 + H * 1.6, 6, 50), fl.phylum === FD || H < 0.3 ? "" : `${sizeWords(H)} tall`); } }
  return [...best.values()].filter(it => guideClear(cam, it.pos)).sort((a, b) => a.sc - b.sc).slice(0, IS_HEADSET ? 5 : 7); }
const _hq = new THREE.Quaternion(), _hr = V3(0, 0, 0), _hu = V3(0, 0, 0), _hc = V3(0, 0, 0), _hp = V3(0, 0, 0);
function guideStep(dt) { if (!GUIDE.slots.length) for (let k = 0; k < 8; k++) GUIDE.slots.push(guideSlot());
  GUIDE.t -= dt; if (GUIDE.t <= 0) { GUIDE.t = 0.3; const pick = GUIDE.on && !CARD.G.visible ? guidePick() : [];   // (put away while a card is open)
    for (const S of GUIDE.slots) S.on = false;
    for (const it of pick) { let S = GUIDE.slots.find(S => S.it && S.it.sp === it.sp) || GUIDE.slots.find(S => !S.it) || GUIDE.slots.find(S => S.a < 0.05);   // a kind keeps its card
      if (!S) continue; if (!S.it || S.it.sp !== it.sp) S.key = ""; S.it = it; S.on = true; drawCard(S, it); } }
  const cam = camera.getWorldPosition(_hc), q = camera.getWorldQuaternion(_hq), right = _hr.set(1, 0, 0).applyQuaternion(q), up = _hu.set(0, 1, 0).applyQuaternion(q), vr = renderer.xr.isPresenting;
  const P = camera.projectionMatrix.elements, placed = [];
  for (const S of GUIDE.slots.slice().sort((a, b) => (a.it?.d ?? 1e9) - (b.it?.d ?? 1e9))) {
    S.a = clampN(S.a + (S.on ? 1 : -1) * dt * 5, 0, 1); if (S.a <= 0 && !S.on) S.it = null; const show = !!S.it && S.a > 0.01;
    S.card.visible = S.br.visible = S.ln.visible = show; if (!show) continue;
    const it = S.it; if (it.ref) it.pos.set(it.ref.px, it.ref.py + (it.ref.L.sp.habit === "crawl" || it.ref.L.sp.habit === "sessile" || it.ref.L.sp.habit === "burrow" ? it.size * 0.15 : 0), it.ref.pz);
    const d = it.pos.distanceTo(cam), ch = d * (vr ? 0.075 : 0.105), cw = ch * 1024 / 300, col = guideColour(it.sp.phylum);   // big enough to read
    const bw = Math.min(Math.max(it.w * 0.58, d * 0.025), d * 0.4), bh = Math.min(Math.max(it.h * 0.58, d * 0.025), d * 0.4), arm = Math.min(bw, bh) * 0.4, bp = S.br.geometry.attributes.position; let bi = 0;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const c = it.pos.clone().addScaledVector(right, sx * bw).addScaledVector(up, sy * bh), ex = c.clone().addScaledVector(right, -sx * arm), ey = c.clone().addScaledVector(up, -sy * arm);
      for (const p of [c, ex, c, ey]) bp.setXYZ(bi++, p.x, p.y, p.z); } bp.needsUpdate = true; S.br.material.color.set(col);
    const anchor = _hp.copy(it.pos).addScaledVector(right, bw + ch * 0.45).addScaledVector(up, Math.min(bh, ch * 1.4) * 0.6 + ch * 0.3);
    // keep the cards from lying on top of one another: compare them where they fall on the screen, and lift a card clear of any below it
    for (let k = 0; k < 4; k++) { const v = anchor.clone().sub(cam), z = Math.max(0.1, -v.dot(right.clone().cross(up))), sx = v.dot(right) / z * P[0], sy = v.dot(up) / z * P[5], hw = cw / z * P[0], hh = ch / z * P[5];
      const hit = placed.find(r => sx < r.x + r.w && sx + hw > r.x && Math.abs(sy - r.y) < (hh + r.h) * 0.55); if (!hit) { placed.push({ x: sx, y: sy, w: hw, h: hh }); break; }
      anchor.addScaledVector(up, ((hit.y + (hh + hit.h) * 0.56) - sy) / P[5] * z); if (k === 3) placed.push({ x: sx, y: sy, w: hw, h: hh }); }
    S.card.position.copy(anchor); S.card.scale.set(cw, ch, 1);
    const a = S.ln.geometry.attributes.position, c0 = it.pos.clone().addScaledVector(right, bw * 0.92).addScaledVector(up, bh * 0.6);
    a.setXYZ(0, c0.x, c0.y, c0.z); a.setXYZ(1, anchor.x, anchor.y, anchor.z); a.needsUpdate = true; S.ln.material.color.set(col);
    S.card.material.opacity = S.a; S.br.material.opacity = S.a * 0.95; S.ln.material.opacity = S.a * 0.75; } }
// ---------- the specimen card: click a label (or point at it and pull the trigger) to open it ----------
// It stands still where it opened, in front of you, with the plant or animal turning slowly beside it: what it was, what fossils of it
// have been found and what they showed, its living relatives, and what is guessed. Click it again, press E, or walk away, and it closes.
// What the fossils are: who found or named them, where, and what they revealed. Where the details are uncertain the note says less, not more.
// When each lived: first and last appearance in the rocks (GTS2020 ages), whether its line survives, its wider group's span, and more about it.
// Compiled from the Paleobiology Database and Wikipedia; where a record is doubtful the entry says so. f/l/gf/gl: million years ago (0 = still living).
const RANGES = {"Hallucigenia fortis": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only); genus also ~518 Ma", "last": "Species: Stage 3, ~518 Ma; genus to the Wuliuan, ~507 Ma (H. sparsa, Burgess Shale)", "status": "Extinct — hallucigeniids are last known from Carbonotubulus in the Carboniferous Mazon Creek beds, ~309 Ma; if they are early velvet-worm relatives, as many studies find, their closest living kin are the velvet worms (Onychophora).", "group": "Hallucigeniid lobopodians (probable stem-group velvet worms), ~518-309 Ma", "more": "A slender lobopodian about 1-3 cm long (the genus ranges 0.5-5.5 cm), with up to ten pairs of soft legs, the back ones clawed, and seven pairs of stiff spines along its back. Its rounded head distinguishes it from the Burgess Shale H. sparsa. Its diet is unknown: clinging to and feeding on sponges has been suggested but never demonstrated.", "f": 518, "l": 507, "gf": 518, "gl": 309}, "Microdictyon sinicum": {"first": "Species: Cambrian Stage 3, ~518 Ma; genus (as loose plates) from Cambrian Stage 2, ~525 Ma", "last": "Species: Stage 3, ~518 Ma; genus (loose plates) into the Miaolingian, ~500 Ma (latest records approximate)", "status": "Extinct — Microdictyon's plates vanish from the record by ~500 Ma; the wider lobopodian lineage survives in velvet worms, water bears and arthropods.", "group": "Armoured lobopodians (an informal grade of 'legged worms' with paired back plates or spines); Microdictyon-type plates ~525-500 Ma", "more": "A lobopodian up to about 7.7 cm long, with ten pairs of clawed legs and nine pairs of oval, net-patterned plates on its flanks above the legs. The claws seem better suited to gripping than walking, and it may have scavenged carcasses, though proposed links with Eldonia and Cricocosmia remain speculative. Its tiny mesh-like plates are one of the most widespread Cambrian 'small shelly fossils'.", "f": 525, "l": 500, "gf": 525, "gl": 500}, "Luolishania longicruris": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Stage 3, ~518 Ma", "status": "Extinct — luolishaniids are last known from the middle Cambrian (Wuliuan), ~506 Ma; one 2023 study (Kihm et al.) suggests water bears (tardigrades) descend from close relatives.", "group": "Luolishaniid lobopodians (with Collinsium, Ovatiovermis, Acinocricus and Facivermis), ~518-506 Ma", "more": "A tiny, slim lobopodian with sixteen pairs of legs; the first five pairs are long and spiny, forming a filter basket to sieve food from the water, while the hind legs carry claws for gripping. Most specimens are under 1 cm long (about 7 mm in the main redescription). It gave its name to the luolishaniids, a family of suspension-feeding lobopodians.", "f": 518, "l": 518, "gf": 518, "gl": 506}, "Onychodictyon ferox": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Stage 3, ~518 Ma", "status": "Extinct — the armoured lobopodian grade had vanished by ~500 Ma; the wider lobopodian lineage survives in velvet worms, water bears and arthropods.", "group": "Armoured lobopodians (an informal grade of 'legged worms' with paired back plates or spines); Microdictyon-type plates ~525-500 Ma", "more": "A lobopodian up to about 7 cm long, with pairs of spiny back plates, a body covered in fleshy papillae and paired curved claws on each leg, probably used for climbing or gripping. Its head carried a proboscis with the mouth at the tip, a pair of simple eyes and short, branched feeler-like appendages. It helps show how the panarthropod head began, from a single eye-bearing segment.", "f": 518, "l": 518, "gf": 525, "gl": 500}, "Paucipodia inermis": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Stage 3, ~518 Ma (PBDB lists a possible younger Stage 4 record for the genus, unverified)", "status": "Extinct — smooth-bodied lobopodians lasted until Helenodora in the Carboniferous Mazon Creek beds, ~309 Ma; their descendants include velvet worms, water bears and arthropods.", "group": "Unarmoured ('smooth') lobopodians, an informal early grade, ~521-309 Ma", "more": "A soft, unarmoured lobopodian with few legs (nine pairs (not confirmed)), each ending in a pair of claws, and no plates or spines — hence inermis, 'unarmed'. Length estimates vary; the card's 10 cm is at the top end of what is reported (not confirmed). It may have scavenged on the seabed, but its diet has not been shown directly. Phylogenetic studies find it close to Helenodora from the Carboniferous.", "f": 518, "l": 518, "gf": 521, "gl": 309}, "Cardiodictyon catenulum": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Stage 3, ~518 Ma", "status": "Extinct — the armoured lobopodian grade had vanished by ~500 Ma; the wider lobopodian lineage survives in velvet worms, water bears and arthropods.", "group": "Armoured lobopodians (an informal grade of 'legged worms' with paired back plates or spines); Microdictyon-type plates ~525-500 Ma", "more": "A small lobopodian (roughly 1-2.5 cm (not confirmed)) with about 25 pairs of clawed legs, each pair under a pair of small heart-shaped back plates, hence its name. In 2022 traces of a brain in three parts were reported in its smooth, unsegmented head. That interpretation has been challenged, so whether its nerve tissue really is preserved is debated.", "f": 518, "l": 518, "gf": 525, "gl": 500}, "Diania cactiformis": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Stage 3, ~518 Ma", "status": "Extinct — non-velvet-worm lobopodians were gone by the late Carboniferous, ~309 Ma; their descendants include velvet worms, water bears and arthropods.", "group": "Lobopodians (an informal grade of 'legged worms' ancestral to velvet worms, water bears and arthropods), ~525-309 Ma", "more": "The 'walking cactus': a lobopodian up to about 6 cm long with ten pairs of robust legs bristling with spines, carried on a slender body. Its legs end without claws. It was first claimed to have hardened, jointed, arthropod-like legs, but restudies found only soft rings like those of other lobopodians, and its place in the family tree is unresolved.", "f": 518, "l": 518, "gf": 525, "gl": 309}, "Facivermis yunnanicus": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only); genus also includes F. longiusula, same age", "last": "Stage 3, ~518 Ma", "status": "Extinct — luolishaniids are last known from the middle Cambrian (Wuliuan), ~506 Ma.", "group": "Luolishaniid lobopodians (with Luolishania, Collinsium, Ovatiovermis and Acinocricus), ~518-506 Ma", "more": "A worm-like lobopodian up to about 9 cm long, with five pairs of spiny arms at the front, a long legless body and a swollen hind end with rows of hooks. It lived in a tube in the mud, anchored by its hooked rear, holding up its arms to sieve food from the water. It had lost its hind legs, an extreme case of a legged animal turning back into a worm-like filter feeder.", "f": 518, "l": 518, "gf": 518, "gl": 506}, "Jianshanopodia decora": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Stage 3, ~518 Ma", "status": "Extinct — siberiid lobopodians are not known after the early Cambrian (Siberion, Siberia, ~513 Ma); their wider lineage led to radiodonts and true arthropods.", "group": "Siberiid 'gilled lobopodians' (Siberion, Megadictyon, Jianshanopodia), part of the arthropod stem lineage, ~518-513 Ma", "more": "A large lobopodian, probably over 20 cm long (estimated from incomplete fossils), with grasping front appendages bearing wedge-shaped plates, a mouth ringed with tooth-like plates, and paired digestive glands along its gut. Its legs carried tree-like branches rather than claws, and its tail formed a fan of three flaps. It was probably a predator or scavenger and helps link lobopodians to radiodonts such as Anomalocaris.", "f": 518, "l": 518, "gf": 518, "gl": 513}, "Megadictyon haikouensis": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Stage 3, ~518 Ma", "status": "Extinct — siberiid lobopodians are not known after the early Cambrian (Siberion, Siberia, ~513 Ma); their wider lineage led to radiodonts and true arthropods.", "group": "Siberiid 'gilled lobopodians' (Siberion, Megadictyon, Jianshanopodia), part of the arthropod stem lineage, ~518-513 Ma", "more": "One of the largest Chengjiang lobopodians, possibly up to about 20 cm long (excluding appendages), with a pair of robust spiny front appendages ending in claws. Its mouth was ringed by layers of plates and teeth like a radiodont's, and paired digestive glands lined its gut. It was probably a predator, and it is seen as a step toward radiodonts and arthropods.", "f": 518, "l": 518, "gf": 518, "gl": 513}, "Cricocosmia jinningensis": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Stage 3, ~518 Ma", "status": "Extinct — palaeoscolecid-type worms vanish after the Silurian, ~423 Ma; their nearest living relatives are the priapulid (penis) worms.", "group": "Palaeoscolecid-type worms (Palaeoscolecidomorpha), stem-group priapulids, ~525-423 Ma; its family, the cricocosmiids, is known only from Chengjiang", "more": "A burrowing worm a few cm long (up to ~8 cm (not confirmed)) with a spiny, eversible proboscis and a ringed trunk carrying one pair of spiny plates on each ring, plus small paired projections underneath. Those plates and projections recall lobopodian plates and legs, but analyses suggest the resemblance is convergent and that it is a stem-group priapulid. It is one of the commonest animals at Chengjiang.", "f": 518, "l": 518, "gf": 525, "gl": 423}, "Maotianshania cylindrica": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Stage 3, ~518 Ma", "status": "Extinct — palaeoscolecid-type worms vanish after the Silurian, ~423 Ma; their nearest living relatives are the priapulid (penis) worms.", "group": "Palaeoscolecid-type worms (Palaeoscolecidomorpha), stem-group priapulids, ~525-423 Ma", "more": "A thin, cylindrical burrowing worm up to about 4 cm long and 2 mm wide, finely ringed, with a spiny, hooked proboscis, a toothed pharynx and two hooks at the tail. Unlike its relatives it lacks plates on its trunk. It is relatively common.", "f": 518, "l": 518, "gf": 525, "gl": 423}, "Mafangscolex sinensis": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Stage 3, ~518 Ma", "status": "Extinct — palaeoscolecid-type worms vanish after the Silurian, ~423 Ma; their nearest living relatives are the priapulid (penis) worms.", "group": "Palaeoscolecid-type worms (Palaeoscolecidomorpha), stem-group priapulids, ~525-423 Ma", "more": "A slender burrowing worm (roughly 5-10 cm (not confirmed)) whose ringed body was covered in tiny plates and platelets, with a spiny proboscis that could be turned inside out to grip the mud and seize food. It is a 'true' palaeoscolecid, the group whose microscopic plates are scattered through Cambrian rocks worldwide. It is one of the commoner worms at Chengjiang.", "f": 518, "l": 518, "gf": 525, "gl": 423}, "Selkirkia elongata": {"first": "Species: Cambrian Stage 3, ~518 Ma; genus from the same time (Chengjiang)", "last": "Species: Stage 3, ~518 Ma (Chengjiang only); genus into the Early Ordovician, ~478 Ma (S. tsering, Morocco)", "status": "Extinct — Selkirkia's tube-dwelling line is gone; priapulid worms survive today (about 20 living species).", "group": "Priapulid worms and their Cambrian stem relatives ('archaeopriapulids'); scalidophoran worms from ~535 Ma, priapulids still live today", "more": "A spiny-snouted worm that lived in a tapering organic tube a few cm long, standing upright in the mud and pushing out its spiny proboscis to feed. Chengjiang Selkirkia guts suggest it ate both mud and other animals, a generalist rather than a pure predator. The genus is best known from the Burgess Shale (S. columbia), and in 2024 was found to have survived into the Ordovician.", "f": 518, "l": 478, "gf": 535, "gl": 0}, "Sicyophorus": {"first": "Species (S. rara): Cambrian Stage 3, ~518 Ma", "last": "Species: Stage 3, ~518 Ma (Chengjiang); genus possibly to ~514 Ma (Xiaoshiba/Hongjingshao Fm record)", "status": "Extinct — this genus; priapulid worms survive today.", "group": "Priapulid worms and their Cambrian stem relatives ('archaeopriapulids'); scalidophoran worms from ~535 Ma, priapulids still live today", "more": "Sicyophorus rara is a small archaeopriapulid: a sausage-shaped worm with a spiny, eversible proboscis and an annulated trunk, living in and on the mud. Its length is usually given as a few cm (not confirmed). It is a stem relative of living priapulids, not a member of the modern group.", "f": 518, "l": 514, "gf": 535, "gl": 0}, "Diandongia pista": {"first": "Species: Cambrian Stage 3, ~518 Ma", "last": "Species: Stage 4, ~511 Ma (Guanshan biota); also reported from India and Australia (not confirmed)", "status": "Extinct — this genus; lingulate brachiopods survive today (Lingula, Discinisca).", "group": "Lingulate brachiopods (phosphate-shelled), ~530 Ma to today", "more": "A rounded brachiopod about 1-2 cm across with a strong phosphatic shell, anchored by a slender stalk (pedicle) pushed into the mud while the shell sat on the surface. It is so common that its shells often served as homes for other animals: young brachiopods (Longtancunella) and the cone-tubes Archotuba grew on living shells. In one large census near Haikou it was the third most common animal (18% of specimens).", "f": 518, "l": 511, "gf": 530, "gl": 0}, "Lingulellotreta malongensis": {"first": "Species: Cambrian Stage 3, ~518 Ma", "last": "Species: Stage 4, ~511 Ma (Guanshan; also Kazakhstan); genus to ~509 Ma", "status": "Extinct — this genus; lingulid brachiopods survive today (Lingula, Glottidia).", "group": "Lingulid brachiopods (Lingulida), ~530 Ma to today", "more": "A small, tongue-shaped brachiopod about 1 cm long, with a long fleshy stalk (pedicle) emerging through a hole in the shell. Its soft parts (feeding tentacles, bristles, gut) are often preserved. Study of its shell interior suggests it lived on the seafloor anchored by the stalk, not burrowing like modern Lingula.", "f": 518, "l": 509, "gf": 530, "gl": 0}, "Heliomedusa orienta": {"first": "Species: Cambrian Stage 3, ~518 Ma", "last": "Species: Stage 4, ~510 Ma (Guanshan and Balang biotas)", "status": "Extinct — this genus; brachiopods survive today.", "group": "Brachiopods (lamp shells), ~530 Ma to today (exact branch debated)", "more": "A rounded, flattish brachiopod a few cm across, famous for preserving the fringe of bristles (setae) around the shell edge and its feeding organ (lophophore). Its name means 'oriental sun jellyfish' because it was first mistaken for a jellyfish. Where it fits among brachiopods is still argued: a discinid relative of Lingula, a stem brachiopod near the mickwitziids, or something else.", "f": 518, "l": 510, "gf": 530, "gl": 0}, "Longtancunella chengjiangensis": {"first": "Species: Cambrian Stage 3, ~518 Ma", "last": "Species: Stage 3, ~518 Ma (Chengjiang only); genus to ~514 Ma (a second species from the Hongjingshao Formation)", "status": "Extinct — this genus; rhynchonelliform brachiopods survive today.", "group": "Rhynchonelliform ('articulate') brachiopods and their stem relatives, ~525 Ma to today", "more": "A small, soft-shelled brachiopod about 1 cm across that lived in clusters of around a dozen, attached by stout stalks to the same object, including the shells of Diandongia. First described as a lingulid, it is now seen as an early relative of the hinged, calcareous-shelled brachiopods. Its pedicle is unlike that of living brachiopods.", "f": 518, "l": 514, "gf": 525, "gl": 0}, "Linevitus": {"first": "Genus: early Cambrian, ~525 Ma; Chengjiang records (Stage 3, ~518 Ma) of 'Linevitus' are under revision", "last": "Genus: Wuliuan, ~505 Ma", "status": "Extinct — hyoliths died out by the end-Permian mass extinction, ~252 Ma.", "group": "Hyoliths, cone-shelled animals with a lid, ~536 to ~252 Ma (affinity debated: brachiopod relatives or other lophotrochozoans)", "more": "A hyolithid hyolith: a cone-shaped shell 1-4 cm long with a lid (operculum) and two curved struts (helens) that may have propped the shell or held the feeding tentacles above the mud. The best soft-bodied 'Linevitus' with helens are from the younger Guanshan biota; the Chengjiang hyolith once called Linevitus opimus is now Triplicatella opimus, an orthothecid with no helens, and the common Chengjiang 'Ambrolinevitus' is now Paramicrocornus, also without helens. Whether hyoliths are brachiopod relatives is debated.", "f": 525, "l": 505, "gf": 536, "gl": 251.9}, "Leptomitus teretiusculus": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang); genus also from Stage 3", "last": "Species: possibly into Stage 4, ~511 Ma (PBDB); genus to the Drumian-Guzhangian, ~500 Ma (e.g. L. lineatus, Burgess Shale)", "status": "Extinct — this genus and its family (Leptomitidae, 'protomonaxonid' sponges) are long gone; sponges survive today.", "group": "Demosponges (Demospongiae); sponge body fossils are secure from the earliest Cambrian (~535 Ma), older claims are debated; still living", "more": "A slender, thin-walled tube sponge with long needle-like spicules running up its wall, rooted in the mud and pumping water through its body to filter out bacteria and food particles. Large specimens reached tens of centimetres, among the tallest sponges at Chengjiang (upper size unverified). Leptomitids are 'protomonaxonids', an early sponge group whose exact place relative to living demosponges is still debated.", "f": 518, "l": 500, "gf": 535, "gl": 0}, "Choia xiaolantianensis": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only); genus from Stage 3 (PBDB lists a possible older record (not confirmed))", "last": "Species: ~518 Ma; genus to the Early Ordovician, ~478 Ma (Fezouata, Morocco); PBDB lists doubtful later records", "status": "Extinct — Choia and its family (Choiidae) died out by the Ordovician; sponges survive today.", "group": "Demosponges (Demospongiae); sponge body fossils are secure from the earliest Cambrian (~535 Ma), older claims are debated; still living", "more": "A small, flat-coned disc sponge a few centimetres across, ringed by very long radiating spicules like the guy-ropes of a tent. It was long reconstructed lying on the mud, held up by its spicules, but Ordovician Choia from Morocco suggest it may instead have been raised above the seafloor on spicule 'stilts', so its life position is debated. Water probably entered through the sides and left through a central opening.", "f": 518, "l": 478, "gf": 535, "gl": 0}, "Paraleptomitella": {"first": "Species (P. dictyodroma, the Chengjiang type species): Cambrian Stage 3, ~518 Ma; genus also from Stage 3", "last": "Species: ~518 Ma; genus possibly into Stage 4, ~511 Ma (PBDB)", "status": "Extinct — this genus and its family (Leptomitidae) are long gone; sponges survive today.", "group": "Demosponges (Demospongiae); sponge body fossils are secure from the earliest Cambrian (~535 Ma), older claims are debated; still living", "more": "A tube- to vase-shaped leptomitid sponge with a net-like (reticulate) arrangement of spicules in its thin wall, anchored in the mud and filter-feeding. Two species, P. dictyodroma and P. globula, are known from Chengjiang. Its size range is not well documented in sources I could check (not confirmed).", "f": 518, "l": 511, "gf": 535, "gl": 0}, "Xianguangia sinica": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Species: ~518 Ma (Chengjiang only)", "status": "Extinct — this lineage ('dinomischids') left no living descendants; whether it belongs near the comb jellies or the cnidarians is debated, and both groups survive.", "group": "Debated: stem-group comb jellies (Ctenophora, ~518 Ma-today) or stem-group cnidarians (~535 Ma-today)", "more": "A polyp-like animal several centimetres tall, anchored by a bowl-shaped basal disc, with a ring of about 18 feather-like tentacles bearing dense, cilia-covered side branches used to filter food from the water. It was long called a sea anemone, but it lacks anemone-style predatory features. Ou et al. (2017) placed it as a stem cnidarian; Zhao et al. (2019) argued it is a stem comb jelly, and later analyses disagree.", "f": 518, "l": 518, "gf": 535, "gl": 0}, "Dinomischus venustus": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang); genus from Stage 3", "last": "Species: ~518 Ma; genus to the Drumian, ~502 Ma (D. nudus, Marjum Formation, Utah)", "status": "Extinct — the dinomischid lineage left no living descendants; comb jellies (if it was one of their relatives) survive today.", "group": "Debated: stem-group comb jellies (Ctenophora, ~518 Ma-today) or stem-group cnidarians", "more": "A goblet-shaped animal a few centimetres tall: a cup (calyx) on a long thin stalk, rimmed by a whorl of about 18 stiff, ridged 'petals' (bracts), with mouth and anus both inside the cup. It lived attached to the seafloor and filtered food from the water. Its affinities have been argued for decades (entoproct, echinoderm, and since 2019 stem comb jelly or stem cnidarian).", "f": 518, "l": 502, "gf": 518, "gl": 0}, "Archisaccophyllia kunmingensis": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Species: ~518 Ma (Chengjiang only)", "status": "Extinct — this genus; if it is an anemone-like cnidarian, its wider group survives today.", "group": "Putative sea anemones (Actiniaria; cnidarians ~535 Ma-today) — affinity uncertain", "more": "A soft, sac-like polyp a few centimetres tall (size not confirmed) with a crown of short tentacles round the mouth, attached to the seafloor by a basal disc. It was described as one of the oldest sea anemones, but this has been questioned; an alternative suggestion compares it to phoronid worms. If it is an anemone, it would have caught small prey with stinging tentacles.", "f": 518, "l": 518, "gf": 535, "gl": 0}, "Shankouclava": {"first": "Species (S. shankouense): Cambrian Stage 3, ~518 Ma (Chengjiang only); genus also only Chengjiang (S. anningense, same age)", "last": "Species: ~518 Ma (Chengjiang only)", "status": "Extinct — this genus; tunicates (sea squirts and their kin) survive today, ~3,000 species.", "group": "Tunicates (Urochordata), the closest living relatives of vertebrates; ~518 Ma to today (if Shankouclava is a tunicate)", "more": "A soft, club-shaped sac 2-4 cm long, fixed at its narrow end, with a large perforated basket-like throat (branchial basket), an intake siphon, an endostyle and a U-shaped gut: the body plan of a living sea squirt. It would have pumped water through the basket and strained out food. Most researchers accept it as a stem- or early tunicate, but the evidence rests on a handful of flattened specimens and some doubt remains.", "f": 518, "l": 518, "gf": 518, "gl": 0}, "Stellostomites eumorphus": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Species: ~518 Ma (Chengjiang only); relatives such as Eldonia continue to the Burgess Shale, ~506 Ma, and eldonioids into the Ordovician or later", "status": "Extinct — the last eldonioid relatives date from the Ordovician to the Devonian; their proposed relatives, echinoderms and hemichordates (the Ambulacraria), survive.", "group": "Cambroernids (Cambroernida: eldonioids, Phlogites, Herpetogaster and kin), proposed stem ambulacrarians; ~518 Ma to the Devonian (~375 Ma, if Paropsonema is an eldonioid (not confirmed))", "more": "A flat, jellyfish-like disc several centimetres across (often 5-10 cm (not confirmed)), with a coiled gut and fringed internal lobes radiating from the centre, and short branched tentacles near the mouth. Eldonioids were long thought to float or swim like jellyfish; most recent work favours a life lying on the seafloor, though this is still debated. They are among the more common soft-bodied fossils in some Chengjiang beds.", "f": 518, "l": 518, "gf": 518, "gl": 375}, "Rotadiscus grandis": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Species: ~518 Ma (Chengjiang only)", "status": "Extinct — the last eldonioid relatives date from the Ordovician to the Devonian; their proposed relatives, echinoderms and hemichordates (the Ambulacraria), survive.", "group": "Cambroernids (Cambroernida: eldonioids, Phlogites, Herpetogaster and kin), proposed stem ambulacrarians; ~518 Ma to the Devonian (~375 Ma, if Paropsonema is an eldonioid (not confirmed))", "more": "A large, flat disc several centimetres across (unverified: size) with a horseshoe-shaped crown of tentacles, a coiled gut and a newly recognised double-spiral structure covering a body opening. Once thought to drift like a jellyfish, it is now thought to have lived on the seafloor. Li and colleagues (2023) found its tentacles resemble those of living pterobranchs and early echinoderms, and their analysis places Rotadiscus and its kin as stem ambulacrarians (early relatives of echinoderms and acorn worms).", "f": 518, "l": 518, "gf": 518, "gl": 375}, "Wiwaxia papilio": {"first": "Species (W. papilio): Cambrian Stage 3, ~518 Ma (Chengjiang only); genus from the same time", "last": "Species: ~518 Ma (Chengjiang only); genus to the Wuliuan, ~505 Ma (W. corrugata, Burgess Shale; isolated sclerites worldwide)", "status": "Extinct — wiwaxiids died out in the middle Cambrian, ~505 Ma; their closest living relatives are probably molluscs and/or annelids, which survive.", "group": "Wiwaxiids, scale-covered lophotrochozoans near the split between annelids and molluscs; ~518-505 Ma", "more": "A slug-like grazer covered in overlapping leaf-shaped scales arranged in transverse rows, with a toothed, radula-like feeding apparatus underneath. Only small juveniles, a few millimetres to about a centimetre long (unverified: exact size), are known from Chengjiang; the Burgess Shale species grew to about 5 cm and developed two rows of tall spines. Whether it was a mollusc, an annelid relative or something in between is still debated.", "f": 518, "l": 505, "gf": 518, "gl": 505}, "Orthrozanclus elongata": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only); genus from the same time", "last": "Species: ~518 Ma (Chengjiang only); genus to the Wuliuan, ~506 Ma (O. reburrus, Burgess Shale)", "status": "Extinct — halkieriid-type sclerite-covered animals disappeared by the late Cambrian, ~500 Ma (approx); their living relatives are disputed (molluscs, or brachiopods and phoronids).", "group": "Sclerite-covered 'halkieriid-like' animals (halkieriids, Orthrozanclus, possibly wiwaxiids), ~535-500 Ma (approx)", "more": "A small slug-like animal about 1-2 cm long (unverified: size), longer and narrower than the Burgess Shale species, covered in rows of small scales (sclerites), fringed with long curved spines, with a small cap-shaped shell at the front. It probably crawled on a muscular foot over the mud. Its describers (Zhao et al. 2017) found that its armour matches Halkieria but not Wiwaxia, and suggested these animals are related to brachiopods and phoronids (via tommotiids) rather than to molluscs.", "f": 518, "l": 506, "gf": 535, "gl": 500}, "Cotyledion tylodes": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Species: ~518 Ma (Chengjiang only)", "status": "Extinct — this genus; entoprocts (tiny 'goblet worms') survive today.", "group": "Entoprocts (Entoprocta); Cotyledion is the oldest proposed member (stem group), ~518 Ma-today", "more": "A goblet-shaped animal 0.8-5.6 cm tall: a cup (calyx) on a fleshy stalk with a holdfast, covered in loosely spaced small plates (sclerites), with a U-shaped gut and a ring of retractable tentacles that strained food from the water. Living entoprocts are mostly under 7 mm, so Cotyledion was a giant by comparison. Its placement has moved from echinoderm to cnidarian to entoproct, which is the current leading view.", "f": 518, "l": 518, "gf": 518, "gl": 0}, "Fuxianospira": {"first": "Species (F. gyrata, the Chengjiang species): Cambrian Stage 3, ~518 Ma; genus from Stage 3", "last": "Species: ~518 Ma; genus to the Drumian, ~503 Ma (Marjum Formation, Utah, per PBDB)", "status": "Extinct — this genus; seaweeds of many kinds survive today.", "group": "Seaweeds (macroalgae) of uncertain group (compared with green or brown algae); macroalgae ~1,050 Ma-today", "more": "Thin, smooth, unbranched threads preserved in tangled, spiral clusters, a few centimetres across. It makes up about 52% of all macroalgal fossils at Chengjiang. Its algal identity is generally accepted, but it has also been suggested that some Chengjiang 'algae', including this one, are actually droppings (coprolites).", "f": 518, "l": 503, "gf": 1050, "gl": 0}, "Longfengshania": {"first": "Genus: Proterozoic, Tonian ~1,000 Ma or earlier (some reports extend it to the Statherian, ~1,600 Ma (not confirmed))", "last": "Genus: Cambrian Stage 3, ~518 Ma (Chengjiang; L. stipitata, L. spheria and L. cordata reported (not confirmed))", "status": "Extinct — no living descendants are known; seaweeds survive today.", "group": "Probable seaweeds (macroalgae) of uncertain group, an enigmatic eukaryote; macroalgae ~1,050 Ma-today", "more": "A tiny attached organism: an oval or disc-shaped blade on a thin stalk, with a holdfast in some specimens. Blades range from under 1 mm to about 1.3 cm long, with stalks up to about 2 cm. It is usually treated as an alga but its biology is uncertain; it is remarkable for surviving, apparently little changed, for perhaps 500 million years or more.", "f": 1000, "l": 518, "gf": 1050, "gl": 0}, "Antennacanthopodia gracilis": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Stage 3, ~518 Ma", "status": "Extinct — this genus; velvet worms (Onychophora) survive today, with about 200 land-living species in tropical and southern forests.", "group": "Velvet worms (Onychophora) and their marine stem relatives, ~518 Ma to today", "more": "A tiny lobopodian about 1.4 cm long, with two pairs of antennae, nine pairs of stubby unjointed legs with hardened foot pads, and a pair of simple eyes. It is one of the best candidates for an early marine relative of today's velvet worms, which later moved onto land. Only two specimens are known.", "f": 518, "l": 518, "gf": 518, "gl": 0}, "Corynetis brevis": {"first": "Species: Cambrian Stage 3, ~518 Ma", "last": "Species: Stage 4, ~511 Ma (Guanshan biota); genus also to ~511 Ma (C. fortis)", "status": "Extinct — this genus; priapulid worms survive today.", "group": "Priapulid worms and their Cambrian stem relatives ('archaeopriapulids'); scalidophoran worms from ~535 Ma, priapulids still live today", "more": "A short, stout priapulid-like worm a few cm long, with a ring of 16 spines (scalids) round the mouth, spiny trunk and hooked tail spines for anchoring. The 2025 restudy concluded it was a solitary carnivore that lived mostly inside a burrow, darting back when disturbed. Anningvermis multispinosus (Huang et al. 2004) is now treated as the same animal.", "f": 518, "l": 511, "gf": 535, "gl": 0}, "Xiaoheiqingella peculiaris": {"first": "Species: Cambrian Stage 3, ~518 Ma", "last": "Species: Stage 3, ~518 Ma (Chengjiang only; a possible Guanshan, Stage 4 record (not confirmed))", "status": "Extinct — this genus; its group, the crown-group priapulids, survives today.", "group": "Crown-group priapulid worms (the living group), from ~518 Ma to today; wider priapulid line ~535 Ma", "more": "A tiny worm under about 1 cm with a spiny introvert, a ringed trunk and a pair of tail appendages, like some living priapulids. It is often cited as one of the earliest members of the modern priapulid group, though cladistic results vary (not confirmed). Only a small number of specimens (about 14) are known.", "f": 518, "l": 518, "gf": 518, "gl": 0}, "Tabelliscolex hexagonus": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only); genus also includes T. chengjiangensis, same age", "last": "Stage 3, ~518 Ma", "status": "Extinct — palaeoscolecid-type worms vanish after the Silurian, ~423 Ma; their nearest living relatives are the priapulid (penis) worms.", "group": "Palaeoscolecid-type worms (Palaeoscolecidomorpha), stem-group priapulids, ~525-423 Ma; its family, the cricocosmiids, is known only from Chengjiang", "more": "A rare burrowing worm (several cm long (not confirmed)) whose trunk rings carry large plates in regular rows, the hexagons of its name, along with paired projections underneath in a repeating pattern. Those look like lobopodian legs and plates, but analyses suggest they evolved independently. It belongs with Cricocosmia in the cricocosmiids, which are probably stem-group priapulids.", "f": 518, "l": 518, "gf": 525, "gl": 423}, "Paraselkirkia jinningensis": {"first": "Species: Cambrian Stage 3, ~518 Ma", "last": "Species: Stage 3, ~518 Ma (Chengjiang only)", "status": "Extinct — the tube-dwelling Selkirkia-like worms died out by the Ordovician; priapulid worms survive today.", "group": "Priapulid worms and their Cambrian stem relatives ('archaeopriapulids'); scalidophoran worms from ~535 Ma, priapulids still live today", "more": "A Selkirkia-like worm living in a narrow, cone-shaped organic tube a few cm long, with its spiny proboscis poking out of the open end. Its name is debated: the Paleobiology Database treats P. jinningensis as the same species as Selkirkia sinica, and Paraselkirkia as part of Selkirkia. If so, it duplicates the Selkirkia card.", "f": 518, "l": 518, "gf": 535, "gl": 0}, "Archotuba conoidalis": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang)", "last": "Species: ~518 Ma; genus possibly into Stage 4, ~511 Ma (PBDB)", "status": "Extinct — its maker is unknown.", "group": "Unknown: conical organic tubes resembling those of tube-dwelling priapulid-like worms (e.g. Selkirkia) or of cnidarian polyps", "more": "Slender conical tubes up to about 5 cm long and 6 mm wide, often found in clusters with the same orientation, or attached to other animals or shells. Little or no soft tissue is preserved, so the maker could have been a sessile cnidarian-like polyp or a worm. Hundreds of specimens are known.", "f": 518, "l": 511, "gf": 518, "gl": 511}, "Iotuba chengjiangensis": {"first": "Species: Cambrian Stage 3, ~518 Ma", "last": "Species: Stage 3, ~518 Ma (Chengjiang; a possible record in the Haiyan Lagerstätte, also Stage 3)", "status": "Extinct — this genus; annelid worms, including its living relatives the flabelligerid 'cage worms', survive today.", "group": "Annelid (segmented) worms, body fossils from ~518 Ma to today", "more": "A soft worm several cm long (trunks 3-12 mm wide) with a retractable head bearing two horseshoe-shaped gills, ringed by a 'cage' of long bristles (chaetae). If correctly placed with living flabelligerid cage worms, it would push the origin of modern polychaete groups back by tens of millions of years, which is surprising and debated. Several large specimens are found with chancelloriids, suggesting it lived among them.", "f": 518, "l": 518, "gf": 518, "gl": 0}, "Protosagitta spinosa": {"first": "Species: Cambrian Stage 3, ~518 Ma", "last": "Species: Stage 3, ~518 Ma (Chengjiang only)", "status": "Extinct — this genus; arrow worms survive today as major ocean predators.", "group": "Arrow worms (Chaetognatha) and their stem relatives; grasping-spine fossils (protoconodonts) from ~538 Ma, arrow worms still live today", "more": "A slender swimming arrow worm about 1-3 cm long with grasping spines round the mouth for seizing small prey. Chengjiang arrow worms look almost like living ones, showing that small swimming predators were already part of the plankton. It probably hunted in open water close above the seafloor.", "f": 518, "l": 518, "gf": 538, "gl": 0}, "Allonnia phrixothrix": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only); genus from Cambrian Stage 2, ~525 Ma (loose sclerites)", "last": "Species: ~518 Ma; genus to the Drumian, ~503 Ma (Wheeler Formation, Utah)", "status": "Extinct — chancelloriids died out in the late Cambrian (exact last record unverified).", "group": "Chancelloriids, spiny sponge-like animals of uncertain affinity, ~535-490 Ma (end date unverified)", "more": "An upright, bag-shaped animal attached to the seafloor, covered in star-shaped sclerites with long, hair-like rays ('phrixothrix' means bristling hair); the size on the card, 5-15 cm, needs checking (not confirmed). Chancelloriids may be unusual sponges, filtering water through an opening at the top (Cong et al. 2018), or animals closer to halkieriids and other bilaterians (Bengtson & Hou 2001); the question is still open.", "f": 525, "l": 503, "gf": 535, "gl": 490}, "Palaeoconotuba yunnanensis": {"first": "Cambrian Stage 3, ~518 Ma (now Palaeoconotuba yunnanensis)", "last": "Cambrian Stage 3, ~518 Ma (known only from Chengjiang)", "status": "Extinct — this tube-dwelling stem lineage left no descendants; medusozoan cnidarians (jellyfish, hydroids, box jellies) survive today.", "group": "Stem medusozoan cnidarians with organic cone-shaped tubes (with the Burgess Shale Cambrorhytium); medusozoans ~535 Ma to today", "more": "A small polyp, a few cm long (unverified: size), living in a slender cone-shaped organic tube, with a ring of tentacles around its mouth and a funnel-shaped gut with a single opening. Long filed as a hyolith, it has no lid (operculum) and no helens, so it was reclassified as a cnidarian in 2023. It probably sat on or stuck up from the mud, catching small prey with its tentacles.", "f": 518, "l": 518, "gf": 535, "gl": 0}, "Lingulella chengjiangensis": {"first": "Species: Cambrian Stage 3, ~518 Ma", "last": "Species: Stage 3, ~518 Ma (Chengjiang only)", "status": "Extinct — this species; lingulid brachiopods survive today.", "group": "Lingulid brachiopods (Lingulida), ~530 Ma to today", "more": "A small, oval lingulid about 1 cm long whose fossils keep the feeding tentacles, bristles and a long stalk (pedicle). Like Lingulellotreta, it probably lived anchored on the seafloor rather than in a burrow. The Paleobiology Database now places it in the genus Eoglossa (unverified source).", "f": 518, "l": 518, "gf": 530, "gl": 0}, "Yuganotheca elegans": {"first": "Species: Cambrian Stage 3, ~518 Ma", "last": "Species: Stage 3, ~518 Ma (Chengjiang only)", "status": "Extinct — its line is gone; brachiopods and phoronids, its likely relatives, survive today.", "group": "Stem-group brachiopods / lophophorates, ~530 Ma to today", "more": "A bizarre lophophorate: a pair of valves about 7 mm long made of stuck-together mineral grains, enclosing a horseshoe-shaped crown of tentacles, sat on a conical tube up to 2 cm long and a pedicle up to 3 cm with a bulb anchoring it in the mud. It mixes brachiopod, phoronid and tommotiid features, suggesting brachiopods' two-valved body plan came before mineralised shells. Over 700 specimens are known.", "f": 518, "l": 518, "gf": 530, "gl": 0}, "Saetaspongia densa": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang)", "last": "Species: possibly into Stage 4, ~511 Ma (PBDB)", "status": "Extinct — this genus; glass sponges survive today, mostly in deep water.", "group": "Glass sponges (Hexactinellida); spicules from the earliest Cambrian (~535 Ma), older claims debated; still living", "more": "A small, bag-like sponge whose body is densely covered in fine, hair-like spicules ('saeta' means bristle), giving it a fuzzy look. It is usually classed with the early glass sponges (Protospongiidae), although simple Cambrian sponges are hard to place. Like all sponges it fed by pumping water through tiny pores and filtering out bacteria.", "f": 518, "l": 511, "gf": 535, "gl": 0}, "Triticispongia diagonata": {"first": "Species: Cambrian Stage 3, ~518 Ma; genus possibly slightly older, ~520 Ma (Niutitang Formation, Guizhou) (not confirmed)", "last": "Species: ~518 Ma (Chengjiang)", "status": "Extinct — this genus; glass sponges survive today.", "group": "Glass sponges (Hexactinellida); spicules from the earliest Cambrian (~535 Ma), older claims debated; still living", "more": "A tiny, wheat-grain-shaped sponge only millimetres to about a centimetre long ('triticum' is Latin for wheat) (size not confirmed), its wall made of spicules arranged in diagonal rows. It is classed with the early glass sponges (Protospongiidae). Its small size makes it easy to overlook among larger Chengjiang sponges.", "f": 520, "l": 518, "gf": 535, "gl": 0}, "Quadrolaminiella diagonalis": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Species: ~518 Ma (Chengjiang only)", "status": "Extinct — this genus; sponges survive today.", "group": "Sponges (Porifera); originally described as a demosponge, now often placed with early glass sponges (Protospongiidae); sponges ~535 Ma-today", "more": "A tall, tube- or club-shaped sponge whose wall is built of several layers of spicules, including rows running diagonally (hence 'diagonalis'). Its classification has shifted: first described as a demosponge, it is listed among the glass sponges by some databases. Size is not well documented in sources I could check (not confirmed).", "f": 518, "l": 518, "gf": 535, "gl": 0}, "Batofasciculus ramificans": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Species: ~518 Ma (Chengjiang only)", "status": "Extinct — the armoured comb jellies (Scleroctenophora) are known only from Cambrian Stage 3; soft comb jellies survive today.", "group": "Scleroctenophores (armoured comb jellies, known only ~518 Ma) within Comb jellies (Ctenophora); the Chengjiang fossils (~518 Ma) are among the oldest secure ones (an Ediacaran claim, Eoandromeda, is debated); still living", "more": "An armoured comb jelly with eight stiff, spiny, branching skeletal spokes and eight pairs of comb rows, and no tentacles. Specimens are small, roughly a centimetre to a few centimetres (size not confirmed). Whether scleroctenophores swam like modern comb jellies or sat on the seafloor filtering food is debated.", "f": 518, "l": 518, "gf": 518, "gl": 0}, "Sinoascus paillatus": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Species: ~518 Ma (Chengjiang only)", "status": "Extinct — this genus; comb jellies survive today.", "group": "Comb jellies (Ctenophora); the Chengjiang fossils (~518 Ma) are among the oldest secure ones (an Ediacaran claim, Eoandromeda, is debated); still living", "more": "A small, sac-shaped swimming comb jelly (size not confirmed). Its fossils are poorly preserved and show little detail of the comb rows, so it is one of the least understood Chengjiang comb jellies. Like living ctenophores it would have swum by beating rows of fused cilia (combs).", "f": 518, "l": 518, "gf": 518, "gl": 0}, "Daihua sanqiong": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Species: ~518 Ma (Chengjiang only)", "status": "Extinct — the dinomischid lineage left no living descendants; comb jellies survive today.", "group": "Debated: stem-group comb jellies (Ctenophora, ~518 Ma-today) or stem-group cnidarians", "more": "A small sessile animal: a cup (calyx) ringed by 18 tentacles, each with paired rows of side branches (pinnules) bearing stiff structures interpreted as giant compound cilia, a feature otherwise known only in comb jellies. It probably filtered food from the water. Its describers proposed that comb rows evolved from such tentacles, but other analyses place it with the cnidarians instead (size a few cm, unverified).", "f": 518, "l": 518, "gf": 518, "gl": 0}, "Stromatoveris psygmoglena": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Species: ~518 Ma (Chengjiang only)", "status": "Extinct — if it is a petalonamid, it may be one of the last survivors of the Ediacaran frond-like organisms.", "group": "Debated: Petalonamae (Ediacaran fronds like Rangea and Charnia, ~571-518 Ma) or early relatives of comb jellies", "more": "A soft frond several centimetres long (size not confirmed) with a holdfast and several branched, leaf-like 'petaloids' bearing closely spaced branches, which probably carried cilia to drive feeding currents. Shu et al. (2006) compared it to the Ediacaran vendobionts and suggested its branches foreshadow comb rows. Hoyal Cuthill & Han (2018), using 206 new specimens, grouped it with Ediacaran fronds in Petalonamae, which would make it a Cambrian survivor of the Ediacara biota.", "f": 518, "l": 518, "gf": 571, "gl": 518}, "Phlogites longus": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Species: ~518 Ma (Chengjiang only; the Paleobiology Database extends the genus to ~514 Ma (not confirmed))", "status": "Extinct — the last eldonioid relatives date from the Ordovician to the Devonian; their proposed relatives, echinoderms and hemichordates (the Ambulacraria), survive.", "group": "Cambroernids (Cambroernida: eldonioids, Phlogites, Herpetogaster and kin), proposed stem ambulacrarians; ~518 Ma to the Devonian (~375 Ma, if Paropsonema is an eldonioid (not confirmed))", "more": "A small stalked cup a few centimetres tall (unverified: size) with a pair (or more) of large branched tentacles around the mouth and a coiled, U-shaped gut. It filtered food particles from the water while anchored to the seafloor. It has been called a lophophorate, put in its own phylum Dendrobrachia (Hou et al. 2006), and is now usually grouped with Herpetogaster and eldonioids in the Cambroernida; it may be the same animal as 'Cheungkongella'.", "f": 518, "l": 518, "gf": 518, "gl": 375}, "Herpetogaster collinsi": {"first": "Species: Cambrian Stage 4, ~510 Ma (Balang Formation, Hunan); genus from Cambrian Stage 3, ~518 Ma (H. haiyanensis, Chengjiang)", "last": "Species: Wuliuan, ~506 Ma (Burgess Shale, Canada)", "status": "Extinct — the last eldonioid relatives date from the Ordovician to the Devonian; their proposed relatives, echinoderms and hemichordates (the Ambulacraria), survive.", "group": "Cambroernids (Cambroernida: eldonioids, Phlogites, Herpetogaster and kin), proposed stem ambulacrarians; ~518 Ma to the Devonian (~375 Ma, if Paropsonema is an eldonioid (not confirmed))", "more": "A small curled, worm-like animal 3-4 cm long with a segmented trunk, a pair of long branched tentacles at the mouth, a lens-shaped stomach and a flexible stalk (stolon) ending in an attachment disc. It held onto the seafloor or onto other objects and caught food with its tentacles; groups of individuals are known. Its describers placed it as a primitive deuterostome, and recent analyses put it near the base of the Ambulacraria.", "f": 518, "l": 506, "gf": 518, "gl": 375}, "Galeaplumosus abilus": {"first": "Cambrian Stage 3, ~518 Ma (as part of Xianguangia sinica)", "last": "Cambrian Stage 3, ~518 Ma (known only from Chengjiang)", "status": "Not a separate species — shown in 2017 to be a fragment (the tentacle crown) of Xianguangia sinica; see that card.", "group": "Debated: stem-group comb jellies (Ctenophora, ~518 Ma-today) or stem-group cnidarians (~535 Ma-today)", "more": "Described in 2011 from a single specimen as the oldest pterobranch hemichordate, a feathery-armed animal in a tube. Ou et al. (2017), using 85 new specimens, showed that it, and the supposed sea pen Chengjiangopenna, are pieces of the polyp-like Xianguangia sinica. The name should be dropped from the roster.", "f": 518, "l": 518, "gf": 535, "gl": 0}, "Zhongjianichthys rostratus": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Species: ~518 Ma (Chengjiang only)", "status": "Extinct — this genus; vertebrates survive today.", "group": "Stem-group vertebrates (Myllokunmingiidae, jawless); vertebrates ~518 Ma to today", "more": "A small, slender, eel-like jawless vertebrate a few centimetres long with a blunt, beak-like snout, eyes set far back, gill arches and possible vertebral elements. No muscle blocks or prominent fins are visible, which was taken to mean it swam weakly, but Conway Morris and Caron (2012) suggested these features may simply have decayed away. Hou and colleagues (2017) proposed that all three Chengjiang 'fishes' may be one animal in different states of decay.", "f": 518, "l": 518, "gf": 518, "gl": 0}, "Cathaymyrus diadexus": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only); genus also C. haikouensis (Luo et al. 2001), same deposit", "last": "Species: ~518 Ma (Chengjiang only)", "status": "Extinct — this genus; chordates survive today (lancelets, tunicates and vertebrates).", "group": "Chordates, possibly cephalochordates (lancelet relatives); chordates ~518 Ma to today", "more": "A small, slender, worm-like chordate about 2 cm long with V-shaped muscle blocks along its body, a line along its back read as a notochord, and possible gill slits, but no obvious head. It was compared with the Burgess Shale Pikaia and with living lancelets. Because its head end is poorly preserved and the material is very limited, its exact place among chordates is uncertain.", "f": 518, "l": 518, "gf": 518, "gl": 0}, "Cheungkongella ancestralis": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Species: ~518 Ma (Chengjiang only; known from very few specimens)", "status": "Extinct — if a tunicate, its group survives today as the sea squirts; if it is really Phlogites, its line (cambroernids) died out in the mid-Palaeozoic.", "group": "Contested: originally a tunicate (Urochordata, ~518 Ma to today); possibly the same animal as Phlogites, a cambroernid (stem ambulacrarian)", "more": "A small stalked, sac-like animal about 2 cm long with tentacle-like structures around its upper opening. It was announced in 2001 as a probable sea squirt resembling the living Styela, but new and better 'Cheungkongella'-type specimens described in 2003 show branching tentacles, and those authors argued it is not a tunicate and is probably the same as Phlogites. Its identity is unresolved.", "f": 518, "l": 518, "gf": 518, "gl": 0}, "Yuyuanozoon magnificissimi": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Species: ~518 Ma (Chengjiang only)", "status": "Extinct — vetulicolians died out in the middle Cambrian, ~502 Ma; most researchers think they were early deuterostomes, perhaps related to tunicates, which survive.", "group": "Vetulicolians (phylum or class Vetulicolia), ~518-502 Ma: Cambrian Stage 3 (Chengjiang, Sirius Passet, Emu Bay) to the Drumian (Skeemella, Utah); Yuyuanozoon is placed in the family Didazoonidae", "more": "The largest known vetulicolian, up to about 20 cm long: a bulky front section with a wide circular opening at the front and five pairs of cowl-shaped side openings, and a segmented hind section. It probably swam slowly and filtered water. Its unusual front opening makes some researchers doubt that all vetulicolians form one natural group.", "f": 518, "l": 518, "gf": 518, "gl": 502}, "Beidazoon venustum": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Species: ~518 Ma (Chengjiang only)", "status": "Extinct — vetulicolians died out in the middle Cambrian, ~502 Ma; most researchers think they were early deuterostomes, perhaps related to tunicates, which survive.", "group": "Vetulicolians (phylum or class Vetulicolia), ~518-502 Ma: Cambrian Stage 3 (Chengjiang, Sirius Passet, Emu Bay) to the Drumian (Skeemella, Utah); Beidazoon is placed with Vetulicola in the Vetulicolidae", "more": "The smallest described vetulicolian, only about 2-3 cm long (unverified: size). Its hard front shell, like that of Vetulicola, is covered in small knobs (the name means 'beautiful'), and its tail has an unusual three-part arrangement with a hard upper extension. Like other vetulicolians it probably swam and filtered food.", "f": 518, "l": 518, "gf": 518, "gl": 502}, "Heteromorphus longicaudatus": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Species: ~518 Ma (Chengjiang only)", "status": "Extinct — vetulicolians died out in the middle Cambrian, ~502 Ma; most researchers think they were early deuterostomes, perhaps related to tunicates, which survive.", "group": "Vetulicolians (phylum or class Vetulicolia), ~518-502 Ma: Cambrian Stage 3 (Chengjiang, Sirius Passet, Emu Bay) to the Drumian (Skeemella, Utah); Heteromorphus is placed in the Banffiidae with the Burgess Shale Banffia", "more": "A vetulicolian a few centimetres long (unverified: size), with a torpedo- to rectangular front section and a long, segmented tail, and a partial twist where the two halves meet, so the upper and lower sides swap. Unlike Banffia it has a groove along each side of the front section, like Vetulicola. It probably swam slowly; its way of life is little studied.", "f": 518, "l": 518, "gf": 518, "gl": 502}, "Leanchoilia illecebrosa": {"first": "Species: Cambrian Stage 3, ~518 Ma; genus also from the same age (Chengjiang is its oldest record)", "last": "Species: Stage 3, ~518 Ma (Chengjiang); genus to the Wuliuan, ~505 Ma (Burgess Shale, Kaili, Spence Shale); PBDB also lists younger Miaolingian records (not confirmed)", "status": "Extinct — megacheirans left no certain descendants after the Cambrian.", "group": "Megacheirans ('great-appendage' arthropods), ~518 Ma to at least the Wuliuan, ~505 Ma; possible later survivors into the Ordovician and Silurian (e.g. Enalikter, ~430 Ma) are disputed", "more": "A slim arthropod about 2-5 cm long whose 'great appendages' at the front each ended in three long, whip-like spined branches, probably used to feel for or snag prey. It had several pairs of eyes under the head shield and many paired limbs with swimming flaps, so it probably swam just above the mud. Whether great-appendage arthropods are early relatives of spiders and horseshoe crabs, or an older side branch of the arthropod tree, is still debated.", "f": 518.0, "l": 505.0, "gf": 518.0, "gl": 505.0}, "Alalcomenaeus cambricus": {"first": "Species: named from the Burgess Shale (Wuliuan, ~507 Ma); Chengjiang specimens (~518 Ma) have been referred to this species or left as Alalcomenaeus sp. (not confirmed)", "last": "Wuliuan, ~505 Ma (Burgess Shale); the genus is also reported from Utah", "status": "Extinct — megacheirans left no certain descendants after the Cambrian.", "group": "Megacheirans ('great-appendage' arthropods), ~518 Ma to at least the Wuliuan, ~505 Ma; possible later survivors into the Ordovician and Silurian (e.g. Enalikter, ~430 Ma) are disputed", "more": "A great-appendage arthropod up to about 6 cm long, with three-pronged grasping front limbs, stalked and median eyes, and swimming flaps along its sides. It probably swam close to the seabed and hunted or scavenged small animals on the mud. A Chengjiang specimen preserves its nervous system, whose layout resembles that of living spiders and scorpions.", "f": 518.0, "l": 505.0, "gf": 518.0, "gl": 505.0}, "Haikoucaris ercaiensis": {"first": "Cambrian Stage 3, ~518 Ma", "last": "Cambrian Stage 3, ~518 Ma (known only from Chengjiang)", "status": "Extinct — megacheirans left no certain descendants after the Cambrian.", "group": "Megacheirans ('great-appendage' arthropods), ~518 Ma to at least the Wuliuan, ~505 Ma; possible later survivors into the Ordovician and Silurian (e.g. Enalikter, ~430 Ma) are disputed", "more": "A small great-appendage arthropod about 4 cm long, with a semicircular head shield, 13 trunk segments and a short spiny tail. Each great appendage ended in a three-segmented claw, which its describers compared with the pincer-like chelicerae of spiders and horseshoe crabs. It is rare, known from only a handful of specimens.", "f": 518.0, "l": 518.0, "gf": 518.0, "gl": 505.0}, "Isoxys auritus": {"first": "Species: Cambrian Stage 3, ~518 Ma; genus from early Stage 3, ~521 Ma", "last": "Species: Stage 4, ~511 Ma (Guanshan biota) (not confirmed); genus to the Wuliuan, ~505 Ma (I. acutangulus, Burgess Shale)", "status": "Extinct — the Isoxys lineage did not outlast the mid-Cambrian; a possible Ordovician species is doubtful.", "group": "Isoxyids, early stem-group arthropods, ~521 to ~505 Ma", "more": "A swimmer 1-3 cm long enclosed in a thin two-valved shell with a long spine at each end, peering out with a pair of big, bulging stalked eyes. A pair of spiny front limbs grasped small prey; it was one of the earliest active hunters of open water. It is one of the commonest bivalved arthropods at Chengjiang, and its eyes vary enough between specimens to suggest some lived deeper or in dimmer light than others.", "f": 521.0, "l": 505.0, "gf": 521.0, "gl": 505.0}, "Chuandianella ovata": {"first": "Cambrian Stage 3, ~518 Ma", "last": "Cambrian Stage 3, ~518 Ma (known only from Chengjiang)", "status": "Extinct — no descendants; its exact place on the arthropod tree is debated.", "group": "Hymenocarines and other bivalved stem-to-early arthropods, ~521-497 Ma", "more": "A shrimp-like arthropod up to about 3 cm long, its front half covered by an oval two-valved shell and its slender, segmented abdomen ending in a forked tail. Its limbs bore feathery fringes, suggesting it swam and strained small food particles from the water. Long linked with the Burgess Shale's Waptia, it was reinterpreted in 2022 as a more primitive arthropod outside the hymenocarines.", "f": 518.0, "l": 518.0, "gf": 521.0, "gl": 497.0}, "Kylinxia zhangi": {"first": "Cambrian Stage 3, ~518 Ma", "last": "Cambrian Stage 3, ~518 Ma (known only from Chengjiang)", "status": "Extinct — but it sits near the root of the lineage that led to all living arthropods.", "group": "Deuteropods (true arthropods and their closest extinct relatives), ~521 Ma to today", "more": "A 5 cm long arthropod with a hardened, segmented trunk and jointed legs like a true arthropod, but with spiny, radiodont-like grasping limbs at the front. It was described with five eyes, like Opabinia; a later restudy argued for three (not confirmed). It is seen as a 'missing link' between radiodonts such as Anomalocaris and true arthropods.", "f": 518.0, "l": 518.0, "gf": 521.0, "gl": 0.0}, "Pectocaris spatiosa": {"first": "Cambrian Stage 3, ~518 Ma", "last": "Cambrian Stage 3, ~518 Ma (the genus, with four species, is known only from the Yu'anshan Member around Chengjiang)", "status": "Extinct — hymenocarines died out by the end of the Cambrian.", "group": "Hymenocarines and other bivalved stem-to-early arthropods, ~521-497 Ma", "more": "A large bivalved arthropod, the biggest specimens over 10 cm long with around 50 body segments, its long abdomen hanging below a broad, flattened two-valved shell. Dense comb-like bristles on its legs suggest it swam and filtered fine food from the water. Related species include P. inopinata, which used spiny antennae to catch prey instead.", "f": 518.0, "l": 518.0, "gf": 521.0, "gl": 497.0}, "Tuzoia sinensis": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang records); genus from Stage 3", "last": "Species: Stage 4, ~511 Ma (Wulongqing Formation, Guanshan biota, where it was first named); genus to the Miaolingian, ~500 Ma (a doubtful Ordovician record is not counted)", "status": "Extinct — hymenocarines died out by the end of the Cambrian.", "group": "Hymenocarines and other bivalved stem-to-early arthropods, ~521-497 Ma", "more": "Tuzoia was a big bivalved arthropod, its ridged, net-patterned shell with spiny edges reaching up to 18 cm long in the largest species; Chinese specimens are usually smaller. It probably swam close to the seafloor as a predator or scavenger rather than in open water. T. sinensis itself is poorly known, mostly from shells.", "f": 518.0, "l": 500.0, "gf": 521.0, "gl": 497.0}, "Synophalos xynos": {"first": "Cambrian Stage 3, ~518 Ma", "last": "Cambrian Stage 3, ~518 Ma (known only from Chengjiang)", "status": "Extinct — hymenocarines died out by the end of the Cambrian.", "group": "Hymenocarines and other bivalved stem-to-early arthropods, ~521-497 Ma", "more": "A tiny arthropod under 1 cm long in a two-valved shell, found in chains of up to 20 animals, each with its tail tucked into the shell of the one in front. The chains may have been how they migrated, swimming together in open water, though reproduction or protection have also been suggested. It is one of the oldest examples of group behaviour in animals.", "f": 518.0, "l": 518.0, "gf": 521.0, "gl": 497.0}, "Amplectobelua symbrachiata": {"first": "Species: Cambrian Stage 3, ~518 Ma; genus from the same age", "last": "Species: Stage 3, ~518 Ma (Chengjiang); genus to the Wuliuan, ~507 Ma (A. stephenensis, Burgess Shale)", "status": "Extinct — radiodonts survived until the Early Devonian, ~407 Ma.", "group": "Radiodonts (Anomalocaris and relatives), ~521 Ma to the Early Devonian (Schinderhannes, ~407 Ma)", "more": "A large radiodont predator: most fossils are of smaller individuals, but Wu et al. (2024) extrapolated from a 13.7 cm claw that the largest reached about 90 cm long, making it the biggest Cambrian radiodont known. Its pincer-like front appendages grasped prey, and rows of tooth-like plates under its neck may have helped shred it. Growth analysis of 432 appendages suggests it grew very fast and lived up to about 9 years.", "f": 518.0, "l": 507.0, "gf": 521.0, "gl": 407.0}, "Houcaris saron": {"first": "Species: Cambrian Stage 3, ~518 Ma; genus from the same age", "last": "Species: Stage 3-4, ~512 Ma (not confirmed); genus to Stage 4, ~509 Ma (H. magnabasis, Nevada)", "status": "Extinct — radiodonts survived until the Early Devonian, ~407 Ma.", "group": "Radiodonts (Anomalocaris and relatives), ~521 Ma to the Early Devonian (Schinderhannes, ~407 Ma)", "more": "Known only from its spiny front appendages, up to at least 12 cm long, so its body size and shape are unknown. It was first named as a species of Anomalocaris (1995) and moved to its own genus Houcaris in 2021; a body once attributed to it is now a separate animal, Innovatiocaris. Which radiodont family it belongs to is still unsettled.", "f": 518.0, "l": 509.0, "gf": 521.0, "gl": 407.0}, "Lyrarapax unguispinus": {"first": "Cambrian Stage 3, ~518 Ma", "last": "Cambrian Stage 3, ~518 Ma (known only from Chengjiang)", "status": "Extinct — radiodonts survived until the Early Devonian, ~407 Ma.", "group": "Radiodonts (Anomalocaris and relatives), ~521 Ma to the Early Devonian (Schinderhannes, ~407 Ma)", "more": "A small radiodont about 8 cm long with short, spiny grasping front appendages and a lyre-shaped body edged with swimming flaps. Its fossils preserve traces of brain, muscles and gut. The brain showed the front appendages were wired to the very front of the brain, like the antennae of velvet worms, an important clue to how the arthropod head evolved (an interpretation that was challenged soon after publication).", "f": 518.0, "l": 518.0, "gf": 521.0, "gl": 407.0}, "Yunnanoascus haikouensis": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Species: ~518 Ma (Chengjiang only)", "status": "Extinct — this genus; both jellyfish and comb jellies survive today.", "group": "Debated: medusozoan cnidarians (jellyfish, ~535 Ma-today) or comb jellies (Ctenophora, ~518 Ma-today)", "more": "A small, free-swimming, bell-shaped jelly with long, slender tentacles round the bell margin (size not confirmed). Han et al. (2016) described four-part symmetry, sense organs (rhopalia) and possible stinging-cell batteries on the tentacles, calling it the earliest pelagic jellyfish. Moon et al. (2023) argued that such Cambrian 'medusae' are better read as comb-jelly-grade animals, so its identity is debated.", "f": 518, "l": 518, "gf": 535, "gl": 0}, "Maotianoascus octonarius": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Species: ~518 Ma (Chengjiang only)", "status": "Extinct — the armoured comb jellies (Scleroctenophora) are known only from Cambrian Stage 3; comb jellies survive today.", "group": "Scleroctenophores (armoured comb jellies, known only ~518 Ma) within Comb jellies (Ctenophora); the Chengjiang fossils (~518 Ma) are among the oldest secure ones (an Ediacaran claim, Eoandromeda, is debated); still living", "more": "A sac-shaped comb jelly with eight large lobes, a sense organ with a statolith at the top, and paired comb rows, without tentacles. It is now grouped with the scleroctenophores, which had a stiff organic skeleton. It has usually been reconstructed as a swimmer, but some researchers think scleroctenophores lived on or near the seafloor (size a few cm, unverified).", "f": 518, "l": 518, "gf": 518, "gl": 0}, "Haikouichthys ercaicunensis": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Species: ~518 Ma (Chengjiang only)", "status": "Extinct — this genus; vertebrates, the group it belongs to, survive today (fishes through mammals, including us).", "group": "Stem-group vertebrates (Myllokunmingiidae, jawless); vertebrates ~518 Ma to today", "more": "A tiny jawless fish about 2.5 cm long, with a fin fold along its back and belly, zigzag muscle blocks, a notochord with small cartilage elements alongside it, six to nine gill pouches and paired eyes. A 2026 study found it also had a second, smaller pair of camera-type eyes on top of the head, probably the forerunner of the pineal 'third eye', so it may effectively have had four eyes. It probably swam near the seafloor; some researchers think Haikouichthys, Myllokunmingia and Zhongjianichthys are one animal preserved in different states of decay.", "f": 518, "l": 518, "gf": 518, "gl": 0}, "Myllokunmingia fengjiaoa": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Species: ~518 Ma (Chengjiang only)", "status": "Extinct — this genus; vertebrates survive today.", "group": "Stem-group vertebrates (Myllokunmingiidae, jawless); vertebrates ~518 Ma to today", "more": "A tiny jawless fish: the holotype is 28 mm long and 6 mm high, with a sail-like fin on its back, a fin fold on its belly, about 25 V-shaped muscle blocks, five or six gill pouches and a notochord. It is known reliably from a single specimen. Hou and colleagues (2002) argued that it and Haikouichthys are the same species; Conway Morris and others keep them apart because of differences in the gills and muscle blocks.", "f": 518, "l": 518, "gf": 518, "gl": 0}, "Haikouella lanceolata": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only) (often now treated as the same species as Yunnanozoon lividum)", "last": "Species: ~518 Ma (Chengjiang only)", "status": "Extinct — known only from Chengjiang; its proposed relatives (vertebrates or other deuterostomes) survive today.", "group": "Yunnanozoans (debated: stem vertebrates, chordates or stem deuterostomes); known only from ~518 Ma", "more": "A small spindle-shaped animal 2-4 cm long, with a large throat bearing six pairs of feathery gill arches, a segmented upper body and possible small eyes. Chen and colleagues (1999) read a heart, brain, notochord and eyes in it and called it a 'craniate-like chordate', but Shu and colleagues (2003) found no clear evidence of notochord or chordate-like structures and called yunnanozoans stem-group deuterostomes. Cong and colleagues (2015) concluded it is the same animal as Yunnanozoon lividum; it may not deserve its own card.", "f": 518, "l": 518, "gf": 518, "gl": 518}, "Yunnanozoon lividum": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Species: ~518 Ma (Chengjiang only)", "status": "Extinct — yunnanozoans are known only from Chengjiang; whichever living group they belong near (vertebrates, chordates or deuterostomes in general) survives today.", "group": "Yunnanozoans (Yunnanozoon, with Haikouella usually now merged into it); known only from ~518 Ma. Placement debated: stem vertebrates, other chordates, hemichordates or stem deuterostomes", "more": "A small, spindle-shaped, side-flattened animal 2-6 cm long with a segmented upper body, seven pairs of feathery branchial (gill) arches at the front and a straight gut; it probably filtered food particles from the water through its gill arches. It has been called a cephalochordate (Chen et al. 1995), a hemichordate (Shu et al. 1996), a stem deuterostome (Shu et al. 2003; Cong et al. 2015) and a stem vertebrate (Tian et al. 2022, who reported cellular cartilage in the arches). That cartilage claim was challenged in 2023 (possible modern contamination) and in 2025 (heating experiments suggest such fine tissue could not survive), so its position is genuinely unsettled.", "f": 518, "l": 518, "gf": 518, "gl": 518}, "Vetulicola cuneata": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only); genus from the same time", "last": "Species: ~518 Ma (Chengjiang only); genus to Cambrian Stage 4, ~511 Ma (V. gangtoucunensis and V. longbaoshanensis, Guanshan biota, Yunnan)", "status": "Extinct — vetulicolians died out in the middle Cambrian, ~502 Ma; most researchers think they were early deuterostomes, perhaps related to tunicates, which survive.", "group": "Vetulicolians (phylum or class Vetulicolia), ~518-502 Ma: Cambrian Stage 3 (Chengjiang, Sirius Passet, Emu Bay) to the Drumian (Skeemella, Utah)", "more": "A two-part swimmer up to about 9 cm long: a stiff, box-like front half made of four cuticle plates, with a large mouth and five pairs of openings along the sides (probably gill slits), joined to a narrow, segmented tail with fin-like flaps. It probably swam by flexing the tail and filtered food from the water through the front 'box'. It was first described as an arthropod; since 2001 most authors call vetulicolians deuterostomes, but ecdysozoan or other affinities are still argued.", "f": 518, "l": 511, "gf": 518, "gl": 502}, "Didazoon haoae": {"first": "Species: Cambrian Stage 3, ~518 Ma (Chengjiang only)", "last": "Species: ~518 Ma (Chengjiang only)", "status": "Extinct — vetulicolians died out in the middle Cambrian, ~502 Ma; most researchers think they were early deuterostomes, perhaps related to tunicates, which survive.", "group": "Vetulicolians (phylum or class Vetulicolia), ~518-502 Ma: Cambrian Stage 3 (Chengjiang, Sirius Passet, Emu Bay) to the Drumian (Skeemella, Utah); Didazoon is the type of the family Didazoonidae", "more": "A soft-bodied vetulicolian a few centimetres long (unverified: size), with a flexible, inflated front body of about six segments bearing five pairs of gill-like openings, and a seven-segment tail. Its describers read an endostyle-like structure (a feature of chordates) in the front body. Unlike Vetulicola it had no hard plates, so it is often reconstructed as a slow swimmer or drifter.", "f": 518, "l": 518, "gf": 518, "gl": 502}, "Eognathacantha ercainella": {"first": "Species: Cambrian Stage 3, ~518 Ma", "last": "Species: Stage 3, ~518 Ma (Chengjiang only, a single specimen)", "status": "Extinct — this genus; arrow worms survive today.", "group": "Arrow worms (Chaetognatha) and their stem relatives; grasping-spine fossils (protoconodonts) from ~538 Ma, arrow worms still live today", "more": "An arrow worm about 2.5 cm long with about 12 curved grasping spines and small teeth on the head, a pair of fins and a tail. Biomechanical study of its body proportions (Casenove et al. 2011) suggests it lived in open water. It is sometimes called the oldest arrow worm, but grasping-spine fossils (protoconodonts) are older, and Protosagitta is the same age.", "f": 518, "l": 518, "gf": 538, "gl": 0}, "Amiskwia sinica": {"first": "Species: Cambrian Stage 3, ~518 Ma; genus from the same time", "last": "Species: Stage 3, ~518 Ma (Chengjiang only); genus to the Wuliuan, ~506 Ma (A. sagittiformis, Burgess Shale)", "status": "Extinct — Amiskwia's line is gone; its likely relatives, arrow worms (and jaw worms and rotifers), survive today.", "group": "Probably stem-group arrow worms (or wider Gnathifera, jaw-bearing worms); ~538 Ma to today", "more": "A flattened, finned, soft-bodied swimmer of a few cm, with two tentacles on the head and a tail fin. Burgess Shale specimens of Amiskwia have tiny paired jaws, and it is argued to be either an early gnathiferan (Caron and Cheung 2019) or a stem arrow worm (Vinther and Parry 2019); the arrow-worm view is currently favoured. The Chinese species is rare and its jaws are not described, so its placement in Amiskwia is provisional (not confirmed).", "f": 518, "l": 506, "gf": 538, "gl": 0}, "Sinocylindra": {"first": "Species (S. yunnanensis): reported from the late Ediacaran, ~551 Ma (Miaohe Member) (not confirmed); genus from the same time", "last": "Species: Stage 4, ~510 Ma; genus to the Drumian, ~502 Ma (Marjum Formation, Utah)", "status": "Extinct — this form-genus; algae of many kinds survive today.", "group": "Multicellular eukaryotic algae (exact group unknown); algae over 1,000 million years old and still living", "more": "Thin, smooth, unbranched threads only 0.2-0.35 mm wide and 2-4 cm long, often curled, so it was flexible. It is regarded as a eukaryotic alga rather than a cyanobacterial sheath because of its size. A second species, S. linearis, is stiffer and straighter.", "f": 551, "l": 502, "gf": 1050, "gl": 0}};
const FOSSILS = {
"Hallucigenia fortis": "Named by Hou Xianguang and Jan Bergström in 1995 from the Chengjiang biota of Yunnan; the genus had been named by Conway Morris in 1977 for H. sparsa from the Burgess Shale, famously reconstructed upside down and back to front. Chengjiang specimens studied by Ramsköld and Hou (1991) showed paired legs on one side and spines on the other, helping to flip the animal the right way up. The genus is now among the best-understood lobopodians: Smith and Ortega-Hernández (2014) linked its claws to those of velvet worms, and Smith and Caron (2015) finally identified the head of H. sparsa, with simple eyes and a ring of teeth. A third species, H. hongmeia (Steiner et al. 2012), comes from slightly younger Stage 4 rocks of Yunnan (age as given in the paper's title; some databases list it as Stage 3).",
"Microdictyon sinicum": "The plates were named Microdictyon by Bengtson and colleagues in 1981, from loose phosphatic fossils found long before anyone knew what animal carried them; they are now known from Siberia, Kazakhstan, China, Australia, Scandinavia, Britain and North America. Whole animals of M. sinicum, described by Chen, Hou and Lu in 1989 from Chengjiang, revealed that the plates sat in pairs above the legs of a lobopodian. Chen and colleagues (2024) showed that the plates were moulted and replaced, like the cuticle of other moulting animals.",
"Luolishania longicruris": "Named by Hou Xianguang and Chen Junyuan in 1989 from the Chengjiang biota. Ma, Hou and Bergström redescribed it in detail in 2009. Miraluolishania haikouensis (Liu and Shu, 2004) was once kept separate but is now usually treated as the same species. Its filter-feeding front legs have been compared with those of the Burgess Shale Ovatiovermis and Collinsium, and Kihm and colleagues (2023) placed water bears close to this group.",
"Onychodictyon ferox": "Named by Hou Xianguang, Lars Ramsköld and Jan Bergström in 1991 from the Chengjiang biota. New specimens described by Ou, Shu and Mayer (2012, Nature Communications) revealed its head: eyes, a proboscis and branched antenna-like appendages. A second species, O. gracilis (Liu et al. 2008), has since been regarded as the same species, O. ferox.",
"Paucipodia inermis": "Named by Chen Junyuan, Zhou Guiqing and Lars Ramsköld in 1995 from the Chengjiang biota; the name means 'few feet, unarmed'. Hou, Ma, Zhao and Bergström redescribed it from more specimens in 2004 (Lethaia). A second species, P. haikouensis (Luo and Hu 1999), is listed in databases, but its status is uncertain (not confirmed).",
"Cardiodictyon catenulum": "Named by Hou Xianguang, Lars Ramsköld and Jan Bergström in 1991 from the Chengjiang biota. Strausfeld, Hou, Sayre and Hirth (2022, Science) reported fossilised nervous tissue: an unsegmented brain with three parts, which they compared with the brains of living arthropods. Budd and colleagues (2023) disputed both the identification of the nerve traces and the conclusions; the original authors replied the same year, and the question remains open.",
"Diania cactiformis": "Named by Liu Jianni and colleagues in 2011 (Nature) from the Chengjiang biota, nicknamed the 'walking cactus'. The claim that it had arthropod-like jointed legs, which would place it close to the arthropods, was challenged at once by Mounce and Wills (2011) and rejected after restudy by Ma and colleagues (2013-14) and Ou and Mayer (2018), who showed the legs were soft and ringed and lacked claws. Only a handful of specimens are known.",
"Facivermis yunnanicus": "Named by Hou Xianguang and Chen Junyuan in 1989 from the Chengjiang biota, it was first thought to be a polychaete-like worm and was later compared with lophophorates and even tongue worms (pentastomids). Howard and colleagues (2020, Current Biology) studied new specimens and the holotype and found paired eyes and fossils still inside their dwelling tubes. Their analyses placed it firmly among the luolishaniid lobopodians. A second species, F. longiusula, was first described as a priapulid worm (as Xishania, Hu 2002).",
"Jianshanopodia decora": "Named by Liu Jianni, Shu Degan, Han Jian, Zhang Zhifei and Zhang Xingliang in 2006 (Acta Palaeontologica Polonica), after the Jianshan locality near Haikou, Yunnan. It is known only from a few incomplete specimens. Its paired digestive glands, shared with Megadictyon, are an early form of the gut glands of arthropods.",
"Megadictyon haikouensis": "Named by Luo Huilin and Hu Shixue in 1999 from the Chengjiang biota near Haikou, Kunming. It is known from few specimens, mostly incomplete, so its length and number of legs (at least 8 pairs, perhaps 11-13) are estimates. Later studies of new material by Liu Jianni and colleagues (2007) (not confirmed) described the frontal appendages, mouth plates and gut glands that link it to Jianshanopodia and the radiodonts.",
"Cricocosmia jinningensis": "Named by Hou Xianguang and Sun Weiguo in 1988 from the Chengjiang biota. In a census of nearly 12,000 fossils near Haikou, Zhao and colleagues (2009) found it tied with the bradoriid Kunmingella (each ~19%) as the commonest species in storm-buried layers, just ahead of the brachiopod Diandongia (18%). Shi and colleagues (2021) described its paired underside projections, and in 2026 a growth study traced how its armour changed from juvenile to adult.",
"Maotianshania cylindrica": "Named by Sun Weiguo and Hou Xianguang in 1987, after Maotianshan hill, where the Chengjiang biota was discovered in 1984; it was first described as a horsehair worm (nematomorph). Later work placed it with the palaeoscolecid worms, and a 2026 review lists it among the three common palaeoscolecid-type worms of Chengjiang.",
"Mafangscolex sinensis": "First described by Hou Xianguang and Sun Weiguo in 1988 as Palaeoscolex sinensis, then moved to its own genus, Mafangscolex, named after Mafang village near Haikou (PBDB credits the genus to Hu 2005). Recent papers (Shi et al. 2021; Sui and Huang 2026) call the common Chengjiang species Mafangscolex yunnanensis instead, so which species name is correct needs checking (not confirmed).",
"Selkirkia elongata": "Selkirkia was named by Charles Walcott in 1911 from the Burgess Shale; the Chengjiang species S. elongata was named by Luo Huilin, Hu Shixue and colleagues in 1999, alongside S. sinica. Chengjiang Selkirkia are common enough that their guts and tail spines have been studied (Tian et al. 2015; Zhu et al. 2026). The Paleobiology Database does not list S. elongata as a separate species, so its validity versus S. sinica is unclear (not confirmed). Nanglu and Ortega-Hernández (2024) described S. tsering from the Fezouata Shale of Morocco, showing the genus outlived the Cambrian.",
"Sicyophorus": "Sicyophorus rara was named by Luo Huilin and Hu Shixue in 1999 from the Chengjiang biota. Two names given the same year by Hou Xianguang and colleagues (Protopriapulites haikouensis and Palaeopriapulites parvus) are now treated as synonyms of it. It is a typical but little-studied Chengjiang worm; a further possible record comes from the slightly younger Xiaoshiba biota (Hongjingshao Formation).",
"Diandongia pista": "Named by Rong Jiayu in 1974 from Yunnan. Zhang Zhifei and colleagues described specimens with preserved pedicles (2003) and the epibionts on its shells (2009, Proc. R. Soc. B). Zhao et al. (2009) counted it as 18% of fossils at a Haikou site, after Kunmingella and Cricocosmia (19% each). Its anatomy and classification were redescribed by Wang et al. (2022).",
"Lingulellotreta malongensis": "Named by Rong Jiayu in 1974 (originally in another genus) (not confirmed); it is one of the commonest Chengjiang brachiopods. Zhang Zhifei and colleagues (2005, Acta Zoologica) compared its soft parts with living Lingula and concluded that early lingulids lived on the surface, and that the 'unchanged living fossil' idea is overstated. It also occurs in the Guanshan biota and in Kazakhstan.",
"Heliomedusa orienta": "Named by Sun Weiguo and Hou Xianguang in 1987 as a jellyfish; Jin Yugan and Wang Huaiyu (1992, Lethaia) showed it is a brachiopod. Chen Junyuan et al. (2007) reinterpreted it as a discinid, while Zhang Zhifei et al. (2009) disputed this; Liang et al. (2020) re-examined its shell structure. It is common at Chengjiang and later sites, but its affinity is still unsettled.",
"Longtancunella chengjiangensis": "Named by Hou Xianguang and colleagues in 1999. Zhang Zhifei et al. described its clusters as a 'gregarious lingulid' (2007), then reinterpreted it as a soft-shelled stem rhynchonelliform brachiopod (Zhang et al. 2011, Lethaia). A second species with soft parts was described from the Hongjingshao Formation by Wang et al. (2022).",
"Linevitus": "Linevitus was named by Sysoev in 1958, on a poorly preserved Swedish type species. The Chengjiang hyolith long listed as Linevitus opimus (Yu 1974) was revised as the orthothecid Triplicatella opimus (Liu et al. 2020), with tentacles and gut preserved; Paramicrocornus ventricosus (Liu et al. 2022) is the abundant Chengjiang hyolithid-like form. Moysiuk et al. (2017, Nature) argued that hyoliths are lophophorates, and Sun et al. (2018) that they are stem brachiopods; Liu et al. (2019) disagreed, calling them basal lophotrochozoans.",
"Leptomitus teretiusculus": "Named by Chen Junyuan, Hou Xianguang and Lu Haozhi in 1989, in their study of Chengjiang leptomitid sponges, from the Yu'anshan Member near Chengjiang, Yunnan. It is one of the commoner Chengjiang sponges, often preserved whole with its spicule bundles. The genus Leptomitus was first named by Walcott in 1886 for Canadian Cambrian material and is also well known from the Burgess Shale.",
"Choia xiaolantianensis": "Choia was named by Walcott in 1920 from the Burgess Shale; the Chengjiang species C. xiaolantianensis is named after the Xiaolantian locality near Chengjiang (authorship, probably Hou et al. 1999, unverified). Choia is one of the longest-lived Cambrian sponge genera, with species in the Burgess Shale, Utah and Brazil, and the Early Ordovician Fezouata biota of Morocco.",
"Paraleptomitella": "Named by Chen Junyuan, Hou Xianguang and Lu Haozhi in 1989 (Acta Palaeontologica Sinica), from the Yu'anshan Member around Chengjiang, Yunnan, in the same study that named Leptomitus teretiusculus. Specimens are complete body fossils showing the spicule network, a level of preservation rarely seen outside Lagerstätten.",
"Xianguangia sinica": "Named by Chen Junyuan and Bernd-Dietrich Erdtmann in 1991 and honouring Hou Xianguang, discoverer of the Chengjiang biota. Ou Qiang and colleagues (2017) showed, using 85 new specimens, that fossils named Chengjiangopenna wangii and Galeaplumosus abilus are parts of the same animal, and placed it as a stem cnidarian. Zhao Yang and colleagues (2019) grouped it with Dinomischus and Daihua as sessile stem comb jellies, but Ou et al. (2022) again recovered these 'dinomischids' at the base of the cnidarians.",
"Dinomischus venustus": "The genus was named by Simon Conway Morris in 1977 for D. isolatus from the Burgess Shale. The Chengjiang species D. venustus was named by Chen Junyuan, Hou Xianguang and Lu Haozhi in 1989; its petals carry radial ridges. Zhao Yang and colleagues (2019) described new Chengjiang material showing tentacle-like structures with large cilia and proposed a stem-ctenophore position; a further species, D. nudus, was named from Utah in 2025.",
"Archisaccophyllia kunmingensis": "Named by Hou Xianguang, George Stanley Jr., Zhao Jie and Ma Xiaoya in 2005 (Lethaia, 'Cambrian anemones with preserved soft tissue from the Chengjiang biota'). Its anemone identity was questioned by Han et al. (2010), and Zhang & Holmer (2014, conference abstract) suggested it could be a phoronid, so its true affinity remains unclear.",
"Shankouclava": "Named by Chen Jun-Yuan and colleagues in 2003 (Proceedings of the National Academy of Sciences) from eight specimens found near Shankou village, Anning, west of Kunming; two species (S. shankouense and S. anningense) were named. Each specimen was isolated, so it was probably solitary rather than colonial. It is one of the two best candidates for the oldest tunicate; the same paper argued that the other candidate, Cheungkongella, is not a tunicate at all.",
"Stellostomites eumorphus": "Named by Sun Weiguo and Hou Xianguang in 1987 from Chengjiang, along with Rotadiscus. Chen and Zhou (1997) moved it into Eldonia (as E. eumorpha), but Zhu Maoyan, Zhao Yuanlong and Chen Junyuan (2002, Geobios) restored Stellostomites as a separate genus; the Paleobiology Database still lists it under Eldonia. Caron, Conway Morris and Shu (2010) grouped eldonioids with Herpetogaster and Phlogites as 'cambroernids', which they interpreted as primitive deuterostomes.",
"Rotadiscus grandis": "Named by Sun Weiguo and Hou Xianguang in 1987 from the Chengjiang biota. It long stood among the puzzling 'medusoid' discs. In 2023 Li Yujing, Frances Dunn, Duncan Murdock, Guo Jin, Imran Rahman and Cong Peiyun (Current Biology) described new, exceptionally preserved specimens, showing a horseshoe-shaped tentacle complex, and used it to reconstruct the ancestral deuterostome.",
"Wiwaxia papilio": "The correct spelling is Wiwaxia papilio ('butterfly'), named by Zhang Zhifei, Martin Smith and Shu Degan in 2015 (Scientific Reports, 'New reconstruction of the Wiwaxia scleritome, with data from Chengjiang juveniles'). The year before, Zhao Fangchen and colleagues (2014, Geological Magazine) had reported the first isolated Wiwaxia sclerites from Chengjiang. The articulated juveniles showed that the armour was made of nine equivalent transverse rows, which Zhang and colleagues compared with certain annelids, placing Wiwaxia close to the common ancestor of annelids and molluscs.",
"Orthrozanclus elongata": "Named by Zhao Fangchen, Martin Smith and colleagues in 2017 (Scientific Reports) from Chengjiang specimens (unverified: number of specimens). The genus had been named by Simon Conway Morris and Jean-Bernard Caron in 2007 for the Burgess Shale O. reburrus, which was presented as a link between Wiwaxia and Halkieria. Zhao and colleagues instead argued it is linked to Halkieria and the tommotiids, which would put a sclerite armour in the common ancestor of molluscs, annelids and brachiopods. Because Orthrozanclus is grammatically masculine, the epithet would normally be 'elongatus' under the zoological code (unverified whether any author has corrected it).",
"Cotyledion tylodes": "Named by Luo Huilin, Hu Shixue and colleagues in 1999 from the Chengjiang biota and first tentatively compared with echinoderms. Zhang Zhifei and colleagues (2013, Scientific Reports) studied 418 new specimens from the Jianshan and Erjie sections and reinterpreted it as a stem-group entoproct, tracing that phylum back to the Cambrian.",
"Fuxianospira": "Named by Chen Junyuan and Zhou Guiqing in 1997 after Fuxian Lake, which lies beside the Chengjiang fossil sites. It is the most abundant macroalga of the biota. Algae at Chengjiang are not very diverse and are thought to have formed the base of the food chain together with microbes.",
"Longfengshania": "First described by Du Rulin in 1982 from the Proterozoic Longshan Formation of Hebei, North China. It has since been found on five palaeocontinents, from Tonian to Ediacaran rocks in China, India, Canada and Siberia, and in the Cambrian Chengjiang biota, which is one of its youngest records.",
"Antennacanthopodia gracilis": "Named by Ou Qiang and colleagues in 2011 (Journal of Paleontology) from the Chengjiang biota, based on just two specimens, a well-preserved holotype and a poorer paratype. The authors argued that it is a stem-group velvet worm, and it is widely accepted as one, though lobopodian family trees still differ in detail.",
"Corynetis brevis": "Named by Luo Huilin and Hu Shixue in 1999 from Chengjiang. Huang Diying, Jean Vannier and Chen Junyuan (2004) described its anatomy and lifestyle alongside Anningvermis, now regarded as a synonym. A second species, C. fortis, was named from the Guanshan biota (Hu et al. 2012), and Liu et al. (2025) reported C. brevis from Guanshan too, extending the species into Stage 4.",
"Xiaoheiqingella peculiaris": "Named by Hu Shixue in 2002 (in Chen Liangzhong et al.'s monograph on the Chengjiang fauna), from the Kunming area. Yunnanpriapulus halteroformis, described by Huang Diying and colleagues in 2004, is considered the same animal. It is rare and small, and is mainly important as an early representative of the living priapulid group.",
"Tabelliscolex hexagonus": "Named by Han Jian and colleagues in 2003 from the Chengjiang biota; a second species, T. chengjiangensis, followed in 2007. It is rare: Shi, Howard, Edgecombe, Hou and Ma (2021, Journal of the Geological Society) reported only four new specimens. They used them to show that its repeated underside projections are a separate invention from the legs of lobopodians.",
"Paraselkirkia jinningensis": "Named by Hou Xianguang and colleagues in 1999 from Chengjiang, the same year Luo and Hu named Paraselkirkia sinica. Later work merged these tube worms into Selkirkia (PBDB lists P. jinningensis as a synonym of Selkirkia sinica). The name you see may depend on which source you follow.",
"Archotuba conoidalis": "Named by Hou Xianguang and colleagues in 1999 in their monograph on the Chengjiang fauna. A similar form described the same year by Luo Huilin, Hu Shixue and colleagues as A. elongata may be the same species; which name has priority is not settled in sources I could check (not confirmed).",
"Iotuba chengjiangensis": "Chen Junyuan and Zhou Guiqing named Iotuba chengjiangensis in 1997 from a single specimen, interpreted as a phoronid with a U-shaped gut; Chen later renamed the same fossil Eophoronis (2004). Neither name was validly published until Zhang et al. (2023) formally described it from 15 new specimens and showed it is an annelid, a cirratuliform 'cage worm'. It is sometimes misspelt 'Lotuba'.",
"Protosagitta spinosa": "Named by Hu Shixue in 2002 from the Chengjiang biota (author/year unverified). Vannier et al. (2007) described Chengjiang arrow worms with grasping spines and argued that Cambrian protoconodonts were chaetognath spines, making arrow worms among the earliest active predators. Only a handful of specimens are known.",
"Allonnia phrixothrix": "Allonnia was named by Doré and Reid in 1965 from isolated sclerites. The Chengjiang species A. phrixothrix was named by Stefan Bengtson and Hou Xianguang in 2001 from complete body fossils, which showed a flexible skin joined to the sclerites. Two more Chengjiang species, A. erjiensis (Yun et al. 2017) and the large, sparsely spined A. nuda (Cong et al. 2018), have since been described.",
"Palaeoconotuba yunnanensis": "Described by Hou Xianguang and colleagues in 1999 as the hyolith Burithes yunnanensis, from the Chengjiang biota. In 2023 Qu, Li and Ou (Palaeontology, doi:10.1111/pala.12636) restudied the material and found a whorl of tentacles, a funnel-shaped gut with one opening and no lid, unlike any hyolith; they moved it to a new genus, Palaeoconotuba, as an early tube-dwelling relative of jellyfish and hydroids, grouped with Cambrorhytium from the Burgess Shale.",
"Lingulella chengjiangensis": "Named by Jin Yugan, Hou Xianguang and Wang Huaiyu in 1993 from Chengjiang. Zhang Zhifei et al. (2005) used its soft parts to argue that early lingulids differed from living Lingula. PBDB lists it as Eoglossa chengjiangensis; Lingulella is an old 'catch-all' genus.",
"Yuganotheca elegans": "Named by Zhang Zhifei and colleagues in 2014 (Scientific Reports, doi:10.1038/srep04682) from more than 700 Chengjiang specimens near Kunming. The name honours Jin Yugan, a brachiopod specialist. It is regarded as a key intermediate between sessile tube-dwelling lophophorates and true brachiopods.",
"Saetaspongia densa": "Named by Dorte Mehl and Joachim Reitner in 1993 from the Chengjiang biota, in the same work that named Triticispongia. It is one of roughly 15 sponge genera recorded at Chengjiang, where sponges are the most diverse group after arthropods and worms (count approximate).",
"Triticispongia diagonata": "Named by Dorte Mehl and Joachim Reitner in 1993 from the Chengjiang biota of Yunnan. It is known from relatively few specimens; PBDB lists only a handful of occurrences, including in the Niutitang Formation of Guizhou.",
"Quadrolaminiella diagonalis": "Named by Chen Junyuan, Hou Xianguang and Li Guoxiang in 1990 (Acta Palaeontologica Sinica, 'New Lower Cambrian demosponges: Quadrolaminiella gen. nov.'). Two species are known, Q. diagonalis and Q. crassa, both from the Chengjiang area of Yunnan.",
"Batofasciculus ramificans": "Named by Hou Xianguang and colleagues in 1999 (in the Chinese-language Chengjiang fauna monograph) without a firm placement, it was later tentatively called a comb jelly. Ou Qiang and colleagues (2015, Science Advances) described new material showing a statolith in the apical organ and made it a member of their new class Scleroctenophora, comb jellies with an organic skeleton.",
"Sinoascus paillatus": "Named by Chen Junyuan and Zhou Guiqing in 1997 in their survey of the Chengjiang fauna, alongside Maotianoascus. It is known from few, poorly preserved specimens; the species name is spelled 'paillatus' in the original, though 'papillatus' appears in some later sources.",
"Daihua sanqiong": "Named by Zhao Yang and colleagues in 2019 (Current Biology) from the Chengjiang biota. It was the centrepiece of their argument that comb jellies descend from sessile, polyp-like suspension feeders; a Late Devonian relative, Daihuoides, was later described from Miguasha, Canada (Klug et al. 2021).",
"Stromatoveris psygmoglena": "Named by Shu Degan, Simon Conway Morris and colleagues in 2006 in Science, from the Chengjiang biota. Jennifer Hoyal Cuthill and Jian Han (2018, Palaeontology) studied 206 new specimens and argued that it links the Ediacaran biota to later animals. Its affinity is still disputed.",
"Phlogites longus": "Named by Luo Huilin and Hu Shixue in 1999 (in Luo et al. 1999) from the Chengjiang biota near Haikou; a second form, P. brevis, may be the same species. Hou Xianguang and colleagues (2006) erected the phylum Dendrobrachia for it, a name whose validity was defended in 2025 (Pérez and Gomes, Zootaxa). Caron, Conway Morris and Shu (2010, PLoS ONE) linked it with Herpetogaster and eldonioids as cambroernids.",
"Herpetogaster collinsi": "Named by Jean-Bernard Caron, Simon Conway Morris and Shu Degan in 2010 (PLoS ONE) from the Burgess Shale of British Columbia; over 160 specimens are now known there. The Chengjiang representative of the genus is a different species, H. haiyanensis, named by Yang Xianfeng and colleagues in 2020 (The Science of Nature) from a juvenile specimen; H. collinsi itself has been reported in China only from the younger Balang Formation of Hunan (Yang et al. 2023, PeerJ). So the card should use H. haiyanensis, or note that H. collinsi did not live at Chengjiang.",
"Galeaplumosus abilus": "Named by Hou, Aldridge, Siveter, Siveter, Williams, Zalasiewicz and Ma in 2011 (Current Biology) as 'an Early Cambrian hemichordate zooid' from a single Chengjiang specimen. Ou, Han, Zhang, Shu and colleagues (2017, PNAS, doi:10.1073/pnas.1701650114; abstract checked) showed that Galeaplumosus abilus and Chengjiangopenna wangii are fragments of Xianguangia sinica, so Galeaplumosus is a junior synonym.",
"Zhongjianichthys rostratus": "Named by Shu Degan in 2003 (Chinese Science Bulletin, 'A paleontological perspective of vertebrate origin') from the Chengjiang biota near Kunming; it is named after the late palaeontologist Yang Zhongjian (C.C. Young). It is far less well documented than Haikouichthys, and its validity as a separate genus has been questioned since 2012, though most lists still accept it.",
"Cathaymyrus diadexus": "Named by Shu Degan, Simon Conway Morris and Zhang Xingliang in 1996 (Nature, 'A Pikaia-like chordate from the Lower Cambrian of China') from the Chengjiang biota near Haikou. It is based on a single specimen (unverified: count), so it is one of the rarest animals in the scene. A second species, C. haikouensis, was named by Luo and colleagues in 2001. Some authors doubt it is a lancelet relative because the head is so poorly preserved.",
"Cheungkongella ancestralis": "Named by Shu Degan and colleagues in 2001 (Nature, 'An Early Cambrian tunicate from China') from the Chengjiang biota, on very limited material. In 2003 Chen Jun-Yuan and colleagues, describing Shankouclava, argued that 'Cheungkongella' has branching tentacles, may be a lophophorate-like animal and is not a tunicate; it has since been suggested to be a junior synonym of Phlogites longus. Other workers still treat it as a possible tunicate, so the question remains open.",
"Yuyuanozoon magnificissimi": "Named in 2003 by Chen Ailin, Feng Hongzhen, Zhu Maoyan and colleagues (Acta Geologica Sinica) from a single specimen from the Chengjiang biota. Li Yujing, Mark Williams, Sarah Gabbott and colleagues (2018, Journal of Paleontology) described new specimens and clarified the shape of its front opening and side openings. It remains rare.",
"Beidazoon venustum": "Named by Shu Degan in 2005 (in a Chinese Science Bulletin paper on the phylum Vetulicolia) from Chengjiang; 'Beida' refers to Peking University. Aldridge and colleagues described the same animal as Bullivetula variola in 2007, which is now treated as a junior synonym of Beidazoon venustum. It is rare.",
"Heteromorphus longicaudatus": "Named by Luo Huilin and Hu Shixue in 1999 (in Luo et al., a monograph on the Chengjiang fauna of the Kunming region), alongside the sister species H. confusus, which Chen and Zhou had first named Banffia confusa in 1997. H. longicaudatus may be a junior synonym of H. confusus, though the type specimens differ in shape, so both are often still listed.",
"Leanchoilia illecebrosa": "First described by Hou Xianguang in 1987 as Alalcomenaeus illecebrosus, from the Maotianshan Shale near Chengjiang, and moved to Leanchoilia by Hou and Bergström (1997). It is one of the better-known Chengjiang arthropods, with many complete specimens, restudied in detail by Liu et al. (2007). Related species are known from the Burgess Shale (L. superlata) and other mid-Cambrian sites, and the number of valid species is debated.",
"Alalcomenaeus cambricus": "Named by Simonetta in 1970 from the Burgess Shale, where it later proved to be common at newer quarry sites. Chengjiang specimens are rarer; in 2013 Tanaka et al. used CT scanning and iron-mapping of one of them to reveal a preserved brain and nerve cord whose layout matches that of living chelicerates (spiders, scorpions). Whether the Chengjiang material truly belongs to the Burgess species is not certain (not confirmed).",
"Haikoucaris ercaiensis": "Named by Chen, Waloszek and Maas in 2004 from the Ercaicun area near Haikou, Kunming (the source of its name). It is known from only a few specimens. The describers used it to argue that the great appendages of Cambrian arthropods correspond to the chelicerae (fangs/pincers) of spiders and horseshoe crabs.",
"Isoxys auritus": "Named by Jiang in 1982, it is one of the most abundant bivalved arthropods at Chengjiang, with hundreds of specimens. Its anatomy was described by Shu et al. (1995) and Vannier and Chen (2000), who argued that Isoxys was among the first animals to colonise open water; Fu et al. (2014) traced its growth and possible male/female differences, and Schoenemann and Clarkson (2011) studied its eyes. The genus has about 20 species worldwide, from Greenland's Sirius Passet to the Burgess Shale.",
"Chuandianella ovata": "First described by Li in 1975 as Mononotella ovata from shells alone; Hou and Bergström later gave it its own genus after complete specimens were found. It is common at Chengjiang. It was transferred to Waptia in 2004, but a 2022 restudy by Zhai et al. (Palaeontologia Electronica) rejected this and placed it among more primitive 'upper stem' arthropods.",
"Kylinxia zhangi": "Named by Zeng, Zhao, Niu, Zhu and Huang in 2020 (Nature), from six complete specimens from the Chengjiang area; the name comes from the qilin, a Chinese mythical chimera. It made headlines as a link between Opabinia/radiodonts and true arthropods. A later restudy questioned the five-eye interpretation (not confirmed).",
"Pectocaris spatiosa": "Named by Hou in 1999 and described in more detail by Hou et al. (2004, Journal of Paleontology), from the Chengjiang biota. Three more species have since been recognised: P. eurypetala (originally described as Odaraia eurypetala in 1987), P. inopinata (2021) and P. paraspatiosa (2024). Detailed studies of its limbs have made it a key example of early filter-feeding arthropods.",
"Tuzoia sinensis": "Named by Pan in 1957 from the Wulongqing Formation of eastern Yunnan (Stage 4), and later recorded from the Chengjiang biota. It remains poorly known, largely from isolated shells; whether all the Chengjiang shells belong to this species is uncertain (not confirmed). The genus Tuzoia was first described by Walcott from the Burgess Shale and is known worldwide, with about 14 species.",
"Synophalos xynos": "Chains of these tiny arthropods were reported by Hou, Siveter, Aldridge and Siveter in 2008 (Science) as 'collective behaviour in an Early Cambrian arthropod', and the species was named by the same team in 2009 (Palaeontology). The name means roughly 'company of travellers in the sea'. The chained arrangement is unique among known arthropods, living or fossil.",
"Amplectobelua symbrachiata": "Named by Hou, Bergström and Ahlberg in 1995 from the Chengjiang biota; some appendages had earlier been described as Anomalocaris trispinata (1992). Hundreds of specimens are known, mostly isolated front appendages but also whole bodies; Cong et al. (2017, BMC Evolutionary Biology) described its jaw-like neck plates, and Wu, Pates et al. (2024, National Science Review, doi:10.1093/nsr/nwad284) used 432 appendages to estimate its growth and maximum size. A second species, A. stephenensis, comes from the Burgess Shale.",
"Houcaris saron": "First named Anomalocaris saron by Hou, Bergström and Ahlberg in 1995 from Chengjiang, and moved to the new genus Houcaris (honouring Hou Xianguang) by Wu et al. in 2021 (PalZ). It is known only from frontal appendages. A related species, H. magnabasis, is known from Nevada, showing the genus spread across Cambrian oceans.",
"Lyrarapax unguispinus": "Named by Cong, Ma, Hou, Edgecombe and Strausfeld in 2014 (Nature) from nearly complete Chengjiang specimens preserving traces of brain, muscles and gut. Their claim that the radiodont front limbs connect to the foremost part of the brain was immediately debated in published comments. A second species, L. trilobus, was named by Liu et al. in 2018 (unverified year).",
"Yunnanoascus haikouensis": "Named by Hu Shixue and colleagues in 2007 in a paper on pelagic predators of the Chengjiang biota, from the Haikou area near Kunming. Han Jian and colleagues (2016) redescribed it as a jellyfish with rhopalia, but Moon, Caron & Moysiuk (2023), describing the Burgess Shale jellyfish Burgessomedusa, reinterpreted it as ctenophore-grade.",
"Maotianoascus octonarius": "Named by Chen Junyuan and Zhou Guiqing in 1997 from Maotianshan, the hill that gives its name to the Chengjiang shales. It was among the first fossil comb jellies recognised from Chengjiang, and Ou Qiang and colleagues (2015) amended it and placed it in Scleroctenophora.",
"Haikouichthys ercaicunensis": "Named in 1999 by Luo Huilin, Hu Shixue and colleagues in the same Nature paper (Shu et al. 1999, 'Lower Cambrian vertebrates from south China') that described Myllokunmingia; together they are the earliest widely accepted fish-like vertebrates. The type locality is Ercaicun near Haikou, Kunming. Over 500 specimens had been found by 2003, when Shu and colleagues (Nature) described its head, eyes, ear capsules and vertebral elements. In 2026 Lei, Zhang, Cong, Vinther and colleagues (Nature) reported a pair of pigmented pineal 'eyes' between the main eyes in myllokunmingiids.",
"Myllokunmingia fengjiaoa": "Named by Shu Degan, Zhang Xingliang and Han Jian in 1999 (in Shu et al. 1999, Nature, 'Lower Cambrian vertebrates from south China') from one specimen from the Yu'anshan Member at Ercaicun near Haikou, Kunming. With Haikouichthys it was hailed as the oldest vertebrate. In 2002 Hou Xianguang and colleagues (Proceedings of the Royal Society B) argued that Myllokunmingia, Haikouichthys and a new specimen all belong to one species; if so, Myllokunmingia is the name with priority. The question is still debated.",
"Haikouella lanceolata": "Named by Chen Jun-Yuan, Huang Di-Ying and Li Chia-Wei in 1999 (Nature, 'An early Cambrian craniate-like chordate') from more than 300 specimens (unverified: count) from near Haikou, Kunming. A second species, H. jianshanensis, was added by Shu Degan and colleagues in 2003 (Science), who preserved external gills. Cong Peiyun and colleagues (2015, Palaeontology) merged both into Yunnanozoon lividum, and the Paleobiology Database follows this; some researchers, including Tian et al. (2022), still discuss 'yunnanozoans' as a group of two genera.",
"Yunnanozoon lividum": "Named by Hou Xianguang, Lars Ramsköld and Jan Bergström in 1991 from the Chengjiang biota; the species name means 'lead-coloured', after the colour of the fossils. Chen Jun-Yuan and colleagues (1995, Nature) proposed it was the earliest chordate, a view disputed by Shu and colleagues (1996), who called it a hemichordate. In 2015 Cong Peiyun and colleagues (Palaeontology) studied hundreds of yunnanozoan specimens and concluded that Haikouella is the same animal, a junior synonym of Yunnanozoon lividum. Tian and colleagues (2022, Science) argued from microscopic structure that yunnanozoans are stem vertebrates, but He Kaiyue and colleagues (2025, Proceedings of the Royal Society B) argued the fossils were heated too much for such detail to survive.",
"Vetulicola cuneata": "Named by Hou Xianguang in 1987, from Chengjiang, in a paper on large arthropods, because its carapace-like front half was taken for a bivalved arthropod. In 2001 Shu Degan and colleagues (Nature, 'Primitive deuterostomes from the Chengjiang Lagerstätte') reinterpreted it as a deuterostome and founded the group Vetulicolia. It is one of the commoner vetulicolians, and some specimens carry clusters of a small tube-dwelling symbiont or parasite (Vermilituus gregarius). Four further species are known, two of them from the slightly younger Guanshan biota.",
"Didazoon haoae": "Named by Shu Degan and colleagues in 2001 in Nature ('Primitive deuterostomes from the Chengjiang Lagerstätte'), the paper that founded the Vetulicolia; the fossils came from the Dabanqiao area near Kunming. The genus name comes from the Chinese abbreviation for the China University of Geosciences. It underpinned the argument that vetulicolians had gill slits and were deuterostomes, although that interpretation has been disputed.",
"Eognathacantha ercainella": "Described by Chen Junyuan and Huang Diying in Science in 2002 as 'a possible Lower Cambrian chaetognath', from Ercaicun near Haikou, Kunming. It is known only from one complete specimen and its counterpart. Casenove et al. (2011) used its body proportions to argue that it swam in the water column.",
"Amiskwia sinica": "Amiskwia sagittiformis was named by Charles Walcott in 1911 from the Burgess Shale; the Chinese species A. sinica was named by Luo Huilin, Hu Shixue and colleagues from the Chengjiang biota (2002 per Wikipedia; the date and type details are unverified). The 2019 jaw discoveries (Caron and Cheung 2019, Communications Biology; Vinther and Parry 2019, Current Biology) were based on Burgess Shale fossils, not on A. sinica. Very few Chinese specimens exist.",
"Sinocylindra": "Sinocylindra yunnanensis was named by Chen Junyuan and Bernd-Dietrich Erdtmann in 1991 from Chengjiang. Similar threads were later reported from the Ediacaran Miaohe biota (Xiao et al. 2002) and from the Cambrian of Utah, giving it an unusually long range for a simple shape. S. linearis was named from Miaohe in 2017 (Ye et al.)."
};
const fossilNote = sp => FOSSILS[sp.genus] ?? (sp.phylum === FD ? "" : `Known from ${Object.keys(sp.at || {}).map(k => SITES[k]?.name).filter(Boolean).join("; ") || "Cambrian rocks"}.`);
// Pictures for the specimen cards: freely licensed fossil photographs and scientific reconstructions from Wikimedia Commons, chosen
// from the images on each species' Wikipedia article and checked by eye. Each is captioned as exactly what it is - a fossil of this
// species, a reconstruction, or a relative, named as such - with its author and licence; click one (on a screen) to open its page.
const PICS = {};
const CARD = (() => { const c = document.createElement("canvas"); c.width = 1536; c.height = 1600; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const G = new THREE.Group(), panel = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 1.0), new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false, toneMapped: false }));   // (drawn over everything, it hid the model on it)
  panel.renderOrder = 40; G.add(panel); const light = new THREE.PointLight(0xffffff, 1.5, 3, 1); light.position.set(0.3, 0.4, 0.4); G.add(light); G.visible = false; scene.add(G);
  return { c, t, G, panel, model: null, sp: null, at: V3(0, 0, 0), rects: [], sizeTxt: "" }; })();
// the pictures load as they are needed, and the card is drawn again when one arrives
const PIC_IMG = new Map();
function picImage(url) { let e = PIC_IMG.get(url); if (e) return e; const img = new Image(); img.crossOrigin = "anonymous"; e = { img, ok: false, failed: false }; PIC_IMG.set(url, e);   // (carried in the page: PIC_DATA)
  img.onload = () => { e.ok = true; if (CARD.sp) drawSpecimenCard(CARD.sp, CARD.sizeTxt); }; img.onerror = () => { e.failed = true; if (CARD.sp) drawSpecimenCard(CARD.sp, CARD.sizeTxt); }; img.src = (typeof PIC_DATA !== "undefined" && PIC_DATA[url]) || url; return e; }
function cardWrap(g, txt, x, y, w, lh, maxY) { let line = ""; for (const word of txt.split(" ")) { if (g.measureText(line + word).width > w && line) { g.fillText(line.trim(), x, y); y += lh; line = ""; if (y > maxY) return y; } line += word + " "; } if (line) g.fillText(line.trim(), x, y); return y + lh; }
function drawSpecimenCard(sp, sizeTxt) { const g = CARD.c.getContext("2d"), col = guideColour(sp.phylum), Gr = GROUPS[sp.phylum] || {}, latin = /^[A-Z][a-z]+( [a-z]+)?$/.test(sp.genus);
  g.clearRect(0, 0, 1536, 1600); g.fillStyle = "rgba(8,16,20,0.97)"; g.beginPath(); g.roundRect(4, 4, 1528, 1592, 36); g.fill(); g.strokeStyle = col; g.lineWidth = 4; g.stroke();
  g.fillStyle = col; g.fillRect(4, 330, 1528, 4); g.fillRect(1004, 350, 2, 1200);
  g.fillStyle = "#fff3da"; g.font = `${latin ? "italic " : ""}600 66px Georgia, serif`; let y = cardWrap(g, sp.genus, 48, 92, 900, 72, 300);   // (the model turns at the top right)
  g.fillStyle = col; g.font = "600 32px -apple-system, Helvetica, sans-serif"; y = cardWrap(g, Gr.formal || sp.phylum, 48, y + 4, 900, 40, 310);
  if (sizeTxt) { g.fillStyle = "#cfe0dc"; g.font = "500 32px -apple-system, Helvetica, sans-serif"; g.fillText(sizeTxt, 48, Math.min(y + 4, 312)); }
  // the pictures: a fossil photograph and a reconstruction where there are free ones, each labelled as what it is, with its credit
  const pics = PICS[sp.genus] || [], bw = pics.length > 1 ? 462 : 600; CARD.rects = []; y = 360;
  if (pics.length) { pics.slice(0, 2).forEach((p, k) => { const x0 = pics.length > 1 ? 40 + k * 482 : 212, e = picImage(p.u); g.fillStyle = "rgba(255,255,255,0.06)"; g.fillRect(x0, y, bw, 290);
      if (e.ok) { const r = Math.min(bw / e.img.width, 290 / e.img.height), w = e.img.width * r, h = e.img.height * r; g.drawImage(e.img, x0 + (bw - w) / 2, y + (290 - h) / 2, w, h); }
      else { g.fillStyle = "#7f9a96"; g.font = "500 24px -apple-system, Helvetica, sans-serif"; g.fillText(e.failed ? "needs an internet connection" : "loading the picture...", x0 + 20, y + 150); }
      CARD.rects.push({ x: x0, y, w: bw, h: 290, page: p.page });
      g.fillStyle = col; g.font = "700 24px -apple-system, Helvetica, sans-serif"; g.fillText(p.kind.toUpperCase(), x0, y + 322, bw);
      g.fillStyle = "#e4ecea"; g.font = "400 24px -apple-system, Helvetica, sans-serif"; cardWrap(g, p.cap, x0, y + 352, bw, 28, y + 380);
      g.fillStyle = "#8aa29e"; g.font = "400 19px -apple-system, Helvetica, sans-serif"; g.fillText(p.credit + " · Wikimedia Commons", x0, y + 410, bw); });
    y += 456; }
  else { g.fillStyle = "#8aa29e"; g.font = "italic 400 24px -apple-system, Helvetica, sans-serif"; g.fillText("No freely licensed picture of this one was found.", 48, y + 10); y += 50; }
  const sec = (title, body, y0) => { if (!body || y0 > 1500) return y0; g.fillStyle = col; g.font = "700 30px -apple-system, Helvetica, sans-serif"; g.fillText(title.toUpperCase(), 48, y0);
    g.fillStyle = "#e4ecea"; g.font = "400 28px -apple-system, Helvetica, sans-serif"; return cardWrap(g, body, 48, y0 + 38, 928, 34, 1540) + 10; };
  y = sec("What it was", sp.text, y + 20); y = sec("The fossils", fossilNote(sp), y); y = sec("Living relatives", Gr.kin, y); y = sec("Colour", Gr.col, y);
  drawWhen(g, sp, col);
  g.fillStyle = "#7f9a96"; g.font = "500 24px -apple-system, Helvetica, sans-serif";
  g.fillText(renderer.xr.isPresenting ? "point at the card and pull the trigger to close it" : "click a picture to open its page and check it · click the card or press E to close", 48, 1576); CARD.t.needsUpdate = true; }
// the right-hand column: when it lived - a timeline of the Silurian to the Carboniferous with its span on it (and its wider group's, fainter),
// and where you stand in time - then its first and last appearance in the rocks, whether it is extinct, and more about it
const SITE_MA = { chengjiang: 518, sirius: 518, reef: 518, emubay: 514, flinders: 518 };
const TL_PERIODS = [[560, 538.8, "EDIACARAN", "EDI."], [538.8, 521, "TERRENEUVIAN", "TERR."], [521, 506.5, "SERIES 2", "S. 2"], [506.5, 497, "MIAOLINGIAN", "MIAO."], [497, 485.4, "FURONGIAN", "FUR."], [485.4, 470, "ORDOVICIAN", "ORD."]];
function drawWhen(g, sp, col) { const R = RANGES[sp.genus] ?? (sp.of ? RANGES[sp.of] : null), x0 = 1036, w = 456, sans = "-apple-system, Helvetica, sans-serif"; let y = 380;
  g.fillStyle = col; g.font = `700 30px ${sans}`; g.fillText("WHEN IT LIVED", x0, y); y += 24;
  if (!R) { g.fillStyle = "#8aa29e"; g.font = `italic 400 26px ${sans}`; cardWrap(g, "Not a species: see the plant or animal it comes from.", x0, y + 34, w, 32, 1540); return; }
  // the scale: 430 to 350 million years ago, left to right, with an arrow running on to today for the lines that survive
  const ma0 = 545, ma1 = 475, X = ma => x0 + (ma0 - Math.min(ma0, Math.max(ma1, ma))) / (ma0 - ma1) * (w - 18), tY = y + 4, TH = 132;
  TL_PERIODS.forEach(([a, b, nm, sh], k) => { const xa = X(a), xb = X(b); g.fillStyle = k % 2 ? "rgba(255,255,255,0.11)" : "rgba(255,255,255,0.05)"; g.fillRect(xa, tY, xb - xa, TH);
    g.font = `600 14px ${sans}`; const t = g.measureText(nm).width < xb - xa - 6 ? nm : sh; if (g.measureText(t).width < xb - xa - 4) { g.fillStyle = "#9fb3af"; g.fillText(t, xa + 3, tY + 17); } });
  g.fillStyle = "#7f9a96"; g.font = `400 15px ${sans}`; for (const ma of [540, 520, 500, 480]) { g.fillRect(X(ma), tY + TH, 1, 6); g.fillText(ma + "", X(ma) - 12, tY + TH + 22); }
  g.fillText("million years ago", x0 + w - 118, tY + TH + 44);
  const bar = (a, b, yy, hh, c, label) => { const xa = X(a), xb = b <= 0 ? x0 + w - 8 : X(b); g.fillStyle = c; g.fillRect(xa, yy, Math.max(4, xb - xa), hh);
    if (b < ma1) { g.beginPath(); g.moveTo(xb, yy - 5); g.lineTo(xb + 9, yy + hh / 2); g.lineTo(xb, yy + hh + 5); g.fill(); }
    if (a > ma0) { g.beginPath(); g.moveTo(xa, yy - 5); g.lineTo(xa - 8, yy + hh / 2); g.lineTo(xa, yy + hh + 5); g.fill(); }
    g.font = `600 16px ${sans}`; const lw = g.measureText(label).width; g.fillStyle = "#e4ecea"; g.fillText(label, Math.max(x0 + 2, Math.min(xa, x0 + w - lw - 4)), yy - 6); };
  if (R.gf) bar(R.gf, R.gl, tY + 50, 9, "rgba(180,200,196,0.55)", R.gl <= 0 ? "its group, on to today" : R.gl < ma1 ? "its group, on past this scale" : "its group");
  bar(R.f, R.l, tY + 92, 16, col, R.l <= 0 ? "it, on to today" : R.l < ma1 ? "it, on past this scale" : "it");
  const hx = X(SITE_MA[SITE_KEY] ?? 380); g.strokeStyle = "#fff3da"; g.lineWidth = 2; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(hx, tY + 24); g.lineTo(hx, tY + TH); g.stroke(); g.setLineDash([]);
  g.fillStyle = "#fff3da"; g.font = `700 15px ${sans}`; g.fillText("YOU ARE HERE", Math.min(hx + 4, x0 + w - 104), tY + TH - 6);
  y = tY + TH + 84; const line = (k, v) => { if (!v || y > 1500) return; g.fillStyle = col; g.font = `700 22px ${sans}`; g.fillText(k.toUpperCase(), x0, y); g.fillStyle = "#e4ecea"; g.font = `400 26px ${sans}`; y = cardWrap(g, v, x0, y + 32, w, 31, 1540) + 8; };
  line("First appears", R.first); line("Last known", R.last); line("Did it survive?", R.status); line("Its group", R.group);
  if (R.more && y < 1420) { y += 10; g.fillStyle = col; g.font = `700 30px ${sans}`; g.fillText("MORE ABOUT IT", x0, y); g.fillStyle = "#e4ecea"; g.font = `400 26px ${sans}`; cardWrap(g, R.more, x0, y + 38, w, 32, 1540); } }
function openCard(it) { const sp = it.sp, first = !LOGGED.has(sp); LOGGED.add(sp); drawJournal(); CARD.sp = sp; CARD.sizeTxt = it.sizeTxt; drawSpecimenCard(sp, it.sizeTxt);
  // it opens in front of you and stays there: a card standing in the world, not stuck to your view
  const cam = camera.getWorldPosition(V3(0, 0, 0)), f = camera.getWorldDirection(V3(0, 0, 0)); f.y = Math.max(-0.3, Math.min(0.3, f.y)); f.normalize();
  CARD.G.position.copy(cam).addScaledVector(f, renderer.xr.isPresenting ? 1.0 : 0.85); CARD.G.position.y -= 0.05; CARD.G.lookAt(cam); CARD.at.copy(cam);
  if (CARD.model) { CARD.G.remove(CARD.model); CARD.model = null; }
  const L = LIFE.find(q => q.sp === sp), F = FLIFE.filter(q => q.fl === sp)[0], piv = new THREE.Group();
  const parts = L ? [new THREE.Mesh(L.im.geometry, L.im.material.clone())] : F ? [new THREE.Mesh(F.im.geometry, F.im.material), ...(F.lf ? [new THREE.Mesh(F.lf.geometry, F.lf.material)] : [])] : [];
  for (const m of parts) { m.material = m.material.clone ? m.material : m.material; piv.add(m); }
  if (parts.length) { const box = new THREE.Box3().setFromObject(piv), size = box.getSize(V3(0, 0, 0)), k = 0.24 / Math.max(size.x, size.y, size.z, 1e-4), ctr = box.getCenter(V3(0, 0, 0));
    for (const m of parts) { m.position.sub(ctr); m.material.fog = false; } piv.scale.setScalar(k); const hold = new THREE.Group(); hold.add(piv); hold.position.set(0.3, 0.37, 0.06); hold.renderOrder = 41; CARD.G.add(hold); CARD.model = hold; }
  CARD.sp = sp; CARD.G.visible = true; if (first) say(`<b>${sp.genus}</b> · new to your journal.`, 5); }
const closeCard = () => { CARD.G.visible = false; CARD.sp = null; };
function cardStep(dt) { if (!CARD.G.visible) return; if (CARD.model) CARD.model.children[0].rotation.y += dt * 0.5;
  if (camera.getWorldPosition(V3(0, 0, 0)).distanceTo(CARD.at) > 6) closeCard(); }   // walk away and it is put away
// what a ray from your eye (a click) or your hand (the trigger) touches: the open card, or a label
function guideRay(o, d) { const rc = new THREE.Raycaster(o, d, 0, 80); rc.camera = camera;
  if (CARD.G.visible) { const h = rc.intersectObject(CARD.panel)[0]; if (h) { const px = h.uv.x * 1536, py = (1 - h.uv.y) * 1600, r = CARD.rects.find(r => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h);
      if (r && !renderer.xr.isPresenting) window.open(r.page, "_blank", "noopener"); else closeCard(); return true; } }
  const hits = rc.intersectObjects(GUIDE.slots.filter(S => S.card.visible && S.it).map(S => S.card)); if (!hits.length) return false;
  const S = GUIDE.slots.find(S => S.card === hits[0].object); if (S) { openCard(S.it); return true; } return false; }
// ---------- VR ----------
const VRB = document.getElementById("vr"), prevB = {}; let snap = true, vrTurn = 0;
const tap = (k, gp, i) => { const p = !!gp.buttons[i]?.pressed, was = prevB[k + i]; prevB[k + i] = p; return p && !was; };
const stick = a => { if (!a) return [0, 0]; const q = a.length >= 4 && Math.abs(a[2]) + Math.abs(a[3]) >= Math.abs(a[0]) + Math.abs(a[1]) ? 2 : 0;
  const x = a[q] || 0, y = a[q + 1] || 0; return [Math.abs(x) > 0.15 ? x : 0, Math.abs(y) > 0.15 ? y : 0]; };
const vrC = document.createElement("canvas"); vrC.width = 1024; vrC.height = 360; const vrT = new THREE.CanvasTexture(vrC); vrT.colorSpace = THREE.SRGBColorSpace;
const vrPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.197), new THREE.MeshBasicMaterial({ map: vrT, transparent: true, depthTest: false, toneMapped: false, fog: false }));
vrPanel.renderOrder = 20; vrPanel.position.set(0, -0.3, -0.75); vrPanel.rotation.x = -0.35; vrPanel.visible = false; camera.add(vrPanel);
function drawVR(txt) { const g = vrC.getContext("2d"); g.clearRect(0, 0, 1024, 360); if (!txt) { vrT.needsUpdate = true; return; } g.fillStyle = "rgba(8,20,24,.85)"; g.beginPath(); g.roundRect(0, 0, 1024, 360, 22); g.fill();
  g.fillStyle = "#e6f0ee"; g.font = "27px -apple-system, Helvetica, sans-serif"; const words = txt.replace(/<br>/g, " ").replace(/<[^>]+>/g, "").split(" "); let ln = "", y = 46, n = 0;
  for (const w of words) { if (g.measureText(ln + w).width > 970) { g.fillText(ln, 26, y); y += 34; ln = ""; if (++n >= 9) break; } ln += w + " "; } g.fillText(ln, 26, y); vrT.needsUpdate = true; }
const wristT = new THREE.CanvasTexture(WRISTC); wristT.colorSpace = THREE.SRGBColorSpace;
const wrist = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.125), new THREE.MeshBasicMaterial({ map: wristT, transparent: true, toneMapped: false, fog: false })); wrist.position.set(0, 0.05, 0.05); wrist.rotation.x = -1.0; wrist.visible = false;
// in the headset, a thin pointer from your right hand; aim it at a label (it turns gold) and pull the trigger to open its card
const HANDS = [0, 1].map(i => { const c = renderer.xr.getController(i); rig.add(c); c.addEventListener("connected", e => { c.userData.hand = e.data.handedness; });
  c.addEventListener("selectstart", () => { if (c.userData.hand === "right" && GUIDE.on) guideRay(c.getWorldPosition(V3(0, 0, 0)), V3(0, 0, -1).applyQuaternion(c.getWorldQuaternion(new THREE.Quaternion()))); }); return c; });
const BEAM = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 1, 5).translate(0, -0.5, 0).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8fe4ff, transparent: true, opacity: 0.55, depthTest: false, fog: false })); BEAM.renderOrder = 45; BEAM.visible = false;
function handRay() { const c = HANDS.find(h => h.userData.hand === "right"); if (!renderer.xr.isPresenting || !c || !GUIDE.on) { BEAM.visible = false; return; } if (BEAM.parent !== c) c.add(BEAM);
  const rc = new THREE.Raycaster(c.getWorldPosition(V3(0, 0, 0)), V3(0, 0, -1).applyQuaternion(c.getWorldQuaternion(new THREE.Quaternion())), 0, 80); rc.camera = camera;
  const on = rc.intersectObjects([...GUIDE.slots.filter(S => S.card.visible).map(S => S.card), ...(CARD.G.visible ? [CARD.panel] : [])])[0];
  BEAM.visible = true; BEAM.scale.z = on ? on.distance : 3; BEAM.material.color.setHex(on ? 0xffd060 : 0x8fe4ff); }
for (const i of [0, 1]) { const grip = renderer.xr.getControllerGrip(i); rig.add(grip); grip.addEventListener("connected", e => { if (e.data.handedness === "left") grip.add(wrist); }); }
if (navigator.xr) navigator.xr.isSessionSupported("immersive-vr").then(ok => { if (!ok) return; VRB.style.display = "block";
  VRB.onclick = async () => { const s = await navigator.xr.requestSession("immersive-vr", { optionalFeatures: ["local-floor"] });
    renderer.xr.setReferenceSpaceType("local-floor"); renderer.xr.setFoveation(1.0); renderer.xr.setFramebufferScaleFactor(0.8);
    await renderer.xr.setSession(s); start(); camera.position.set(0, 0, 0); vrTurn = yaw; vrPanel.visible = true; wrist.visible = true; vrDirty = true;
    s.addEventListener("end", () => { camera.position.set(0, 1.6, 0); rig.rotation.set(0, 0, 0); vrPanel.visible = false; wrist.visible = false; }); }; });

// ---------- the loop ----------
const clock = new THREE.Clock(), fwd = V3(0, 0, 0), side = V3(0, 0, 0), UP = V3(0, 1, 0);
let hudT = 0, wristTm = 0, loopErrs = 0;
updateGround(P_.x, P_.z, 99); drawJournal();
renderer.setAnimationLoop(() => { try { frame(); } catch (e) { if (loopErrs++ < 5) console.error(e); renderer.render(scene, camera); } });
// ---------- weather ----------
// The Late Devonian sites lay in the tropics, with a warm, seasonal climate. Here the weather drifts through fair spells, cloud, showers and,
// now and then, a storm: the sky darkens, rain sweeps in, the sea gets up, lightning and thunder. (Storm-laid beds and the floods that carried
// whole plants into the Miguasha estuary are in the rocks.) It is worked out from the time, so it is the same for the same hour.
let gameH = 0;   // hours since you arrived (the clock's hour wraps each day; this does not)
const WEATHER = { cloud: 0, rain: 0, storm: 0, flash: 0, flashT: 8, said: 0 };
const WEATHER_PHASE = { chengjiang: 71.5, sirius: 178.5, reef: 134, emubay: 27, flinders: 72 };   // (each site its own weather; each starts fair, and showers come later in the day)
function weatherStep(dt, el, under, cam) { const h = gameH + (WEATHER_PHASE[SITE_KEY] ?? 0);
  const w = 0.5 + 0.22 * Math.sin(h * 0.29) + 0.17 * Math.sin(h * 0.113 + 1.7) + 0.11 * Math.sin(h * 0.71 + 4.1);
  const W = WEATHER; W.cloud = sstepN(w, 0.5, 0.68); W.rain = sstepN(w, 0.62, 0.74); W.storm = sstepN(w, 0.78, 0.86);
  if (W.rain > 0.3 && W.said !== 1 && !under) { W.said = 1; say(W.storm > 0.2 ? "A storm is breaking over you." : "Rain sweeps in.", 5); } else if (W.rain < 0.05 && W.said === 1) { W.said = 2; say("The rain passes.", 4); }
  // lightning: a flash, and the thunder after it, later the further off it struck
  W.flash = Math.max(0, W.flash - dt * 6); W.flashT -= dt;
  if (W.storm > 0.3 && W.flashT < 0) { W.flashT = 4 + Math.random() * 14 / W.storm; W.flash = 1; const km = 1 + Math.random() * 7; SOUND.thunder(km * 1000 / 343, km); }
  // the rain itself: streaks falling round you, slanting with the wind
  RAIN.visible = W.rain > 0.02 && !under; if (RAIN.visible) { RAIN.position.set(cam.x, cam.y, cam.z); RAIN.material.opacity = 0.32 * W.rain;
    const a = RAIN.geometry.attributes.position, fall = (7 + 3 * W.storm) * dt, drift = (1 + 3 * W.storm) * dt; for (let i = 0; i < a.count; i += 2) { let y = a.getY(i) - fall; let x = a.getX(i) + drift;
      if (y < -8) { y += 18; x = (Math.random() - 0.5) * 30; a.setZ(i, (Math.random() - 0.5) * 30); a.setZ(i + 1, a.getZ(i)); } if (x > 15) x -= 30; a.setXYZ(i, x, y, a.getZ(i)); a.setXYZ(i + 1, x - 0.06 - 0.2 * W.storm, y + 0.55, a.getZ(i)); } a.needsUpdate = true; } }
const RAIN = (() => { const N = 1400, p = new Float32Array(N * 6); for (let i = 0; i < N; i++) { const x = (Math.random() - 0.5) * 30, y = Math.random() * 18 - 8, z = (Math.random() - 0.5) * 30; p.set([x, y, z, x - 0.06, y + 0.55, z], i * 6); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3));
  const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xc8d0d8, transparent: true, opacity: 0, depthWrite: false })); m.frustumCulled = false; m.visible = false; scene.add(m); return m; })();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.1), t = clock.elapsedTime, vr = renderer.xr.isPresenting;
  if (started) { clockH = (clockH + dt * ENV.dayH / (DAY_REAL_MIN * 60)) % ENV.dayH; gameH += dt * ENV.dayH / (DAY_REAL_MIN * 60); }
  SEA = ENV.tideAmp * Math.sin(clockH / ENV.dayH * Math.PI * 2 * ENV.tidesPerDay + 0.7);
  let mx = 0, my = 0, run = 1, up = 0;
  if (vr) { const s = renderer.xr.getSession();
    for (const src of s?.inputSources || []) { const gp = src.gamepad; if (!gp) continue; const [ax, ay] = stick(gp.axes);
      if (src.handedness === "left") { mx += ax; my += ay; if (tap("L", gp, 4)) fast = (fast + 1) % 6; if (tap("L", gp, 5)) flying = !flying; }
      else { if (gp.buttons[0]?.value > 0.3) run = 2.5; if (tap("R", gp, 4)) interact(); if (tap("R", gp, 3)) { GUIDE.on = !GUIDE.on; localStorage.setItem("devonian_guide", GUIDE.on ? "on" : "off"); say(GUIDE.on ? "Field guide labels on." : "Field guide labels off.", 4); } if (swimming || flying) up = -ay * 0.8; if (tap("R", gp, 5)) up = 0;
        if (Math.abs(ax) > 0.7 && snap) { vrTurn -= Math.sign(ax) * Math.PI / 6; snap = false; } else if (Math.abs(ax) < 0.3) snap = true; } }
    rig.rotation.y = vrTurn; fwd.set(0, 0, -1).applyQuaternion(camera.quaternion).applyQuaternion(rig.quaternion); }
  else { camera.rotation.set(pitch, yaw, 0, "YXZ"); camera.getWorldDirection(fwd); if (keys.KeyW || keys.ArrowUp) my -= 1; if (keys.KeyS || keys.ArrowDown) my += 1; if (keys.KeyD) mx += 1; if (keys.KeyA) mx -= 1;
    if (keys.ShiftLeft || keys.ShiftRight) run = 2.5; if (keys.ArrowLeft) yaw += 1.6 * dt; if (keys.ArrowRight) yaw -= 1.6 * dt; up = (keys.Space ? 1 : 0) - (keys.KeyC ? 1 : 0); }
  WL = waterLevel(P_.x, P_.z); const floorY = baseH(P_.x, P_.z), eyeY = P_.y + 1.6, waterD = WL - floorY;   // (WL: the sea, or the river or pond you are in)
  swimming = !flying && waterD > Math.min(1.3, Math.max(0.9, camera.position.y * 0.8));                                                   // deeper than chest height: you swim
  const look = fwd.clone(); side.crossVectors(V3(fwd.x, 0, fwd.z).normalize(), UP).normalize();
  if (swimming) { const sp = (0.9 * run) * PACE[fast], f = V3(look.x, look.y, look.z).normalize();   // swim where you look; fins
    P_.x += (f.x * -my + side.x * mx) * sp * dt; P_.z += (f.z * -my + side.z * mx) * sp * dt; P_.y += (f.y * -my + up * 0.8) * sp * dt;
    P_.y = clampN(P_.y, baseH(P_.x, P_.z) + 0.25, WL + 0.3 - camera.position.y); }   // up to floating at the surface, your head (at its real height) out of the water                        // between the floor and floating at the surface
  else { fwd.y = 0; fwd.normalize(); const sp = (waterD > 0.4 ? 0.8 : 1.4) * run * PACE[fast];
    P_.x += (fwd.x * -my + side.x * mx) * sp * dt; P_.z += (fwd.z * -my + side.z * mx) * sp * dt; const g = baseH(P_.x, P_.z);
    if (flying) P_.y = Math.max(g, P_.y + up * Math.max(4, sp) * dt); else P_.y = g > P_.y ? Math.min(g, P_.y + 4 * dt) : Math.max(g, P_.y - 6 * dt); }
  rig.position.set(P_.x, P_.y, P_.z);
  updateGround(P_.x, P_.z); updateLife(t, dt); if (!floraAt0 || Math.hypot(P_.x - floraAt0[0], P_.z - floraAt0[1]) > 40) { refreshFlora(); floraAt0 = [P_.x, P_.z]; }
  biomeT -= dt; if (biomeT <= 0 && started) { biomeT = 0.5; const b = biomeAt(P_.x, P_.z); if (b !== biomeNow) { biomeNow = b; const first = !PLACES_SEEN.has(b); PLACES_SEEN.add(b); drawJournal(); if (first) say(`<b>${BIOMES[b][0]}</b> · ${BIOMES[b][1]}`, 18); } }
  // the scuba: air used faster the deeper you are; refilled when you are back on land
  const camY = camera.getWorldPosition(V3(0, 0, 0)).y; depthNow = Math.max(0, WL - camY);
  if (depthNow > 0.2) { TANK.bar = Math.max(0, TANK.bar - 20 * (1 + depthNow / 10) / TANK.litres / 60 * dt); diveMin += dt / 60; maxDepth = Math.max(maxDepth, depthNow); }
  else if (waterD < 0.1 && TANK.bar < 200) { TANK.bar = Math.min(200, TANK.bar + 40 * dt); if (TANK.bar >= 200) { diveMin = 0; maxDepth = 0; } }
  if (depthNow > 50 && !frame.deepSaid) { frame.deepSaid = true; say(ENV.deepNote, 14); } if (depthNow < 40) frame.deepSaid = false;
  if (TANK.bar <= 0 && depthNow > 0.2) { P_.y = Math.min(P_.y + 1.2 * dt, WL + 0.3 - camera.position.y); if (msgT <= 0) say("Your tank is empty: you are rising to the surface. Swim back to shore to swap tanks.", 8); }
  // sun, moon and sky through the day; the light dims and turns green-blue underwater
  const dayA = (clockH / ENV.dayH * 24 - 6) / 12 * Math.PI, el = Math.sin(dayA), sunDir = V3(-Math.cos(dayA), Math.max(el, -0.3), 0.3).normalize();
  sun.position.copy(rig.position).addScaledVector(sunDir, 800); sun.target.position.copy(rig.position);
  const day = clampN(el * 3 + 0.3, 0, 1), dusk = clampN(1 - Math.abs(el) * 4, 0, 1) * (el > -0.15 ? 1 : 0), under = depthNow > 0.05, att = under ? Math.exp(-depthNow / 9) : 1;
  weatherStep(dt, el, under, camera.getWorldPosition(V3(0, 0, 0))); const Wc = WEATHER.cloud, Wf = WEATHER.flash;
  SOUND.step(dt, null, under, t); netStep(dt);
  sun.intensity = 2.5 * ENV.sunL * clampN(el * 3, 0, 1) * att * (1 - 0.8 * Wc); sun.color.setRGB(1, 0.9 - 0.3 * dusk, 0.78 - 0.45 * dusk); hemi.intensity = ((0.12 + 1.0 * day) * (1 - 0.3 * Wc) + 2.5 * Wf) * (under ? 0.5 + 0.5 * att : 1);   // (a lightning flash lights everything)
  const upC = ENV.skyUp.clone().multiplyScalar(0.05 + 0.95 * day), hor = ENV.skyHor.clone().multiplyScalar(0.06 + 0.94 * day).lerp(new THREE.Color(0.95, 0.5, 0.28), dusk * 0.65);
  { const grey = new THREE.Color(0.42, 0.45, 0.48).multiplyScalar(0.08 + 0.92 * day); upC.lerp(grey, Wc * 0.85); hor.lerp(grey.multiplyScalar(1.1), Wc * 0.75); if (Wf > 0) { upC.lerp(new THREE.Color(0.9, 0.92, 1), Wf * 0.7); hor.lerp(new THREE.Color(0.9, 0.92, 1), Wf * 0.7); } }   // cloud, and lightning
  skyMat.uniforms.up.value.copy(upC); skyMat.uniforms.hor.value.copy(hor); sky.position.copy(rig.position);
  if (under) { const u = new THREE.Color(...SITE.water).multiplyScalar((0.2 + 0.8 * day) * (0.35 + 0.65 * att)); scene.fog.color.copy(u); scene.fog.density = ENV.murk; renderer.setClearColor(u); sky.visible = false; }
  else { scene.fog.color.copy(hor); scene.fog.density = (IS_HEADSET ? 0.00016 : 0.00011) * (1 + 12 * WEATHER.rain + 25 * WEATHER.storm); sky.visible = true; }   // rain closes the view in
  sunDisc.position.copy(rig.position).addScaledVector(sunDir, 45000); sunDisc.lookAt(rig.position); sunDisc.visible = el > -0.05 && !under && Wc < 0.7; sunDisc.material.color.setRGB(1, 0.95 - 0.35 * dusk, 0.85 - 0.5 * dusk);
  const moonDir = V3(Math.cos(dayA + 2.4), Math.sin(dayA + 2.4) * 0.8 + 0.1, -0.25).normalize(); moonDisc.position.copy(rig.position).addScaledVector(moonDir, 45000); moonDisc.lookAt(rig.position); moonDisc.visible = moonDir.y > 0 && !under; moonDisc.material.opacity = 0.35 + 0.65 * (1 - day);
  placeWater(); const U = WATER_U; U.uT.value = t; U.uSea.value = SEA; U.uSwell.value = (SITE.swell ?? 0.45) * (1 + 0.5 * WEATHER.rain + 1.6 * WEATHER.storm); U.uSky.value.copy(upC); U.uHor.value.copy(hor); U.uSun.value.copy(sunDir);
  U.uSunC.value.copy(sun.color).multiplyScalar(clampN(el * 4, 0, 1)); U.uShallow.value.setRGB(...(SITE.shallow ?? [0.16, 0.16, 0.09])); U.uDeep.value.setRGB(...(SITE.deep ?? [0.04, 0.12, 0.14])); U.uUnder.value = under ? 1 : 0; U.uDay.value = day;   // from below, the surface glows with daylight
  snow.visible = under; if (under) { const cp = camera.getWorldPosition(V3(0, 0, 0)); snow.position.set(Math.round(cp.x / 30) * 30, cp.y, Math.round(cp.z / 30) * 30);
    const a = snow.geometry.attributes.position; for (let i = 0; i < NSNOW; i++) { let y = a.getY(i) - dt * 0.02; if (y < -15) y += 30; a.setY(i, y); } a.needsUpdate = true; }
  if (LENS.visible) { LENS.userData.piv.rotation.y += dt * 0.5; LENS.userData.piv.rotation.x = 0.5; lensT -= dt; if (lensT <= 0) LENS.visible = false; }
  msgT -= dt; if (msgT <= 0 && MSG.style.display !== "none") { MSG.style.display = "none"; msgText = ""; vrDirty = true; }
  wristTm -= dt; if (wristTm <= 0) { wristTm = 0.25; drawWrist(WRISTC.getContext("2d"), 512, 400); wristT.needsUpdate = true; }
  hudT -= dt; if (hudT <= 0) { hudT = 0.3; const near = nearestAnimal(swimming ? 6 : 3), nf = swimming ? null : nearestFind();
    // you come upon something: the first time, a word to say so (the world has things in it to stumble on, if you walk and look)
    if (nf && !NOTICED.has(nf.sp) && !LOGGED.has(nf.sp)) { NOTICED.add(nf.sp); say(`You have come upon something: ${nf.sp.hint}. Press E to look.`, 9); }
    HUD.innerHTML = `<b>${ENV.dateLabel}</b> · ${ENV.siteLabel}<br>${biomeNow ? `<span style="color:#ffe9a8">${BIOMES[biomeNow][0]}</span> · ` : ""}${swimming ? `diving · ${depthNow.toFixed(1)} m` : waterD > 0.3 ? "wading" : flying ? "flying (to look around)" : "on foot"}${fast ? ` · pace ×${PACE[fast]}` : ""}${near ? ` · nearby: ${LOGGED.has(near.sp) ? "<i>" + near.sp.genus + "</i>" : "an animal: press E to examine"}` : nf ? ` · nearby: ${LOGGED.has(nf.sp) ? nf.sp.genus : "something unusual: press E to look"}` : ""}<br>
      <span style="color:#8ab0ac;font-size:12.5px">WASD move · drag to look · in the sea you swim where you look (space up, C down) · shift faster · − / = pace · E examine · H labels · F fly</span>`;
    if (vr && (vrDirty || ((t * 3) | 0) % 3 === 0)) { drawVR(msgText); vrDirty = false; } }
  guideStep(dt); cardStep(dt); handRay();
  renderer.render(scene, camera);
}
