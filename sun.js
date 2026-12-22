// sun.js -- the life of the Sun in your backyard, in mixed reality, at the scale where the Earth is a 12-inch desktop globe: the Sun 33 m
// across (109 ft), its centre about 60 m out from you, a wedge cut out of it so you can see inside. Watch it from the collapse of the gas
// cloud to a white dwarf the size of the globe. Built into sun.html by build.py.
//
// What it rests on: the evolution of a 1.0 solar-mass star of solar composition from the MIST models (MESA Isochrones and Stellar Tracks,
// v1.2: Choi et al. 2016, Dotter 2016, computed with MESA, Paxton et al. 2011-2015): its radius, luminosity, surface temperature, mass,
// central temperature and density, the degeneracy of its centre, its helium and carbon-oxygen cores, all from the model (sun_track.js).
// The layers inside are drawn from the standard solar model for today's Sun (core to 0.25 R, radiative zone to 0.713 R, convection zone
// above; Bahcall et al. 2005) and, for the later stages, from the models' cores (the size of a degenerate core from its mass, Eggleton's
// mass-radius relation); their widths and temperatures there are approximate. The collapse of the cloud before the model track starts is an
// illustration of the accepted picture, not a model; so is the planetary nebula; so is the white dwarf's cooling after the track ends.
const IS_HEADSET = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); renderer.setClearColor(0x000000, 0); renderer.setPixelRatio(Math.min(devicePixelRatio, IS_HEADSET ? 1 : 2)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.xr.enabled = true; document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 40000), rig = new THREE.Group(); rig.add(camera); scene.add(rig); camera.position.set(0, 1.6, 0);
addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clampN = THREE.MathUtils.clamp, lerpN = THREE.MathUtils.lerp, UP = V3(0, 1, 0), TAU = Math.PI * 2, DEG = Math.PI / 180;
const sstep = (a, b, x) => { const t = clampN((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------- the scale: the Earth (12,742 km across) is a 12-inch globe ----------
const SCALE = 0.3048 / 12.742e6, RSUN = 6.957e8 * SCALE, AU = 1.496e11 * SCALE, REARTH_RSUN = 6371 / 695700;   // RSUN = 16.6 m, AU = 3.58 km
const fmtLen = m => m < 1 ? Math.round(m * 100) + " cm (" + (m / 0.0254).toFixed(0) + " in)" : m < 1000 ? Math.round(m) + " m (" + Math.round(m / 0.3048) + " ft)" : (m / 1000).toFixed(1) + " km (" + (m / 1609).toFixed(1) + " mi)";

// ---------- the model track: one row per evolutionary point ----------
const C = Object.fromEntries(TRACK_COLS.map((k, i) => [k, i])), NROW = TRACK.length;
// the show's clock: each stage of the Sun's life gets its share of seconds (its real length runs from seconds to billions of years)
const SEGS = [
  { key: "collapse", name: "A cloud collapses", r0: -1, r1: 0, secs: 40 },
  { key: "pms", name: "The newborn Sun contracts", r0: 0, r1: 201, secs: 34 },
  { key: "ms", name: "The main sequence: hydrogen fusion in the core", r0: 201, r1: 453, secs: 60 },
  { key: "rgb", name: "Subgiant and red giant", r0: 453, r1: 604, secs: 50 },
  { key: "flash", name: "The helium flash", r0: 604, r1: 630, secs: 16 },
  { key: "cheb", name: "Helium fusion in the core", r0: 630, r1: 706, secs: 24 },
  { key: "eagb", name: "A red giant again: the asymptotic giant branch", r0: 706, r1: 807, secs: 20 },
  { key: "tpagb", name: "Thermal pulses: the outer layers blown away", r0: 807, r1: 1408, secs: 44 },
  { key: "pagb", name: "The core laid bare: a planetary nebula", r0: 1408, r1: 1709, secs: 26 },
  { key: "wd", name: "A white dwarf cools", r0: 1709, r1: NROW - 1, secs: 30 }];
let acc = 0; for (const s of SEGS) { s.t0 = acc; acc += s.secs; s.t1 = acc; } const SHOW_LEN = acc;
const segAt = t => SEGS.find(s => t < s.t1) || SEGS[SEGS.length - 1];
const rowAt = t => { const s = segAt(t); return lerpN(s.r0, s.r1, clampN((t - s.t0) / s.secs, 0, 1)); };
const tOfRow = r => { for (const s of SEGS) if (r <= s.r1) return s.t0 + (r - s.r0) / (s.r1 - s.r0) * s.secs; return SHOW_LEN; };
const ROW_TODAY = (() => { let b = 0; for (let i = 0; i < NROW; i++) if (Math.abs(TRACK[i][C.age] - 4.57e9) < Math.abs(TRACK[b][C.age] - 4.57e9)) b = i; return b; })();
// the state at a (fractional) row: interpolated
function stateAt(r) { const i = clampN(Math.floor(r), 0, NROW - 1), j = Math.min(NROW - 1, i + 1), f = clampN(r - i, 0, 1), A = TRACK[i], B = TRACK[j], S = {};
  for (const k of TRACK_COLS) S[k] = k === "ph" || k === "ext" ? (f < 0.5 ? A[C[k]] : B[C[k]]) : lerpN(A[C[k]], B[C[k]], f);
  S.R = 10 ** S.lR; S.L = 10 ** S.lL; S.Teff = 10 ** S.lT; S.Tc = 10 ** S.lTc; S.rhoc = 10 ** S.lRc; S.row = r; return S; }
// Eggleton's mass-radius relation for a cold degenerate (white dwarf) core, in solar radii (Verbunt and Rappaport 1988)
const EGG = (m, mch = 1.44, mp = 0.00057) => 0.0114 * Math.sqrt(Math.max(1e-9, (m / mch) ** (-2 / 3) - (m / mch) ** (2 / 3))) * (1 + 3.5 * (m / mp) ** (-2 / 3) + mp / m) ** (-2 / 3);
const fmtAge = a => a < 1e6 ? Math.round(a / 1e3).toLocaleString() + " thousand years" : a < 1e9 ? (a / 1e6).toFixed(a < 1e7 ? 2 : 1) + " million years" : (a / 1e9).toFixed(a > 11.3e9 ? 5 : 3) + " billion years";
const fmtT = T => T >= 1e6 ? (T / 1e6).toFixed(T < 1e7 ? 1 : 0) + " million K" : Math.round(T).toLocaleString() + " K";

// ---------- the colour of a hot body: Planck's law through the CIE colour-matching functions (Wyman, Sloan and Shirley 2013 fits) ----------
function bbColor(T) { const g = (x, m, s1, s2) => { const t = (x - m) * (x < m ? s1 : s2); return Math.exp(-0.5 * t * t); }; let X = 0, Y = 0, Z = 0;
  for (let l = 380; l <= 780; l += 5) { const lm = l * 1e-9, B = 1 / (lm ** 5 * (Math.exp(0.014388 / (lm * T)) - 1));
    X += B * (1.056 * g(l, 599.8, 0.0264, 0.0323) + 0.362 * g(l, 442.0, 0.0624, 0.0374) - 0.065 * g(l, 501.1, 0.049, 0.0382)); Y += B * (0.821 * g(l, 568.8, 0.0213, 0.0247) + 0.286 * g(l, 530.9, 0.0613, 0.0322)); Z += B * (1.217 * g(l, 437.0, 0.0845, 0.0278) + 0.681 * g(l, 459.0, 0.0385, 0.0725)); }
  let r = 3.2406 * X - 1.5372 * Y - 0.4986 * Z, gg = -0.9689 * X + 1.8758 * Y + 0.0415 * Z, b = 0.0557 * X - 0.204 * Y + 1.057 * Z; r = Math.max(0, r); gg = Math.max(0, gg); b = Math.max(0, b); const m = Math.max(r, gg, b); return [r / m, gg / m, b / m]; }   // linear RGB, brightest channel 1
const BB = (() => { const t = []; for (let k = 0; k <= 200; k++) t.push(bbColor(1500 * Math.pow(200000 / 1500, k / 200))); return T => { const x = clampN(Math.log(T / 1500) / Math.log(200000 / 1500) * 200, 0, 200), i = Math.floor(x), j = Math.min(200, i + 1), f = x - i; return t[i].map((v, c) => lerpN(v, t[j][c], f)); }; })();

// ---------- where things are: you stand at the origin; the Sun's centre SPOT metres out along HEADING, HUP metres above your ground ----------
let SPOT = 45, HUP = RSUN + 0.3, DROP = 0, HEADING = V3(0, 0, -1), arMode = false, started = false;
const STAR = new THREE.Group(); scene.add(STAR);   // at the Sun's centre; its -z axis points back toward you (the wedge faces you)
const HOME = V3();
// the ground: in mixed reality not drawn, but it hides what would be below your real ground; on a screen, a lawn at night and a sky
const GROUND = new THREE.Mesh(new THREE.PlaneGeometry(60000, 60000).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ colorWrite: false })); GROUND.renderOrder = -5; GROUND.visible = false; scene.add(GROUND);
const YARD = new THREE.Group(); scene.add(YARD);
{ const lawn = new THREE.Mesh(new THREE.PlaneGeometry(60000, 60000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x24301e, roughness: 1 })); YARD.add(lawn);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(30000, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: "varying vec3 vd; void main(){ vd = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: "varying vec3 vd; void main(){ float h = max(vd.y, 0.0); vec3 c = mix(vec3(0.05,0.07,0.12), vec3(0.01,0.015,0.04), pow(h, 0.5)); gl_FragColor = vec4(c, 1.0); }" })); sky.renderOrder = -10; YARD.add(sky);
  const stars = new THREE.BufferGeometry(), sp = []; for (let k = 0; k < 2500; k++) { const v = V3(Math.random() - 0.5, Math.random() * 0.9 + 0.05, Math.random() - 0.5).normalize().multiplyScalar(29000); sp.push(v.x, v.y, v.z); } stars.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
  YARD.add(new THREE.Points(stars, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false }))); YARD.add(new THREE.HemisphereLight(0x8090b0, 0x202018, 0.6)); }

// ---------- the star ----------
const COLORSPACE_END = "#include <tonemapping_fragment>\n#include <colorspace_fragment>";
// The noise the shaders use (granulation, convection cells, the glow's streamers) is computed once, here, into a 256 x 256 tiling texture:
// R: cells (Worley, F2 - F1, 16 a side), G: fractal value noise (8 a side at the base octave), B: random, A: larger cells (8 a side).
// Looking it up is far cheaper than computing noise in every pixel every frame, which the headset cannot afford.
const NZ_TEX = (() => { const N = 256, d = new Uint8Array(N * N * 4); let sd = 1234567; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const lat = G => { const a = new Float32Array(G * G); for (let i = 0; i < a.length; i++) a[i] = rnd(); return { G, a }; }, octs = [8, 16, 32, 64].map(lat);
  const vn = (o, x, y) => { const G = o.G, fx = x * G, fy = y * G, i = Math.floor(fx), j = Math.floor(fy), tx = fx - i, ty = fy - j, u = tx * tx * (3 - 2 * tx), v = ty * ty * (3 - 2 * ty), A = (ii, jj) => o.a[((jj % G + G) % G) * G + ((ii % G + G) % G)];
    return A(i, j) * (1 - u) * (1 - v) + A(i + 1, j) * u * (1 - v) + A(i, j + 1) * (1 - u) * v + A(i + 1, j + 1) * u * v; };
  const wor = G => { const P = []; for (let i = 0; i < G * G; i++) P.push([rnd(), rnd()]); return (x, y) => { const fx = x * G, fy = y * G, i = Math.floor(fx), j = Math.floor(fy); let d1 = 9, d2 = 9;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const ii = i + a, jj = j + b, q = P[((jj % G + G) % G) * G + ((ii % G + G) % G)], dx = ii + q[0] - fx, dy = jj + q[1] - fy, dd = Math.hypot(dx, dy); if (dd < d1) { d2 = d1; d1 = dd; } else if (dd < d2) d2 = dd; } return d2 - d1; }; };
  const W1 = wor(16), W2 = wor(8);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N, v = y / N, k = (y * N + x) * 4; let f = 0, w = 0.5, t = 0; for (const o of octs) { f += w * vn(o, u, v); t += w; w *= 0.5; }
    d[k] = Math.min(255, W1(u, v) / 0.9 * 255); d[k + 1] = f / t * 255; d[k + 2] = rnd() * 255; d[k + 3] = Math.min(255, W2(u, v) / 0.9 * 255); }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; })();
