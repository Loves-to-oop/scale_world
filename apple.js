// apple.js -- a crumb of apple at 10,000 times life size, in mixed reality on your floor: a piece 320 by 240 by 220 µm from the edge of a slice of a red
// apple (3.2 m long here), lying on your floor, simulated. You see its cells: the waxy skin, the small red cells under it, the big thin-walled cells of
// the flesh, cut open where the knife went through. Nothing is scripted: cut cells leak their juice and brown, the crumb loses water to the room's air and
// shrivels (at ordinary humidity in minutes), and microbes already on it or arriving grow only as fast as water activity, sugar, acidity and temperature
// allow, at measured rates. The clock runs continuously; speed it up or slow it down by factors of two. Built into apple.html by build.py.
const IS_HEADSET = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); renderer.setClearColor(0x000000, 0); renderer.setPixelRatio(Math.min(devicePixelRatio, IS_HEADSET ? 1 : 2)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.xr.enabled = true; document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.004, 400), rig = new THREE.Group(); rig.add(camera); scene.add(rig); camera.position.set(0, 1.6, 6);
addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clampN = THREE.MathUtils.clamp, lerpN = THREE.MathUtils.lerp, sstep = (x, a, b) => { const t = clampN((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function hash(i, j, k = 0) { let h = (Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263) + Math.imul((k | 0) + 7919, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1103515245); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
// 1 µm is 1 cm here (10,000 times)
const UM = 0.01;
const HEMI = new THREE.HemisphereLight(0xf4f8ff, 0x404650, 1.4); scene.add(HEMI); const SUN = new THREE.DirectionalLight(0xffffff, 2.2); SUN.position.set(3, 8, 4); scene.add(SUN); const FILL = new THREE.DirectionalLight(0xc8d8ff, 0.8); FILL.position.set(-4, 3, -3); scene.add(FILL);
// reflections: a dim room of soft light panels, prefiltered once, for the glossy plate, the juice and the wax
const ENV = (() => { const pm = new THREE.PMREMGenerator(renderer), sc = new THREE.Scene(); sc.background = new THREE.Color(0x30343a);
  const box = new THREE.Mesh(new THREE.BoxGeometry(20, 8, 20), new THREE.MeshBasicMaterial({ color: 0x4a4f56, side: THREE.BackSide })); box.position.y = 3; sc.add(box);
  for (const [x, y, z, w, h, c] of [[0, 6.9, 0, 6, 3, 0xfff4e6], [-9.9, 3, 2, 4, 3, 0xdfe8f4], [6, 3, -9.9, 5, 2.5, 0xeef2f8], [9.9, 2.5, -3, 3, 2, 0xffe8d0]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 2, 0); sc.add(m); }
  const t = pm.fromScene(sc, 0.03).texture; pm.dispose(); return t; })();
scene.environment = ENV;
// ---------- the frame: the crumb's coordinates on the floor, the clock, messages ----------
// The crumb's coordinates (metres here): the floor at y = 0, the crumb at the origin, its skin facing +x.
const GLW = new THREE.Group(); scene.add(GLW);
// the clock: simulated hours since the apple was cut (at 09:00). It runs continuously at a speed of 2^k times real time, k from -1 (half speed) to 20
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
// ---------- the floor ----------
// The crumb lies on the floor: in mixed reality your own floor (seen as it is), on a screen or in VR a dim lab floor.
LAB.visible = true;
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
// ---------- the crumb: its cells ----------
// A piece 320 µm long, 240 µm wide and 220 µm high from the edge of a slice of a ripe red apple (3.2 m by 2.4 m by 2.2 m here), lying on one of its cut
// faces with its skin facing +x. Apple fruit tissue, from outside in (Esau 1977; Konarska 2013, Acta Sci. Pol. Hortorum Cultus 12, on apple skin anatomy;
// Harker & Hallett 1992, HortScience 27, and Khan & Vincent 1993 on flesh cells):
//  - the cuticle: a layer of cutin and wax about 14 µm thick (apple cuticles are about 10-30 µm), with epicuticular wax standing on it as platelets
//    about 0.5-1.5 µm across;
//  - the epidermis: one layer of small, flat-topped cells about 25-30 µm across and 18 µm deep, with a thick outer wall under the cuticle;
//  - the hypodermis: about four layers of collenchyma, cells flattened along the surface, 30-45 µm across and about 20 µm deep, their walls thickened,
//    most of all at the corners; in a red apple these outer layers hold the red anthocyanins (mostly cyanidin 3-galactoside) in their vacuoles;
//  - the flesh (cortex parenchyma): big thin-walled cells, 150-250 µm across in a ripe apple, rounded, with air spaces between them (apple flesh is
//    about 20-25% air by volume, Harker & Hallett 1992); walls 1-2 µm thick of cellulose, hemicellulose and pectin.
// Each cell is a polyhedron of a weighted (power) Voronoi partition of its neighbours, with its edges and corners rounded (the rounding opens the air
// spaces); its wall is a shell, a thin layer of cytoplasm lines the wall, and the rest, 90% or more of a flesh cell, is the vacuole. Where the knife
// went through, cells are cut open.
// Tissue coordinates (µm): d is depth from the cuticle's outer surface into the fruit, b and c are across it. Plate coordinates (m): x = (160 - d) µm,
// y = (c + 110) µm, z = b µm.
const TIS = (() => {
  const D = 320, C0 = 110, CUTT = 14, GAP = 0.25;
  const toW = (d, b, c, out = V3()) => out.set((D / 2 - d) * UM, (c + C0) * UM, b * UM);
  const fromW = (p) => [D / 2 - p.x / UM, p.z / UM, p.y / UM - C0];
  const nz = a => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  // the knife's faces (n·p <= k in tissue space) and the skin (d >= 0)
  const CUTS = [{ n: [0, 0, -1], k: 110, name: "bottom" }, { n: nz([0.04, 0.06, 1]), k: 110, name: "top" }, { n: nz([0.07, 1, 0.04]), k: 118, name: "side" }, { n: nz([-0.05, -1, 0.03]), k: 122, name: "side" }, { n: nz([1, 0.06, -0.05]), k: 320, name: "end" }];
  const inCrumb = (p, m = 0) => { if (p[0] < -m) return false; for (const C of CUTS) if (dot(C.n, p) > C.k + m) return false; return true; };
  // ---- the sites ----
  const S = [], jit = (i, j, k, s) => (hash(i, j, k) - 0.5) * s;
  // epidermis: a hex-ish layer of small cells
  for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) { const sp = 27, b = (i + (j & 1) * 0.5) * sp + jit(i, j, 61, 9), c = j * sp * 0.866 + jit(i, j, 62, 9); if (Math.abs(b) > 165 || Math.abs(c) > 150) continue; S.push({ p: [CUTT + 9 + jit(i, j, 63, 2), b, c], r: 13 * (0.92 + 0.16 * hash(i, j, 64)), kind: 0 }); }
  // hypodermis: four layers of flattened collenchyma; then two layers of cells grading into the flesh
  [[44, 31, 15], [64, 35, 16.5], [86, 40, 18], [109, 45, 20], [140, 66, 30], [178, 98, 48]].forEach(([d0, sp, r0], L) => { const n = Math.ceil(190 / sp) + 1; for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const b = (i + (j & 1) * 0.5) * sp + jit(i, j, 70 + L, sp * 0.3), c = j * sp * 0.866 + jit(i, j, 80 + L, sp * 0.3); if (Math.abs(b) > 200 || Math.abs(c) > 185) continue; S.push({ p: [d0 + jit(i, j, 90 + L, 4 + L * 2), b, c], r: r0 * (0.9 + 0.2 * hash(i, j, 100 + L)), kind: L < 4 ? 1 : 2, layer: L }); } });
  // flesh: a jittered body-centred lattice of big cells, one centred in the crumb so that at least one flesh cell is whole
  { const a = 182, ry = 0.5, rx = 0.3, cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx);
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) for (let k = -3; k <= 3; k++) for (const h of [0, 0.5]) { let x = (i + h) * a, y = (j + h) * a, z = (k + h) * a; let t = x * cy + z * sy; z = -x * sy + z * cy; x = t; t = y * cx - z * sx; z = y * sx + z * cx; y = t;
      const centre = i === 0 && j === 0 && k === 0 && h === 0, d = 215 + x + (centre ? 0 : jit(i * 7 + j, k, 110 + h * 2, 26)), b = y + (centre ? 0 : jit(i, j * 5 + k, 111 + h * 2, 26)), c = 5 + z + (centre ? 0 : jit(i + k * 3, j, 112 + h * 2, 26));
      if (d < 205 || d > 700 || Math.abs(b) > 450 || Math.abs(c) > 450) continue; S.push({ p: [d, b, c], r: centre ? 84 : 80 + 18 * hash(i * 13 + j, k * 3 + h * 2, 113), kind: 3 }); } }
  // ---- power cells: a convex polyhedron per site, clipped from a box by its neighbours' bisector planes ----
  function clip(faces, n, k, pl) { const out = [], cap = []; for (const F of faces) { const pts = F.pts, q = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], da = dot(n, a) - k, db = dot(n, b) - k; if (da <= 0) q.push(a); if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const t = da / (da - db), p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; q.push(p); cap.push(p); } } if (q.length >= 3) out.push({ pts: q, pl: F.pl }); }
    if (cap.length >= 3) { const cc = [0, 0, 0]; for (const p of cap) { cc[0] += p[0] / cap.length; cc[1] += p[1] / cap.length; cc[2] += p[2] / cap.length; } const u = nz(Math.abs(n[0]) < 0.9 ? [0, -n[2], n[1]] : [-n[1], n[0], 0]), v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
      const uniq = []; for (const p of cap) if (!uniq.some(q => Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) + Math.abs(q[2] - p[2]) < 1e-6)) uniq.push(p); uniq.sort((p, q) => Math.atan2(dot(v, [p[0] - cc[0], p[1] - cc[1], p[2] - cc[2]]), dot(u, [p[0] - cc[0], p[1] - cc[1], p[2] - cc[2]])) - Math.atan2(dot(v, [q[0] - cc[0], q[1] - cc[1], q[2] - cc[2]]), dot(u, [q[0] - cc[0], q[1] - cc[1], q[2] - cc[2]])));
      if (uniq.length >= 3) out.push({ pts: uniq, pl }); } return out; }
  function boxFaces(c, R) { const [x, y, z] = c, X0 = x - R, X1 = x + R, Y0 = y - R, Y1 = y + R, Z0 = z - R, Z1 = z + R, P = (a, b, e) => [a, b, e], B = (n, k) => ({ n, k, j: -10 });
    return [{ pts: [P(X0, Y0, Z0), P(X0, Y0, Z1), P(X0, Y1, Z1), P(X0, Y1, Z0)], pl: B([-1, 0, 0], -X0) }, { pts: [P(X1, Y0, Z0), P(X1, Y1, Z0), P(X1, Y1, Z1), P(X1, Y0, Z1)], pl: B([1, 0, 0], X1) }, { pts: [P(X0, Y0, Z0), P(X1, Y0, Z0), P(X1, Y0, Z1), P(X0, Y0, Z1)], pl: B([0, -1, 0], -Y0) },
      { pts: [P(X0, Y1, Z0), P(X0, Y1, Z1), P(X1, Y1, Z1), P(X1, Y1, Z0)], pl: B([0, 1, 0], Y1) }, { pts: [P(X0, Y0, Z0), P(X0, Y1, Z0), P(X1, Y1, Z0), P(X1, Y0, Z0)], pl: B([0, 0, -1], -Z0) }, { pts: [P(X0, Y0, Z1), P(X1, Y0, Z1), P(X1, Y1, Z1), P(X0, Y1, Z1)], pl: B([0, 0, 1], Z1) }]; }
  const polyArea = pts => { let ax = 0, ay = 0, az = 0; for (let i = 1; i < pts.length - 1; i++) { const a = pts[0], b = pts[i], c = pts[i + 1], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; ax += u[1] * v[2] - u[2] * v[1]; ay += u[2] * v[0] - u[0] * v[2]; az += u[0] * v[1] - u[1] * v[0]; } return Math.hypot(ax, ay, az) / 2; };
  const polyVol = (faces, c) => { let V = 0; for (const F of faces) { const p = F.pts; for (let i = 1; i < p.length - 1; i++) { const a = [p[0][0] - c[0], p[0][1] - c[1], p[0][2] - c[2]], b = [p[i][0] - c[0], p[i][1] - c[1], p[i][2] - c[2]], e = [p[i + 1][0] - c[0], p[i + 1][1] - c[1], p[i + 1][2] - c[2]]; V += Math.abs(a[0] * (b[1] * e[2] - b[2] * e[1]) - a[1] * (b[0] * e[2] - b[2] * e[0]) + a[2] * (b[0] * e[1] - b[1] * e[0])) / 6; } } return V; };
  const CELLS = [];
  for (let i = 0; i < S.length; i++) { const si = S[i], p = si.p; if (!inCrumb(p, si.r * 2.2 + 20)) continue;
    const cand = []; for (let j = 0; j < S.length; j++) { if (j === i) continue; const q = S[j].p, dd = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); if (dd < (si.r + S[j].r) * 2.3 + 30) { const n = [(q[0] - p[0]) / dd, (q[1] - p[1]) / dd, (q[2] - p[2]) / dd], k = dot(n, p) + (dd * dd + si.r * si.r - S[j].r * S[j].r) / (2 * dd) - GAP / 2; cand.push({ n, k, j, s: k - dot(n, p) }); } }
    if (si.kind === 0 || si.kind === 1) cand.push({ n: [-1, 0, 0], k: -CUTT, j: -1, s: p[0] - CUTT });
    cand.sort((a, b) => a.s - b.s); let faces = boxFaces(p, si.r * 4 + 40); for (const P of cand) { faces = clip(faces, P.n, P.k, P); if (faces.length < 4) break; } if (faces.length < 4) continue;
    const vs = []; for (const F of faces) for (const q of F.pts) vs.push(q); const cc = [0, 0, 0]; for (const q of vs) { cc[0] += q[0] / vs.length; cc[1] += q[1] / vs.length; cc[2] += q[2] / vs.length; }
    // only cells that the crumb actually holds part of
    let inside = 0; for (const q of vs) if (inCrumb(q)) inside++; if (!inside && !inCrumb(cc)) continue; const cut = inside < vs.length;
    const planes = []; for (const F of faces) if (F.pl && F.pl.n && !planes.includes(F.pl)) planes.push(F.pl);
    let cutFaces = faces; for (const C of CUTS) cutFaces = clip(cutFaces, C.n, C.k, { j: -20 }); const vIn = cutFaces.length >= 4 ? polyVol(cutFaces, cc) : 0;
    const nb = []; for (const F of faces) if (F.pl.j >= 0) nb.push({ j: F.pl.j, A: polyArea(F.pts) }); const skinA = faces.filter(F => F.pl.j === -1).reduce((s, F) => s + polyArea(F.pts), 0);
    const cutA = []; for (const C of CUTS) { const tag = { j: -31 }, capF = clip(faces, C.n, C.k, tag).find(F => F.pl === tag); let area = 0; if (capF) { let fl = [capF]; for (const O of CUTS) if (O !== C) fl = clip(fl, O.n, O.k + 0.01, { j: -32 }).filter(F => F.pl === tag); fl = clip(fl, [-1, 0, 0], 0, { j: -33 }).filter(F => F.pl === tag); area = fl.length ? polyArea(fl[0].pts) : 0; } cutA.push(area); }
    CELLS.push({ site: i, kind: si.kind, layer: si.layer, r: si.r, c: cc, planes, faces, vol: polyVol(faces, cc), vIn, cut, nb, skinA, cutA, ext: Math.cbrt(polyVol(faces, cc)) }); }
  // neighbours by index into CELLS
  const bySite = new Map(); CELLS.forEach((C, i) => bySite.set(C.site, i)); for (const C of CELLS) C.nb = C.nb.map(x => ({ i: bySite.get(x.j), A: x.A })).filter(x => x.i !== undefined);
  // ---- the rounded surfaces ----
  // f(p) = k log sum exp((n·p - k_i + w_i)/k): a smooth maximum of the cell's planes (rounding its edges and corners by about k), each plane moved in by w_i
  const roundK = C => C.kind === 3 ? 0.13 * C.ext : C.kind === 2 ? 0.1 * C.ext : C.kind === 1 ? 0.07 * C.ext : 0.06 * C.ext;
  function F(C, p, wFn) { const kk = C.rk; let m = -1e9; const v = []; for (const P of C.planes) { const x = (dot(P.n, p) - P.k + wFn(P)) / kk; v.push(x); if (x > m) m = x; } let s = 0; for (const x of v) s += Math.exp(x - m); return kk * (m + Math.log(s)); }
  function gradF(C, p, wFn) { const kk = C.rk; let m = -1e9; const v = []; for (const P of C.planes) { const x = (dot(P.n, p) - P.k + wFn(P)) / kk; v.push(x); if (x > m) m = x; } let s = 0, g = [0, 0, 0]; C.planes.forEach((P, i) => { const e = Math.exp(v[i] - m); s += e; g[0] += e * P.n[0]; g[1] += e * P.n[1]; g[2] += e * P.n[2]; }); return nz(g); }
  function rayT(C, u, wFn, tmax) { let lo = 0, hi = tmax; const p = [0, 0, 0]; for (let it = 0; it < 22; it++) { const t = (lo + hi) / 2; p[0] = C.c[0] + u[0] * t; p[1] = C.c[1] + u[1] * t; p[2] = C.c[2] + u[2] * t; if (F(C, p, wFn) < 0) lo = t; else hi = t; } return (lo + hi) / 2; }
  // wall thickness per plane: flesh 1.5 µm; collenchyma 2.5 µm; epidermis 2 µm, its outer wall under the cuticle 5 µm
  const wallOf = C => P => C.kind === 0 ? (P.j === -1 ? 5 : 2) : C.kind === 1 ? 2.6 : C.kind === 2 ? 2 : 1.5;
  const cytoOf = C => C.kind === 3 ? 1.6 : 1.2;
  // an indexed icosphere of directions
  function ico(level) { const t = (1 + Math.sqrt(5)) / 2; let V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(nz);
    let Fc = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    for (let l = 0; l < level; l++) { const mid = new Map(), m = (a, b) => { const key = a < b ? a * 1e6 + b : b * 1e6 + a; if (mid.has(key)) return mid.get(key); const p = nz([(V[a][0] + V[b][0]) / 2, (V[a][1] + V[b][1]) / 2, (V[a][2] + V[b][2]) / 2]); V.push(p); mid.set(key, V.length - 1); return V.length - 1; };
      const N = []; for (const [a, b, c] of Fc) { const ab = m(a, b), bc = m(b, c), ca = m(c, a); N.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); } Fc = N; } return { V, F: Fc }; }
  const ICO = [ico(1), ico(2), ico(3), ico(4)];
  CELLS.forEach(C => { C.rk = roundK(C); C.tmax = 0; for (const F of C.faces) for (const q of F.pts) C.tmax = Math.max(C.tmax, Math.hypot(q[0] - C.c[0], q[1] - C.c[1], q[2] - C.c[2])); C.tmax *= 1.05; });
  // the cells' look: flesh walls nearly clear; collenchyma walls pearly; epidermal walls a little yellow (cutin); red sap in the outer layers' vacuoles
  // (strongest in the epidermis and first hypodermal layers, fading inward)
  const antho = C => C.kind === 0 ? 0.95 : C.kind === 1 ? [0.9, 0.75, 0.45, 0.2][C.layer] : 0;
  // a cell is cut if its rounded surface reaches outside the crumb (its polyhedron's corners may poke out while the cell itself is whole)
  CELLS.forEach(C => { if (!C.cut) return; let out = false; for (const u of ICO[2].V) { const t = rayT(C, u, () => 0, C.tmax), q = [C.c[0] + u[0] * t, C.c[1] + u[1] * t, C.c[2] + u[2] * t]; if (!inCrumb(q, -0.5)) { out = true; break; } } C.cut = out; if (!out) { C.vIn = C.vol; C.cutA = CUTS.map(() => 0); } });
  // the crumb itself as a polyhedron: its knife faces and its skin face, for placing things on its surfaces
  let crumbF = boxFaces([D / 2, 0, 0], 400); crumbF = clip(crumbF, [-1, 0, 0], 0, { j: -1, name: "skin", n: [-1, 0, 0], k: 0 }); CUTS.forEach((C, ci) => { C.j = -100 - ci; crumbF = clip(crumbF, C.n, C.k, C); });
  const FACES = crumbF.filter(F => F.pl && F.pl.n).map(F => ({ pl: F.pl, pts: F.pts, area: polyArea(F.pts), name: F.pl.name || "skin" }));
  // a random point on a face (uniform by area over its fan of triangles)
  function pointOnFace(Fc, r1, r2, r3) { const P = Fc.pts, tri = []; let tot = 0; for (let i = 1; i < P.length - 1; i++) { const a = polyArea([P[0], P[i], P[i + 1]]); tri.push(a); tot += a; } let x = r1 * tot, k = 0; while (k < tri.length - 1 && x > tri[k]) { x -= tri[k]; k++; } let u = r2, v = r3; if (u + v > 1) { u = 1 - u; v = 1 - v; } const A = P[0], B = P[k + 1], E = P[k + 2]; return [A[0] + (B[0] - A[0]) * u + (E[0] - A[0]) * v, A[1] + (B[1] - A[1]) * u + (E[1] - A[1]) * v, A[2] + (B[2] - A[2]) * u + (E[2] - A[2]) * v]; }
  // the cell a point belongs to (the nearest by power distance)
  function cellAt(p) { let best = -1, bd = 1e18; CELLS.forEach((C, i) => { const s = S[C.site], d = (p[0] - s.p[0]) ** 2 + (p[1] - s.p[1]) ** 2 + (p[2] - s.p[2]) ** 2 - s.r * s.r; if (d < bd) { bd = d; best = i; } }); return best; }
  return { D, C0, CUTT, CUTS, toW, fromW, inCrumb, CELLS, F, gradF, rayT, wallOf, cytoOf, ICO, antho, dot, nz, clip, boxFaces, polyArea, FACES, pointOnFace, cellAt, SITES: S };
})();
// ---------- building the meshes: walls, cytoplasm linings and red vacuoles, the sap in cut cells, the cuticle and the wax ----------
const TISSUE = new THREE.Group(); GLW.add(TISSUE);
const NC = TIS.CELLS.length;
// per-cell state for the shaders (row 0: centre xyz and own scale; row 1: buckle depth, browning, cut, sap level; row 2: vacuole colour and buckle
// frequency; row 3: kind, membrane failure, wall browning, 0)
const STATE = (() => { const W = Math.max(1, NC), data = new Float32Array(W * 4 * 4), tex = new THREE.DataTexture(data, W, 4, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true; return { W, data, tex }; })();
const CG = V3(), CW = TIS.CELLS.map(C => TIS.toW(C.c[0], C.c[1], C.c[2])); { for (const p of CW) CG.add(p); CG.multiplyScalar(1 / Math.max(1, NC)); CG.y = 0; }
function setState(i, row, a, b, c, d) { const o = (row * STATE.W + i) * 4; STATE.data[o] = a; STATE.data[o + 1] = b; STATE.data[o + 2] = c; STATE.data[o + 3] = d; }
TIS.CELLS.forEach((C, i) => { const w = CW[i]; setState(i, 0, w.x, w.y, w.z, 1); setState(i, 1, 0, 0, C.cut ? 1 : 0, 1); const a = TIS.antho(C); setState(i, 2, lerpN(0.92, 0.46, a), lerpN(0.93, 0.03, a), lerpN(0.86, 0.12, a), 1 / Math.max(0.05, C.ext * UM * 0.35)); setState(i, 3, C.kind, 0, 0, 0); });
const CUTW = TIS.CUTS.map(C => { const n = V3(-C.n[0], C.n[2], C.n[1]), p0 = TIS.toW(C.n[0] * C.k, C.n[1] * C.k, C.n[2] * C.k); return new THREE.Vector4(n.x, n.y, n.z, n.dot(p0)); });
const TISU = { tState: { value: STATE.tex }, uCg: { value: CG }, uSg: { value: 1 }, uCuts: { value: CUTW }, uLightDir: { value: V3(0.4, 0.85, 0.35).normalize() }, uLight: { value: 1 }, uTime: { value: 0 } };
const TIS_VERT = `uniform sampler2D tState; uniform vec3 uCg; uniform float uSg; attribute float aCell; varying vec3 vRest; varying vec3 vN; varying vec3 vV; varying float vCell; varying vec4 vS1; varying vec4 vS2; varying vec4 vS3;
  ${NOISE_GLSL}
  vec3 deform(vec3 p, vec3 c, float s, vec3 n, float bk, float fq) { vec3 q = uCg + (c - uCg) * uSg + (p - c) * s; return q + n * bk * (vn3(p * fq + vec3(aCell * 3.17)) - 0.5) * 2.0; }
  void main() { int ci = int(aCell + 0.5); vec4 s0 = texelFetch(tState, ivec2(ci, 0), 0); vS1 = texelFetch(tState, ivec2(ci, 1), 0); vS2 = texelFetch(tState, ivec2(ci, 2), 0); vS3 = texelFetch(tState, ivec2(ci, 3), 0);
    vec3 n = normalize(normal); vec3 p = deform(position, s0.xyz, s0.w, n, vS1.x, vS2.w);
    // the normal of the buckled surface, by finite differences along two tangents
    vec3 t1 = normalize(cross(n, abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), t2 = cross(n, t1); float e = 0.004;
    vec3 pa = deform(position + t1 * e, s0.xyz, s0.w, n, vS1.x, vS2.w), pb = deform(position + t2 * e, s0.xyz, s0.w, n, vS1.x, vS2.w); vec3 nn = normalize(cross(pa - p, pb - p)); if (dot(nn, n) < 0.0) nn = -nn;
    vRest = position; vCell = aCell; vec4 wp = modelMatrix * vec4(p, 1.0); vN = normalize(mat3(modelMatrix) * nn); vV = cameraPosition - wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`;
// the three layers: 0 the wall (its outer surface), 1 the wall's inner face (only in cut cells, where you see the wall's thickness), 2 the lining of
// cytoplasm on the vacuole (with the vacuole's red sap in the outer layers)
function tissueMaterial(layer) { return new THREE.ShaderMaterial({ uniforms: TISU, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: TIS_VERT,
  fragmentShader: `uniform vec4 uCuts[5]; uniform vec3 uLightDir; uniform float uLight; varying vec3 vRest; varying vec3 vN; varying vec3 vV; varying float vCell; varying vec4 vS1; varying vec4 vS2; varying vec4 vS3;
  ${NOISE_GLSL}
  void main() { for (int i = 0; i < 5; i++) if (dot(uCuts[i].xyz, vRest) > uCuts[i].w) discard;
    vec3 n = normalize(vN), v = normalize(vV); if (!gl_FrontFacing) n = -n; float ndv = abs(dot(n, v)), fr = pow(1.0 - ndv, 3.0); vec3 l = uLightDir; float dif = 0.45 + 0.55 * max(dot(n, l), 0.0) + 0.25 * max(dot(n, -l), 0.0) * 0.5;
    float spec = pow(max(dot(reflect(-l, n), v), 0.0), 70.0); vec3 sky = mix(vec3(0.32, 0.33, 0.35), vec3(0.95, 0.96, 0.98), 0.5 + 0.5 * reflect(-v, n).y);
    float kind = vS3.x, brown = vS1.y, cut = vS1.z, fail = vS3.y; vec3 brownC = vec3(0.64, 0.44, 0.22);
    vec3 col; float a;
    ${layer === 0 ? `col = kind < 0.5 ? vec3(0.9, 0.86, 0.72) : kind < 1.5 ? vec3(0.9, 0.9, 0.86) : vec3(0.88, 0.92, 0.86); col = mix(col, brownC, brown * 0.85);
      a = 0.07 + 0.55 * fr + 0.5 * spec; a += kind < 1.5 ? 0.08 : 0.0; a = mix(a, a + 0.1, brown); col = col * dif * uLight + sky * fr * 0.35 + vec3(1.0) * spec * 0.6;` : ""}
    ${layer === 1 ? `col = mix(vec3(0.82, 0.86, 0.78), brownC, brown); a = 0.1 + 0.4 * fr + 0.3 * brown; col = col * dif * uLight + vec3(1.0) * spec * 0.4;` : ""}
    ${layer === 2 ? `float g = vn3(vRest * 260.0 + vCell), g2 = vn3(vRest * 90.0 + vCell * 2.0); vec3 red = vS2.rgb; float redness = 1.0 - vS2.g;
      if (cut > 0.5) { col = mix(vec3(0.78, 0.76, 0.64), brownC * 0.8, brown); a = 0.1 + 0.3 * fr + 0.18 * brown; }
      else { vec3 cyto = vec3(0.86, 0.88, 0.8) * (0.8 + 0.35 * g + 0.15 * g2); col = mix(cyto, red * (0.9 + 0.2 * g2), smoothstep(0.1, 0.4, redness)); a = mix(0.1 + 0.32 * fr, 0.5 + 0.35 * fr, smoothstep(0.1, 0.4, redness)); col = mix(col, brownC, brown * 0.7); a += brown * 0.12; a *= mix(1.0, 0.6, fail); }
      col = col * dif * uLight + sky * fr * 0.2 + vec3(1.0) * spec * 0.35;` : ""}
    gl_FragColor = vec4(col, clamp(a, 0.0, 0.97)); }` }); }
const TMAT = [tissueMaterial(0), tissueMaterial(1), tissueMaterial(2)];
TMAT.forEach((m, i) => m.customProgramCacheKey = () => "tissue" + i);
// build the merged meshes (sampling each cell's rounded surface along the directions of an icosphere from its centre)
const TISSUE_MESH = (() => { const out = [];
  for (const layer of [0, 1, 2]) { const pos = [], nrm = [], cel = [], idx = []; let base = 0;
    TIS.CELLS.forEach((C, ci) => { if (layer === 1 && !C.cut) return; const lev = IS_HEADSET ? (C.kind === 3 ? 2 : C.kind === 2 ? 1 : 0) : (C.kind === 3 ? 3 : C.kind === 2 ? 2 : 1); const I = TIS.ICO[lev], wall = TIS.wallOf(C), cy = TIS.cytoOf(C);
      const wFn = layer === 0 ? (() => 0) : layer === 1 ? wall : (P => wall(P) + cy); const P = [0, 0, 0], q = V3();
      for (const u of I.V) { const t = TIS.rayT(C, u, wFn, C.tmax); P[0] = C.c[0] + u[0] * t; P[1] = C.c[1] + u[1] * t; P[2] = C.c[2] + u[2] * t; const g = TIS.gradF(C, P, wFn); TIS.toW(P[0], P[1], P[2], q); pos.push(q.x, q.y, q.z); nrm.push(-g[0], g[2], g[1]); cel.push(ci); }
      for (const [a, b, c] of I.F) idx.push(base + a, base + b, base + c); base += I.V.length; });
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute("aCell", new THREE.Float32BufferAttribute(cel, 1)); g.setIndex(idx);
    const m = new THREE.Mesh(g, TMAT[layer]); m.frustumCulled = false; m.renderOrder = layer === 2 ? 4 : layer === 1 ? 5 : 6; TISSUE.add(m); out.push(m); }
  return out; })();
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
// ---------- the models: the things that land on the crumb, and the microbes ----------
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
// ---------- a droplet from a mouth landing: clear, faintly milky (mucins); one this small soaks in or dries within about a second ----------
const DROPM = new THREE.MeshPhysicalMaterial({ color: 0xeaf0f4, roughness: 0.04, transparent: true, opacity: 0.28, clearcoat: 1, depthWrite: false });
// ---------- the skin's surface: the cuticle and its wax ----------
// The cuticle: cutin, a polyester of hydroxy fatty acids, with waxes in and on it; translucent and a little yellow, about 14 µm thick here. On it the
// epicuticular wax: on apples, irregular upright platelets and flakes about 0.5-1.5 µm across, crowded over the surface (they are what makes an apple
// look dull until it is rubbed; Belding et al. 1998, J. Agric. Food Chem. 46; Veraverbeke et al. 2001), 1 cm or so here.
const SKIN = new THREE.Group(); TISSUE.add(SKIN);
const CUTICLE = (() => { let F = TIS.boxFaces([TIS.D / 2, 0, 0], 400); F = TIS.clip(F, [-1, 0, 0], 0, { j: -1 }); F = TIS.clip(F, [1, 0, 0], TIS.CUTT, { j: -2 }); for (const C of TIS.CUTS) F = TIS.clip(F, C.n, C.k, { j: -3 });
  const pos = [], q = V3(); for (const f of F) { const P = f.pts; for (let i = 1; i < P.length - 1; i++) for (const v of [P[0], P[i], P[i + 1]]) { TIS.toW(v[0], v[1], v[2], q); pos.push(q.x, q.y, q.z); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: 0xeadcae, roughness: 0.3, transparent: true, opacity: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.25, side: THREE.DoubleSide, depthWrite: false })); m.renderOrder = 7; SKIN.add(m); return m; })();
