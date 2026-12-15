// glass.js -- a glass of water at 10,000 times life size, in mixed reality on your floor: a drinking glass 244 µm tall (2.44 m here) full of tap water,
// simulated. Nothing is scripted: microbes come in by the real processes at their real rates (the tap water's own bacteria, particles settling out of the
// room's air through the glass's mouth, droplets when someone talks, coughs or sneezes over it), and each cell grows, divides, moves and dies by its own
// species' measured rates, limited by the food actually in the water. The clock runs continuously; speed it up or slow it down by factors of two.
// Built into glass.html by build.py.
const IS_HEADSET = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); renderer.setClearColor(0x000000, 0); renderer.setPixelRatio(Math.min(devicePixelRatio, IS_HEADSET ? 1 : 2)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.xr.enabled = true; document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.005, 400), rig = new THREE.Group(); rig.add(camera); scene.add(rig); camera.position.set(0, 1.6, 6);
addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clampN = THREE.MathUtils.clamp, lerpN = THREE.MathUtils.lerp, sstep = (x, a, b) => { const t = clampN((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function hash(i, j, k = 0) { let h = (Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263) + Math.imul((k | 0) + 7919, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1103515245); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
// 1 µm is 1 cm here (10,000 times)
const UM = 0.01;
const HEMI = new THREE.HemisphereLight(0xf4f8ff, 0x404650, 1.4); scene.add(HEMI); const SUN = new THREE.DirectionalLight(0xffffff, 2.2); SUN.position.set(3, 8, 4); scene.add(SUN); const FILL = new THREE.DirectionalLight(0xc8d8ff, 0.8); FILL.position.set(-4, 3, -3); scene.add(FILL);
// ---------- the frame: the glass's own coordinates, the clock, messages ----------
// The glass's coordinates (metres here): its foot stands on the floor at the origin, y up. Everything in the water is placed in these coordinates.
const GLW = new THREE.Group(); scene.add(GLW);
// the clock: simulated hours since the glass was filled (at 09:00). It runs continuously at a speed of 2^k times real time, k from -1 (half speed) to 20
// (about 12 days a second)
const CLOCK = { t: 0, k: 0, on: true, K0: -1, K1: 20 };
const speedOf = () => Math.pow(2, CLOCK.k);
const fmtInt = n => Math.round(n).toLocaleString("en-US");
const speedWords = () => { const s = speedOf(); if (s < 1) return "×½ (half speed)"; const per = s / 60, w = per < 1 ? `${fmtInt(s)} s` : per < 60 ? `${per.toFixed(per < 10 ? 1 : 0)} min` : per < 1440 ? `${(per / 60).toFixed(per < 600 ? 1 : 0)} h` : `${(per / 1440).toFixed(1)} days`;
  return s === 1 ? "×1 (real time)" : `×${fmtInt(s)} (1 s = ${w})`; };
const clockWords = h => { const t = 9 + h, d = Math.floor(t / 24) + 1, hh = t - 24 * Math.floor(t / 24), H = Math.floor(hh), M = Math.floor((hh - H) * 60), S = Math.floor(((hh - H) * 60 - M) * 60);
  return `day ${d}, ${String(H).padStart(2, "0")}:${String(M).padStart(2, "0")}:${String(S).padStart(2, "0")}`; };
const ageWords = h => h < 1 / 60 ? `${(h * 3600).toFixed(1)} s` : h < 1 ? `${(h * 60).toFixed(1)} min` : h < 48 ? `${h.toFixed(1)} h` : `${(h / 24).toFixed(1)} days`;
const VIEW = { labels: true };
// ---------- the room: on a screen or in VR a dim floor; in mixed reality your own floor ----------
const LAB = new THREE.Group(); scene.add(LAB); { const fl = new THREE.Mesh(new THREE.CircleGeometry(40, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 1 })); LAB.add(fl); const grid = new THREE.GridHelper(40, 40, 0x2c3138, 0x23272d); grid.position.y = 0.002; LAB.add(grid); }
const BG = new THREE.Color(0x0b0d10); scene.background = BG;
function wrapText(g, txt, x, y, w, lh) { let line = ""; for (const word of txt.split(" ")) { if (g.measureText(line + word).width > w && line) { g.fillText(line, x, y); y += lh; line = ""; } line += word + " "; } g.fillText(line, x, y); return y + lh; }
// ---------- messages ----------
const MSG = document.createElement("div"); MSG.style.cssText = "position:fixed;left:50%;bottom:74px;transform:translateX(-50%);z-index:3;background:rgba(6,18,24,.82);border:1px solid rgba(143,240,255,.45);color:#d8f6ff;font:14px/1.5 -apple-system,Helvetica,sans-serif;padding:8px 16px;border-radius:8px;display:none;max-width:70vw"; document.body.appendChild(MSG); let msgT = 0;
function say(s, sec = 6) { MSG.textContent = s; MSG.style.display = renderer.xr.isPresenting ? "none" : "block"; msgT = sec; }
// ---------- the glass and the water ----------
// A plain tumbler 244 µm tall (2.44 m here, 8 ft, under a 10 ft ceiling), 166 µm across at the foot widening to 186 µm at the rim, its wall 6 µm thick and its base 15 µm thick.
// Filled to 207 µm at the wall: about 3.4 nanolitres. At this size surface tension beats gravity a thousand times over (the Bond number is about 0.001),
// so the water's surface isn't flat: it is a spherical bowl meeting the glass at about 30° (an ordinary glass; a perfectly clean one is wetted almost flat against the wall and the bowl
// would be deeper still), its middle 49 µm lower than its edge.
const GH = 2.44, GBOT = 0.15, GWALL = 0.06, GWL = 2.07, GCA = 30 * Math.PI / 180;
const Rout = y => 0.83 + 0.1 * (y / GH), Rin = y => Rout(y) - GWALL;
const MEN = (() => { const r = Rin(GWL), Rc = r / Math.cos(GCA), sag = Rc - Math.sqrt(Rc * Rc - r * r); return { r, Rc, sag, y0: GWL - sag }; })();
// the water's surface height at distance rho from the axis, and its upward normal there
const yS = rho => MEN.y0 + MEN.Rc - Math.sqrt(Math.max(0, MEN.Rc * MEN.Rc - Math.min(rho, MEN.r) ** 2));
function surfPoint(x, z, out = V3()) { return out.set(x, yS(Math.hypot(x, z)), z); }
function surfNormal(x, z, out = V3()) { const c = V3(0, MEN.y0 + MEN.Rc, 0); return out.set(x, yS(Math.hypot(x, z)), z).sub(c).negate().normalize(); }
// a point on the inside of the wall at height y and angle phi, and the inward normal there
function wallPoint(y, phi, out = V3()) { const r = Rin(y); return out.set(r * Math.cos(phi), y, r * Math.sin(phi)); }
function wallNormal(phi, out = V3()) { return out.set(-Math.cos(phi), 0, -Math.sin(phi)); }
const GLASS = new THREE.Group(); GLW.add(GLASS);
{ const P = [], arc = (cx, cy, r, a0, a1, n) => { for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; P.push(new THREE.Vector2(cx + r * Math.cos(a), cy + r * Math.sin(a))); } };
  P.push(new THREE.Vector2(0, 0.004)); arc(Rout(0) - 0.04, 0.044, 0.04, -Math.PI / 2, 0, 8);
  for (let k = 1; k < 24; k++) { const y = 0.04 + (GH - 0.07) * k / 24; P.push(new THREE.Vector2(Rout(y), y)); }
  arc(Rout(GH) - 0.03, GH - 0.03, 0.03, 0, Math.PI, 12);
  for (let k = 1; k < 24; k++) { const y = GH - 0.03 - (GH - 0.03 - GBOT - 0.03) * k / 24; P.push(new THREE.Vector2(Rin(y), y)); }
  arc(Rin(GBOT) - 0.03, GBOT + 0.03, 0.03, 0, -Math.PI / 2, 8); P.push(new THREE.Vector2(0, GBOT));
  const geo = new THREE.LatheGeometry(P, IS_HEADSET ? 64 : 128); { const p = geo.attributes.position, n = geo.attributes.normal; for (let i = 0; i < p.count; i++) { const y = p.getY(i), r = Math.hypot(p.getX(i), p.getZ(i)); if (y < 0.0041 && r < Rout(0) - 0.04) n.setXYZ(i, 0, -1, 0); if (Math.abs(y - GBOT) < 1e-4 && r < Rin(GBOT) - 0.03) n.setXYZ(i, 0, 1, 0); } }
  // clear glass: nearly invisible where you look straight through, bright and faintly green at its edges and along the rim, with sharp reflections of the
  // room's lights; tinted a little where water is behind it
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uWL: { value: GWL } },
    vertexShader: "varying vec3 vN, vW, vL; void main() { vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `uniform float uWL; varying vec3 vN, vW, vL;
      void main() { vec3 N = normalize(vN), V = normalize(cameraPosition - vW); if (!gl_FrontFacing) N = -N; float c = abs(dot(N, V)), fr = pow(1.0 - c, 3.0);
        vec3 col = mix(vec3(0.82, 0.9, 0.9), vec3(0.9, 1.0, 0.96), fr); float a = 0.025 + 0.6 * fr;
        float wet = 1.0 - smoothstep(uWL - 0.004, uWL + 0.004, vL.y); col = mix(col, vec3(0.62, 0.8, 0.95), 0.35 * wet); a += 0.025 * wet;
        vec3 L1 = normalize(vec3(0.4, 0.9, 0.5)), L2 = normalize(vec3(-0.6, 0.5, -0.4)); float s = pow(max(dot(reflect(-L1, N), V), 0.0), 90.0) + 0.6 * pow(max(dot(reflect(-L2, N), V), 0.0), 60.0);
        s *= mix(1.0, 0.35, step(0.9, abs(N.y))); col += vec3(s); a = clamp(a + s * 0.8, 0.0, 0.92); gl_FragColor = vec4(col, a); }` });
  const m = new THREE.Mesh(geo, mat); m.renderOrder = 30; GLASS.add(m); }
// the water: its curved surface, clear with a bright rim where you see it at a slant; the water itself faintly blue
const WATER = new THREE.Group(); GLW.add(WATER);
{ const NR = IS_HEADSET ? 40 : 72, NA = IS_HEADSET ? 64 : 128, pos = [], idx = [];
  for (let i = 0; i <= NR; i++) { const rho = MEN.r * (1 - (1 - i / NR) ** 1.6); for (let j = 0; j < NA; j++) { const a = j / NA * Math.PI * 2; pos.push(rho * Math.cos(a), yS(rho), rho * Math.sin(a)); } }
  for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const p = i * NA + j, q = i * NA + (j + 1) % NA; idx.push(p, p + NA, q, q, p + NA, q + NA); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uRip: { value: new THREE.Vector4(0, 0, -1, 0) } },
    vertexShader: "uniform vec4 uRip; varying vec3 vN, vW; void main() { vec3 p = position; if (uRip.z >= 0.0) { float d = length(p.xz - uRip.xy), w = uRip.z; p.y += uRip.w * exp(-pow((d - w) / 0.03, 2.0)) * sin((d - w) * 120.0); } vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `varying vec3 vN, vW;
      void main() { vec3 N = normalize(vN), V = normalize(cameraPosition - vW); if (dot(N, V) < 0.0) N = -N; float fr = pow(1.0 - abs(dot(N, V)), 4.0);
        vec3 L1 = normalize(vec3(0.4, 0.9, 0.5)), L2 = normalize(vec3(-0.6, 0.5, -0.4)); float s = pow(max(dot(reflect(-L1, N), V), 0.0), 200.0) + 0.5 * pow(max(dot(reflect(-L2, N), V), 0.0), 120.0);
        vec3 col = mix(vec3(0.7, 0.85, 0.95), vec3(0.95, 0.98, 1.0), fr) + s; gl_FragColor = vec4(col, clamp(0.05 + 0.55 * fr + s, 0.0, 0.9)); }` });
  const m = new THREE.Mesh(g, mat); m.renderOrder = 28; WATER.add(m); WATER.userData.surf = m;
  // the body of water, a faint blue haze inside the glass
  const P = []; P.push(new THREE.Vector2(0, GBOT + 0.002)); for (let k = 0; k <= 20; k++) { const y = GBOT + 0.002 + (GWL - GBOT - 0.004) * k / 20; P.push(new THREE.Vector2(Rin(y) - 0.003, y)); }
  const body = new THREE.Mesh(new THREE.LatheGeometry(P, IS_HEADSET ? 48 : 96), new THREE.MeshBasicMaterial({ color: 0x8ab8d8, transparent: true, opacity: 0.045, depthWrite: false, side: THREE.BackSide })); body.renderOrder = 1; WATER.add(body); }
// ---------- drawing cells ----------
// Every rod, coccus, spore, yeast cell and length of fungal thread is one instance of a single shape: a sphere whose two halves are pulled apart along its
// axis by a per-cell amount, which makes a capsule (a rod with round ends) of any length; a dividing cell is two such halves pinching apart. The look is
// that of living cells under strong light: clear and glassy, the membrane catching the light at the edge, the cytoplasm faintly grainy (ribosomes, the
// nucleoid); spores bright and hard like glass beads.
const NOISE_GLSL = `float hs3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float vn3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(hs3(i), hs3(i + vec3(1, 0, 0)), f.x), mix(hs3(i + vec3(0, 1, 0)), hs3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hs3(i + vec3(0, 0, 1)), hs3(i + vec3(1, 0, 1)), f.x), mix(hs3(i + vec3(0, 1, 1)), hs3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;
function cellMaterial(key) { const mat = new THREE.MeshStandardMaterial({ roughness: 0.28, metalness: 0, transparent: true, opacity: 1 });
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aX; varying vec3 vLP; varying vec4 vX;").replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.y += sign(position.y) * aX.x; vLP = transformed; vX = aX;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vLP; varying vec4 vX;\n" + NOISE_GLSL).replace("#include <color_fragment>", `#include <color_fragment>
      { float look = vX.z; vec3 q = vLP + vX.y * 13.7; float n = vn3(q * 2.6), n2 = vn3(q * 7.0 + 3.1);
        float grain = 0.8 + 0.28 * n + 0.14 * n2;
        float vac = smoothstep(0.35, 0.65, vn3(q * 1.1 + 5.0)) * step(1.5, look) * step(look, 2.5);
        diffuseColor.rgb *= mix(grain, 1.0, step(0.5, look) * step(look, 1.5));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.25 + 0.06, vac * 0.6);
        float stream = step(2.5, look) * step(look, 3.5); diffuseColor.rgb *= 1.0 - stream * 0.25 * smoothstep(0.55, 0.8, vn3(q * 5.0 + vec3(0.0, vX.w * 6.0, 0.0)));
        float rough = step(3.5, look); diffuseColor.rgb *= 1.0 - rough * 0.3 * smoothstep(0.4, 0.9, vn3(q * 9.0)); }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      { float look = vX.z; float fr = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.4); float spore = step(0.5, look) * step(look, 1.5);
        totalEmissiveRadiance += diffuseColor.rgb * fr * 0.35 + vec3(0.9, 0.95, 1.0) * fr * 0.22 + spore * vec3(0.22, 0.24, 0.26) * (0.4 + fr);
        float a = mix(0.42, 0.95, fr); a = mix(a, mix(0.72, 0.97, fr), step(1.5, look) * step(look, 2.5)); diffuseColor.rgb *= mix(0.78, 1.0, fr); a = mix(a, 0.96, spore); a = mix(a, 0.92, step(3.5, look)); a = mix(a, 0.94, step(2.5, look) * step(look, 3.5)); diffuseColor.a = a; }`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.12, step(0.5, vX.z) * step(vX.z, 1.5));"); };
  mat.customProgramCacheKey = () => "cell-" + key; return mat; }
function cellBatch(cap, key) { const geo = new THREE.SphereGeometry(1, IS_HEADSET ? 12 : 20, IS_HEADSET ? 8 : 14), ax = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); ax.setUsage(THREE.DynamicDrawUsage); geo.setAttribute("aX", ax);
  const mesh = new THREE.InstancedMesh(geo, cellMaterial(key), cap); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.count = 0; mesh.renderOrder = 10; mesh.setColorAt(0, new THREE.Color(1, 1, 1)); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = V3(), UP = V3(0, 1, 0), _a = V3(); let n = 0;
  return { mesh, cap, begin() { n = 0; }, get n() { return n; },
    // a cell at p (metres, in the glass's coordinates), its axis along a, radius r (metres), its straight middle 2h radii long; rgb colour; seed; look
    add(p, a, r, h, cr, cg, cb, seed = 0, look = 0, w = 0) { if (n >= cap) return -1; _a.copy(a); if (_a.lengthSq() < 1e-12) _a.set(0, 1, 0); _q.setFromUnitVectors(UP, _a.normalize()); _m.compose(p, _q, _s.set(r, r, r)); mesh.setMatrixAt(n, _m); mesh.instanceColor.setXYZ(n, cr, cg, cb); ax.setXYZW(n, h, seed, look, w); return n++; },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; ax.needsUpdate = true; } }; }
