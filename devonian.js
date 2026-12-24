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

// ---------- the moment: about 380 million years ago, the Late Devonian (early-middle Frasnian) ----------
// SOURCES: timescale GTS2020 (Frasnian ~382.7-372.2 Ma); O2 ~17-21% (PNAS 2006 and others); CO2 ~500-2,000+ ppm (lycophyte stomatal
// proxy vs GEOCARB models: they disagree); tropical seas ~25 °C early Frasnian (conodont δ18O), Gogo 23-25 °C; day ~22 h (~400 days a
// year: Wells 1963 coral growth lines); Sun ~96.5-97% (Gough 1981 formula); Moon ~375,000 km (~2-3% larger: estimated); a sea-level
// highstand; sky as today. Plants: Archaeopteris gallery forests (to ~24-30 m), lycopsid swamps in deltas (Svalbard Frasnian lycopsid
// forests), declining cladoxylopsids; no seeds, flowers or grass. Land animals: millipedes, scorpions, trigonotarbids, mites, springtails;
// no insects known from the Frasnian; no tetrapods on land as body fossils (trackways ~395 Ma show limbed animals existed). ~8 million
// years before the Kellwasser extinction (~372 Ma). Sites: Gogo (Trinajstic et al. 2022, J. Geol. Soc.), Miguasha (Escuminac Fm),
// Fram Fm (Tiktaalik), Lode (Panderichthys), Scaat Craig; they span about ±5 million years and the page says so.
const ENV = { dateLabel: "about 380 million years ago", siteLabel: "", O2pct: "~18", O2range: "17-21%", CO2ppm: 1000, CO2text: "CO₂ ~500-2,000+ ppm (estimates disagree; today ~420)",
  sunL: 0.967, dayH: 22, moonScale: 1.025, seaT: 25, airT: 27, tideAmp: 1.1, tidesPerDay: 2, startHour: 8,
  murk: 0.09, skyUp: new THREE.Color(0.32, 0.52, 0.86), skyHor: new THREE.Color(0.80, 0.85, 0.88),
  arrival: "", landNote: "Look around: the first forests are rising along the rivers. Walk up to plants and small animals and press E to examine them.", deepNote: "Deeper, darker water." };
// the land's environments, in Devonian dress (the shapes come from the same generator as the Cambrian world)
Object.assign(BIOMES, {
  shoal: ["Sandy shallows", "Warm shallow water over sand."], delta: ["Muddy channel", "Deeper, murkier water over mud."], deep: ["Deep water", "Deeper, darker water."],
  tidal: ["Tidal flats", "Mud and sand flooded and drained twice a day. Along some stretches the shore is sandy, rippled by the currents, with bars offshore; along others it is broad mud flat cut by tidal creeks, its upper reaches drying and cracking in the sun between tides. At the top of the shore the tide leaves a drift line of plant debris, and sometimes dead fish. Small lycopsids and low plants grow at the edges, arthropods leave their trails across the mud, and lobe-finned fishes hunt the creeks at high tide."],
  plain: ["Floodplain", "Drier floodplain between the rivers: patchy low plants and shrubs, early ferns and their relatives, on red and grey soils that roots are only beginning to deepen. No grass and no flowers anywhere: they are more than 250 million years away."],
  desert: ["Dry red plains", "Semi-arid country of the Old Red Sandstone continent: red soils, seasonal stream beds, sparse low plants and bare ground."],
  humid: ["Archaeopteris forest", "The first true forests: Archaeopteris trees up to 24-30 m tall, with conifer-like wood but fern-like leafy sprays, reproducing by spores. Their roots deepened soils and sped up weathering, changing the chemistry of the seas. Under them: leaf litter, fallen logs, and millipedes, scorpions and spider relatives."],
  river: ["River banks", "Rivers lined with ribbons of Archaeopteris forest, lycopsids in the wetter hollows. Lungfish and lobe-finned fishes, some able to gulp air, live in the warm, shallow channels."],
  upland: ["Uplands", "Higher ground with thin soils: mostly bare rock and crusts, a few low plants."] });
// groups and their living relatives
const PL = "Placoderms (armoured fishes)", AC = "Acanthodians", SH = "Chondrichthyes (sharks)", AP = "Actinopterygii (ray-finned fishes)", LF = "Dipnoi (lungfishes)", TP = "Tetrapodomorphs (the 'fishapods')",
  SA = "Other lobe-finned fishes", JL = "Jawless fishes", CD = "Conodonts", CE = "Cephalopods", TR = "Trilobites", CR = "Crustaceans", EU = "Eurypterids (sea scorpions)", BR2 = "Brachiopods & bryozoans",
  CO = "Corals", EC = "Echinoderms (crinoids)", SP2 = "Sponges (stromatoporoids)", MI2 = "Calcimicrobes", LA = "Land arthropods", PT = "Plants", FD = "Things you come upon", AL = "Algae", XI = "Horseshoe crab relatives", BV = "Bivalves";
const MB = "Microbes and algae";
const GROUPS = {
  [MB]: { formal: "cyanobacteria and other microbes, with green algae (not plants)", kin: "Living relatives: microbial mats still grow on tidal flats, in salt marshes and in hot springs.", col: "Colour from living mats: dark olive-green to black; the green algae brighter." },
  "Annelid worms": { formal: "phylum Annelida (segmented worms)", kin: "Living relatives: ragworms, lugworms, earthworms and leeches.", col: "Unknown; what you see, the casts, are the colour of the mud." },
  [PL]: { formal: "class Placodermi (extinct)", kin: "No living members: placoderms died out at the end of the Devonian. They were the first jawed vertebrates to dominate, and among the first with live birth; they sit near the base of all jawed animals, so their nearest living relatives are, in a sense, every shark, bony fish and land vertebrate.", col: "Colour unknown (no Devonian fish colour has been recovered): guessed with a dark back and pale belly, as in most living fish." },
  [AC]: { formal: "Acanthodii, 'spiny sharks' (a grade of early jawed fishes)", kin: "No living members; they are now thought to be early relatives of sharks and rays (stem chondrichthyans).", col: "Colour guessed: silvery, counter-shaded, like small schooling fish today." },
  [SH]: { formal: "class Chondrichthyes", kin: "Living relatives: sharks, rays and chimaeras.", col: "Colour guessed from living sharks: grey above, pale below." },
  [AP]: { formal: "class Actinopterygii", kin: "Living relatives: nearly every fish alive today, over 30,000 species, from goldfish to tuna. Devonian ray-fins were small and few; their great rise came later.", col: "Colour guessed: silvery-olive and counter-shaded." },
  [LF]: { formal: "subclass Dipnoi", kin: "Still alive: six species of lungfish in Africa, South America and Australia; they and the coelacanth are our closest living fish relatives.", col: "Colour guessed from living lungfish: mottled olive-brown." },
  [TP]: { formal: "Tetrapodomorpha (lobe-finned fishes on the line to land vertebrates)", kin: "Living relatives: every amphibian, reptile, bird and mammal, including you. Elpistostegalians like Tiktaalik and Elpistostege had fin bones matching our arm and finger bones.", col: "Colour guessed: mottled browns and olives, for life in weedy shallows." },
  [SA]: { formal: "Sarcopterygii (lobe-finned fishes): onychodonts, porolepiforms, coelacanths", kin: "Living relatives: coelacanths (two species alive today), lungfish and, through the tetrapodomorphs, all land vertebrates.", col: "Colour guessed: dark, mottled, counter-shaded." },
  [JL]: { formal: "jawless fishes (osteostracans, anaspid-like forms)", kin: "Living relatives: lampreys and hagfish; the armoured osteostracans are the closest jawless relatives of jawed vertebrates.", col: "Colour guessed: mud tones." },
  [CD]: { formal: "class Conodonta", kin: "No living members: small eel-like animals with big eyes, known mostly from their tooth-like elements; they are early vertebrates or close to them.", col: "Colour guessed: translucent pale." },
  [CE]: { formal: "class Cephalopoda: ammonoids (goniatites) and nautiloids", kin: "Living relatives: the nautilus, and more distantly squid and octopus. Ammonoids lasted until the dinosaurs died, 66 million years ago.", col: "Colour guessed: living nautiluses have banded shells, so these are banded too." },
  [TR]: { formal: "class Trilobita", kin: "No living members (extinct 252 million years ago); relatives of all arthropods. Phacopid trilobites had big compound eyes with large separate lenses.", col: "Colour guessed: brown, banded." },
  [CR]: { formal: "subphylum Crustacea (phyllocarids, clam shrimp)", kin: "Living relatives: shrimp, crabs, lobsters; phyllocarids still live today (e.g. Nebalia).", col: "Colour guessed: translucent amber." },
  [EU]: { formal: "order Eurypterida", kin: "No living members; their closest living relatives are horseshoe crabs, spiders and scorpions.", col: "Colour guessed: brown, banded." },
  [BR2]: { formal: "phyla Brachiopoda and Bryozoa", kin: "Still alive (brachiopods: ~400 species; bryozoans: thousands), but brachiopods were far more common in the Devonian than today.", col: "Colour guessed: buff to grey shells." },
  [CO]: { formal: "rugose and tabulate corals (Anthozoa), both extinct", kin: "Living relatives: modern stony corals and sea anemones (modern reef corals are a separate, later group).", col: "Colour guessed: living corals take colour from symbiotic algae; these are shown in muted creams and browns." },
  [EC]: { formal: "class Crinoidea (sea lilies)", kin: "Still alive: sea lilies and feather stars; relatives of starfish and sea urchins.", col: "Colour guessed from living crinoids: rust, cream and purple." },
  [SP2]: { formal: "stromatoporoids (extinct reef-building sponges)", kin: "Living relatives: sponges; stromatoporoids were among the main builders of the great Devonian reefs, and were devastated in the Kellwasser extinction.", col: "Colour guessed: cream-grey." },
  [MI2]: { formal: "not animals: calcified microbes (probably cyanobacteria)", kin: "Living relatives: cyanobacteria, which still build mats and stromatolites today.", col: "Colour guessed: dark green-brown when alive." },
  [LA]: { formal: "land arthropods: millipedes (Diplopoda), scorpions (Scorpiones), trigonotarbids", kin: "Living relatives: millipedes and scorpions alive today; trigonotarbids are extinct relatives of spiders.", col: "Colour guessed from living relatives: dark browns." },
  [PT]: { formal: "land plants", kin: "", col: "" },
  [FD]: { formal: "the remains and traces of life: what you stumble on", kin: "", col: "" },
  [AL]: { formal: "green algae: stoneworts (Charophyta)", kin: "Living relatives: stoneworts still grow in fresh and brackish water; they are among the closest algal relatives of land plants.", col: "Colour from living stoneworts: green." },
  [XI]: { formal: "class Merostomata: xiphosurans", kin: "Living relatives: the four species of horseshoe crab, which still come ashore to spawn on tidal beaches; more distantly, spiders and scorpions.", col: "Colour guessed from living horseshoe crabs: olive-brown." },
  [BV]: { formal: "class Bivalvia", kin: "Living relatives: clams, mussels and oysters; living freshwater mussels look much like these.", col: "Colour guessed: dark brown shells, as in living freshwater mussels." } };
const at = (site, dens, depth, more) => ({ [site]: { dens, ...(depth ? { depth } : {}), ...(more || {}) } });
const S = (genus, phylum, hint, plan, o, col, col2, habit, sites, speed, range, alt, text, extra = {}) => ({ genus, phylum, hint, plan, o, col, col2, habit, at: sites, depth: [0.5, 300], dens: 0, speed, range, alt, text, ...extra });
const GO = (d, depth = [1, 60], more) => at("gogo", d, depth, more), MG = (d, depth = [0.6, 20], more) => at("miguasha", d, depth, more), FR = (d, depth = [0.4, 8], more) => at("fram", d, depth, more),
  LD = (d, depth = [0.4, 10], more) => at("lode", d, depth, more), SC2 = (d, depth = [0.3, 6], more) => at("scaat", d, depth, more), both = (...xs) => Object.assign({}, ...xs);