const WAX = (() => { const skinF = TIS.FACES.find(F => F.name === "skin"), N = IS_HEADSET ? 4000 : 12000, geo = new THREE.BoxGeometry(1, 1, 1), mat = new THREE.MeshStandardMaterial({ color: 0xf6f8f8, roughness: 0.3, metalness: 0, transparent: true, opacity: 0.42, depthWrite: false });
  const im = new THREE.InstancedMesh(geo, mat, N), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), e = new THREE.Euler(), p = V3(), s = V3(); im.frustumCulled = false; im.renderOrder = 8;
  for (let i = 0; i < N; i++) { const t = TIS.pointOnFace(skinF, hash(i, 1, 301), hash(i, 2, 301), hash(i, 3, 301)); TIS.toW(t[0], t[1], t[2], p); const w = 0.4 + 0.9 * hash(i, 4, 301), h = 0.2 + 0.45 * hash(i, 5, 301);
    e.set(hash(i, 7, 301) * Math.PI, (hash(i, 6, 301) - 0.5) * 0.6, (hash(i, 8, 301) - 0.5) * 0.6); qq.setFromEuler(e); p.x += h * 0.5 * UM * 0.9; m4.compose(p, qq, s.set(h * UM, w * UM, 0.09 * UM)); im.setMatrixAt(i, m4); }
  im.instanceMatrix.needsUpdate = true; SKIN.add(im); return im; })();
