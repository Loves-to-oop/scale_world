// fens.js -- Bronze Age Britain, c. 900 BC: the Flag Fen basin on the western edge of the Fens (east of today's Peterborough), a 20 x 20 km
// square of real ground. Walk (or pole a logboat) through reed fen and meres, out along the Flag Fen post alignment in its last years of use,
// and into a farmstead on the fen edge where people go about a summer day. Built into fens.html by build.py with fens_village.js and fens_loop.js.
//
// Ground: OS Terrain 50 (Contains OS data (c) Crown copyright and database right 2026, OGL v3), edited for 900 BC in bronze_data/src/make_fens.py:
// the drained fen raised back to a wet peat surface (ESTIMATE), modern pits filled, a river course along the lowest ground through the Must Farm
// channel (APPROXIMATE). Everything placed by rule rather than from a find (farmsteads, fields, woods) is generated, and says so when you ask.
const IS_HEADSET = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
const renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, IS_HEADSET ? 1 : 1.5)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.3; renderer.xr.enabled = true; renderer.shadowMap.enabled = !IS_HEADSET; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 9000), rig = new THREE.Group(); rig.add(camera); scene.add(rig); camera.position.set(0, 1.6, 0);
addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clampN = THREE.MathUtils.clamp, lerpN = THREE.MathUtils.lerp, sstep = THREE.MathUtils.smoothstep, DEG = Math.PI / 180, TAU = Math.PI * 2;
const hash2 = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
let sd = 900; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * rnd();
function vnoise(x, z) { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  return lerpN(lerpN(hash2(i, j), hash2(i + 1, j), u), lerpN(hash2(i, j + 1), hash2(i + 1, j + 1), u), v); }
const fbm2 = (x, z) => vnoise(x, z) * 0.5 + vnoise(x * 2.03, z * 2.03) * 0.3 + vnoise(x * 4.1, z * 4.1) * 0.2;
const canvasTex = (w, h, draw, rep = [1, 1], srgb = true) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

// ---------- the ground, from the grid ----------
const G = (() => { const b = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)); const hb = b(FENS.h), cb = b(FENS.c);
  const h = new Int16Array(hb.buffer, hb.byteOffset, hb.length / 2).slice();
  // the reed fen stands in shallow water, with tussocks and drier hummocks here and there (ESTIMATE: summer water a few tens of cm deep)
  for (let j = 0; j < FENS.n; j++) for (let i = 0; i < FENS.n; i++) { const k = j * FENS.n + i; if (cb[k] !== 1) continue; const t = hash2(i * 0.37, j * 0.41), hum = vnoise(i / 3.1, j / 3.1);
    h[k] = Math.min(h[k], Math.round((1.12 - 0.22 + (hum > 0.72 ? 0.3 : 0) + (t - 0.5) * 0.12) * 100)); }
  return { n: FENS.n, dx: FENS.dx, x0: FENS.x0, z0: FENS.z0, h, c: cb, water: FENS.water }; })();
const HALF = G.n * G.dx / 2, XMIN = G.x0 - G.dx / 2, ZMIN = G.z0 - G.dx / 2, XMAX = XMIN + G.n * G.dx, ZMAX = ZMIN + G.n * G.dx;
function cellH(i, j) { i = clampN(i, 0, G.n - 1); j = clampN(j, 0, G.n - 1); return G.h[j * G.n + i] / 100; }
function cellC(i, j) { i = clampN(i, 0, G.n - 1); j = clampN(j, 0, G.n - 1); return G.c[j * G.n + i]; }
function rawH(x, z) { const fx = (x - G.x0) / G.dx, fz = (z - G.z0) / G.dx, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  return lerpN(lerpN(cellH(i, j), cellH(i + 1, j), u), lerpN(cellH(i, j + 1), cellH(i + 1, j + 1), u), v); }
function clsAt(x, z) { return cellC(Math.round((x - G.x0) / G.dx), Math.round((z - G.z0) / G.dx)); }
// how wet a place is (0 dry .. 1 fen), smoothly
function wetAt(x, z) { const fx = (x - G.x0) / G.dx, fz = (z - G.z0) / G.dx, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, w = (a, b) => cellC(a, b) ? 1 : 0;
  return lerpN(lerpN(w(i, j), w(i + 1, j), u), lerpN(w(i, j + 1), w(i + 1, j + 1), u), v); }