const FAUNA = [
  // --- Gogo reef and basin
  S("Eastmanosteus calliaspis", PL, "a big armoured predator", "fish3", { L: 1.2, armour: "arthrodire", H: 0.17, W: 0.13, head: 0.2, maxAt: 0.25, tail: "epi", tailF: 0.24, tailH: 0.1, d1: [0.5, 0.12, 0.07], pec: [0.31, 0.07], pel: [0.56, 0.05], eye: 0.025, teeth: "blades" }, 0x4a4a48, 0xc8c4b8, "hunt", GO(0.06, [3, 120]), 0.6, 10, [1, 8], "An arthrodire placoderm up to ~1.5 m, the top predator of the Gogo reef: its head and chest were encased in bony armour hinged at the neck, so it could fling its head back to open its jaws, which were sharp bony blades rather than teeth.", { cap: 5 }),
  S("Onychodus jandemarrai", SA, "a tusked lobe-finned predator", "fish3", { L: 0.6, H: 0.15, W: 0.1, head: 0.22, tail: "round", tailF: 0.2, tailH: 0.09, d1: [0.58, 0.07, 0.06, "round"], d2: [0.7, 0.07, 0.06, "round"], anal: [0.7, 0.07, 0.06, "round"], pec: [0.24, 0.11, "lobe"], pel: [0.52, 0.08, "lobe"], lobed: true, scales: "round", mouth: 0.7, teeth: "tusks" }, 0x4e4a3e, 0xc8c0a8, "hunt", GO(0.06, [2, 60]), 0.4, 6, [0.5, 4], "An onychodont, ~0.5 m (perhaps larger), an ambush predator with a whorl of fang-like tusks at the front of its lower jaw; fossils show it ate arthrodires.", { cap: 5 }),
  S("Mcnamaraspis kaprios", PL, "a small armoured predator", "fish3", { L: 0.45, armour: "arthrodire", H: 0.17, W: 0.13, head: 0.2, maxAt: 0.25, tail: "epi", tailF: 0.24, tailH: 0.1, d1: [0.5, 0.12, 0.07], pec: [0.31, 0.07], pel: [0.56, 0.05], eye: 0.025, teeth: "blades" }, 0x5a5448, 0xd0c8b4, "hunt", GO(0.3, [2, 60]), 0.5, 5, [0.5, 6], "An arthrodire up to ~0.5 m, an active predator; Western Australia's state fossil emblem."),
  S("Compagopiscis croucheri", PL, "an armoured fish", "fish3", { L: 0.3, armour: "arthrodire", H: 0.17, W: 0.13, head: 0.2, maxAt: 0.25, tail: "epi", tailF: 0.24, tailH: 0.1, d1: [0.5, 0.12, 0.07], pec: [0.31, 0.07], pel: [0.56, 0.05], eye: 0.025, teeth: "blades" }, 0x5e5848, 0xd0c8b0, "swim", GO(0.4), 0.35, 3, [0.5, 6], "An arthrodire ~30 cm; Gogo fossils preserve its muscles and even its liver."),
  S("Holonema westolli", PL, "a tall-bodied armoured fish", "fish3", { L: 0.7, armour: "arthrodire", H: 0.24, W: 0.13, head: 0.18, maxAt: 0.25, tail: "epi", tailF: 0.24, tailH: 0.1, d1: [0.5, 0.12, 0.07], pec: [0.31, 0.07], pel: [0.56, 0.05], eye: 0.025, teeth: "blades" }, 0x54503e, 0xc8c0a8, "swim", GO(0.2), 0.2, 3, [0.2, 2], "A deep-bodied arthrodire ~0.5-1 m, perhaps a bottom feeder sifting sediment."),
  S("Incisoscutum ritchiei", PL, "an armoured fish, sometimes pregnant", "fish3", { L: 0.3, armour: "arthrodire", H: 0.17, W: 0.13, head: 0.2, maxAt: 0.25, tail: "epi", tailF: 0.24, tailH: 0.1, d1: [0.5, 0.12, 0.07], pec: [0.31, 0.07], pel: [0.56, 0.05], eye: 0.025, teeth: "blades" }, 0x5a5444, 0xd0c8ae, "swim", GO(0.25), 0.3, 3, [0.5, 5], "An arthrodire ~30 cm: fossils with embryos inside, and males with claspers, show internal fertilization."),
  S("Rolfosteus canningensis", PL, "a long-snouted armoured fish", "fish3", { L: 0.25, armour: "arthrodire", H: 0.12, W: 0.13, head: 0.2, maxAt: 0.25, tail: "epi", tailF: 0.24, tailH: 0.1, d1: [0.5, 0.12, 0.07], pec: [0.31, 0.07], pel: [0.56, 0.05], eye: 0.025, snout: 0.16, teeth: "blades" }, 0x5a5a50, 0xd4d0c4, "swim", GO(0.2), 0.4, 4, [1, 8], "A streamlined camuropiscid arthrodire with a long tubular snout, swimming in open water."),
  S("Materpiscis attenboroughi", PL, "a small shell-crushing placoderm", "fish3", { L: 0.28, armour: "arthrodire", H: 0.2, W: 0.13, head: 0.2, maxAt: 0.25, tail: "epi", tailF: 0.24, tailH: 0.1, d1: [0.5, 0.12, 0.07], pec: [0.31, 0.07], pel: [0.56, 0.05], eye: 0.04, teeth: "blades" }, 0x5e5240, 0xcec4a8, "swim", GO(0.08, [2, 30]), 0.2, 2, [0.2, 1.5], "A ptyctodont ~28 cm that crushed shells on the reef slope. The fossil, named for David Attenborough, holds an embryo attached by an umbilical cord: the oldest known live birth."),
  S("Mimipiscis toombsi", AP, "a small ray-finned fish", "fish3", { L: 0.18, H: 0.17, W: 0.08, head: 0.22, tail: "epi", tailF: 0.22, tailH: 0.13, d1: [0.56, 0.12, 0.09], anal: [0.6, 0.12, 0.08], pec: [0.22, 0.1], pel: [0.47, 0.07], scales: "rhomb", scaleSize: 0.025, eye: 0.03, mouth: 0.75, teeth: "small", toothSize: 0.003 }, 0x6a6a56, 0xe0e0d4, "swim", GO(3, [1, 60]), 0.4, 3, [0.5, 8], "An early ray-finned fish ~20 cm, common in schools; its stomach held conodont animals.", { cap: 60 }),
  S("Moythomasia durgaringa", AP, "a small ray-finned fish", "fish3", { L: 0.15, H: 0.22, W: 0.08, head: 0.22, tail: "epi", tailF: 0.22, tailH: 0.13, d1: [0.56, 0.12, 0.09], anal: [0.6, 0.12, 0.08], pec: [0.22, 0.1], pel: [0.47, 0.07], scales: "rhomb", scaleSize: 0.025, eye: 0.03, mouth: 0.75, teeth: "small", toothSize: 0.003 }, 0x6e6a54, 0xe4e0d0, "swim", GO(2), 0.35, 3, [0.5, 8], "A small ray-finned fish 10-20 cm."),
  S("Gogonasus andrewsae", TP, "a lobe-finned fish lurking on the reef", "fish3", { L: 0.35, H: 0.16, W: 0.1, head: 0.23, tail: "epi", tailF: 0.2, tailH: 0.1, d1: [0.55, 0.07, 0.06, "round"], d2: [0.68, 0.07, 0.06, "round"], anal: [0.68, 0.07, 0.06, "round"], pec: [0.24, 0.11, "lobe"], pel: [0.5, 0.08, "lobe"], lobed: true, scales: "rhomb", scaleSize: 0.03, eye: 0.03, teeth: "fangs" }, 0x5a503a, 0xc8b898, "swim", GO(0.08, [1, 25]), 0.15, 2, [0.2, 1], "A tetrapodomorph 30-40 cm that lurked on the reef; a large spiracle on its head may have let it gulp air, and its fin bones show the beginnings of a limb."),
  S("Griphognathus whitei", LF, "a long-snouted lungfish", "fish3", { L: 0.5, H: 0.15, W: 0.09, head: 0.22, tail: "epi", tailF: 0.2, tailH: 0.09, d1: [0.5, 0.06, 0.05, "round"], d2: [0.62, 0.16, 0.07, "long"], anal: [0.7, 0.06, 0.05, "round"], pec: [0.23, 0.12, "leaf"], pel: [0.5, 0.1, "leaf"], lobed: true, scales: "round", mottle: true, mouth: 0.3, snout: 0.1, mouthLow: true, nose: 0.38 }, 0x5a5440, 0xc0b494, "swim", GO(0.15, [1, 40]), 0.15, 2, [0.1, 0.8], "A lungfish with a long, duck-like snout for probing the bottom; Gogo has more kinds of lungfish than any other site of its age."),
  S("Chirodipterus australis", LF, "a shell-crushing lungfish", "fish3", { L: 0.4, H: 0.19, W: 0.09, head: 0.22, tail: "epi", tailF: 0.2, tailH: 0.09, d1: [0.5, 0.06, 0.05, "round"], d2: [0.62, 0.16, 0.07, "long"], anal: [0.7, 0.06, 0.05, "round"], pec: [0.23, 0.12, "leaf"], pel: [0.5, 0.1, "leaf"], lobed: true, scales: "round", mottle: true, mouth: 0.3, mouthLow: true, nose: 0.38 }, 0x5e5642, 0xc4b898, "swim", GO(0.2, [1, 40]), 0.15, 2, [0.1, 0.8], "A lungfish with crushing tooth plates."),
  S("Gogoselachus lingyuani", SH, "an early shark", "fish3", { L: 0.3, H: 0.13, W: 0.1, head: 0.2, nose: 0.8, tail: "shark", tailF: 0.25, tailH: 0.13, d1: [0.4, 0.1, 0.09], d2: [0.62, 0.08, 0.07], pec: [0.24, 0.14], pel: [0.52, 0.07], eye: 0.025, mouth: 0.4, teeth: "small", toothSize: 0.004, skull: false }, 0x5a5e60, 0xd8dcdc, "swim", GO(0.05), 0.5, 4, [1, 6], "An early shark ~30 cm, its cartilage skeleton partly preserved: a glimpse of how shark skeletons began."),
  S("Montecaris gogoensis", CR, "a swimming shrimp-like crustacean", "arthropod", { L: 0.08, W: 0.025, segs: 8, shell: true, antennae: 0.3, tail: 0.15 }, 0xb08a60, 0xe8d0b0, "swim", GO(4, [1, 80]), 0.1, 2, [0.5, 6], "A phyllocarid crustacean 5-15 cm in a folded carapace; bivalved arthropods like it make up a quarter of all Gogo fossils.", { cap: 60 }),
  S("Adelophthalmus waterstoni", EU, "a small sea scorpion", "eurypterid", { L: 0.1 }, 0x6e5034, 0xc89c70, "crawl", GO(0.1, [1, 20]), 0.03, 1, 0, "A eurypterid ~10 cm, its muscles preserved: a relative of horseshoe crabs and scorpions."),
  S("Manticoceras", CE, "a coiled-shell swimmer", "ammonoid", { D: 0.1 }, 0xc8b490, 0x8a6a4a, "swim", both(GO(1.5, [2, 120]), MG(0.05, [3, 20])), 0.1, 3, [1, 10], "A goniatite ammonoid, the shell ~2-30 cm across: the index fossil of the Frasnian. It swam by jet propulsion, buoyant on gas in its shell chambers.", { bands: true }),
  S("Orthocone nautiloid", CE, "a straight-shelled cephalopod", "nautiloid", { L: 0.5 }, 0xc0a880, 0x7a5a3a, "swim", GO(0.3, [3, 120]), 0.15, 4, [1, 10], "A nautiloid with a long straight cone-shaped shell, a predator of the open water.", { bands: true, cap: 8 }),
  S("Conodont animal", CD, "a little eel with big eyes", "fish3", { L: 0.04, eel: true, H: 0.07, W: 0.04, head: 0.08, tail: "round", tailF: 0.25, tailH: 0.05, eye: 0.06, mouth: 0.2, skull: false }, 0xd8d0c0, 0xece8e0, "swim", GO(5, [1, 120]), 0.12, 2, [0.5, 10], "An eel-like animal 1-5 cm with large eyes; its tooth-like elements are among the most common fossils of the Paleozoic and are used to date the rocks.", { cap: 60 }),
  S("Phacops", TR, "a big-eyed trilobite", "trilobite", { L: 0.05 }, 0x6a5238, 0xb89a72, "crawl", both(GO(0.8, [2, 40], { reef: -1 }), LD(0.2)), 0.008, 0.5, 0, "A phacopid trilobite 3-6 cm with big compound eyes of separate large lenses; it could roll up into a ball. No Frasnian phacopid survived the Kellwasser extinction.", { bands: true }),
  S("Actinostroma", SP2, "a domed reef sponge", "stromatoporoid", { H: 0.4 }, 0xd8d0b8, 0xa89c84, "sessile", GO(6, [1, 25], { reef: 1 }), 0, 0, 0, "A stromatoporoid, a reef-building sponge that grew lumpy domes and sheets, layer on layer: with calcified microbes, the main builder of the Gogo reefs.", { cap: 60 }),
  S("Stachyodes", SP2, "a branching reef sponge thicket", "bush", { H: 0.3, n: 6 }, 0xd0c8b0, 0xa09078, "sessile", GO(4, [1, 15], { reef: 1 }), 0, 0, 0, "A branching stromatoporoid forming finger-like thickets on the reef flat.", { cap: 60 }),
  S("Phillipsastrea", CO, "a colonial coral", "tabulate", { H: 0.25 }, 0xc8b08a, 0x8a7458, "sessile", GO(2, [2, 25], { reef: 1 }), 0, 0, 0, "A colonial rugose coral; corals were secondary reef builders here."),
  S("Disphyllum", CO, "a horn coral", "horncoral", { H: 0.08 }, 0xc8a880, 0x8a6a4a, "sessile", GO(3, [2, 30]), 0, 0, 0, "A rugose coral, its polyps in horn-shaped cups."),
  S("Alveolites", CO, "a tabulate coral", "tabulate", { H: 0.18 }, 0xd0b890, 0x9a8060, "sessile", GO(2, [2, 25], { reef: 1 }), 0, 0, 0, "A tabulate coral colony of fine tubes."),
  S("Crinoid", EC, "a sea lily on a long stalk", "crinoid", { H: 0.7 }, 0xa86a4a, 0xd8b090, "sessile", GO(3, [4, 60], { reef: -1 }), 0, 0, 0, "A crinoid (sea lily): a cup of feathery arms on a stalk up to ~1 m, catching food from the current; they formed meadows on the reef slopes."),
  S("Atrypa", BR2, "a ribbed brachiopod", "brachiopod", { L: 0.03 }, 0xb8a888, 0x8a7a5a, "sessile", both(GO(4, [2, 50]), LD(1)), 0, 0, 0, "An atrypid brachiopod: brachiopods were among the most common shelled animals on Devonian seafloors."),
  S("Renalcis", MI2, "clotted microbial lumps", "clot", { H: 0.15 }, 0x5a5a50, 0x8a8678, "sessile", GO(8, [1, 25], { reef: 1 }), 0, 0, 0, "Calcified microbes in clotted lumps: together with cement, they made much of the reef's bulk.", { cap: 60 }),
  // --- Miguasha estuary
  S("Eusthenopteron foordi", TP, "a big lobe-finned predator", "fish3", { L: 1.2, H: 0.16, W: 0.1, head: 0.21, tail: "tri", tailF: 0.17, tailH: 0.11, d1: [0.52, 0.07, 0.07, "round"], d2: [0.66, 0.07, 0.07, "round"], anal: [0.66, 0.07, 0.065, "round"], pec: [0.22, 0.11, "lobe"], pel: [0.5, 0.08, "lobe"], lobed: true, scales: "round", eye: 0.018, mouth: 0.75, teeth: "fangs" }, 0x5a5440, 0xc8c0a0, "hunt", both(MG(0.2), FR(0.1)), 0.5, 6, [0.3, 3], "A tristichopterid up to ~1.5-1.8 m, a fast lunging predator, and one of the most studied fossil fish: the bones of its fins are the same bones as in our arms and legs.", { cap: 6 }),
  S("Elpistostege watsoni", TP, "a flat-headed 'fishapod'", "fish3", { L: 1.5, flatHead: true, eyesTop: true, H: 0.09, W: 0.12, head: 0.26, tail: "round", tailF: 0.2, tailH: 0.06, pec: [0.27, 0.14, "lobe"], pel: [0.56, 0.08, "lobe"], scales: "round", mottle: true, mouth: 0.8, teeth: "fangs" }, 0x5a5038, 0xc0b090, "hunt", MG(0.0015, [0.5, 4]), 0.15, 3, [0.05, 0.4], "An elpistostegalian 1.57 m long. It is very rare: only a handful of specimens are known, one of them the complete fish described in 2020, whose fin skeleton has bones matching our finger bones, the closest a fish has come to a hand. You may swim a long time before you meet one.", { cap: 2 }),
  S("Bothriolepis canadensis", PL, "a box-armoured fish with jointed arms", "fish3", { L: 0.35, armour: "antiarch", H: 0.12, W: 0.13, head: 0.12, maxAt: 0.2, tail: "epi", tailF: 0.22, tailH: 0.09, d1: [0.56, 0.1, 0.075], box: 0.5, arm: 0.17, flatBelly: true, eye: 0.018 }, 0x6a5e48, 0xc8bca0, "crawl", MG(3), 0.05, 1.5, 0, "An antiarch placoderm 30-40 cm, the most abundant big fish here (thousands of fossils): its front body was a bony box, with jointed, armoured 'arms' instead of pectoral fins, and it grazed the bottom.", { cap: 40, capBig: 140, agg: 12, aggSay: 12, aggText: "Bothriolepis in dozens, crowding the bottom here. It is far the commonest fish at Miguasha, known from thousands of specimens. Why they would gather like this (to feed, to spawn) is guesswork; what the rocks show is how many there were." }),
  S("Scaumenacia curta", LF, "a lungfish", "fish3", { L: 0.45, H: 0.21, W: 0.09, head: 0.22, tail: "epi", tailF: 0.2, tailH: 0.09, d1: [0.5, 0.06, 0.05, "round"], d2: [0.62, 0.16, 0.07, "long"], anal: [0.7, 0.06, 0.05, "round"], pec: [0.23, 0.12, "leaf"], pel: [0.5, 0.1, "leaf"], lobed: true, scales: "round", mottle: true, mouth: 0.3, mouthLow: true, nose: 0.38 }, 0x5a5440, 0xc0b494, "swim", MG(0.5), 0.15, 2, [0.1, 0.8], "A lungfish 40-50 cm feeding on the bottom. Lungfish have lungs as well as gills, and like living lungfish it probably rose now and then to gulp air: watch for one going up to the surface.", { air: true }),
  S("Fleurantia denticulata", LF, "a long-bodied lungfish", "fish3", { L: 0.5, H: 0.12, W: 0.09, head: 0.22, tail: "epi", tailF: 0.2, tailH: 0.09, d1: [0.46, 0.1, 0.05, "long"], d2: [0.62, 0.16, 0.07, "long"], anal: [0.7, 0.06, 0.05, "round"], pec: [0.23, 0.12, "leaf"], pel: [0.5, 0.1, "leaf"], lobed: true, scales: "round", mottle: true, mouth: 0.3, snout: 0.06, mouthLow: true, nose: 0.38 }, 0x5e5642, 0xc4b898, "swim", MG(0.04), 0.15, 2, [0.1, 0.8], "A rarer, long-snouted lungfish about 50 cm long; it too probably rose to gulp air.", { air: true }),
  S("Quebecius quebecensis", SA, "a porolepiform predator", "fish3", { L: 0.5, H: 0.15, W: 0.1, head: 0.22, tail: "epi", tailF: 0.2, tailH: 0.1, d1: [0.58, 0.07, 0.06, "round"], d2: [0.7, 0.06, 0.06, "round"], anal: [0.7, 0.06, 0.06, "round"], pec: [0.24, 0.14, "lobe"], pel: [0.53, 0.08, "lobe"], lobed: true, scales: "round", scaleSize: 0.035, mouth: 0.75, teeth: "fangs" }, 0x4e4a3a, 0xbcb098, "hunt", MG(0.05), 0.3, 4, [0.2, 2], "A porolepiform lobe-finned predator."),
  S("Miguashaia bureaui", SA, "an early coelacanth", "fish3", { L: 0.4, H: 0.24, W: 0.09, head: 0.24, tail: "epi", tailF: 0.22, tailH: 0.14, d1: [0.42, 0.1, 0.1], d2: [0.6, 0.08, 0.08, "round"], anal: [0.63, 0.08, 0.08, "round"], pec: [0.26, 0.11, "lobe"], pel: [0.5, 0.09, "lobe"], lobed: true, scales: "round", eye: 0.03, teeth: "small", toothSize: 0.003 }, 0x3e4a54, 0xbcc4c8, "swim", MG(0.02), 0.2, 2, [0.3, 2], "An early coelacanth ~40 cm: coelacanths survive today, a 'living fossil' line."),
  S("Cheirolepis canadensis", AP, "an early ray-finned predator", "fish3", { L: 0.35, H: 0.16, W: 0.08, head: 0.22, tail: "epi", tailF: 0.22, tailH: 0.13, d1: [0.56, 0.12, 0.09], anal: [0.6, 0.12, 0.08], pec: [0.22, 0.1], pel: [0.47, 0.07], scales: "rhomb", scaleSize: 0.02, eye: 0.022, mouth: 0.75, teeth: "small", toothSize: 0.003 }, 0x5e5e4c, 0xdcdccc, "hunt", MG(0.4), 0.35, 3, [0.3, 3], "An early ray-finned fish 25-50 cm, a predator with small diamond-shaped scales."),
  S("Plourdosteus canadensis", PL, "an armoured predator of the estuary", "fish3", { L: 0.45, armour: "arthrodire", H: 0.17, W: 0.13, head: 0.2, maxAt: 0.25, tail: "epi", tailF: 0.24, tailH: 0.1, d1: [0.5, 0.12, 0.07], pec: [0.31, 0.07], pel: [0.56, 0.05], eye: 0.025, teeth: "blades" }, 0x5a5448, 0xd0c8b4, "hunt", MG(0.04), 0.4, 4, [0.3, 3], "The only arthrodire placoderm at Miguasha, ~0.3-0.6 m."),
  S("Triazeugacanthus affinis", AC, "a tiny spiny-finned fish, in schools", "fish3", { L: 0.06, H: 0.18, W: 0.08, head: 0.22, tail: "epi", tailF: 0.24, tailH: 0.12, d1: [0.6, 0.1, 0.08], anal: [0.62, 0.08, 0.06], pec: [0.24, 0.1], pel: [0.48, 0.06], spines: true, eye: 0.04, skull: false }, 0x8a8a7a, 0xe8e8e0, "swim", MG(8, [0.5, 15]), 0.25, 2, [0.3, 3], "An acanthodian a few cm long, every fin fronted by a spine; thousands of fossils, many young, suggest the estuary was a nursery.", { cap: 80, capBig: 260, agg: 10, aggSay: 20, juv: true, aggText: "A nursery: hundreds of tiny young acanthodians. Most Triazeugacanthus fossils at Miguasha are young, some only larvae, which is why the estuary is thought to have been a nursery where they grew up in sheltered water." }),
  S("Diplacanthus", AC, "a spiny-finned fish", "fish3", { L: 0.12, H: 0.26, W: 0.08, head: 0.27, tail: "epi", tailF: 0.24, tailH: 0.12, d1: [0.34, 0.08, 0.08], d2: [0.62, 0.08, 0.07], inter: 2, anal: [0.62, 0.08, 0.06], pec: [0.24, 0.1], pel: [0.48, 0.06], spines: true, eye: 0.04, skull: false }, 0x7a7a6a, 0xe0e0d4, "swim", MG(1), 0.25, 2, [0.3, 3], "An acanthodian ~10-15 cm."),
  S("Euphanerops longaevus", JL, "a small jawless eel-like fish", "fish3", { L: 0.1, eel: true, H: 0.08, W: 0.045, head: 0.12, tail: "hypo", tailF: 0.2, tailH: 0.08, anal: [0.52, 0.26, 0.03, "long"], gills: 15, eye: 0.02, mouth: 0.2, skull: false }, 0x6a645a, 0xd0ccc0, "swim", MG(4), 0.15, 1.5, [0.1, 1.5], "A jawless, anaspid-like fish ~10 cm: over 3,500 fossils.", { cap: 60 }),
  S("Escuminaspis laticeps", JL, "a jawless fish with a shield-shaped head", "fish3", { L: 0.08, armour: "osteo", H: 0.12, W: 0.12, head: 0.36, tail: "epi", tailF: 0.25, tailH: 0.12, d1: [0.6, 0.12, 0.08], pec: [0.34, 0.12], flatBelly: true }, 0x5e5848, 0xbcb498, "crawl", MG(0.6), 0.03, 0.8, 0, "An osteostracan 5-10 cm with a horseshoe-shaped bony head shield, living on the bottom."),
  S("Asmusia membranacea", CR, "a clam shrimp", "brachiopod", { L: 0.008 }, 0xa89070, 0xd8c8a8, "crawl", MG(2), 0.002, 0.2, 0, "A clam shrimp: a small crustacean in a two-valved shell, living today in temporary pools."),
  // more of Miguasha's fishes: some of the strangest to modern eyes
  S("Homalacanthus concinnus", AC, "a small fish bristling with long spines", "fish3", { L: 0.12, H: 0.21, W: 0.08, head: 0.22, tail: "epi", tailF: 0.26, tailH: 0.12, d1: [0.36, 0.07, 0.05], d2: [0.64, 0.07, 0.05], anal: [0.66, 0.06, 0.05], pec: [0.24, 0.08], pel: [0.48, 0.05], spines: true, spineL: 2.8, inter: 1, eye: 0.04, skull: false }, 0x7a7a68, 0xe0ddd0, "swim", MG(0.8), 0.3, 2, [0.3, 3], "An acanthodian about 10-15 cm long. Its shape is much like a small modern fish's; what is different is a stiff bony spine in front of every fin, some of them long, and a skin of tiny square scales. Acanthodians, the 'spiny sharks', were early relatives of sharks, and none survives."),
  S("Endeiolepis aneri", JL, "an eel-like jawless fish with long belly fins", "fish3", { L: 0.15, eel: true, H: 0.09, W: 0.05, head: 0.12, tail: "hypo", tailF: 0.22, tailH: 0.08, anal: [0.3, 0.42, 0.035, "long"], gills: 12, eye: 0.02, mouth: 0.2, skull: false }, 0x5e584c, 0xc8c2b0, "swim", MG(0.4), 0.15, 1.5, [0.1, 1.5], "A jawless, anaspid-like fish about 15 cm long, with long fin-folds along its belly and a tail bent downward: a sucker-mouthed relative of lampreys rather than of any fish with jaws."),
  S("Holoptychius jarviki", SA, "a deep-bodied lobe-finned fish with great round scales", "fish3", { L: 0.6, H: 0.19, W: 0.11, head: 0.2, tail: "epi", tailF: 0.2, tailH: 0.11, d1: [0.6, 0.07, 0.06, "round"], d2: [0.72, 0.06, 0.06, "round"], anal: [0.72, 0.06, 0.06, "round"], pec: [0.24, 0.15, "lobe"], pel: [0.53, 0.08, "lobe"], lobed: true, scales: "round", scaleSize: 0.06, mouth: 0.75, teeth: "fangs" }, 0x4e4a3a, 0xbcb098, "hunt", MG(0.05), 0.25, 3, [0.2, 2], "A porolepiform, a lobe-finned predator, known from Miguasha. Holoptychius is famous for its very large, rounded scales, ridged and thick with bone; its teeth were folded inside like a labyrinth, as in the first land vertebrates.", { cap: 6 }),
  S("Levesquaspis patteni", JL, "a jawless fish with a horned head shield", "fish3", { L: 0.1, armour: "osteo", H: 0.11, W: 0.11, head: 0.4, tail: "epi", tailF: 0.25, tailH: 0.12, d1: [0.62, 0.12, 0.08], pec: [0.36, 0.12], flatBelly: true }, 0x5a5444, 0xb8ae94, "crawl", MG(0.3), 0.03, 0.8, 0, "An osteostracan about 10 cm long: a jawless fish whose head was a single bony shield, horned at the back corners, with its eyes on top. Osteostracans are the closest jawless relatives of jawed vertebrates."),
  // stoneworts, and invertebrates that lived in waters like these (not found at Miguasha, where few invertebrates are preserved)
  S("Stoneworts (charophytes)", AL, "underwater green whorls", "charophyte", { H: 0.35 }, 0x4e7a3a, 0x30502a, "sessile", MG(3, [0.3, 3]), 0, 0, 0, "Stoneworts: green algae with whorls of branchlets at each joint, growing in meadows on the bottom of fresh and brackish water. Their fossils go back to the Silurian; none has been found at Miguasha, but an estuary like this would have suited them.", { cap: 35 }),
  S("Adelophthalmus-type eurypterid", EU, "a sea scorpion", "eurypterid", { L: 0.14 }, 0x6e5034, 0xc89c70, "crawl", MG(0.12, [0.5, 6]), 0.03, 1, 0, "A eurypterid (sea scorpion) about 14 cm long. Adelophthalmus and its relatives lived in brackish and fresh water from the Devonian onward. Miguasha has only rare eurypterid fragments, not identified to genus; small ones like this are the commonest kind in estuaries of the time.", { bands: true, cap: 8 }),
  S("Hallipterus-type sea scorpion", EU, "a metre-long sea scorpion, rare", "stylonurid", { L: 1.2 }, 0x6a5634, 0xa48a5c, "crawl", both(MG(0.006, [0.3, 4]), LD(0.01, [0.3, 4])), 0.04, 2, 0, "A giant: a sea scorpion over a metre long, walking slowly over the bottom of the shallows and raking the mud with the spiny front legs for worms, small crustaceans and debris. It is rare. The best-known of its kind, Hallipterus excelsior, lived at this very time (Frasnian) in the rivers of the Catskill delta in New York and Pennsylvania; the Lode delta in Latvia has fragments of an unnamed eurypterid estimated at about 1 m, and Miguasha rare fragments of large ones.", { cap: 4 }),
  S("Horseshoe crab relative", XI, "a small horseshoe-shaped crawler", "xiphosuran", { L: 0.07 }, 0x5e5236, 0xa89870, "crawl", MG(0.25, [0.3, 4]), 0.01, 0.6, 0, "A small xiphosuran a few cm long, a relative of today's horseshoe crabs. Devonian ones, such as Kasibelinurus (known from Australia and Pennsylvania), lived in shallow, often brackish water; none is known from Miguasha.", { cap: 15 }),
  S("Archanodon-type mussel", BV, "a mussel half-buried in the sand", "mussel", { L: 0.08 }, 0x3e3628, 0x7a6a50, "burrow", MG(1.2, [0.3, 4]), 0, 0, 0, "A freshwater mussel, half-buried, filtering the water. Archanodon, from Late Devonian river and lake rocks (the Old Red Sandstone, the Catskills), is one of the earliest freshwater bivalves and is sometimes found in its own burrows; it is not known from Miguasha.", { bury: 0.45, cap: 30 }),
  // --- Fram rivers (Tiktaalik)
  S("Tiktaalik roseae", TP, "the famous 'fishapod'", "fish3", { L: 1.8, flatHead: true, eyesTop: true, H: 0.09, W: 0.14, head: 0.26, tail: "round", tailF: 0.2, tailH: 0.06, pec: [0.27, 0.14, "lobe"], pel: [0.56, 0.08, "lobe"], scales: "round", mottle: true, mouth: 0.8, teeth: "fangs" }, 0x5a4e36, 0xbcac8a, "hunt", FR(0.03, [0.3, 3]), 0.12, 3, [0.02, 0.3], "Tiktaalik, 1.25-2.75 m: a fish with a flat crocodile-like head, a mobile neck (no other fish has one), lungs and spiracles for gulping air, and sturdy fins with wrist-like joints for propping itself up in the shallows. Found in 2004 by searching rocks of just the right age.", { cap: 3 }),
  S("Qikiqtania wakei", TP, "a smaller elpistostegalian", "fish3", { L: 0.7, flatHead: true, eyesTop: true, H: 0.09, W: 0.12, head: 0.26, tail: "round", tailF: 0.2, tailH: 0.06, pec: [0.27, 0.14, "lobe"], pel: [0.56, 0.08, "lobe"], scales: "round", mottle: true, mouth: 0.8, teeth: "fangs" }, 0x5e5238, 0xc0b090, "swim", FR(0.05, [0.5, 6]), 0.2, 3, [0.2, 1.5], "A relative of Tiktaalik under 1 m, apparently an open-water swimmer, its fins better for paddling than propping."),
  S("Laccognathus embryi", SA, "a big-mouthed bottom ambusher", "fish3", { L: 1.6, H: 0.1, W: 0.1, head: 0.22, tail: "epi", tailF: 0.2, tailH: 0.1, d1: [0.58, 0.07, 0.06, "round"], d2: [0.7, 0.06, 0.06, "round"], anal: [0.7, 0.06, 0.06, "round"], pec: [0.24, 0.14, "lobe"], pel: [0.53, 0.08, "lobe"], lobed: true, scales: "round", scaleSize: 0.05, mouth: 0.75, flatHead: true, teeth: "fangs" }, 0x4a4436, 0xb8ac90, "hunt", FR(0.06, [0.5, 6]), 0.1, 3, [0.02, 0.3], "A porolepiform ~1.5-1.8 m that lay on the bottom and ambushed prey with an enormous mouth.", { cap: 3 }),
  S("Holoptychius bergmanni", SA, "a porolepiform", "fish3", { L: 0.8, H: 0.19, W: 0.1, head: 0.22, tail: "epi", tailF: 0.2, tailH: 0.1, d1: [0.58, 0.07, 0.06, "round"], d2: [0.7, 0.06, 0.06, "round"], anal: [0.7, 0.06, 0.06, "round"], pec: [0.24, 0.14, "lobe"], pel: [0.53, 0.08, "lobe"], lobed: true, scales: "round", scaleSize: 0.05, mouth: 0.75, teeth: "fangs" }, 0x4e4a3a, 0xbcb098, "hunt", both(FR(0.2), SC2(0.2)), 0.25, 3, [0.2, 2], "A porolepiform lobe-finned predator with big rounded scales."),
  S("Asterolepis", PL, "a box-armoured bottom grazer", "fish3", { L: 0.4, armour: "antiarch", H: 0.12, W: 0.13, head: 0.12, maxAt: 0.2, tail: "epi", tailF: 0.22, tailH: 0.09, d1: [0.56, 0.1, 0.075], box: 0.5, arm: 0.09, flatBelly: true, eye: 0.018 }, 0x6a5e48, 0xc8bca0, "crawl", both(FR(1), LD(1)), 0.04, 1.5, 0, "An antiarch placoderm grazing the river bottom."),
  S("Bothriolepis", PL, "a box-armoured fish", "fish3", { L: 0.3, armour: "antiarch", H: 0.12, W: 0.13, head: 0.12, maxAt: 0.2, tail: "epi", tailF: 0.22, tailH: 0.09, d1: [0.56, 0.1, 0.075], box: 0.5, arm: 0.17, flatBelly: true, eye: 0.018 }, 0x665a44, 0xc4b89c, "crawl", both(FR(1), SC2(1), GO(0.05)), 0.05, 1.5, 0, "An antiarch placoderm, found from Gogo to Scotland to the Arctic: the most widespread placoderm of all."),
  // --- Lode (Panderichthys) and Scaat Craig
  S("Panderichthys rhombolepis", TP, "a flat-headed shallow-water fish", "fish3", { L: 1.1, flatHead: true, eyesTop: true, H: 0.09, W: 0.12, head: 0.26, tail: "round", tailF: 0.2, tailH: 0.06, pec: [0.27, 0.14, "lobe"], pel: [0.56, 0.08, "lobe"], scales: "round", mottle: true, mouth: 0.8, teeth: "fangs" }, 0x5a5038, 0xc0b090, "hunt", LD(0.08, [0.4, 4]), 0.15, 3, [0.02, 0.3], "A tetrapodomorph ~1 m with a flat head and eyes on top, built for the shallow muddy channels of the delta: a step toward Tiktaalik.", { cap: 4 }),
  S("Laccognathus panderi", SA, "a big-mouthed ambusher", "fish3", { L: 0.9, H: 0.1, W: 0.1, head: 0.22, tail: "epi", tailF: 0.2, tailH: 0.1, d1: [0.58, 0.07, 0.06, "round"], d2: [0.7, 0.06, 0.06, "round"], anal: [0.7, 0.06, 0.06, "round"], pec: [0.24, 0.14, "lobe"], pel: [0.53, 0.08, "lobe"], lobed: true, scales: "round", scaleSize: 0.05, mouth: 0.75, flatHead: true, teeth: "fangs" }, 0x4a4436, 0xb8ac90, "hunt", LD(0.08), 0.1, 3, [0.02, 0.3], "A porolepiform ambush predator of the Baltic deltas."),
  S("Elginerpeton pancheni", TP, "an early limbed animal", "fish3", { L: 1.5, flatHead: true, eyesTop: true, H: 0.09, W: 0.12, head: 0.26, tail: "round", tailF: 0.2, tailH: 0.06, pec: [0.27, 0.14, "lobe"], pel: [0.56, 0.08, "lobe"], scales: "round", mottle: true, mouth: 0.8, teeth: "fangs" }, 0x524a34, 0xb8a888, "hunt", SC2(0.01, [0.3, 3]), 0.1, 3, [0.02, 0.3], "An early tetrapod ~1.5 m, known only from fragments of jaws and limbs: one of the first animals with legs rather than fins (shown here with lobe-fin proportions, since its body is unknown).", { cap: 1 }),
  // --- land animals (on land, near you)
  S("Zanclodesmus willetti", LA, "a millipede", "millipede", { L: 0.04 }, 0x3a2a1e, 0x6a5038, "crawl", both(at("miguasha", 6, [-40, 0], { land: 1 }), at("fram", 4, [-40, 0], { land: 1 }), at("scaat", 2, [-40, 0], { land: 1 }), at("lode", 3, [-40, 0], { land: 1 })), 0.01, 0.4, 0, "A millipede a few cm long: millipedes were among the first animals on land, eating rotting plant litter.", { cap: 30 }),
  S("Petaloscorpio bureaui", LA, "a scorpion", "scorpion", { L: 0.05 }, 0x3e2e22, 0x7a6048, "crawl", both(at("miguasha", 0.5, [-40, 0], { land: 1 }), at("fram", 0.4, [-40, 0], { land: 1 }), at("scaat", 0.3, [-40, 0], { land: 1 })), 0.01, 0.5, 0, "A scorpion a few cm long, a predator in the leaf litter.", { cap: 10 }),
  S("Trigonotarbid", LA, "a spider-like arachnid", "arthropod", { L: 0.015, W: 0.012, segs: 5, head: 0.4, taper: 0.3 }, 0x2e241c, 0x5a4838, "crawl", both(at("miguasha", 2, [-40, 0], { land: 1 }), at("fram", 2, [-40, 0], { land: 1 }), at("lode", 1, [-40, 0], { land: 1 })), 0.008, 0.3, 0, "A trigonotarbid 1-2 cm: an extinct relative of spiders, without silk spinners.", { cap: 20 }),
  S("Centipede", LA, "a fast, many-legged hunter", "centipede", { L: 0.05 }, 0x6a4a2a, 0xb08050, "crawl", both(at("miguasha", 0.6, [-40, 0], { land: 1 }), at("fram", 0.5, [-40, 0], { land: 1 })), 0.03, 0.8, 0, "A centipede, a predator with poison fangs, hunting in the litter. Devonian centipedes are known from Gilboa, New York (Devonobius, about 385 million years old) and earlier; none is known from Miguasha.", { cap: 10 }),
  S("Seed shrimps (ostracods)", CR, "a cloud of tiny crustaceans", "swarm", { L: 0.3 }, 0xa89a78, 0xc8bc9a, "swim", both(MG(1.5, [0.3, 6]), FR(1.5, [0.3, 4]), LD(1.5, [0.3, 4]), at("scaat", 1, [0.3, 4])), 0.04, 1, [0.1, 1.2], "Seed shrimps: crustaceans 1-3 mm long inside a two-valved shell like a seed, swimming with their feelers - drifting clouds of them in the shallows. Not preserved at Miguasha, but certain to have been there: their shells are among the commonest fossils of Devonian waters, salt and fresh.", { cap: 12, sizeNote: "each 1-3 mm" }),
  S("Mites and springtails", LA, "tiny animals in the litter", "litterbugs", { L: 0.4 }, 0x6a2c1c, 0x8a8478, "crawl", both(at("miguasha", 3, [-40, 0], { land: 1 }), at("fram", 3, [-40, 0], { land: 1 }), at("lode", 2, [-40, 0], { land: 1 }), at("scaat", 1.5, [-40, 0], { land: 1 })), 0.002, 0.1, 0, "Mites under a millimetre and springtails of 1-2 mm, living in the litter, eating fungi and rotting plants (and, some of the mites, each other). Not preserved at Miguasha, but known from other Devonian sites: you will only just see them.", { cap: 24, sizeNote: "each 0.5-2 mm" }),
  S("Burrowing worms", "Annelid worms", "worm casts and burrows on the mud", "wormcasts", { L: 0.5 }, 0x6e6456, 0x1c1a16, "sessile", both(at("miguasha", 2.5, [-40, 0], { land: 1 }), at("fram", 1.5, [-40, 0], { land: 1 }), at("lode", 2.5, [-40, 0], { land: 1 })), 0, 0, 0, "You do not see the worms: they are down in their burrows, swallowing mud for the food in it. You see their doorsteps: coiled casts of mud and the open mouths of burrows across the flats. Their bodies are not preserved at Miguasha, but burrows like these are common in Devonian tidal-flat rocks.", { cap: 30, maxH: 1.2, sizeNote: "casts 2-3 cm" }),
  S("Attercopus-type arachnid", LA, "a tiny spider relative", "attercopus", { L: 0.01 }, 0x8c4a2a, 0xd8a47c, "crawl", both(at("miguasha", 1, [-40, 0], { land: 1 }), at("fram", 1, [-40, 0], { land: 1 })), 0.008, 0.3, 0, "A tiny spider relative that could make silk but had no spinnerets like a true spider's: Attercopus, from Gilboa, New York (about 386 million years old). True spiders came later.", { cap: 12 })];
