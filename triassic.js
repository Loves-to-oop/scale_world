const PAGE_KEY = "triassic";   // (rooms for exploring together are kept apart from other worlds')
// devonian.js -- a day in the Late Devonian, about 380 million years ago: a biologist with scuba gear, on the coasts, rivers and reefs
// of five real places of that time. Built into devonian.html by build.py; the world is generated without end (?seed=2 for another).
// It runs on the same engine as cambrian.js; the date, air, plants and animals follow the literature (see the notes by each).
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
// The Ischigualasto-Villa Unión basin: a rift valley running roughly NW-SE, its floor a broad river plain, walled by mountains several
// kilometres off on either side. c (the old "land" value) is here how far up the basin's walls a point lies: ~0.05 on the plain.
function landMask(x, z) { const across = (x * 0.8 - z * 0.6) + 700 * Math.sin((x * 0.6 + z * 0.8) / 2600);
  return 0.05 + 0.03 * (fbm(x / 4000 + 31 + SG.ox, z / 4000 - 17 + SG.oz, 4) - 0.5) + 0.45 * sstepN(Math.abs(across), 3800, 9000) * (0.7 + 0.6 * fbm(x / 2500, z / 2500 + 5, 3)); }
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
  const wet = wetness(x, z), dry = 1 - sstepN(wet, 0.38, 0.5), B = plainH(x, z);
  let h = B + 1.2 * (fbm(x / 260, z / 260 + 3, 3) - 0.5) * 2 + 0.5 * (fbm(x / 70 + 4, z / 70, 2) - 0.5);   // the plain: broad, gently rolling, with low swells
  h += 900 * sstepN(c, 0.12, 0.5) * (0.6 + 0.8 * fbm(x / 3000, z / 3000 + 3, 4)) + 70 * Math.pow(1 - Math.abs(2 * fbm(x / 900 + 2, z / 900 - 5, 4) - 1), 4) * sstepN(c, 0.09, 0.2);   // the basin's walls
  const w = washW(x, z), ww = 0.05 + 0.03 * (1 - dry);
  h += 0.9 * sstepN(ww * 1.9 - w, 0, ww * 0.9) * (1 - sstepN(ww - w, 0, 0.01));   // levees: the plain rises a little toward the river, where floods drop their silt
  h -= 1.4 * sstepN(fbm(x / 90 + 40, z / 90, 3), 0.55, 0.7) * sstepN(wet, 0.56, 0.6) * (1 - sstepN(c, 0.1, 0.14));   // wet hollows: ponds and swamps
  if (w < ww) { h = lerpN(h, Math.min(h, B), sstepN(ww - w, 0, 0.02));   // the river's belt of bars and old channels
    if (w < RIVER_W) h = Math.min(h, B - 0.15 - 1.9 * Math.sqrt(1 - (w / RIVER_W) ** 2)); }   // and its channel, with water in it
  return h; }
// the plain's own level, smooth over kilometres: the rivers' level follows it, so they run gently downhill
const plainH = (x, z) => 4 + 6 * (fbm(x / 1600 + 9, z / 1600, 3) - 0.5);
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
  if (w < RIVER_W * 3) L = plainH(x, z) - 0.15 - 0.95 * SEASON.dry - 2 * Math.max(0, w - RIVER_W * 1.8) / RIVER_W;   // the river, at its level in the channel (low in the dry season: threads between bars)
  const S = 1.4 * sstepN(fbm(x / 90 + 40, z / 90, 3), 0.55, 0.7) * sstepN(wet, 0.56, 0.6) * (1 - sstepN(c, 0.1, 0.14)); if (S > 0.05) L = Math.max(L, baseH(x, z) + S - 0.45 - 0.6 * SEASON.dry);   // a pond in a hollow
  return L; }
const waterLevel = (x, z) => Math.max(SEA, freshLevel(x, z));
function biomeAt(x, z) { const c = landMask(x, z), h = baseH(x, z);
  if (c < 0) { if (h > -0.3) return "tidal"; if (h < -50) return "deep"; if (h > -8) return "shoal"; return "delta"; }
  if (c > 0.1) return "upland"; if (washW(x, z) < 0.06 + 0.02 * (wetness(x, z) > 0.45)) return "river";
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
// ---------- seasons, and ash ----------
// The climate was seasonal, a summer monsoon and a long dry season (Currie et al. 2009; Tabor et al.): SEASON.dry is 0 in the wet season,
// 1 at the height of the dry - rivers shrunk to threads between bare bars, ponds low, foliage browning, dust on the wind, no rain.
// SEASON.ash: fresh volcanic ash lying on the ground and the plants after an ash fall (0..1); ashFall: seconds of falling ash left.
const SEASON = { dry: 0, ash: 0, ashFall: 0 }, SEASON_U = { uDry: { value: 0 }, uAsh: { value: 0 } };
const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95,
  map: tex(256, 256, speckle("#c4c4c4", 6000, ["#eeeeee", "#8a8a8a", "#a8a8a8", "#d8d8d8"], 1.5, 3)) });
groundMat.onBeforeCompile = sh => { sh.uniforms.uDry = SEASON_U.uDry; sh.uniforms.uAsh = SEASON_U.uAsh;
  sh.fragmentShader = "uniform float uDry, uAsh;\n" + sh.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.1, 1.03, 0.92) + 0.03, uDry * 0.6);\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.70, 0.69, 0.66), uAsh * 0.85);"); };
groundMat.onBeforeCompile = sh => { for (const t of [TEX_CRACKS, TEX_RIPPLE]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; } sh.uniforms.tCr = { value: TEX_CRACKS }; sh.uniforms.tRp = { value: TEX_RIPPLE };
  sh.vertexShader = "attribute vec2 deco; varying vec2 vDeco; varying vec2 vGX;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vDeco = deco; vGX = position.xz;");
  sh.fragmentShader = "uniform sampler2D tCr; uniform sampler2D tRp; varying vec2 vDeco; varying vec2 vGX;\n" + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
   if (vDeco.x + vDeco.y > 0.01) { vec4 cr = texture2D(tCr, vGX / 3.0), rp = texture2D(tRp, vGX / 3.0);
     diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * cr.rgb * 1.6, cr.a * vDeco.x); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * rp.rgb * 1.6, rp.a * vDeco.y); }`); };
groundMat.customProgramCacheKey = () => "ground-deco";
const LEVELS = [];
for (let k = 0; k < NLV; k++) { const n = GN + 1, geo = new THREE.BufferGeometry(), idx = new Uint16Array(GN * GN * 6); let o = 0;
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.set([a, c, b, b, c, d], o); o += 6; }
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * n * 3), 3)); geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * n * 3), 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n * n * 2), 2)); geo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(n * n * 3), 3)); geo.setAttribute("deco", new THREE.BufferAttribute(new Float32Array(n * n * 2), 2));
  const mesh = new THREE.Mesh(geo, groundMat); mesh.frustumCulled = false; scene.add(mesh);
  LEVELS.push({ c: CELL0 * 2 ** k, ox: NaN, oz: NaN, H: new Float32Array(n * n), C: new Float32Array(n * n * 3), D: new Float32Array(n * n * 2), geo, mesh, dirty: true }); }
const _gc = new THREE.Color();
// Ripple marks and mud cracks are drawn in the ground itself (they were flat 3 m tiles laid over it, which floated over bumps and sank into slopes)
function decoAt(x, z, h, D, o) { const m = landMask(x, z); if (Math.abs(m) > 0.03 || SG.carbonate) { D[o] = 0; D[o + 1] = 0; return; } const mud = shoreMud(x, z);
  D[o] = sstepN(mud, 0.45, 0.7) * sstepN(h, 0.55, 0.85) * (1 - sstepN(h, 1.45, 1.75));                 // the upper flats, drying between tides: cracks
  D[o + 1] = (1 - sstepN(mud, 0.3, 0.55)) * sstepN(h, -2.5, -1.8) * (1 - sstepN(h, 0.6, 0.95)); }       // rippled sand, wet or under water
function levelRecentre(L, cx, cz) { const c = L.c, n = GN + 1, step = 2 * c, ox = Math.round(cx / step) * step, oz = Math.round(cz / step) * step;
  if (ox === L.ox && oz === L.oz) return false;
  const D2 = new Float32Array(n * n * 2), H2 = new Float32Array(n * n), C2 = new Float32Array(n * n * 3), had = !isNaN(L.ox), di = had ? Math.round((ox - L.ox) / c) : 0, dj = had ? Math.round((oz - L.oz) / c) : 0;
  for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) { const k = j * n + i, si = i + di, sj = j + dj;
    if (had && si >= 0 && si <= GN && sj >= 0 && sj <= GN) { const q = sj * n + si; H2[k] = L.H[q]; C2[3 * k] = L.C[3 * q]; C2[3 * k + 1] = L.C[3 * q + 1]; C2[3 * k + 2] = L.C[3 * q + 2]; D2[2 * k] = L.D[2 * q]; D2[2 * k + 1] = L.D[2 * q + 1]; continue; }
    const x = ox + (i - GN / 2) * c, z = oz + (j - GN / 2) * c, h = baseH(x, z); H2[k] = h; groundColor(x, z, h, _gc); C2[3 * k] = _gc.r; C2[3 * k + 1] = _gc.g; C2[3 * k + 2] = _gc.b; if (c <= 4) decoAt(x, z, h, D2, 2 * k); }
  L.H = H2; L.C = C2; L.D = D2; L.ox = ox; L.oz = oz; L.dirty = true; return true; }
function levelWrite(L, F) { const c = L.c, n = GN + 1, p = L.geo.attributes.position.array, uv = L.geo.attributes.uv.array, half = F ? GN / 2 * F.c - c * 1.01 : 0;
  for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) { const k = j * n + i, x = L.ox + (i - GN / 2) * c, z = L.oz + (j - GN / 2) * c;
    const ex = F ? Math.max(Math.abs(x - F.ox), Math.abs(z - F.oz)) : 1e9, inner = ex < half, edge = !inner && ex < half + c * 0.99;   // under the finer grid: pushed down out of sight
    p[3 * k] = x; p[3 * k + 1] = inner ? L.H[k] - 60 : edge ? L.H[k] - 0.15 - 0.03 * c : L.H[k]; p[3 * k + 2] = z; uv[2 * k] = x / 6; uv[2 * k + 1] = z / 6; }   // (the overlap row tucked just under it)
  const nr = L.geo.attributes.normal.array, H = L.H;                                     // normals from the true heights, not the sunk ones
  for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) { const k = j * n + i, gx = (H[j * n + Math.min(GN, i + 1)] - H[j * n + Math.max(0, i - 1)]) / ((Math.min(GN, i + 1) - Math.max(0, i - 1)) * c),
    gz = (H[Math.min(GN, j + 1) * n + i] - H[Math.max(0, j - 1) * n + i]) / ((Math.min(GN, j + 1) - Math.max(0, j - 1)) * c), l = Math.hypot(gx, 1, gz); nr[3 * k] = -gx / l; nr[3 * k + 1] = 1 / l; nr[3 * k + 2] = -gz / l; }
  L.geo.attributes.color.array.set(L.C); L.geo.attributes.deco.array.set(L.D);
  for (const a of ["position", "color", "uv", "normal", "deco"]) L.geo.attributes[a].needsUpdate = true; L.dirty = false; }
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
// a dragonfly-like flyer (an odonatopteran): a long thin abdomen, a stout thorax, big eyes, two pairs of long narrow wings held out flat
BODY.odonate = o => { const L = o.L, B = [], Wg = [], E = [];
  B.push([SPH(6, 4), TM(0, 0, L * 0.3, L * 0.06, L * 0.06, L * 0.09)]); for (const sd of [-1, 1]) E.push([SPH(5, 4), TM(sd * L * 0.045, L * 0.01, L * 0.4, L * 0.045, L * 0.045, L * 0.045)]);
  B.push(between(V3(0, 0, L * 0.22), V3(0, 0, -L * 0.6), L * 0.022, 4));
  for (const [z, sw] of [[0.3, 1], [0.2, 0.92]]) for (const sd of [-1, 1]) Wg.push([BOX(), TM(sd * L * 0.42 * sw, L * 0.03, L * z, L * 0.8 * sw, L * 0.004, L * 0.12, 0, (sd * 0.08), 0)]);
  return colourParts([[B, o.body ?? 0x4a5a3a], [Wg, 0xd8dcd0], [E, 0x2a3020]]); };
// a beetle: an oval, domed body with hard wing-cases, a small head, six short legs
BODY.beetle = o => { const L = o.L, B = [], D = []; B.push([SPH(8, 6), TM(0, L * 0.25, -L * 0.05, L * 0.32, L * 0.22, L * 0.42)]); D.push([SPH(6, 4), TM(0, L * 0.2, L * 0.4, L * 0.16, L * 0.12, L * 0.12)]);
  for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) D.push(between(V3(sd * L * 0.2, L * 0.15, L * (0.2 - k * 0.2)), V3(sd * L * 0.45, 0, L * (0.25 - k * 0.25)), L * 0.03, 3));
  return colourParts([[B, o.body ?? 0x2a2a20], [D, 0x14140e]]); };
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
// ---- Triassic foliage ----
// Dicroidium (a corystosperm 'seed fern', the commonest plant of Triassic Gondwana): the frond forks in two near its base, the hallmark of
// the genus; each arm carries pinnae of small, rounded to lobed pinnules
const TEX_DICRO = leafTex(512, 1024, (g, W, H, r) => { const cx = W / 2, bot = H - 6, fork = H * 0.82;
  const line = (x0, y0, x1, y1, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  line(cx, bot, cx, fork, 4, "#4a5a2a");
  for (const sd of [-1, 1]) { const ang = sd * 0.32, len = fork - 20; const ex = cx + Math.sin(ang) * len, ey = fork - Math.cos(ang) * len; line(cx, fork, ex, ey, 3, "#4a5a2a");
    for (let q = 14; q < len; q += 13) { const px = cx + Math.sin(ang) * q, py = fork - Math.cos(ang) * q, f = q / len;
      for (const s2 of [-1, 1]) { const a = ang + s2 * 1.05, pl = (W * 0.2) * Math.sin(Math.PI * Math.min(1, 0.15 + f)) * (1 - 0.5 * f) + 10;
        line(px, py, px + Math.sin(a) * pl, py - Math.cos(a) * pl, 1.4, "#506030");
        for (let e = 4; e < pl; e += 6) { const qx = px + Math.sin(a) * e, qy = py - Math.cos(a) * e, sz = 4.6 * (1 - 0.4 * e / pl); g.fillStyle = `hsl(${85 + r() * 18}, ${32 + r() * 18}%, ${22 + r() * 14}%)`;
          for (const s3 of [-1, 1]) { g.beginPath(); g.ellipse(qx + Math.cos(a) * s3 * sz * 0.9, qy + Math.sin(a) * s3 * sz * 0.9, sz, sz * 0.75, a, 0, 6.283); g.fill(); } } } } } });
// a conifer's shoot: an axis with side shoots densely clothed in short, stiff needle- or scale-like leaves (voltzialean conifers)
const TEX_CONIFER = leafTex(512, 1024, (g, W, H, r) => { const cx = W / 2, bot = H - 4, top = 14;
  const needles = (x0, y0, a, len, nl, w) => { for (let e = 0; e < len; e += 2.6) { const x = x0 + Math.sin(a) * e, y = y0 - Math.cos(a) * e; g.strokeStyle = `hsl(${105 + r() * 25}, ${30 + r() * 15}%, ${16 + r() * 12}%)`; g.lineWidth = w;
      for (const sd of [-1, 1]) { const b = a + sd * 0.7, l = nl * (1 - 0.3 * e / len); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(b) * l, y - Math.cos(b) * l); g.stroke(); } } };
  for (let k = 0; k < 26; k++) { const t = 0.04 + 0.92 * k / 26, y = bot - (bot - top) * t, sd = k % 2 ? 1 : -1, a = sd * (0.95 + (r() - 0.5) * 0.2), len = (W / 2 - 16) / Math.sin(0.95) * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + t)), 0.7) * (1 - 0.3 * t);
    needles(cx, y, a, len, 11, 2.2); }
  needles(cx, bot, 0, bot - top, 12, 2.6); });
// a true fern's frond: pinnate, its pinnae with rows of pinnules (Cladophlebis-type)
const TEX_FERN2 = leafTex(256, 512, (g, W, H, r) => { const cx = W / 2;
  for (let k = 0; k < 22; k++) { const t = 0.04 + 0.92 * k / 22, y = H - 8 - (H - 20) * t, sd = k % 2 ? 1 : -1, len = (W / 2 - 8) * Math.sin(Math.PI * Math.min(1, 0.18 + t)) * (1 - 0.5 * t) + 6, a = sd * 1.15;
    g.strokeStyle = "#4e6a2c"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(cx, y); g.lineTo(cx + Math.sin(a) * len, y - Math.cos(a) * len); g.stroke();
    for (let q = 3; q < len; q += 4.2) { const px = cx + Math.sin(a) * q, py = y - Math.cos(a) * q, sz = 3.4 * (1 - 0.5 * q / len) + 1; g.fillStyle = `hsl(${88 + r() * 16}, ${38 + r() * 14}%, ${24 + r() * 12}%)`;
      for (const s2 of [-1, 1]) { g.beginPath(); g.ellipse(px + Math.cos(a) * s2 * sz, py + Math.sin(a) * s2 * sz, sz * 1.2, sz * 0.7, a + s2 * 0.3, 0, 6.283); g.fill(); } } }
  g.strokeStyle = "#4a5e28"; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, H - 4); g.lineTo(cx, 10); g.stroke(); });
// ginkgophyte leaves (Sphenobaiera-type): wedge-shaped, deeply divided into narrow segments, in tufts on short shoots
const TEX_GINKGO = leafTex(256, 256, (g, W, H, r) => { const c = W / 2;
  for (let k = 0; k < 9; k++) { const a = -Math.PI / 2 + (k / 8 - 0.5) * 2.6 + (r() - 0.5) * 0.2, l = W * (0.34 + r() * 0.1); g.fillStyle = `hsl(${78 + r() * 18}, ${40 + r() * 15}%, ${28 + r() * 12}%)`;
    for (let s2 = 0; s2 < 6; s2++) { const b = a + (s2 / 5 - 0.5) * 0.55; g.beginPath(); g.moveTo(c, c + 10); g.lineTo(c + Math.cos(b - 0.04) * l, c + 10 + Math.sin(b - 0.04) * l); g.lineTo(c + Math.cos(b + 0.04) * l, c + 10 + Math.sin(b + 0.04) * l); g.closePath(); g.fill(); } } });
const folMat = (t, dead) => { const m = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.85 });
  m.customProgramCacheKey = () => dead ? "dead" : "live";
  m.onBeforeCompile = s => { if (dead) s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\n diffuseColor.rgb = vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)) * 2.2);");
    s.uniforms.uDry = SEASON_U.uDry; s.uniforms.uAsh = SEASON_U.uAsh; s.fragmentShader = "uniform float uDry, uAsh;\n" + s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.45, 1.08, 0.42) + vec3(0.04, 0.02, 0.0), uDry * 0.85);\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.62, 0.60), uAsh * 0.7);");
    s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>",   // (the chunk is still an #include at this point: expand it, then edit it)
    THREE.ShaderChunk.normal_fragment_begin.replace("float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;", "float faceDirection = 1.0;") +
    "\n if (dot(normal, normalize(vViewPosition)) < 0.0) diffuseColor.rgb *= 0.62;"); }; return m; };   // seen from beneath, the light comes through, dimmer
const FOLM = { dicro: folMat(TEX_DICRO), conifer: folMat(TEX_CONIFER), fern2: folMat(TEX_FERN2), ginkgo: folMat(TEX_GINKGO), arch: folMat(TEX_ARCH), lyco: folMat(TEX_LYCO), fern: folMat(TEX_FERN), dead: folMat(TEX_DICRO, true), whorl: folMat(TEX_WHORL), moss: folMat(TEX_MOSS) };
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
// A Triassic conifer (the big logs of Ischigualasto, Protojuniperoxylon and others): a tall, straight trunk, bare below, and a narrow,
// conical crown of near-horizontal branches in whorls, each carrying flat sprays of needle-clothed shoots. (Heights to ~25-30 m; a
// 40 m figure sometimes quoted is unsourced.)
BODY.conifer = o => { const H = o.H, r = seeded(1201 + (o.v ?? 0) * 37), P = [], Q = [], up = V3(0, 1, 0);
  const tr = new THREE.CylinderGeometry(H * 0.004, H * (o.young ? 0.014 : 0.02), H * 0.99, 8, 6, true).translate(0, H * 0.495, 0), tp = tr.attributes.position;
  for (let i = 0; i < tp.count; i++) { const f = 1 + 0.7 * Math.exp(-tp.getY(i) / (H * 0.03)); tp.setX(i, tp.getX(i) * f); tp.setZ(i, tp.getZ(i) * f); } tr.computeVertexNormals(); P.push([tr, I4]);
  const cb = o.young ? 0.15 : 0.45 + 0.08 * r(), nt = o.young ? 5 : 11, per = o.young ? 4 : 5;
  for (let t = 0; t < nt; t++) { const f = t / (nt - 1), y = H * (cb + (0.95 - cb) * f), az0 = t * 2.4 + r();
    for (let k = 0; k < per; k++) { const az = az0 + k * 6.283 / per + (r() - 0.5) * 0.5, len = H * (0.17 * Math.pow(1 - f, 0.9) + 0.03) * (0.8 + r() * 0.4), el = 0.08 + 0.15 * f + (r() - 0.5) * 0.1;
      const d = V3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)), a = V3(0, y, 0), side = d.clone().cross(up).normalize();
      { const bw = between(a, a.clone().addScaledVector(d, len * 0.85), H * 0.0025 * (1 - 0.5 * f) + 0.01, 1); bw[0] = BRANCH_G; P.push(bw); }
      panel(Q, a.clone().addScaledVector(d, H * 0.008), d, side.clone().applyAxisAngle(d, (r() - 0.5) * 0.4), len, len * 0.42, 0.85 + r() * 0.25);
      if (len > H * 0.08) panel(Q, a.clone().addScaledVector(d, len * 0.4), d.clone().applyAxisAngle(up, (r() - 0.5) * 0.8), V3(0, 1, 0).cross(d).normalize().applyAxisAngle(d, 1.2), len * 0.55, len * 0.3, 0.85 + r() * 0.25); } }
  for (let k = 0; k < 3; k++) { const az = k * 2.1, d = V3(Math.cos(az) * 0.3, 0.95, Math.sin(az) * 0.3).normalize(); panel(Q, V3(0, H * 0.93, 0), d, d.clone().cross(up), H * 0.08, H * 0.03, 1); }
  return { wood: mergeG(P), leaf: panelsGeo(Q), kind: "conifer" }; };
// Dicroidium as a tree (the plant whose wood is Rhexoxylon) or a shrub: a trunk dividing into a few spreading limbs, each ending in a
// rosette of forked fronds; a shrub, several stems from the ground with fronds along them
BODY.dicro = o => { const H = o.H, r = seeded(1301 + (o.v ?? 0) * 41), P = [], Q = [], up = V3(0, 1, 0), shrub = H < 5;
  const tips = []; const grow = (p, d, len, rad, n) => { const q = p.clone().addScaledVector(d, len); P.push(between(p, q, rad, 2));
    if (n <= 0) { tips.push([q, d]); return; } const k = shrub ? 2 : 2 + (r() < 0.4 ? 1 : 0); for (let i = 0; i < k; i++) { const a = i / k * 6.283 + r() * 2; grow(q, d.clone().add(V3(Math.cos(a) * 0.75, 0.25 + r() * 0.3, Math.sin(a) * 0.75)).normalize(), len * 0.68, rad * 0.65, n - 1); } };
  if (shrub) for (let k = 0; k < 4; k++) { const a = k * 1.6 + r(); grow(V3(0, 0, 0), V3(Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35).normalize(), H * 0.4, H * 0.012, 1); }
  else grow(V3(0, 0, 0), up, H * 0.45, H * 0.022, 3);
  // fronds: rosettes at the tips, spreading and arching
  for (const [q, d] of tips) { const n = shrub ? 5 : 7; for (let k = 0; k < n; k++) { const a = k / n * 6.283 + r(), fl = H * (shrub ? 0.3 : 0.16) * (0.8 + 0.4 * r());
      const fd = V3(Math.cos(a) * 0.85, 0.35 + 0.3 * r(), Math.sin(a) * 0.85).normalize(), side = fd.clone().cross(up).normalize(); panel(Q, q, fd, side.applyAxisAngle(fd, (r() - 0.5) * 0.6), fl, fl * 0.5, 0.85 + r() * 0.3); } }
  return { wood: mergeG(P), leaf: panelsGeo(Q), kind: "dicro" }; };
// a ginkgophyte (Sphenobaiera-type): a small tree, its leaves in tufts on short shoots along the branches
BODY.ginkgo = o => { const H = o.H, r = seeded(1401 + (o.v ?? 0) * 43), P = [], Q = [], up = V3(0, 1, 0);
  P.push(between(V3(0, 0, 0), V3(0, H * 0.55, 0), H * 0.025, 2));
  for (let k = 0; k < 7; k++) { const a = k * 2.4 + r(), y = H * (0.35 + 0.08 * k), d = V3(Math.cos(a), 0.6 + 0.3 * r(), Math.sin(a)).normalize(), b = V3(0, y, 0), e = b.clone().addScaledVector(d, H * (0.35 - 0.025 * k));
    P.push(between(b, e, H * 0.01, 1)); for (let q = 0; q < 4; q++) { const p = b.clone().lerp(e, 0.35 + q * 0.2); for (const s2 of [0, 1]) { const u = V3(r() - 0.5, 0.8, r() - 0.5).normalize(), v = u.clone().cross(V3(1, 0, 0)).normalize().applyAxisAngle(u, s2 * 1.57);
        panel(Q, p.clone().addScaledVector(u, -H * 0.04), u, v, H * 0.11, H * 0.11, 0.85 + r() * 0.3); } } }
  return { wood: mergeG(P), leaf: panelsGeo(Q), kind: "ginkgo" }; };
BODY.fern2 = o => ({ ...BODY.fern(o), kind: "fern2" });
// a lycopsid: a stem forking at the top (a few metres tall in the tree forms), its crown - or, in the small ones, its whole stem - densely
// clothed in small narrow leaves; relatives of today's clubmosses and quillworts
BODY.lycopsid = o => { const H = o.H, r = seeded(577 + (o.v ?? 0) * 13), P = [], Q = [], big = H > 3, segs = [];
  const top = V3((r() - 0.5) * H * 0.04, H * (big ? 0.7 : 0.55), (r() - 0.5) * H * 0.04), sr = big ? H * 0.0135 : 0.008; P.push(between(V3(0, 0, 0), top, sr, 3));
  if (big) P.push([new THREE.CylinderGeometry(sr, sr * 2.2, H * 0.08, 10, 1, true), TM(0, H * 0.04, 0)]);   // the flanged base (trunks 8-10 cm wide on bases up to 20 cm)
  segs.push([V3(0, H * (big ? 0.4 : 0.05), 0), top, sr]);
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

// ---------- four-legged and two-legged animals, built to their proportions, that walk ----------
// The body is lofted along its length - snout, head, neck, trunk, tail - from cross-sections of its own width and depth; the legs are
// jointed tubes (thigh, shank, foot) hung from the hips and shoulders: straight under the body for the upright-limbed archosaurs, angled out
// for the sprawlers. Each vertex carries which leg it belongs to and the hip and knee it turns about, so the walk is done in the shader:
// each leg swings from the hip and bends at the knee in its turn (a walking sequence: left hind, left fore, right hind, right fore; a
// biped's two legs alternate), the tail sways, and a grazer lowers its head. Each animal's place in its stride comes with it (anim).
// Parts: 0 skin, 1 belly/pale, 2 armour (osteoderms), 3 eye, 4 dark (mouth, nostrils, claws), 5 teeth/tusks.
// o: L (snout to tail tip, m); hl, nl, tl (head, neck, trunk lengths as fractions of L; the rest is tail); hh, hw (head depth and width, of
// its length); th, tw (trunk depth and width, of L); hip, sh (hind and fore leg length, of L); pose: "quad" | "biped" | "sprawl";
// neckUp (radians the neck rises); head: "theropod" | "beak" | "rhyncho" | "dicyno" | "cyno" | "longsnout" | "rauisuch" | "aeto"; armour: 0..1;
// tailW (tail base width, of trunk width); lod.
function tetraBody(o) { const L = o.L, lod = o.lod ? 1 : 0, RS = lod ? 8 : 14, NS = lod ? 18 : 34, P = [];
  const hl = o.hl * L, nl = o.nl * L, tl = o.tl * L, zS = L / 2, zHB = zS - hl, zN = zHB - nl, zH = zN - tl, zT = -L / 2;
  const biped = o.pose === "biped", spr = o.pose === "sprawl" ? 1 : 0, hipLen = o.hip * L, shLen = (o.sh ?? o.hip * 0.9) * L;
  const hipY = hipLen * (spr ? 0.55 : 0.92), shY = biped ? hipY * 1.0 : shLen * (spr ? 0.55 : 0.92), th = o.th * L, tw = o.tw * L, nu = o.neckUp ?? (biped ? 0.35 : 0.15);
  const headY = shY + Math.sin(nu) * nl + (biped ? th * 0.1 : 0);
  // the centre line and the size of the body at any point along it
  const prof = z => { let y, w, h;
    if (z >= zHB) { const f = (z - zHB) / hl, ht = o.hh * hl, wd = (o.hw ?? 0.45) * hl, snout = Math.pow(1 - f, o.snoutP ?? 0.6);   // the head, tapering to the snout
      y = headY + ht * 0.1 - (o.beakDrop ?? 0) * ht * Math.pow(f, 4); h = ht * (0.35 + 0.65 * snout); w = wd * (0.3 + 0.7 * Math.pow(1 - f, o.snoutW ?? 0.8)); }
    else if (z >= zN) { const f = (z - zN) / nl; y = lerpN(shY + th * 0.15, headY, sstepN(f, 0, 1)); const r = lerpN(th * 0.75, (o.neckR ?? 0.38) * th, Math.pow(f, 0.6)); h = r; w = Math.min(r, lerpN(tw * 0.8, o.hw * hl * 0.8, f)); }
    else if (z >= zH) { const f = (z - zH) / tl; y = lerpN(hipY, shY, f) + th * 0.12; h = th * (0.82 + 0.18 * Math.sin(Math.PI * f)); w = tw * (0.75 + 0.25 * Math.sin(Math.PI * Math.min(1, f * 1.15))); }
    else { const f = (zH - z) / (zH - zT); y = hipY + th * 0.1 - f * (biped ? hipY * 0.25 : hipY * 0.55) * (o.tailDrop ?? 1); const r = Math.pow(1 - f, o.tailP ?? 1.1); h = th * 0.7 * r + 0.004; w = tw * (o.tailW ?? 0.5) * r + 0.004; }
    return [y, w, h]; };
  const secs = []; for (let i = 0; i <= NS; i++) { const z = zT + (zS - zT) * Math.pow(i / NS, 1); const [y, w, h] = prof(z), pts = [];
    for (let j = 0; j < RS; j++) { const a = j / RS * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); pts.push([c * w / 2, y + s * h / 2 * (s < 0 ? (o.belly ?? 1) : 1)]); } secs.push({ z, pts }); }
  const body = loft(secs); { const ix = body.index.array; for (let k = 0; k < ix.length; k += 3) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; } body.computeVertexNormals(); }   // (turned outward: the fish's loft faces in, which their two-sided skin hid)
  P.push([body, I4, 0]);
  // eyes, nostrils, mouth line
  const [ey, ew, eh] = prof(zS - hl * (o.eyeAt ?? 0.62)); for (const sd of [-1, 1]) { const er = Math.max(0.004, hl * (o.eye ?? 0.07));
    P.push([SPH(lod ? 4 : 6, lod ? 3 : 4), TM(sd * ew * (o.eyesTop ? 0.25 : 0.46), ey + eh * (o.eyesTop ? 0.5 : 0.18), zS - hl * (o.eyeAt ?? 0.62), er, er, er), 3]); }
  if (!lod) { const [my, mw, mh] = prof(zS - hl * 0.45); for (const sd of [-1, 1]) P.push([BOX(), TM(sd * mw * 0.44, my - mh * 0.12, zS - hl * 0.42, 0.004, mh * 0.05, hl * 0.62, 0, 0, 0), 4]);
    // teeth, tusks, a hooked beak
    if (o.head === "theropod" || o.head === "rauisuch" || o.head === "longsnout") for (let k = 0; k < 10; k++) for (const sd of [-1, 1]) { const zz = zS - hl * (0.05 + k * 0.06), [yy, ww, hh2] = prof(zz);
      P.push([CONE(3), TM(sd * ww * 0.42, yy - hh2 * 0.16, zz, hl * 0.012, hl * (0.04 - k * 0.0025), hl * 0.012, Math.PI, 0, 0), 5]); }
    if (o.head === "dicyno") for (const sd of [-1, 1]) P.push([CONE(4), TM(sd * hl * 0.12, headY - o.hh * hl * 0.25, zS - hl * 0.25, hl * 0.04, hl * 0.25, hl * 0.04, Math.PI * 0.92, 0, 0), 5]);
    if (o.head === "rhyncho" || o.head === "dicyno" || o.head === "beak") P.push([CONE(6), TM(0, headY - o.hh * hl * 0.05, zS - hl * 0.02, hl * 0.09, hl * 0.22, hl * 0.07, Math.PI * 0.85, 0, 0), 4]);
    if (o.head === "cyno") for (const sd of [-1, 1]) P.push([SPH(6, 4), TM(sd * o.hw * hl * 0.5, headY, zS - hl * 0.6, hl * 0.1, hl * 0.12, hl * 0.2), 0]);   // the flaring cheek arches
  }
  // armour: rows of osteoderms down the back (and, in aetosaurs, broad plates across it)
  if (o.armour) { const rows = o.head === "aeto" ? [-0.38, -0.13, 0.13, 0.38] : [-0.12, 0.12], step = L * (o.head === "aeto" ? 0.03 : 0.025);
    for (let z = zN + step; z > zT + L * 0.12; z -= step) { const [y, w, h] = prof(z); for (const rx of rows) P.push([BOX(), TM(rx * w * 1.05, y + h * 0.48, z, w * (o.head === "aeto" ? 0.26 : 0.18), h * 0.08, step * 0.9, 0.15 * Math.sign(rx) * 0, 0, rx * -0.6), 2]);
      if (o.spikes && z > zH && z < zN) for (const sd of [-1, 1]) P.push([CONE(4), TM(sd * w * 0.55, y + h * 0.25, z, w * 0.06, w * 0.35, w * 0.06, 0, 0, -sd * 1.2), 2]); } }
  const G = mergeP(P); const n = G.attributes.position.count, legA = new Float32Array(n * 2), hipA = new Float32Array(n * 3), kneeA = new Float32Array(n * 3); G.setAttribute("leg", new THREE.BufferAttribute(legA, 2)); G.setAttribute("hip", new THREE.BufferAttribute(hipA, 3)); G.setAttribute("knee", new THREE.BufferAttribute(kneeA, 3));
  // the legs: each built standing, its vertices tagged (leg 1-4: left fore, right fore, left hind, right hind; seg 0 upper, 1 lower and foot)
  const legs = [], LP = [];
  for (const [id, fore, sd] of [[1, 1, -1], [2, 1, 1], [3, 0, -1], [4, 0, 1]]) { const len = fore ? shLen : hipLen; if (biped && fore && (o.arms ?? 0.3) <= 0) continue;
    const zj = fore ? zN - tl * 0.08 : zH + tl * 0.04, [yj, wj] = prof(zj), top = V3(sd * wj * 0.42, yj - th * 0.1, zj);
    const out = spr ? len * 0.45 : len * 0.06, r0 = (fore ? 0.15 : biped ? 0.3 : 0.21) * th * (o.legR ?? 1) + L * 0.004;   // (thighs heavily muscled)
    if (biped && fore) { const a = len * (o.arms ?? 0.3) / (o.hip ?? 0.3), k = top.clone().add(V3(sd * wj * 0.1, -a * 0.45, a * 0.25)), hnd = k.clone().add(V3(0, -a * 0.2, a * 0.45));   // a biped's arms, held forward
      LP.push([taper(top, k, r0 * 0.6, r0 * 0.45, 5), id, 0, top, k], [taper(k, hnd, r0 * 0.45, r0 * 0.3, 5), id, 1, top, k], [CONE(4).applyMatrix4(TM(hnd.x, hnd.y - a * 0.05, hnd.z, r0 * 0.25, a * 0.15, r0 * 0.25, Math.PI * 0.8, 0, 0)), id, 1, top, k]); continue; }
    const knee = top.clone().add(V3(sd * out, -len * (spr ? 0.25 : 0.45), (fore ? -1 : 1) * len * 0.1)), ank = V3(top.x + sd * out * 1.05, len * 0.12, top.z + (fore ? 0.02 : -0.06) * len), toe = ank.clone().add(V3(0, -len * 0.1, len * (biped ? 0.3 : 0.22)));
    LP.push([taper(top, knee, r0, r0 * 0.6, lod ? 5 : 8), id, 0, top, knee], [taper(knee, ank, r0 * 0.55, r0 * 0.32, lod ? 5 : 7), id, 1, top, knee], [taper(ank, toe, r0 * 0.38, r0 * 0.2, lod ? 4 : 6), id, 1, top, knee]);
    LP.push([SPH(lod ? 5 : 8, lod ? 4 : 6).applyMatrix4(TM(top.x, top.y, top.z, r0 * 1.15, r0 * 1.3, r0 * 1.25)), id, 0, top, knee], [SPH(lod ? 4 : 6, lod ? 3 : 4).applyMatrix4(TM(knee.x, knee.y, knee.z, r0 * 0.62, r0 * 0.62, r0 * 0.62)), id, 1, top, knee]);   // the hip's muscle mass, the knee
    if (!lod) for (let t = -1; t <= 1; t++) LP.push([CONE(3).applyMatrix4(TM(toe.x + t * r0 * 0.6, toe.y, toe.z + len * 0.03, r0 * 0.15, len * 0.07, r0 * 0.15, Math.PI / 2, 0, 0)), id, 1, top, knee]); }
  const parts = [G]; for (const [g, id, seg, top, knee] of LP) { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute("uv"); const m = q.attributes.position.count, la = new Float32Array(m * 2), ha = new Float32Array(m * 3), ka = new Float32Array(m * 3), pa = new Float32Array(m).fill(id >= 3 || !biped ? 0 : 0);
    for (let i = 0; i < m; i++) { la.set([id, seg], i * 2); ha.set([top.x, top.y, top.z], i * 3); ka.set([knee.x, knee.y, knee.z], i * 3); }
    q.setAttribute("leg", new THREE.BufferAttribute(la, 2)); q.setAttribute("hip", new THREE.BufferAttribute(ha, 3)); q.setAttribute("knee", new THREE.BufferAttribute(ka, 3)); q.setAttribute("part", new THREE.BufferAttribute(pa, 1)); parts.push(q); }
  const out = mergeAttrs(parts); out.userData = { zH, zN, zT, hipLen, shLen, neckY: shY + th * 0.15, biped, L }; return out; }
// merge geometries that share the same attributes
function mergeAttrs(gs) { const names = Object.keys(gs[0].attributes).filter(k => gs.every(g => g.attributes[k])); let n = 0; const flat = gs.map(g => g.index ? g.toNonIndexed() : g); for (const g of flat) n += g.attributes.position.count;
  const out = new THREE.BufferGeometry(); for (const k of names) { const sz = flat[0].attributes[k].itemSize, arr = new Float32Array(n * sz); let o = 0; for (const g of flat) { arr.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(arr, sz)); }
  return out; }
// skin: vertex colours by part, counter-shaded (darker back, paler belly), with the species' pattern (bands, blotches), and the walk
function tetraMaterial(sp, ud, map) { const m = new THREE.MeshStandardMaterial(map ? { map, roughness: 0.7 } : { vertexColors: true, roughness: 0.75 }); m.customProgramCacheKey = () => map ? "tetramap" : "tetra";
  m.onBeforeCompile = s => { s.uniforms.uTail = { value: new THREE.Vector4(ud.zH, ud.zT, ud.zN, ud.neckY) }; s.uniforms.uBiped = { value: ud.biped ? 1 : 0 }; s.uniforms.uBow = { value: sp.bow ?? (ud.biped ? 0.7 : 0.35) };
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 leg; attribute vec3 hip, knee; attribute vec3 anim; uniform vec4 uTail; uniform float uBiped, uBow;\nvec3 rotX(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c); }")
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
      float aSw = 0.0, aKn = 0.0, ph = anim.x * 6.2832, amp = anim.y; vec3 kP = knee;
      if (leg.x > 0.5) { float off = leg.x < 1.5 ? 0.25 : leg.x < 2.5 ? 0.75 : leg.x < 3.5 ? 0.0 : 0.5; float p = ph + off * 6.2832; aSw = -amp * sin(p); aKn = amp * 1.3 * max(0.0, cos(p));
        if (leg.x < 2.5 && uBiped > 0.5) { aSw *= 0.15; aKn = 0.0; }   // a biped's arms hardly swing
        kP = hip + rotX(knee - hip, aSw); objectNormal = rotX(objectNormal, aSw + (leg.y > 0.5 ? aKn : 0.0)); }`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
      if (leg.x > 0.5) { transformed = hip + rotX(transformed - hip, aSw); if (leg.y > 0.5) transformed = kP + rotX(transformed - kP, aKn); }
      else { float tf = clamp((uTail.x - transformed.z) / max(0.01, uTail.x - uTail.y), 0.0, 1.0); transformed.x += sin(ph - tf * 2.5) * (0.04 + amp * 0.12) * (uTail.x - uTail.y) * tf * tf;   // the tail sways
        float nf = clamp((transformed.z - uTail.z) / 0.25, 0.0, 1.0) * anim.z; if (nf > 0.0) transformed = vec3(0.0, uTail.w, uTail.z) + rotX(transformed - vec3(0.0, uTail.w, uTail.z), nf * uBow); }   // head down to feed`); };
  return m; }

