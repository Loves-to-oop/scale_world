// glen1941.js -- drive a 1940 Ford V8 round Glen Carbon and Edwardsville, Illinois, on a September afternoon in 1941, the month the county's
// first full set of air photographs was taken (31 August to 19 September 1941). Built into glen1941.html by build.py, after glen1941_data.js.
//
// What it rests on. The ground: USGS 3DEP elevations, with the 1960s interstate cuts and embankments smoothed out. The roads, railways,
// buildings, woods and ponds: the USGS topographic maps nearest 1941 (Collinsville 1937 south of 38.75 N; Edwardsville 1950, made from air
// photographs of 1945, and Wood River 1948 to the north), read off by the scripts in glen1941_src/ (see glen1941_data.js). The routes:
// the 1937 traffic map, the 1940 Illinois road map and the 1946-48 maps (US 66 into Edwardsville; US Bypass 40 with Route 157 up the bluff
// road past the Glenwood area, then east along today's Route 162; Route 159). The places: dated sources gathered in the research notes,
// each labelled known, inferred or typical. The 1941 air photos themselves (Illinois State Geological Survey scans) were used to check the
// maps, not copied in.
// What is reconstructed, and labelled as such: the look of each building (the maps give a position, not a shape: farmhouses, barns and town
// houses are typical forms of the region and time, except where a dated building is known), the crop in each field (late-summer crops in
// the proportions usual for the county then, not the actual 1941 field-by-field crops), trees outside the mapped woods, fences, poles,
// signs and traffic (traffic counts from the 1937 state traffic map).
const IS_HEADSET = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace("float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );", "float fogFactor = 1.0 - exp( - fogDensity * vFogDepth );");
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, IS_HEADSET ? 1 : 2)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.xr.enabled = true;
renderer.shadowMap.enabled = !IS_HEADSET; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9ab4cc);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.08, 30000);
const rig = new THREE.Group(); rig.add(camera); scene.add(rig);
addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clampN = THREE.MathUtils.clamp, sstep = (x, a, b) => { const t = clampN((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, lerpN = THREE.MathUtils.lerp, DEG = Math.PI / 180;
const LAT0 = 38.7618, LON0 = -90.0093, KX = Math.cos(LAT0 * DEG) * 111320, KZ = 110574;
const toLL = (x, z) => [LAT0 - z / KZ, LON0 + x / KX], toXZ = (lat, lon) => [(lon - LON0) * KX, -(lat - LAT0) * KZ];
const MPH = 2.23694;

// ---------- noise ----------
function hash(i, j) { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + 982451653) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vn(x, z) { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz), a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function fbm(x, z, n = 5) { let s = 0, a = 0.5, w = 0; for (let k = 0; k < n; k++) { s += a * vn(x, z); w += a; x = x * 2.03 + 17.1; z = z * 2.03 + 9.3; a *= 0.5; } return s / w; }
const flat = p => { const a = []; for (let i = 0; i < p.length; i += 2) a.push([p[i], p[i + 1]]); return a; };

// ---------- the ground: USGS elevations, metres, x east and z south of 38.7618 N, 90.0093 W ----------
function loadPng(D, f) { return new Promise(res => { const im = new Image(); im.onload = () => { const c = document.createElement("canvas"); c.width = D.w; c.height = D.h; const g = c.getContext("2d"); g.drawImage(im, 0, 0); res(f(g.getImageData(0, 0, D.w, D.h).data)); }; im.src = D.png; }); }
const loadDem = D => loadPng(D, px => { const H = new Float32Array(D.w * D.h); for (let i = 0; i < H.length; i++) H[i] = (px[i * 4] * 256 + px[i * 4 + 1]) / D.sc; return { ...D, H }; });
const cr = (p0, p1, p2, p3, t) => p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
function demPx(D, lat, lon) { const n = 2 ** D.z, tx = (lon + 180) / 360 * n, lr = lat * DEG, ty = (1 - Math.log(Math.tan(lr) + 1 / Math.cos(lr)) / Math.PI) / 2 * n, f = D.f || 1; return [(tx - D.x0) * 256 / f - 0.5, (ty - D.y0) * 256 / f - 0.5]; }
function demAt(D, fx, fy) { const i = Math.floor(fy), j = Math.floor(fx), ti = fy - i, tj = fx - j, row = k => { const r = clampN(i + k, 0, D.h - 1) * D.w; return cr(D.H[r + clampN(j - 1, 0, D.w - 1)], D.H[r + clampN(j, 0, D.w - 1)], D.H[r + clampN(j + 1, 0, D.w - 1)], D.H[r + clampN(j + 2, 0, D.w - 1)], tj); }; return cr(row(-1), row(0), row(1), row(2), ti); }
const DEM = { d14: null, d11: null };
function demH(x, z) { const [lat, lon] = toLL(x, z), D = DEM.d14, [fx, fy] = demPx(D, lat, lon), m = Math.min(fx, fy, D.w - 1 - fx, D.h - 1 - fy); let h = 0;
  if (m < 24) { const [gx, gy] = demPx(DEM.d11, lat, lon); h = demAt(DEM.d11, gx, gy); } if (m > 2) h = lerpN(h, demAt(D, fx, fy), sstep(m, 2, 24)); return h; }
// the interstates (I-270 and I-255, 1960s) cut through hills and ride on embankments; across each, the ground is put back as a straight
// line between the natural ground either side
const CUT = { x0: 0, z0: 0, d: 10, w: 0, h: 0, a: null };
function buildCuts() { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const segs = [];
  for (const p of G41_CUTS) for (let i = 0; i + 3 < p.length; i += 2) { segs.push([p[i], p[i + 1], p[i + 2], p[i + 3]]); x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
  if (!segs.length) return; Object.assign(CUT, { x0: x0 - 150, z0: z0 - 150, w: Math.ceil((x1 - x0 + 300) / 10), h: Math.ceil((z1 - z0 + 300) / 10) }); CUT.a = new Float32Array(CUT.w * CUT.h);
  const bins = new Map(), bk = (i, j) => i * 10000 + j; for (const s of segs) { const a = Math.floor((Math.min(s[0], s[2]) - 120) / 100), b = Math.floor((Math.max(s[0], s[2]) + 120) / 100), c = Math.floor((Math.min(s[1], s[3]) - 120) / 100), d = Math.floor((Math.max(s[1], s[3]) + 120) / 100); for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const k = bk(i, j); if (!bins.has(k)) bins.set(k, []); bins.get(k).push(s); } }
  for (let j = 0; j < CUT.h; j++) for (let i = 0; i < CUT.w; i++) { const x = CUT.x0 + i * 10, z = CUT.z0 + j * 10, L = bins.get(bk(Math.floor(x / 100), Math.floor(z / 100))); if (!L) continue; let bd = 1e9, bs = null, bt = 0;
    for (const s of L) { const dx = s[2] - s[0], dz = s[3] - s[1], t = clampN(((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz + 1e-9), 0, 1), d = Math.hypot(x - s[0] - dx * t, z - s[1] - dz * t); if (d < bd) { bd = d; bs = s; bt = t; } }
    if (bd > 95) continue; const dx = bs[2] - bs[0], dz = bs[3] - bs[1], L2 = Math.hypot(dx, dz) || 1, nx = -dz / L2, nz = dx / L2, px = bs[0] + dx * bt, pz = bs[1] + dz * bt, side = Math.sign((x - px) * nx + (z - pz) * nz) || 1, off = side * bd;
    const ha = demH(px - nx * 100, pz - nz * 100), hb = demH(px + nx * 100, pz + nz * 100), line = lerpN(ha, hb, (off + 100) / 200); CUT.a[j * CUT.w + i] = (line - demH(x, z)) * sstep(bd, 95, 65); } }
function cutAt(x, z) { if (!CUT.a) return 0; const fx = (x - CUT.x0) / 10, fz = (z - CUT.z0) / 10, i = Math.floor(fx), j = Math.floor(fz); if (i < 0 || j < 0 || i >= CUT.w - 1 || j >= CUT.h - 1) return 0; const u = fx - i, v = fz - j, A = CUT.a, w = CUT.w;
  return (A[j * w + i] * (1 - u) + A[j * w + i + 1] * u) * (1 - v) + (A[(j + 1) * w + i] * (1 - u) + A[(j + 1) * w + i + 1] * u) * v; }
function land(x, z) { return demH(x, z) + cutAt(x, z) + 0.3 * (fbm(x / 35, z / 35, 3) - 0.5); }

// ---------- the land in 1941: the maps' woods, built-up tint and ponds; fields on the federal survey's forty-acre squares ----------
const CV = { FIELD: 0, WOODS: 1, TOWN: 2, WATER: 3 };
let COVER = null;
const loadCover = () => loadPng(G41_COVER, px => { const D = G41_COVER, a = new Uint8Array(D.w * D.h); for (let i = 0; i < a.length; i++) a[i] = px[i * 4 + 2] > 128 ? CV.WATER : px[i * 4] > 128 ? CV.WOODS : px[i * 4 + 1] > 128 ? CV.TOWN : CV.FIELD; return a; });
function coverAt(x, z) { const D = G41_COVER, i = Math.floor((x - D.x0) / D.d), j = Math.floor((z - D.z0) / D.d); if (i < 0 || j < 0 || i >= D.w || j >= D.h) return fbm(x / 600, z / 600, 3) > 0.62 ? CV.WOODS : CV.FIELD; return COVER[j * D.w + i]; }
// crops: a forty (a quarter-quarter section, 402 m square) is one or two fields; late-summer crops in about the county's proportions of the time
const QQ = 402.34, QX = 141, QZ = 244;   /* the survey grid's offset here, fitted to the straight north-south and east-west roads of the maps */
const CROPS = [["corn", 0.36], ["soybeans", 0.07], ["wheat stubble", 0.12], ["oat stubble", 0.08], ["clover and hay", 0.15], ["pasture", 0.17], ["ploughed for wheat", 0.05]];
const CROPC = ["#8f8f44", "#a3a64a", "#c4ad72", "#cbbd82", "#6f8f3e", "#7d8f4c", "#7a5c3e"].map(c => new THREE.Color(c));
function fieldAt(x, z) { const a = Math.floor((x - QX) / QQ), b = Math.floor((z - QZ) / QQ), split = hash(a + 31, b + 17), fx = ((x - QX) % QQ + QQ) % QQ, fz = ((z - QZ) % QQ + QQ) % QQ;
  const half = split < 0.35 ? 0 : split < 0.7 ? (fx < QQ / 2 ? 1 : 2) : (fz < QQ / 2 ? 3 : 4); let r = hash(a * 7 + half, b * 13 + half * 3), k = 0; for (; k < CROPS.length - 1; k++) { r -= CROPS[k][1]; if (r < 0) break; } return k; }
const SLOPE = (x, z) => Math.hypot(land(x + 6, z) - land(x - 6, z), land(x, z + 6) - land(x, z - 6)) / 12;
function cropAt(x, z) { const k = fieldAt(x, z); return (k === 0 || k === 1 || k === 6) && SLOPE(x, z) > 0.14 ? 5 : k; }   // too steep to plough: pasture

// ---------- the sky: 10 September 1941, Central Standard Time (no daylight saving until War Time in February 1942) ----------
const LATR = LAT0 * DEG, DECL = 4.3 * DEG, NOON = 11.95; let tHour = 15.5, rateI = 0;
function sunDir(h) { const H = (h - NOON) * 15 * DEG, alt = Math.asin(Math.sin(LATR) * Math.sin(DECL) + Math.cos(LATR) * Math.cos(DECL) * Math.cos(H)), az = Math.atan2(-Math.sin(H) * Math.cos(DECL), Math.cos(LATR) * Math.sin(DECL) - Math.sin(LATR) * Math.cos(DECL) * Math.cos(H)); return V3(Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt)); }
const SKYR = 25000, SKY = new THREE.Group(); scene.add(SKY); const skyU = { sun: { value: V3(0, 1, 0) }, t: { value: 0 } };
SKY.add(new THREE.Mesh(new THREE.SphereGeometry(SKYR, 40, 20), new THREE.ShaderMaterial({ uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform vec3 sun; uniform float t; varying vec3 vD;
    float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
    float fb(vec2 p){ float s = 0.0, a = 0.5; for (int k = 0; k < 5; k++){ s += a * n2(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
    void main(){ vec3 d = normalize(vD); float el = max(d.y, 0.0), mu = dot(d, sun), sEl = sun.y;
      vec3 zen = vec3(0.28, 0.47, 0.76), hor = vec3(0.8, 0.83, 0.84), c = mix(hor, zen, pow(smoothstep(0.0, 0.6, el), 0.55));
      c += vec3(1.0, 0.9, 0.75) * (pow(max(mu, 0.0), 8.0) * 0.3 + pow(max(mu, 0.0), 300.0) * 2.0);
      float low = 1.0 - smoothstep(0.0, 0.3, sEl); c = mix(c, vec3(0.95, 0.6, 0.35) * (0.6 + 0.6 * pow(max(mu, 0.0), 3.0)), low * smoothstep(0.35, 0.0, el) * 0.8);
      /* fair-weather cumulus */
      if (d.y > 0.02) { vec2 p = d.xz / (d.y + 0.08) * 1.6 + vec2(t * 0.004, 0.0); float cl = smoothstep(0.55, 0.78, fb(p)) * smoothstep(0.02, 0.15, d.y);
        vec3 cc = mix(vec3(0.72, 0.74, 0.78), vec3(1.0, 0.98, 0.94), 0.5 + 0.5 * mu) * mix(0.35, 1.0, smoothstep(-0.1, 0.25, sEl)); c = mix(c, cc, cl * 0.9); }
      float day = smoothstep(-0.12, 0.1, sEl); c = mix(vec3(0.012, 0.018, 0.035), c, day);
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })));
const SUND = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), new THREE.MeshBasicMaterial({ color: 0xfffff4, fog: false })); SKY.add(SUND);
const sunL = new THREE.DirectionalLight(0xfff4e4, 3.0); sunL.castShadow = true; sunL.shadow.mapSize.set(2048, 2048); Object.assign(sunL.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 1, far: 400 }); sunL.shadow.bias = -0.0005; scene.add(sunL, sunL.target);
const ambL = new THREE.HemisphereLight(0xc8dcf4, 0x7a8048, 1.2); scene.add(ambL);
scene.fog = new THREE.FogExp2(0xc4ccd0, 1 / 9000);
function updateSky() { const s = sunDir(tHour), day = sstep(s.y, -0.12, 0.12); skyU.sun.value.copy(s); SKY.position.copy(camera.getWorldPosition(_cp)); SUND.position.copy(s).multiplyScalar(SKYR * 0.9); SUND.scale.setScalar(SKYR * 0.9 * 0.0047); SUND.visible = s.y > -0.02;
  sunL.intensity = 3.0 * sstep(s.y, -0.02, 0.2); sunL.color.setRGB(1, 0.8 + 0.18 * sstep(s.y, 0, 0.4), 0.62 + 0.3 * sstep(s.y, 0, 0.4)); ambL.intensity = 0.05 + 1.15 * day; scene.fog.color.setRGB(0.77, 0.8, 0.82).multiplyScalar(0.04 + 0.96 * day); NIGHT.value = 1 - day; return s; }
const NIGHT = { value: 0 }, _cp = V3(0, 0, 0), _cd = V3(0, 0, 0);

// ---------- roads and railways: an index for "what is under me", and the ground levelled across each road ----------
const SEG = new Map(), segKey = (x, z) => Math.floor(x / 40) * 100000 + Math.floor(z / 40);
const RCLS = { hwy: { w: 5.5, sh: 1.3, lift: 0.1, name: "concrete highway" }, road: { w: 4.6, sh: 0.6, lift: 0.07, name: "gravel road" }, street: { w: 7.5, sh: 0.4, lift: 0.08, name: "town street" }, rail: { w: 3.2, sh: 0.4, lift: 0.12, name: "railway" } };
// A road's long profile: the ground along it smoothed and held to a grade limit, as the state's engineers graded it with cuts and fills, so
// it rises and falls with the land in long even slopes instead of every bump (concrete highways ~5% at most; gravel roads followed the land
// more closely; railways were held to about 1%). The ground beside a road is banked down or up to it.
const PROF = { hwy: [70, 0.05], street: [30, 0.07], road: [28, 0.09], rail: [160, 0.012] };
function profile(L, cls) { const P = resample(L, 4), n = P.length, [win, gmax] = PROF[cls], W = Math.max(1, Math.round(win / 4)); let h = P.map(([x, z]) => demH(x, z) + cutAt(x, z));
  for (let pass = 0; pass < 3; pass++) { const c = [0]; for (const v of h) c.push(c[c.length - 1] + v); h = h.map((_, i) => { const a = Math.max(0, i - W), b = Math.min(n, i + W + 1); return (c[b] - c[a]) / (b - a); }); }
  // a road that ends at another already graded meets it at its level
  if (cls !== "hwy") for (const [ei, sg] of [[0, 1], [n - 1, -1]]) { const r = roadNear(P[ei][0], P[ei][1], 6); if (!r || r.cls === "rail") continue; const d0 = r.y - h[ei]; for (let k = 0; k < Math.min(n, 12); k++) h[ei + sg * k] += d0 * sstep(k, 11, 0); }
  const g = gmax * 4; for (let i = 1; i < n; i++) h[i] = clampN(h[i], h[i - 1] - g, h[i - 1] + g); for (let i = n - 2; i >= 0; i--) h[i] = clampN(h[i], h[i + 1] - g, h[i + 1] + g);
  return { P, H: h }; }
function indexLine(P, H, cls, ref) { const hw = RCLS[cls].w / 2 + RCLS[cls].sh, o = hw + 15; for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], keys = new Set();
    for (const [x, z] of [[ax, az], [bx, bz]]) for (const [dx, dz] of [[0, 0], [o, 0], [-o, 0], [0, o], [0, -o], [o, o], [-o, -o], [o, -o], [-o, o]]) keys.add(segKey(x + dx, z + dz));
    const seg = { ax, az, bx, bz, ha: H[i - 1], hb: H[i], i, hw, cls, ref }; for (const k of keys) { if (!SEG.has(k)) SEG.set(k, []); SEG.get(k).push(seg); } } }
// the nearest road or railway: { d (from its edge), cls, s (the segment), t, x, z (the nearest point), y (the road's level there) }
function roadNear(x, z, maxd = 1e9) { const L = SEG.get(segKey(x, z)); let best = null, bd = maxd; if (!L) return null;
  for (const s of L) { const dx = s.bx - s.ax, dz = s.bz - s.az, t = clampN(((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz + 1e-9), 0, 1), px = s.ax + dx * t, pz = s.az + dz * t, d = Math.hypot(x - px, z - pz) - s.hw; if (d < bd) { bd = d; best = { d, cls: s.cls, s, t, x: px, z: pz, y: s.ha + (s.hb - s.ha) * t, ref: s.ref }; } } return best; }
function ground(x, z) { const h = land(x, z), r = roadNear(x, z, 14); if (!r) return h; if (r.d <= 0) return r.y; return lerpN(h, r.y, sstep(r.d, Math.min(14, 2.5 + 1.8 * Math.abs(h - r.y)), 0)); }

// ---------- the ground mesh: nested grids round the car, coloured from the 1941 land ----------
const noiseT = (() => { const N = 256, d = new Uint8Array(N * N * 4), lat = (seed, f) => { const g = new Float32Array(f * f); for (let i = 0; i < f * f; i++) g[i] = hash(i + seed * 7919, seed); return g; };
  const vnw = (g, f, x, y) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), at = (a, b) => g[((b % f + f) % f) * f + ((a % f + f) % f)]; return lerpN(lerpN(at(i, j), at(i + 1, j), u), lerpN(at(i, j + 1), at(i + 1, j + 1), u), v); };
  const oct = [4, 8, 16, 32, 64].map((f, k) => [f, lat(k + 1, f)]), g2 = lat(30, 64);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let a = 0, w = 0, amp = 1; for (const [f, g] of oct) { a += amp * vnw(g, f, x / N * f, y / N * f); w += amp; amp *= 0.55; } a /= w; const o = (y * N + x) * 4; d[o] = a * 255; d[o + 1] = Math.pow(vnw(g2, 64, x / N * 64, y / N * 64), 3) * 255; d[o + 2] = hash(x + 5, y) * 255; d[o + 3] = hash(x, y + 999) * 255; }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; })();
const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
groundMat.onBeforeCompile = sh => { sh.uniforms.nTex = { value: noiseT };
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP;").replace("#include <fog_vertex>", "#include <fog_vertex>\nvWP = (modelMatrix * vec4(position, 1.0)).xyz;");
  sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D nTex; varying vec3 vWP;")
  .replace("#include <color_fragment>", `#include <color_fragment>
  vec2 wp = vWP.xz; float dist = length(vWP - cameraPosition), near = 1.0 - smoothstep(20.0, 220.0, dist), fine = 1.0 - smoothstep(3.0, 30.0, dist), mid = 1.0 - smoothstep(300.0, 3000.0, dist);
  vec4 n1 = texture2D(nTex, wp / 23.0), n2 = texture2D(nTex, wp / 4.1), n3 = texture2D(nTex, wp / 0.9), n5 = texture2D(nTex, wp / 37.0), n6 = texture2D(nTex, wp / 290.0);
  vec3 col = diffuseColor.rgb * mix(1.0, (0.85 + 0.3 * n1.r) * (0.9 + 0.2 * n5.r), mid) * (0.92 + 0.16 * n6.r);
  col *= mix(1.0, (0.85 + 0.3 * n2.r) * (0.9 + 0.2 * n3.b), near); col *= mix(1.0, 0.9 + 0.2 * n3.a, fine); diffuseColor.rgb = col;`); };