// ---------- the juice in the cut cells ----------
// Each cell the knife opened is a cup whose sap (water about 86%, sugars about 11%: fructose, sucrose, glucose; malic acid, pH about 3.4) stands level
// with the cut, held by surface tension; as it evaporates the surface sinks into the cup. The sap's outline at each depth is the cell's inner wall cut by
// that plane, precomputed at six depths.
const SAP = (() => { const NS = IS_HEADSET ? 20 : 40, NL = 6, patches = [], pos = [], cel = [], idx = [], nrm = [];
  TIS.CELLS.forEach((C, ci) => { if (!C.cut) return; const wall = TIS.wallOf(C);
    TIS.CUTS.forEach((CP, j) => { if (j === 0 || C.cutA[j] < 4) return; const n = CP.n, tag = { j: -40 }, cap = TIS.clip(C.faces, n, CP.k, tag).find(F => F.pl === tag); if (!cap) return; const q0 = [0, 0, 0]; for (const v of cap.pts) { q0[0] += v[0] / cap.pts.length; q0[1] += v[1] / cap.pts.length; q0[2] += v[2] / cap.pts.length; }
      if (TIS.F(C, q0, wall) >= -0.3 || !TIS.inCrumb(q0, 0.5)) return; const u = TIS.nz(Math.abs(n[0]) < 0.9 ? [0, -n[2], n[1]] : [-n[1], n[0], 0]), v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
      // the cup's depth below the cut, along -n
      let lo = 0, hi = C.tmax * 2; for (let it = 0; it < 22; it++) { const t = (lo + hi) / 2, p = [q0[0] - n[0] * t, q0[1] - n[1] * t, q0[2] - n[2] * t]; if (TIS.F(C, p, wall) < 0) lo = t; else hi = t; } const depth = lo;
      const lev = new Float32Array(NL * (NS + 1) * 3), w = V3();
      for (let L = 0; L < NL; L++) { const h = depth * 0.92 * L / (NL - 1), c = [q0[0] - n[0] * h, q0[1] - n[1] * h, q0[2] - n[2] * h]; TIS.toW(c[0], c[1], c[2], w); lev.set([w.x, w.y, w.z], (L * (NS + 1)) * 3);
        for (let k = 0; k < NS; k++) { const a = k / NS * 6.2832, dir = [Math.cos(a) * u[0] + Math.sin(a) * v[0], Math.cos(a) * u[1] + Math.sin(a) * v[1], Math.cos(a) * u[2] + Math.sin(a) * v[2]]; let r0 = 0, r1 = C.tmax * 2;
          for (let it = 0; it < 20; it++) { const r = (r0 + r1) / 2, p = [c[0] + dir[0] * r, c[1] + dir[1] * r, c[2] + dir[2] * r]; let ok = TIS.F(C, p, wall) < 0; if (ok) for (let m = 0; m < TIS.CUTS.length; m++) if (m !== j && TIS.dot(TIS.CUTS[m].n, p) > TIS.CUTS[m].k - 0.3) { ok = false; break; } if (ok) r0 = r; else r1 = r; }
          TIS.toW(c[0] + dir[0] * r0, c[1] + dir[1] * r0, c[2] + dir[2] * r0, w); lev.set([w.x, w.y, w.z], (L * (NS + 1) + 1 + k) * 3); } }
      const base = pos.length / 3; for (let k = 0; k <= NS; k++) { pos.push(lev[k * 3], lev[k * 3 + 1], lev[k * 3 + 2]); cel.push(ci); nrm.push(-n[0], n[2], n[1]); } for (let k = 0; k < NS; k++) idx.push(base, base + 1 + k, base + 1 + (k + 1) % NS);
      patches.push({ ci, j, base, lev, depth, area: C.cutA[j], lastL: 1 }); }); });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute("aCell", new THREE.Float32BufferAttribute(cel, 1)); g.setIndex(idx); g.attributes.position.setUsage(THREE.DynamicDrawUsage);
  const mat = new THREE.ShaderMaterial({ uniforms: TISU, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `uniform sampler2D tState; uniform vec3 uCg; uniform float uSg; attribute float aCell; varying vec3 vN; varying vec3 vV; varying vec4 vS1; varying vec4 vS2; varying vec3 vRest;
      void main() { int ci = int(aCell + 0.5); vec4 s0 = texelFetch(tState, ivec2(ci, 0), 0); vS1 = texelFetch(tState, ivec2(ci, 1), 0); vS2 = texelFetch(tState, ivec2(ci, 2), 0); vec3 q = uCg + (s0.xyz - uCg) * uSg + (position - s0.xyz) * s0.w;
        vRest = position; vec4 wp = modelMatrix * vec4(q, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = cameraPosition - wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform vec3 uLightDir; uniform float uLight; varying vec3 vN; varying vec3 vV; varying vec4 vS1; varying vec4 vS2; varying vec3 vRest;
      void main() { float level = vS1.w; if (level < 0.03) discard; vec3 n = normalize(vN), v = normalize(vV); if (!gl_FrontFacing) n = -n; float fr = pow(1.0 - abs(dot(n, v)), 4.0), spec = pow(max(dot(reflect(-uLightDir, n), v), 0.0), 220.0);
        vec3 sky = mix(vec3(0.3, 0.31, 0.33), vec3(1.0), 0.5 + 0.5 * reflect(-v, n).y); float redness = 1.0 - vS2.g; vec3 juice = mix(vec3(0.95, 0.93, 0.74), vS2.rgb * 1.1, smoothstep(0.1, 0.4, redness)); juice = mix(juice, vec3(0.7, 0.5, 0.26), vS1.y * 0.75);
        vec3 col = juice * (0.55 + 0.45 * uLight) * 0.6 + sky * fr * 0.8 + vec3(1.0) * spec * 1.2; float a = 0.16 + 0.08 * vS1.y + 0.7 * fr + spec; a = mix(a, a + 0.35, smoothstep(0.1, 0.4, redness)); gl_FragColor = vec4(col, clamp(a, 0.0, 0.95) * smoothstep(0.03, 0.12, level)); }` });
  mat.customProgramCacheKey = () => "sap"; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 9; TISSUE.add(m);
  // move each patch's surface to its sap level (1 full, at the cut; 0 empty)
  function update(levelOf) { const P = g.attributes.position, A = P.array; let dirty = false; for (const pt of patches) { const L = levelOf(pt.ci); if (Math.abs(L - pt.lastL) < 0.01) continue; pt.lastL = L; dirty = true; const f = (1 - clampN(L, 0, 1)) * (NL - 1), l0 = Math.min(NL - 2, Math.floor(f)), t = f - l0;
      for (let k = 0; k <= NS; k++) for (let c = 0; c < 3; c++) A[(pt.base + k) * 3 + c] = pt.lev[(l0 * (NS + 1) + k) * 3 + c] * (1 - t) + pt.lev[((l0 + 1) * (NS + 1) + k) * 3 + c] * t; } if (dirty) P.needsUpdate = true; }
  return { patches, update, mesh: m }; })();
// ---------- the juice on the floor ----------
// Where the crumb's bottom face lies on the floor, the sap of the cells cut there wets it and spreads into a thin film round its foot. The film is a few µm thick and dries within seconds at room humidity, leaving a sticky film of sugars and
// malic acid (fructose does not crystallize; it stays a syrup that only slowly stiffens).
const FILM = (() => { const bot = TIS.FACES.find(F => F.name === "bottom"), w = V3(), pts = bot.pts.map(t => { TIS.toW(t[0], t[1], t[2], w); return [w.x, w.z]; }); let cx = 0, cz = 0; for (const p of pts) { cx += p[0] / pts.length; cz += p[1] / pts.length; }
  const NS = 64, ring = []; for (let k = 0; k < NS; k++) { const a = k / NS * 6.2832, dx = Math.cos(a), dz = Math.sin(a); let best = 0; for (let i = 0; i < pts.length; i++) { const A = pts[i], B = pts[(i + 1) % pts.length], ex = B[0] - A[0], ez = B[1] - A[1], den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue; const t = ((A[0] - cx) * ez - (A[1] - cz) * ex) / den, s = ((A[0] - cx) * dz - (A[1] - cz) * dx) / den; if (t > 0 && s >= 0 && s <= 1) best = Math.max(best, t); } ring.push([dx, dz, best]); }
  const pos = [cx, 0.0006, cz]; for (const [dx, dz, r] of ring) pos.push(cx + dx * r, 0.0006, cz + dz * r); const idx = []; for (let k = 0; k < NS; k++) idx.push(0, 1 + (k + 1) % NS, 1 + k);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g.attributes.position.setUsage(THREE.DynamicDrawUsage);
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xf2ecc8, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.3, depthWrite: false, depthTest: true }); const m = new THREE.Mesh(g, mat); m.renderOrder = 2; GLW.add(m);
  // perimeter of the footprint, for spreading a volume into a rim of given thickness
  let per = 0; for (let i = 0; i < pts.length; i++) { const A = pts[i], B = pts[(i + 1) % pts.length]; per += Math.hypot(B[0] - A[0], B[1] - A[1]); }
  function set(rimM, wet, dry) { const P = g.attributes.position; ring.forEach(([dx, dz, r], k) => { const R = r + rimM; P.setXYZ(1 + k, cx + dx * R, 0.0006, cz + dz * R); }); P.needsUpdate = true; mat.opacity = wet > 0 ? 0.08 + 0.12 * wet : dry ? 0.05 : 0; mat.roughness = wet > 0 ? 0.03 : 0.25; mat.color.setRGB(wet > 0 ? 0.95 : 0.86, wet > 0 ? 0.93 : 0.74, wet > 0 ? 0.8 : 0.48); m.visible = wet > 0 || dry; }
  return { set, per, mesh: m, centre: V3(cx, 0, cz) }; })();
// ---------- the organelles of the whole cells ----------
// In the thin layer of cytoplasm between wall and vacuole: the nucleus (about 12-16 µm in the flesh, 6-8 µm in the small skin cells), plastids (2-5 µm;
// in a ripe apple's flesh mostly emptied of starch), and mitochondria (about 0.5 by 1.5 µm). In a living cell they are carried round the cell by
// cytoplasmic streaming, a few µm per second (a few cm per second here); it stops when the cell loses its turgor or dies.
const ORG = cellBatch(IS_HEADSET ? 2600 : 7000, "org"); TISSUE.add(ORG.mesh); ORG.mesh.renderOrder = 3;
const ORGS = (() => { const list = [], lut = new Map(), GW = 32, GH = 16;
  // a per-cell table of the cytoplasm layer's distance from the centre over a grid of directions (resampled from the cytoplasm surface)
  function table(ci) { if (lut.has(ci)) return lut.get(ci); const C = TIS.CELLS[ci], wall = TIS.wallOf(C), cy = TIS.cytoOf(C), I = TIS.ICO[IS_HEADSET ? 1 : 2], rad = I.V.map(u => TIS.rayT(C, u, P => wall(P) + cy * 0.6, C.tmax)), T = new Float32Array(GW * GH);
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const th = (j + 0.5) / GH * Math.PI, ph = i / GW * 6.2832, u = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)]; let b = -2, bi = 0; I.V.forEach((v, k) => { const d = v[0] * u[0] + v[1] * u[1] + v[2] * u[2]; if (d > b) { b = d; bi = k; } }); T[j * GW + i] = rad[bi]; }
    lut.set(ci, T); return T; }
  function radiusAt(ci, u) { const T = table(ci), th = Math.acos(clampN(u[1], -1, 1)), ph = (Math.atan2(u[2], u[0]) + 6.2832) % 6.2832, fj = clampN(th / Math.PI * GH - 0.5, 0, GH - 1), fi = ph / 6.2832 * GW, j0 = Math.floor(fj), i0 = Math.floor(fi) % GW, tj = fj - j0, ti = fi - Math.floor(fi), j1 = Math.min(GH - 1, j0 + 1), i1 = (i0 + 1) % GW;
    return (T[j0 * GW + i0] * (1 - ti) + T[j0 * GW + i1] * ti) * (1 - tj) + (T[j1 * GW + i0] * (1 - ti) + T[j1 * GW + i1] * ti) * tj; }
  TIS.CELLS.forEach((C, ci) => { if (C.cut) return; const big = C.kind === 3, nP = IS_HEADSET ? (big ? 12 : 1) : (big ? 30 : 4), nM = IS_HEADSET ? (big ? 25 : 2) : (big ? 80 : 8), sd = ci * 31;
    const add = (kind, k, r, L, col) => { const ax = TIS.nz([hash(sd, k, 401) - 0.5, hash(sd, k, 402) - 0.5, hash(sd, k, 403) - 0.5]), t0 = TIS.nz([hash(sd, k, 404) - 0.5, hash(sd, k, 405) - 0.5, hash(sd, k, 406) - 0.5]), u0 = TIS.nz([t0[1] * ax[2] - t0[2] * ax[1], t0[2] * ax[0] - t0[0] * ax[2], t0[0] * ax[1] - t0[1] * ax[0]]);
      list.push({ ci, kind, ax, u0, ph0: hash(sd, k, 407) * 6.2832, dirn: hash(sd, k, 408) < 0.5 ? 1 : -1, r, L, col, seed: sd + k }); };
    add("nucleus", 0, big ? 7 : 3.2, 0.25, [0.78, 0.8, 0.86]); for (let k = 0; k < nP; k++) add("plastid", 10 + k, big ? 1.3 : 0.9, 0.9, C.kind <= 1 && C.layer !== 3 ? [0.6, 0.78, 0.42] : [0.9, 0.86, 0.62]); for (let k = 0; k < nM; k++) add("mito", 100 + k, 0.28, 1.6, [0.86, 0.78, 0.66]); });
  return { list, radiusAt }; })();
// ---------- your fingertip, when you touch the crumb ----------
// The pad of a fingertip at 10,000 times: friction ridges about 0.45 mm apart (4.5 m here), so the crumb fits under the crest of one ridge; sweat pores
// along the crests about 80 µm across; and the skin's surface tiled with dead, flattened cells (corneocytes) 30-40 µm across. Only the 9 m of it
// nearest the crumb is drawn, coming down from just under the ceiling (the finger itself would reach far above it).
const FINGER = (() => { const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d"); g.fillStyle = "#d9b8a4"; g.fillRect(0, 0, 512, 512);
  for (let k = 0; k < 900; k++) { const x = hash(k, 1, 501) * 512, y = hash(k, 2, 501) * 512, r = 9 + 6 * hash(k, 3, 501); g.strokeStyle = "rgba(120,80,60,0.25)"; g.lineWidth = 1.2; g.beginPath(); for (let s = 0; s <= 6; s++) { const a = s / 6 * 6.2832 + hash(k, 4, 501), rr = r * (0.8 + 0.3 * hash(k, s + 5, 501)); s ? g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(16, 16); t.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(9, 9, 100, 100).rotateX(Math.PI / 2), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), ridge = 0.35 * (0.5 + 0.5 * Math.cos(x / 4.5 * 6.2832)), dome = (x * x + z * z) / (2 * 80); p.setY(i, dome - ridge); } geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ map: t, color: 0xffffff, roughness: 0.62, sheen: 0.5, sheenColor: new THREE.Color(0xffe0d0), side: THREE.DoubleSide, transparent: true, opacity: 0.97 })); m.visible = false; m.renderOrder = 12; GLW.add(m);
  const pores = new THREE.InstancedMesh(new THREE.CircleGeometry(0.4, 18).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x5a3a30, side: THREE.DoubleSide }), 40); let n = 0; const m4 = new THREE.Matrix4(); for (let k = -3; k <= 3; k++) { const x = 0, z = k * 1.1; m4.makeTranslation(x, (x * x + z * z) / 160 - 0.35 - 0.002, z); pores.setMatrixAt(n++, m4); } pores.count = n; m.add(pores);
  return { m, anim: null }; })();
