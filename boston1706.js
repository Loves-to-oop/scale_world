// boston1706.js -- Boston, Massachusetts, on the Lord's Day, 17 January 1706 (6 January 1705/6 in the calendar then in use): the day Benjamin
// Franklin was born in Milk Street and carried across the street to be baptized at the South meetinghouse. Built into boston1706.html by build.py,
// after boston1706_data.js (the ground, streets and houses).
//
// What it rests on. The land: the 1630 shoreline (Leventhal Map & Education Center), today's elevations inside it, and the hills later cut down
// raised again to their recorded heights. The streets: those named by the selectmen in May 1708, on today's lines where they survive, traced off
// John Bonner's plan of 1722 where they are lost. The houses: where Bonner draws them, thinned to the smaller town of 1706. The buildings known
// one by one (the Town House from its 1657 contract, the meetinghouses, Peter Sergeant's brick house, the Howard house in Clark's Square that is
// now the Paul Revere House, Franklin's birthplace, the batteries, the beacon): from the records gathered in the research notes. The day: the
// Boston News-Letter of 7 January 1706 ("it begun to Snow on Saturday about noon, and there fell a pritty deal that night"); the Sabbath law of
// 1692; Sewall's diary; the Old South records. Each marked place says what is known, inferred or typical.
// What is reconstructed: the look of the ordinary houses (the usual forms of Boston then: two-storey timber houses with steep shingled roofs and
// central chimneys, some brick), the shapes of the hills between their recorded summits, trees, fences, the ships, and the weather that morning
// (only the snow of Saturday night is recorded).
const IS_HEADSET = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace("float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );", "float fogFactor = 1.0 - exp( - fogDensity * vFogDepth );");
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, IS_HEADSET ? 1 : 2)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95; renderer.xr.enabled = true;
renderer.shadowMap.enabled = !IS_HEADSET; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xa8b8c8);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.08, 20000);
const rig = new THREE.Group(); rig.add(camera); scene.add(rig);
addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clampN = THREE.MathUtils.clamp, sstep = (x, a, b) => { const t = clampN((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, lerpN = THREE.MathUtils.lerp, DEG = Math.PI / 180;
const LAT0 = 42.35717, LON0 = -71.05840, KX = Math.cos(LAT0 * DEG) * 111320, KZ = 111132;
const toXZ = (lat, lon) => [(lon - LON0) * KX, -(lat - LAT0) * KZ];
const flat = p => { const a = []; for (let i = 0; i < p.length; i += 2) a.push([p[i], p[i + 1]]); return a; };
function hash(i, j) { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + 982451653) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vn(x, z) { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz), a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function fbm(x, z, n = 4) { let s = 0, a = 0.5, w = 0; for (let k = 0; k < n; k++) { s += a * vn(x, z); w += a; x = x * 2.03 + 17.1; z = z * 2.03 + 9.3; a *= 0.5; } return s / w; }
const _cp = V3(0, 0, 0), _cd = V3(0, 0, 0);

// ---------- the ground: heights and land from the packed terrain (fine near the town, coarse for the harbour and the country round) ----------
function loadPng(D, f) { return new Promise(res => { const im = new Image(); im.onload = () => { const c = document.createElement("canvas"); c.width = D.w; c.height = D.h; const g = c.getContext("2d"); g.drawImage(im, 0, 0); res(f(g.getImageData(0, 0, D.w, D.h).data)); }; im.src = D.png; }); }
const loadTerrain = D => loadPng(D, px => { const H = new Float32Array(D.w * D.h), L = new Uint8Array(D.w * D.h); for (let i = 0; i < H.length; i++) { H[i] = (px[i * 4] * 256 + px[i * 4 + 1]) / 256 - 20; L[i] = px[i * 4 + 2] > 128 ? 1 : 0; } return { ...D, H, L }; });
const TER = { f: null, c: null };
function sampleT(D, x, z) { const fx = (x - D.x0) / D.d, fz = (z - D.z0) / D.d, i = Math.floor(fx), j = Math.floor(fz); if (i < 0 || j < 0 || i >= D.w - 1 || j >= D.h - 1) return null; const u = fx - i, v = fz - j, H = D.H, w = D.w;
  return (H[j * w + i] * (1 - u) + H[j * w + i + 1] * u) * (1 - v) + (H[(j + 1) * w + i] * (1 - u) + H[(j + 1) * w + i + 1] * u) * v; }
function terrainH(x, z) { const f = sampleT(TER.f, x, z); if (f !== null) { const e = Math.min(x - TER.f.x0, TER.f.x0 + TER.f.w * TER.f.d - x, z - TER.f.z0, TER.f.z0 + TER.f.h * TER.f.d - z); if (e > 80) return f; const c = sampleT(TER.c, x, z); return c === null ? f : lerpN(c, f, e / 80); } const c = sampleT(TER.c, x, z); return c === null ? -5 : c; }
function isLand(x, z) { for (const D of [TER.f, TER.c]) { const i = Math.round((x - D.x0) / D.d), j = Math.round((z - D.z0) / D.d); if (i >= 0 && j >= 0 && i < D.w && j < D.h) return D.L[j * D.w + i] === 1; } return false; }
function land(x, z) { return terrainH(x, z) + 0.25 * (fbm(x / 23, z / 23, 3) - 0.5); }

// ---------- the streets: an index for "what is under you", the ground levelled across each street ----------
const SEG = new Map(), segKey = (x, z) => Math.floor(x / 30) * 100000 + Math.floor(z / 30);
const SW = { main: 8.5, street: 6.5, lane: 4, square: 14 };
const STREETS = [];
function indexStreet(P, kind, ref) { const hw = SW[kind] / 2, o = hw + 6; for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 20), keys = new Set();
    for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; for (const [dx, dz] of [[0, 0], [o, 0], [-o, 0], [0, o], [0, -o]]) keys.add(segKey(x + dx, z + dz)); }
    const s = { ax, az, bx, bz, hw, kind, ref }; for (const k of keys) { if (!SEG.has(k)) SEG.set(k, []); SEG.get(k).push(s); } } }
function streetNear(x, z, maxd = 1e9) { const L = SEG.get(segKey(x, z)); let best = null, bd = maxd; if (!L) return null;
  for (const s of L) { const dx = s.bx - s.ax, dz = s.bz - s.az, t = clampN(((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz + 1e-9), 0, 1), px = s.ax + dx * t, pz = s.az + dz * t, d = Math.hypot(x - px, z - pz) - s.hw; if (d < bd) { bd = d; best = { d, s, x: px, z: pz, ref: s.ref, kind: s.kind }; } } return best; }
function ground(x, z) { let h = land(x, z); const r = streetNear(x, z, 3); if (r) h = lerpN(h, terrainH(r.x, r.z), sstep(r.d, 3, 0)); if (CREEK.length && !(r && r.d < 0.5)) { const c = creekNear(x, z); if (c < 7) h = lerpN(h, -0.7, sstep(c, 7, 4.2)); } return h; }

// ---------- the sky: 17 January 1706 (Gregorian), Boston. Sunrise about 7:16, sunset about 4:44 local apparent time; noon sun about 27 degrees ----------
const LATR = LAT0 * DEG, DECL = -20.9 * DEG; let tHour = 9.1, rateI = 0;
function sunDir(h) { const H = (h - 12) * 15 * DEG, alt = Math.asin(Math.sin(LATR) * Math.sin(DECL) + Math.cos(LATR) * Math.cos(DECL) * Math.cos(H)), az = Math.atan2(-Math.sin(H) * Math.cos(DECL), Math.cos(LATR) * Math.sin(DECL) - Math.sin(LATR) * Math.cos(DECL) * Math.cos(H)); return V3(Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt)); }
const SKYR = 15000, SKY = new THREE.Group(); scene.add(SKY); const skyU = { sun: { value: V3(0, 1, 0) }, t: { value: 0 } };
SKY.add(new THREE.Mesh(new THREE.SphereGeometry(SKYR, 40, 20), new THREE.ShaderMaterial({ uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform vec3 sun; uniform float t; varying vec3 vD;
    float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
    float fb(vec2 p){ float s = 0.0, a = 0.5; for (int k = 0; k < 5; k++){ s += a * n2(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
    void main(){ vec3 d = normalize(vD); float el = max(d.y, 0.0), mu = dot(d, sun), sEl = sun.y;
      vec3 zen = vec3(0.36, 0.5, 0.72), hor = vec3(0.82, 0.84, 0.86), c = mix(hor, zen, pow(smoothstep(0.0, 0.6, el), 0.6));
      c += vec3(1.0, 0.92, 0.8) * (pow(max(mu, 0.0), 8.0) * 0.25 + pow(max(mu, 0.0), 300.0) * 2.0);
      float low = 1.0 - smoothstep(0.0, 0.3, sEl); c = mix(c, vec3(0.95, 0.66, 0.42) * (0.6 + 0.6 * pow(max(mu, 0.0), 3.0)), low * smoothstep(0.35, 0.0, el) * 0.8);
      if (d.y > 0.02) { vec2 p = d.xz / (d.y + 0.08) * 1.3 + vec2(t * 0.003, t * 0.001); float cl = smoothstep(0.48, 0.75, fb(p)) * smoothstep(0.02, 0.18, d.y);
        vec3 cc = mix(vec3(0.66, 0.68, 0.72), vec3(0.98, 0.97, 0.95), 0.5 + 0.5 * mu) * mix(0.3, 1.0, smoothstep(-0.1, 0.25, sEl)); c = mix(c, cc, cl * 0.92); }
      float day = smoothstep(-0.12, 0.1, sEl); c = mix(vec3(0.012, 0.018, 0.035), c, day);
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })));
const SUND = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), new THREE.MeshBasicMaterial({ color: 0xfffff0, fog: false })); SKY.add(SUND);
const sunL = new THREE.DirectionalLight(0xfff0e0, 2.6); sunL.castShadow = true; sunL.shadow.mapSize.set(2048, 2048); Object.assign(sunL.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 400 }); sunL.shadow.bias = -0.0005; scene.add(sunL, sunL.target);
const ambL = new THREE.HemisphereLight(0xc8d8f0, 0xb0b0b8, 1.1); scene.add(ambL);
scene.fog = new THREE.FogExp2(0xc8d0d8, 1 / 5000);
const NIGHT = { value: 0 };
function updateSky() { const s = sunDir(tHour), day = sstep(s.y, -0.12, 0.12); skyU.sun.value.copy(s); SKY.position.copy(camera.getWorldPosition(_cp)); SUND.position.copy(s).multiplyScalar(SKYR * 0.9); SUND.scale.setScalar(SKYR * 0.9 * 0.0047); SUND.visible = s.y > -0.02;
  sunL.intensity = 2.6 * sstep(s.y, -0.02, 0.15); sunL.color.setRGB(1, 0.78 + 0.18 * sstep(s.y, 0, 0.35), 0.6 + 0.32 * sstep(s.y, 0, 0.35)); ambL.intensity = 0.05 + 1.05 * day; scene.fog.color.setRGB(0.8, 0.83, 0.86).multiplyScalar(0.04 + 0.96 * day); NIGHT.value = 1 - day; return s; }

// ---------- the ground mesh: nested grids round you, coloured by the snow of Saturday night, trodden in the streets, mud on the shore ----------
const noiseT = (() => { const N = 256, d = new Uint8Array(N * N * 4), lat = (seed, f) => { const g = new Float32Array(f * f); for (let i = 0; i < f * f; i++) g[i] = hash(i + seed * 7919, seed); return g; };
  const vnw = (g, f, x, y) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), at = (a, b) => g[((b % f + f) % f) * f + ((a % f + f) % f)]; return lerpN(lerpN(at(i, j), at(i + 1, j), u), lerpN(at(i, j + 1), at(i + 1, j + 1), u), v); };
  const oct = [4, 8, 16, 32, 64].map((f, k) => [f, lat(k + 1, f)]), g2 = lat(30, 64);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let a = 0, w = 0, amp = 1; for (const [f, g] of oct) { a += amp * vnw(g, f, x / N * f, y / N * f); w += amp; amp *= 0.55; } a /= w; const o = (y * N + x) * 4; d[o] = a * 255; d[o + 1] = Math.pow(vnw(g2, 64, x / N * 64, y / N * 64), 3) * 255; d[o + 2] = hash(x + 5, y) * 255; d[o + 3] = hash(x, y + 999) * 255; }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; })();
const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
groundMat.onBeforeCompile = sh => { sh.uniforms.nTex = { value: noiseT };
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP;").replace("#include <fog_vertex>", "#include <fog_vertex>\nvWP = (modelMatrix * vec4(position, 1.0)).xyz;");
  sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D nTex; varying vec3 vWP;")
  .replace("#include <color_fragment>", `#include <color_fragment>
  vec2 wp = vWP.xz; float dist = length(vWP - cameraPosition), near = 1.0 - smoothstep(15.0, 160.0, dist), fine = 1.0 - smoothstep(2.0, 20.0, dist);
  vec4 n1 = texture2D(nTex, wp / 17.0), n2 = texture2D(nTex, wp / 3.1), n3 = texture2D(nTex, wp / 0.7);
  float snowy = smoothstep(0.55, 0.8, diffuseColor.b);   /* how much of this is snow (snow is bluish white) */
  vec3 col = diffuseColor.rgb * (0.94 + 0.08 * n1.r) * mix(1.0, 0.93 + 0.1 * n2.r, near);
  col = mix(col, col * (0.9 + 0.14 * n3.g), fine * (1.0 - snowy));
  col += vec3(0.25) * snowy * fine * step(0.985, n3.b) * step(0.6, n3.a);   /* the sparkle of new snow */
  diffuseColor.rgb = col;`); };