const GC = Object.fromEntries(Object.entries({ floor: "#5a5236", canopy: "#3b5628", canopy2: "#4a632e", lawn: "#6c8a40", yard: "#86805c", water: "#4a6468", edge: "#8a8a52" }).map(([k, v]) => [k, new THREE.Color(v)]));
const _c = new THREE.Color();
function groundColor(x, z, far, out) { const cv = coverAt(x, z), n = fbm(x / 60, z / 60, 3); let c;
  if (cv === CV.WOODS) c = far ? _c.copy(GC.canopy).lerp(GC.canopy2, n) : _c.copy(GC.floor).lerp(GC.canopy, 0.35 * n);
  else if (cv === CV.WATER) c = _c.copy(GC.water);
  else if (cv === CV.TOWN) c = _c.copy(GC.lawn).lerp(GC.yard, 0.35 + 0.4 * n);
  else { const k = cropAt(x, z); c = _c.copy(CROPC[k]).lerp(GC.edge, 0.12 * n); if (!far && (k <= 1 || k === 6)) { const a = Math.floor((x - QX) / QQ), b = Math.floor((z - QZ) / QQ), ew = hash(a + 5, b + 9) < 0.5, rows = 0.5 + 0.5 * Math.sin((ew ? z : x) * 6.2); c.multiplyScalar(0.84 + 0.24 * rows); }
    const fx = ((x - QX) % QQ + QQ) % QQ, fz = ((z - QZ) % QQ + QQ) % QQ; if (Math.min(fx, QQ - fx, fz, QQ - fz) < 2.5) c.lerp(GC.edge, 0.6); }   // grass along the fence lines
  out[0] = c.r; out[1] = c.g; out[2] = c.b; return cv; }
const canopyH = (cv, x, z) => cv === CV.WOODS ? 17 + 6 * fbm(x / 80, z / 80, 3) : cv === CV.TOWN ? 5 : 0;
const FOC = { x: 0, z: 0 };   // where the detail is centred: the car
function grid(size, n, drop, level) { const g = new THREE.PlaneGeometry(size, size, n, n).rotateX(-Math.PI / 2); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
  const m = new THREE.Mesh(g, groundMat); m.frustumCulled = false; m.receiveShadow = true; m.userData = { size, n, drop, level, cx: 1e12, cz: 1e12, inner: null }; scene.add(m); return m; }
const GRIDS = IS_HEADSET ? [grid(160, 64, 0, 0), grid(900, 90, 0.3, 1), grid(4500, 90, 2, 2), grid(26000, 70, 10, 3)] : [grid(180, 90, 0, 0), grid(900, 120, 0.3, 1), grid(4500, 120, 2, 2), grid(26000, 90, 10, 3)];
for (let i = 1; i < GRIDS.length; i++) GRIDS[i].userData.inner = GRIDS[i - 1];
const TREE_R = IS_HEADSET ? 260 : 380;
function fillGrid(m) { const { size, n, drop, inner, level } = m.userData, p = m.geometry.attributes.position, col = m.geometry.attributes.color, step = size / n, c3 = [0, 0, 0];
  const ox = Math.round(FOC.x / step) * step, oz = Math.round(FOC.z / step) * step; m.userData.cx = FOC.x; m.userData.cz = FOC.z; m.position.set(ox, 0, oz);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) + ox, z = p.getZ(i) + oz, h = level <= 1 ? ground(x, z) : land(x, z);
    const dme = Math.hypot(x - FOC.x, z - FOC.z), far = level >= 1 ? sstep(dme, TREE_R - 20, TREE_R + 20) : 0, cv = groundColor(x, z, far > 0.5, c3);
    let y = h + (far > 0 ? canopyH(cv, x, z) * far : 0) - drop; if (inner) { const ih = inner.userData.size / 2 - inner.userData.size / inner.userData.n * 2; if (Math.abs(x - inner.userData.ox) < ih && Math.abs(z - inner.userData.oz) < ih) y -= 4 + drop * 4; }
    p.setY(i, y); col.setXYZ(i, c3[0], c3[1], c3[2]); }
  m.userData.ox = ox; m.userData.oz = oz; p.needsUpdate = col.needsUpdate = true; m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere(); }
function updateGround(force = false) { for (const m of GRIDS) if (force || Math.hypot(FOC.x - m.userData.cx, FOC.z - m.userData.cz) > m.userData.size * (m.userData.level === 0 ? 0.08 : 0.06)) { fillGrid(m); if (!force) return; } }

// ---------- the roads as the maps show them: concrete highways, gravel roads, town streets; and the railways ----------
const WORLD = new THREE.Group(); scene.add(WORLD);
function stripTex(draw, w = 64, h = 512) { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); draw(g, w, h); const t = new THREE.CanvasTexture(c); t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t; }
const speck = (g, w, h, cols, n, s = 1) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; g.fillRect(hash(i, 7) * w, hash(i, 9) * h, s, s); } };
// 1920s-30s Illinois concrete: two 9-foot lanes of slab, a tarred joint down the middle and across every 15 m or so, gravel shoulders
const CONCRETE = stripTex((g, w, h) => { g.fillStyle = "#9a8c72"; g.fillRect(0, 0, w, h); speck(g, w, h, ["#8a7c62", "#aa9c80", "#7a6c56"], 3000);
  const a = Math.round(w * 0.14), b = Math.round(w * 0.86); g.fillStyle = "#b5b1a6"; g.fillRect(a, 0, b - a, h); speck(g, w, h, ["#a9a59a", "#c0bcb2", "#9e9a90"], 2500);
  g.globalAlpha = 0.18; g.fillStyle = "#5a564e"; for (const u of [0.27, 0.41, 0.59, 0.73]) g.fillRect(w * u - 2, 0, 4, h); g.globalAlpha = 1;   /* wheel tracks */
  g.fillStyle = "#3a3632"; g.fillRect(w / 2 - 0.6, 0, 1.2, h); g.fillRect(a, h - 2, b - a, 1.5); g.fillStyle = "#6a6458"; g.fillRect(a, 0, 1, h); g.fillRect(b - 1, 0, 1, h); });
const GRAVEL = stripTex((g, w, h) => { g.fillStyle = "#a89678"; g.fillRect(0, 0, w, h); speck(g, w, h, ["#968466", "#bba888", "#857458", "#c8b898"], 5000);
  g.globalAlpha = 0.28; g.fillStyle = "#6e6048"; g.fillRect(w * 0.22, 0, w * 0.14, h); g.fillRect(w * 0.64, 0, w * 0.14, h); g.globalAlpha = 0.35; g.fillStyle = "#8a8a5a"; g.fillRect(0, 0, w * 0.06, h); g.fillRect(w * 0.94, 0, w * 0.06, h); g.globalAlpha = 1; });
const STREET = stripTex((g, w, h) => { g.fillStyle = "#77705f"; g.fillRect(0, 0, w, h); speck(g, w, h, ["#6a6352", "#857e6c", "#5e5848"], 4000); g.fillStyle = "#9a958a"; g.fillRect(0, 0, 3, h); g.fillRect(w - 3, 0, 3, h); });
const BALLAST = stripTex((g, w, h) => { g.fillStyle = "#6e665c"; g.fillRect(0, 0, w, h); speck(g, w, h, ["#5a5248", "#827a6e", "#4a443c"], 5000); g.fillStyle = "#4a3a2c"; for (let y = 0; y < h; y += 8) g.fillRect(w * 0.12, y, w * 0.76, 3.5); });
const RMAT = { hwy: new THREE.MeshStandardMaterial({ map: CONCRETE, roughness: 0.9 }), road: new THREE.MeshStandardMaterial({ map: GRAVEL, roughness: 0.97 }), street: new THREE.MeshStandardMaterial({ map: STREET, roughness: 0.9 }), rail: new THREE.MeshStandardMaterial({ map: BALLAST, roughness: 0.95 }) };
for (const k in RMAT) Object.assign(RMAT[k], { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: k === "hwy" ? -6 : k === "street" ? -5 : -4 });
const STEEL = new THREE.MeshStandardMaterial({ color: 0x6a645e, metalness: 0.6, roughness: 0.45 });
const resample = (line, ds) => { const out = [line[0]]; for (let i = 1; i < line.length; i++) { const [ax, az] = line[i - 1], [bx, bz] = line[i], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / ds)); for (let k = 1; k <= n; k++) out.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]); } return out; };
const cumOf = L => { const c = [0]; for (let i = 1; i < L.length; i++) c.push(c[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1])); return c; };
const RIB = { hwy: [], road: [], street: [], rail: [], railsteel: [] };
// a strip along a line, on the ground; texture across (u) and along (v, one repeat per vlen metres)
function ribbon(acc, P, H, w, lift, vlen, off = 0) { const c = cumOf(P), base = acc.pos.length / 3;
  for (let i = 0; i < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, sx = -dz / L, sz = dx / L, y = H[i] + lift;
    for (const s of [-1, 1]) { acc.pos.push(P[i][0] + sx * (off + s * w / 2), y, P[i][1] + sz * (off + s * w / 2)); acc.uv.push(s < 0 ? 0 : 1, c[i] / vlen); }
    if (i) { const k = base + i * 2; acc.idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } } }
const newAcc = () => ({ pos: [], uv: [], idx: [] });
function accMesh(acc, mat, shadow = true) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(acc.pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(acc.uv, 2)); g.setIndex(acc.idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = shadow; WORLD.add(m); return m; }
const ROADS = [], RAILS = [];
function buildRoads() { const A = { hwy: newAcc(), road: newAcc(), street: newAcc(), rail: newAcc(), steel: newAcc() };
  G41_ROADS.forEach((r, i) => ROADS.push({ cls: r[0], name: r[1], L: flat(r[2]) }));
  for (const cls of ["hwy", "street", "road"]) ROADS.forEach((R, i) => { if (R.cls !== cls) return; const C = RCLS[cls], { P, H } = profile(R.L, cls); R.P = P; R.H = H; indexLine(P, H, cls, i); ribbon(A[cls], P, H, C.w + 2 * C.sh, C.lift, cls === "hwy" ? 15.24 : 20); });
  G41_RAILS.forEach((r, i) => { const L = flat(r[1]), { P, H } = profile(L, "rail"); RAILS.push({ co: r[0], L, P, H }); indexLine(P, H, "rail", i); ribbon(A.rail, P, H, 3.2, 0.14, 4.6); for (const o of [-0.72, 0.72]) ribbon(A.steel, P, H, 0.08, 0.3, 10, o); });
  for (const k of ["hwy", "road", "street", "rail"]) accMesh(A[k], RMAT[k]); accMesh(A.steel, STEEL, false); }

// ---------- buildings: where the maps put them; their forms are the region's usual ones of the time unless a building is known ----------
// A footprint (today's, where one stands on a map square) becomes its smallest enclosing rectangle; a map square alone becomes a building
// of a typical size, its long side to the nearest road.
function minRect(p) { const P = flat(p); let best = null; for (let i = 0; i + 1 < P.length; i++) { const a = Math.atan2(P[i + 1][1] - P[i][1], P[i + 1][0] - P[i][0]), c = Math.cos(a), s = Math.sin(a); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const [x, z] of P) { const u = x * c + z * s, v = -x * s + z * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); } const ar = (u1 - u0) * (v1 - v0);
    if (!best || ar < best.ar) { const um = (u0 + u1) / 2, vm = (v0 + v1) / 2; best = { ar, x: um * c - vm * s, z: um * s + vm * c, L: u1 - u0, W: v1 - v0, yaw: -a }; } }
  if (best.W > best.L) { [best.L, best.W] = [best.W, best.L]; best.yaw += Math.PI / 2; } return best; }
function roadYaw(x, z) { const r = roadNear(x, z, 160); if (!r || r.cls === "rail") return hash(Math.round(x), Math.round(z)) * Math.PI; return -Math.atan2(r.s.bz - r.s.az, r.s.bx - r.s.ax); }
const BL = [];   // { x, z, L, W, yaw, kind, floors, roof, col, rcol, src }
const OCC = new Set(), occK = (x, z) => Math.floor(x / 3) * 100000 + Math.floor(z / 3);
function occupy(b, pad = 2) { const c = Math.cos(b.yaw), s = Math.sin(b.yaw); for (let u = -b.L / 2 - pad; u <= b.L / 2 + pad; u += 2) for (let v = -b.W / 2 - pad; v <= b.W / 2 + pad; v += 2) OCC.add(occK(b.x + u * c + v * s, b.z - u * s + v * c)); }
const isOcc = (x, z) => OCC.has(occK(x, z));
const HOUSE_COL = ["#ecebe4", "#e9e6da", "#f1efe8", "#dcd8c8", "#e8dfb8", "#cfd2cc", "#e9e6da", "#d9cfb0"], BARN_COL = ["#8a3a2a", "#7d3426", "#94422e", "#8a3a2a", "#a8a49a", "#6f655a", "#e6e2d6"], ROOF_COL = ["#4a4a48", "#3e4640", "#5a4e44", "#585652", "#4a3e36", "#3d4a52"];
const BRICK_COL = ["#8a4a36", "#7e4432", "#9a5a42", "#8e5a46", "#a06a52", "#7a4a3a"];
// buildings known individually (these replace any map square within a few metres)
const SPECIAL = [
  { id: "gc_school", ll: [38.74859, -89.97865], L: 26, W: 16, floors: 2, roof: "hip", col: "#8e4c38", kind: "brick", name: "Glen Carbon Grade School", sub: "1914, two-storey brick", tag: "inferred", text: "Built in 1914 at 124 School Street: two storeys of brick, Romanesque in its details. It was the village's school; there was no high school, so older pupils went to Edwardsville, some riding in the caboose of a Nickel Plate train from the Glen Carbon station, or on a bus the village bought. Teachers would register people for ration books here during the war. Place and date known; the size and form here are approximate." },
  { id: "gc_hall", ll: [38.74880, -89.97955], L: 16, W: 9, floors: 2, roof: "flat", col: "#94563e", kind: "brick", name: "Village Hall and Firehouse", sub: "1910, by the Oswald Brothers of Alhambra", tag: "inferred", text: "The village offices upstairs and the fire department below, at 180 Summit Avenue, built in 1910 in a plain Neoclassical style. It served until 1954. Place and date known; the form here is approximate." },
  { id: "c_grove", ll: [38.7869, -89.9822], L: 11, W: 7.5, floors: 1, roof: "gable", col: "#eeece6", kind: "frame", bell: true, name: "Center Grove School", sub: "a country school on US 66", tag: "inferred", text: "A rural school on the maps of 1931 and 1945, beside US 66. Children from the farms round about walked to it. Its place is from the maps; its form here, a one-room frame schoolhouse with a bell, is the usual one for such schools and is not documented." },
  { id: "peters", ll: [38.7421, -90.0021], L: 14, W: 5.5, floors: 1, roof: "gable", col: "#d8c49a", kind: "frame", name: "Peters", sub: "a station on the Illinois Central and the Litchfield & Madison", tag: "inferred", text: "Peters was a stop where Route 157 crossed the railways at the foot of the bluff. The station's form here is a typical small country depot; whether a depot building stood here in 1941 is not confirmed." }];
function buildBuildings() { const sp = SPECIAL.map(S => { const [x, z] = toXZ(...S.ll); return { ...S, x, z }; });
  const near = (x, z) => sp.some(S => Math.hypot(S.x - x, S.z - z) < Math.max(S.L, S.W) * 0.7 + 4);
  for (const S of sp) { const b = { x: S.x, z: S.z, L: S.L, W: S.W, yaw: roadYaw(S.x, S.z), kind: S.kind === "brick" ? "brick" : "house", floors: S.floors, roof: S.roof, col: S.col, rcol: "#4a4642", src: "known", bell: S.bell }; BL.push(b); occupy(b); S.b = b; }
  // Blue Row: six two-family saltbox company houses on South Main, built about 1890 and all painted blue; 177 South Main is one
  { const [x0, z0] = toXZ(38.74863, -89.98157), r = roadNear(x0, z0, 80); if (r) { const dx = r.s.bx - r.s.ax, dz = r.s.bz - r.s.az, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, side = Math.sign((x0 - r.x) * -uz + (z0 - r.z) * ux) || 1;
    for (let k = -2; k <= 3; k++) { const x = r.x + ux * k * 17 - uz * side * 12, z = r.z + uz * k * 17 + ux * side * 12; const b = { x, z, L: 10, W: 8, yaw: -Math.atan2(dz, dx), kind: "house", floors: 1.6, roof: "salt", col: "#5f7ea6", rcol: "#4a4642", src: "blue" }; BL.push(b); occupy(b); }
    sp.push({ x: r.x, z: r.z, L: 90, W: 20 }); } }
  for (const [t, p] of G41_BLDS) { let b;
    if (t === 1 || t === 3) { const R = minRect(p); b = { x: R.x, z: R.z, L: Math.max(R.L, 5), W: Math.max(R.W, 4), yaw: R.yaw, src: "footprint" }; }
    else { const [x, z] = p, h = hash(Math.round(x * 3), Math.round(z * 3)); b = { x, z, yaw: roadYaw(x, z), src: "map" };
      if (t === 0) { const f = h < 0.35 ? [12, 6.5] : h < 0.6 ? [9, 8] : h < 0.8 ? [8.5, 8.5] : [9, 7]; b.L = f[0]; b.W = f[1]; } else { const big = h < 0.42; b.L = big ? 18 + 8 * hash(Math.round(z), 3) : 5 + 4 * hash(Math.round(z), 4); b.W = big ? 11 + 3 * hash(Math.round(x), 5) : 4 + 2 * hash(Math.round(x), 6); } }
    if (near(b.x, b.z)) continue; const h = hash(Math.round(b.x), Math.round(b.z));
    if (t <= 1) Object.assign(b, { kind: "house", floors: b.L * b.W > 85 || h < 0.55 ? 2 : 1.5, roof: b.L > 1.6 * b.W ? "gable" : h < 0.45 ? "hip" : "gable", col: HOUSE_COL[Math.floor(h * 8)], rcol: ROOF_COL[Math.floor(hash(Math.round(b.z), 1) * 6)] });
    else { const big = b.L * b.W > 120; Object.assign(b, { kind: big ? "barn" : "shed", floors: big ? 1.5 : 1, roof: big && h < 0.6 ? "gambrel" : "gable", col: BARN_COL[Math.floor(h * 7)], rcol: big ? "#5a534c" : ROOF_COL[Math.floor(h * 6)] }); }
    BL.push(b); occupy(b, 1); }
  // town buildings inside the maps' built-up tint (today's footprints there): brick business blocks downtown, frame houses elsewhere
  const [cx, cz] = toXZ(38.8116, -89.9566), [kx, kz] = toXZ(38.81251, -89.95769);
  for (const p of G41_TOWN) { const R = minRect(p), ar = R.L * R.W, h = hash(Math.round(R.x), Math.round(R.z)), dt = Math.hypot(R.x - cx, R.z - cz) < 330; if (near(R.x, R.z)) continue;
    let b = { x: R.x, z: R.z, L: R.L, W: R.W, yaw: R.yaw, src: "town" };
    if (ar < 45) Object.assign(b, { kind: "shed", floors: 1, roof: "gable", col: HOUSE_COL[Math.floor(h * 8)], rcol: ROOF_COL[Math.floor(h * 6)] });
    else if (dt && ar > 90 && Math.hypot(R.x - kx, R.z - kz) > 30) { // a row of storefronts under one outline today: split into fronts of 6-10 m, each its own height and brick
      const n = Math.max(1, Math.round(R.L / (7 + 3 * h))), c = Math.cos(R.yaw), s2 = Math.sin(R.yaw);
      for (let k = 0; k < n; k++) { const u = -R.L / 2 + (k + 0.5) * R.L / n, hk = hash(Math.round(R.x) + k, Math.round(R.z) - k), p = { x: R.x + u * c, z: R.z - u * s2, L: R.L / n - 0.05, W: R.W, yaw: R.yaw, src: "town", kind: "shop", floors: hk < 0.2 ? 1 : hk < 0.75 ? 2 : 3, roof: "flat", col: BRICK_COL[Math.floor(hk * 6)], rcol: "#3e3a36" }; if (n === 1 && ar > 900) p.floors = 3; BL.push(p); occupy(p, 1); }
      continue; }
    else if (ar < 280) Object.assign(b, { kind: "house", floors: h < 0.6 ? 2 : 1.5, roof: h < 0.4 ? "hip" : "gable", col: HOUSE_COL[Math.floor(h * 8)], rcol: ROOF_COL[Math.floor(hash(Math.round(R.z), 2) * 6)] });
    else Object.assign(b, { kind: "brick", floors: 2, roof: "flat", col: BRICK_COL[Math.floor(h * 6)], rcol: "#3e3a36" });
    BL.push(b); occupy(b, 1); }
  // the courthouse (1913-15): white marble, four storeys
  { const [x, z] = toXZ(38.81251, -89.95769); let bi = -1, bd = 40; BL.forEach((b, i) => { const d = Math.hypot(b.x - x, b.z - z); if (b.src === "town" && d < bd) { bd = d; bi = i; } }); if (bi >= 0) Object.assign(BL[bi], { kind: "brick", floors: 4, col: "#e4e1d8", roof: "flat", marble: true }); }
  drawBuildings(); }