// ---------- the simulation ----------
// Time: CLOCK.t is hours since the cut. Water moves in seconds and minutes, so it is integrated in its own short steps; growth in steps of at most
// 10 minutes. Random events (arrivals, the cells a new crumb carries) use a seeded generator, so "new crumb" rerolls them.
const RNG = { s: 1 };
function rand() { let t = (RNG.s += 0x6D2B79F5) | 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
function gauss() { let u = 0; while (u === 0) u = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand()); }
function poisson(lam) { if (lam <= 0) return 0; if (lam > 60) return Math.max(0, Math.round(lam + Math.sqrt(lam) * gauss())); const L = Math.exp(-lam); let k = 0, p = 1; do { k++; p *= rand(); } while (p > L); return k - 1; }
// ---------- the room ----------
// licence (on by default): the crumb is kept moist, as the inside of a whole slice keeps its cut face moist for days, and it starts with the yeasts,
// acid-tolerant bacteria and blue-mould spores a cut, handled apple carries; so it rots at the real rates. Off: a true lone crumb, which dries in minutes
const SET = { rh: 0.5, T: 20, room: "home", licence: true };
const airRH = () => SET.licence ? Math.max(SET.rh, 0.985) : SET.rh;
const RHS = [0.3, 0.5, 0.7, 0.9, 0.95, 0.98], TEMPS = [5, 20, 30];
// particle deposition scales with how many people are about; "a mouldy apple nearby" adds the blue mould's own spores (a sporulating rot sheds
// millions of conidia; within a metre or so of one, air holds thousands per m^3: an assumption, order of magnitude)
const ROOMS = { office: { k: 0.2, pen: 0, name: "clean office" }, home: { k: 1, pen: 0, name: "typical home" }, kitchen: { k: 5, pen: 0, name: "busy kitchen, people about" }, mouldy: { k: 1, pen: 2000, name: "next to a mouldy apple" } };
// ---------- physics of water ----------
// Water vapour in air: saturation pressure (Magnus-Tetens; Alduchov & Eskridge 1996); diffusivity of vapour in air 2.5e-5 m^2/s at 20 °C, rising as T^1.75.
const psat = T => 610.94 * Math.exp(17.625 * T / (T + 243.04)), csat = T => psat(T) * 0.018 / (8.314 * (T + 273.15)), Dv = T => 2.5e-5 * Math.pow((T + 273.15) / 293.15, 1.75);
// apple tissue: about 86% water (USDA), density about 1.05 g/cm^3 in the cells (the air spaces aside); dry basis moisture X = water / dry matter
const WF0 = 0.86, X0 = WF0 / (1 - WF0), RHO_C = 1050, RHO_D = 150;
// water activity from moisture: a GAB sorption isotherm fitted to apple's (Xm 0.17, C 2.0, K 0.993: within the range of fits for apple, e.g.
// Kaymak-Ertekin & Gedik 2004, LWT 37; it gives a_w 0.98 for fresh apple and about 18% water at 50% RH, as dried apple has)
const GAB = { Xm: 0.17, C: 2.0, K: 0.993 };
function awOf(X) { const { Xm, C, K } = GAB; if (X <= 0) return 0; const a = (C - 1) * X, b = Xm * C - X * (C - 2), y = (-b + Math.sqrt(b * b + 4 * a * X)) / (2 * a); return Math.min(0.999, y / K); }
function XofAw(aw) { const { Xm, C, K } = GAB, y = K * aw; return Xm * C * y / ((1 - y) * (1 + (C - 1) * y)); }
// water moving between cells: an effective moisture diffusivity of apple tissue about 2e-10 m^2/s near room temperature (reported 1e-10 to 1e-9 for
// drying apple, higher when warmer)
const DT_TIS = 2e-10;
// apple fruit cuticle's permeance to water: about 1-5e-5 m/s (fruit cuticles are leakier than leaves' through microcracks; e.g. Knoche & Lang 2017)
const PCUT = 2e-5;
// turgor: about 0.3 MPa in apple cortex cells (Lang & Ryan 1994 give 0.1-0.4), lost once they have lost about a tenth of their water
const P0 = 0.3;
// browning: polyphenol oxidase on chlorogenic acid and catechins wherever cells are broken: in cut apple at 20 °C it shows within minutes and is mostly
// done in about an hour (lightness falls by 5-10 units in 30-60 min; e.g. Rojas-Graü et al. 2008, Toivonen & Brummell 2008); a crumb's cut cells, open to
// the air on all sides, are not short of oxygen as a slice's deeper cells are. Here half-done in 6 min at 20 °C, activation energy 50 kJ/mol, slowed as the
// tissue dries (the enzyme needs water) to a tenth of its rate in dry tissue, as dried apple still slowly browns
const KB20 = Math.LN2 / (6 * 60), EA_B = 50000;
// ---------- the crumb's cells ----------
const CS = TIS.CELLS.map((C, i) => { const vol = (C.cut ? C.vIn : C.vol * 0.9) * 1e-18, mass = vol * RHO_C, Dm = mass * (1 - WF0); return { i, vol, Dm, W: Dm * X0, X: X0, aw: awOf(X0), rwc: 1, turg: 1, B: 0, fail: false, sugar: mass * 0.11, s: 1, buck: 0, level: 1,
  Aopen: C.cut ? TIS.CUTS.reduce((s, P, j) => s + (j === 0 ? 0 : C.cutA[j]), 0) * 1e-12 : 0, Askin: C.kind === 0 ? C.skinA * 1e-12 : 0, Abot: C.cut ? C.cutA[0] * 1e-12 : 0 }; });
{ const cutFaceA = TIS.FACES.filter(F => F.name !== "skin" && F.name !== "bottom").reduce((s, F) => s + F.area, 0) * 1e-12, sumA = CS.reduce((s, c) => s + c.Aopen, 0); if (sumA > 0) for (const c of CS) c.Aopen *= Math.min(1, 0.85 * cutFaceA / sumA); }
const PAIRS = []; TIS.CELLS.forEach((C, i) => { for (const nb of C.nb) if (nb.i > i) { const D2 = TIS.CELLS[nb.i], L = Math.hypot(C.c[0] - D2.c[0], C.c[1] - D2.c[1], C.c[2] - D2.c[2]) * 1e-6; PAIRS.push({ i, j: nb.i, g: DT_TIS * RHO_D * nb.A * 1e-12 / Math.max(L, 5e-6) }); } });
// the crumb's exposed surfaces (all but the face on the plate) and the vapour's escape from them: about like half a sphere of the same exposed area
// lying on the plate (conductance 2 pi R D), times 1.3 for a room's gentle air movement
const AX = TIS.FACES.filter(F => F.name !== "bottom").reduce((s, F) => s + F.area, 0) * 1e-12, ABOT = (TIS.FACES.find(F => F.name === "bottom") || { area: 0 }).area * 1e-12, RH_EQ = Math.sqrt(AX / (2 * Math.PI));
const hExt = T => 2 * Math.PI * RH_EQ * Dv(T) * 1.3 / AX;
const ATOP = (TIS.FACES.find(F => F.name === "top") || { area: 0 }).area * 1e-12, AFRONT = (TIS.FACES.find(F => F.name === "skin") || { area: 0 }).area * 1e-12;
const W0 = CS.reduce((s, c) => s + c.W, 0), DRY = CS.reduce((s, c) => s + c.Dm, 0);
// the film of juice on the plate round its foot
const FILMS = { W: 0, S: 0, A: 0, rim: 0, wet: false, dry: false };
function filmAw() { if (FILMS.W <= 0) return 0; const xs = (FILMS.S / 0.18) / (FILMS.S / 0.18 + FILMS.W / 0.018), xw = 1 - xs; return xw * Math.exp(-2.25 * xs * xs); }
// ---------- the state ----------
const S = { bodies: [], log: [], nextId: 1, cap: IS_HEADSET ? 2500 : 6000, nCells: 0, seed: 1, Ts: 20, evap: 0, tW: 0 };
function logEv(s) { S.log.unshift({ t: CLOCK.t, s }); if (S.log.length > 40) S.log.pop(); }
// ---------- water: one step of dt seconds ----------
function waterStep(dt) { const T = SET.T, cA = airRH() * csat(T), h = hExt(T); let Jtot = 0; const dW = new Float64Array(CS.length);
  const cS = csat(S.Ts);
  // each cell's water trade with the air, solved exactly over the step for its local slope of a_w against water content: it relaxes toward the air's
  // humidity and can never overshoot it, however long the step
  for (const c of CS) { const G = (c.Aopen > 0 ? c.Aopen * h : 0) + (c.Askin > 0 ? c.Askin / (1 / h + 1 / PCUT) : 0); if (G <= 0) continue;
    const e = Math.max(1e-4, c.X * 1e-3), sl = Math.max(1e-6, (awOf(c.X + e) - awOf(c.X)) / e), k = G * cS * sl / c.Dm, aT = cA / cS, aN = aT + (c.aw - aT) * Math.exp(-k * dt), dX = (aN - c.aw) / sl;
    dW[c.i] += dX * c.Dm / dt; Jtot -= dX * c.Dm / dt; }
  // the film on the plate
  if (FILMS.W > 0 && !filmDry()) { const J = FILMS.A * h * (filmAw() * cS - cA); FILMS.W = Math.max(0, FILMS.W - J * dt); Jtot += J; }
  for (const c of CS) { c.W = Math.max(c.Dm * 0.02, c.W + dW[c.i] * dt); c.X = c.W / c.Dm; c.aw = awOf(c.X); }
  // water passing between neighbouring cells: each pair relaxes toward a shared water content exactly (the two-compartment solution), so the step can be
  // as long as the drying allows, not limited by the tissue's fast internal exchange
  for (const P of PAIRS) { const a = CS[P.i], b = CS[P.j], r = 1 / a.Dm + 1 / b.Dm, k = P.g * r, f = 1 - Math.exp(-k * dt), m = f * (b.X - a.X) / r; a.W += m; b.W -= m; a.X = a.W / a.Dm; b.X = b.W / b.Dm; }
  for (const c of CS) { c.aw = awOf(c.X); }
  // evaporative cooling of the crumb, against warming from the air (about k/R) and, much more, from the plate it lies on (through the tissue)
  const Gh = (0.026 / RH_EQ) * 1.3 * AX + 5000 * ABOT; S.Ts = T - 2.45e6 * Math.max(0, Jtot) / Gh; S.evap = Jtot; }
// the juice film once it has dried below about a_w 0.6 is a sugar glaze that barely trades water with the air any more: left as it is
const filmDry = () => filmAw() < 0.6 && SET.rh < 0.9;
// the largest stable water step now (seconds)
function waterDt() { let m = 600; const h = hExt(SET.T), cA = airRH() * csat(SET.T);
  for (const c of CS) { const A = c.Aopen + c.Askin * 0.2; if (A <= 0) continue; const d = c.aw * csat(S.Ts) - cA; if (Math.abs(d) < 0.02 * cA) continue; const J = Math.abs(A * h * d); if (J > 0) m = Math.min(m, 0.15 * c.W / J); }
  if (FILMS.W > 0 && !filmDry()) { const J = Math.abs(FILMS.A * hExt(SET.T) * (filmAw() * csat(S.Ts) - cA)); if (J > 0) m = Math.min(m, 0.2 * FILMS.W / J); }
  return Math.max(0.01, m); }
// derived state of the cells: turgor, shrinkage, membranes, the sap's level, browning (dt seconds)
function cellStateStep(dt) { const kT = Math.exp(-EA_B / 8.314 * (1 / (SET.T + 273.15) - 1 / 293.15));
  for (const c of CS) { const C = TIS.CELLS[c.i]; c.rwc = c.X / X0; c.turg = clampN((c.rwc - 0.88) / 0.12, 0, 1); if (C.cut) c.turg = 0;
    if (!c.fail && c.rwc < 0.45) c.fail = true;
    const v = C.cut ? 0.14 + 0.86 * Math.min(1, c.rwc) : 0.22 + 0.78 * Math.min(1, c.rwc); c.s = Math.cbrt(v);
    c.buck = (1 - c.turg) * clampN((1 - c.s) * 3.2, 0, 1) * C.ext * UM * (C.kind === 3 ? 0.16 : C.kind === 2 ? 0.12 : C.kind === 1 ? 0.07 : 0.04);
    c.level = C.cut ? clampN((c.rwc - 0.33) / 0.67, 0, 1) : 1;
    if (C.cut || c.fail) { const fa = 0.1 + 0.9 * clampN((c.aw - 0.6) / 0.3, 0, 1) ** 2; c.B += KB20 * kT * fa * (1 - c.B) * dt * (C.cut ? 1 : 0.6); } } }
// ---------- the species ----------
// Growth: mu = mu_opt x gamma(T) x gamma(a_w) x gamma(pH), the cardinal-parameter ("gamma") model of predictive microbiology (Rosso et al. 1995;
// Zwietering et al. 1992): gamma(T) Rosso's CTMI between Tmin and Tmax; gamma(a_w) and gamma(pH) linear from the minimum to the optimum.
// mu_opt is per hour at the optimum. Cut apple sap is pH about 3.4 (malic acid), so most bacteria of the skin cannot grow on it at all.
// die: per hour when they cannot grow but are moist; dry: per hour once dried (a_w below their minimum); most survive drying for days.
// Values: ComBase and the predictive-microbiology literature for the genera (e.g. Pseudomonas: Neumeyer 1997; Gluconobacter: Sengun & Karabiyikli 2011;
// yeasts: Kurtzman et al., The Yeasts 2011; Penicillium expansum: Baert et al. 2007, Judet-Correia et al. 2010 (germination down to a_w about 0.82-0.83);
// Botrytis cinerea: Elad et al. 2016 (down to a_w about 0.93)). Where a value is a reasonable estimate rather than a measurement, the code says so.
const SP = {
  pse: { label: "Pseudomonas (P. fluorescens group)", kind: "rod", r: 0.35, L: 2.0, mu: 0.55, T: [-2, 27, 35], awMin: 0.955, pHmin: 5.0, pHopt: 7, die: 0.004, acid: 0.03, dry: 0.01, col: [0.78, 0.86, 0.8] },
  sph: { label: "Sphingomonas", kind: "rod", r: 0.3, L: 1.5, mu: 0.3, T: [4, 28, 37], awMin: 0.96, pHmin: 4.8, pHopt: 7, die: 0.003, acid: 0.03, dry: 0.006, col: [0.94, 0.86, 0.5] },
  mty: { label: "Methylobacterium", kind: "rod", r: 0.4, L: 2.0, mu: 0.1, T: [5, 28, 35], awMin: 0.96, pHmin: 5.0, pHopt: 7, die: 0.002, acid: 0.02, dry: 0.004, col: [0.92, 0.66, 0.74] },
  pan: { label: "Pantoea agglomerans", kind: "rod", r: 0.4, L: 2.0, mu: 0.8, T: [4, 30, 41], awMin: 0.94, pHmin: 4.2, pHopt: 7, die: 0.004, acid: 0.04, dry: 0.01, col: [0.92, 0.88, 0.58] },
  glu: { label: "Gluconobacter oxydans", kind: "rod", r: 0.35, L: 2.4, mu: 0.35, T: [6, 28, 37], awMin: 0.93, pHmin: 3.0, pHopt: 4.5, die: 0.005, acid: 0, dry: 0.01, col: [0.84, 0.88, 0.84] },
  lab: { label: "Lactiplantibacillus plantarum", kind: "rod", r: 0.5, L: 3.0, mu: 0.45, T: [10, 30, 42], awMin: 0.94, pHmin: 3.3, pHopt: 6, die: 0.004, acid: 0, dry: 0.008, col: [0.86, 0.86, 0.82] },
  aur: { label: "Aureobasidium pullulans", kind: "yeast", r: 2.0, L: 3.5, mu: 0.2, T: [2, 25, 35], awMin: 0.89, pHmin: 2.5, pHopt: 3.8, die: 0.002, acid: 0, dry: 0.002, col: [0.94, 0.92, 0.86], bud: "multi" },
  mpu: { label: "Metschnikowia pulcherrima", kind: "yeast", r: 2.2, L: 1.2, mu: 0.3, T: [3, 25, 35], awMin: 0.9, pHmin: 2.5, pHopt: 3.8, die: 0.003, acid: 0, dry: 0.004, col: [0.96, 0.84, 0.78], bud: "multi" },
  han: { label: "Hanseniaspora uvarum", kind: "yeast", r: 1.6, L: 3.0, mu: 0.4, T: [3, 26, 35], awMin: 0.9, pHmin: 2.5, pHopt: 3.8, die: 0.003, acid: 0, dry: 0.004, col: [0.94, 0.92, 0.84], bud: "bipolar" },
  rho: { label: "Rhodotorula", kind: "yeast", r: 2.0, L: 1.6, mu: 0.25, T: [2, 25, 33], awMin: 0.9, pHmin: 2.5, pHopt: 3.8, die: 0.003, acid: 0, dry: 0.004, col: [0.98, 0.66, 0.6], bud: "multi" },
  can: { label: "Candida parapsilosis", kind: "yeast", r: 1.8, L: 1.8, mu: 0.4, T: [10, 33, 42], awMin: 0.9, pHmin: 2.5, pHopt: 3.8, die: 0.003, acid: 0, dry: 0.005, col: [0.94, 0.93, 0.88], bud: "multi" },
  sta: { label: "Staphylococcus epidermidis", kind: "coccus", r: 0.5, L: 0, mu: 0.7, T: [10, 37, 45], awMin: 0.87, pHmin: 4.5, pHopt: 7, die: 0.004, acid: 0.03, dry: 0.002, col: [0.92, 0.92, 0.88] },
  mic: { label: "Micrococcus luteus", kind: "coccus", r: 0.5, L: 0, mu: 0.4, T: [10, 30, 40], awMin: 0.93, pHmin: 5.5, pHopt: 7, die: 0.003, acid: 0.03, dry: 0.002, col: [0.96, 0.86, 0.4] },
  cor: { label: "Corynebacterium", kind: "rod", r: 0.4, L: 1.8, mu: 0.3, T: [15, 37, 42], awMin: 0.94, pHmin: 5.0, pHopt: 7, die: 0.004, acid: 0.04, dry: 0.004, col: [0.88, 0.88, 0.84] },
  str: { label: "Streptococcus (from a mouth)", kind: "coccus", r: 0.45, L: 0, mu: 0.9, T: [15, 37, 43], awMin: 0.95, pHmin: 4.5, pHopt: 7, die: 0.02, acid: 0.06, dry: 0.03, col: [0.88, 0.9, 0.9] },
  bac: { label: "Bacillus (spores)", kind: "spore", r: 0.55, L: 1.2, mu: 0, T: [10, 35, 50], awMin: 0.95, pHmin: 4.5, pHopt: 7, die: 0, acid: 0, dry: 0, col: [0.94, 0.96, 0.98] } };
// moulds: conidia that germinate after a time depending on T and a_w, then threads (hyphae) whose tips extend at a rate depending on T and a_w; the
// blue mould of apples (Penicillium expansum) needs a_w above about 0.83 and grows even in a fridge; grey mould (Botrytis) needs about 0.93
const MOULD = {
  pex: { label: "Penicillium expansum (blue mould)", r: 1.5, tg: 12, v: 150, T: [-3, 24, 33], awMin: 0.83, hw: 1.4, col: [0.86, 0.9, 0.86], spore: [0.36, 0.62, 0.56], stalk: 85 },
  psp: { label: "Penicillium (household)", r: 1.4, tg: 16, v: 80, T: [4, 25, 37], awMin: 0.8, hw: 1.3, col: [0.88, 0.9, 0.86], spore: [0.4, 0.6, 0.45], stalk: 70 },
  bot: { label: "Botrytis cinerea (grey mould)", r: 4.5, tg: 5, v: 400, T: [-2, 22, 30], awMin: 0.93, hw: 4.5, col: [0.86, 0.86, 0.82], spore: [0.62, 0.6, 0.56], stalk: 85 } };
const gT = (T, [a, o, b]) => { if (T <= a || T >= b) return 0; return ((T - b) * (T - a) ** 2) / ((o - a) * ((o - a) * (T - o) - (o - b) * (o + a - 2 * T))); };
const gAw = (aw, mn) => clampN((aw - mn) / (0.995 - mn), 0, 1), gPH = (pH, mn, op) => clampN((pH - mn) / (op - mn), 0, 1);
const PH_SAP = 3.4;
// ---------- placing things on the crumb ----------
// A place on the crumb: a point on one of its faces (tissue µm), that face's outward normal, a tangent basis, and the cell under it
function placeOn(faceName, opts = {}) { const cands = TIS.FACES.filter(F => faceName === "any" ? F.name !== "bottom" : F.name === faceName); if (!cands.length) return null; let tot = 0; for (const F of cands) tot += F.area; let x = rand() * tot, Fc = cands[0]; for (const F of cands) { if (x < F.area) { Fc = F; break; } x -= F.area; }
  for (let k = 0; k < 30; k++) { const p = TIS.pointOnFace(Fc, rand(), rand(), rand()), n = Fc.pl.n, inset = [p[0] - n[0] * 0.2, p[1] - n[1] * 0.2, p[2] - n[2] * 0.2], ci = TIS.cellAt(inset); if (ci < 0) continue; if (opts.cut && !TIS.CELLS[ci].cut) continue; return { p, n: n.slice(), face: Fc, cell: ci }; } return null; }