const NOISE = `
uniform sampler2D uNz;
float fbm2(vec2 u){ return texture2D(uNz, u * 0.125).g; }
float cells2(vec2 u){ return texture2D(uNz, u * 0.0625).r * 0.8; }
float hash2(vec2 u){ return texture2D(uNz, u * 0.0041 + 0.37).b; }
vec3 tw(vec3 n){ vec3 w = pow(abs(n) + 1e-4, vec3(4.0)); return w / (w.x + w.y + w.z); }
// on a sphere: three lookups, blended by which way the surface faces
float fbmS(vec3 q, vec3 n, vec2 o){ vec3 w = tw(n); return w.x * fbm2(q.yz + o) + w.y * fbm2(q.zx + o) + w.z * fbm2(q.xy + o); }
float cellsS(vec3 q, vec3 n, vec2 o){ vec3 w = tw(n); return w.x * cells2(q.yz + o) + w.y * cells2(q.zx + o) + w.z * cells2(q.xy + o); }`;
const SURF_MAT = new THREE.ShaderMaterial({ toneMapped: false, transparent: true, side: THREE.DoubleSide,
  uniforms: { uNz: { value: NZ_TEX }, uCol: { value: new THREE.Color() }, uColL: { value: new THREE.Color() }, uT: { value: 0 }, uCell: { value: 12 }, uCut: { value: 1 }, uHalf: { value: 45 * DEG }, uA0: { value: 12 * DEG }, uInside: { value: 0 }, uBright: { value: 1 }, uSpots: { value: 0 }, uGiant: { value: 0 } },
  vertexShader: "varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP = position; vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * position); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }",
  fragmentShader: NOISE + `
uniform vec3 uCol, uColL; uniform float uT, uCell, uCut, uHalf, uA0, uInside, uBright, uSpots, uGiant; varying vec3 vP; varying vec3 vN; varying vec3 vV;
void main(){ vec3 p = normalize(vP);
  // the cut: an eighth of the ball taken out, below the middle, on the side toward you
  if (uCut > 0.5 && p.y < 0.0) { float a = atan(-p.x, -p.z) - uA0; a = mod(a + 3.14159265, 6.2831853) - 3.14159265; if (abs(a) < uHalf) discard; }
  float mu = gl_FrontFacing ? clamp(dot(normalize(vN), vV), 0.0, 1.0) : 0.55;
  // the star turns (the Sun in about 25 days), so its markings drift across
  float sa = uT * 0.02, cs = cos(sa), sn = sin(sa); vec3 q = vec3(cs * p.x - sn * p.z, p.y, sn * p.x + cs * p.z);
  // granulation: bright cells of rising gas in dark lanes of sinking gas, at two scales; on a giant, a few huge cells
  float c1 = cellsS(q * uCell, q, vec2(0.0, uT * 0.04)), c2 = cellsS(q * uCell * 2.7, q, vec2(5.0, uT * 0.05));
  float gran = mix(mix(0.9, 1.04, smoothstep(0.0, 0.42, c1)) * mix(0.96, 1.03, smoothstep(0.0, 0.4, c2)) * (0.92 + 0.12 * fbmS(q * 9.0, q, vec2(uT * 0.02))), mix(0.45, 1.2, smoothstep(0.0, 0.7, c1)) * (0.85 + 0.3 * fbmS(q * 6.0, q, vec2(uT * 0.03))), uGiant);
  // sunspots (dark umbra, lighter penumbra) in the bands either side of the equator, and bright faculae round them near the edge
  float band = 1.0 - smoothstep(0.22, 0.5, abs(q.y)), sp = fbmS(q * 2.6, q, vec2(11.0)) + 0.06 * fbmS(q * 30.0, q, vec2(0.0));
  float pen = uSpots * band * smoothstep(0.655, 0.675, sp), umb = uSpots * band * smoothstep(0.695, 0.705, sp);
  float fac = uSpots * band * smoothstep(0.57, 0.64, sp) * (1.0 - pen) * pow(1.0 - mu, 1.4) * 1.3;
  // limb darkening: toward the edge you see higher, cooler layers: dimmer and redder
  float I = 1.0 - 0.64 * (1.0 - pow(mu, 0.75));
  vec3 base = mix(uColL, uCol, pow(mu, 0.5)), lane = mix(base, uColL * vec3(1.0, 0.8, 0.6), 0.65);
  vec3 col = mix(lane, base, clamp(gran - 0.6, 0.0, 1.0) * 2.0) * I * (0.75 + 0.3 * gran) * (1.0 - 0.45 * pen - 0.45 * umb) * (1.0 + fac) * uBright;
  col = mix(col, col * vec3(0.55, 0.3, 0.18), umb);
  gl_FragColor = vec4(col, gl_FrontFacing ? 1.0 : (uInside > 0.5 ? 0.6 : 1.0));
  ` + COLORSPACE_END + "\n}" });