// one instanced mesh per part: walls (windows drawn by the shader from each wall's real size), roofs, chimneys, porch roofs
const UNIT = { box: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0) };
UNIT.gable = (() => { const g = new THREE.BufferGeometry(), v = [-0.5, 0, -0.5, 0.5, 0, -0.5, 0, 1, -0.5, -0.5, 0, 0.5, 0.5, 0, 0.5, 0, 1, 0.5]; const tri = [0, 2, 1, 3, 4, 5, 0, 3, 5, 0, 5, 2, 1, 2, 5, 1, 5, 4]; g.setAttribute("position", new THREE.Float32BufferAttribute(tri.flatMap(i => v.slice(i * 3, i * 3 + 3)), 3)); g.computeVertexNormals(); return g; })();
UNIT.salt = (() => { const g = new THREE.BufferGeometry(), v = [-0.5, 0, -0.5, 0.5, 0, -0.5, 0.18, 1, -0.5, -0.5, 0, 0.5, 0.5, 0, 0.5, 0.18, 1, 0.5]; const tri = [0, 2, 1, 3, 4, 5, 0, 3, 5, 0, 5, 2, 1, 2, 5, 1, 5, 4]; g.setAttribute("position", new THREE.Float32BufferAttribute(tri.flatMap(i => v.slice(i * 3, i * 3 + 3)), 3)); g.computeVertexNormals(); return g; })();
UNIT.gambrel = (() => { const pr = [[-0.5, 0], [-0.42, 0.55], [0, 1], [0.42, 0.55], [0.5, 0]], v = []; const P = (a, z) => [a[0], a[1], z];
  for (let i = 0; i < 4; i++) { const a = pr[i], b = pr[i + 1]; v.push(...P(a, -0.5), ...P(b, 0.5), ...P(b, -0.5), ...P(a, -0.5), ...P(a, 0.5), ...P(b, 0.5)); }
  for (const z of [-0.5, 0.5]) for (let i = 1; i < 4; i++) { const t = z < 0 ? [pr[0], pr[i + 1], pr[i]] : [pr[0], pr[i], pr[i + 1]]; for (const q of t) v.push(...P(q, z)); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g; })();
UNIT.hip = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).translate(0, 0.5, 0);
const wallMat = (win, planks, shop) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.85 }); m.customProgramCacheKey = () => "wall" + !!win + !!planks + !!shop; m.onBeforeCompile = sh => { sh.uniforms.night = NIGHT;
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vL; varying vec3 vN;").replace("#include <begin_vertex>", `#include <begin_vertex>
    vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vL = position * sc; vN = normal;`);
  sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float night; varying vec3 vL; varying vec3 vN;").replace("#include <color_fragment>", `#include <color_fragment>
    float along = abs(vN.x) > 0.5 ? vL.z : vL.x; float side = abs(vN.y) < 0.5 ? 1.0 : 0.0; float hgt = vL.y;
    ${planks ? "diffuseColor.rgb *= 0.86 + 0.14 * step(0.12, fract(along / 0.3)) * side;" : "diffuseColor.rgb *= 1.0 - 0.06 * side * step(0.9, fract(hgt / 0.22));"}
    ${win ? `float bay = fract(along / 2.9 + 0.5), fl = fract((hgt - 0.85) / ${planks ? "2.9" : "4.1"});
    float w = side * step(0.34, bay) * step(bay, 0.66) * step(0.08, fl) * step(fl, 0.52) * step(0.85, hgt);
    float frame = side * step(0.31, bay) * step(bay, 0.69) * step(0.04, fl) * step(fl, 0.56) * step(0.85, hgt) * (1.0 - w);
    vec3 glass = mix(vec3(0.22, 0.27, 0.3), vec3(0.42, 0.48, 0.52), smoothstep(0.1, 0.5, fl)) + vec3(0.9, 0.7, 0.35) * night * step(0.55, fract(sin(dot(floor(vec2(along / 2.9, hgt / 3.5)), vec2(12.9, 78.2))) * 437.5));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.92, 0.88), frame); diffuseColor.rgb = mix(diffuseColor.rgb, glass, w);` : ""}
    ${shop ? `float sb = fract(along / 3.4 + 0.5), shopw = side * step(0.08, sb) * step(sb, 0.92) * step(0.45, hgt) * step(hgt, 3.1), sign = side * step(3.25, hgt) * step(hgt, 3.85);
    vec3 sg = mix(vec3(0.16, 0.2, 0.22), vec3(0.4, 0.46, 0.5), smoothstep(0.4, 3.0, hgt)) + vec3(0.9, 0.75, 0.4) * night * 0.8;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.82, 0.7), sign * 0.7); diffuseColor.rgb = mix(diffuseColor.rgb, sg, shopw * step(hgt, 3.1));` : ""}`); }; return m; };
const BMAT = { house: wallMat(true, true), brick: wallMat(true, false), shop: wallMat(true, false, true), barn: wallMat(false, true), roof: new THREE.MeshStandardMaterial({ roughness: 0.9 }), plain: new THREE.MeshStandardMaterial({ roughness: 0.85 }) };
function inst(geo, mat, list, shadow = true) { const M = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
  list.forEach((it, i) => { q.setFromAxisAngle(V3(0, 1, 0), it.yaw); m4.compose(V3(it.x, it.y, it.z), q, V3(it.sx, it.sy, it.sz)); M.setMatrixAt(i, m4); M.setColorAt(i, col.set(it.col)); }); M.count = list.length; M.castShadow = shadow; M.receiveShadow = true; WORLD.add(M); return M; }
function drawBuildings() { const W = { house: [], brick: [], shop: [], barn: [] }, R = { gable: [], hip: [], gambrel: [], salt: [], flat: [] }, CH = [], BELL = [];
  for (const b of BL) { const c = Math.cos(b.yaw), s = Math.sin(b.yaw); let y = Infinity, yh = -Infinity; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) { const h = ground(b.x + u * b.L / 2 * c + v * b.W / 2 * s, b.z - u * b.L / 2 * s + v * b.W / 2 * c); y = Math.min(y, h); yh = Math.max(yh, h); }
    b.y = y; const fh = b.kind === "brick" || b.kind === "shop" ? 4.1 : b.kind === "barn" ? 4.4 : 2.9, H = b.floors * fh + (b.kind === "brick" || b.kind === "shop" ? 0.8 + 0.6 * hash(Math.round(b.x * 7), 3) : 0.5) + (yh - y); b.top = y + H;
    W[b.kind === "shed" ? "barn" : b.kind].push({ x: b.x, y: y - 0.3, z: b.z, sx: b.L, sy: H + 0.3, sz: b.W, yaw: b.yaw, col: b.col });
    const o = b.kind === "brick" || b.kind === "shop" ? 0 : 0.45, rh = b.roof === "gambrel" ? b.W * 0.55 : b.roof === "hip" ? b.W * 0.36 : b.roof === "salt" ? b.W * 0.55 : b.W * 0.42;
    if (b.roof === "flat") R.flat.push({ x: b.x, y: b.top, z: b.z, sx: b.L + 0.3, sy: 0.5, sz: b.W + 0.3, yaw: b.yaw, col: b.marble ? "#d8d4ca" : "#6a5a4e" });
    else if (b.roof === "hip") R.hip.push({ x: b.x, y: b.top, z: b.z, sx: b.L + 2 * o, sy: rh, sz: b.W + 2 * o, yaw: b.yaw, col: b.rcol });
    else R[b.roof].push({ x: b.x, y: b.top, z: b.z, sx: b.W + 2 * o, sy: rh, sz: b.L + 2 * o, yaw: b.yaw + Math.PI / 2, col: b.rcol });
    if (b.kind === "house" && hash(Math.round(b.x), 77) < 0.85) CH.push({ x: b.x + c * b.L * 0.22, y: b.top - 0.5, z: b.z - s * b.L * 0.22, sx: 0.6, sy: rh + 1.2, sz: 0.6, yaw: b.yaw, col: "#7a4a3a" });
    if (b.bell) BELL.push({ x: b.x + c * b.L * 0.4, y: b.top + rh * 0.6, z: b.z - s * b.L * 0.4, sx: 1.4, sy: 2.2, sz: 1.4, yaw: b.yaw, col: "#eeece6" }); }
  inst(UNIT.box, BMAT.house, W.house); inst(UNIT.box, BMAT.brick, W.brick); inst(UNIT.box, BMAT.shop, W.shop); inst(UNIT.box, BMAT.barn, W.barn);
  inst(UNIT.gable, BMAT.roof, R.gable); inst(UNIT.salt, BMAT.roof, R.salt); inst(UNIT.gambrel, BMAT.roof, R.gambrel); inst(UNIT.hip, BMAT.roof, R.hip); inst(UNIT.box, BMAT.plain, R.flat); inst(UNIT.box, BMAT.plain, CH.concat(BELL)); }
// the LeClaire water tower, 1931 (the "Tin Man"): a riveted steel tank on legs
function buildTower() { const [x, z] = toXZ(38.80424, -89.95128), y = land(x, z), g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x9a9c98, metalness: 0.5, roughness: 0.5 });
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, leg = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 30, 6), m); leg.position.set(Math.cos(a) * 4.2, 15, Math.sin(a) * 4.2); leg.rotation.set(Math.sin(a) * 0.06, 0, -Math.cos(a) * 0.06); g.add(leg); }
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 7, 20), m); tank.position.y = 33; g.add(tank); const cap = new THREE.Mesh(new THREE.ConeGeometry(5.8, 2.6, 20), m); cap.position.y = 37.8; g.add(cap); const bot = new THREE.Mesh(new THREE.SphereGeometry(5.5, 20, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), m); bot.position.y = 29.5; g.add(bot);
  const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 29, 8), m); riser.position.y = 14.5; g.add(riser); g.traverse(o => { o.castShadow = true; }); g.position.set(x, y, z); WORLD.add(g); }

// ---------- trees: the maps' woods (oak and hickory in the ravines); shade trees round farmhouses; elms along town streets; a few trees on the fence lines ----------
function treeGeo(kind) { const parts = [], add = (g, col) => { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([col.r, col.g, col.b], i * 3); g.setAttribute("color", new THREE.BufferAttribute(c, 3)); parts.push(g.index ? g.toNonIndexed() : g); };
  const trunk = new THREE.Color(0x5e5040), dark = new THREE.Color(0x2e4a26);
  const lump = (r, x, y, z, sy, seed, col) => { const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i), k = 0.72 + 0.5 * vn(vx * 2.1 + seed, vy * 2.1 + vz * 1.7 + seed * 3); p.setXYZ(i, vx * k * r + x, vy * k * r * sy + y, vz * k * r + z); } add(g, col); };
  const lc = s2 => new THREE.Color().setHSL(0.23 + 0.05 * hash(s2, 1), 0.36 + 0.15 * hash(s2, 2), 0.22 + 0.07 * hash(s2, 3));
  if (kind === 0) { add(new THREE.CylinderGeometry(0.3, 0.55, 9, 6).translate(0, 4.5, 0), trunk); for (let k = 0; k < (IS_HEADSET ? 3 : 6); k++) { const a = k * (IS_HEADSET ? 2.1 : 1.05) + 0.3, rr = k ? 3.4 : 0; lump(k ? 3.4 : 4.5, Math.cos(a) * rr, 11.5 + (k ? 1.5 * hash(k, 5) - 1 : 2), Math.sin(a) * rr, 0.8, k * 7 + 1, lc(k)); } }
  else if (kind === 1) { add(new THREE.CylinderGeometry(0.35, 0.6, 12, 6).translate(0, 6, 0), trunk); for (let k = 0; k < (IS_HEADSET ? 4 : 7); k++) { const a = k * (IS_HEADSET ? 2.1 : 0.9), rr = k ? 4.2 : 0; lump(k ? 3.2 : 3.6, Math.cos(a) * rr, 14 + (k ? 2.2 * hash(k, 3) : 3), Math.sin(a) * rr, 0.75, k * 11 + 3, lc(k + 10)); } }   // an elm: tall vase
  else if (kind === 2) { add(new THREE.CylinderGeometry(0.2, 0.3, 3, 6).translate(0, 1.5, 0), trunk); add(new THREE.ConeGeometry(2.0, 8, 8).translate(0, 6, 0), dark); }   // red cedar
  else { add(new THREE.CylinderGeometry(0.25, 0.4, 3.5, 6).translate(0, 1.75, 0), trunk); for (let k = 0; k < 4; k++) { const a = k * 1.57 + 0.4, rr = k ? 1.8 : 0; lump(k ? 2.3 : 2.8, Math.cos(a) * rr, 5.2 + (k ? 0.6 * hash(k, 9) : 0.8), Math.sin(a) * rr, 0.85, k * 13 + 5, new THREE.Color().setHSL(0.22 + 0.04 * hash(k, 4), 0.4, 0.27)); } }
  let n = 0; for (const p of parts) n += p.attributes.position.count; const pos = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0; for (const p of parts) { pos.set(p.attributes.position.array, o * 3); col.set(p.attributes.color.array, o * 3); o += p.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g; }
const TREEMAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true }), TMAX = IS_HEADSET ? 2600 : 9000;
const TREES = [0, 1, 2, 3].map(k => { const m = new THREE.InstancedMesh(treeGeo(k), TREEMAT, TMAX); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.count = 0; scene.add(m); return m; });
const YARD = [];   // [x, z, kind] trees round farmhouses and along town streets, fixed once
function plantYards() { for (const b of BL) { if (b.kind !== "house" || b.src === "town") continue; const n = 2 + Math.floor(hash(Math.round(b.x), 5) * 4);
    for (let k = 0; k < n; k++) { const a = hash(Math.round(b.x) + k, 9) * 6.283, d = 12 + 14 * hash(k, Math.round(b.z)), x = b.x + Math.cos(a) * d, z = b.z + Math.sin(a) * d; if (!isOcc(x, z) && !roadNear(x, z, 2.5)) YARD.push([x, z, hash(k, 3) < 0.2 ? 2 : 0]); } }
  for (const R of ROADS) { if (R.cls !== "street") continue; const P = resample(R.L, 14); for (let i = 1; i < P.length - 1; i++) { const dx = P[i + 1][0] - P[i - 1][0], dz = P[i + 1][1] - P[i - 1][1], L = Math.hypot(dx, dz) || 1; for (const s of [-1, 1]) { const x = P[i][0] - dz / L * s * 7.5, z = P[i][1] + dx / L * s * 7.5; if (hash(i, s + 4) < 0.7 && !isOcc(x, z) && !roadNear(x, z, 1)) YARD.push([x, z, 1]); } } } }
let treeC = [1e12, 1e12];
function fillTrees() { treeC = [FOC.x, FOC.z]; const S = 6.5, cnt = [0, 0, 0, 0], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(), ci = Math.floor(FOC.x / S), cj = Math.floor(FOC.z / S), R = Math.ceil(TREE_R / S);
  const put = (k, x, z, s, i, j) => { if (cnt[k] >= TMAX) return; q.setFromAxisAngle(V3(0, 1, 0), hash(i, j + 5) * 6.28); m4.compose(V3(x, land(x, z) - 0.3, z), q, V3(s, s * (0.85 + 0.3 * hash(j, i)), s)); TREES[k].setMatrixAt(cnt[k], m4); const v = hash(i + 3, j + 9); col.setRGB(0.8 + 0.4 * v, 0.85 + 0.3 * hash(i, j + 1), 0.75 + 0.3 * v); TREES[k].setColorAt(cnt[k], col); cnt[k]++; };
  for (let i = ci - R; i <= ci + R; i++) for (let j = cj - R; j <= cj + R; j++) { const x = (i + hash(i, j)) * S, z = (j + hash(j, i)) * S; if ((x - FOC.x) ** 2 + (z - FOC.z) ** 2 > TREE_R * TREE_R) continue; const cv = coverAt(x, z), r = hash(i * 3 + 7, j * 5 + 1);
    let p = cv === CV.WOODS ? 0.78 : 0; if (cv === CV.FIELD) { const fx = ((x - QX) % QQ + QQ) % QQ, fz = ((z - QZ) % QQ + QQ) % QQ; if (Math.min(fx, QQ - fx, fz, QQ - fz) < 4) p = hash(Math.floor((x - QX) / QQ), Math.floor((z - QZ) / QQ) + 50) < 0.3 ? 0.4 : 0.05; }
    if (r > p || isOcc(x, z) || roadNear(x, z, 3)) continue; const sp = hash(i + 11, j + 13), k = sp < 0.62 ? 0 : sp < 0.8 ? 3 : sp < 0.9 ? 1 : 2; put(k, x, z, cv === CV.WOODS ? 0.85 + 0.4 * hash(i, j + 77) : 0.6 + 0.4 * hash(i, j + 77), i, j); }
  for (const [x, z, k] of YARD) if ((x - FOC.x) ** 2 + (z - FOC.z) ** 2 < TREE_R * TREE_R) put(k, x, z, k === 1 ? 0.9 : 0.75 + 0.3 * hash(Math.round(x), 1), Math.round(x), Math.round(z));
  TREES.forEach((M, k) => { M.count = cnt[k]; M.instanceMatrix.needsUpdate = true; if (M.instanceColor) M.instanceColor.needsUpdate = true; }); }

// ---------- corn standing in September, 2-2.5 m tall: blocks of field near you (the rest of the field is coloured on the ground) ----------
const CORNMAT = new THREE.MeshStandardMaterial({ color: 0x8e8c48, roughness: 0.9 });
CORNMAT.onBeforeCompile = sh => { sh.uniforms.nTex = { value: noiseT };
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW; varying vec3 vNo;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvNo = normal;").replace("#include <fog_vertex>", "#include <fog_vertex>\nvW = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;");
  sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D nTex; varying vec3 vW; varying vec3 vNo;").replace("#include <color_fragment>", `#include <color_fragment>
    float top = step(0.5, vNo.y); float a = abs(vNo.x) > 0.5 ? vW.z : vW.x; vec4 n = texture2D(nTex, vec2(a * 0.37, vW.y * 0.11)); vec4 m = texture2D(nTex, vW.xz * 0.21);
    float stalk = smoothstep(0.35, 0.5, fract(a / 0.76 + n.b * 0.3)) * (1.0 - smoothstep(0.5, 0.65, fract(a / 0.76 + n.b * 0.3)));
    vec4 lf = texture2D(nTex, vec2(a * 1.9, vW.y * 1.3)), lf2 = texture2D(nTex, vec2(a * 4.3 + 0.37, vW.y * 3.1));
    float leaf = smoothstep(0.42, 0.62, lf.r * 0.7 + lf2.g * 0.6);
    vec3 side = mix(vec3(0.2, 0.24, 0.1), mix(vec3(0.46, 0.5, 0.22), vec3(0.7, 0.64, 0.36), n.r), leaf) * (0.8 + 0.3 * stalk);
    vec3 tp = mix(vec3(0.5, 0.52, 0.24), vec3(0.78, 0.7, 0.42), m.r * m.g + 0.3 * m.a);
    diffuseColor.rgb = mix(side, tp, top);`); };
const CMAX = IS_HEADSET ? 1500 : 4000, CORN = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), CORNMAT, CMAX); CORN.frustumCulled = false; CORN.count = 0; CORN.castShadow = true; CORN.receiveShadow = true; scene.add(CORN);
let cornC = [1e12, 1e12]; const CORN_R = IS_HEADSET ? 110 : 170;
function fillCorn() { cornC = [FOC.x, FOC.z]; const S = 5, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); let n = 0; const ci = Math.floor(FOC.x / S), cj = Math.floor(FOC.z / S), R = Math.ceil(CORN_R / S);
  for (let i = ci - R; i <= ci + R && n < CMAX; i++) for (let j = cj - R; j <= cj + R && n < CMAX; j++) { const x = (i + 0.5) * S, z = (j + 0.5) * S; if ((x - FOC.x) ** 2 + (z - FOC.z) ** 2 > CORN_R * CORN_R) continue;
    if (coverAt(x, z) !== CV.FIELD || cropAt(x, z) !== 0 || isOcc(x, z) || roadNear(x, z, 4.5)) continue; const fx = ((x - QX) % QQ + QQ) % QQ, fz = ((z - QZ) % QQ + QQ) % QQ; if (Math.min(fx, QQ - fx, fz, QQ - fz) < 3) continue;
    let lo = Infinity, sum = 0; for (const [a, b] of [[-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5]]) { const h = ground(x + a, z + b); lo = Math.min(lo, h); sum += h; }
    const top = sum / 4 + 2.25 + 0.12 * (vn(x / 9, z / 9) - 0.5); m4.compose(V3(x, lo - 0.3, z), q, V3(S, top - lo + 0.3, S)); CORN.setMatrixAt(n++, m4); }
  CORN.count = n; CORN.instanceMatrix.needsUpdate = true; }

// ---------- along the roads: telephone poles on the highways and railways, wire fences round the fields; signs; railway crossings ----------
const POLEM = new THREE.MeshStandardMaterial({ color: 0x5a4a3a, roughness: 0.9 }), WIREM = new THREE.LineBasicMaterial({ color: 0x2a2826, transparent: true, opacity: 0.7 });
function buildPoles() { const poles = [], arms = [], wires = [], put = (x, z, ux, uz, h, arm) => { const y = ground(x, z); poles.push({ x, y: y - 0.3, z, sx: 1, sy: h + 0.3, sz: 1, yaw: 0, col: "#5a4a3a" }); arms.push({ x, y: y + h - 0.5, z, sx: arm, sy: 0.12, sz: 0.12, yaw: -Math.atan2(-ux, uz), col: "#5a4a3a" }); return [x, y + h - 0.35, z]; };
  const along = (L, off, every, h, arm) => { const P = resample(L, 2), c = cumOf(P); let next = every * hash(Math.round(P[0][0]), Math.round(P[0][1])), prev = null;
    for (let i = 1; i < P.length; i++) { if (c[i] < next) continue; next += every; const dx = P[i][0] - P[i - 1][0], dz = P[i][1] - P[i - 1][1], l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, x = P[i][0] - uz * off, z = P[i][1] + ux * off;
      if (isOcc(x, z) || coverAt(x, z) === CV.WATER) { prev = null; continue; } const top = put(x, z, ux, uz, h, arm); if (prev && Math.hypot(top[0] - prev[0], top[2] - prev[2]) < every * 1.6) for (const o of [-0.8, 0, 0.8]) { const sx = -uz * o, sz = ux * o; wires.push(prev[0] + sx, prev[1], prev[2] + sz, top[0] + sx, top[1], top[2] + sz); } prev = top; } };
  for (const R of ROADS) if (R.cls === "hwy") along(R.L, RCLS.hwy.w / 2 + RCLS.hwy.sh + 3.2, 46, 8.5, 2.2);
  for (const R of RAILS) along(R.L, R.co === "IT" ? 2.6 : 9, R.co === "IT" ? 36 : 52, R.co === "IT" ? 7.5 : 8, R.co === "IT" ? 2.8 : 1.8);
  inst(new THREE.CylinderGeometry(0.12, 0.16, 1, 6).translate(0, 0.5, 0), POLEM, poles); inst(new THREE.BoxGeometry(1, 1, 1), POLEM, arms, false);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(wires, 3)); WORLD.add(new THREE.LineSegments(g, WIREM));
  // the interurban's trolley wire, over the track
  const tw = []; for (const R of RAILS) if (R.co === "IT") { const P = resample(R.L, 20); for (let i = 1; i < P.length; i++) tw.push(P[i - 1][0], ground(P[i - 1][0], P[i - 1][1]) + 5.6, P[i - 1][1], P[i][0], ground(P[i][0], P[i][1]) + 5.6, P[i][1]); }
  const g2 = new THREE.BufferGeometry(); g2.setAttribute("position", new THREE.Float32BufferAttribute(tw, 3)); WORLD.add(new THREE.LineSegments(g2, WIREM)); }
// fence posts and wire along the roads near you (barbed or woven wire on wooden posts, the usual Illinois farm fence)
const FMAX = IS_HEADSET ? 1200 : 3000, FENCE = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.08, 1.4, 5).translate(0, 0.6, 0), POLEM, FMAX); FENCE.frustumCulled = false; FENCE.count = 0; scene.add(FENCE);
const FWIRE = new THREE.LineSegments(new THREE.BufferGeometry(), WIREM); FWIRE.frustumCulled = false; scene.add(FWIRE);
let fenceC = [1e12, 1e12];
function fillFences() { fenceC = [FOC.x, FOC.z]; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), wires = []; let n = 0; const R2 = (IS_HEADSET ? 150 : 230) ** 2;
  for (const R of ROADS) { if (R.cls === "street") continue; const off = RCLS[R.cls].w / 2 + RCLS[R.cls].sh + 2.2, P = resample(R.L, 5);
    for (const s of [-1, 1]) { let prev = null; for (let i = 1; i < P.length && n < FMAX; i++) { const [x0, z0] = P[i]; if ((x0 - FOC.x) ** 2 + (z0 - FOC.z) ** 2 > R2) { prev = null; continue; } const dx = P[i][0] - P[i - 1][0], dz = P[i][1] - P[i - 1][1], l = Math.hypot(dx, dz) || 1, x = x0 - dz / l * s * off, z = z0 + dx / l * s * off;
        const cv = coverAt(x, z); if (cv !== CV.FIELD || isOcc(x, z) || roadNear(x, z, 0.5)?.d < 0.5) { prev = null; continue; } const y = ground(x, z); m4.compose(V3(x, y, z), q, V3(1, 0.9 + 0.2 * hash(i, s + 9), 1)); FENCE.setMatrixAt(n++, m4);
        if (prev) for (const h of [0.55, 0.95, 1.3]) wires.push(prev[0], prev[1] + h, prev[2], x, y + h, z); prev = [x, y, z]; } } }
  FENCE.count = n; FENCE.instanceMatrix.needsUpdate = true; FWIRE.geometry.dispose(); FWIRE.geometry = new THREE.BufferGeometry(); FWIRE.geometry.setAttribute("position", new THREE.Float32BufferAttribute(wires, 3)); }

// ---------- the routes of 1941, found through the highway network between known points ----------
const HG = { nodes: [], edges: [] };
function buildGraph() { const key = (x, z) => { for (let i = 0; i < HG.nodes.length; i++) { const n = HG.nodes[i]; if (Math.hypot(n.x - x, n.z - z) < 14) return i; } HG.nodes.push({ x, z, e: [] }); return HG.nodes.length - 1; };
  // split each highway line where another one meets it, so routes can turn at junctions
  const lines = ROADS.filter(R => R.cls === "hwy").map(R => resample(R.L, 6)), cuts = lines.map(() => new Set());
  lines.forEach((L, a) => { for (const end of [L[0], L[L.length - 1]]) lines.forEach((M, b) => { if (a === b) return; let bi = -1, bd = 14; M.forEach((p, i) => { const d = Math.hypot(p[0] - end[0], p[1] - end[1]); if (d < bd) { bd = d; bi = i; } }); if (bi > 0 && bi < M.length - 1) cuts[b].add(bi); }); });
  lines.forEach((L, a) => { const cs = [0, ...[...cuts[a]].sort((p, q) => p - q), L.length - 1]; for (let k = 1; k < cs.length; k++) { const P = L.slice(cs[k - 1], cs[k] + 1); if (P.length < 2) continue; const n0 = key(...P[0]), n1 = key(...P[P.length - 1]); if (n0 === n1 && P.length < 6) continue;
      const e = { P, c: cumOf(P), n0, n1, route: "" }; e.len = e.c[e.c.length - 1]; HG.edges.push(e); HG.nodes[n0].e.push(HG.edges.length - 1); HG.nodes[n1].e.push(HG.edges.length - 1); } }); }
function nearestNode(x, z) { let bi = 0, bd = 1e12; HG.nodes.forEach((n, i) => { const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; bi = i; } }); return bi; }
function pathEdges(a, b) { const dist = new Map([[a, 0]]), prev = new Map(), open = new Set([a]);
  while (open.size) { let u = null, du = Infinity; for (const n of open) if (dist.get(n) < du) { du = dist.get(n); u = n; } open.delete(u); if (u === b) break;
    for (const ei of HG.nodes[u].e) { const e = HG.edges[ei], v = e.n0 === u ? e.n1 : e.n0, d = du + e.len; if (d < (dist.get(v) ?? Infinity)) { dist.set(v, d); prev.set(v, [u, ei]); open.add(v); } } }
  const out = []; let n = b; while (prev.has(n)) { const [u, ei] = prev.get(n); out.push(ei); n = u; } return out.reverse(); }
const ROUTES = [
  { id: "66", name: "US 66", sign: "US66", via: [[38.7613, -90.0084], [38.7869, -89.9822], [38.8112, -89.9563], [38.8157, -89.9370]], busy: 1 },
  { id: "66w", name: "US 66 and Bypass 40, to Mitchell and the Chain of Rocks Bridge", sign: "US66", via: [[38.7613, -90.0084], [38.7606, -90.0390]], busy: 0.8 },
  { id: "157", name: "Route 157 and US Bypass 40", sign: "IL157", via: [[38.7613, -90.0084], [38.7422, -90.0018]], busy: 0.45 },
  { id: "byp40", name: "US Bypass 40", sign: "BYP40", via: [[38.7422, -90.0018], [38.7381, -89.9565], [38.7372, -89.9360]], busy: 0.3 },
  { id: "159", name: "Route 159", sign: "IL159", via: [[38.7300, -89.9560], [38.7600, -89.9558], [38.7905, -89.9549]], busy: 0.35 },
  { id: "gcr", name: "the Glen Carbon road (a state-aid road)", sign: "", via: [[38.7422, -90.0018], [38.7480, -89.9830], [38.7660, -89.9700]], busy: 0.15 }];
function assignRoutes() { for (const R of ROUTES) { R.edges = []; for (let k = 1; k < R.via.length; k++) { const a = nearestNode(...toXZ(...R.via[k - 1])), b = nearestNode(...toXZ(...R.via[k])); for (const ei of pathEdges(a, b)) { if (!HG.edges[ei].route) HG.edges[ei].route = R.id; R.edges.push(ei); } } } }
const routeOf = id => ROUTES.find(R => R.id === id);

// ---------- the car: a 1940 Ford V8 (model: "1940_ford_v8" by Saurav Maity, CC BY 4.0), driven by a simple model of its engine, gearbox, brakes and tyres ----------
// Ford's figures for 1940: the 221 cubic-inch flathead V8, 85 hp at 3,800 rpm and 155 lb-ft at 2,200; three-speed gearbox (2.82, 1.60, 1.00),
// 3.54 axle; 112-inch wheelbase; 6.00-16 tyres; hydraulic brakes (new on Fords in 1939); about 3,000 lb with a driver.
const SPEC = { mass: 1360, wb: 2.845, track: 1.45, gears: [-3.62, 0, 2.82, 1.6, 1.0], final: 3.54, rw: 0.362, idle: 560, red: 4100, len: 4.85 };
const CAR = { x: 0, z: 0, yaw: 0, v: 0, steer: 0, gear: 2, rpm: 560, thr: 0, brk: 0, y: 0, pitch: 0, roll: 0, vy: 0, auto: true, fast: false, shiftT: 0, surf: "hwy", odo: 0, slip: 0, bump: 0 };
const carG = new THREE.Group(); scene.add(carG); const carBody = new THREE.Group(); carG.add(carBody);
// headlights, on after sunset
const HEAD = new THREE.SpotLight(0xfff0d0, 0, 120, 0.42, 0.5, 1.2); HEAD.position.set(0, 0.85, -2.3); HEAD.target.position.set(0, 0, -30); carBody.add(HEAD, HEAD.target);
const SEAT = V3(-0.33, 1.37, 0.36);   // the driver's eyes, in the car's frame (x right, y up, z back), placed against the model's steering wheel
let CARMODEL = null, CARMATS = [];
function torque(rpm) { if (rpm > 4400) return 0; return Math.max(95, 210 * (1 - ((rpm - 2200) / 2700) ** 2)); }
function surfaceAt(x, z) { const r = roadNear(x, z, 0.3); if (r && r.d < 0) return r.cls === "rail" ? "rail" : r.cls; const cv = coverAt(x, z); return cv === CV.WOODS ? "woods" : cv === CV.WATER ? "water" : cv === CV.TOWN ? "yard" : "field"; }
const SURF = { hwy: { crr: 0.014, mu: 0.85 }, street: { crr: 0.018, mu: 0.8 }, road: { crr: 0.028, mu: 0.62 }, rail: { crr: 0.05, mu: 0.5 }, field: { crr: 0.09, mu: 0.5 }, yard: { crr: 0.06, mu: 0.55 }, woods: { crr: 0.35, mu: 0.4 }, water: { crr: 0.6, mu: 0.3 } };
function carPoint(u, v) { const c = Math.cos(CAR.yaw), s = Math.sin(CAR.yaw); return [CAR.x + u * c + v * s, CAR.z - u * s + v * c]; }   // u right, v back
function stepCar(dt, inp) { const C = CAR, S = SPEC, g = 9.81, surf = SURF[C.surf = surfaceAt(C.x, C.z)] || SURF.field, fast = C.fast ? 4 : 1;
  // the gearbox: an automatic shifter for you (period cars had none; M for your own shifting), reverse from a standstill with the brake held
  C.thr = inp.thr; C.brk = inp.brk; if (C.shiftT > 0) C.shiftT -= dt;
  if (C.v < 0.3 && inp.brk > 0.5 && inp.thr < 0.05 && C.gear > 0) { C.revT = (C.revT || 0) + dt; if (C.revT > 0.6) { C.gear = 0; C.revT = 0; sfx("shift"); } } else if (C.gear > 0) C.revT = 0;
  if (C.gear === 0) { if (inp.thr > 0.05 && C.v > -0.3) { C.gear = 2; sfx("shift"); } else { const t = C.thr; C.thr = C.brk; C.brk = t; } }
  if (C.auto && C.gear >= 2 && C.shiftT <= 0) { if (C.rpm > 1900 + 1300 * C.thr && C.gear < 4 && C.thr > 0.05) { C.gear++; C.shiftT = 0.7; sfx("shift"); } else if (C.rpm < 850 + 600 * C.thr && C.gear > 2) { C.gear--; C.shiftT = 0.5; } }
  const ratio = S.gears[C.gear] * S.final, wheelRpm = Math.abs(C.v) / S.rw * 60 / (2 * Math.PI), coupled = Math.abs(ratio) * wheelRpm;
  const freeRpm = S.idle + C.thr * 2600; let drive = 0;
  if (ratio === 0 || C.shiftT > 0.25) C.rpm = lerpN(C.rpm, freeRpm, 1 - Math.exp(-dt * 4));
  else { const slipping = coupled < 1150 && C.thr > 0.02; C.rpm = slipping ? lerpN(C.rpm, Math.max(coupled, 1150 + C.thr * 600), 1 - Math.exp(-dt * 6)) : Math.max(coupled, S.idle * (C.thr > 0.02 ? 1 : 0.95));
    drive = torque(C.rpm) * C.thr * fast * ratio * 0.86 / S.rw; if (C.rpm > S.red && !C.fast) drive *= 0.2; }
  C.rpm = clampN(C.rpm, 300, 4600);
  // forces along the car: drive, brakes, rolling, air, the slope
  const sgn = Math.sign(C.v), pitchF = C.pitch, Fmax = surf.mu * S.mass * g;
  let F = clampN(drive, -Fmax, Fmax) - sgn * S.crr0(surf) * S.mass * g - 0.5 * 1.2 * (C.fast ? 0.6 : 1.26) * C.v * Math.abs(C.v) - S.mass * g * Math.sin(pitchF);
  const brakeF = C.brk * 0.9 * Fmax + (inp.hand ? 0.5 * Fmax : 0); let v1 = C.v + F / S.mass * dt;
  if (brakeF > 0) { const dv = brakeF / S.mass * dt; v1 = Math.abs(v1) <= dv ? 0 : v1 - Math.sign(v1) * dv; }
  if (C.gear !== 0 && v1 < 0 && C.thr > 0 && C.v >= 0) v1 = 0;
  C.v = v1;
  // steering: the front wheels' angle; at speed the tyres' grip limits how hard the car can turn
  const vmag = Math.abs(C.v), maxSteer = Math.min(0.62, Math.atan(S.wb * surf.mu * g * 0.95 / Math.max(vmag * vmag, 1)));
  const target = inp.steer * (inp.analog ? 0.62 : maxSteer); C.steer += clampN(target - C.steer, -2.2 * dt, 2.2 * dt);
  let yawRate = C.v * Math.tan(C.steer) / S.wb; const latA = Math.abs(yawRate * C.v), latMax = surf.mu * g; C.slip = Math.max(0, latA - latMax) / latMax; if (latA > latMax) yawRate *= latMax / latA;
  C.yaw += yawRate * dt;
  const fx = -Math.sin(C.yaw), fz = -Math.cos(C.yaw); C.x += fx * C.v * dt; C.z += fz * C.v * dt; C.odo += vmag * dt;
  collideCar();
  // the body on its springs: height, pitch and roll from the ground under the four wheels, smoothed
  const hw = S.track / 2, hl = S.wb / 2, Y = (u, v) => { const [x, z] = carPoint(u, v); return ground(x, z); };
  const fl = Y(-hw, -hl), fr = Y(hw, -hl), rl = Y(-hw, hl), rr = Y(hw, hl), ym = (fl + fr + rl + rr) / 4;
  const rough = C.surf === "road" ? 0.02 : C.surf === "field" || C.surf === "yard" ? 0.05 : C.surf === "woods" ? 0.08 : 0.004; C.bump = rough * (vn(C.odo * 1.3, 3.7) - 0.5) * Math.min(1, vmag / 6);
  const tp = Math.atan2((fl + fr) / 2 - (rl + rr) / 2, S.wb), tr = Math.atan2((fl + rl) / 2 - (fr + rr) / 2, S.track);
  const k = 1 - Math.exp(-dt * 6); C.y = C.y ? lerpN(C.y, ym, k) : ym; C.pitch = lerpN(C.pitch, tp + clampN(F / S.mass, -6, 6) * 0.004, k); C.roll = lerpN(C.roll, tr + clampN(yawRate * C.v, -8, 8) * 0.006, k);
  carG.position.set(C.x, C.y + C.bump, C.z); carG.rotation.set(0, C.yaw, 0); carBody.rotation.set(C.pitch * 0.5, 0, -C.roll * 0.5, "YXZ"); }
SPEC.crr0 = surf => surf.crr;
// the car against buildings, traffic and the poles nobody drives into: pushed out, slowed
const BGRID = new Map(), bgk = (x, z) => Math.floor(x / 30) * 100000 + Math.floor(z / 30);
function indexBuildings() { for (const b of BL) { const r = Math.hypot(b.L, b.W) / 2 + 3; for (let x = b.x - r; x <= b.x + r; x += 15) for (let z = b.z - r; z <= b.z + r; z += 15) { const k = bgk(x, z); if (!BGRID.has(k)) BGRID.set(k, new Set()); BGRID.get(k).add(b); } } }
function collideCar() { const C = CAR; for (const [u, v] of [[0, -1.7], [0, 0], [0, 1.7]]) { const [px, pz] = carPoint(u, v), set = BGRID.get(bgk(px, pz)); if (!set) continue;
    for (const b of set) { const c = Math.cos(b.yaw), s = Math.sin(b.yaw), dx = px - b.x, dz = pz - b.z, lu = dx * c - dz * s, lv = dx * s + dz * c, r = 0.95, ou = b.L / 2 + r - Math.abs(lu), ov = b.W / 2 + r - Math.abs(lv);
      if (ou > 0 && ov > 0) { if (ou < ov) { const m = Math.sign(lu) * ou; C.x += m * c; C.z -= m * s; } else { const m = Math.sign(lv) * ov; C.x += m * s; C.z += m * c; } C.v *= 0.3; } } }
  for (const T of TRAFFIC) { if (!T.on) continue; const dx = C.x - T.x, dz = C.z - T.z, d = Math.hypot(dx, dz); if (d < 2.6 && d > 0.01) { C.x += dx / d * (2.6 - d); C.z += dz / d * (2.6 - d); C.v *= 0.5; } } }

// ---------- other traffic: about 3,400 vehicles a day on US 66 near Edwardsville and 600 on Bypass 40 (the 1937 state traffic map) ----------
// Cars are the same 1940 Ford in the period's common colours (in truth, Fords, Chevrolets, Plymouths and older cars of every make); trucks are
// a typical stake-bed farm truck of the 1930s.
const TRAFFIC = [], NTRAF = IS_HEADSET ? 6 : 14, CARCOLS = ["#141414", "#1c1c1e", "#1a2a44", "#3a1a1a", "#2c3a2a", "#4a4a48", "#5a4a38", "#202836", "#0e0e10", "#6a5a3a"];
let TCAR = null, TTRUCK = null;
function truckGeo() { const parts = [], add = (g, c, x, y, z) => { g.translate(x, y, z); const n = g.attributes.position.count, col = new Float32Array(n * 3), cc = new THREE.Color(c); for (let i = 0; i < n; i++) col.set([cc.r, cc.g, cc.b], i * 3); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); parts.push(g.index ? g.toNonIndexed() : g); };
  add(new THREE.BoxGeometry(1.7, 1.3, 1.5), "#ffffff", 0, 1.55, -0.6); add(new THREE.BoxGeometry(1.2, 0.85, 1.5), "#ffffff", 0, 1.25, -2.0); add(new THREE.BoxGeometry(1.6, 0.5, 0.1), "#20262c", 0, 1.9, -1.36);
  add(new THREE.BoxGeometry(2.0, 0.12, 3.0), "#6a5238", 0, 1.0, 1.55); for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.08, 0.7, 3.0), "#6a5238", s * 0.98, 1.4, 1.55); add(new THREE.BoxGeometry(2.0, 0.7, 0.08), "#6a5238", 0, 1.4, 3.02);
  for (const [x, z] of [[-0.82, -1.9], [0.82, -1.9], [-0.85, 1.7], [0.85, 1.7]]) add(new THREE.CylinderGeometry(0.42, 0.42, 0.25, 12).rotateZ(Math.PI / 2), "#1a1a1a", x, 0.42, z);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.35, 0.3, 1.2), "#ffffff", s * 0.85, 0.78, -1.9);
  let n = 0; for (const p of parts) n += p.attributes.position.count; const pos = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0; for (const p of parts) { pos.set(p.attributes.position.array, o * 3); col.set(p.attributes.color.array, o * 3); o += p.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g; }
function buildTraffic() { TTRUCK = new THREE.InstancedMesh(truckGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), NTRAF); TTRUCK.count = NTRAF; TTRUCK.frustumCulled = false; TTRUCK.castShadow = true; scene.add(TTRUCK);
  if (CARMODEL) { TCAR = []; for (const { geo, mat, body } of CARMODEL.parts) { const M = new THREE.InstancedMesh(geo, body ? new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.4, roughness: 0.35 }) : mat, NTRAF); M.count = NTRAF; M.frustumCulled = false; M.castShadow = body; M.userData.body = body; scene.add(M); TCAR.push(M); } }
  const W = ROUTES.flatMap(R => R.edges.map(ei => [ei, R.busy])); let tot = W.reduce((a, b) => a + b[1] * HG.edges[b[0]].len, 0);
  for (let i = 0; i < NTRAF; i++) { const T = { i, on: false, truck: hash(i, 3) < 0.22, col: CARCOLS[i % CARCOLS.length], x: 0, z: 0, yaw: 0, v: 0, vt: 15 + 5 * hash(i, 4), e: 0, s: 0, dir: 1 }; TRAFFIC.push(T); }
  TRAFFIC.W = W; TRAFFIC.tot = tot; for (const T of TRAFFIC) spawnTraffic(T, true); }
function spawnTraffic(T, anywhere) { for (let tries = 0; tries < 40; tries++) { let r = hash(T.i * 31 + tries, Math.floor(performance.now() / 997)) * TRAFFIC.tot, ei = TRAFFIC.W[0][0]; for (const [e, b] of TRAFFIC.W) { r -= b * HG.edges[e].len; if (r < 0) { ei = e; break; } }
    const e = HG.edges[ei], s = hash(T.i, tries + 7) * e.len, p = along(e, s), d = Math.hypot(p[0] - CAR.x, p[1] - CAR.z); if (!anywhere && (d < 500 || d > 1600)) continue; if (anywhere && d < 60) continue;
    Object.assign(T, { on: true, e: ei, s, dir: hash(T.i, tries) < 0.5 ? 1 : -1, v: T.vt }); return; } T.on = false; }
function along(e, s) { const c = e.c, P = e.P; s = clampN(s, 0, e.len); let lo = 0, hi = c.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c[m] <= s) lo = m; else hi = m; } const t = (s - c[lo]) / Math.max(1e-6, c[hi] - c[lo]); return [P[lo][0] + (P[hi][0] - P[lo][0]) * t, P[lo][1] + (P[hi][1] - P[lo][1]) * t, P[hi][0] - P[lo][0], P[hi][1] - P[lo][1]]; }
function nextEdge(T) { const e = HG.edges[T.e], node = T.dir > 0 ? e.n1 : e.n0, opts = HG.nodes[node].e.filter(k => k !== T.e); if (!opts.length) { T.dir = -T.dir; return; }
  const [, , dx, dz] = along(e, T.dir > 0 ? e.len : 0), hd = Math.atan2(dz * T.dir, dx * T.dir); let best = opts[0], bw = -1;
  for (const k of opts) { const f = HG.edges[k], fwd = f.n0 === node, [, , ex, ez] = along(f, fwd ? 0 : f.len), h2 = Math.atan2(fwd ? ez : -ez, fwd ? ex : -ex), turn = Math.abs(Math.atan2(Math.sin(h2 - hd), Math.cos(h2 - hd))), w = (Math.cos(turn) + 1.2) * (f.route ? (routeOf(f.route)?.busy || 0.2) + 0.3 : 0.2) * (0.6 + 0.8 * hash(T.i + k, Math.floor(T.s)));
    if (w > bw) { bw = w; best = k; } } const f = HG.edges[best]; T.e = best; T.dir = f.n0 === node ? 1 : -1; T.s = T.dir > 0 ? 0 : f.len; }
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s1 = V3(1, 1, 1), _col = new THREE.Color(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
function updateTraffic(dt) { for (const T of TRAFFIC) { if (!T.on) { if (Math.random() < dt * 0.3) spawnTraffic(T, false); continue; }
    // keep a gap to whatever is ahead in the same lane: another car, or you
    let gap = 1e9; const fx = -Math.sin(T.yaw), fz = -Math.cos(T.yaw);
    for (const O of TRAFFIC) { if (O === T || !O.on) continue; const dx = O.x - T.x, dz = O.z - T.z, ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx); if (ahead > 0 && side < 2.2 && Math.cos(O.yaw - T.yaw) > 0.5) gap = Math.min(gap, ahead); }
    for (const O of MODE === "walk" ? [CAR, ME] : [CAR]) { const dx = O.x - T.x, dz = O.z - T.z, ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx); if (ahead > 0 && side < 2.0) gap = Math.min(gap, ahead); }
    const want = gap < 9 ? 0 : gap < 40 ? T.vt * (gap - 9) / 31 : T.vt; T.v += clampN(want - T.v, -6 * dt, 2 * dt); T.s += T.v * T.dir * dt;
    const e = HG.edges[T.e]; if (T.s > e.len || T.s < 0) nextEdge(T);
    const f = HG.edges[T.e], [x, z, dx, dz] = along(f, T.s), L = Math.hypot(dx, dz) || 1, ux = dx / L * T.dir, uz = dz / L * T.dir; T.x = x - uz * 1.45; T.z = z + ux * 1.45; T.yaw = Math.atan2(-ux, -uz);
    if (Math.hypot(T.x - CAR.x, T.z - CAR.z) > 1900) T.on = false; }
  let nt = 0, nc = 0;
  for (const T of TRAFFIC) { if (!T.on || Math.hypot(T.x - CAR.x, T.z - CAR.z) > (IS_HEADSET ? 700 : 1500)) continue; const y = ground(T.x, T.z); _q.setFromAxisAngle(V3(0, 1, 0), T.yaw); _m4.compose(V3(T.x, y, T.z), _q, _s1);
    if (T.truck) { TTRUCK.setMatrixAt(nt, _m4); TTRUCK.setColorAt(nt++, _col.set(["#2e4a2a", "#3a3a3a", "#5a2a22", "#2a3448"][T.i % 4])); }
    else if (TCAR) { for (const M of TCAR) { M.setMatrixAt(nc, _m4); if (M.userData.body) M.setColorAt(nc, _col.set(T.col)); } nc++; } }
  TTRUCK.count = nt; if (TCAR) for (const M of TCAR) M.count = nc;
  TTRUCK.instanceMatrix.needsUpdate = true; if (TTRUCK.instanceColor) TTRUCK.instanceColor.needsUpdate = true; if (TCAR) for (const M of TCAR) { M.instanceMatrix.needsUpdate = true; if (M.instanceColor) M.instanceColor.needsUpdate = true; } }

// ---------- trains: steam freights on the Nickel Plate and the Illinois Central; the Illinois Terminal's electric interurban cars ----------
const RAILLINES = [];
function chainRails() { const by = {}; for (const R of RAILS) (by[R.co] = by[R.co] || []).push(R.L.slice());
  for (const co in by) { const segs = by[co], used = new Set();
    for (let s = 0; s < segs.length; s++) { if (used.has(s)) continue; used.add(s); let line = segs[s].slice(), grew = true;
      while (grew) { grew = false; for (let t = 0; t < segs.length; t++) { if (used.has(t)) continue; const g = segs[t], a = line[0], b = line[line.length - 1], d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 60;
          if (d(b, g[0])) line = line.concat(g); else if (d(b, g[g.length - 1])) line = line.concat(g.slice().reverse()); else if (d(a, g[g.length - 1])) line = g.concat(line); else if (d(a, g[0])) line = g.slice().reverse().concat(line); else continue; used.add(t); grew = true; } }
      const P = resample(line, 5); if (P.length > 200) RAILLINES.push({ co, P, c: cumOf(P), len: cumOf(P).at(-1) }); } } }
function blockGeo(parts) { const ps = []; for (const [w, h, d, x, y, z, c, cyl] of parts) { const g = cyl === "x" ? new THREE.CylinderGeometry(w, w, d, 14).rotateZ(Math.PI / 2) : cyl ? new THREE.CylinderGeometry(w, w, d, 14).rotateX(Math.PI / 2) : new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); const n = g.attributes.position.count, col = new Float32Array(n * 3), cc = new THREE.Color(c); for (let i = 0; i < n; i++) col.set([cc.r, cc.g, cc.b], i * 3); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); ps.push(g.index ? g.toNonIndexed() : g); }
  let n = 0; for (const p of ps) n += p.attributes.position.count; const pos = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0; for (const p of ps) { pos.set(p.attributes.position.array, o * 3); col.set(p.attributes.color.array, o * 3); o += p.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g; }
const wheelsOf = (len, col = "#1a1a1a") => [-1, 1].flatMap(s => [-1, 1].flatMap(e => [[0.46, 0, 0.12, s * 0.72, 0.46, e * len * 0.33 - 0.55, col, "x"], [0.46, 0, 0.12, s * 0.72, 0.46, e * len * 0.33 + 0.55, col, "x"]]));
const RSTOCK = { loco: blockGeo([[0.85, 0, 7.6, 0, 2.55, -1.4, "#1a1a1a", true], [2.6, 0.35, 12.4, 0, 1.35, 0.3, "#202020"], [0.32, 0, 0.9, 0, 3.6, -4.4, "#141414", true], [2.9, 2.6, 3.2, 0, 3.0, 4.0, "#1e1e1e"], [3.1, 0.2, 3.6, 0, 4.35, 4.0, "#262626"], [0.45, 0, 0.6, 0, 3.55, -0.2, "#2a2a2a", true], [0.8, 0, 0.3, 0, 2.55, -5.3, "#3a3a38", true]].concat([-1, 1].flatMap(s => [-3.2, -1.6, 0, 1.6].map(z => [0.78, 0, 0.14, s * 1.02, 0.85, z, "#2a2a2a", "x"])))),
  tender: blockGeo([[3.0, 2.7, 8.5, 0, 2.15, 0, "#1c1c1c"], [3.0, 0.4, 8.5, 0, 0.75, 0, "#222222"]].concat(wheelsOf(8.5))), box: blockGeo([[3.0, 3.4, 12.2, 0, 2.6, 0, "#7a3a26"], [3.1, 0.15, 12.4, 0, 4.35, 0, "#5a2a1c"], [3.0, 0.3, 12.2, 0, 0.75, 0, "#2a2420"]].concat(wheelsOf(12.2))),
  hopper: blockGeo([[3.0, 2.6, 10.6, 0, 2.3, 0, "#1e1c1a"], [2.0, 0.8, 9.0, 0, 0.9, 0, "#1a1816"]].concat(wheelsOf(10.6))), caboose: blockGeo([[2.9, 2.9, 9.0, 0, 2.3, 0, "#8a2a1e"], [2.0, 1.1, 3.0, 0, 4.3, 0, "#8a2a1e"], [3.1, 0.15, 9.2, 0, 3.8, 0, "#3a2a22"]].concat(wheelsOf(9))),
  inter: blockGeo([[3.0, 3.3, 18.0, 0, 2.6, 0, "#5a3a22"], [3.1, 0.6, 18.4, 0, 4.5, 0, "#3a2a1e"], [2.6, 0.7, 17.6, 0, 3.4, 0, "#c8b890"], [0.08, 2.0, 0.08, 0, 5.8, 5.5, "#2a2a2a"]].concat(wheelsOf(18))) };
const RLEN = { loco: 13.5, tender: 9.2, box: 13.2, hopper: 11.6, caboose: 10, inter: 19 };
const RMESH = {}; for (const k in RSTOCK) { const M = new THREE.InstancedMesh(RSTOCK[k], new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.15 }), k === "box" || k === "hopper" ? 90 : 8); M.count = 0; M.frustumCulled = false; M.castShadow = true; scene.add(M); RMESH[k] = M; }
const TRAINS = [];
function buildTrains() { chainRails(); const pick = co => RAILLINES.filter(R => R.co === co).sort((a, b) => b.len - a.len)[0];
  const mk = (co, kind, delay) => { const R = pick(co); if (!R) return; const cars = kind === "inter" ? ["inter"] : ["loco", "tender", ...Array.from({ length: 18 + Math.floor(hash(TRAINS.length, 2) * 20) }, (_, i) => hash(i, TRAINS.length + 9) < 0.55 ? "box" : "hopper"), "caboose"];
    TRAINS.push({ R, cars, s: -1, dir: 1, v: kind === "inter" ? 19 : 13, wait: delay, kind, whistled: new Set(), snd: null }); };
  mk("NKP", "steam", 20); mk("IC", "steam", 90); mk("IT", "inter", 5); mk("IT", "inter", 160); }
function updateTrains(dt) { const cnt = {}; for (const k in RMESH) cnt[k] = 0;
  for (const T of TRAINS) { if (T.wait > 0) { T.wait -= dt; if (T.wait <= 0) { T.dir = hash(TRAINS.indexOf(T), Math.floor(performance.now() / 1000)) < 0.5 ? 1 : -1; T.s = T.dir > 0 ? -200 : T.R.len + 200; T.whistled.clear(); } continue; }
    T.s += T.v * T.dir * dt; const total = T.cars.reduce((a, k) => a + RLEN[k], 0); if ((T.dir > 0 && T.s - total > T.R.len) || (T.dir < 0 && T.s + total < 0)) { T.wait = 60 + 200 * hash(TRAINS.indexOf(T), Math.floor(performance.now() / 1000)); continue; }
    let off = 0; for (const k of T.cars) { const sc = T.s - T.dir * (off + RLEN[k] / 2); off += RLEN[k]; if (sc < 0 || sc > T.R.len) continue; const a = trainAt(T.R, sc - 4), b = trainAt(T.R, sc + 4), x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, yaw = Math.atan2(-(b[0] - a[0]) * T.dir, -(b[1] - a[1]) * T.dir);
      _q.setFromAxisAngle(V3(0, 1, 0), yaw); _m4.compose(V3(x, ground(x, z) + 0.06, z), _q, _s1); const M = RMESH[k]; if (cnt[k] < M.instanceMatrix.count) M.setMatrixAt(cnt[k]++, _m4); if (k === "loco" || k === "inter") { T.x = x; T.z = z; T.yaw = yaw; } } }
  for (const k in RMESH) { RMESH[k].count = cnt[k]; RMESH[k].instanceMatrix.needsUpdate = true; } }
function trainAt(R, s) { s = clampN(s, 0, R.len); let lo = 0, hi = R.c.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (R.c[m] <= s) lo = m; else hi = m; } const t = (s - R.c[lo]) / Math.max(1e-6, R.c[hi] - R.c[lo]); return [R.P[lo][0] + (R.P[hi][0] - R.P[lo][0]) * t, R.P[lo][1] + (R.P[hi][1] - R.P[lo][1]) * t]; }
// smoke from the engines' stacks
const SMOKE = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0x5a5856, roughness: 1, transparent: true, opacity: 0.35, depthWrite: false }), 120); SMOKE.count = 0; SMOKE.frustumCulled = false; scene.add(SMOKE);
const PUFFS = [];
function updateSmoke(dt) { for (const T of TRAINS) if (T.kind === "steam" && T.wait <= 0 && T.x !== undefined && Math.random() < dt * 6) { const fx = -Math.sin(T.yaw), fz = -Math.cos(T.yaw); PUFFS.push({ x: T.x + fx * 4.4, y: land(T.x, T.z) + 4.4, z: T.z + fz * 4.4, t: 0 }); }
  let n = 0; for (let i = PUFFS.length - 1; i >= 0; i--) { const P = PUFFS[i]; P.t += dt; if (P.t > 9) { PUFFS.splice(i, 1); continue; } P.y += dt * (1.6 - P.t * 0.1); P.x += dt * 1.2; if (n < 120) { const s = 0.8 + P.t * 0.9; _m4.compose(V3(P.x, P.y, P.z), _q.identity(), V3(s, s, s)); SMOKE.setMatrixAt(n++, _m4); } }
  SMOKE.count = n; SMOKE.instanceMatrix.needsUpdate = true; }

// ---------- the car model: scaled to a 1940 Ford's length, front to -z; glass made clear so you can see out; merged by material for the traffic ----------
const CAR_FLIP = true;    // the model's nose points along +x after the turn below unless flipped
async function loadCar() { if (typeof G41_CAR === "undefined" || typeof GLTFLoader === "undefined") return fallbackCar();
  const buf = await (await fetch(G41_CAR)).arrayBuffer(), gl = await new Promise((res, rej) => new GLTFLoader.GLTFLoader().parse(buf, "", res, rej)), root = gl.scene;
  root.updateMatrixWorld(true); let box = new THREE.Box3().setFromObject(root), sz = box.getSize(V3(0, 0, 0)); const wrap = new THREE.Group(); wrap.add(root);
  if (sz.x > sz.z) root.rotation.y = Math.PI / 2; if (CAR_FLIP) root.rotation.y += Math.PI; wrap.updateMatrixWorld(true); box = new THREE.Box3().setFromObject(wrap); sz = box.getSize(V3(0, 0, 0));
  const k = SPEC.len / sz.z, ctr = box.getCenter(V3(0, 0, 0)); wrap.scale.setScalar(k); wrap.position.set(-ctr.x * k, -box.min.y * k, -ctr.z * k); wrap.updateMatrixWorld(true);
  const groups = new Map();
  wrap.traverse(o => { if (!o.isMesh) return; const m = o.material; CARMATS.push(m); if (/GLASS/i.test(m.name)) Object.assign(m, { transparent: true, opacity: 0.18, depthWrite: false, roughness: 0.05, metalness: 0 }); o.castShadow = true; o.receiveShadow = true;
    const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld); for (const a of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(a)) g.deleteAttribute(a); if (!g.attributes.uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); const gg = g.index ? g.toNonIndexed() : g;
    if (!groups.has(m)) groups.set(m, []); groups.get(m).push(gg); });
  carBody.add(wrap); CARMODEL = { parts: [...groups].map(([mat, gs]) => ({ geo: BufferGeometryUtils.mergeGeometries(gs), mat, body: /BODY/i.test(mat.name) })), base: new THREE.Matrix4() }; }
function fallbackCar() { const g = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, 4.8).translate(0, 0.9, 0), new THREE.MeshStandardMaterial({ color: 0x1a2a44 })); carBody.add(g); }

// ---------- sound: real recordings only (credits on the start card) ----------
const AU = { ctx: null, buf: {}, loops: {}, on: false, master: null };
async function initSound() { if (AU.ctx || typeof G41_SOUNDS === "undefined") return; const ctx = AU.ctx = new (window.AudioContext || window.webkitAudioContext)(); AU.master = ctx.createGain(); AU.master.gain.value = 0.9; AU.master.connect(ctx.destination);
  await Promise.all(Object.entries(G41_SOUNDS).map(async ([k, urls]) => { AU.buf[k] = await Promise.all(urls.map(async u => ctx.decodeAudioData(await (await fetch(u)).arrayBuffer()))); }));
  const loop = (k, out = AU.master) => { if (!AU.buf[k]) return null; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = AU.buf[k][0]; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(out); s.start(0, Math.random() * s.buffer.duration); return { s, g }; };
  for (const k of ["eng_idle", "eng_mid", "eng_high", "eng_load", "gravel", "cicada", "country", "night", "crickets"]) AU.loops[k] = loop(k);
  // the trains' and the nearest traffic's sounds come from where they are
  AU.pan = []; for (let i = 0; i < 6; i++) { const p = ctx.createPanner(); Object.assign(p, { panningModel: "HRTF", distanceModel: "inverse", refDistance: i < 4 ? 40 : 8, rolloffFactor: 1.1, maxDistance: 5000 }); p.connect(AU.master); AU.pan.push({ p, l: loop(i < 4 ? "chuff" : "eng_load", p) }); }
  AU.on = true; }
function sfx(k, gain = 0.8, rate = 1, panner = null) { if (!AU.on || !AU.buf[k]) return; const b = AU.buf[k], s = AU.ctx.createBufferSource(), g = AU.ctx.createGain(); s.buffer = b[Math.floor(Math.random() * b.length)]; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g); g.connect(panner || AU.master); s.start(); return s; }
function setL(k, gain, rate) { const L = AU.loops[k]; if (!L) return; L.g.gain.setTargetAtTime(gain, AU.ctx.currentTime, 0.06); if (rate) L.s.playbackRate.setTargetAtTime(rate, AU.ctx.currentTime, 0.05); }
let birdT = 6, engineOn = false;
function updateSound(dt) { if (!AU.on) return; const C = CAR, t = AU.ctx.currentTime, r = C.rpm, lr = Math.log(r), ON = engineOn ? 1 : 0;
  const tri = (x, a, b, c) => x <= a || x >= c ? 0 : x < b ? (x - a) / (b - a) : (c - x) / (c - b), L6 = Math.log(600), L11 = Math.log(1150), L15 = Math.log(1550);
  const wi = lr <= L6 ? 1 : tri(lr, L6 - 1, L6, L11), wm = tri(lr, L6, L11, L15), wh = lr >= L15 ? 1 : tri(lr, L11, L15, L15 + 1), load = 0.45 + 0.55 * C.thr;
  setL("eng_idle", ON * wi * 0.55 * load, clampN(r / 600, 0.7, 2.2)); setL("eng_mid", ON * wm * 0.5 * load, clampN(r / 1150, 0.6, 2.2)); setL("eng_high", ON * wh * 0.5 * load, clampN(r / 1550, 0.6, 2.7));
  const sp = Math.abs(C.v); setL("eng_load", ON * clampN(sp / 6, 0, 1) * (0.2 + 0.45 * C.thr) + clampN(sp / 30, 0, 0.25), clampN(r / 1300, 0.55, 2.6));
  setL("gravel", (C.surf === "road" || C.surf === "field" || C.surf === "yard") ? clampN(sp / 10, 0, 1) * 0.55 : 0, 0.7 + clampN(sp / 25, 0, 0.8));
  const night = NIGHT.value, mask = 1 - clampN(sp / 40, 0, 0.6), town = coverAt(FOC.x, FOC.z) === CV.TOWN ? 0.5 : 1;
  setL("cicada", (1 - night) * 0.35 * mask * town); setL("country", (1 - night) * 0.5 * mask * town); setL("night", night * 0.4 * mask); setL("crickets", night * 0.45 * mask);
  birdT -= dt; if (birdT < 0 && night < 0.5 && coverAt(FOC.x, FOC.z) === CV.FIELD) { birdT = 7 + Math.random() * 14; const k = ["meadowlark", "blackbird", "bobwhite"][Math.floor(Math.random() * 3)], p = AU.ctx.createStereoPanner(); p.pan.value = Math.random() * 2 - 1; p.connect(AU.master); sfx(k, 0.25 + 0.25 * Math.random(), 1, p); }
  // positional: the steam trains (and the interurbans, quietly) and the two nearest cars
  const L = AU.ctx.listener, cp = camera.getWorldPosition(_cp), cd = camera.getWorldDirection(_cd);
  if (L.positionX) { L.positionX.value = cp.x; L.positionY.value = cp.y; L.positionZ.value = cp.z; L.forwardX.value = cd.x; L.forwardY.value = cd.y; L.forwardZ.value = cd.z; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; } else { L.setPosition(cp.x, cp.y, cp.z); L.setOrientation(cd.x, cd.y, cd.z, 0, 1, 0); }
  TRAINS.forEach((T, i) => { const P = AU.pan[i]; if (!P || !P.l) return; const on = T.wait <= 0 && T.x !== undefined; if (on) { P.p.positionX.value = T.x; P.p.positionY.value = land(T.x, T.z) + 3; P.p.positionZ.value = T.z; } P.l.g.gain.setTargetAtTime(on ? (T.kind === "steam" ? 1 : 0.25) : 0, t, 0.3); P.l.s.playbackRate.value = T.kind === "steam" ? 1 : 1.6;
    // the whistle for each road crossing ahead (two long, a short, a long)
    if (on && T.kind === "steam") for (const X of CROSSINGS) { const dx = X.x - T.x, dz = X.z - T.z, d = Math.hypot(dx, dz); if (d < 420 && d > 300 && (dx * -Math.sin(T.yaw) + dz * -Math.cos(T.yaw)) > 0 && !T.whistled.has(X)) { T.whistled.add(X); if (Math.hypot(T.x - CAR.x, T.z - CAR.z) < 3500) sfx(Math.hypot(T.x - CAR.x, T.z - CAR.z) < 1500 ? "whistle" : "whistle_far", 1, 1, P.p); } } });
  const near = TRAFFIC.filter(T => T.on).sort((a, b) => Math.hypot(a.x - C.x, a.z - C.z) - Math.hypot(b.x - C.x, b.z - C.z)).slice(0, 2);
  for (let i = 0; i < 2; i++) { const P = AU.pan[4 + i], T = near[i]; if (!P || !P.l) continue; if (T) { P.p.positionX.value = T.x; P.p.positionY.value = land(T.x, T.z) + 0.8; P.p.positionZ.value = T.z; P.l.s.playbackRate.value = clampN(T.v / 13, 0.6, 1.6); } P.l.g.gain.setTargetAtTime(T ? 0.6 : 0, t, 0.2); } }

// ---------- signs: route markers, railway crossings, SLOW before sharp curves, THROUGH TRAFFIC STOP where a side road meets a highway ----------
// From the 1940 Illinois road map's sign chart: diamond SLOW warnings, octagonal THROUGH TRAFFIC STOP, a round advance disc and the crossbuck at
// railways. The US shield is the national design of the time; the Illinois route marker's 1940 design is not verified and is drawn plainly.
function signTex(kind) { const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"); g.textAlign = "center"; g.textBaseline = "middle";
  const shield = () => { g.beginPath(); g.moveTo(40, 40); g.quadraticCurveTo(128, 70, 216, 40); g.lineTo(214, 140); g.quadraticCurveTo(200, 210, 128, 236); g.quadraticCurveTo(56, 210, 42, 140); g.closePath(); g.fillStyle = "#f4f2ea"; g.fill(); g.lineWidth = 9; g.strokeStyle = "#111"; g.stroke(); };
  if (kind === "US66" || kind === "BYP40") { shield(); g.fillStyle = "#111"; g.font = "bold 24px sans-serif"; g.fillText(kind === "US66" ? "ILLINOIS" : "BY-PASS", 128, 80); g.font = "bold 30px sans-serif"; g.fillText("U S", 128, 112); g.font = "bold 86px sans-serif"; g.fillText(kind === "US66" ? "66" : "40", 128, 172); }
  else if (kind === "IL157" || kind === "IL159") { g.fillStyle = "#f4f2ea"; g.fillRect(28, 48, 200, 160); g.lineWidth = 8; g.strokeStyle = "#111"; g.strokeRect(28, 48, 200, 160); g.fillStyle = "#111"; g.font = "bold 28px sans-serif"; g.fillText("ILLINOIS", 128, 86); g.font = "bold 84px sans-serif"; g.fillText(kind.slice(2), 128, 152); }
  else if (kind === "SLOW") { g.translate(128, 128); g.rotate(Math.PI / 4); g.fillStyle = "#e8c020"; g.fillRect(-82, -82, 164, 164); g.lineWidth = 7; g.strokeStyle = "#111"; g.strokeRect(-76, -76, 152, 152); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#111"; g.font = "bold 56px sans-serif"; g.fillText("SLOW", 128, 130); }
  else if (kind === "STOP") { g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i + 0.5) * Math.PI / 4; g.lineTo(128 + 112 * Math.cos(a), 128 + 112 * Math.sin(a)); } g.closePath(); g.fillStyle = "#e8c020"; g.fill(); g.lineWidth = 7; g.strokeStyle = "#111"; g.stroke(); g.fillStyle = "#111"; g.font = "bold 26px sans-serif"; g.fillText("THROUGH", 128, 82); g.fillText("TRAFFIC", 128, 112); g.font = "bold 60px sans-serif"; g.fillText("STOP", 128, 166); }
  else if (kind === "XBUCK") { g.translate(128, 128); for (const a of [Math.PI / 4, -Math.PI / 4]) { g.save(); g.rotate(a); g.fillStyle = "#f4f2ea"; g.fillRect(-124, -22, 248, 44); g.strokeStyle = "#111"; g.lineWidth = 4; g.strokeRect(-124, -22, 248, 44); g.fillStyle = "#111"; g.font = "bold 30px sans-serif"; g.fillText(a > 0 ? "RAILROAD" : "CROSSING", 0, 2); g.restore(); } }
  else if (kind === "RRDISC") { g.beginPath(); g.arc(128, 128, 112, 0, Math.PI * 2); g.fillStyle = "#e8c020"; g.fill(); g.lineWidth = 7; g.strokeStyle = "#111"; g.stroke(); g.lineWidth = 12; g.beginPath(); g.moveTo(60, 60); g.lineTo(196, 196); g.moveTo(196, 60); g.lineTo(60, 196); g.stroke(); g.font = "bold 50px sans-serif"; g.fillStyle = "#111"; g.fillText("R", 70, 128); g.fillText("R", 186, 128); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const SIGNS = {}, CROSSINGS = [];
function buildSigns() { const L = {}, posts = [], put = (kind, x, z, faceYaw, h = 2.1, sz = 0.75) => { (L[kind] = L[kind] || []).push({ x, y: ground(x, z) + h, z, sx: sz, sy: sz, sz: 1, yaw: faceYaw, col: "#ffffff" }); posts.push({ x, y: ground(x, z) - 0.2, z, sx: 1, sy: h + 0.2, sz: 1, yaw: 0, col: "#ffffff" }); };
  // beside the road at distance s along edge e, on the right of traffic going dir, facing it
  const beside = (e, s, dir, kind, off = 1.6) => { const [x, z, dx, dz] = along(e, s), l = Math.hypot(dx, dz) || 1, ux = dx / l * dir, uz = dz / l * dir, o = RCLS.hwy.w / 2 + RCLS.hwy.sh + off; put(kind, x - uz * o, z + ux * o, Math.atan2(-ux, -uz)); };
  for (const R of ROUTES) { if (!R.sign) continue; let acc = 600; for (const ei of R.edges) { const e = HG.edges[ei]; for (let s = 0; s < e.len; s += 50) { acc += 50; const deg = Math.min(HG.nodes[e.n0].e.length, 9); if (acc > 1600 || (s === 50 && deg >= 3)) { acc = 0; beside(e, Math.min(s + 40, e.len - 1), 1, R.sign); beside(e, Math.max(e.len - s - 40, 1), -1, R.sign); } } } }
  // sharp curves on the highways
  for (const e of HG.edges) { const P = e.P; for (let i = 8; i < P.length - 8; i += 4) { const a = Math.atan2(P[i][1] - P[i - 8][1], P[i][0] - P[i - 8][0]), b = Math.atan2(P[i + 8][1] - P[i][1], P[i + 8][0] - P[i][0]), turn = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))), rad = 48 / Math.max(turn, 1e-3);
      if (rad < 160) { const s = e.c[i]; if (s > 140) beside(e, s - 120, 1, "SLOW"); if (e.len - s > 140) beside(e, s + 120, -1, "SLOW"); i += 60; } } }
  // where a gravel road ends at a highway
  for (const R of ROADS) { if (R.cls !== "road") continue; for (const [end, nxt] of [[R.L[0], R.L[1]], [R.L[R.L.length - 1], R.L[R.L.length - 2]]]) { const h = roadNear(end[0], end[1], 6); if (!h || h.cls !== "hwy") continue; const dx = end[0] - nxt[0], dz = end[1] - nxt[1], l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, bx = end[0] - ux * 10 - uz * 3.6, bz = end[1] - uz * 10 + ux * 3.6; if (Math.hypot(bx - h.x, bz - h.z) > 8) put("STOP", bx, bz, Math.atan2(-ux, -uz), 1.9, 0.7); } }
  // railway crossings: every road crossed by a track gets crossbucks on both sides and an advance disc
  for (const T of RAILS) for (let i = 1; i < T.L.length; i++) { const [ax, az] = T.L[i - 1], [bx, bz] = T.L[i], seen = new Set();
    for (let k = 0; k <= 4; k++) { const L2 = SEG.get(segKey(ax + (bx - ax) * k / 4, az + (bz - az) * k / 4)) || []; for (const s of L2) { if (s.cls === "rail" || seen.has(s)) continue; seen.add(s); const d1x = bx - ax, d1z = bz - az, d2x = s.bx - s.ax, d2z = s.bz - s.az, den = d1x * d2z - d1z * d2x; if (Math.abs(den) < 1e-6) continue;
        const t = ((s.ax - ax) * d2z - (s.az - az) * d2x) / den, u = ((s.ax - ax) * d1z - (s.az - az) * d1x) / den; if (t < 0 || t > 1 || u < 0 || u > 1) continue; const x = ax + d1x * t, z = az + d1z * t; if (CROSSINGS.some(X => Math.hypot(X.x - x, X.z - z) < 25)) continue; CROSSINGS.push({ x, z });
        const l = Math.hypot(d2x, d2z), ux = d2x / l, uz = d2z / l, o = s.hw + 1.2; for (const dir of [1, -1]) { const px = x - ux * dir * 7 - uz * dir * o, pz = z - uz * dir * 7 + ux * dir * o; put("XBUCK", px, pz, Math.atan2(-ux * dir, -uz * dir), 2.6, 1.3); const qx = x - ux * dir * 110 - uz * dir * o, qz = z - uz * dir * 110 + ux * dir * o; if (!roadNear(qx, qz, 0.5) || roadNear(qx, qz, 0.5).cls !== "rail") put("RRDISC", qx, qz, Math.atan2(-ux * dir, -uz * dir), 2.0, 0.75); } } } }
  const plane = new THREE.PlaneGeometry(1, 1); for (const k in L) SIGNS[k] = inst(plane, new THREE.MeshStandardMaterial({ map: signTex(k), side: THREE.DoubleSide, roughness: 0.7, alphaTest: 0.5, transparent: false }), L[k], false);
  for (const k in L) SIGNS[k].material.map.premultiplyAlpha = false; inst(new THREE.BoxGeometry(0.09, 1, 0.09).translate(0, 0.5, 0), POLEM, posts, false); }

// ---------- the places: what is known, what is inferred, what is typical; a card comes up as you drive near each ----------
const P41 = [
  { id: "glenwood", ll: [38.7525, -90.0000], r: 230, jump: [38.7500, -90.0040], face: [38.7613, -90.0084], name: "The Glenwood Drive area", sub: "farmland in 1941", tag: "inferred", text: "Where Glenwood Drive runs today there was no street in 1941. The maps of 1937 and 1945 show rolling upland fields here, east of the bluff road, with a few farm buildings, small ponds and woods in the ravines. The land is still open on the map revised in 1959; a road on Glenwood Drive's line first appears on the 1968 revision. Under the fields lie the workings of the Sunset Coal Mine: the Illinois State Geological Survey maps about 172 acres mined out under and near this ground. The crops you see are typical of the county then, not the actual crops of 1941." },
  { id: "bluff", ll: [38.7535, -90.0052], r: 110, name: "The bluff road: Route 157 and US Bypass 40", sub: "two-lane concrete", tag: "known", text: "This road runs along the foot of the bluff from Peters up to US 66. In 1941 it carried Route 157 and US Bypass 40 together. Bypass 40, numbered in 1938, took through traffic round St. Louis: east from Peters along today's Route 162 to Troy. The state's 1937 traffic map counted about 1,500 vehicles a day here. Concrete 16 to 18 feet wide was the usual Illinois highway of the 1920s; this road's exact width is not recorded." },
  { id: "peters", ll: [38.7421, -90.0021], r: 110, name: "Peters", sub: "Route 157 at the railways", tag: "inferred", text: "Peters was a stop where Route 157 crossed the Illinois Central and the Litchfield & Madison at the foot of the bluff, and where US Bypass 40 turned east. Today's Route 162 west of here did not exist: it came after 1935, probably in the 1950s. The depot drawn here is a typical small country station; whether one stood here in 1941 is not confirmed." },
  { id: "jct66", ll: [38.7613, -90.0084], r: 110, name: "US 66", sub: "the junction at the foot of the bluff", tag: "known", text: "Here the bluff road met US 66. Westward, 66 (with Bypass 40) ran across the Mississippi bottom to Mitchell and over the river on the Chain of Rocks Bridge into St. Louis; northward it climbed to Edwardsville and went on to Chicago. Near Edwardsville about 3,400 vehicles a day used 66 in 1937: farm trucks and local cars among the long-distance travellers and freight trucks. Today's Route 157 follows this old line of 66 north." },
  { id: "sunset", ll: [38.7609, -90.0080], r: 80, name: "Sunset Coal Mine", sub: "on the 1945 map", tag: "inferred", text: "The 1945 map marks the Sunset Coal Mine here, beside the highway at the foot of the bluff, and the Geological Survey records its shaft at this spot; its workings run east under the Glenwood area. Whether it was working in 1941 is not known, so no headframe is drawn. The buildings are the ones the maps put here." },
  { id: "stelizabeth", ll: [38.7590, -90.0072], r: 60, name: "St. Elizabeth Cemetery", sub: "at the foot of the bluff", tag: "inferred", text: "A cemetery on the 1945 map, under the bluff beside the highway. Its outline here is approximate." },
  { id: "cems", ll: [38.7655, -89.9995], r: 120, name: "Sunset Hills and Calvary cemeteries", sub: "on the bluff top beside US 66", tag: "inferred", text: "Sunset Hills Cemetery is on the map of 1931, Calvary Cemetery on that of 1945; Calvary was probably there in 1941, but that is not proven. Outlines approximate." },
  { id: "north", ll: [38.7702, -90.0070], r: 80, name: "North Coal Mine", sub: "on the 1945 map", tag: "inferred", text: "Another mine on the bluff edge, its shaft recorded by the Geological Survey; it worked about 183 acres. Whether it was working in 1941 is not known." },
  { id: "c_grove", ll: [38.7869, -89.9822], r: 90, name: "Center Grove School", sub: "a country school on US 66", tag: "inferred", text: SPECIAL[2].text },
  { id: "it", ll: [38.7840, -89.9840], r: 70, name: "The Illinois Terminal", sub: "the electric interurban", tag: "known", text: "The electric interurban line crossed US 66 about here. The Illinois Traction System (renamed the Illinois Terminal in 1937) ran passenger cars between Springfield and the St. Louis area from 1904 to 1956, so in 1941 its big electric cars still passed through, drawing power from the trolley wire overhead. The cars here are typical interurban cars, not a particular model." },
  { id: "vv", ll: [38.7974, -89.9803], r: 80, name: "Valley View Cemetery", sub: "beside US 66", tag: "inferred", text: "On the 1945 map beside US 66. Outline approximate." },
  { id: "court", ll: [38.81251, -89.95769], r: 120, name: "Madison County Courthouse", sub: "1913-15, white marble", tag: "known", text: "Edwardsville, the county seat since 1812, had 8,008 people in 1940. Its courthouse, built 1913-15, is a square, four-storey neoclassical building of white marble, rising to six storeys at the back. Downtown's brick business blocks stand where the 1945 map shows the built-up area; their shapes are today's footprints, and their forms are typical." },
  { id: "leclaire", ll: [38.8045, -89.9505], r: 200, name: "LeClaire", sub: "N. O. Nelson's cooperative village", tag: "known", text: "N. O. Nelson founded LeClaire in 1890 as a cooperative company village round his plumbing-goods factory, built 1890-95. It became part of Edwardsville in 1933 or 1934 (the sources differ). The water tower, the \"Tin Man\", went up in 1931. Le Claire Lake is on the maps beside the village." },
  { id: "gcv", ll: [38.7487, -89.9805], r: 230, name: "Glen Carbon", sub: "a coal village of 1,091 people", tag: "known", text: "Glen Carbon grew where Judy's Branch leaves the bluffs, round coal mines and three steam railways: the Illinois Central, the Nickel Plate and the Litchfield & Madison. Madison Coal Corporation shut its mine in 1931, and by 1940 the village had 1,091 people, fewer than in 1900. The company had begun selling its houses to their tenants in 1937. The houses stand where the 1937 map shows them; their forms are typical, except the few known buildings." },
  { id: "bluerow", ll: [38.74863, -89.98157], r: 60, name: "Blue Row", sub: "company houses, about 1890", tag: "known", text: "Six two-family saltbox houses on South Main Street, built by Madison Coal Corporation about 1890 and all painted blue. One of them, 177 South Main, was still lived in through the 1930s. Their exact positions along the street are approximate." },
  { id: "gcs", ll: [38.74859, -89.97865], r: 55, name: "Glen Carbon Grade School", sub: "1914", tag: "inferred", text: SPECIAL[0].text },
  { id: "gch", ll: [38.74880, -89.97955], r: 45, name: "Village Hall and Firehouse", sub: "1910", tag: "inferred", text: SPECIAL[1].text },
  { id: "gccem", ll: [38.75002, -89.98725], r: 70, name: "Glen Carbon Cemetery", sub: "land bought in 1901", tag: "known", text: "The village cemetery on Guy Street, on land bought in 1901. Today it has a First World War Doughboy statue; when that was put up has not been checked. Outline approximate." },
  { id: "byp40", ll: [38.7385, -89.9740], r: 140, name: "US Bypass 40", sub: "east to Troy", tag: "known", text: "Bypass 40 ran east from Peters along the line of today's Route 162, a paved two-lane road, past the south side of Glen Carbon to Route 159 and on to Troy. About 600 vehicles a day used it in 1937." },
  { id: "crossing", ll: [38.7525, -89.9562], r: 150, name: "Glen Carbon Crossing", sub: "the Bohemian settlement", tag: "inferred", text: "Czech (Bohemian) families settled round Glen Carbon Crossing, where an interurban line once crossed the road. Meyers Hall, built in 1907 at the corner of today's Route 159 and Glen Crossing Road, held dances and lodge meetings and was home to the Glen Carbon Band. The hall's place is from the village's history; no building is drawn for it." },
  { id: "mine70", ll: [38.7853, -89.9598], r: 150, name: "A coal mine and its sidings", sub: "section 23, on the 1931 and 1945 maps", tag: "inferred", text: "The maps of 1931 and 1945 show a mine here with a fan of railway sidings off the Litchfield & Madison and the Nickel Plate; the Geological Survey records about 920 acres worked. Its name and whether it was working in 1941 are not known." },
  { id: "chome", ll: [38.8070, -89.9570], r: 80, name: "County Home", sub: "the county poor farm", tag: "inferred", text: "The Madison County Home, the poor farm, on the 1945 map; its cemetery is still there. Buildings where the map shows them; their forms are typical." }];
const TAGC = { known: "#3a7a4a", inferred: "#8a6a20", typical: "#6a6a6a" };
function tagTex(P) { const c = document.createElement("canvas"); c.width = 1024; c.height = 220; const g = c.getContext("2d"); g.fillStyle = "rgba(20,18,14,0.82)"; g.beginPath(); g.roundRect(8, 8, 1008, 204, 26); g.fill(); g.strokeStyle = "rgba(240,225,190,0.7)"; g.lineWidth = 4; g.stroke();
  g.fillStyle = "#f6ecd4"; g.font = "600 56px Georgia, serif"; g.fillText(P.name.length > 30 ? P.name.slice(0, 29) + "…" : P.name, 40, 86); g.fillStyle = "#d8ccb0"; g.font = "38px sans-serif"; g.fillText(P.sub, 40, 150);
  g.fillStyle = TAGC[P.tag]; g.beginPath(); g.roundRect(780, 160, 210, 40, 12); g.fill(); g.fillStyle = "#fff"; g.font = "bold 26px sans-serif"; g.textAlign = "center"; g.fillText(P.tag.toUpperCase(), 885, 189);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function buildPlaces() { for (const P of P41) { [P.x, P.z] = toXZ(...P.ll); P.y = land(P.x, P.z); P.sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tagTex(P), depthTest: false, transparent: true, fog: false })); P.sp.center.set(0.5, 0); P.sp.renderOrder = 20; scene.add(P.sp); P.seen = false; } }
let tagsOn = true, cardP = null, cardT = 0;
function updatePlaces(dt) { camera.getWorldPosition(_cp); let best = null, bd = 1e9;
  for (const P of P41) { const d = Math.hypot(P.x - FOC.x, P.z - FOC.z), show = tagsOn && d < 900 && d > 25; P.sp.visible = show; if (show) { const w = clampN(d * 0.06, 3, 40); P.sp.scale.set(w, w * 0.215, 1); P.sp.position.set(P.x, P.y + 12 + d * 0.02, P.z); P.sp.material.opacity = P.seen ? 0.55 : 1; }
    if (d < P.r && d < bd) { bd = d; best = P; } }
  if (best && best !== cardP) { cardP = best; cardT = 28; if (!best.seen) { best.seen = true; showCard(best); } }
  if (!best) cardP = null; if (cardT > 0) { cardT -= dt; if (cardT <= 0) hideCard(); } }

// ---------- on the screen: the card for a place, the readout, the map; in VR the same on panels in the car ----------
const CARD = document.createElement("div"); CARD.style.cssText = "position:fixed;left:50%;bottom:18px;transform:translateX(-50%);max-width:700px;z-index:2;background:rgba(28,24,18,.9);color:#f4ead4;font:14.5px/1.5 Georgia,serif;padding:12px 18px;border-radius:10px;display:none;box-shadow:0 8px 30px rgba(0,0,0,.4)"; document.body.appendChild(CARD);
const HUD = document.createElement("div"); HUD.style.cssText = "position:fixed;right:14px;top:12px;z-index:2;background:rgba(28,24,18,.78);color:#f4ead4;font:13px/1.5 -apple-system,sans-serif;padding:8px 12px;border-radius:8px;display:none;min-width:200px"; document.body.appendChild(HUD);
const MAPC = document.createElement("canvas"); MAPC.width = MAPC.height = 260; MAPC.style.cssText = "position:fixed;left:14px;bottom:14px;z-index:2;border-radius:10px;border:2px solid rgba(40,32,20,.8);display:none;width:260px;height:260px"; document.body.appendChild(MAPC);
const LIST = document.createElement("div"); LIST.style.cssText = "position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:4;background:rgba(250,244,232,.97);color:#2b2214;font:14px/1.5 -apple-system,sans-serif;padding:16px 22px;border-radius:12px;display:none;max-height:80vh;overflow:auto;min-width:420px"; document.body.appendChild(LIST);
const panT = (() => { const c = document.createElement("canvas"); c.width = 1024; c.height = 512; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.c = c; return t; })(), vrPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.31), new THREE.MeshBasicMaterial({ map: panT, transparent: true, depthTest: false, fog: false, toneMapped: false })); vrPanel.renderOrder = 30; vrPanel.visible = false;
const dashT = (() => { const c = document.createElement("canvas"); c.width = 512; c.height = 256; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.c = c; return t; })(), dash = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.17), new THREE.MeshBasicMaterial({ map: dashT, transparent: true, depthTest: false, fog: false, toneMapped: false })); dash.renderOrder = 31; dash.visible = false;
function wrapText(g, text, x, y, w, lh) { const words = text.split(" "); let line = ""; for (const wd of words) { const t = line ? line + " " + wd : wd; if (g.measureText(t).width > w) { g.fillText(line, x, y); y += lh; line = wd; } else line = t; } if (line) g.fillText(line, x, y); return y; }
function showCard(P) { CARD.innerHTML = `<b style="font-size:16px">${P.name}</b> <span style="background:${TAGC[P.tag]};color:#fff;border-radius:6px;padding:1px 7px;font:bold 11px sans-serif;vertical-align:2px">${P.tag.toUpperCase()}</span><br><span style="color:#d8ccb0">${P.sub}</span><br>${P.text}`; CARD.style.display = "block";
  const g = panT.userData.c.getContext("2d"); g.clearRect(0, 0, 1024, 512); g.fillStyle = "rgba(28,24,18,0.92)"; g.beginPath(); g.roundRect(0, 0, 1024, 512, 28); g.fill(); g.fillStyle = "#f6ecd4"; g.font = "600 40px Georgia, serif"; g.fillText(P.name, 34, 60); g.fillStyle = TAGC[P.tag]; g.fillRect(34, 76, 170, 30); g.fillStyle = "#fff"; g.font = "bold 22px sans-serif"; g.fillText(P.tag.toUpperCase(), 44, 99);
  g.fillStyle = "#efe4cc"; g.font = "25px Georgia, serif"; wrapText(g, P.text, 34, 146, 956, 33); panT.needsUpdate = true; vrPanel.visible = renderer.xr.isPresenting; }
function hideCard() { CARD.style.display = "none"; vrPanel.visible = false; }
const fmtClock = h => { const hh = Math.floor(h) % 24, mm = Math.floor((h % 1) * 60); return `${(hh + 11) % 12 + 1}:${String(mm).padStart(2, "0")} ${hh < 12 ? "a.m." : "p.m."}`; };
const GEAR = g => ["R", "N", "1st", "2nd", "3rd"][g];
function whereAmI() { const r = roadNear(FOC.x, FOC.z, 8); let road = "off the road"; if (r) { if (r.cls === "hwy") { let e = null, bd = 30; for (const E of HG.edges) for (let i = 0; i < E.P.length; i += 2) { const d = Math.hypot(E.P[i][0] - r.x, E.P[i][1] - r.z); if (d < bd) { bd = d; e = E; } } const R = e && routeOf(e.route); road = R ? R.name : "a concrete highway"; } else road = r.cls === "rail" ? "on the railway" : (ROADS[r.ref]?.name ? ROADS[r.ref].name + " (today's name)" : RCLS[r.cls].name); }
  const [cx, cz] = toXZ(38.81251, -89.95769), [gx, gz] = toXZ(38.7487, -89.9805), dc = Math.hypot(FOC.x - cx, FOC.z - cz), dg = Math.hypot(FOC.x - gx, FOC.z - gz), mi = d => (d / 1609.34).toFixed(1) + " mi";
  return road + " · " + (dc < dg ? mi(dc) + " from Edwardsville courthouse" : mi(dg) + " from Glen Carbon"); }
let hudOn = true, hudT = 0;
function updateHud(dt) { hudT -= dt; if (hudT > 0) return; hudT = 0.2; const mph = Math.abs(CAR.v) * MPH;
  if (MODE === "walk") { const dc = Math.round(Math.hypot(CAR.x - ME.x, CAR.z - ME.z)); HUD.innerHTML = `<b>On foot</b>${WALKFAST ? ' · <b style="color:#ffcf6a">FAST WALKING</b>' : ""} · your car ${dc < 5 ? "is right here: <b>E</b> to get in" : dc + " m away"}<br>${whereAmI()}<br>${fmtClock(tHour)}, Wednesday 10 September 1941${RATES[rateI][0] > 1 ? " (" + RATES[rateI][1] + ")" : ""}`; if (mapOn) drawMap(); return; }
  HUD.innerHTML = (AUTO.on ? `<b style="color:#9fd4ff">Being driven to ${AUTO.dest.name}</b> (${(AUTO.left / 1609.34).toFixed(1)} mi to go; take the wheel any time)<br>` : "") + `<b style="font-size:20px">${Math.round(mph)}</b> mph · ${GEAR(CAR.gear)}${CAR.auto ? "" : " (manual)"} · ${Math.round(CAR.rpm / 10) * 10} rpm${CAR.fast ? ' · <b style="color:#ffcf6a">FAST MODE</b>' : ""}<br>${whereAmI()}<br>${fmtClock(tHour)}, Wednesday 10 September 1941${RATES[rateI][0] > 1 ? " (" + RATES[rateI][1] + ")" : ""}`;
  const g = dashT.userData.c.getContext("2d"); g.clearRect(0, 0, 512, 256); g.fillStyle = "rgba(28,24,18,0.85)"; g.beginPath(); g.roundRect(0, 0, 512, 256, 20); g.fill(); g.fillStyle = "#f6ecd4"; g.font = "bold 84px sans-serif"; g.fillText(Math.round(mph), 24, 100); g.font = "30px sans-serif"; g.fillText("mph  " + GEAR(CAR.gear) + (CAR.fast ? "  FAST" : ""), 190, 100); g.font = "24px sans-serif"; wrapText(g, AUTO.on ? "To " + AUTO.dest.name : VRDEST >= 0 ? "B: next place · X: drive to " + P41[VRDEST].name : whereAmI(), 24, 150, 470, 30); g.fillText(fmtClock(tHour), 24, 236); dashT.needsUpdate = true; if (mapOn) drawMap(); }
// the map: the 1941 roads and railways drawn once at 5 m a pixel; a window round the car each time, north up
const MAPI = document.createElement("canvas"); let mapOn = true, mapBig = false;
function buildMapImage() { const D = G41_COVER, S = 5, w = Math.ceil(D.w * D.d / S), h = Math.ceil(D.h * D.d / S); MAPI.width = w; MAPI.height = h; const g = MAPI.getContext("2d"), X = x => (x - D.x0) / S, Z = z => (z - D.z0) / S;
  g.fillStyle = "#ece4cc"; g.fillRect(0, 0, w, h); for (let j = 0; j < D.h; j += 1) for (let i = 0; i < D.w; i += 1) { const c = COVER[j * D.w + i]; if (c === CV.FIELD) continue; g.fillStyle = c === CV.WOODS ? "#b9cf94" : c === CV.TOWN ? "#e8c4b4" : "#9cc0d0"; g.fillRect(i * D.d / S, j * D.d / S, D.d / S + 0.6, D.d / S + 0.6); }
  const line = (L, col, wd, dash) => { g.strokeStyle = col; g.lineWidth = wd; g.setLineDash(dash || []); g.beginPath(); L.forEach(([x, z], i) => i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))); g.stroke(); };
  for (const R of RAILS) line(R.L, "#3a3430", 2.2, [6, 3]); for (const R of ROADS) if (R.cls !== "hwy") line(R.L, R.cls === "street" ? "#8a7a6a" : "#a08a6a", R.cls === "street" ? 2.2 : 1.8); for (const R of ROADS) if (R.cls === "hwy") line(R.L, "#c0392b", 3.6);
  g.setLineDash([]); for (const b of BL) { g.fillStyle = "#2a2420"; g.fillRect(X(b.x) - 1, Z(b.z) - 1, 2.2, 2.2); } }
function drawMap() { const D = G41_COVER, S = 5, g = MAPC.getContext("2d"), W = MAPC.width, k = mapBig ? 0.5 : 1, cx = (FOC.x - D.x0) / S, cz = (FOC.z - D.z0) / S, half = W / 2 / k;
  g.fillStyle = "#ece4cc"; g.fillRect(0, 0, W, W); g.drawImage(MAPI, cx - half, cz - half, half * 2, half * 2, 0, 0, W, W);
  g.font = "bold 11px sans-serif"; for (const P of P41) { const px = W / 2 + ((P.x - D.x0) / S - cx) * k, py = W / 2 + ((P.z - D.z0) / S - cz) * k; if (px < -40 || py < 0 || px > W + 40 || py > W) continue; g.fillStyle = P.seen ? "#7a7060" : "#1f5a8a"; g.beginPath(); g.arc(px, py, 4, 0, 7); g.fill(); g.fillStyle = "rgba(20,16,10,.85)"; g.fillText(P.name.length > 22 ? P.name.slice(0, 21) + "…" : P.name, px + 6, py + 4); }
  if (AUTO.on) { g.strokeStyle = "rgba(30,110,220,.85)"; g.lineWidth = 3; g.beginPath(); for (let i = AUTO.k; i < AUTO.pts.length; i += 3) { const [x, z] = AUTO.pts[i], px = W / 2 + ((x - D.x0) / S - cx) * k, py = W / 2 + ((z - D.z0) / S - cz) * k; i === AUTO.k ? g.moveTo(px, py) : g.lineTo(px, py); } g.stroke(); }
  if (MODE === "walk") { const px = W / 2 + ((CAR.x - D.x0) / S - cx) * k, py = W / 2 + ((CAR.z - D.z0) / S - cz) * k; g.fillStyle = "#1a2a44"; g.fillRect(px - 3, py - 3, 6, 6); }
  g.save(); g.translate(W / 2, W / 2); g.rotate(-(MODE === "walk" ? ME.yaw : CAR.yaw)); g.fillStyle = "#c01818"; g.beginPath(); g.moveTo(0, -9); g.lineTo(6, 7); g.lineTo(0, 3); g.lineTo(-6, 7); g.closePath(); g.fill(); g.restore();
  g.fillStyle = "#2a2420"; g.font = "bold 12px sans-serif"; g.fillText("N ↑", W - 30, 16); g.font = "10px sans-serif"; g.fillText(mapBig ? "2.6 km across" : "1.3 km across", 8, W - 8); }
// the list of places: on foot, a click takes you (and your car) there; in the car, a click has the car drive you there
function showList() { if (LIST.style.display === "block") { LIST.style.display = "none"; return; }
  LIST.innerHTML = `<b style='font-size:17px'>Places</b> <span style="color:#7a6a50">${MODE === "car" ? "click one and the car drives you there (take the wheel any time with W, S, A or D)" : "click one to go there; your car comes too"} · J or Esc closes</span><ol style='padding-left:22px'>` + P41.map((P, i) => `<li data-i="${i}" style="cursor:pointer;color:${P.seen ? "#8a7a60" : "#1f3a5a"}">${P.seen ? "✓ " : ""}<b>${P.name}</b>, ${P.sub} <span style="color:${TAGC[P.tag]};font-size:11px;font-weight:bold">${P.tag.toUpperCase()}</span></li>`).join("") + "</ol>";
  LIST.querySelectorAll("li").forEach(li => li.onclick = e => { e.stopPropagation(); LIST.style.display = "none"; const i = +li.dataset.i; if (MODE === "car") driveTo(P41[i]); else { jumpI = i - 1; jump(1); } });
  LIST.style.display = "block"; }