const GC = { snow: new THREE.Color("#eef1f6"), snow2: new THREE.Color("#e2e7ef"), trod: new THREE.Color("#a49886"), rut: new THREE.Color("#7c7266"), mud: new THREE.Color("#4a443c"), shore: new THREE.Color("#8a8276"), bed: new THREE.Color("#3a3c38") };
const _c = new THREE.Color();
function groundColor(x, z, h, out) { let c;
  if (h < -0.2) c = _c.copy(GC.bed);
  else if (h < 0.9) c = _c.copy(GC.mud).lerp(GC.shore, clampN((h + 0.2) / 1.1, 0, 1)).lerp(GC.snow2, sstep(h, 0.5, 0.9) * 0.6);
  else { c = _c.copy(GC.snow).lerp(GC.snow2, fbm(x / 40, z / 40, 3)); const r = streetNear(x, z, 1.5);
    if (r) { const a = sstep(r.d, 1.5, -1.0), rx = (x - r.x), rz = (z - r.z), dd = Math.hypot(rx, rz) / Math.max(1, r.s.hw), ruts = 0.5 + 0.5 * Math.cos(dd * 5.2 + fbm(x / 3, z / 3, 2) * 2);
      c.lerp(GC.trod, a * (r.kind === "lane" ? 0.55 : 0.85)).lerp(GC.rut, a * ruts * (r.kind === "main" ? 0.35 : 0.18)); } }
  out[0] = c.r; out[1] = c.g; out[2] = c.b; }
const FOC = { x: 0, z: 0 };
function grid(size, n, drop, level) { const g = new THREE.PlaneGeometry(size, size, n, n).rotateX(-Math.PI / 2); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
  const m = new THREE.Mesh(g, groundMat); m.frustumCulled = false; m.receiveShadow = true; m.userData = { size, n, drop, level, cx: 1e12, cz: 1e12, inner: null }; scene.add(m); return m; }
const GRIDS = IS_HEADSET ? [grid(120, 60, 0, 0), grid(700, 90, 0.25, 1), grid(3600, 90, 1.5, 2), grid(20000, 60, 6, 3)] : [grid(140, 90, 0, 0), grid(800, 120, 0.25, 1), grid(4000, 120, 1.5, 2), grid(20000, 80, 6, 3)];
for (let i = 1; i < GRIDS.length; i++) GRIDS[i].userData.inner = GRIDS[i - 1];
function fillGrid(m) { const { size, n, drop, inner, level } = m.userData, p = m.geometry.attributes.position, col = m.geometry.attributes.color, step = size / n, c3 = [0, 0, 0];
  const ox = Math.round(FOC.x / step) * step, oz = Math.round(FOC.z / step) * step; m.userData.cx = FOC.x; m.userData.cz = FOC.z; m.position.set(ox, 0, oz);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) + ox, z = p.getZ(i) + oz, h = level <= 1 ? ground(x, z) : terrainH(x, z); groundColor(x, z, h, c3);
    let y = h - drop; if (inner) { const ih = inner.userData.size / 2 - inner.userData.size / inner.userData.n * 2; if (Math.abs(x - inner.userData.ox) < ih && Math.abs(z - inner.userData.oz) < ih) y -= 3 + drop * 4; }
    p.setY(i, y); col.setXYZ(i, c3[0], c3[1], c3[2]); }
  m.userData.ox = ox; m.userData.oz = oz; p.needsUpdate = col.needsUpdate = true; m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere(); }
function updateGround(force = false) { for (const m of GRIDS) if (force || Math.hypot(FOC.x - m.userData.cx, FOC.z - m.userData.cz) > m.userData.size * (m.userData.level === 0 ? 0.1 : 0.07)) { fillGrid(m); if (!force) return; } }