const SURF = new THREE.Mesh(new THREE.SphereGeometry(1, IS_HEADSET ? 80 : 128, IS_HEADSET ? 40 : 64), SURF_MAT); STAR.add(SURF);
// the glow round the star: glare, the thin red rim of the chromosphere, prominences of glowing gas at the edge (a disc that always faces you)
const HALO_K = 3.2, HALO = new THREE.Mesh(new THREE.PlaneGeometry(2 * HALO_K, 2 * HALO_K), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false,
  uniforms: { uNz: { value: NZ_TEX }, uCol: { value: new THREE.Color() }, uA: { value: 0.5 }, uT: { value: 0 }, uProm: { value: 1 }, uHole: { value: 1 } },
  vertexShader: "varying vec2 vU; void main(){ vU = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: NOISE + `uniform vec3 uCol; uniform float uA, uT, uProm, uHole; varying vec2 vU;
void main(){ float r = length(vU); if (uHole > 0.5 && r < 0.985) discard; float ang = atan(vU.y, vU.x);
  if (uHole < 0.5) { float g = exp(-r * r * 1.2) * (0.8 + 0.4 * fbm2(vU * 2.0 + uT * 0.1)); gl_FragColor = vec4(uCol, clamp(g * uA, 0.0, 1.0));
  ` + COLORSPACE_END + `
  return; }
  float str = 0.6 + 0.8 * fbm2(vec2(ang * 3.0, uT * 0.01));   // streamers
  float glow = (0.55 * exp(-(r - 1.0) * 4.0) + 0.06 / (r * r * r)) * str;
  float chrom = (1.0 - smoothstep(0.0, 0.025, abs(r - 1.005))) * uProm;
  float pn = fbm2(vec2(ang * 7.0 + uT * 0.015, (r - 1.0) * 9.0 - uT * 0.02)); float prom = uProm * smoothstep(0.6, 0.72, pn) * (1.0 - smoothstep(1.0, 1.13, r)) * step(1.0, r);
  vec3 c = uCol * glow + vec3(1.0, 0.25, 0.3) * (chrom * 0.8 + prom);
  float a = clamp((glow * 1.2 + chrom * 0.7 + prom) * uA, 0.0, 1.0) * (1.0 - smoothstep(0.85 * ${HALO_K.toFixed(2)}, ${HALO_K.toFixed(2)}, r));
  gl_FragColor = vec4(c / max(0.001, max(max(c.r, c.g), max(c.b, 1.0))), a);
  ` + COLORSPACE_END + "\n}" }));
HALO.renderOrder = 2; HALO.frustumCulled = false; scene.add(HALO);

// ---------- the inside: the two faces of the cut, coloured by temperature, with each layer's own motion ----------
// layer types: 0 inert gas, 1 hydrogen fusion, 2 helium fusion, 3 radiative (light diffusing out), 4 convective (boiling), 5 degenerate (packed electrons), 6 thin atmosphere, 7 contracting (heated by its own squeeze)
const NL = 7, NK = 8;
const INNER_MAT = () => new THREE.ShaderMaterial({ toneMapped: false, side: THREE.DoubleSide,
  uniforms: { uNz: { value: NZ_TEX }, uT: { value: 0 }, uLay: { value: new Array(NL).fill(1) }, uTyp: { value: new Array(NL).fill(0) }, uKx: { value: new Array(NK).fill(1) }, uKt: { value: new Array(NK).fill(4) }, uZoom: { value: 1 }, uRin: { value: 0 }, uRout: { value: 1 }, uFlash: { value: 0 }, uFuse: { value: 1 }, uScaleM: { value: 16 } },
  vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: NOISE + `
uniform float uT, uLay[${NL}], uTyp[${NL}], uKx[${NK}], uKt[${NK}], uZoom, uRin, uRout, uFlash, uFuse, uScaleM; varying vec3 vP;
vec3 heat(float lt){ float t = clamp((lt - 3.4) / 5.0, 0.0, 1.0);
  vec3 c = mix(vec3(0.25,0.02,0.0), vec3(0.85,0.22,0.04), smoothstep(0.0, 0.14, t)); c = mix(c, vec3(1.0,0.55,0.1), smoothstep(0.14, 0.32, t)); c = mix(c, vec3(1.0,0.86,0.36), smoothstep(0.32, 0.52, t));
  c = mix(c, vec3(1.0,0.97,0.82), smoothstep(0.52, 0.7, t)); c = mix(c, vec3(0.82,0.9,1.0), smoothstep(0.7, 0.9, t)); return c; }
void main(){ vec2 vQ = abs(vP.y) < 1e-5 ? vP.xz : vec2(length(vP.xz), vP.y); float x = length(vP) * uZoom; if (length(vP) > 1.0 || x < uRin - 1e-4 || x > uRout + 1e-4) discard; float th = atan(vQ.y, vQ.x);
  // temperature: piecewise in log T between the knots
  float lt = uKt[0]; for (int k = 1; k < ${NK}; k++) { if (x >= uKx[k - 1] && x <= uKx[k]) lt = mix(uKt[k - 1], uKt[k], (x - uKx[k - 1]) / max(1e-9, uKx[k] - uKx[k - 1])); if (x > uKx[k]) lt = uKt[k]; }
  int ty = 0; float x0 = 0.0, x1 = 1.0; for (int k = 0; k < ${NL}; k++) { if (x <= uLay[k]) { ty = int(uTyp[k]); x1 = uLay[k]; break; } x0 = uLay[k]; }
  vec3 col = pow(heat(lt), vec3(2.2)); float b = 1.0; vec2 q = vQ * uScaleM;   // q: the patterns' scale
  float ang = atan(vP.y, length(vP.xz) + 1e-6) + atan(vP.z, vP.x) * 0.5;
  if (ty == 1 || ty == 2) { vec2 w = vQ * 9.0 + vec2(uT * 0.18, uT * 0.12); float f = fbm2(w + 0.8 * fbm2(w * 1.9 + 3.0)); b = 1.1 + 0.55 * f * (0.4 + 0.6 * uFuse); col = mix(col, ty == 1 ? vec3(1.0, 0.93, 0.62) : vec3(0.8, 0.88, 1.0), 0.45 * uFuse); }
  else if (ty == 3) { float rip = 0.5 + 0.5 * sin(x * 160.0 - uT * 3.0) * 0.5; float s = step(0.985, hash2(floor(vQ * 90.0) + floor(uT * 10.0) * 17.0)); b = 0.9 + 0.08 * rip + 0.7 * s; }
  else if (ty == 4) { vec2 cq = vQ * 16.0; float c = cells2(cq + vec2(0.0, uT * 0.08)), up = fbm2(cq * 0.4 + uT * 0.05); float k = smoothstep(0.0, 0.55, c); b = mix(0.88, 1.06, k) * (0.92 + 0.16 * up); col = mix(col * vec3(1.0, 0.8, 0.62), col, k); }
  else if (ty == 5) { vec2 g = fract(q * 9.0) - 0.5; b = 0.9 + 0.25 * (1.0 - smoothstep(0.1, 0.3, length(g))); col = mix(col, vec3(0.8, 0.88, 1.0), 0.25); }
  else if (ty == 6) { b = 1.0; }
  else if (ty == 7) { b = 0.95 + 0.1 * sin(length(q) * 3.0 + uT * 4.0); }
  // a fine line at each boundary
  float edge = min(abs(x - x0), abs(x - x1)) / max(1e-6, uZoom); b *= 1.0 - 0.3 * (1.0 - smoothstep(0.0, 0.004, edge)) * step(0.0005, x0 + (1.0 - x1));
  b *= 1.0 + 3.0 * uFlash * exp(-x * 40.0); b *= 1.0 + 0.7 * smoothstep(0.975, 1.0, x);   // the bright skin where the cut meets the surface
  gl_FragColor = vec4(col * b, 1.0);
  ` + COLORSPACE_END + "\n}" });
// the faces of the cut: two quarter discs standing up (its sides) and one lying flat (its roof), all through the centre
const CUT_A0 = 12 * DEG, CUT_H = 45 * DEG, cdir = a => [-Math.sin(a), -Math.cos(a)];   // azimuth 0 is toward you
// A stepped cutaway: the star's layers are nested spheres; the outermost is cut back by a quarter turn, each one inside it by less, so in the
// cut you see the curved surface of each inner sphere, down to the core, whole. Each layer has its own cut faces, covering only its own shell.
const HALVES = [45, 26, 13, 7, 4, 2].map(d => d * DEG);
function fanGeo(pts) { const pos = []; for (let k = 0; k < pts.length - 1; k++) pos.push(0, 0, 0, ...pts[k], ...pts[k + 1]); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); return g; }
const sideGeo = a => { const [dx, dz] = cdir(a), pts = []; for (let k = 0; k <= 64; k++) { const t = k / 64 * Math.PI / 2; pts.push([dx * Math.cos(t), -Math.sin(t), dz * Math.cos(t)]); } return fanGeo(pts); };
const roofGeo = h => { const pts = []; for (let k = 0; k <= 64; k++) { const [dx, dz] = cdir(CUT_A0 - h + k / 64 * 2 * h); pts.push([dx, 0, dz]); } return fanGeo(pts); };
const HEAT = `vec3 heat(float lt){ float t = clamp((lt - 3.4) / 5.0, 0.0, 1.0);
  vec3 c = mix(vec3(0.25,0.02,0.0), vec3(0.85,0.22,0.04), smoothstep(0.0, 0.14, t)); c = mix(c, vec3(1.0,0.55,0.1), smoothstep(0.14, 0.32, t)); c = mix(c, vec3(1.0,0.86,0.36), smoothstep(0.32, 0.52, t));
  c = mix(c, vec3(1.0,0.97,0.82), smoothstep(0.52, 0.7, t)); c = mix(c, vec3(0.82,0.9,1.0), smoothstep(0.7, 0.9, t)); return c; }`;
// the outside of an inner sphere: coloured by its temperature, with its layer's motion, shaded so it reads as round
const SHELL_MAT = () => new THREE.ShaderMaterial({ toneMapped: false, uniforms: { uNz: { value: NZ_TEX }, uLt: { value: 6 }, uTyp: { value: 0 }, uHalf: { value: 0 }, uA0: { value: CUT_A0 }, uT: { value: 0 }, uFuse: { value: 1 }, uFlash: { value: 0 } },
  vertexShader: "varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP = position; vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * position); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }",
  fragmentShader: NOISE + HEAT + `
uniform float uLt, uTyp, uHalf, uA0, uT, uFuse, uFlash; varying vec3 vP; varying vec3 vN; varying vec3 vV;
void main(){ vec3 p = normalize(vP); if (uHalf > 0.0 && p.y < 0.0) { float a = atan(-p.x, -p.z) - uA0; a = mod(a + 3.14159265, 6.2831853) - 3.14159265; if (abs(a) < uHalf) discard; }
  float mu = gl_FrontFacing ? clamp(dot(normalize(vN), vV), 0.0, 1.0) : 0.4; vec3 col = pow(heat(uLt), vec3(2.2)); float b = 1.0; int ty = int(uTyp + 0.5);
  if (ty == 1 || ty == 2) { float f0 = fbmS(p * 5.0, p, vec2(uT * 0.4)), f = fbmS(p * 5.0 + 0.8 * f0, p, vec2(uT * 0.4)); b = 1.15 + 0.5 * f * (0.4 + 0.6 * uFuse); col = mix(col, ty == 1 ? vec3(1.0, 0.93, 0.62) : vec3(0.8, 0.88, 1.0), 0.45 * uFuse); }
  else if (ty == 4) { float c = cellsS(p * 12.0, p, vec2(0.0, uT * 0.06)); b = mix(0.86, 1.07, smoothstep(0.0, 0.5, c)); }
  else if (ty == 3) { b = 0.94 + 0.08 * fbmS(p * 16.0, p, vec2(uT * 0.15)); }
  else if (ty == 5) { vec3 g = fract(p * 36.0) - 0.5; b = 0.92 + 0.18 * (1.0 - smoothstep(0.1, 0.3, length(g))); col = mix(col, vec3(0.8, 0.88, 1.0), 0.25); }
  b *= (0.28 + 0.72 * pow(mu, 0.7)) * (1.0 + 2.0 * uFlash);
  gl_FragColor = vec4(col * b, 1.0);
  ` + COLORSPACE_END + "\n}" });
const SHELL_G = new THREE.SphereGeometry(1, IS_HEADSET ? 56 : 96, IS_HEADSET ? 28 : 48);
const LAYERS = HALVES.map((half, j) => { const fm = INNER_MAT(); const faces = [sideGeo(CUT_A0 - half), sideGeo(CUT_A0 + half), roofGeo(half)].map(g => { const m = new THREE.Mesh(g, fm); m.frustumCulled = false; STAR.add(m); return m; });
  const sh = new THREE.Mesh(SHELL_G, SHELL_MAT()); sh.frustumCulled = false; STAR.add(sh); return { half, fm, faces, sh }; });
const ltAt = (st, x) => { const K = st.K.slice().sort((a, b) => a[0] - b[0]); if (x <= K[0][0]) return K[0][1]; for (let k = 1; k < K.length; k++) if (x <= K[k][0]) return lerpN(K[k - 1][1], K[k][1], (x - K[k - 1][0]) / Math.max(1e-9, K[k][0] - K[k - 1][0])); return K[K.length - 1][1]; };
// the core, magnified: a disc beside the panels

// ---------- the layers of the star at each stage, and the temperature through it ----------
const LNAME = { 0: "Inert gas", 1: "Hydrogen fusion", 2: "Helium fusion", 3: "Radiative zone", 4: "Convective zone", 5: "Degenerate core", 6: "Atmosphere", 7: "Contracting gas" };
function structure(S, seg) { const R = S.R, ph = S.ph, L = [], K = [[0, S.lTc]], Tcz = 2.2e6;
  const env = (xcz) => { for (const f of [0.35, 0.65, 0.9, 0.985]) { const x = xcz + (1 - xcz) * f; K.push([x, Math.log10(Math.max(S.Teff, Tcz * ((1 - x) / Math.max(1e-6, 1 - xcz)) ** 1.1))]); } K.push([1, S.lT]); };
  const fus = Math.min(1, 10 ** ((S.lLH > -8 ? S.lLH : -9) - S.lL));   // how much of the light comes from hydrogen fusion
  if (seg.key === "collapse") return { L: [[1, 7]], K: [[0, 3.6], [1, 3.6]], fus: 0, desc: [] };
  if (ph === -1) {   // pre-main sequence: fully convective on the Hayashi track, then a radiative core grows (Henyey track)
    const xr = 0.713 * sstep(3.635, 3.74, S.lT); if (xr > 0.05) L.push([0.25 * xr / 0.713, fus > 0.3 ? 1 : 7], [xr, 3]); L.push([1, 4]);
    K.push([0.25, S.lTc - 0.25], [Math.max(0.3, xr), Math.log10(Tcz * 0.9)]); env(Math.max(0.3, xr)); }
  else if (ph === 0) { L.push([0.25, 1], [0.713, 3], [1, 4]); K.push([0.25, Math.log10(8.0e6) + (S.lTc - 7.2) * 0.5], [0.5, Math.log10(4.0e6)], [0.713, Math.log10(Tcz)]); env(0.713); }
  else if (ph === 2) {   // a helium core growing out of the hydrogen-burning shell round it; the envelope swells and becomes convective
    const rc = Math.max(EGG(Math.max(S.he, 0.06)), 0.02), xc = rc / R, xs = xc * 1.8, xcz = lerpN(0.713, Math.min(0.5, xs * 5), sstep(0.2, 0.7, S.lR));
    L.push([xc, S.deg > 0 ? 5 : 0], [xs, 1]); if (xcz > xs * 1.2) L.push([xcz, 3]); L.push([1, 4]); K.push([xc, S.lTc], [xs, S.lTc - 0.25], [Math.max(xcz, xs * 1.3), Math.log10(Tcz)]); env(Math.max(xcz, xs * 1.3)); }
  else if (ph === 3) {   // helium burning in the core (no longer degenerate), hydrogen burning in a shell
    const rhe = 0.25 * (S.he / 0.47), xb = 0.1 / R, xc = rhe / R, xs = xc * 1.5, xcz = Math.min(0.6, xs * 3);
    L.push([xb, 2], [xc, 0], [xs, 1], [xcz, 3], [1, 4]); K.push([xb, S.lTc - 0.05], [xc, S.lTc - 0.3], [xs, 7.4], [xcz, Math.log10(Tcz)]); env(xcz); }
  else if (ph === 4 || ph === 5 || (ph === 6 && S.R > 0.08)) {   // a carbon-oxygen core, degenerate; a helium-burning shell, a hydrogen-burning shell; a vast convective envelope
    const rc = EGG(Math.max(0.3, S.co)), xc = rc / R, x2 = xc * 1.5, x3 = xc * 2.3, xcz = Math.min(0.5, x3 * 4);
    L.push([xc, 5], [x2, 2], [x3, S.Xc > -1 ? 1 : 1], [xcz, 3], [1, 4]); K.push([xc, S.lTc], [x2, S.lTc + 0.2], [x3, 7.6], [xcz, Math.log10(Tcz)]); env(xcz); }
  else {   // the white dwarf: carbon and oxygen, degenerate, and a skin of helium and hydrogen; no fusion, it only cools
    L.push([0.985, 5], [1, 6]); K.push([0.9, S.lTc - 0.1], [0.985, Math.max(S.lT, S.lTc - 1.6)], [1, S.lT]); }
  return { L, K, fus }; }
function applyStructure(M, st) { const lay = M.uniforms.uLay.value, typ = M.uniforms.uTyp.value, kx = M.uniforms.uKx.value, kt = M.uniforms.uKt.value;
  for (let k = 0; k < NL; k++) { const l = st.L[Math.min(k, st.L.length - 1)]; lay[k] = k < st.L.length ? l[0] : 1.01; typ[k] = l[1]; }
  const KK = st.K.slice().sort((a, b) => a[0] - b[0]); for (let k = 0; k < NK; k++) { const q = KK[Math.min(k, KK.length - 1)]; kx[k] = k < KK.length ? q[0] : 1.01 + k; kt[k] = q[1]; } M.uniforms.uFuse.value = st.fus; }

// ---------- before the track: the collapse of a dense core of a molecular cloud ----------
const NCL = IS_HEADSET ? 2500 : 5000, CLOUD = (() => { const g = new THREE.BufferGeometry(), p = new Float32Array(NCL * 3), a = new Float32Array(NCL * 4); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("aSeed", new THREE.BufferAttribute(a, 4));
  for (let i = 0; i < NCL; i++) { a[i * 4] = Math.random(); a[i * 4 + 1] = Math.random(); a[i * 4 + 2] = Math.random(); a[i * 4 + 3] = Math.random(); }
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { uC: { value: 0 }, uT: { value: 0 } },
    vertexShader: `attribute vec4 aSeed; uniform float uC, uT; varying vec3 vCol; varying float vA;
void main(){ float r0 = mix(25.0, 700.0, pow(aSeed.x, 1.7)), th = aSeed.y * 6.2832, ph = acos(2.0 * aSeed.z - 1.0), dl = aSeed.w * 0.6;
  float c = clamp((uC - dl * 0.5) / (1.0 - dl * 0.5), 0.0, 1.0), k = pow(c, 1.6), r = max(mix(r0, 0.0, k), 30.0 + 220.0 * aSeed.x);
  float spin = th + 3.0 * k * k + uT * 0.02 * (1.0 + k * 4.0); float flt = mix(1.0, 0.12, smoothstep(0.4, 1.0, k));
  vec3 p = vec3(sin(ph) * cos(spin), cos(ph) * flt, sin(ph) * sin(spin)) * r;
  vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(2600.0 / -mv.z, 1.5, 14.0);
  float hot = smoothstep(0.35, 1.0, k) * (1.0 - smoothstep(120.0, 500.0, r)), dust = step(0.7, aSeed.w);
  vCol = dust > 0.5 ? vec3(0.08, 0.05, 0.04) : mix(vec3(0.7, 0.3, 0.32), vec3(1.0, 0.75, 0.45), hot); vA = dust > 0.5 ? 0.3 : 0.22 + 0.6 * hot;
  gl_PointSize = clamp((dust > 0.5 ? 9000.0 : 7000.0) / -mv.z, 2.0, 60.0); }`,
    fragmentShader: "varying vec3 vCol; varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float a = vA * exp(-dot(d, d) * 14.0); gl_FragColor = vec4(vCol, a);\n" + COLORSPACE_END + "\n}" }));
  m.frustumCulled = false; STAR.add(m); return m; })();
// the jets a protostar blows out along its axis
const JETS = new THREE.Group(); STAR.add(JETS); for (const s of [1, -1]) { const j = new THREE.Mesh(new THREE.ConeGeometry(18, 700, 16, 1, true).translate(0, -350, 0), new THREE.MeshBasicMaterial({ color: 0x9ab8ff, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide })); j.rotation.x = s > 0 ? Math.PI : 0; JETS.add(j); }
// the planetary nebula: the cast-off envelope, lit up by the hot core
const NEB = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, uniforms: { uNz: { value: NZ_TEX }, uA: { value: 0 }, uT: { value: 0 } },
  vertexShader: "varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP = position; vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * position); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }",
  fragmentShader: NOISE + "uniform float uA, uT; varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ float f = 1.0 - abs(dot(normalize(vN), vV)); float n = fbmS(vP * 3.0, normalize(vP), vec2(uT * 0.05)); vec3 c = mix(vec3(0.25, 0.95, 0.75), vec3(1.0, 0.3, 0.35), smoothstep(0.4, 0.95, f + 0.3 * n)); gl_FragColor = vec4(c, uA * (0.15 + 0.85 * pow(f, 2.0)) * (0.6 + 0.6 * n));\n" + COLORSPACE_END + "\n}" }));
NEB.renderOrder = 3; STAR.add(NEB);

// ---------- the planets' orbits round it, at this scale; and the Earth as a 12-inch globe beside you ----------
const ORBITS = [["Mercury", 0.387], ["Venus", 0.723], ["Earth", 1.0]].map(([n, a]) => { const pts = []; for (let k = 0; k <= 720; k++) { const t = k / 720 * TAU; pts.push(V3(Math.cos(t), 0, Math.sin(t))); }
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: n === "Earth" ? 0x7fd0ff : 0xc0c8d0, transparent: true, opacity: 0.7 })); STAR.add(line); return { n, a, line }; });
const GLOBE = new THREE.Group(); scene.add(GLOBE);
{ const t = new THREE.TextureLoader().load(EARTH_JPG); t.colorSpace = THREE.SRGBColorSpace; const g = new THREE.Mesh(new THREE.SphereGeometry(0.1524, 64, 32), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 })); g.rotation.z = 23.4 * DEG; GLOBE.add(g); GLOBE.userData.ball = g;
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.25, 8).translate(0, -0.27, 0), new THREE.MeshStandardMaterial({ color: 0x806040, metalness: 0.5, roughness: 0.4 })); GLOBE.add(stand);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.03, 24).translate(0, -0.4, 0), stand.material); GLOBE.add(foot);
  const lamp = new THREE.DirectionalLight(0xffffff, 0); lamp.target = g; GLOBE.add(lamp); GLOBE.userData.lamp = lamp; GLOBE.add(new THREE.AmbientLight(0x404858, 0.5)); }

// ---------- text in the world: labels that face you ----------
function textSprite(w = 1024, h = 160, scale = 1) { const c = document.createElement("canvas"); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, toneMapped: false })); s.renderOrder = 60; s.scale.set(scale * w / h, scale, 1); s.userData = { c, t, txt: null, w, h }; return s; }
function setText(s, lines, col = "#ffe9b0") { const key = JSON.stringify(lines); if (s.userData.txt === key) return; s.userData.txt = key; const { c, t, w, h } = s.userData, g = c.getContext("2d"); g.clearRect(0, 0, w, h); if (!lines.length) { t.needsUpdate = true; return; }
  g.font = "600 54px -apple-system,Helvetica,sans-serif"; const tw = Math.max(...lines.map((l, i) => { g.font = i ? "400 40px -apple-system,Helvetica,sans-serif" : "600 54px -apple-system,Helvetica,sans-serif"; return g.measureText(l).width; })) + 40;
  g.fillStyle = "rgba(8,12,20,0.78)"; g.beginPath(); g.roundRect(0, 0, Math.min(w, tw), h, 20); g.fill(); lines.forEach((l, i) => { g.fillStyle = i ? "#d8e4ee" : col; g.font = i ? "400 40px -apple-system,Helvetica,sans-serif" : "600 54px -apple-system,Helvetica,sans-serif"; g.fillText(l, 20, i ? 58 + i * 46 : 60); });
  t.needsUpdate = true; }
const LBL = Array.from({ length: 6 }, () => { const s = textSprite(1024, 160); scene.add(s); return s; });
const ORBL = ORBITS.map(() => { const s = textSprite(1024, 160); scene.add(s); return s; });
const GLBL = textSprite(1024, 160, 0.09); scene.add(GLBL); const HERE = textSprite(1024, 160); scene.add(HERE); const CENTRE = textSprite(1024, 250); scene.add(CENTRE);

// ---------- the panels: the graphs, the story of the moment ----------
function panel(w, h, mw) { const c = document.createElement("canvas"); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(mw, mw * h / w), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, side: THREE.DoubleSide })); m.renderOrder = 50; scene.add(m); return { c, t, m }; }
const GRAPH = panel(2400, 820, 3.6), INFO = panel(1200, 820, 1.8);
// the Sun's whole track, for the graphs
const TR = TRACK.map((r, i) => ({ lT: r[C.lT], lL: r[C.lL], lTc: r[C.lTc], lRc: r[C.lRc], ph: r[C.ph], ext: r[C.ext], i }));
const PHCOL = { "-1": "#c89cff", 0: "#ffe36e", 2: "#ff9a4a", 3: "#ffcf6a", 4: "#ff7a50", 5: "#ff5a5a", 6: "#9ad0ff", 9: "#9ad0ff" };
function drawGraphs(S) { const g = GRAPH.c.getContext("2d"), W = 2400, H = 820; g.clearRect(0, 0, W, H); g.fillStyle = "rgba(8,12,20,0.9)"; g.beginPath(); g.roundRect(0, 0, W, H, 26); g.fill();
  const box = (x0, title, sub) => { g.fillStyle = "#ffe9b0"; g.font = "700 38px -apple-system,Helvetica,sans-serif"; g.fillText(title, x0, 56); g.fillStyle = "#9fb3c4"; g.font = "400 25px -apple-system,Helvetica,sans-serif"; g.fillText(sub, x0, 92); };
  const axes = (ox, oy, w, h, xl, yl, xt, yt, X, Y, yo = 92) => { g.strokeStyle = "#5a6c7c"; g.lineWidth = 2; g.strokeRect(ox, oy, w, h); g.fillStyle = "#9fb3c4"; g.font = "400 22px -apple-system,sans-serif";
    for (const [v, s] of xt) { const x = X(v); g.beginPath(); g.moveTo(x, oy + h); g.lineTo(x, oy + h + 8); g.stroke(); g.fillText(s, x - g.measureText(s).width / 2, oy + h + 32); }
    for (const [v, s] of yt) { const y = Y(v); g.beginPath(); g.moveTo(ox - 8, y); g.lineTo(ox, y); g.stroke(); g.fillText(s, ox - 12 - g.measureText(s).width, y + 7); }
    g.font = "500 24px -apple-system,sans-serif"; g.fillStyle = "#c8d6e2"; g.fillText(xl, ox + w / 2 - g.measureText(xl).width / 2, oy + h + 64); g.save(); g.translate(ox - yo, oy + h / 2); g.rotate(-Math.PI / 2); g.fillText(yl, -g.measureText(yl).width / 2, 0); g.restore(); };
  const track = (X, Y, fx, fy, upto) => { g.lineWidth = 3; let prev = null; for (const p of TR) { const x = X(p[fx]), y = Y(p[fy]); if (prev && !(prev.ph === 2 && p.ph === 3 && prev.i === 604)) { g.strokeStyle = PHCOL[p.ph] || "#fff"; g.globalAlpha = p.i <= upto ? 1 : 0.28; g.setLineDash(p.ext ? [8, 8] : []); g.beginPath(); g.moveTo(prev.x, prev.y); g.lineTo(x, y); g.stroke(); } prev = { x, y, ph: p.ph, i: p.i }; } g.globalAlpha = 1; g.setLineDash([]); };
  const dot = (x, y, col = "#ffffff") => { g.fillStyle = col; g.beginPath(); g.arc(x, y, 11, 0, TAU); g.fill(); g.strokeStyle = "#000"; g.lineWidth = 3; g.stroke(); };
  const note = (x, y, s, col = "#c8d6e2", sz = 21) => { g.fillStyle = col; g.font = `500 ${sz}px -apple-system,sans-serif`; g.fillText(s, x, y); };
  const coll = S.row < 0, upto = coll ? -1 : S.row;
  // 1. the Hertzsprung-Russell diagram
  { const ox = 140, oy = 120, w = 560, h = 560, X = v => ox + (5.25 - v) / (5.25 - 3.35) * w, Y = v => oy + h - (v + 4.5) / 9 * h; box(40, "Brightness and colour", "the Hertzsprung–Russell diagram");
    g.save(); g.beginPath(); g.rect(ox, oy, w, h); g.clip(); track(X, Y, "lT", "lL", upto); if (!coll) dot(X(S.lT), Y(S.lL)); g.restore();
    axes(ox, oy, w, h, "surface temperature (K)", "luminosity (Suns)", [[5, "100,000"], [4.5, "30,000"], [4, "10,000"], [3.7, "5,000"], [3.48, "3,000"]], [[-4, "0.0001"], [-2, "0.01"], [0, "1"], [2, "100"], [4, "10,000"]], X, Y);
    const tr = TR[ROW_TODAY]; note(X(tr.lT) - 70, Y(tr.lL) + 34, "today"); note(X(3.49) + 6, Y(3.4) - 8, "red giant"); note(X(4.8) - 40, Y(-2.6), "white dwarf"); note(X(TR[0].lT) - 80, Y(TR[0].lL) - 10, "birth"); }
  // 2. the centre: density against temperature, where the gas turns degenerate, and the temperatures for each kind of fusion
  { const ox = 930, oy = 120, w = 600, h = 560, X = v => ox + (v + 3) / 10.5 * w, Y = v => oy + h - (v - 5.5) / 3.5 * h; box(830, "What happens in the core", "central density and temperature: why the stages change");
    g.save(); g.beginPath(); g.rect(ox, oy, w, h); g.clip();
    g.fillStyle = "rgba(120,160,255,0.13)"; g.beginPath(); g.moveTo(X(-3), Y(5.085 + 2 / 3 * (-3 - 0.301))); for (let v = -3; v <= 7.5; v += 0.25) g.lineTo(X(v), Y(5.085 + 2 / 3 * (v - 0.301))); g.lineTo(X(7.5), Y(5.5)); g.lineTo(X(-3), Y(5.5)); g.fill();
    g.strokeStyle = "#7fa8ff"; g.lineWidth = 2.5; g.beginPath(); for (let v = -3; v <= 7.5; v += 0.25) { const y = Y(5.085 + 2 / 3 * (v - 0.301)); v === -3 ? g.moveTo(X(v), y) : g.lineTo(X(v), y); } g.stroke();
    g.strokeStyle = "#a0b8ff"; g.setLineDash([10, 8]); g.beginPath(); g.moveTo(X(6.3), Y(5.5)); g.lineTo(X(6.3), Y(9)); g.stroke();
    for (const [lt, s, c] of [[7.0, "hydrogen fusion begins (~10 million K)", "#ffe36e"], [8.0, "helium fusion begins (~100 million K)", "#9ad0ff"], [8.78, "carbon fusion (~600 million K): never reached", "#ff8a8a"]]) { g.strokeStyle = c; g.beginPath(); g.moveTo(X(-3), Y(lt)); g.lineTo(X(7.5), Y(lt)); g.stroke(); note(X(-2.85), Y(lt) - 8, s, c); }
    g.setLineDash([]); track(X, Y, "lRc", "lTc", upto); if (!coll) dot(X(S.lRc), Y(S.lTc)); g.restore();
    note(X(2.6), Y(6.0), "electrons degenerate:", "#a0c0ff", 22); note(X(2.6), Y(6.0) + 26, "pressure no longer needs heat", "#a0c0ff", 22); note(X(-2.85), Y(5.62), "ordinary hot gas: heat it and it expands and cools", "#c8d6e2", 20);
    g.save(); g.translate(X(6.3) + 22, Y(8.2)); g.rotate(Math.PI / 2); note(0, 0, "electrons near light speed", "#a0b8ff", 20); g.restore();
    axes(ox, oy, w, h, "central density (g/cm³, water = 1)", "central temperature (K)", [[-2, "0.01"], [0, "1"], [2, "100"], [4, "10⁴"], [6, "10⁶"]], [[6, "1 million"], [7, "10 million"], [8, "100 million"], [9, "1 billion"]], X, Y, 150); }
  // 3. white dwarfs: the heavier, the smaller, down to nothing at the Chandrasekhar limit
  { const ox = 1760, oy = 120, w = 560, h = 560, X = m => ox + m / 1.55 * w, Y = r => oy + h - r / 3.2 * h; box(1660, "Why it stays a white dwarf", "white dwarfs: mass against size; the Chandrasekhar limit");
    g.strokeStyle = "#6a7c8c"; g.setLineDash([6, 8]); g.lineWidth = 2; g.beginPath(); g.moveTo(X(0), Y(1)); g.lineTo(X(1.55), Y(1)); g.stroke(); note(X(1.18), Y(1) - 10, "Earth's size", "#9fb3c4");
    g.strokeStyle = "#ff7a7a"; g.lineWidth = 3; g.beginPath(); g.moveTo(X(1.44), Y(0)); g.lineTo(X(1.44), Y(3.2)); g.stroke(); g.setLineDash([]);
    g.save(); g.translate(X(1.44) + 10, Y(3.0)); g.rotate(Math.PI / 2); note(0, 0, "Chandrasekhar limit, 1.44 Suns", "#ff9a9a", 22); g.restore();
    g.strokeStyle = "#cfe6ff"; g.lineWidth = 4; g.beginPath(); for (let m = 0.15; m <= 1.439; m += 0.005) { const y = Y(EGG(m) / REARTH_RSUN); m === 0.15 ? g.moveTo(X(m), y) : g.lineTo(X(m), y); } g.stroke();
    // the Sun's core mass now, growing toward the white dwarf it will be
    const cm = coll ? 0 : S.ph >= 4 ? S.co : S.he; if (cm > 0.01) { g.fillStyle = "rgba(255,180,90,0.25)"; g.fillRect(X(0), oy, X(cm) - X(0), h); note(X(cm) + 8, oy + 30, `the Sun's core now: ${cm.toFixed(2)} Suns`, "#ffc890", 22); }
    dot(X(1.018), Y(0.00864 / REARTH_RSUN), "#ffffff"); note(X(1.018) - 160, Y(0.00864 / REARTH_RSUN) + 36, "Sirius B (measured)", "#ffffff", 21);
    const wd = TRACK[NROW - 1][C.M], fin = S.ph === 9 || S.ph === 6 && S.R < 0.05; dot(X(wd), Y(WD_R_COLD / REARTH_RSUN), fin ? "#9ad0ff" : "#56708a"); note(X(wd) + 16, Y(WD_R_COLD / REARTH_RSUN) - 14, `the Sun's white dwarf: ${wd.toFixed(2)} Suns`, fin ? "#9ad0ff" : "#8aa0b4", 21);
    axes(ox, oy, w, h, "mass (Suns)", "radius (Earths)", [[0.25, "0.25"], [0.5, "0.5"], [0.75, "0.75"], [1, "1"], [1.25, "1.25"], [1.5, "1.5"]], [[0, "0"], [1, "1"], [2, "2"], [3, "3"]], X, Y); }
  g.fillStyle = "#7f93a4"; g.font = "400 20px -apple-system,sans-serif"; g.fillText("Track: MIST v1.2, 1.0 solar mass (Choi et al. 2016). Dashed: approximate white-dwarf cooling after the model ends. Mass–radius: Eggleton's relation; Sirius B: Bond et al. 2017.", 40, 800);
  GRAPH.t.needsUpdate = true; }

// ---------- what is happening, and why ----------
function story(S, seg) { const ph = S.ph, pct = Math.round(100 * Math.min(1, 10 ** ((S.lLH > -8 ? S.lLH : -9) - S.lL)));
  switch (seg.key) {
    case "collapse": return ["A cloud collapses", "A dense knot in a cold cloud of gas and dust (about 10 K, −263 °C) begins to fall in on itself under its own gravity. As the gas falls, its energy of falling turns into heat; once the middle is too thick for that heat to get out, it heats up fast and a protostar forms, fed by a spinning disc, blowing jets out of its poles. This takes about 100,000 years. At this scale the cloud would be tens of thousands of kilometres across: the gas falls from far beyond your horizon. (An illustration: the model track starts after this.)"];
    case "pms": return ["The newborn Sun contracts", `Not fusion yet: the young Sun shines by slowly shrinking, its own squeeze heating it. At first it is boiling all the way through (fully convective, the "Hayashi track"); then a calm radiative core grows inside. Its centre heats as it shrinks, ${fmtT(S.Tc)} now; at about 10 million K hydrogen starts to fuse into helium, and when fusion supplies all its light (${pct}% now) it settles onto the main sequence, after about 40 million years.`];
    case "ms": return [S.row >= ROW_TODAY - 1 && S.row <= ROW_TODAY + 1 ? "Today: the main sequence" : "The main sequence: hydrogen fusion in the core", `In the core (inside a quarter of the radius) hydrogen fuses into helium by the proton-proton chain, at ${fmtT(S.Tc)}. The energy takes about 100,000 years to work out through the radiative zone, and is carried the last 30% by boiling convection. It is a thermostat: if the core gets hotter it expands and cools. As helium builds up, the core packs tighter and heats, so the Sun slowly brightens: ${S.L.toFixed(2)} times its present light now; the core's hydrogen is ${Math.round(S.Xc * 100)}% of its mass (71% at the start).`];
    case "rgb": return [S.R < 2.5 ? "A subgiant: the core runs out of hydrogen" : "A red giant", `The core's hydrogen is used up; fusion moves out into a shell round a core of helium "ash". The core has no fusion to hold it up, so it shrinks and heats (${fmtT(S.Tc)}), and the shell burns harder; the envelope swells and cools to red. ${S.deg > 0 ? "The core is now so dense (" + Math.round(S.rhoc).toLocaleString() + " g/cm³) that its electrons are degenerate: packed as tightly as quantum mechanics allows, they hold it up whatever its temperature, so it heats without expanding. " : ""}The Sun is ${Math.round(S.R)} times its present size and ${Math.round(S.L).toLocaleString()} times as bright, and losing mass in a wind (${S.M.toFixed(3)} Suns left).`];
    case "flash": return ["The helium flash", `At the tip of the red giant branch the degenerate helium core reaches about 100 million K (hottest a little off centre, where escaping neutrinos cool it less) and helium ignites. Because degenerate gas does not expand when heated, nothing stops it: for a few seconds the core makes as much energy as a whole galaxy, all of it soaked up inside the star. The flash lifts the degeneracy, the core expands, and the star shrinks from ${Math.round(10 ** TRACK[604][C.lR])} to about 10 times the present Sun. (The model jumps across the flash itself.)`];
    case "cheb": return ["Helium fusion in the core", `For about 100 million years helium fuses into carbon and oxygen (the triple-alpha process) in a core now of ordinary gas at ${fmtT(S.Tc)}, with hydrogen still burning in a shell round it. The Sun is a modest giant, ${S.R.toFixed(0)} times its present size: what astronomers see in other stars as the "red clump".`];
    case "eagb": return ["A red giant again", `The core's helium is used up, leaving carbon and oxygen. Now helium fuses in a shell round that core and hydrogen in a shell outside it; the core shrinks, becomes degenerate again, and the envelope swells once more: ${Math.round(S.R)} times its present size.`];
    case "tpagb": return ["Thermal pulses: the outer layers blown away", `The helium shell switches on in flashes every 100,000 years or so, each one heaving the star larger. At its biggest in this model it reaches ${Math.round(10 ** Math.max(...TRACK.slice(807, 1409).map(r => r[C.lR])))} times its present size, ${fmtLen(10 ** Math.max(...TRACK.slice(807, 1409).map(r => r[C.lR])) * RSUN)} at this scale. Cool, puffed-up and pulsating, it blows its outer layers away in a slow, dusty wind: ${S.M.toFixed(2)} Suns left. Whether the Earth is swallowed is uncertain: as the Sun loses mass the planets' orbits widen (shown), but tides may drag the Earth in.`];
    case "pagb": return ["The core laid bare: a planetary nebula", `The last of the envelope is gone. The bare core, ${S.M.toFixed(2)} Suns of carbon and oxygen, shrinks and heats (${Math.round(S.Teff).toLocaleString()} K at the surface), and its ultraviolet light makes the cast-off gas glow: a planetary nebula, which spreads and fades in a few tens of thousands of years. It would soon be bigger than everything here: at this scale a light year is 226,000 km. (The nebula is an illustration.)`];
    default: return ["A white dwarf", `What is left: ${S.M.toFixed(2)} Suns of carbon and oxygen squeezed into a ball about the size of the Earth (at this scale ${fmtLen(2 * S.R * RSUN)} across, like the globe), a teaspoon of it weighing tonnes. No fusion goes on: its centre never got hot enough for carbon to fuse, because degeneracy stopped the squeeze from heating it. It does not collapse further because degenerate electrons hold it up, and that pressure needs no heat: it only cools, ${Math.round(S.Teff).toLocaleString()} K at the surface now. Degenerate electrons can hold up at most about 1.4 Suns (the Chandrasekhar limit); the Sun's core is far below it, so it stays a white dwarf forever.`]; } }
function wrapText(g, text, x, y, maxW, lh) { let line = ""; for (const w of text.split(" ")) { if (g.measureText(line + w).width > maxW) { g.fillText(line, x, y); line = ""; y += lh; } line += w + " "; } g.fillText(line, x, y); return y; }
let INSIDE_NOTE = "";
function drawInfo(S, seg) { const g = INFO.c.getContext("2d"), W = 1200, H = 820, [title, text] = story(S, seg); g.clearRect(0, 0, W, H); g.fillStyle = "rgba(8,12,20,0.9)"; g.beginPath(); g.roundRect(0, 0, W, H, 26); g.fill();
  g.fillStyle = "#ffe9b0"; g.font = "700 50px -apple-system,Helvetica,sans-serif"; g.fillText(title, 36, 72);
  const coll = S.row < 0; g.fillStyle = "#9fd0ff"; g.font = "600 32px -apple-system,sans-serif"; g.fillText(coll ? "about 100,000 years before the Sun shines" : "age: " + fmtAge(S.age), 36, 122);
  if (!coll) { g.fillStyle = "#c8d6e2"; g.font = "400 28px -apple-system,sans-serif"; const rm = S.R * RSUN;
    g.fillText(`size: ${S.R < 0.1 ? (S.R / REARTH_RSUN).toFixed(2) + " Earths" : S.R.toFixed(S.R < 10 ? 2 : 0) + " × today"}  ·  here ${fmtLen(2 * rm)} across`, 36, 168);
    g.fillText(`light: ${S.L < 0.01 ? S.L.toExponential(1) : S.L < 10 ? S.L.toFixed(2) : Math.round(S.L).toLocaleString()} × today  ·  surface ${Math.round(S.Teff).toLocaleString()} K  ·  mass ${S.M.toFixed(3)} Suns`, 36, 208);
    g.fillText(`centre: ${fmtT(S.Tc)}, ${S.rhoc < 10 ? S.rhoc.toFixed(2) : Math.round(S.rhoc).toLocaleString()} g/cm³${S.deg > 0 ? " (degenerate)" : ""}`, 36, 248); }
  g.fillStyle = "#e6eef4"; g.font = "400 30px -apple-system,sans-serif"; const yE = wrapText(g, text, 36, coll ? 180 : 300, W - 72, 40);
  if (INSIDE_NOTE) { g.fillStyle = "#ffb27a"; g.font = "600 29px -apple-system,sans-serif"; wrapText(g, INSIDE_NOTE, 36, Math.min(H - 70, yE + 56), W - 72, 38); }
  INFO.t.needsUpdate = true; }

// ---------- the show's clock ----------
let SHOW_T = tOfRow(ROW_TODAY), PLAY = false, SPEED = 1, CUT = true, GRAPHS = true, msgT = 0;
const SPEEDS = [0.25, 0.5, 1, 2, 4, 8];
const JUMPS = [["Collapse", 0], ["Birth", () => SEGS[1].t0 + 0.5], ["Today", () => tOfRow(ROW_TODAY)], ["Red giant", () => SEGS[3].t1 - 1], ["Helium flash", () => SEGS[4].t0 + 0.2], ["Giant again", () => SEGS[7].t0 + SEGS[7].secs * 0.55], ["Nebula", () => SEGS[8].t0 + SEGS[8].secs * 0.45], ["White dwarf", () => SEGS[9].t0 + 4]];
const jumpTo = k => { const j = JUMPS[k][1]; SHOW_T = typeof j === "function" ? j() : j; };

// ---------- placing it: the centre SPOT metres out along HEADING; the white dwarf is brought up beside the globe ----------
function place() { const eye = renderer.xr.isPresenting ? camera.getWorldPosition(V3()) : V3(0, 1.6, 0), d = HEADING.clone().setY(0).normalize(), side = V3(-d.z, 0, d.x);
  HOME.set(eye.x + d.x * SPOT, -DROP + HUP, eye.z + d.z * SPOT); GROUND.position.y = -DROP; YARD.position.y = -DROP;
  GLOBE.position.copy(eye).addScaledVector(d, 2.2).addScaledVector(side, -0.55); GLOBE.position.y = eye.y - 0.45;
  STAR.rotation.y = Math.atan2(d.x, d.z);   // the star's -z (the wedge) toward you
  const right = side.clone(); GRAPH.m.position.copy(eye).addScaledVector(d, 4.2).addScaledVector(right, 3.0); GRAPH.m.position.y = eye.y + 0.6; GRAPH.m.lookAt(eye.x, GRAPH.m.position.y, eye.z);
  INFO.m.position.copy(eye).addScaledVector(d, 3.6).addScaledVector(right, -2.6); INFO.m.position.y = eye.y + 0.45; INFO.m.lookAt(eye.x, INFO.m.position.y, eye.z);
}

// ---------- each moment: set everything from the state ----------
const _c = new THREE.Color(), _w = V3(), _e = V3();
let lastSegKey = null;
function update(dt, t) { const seg = segAt(SHOW_T), coll = seg.key === "collapse", row = coll ? -1 : rowAt(SHOW_T), S = coll ? stateAt(0) : stateAt(row); S.row = row;
  const sc = 1, Rm = S.R * RSUN,   // one scale only: the Earth is a 12-inch globe
    eye = camera.getWorldPosition(_e);
  // the white dwarf (and the last of the bare core) glides in beside the 12-inch globe, so you can see it
  if (aiming && aimP) HOME.set(aimP.x, (aimGround ?? -DROP) + HUP, aimP.z); STAR.position.copy(HOME);   // once placed, it stays in one place all its life
  const cp = coll ? sstep(0, 1, (SHOW_T - seg.t0) / seg.secs) : 1;
  // the surface
  const [r, g, b] = BB(S.Teff), [rl, gl, bl] = BB(S.Teff * 0.77); const warm = S.ph <= 0 && !coll ? 0.7 : 0; SURF_MAT.uniforms.uCol.value.setRGB(lerpN(r, 1, warm), lerpN(g, 0.8, warm), lerpN(b, 0.4, warm)); SURF_MAT.uniforms.uColL.value.setRGB(lerpN(rl, 1, warm), lerpN(gl * 0.92, 0.42, warm), lerpN(bl * 0.8, 0.1, warm)); SURF_MAT.uniforms.uT.value = t; SURF_MAT.uniforms.uGiant.value = sstep(8, 40, S.R);
  SURF_MAT.uniforms.uBright.value = 1.45 * (S.ph === 9 || (S.ph === 6 && S.R < 0.05) ? 1.3 : 1); SURF_MAT.uniforms.uCell.value = S.R > 50 ? 2.4 : S.R > 5 ? 5 : S.R < 0.05 ? 30 : 70;
  SURF_MAT.uniforms.uSpots.value = seg.key === "ms" ? 0.7 : 0; SURF_MAT.uniforms.uCut.value = CUT ? 1 : 0;
  const shown = coll ? cp * 14.93 * RSUN * sc * sstep(0.82, 1, cp) : Rm; SURF.scale.setScalar(Math.max(0.01, shown)); SURF.visible = shown > 0.02; HALO.visible = SURF.visible; HALO.position.copy(STAR.position); camera.getWorldQuaternion(HALO.quaternion); HALO.scale.setScalar(Math.max(0.01, shown));
  const hm = HALO.material.uniforms; hm.uCol.value.setRGB(r, g, b); hm.uT.value = t; hm.uProm.value = seg.key === "ms" || seg.key === "pms" ? 1 : 0; hm.uA.value = arMode ? 0.75 : 0.95;
  const inside = eye.distanceTo(STAR.position) < shown; SURF_MAT.uniforms.uInside.value = inside ? 1 : 0;
  INSIDE_NOTE = inside && !coll ? `You are inside it: its surface is ${fmtLen(shown - eye.distanceTo(STAR.position))} beyond you${CUT ? "; the walls round you are the faces of the cut, the inside of the star" : ""}. Its centre is still where it always was.` : "";
  // the faces of the cut
  const st = structure(S, seg), Ls = st.L.map(([x, ty]) => [Math.min(1, x), ty]).filter(([x], i, a) => i === 0 || x > a[i - 1][0] + 1e-6), nL = Ls.length;
  LAYERS.forEach((Y, j) => { const li = nL - 1 - j, on = CUT && SURF.visible && li >= 0, inner = li === 0 && j > 0; Y.faces.forEach(f => f.visible = on && !inner); Y.sh.visible = on && j > 0;
    if (!on) return; const rout = Ls[li][0], rin = li > 0 ? Ls[li - 1][0] : 0; applyStructure(Y.fm, st); Y.fm.uniforms.uRin.value = rin; Y.fm.uniforms.uRout.value = rout; Y.fm.uniforms.uT.value = t; Y.fm.uniforms.uScaleM.value = clampN(shown, 1, 40);
    Y.faces.forEach(f => f.scale.setScalar(shown));
    if (j > 0) { Y.sh.scale.setScalar(Math.max(1e-4, rout * shown)); const u = Y.sh.material.uniforms; u.uLt.value = ltAt(st, rout * 0.98); u.uTyp.value = Ls[li][1]; u.uHalf.value = inner ? 0 : Y.half; u.uT.value = t; u.uFuse.value = st.fus; } });
  SURF_MAT.uniforms.uHalf.value = HALVES[0];
  // the helium flash: a burst deep in the core
  const fl = seg.key === "flash" ? Math.exp(-(((SHOW_T - seg.t0) - 2.5) ** 2) / 1.2) : 0; LAYERS.forEach(Y => { Y.fm.uniforms.uFlash.value = fl; Y.sh.material.uniforms.uFlash.value = fl * 0.6; });
  // the collapse
  CLOUD.visible = coll; JETS.visible = coll && cp > 0.6; if (coll) { CLOUD.material.uniforms.uC.value = cp; CLOUD.material.uniforms.uT.value = t; JETS.children.forEach(j => j.material.opacity = 0.18 * sstep(0.6, 0.9, cp)); }
  // the heart of the collapsing cloud, warming: a glow at the spot, growing as it heats
  if (coll && !SURF.visible) { HALO.visible = true; HALO.position.copy(STAR.position); camera.getWorldQuaternion(HALO.quaternion); HALO.scale.setScalar(4 + 40 * cp * cp); HALO.material.uniforms.uCol.value.setRGB(1, 0.45 + 0.3 * cp, 0.25 + 0.2 * cp); HALO.material.uniforms.uA.value = 0.3 + 0.9 * cp; HALO.material.uniforms.uProm.value = 0; HALO.material.uniforms.uHole.value = 0; } else HALO.material.uniforms.uHole.value = 1;
  // the planetary nebula: from the end of the giant's envelope outward, glowing once the core is hot
  const neb = seg.key === "pagb" || (seg.key === "wd" && SHOW_T - seg.t0 < 8); NEB.visible = neb; if (neb) { const k = seg.key === "pagb" ? (SHOW_T - seg.t0) / seg.secs : 1 + (SHOW_T - seg.t0) / 8; NEB.scale.setScalar((300 + 9000 * k * k) * RSUN * sc / 16.6 * 0.2); NEB.material.uniforms.uA.value = sstep(4.3, 4.6, S.lT) * (1 - sstep(1, 1.9, k)) * 0.9; NEB.material.uniforms.uT.value = t; }
  // the orbits, wider as the Sun loses mass (a × M stays the same)
  ORBITS.forEach((o, k) => { const rad = o.a * AU * sc / (coll ? 1 : S.M); o.line.scale.setScalar(rad); const ins = rad < shown; o.line.material.color.set(ins ? 0xff6a4a : o.n === "Earth" ? 0x7fd0ff : 0xc0c8d0);
    // the label on the ring nearest you
    const L = ORBL[k]; _w.copy(eye).sub(STAR.position).setY(0).normalize().multiplyScalar(rad).add(STAR.position); _w.y = STAR.position.y; const d = _w.distanceTo(eye); L.position.copy(_w).add(V3(0, d * 0.03 * (k + 1), 0)); L.scale.set(d * 0.06 * 1024 / 160, d * 0.06, 1); L.visible = !coll && GRAPHS;
    setText(L, [`${o.n}'s orbit`, `${fmtLen(rad)} from the centre${ins ? ": inside the Sun!" : ""}`], ins ? "#ff9a7a" : "#bfe6ff"); });
  // the labels on the cut: each layer big enough to see, on the left face, at its middle
  // the labels: each layer's name on its own step of the cut (the outer layer on its cut face; inner ones on their curved surfaces)
  let li = 0; if (CUT && !coll && shown >= 3) { const nL2 = Ls.length; Ls.forEach(([x1, ty], idx) => { const x0 = idx > 0 ? Ls[idx - 1][0] : 0, j = nL2 - 1 - idx; if ((x1 - x0) * shown <= shown * 0.06 || li >= LBL.length || j >= HALVES.length) return;
      let px, py, pz; if (j === 0) { const xm = (x0 + x1) / 2, a = 40 * DEG, [dx, dz] = cdir(CUT_A0 + HALVES[0] * 0.92); px = dx * Math.cos(a) * xm; py = -Math.sin(a) * xm; pz = dz * Math.cos(a) * xm; }
      else { const az = idx === 0 ? CUT_A0 : CUT_A0 + (HALVES[j] + HALVES[j - 1]) / 2, a = idx === 0 ? 25 * DEG : 35 * DEG, [dx, dz] = cdir(az); px = dx * Math.cos(a) * x1; py = -Math.sin(a) * x1; pz = dz * Math.cos(a) * x1; }
      _w.set(px * shown, py * shown, pz * shown); STAR.localToWorld(_w); const d = _w.distanceTo(eye), sz = clampN(d * 0.04, 0.1, 200);
      const L = LBL[li++]; L.position.copy(_w); L.scale.set(sz * 1024 / 160, sz, 1); L.visible = true; setText(L, layerText(ty, S, seg)); }); }
  // the layers too small to label on the faces: one label at the centre, naming them and their sizes
  CENTRE.visible = false; if (CUT && !coll && shown >= 3) { const small = []; let x0 = 0; for (const [x1, ty] of st.L) { if ((Math.min(x1, 1) - x0) * shown <= shown * 0.06 && x1 < 0.5) small.push([ty, Math.min(x1, 1) * shown]); x0 = x1; }
    if (small.length) { const L = CENTRE; _w.set(0, 0, 0); STAR.localToWorld(_w); const d = _w.distanceTo(eye), s2 = clampN(d * 0.07, 0.15, 300); L.position.copy(_w); L.scale.set(s2 * 1024 / 250, s2, 1); L.visible = true;
      setText(L, ["At the centre (too small to see)", ...small.slice(0, 3).map(([ty, r]) => `${LNAME[ty]}: out to ${fmtLen(r)}`)]); } }
  for (; li < LBL.length; li++) LBL[li].visible = false;
  // when it is small, a label to show where it is (it has not moved: it is where it always was)
  HERE.visible = !coll && shown < 3; if (HERE.visible) { const d = eye.distanceTo(STAR.position), sc2 = d * 0.05; HERE.position.copy(STAR.position).add(V3(0, Math.max(0.5, shown * 2) + sc2, 0)); HERE.scale.set(sc2 * 1024 / 160, sc2, 1);
    setText(HERE, [S.ph === 9 || S.R < 0.05 ? "Here: the white dwarf" : "Here: the bare core", `${fmtLen(2 * shown)} across, where the Sun was`]); }
  // the globe and its label; the starlight on it
  GLOBE.userData.ball.rotation.y += dt * 0.05; GLBL.position.copy(GLOBE.position).add(V3(0, 0.3, 0)); setText(GLBL, ["The Earth, 12 inches", `its place: ${fmtLen(AU / (coll ? 1 : S.M))} out`]);
  const lp = STAR.position.clone().sub(GLOBE.position).normalize().multiplyScalar(2); GLOBE.userData.lamp.position.copy(lp); GLOBE.userData.lamp.intensity = 2.2 * clampN(Math.sqrt(S.L), 0.2, 3); GLOBE.userData.lamp.color.setRGB(r, g, b);
  
  // the panels
  GRAPH.m.visible = INFO.m.visible = GRAPHS && renderer.xr.isPresenting; if (!renderer.xr.isPresenting && started) OV.style.display = GRAPHS ? "flex" : "none"; return { S, seg, inside }; }
function layerText(ty, S, seg) { const T = fmtT; switch (ty) {
  case 1: return [seg.key === "ms" || S.ph === -1 ? "Core: hydrogen fusing into helium" : "Shell: hydrogen fusing into helium", `about ${T(S.ph <= 0 ? S.Tc : S.Tc * 0.6)}`];
  case 2: return [S.ph === 3 ? "Core: helium fusing into carbon and oxygen" : "Shell: helium fusing", `about ${T(S.ph === 3 ? S.Tc : 1.5 * S.Tc)}`];
  case 3: return ["Radiative zone", "light works its way out, absorbed and re-emitted"];
  case 4: return ["Convective zone", "the gas boils: hot blobs rise, cool ones sink"];
  case 5: return [S.ph === 6 || S.ph === 9 ? "Carbon and oxygen, degenerate" : S.co > 0.05 ? "Carbon-oxygen core, degenerate" : "Helium core, degenerate", `electrons packed as tight as they can go · ${T(S.Tc)}`];
  case 6: return ["A thin skin of helium and hydrogen", `surface ${Math.round(S.Teff).toLocaleString()} K`];
  case 7: return ["Centre, heated by contraction", `${T(S.Tc)}: not yet hot enough to fuse`];
  default: return [S.ph === 3 ? "Helium core" : "Helium core (no fusion)", T(S.Tc)]; } }

// ---------- the screen: a status box and buttons; the panels drawn as overlays ----------
const MSG = document.createElement("div"); MSG.style.cssText = "position:fixed;left:50%;bottom:64px;transform:translateX(-50%);z-index:2;background:rgba(10,16,28,.9);color:#e6f3f9;font:15px/1.45 -apple-system,Helvetica,sans-serif;padding:10px 14px;border-radius:10px;display:none;max-width:min(760px,80vw)"; document.body.appendChild(MSG);
let lastMsg = ""; function say(text, s = 9) { lastMsg = text; MSG.textContent = text; MSG.style.display = renderer.xr.isPresenting ? "none" : "block"; msgT = s; panelKey = ""; }
{ const st = document.createElement("style"); st.textContent = `#sbar{position:fixed;left:0;right:0;bottom:0;z-index:2;background:rgba(10,16,28,.92);padding:7px 10px;display:none;flex-wrap:wrap;gap:5px 10px;align-items:center;font:13px -apple-system,sans-serif;color:#9ab}
  #sbar button{font:600 13px -apple-system,sans-serif;padding:5px 9px;border:0;border-radius:7px;background:#243246;color:#e6f3f9;cursor:pointer} #sbar button.on{background:#5a4a2a} #sbar input{width:min(420px,40vw)}
  #sov{position:fixed;right:10px;top:10px;z-index:2;display:none;flex-direction:column;gap:8px;width:min(46vw,720px)} #sov canvas{width:100%;height:auto;border-radius:10px}`; document.head.appendChild(st); }
const BAR = document.createElement("div"); BAR.id = "sbar"; document.body.appendChild(BAR); const OV = document.createElement("div"); OV.id = "sov"; document.body.appendChild(OV); OV.appendChild(INFO.c); OV.appendChild(GRAPH.c);
const SLIDE = document.createElement("input"); SLIDE.type = "range"; SLIDE.min = 0; SLIDE.max = SHOW_LEN; SLIDE.step = 0.01; SLIDE.oninput = e => { SHOW_T = +SLIDE.value; };
function buttons() { return [["play", PLAY ? "Pause" : "Play", PLAY], ["speed", "Speed " + SPEED + "×"], ...JUMPS.map((j, i) => ["j" + i, j[0]]), ["cut", CUT ? "Cutaway: on" : "Cutaway: off", CUT], ["graphs", GRAPHS ? "Graphs: on" : "Graphs: off", GRAPHS],
  ["move", aiming ? "Pointing…" : "Move the Sun"], ["lawn", "Lawn: " + DROP.toFixed(1) + " m down"]]; }
function press(id) { if (id === "play") { PLAY = !PLAY; if (PLAY && SHOW_T >= SHOW_LEN - 0.1) SHOW_T = 0; }
  else if (id === "speed") SPEED = SPEEDS[(SPEEDS.indexOf(SPEED) + 1) % SPEEDS.length];
  else if (id[0] === "j" && /^j\d$/.test(id)) { jumpTo(+id.slice(1)); PLAY = true; }
  else if (id === "cut") CUT = !CUT; else if (id === "graphs") GRAPHS = !GRAPHS;
  else if (id === "far") { const F = [40, 60, 90, 150, 300]; SPOT = F[(F.indexOf(SPOT) + 1) % F.length] ?? 60; place(); }
  else if (id === "move") { aiming = !aiming; if (aiming) say("Point at the ground where the Sun should stand, and pull the trigger (or click, on a screen). The left stick (or Q / E) raises or lowers it.", 8); }
  else if (id === "lawn") { DROP = Math.round(((DROP + 0.3) % 2.1) * 10) / 10; place(); }
  panelKey = ""; drawBar(); }
function drawBar() { BAR.innerHTML = ""; for (const [id, lab, on] of buttons()) { const b = document.createElement("button"); b.textContent = lab; if (on) b.className = "on"; b.onclick = e => { e.stopPropagation(); press(id); }; BAR.appendChild(b); } BAR.appendChild(SLIDE); }

// ---------- the wrist panel ----------
const PANEL = (() => { const c = document.createElement("canvas"); c.width = 1024; c.height = 720; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const me = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26 * 720 / 1024), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthTest: false })); me.renderOrder = 80; me.visible = false; return { c, t, me }; })();
let PBTN = [], HOVER = null, panelKey = "";
function drawPanel(S, seg) { const key = [Math.floor(SHOW_T * 2), HOVER, PLAY, SPEED, CUT, GRAPHS, SPOT, aiming, DROP, lastMsg].join(); if (key === panelKey) return; panelKey = key;
  const g = PANEL.c.getContext("2d"); g.clearRect(0, 0, 1024, 720); g.fillStyle = "rgba(10,16,28,.94)"; g.beginPath(); g.roundRect(0, 0, 1024, 720, 22); g.fill();
  g.fillStyle = "#ffe9b0"; g.font = "700 36px -apple-system,sans-serif"; g.fillText(seg.name, 20, 48); g.fillStyle = "#9fd0ff"; g.font = "500 28px -apple-system,sans-serif"; g.fillText(S.row < 0 ? "before the Sun" : fmtAge(S.age), 20, 86);
  // the timeline: tap anywhere on it to go there
  g.fillStyle = "#203040"; g.fillRect(20, 104, 984, 28); for (const s of SEGS) { g.fillStyle = s === seg ? "#e8b860" : "#3a5066"; g.fillRect(20 + s.t0 / SHOW_LEN * 984 + 1, 106, s.secs / SHOW_LEN * 984 - 2, 24); } g.fillStyle = "#fff"; g.fillRect(20 + SHOW_T / SHOW_LEN * 984 - 3, 100, 6, 36); PBTN = [{ id: "timeline", x: 20, y: 100, w: 984, h: 36 }];
  buttons().forEach(([id, lab, on], i) => { const cols = 5, w = 194, h = 62, x = 12 + (i % cols) * 201, y = 150 + Math.floor(i / cols) * 70; PBTN.push({ id, x, y, w, h }); g.fillStyle = HOVER === id ? "#3e5a6e" : on ? "#5a4a2a" : "#203442"; g.beginPath(); g.roundRect(x, y, w, h, 10); g.fill(); g.fillStyle = "#fff"; g.font = "600 25px -apple-system,sans-serif"; g.fillText(lab, x + 10, y + 40, w - 20); });
  g.fillStyle = "#cfe0ea"; g.font = "24px -apple-system,sans-serif"; wrapText(g, lastMsg, 20, 470, 984, 30); PANEL.t.needsUpdate = true; }