// ---------- flagella ----------
// A bacterium's flagellum is a stiff helix about 6 µm long and only 20 nm thick (0.2 mm here, thinner than a hair): drawn here 8 times thicker so it can be
// seen; a motor at its base spins it about 100 times a second, shown slowed down. Each is a tube bent into its helix in the shader.
const FLAGM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uLen: { value: 0.06 }, uAmp: { value: 0.0025 }, uPitch: { value: 0.022 }, uRad: { value: 0.0008 } },
  vertexShader: `uniform float uT, uLen, uAmp, uPitch, uRad; varying float vS; void main() { float s = position.y + 0.5; vS = s; float ph = 6.2831853 * s * uLen / uPitch - uT, a = uAmp * smoothstep(0.0, 0.18, s);
    vec3 c = vec3(a * cos(ph), -s * uLen, a * sin(ph)); vec3 p = c + vec3(position.x, 0.0, position.z) * uRad; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
  fragmentShader: "varying float vS; void main() { gl_FragColor = vec4(vec3(0.86, 0.9, 0.92), 0.75 * (1.0 - 0.5 * vS)); }" });
const FLAGG = new THREE.CylinderGeometry(1, 1, 1, 5, 40, true);
function makeFlagellum() { const m = new THREE.Mesh(FLAGG, FLAGM); m.frustumCulled = false; m.renderOrder = 11; return m; }
// ---------- slime: the matrix of sugars, proteins and DNA that bacteria on a surface make round themselves (a biofilm's EPS) ----------
const SLIMEM = new THREE.MeshPhysicalMaterial({ color: 0xdfe8d8, roughness: 0.2, transmission: 0, transparent: true, opacity: 0.16, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.15 });
function slimeGeo(seed) { const g = new THREE.IcosahedronGeometry(1, IS_HEADSET ? 3 : 4), p = g.attributes.position, v = V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 1 + 0.18 * Math.sin(v.x * 4.1 + seed) * Math.sin(v.z * 3.7 + seed * 2) + 0.1 * Math.sin(v.x * 9 + v.z * 7 + seed * 3); v.multiplyScalar(n); v.y = Math.max(v.y, -0.05) * 0.42; p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; }
// ---------- bud scars on yeast: a ring of chitin left on the mother cell where each bud came away ----------
const SCARS = new THREE.InstancedMesh(new THREE.TorusGeometry(1, 0.28, 6, 14), new THREE.MeshStandardMaterial({ color: 0x9a6a5a, roughness: 0.6 }), 200); SCARS.count = 0; SCARS.frustumCulled = false; GLW.add(SCARS);
// ---------- the HUD: glowing brackets round the thing named, a leader line out to its name (no box behind it: a soft dark glow keeps it readable),
// the name large in cream (italic when it is a Latin name), what it is and its size in cyan under a rule; drawn on top, the same apparent size at any
// distance. B (or L) hides and shows it ----------
const LBL = (() => { const G = new THREE.Group(); scene.add(G); const pool = [], CY = "#8ff0ff";
  const brT = (() => { const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"); g.strokeStyle = CY; g.lineWidth = 12; g.lineCap = "round"; g.shadowColor = "rgba(0,10,16,0.9)"; g.shadowBlur = 10;
    for (const [x, y, sx, sy] of [[16, 16, 1, 1], [240, 16, -1, 1], [16, 240, 1, -1], [240, 240, -1, -1]]) { g.beginPath(); g.moveTo(x, y + sy * 62); g.lineTo(x, y); g.lineTo(x + sx * 62, y); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  function make() { const c = document.createElement("canvas"); c.width = 2048; c.height = 256; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, toneMapped: false })); sp.renderOrder = 60;
    const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(), V3(), V3()]), new THREE.LineBasicMaterial({ color: 0x8ff0ff, transparent: true, opacity: 0.9, depthTest: false })); ln.renderOrder = 59; ln.frustumCulled = false;
    const br = new THREE.Sprite(new THREE.SpriteMaterial({ map: brT, transparent: true, depthTest: false, toneMapped: false })); br.renderOrder = 61;
    G.add(sp, ln, br); return { c, t, sp, ln, br, txt: "", w: 0.5 }; }
  // "green alga (Chlamydomonas), 10 µm" -> name Chlamydomonas (Latin, italic), detail "green alga · 10 µm"; "mould thread (hypha)" -> name "mould thread", detail "hypha";
  // "dust: a quartz grain 12 µm across" -> name "dust", detail "a quartz grain 12 µm across"
  function split(s) { let m = s.match(/^(.*?)\s*\(([^)]+)\)\s*,?\s*(.*)$/); if (m) { const out = [m[1], m[3]].filter(Boolean).join(" · "); return /^[A-Z]/.test(m[2]) ? { name: m[2], det: out, lat: true } : { name: m[1], det: [m[2], m[3]].filter(Boolean).join(" · "), lat: false }; }
    m = s.match(/^([^:]+):\s*(.*)$/); if (m) return { name: m[1], det: m[2], lat: false }; m = s.match(/^([A-Z][a-z]+)\s+(.*)$/); if (m) return { name: m[1], det: m[2], lat: true }; return { name: s, det: "", lat: false }; }
  function text(L, s, right) { const key = s + right; if (L.txt === key) return; L.txt = key; const g = L.c.getContext("2d"), P = split(s); g.clearRect(0, 0, 2048, 256);
    g.font = `${P.lat ? "italic " : ""}600 96px Georgia, serif`; const nw = g.measureText(P.name).width; g.font = "600 62px -apple-system, Helvetica, sans-serif"; const dw = P.det ? g.measureText(P.det).width : 0; const w = Math.min(2000, Math.max(nw, dw) + 40), x0 = right ? 20 : 2048 - 20 - w;
    g.shadowColor = "rgba(0,8,14,0.95)"; g.shadowBlur = 14; g.fillStyle = "#fff1c8"; g.font = `${P.lat ? "italic " : ""}600 96px Georgia, serif`; g.fillText(P.name, x0 + 10, 108, 1980);
    g.strokeStyle = CY; g.lineWidth = 5; g.beginPath(); g.moveTo(right ? 0 : 2048, 138); g.lineTo(right ? x0 + w : x0, 138); g.stroke();
    if (P.det) { g.fillStyle = "#c8f4ff"; g.font = "600 62px -apple-system, Helvetica, sans-serif"; g.fillText(P.det, x0 + 10, 212, 1980); } L.t.needsUpdate = true; }
  // items: { text, at: the world point named, pos: where the label's rule starts }
  const _c = V3();
  function show(items) { while (pool.length < items.length) pool.push(make()); camera.getWorldPosition(_c);
    pool.forEach((L, i) => { const it = items[i], on = !!it; L.sp.visible = L.ln.visible = L.br.visible = on; if (!on) return; const right = it.pos.clone().project(camera).x >= it.at.clone().project(camera).x; text(L, it.text, right);
      const d = Math.max(0.2, _c.distanceTo(it.pos)), h = d * (renderer.xr.isPresenting ? 0.075 : 0.1); L.sp.scale.set(h * 8, h, 1); L.sp.center.set(right ? 0 : 1, 138 / 256 * 0 + 0.46); L.sp.position.copy(it.pos);
      const db = Math.max(0.2, _c.distanceTo(it.at)), bs = db * 0.065; L.br.position.copy(it.at); L.br.scale.set(bs, bs, 1);
      const a = L.ln.geometry.attributes.position, dir = it.pos.clone().sub(it.at), off = Math.min(dir.length(), bs * 0.5); dir.normalize(); a.setXYZ(0, it.at.x + dir.x * off, it.at.y + dir.y * off, it.at.z + dir.z * off); a.setXYZ(1, it.pos.x, it.pos.y, it.pos.z); a.setXYZ(2, it.pos.x, it.pos.y, it.pos.z); a.needsUpdate = true; }); }
  return { show, hide: () => show([]), G }; })();
// ---------- the models: everything drawn in the water ----------
const LIFE = new THREE.Group(); GLW.add(LIFE);
// every bacterium, spore, yeast cell and length of mould thread is one instance in one batch (20_cells.js)
const CELLS = cellBatch(IS_HEADSET ? 5000 : 12000, "c"); LIFE.add(CELLS.mesh);
// a smooth noise for shapes made on the CPU
const vnoise = (x, y, z, sd) => { const f = (a, b, c) => hash(Math.floor(a) + 1013 * sd, Math.floor(b) + 7 * sd, Math.floor(c)); const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), sz = fz * fz * (3 - 2 * fz);
  const l = (a, b, t) => a + (b - a) * t; return l(l(l(f(ix, iy, iz), f(ix + 1, iy, iz), sx), l(f(ix, iy + 1, iz), f(ix + 1, iy + 1, iz), sx), sy), l(l(f(ix, iy, iz + 1), f(ix + 1, iy, iz + 1), sx), l(f(ix, iy + 1, iz + 1), f(ix + 1, iy + 1, iz + 1), sx), sy), sz); };
// an icosahedron's triangles share no vertices, so its normals come out flat (faceted); welded here so displaced shapes shade smoothly
function welded(g) { const p = g.attributes.position, map = new Map(), pos = [], idx = []; for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(5)},${p.getY(i).toFixed(5)},${p.getZ(i).toFixed(5)}`; let j = map.get(k); if (j === undefined) { j = pos.length / 3; map.set(k, j); pos.push(p.getX(i), p.getY(i), p.getZ(i)); } idx.push(j); }
  const o = new THREE.BufferGeometry(); o.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); o.setIndex(idx); return o; }
// ---------- a mineral dust grain: quartz and clay are rounded and lumpy at this size (worn by wind), not cut crystals; a little translucent, with a frosted,
// pitted surface ----------
const GRAINM = (() => { const m = new THREE.MeshPhysicalMaterial({ color: 0xcfc6b4, roughness: 0.62, metalness: 0, transmission: 0, transparent: true, opacity: 0.93, clearcoat: 0.25, clearcoatRoughness: 0.6 });
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vGP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvGP = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vGP;\n" + NOISE_GLSL).replace("#include <color_fragment>", "#include <color_fragment>\n{ float n = vn3(vGP * 9.0), n2 = vn3(vGP * 31.0), st = smoothstep(0.55, 0.75, vn3(vGP * 4.0 + 7.0)); diffuseColor.rgb *= 0.82 + 0.16 * n + 0.08 * n2; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.5, 0.38), st * 0.35); }")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n{ vec3 q = vGP * 40.0; float e = 0.02; float h0 = vn3(q); normal = normalize(normal + 0.35 * vec3(vn3(q + vec3(e, 0.0, 0.0)) - h0, vn3(q + vec3(0.0, e, 0.0)) - h0, vn3(q + vec3(0.0, 0.0, e)) - h0) / e * 0.02); }"); };
  m.customProgramCacheKey = () => "grain"; return m; })();
const grainGeo = sd => { const g = welded(new THREE.IcosahedronGeometry(1, IS_HEADSET ? 3 : 4)), p = g.attributes.position, v = V3(), ax = V3(0.8 + 0.4 * hash(sd, 1), 0.6 + 0.3 * hash(sd, 2), 0.8 + 0.4 * hash(sd, 3));
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = vnoise(v.x * 1.6 + 5, v.y * 1.6, v.z * 1.6, sd) * 0.55 + vnoise(v.x * 4 + 9, v.y * 4, v.z * 4, sd + 3) * 0.18; v.multiplyScalar(0.72 + n); v.multiply(ax); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g; };
// ---------- a skin flake: one corneocyte, the flattened dead cell of the skin's surface: a thin plate (about 0.5 µm) 25-40 µm across, an irregular
// polygon with 5-7 sides and rounded corners, curled and a little wavy as it dries, its surface finely ridged (the villi-like folds seen in electron
// micrographs) ----------
const FLAKEM = (() => { const m = new THREE.MeshPhysicalMaterial({ color: 0xe6dcc6, roughness: 0.55, transparent: true, opacity: 0.62, sheen: 0.4, sheenColor: new THREE.Color(0xffffff), side: THREE.DoubleSide, depthWrite: false });
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 aUV; varying vec2 vF;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvF = aUV;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vF;\n" + NOISE_GLSL).replace("#include <color_fragment>", "#include <color_fragment>\n{ vec3 q = vec3(vF * 7.0, 0.0); float n = vn3(q * 3.0), r = smoothstep(0.42, 0.5, vn3(vec3(vF.x * 26.0, vF.y * 26.0, 1.0))) * (1.0 - smoothstep(0.5, 0.58, vn3(vec3(vF.x * 26.0, vF.y * 26.0, 1.0)))); diffuseColor.rgb *= 0.84 + 0.2 * n - 0.12 * r; diffuseColor.a *= 0.85 + 0.15 * n; }"); };
  m.customProgramCacheKey = () => "flake"; return m; })();
const flakeGeo = (sd, size) => { const nS = 5 + Math.floor(hash(sd, 1) * 3), poly = []; for (let k = 0; k < nS; k++) poly.push([k / nS * 6.2832 + (hash(sd, k + 2) - 0.5) * 0.9 / nS * 6.2832, 0.8 + 0.35 * hash(sd, k + 20)]);
  poly.sort((a, b) => a[0] - b[0]);
  // the outline's radius at angle a: the polygon, its corners rounded by blending each edge's distance
  const edgeR = a => { let acc = 0; for (let k = 0; k < nS; k++) { const p = poly[k], q = poly[(k + 1) % nS], P = [Math.cos(p[0]) * p[1], Math.sin(p[0]) * p[1]], Q = [Math.cos(q[0]) * q[1], Math.sin(q[0]) * q[1]], ex = Q[0] - P[0], ey = Q[1] - P[1], nx = ey, ny = -ex, nl = Math.hypot(nx, ny), d = (P[0] * nx + P[1] * ny) / nl, c = (Math.cos(a) * nx + Math.sin(a) * ny) / nl; if (c > 1e-3) acc += Math.pow(c / d, 7); } return Math.pow(acc, -1 / 7); };
  const NA = IS_HEADSET ? 40 : 72, NR = IS_HEADSET ? 8 : 14, R = size / 2 * UM, curl = (1.4 + 1.6 * hash(sd, 40)) / R, ca = hash(sd, 41) * 3.1416, pos = [], uv = [], idx = [];
  const put = (x, z) => { const cx = x * Math.cos(ca) + z * Math.sin(ca), cz = -x * Math.sin(ca) + z * Math.cos(ca), th = cx * curl * 0.5, bend = (1 - Math.cos(th)) / (curl * 0.5), ex = Math.sin(th) / (curl * 0.5) - cx, edge = (x * x + z * z) / (R * R), y = bend + 0.05 * R * edge * edge * Math.sin(Math.atan2(z, x) * 3 + sd) + 0.018 * R * Math.sin(x / R * 6 + sd) * Math.cos(z / R * 5); pos.push(x + ex * Math.cos(ca), y, z + ex * Math.sin(ca)); uv.push(x / R, z / R); };
  put(0, 0); for (let i = 1; i <= NR; i++) for (let j = 0; j < NA; j++) { const a = j / NA * 6.2832, rr = Math.min(edgeR(a), 1.3) * R * i / NR * (1 - 0.06 * (i / NR) ** 6); put(rr * Math.cos(a), rr * Math.sin(a)); }
  for (let j = 0; j < NA; j++) idx.push(0, 1 + (j + 1) % NA, 1 + j); for (let i = 1; i < NR; i++) for (let j = 0; j < NA; j++) { const p = 1 + (i - 1) * NA + j, q = 1 + (i - 1) * NA + (j + 1) % NA; idx.push(p, q, p + NA, q, q + NA, p + NA); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("aUV", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
// ---------- a droplet of saliva landing: clear, faintly milky (mucins), merging into the water within a moment ----------
const DROPM = new THREE.MeshPhysicalMaterial({ color: 0xeaf0f4, roughness: 0.04, transparent: true, opacity: 0.28, clearcoat: 1, depthWrite: false });
// ---------- the amoeba's cyst: a double wall, the outer one wrinkled, the inner one polygonal, 15 µm across ----------
function makeCyst() { const G = new THREE.Group(), wr = (det, amp, f, sd) => { const g = welded(new THREE.IcosahedronGeometry(1, det)), p = g.attributes.position, v = V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(1 + amp * (Math.sin(v.x * f + sd) * Math.sin(v.y * f * 1.3 + 2 * sd) * Math.sin(v.z * f * 0.9 + 3 * sd))); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; };
  const ecto = new THREE.Mesh(wr(4, 0.09, 9, 1), new THREE.MeshPhysicalMaterial({ color: 0xc9b48e, roughness: 0.55, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide })); ecto.scale.setScalar(0.075); ecto.renderOrder = 13;
  const endo = new THREE.Mesh(wr(1, 0.0, 1, 1), new THREE.MeshStandardMaterial({ color: 0x9c8a66, roughness: 0.6, flatShading: true, transparent: true, opacity: 0.85 })); endo.scale.setScalar(0.055); endo.renderOrder = 12;
  const gg = new THREE.IcosahedronGeometry(1, 1), gp = gg.attributes.position, gv = V3(); for (let i = 0; i < gp.count; i++) { gv.fromBufferAttribute(gp, i); gv.multiplyScalar(0.8 + 0.4 * hash(Math.round(gv.x * 50 + gv.y * 70 + gv.z * 90), 4, 2)); gp.setXYZ(i, gv.x, gv.y * 0.6, gv.z); } gg.computeVertexNormals();
  const grain = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ color: 0x9d8f7a, roughness: 0.9, flatShading: true })); grain.scale.setScalar(0.05); grain.position.set(0.075, -0.03, 0.02); grain.renderOrder = 9;
  grain.visible = false; G.add(ecto, endo, grain); G.visible = false; LIFE.add(G); G.userData = { ecto, endo, grain }; return G; }