// ---------- the harbour, the Back Bay and the Mill Pond: grey winter water with the sky in it; a little ice along the shores ----------
const WATER = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000, 1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x66767e, roughness: 0.22, metalness: 0.15, transparent: true, opacity: 0.94 }));
WATER.material.onBeforeCompile = sh => { sh.uniforms.nTex = { value: noiseT }; sh.uniforms.t = skyU.t;
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP;").replace("#include <fog_vertex>", "#include <fog_vertex>\nvWP = (modelMatrix * vec4(position, 1.0)).xyz;");
  sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D nTex; uniform float t; varying vec3 vWP;").replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
    { vec2 p = vWP.xz; float a = texture2D(nTex, p / 9.0 + vec2(t * 0.006, t * 0.004)).r - 0.5, b = texture2D(nTex, p / 3.3 - vec2(t * 0.011, 0.0)).g - 0.5; normal = normalize(normal + (viewMatrix * vec4(a * 0.35 + b * 0.2, 0.0, b * 0.35 - a * 0.15, 0.0)).xyz); }`); };
WATER.position.y = 0.0; scene.add(WATER);

// ---------- buildings: an instanced kit (walls with their windows drawn by the shader from each wall's real size; roofs under snow; chimneys) ----------
const WORLD = new THREE.Group(); scene.add(WORLD);
const UNIT = { box: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0) };
const prism = top => { const g = new THREE.BufferGeometry(), v = [-0.5, 0, -0.5, 0.5, 0, -0.5, top, 1, -0.5, -0.5, 0, 0.5, 0.5, 0, 0.5, top, 1, 0.5]; const tri = [0, 2, 1, 3, 4, 5, 0, 3, 5, 0, 5, 2, 1, 2, 5, 1, 5, 4]; g.setAttribute("position", new THREE.Float32BufferAttribute(tri.flatMap(i => v.slice(i * 3, i * 3 + 3)), 3)); g.computeVertexNormals(); return g; };
UNIT.gable = prism(0); UNIT.salt = prism(-0.22); UNIT.shed = (() => { const g = new THREE.BufferGeometry(), v = [-0.5, 0, -0.5, 0.5, 0, -0.5, -0.5, 1, -0.5, -0.5, 0, 0.5, 0.5, 0, 0.5, -0.5, 1, 0.5]; const tri = [0, 2, 1, 3, 4, 5, 0, 3, 5, 0, 5, 2, 1, 2, 5, 1, 5, 4]; g.setAttribute("position", new THREE.Float32BufferAttribute(tri.flatMap(i => v.slice(i * 3, i * 3 + 3)), 3)); g.computeVertexNormals(); return g; })();
UNIT.hip = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).translate(0, 0.5, 0);
UNIT.cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 10).translate(0, 0.5, 0); UNIT.cone = new THREE.ConeGeometry(0.5, 1, 8).translate(0, 0.5, 0);
// walls: clapboards (or brick courses), small casement windows with leaded diamond panes, a plank door on the street front
const wallMat = (kind) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.9 }); m.customProgramCacheKey = () => "bwall" + kind; m.onBeforeCompile = sh => { sh.uniforms.night = NIGHT;
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vL; varying vec3 vN;").replace("#include <begin_vertex>", `#include <begin_vertex>
    vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vL = position * sc; vN = normal;`);
  sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float night; varying vec3 vL; varying vec3 vN;").replace("#include <color_fragment>", `#include <color_fragment>
    float along = abs(vN.x) > 0.5 ? vL.z : vL.x; float side = abs(vN.y) < 0.5 ? 1.0 : 0.0; float hgt = vL.y;
    ${kind === "brick" ? "diffuseColor.rgb *= 1.0 - 0.1 * side * step(0.85, fract(hgt / 0.075)) - 0.06 * side * step(0.9, fract(along / 0.23 + 0.5 * step(0.5, fract(hgt / 0.15))));"
      : kind === "plain" ? "" : "diffuseColor.rgb *= 1.0 - 0.13 * side * smoothstep(0.75, 1.0, fract(hgt / 0.13)); diffuseColor.rgb *= 0.92 + 0.1 * side * fract(sin(floor(hgt / 0.13) * 91.7 + floor(along / 3.1) * 17.3) * 437.5);"}
    ${kind === "plain" ? "" : `float bay = fract(along / 3.0 + 0.5), fl = fract((hgt - 0.7) / 2.7), up = step(0.7, hgt);
    float w = side * up * step(0.41, bay) * step(bay, 0.59) * step(0.26, fl) * step(fl, 0.56);
    float frame = side * up * step(0.39, bay) * step(bay, 0.61) * step(0.23, fl) * step(fl, 0.59) * (1.0 - w);
    vec2 q = vec2(along * 7.0 + hgt * 7.0, along * 7.0 - hgt * 7.0); float lead = max(step(0.88, fract(q.x)), step(0.88, fract(q.y)));
    vec3 glass = mix(vec3(0.16, 0.19, 0.22), vec3(0.38, 0.42, 0.46), smoothstep(0.2, 0.6, fl)) * (1.0 - 0.6 * lead) + vec3(1.0, 0.72, 0.35) * night * 0.8 * step(0.6, fract(sin(dot(floor(vec2(along / 3.0, hgt / 2.7)), vec2(12.9, 78.2))) * 437.5));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.27, 0.22), frame); diffuseColor.rgb = mix(diffuseColor.rgb, glass, w);`}`); }; return m; };
// roofs: wooden shingles under the snow of Saturday night; the shingles show at the eaves and where the snow has slid
const ROOFM = new THREE.MeshStandardMaterial({ roughness: 0.75 }); ROOFM.customProgramCacheKey = () => "broof";
ROOFM.onBeforeCompile = sh => { sh.uniforms.nTex = { value: noiseT };
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vL; varying vec3 vW;").replace("#include <begin_vertex>", `#include <begin_vertex>
    vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vL = position * sc;`).replace("#include <fog_vertex>", "#include <fog_vertex>\nvW = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;");
  sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D nTex; varying vec3 vL; varying vec3 vW;").replace("#include <color_fragment>", `#include <color_fragment>
    float n = texture2D(nTex, vW.xz / 3.7).r, eave = 1.0 - smoothstep(0.12, 0.35 + 0.2 * n, vL.y);
    vec3 shingle = mix(vec3(0.3, 0.27, 0.24), vec3(0.42, 0.37, 0.32), texture2D(nTex, vW.xz * 1.7).g) * (0.85 + 0.15 * step(0.5, fract(vL.y * 5.0)));
    vec3 snow = vec3(0.93, 0.95, 0.98) * (0.92 + 0.08 * n);
    diffuseColor.rgb = mix(snow, shingle, clamp(eave * 0.85 + step(0.92, n) * 0.5, 0.0, 1.0) * diffuseColor.r);`); };
const BMAT = { clap: wallMat("clap"), brick: wallMat("brick"), plain: wallMat("plain"), roof: ROOFM, dark: new THREE.MeshStandardMaterial({ roughness: 0.9 }), stone: new THREE.MeshStandardMaterial({ color: 0x7a766e, roughness: 0.95 }) };
function inst(geo, mat, list, shadow = true) { const M = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
  list.forEach((it, i) => { q.setFromAxisAngle(V3(0, 1, 0), it.yaw || 0); m4.compose(V3(it.x, it.y, it.z), q, V3(it.sx, it.sy, it.sz)); M.setMatrixAt(i, m4); M.setColorAt(i, col.set(it.col || "#ffffff")); }); M.count = list.length; M.castShadow = shadow; M.receiveShadow = true; WORLD.add(M); return M; }
const K = { clap: [], brick: [], plain: [], gable: [], salt: [], shed: [], hip: [], chim: [], dark: [], stone: [], cyl: [], cone: [] };
const BL = [];   // footprints, for collisions: { x, z, L, W, yaw }
const OCC = new Set(), occK = (x, z) => Math.floor(x / 3) * 100000 + Math.floor(z / 3);
function occupy(x, z, L, W, yaw, pad = 1) { const c = Math.cos(yaw), s = Math.sin(yaw); for (let u = -L / 2 - pad; u <= L / 2 + pad; u += 2) for (let v = -W / 2 - pad; v <= W / 2 + pad; v += 2) OCC.add(occK(x + u * c + v * s, z - u * s + v * c)); }
const isOcc = (x, z) => OCC.has(occK(x, z));
function baseY(x, z, L, W, yaw) { const c = Math.cos(yaw), s = Math.sin(yaw); let lo = Infinity, hi = -Infinity; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) { const h = ground(x + u * L / 2 * c + v * W / 2 * s, z - u * L / 2 * s + v * W / 2 * c); lo = Math.min(lo, h); hi = Math.max(hi, h); } return [lo, hi]; }
// a house: L along the street (local x), W deep; storeys of 2.7 m; roof ridge along the street or gable to the street
function house(x, z, L, W, yaw, o) { const [lo, hi] = baseY(x, z, L, W, yaw), c = Math.cos(yaw), s = Math.sin(yaw), wall = o.storeys * 2.7 + 0.3 + (hi - lo), kind = o.brick ? "brick" : o.plain ? "plain" : "clap";
  K[kind].push({ x, y: lo - 0.3, z, sx: L, sy: wall + 0.3, sz: W, yaw, col: o.col });
  const top = lo + wall, pitch = o.pitch || 0.62;
  if (o.gableFront) K.gable.push({ x, y: top, z, sx: L + 0.3, sy: L * pitch, sz: W + 0.5, yaw, col: "#ffffff" });           /* ridge runs back from the street */
  else K[o.salt ? "salt" : "gable"].push({ x, y: top, z, sx: W + 0.5, sy: W * pitch, sz: L + 0.3, yaw: yaw + Math.PI / 2, col: "#ffffff" });
  const F = o.front || 1; if (o.jetty) K[kind].push({ x: x + s * 0.2 * F, y: lo + 2.9 + (hi - lo), z: z + c * 0.2 * F, sx: L + 0.02, sy: wall - 2.9 - (hi - lo) - 0.02, sz: W + 0.5, yaw, col: o.col });   /* the upper storey jettied out over the street */
  if (o.leanto) { const d = 3.2, bx = x - s * (W / 2 + d / 2) * F, bz = z - c * (W / 2 + d / 2) * F; K[kind].push({ x: bx, y: lo - 0.3, z: bz, sx: L * 0.92, sy: 2.6 + (hi - lo), sz: d, yaw, col: o.col }); K.shed.push({ x: bx, y: lo + 2.3 + (hi - lo), z: bz, sx: d + 0.3, sy: 1.9, sz: L * 0.92, yaw: yaw + (F > 0 ? Math.PI / 2 : -Math.PI / 2), col: "#ffffff" }); }
  const ch = o.chimneys || 1; for (let k = 0; k < ch; k++) { const u = ch === 1 ? (hash(Math.round(x * 3), 5) - 0.5) * L * 0.25 : (k ? 1 : -1) * (L / 2 - 0.6); K.chim.push({ x: x + u * c, y: top - 1, z: z - u * s, sx: ch === 1 ? 1.3 : 0.9, sy: (o.gableFront ? L : W) * pitch + 2.2, sz: ch === 1 ? 1.7 : 1.2, yaw, col: "#7a4a3a" }); if (CHIMNEYS.length < 4000) CHIMNEYS.push([x + u * c, top + (o.gableFront ? L : W) * pitch + 1.2, z - u * s]); }
  BL.push({ x, z, L, W, yaw }); if (o.leanto) BL.push({ x: x - s * (W / 2 + 1.6) * F, z: z - c * (W / 2 + 1.6) * F, L: L * 0.92, W: 3.2, yaw }); occupy(x, z, L, W, yaw); return top; }
const CHIMNEYS = [];
const CLAP = ["#6c6156", "#776a5c", "#5f574f", "#847664", "#6a5e52", "#7e7262", "#5a5048", "#8a7c68"], OCHRE = ["#7a3e2e", "#6e4030"], BRICKC = ["#8a4a38", "#7e4432", "#94563e", "#7a4a3a"];

// ---------- the buildings known one by one ----------
const LL = (la, lo) => toXZ(la, lo);
function streetYaw(x, z) { const r = streetNear(x, z, 80); return r ? -Math.atan2(r.s.bz - r.s.az, r.s.bx - r.s.ax) : 0; }
function frontOf(x, z, yaw) { const r = streetNear(x, z, 80); if (!r) return 1; return ((r.x - x) * Math.sin(yaw) + (r.z - z) * Math.cos(yaw)) >= 0 ? 1 : -1; }
const LM = [], KNOWN = {}, HOMES = [];   // HOMES: the houses on the streets, where the people walking to meeting come from   // the landmarks: { id, x, z, r } (the generic houses keep clear of them)
const P = (x, z, ux, uz) => [x, z];
// a local frame: u along, v across (yaw like the houses)
const at = (x, z, yaw, u, v) => [x + u * Math.cos(yaw) + v * Math.sin(yaw), z - u * Math.sin(yaw) + v * Math.cos(yaw)];
const WOOD = "#6a5e52", CEDAR = "#7a6c5c", DARKW = "#4a4038";
function meetinghouse(id, la, lo, L, W, wallH, o) { const [x, z] = LL(la, lo), yaw = o.yaw ?? streetYaw(x, z), [lo_, hi] = baseY(x, z, L, W, yaw);
  K.clap.push({ x, y: lo_ - 0.3, z, sx: L, sy: wallH + 0.3 + hi - lo_, sz: W, yaw, col: o.col || CEDAR }); const top = hi + wallH;
  K[o.hip ? "hip" : "gable"].push(o.hip ? { x, y: top, z, sx: L + 0.6, sy: W * 0.45, sz: W + 0.6, yaw, col: "#ffffff" } : { x, y: top, z, sx: W + 0.6, sy: W * 0.5, sz: L + 0.6, yaw: yaw + Math.PI / 2, col: "#ffffff" });
  if (o.tower) { const [tx, tz] = at(x, z, yaw, (L / 2 + 2.6) * o.tower, 0), th = o.towerH || 16; K.clap.push({ x: tx, y: lo_ - 0.3, z: tz, sx: 5.2, sy: th + (hi - lo_), sz: 5.2, yaw, col: o.col || CEDAR });
    K.dark.push({ x: tx, y: hi + th, z: tz, sx: 4.2, sy: 3.2, sz: 4.2, yaw, col: DARKW }); K.hip.push({ x: tx, y: hi + th + 3.2, z: tz, sx: 5, sy: 0.9, sz: 5, yaw, col: "#ffffff" });
    K.cone.push({ x: tx, y: hi + th + 3.9, z: tz, sx: 2.2, sy: o.spire || 9, sz: 2.2, yaw, col: "#3a3a3c" }); BL.push({ x: tx, z: tz, L: 5.2, W: 5.2, yaw }); }
  if (o.cupola) { K.dark.push({ x, y: top + W * 0.5 - 0.6, z, sx: 2.4, sy: 2.4, sz: 2.4, yaw, col: DARKW }); K.cone.push({ x, y: top + W * 0.5 + 1.8, z, sx: 3, sy: 2.6, sz: 3, yaw, col: "#3a3a3c" }); }
  for (const [u, v] of o.porches || []) { const [px, pz] = at(x, z, yaw, u * (L / 2 + 1.6), v * (W / 2 + 1.6)), py = yaw + (u ? 0 : Math.PI / 2); K.clap.push({ x: px, y: lo_ - 0.3, z: pz, sx: 3.2, sy: 3.4 + hi - lo_, sz: 3.2, yaw: py, col: o.col || CEDAR }); K.gable.push({ x: px, y: hi + 3.1, z: pz, sx: 3.6, sy: 1.8, sz: 3.6, yaw: py, col: "#ffffff" }); }
  BL.push({ x, z, L, W, yaw }); occupy(x, z, L + 6, W + 6, yaw, 2); LM.push({ id, x, z, r: Math.max(L, W) }); MH[id] = { x, z, yaw, L, W, porches: o.porches || [] }; return { x, z, yaw, top }; }
const MH = {};   // the meetinghouses, for the people walking to them
function buildLandmarks() {
  // the Town House (Thomas Joy and Bartholomew Bernad, contract of 1 August 1657): 66 by 36 ft on 21 posts 10 ft high, jettied 3 ft all round,
  // a storey and a half with three gables a side, a walk on the roof 14-15 ft wide with two turrets and turned balusters; plank walls; shingles
  { const [x, z] = LL(42.35875, -71.05747), yaw = streetYaw(x, z), L = 20.1, W = 11.0, [lo] = baseY(x, z, L, W, yaw), y0 = lo + 3.05;
    for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) { const [px, pz] = at(x, z, yaw, -L / 2 + i * L / 6, -W / 2 + j * W / 2); K.dark.push({ x: px, y: lo - 0.2, z: pz, sx: 0.36, sy: 3.3, sz: 0.36, yaw, col: DARKW }); K.stone.push({ x: px, y: lo - 0.2, z: pz, sx: 0.6, sy: 0.45, sz: 0.6, yaw }); }
    K.clap.push({ x, y: y0, z, sx: L + 1.8, sy: 3.4, sz: W + 1.8, yaw, col: "#6e6254" }); K.gable.push({ x, y: y0 + 3.4, z, sx: W + 2.2, sy: 3.1, sz: L + 2.2, yaw: yaw + Math.PI / 2, col: "#ffffff" });
    for (const v of [-1, 1]) for (const u of [-1, 0, 1]) { const [gx, gz] = at(x, z, yaw, u * 6.2, v * (W / 2 + 0.2)); K.clap.push({ x: gx, y: y0 + 3.4, z: gz, sx: 3.6, sy: 1.5, sz: 4.2, yaw, col: "#6e6254" }); K.gable.push({ x: gx, y: y0 + 4.9, z: gz, sx: 3.8, sy: 2.1, sz: 4.4, yaw, col: "#ffffff" }); }
    K.dark.push({ x, y: y0 + 6.2, z, sx: L - 2, sy: 0.25, sz: 4.4, yaw, col: "#5a5048" });   /* the walk on the roof */
    for (const s of [-1, 1]) { K.dark.push({ x: at(x, z, yaw, 0, s * 2.15)[0], y: y0 + 6.45, z: at(x, z, yaw, 0, s * 2.15)[1], sx: L - 2, sy: 0.7, sz: 0.12, yaw, col: "#5a5048" });
      const [tx, tz] = at(x, z, yaw, s * (L / 2 - 2.2), 0); K.clap.push({ x: tx, y: y0 + 6.3, z: tz, sx: 2.6, sy: 2.6, sz: 2.6, yaw, col: "#6e6254" }); K.cone.push({ x: tx, y: y0 + 8.9, z: tz, sx: 3.2, sy: 2.4, sz: 3.2, yaw, col: "#3a3a3c" }); }
    BL.push({ x, z, L: 1, W: 1, yaw }); occupy(x, z, L + 4, W + 4, yaw, 1); LM.push({ id: "townhouse", x, z, r: 16 }); }
  // the South meetinghouse (1669): timber, with steeple, bell, galleries and three porches; 75 x 51 ft when pulled down in 1729 (its 1706 size unknown)
  meetinghouse("oldsouth", 42.35700, -71.05842, 22.9, 15.5, 8.2, { tower: -1, towerH: 15, spire: 11, porches: [[1, 0], [0, 1], [0, -1]] });
  meetinghouse("firstchurch", 42.35860, -71.05830, 18, 14, 7, { cupola: true, hip: true });                   // the Old Meeting House, 1640
  meetinghouse("northchurch", 42.36408, -71.05398, 20, 16, 7.5, { cupola: true });                            // the Mathers' church, rebuilt 1677
  meetinghouse("brattle", 42.36030, -71.05790, 20, 14, 7.5, { tower: 1, towerH: 13, spire: 7, col: "#85786a" });   // 1699, never painted
  meetinghouse("queenschapel", 42.35810, -71.06010, 16.5, 11, 7, { tower: -1, towerH: 11, spire: 8, col: "#7e7264" });   // 1688-89, small and wooden
  meetinghouse("quakers", 42.36040, -71.05820, 7.3, 6.1, 4, { });                                           // brick, 24 x 20 ft (drawn in timber's place here: small)
  meetinghouse("baptists", 42.3634, -71.0563, 12, 10, 5.5, { });
  meetinghouse("latinschool", 42.35795, -71.05975, 12.2, 7.6, 4.6, { cupola: true, col: "#766a5c" });        // 1704, 40 x 25 ft
  // houses known one by one
  const known = (id, la, lo, L, W, o) => { const [x, z] = LL(la, lo), yaw = streetYaw(x, z); house(x, z, L, W, yaw, { front: frontOf(x, z, yaw), ...o }); LM.push({ id, x, z, r: Math.max(L, W) }); KNOWN[id] = { x, z, w: L, d: W, yaw }; return [x, z, yaw]; };
  known("franklin", 42.35668, -71.05835, 6.1, 6.2, { storeys: 2, gableFront: true, pitch: 1.05, jetty: true, leanto: true, col: "#6e6256" });   // Josiah Franklin's house: 20 ft on the street, 3 storeys with the attic gable to the street, lean-to kitchen behind
  known("sergeant", 42.3571, -71.0597, 17, 12, { storeys: 3, brick: true, chimneys: 2, col: "#8a4a38", pitch: 0.55 });   // Peter Sergeant's brick house, 1679
  known("howard", 42.36375, -71.05367, 10.5, 8.5, { storeys: 2, jetty: true, pitch: 0.95, col: "#5e554c" });           // Robert Howard's house (the Paul Revere House), c.1680
  known("featherstore", 42.3603, -71.0566, 12, 10, { storeys: 2, jetty: true, plain: true, col: "#b8b0a2", pitch: 0.9 });   // the Stanbury house, roughcast, 1680
  known("almshouse", 42.3580, -71.0630, 20, 8, { storeys: 2, brick: true, chimneys: 2, col: "#86503c" });
  { const [x, z, yaw] = known("prison", 42.3588, -71.0594, 9, 7, { storeys: 1.6, plain: true, col: "#8a867c", pitch: 0.5 }); }
  known("conduit", 42.3604, -71.0569, 4.2, 4.2, { storeys: 1, col: "#6a5e52", pitch: 0.8 });
  // the beacon on Centry Hill: a tall mast with foot-sticks, a crane and an iron pot of tar and pitch, to be fired as a warning
  { const [x, z] = LL(42.3593, -71.0634), y = land(x, z); K.dark.push({ x, y, z, sx: 0.45, sy: 19, sz: 0.45, yaw: 0, col: "#4a4038" }); K.dark.push({ x: x + 1.4, y: y + 18.4, z, sx: 3, sy: 0.25, sz: 0.25, yaw: 0, col: "#4a4038" }); K.cyl.push({ x: x + 2.8, y: y + 17.6, z, sx: 0.8, sy: 0.7, sz: 0.8, col: "#222222" });
    for (let k = 1; k < 17; k++) K.dark.push({ x, y: y + k * 1.1, z, sx: 0.9, sy: 0.08, sz: 0.08, yaw: k * 1.57, col: "#4a4038" }); LM.push({ id: "beacon", x, z, r: 4 }); }
  // Fort Hill: the old fort (a square earth-and-timber work, as Bonner draws it) and the windmill of 1701-02
  { const [x, z] = LL(42.3560, -71.0534), yaw = 0.3, y = land(x, z); for (let s = 0; s < 4; s++) { const a = yaw + s * Math.PI / 2, [wx, wz] = at(x, z, a, 0, 16); K.dark.push({ x: wx, y: y - 0.4, z: wz, sx: 32, sy: 2.6, sz: 0.5, yaw: a, col: "#5a5046" }); K.stone.push({ x: wx, y: y - 0.6, z: wz, sx: 33, sy: 1.6, sz: 3, yaw: a }); BL.push({ x: wx, z: wz, L: 32, W: 1, yaw: a }); }
    LM.push({ id: "forthill", x, z, r: 20 }); const [mx, mz] = at(x, z, yaw, 28, 14), my = land(mx, mz); K.dark.push({ x: mx, y: my, z: mz, sx: 0.5, sy: 4, sz: 0.5, yaw: 0, col: DARKW }); K.clap.push({ x: mx, y: my + 3.2, z: mz, sx: 4, sy: 5.5, sz: 5.5, yaw: 0.9, col: "#7a6e60" }); K.gable.push({ x: mx, y: my + 8.7, z: mz, sx: 5.9, sy: 1.6, sz: 4.2, yaw: 0.9, col: "#ffffff" });
    WINDMILL.push([mx + Math.cos(0.9) * 3.0, my + 7.2, mz - Math.sin(0.9) * 3.0, 0.9]); }
  // the batteries: the North Battery at Merry's Point (1646) and the South Battery or Sconce (c.1666), stone and earth with guns
  for (const [id, la, lo, L, W, n] of [["northbattery", 42.3671, -71.0513, 46, 12, 7], ["southbattery", 42.3565, -71.0509, 36, 18, 9]]) { const [x, z] = LL(la, lo), yaw = id === "northbattery" ? -0.6 : 0.2, y = Math.max(1.5, land(x, z));
    K.stone.push({ x, y: -1, z, sx: L, sy: y + 2.2, sz: W, yaw }); for (let k = 0; k < n; k++) { const [gx, gz] = at(x, z, yaw, -L / 2 + (k + 0.5) * L / n, W / 2 - 1.5); K.dark.push({ x: gx, y: y + 2.0, z: gz, sx: 0.36, sy: 0.36, sz: 2.4, yaw, col: "#262626" }); }
    BL.push({ x, z, L, W, yaw }); LM.push({ id, x, z, r: L / 2 }); }
  // the Neck: the old fortification of the 1630s-40s, decayed, with its gates, across the highway to Roxbury
  { const [x, z] = LL(42.3444, -71.0650), yaw = streetYaw(x, z) + Math.PI / 2; for (const s of [-1, 1]) { const [wx, wz] = at(x, z, yaw, s * 28, 0); K.stone.push({ x: wx, y: land(wx, wz) - 1, z: wz, sx: 44, sy: 3.4, sz: 4, yaw, col: "#8a7a6a" }); BL.push({ x: wx, z: wz, L: 44, W: 4, yaw }); }
    for (const s of [-1, 1]) { const [gx, gz] = at(x, z, yaw, s * 5.5, 0); K.dark.push({ x: gx, y: land(gx, gz) - 0.2, z: gz, sx: 0.6, sy: 4.2, sz: 0.6, col: DARKW }); } LM.push({ id: "neck", x, z, r: 30 }); }
}
const WINDMILL = [];
// the burying grounds: slate stones with winged skulls, in rows, the older ones leaning
function buildBurials() { const stones = [];
  for (const [la, lo, R, n] of [[42.35826, -71.05981, 22, 160], [42.35741, -71.06171, 28, 140], [42.3676, -71.0557, 30, 150]]) { const [cx, cz] = LL(la, lo); let k = 0;
    for (let i = 0; i < n * 4 && k < n; i++) { const x = cx + (hash(i, 1) - 0.5) * 2 * R, z = cz + (hash(i, 2) - 0.5) * 2 * R; if (isOcc(x, z) || streetNear(x, z, 1)) continue; k++; stones.push({ x, y: ground(x, z) - 0.15, z, sx: 0.55 + 0.2 * hash(i, 3), sy: 0.75 + 0.35 * hash(i, 4), sz: 0.07, yaw: 0.1 * (hash(i, 5) - 0.5), col: hash(i, 6) < 0.8 ? "#3e4044" : "#5a5e5a" }); } }
  inst(UNIT.box, BMAT.dark, stones, false); }
// the windmill's sails, standing still (it is the Sabbath)
function buildWindmills() { for (const [x, y, z, yaw] of WINDMILL) { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x5a5046, roughness: 0.9 }), cloth = new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.95, side: THREE.DoubleSide });
    for (let k = 0; k < 4; k++) { const arm = new THREE.Group(); arm.rotation.z = k * Math.PI / 2 + 0.35; const sp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 7.5, 0.22), m); sp.position.y = 3.75; arm.add(sp); const sail = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 5.6), cloth); sail.position.set(0.85, 4.4, 0.05); arm.add(sail); g.add(arm); }
    g.position.set(x, y, z); g.rotation.y = yaw + Math.PI / 2; WORLD.add(g); } }

// ---------- the waterfront: wharves into the Great Cove and round the Town Dock, the decaying Barricado across the cove's mouth, the Mill Creek ----------
const WHARFM = new THREE.MeshStandardMaterial({ color: 0x5a5048, roughness: 0.95 });
function buildWaterfront() { const decks = [], piles = [];
  // wharves: where the cove's shore faces the harbour (between the North Battery and the Sconce), one every 40-60 m, built out 25-55 m
  const [nx, nz] = LL(42.3671, -71.0513), [sx, sz] = LL(42.3565, -71.0509);
  for (let z = nz + 40; z < sz - 20; z += 42 + 18 * hash(Math.round(z), 3)) { let x = -200; while (x < 1300 && isLand(x, z)) x += 3; if (x < 80 || x > 1200) continue; x -= 2; const len = 24 + 30 * hash(Math.round(z), 7), w = 7 + 5 * hash(Math.round(z), 8);
    decks.push({ x: x + len / 2, y: 0, z, sx: len, sy: 2.0, sz: w, yaw: 0, col: "#5e5448" }); BL.push({ x: x + len / 2, z, L: 0.01, W: 0.01, yaw: 0 }); WHARVES.push({ x0: x, x1: x + len, z, w });
    for (let u = 0; u <= len; u += 4) for (const v of [-w / 2, w / 2]) piles.push({ x: x + u, y: -3, z: z + v, sx: 0.35, sy: 5.3, sz: 0.35, yaw: 0, col: "#3a3430" });
    if (hash(Math.round(z), 11) < 0.55) { const wl = Math.min(len * 0.5, 14); house(x + len - wl / 2 - 2, z, wl, Math.min(w - 1, 7), 0, { storeys: 1.6, col: CLAP[Math.floor(hash(Math.round(z), 12) * 8)], front: 1 }); } }
  // the Barricado or Out Wharves (1673-81): a timber wall about 2,200 ft long, 20-22 ft wide and 14-15 ft high, with gaps for vessels; by 1706 decaying
  const A = LL(42.3641, -71.0513), B = LL(42.3565, -71.0509), Lb = Math.hypot(B[0] - A[0], B[1] - A[1]), yaw = -Math.atan2(B[1] - A[1], B[0] - A[0]);
  for (let u = 0; u < Lb; u += 95) { const len = 62 + 20 * hash(Math.round(u), 1), x = A[0] + (B[0] - A[0]) * (u + len / 2) / Lb, z = A[1] + (B[1] - A[1]) * (u + len / 2) / Lb, broken = hash(Math.round(u), 2) < 0.3;
    decks.push({ x, y: -1, z, sx: len, sy: broken ? 3.2 : 5.5, sz: 6.4, yaw, col: broken ? "#4e463e" : "#5a5046" }); BL.push({ x, z, L: len, W: 6.4, yaw }); }
  LM.push({ id: "barricado", x: (A[0] + B[0]) / 2, z: (A[1] + B[1]) / 2, r: 40 });
  inst(UNIT.box, WHARFM, decks); inst(UNIT.box, WHARFM, piles, false); }
const WHARVES = [];
// the Mill Creek: a tidal canal cut across the North End, walled, with the Mill Bridge and the Draw Bridge over it
const CREEK = [];
function creekNear(x, z) { let bd = 1e9; for (const P of CREEK) for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], dx = bx - ax, dz = bz - az, t = clampN(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz + 1e-9), 0, 1); bd = Math.min(bd, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return bd; }
function buildCreek() { const walls = []; for (const P of CREEK) { for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], L = Math.hypot(bx - ax, bz - az), yaw = -Math.atan2(bz - az, bx - ax);
      for (const s of [-1, 1]) { const [x, z] = at((ax + bx) / 2, (az + bz) / 2, yaw, 0, s * 4.6); walls.push({ x, y: -1.2, z, sx: L + 0.4, sy: terrainH(x, z) + 1.3, sz: 0.5, yaw, col: "#6a645a" }); } } }
  // the bridges: where a street crosses the creek (the Mill Bridge on the way north; the Draw Bridge by the sea)
  for (const P of CREEK) for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i]; for (const S of STREETS) for (let j = 1; j < S.P.length; j++) { const [cx, cz] = S.P[j - 1], [dx, dz] = S.P[j], d1x = bx - ax, d1z = bz - az, d2x = dx - cx, d2z = dz - cz, den = d1x * d2z - d1z * d2x; if (Math.abs(den) < 1e-6) continue;
      const t = ((cx - ax) * d2z - (cz - az) * d2x) / den, u = ((cx - ax) * d1z - (cz - az) * d1x) / den; if (t < 0 || t > 1 || u < 0 || u > 1) continue; const x = ax + d1x * t, z = az + d1z * t, yaw = -Math.atan2(d2z, d2x);
      walls.push({ x, y: terrainH(x, z) - 0.6, z, sx: 13, sy: 0.6, sz: SW[S.kind] + 0.5, yaw, col: "#5a5046" }); for (const s of [-1, 1]) { const [rx, rz] = at(x, z, yaw, 0, s * (SW[S.kind] / 2 + 0.2)); walls.push({ x: rx, y: terrainH(x, z), z: rz, sx: 12, sy: 1.0, sz: 0.16, yaw, col: "#4a4038" }); } BRIDGES.push([x, z, terrainH(x, z)]); } }
  inst(UNIT.box, BMAT.stone, walls); }
const BRIDGES = [];
// the Mill Pond's dam (the North Causeway), with the mills
function buildCauseway() { const P = flat(B_CAUSEWAY), parts = []; for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], L = Math.hypot(bx - ax, bz - az); if (L < 0.5) continue; const yaw = -Math.atan2(bz - az, bx - ax); parts.push({ x: (ax + bx) / 2, y: -2, z: (az + bz) / 2, sx: L + 0.5, sy: 4.2, sz: 7, yaw, col: "#8a8274" }); }
  inst(UNIT.box, BMAT.stone, parts); const m = P[Math.floor(P.length * 0.75)]; house(m[0] + 6, m[1] + 14, 9, 7, 0.6, { storeys: 2, col: "#6a5e50", front: -1 }); house(m[0] - 30, m[1] + 24, 8, 7, 0.6, { storeys: 2, col: "#6a5e50", front: -1 }); }

// ---------- the ordinary houses: where Bonner draws them, in the usual forms of Boston then ----------
// Most were two-storey timber-framed houses with clapboards and steep shingled roofs round a central chimney; some with a jettied upper
// storey or a lean-to behind; a few of brick, more of them in the centre (the brick law of 1692 was often ignored). Back buildings:
// shops, warehouses, barns and sheds.
function buildHouses() { for (const [x, z, w, d, yaw, kind] of B_HOUSES) { if (LM.some(l => Math.hypot(l.x - x, l.z - z) < l.r + 4) || isOcc(x, z)) continue;
    const h = hash(Math.round(x * 7), Math.round(z * 7)), h2 = hash(Math.round(z * 5), 91), core = Math.hypot(x - 100, z + 250) < 420, front = frontOf(x, z, yaw);
    if (kind === "back") { house(x, z, w, d, yaw, { storeys: h < 0.6 ? 1 : 1.6, col: CLAP[Math.floor(h2 * 8)], front, pitch: 0.55, chimneys: h < 0.3 ? 1 : 0 }); continue; }
    const brick = h < (core ? 0.18 : 0.06), narrow = w < 7; HOMES.push({ x, z, w, d, yaw });
    house(x, z, w, d, yaw, { storeys: brick ? 3 : narrow ? 2 : h2 < 0.2 ? 1.5 : 2, brick, gableFront: narrow && !brick, jetty: !brick && h2 > 0.62, leanto: !brick && h2 < 0.38, chimneys: brick ? 2 : 1,
      col: brick ? BRICKC[Math.floor(h2 * 4)] : h2 > 0.93 ? OCHRE[Math.floor(h * 2)] : CLAP[Math.floor(h2 * 8)], pitch: brick ? 0.55 : 0.62 + 0.2 * h, front }); } }
function drawKit() { inst(UNIT.box, BMAT.clap, K.clap); inst(UNIT.box, BMAT.brick, K.brick); inst(UNIT.box, BMAT.plain, K.plain); inst(UNIT.gable, BMAT.roof, K.gable); inst(UNIT.salt, BMAT.roof, K.salt); inst(UNIT.shed, BMAT.roof, K.shed); inst(UNIT.hip, BMAT.roof, K.hip);
  inst(UNIT.box, BMAT.brick, K.chim); inst(UNIT.box, BMAT.dark, K.dark); inst(UNIT.box, BMAT.stone, K.stone); inst(UNIT.cyl, BMAT.dark, K.cyl); inst(UNIT.cone, BMAT.dark, K.cone); }

// ---------- trees in January: bare elms and oaks in the yards and on the Common, a few red cedars; the Great Elm on the Common ----------
function bareTree(seed) { const parts = [], m4 = new THREE.Matrix4(), add = (r0, r1, len, p, dir) => { const g = new THREE.CylinderGeometry(r1, r0, len, 4).translate(0, len / 2, 0); const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), dir.clone().normalize()); g.applyQuaternion(q); g.translate(p.x, p.y, p.z); parts.push(g.index ? g.toNonIndexed() : g); };
  const grow = (p, dir, len, r, depth, s) => { add(r, r * 0.65, len, p, dir); if (depth === 0) return; const end = p.clone().add(dir.clone().normalize().multiplyScalar(len)), n = depth > 2 ? 3 : 2;
    for (let k = 0; k < n; k++) { const a = hash(s, k) * 6.283, tilt = 0.45 + 0.4 * hash(s + 7, k), nd = dir.clone().normalize().multiplyScalar(Math.cos(tilt)).add(V3(Math.cos(a) * Math.sin(tilt), 0, Math.sin(a) * Math.sin(tilt))); grow(end, nd, len * (0.62 + 0.15 * hash(s, k + 3)), r * 0.6, depth - 1, s * 3 + k + 1); } };
  grow(V3(0, 0, 0), V3(0, 1, 0), 4.5, 0.32, 3, seed); let n = 0; for (const p of parts) n += p.attributes.position.count; const pos = new Float32Array(n * 3); let o = 0; for (const p of parts) { pos.set(p.attributes.position.array, o * 3); o += p.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; }
const TREEM = new THREE.MeshStandardMaterial({ color: 0x3e3630, roughness: 0.95, flatShading: true }), CEDARM = new THREE.MeshStandardMaterial({ color: 0x2a3a2a, roughness: 0.9, flatShading: true });
function buildTrees() { const A = [], B = [], C = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let i = 0; i < (IS_HEADSET ? 700 : 1400); i++) { const x = -1500 + 2800 * hash(i, 11), z = -1700 + 4000 * hash(i, 12); if (!isLand(x, z) || isOcc(x, z) || streetNear(x, z, 3) || terrainH(x, z) < 1) continue;
    const s = 0.7 + 0.6 * hash(i, 13); q.setFromAxisAngle(V3(0, 1, 0), hash(i, 14) * 6.28); m4.compose(V3(x, land(x, z) - 0.2, z), q, V3(s, s, s)); (hash(i, 15) < 0.1 ? C : hash(i, 16) < 0.5 ? A : B).push(m4.clone()); }
  const [ex, ez] = LL(42.3558, -71.0655); q.identity(); m4.compose(V3(ex, land(ex, ez) - 0.3, ez), q, V3(2.3, 2.1, 2.3)); A.push(m4.clone()); LM.push({ id: "greatelm", x: ex, z: ez, r: 8 });
  const mk = (geo, mat, L) => { const M = new THREE.InstancedMesh(geo, mat, Math.max(1, L.length)); L.forEach((m, i) => M.setMatrixAt(i, m)); M.count = L.length; M.castShadow = true; WORLD.add(M); };
  mk(bareTree(3), TREEM, A); mk(bareTree(17), TREEM, B); mk(new THREE.ConeGeometry(1.6, 7, 7).translate(0, 4.2, 0), CEDARM, C); }

// ---------- smoke from the chimneys: fires lit in every house on a January morning ----------
const SMKN = 900, smkPos = new Float32Array(SMKN * 3), smkSz = new Float32Array(SMKN), smkA = new Float32Array(SMKN), smkG = new THREE.BufferGeometry();
smkG.setAttribute("position", new THREE.BufferAttribute(smkPos, 3)); smkG.setAttribute("sz", new THREE.BufferAttribute(smkSz, 1)); smkG.setAttribute("al", new THREE.BufferAttribute(smkA, 1));
const SMK = new THREE.Points(smkG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { sc: { value: innerHeight / 2 }, tint: { value: new THREE.Color(0.62, 0.62, 0.64) } },
  vertexShader: `attribute float sz; attribute float al; varying float vA; uniform float sc; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = sz * sc / -mv.z; vA = al; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying float vA; uniform vec3 tint; void main(){ vec2 d = gl_PointCoord - 0.5; float r = dot(d, d) * 4.0; if (r > 1.0) discard; gl_FragColor = vec4(tint, vA * (1.0 - r) * (1.0 - r)); }` })); SMK.frustumCulled = false; scene.add(SMK);
const PUFF = []; let smokeT = 0;
function updateSmoke(dt) { smokeT -= dt; if (smokeT < 0) { smokeT = 0.04; const near = CHIMNEYS.filter(c => Math.abs(c[0] - FOC.x) < 320 && Math.abs(c[2] - FOC.z) < 320); for (let k = 0; k < 6 && near.length; k++) { const c = near[Math.floor(Math.random() * near.length)]; PUFF.push({ x: c[0], y: c[1], z: c[2], t: 0 }); } }
  let n = 0; for (let i = PUFF.length - 1; i >= 0; i--) { const p = PUFF[i]; p.t += dt; if (p.t > 16) { PUFF.splice(i, 1); continue; } p.y += dt * (0.8 - p.t * 0.02); p.x += dt * 0.6; p.z += dt * 0.2; if (n < SMKN) { smkPos[n * 3] = p.x; smkPos[n * 3 + 1] = p.y; smkPos[n * 3 + 2] = p.z; smkSz[n] = 1.2 + p.t * 0.7; smkA[n] = 0.28 * Math.min(1, p.t * 2) * (1 - p.t / 16); n++; } }
  smkG.setDrawRange(0, n); smkG.attributes.position.needsUpdate = smkG.attributes.sz.needsUpdate = smkG.attributes.al.needsUpdate = true; SMK.material.uniforms.sc.value = renderer.getSize(_smkV2).y / 2 / Math.tan(camera.fov * DEG / 2); }
const _smkV2 = new THREE.Vector2();

// ---------- ships laid up for the winter in the cove and at the wharves; a few at anchor off the town ----------
// Sloops, ketches and a ship or two (the navy's convoy ship had sailed on 26 December). Their forms are typical of the time, not particular vessels.
function shipGeo(kind) { const parts = [], add = (g, c) => { const n = g.attributes.position.count, col = new Float32Array(n * 3), cc = new THREE.Color(c); for (let i = 0; i < n; i++) col.set([cc.r, cc.g, cc.b], i * 3); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); parts.push(g.index ? g.toNonIndexed() : g); };
  const L = kind === "ship" ? 26 : kind === "ketch" ? 18 : 14, B = L * 0.3, hull = new THREE.CylinderGeometry(B / 2, B / 2.6, L, 12, 1).rotateX(Math.PI / 2).scale(1, 0.55, 1); hull.translate(0, 0.6, 0); add(hull, "#3a2e26");
  add(new THREE.BoxGeometry(B * 0.95, 0.3, L * 0.85).translate(0, 1.3, 0), "#6a5a48"); add(new THREE.BoxGeometry(B * 0.9, 1.4, L * 0.22).translate(0, 1.9, L * 0.33), "#4a3a2e");
  const masts = kind === "ship" ? [[-0.25, 22], [0.05, 19], [0.3, 14]] : kind === "ketch" ? [[-0.08, 16], [0.3, 10]] : [[-0.1, 15]];
  for (const [f, h] of masts) { add(new THREE.CylinderGeometry(0.14, 0.22, h, 6).translate(0, 1.2 + h / 2, f * L), "#4a3e34"); for (const y of kind === "ship" ? [0.45, 0.7, 0.9] : [0.55]) { add(new THREE.CylinderGeometry(0.08, 0.08, h * 0.5, 5).rotateZ(Math.PI / 2).translate(0, 1.2 + h * y, f * L), "#4a3e34"); add(new THREE.CylinderGeometry(0.22, 0.22, h * 0.46, 6).rotateZ(Math.PI / 2).translate(0, 1.42 + h * y, f * L), "#d4ccbc"); } }
  add(new THREE.CylinderGeometry(0.1, 0.12, L * 0.35, 5).rotateX(Math.PI / 2 - 0.3).translate(0, 2.2, -L * 0.62), "#4a3e34");   /* the bowsprit */
  let n = 0; for (const p of parts) n += p.attributes.position.count; const pos = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0; for (const p of parts) { pos.set(p.attributes.position.array, o * 3); col.set(p.attributes.color.array, o * 3); o += p.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g; }
function buildShips() { const lists = { sloop: [], ketch: [], ship: [] }, m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  WHARVES.forEach((w, i) => { if (hash(i, 21) > 0.45) return; const k = hash(i, 22) < 0.6 ? "sloop" : "ketch", side = hash(i, 23) < 0.5 ? -1 : 1; q.setFromAxisAngle(V3(0, 1, 0), Math.PI / 2 + (hash(i, 24) - 0.5) * 0.1); m4.compose(V3((w.x0 + w.x1) / 2 + 2, -0.2, w.z + side * (w.w / 2 + 3.5)), q, V3(1, 1, 1)); lists[k].push(m4.clone()); });
  for (let i = 0; i < 9; i++) { const [bx, bz] = LL(42.3565 + 0.0075 * hash(i, 31), -71.0509 + 0.004 + 0.006 * hash(i, 32)); if (isLand(bx, bz)) continue; q.setFromAxisAngle(V3(0, 1, 0), 2.2 + 0.4 * hash(i, 33)); m4.compose(V3(bx, -0.2, bz), q, V3(1, 1, 1)); lists[i < 2 ? "ship" : i < 5 ? "ketch" : "sloop"].push(m4.clone()); }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }); for (const k in lists) { const M = new THREE.InstancedMesh(shipGeo(k), mat, Math.max(1, lists[k].length)); lists[k].forEach((m, i) => M.setMatrixAt(i, m)); M.count = lists[k].length; M.castShadow = true; WORLD.add(M); } }

// ---------- the places: what is known, inferred or typical; a card comes up as you walk near each ----------
const PL = [
  { id: "franklin", ll: [42.35668, -71.05835], r: 14, name: "Josiah Franklin's house", sub: "where Benjamin Franklin was born this morning", tag: "known", text: "The town's register: \"Benjamen Son of Josiah Frankling and Abiah his Wife, Born 6 January 1706.\" Josiah, a tallow chandler and soap boiler of 48, rented this house from Lieutenant Nathaniel Reynolds, on the south side of the street running down from the South meetinghouse (called Fort Street until the streets were named in 1708; Milk Street after). A drawing made shortly before it burned in 1810 shows a narrow timber house, about 20 feet on the street, with its gable to the street, the upper storeys jettied out, and a lean-to kitchen behind. It may have been rebuilt after a fire in 1690. Benjamin was Josiah's fifteenth child." },
  { id: "oldsouth", ll: [42.35700, -71.05842], r: 18, name: "The South meetinghouse", sub: "the Third Church, 1669", tag: "inferred", text: "Benjamin was carried across the street and baptized here the day he was born; the church's register reads \"Jan. 6. Benjamin, of Josiah & Abiah Franklin\". It does not name the minister: tradition says Samuel Willard, but Willard and his young colleague Ebenezer Pemberton took baptisms in turn. At Old South the father held up the child; the mother was still in childbed. The meetinghouse was timber (called \"cedar\" only much later), with a steeple and bell, galleries and three porches. Josiah sat in the men's gallery; men and women sat apart. Samuel Sewall, the diarist, set the psalm tunes. Services were at about nine and a quarter past one; the house was not heated. Its size in 1706 is not known (75 by 51 feet when it was pulled down in 1729), so the form here is inferred." },
  { id: "townhouse", ll: [42.35875, -71.05747], r: 18, name: "The Town House", sub: "1657, by Thomas Joy and Bartholomew Bernad", tag: "known", text: "The builders' contract of 1 August 1657 survives: sixty-six feet long and thirty-six broad, set on twenty-one pillars ten feet high, the whole jettied three feet beyond the pillars every way, a storey and a half with three gables on each side, and \"a walke vpon the Top\" fourteen or fifteen feet wide with two turrets and turned balusters. Walls of three-inch plank, a shingled roof. The merchants met under it and the market was held \"in and about the Town House\"; the courts and the General Court sat above. It burned in the great fire of October 1711, and the brick Town House (today's Old State House) went up on the same spot. How much of the open ground storey had been walled in by 1706 is not known." },
  { id: "firstchurch", ll: [42.35860, -71.05830], r: 14, name: "The Old Meeting House", sub: "the First Church, 1640", tag: "inferred", text: "The town's first church's second meetinghouse, of wood, with a cupola and bell, facing the Town House across the main street. It burned in 1711; the brick 'Old Brick' replaced it. Its form here is inferred." },
  { id: "queenschapel", ll: [42.35810, -71.06010], r: 14, name: "The Queen's Chapel", sub: "the Church of England, 1688-89", tag: "inferred", text: "Boston's only Church of England congregation, in a small wooden church on a corner of the old burying place, with a steeple topped by a crown and a weathercock. The Puritan town had refused it land, and Governor Andros took it from the burying ground. It was called the King's Chapel under William III and the Queen's Chapel under Anne. Enlarged 1710-13, rebuilt in stone in the 1750s. Form inferred." },
  { id: "latinschool", ll: [42.35795, -71.05975], r: 12, name: "The Latin School", sub: "new in 1704; the Huguenots worship here", tag: "known", text: "The town's free grammar school, built new in 1704, of timber with clapboards, forty feet by twenty-five, with a place for a bell; the old master Ezekiel Cheever, then over ninety, taught here. The French Protestant refugees had no church of their own and met in it. School Street takes its name from it. Benjamin Franklin would be a pupil here, briefly, at eight." },
  { id: "sergeant", ll: [42.3571, -71.0597], r: 16, name: "Peter Sergeant's house", sub: "brick, 1679", tag: "inferred", text: "A merchant's brick house of three storeys, set back from the main street opposite the South meetinghouse, with clustered chimneys and gables, and the iron rail of its balcony worked with \"16 P S 79\". In 1716 the province bought it for the governors: the Province House. Its Indian-archer weathervane and any cupola came later. Form inferred." },
  { id: "howard", ll: [42.36375, -71.05367], r: 12, name: "Robert Howard's house", sub: "c.1680: today's Paul Revere House", tag: "known", text: "Built about 1680 on the site of Increase Mather's house (burned in 1676), this timber house in Clark's Square still stands: it is the Paul Revere House, the oldest house in downtown Boston. In 1706 it had two storeys and an attic under a steep roof, the upper storey jettied over the street, with small leaded casement windows. Revere would not own it until 1770." },
  { id: "northchurch", ll: [42.36408, -71.05398], r: 14, name: "The North Meeting House", sub: "the Second Church, rebuilt 1677", tag: "inferred", text: "Increase and Cotton Mather's church, at the head of Clark's Square, rebuilt of wood after the fire of 1676, with galleries on three sides. Cotton Mather preached here; he had defended periwigs from the pulpit in 1691. Form inferred." },
  { id: "brattle", ll: [42.36030, -71.05790], r: 14, name: "The Brattle Street church", sub: "1699, Benjamin Colman", tag: "inferred", text: "The newest congregation, gathered by merchants who wanted a freer manner of worship (the Bible read without comment, the Lord's Prayer said, baptism for all children). Of wood, with a tower and bell at the west end, never painted. Form inferred." },
  { id: "featherstore", ll: [42.3603, -71.0566], r: 12, name: "The Stanbury house", sub: "1680, at the Dock", tag: "inferred", text: "A timber house at the way into Dock Square, plastered in roughcast set with broken glass and pebbles, jettied, with five gables and carved pendants. Later the 'Old Feather Store'; pulled down in 1860." },
  { id: "dock", ll: [42.36015, -71.05684], r: 30, name: "Dock Square and the Town Dock", sub: "the head of the cove", tag: "known", text: "The inner end of the Great Cove, wharfed round as the Town Dock, with a swing bridge across it; the square at its head was the busiest place in town on six days of the week. Nearby the Conduit, a reservoir about twelve feet square under a wooden house, fed by pipes. On the Sabbath, nothing here may be bought or sold." },
  { id: "barricado", ll: [42.3601, -71.0514], r: 45, go: [42.3568, -71.0520], name: "The Barricado", sub: "the Out Wharves, 1673-81", tag: "known", text: "A timber wall across the mouth of the Great Cove, about 2,200 feet from Scarlett's Wharf to the Sconce, 20 to 22 feet wide and 14 or 15 high, with a breastwork for guns and gaps for vessels to pass. Built against the Dutch; by 1706 it was decaying (the selectmen reported its 'deficiency' in 1708). Long Wharf, which would run out from the foot of the Town House street, was not begun until 1710." },
  { id: "forthill", ll: [42.3560, -71.0534], r: 30, name: "Fort Hill", sub: "about 80 feet high", tag: "inferred", text: "Steep to the north and east, with the old fort of 1632 (a square earth-and-timber work, as Bonner still draws it in 1722) and a windmill built in 1701-02. The hill was carted away in 1866-72. Its height is recorded; its shape here is inferred." },
  { id: "beacon", ll: [42.3593, -71.0634], r: 20, name: "Centry Hill and the beacon", sub: "about 138 feet, the highest point", tag: "known", text: "The highest of the Trimountain's three summits, flat on top 'for the space of six rods' (about 30 m). The beacon was a tall mast with foot-sticks to climb it and a crane holding an iron pot of combustibles, to be fired as an alarm. The hill was cut down some 60 feet between 1807 and 1832; the State House stands below where its top was. West of it, on the slopes toward the Charles, there were scarcely any houses." },
  { id: "common", ll: [42.3550, -71.0656], r: 80, name: "The Common", sub: "the town's pasture since 1634", tag: "known", text: "Rolling pasture for the townspeople's cows, with small hills and marshy hollows; Bonner shows a powder house on its highest knoll, a watch house, and the Great Elm. Whether the Frog Pond existed yet is uncertain. Today the cows are in their barns." },
  { id: "granary", ll: [42.35741, -71.06171], r: 25, name: "The South burying place", sub: "the Granary, 1660", tag: "known", text: "Opened in 1660 beside the Common; smaller in 1706 than now. Its slate stones are carved with winged skulls and hourglasses; the oldest dated stone is of 1667." },
  { id: "kcbg", ll: [42.35826, -71.05981], r: 20, name: "The old burying place", sub: "1630", tag: "known", text: "The town's first burying ground, where John Winthrop lies. The Queen's Chapel was built on a corner of it." },
  { id: "copps", ll: [42.3676, -71.0557], r: 28, name: "Copp's Hill and the North burying place", sub: "about 50 feet", tag: "known", text: "The hill at the north end of the town, abrupt toward Charlestown across the river, with the North burying place (1659/60) on its eastern slope. Shipyards lined the shore below." },
  { id: "millpond", ll: [42.3650, -71.0610], r: 90, name: "The Mill Pond", sub: "the North Cove, dammed 1643", tag: "known", text: "In 1643 the town granted the cove north of the town to men who would build corn mills: a causeway (today's Causeway Street) dammed it, and the tide filling and emptying the pond turned the mills. A creek was cut across the North End to the harbour (the Mill Creek, where Blackstone Street runs now), with the Mill Bridge and the Draw Bridge over it. The pond was filled in after 1807." },
  { id: "northbattery", ll: [42.3671, -71.0513], r: 25, name: "The North Battery", sub: "1646, at Merry's Point", tag: "inferred", text: "A stone battery on piles at the north-east point of the town, old and decayed by 1706; the town voted to rebuild it in June 1706. Form inferred." },
  { id: "southbattery", ll: [42.3565, -71.0509], r: 25, name: "The Sconce", sub: "the South Battery, c.1666", tag: "inferred", text: "A stone and earth battery of nine to thirteen guns at the south end of the Barricado, at the foot of Fort Hill. Form inferred." },
  { id: "neck", ll: [42.3444, -71.0650], r: 35, name: "The Neck and the old fortification", sub: "the only way to Boston by land", tag: "inferred", text: "The narrow neck joining the town to Roxbury, about 120 feet wide at high tide; at the highest tides the sea washed across it. The old fortification of the 1630s-40s, with a cart gate and a foot gate, was decayed; a new line was voted only in 1711. On the Sabbath no one may travel." },
  { id: "sabbath", ll: [42.3583, -71.0580], r: 10, name: "The Lord's Day", sub: "the law of 1692", tag: "known", text: "The province's Act for the Better Observation and Keeping of the Lord's Day (1692) forbade work, travel and recreation on Sunday, and in Boston 'unnecessary and unseasonable walking in the streets'; only works of necessity (fetching water or firewood, tending the sick) were allowed. Sixteen tithingmen saw it kept, each with a black staff two feet long tipped with brass. The streets had no official names yet: the selectmen named them in May 1708." }];
const TAGC = { known: "#3a7a4a", inferred: "#8a6a20", typical: "#6a6a6a" };
function tagTex(P) { const c = document.createElement("canvas"); c.width = 1024; c.height = 220; const g = c.getContext("2d"); g.fillStyle = "rgba(24,20,16,0.82)"; g.beginPath(); g.roundRect(8, 8, 1008, 204, 26); g.fill(); g.strokeStyle = "rgba(240,225,190,0.7)"; g.lineWidth = 4; g.stroke();
  g.fillStyle = "#f6ecd4"; g.font = "600 54px Georgia, serif"; g.fillText(P.name.length > 30 ? P.name.slice(0, 29) + "…" : P.name, 40, 86); g.fillStyle = "#d8ccb0"; g.font = "36px sans-serif"; g.fillText(P.sub.length > 44 ? P.sub.slice(0, 43) + "…" : P.sub, 40, 150);
  if (P.tag) { g.fillStyle = TAGC[P.tag]; g.beginPath(); g.roundRect(780, 160, 210, 40, 12); g.fill(); g.fillStyle = "#fff"; g.font = "bold 26px sans-serif"; g.textAlign = "center"; g.fillText(P.tag.toUpperCase(), 885, 189); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function buildPlaces() { for (const P of PL) { [P.x, P.z] = LL(...P.ll); P.y = ground(P.x, P.z); P.sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tagTex(P), depthTest: false, transparent: true, fog: false })); P.sp.center.set(0.5, 0); P.sp.renderOrder = 20; scene.add(P.sp); P.seen = false; } }
let cardP = null, cardT = 0;
function updatePlaces(dt) { let best = null, bd = 1e9;
  for (const P of PL) { const d = Math.hypot(P.x - FOC.x, P.z - FOC.z), show = SHOW.labels && SHOW.all && d < 220 && d > 6; P.sp.visible = show; if (show) { const w = clampN(d * 0.045, 1.6, 9); P.sp.scale.set(w, w * 0.215, 1); P.sp.position.set(P.x, P.y + 7 + d * 0.015, P.z); P.sp.material.opacity = P.seen ? 0.55 : 1; }
    if (d < P.r && d < bd) { bd = d; best = P; } }
  if (best && best !== cardP) { cardP = best; if (!best.seen) { best.seen = true; showCard(best); cardT = 30; } }
  if (!best) cardP = null; if (cardT > 0) { cardT -= dt; if (cardT <= 0) hideCard(); } }

// ---------- on the screen, and on panels in VR: the card for a place, the status line, the map; everything can be switched off (O, or the left-wrist menu in VR) ----------
const SHOW = { all: true, status: true, labels: true, cards: true, msgs: true, map: true };
const CARD = document.createElement("div"); CARD.style.cssText = "position:fixed;left:50%;bottom:18px;transform:translateX(-50%);max-width:720px;z-index:2;background:rgba(26,22,18,.9);color:#f4ead4;font:14.5px/1.5 Georgia,serif;padding:12px 18px;border-radius:10px;display:none;box-shadow:0 8px 30px rgba(0,0,0,.4)"; document.body.appendChild(CARD);
const HUD = document.createElement("div"); HUD.style.cssText = "position:fixed;right:14px;top:12px;z-index:2;background:rgba(26,22,18,.78);color:#f4ead4;font:13px/1.5 -apple-system,sans-serif;padding:8px 12px;border-radius:8px;display:none;max-width:420px"; document.body.appendChild(HUD);
const NOTE = document.createElement("div"); NOTE.style.cssText = "position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:3;background:rgba(26,22,18,.88);color:#f4ead4;font:14px/1.45 -apple-system,sans-serif;padding:8px 14px;border-radius:8px;display:none;max-width:660px"; document.body.appendChild(NOTE);
const MAPC = document.createElement("canvas"); MAPC.width = MAPC.height = 260; MAPC.style.cssText = "position:fixed;left:14px;bottom:14px;z-index:2;border-radius:10px;border:2px solid rgba(40,32,20,.8);display:none;width:260px;height:260px"; document.body.appendChild(MAPC);
const LIST = document.createElement("div"); LIST.style.cssText = "position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:5;background:rgba(250,244,232,.97);color:#2b2214;font:14px/1.5 -apple-system,sans-serif;padding:16px 22px;border-radius:12px;display:none;max-height:80vh;overflow:auto;min-width:440px"; document.body.appendChild(LIST);
const SHOWD = document.createElement("div"); SHOWD.style.cssText = "position:fixed;right:14px;top:120px;z-index:6;display:none;background:rgba(30,24,18,.93);color:#f4ead8;font:15px/1.5 -apple-system,sans-serif;padding:12px 16px;border-radius:12px;min-width:300px"; document.body.appendChild(SHOWD);
let noteT = 0; function note(h, secs = 7) { if (!SHOW.msgs || !SHOW.all) return; NOTE.innerHTML = h; NOTE.style.display = "block"; noteT = secs; }
const panT = (() => { const c = document.createElement("canvas"); c.width = 1024; c.height = 560; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.c = c; return t; })(), vrPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.34), new THREE.MeshBasicMaterial({ map: panT, transparent: true, depthTest: false, fog: false, toneMapped: false })); vrPanel.renderOrder = 30; vrPanel.visible = false; vrPanel.position.set(0, -0.28, -0.8); vrPanel.rotation.x = -0.35; camera.add(vrPanel);
function wrapText(g, text, x, y, w, lh) { const words = text.split(" "); let line = ""; for (const wd of words) { const t = line ? line + " " + wd : wd; if (g.measureText(t).width > w) { g.fillText(line, x, y); y += lh; line = wd; } else line = t; } if (line) g.fillText(line, x, y); return y; }
function showCard(P) { if (!SHOW.cards || !SHOW.all) return; CARD.innerHTML = `<b style="font-size:16px">${P.name}</b> <span style="background:${TAGC[P.tag]};color:#fff;border-radius:6px;padding:1px 7px;font:bold 11px sans-serif;vertical-align:2px">${P.tag.toUpperCase()}</span><br><span style="color:#d8ccb0">${P.sub}</span><br>${P.text}`; CARD.style.display = renderer.xr.isPresenting ? "none" : "block";
  const g = panT.userData.c.getContext("2d"); g.clearRect(0, 0, 1024, 560); g.fillStyle = "rgba(26,22,18,0.92)"; g.beginPath(); g.roundRect(0, 0, 1024, 560, 28); g.fill(); g.fillStyle = "#f6ecd4"; g.font = "600 38px Georgia, serif"; g.fillText(P.name, 34, 58); g.fillStyle = TAGC[P.tag]; g.fillRect(34, 74, 170, 30); g.fillStyle = "#fff"; g.font = "bold 22px sans-serif"; g.fillText(P.tag.toUpperCase(), 44, 97);
  g.fillStyle = "#efe4cc"; g.font = "23px Georgia, serif"; wrapText(g, P.text, 34, 138, 956, 29); panT.needsUpdate = true; vrPanel.visible = renderer.xr.isPresenting; }
function hideCard() { CARD.style.display = "none"; vrPanel.visible = false; }
const fmtClock = h => { const hh = Math.floor(h) % 24, mm = Math.floor((h % 1) * 60); return `${(hh + 11) % 12 + 1}:${String(mm).padStart(2, "0")} ${hh < 12 ? "in the morning" : hh < 17 ? "in the afternoon" : "in the evening"}`; };
function whereAmI() { const r = streetNear(FOC.x, FOC.z, 6); let near = null, nd = 1e9; for (const P of PL) { const d = Math.hypot(P.x - FOC.x, P.z - FOC.z); if (d < nd) { nd = d; near = P; } }
  return (r ? (r.s.ref >= 0 && STREETS[r.ref] ? STREETS[r.ref].old : "a street") : isLand(FOC.x, FOC.z) ? "off the streets" : "on the water") + (near && nd < 250 ? ` · ${Math.round(nd)} m from ${near.name}` : ""); }
let hudT = 0; const RATES = [[1, "real time"], [60, "a minute a second"], [600, "ten minutes a second"]];
function updateHud(dt) { hudT -= dt; if (hudT > 0) return; hudT = 0.3; HUD.style.display = SHOW.status && SHOW.all && !renderer.xr.isPresenting ? "block" : "none"; MAPC.style.display = SHOW.map && SHOW.all && !renderer.xr.isPresenting ? "block" : "none";
  HUD.innerHTML = `<b>Boston, the Lord's Day, 6 January 1705/6</b> (17 January 1706 in our calendar) · ${fmtClock(tHour)}${RATES[rateI][0] > 1 ? " (" + RATES[rateI][1] + ")" : ""}${FAST ? ' · <b style="color:#ffcf6a">FAST WALKING</b>' : ""}<br>${whereAmI()}${typeof peopleStatus === "function" ? "<br><span style='color:#d8ccb0'>" + peopleStatus() + "</span>" : ""}`;
  if (SHOW.map && SHOW.all) drawMap(MAPC, 260); if (renderer.xr.isPresenting) { WR.t -= 0.3; if (WR.t <= 0 || WR.page === "map") { WR.t = 1; drawWrist(); } } }