// ---------- controls: screen ----------
let yaw = 0, pitch = 0.12, aiming = false, aimP = null, aimGround; const HITS = {}; let XR_REF = null;
const keys = {}; addEventListener("keyup", e => { keys[e.code] = false; }); addEventListener("keydown", e => { keys[e.code] = true; if (!started) { begin(); return; } const m = { Space: "play", KeyC: "cut", KeyG: "graphs", KeyM: "move", KeyS: "speed" }; if (m[e.code]) { e.preventDefault(); press(m[e.code]); } if (/^Digit[1-8]$/.test(e.code)) press("j" + (+e.code.slice(5) - 1));
  if (e.code === "ArrowRight") SHOW_T = Math.min(SHOW_LEN, SHOW_T + 1); if (e.code === "ArrowLeft") SHOW_T = Math.max(0, SHOW_T - 1); });
let drag = null; renderer.domElement.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; begin(); });
let PTR = null; addEventListener("pointermove", e => { PTR = new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1); if (!drag) return; const k = camera.fov / 70; yaw -= (e.clientX - drag.x) * 0.004 * k; pitch = clampN(pitch - (e.clientY - drag.y) * 0.004 * k, -1.4, 1.55); drag.x = e.clientX; drag.y = e.clientY; });
addEventListener("pointerup", e => { if (drag && aiming && Math.abs(e.clientX - drag.x0) + Math.abs(e.clientY - drag.y0) < 5) { const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1), camera); const d = rc.ray.direction; if (d.y < -0.001) setSunAt(rc.ray.origin.clone().addScaledVector(d, (rc.ray.origin.y + DROP) / -d.y)); MARK.visible = false; } drag = null; });
renderer.domElement.addEventListener("wheel", e => { if (renderer.xr.isPresenting) return; camera.fov = clampN(camera.fov * Math.exp(e.deltaY * 0.001), 5, 90); camera.updateProjectionMatrix(); e.preventDefault(); }, { passive: false });
function setSunAt(p, groundY) { const eye = renderer.xr.isPresenting ? camera.getWorldPosition(V3()) : V3(0, 1.6, 0), d = V3(p.x - eye.x, 0, p.z - eye.z); SPOT = Math.max(0.5, Math.round(d.length() * 10) / 10); HEADING = d.normalize(); if (groundY !== undefined) DROP = Math.round(clampN(-groundY, 0, 5) * 10) / 10; place(); aiming = false; panelKey = ""; drawBar(); say(`The Sun is placed: its centre ${SPOT} m (${Math.round(SPOT / 0.3048)} ft) from you, ${HUP.toFixed(1)} m up. It will stay there all its life. 'Move the Sun' to place it again.`, 7); }
function begin() { if (started) return; started = true; document.getElementById("intro")?.classList.add("gone"); place(); drawBar(); BAR.style.display = renderer.xr.isPresenting ? "none" : "flex"; OV.style.display = renderer.xr.isPresenting ? "none" : "flex"; GRAPH.m.visible = INFO.m.visible = false;
  aiming = true; say("First, put the Sun where you want it: move the mouse over the ground and click. It is 33 m (109 ft) across. Q / E raise or lower it. Then Play (Space), or jump to any moment (1-8). Drag to look round, scroll to zoom.", 14); }