// ---------- the amoeba (Acanthamoeba castellanii trophozoite): a flat crawling cell about 30 µm across, with thin spiky projections (acanthopodia), one
// nucleus with a big central nucleolus, a contractile vacuole that swells and empties, and food vacuoles holding bacteria it has eaten ----------
function makeAmoeba() { const G = new THREE.Group(); const mat = new THREE.MeshPhysicalMaterial({ color: 0xcfc8b8, roughness: 0.45, transparent: true, opacity: 0.8, depthWrite: false, clearcoat: 0.4 }); const U = { uT: { value: 0 }, uSd: { value: 0 } };
  mat.onBeforeCompile = s => { s.uniforms.uT = U.uT; s.uniforms.uSd = U.uSd; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float uT, uSd; varying vec3 vAP;\n" + NOISE_GLSL).replace("#include <begin_vertex>", "vec3 dd = normalize(position); float rr = 1.0 + 0.28 * (vn3(dd * 1.7 + vec3(uT * 0.03, uSd, 0.0)) - 0.5) * 2.0 + 0.12 * (vn3(dd * 4.0 + vec3(0.0, uT * 0.05, uSd)) - 0.5);\nrr += 0.22 * smoothstep(0.2, 0.9, dd.x) * (0.8 + 0.2 * sin(uT * 0.2 + uSd)); vec3 transformed = vec3(dd.x * rr, dd.y * 0.26 * (1.0 - 0.4 * dd.x * dd.x) * (1.0 - 0.45 * smoothstep(0.3, 1.0, dd.x)), dd.z * rr); vAP = transformed;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vAP;\n" + NOISE_GLSL).replace("#include <color_fragment>", "#include <color_fragment>\n{ float n = vn3(vAP * 22.0), n2 = vn3(vAP * 60.0), hy = smoothstep(0.55, 1.0, vAP.x); diffuseColor.rgb *= mix(0.76 + 0.22 * n + 0.1 * n2, 1.05, hy); diffuseColor.a *= mix(1.0, 0.55, hy); }"); };
  mat.customProgramCacheKey = () => "amoeba"; const body = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat); body.scale.setScalar(0.15); body.renderOrder = 14; G.add(body);
  const spikes = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 5).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0xdedcd2, roughness: 0.5, transparent: true, opacity: 0.7 }), 18); spikes.renderOrder = 14; spikes.frustumCulled = false; G.add(spikes);
  const nuc = new THREE.Mesh(new THREE.SphereGeometry(0.03, 20, 14), new THREE.MeshPhysicalMaterial({ color: 0xc8ccd0, roughness: 0.3, transparent: true, opacity: 0.6 })); nuc.renderOrder = 13; G.add(nuc);
  const nol = new THREE.Mesh(new THREE.SphereGeometry(0.013, 16, 12), new THREE.MeshStandardMaterial({ color: 0x6a6660, roughness: 0.6 })); nuc.add(nol);
  const cv = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshPhysicalMaterial({ color: 0xeef6fa, roughness: 0.05, transparent: true, opacity: 0.35, clearcoat: 1, depthWrite: false })); cv.renderOrder = 15; G.add(cv);
  const food = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshPhysicalMaterial({ color: 0xb8b2a2, roughness: 0.4, transparent: true, opacity: 0.75 }), 16); food.renderOrder = 13; food.frustumCulled = false; G.add(food);
  G.visible = false; LIFE.add(G); return { G, body, spikes, nuc, cv, food, U }; }
// ---------- the green alga Chlamydomonas: a cell 10 µm long in a clear wall, a cup-shaped green chloroplast filling its back two-thirds, an orange-red
// eyespot on its side, two flagella 12 µm long at its front beating in a breaststroke ----------
const PROTOM = (() => { const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.4, transparent: true, opacity: 0.92, clearcoat: 0.3 }); m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vCP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvCP = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vCP;\n" + NOISE_GLSL).replace("#include <color_fragment>", `#include <color_fragment>
      { float cup = 1.0 - smoothstep(0.25, 0.6, vCP.y); float n = vn3(vCP * 9.0), st = smoothstep(0.62, 0.78, vn3(vCP * 14.0 + 3.0)); vec3 green = vec3(0.2, 0.52, 0.16) * (0.85 + 0.3 * n); vec3 clear = vec3(0.86, 0.9, 0.82);
        diffuseColor.rgb = mix(clear, green, cup); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.92, 0.8), st * cup * 0.5); }`); }; m.customProgramCacheKey = () => "chlamy"; return m; })();
const WALLM = new THREE.MeshPhysicalMaterial({ color: 0xeef4ea, roughness: 0.1, transparent: true, opacity: 0.16, clearcoat: 1, depthWrite: false });
const FLAG2M = new THREE.ShaderMaterial({ uniforms: { uPh: { value: 0 }, uSide: { value: 1 }, uLen: { value: 0.12 }, uRad: { value: 0.00125 } },
  vertexShader: `uniform float uPh, uSide, uLen, uRad; void main() { float s = position.y + 0.5, ph = fract(uPh), tb, k;
    if (ph < 0.4) { float e = smoothstep(0.0, 1.0, ph / 0.4); tb = mix(0.35, 2.75, e); k = 0.4; } else { float r = (ph - 0.4) / 0.6, e = smoothstep(0.0, 1.0, r); tb = mix(2.75, 0.35, e); k = 3.2 * sin(3.14159 * r); }
    vec2 p = vec2(0.0); float th = tb; const int N = 24; for (int i = 0; i < N; i++) { float si = (float(i) + 0.5) / float(N); if (si > s) break; th = tb + k * si; p += vec2(sin(th) * uSide, cos(th)) * (uLen / float(N)); }
    th = tb + k * s; vec2 nn = vec2(cos(th) * uSide, -sin(th)); vec3 q = vec3(p + nn * position.x * uRad, position.z * uRad); gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.0); }`,
  fragmentShader: "void main() { gl_FragColor = vec4(0.82, 0.86, 0.8, 0.85); }", transparent: true });
function makeAlgaView() { const G = new THREE.Group(); const wall = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), WALLM); wall.scale.set(0.045, 0.056, 0.045); wall.renderOrder = 14; G.add(wall);
  const protos = [0, 1, 2, 3].map(() => { const p = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), PROTOM); p.renderOrder = 13; G.add(p); const eye = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: 0xd8401a, emissive: 0x501000, roughness: 0.5 })); eye.scale.set(0.006, 0.004, 0.003); p.add(eye); p.userData.eye = eye; return p; });
  const flags = [1, -1].map(sd => { const m = FLAG2M.clone(); m.uniforms.uSide.value = sd; const f = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 5, 30, true), m); f.frustumCulled = false; f.renderOrder = 14; G.add(f); return f; });
  G.visible = false; LIFE.add(G); return { G, wall, protos, flags }; }// ---------- the simulation ----------
// Units: positions in metres here (1 m = 100 µm real), the glass's own coordinates; time in hours. Sizes in the parameter tables are real µm.
// One random generator, seeded, so "new glass" rerolls everything.
const RNG = { s: 1 };
function rand() { let t = (RNG.s += 0x6D2B79F5) | 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
function gauss() { let u = 0; while (u === 0) u = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand()); }
// a Poisson count with mean lam (exact by multiplication for small means, normal for large)
function poisson(lam) { if (lam <= 0) return 0; if (lam > 60) return Math.max(0, Math.round(lam + Math.sqrt(lam) * gauss())); const L = Math.exp(-lam); let k = 0, p = 1; do { k++; p *= rand(); } while (p > L); return k - 1; }
const pick = W => { let s = 0; for (const k in W) s += W[k]; let r = rand() * s; for (const k in W) { r -= W[k]; if (r <= 0) return k; } return Object.keys(W)[0]; };
// ---------- the water ----------
// Its volume, from the glass's shape (10_glass.js): integrated here; 1 m^3 here is 10^-12 m^3 = 10^-9 L real
const WATER_L = (() => { let v = 0; const N = 400; for (let k = 0; k < N; k++) { const y = GBOT + (GWL - GBOT) * (k + 0.5) / N; v += Math.PI * Rin(y) ** 2 * (GWL - GBOT) / N; } const cap = Math.PI * MEN.sag * MEN.sag * (3 * MEN.Rc - MEN.sag) / 3; return (v - cap) * 1e-9; })();
const WATER_ML = WATER_L * 1000;
// the mouth: the opening particles fall through, inner radius at the rim (m^2 real)
const MOUTH_R_UM = Rin(GH) / UM, MOUTH_M2 = Math.PI * (MOUTH_R_UM * 1e-6) ** 2;
// physics of small things in water at 20 °C: Stokes-Einstein diffusion D = kT / (6 pi eta r) and Stokes settling v = 2 drho g r^2 / (9 eta)
const KT = 1.380649e-23 * 293.15, ETA = 1.0e-3;
const D_um2s = r_um => KT / (6 * Math.PI * ETA * r_um * 1e-6) * 1e12;
const Dr_rad2s = r_um => KT / (8 * Math.PI * ETA * (r_um * 1e-6) ** 3);
const vSettle_ums = (r_um, drho) => 2 * drho * 9.81 * (r_um * 1e-6) ** 2 / (9 * ETA) * 1e6;
// in still room air (Stokes, air viscosity 1.8e-5 Pa s): how fast each particle falls in, m/s real
const vAir_ms = (r_um, rho) => 2 * rho * 9.81 * (r_um * 1e-6) ** 2 / (9 * 1.8e-5);
// ---------- what is dissolved in the water (µg per litre) ----------
// AOC, the assimilable organic carbon of tap water: typically 10-100 µg C/L (van der Kooij 1992; Hammes & Egli 2005). Nitrogen as nitrate about 1 mg N/L,
// phosphate about 50 µg P/L in many tap waters. Sugar: none, unless you add juice.
const SET = { room: "home", light: "room", aoc0: 30, tapCells: 3e4 };
const ROOMS = { office: { k: 0.2, name: "clean office" }, home: { k: 1, name: "typical home" }, kitchen: { k: 5, name: "busy kitchen, people nearby" } };
const LIGHTS = { room: { name: "room lights 07:00-23:00", on: [7, 23], mu: 0.03 }, window: { name: "windowsill daylight 06:00-20:00", on: [6, 20], mu: 0.07 }, dark: { name: "dark cupboard", on: [0, 0], mu: 0 } };
const POOL = { aoc: 30, sugar: 0, N: 1000, P: 50 };
// a mass of carbon in femtograms added to (or taken from) the water, as a concentration change in µg/L
const fgToUgL = fg => fg * 1e-9 / WATER_L;
// ---------- the species: real parameters at 20 °C ----------
// mu: maximum growth rate per hour; Ks: half-saturation (µg C/L); cons: food carbon used per new cell (fg C); death: per hour; r, L: radius and length (µm);
// drho: density above water (kg/m^3); v: swimming speed (µm/s)
const SP = {
  // tap-water bacteria: oligotrophs living on the AOC. 1 µg AOC makes about 10^7 cells (Hammes & Egli 2005), so a new cell costs about 100 fg C.
  // Growth: mu about 0.25/h at low AOC, Ks a few µg C/L (van der Kooij 1982, Pseudomonas fluorescens P17); about 60% swim, ~30 µm/s, runs about 1 s
  tap: { label: "tap-water bacterium", kind: "rod", r: 0.3, L: 1.4, drho: 100, mu: 0.25, Ks: 5, food: "any", cons: 100, death: 0.004, motile: 0.6, v: 30, col: [0.76, 0.84, 0.8] },
  // Streptococcus (S. salivarius, S. mitis) from saliva: chains of cocci 0.8 µm; they need sugars, so they don't grow in plain water; die-off in water
  // about 90% in 1.5 days (k = 0.06/h)
  strep: { label: "Streptococcus", kind: "coccus", r: 0.4, drho: 100, mu: 0.6, Ks: 20000, food: "sugar", cons: 150, death: 0.06, col: [0.82, 0.82, 0.86] },
  // the rest of the mouth's bacteria (Veillonella, Prevotella, Neisseria...): mostly anaerobes, they die in oxygenated water within hours (k = 0.2/h)
  oral: { label: "mouth bacterium (Veillonella, Prevotella...)", kind: "coccus", r: 0.3, drho: 100, mu: 0, Ks: 1, food: "none", cons: 100, death: 0.2, col: [0.8, 0.78, 0.82] },
  // Staphylococcus epidermidis from skin flakes: cocci 1 µm in clusters; grows on sugars, survives in water for days (k = 0.012/h)
  staph: { label: "Staphylococcus epidermidis", kind: "coccus", r: 0.5, drho: 100, mu: 0.4, Ks: 20000, food: "sugar", cons: 250, death: 0.012, col: [0.88, 0.86, 0.78] },
  // Bacillus on mineral dust, as spores (0.8 x 1.4 µm, glassy): they germinate only with nutrients (here: sugar above 2,000 µg C/L), in about 1.5 h; vegetative
  // rods 1 x 3 µm, mu 0.5/h at 20 °C; starved for 8 h they sporulate again
  bac: { label: "Bacillus", kind: "rod", r: 0.5, L: 3.0, drho: 100, mu: 0.5, Ks: 5000, food: "sugar", cons: 1000, death: 0.02, germ: 2000, col: [0.84, 0.86, 0.8] },
  // the pink yeast Rhodotorula mucilaginosa, common in indoor air: ovals 4 x 5.5 µm; buds only on sugar, doubling about 2.8 h (mu 0.25/h); 1 yeast cell
  // holds about 6 pg C, so a new one costs about 12,000 fg
  yeast: { label: "Rhodotorula (pink yeast)", kind: "yeast", r: 2.1, L: 5.5, drho: 90, mu: 0.25, Ks: 20000, food: "sugar", cons: 12000, death: 0.002, col: [0.94, 0.72, 0.7] } };
const LIVE_KINDS = ["tap", "strep", "oral", "staph", "bac", "yeast"];
// ---------- arrivals through the mouth from the room's air: deposition fluxes indoors (per m^2 per hour, a typical occupied home) ----------
// particles over 10 µm settle at 10^4-10^5 per m^2 per hour in occupied rooms (particle deposition rates: Whyte et al. 2010; ISO 14644-17 background); about
// half are skin flakes (corneocytes, people shed about 10^8 a day) and about 1 in 10 of those carries bacteria, about 4 cells on average (Noble 1975).
// Mineral grains: about 1 in 20 carries Bacillus spores. Fungal spores: indoor air holds about 300 Penicillium/Aspergillus spores per m^3 falling at about
// 0.3 mm/s; yeasts about 30 per m^3; microalgae about 5 per m^3 indoors (Genitsaris et al. 2011); amoeba cysts in house dust, a few per 10 m^3 of air.
const FLUX = {
  flake: { per: 1.5e4, label: "skin flake" }, grain: { per: 1.2e4, label: "mineral dust grain" },
  conidia: { per: 300 * 3.0e-4 * 3600, label: "Penicillium spores" }, yeast: { per: 30 * 1.1e-3 * 3600, label: "yeast cell" },
  alga: { per: 5 * 3.0e-3 * 3600, label: "Chlamydomonas (green alga)" }, cyst: { per: 0.3 * 7.5e-3 * 3600, label: "Acanthamoeba cyst" } };
const rateOf = k => FLUX[k].per * MOUTH_M2 * ROOMS[SET.room].k;
// ---------- the state ----------
const S = { bodies: [], log: [], nextId: 1, cap: IS_HEADSET ? 2500 : 6000, nCells: 0, light: true, seed: 1, born: 0, juice: false, excystOK: 0 };
const logEv = s => { S.log.unshift({ t: CLOCK.t, s }); if (S.log.length > 40) S.log.length = 40; };
// a body is anything that moves as one: a lone cell, a chain, a colony on the glass, a dust grain with its spores, a floating flake, an alga, an amoeba.
// It has a place p and a frame (u, v, n): for something stuck to the glass n is the surface's inward normal; its cells sit at offsets in that frame.
function newBody(type, p, state) { const b = { id: S.nextId++, type, p: p.clone(), state, u: V3(1, 0, 0), v: V3(0, 0, 1), n: V3(0, 1, 0), cells: [], t0: CLOCK.t, rEq: 0.5, drho: 100, motile: false, dir: V3(1, 0, 0), runT: 0, spin: rand() * 6.28 };
  S.bodies.push(b); return b; }
function setFrame(b, n) { b.n.copy(n).normalize(); const a = Math.abs(b.n.y) < 0.9 ? V3(0, 1, 0) : V3(1, 0, 0); b.u.crossVectors(a, b.n).normalize(); b.v.crossVectors(b.n, b.u).normalize(); }
function randomFrame(b) { const n = V3(gauss(), gauss(), gauss()).normalize(); setFrame(b, n); }
// a cell: sp (species key), m (1 at birth, divides at 2), w (cells it stands for: when the drawing limit is reached, a division doubles w instead of adding a
// cell, so the counts stay right), o (offset in the body's frame, metres), a (its axis angle in the body's u-v plane)
function newCell(b, sp, o, a = rand() * 6.283) { const c = { sp, m: 1 + 0.6 * rand(), w: 1, o: o.clone(), a, alive: true, tDead: 0, born: CLOCK.t, state: "veg", id: S.nextId++, gen: 0, scars: 0, mu: 0, stT: CLOCK.t }; b.cells.push(c); return c; }
// ---------- the water's shape: where a point is, and keeping things inside ----------
function randomInWater(out) { for (let k = 0; k < 200; k++) { const y = GBOT + (GWL - GBOT) * rand(), R = Rin(y), rho = R * Math.sqrt(rand()), a = rand() * 6.2832; if (y < yS(rho) - 0.01) return out.set(rho * Math.cos(a), y, rho * Math.sin(a)); } return out.set(0, (GBOT + GWL) / 2, 0); }
// push p back inside the water (r: its radius, metres); returns which boundary it touched: 0 none, 1 bottom, 2 wall, 3 surface
function keepIn(p, r) { let hit = 0; if (p.y < GBOT + r) { p.y = GBOT + r; hit = 1; } let rho = Math.hypot(p.x, p.z); const R = Rin(p.y) - r; if (rho > R) { p.x *= R / rho; p.z *= R / rho; rho = R; hit = hit || 2; } const top = yS(rho) - r; if (p.y > top) { p.y = top; hit = hit || 3; } return hit; }
// the point on the bottom or wall nearest p, and the inward normal there
function nearestBoundary(p, out, nrm) { const rho = Math.hypot(p.x, p.z), dW = Rin(p.y) - rho, dB = p.y - GBOT; if (dB < dW) { out.set(p.x, GBOT, p.z); nrm.set(0, 1, 0); } else { const a = Math.atan2(p.z, p.x); wallPoint(p.y, a, out); wallNormal(a, nrm); } return out; }
// ---------- setting up a new glass: just poured from the tap ----------
// The tap's own bacteria: drinking water holds 10^4-10^5 cells per mL by flow cytometry (Hammes et al. 2008), most of them oligotrophs (Sphingomonas,
// Pseudomonas, Methylobacterium...). At 3x10^4/mL this 3.4 nL glass gets on average 0.1 of a cell: usually none.
const TAP_GENERA = { "Sphingomonas": 35, "Pseudomonas": 25, "Methylobacterium": 20, "Acidovorax": 20 };
function newGlass(seed) { RNG.s = seed >>> 0 || 1; S.seed = seed; S.bodies.length = 0; S.log.length = 0; S.juice = false; S.excystOK = 0; CLOCK.t = 0;
  POOL.aoc = SET.aoc0; POOL.sugar = 0; POOL.N = 1000; POOL.P = 50; if (typeof DRAW !== "undefined") DRAW.reset();
  const lam = SET.tapCells * WATER_ML, n = poisson(lam); logEv(`Filled from the tap: ${(WATER_L * 1e9).toFixed(1)} nL. Expected tap bacteria ${lam.toFixed(2)}; this glass got ${n}.`);
  for (let i = 0; i < n; i++) { const b = newBody("cells", randomInWater(V3()), "free"); randomFrame(b); const c = newCell(b, "tap", V3()); c.genus = pick(TAP_GENERA); b.rEq = 0.45; b.drho = 100; b.motile = rand() < SP.tap.motile; } }
// ---------- arrivals ----------
// where on the water a thing falling through the mouth lands (uniform over the opening; the mouth is the rim, slightly wider than the water's surface)
function landingPoint(out) { const r = MEN.r * Math.sqrt(rand()) * 0.97, a = rand() * 6.2832; return out.set(r * Math.cos(a), yS(r), r * Math.sin(a)); }
function arrive(kind) { const p = landingPoint(V3()); let b, what = FLUX[kind] ? FLUX[kind].label : kind;
  if (kind === "flake") { b = newBody("flake", p, "float"); b.size = 25 + 15 * rand(); b.rEq = 6; b.drho = 300; b.shape = Math.floor(rand() * 1e6); b.floatEnd = CLOCK.t - Math.log(rand()) * 1.0; setFrame(b, surfNormal(p.x, p.z));
    if (rand() < 0.1) { const n = 1 + poisson(3); for (let i = 0; i < n; i++) { const cc = newCell(b, "staph", V3((rand() - 0.5) * 0.08 + (i % 3) * 0.009, (rand() - 0.5) * 0.08 + Math.floor(i / 3) * 0.009, 0.006)); } what += `, carrying ${n} Staphylococcus epidermidis`; } else what += " (no bacteria on it)"; }
  else if (kind === "grain") { b = newBody("grain", p, "fall"); b.size = 6 + 14 * rand(); b.rEq = b.size / 2; b.drho = 1650; b.shape = Math.floor(rand() * 1e6); setFrame(b, V3(0, 1, 0));
    if (rand() < 0.05) { const n = 1 + Math.floor(rand() * 3); for (let i = 0; i < n; i++) { const a = rand() * 6.283, c = newCell(b, "bac", V3(Math.cos(a) * b.size * 0.004, Math.sin(a) * b.size * 0.004, b.size * 0.0045), a); c.state = "spore"; c.m = 1; } what += ` ${b.size.toFixed(0)} µm, carrying ${n} Bacillus spore${n > 1 ? "s" : ""}`; } else what += ` ${b.size.toFixed(0)} µm (no microbes on it)`; }
  else if (kind === "conidia") { b = newBody("conidia", p, "float"); const n = 1 + Math.floor(rand() * 4); b.n_c = n; b.rEq = 1.5; b.drho = 100; b.germ = 0; b.okT = 0; setFrame(b, surfNormal(p.x, p.z)); b.myc = null; what = `${n} Penicillium spore${n > 1 ? "s" : ""} (a short chain)`; }
  else if (kind === "yeast") { b = newBody("cells", p, "fall"); b.rEq = 2.4; b.drho = 90; randomFrame(b); newCell(b, "yeast", V3()); }
  else if (kind === "alga") { b = newBody("alga", p, "free"); b.rEq = 5; b.drho = 60; b.alga = { m: 1 + 0.4 * rand(), n: 1, flag: true, store: 1, divT: 0, hatchAt: 0 }; randomFrame(b); }
  else if (kind === "cyst") { b = newBody("cyst", p, "fall"); b.rEq = 7.5; b.drho = 100; b.am = { phase: "cyst", t: 0, eaten: 0, lastMeal: CLOCK.t, food: [] }; setFrame(b, V3(0, 1, 0)); }
  b.arrivedAt = CLOCK.t; b.fallFrom = 2.9; logEv(`Landed: ${what}.`); return b; }
// ---------- droplets: talking, coughing, sneezing over the glass ----------
// Droplet counts (≥ about 1 µm): talking loudly for a minute about 1,000, a cough about 3,000, a sneeze about 40,000 (Duguid 1946; Loudon & Roberts 1967);
// sizes about log-normal, median 15 µm (geometric s.d. 2.4). They leave in a cone about 20° wide, so at distance d a target catches mouth area / (pi (d tan 20°)^2)
// of them. Saliva holds about 10^8 bacteria per mL (about a third streptococci) and about 1.3 g of organic carbon per litre, of which bacteria can use about 30%.
// Droplets under about 25 µm dry to a third of their width on the way (Wells 1934), keeping what they carry.
const SPRAY = { talk: { n: 1000, label: "talk for a minute" }, cough: { n: 3000, label: "cough" }, sneeze: { n: 40000, label: "sneeze" } };
function spray(kind, dist) { const sp = SPRAY[kind], A = Math.PI * (dist * Math.tan(20 * Math.PI / 180)) ** 2, pHit = MOUTH_M2 / A, k = poisson(sp.n * pHit);
  let txt = `You ${sp.label} at ${Math.round(dist * 100)} cm: about ${fmtInt(sp.n)} droplets; the glass's mouth catches about ${(sp.n * pHit).toPrecision(2)} of them on average; ${k} landed`;
  const parts = []; for (let i = 0; i < k; i++) { let d0 = 0; do { d0 = 15 * Math.exp(0.875 * gauss()); } while (d0 < 1 || d0 > 500); const d = d0 < 25 ? d0 * 0.35 : d0, volMl = Math.PI / 6 * (d0 * 1e-4) ** 3;
    const nb = poisson(1e8 * volMl), ns = poisson(nb * 0.35), no = Math.max(0, nb - ns); POOL.aoc += fgToUgL(1.3 * volMl / 1000 * 1e15 * 0.3);
    const p = landingPoint(V3()), b = newBody("drop", p, "air"); b.size = d; b.rEq = d / 2; b.arrivedAt = CLOCK.t; b.fallFrom = null; b.dropS = ns; b.dropO = no; b.vol = volMl; b.flightDir = V3(gauss(), 0, gauss()).normalize();
    parts.push(`${d.toFixed(0)} µm with ${nb} bacteria`); }
  logEv(txt + (k ? `: ${parts.join("; ")}.` : ".")); return k; }