// a jump: in the car, onto the nearest road to the place; on foot, you stand at the roadside with the car parked on the shoulder beside you
let jumpI = -1;
function jump(d) { jumpI = (jumpI + d + P41.length) % P41.length; const P = P41[jumpI], at = P.jump ? toXZ(...P.jump) : [P.x, P.z]; AUTO.on = false;
  placeOnRoad(at[0], at[1], P.jump ? ["hwy"] : ["hwy", "street", "road"], P.face ? toXZ(...P.face) : null, MODE === "walk" ? 4.1 : 1.4);
  if (MODE === "walk") { const [x, z] = carPoint(2.4, -1); Object.assign(ME, { x, z, y: 0, yaw: CAR.yaw }); FOC.x = x; FOC.z = z; } P.seen = false; cardP = null; }
function placeOnRoad(x, z, cls, face = null, lane = 1.4) { let best = null, bd = 1e9; for (const R of ROADS) { if (!cls.includes(R.cls)) continue; for (let i = 1; i < R.L.length; i++) { const [ax, az] = R.L[i - 1], [bx, bz] = R.L[i], dx = bx - ax, dz = bz - az, t = clampN(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz + 1e-9), 0, 1), px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz); if (d < bd) { bd = d; best = [px, pz, dx, dz]; } } }
  if (!best) return; const [px, pz, dx, dz] = best, l = Math.hypot(dx, dz), sg = face && ((face[0] - px) * dx + (face[1] - pz) * dz) < 0 ? -1 : 1, ux = dx / l * sg, uz = dz / l * sg; Object.assign(CAR, { x: px - uz * lane, z: pz + ux * lane, yaw: Math.atan2(-ux, -uz), v: 0, steer: 0, y: 0, gear: 2 }); FOC.x = CAR.x; FOC.z = CAR.z; stepCar(0.016, { thr: 0, brk: 1, steer: 0 }); updateGround(true); fillTrees(); fillCorn(); fillFences(); }