let AR_OK = false;
document.getElementById("intro")?.addEventListener("click", () => { if (IS_HEADSET && AR_OK && !renderer.xr.isPresenting) enterXR("immersive-ar"); else begin(); });

// ---------- controls: headset ----------
const VRB = document.getElementById("vr"), ARB = document.createElement("button"); ARB.style.cssText = "display:none;position:fixed;left:50%;transform:translateX(-50%);top:18px;z-index:5;padding:16px 28px;font:700 19px -apple-system,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.45);border:0;border-radius:10px;background:#7a5a2e;color:#fff;cursor:pointer"; document.body.appendChild(ARB);
let XRSTART = false;
// if anything goes wrong, say so where you can see it: in a box on the page, and on the wrist panel in the headset
const ERRBOX = document.createElement("div"); ERRBOX.style.cssText = "position:fixed;left:50%;top:80px;transform:translateX(-50%);z-index:9;background:#5a1414;color:#fff;font:600 16px/1.45 -apple-system,sans-serif;padding:14px 18px;border-radius:10px;display:none;max-width:80vw;white-space:pre-wrap"; document.body.appendChild(ERRBOX);
let errShown = 0; function showErr(where, e) { const t = `${where}: ${e && (e.message || e)}`; console.error(t, e); if (errShown++ > 3) return; ERRBOX.textContent = "Something went wrong. " + t; ERRBOX.style.display = "block"; lastMsg = "Something went wrong. " + t; panelKey = ""; }
addEventListener("error", e => showErr("Error", e.error || e.message)); addEventListener("unhandledrejection", e => showErr("Error", e.reason));
renderer.domElement.addEventListener("webglcontextlost", e => { e.preventDefault(); showErr("The graphics stopped (the browser reset them)", "please reload the page"); });
async function enterXR(xm) { let s; ERRBOX.style.display = "none"; if (!navigator.xr) { showErr("Starting " + xm, "this browser has no WebXR"); return; }
  // ask for floor tracking and ground detection if the headset has them; if it refuses that, ask again with nothing extra
  const opts = xm === "immersive-ar" ? { optionalFeatures: ["local-floor", "hit-test"] } : { optionalFeatures: ["local-floor"] };
  try { s = await navigator.xr.requestSession(xm, opts); } catch (err) { try { s = await navigator.xr.requestSession(xm); } catch (err2) { begin(); showErr(`The headset would not start ${xm === "immersive-ar" ? "mixed reality" : "VR"}`, (err2.message || err2) + "\nThis usually means an earlier VR or mixed-reality session is still holding the headset. Quit the browser completely (close it from the Quest's menu, not just the tab), open it again, and try once more."); return; } }
  arMode = xm === "immersive-ar"; const slow = setTimeout(() => showErr("Starting " + (arMode ? "mixed reality" : "VR"), "the headset accepted but the page has not started drawing after 8 seconds; please reload and try again"), 8000);
  try { let floor = true; try { await s.requestReferenceSpace("local-floor"); } catch (e) { floor = false; } renderer.xr.setReferenceSpaceType(floor ? "local-floor" : "local"); await renderer.xr.setSession(s); clearTimeout(slow); if (!floor) camera.position.y = 0; } catch (err) { clearTimeout(slow); showErr("Starting the session", err); try { s.end(); } catch (e2) {} return; }
  camera.position.set(0, 0, 0); camera.rotation.set(0, 0, 0); YARD.visible = !arMode; GROUND.visible = arMode; scene.background = null; started = true; document.getElementById("intro")?.classList.add("gone"); BAR.style.display = OV.style.display = "none"; PANEL.me.visible = true; XRSTART = true; GRAPHS = true;
  XR_REF = renderer.xr.getReferenceSpace(); const addHits = () => { for (const src of s.inputSources) if (src.targetRaySpace && !HITS[src.handedness] && s.requestHitTestSource) s.requestHitTestSource({ space: src.targetRaySpace }).then(h => { HITS[src.handedness] = h; }).catch(() => {}); }; addHits(); s.addEventListener("inputsourceschange", addHits);
  s.addEventListener("end", () => { arMode = false; aiming = false; YARD.visible = true; GROUND.visible = false; PANEL.me.visible = false; for (const k in HITS) delete HITS[k]; camera.position.set(0, 1.6, 0); HEADING = V3(0, 0, -1); place(); BAR.style.display = OV.style.display = "flex"; GRAPH.m.visible = INFO.m.visible = false; }); }
