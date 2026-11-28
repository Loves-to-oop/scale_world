
// ---------- the water: a ribbon along each river, with ripples drifting downstream and the sky reflected in it ----------
const PMREM = new THREE.PMREMGenerator(renderer);
{ const envScene = new THREE.Scene(); const sk = SKY.clone(); sk.material = SKY.material.clone(); sk.material.fog = false; envScene.add(sk); envScene.add(new THREE.HemisphereLight(0xffffff, 0x445544, 1)); scene.environment = PMREM.fromScene(envScene, 0.04).texture; }
groundMat.envMapIntensity = 0.25;
const WATER_NRM = (() => { const N = 256, hgt = new Float32Array(N * N), r = mulberry(11); const per = (x, y, f) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), H = (a, b) => hash2(((a % f) + f) % f, ((b % f) + f) % f); return lerpN(lerpN(H(xi, yi), H(xi + 1, yi), u), lerpN(H(xi, yi + 1), H(xi + 1, yi + 1), u), v); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0, a = 1; for (const f of [8, 16, 32, 64]) { s += a * per(x / N * f, y / N * f * 0.6, f); a *= 0.5; } hgt[y * N + x] = s; }
  const c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d"), img = g.createImageData(N, N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, dx = hgt[y * N + (x + 1) % N] - hgt[y * N + (x + N - 1) % N], dy = hgt[((y + 1) % N) * N + x] - hgt[((y + N - 1) % N) * N + x]; img.data[i * 4] = 128 - dx * 260; img.data[i * 4 + 1] = 128 - dy * 260; img.data[i * 4 + 2] = 255; img.data[i * 4 + 3] = 255; } g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
WATER_NRM.colorSpace = THREE.NoColorSpace; WATER_NRM.repeat.set(1, 1);
// the water surface: two layers of ripples drifting downstream; the sky reflected more strongly the lower you look across it (Fresnel), a glint of
// the sun, the river's own greenish-brown colour looking down into it, and the dark banks reflected near the shore
const SUN_DIR = SUN.position.clone().normalize();
const waterMat = new THREE.ShaderMaterial({ fog: false, uniforms: { time: { value: 0 }, nmap: { value: WATER_NRM }, deep: { value: new THREE.Color(0x26362c) }, skyTop: { value: new THREE.Color(0x4a78b0) }, skyHor: { value: new THREE.Color(0xa8bcc4) }, bank: { value: new THREE.Color(0x1e2a18) }, sunDir: { value: SUN_DIR }, sunCol: { value: new THREE.Color(0xfff2d8) }, fogColor: { value: scene.fog.color }, fogNear: { value: scene.fog.near }, fogFar: { value: scene.fog.far } },
  vertexShader: `attribute float edge; varying vec3 vW; varying vec2 vUv; varying float vEdge; void main() { vUv = uv; vEdge = edge; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform float time; uniform sampler2D nmap; uniform vec3 deep, skyTop, skyHor, bank, sunDir, sunCol, fogColor; uniform float fogNear, fogFar; varying vec3 vW; varying vec2 vUv; varying float vEdge;
    void main() { vec3 a = texture2D(nmap, vUv * 0.9 + vec2(0.0, -time * 0.045)).xyz * 2.0 - 1.0, b = texture2D(nmap, vUv * 0.33 + vec2(time * 0.006, -time * 0.02)).xyz * 2.0 - 1.0, c = texture2D(nmap, vUv * 2.7 + vec2(-time * 0.01, -time * 0.09)).xyz * 2.0 - 1.0;
      vec3 n = normalize(vec3((a.x + b.x + c.x * 0.5) * 0.11, 1.0, (a.y + b.y + c.y * 0.5) * 0.11)); vec3 V = normalize(cameraPosition - vW); float ndv = max(dot(n, V), 0.0), fres = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
      vec3 R = reflect(-V, n); float h = clamp(R.y, 0.0, 1.0); vec3 sky = mix(skyHor, skyTop, pow(h, 0.6)); float shore = smoothstep(0.25, 1.0, abs(vEdge)); sky = mix(sky, bank, shore * 0.85);
      float spec = pow(max(dot(R, sunDir), 0.0), 420.0) * 6.0 + pow(max(dot(R, sunDir), 0.0), 40.0) * 0.12; vec3 col = mix(deep, sky, clamp(fres * 0.85 + 0.05, 0.0, 0.72)) + sunCol * spec;
      float d = length(vW - cameraPosition); col = mix(col, fogColor, smoothstep(fogNear, fogFar, d)); gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
// never draw water where you are looking at the inside of the canoe (the hull sits below the waterline, as a real one does)
const noWaterInCanoe = m => { m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = THREE.NotEqualStencilFunc; m.stencilFail = m.stencilZFail = m.stencilZPass = THREE.KeepStencilOp; return m; }; noWaterInCanoe(waterMat);
function ribbon(nodes, i0, i1, extra, lift) { const pos = [], uv = [], idx = [], edg = []; let k = 0;
  for (let i = i0; i <= i1; i++) { const n = nodes[i]; if (!n) break; const hw = n.w / 2 + extra; for (const s of [-1, 1]) { pos.push(n.x + -n.tz * hw * s, n.wl + lift, n.z + n.tx * hw * s); uv.push((s * hw) / 14, -((n.s || 0) + i * (n.trib ? DS : 0)) / 14); edg.push(s * hw / Math.max(1, n.w / 2)); } if (k > 0) { const a = (k - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } k++; }
  if (k < 2) return null; const cx = pos[0], cz = pos[2]; for (let i = 0; i < pos.length; i += 3) { pos[i] -= cx; pos[i + 2] -= cz; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("edge", new THREE.Float32BufferAttribute(edg, 1)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere(); const m = new THREE.Mesh(g, waterMat); place(m, cx, cz); return m; }
const WCHUNK = 25, WATERS = new Map();
function updateWater(s) { const c0 = Math.floor((s - 500) / (WCHUNK * DS)), c1 = Math.floor((s + 1400) / (WCHUNK * DS));
  for (const [k, m] of WATERS) if (typeof k === "number" && (k < c0 || k > c1)) { WORLD.remove(m); m.geometry.dispose(); WATERS.delete(k); }
  for (let c = Math.max(0, c0); c <= c1; c++) if (!WATERS.has(c)) { const m = ribbon(NODES, c * WCHUNK, c * WCHUNK + WCHUNK, 3, 0); if (m) WATERS.set(c, m); }
  for (const T of TRIBS) { const key = "t" + T.f.s; const near = Math.abs(T.f.s - s) < 1800; if (near && !WATERS.has(key)) { const start = T.nodes.findIndex(n => { const q = riverAt(n.x, n.z, 4); return !q || q.n.trib || q.dist > 0; }); const m = ribbon(T.nodes, Math.max(0, Math.floor(nodeAt(T.f.s).w / 2 / DS) - 1), T.nodes.length - 1, 3, 0.03); if (m) WATERS.set(key, m); } else if (!near && WATERS.has(key)) { const m = WATERS.get(key); WORLD.remove(m); m.geometry.dispose(); WATERS.delete(key); } } }
// the water at a point: its level, and the current (faster mid-channel, slower near the banks)
function waterAt(x, z) { const q = riverAt(x, z, 2); if (!q) return { y: GEN.wl, cx: 0, cz: 0, q }; const n = q.n, t = clampN(Math.abs(q.lat) / (n.w / 2), 0, 1), sp = n.v * (1.15 - 0.9 * t * t * t); return { y: n.wl, cx: n.tx * sp, cz: n.tz * sp, q }; }