// the droplet's bacteria go into the water where it landed: streptococci in short chains, the others singly
function releaseDrop(b) { const p = b.p.clone(); p.y = yS(Math.hypot(p.x, p.z)) - 0.02; let ns = b.dropS;
  while (ns > 0) { const n = Math.min(ns, 2 + Math.floor(rand() * 7)); ns -= n; const c = newBody("cells", p.clone().add(V3(gauss() * 0.04, -0.01 * rand(), gauss() * 0.04)), "free"); randomFrame(c); c.rEq = 0.4 * Math.cbrt(n); c.chain = true; for (let i = 0; i < n; i++) newCell(c, "strep", V3((i - (n - 1) / 2) * 0.0078, 0, 0), 0); keepIn(c.p, 0.01); }
  for (let i = 0; i < b.dropO; i++) { const c = newBody("cells", p.clone().add(V3(gauss() * 0.04, -0.01 * rand(), gauss() * 0.04)), "free"); randomFrame(c); c.rEq = 0.3; newCell(c, "oral", V3()); keepIn(c.p, 0.01); } }
// ---------- juice: make the water 1% apple juice (apple juice holds about 110 g sugar per litre, about 44 g C/L; 1% is 440,000 µg C/L) ----------
function addJuice() { if (S.juice) return; S.juice = true; POOL.sugar += 440000; POOL.N += 300; POOL.P += 100; logEv("Made the water 1% apple juice: +440,000 µg C/L of sugars, a little nitrogen and phosphorus."); }
// ---------- growth ----------
const lightOn = t => { const L = LIGHTS[SET.light], h = (9 + t) % 24; return h >= L.on[0] && h < L.on[1]; };
function muOf(sp) { const P = SP[sp]; if (P.food === "none") return 0; const Sx = P.food === "any" ? POOL.aoc + POOL.sugar : POOL.sugar; return P.mu * Sx / (P.Ks + Sx); }
function countCells() { let n = 0; for (const b of S.bodies) for (const c of b.cells) n++; S.nCells = n; }
// one substep of growth, division and death for every cell, using the food in the water at the start of the substep; if the cells would eat more than is
// there, they all slow in proportion
function growStep(dt) { const MU = {}; for (const k of LIVE_KINDS) MU[k] = muOf(k); const avail = { any: POOL.aoc + POOL.sugar, sugar: POOL.sugar }; const dem = { any: 0, sugar: 0 };
  for (const b of S.bodies) for (const c of b.cells) { if (!c.alive || c.state !== "veg") continue; const P = SP[c.sp], mu = MU[c.sp]; if (!mu) continue; dem[P.food] += c.w * c.m * (Math.exp(mu * dt) - 1) * fgToUgL(P.cons); }
  const fAny = dem.any + dem.sugar > avail.any * 0.95 ? avail.any * 0.95 / (dem.any + dem.sugar) : 1, fSug = dem.sugar > avail.sugar * 0.95 ? avail.sugar * 0.95 / dem.sugar : 1;
  let usedSug = 0, usedAny = 0; const births = [];
  for (const b of S.bodies) for (const c of b.cells) { const P = SP[c.sp];
    if (!c.alive) continue;
    // death
    // dying: the species' die-off rate in water when it cannot grow; while it grows well, far less (about 0.1% an hour)
    const kd = c.state === "spore" ? 0 : P.mu > 0 ? 0.001 + (P.death - 0.001) * Math.max(0, 1 - (MU[c.sp] || 0) / P.mu * 1.25) : P.death; if (kd > 0 && rand() < 1 - Math.exp(-kd * dt)) { if (c.w > 1) c.w = Math.max(1, Math.round(c.w * Math.exp(-kd * dt))); else { c.alive = false; c.tDead = CLOCK.t; continue; } }
    // spores: germinate when there is sugar enough; vegetative Bacillus starved for 8 h sporulates
    if (c.sp === "bac") { if (c.state === "spore" && POOL.sugar > P.germ) { c.state = "germ"; c.stT = CLOCK.t; } else if (c.state === "germ" && CLOCK.t - c.stT > 1.5) { c.state = "veg"; c.stT = CLOCK.t; }
      else if (c.state === "veg") { if (POOL.sugar < P.germ * 0.5) { if (!c.starve) c.starve = CLOCK.t; if (CLOCK.t - c.starve > 8) { c.state = "spore"; c.m = 1; c.starve = 0; } } else c.starve = 0; } }
    if (c.state !== "veg") { c.mu = 0; continue; }
    const mu = MU[c.sp] * (P.food === "sugar" ? fSug * fAny : fAny); c.mu = mu; if (!mu) continue; const g = c.m * (Math.exp(mu * dt) - 1);
    if (P.food === "sugar") usedSug += c.w * g * fgToUgL(P.cons); else usedAny += c.w * g * fgToUgL(P.cons); c.m += g;
    while (c.m >= 2) { c.m -= 1; c.gen++; c.lastDiv = CLOCK.t; if (S.nCells >= S.cap) { c.w *= 2; } else { births.push([b, c]); S.nCells++; } } }
  // food used: from sugar first for the sugar-eaters; the oligotrophs eat both, in proportion
  POOL.sugar = Math.max(0, POOL.sugar - usedSug); const tot = POOL.aoc + POOL.sugar; if (tot > 0) { const fa = POOL.aoc / tot; POOL.aoc = Math.max(0, POOL.aoc - usedAny * fa); POOL.sugar = Math.max(0, POOL.sugar - usedAny * (1 - fa)); }
  for (const [b, c] of births) divide(b, c); for (const b of S.bodies) if (b.dirty) { b.dirty = false; relax(b); } }