// ---------- the chauffeur: the car drives you to a place by the roads of 1941, gently (no faster than 35 mph, easing round bends) ----------
const NG = { nodes: [], edges: [] }, NGRID = new Map(), ngk = (x, z) => Math.floor(x / 20) * 100000 + Math.floor(z / 20);
function ngNode(x, z) { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const i of NGRID.get(ngk(x + a * 20, z + b * 20)) || []) { const n = NG.nodes[i]; if (Math.hypot(n.x - x, n.z - z) < 12) return i; }
  NG.nodes.push({ x, z, e: [] }); const k = ngk(x, z); if (!NGRID.has(k)) NGRID.set(k, []); NGRID.get(k).push(NG.nodes.length - 1); return NG.nodes.length - 1; }
function buildNet() { const cuts = ROADS.map(() => new Set());
  ROADS.forEach((R, r) => { for (const e of [R.P[0], R.P[R.P.length - 1]]) for (const s of SEG.get(segKey(e[0], e[1])) || []) { if (s.cls === "rail" || s.ref === r) continue; const dx = s.bx - s.ax, dz = s.bz - s.az, t = clampN(((e[0] - s.ax) * dx + (e[1] - s.az) * dz) / (dx * dx + dz * dz + 1e-9), 0, 1); if (Math.hypot(e[0] - s.ax - dx * t, e[1] - s.az - dz * t) < 12) cuts[s.ref].add(t < 0.5 ? s.i - 1 : s.i); } });
  ROADS.forEach((R, r) => { const cs = [0, ...[...cuts[r]].filter(i => i > 0 && i < R.P.length - 1).sort((a, b) => a - b), R.P.length - 1];
    for (let k = 1; k < cs.length; k++) { if (cs[k] <= cs[k - 1]) continue; const P = R.P.slice(cs[k - 1], cs[k] + 1), n0 = ngNode(...P[0]), n1 = ngNode(...P[P.length - 1]); if (n0 === n1 && P.length < 4) continue;
      const c = cumOf(P), e = { P, c, len: c[c.length - 1], n0, n1, cls: R.cls }; NG.edges.push(e); NG.nodes[n0].e.push(NG.edges.length - 1); NG.nodes[n1].e.push(NG.edges.length - 1); } }); }