// colour: darker above, paler below, the species' pattern, eyes, claws, teeth
function paintTetra(g, sp) { const p = g.attributes.position, n = g.attributes.normal, pt = g.attributes.part, col = new Float32Array(p.count * 3), a = new THREE.Color(sp.col), b = new THREE.Color(sp.col2 ?? sp.col), c = new THREE.Color(), L = sp.o.L;
  for (let i = 0; i < p.count; i++) { const part = pt.getX(i), x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (part === 3) c.setRGB(0.08, 0.06, 0.04); else if (part === 4) c.setRGB(0.12, 0.1, 0.08); else if (part === 5) c.setRGB(0.86, 0.82, 0.7);
    else { c.copy(b).lerp(a, clampN(0.5 + 0.8 * n.getY(i), 0, 1)); if (part === 2) c.multiplyScalar(0.78);
      const pat = sp.pattern; if (pat === "bands" && n.getY(i) > -0.3 && Math.sin(z / L * 40) > 0.55) c.multiplyScalar(0.7);
      else if (pat === "blotch" && n.getY(i) > -0.3 && Math.sin(z / L * 23 + Math.sin(x / L * 31) * 2) * Math.sin(y / L * 27 + z / L * 9) > 0.35) c.multiplyScalar(0.72);
      else if (pat === "stripe" && n.getY(i) > 0.1 && Math.abs(Math.sin(x / L * 60)) > 0.85) c.multiplyScalar(0.75); }
    col.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3)); return g; }
// ---------- walkers made from their reconstructions ----------
// As with the fish: the reconstruction's outline is traced; the legs - narrow spikes hanging below the body - are taken off to leave the
// body, neck, head and tail, which are lofted to the species' width and painted with the picture itself (projected from the side); then
// legs are built where the picture's legs are, as long and thick as they are there (those that stop short of the ground are a biped's
// arms), painted from the same picture, and tagged to walk. cfg: { pic, headLeft, wid (width as a fraction of depth), headTo (fraction of
// the length that is head: no legs looked for there), crop }
function tetraFromPicture(sp, cfg, img) { const [c0x, c0y, c1x, c1y] = cfg.crop ?? [0, 0, 1, 1], W = Math.round((c1x - c0x) * img.width), H = Math.round((c1y - c0y) * img.height);
  const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"); g.fillStyle = "#ffffff"; g.fillRect(0, 0, W, H);
  if (!cfg.headLeft) { g.translate(W, 0); g.scale(-1, 1); } g.drawImage(img, c0x * img.width, c0y * img.height, W, H, 0, 0, W, H); g.setTransform(1, 0, 0, 1, 0, 0);
  const d = g.getImageData(0, 0, W, H), px = d.data, N = W * H, fg = new Uint8Array(N), lab = new Int32Array(N).fill(-1), q = new Int32Array(N);
  for (let i = 0; i < N; i++) { const r = px[4 * i], gg = px[4 * i + 1], b = px[4 * i + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b); fg[i] = mx < 232 || mx - mn > 26 ? 1 : 0; }
  // (a painted strip of ground under the animal is not part of it)
  if (cfg.drop) { const [[dr, dg, db], tol] = cfg.drop; for (let i = 0; i < N; i++) if (Math.abs(px[4 * i] - dr) + Math.abs(px[4 * i + 1] - dg) + Math.abs(px[4 * i + 2] - db) < tol) fg[i] = 0; }
  // (a blue human-scale figure drawn beside the animal is not part of it)
  if (cfg.dropBlue) for (let i = 0; i < N; i++) { const r = px[4 * i], gg = px[4 * i + 1], b = px[4 * i + 2]; if (b > r + 50 && b > gg + 15) fg[i] = 0; }
  // a coloured or graded background (and the soft shadow on it): grown in from the picture's edges, step by small step of colour
  if (cfg.bg === "grow") { const bgm = new Uint8Array(N), qq = new Int32Array(N); let h = 0, t = 0; const tol = cfg.tol ?? 22;
    const push = k => { if (!bgm[k]) { bgm[k] = 1; qq[t++] = k; } }; for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); } for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
    while (h < t) { const k = qq[h++], x = k % W; for (const m of [k - 1, k + 1, k - W, k + W]) { if (m < 0 || m >= N || (m === k - 1 && x === 0) || (m === k + 1 && x === W - 1) || bgm[m]) continue;
        if (Math.abs(px[4 * m] - px[4 * k]) + Math.abs(px[4 * m + 1] - px[4 * k + 1]) + Math.abs(px[4 * m + 2] - px[4 * k + 2]) < tol) push(m); } }
    for (let i = 0; i < N; i++) fg[i] = bgm[i] ? 0 : 1; }

  let best = -1, bestN = 0; for (let i = 0; i < N; i++) { if (!fg[i] || lab[i] >= 0) continue; let h = 0, t = 0, n = 0; q[t++] = i; lab[i] = i;
    while (h < t) { const k = q[h++], x = k % W; n++; for (const m of [k - 1, k + 1, k - W, k + W]) { if (m < 0 || m >= N || (m === k - 1 && x === 0) || (m === k + 1 && x === W - 1)) continue; if (fg[m] && lab[m] < 0) { lab[m] = i; q[t++] = m; } } }
    if (n > bestN) { bestN = n; best = i; } }
  const ins = new Uint8Array(N); { const bg = new Uint8Array(N); let h = 0, t = 0; const push = k => { if (!bg[k] && lab[k] !== best) { bg[k] = 1; q[t++] = k; } };
    for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); } for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
    while (h < t) { const k = q[h++], x = k % W; for (const m of [k - 1, k + 1, k - W, k + W]) { if (m < 0 || m >= N || (m === k - 1 && x === 0) || (m === k + 1 && x === W - 1)) continue; push(m); } }
    for (let i = 0; i < N; i++) ins[i] = bg[i] ? 0 : 1; }
  // the colours bled out past the outline a few pixels, so no white fringe shows where the body's edge samples the picture
  for (let pass = 0; pass < 14; pass++) { const nx = new Uint8Array(ins); for (let i = 0; i < N; i++) { if (ins[i]) continue; const x = i % W; for (const m of [i - 1, i + 1, i - W, i + W]) { if (m < 0 || m >= N || (m === i - 1 && x === 0) || (m === i + 1 && x === W - 1) || !ins[m]) continue; px[4 * i] = px[4 * m]; px[4 * i + 1] = px[4 * m + 1]; px[4 * i + 2] = px[4 * m + 2]; nx[i] = 1; break; } } ins.set(nx); }
  g.putImageData(d, 0, 0);
  // the outline, column by column
  let xa = W, xb = 0, yG = 0; const top = new Float32Array(W).fill(-1), bot = new Float32Array(W).fill(-1);
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) if (lab[y * W + x] === best || (fg[y * W + x] && 0)) { if (top[x] < 0) top[x] = y; bot[x] = y; xa = Math.min(xa, x); xb = Math.max(xb, x); yG = Math.max(yG, y); }
  for (let x = xa; x <= xb; x++) if (top[x] < 0) { top[x] = top[x - 1]; bot[x] = bot[x - 1]; }
  const len = xb - xa + 1, win = Math.max(3, Math.round(len * (cfg.legWin ?? 0.1))), x0 = xa + Math.round(len * (cfg.headTo ?? 0.14));
  // the legs: where they stand in the picture is given by hand for each reconstruction (cfg.fore, cfg.hind: the span of the body's length,
  // from the snout, that its fore and hind legs - near and far - cover; for a biped cfg.arm), measured by eye from the picture. Under each
  // span the belly is bridged across from either side; the legs are built there, and painted from inside the picture's legs.
  const bb = new Float32Array(W); for (let x = xa; x <= xb; x++) bb[x] = bot[x];
  const spans = [["fore", cfg.fore ?? cfg.arm], ["hind", cfg.hind]].filter(q => q[1]).map(([k, [fa, fb]]) => ({ k, a: Math.round(xa + fa * len), b: Math.round(xa + fb * len) }));
  if (cfg.belly) { let mt0 = H; for (let x = xa; x <= xb; x++) mt0 = Math.min(mt0, top[x]); const B = cfg.belly;   // (a belly line given by hand, where arms hang across it)
    for (let k = 0; k < B.length - 1; k++) { const xA = Math.round(xa + B[k][0] * len), xB = Math.round(xa + B[k + 1][0] * len); for (let x = xA; x <= xB; x++) { const fy = lerpN(B[k][1], B[k + 1][1], (x - xA) / Math.max(1, xB - xA)); bb[x] = Math.min(bot[x], yG - fy * (yG - mt0)); } } }
  for (const sp2 of spans.filter(q => !cfg.belly || q.k !== "fore")) { const l = Math.max(xa, sp2.a - 1), r = Math.min(xb, sp2.b + 1); for (let x = sp2.a; x <= sp2.b; x++) bb[x] = Math.min(bot[x], lerpN(bot[l], bot[r], (x - l) / Math.max(1, r - l))); }
  // for each span, row by row from the belly down, where the picture's leg is (the middle of the leg pixels in that row)
  const legRow = sp2 => { const m = new Float32Array(H).fill(-1); let prev = -1;   // (following one leg up from its foot: with near and far legs side by side, an average fell between them)
    for (let y = H - 1; y >= 0; y--) { const runs = []; let st = -1; for (let x = sp2.a; x <= sp2.b + 1; x++) { const on = x <= sp2.b && lab[y * W + x] === best; if (on && st < 0) st = x; if (!on && st >= 0) { runs.push([st, x - 1]); st = -1; } }
      if (!runs.length) continue; let pick = runs[0]; if (prev < 0) { const ref = [0, 0, 0]; let nr = 0; const xm = Math.round((sp2.a + sp2.b) / 2); for (let yy = top[xm]; yy < bot[xm] && yy < H; yy++) if (lab[yy * W + xm] === best && yy < (top[xm] + bot[xm]) / 2) { for (let c3 = 0; c3 < 3; c3++) ref[c3] += px[4 * (yy * W + xm) + c3]; nr++; }
        const score = r => { let d = 0, n = 0; for (let x = r[0]; x <= r[1]; x++) { for (let c3 = 0; c3 < 3; c3++) d += Math.abs(px[4 * (y * W + x) + c3] - ref[c3] / Math.max(1, nr)); n++; } return -d / Math.max(1, n); };
        for (const r of runs) if (score(r) > score(pick)) pick = r; }   // (the near leg: the one most like the body in colour - the far one is drawn in shade)
        else { for (const r of runs) if (Math.abs((r[0] + r[1]) / 2 - prev) < Math.abs((pick[0] + pick[1]) / 2 - prev)) pick = r; }
      m[y] = prev = (pick[0] + pick[1]) / 2; }
    for (let y = 1; y < H; y++) if (m[y] < 0) m[y] = m[y - 1]; for (let y = H - 2; y >= 0; y--) if (m[y] < 0) m[y] = m[y + 1]; return m; };
  for (const sp2 of spans) { sp2.row = legRow(sp2); sp2.foot = 0; for (let y = 0; y < H; y++) for (let x = sp2.a; x <= sp2.b; x++) if (lab[y * W + x] === best) { sp2.foot = y; break; } }   // (and how low its legs reach in the picture)
  const legs = spans.map(sp2 => { let low = 0, lx = sp2.a; for (let x = sp2.a; x <= sp2.b; x++) if (bot[x] > low) { low = bot[x]; lx = x; } return { k: sp2.k, x: (sp2.a + sp2.b) / 2, lowX: lx, w: (sp2.b - sp2.a) / 2, reach: low >= yG - len * 0.03, row: sp2.row, foot: sp2.foot }; });
  const L = sp.o.L, sc = L / len, Z = x => L / 2 - (x - xa) * sc, Y = y => (yG - y) * sc, wid = cfg.wid ?? 0.6;
  // the body: rings along its length, elliptical, as deep as the picture and wid times as wide, painted from the picture
  const build = (NC, M) => { const P = [], UV = [], IDX = [];
    for (let i = 0; i <= NC; i++) { const f = i / NC, x = Math.min(xb, Math.round(xa + f * (len - 1))); let tt = top[x] + 1, b = bb[x] - 1; if (i === 0 || i === NC) { const cm = (tt + b) / 2; tt = b = cm; }
      const hh = (b - tt) / 2, cy = (tt + b) / 2, taperW = f < 0.06 ? 0.6 + 6 * f : 1;
      for (let j = 0; j < M; j++) { const a = j / M * Math.PI * 2, yy = cy - hh * Math.sin(a); P.push(hh * wid * taperW * Math.cos(a) * sc, Y(yy), Z(x)); UV.push(clampN(x, xa + 4, xb - 4) / W, 1 - yy / H); } }
    // (wound so the faces look outward: wound the other way the bodies were inside out, and you saw into them through the near side)
    for (let i = 0; i < NC; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b2 = i * M + (j + 1) % M; IDX.push(a, a + M, b2, b2, a + M, b2 + M); }
    const gb = new THREE.BufferGeometry(); gb.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); gb.setAttribute("uv", new THREE.Float32BufferAttribute(UV, 2)); gb.setIndex(IDX); gb.computeVertexNormals();
    const parts = [gb.toNonIndexed()];
    // the legs, built standing where the picture's legs are, and painted from the picture by where they stand in it
    const hindX = legs.filter(l => l.reach).map(l => l.x), biped = cfg.biped ?? (sp.o.pose === "biped"), mid = xa + len * 0.5;
    const groups = [[legs.filter(l => l.k === "hind"), 3], [legs.filter(l => l.k === "fore"), 1]];
    const ud = { zH: 0, zN: 0, zT: -L / 2, neckY: 0, hipLen: 0.3, biped, L };
    for (const [grp, id0] of groups) { if (!grp.length) continue; const lx = grp[0].x, lw = grp[0].w * 0.5, xi = Math.round(lx), xLeg = grp[0].lowX;
      const yTop = (top[xi] + bb[xi]) / 2, yFoot = id0 === 1 && biped ? Math.max(...grp.map(l => bot[Math.round(l.x)])) : yG, r0 = (bb[xi] - top[xi]) * sc * (cfg.legT ?? (biped && id0 === 3 ? 0.36 : id0 === 1 && biped ? 0.1 : 0.2)) + (biped && id0 === 3 ? L * 0.012 : 0), Ltot = Y(yTop) - Y(yFoot);
      if (id0 === 3) { ud.zH = Z(lx); ud.hipLen = Ltot; }
      for (const sd of [-1, 1]) { const halfW = (bb[xi] - top[xi]) / 2 * wid * sc * 0.75, hip = V3(sd * halfW, Y(yTop), Z(lx)), fore = id0 === 1, knee = hip.clone().add(V3(sd * r0 * 0.3, -Ltot * 0.48, (fore ? -0.08 : 0.1) * Ltot)),
          ank = V3(hip.x + sd * r0 * 0.3, Ltot * 0.1 + Y(yFoot), hip.z + (fore ? 0.0 : -0.06) * Ltot), toe = ank.clone().add(V3(0, -Ltot * 0.08, Ltot * (biped && !fore ? 0.28 : 0.18)));
        const pieces = [[taper(hip, knee, r0, r0 * 0.62, M > 8 ? 8 : 5), 0], [taper(knee, ank, r0 * 0.58, r0 * 0.36, M > 8 ? 7 : 5), 1], [taper(ank, toe, r0 * 0.42, r0 * 0.22, 5), 1],
          [SPH(M > 8 ? 8 : 5, M > 8 ? 6 : 4).applyMatrix4(TM(hip.x * 0.85, hip.y, hip.z, r0 * (biped ? 1.05 : 0.85), r0 * (biped ? 1.35 : 1.0), r0 * (biped ? 1.3 : 1.0))), 0], [SPH(5, 4).applyMatrix4(TM(knee.x, knee.y, knee.z, r0 * 0.62, r0 * 0.62, r0 * 0.62)), 1]];
        for (const [geo, seg] of pieces) { const gq = (geo.index ? geo.toNonIndexed() : geo); gq.deleteAttribute("uv"); const pp = gq.attributes.position, uv = new Float32Array(pp.count * 2);
          // paint each leg from the picture's leg (by where its rest position falls in the picture, a little toward the leg's middle)
          // (the picture's legs are drawn mid-stride, so the leg is painted from inside the picture's leg: around its middle, by height)
          for (let k = 0; k < pp.count; k++) { const yy = yG - pp.getY(k) / sc, f = clampN((yy - yTop) / Math.max(1, yFoot - yTop), 0, 1), hipBall = geo.type === "SphereGeometry" && seg === 0, ys = hipBall ? clampN(yy, top[xi] + 3, bb[xi] - 3) : lerpN(bb[xi] + 2, grp[0].foot - 2, f * 0.5);   // (feet are often drawn in deep shade: the leg's colour is taken from its upper part)
            const xs = hipBall ? clampN(xa + (L / 2 - pp.getZ(k)) / sc, xa, xb) : grp[0].row[Math.round(clampN(ys, 0, H - 1))];   // (the hip's ball takes the body's colour there, seen from the side)   // (nudged sideways until it is on the leg)
            uv[k * 2] = clampN(xs + (pp.getX(k) * sd > 0 ? 0 : 0), 0, W - 1) / W; uv[k * 2 + 1] = 1 - clampN(ys, 0, H - 1) / H; }
          gq.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); gq.userData = { id: id0 + (sd > 0 ? 1 : 0), seg, hip, knee }; parts.push(gq); } } }
    // tag everything for the walk, and merge
    for (const p of parts) { const n = p.attributes.position.count, la = new Float32Array(n * 2), ha = new Float32Array(n * 3), ka = new Float32Array(n * 3), u = p.userData;
      if (u?.id) for (let k = 0; k < n; k++) { la.set([u.id, u.seg], k * 2); ha.set([u.hip.x, u.hip.y, u.hip.z], k * 3); ka.set([u.knee.x, u.knee.y, u.knee.z], k * 3); }
      p.setAttribute("leg", new THREE.BufferAttribute(la, 2)); p.setAttribute("hip", new THREE.BufferAttribute(ha, 3)); p.setAttribute("knee", new THREE.BufferAttribute(ka, 3)); }
    const out = mergeAttrs(parts); { const xn = Math.round(xa + len * (cfg.headTo ?? 0.14) * 1.15); ud.zN = Z(xn); ud.neckY = Y((top[xn] + bb[xn]) / 2); }   // (the head bows from its back, not from the shoulders)
    if (!ud.zH) ud.zH = Z(xa + len * 0.6); ud.neckY = ud.neckY || Y((top[xa + Math.round(len * 0.2)] + bb[xa + Math.round(len * 0.2)]) / 2);
    out.userData = ud; return out; };
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const near = build(70, 18), far = build(24, 8), mat = tetraMaterial(sp, near.userData, tex);
  let mt = H; for (let x = xa; x <= xb; x++) mt = Math.min(mt, top[x]);
  return { near, far, mat, legs: legs.length, prof: Array.from({ length: 50 }, (_, i) => Math.round(100 * (yG - bot[Math.round(xa + i / 49 * (len - 1))]) / (yG - mt))) }; }