// small relief below the 50 m grid: tussocks and hollows on the fen, gentle swells on dry ground (generated)
function groundH(x, z) { const w = wetAt(x, z); return rawH(x, z) + (fbm2(x / 23, z / 23) - 0.5) * (0.5 - 0.25 * w) + (vnoise(x / 4.3, z / 4.3) - 0.5) * 0.12 + FLAT.adj(x, z); }
const FLAT = { list: [], adj(x, z) { let a = 0; for (const f of this.list) { const d = Math.hypot(x - f.x, z - f.z); if (d < f.r + 12) { const k = 1 - sstep(d, f.r, f.r + 12); a += (f.y - (rawH(x, z) + (fbm2(x / 23, z / 23) - 0.5) * 0.5)) * k; } } return a; } };   // levelled house sites
const WATER_Y = 1.12;   // ESTIMATE: shallow standing water over most of the peat surface in summer (the fen was wet enough for Must Farm to be built over open water c. 850 BC)

// ---------- sky, sun, haze ----------
const SKY_U = { sunDir: { value: V3(0.4, 0.6, -0.5).normalize() }, dayK: { value: 1 } };
const SKY = new THREE.Mesh(new THREE.SphereGeometry(8000, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: SKY_U,
  vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }",
  fragmentShader: `uniform vec3 sunDir; uniform float dayK; varying vec3 vP; void main(){ float h = max(vP.y, 0.0);
    vec3 zen = mix(vec3(0.02,0.03,0.07), vec3(0.33,0.5,0.75), dayK), hor = mix(vec3(0.06,0.07,0.1), vec3(0.78,0.82,0.83), dayK);
    vec3 c = mix(hor, zen, pow(h, 0.45)); float s = max(dot(vP, sunDir), 0.0); c += vec3(1.0,0.85,0.6) * (pow(s, 600.0) * 4.0 + pow(s, 8.0) * 0.18) * dayK;
    float sunset = (1.0 - abs(sunDir.y) * 3.0); c = mix(c, c * vec3(1.25, 0.85, 0.65), clamp(sunset, 0.0, 1.0) * (1.0 - h) * 0.6);
    gl_FragColor = vec4(c, 1.0); }` }));
SKY.renderOrder = -10; scene.add(SKY);
scene.fog = new THREE.Fog(0xc4ccd0, 400, IS_HEADSET ? 3200 : 4500);
const HEMI = new THREE.HemisphereLight(0xdde6ee, 0x4e5a34, 1.15); scene.add(HEMI);
const SUN = new THREE.DirectionalLight(0xfff0d8, 2.6); SUN.castShadow = !IS_HEADSET; SUN.shadow.mapSize.set(2048, 2048); Object.assign(SUN.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 300 });
SUN.shadow.bias = -0.0004; SUN.shadow.normalBias = 0.03; scene.add(SUN, SUN.target);
let HOUR = 9.5;   // a summer day: sunrise c. 4:45, sunset c. 21:15 at 52.6 N in late June (solar time)
function setSun(hr) { HOUR = hr; const dec = 23.3 * DEG, lat = 52.57 * DEG, ha = (hr - 12) * 15 * DEG;
  const alt = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha));
  const az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(lat) - Math.tan(dec) * Math.cos(lat));   // from south, westward positive
  const d = V3(-Math.sin(az) * Math.cos(alt), Math.sin(alt), Math.cos(az) * Math.cos(alt)).normalize();   // x east, z south
  SKY_U.sunDir.value.copy(d); const day = sstep(d.y, -0.08, 0.12); SKY_U.dayK.value = day;
  SUN.intensity = 2.6 * sstep(d.y, -0.02, 0.2); SUN.color.setHSL(0.09, 0.6, lerpN(0.6, 0.92, sstep(d.y, 0, 0.4)));
  HEMI.intensity = lerpN(0.12, 1.15, day); scene.fog.color.setRGB(lerpN(0.05, 0.77, day), lerpN(0.06, 0.8, day), lerpN(0.09, 0.82, day)); SUN.userData.dir = d; }
setSun(HOUR);