if (navigator.xr) { navigator.xr.isSessionSupported("immersive-vr").then(ok => { if (ok && VRB) { VRB.textContent = "VR instead (a pretend night-time lawn)"; VRB.style.display = "block"; VRB.onclick = () => enterXR("immersive-vr"); } }).catch(() => {});
  navigator.xr.isSessionSupported("immersive-ar").then(ok => { if (ok) { AR_OK = true; ARB.textContent = "Start in mixed reality: your real backyard"; ARB.style.display = "block"; ARB.onclick = e => { e.stopPropagation(); enterXR("immersive-ar"); }; } }).catch(() => {}); }
const MARK = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.4, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd08a, transparent: true, opacity: 0.85, depthTest: false })); MARK.renderOrder = 70; MARK.visible = false; scene.add(MARK);
const GRIPS = [0, 1].map(i => { const g = renderer.xr.getControllerGrip(i); rig.add(g); g.addEventListener("connected", e => { if (e.data.handedness === "left") { PANEL.me.position.set(0, 0.06, 0.04); PANEL.me.rotation.set(-1.0, 0, 0); g.add(PANEL.me); } }); return g; });
const CTRL = [0, 1].map(i => { const c = renderer.xr.getController(i); rig.add(c); c.addEventListener("connected", e => { c.userData.hand = e.data.handedness; c.userData.gp = e.data.gamepad; });
  c.addEventListener("selectstart", () => { if (c.userData.hand === "right" && HOVER) { if (HOVER === "timeline") { SHOW_T = clampN(c.userData.tlx, 0, 1) * SHOW_LEN; panelKey = ""; } else press(HOVER); return; } if (aiming && aimP) setSunAt(aimP, aimGround); });
  const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(0, 0, 0), V3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xffd08a })); ln.scale.z = 3; ln.visible = false; c.add(ln); c.userData.line = ln; return c; });