// how each walker is cut from its side-view reconstruction (which way it faces; where its legs are, measured from the picture's outline)
const TPIC = {"Herrerasaurus ischigualastensis": {"headLeft": true, "wid": 0.55, "headTo": 0.12, "arm": [0.17, 0.23], "hind": [0.21, 0.57]}, "Eoraptor lunensis": {"headLeft": true, "wid": 0.55, "headTo": 0.12, "arm": [0.15, 0.25], "hind": [0.29, 0.52]}, "Eodromaeus murphi": {"headLeft": false, "crop": [0, 0, 1, 0.885], "drop": [[234, 220, 206], 42], "wid": 0.55, "headTo": 0.1, "arm": [0.13, 0.23], "hind": [0.28, 0.49], "belly": [[0.1, 0.66], [0.22, 0.52], [0.32, 0.46]]}, "Panphagia protos": {"headLeft": true, "bg": "grow", "wid": 0.55, "headTo": 0.1, "arm": [0.17, 0.29], "hind": [0.4, 0.55]}, "Pisanosaurus mertii": {"headLeft": true, "wid": 0.6, "headTo": 0.12, "hind": [0.22, 0.66]}, "Saurosuchus galilei": {"headLeft": false, "wid": 0.65, "headTo": 0.14, "fore": [0.17, 0.33], "hind": [0.37, 0.57]}, "Sillosuchus longicervix": {"headLeft": true, "wid": 0.5, "headTo": 0.08, "arm": [0.25, 0.32], "hind": [0.37, 0.54]}, "Aetosauroides scagliai": {"headLeft": true, "wid": 1.1, "headTo": 0.08, "fore": [0.25, 0.39], "hind": [0.39, 0.53]}, "Hyperodapedon sanjuanensis": {"headLeft": true, "wid": 0.95, "headTo": 0.25, "fore": [0.26, 0.55], "hind": [0.6, 0.95]}, "Exaeretodon argentinus": {"headLeft": false, "wid": 0.8, "headTo": 0.2, "fore": [0.31, 0.45], "hind": [0.6, 0.76]}, "Chiniquodon theotonicus": {"headLeft": false, "dropBlue": true, "wid": 0.7, "headTo": 0.15, "fore": [0.29, 0.41], "hind": [0.48, 0.93]}, "Ischigualastia jenseni": {"headLeft": true, "dropBlue": true, "wid": 1.0, "headTo": 0.15, "fore": [0.21, 0.62], "hind": [0.64, 0.93]}, "Proterochampsa barrionuevoi": {"headLeft": false, "drop": [[204, 204, 153], 34], "wid": 0.9, "headTo": 0.2, "fore": [0.29, 0.37], "hind": [0.46, 0.53]}, "Pseudochampsa ischigualastensis": {"headLeft": true, "wid": 0.8, "headTo": 0.1, "fore": [0.11, 0.28], "hind": [0.39, 0.58]}, "Promastodonsaurus bellmani": {"headLeft": true, "wid": 1.4, "headTo": 0.2, "fore": [0.33, 0.4], "hind": [0.51, 0.59]}};
// ---------- fish made from their reconstructions ----------
// For a fish with a clean side-view reconstruction on its card, the 3D body is built from that picture: its outline is read from the image,
// the fins are told from the body (they are the narrow parts that stick out), a body of that depth is lofted along it, and the painting is
// wrapped on, with the fins as thin cut-outs. It then looks like its reconstruction by construction, which you can check on its card.
// (Before, every fish was one hand-made spindle with flat fins, and did not look like its pictures.)
const PICFISH = {};   // (no fish are recorded from Ischigualasto)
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

// ---------- the moment: about 380 million years ago, the Late Devonian (early-middle Frasnian) ----------
// SOURCES: timescale GTS2020 (Frasnian ~382.7-372.2 Ma); O2 ~17-21% (PNAS 2006 and others); CO2 ~500-2,000+ ppm (lycophyte stomatal
// proxy vs GEOCARB models: they disagree); tropical seas ~25 °C early Frasnian (conodont δ18O), Gogo 23-25 °C; day ~22 h (~400 days a
// year: Wells 1963 coral growth lines); Sun ~96.5-97% (Gough 1981 formula); Moon ~375,000 km (~2-3% larger: estimated); a sea-level
// highstand; sky as today. Plants: Archaeopteris gallery forests (to ~24-30 m), lycopsid swamps in deltas (Svalbard Frasnian lycopsid
// forests), declining cladoxylopsids; no seeds, flowers or grass. Land animals: millipedes, scorpions, trigonotarbids, mites, springtails;
// no insects known from the Frasnian; no tetrapods on land as body fossils (trackways ~395 Ma show limbed animals existed). ~8 million
// years before the Kellwasser extinction (~372 Ma). Sites: Gogo (Trinajstic et al. 2022, J. Geol. Soc.), Miguasha (Escuminac Fm),
// Fram Fm (Tiktaalik), Lode (Panderichthys), Scaat Craig; they span about ±5 million years and the page says so.
// The moment: the Late Triassic (Carnian), about 230 million years ago (U-Pb: the formation's base ~230.2 Ma, tuffs 229.25 and 228.97 Ma).
// Day ~23.1 h; Sun ~2% dimmer; Moon ~1-2% larger; O2 ~15-20%; CO2 very uncertain (<1,000 to ~4,500 ppm). Inland: no sea, no tides.
// Climate: seasonal, a summer monsoon (~700-1,400 mm a year); mean temperatures debated (estimates 3-17 °C at ~45°S). (Sources: see the cards.)
const ENV = { dateLabel: "about 230 million years ago", siteLabel: "", O2pct: "~17", O2range: "15-20%", CO2ppm: 2000, CO2text: "CO₂ high, very uncertain: <1,000-4,500 ppm (today ~420)",
  sunL: 0.98, dayH: 23.1, moonScale: 1.015, seaT: 18, airT: 22, tideAmp: 0, tidesPerDay: 2, startHour: 8, seaLevel: -500,
  murk: 0.12, skyUp: new THREE.Color(0.33, 0.52, 0.84), skyHor: new THREE.Color(0.82, 0.84, 0.84),
  arrival: "", landNote: "Look around: a river plain between mountains. Walk up to plants and animals and press E to examine them.", deepNote: "Deeper, darker water." };
// the land's environments, in Triassic dress (Currie et al. 2009; Colombi and Parrish 2008; the env notes)
Object.assign(BIOMES, {
  shoal: ["River shallows", "Shallow river water over sand."], delta: ["River channel", "The deeper water of the channel."], deep: ["Deep water", "Deeper, darker water."],
  tidal: ["Mud flats", "Wet mud at the water's edge."],
  river: ["River banks", "Sandy bars and the river's levees, where the biggest trees grow in strips along the water - conifers and Dicroidium trees - with reed-beds of horsetails in the backwaters. Rivers here were seasonal: full and fast in the summer monsoon, shrunk to pools and braided threads in the dry season."],
  humid: ["Wet woodland", "A low, wet part of the plain: marshes and backswamps with horsetail reed-beds, ferns, and stands of big trees. In the upper part of the formation, wetter, such woodland left fossil logs and upright trunks (the Valle de la Luna fossil forest)."],
  plain: ["Floodplain", "Grey-green clay that cracks deeply as it dries, with Dicroidium shrubs, ferns and horsetails, and much bare ground: there is no grass anywhere, and no flowers. The home of the rhynchosaur herds."],
  desert: ["Dry flats", "The far floodplain, away from the rivers: limy, nodular soils, sparse shrubs and bare, cracked ground, dusty in the dry season."],
  upland: ["The basin's wall", "Rising ground at the foot of the mountains that wall the valley: rock, scree and sparse shrubs and conifers."] });
// groups and their living relatives
const DI = "Dinosaurs and their nearest relatives", PS = "Crocodile-line archosaurs (pseudosuchians)", PC = "Proterochampsids", RH = "Rhynchosaurs", DC = "Dicynodonts", CY = "Cynodonts (mammal relatives)",
  TE = "Temnospondyl amphibians", LE = "Lepidosauromorphs (relatives of lizards)", LA = "Land arthropods", PT = "Plants", FD = "Things you come upon", MB = "Microbes and algae", AL = "Algae", CR = "Crustaceans";
const LF = "Lungfishes (Dipnoi)", AP = "Ray-finned fishes (Actinopterygii)", BV = "Bivalves", IN = "Insects";
const SKIN = "Colour unknown: no skin, scales or feathers are preserved for any Ischigualasto animal; the colours are the reconstruction artist's guesses (the models built from the pictures wear them).";
const GROUPS = {
  [DI]: { formal: "Dinosauria and dinosauriforms", kin: "Living relatives: birds are living dinosaurs. These are among the first dinosaurs of all, small to mid-sized, and here still rare: about 6-11% of the fossils.", col: SKIN },
  [PS]: { formal: "Pseudosuchia (crocodile-line archosaurs)", kin: "Living relatives: crocodiles, alligators and gharials, the last survivors of this line, which in the Triassic was more varied than the dinosaurs: armoured plant-eaters, giant predators, toothless bipeds.", col: SKIN },
  [PC]: { formal: "Proterochampsidae (archosauriforms)", kin: "No living members: long-snouted, crocodile-like archosauriforms of South America, close to the common stock of crocodiles and dinosaurs but neither.", col: SKIN },
  [RH]: { formal: "Rhynchosauria (archosauromorphs)", kin: "No living members: stout, beaked plant-eaters, distant relatives of crocodiles and birds. Here the commonest animal of all.", col: SKIN },
  [DC]: { formal: "Dicynodontia (therapsids)", kin: "No living members: beaked, often tusked plant-eaters on the mammal side of the family tree, distant relatives of mammals.", col: SKIN },
  [CY]: { formal: "Cynodontia (therapsids)", kin: "Living relatives: mammals, you included, descend from cynodonts like these. Some may have had hair (unknown here).", col: SKIN },
  [TE]: { formal: "Temnospondyli (early amphibians)", kin: "No living members, though frogs and salamanders may descend from among their relatives: big, flat-headed amphibians of rivers and ponds.", col: SKIN },
  [LE]: { formal: "Lepidosauromorpha", kin: "Living relatives: lizards, snakes and the tuatara.", col: SKIN },
  [LA]: { formal: "land arthropods", kin: "Living relatives: insects, spiders and their kin.", col: "" },
  [PT]: { formal: "plants", kin: "", col: "" },
  [FD]: { formal: "the remains and traces of life: what you stumble on", kin: "", col: "" },
  [MB]: { formal: "cyanobacteria and other microbes, with green algae (not plants)", kin: "Living relatives: microbial mats still grow on mud flats and in hot springs.", col: "" },
  [AL]: { formal: "algae", kin: "", col: "" }, [CR]: { formal: "subphylum Crustacea: clam shrimps (Spinicaudata)", kin: "Living relatives: clam shrimps still hatch in temporary ponds today, from eggs that survive drought.", col: "Colour guessed from living clam shrimps: translucent amber-brown." },
  [LF]: { formal: "subclass Dipnoi", kin: "Living relatives: six living lungfish, in Australia, Africa and South America - the Australian lungfish is a close relative of Triassic ceratodontids like these.", col: "Colour guessed from living lungfish: olive-brown, mottled." },
  [AP]: { formal: "class Actinopterygii (ray-finned fishes)", kin: "Living relatives: nearly every fish alive today. Triassic ray-fins were armoured in thick, shiny, rhombic scales, like today's gars.", col: "Colour guessed: dark olive above, silver below." },
  [BV]: { formal: "class Bivalvia", kin: "Living relatives: freshwater mussels.", col: "Colour guessed: dark brown shells." },
  [IN]: { formal: "class Insecta", kin: "Living relatives: beetles, cockroaches, crickets and katydids, dragonflies. Insects were long established; there were no bees, butterflies or flies visiting flowers - there were no flowers.", col: "Colour guessed from living relatives." } };