// ---------- terrain: the whole square coarse, and fine chunks round you ----------
const groundTex = canvasTex(512, 512, (g, w, h) => { g.fillStyle = "#808080"; g.fillRect(0, 0, w, h); for (let k = 0; k < 30000; k++) { const x = rnd() * w, y = rnd() * h, l = 3 + rnd() * 8, a = rnd() * TAU, v = 100 + rnd() * 70 | 0;
  g.strokeStyle = `rgba(${v},${v},${v},.5)`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l * 0.3, y - l); g.stroke(); } }, [1, 1]);
const COL = { grass: new THREE.Color(0x86984a), grass2: new THREE.Color(0xa3a25a), fen: new THREE.Color(0x857f4c), fenWet: new THREE.Color(0x5e5a3c), mud: new THREE.Color(0x5d513d),
  wood: new THREE.Color(0x56683a), field: new THREE.Color(0xa99c5c), track: new THREE.Color(0x8c7b5a) };
const LANDUSE = { at: () => null };   // filled by the village code: fields, tracks, yards
function groundColor(x, z, y, out) { const w = wetAt(x, z), n = fbm2(x / 60, z / 60), n2 = vnoise(x / 9, z / 9);
  out.copy(COL.grass).lerp(COL.grass2, sstep(n, 0.45, 0.75) * 0.7);
  if (WOOD.at(x, z) > 0.5) out.lerp(COL.wood, 0.55);
  out.lerp(COL.fen, sstep(w, 0.15, 0.6)); if (y < WATER_Y + 0.15) out.lerp(COL.mud, sstep(WATER_Y + 0.15 - y, 0, 0.25)); if (w > 0.5) out.lerp(COL.fenWet, sstep(n2, 0.5, 0.9) * 0.4);
  const lu = LANDUSE.at(x, z); if (lu) out.lerp(lu.c, lu.k);
  out.multiplyScalar(0.92 + n2 * 0.16); return out; }
// woodland on dry ground: about a quarter wooded (the pollen picture for the region's open land is c. 70% open; GENERATED patches), alder and willow carr round the fen edge
const WOOD = { at(x, z) { const c = clsAt(x, z); if (c === 2 || c === 3) return 0; const n = fbm2(x / 700 + 13, z / 700 - 7) + (vnoise(x / 120, z / 120) - 0.5) * 0.25;
    if (c === 1) { const edge = wetAt(x, z); return edge < 0.85 && n > 0.48 ? 1 : 0; } return n > 0.6 ? 1 : 0; },
  kind(x, z) { return clsAt(x, z) === 1 || wetAt(x, z) > 0.3 ? "carr" : "oak"; } };