// the map: the 1706 town drawn once (land, streets, houses), a window round you each time, north up
const MAPI = document.createElement("canvas");
function buildMapImage() { const D = TER.f, S = 2, w = Math.ceil(D.w * D.d / S), h = Math.ceil(D.h * D.d / S); MAPI.width = w; MAPI.height = h; const g = MAPI.getContext("2d"), X = x => (x - D.x0) / S, Z = z => (z - D.z0) / S;
  g.fillStyle = "#9cb4c4"; g.fillRect(0, 0, w, h); g.fillStyle = "#ece8de"; for (let j = 0; j < D.h; j++) for (let i = 0; i < D.w; i++) if (D.L[j * D.w + i]) g.fillRect(i * D.d / S, j * D.d / S, D.d / S + 0.5, D.d / S + 0.5);
  g.strokeStyle = "#a89880"; g.lineCap = "round"; for (const S_ of STREETS) { g.lineWidth = SW[S_.kind] / S; g.beginPath(); S_.P.forEach(([x, z], i) => i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))); g.stroke(); }
  g.fillStyle = "#4a4038"; for (const b of BL) { g.save(); g.translate(X(b.x), Z(b.z)); g.rotate(-b.yaw); g.fillRect(-b.L / 2 / S, -b.W / 2 / S, b.L / S, b.W / S); g.restore(); } }