// ---------- dividing: where the daughter goes ----------
const cellR = c => SP[c.sp].r * UM, cellLen = c => SP[c.sp].kind === "rod" ? SP[c.sp].L * UM * (0.5 + 0.5 * Math.min(c.m, 2)) : 2 * SP[c.sp].r * UM;
function divide(b, c) { const P = SP[c.sp];
  // a lone swimming or drifting cell: the daughters separate into two bodies, end to end
  if (b.state === "free" && b.cells.length === 1 && !b.chain) { const ax = b.u.clone().multiplyScalar(Math.cos(c.a)).addScaledVector(b.v, Math.sin(c.a)), L = cellLen(c);
    const nb = newBody("cells", b.p.clone().addScaledVector(ax, L * 0.55), "free"); nb.u.copy(b.u); nb.v.copy(b.v); nb.n.copy(b.n); nb.rEq = b.rEq; nb.drho = b.drho; nb.motile = b.motile; b.p.addScaledVector(ax, -L * 0.05);
    const d = newCell(nb, c.sp, V3(), c.a); d.m = 1; d.genus = c.genus; d.gen = c.gen; keepIn(nb.p, cellR(c)); return; }
  // a chain of cocci: the new cell joins the chain at the dividing cell
  if (b.chain) { const i = b.cells.indexOf(c), d = newCell(b, c.sp, c.o.clone(), 0); d.m = 1; b.cells.splice(b.cells.length - 1, 1); b.cells.splice(i + 1, 0, d); b.cells.forEach((q, k) => q.o.set((k - (b.cells.length - 1) / 2) * 0.0078, 0, 0));
    if (b.cells.length > 16) { const half = b.cells.splice(8); const nb = newBody("cells", b.p.clone().addScaledVector(b.u, 0.07), b.state); nb.u.copy(b.u); nb.v.copy(b.v); nb.n.copy(b.n); nb.chain = true; nb.rEq = b.rEq; nb.drho = 100; half.forEach((q, k) => { q.o.set((k - (half.length - 1) / 2) * 0.0078, 0, 0); nb.cells.push(q); }); } return; }
  // a yeast: the bud comes away beside its mother, leaving a scar on her
  if (P.kind === "yeast") { c.scars++; const ang = rand() * 6.283, el = rand() * 1.2, dir = V3(Math.cos(ang) * Math.cos(el), Math.sin(el) * (b.state === "attached" ? 0.4 : 1), Math.sin(ang) * Math.cos(el)).normalize();
    const d = newCell(b, c.sp, c.o.clone().addScaledVector(dir, P.r * UM * 2.05), ang); d.m = 1; d.gen = 0; b.dirty = true; return; }
  // on a surface, or in a cluster: the daughter beside its mother (rods end to end along the mother's axis), then the colony is eased apart where cells overlap
  const L = cellLen(c), ax = V3(Math.cos(c.a), Math.sin(c.a), 0), d = newCell(b, c.sp, c.o.clone().addScaledVector(ax, L * 0.5), c.a + (rand() - 0.5) * 0.3); c.o.addScaledVector(ax, -L * 0.02); d.m = 1; d.genus = c.genus;
  if (P.kind === "coccus") { const dd = V3(gauss(), gauss(), b.state === "attached" ? Math.abs(gauss()) * 0.5 : gauss()).normalize(); d.o.copy(c.o).addScaledVector(dd, P.r * UM * 2.02); }
  b.dirty = true; }
// cells in a colony pushed apart where they overlap (each treated as a ball about its width plus a little), staying on the surface they grow on
function relax(b) { const n = b.cells.length; if (n < 2) return; const iters = n > 400 ? 1 : 3, cellSz = c => SP[c.sp].kind === "rod" ? (SP[c.sp].L * 0.24 + SP[c.sp].r * 0.9) * UM : SP[c.sp].r * UM * 1.02;
  const G = new Map(), H = 0.03, key = (x, y, z) => `${Math.floor(x / H)},${Math.floor(y / H)},${Math.floor(z / H)}`;
  for (let it = 0; it < iters; it++) { G.clear(); for (const c of b.cells) { const k = key(c.o.x, c.o.y, c.o.z); let L = G.get(k); if (!L) G.set(k, L = []); L.push(c); }
    for (const c of b.cells) { const gx = Math.floor(c.o.x / H), gy = Math.floor(c.o.y / H), gz = Math.floor(c.o.z / H), rc = cellSz(c);
      for (let a = -1; a <= 1; a++) for (let e = -1; e <= 1; e++) for (let f = -1; f <= 1; f++) { const L = G.get(`${gx + a},${gy + e},${gz + f}`); if (!L) continue;
        for (const q of L) { if (q === c) continue; const dx = c.o.x - q.o.x, dy = c.o.y - q.o.y, dz = c.o.z - q.o.z, d = Math.hypot(dx, dy, dz) || 1e-6, want = rc + cellSz(q); if (d >= want) continue; const push = (want - d) * 0.5 / d; c.o.x += dx * push; c.o.y += dy * push; c.o.z += dz * push; if (SP[c.sp].kind === "rod" && SP[q.sp].kind === "rod") { let da = q.a - c.a; da = Math.atan2(Math.sin(2 * da), Math.cos(2 * da)) / 2; c.a += da * 0.15; } } }
      if (b.type === "grain") onGrain(b, c);
      else if (b.state === "attached") { const minZ = SP[c.sp].r * UM; if (c.o.z < minZ) c.o.z = minZ; if (c.o.z > minZ * 1.5 && n < 30) c.o.z = lerpN(c.o.z, minZ, 0.3); } } } }
// cells on a dust grain cover its surface; where it is crowded they spill over onto the glass bottom around it (the grain's centre sits one radius
// above the bottom)
function onGrain(b, c) { const Rg = b.size / 2 * UM * 0.92, r = SP[c.sp].r * UM, h = Math.hypot(c.o.x, c.o.y); if (h > Rg * 0.92 || c.o.z < -Rg * 0.5) { const k = Math.max(h, Rg * 0.95) / (h || 1); c.o.x *= k; c.o.y *= k; c.o.z = -b.size / 2 * UM + r; }
  else { const L = Math.hypot(c.o.x, c.o.y, c.o.z) || 1; c.o.multiplyScalar((Rg + r) / L); } }
// ---------- moving: Brownian motion, settling, swimming, sticking ----------
// Brownian steps are drawn exactly for the time that passed (a Gaussian step of variance 2 D dt per axis), so at high speed a cell's position is simply
// resampled from where it could have got to; swimmers run and tumble (effective D = v^2 tau / 3 when the time step is long)
const _t1 = V3(), _t2 = V3(), _q = new THREE.Quaternion();
function moveStep(dt) { const dts = dt * 3600; for (const b of S.bodies) { if (b.arrivedAt > CLOCK.t) continue; if (b.state === "free" || b.state === "fall") moveFree(b, dt, dts); else if (b.state === "float") moveFloat(b, dt, dts); else if (b.state === "settled" || b.state === "attached") { if (b.cells.length === 1 && b.type === "cells" && b.state === "settled") jiggle2D(b, dts); } } }
function moveFree(b, dt, dts) { const r = b.rEq, D = D_um2s(r), vs = vSettle_ums(r, b.drho); let alive = b.type !== "cells" || b.cells.some(c => c.alive);
  // swimmers: Pseudomonas-like tap bacteria (alive), algae (by day)
  if (b.type === "alga") { algaMove(b, dt, dts); return; }
  if (b.motile && alive) { const v = SP.tap.v; if (dts < 4) { let left = dts; while (left > 0) { const h = Math.min(left, 0.05); if (rand() < h / 1.0) b.dir.set(gauss(), gauss(), gauss()).normalize(); b.p.addScaledVector(b.dir, v * h * UM); left -= h; const hit = keepIn(b.p, r * UM); if (hit) b.dir.reflect(hit === 1 ? V3(0, 1, 0) : hit === 3 ? V3(0, -1, 0) : V3(-b.p.x, 0, -b.p.z).normalize()).negate(); } }
    else { const Deff = v * v * 1.0 / 3 + D; brownStep(b.p, Deff, dts, r * UM); }
    if (rand() < 1 - Math.exp(-0.3 * dt)) attach(b); return; }
  // passive: Brownian and settling at the Stokes speed
  brownStep(b.p, D, dts, r * UM); b.p.y -= vs * dts * UM; const hit = keepIn(b.p, r * UM); rotBrown(b, r, dts);
  if (hit === 1) { if (b.type === "drop") return; if (b.type === "cyst") { b.state = "settled"; setFrame(b, V3(0, 1, 0)); return; } if (b.type === "grain") { b.state = "settled"; return; } attach(b); } }
function brownStep(p, D, dts, r) { const s = Math.sqrt(2 * D * dts) * UM; if (s > 1.2) { randomInWater(p); keepIn(p, r); return; } p.x += s * gauss(); p.y += s * gauss(); p.z += s * gauss(); for (let k = 0; k < 4 && keepIn(p, r); k++) {} }
function rotBrown(b, r, dts) { const s = Math.sqrt(2 * Dr_rad2s(r) * dts); if (s > 2) { randomFrame(b); return; } _t1.set(gauss(), gauss(), gauss()).normalize(); _q.setFromAxisAngle(_t1, s * gauss()); b.u.applyQuaternion(_q); b.v.applyQuaternion(_q); b.n.applyQuaternion(_q); }
// a lone cell lying on the bottom still jiggles sideways (Brownian, in the plane)
function jiggle2D(b, dts) { if (!b.home) b.home = b.p.clone(); const s = Math.min(0.004, Math.sqrt(2 * D_um2s(b.rEq) * dts) * UM * 0.15); b.p.x = b.home.x + s * gauss(); b.p.z = b.home.z + s * gauss(); }
// floating at the surface: flakes and fungal spores (water-repellent) drift in two dimensions on the meniscus
function moveFloat(b, dt, dts) { const s = Math.sqrt(2 * D_um2s(b.rEq) * dts) * UM * 0.5; let rho = Math.hypot(b.p.x, b.p.z); if (s > 0.6) { landingPoint(b.p); } else { b.p.x += s * gauss(); b.p.z += s * gauss(); rho = Math.hypot(b.p.x, b.p.z); const R = MEN.r - b.rEq * UM; if (rho > R) { b.p.x *= R / rho; b.p.z *= R / rho; } }
  b.p.y = yS(Math.hypot(b.p.x, b.p.z)); setFrame(b, surfNormal(b.p.x, b.p.z));
  // a skin flake soaks through and sinks; how long it floats is not well measured (about an hour, a guess)
  if (b.type === "flake" && CLOCK.t > b.floatEnd) { b.state = "fall"; b.p.y -= b.rEq * UM; b.drho = 300; } }
// sticking to the glass: the body becomes a colony fixed to the nearest point of the bottom or wall
function attach(b) { const n = V3(); nearestBoundary(b.p, b.p, n); setFrame(b, n); b.state = b.type === "cells" ? "attached" : "settled"; b.motile = false;
  if (b.type === "cells") { const lay = b.chain ? 0 : 1; b.cells.forEach((c, i) => { c.o.z = SP[c.sp].r * UM; if (!b.chain && b.cells.length > 1) { c.o.x += 0; } }); b.p.addScaledVector(n, 0); relax(b); }
  b.attachedAt = CLOCK.t; }
// ---------- the green alga Chlamydomonas reinhardtii ----------
// 10 µm, swims at about 100 µm/s with two flagella (breaststroke), toward moderate light. Grows only in the light: in room light about one doubling a day
// (mu 0.03/h over a 16 h day), in windowsill daylight about two. At night it settles, sheds its flagella and divides inside its wall into 2^n daughters
// (n = how many doublings it grew), which hatch near dawn (multiple fission; Bisova & Zachleder 2014). Each new cell needs about 3.5 pg N and 0.5 pg P
// from the water (a cell is about 50 pg dry), beyond what the mother had stored for one division: in 3.4 nL of tap water there is about 3.4 pg N and
// 0.17 pg P, so the phosphate runs out first.
function algaMove(b, dt, dts) { const A = b.alga; if (A.flag) { const v = 100; if (dts < 4) { let left = dts; while (left > 0) { const h = Math.min(left, 0.05); if (rand() < h / 2) b.dir.set(gauss(), gauss() + 0.5, gauss()).normalize(); b.p.addScaledVector(b.dir, v * h * UM); left -= h; const hit = keepIn(b.p, b.rEq * UM); if (hit) b.dir.set(gauss(), hit === 3 ? -Math.abs(gauss()) : gauss() + 0.4, gauss()).normalize(); } }
    else { brownStep(b.p, v * v * 2 / 3, dts, b.rEq * UM); } b.spin += dts * 2; }
  else { brownStep(b.p, D_um2s(b.rEq), dts, b.rEq * UM); b.p.y -= vSettle_ums(b.rEq, b.drho) * dts * UM; if (keepIn(b.p, b.rEq * UM) === 1) b.state = "settled"; } }
function algaGrow(b, dt) { const A = b.alga, L = LIGHTS[SET.light]; if (A.dead) return; const h = (9 + CLOCK.t) % 24;
  if (S.light && A.flag && A.n === 1) { const capM = 1 + A.store + Math.min(algaNewCells("N"), algaNewCells("P")); const g = A.m * (Math.exp(L.mu * dt) - 1), mNew = Math.min(capM, A.m + g); A.m = Math.max(A.m, mNew); }
  // dark: divide into 2^n (n doublings grown), 2-4 h after the lights go out
  if (!S.light && A.n === 1 && A.m >= 2 && !A.divT) { A.divT = CLOCK.t + 2 + 2 * rand(); A.flag = false; }
  if (A.divT && CLOCK.t >= A.divT && A.n === 1) { const n = 2 ** Math.floor(Math.log2(A.m)); const extra = n - 1 - Math.min(A.store, n - 1); A.store = Math.max(0, A.store - (n - 1)); POOL.N = Math.max(0, POOL.N - extra * 3.5e-6 / WATER_L); POOL.P = Math.max(0, POOL.P - extra * 0.5e-6 / WATER_L); A.n = n; A.hatchAt = CLOCK.t + 4 + 2 * rand(); logEv(`A Chlamydomonas divided into ${n} inside its wall.`); }
  if (A.n > 1 && CLOCK.t >= A.hatchAt && (S.light || CLOCK.t > A.hatchAt + 6)) { for (let i = 0; i < A.n; i++) { const nb = newBody("alga", b.p.clone().add(V3(gauss() * 0.03, 0.02, gauss() * 0.03)), "free"); nb.rEq = 4.5; nb.drho = 60; nb.alga = { m: 1, n: 1, flag: true, store: 0, divT: 0, hatchAt: 0 }; randomFrame(nb); keepIn(nb.p, 0.05); }
    logEv(`${A.n} young Chlamydomonas hatched from the mother's wall.`); b.type = "wall"; b.state = "settled"; b.emptyAt = CLOCK.t; }
  if (S.light && !A.flag && A.n === 1) { A.flag = true; b.state = "free"; } }
// how many more new cells the water's nitrogen or phosphorus would make (each needs 3.5 pg N, 0.5 pg P)
function algaNewCells(el) { const pg = (el === "N" ? POOL.N : POOL.P) * WATER_L * 1e6; return Math.floor(pg / (el === "N" ? 3.5 : 0.5)); }
// ---------- the amoeba Acanthamoeba castellanii ----------
// A cyst (15 µm, double-walled) waits on the bottom; it hatches only when there are bacteria to eat (here: at least 4 living bacteria, about 10^6 per mL,
// for 6 h), taking about 10 h. The trophozoite (about 25 µm, spiny acanthopodia) crawls at about 0.5 µm/s, engulfs bacteria it touches (at most one every
// 30 s), digests each in about 30 min, and divides after eating about 2,000 (1,000-10,000 per new amoeba are reported: Weekers et al. 1993); starved for a
// day it rounds up and encysts again (about 24 h).
function bacteriaAlive() { let n = 0; for (const b of S.bodies) if (b.type === "cells") for (const c of b.cells) if (c.alive && c.sp !== "yeast") n += c.w; return n; }
function amoebaStep(b, dt) { const A = b.am;
  if (A.phase === "cyst") { if (b.state !== "settled") return; const prey = bacteriaAlive(); if (prey >= 4) { A.okT = (A.okT || 0) + dt; if (A.okT >= 6) { A.phase = "excyst"; A.t = CLOCK.t; logEv("The Acanthamoeba cyst sensed bacteria and began to hatch."); } } else A.okT = 0; return; }
  if (A.phase === "excyst") { if (CLOCK.t - A.t > 10) { A.phase = "troph"; b.type = "amoeba"; b.rEq = 12.5; A.lastMeal = CLOCK.t; A.head = rand() * 6.283; logEv("An Acanthamoeba crawled out of its cyst."); } return; }
  if (A.phase === "encyst") { if (CLOCK.t - A.t > 24) { A.phase = "cyst"; b.type = "cyst"; b.rEq = 7.5; A.okT = 0; logEv("The starving Acanthamoeba became a cyst again."); } return; }
  // the trophozoite: crawl toward the nearest bacteria it can sense (within 60 µm), else wander; eat what it touches
  // each step: find the nearest bacteria on the bottom it can sense (within 60 µm), crawl toward them as far as it can in the time (0.5 µm/s), or wander;
  // then engulf what lies under its edge, up to 120 an hour
  let tgt = null, best = 0.6 * 0.6;
  for (const o of S.bodies) { if (o.type !== "cells" || o.state === "free") continue; for (const c of o.cells) { const w = cellWorld(o, c, _t1); if (w.y > GBOT + 0.2) continue; const d2 = (w.x - b.p.x) ** 2 + (w.z - b.p.z) ** 2; if (d2 < best) { best = d2; tgt = w.clone(); } } }
  const reach = 0.5 * UM * 3600 * dt; if (tgt) { const d = Math.sqrt(best), go = Math.min(reach, Math.max(0, d - 0.04)); A.head = Math.atan2(tgt.z - b.p.z, tgt.x - b.p.x); b.p.x += Math.cos(A.head) * go; b.p.z += Math.sin(A.head) * go; }
  else { const n = Math.max(1, Math.ceil(reach / 0.05)); for (let i = 0; i < n; i++) { A.head += gauss() * 0.4; b.p.x += Math.cos(A.head) * reach / n; b.p.z += Math.sin(A.head) * reach / n; } }
  b.p.y = GBOT; { const rho = Math.hypot(b.p.x, b.p.z), R = Rin(GBOT) - 0.14; if (rho > R) { b.p.x *= R / rho; b.p.z *= R / rho; A.head += Math.PI * 0.7; } }
  A.budget = Math.min(Math.max(2, 120 * dt), (A.budget || 0) + dt * 120);
  for (const o of S.bodies) { if (A.budget < 1) break; if (o.type !== "cells" || o.state === "free") continue; for (let i = o.cells.length - 1; i >= 0 && A.budget >= 1; i--) { const c = o.cells[i], w = cellWorld(o, c, _t1); if (w.y > GBOT + 0.15) continue; if ((w.x - b.p.x) ** 2 + (w.z - b.p.z) ** 2 > 0.13 * 0.13) continue;
      if (c.w > 1) c.w--; else { o.cells.splice(i, 1); S.nCells--; } A.budget--; A.eaten++; A.lastMeal = CLOCK.t; A.food.push({ t: CLOCK.t, sp: c.sp }); } }
  A.food = A.food.filter(f => CLOCK.t - f.t < 0.5);
  if (A.eaten >= 2000) { A.eaten -= 2000; const nb = newBody("amoeba", b.p.clone().add(V3(0.3, 0, 0)), "settled"); nb.rEq = 12.5; nb.am = { phase: "troph", t: CLOCK.t, eaten: 0, lastMeal: CLOCK.t, food: [], head: rand() * 6.283, split: CLOCK.t }; A.split = CLOCK.t; logEv("The Acanthamoeba divided in two."); }
  if (CLOCK.t - A.lastMeal > 24) { A.phase = "encyst"; A.t = CLOCK.t; logEv("The Acanthamoeba found no food for a day and began to encyst."); } }
