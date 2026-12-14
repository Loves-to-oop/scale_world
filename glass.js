// glass.js -- a glass of water at 10,000 times life size, in mixed reality on your floor: a drinking glass 244 µm tall (2.44 m here) full of water, and
// what gets into it over three days: one bacterium from the tap, dust with bacterial spores, a skin flake with staphylococci, mould spores, a droplet of
// saliva with streptococci, a yeast, a green alga and an amoeba's cyst; and how each of them reproduces. Built into glass.html by build.py.
//
// Sizes, speeds and ways of dividing are from the microbiology (each says so where it appears); the arrival times are a plausible story, not a measurement.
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
// ---------- the frame: the glass's own coordinates, the time line, the panel, messages ----------
// The glass's coordinates (metres here): its foot stands on the floor at the origin, y up. Everything in the water is placed in these coordinates.
const GLW = new THREE.Group(); scene.add(GLW);
// ---------- the time line: minutes since the glass was filled (at 9:00 in the morning). Each stage registers itself: its span in minutes and its share of
// the slider ----------
const PHASES = [];
function registerPhase(ph) { PHASES.push(ph); PHASES.sort((a, b) => a.m0 - b.m0); if (ph.group && !ph.group.parent) GLW.add(ph.group); }
const PLAY = { p: 0, on: true, si: 2 }, SPEEDS = [0.25, 0.5, 1, 2, 4];
function minutesOf(p) { for (const ph of PHASES) if (p <= ph.p1 + 1e-9) { const f = clampN((p - ph.p0) / (ph.p1 - ph.p0), 0, 1); return ph.pace ? ph.pace(f) : lerpN(ph.m0, ph.m1, f); } const L = PHASES[PHASES.length - 1]; return L ? L.m1 : 0; }
function phaseAt(p) { for (const ph of PHASES) if (p <= ph.p1 + 1e-9) return ph; return PHASES[PHASES.length - 1]; }
const clockWords = m => { const t = 9 * 60 + m, d = Math.floor(t / 1440) + 1, hm = t % 1440, h = Math.floor(hm / 60), mi = Math.floor(hm % 60); return `day ${d}, ${String(h).padStart(2, "0")}:${String(mi).padStart(2, "0")}`; };
const sinceWords = m => m < 1 ? `${(m * 60).toFixed(m < 0.05 ? 3 : 1)} s after filling` : m < 120 ? `${Math.floor(m)} min after filling` : `${Math.floor(m / 60)} h ${String(Math.floor(m % 60)).padStart(2, "0")} min after filling`;
const timeWords = m => `${clockWords(m)} · ${sinceWords(m)}`;
const VIEW = { labels: true };
// ---------- the room: on a screen or in VR a dim floor; in mixed reality your own floor ----------
const LAB = new THREE.Group(); scene.add(LAB); { const fl = new THREE.Mesh(new THREE.CircleGeometry(40, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 1 })); LAB.add(fl); const grid = new THREE.GridHelper(40, 40, 0x2c3138, 0x23272d); grid.position.y = 0.002; LAB.add(grid); }
const BG = new THREE.Color(0x0b0d10); scene.background = BG;
// ---------- the panel: on a screen at the upper left; in the headset a board standing near you ----------
const HTMLP = document.createElement("div"); HTMLP.style.cssText = "position:fixed;left:14px;top:12px;max-width:470px;z-index:2;background:rgba(10,14,20,.86);color:#e8eef4;font:13.5px/1.5 -apple-system,Helvetica,sans-serif;padding:10px 14px;border-radius:12px;display:none"; document.body.appendChild(HTMLP);
const PANEL = (() => { const c = document.createElement("canvas"); c.width = 1024; c.height = 1200; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.492), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false })); m.visible = false; scene.add(m); return { c, t, m, g: c.getContext("2d"), key: "" }; })();
function wrapText(g, txt, x, y, w, lh) { let line = ""; for (const word of txt.split(" ")) { if (g.measureText(line + word).width > w && line) { g.fillText(line, x, y); y += lh; line = ""; } line += word + " "; } g.fillText(line, x, y); return y + lh; }
function drawPanel(st, m) { const key = st.title + "|" + st.text + "|" + Math.round(m * 10) + (st.count || "") + (st.slow || "") + PLAY.on + PLAY.si; if (key === PANEL.key) return; PANEL.key = key;
  HTMLP.innerHTML = `<b style="font-size:16px">${st.title}</b><br><span style="color:#9cc8ff">${timeWords(m)}${st.slow ? " · " + st.slow : ""}</span><br><span style="color:#cfe0f0">${st.text}</span>${st.count ? `<br><span style="color:#ffd080">${st.count}</span>` : ""}`;
  if (!renderer.xr.isPresenting) return; const g = PANEL.g, W = 1024, H = 1200; g.clearRect(0, 0, W, H); g.fillStyle = "rgba(10,14,20,0.9)"; g.beginPath(); g.roundRect(0, 0, W, H, 34); g.fill(); g.strokeStyle = "rgba(150,200,255,0.35)"; g.lineWidth = 3; g.stroke();
  g.fillStyle = "#9cc8ff"; g.font = "30px -apple-system, Helvetica"; g.fillText("A glass of water · 10,000 times life size", 40, 58); g.fillStyle = "#ffffff"; g.font = "600 50px -apple-system, Helvetica"; let y = wrapText(g, st.title, 40, 122, W - 80, 58);
  g.fillStyle = "#9cc8ff"; g.font = "30px -apple-system, Helvetica"; g.fillText(timeWords(m), 40, y + 4, W - 80); if (st.slow) g.fillText(st.slow, 40, y + 44, W - 80); y += st.slow ? 70 : 30; g.fillStyle = "rgba(255,255,255,0.12)"; g.fillRect(40, y, W - 80, 14); g.fillStyle = "#9cc8ff"; g.fillRect(40, y, (W - 80) * PLAY.p, 14);
  g.fillStyle = "#e8eef4"; g.font = "31px -apple-system, Helvetica"; y = wrapText(g, st.text, 40, y + 66, W - 80, 41); if (st.count) { g.fillStyle = "#ffd080"; g.font = "28px -apple-system, Helvetica"; wrapText(g, st.count, 40, y + 10, W - 80, 37); }
  g.fillStyle = "rgba(200,220,240,0.6)"; g.font = "24px -apple-system, Helvetica"; g.fillText("A play/pause · right stick: time · left stick: speed · B: labels on/off", 40, H - 30, W - 80); PANEL.t.needsUpdate = true; }