const _pr = new THREE.Raycaster(), _pm = new THREE.Matrix4();
function rayOf(c) { _pm.identity().extractRotation(c.matrixWorld); return { o: V3().setFromMatrixPosition(c.matrixWorld), d: V3(0, 0, -1).applyMatrix4(_pm) }; }
function xrInput(dt, frame) { const rc = CTRL.find(c => c.userData.hand === "right"); HOVER = null; for (const c of CTRL) c.userData.line.visible = false; if (!rc) return;
  const { o, d } = rayOf(rc); _pr.set(o, d); const hit = PANEL.me.parent ? _pr.intersectObject(PANEL.me, false)[0] : null;
  if (hit) { const x = hit.uv.x * 1024, y = (1 - hit.uv.y) * 720, b = PBTN.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h); HOVER = b ? b.id : null; if (HOVER === "timeline") rc.userData.tlx = (x - 20) / 984; rc.userData.line.visible = true; rc.userData.line.scale.z = hit.distance; }
  MARK.visible = false; aimP = null; if (aiming) { rc.userData.line.visible = true; rc.userData.line.scale.z = 80; aimGround = undefined; const hs = HITS.right;
    if (frame && hs && XR_REF) { const r = frame.getHitTestResults(hs); if (r.length) { const pose = r[0].getPose(XR_REF); if (pose) { const p = pose.transform.position; aimP = V3(p.x, p.y, p.z); aimGround = p.y; } } }
    if (!aimP && d.y < -0.002) aimP = o.clone().addScaledVector(d, (o.y + DROP) / -d.y); if (aimP) { MARK.visible = true; MARK.position.copy(aimP).add(V3(0, 0.03, 0)); MARK.scale.setScalar(RSUN / 2.4); } const ly = CTRL.find(c => c.userData.hand === "left")?.userData.gp?.axes[3] ?? 0; if (Math.abs(ly) > 0.3) HUP = clampN(HUP - ly * dt * 4, 0, 200); }
  // A play/pause, B faster; X / Y back / on a stage; right stick left-right: scrub through time
  for (const c of CTRL) { const gp = c.userData.gp; if (!gp) continue; const b = gp.buttons, was = c.userData.was || (c.userData.was = []), edge = i => b[i]?.pressed && !was[i];
    if (c.userData.hand === "right") { if (edge(4)) press("play"); if (edge(5)) press("speed"); const sx = gp.axes[2] ?? 0; if (Math.abs(sx) > 0.3 && !hit) SHOW_T = clampN(SHOW_T + sx * dt * 6, 0, SHOW_LEN); }
    else { const k = JUMPS.findIndex(j => (typeof j[1] === "function" ? j[1]() : j[1]) > SHOW_T + 0.5); if (edge(5)) jumpTo(k < 0 ? 0 : k); if (edge(4)) { let p = 0; JUMPS.forEach((j, i) => { if ((typeof j[1] === "function" ? j[1]() : j[1]) < SHOW_T - 1) p = i; }); jumpTo(p); } }
    b.forEach((x, i) => was[i] = x.pressed); } }