const VCLS = { hwy: 15.6, street: 10, road: 11 }, LANE = { hwy: 1.4, street: 1.8, road: 1.1 };
function netPath(a, b) { const N = NG.nodes.length, dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), pe = new Int32Array(N).fill(-1), done = new Uint8Array(N); dist[a] = 0;
  for (;;) { let u = -1, du = Infinity; for (let i = 0; i < N; i++) if (!done[i] && dist[i] < du) { du = dist[i]; u = i; } if (u < 0 || u === b) break; done[u] = 1;
    for (const ei of NG.nodes[u].e) { const e = NG.edges[ei], v = e.n0 === u ? e.n1 : e.n0, d = du + e.len / VCLS[e.cls]; if (d < dist[v]) { dist[v] = d; prev[v] = u; pe[v] = ei; } } }
  if (a !== b && prev[b] < 0) return null; const out = []; for (let n = b; n !== a; n = prev[n]) out.push([pe[n], prev[n]]); return out.reverse(); }
const AUTO = { on: false, pts: null, k: 0, dest: null, left: 0 };
function driveTo(P) { // the nearest stretch of road ahead of the car, then the quickest way by the roads to the node nearest the place
  let be = -1, bi = 0, bd = 1e9, bs = 1e9; const hx = -Math.sin(CAR.yaw), hz = -Math.cos(CAR.yaw); NG.edges.forEach((e, ei) => { for (let i = 0; i < e.P.length; i++) { const d = Math.hypot(e.P[i][0] - CAR.x, e.P[i][1] - CAR.z); if (d > 30) continue; const a = e.P[Math.max(0, i - 1)], b = e.P[Math.min(e.P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, al = Math.abs(((b[0] - a[0]) * hx + (b[1] - a[1]) * hz) / l), sc = d + 25 * (1 - al); if (sc < bs) { bs = sc; bd = d; be = ei; bi = i; } } });   // the road the car is on and facing along
  if (be < 0 || bd > 25) { note("Get the car onto a road first (R puts it back on the nearest road)."); return; }
  const e = NG.edges[be], fx = -Math.sin(CAR.yaw), fz = -Math.cos(CAR.yaw), i1 = Math.min(e.P.length - 1, bi + 1), i0 = Math.max(0, bi - 1), fwd = ((e.P[i1][0] - e.P[i0][0]) * fx + (e.P[i1][1] - e.P[i0][1]) * fz) >= 0;
  const head = fwd ? e.P.slice(bi) : e.P.slice(0, bi + 1).reverse(), startN = fwd ? e.n1 : e.n0, headCls = e.cls;
  let dn = 0, dd = 1e12; NG.nodes.forEach((n, i) => { const d = Math.hypot(n.x - P.x, n.z - P.z); if (d < dd && n.e.length) { dd = d; dn = i; } });
  const path = netPath(startN, dn); if (!path) { note("No road from here reaches " + P.name + " on the 1941 maps."); return; }
  const pts = head.slice(), cls = head.map(() => headCls); let at = startN;
  for (const [ei] of path) { const f = NG.edges[ei], seq = f.n0 === at ? f.P : f.P.slice().reverse(); at = f.n0 === at ? f.n1 : f.n0; for (let k = 1; k < seq.length; k++) { pts.push(seq[k]); cls.push(f.cls); } }
  // clean the line: drop the little doubling-backs where pieces of road join, then smooth it and space it evenly
  for (let pass = 0; pass < 6; pass++) for (let i = pts.length - 2; i >= 1; i--) { const a = pts[i - 1], b = pts[i], c = pts[i + 1]; if ((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) < 0 || Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.8) { pts.splice(i, 1); cls.splice(i, 1); } }
  { const sm = pts.map((p, i) => { if (i < 2 || i > pts.length - 3) return p; let x = 0, z = 0; for (let k = -2; k <= 2; k++) { x += pts[i + k][0]; z += pts[i + k][1]; } return [x / 5, z / 5]; }); const R = resample(sm, 4).filter((p, i, A) => i === 0 || Math.hypot(p[0] - A[i - 1][0], p[1] - A[i - 1][1]) > 0.5), c0 = cumOf(sm), cR = cumOf(R);
    let j = 0; const cl = R.map((_, i) => { while (j < c0.length - 1 && c0[j + 1] <= cR[i]) j++; return cls[Math.min(j, cls.length - 1)]; }); pts.length = 0; cls.length = 0; pts.push(...R); cls.push(...cl); }
  if (pts.length < 3) { note("You are already at " + P.name + "."); return; }
  // speed for each point: the road's own speed, and slower for bends (sideways acceleration held under 1.4 m/s², gentle on a passenger)
  const vmax = pts.map((_, i) => { const a = pts[Math.max(0, i - 3)], b = pts[i], c = pts[Math.min(pts.length - 1, i + 3)], t1 = Math.atan2(b[1] - a[1], b[0] - a[0]), t2 = Math.atan2(c[1] - b[1], c[0] - b[0]), turn = Math.abs(Math.atan2(Math.sin(t2 - t1), Math.cos(t2 - t1))), len = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2 + Math.hypot(c[0] - b[0], c[1] - b[1]) / 2 + 1e-3, kap = turn / len; return Math.min(VCLS[cls[i]], Math.sqrt(1.4 / Math.max(kap, 1e-5))); });
  const cum = cumOf(pts); Object.assign(AUTO, { on: true, pts, cum, vmax, lane: cls.map(c => LANE[c]), k: 0, dest: P, left: cum.at(-1), stuck: 0 }); if (!engineOn) startEngine(); CAR.gear = Math.max(CAR.gear, 2); VRDEST = -1;
  note(`Driving you to <b>${P.name}</b>, ${(AUTO.left / 1609.34).toFixed(1)} miles by the roads of 1941. Press W, S, A or D (a trigger or the stick in VR) to take the wheel.`); }
function autoInput() { const A = AUTO, P = A.pts; let bi = A.k, bd = 1e9; for (let i = A.k; i < Math.min(P.length, A.k + 40); i++) { const d = Math.hypot(P[i][0] - CAR.x, P[i][1] - CAR.z); if (d < bd) { bd = d; bi = i; } } A.k = bi;
  if (bd > 30) { A.on = false; note("The car has left the route: you have the wheel."); return { thr: 0, brk: 0.5, steer: 0 }; }
  A.stuck = Math.abs(CAR.v) < 0.3 && A.left > 10 ? (A.stuck || 0) + 1 / 60 : 0; if (A.stuck > 5) { A.on = false; note("The car is stuck: you have the wheel (R puts it back on the road)."); return { thr: 0, brk: 1, steer: 0 }; }
  const v = Math.max(0, CAR.v), look = clampN(Math.round((5 + v * 0.8) / 4), 2, 12), j = Math.min(P.length - 1, A.k + look), a = P[Math.max(0, j - 1)], b = P[Math.min(P.length - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, off = A.lane[j];
  const tx = P[j][0] - (b[1] - a[1]) / l * off, tz = P[j][1] + (b[0] - a[0]) / l * off, ld = Math.max(3, Math.hypot(tx - CAR.x, tz - CAR.z)), want = Math.atan2(-(tx - CAR.x), -(tz - CAR.z)), alpha = Math.atan2(Math.sin(want - CAR.yaw), Math.cos(want - CAR.yaw));
  const delta = Math.atan(2 * SPEC.wb * Math.sin(alpha) / ld);
  // the speed to aim for: no faster than any point ahead allows, braking gently (1.2 m/s²), stopping at the end; a gap behind traffic
  let vt = 1e9; for (let i = A.k; i < Math.min(P.length, A.k + 70); i++) vt = Math.min(vt, Math.sqrt(A.vmax[i] ** 2 + 2 * 1.2 * (i - A.k) * 4));
  A.left = A.cum[A.cum.length - 1] - A.cum[A.k]; vt = Math.min(vt, Math.sqrt(2 * 1.0 * Math.max(0, A.left - 5)));
  const fx = -Math.sin(CAR.yaw), fz = -Math.cos(CAR.yaw); for (const T of TRAFFIC) { if (!T.on) continue; const dx = T.x - CAR.x, dz = T.z - CAR.z, ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx); if (ahead > 0 && ahead < 45 && side < 2.4 && Math.cos(T.yaw - CAR.yaw) > 0.3) vt = Math.min(vt, Math.max(0, (ahead - 9) * 0.45)); }
  if (A.left < 7 && v < 0.4) { A.on = false; const P0 = A.dest; P0.seen = false; cardP = null; note(`You have arrived: <b>${P0.name}</b>. E to get out and walk about.`); return { thr: 0, brk: 1, steer: 0 }; }
  return { thr: clampN((vt - v) * 0.3, 0, 0.5), brk: clampN((v - vt) * 0.25, 0, 0.8), steer: clampN(delta / 0.62, -1, 1), analog: true, hand: false }; }
const NOTE = document.createElement("div"); NOTE.style.cssText = "position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:3;background:rgba(28,24,18,.88);color:#f4ead4;font:14px/1.45 -apple-system,sans-serif;padding:8px 14px;border-radius:8px;display:none;max-width:640px"; document.body.appendChild(NOTE);
let noteT = 0; function note(h, secs = 7) { NOTE.innerHTML = h; NOTE.style.display = "block"; noteT = secs; }

// ---------- on foot: walk about, get in and out of the car ----------
let MODE = "walk", WALKFAST = false, VRDEST = -1;
const ME = { x: 0, z: 0, y: 0, yaw: 0, pitch: 0 };
function collidePoint(P, r) { const set = BGRID.get(bgk(P.x, P.z)); if (set) for (const b of set) { const c = Math.cos(b.yaw), s = Math.sin(b.yaw), dx = P.x - b.x, dz = P.z - b.z, lu = dx * c - dz * s, lv = dx * s + dz * c, ou = b.L / 2 + r - Math.abs(lu), ov = b.W / 2 + r - Math.abs(lv);
    if (ou > 0 && ov > 0) { if (ou < ov) { const m = Math.sign(lu) * ou; P.x += m * c; P.z -= m * s; } else { const m = Math.sign(lv) * ov; P.x += m * s; P.z += m * c; } } }
  const c = Math.cos(CAR.yaw), s = Math.sin(CAR.yaw), dx = P.x - CAR.x, dz = P.z - CAR.z, lu = dx * c - dz * s, lv = dx * s + dz * c, ou = 0.95 + r - Math.abs(lu), ov = 2.45 + r - Math.abs(lv);   // the car itself
  if (ou > 0 && ov > 0) { if (ou < ov) { const m = Math.sign(lu) * ou; P.x += m * c; P.z -= m * s; } else { const m = Math.sign(lv) * ov; P.x += m * s; P.z += m * c; } } }
function stepWalk(dt, w) { const sp = (w.run ? 3.6 : 1.5) * (WALKFAST ? 9 : 1), yaw = w.dirYaw ?? ME.yaw, c = Math.cos(yaw), s = Math.sin(yaw);
  ME.x += (-s * w.f + c * w.r) * sp * dt; ME.z += (-c * w.f - s * w.r) * sp * dt; collidePoint(ME, 0.35);
  const g = ground(ME.x, ME.z); ME.y = ME.y ? lerpN(ME.y, g, 1 - Math.exp(-dt * 10)) : g; }
const CARTAG = new THREE.Sprite(new THREE.SpriteMaterial({ map: tagTex({ name: "Your car", sub: "walk up to it and press E (A in VR)", tag: "typical" }), depthTest: false, transparent: true, fog: false })); CARTAG.center.set(0.5, 0); CARTAG.renderOrder = 21; scene.add(CARTAG);
function startEngine() { sfx("eng_start", 0.8); setTimeout(() => { engineOn = true; }, 2400); }
let needRecenter = false;
function getIn() { if (Math.hypot(ME.x - CAR.x, ME.z - CAR.z) > 4.5) { note("Your car is " + Math.round(Math.hypot(ME.x - CAR.x, ME.z - CAR.z)) + " m away (it's the dark blue Ford; the map shows it as a small square)."); return; }
  MODE = "car"; lookYaw = 0; lookPitch = 0; sfx("door", 0.7); setTimeout(startEngine, 900); needRecenter = true; dash.visible = renderer.xr.isPresenting;
  note("In the car. Drive with W, A, S, D, or press J and pick a place to be driven there. E gets you out again."); }
function getOut() { if (Math.abs(CAR.v) > 1) { note("Stop the car first."); return; } AUTO.on = false; MODE = "walk"; engineOn = false; CAR.thr = 0; sfx("door", 0.7); chase = false;
  const [x, z] = carPoint(-1.9, -0.3); Object.assign(ME, { x, z, y: 0, yaw: CAR.yaw, pitch: 0 }); collidePoint(ME, 0.35); dash.visible = false; }

// ---------- the controls: keyboard and mouse, a gamepad, VR controllers ----------
const keys = {}, RATES = [[1, "real time"], [60, "a minute a second"], [600, "ten minutes a second"]]; let started = false, ready = false, chase = false, lookYaw = 0, lookPitch = 0, drag = null;
addEventListener("keydown", e => { if (e.repeat) return; keys[e.code] = true; const k = e.code; if (!started) return;
  if (k === "KeyE") MODE === "walk" ? getIn() : getOut();
  else if (k === "KeyC" && MODE === "car") chase = !chase; else if (k === "KeyL") tagsOn = !tagsOn; else if (k === "KeyH") { hudOn = !hudOn; HUD.style.display = hudOn ? "block" : "none"; } else if (k === "KeyM") { if (!mapOn) mapOn = true; else if (!mapBig) mapBig = true; else { mapOn = false; mapBig = false; } MAPC.style.display = mapOn ? "block" : "none"; }
  else if (k === "KeyT") rateI = (rateI + 1) % RATES.length; else if (k === "KeyF") { if (MODE === "car") CAR.fast = !CAR.fast; else WALKFAST = !WALKFAST; note(MODE === "car" ? (CAR.fast ? "<b>Fast mode</b>: four times the power. Not 1941 driving." : "Fast mode off.") : (WALKFAST ? "<b>Fast walking</b>: nine times walking speed. Not real." : "Fast walking off."), 4); }
  else if (k === "KeyG") { CAR.auto = !CAR.auto; note(CAR.auto ? "Gears change by themselves." : "You change gear: Z up, Q down.", 4); } else if (k === "KeyZ" && !CAR.auto && CAR.gear >= 1 && CAR.gear < 4) { CAR.gear = Math.max(2, CAR.gear + 1); CAR.shiftT = 0.6; sfx("shift"); } else if (k === "KeyQ" && !CAR.auto && CAR.gear > 2) { CAR.gear--; CAR.shiftT = 0.5; sfx("shift"); }
  else if (k === "KeyB" && MODE === "car") sfx("horn", 0.9); else if (k === "KeyJ") showList(); else if (k === "BracketRight") jump(1); else if (k === "BracketLeft") jump(-1); else if (k === "KeyR" && MODE === "car") { AUTO.on = false; placeOnRoad(CAR.x, CAR.z, ["hwy", "street", "road"]); } else if (k === "Escape") LIST.style.display = "none"; });
addEventListener("keyup", e => { keys[e.code] = false; });
renderer.domElement.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY }; start(); }); addEventListener("pointerup", () => drag = null);
addEventListener("pointermove", e => { if (!drag) return; const dx = (e.clientX - drag.x) * 0.004, dy = (e.clientY - drag.y) * 0.004; drag = { x: e.clientX, y: e.clientY };
  if (MODE === "walk") { ME.yaw -= dx; ME.pitch = clampN(ME.pitch - dy, -1.2, 1.2); } else { lookYaw = clampN(lookYaw - dx, -2.6, 2.6); lookPitch = clampN(lookPitch - dy, -0.9, 0.7); } });