// ---------- messages ----------
const MSG = document.createElement("div"); MSG.style.cssText = "position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:3;background:rgba(10,14,20,.9);color:#e8eef4;font:15px/1.5 -apple-system,Helvetica,sans-serif;padding:9px 16px;border-radius:10px;display:none;max-width:70vw"; document.body.appendChild(MSG); let msgT = 0;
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
        float a = mix(0.42, 0.95, fr); diffuseColor.rgb *= mix(0.78, 1.0, fr); a = mix(a, 0.96, spore); a = mix(a, 0.92, step(3.5, look)); diffuseColor.a = a; }`)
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
// ---------- colonies: a founder cell and all its descendants, each division at its own moment ----------
// Each colony is a family tree: cell k divides into cells 2k and 2k+1 once it has grown for about one doubling time (each cell a little faster or slower
// than the average, as real cells are). Where the daughters sit follows how each kind divides: rods split across their middle and lie end to end, then
// are pushed aside by their neighbours' growth into a flat patch that heaps up in the middle; Staphylococcus divides in three planes in turn, making
// bunches; Streptococcus and Bacillus always in the same plane, making chains; a yeast buds. Growth stops when the food that colony can reach runs out.
const T_SALIVA = 300;
function makeColony(o) { const C = Object.assign({ g0: 0, gmax: 6, T: 150, t0: 0, born: 0, r: 0.35, L0: 2, col: [0.9, 0.9, 0.88], look: 0, seed: 1, kind: "rod", graze: [], frame: null, slime: true, drawn: 0 }, o);
  // its surface: origin, normal (w), and two directions along it (u, v), in the glass's coordinates
  if (C.wall) { const { y, phi } = C.wall; C.O = wallPoint(y, phi); C.N = wallNormal(phi); C.U = V3(-Math.sin(phi), 0, Math.cos(phi)); C.V = V3(0, 1, 0); }
  else if (!C.O) { C.O = V3(C.at[0], GBOT, C.at[1]); C.N = V3(0, 1, 0); C.U = V3(1, 0, 0); C.V = V3(0, 0, 1); }
  if (C.kind === "chain" || C.kind === "bchain") { const S = 400, ds = 0.0025, tab = new Float32Array((2 * S + 1) * 3); let x = 0, y = 0, th = C.th0 !== undefined ? C.th0 : hash(C.seed, 3) * 6.283; tab[S * 3] = 0; tab[S * 3 + 1] = 0; tab[S * 3 + 2] = th;
    const head = s => th + s / (C.kind === "chain" ? 0.07 : 0.15) + (C.kind === "chain" ? 1.1 : 0.6) * Math.sin(s / 0.05 + C.seed) + (C.kind === "chain" ? 0.6 : 0.25) * Math.sin(s / 0.019 + 2 * C.seed);
    for (const sg of [1, -1]) { x = 0; y = 0; for (let i = 1; i <= S; i++) { const s = sg * i * ds, h = head(s - sg * ds / 2); x += sg * Math.cos(h) * ds; y += sg * Math.sin(h) * ds; const j = (S + sg * i) * 3; tab[j] = x; tab[j + 1] = y; tab[j + 2] = head(s); } } C.tab = tab; C.S = S; C.ds = ds; }
  C.slimeMesh = null; return C; }
const Dcont = (C, m) => clampN(C.g0 + Math.max(0, (m - C.t0) / C.T), C.g0, C.gmax);
function divTime(C, k, depth, born) { if (depth < C.g0) return C.born - 1e-6; if (depth >= C.gmax) return Infinity; return Math.max(born, C.t0) + C.T * (0.8 + 0.4 * hash(k, C.seed, 5)); }
// the chain's centre line at arc length s (metres): local (u, v) and heading
function chainAt(C, s) { const f = clampN(s / C.ds + C.S, 0, 2 * C.S - 1e-3), i = Math.floor(f), t = f - i, T = C.tab; return [T[i * 3] + (T[i * 3 + 3] - T[i * 3]) * t, T[i * 3 + 1] + (T[i * 3 + 4] - T[i * 3 + 1]) * t, T[i * 3 + 2] + (T[i * 3 + 5] - T[i * 3 + 2]) * t]; }
const _lp = V3(), _la = V3(), _w = V3(), _wa = V3(), _fm = new THREE.Matrix4(), _fq = new THREE.Matrix3();
// local (u, v, w) and a local axis to the glass's coordinates (wall colonies are bent round the curved wall)
function toGlass(C, u, v, w, au, av, aw, outP, outA) {
  if (C.frame) { outP.copy(C.O).addScaledVector(C.U, u).addScaledVector(C.V, v).addScaledVector(C.N, w).applyMatrix4(C.frame); outA.set(0, 0, 0).addScaledVector(C.U, au).addScaledVector(C.V, av).addScaledVector(C.N, aw).applyMatrix3(_fq.setFromMatrix4(C.frame)); return; }
  outP.copy(C.O).addScaledVector(C.U, u).addScaledVector(C.V, v); outA.set(0, 0, 0).addScaledVector(C.U, au).addScaledVector(C.V, av).addScaledVector(C.N, aw);
  if (C.wall) { const y = outP.y, ang = Math.atan2(outP.z, outP.x), R = Rin(y) - w; outP.set(R * Math.cos(ang), y, R * Math.sin(ang)); const n = V3(-Math.cos(ang), 0, -Math.sin(ang)), t = V3(-Math.sin(ang), 0, Math.cos(ang)); outA.set(0, 0, 0).addScaledVector(t, au).addScaledVector(V3(0, 1, 0), av).addScaledVector(n, aw); }
  else outP.addScaledVector(C.N, w); }
const grazed = (C, p, m) => { for (const g of C.graze) { if (m < g.t0) continue; const R = g.R * sstep(m, g.t0, g.t1), dx = p.x - g.c.x, dz = p.z - g.c.z; if (dx * dx + dz * dz < R * R) return true; } return false; };
// draw colony C at time m into batch B; returns how many cells it has. Every cell's place is worked out afresh from the root each frame, so the slider can
// go back and forth freely
function drawColony(C, m, B, extra) { if (m < C.born) { C.drawn = 0; return 0; } const Dc = Dcont(C, m), r = C.r * UM, L0 = C.L0 * UM, kind = C.kind; let n = 0, ext = 0;
  const cr = C.col[0], cg = C.col[1], cb = C.col[2], stack = [[1, 0, C.born, 0, 0, 0, hash(C.seed, 7) * 6.283, 0, 0, 0]];
  while (stack.length) { const [k, depth, born, u, v, w, dir, arc, scars, ax3] = stack.pop(); const d = divTime(C, k, depth, born);
    if (m >= d && n < 4000) { const e = born <= C.born ? 1 : sstep(m, d, d + 0.5 * C.T);
      if (kind === "rod") { // a compact patch: the colony's radius grows with the square root of its cells (one layer); each split pushes the two halves of
        // the family apart along the mother's axis, and the next split goes across it, so the patch stays round
        const b0 = L0 / 2, Rc = Math.sqrt(Math.pow(2, Math.min(Dc, 6.5)) * L0 * 1.3 * r * 2 / Math.PI), offT = Rc * 0.5 * Math.pow(2, -depth / 2), off = lerpN(b0, Math.max(b0 * (depth + 1 >= Dc ? 1 : 0.6), offT), e), cu = Math.cos(dir), cv = Math.sin(dir);
        for (const j of [0, 1]) { const kk = 2 * k + j, sg = j ? 1 : -1, nd = dir + (Math.PI / 2) * e * (hash(kk, C.seed, 2) < 0.7 ? 1 : 0) + (hash(kk, C.seed, 1) - 0.5) * 0.7; stack.push([kk, depth + 1, d, u + sg * cu * off, v + sg * cv * off, w, nd, 0, 0, 0]); } }
      else if (kind === "coccus3") { const offT = r * Math.pow(2, Math.max(0, Dc - depth - 1) / 3) * 1.15, off = lerpN(r * 0.95, Math.max(r * 0.95, offT), e), ax = depth % 3, j1 = hash(k, C.seed, 3) - 0.5, j2 = hash(k, C.seed, 4) - 0.5;
        const a = ax === 0 ? [1, j1 * 0.6, j2 * 0.6] : ax === 1 ? [j1 * 0.6, 1, j2 * 0.6] : [j1 * 0.6, j2 * 0.6, 1], L = Math.hypot(a[0], a[1], a[2]);
        for (const j of [0, 1]) { const sg = j ? 1 : -1; stack.push([2 * k + j, depth + 1, d, u + sg * a[0] / L * off, v + sg * a[1] / L * off, Math.abs(w + sg * a[2] / L * off), 0, 0, 0, ax]); } }
      else if (kind === "bud") { const Rm = r, bdir = hash(k, C.seed, 6) * 6.283, bel = 0.15 + 0.8 * hash(k, C.seed, 8), bu = Math.cos(bdir) * Math.cos(bel), bv = Math.sin(bdir) * Math.cos(bel), bw = Math.sin(bel);
        const b0 = Rm * (1 + C.L0 * 0.4) + Rm * 0.8 * 0.85, offT = Rm * 2.3 * Math.pow(2, Math.max(0, Dc - depth - 1) / 3), off = lerpN(b0, Math.max(b0, offT), e);
        stack.push([2 * k, depth + 1, d, u, v, w, dir, 0, scars + 1, 0]); stack.push([2 * k + 1, depth + 1, d, u + bu * off, v + bv * off, Math.max(0, w + bw * off * (1 - 0.75 * e)), bdir, 0, 0, 0]); }
      else { const sp = kind === "chain" ? r * 2.05 : L0 * 1.45, cs = [0, 1].map(j => { const rank = (2 * k + j) - (1 << (depth + 1)); return ((rank + 0.5) - (1 << (depth + 1)) / 2) * sp; });
        for (const j of [0, 1]) { const b = arc + (j ? 1 : -1) * sp / 2; stack.push([2 * k + j, depth + 1, d, 0, 0, 0, 0, lerpN(b, cs[j], e), 0, 0]); } }
      continue; }
    // the cell itself, at its place now
    const cyc = isFinite(d) ? Math.max(1, d - Math.max(born, C.t0)) : 1, g = isFinite(d) ? clampN((m - Math.max(born, C.t0)) / cyc, 0, 1) : 0.35, q = isFinite(d) ? sstep(g, 0.82, 1) : 0;
    let pu = u, pv = v, pw = w, au = 0, av = 0, aw = 0, hh = 0, rad = r, rq = 0;
    if (kind === "chain" || kind === "bchain") { const [cu, cv, hd] = chainAt(C, arc); pu = cu; pv = cv; pw = 0; au = Math.cos(hd); av = Math.sin(hd); }
    else if (kind === "rod") { au = Math.cos(dir); av = Math.sin(dir); }
    else { au = 0; av = 0; aw = 1; }
    // a heap in the middle of a big flat colony: cells pushed up into a second and third layer
    if (kind === "rod" && Dc > 6) { const rr = Math.hypot(u, v), rmax = Math.sqrt(Math.pow(2, 6.5) * L0 * 1.3 * r * 2 / Math.PI); pw += 2.1 * r * Math.floor(Math.max(0, (Dc - 6) * 0.45) * Math.max(0, 1 - (rr / rmax) ** 2) * (0.5 + hash(k, C.seed, 9)) + 0.0001); }
    let len = 0; if (kind === "rod" || kind === "bchain") len = L0 * (1 + (isFinite(d) ? g : 0.3));
    const lys = C.lysis ? sstep(m, C.lysis[0] + 300 * hash(k, C.seed, 12), C.lysis[1] + 300 * hash(k, C.seed, 12)) : 0;
    toGlass(C, pu, pv, pw + r, au, av, aw, _lp, _la); if (grazed(C, _lp, m)) continue; if (!C.wall && !C.frame && Math.hypot(_lp.x, _lp.z) > Rin(GBOT) - 0.03 - r) continue;
    ext = Math.max(ext, Math.hypot(pu, pv) + len / 2 + r);
    const seed = (k * 0.37 + C.seed) % 7;
    if (kind === "rod" || kind === "bchain") { const rr = r * (1 - lys); if (rr > 1e-4) { if (q > 0) { const l = len / 2, c = (l / 2 - r) + r * q, h = Math.max(0, (l / 2 - r) / r); for (const sg of [-1, 1]) { _w.copy(_lp).addScaledVector(_la, sg * c); B.add(_w, _la, rr, h, cr, cg, cb, seed + sg, C.look); n++; } }
      else { B.add(_lp, _la, rr, Math.max(0, (len / 2 - r) / r), cr, cg, cb, seed, C.look); n++; } }
      if (C.spore && m > C.spore[0]) { const sk = sstep(m, C.spore[0] + 200 * hash(k, C.seed, 11), C.spore[1] + 200 * hash(k, C.seed, 11)); if (sk > 0.01) { _w.copy(_lp).addScaledVector(_la, (len / 2 - r * 1.3) * 0.9); const bright = sk > 0.75 ? 1 : 0; B.add(_w, _la, r * 0.7 * sk, 0.5, bright ? 0.97 : 0.86, bright ? 0.98 : 0.88, bright ? 1.0 : 0.86, seed, bright); if (lys > 0.98) n++; } } }
    else if (kind === "bud") { const grow = born <= C.born ? 1 : 0.8 + 0.2 * sstep(m, born, born + 0.5 * C.T), R = r * grow, hb = C.L0 * 0.4; _wa.set(0, 0, 1); toGlass(C, pu, pv, pw + R, Math.cos(dir), Math.sin(dir), 0.25, _lp, _la);
      B.add(_lp, _la, R, hb, cr, cg, cb, seed, 2); n++;
      if (isFinite(d)) { const bk = sstep(g, 0.3, 1), bdir = hash(k, C.seed, 6) * 6.283, bel = 0.15 + 0.8 * hash(k, C.seed, 8); if (bk > 0.02) { const rb = r * 0.8 * bk; _wa.set(Math.cos(bdir) * Math.cos(bel), Math.sin(bdir) * Math.cos(bel), Math.sin(bel)); toGlass(C, pu + _wa.x * (R * (1 + hb * 0.4) + rb * 0.85), pv + _wa.y * (R * (1 + hb * 0.4) + rb * 0.85), pw + R + _wa.z * (R * (1 + hb * 0.4) + rb * 0.85), _wa.x, _wa.y, _wa.z, _w, _la); B.add(_w, _la, rb, hb * bk, cr, cg, cb, seed + 2, 2); n++; } }
      if (extra && scars > 0) for (let s = 0; s < Math.min(scars, 6); s++) { const a = hash(k, s, 21) * 6.283, el = (hash(k, s, 22) - 0.5) * 1.6; toGlass(C, pu + Math.cos(a) * Math.cos(el) * R * 1.02, pv + Math.sin(a) * Math.cos(el) * R * 1.02, pw + R + Math.sin(el) * R * 1.02, Math.cos(a) * Math.cos(el), Math.sin(a) * Math.cos(el), Math.sin(el), _w, _wa); extra.push(_w.clone(), _wa.clone()); } }
    else { if (q > 0) { const c = r * 0.9 * q; for (const sg of [-1, 1]) { const ax = kind === "chain" ? _la : (ax3 === 0 ? C.U : ax3 === 1 ? C.V : C.N); _w.copy(_lp).addScaledVector(ax, sg * c); B.add(_w, ax, r * (1 - 0.12 * q), 0, cr, cg, cb, seed + sg, C.look); n++; } }
      else { B.add(_lp, _la, r, kind === "chain" ? 0.05 : 0, cr, cg, cb, seed, C.look); n++; } } }
  C.drawn = n; C.ext = ext; return n; }
// the colony's slime: a low, clear mound over it, growing with it
function drawSlime(C, m) { if (!C.slime) return; if (!C.slimeMesh) { C.slimeMesh = new THREE.Mesh(slimeGeo(C.seed), SLIMEM); C.slimeMesh.renderOrder = 12; LIFE.add(C.slimeMesh); }
  const S = C.slimeMesh, on = C.drawn >= 6 && m > C.born; S.visible = on; if (!on) return; const R = Math.min(C.ext || 0.02, C.wall ? 0.3 : 0.2) + 0.012, H = R * 0.55 * Math.min(1, 0.3 + C.drawn / 600);
  const p = C.O.clone(), q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), C.N); if (C.frame) { p.applyMatrix4(C.frame); q.premultiply(new THREE.Quaternion().setFromRotationMatrix(C.frame)); }
  S.position.copy(p); S.quaternion.copy(q); S.scale.set(R, H / 0.42, R); }
// ---------- the things that fall in, and the bigger organisms ----------
const LIFE = new THREE.Group(); GLW.add(LIFE);
const CELLS = cellBatch(IS_HEADSET ? 6000 : 14000, "c"); LIFE.add(CELLS.mesh);
// the motion clock: swimming and the jiggle of Brownian motion run at their real speed while time is speeded up (growth is shown in time-lapse, movement
// is not), and slow down with everything else in slow motion
const MOT = { t: 0, rate: 1 };
const liss = (sd, t, ax, ay, az, w, out) => out.set(ax * Math.sin(w * t * (0.9 + 0.2 * hash(sd, 1)) + sd), ay * Math.sin(w * t * 0.77 * (0.9 + 0.2 * hash(sd, 2)) + 2 * sd), az * Math.sin(w * t * 1.13 * (0.9 + 0.2 * hash(sd, 3)) + 3 * sd));
// Brownian motion: a 1 µm bacterium is knocked about by water molecules about 1 µm a second (1 cm/s here); a 5 µm yeast a third of that
const brown = (sd, t, amp, out) => out.set(amp * (Math.sin(t * 1.7 + sd) * 0.6 + Math.sin(t * 4.3 + 2 * sd) * 0.4), amp * 0.7 * (Math.sin(t * 2.3 + 3 * sd) * 0.6 + Math.sin(t * 5.1 + sd) * 0.4), amp * (Math.sin(t * 1.9 + 4 * sd) * 0.6 + Math.sin(t * 3.7 + 5 * sd) * 0.4));
// ---------- falling in: through the air at its settling speed (Stokes' law), onto the surface; then floating, or sinking to the bottom ----------
// speeds here are 10,000 times the real ones: in air a 12 µm grain falls about 1.2 cm/s (115 m/s here), so arrivals are shown in slow motion
// each starts near your ceiling (2.9 m here; the glass's rim is at 2.44 m) and drifts on the room's air as it settles, so its path sways; the heavier and
// faster it falls, the straighter
const Y_TOP = 2.9;
function fallState(ev, m, out) { if (m < ev.t) return null; const s = (m - ev.t) * 60, ys = yS(Math.hypot(ev.x, ev.z)), sHit = (Y_TOP - ys - ev.r) / ev.vAir, yb = GBOT + ev.r;
  if (s < sHit) { const k = s / sHit, sw = (ev.sway || 0.3) * (1 - k) ** 1.5; out.set(ev.x + sw * Math.sin(k * 5.1 + ev.t) + 0.6 * sw * Math.sin(k * 11.3), Y_TOP - ev.vAir * s, ev.z + sw * Math.cos(k * 4.3 + ev.t * 0.7) * 0.8); return "air"; }
  if (!ev.vWater) { out.set(ev.x, ys - ev.r * 0.35, ev.z); return "surface"; }
  const y = ys - ev.r - ev.vWater * (s - sHit); if (y > yb) { out.set(ev.x, y, ev.z); return "water"; } out.set(ev.x, yb, ev.z); return "bottom"; }
const EV = {
  dust: { t: 6, x: 0.28, z: 0.12, r: 0.06, vAir: 115, vWater: 1.3, sway: 0.2 },
  flake: { t: 40, x: -0.22, z: 0.18, r: 0.004, vAir: 22, vWater: 0, sway: 0.45 },
  mold: { t: 120, x: 0.05, z: -0.08, r: 0.015, vAir: 3, vWater: 0, sway: 0.5 },
  saliva: { t: T_SALIVA, x: 0.18, z: -0.2, r: 0.2, vAir: 480, vWater: 0, sway: 0.12 },
  yeast: { t: 560, x: -0.3, z: -0.12, r: 0.02, vAir: 8, vWater: 0.014 },
  alga: { t: 700, x: 0.02, z: 0.25, r: 0.05, vAir: 34, vWater: 0 },
  cyst: { t: 1000, x: -0.04, z: -0.06, r: 0.075, vAir: 75, vWater: 0.012 } };
const hitTime = ev => ev.t + (Y_TOP - yS(Math.hypot(ev.x, ev.z)) - ev.r) / ev.vAir / 60, bottomTime = ev => hitTime(ev) + (yS(Math.hypot(ev.x, ev.z)) - ev.r - GBOT - ev.r) / ev.vWater / 60;
// ---------- the dust grain: a chip of quartz 12 µm across, angular and glassy, carrying three Bacillus spores ----------
const DUST = (() => { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, v = V3(), by = new Map(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const key = v.toArray().map(a => a.toFixed(3)).join(); if (!by.has(key)) by.set(key, 0.75 + 0.45 * hash(by.size, 3, 9)); v.multiplyScalar(by.get(key)); v.y *= 0.75; p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: 0xc4ccc8, roughness: 0.12, metalness: 0, transparent: true, opacity: 0.55, flatShading: true, clearcoat: 1, depthWrite: false })); m.scale.setScalar(EV.dust.r); m.visible = false; m.renderOrder = 9; LIFE.add(m); return m; })();
const SPORE_DIR = [0.4, 2.5, 4.3];
// ---------- the skin flake: one dead cell of the skin's surface (a corneocyte), a thin plate of keratin 35 µm across, with a few Staphylococcus on it ----------
const FLAKE = (() => { const NA = 56, NR = 14, poly = []; for (let k = 0; k < 7; k++) poly.push([k / 7 * Math.PI * 2 + 0.3 * hash(k, 1, 4), 0.17 * (0.82 + 0.3 * hash(k, 2, 4))]);
  // the cell's outline: a 7-sided polygon (corneocytes are flat polygons fitted edge to edge in the skin)
  const edgeR = a => { a = ((a % 6.2832) + 6.2832) % 6.2832; for (let k = 0; k < 7; k++) { const p = poly[k], q = poly[(k + 1) % 7], a0 = p[0], a1 = k === 6 ? q[0] + 6.2832 : q[0]; const aa = a < a0 ? a + 6.2832 : a; if (aa >= a0 && aa <= a1) { const P = V3(Math.cos(a0) * p[1], 0, Math.sin(a0) * p[1]), Q = V3(Math.cos(a1) * q[1], 0, Math.sin(a1) * q[1]), d = V3(Math.cos(aa), 0, Math.sin(aa)); const e = Q.clone().sub(P), den = d.x * e.z - d.z * e.x; return Math.abs(den) < 1e-9 ? p[1] : (P.x * e.z - P.z * e.x) / den; } } return 0.15; };
  const pos = [0, 0, 0], idx = []; for (let i = 1; i <= NR; i++) for (let j = 0; j < NA; j++) { const a = j / NA * 6.2832, r = edgeR(a) * i / NR, x = r * Math.cos(a), z = r * Math.sin(a), rr = (i / NR) ** 2; pos.push(x, 0.04 * rr * rr + 0.008 * Math.sin(x * 9 + 1) * Math.sin(z * 7) + 0.004 * Math.sin(x * 31 + z * 23), z); }
  for (let j = 0; j < NA; j++) idx.push(0, 1 + (j + 1) % NA, 1 + j); for (let i = 1; i < NR; i++) for (let j = 0; j < NA; j++) { const p = 1 + (i - 1) * NA + j, q = 1 + (i - 1) * NA + (j + 1) % NA; idx.push(p, q, p + NA, q, q + NA, p + NA); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xd8c8a8, roughness: 0.55, transparent: true, opacity: 0.55, sheen: 0.5, sheenColor: new THREE.Color(0xffffff), side: THREE.DoubleSide, depthWrite: false });
  mat.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vFP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvFP = position;"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vFP;\n" + NOISE_GLSL).replace("#include <color_fragment>", "#include <color_fragment>\n{ float n = vn3(vFP * 60.0), r = smoothstep(0.45, 0.55, vn3(vec3(vFP.x * 22.0, 0.0, vFP.z * 22.0))); diffuseColor.rgb *= 0.86 + 0.18 * n - 0.08 * r; }"); };
  const m = new THREE.Mesh(g, mat); m.visible = false; m.renderOrder = 9; LIFE.add(m); m.matrixAutoUpdate = false; return m; })();
function flakeMatrix(m, out) { const ev = EV.flake, P = V3(); if (m < ev.t) return null; const st = fallState(ev, m, P); let tilt = 0.35 * Math.sin((m - ev.t) * 60 * 3), nrm = V3(0, 1, 0);
  if (st !== "air") { tilt = 0; nrm = surfNormal(ev.x, ev.z); const sink = 0.03, s = Math.max(0, (m - 90) * 60), y0 = P.y + 0.002, yb = GBOT + 0.005, y = Math.max(yb, y0 - sink * s); if (m > 90) { P.y = y; nrm.lerp(V3(0, 1, 0), sstep(s, 0, 8)).normalize(); } }
  const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), nrm).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, 0.6, tilt * 0.5))); return out.compose(P, q, V3(1, 1, 1)); }
// ---------- the saliva droplet: 40 µm across (40 cm here), with a few mouth bacteria in it ----------
const DROP = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.MeshPhysicalMaterial({ color: 0xe4eef6, roughness: 0.04, transparent: true, opacity: 0.2, clearcoat: 1, depthWrite: false })); DROP.scale.setScalar(EV.saliva.r); DROP.visible = false; DROP.renderOrder = 27; LIFE.add(DROP);
// ---------- the amoeba's cyst: a double wall, the outer one wrinkled, the inner one polygonal, 15 µm across ----------
const CYST = (() => { const G = new THREE.Group(), wr = (det, amp, f, sd) => { const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, v = V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(1 + amp * (Math.sin(v.x * f + sd) * Math.sin(v.y * f * 1.3 + 2 * sd) * Math.sin(v.z * f * 0.9 + 3 * sd))); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; };
  const ecto = new THREE.Mesh(wr(4, 0.09, 9, 1), new THREE.MeshPhysicalMaterial({ color: 0xc9b48e, roughness: 0.55, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide })); ecto.scale.setScalar(0.075); ecto.renderOrder = 13;
  const endo = new THREE.Mesh(wr(1, 0.0, 1, 1), new THREE.MeshStandardMaterial({ color: 0x9c8a66, roughness: 0.6, flatShading: true, transparent: true, opacity: 0.85 })); endo.scale.setScalar(0.055); endo.renderOrder = 12;
  const gg = new THREE.IcosahedronGeometry(1, 1), gp = gg.attributes.position, gv = V3(); for (let i = 0; i < gp.count; i++) { gv.fromBufferAttribute(gp, i); gv.multiplyScalar(0.8 + 0.4 * hash(Math.round(gv.x * 50 + gv.y * 70 + gv.z * 90), 4, 2)); gp.setXYZ(i, gv.x, gv.y * 0.6, gv.z); } gg.computeVertexNormals();
  const grain = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ color: 0x9d8f7a, roughness: 0.9, flatShading: true })); grain.scale.setScalar(0.05); grain.position.set(0.075, -0.03, 0.02); grain.renderOrder = 9;
  G.add(ecto, endo, grain); G.visible = false; LIFE.add(G); G.userData = { ecto, endo, grain }; return G; })();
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
const AMOEBAE = [makeAmoeba(), makeAmoeba()];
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
  G.visible = false; LIFE.add(G); return { G, wall, protos, flags }; }
const ALGAV = Array.from({ length: IS_HEADSET ? 14 : 22 }, makeAlgaView);
// ---------- the mould: Penicillium. Its spores float (water can't wet them); fed by the saliva they swell and each pushes out a germ tube that grows at its
// tip into a thread (hypha) about 2.5 µm wide, roughly 12 µm an hour, branching behind the tip and spreading over the surface; on the third day stalks rise
// into the air and end in brushes of spore-making cells, each pinching off a chain of new blue-green spores ----------
const MOLD = (() => { const segs = [], cap = IS_HEADSET ? 500 : 1100, SL = 0.05, grid = new Map(), key = (x, z) => Math.floor(x / 0.05) + "," + Math.floor(z / 0.05);
  const near = (x, z, br) => { const gx = Math.floor(x / 0.05), gz = Math.floor(z / 0.05); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = grid.get((gx + a) + "," + (gz + b)); if (L) for (const s of L) if (s.br !== br && (s.bx - x) ** 2 + (s.bz - z) ** 2 < 0.035 * 0.035) return true; } return false; };
  const tips = [{ x: EV.mold.x + 0.012, z: EV.mold.z, a: 0.3, t: 720, br: 0, n: 0 }, { x: EV.mold.x - 0.04, z: EV.mold.z + 0.01, a: 2.9, t: 830, br: 1, n: 0 }]; let brN = 2, guard = 0;
  while (tips.length && segs.length < cap && guard++ < 60000) { tips.sort((p, q) => p.t - q.t); const T = tips.shift(); if (T.t > 4320) continue;
    let a = T.a + (hash(guard, 1, 33) - 0.5) * 0.35, bx = 0, bz = 0, ok = false;
    for (let tr = 0; tr < 4 && !ok; tr++) { if (tr) a += (hash(guard, 6 + tr, 33) < 0.5 ? -1 : 1) * (0.6 + 0.5 * tr); bx = T.x + Math.cos(a) * SL; bz = T.z + Math.sin(a) * SL; ok = Math.hypot(bx, bz) < MEN.r - 0.05 && !(T.n > 1 && near(bx, bz, T.br)); }
    if (!ok) continue;
    const s = { ax: T.x, az: T.z, bx, bz, t0: T.t, t1: T.t + 25 * (0.85 + 0.3 * hash(guard, 2, 33)), br: T.br }; segs.push(s); const kk = key(bx, bz); if (!grid.has(kk)) grid.set(kk, []); grid.get(kk).push(s);
    tips.push({ x: bx, z: bz, a, t: s.t1, br: T.br, n: T.n + 1 }); if (T.n > 2 && hash(guard, 3, 33) < 0.28) { const sg = hash(guard, 4, 33) < 0.5 ? -1 : 1; tips.push({ x: bx, z: bz, a: a + sg * (0.7 + 0.4 * hash(guard, 5, 33)), t: s.t1 + 60, br: brN++, n: 0 }); } }
  // the spore brushes (conidiophores): on older threads near the middle
  const brushes = []; const old = segs.filter(s => s.t1 < 2400 && Math.hypot(s.bx, s.bz) < 0.36); for (let i = 0; i < old.length && brushes.length < (IS_HEADSET ? 3 : 5); i += 7) { const s = old[Math.floor(hash(i, 7, 33) * old.length)]; if (brushes.every(b => Math.hypot(b.x - s.bx, b.z - s.bz) > 0.12)) brushes.push({ x: s.bx, z: s.bz, t: 2900 + 250 * hash(i, 8, 33), sd: i }); }
  return { segs, brushes }; })();
// ---------- who arrives, where they settle and how fast they grow ----------
// Doubling times are for this thin broth (tap water plus a little saliva): hours, not the 20-30 minutes of a rich lab broth. Each colony stops growing
// when the food within its reach runs out (its last generation).
const HS = IS_HEADSET ? 1 : 0;
const W1 = makeColony({ name: "Pseudomonas", wall: { y: 0.42, phi: 0.35 }, born: 45, t0: 330, T: 150, gmax: 10 - HS, r: 0.35, L0: 2.0, col: [0.72, 0.82, 0.74], seed: 11 });
const W2 = makeColony({ name: "Pseudomonas", wall: { y: 0.95, phi: 2.4 }, born: 904, t0: 964, T: 150, gmax: 8 - HS, r: 0.35, L0: 2.0, col: [0.72, 0.82, 0.74], seed: 12 });
const W3 = makeColony({ name: "Pseudomonas", at: [0.02, 0.33], born: 1504, t0: 1564, T: 150, gmax: 8 - HS, r: 0.35, L0: 2.0, col: [0.72, 0.82, 0.74], seed: 13 });
const W4 = makeColony({ name: "Pseudomonas", wall: { y: 0.62, phi: 4.4 }, born: 2104, t0: 2164, T: 150, gmax: 7 - HS, r: 0.35, L0: 2.0, col: [0.72, 0.82, 0.74], seed: 14 });
const PSEU = [W1, W2, W3, W4], SWARM = [{ from: W1, to: W2, t: 900 }, { from: W1, to: W3, t: 1500 }, { from: W2, to: W4, t: 2100 }];
const STREP_SINK = 6, STREP_AT = [[0.16, -0.27, 2], [0.28, -0.09, 1], [0.04, -0.35, 1]];
const STREP = STREP_AT.map(([x, z, g0], i) => makeColony({ name: "Streptococcus", kind: "chain", at: [x, z], born: hitTime(EV.saliva) + STREP_SINK, g0, t0: 330, T: 100, gmax: 6 - HS, r: 0.45, col: [0.8, 0.8, 0.76], seed: 21 + i }));
const STAPH = makeColony({ name: "Staphylococcus", kind: "coccus3", O: V3(0, 0.005, 0), N: V3(0, 1, 0), U: V3(1, 0, 0), V: V3(0, 0, 1), frame: new THREE.Matrix4(), born: EV.flake.t, g0: 3, t0: 420, T: 180, gmax: 8 - HS, r: 0.5, col: [0.88, 0.83, 0.7], seed: 31 });
const GRAIN_B = V3(EV.dust.x, GBOT + 0.045, EV.dust.z), sporeAt = (i, c, out) => out.set(c.x + Math.cos(SPORE_DIR[i]) * 0.058, c.y - 0.022, c.z + Math.sin(SPORE_DIR[i]) * 0.058);
const BACIL = SPORE_DIR.map((a, i) => makeColony({ name: "Bacillus", kind: "bchain", O: V3(EV.dust.x + Math.cos(a) * 0.1, GBOT, EV.dust.z + Math.sin(a) * 0.1), N: V3(0, 1, 0), U: V3(1, 0, 0), V: V3(0, 0, 1), th0: a, born: 520, t0: 520, T: 90, gmax: 5 - HS, r: 0.45, L0: 3, col: [0.76, 0.77, 0.73], seed: 41 + i, spore: [2800, 3150], lysis: [3450, 3750] }));
const YEAST = makeColony({ name: "yeast", kind: "bud", at: [EV.yeast.x, EV.yeast.z], born: bottomTime(EV.yeast), t0: 600, T: 240, gmax: 5, r: 1.6, L0: 0.6, col: [0.97, 0.8, 0.76], seed: 51, slime: false });
const COLONIES = [...PSEU, ...STREP, STAPH, ...BACIL, YEAST];
// the first division of the tap bacterium, watched close up
const D1 = divTime(W1, 1, 0, W1.born);
// ---------- the amoeba's travels: it comes out of its cyst, crawls to a patch of bacteria and grazes it, moves on, divides, and the two go their ways ----------
const SITE = { cyst: V3(EV.cyst.x, GBOT, EV.cyst.z), s1: V3(0.16, GBOT, -0.27), grain: V3(0.17, GBOT, 0.08), w3: V3(0.02, GBOT, 0.33), yeast: V3(-0.3, GBOT, -0.12), s2: V3(0.28, GBOT, -0.09), s3: V3(0.04, GBOT, -0.35) };
const AM_PATH = [[[1520, SITE.cyst], [1585, SITE.s1], [2000, SITE.s1], [2045, SITE.grain], [2580, SITE.grain]],
  [[2580, SITE.grain], [2650, SITE.grain.clone().add(V3(-0.07, 0, 0.04))], [2700, SITE.w3], [3600, SITE.w3], [3660, SITE.yeast], [4320, SITE.yeast]],
  [[2580, SITE.grain], [2650, SITE.grain.clone().add(V3(0.07, 0, -0.04))], [2690, SITE.s2], [3300, SITE.s2], [3360, SITE.s3], [4320, SITE.s3]]];
STREP[0].graze.push({ t0: 1590, t1: 1990, c: SITE.s1, R: 0.14 }); for (const B of BACIL) B.graze.push({ t0: 2050, t1: 2570, c: SITE.grain, R: 0.2 });
W3.graze.push({ t0: 2710, t1: 3590, c: SITE.w3, R: 0.13 }); YEAST.graze.push({ t0: 3670, t1: 4300, c: SITE.yeast, R: 0.07 }); STREP[1].graze.push({ t0: 2700, t1: 3290, c: SITE.s2, R: 0.13 }); STREP[2].graze.push({ t0: 3370, t1: 4300, c: SITE.s3, R: 0.13 });
function pathAt(P, m, out) { if (m <= P[0][0]) return out.copy(P[0][1]); for (let i = 1; i < P.length; i++) if (m <= P[i][0]) { const a = P[i - 1], b = P[i]; return out.copy(a[1]).lerp(b[1], sstep(m, a[0], b[0])); } return out.copy(P[P.length - 1][1]); }
// ---------- the alga's family: it swims by day; at night it settles, sheds its flagella and divides twice inside its wall; four daughters hatch at dawn ----------
const ALGAE = []; { const f = { gen: 0, i: 0, swim0: hitTime(EV.alga), swim1: 1000, div0: 1040, hatch: 1290, settle: V3(0.1, GBOT + 0.05, 0.04), start: null, parent: null }; ALGAE.push(f);
  for (let j = 0; j < 4; j++) { const a = j * 1.57 + 0.6, d = { gen: 1, i: 1 + j, swim0: 1320, swim1: 2400, div0: 2440, hatch: 2690, settle: V3(0.08 + 0.28 * Math.cos(a), GBOT + 0.05, 0.02 + 0.28 * Math.sin(a)), parent: f, k: j }; ALGAE.push(d);
    for (let l = 0; l < 4; l++) ALGAE.push({ gen: 2, i: 5 + j * 4 + l, swim0: 2720, swim1: 1e9, div0: 1e9, hatch: 1e9, settle: null, parent: d, k: l }); } }
function algaSwim(A, t, out) { const i = A.i, anc = V3(0.14 * Math.cos(i * 2.4), 0.78 + 0.1 * hash(i, 4, 61), 0.14 * Math.sin(i * 2.4)); return liss(i * 1.7 + 1, t, 0.26, 0.16, 0.26, 2.6, out).add(anc); }
// ---------- the founder from the tap ----------
const TAP0 = V3(-0.1, 0.95, 0.2), FLAGS = [0, 1, 2, 3].map(() => { const f = makeFlagellum(); f.visible = false; LIFE.add(f); return f; });
// ---------- each frame: every cell, particle and organism at time m ----------
const _P = V3(), _Q = V3(), _A = V3(), _B = V3(), _C = V3(), _D = V3(), UPV = V3(0, 1, 0), _qq = new THREE.Quaternion(), _mm = new THREE.Matrix4();
const nightK = m => { let k = 0; for (const n0 of [720, 2160, 3600]) k = Math.max(k, sstep(m, n0 - 20, n0 + 20) * (1 - sstep(m, n0 + 580, n0 + 620))); return k; };
const W1ROOT = W1.O.clone().addScaledVector(W1.N, 0.004);
function founderPos(m, t, out) { out.copy(TAP0).lerp(W1ROOT, sstep(m, 3, 44)); return out.add(liss(3.3, t, 0.18, 0.12, 0.18, 1.4, _Q).multiplyScalar(1 - sstep(m, 38, 44))); }
function rootOf(C, out) { return out.copy(C.O).addScaledVector(C.N, 0.004); }
const ROD_H = (0.01 - 0.0035) / 0.0035;
function drawFlag(f, p, ax) { f.visible = true; f.position.copy(p).addScaledVector(ax, -0.0085); f.quaternion.setFromUnitVectors(UPV, ax); }
let STATS = {}, ANCH = {};
function drawAll(m) { const B = CELLS, t = MOT.t; B.begin(); STATS = {}; ANCH = {}; const scars = [];
  FLAGM.uniforms.uT.value = t * 2 * Math.PI * 3; for (const f of FLAGS) f.visible = false;
  // the skin flake and the staphylococci on it
  const fm = m >= EV.flake.t ? flakeMatrix(m, _mm) : null; FLAKE.visible = !!fm; if (fm) { FLAKE.matrix.copy(fm); STAPH.frame.copy(fm); ANCH.flake = V3(0, 0, 0).applyMatrix4(fm); }
  // the colonies
  for (const C of COLONIES) { if (C === STAPH && !fm) { C.drawn = 0; continue; } drawColony(C, m, B, C.kind === "bud" ? scars : null); drawSlime(C, m); if (C.drawn) { STATS[C.name] = (STATS[C.name] || 0) + C.drawn; const a = C.O.clone().addScaledVector(C.N, 0.01); if (C.frame) a.applyMatrix4(C.frame); if (!ANCH[C.name] || C.drawn > ANCH[C.name].n) ANCH[C.name] = { p: a, n: C.drawn, C }; } }
  // the founder from the tap: swimming, then stuck to the wall
  if (m < 45) { founderPos(m, t, _P); founderPos(m, t + 0.04, _A); const ax = _A.sub(_P); if (ax.lengthSq() < 1e-8 || m > 44) ax.copy(W1.U); ax.normalize(); B.add(_P, ax, 0.0035, ROD_H, 0.72, 0.82, 0.74, 3, 0); if (m < 44.5) drawFlag(FLAGS[0], _P, ax); STATS.Pseudomonas = 1; ANCH.tap = _P.clone(); }
  // swimmers leaving a colony to start another
  SWARM.forEach((S, i) => { if (m < S.t || m > S.t + 4) return; const f = sstep(m, S.t, S.t + 4); rootOf(S.from, _A); rootOf(S.to, _B); const pos = (k, o) => o.copy(_A).lerp(_B, k).add(liss(i + 7, t + k * 0.5, 0.12, 0.08, 0.12, 1.6, _D).multiplyScalar(Math.sin(Math.PI * k)));
    pos(f, _P); pos(Math.min(1, f + 0.002), _C); const ax = _C.sub(_P); if (ax.lengthSq() < 1e-9) ax.set(1, 0, 0); ax.normalize(); B.add(_P, ax, 0.0035, ROD_H, 0.72, 0.82, 0.74, 5 + i, 0); drawFlag(FLAGS[1 + i], _P, ax); ANCH.swarm = _P.clone(); });
  // the saliva droplet falling, and the streptococci it brings sinking to the bottom
  DROP.visible = false; if (m >= EV.saliva.t && m < STREP[0].born) { const st = fallState(EV.saliva, m, _P), hit = hitTime(EV.saliva);
    if (st === "air") { DROP.visible = true; DROP.position.copy(_P); ANCH.drop = _P.clone(); }
    const f = st === "air" ? 0 : clampN((m - hit) / STREP_SINK, 0, 1); STREP_AT.forEach(([x, z, g0], i) => { const n = 1 << g0, d = V3(Math.cos(i * 2.1 + 0.4), 0.3, Math.sin(i * 2.1 + 0.4)).normalize();
      if (st === "air") _A.copy(_P).add(V3((i - 1) * 0.07, (i % 2) * 0.05 - 0.03, 0.03 * i)); else { _A.set(EV.saliva.x + (i - 1) * 0.07, 0, EV.saliva.z + 0.03 * i); _A.y = yS(Math.hypot(_A.x, _A.z)) - 0.01; _B.set(x, GBOT + 0.0045, z); _A.lerp(_B, f).add(brown(i * 3 + 1, t, 0.008, _C)); }
      for (let c = 0; c < n; c++) { _C.copy(_A).addScaledVector(d, (c - (n - 1) / 2) * 0.0092); B.add(_C, d, 0.0045, 0.05, 0.8, 0.8, 0.76, i + c, 0); } if (i === 0) ANCH.strepSink = _A.clone(); }); STATS.Streptococcus = 8; }
  // the dust grain and its Bacillus spores
  DUST.visible = false; if (m >= EV.dust.t) { const st = fallState(EV.dust, m, _P); if (st === "bottom") _P.copy(GRAIN_B); DUST.visible = true; DUST.position.copy(_P); DUST.rotation.set(0.3, 0.8, 0.1); ANCH.dust = _P.clone();
    for (let i = 0; i < 3; i++) { const a = SPORE_DIR[i], dir = _D.set(Math.cos(a), 0, Math.sin(a)); sporeAt(i, _P, _A); if (m < 380) { B.add(_A, dir, 0.0035, 0.6, 0.97, 0.98, 1.0, i, 1); if (i === 0) ANCH.spores = _A.clone(); continue; }
      if (m < 440) { const g = sstep(m, 380, 410); B.add(_A, dir, 0.0035 * (1 + 0.25 * g), 0.6, lerpN(0.97, 0.8, g), lerpN(0.98, 0.83, g), lerpN(1, 0.8, g), i, g > 0.5 ? 0 : 1); if (i === 0) ANCH.spores = _A.clone(); continue; }
      B.add(_A, dir, 0.0038, 0.5, 0.72, 0.68, 0.6, i, 4); if (m < 520) { const e = sstep(m, 440, 520); _B.copy(_A).addScaledVector(dir, 0.004 + 0.015 * e); B.add(_B, dir, 0.0045, Math.max(0, (0.015 * e - 0.0045) / 0.0045), 0.86, 0.87, 0.84, i + 4, 0); if (i === 0) ANCH.spores = _B.clone(); } }
    if (m < 520) STATS.Bacillus = 3; }
  // the yeast falling in and sinking
  if (m >= EV.yeast.t && m < YEAST.born) { fallState(EV.yeast, m, _P); if (m > hitTime(EV.yeast)) _P.add(brown(9, t, 0.003, _C)); B.add(_P, _A.set(1, 0.3, 0.2).normalize(), 0.016, 0.24, 0.97, 0.8, 0.76, 2, 2); ANCH.yeastFall = _P.clone(); STATS.yeast = 1; }
  // the mould: its spores on the surface, swelling; its threads; its spore brushes
  let moldLen = 0; if (m >= EV.mold.t) { const st = fallState(EV.mold, m, _P), sw = sstep(m, 480, 700); for (let k = 0; k < 4; k++) { _A.set(_P.x + (k - 1.5) * 0.031, 0, _P.z + (k - 1.5) * 0.008); _A.y = st === "air" ? _P.y : yS(Math.hypot(_A.x, _A.z)) - 0.006; if (st === "surface") _A.add(brown(k + 30, t, 0.002, _C).setY(0));
      B.add(_A, _B.set(1, 0, 0.25).normalize(), 0.015 + 0.007 * sw, 0.15, lerpN(0.36, 0.8, sw), lerpN(0.56, 0.86, sw), lerpN(0.48, 0.8, sw), k + 40, sw > 0.5 ? 0 : 4); if (k === 1) ANCH.mold = _A.clone(); }
    const segs = MOLD.segs; for (let i = 0; i < segs.length; i++) { const s = segs[i]; if (m < s.t0) continue; const f = clampN((m - s.t0) / (s.t1 - s.t0), 0, 1);
      _A.set(s.ax, yS(Math.hypot(s.ax, s.az)) - 0.006, s.az); _B.set(s.ax + (s.bx - s.ax) * f, 0, s.az + (s.bz - s.az) * f); _B.y = yS(Math.hypot(_B.x, _B.z)) - 0.006; const len = _A.distanceTo(_B); if (len < 1e-4) continue; moldLen += len;
      _C.copy(_A).add(_B).multiplyScalar(0.5); B.add(_C, _D.copy(_B).sub(_A), 0.0125, len / 0.025 * 0.92, 0.9, 0.93, 0.88, i % 7, 3, i * 0.37 + t * 0.15); if (i === segs.length >> 1 || (!ANCH.hypha && i > 6)) ANCH.hypha = _C.clone(); }
    for (const b of MOLD.brushes) { if (m < b.t) continue; const base = V3(b.x, yS(Math.hypot(b.x, b.z)) - 0.004, b.z), ax = V3(0.08 * Math.sin(b.sd), 1, 0.08 * Math.cos(b.sd)).normalize(), H = 0.25 * sstep(m, b.t, b.t + 400);
      if (H > 0.002) { B.add(_C.copy(base).addScaledVector(ax, H / 2), ax, 0.013, H / 0.026, 0.9, 0.93, 0.88, b.sd % 7, 3, t * 0.15); } const top = base.clone().addScaledVector(ax, H); ANCH.brush = top.clone();
      if (m > b.t + 400) for (let j = 0; j < 4; j++) { const az = j * Math.PI / 2 + b.sd, dM = V3(ax.x + Math.cos(az) * 0.32, ax.y, ax.z + Math.sin(az) * 0.32).normalize(), lM = 0.09 * sstep(m, b.t + 400, b.t + 500);
        B.add(_C.copy(top).addScaledVector(dM, lM / 2), dM, 0.014, lM / 0.028, 0.9, 0.93, 0.88, j, 3); if (m < b.t + 500) continue; const tm = top.clone().addScaledVector(dM, 0.09);
        for (let l = 0; l < 3; l++) { const az2 = az + (l - 1) * 0.5, dP = V3(dM.x + Math.cos(az2) * 0.22, dM.y + 0.1, dM.z + Math.sin(az2) * 0.22).normalize(), lP = 0.07 * sstep(m, b.t + 500, b.t + 600); B.add(_C.copy(tm).addScaledVector(dP, lP / 2), dP, 0.011, lP / 0.022, 0.88, 0.92, 0.86, l, 3);
          const nC = Math.floor(clampN((m - b.t - 600 - 20 * hash(j, l, b.sd)) / 32, 0, IS_HEADSET ? 10 : 14)); const tp = tm.clone().addScaledVector(dP, 0.07);
          for (let c = 0; c < nC; c++) { _C.copy(tp).addScaledVector(dP, 0.014 + c * 0.026); _C.x += 0.004 * Math.sin(c * 0.7 + l); B.add(_C, dP, 0.0135, 0, 0.33, 0.55, 0.47, c + l, 4); } } } }
    STATS.mould = moldLen; }
  // the amoeba's cyst, and the amoebae
  CYST.visible = false; if (m >= EV.cyst.t) { fallState(EV.cyst, m, _P); CYST.visible = true; CYST.position.copy(_P); CYST.userData.endo.visible = m < 1500; CYST.userData.ecto.material.opacity = m < 1500 ? 0.55 : 0.32; ANCH.cyst = _P.clone(); }
  AMOEBAE.forEach(A => A.G.visible = false);
  if (m >= 1480) { const list = m < 2580 ? [[0, 0]] : [[1, 0], [2, 1]]; for (const [pi, vi] of list) { const A = AMOEBAE[vi], P = AM_PATH[pi]; A.G.visible = true; pathAt(P, m, _P); pathAt(P, m + 4, _A); const mv = _A.sub(_P);
      const wan = liss(pi * 5 + 2, t * 0.08, 0.03, 0, 0.03, 1, _C); const pos = _P.clone().add(wan); pos.y = GBOT + 0.04; if (m < 1560) pos.copy(SITE.cyst).add(V3(0.12 * sstep(m, 1490, 1560), 0.03, 0));
      const head = mv.lengthSq() > 1e-6 ? Math.atan2(mv.z, mv.x) : Math.atan2(wan.z, wan.x) + t * 0.01; let sc = 0.15; if (m < 1560) sc = 0.15 * Math.max(0.25, sstep(m, 1480, 1560)); if (m > 2540 && m < 2580) sc = 0.15 * (1 - 0.15 * sstep(m, 2540, 2580)); if (m >= 2580 && m < 2700) sc = lerpN(0.12, 0.15, sstep(m, 2580, 2700));
      A.G.position.copy(pos); A.G.rotation.set(0, -head, 0); A.body.scale.set(sc, sc * (m > 2540 && m < 2600 ? 1.6 : 1), sc); A.U.uT.value = t; A.U.uSd.value = pi * 3.1;
      const sp = A.spikes; for (let s = 0; s < 14; s++) { const ang = (s / 13 - 0.5) * 2.8 + 0.1 * Math.sin(t * 0.3 + s), len = sc * (0.25 + 0.14 * Math.sin(t * 0.4 + s * 1.7)); _A.set(Math.cos(ang) * sc * 0.95, 0.01, Math.sin(ang) * sc * 0.95); _B.set(Math.cos(ang), 0.25, Math.sin(ang)).normalize(); _qq.setFromUnitVectors(UPV, _B); _mm.compose(_A, _qq, _C.set(0.004, len, 0.004)); sp.setMatrixAt(s, _mm); } sp.count = 14; sp.instanceMatrix.needsUpdate = true;
      A.nuc.position.set(-0.03 * sc / 0.15, 0.012, 0.01); const ph = (t / 45 + pi * 0.3) % 1, cvr = 0.035 * (sc / 0.15) * (ph < 0.85 ? Math.sqrt(ph / 0.85) : 1 - (ph - 0.85) / 0.15); A.cv.scale.setScalar(Math.max(0.001, cvr)); A.cv.position.set(-0.08 * sc / 0.15, 0.015, 0.05 * sc / 0.15);
      const eat = m < 1590 ? 2 : Math.min(16, 3 + Math.floor((m - 1590) / 25) % 14); for (let f = 0; f < 16; f++) { const on = f < eat, a = hash(f, 1, 77) * 6.283, r = 0.03 + 0.07 * hash(f, 2, 77); _mm.compose(_A.set(Math.cos(a) * r * sc / 0.15, 0.012, Math.sin(a) * r * sc / 0.15), _qq.identity(), _C.setScalar(on ? 0.011 : 0.0001)); A.food.setMatrixAt(f, _mm); } A.food.instanceMatrix.needsUpdate = true;
      ANCH["amoeba" + vi] = pos.clone(); } STATS.amoebae = list.length; }
  // the algae
  let vi = 0, nAlga = 0; for (const V of ALGAV) V.G.visible = false;
  for (const A of ALGAE) { if (m < A.swim0 && !(A.gen === 0 && m >= EV.alga.t)) continue; const ghost = A.settle && m >= A.hatch + 30; const V = ALGAV[vi++]; if (!V) break; V.G.visible = true;
    let pos = _P, swimming = false; if (A.gen === 0 && m < A.swim0) fallState(EV.alga, m, _P);
    else if (m < A.swim1) { algaSwim(A, t, _P); swimming = true; if (A.parent) { const st = A.parent.settle.clone().add(V3(((A.k & 1) - 0.5) * 0.04, 0, ((A.k >> 1) - 0.5) * 0.04)); _P.lerp(st, 1 - sstep(m, A.swim0, A.swim0 + 10)); } }
    else { algaSwim(A, t, _A); _P.copy(_A).lerp(A.settle, sstep(m, A.swim1, A.swim1 + 3)); }
    V.G.position.copy(pos); if (swimming) { algaSwim(A, t + 0.03, _B); const v = _B.sub(algaSwim(A, t, _C)); if (v.lengthSq() > 1e-10) { V.G.quaternion.setFromUnitVectors(UPV, v.normalize()); V.G.rotateY(t * 3); } } else V.G.quaternion.identity();
    V.wall.visible = true; const d0 = A.div0, k1 = sstep(m, d0, d0 + 80), k2 = sstep(m, d0 + 80, d0 + 160), out = sstep(m, A.hatch, A.hatch + 30);
    V.protos.forEach((p, j) => { p.visible = false; }); if (!ghost) { const nP = m < d0 || !A.settle ? 1 : m < d0 + 80 ? (k1 > 0.02 ? 2 : 1) : 4;
      for (let j = 0; j < nP; j++) { const p = V.protos[j]; p.visible = true; let sx = 0.04, sy = 0.05, sz = 0.04, x = 0, z = 0; if (nP >= 2) { sx = 0.04 - 0.019 * (nP === 2 ? k1 : 1); x = (j & 1 ? 1 : -1) * 0.019 * (nP === 2 ? k1 : 1); } if (nP === 4) { sz = 0.04 - 0.019 * k2; z = (j >> 1 ? 1 : -1) * 0.019 * k2; sy = 0.045; }
        p.position.set(x * (1 + 2 * out), 0, z * (1 + 2 * out)); p.scale.set(sx, sy, sz); p.userData.eye.position.set(0.97, 0.25, 0); p.userData.eye.scale.set(0.0015 / sx, 0.0045 / sy, 0.0045 / sz); } nAlga += nP; }
    const fl = ghost ? 0 : A.gen === 0 && m < A.swim0 ? 0.12 : m < A.swim1 ? 0.12 * (A.parent ? sstep(m, A.swim0, A.swim0 + 6) : 1) : 0.12 * (1 - sstep(m, A.swim1, A.swim1 + 15));
    V.flags.forEach(f => { f.visible = fl > 0.003 && (m < d0 || !A.settle); f.material.uniforms.uLen.value = fl; f.material.uniforms.uPh.value = t * 3 + A.i * 0.1; f.position.set(0, 0.048, 0); });
    if (!ANCH.alga && !ghost) ANCH.alga = V.G.position.clone(); if (ghost && !ANCH.algaGhost) ANCH.algaGhost = V.G.position.clone(); }
  if (nAlga) STATS.algae = nAlga;
  B.end(); SCARS.count = 0; for (let i = 0; i < scars.length && SCARS.count < 200; i += 2) { _qq.setFromUnitVectors(V3(0, 0, 1), scars[i + 1]); _mm.compose(scars[i], _qq, _C.setScalar(0.0045)); SCARS.setMatrixAt(SCARS.count++, _mm); } SCARS.instanceMatrix.needsUpdate = true; }
// ---------- the time line: the slider's share goes to the events, not the clock. Arrivals are shown in slow motion (a grain falls 2 m here in a fiftieth
// of a second), division and growth in time-lapse ----------
const PACE = (() => { const hS = hitTime(EV.saliva), hd = hitTime(EV.dust), seg = [[0.035, 3], [0.015, EV.dust.t - 0.00005], [0.012, hd], [0.012, bottomTime(EV.dust) + 0.002], [0.03, EV.flake.t - 0.0001], [0.012, hitTime(EV.flake) + 0.0002], [0.012, 44], [0.012, 46],
  [0.015, 90], [0.014, 90.7], [0.012, EV.mold.t - 0.0002], [0.014, hitTime(EV.mold) + 0.0002], [0.03, EV.saliva.t - 0.00003], [0.014, hS + 0.00003], [0.02, hS + STREP_SINK], [0.025, D1 - 30], [0.03, D1 + 8],
  [0.015, EV.yeast.t - 0.0002], [0.01, hitTime(EV.yeast) + 0.0002], [0.012, bottomTime(EV.yeast) + 0.05], [0.04, EV.alga.t - 0.0002], [0.01, hitTime(EV.alga) + 0.0005], [0.012, hitTime(EV.alga) + 1.5],
  [0.035, EV.cyst.t - 0.0002], [0.01, hitTime(EV.cyst) + 0.0002], [0.012, bottomTime(EV.cyst) + 0.05], [0.05, 1320], [0.04, 1590], [0.03, 1640], [0.06, 2560], [0.025, 2660], [0.08, 3600], [0.085, 4320]];
  const tot = seg.reduce((a, s) => a + s[0], 0), K = [[0, 0]]; let f = 0; for (const [sh, mm] of seg) { f += sh / tot; K.push([f, mm]); } K[K.length - 1][0] = 1; return K; })();
const pace = f => { for (let k = 1; k < PACE.length; k++) if (f <= PACE[k][0]) return lerpN(PACE[k - 1][1], PACE[k][1], (f - PACE[k - 1][0]) / (PACE[k][0] - PACE[k - 1][0])); return 4320; };
// how fast time runs now: simulated seconds per second of yours
function simRate(p) { const e = 0.0005, a = Math.max(0, p - e), b = Math.min(1, p + e); return (pace(b) - pace(a)) / (b - a) * 60 / PLAY_SECONDS * SPEEDS[PLAY.si]; }
// ---------- what is happening, in plain words ----------
const WORDS = [
  [EV.dust.t - 0.00005, "Fresh from the tap", "Tap water is clean but not sterile: it carries roughly 1,000 to 100,000 bacteria per millilitre, mostly ones that live in the slime lining the pipes, which the chlorine slows but doesn't kill. This glass holds 3.4 nanolitres, so it gets less than one on average: this one got one, a Pseudomonas, a rod 2 µm long (2 cm here), swimming about 25 µm a second (25 cm/s here) by spinning its flagellum. Above it the room's air carries dust, skin flakes, spores and droplets, slowly settling. (A real drop this small would dry up in seconds; this glass stands in air saturated with water, like a lab's humid chamber.)"],
  [bottomTime(EV.dust) + 0.002, "Dust falls in", "A grain of quartz 12 µm across. In air it falls about 1.2 cm a second, 115 m/s here, so it is shown slowed down several hundred times. It carries three Bacillus spores: cells packed into a tough, glassy coat, able to wait for years for water and food. In the water it sinks to the bottom in under a second."],
  [EV.flake.t - 0.0001, "The tap bacterium swims", "Bacteria in water mostly don't drift: this one swims in straight runs, reverses and turns. At its size water feels as thick as honey does to you: when it stops spinning its flagellum it stops dead within a millionth of a metre."],
  [44, "A flake of skin", "You shed tens of thousands of dead skin cells a minute; much of house dust is skin. This one is a single flat cell 35 µm across but under 1 µm thick, drifting down at about 2 mm a second. Its oily surface keeps it floating for a while. On it ride a few Staphylococcus epidermidis, the commonest bacterium on human skin: spheres 1 µm across in grape-like bunches."],
  [46, "The tap bacterium sticks to the glass", "After about 45 minutes it touches the wall and sticks, first loosely, then for good with sticky threads and a little glue, and stops swimming. Most bacteria in water live on surfaces like this: a layer of microbes on a surface is a biofilm."],
  [90.7, "The skin flake sinks", "Wetted at last, the flake sinks to the bottom, carrying its staphylococci."],
  [hitTime(EV.mold) + 0.0002, "Mould spores", "A chain of four Penicillium spores, each about 3 µm, blue-green. They fall slowly, about 0.3 mm a second (3 m/s here), and stay on the surface: their coat repels water, so they float half in the air."],
  [hitTime(EV.saliva) + 0.00003, "Someone talks over the glass", "Talking sprays droplets of saliva. This one is 40 µm across (40 cm here) and falls about 5 cm a second (500 m/s here); shown slowed about a thousand times. It brings mouth bacteria, and more important, food: sugars and proteins from the saliva. Until now the water held almost nothing to eat."],
  [hitTime(EV.saliva) + STREP_SINK, "Mouth bacteria sinking", "Streptococci, round cells about 1 µm across in short chains. They sink about 0.3 µm a second (3 mm/s here) and tremble: water molecules hitting them from every side knock them about (Brownian motion)."],
  [D1 - 30, "Waking up", "The saliva's amino acids and sugars are what the Bacillus spores were waiting for: they lose their glassy brightness as water floods in (germination), swell, and an hour later a new rod pushes out of each cracked coat. The mould spores begin to swell too."],
  [D1 + 8, "A bacterium divides", "Binary fission: the Pseudomonas has grown to twice its length and copied its DNA; a ring of protein tightens round its middle and the wall grows inward, pinching it into two. In this thin broth it takes 2 to 3 hours; in a rich lab broth, 30 minutes. The two daughters stay stuck to the glass and to each other: a microcolony begins."],
  [bottomTime(EV.yeast) + 0.05, "A yeast", "A Rhodotorula, a pink yeast common in household air and on damp surfaces: an oval cell 4 µm long. It sinks to the bottom in about a minute and a half."],
  [EV.alga.t - 0.0002, "Colonies", "Each founder is becoming a colony, wrapped in the slime it makes (the faint glassy mound): a mix of sugars, proteins and DNA that glues the cells down. The streptococci divide in one direction only, so they make chains; the staphylococci in three directions in turn, so they make bunches; the Bacillus rods make chains. The yeast doesn't split: it buds."],
  [hitTime(EV.alga) + 1.5, "A green alga", "Chlamydomonas, a single green cell 10 µm long, blown in from soil or a puddle. It swims about 100 µm a second (1 m/s here, at its real speed) with its two flagella in a breaststroke (beating about 50 times a second, shown slowed), steering toward light with its orange-red eyespot. Its cup-shaped chloroplast makes food from light."],
  [EV.cyst.t - 0.0002, "Budding, and threads", "The yeast's buds swell from the mother cell until they separate, each leaving a ring scar on the mother. The mould spores have each sent out a thread (hypha), about 2.5 µm wide and growing about 12 µm an hour at its tip, branching behind it and spreading over the surface."],
  [bottomTime(EV.cyst) + 0.05, "An amoeba's cyst", "Acanthamoeba lives in soil, dust and tap water. It survives drying as a cyst: a double wall, the outer one wrinkled, 15 µm across, here riding a speck of clay. (The big pond amoeba, Amoeba proteus, up to 0.75 mm long, would be 7.5 m here: it wouldn't fit in this glass, and it can't survive drying, so it never comes through the air.)"],
  [1320, "At night the alga divides", "In the dark the alga settles, sheds its flagella and divides twice inside its own cell wall; at dawn four daughters grow flagella and swim out, leaving the empty wall. (The room's lights dim at night here.)"],
  [1590, "The amoeba comes out", "Sensing bacteria, the amoeba leaves its cyst: a flat crawling cell about 30 µm across. Its front is a broad, clear sheet (the leading pseudopod); along it stand thin spikes (acanthopodia). Inside: one nucleus with a big dark nucleolus, and a contractile vacuole that fills and empties about once a minute, pumping out water."],
  [1640, "The amoeba eats", "It crawls onto a patch of streptococci and swallows them one at a time: its membrane flows round each and closes it in a food vacuole (phagocytosis). An amoeba like this can eat hundreds of bacteria an hour, leaving a cleared trail."],
  [2560, "A biofilm", "Every surface now carries colonies, each in its slime. Some Pseudomonas leave their colony and swim off to start new ones elsewhere on the glass. By the end of the first day the food from the saliva and the skin flake is mostly taken up, and growth slows: most colonies stop at a few hundred to a thousand cells."],
  [2660, "The amoeba divides", "Well fed, it rounds up and splits in two, its nucleus first and then the cell (binary fission), in about an hour. Each daughter crawls off to graze a different colony."],
  [3600, "Food runs out", "The Bacillus cells each build a spore inside themselves, a bright oval at one end, ready to wait out the hard times; then the old cell breaks open and frees it. On the surface the mould's threads send up stalks into the air."],
  [4321, "New spores", "Each stalk ends in a little brush (Penicillium means little brush), each bristle pinching off a chain of new blue-green spores, ready for the next draft to carry away. Three days: from eight arrivals, a few thousand cells. Real tap water left standing a few days regrows to tens or hundreds of thousands of bacteria per millilitre."]];
function wordsAt(m) { for (const w of WORDS) if (m < w[0]) return w; return WORDS[WORDS.length - 1]; }
const fmt = n => Math.round(n).toLocaleString("en-US");
function countLine() { const s = STATS, parts = []; for (const [k, lab] of [["Pseudomonas", "Pseudomonas"], ["Streptococcus", "Streptococcus"], ["Staphylococcus", "Staphylococcus"], ["Bacillus", "Bacillus"], ["yeast", "yeast"], ["algae", "algae"], ["amoebae", "amoebae"]]) if (s[k]) parts.push(`${lab} ${fmt(s[k])}`); if (s.mould) parts.push(`mould thread ${fmt(s.mould / UM)} µm`); return parts.length ? "Cells now: " + parts.join(" · ") : ""; }
// ---------- labels: the names of what is in view, the newest event's first ----------
function labelItems(m) { const A = ANCH, it = [], add = (p, text) => { if (p && it.length < 6) it.push({ p, text }); };
  if (A.drop) add(A.drop, "droplet of saliva, 40 µm"); if (A.strepSink) add(A.strepSink, "Streptococcus from the mouth, sinking");
  if (A.tap) add(A.tap, m < 44 ? "Pseudomonas from the tap: a rod 2 µm long, swimming" : "Pseudomonas: stuck to the glass");
  if (A.swarm) add(A.swarm, "Pseudomonas leaving to start a new colony");
  if (A.dust && m < 900) add(A.dust, "dust: a quartz grain 12 µm across"); if (A.spores && m < 560) add(A.spores, m < 380 ? "Bacillus spores" : m < 440 ? "Bacillus spore germinating" : "a new Bacillus rod leaving its spore coat");
  if (A.yeastFall) add(A.yeastFall, "yeast (Rhodotorula), 4 µm");
  if (A.amoeba0) add(A.amoeba0, m < 1590 ? "amoeba (Acanthamoeba) coming out of its cyst" : m > 2540 && m < 2700 ? "amoeba dividing" : "amoeba (Acanthamoeba), 30 µm, eating bacteria"); if (A.amoeba1) add(A.amoeba1, "amoeba (daughter)");
  if (A.cyst && m < 1600) add(A.cyst, "amoeba cyst on a speck of clay, 15 µm");
  if (A.alga) add(A.alga, "green alga (Chlamydomonas), 10 µm"); if (A.algaGhost && m < 1500) add(A.algaGhost, "the alga's empty wall");
  if (A.flake) add(A.flake, m < 92 ? "skin flake: one dead skin cell, 35 µm" : "skin flake with Staphylococcus");
  if (A.brush) add(A.brush, "mould spore brush (Penicillium)"); else if (A.hypha) add(A.hypha, "mould thread (hypha)"); else if (A.mold) add(A.mold, "mould spores (Penicillium), floating");
  for (const [k, txt] of [["Pseudomonas", "Pseudomonas colony in its slime"], ["Streptococcus", "Streptococcus chains"], ["Bacillus", m > 2900 ? "Bacillus making spores" : "Bacillus chains"], ["yeast", "pink yeast, budding"]]) if (A[k] && !(k === "Pseudomonas" && A.tap)) add(A[k].p, txt);
  return it; }
function showLabels(m) { if (!VIEW.labels) { LBL.hide(); return; } const camL = GLW.worldToLocal(camera.position.clone()), items = labelItems(m).map((o, i) => { const p = o.p, d = V3(camL.x - p.x, 0, camL.z - p.z); if (d.lengthSq() < 1e-6) d.set(1, 0, 0); d.normalize();
    const out = V3(p.x, 0, p.z), side = V3(-d.z, 0, d.x), lp = p.clone().addScaledVector(d, 0.85 - Math.max(-0.5, out.dot(d))).addScaledVector(side, (i % 2 ? 1 : -1) * 0.15); lp.y = clampN(p.y + 0.1 + 0.08 * (i % 3), 0.2, 2.8);
    return { text: o.text, at: GLW.localToWorld(p.clone()), pos: GLW.localToWorld(lp) }; }); LBL.show(items); }
// ---------- where a screen's camera looks: the newest event, close up ----------
const FOCUS = [[EV.dust.t - 0.002, bottomTime(EV.dust) + 0.01, () => ANCH.dust, 2.4], [EV.flake.t - 0.0003, 46, () => ANCH.flake, 2.2], [EV.mold.t - 0.0003, hitTime(EV.mold) + 0.01, () => ANCH.mold, 2.4], [EV.saliva.t - 0.0001, hitTime(EV.saliva) + STREP_SINK, () => ANCH.drop || ANCH.strepSink, 2.4],
  [D1 - 30, D1 + 8, () => ANCH.Pseudomonas && ANCH.Pseudomonas.p, 0.45], [EV.yeast.t - 0.0003, bottomTime(EV.yeast) + 0.05, () => ANCH.yeastFall, 2.2], [EV.alga.t - 0.0003, hitTime(EV.alga) + 1.5, () => ANCH.alga, 1.4], [EV.cyst.t - 0.0003, bottomTime(EV.cyst) + 0.05, () => ANCH.cyst, 2.2],
  [1480, 1640, () => ANCH.amoeba0, 1.0], [2560, 2660, () => ANCH.amoeba0, 1.0], [3500, 4320, () => ANCH.brush, 1.6]];
const FT = { p: V3(0, 0.95, 0), d: 4.2 };
let lastM = 0;
registerPhase({ id: "glass", m0: 0, m1: 4320, p0: 0, p1: 1, group: LIFE, pace,
  draw(m, dt) { const rate = simRate(PLAY.p); MOT.rate = Math.min(1, rate); MOT.t += dt * MOT.rate; const nk = nightK(m); HEMI.intensity = 1.4 * (1 - 0.45 * nk); SUN.intensity = 2.2 * (1 - 0.65 * nk); FILL.intensity = 0.8 * (1 - 0.4 * nk);
    drawAll(m); showLabels(m); const [, title, text] = wordsAt(m), slow = rate < 0.8 ? `slow motion: slowed ${fmt(1 / Math.max(rate, 1e-6))} times` : rate > 1.5 ? `time-lapse ×${fmt(rate)} (swimming and jiggling at real speed)` : "real speed";
    return { title, text, count: countLine(), slow }; },
  frame() { let tgt = null, d = 4.2, key = -1; const m = minutesOf(PLAY.p); FOCUS.forEach(([a, b, f, dd], i) => { if (m >= a && m <= b) { const p = f(); if (p) { tgt = p; d = dd; key = i; } } }); if (!tgt) tgt = V3(0, 0.95, 0);
    // a new event: the camera turns to it and comes close; otherwise your own zoom is kept
    if (key !== FT.key) { FT.key = key; FT.t = performance.now(); } FT.p.lerp(tgt, 0.06); return { target: GLW.localToWorld(FT.p.clone()), dist: performance.now() - FT.t < 2500 ? d : undefined }; } });
// ---------- mixed reality: the glass stands on your floor about 1.8 m in front of you; the panel to your left ----------
const MRS = { on: false, placed: false };
function placeInRoom() { const head = camera.getWorldPosition(V3()), f = V3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize(); GLW.position.set(head.x + f.x * 1.8, 0, head.z + f.z * 1.8); GLW.rotation.set(0, Math.atan2(f.x, f.z), 0); MRS.placed = true; placePanel(); }
function placePanel() { const head = camera.getWorldPosition(V3()), f = V3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize(), side = V3(f.z, 0, -f.x); PANEL.m.position.copy(head).addScaledVector(f, 0.9).addScaledVector(side, 0.6).setY(Math.max(1.0, head.y - 0.25)); PANEL.m.lookAt(head.x, PANEL.m.position.y, head.z); }
// ---------- controls ----------
let started = false, orbit = { yaw: 0.5, pitch: 0.12, dist: 4.2 }, drag = null; const keys = {}, prevB = {};
function begin() { if (started) return; started = true; document.getElementById("intro")?.classList.add("gone"); HTMLP.style.display = "block"; say("Space pauses · ← → move through time · [ ] speed · L labels · drag to walk round, wheel to zoom", 9); }
document.getElementById("intro")?.addEventListener("click", begin);
renderer.domElement.addEventListener("pointerdown", e => { begin(); drag = { x: e.clientX, y: e.clientY }; });
addEventListener("pointermove", e => { if (!drag) return; orbit.yaw -= (e.clientX - drag.x) * 0.005; orbit.pitch = clampN(orbit.pitch + (e.clientY - drag.y) * 0.005, -0.3, 1.45); drag.x = e.clientX; drag.y = e.clientY; });
addEventListener("pointerup", () => { drag = null; });
addEventListener("wheel", e => { orbit.dist = clampN(orbit.dist * (1 + Math.sign(e.deltaY) * 0.08), 0.15, 30); });
addEventListener("keydown", e => { keys[e.code] = true; if (!started) return; if (e.code === "Space") { PLAY.on = !PLAY.on; e.preventDefault(); } if (e.code === "KeyL") VIEW.labels = !VIEW.labels; if (e.code === "BracketRight") { PLAY.si = Math.min(SPEEDS.length - 1, PLAY.si + 1); say(`Speed ×${SPEEDS[PLAY.si]}`, 2); } if (e.code === "BracketLeft") { PLAY.si = Math.max(0, PLAY.si - 1); say(`Speed ×${SPEEDS[PLAY.si]}`, 2); } if (e.code === "Home") PLAY.p = 0; });
addEventListener("keyup", e => keys[e.code] = false);
for (let i = 0; i < 2; i++) { rig.add(renderer.xr.getController(i)); rig.add(renderer.xr.getControllerGrip(i)); }
async function enterXR(mode) { const s = await navigator.xr.requestSession(mode, { optionalFeatures: ["local-floor"] }); renderer.xr.setReferenceSpaceType("local-floor"); await renderer.xr.setSession(s); begin(); camera.position.set(0, 0, 0); MRS.on = mode === "immersive-ar"; MRS.placed = false; LAB.visible = !MRS.on; scene.background = MRS.on ? null : BG; PANEL.m.visible = true;
  s.addEventListener("end", () => { MRS.on = false; LAB.visible = true; scene.background = BG; PANEL.m.visible = false; camera.position.set(0, 1.6, 6); GLW.position.set(0, 0, 0); GLW.rotation.set(0, 0, 0); }); }
const VRB = document.getElementById("vr"), ARB = document.createElement("button"); ARB.style.cssText = "display:none;position:fixed;right:18px;bottom:70px;z-index:6;padding:12px 20px;font:600 15px -apple-system,sans-serif;border:0;border-radius:10px;background:#2a5a8a;color:#fff;cursor:pointer"; document.body.appendChild(ARB);
if (navigator.xr) { navigator.xr.isSessionSupported("immersive-ar").then(ok => { if (ok) { ARB.textContent = "Mixed reality: on your floor"; ARB.style.display = "block"; ARB.onclick = () => enterXR("immersive-ar"); } }).catch(() => {}); navigator.xr.isSessionSupported("immersive-vr").then(ok => { if (ok && VRB) { VRB.textContent = "Enter VR"; VRB.style.display = "block"; VRB.onclick = () => enterXR("immersive-vr"); } }).catch(() => {}); }
// the three days take about 10 minutes to play at speed 1
const PLAY_SECONDS = 600;
// ---------- each frame ----------
const clock = new THREE.Clock(); let frame = 0, curPhase = null;
renderer.setAnimationLoop(() => { const dt = Math.min(clock.getDelta(), 0.1); frame++; const vr = renderer.xr.isPresenting;
  if (vr) { if (!MRS.placed && camera.getWorldPosition(V3()).y > 0.5) placeInRoom();
    for (const src of renderer.xr.getSession()?.inputSources || []) { const gp = src.gamepad; if (!gp) continue; const a = gp.axes, ax = a.length >= 4 ? a[2] : a[0];
      if (src.handedness === "right") { const bA = gp.buttons[4]?.pressed, bB = gp.buttons[5]?.pressed; if (bA && !prevB.a) PLAY.on = !PLAY.on; if (bB && !prevB.b) VIEW.labels = !VIEW.labels; prevB.a = bA; prevB.b = bB; if (Math.abs(ax) > 0.2) PLAY.p = clampN(PLAY.p + ax * dt * 0.02, 0, 1); }
      else { if (Math.abs(ax) > 0.6 && !prevB.sp) { PLAY.si = clampN(PLAY.si + Math.sign(ax), 0, SPEEDS.length - 1); prevB.sp = true; say(`Speed ×${SPEEDS[PLAY.si]}`, 2); } else if (Math.abs(ax) < 0.3) prevB.sp = false; } } }
  else { const fr = curPhase && curPhase.frame ? curPhase.frame() : null, tgt = fr ? fr.target : GLW.position.clone(); if (fr && fr.dist) orbit.dist = lerpN(orbit.dist, fr.dist, Math.min(1, dt * 1.5)); camera.position.set(tgt.x + Math.sin(orbit.yaw) * Math.cos(orbit.pitch) * orbit.dist, tgt.y + Math.sin(orbit.pitch) * orbit.dist, tgt.z + Math.cos(orbit.yaw) * Math.cos(orbit.pitch) * orbit.dist); camera.lookAt(tgt);
    if (keys.ArrowRight) PLAY.p = Math.min(1, PLAY.p + dt * 0.02); if (keys.ArrowLeft) PLAY.p = Math.max(0, PLAY.p - dt * 0.02); }
  if (PLAY.on && started && !(keys.ArrowLeft || keys.ArrowRight)) { PLAY.p += dt * SPEEDS[PLAY.si] / PLAY_SECONDS; if (PLAY.p >= 1) { PLAY.p = 1; PLAY.on = false; } }
  const m = minutesOf(PLAY.p), ph = phaseAt(PLAY.p); if (ph !== curPhase) { if (curPhase && curPhase.exit) curPhase.exit(); curPhase = ph; if (ph && ph.enter) ph.enter(); }
  const st = ph ? ph.draw(m, dt) : { title: "", text: "" }; if (frame % 6 === 0 || !PANEL.key) drawPanel(st, m);
  if (msgT > 0) { msgT -= dt; if (msgT <= 0) MSG.style.display = "none"; }
  renderer.render(scene, camera); });