FAUNA.forEach((s, k) => s.k = k * 7.3);
// the plants
const FLORA = [
  { genus: "Archaeopteris", phylum: PT, hint: "a tall tree with fern-like branches", role: "canopy", size: [0.45, 1.25, 1.3], plan: "archaeopteris", o: { H: 22 }, col: 0x8a7a66, col2: 0x5e5042, habit: "sessile", variants: 3, dens: 0.45, cap: 3500, biomes: { humid: 1, river: 1.4, plain: 0.12, tidal: 0.03, desert: 0.01, upland: 0.08 }, at: { miguasha: 1.3, fram: 1, lode: 0.12, scaat: 0.7, gogo: 0.02 },
    text: "Archaeopteris, the first modern tree: up to 24-30 m, a single straight trunk of conifer-like wood (known as Callixylon) up to 1.5 m across, and a crown of branches, longest at the bottom (reconstructions differ in detail: this one follows Retallack's, in tiers, the leafy branch systems arching down at their edges and leafy shoots hanging beneath). Each branch carries its leaves in one flat, frond-like system - side branches in two rows, and on them small wedge- to fan-shaped leaves 1-3 cm long - which is why it was first taken for a fern. It reproduced by spores, not seeds (a progymnosperm), and shed whole branch systems, which carpet the ground beneath it. The most common plant fossil at Miguasha; it formed the first forests, often nearly single-species stands along rivers and coasts." },
  { genus: "Tree lycopsid (Protolepidodendropsis-type)", phylum: PT, band: [0.75, 999], hint: "a scaly-stemmed tree of wet ground", role: "wet", plan: "lycopsid", o: { H: 3.5 }, col: 0x56683a, col2: 0x4c4a32, habit: "sessile", variants: 2, dens: 1.2, cap: 4000, wet: true, biomes: { tidal: 1, humid: 1.4, river: 1.1, plain: 0.5 }, at: { lode: 2.4, fram: 0.4, miguasha: 0.06, scaat: 0.05 },
    text: "A tree lycopsid 2-4 m tall, its trunk only 8-10 cm wide on a flared base, covered in a spiral pattern of diamond-shaped leaf bases about a centimetre across, with small leaves near the top, where it forks. In the Svalbard fossil forest such trunks stood only 15-20 cm apart. In some equatorial wetlands and deltas (as in the Frasnian lycopsid forests of Svalbard) these, not Archaeopteris, made the forest. Relatives of today's clubmosses and quillworts." },
  { genus: "Small lycopsids", phylum: PT, band: [0.75, 999], hint: "small leafy stems in wet places", role: "wet", plan: "lycopsid", o: { H: 1.6 }, col: 0x4e6230, col2: 0x4a4a2e, habit: "sessile", variants: 2, dens: 2, cap: 4000, wet: true, biomes: { tidal: 0.8, humid: 0.5, river: 0.8, plain: 0.1 }, at: { miguasha: 0.6, fram: 1, lode: 1, scaat: 0.5, gogo: 0.05 },
    text: "Small lycopsids in the wet places: relatives of clubmosses, with stems clothed in tiny leaves." },
  { genus: "Cladoxylopsid", phylum: PT, hint: "a palm-like tree", plan: "cladoxylopsid", variants: 2, role: "gap", o: { H: 8 }, col: 0x5a6a34, col2: 0x6a5a3c, habit: "sessile", dens: 0.12, cap: 600, biomes: { humid: 0.5, river: 0.8, plain: 0.3 }, at: { miguasha: 1, fram: 1, lode: 0.5, scaat: 0.6, gogo: 0.1 },
    text: "A cladoxylopsid (like Eospermatopteris/Wattieza): a palm-like tree about 8-10 m tall, its trunk swollen at the foot, with a crown of branches dividing into fingers covered in fine twiglets, and no true leaves. These were the trees of the oldest known forests (Gilboa, New York, about 385 million years ago); they were giving way to Archaeopteris by now, but cladoxylopsids lived on into the Late Devonian. None is known from Miguasha itself." },
  { genus: "Early fern-like plants", phylum: PT, hint: "a clump of finely divided fronds", role: "gap", plan: "fern", o: { H: 0.9 }, col: 0x4e5a2c, col2: 0x46402a, habit: "sessile", variants: 2, dens: 3, cap: 5000, biomes: { humid: 1, river: 1, plain: 0.25, tidal: 0.2 }, at: { miguasha: 1, fram: 1, lode: 0.6, scaat: 0.6, gogo: 0.1 },
    text: "Early fern-like plants with divided fronds, growing in the forest shade and on damp ground: relatives of the ferns and horsetails, still primitive." },
  { genus: "Psilophyton-type plants", phylum: PT, hint: "clumps of leafless green stems", role: "gap", plan: "psilophyte", o: { H: 0.5 }, col: 0x6a8a3a, col2: 0x5a6a30, habit: "sessile", dens: 2.5, cap: 6000, biomes: { plain: 1, tidal: 0.6, river: 0.5, humid: 0.2, desert: 0.25, upland: 0.55 }, at: { miguasha: 0.8, fram: 0.8, lode: 0.6, scaat: 1, gogo: 0.3 },
    text: "Clumps of leafless, forking green stems: the old style of land plant, from before leaves and trees, now a relict on open ground. No grass existed: this patchy, stemmy cover, with bare soil between, was the 'meadow' of the Devonian." },
  { genus: "Shrubby progymnosperm", phylum: PT, hint: "a small woody bush", role: "gap", plan: "shrub", o: { H: 1.5 }, col: 0x5a5034, col2: 0x463a2a, habit: "sessile", variants: 2, dens: 0.25, cap: 2000, biomes: { plain: 1, river: 0.5, humid: 0.3, desert: 0.3, upland: 0.5 }, at: { miguasha: 1, fram: 1, lode: 0.5, scaat: 1, gogo: 0.2 },
    text: "A small woody shrub (an aneurophyte progymnosperm), relatives of Archaeopteris; they declined sharply during the Frasnian." },
  { genus: "Mosses and liverworts", phylum: PT, yOff: 0.01, band: [0.75, 999], hint: "green cushions on damp ground", role: "wet", plan: "moss", o: { H: 0.15 }, col: 0x4a6430, col2: 0x34481f, habit: "sessile", dens: 2, cap: 4000, wet: true, biomes: { humid: 1.2, river: 1.2, tidal: 0.8, plain: 0.2 }, at: { miguasha: 1, fram: 1, lode: 1.2, scaat: 0.5, gogo: 0.2 },
    text: "Cushions of mosses and liverworts on damp ground: almost certainly everywhere, though they hardly fossilize." },
  { genus: "Microbial mats and green algae", phylum: MB, yOff: 0.005, band: [0.2, 1.4], hint: "a slimy skin on the upper flats", plan: "moss", o: { H: 0.12 }, col: 0x3a4228, col2: 0x2a3020, habit: "sessile", dens: 3, cap: 3000, wet: true, biomes: { tidal: 2, river: 0.4 }, at: { miguasha: 1, fram: 1, lode: 1.2, scaat: 0.6, gogo: 1 },
    text: "Films of cyanobacteria, other microbes and green algae binding the mud of the upper flats into a tough, slimy, wrinkled skin, which curls and cracks as it dries between tides. Not preserved at Miguasha itself, but the wrinkled surfaces they leave are found in tidal-flat rocks of every age." },
  { genus: "Fallen log", phylum: PT, hint: "a fallen trunk", role: "canopy", plan: "log", o: { L: 9 }, col: 0x5a4430, col2: 0x4a3828, habit: "sessile", dens: 0.15, cap: 1500, biomes: { humid: 1, river: 1 }, at: { miguasha: 1, fram: 1, lode: 0.3, scaat: 0.6, gogo: 0.05 },
    text: "A fallen Archaeopteris trunk. Logs of its wood (Callixylon) up to 1.5 m across are found as fossils; decay by fungi, millipedes and other small animals returned it to the soil." },
  { genus: "Prototaxites", phylum: PT, hint: "a tall branchless trunk", plan: "prototaxites", o: { H: 7 }, col: 0xb8b0a0, col2: 0x8a8070, habit: "sessile", dens: 0.004, cap: 100, biomes: { plain: 1, river: 0.5, desert: 0.5 }, at: { miguasha: 1, fram: 1, lode: 1, scaat: 1, gogo: 1 },
    text: "Prototaxites: a branchless trunk-like organism up to ~8 m tall, the tallest living thing on land before trees. Long thought to be a giant fungus; recent work questions even that, so its kinship is uncertain. It was rare by now and soon gone." },
  { genus: "Small horsetail relatives", phylum: PT, hint: "jointed stems with whorls of leaves", band: [0.9, 999], role: "wet", plan: "sphenopsid", o: { H: 0.9 }, col: 0x4e6a30, col2: 0x3e5226, habit: "sessile", variants: 2, dens: 0.6, cap: 3000, biomes: { tidal: 0.4, river: 1, humid: 0.8, plain: 0.2 }, at: { miguasha: 1, fram: 1, lode: 1, scaat: 0.6 },
    text: "Small sphenopsids: jointed green stems with a whorl of narrow, forked leaves at each joint, the forerunners of horsetails. Fossils like them are known from Middle and Late Devonian rocks elsewhere; they are shown here as plausible plants of the wet margins." },
  { genus: "Barinophyton-type plant", phylum: PT, hint: "stems hung with bead-like spikes", band: [0.9, 999], role: "wet", plan: "barinophyton", o: { H: 0.7 }, col: 0x5a6a34, col2: 0x4e4a2e, habit: "sessile", variants: 2, dens: 0.25, cap: 1500, biomes: { river: 1, humid: 0.5, tidal: 0.2, plain: 0.3 }, at: { miguasha: 1, fram: 0.6, lode: 0.5, scaat: 0.5 },
    text: "A barinophyte: a strange small plant of the Late Devonian, its spore-bearing spikes long, flattened chains with the spore sacs in two rows, like strings of beads. What it is related to is uncertain (perhaps the lycopsids). Not recorded at Miguasha; shown as a plausible plant of the time." },
  { genus: "Archaeopteris, young", phylum: PT, hint: "a young tree", plan: "archaeopteris", o: { H: 6, young: true }, col: 0x8a7a66, col2: 0x5e5042, habit: "sessile", variants: 2, role: "gap", size: [0.4, 1.2, 1], dens: 0.18, cap: 1500, biomes: { humid: 1, river: 1.2, plain: 0.1 }, at: { miguasha: 1.3, fram: 1, scaat: 0.7, lode: 0.12, gogo: 0.02 },
    text: "A young Archaeopteris. A natural forest has trees of every age: where an old tree falls and lets the light in, saplings crowd up to take its place, and only a few will reach the canopy." },
  { genus: "Archaeopteris, an old giant", phylum: FD, hint: "an enormous tree", find: true, near: 14, plan: "archaeopteris", o: { H: 30, giant: true }, col: 0x8a7a66, col2: 0x5a4c3e, habit: "sessile", role: "canopy", size: [0.95, 1.05, 1], dens: 0.0015, cap: 60, biomes: { humid: 1, river: 1 }, at: { miguasha: 1, fram: 1, scaat: 1 },
    text: "An old giant, about 30 m tall, its trunk 1.5 m across at the foot. Fossil trunks of Archaeopteris wood (called Callixylon) reach that size, so trees like this stood in these forests, but they were few: most trees were younger and smaller. Some Callixylon wood shows growth rings, a sign that it grew in seasons." },
  { genus: "A dead tree, still standing", phylum: FD, hint: "a dead tree", plan: "snag", o: { H: 18 }, col: 0x9a948a, col2: 0x6a6258, habit: "sessile", variants: 2, role: "canopy", size: [0.6, 1.3, 1], dens: 0.025, cap: 600, biomes: { humid: 1, river: 1, plain: 0.2 }, at: { miguasha: 1, fram: 1, scaat: 1, lode: 0.2 },
    text: "A dead Archaeopteris, its bark weathered grey and its top broken off. Dead wood already fed a whole community: fungi rotting it, and mites, millipedes and other small animals living in it, returning it to the soil." },
  { genus: "A fallen giant", phylum: FD, hint: "a great fallen tree", find: true, near: 12, plan: "windthrow", o: { H: 4, L: 22 }, col: 0x5e5042, habit: "sessile", role: "canopy", size: [0.8, 1.1, 1], yOff: 0, dens: 0.0015, cap: 60, biomes: { humid: 1, river: 1 }, at: { miguasha: 1, fram: 1, scaat: 1 },
    text: "A big tree thrown down by a storm, its roots torn up with the soil. Archaeopteris had deep, spreading roots like a modern tree's: fossil root systems at Cairo, New York (a little older, about 386 million years) spread several metres around each trunk (Stein et al. 2020). Roots like these broke up rock and built the first deep soils, and the weathering they caused may have changed the chemistry of the seas." },
  { genus: "A log jam", phylum: FD, hint: "trunks piled up by a flood", find: true, near: 10, plan: "logjam", variants: 3, o: { L: 10 }, col: 0x3c3226, habit: "sessile", size: [0.8, 1.2, 1], yOff: -0.25, dens: 0.1, cap: 120, riverEdge: true, biomes: { river: 1, humid: 1, plain: 1 }, at: { miguasha: 1, fram: 1, lode: 0.4, scaat: 0.8 },
    text: "A heap of trunks the river dropped where its current slackened, on the inside of a bend: whole Archaeopteris trees carried down in a flood, stripped of their branches, now lying half in the water and rotting. Pale streaks are white rot: fungi digesting the wood (fungal threads are preserved in fossil Archaeopteris wood). Jams like this shelter small fish, and on the bank they are the home of millipedes, mites and spider relatives. Floods like the ones that piled them also washed the plant debris found in the Miguasha rocks into the estuary." },
  { genus: "A fertile branch of Archaeopteris", phylum: FD, hint: "a fallen branch with tiny beads", find: true, near: 4, plan: "fertile", o: { H: 0.2 }, col: 0x7a5a36, col2: 0x5a4228, habit: "sessile", role: "canopy", yOff: 0.01, dens: 0.01, cap: 150, biomes: { humid: 1, river: 1 }, at: { miguasha: 1, fram: 1, scaat: 1 },
    text: "A fertile branch, fallen from the canopy: among its leaves, rows of spore sacs (sporangia), each a millimetre or two long (drawn a little larger here so you can see them). Archaeopteris made spores of two sizes, small microspores and much bigger megaspores. This heterospory was a step toward the seed, which it did not yet have." },
  { genus: "The drift line", phylum: FD, hint: "debris at the top of the shore", plan: "wrack", o: { H: 0.3 }, col: 0x5e4a34, col2: 0x4a3a28, habit: "sessile", wet: true, band: [0.85, 1.5], yOff: 0, dens: 0.35, cap: 600, biomes: { tidal: 1 }, at: { miguasha: 1, fram: 0.6, scaat: 0.5 },
    text: "The drift line: at the top of the shore the tide leaves what the rivers brought down, Archaeopteris branch systems shed whole and broken wood. In the Miguasha rocks, Archaeopteris debris washed into the estuary is by far the commonest plant fossil; much of what is known of these forests comes from it." },
  { genus: "A stranded Bothriolepis", phylum: FD, hint: "a dead fish on the shore", find: true, near: 5, plan: "carcass", o: { H: 0.2, sp: "Bothriolepis canadensis", up: true }, habit: "sessile", wet: true, band: [0.3, 1.45], yOff: 0, dens: 0.05, cap: 200, biomes: { tidal: 1 }, at: { miguasha: 1 },
    text: "A dead Bothriolepis, stranded by the tide and lying on its back, its armoured arms spread. Bothriolepis canadensis is the commonest fish at Miguasha, with thousands of specimens, and many fish there are found complete and articulated: buried quickly in fine mud before scavengers and decay could break them apart." },
  { genus: "A stranded Eusthenopteron", phylum: FD, hint: "a big dead fish on the shore", find: true, near: 6, plan: "carcass", o: { H: 0.3, sp: "Eusthenopteron foordi" }, habit: "sessile", wet: true, band: [0.3, 1.45], yOff: 0, dens: 0.005, cap: 30, biomes: { tidal: 1 }, at: { miguasha: 1 },
    text: "A dead Eusthenopteron on the mud. Eusthenopteron foordi is one of the best-known fossil fishes in the world, from many complete Miguasha specimens: its whole skeleton, down to the bones of its fins (the same bones as in your arm), was worked out from them." },
  { genus: "A bed of dead fish", phylum: FD, hint: "many dead fish together", find: true, near: 8, plan: "massdeath", o: { H: 0.3 }, habit: "sessile", wet: true, band: [0.2, 1.3], yOff: 0, dens: 0.0012, cap: 20, biomes: { tidal: 1 }, at: { miguasha: 1 },
    text: "Dozens of fish dead together, most of them Bothriolepis. Some beds in the Miguasha rocks hold many complete fish. How so many died at once is not settled: stranding as the water fell, water short of oxygen, or a sudden change in its saltiness are all possibilities, and different beds may have different causes." },
  { genus: "An arthropod trackway", phylum: FD, hint: "a line of tiny footprints", find: true, near: 4, plan: "trackway", o: { H: 0.05 }, col: 0x2a241c, col2: 0x2a241c, habit: "sessile", wet: true, band: [0.2, 1.6], yOff: 0.002, dens: 0.03, cap: 200, biomes: { tidal: 1 }, at: { miguasha: 1, fram: 1, lode: 1, scaat: 1 },
    text: "A trail across the mud: two rows of small footprints and, here and there, a line dragged by a tail. Trackways like this are common on Devonian shorelines. Arthropods made them (perhaps a eurypterid, a crustacean or an early land arthropod), and who made any one trail is usually unknown." }];