const tangents = n => { const u = TIS.nz(Math.abs(n[0]) < 0.9 ? [0, -n[2], n[1]] : [-n[1], n[0], 0]); return [u, [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]]]; };
function newBody(type, place, extra = {}) { const [u, v] = tangents(place.n); const b = Object.assign({ id: S.nextId++, type, p: place.p, n: place.n, u, v, face: place.face, cell: place.cell, cells: [], arrivedAt: CLOCK.t, hab: place.face.name === "skin" ? "skin" : "cut" }, extra); S.bodies.push(b); return b; }
function newCell(b, sp, o, a = rand() * 6.2832) { const c = { sp, o, a, m: 1 + 0.6 * rand(), alive: true, gen: 0, born: CLOCK.t, w: 1, mu: 0, scars: 0, bud: null, id: S.nextId++ }; b.cells.push(c); return c; }
function pickW(W) { let t = 0; for (const k in W) t += W[k]; let x = rand() * t; for (const k in W) { if (x < W[k]) return k; x -= W[k]; } return Object.keys(W)[0]; }
// ---------- a new crumb ----------
// What a fresh crumb carries (assumptions stated):
// - on its skin: bacteria about 1e5 per cm^2 in total on apple peel (most not culturable; culturable counts 1e3-1e5 CFU per cm^2), in aggregates of a
//   few to a few dozen cells (Leveau 2006 and the phyllosphere literature): Pseudomonas, Sphingomonas, Methylobacterium, Pantoea and a few acetic acid
//   bacteria; yeasts about 1e3 per cm^2, mostly Aureobasidium pullulans, with Metschnikowia and Hanseniaspora; mould spores about 1e2 per cm^2.
//   The crumb's skin is about 5e-4 cm^2: about 50 bacteria, about a 40% chance of a yeast, about 3% of a mould spore.
// - inside: about 1e8 bacteria per apple, most in the seeds and stem end (Wassermann et al. 2019, Front. Microbiol. 10:1629); the flesh at a guessed
//   1e5 per g: about 0.7 for this crumb's 7 µg of flesh, on average.
// - from the knife: a few hundred cells per cm^2 of cut face carried from the peel (an assumption): about 1 on this crumb's cut faces.
const PEEL_BAC = { pse: 30, sph: 25, mty: 15, pan: 15, glu: 5, lab: 2 };
function newCrumb(seed) { RNG.s = seed >>> 0 || 1; S.seed = seed; S.bodies.length = 0; S.log.length = 0; CLOCK.t = 0; S.Ts = SET.T;
  for (const c of CS) { c.W = c.Dm * X0; c.X = X0; c.aw = awOf(X0); c.rwc = 1; c.turg = 1; c.B = 0; c.fail = false; c.level = 1; c.s = 1; c.buck = 0; c.sugar = (c.Dm / (1 - WF0)) * 0.11; }
  // the juice squeezed onto the plate: a layer about 4 µm deep of the bottom face's cut cells' sap, spread to about 3 µm
  let Vf = 0; for (const c of CS) Vf += c.Abot * 4e-6; FILMS.W = Vf * RHO_C * WF0; FILMS.S = Vf * RHO_C * 0.11; FILMS.A = Vf / 3e-6; FILMS.rim = FILMS.A * 1e8 / Math.max(1e-6, FILM.per); FILMS.wet = Vf > 0; FILMS.dry = false;
  const skinA = AFRONT * 1e4, cutA = TIS.FACES.filter(F => F.name !== "skin" && F.name !== "bottom").reduce((s, F) => s + F.area, 0) * 1e-8; let msg = [];
  const nAgg = poisson(1e5 * skinA / 15); for (let k = 0; k < nAgg; k++) { const pl = placeOn("skin"); if (!pl) continue; const sp = pickW(PEEL_BAC), n = 3 + Math.floor(-Math.log(1 - rand()) * 12), b = newBody("colony", pl, { origin: "on the skin" }); for (let i = 0; i < n; i++) { const r = 1.3 * Math.sqrt(i + 1), a = i * 2.4; newCell(b, sp, [Math.cos(a) * r, Math.sin(a) * r, 0]); } msg.push(`${n} ${SP[sp].label.split(" (")[0]}`); }
  for (const [sp, dens] of [["aur", 1000], ["mpu", 200], ["han", 100]]) { const n = poisson(dens * skinA); for (let i = 0; i < n; i++) { const pl = placeOn("skin"); if (pl) { const b = newBody("colony", pl, { origin: "on the skin" }); newCell(b, sp, [0, 0, 0]); msg.push(`a yeast (${SP[sp].label})`); } } }
  for (const [sp, dens] of [["pex", 60], ["psp", 30], ["bot", 10]]) { const n = poisson(dens * skinA); for (let i = 0; i < n; i++) { const pl = placeOn("skin"); if (pl) { newBody("mould", pl, mouldInit(sp)); msg.push(`a spore of ${MOULD[sp].label}`); } } }
  const nIn = poisson(1e5 * DRY / (1 - WF0) * 1000 * 0.62); for (let i = 0; i < nIn; i++) { const pl = placeOn("any", { cut: true }); if (pl && pl.face.name !== "skin") { const sp = rand() < 0.5 ? "pan" : "pse", b = newBody("colony", pl, { origin: "from inside the fruit" }); newCell(b, sp, [0, 0, 0]); msg.push(`${SP[sp].label.split(" (")[0]} from inside the fruit`); } }
  const nK = poisson(500 * cutA); for (let i = 0; i < nK; i++) { const pl = placeOn("any", { cut: true }); if (pl && pl.face.name !== "skin") { const sp = rand() < 0.02 ? "aur" : pickW(PEEL_BAC), b = newBody("colony", pl, { origin: "carried by the knife" }); newCell(b, sp, [0, 0, 0]); msg.push(`${SP[sp].label.split(" (")[0]} from the knife`); } }
  logEv(`A new crumb, cut at 09:00. It carries: ${msg.length ? msg.join(", ") : "no microbe at all (likely for a crumb this small)"}.`); countCells(); }
// ---------- arrivals from the air ----------
// Settling onto the crumb's upper face (about 7.6e-8 m^2): particle deposition indoors (as in the glass of water: skin flakes 1.5e4 and mineral grains
// 1.2e4 per m^2 per hour in an occupied home, 1 flake in 10 carrying about 4 bacteria, 1 grain in 20 Bacillus spores), mould spores (household
// Penicillium about 300 per m^3 settling at 0.3 mm/s; Botrytis about 5 per m^3 at 3 mm/s), yeasts about 30 per m^3 at 1 mm/s.
const FLUX = { flake: { per: 1.5e4, label: "a skin flake" }, grain: { per: 1.2e4, label: "a mineral dust grain" }, psp: { per: 300 * 3e-4 * 3600, label: "a household Penicillium spore" }, bot: { per: 5 * 3e-3 * 3600, label: "a Botrytis spore" }, rho: { per: 30 * 1e-3 * 3600, label: "an airborne yeast (Rhodotorula)" }, pex: { per: 0, label: "a blue-mould spore (Penicillium expansum)" } };
const rateOf = k => k === "pex" ? ROOMS[SET.room].pen * 3e-4 * 3600 * ATOP : FLUX[k].per * ATOP * ROOMS[SET.room].k;
const ARR_KINDS = Object.keys(FLUX);
function arrive(k) { const pl = placeOn("top"); if (!pl) return; let b;
  if (k === "flake") { b = newBody("flake", pl, { size: 25 + 15 * rand(), seed: S.nextId }); if (rand() < 0.1) { const n = 1 + poisson(3); for (let i = 0; i < n; i++) newCell(b, "sta", [gauss() * 4, gauss() * 4, 0.6]); } }
  else if (k === "grain") { b = newBody("grain", pl, { size: 8 + 14 * rand(), seed: S.nextId }); if (rand() < 0.05) { const n = 1 + poisson(2); for (let i = 0; i < n; i++) newCell(b, "bac", [gauss() * 2, gauss() * 2, 0]); } }
  else if (k === "rho") { b = newBody("colony", pl, { origin: "from the air" }); newCell(b, "rho", [0, 0, 0]); }
  else b = newBody("mould", pl, mouldInit(k));
  b.origin = b.origin || "from the air"; b.fall = 1; logEv(`Landed on the crumb from the air: ${FLUX[k].label}${b.cells.length ? ` carrying ${b.cells.length} ${SP[b.cells[0].sp].label}` : ""}.`); return b; }
// ---------- breath, cough, sneeze, a fingertip ----------
// Droplets as in the glass of water: talking for a minute about 1,000, a cough about 3,000, a sneeze about 40,000; median 15 µm; a 20° cone; under
// about 25 µm they dry to a third of their width on the way; saliva holds about 1e8 bacteria per mL, a third of them streptococci. The crumb catches
// what crosses its 240 by 220 µm face toward you.
const SPRAY = { talk: { n: 1000, label: "talk for a minute" }, cough: { n: 3000, label: "cough" }, sneeze: { n: 40000, label: "sneeze" } };
function spray(kind, dist) { const sp = SPRAY[kind], A = Math.PI * (dist * Math.tan(20 * Math.PI / 180)) ** 2, pHit = AFRONT / A, k = poisson(sp.n * pHit); const parts = [];
  for (let i = 0; i < k; i++) { let d0 = 0; do { d0 = 15 * Math.exp(0.875 * gauss()); } while (d0 < 1 || d0 > 500); const d = d0 < 25 ? d0 * 0.35 : d0, volMl = Math.PI / 6 * (d0 * 1e-4) ** 3, nb = poisson(1e8 * volMl);
    const pl = placeOn(rand() < 0.6 ? "skin" : "top"); if (!pl) continue; const b = newBody("drop", pl, { size: d, origin: "in a droplet from a mouth", t0: CLOCK.t }); for (let j = 0; j < nb; j++) newCell(b, "str", [gauss() * d * 0.15, gauss() * d * 0.15, 0.4]);
    if (d0 >= 25) { const c = CS[pl.cell]; c.W += Math.PI / 6 * (d * 1e-6) ** 3 * 1000; } parts.push(`${d.toFixed(0)} µm with ${nb} bacteria`); }
  logEv(`You ${sp.label} at ${Math.round(dist * 100)} cm: about ${sp.n.toLocaleString("en-US")} droplets; the crumb's face catches about ${(sp.n * pHit).toPrecision(2)} on average; ${k} landed${k ? `: ${parts.join("; ")}` : ""}.`); return k; }
// A fingertip touching the crumb's top: hands carry about 1e4-1e6 bacteria per cm^2 (staphylococci, micrococci, corynebacteria, sometimes Candida), of
// which a light touch passes on a few percent (here 5%, from transfer studies such as Montville & Schaffner 2003)
function touch() { const n = poisson(1e5 * ATOP * 1e4 * 0.05), parts = {}; for (let i = 0; i < n; i++) { const sp = pickW({ sta: 60, mic: 20, cor: 15, can: 5 }), pl = placeOn("top"); if (!pl) continue; const b = newBody("colony", pl, { origin: "from your fingertip" }); newCell(b, sp, [0, 0, 0]); parts[sp] = (parts[sp] || 0) + 1; }
  FINGER.anim = { t: 0 }; logEv(`You touched the top of the crumb with a fingertip (lightly; it stays where it lies): ${n ? Object.entries(parts).map(([k, v]) => `${v} ${SP[k].label}`).join(", ") : "no cells passed on"}.`); countCells(); }
// Touching it with a bit of a mouldy apple: a sporulating blue-mould lesion carries millions of conidia per cm^2; a dab passes on a few to the crumb's
// top (an estimate)
function dabMould() { const n = 2 + poisson(4); let k = 0; for (let i = 0; i < n; i++) { const pl = placeOn("top"); if (pl) { const b = newBody("mould", pl, mouldInit("pex")); b.origin = "from a mouldy apple"; k++; } } FINGER.anim = { t: 0 }; logEv(`You dabbed the crumb's top with a bit of a mouldy apple: ${k} blue-mould (Penicillium expansum) spores stuck to it. They germinate only if the crumb stays moist (a_w above about 0.83).`); }
// ---------- growth ----------
function sugarPool() { let t = 0; for (const c of CS) if (TIS.CELLS[c.i].cut && c.aw > 0.9) t += c.sugar; return t; }
function takeSugar(ci, kg) { const c = CS[ci], own = Math.min(c.sugar, kg); c.sugar -= own; let rest = kg - own; if (rest <= 0) return; S.need = (S.need || 0) + rest; }
function settleSugar() { const need = S.need || 0; S.need = 0; if (need <= 0) return; const pool = sugarPool(); if (pool <= 0) return; const f = Math.min(1, need / pool); for (const d of CS) if (TIS.CELLS[d.i].cut && d.aw > 0.9) d.sugar -= d.sugar * f; S.pool = pool * (1 - f); }
function habitatOf(b) { if (b.hab === "skin") return { aw: Math.min(SET.rh, 0.995), pH: 5.5, food: SET.rh >= 0.95 ? 0.15 : 0 }; const c = CS[b.cell]; return { aw: c.aw, pH: PH_SAP, food: c.sugar > 1e-16 || (c.aw > 0.9 && (S.pool || 0) > 1e-15) ? 1 : 0 }; }
function muOf(sp, H) { const P = SP[sp]; if (!P.mu) return 0; return P.mu * gT(SET.T, P.T) * gAw(H.aw, P.awMin) * gPH(H.pH, P.pHmin, P.pHopt) * H.food; }
function countCells() { let n = 0; for (const b of S.bodies) for (const c of b.cells) n++; S.nCells = n; }
function growStep(dt) { for (const b of S.bodies) { if (!b.cells.length || b.type === "mould") continue; const H = habitatOf(b);
    for (let i = b.cells.length - 1; i >= 0; i--) { const c = b.cells[i]; if (!c.alive) continue; const P = SP[c.sp]; c.mu = muOf(c.sp, H);
      if (c.mu > 0) { c.m += c.m * c.mu * dt; if (P.kind === "yeast" && c.m > 1.15 && !c.bud) c.bud = { a: P.bud === "bipolar" ? (c.scars % 2 ? Math.PI : 0) : rand() * 6.2832, el: (rand() - 0.5) * 0.8 };
        // sugar used per new cell: yeasts about 600 pg (they ferment, so most sugar goes to ethanol and CO2; juice reaches about 1e8 yeasts per g),
        // bacteria about 100 pg (about 1e9 per g at most); drawn from the cell it sits on, then from the juice of the other cut cells
        const use = c.w * c.m * c.mu * dt * (P.kind === "yeast" ? 600e-12 : 100e-12) * 1e-3; if (b.hab === "cut") takeSugar(b.cell, use);
        if (c.m >= 2) divide(b, c); }
      else { const k = H.aw < P.awMin ? P.dry : H.pH < P.pHmin ? Math.max(P.die, P.acid) : P.die; if (k > 0 && rand() < 1 - Math.exp(-k * dt)) { c.alive = false; c.tDead = CLOCK.t; } } } } }
function divide(b, c) { const P = SP[c.sp]; c.m = 1; c.gen++; c.scars++; const d = { sp: c.sp, a: c.a, m: 1, alive: true, gen: c.gen, born: CLOCK.t, w: c.w, mu: c.mu, scars: 0, bud: null, id: S.nextId++, o: c.o.slice() };
  if (S.nCells >= S.cap) { c.w *= 2; return; }
  if (P.kind === "rod") { const ax = [Math.cos(c.a), Math.sin(c.a)], h = P.L * 0.55; d.o = [c.o[0] + ax[0] * h, c.o[1] + ax[1] * h, c.o[2]]; c.o = [c.o[0] - ax[0] * h, c.o[1] - ax[1] * h, c.o[2]]; d.a = c.a + gauss() * 0.25; c.a += gauss() * 0.25; }
  else if (P.kind === "coccus") { const a = c.sp === "str" ? c.a : rand() * 6.2832; d.o = [c.o[0] + Math.cos(a) * P.r * 2.05, c.o[1] + Math.sin(a) * P.r * 2.05, c.o[2]]; d.a = c.sp === "str" ? c.a : a; }
  else { const bd = c.bud || { a: rand() * 6.2832, el: 0 }, dist = P.r * (1 + 0.85) * (P.L > 2 ? 1.5 : 1); d.o = [c.o[0] + Math.cos(c.a + bd.a) * dist, c.o[1] + Math.sin(c.a + bd.a) * dist, c.o[2] + bd.el * P.r]; d.a = c.a + bd.a; c.bud = null; }
  b.cells.push(d); S.nCells++;
  // a big colony: the daughter is pushed outward from the colony's middle and up (crowded cells pile up, so the colony domes), without relaxing them all
  if (b.cells.length > 160) { const cx = b.cx || 0, cy = b.cy || 0, dx = d.o[0] - cx, dy = d.o[1] - cy, l = Math.hypot(dx, dy) || 1, rr = P.r * (P.kind === "rod" ? 1.6 : 1); d.o[0] += dx / l * rr * 0.6; d.o[1] += dy / l * rr * 0.6; d.o[2] = Math.max(0, d.o[2] + (rand() < 0.35 ? rr * 1.4 : 0)); }
  else relax(b);
  if (b.cells.length % 32 === 0) { let sx = 0, sy = 0; for (const e of b.cells) { sx += e.o[0]; sy += e.o[1]; } b.cx = sx / b.cells.length; b.cy = sy / b.cells.length; } }