const prevB = {};
function readInput(dt) { const inp = { thr: 0, brk: 0, steer: 0, hand: false, analog: false, f: 0, r: 0, run: false, any: false }, K = keys;
  const up = K.KeyW || K.ArrowUp, dn = K.KeyS || K.ArrowDown, lf = K.KeyA || K.ArrowLeft, rt = K.KeyD || K.ArrowRight;
  if (up) inp.thr = 1; if (dn) inp.brk = 1; if (lf) inp.steer += 1; if (rt) inp.steer -= 1; if (K.Space) inp.hand = true; inp.any = !!(up || dn || lf || rt);
  inp.f = (up ? 1 : 0) - (dn ? 1 : 0); inp.r = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0); inp.run = !!(K.ShiftLeft || K.ShiftRight); if (MODE === "walk") { if (K.ArrowLeft) ME.yaw += 1.6 * dt; if (K.ArrowRight) ME.yaw -= 1.6 * dt; }
  if (inp.run) inp.thr *= 0.5;   /* shift: gently */
  if (MODE === "car" && !lf && !rt) lookYaw *= Math.exp(-dt * (drag ? 0 : 0.6));
  for (const gp of navigator.getGamepads ? navigator.getGamepads() : []) { if (!gp || !gp.connected || gp.mapping !== "standard") continue; const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0; if (Math.abs(ax) > 0.12) { inp.steer = -ax; inp.analog = true; inp.r = ax; inp.any = true; } if (Math.abs(ay) > 0.12) { inp.f = -ay; inp.any = true; } if (gp.buttons[7]?.value > 0.1) { inp.thr = Math.max(inp.thr, gp.buttons[7].value); inp.any = true; } if (gp.buttons[6]?.value > 0.1) { inp.brk = Math.max(inp.brk, gp.buttons[6].value); inp.any = true; } if (MODE === "walk" && Math.abs(gp.axes[2] || 0) > 0.15) ME.yaw -= (gp.axes[2]) * 1.8 * dt; }
  const s = renderer.xr.getSession && renderer.xr.getSession(); if (s) for (const src of s.inputSources) { const gp = src.gamepad; if (!gp) continue; const h = src.handedness, b = i => gp.buttons[i] && gp.buttons[i].pressed, once = i => { const id = h + i, p = b(i), r = p && !prevB[id]; prevB[id] = p; return r; }, ax = gp.axes[2] || 0, ay = gp.axes[3] || 0;
    if (MODE === "walk") {
      if (h === "left") { if (Math.abs(ax) > 0.15 || Math.abs(ay) > 0.15) { inp.r = ax; inp.f = -ay; camera.getWorldDirection(_cd); inp.dirYaw = Math.atan2(-_cd.x, -_cd.z); } if (gp.buttons[0]?.value > 0.5) inp.run = true; if (once(4)) { WALKFAST = !WALKFAST; note(WALKFAST ? "Fast walking (not real)" : "Fast walking off", 3); } if (once(5)) rateI = (rateI + 1) % RATES.length; if (once(3)) tagsOn = !tagsOn; }
      if (h === "right") { const t = prevB.snap || 0; if (Math.abs(ax) > 0.7 && !t) { ME.yaw -= Math.sign(ax) * Math.PI / 6; prevB.snap = 1; } else if (Math.abs(ax) < 0.3) prevB.snap = 0; if (once(4)) getIn(); if (once(5)) jump(1); }
    } else {
      if (h === "right") { if ((gp.buttons[0]?.value || 0) > 0.05) { inp.thr = Math.max(inp.thr, gp.buttons[0].value); if (gp.buttons[0].value > 0.2) inp.any = true; } if (b(1)) inp.hand = true; if (once(4)) getOut(); if (once(5)) { VRDEST = (VRDEST + 1) % P41.length; hudT = 0; } if (once(3)) recenter(); }
      if (h === "left") { if ((gp.buttons[0]?.value || 0) > 0.05) { inp.brk = Math.max(inp.brk, gp.buttons[0].value); if (gp.buttons[0].value > 0.2) inp.any = true; } if (Math.abs(ax) > 0.15) { inp.steer = -ax; inp.any = true; } if (once(4)) { if (AUTO.on) { AUTO.on = false; note("You have the wheel.", 3); } else if (VRDEST >= 0) driveTo(P41[VRDEST]); else { VRDEST = 0; hudT = 0; } } if (once(5)) rateI = (rateI + 1) % RATES.length; if (once(3)) tagsOn = !tagsOn; if (once(1)) CAR.fast = !CAR.fast; } } }
  return inp; }