const TER_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, map: groundTex, roughness: 0.97 });
TER_MAT.onBeforeCompile = s => { s.uniforms.uNear = NEAR_U.uNear; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vW;").replace("#include <uv_vertex>", "#include <uv_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xz;\n#ifdef USE_MAP\nvMapUv = vW / 6.0;\n#endif");
  s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vW;"); };
const NEAR_U = { uNear: { value: new THREE.Vector4(0, 0, 0, 0) } };   // the square the fine chunks cover: x, z, half-size, on
const FAR_MAT = TER_MAT.clone(); FAR_MAT.onBeforeCompile = s => { s.uniforms.uNear = NEAR_U.uNear;
  s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vW;").replace("#include <uv_vertex>", "#include <uv_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xz;\n#ifdef USE_MAP\nvMapUv = vW / 6.0;\n#endif");
  s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vW; uniform vec4 uNear;").replace("void main() {", "void main() {\n if (uNear.w > 0.5 && abs(vW.x - uNear.x) < uNear.z && abs(vW.y - uNear.y) < uNear.z) discard;"); };
const FAR = (() => { const S = IS_HEADSET ? 130 : 180, size = G.n * G.dx, g = new THREE.PlaneGeometry(size, size, S, S).rotateX(-Math.PI / 2); g.translate(XMIN + size / 2, 0, ZMIN + size / 2);
  const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = rawH(x, z); p.setY(i, y); groundColor(x, z, y, c); col.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, FAR_MAT); m.receiveShadow = false; m.matrixAutoUpdate = false; return m; })();
scene.add(FAR);
const CH = 128, SEG = IS_HEADSET ? 32 : 48, RAD = IS_HEADSET ? 1 : 2, CHUNKS = new Map();
function makeChunk(ci, cj) { const g = new THREE.PlaneGeometry(CH, CH, SEG, SEG).rotateX(-Math.PI / 2); g.translate(ci * CH + CH / 2, 0, cj * CH + CH / 2);
  const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = groundH(x, z); p.setY(i, y); groundColor(x, z, y, c); col.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, TER_MAT); m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m);
  const C = { ci, cj, mesh: m, veg: [] }; VEG.fill(C); return C; }
let chunkKey = "";
function updateChunks(x, z) { const ci = Math.floor(x / CH), cj = Math.floor(z / CH), key = ci + "," + cj; if (key === chunkKey) return false; chunkKey = key;
  for (const [k, C] of CHUNKS) if (Math.abs(C.ci - ci) > RAD || Math.abs(C.cj - cj) > RAD) { scene.remove(C.mesh); C.mesh.geometry.dispose(); CHUNKS.delete(k); }
  for (let i = -RAD; i <= RAD; i++) for (let j = -RAD; j <= RAD; j++) { const k = (ci + i) + "," + (cj + j); if (!CHUNKS.has(k)) CHUNKS.set(k, makeChunk(ci + i, cj + j)); }
  NEAR_U.uNear.value.set((ci + 0.5) * CH, (cj + 0.5) * CH, (RAD + 0.5) * CH - 1, 1); VEG.rebuild(); return true; }

// ---------- water: the fen's standing water, the meres and the river ----------
const WATER_MAT = new THREE.MeshStandardMaterial({ color: 0x3d4a44, roughness: 0.08, metalness: 0.0, transparent: true, opacity: 0.86 });
WATER_MAT.onBeforeCompile = s => { s.uniforms.uT = WATER_T; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
  s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP; uniform float uT;")
    .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n{ float a = sin(vWP.x*0.9 + uT*1.1) * cos(vWP.z*0.7 - uT*0.8) + sin((vWP.x+vWP.z)*2.3 + uT*1.7)*0.5; normal = normalize(normal + vec3(a*0.035, 0.0, cos(vWP.x*1.3 - uT)*0.035)); }"); };
const WATER_T = { value: 0 };
const WATER = new THREE.Mesh(new THREE.PlaneGeometry(G.n * G.dx, G.n * G.dx).rotateX(-Math.PI / 2), WATER_MAT); WATER.position.set(XMIN + HALF, WATER_Y, ZMIN + HALF); WATER.renderOrder = 2; scene.add(WATER);
// the river: a ribbon whose surface steps down from the Nene valley to the fen (heights from the ground under it)
const RIVER = (() => { const P = FENS.river; let surf = P.map(([x, z]) => Math.max(WATER_Y, rawH(x, z) + 0.95));
  for (let i = 1; i < surf.length; i++) surf[i] = Math.min(surf[i], surf[i - 1]);   // never running uphill
  const pos = [], idx = []; for (let i = 0; i < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L, w = P[i][2] * 0.5;
    pos.push(P[i][0] + nx * w, surf[i], P[i][1] + nz * w, P[i][0] - nx * w, surf[i], P[i][1] - nz * w); if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, WATER_MAT); m.renderOrder = 2; scene.add(m); return { mesh: m, surf }; })();
function riverInfo(x, z) { let best = 1e9, k = 0; const P = FENS.river; for (let i = 0; i < P.length; i++) { const d = Math.hypot(x - P[i][0], z - P[i][1]); if (d < best) { best = d; k = i; } } return { d: best, i: k, y: RIVER.surf[k], w: P[k][2] }; }
function waterAt(x, z) { const r = riverInfo(x, z); return r.d < r.w * 0.6 ? Math.max(r.y, WATER_Y) : WATER_Y; }

// ---------- plants: reeds on the fen, trees in the woods and carr, tall grass (instanced, round you) ----------
const reedTex = canvasTex(128, 256, (g, w, h) => { g.clearRect(0, 0, w, h); for (let k = 0; k < 40; k++) { const x = 6 + rnd() * (w - 12), top = 14 + rnd() * 80, lean = 6 + rnd() * 14, v = 120 + rnd() * 50 | 0;
  g.strokeStyle = `rgb(${v + 10},${v + 22},${v - 50})`; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + lean * 0.2, h * 0.5, x + lean, top); g.stroke();
  for (let l = 0; l < 3; l++) { const yy = h * (0.3 + rnd() * 0.55), dx = (rnd() < 0.5 ? -1 : 1) * (14 + rnd() * 20); g.strokeStyle = `rgb(${v - 10},${v + 25},${v - 55})`; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x + lean * (1 - yy / h) * 0.6, yy); g.quadraticCurveTo(x + dx * 0.6, yy - 6, x + dx, yy + 10); g.stroke(); }
  if (rnd() < 0.75) for (let f = 0; f < 26; f++) { const t = rnd(), px = x + lean + t * 9 + (rnd() - 0.5) * 6, py = top + t * 22 + (rnd() - 0.5) * 4; g.strokeStyle = `rgba(${105 + rnd() * 40 | 0},${75 + rnd() * 25 | 0},${70 + rnd() * 25 | 0},.85)`; g.lineWidth = 1; g.beginPath(); g.moveTo(px, py); g.lineTo(px + 3 + rnd() * 5, py + 4 + rnd() * 6); g.stroke(); } } }, [1, 1]);