function findStart() {   // a beach: dry land a little above the water, with the water within ~200 m; you face it
  for (let r = 0; r < 80000; r += 250) { const n = Math.max(1, Math.round(r / 250 * 6)); for (let q = 0; q < n; q++) { const a = q / n * 6.283, x = r * Math.cos(a), z = r * Math.sin(a), h = baseH(x, z);
      if (h < 0.4 || h > 4) continue; for (let k = 0; k < 16; k++) { const b = k / 16 * 6.283; if (baseH(x + Math.cos(b) * 150, z + Math.sin(b) * 150) < -2 && baseH(x + Math.cos(b) * 60, z + Math.sin(b) * 60) < 0.6) return { x, z, yaw: Math.atan2(-Math.cos(b), -Math.sin(b)) }; } } }
  return { x: 0, z: 0, yaw: -Math.PI / 2 }; }
let START = { x: 0, z: 0, yaw: 0 };

// ---------- the places, all within about ±5 million years of 380 Ma ----------
let DENS_X = 2;
const BIOMES0 = JSON.parse(JSON.stringify(BIOMES));
const SITES = {
  miguasha: { name: "Miguasha estuary, Quebec", where: "Gaspé, Quebec, Canada · then the south-east coast of Euramerica, in the tropics", age: "middle Frasnian, ~380 (to ~375) Ma",
    g: { gravel: [0.56, 0.55, 0.51], bedrock: [0.47, 0.46, 0.42], soil: [0.47, 0.46, 0.40], dryLand: [0.53, 0.48, 0.41], sandLand: [0.62, 0.58, 0.48], stony: 0.5, outcrop: 0.7,
      // grey-green muds and silts in a basin among the Acadian mountains; cobbles of grey limestone and dark volcanic rock washed out of
      // the conglomerate below (Fleurant Fm); no red - the red rocks above Miguasha are Carboniferous (research summarised in the cards)
      rocks: [[0.60, 0.59, 0.56], [0.34, 0.33, 0.32], [0.46, 0.49, 0.43], [0.55, 0.54, 0.49]],
      ox: 0, oz: 0, wetBias: 0.12, carbonate: false, deep: 0.6, mud: [0.40, 0.38, 0.32], sand: [0.62, 0.56, 0.44], stroma: false, reef: false },
    swell: 0.45, shallow: [0.17, 0.16, 0.09], deep: [0.05, 0.13, 0.13], 
    water: [0.16, 0.25, 0.20], murk: 0.09, seaT: 25, traces: 0.8, tubes: 0.4, sky: [[0.32, 0.52, 0.86], [0.80, 0.85, 0.88]],
    zones: { shoal: ["The estuary shallows", "Brackish, tidal water where a river meets the sea; the bottom is sand and mud. Here Bothriolepis grazes in thousands, Eusthenopteron hunts, and schools of tiny acanthodians shelter."], delta: ["The estuary channel", "The deeper, murkier channel of the estuary."], deep: ["The outer estuary", "Deeper water toward the open sea."] },
    arrival: "You arrive on the bank of a warm tropical estuary, about 380 million years ago, in what will become Quebec. Behind you rise the first forests: Archaeopteris trees up to 25 m tall, conifer-like trunks with fern-like leaves. In the brackish water ahead swim the fish of Miguasha: box-armoured Bothriolepis in thousands, the big lobe-finned predator Eusthenopteron, lungfish, an early coelacanth, schools of spiny acanthodians, and, very rarely, Elpistostege, a fish with finger bones. Walk the shore and the forest and keep your eyes open: there are things to come upon." },
  gogo: { name: "Gogo reef, Western Australia", where: "Kimberley, Western Australia · then the margin of Gondwana, ~30°S", age: "late Givetian-early Frasnian, ~384-382 Ma (a little older)",
    g: { gravel: [0.74, 0.70, 0.62], bedrock: [0.74, 0.70, 0.62], wetSand: [0.70, 0.66, 0.56], soil: [0.70, 0.64, 0.54], dryLand: [0.74, 0.62, 0.50], sandLand: [0.82, 0.76, 0.64], stony: 1, outcrop: 1, rocky: 0.7,
      // islands of old, hard quartzite and phyllite that the reefs grew round: rocky shores, sea stacks, flat slabby quartzite cobbles, quartz sand
      rocks: [[0.82, 0.78, 0.70], [0.78, 0.66, 0.58], [0.44, 0.47, 0.42], [0.72, 0.70, 0.64]],
      ox: 120, oz: -80, wetBias: -0.45, carbonate: true, deep: 3, mud: [0.30, 0.30, 0.28], sand: [0.88, 0.85, 0.76], stroma: false, reef: true },
    swell: 0.9, shallow: [0.08, 0.3, 0.3], deep: [0.01, 0.09, 0.2], 
    water: [0.08, 0.34, 0.46], murk: 0.035, seaT: 24, traces: 0.6, tubes: 0.3, sky: [[0.32, 0.52, 0.86], [0.80, 0.85, 0.88]],
    zones: { shoal: ["The reef and reef flat", "Clear, warm water over the reef: lumpy cream-grey domes of stromatoporoid sponges, finger thickets, crusts of calcified microbes, corals: part of a barrier reef system 1,400 km long."], delta: ["The fore-reef slope", "The reef front drops steeply down a slope of rubble and crinoid meadows into the basin."], deep: ["The Gogo basin", "Hundreds of metres deep and stagnant at the bottom: dead fish sank into black mud and were sealed in stone nodules, preserving even muscles and embryos."] },
    deepNote: "You are over the Gogo basin: its deep water had little or no oxygen at the bottom. The fish lived higher up, near the reef.",
    arrival: "You arrive on a dry, rocky shore of ancient Precambrian rock on the edge of Gondwana (today's Western Australia), almost bare of plants, beside one of the great barrier reefs of the Devonian, 1,400 km long, built by stromatoporoid sponges and microbes rather than modern corals. In the clear water: armoured placoderms like the 1.5 m predator Eastmanosteus, tusked Onychodus, lungfish, early sharks, coiled ammonoids, and Materpiscis, the oldest known mother. (This site is a little older, ~383 Ma.)" },
  fram: { name: "Fram rivers (Tiktaalik), Arctic Canada", where: "Ellesmere Island, Nunavut, Canada · then the north of Euramerica, near the equator", age: "Frasnian, ~375 Ma (loosely dated; a little younger)",
    g: { gravel: [0.62, 0.55, 0.45], bedrock: [0.62, 0.54, 0.44], wetMud: [0.36, 0.33, 0.28], soil: [0.52, 0.42, 0.34], dryLand: [0.60, 0.40, 0.31], sandLand: [0.70, 0.62, 0.48], stony: 0.5, outcrop: 0.5, calcrete: 0.5,
      // red and green floodplain silts between buff channel sandstones, with lime nodules (calcrete) in the soils
      rocks: [[0.72, 0.64, 0.50], [0.55, 0.35, 0.29], [0.47, 0.50, 0.42], [0.80, 0.77, 0.68]],
      ox: 300, oz: 40, wetBias: 0.1, carbonate: false, deep: 0.25, mud: [0.38, 0.36, 0.30], sand: [0.60, 0.54, 0.42], stroma: false, reef: false },
    swell: 0.12, shallow: [0.16, 0.15, 0.09], deep: [0.08, 0.12, 0.09], 
    water: [0.18, 0.25, 0.18], murk: 0.13, seaT: 24, traces: 0.6, tubes: 0.2, sky: [[0.32, 0.52, 0.86], [0.80, 0.85, 0.88]],
    zones: { shoal: ["Shallow river channels", "Warm, shallow, fresh water in streams winding across a coastal floodplain: the world of Tiktaalik. (The water here is drawn as broad channels and backwaters.)"], delta: ["The river", "Deeper fresh water in the main channels."], deep: ["Deep channel", "The deepest water of the river system."] },
    arrival: "You arrive on a tropical floodplain in what is now the Canadian Arctic. Streams wind through forests of Archaeopteris and lycopsid wetlands. In the warm shallows lurks Tiktaalik, a 2 m fish with a neck, lungs and wrist-like fins; with it the huge-mouthed ambusher Laccognathus, Holoptychius, Eusthenopteron and armoured Bothriolepis. (This site is a little younger, ~375 Ma.)" },
  lode: { name: "Lode delta, Latvia", where: "Gauja river, Latvia · then the Baltic part of Euramerica, in the tropics", age: "early Frasnian, ~380-383 Ma",
    g: { gravel: [0.66, 0.63, 0.52], bedrock: [0.62, 0.60, 0.52], wetSand: [0.64, 0.61, 0.50], wetMud: [0.30, 0.30, 0.29], soil: [0.64, 0.61, 0.51], dryLand: [0.68, 0.64, 0.52], sandLand: [0.74, 0.70, 0.58], stony: 0.05, outcrop: 0.1,
      // a tidal delta of pale yellowish-grey sand with lenses of dark grey clay: no gravel at all
      rocks: [[0.36, 0.36, 0.35], [0.68, 0.65, 0.54]],
      ox: -200, oz: 60, wetBias: 0.18, carbonate: false, deep: 0.35, mud: [0.42, 0.40, 0.34], sand: [0.64, 0.58, 0.46], stroma: false, reef: false },
    swell: 0.2, shallow: [0.17, 0.16, 0.1], deep: [0.07, 0.11, 0.1], 
    water: [0.18, 0.26, 0.22], murk: 0.14, seaT: 25, traces: 0.7, tubes: 0.3, sky: [[0.32, 0.52, 0.86], [0.80, 0.85, 0.88]],
    zones: { shoal: ["Tidal delta channels", "Shallow, murky, brackish channels of a delta, littered with plant debris: the home of Panderichthys."] },
    arrival: "You arrive in a tropical delta of tidal channels on the Baltic coast of Euramerica, its wetlands forested not by Archaeopteris but by tree lycopsids a few metres tall, as in the Frasnian lycopsid forests known from Svalbard. In the shallow, murky, plant-strewn water lives Panderichthys, a 1 m flat-headed fish with eyes on top of its head, a step on the way to Tiktaalik; with it porolepiform ambushers and armoured antiarchs." },
  scaat: { name: "Scaat Craig rivers, Scotland", where: "near Elgin, Scotland · then the Old Red Sandstone continent (Euramerica)", age: "late Frasnian, ~375 Ma (a little younger)",
    g: { gravel: [0.58, 0.43, 0.37], bedrock: [0.58, 0.38, 0.31], wetSand: [0.60, 0.44, 0.36], wetMud: [0.42, 0.30, 0.25], soil: [0.60, 0.38, 0.30], dryLand: [0.70, 0.40, 0.29], sandLand: [0.72, 0.48, 0.36], stony: 1.3, outcrop: 1, calcrete: 1,
      // the Old Red Sandstone: red, grey and yellow pebbly sandstones and conglomerates, rounded pebbles of granite, gneiss, greywacke and
      // schist brought down from the Caledonian mountains, and whitish calcrete crusts in the dry soils
      rocks: [[0.62, 0.35, 0.27], [0.74, 0.64, 0.44], [0.72, 0.60, 0.56], [0.56, 0.55, 0.53], [0.38, 0.39, 0.37], [0.86, 0.83, 0.75]],
      ox: 77, oz: 190, wetBias: -0.32, carbonate: false, deep: 0.2, mud: [0.46, 0.34, 0.28], sand: [0.70, 0.52, 0.40], stroma: false, reef: false },
    swell: 0.1, shallow: [0.2, 0.17, 0.1], deep: [0.09, 0.11, 0.08], 
    water: [0.22, 0.25, 0.18], murk: 0.12, seaT: 24, traces: 0.5, tubes: 0.2, sky: [[0.32, 0.52, 0.86], [0.80, 0.85, 0.88]],
    zones: { shoal: ["River channel", "A sandy, pebbly river channel in the red Old Red Sandstone country."] },
    arrival: "You arrive by a river on the semi-arid Old Red Sandstone continent, in what will be Scotland: red soils and mostly bare ground with patchy low plants, and forest only in ribbons along the rivers. In the river live armoured Bothriolepis, the big-scaled porolepiform Holoptychius, and Elginerpeton, one of the first animals with legs, known only from fragments. (This site is a little younger, ~375 Ma.)" } };
let SITE_KEY = "miguasha", SITE = SITES.miguasha;
let applySite = function (key) { SITE_KEY = key; SITE = SITES[key]; SG.rocky = 0; SG.calcrete = 0; Object.assign(SG, SITE.g);
  ENV.siteLabel = SITE.name; ENV.seaT = SITE.seaT; ENV.murk = SITE.murk; ENV.skyUp = new THREE.Color(...SITE.sky[0]); ENV.skyHor = new THREE.Color(...SITE.sky[1]);
  for (const k in BIOMES0) BIOMES[k] = BIOMES0[k].slice(); Object.assign(BIOMES, SITE.zones || {}); ENV.deepNote = SITE.deepNote || "Deeper, darker water."; ENV.arrival = SITE.arrival; };