function drawMap(cv, W) { const D = TER.f, S = 2, g = cv.getContext("2d"), cx = (FOC.x - D.x0) / S, cz = (FOC.z - D.z0) / S, half = W / 2 * 1.2; g.fillStyle = "#9cb4c4"; g.fillRect(0, 0, W, W); g.drawImage(MAPI, cx - half, cz - half, half * 2, half * 2, 0, 0, W, W);
  const k = W / (half * 2); g.font = "bold 11px sans-serif"; for (const P of PL) { const px = W / 2 + ((P.x - D.x0) / S - cx) * k, py = W / 2 + ((P.z - D.z0) / S - cz) * k; if (px < -30 || py < 0 || px > W + 30 || py > W) continue; g.fillStyle = P.seen ? "#7a7060" : "#1f5a8a"; g.beginPath(); g.arc(px, py, 4, 0, 7); g.fill(); g.fillStyle = "rgba(20,16,10,.85)"; g.fillText(P.name.length > 22 ? P.name.slice(0, 21) + "…" : P.name, px + 6, py + 4); }
  g.save(); g.translate(W / 2, W / 2); g.rotate(-headingYaw()); g.fillStyle = "#c01818"; g.beginPath(); g.moveTo(0, -9); g.lineTo(6, 7); g.lineTo(0, 3); g.lineTo(-6, 7); g.closePath(); g.fill(); g.restore(); g.fillStyle = "#2a2420"; g.font = "bold 12px sans-serif"; g.fillText("N ↑", W - 30, 16); }