const at = (site, dens, depth, more) => ({ [site]: { dens, ...(depth ? { depth } : {}), ...(more || {}) } });
const S = (genus, phylum, hint, plan, o, col, col2, habit, sites, speed, range, alt, text, extra = {}) => ({ genus, phylum, hint, plan, o, col, col2, habit, at: sites, depth: [0.3, 300], dens: 0, speed, range, alt, text, ...extra });
const both = (...xs) => Object.assign({}, ...xs);
const FAUNA = [
  S("Hyperodapedon sanjuanensis", RH, "a beaked rhynchosaur, in herds", "tetra", {"L": 1.3, "hl": 0.17, "nl": 0.05, "tl": 0.42, "hh": 0.55, "hw": 1.0, "th": 0.22, "tw": 0.26, "hip": 0.17, "sh": 0.15, "pose": "quad", "head": "rhyncho", "beakDrop": 0.4, "tailW": 0.55, "tailP": 1.3, "snoutP": 0.4, "snoutW": 1.2}, 0x9a6a4a, 0xd8c0a0, "crawl", both(at("pena", 0.0125, [-40, 0], { land: 1 }), at("bochas", 0.0125, [-40, 0], { land: 1 })), 0.5, 3, 0, "Bulky herd-living? herbivore of the seasonal floodplain, using its beak and powerful clawed hindlimbs to scratch-dig for plants. Four similar-sized juveniles (~82 cm each) found together suggest aggregation and possibly burrow use/aestivation (Colombi et al. 2025). Very broad triangular skull (holotype MACN-Pv 18185: ~24.8 cm long, ~30.2 cm wide, per Gentil & Ezcurra 2021) with paired toothless premaxillary 'beak' tusks occluding on the dentary tips; maxillary tooth plates with rows of small conical teeth and a longitudinal groove; barrel body; stocky semi-sprawling limbs, hindlimbs stronger with tall narrow claws; moderately long tail.", {"role": "herd", "cap": 60, "capBig": 60, "speed": 0.5, "sprint": 3, "alarm": "hiss", "group": 9, "preyOf": 1, "agg": 0}),
  S("Exaeretodon argentinus", CY, "a big plant-eating cynodont", "tetra", {"L": 1.8, "hl": 0.17, "nl": 0.06, "tl": 0.5, "hh": 0.55, "hw": 0.7, "th": 0.2, "tw": 0.2, "hip": 0.17, "sh": 0.16, "pose": "quad", "head": "cyno", "tailW": 0.4, "tailP": 1.8}, 0x8a7a68, 0xd0c4b0, "crawl", both(at("pena", 0.0035, [-40, 0], { land: 1 }), at("bochas", 0.0035, [-40, 0], { land: 1 }), at("luna", 0.015, [-40, 0], { land: 1 })), 0.6, 3, 0, "Medium-sized gregarious? grazer/browser that chewed with back-and-forth (palinal) jaw motion; the only common herbivore to survive the end-HEH turnover. Healed-fracture specimen in a Brazilian species suggests gregariousness (Wikipedia). Dog-to-pig-like synapsid: large skull (basal length up to ~49.6 cm in largest specimens, Wynd et al. 2022), deep zygomatic arches, broad transverse molar-like postcanines in parallel rows, incisors and small canines; semi-erect limbs; short tail. Hair is not preserved - presence UNKNOWN.", {"role": "browse", "cap": 24, "capBig": 24, "speed": 0.6, "sprint": 4, "voice": "grunt", "alarm": "grunt", "callEvery": 300}),
  S("Herrerasaurus ischigualastensis", DI, "a dinosaur predator", "tetra", {"L": 4.5, "hl": 0.11, "nl": 0.1, "tl": 0.22, "hh": 0.42, "hw": 0.32, "th": 0.1, "tw": 0.08, "hip": 0.27, "arms": 0.12, "pose": "biped", "head": "theropod", "neckUp": 0.35, "tailW": 0.6, "tailP": 1.4, "tailDrop": 0.2}, 0x5a4a38, 0xb8a88a, "crawl", both(at("pena", 0.0006, [-40, 0], { land: 1 }), at("bochas", 0.0006, [-40, 0], { land: 1 })), 1.0, 3, 0, "Mid- to large-sized bipedal predator of dry-season floodplains, probably hunting small and medium herbivores (rhynchosaurs, cynodonts, small dinosaurs). Skull injuries (PVSJ 407) suggest intraspecific fighting; other punctures attributed to large 'rauisuchians' (Saurosuchus). Long, narrow, low skull up to ~56 cm with large serrated, recurved teeth and a sliding intramandibular joint (flexible lower jaw). Fully bipedal; forelimbs less than half hindlimb length; elongate hand with three clawed grasping fingers (I-III) and reduced outer digits; long hindlimbs, long tail held horizontally; pubis with distal 'boot'.", {"role": "stalk", "cap": 24, "capBig": 24, "speed": 1.0, "sprint": 7, "voice": "boom", "callEvery": 300, "preyMax": 0.5}),
  S("Sanjuansaurus gordilloi", DI, "a dinosaur predator, rare", "tetra", {"L": 3.0, "hl": 0.11, "nl": 0.1, "tl": 0.22, "hh": 0.42, "hw": 0.32, "th": 0.1, "tw": 0.08, "hip": 0.27, "arms": 0.12, "pose": "biped", "head": "theropod", "neckUp": 0.35, "tailW": 0.6, "tailP": 1.4, "tailDrop": 0.2}, 0x6a5a40, 0xc0ae8a, "crawl", both(at("bochas", 0.00015, [-40, 0], { land: 1 }), at("pena", 0.0001, [-40, 0], { land: 1 })), 1.0, 3, 0, "A second, medium-sized herrerasaurid predator living alongside Herrerasaurus; behaviour presumably similar (inferred). Similar to a medium-sized Herrerasaurus (femur 395 mm, tibia ~360 mm). Shelf-like transverse processes on neck vertebrae, everted shoulder-socket margins, relatively short pubis (63% femur length). Skull mostly unknown (jaw fragment only) - model on Herrerasaurus (inferred).", {"role": "stalk", "cap": 24, "capBig": 24, "speed": 1.0, "sprint": 6, "voice": "boom", "callEvery": 300, "preyMax": 0.6, "pattern": "bands"}),
  S("Eoraptor lunensis", DI, "a small early dinosaur", "tetra", {"L": 1.1, "hl": 0.11, "nl": 0.12, "tl": 0.22, "hh": 0.45, "hw": 0.35, "th": 0.1, "tw": 0.08, "hip": 0.3, "arms": 0.14, "pose": "biped", "head": "theropod", "neckUp": 0.4}, 0x8a8a8a, 0xd0d8dc, "crawl", both(at("pena", 0.002, [-40, 0], { land: 1 }), at("bochas", 0.002, [-40, 0], { land: 1 })), 0.9, 3, 0, "Small, fast bipedal generalist of the floodplain; likely took small animals and plant matter. One of the small-bodied herbivore/omnivore guild that, at Ischigualasto, was occupied only by dinosaurs/dinosauriforms (Martinez et al. 2011). Lightly built skull with slightly enlarged nostril; 4 premaxillary + 18 maxillary teeth. Forelimbs about half hindlimb length; five-fingered hand, three longest digits with large claws (twisted thumb claw). Digitigrade bipedal stance, long tail. ~10 kg or less.", {"role": "scurry", "cap": 24, "capBig": 24, "speed": 0.9, "sprint": 6, "voice": "chirp", "alarm": "chirp", "callEvery": 200}),
  S("Eodromaeus murphi", DI, "a small predatory dinosaur", "tetra", {"L": 1.2, "hl": 0.11, "nl": 0.12, "tl": 0.22, "hh": 0.42, "hw": 0.32, "th": 0.1, "tw": 0.08, "hip": 0.3, "arms": 0.13, "pose": "biped", "head": "theropod", "neckUp": 0.4}, 0x9a7a5a, 0xd8c0a0, "crawl", both(at("pena", 0.00125, [-40, 0], { land: 1 }), at("bochas", 0.00125, [-40, 0], { land: 1 })), 1.0, 3, 0, "Small, very cursorial predator - hindlimbs 'well-built for running' (estimated ~32 km/h in press reports); likely hunted small vertebrates and possibly invertebrates. Low rectangular skull ~12 cm with large antorbital fenestra, ~15 blade-like teeth longest at the front; elongated neck vertebrae with air-sac pits; large forearm, five-fingered hand with elongated digits II-III and very thin IV-V; long slender hindlimbs; long tail.", {"role": "stalk", "cap": 24, "capBig": 24, "speed": 1.0, "sprint": 6, "voice": "chirp", "alarm": "chirp", "callEvery": 220, "preyMax": 0.45}),
  S("Panphagia protos", DI, "a small early sauropodomorph", "tetra", {"L": 1.3, "hl": 0.08, "nl": 0.15, "tl": 0.22, "hh": 0.45, "hw": 0.35, "th": 0.1, "tw": 0.08, "hip": 0.3, "arms": 0.15, "pose": "biped", "head": "theropod", "neckUp": 0.45}, 0x7a8a6a, 0xd0d4b0, "crawl", both(at("bochas", 0.00025, [-40, 0], { land: 1 }), at("pena", 0.0002, [-40, 0], { land: 1 })), 0.8, 3, 0, "Small bipedal omnivore/herbivore of the floodplain (inferred from teeth and body plan). Small, lightly built (hollow bones), long hindlimbs, long tail, small head with sublanceolate teeth; holotype is not fully grown (~1.3 m). Model like Eoraptor/Saturnalia (inferred).", {"role": "browse", "cap": 24, "capBig": 24, "speed": 0.8, "sprint": 5, "voice": "chirp", "callEvery": 260}),
  S("Chromogisaurus novasi", DI, "an early sauropodomorph, rare", "tetra", {"L": 2.0, "hl": 0.07, "nl": 0.17, "tl": 0.22, "hh": 0.45, "hw": 0.35, "th": 0.1, "tw": 0.08, "hip": 0.28, "arms": 0.15, "pose": "biped", "head": "theropod", "neckUp": 0.45}, 0x7a6a50, 0xc8b898, "crawl", both(at("bochas", 0.0002, [-40, 0], { land: 1 })), 0.8, 3, 0, "Small bipedal plant-eater (inferred). Known from limbs, pelvis and two tail vertebrae; model on Saturnalia: small head, longish neck, long hindlimbs, grasping hands (inferred).", {"role": "browse", "cap": 24, "capBig": 24, "speed": 0.8, "sprint": 5, "voice": "chirp", "callEvery": 300, "pattern": "blotch"}),
  S("Pisanosaurus mertii", DI, "a small plant-eater (a silesaurid?)", "tetra", {"L": 1.1, "hl": 0.09, "nl": 0.12, "tl": 0.24, "hh": 0.45, "hw": 0.35, "th": 0.1, "tw": 0.08, "hip": 0.3, "arms": 0.15, "pose": "biped", "head": "beak", "neckUp": 0.35}, 0x4a4a40, 0xa8a080, "crawl", both(at("bochas", 0.0002, [-40, 0], { land: 1 })), 0.8, 3, 0, "Small, lightly built plant-eater of the floodplain (inferred). Small, lightly built; fragmentary skull and jaw with closely packed cheek teeth; slender limbs. Limb posture uncertain.", {"role": "browse", "cap": 24, "capBig": 24, "speed": 0.8, "sprint": 5, "alarm": "chirp"}),
  S("Saurosuchus galilei", PS, "the great predator, a crocodile relative", "tetra", {"L": 6.0, "hl": 0.13, "nl": 0.06, "tl": 0.3, "hh": 0.5, "hw": 0.4, "th": 0.14, "tw": 0.12, "hip": 0.2, "sh": 0.17, "pose": "quad", "head": "rauisuch", "armour": 0.6}, 0x4e5a4a, 0xb8b898, "crawl", both(at("pena", 0.00015, [-40, 0], { land: 1 }), at("bochas", 0.00015, [-40, 0], { land: 1 }), at("luna", 0.0001, [-40, 0], { land: 1 })), 0.8, 3, 0, "Largest predator of the formation; likely ambushed or scavenged large prey, removing flesh with a relatively weak bite (1015-1885 N estimates). Large olfactory bulbs and low-frequency hearing suggest reliance on smell (Wikipedia, citing endocast studies). Deep, laterally compressed skull up to ~58.6 cm long, wide (17 cm) at back, narrowing in front of eyes; 3 premaxillary + ~12 maxillary large recurved serrated teeth; short robust neck; ~24 presacral vertebrae; two rows of small osteoderms along the back midline; erect quadrupedal stance, long tail.", {"role": "stalk", "cap": 24, "capBig": 24, "speed": 0.8, "sprint": 4.5, "voice": "bellow", "callEvery": 400, "preyMax": 0.6}),
  S("Sillosuchus longicervix", PS, "a toothless, long-necked biped", "tetra", {"L": 5.0, "hl": 0.06, "nl": 0.2, "tl": 0.22, "hh": 0.4, "hw": 0.4, "th": 0.1, "tw": 0.09, "hip": 0.28, "arms": 0.12, "pose": "biped", "head": "beak", "neckUp": 0.5}, 0x9a8a78, 0xe0d8c8, "crawl", both(at("bochas", 0.0002, [-40, 0], { land: 1 }), at("pena", 0.00015, [-40, 0], { land: 1 })), 0.8, 3, 0, "A dinosaur-like bipedal crocodile-line archosaur, convergent with ornithomimid dinosaurs (inferred from Effigia/Shuvosaurus). Long neck (elongate, laterally excavated cervicals), bipedal with long hindlimbs, short fused ischia. Skull unknown - model on Effigia/Shuvosaurus: small toothless beaked head, large eyes, reduced forelimbs (inferred).", {"role": "browse", "cap": 24, "capBig": 24, "speed": 0.8, "sprint": 5, "voice": "boom", "callEvery": 400}),
  S("Aetosauroides scagliai", PS, "an armoured plant-eater", "tetra", {"L": 2.0, "hl": 0.08, "nl": 0.06, "tl": 0.38, "hh": 0.4, "hw": 0.4, "th": 0.12, "tw": 0.2, "hip": 0.12, "sh": 0.1, "pose": "sprawl", "head": "aeto", "armour": 1, "spikes": true, "tailW": 0.5, "belly": 0.6}, 0x8a7a5a, 0xc8b890, "crawl", both(at("pena", 0.001, [-40, 0], { land: 1 }), at("bochas", 0.001, [-40, 0], { land: 1 }), at("luna", 0.0005, [-40, 0], { land: 1 })), 0.4, 3, 0, "Armoured, low-slung ground forager, probably rooting with its shovel-like snout (inferred). Small head with shovel-shaped, toothless premaxillary tip and recurved teeth further back; dorsal carapace of four longitudinal columns of plate-like osteoderms (two paramedian rows with radial/anastomosing pitted ornament flanked by lateral rows with smooth rounded margins - no large spikes reported); armour continues down the tail; sprawling-to-semi-erect quadrupedal limbs.", {"role": "browse", "cap": 24, "capBig": 24, "speed": 0.4, "sprint": 2, "alarm": "hiss"}),
  S("Venaticosuchus rusconii", PS, "an ornithosuchid hunter, rare", "tetra", {"L": 2.0, "hl": 0.14, "nl": 0.07, "tl": 0.25, "hh": 0.45, "hw": 0.35, "th": 0.12, "tw": 0.1, "hip": 0.24, "sh": 0.2, "pose": "quad", "head": "rauisuch", "armour": 0.5}, 0x6a7050, 0xc0b890, "crawl", both(at("bochas", 0.00015, [-40, 0], { land: 1 })), 0.7, 3, 0, "Medium-small carnivore, possibly specialized scavenger (inferred from ornithosuchid biomechanics). Jaw 26 cm long; 8 large serrated maxillary teeth; toothless gap (diastema) between premaxilla and maxilla; two enlarged unserrated dentary teeth; osteoderms present; model on Riojasuchus/Ornithosuchus (inferred).", {"role": "stalk", "cap": 24, "capBig": 24, "speed": 0.7, "sprint": 4, "voice": "hiss", "callEvery": 500, "preyMax": 0.45}),
  S("Trialestes romeri", PS, "a long-legged early crocodylomorph", "tetra", {"L": 2.0, "hl": 0.1, "nl": 0.07, "tl": 0.22, "hh": 0.4, "hw": 0.32, "th": 0.08, "tw": 0.07, "hip": 0.25, "sh": 0.22, "pose": "quad", "head": "longsnout", "armour": 0.4, "tailP": 1.3}, 0x6a6050, 0xb8a888, "crawl", both(at("pena", 0.0005, [-40, 0], { land: 1 }), at("bochas", 0.0005, [-40, 0], { land: 1 })), 0.9, 3, 0, "Active terrestrial running carnivore (Lecuona et al. 2016; Curry Rogers et al. 2024). Gracile early crocodylomorph: long slender limbs, narrow body, long tail, presumably paired dorsal osteoderms (inferred from relatives).", {"role": "stalk", "cap": 24, "capBig": 24, "speed": 0.9, "sprint": 6, "alarm": "hiss", "preyMax": 0.4, "pattern": "blotch"}),
  S("Proterochampsa barrionuevoi", PC, "a crocodile-like hunter of the rivers", "tetra", {"L": 2.2, "hl": 0.2, "nl": 0.05, "tl": 0.3, "hh": 0.25, "hw": 0.45, "th": 0.08, "tw": 0.13, "hip": 0.1, "sh": 0.09, "pose": "sprawl", "head": "longsnout", "eyesTop": true, "armour": 0.5, "belly": 0.7}, 0x4a5a3a, 0xa8aa80, "crawl", both(at("pena", 0.0015, [-40, 0], { land: 1 }), at("bochas", 0.001, [-40, 0], { land: 1 }), at("luna", 0.0008, [-40, 0], { land: 1 })), 0.4, 3, 0, "Crocodile-like ambush predator; Martinez et al. 2012 classify it as aquatic, but bone histology has been argued to fit terrestrial habits - UNCERTAIN. Massive, flat, triangular skull averaging ~50 cm long, snout ~2/3 of skull length; eyes, nostrils and openings all face upward; heavily sculptured (nodular) skull roof; NO osteoderms; sprawling quadrupedal limbs, asymmetric feet; skull proportionally large relative to body.", {"role": "lurk", "cap": 24, "capBig": 24, "speed": 0.4, "sprint": 4, "voice": "bellow", "callEvery": 500, "alarm": "hiss", "riverside": true, "wade": 0.6}),
  S("Pseudochampsa ischigualastensis", PC, "a smaller proterochampsid", "tetra", {"L": 1.2, "hl": 0.16, "nl": 0.05, "tl": 0.3, "hh": 0.3, "hw": 0.45, "th": 0.09, "tw": 0.12, "hip": 0.12, "sh": 0.11, "pose": "sprawl", "head": "longsnout", "armour": 0.4}, 0x6a6050, 0xb8b090, "crawl", both(at("bochas", 0.0006, [-40, 0], { land: 1 }), at("pena", 0.0006, [-40, 0], { land: 1 })), 0.4, 3, 0, "Small crocodile-like, probably semi-aquatic predator (Trotteyn & Ezcurra 2014); unusually slow, cyclical growth (Curry Rogers et al. 2024). Elongate, low skull (~0.8x presacral length), single row of paramedian osteoderms along back and hips ornamented only by a longitudinal groove; femur ~14-15.5 cm; sprawling quadrupedal limbs.", {"role": "lurk", "cap": 24, "capBig": 24, "speed": 0.4, "sprint": 4, "alarm": "hiss", "riverside": true, "wade": 0.6}),
  S("Ischigualastia jenseni", DC, "a huge beaked dicynodont", "tetra", {"L": 3.0, "hl": 0.16, "nl": 0.05, "tl": 0.52, "hh": 0.6, "hw": 0.8, "th": 0.3, "tw": 0.35, "hip": 0.17, "sh": 0.18, "pose": "quad", "head": "dicyno", "tailW": 0.4, "tailP": 2.2}, 0x8a8078, 0xc8c0b8, "crawl", both(at("pena", 0.00075, [-40, 0], { land: 1 }), at("bochas", 0.00075, [-40, 0], { land: 1 })), 0.5, 3, 0, "Largest herbivore of the HEH fauna; bulk browser/cropper of tough vegetation. Huge, tall, broad skull (55-60 cm long, ~46 cm wide) with a horny beak and pointed caniniform processes instead of tusks; deep, upswept cheek arches; massive barrel body, robust shoulders with strong forelimbs, short tail. Males possibly broader-snouted with rugose nasal bosses.", {"role": "browse", "cap": 24, "capBig": 24, "speed": 0.5, "sprint": 2.5, "alarm": "snort", "voice": "snort", "callEvery": 400}),
  S("Ecteninion lunensis", CY, "a small carnivorous cynodont", "tetra", {"L": 0.5, "hl": 0.18, "nl": 0.06, "tl": 0.42, "hh": 0.5, "hw": 0.6, "th": 0.16, "tw": 0.16, "hip": 0.16, "sh": 0.15, "pose": "quad", "head": "cyno", "tailW": 0.4}, 0x7a6450, 0xc8b49a, "crawl", both(at("pena", 0.003, [-40, 0], { land: 1 }), at("bochas", 0.003, [-40, 0], { land: 1 })), 0.6, 3, 0, "Small predatory cynodont; candidate maker of the ~10 cm diameter Morphotype 1 burrows (Colombi et al. 2012). Skull ~11 cm with long canines and sharp postcanines; small fox/weasel-like body (inferred). Hair presence UNKNOWN.", {"role": "scurry", "cap": 24, "capBig": 24, "speed": 0.6, "sprint": 4, "voice": "grunt", "alarm": "grunt", "callEvery": 260, "pattern": "stripe"}),
  S("Chiniquodon theotonicus", CY, "a carnivorous cynodont", "tetra", {"L": 1.0, "hl": 0.18, "nl": 0.06, "tl": 0.42, "hh": 0.5, "hw": 0.6, "th": 0.16, "tw": 0.16, "hip": 0.16, "sh": 0.15, "pose": "quad", "head": "cyno", "tailW": 0.4}, 0x7a6040, 0xc8b090, "crawl", both(at("bochas", 0.00075, [-40, 0], { land: 1 }), at("pena", 0.0006, [-40, 0], { land: 1 })), 0.7, 3, 0, "a carnivorous cynodont", {"role": "stalk", "cap": 24, "capBig": 24, "speed": 0.7, "sprint": 5, "voice": "grunt", "alarm": "grunt", "callEvery": 300, "preyMax": 0.5}),
  S("Promastodonsaurus bellmani", TE, "a big flat-headed amphibian of the water", "tetra", {"L": 2.5, "hl": 0.2, "nl": 0.03, "tl": 0.4, "hh": 0.22, "hw": 1.0, "th": 0.08, "tw": 0.2, "hip": 0.08, "sh": 0.07, "pose": "sprawl", "head": "longsnout", "eyesTop": true, "belly": 0.6, "tailW": 0.5}, 0x5a5a48, 0xb0aa88, "crawl", both(at("pena", 0.003, [0.4, 6]), at("luna", 0.003, [0.4, 6])), 0.3, 3, 0, "Large-headed aquatic ambush predator of channels and ponds (inferred from capitosaurs). Flat, broad, parabolic skull with eyes on top; small limbs; long tail (inferred from capitosaurs).", {"role": "lurk", "cap": 24, "capBig": 24, "speed": 0.3, "sprint": 3}),
  S("Pelorocephalus ischigualastensis", TE, "a small amphibian of the ponds", "tetra", {"L": 0.9, "hl": 0.22, "nl": 0.03, "tl": 0.4, "hh": 0.22, "hw": 1.1, "th": 0.08, "tw": 0.2, "hip": 0.08, "sh": 0.07, "pose": "sprawl", "eyesTop": true, "belly": 0.6, "tailW": 0.5}, 0x5a5440, 0xa8a080, "crawl", both(at("pena", 0.004, [0.4, 6]), at("bochas", 0.002, [0.4, 6])), 0.25, 3, 0, "Aquatic ambush predator (inferred). Broad, short-snouted flat skull (chigutisaurid; 'monstrous head') - details inferred from relatives.", {"role": "lurk", "cap": 24, "capBig": 24, "speed": 0.25, "sprint": 2.5}),
  S("Taytalura alcoberi", LE, "a small lizard-like reptile", "tetra", {"L": 0.3, "hl": 0.15, "nl": 0.05, "tl": 0.3, "hh": 0.45, "hw": 0.6, "th": 0.09, "tw": 0.1, "hip": 0.1, "sh": 0.09, "pose": "sprawl", "head": "theropod", "tailW": 0.4, "tailP": 1.4}, 0x7a7258, 0xc8c0a0, "crawl", both(at("bochas", 0.0075, [-40, 0], { land: 1 }), at("pena", 0.006, [-40, 0], { land: 1 })), 0.4, 3, 0, "Small lizard-like animal of the floodplain (inferred). Skull only ~3.2 cm: short pointed snout, large eye sockets, paired (unfused) skull-roof bones; teeth set in a groove. Sphenodont/tuatara-like head; body lizard-like (inferred).", {"role": "scurry", "cap": 24, "capBig": 24, "speed": 0.4, "sprint": 3, "pattern": "stripe"}),
  S("A lagerpetid", DI, "a small long-legged dinosaur relative", "tetra", {"L": 0.7, "hl": 0.1, "nl": 0.1, "tl": 0.22, "hh": 0.42, "hw": 0.35, "th": 0.1, "tw": 0.08, "hip": 0.36, "arms": 0.14, "pose": "biped", "head": "theropod", "neckUp": 0.4}, 0x8a7a60, 0xd0c4a8, "crawl", both(at("bochas", 0.001, [-40, 0], { land: 1 })), 0.8, 3, 0, "Small, lightly built ground-dwelling archosaur; lagerpetids are close relatives of pterosaurs (inferred). Known from distal left femur only; model as small long-legged lagerpetid (inferred).", {"role": "scurry", "cap": 24, "capBig": 24, "speed": 0.8, "sprint": 6, "alarm": "chirp", "pattern": "bands"}),
  S("Ignotosaurus fragilis", DI, "a small silesaurid, a dinosaur relative", "tetra", {"L": 1.0, "hl": 0.09, "nl": 0.12, "tl": 0.26, "hh": 0.4, "hw": 0.35, "th": 0.1, "tw": 0.08, "hip": 0.26, "sh": 0.2, "pose": "quad", "head": "beak"}, 0x7a6a50, 0xc8b898, "crawl", both(at("bochas", 0.0005, [-40, 0], { land: 1 })), 0.7, 3, 0, "Small, lightly built silesaurid (inferred from relatives such as Silesaurus). Known only from an ilium ~70 mm long; model on Silesaurus-like body: small head with beak-tipped lower jaw, long slender limbs (inferred).", {"role": "browse", "cap": 24, "capBig": 24, "speed": 0.7, "sprint": 5, "alarm": "chirp", "pattern": "blotch"}),
  // ---- the life of the rivers and ponds, and the insects: not found in the Ischigualasto rocks themselves (no fish, no clam shrimps described
  // from them), but in the same basin a few million years older (Los Rastros Fm, ~234.5 Ma) and in rocks of the same age nearby. Each card says so.
  S("Ptychoceratodus-type lungfish", LF, "a lungfish of the rivers", "fish3", { L: 0.9, H: 0.2, W: 0.11, head: 0.2, tail: "round", tailF: 0.26, tailH: 0.12, d2: [0.45, 0.16, 0.06, "long"], anal: [0.75, 0.06, 0.05, "round"], pec: [0.2, 0.13, "leaf"], pel: [0.5, 0.11, "leaf"], lobed: true, scales: "round", mottle: true, mouth: 0.3, mouthLow: true, nose: 0.38 }, 0x5a5640, 0xc8bc98, "swim", both(at("pena", 0.02, [0.4, 6]), at("bochas", 0.015, [0.4, 6]), at("luna", 0.02, [0.4, 6])), 0.15, 2, [0.1, 0.8], "A lungfish, up to a metre or more, browsing on the bottom of rivers and pools, crushing shellfish and plants with ridged tooth plates. It breathes air: it comes up to gulp at the surface, and can live through the dry season in shrinking, stale pools. (Inferred: lungfish tooth plates are known from rocks of this age in Mendoza (Ptychoceratodus cuyanus) and in Brazil's Santa Maria Formation, in the same Hyperodapedon zone; none is reported from Ischigualasto itself.)", { air: true, role: "bottom", cap: 10 }),
  S("Challaia-type ray-finned fish", AP, "a big predatory fish", "fish3", { L: 0.65, H: 0.18, W: 0.09, head: 0.22, tail: "epi", tailF: 0.22, tailH: 0.14, d1: [0.58, 0.1, 0.08], anal: [0.62, 0.1, 0.07], pec: [0.22, 0.1], pel: [0.47, 0.07], scales: "rhomb", scaleSize: 0.02, eye: 0.025, mouth: 0.7, teeth: "small", toothSize: 0.004 }, 0x4e5446, 0xd8d8c4, "hunt", both(at("pena", 0.008, [0.4, 6]), at("bochas", 0.006, [0.4, 6]), at("luna", 0.008, [0.4, 6])), 0.35, 4, [0.3, 1.5], "A predatory ray-finned fish 45-80 cm long, armoured in thick, shining rhombic scales, with fringed fins and a tail whose upper lobe is partly extended: a hunter of smaller fish in the permanent channels. (Inferred: Challaia, Rastrolepis and their kin are described from the Los Rastros Formation, the lake beds directly below Ischigualasto in the same basin, a few million years older (López-Arbarello et al. 2006); no fish is described from Ischigualasto itself.)", { role: "ambush", cap: 8 }),
  S("Small perleidiform fish", AP, "small fish in shoals", "fish3", { L: 0.1, H: 0.25, W: 0.09, head: 0.22, tail: "epi", tailF: 0.24, tailH: 0.14, d1: [0.55, 0.1, 0.08], anal: [0.62, 0.08, 0.06], pec: [0.24, 0.1], pel: [0.48, 0.06], scales: "rhomb", eye: 0.05 }, 0x6a7058, 0xe8e8d8, "swim", both(at("pena", 0.25, [0.3, 6]), at("bochas", 0.2, [0.3, 6]), at("luna", 0.25, [0.3, 6])), 0.25, 2, [0.5, 2.5], "Small, deep-bodied ray-finned fish 5-20 cm long, in shoals in the rivers and pools. (Inferred: small 'perleidiform' fishes - Pseudobeaconia, Mendocinichthys - are known from Triassic lakes of the Cuyo basin in Mendoza; none is described from Ischigualasto.)", { role: "school", cap: 60, surface: true }),
  S("Clam shrimps", CR, "tiny shrimps in two-valved shells", "swarm", { L: 0.3 }, 0x9a8a68, 0xc8bc98, "swim", both(at("pena", 0.4, [0.4, 6]), at("bochas", 0.3, [0.4, 6]), at("luna", 0.4, [0.4, 6])), 0.03, 1, [0.05, 0.4], "Clam shrimps (Euestheria and others): crustaceans a few millimetres long inside a two-valved shell, swarming near the bottom of ponds and quiet water; their eggs survive the pools drying out. (Inferred: seven genera are described from the Los Rastros Formation, directly below; at Ischigualasto they are reported only informally.)", { cap: 10, sizeNote: "each 3-10 mm" }),
  S("Freshwater mussels", BV, "mussels in the river bed", "mussel", { L: 0.07 }, 0x3e3628, 0x7a6a50, "burrow", both(at("pena", 0.3, [0.4, 6]), at("luna", 0.3, [0.4, 6]), at("bochas", 0.15, [0.4, 6])), 0, 0, 0, "Freshwater mussels half-buried in the sand of the river bed, filtering the water. (Inferred: 'Palaeomutela'-type mussels are reported from the Los Rastros Formation below; none is described from Ischigualasto.)", { cap: 30 }),
  S("Frenguelliphlebia-type dragonfly relative", IN, "a dragonfly relative over the water", "odonate", { L: 0.07, body: 0x4a5a3a }, 0x4a5a3a, 0xd8dcd0, "crawl", both(at("pena", 0.05, [-40, 0], { land: 1 }), at("bochas", 0.03, [-40, 0], { land: 1 }), at("luna", 0.06, [-40, 0], { land: 1 })), 0.5, 4, [0.4, 2.5], "A stem-group dragonfly relative (an odonatopteran), hawking for small insects over the water and the reed-beds, darting and hovering. (Inferred: Frenguelliphlebia is described from the Los Rastros Formation below; larger stem-dragonflies (Moltenophlebia) from South Africa's Molteno Formation, of this age.)", { role: "fly", sprint: 4, riverside: true, cap: 8, sizeNote: "wings ~10 cm across" }),
  S("Ground beetles (Ademosyne-type)", IN, "a small beetle", "beetle", { L: 0.015, body: 0x2a2a20 }, 0x2a2a20, 0x14140e, "crawl", both(at("pena", 2, [-40, 0], { land: 1 }), at("bochas", 1.5, [-40, 0], { land: 1 }), at("luna", 2, [-40, 0], { land: 1 })), 0.03, 0.5, 0, "Small beetles on the ground and in the litter. Beetles are among the commonest insects of the Triassic: Ademosyne and others are described from the Los Rastros Formation below. (Inferred: not described from Ischigualasto itself.)", { role: "walker", cap: 20, sizeNote: "about 1-2 cm" }),
  S("Cockroaches", IN, "a cockroach in the litter", "beetle", { L: 0.025, body: 0x5a3a20 }, 0x5a3a20, 0x2a1a10, "crawl", both(at("pena", 1.5, [-40, 0], { land: 1 }), at("bochas", 1.2, [-40, 0], { land: 1 }), at("luna", 1.5, [-40, 0], { land: 1 })), 0.05, 0.6, 0, "Cockroaches (roachoids) scuttling in the leaf litter - the commonest insects of the Triassic in Gondwana (in South Africa's Molteno Formation, of this age). Found in the Los Rastros Formation below. (Inferred: not described from Ischigualasto itself.)", { role: "walker", cap: 16, sizeNote: "about 2-3 cm" }),
  S("A haglid, katydid relative", IN, "the singer of the night", "arthropod", { L: 0.045, W: 0.012, segs: 6, head: 0.25, taper: 0.4, antennae: 0.8 }, 0x5a6a3a, 0x8a9a5a, "crawl", both(at("pena", 0.6, [-40, 0], { land: 1 }), at("bochas", 0.5, [-40, 0], { land: 1 }), at("luna", 0.7, [-40, 0], { land: 1 })), 0.02, 0.4, 0, "A haglid, a relative of crickets and katydids, among the plants. By rubbing a toothed file on one forewing against the other, males sang pure tones of 4-16 kHz at night - the songs you hear after dark (Xu et al. 2022, from Triassic wings). (Inferred: a haglid is described from the Los Rastros Formation below.)", { role: "walker", cap: 12, sizeNote: "about 4-5 cm" }),
];
FAUNA.forEach((s, k) => s.k = k * 7.3);
// the plants
// ---------- the plants and the things you come upon (Ischigualasto: Brea et al. 2008/2009; Spalletti et al.; the research notes) ----------
// Bodies not shared with the Devonian world: a cycad-like plant; a burrow; dung (coprolites); bones
BODY.cycad = o => { const H = o.H, r = seeded(1501 + (o.v ?? 0) * 47), P = [], Q = [], up = V3(0, 1, 0);
  P.push([new THREE.CylinderGeometry(H * 0.12, H * 0.16, H * 0.45, 9, 3), TM(0, H * 0.225, 0)]);
  for (let k = 0; k < 14; k++) { const a = k * 2.4 + r() * 0.3, el = 0.5 + r() * 0.6, d = V3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)), side = d.clone().cross(up).normalize();
    panel(Q, V3(0, H * 0.44, 0), d, side, H * (0.55 + 0.25 * r()), H * 0.22, 0.85 + r() * 0.3); }
  return { wood: mergeG(P), leaf: panelsGeo(Q), kind: "fern2" }; };
BODY.burrow = o => { const P = [[new THREE.SphereGeometry(1, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), TM(0, 0, 0, 0.9, 0.22, 0.7)], [new THREE.CylinderGeometry(0.17, 0.2, 0.04, 14), TM(0, 0.2, 0.42, 1, 1, 1, -0.5, 0, 0)]];
  for (let k = 0; k < 10; k++) { const a = k * 0.63, r = 0.7 + 0.4 * Math.sin(k * 3.1); P.push([SPH(4, 3), TM(Math.cos(a) * r, 0.03, Math.sin(a) * r * 0.8 + 0.3, 0.12, 0.05, 0.1)]); }
  return { wood: colourParts([[P.slice(0, 1).concat(P.slice(2)), 0x8a7a64], [P.slice(1, 2), 0x1a1612]]), painted: true }; };
BODY.dung = o => { const r = seeded(77), P = []; for (let k = 0; k < 4; k++) P.push([SPH(4, 3), TM((r() - 0.5) * 0.25, 0.025, (r() - 0.5) * 0.25, 0.04 + r() * 0.03, 0.025, 0.07 + r() * 0.04, 0, r() * 6, 0)]); return { wood: colourParts([[P, 0x4a3a2a]]), painted: true }; };
BODY.bones = o => { const L = o.L, r = seeded(911), B = [];
  for (let k = 0; k < 14; k++) { const z = L * (0.3 - k * 0.04); B.push([BOX(), TM((r() - 0.5) * 0.04, 0.03, z, 0.04, 0.035, 0.035, 0, (r() - 0.5) * 0.3, 0)]); for (const sd of [-1, 1]) B.push(between(V3(0, 0.035, z), V3(sd * L * 0.1, 0.01, z - L * 0.03), 0.009, 3)); }
  B.push([SPH(8, 6), TM(0, 0.06, L * 0.42, L * 0.1, L * 0.07, L * 0.09)]); for (let k = 0; k < 4; k++) B.push(between(V3((r() - 0.5) * L * 0.4, 0.02, (r() - 0.5) * L * 0.5), V3((r() - 0.5) * L * 0.4, 0.02, (r() - 0.5) * L * 0.5), 0.02, 4));
  return { wood: colourParts([[B, 0xd8cdb4]]), painted: true }; };