applySite("miguasha"); START = findStart();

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
for (const sp of FAUNA) { const fish = sp.plan === "fish3", geo = fish ? paintFish(BODY.fish3(sp.o), sp) : paint(BODY[sp.plan](sp.o), sp);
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
  const w = FLORA[0].at?.[SITE_KEY] ?? 0;   // as much litter as there are Archaeopteris trees here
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
    else { const [h0, h1] = sp.alt ?? [0.3, 2], ty = gasp ? Wl - 0.05 - Ls * 0.12 : Math.min(s.fl + h0 + (h1 - h0) * a.lift + (role === "school" ? dy * 0.3 : 0), Wl - 0.3); s.y += (ty - s.y) * Math.min(1, dt * 0.8); s.y = Math.max(s.y, s.fl + 0.04); }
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
      if (L.far && _po.distanceTo(cam) > 8) L.far.setMatrixAt(nf++, _mm); else L.im.setMatrixAt(nn++, _mm);
      if (L.comb) { L.comb.setMatrixAt(i, _mm); _cc.setHSL((t * 0.25 + a.ph * 0.1 + i * 0.07) % 1, 0.9, 0.6); L.comb.setColorAt(i, _cc); } });   // comb rows scatter light into moving rainbows
    L.im.count = L.far ? nn : L.act.length; L.im.instanceMatrix.needsUpdate = true; if (L.far) { L.far.count = nf; L.far.instanceMatrix.needsUpdate = true; } if (L.comb) { L.comb.count = L.act.length; L.comb.instanceMatrix.needsUpdate = true; if (L.comb.instanceColor) L.comb.instanceColor.needsUpdate = true; } } }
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
const FISHG = [PL, AC, SH, AP, LF, TP, SA, JL, CD];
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
const RANGES = {"Eastmanosteus calliaspis":{"first":"Species: early Frasnian, ~382 Ma; genus from the Eifelian, ~390 Ma (E. lundarensis)","last":"Species: early Frasnian, ~382 Ma; genus into the Famennian, ~370 Ma (E. licharevi)","status":"Extinct — dunkleosteid arthrodires, like all placoderms, died out at the end of the Devonian, ~359 Ma.","group":"Dunkleosteid arthrodire placoderms (relatives of Dunkleosteus); arthrodires ~420-359 Ma","more":"A large predator about 1.5 m long, among the biggest fish in its reef community, with sharp-edged bony cutting plates on its jaws. Some specimens preserve muscle fibres, blood-vessel and nerve tissue, among the oldest soft tissues known from jawed vertebrates. Some researchers think it differs enough from other Eastmanosteus to deserve its own genus.","f":390.0,"l":370.0,"gf":420.0,"gl":359.0},"Onychodus jandemarrai":{"first":"Species: early Frasnian, ~382 Ma; genus from the Eifelian, ~395 Ma","last":"Species: early Frasnian, ~382 Ma; genus to the Famennian, ~374 Ma","status":"Extinct — onychodonts (tusked lobe-finned fishes) died out by the end of the Devonian, ~359 Ma.","group":"Onychodontiform lobe-finned fishes (Sarcopterygii), ~415-359 Ma","more":"Its signature weapon was a pair of whorls of curved tusks at the tip of the lower jaw that swung forward as the mouth opened, spearing prey. This species reached about 1.5 m; other Onychodus species may have reached 3-4 m. Sensory pores along its flanks may have helped it hunt in narrow reef crevices.","f":395.0,"l":374.0,"gf":415.0,"gl":359.0},"Mcnamaraspis kaprios":{"first":"Early Frasnian, ~382 Ma","last":"Early Frasnian, ~382 Ma (known only from the Gogo Formation)","status":"Extinct — arthrodire placoderms all died out at the end of the Devonian, ~359 Ma.","group":"Arthrodire placoderms (Incisoscutoidea), ~420-359 Ma","more":"A sleek predator up to about 0.5 m long with large eyes and razor-edged bony jaw plates, probably hunting shrimp-like arthropods and small fish. It preserves ring-shaped snout cartilages never before seen in placoderms. In 1995 it became Western Australia's State Fossil Emblem, the first official state fossil in Australia.","f":382.0,"l":382.0,"gf":420.0,"gl":359.0},"Compagopiscis croucheri":{"first":"Early Frasnian, ~382 Ma","last":"Early Frasnian, ~382 Ma (known only from the Gogo Formation)","status":"Extinct — arthrodire placoderms all died out at the end of the Devonian, ~359 Ma.","group":"Arthrodire placoderms (Incisoscutoidea), ~420-359 Ma","more":"A small arthrodire that is one of the earliest vertebrates shown to have true teeth, made of dentine and replaced as they wore. Bite-force studies suggest it was a generalist predator with a varied diet. Fossils are often found together, hinting that it may have swum in schools.","f":382.0,"l":382.0,"gf":420.0,"gl":359.0},"Holonema westolli":{"first":"Species: early Frasnian, ~382 Ma; genus from the Eifelian, ~390 Ma (possibly late Emsian)","last":"Species: early Frasnian, ~382 Ma; genus to the end of the Frasnian, ~372 Ma","status":"Extinct — the last Holonema vanished in the end-Frasnian (Kellwasser) extinction, ~372 Ma; all placoderms were gone by ~359 Ma.","group":"Holonematid arthrodire placoderms, ~410-359 Ma","more":"A large, barrel-shaped arthrodire whose body shape suits life near the seafloor. Its jaws and tooth plates suggest it filtered or sifted small food (perhaps plankton) rather than biting big prey. Some specimens contain small stones and feldspar grains in the gut, probably swallowed as gastroliths to help grind food.","f":390.0,"l":372.0,"gf":410.0,"gl":359.0},"Incisoscutum ritchiei":{"first":"Early Frasnian, ~382 Ma","last":"Early Frasnian, ~382 Ma (genus known only from the Gogo Formation)","status":"Extinct — arthrodire placoderms all died out at the end of the Devonian, ~359 Ma.","group":"Arthrodire placoderms (Incisoscutoidea), ~420-359 Ma","more":"A small arthrodire about 30 cm long with jaws suited to crushing hard prey. Females preserve 5 cm embryos once mistaken for stomach contents, and males have bony pelvic claspers, showing internal fertilisation and live birth in these early jawed fish. Growth studies of its plates illuminate how arthrodires evolved.","f":382.0,"l":382.0,"gf":420.0,"gl":359.0},"Rolfosteus canningensis":{"first":"Early Frasnian, ~382 Ma","last":"Early Frasnian, ~382 Ma (known only from the Gogo Formation)","status":"Extinct — arthrodire placoderms all died out at the end of the Devonian, ~359 Ma.","group":"Camuropiscid arthrodire placoderms, ~420-359 Ma (arthrodires overall)","more":"Its skull was about 11.5 cm long and ended in a strikingly long, tube-like snout that may have improved streamlining and the sense of smell. Fast-closing jaws with sharp bony plates let this open-water pursuit predator grab prey and swallow it whole.","f":382.0,"l":382.0,"gf":420.0,"gl":359.0},"Materpiscis attenboroughi":{"first":"Early Frasnian, ~382 Ma","last":"Early Frasnian, ~382 Ma (known from a single specimen)","status":"Extinct — ptyctodont placoderms, like all placoderms, died out at the end of the Devonian, ~359 Ma.","group":"Ptyctodont placoderms, ~393-359 Ma","more":"A ~28 cm fish with crushing tooth plates for hard-shelled prey. Its single fossil contains an embryo still attached by a mineralised umbilical cord, making it the oldest known live-bearing vertebrate. The name means 'mother fish' and honours David Attenborough, who popularised these fossils in Life on Earth (1979).","f":382.0,"l":382.0,"gf":393.0,"gl":359.0},"Mimipiscis toombsi":{"first":"Early Frasnian, ~382 Ma","last":"Frasnian (~382-372 Ma); genus known only from Western Australia (Gogo and Gneudna formations)","status":"Extinct — this early lineage left no direct descendants, but ray-finned fishes as a whole thrive today.","group":"Early ray-finned fishes (Actinopterygii), ~410 Ma-present","more":"One of the most primitive and best-understood early ray-finned fishes: its three-dimensional braincase and skull are a reference point for the anatomy of the group that now includes over half of all vertebrate species. It was originally named Mimia, a name already used for a butterfly.","f":382,"l":382,"gf":410,"gl":0},"Moythomasia durgaringa":{"first":"Species: early Frasnian, ~382 Ma; genus from the Middle Devonian (Givetian or earlier, ~385-390 Ma)","last":"Species: early Frasnian, ~382 Ma; genus to the Famennian, ~360 Ma (PBDB)","status":"Extinct — this early lineage died out in the Devonian, but ray-finned fishes as a whole thrive today.","group":"Early ray-finned fishes (Actinopterygii), ~410 Ma-present","more":"A small fish, about 9 cm long, with large eyes. Its shiny ganoid scales interlocked with a peg on each scale fitting a socket on its neighbour, giving armour without losing flexibility. Gogo specimens preserve the skull and body in 3D, making it a key early ray-finned fish.","f":385.0,"l":360.0,"gf":410.0,"gl":0},"Gogonasus andrewsae":{"first":"Early Frasnian, ~382 Ma","last":"Early Frasnian, ~382 Ma (known only from the Gogo Formation)","status":"Extinct — Gogonasus left no descendants, though its group (tetrapodomorphs) includes the ancestors of all four-limbed animals.","group":"Tetrapodomorph lobe-finned fishes, ~410 Ma-present (via tetrapods)","more":"A small fish, 30-40 cm long. It had large spiracle openings on top of the head like Tiktaalik, and its front fins contain bones matching our humerus, radius and ulna. It probably lurked in the reef and darted out to ambush prey.","f":382.0,"l":382.0,"gf":410.0,"gl":0},"Griphognathus whitei":{"first":"Species: early Frasnian, ~382 Ma; genus from the Givetian, ~387 Ma","last":"Species: early Frasnian, ~382 Ma; genus to the Frasnian, ~375 Ma","status":"Living relatives: six species of lungfish survive in Africa, South America and Australia.","group":"Lungfishes (Dipnoi), ~415 Ma-present","more":"A specialised marine lungfish about 60 cm long with a long, duck-bill-like snout. Instead of big crushing tooth plates, its palate and lower jaw were covered in fields of small denticles, probably for grabbing and grinding small prey. Some experts think this species belongs in its own genus.","f":387.0,"l":375.0,"gf":415.0,"gl":0},"Chirodipterus australis":{"first":"Species: early Frasnian, ~382 Ma; genus from the Givetian, ~387 Ma","last":"Species: early Frasnian, ~382 Ma; genus to the Famennian, ~365 Ma ('C.' potteri)","status":"Living relatives: six species of lungfish survive in Africa, South America and Australia.","group":"Lungfishes (Dipnoi), ~415 Ma-present","more":"A short-snouted marine lungfish with ridged tooth plates for crushing hard-shelled prey. Uncrushed 3D skulls let scientists study its braincase and gill skeleton in fine detail. Studies suggest 'Chirodipterus' may be an artificial grouping, and this species may belong in a different genus.","f":387.0,"l":365.0,"gf":415.0,"gl":0},"Gogoselachus lingyuani":{"first":"Early Frasnian, ~382 Ma","last":"Early Frasnian, ~382 Ma (known from a single partial specimen)","status":"Living relatives: sharks, rays and chimaeras (cartilaginous fishes).","group":"Cartilaginous fishes (Chondrichthyes), ~440 Ma-present","more":"A small, fast-swimming shark-like predator with jagged teeth (a large fang flanked by small cusps) for snagging fish. Its mineralised cartilage contains remnants of bone cells, suggesting cartilaginous fishes evolved from ancestors that had bone. It is one of the best-preserved Devonian sharks.","f":382.0,"l":382.0,"gf":440.0,"gl":0},"Montecaris gogoensis":{"first":"Species: early Frasnian, ~382 Ma; genus from the late Givetian, ~383 Ma (PBDB lists one Early Devonian record)","last":"Species: early Frasnian, ~382 Ma; genus to the Late Devonian (Frasnian per PBDB; exact last record not confirmed)","status":"Living relatives: leptostracans (e.g. Nebalia), the only surviving phyllocarid crustaceans.","group":"Phyllocarid crustaceans, ~510 Ma-present","more":"A shrimp-like crustacean with a smooth two-part (bivalved) shell, a spiny rear and a dagger-like three-pronged tail. This species reached 24 cm, rarely 60 cm, far larger than its European and Canadian relatives. Strong jaws and a streamlined body suggest an active swimming predator or scavenger.","f":383.0,"l":382.0,"gf":510.0,"gl":0},"Adelophthalmus waterstoni":{"first":"Species: early Frasnian, ~382 Ma; genus from the Early Devonian, ~410 Ma","last":"Species: early Frasnian, ~382 Ma; genus to the Early Permian, ~290 Ma","status":"Extinct — eurypterids (sea scorpions) died out by the end of the Permian, ~252 Ma.","group":"Eurypterids (sea scorpions), ~480-252 Ma","more":"Adelophthalmus species were small, streamlined swimming eurypterids, 4-32 cm long. The genus lasted over 120 million years, the longest of any eurypterid, and was the last swimming sea scorpion. Its name ('no obvious eye') comes from a poorly preserved first fossil; it did have eyes.","f":410.0,"l":290.0,"gf":480.0,"gl":252.0},"Manticoceras":{"first":"Early Frasnian, ~382 Ma","last":"Late Frasnian, ~376-372 Ma","status":"Extinct — its family vanished in the end-Frasnian crisis; ammonoids as a whole died out at the end of the Cretaceous, ~66 Ma.","group":"Ammonoids (Gephuroceratidae), ammonoids ~410-66 Ma","more":"A coiled, shelled cephalopod with zig-zag (goniatitic) chamber walls; gas in the chambers kept it buoyant. It was probably a fast-swimming carnivore. It is a classic index fossil for the Frasnian worldwide.","f":382,"l":376,"gf":410,"gl":66},"Orthocone nautiloid":{"first":"Orthocerids: Early Ordovician, ~485 Ma","last":"Late Permian, ~252 Ma (possible Triassic records are disputed)","status":"Extinct — orthocerids died out around the end of the Permian; living nautiluses, squid and octopuses are only distant relatives.","group":"Orthocerid cephalopods, ~485-252 Ma","more":"Cephalopods with long, straight cone-shaped shells divided into gas-filled chambers linked by a tube (siphuncle). Mineral deposits in the chambers acted as ballast to keep the shell level. In life they probably resembled squid with a long shell, hunting small animals with tentacles.","f":485.0,"l":252.0,"gf":485.0,"gl":252.0},"Conodont animal":{"first":"Cambrian, ~500 Ma","last":"End of the Triassic, ~201 Ma","status":"Extinct — conodonts died out at the end of the Triassic, ~201 Ma.","group":"Conodonts (early jawless vertebrates), ~500-201 Ma","more":"Small, eel-like animals with large eyes whose only common fossils are tiny tooth-like elements used to grab and process food. Each species' elements are distinctive and evolved quickly, so geologists use them to date rocks; Devonian stage boundaries are defined with conodonts.","f":500,"l":201,"gf":500,"gl":201},"Phacops":{"first":"Silurian or Late Ordovician, ~445 Ma in the broad sense (mainly a Devonian genus)","last":"End of the Devonian, ~359 Ma","status":"Extinct — phacopid trilobites vanished at the end of the Devonian; the last trilobites died out ~252 Ma.","group":"Phacopid trilobites (Phacopida), ~490-359 Ma; trilobites ~521-252 Ma","more":"A rounded trilobite a few centimetres long with large compound eyes made of big, separate lenses, a type seen only in phacopids. It could roll up tightly like a pill bug for defence, and is often fossilised that way. It probably fed on detritus on the seafloor.","f":445.0,"l":359.0,"gf":521.0,"gl":252.0},"Actinostroma":{"first":"Late Ordovician, ~458 Ma (per PBDB; most records are Early-Middle Devonian)","last":"Famennian, ~359 Ma","status":"Extinct — Paleozoic stromatoporoid sponges were devastated in the end-Frasnian crisis and vanished by the end of the Devonian.","group":"Stromatoporoid sponges, ~470-359 Ma","more":"A reef-building sponge that grew a dense, layered limestone skeleton of horizontal sheets and vertical pillars, often as domes or crusts. Star-shaped canal patterns (astrorhizae) on its surface helped vent water. Stromatoporoids were main framework builders of Devonian reefs, alongside corals.","f":458.0,"l":359.0,"gf":470.0,"gl":359.0},"Stachyodes":{"first":"Late Silurian (Pridoli), ~421 Ma (per PBDB; most records Middle-Late Devonian)","last":"Famennian, ~359 Ma (few records after the Frasnian)","status":"Extinct — Paleozoic stromatoporoid sponges were devastated in the end-Frasnian crisis and vanished by the end of the Devonian.","group":"Stromatoporoid sponges, ~470-359 Ma","more":"A stromatoporoid sponge that grew as branching, finger-like stems rather than domes. Broken branches piled up as rubble around reefs, helping to build reef flanks. Like other stromatoporoids it filtered food particles from seawater through canals in its limestone skeleton.","f":421.0,"l":359.0,"gf":470.0,"gl":359.0},"Phillipsastrea":{"first":"Middle Devonian (Eifelian, ~390 Ma); PBDB also lists a few older records","last":"Late Frasnian, ~372 Ma (PBDB lists rare later records)","status":"Extinct — most phillipsastreid corals died in the end-Frasnian crisis; rugose corals ended at the end-Permian, ~252 Ma.","group":"Rugose corals (Rugosa), ~460-252 Ma","more":"A colonial rugose coral forming massive heads in which many star-shaped polyp cups (corallites) merged together. Like other corals its polyps caught small prey with stinging tentacles. It was a common reef-builder in Givetian-Frasnian seas.","f":390.0,"l":372.0,"gf":460.0,"gl":252.0},"Disphyllum":{"first":"Early-Middle Devonian, ~405-390 Ma (most records Givetian-Frasnian)","last":"Early Famennian, ~370 Ma","status":"Extinct — rugose corals died out in the end-Permian extinction, ~252 Ma.","group":"Rugose corals (Rugosa), ~460-252 Ma","more":"A colonial rugose coral that grew as bundles of long, thin, branching tubes (phaceloid colonies), each housing one polyp. These thickets trapped sediment and sheltered small animals. It was among the most common corals in Middle-Late Devonian reefs.","f":405.0,"l":370.0,"gf":460.0,"gl":252.0},"Alveolites":{"first":"Silurian, ~440 Ma","last":"Late Devonian, ~360 Ma (PBDB lists a few doubtful later records)","status":"Extinct — tabulate corals died out in the end-Permian extinction, ~252 Ma.","group":"Tabulate corals (Tabulata), ~485-252 Ma","more":"A tabulate coral that formed encrusting, sheet-like or massive colonies of small, flattened, slanting tubes linked by pores. Its corallites had horizontal floors (tabulae) but few or no vertical partitions. It was an abundant reef builder in the Middle and Late Devonian.","f":440.0,"l":360.0,"gf":485.0,"gl":252.0},"Crinoid":{"first":"Early Ordovician, ~485 Ma (older Cambrian candidates are debated)","last":"Still living","status":"Living relatives: about 600 species of sea lilies and feather stars live today.","group":"Crinoids (Echinodermata), ~485 Ma-present","more":"Echinoderms related to starfish and sea urchins. Most Devonian crinoids lived anchored to the seafloor on a stalk of stacked disc-shaped plates, raising feathery arms to catch plankton. Their broken stalks are so common that some limestones are made mostly of crinoid pieces.","f":485.0,"l":0,"gf":485.0,"gl":0},"Atrypa":{"first":"Early Silurian (Telychian), ~436 Ma; some sources extend it to the Late Ordovician","last":"Frasnian, ~372 Ma (some sources list later records)","status":"Extinct — atrypid brachiopods died out in the end-Frasnian extinction, ~372 Ma.","group":"Atrypid brachiopods (Atrypida), ~465-372 Ma","more":"A brachiopod with a rounded shell covered in fine radiating ribs crossed by growth lines. Brachiopods look like clams but are a different group: they filter food using a tentacle-fringed organ (lophophore), which in atrypids was supported by spiral skeletal coils. Atrypa is one of the most widespread Paleozoic brachiopods.","f":436.0,"l":372.0,"gf":465.0,"gl":372.0},"Renalcis":{"first":"Early Cambrian, ~525 Ma (PBDB lists possible earlier records)","last":"PBDB records extend to the Middle Triassic, ~243 Ma","status":"Living relatives: probably cyanobacteria (blue-green microbes), but its exact nature is still debated.","group":"Calcimicrobes (probable cyanobacteria), Cambrian-Triassic","more":"A microscopic reef builder that formed clusters of tiny kidney-shaped calcified chambers. Growing in masses, it bound sediment and encrusted reef surfaces, and it is a major framework component of Late Devonian reefs. Its name refers to its kidney (renal) shape.","f":525,"l":243},"Eusthenopteron foordi":{"first":"Species: Frasnian, ~380 Ma; genus from the late Givetian, ~384 Ma (E. kurshi)","last":"Species: Frasnian, ~380 Ma; genus to the Late Devonian (Frasnian; PBDB lists Famennian records)","status":"Extinct — tristichopterid fishes died out at the end of the Devonian, ~359 Ma; their tetrapod cousins survive as all land vertebrates.","group":"Tristichopterid tetrapodomorph fishes, ~390-359 Ma","more":"A lobe-finned predator whose fin bones match the humerus, radius and ulna of our arms. Erik Jarvik spent decades studying one skull by grinding it into hundreds of thin sections, making it one of the best-known fossil fishes. Once pictured crawling onto land, it is now thought to have been fully aquatic.","f":384.0,"l":380.0,"gf":390.0,"gl":359.0},"Elpistostege watsoni":{"first":"Frasnian, ~380 Ma","last":"Frasnian, ~380 Ma (known only from the Escuminac Formation)","status":"Extinct — finned elpistostegalians died out in the Late Devonian; their closest relatives, the tetrapods, gave rise to all land vertebrates.","group":"Elpistostegalians (fish-tetrapod transition), ~385-372 Ma","more":"A complete 1.57 m skeleton, found in 2010 and described in 2020, shows bones in its fins comparable to finger bones (phalanges), still covered by scales and fin rays. That makes it the most fish-like animal known with digit-like bones. It may be the closest known fish relative of limbed vertebrates.","f":380.0,"l":380.0,"gf":385.0,"gl":372.0},"Bothriolepis canadensis":{"first":"Species: Frasnian, ~380 Ma; genus from the Middle Devonian (Givetian, ~387 Ma)","last":"Species: Frasnian, ~380 Ma; genus to the end of the Devonian, ~359 Ma","status":"Extinct — the last Bothriolepis died out with all other placoderms at the end of the Devonian, ~359 Ma.","group":"Antiarch placoderms, ~430-359 Ma","more":"A bottom-dwelling armoured fish with a box-like bony shell over head and trunk and two jointed, armoured 'arms' (pectoral fins). Its eyes and nostrils shared a single opening on top of the head. It probably fed on soft detritus. Thousands of specimens make it one of the best-studied placoderms.","f":387.0,"l":359.0,"gf":430.0,"gl":359.0},"Scaumenacia curta":{"first":"Frasnian, ~380 Ma","last":"Frasnian, ~380 Ma (genus known only from the Escuminac Formation)","status":"Living relatives: six species of lungfish survive in Africa, South America and Australia.","group":"Lungfishes (Dipnoi), ~415 Ma-present","more":"A Late Devonian lungfish known from many complete fossils, including growth series from juveniles to adults. Like other lungfish it crushed food with ridged tooth plates on the palate and lower jaw. Its numerous specimens make it a key species for studying how early lungfish grew.","f":380.0,"l":380.0,"gf":415.0,"gl":0},"Fleurantia denticulata":{"first":"Frasnian, ~380 Ma","last":"Frasnian, ~380 Ma (possible records from Nevada are unconfirmed)","status":"Living relatives: six species of lungfish survive in Africa, South America and Australia.","group":"Lungfishes (Dipnoi), ~415 Ma-present","more":"A slender lungfish with an elongated snout. As its species name suggests, its mouth carried many small denticles rather than the big crushing tooth plates typical of most lungfish. It shows how varied lungfish body plans and feeding styles were during the Devonian.","f":380.0,"l":380.0,"gf":415.0,"gl":0},"Quebecius quebecensis":{"first":"Frasnian, ~380 Ma","last":"Frasnian, ~380 Ma (known only from the Escuminac Formation)","status":"Extinct — porolepiforms died out at the end of the Devonian, ~359 Ma; their closest living relatives are lungfish.","group":"Porolepiform lobe-finned fishes, ~415-359 Ma","more":"A predatory lobe-finned fish 5-60 cm long, related to Glyptolepis. Uniquely among lobe-fins, only its front (pectoral) fins were fleshy lobes; its pelvic fins had a broad base instead. Its fossils were once mixed up with those of Holoptychius.","f":380.0,"l":380.0,"gf":415.0,"gl":359.0},"Miguashaia bureaui":{"first":"Species: Frasnian, ~380 Ma; genus from the Givetian, ~385 Ma (Miguashaia grossi, Latvia)","last":"Species: Frasnian, ~380 Ma","status":"Living relatives: two living coelacanth species (Latimeria) in the Indian Ocean.","group":"Coelacanths (Actinistia), ~410 Ma-present","more":"The most primitive coelacanth known. It still had a fairly ordinary fish tail rather than the distinctive three-lobed tail of later coelacanths, showing the group's typical features evolved step by step. Its name honours the Miguasha site and geologist René Bureau.","f":385.0,"l":380.0,"gf":410.0,"gl":0},"Cheirolepis canadensis":{"first":"Species: Frasnian, ~380 Ma; genus from the Emsian-Eifelian, ~395 Ma","last":"Species: Frasnian, ~380 Ma (the youngest Cheirolepis)","status":"Extinct — Cheirolepis left no descendants, but ray-finned fishes as a whole thrive today.","group":"Early ray-finned fishes (Actinopterygii), ~410 Ma-present","more":"A fast, sight-hunting predator about 55 cm long, covered with tiny diamond-shaped scales. Its jaws could gape very wide, letting it swallow prey up to two-thirds of its own length. It is one of the most primitive ray-finned fishes and the first with the standard skull-bone pattern of later members.","f":395.0,"l":380.0,"gf":410.0,"gl":0},"Plourdosteus canadensis":{"first":"Species: Frasnian, ~380 Ma; genus from the Givetian, ~387 Ma","last":"Frasnian, ~375 Ma","status":"Extinct — arthrodire placoderms all died out at the end of the Devonian, ~359 Ma.","group":"Arthrodire placoderms, ~420-359 Ma","more":"A small arthrodire about 37 cm long with an armoured head and trunk joined by a hinge, letting it lift its head to open its mouth wide. Sharp-edged bony jaw plates acted like self-sharpening shears. It was probably a predator of small fish and invertebrates.","f":387.0,"l":375.0,"gf":420.0,"gl":359.0},"Triazeugacanthus affinis":{"first":"Frasnian, ~380 Ma","last":"Frasnian, ~380 Ma (known only from the Escuminac Formation)","status":"Extinct — acanthodians (spiny sharks) died out in the Permian, ~280 Ma; their relatives, sharks and rays, survive.","group":"Acanthodians ('spiny sharks'), ~440-280 Ma","more":"A tiny fish only about 5 cm long, with stout spines in front of its fins. Fossils cover every life stage from larvae to adults, showing that eye lenses and notochord formed first, then ear stones, then shoulder girdle and fin spines. It is a rare window on early fish development.","f":380.0,"l":380.0,"gf":440.0,"gl":280.0},"Diplacanthus":{"first":"Middle Devonian (Eifelian), ~393 Ma; PBDB lists Emsian records","last":"Frasnian, ~375 Ma (PBDB lists a Famennian record)","status":"Extinct — diplacanthids died out in the Late Devonian (by ~359 Ma); acanthodians as a whole by ~280 Ma.","group":"Diplacanthiform acanthodians ('spiny sharks'), ~415-359 Ma","more":"A small 'spiny shark' named for its two dorsal fin spines ('double spine'), with extra spines along its belly. Spiny sharks were not true sharks but early relatives of cartilaginous fishes. Note: the Miguasha species once called Diplacanthus were reassigned to Rhadinacanthus in a recent revision.","f":393.0,"l":375.0,"gf":415.0,"gl":359.0},"Euphanerops longaevus":{"first":"Frasnian, ~380 Ma","last":"Frasnian, ~380 Ma (known only from the Escuminac Formation)","status":"Extinct — euphaneropids died out in the Late Devonian (~372 Ma); lampreys may be distant living relatives.","group":"Euphaneropid jawless fishes (Jamoytiiformes), ~440-372 Ma","more":"A slender, jawless fish with almost no bony armour. Its gill apparatus stretched along most of the body, with dozens of gill pouches, and it is unique in having paired anal fins. Its lamprey-like features make it important for understanding early jawless vertebrates.","f":380.0,"l":380.0,"gf":440.0,"gl":372.0},"Escuminaspis laticeps":{"first":"Frasnian, ~380 Ma","last":"Frasnian, ~380 Ma (known only from the Escuminac Formation)","status":"Extinct — osteostracans died out in the Late Devonian (Frasnian, ~372 Ma); it is among the last of them.","group":"Osteostracans (armoured jawless fishes), ~435-372 Ma","more":"A jawless fish with a broad bony head shield, eyes on top of the head and a mouth underneath, suited to life on the bottom. Osteostracans were the closest jawless relatives of jawed vertebrates, with paired pectoral fins and bone. It probably sucked or sifted small food from the sediment.","f":380.0,"l":380.0,"gf":435.0,"gl":372.0},"Asmusia membranacea":{"first":"Frasnian, ~380 Ma (earliest records of the genus not confirmed)","last":"Frasnian, ~380 Ma (later records not confirmed)","status":"Living relatives: clam shrimps (spinicaudatans) still live in temporary ponds today.","group":"Clam shrimps (Spinicaudata), ~388 Ma-present","more":"A tiny crustacean, a few millimetres long, enclosed in a thin two-part shell marked with growth lines, resembling a miniature clam. Clam shrimps swim with their legs and feed on fine particles. Their shells are useful for dating and correlating ancient freshwater and brackish deposits.","f":380.0,"l":380.0,"gf":388.0,"gl":0},"Homalacanthus concinnus":{"first":"Species: Frasnian, ~380 Ma","last":"Species: Frasnian, ~380 Ma; genus possibly to the Early Carboniferous (Tournaisian, ~350 Ma) per PBDB","status":"Extinct — acanthodians (spiny sharks) died out in the Permian, ~280 Ma; their relatives, sharks and rays, survive.","group":"Acanthodiform acanthodians ('spiny sharks'), ~440-280 Ma (acanthodians overall)","more":"A small, slender spiny shark with a single dorsal fin spine and long, thin fin spines. Acanthodiforms like it had no teeth and probably fed on small plankton strained with gill rakers. Its body was covered in tiny square scales.","f":380.0,"l":350.0,"gf":440.0,"gl":280.0},"Endeiolepis aneri":{"first":"Frasnian, ~380 Ma","last":"Frasnian, ~380 Ma (known only from the Escuminac Formation)","status":"Extinct — anaspid-like jawless fishes died out in the Late Devonian, ~372 Ma.","group":"Anaspid-like jawless fishes (Anaspida/Endeiolepidiformes), ~440-372 Ma","more":"A small, scale-covered jawless fish without a bony head shield, with long fin folds along the lower sides of its body. It is among the last anaspid-like fishes and may be closely related to Euphanerops. These animals help researchers explore the ancestry of lampreys.","f":380.0,"l":380.0,"gf":440.0,"gl":372.0},"Holoptychius jarviki":{"first":"Species: Frasnian, ~380 Ma; genus mainly Late Devonian (PBDB lists possible Middle Devonian scales)","last":"Species: Frasnian, ~380 Ma; genus to the Famennian, ~360 Ma","status":"Extinct — porolepiforms died out at the end of the Devonian, ~359 Ma; their closest living relatives are lungfish.","group":"Porolepiform lobe-finned fishes, ~415-359 Ma","more":"A streamlined predator usually about 50 cm long (some Holoptychius reached 2.5 m), with large, rounded, wrinkled scales. Fang-like teeth on the palate helped it seize other fish, perhaps as an ambush hunter like the modern arapaima. It was long confused with Quebecius.","f":380.0,"l":360.0,"gf":415.0,"gl":359.0},"Levesquaspis patteni":{"first":"Frasnian, ~380 Ma","last":"Frasnian, ~380 Ma (known only from the Escuminac Formation)","status":"Extinct — osteostracans died out in the Late Devonian (Frasnian, ~372 Ma); it is among the last of them.","group":"Osteostracans (armoured jawless fishes), ~435-372 Ma","more":"A jawless fish with a bony head shield, upward-facing eyes and a mouth on the underside, living on or near the bottom. Like other late osteostracans it probably had a thinner, reduced armour. Osteostracans are the closest jawless relatives of jawed vertebrates.","f":380.0,"l":380.0,"gf":435.0,"gl":372.0},"Stoneworts (charophytes)":{"first":"Late Silurian, ~420 Ma (calcified fossils); PBDB's earliest records are Early Devonian, ~413 Ma","last":"Still living","status":"Living relatives: modern stoneworts such as Chara and Nitella, close relatives of land plants.","group":"Charophytes (Charales), ~420 Ma-present","more":"Green algae that grow as whorled, stem-like strands in fresh or brackish water, often crusted with lime, hence 'stoneworts'. Their calcified egg cases (gyrogonites) fossilise well. Charophyte algae are among the closest living relatives of land plants.","f":420.0,"l":0,"gf":420.0,"gl":0},"Adelophthalmus-type eurypterid":{"first":"Adelophthalmus: Early Devonian, ~410 Ma","last":"Early Permian, ~290 Ma","status":"Extinct — eurypterids (sea scorpions) died out by the end of the Permian, ~252 Ma.","group":"Eurypterids (sea scorpions), ~480-252 Ma","more":"Small, streamlined swimming eurypterids, 4-32 cm long, with paddle-shaped back legs. Adelophthalmus lasted over 120 million years, longer than any other eurypterid, and was the last swimming sea scorpion. Many later forms lived in brackish or fresh water.","f":410.0,"l":290.0,"gf":480.0,"gl":252.0},"Horseshoe crab relative":{"first":"Xiphosurans: Late Ordovician, ~445 Ma (Lunataspis)","last":"Still living","status":"Living relatives: four living horseshoe crab species, in Asia and along North America's Atlantic coast.","group":"Horseshoe crabs (Xiphosura), ~445 Ma-present","more":"Chelicerates (related to spiders and scorpions) with a horseshoe-shaped head shield, segmented abdomen and spike-like tail. They scavenge and eat worms and small shellfish on muddy bottoms. Their basic body plan has changed little in over 400 million years. Exact genus for this card not confirmed.","f":445.0,"l":0,"gf":445.0,"gl":0},"Archanodon-type mussel":{"first":"Archanodon: Givetian, ~385 Ma (late Middle Devonian, New York)","last":"Archanodon: late Famennian, ~360 Ma; archanodonts possibly to the Late Carboniferous or Early Permian","status":"Extinct — archanodonts died out by the Late Carboniferous or Early Permian; their link to modern freshwater mussels is debated.","group":"Archanodontid bivalves (possibly early unionoids), ~385-~300 Ma","more":"Among the oldest known freshwater bivalves, it was the most abundant bottom-dwelling filter feeder in Devonian river systems. It lived buried in sandy channel beds and could burrow upward to escape being smothered by sediment, leaving distinctive escape traces.","f":385.0,"l":360.0,"gf":385.0,"gl":300.0},"Tiktaalik roseae":{"first":"Frasnian, ~375 Ma","last":"Frasnian, ~375 Ma (known only from the Fram Formation)","status":"Extinct — finned elpistostegalians died out in the Late Devonian; their closest relatives, the tetrapods, gave rise to all land vertebrates.","group":"Elpistostegalians (fish-tetrapod transition), ~385-372 Ma","more":"A 1.25-2.75 m 'fishapod' with scales and gills, but a flat crocodile-like head, a mobile neck and sturdy fin bones that let it prop itself up in shallow water. Found in 2004 by deliberately searching rocks of the predicted age, it became a famous transitional fossil.","f":375.0,"l":375.0,"gf":385.0,"gl":372.0},"Qikiqtania wakei":{"first":"Early Frasnian, ~380 Ma","last":"Early Frasnian, ~380 Ma (known from a single partial skeleton)","status":"Extinct — finned elpistostegalians died out in the Late Devonian; their closest relatives, the tetrapods, gave rise to all land vertebrates.","group":"Elpistostegalians (fish-tetrapod transition), ~385-372 Ma","more":"A close relative of Tiktaalik with strong jaws and fangs, using suction to draw in prey. Its fin bones lacked the strong muscle ridges of Tiktaalik, so it was probably a fully aquatic swimmer that could not prop itself up, showing that not every fishapod moved toward land.","f":380.0,"l":380.0,"gf":385.0,"gl":372.0},"Laccognathus embryi":{"first":"Species: Frasnian, ~380-375 Ma; genus from the Givetian, ~387 Ma","last":"Species: Frasnian (known only from the Fram Formation); genus to the Frasnian, ~375 Ma","status":"Extinct — porolepiforms died out at the end of the Devonian, ~359 Ma; their closest living relatives are lungfish.","group":"Porolepiform lobe-finned fishes, ~415-359 Ma","more":"A broad-headed predator 1-2 m long, named for three large pits on the outside of its lower jaw that may have held sense organs. Its very short, flattened head and dense bony plates over the skin suggest it may have lain in wait on the bottom of shallow waters.","f":387.0,"l":375.0,"gf":415.0,"gl":359.0},"Holoptychius bergmanni":{"first":"Species: Frasnian, ~380-375 Ma; genus mainly Late Devonian","last":"Species: Frasnian (known only from the Fram Formation); genus to the Famennian, ~360 Ma","status":"Extinct — porolepiforms died out at the end of the Devonian, ~359 Ma; their closest living relatives are lungfish.","group":"Porolepiform lobe-finned fishes, ~415-359 Ma","more":"A streamlined predator with large, rounded, wrinkled scales and palate fangs for seizing other fish. Holoptychius were usually around 50 cm long but some reached 2.5 m. Its high-set pectoral fins balanced the downward push of its asymmetrical tail.","f":380.0,"l":360.0,"gf":415.0,"gl":359.0},"Asterolepis":{"first":"Middle Devonian (Eifelian), ~390 Ma","last":"Frasnian, ~375 Ma (rare later records unconfirmed)","status":"Extinct — antiarchs, like all placoderms, died out at the end of the Devonian, ~359 Ma.","group":"Antiarch placoderms, ~430-359 Ma","more":"A flat-headed, heavily armoured bottom-dweller with a box-like shell over head and trunk and jointed, armoured, limb-like pectoral fins. It probably grubbed for organic detritus. Its name ('star scale') refers to star-shaped markings on its bony plates.","f":390.0,"l":375.0,"gf":430.0,"gl":359.0},"Bothriolepis":{"first":"Middle Devonian (Givetian), ~387 Ma; PBDB lists possible earlier records","last":"End of the Devonian, ~359 Ma","status":"Extinct — the last Bothriolepis died out with all other placoderms at the end of the Devonian, ~359 Ma.","group":"Antiarch placoderms, ~430-359 Ma","more":"One of the most widespread and species-rich Devonian fish genera, with over 60 species on every continent. Most were around 30 cm long, but B. rex reached about 1.7 m. It had a box-like armoured shell, jointed armoured 'arms' and probably fed on soft detritus.","f":387.0,"l":359.0,"gf":430.0,"gl":359.0},"Panderichthys rhombolepis":{"first":"Late Givetian-early Frasnian, ~383 Ma","last":"Frasnian, ~380 Ma (known only from Latvia and nearby)","status":"Extinct — finned elpistostegalians died out in the Late Devonian; their closest relatives, the tetrapods, gave rise to all land vertebrates.","group":"Elpistostegalians (fish-tetrapod transition), ~385-372 Ma","more":"A large, flat-headed lobe-finned fish that had lost its dorsal and anal fins, with a tetrapod-like skull pattern and a long humerus. CT scans show tiny digit-like bones at the end of its fin skeleton. It probably hunted in shallow, muddy water.","f":383.0,"l":380.0,"gf":385.0,"gl":372.0},"Laccognathus panderi":{"first":"Middle Devonian (Givetian), ~387 Ma","last":"Early Frasnian, ~380 Ma","status":"Extinct — porolepiforms died out at the end of the Devonian, ~359 Ma; their closest living relatives are lungfish.","group":"Porolepiform lobe-finned fishes, ~415-359 Ma","more":"A broad-headed predator 1-2 m long with three large pits on the outer face of its lower jaw, possibly for sensory organs. Its short, flattened head and dense bony skin plates suit an ambush predator in shallow water. It was the first Laccognathus species named (1941).","f":387.0,"l":380.0,"gf":415.0,"gl":359.0},"Elginerpeton pancheni":{"first":"Late Frasnian, ~375 Ma","last":"Late Frasnian, ~375 Ma (known only from Scaat Craig)","status":"Extinct — elginerpetontids left no descendants; other stem-tetrapods gave rise to all land vertebrates.","group":"Elginerpetontid stem-tetrapods, late Frasnian (~375 Ma); limbed tetrapodomorphs ~380 Ma-present","more":"Known from jaw pieces and limb bones (femur, tibia, humerus), it was about 1.5 m long with a 40 cm jaw. When described in 1995 it was the oldest known tetrapod-like body fossil. Its thin but powerful jaws were suited to quick, strong bites on small, fast prey.","f":375.0,"l":375.0,"gf":380.0,"gl":0},"Zanclodesmus willetti":{"first":"Frasnian, ~380 Ma","last":"Frasnian, ~380 Ma (known from a single fossil)","status":"Living relatives: millipedes, with over 12,000 living species.","group":"Millipedes (Diplopoda), ~430 Ma-present","more":"A millipede about 4.4 cm long and 1 cm wide with 27 body segments. Each segment had long, sickle-shaped side flanges (the name means 'sickle'), and it had kidney-shaped clusters of simple eyes. Millipedes were among the first animals to live on land, feeding on decaying plants.","f":380.0,"l":380.0,"gf":430.0,"gl":0},"Petaloscorpio bureaui":{"first":"Frasnian, ~380 Ma","last":"Frasnian, ~380 Ma (known only from the Escuminac Formation)","status":"Living relatives: scorpions, with about 2,500 living species.","group":"Scorpions (Scorpiones), ~435 Ma-present","more":"Among the oldest scorpions clearly adapted to life on land: its leg structure and a mouth tube for drinking suggest it lived out of water, unlike many earlier aquatic scorpions. It was found in 1964 and named after its discoverer, René Bureau.","f":380.0,"l":380.0,"gf":435.0,"gl":0},"Trigonotarbid":{"first":"Late Silurian (Pridoli), ~420 Ma","last":"Early Permian, ~290 Ma","status":"Extinct — trigonotarbids died out in the Early Permian, ~290 Ma; spiders are among their closest living relatives.","group":"Trigonotarbids (Trigonotarbida, extinct arachnids), ~420-290 Ma","more":"Spider-like arachnids, a few millimetres to a few centimetres long, but without silk spinnerets; their abdomen was covered by back plates split into 3-5 pieces. They were probably predators of other small arthropods and among the earliest land animals. Some later species bore spines and armour.","f":420.0,"l":290.0,"gf":420.0,"gl":290.0},"Centipede":{"first":"Late Silurian, ~420 Ma (Crussolum); Devonian forms include Devonobius, ~385 Ma","last":"Still living","status":"Living relatives: about 3,000 living species of centipedes.","group":"Centipedes (Chilopoda), ~420 Ma-present","more":"Fast, many-legged predators with one pair of legs per body segment. Their first pair of legs is modified into venomous fangs (forcipules) for killing prey, and these fangs are already seen in the oldest fossils. Centipedes were among the first predators on land. Exact genus for this card not confirmed.","f":420.0,"l":0,"gf":420.0,"gl":0},"Attercopus-type arachnid":{"first":"Attercopus: Givetian, ~386 Ma","last":"Attercopus: early Frasnian, ~380 Ma","status":"Extinct — uraraneids died out (latest secure record Permian, ~275 Ma); spiders are their closest living relatives.","group":"Uraraneids (Uraraneida, extinct silk-making arachnids), ~386-275 Ma","more":"A tiny spider-like arachnid that made silk, but from spigots on plates under its abdomen rather than true spinnerets, and it had a long whip-like tail. It probably used silk to line burrows, wrap eggs or lay safety lines rather than to spin webs. It is close to the ancestry of true spiders.","f":386.0,"l":380.0,"gf":386.0,"gl":275.0},"Archaeopteris":{"first":"Givetian, ~385 Ma","last":"Early Carboniferous (Mississippian), shortly after ~359 Ma","status":"Extinct — Archaeopteris died out in the Early Carboniferous; its progymnosperm kin were the closest relatives of seed plants.","group":"Progymnosperms (Archaeopteridales), ~390-350 Ma","more":"One of the first trees to form true forests. It had a woody trunk like a conifer's, with buds, branch joints and wood, but fern-like leafy fronds, and it reproduced with spores, not seeds. Its spread helped transform Late Devonian soils, rivers and the carbon cycle.","f":385.0,"l":359.0,"gf":390.0,"gl":350.0},"Tree lycopsid (Protolepidodendropsis-type)":{"first":"Late Givetian-early Frasnian, ~383-380 Ma","last":"Early Frasnian, ~380 Ma (essentially known only from Svalbard)","status":"Living relatives: clubmosses, spikemosses and quillworts.","group":"Lycopsids (lycophytes), ~425 Ma-present","more":"A slender tree with trunks up to 10 cm wide, flared bases up to 20 cm, and an estimated height of 2-4 m. Fossil stands show trunks growing just 15-20 cm apart in wet soils, forming dense, bamboo-like thickets. It is one of the earliest tree-sized lycopsids.","f":383.0,"l":380.0,"gf":425.0,"gl":0},"Small lycopsids":{"first":"Lycopsids: Late Silurian, ~425 Ma","last":"Still living","status":"Living relatives: clubmosses, spikemosses and quillworts, about 1,300 species.","group":"Lycopsids (lycophytes), ~425 Ma-present","more":"Low, herbaceous plants with stems densely covered in small, single-veined leaves (microphylls) and spore cases along the stem or in cones. Devonian examples such as Leclercqia had forked leaf tips. They are the oldest surviving lineage of vascular plants.","f":425.0,"l":0,"gf":425.0,"gl":0},"Cladoxylopsid":{"first":"Middle Devonian (Eifelian), ~393 Ma","last":"Early Carboniferous, ~320 Ma","status":"Extinct — cladoxylopsids died out in the Early Carboniferous; ferns and horsetails are their closest living relatives.","group":"Cladoxylopsids, ~393-320 Ma","more":"Among the first trees: Wattieza grew about 8 m tall, with a crown of branching twigs instead of leaves. Their trunks were hollow, with many separate water-conducting strands in the outer part. The trunks widened by splitting and tearing, then repairing themselves as they grew.","f":393.0,"l":320.0,"gf":393.0,"gl":320.0},"Early fern-like plants":{"first":"Iridopterids: Givetian, ~387 Ma (e.g. Ibyka, Arachnoxylon); zygopterids from the Famennian, ~370 Ma","last":"Iridopterids: Late Devonian, ~359 Ma; zygopterids to the Early Permian, ~283 Ma","status":"Living relatives: ferns and horsetails; the iridopterids and zygopterids themselves are extinct.","group":"Early monilophytes (fern and horsetail relatives), ~390 Ma-present","more":"Small, bushy plants with three-dimensional branching and finely divided, leaf-like branch tips bearing spore cases. Iridopterids such as Ibyka may be near the ancestry of horsetails; zygopterids were early fern relatives with frond-like branches. They show the first steps toward fern leaves.","f":387.0,"l":283.0,"gf":390.0,"gl":0},"Psilophyton-type plants":{"first":"Psilophyton: Early Devonian, ~410 Ma (most species Emsian)","last":"Middle Devonian (Givetian), ~385 Ma; later records unconfirmed","status":"Extinct — Psilophyton died out in the Middle Devonian; its trimerophyte relatives gave rise to ferns and seed plants.","group":"Trimerophytes (early euphyllophytes), ~410-385 Ma","more":"Leafless, rootless plants with branching green stems, some spiny, ending in clusters of up to 128 paired, drooping spore cases. More complex than earlier plants like Rhynia, they belong to the group that gave rise to ferns, horsetails and seed plants. Psilophyton dawsonii is known from anatomically preserved stems.","f":410.0,"l":385.0,"gf":410.0,"gl":385.0},"Shrubby progymnosperm":{"first":"Aneurophytes: Middle Devonian (Eifelian), ~393 Ma","last":"Famennian, ~359 Ma","status":"Extinct — aneurophytes died out by the end of the Devonian; progymnosperms were the closest relatives of seed plants.","group":"Aneurophyte progymnosperms (Aneurophytales), ~393-359 Ma","more":"Shrubs or scrambling plants (e.g. Aneurophyton, Rellimia, Tetraxylopteris) among the earliest to make true wood from a cambium layer. They had no true leaves, photosynthesised with forked branch tips and reproduced by spores. They are a key step between simple early plants and seed plants.","f":393.0,"l":359.0,"gf":393.0,"gl":359.0},"Mosses and liverworts":{"first":"Liverworts: Givetian, ~388 Ma (oldest fossil, Metzgeriothallus); spores hint at bryophyte-like plants from ~470 Ma","last":"Still living","status":"Living relatives: about 20,000 species of mosses, liverworts and hornworts.","group":"Bryophytes, ~470 Ma (spores)-present","more":"Small plants without water-conducting vascular tissue, so they stay low and need damp places. They reproduce by spores and absorb water over their whole surface. Fossil Devonian mosses are rare and debated; unquestioned moss fossils are mostly younger (Carboniferous).","f":470.0,"l":0,"gf":470.0,"gl":0},"Prototaxites":{"first":"Late Silurian, ~420 Ma (PBDB lists records from ~430 Ma)","last":"Late Devonian, ~360 Ma (most records Early Devonian)","status":"Extinct — Prototaxites disappeared in the Late Devonian; it may belong to a lineage with no living relatives.","group":"Uncertain: long considered a giant fungus; a 2025 study suggests a separate extinct lineage","more":"The largest land organism of its time, forming trunk-like columns up to 1 m wide and about 8 m tall, built of tightly woven microscopic tubes with growth rings. It did not photosynthesise; it probably fed on decaying organic matter. Its true identity is still debated.","f":420,"l":360},"Small horsetail relatives":{"first":"Sphenophylls: Late Devonian (Frasnian), ~380 Ma","last":"Sphenophylls: end-Permian to Triassic, ~252 Ma or slightly later","status":"Living relatives: horsetails (Equisetum); sphenophylls themselves are extinct.","group":"Sphenopsids (horsetail lineage), Late Devonian-present","more":"Small, slender plants usually under 1 m tall with jointed, ribbed stems and whorls of wedge-shaped leaves at each joint. Their weak stems suggest they scrambled or leaned on other plants. They later became common in the understory of Carboniferous coal-swamp forests.","f":380,"l":252,"gf":383,"gl":0},"Barinophyton-type plant":{"first":"Barinophyton: Middle Devonian, ~390 Ma","last":"Famennian, ~359 Ma (some sources extend barinophytes into the Carboniferous)","status":"Extinct — barinophytes died out around the end of the Devonian; their closest living relatives are probably lycophytes (clubmosses).","group":"Barinophytes (zosterophyll/lycophyte relatives), Devonian-Carboniferous","more":"A leafless plant with branching stems bearing spike-like cones with two rows of spore cases. Some species produced large and small spores side by side, an early experiment in making two spore types (heterospory), a step toward seeds. Its exact place in the plant family tree is still debated.","f":390,"l":359},"Hallipterus-type sea scorpion":{"first":"Hallipterus excelsior: Frasnian, ~384 Ma","last":"Frasnian, ~376 Ma (Catskill beds, New York and Pennsylvania)","status":"Extinct — the stylonurine sea scorpions dwindled through the Late Devonian; the last eurypterids died out at the end of the Permian, ~252 Ma.","group":"Eurypterids (sea scorpions), ~480-252 Ma","f":384,"l":376,"gf":480,"gl":252,"more":"The giant sea scorpions most people picture - Jaekelopterus, 2.5 m - had died out some 15 million years or more before this. True scorpions a metre long are not known at this time either: Brontoscorpio (~90 cm) is Early Devonian and Pulmonoscorpius (~70 cm) Carboniferous. The metre-long animals of this time were slow, bottom-raking sea scorpions like this one."},"Seed shrimps (ostracods)":{"first":"Early Ordovician, ~485 Ma","last":"Still living","status":"Living relatives: thousands of living species of ostracods, in seas, lakes and ponds.","group":"Ostracods (Ostracoda), ~485 Ma-present","f":485,"l":0,"gf":485,"gl":0,"more":"Crustaceans 0.5-3 mm long, the whole body inside a hinged two-valved shell; they swim with their antennae and graze, filter or scavenge. Their tiny shells are among the commonest microfossils of all, so abundant and varied that geologists use them to date and correlate rocks."},"Mites and springtails":{"first":"Early Devonian, ~410 Ma (springtails, Rhynie chert, Scotland)","last":"Still living","status":"Living relatives: mites and springtails are among the most numerous animals in soils today.","group":"Mites (Acari) and springtails (Collembola), ~410 Ma-present","f":410,"l":0,"gf":410,"gl":0,"more":"Among the first animals of the new soils. The springtail Rhyniella is preserved in the Rhynie chert (~410 Ma); mites are known from Gilboa, New York (~385 Ma), where they fed on fungi and rotting plant matter. Together they helped turn dead plants into soil."},"Burrowing worms":{"first":"Cambrian, ~530 Ma (burrows)","last":"Still living","status":"Living relatives: ragworms, lugworms and earthworms (annelids).","group":"Annelid worms, ~520 Ma-present","f":530,"l":0,"gf":530,"gl":0,"more":"Soft-bodied worms almost never fossilise, but their burrows do: U-shaped burrows like a lugworm's (Arenicolites) and other traces are common in tidal-flat rocks from the Cambrian on. Burrowers mix and aerate the mud, which is part of why a living flat smells and looks the way it does."},"Microbial mats and green algae":{"first":"Archean, ~3,500 Ma (microbial mats)","last":"Still living","status":"Living relatives: microbial mats still grow on tidal flats and in salt marshes today.","group":"Cyanobacteria and other microbes; green algae","f":3500,"l":0,"gf":3500,"gl":0,"more":"Mats like these are the oldest ecosystems known, building stromatolites more than 3 billion years ago. Grazing animals and plants pushed them to the edges; on tidal flats, where few grazers can live, they still bind the mud, and leave wrinkled surfaces in the rock."}};
// the finds take the range of what they come from
RANGES["A stranded Bothriolepis"] = RANGES["Bothriolepis canadensis"];
RANGES["A stranded Eusthenopteron"] = RANGES["Eusthenopteron foordi"];
RANGES["A bed of dead fish"] = RANGES["Bothriolepis canadensis"];
RANGES["A fertile branch of Archaeopteris"] = RANGES["Archaeopteris"];
RANGES["Archaeopteris, young"] = RANGES["Archaeopteris"];
RANGES["Archaeopteris, an old giant"] = RANGES["Archaeopteris"];
RANGES["A dead tree, still standing"] = RANGES["Archaeopteris"];
RANGES["A fallen giant"] = RANGES["Archaeopteris"];
RANGES["Fallen log"] = RANGES["Archaeopteris"];
RANGES["The drift line"] = RANGES["Archaeopteris"];
RANGES["A log jam"] = RANGES["Archaeopteris"];
const FOSSILS = {
  "Eusthenopteron foordi": "Named by J. F. Whiteaves in 1881 from Miguasha, where many complete specimens have been found since. Erik Jarvik spent decades grinding fossil skulls away thin slice by thin slice and drawing each one, rebuilding its head bone by bone; it became one of the best-known fossil animals in the world. The bones of its fins - one bone, then two, then more - match the arm bones of land vertebrates, yours included.",
  "Elpistostege watsoni": "First known only from part of a skull roof, described by T. S. Westoll in 1938. In 2010 a complete fish 1.57 m long was found at Miguasha, and its description in 2020 (Cloutier and colleagues, in Nature) showed bones in its pectoral fin arranged like the digits of a hand, still inside a fin.",
  "Bothriolepis canadensis": "Named by Whiteaves in 1880 from Miguasha, where it is the commonest fish: thousands of specimens, many with the armour complete and uncrushed. Because there are so many, of every size, it is one of the best-studied placoderms; specimens even preserve traces of the soft body behind the armour.",
  "Scaumenacia curta": "Named by Whiteaves in 1881 from Miguasha, where it is one of the common fishes; complete skeletons show the long second dorsal fin and the crushing tooth plates of a lungfish.",
  "Fleurantia denticulata": "Described in 1937 (Graham-Smith and Westoll) from Miguasha, where it is rare: a long-snouted lungfish known from relatively few specimens.",
  "Quebecius quebecensis": "Described from Miguasha in the late 1800s; a porolepiform lobe-finned fish, known from relatively few specimens there.",
  "Miguashaia bureaui": "Described by H.-P. Schultze in 1973 from Miguasha: one of the earliest coelacanths, important because it shows features of the line before the coelacanth body plan was fixed. Coelacanths were thought extinct until a living one was caught in 1938.",
  "Cheirolepis canadensis": "Named by Whiteaves in 1881 from Miguasha; one of the earliest well-known ray-finned fishes, the group to which almost all living fishes belong.",
  "Triazeugacanthus affinis": "Named by Whiteaves in 1887 from Miguasha, where it is abundant. Specimens range from larvae to adults, so its growth can be followed step by step; this is much of why Miguasha is thought to have been a nursery.",
  "Homalacanthus concinnus": "Named by Whiteaves in the 1880s from Miguasha; an acanthodian known from complete fish with their long fin spines in place.",
  "Euphanerops longaevus": "Described by A. S. Woodward in 1900 from Miguasha, and known from thousands of specimens. Because it has no bone, what it was has long been argued; restudy of exceptionally preserved specimens shows a jawless, anaspid-like fish.",
  "Endeiolepis aneri": "Described by E. Stensiö in 1939 from Miguasha: a jawless, anaspid-like fish, rare there.",
  "Escuminaspis laticeps": "An osteostracan from Miguasha, known from its distinctive bony head shields; it takes its name from the Escuminac Formation, the rocks of Miguasha.",
  "Levesquaspis patteni": "An osteostracan from Miguasha, known from its head shields; rarer than Escuminaspis.",
  "Holoptychius jarviki": "Described in 1996 (Cloutier and Schultze) from Miguasha. Holoptychius fossils turn up in Late Devonian rocks across the world; its big, ridged scales are among the commonest Devonian fish fossils in places.",
  "Plourdosteus canadensis": "Miguasha's only arthrodire, known from its head and chest armour; it was described in the late 1800s.",
  "Asmusia membranacea": "Clam shrimp (conchostracans) are among the few invertebrates found at Miguasha: their small two-valved shells, often in numbers on a bedding plane.",
  "Petaloscorpio bureaui": "A scorpion described from Miguasha in 1986, one of the rare land animals from the site, washed in with plant debris.",
  "Archaeopteris": "Its leafy branches were named Archaeopteris by J. W. Dawson in 1871, and thought to be a fern. In 1960 Charles Beck found Archaeopteris foliage attached to wood long known as Callixylon, a conifer-like wood found as big logs: the 'fern' was a tree. At Miguasha, Archaeopteris halliana is the commonest plant fossil, washed into the estuary.",
  "Archaeopteris, young": "Young Archaeopteris are known from small trunks and branch systems; the tree's growth from sapling to giant has been worked out from fossil wood and from the scars where branches were shed.",
  "Archaeopteris, an old giant": "Fossil logs of Callixylon, the wood of Archaeopteris, reach about 1.5 m across and over 10 m long, from Late Devonian rocks in North America, Europe, Africa and elsewhere.",
  "Cladoxylopsid": "The fossil stumps at Gilboa, New York, were found in the 1870s and exposed again after floods in the 1920s: the oldest known forest. Their tops were a mystery until 2007, when complete crowns (named Wattieza) were described; in 2012 the forest floor itself was uncovered, with the trees' root patterns still in place.",
  "Tree lycopsid (Protolepidodendropsis-type)": "On Svalbard, rocks of this age preserve a forest of lycopsid trees still rooted where they grew, densely packed: described in 2015 (Berry and Marshall). Lycopsids are the relatives of today's clubmosses and quillworts.",
  "Small lycopsids": "Small, herb-like lycopsids are common in Devonian rocks around the world; they are known from stems covered in tiny leaves and from cones of spore sacs.",
  "Small horsetail relatives": "Early horsetail relatives (sphenopsids) are known from Middle and Late Devonian rocks as jointed stems with whorls of small, forked leaves.",
  "Barinophyton-type plant": "Barinophytes are known from Late Devonian rocks of North America and elsewhere, by their odd fertile spikes with the spore sacs in two rows; how they relate to other plants is still argued.",
  "Psilophyton-type plants": "Psilophyton was named by J. W. Dawson in 1859 from Early Devonian rocks of the Gaspé Peninsula - not far from Miguasha, but about 20 million years older. Plants like it, leafless forking stems, were among the first land plants studied.",
  "Early fern-like plants": "Early fern-like plants (such as the iridopterids and zygopterids) are known from Middle and Late Devonian rocks, often as three-dimensionally preserved stems with intricate inner anatomy.",
  "Shrubby progymnosperm": "Aneurophytes such as Tetraxylopteris and Triloboxylon are known from Middle and Late Devonian rocks of New York and elsewhere, as shrubby, three-dimensional branching systems.",
  "Mosses and liverworts": "Mosses and liverworts hardly fossilize; a few Devonian liverworts are known, but their record is far poorer than their importance.",
  "Prototaxites": "Named by J. W. Dawson in 1859, also from Gaspé, and thought to be a rotting conifer. In 2001 it was argued to be a giant fungus; work since has argued it may be something else entirely, an extinct lineage. It is known from trunks over a metre across.",
  "Stoneworts (charophytes)": "Stoneworts fossilize as their small, calcified reproductive bodies (gyrogonites) and stems, known from the Silurian onward.",
  "Hallipterus-type sea scorpion": "Hallipterus excelsior is known only from its head shield, mouthparts and spiny front legs, from the Catskill beds of New York and Pennsylvania (the genus was set up by Kjellesvig-Waering in 1963, its name honouring the palaeontologist James Hall; reviewed by Tetlie in 2008); the shield is about 25 cm long, so the whole animal was over a metre. At Lode, Latvia, segments of an unnamed eurypterid suggest adults of about 1 m (Upeniece 2011); Miguasha has rare fragments of large eurypterids (Schultze and Cloutier 1996).",
  "Adelophthalmus-type eurypterid": "Adelophthalmus is the longest-lived eurypterid genus, from the Devonian to the Permian, mostly in brackish and fresh-water rocks.",
  "Horseshoe crab relative": "Kasibelinurus is known from Devonian rocks of Australia, and a related form ('Kasibelinurus' randalli) from Pennsylvania: among the oldest horseshoe crab relatives of their kind. Xiphosurans go back further still, to the Ordovician.",
  "Archanodon-type mussel": "Archanodon is known from Late Devonian river rocks of the Old Red Sandstone and the Catskill Mountains, sometimes preserved in the burrows it dug.",
  "Centipede": "Devonobius, a centipede, is known from Gilboa, New York (about 385 million years old); centipedes are known from the Silurian onward.",
  "Seed shrimps (ostracods)": "Not preserved at Miguasha. Ostracod shells are known from countless Devonian rocks, marine, brackish and fresh-water; they are shown here because a living estuary of the time would certainly have held them.",
  "Mites and springtails": "Not preserved at Miguasha. Springtails are known from the Rhynie chert, Scotland (~410 Ma); mites from Gilboa, New York (~385 Ma; Norton and others 1988). Tiny, soft and land-living, they fossilise only in exceptional deposits.",
  "Burrowing worms": "The worms themselves are not preserved at Miguasha. Burrows and trails of soft-bodied burrowers are common trace fossils in Devonian tidal-flat and estuary rocks.",
  "Microbial mats and green algae": "Not preserved at Miguasha itself. Wrinkle structures left by microbial mats are found in tidal-flat rocks of every age, and cyanobacteria and green algae are known as fossils from long before the Devonian.",
  "Attercopus-type arachnid": "Attercopus fimbriunguis, from Gilboa, New York, was first thought to be the oldest spider; its silk-producing spigots, without true spinnerets, showed it to be a close relative of spiders instead (described 2008)." };