// ---------- the mould Penicillium ----------
// Its spores (conidia, 3 µm, water-repellent) float. They germinate only with sugar (here above 10,000 µg C/L for 8 h): they swell, then grow threads
// (hyphae, 2.5 µm wide) at their tips at about 12 µm/h at 20 °C when well fed, branching about every 40 µm, over the surface. A µm of hypha costs about
// 600 fg C. After about 2 days, with enough mycelium, they raise stalks (conidiophores, here up to 150 µm) ending in brushes whose phialides pinch off
// chains of new spores, about one an hour each.
function mouldStep(b, dt) { if (b.myc === null) { if (POOL.sugar > 10000) { b.okT = (b.okT || 0) + dt; if (b.okT > 8) { b.myc = { tips: [], segs: [], len: 0, t0: CLOCK.t, brushes: [] }; for (let i = 0; i < Math.min(b.n_c, 2); i++) b.myc.tips.push({ x: b.p.x + 0.015 * i, z: b.p.z, a: rand() * 6.283, run: 0 }); logEv("A Penicillium spore germinated."); } } return; }
  const M = b.myc, Sx = POOL.sugar, r = 12 * Sx / (20000 + Sx) * UM; if (r <= 0) return; let grown = 0; const capSegs = IS_HEADSET ? 600 : 1500;
  // each tip extends its current length of thread until it is 5 µm long, then starts a new one, turning a little (so the thread is drawn as a smooth tube)
  for (const T of [...M.tips]) { let L = r * dt; while (L > 1e-7) { let sg = T.seg !== undefined ? M.segs[T.seg] : null; const have = sg ? Math.hypot(sg.bx - sg.ax, sg.bz - sg.az) : 0.05;
      if (have >= 0.05 - 1e-6) { if (M.segs.length >= capSegs) break; T.a += gauss() * 0.3; M.segs.push({ ax: T.x, az: T.z, bx: T.x, bz: T.z, t: CLOCK.t }); T.seg = M.segs.length - 1; sg = M.segs[T.seg]; }
      const step = Math.min(L, 0.05 - Math.hypot(sg.bx - sg.ax, sg.bz - sg.az)); L -= step; const nx = T.x + Math.cos(T.a) * step, nz = T.z + Math.sin(T.a) * step;
      if (Math.hypot(nx, nz) > MEN.r - 0.03) { T.a += Math.PI * (0.5 + rand() * 0.5); T.seg = undefined; continue; }
      sg.bx = nx; sg.bz = nz; T.x = nx; T.z = nz; T.run += step; grown += step; if (T.run > 0.4 && rand() < 0.5) { T.run = 0; M.tips.push({ x: nx, z: nz, a: T.a + (rand() < 0.5 ? -1 : 1) * (0.6 + 0.5 * rand()), run: 0 }); } } }
  M.len += grown; POOL.sugar = Math.max(0, POOL.sugar - fgToUgL(grown / UM * 600));
  if (CLOCK.t - M.t0 > 48 && M.len > 10 && M.brushes.length < (IS_HEADSET ? 3 : 6) && rand() < dt * 0.2) { const s = M.segs[Math.floor(rand() * M.segs.length * 0.6)]; if (s) { M.brushes.push({ x: s.bx, z: s.bz, t: CLOCK.t, sd: Math.floor(rand() * 1e6) }); if (M.brushes.length === 1) logEv("The Penicillium mycelium began raising spore stalks."); } } }
// ---------- one step of the whole simulation ----------
function cellWorld(b, c, out) { return out.copy(b.p).addScaledVector(b.u, c.o.x).addScaledVector(b.v, c.o.y).addScaledVector(b.n, c.o.z); }
const ARR_KINDS = Object.keys(FLUX);
function simStep(dt) { S.light = lightOn(CLOCK.t);
  // arrivals in this interval: Poisson, each at a uniform time within it (they're placed at the end of the step; their fall is drawn from their arrival time)
  for (const k of ARR_KINDS) { const n = poisson(rateOf(k) * dt); for (let i = 0; i < n; i++) { const b = arrive(k); const AIR = { flake: [4, 1300], grain: [b.size / 2, 2650], conidia: [1.5, 1100], yeast: [2.4, 1100], alga: [5, 1100], cyst: [7.5, 1100] }[k]; b.vAir = vAir_ms(AIR[0], AIR[1]); b.arrivedAt = CLOCK.t + dt * rand() + (2.9 - b.p.y) / (b.vAir * 1e4) / 3600; } }
  growStep(dt);
  for (const b of S.bodies) { if (b.arrivedAt > CLOCK.t) continue; if (b.type === "alga") algaGrow(b, dt); else if (b.type === "cyst" || b.type === "amoeba") amoebaStep(b, dt); else if (b.type === "conidia") mouldStep(b, dt); else if (b.type === "drop" && CLOCK.t - b.arrivedAt > 1 / 3600 * 0.5) { releaseDrop(b); b.dead = true; } }
  moveStep(dt);
  // dead cells burst after about a day (lysis), giving a little carbon back (about 30 fg each)
  for (const b of S.bodies) { if (!b.cells.length) continue; for (let i = b.cells.length - 1; i >= 0; i--) { const c = b.cells[i]; if (!c.alive && CLOCK.t - c.tDead > 24) { b.cells.splice(i, 1); POOL.aoc += fgToUgL(30 * c.w); S.nCells--; } } }
  for (let i = S.bodies.length - 1; i >= 0; i--) { const b = S.bodies[i]; if (b.dead || (b.type === "cells" && b.cells.length === 0) || (b.type === "wall" && CLOCK.t - b.emptyAt > 48)) S.bodies.splice(i, 1); } }
// advance the clock by dtH hours, in substeps short enough that food, light and motion stay right (at most 10 min each; shorter when cells are growing fast)
// If a frame's share would take too long to compute (more than about 25 ms; a bloom of thousands of cells at the top speed), the rest is not skipped
// but simply not done: the clock runs slower than asked, and the readout shows the speed actually reached.
const PERF = { budget: IS_HEADSET ? 14 : 25, asked: 0, got: 0, ema: 1 };
function advance(dtH) { let left = dtH; const t0 = performance.now(); while (left > 1e-12) { const h = Math.min(left, 1 / 6); simStep(h); CLOCK.t += h; left -= h; if (performance.now() - t0 > PERF.budget) break; } countCells();
  const done = dtH - Math.max(0, left); PERF.ema = PERF.ema * 0.9 + 0.1 * (dtH > 0 ? done / dtH : 1); }
// ---------- drawing the simulation's state each frame ----------
const DRAW = (() => { const meshes = new Map(), pools = { cyst: [], amoeba: [], alga: [] }, flagPool = [], _p = V3(), _a = V3(), _b = V3(), _c = V3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), UP = V3(0, 1, 0);
  const SCARD = []; let scarN = 0;
  // one mesh per grain, flake or droplet, made when it first appears
  function meshFor(b) { let m = meshes.get(b.id); if (m) return m;
    if (b.type === "grain") { m = new THREE.Mesh(grainGeo(b.shape), GRAINM); m.scale.setScalar(b.size / 2 * UM); m.rotation.set(hash(b.shape, 5) * 6, hash(b.shape, 6) * 6, hash(b.shape, 7) * 6); }
    else if (b.type === "flake") { m = new THREE.Mesh(flakeGeo(b.shape, b.size), FLAKEM); m.renderOrder = 9; }
    else if (b.type === "drop") { m = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), DROPM); m.renderOrder = 27; }
    if (m) { m.frustumCulled = false; LIFE.add(m); meshes.set(b.id, m); } return m; }
  function poolGet(kind, i) { const P = pools[kind]; while (P.length <= i) P.push(kind === "cyst" ? makeCyst() : kind === "amoeba" ? makeAmoeba() : makeAlgaView()); return P[i]; }
  function reset() { for (const m of meshes.values()) { LIFE.remove(m); if (m.geometry && m.material !== DROPM) m.geometry.dispose(); } meshes.clear(); }
  // where a body is drawn: while it is still falling through the air, above its landing point at its real settling speed (10,000 times faster here)
  function drawPos(b, out) { out.copy(b.p); if (b.arrivedAt > CLOCK.t) { const h = (b.arrivedAt - CLOCK.t) * 3600 * (b.vAir || 0.01) * 1e4; if (!(h < 2.9 - b.p.y)) return null; const k = h / 1.3; out.y += h; out.x += 0.06 * k * Math.sin(h * 3.1 + b.id); out.z += 0.06 * k * Math.cos(h * 2.3 + b.id); } return out; }
  const vis = (m, on) => { if (m) m.visible = on; };
  function frame() { CELLS.begin(); scarN = 0; const seen = new Set(), used = { cyst: 0, amoeba: 0, alga: 0 }, fl = Math.min(speedOf(), 4), tR = performance.now() / 1000; let flagN = 0;
    for (const b of S.bodies) { const P = drawPos(b, _p); if (!P) continue; seen.add(b.id);
      if (b.type === "grain" || b.type === "flake") { const m = meshFor(b); m.visible = true; m.position.copy(P); if (b.type === "flake") { _q.setFromUnitVectors(UP, b.n); m.quaternion.copy(_q); if (b.arrivedAt > CLOCK.t) m.rotateX(0.5 * Math.sin((b.arrivedAt - CLOCK.t) * 3600 * 6)); } }
      else if (b.type === "drop") { const m = meshFor(b), age = (CLOCK.t - b.arrivedAt) * 3600, k = clampN(age / 0.5, 0, 1), r = b.size / 2 * UM; m.visible = true; m.position.copy(P); m.scale.set(r * (1 + k), r * (1 - 0.8 * k), r * (1 + k)); }
      else if (b.type === "cyst" || (b.type === "amoeba")) drawAmoeba(b, P, used);
      else if (b.type === "alga" || b.type === "wall") { const V = poolGet("alga", used.alga++); drawAlga(b, V, P, tR); }
      else if (b.type === "conidia") drawMould(b, P);
      if (b.cells.length) drawCells(b, P, tR, () => flagN++); }
    for (const [id, m] of meshes) if (!seen.has(id)) { LIFE.remove(m); if (m.material !== DROPM) m.geometry.dispose(); meshes.delete(id); }
    for (const k of ["cyst", "amoeba", "alga"]) for (let i = used[k]; i < pools[k].length; i++) pools[k][i].G ? (pools[k][i].G.visible = false) : (pools[k][i].visible = false);
    CELLS.end(); SCARS.count = scarN; SCARS.instanceMatrix.needsUpdate = true; }
  // the cells of a body
  function drawCells(b, P, tR) { const free = b.state === "free" || b.state === "fall";
    for (const c of b.cells) { const sp = SP[c.sp]; let cr = sp.col[0], cg = sp.col[1], cb = sp.col[2]; if (!c.alive) { const g = (cr + cg + cb) / 3 * 0.55; cr = cg = cb = g; }
      _a.copy(P).addScaledVector(b.u, c.o.x).addScaledVector(b.v, c.o.y).addScaledVector(b.n, c.o.z); const ax = _b.copy(b.u).multiplyScalar(Math.cos(c.a)).addScaledVector(b.v, Math.sin(c.a)); const seed = c.id % 97;
      if (sp.kind === "rod") { const spore = c.state === "spore", germ = c.state === "germ"; let r = sp.r * UM, len = sp.L * UM * (0.7 + 0.7 * clampN(c.m - 1, 0, 1)); if (spore) { r = 0.4 * UM; len = 1.4 * UM; } else if (germ) { r = 0.45 * UM; len = 1.7 * UM; }
        if (spore) { CELLS.add(_a, ax, r, len / (2 * r) - 1, 0.9, 0.92, 0.9, seed, 1); continue; }
        if (c.m > 1.82 && c.alive) { const f = (c.m - 1.82) / 0.18, hl = len / 2, h2 = Math.max(0, hl / (2 * r) - 1); CELLS.add(_c.copy(_a).addScaledVector(ax, hl / 2 + f * r * 0.2), ax, r, h2, cr, cg, cb, seed, 0); CELLS.add(_c.copy(_a).addScaledVector(ax, -hl / 2 - f * r * 0.2), ax, r, h2, cr, cg, cb, seed + 1, 0); }
        else CELLS.add(_a, ax, r, Math.max(0, len / (2 * r) - 1), cr, cg, cb, seed, germ ? 0 : 0);
        if (free && b.motile && c.alive && speedOf() <= 8) flagellum(_a, ax, len, r); }
      else if (sp.kind === "coccus") { const r = sp.r * UM * (0.92 + 0.08 * clampN(c.m - 1, 0, 1)); if (c.m > 1.7 && c.alive) { const f = (c.m - 1.7) / 0.3; CELLS.add(_c.copy(_a).addScaledVector(ax, r * 0.5 * f), ax, r * (1 - 0.12 * f), 0, cr, cg, cb, seed, 0); CELLS.add(_c.copy(_a).addScaledVector(ax, -r * 0.5 * f), ax, r * (1 - 0.12 * f), 0, cr, cg, cb, seed + 1, 0); } else CELLS.add(_a, ax, r, 0, cr, cg, cb, seed, 0); }
      else if (sp.kind === "yeast") { const r = sp.r * UM; CELLS.add(_a, ax, r, sp.L / (2 * sp.r) - 1, cr, cg, cb, seed, 2);
        if (!c.budDir) c.budDir = V3(gauss(), gauss() * 0.5 + 0.5, gauss()).normalize();
        if (c.m > 1.12 && c.alive) { const f = (c.m - 1.12) / 0.88, rb = r * 0.88 * Math.cbrt(Math.max(0.05, f)); const d = _c.copy(b.u).multiplyScalar(c.budDir.x).addScaledVector(b.v, c.budDir.z).addScaledVector(b.n, c.budDir.y).normalize(); CELLS.add(_p.copy(_a).addScaledVector(d, r * 1.05 + rb * 0.92), d, rb, 0.08, cr, cg, cb, seed + 3, 2); }
        for (let s = 0; s < Math.min(c.scars, 6) && scarN < 200; s++) { const d = _c.set(Math.cos(seed + s * 2.1) * 0.8, Math.sin(seed * 0.7 + s), Math.sin(seed + s * 2.1) * 0.8).normalize(); _q.setFromUnitVectors(V3(0, 0, 1), d); _m.compose(_p.copy(_a).addScaledVector(d, r * 1.02), _q, V3(r * 0.22, r * 0.22, r * 0.22)); SCARS.setMatrixAt(scarN++, _m); } } } }
  // the flagella of swimming bacteria: about 6 µm long, drawn 8 times thicker than their real 20 nm so they can be seen; their spin (about 100 turns a
  // second) is drawn slowed
  function flagellum(p, ax, len, r) { const i = flagPool.length; let f = flagPool.find(q => !q.userData.used); if (!f) { f = makeFlagellum(); LIFE.add(f); flagPool.push(f); } f.userData.used = true; f.visible = true; f.position.copy(p).addScaledVector(ax, -len / 2); _q.setFromUnitVectors(V3(0, -1, 0), ax.clone().negate()); f.quaternion.copy(_q); }
  function endFlags() { for (const f of flagPool) { if (!f.userData.used) f.visible = false; f.userData.used = false; } FLAGM.uniforms.uT.value = performance.now() / 1000 * 6; }
  // the amoeba and its cyst
  function drawAmoeba(b, P, used) { const A = b.am;
    if (A.phase === "cyst" || A.phase === "excyst" || A.phase === "encyst") { const C = poolGet("cyst", used.cyst++); C.visible = true; C.position.copy(P); if (b.state === "settled") C.position.y = GBOT + 0.075; const ex = A.phase === "excyst" ? clampN((CLOCK.t - A.t) / 10, 0, 1) : A.phase === "encyst" ? 1 - clampN((CLOCK.t - A.t) / 24, 0, 1) : 0; C.userData.ecto.material.opacity = 0.55 * (1 - 0.5 * ex); C.userData.endo.visible = ex < 0.85; C.userData.endo.scale.setScalar(0.055 * (1 - 0.2 * ex)); if (A.phase === "cyst") return; }
    if (A.phase === "cyst") return; const M = poolGet("amoeba", used.amoeba++), sc = A.phase === "troph" ? 0.125 : A.phase === "excyst" ? 0.125 * clampN((CLOCK.t - A.t - 7) / 3, 0.05, 1) : 0.125 * (1 - clampN((CLOCK.t - A.t) / 24, 0, 0.6)); M.G.visible = true; M.G.position.set(P.x, GBOT + 0.035, P.z); M.G.rotation.set(0, -(A.head || 0), 0);
    const tR = CLOCK.t * 3600 / 60; M.body.scale.set(sc, sc * 0.34, sc); M.U.uT.value = tR * 2; M.U.uSd.value = b.id * 1.7;
    const sp = M.spikes; for (let s = 0; s < 14; s++) { const ang = (s / 13 - 0.5) * 2.8 + 0.1 * Math.sin(tR * 0.3 + s), len = sc * (0.25 + 0.14 * Math.sin(tR * 0.4 + s * 1.7)); _a.set(Math.cos(ang) * sc * 0.95, 0.01, Math.sin(ang) * sc * 0.95); _b.set(Math.cos(ang), 0.25, Math.sin(ang)).normalize(); _q.setFromUnitVectors(UP, _b); _m.compose(_a, _q, _c.set(0.004, len, 0.004)); sp.setMatrixAt(s, _m); } sp.count = A.phase === "troph" ? 14 : 4; sp.instanceMatrix.needsUpdate = true;
    // its nucleus; the contractile vacuole filling and emptying about once a minute (real time); food vacuoles, one per bacterium eaten in the last half hour
    M.nuc.position.set(-0.025 * sc / 0.125, 0.012, 0.01); const ph = ((CLOCK.t * 60) % 1), cvr = 0.03 * (sc / 0.125) * (ph < 0.85 ? Math.sqrt(ph / 0.85) : 1 - (ph - 0.85) / 0.15); M.cv.scale.setScalar(Math.max(0.001, cvr)); M.cv.position.set(-0.07 * sc / 0.125, 0.015, 0.045 * sc / 0.125);
    const nf = Math.min(16, A.food.length); for (let f = 0; f < 16; f++) { const on = f < nf, a = hash(f, 1, b.id) * 6.283, r = (0.25 + 0.5 * hash(f, 2, b.id)) * sc; _m.compose(_a.set(Math.cos(a) * r, 0.01, Math.sin(a) * r), _q.identity(), _c.setScalar(on ? 0.009 : 0.0001)); M.food.setMatrixAt(f, _m); } M.food.instanceMatrix.needsUpdate = true; }
  // the alga: swimming (flagella beating, drawn slowed from about 50 beats a second), or settled and dividing inside its wall, or the empty wall left behind
  function drawAlga(b, V, P, tR) { const A = b.alga; V.G.visible = true; V.G.position.copy(P); if (b.dir && A.flag) { V.G.quaternion.setFromUnitVectors(UP, b.dir.clone().normalize()); V.G.rotateY(b.spin); } else V.G.quaternion.identity();
    V.protos.forEach(p => p.visible = false); const empty = b.type === "wall"; V.wall.visible = true; V.wall.material.opacity = empty ? 0.1 : 0.16;
    if (!empty) { const n = Math.min(4, A.n), sz = Math.cbrt(Math.min(A.m, 2)) * 0.8; for (let j = 0; j < n; j++) { const p = V.protos[j]; p.visible = true; let sx = 0.04 * sz, sy = 0.05 * sz, sz2 = 0.04 * sz, x = 0, z = 0; if (n >= 2) { sx = 0.021; x = (j & 1 ? 1 : -1) * 0.019; } if (n === 4) { sz2 = 0.021; z = (j >> 1 ? 1 : -1) * 0.019; sy = 0.045; } p.position.set(x, 0, z); p.scale.set(sx, sy, sz2); p.userData.eye.position.set(0.97, 0.25, 0); p.userData.eye.scale.set(0.0015 / sx, 0.0045 / sy, 0.0045 / sz2); } }
    V.flags.forEach(f => { f.visible = !empty && A.flag && A.n === 1; f.material.uniforms.uLen.value = 0.12; f.material.uniforms.uPh.value = tR * Math.min(3, speedOf() * 3) + b.id * 0.1; f.position.set(0, 0.048, 0); }); }
  // the mould: floating spores; once germinated, its threads over the surface, and later its spore brushes
  function drawMould(b, P) { const sw = b.okT > 4 && !b.myc ? 1.3 : b.myc ? 1.35 : 1; for (let i = 0; i < b.n_c; i++) { const d = (i - (b.n_c - 1) / 2) * 0.029 * sw; _a.copy(P).addScaledVector(b.u, d); _a.y += 0.004; CELLS.add(_a, b.u, 0.0135 * sw * (0.95 + 0.1 * hash(b.id, i)), 0.08, 0.66, 0.74, 0.68, i + b.id, 4); }
    const M = b.myc; if (!M) return; const cap = IS_HEADSET ? 600 : 1500;
    for (let i = 0; i < M.segs.length && i < cap; i++) { const s = M.segs[i]; _a.set(s.ax, yS(Math.hypot(s.ax, s.az)) - 0.006, s.az); _b.set(s.bx, yS(Math.hypot(s.bx, s.bz)) - 0.006, s.bz); const L = _a.distanceTo(_b); if (L < 1e-4) continue; _c.copy(_a).add(_b).multiplyScalar(0.5); _p.copy(_b).sub(_a); CELLS.add(_c, _p, 0.0125, Math.max(0, L / 0.025 - 1) + 0.9, 0.9, 0.93, 0.88, i % 7, 3, i * 0.37); }
    // the brushes: a stalk up to 100 µm (here 1 m), then four branches (metulae), each with three phialides, each pinching off a chain of spores, one an hour
    for (const br of M.brushes) { const age = CLOCK.t - br.t, base = V3(br.x, yS(Math.hypot(br.x, br.z)) - 0.004, br.z), ax = V3(0.08 * Math.sin(br.sd), 1, 0.08 * Math.cos(br.sd)).normalize(), H = 1.0 * sstep(age, 0, 12);
      if (H > 0.002) CELLS.add(_c.copy(base).addScaledVector(ax, H / 2), ax, 0.014, H / 0.028, 0.9, 0.93, 0.88, br.sd % 7, 3); if (age < 12) continue; const top = base.clone().addScaledVector(ax, H);
      for (let j = 0; j < 4; j++) { const az = j * Math.PI / 2 + br.sd, dM = V3(ax.x + Math.cos(az) * 0.32, ax.y, ax.z + Math.sin(az) * 0.32).normalize(), lM = 0.12 * sstep(age, 12, 15); CELLS.add(_c.copy(top).addScaledVector(dM, lM / 2), dM, 0.015, lM / 0.03, 0.9, 0.93, 0.88, j, 3); if (age < 15) continue; const tm = top.clone().addScaledVector(dM, 0.12);
        for (let l = 0; l < 3; l++) { const az2 = az + (l - 1) * 0.5, dP = V3(dM.x + Math.cos(az2) * 0.22, dM.y + 0.1, dM.z + Math.sin(az2) * 0.22).normalize(), lP = 0.09 * sstep(age, 15, 17); CELLS.add(_c.copy(tm).addScaledVector(dP, lP / 2), dP, 0.011, lP / 0.022, 0.88, 0.92, 0.86, l, 3);
          const nC = Math.floor(clampN(age - 17 - hash(j, l, br.sd), 0, IS_HEADSET ? 8 : 12)), tp = tm.clone().addScaledVector(dP, 0.09); let off = 0;
          for (let c = 0; c < nC; c++) { const rr = 0.0128 * (0.9 + 0.2 * hash(c, l + 4 * j, br.sd)); off += rr * (c ? 1.9 : 1); const wob = 0.004 * Math.sin(c * 0.9 + l + j); _c.copy(tp).addScaledVector(dP, off); _c.x += wob; _c.z += wob * 0.6; off += 0; CELLS.add(_c, dP, rr, 0.1 + 0.05 * hash(c, j, l), 0.36, 0.56, 0.48, c + l, 4); } } } } }
  return { frame() { frame(); endFlags(); }, reset }; })();