const FLORA = [
  { genus: "Rhexoxylon tree (the Dicroidium plant)", phylum: PT, hint: "a seed-fern tree with forked fronds", role: "canopy", plan: "dicro", o: { H: 10 }, col: 0x6a5a48, col2: 0x4e4234, habit: "sessile", variants: 3, size: [0.6, 1.2, 1.2], dens: 0.22, cap: 2500, biomes: { river: 1.4, humid: 1.2, plain: 0.25, desert: 0.04, upland: 0.1 }, at: { pena: 1, bochas: 0.6, luna: 1.3 },
    text: "A corystosperm, a 'seed fern': trunks of Rhexoxylon wood, fluted and buttressed, about 10 m tall and a metre across at the base, crowned with forked Dicroidium fronds (the wood and the leaves are found apart; that they are one plant is the usual view, not proven). The commonest kind of tree in the Triassic southern lands." },
  { genus: "Dicroidium shrubs", phylum: PT, hint: "seed-fern shrubs with forked fronds", plan: "dicro", o: { H: 3 }, col: 0x5a5040, col2: 0x4a4234, habit: "sessile", variants: 3, size: [0.5, 1.3, 1], dens: 0.5, cap: 1800, nearR: 140, biomes: { plain: 1, desert: 0.5, river: 0.7, humid: 0.6, upland: 0.4 }, at: { pena: 1, bochas: 1.1, luna: 1 },
    text: "Shrubby corystosperms with Dicroidium leaves: fronds that fork in two near the base, the hallmark of the plant that ruled the Triassic of Gondwana. Several kinds (Dicroidium, Johnstonia, Xylopteris, by their leaves) are found at Ischigualasto." },
  { genus: "Conifers", phylum: PT, hint: "a tall conifer", role: "canopy", plan: "conifer", o: { H: 24 }, col: 0x5e4e3e, col2: 0x4a3c30, habit: "sessile", variants: 3, size: [0.6, 1.1, 1.3], dens: 0.12, cap: 1500, biomes: { river: 1.2, humid: 1.4, plain: 0.1, upland: 0.4 }, at: { pena: 0.8, bochas: 0.4, luna: 1.5 },
    text: "Conifers, known here from their petrified wood (Protojuniperoxylon, Agathoxylon) and leafy shoots: tall straight trunks with whorled branches. How tall they grew here is not known from measured trunks; 25-30 m is likely as an upper limit (a 40 m figure sometimes quoted has no source)." },
  { genus: "Conifers, young", phylum: PT, hint: "a young conifer", plan: "conifer", o: { H: 6, young: true }, col: 0x5e4e3e, col2: 0x4a3c30, habit: "sessile", variants: 2, dens: 0.1, cap: 1200, biomes: { river: 1, humid: 1.2, plain: 0.1 }, at: { pena: 0.8, bochas: 0.4, luna: 1.3 },
    text: "A young conifer." },
  { genus: "Neocalamites horsetails", phylum: PT, hint: "jointed stems in reed-beds", band: [-0.4, 999], role: "wet", plan: "sphenopsid", o: { H: 3 }, col: 0x5a6a3a, col2: 0x4a4a30, habit: "sessile", variants: 2, dens: 0.7, cap: 1600, nearR: 90, wet: true, biomes: { humid: 1.4, river: 1.3, plain: 0.15 }, at: { pena: 1.2, bochas: 0.6, luna: 1.5 },
    text: "Giant horsetails: jointed, ribbed stems with whorls of narrow leaves, in dense reed-beds in the marshes and along the water. Relatives of today's horsetails, but taller." },
  { genus: "Ferns (Cladophlebis)", phylum: PT, hint: "ferns of the ground layer", plan: "fern2", o: { H: 0.9 }, col: 0x4e6230, col2: 0x3e4e26, habit: "sessile", variants: 2, dens: 1.4, cap: 3000, biomes: { humid: 1.3, river: 1, plain: 0.5, desert: 0.1, upland: 0.3 }, at: { pena: 1.1, bochas: 0.7, luna: 1.3 },
    text: "Ground ferns (Cladophlebis-type fronds), the low cover where it was damp: there was no grass anywhere, and no flowers." },
  { genus: "Cycad-like plants", phylum: PT, hint: "a stout stem with a crown of stiff fronds", plan: "cycad", o: { H: 1.6 }, col: 0x6a5a44, col2: 0x4e4234, habit: "sessile", variants: 2, dens: 0.18, cap: 1500, biomes: { plain: 0.8, desert: 0.5, upland: 0.6, river: 0.3 }, at: { pena: 0.8, bochas: 1, luna: 0.6 },
    text: "Cycads and their look-alikes: a small cycad stem (Michelilloa, about 10 cm across) and leaves of Pterophyllum and Taeniopteris are found here. How big the plants grew is not known; they are shown as low, stout cycads." },
  { genus: "Ginkgophytes", phylum: PT, hint: "a small tree with fan-shaped leaves", plan: "ginkgo", o: { H: 7 }, col: 0x6a5a48, col2: 0x4e4234, habit: "sessile", variants: 2, dens: 0.04, cap: 400, biomes: { river: 1, humid: 0.8, plain: 0.2 }, at: { pena: 1, bochas: 0.6, luna: 1 },
    text: "Relatives of the ginkgo (Ginkgoites leaves are found here): small trees with fan-shaped, divided leaves. Their habit here is uncertain." },
  { genus: "Mosses and liverworts", phylum: PT, yOff: 0.01, band: [-0.2, 999], hint: "green cushions on damp ground", role: "wet", plan: "moss", o: { H: 0.15 }, col: 0x4a6430, col2: 0x34481f, habit: "sessile", dens: 1.2, cap: 3000, wet: true, biomes: { humid: 1.2, river: 1 }, at: { pena: 1, bochas: 0.5, luna: 1.2 },
    text: "Mosses and liverworts on damp ground and rotting wood (not reported from Ischigualasto itself; they are everywhere in the Triassic)." },
  { genus: "Fallen log", phylum: PT, hint: "a fallen trunk", role: "canopy", plan: "log", o: { L: 9 }, col: 0x5a4430, col2: 0x4a3828, habit: "sessile", dens: 0.08, cap: 900, biomes: { humid: 1, river: 1 }, at: { pena: 1, bochas: 0.6, luna: 1.4 },
    text: "A fallen trunk. Petrified logs are the most striking fossils in the park today; some show tunnels bored by beetle larvae, and the threads of wood-rotting fungi (Ischigualasto wood studies)." },
  { genus: "A log jam", phylum: FD, hint: "trunks piled up by a flood", find: true, near: 10, plan: "logjam", variants: 3, o: { L: 10 }, col: 0x3c3226, habit: "sessile", size: [0.8, 1.2, 1], yOff: -0.25, dens: 0.1, cap: 120, riverEdge: true, biomes: { river: 1, humid: 1, plain: 1 }, at: { pena: 1, bochas: 0.6, luna: 1.3 },
    text: "Trunks the river dropped where its current slackened, after a monsoon flood. Toppled trunks lie in the flood sandstones of the Valle de la Luna Member; fossil wood here shows beetle borings and fungal rot." },
  { genus: "A burrow", phylum: FD, hint: "a burrow in the bank", find: true, near: 6, plan: "burrow", o: { L: 1 }, col: 0x8a7a64, habit: "sessile", yOff: -0.05, dens: 0.02, cap: 60, nearR: 60, biomes: { plain: 1, desert: 1, river: 0.6 }, at: { pena: 0.6, bochas: 1.2, luna: 0.6 },
    text: "The mouth of a burrow, the spoil heaped in front. Large tetrapod burrows are found in the Cancha de Bochas Member - one with several young Hyperodapedon inside - most likely dug by cynodonts or rhynchosaurs to shelter from heat and drought." },
  { genus: "Dung", phylum: FD, hint: "a predator's droppings", find: true, near: 4, plan: "dung", o: { L: 0.3 }, col: 0x4a3a2a, habit: "sessile", dens: 0.03, cap: 60, nearR: 35, biomes: { plain: 1, desert: 1, river: 0.8, humid: 0.6 }, at: { pena: 1, bochas: 1, luna: 0.6 },
    text: "Droppings. Fossil dung (coprolites) is found at Ischigualasto; some, from big carnivores, are packed with crushed bone." },
  { genus: "Bones of a rhynchosaur", phylum: FD, hint: "the remains of a kill", find: true, near: 6, plan: "bones", o: { L: 1.3 }, col: 0xd8cdb4, habit: "sessile", dens: 0.008, cap: 30, nearR: 60, biomes: { plain: 1, desert: 1, river: 0.8 }, at: { pena: 1, bochas: 1.2 },
    text: "The scattered bones of a Hyperodapedon, picked clean. More than half the fossils at Ischigualasto are rhynchosaurs; bones like these, buried by the next flood, became them." },
  { genus: "A charred stump", phylum: FD, hint: "a stump burnt by a wildfire", find: true, near: 8, plan: "snag", o: { H: 5 }, col: 0x1c1814, habit: "sessile", size: [0.5, 1.1, 1], yOff: 0, dens: 0.003, cap: 40, biomes: { plain: 1, desert: 1, river: 0.5 }, at: { pena: 1, bochas: 1.3, luna: 0.6 },
    text: "A stump blackened by a wildfire, lit by lightning in the dry season. Charcoal, washed into the channel bars with petrified trunks and leaf cuticles, records fires at Ischigualasto (Colombi and Parrish 2008); how often they burned is not known." },
  { genus: "A dead tree, still standing", phylum: FD, hint: "a dead, broken tree", find: true, near: 10, plan: "snag", o: { H: 12 }, col: 0x7a6e60, habit: "sessile", size: [0.6, 1.2, 1], yOff: 0, dens: 0.004, cap: 80, biomes: { humid: 1, river: 1 }, at: { pena: 1, bochas: 0.6, luna: 1.3 },
    text: "A dead tree, still standing. In the upper Valle de la Luna Member, stumps are preserved upright where they grew, in abandoned river channels." },
];
function findStart() {   // on the plain, on a river's levee, facing the river
  for (let r = 0; r < 20000; r += 60) { const n = Math.max(1, Math.round(r / 60 * 6)); for (let q = 0; q < n; q++) { const a = q / n * 6.283, x = r * Math.cos(a), z = r * Math.sin(a);
      if (landMask(x, z) > 0.09) continue; const w = washW(x, z); if (w < RIVER_W * 2.2 || w > RIVER_W * 3) continue;
      const e = 3, gx = washW(x + e, z) - washW(x - e, z), gz = washW(x, z + e) - washW(x, z - e); return { x, z, yaw: Math.atan2(gx, gz) }; } }
  return { x: 0, z: 0, yaw: -Math.PI / 2 }; }
let START = { x: 0, z: 0, yaw: 0 };

// ---------- the places: three moments in the Ischigualasto Formation (Martinez et al. 2011, 2012; Currie et al. 2009; the research notes) ----------
let DENS_X = 2;
const BIOMES0 = JSON.parse(JSON.stringify(BIOMES));
const RIVZ = { shoal: ["River shallows", "Shallow, silty river water over sand and gravel."], delta: ["River channel", "The deeper water of the channel."], deep: ["Deep pool", "A deep pool in the river."] };
const SITES = {
  bochas: { name: "Cancha de Bochas plain, Ischigualasto", where: "Ischigualasto, San Juan, Argentina · then a rift valley in the south-west of Pangaea, ~45°S", age: "Carnian, ~229.5 Ma (the Hyperodapedon-Exaeretodon-Herrerasaurus beds)",
    g: { gravel: [0.47, 0.44, 0.39], bedrock: [0.52, 0.48, 0.44], soil: [0.50, 0.43, 0.37], dryLand: [0.62, 0.46, 0.37], sandLand: [0.54, 0.48, 0.41], wetMud: [0.36, 0.36, 0.32], wetSand: [0.56, 0.52, 0.44], stony: 0.25, outcrop: 0.6, calcrete: 0.8,
      // red and green mottled, limy floodplain soils (calcretes): a seasonal, semi-arid plain (Currie et al. 2009)
      rocks: [[0.55, 0.52, 0.48], [0.40, 0.38, 0.36], [0.62, 0.52, 0.44], [0.78, 0.75, 0.68]], ox: 0, oz: 0, wetBias: -0.1, carbonate: false, deep: 1, mud: [0.40, 0.38, 0.33], sand: [0.62, 0.56, 0.46], stroma: false, reef: false },
    swell: 0, shallow: [0.2, 0.2, 0.12], deep: [0.1, 0.12, 0.09], water: [0.22, 0.24, 0.16], murk: 0.15, seaT: 20, traces: 0, tubes: 0, sky: [[0.33, 0.52, 0.84], [0.84, 0.83, 0.78]], zones: RIVZ,
    arrival: "You arrive on a river's levee in the Ischigualasto valley, about 229 million years ago. Around you is a seasonal plain of grey-green and red clay, cracked where it has dried, with Dicroidium shrubs, ferns and stands of trees along the water - no grass, no flowers. The commonest animal is the beaked rhynchosaur Hyperodapedon, in herds; with it the plant-eating cynodont Exaeretodon, the tusked Ischigualastia and the armoured Aetosauroides. Among the hunters are the giant crocodile relative Saurosuchus and Herrerasaurus, one of the first dinosaurs - dinosaurs are still rare here. Look, and listen: no bird has ever sung." },
  pena: { name: "La Peña rivers, Ischigualasto", where: "the base of the Ischigualasto Formation, San Juan, Argentina · then ~45°S", age: "Carnian, ~230.2 Ma (the oldest beds; a little older)",
    g: { gravel: [0.47, 0.46, 0.41], bedrock: [0.52, 0.48, 0.44], soil: [0.45, 0.46, 0.40], dryLand: [0.56, 0.50, 0.42], sandLand: [0.50, 0.49, 0.43], wetMud: [0.34, 0.35, 0.31], wetSand: [0.56, 0.54, 0.46], stony: 0.4, outcrop: 0.6, calcrete: 0.2,
      // grey-green floodplain clays among sandy, braided river channels; subhumid (Currie et al. 2009)
      rocks: [[0.55, 0.53, 0.50], [0.38, 0.37, 0.36], [0.62, 0.58, 0.52]], ox: 160, oz: -90, wetBias: 0.1, carbonate: false, deep: 1, mud: [0.40, 0.38, 0.33], sand: [0.62, 0.58, 0.48], stroma: false, reef: false },
    swell: 0, shallow: [0.2, 0.2, 0.12], deep: [0.1, 0.12, 0.09], water: [0.22, 0.24, 0.16], murk: 0.15, seaT: 20, traces: 0, tubes: 0, sky: [[0.33, 0.52, 0.84], [0.82, 0.84, 0.82]], zones: RIVZ,
    arrival: "You arrive at the base of the Ischigualasto Formation, about 230 million years ago: sandy rivers, wetter than later, and more of the fossils than anywhere above - more than half of them in the lowest hundred metres. The same animals as the plain above: herds of Hyperodapedon, Exaeretodon, Herrerasaurus, the first dinosaurs; and in the rivers, crocodile-like proterochampsids and big amphibians." },
  luna: { name: "Valle de la Luna marshes, Ischigualasto", where: "the upper Ischigualasto Formation, San Juan, Argentina · then ~45°S", age: "Carnian, ~228.5 Ma (the Exaeretodon beds; a little younger)",
    g: { gravel: [0.46, 0.45, 0.41], bedrock: [0.50, 0.48, 0.45], soil: [0.42, 0.43, 0.39], dryLand: [0.52, 0.50, 0.44], sandLand: [0.47, 0.47, 0.42], wetMud: [0.30, 0.31, 0.28], wetSand: [0.52, 0.52, 0.46], stony: 0.2, outcrop: 0.5, calcrete: 0,
      // grey muds of a wetter time: marshes, backswamps and big trees (Colombi & Parrish 2008; Currie et al. 2009)
      rocks: [[0.52, 0.52, 0.50], [0.36, 0.36, 0.35]], ox: -140, oz: 120, wetBias: 0.25, carbonate: false, deep: 1, mud: [0.38, 0.38, 0.34], sand: [0.6, 0.58, 0.5], stroma: false, reef: false },
    swell: 0, shallow: [0.2, 0.2, 0.12], deep: [0.1, 0.12, 0.09], water: [0.2, 0.23, 0.16], murk: 0.16, seaT: 20, traces: 0, tubes: 0, sky: [[0.33, 0.52, 0.84], [0.80, 0.83, 0.84]], zones: RIVZ,
    arrival: "You arrive in the upper Ischigualasto valley, about 228 million years ago, in a wetter time: marshes, reed-beds of giant horsetails, and stands of big trees whose trunks will one day be the fossil forest. The rhynchosaurs and the early dinosaurs are gone from these beds; nine in ten of the fossils here are the cynodont Exaeretodon. With it: Saurosuchus, Aetosauroides, proterochampsids and the big amphibian Promastodonsaurus in the water." } };
let SITE_KEY = "bochas", SITE = SITES.bochas;
let applySite = function (key) { SITE_KEY = key; SITE = SITES[key]; SG.rocky = 0; SG.calcrete = 0; Object.assign(SG, SITE.g);
  ENV.siteLabel = SITE.name; ENV.seaT = SITE.seaT; ENV.murk = SITE.murk; ENV.skyUp = new THREE.Color(...SITE.sky[0]); ENV.skyHor = new THREE.Color(...SITE.sky[1]);
  for (const k in BIOMES0) BIOMES[k] = BIOMES0[k].slice(); Object.assign(BIOMES, SITE.zones || {}); ENV.deepNote = SITE.deepNote || "Deeper, darker water."; ENV.arrival = SITE.arrival; };
applySite("bochas"); START = findStart();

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
const BARKM = { conifer: barkMat("furrow", 0.04, 0.3, 1.4, 0), dicro: barkMat("furrow", 0.03, 0.15, 1.1, 0), ginkgo: barkMat("rib", 0.02, 0.4, 0.6, 0), archaeopteris: barkMat("furrow", 0.05, 0.4, 1, 0), lycopsid: barkMat("cushion", 0.0065, 0.0055, 1, 0), cladoxylopsid: barkMat("rib", 0.03, 0.5, 0.8, 0), sphenopsid: barkMat("rib", 0.02, 0.5, 0.7, 0) };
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
    // (each kind is drawn only as far off as it can be seen: small plants near you; nearR for some)
    FLIFE.forEach((F, k) => { const fl = F.fl; if ((fl.o.H ?? 3) < 2 && dc > NEAR) return; if (fl.nearR && dc > fl.nearR) return; const w = (fl.biomes[b] ?? 0) * (fl.at?.[SITE_KEY] ?? (fl.at ? 0 : 1)); if (!w) return;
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
for (const sp of FAUNA) { const fish = sp.plan === "fish3", tetra = sp.plan === "tetra", geo = tetra ? paintTetra(tetraBody(sp.o), sp) : fish ? paintFish(BODY.fish3(sp.o), sp) : paint(BODY[sp.plan](sp.o), sp);
  if (fish && sp.habit === "crawl") restOnBottom(geo);
  const mat = tetra ? tetraMaterial(sp, geo.userData) : fish ? fishMaterial(sp) : sp.glass ? new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.4, roughness: 0.1, depthWrite: false })
    : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: sp.shimmer ? 0.25 : 0.7, metalness: sp.shimmer ? 0.55 : 0.0 }), cap = sp.cap ?? 40, im = new THREE.InstancedMesh(geo, mat, sp.capBig ?? cap);   // room for a gathering
  im.count = 0; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im); const L = { sp, im, cap, act: [] };
  // a walker: a plainer copy for far off, and where each one is in its stride (phase, stride size, head down), per animal
  if (tetra) { const gf = paintTetra(tetraBody({ ...sp.o, lod: 1 }), sp); L.far = new THREE.InstancedMesh(gf, mat, sp.capBig ?? cap); L.far.count = 0; L.far.frustumCulled = false; L.far.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(L.far);
    for (const m of [im, L.far]) { const at = new THREE.InstancedBufferAttribute(new Float32Array((sp.capBig ?? cap) * 3), 3); at.setUsage(THREE.DynamicDrawUsage); m.geometry.setAttribute("anim", at); }
    L.ud = geo.userData; L.farAt = sp.farAt ?? Math.max(15, sp.o.L * 8);
    // built from its reconstruction, where there is a clean side view (TPIC): once the picture has loaded, the proportion-built body is replaced
    const tp = TPIC[sp.genus]; if (tp && typeof PIC_DATA !== "undefined" && PIC_DATA["side:" + sp.genus]) { const img = new Image();
      img.onload = () => { try { const r = tetraFromPicture(sp, tp, img); for (const [m, g] of [[im, r.near], [L.far, r.far]]) { g.setAttribute("anim", m.geometry.attributes.anim); m.geometry = g; m.material = r.mat; } L.ud = r.near.userData; L.fromPicture = true; } catch (e) { console.error(e); } };
      img.src = PIC_DATA["side:" + sp.genus]; } }
  // past a few metres a fish is drawn plainer - fewer facets, no teeth - so a sea full of them costs a fraction as much
  if (fish) { const gf = paintFish(BODY.fish3({ ...sp.o, lod: 1 }), sp); if (sp.habit === "crawl") restOnBottom(gf);
    L.far = new THREE.InstancedMesh(gf, mat, sp.capBig ?? cap); L.far.count = 0; L.far.frustumCulled = false; L.far.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(L.far);
    const pf = PICFISH[sp.genus]; if (pf && typeof PIC_DATA !== "undefined" && PIC_DATA[pf.pic]) { const img = new Image();
      img.onload = () => { try { const r = fishFromPicture(sp, pf, img); L.im.geometry = r.near; L.im.material = r.mat; L.far.geometry = r.far; L.far.material = r.mat; L.fromPicture = true; } catch (e) { console.error(e); } };
      img.src = PIC_DATA[pf.pic]; } }
  if (sp.plan === "ctenophore") { L.comb = new THREE.InstancedMesh(BODY.combs(sp.o), new THREE.MeshBasicMaterial({ color: 0x88ffee, transparent: true, opacity: 0.8, toneMapped: false }), cap); L.comb.count = 0; L.comb.frustumCulled = false; scene.add(L.comb); }
  LIFE.push(L); }
function cellAnimals(ci, cj) { const r = seeded(ci * 92821 + cj * 68917 + 3), out = [], x0 = ci * LCELL, z0 = cj * LCELL;
  const hc = baseH(x0 + LCELL / 2, z0 + LCELL / 2), d = Math.max(-hc, freshLevel(x0 + LCELL / 2, z0 + LCELL / 2) - hc), onLand = d < 0.3;   // water animals in the water (sea, river, pond, pool); land animals on land
  const reef = SG.reef ? reefAt(x0 + LCELL / 2, z0 + LCELL / 2) : 0;
  for (const L of LIFE) { const sp = L.sp, at = sp.at?.[SITE_KEY]; if (!at || !!at.land !== onLand || (sp.maxH !== undefined && hc > sp.maxH)) continue;   // (some live only low on the shore)
    const [d0, d1] = at.depth ?? sp.depth; if (!onLand && (d < d0 || d > d1)) continue;   // each kind at its own depths (this check had been swallowed by the comment before it)
    // now and then a place where one kind gathers in numbers (a crowd of Bothriolepis, a nursery of young acanthodians): rare, so you stumble on them
    const gather = sp.agg && seeded(ci * 4409 + cj * 9601 + Math.round(sp.k * 10))() < 0.03;
    const lam = at.dens * DENS_X * LCELL * LCELL / 100 * (0.5 + fbm(x0 / 90 + sp.k, z0 / 90, 2)) * (at.reef === 1 ? reef : at.reef === -1 ? 1 - reef : 1) * (gather ? sp.agg : 1);   // patchy; reef builders only on the reefs
    if (sp.riverside && washW(x0 + LCELL / 2, z0 + LCELL / 2) > RIVER_W * 3.5) continue;   // (river hunters keep near the water)
    if (roleOf(sp) === "herd") {   // herds: decided for each 64 m block by its corner cell, each herd a few to a dozen or more together, in one place
      if (ci % 4 || cj % 4) continue; const rh = seeded(ci * 31337 + cj * 7919 + Math.round(sp.k * 10)), lamH = lam * 16 / (sp.group ?? 8); let nh = Math.floor(lamH) + (rh() < lamH % 1 ? 1 : 0);
      while (nh-- > 0) { const hx = x0 + rh() * LCELL * 4, hz = z0 + rh() * LCELL * 4, size = Math.max(2, Math.round((sp.group ?? 8) * (0.4 + 1.2 * rh())));
        for (let q = 0; q < size; q++) { const a2 = rh() * 6.283, rr = Math.sqrt(rh()) * (2 + Math.sqrt(size) * 2); out.push({ L, x: hx + Math.cos(a2) * rr, z: hz + Math.sin(a2) * rr, s: q < size * 0.25 ? 0.55 + rh() * 0.25 : 0.8 + rh() * 0.35, ph: rh() * 100, h: rh() * 6.28, lift: rh(), g: false }); } }
      continue; }
    let n = Math.floor(lam) + (r() < lam % 1 ? 1 : 0);
    // the schooling kinds come in shoals: a centre or two in the cell, each fish placed close round one (they were scattered evenly, alone)
    const sch = roleOf(sp) === "school", cs = sch ? Array.from({ length: 1 + Math.floor(n / 40) }, () => [x0 + 3 + r() * (LCELL - 6), z0 + 3 + r() * (LCELL - 6)]) : null;
    while (n-- > 0) { let x = x0 + r() * LCELL, z = z0 + r() * LCELL; if (sch) { const c = cs[Math.floor(r() * cs.length)], a2 = r() * 6.283, rr = Math.sqrt(r()) * 0.5; x = c[0] + Math.cos(a2) * rr; z = c[1] + Math.sin(a2) * rr; }
      out.push({ L, x, z, s: gather && sp.juv ? 0.3 + r() * 0.3 : 0.75 + r() * 0.5, ph: r() * 100, h: r() * 6.28, lift: sch ? 0.5 : r(), g: gather }); } }
  return out; }