// cells push each other apart on the surface; crowded ones are pushed up off it, so colonies dome
function relax(b) { const n = b.cells.length; if (n < 2) return; const iters = n > 300 ? 1 : 3; for (let it = 0; it < iters; it++) for (let i = 0; i < n; i++) { const a = b.cells[i], ra = SP[a.sp].r * (SP[a.sp].kind === "rod" ? 1.6 : 1); for (let j = i + 1; j < n; j++) { const e = b.cells[j], re = SP[e.sp].r * (SP[e.sp].kind === "rod" ? 1.6 : 1), dx = e.o[0] - a.o[0], dy = e.o[1] - a.o[1], dz = e.o[2] - a.o[2], d = Math.hypot(dx, dy, dz) || 1e-6, m = (ra + re) * 0.95 - d; if (m > 0) { const k = m / d * 0.5; a.o[0] -= dx * k; a.o[1] -= dy * k; e.o[0] += dx * k; e.o[1] += dy * k; if (dz === 0 && Math.hypot(dx, dy) < (ra + re) * 0.5) e.o[2] += (ra + re) * 0.5; else { a.o[2] -= dz * k; e.o[2] += dz * k; } a.o[2] = Math.max(0, a.o[2]); e.o[2] = Math.max(0, e.o[2]); } } } }
// ---------- moulds ----------
function mouldInit(sp) { return { sp, state: "dormant", prog: 0, tips: [], segs: [], len: 0, t0: 0, brushes: [], nC: sp === "bot" ? 1 : 1 + Math.floor(rand() * 3) }; }
// how a mould thread follows the crumb's surface: a tip moving off one face folds over the edge onto the next; on the bottom face it goes out onto the
// plate (where the juice film was); where it passes over a cut cell it may grow down into the cell's cup (P. expansum is a wound pathogen)
function onFaces(p) { let worst = null, wv = 0; for (const F of TIS.FACES) { const v = TIS.dot(F.pl.n, p) - F.pl.k; if (v > wv) { wv = v; worst = F; } } return worst; }
function mouldStep(b, dt) { const M = MOULD[b.sp], H = habitatOf(b), gt = gT(SET.T, M.T), ga = gAw(H.aw, M.awMin);
  if (b.state === "dormant" || b.state === "swelling") { if (ga > 0 && gt > 0 && (H.food > 0 || b.hab === "skin" && SET.rh >= 0.95)) { b.prog += dt / (M.tg / (gt * ga)); b.state = b.prog > 0.4 ? "swelling" : "dormant"; if (b.prog >= 1) { b.state = "growing"; b.t0 = CLOCK.t; for (let i = 0; i < 2; i++) { const a = rand() * 6.2832, dir = [b.u[0] * Math.cos(a) + b.v[0] * Math.sin(a), b.u[1] * Math.cos(a) + b.v[1] * Math.sin(a), b.u[2] * Math.cos(a) + b.v[2] * Math.sin(a)]; b.tips.push({ p: b.p.slice(), dir, face: b.face, run: 0, inner: -1, done: false }); } logEv(`A ${M.label} spore germinated.`); } } return; }
  const v = M.v * gt * ga * (1 - Math.exp(-(CLOCK.t - b.t0) / 12)); if (v <= 0) return; const nGrow = S.bodies.filter(x => x.type === "mould" && x.state === "growing").length, capSegs = Math.max(120, Math.floor((IS_HEADSET ? 900 : 3000) / Math.max(1, nGrow))); let grown = 0;
  for (const T of [...b.tips]) { if (T.done) continue; let L = v * dt; while (L > 1e-3) { const step = Math.min(L, 5); L -= step; if (b.segs.length >= capSegs) break;
      const q = [T.p[0] + T.dir[0] * step, T.p[1] + T.dir[1] * step, T.p[2] + T.dir[2] * step];
      if (T.inner >= 0) { const C = TIS.CELLS[T.inner]; if (TIS.F(C, q, TIS.wallOf(C)) > 0 || !TIS.inCrumb(q)) { T.done = true; break; } }
      else { const F = onFaces(q); if (F && F !== T.face) { const n = F.pl.n, nf = T.face.pl.n, dv = TIS.dot(n, q) - F.pl.k; q[0] -= n[0] * dv; q[1] -= n[1] * dv; q[2] -= n[2] * dv; const e = TIS.nz([nf[1] * n[2] - nf[2] * n[1], nf[2] * n[0] - nf[0] * n[2], nf[0] * n[1] - nf[1] * n[0]]), de = TIS.dot(T.dir, e), dn = Math.max(0.2, TIS.dot(T.dir, n)), inw = [-nf[0] + n[0] * TIS.dot(nf, n), -nf[1] + n[1] * TIS.dot(nf, n), -nf[2] + n[2] * TIS.dot(nf, n)], il = Math.hypot(...inw) || 1;
          T.dir = TIS.nz([e[0] * de + inw[0] / il * dn, e[1] * de + inw[1] / il * dn, e[2] * de + inw[2] / il * dn]); T.face = F; if (F.name === "bottom") { T.done = true; } }
        T.dir = TIS.nz([T.dir[0] + gauss() * 0.05, T.dir[1] + gauss() * 0.05, T.dir[2] + gauss() * 0.05]); const nn = T.face.pl.n, dd = TIS.dot(T.dir, nn); T.dir = TIS.nz([T.dir[0] - nn[0] * dd, T.dir[1] - nn[1] * dd, T.dir[2] - nn[2] * dd]); }
      b.segs.push({ a: T.p.slice(), b: q.slice(), t: CLOCK.t, cell: TIS.cellAt(q), face: T.face, inner: T.inner }); T.p = q; T.run += step; grown += step;
      if (T.inner < 0 && T.face.name !== "skin" && rand() < step / 60) { const ci = TIS.cellAt([q[0] - T.face.pl.n[0] * 2, q[1] - T.face.pl.n[1] * 2, q[2] - T.face.pl.n[2] * 2]); if (ci >= 0 && TIS.CELLS[ci].cut) { const nn = T.face.pl.n; b.tips.push({ p: q.slice(), dir: TIS.nz([-nn[0] + gauss() * 0.4, -nn[1] + gauss() * 0.4, -nn[2] + gauss() * 0.4]), face: T.face, run: 0, inner: ci, done: false }); } }
      if (T.run > 35 && rand() < 0.5) { T.run = 0; const s = rand() < 0.5 ? 1 : -1, nn = T.inner >= 0 ? TIS.nz([gauss(), gauss(), gauss()]) : T.face.pl.n, cr = [nn[1] * T.dir[2] - nn[2] * T.dir[1], nn[2] * T.dir[0] - nn[0] * T.dir[2], nn[0] * T.dir[1] - nn[1] * T.dir[0]], ang = 0.6 + 0.5 * rand();
        b.tips.push({ p: q.slice(), dir: TIS.nz([T.dir[0] * Math.cos(ang) + cr[0] * s * Math.sin(ang), T.dir[1] * Math.cos(ang) + cr[1] * s * Math.sin(ang), T.dir[2] * Math.cos(ang) + cr[2] * s * Math.sin(ang)]), face: T.face, run: 0, inner: T.inner, done: false }); } } }
  b.len += grown; if (b.hab === "cut") takeSugar(b.cell, grown * 3e-12 * 1e-3);
  // spore stalks (conidiophores) after about two days of growth at 20 °C (sooner when warmer), from the older threads on the outer faces; drawn up to
  // 85 µm (real ones of P. expansum are 200-500 µm long: shortened here to stay under a 10 ft ceiling)
  const age = (CLOCK.t - b.t0) * Math.max(0.2, gt); if (age > 48 && H.aw >= 0.9 && b.brushes.length < (IS_HEADSET ? 6 : 16) && rand() < dt * 0.4) { const s = b.segs[Math.floor(rand() * b.segs.length * 0.7)]; if (s && s.inner < 0 && s.face.name !== "bottom") { const n = s.face.pl.n, base = TIS.toW(s.b[0], s.b[1], s.b[2]); const maxH = n[2] > 0.5 ? Math.min(M.stalk, (2.95 - base.y) / UM) : M.stalk; b.brushes.push({ p: s.b.slice(), n: n.slice(), t: CLOCK.t, H: maxH, seed: S.nextId++ }); if (b.brushes.length === 1) logEv(`The ${M.label} began raising spore stalks.`); } } }
// ---------- one step of the whole simulation ----------
const PERF = { budget: IS_HEADSET ? 12 : 22, ema: 1 };
function advance(dtH) { const t0 = performance.now(); let left = dtH * 3600;
  while (left > 1e-9) { const h = Math.min(left, waterDt()); waterStep(h); cellStateStep(h); left -= h;
    // growth and arrivals in steps of at most 10 minutes of simulated time (accumulated)
    S.tW += h; if (S.tW >= 600 || left <= 1e-9) { simStepH(S.tW / 3600); S.tW = 0; }
    CLOCK.t += h / 3600; if (performance.now() - t0 > PERF.budget) break; }
  const done = dtH * 3600 - Math.max(0, left); PERF.ema = PERF.ema * 0.9 + 0.1 * (dtH > 0 ? done / (dtH * 3600) : 1); }
function simStepH(dt) { if (dt <= 0) return; S.lastStep = performance.now(); for (const k of ARR_KINDS) { const n = poisson(rateOf(k) * dt); for (let i = 0; i < n; i++) arrive(k); }
  S.pool = sugarPool(); growStep(dt); for (const b of S.bodies) if (b.type === "mould") mouldStep(b, dt); settleSugar();
  // the juice film on the plate: wet until its water is gone; then a sticky sugar film
  if (FILMS.wet && FILMS.W < FILMS.S) { FILMS.wet = false; FILMS.dry = true; logEv(`The juice round the crumb's foot has dried to a sticky syrup of sugars and malic acid (it holds water in balance with the room, a_w ${filmAw().toFixed(2)}).`); }
  if (FILMS.dry && FILMS.W > 2 * FILMS.S) { FILMS.dry = false; FILMS.wet = true; }
  // dead cells stay (on a dry crumb nothing breaks them down)
  countCells(); }

// ---------- the licence's starting microbes: what a cut, handled apple typically carries onto its cut face (yeasts of the fruit's skin, vinegar and lactic
// bacteria, and a few spores of blue mould, Penicillium expansum, the commonest rot of stored apples), placed on the crumb's cut faces ----------
function licenceSeed() { if (!SET.licence) return; const put = (sp, n, why) => { for (let i = 0; i < n; i++) { const pl = placeOn("any", { cut: true }); if (!pl) continue; const b = newBody("colony", pl, { origin: why }); newCell(b, sp, [0, 0, 0]); } };
  put("han", 2, "from the apple's skin, on the knife"); put("mpu", 1, "from the apple's skin, on the knife"); put("glu", 2, "from the apple's skin, on the knife"); put("lab", 1, "from the apple's skin, on the knife");
  for (let i = 0; i < 2; i++) { const pl = placeOn("any", { cut: true }); if (pl) { const b = newBody("mould", pl, mouldInit("pex")); b.origin = "a spore from the apple's skin"; } }
  logEv("Licence: kept moist like the cut face of a whole slice; starting with yeasts, vinegar and lactic bacteria and two blue-mould spores, as a cut apple carries."); }
{ const nc0 = newCrumb; newCrumb = function (seed) { nc0(seed); licenceSeed(); }; }
// ---------- drawing the state each frame ----------
// where a point of the tissue (µm) is now, in the plate's coordinates (m): the crumb shrinks about its foot as it dries, and each cell shrinks about its
// own centre by its own loss of water
const _w = V3(), _c2 = V3();
function deformW(ci, p, out = V3()) { TIS.toW(p[0], p[1], p[2], _w); if (ci < 0) return out.copy(_w); const c = CW[ci], s = CS[ci].s, sg = TISU.uSg.value; return out.set(CG.x + (c.x - CG.x) * sg + (_w.x - c.x) * s, CG.y + (c.y - CG.y) * sg + (_w.y - c.y) * s, CG.z + (c.z - CG.z) * sg + (_w.z - c.z) * s); }
const tv2w = (v, out = V3()) => out.set(-v[0], v[2], v[1]);
const LIVEV = { stream: 0 };
const DRAW = (() => { const meshes = new Map(), _p = V3(), _a = V3(), _b = V3(), _n = V3(), _u = V3(), _v = V3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), UP = V3(0, 1, 0);
  function tissueState() { let sv = 0, sw = 0; for (const c of CS) { const C = TIS.CELLS[c.i]; sv += c.s ** 3 * c.vol; sw += c.vol; setState(c.i, 0, CW[c.i].x, CW[c.i].y, CW[c.i].z, c.s); setState(c.i, 1, c.buck, c.B, C.cut ? 1 : 0, c.level); setState(c.i, 3, C.kind, c.fail ? 1 : 0, 0, 0); }
    TISU.uSg.value = Math.cbrt(sv / Math.max(1e-30, sw)); STATE.tex.needsUpdate = true; const sg = TISU.uSg.value; SKIN.matrixAutoUpdate = false; SKIN.matrixWorldNeedsUpdate = true; SKIN.matrix.makeTranslation(CG.x, CG.y, CG.z).multiply(new THREE.Matrix4().makeScale(sg, sg, sg)).multiply(new THREE.Matrix4().makeTranslation(-CG.x, -CG.y, -CG.z));
    SAP.update(ci => CS[ci].level); const rimM = FILMS.rim * (FILMS.wet ? 1 : 1) / 1, wet = FILMS.wet ? clampN(FILMS.W / (FILMS.S * 8), 0, 1) : 0; FILM.set(rimM, wet, FILMS.dry); }
  // the organelles: carried round by cytoplasmic streaming (about 2 µm/s) while the cell is turgid and alive
  let lastT = 0;
  function organelles() { const dts = Math.max(0, (CLOCK.t - lastT) * 3600); lastT = CLOCK.t; ORG.begin(); const P = [0, 0, 0];
    for (const o of ORGS.list) { const c = CS[o.ci], C = TIS.CELLS[o.ci]; if (c.rwc < 0.5) continue; const on = c.turg > 0.3 && !c.fail ? 1 : 0, R = C.ext * 0.6; if (o.kind !== "nucleus") o.ph0 += o.dirn * on * (2 / R) * Math.min(dts, 3600);
      const ca = Math.cos(o.ph0), sa = Math.sin(o.ph0), ax = o.ax, u0 = o.u0, cr = [ax[1] * u0[2] - ax[2] * u0[1], ax[2] * u0[0] - ax[0] * u0[2], ax[0] * u0[1] - ax[1] * u0[0]], u = [u0[0] * ca + cr[0] * sa, u0[1] * ca + cr[1] * sa, u0[2] * ca + cr[2] * sa];
      const r = ORGS.radiusAt(o.ci, u) - o.r * (o.kind === "nucleus" ? 0.55 : 0.4); P[0] = C.c[0] + u[0] * r; P[1] = C.c[1] + u[1] * r; P[2] = C.c[2] + u[2] * r; deformW(o.ci, P, _p);
      const t = [ax[1] * u[2] - ax[2] * u[1], ax[2] * u[0] - ax[0] * u[2], ax[0] * u[1] - ax[1] * u[0]]; tv2w(t, _a); const br = 1 - 0.5 * c.B;
      if (o.kind === "nucleus") { tv2w(u, _n); ORG.add(_p, _n, o.r * UM * c.s, -0.35, o.col[0] * br, o.col[1] * br, o.col[2] * br, o.seed, 0); }
      else ORG.add(_p, _a, o.r * UM, o.L, o.col[0] * br, o.col[1] * br, o.col[2] * br, o.seed, o.kind === "plastid" ? 2 : 0); }
    ORG.end(); }
  // the microbes, moulds and particles
  function bodyBase(b, out) { deformW(b.cell, b.p, out); return out; }
  const SC = { n: 0 };
  function mesh(key, make) { let m = meshes.get(key); if (!m) { m = make(); LIFE.add(m); meshes.set(key, m); } m.userData.seen = frame; return m; }
  function drawBodies() { CELLS.begin(); SC.n = 0; const sg = TISU.uSg.value;
    for (const b of S.bodies) { bodyBase(b, _p); tv2w(b.n, _n); tv2w(b.u, _u); tv2w(b.v, _v);
      if (b.type === "flake") { const m = mesh("f" + b.id, () => new THREE.Mesh(flakeGeo(b.seed, b.size), FLAKEM)); m.position.copy(_p).addScaledVector(_n, 0.004); _q.setFromUnitVectors(UP, _n); m.quaternion.copy(_q); }
      if (b.type === "grain") { const m = mesh("g" + b.id, () => new THREE.Mesh(grainGeo(b.seed), GRAINM)); const r = b.size / 2 * UM; m.scale.setScalar(r); m.position.copy(_p).addScaledVector(_n, r * 0.6); }
      if (b.type === "drop") { const age = (CLOCK.t - b.t0) * 3600; if (age < 1.5) { const m = mesh("d" + b.id, () => new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), DROPM)); const r = b.size / 2 * UM, k = clampN(age / 1.5, 0, 1); m.scale.set(r * (1 + k), r * (1 - 0.75 * k), r * (1 + k)); _q.setFromUnitVectors(UP, _n); m.quaternion.copy(_q); m.position.copy(_p).addScaledVector(_n, r * (1 - 0.75 * k) * 0.6); m.material.opacity = 0.28 * (1 - k * 0.7); } }
      if (b.type === "mould") drawMould(b);
      for (const c of b.cells) { const P = SP[c.sp], lift = P.kind === "rod" ? P.r : P.r * (P.kind === "yeast" ? 1.2 : 1); _a.copy(_p).addScaledVector(_u, c.o[0] * UM).addScaledVector(_v, c.o[1] * UM).addScaledVector(_n, (c.o[2] + lift) * UM);
        const dim = c.alive ? 1 : 0.55, col = P.col, ax = _b.copy(_u).multiplyScalar(Math.cos(c.a)).addScaledVector(_v, Math.sin(c.a));
        if (P.kind === "rod") { const L = P.L * (0.75 + 0.5 * (c.m - 1)); if (c.m > 1.8 && c.alive) { const pinch = (c.m - 1.8) / 0.2, half = L / 2, rr = P.r * UM; for (const sgn of [-1, 1]) CELLS.add(_c2.copy(_a).addScaledVector(ax, sgn * (half / 2 + pinch * 0.15) * UM), ax, rr, Math.max(0, half / (2 * P.r) - 1 + (1 - pinch) * 0.35), col[0] * dim, col[1] * dim, col[2] * dim, c.id + (sgn > 0 ? 3 : 0), 0, c.w); } else CELLS.add(_a, ax, P.r * UM, Math.max(0, L / (2 * P.r) - 1), col[0] * dim, col[1] * dim, col[2] * dim, c.id, 0, c.w); }
        else if (P.kind === "coccus") CELLS.add(_a, ax, P.r * UM * (0.92 + 0.12 * (c.m - 1)), c.m > 1.85 ? 0.25 : 0, col[0] * dim, col[1] * dim, col[2] * dim, c.id, 0, c.w);
        else if (P.kind === "spore") CELLS.add(_a, ax, P.r * UM, Math.max(0, P.L / (2 * P.r) - 1), col[0], col[1], col[2], c.id, 1, c.w);
        else { const r = P.r * UM * (c.bud ? 1 : 0.92 + 0.08 * (c.m - 1)); CELLS.add(_a, ax, r, Math.max(0, P.L / (2 * P.r) - 1) * 0.6, col[0] * dim, col[1] * dim, col[2] * dim, c.id, 2, c.w);
          if (c.bud && c.m > 1.05) { const br = P.r * UM * Math.cbrt(Math.max(0.05, c.m - 1)) * 0.95, d = _b.copy(_u).multiplyScalar(Math.cos(c.a + c.bud.a)).addScaledVector(_v, Math.sin(c.a + c.bud.a)).addScaledVector(_n, c.bud.el * 0.5).normalize(), ext = r * (1 + Math.max(0, P.L / (2 * P.r) - 1) * 0.6); CELLS.add(_c2.copy(_a).addScaledVector(d, ext + br * 0.7), d, br, 0, col[0] * dim, col[1] * dim, col[2] * dim, c.id + 7, 2, c.w); } } } }
    CELLS.end(); for (const [k, m] of meshes) if (m.userData.seen !== frame) m.visible = false; else m.visible = true; }
  // a mould: dormant conidia, swelling, then threads following the surfaces (and into the cut cells), then spore stalks with brushes of chains
  const _s0 = V3(), _s1 = V3();
  function drawMould(b) { const M = MOULD[b.sp]; tv2w(b.n, _n); tv2w(b.u, _u);
    if (b.state !== "growing" || b.segs.length < 4) { const sw = 1 + 0.35 * clampN((b.prog - 0.4) / 0.6, 0, 1); for (let i = 0; i < b.nC; i++) { _a.copy(_p).addScaledVector(_u, (i - (b.nC - 1) / 2) * M.r * 2.1 * UM).addScaledVector(_n, M.r * UM); CELLS.add(_a, _u, M.r * UM * sw, b.sp === "bot" ? 0.4 : 0.1, M.spore[0] + 0.3, M.spore[1] + 0.2, M.spore[2] + 0.25, b.id + i, 4); } }
    const r = M.hw * UM;
    for (const s of b.segs) { deformW(s.cell, s.a, _s0); deformW(s.cell, s.b, _s1); const L = _s0.distanceTo(_s1); if (L < 1e-6) continue; const f = s.inner >= 0 ? null : s.face.pl.n; if (f) { tv2w(f, _n); _s0.addScaledVector(_n, r); _s1.addScaledVector(_n, r); } _a.addVectors(_s0, _s1).multiplyScalar(0.5); _b.subVectors(_s1, _s0).normalize(); CELLS.add(_a, _b, r, L / (2 * r) * 1.05, M.col[0], M.col[1], M.col[2], s.t * 1000 | 0, 3, 1); }
    for (const br of b.brushes) { const age = CLOCK.t - br.t, H = br.H * sstep(age, 0, 14), base = deformW(TIS.cellAt(br.p), br.p, V3()); tv2w(br.n, _n); const sr = (b.sp === "bot" ? 7 : 1.6) * UM; if (H < 2) continue;
      _a.copy(base).addScaledVector(_n, H * UM / 2); CELLS.add(_a, _n, sr, H * UM / (2 * sr), M.col[0], M.col[1], M.col[2], br.seed, 3, 1); const apex = base.clone().addScaledVector(_n, H * UM); if (age < 14) continue;
      const nCh = Math.min(15, Math.floor((age - 14) * (b.sp === "bot" ? 1 : 0.7))), side = V3(1, 0, 0).cross(_n); if (side.lengthSq() < 1e-4) side.set(0, 0, 1); side.normalize(); const side2 = V3().crossVectors(_n, side);
      for (let mI = 0; mI < 4; mI++) { const ang = mI / 4 * 6.2832 + br.seed, d = V3().copy(_n).addScaledVector(side, Math.cos(ang) * 0.35).addScaledVector(side2, Math.sin(ang) * 0.35).normalize(), mt = apex.clone().addScaledVector(d, 6 * UM); CELLS.add(mt, d, 1.3 * UM, 2.2, M.col[0], M.col[1], M.col[2], br.seed + mI, 3, 1);
        const top = apex.clone().addScaledVector(d, 12 * UM); for (let ph = 0; ph < 3; ph++) { const pa = ang + (ph - 1) * 0.35, dp = V3().copy(_n).addScaledVector(side, Math.cos(pa) * 0.25).addScaledVector(side2, Math.sin(pa) * 0.25).normalize(), pt = top.clone().addScaledVector(dp, 4 * UM); CELLS.add(pt, dp, 0.9 * UM, 2.0, M.col[0], M.col[1], M.col[2], br.seed + mI * 7 + ph, 3, 1);
          const sr2 = (b.sp === "bot" ? 4 : 1.5) * UM; for (let k = 0; k < nCh; k++) { const q = top.clone().addScaledVector(dp, 8 * UM + (k + 0.5) * sr2 * 2.02 + (b.sp === "bot" ? gauss() * 0 : 0)); CELLS.add(q, dp, sr2, b.sp === "bot" ? 0.35 : 0.08, M.spore[0], M.spore[1], M.spore[2], br.seed + k * 13 + ph, 1, 1); } } } } }
  // your fingertip coming down onto the crumb and lifting away (drawn in real time)
  function finger(dt) { const A = FINGER.anim; if (!A) { FINGER.m.visible = false; return; } A.t += dt; const top = TIS.FACES.find(F => F.name === "top"); let cx = 0, cz = 0, cy = 0; for (const q of top.pts) { const w = TIS.toW(q[0], q[1], q[2]); cx += w.x / top.pts.length; cz += w.z / top.pts.length; cy = Math.max(cy, w.y); }
    const t = A.t, yContact = cy * TISU.uSg.value + 0.35 + 0.004, yTop = 2.86, y = t < 0.5 ? lerpN(yTop, yContact, sstep(t, 0, 0.5)) : t < 0.8 ? yContact : lerpN(yContact, yTop, sstep(t, 0.8, 1.4)); FINGER.m.visible = t < 1.4; FINGER.m.position.set(cx, Math.min(y, yTop), cz); if (t >= 1.4) FINGER.anim = null; }
  return { frame(dt) { tissueState(); if (!IS_HEADSET || frame % 2 === 0) organelles(); drawBodies(); finger(dt); TISU.uLight.value = 1; }, meshes }; })();