// ---------- each frame ----------
const clock = new THREE.Clock(); let uiT = 0, lastSeg = null, lastGK = "";
place();
renderer.setAnimationLoop((time, frame) => { try { tick(time, frame); } catch (e) { showErr("Drawing a frame", e); try { renderer.render(scene, camera); } catch (e2) {} } });
function tick(time, frame) { const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime, xr = renderer.xr.isPresenting;
  if (xr && XRSTART) { XRSTART = false; HEADING = V3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize(); place();
    aiming = true; say("Put the Sun where you want it: point your right controller at the ground and pull the trigger. It is 33 m (109 ft) across, at the scale where the Earth is the 12-inch globe beside you. The left stick raises or lowers it. Then the panel on your left wrist runs it: Play, or jump to any moment.", 18); }
  if (!xr) { camera.rotation.set(pitch, yaw, 0, "YXZ"); camera.updateMatrixWorld(); if (aiming && PTR) { const rc = new THREE.Raycaster(); rc.setFromCamera(PTR, camera); const d = rc.ray.direction; aimP = d.y < -0.001 ? rc.ray.origin.clone().addScaledVector(d, (rc.ray.origin.y + DROP) / -d.y) : null; aimGround = undefined;
      MARK.visible = !!aimP; if (aimP) { MARK.position.copy(aimP).add(V3(0, 0.03, 0)); MARK.scale.setScalar(RSUN / 2.4); } if (keys.KeyQ) HUP = Math.min(200, HUP + dt * 4); if (keys.KeyE) HUP = Math.max(0, HUP - dt * 4); } else if (!aiming) MARK.visible = false; }
  else xrInput(dt, frame);
  if (PLAY) { SHOW_T += dt * SPEED; if (SHOW_T >= SHOW_LEN) { SHOW_T = SHOW_LEN; PLAY = false; say("The end of the story: a white dwarf, cooling for ever. Play again from the start, or jump to any moment.", 10); } }
  const { S, seg } = update(dt, t);
  if (seg !== lastSeg) { lastSeg = seg; if (started && PLAY) say(seg.name, 5); }
  if (msgT > 0) { msgT -= dt; if (msgT <= 0) MSG.style.display = "none"; }
  if ((uiT -= dt) <= 0) { uiT = 0.5; const gk = Math.round((S.row ?? -1) * 2) + "|" + (INSIDE_NOTE ? 1 : 0); if (gk !== lastGK) { lastGK = gk; drawGraphs(S); drawInfo(S, seg); } if (xr) drawPanel(S, seg); else if (started) { SLIDE.value = SHOW_T; } }
  renderer.render(scene, camera); }