const fossilNote = sp => FOSSILS[sp.genus] ?? (sp.phylum === FD ? "" : `Known from ${Object.keys(sp.at || {}).map(k => SITES[k]?.name).filter(Boolean).join("; ") || "Devonian rocks"}.`);
// Pictures for the specimen cards: freely licensed fossil photographs and scientific reconstructions from Wikimedia Commons, chosen
// from the images on each species' Wikipedia article and checked by eye. Each is captioned as exactly what it is - a fossil of this
// species, a reconstruction, or a relative, named as such - with its author and licence; click one (on a screen) to open its page.
const PICS = {"Eusthenopteron foordi": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/5/59/Eusthenopteron_foordi_1.JPG/500px-Eusthenopteron_foordi_1.JPG", "page": "https://commons.wikimedia.org/wiki/File:Eusthenopteron_foordi_1.JPG", "kind": "Fossil", "cap": "Eusthenopteron foordi", "credit": "Ghedoghedo, CC BY-SA 3.0"}, {"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/2/24/Eusthenopteron_BW.jpg/500px-Eusthenopteron_BW.jpg", "page": "https://commons.wikimedia.org/wiki/File:Eusthenopteron_BW.jpg", "kind": "Reconstruction", "cap": "Eusthenopteron, by Nobu Tamura", "credit": "Nobu Tamura, CC BY 2.5"}], "Elpistostege watsoni": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/f/fa/Elpistostege_watsoni.jpg/500px-Elpistostege_watsoni.jpg", "page": "https://commons.wikimedia.org/wiki/File:Elpistostege_watsoni.jpg", "kind": "Fossil", "cap": "The complete Elpistostege, at Miguasha National Park", "credit": "Placoderm2, CC BY-SA 4.0"}], "Bothriolepis canadensis": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/6/62/Bothriolepis_canadensis-001.JPG/500px-Bothriolepis_canadensis-001.JPG", "page": "https://commons.wikimedia.org/wiki/File:Bothriolepis_canadensis-001.JPG", "kind": "Fossil", "cap": "Bothriolepis canadensis", "credit": "Hectonichus, CC BY-SA 3.0"}, {"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f5/Bothriolepis_canadensis_based_on_2014_reconstruction.jpg/500px-Bothriolepis_canadensis_based_on_2014_reconstruction.jpg", "page": "https://commons.wikimedia.org/wiki/File:Bothriolepis_canadensis_based_on_2014_reconstruction.jpg", "kind": "Reconstruction", "cap": "Bothriolepis canadensis (after a 2014 study)", "credit": "Paleobiome, CC0"}], "Bothriolepis": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6b/Bothriolepis_canadensis_fm.jpg/500px-Bothriolepis_canadensis_fm.jpg", "page": "https://commons.wikimedia.org/wiki/File:Bothriolepis_canadensis_fm.jpg", "kind": "Fossil", "cap": "Bothriolepis canadensis armour", "credit": "Smokeybjb, CC BY-SA 3.0"}, {"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f5/Bothriolepis_canadensis_based_on_2014_reconstruction.jpg/500px-Bothriolepis_canadensis_based_on_2014_reconstruction.jpg", "page": "https://commons.wikimedia.org/wiki/File:Bothriolepis_canadensis_based_on_2014_reconstruction.jpg", "kind": "Reconstruction", "cap": "Bothriolepis canadensis (after a 2014 study)", "credit": "Paleobiome, CC0"}], "Scaumenacia curta": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/9/99/Scaumenacia_curta_%28fossil_lungfish%29_%28cropped%29.jpg/500px-Scaumenacia_curta_%28fossil_lungfish%29_%28cropped%29.jpg", "page": "https://commons.wikimedia.org/wiki/File:Scaumenacia_curta_(fossil_lungfish)_(cropped).jpg", "kind": "Fossil", "cap": "Scaumenacia curta", "credit": "Bloopityboop, CC BY-SA 4.0"}, {"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/4/43/Scaumenacia_curta_%26_Bothriolepis_canadensis.JPG/500px-Scaumenacia_curta_%26_Bothriolepis_canadensis.JPG", "page": "https://commons.wikimedia.org/wiki/File:Scaumenacia_curta_%26_Bothriolepis_canadensis.JPG", "kind": "Fossil", "cap": "Scaumenacia and Bothriolepis on one slab", "credit": "Ghedoghedo, CC BY-SA 3.0"}], "Fleurantia denticulata": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b7/Phaneropleuron_andersoni.jpg/500px-Phaneropleuron_andersoni.jpg", "page": "https://commons.wikimedia.org/wiki/File:Phaneropleuron_andersoni.jpg", "kind": "A relative, reconstructed", "cap": "Phaneropleuron, a Devonian lungfish (old drawing)", "credit": "Lankester Edwin Ray, Public domain"}], "Quebecius quebecensis": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/0/09/Quebecius.jpg/500px-Quebecius.jpg", "page": "https://commons.wikimedia.org/wiki/File:Quebecius.jpg", "kind": "Reconstruction", "cap": "Quebecius, drawn by Daeng Dino", "credit": "Daeng Dino, CC BY 4.0"}, {"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f1/Quebecius_quebecensis.png/500px-Quebecius_quebecensis.png", "page": "https://commons.wikimedia.org/wiki/File:Quebecius_quebecensis.png", "kind": "Reconstruction", "cap": "Quebecius quebecensis", "credit": "SeismicShrimp, CC BY 4.0"}], "Miguashaia bureaui": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d1/Miguashaia_DB112_%28cropped%29.jpg/500px-Miguashaia_DB112_%28cropped%29.jpg", "page": "https://commons.wikimedia.org/wiki/File:Miguashaia_DB112_(cropped).jpg", "kind": "Reconstruction", "cap": "Miguashaia, by Dmitry Bogdanov", "credit": "DiBgd, CC BY-SA 4.0"}], "Cheirolepis canadensis": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/7/7e/Cheirolepis_canadensis.jpg/500px-Cheirolepis_canadensis.jpg", "page": "https://commons.wikimedia.org/wiki/File:Cheirolepis_canadensis.jpg", "kind": "Fossil", "cap": "Cheirolepis canadensis", "credit": "Placoderm2, CC BY-SA 4.0"}, {"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/4/43/Cheirolepis.jpg/500px-Cheirolepis.jpg", "page": "https://commons.wikimedia.org/wiki/File:Cheirolepis.jpg", "kind": "Reconstruction", "cap": "Cheirolepis", "credit": "Smokeybjb, CC BY-SA 3.0"}], "Plourdosteus canadensis": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/3/38/Plourdosteus_speciesDB15_2.jpg/500px-Plourdosteus_speciesDB15_2.jpg", "page": "https://commons.wikimedia.org/wiki/File:Plourdosteus_speciesDB15_2.jpg", "kind": "Reconstruction", "cap": "Plourdosteus species; P. canadensis top left", "credit": "DiBgd, CC BY-SA 4.0"}], "Triazeugacanthus affinis": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3d/Triazeugacanthus_affinis_development.png/500px-Triazeugacanthus_affinis_development.png", "page": "https://commons.wikimedia.org/wiki/File:Triazeugacanthus_affinis_development.png", "kind": "Fossil", "cap": "Fossils from larva to adult, with outlines (Chevrinais et al.)", "credit": "Marion Chevrinais, Jean-Yves Sire, Richard Cloutier, CC BY 4.0"}, {"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/b/bd/Diplacanthus.png/500px-Diplacanthus.png", "page": "https://commons.wikimedia.org/wiki/File:Diplacanthus.png", "kind": "A relative, reconstructed", "cap": "Diplacanthus, a related acanthodian", "credit": "SeismicShrimp, CC BY 4.0"}], "Diplacanthus": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5e/Diplacanthus_striatus_fossil_fish_%28Lower_Devonian%3B_Scotland%29_%2815149695488%29.jpg/500px-Diplacanthus_striatus_fossil_fish_%28Lower_Devonian%3B_Scotland%29_%2815149695488%29.jpg", "page": "https://commons.wikimedia.org/wiki/File:Diplacanthus_striatus_fossil_fish_(Lower_Devonian;_Scotland)_(15149695488).jpg", "kind": "Fossil", "cap": "Diplacanthus striatus, Scotland", "credit": "James St. John, CC BY 2.0"}, {"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/b/bd/Diplacanthus.png/500px-Diplacanthus.png", "page": "https://commons.wikimedia.org/wiki/File:Diplacanthus.png", "kind": "Reconstruction", "cap": "Diplacanthus", "credit": "SeismicShrimp, CC BY 4.0"}], "Homalacanthus concinnus": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5e/Diplacanthus_striatus_fossil_fish_%28Lower_Devonian%3B_Scotland%29_%2815149695488%29.jpg/500px-Diplacanthus_striatus_fossil_fish_%28Lower_Devonian%3B_Scotland%29_%2815149695488%29.jpg", "page": "https://commons.wikimedia.org/wiki/File:Diplacanthus_striatus_fossil_fish_(Lower_Devonian;_Scotland)_(15149695488).jpg", "kind": "Fossil of a relative", "cap": "Diplacanthus, another acanthodian", "credit": "James St. John, CC BY 2.0"}, {"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/b/bd/Diplacanthus.png/500px-Diplacanthus.png", "page": "https://commons.wikimedia.org/wiki/File:Diplacanthus.png", "kind": "A relative, reconstructed", "cap": "Diplacanthus, another acanthodian", "credit": "SeismicShrimp, CC BY 4.0"}], "Euphanerops longaevus": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a6/Anaspida.png/500px-Anaspida.png", "page": "https://commons.wikimedia.org/wiki/File:Anaspida.png", "kind": "A relative, reconstructed", "cap": "Anaspid jawless fishes, by Philippe Janvier", "credit": "Philippe Janvier, CC BY 3.0"}], "Endeiolepis aneri": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a6/Anaspida.png/500px-Anaspida.png", "page": "https://commons.wikimedia.org/wiki/File:Anaspida.png", "kind": "A relative, reconstructed", "cap": "Anaspid jawless fishes, by Philippe Janvier", "credit": "Philippe Janvier, CC BY 3.0"}], "Holoptychius jarviki": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/b/bc/Holoptychius_andersoni.jpg/500px-Holoptychius_andersoni.jpg", "page": "https://commons.wikimedia.org/wiki/File:Holoptychius_andersoni.jpg", "kind": "Fossil of a relative", "cap": "Holoptychius andersoni, another species", "credit": "Ghedoghedo, CC BY-SA 3.0"}, {"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/8/85/Holoptychius_sp._2.jpg/500px-Holoptychius_sp._2.jpg", "page": "https://commons.wikimedia.org/wiki/File:Holoptychius_sp._2.jpg", "kind": "Reconstruction", "cap": "Holoptychius, by Dmitry Bogdanov", "credit": "DiBgd, CC BY-SA 4.0"}], "Holoptychius bergmanni": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/b/bc/Holoptychius_andersoni.jpg/500px-Holoptychius_andersoni.jpg", "page": "https://commons.wikimedia.org/wiki/File:Holoptychius_andersoni.jpg", "kind": "Fossil of a relative", "cap": "Holoptychius andersoni, another species", "credit": "Ghedoghedo, CC BY-SA 3.0"}, {"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/8/85/Holoptychius_sp._2.jpg/500px-Holoptychius_sp._2.jpg", "page": "https://commons.wikimedia.org/wiki/File:Holoptychius_sp._2.jpg", "kind": "Reconstruction", "cap": "Holoptychius, by Dmitry Bogdanov", "credit": "DiBgd, CC BY-SA 4.0"}], "Archaeopteris": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/8/8f/Archaeopteris_hibernica_2.JPG/500px-Archaeopteris_hibernica_2.JPG", "page": "https://commons.wikimedia.org/wiki/File:Archaeopteris_hibernica_2.JPG", "kind": "Fossil", "cap": "Archaeopteris leafy branch (A. hibernica)", "credit": "User:Daderot (modified by User:Kontos), Public domain"}, {"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/4/45/Archaeopteris_reconstruction.jpg/500px-Archaeopteris_reconstruction.jpg", "page": "https://commons.wikimedia.org/wiki/File:Archaeopteris_reconstruction.jpg", "kind": "Reconstruction", "cap": "Archaeopteris, by G. Retallack", "credit": "Retallack, CC BY-SA 4.0"}], "Archaeopteris, young": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/7/72/Archaeopteris_halliana.jpg/500px-Archaeopteris_halliana.jpg", "page": "https://commons.wikimedia.org/wiki/File:Archaeopteris_halliana.jpg", "kind": "Fossil", "cap": "Archaeopteris halliana, the Miguasha species", "credit": "Ghedoghedo, CC BY-SA 4.0"}, {"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/4/45/Archaeopteris_reconstruction.jpg/500px-Archaeopteris_reconstruction.jpg", "page": "https://commons.wikimedia.org/wiki/File:Archaeopteris_reconstruction.jpg", "kind": "Reconstruction", "cap": "Archaeopteris, by G. Retallack", "credit": "Retallack, CC BY-SA 4.0"}], "Archaeopteris, an old giant": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/0/0a/Callixylon_whiteanum.jpg/500px-Callixylon_whiteanum.jpg", "page": "https://commons.wikimedia.org/wiki/File:Callixylon_whiteanum.jpg", "kind": "Fossil", "cap": "Callixylon: fossil wood of Archaeopteris", "credit": "Retallack, CC BY-SA 4.0"}, {"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/4/45/Archaeopteris_reconstruction.jpg/500px-Archaeopteris_reconstruction.jpg", "page": "https://commons.wikimedia.org/wiki/File:Archaeopteris_reconstruction.jpg", "kind": "Reconstruction", "cap": "Archaeopteris, by G. Retallack", "credit": "Retallack, CC BY-SA 4.0"}], "A fertile branch of Archaeopteris": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/7/72/Archaeopteris_halliana.jpg/500px-Archaeopteris_halliana.jpg", "page": "https://commons.wikimedia.org/wiki/File:Archaeopteris_halliana.jpg", "kind": "Fossil", "cap": "Archaeopteris halliana", "credit": "Ghedoghedo, CC BY-SA 4.0"}], "Cladoxylopsid": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/3/30/Eospermatopteris_erianus.jpg/500px-Eospermatopteris_erianus.jpg", "page": "https://commons.wikimedia.org/wiki/File:Eospermatopteris_erianus.jpg", "kind": "Fossil", "cap": "A Gilboa tree stump (Eospermatopteris)", "credit": "Eduard Solà, CC BY-SA 3.0"}, {"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/1/1b/Wattieza_casasii.jpg/500px-Wattieza_casasii.jpg", "page": "https://commons.wikimedia.org/wiki/File:Wattieza_casasii.jpg", "kind": "Fossil", "cap": "Wattieza: the crown of the same kind of tree", "credit": "AstroboyUltra, CC BY-SA 4.0"}], "Barinophyton-type plant": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b5/Barinophyton_citruliforme.jpg/500px-Barinophyton_citruliforme.jpg", "page": "https://commons.wikimedia.org/wiki/File:Barinophyton_citruliforme.jpg", "kind": "Fossil", "cap": "Barinophyton citrulliforme", "credit": "Skye McDavid, CC BY 4.0"}], "Psilophyton-type plants": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/9/91/Psilophyton_NMNH.jpg/500px-Psilophyton_NMNH.jpg", "page": "https://commons.wikimedia.org/wiki/File:Psilophyton_NMNH.jpg", "kind": "Fossil", "cap": "Psilophyton crenulatum", "credit": "Jonathan Chen, CC BY-SA 4.0"}, {"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3b/Psilophyton_dawsonii-rev.jpg/500px-Psilophyton_dawsonii-rev.jpg", "page": "https://commons.wikimedia.org/wiki/File:Psilophyton_dawsonii-rev.jpg", "kind": "Fossil", "cap": "Psilophyton dawsonii", "credit": "Original by Ghedoghedo; modified by Peter coxhead, CC BY-SA 3.0"}], "Prototaxites": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/f/fa/Prototaxites_milwaukeensis.jpg/500px-Prototaxites_milwaukeensis.jpg", "page": "https://commons.wikimedia.org/wiki/File:Prototaxites_milwaukeensis.jpg", "kind": "Fossil", "cap": "Prototaxites milwaukeensis", "credit": "Kennethgass, CC BY-SA 4.0"}, {"u": "https://upload.wikimedia.org/wikipedia/commons/9/99/Prototaxites_Dawson1888.PNG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled", "page": "https://commons.wikimedia.org/wiki/File:Prototaxites_Dawson1888.PNG", "kind": "Reconstruction", "cap": "Dawson's 1888 drawing, as a tree", "credit": "Dawson, Public domain"}], "Adelophthalmus-type eurypterid": [{"u": "https://upload.wikimedia.org/wikipedia/commons/9/94/Adelophthalmus_fossil.png?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled", "page": "https://commons.wikimedia.org/wiki/File:Adelophthalmus_fossil.png", "kind": "Fossil", "cap": "Adelophthalmus, drawn from a fossil (1912)", "credit": "textbook: John Mason Clarke (1857-1925) and Rudolf Ruedemann (1864-1956) illustr, Public domain"}, {"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/2/2c/Adelophthalmus.jpg/500px-Adelophthalmus.jpg", "page": "https://commons.wikimedia.org/wiki/File:Adelophthalmus.jpg", "kind": "Reconstruction", "cap": "Adelophthalmus", "credit": "Corbin Rainbolt, CC BY 4.0"}], "Horseshoe crab relative": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6d/Feart-08-00098-g011.jpg/500px-Feart-08-00098-g011.jpg", "page": "https://commons.wikimedia.org/wiki/File:Feart-08-00098-g011.jpg", "kind": "Fossil", "cap": "Kasibelinurus and relatives (Bicknell and Pates)", "credit": "Russell D. C. Bicknell and Stephen Pates, CC BY 4.0"}], "Attercopus-type arachnid": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/6/63/Attercopus.png/500px-Attercopus.png", "page": "https://commons.wikimedia.org/wiki/File:Attercopus.png", "kind": "Reconstruction", "cap": "Attercopus", "credit": "Qohelet12, CC BY-SA 4.0"}], "Centipede": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f6/Devonobius_delta_specimens.png/500px-Devonobius_delta_specimens.png", "page": "https://commons.wikimedia.org/wiki/File:Devonobius_delta_specimens.png", "kind": "Fossil", "cap": "Devonobius delta, Gilboa", "credit": "Joanna M. Wolfe, Allison C. Daley, David A. Legg, Gregory D. Edgecombe, CC BY 4.0"}], "Tiktaalik roseae": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/f/fa/Tiktaalik_Chicago.JPG/500px-Tiktaalik_Chicago.JPG", "page": "https://commons.wikimedia.org/wiki/File:Tiktaalik_Chicago.JPG", "kind": "Fossil", "cap": "Tiktaalik roseae", "credit": "Eduard Solà, CC BY-SA 3.0"}, {"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/2/2b/Tiktaalik_roseae_life_restor.jpg/500px-Tiktaalik_roseae_life_restor.jpg", "page": "https://commons.wikimedia.org/wiki/File:Tiktaalik_roseae_life_restor.jpg", "kind": "Reconstruction", "cap": "Tiktaalik, by Zina Deretsky (NSF)", "credit": "Zina Deretsky, National Science Foundation, Public domain"}], "Panderichthys rhombolepis": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/6/62/Panderichthys_skull.JPG/500px-Panderichthys_skull.JPG", "page": "https://commons.wikimedia.org/wiki/File:Panderichthys_skull.JPG", "kind": "Fossil", "cap": "Panderichthys skull", "credit": "Ghedoghedo, CC BY-SA 4.0"}, {"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/7/7e/Panderichthys12DB.jpg/500px-Panderichthys12DB.jpg", "page": "https://commons.wikimedia.org/wiki/File:Panderichthys12DB.jpg", "kind": "Reconstruction", "cap": "Panderichthys, by Dmitry Bogdanov", "credit": "Dmitry Bogdanov, CC BY 3.0"}], "Gogonasus andrewsae": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e7/Gogonasus_NMNH.jpg/500px-Gogonasus_NMNH.jpg", "page": "https://commons.wikimedia.org/wiki/File:Gogonasus_NMNH.jpg", "kind": "Fossil", "cap": "Gogonasus skull", "credit": "Jonathan Chen, CC BY-SA 4.0"}, {"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/d/db/Gogonasus_BW.jpg/500px-Gogonasus_BW.jpg", "page": "https://commons.wikimedia.org/wiki/File:Gogonasus_BW.jpg", "kind": "Reconstruction", "cap": "Gogonasus, by Nobu Tamura", "credit": "Nobu Tamura, CC BY 2.5"}], "Materpiscis attenboroughi": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/7/71/Materpiscis02.JPG/500px-Materpiscis02.JPG", "page": "https://commons.wikimedia.org/wiki/File:Materpiscis02.JPG", "kind": "Reconstruction", "cap": "A museum model of Materpiscis", "credit": "Sularko, CC BY-SA 3.0"}, {"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a5/Materpiscis.png/500px-Materpiscis.png", "page": "https://commons.wikimedia.org/wiki/File:Materpiscis.png", "kind": "Reconstruction", "cap": "Materpiscis with its young", "credit": "Entelognathus, CC BY-SA 4.0"}], "Eastmanosteus calliaspis": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/2/2f/Eastmanosteus_calliaspis_fossil_%28cropped%29.jpg/500px-Eastmanosteus_calliaspis_fossil_%28cropped%29.jpg", "page": "https://commons.wikimedia.org/wiki/File:Eastmanosteus_calliaspis_fossil_(cropped).jpg", "kind": "Fossil", "cap": "Eastmanosteus calliaspis head armour", "credit": "Bloopityboop, CC BY-SA 4.0"}], "Mcnamaraspis kaprios": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e1/Mcnamaraspis_kaprios.png/500px-Mcnamaraspis_kaprios.png", "page": "https://commons.wikimedia.org/wiki/File:Mcnamaraspis_kaprios.png", "kind": "Reconstruction", "cap": "Mcnamaraspis", "credit": "SeismicShrimp, CC BY 4.0"}], "Onychodus jandemarrai": [{"u": "https://upload.wikimedia.org/wikipedia/commons/9/99/Onychodus_jandemarrai_holotype_skull.png?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled", "page": "https://commons.wikimedia.org/wiki/File:Onychodus_jandemarrai_holotype_skull.png", "kind": "Fossil", "cap": "Onychodus jandemarrai skull", "credit": "Kate Trinajstic; Derek E. G. Briggs; John A. Long, CC BY 4.0"}, {"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/9/93/OnychodusDB15.jpg/500px-OnychodusDB15.jpg", "page": "https://commons.wikimedia.org/wiki/File:OnychodusDB15.jpg", "kind": "Reconstruction", "cap": "Onychodus, by Dmitry Bogdanov", "credit": "DiBgd, CC BY-SA 4.0"}], "Griphognathus whitei": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9d/Griphognathus_whitei_skull.png/500px-Griphognathus_whitei_skull.png", "page": "https://commons.wikimedia.org/wiki/File:Griphognathus_whitei_skull.png", "kind": "Fossil", "cap": "Griphognathus whitei skull", "credit": "Kate Trinajstic; Derek E. G. Briggs; John A. Long, CC BY 4.0"}], "Chirodipterus australis": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3f/Chirodipterus_australis.JPG/500px-Chirodipterus_australis.JPG", "page": "https://commons.wikimedia.org/wiki/File:Chirodipterus_australis.JPG", "kind": "Fossil", "cap": "Chirodipterus australis", "credit": "Ghedoghedo, CC BY-SA 3.0"}], "Laccognathus panderi": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f2/Laccognathus_panderi_-_reconstruction.jpg/500px-Laccognathus_panderi_-_reconstruction.jpg", "page": "https://commons.wikimedia.org/wiki/File:Laccognathus_panderi_-_reconstruction.jpg", "kind": "Reconstruction", "cap": "Laccognathus panderi", "credit": "Obsidian Soul Background from File:Sea floor, sea depth.jpg, by Dimitris Siskopo, CC BY-SA 3.0"}], "Qikiqtania wakei": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/7/7d/Qikiqtania_Illustration.png/500px-Qikiqtania_Illustration.png", "page": "https://commons.wikimedia.org/wiki/File:Qikiqtania_Illustration.png", "kind": "Reconstruction", "cap": "Qikiqtania (Stewart et al.)", "credit": "T. A. Stewart, J. B. Lemberg, A. Daly, E. B. Daeschler, & N. H. Shubin, CC BY 4.0"}], "Elginerpeton pancheni": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/b/bf/Elginerpeton_BW.jpg/500px-Elginerpeton_BW.jpg", "page": "https://commons.wikimedia.org/wiki/File:Elginerpeton_BW.jpg", "kind": "Reconstruction", "cap": "Elginerpeton, by Nobu Tamura", "credit": "Nobu Tamura, CC BY 3.0"}], "Phacops": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9a/Enrolled_phacops.jpg/500px-Enrolled_phacops.jpg", "page": "https://commons.wikimedia.org/wiki/File:Enrolled_phacops.jpg", "kind": "Fossil", "cap": "Phacops, rolled up", "credit": "RealGatba, CC BY-SA 4.0"}], "Conodont animal": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/2/2d/ConodontZICA.png/500px-ConodontZICA.png", "page": "https://commons.wikimedia.org/wiki/File:ConodontZICA.png", "kind": "Reconstruction", "cap": "A conodont animal", "credit": "No machine-readable author provided. Haplochromis assumed (based on copyright cl, Public domain"}], "Moythomasia durgaringa": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a6/Moythomasia.jpg/500px-Moythomasia.jpg", "page": "https://commons.wikimedia.org/wiki/File:Moythomasia.jpg", "kind": "Reconstruction", "cap": "Moythomasia", "credit": "Daeng Dino, CC BY-SA 4.0"}], "Compagopiscis croucheri": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/3/32/Compagopiscis_croucheri.png/500px-Compagopiscis_croucheri.png", "page": "https://commons.wikimedia.org/wiki/File:Compagopiscis_croucheri.png", "kind": "Reconstruction", "cap": "Compagopiscis", "credit": "SeismicShrimp, CC BY 4.0"}], "Holonema westolli": [{"u": "https://upload.wikimedia.org/wikipedia/commons/b/ba/Holonema_westolli.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled", "page": "https://commons.wikimedia.org/wiki/File:Holonema_westolli.jpg", "kind": "Reconstruction", "cap": "Holonema", "credit": "Mr Fink (talk), CC BY-SA 3.0"}], "Incisoscutum ritchiei": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/5/58/Incisoscutum_ritchiei.png/500px-Incisoscutum_ritchiei.png", "page": "https://commons.wikimedia.org/wiki/File:Incisoscutum_ritchiei.png", "kind": "Reconstruction", "cap": "Incisoscutum", "credit": "SeismicShrimp, CC BY 4.0"}], "Rolfosteus canningensis": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9d/Rolfosteus_canningensis.png/500px-Rolfosteus_canningensis.png", "page": "https://commons.wikimedia.org/wiki/File:Rolfosteus_canningensis.png", "kind": "Reconstruction", "cap": "Rolfosteus", "credit": "SeismicShrimp, CC BY 4.0"}], "Gogoselachus lingyuani": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/7/70/Gogoselachus_lynbeazleyae_preparation.png/500px-Gogoselachus_lynbeazleyae_preparation.png", "page": "https://commons.wikimedia.org/wiki/File:Gogoselachus_lynbeazleyae_preparation.png", "kind": "Fossil", "cap": "Gogoselachus fossil, being prepared", "credit": "John A. Long, Carole J. Burrow, Michal Ginter, John G. Maisey, Kate M. Trinajsti, CC BY 4.0"}], "A stranded Bothriolepis": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6b/Bothriolepis_canadensis_fm.jpg/500px-Bothriolepis_canadensis_fm.jpg", "page": "https://commons.wikimedia.org/wiki/File:Bothriolepis_canadensis_fm.jpg", "kind": "Fossil", "cap": "Bothriolepis canadensis armour", "credit": "Smokeybjb, CC BY-SA 3.0"}, {"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4d/Miguasha_affleurement_2.jpg/500px-Miguasha_affleurement_2.jpg", "page": "https://commons.wikimedia.org/wiki/File:Miguasha_affleurement_2.jpg", "kind": "Fossil", "cap": "The Miguasha cliffs, where the fossils come from", "credit": "Neumeier, CC BY-SA 3.0"}], "A stranded Eusthenopteron": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/2/2d/Eusthenopteron_foordi_%28fossil_lobe-finned_fish%29.jpg/500px-Eusthenopteron_foordi_%28fossil_lobe-finned_fish%29.jpg", "page": "https://commons.wikimedia.org/wiki/File:Eusthenopteron_foordi_(fossil_lobe-finned_fish).jpg", "kind": "Fossil", "cap": "Eusthenopteron foordi", "credit": "Bloopityboop, CC BY-SA 4.0"}, {"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4d/Miguasha_affleurement_2.jpg/500px-Miguasha_affleurement_2.jpg", "page": "https://commons.wikimedia.org/wiki/File:Miguasha_affleurement_2.jpg", "kind": "Fossil", "cap": "The Miguasha cliffs", "credit": "Neumeier, CC BY-SA 3.0"}], "A bed of dead fish": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/4/43/Scaumenacia_curta_%26_Bothriolepis_canadensis.JPG/500px-Scaumenacia_curta_%26_Bothriolepis_canadensis.JPG", "page": "https://commons.wikimedia.org/wiki/File:Scaumenacia_curta_%26_Bothriolepis_canadensis.JPG", "kind": "Fossil", "cap": "Two kinds of fish on one Miguasha slab", "credit": "Ghedoghedo, CC BY-SA 3.0"}, {"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4d/Miguasha_affleurement_2.jpg/500px-Miguasha_affleurement_2.jpg", "page": "https://commons.wikimedia.org/wiki/File:Miguasha_affleurement_2.jpg", "kind": "Fossil", "cap": "The Miguasha cliffs", "credit": "Neumeier, CC BY-SA 3.0"}], "The drift line": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/7/72/Archaeopteris_halliana.jpg/500px-Archaeopteris_halliana.jpg", "page": "https://commons.wikimedia.org/wiki/File:Archaeopteris_halliana.jpg", "kind": "Fossil", "cap": "Archaeopteris halliana: plant debris in rock", "credit": "Ghedoghedo, CC BY-SA 4.0"}, {"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4d/Miguasha_affleurement_2.jpg/500px-Miguasha_affleurement_2.jpg", "page": "https://commons.wikimedia.org/wiki/File:Miguasha_affleurement_2.jpg", "kind": "Fossil", "cap": "The Miguasha cliffs", "credit": "Neumeier, CC BY-SA 3.0"}], "Hallipterus-type sea scorpion": [{"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5a/Hallipterus_excelsior.png/500px-Hallipterus_excelsior.png", "page": "https://commons.wikimedia.org/wiki/File:Hallipterus_excelsior.png", "kind": "Reconstruction", "cap": "Hallipterus excelsior, after Tetlie 2008", "credit": "Qohelet12, CC BY-SA 4.0"}, {"u": "https://upload.wikimedia.org/wikipedia/commons/thumb/6/65/Hallipterus.png/500px-Hallipterus.png", "page": "https://commons.wikimedia.org/wiki/File:Hallipterus.png", "kind": "Reconstruction", "cap": "Hallipterus, drawn from above", "credit": "Ichthyovenator, CC BY-SA 4.0"}]};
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
const SITE_MA = { miguasha: 380, gogo: 383, fram: 375, lode: 381, scaat: 375 };
const TL_PERIODS = [[443.8, 419.2, "SILURIAN", "SIL."], [419.2, 393.3, "EARLY DEVONIAN", "EARLY DEV."], [393.3, 382.7, "MIDDLE", "MID."], [382.7, 358.9, "LATE DEVONIAN", "LATE DEV."], [358.9, 323.2, "CARBONIFEROUS", "CARB."]];
function drawWhen(g, sp, col) { const R = RANGES[sp.genus] ?? (sp.of ? RANGES[sp.of] : null), x0 = 1036, w = 456, sans = "-apple-system, Helvetica, sans-serif"; let y = 380;
  g.fillStyle = col; g.font = `700 30px ${sans}`; g.fillText("WHEN IT LIVED", x0, y); y += 24;
  if (!R) { g.fillStyle = "#8aa29e"; g.font = `italic 400 26px ${sans}`; cardWrap(g, "Not a species: see the plant or animal it comes from.", x0, y + 34, w, 32, 1540); return; }
  // the scale: 430 to 350 million years ago, left to right, with an arrow running on to today for the lines that survive
  const ma0 = 430, ma1 = 350, X = ma => x0 + (ma0 - Math.min(ma0, Math.max(ma1, ma))) / (ma0 - ma1) * (w - 18), tY = y + 4, TH = 132;
  TL_PERIODS.forEach(([a, b, nm, sh], k) => { const xa = X(a), xb = X(b); g.fillStyle = k % 2 ? "rgba(255,255,255,0.11)" : "rgba(255,255,255,0.05)"; g.fillRect(xa, tY, xb - xa, TH);
    g.font = `600 14px ${sans}`; const t = g.measureText(nm).width < xb - xa - 6 ? nm : sh; if (g.measureText(t).width < xb - xa - 4) { g.fillStyle = "#9fb3af"; g.fillText(t, xa + 3, tY + 17); } });
  g.fillStyle = "#7f9a96"; g.font = `400 15px ${sans}`; for (const ma of [420, 400, 380, 360]) { g.fillRect(X(ma), tY + TH, 1, 6); g.fillText(ma + "", X(ma) - 12, tY + TH + 22); }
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
function weatherStep(dt, el, under, cam) { const h = gameH + (SITE_MA[SITE_KEY] ?? 0) * 3.1;   // (each site its own weather)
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