// ---------- instruments: the readout (a screen panel, or a board beside you in the headset), the controls, labels and cards ----------
const HTMLP = document.createElement("div"); HTMLP.style.cssText = "position:fixed;left:14px;top:12px;width:450px;z-index:2;background:rgba(6,16,22,.72);border:1px solid rgba(143,240,255,.35);color:#d8f0f6;font:12.5px/1.45 ui-monospace,Menlo,monospace;padding:10px 14px;border-radius:8px;display:none;pointer-events:none"; document.body.appendChild(HTMLP);
const CARD = document.createElement("div"); CARD.style.cssText = "position:fixed;right:14px;top:12px;width:340px;z-index:2;background:rgba(6,16,22,.78);border:1px solid rgba(143,240,255,.5);color:#d8f0f6;font:13px/1.5 -apple-system,Helvetica,sans-serif;padding:10px 14px;border-radius:8px;display:none"; document.body.appendChild(CARD);
const BAR = document.createElement("div"); BAR.style.cssText = "position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:4;display:none;gap:6px;flex-wrap:wrap;justify-content:center;max-width:96vw"; document.body.appendChild(BAR);
const cycle = (arr, v) => arr[(arr.indexOf(v) + 1) % arr.length];
const ACTIONS = [
  ["½×", () => setSpeed(CLOCK.k - 1)], ["2×", () => setSpeed(CLOCK.k + 1)], ["pause", () => { CLOCK.on = !CLOCK.on; }],
  ["humidity", () => { SET.rh = cycle(RHS, SET.rh); logEv(`Room humidity set to ${Math.round(SET.rh * 100)}% RH.`); }],
  ["temperature", () => { SET.T = cycle(TEMPS, SET.T); logEv(`Temperature set to ${SET.T} °C${SET.T === 5 ? " (a fridge)" : ""}.`); }],
  ["room", () => { SET.room = cycle(Object.keys(ROOMS), SET.room); logEv(`Room: ${ROOMS[SET.room].name}.`); }],
  ["talk 1 min · 30 cm", () => spray("talk", 0.3)], ["cough · 30 cm", () => spray("cough", 0.3)], ["sneeze · 30 cm", () => spray("sneeze", 0.3)], ["sneeze · 5 cm", () => spray("sneeze", 0.05)],
  ["licence: on", () => { SET.licence = !SET.licence; logEv(SET.licence ? "Licence on: the crumb is kept moist like the cut face of a whole slice." : "Licence off: a true lone crumb; at room humidity it dries in minutes."); newCrumb((Math.random() * 4e9) >>> 0); }], ["touch it", () => touch()], ["dab with mouldy apple", () => dabMould()], ["new crumb", () => newCrumb((Math.random() * 4e9) >>> 0)], ["labels", () => { VIEW.labels = !VIEW.labels; }] ];
const actLabel = (a, i) => a[0].startsWith("licence") ? `licence: ${SET.licence ? "ON (kept moist)" : "OFF (true crumb)"}` : i === 2 ? (CLOCK.on ? "pause" : "run") : i === 3 ? `HUMIDITY ${Math.round(SET.rh * 100)}% (tap to change)` : i === 4 ? `${SET.T} °C` : i === 5 ? `room: ${ROOMS[SET.room].name}` : a[0];
ACTIONS.forEach((a, i) => { const bt = document.createElement("button"); bt.style.cssText = "padding:7px 11px;font:600 12.5px -apple-system,sans-serif;border:1px solid rgba(143,240,255,.55);border-radius:7px;background:rgba(6,22,30,.85);color:#c8f4ff;cursor:pointer"; bt.onclick = e => { e.stopPropagation(); a[1](); }; BAR.appendChild(bt); });
function setSpeed(k) { CLOCK.k = clampN(k, CLOCK.K0, CLOCK.K1); say(`Speed ${speedWords()}`, 2); }
function census() { const C = {}, add = (k, n, dead) => { const e = C[k] || (C[k] = { a: 0, d: 0 }); if (dead) e.d += n; else e.a += n; };
  for (const b of S.bodies) { for (const c of b.cells) add(SP[c.sp].label.split(" (")[0], c.w, !c.alive); if (b.type === "mould") add(`${MOULD[b.sp].label.split(" (")[0]}${b.state === "growing" ? " (growing)" : " (spore)"}`, 1, false); if (b.type === "flake") add("skin flakes", 1, false); if (b.type === "grain") add("dust grains", 1, false); }
  return C; }
// crumb-wide figures
function crumbStats() { let W = 0, wb = 0, aw = 0, awMin = 1, awMax = 0, n = 0, B = 0, nb = 0, tg = 0, sug = 0, failN = 0; for (const c of CS) { W += c.W; aw += c.aw * c.vol; n += c.vol; awMin = Math.min(awMin, c.aw); awMax = Math.max(awMax, c.aw); if (TIS.CELLS[c.i].cut) { B += c.B; nb++; sug += c.sugar; } else tg += c.turg; if (c.fail) failN++; }
  const whole = CS.length - nb; return { wf: W / (W + DRY), aw: aw / n, awMin, awMax, BI: nb ? B / nb : 0, turg: whole ? tg / whole : 0, sug, failN, shrink: 1 - TISU.uSg.value ** 3, Wfrac: W / W0 }; }
const perDay = () => { let r = 0; for (const k of ARR_KINDS) r += rateOf(k); return r * 24; };
function readout() { const C = census(), st = crumbStats(), L = [];
  L.push(`<b style="color:#fff1c8;font:600 14px Georgia,serif">A crumb of apple · 10,000 times life size</b>`);
  L.push(`<span style="color:#8ff0ff">${clockWords(CLOCK.t)}</span> · ${ageWords(CLOCK.t)} since it was cut`);
  L.push(`speed ${speedWords()}${CLOCK.on ? "" : " · PAUSED"}${CLOCK.on && PERF.ema < 0.95 ? ` · <span style="color:#ffb080">computing limit: reaching ×${fmtInt(speedOf() * PERF.ema)}</span>` : ""}`);
  L.push(`room ${SET.T} °C, ${Math.round(SET.rh * 100)}% RH (${ROOMS[SET.room].name}) · crumb surface ${S.Ts.toFixed(2)} °C`);
  L.push(`crumb 320 × 240 × 220 µm · ${(W0 + DRY) * 1e9 < 1000 ? ((W0 + DRY) * 1e9).toFixed(1) : ""} µg fresh · ${TIS.CELLS.length} cells (${TIS.CELLS.filter(c => c.cut).length} cut open)`);
  L.push(`water ${(st.wf * 100).toFixed(1)}% of its weight (${(st.Wfrac * 100).toFixed(0)}% of what it had) · ${S.evap >= 0 ? "losing" : "taking up"} ${(Math.abs(S.evap) * 1e12).toFixed(2)} ng/s`);
  L.push(`water activity a_w ${st.aw.toFixed(3)} (cells ${st.awMin.toFixed(2)}-${st.awMax.toFixed(2)}) · in balance with the room at ${SET.rh.toFixed(2)}`);
  L.push(`turgor of the whole cells ${(st.turg * P0).toFixed(2)} MPa · shrunk ${(st.shrink * 100).toFixed(0)}% in volume · membranes failed in ${st.failN} cells`);
  L.push(`browning of the cut cells ${(st.BI * 100).toFixed(0)}% · sugar left in the cut cells ${(st.sug * 1e12).toFixed(0)} ng · juice round its foot: ${FILMS.wet ? "wet" : FILMS.dry ? "dried to a sugar film" : "none"}`);
  const awc = crumbStats().aw, wet = CS.filter(c => TIS.CELLS[c.i].cut).reduce((m, c) => Math.max(m, c.aw), 0);
  L.push(`<span style="color:#ffd8a0">can things grow?</span> ${wet >= 0.93 ? "moist enough for yeasts and acid-tolerant bacteria" : wet >= 0.89 ? `too dry for bacteria (a_w ${wet.toFixed(2)}, they need 0.93+); yeasts just` : `too dry for bacteria (a_w ${wet.toFixed(2)}, they need 0.93+) and yeasts (0.89+)`}${wet >= 0.83 ? "; moist enough for blue mould" : `; too dry for mould (blue mould needs 0.83+)`}`);
  if (SET.licence) L.push(`<span style="color:#9ff0c0">licence taken: the crumb is kept moist, as the inside of a whole slice keeps its cut face moist; a real crumb this small dries in minutes and nothing grows on it (switch licence off to see that)</span>`);
  else if (SET.rh < 0.9) L.push(`<span style="color:#ffd8a0">at ${Math.round(SET.rh * 100)}% RH a crumb this small dries in minutes, so nothing can grow on it: set HUMIDITY to 95-98% to watch mould and yeasts grow.</span>`);
  L.push(`expected arrivals from the air: ${perDay().toPrecision(2)} per day`);
  const ks = Object.keys(C); L.push(`<span style="color:#ffd8a0">on the crumb:</span> ${ks.length ? ks.map(k => `${k} ${fmtInt(C[k].a)}${C[k].d ? ` (+${fmtInt(C[k].d)} dead)` : ""}`).join(" · ") : "no microbe"}`);
  L.push(`<span style="color:#ffd8a0">log:</span>`); for (const e of S.log.slice(0, renderer.xr.isPresenting ? 3 : 6)) L.push(`<span style="color:#8ff0ff">${clockWords(e.t).replace("day ", "d")}</span> ${e.s}`);
  return L; }
const PANEL = (() => { const c = document.createElement("canvas"); c.width = 1024; c.height = 1400; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.629), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false })); m.visible = false; scene.add(m); return { c, t, m, g: c.getContext("2d"), btns: [] }; })();
let uiT = 0;
function drawUI(dt) { if ((uiT -= dt) > 0) return; uiT = 0.25; const L = readout(); HTMLP.innerHTML = L.join("<br>"); [...BAR.children].forEach((bt, i) => bt.textContent = actLabel(ACTIONS[i], i)); drawCard();
  if (!renderer.xr.isPresenting) return; const CL = cardLines(); if (CL) { L.push(`<span style="color:#ffd8a0">picked:</span>`); for (const x of CL) L.push(x); } const g = PANEL.g, W = 1024, H = 1400; g.clearRect(0, 0, W, H); g.fillStyle = "rgba(6,16,22,0.86)"; g.beginPath(); g.roundRect(0, 0, W, H, 26); g.fill(); g.strokeStyle = "rgba(143,240,255,0.55)"; g.lineWidth = 3; g.stroke();
  let y = 56; g.font = "25px Menlo, monospace"; for (const l of L) { const plain = l.replace(/<[^>]+>/g, ""); g.fillStyle = l.includes("#8ff0ff") ? "#8ff0ff" : l.includes("#ffd8a0") ? "#ffd8a0" : "#d8f0f6"; if (l.includes("Georgia")) { g.font = "italic 600 34px Georgia"; g.fillStyle = "#fff1c8"; } y = wrapText(g, plain, 30, y, W - 60, 32); g.font = "25px Menlo, monospace"; if (y > 1000) break; }
  PANEL.btns = []; let bx = 30, by = 1040; g.font = "600 24px -apple-system, Helvetica"; ACTIONS.forEach((a, i) => { const s = actLabel(a, i), w = g.measureText(s).width + 28; if (bx + w > W - 30) { bx = 30; by += 62; } g.fillStyle = "rgba(6,30,40,0.95)"; g.strokeStyle = "#8ff0ff"; g.lineWidth = 2; g.beginPath(); g.roundRect(bx, by, w, 50, 10); g.fill(); g.stroke(); g.fillStyle = "#c8f4ff"; g.fillText(s, bx + 14, by + 34); PANEL.btns.push({ x: bx, y: by, w, h: 50, i }); bx += w + 10; });
  g.fillStyle = "rgba(200,240,255,0.6)"; g.font = "22px -apple-system, Helvetica"; g.fillText("left stick ← →: half / double speed · A: pause · B: labels · trigger: press a button, or pick something", 30, H - 24, W - 60); PANEL.t.needsUpdate = true; }