function recenter() { rig.position.set(SEAT.x - camera.position.x, SEAT.y - camera.position.y, SEAT.z - camera.position.z); }
function start() { if (started || !ready) return; started = true; document.getElementById("intro")?.classList.add("gone"); HUD.style.display = hudOn ? "block" : "none"; MAPC.style.display = mapOn ? "block" : "none";
  initSound(); const P = P41.find(P => P.id === "peters"); showCard(P); P.seen = true; cardT = 30; note("You are on foot beside your car at Peters. Walk with W A S D and drag to look; walk up to the car and press E to get in.", 12); }
const VRB = document.getElementById("vr");
if (navigator.xr && VRB) navigator.xr.isSessionSupported("immersive-vr").then(ok => { if (!ok) return; VRB.style.display = "block"; VRB.onclick = async () => { start(); const s = await navigator.xr.requestSession("immersive-vr", { optionalFeatures: ["local-floor"] }); try { renderer.xr.setReferenceSpaceType("local-floor"); await renderer.xr.setSession(s); } catch (e) { renderer.xr.setReferenceSpaceType("local"); await renderer.xr.setSession(s); } needRecenter = true; dash.visible = MODE === "car"; }; });
renderer.xr.addEventListener("sessionend", () => { dash.visible = false; vrPanel.visible = false; rig.position.set(0, 0, 0); });

// ---------- building it all, then the loop ----------
async function init() { const msg = document.querySelector("#intro .dim:last-child");
  [DEM.d14, DEM.d11, COVER] = await Promise.all([loadDem(DEM14), loadDem(DEM11), loadCover()]);
  buildCuts(); buildRoads(); buildGraph(); assignRoutes(); buildNet(); buildBuildings(); indexBuildings(); buildTower(); plantYards(); buildPoles(); buildSigns(); buildPlaces(); buildTrains();
  try { await loadCar(); } catch (e) { console.warn("car model", e); fallbackCar(); } buildTraffic(); buildMapImage();
  carBody.add(dash); dash.position.set(0.05, 1.02, -0.72); dash.rotation.x = -0.35; carBody.add(vrPanel); vrPanel.position.set(0, 1.45, -1.4);
  // the start: on foot at Peters, beside the car parked on the shoulder of Route 157, facing north up the bluff road towards the Glenwood area
  { const [px, pz] = toXZ(38.7428, -90.0022); placeOnRoad(px, pz, ["hwy"], toXZ(38.7613, -90.0084), 4.1); const [x, z] = carPoint(2.4, -1); Object.assign(ME, { x, z, yaw: CAR.yaw }); FOC.x = x; FOC.z = z; updateGround(true); fillTrees(); fillCorn(); fillFences(); }
  ready = true; if (msg) msg.textContent = "Ready. Click anywhere to begin."; }
const clock = new THREE.Clock(); let frameN = 0;
renderer.setAnimationLoop(() => { const dt = Math.min(clock.getDelta(), 0.05); frameN++; if (!ready) { renderer.render(scene, camera); return; }
  tHour += dt * RATES[rateI][0] / 3600; skyU.t.value += dt; if (noteT > 0 && (noteT -= dt) <= 0) NOTE.style.display = "none";
  const raw = started ? readInput(dt) : { thr: 0, brk: 0, steer: 0, f: 0, r: 0 };
  if (MODE === "car") { let inp = raw; if (AUTO.on) { if (raw.any) { AUTO.on = false; note("You have the wheel.", 3); } else inp = autoInput(); } if (!engineOn) inp = { ...inp, thr: 0 }; for (let k = 0; k < 2; k++) stepCar(dt / 2, inp); FOC.x = CAR.x; FOC.z = CAR.z; }
  else { CAR.gear = 2; CAR.v = 0; stepCar(dt, { thr: 0, brk: 0, steer: 0, hand: true }); CAR.v = 0; stepWalk(dt, raw); FOC.x = ME.x; FOC.z = ME.z; }
  updateGround(); if (Math.hypot(FOC.x - treeC[0], FOC.z - treeC[1]) > 45) fillTrees(); if (Math.hypot(FOC.x - cornC[0], FOC.z - cornC[1]) > 25) fillCorn(); if (Math.hypot(FOC.x - fenceC[0], FOC.z - fenceC[1]) > 35) fillFences();
  updateTraffic(dt); updateTrains(dt); updateSmoke(dt); updatePlaces(dt); updateSound(dt); if (started) updateHud(dt);
  { const d = Math.hypot(CAR.x - FOC.x, CAR.z - FOC.z); CARTAG.visible = MODE === "walk" && tagsOn && d > 6; if (CARTAG.visible) { const w = clampN(d * 0.05, 2.2, 30); CARTAG.scale.set(w, w * 0.215, 1); CARTAG.position.set(CAR.x, CAR.y + 2.2 + d * 0.01, CAR.z); } }
  // the camera. In the car it rides level with the road (the car body may pitch and roll a little, your view does not): easier on the stomach
  if (MODE === "walk") { if (rig.parent !== scene) scene.add(rig); rig.position.set(ME.x, ME.y, ME.z);
    if (renderer.xr.isPresenting) rig.rotation.set(0, ME.yaw, 0); else { rig.rotation.set(0, 0, 0); camera.position.set(0, 1.62, 0); camera.rotation.set(ME.pitch, ME.yaw, 0, "YXZ"); } }
  else if (renderer.xr.isPresenting) { if (rig.parent !== carG) { carG.add(rig); rig.rotation.set(0, 0, 0); needRecenter = true; } if (needRecenter && camera.position.lengthSq() > 0) { recenter(); needRecenter = false; } }
  else if (chase) { if (rig.parent !== scene) scene.add(rig); const bx = CAR.x + Math.sin(CAR.yaw) * 8, bz = CAR.z + Math.cos(CAR.yaw) * 8; rig.position.set(bx, Math.max(land(bx, bz), CAR.y) + 3, bz); rig.rotation.set(0, 0, 0); camera.position.set(0, 0, 0); camera.lookAt(CAR.x, CAR.y + 1.2, CAR.z); }
  else { if (rig.parent !== carG) carG.add(rig); rig.position.copy(SEAT); rig.rotation.set(0, 0, 0); camera.position.set(0, 0, 0); camera.rotation.set(lookPitch - 0.1, lookYaw, 0, "YXZ"); }
  const s = updateSky(); HEAD.intensity = NIGHT.value > 0.25 && MODE === "car" ? 60 * NIGHT.value : 0; sunL.position.set(FOC.x + s.x * 200, ground(FOC.x, FOC.z) + s.y * 200, FOC.z + s.z * 200); sunL.target.position.set(FOC.x, ground(FOC.x, FOC.z), FOC.z);
  renderer.render(scene, camera); });
init();