function showList() { if (LIST.style.display === "block") { LIST.style.display = "none"; return; }
  LIST.innerHTML = (typeof MOMENTS !== "undefined" ? "<b style='font-size:17px'>Times of the day</b> <span style='color:#7a6a50'>click one to go to it (N: the next)</span><ul style='padding-left:22px;margin:6px 0 12px'>" + MOMENTS.map((M, i) => `<li data-m="${i}" style="cursor:pointer;color:#5a2a1a"><b>${fmtClock(M.t)}</b>: ${M.name}</li>`).join("") + "</ul>" : "") + "<b style='font-size:17px'>Places</b> <span style='color:#7a6a50'>click one to go there · J or Esc closes</span><ol style='padding-left:22px'>" + PL.map((P, i) => `<li data-i="${i}" style="cursor:pointer;color:${P.seen ? "#8a7a60" : "#1f3a5a"}">${P.seen ? "✓ " : ""}<b>${P.name}</b>, ${P.sub} <span style="color:${TAGC[P.tag]};font-size:11px;font-weight:bold">${P.tag.toUpperCase()}</span></li>`).join("") + "</ol>";
  LIST.querySelectorAll("li").forEach(li => li.onclick = e => { e.stopPropagation(); LIST.style.display = "none"; if (li.dataset.m !== undefined) goMoment(+li.dataset.m); else goPlace(+li.dataset.i); }); LIST.style.display = "block"; }