// ---------- what the HUD can name: the parts of the apple, the plate, and everything on the crumb ----------
// each anatomical target: a name, what it is, a function giving its place now (plate coordinates), and lines for its card
const ANAT = (() => { const L = [], cells = TIS.CELLS, wholeFlesh = cells.findIndex(C => C.kind === 3 && !C.cut), skinF = TIS.FACES.find(F => F.name === "skin"), topF = TIS.FACES.find(F => F.name === "top");
  const centreOf = F => { const c = [0, 0, 0]; for (const q of F.pts) { c[0] += q[0] / F.pts.length; c[1] += q[1] / F.pts.length; c[2] += q[2] / F.pts.length; } return c; };
  const sc = centreOf(skinF), near = (pred, ref) => { let best = -1, bd = 1e9; cells.forEach((C, i) => { if (!pred(C)) return; const d = Math.hypot(C.c[0] - ref[0], C.c[1] - ref[1], C.c[2] - ref[2]); if (d < bd) { bd = d; best = i; } }); return best; };
  const cellCard = i => () => { const C = cells[i], c = CS[i]; return [`${["epidermis", "hypodermis (collenchyma)", "flesh, near the skin", "flesh (cortex parenchyma)"][C.kind]} · about ${Math.round(C.ext * 1.15)} µm across · ${C.cut ? "cut open by the knife" : "whole"}`,
    `water ${(c.rwc * 100).toFixed(0)}% of fresh · a_w ${c.aw.toFixed(3)} · turgor ${(c.turg * P0).toFixed(2)} MPa${c.fail ? " · membranes failed" : ""}`, `browning ${(c.B * 100).toFixed(0)}%${C.cut ? ` · sap ${(c.level * 100).toFixed(0)}% of its depth` : ""}${TIS.antho(C) > 0.3 ? " · red anthocyanin in its vacuole" : ""}`]; };
  const add = (name, what, posFn, card) => L.push({ name, what, pos: posFn, card });
  add("epicuticular wax", "platelets about 1 µm on the cuticle", () => deformW(-1, [-0.5, sc[1] + 20, sc[2] + 30]), () => ["Wax platelets, about 0.5-1.5 µm across, standing on the cuticle: long-chain alkanes, alcohols and esters, and triterpenoids such as ursolic acid. They scatter light, which is why an apple looks dull until rubbed."]);
  add("cuticle", "cutin and wax, about 14 µm thick", () => deformW(-1, [7, sc[1] - 40, sc[2] - 20]), () => ["The cuticle: cutin (a polyester of hydroxy fatty acids) with waxes in it, about 14 µm thick here (10-30 µm on apples). Water passes through it about a thousand times more slowly than through an open cut."]);
  const ep = near(C => C.kind === 0 && !C.cut, [20, sc[1], sc[2]]); if (ep >= 0) add("epidermal cell", "the skin's outer layer of cells", () => deformW(ep, cells[ep].c), cellCard(ep));
  const hy = near(C => C.kind === 1 && C.layer <= 1 && !C.cut, [55, sc[1] + 30, sc[2] - 30]); if (hy >= 0) add("red hypodermal cell", "anthocyanin in its vacuole", () => deformW(hy, cells[hy].c), cellCard(hy));
  const hy3 = near(C => C.kind === 1 && C.layer === 3 && !C.cut, [110, sc[1] - 40, sc[2] + 40]); if (hy3 >= 0) add("collenchyma cell", "thick-walled, under the skin", () => deformW(hy3, cells[hy3].c), cellCard(hy3));
  if (wholeFlesh >= 0) { const C = cells[wholeFlesh]; add("flesh cell, whole", "cortex parenchyma, mostly vacuole", () => deformW(wholeFlesh, C.c), cellCard(wholeFlesh));
    const nu = ORGS.list.find(o => o.ci === wholeFlesh && o.kind === "nucleus"); if (nu) add("nucleus", "in the thin layer of cytoplasm", () => { const u = nu.u0, r = ORGS.radiusAt(wholeFlesh, u) - nu.r * 0.55; return deformW(wholeFlesh, [C.c[0] + u[0] * r, C.c[1] + u[1] * r, C.c[2] + u[2] * r]); }, () => ["The nucleus of a flesh cell, about 14 µm across, pressed into the thin layer of cytoplasm against the wall: in a ripe apple more than 90% of the cell is vacuole."]);
    add("vacuole", "sap: water, sugars, malic acid", () => deformW(wholeFlesh, [C.c[0] + 20, C.c[1] - 15, C.c[2] + 10]), () => ["The vacuole: most of the cell. Its sap is about 86% water with about 11% sugars (fructose, sucrose, glucose), malic acid (pH about 3.4), and the phenolics (chlorogenic acid, catechins) that brown when they meet the plastids' polyphenol oxidase."]); }
  const cutF = near(C => C.kind === 3 && C.cut && C.cutA[1] > 2000, [215, 0, 110]); if (cutF >= 0) { const pt = SAP.patches.find(p => p.ci === cutF && p.j === 1) || SAP.patches.find(p => p.ci === cutF); if (pt) { add("cut flesh cell", "opened by the knife; its sap stands in it", () => { const v = SAP.mesh.geometry.attributes.position; return deformW(cutF, TIS.fromW(V3(v.getX(pt.base), v.getY(pt.base), v.getZ(pt.base)))); }, cellCard(cutF)); add("cell wall", "cellulose, hemicellulose, pectin; 1-2 µm", () => { const v = SAP.mesh.geometry.attributes.position; return deformW(cutF, TIS.fromW(V3(v.getX(pt.base + 1), v.getY(pt.base + 1) + 0.01, v.getZ(pt.base + 1)))); }, () => ["The wall of a flesh cell: about 1.5 µm of cellulose microfibrils in hemicellulose and pectin; between neighbours, the pectin-rich middle lamella glues them. Turgor presses the cell against it; without water it buckles."]); } }
  // an air space: a corner of a flesh cell's polyhedron inside the crumb (where cells meet, rounding leaves room)
  if (wholeFlesh >= 0) { const C = cells[wholeFlesh]; let pick = null; for (const F of C.faces) for (const q of F.pts) if (TIS.inCrumb(q, -5) && (!pick || q[2] > pick[2])) pick = q; if (pick) add("air space", "between the cells: 20-25% of apple flesh", () => deformW(wholeFlesh, pick), () => ["An air space where cells meet. Apple flesh is about 20-25% air by volume (Harker & Hallett 1992), which is why apples float and why their flesh is white: light scatters at every wall."]); }
  add("juice film", "sap squeezed out round its foot", () => { const v = FILM.mesh.geometry.attributes.position; return V3(v.getX(17), 0.002, v.getZ(17)).lerp(FILM.centre, 0.04); }, () => [FILMS.wet ? "Juice from the cells cut on the bottom face, spread a few µm thick round its foot." : "The juice has dried: a sticky film of sugars and malic acid (fructose won't crystallize; it stays a syrup)."]);
  return L; })();
// ---------- labels: the HUD names what is around you, in front first ----------
const SEL = { b: null, a: null };
function bodyText(b) { const live = b.cells.filter(c => c.alive), nC = b.cells.reduce((s, c) => s + c.w, 0), c0 = live[0] || b.cells[0];
  if (b.type === "colony" && c0) { const P = SP[c0.sp], n = nC === 1 ? "1 cell" : `${fmtInt(nC)} cells`; return `${P.label} · ${n}${live.length ? "" : ", dead"}`; }
  if (b.type === "drop") return `droplet from a mouth: ${b.size.toFixed(0)} µm · ${b.cells.length} bacteria`;
  if (b.type === "flake") return `skin flake: ${b.size.toFixed(0)} µm${b.cells.length ? ` · ${live.length} Staphylococcus alive` : ""}`;
  if (b.type === "grain") return `mineral dust grain: ${b.size.toFixed(0)} µm${b.cells.length ? ` · ${b.cells.length} Bacillus spores` : ""}`;
  if (b.type === "mould") { const M = MOULD[b.sp]; return b.state === "growing" ? `${M.label}: ${(b.len / 1000).toFixed(2)} mm of threads` : `${M.label}: ${b.nC > 1 ? `${b.nC} spores` : "a spore"}${b.state === "swelling" ? ", swelling" : ", dormant"}`; }
  return b.type; }
const _wp = V3();
function anchorOf(b, out) { deformW(b.cell, b.p, out); tv2w(b.n, _wp); out.addScaledVector(_wp, 0.02); return GLW.localToWorld(out); }
function updateLabels() { if (!VIEW.labels) { LBL.hide(); return; } const cam = camera.getWorldPosition(V3()), fwd = V3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())), cand = [];
  for (const b of S.bodies) { if (b.type === "drop" && (CLOCK.t - b.t0) * 3600 > 30 && !b.cells.length) continue; const at = anchorOf(b, V3()), d = at.distanceTo(cam), dir = at.clone().sub(cam).normalize(); if (dir.dot(fwd) < 0.75 || (d > 2.2 && b !== SEL.b && b.type !== "mould")) continue; cand.push({ text: bodyText(b), at, s: d * (b === SEL.b ? 0 : 1) - 0.3 }); }
  for (const A of ANAT) { const at = GLW.localToWorld(A.pos()), d = at.distanceTo(cam), dir = at.clone().sub(cam).normalize(); if (dir.dot(fwd) < 0.72) continue; cand.push({ text: `${A.name} (${A.what})`, at, s: d * (A === SEL.a ? 0 : 1) + 0.4 }); }
  cand.sort((p, q) => p.s - q.s); const items = [], up = V3(0, 1, 0);
  for (const c of cand.slice(0, 5)) { const out = c.at.clone().sub(GLW.localToWorld(CG.clone())).setY(0); if (out.lengthSq() < 1e-6) out.set(1, 0, 0); out.normalize(); const k = items.length, dC = Math.max(0.15, c.at.distanceTo(cam)), pos = c.at.clone().addScaledVector(out, dC * (0.06 + 0.03 * (k % 3))).addScaledVector(up, dC * (0.05 + 0.06 * k)); items.push({ text: c.text, at: c.at, pos }); }
  LBL.show(items); }
function pickRay(o, d) { let best = null, bd = 1e9, bestA = null; for (const b of S.bodies) { const at = anchorOf(b, V3()), v = at.clone().sub(o), t = v.dot(d); if (t < 0.05) continue; const miss = v.addScaledVector(d, -t).length(); if (miss < 0.03 + t * 0.02 && t < bd) { bd = t; best = b; bestA = null; } }
  for (const A of ANAT) { const at = GLW.localToWorld(A.pos()), v = at.clone().sub(o), t = v.dot(d); if (t < 0.05) continue; const miss = v.addScaledVector(d, -t).length(); if (miss < 0.05 + t * 0.025 && t < bd) { bd = t; bestA = A; best = null; } }
  SEL.b = best; SEL.a = bestA; drawCard(); return best || bestA; }
function cardLines() { if (SEL.a) return [SEL.a.name, ...SEL.a.card()]; const b = SEL.b; if (!b || !S.bodies.includes(b)) { SEL.b = null; return null; } const L = [bodyText(b), `${b.origin || ""} · arrived ${ageWords(Math.max(0, CLOCK.t - b.arrivedAt))} ago · on the ${b.face.name === "skin" ? "skin" : b.face.name + " cut face"}`];
  const H = habitatOf(b); L.push(`where it is: a_w ${H.aw.toFixed(3)} · pH ${H.pH.toFixed(1)} · ${H.food ? "sugar to hand" : "no food"}`);
  const c = b.cells.find(x => x.alive) || b.cells[0]; if (c) { const P = SP[c.sp]; L.push(`cell: ${P.label} · ${c.alive ? (c.mu > 1e-5 ? "growing" : "not growing") : "dead"} · ${P.kind === "rod" ? `${(2 * P.r).toFixed(1)} × ${P.L.toFixed(1)} µm` : `${(2 * P.r).toFixed(1)} µm`} · generation ${c.gen}`);
    L.push(c.mu > 1e-5 ? `doubling time now ${(Math.LN2 / c.mu).toFixed(1)} h (at best ${(Math.LN2 / P.mu).toFixed(1)} h)` : P.mu ? `cannot grow here: ${H.aw < P.awMin ? `too dry (needs a_w ${P.awMin})` : H.pH < P.pHmin ? `too acid (needs pH ${P.pHmin})` : !H.food ? "no food" : gT(SET.T, P.T) <= 0 ? "too cold or hot" : "conditions"}` : "a dormant spore"); }
  if (b.type === "mould") { const M = MOULD[b.sp]; L.push(b.state === "growing" ? `${b.tips.filter(t => !t.done).length} growing tips · ${b.segs.filter(s => s.inner >= 0).length * 5} µm of thread inside cut cells · ${b.brushes.length} spore stalks` : `germination ${(b.prog * 100).toFixed(0)}% · needs a_w above ${M.awMin}; at best about ${M.tg} h at its optimum`); }
  return L; }
function drawCard() { const L = cardLines(); if (!L) { CARD.style.display = "none"; return; } CARD.style.display = renderer.xr.isPresenting ? "none" : "block"; CARD.innerHTML = `<div style="color:#fff1c8;font:italic 600 17px Georgia,serif;margin-bottom:4px">${L[0]}</div>` + L.slice(1).map(s => `<div>${s}</div>`).join("") + `<div style="color:rgba(200,240,255,.55);font-size:11px;margin-top:6px">click elsewhere to close</div>`; }
// ---------- mixed reality: the crumb lies on your floor about 2.6 m in front of you, skin toward you; the instrument board to your left ----------
const MRS = { on: false, placed: false };
function placeInRoom() { const head = camera.getWorldPosition(V3()), f = V3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize(); GLW.position.set(head.x + f.x * 3.4, 0, head.z + f.z * 3.4); GLW.rotation.set(0, Math.atan2(f.x, f.z) + Math.PI / 2, 0); MRS.placed = true; placePanel(); }
function placePanel() { const head = camera.getWorldPosition(V3()), f = V3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize(), side = V3(f.z, 0, -f.x); PANEL.m.position.copy(head).addScaledVector(f, 0.8).addScaledVector(side, 0.62).setY(Math.max(1.0, head.y - 0.2)); PANEL.m.lookAt(head.x, PANEL.m.position.y, head.z); }
// ---------- controls ----------
let started = false, orbit = { yaw: 0.85, pitch: 0.16, dist: 5.6, ty: 1.1 }, drag = null; const keys = {}, prevB = {};
function begin() { if (started) return; started = true; document.getElementById("intro")?.classList.add("gone"); HTMLP.style.display = "block"; BAR.style.display = "flex"; newCrumb((Math.random() * 4e9) >>> 0); say("Space pauses · [ ] or − + halve / double the speed · L labels · click something for its card · drag to walk round, wheel to zoom", 9); }
document.getElementById("intro")?.addEventListener("click", begin);
renderer.domElement.addEventListener("pointerdown", e => { begin(); drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; });
addEventListener("pointermove", e => { if (!drag) return; orbit.yaw -= (e.clientX - drag.x) * 0.005; orbit.pitch = clampN(orbit.pitch + (e.clientY - drag.y) * 0.005, -0.3, 1.45); drag.x = e.clientX; drag.y = e.clientY; });
addEventListener("pointerup", e => { if (drag && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 4 && e.target === renderer.domElement) { const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1), camera); pickRay(rc.ray.origin, rc.ray.direction); } drag = null; });
addEventListener("wheel", e => { orbit.dist = clampN(orbit.dist * (1 + Math.sign(e.deltaY) * 0.08), 0.08, 30); });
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
// ---------- each frame ----------
const clock = new THREE.Clock(); let frame = 0, simMs = 0;
renderer.setAnimationLoop(() => { const dt = Math.min(clock.getDelta(), 0.1); frame++; const vr = renderer.xr.isPresenting;
  // in mixed reality nothing is drawn until the headset reports a standing head, then the crumb is placed in front of you
  GLW.visible = !MRS.on || MRS.placed;
  if (vr) { if (!MRS.placed && camera.getWorldPosition(V3()).y > 0.5) placeInRoom();
    for (const src of renderer.xr.getSession()?.inputSources || []) { const gp = src.gamepad; if (!gp) continue; const a = gp.axes, ax = a.length >= 4 ? a[2] : a[0];
      if (src.handedness === "right") { const bA = gp.buttons[4]?.pressed, bB = gp.buttons[5]?.pressed; if (bA && !prevB.a) CLOCK.on = !CLOCK.on; if (bB && !prevB.b) VIEW.labels = !VIEW.labels; prevB.a = bA; prevB.b = bB; }
      else { if (Math.abs(ax) > 0.6 && !prevB.sp) { setSpeed(CLOCK.k + Math.sign(ax)); prevB.sp = true; } else if (Math.abs(ax) < 0.3) prevB.sp = false; } } }
  else { const tgt = window.FOCUS ? GLW.localToWorld(window.FOCUS.clone()) : GLW.position.clone().add(V3(0, orbit.ty, 0)); camera.position.set(tgt.x + Math.sin(orbit.yaw) * Math.cos(orbit.pitch) * orbit.dist, tgt.y + Math.sin(orbit.pitch) * orbit.dist, tgt.z + Math.cos(orbit.yaw) * Math.cos(orbit.pitch) * orbit.dist); camera.lookAt(tgt); }
  if (started && CLOCK.on) { const t0 = performance.now(); advance(dt * speedOf() / 3600); simMs = performance.now() - t0; }
  DRAW.frame(dt); updateLabels(); drawUI(dt);
  if (msgT > 0) { msgT -= dt; if (msgT <= 0) MSG.style.display = "none"; }
  renderer.render(scene, camera); });