// ---------- instruments: the readout (a screen panel, or a board beside you in the headset), the controls, labels and the card of a picked organism ----------
const HTMLP = document.createElement("div"); HTMLP.style.cssText = "position:fixed;left:14px;top:12px;width:440px;z-index:2;background:rgba(6,16,22,.72);border:1px solid rgba(143,240,255,.35);color:#d8f0f6;font:12.5px/1.45 ui-monospace,Menlo,monospace;padding:10px 14px;border-radius:8px;display:none;pointer-events:none"; document.body.appendChild(HTMLP);
const CARD = document.createElement("div"); CARD.style.cssText = "position:fixed;right:14px;top:12px;width:330px;z-index:2;background:rgba(6,16,22,.78);border:1px solid rgba(143,240,255,.5);color:#d8f0f6;font:13px/1.5 -apple-system,Helvetica,sans-serif;padding:10px 14px;border-radius:8px;display:none"; document.body.appendChild(CARD);
const BAR = document.createElement("div"); BAR.style.cssText = "position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:4;display:none;gap:6px;flex-wrap:wrap;justify-content:center;max-width:96vw"; document.body.appendChild(BAR);
const ACTIONS = [
  ["½×", () => setSpeed(CLOCK.k - 1)], ["2×", () => setSpeed(CLOCK.k + 1)], ["pause", () => { CLOCK.on = !CLOCK.on; }],
  ["talk 1 min · 30 cm", () => spray("talk", 0.3)], ["cough · 30 cm", () => spray("cough", 0.3)], ["sneeze · 30 cm", () => spray("sneeze", 0.3)], ["sneeze · 5 cm", () => spray("sneeze", 0.05)],
  ["room", () => { const ks = Object.keys(ROOMS); SET.room = ks[(ks.indexOf(SET.room) + 1) % ks.length]; logEv(`Room set to: ${ROOMS[SET.room].name}.`); }],
  ["light", () => { const ks = Object.keys(LIGHTS); SET.light = ks[(ks.indexOf(SET.light) + 1) % ks.length]; logEv(`Light set to: ${LIGHTS[SET.light].name}.`); }],
  ["make it 1% apple juice", () => addJuice()], ["new glass", () => newGlass((Math.random() * 4e9) >>> 0)], ["labels", () => { VIEW.labels = !VIEW.labels; }] ];
const actLabel = (a, i) => i === 2 ? (CLOCK.on ? "pause" : "run") : i === 7 ? `room: ${ROOMS[SET.room].name}` : i === 8 ? `light: ${SET.light}` : i === 9 && S.juice ? "1% apple juice (added)" : a[0];
ACTIONS.forEach((a, i) => { const bt = document.createElement("button"); bt.style.cssText = "padding:7px 11px;font:600 12.5px -apple-system,sans-serif;border:1px solid rgba(143,240,255,.55);border-radius:7px;background:rgba(6,22,30,.85);color:#c8f4ff;cursor:pointer"; bt.onclick = e => { e.stopPropagation(); a[1](); }; bt.dataset.i = i; BAR.appendChild(bt); });
function setSpeed(k) { CLOCK.k = clampN(k, CLOCK.K0, CLOCK.K1); say(`Speed ${speedWords()}`, 2); }
// counts of what is in the glass
function census() { const C = {}, add = (k, n, dead) => { const e = C[k] || (C[k] = { a: 0, d: 0 }); if (dead) e.d += n; else e.a += n; };
  for (const b of S.bodies) { if (b.arrivedAt > CLOCK.t) continue; for (const c of b.cells) { const nm = c.sp === "tap" ? (c.genus || "tap bacterium") : c.sp === "bac" ? `Bacillus${c.state === "spore" ? " (spores)" : ""}` : SP[c.sp].label.split(" (")[0]; add(nm, c.w, !c.alive); }
    if (b.type === "alga") add("Chlamydomonas", b.alga.n, false); if (b.type === "cyst") add("Acanthamoeba (cyst)", 1, false); if (b.type === "amoeba") add("Acanthamoeba", 1, false);
    if (b.type === "conidia") add(b.myc ? "Penicillium (mycelium)" : "Penicillium (spores)", b.myc ? 1 : b.n_c, false); if (b.type === "flake") add("skin flakes", 1, false); if (b.type === "grain") add("dust grains", 1, false); }
  return C; }
const perDay = () => { let r = 0; for (const k of ARR_KINDS) r += rateOf(k); return r * 24; };
function readout() { const C = census(), lines = [];
  lines.push(`<b style="color:#fff1c8;font:600 14px Georgia,serif">A glass of water · 10,000 times life size</b>`);
  lines.push(`<span style="color:#8ff0ff">${clockWords(CLOCK.t)}</span> · ${ageWords(CLOCK.t)} since filled`);
  lines.push(`speed ${speedWords()}${CLOCK.on ? "" : " · PAUSED"}${CLOCK.on && PERF.ema < 0.95 ? ` · <span style="color:#ffb080">computing limit: reaching ×${fmtInt(speedOf() * PERF.ema)}</span>` : ""}`);
  lines.push(`glass 244 µm tall · water ${(WATER_L * 1e9).toFixed(2)} nL · mouth ${(2 * MOUTH_R_UM).toFixed(0)} µm`);
  lines.push(`room: ${ROOMS[SET.room].name} · light: ${LIGHTS[SET.light].name} (${S.light ? "on" : "off"})`);
  lines.push(`expected arrivals from the air: ${perDay().toPrecision(2)} per day`);
  lines.push(`water: AOC ${POOL.aoc.toFixed(1)} µg C/L · sugar ${fmtInt(POOL.sugar)} µg C/L · N ${fmtInt(POOL.N)} µg/L · P ${POOL.P.toFixed(0)} µg/L`);
  const ks = Object.keys(C); lines.push(`<span style="color:#ffd8a0">in the glass:</span> ${ks.length ? ks.map(k => `${k} ${fmtInt(C[k].a)}${C[k].d ? ` (+${fmtInt(C[k].d)} dead)` : ""}`).join(" · ") : "no living thing"}`);
  if (S.nCells >= S.cap) lines.push(`<span style="color:#ffb080">drawing ${fmtInt(S.cap)} cells; each further division doubles a drawn cell's count</span>`);
  lines.push(`<span style="color:#ffd8a0">log:</span>`); for (const e of S.log.slice(0, renderer.xr.isPresenting ? 3 : 7)) lines.push(`<span style="color:#8ff0ff">${clockWords(e.t).replace("day ", "d")}</span> ${e.s}`);
  return lines; }
const PANEL = (() => { const c = document.createElement("canvas"); c.width = 1024; c.height = 1400; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.629), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false })); m.visible = false; scene.add(m); return { c, t, m, g: c.getContext("2d"), btns: [] }; })();
let uiT = 0;
function drawUI(dt) { if ((uiT -= dt) > 0) return; uiT = 0.25; const L = readout(); HTMLP.innerHTML = L.join("<br>"); [...BAR.children].forEach((bt, i) => bt.textContent = actLabel(ACTIONS[i], i)); drawCard();
  if (!renderer.xr.isPresenting) return; const CL = cardLines(); if (CL) { L.push(`<span style="color:#ffd8a0">picked:</span>`); for (const x of CL) L.push(x); } const g = PANEL.g, W = 1024, H = 1400; g.clearRect(0, 0, W, H); g.fillStyle = "rgba(6,16,22,0.86)"; g.beginPath(); g.roundRect(0, 0, W, H, 26); g.fill(); g.strokeStyle = "rgba(143,240,255,0.55)"; g.lineWidth = 3; g.stroke();
  let y = 56; g.font = "26px Menlo, monospace"; for (const l of L) { const plain = l.replace(/<[^>]+>/g, ""); g.fillStyle = l.includes("#8ff0ff") ? "#8ff0ff" : l.includes("#ffd8a0") ? "#ffd8a0" : "#d8f0f6"; if (l.includes("Georgia")) { g.font = "italic 600 34px Georgia"; g.fillStyle = "#fff1c8"; } y = wrapText(g, plain, 30, y, W - 60, 33); g.font = "26px Menlo, monospace"; if (y > 1000) break; }
  // the buttons, for the right controller's pointer
  PANEL.btns = []; let bx = 30, by = 1040; g.font = "600 24px -apple-system, Helvetica"; ACTIONS.forEach((a, i) => { const s = actLabel(a, i), w = g.measureText(s).width + 28; if (bx + w > W - 30) { bx = 30; by += 62; } g.fillStyle = "rgba(6,30,40,0.95)"; g.strokeStyle = "#8ff0ff"; g.lineWidth = 2; g.beginPath(); g.roundRect(bx, by, w, 50, 10); g.fill(); g.stroke(); g.fillStyle = "#c8f4ff"; g.fillText(s, bx + 14, by + 34); PANEL.btns.push({ x: bx, y: by, w, h: 50, i }); bx += w + 10; });
  g.fillStyle = "rgba(200,240,255,0.6)"; g.font = "22px -apple-system, Helvetica"; g.fillText("left stick ← →: half / double speed · A: pause · B: labels · trigger: press a button, or pick a cell", 30, H - 24, W - 60); PANEL.t.needsUpdate = true; }