LIST.addEventListener("pointerdown", e => e.stopPropagation());
let placeI = -1;
function goPlace(i) { placeI = (i + PL.length) % PL.length; const P0 = PL[placeI], P = P0.go ? { ...P0, x: LL(...P0.go)[0], z: LL(...P0.go)[1], r: 10 } : P0; let best = null, bd = 1e9; for (let a = 0; a < 24; a++) for (const rr of [P.r * 0.6 + 4, P.r + 8]) { const x = P.x + Math.cos(a / 24 * 6.283) * rr, z = P.z + Math.sin(a / 24 * 6.283) * rr; if (!isLand(x, z) || isOcc(x, z)) continue; const s = streetNear(x, z, 30), d = s ? Math.max(0, s.d) : 30; if (d < bd) { bd = d; best = [x, z]; } }
  if (!best) best = [P.x + 8, P.z]; ME.x = best[0]; ME.z = best[1]; ME.y = 0; ME.yaw = Math.atan2(-(P0.x - ME.x), -(P0.z - ME.z)); P0.seen = false; cardP = null; FOC.x = ME.x; FOC.z = ME.z; updateGround(true); }
// what is shown: the list on the screen (O) and the menu on the left wrist in VR (point with the right hand, pull the trigger)
const SHOW_ITEMS = [["all", "Everything"], ["status", "Status line"], ["labels", "Place labels"], ["cards", "Cards for places"], ["msgs", "Messages"], ["map", "Map"]];
function showSet(k, v) { SHOW[k] = v; if (!v && (k === "cards" || k === "all")) hideCard(); if (!v && (k === "msgs" || k === "all")) NOTE.style.display = "none"; hudT = 0; WR.dirty = true; if (SHOWD.style.display !== "none") drawShowList(); }
function drawShowList() { SHOWD.innerHTML = `<b>What is shown</b> <span style="color:#c8b898;font-size:13px">(click to switch · O closes)</span>` + SHOW_ITEMS.map(([k, n]) => `<div data-k="${k}" style="cursor:pointer;padding:4px 2px;display:flex;gap:10px;align-items:center"><span style="width:38px;text-align:center;border-radius:6px;font:600 12px sans-serif;padding:2px 0;background:${SHOW[k] ? "#6a8a3a" : "#5a4a3a"}">${SHOW[k] ? "ON" : "OFF"}</span>${k === "all" ? "<b>" + n + "</b>" : n}</div>`).join(""); }
SHOWD.addEventListener("click", e => { e.stopPropagation(); const d = e.target.closest("[data-k]"); if (d) showSet(d.dataset.k, !SHOW[d.dataset.k]); }); SHOWD.addEventListener("pointerdown", e => e.stopPropagation());
const wristC = document.createElement("canvas"); wristC.width = wristC.height = 512; const wristT = new THREE.CanvasTexture(wristC); wristT.colorSpace = THREE.SRGBColorSpace;
const wrist = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshBasicMaterial({ map: wristT, toneMapped: false, fog: false })); wrist.position.set(0, 0.05, 0.06); wrist.rotation.x = -1.0; wrist.visible = false;
for (const i of [0, 1]) { const grip = renderer.xr.getControllerGrip(i); rig.add(grip); grip.addEventListener("connected", e => { if (e.data.handedness === "left") grip.add(wrist); }); const c = renderer.xr.getController(i); rig.add(c); c.addEventListener("connected", e => c.userData.hand = e.data.handedness); c.addEventListener("selectstart", () => { if (c.userData.hand === "right" && WR.hover) wristPress(WR.hover); }); }
const WR = { page: "menu", hover: null, rows: [], dirty: true, t: 0 };
function drawWrist() { const g = wristC.getContext("2d"); g.clearRect(0, 0, 512, 512); g.textAlign = "left";
  if (WR.page === "map") { drawMap(wristC, 512); g.fillStyle = "rgba(26,20,14,.88)"; g.fillRect(0, 0, 512, 70); g.fillStyle = WR.hover === "menu" ? "#7a5c30" : "#4a3a26"; g.beginPath(); g.roundRect(8, 8, 150, 54, 10); g.fill(); g.fillStyle = "#ffe9a8"; g.font = "600 26px -apple-system, sans-serif"; g.fillText("◀ Menu", 26, 44); WR.rows = [["menu", 8, 8, 150, 54]]; wristT.needsUpdate = true; return; }
  g.fillStyle = "rgba(30,24,18,.92)"; g.beginPath(); g.roundRect(0, 0, 512, 512, 22); g.fill(); g.fillStyle = "#ffe9a8"; g.font = "600 24px -apple-system, sans-serif"; g.fillText(SHOW.status && SHOW.all ? fmtClock(tHour) : "What is shown", 16, 36); g.fillStyle = "#c8b898"; g.font = "17px -apple-system, sans-serif"; g.fillText("point with your right hand, pull the trigger", 16, 60); WR.rows = [];
  [...SHOW_ITEMS.filter(([k]) => k !== "map"), ["mappage", "Show the map here"], ["next", "Go to the next place"], ...(typeof goMoment === "function" ? [["moment", "Go to the next time of day"]] : [])].forEach(([k, n], i) => { const y = 74 + i * 52, on = SHOW[k] ?? null; WR.rows.push([k, 10, y, 492, 46]); g.fillStyle = WR.hover === k ? "#6a5232" : "#3a2c1c"; g.beginPath(); g.roundRect(10, y, 492, 46, 9); g.fill();
    if (on !== null) { g.fillStyle = on ? "#6a8a3a" : "#5e4c3c"; g.beginPath(); g.roundRect(18, y + 9, 66, 28, 7); g.fill(); g.fillStyle = "#fff"; g.font = "600 18px sans-serif"; g.fillText(on ? "ON" : "OFF", on ? 33 : 29, y + 30); }
    g.fillStyle = "#f4ead8"; g.font = (k === "all" ? "600 " : "") + "24px -apple-system, sans-serif"; g.fillText(n, on === null ? 24 : 98, y + 31); }); wristT.needsUpdate = true; }