const CELLS = new Map(); let lifeAt = null, ACTIVE = [];
// (on open land you see far: the big animals are drawn out to LRB; the small ones, and anything in water, within LR)
const LRB = IS_HEADSET ? 110 : 150, farSeen = sp => sp.plan === "tetra" && (sp.o.L ?? 0) >= 0.8;
function refreshLife() { const ci = Math.floor(P_.x / LCELL), cj = Math.floor(P_.z / LCELL), n = Math.ceil(LRB / LCELL), keep = new Set(); ACTIVE = [];
  for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) { const k = i + "," + j; keep.add(k); if (!CELLS.has(k)) CELLS.set(k, cellAnimals(i, j)); }
  for (const k of CELLS.keys()) if (!keep.has(k)) CELLS.delete(k);
  for (const L of LIFE) L.act = [];
  const all = []; for (const k of keep) for (const a of CELLS.get(k)) { a.d = Math.hypot(a.x - P_.x, a.z - P_.z); if (a.d < (farSeen(a.L.sp) ? LRB : LR) && (a.L.sp.at[SITE_KEY].land || (a.floor ?? baseH(a.x, a.z)) < Math.max(SEA, a.fresh ?? (a.fresh = freshLevel(a.x, a.z))) - clampN((a.L.sp.o.L ?? 0.3) * 0.5, 0.08, 0.3))) all.push(a); }   // none stranded by a low tide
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
const LITTER_M = new THREE.MeshStandardMaterial({ map: TEX_DICRO, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 1 });
// shed branches are dead: keep the leaves' pattern and shading but not their green, and take the colour from each piece (browns, a few still olive)
LITTER_M.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\n diffuseColor.rgb = vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)) * 2.2);"); };
const LITTER = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 2).translate(0, 1, 0).rotateX(-Math.PI / 2), LITTER_M, 1800);
const UP_ = V3(0, 1, 0), _ql = new THREE.Quaternion(); LITTER.setColorAt(0, new THREE.Color(0x6a5030)); LITTER.count = 0; LITTER.frustumCulled = false; scene.add(LITTER); let litterAt = null;   // (the colour per piece must exist before the first draw, or it is ignored)
function refreshLitter() { const C = 4, ci = Math.floor(P_.x / C), cj = Math.floor(P_.z / C), n = 9, c = new THREE.Color(); let k = 0;
  const w = FLORA[0].at?.[SITE_KEY] ?? 0;   // as much litter as there are Dicroidium trees here
  for (let i = ci - n; i <= ci + n && k < 1800; i++) for (let j = cj - n; j <= cj + n && k < 1800; j++) { const x0 = i * C, z0 = j * C, b = biomeAt(x0 + 2, z0 + 2), f = (FLORA[0].biomes[b] ?? 0) * w; if (f < 0.3) continue;
    const r = seeded(i * 3917 + j * 7121 + 41), m = Math.min(6, 2.2 * f + r());
    for (let q = 0; q < m && k < 1800; q++) { const x = x0 + r() * C, z = z0 + r() * C, h = baseH(x, z); if (h < waterLevel(x, z) + 0.2) continue; const s = 0.14 + r() * 0.22;   // (shed Dicroidium fronds, 30-80 cm)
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
function refreshDecals() { return;   // (now drawn in the ground: see decoAt)
 const C = 3, ci = Math.floor(P_.x / C), cj = Math.floor(P_.z / C), n = 10; let kr = 0, kc = 0;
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
  else { const [h0, h1] = sp.alt ?? [0.3, 2]; y = floor + h0 + (h1 - h0) * a.lift + 0.15 * Math.sin(t * 0.7 + a.ph); y = Math.min(y, SEA - 0.4);
    if (sp.air) { const p = (t * 0.015 + a.ph * 0.37) % 1; if (p < 0.08) y = lerpN(y, SEA - 0.06, Math.sin(p / 0.08 * Math.PI)); } }   // a lungfish rising to gulp air
  out.set(x, y, z); return h; }
// ---------- behaviour: the animals near you live, rather than trace fixed loops ----------
// Each animal near you keeps its own position and velocity and acts by its kind - from what the fossils and their living analogues
// suggest, not from anything observed: the small acanthodians school (Miguasha preserves them in hundreds, of every size); the big
// lobe-finned fishes lie in wait and lunge, like pike or gars (their pike-like build, set-back fins and fangs); the active hunters
// patrol; the armoured bottom-dwellers (antiarchs, osteostracans) and the lungfish rest on the bottom, feed, shuffle on, and bolt a
// metre when disturbed; lungfish now and then rise to gulp air; sea scorpions and land arthropods walk and pause. All of them keep
// their distance from you, the small ones most. Predators catch something now and then; most strikes miss.
const ROLE_OF = { "Triazeugacanthus affinis": "school", "Diplacanthus": "school", "Homalacanthus concinnus": "school", "Mimipiscis toombsi": "school", "Moythomasia durgaringa": "school", "Conodont animal": "school",
  "Eusthenopteron foordi": "ambush", "Elpistostege watsoni": "ambush", "Quebecius quebecensis": "ambush", "Holoptychius jarviki": "ambush", "Holoptychius bergmanni": "ambush", "Tiktaalik roseae": "ambush", "Laccognathus embryi": "ambush",
  "Laccognathus panderi": "ambush", "Panderichthys rhombolepis": "ambush", "Elginerpeton pancheni": "ambush", "Onychodus jandemarrai": "ambush", "Gogonasus andrewsae": "ambush", "Qikiqtania wakei": "ambush",
  "Cheirolepis canadensis": "cruiser", "Plourdosteus canadensis": "cruiser", "Eastmanosteus calliaspis": "cruiser", "Mcnamaraspis kaprios": "cruiser", "Gogoselachus lingyuani": "cruiser", "Rolfosteus canningensis": "cruiser",
  "Scaumenacia curta": "bottom", "Fleurantia denticulata": "bottom", "Griphognathus whitei": "bottom", "Chirodipterus australis": "bottom", "Holonema westolli": "bottom", "Materpiscis attenboroughi": "bottom" };
const roleOf = sp => sp._role ?? (sp._role = sp.role ? sp.role : sp.habit === "sessile" || sp.habit === "burrow" || sp.habit === "drift" ? null : ROLE_OF[sp.genus] ?? (sp.habit === "crawl" ? (sp.plan === "fish3" ? "bottom" : "walker") : sp.habit === "hunt" ? "cruiser" : "swim"));
const SIMG = new Map(), simKey = (x, z) => Math.floor(x / 2) * 100003 + Math.floor(z / 2);
const SIMG2 = new Map(), simKey2 = (x, z) => Math.floor(x / 8) * 100003 + Math.floor(z / 8); let PREDS = [];
function simStep(t, dt, cam) { dt = Math.min(dt, 0.1); SIMG.clear(); SIMG2.clear(); PREDS = [];
  for (const a of ACTIVE) { const sp = a.L.sp, role = roleOf(sp); if (!role) continue;
    if (!a.sv) { const p = V3(0, 0, 0), h = animalPos(a, t, p); a.sv = { x: p.x, y: p.y, z: p.z, vx: Math.sin(h) * 0.01, vy: 0, vz: Math.cos(h) * 0.01, h, st: "go", tt: t + Math.random() * 4, fl: null, fx: 1e9, fz: 1e9 }; }
    if (a.dead && t - a.dead > 120) { a.dead = 0; a.sv = null; continue; }   // (after a while another takes its place)
    const k = simKey(a.sv.x, a.sv.z); let b = SIMG.get(k); if (!b) SIMG.set(k, b = []); b.push(a);  const k2 = simKey2(a.sv.x, a.sv.z); let b2 = SIMG2.get(k2); if (!b2) SIMG2.set(k2, b2 = []); b2.push(a); if (role === "stalk" || role === "lurk") PREDS.push(a); }
  const near8 = (x, z, f) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const b = SIMG2.get((Math.floor(x / 8) + i) * 100003 + Math.floor(z / 8) + j); if (b) for (const o of b) f(o); } };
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
    const cx = s.x - cam.x, cy = s.y - cam.y, cz = s.z - cam.z, cd = Math.hypot(cx, cy, cz), FD = sp.plan === "tetra" ? (role === "stalk" ? 2 : clampN(2 + Ls * 2.5, 3, 9)) : land ? 0.5 : clampN(2.2 - Ls * 0.8, 0.7, 2.2);   // (big land animals keep further off; predators hardly at all)
    if (cd < FD && s.st !== "flee" && (land || cam.y < Wl + 1.2 || cd < FD * 0.6)) { s.st = "flee"; s.tt = t + 0.6 + Math.random() * 0.8; s.ax = cx / cd; s.az = cz / cd; if (sp.alarm && t - (a.lastAl ?? -99) > 4) { a.lastAl = t; SOUND.call(sp.alarm, s.x, s.y + Ls * 0.1, s.z, Ls / 2); } }
    if (s.st === "flee" && t < (s.react ?? 0)) { dx = s.vx; dz = s.vz; spd = Math.hypot(s.vx, s.vz); }   // (a moment before it reacts)
    else if (s.st === "flee") { dx = s.ax; dz = s.az; spd = sp.plan === "tetra" ? (sp.sprint ?? 3) : role === "bottom" || role === "walker" ? clampN(3 * Ls, 0.08, 0.8) : clampN(10 * Ls, 0.25, 2.5); agil = sp.plan === "tetra" ? 4 : 8; if (t > s.tt) { s.st = role === "bottom" || role === "walker" ? "rest" : "go"; s.tt = t + 2 + Math.random() * 6; } }
    else if (role === "herd" || role === "browse" || role === "scurry") {
      // a predator close? run (herds all together, each away from it)
      if (role !== "scurry" || true) for (const pr of PREDS) { if (pr.dead || !pr.sv || pr.L === a.L) continue; const pl = (pr.L.sp.o.L ?? 1) * pr.s; if (pl < Ls * 0.5) continue; const ox = s.x - pr.sv.x, oz = s.z - pr.sv.z, d = Math.hypot(ox, oz);
        if (d < (pr.sv.st === "chase" ? 18 : 9) * (role === "herd" ? 1.3 : 1)) { s.st = "flee"; s.tt = t + 2 + Math.random() * 3; s.ax = ox / d; s.az = oz / d; s.react = t + 0.15; if (sp.alarm && t - (a.lastAl ?? -99) > 4) { a.lastAl = t; SOUND.call(sp.alarm, s.x, s.y + Ls * 0.1, s.z, Ls / 2); } break; } }
      if (s.st === "graze") { spd = 0; dx = Math.sin(t * 0.1 + a.ph); dz = Math.cos(t * 0.1 + a.ph); agil = 1; s.hdT = 1; if (t > s.tt) { s.st = "go"; s.tt = t + (role === "scurry" ? 0.6 + Math.random() * 1.5 : 2 + Math.random() * 5); s.hdT = 0; } }
      else { const w = t * 0.07 + a.ph; dx = Math.sin(w) + hx / R * (hd > R ? 2 : 0.3); dz = Math.cos(w * 1.1) + hz / R * (hd > R ? 2 : 0.3); spd = role === "scurry" ? cruise * 3 : cruise; agil = role === "scurry" ? 6 : 1.5; s.hdT = 0;
        if (role === "herd") { let n = 0, mx = 0, mz = 0, ax = 0, az = 0, sx = 0, sz = 0; near8(s.x, s.z, o => { if (o === a || o.L !== a.L || !o.sv || o.dead) return; const ox = o.sv.x - s.x, oz = o.sv.z - s.z, d = Math.hypot(ox, oz); if (d > 14) return; n++; mx += ox; mz += oz; ax += o.sv.vx; az += o.sv.vz; if (d < Ls * 1.2) { sx -= ox / (d + 1e-3); sz -= oz / (d + 1e-3); } });
          if (n) { dx += mx / n * 0.15 + ax / n * 3 + sx * 0.5; dz += mz / n * 0.15 + az / n * 3 + sz * 0.5; } }
        if (t > s.tt) { s.st = "graze"; s.tt = t + (role === "scurry" ? 0.8 + Math.random() * 4 : 5 + Math.random() * 18); } } }
    else if (role === "stalk") {   // patrol; pick something its size or smaller, creep up, then sprint at it; most chases fail; after a kill, stay and feed
      if (s.st === "feed") { spd = 0; s.hdT = 1; dx = 1; dz = 0; if (t > s.tt) { s.st = "go"; s.hdT = 0; s.tt = t + 5; } }
      else if (s.st === "stalk" || s.st === "chase") { const p = s.prey; if (!p || p.dead || !p.sv || t > s.give) { s.st = "rest"; s.tt = t + 20 + Math.random() * 40; s.prey = null; }
        else { const px = p.sv.x - s.x, pz = p.sv.z - s.z, pd = Math.hypot(px, pz); dx = px; dz = pz; s.hdT = 0;
          if (s.st === "stalk") { spd = cruise * 0.5; agil = 2; if (pd < 8 + Ls * 2) { s.st = "chase"; s.give = t + 4 + Math.random() * 4; } }
          else { spd = sp.sprint ?? 4; agil = 5; if (pd < Ls * 0.45 + 0.3) { const got = Math.random() < 0.35; if (got) { p.dead = t; s.st = "feed"; s.tt = t + 60 + Math.random() * 120; } else { s.st = "rest"; s.tt = t + 15 + Math.random() * 30; } s.prey = null; } } } }
      else if (s.st === "rest") { spd = 0; dx = 1; dz = 0; if (t > s.tt) { s.st = "go"; s.tt = t + 3; } }
      else { const w = t * 0.05 + a.ph; dx = Math.sin(w) + hx / R * (hd > R ? 2 : 0.3); dz = Math.cos(w * 0.9) + hz / R * (hd > R ? 2 : 0.3); spd = cruise; agil = 1.2;
        if (t > s.tt) { s.tt = t + 2 + Math.random() * 3; let best = null, bd = 30; for (const L2 of LIFE) { if (L2 === a.L || L2.sp.plan !== "tetra" || (L2.sp.o.L ?? 1) > Ls * (sp.preyMax ?? 1) || L2.sp.o.L < Ls * 0.08 || L2.sp.role === "stalk") continue;
            for (const o of L2.act) { if (o.dead || !o.sv) continue; const d = Math.hypot(o.sv.x - s.x, o.sv.z - s.z); if (d < bd) { bd = d; best = o; } } }
          if (best && Math.random() < 0.25) { s.st = "stalk"; s.prey = best; s.give = t + 40; } } } }
    else if (role === "lurk") {   // in the shallows, still, eyes and nostrils at the surface, or basking on the bank; a lunge at anything that comes close to the water
      if (s.st === "strike") { const p = s.prey; if (!p || p.dead || !p.sv || t > s.tt) { s.st = "rest"; s.tt = t + 30; s.prey = null; } else { const px = p.sv.x - s.x, pz = p.sv.z - s.z, pd = Math.hypot(px, pz); dx = px; dz = pz; spd = sp.sprint ?? 3; agil = 10; if (pd < Ls * 0.35 + 0.2) { if (Math.random() < 0.4) p.dead = t; s.st = "rest"; s.tt = t + 60 + Math.random() * 60; s.prey = null; } } }
      else { spd = s.st === "go" ? cruise : 0; const w = t * 0.03 + a.ph; dx = Math.sin(w) + hx / R * (hd > R ? 2 : 0.2); dz = Math.cos(w) + hz / R * (hd > R ? 2 : 0.2); agil = 1; if (t > s.tt) { s.st = s.st === "go" ? "rest" : "go"; s.tt = t + (s.st === "go" ? 4 + Math.random() * 6 : 20 + Math.random() * 40); }
        if ((t * 7 + a.ph) % 2 < 0.05) { let best = null, bd = Ls * 1.2 + 1; for (const L2 of LIFE) { if (L2 === a.L || (L2.sp.o.L ?? 1) > Ls * 0.8) continue; for (const o of L2.act) { if (o.dead || !o.sv) continue; const d = Math.hypot(o.sv.x - s.x, o.sv.z - s.z); if (d < bd) { bd = d; best = o; } } }
          if (best && Math.random() < 0.5) { s.st = "strike"; s.prey = best; s.tt = t + 1.2; if (best.sv) { best.sv.st = "flee"; best.sv.tt = t + 2; best.sv.react = t + 0.15; const ex = best.sv.x - s.x, ez = best.sv.z - s.z, ed = Math.hypot(ex, ez) + 1e-3; best.sv.ax = ex / ed; best.sv.az = ez / ed; } } } } }
    else if (role === "fly") {   // darting and hovering: a short fast flight, a pause on the wing, again; staying near home
      if (t > s.tt) { s.st = s.st === "hover" ? "go" : "hover"; s.tt = t + (s.st === "hover" ? 0.4 + Math.random() * 1.6 : 0.3 + Math.random() * 1.2); s.dirA = Math.random() * 6.283; }
      if (s.st === "hover") { spd = 0.12; dx = Math.sin(t * 3 + a.ph); dz = Math.cos(t * 2.7 + a.ph); agil = 6; } else { dx = Math.cos(s.dirA ?? 0) + hx / R * (hd > R ? 3 : 0.3); dz = Math.sin(s.dirA ?? 0) + hz / R * (hd > R ? 3 : 0.3); spd = sp.sprint ?? 4; agil = 8; } }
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
    const tooShallow = !land && role !== "lurk" && role !== "fly" && s.fl > Wl - clampN(Ls * 0.5, 0.08, 0.3), wet = land && role !== "lurk" && role !== "fly" && s.fl < Wl + 0.05 - (sp.wade ?? 0); if (tooShallow || wet) { dx = hx; dz = hz; if (s.st === "flee") s.st = "go"; }
    if (gasp && s.st !== "flee") spd *= 0.4;
    const dl = Math.hypot(dx, dz) || 1, tvx = dx / dl * spd, tvz = dz / dl * spd, k = Math.min(1, dt * agil);
    s.vx += (tvx - s.vx) * k; s.vz += (tvz - s.vz) * k; s.x += s.vx * dt; s.z += s.vz * dt;
    // height: crawlers on the floor; swimmers at their usual height over it, never above the surface
    if (role === "fly") { const [h0, h1] = sp.alt ?? [0.5, 2.5], ty = Math.max(s.fl, Wl) + h0 + (h1 - h0) * a.lift + 0.15 * Math.sin(t * 2 + a.ph); s.y += (ty - s.y) * Math.min(1, dt * 3); }
    else     if (sp.plan === "tetra") { const depth = Wl - s.fl; s.y = role === "lurk" && depth > 0.35 ? Wl - Ls * 0.04 : s.fl;   // walkers on the ground; a lurker floats with its back awash
      const v = Math.hypot(s.vx, s.vz), ud = a.L.ud; s.ph = ((s.ph ?? Math.random()) + v * dt / Math.max(0.2, ud.hipLen * 1.6)) % 1; s.amp = clampN(v / (ud.hipLen * 2.2), 0, 1) * 0.6; s.hd = (s.hd ?? 0) + ((s.hdT ?? 0) - (s.hd ?? 0)) * Math.min(1, dt * 1.5);
      s.y += Math.abs(Math.sin(s.ph * Math.PI * 2)) * s.amp * ud.hipLen * 0.04;
      // now and then a call (more at dawn and dusk); a big animal's footfalls close by
      if (sp.voice && cd < 80 && Math.random() < dt / (sp.callEvery ?? 240)) SOUND.call(sp.voice, s.x, s.y + Ls * 0.15, s.z, Math.min(2, Ls / 3));
      if (Ls > 2 && cd < 25 && s.amp > 0.05) { const q = Math.floor(s.ph * (ud.biped ? 2 : 4)); if (q !== s.lastQ) { s.lastQ = q; SOUND.call("thud", s.x, s.y, s.z, Math.min(1, Ls / 6)); } } }
    else if (role === "bottom" || role === "walker") { if (s.st === "air" || (role === "bottom" && sp.habit !== "crawl")) { const ty = s.st === "air" ? Wl - 0.06 : s.fl + 0.08 + Ls * 0.2; s.y += (ty - s.y) * Math.min(1, dt * 1.5); } else s.y = s.fl + 0.002; }
    else { const [h0, h1] = sp.alt ?? [0.3, 2], ty = gasp ? Wl - 0.05 - Ls * 0.12 : Math.min(s.fl + h0 + (h1 - h0) * a.lift + (role === "school" ? dy * 0.3 : 0), Wl - (sp.surface ? 0.07 : 0.3)); s.y += (ty - s.y) * Math.min(1, dt * 0.8); s.y = Math.max(s.y, s.fl + 0.04);   // (some feed just under the surface)
      if (sp.surface && s.y > Wl - 0.12 && Math.random() < dt * 0.15) SOUND.splash(s.x, Wl, s.z, 0.05); }
    const v = Math.hypot(s.vx, s.vz); if (v > 0.004) s.h = Math.atan2(s.vx, s.vz); s.v = v; } }
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _sc = V3(1, 1, 1), _mm = new THREE.Matrix4(), _cc = new THREE.Color(), _cw = V3(0, 0, 0);
function updateLife(t, dt) { FISHT.value = t; if (!decalAt || Math.hypot(P_.x - decalAt[0], P_.z - decalAt[1]) > 6) { refreshDecals(); decalAt = [P_.x, P_.z]; }
  if (!litterAt || Math.hypot(P_.x - litterAt[0], P_.z - litterAt[1]) > 8) { refreshLitter(); litterAt = [P_.x, P_.z]; }
  if (!rocksAt || Math.hypot(P_.x - rocksAt[0], P_.z - rocksAt[1]) > 40) { refreshRocks(); rocksAt = [P_.x, P_.z]; }
  if (!tracesAt || Math.hypot(P_.x - tracesAt[0], P_.z - tracesAt[1]) > 8) { refreshTraces(); tracesAt = [P_.x, P_.z]; } if (!lifeAt || Math.hypot(P_.x - lifeAt[0], P_.z - lifeAt[1]) > 4 || t - lifeAt[2] > 2) { refreshLife(); lifeAt = [P_.x, P_.z, t]; }
  const cam = camera.getWorldPosition(_cw); simStep(t, dt, cam);
  for (const L of LIFE) { const sp = L.sp; let nn = 0, nf = 0; L.act.forEach((a, i) => { const S = a.sv, h = S ? (_po.set(S.x, S.y, S.z), S.h) : animalPos(a, t, _po); a.px = _po.x; a.py = _po.y; a.pz = _po.z;
      const sway = sp.habit === "sessile" || sp.habit === "burrow" ? 0.12 * Math.sin(t * 0.8 + a.ph) : 0, roll = sp.habit === "drift" ? t * 0.3 + a.ph : 0;
      _e.set(sway + (sp.habit === "swim" || sp.habit === "hunt" ? 0.08 * Math.sin(t * 2 + a.ph) : 0), sp.habit === "sessile" || sp.habit === "burrow" ? a.h : h, sway * 0.6, "YXZ"); _q.setFromEuler(_e);
      if (roll) _q.multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), roll)); _sc.setScalar(a.dead ? 0 : a.s); _mm.compose(_po, _q, _sc);   // (one taken by a predator is gone)
      const farM = L.far && _po.distanceTo(cam) > (L.farAt ?? 8), M = farM ? L.far : L.im, k = farM ? nf++ : nn++; M.setMatrixAt(k, _mm);
      if (L.ud) { const S = a.sv; M.geometry.attributes.anim.setXYZ(k, S ? S.ph ?? 0 : 0, S ? S.amp ?? 0 : 0, S ? S.hd ?? 0 : 0); }
      if (L.comb) { L.comb.setMatrixAt(i, _mm); _cc.setHSL((t * 0.25 + a.ph * 0.1 + i * 0.07) % 1, 0.9, 0.6); L.comb.setColorAt(i, _cc); } });   // comb rows scatter light into moving rainbows
    L.im.count = L.far ? nn : L.act.length; L.im.instanceMatrix.needsUpdate = true; if (L.far) { L.far.count = nf; L.far.instanceMatrix.needsUpdate = true; } if (L.ud) { L.im.geometry.attributes.anim.needsUpdate = true; L.far.geometry.attributes.anim.needsUpdate = true; } if (L.comb) { L.comb.count = L.act.length; L.comb.instanceMatrix.needsUpdate = true; if (L.comb.instanceColor) L.comb.instanceColor.needsUpdate = true; } } }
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
  float a = max(max(mix(mix(0.3, 0.94, smoothstep(0.15, 5.0, d)), mix(0.32, 0.78, smoothstep(0.2, 3.0, d)), vFresh), fres), foam * 0.9);   // clear in the sea's shallows, so you see the bottom; murky in the rivers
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
const INSECTS = [{ f: 4500, rate: 160, dur: 0.28, gap: 2.4, vol: 0.05, next: 1 }, { f: 6500, rate: 220, dur: 0.18, gap: 1.6, vol: 0.045, next: 2 }, { f: 9000, rate: 300, dur: 0.12, gap: 1.1, vol: 0.04, next: 3 }, { f: 13000, rate: 380, dur: 0.08, gap: 0.8, vol: 0.035, next: 1.5 }, { f: 15200, rate: 420, dur: 0.06, gap: 0.6, vol: 0.03, next: 2.5 }];
const SOUND = (() => { let ctx = null, on = true, master, uw, beds = {}, noise, lastStep = null, gust = 0.5, gustT = 0, shoreR = 80, shoreT = 0, lapT = 0, gurT = 0, shoreFresh = false;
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
    // (the rustle: stiff, leathery Dicroidium and conifer foliage, harsher than soft leaves)
    init() { if (ctx) { ctx.resume(); return; } const AL = new THREE.AudioListener(); camera.add(AL); ctx = AL.context; ctx.resume(); noise = noiseBuf();
      master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination); uw = ctx.createBiquadFilter(); uw.type = "lowpass"; uw.frequency.value = 18000; uw.connect(master);
      beds.wind = bed("bandpass", 650, 1.1); beds.river = bed("bandpass", 1600, 0.45); beds.rustle = bed("bandpass", 2400, 0.7); beds.rain = bed("highpass", 2600, 0.3); beds.patter = bed("bandpass", 1100, 0.9); beds.surf = bed("lowpass", 650, 0.7); beds.under = bed("lowpass", 160, 0.7); },
    toggle() { on = !on; if (master) master.gain.setTargetAtTime(on ? 0.9 : 0, ctx.currentTime, 0.1); return on; },
    // thunder: after the flash, by its distance - a sharp crack close by, a long low rumble far off
    thunder(delay, km) { if (!ctx || !on) return; setTimeout(() => { const near = km < 2.5;
      burst(0, 0, 0, { type: "lowpass", f: near ? 400 : 160, q: 0.5, dur: 3 + km * 0.6, vol: 0.9 / Math.sqrt(km), at: near ? 0.01 : 0.4, pos: false });
      if (near) burst(0, 0, 0, { type: "highpass", f: 1800, q: 0.4, dur: 0.5, vol: 0.5, pos: false }); }, delay * 1000); },
    // Animal sounds (all inferred: see the cards). No birdsong and no frogs. Archosaurs: crocodile-like bellows (125-250 Hz with a sub-bass
    // rumble), closed-mouth booms (80-400 Hz, gliding), hisses; small dinosaurs and juveniles: short grunts and chirps; cynodonts: low
    // grunts and squeaks (their hearing reached only ~2-3 kHz); rhynchosaurs and dicynodonts: no calls known - hisses and snorts.
    call(kind, x, y, z, size = 1) { if (!ctx || !on) return; const t0 = ctx.currentTime, P = ctx.createPanner(); P.panningModel = "HRTF"; P.distanceModel = "inverse"; P.refDistance = 2 + size * 2; P.rolloffFactor = 1;
      P.positionX.value = x; P.positionY.value = y; P.positionZ.value = z; const G = ctx.createGain(); G.connect(P).connect(uw); G.gain.value = 0;
      const tone = (type, f0, f1, dur, vol, at = 0.05) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
        g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + at); g.gain.setTargetAtTime(0, t0 + dur * 0.7, dur * 0.15); o.connect(g).connect(G); o.start(t0); o.stop(t0 + dur + 0.5); return o; };
      const hiss = (f, q, dur, vol, at = 0.03) => { const n = ctx.createBufferSource(); n.buffer = noise; const b = ctx.createBiquadFilter(); b.type = "bandpass"; b.frequency.value = f; b.Q.value = q; const g = ctx.createGain();
        g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + at); g.gain.setTargetAtTime(0, t0 + dur * 0.6, dur * 0.2); n.connect(b).connect(g).connect(G); n.start(t0, Math.random() * 2); n.stop(t0 + dur + 0.5); };
      G.gain.value = 1;
      if (kind === "bellow") { const o = tone("sawtooth", 70, 52, 2.2, 0.35, 0.25), lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 260; o.disconnect(); const g2 = ctx.createGain(); g2.gain.setValueAtTime(0, t0); g2.gain.linearRampToValueAtTime(0.5, t0 + 0.3); g2.gain.setTargetAtTime(0, t0 + 1.6, 0.3);
          const am = ctx.createOscillator(), amg = ctx.createGain(); am.frequency.value = 11; amg.gain.value = 0.25; am.connect(amg).connect(g2.gain); am.start(t0); am.stop(t0 + 2.8); o.connect(lp).connect(g2).connect(G); tone("sine", 32, 26, 2.2, 0.4, 0.3); }   // and a sub-bass rumble felt more than heard
      else if (kind === "boom") tone("sine", 170 + Math.random() * 40, 105, 1.3, 0.4, 0.15);
      else if (kind === "chirp") { for (let k = 0; k < 2 + Math.floor(Math.random() * 2); k++) { const o = ctx.createOscillator(), g = ctx.createGain(), tt = t0 + k * 0.22; o.type = "triangle"; o.frequency.setValueAtTime(900 + Math.random() * 500, tt); o.frequency.exponentialRampToValueAtTime(600, tt + 0.12);
          g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(0.2, tt + 0.02); g.gain.exponentialRampToValueAtTime(0.001, tt + 0.14); o.connect(g).connect(G); o.start(tt); o.stop(tt + 0.2); } }
      else if (kind === "grunt") { const o = tone("sawtooth", 240, 170, 0.25, 0.18, 0.02), lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900; o.disconnect(); o.connect(lp).connect(G); }
      else if (kind === "hiss") hiss(3000, 0.6, 0.9 + Math.random() * 0.5, 0.25 * size);
      else if (kind === "snort") hiss(700, 0.8, 0.18, 0.3);
      else if (kind === "thud") { tone("sine", 55, 38, 0.18, 0.5 * size, 0.005); } },
    splash(x, y, z, size = 0.3) { burst(x, y, z, { f: 1400 - size * 600, q: 0.6, dur: 0.25 + size * 0.5, vol: 0.25 + size * 0.6 }); },
    step(dt, cam, under, t) { if (!ctx || !on || ctx.state !== "running") return;
      // the wind: gusting, stronger on high open ground, softer down among trees; leafy branches rustle with it
      gustT -= dt; if (gustT < 0) { gustT = 2 + Math.random() * 6; gust = (0.25 + Math.random() * 0.75) * (1 + 0.5 * WEATHER.rain + 1.4 * WEATHER.storm); }
      const g0 = groundAt(P_.x, P_.z), b = biomeAt(P_.x, P_.z), forest = b === "humid" || b === "river" ? 1 : b === "plain" ? 0.3 : 0, high = clampN((g0 - 2) / 30, 0, 1);
      level(beds.wind, under ? 0 : 0.02 + 0.09 * gust * (0.4 + 0.8 * high) * (1 - 0.5 * forest), 1.2); beds.wind.fl.frequency.setTargetAtTime(550 + 450 * gust, ctx.currentTime, 1);   // (higher and softer: a low whoosh sounded like distant surf)
      level(beds.rustle, under ? 0 : 0.11 * forest * gust * gust, 0.8);
      level(beds.rain, under ? 0.02 : 0.22 * WEATHER.rain * (0.8 + 0.4 * forest), 1); level(beds.patter, under ? 0 : 0.12 * WEATHER.rain * (forest ? 1.4 : 1), 1);   // rain: a hiss, and its patter on leaves
      // Night: the insects. Katydid relatives (haglids) sang with toothed files on their forewings by the Triassic - pure tones of 4-16 kHz,
      // large species low, small ones high, each species on its own pitch (Xu et al. 2022). Here five, from dusk through the night, from
      // the plants around you; quiet in rain and under water. (No frogs: none is known here, and frog choruses are younger.)
      const sunUp = Math.sin((clockH / ENV.dayH * 24 - 6) / 12 * Math.PI), night = 1 - sstepN(sunUp, -0.15, 0.12);
      for (const I of INSECTS) { I.next -= dt; if (I.next > 0) continue; I.next = I.gap * (0.6 + 0.8 * Math.random()) / Math.max(0.05, night);
        if (under || night < 0.1 || WEATHER.rain > 0.4 || Math.random() > night * (0.3 + 0.7 * Math.max(forest, 0.4)) * (1 - 0.65 * SEASON.dry)) continue;
        const a = Math.random() * 6.283, r = 3 + Math.random() * 22, t0 = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createPanner(); p.panningModel = "HRTF"; p.refDistance = 2; p.rolloffFactor = 1.3;
        p.positionX.value = P_.x + Math.cos(a) * r; p.positionY.value = groundAt(P_.x, P_.z) + 0.5 + Math.random() * 2; p.positionZ.value = P_.z + Math.sin(a) * r;
        o.frequency.value = I.f * (0.98 + 0.04 * Math.random()); const pulses = new Float32Array(Math.round(I.dur * I.rate) * 2 + 2); for (let k = 0; k < pulses.length; k++) pulses[k] = k % 2 ? 0 : I.vol;
        g.gain.setValueAtTime(0, t0); g.gain.setValueCurveAtTime(pulses, t0 + 0.01, I.dur); o.connect(g).connect(p).connect(uw); o.start(t0); o.stop(t0 + I.dur + 0.05);
        if (Math.random() < 0.6) I.next = Math.min(I.next, 0.25 + Math.random() * 0.4); }   // (chirps come in runs)
      // the shore: how far to the nearest water, looked up now and then; surf rises and falls with the swell
      shoreT -= dt; if (shoreT < 0) { shoreT = 0.6; shoreR = 120; for (const r of [1.5, 4, 9, 18, 35, 70, 120]) { for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; const qx = P_.x + Math.cos(a) * r, qz = P_.z + Math.sin(a) * r; if (groundAt(qx, qz) < waterLevel(qx, qz)) { shoreR = r; shoreFresh = freshLevel(qx, qz) > SEA; break; } } if (shoreR <= r) break; } }
      const sw = SITE.swell ?? 0.3, wave = 0.55 + 0.45 * Math.sin(t * 2 * Math.PI / 8) * Math.sin(t * 2 * Math.PI / 21 + 1), near = shoreR >= 120 ? 0 : clampN(1 - shoreR / 160, 0, 1) ** 1.5;   // (surf carries a long way)
      level(beds.surf, under ? 0.05 : shoreFresh ? 0 : (0.03 + 0.4 * sw) * near * wave, 0.4);   // (a river or pond has no surf, only lapping)
      // a river: the rush of moving water, and its gurgles and plinks, louder as you come to it (there is no sea here)
      const riv = shoreFresh && !under ? clampN(1 - shoreR / 45, 0, 1) : 0; level(beds.river, 0.16 * riv * riv * (1 + 0.6 * WEATHER.rain), 0.6);
      gurT -= dt; if (riv > 0.05 && gurT < 0) { gurT = (0.08 + Math.random() * 0.35) / (0.3 + riv); const t0 = ctx.currentTime, o = ctx.createOscillator(), gg = ctx.createGain(), p = ctx.createPanner(), a = Math.random() * 6.283, f0 = 300 + Math.random() * 1100;
        p.panningModel = "HRTF"; p.refDistance = 3; p.positionX.value = P_.x + Math.cos(a) * shoreR; p.positionY.value = WL; p.positionZ.value = P_.z + Math.sin(a) * shoreR;
        o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f0 * (1.4 + Math.random() * 0.6), t0 + 0.05); gg.gain.setValueAtTime(0, t0); gg.gain.linearRampToValueAtTime(0.05 * riv, t0 + 0.005); gg.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.09);
        o.connect(gg).connect(p).connect(uw); o.start(t0); o.stop(t0 + 0.12); }
      lapT -= dt; if (!under && shoreR < 5 && lapT < 0 && !shoreFresh) { lapT = 0.4 + Math.random() * 1.6; const a = Math.random() * 6.283; burst(P_.x + Math.cos(a) * shoreR, WL, P_.z + Math.sin(a) * shoreR, { f: 700 + Math.random() * 600, q: 1.2, dur: 0.35, vol: shoreFresh ? 0.08 : 0.12 + 0.2 * sw }); }   // water lapping at the edge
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
  TRAVEL.innerHTML = `<b style="font-size:17px">Travel</b> · about 230 million years ago (three moments in the Ischigualasto Formation, ~230-228 Ma)<div style="color:#8ab0ac;font-size:12.5px">Jump to another moment in the valley's history, or click the map to go anywhere nearby. Everything is open; there is nothing to unlock.</div>` +
    Object.entries(SITES).map(([k, S]) => `<div data-s="${k}" style="padding:4px 8px;margin-top:3px;border-radius:7px;cursor:pointer;background:${k === SITE_KEY ? "#2a4a46" : "#16282c"}">${k === SITE_KEY ? "▸" : "⤳"} <b>${S.name}</b> <span style="color:#8ab0ac;font-size:12px">· ${S.age}</span></div>`).join("") +
    `<div style="margin-top:6px">Season: <button data-season="0">${SEASON.dry ? "" : "▸ "}wet (monsoon)</button> <button data-season="1">${SEASON.dry ? "▸ " : ""}dry</button> &nbsp; <button data-ash="1">witness an ash fall (rare)</button></div>` +
    `<div style="margin-top:6px">Map: <button data-z="10000">10 km</button> <button data-z="40000">40 km</button> <button data-z="150000">150 km</button> &nbsp; <button data-x="1">close</button></div>`;
  TRAVEL.append(TMAP); drawTravelMap(); TRAVEL.style.display = "block"; }