// ---------- labels: the HUD names what is around, nearest first; a picked one gets its card ----------
const SEL = { b: null, c: null };
function bodyText(b) { const live = b.cells.filter(c => c.alive), nC = b.cells.reduce((s, c) => s + c.w, 0), c0 = live[0] || b.cells[0];
  if (b.type === "cells" && c0) { const sp = c0.sp, dead = !live.length ? ", dead" : ""; const n = nC === 1 ? "1 cell" : `${fmtInt(nC)} cells`, where = b.state === "attached" ? (b.n.y > 0.9 ? "on the bottom" : "on the glass") : b.motile ? "swimming" : "drifting";
    if (sp === "tap") return `${nC > 1 && b.state === "attached" ? "microcolony" : "bacterium"} (${c0.genus || "Sphingomonas"}), ${where} · ${n}${dead}`;
    if (sp === "strep") return `chain (Streptococcus), ${where} · ${n}${dead}`; if (sp === "oral") return `mouth bacterium (Veillonella), ${where}${dead}`;
    if (sp === "yeast") return `pink yeast (Rhodotorula), ${where} · ${n}${dead}`; return `${SP[sp].label} · ${n}`; }
  if (b.type === "grain") { const nb = b.cells.length; return `mineral dust grain: ${b.size.toFixed(0)} µm${nb ? ` · ${nb} Bacillus ${b.cells.every(c => c.state === "spore") ? "spores" : "cells"}` : ""}`; }
  if (b.type === "flake") { const n = b.cells.filter(c => c.alive).length; return `skin flake: ${b.size.toFixed(0)} µm${b.cells.length ? ` · ${n} Staphylococcus alive` : ""}${b.state === "float" ? " · floating" : ""}`; }
  if (b.type === "conidia") return b.myc ? `mould (Penicillium), ${(b.myc.len / UM / 1000).toFixed(2)} mm of threads` : `spores (Penicillium), ${b.n_c} floating`;
  if (b.type === "alga") return `green alga (Chlamydomonas), ${b.alga.n > 1 ? `${b.alga.n} daughters inside its wall` : b.alga.flag ? "swimming" : "settled"}`;
  if (b.type === "wall") return "empty cell wall: Chlamydomonas";
  if (b.type === "cyst") return `cyst (Acanthamoeba), 15 µm · ${b.am.phase === "excyst" ? "hatching" : b.am.phase === "encyst" ? "forming" : "dormant"}`;
  if (b.type === "amoeba") return `amoeba (Acanthamoeba), 25 µm · ate ${fmtInt(b.am.eaten)}`;
  if (b.type === "drop") return `saliva droplet: ${b.size.toFixed(0)} µm`; return b.type; }
const _wp = V3(), _vp = V3();
function anchorOf(b, out) { if (DRAW_POS(b, out) === null) return null; if (b.cells.length && b.type === "cells") { const c = b.cells.find(c => c.alive) || b.cells[0]; out.addScaledVector(b.u, c.o.x).addScaledVector(b.v, c.o.y).addScaledVector(b.n, c.o.z); } if (b.type === "amoeba") out.y = GBOT + 0.06; return GLW.localToWorld(out); }
const DRAW_POS = (b, out) => { out.copy(b.p); if (b.arrivedAt > CLOCK.t) return null; return out; };
function updateLabels() { if (!VIEW.labels) { LBL.hide(); return; } const cam = camera.getWorldPosition(V3()), fwd = V3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())), cand = [];
  for (const b of S.bodies) { if (b.arrivedAt > CLOCK.t || b.dead) continue; const at = anchorOf(b, V3()); if (!at) continue; const d = at.distanceTo(cam), dir = at.clone().sub(cam).normalize(); if (dir.dot(fwd) < 0.55) continue; const pri = b === SEL.b ? -100 : b.type === "amoeba" || b.type === "alga" || b.type === "cyst" ? 0 : b.type === "conidia" ? 0.3 : 0.6; cand.push({ b, at, s: d + pri }); }
  cand.sort((p, q) => p.s - q.s); const items = []; const up = V3(0, 1, 0);
  for (const c of cand.slice(0, 6)) { const out = c.at.clone().sub(GLW.getWorldPosition(V3())).setY(0); if (out.lengthSq() < 1e-6) out.set(1, 0, 0); out.normalize(); const k = items.length; const dC = Math.max(0.15, c.at.distanceTo(cam)), pos = c.at.clone().addScaledVector(out, dC * (0.05 + 0.02 * (k % 3))).addScaledVector(up, dC * (0.04 + 0.035 * k)); items.push({ text: bodyText(c.b), at: c.at, pos }); }
  LBL.show(items); }
// picking: the body nearest a ray (from the mouse, or the right controller)
function pickRay(o, d) { let best = null, bd = 1e9; for (const b of S.bodies) { if (b.arrivedAt > CLOCK.t) continue; const at = anchorOf(b, V3()); if (!at) continue; const v = at.clone().sub(o), t = v.dot(d); if (t < 0.05) continue; const miss = v.addScaledVector(d, -t).length(), tol = 0.03 + t * 0.025 + (b.rEq || 1) * UM; if (miss < tol && t < bd) { bd = t; best = b; } } SEL.b = best; SEL.c = best && best.cells.length ? (best.cells.find(c => c.alive) || best.cells[0]) : null; drawCard(); return best; }
function cardLines() { const b = SEL.b; if (!b || !S.bodies.includes(b)) { SEL.b = null; return null; } const L = [bodyText(b)]; L.push(`arrived ${b.arrivedAt !== undefined ? ageWords(Math.max(0, CLOCK.t - b.arrivedAt)) + " ago" : "with the tap water"}`);
  const c = SEL.c; if (c && b.cells.includes(c)) { const sp = SP[c.sp]; L.push(`cell: ${c.sp === "tap" ? c.genus : sp.label} · ${c.alive ? c.state === "veg" ? "growing" : c.state : "dead"}`); L.push(`size: ${sp.kind === "rod" ? `${(2 * sp.r).toFixed(1)} × ${(sp.L * (0.7 + 0.7 * clampN(c.m - 1, 0, 1))).toFixed(1)} µm` : `${(2 * sp.r).toFixed(1)} µm`} · age ${ageWords(CLOCK.t - c.born)} · generation ${c.gen}`);
    L.push(c.mu > 1e-6 ? `growing at ${c.mu.toFixed(3)}/h: doubling time ${(Math.LN2 / c.mu).toFixed(1)} h now (at most ${(Math.LN2 / sp.mu).toFixed(1)} h)` : `not growing: ${sp.food === "none" ? "it cannot live on what is in this water" : sp.food === "sugar" ? "it needs sugar, and there is none" : c.state === "spore" ? "a dormant spore" : "no food left"}`);
    L.push(`dies at about ${(sp.death * 100).toFixed(1)}% per hour${c.w > 1 ? ` · stands for ${fmtInt(c.w)} cells` : ""}`); }
  if (b.type === "alga") L.push(`grown ${b.alga.m.toFixed(2)}× · nutrients for ${algaNewCells("N")} more cells (N), ${algaNewCells("P")} (P) · stored: ${b.alga.store}`);
  if (b.type === "amoeba" || b.type === "cyst") L.push(`bacteria eaten ${fmtInt(b.am.eaten)} of about 2,000 needed to divide · last meal ${ageWords(CLOCK.t - b.am.lastMeal)} ago`);
  if (b.type === "conidia" && b.myc) L.push(`${b.myc.tips.length} growing tips · ${b.myc.brushes.length} spore stalks`);
  return L; }
function drawCard() { const L = cardLines(); if (!L) { CARD.style.display = "none"; return; } CARD.style.display = renderer.xr.isPresenting ? "none" : "block"; CARD.innerHTML = `<div style="color:#fff1c8;font:italic 600 17px Georgia,serif;margin-bottom:4px">${L[0]}</div>` + L.slice(1).map(s => `<div>${s}</div>`).join("") + `<div style="color:rgba(200,240,255,.55);font-size:11px;margin-top:6px">click elsewhere to close</div>`; }
// ---------- mixed reality: the glass stands on your floor about 1.8 m in front of you; the instrument board to your left ----------
const MRS = { on: false, placed: false };
function placeInRoom() { const head = camera.getWorldPosition(V3()), f = V3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize(); GLW.position.set(head.x + f.x * 1.8, 0, head.z + f.z * 1.8); GLW.rotation.set(0, Math.atan2(f.x, f.z), 0); MRS.placed = true; placePanel(); }
function placePanel() { const head = camera.getWorldPosition(V3()), f = V3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize(), side = V3(f.z, 0, -f.x); PANEL.m.position.copy(head).addScaledVector(f, 0.8).addScaledVector(side, 0.62).setY(Math.max(1.0, head.y - 0.2)); PANEL.m.lookAt(head.x, PANEL.m.position.y, head.z); }
// ---------- controls ----------
let started = false, orbit = { yaw: 0.5, pitch: 0.12, dist: 5.2, ty: 1.5 }, drag = null; const keys = {}, prevB = {};
function begin() { if (started) return; started = true; document.getElementById("intro")?.classList.add("gone"); HTMLP.style.display = "block"; BAR.style.display = "flex"; newGlass((Math.random() * 4e9) >>> 0); say("Space pauses · [ ] or − + halve / double the speed · L labels · click a cell for its card · drag to walk round, wheel to zoom", 9); }
document.getElementById("intro")?.addEventListener("click", begin);
renderer.domElement.addEventListener("pointerdown", e => { begin(); drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; });
addEventListener("pointermove", e => { if (!drag) return; orbit.yaw -= (e.clientX - drag.x) * 0.005; orbit.pitch = clampN(orbit.pitch + (e.clientY - drag.y) * 0.005, -0.3, 1.45); drag.x = e.clientX; drag.y = e.clientY; });
addEventListener("pointerup", e => { if (drag && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 4 && e.target === renderer.domElement) { const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1), camera); pickRay(rc.ray.origin, rc.ray.direction); } drag = null; });
addEventListener("wheel", e => { orbit.dist = clampN(orbit.dist * (1 + Math.sign(e.deltaY) * 0.08), 0.12, 30); });
addEventListener("keydown", e => { keys[e.code] = true; if (!started) return; if (e.code === "Space") { CLOCK.on = !CLOCK.on; e.preventDefault(); } if (e.code === "KeyL" || e.code === "KeyB") VIEW.labels = !VIEW.labels;
  if (e.code === "BracketRight" || e.code === "Equal" || e.code === "NumpadAdd") setSpeed(CLOCK.k + 1); if (e.code === "BracketLeft" || e.code === "Minus" || e.code === "NumpadSubtract") setSpeed(CLOCK.k - 1);
  if (e.code === "PageUp") orbit.ty = Math.min(3, orbit.ty + 0.2); if (e.code === "PageDown") orbit.ty = Math.max(0.1, orbit.ty - 0.2); });
addEventListener("keyup", e => keys[e.code] = false);
const CTRL = [0, 1].map(i => { const c = renderer.xr.getController(i); rig.add(c); rig.add(renderer.xr.getControllerGrip(i)); c.addEventListener("connected", e => { c.userData.hand = e.data.handedness; }); const ray = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(), V3(0, 0, -1.5)]), new THREE.LineBasicMaterial({ color: 0x8ff0ff, transparent: true, opacity: 0.6 })); c.add(ray); c.userData.ray = ray;
  c.addEventListener("selectstart", () => { if (c.userData.hand !== "right") return; const o = c.getWorldPosition(V3()), d = V3(0, 0, -1).applyQuaternion(c.getWorldQuaternion(new THREE.Quaternion())); if (panelHit(o, d)) return; pickRay(o, d); }); return c; });
// the right controller's pointer on the instrument board's buttons
function panelHit(o, d) { const rc = new THREE.Raycaster(o, d), hit = rc.intersectObject(PANEL.m)[0]; if (!hit || !hit.uv) return false; const x = hit.uv.x * 1024, y = (1 - hit.uv.y) * 1400; for (const B of PANEL.btns) if (x >= B.x && x <= B.x + B.w && y >= B.y && y <= B.y + B.h) { ACTIONS[B.i][1](); uiT = 0; return true; } return true; }
async function enterXR(mode) { const s = await navigator.xr.requestSession(mode, { optionalFeatures: ["local-floor"] }); renderer.xr.setReferenceSpaceType("local-floor"); await renderer.xr.setSession(s); begin(); camera.position.set(0, 0, 0); MRS.on = mode === "immersive-ar"; MRS.placed = false; LAB.visible = !MRS.on; scene.background = MRS.on ? null : BG; PANEL.m.visible = true; CARD.style.display = "none";
  s.addEventListener("end", () => { MRS.on = false; LAB.visible = true; scene.background = BG; PANEL.m.visible = false; camera.position.set(0, 1.6, 6); GLW.position.set(0, 0, 0); GLW.rotation.set(0, 0, 0); }); }
const VRB = document.getElementById("vr"), ARB = document.createElement("button"); ARB.style.cssText = "display:none;position:fixed;right:18px;bottom:70px;z-index:6;padding:12px 20px;font:600 15px -apple-system,sans-serif;border:0;border-radius:10px;background:#2a5a8a;color:#fff;cursor:pointer"; document.body.appendChild(ARB);
if (navigator.xr) { navigator.xr.isSessionSupported("immersive-ar").then(ok => { if (ok) { ARB.textContent = "Mixed reality: on your floor"; ARB.style.display = "block"; ARB.onclick = () => enterXR("immersive-ar"); } }).catch(() => {}); navigator.xr.isSessionSupported("immersive-vr").then(ok => { if (ok && VRB) { VRB.textContent = "Enter VR"; VRB.style.display = "block"; VRB.onclick = () => enterXR("immersive-vr"); } }).catch(() => {}); }
// the virtual lights follow the room's lights (dimmer at night); in mixed reality your own room's light is what it is
function roomLights() { const k = S.light ? 1 : 0.35; HEMI.intensity = 1.4 * k + 0.25; SUN.intensity = 2.2 * k; FILL.intensity = 0.8 * (0.5 + 0.5 * k); }
// ---------- each frame ----------
const clock = new THREE.Clock(); let frame = 0, simMs = 0;
renderer.setAnimationLoop(() => { const dt = Math.min(clock.getDelta(), 0.1); frame++; const vr = renderer.xr.isPresenting;
  if (vr) { if (!MRS.placed && camera.getWorldPosition(V3()).y > 0.5) placeInRoom();
    for (const src of renderer.xr.getSession()?.inputSources || []) { const gp = src.gamepad; if (!gp) continue; const a = gp.axes, ax = a.length >= 4 ? a[2] : a[0];
      if (src.handedness === "right") { const bA = gp.buttons[4]?.pressed, bB = gp.buttons[5]?.pressed; if (bA && !prevB.a) CLOCK.on = !CLOCK.on; if (bB && !prevB.b) VIEW.labels = !VIEW.labels; prevB.a = bA; prevB.b = bB; }
      else { if (Math.abs(ax) > 0.6 && !prevB.sp) { setSpeed(CLOCK.k + Math.sign(ax)); prevB.sp = true; } else if (Math.abs(ax) < 0.3) prevB.sp = false; } } }
  else { const tgt = window.FOCUS ? GLW.localToWorld(window.FOCUS.clone()) : GLW.position.clone().add(V3(0, orbit.ty, 0)); camera.position.set(tgt.x + Math.sin(orbit.yaw) * Math.cos(orbit.pitch) * orbit.dist, tgt.y + Math.sin(orbit.pitch) * orbit.dist, tgt.z + Math.cos(orbit.yaw) * Math.cos(orbit.pitch) * orbit.dist); camera.lookAt(tgt); }
  if (started && CLOCK.on) { const t0 = performance.now(); advance(dt * speedOf() / 3600); simMs = performance.now() - t0; }
  roomLights(); DRAW.frame(); updateLabels(); drawUI(dt);
  if (msgT > 0) { msgT -= dt; if (msgT <= 0) MSG.style.display = "none"; }
  renderer.render(scene, camera); });