const WR_LINE = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(0, 0, 0), V3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xffe9a8 })); WR_LINE.visible = false;
const _wrc = new THREE.Raycaster(), _wrm = new THREE.Matrix4();
function wristPoint() { let rc = null; for (const i of [0, 1]) { const c = renderer.xr.getController(i); if (c.userData.hand === "right") rc = c; } if (!rc || !wrist.visible) { WR.hover = null; WR_LINE.visible = false; return; }
  if (WR_LINE.parent !== rc) rc.add(WR_LINE); _wrc.ray.origin.setFromMatrixPosition(rc.matrixWorld); _wrc.ray.direction.set(0, 0, -1).applyMatrix4(_wrm.extractRotation(rc.matrixWorld)); const h = _wrc.intersectObject(wrist, false)[0]; let id = null;
  if (h && h.uv && h.distance < 1.2) { const x = h.uv.x * 512, y = (1 - h.uv.y) * 512, R = WR.rows.find(([, rx, ry, rw, rh]) => x >= rx && x <= rx + rw && y >= ry && y <= ry + rh); id = R ? R[0] : null; WR_LINE.visible = true; WR_LINE.scale.z = h.distance; } else WR_LINE.visible = false;
  if (id !== WR.hover) { WR.hover = id; WR.dirty = true; } if (WR.dirty) { WR.dirty = false; drawWrist(); } }
function wristPress(id) { if (id === "mappage") WR.page = "map"; else if (id === "menu") WR.page = "menu"; else if (id === "next") goPlace(placeI + 1); else if (id === "moment") goMoment(-1); else showSet(id, !SHOW[id]); WR.dirty = true; }

// ---------- walking: keyboard and mouse; in VR the left stick walks, the right stick turns in steps ----------
const ME = { x: 0, z: 0, y: 0, yaw: 0, pitch: -0.05 }; let FAST = false, started = false, ready = false, drag = null;
const headingYaw = () => { if (renderer.xr.isPresenting) { camera.getWorldDirection(_cd); return Math.atan2(-_cd.x, -_cd.z); } return ME.yaw; };
const keys = {}, prevB = {}; let snapOK = true;
addEventListener("keydown", e => { keys[e.code] = true; if (!started) return; const k = e.code;
  if (k === "KeyO") { if (SHOWD.style.display === "none") { drawShowList(); SHOWD.style.display = "block"; } else SHOWD.style.display = "none"; } else if (k === "KeyH") showSet("all", !SHOW.all); else if (k === "KeyL") showSet("labels", !SHOW.labels); else if (k === "KeyM") showSet("map", !SHOW.map);
  else if (k === "KeyT") { rateI = (rateI + 1) % RATES.length; note("Time: " + RATES[rateI][1] + ".", 3); } else if (k === "KeyF") { FAST = !FAST; note(FAST ? "<b>Fast walking</b>: eight times walking speed (not real)." : "Fast walking off.", 3); } else if (k === "KeyJ") showList(); else if (k === "BracketRight") goPlace(placeI + 1); else if (k === "KeyN" && typeof goMoment === "function") goMoment(-1); else if (k === "BracketLeft") goPlace(placeI - 1); else if (k === "Escape") { LIST.style.display = "none"; SHOWD.style.display = "none"; } });
addEventListener("keyup", e => { keys[e.code] = false; });
renderer.domElement.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY }; start(); }); addEventListener("pointerup", () => drag = null);
addEventListener("pointermove", e => { if (!drag) return; ME.yaw -= (e.clientX - drag.x) * 0.004; ME.pitch = clampN(ME.pitch - (e.clientY - drag.y) * 0.004, -1.3, 1.3); drag = { x: e.clientX, y: e.clientY }; });
function collide(p, r) { for (const b of BLN(p.x, p.z)) { const c = Math.cos(b.yaw), s = Math.sin(b.yaw), dx = p.x - b.x, dz = p.z - b.z, lu = dx * c - dz * s, lv = dx * s + dz * c, ou = b.L / 2 + r - Math.abs(lu), ov = b.W / 2 + r - Math.abs(lv);
    if (ou > 0 && ov > 0) { if (ou < ov) { const m = Math.sign(lu) * ou; p.x += m * c; p.z -= m * s; } else { const m = Math.sign(lv) * ov; p.x += m * s; p.z += m * c; } } } }
const BGRID = new Map(), bgk = (x, z) => Math.floor(x / 25) * 100000 + Math.floor(z / 25);
function indexBL() { for (const b of BL) { const r = Math.hypot(b.L, b.W) / 2 + 2; for (let x = b.x - r; x <= b.x + r; x += 12) for (let z = b.z - r; z <= b.z + r; z += 12) { const k = bgk(x, z); if (!BGRID.has(k)) BGRID.set(k, new Set()); BGRID.get(k).add(b); } } }
const BLN = (x, z) => BGRID.get(bgk(x, z)) || [];
function step(dt) { let f = 0, r = 0, run = false, dirYaw = ME.yaw; if (keys.KeyW || keys.ArrowUp) f += 1; if (keys.KeyS || keys.ArrowDown) f -= 1; if (keys.KeyD) r += 1; if (keys.KeyA) r -= 1; if (keys.ArrowLeft) ME.yaw += 1.6 * dt; if (keys.ArrowRight) ME.yaw -= 1.6 * dt; if (keys.ShiftLeft || keys.ShiftRight) run = true;
  const s = renderer.xr.getSession && renderer.xr.getSession(); if (s) for (const src of s.inputSources) { const gp = src.gamepad; if (!gp) continue; const h = src.handedness, ax = gp.axes[2] || 0, ay = gp.axes[3] || 0, b = i => gp.buttons[i] && gp.buttons[i].pressed, once = i => { const id = h + i, p = b(i), q = p && !prevB[id]; prevB[id] = p; return q; };
    if (h === "left") { if (Math.abs(ax) > 0.15 || Math.abs(ay) > 0.15) { r = ax; f = -ay; camera.getWorldDirection(_cd); dirYaw = Math.atan2(-_cd.x, -_cd.z); } if ((gp.buttons[0]?.value || 0) > 0.5) run = true; if (once(4)) { FAST = !FAST; note(FAST ? "Fast walking (not real)" : "Fast walking off", 3); } if (once(5)) { rateI = (rateI + 1) % RATES.length; } if (once(3)) showSet("all", !SHOW.all); }
    if (h === "right") { if (Math.abs(ax) > 0.7 && snapOK) { ME.yaw -= Math.sign(ax) * Math.PI / 6; snapOK = false; } else if (Math.abs(ax) < 0.3) snapOK = true; if (once(5)) goPlace(placeI + 1); } }
  const sp = (run ? 3.4 : 1.4) * (FAST ? 8 : 1), c = Math.cos(dirYaw), sn = Math.sin(dirYaw); const ox = ME.x, oz = ME.z;
  ME.x += (-sn * f + c * r) * sp * dt; ME.z += (-c * f - sn * r) * sp * dt; collide(ME, 0.3); if (!isLand(ME.x, ME.z) && !onWharf(ME.x, ME.z)) { ME.x = ox; ME.z = oz; }
  const g = Math.max(ground(ME.x, ME.z), onWharf(ME.x, ME.z) ? 2.0 : -9); ME.y = ME.y ? lerpN(ME.y, g, 1 - Math.exp(-dt * 10)) : g; }
function onWharf(x, z) { for (const w of WHARVES) if (x > w.x0 - 1 && x < w.x1 && Math.abs(z - w.z) < w.w / 2) return true; return false; }
function start() { if (started || !ready) return; started = true; document.getElementById("intro")?.classList.add("gone"); hudT = 0; initSound?.(); note("Boston, Sunday morning, 17 January 1706 (6 January 1705/6 by the calendar then). Snow fell on Saturday night, and the town is walking to meeting. Walk with W A S D and drag to look; J lists the places and the times of day; N goes to the next time; O chooses what is shown.", 12); }
const VRB = document.getElementById("vr");
if (navigator.xr && VRB) navigator.xr.isSessionSupported("immersive-vr").then(ok => { if (!ok) return; VRB.style.display = "block"; VRB.onclick = async () => { start(); const s = await navigator.xr.requestSession("immersive-vr", { optionalFeatures: ["local-floor"] }); renderer.xr.setReferenceSpaceType("local-floor"); await renderer.xr.setSession(s); wrist.visible = true; WR.dirty = true; hideCard(); }; });
renderer.xr.addEventListener("sessionend", () => { wrist.visible = false; vrPanel.visible = false; });
let initSound = null;

// ---------- building it all, then the loop ----------
async function init() { const msg = document.querySelector("#intro .dim:last-child");
  [TER.f, TER.c] = await Promise.all([loadTerrain(B_TERRAIN_FINE), loadTerrain(B_TERRAIN_COARSE)]);
  B_STREETS.forEach((s, i) => { const P = flat(s[3]); STREETS.push({ kind: s[0], old: s[1], name: s[2], P }); indexStreet(P, s[0], i); });
  for (const c of B_CREEK) CREEK.push(flat(c));
  buildLandmarks(); buildWaterfront(); buildCreek(); buildCauseway(); buildHouses(); drawKit(); buildWindmills(); buildBurials(); buildTrees(); buildShips(); buildPlaces(); indexBL(); buildMapImage();
  // the start: in the main street before the South meetinghouse, just after nine, the bell ringing and the town walking to meeting
  { const P = PL.find(p => p.id === "oldsouth"); ME.x = P.x + 12; ME.z = P.z + 14; const r = streetNear(ME.x, ME.z, 40); if (r) { ME.x = r.x; ME.z = r.z; } ME.yaw = Math.atan2(-(P.x - ME.x), -(P.z - ME.z)); FOC.x = ME.x; FOC.z = ME.z; }
  if (typeof initPeople === "function") initPeople(); updateGround(true); ready = true; if (msg) msg.textContent = "Ready. Click anywhere to begin."; }
const clock = new THREE.Clock(); let frameN = 0;
renderer.setAnimationLoop(() => { const dt = Math.min(clock.getDelta(), 0.05); frameN++; if (!ready) { renderer.render(scene, camera); return; }
  tHour += dt * RATES[rateI][0] / 3600; skyU.t.value += dt; if (noteT > 0 && (noteT -= dt) <= 0) NOTE.style.display = "none";
  if (started) step(dt); FOC.x = ME.x; FOC.z = ME.z; updateGround(); updateSmoke(dt); updatePlaces(dt); if (started) updateHud(dt); if (renderer.xr.isPresenting) wristPoint();
  rig.position.set(ME.x, ME.y, ME.z); if (renderer.xr.isPresenting) rig.rotation.set(0, ME.yaw, 0); else { rig.rotation.set(0, 0, 0); camera.position.set(0, 1.62, 0); camera.rotation.set(ME.pitch, ME.yaw, 0, "YXZ"); }
  if (typeof updatePeople === "function") updatePeople(dt); if (typeof updateSound === "function") updateSound(dt);
  const s = updateSky(); sunL.position.set(FOC.x + s.x * 200, ME.y + s.y * 200, FOC.z + s.z * 200); sunL.target.position.set(FOC.x, ME.y, FOC.z);
  renderer.render(scene, camera); });
init();