TRAVEL.addEventListener("click", e => { e.stopPropagation(); const sn = e.target.closest("[data-season]"), ash = e.target.closest("[data-ash]"); if (sn || ash) { TRAVEL.style.display = "none"; start(); if (sn) setSeason(+sn.dataset.season); else startAshFall(); return; } const s = e.target.closest("[data-s]"); if (s) { TRAVEL.style.display = "none"; goSite(s.dataset.s); return; }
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
const FISHG = [];
const guideColour = ph => ph === DI ? "#ff9a6a" : ph === PT || ph === AL || ph === MB ? "#a6ec8a" : ph === FD ? "#ffe07a" : ph === LA ? "#ffb070" : FISHG.includes(ph) ? "#8fe4ff" : "#ffcf7a";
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
const FOSSILS = {"Hyperodapedon sanjuanensis": "Over 400 specimens incl. complete skulls; holotype MACN-Pv 18185 (skull). Ontogenetic series from ~10 cm post-hatchlings to ~200 cm adults (Colombi et al. 2025). Named: Sill 1970 (as Scaphonyx sanjuanensis); transferred to Hyperodapedon by Langer & Schultz 2000.", "Exaeretodon argentinus": "Over 200 specimens including many complete skulls. Named: Cabrera 1943 (synonyms incl. Ischignathus sudamericanus Bonaparte 1963, E. frenguellii).", "Herrerasaurus ischigualastensis": "Holotype PVL 2566 (found 1961, after goatherd Victorino Herrera noticed bones in 1959); complete skull PVSJ 407 found by Sereno's team in 1988; >50 specimens including a large 'Frenguellisaurus' skull (~56 cm) from La Chilca. Named: Reig 1963 (synonyms: Ischisaurus cattoi Reig 1963; Frenguellisaurus ischigualastensis Novas 1986).", "Sanjuansaurus gordilloi": "Holotype PVSJ 605 (found 1994): jaw fragment, most of the vertebral column from axis to anterior tail, scapulae, ulna, partial pelvis and most hindlimb long bones. Named: Alcober & Martinez 2010.", "Eoraptor lunensis": "Holotype PVSJ 512, a nearly complete skeleton found 1991; at least seven further specimens, not all certainly referable. Named: Sereno, Forster, Rogers & Monetta 1993.", "Eodromaeus murphi": "Holotype PVSJ 560 (crushed, nearly complete articulated skeleton) plus PVSJ 561, 562, 563, 534 and 877. Named: Martinez, Sereno, Alcober, Colombi, Renne, Montanez & Currie 2011 (Science).", "Panphagia protos": "Holotype PVSJ 874: disarticulated partial skull, vertebrae, girdles and hindlimb of one subadult; found 2006. A lagerpetid femur and the cynodont Pseudotherium were found with it. Named: Martinez & Alcober 2009.", "Chromogisaurus novasi": "Holotype PVSJ 845, partial skeleton lacking skull: fore- and hindlimb elements, pelvis, two caudals. Named: Ezcurra 2010.", "Pisanosaurus mertii": "Single partial skeleton PVL 2577 (found 1962 by G. J. Scaglia): skull fragments, vertebrae, limb and foot bones. Named: Casamiquela 1967.", "Saurosuchus galilei": "Holotype at PVL (Wikipedia gives 'PVL 206' - number UNVERIFIED), a nearly complete but deformed skull found 1957; PVSJ 32, an immature individual with complete skull and vertebral series; many other specimens. Named: Reig 1959.", "Sillosuchus longicervix": "Holotype PVSJ 85: vertebrae, ribs, pelvis, shoulder girdle and limb elements (femur 47 cm). An isolated 20 cm cervical (vs 8 cm in holotype) suggests much larger individuals. Named: Alcober & Parrish 1997.", "Aetosauroides scagliai": "~20 specimens of armour, postcrania and skulls (e.g. PVL 2073), plus material from the Santa Maria Fm of Brazil. Named: Casamiquela 1960.", "Venaticosuchus rusconii": "Holotype PVL 2578: incomplete skull and jaw (forelimb and osteoderms now lost). Named: Bonaparte 1971.", "Trialestes romeri": "Holotype PVL 2561 (partial skull + postcrania) and PVL 3889; PVSJ 368 has a 42 cm femur, twice that of other specimens (20.4 cm). Named: Reig 1963 (as Triassolestes romeri); genus Trialestes Bonaparte 1982.", "Proterochampsa barrionuevoi": "Multiple skulls (some complete) with associated postcrania. Named: Reig 1959.", "Pseudochampsa ischigualastensis": "Holotype PVSJ 567, a fairly complete articulated skeleton with skull, missing distal tail and most of forelimbs. Named: Trotteyn, Martinez & Alcober 2012 (as Chanaresuchus ischigualastensis); Trotteyn & Ezcurra 2014 (new genus).", "Ischigualastia jenseni": "Holotype MACN 18.055 (skull); >20 specimens incl. several nearly complete skulls with postcrania. Named: Cox 1962.", "Ecteninion lunensis": "Holotype PVSJ 422, a nearly complete skull; at least three further specimens. Named: Martinez, May & Forster 1996.", "Promastodonsaurus bellmani": "Skull, left clavicle, interclavicle. Named: Bonaparte 1963.", "Pelorocephalus ischigualastensis": "A skull with mandibles and interclavicle. Named: Bonaparte 1975.", "Taytalura alcoberi": "Holotype PVSJ 698, a skull (micro-CT studied). Named: Martinez et al. 2021 (Nature).", "A lagerpetid": "PVSJ 883, distal left femur found intermixed with remains of Panphagia. Named: Martinez et al. 2012 (unnamed).", "Ignotosaurus fragilis": "Holotype PVSJ 884, right ilium only. Named: Martinez, Apaldetti, Alcober et al. 2012/2013 (JVP Memoir 12)."};
const RANGES = {"Hyperodapedon sanjuanensis": {"first": "Genus Hyperodapedon: Carnian, ~231 Ma", "last": "~225 Ma; found worldwide (Scotland, India, Brazil, Argentina)", "status": "Extinct; rhynchosaurs left no descendants (distant archosauromorph relatives of crocodylians and birds).", "group": "Rhynchosauridae (Hyperodapedontinae), Rhynchosauria, Archosauromorpha; Rhynchosaurs ~247-221 Ma", "f": 231, "l": 225, "gf": 247, "gl": 221, "more": "Abundance declines exponentially after the lowest 100 m; its disappearance coincides with increasing humidity and a 2-m reworked tuff (Martinez et al. 2012). Histology: fast fibrolamellar growth punctuated by ~4 growth cessations (Curry Rogers et al. 2024). A second, unnamed Hyperodapedon species occurs at Cerro Las Lajas (Desojo et al. 2020). Adult length range combines Colombi et al. 2025 (up to 200 cm, from abstra"}, "Exaeretodon argentinus": {"first": "Late Triassic (Carnian), ~231 Ma", "last": "~226 Ma (the commonest animal of the upper beds here)", "status": "Extinct; cynodont relative of mammals (traversodontids have no living descendants).", "group": "Traversodontidae (Gomphodontosuchinae), Cynodontia, Synapsida; Cynodonts ~260 Ma-today (mammals)", "f": 231, "l": 226, "gf": 260, "gl": 0, "more": "1.8 m length is Wikipedia's genus figure; skulls ~50 cm imply large individuals (UNCERTAIN). Mothers may have had 1-2 young per pregnancy (Wikipedia). Two Exaeretodon morphotypes may exist in the park, one close to Siriusgnathus (Desojo et al. 2020)."}, "Herrerasaurus ischigualastensis": {"first": "Late Triassic (Carnian), ~231 Ma", "last": "~229-227 Ma (known only from the Ischigualasto Formation)", "status": "Extinct (Herrerasauridae left no descendants); dinosaurs' living descendants are birds.", "group": "Herrerasauridae, Saurischia (Dinosauria); Dinosaurs ~233 Ma-today (birds)", "f": 231, "l": 228, "gf": 233, "gl": 0, "more": "Mass estimates (200-350 kg) come from Wikipedia summaries; Martinez et al. 2012 classed it 25-250 kg. Bone histology shows continuously fast, fibrolamellar growth like other Ischigualasto dinosaurs (Curry Rogers et al. 2024, PLoS ONE). Its fossils become progressively rarer up-section through the HEH biozone."}, "Sanjuansaurus gordilloi": {"first": "Late Triassic (Carnian), ~231 Ma", "last": "~229-227 Ma", "status": "Extinct (Herrerasauridae).", "group": "Herrerasauridae, Saurischia (Dinosauria); Dinosaurs ~233 Ma-today (birds)", "f": 231, "l": 228, "gf": 233, "gl": 0, "more": "Length/mass not formally estimated in sources found; 'comparable to a medium-sized Herrerasaurus' (Wikipedia) and 25-250 kg class (Martinez et al. 2012). Some fragmentary higher-level 'Herrerasaurus' specimens might belong to Sanjuansaurus (Martinez et al. 2012)."}, "Eoraptor lunensis": {"first": "Late Triassic (Carnian), ~231 Ma", "last": "~229-227 Ma", "status": "Extinct; sauropodomorph lineage led to sauropods (no living descendants); dinosaurs' living descendants are birds.", "group": "Early Sauropodomorpha, Saurischia (Dinosauria) - originally described as a theropod; Dinosaurs ~233 Ma-today (birds)", "f": 231, "l": 228, "gf": 233, "gl": 0, "more": "Reinterpreted as a sauropodomorph by Martinez et al. 2011; some analyses put it at the base of Theropoda. Histology suggests rapid fibrolamellar growth (Curry Rogers et al. 2024)."}, "Eodromaeus murphi": {"first": "Late Triassic (Carnian), ~231 Ma", "last": "~229-227 Ma", "status": "Extinct; if a theropod, its lineage includes living birds.", "group": "Early Theropoda? (or basal saurischian), Dinosauria; Dinosaurs ~233 Ma-today (birds)", "f": 231, "l": 228, "gf": 233, "gl": 0, "more": "Described by Sereno as resembling a predicted common ancestor of dinosaurs. Mass 4.5-6.8 kg (press release) or 7.1 kg (Benson et al. 2018)."}, "Panphagia protos": {"first": "Late Triassic (Carnian), ~231 Ma", "last": "~229-227 Ma", "status": "Extinct; sauropodomorph lineage (no living descendants).", "group": "Early Sauropodomorpha (Saturnaliidae/'guaibasaurid'), Saurischia (Dinosauria); Dinosaurs ~233 Ma-today (birds)", "f": 231, "l": 228, "gf": 233, "gl": 0, "more": "Name means 'eats everything', reflecting the dietary transition in early sauropodomorphs. <25 kg class (Martinez et al. 2012)."}, "Chromogisaurus novasi": {"first": "Late Triassic (Carnian), ~231 Ma", "last": "~229-227 Ma", "status": "Extinct; sauropodomorph.", "group": "Early Sauropodomorpha (Saturnaliidae; Dinosaurs ~233 Ma-today (birds)", "f": 231, "l": 228, "gf": 233, "gl": 0, "more": "Name from Greek chroma (colour) + ge (earth), for the 'Painted Valley' (Valle Pintado). Histology shows growth still unabated at death and possible medullary bone (Curry Rogers et al. 2024; uncertain). <25 kg class (Martinez et al. 2012)."}, "Pisanosaurus mertii": {"first": "Late Triassic (Carnian), ~231 Ma", "last": "~229-227 Ma", "status": "Extinct; if ornithischian, a relative of later bird-hipped dinosaurs.", "group": "Silesauridae or earliest Ornithischia (debated), Dinosauriformes; Dinosaurs ~233 Ma-today (birds)", "f": 231, "l": 228, "gf": 233, "gl": 0, "more": "Long cited as the oldest ornithischian; a 2020 study found it intermediate between silesaurids and ornithischians. Length/mass from Wikipedia."}, "Saurosuchus galilei": {"first": "Late Triassic (Carnian), ~231 Ma", "last": "~229-227 Ma", "status": "Extinct; crocodile-line archosaur (closest living relatives: crocodylians).", "group": "Loricata ('rauisuchian', Prestosuchidae?), Pseudosuchia (crocodile-line Archosauria); Pseudosuchia ~247 Ma-today (crocodilians)", "f": 231, "l": 228, "gf": 247, "gl": 0, "more": "Bite marks on Herrerasaurus skulls are attributed to large 'rauisuchians'. Histology: fast but cyclical growth with abrupt resumptions after growth lines (Curry Rogers et al. 2024). Mass 590 kg from Wikipedia; Martinez et al. 2012 class >250 kg."}, "Sillosuchus longicervix": {"first": "Late Triassic (Carnian), ~231 Ma", "last": "~229-227 Ma", "status": "Extinct; crocodile-line archosaur.", "group": "Shuvosauridae, Poposauroidea, Pseudosuchia; Pseudosuchia ~247 Ma-today (crocodilians)", "f": 231, "l": 228, "gf": 247, "gl": 0, "more": "Holotype ~3 m; the 10 m figure is an extrapolation from one isolated vertebra (Wikipedia) - UNCERTAIN. Only named shuvosaurid outside North America. Histology shows continuously fast growth (Curry Rogers et al. 2024)."}, "Aetosauroides scagliai": {"first": "Late Triassic (Carnian), ~231 Ma", "last": "~229-227 Ma", "status": "Extinct; crocodile-line archosaur.", "group": "Aetosauria (possibly non-stagonolepidid), Pseudosuchia; Pseudosuchia ~247 Ma-today (crocodilians)", "f": 231, "l": 228, "gf": 247, "gl": 0, "more": "Most individuals ~1.3 m; one 2.4 m individual was ~23 years old by histology; possible sexual dimorphism (Wikipedia). Once lumped into Stagonolepis by Lucas."}, "Venaticosuchus rusconii": {"first": "Late Triassic (Carnian), ~231 Ma", "last": "~229-227 Ma", "status": "Extinct; crocodile-line archosaur.", "group": "Ornithosuchidae, Pseudosuchia; Pseudosuchia ~247 Ma-today (crocodilians)", "f": 231, "l": 228, "gf": 247, "gl": 0, "more": "Length ~2 m is inferred from ornithosuchids generally ('slightly less than 2 m') - UNCERTAIN. <25 kg class (Martinez et al. 2012)."}, "Trialestes romeri": {"first": "Late Triassic (Carnian), ~231 Ma", "last": "~229-227 Ma", "status": "Extinct; crocodylomorph lineage includes living crocodylians.", "group": "Crocodylomorpha (early, 'sphenosuchian' grade), Pseudosuchia; Pseudosuchia ~247 Ma-today (crocodilians)", "f": 231, "l": 228, "gf": 247, "gl": 0, "more": "Once classified as a dinosaur. The 2-3 m length estimate came from a search-result summary attributed to the Lecuona et al. 2016 revision and is UNVERIFIED. An unnamed larger crocodylomorph (5 skeletons, PVSJ 846, 1078, 1088-1090) also exists."}, "Proterochampsa barrionuevoi": {"first": "Late Triassic (Carnian), ~231 Ma", "last": "~229-227 Ma", "status": "Extinct; archosauriform outside crown Archosauria (no living descendants).", "group": "Proterochampsidae, Archosauriformes; Proterochampsids ~237-227 Ma", "f": 231, "l": 228, "gf": 237, "gl": 227, "more": "Body length not known from a complete skeleton (UNCERTAIN). 25-250 kg class (Martinez et al. 2012). Femur PVSJ 606 18.7 cm (Curry Rogers et al. 2024)."}, "Pseudochampsa ischigualastensis": {"first": "Late Triassic (Carnian), ~231 Ma", "last": "~229-227 Ma", "status": "Extinct archosauriform.", "group": "Proterochampsidae (Rhadinosuchinae), Archosauriformes; Proterochampsids ~237-227 Ma", "f": 231, "l": 228, "gf": 237, "gl": 227, "more": "'Rhadinosuchus' is a Brazilian proterochampsid NOT recorded from Ischigualasto. <25 kg class (Martinez et al. 2012)."}, "Ischigualastia jenseni": {"first": "Late Triassic (Carnian), ~231 Ma", "last": "~229-227 Ma", "status": "Extinct; dicynodonts are distant synapsid relatives of mammals.", "group": "Stahleckeriidae (Stahleckeriinae), Dicynodontia, Synapsida; Dicynodonts ~270-201 Ma", "f": 231, "l": 228, "gf": 270, "gl": 201, "more": "~1,000 kg estimate (Wikipedia) compares it with Placerias - UNCERTAIN. Its extinction at the end of the HEH biozone was part of a gradual 4-5 Myr turnover (Martinez et al. 2011, 2012)."}, "Ecteninion lunensis": {"first": "Late Triassic (Carnian), ~231 Ma", "last": "~229-227 Ma", "status": "Extinct; probainognathian cynodonts include the ancestors of mammals.", "group": "Ecteniniidae, Probainognathia, Cynodontia; Cynodonts ~260 Ma-today (mammals)", "f": 231, "l": 228, "gf": 260, "gl": 0, "more": "<25 kg class (Martinez et al. 2012)."}, "Chiniquodon theotonicus": {"first": "Late Triassic (Carnian), ~231 Ma", "last": "~229-227 Ma", "status": "Extinct.", "group": "; Cynodonts ~260 Ma-today (mammals)", "f": 231, "l": 228, "gf": 260, "gl": 0, "more": ""}, "Promastodonsaurus bellmani": {"first": "Late Triassic (Carnian), ~231 Ma", "last": "~229-227 Ma", "status": "Extinct temnospondyl amphibian.", "group": "Mastodonsauridae (Capitosauria), Temnospondyli; Temnospondyls ~330-120 Ma", "f": 231, "l": 228, "gf": 330, "gl": 120, "more": "Poorly known; Martinez et al. 2012 list it as <25 kg, surprising for a capitosaur - UNCERTAIN."}, "Pelorocephalus ischigualastensis": {"first": "Late Triassic (Carnian), ~231 Ma", "last": "~229-227 Ma", "status": "Extinct temnospondyl.", "group": "Chigutisauridae (Stereospondyli), Temnospondyli; Temnospondyls ~330-120 Ma", "f": 231, "l": 228, "gf": 330, "gl": 120, "more": "Based on fragmentary material; <25 kg aquatic carnivore per Martinez et al. 2012."}, "Taytalura alcoberi": {"first": "Late Triassic (Carnian), ~231 Ma", "last": "~229-227 Ma", "status": "Extinct; living relatives: tuatara and squamates (lizards, snakes).", "group": "Lepidosauromorpha (stem-lepidosaur); Lepidosauromorphs ~250 Ma-today (lizards, tuatara)", "f": 231, "l": 228, "gf": 250, "gl": 0, "more": "The only lepidosauromorph known from the formation; no true lizards (squamates), turtles or fish have been reported in sources reviewed."}, "A lagerpetid": {"first": "Late Triassic (Carnian), ~231 Ma", "last": "~229-227 Ma", "status": "Extinct; lagerpetids are the sister group of pterosaurs.", "group": "Lagerpetidae (Pterosauromorpha), Avemetatarsalia; Dinosaurs ~233 Ma-today (birds)", "f": 231, "l": 228, "gf": 233, "gl": 0, "more": "Ixalerpeton itself is Brazilian (Santa Maria Fm) and is NOT recorded from Ischigualasto."}, "Ignotosaurus fragilis": {"first": "Late Triassic (Carnian), ~231 Ma", "last": "~229-227 Ma", "status": "Extinct (silesaurids possibly stem ornithischians).", "group": "Silesauridae, Dinosauriformes; Dinosaurs ~233 Ma-today (birds)", "f": 231, "l": 228, "gf": 233, "gl": 0, "more": "Name means 'unknown lizard'. <25 kg class (Martinez et al. 2012)."}, "Ptychoceratodus-type lungfish": {"first": "Ptychoceratodus: Middle Triassic, ~245 Ma", "last": "Late Triassic, ~205 Ma", "status": "Living relatives: six living lungfish species.", "group": "Lungfishes (Dipnoi), ~415 Ma-today", "f": 245, "l": 205, "gf": 415, "gl": 0, "more": "Triassic lungfish are known almost only from their tooth plates, which are tough and fossilise well; their bodies are reconstructed from relatives like the living Australian lungfish."}, "Challaia-type ray-finned fish": {"first": "Middle Triassic, ~240 Ma (Cuyo basin)", "last": "Late Triassic (Carnian), ~230 Ma", "status": "Extinct genus; ray-finned fishes are living.", "group": "Ray-finned fishes, ~420 Ma-today", "f": 240, "l": 230, "gf": 420, "gl": 0, "more": "The Los Rastros fishes lived in a lake of the same basin as Ischigualasto, ~234.5 Ma; rivers here would have held fish like them."}, "Small perleidiform fish": {"first": "Early Triassic, ~251 Ma", "last": "Late Triassic, ~205 Ma", "status": "Extinct group; ray-finned fishes are living.", "group": "Ray-finned fishes, ~420 Ma-today", "f": 251, "l": 205, "gf": 420, "gl": 0, "more": "'Perleidiforms' are a grade of small Triassic ray-fins, many with deep bodies and crushing or nibbling teeth."}, "Clam shrimps": {"first": "Clam shrimps: Devonian, ~390 Ma", "last": "Still living", "status": "Living relatives: clam shrimps of temporary pools today.", "group": "Spinicaudata, ~390 Ma-today", "f": 390, "l": 0, "gf": 390, "gl": 0, "more": "Their tiny shells are so common in Triassic lake and pond beds that geologists use them to date the rocks."}, "Freshwater mussels": {"first": "Freshwater mussels: Carboniferous, ~330 Ma", "last": "Still living", "status": "Living relatives: freshwater mussels.", "group": "Freshwater bivalves, ~330 Ma-today", "f": 330, "l": 0, "gf": 330, "gl": 0, "more": "Mussels filter the water and bind the river bed; their larvae ride on fish today (unknown for Triassic ones)."}, "Frenguelliphlebia-type dragonfly relative": {"first": "Odonatoptera: Carboniferous, ~320 Ma", "last": "Still living (dragonflies, damselflies)", "status": "Living relatives: dragonflies and damselflies.", "group": "Odonatoptera, ~320 Ma-today", "f": 320, "l": 0, "gf": 320, "gl": 0, "more": "True dragonflies had not yet appeared; their stem-group relatives had similar long bodies and two pairs of long wings."}, "Ground beetles (Ademosyne-type)": {"first": "Beetles: Permian, ~295 Ma", "last": "Still living", "status": "Living relatives: beetles, the most diverse animals alive.", "group": "Coleoptera, ~295 Ma-today", "f": 295, "l": 0, "gf": 295, "gl": 0, "more": "Ademosyne-type beetles are among the commonest Triassic insect fossils in Gondwana."}, "Cockroaches": {"first": "Roachoids: Carboniferous, ~315 Ma", "last": "Still living", "status": "Living relatives: cockroaches and termites.", "group": "Roachoids and cockroaches, ~315 Ma-today", "f": 315, "l": 0, "gf": 315, "gl": 0, "more": "In South Africa's Molteno Formation, of this age, cockroaches are the commonest insects of 333 species."}, "A haglid, katydid relative": {"first": "Haglids: Triassic, ~245 Ma", "last": "Still living (Cyphoderris, the hump-winged grigs of North America)", "status": "Living relatives: three species of hump-winged grig, and the crickets and katydids.", "group": "Ensifera (crickets, katydids), ~300 Ma-today", "f": 245, "l": 0, "gf": 300, "gl": 0, "more": "Their wings preserve the file and the sound-making area, so their songs can be estimated: 25 Triassic species sang at 4-16 kHz."}, "A charred stump": {"first": "", "last": "", "status": "", "group": "", "f": 231, "l": 228, "gf": 231, "gl": 228, "more": ""}};
const fossilNote = sp => FOSSILS[sp.genus] ?? (sp.phylum === FD ? "" : `Known from ${Object.keys(sp.at || {}).map(k => SITES[k]?.name).filter(Boolean).join("; ") || "Devonian rocks"}.`);
// Pictures for the specimen cards: freely licensed fossil photographs and scientific reconstructions from Wikimedia Commons, chosen
// from the images on each species' Wikipedia article and checked by eye. Each is captioned as exactly what it is - a fossil of this
// species, a reconstruction, or a relative, named as such - with its author and licence; click one (on a screen) to open its page.
const PICS = {"Herrerasaurus ischigualastensis": [{"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fd/Herresaurus.png/500px-Herresaurus.png", "page": "https://commons.wikimedia.org/wiki/File:Herresaurus.png", "kind": "Reconstruction", "cap": "Life restoration of Herrerasaurus (side view)", "credit": "PaleoNeolitic, CC BY-SA 4.0"}, {"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/95/Herrerasaurus_TD.png/500px-Herrerasaurus_TD.png", "page": "https://commons.wikimedia.org/wiki/File:Herrerasaurus_TD.png", "kind": "Reconstruction", "cap": "Alternative life restoration (side view)", "credit": "TotalDino, CC BY-SA 4.0"}], "Sanjuansaurus gordilloi": [{"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/Sanjuansaurus_NT.jpg/500px-Sanjuansaurus_NT.jpg", "page": "https://commons.wikimedia.org/wiki/File:Sanjuansaurus_NT.jpg", "kind": "Reconstruction", "cap": "Life restoration of Sanjuansaurus", "credit": "Nobu Tamura, CC BY-SA 3.0"}, {"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a1/Sanjuansaurus_skeleton.png/500px-Sanjuansaurus_skeleton.png", "page": "https://commons.wikimedia.org/wiki/File:Sanjuansaurus_skeleton.png", "kind": "Reconstruction", "cap": "Skeletal reconstruction (known bones in white)", "credit": "Maurissauro, CC BY-SA 4.0"}], "Eoraptor lunensis": [{"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/36/Eoraptor_illustration_by_Ritterbush.svg/500px-Eoraptor_illustration_by_Ritterbush.svg.png", "page": "https://commons.wikimedia.org/wiki/File:Eoraptor_illustration_by_Ritterbush.svg", "kind": "Reconstruction", "cap": "Profile life illustration of Eoraptor", "credit": "Kathleen A. Ritterbush, CC BY-SA 4.0"}, {"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/49/Eoraptor_NT_small.jpg/500px-Eoraptor_NT_small.jpg", "page": "https://commons.wikimedia.org/wiki/File:Eoraptor_NT_small.jpg", "kind": "Reconstruction", "cap": "Life restoration of Eoraptor (with human scale)", "credit": "Nobu Tamura, CC BY-SA 4.0"}], "Eodromaeus murphi": [{"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/11/Eodromaeus_murphi_%282%29.jpg/500px-Eodromaeus_murphi_%282%29.jpg", "page": "https://commons.wikimedia.org/wiki/File:Eodromaeus_murphi_(2).jpg", "kind": "Reconstruction", "cap": "Life restoration of Eodromaeus", "credit": "Ezequielvera, CC BY-SA 4.0"}, {"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a8/Eodromaeus_400_AJV.png/500px-Eodromaeus_400_AJV.png", "page": "https://commons.wikimedia.org/wiki/File:Eodromaeus_400_AJV.png", "kind": "Reconstruction", "cap": "Life restoration of Eodromaeus", "credit": "Conty, CC BY 3.0"}], "Panphagia protos": [{"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/74/Panphagia_NT.jpg/500px-Panphagia_NT.jpg", "page": "https://commons.wikimedia.org/wiki/File:Panphagia_NT.jpg", "kind": "Reconstruction", "cap": "Life restoration of Panphagia", "credit": "Nobu Tamura, CC BY-SA 3.0"}, {"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/21/Panphagia_%281%29.jpg/500px-Panphagia_%281%29.jpg", "page": "https://commons.wikimedia.org/wiki/File:Panphagia_(1).jpg", "kind": "Fossil", "cap": "Panphagia skeleton on display, preserved in its rock slab", "credit": "Marco from Freialdenhoven, Deutschland, CC BY 2.0"}], "Chromogisaurus novasi": [{"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/34/Chromogisaurus_skeleton.png/500px-Chromogisaurus_skeleton.png", "page": "https://commons.wikimedia.org/wiki/File:Chromogisaurus_skeleton.png", "kind": "Reconstruction", "cap": "Skeletal reconstruction (known bones in white; rest based on Saturnalia)", "credit": "Maurissauro, CC BY-SA 4.0"}], "Pisanosaurus mertii": [{"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b9/Pisanosaurus.jpg/500px-Pisanosaurus.jpg", "page": "https://commons.wikimedia.org/wiki/File:Pisanosaurus.jpg", "kind": "Reconstruction", "cap": "Life restoration of Pisanosaurus as an early ornithischian", "credit": "FunkMonk, CC BY-SA 3.0"}, {"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c3/Pisanosaurus_NT_small.jpg/500px-Pisanosaurus_NT_small.jpg", "page": "https://commons.wikimedia.org/wiki/File:Pisanosaurus_NT_small.jpg", "kind": "Reconstruction", "cap": "Alternative restoration of Pisanosaurus as a silesaur", "credit": "Nobu Tamura, CC BY-SA 4.0"}], "Saurosuchus galilei": [{"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6e/Saurosuchus_BW_white_background.jpg/500px-Saurosuchus_BW_white_background.jpg", "page": "https://commons.wikimedia.org/wiki/File:Saurosuchus_BW_white_background.jpg", "kind": "Reconstruction", "cap": "Life restoration of Saurosuchus", "credit": "Nobu Tamura, CC BY 3.0"}, {"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/93/Saurosuchus_galilei_Ischigualasto.JPG/500px-Saurosuchus_galilei_Ischigualasto.JPG", "page": "https://commons.wikimedia.org/wiki/File:Saurosuchus_galilei_Ischigualasto.JPG", "kind": "Fossil", "cap": "Skeleton replica, Ischigualasto Park visitor centre", "credit": "Man77, CC BY-SA 3.0"}], "Sillosuchus longicervix": [{"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5e/Sillosuchus_longicervix_2.jpg/500px-Sillosuchus_longicervix_2.jpg", "page": "https://commons.wikimedia.org/wiki/File:Sillosuchus_longicervix_2.jpg", "kind": "Reconstruction", "cap": "Life restoration of Sillosuchus", "credit": "Antonio R. Mihaila, CC BY-SA 4.0"}, {"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/ba/Sillosuchus_longicervix_life_restoration.jpg/500px-Sillosuchus_longicervix_life_restoration.jpg", "page": "https://commons.wikimedia.org/wiki/File:Sillosuchus_longicervix_life_restoration.jpg", "kind": "Reconstruction", "cap": "Life restoration of Sillosuchus (with human scale)", "credit": "Nobu Tamura, CC BY-SA 4.0"}], "Aetosauroides scagliai": [{"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6c/Aetosauroides.png/500px-Aetosauroides.png", "page": "https://commons.wikimedia.org/wiki/File:Aetosauroides.png", "kind": "Reconstruction", "cap": "Life restoration of Aetosauroides", "credit": "Roy-G-art, CC BY-SA 4.0"}, {"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c3/Aetosauroides_scagliai_life_restoration.jpg/500px-Aetosauroides_scagliai_life_restoration.jpg", "page": "https://commons.wikimedia.org/wiki/File:Aetosauroides_scagliai_life_restoration.jpg", "kind": "Reconstruction", "cap": "Life restoration of Aetosauroides (with human scale)", "credit": "Nobu Tamura, CC BY-SA 4.0"}], "Venaticosuchus rusconii": [{"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d3/Venaticosuchus_life_reconstruction.png/500px-Venaticosuchus_life_reconstruction.png", "page": "https://commons.wikimedia.org/wiki/File:Venaticosuchus_life_reconstruction.png", "kind": "Reconstruction", "cap": "Life restoration of Venaticosuchus", "credit": "LiterallyMiguel, CC BY 4.0"}, {"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5e/Venaticosuchus.jpg/500px-Venaticosuchus.jpg", "page": "https://commons.wikimedia.org/wiki/File:Venaticosuchus.jpg", "kind": "Reconstruction", "cap": "Pencil restoration of Venaticosuchus", "credit": "ArthurWeasley, CC BY 2.5"}], "Trialestes romeri": [{"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/40/Trialestes_skeletal.png/500px-Trialestes_skeletal.png", "page": "https://commons.wikimedia.org/wiki/File:Trialestes_skeletal.png", "kind": "Reconstruction", "cap": "Skeletal reconstruction of Trialestes", "credit": "LiterallyMiguel, CC BY 4.0"}], "Hyperodapedon sanjuanensis": [{"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/17/Hyperodapedon_sanjuanensis.png/500px-Hyperodapedon_sanjuanensis.png", "page": "https://commons.wikimedia.org/wiki/File:Hyperodapedon_sanjuanensis.png", "kind": "Reconstruction", "cap": "Life restoration of Hyperodapedon sanjuanensis", "credit": "Petr Menshikov, CC BY-SA 4.0"}, {"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fd/Hyperodapedon_NT_small.jpg/500px-Hyperodapedon_NT_small.jpg", "page": "https://commons.wikimedia.org/wiki/File:Hyperodapedon_NT_small.jpg", "kind": "Reconstruction", "cap": "Life restoration of H. sanjuanensis (with human scale)", "credit": "Nobu Tamura, CC BY-SA 4.0"}], "Exaeretodon argentinus": [{"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bd/Exaeretodon_argentinus.png/500px-Exaeretodon_argentinus.png", "page": "https://commons.wikimedia.org/wiki/File:Exaeretodon_argentinus.png", "kind": "Reconstruction", "cap": "Life restoration of Exaeretodon argentinus", "credit": "SeismicShrimp, CC BY 4.0"}, {"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4f/Exaeretodon_BW.jpg/500px-Exaeretodon_BW.jpg", "page": "https://commons.wikimedia.org/wiki/File:Exaeretodon_BW.jpg", "kind": "Reconstruction", "cap": "Life restoration of Exaeretodon", "credit": "Nobu Tamura, CC BY 3.0"}], "Ecteninion lunensis": [{"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/ECTENINION_LUNENSIS.jpg/500px-ECTENINION_LUNENSIS.jpg", "page": "https://commons.wikimedia.org/wiki/File:ECTENINION_LUNENSIS.jpg", "kind": "Reconstruction", "cap": "Museum life model of Ecteninion", "credit": "Gonce, CC BY-SA 4.0"}], "Chiniquodon theotonicus": [{"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c8/Chiniquodon_NT_small.jpg/500px-Chiniquodon_NT_small.jpg", "page": "https://commons.wikimedia.org/wiki/File:Chiniquodon_NT_small.jpg", "kind": "Reconstruction", "cap": "Life restoration of Chiniquodon (with human scale)", "credit": "Nobu Tamura, CC BY-SA 4.0"}, {"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4b/Chiniquodon_theotonicus.JPG/500px-Chiniquodon_theotonicus.JPG", "page": "https://commons.wikimedia.org/wiki/File:Chiniquodon_theotonicus.JPG", "kind": "Fossil", "cap": "Skeleton of Chiniquodon, Tübingen", "credit": "Ghedoghedo, CC BY-SA 3.0"}], "Ischigualastia jenseni": [{"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8a/Ischigualastia_NT_small_2.jpg/500px-Ischigualastia_NT_small_2.jpg", "page": "https://commons.wikimedia.org/wiki/File:Ischigualastia_NT_small_2.jpg", "kind": "Reconstruction", "cap": "Life restoration of Ischigualastia (with human scale)", "credit": "Nobu Tamura, CC BY-SA 4.0"}, {"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/52/Ischigualastia_skeleton.jpg/500px-Ischigualastia_skeleton.jpg", "page": "https://commons.wikimedia.org/wiki/File:Ischigualastia_skeleton.jpg", "kind": "Fossil", "cap": "Mounted skeleton of Ischigualastia", "credit": "Kentaro Ohno, CC BY 2.0"}], "Proterochampsa barrionuevoi": [{"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/82/Proterochampsa_BW.jpg/500px-Proterochampsa_BW.jpg", "page": "https://commons.wikimedia.org/wiki/File:Proterochampsa_BW.jpg", "kind": "Reconstruction", "cap": "Life restoration of Proterochampsa barrionuevoi", "credit": "Nobu Tamura, CC BY 2.5"}, {"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1e/Proterochampsa_skull.png/500px-Proterochampsa_skull.png", "page": "https://commons.wikimedia.org/wiki/File:Proterochampsa_skull.png", "kind": "Fossil of a relative", "cap": "Skull of Proterochampsa nodosa (Brazil), dorsal view", "credit": "Martín D. Ezcurra, CC BY 4.0"}], "Pseudochampsa ischigualastensis": [{"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c8/Pseudochampsa_life_restoration_white_background.jpg/500px-Pseudochampsa_life_restoration_white_background.jpg", "page": "https://commons.wikimedia.org/wiki/File:Pseudochampsa_life_restoration_white_background.jpg", "kind": "Reconstruction", "cap": "Life restoration of Pseudochampsa", "credit": "Nobu Tamura, CC BY-SA 4.0"}, {"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/76/Pseudochampsa.png/500px-Pseudochampsa.png", "page": "https://commons.wikimedia.org/wiki/File:Pseudochampsa.png", "kind": "Fossil", "cap": "Holotype PVSJ 567 as found in the field", "credit": "M. Jimena Trotteyn, Martín D. Ezcurra, CC BY 2.5"}], "Promastodonsaurus bellmani": [{"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/74/Paracyclotosaurus1DB.jpg/500px-Paracyclotosaurus1DB.jpg", "page": "https://commons.wikimedia.org/wiki/File:Paracyclotosaurus1DB.jpg", "kind": "A relative, reconstructed", "cap": "Paracyclotosaurus, a related capitosaur (Late Triassic, Australia)", "credit": "Dmitry Bogdanov, CC BY 3.0"}, {"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fd/Mastodontosaurus_spp_DB24.jpg/500px-Mastodontosaurus_spp_DB24.jpg", "page": "https://commons.wikimedia.org/wiki/File:Mastodontosaurus_spp_DB24.jpg", "kind": "A relative, reconstructed", "cap": "Mastodonsaurus species, related mastodonsaurids", "credit": "Dmitry Bogdanov, CC BY 4.0"}], "Dicroidium shrubs": [{"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/70/Dicroidium_odontopteroides.jpg/500px-Dicroidium_odontopteroides.jpg", "page": "https://commons.wikimedia.org/wiki/File:Dicroidium_odontopteroides.jpg", "kind": "Fossil", "cap": "Dicroidium odontopteroides leaf, Late Triassic", "credit": "Retallack, CC BY-SA 4.0"}, {"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/60/Umkomasia_macleani_reconstruction.jpg/500px-Umkomasia_macleani_reconstruction.jpg", "page": "https://commons.wikimedia.org/wiki/File:Umkomasia_macleani_reconstruction.jpg", "kind": "Reconstruction", "cap": "Reconstruction of the Dicroidium plant (Umkomasia seed organs, Pteruchus pollen organs, Dicroidium leaves)", "credit": "Retallack, CC BY-SA 4.0"}], "Rhexoxylon tree (the Dicroidium plant)": [{"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/70/Dicroidium_odontopteroides.jpg/500px-Dicroidium_odontopteroides.jpg", "page": "https://commons.wikimedia.org/wiki/File:Dicroidium_odontopteroides.jpg", "kind": "Fossil", "cap": "Dicroidium odontopteroides leaf, Late Triassic", "credit": "Retallack, CC BY-SA 4.0"}, {"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/60/Umkomasia_macleani_reconstruction.jpg/500px-Umkomasia_macleani_reconstruction.jpg", "page": "https://commons.wikimedia.org/wiki/File:Umkomasia_macleani_reconstruction.jpg", "kind": "Reconstruction", "cap": "Reconstruction of the Dicroidium plant (Umkomasia seed organs, Pteruchus pollen organs, Dicroidium leaves)", "credit": "Retallack, CC BY-SA 4.0"}], "Neocalamites horsetails": [{"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/73/Neocalamites_merianii.JPG/500px-Neocalamites_merianii.JPG", "page": "https://commons.wikimedia.org/wiki/File:Neocalamites_merianii.JPG", "kind": "Fossil", "cap": "Neocalamites merianii stem fossil", "credit": "Ghedoghedo, CC BY-SA 3.0"}, {"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/62/Equisetites_arenaceus.JPG/500px-Equisetites_arenaceus.JPG", "page": "https://commons.wikimedia.org/wiki/File:Equisetites_arenaceus.JPG", "kind": "Fossil", "cap": "Equisetites arenaceus, a Triassic horsetail", "credit": "Ghedoghedo, CC BY-SA 3.0"}], "Conifers": [{"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7c/Voltzia_heterophylla.jpg/500px-Voltzia_heterophylla.jpg", "page": "https://commons.wikimedia.org/wiki/File:Voltzia_heterophylla.jpg", "kind": "Fossil", "cap": "Voltzia heterophylla, a Triassic conifer shoot", "credit": "Ghedoghedo, CC BY-SA 3.0"}, {"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/39/Tronco_fosilizado.jpg/500px-Tronco_fosilizado.jpg", "page": "https://commons.wikimedia.org/wiki/File:Tronco_fosilizado.jpg", "kind": "Fossil", "cap": "Petrified conifer trunk in Ischigualasto Park", "credit": "Carrizoana, CC BY-SA 4.0"}], "Ginkgophytes": [{"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3f/Sphenobaiera_digitata.jpg/500px-Sphenobaiera_digitata.jpg", "page": "https://commons.wikimedia.org/wiki/File:Sphenobaiera_digitata.jpg", "kind": "Fossil", "cap": "Sphenobaiera digitata leaf fossil", "credit": "Ghedoghedo, CC BY-SA 4.0"}, {"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d3/Ginkgoites_huttoni_img1.jpg/500px-Ginkgoites_huttoni_img1.jpg", "page": "https://commons.wikimedia.org/wiki/File:Ginkgoites_huttoni_img1.jpg", "kind": "Fossil", "cap": "Ginkgoites huttoni leaves (Jurassic)", "credit": "Ghedoghedo, CC BY-SA 3.0"}], "Ischigualasto Provincial Park": [{"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/38/Valle_Pintado_1_-_Parque_Provincial_Ischigualasto.jpg/500px-Valle_Pintado_1_-_Parque_Provincial_Ischigualasto.jpg", "page": "https://commons.wikimedia.org/wiki/File:Valle_Pintado_1_-_Parque_Provincial_Ischigualasto.jpg", "kind": "Landscape", "cap": "Valle Pintado, Ischigualasto Provincial Park", "credit": "Silviaanac, CC BY-SA 4.0"}, {"u": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f3/A_-_Valle_de_la_Luna%2C_el_hongo%2C_San_Juan%2C_Argentina.jpg/500px-A_-_Valle_de_la_Luna%2C_el_hongo%2C_San_Juan%2C_Argentina.jpg", "page": "https://commons.wikimedia.org/wiki/File:A_-_Valle_de_la_Luna,_el_hongo,_San_Juan,_Argentina.jpg", "kind": "Landscape", "cap": "El Hongo rock formation, Valle de la Luna", "credit": "M.Bustos, CC BY-SA 4.0"}]};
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
  const pics0 = PICS[sp.genus] || [], fossil = pics0.find(p => p.kind.startsWith("Fossil")), recon = pics0.find(p => !p.kind.startsWith("Fossil")), pics = fossil && recon ? [fossil, recon] : pics0,   // (a fossil beside a reconstruction, where there are both)
    bw = pics.length > 1 ? 462 : 600; CARD.rects = []; y = 360;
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
const SITE_MA = { pena: 230.2, bochas: 229.5, luna: 228.5 };
const TL_PERIODS = [[298.9, 251.9, "PERMIAN", "PERM."], [251.9, 247.2, "EARLY TRIASSIC", "E. TR."], [247.2, 237, "MIDDLE TRIASSIC", "MID. TR."], [237, 201.4, "LATE TRIASSIC", "LATE TR."], [201.4, 145, "JURASSIC", "JUR."]], TL_RANGE = [264, 192], TL_TICKS = [260, 240, 220, 200];
function drawWhen(g, sp, col) { const R = RANGES[sp.genus] ?? (sp.of ? RANGES[sp.of] : null), x0 = 1036, w = 456, sans = "-apple-system, Helvetica, sans-serif"; let y = 380;
  g.fillStyle = col; g.font = `700 30px ${sans}`; g.fillText("WHEN IT LIVED", x0, y); y += 24;
  if (!R) { g.fillStyle = "#8aa29e"; g.font = `italic 400 26px ${sans}`; cardWrap(g, "Not a species: see the plant or animal it comes from.", x0, y + 34, w, 32, 1540); return; }
  // the scale: 430 to 350 million years ago, left to right, with an arrow running on to today for the lines that survive
  const [ma0, ma1] = TL_RANGE, X = ma => x0 + (ma0 - Math.min(ma0, Math.max(ma1, ma))) / (ma0 - ma1) * (w - 18), tY = y + 4, TH = 132;
  TL_PERIODS.forEach(([a, b, nm, sh], k) => { const xa = X(a), xb = X(b); g.fillStyle = k % 2 ? "rgba(255,255,255,0.11)" : "rgba(255,255,255,0.05)"; g.fillRect(xa, tY, xb - xa, TH);
    g.font = `600 14px ${sans}`; const t = g.measureText(nm).width < xb - xa - 6 ? nm : sh; if (g.measureText(t).width < xb - xa - 4) { g.fillStyle = "#9fb3af"; g.fillText(t, xa + 3, tY + 17); } });
  g.fillStyle = "#7f9a96"; g.font = `400 15px ${sans}`; for (const ma of TL_TICKS) { g.fillRect(X(ma), tY + TH, 1, 6); g.fillText(ma + "", X(ma) - 12, tY + TH + 22); }
  g.fillText("million years ago", x0 + w - 118, tY + TH + 44);
  const bar = (a, b, yy, hh, c, label) => { const xa = X(a), xb = b <= 0 ? x0 + w - 8 : X(b); g.fillStyle = c; g.fillRect(xa, yy, Math.max(4, xb - xa), hh);
    if (b < ma1) { g.beginPath(); g.moveTo(xb, yy - 5); g.lineTo(xb + 9, yy + hh / 2); g.lineTo(xb, yy + hh + 5); g.fill(); }
    if (a > ma0) { g.beginPath(); g.moveTo(xa, yy - 5); g.lineTo(xa - 8, yy + hh / 2); g.lineTo(xa, yy + hh + 5); g.fill(); }
    g.font = `600 16px ${sans}`; const lw = g.measureText(label).width; g.fillStyle = "#e4ecea"; g.fillText(label, Math.max(x0 + 2, Math.min(xa, x0 + w - lw - 4)), yy - 6); };
  if (R.gf) bar(R.gf, R.gl, tY + 50, 9, "rgba(180,200,196,0.55)", R.gl <= 0 ? "its group, on to today" : R.gl < ma1 ? "its group, on past this scale" : "its group");
  bar(R.f, R.l, tY + 92, 16, col, R.l <= 0 ? "it, on to today" : R.l < ma1 ? "it, on past this scale" : "it");
  const hx = X(SITE_MA[SITE_KEY] ?? 230); g.strokeStyle = "#fff3da"; g.lineWidth = 2; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(hx, tY + 24); g.lineTo(hx, tY + TH); g.stroke(); g.setLineDash([]);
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
function weatherStep(dt, el, under, cam) { const h = gameH + (SITE_MA[SITE_KEY] ?? 0) * 3.1;   // (each site its own weather)
  const w = 0.5 + 0.22 * Math.sin(h * 0.29) + 0.17 * Math.sin(h * 0.113 + 1.7) + 0.11 * Math.sin(h * 0.71 + 4.1) + 0.08 - 0.42 * SEASON.dry;   // (the monsoon brings the rain; the dry season almost none)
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
// falling ash: pale grey flakes drifting down around you, slowly; as it falls, everything is coated
const ASHP = (() => { const N = 2500, p = new Float32Array(N * 3); for (let i = 0; i < N; i++) p.set([(Math.random() - 0.5) * 40, Math.random() * 20 - 6, (Math.random() - 0.5) * 40], i * 3);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xc8c6c0, size: 0.035, transparent: true, opacity: 0.85, depthWrite: false }));
  m.frustumCulled = false; m.visible = false; scene.add(m); return m; })();
function seasonStep(dt, cam) { SEASON_U.uDry.value = SEASON.dry; SEASON_U.uAsh.value = SEASON.ash;
  ASHP.visible = SEASON.ashFall > 0; if (SEASON.ashFall > 0) { SEASON.ashFall -= dt; SEASON.ash = Math.min(1, SEASON.ash + dt / 150); ASHP.position.set(cam.x, cam.y, cam.z);
    const a = ASHP.geometry.attributes.position; for (let i = 0; i < a.count; i++) { let y = a.getY(i) - dt * (0.35 + 0.2 * ((i * 7) % 5) / 5), x = a.getX(i) + dt * 0.4 * Math.sin(i + y); if (y < -6) y += 20; a.setXYZ(i, x > 20 ? x - 40 : x, y, a.getZ(i)); } a.needsUpdate = true;
    if (SEASON.ashFall <= 0) say("The ash has stopped falling. It lies over everything, a few millimetres deep; the next rains will wash it into the rivers and the low ground, where layers like it are found in the rocks today.", 10); } }
// a change of season: rivers, ponds and what grows where are worked out again
function setSeason(dry) { SEASON.dry = dry; waterAt = null; waterJob = null; floraAt0 = null; CELLS.clear(); lifeAt = null; rocksAt = null; litterAt = null;
  say(dry ? "The dry season: the rivers have shrunk to threads between bare bars, the ponds are low, the Dicroidium is browning and shedding, and dust hangs in the air. No rain for months." : "The wet season: the summer monsoon. The rivers run full and brown, everything is green, and storms build most afternoons.", 8); }
function startAshFall() { SEASON.ashFall = 150; say("Ash is falling: a volcano far to the west has erupted. A fall like this is rare here - see the card on ash in the rocks. The sky darkens, and a fine grey ash settles on everything.", 10); }
function frame() {
  const dt = Math.min(clock.getDelta(), 0.1), t = clock.elapsedTime, vr = renderer.xr.isPresenting;
  if (started) { clockH = (clockH + dt * ENV.dayH / (DAY_REAL_MIN * 60)) % ENV.dayH; gameH += dt * ENV.dayH / (DAY_REAL_MIN * 60); }
  SEA = (ENV.seaLevel ?? 0) + ENV.tideAmp * Math.sin(clockH / ENV.dayH * Math.PI * 2 * ENV.tidesPerDay + 0.7);   // (inland, the sea is far below: only rivers and ponds)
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
  SOUND.step(dt, null, under, t); netStep(dt); seasonStep(dt, camera.getWorldPosition(V3(0, 0, 0)));
  sun.intensity = 2.5 * ENV.sunL * clampN(el * 3, 0, 1) * att * (1 - 0.8 * Wc); sun.color.setRGB(1, 0.9 - 0.3 * dusk, 0.78 - 0.45 * dusk); hemi.intensity = ((0.12 + 1.0 * day) * (1 - 0.3 * Wc) + 2.5 * Wf) * (under ? 0.5 + 0.5 * att : 1);   // (a lightning flash lights everything)
  const upC = ENV.skyUp.clone().multiplyScalar(0.05 + 0.95 * day), hor = ENV.skyHor.clone().multiplyScalar(0.06 + 0.94 * day).lerp(new THREE.Color(0.95, 0.5, 0.28), dusk * 0.65);
  { const grey = new THREE.Color(0.42, 0.45, 0.48).multiplyScalar(0.08 + 0.92 * day); upC.lerp(grey, Wc * 0.85); hor.lerp(grey.multiplyScalar(1.1), Wc * 0.75); if (Wf > 0) { upC.lerp(new THREE.Color(0.9, 0.92, 1), Wf * 0.7); hor.lerp(new THREE.Color(0.9, 0.92, 1), Wf * 0.7); } }   // cloud, and lightning
  { const dust = SEASON.dry * 0.35, ashS = Math.min(1, SEASON.ashFall / 20) * (SEASON.ashFall > 0 ? 1 : 0); hor.lerp(new THREE.Color(0.86, 0.79, 0.66).multiplyScalar(0.1 + 0.9 * day), dust); upC.lerp(hor, dust * 0.4);   // dry-season dust; falling ash
    const ag = new THREE.Color(0.55, 0.54, 0.52).multiplyScalar(0.1 + 0.9 * day); upC.lerp(ag, ashS * 0.85); hor.lerp(ag, ashS * 0.8); sun.intensity *= 1 - 0.75 * ashS; }
  skyMat.uniforms.up.value.copy(upC); skyMat.uniforms.hor.value.copy(hor); sky.position.copy(rig.position);
  if (under) { const u = new THREE.Color(...SITE.water).multiplyScalar((0.2 + 0.8 * day) * (0.35 + 0.65 * att)); scene.fog.color.copy(u); scene.fog.density = ENV.murk; renderer.setClearColor(u); sky.visible = false; }
  else { scene.fog.color.copy(hor); scene.fog.density = (IS_HEADSET ? 0.00016 : 0.00011) * (1 + 12 * WEATHER.rain + 25 * WEATHER.storm + 3 * SEASON.dry + (SEASON.ashFall > 0 ? 30 : 0)); sky.visible = true; }   // rain closes the view in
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