reedTex.wrapS = reedTex.wrapT = THREE.ClampToEdgeWrapping;
const grassTex = canvasTex(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); for (let k = 0; k < 60; k++) { const x = 4 + rnd() * (w - 8), top = 20 + rnd() * 70, lean = (rnd() - 0.5) * 30, v = 80 + rnd() * 70 | 0;
  g.strokeStyle = `rgb(${v + 10},${v + 22},${v - 40})`; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x, h * 0.6, x + lean, top); g.stroke(); } }, [1, 1]);
grassTex.wrapS = grassTex.wrapT = THREE.ClampToEdgeWrapping;
function crossQuads(w, h) { const a = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), b = a.clone().rotateY(Math.PI / 2), c = a.clone().rotateY(Math.PI / 4); return BufferGeometryUtils.mergeGeometries([a, b, c]); }
const cardMat = (map) => { const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.95 }); m.alphaToCoverage = true; return m; };
// trees: a few shapes built once (trunk + lumpy crown), coloured per vertex; far away, cards
const leafTex = (kind) => canvasTex(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); for (let k = 0; k < (kind === "oak" ? 900 : 700); k++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * 118, x = w / 2 + Math.cos(a) * r, y = h / 2 + Math.sin(a) * r * 0.9, v = rnd(), edge = r / 118;
    g.fillStyle = kind === "oak" ? `rgb(${45 + v * 50 + edge * 20 | 0},${70 + v * 55 + edge * 10 | 0},${28 + v * 20 | 0})` : `rgb(${60 + v * 45 | 0},${85 + v * 50 | 0},${45 + v * 25 | 0})`;
    g.save(); g.translate(x, y); g.rotate(rnd() * TAU); g.beginPath(); g.ellipse(0, 0, kind === "oak" ? 5.5 : 6.5, kind === "oak" ? 3.2 : 2.2, 0, 0, TAU); g.fill(); g.restore(); } }, [1, 1]);
const LEAF_MAT = { oak: null, carr: null };
function treeGeo(kind, seed) { sd = 1000 + seed * 77; const wood = [], leaves = [], H = kind === "oak" ? rr(11, 16) : rr(7, 11), tr = kind === "oak" ? 0.32 : 0.18, bark = kind === "oak" ? 0x4d4337 : 0x5d564a;
  wood.push(paint(new THREE.CylinderGeometry(tr * 0.55, tr, H * 0.6, 7, 1).translate(0, H * 0.3, 0), bark));
  const nb = kind === "oak" ? 6 : 4; for (let k = 0; k < nb; k++) { const a = TAU * k / nb + rr(-0.3, 0.3), y0 = H * rr(0.4, 0.58), L = H * (kind === "oak" ? rr(0.28, 0.4) : rr(0.18, 0.28)), up = kind === "oak" ? rr(0.35, 0.7) : rr(0.8, 1.2);
    const br = new THREE.CylinderGeometry(tr * 0.12, tr * 0.32, L, 5, 1).translate(0, L / 2, 0); br.rotateZ(-(Math.PI / 2 - up)); br.rotateY(a); br.translate(0, y0, 0); wood.push(paint(br, bark)); }
  const cw = kind === "oak" ? H * 0.38 : H * 0.24, cy = H * (kind === "oak" ? 0.68 : 0.66), nc = kind === "oak" ? 16 : 12;
  for (let k = 0; k < nc; k++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * cw * 0.75, y = cy + (rnd() - 0.4) * cw * (kind === "oak" ? 0.8 : 1.5), s = cw * rr(0.55, 0.85);
    const q = new THREE.PlaneGeometry(s * 1.6, s * 1.4); q.rotateY(rnd() * Math.PI); q.rotateX(rr(-0.5, 0.5)); q.translate(Math.cos(a) * r, y, Math.sin(a) * r); leaves.push(q); }
  const W = BufferGeometryUtils.mergeGeometries(wood.map(q => q.index ? q.toNonIndexed() : q)); W.computeVertexNormals();
  const Lg = BufferGeometryUtils.mergeGeometries(leaves); const n = Lg.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);   // leaves lit from above, like a crown
  return { wood: W, leaves: Lg }; }
