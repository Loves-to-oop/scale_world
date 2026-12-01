// ---------- sky, sun, haze: a clear spring sky with a little high cloud, dust haze low down ----------
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { up: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sd: { value: V3(0, 1, 0) }, tm: { value: 0 } },
  vertexShader: "varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
  fragmentShader: `#define OCT ${IS_HEADSET ? 3 : 4}
uniform vec3 up, hor, sd; uniform float tm; varying vec3 vp;
float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float nn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hh(i), hh(i + vec2(1.0, 0.0)), f.x), mix(hh(i + vec2(0.0, 1.0)), hh(i + vec2(1.0, 1.0)), f.x), f.y); }
float fb(vec2 p){ float s = 0.0, a = 0.5; for (int k = 0; k < OCT; k++) { s += a * nn(p); p = p * 2.03 + 17.0; a *= 0.5; } return s; }
void main(){ vec3 d = normalize(vp); float y = max(d.y, 0.0); vec3 c = mix(hor, up, pow(y, 0.5)); float s = max(dot(d, sd), 0.0), sv = smoothstep(-0.06, 0.02, sd.y);
  c += vec3(1.0, 0.85, 0.65) * (pow(s, 6.0) * 0.25 + pow(s, 64.0) * 0.6) * sv;
  if (d.y > 0.0) { vec2 q = d.xz / (d.y + 0.15) * 0.8 + vec2(tm * 0.0005, 0.0); float f = fb(q * vec2(1.0, 3.0)); float cl = smoothstep(0.62, 0.85, f) * smoothstep(0.02, 0.15, d.y) * 0.55; c = mix(c, vec3(max(max(hor.r, hor.g), hor.b) * 1.05), cl); }
  gl_FragColor = vec4(c, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
const sky = new THREE.Mesh(new THREE.SphereGeometry(50000, 32, 16), skyMat); sky.renderOrder = -1; WORLD.add(sky);
scene.fog = new THREE.FogExp2(0xd8d0c0, IS_HEADSET ? 0.00011 : 0.00008);
const sun = new THREE.DirectionalLight(0xfff2dc, 2.8), hemi = new THREE.HemisphereLight(0xc8d8ea, 0x8a7a5a, 1.0); WORLD.add(sun, sun.target, hemi);
const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(400, 24), new THREE.MeshBasicMaterial({ color: 0xfff6e0, fog: false, toneMapped: false })); WORLD.add(sunDisc);
// ripples for the sea and the rivers: a tileable normal map
const RIPPLE = (() => { const c = document.createElement("canvas"), W = 256; c.width = c.height = W; const g = c.getContext("2d"), D = g.createImageData(W, W), H = new Float32Array(W * W), r = seeded(77), wv = [];
  for (let k = 0; k < 24; k++) wv.push([1 + (r() * 9 | 0), (r() * 9 | 0) - 4, r() * 6.28, 0.3 + r()]); for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { let v = 0; for (const [a, b, p, s] of wv) v += Math.sin((a * i + b * j) / W * 6.283 + p) / (a + Math.abs(b)) * s; H[j * W + i] = v; }
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const dx = H[j * W + (i + 1) % W] - H[j * W + (i + W - 1) % W], dy = H[((j + 1) % W) * W + i] - H[((j + W - 1) % W) * W + i], l = Math.hypot(dx * 6, dy * 6, 1), k = 4 * (j * W + i); D.data[k] = (-dx * 6 / l * 0.5 + 0.5) * 255; D.data[k + 1] = (-dy * 6 / l * 0.5 + 0.5) * 255; D.data[k + 2] = (1 / l * 0.5 + 0.5) * 255; D.data[k + 3] = 255; }
  g.putImageData(D, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
const seaMat = new THREE.MeshStandardMaterial({ color: 0x2e5a66, roughness: 0.12, metalness: 0.1, normalMap: RIPPLE, normalScale: new THREE.Vector2(0.4, 0.4) }); seaMat.normalMap.repeat.set(3000, 3000);
const water = new THREE.Mesh(new THREE.PlaneGeometry(120000, 120000).rotateX(-Math.PI / 2), seaMat); water.position.y = WATER; WORLD.add(water);
// the rivers: ribbons of water at their own level, rebuilt round the train as it goes (the Euphrates at Mari is 175 m above the sea)
const riverMat = new THREE.MeshStandardMaterial({ color: 0x5a6a58, roughness: 0.14, metalness: 0.05, normalMap: RIPPLE.clone(), normalScale: new THREE.Vector2(0.35, 0.35) }); riverMat.normalMap.repeat.set(1, 1);
const RIBBONS = []; let ribbonAt = { x: 1e12, z: 1e12 };
function buildRivers(cx, cz) { for (const m of RIBBONS) { unanchor(m); m.geometry.dispose(); } RIBBONS.length = 0; ribbonAt = { x: cx, z: cz };
  for (const [, R, w] of RIVERS) { if (R.d(cx, cz, 2e4) > 2e4) continue; const pos = [], uv = [], idx = []; let n = 0, prevOk = false;
    for (let i = 1; i < R.P.length; i++) { const [ax, az] = R.P[i - 1], [bx, bz] = R.P[i], L = Math.hypot(bx - ax, bz - az), steps = Math.ceil(L / 150), nx = -(bz - az) / L, nz = (bx - ax) / L;
      for (let k = 0; k <= steps; k++) { const t = k / steps, x = ax + (bx - ax) * t, z = az + (bz - az) * t, ok = Math.hypot(x - cx, z - cz) < 24000; if (!ok) { prevOk = false; continue; }
        const y = riverLevel(x, z) - 0.6; for (const e of [-1, 1]) { pos.push(x + nx * e * w / 2 - cx, y, z + nz * e * w / 2 - cz); uv.push(e * w / 60, (i * 1000 + k * 150) / 60); }
        if (prevOk) { const q = 2 * n; idx.push(q - 2, q, q - 1, q - 1, q, q + 1); } prevOk = true; n++; } }
    if (n < 2) continue; const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, riverMat); m.frustumCulled = false; RIBBONS.push(anchor(m, cx, 0, cz)); } }
// the sun for a date and place: about 10 April (spring; the barley harvest), declination +7.5°
function sunDir(hour, latDeg) { const dec = 7.5 * Math.PI / 180, lat = latDeg * Math.PI / 180, H = (hour - 12) * 15 * Math.PI / 180;
  const el = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H)), az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(lat) - Math.sin(lat) * Math.cos(H));
  return { el, v: V3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)) }; }
// ---------- the ground: nested grids, each twice as coarse as the last, following the train ----------
const GN = IS_HEADSET ? 96 : 128, NLV = IS_HEADSET ? 9 : 10, CELL0 = 2;
const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, map: tex(256, 256, speckle("#c8c8c8", 7000, ["#eeeeee", "#8a8a8a", "#a8a8a8", "#d8d8d8"], 1.5, 3)) });
const LEVELS = [];
for (let k = 0; k < NLV; k++) { const n = GN + 1, geo = new THREE.BufferGeometry(), idx = new Uint16Array(GN * GN * 6); let o = 0;
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.set([a, c, b, b, c, d], o); o += 6; }
  geo.setIndex(new THREE.BufferAttribute(idx, 1)); for (const [nm, sz] of [["position", 3], ["color", 3], ["uv", 2], ["normal", 3]]) geo.setAttribute(nm, new THREE.BufferAttribute(new Float32Array(n * n * sz), sz));
  const mesh = new THREE.Mesh(geo, groundMat); mesh.frustumCulled = false; WORLD.add(mesh); LEVELS.push({ c: CELL0 * 2 ** k, ox: NaN, oz: NaN, H: new Float32Array(n * n), C: new Float32Array(n * n * 3), geo, mesh, dirty: true }); }
const _gc = new THREE.Color(), _c1 = new THREE.Color();
function levelRecentre(L, cx, cz) { const c = L.c, n = GN + 1, step = 2 * c, ox = Math.round(cx / step) * step, oz = Math.round(cz / step) * step; if (ox === L.ox && oz === L.oz) return false;
  const H2 = new Float32Array(n * n), C2 = new Float32Array(n * n * 3), had = !isNaN(L.ox), di = had ? Math.round((ox - L.ox) / c) : 0, dj = had ? Math.round((oz - L.oz) / c) : 0;
  for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) { const k = j * n + i, si = i + di, sj = j + dj; if (had && si >= 0 && si <= GN && sj >= 0 && sj <= GN) { const q = sj * n + si; H2[k] = L.H[q]; C2[3 * k] = L.C[3 * q]; C2[3 * k + 1] = L.C[3 * q + 1]; C2[3 * k + 2] = L.C[3 * q + 2]; continue; }
    const x = ox + (i - GN / 2) * c, z = oz + (j - GN / 2) * c, h = terrainH(x, z); H2[k] = h; groundColor(x, z, h, _gc, c); C2[3 * k] = _gc.r; C2[3 * k + 1] = _gc.g; C2[3 * k + 2] = _gc.b; }
  L.H = H2; L.C = C2; L.ox = ox; L.oz = oz; L.dirty = true; return true; }
function levelWrite(L, F) { const c = L.c, n = GN + 1, p = L.geo.attributes.position.array, uv = L.geo.attributes.uv.array, half = F ? GN / 2 * F.c - c * 1.01 : 0;
  for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) { const k = j * n + i, x = L.ox + (i - GN / 2) * c, z = L.oz + (j - GN / 2) * c, ex = F ? Math.max(Math.abs(x - F.ox), Math.abs(z - F.oz)) : 1e9, inner = ex < half, edge = !inner && ex < half + c * 0.99;
    p[3 * k] = x - ORIGIN.x; p[3 * k + 1] = inner ? L.H[k] - 80 : edge ? L.H[k] - 0.15 - 0.03 * c : L.H[k]; p[3 * k + 2] = z - ORIGIN.z; uv[2 * k] = (x % 6000) / 6; uv[2 * k + 1] = (z % 6000) / 6; }
  const nr = L.geo.attributes.normal.array, H = L.H;
  for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) { const k = j * n + i, i0 = Math.max(0, i - 1), i1 = Math.min(GN, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(GN, j + 1), gx = (H[j * n + i1] - H[j * n + i0]) / ((i1 - i0) * c), gz = (H[j1 * n + i] - H[j0 * n + i]) / ((j1 - j0) * c), l = Math.hypot(gx, 1, gz); nr[3 * k] = -gx / l; nr[3 * k + 1] = 1 / l; nr[3 * k + 2] = -gz / l; }
  L.geo.attributes.color.array.set(L.C); for (const a of ["position", "color", "uv", "normal"]) L.geo.attributes[a].needsUpdate = true; L.dirty = false; }
function updateGround(x, z, budget = 2) { const moved = []; for (let k = 0; k < NLV; k++) if (budget > 0 && levelRecentre(LEVELS[k], x, z)) { budget--; moved[k] = true; }
  for (let k = 0; k < NLV; k++) { const L = LEVELS[k]; if (isNaN(L.ox)) continue; if (L.dirty || moved[k - 1]) levelWrite(L, k ? LEVELS[k - 1] : null); } }
// ---------- the colour of the land, region by region (in April: barley ripening and being cut, the steppe green after the winter rains) ----------
function riverD(x, z, m = 3e4) { let d = 1e12; for (const [, R, w] of RIVERS) d = Math.min(d, R.d(x, z, m) - w / 2); return d; }
function wetland(x, z) { const zn = zoneOf(x, z), d = riverD(x, z, 3e4); if (zn === "sumer") return 1 - sstepN(d, 9000, 16000); if (zn === "euphrates") return 1 - sstepN(d, 1200, 3500); if (zn === "delta") return 1; if (zn === "egypt") return 1 - sstepN(NILE.d(x, z, 2e4), 4500, 6200); return 0; }
function groundColor(x, z, h, c, cell = 2) { const n1 = fbm(x / 70, z / 70, 3), n2 = fbm(x / 900 + 5, z / 900, 3), zn = zoneOf(x, z), fine = cell < 60;
  if (h < 0) { c.setRGB(0.62, 0.58, 0.46); return c; }
  if (typeof TOWNS !== "undefined") for (const T of TOWNS) { if (T.far) continue; const d = Math.hypot(x - T.x, z - T.z); if (d < T.r * 0.95) { c.setRGB(0.70 + 0.06 * n1, 0.62 + 0.05 * n1, 0.48 + 0.04 * n2); return c; } }   // beaten earth and dust in the towns
  const desert = () => c.setRGB(0.80 + 0.06 * n2, 0.70 + 0.05 * n1, 0.52 + 0.04 * n1), steppe = () => c.setRGB(0.62 + 0.08 * n2, 0.58 + 0.06 * n1, 0.40 + 0.03 * n1);
  if (zn === "sinai") { desert(); c.lerp(_c1.setRGB(0.92, 0.86, 0.68), 0.35 * n1); if (seaDist(x, z) > -6000) c.lerp(_c1.setRGB(0.82, 0.80, 0.74), 0.5 * sstepN(-6000, -1000, seaDist(x, z))); return c; }
  if (zn === "levant") { c.setRGB(0.42 + 0.08 * n2, 0.46 + 0.07 * n1, 0.26); const forest = sstepN(fbm(x / 5000 + 31, z / 5000 - 7, 4), 0.48, 0.62); c.lerp(_c1.setRGB(0.20, 0.28, 0.14), forest * 0.7);
    if (fine && fbm(x / 800, z / 800, 2) > 0.55) c.lerp(_c1.setRGB(0.52, 0.52, 0.34), 0.5); if (h > 1400) c.lerp(_c1.setRGB(0.6, 0.58, 0.52), sstepN(h, 1400, 1900)); if (h > 1950) c.lerp(_c1.setRGB(0.95, 0.96, 0.98), sstepN(h, 1950, 2250)); return c; }
  if (zn === "syria") { steppe(); c.lerp(_c1.setRGB(0.46, 0.54, 0.26), 0.55 * sstepN(fbm(x / 7000, z / 7000, 3), 0.42, 0.55)); }
  else if (zn === "euphrates") { steppe(); c.lerp(_c1.setRGB(0.55, 0.58, 0.36), 0.3); }
  else desert();
  const wet = wetland(x, z); if (wet > 0.02) {
    const strip = Math.floor((x * 0.6 + z * 0.8) / 30 + 5 * fbm(x / 500, z / 500, 2)) + Math.floor((z * 0.6 - x * 0.8) / 260) * 17, kind = hash(strip, 7);
    const fc = kind < 0.42 ? _c1.setRGB(0.80, 0.70, 0.36) : kind < 0.58 ? _c1.setRGB(0.70, 0.62, 0.40) : kind < 0.78 ? _c1.setRGB(0.42, 0.55, 0.22) : _c1.setRGB(0.52, 0.42, 0.30);   // ripe barley, stubble, green flax and onions, ploughed
    c.lerp(fine ? fc : _c1.setRGB(0.6, 0.6, 0.32), wet * 0.9);
    const palm = sstepN(fbm(x / 1400 + 9, z / 1400, 3), 0.55, 0.66) * wet; c.lerp(_c1.setRGB(0.18, 0.28, 0.12), palm * 0.8);
    if (zn === "sumer") { const salt = sstepN(fbm(x / 3000 - 4, z / 3000, 3), 0.64, 0.7) * wet; c.lerp(_c1.setRGB(0.86, 0.84, 0.78), salt * 0.7); const marsh = sstepN(fbm(x / 6000 + 2, z / 6000 + 9, 3), 0.56, 0.66) * (1 - sstepN(LAT0 - z / KZ, 31.4, 31.9)); c.lerp(_c1.setRGB(0.24, 0.36, 0.18), marsh * 0.85); }
    if (zn === "delta") { const pap = sstepN(fbm(x / 4000 + 7, z / 4000, 3), 0.58, 0.68); c.lerp(_c1.setRGB(0.16, 0.30, 0.12), pap * 0.85); }
    if (fine && (zn === "sumer" || zn === "delta" || zn === "egypt")) { const can = Math.abs(((x * 0.8 - z * 0.6) / 700 + 3 * fbm(x / 3000, z / 3000, 2)) % 1); if (can < 0.006 * wet) c.setRGB(0.32, 0.38, 0.34); } }
  return c; }