function paint(g, hex, vary = 0.06) { const c = new THREE.Color(hex), p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = 1 + (hash2(p.getX(i) * 7.1, p.getY(i) * 5.3 + p.getZ(i)) - 0.5) * vary * 2 + p.getY(i) * 0.004; col.set([c.r * k, c.g * k, c.b * k], i * 3); }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3)); return g; }
const treeCard = (kind) => canvasTex(128, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = kind === "oak" ? "#4a4034" : "#5a5246"; g.fillRect(w / 2 - 3, h * 0.55, 6, h * 0.45);
  for (let k = 0; k < 90; k++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * (kind === "oak" ? 52 : 36), x = w / 2 + Math.cos(a) * r, y = h * (kind === "oak" ? 0.36 : 0.4) + Math.sin(a) * r * 1.1, v = rnd();
    g.fillStyle = `rgb(${55 + v * 45 | 0},${78 + v * 50 | 0},${32 + v * 20 | 0})`; g.beginPath(); g.arc(x, y, 3 + rnd() * 6, 0, TAU); g.fill(); } }, [1, 1]);
const VEG = (() => { const TREE_N = IS_HEADSET ? 260 : 700, CARD_N = IS_HEADSET ? 2500 : 6000, REED_N = IS_HEADSET ? 2600 : 6500, GRASS_N = IS_HEADSET ? 1200 : 3000;
  const VMAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const trees = { oak: [0, 1, 2].map(s => treeGeo("oak", s)), carr: [0, 1].map(s => treeGeo("carr", s + 5)) };
  for (const k of ["oak", "carr"]) { const m = new THREE.MeshStandardMaterial({ map: leafTex(k), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.85 }); m.alphaToCoverage = true;
    m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\n normal = normalize(vNormal);"); }; LEAF_MAT[k] = m; }   // both sides of a leaf card lit as the crown
  const IM = {}; for (const k in trees) trees[k].forEach((g, i) => { for (const part of ["wood", "leaves"]) { const m = new THREE.InstancedMesh(g[part], part === "wood" ? VMAT : LEAF_MAT[k], TREE_N); m.count = 0; m.castShadow = true; m.frustumCulled = false; scene.add(m); IM[k + i + part] = m; } });
  const cards = { oak: new THREE.InstancedMesh(crossQuads(14, 16), cardMat(treeCard("oak")), CARD_N), carr: new THREE.InstancedMesh(crossQuads(9, 10), cardMat(treeCard("carr")), CARD_N) };
  for (const k in cards) { cards[k].count = 0; cards[k].frustumCulled = false; scene.add(cards[k]); }
  const reeds = new THREE.InstancedMesh(crossQuads(1.6, 2.4), cardMat(reedTex), REED_N); reeds.count = 0; reeds.frustumCulled = false; scene.add(reeds);
  const grass = new THREE.InstancedMesh(crossQuads(0.7, 0.55), cardMat(grassTex), GRASS_N); grass.count = 0; grass.frustumCulled = false; scene.add(grass);
  const o = new THREE.Object3D(), col = new THREE.Color();
  // tree spots: one candidate per 9 m cell, kept where the woods are
  function spots(x0, z0, x1, z1, step, test) { const out = []; for (let i = Math.floor(x0 / step); i <= x1 / step; i++) for (let j = Math.floor(z0 / step); j <= z1 / step; j++) {
    const x = (i + 0.15 + hash2(i, j) * 0.7) * step, z = (j + 0.15 + hash2(j + 7, i - 3) * 0.7) * step; if (test(x, z, i, j)) out.push([x, z, i, j]); } return out; }
  function rebuild() { const px = camPos.x, pz = camPos.z; for (const k in IM) IM[k].count = 0; for (const k in cards) cards[k].count = 0; reeds.count = 0; grass.count = 0;
    const R3 = IS_HEADSET ? 170 : 260, RC = IS_HEADSET ? 1600 : 2400;
    for (const [x, z, i, j] of spots(px - RC, pz - RC, px + RC, pz + RC, 16, (x, z) => WOOD.at(x, z) > 0.5 && !CLEAR.at(x, z))) { const d = Math.hypot(x - px, z - pz); if (d > RC) continue;
      const kind = WOOD.kind(x, z), y = d < R3 ? groundH(x, z) : rawH(x, z), s = 0.75 + hash2(i * 3, j) * 0.5;
      if (d < R3) { const v = Math.floor(hash2(i, j * 3) * trees[kind].length), mw = IM[kind + v + "wood"], ml = IM[kind + v + "leaves"]; if (mw.count >= TREE_N) continue; o.position.set(x, y - 0.2, z); o.rotation.set(0, hash2(j, i) * TAU, 0); o.scale.setScalar(s); o.updateMatrix(); mw.setMatrixAt(mw.count++, o.matrix); ml.setMatrixAt(ml.count++, o.matrix); }
      else { const m = cards[kind]; if (m.count >= CARD_N) continue; o.position.set(x, y - 0.3, z); o.rotation.set(0, hash2(j, i) * TAU, 0); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(m.count++, o.matrix); } }
    // reeds: dense beds on the fen, thinning where the water is deep
    const RR = IS_HEADSET ? 90 : 140; for (const [x, z, i, j] of spots(px - RR, pz - RR, px + RR, pz + RR, 2.4, (x, z) => clsAt(x, z) === 1 || clsAt(x, z) === 2)) {
      if (reeds.count >= REED_N) break; const d = Math.hypot(x - px, z - pz); if (d > RR) continue; const y = groundH(x, z); if (y < WATER_Y - 0.8 || CLEAR.at(x, z) || hash2(i * 1.3, j * 2.1) > 0.75 + wetAt(x, z) * 0.2) continue;
      o.position.set(x, Math.max(y, WATER_Y - 0.5) - 0.1, z); o.rotation.set(0, hash2(i, j) * TAU, 0); const s = 0.7 + hash2(j, i) * 0.6; o.scale.set(s, s * (0.85 + hash2(i + 9, j) * 0.4), s); o.updateMatrix(); reeds.setMatrixAt(reeds.count, o.matrix);
      col.setHSL(0.13 + hash2(i, j + 5) * 0.04, 0.35, 0.55 + hash2(i + 2, j) * 0.15); reeds.setColorAt(reeds.count++, col); }
    const RG = IS_HEADSET ? 45 : 70; for (const [x, z, i, j] of spots(px - RG, pz - RG, px + RG, pz + RG, 1.7, (x, z) => clsAt(x, z) === 0 && !CLEAR.at(x, z) && !(LANDUSE.at(x, z) || {}).bare)) {
      if (grass.count >= GRASS_N) break; if (Math.hypot(x - px, z - pz) > RG || hash2(i * 3.7, j) > 0.55) continue; o.position.set(x, groundH(x, z) - 0.03, z); o.rotation.set(0, hash2(i, j) * TAU, 0); o.scale.setScalar(0.6 + hash2(j, i) * 0.9); o.updateMatrix(); grass.setMatrixAt(grass.count, o.matrix);
      col.setHSL(0.15 + hash2(i, j) * 0.05, 0.25, 0.5 + hash2(j, i) * 0.18); grass.setColorAt(grass.count++, col); }
    for (const m of [...Object.values(IM), ...Object.values(cards), reeds, grass]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }
  return { fill() {}, rebuild, reeds, grass }; })();
const CLEAR = { list: [], at(x, z) { for (const c of this.list) if (Math.abs(x - c.x) < c.r && Math.abs(z - c.z) < c.r && Math.hypot(x - c.x, z - c.z) < c.r) return true; return false; } };   // kept free of trees and reeds (yards, the causeway)
const camPos = V3();
