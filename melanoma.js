// melanoma.js -- a station on the skin at ×10,000 (a micrometre is a centimetre), in mixed reality, beside a melanoma that grows into a mole you can
// see, spreads, invades and metastasises, and is treated. Your room is the station, and the whole station is a lift: open its shutters to look out
// over the skin; send it down through the epidermis to where melanoma starts, and on into the dermis where its cells get into a lymph vessel. Time
// runs at real rates you can speed up; the treatments are surgery (a scalpel cutting round it with a safety margin) and immunotherapy (T cells set
// loose on it). Built into melanoma.html by build.py.
const IS_HEADSET = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, stencil: true }); renderer.localClippingEnabled = true; renderer.setClearColor(0x000000, 0); renderer.setPixelRatio(Math.min(devicePixelRatio, IS_HEADSET ? 1 : 2)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.xr.enabled = true; document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.01, 2500), rig = new THREE.Group(); rig.add(camera); scene.add(rig); camera.position.set(0, 1.6, 6);
addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clampN = THREE.MathUtils.clamp, lerpN = THREE.MathUtils.lerp, sstep = (x, a, b) => { const t = clampN((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function hash(i, j, k = 0) { let h = (Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263) + Math.imul((k | 0) + 7919, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1103515245); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
const HEMI = new THREE.HemisphereLight(0xf4f8ff, 0x404650, 1.4); scene.add(HEMI); const SUN = new THREE.DirectionalLight(0xffffff, 2.2); SUN.position.set(3, 8, 4); scene.add(SUN); const FILL = new THREE.DirectionalLight(0xc8d8ff, 0.8); FILL.position.set(-4, 3, -3); scene.add(FILL);
// ---------- the frame: the room's coordinates, the clock, messages ----------
// World coordinates are the room's (metres, y up, the floor at y 0). In mixed reality that is your real room as the headset knows it; on a screen or in
// VR, a plain dark room 4 m square and 3.05 m (10 ft) high.
// the room's walls (floor segments with normals pointing into the room) and ceiling height; replaced by your real room's when the headset gives them
const ROOM = { walls: [], H: 3.05, cx: 0, cz: 0, src: "the default 4 m room" };
function setBoxRoom(cx, cz, w, d) { ROOM.walls = [{ a: [cx - w / 2, cz - d / 2], b: [cx + w / 2, cz - d / 2], n: [0, 1] }, { a: [cx + w / 2, cz - d / 2], b: [cx + w / 2, cz + d / 2], n: [-1, 0] }, { a: [cx + w / 2, cz + d / 2], b: [cx - w / 2, cz + d / 2], n: [0, -1] }, { a: [cx - w / 2, cz + d / 2], b: [cx - w / 2, cz - d / 2], n: [1, 0] }]; ROOM.cx = cx; ROOM.cz = cz; }
setBoxRoom(0, 0, 4, 4);
// the clock: simulated seconds since you came in. Molecules move very fast: speed 2^k times real time, k from -33 (about a tenth of a nanosecond each
// second) to -6 (16 ms each second); it starts at 2^-27, about 7.5 ns each second, where the tumbling is easy to watch; speed it up toward milliseconds to
const VIEW = { labels: true };
const BG = new THREE.Color(0x0b0d10); scene.background = BG;
// the stand-in room (screen and VR): a dark floor and faint walls
const LAB = new THREE.Group(); scene.add(LAB);
{ const fl = new THREE.Mesh(new THREE.PlaneGeometry(4, 4).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.95 })); LAB.add(fl);
  const wm = new THREE.MeshStandardMaterial({ color: 0x23282f, roughness: 1, side: THREE.BackSide }); const box = new THREE.Mesh(new THREE.BoxGeometry(4, 3.05, 4), wm); box.position.y = 1.525; LAB.add(box); }
function wrapText(g, txt, x, y, w, lh) { let line = ""; for (const word of txt.split(" ")) { if (g.measureText(line + word).width > w && line) { g.fillText(line, x, y); y += lh; line = ""; } line += word + " "; } g.fillText(line, x, y); return y + lh; }
const MSG = document.createElement("div"); MSG.style.cssText = "position:fixed;left:50%;bottom:74px;transform:translateX(-50%);z-index:3;background:rgba(6,18,24,.82);border:1px solid rgba(143,240,255,.45);color:#d8f6ff;font:14px/1.5 -apple-system,Helvetica,sans-serif;padding:8px 16px;border-radius:8px;display:none;max-width:70vw"; document.body.appendChild(MSG); let msgT = 0;
function say(s, sec = 6) { MSG.textContent = s; MSG.style.display = renderer.xr.isPresenting ? "none" : "block"; msgT = sec; }
const rnd = Math.random, gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2832 * v); };
const timeWords = s => s < 1e-6 ? (s * 1e9).toFixed(s < 1e-8 ? 2 : 1) + " ns" : s < 1e-3 ? (s * 1e6).toFixed(s < 1e-5 ? 2 : 1) + " µs" : s < 1 ? (s * 1e3).toFixed(s < 1e-2 ? 2 : 1) + " ms" : s.toFixed(2) + " s";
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
  const _c = V3(), _rc = new THREE.Raycaster(), _dir = V3();
  // a label is not drawn through a wall: if solid base metalwork stands between your eye and the thing, the label is hidden
  function blocked(at) { const d = _dir.copy(at).sub(_c), len = d.length(); if (len < 0.3) return false; _rc.set(_c, d.divideScalar(len)); _rc.far = len - 0.25;
    const solids = []; if (typeof BASE !== "undefined" && BASE.g) solids.push(BASE.g); if (typeof LOCK !== "undefined" && LOCK.g) solids.push(LOCK.g); if (typeof HUT !== "undefined") solids.push(HUT);
    for (const g of solids) { const h = _rc.intersectObject(g, true); if (h.length) return true; } return false; }
  function show(items) { camera.getWorldPosition(_c); items = items.filter(it => !it || !blocked(it.at)); while (pool.length < items.length) pool.push(make());
    pool.forEach((L, i) => { const it = items[i], on = !!it; L.sp.visible = L.ln.visible = L.br.visible = on; if (!on) return; const right = it.pos.clone().project(camera).x >= it.at.clone().project(camera).x; text(L, it.text, right);
      const d = Math.max(0.2, _c.distanceTo(it.pos)), h = d * (renderer.xr.isPresenting ? 0.075 : 0.1); L.sp.scale.set(h * 8, h, 1); L.sp.center.set(right ? 0 : 1, 138 / 256 * 0 + 0.46); L.sp.position.copy(it.pos);
      const db = Math.max(0.2, _c.distanceTo(it.at)), bs = db * 0.065; L.br.position.copy(it.at); L.br.scale.set(bs, bs, 1);
      const a = L.ln.geometry.attributes.position, dir = it.pos.clone().sub(it.at), off = Math.min(dir.length(), bs * 0.5); dir.normalize(); a.setXYZ(0, it.at.x + dir.x * off, it.at.y + dir.y * off, it.at.z + dir.z * off); a.setXYZ(1, it.pos.x, it.pos.y, it.pos.z); a.setXYZ(2, it.pos.x, it.pos.y, it.pos.z); a.needsUpdate = true; }); }
  return { show, hide: () => show([]), G }; })();
// ---------- the skin of the upper back, at ×10,000: a micrometre is a centimetre ----------
// You stand on it; nothing here moves but you. The surface is the stratum corneum: flat dead cells (corneocytes) 30-40 µm across, 30-40 cm here,
// overlapping like roof shingles, crossed by the furrows of the skin's surface lines (0.2-0.5 mm apart: 2-5 m here). Fine (vellus) hairs 30-40 µm
// thick rise out of it. The melanoma grows at the origin; the base and the shaft stand beside it. Depths, real (here ×10,000): the dead layer
// 15 µm (15 cm), the living epidermis to 0.1 mm (1 m), where the melanocytes sit on the basement membrane; the dermis 1-2 mm (10-20 m).
const WORLD = new THREE.Group(); scene.add(WORLD);
// there is no stand-in room in this one: you are outdoors on the skin, so the plain dark box from the shared frame is dropped
LAB.visible = false; LAB.parent && LAB.parent.remove(LAB);
// (the outside is simply the world now: nothing is masked, so this just passes a material through)
const wmat = m => m;
const SUNDIR = V3(0.45, 0.8, 0.35).normalize();
SUN.position.copy(SUNDIR).multiplyScalar(300); SUN.intensity = 1.5; HEMI.intensity = 0.55; HEMI.color.set(0xeaf0ff); HEMI.groundColor.set(0x6b4a3c);
// the sun throws real shadows: without them everything reads as flat plastic however right its shape is
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
SUN.castShadow = true; SUN.shadow.mapSize.set(IS_HEADSET ? 1024 : 2048, IS_HEADSET ? 1024 : 2048);
SUN.shadow.camera.near = 1; SUN.shadow.camera.far = 420; SUN.shadow.bias = -0.0008; SUN.shadow.normalBias = 0.04;
{ const c = SUN.shadow.camera; c.left = -26; c.right = 26; c.top = 26; c.bottom = -26; c.updateProjectionMatrix(); }
scene.add(SUN.target);
// down the shaft the sun does not reach: the hoist carries its own lamp, and the hall is lit by its own lights
const CABLAMP = new THREE.PointLight(0xfff0d4, 0, 16, 1.6); CABLAMP.castShadow = false; scene.add(CABLAMP);
const HALLLAMP = new THREE.PointLight(0xfff4e4, 0, 11, 1.5); scene.add(HALLLAMP);
// how dark it is where you are: at the surface, daylight; down the bore, only the lamp
function lightFor(headY, headLocal) {
  const below = clampN(-headY / 2.2, 0, 1);
  SUN.intensity = lerpN(1.5, 0.04, below); HEMI.intensity = lerpN(0.55, 0.1, below);
  CABLAMP.intensity = lerpN(0.0, 3.4, below);
}
const SKY = new THREE.Mesh(new THREE.SphereGeometry(1600, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
  vertexShader: "varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: "varying vec3 vD; void main(){ float h = clamp(vD.y, -0.3, 1.0); vec3 c = mix(vec3(0.80, 0.76, 0.72), vec3(0.58, 0.68, 0.82), smoothstep(-0.1, 0.9, h)); gl_FragColor = vec4(c, 1.0); }" }));
SKY.renderOrder = -10; WORLD.add(SKY);
// the surface's shape: the broad furrows of the skin lines, and the slight relief of the plates
function skinY(x, z) {
  const f1 = Math.sin(x * 0.19 + Math.sin(z * 0.13) * 1.6), f2 = Math.sin(z * 0.17 - Math.sin(x * 0.11) * 1.4);
  return -0.3 * Math.pow(Math.abs(f1 * f2), 0.6) - 0.05 * Math.sin((x + z) * 0.31 + 1.1) - 0.04 * Math.sin(x * 0.9) * Math.sin(z * 0.8);
}
const SKIN_GLSL = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 h22(vec2 p){ float a = h21(p); return vec2(a, h21(p + a + 17.0)); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), f.x), f.y); }
vec3 vor(vec2 p, out vec2 id){ vec2 i = floor(p), f = fract(p); float d1 = 9.0, d2 = 9.0; id = vec2(0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), o = h22(i + g) * 0.8 + 0.1, r = g + o - f; float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; id = i + g; } else if (d < d2) d2 = d; }
  return vec3(sqrt(d1), sqrt(d2), 0.0); }
float lesionEdge(vec2 p, float R){ float a = atan(p.y, p.x); return R * (1.0 + 0.17 * (vn(vec2(a * 2.2, 3.1)) - 0.5) * 2.0 + 0.08 * (vn(vec2(a * 7.0, 9.7)) - 0.5) * 2.0 + 0.03 * (vn(vec2(a * 19.0, 1.3)) - 0.5) * 2.0); }
`;
const LES = { u: { uR: { value: 0 }, uCut: { value: 0 }, uCutA: { value: 40 }, uCutB: { value: 22 }, uGone: { value: 0 }, uScar: { value: 0 }, uHole: { value: 0 } } };
const SKINM = new THREE.MeshStandardMaterial({ color: 0xd8b49a, roughness: 0.86, metalness: 0 });
SKINM.onBeforeCompile = sh => {
  Object.assign(sh.uniforms, LES.u);
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvWP = (modelMatrix * vec4(position, 1.0)).xyz;");
  sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uR, uCut, uCutA, uCutB, uGone, uScar, uHole;\nvarying vec3 vWP;\n" + SKIN_GLSL)
    .replace("#include <normal_fragment_begin>", `#include <normal_fragment_begin>
      { vec2 P2 = vWP.xz; float e = 0.06;
        // the height of the plate pattern, sampled around this point, gives the slope of the surface
        vec2 w0 = P2 + 0.1 * vec2(vn(P2 * 1.7), vn(P2 * 1.7 + 9.0)); vec2 i0; vec3 c0 = vor(w0 / 0.35, i0);
        vec2 wx = (P2 + vec2(e, 0.0)); wx += 0.1 * vec2(vn(wx * 1.7), vn(wx * 1.7 + 9.0)); vec2 ix; vec3 cx = vor(wx / 0.35, ix);
        vec2 wz = (P2 + vec2(0.0, e)); wz += 0.1 * vec2(vn(wz * 1.7), vn(wz * 1.7 + 9.0)); vec2 iz; vec3 cz = vor(wz / 0.35, iz);
        float H0 = smoothstep(0.0, 0.07, c0.y - c0.x) * (0.5 + 0.5 * h21(i0));
        float Hx = smoothstep(0.0, 0.07, cx.y - cx.x) * (0.5 + 0.5 * h21(ix));
        float Hz = smoothstep(0.0, 0.07, cz.y - cz.x) * (0.5 + 0.5 * h21(iz));
        vec3 bump = normalize(vec3(-(Hx - H0) / e * 0.09, 1.0, -(Hz - H0) / e * 0.09));
        normal = normalize(normal + bump - vec3(0.0, 1.0, 0.0)); }`)
    .replace("#include <color_fragment>", `#include <color_fragment>
      { vec2 P = vWP.xz;
        if (uHole > 0.5 && length(vec2(P.x / uCutA, P.y / uCutB)) < 1.0) discard;
        vec2 w = P + 0.1 * vec2(vn(P * 1.7), vn(P * 1.7 + 9.0)); vec2 id; vec3 c = vor(w / 0.35, id);
        float gap = c.y - c.x, edge = smoothstep(0.0, 0.045, gap), rim = smoothstep(0.035, 0.0, abs(gap - 0.05));
        vec3 base = vec3(0.74, 0.58, 0.49) * (0.84 + 0.3 * h21(id));
        base = mix(base * 0.58, base, edge) + vec3(0.11, 0.09, 0.08) * rim * h21(id + 3.0);
        base *= 0.86 + 0.28 * vn(P * 9.0);
        float R = lesionEdge(P, uR), d = length(P), m = uGone > 0.5 ? 0.0 : 1.0 - smoothstep(R - 1.2, R + 0.5, d);
        if (m > 0.001) { float inw = 1.0 - d / max(uR, 0.001);
          vec3 lb = vec3(0.42, 0.26, 0.16), db = vec3(0.19, 0.10, 0.06), bk = vec3(0.06, 0.04, 0.04), bg = vec3(0.34, 0.36, 0.44), rd = vec3(0.52, 0.2, 0.18);
          vec3 pig = mix(lb, db, smoothstep(0.3, 0.7, vn(P * 0.11)));
          pig = mix(pig, bk, smoothstep(0.62, 0.88, vn(P * 0.23 + 5.0)) * smoothstep(0.0, 0.3, inw) * 0.8);
          pig = mix(pig, bg, smoothstep(0.72, 0.92, vn(P * 0.05 + 11.0)) * 0.6);
          pig = mix(pig, rd, smoothstep(0.78, 0.96, vn(P * 0.17 + 3.0)) * 0.45);
          base = mix(base, pig * (0.62 + 0.22 * h21(id)), m * (0.85 + 0.15 * edge)); }
        float el = length(vec2(P.x / uCutA, P.y / uCutB));
        if (uCut > 0.0 && abs(el - 1.0) * uCutA < 2.5 && atan(P.y, P.x) / 6.2832 + 0.5 < uCut) base = vec3(0.34, 0.05, 0.05);
        if (uScar > 0.0 && el < 1.0) { float sw = 5.0 * (1.0 - pow(P.y / uCutB, 2.0)); base = mix(base, vec3(0.88, 0.66, 0.64), uScar * (1.0 - smoothstep(sw * 0.6, sw, abs(P.x)))); }
        diffuseColor.rgb = base; }`);
};
// where the shaft goes down: a bore cut through the ground beside the melanoma, so from the cab you watch it from a metre away
const BORE = { x: 2.9, z: 0, r: 2.3, bottom: -22 };
const SURF = new THREE.Group(); WORLD.add(SURF);
function mergeGeos(list) { let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index.count; }
  const P = new Float32Array(nv * 3), Nn = new Float32Array(nv * 3), I = new Uint32Array(ni); let ov = 0, oi = 0;
  for (const g of list) { P.set(g.attributes.position.array, ov * 3); Nn.set(g.attributes.normal.array, ov * 3); const gi = g.index.array; for (let k = 0; k < gi.length; k++) I[oi + k] = gi[k] + ov; ov += g.attributes.position.count; oi += gi.length; g.dispose(); }
  const m = new THREE.BufferGeometry(); m.setAttribute("position", new THREE.BufferAttribute(P, 3)); m.setAttribute("normal", new THREE.BufferAttribute(Nn, 3)); m.setIndex(new THREE.BufferAttribute(I, 1)); return m; }
// the ground: a fine grid where you walk, a skirt to the horizon, the bore left open
{ const N = 160, H = 52, pos = [], idx = [];
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const x = -H + 2 * H * i / N, z = -H + 2 * H * j / N; pos.push(x, skinY(x, z), z); }
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const mx = -H + 2 * H * (i + 0.5) / N, mz = -H + 2 * H * (j + 0.5) / N;
    if (Math.hypot(mx - BORE.x, mz - BORE.z) < BORE.r) continue;
    const a = i * (N + 1) + j, b = a + 1, c = a + N + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, SKINM); m.userData.kind = "surface"; SURF.add(m);
  const skirt = new THREE.RingGeometry(50, 1400, 80, 8).rotateX(-Math.PI / 2); skirt.translate(0, -0.4, 0);
  const sk = new THREE.Mesh(skirt, SKINM); sk.userData.kind = "surface"; SURF.add(sk); }
// vellus hairs: 30-40 µm thick (30-40 cm), a couple of centimetres long (200-300 m). Nearly unpigmented - peach fuzz, not dark bristles -
// tapering to a fine point, and mostly lying over against the skin rather than standing up.
const HAIRM = new THREE.MeshStandardMaterial({ color: 0xd8c6a8, roughness: 0.32, metalness: 0.08, vertexColors: true, transparent: true, opacity: 0.93 });
{ const geos = [], col = [];
  for (let k = 0; k < 820; k++) {
    const a = hash(k, 1, 5) * 6.2832, r = 7 + Math.sqrt(hash(k, 2, 5)) * 290, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.hypot(x - BORE.x, z - BORE.z) < BORE.r + 2.5) continue;
    const h = (hash(k, 6, 5) < 0.55 ? 12 + hash(k, 3, 5) * 55 : 70 + hash(k, 3, 5) * 160), lean = hash(k, 4, 5) * 6.2832;
    const th = 0.16 + hash(k, 5, 5) * 0.05, y0 = skinY(x, z);
    // how far over it lies: most of them are flat to the skin, a few stand
    const over = 0.3 + hash(k, 7, 5) * 0.75, pts = [];   // it leans, but never bends back down into the skin
    for (let i = 0; i <= 8; i++) { const t = i / 8, bend = t * t * h * over;
      pts.push(V3(x + Math.cos(lean) * bend, y0 - 0.3 + t * h * (0.95 - over * 0.28), z + Math.sin(lean) * bend)); }
    // tapering: each segment thinner than the last, down to a point
    const cu = new THREE.CatmullRomCurve3(pts);
    for (let i = 0; i < 6; i++) { const t0 = i / 6, t1 = (i + 1) / 6;
      const seg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([cu.getPointAt(t0), cu.getPointAt((t0 + t1) / 2), cu.getPointAt(t1)]), 3, th * (1 - t0 * 0.92), 5);
      geos.push(seg); }
    geos.push(new THREE.CylinderGeometry(th * 2.6, th * 3.6, 0.24, 7).translate(x, y0 - 0.05, z));
  }
  // pale, varying from nearly colourless to light brown, a few darker
  let i0 = 0; const tint = new THREE.Color();
  for (const g of geos) { const n = g.attributes.position.count, kk = i0++;
    const v = hash(kk, 9, 5); tint.setHSL(0.09 + hash(kk, 10, 5) * 0.03, 0.18 + v * 0.22, 0.62 + hash(kk, 11, 5) * 0.26);
    for (let j = 0; j < n; j++) col.push(tint.r, tint.g, tint.b); }
  const merged = mergeGeos(geos); merged.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Mesh(merged, HAIRM); m.userData.kind = "hair"; WORLD.add(m); }
// ---------- the base, and the hoist down the shaft (built like the Burgess base: your room is its module) ----------
// Your room is the base's module, standing on the skin. Out of its hatch a walkway on legs runs to the shaft head, a steel collar round the bore with
// a railing. The hoist is a rack-and-pinion cab, glazed on all four sides, that climbs the bore's guide rails. The bore is 4.6 m across (0.46 mm):
// wide enough for the cab, and its wall is a metre from where the melanoma starts, so from the cab you watch it from a metre away.
const BASE = { g: new THREE.Group(), hatchX: 12, deckY: 0.35, placed: false, wall: null };
const CAB_R = 1.5;   // the hoist's platform radius, needed by the landing before the hoist itself is built
WORLD.add(BASE.g);
const STEEL = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.75, roughness: 0.38 });
const PAINT = new THREE.MeshStandardMaterial({ color: 0xd8dde2, roughness: 0.55 });
const YELL = new THREE.MeshStandardMaterial({ color: 0xe8b818, roughness: 0.5 });
const GRATE = new THREE.MeshStandardMaterial({ color: 0x7e868f, metalness: 0.6, roughness: 0.5 });
const CABGLASS = new THREE.MeshPhysicalMaterial({ color: 0xd8ecf2, transparent: true, opacity: 0.14, roughness: 0.04, metalness: 0, side: THREE.DoubleSide, depthWrite: false });
const box = (g, mat, w, h, d, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; };
// ---- the shaft head: a collar on the surface round the bore, with a railing and a gap where the walkway meets it ----
{ const G = BASE.g, R = BORE.r, y = BASE.deckY;
  const collar = new THREE.Mesh(new THREE.RingGeometry(R, R + 1.5, 48, 1).rotateX(-Math.PI / 2), GRATE); collar.position.set(BORE.x, y, BORE.z); collar.userData.kind = "deck"; G.add(collar);
  const lip = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.5, 48, 1, true), STEEL); lip.position.set(BORE.x, y - 0.25, BORE.z); G.add(lip);
  // the landing plate: it reaches out over the gap to the hoist, with a lipped edge, so there is nothing to step across
  { const pl = new THREE.Mesh(new THREE.BoxGeometry(R - CAB_R + 0.3, 0.05, 1.5), GRATE); pl.position.set(BORE.x + (R + CAB_R) / 2 - 0.1, y - 0.02, BORE.z); pl.userData.kind = "deck"; G.add(pl);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 1.5), YELL); lip.position.set(BORE.x + CAB_R + 0.06, y + 0.02, BORE.z); G.add(lip);
    for (const s2 of [-1, 1]) box(G, YELL, R - CAB_R + 0.3, 0.07, 0.06, BORE.x + (R + CAB_R) / 2 - 0.1, y + 0.03, BORE.z + s2 * 0.75); }
  const under = new THREE.Mesh(new THREE.RingGeometry(R, R + 1.5, 48, 1).rotateX(Math.PI / 2), STEEL); under.position.set(BORE.x, y - 0.12, BORE.z); under.rotation.x = Math.PI; G.add(under);
  // the railing, open where the walkway comes in (toward +x)
  for (let k = 0; k < 44; k++) { const a = k / 44 * 6.2832; if (Math.abs(((a + Math.PI) % 6.2832) - Math.PI) < 0.42) continue;
    const px = BORE.x + Math.cos(a) * (R + 1.4), pz = BORE.z + Math.sin(a) * (R + 1.4);
    if (k % 4 === 0) box(G, STEEL, 0.07, 1.05, 0.07, px, y + 0.52, pz);
    const b = new THREE.Mesh(new THREE.TorusGeometry(R + 1.4, 0.045, 6, 48, 6.2832 / 44), STEEL); b.rotation.set(Math.PI / 2, 0, -a); b.position.set(BORE.x, y + 1.02, BORE.z); G.add(b); }
  // legs under the collar, standing on the skin
  for (let k = 0; k < 8; k++) { const a = k / 8 * 6.2832, px = BORE.x + Math.cos(a) * (R + 1.1), pz = BORE.z + Math.sin(a) * (R + 1.1), gy = skinY(px, pz);
    box(G, STEEL, 0.12, y - gy, 0.12, px, (y + gy) / 2, pz); }
}
// ---- the hall: just outside the hatch, the first room of the base, with racks and a bench, before the walkway out to the shaft ----
const HALL = { x0: BASE.hatchX - 4.2, x1: BASE.hatchX, W: 2.6 };
{ const G = BASE.g, y = BASE.deckY, H = 2.3, x0 = HALL.x0, x1 = HALL.x1, W = HALL.W;
  const fl = box(G, GRATE, x1 - x0, 0.1, W, (x0 + x1) / 2, y - 0.05, 0); fl.userData.kind = "deck";
  box(G, PAINT, x1 - x0, 0.12, W, (x0 + x1) / 2, y - 0.16, 0);                              // the hall's underside
  for (const s of [-1, 1]) box(G, PAINT, x1 - x0, 0.3, 0.08, (x0 + x1) / 2, y - 0.15, s * (W / 2 + 0.03));
  for (let x = x0 + 0.7; x < x1; x += 1.4) for (const s of [-1, 1]) { const gy = skinY(x, s * W / 2); box(G, STEEL, 0.1, y - 0.3 - gy, 0.1, x, (y - 0.3 + gy) / 2, s * (W / 2 - 0.1)); }
  box(G, PAINT, x1 - x0, 0.08, W, (x0 + x1) / 2, y + H, 0);
  for (const s of [-1, 1]) { box(G, PAINT, x1 - x0, H, 0.09, (x0 + x1) / 2, y + H / 2, s * W / 2);
    for (let x = x0 + 0.5; x < x1; x += 1.4) box(G, STEEL, 0.1, H, 0.14, x, y + H / 2, s * (W / 2 - 0.08)); }
  // the end wall onto the walkway, with its doorway
  const dw = 1.1, dh = 2.05; box(G, PAINT, 0.09, H, (W - dw) / 2, x0, y + H / 2, (W + dw) / 4); box(G, PAINT, 0.09, H, (W - dw) / 2, x0, y + H / 2, -(W + dw) / 4);
  box(G, PAINT, 0.09, H - dh, dw, x0, y + dh + (H - dh) / 2, 0); for (const s of [-1, 1]) box(G, YELL, 0.12, dh, 0.07, x0, y + dh / 2, s * dw / 2);
  // equipment down one side: a bench with a microscope and screens, racks of instruments, a sample fridge
  const bx = x0 + 1.5; box(G, PAINT, 2.2, 0.08, 0.6, bx, y + 0.92, -W / 2 + 0.35); for (const dx of [-1, 1]) box(G, STEEL, 0.07, 0.9, 0.07, bx + dx * 1.0, y + 0.45, -W / 2 + 0.35);
  box(G, STEEL, 0.22, 0.5, 0.22, bx - 0.6, y + 1.2, -W / 2 + 0.35); box(G, STEEL, 0.1, 0.3, 0.1, bx - 0.6, y + 1.5, -W / 2 + 0.2);
  for (const dx of [0.2, 0.75]) { const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.34), new THREE.MeshBasicMaterial({ color: 0x18323f })); sc.position.set(bx + dx, y + 1.3, -W / 2 + 0.32); sc.rotation.y = Math.PI; G.add(sc);
    box(G, PAINT, 0.54, 0.38, 0.04, bx + dx, y + 1.3, -W / 2 + 0.34); }
  for (let k = 0; k < 3; k++) { const rx = x0 + 0.8 + k * 1.1; box(G, PAINT, 0.9, 1.9, 0.5, rx, y + 0.95, W / 2 - 0.3);
    for (let r = 0; r < 5; r++) { box(G, STEEL, 0.82, 0.03, 0.02, rx, y + 0.3 + r * 0.36, W / 2 - 0.56);
      const l = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.03), new THREE.MeshBasicMaterial({ color: (k + r) % 3 ? 0x40e060 : 0xe8b818 })); l.position.set(rx - 0.3 + 0.1 * r, y + 0.42 + r * 0.36, W / 2 - 0.56); l.rotation.y = Math.PI; G.add(l); } }
  for (let x = x0 + 1.0; x < x1; x += 2.0) { const lamp = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.5).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf6f2e8 })); lamp.position.set(x, y + H - 0.06, 0); G.add(lamp); } }
// ---- the module from outside: ribbed steel, a painted band and its name, feet on the skin, a railed roof with floodlights and an aerial, and the
// coaming of the hatch you came out of. Without this the base was a grey box with an open end standing on the skin. ----
{ const G = BASE.g, y = BASE.deckY, H = 2.3, x0 = HALL.x0, x1 = HALL.x1, W = HALL.W;
  const RIB = new THREE.MeshStandardMaterial({ color: 0xb6bcc2, metalness: 0.5, roughness: 0.52 });
  // corrugations down both sides and over the roof
  for (const sd of [-1, 1]) for (let x = x0 + 0.18; x < x1; x += 0.36) box(G, RIB, 0.09, H - 0.1, 0.07, x, y + H / 2, sd * (W / 2 + 0.07));
  for (let x = x0 + 0.18; x < x1; x += 0.36) box(G, RIB, 0.09, 0.07, W + 0.2, x, y + H + 0.07, 0);
  // the painted band and the module's name, stencilled, on both sides
  { const c = document.createElement("canvas"); c.width = 1024; c.height = 128; const g = c.getContext("2d");
    g.fillStyle = "#2c4a60"; g.fillRect(0, 0, 1024, 128); g.fillStyle = "#e8edf2"; g.font = "600 62px -apple-system, Helvetica, sans-serif";
    g.fillText("SKIN STATION · DERMAL SHAFT 1", 36, 88); g.fillStyle = "#e8b818"; g.fillRect(0, 118, 1024, 10); g.fillRect(0, 0, 1024, 8);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    for (const sd of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 - 0.3, 0.46), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
      m.position.set((x0 + x1) / 2, y + H - 0.42, sd * (W / 2 + 0.13)); m.rotation.y = sd > 0 ? 0 : Math.PI; G.add(m); } }
  // feet: a pad on the skin under each leg, so it stands on the surface rather than floating over it
  for (let x = x0 + 0.7; x < x1; x += 1.4) for (const sd of [-1, 1]) { const gy = skinY(x, sd * W / 2);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.1, 14), STEEL); pad.position.set(x, gy + 0.05, sd * (W / 2 - 0.1)); G.add(pad);
    box(G, STEEL, 0.26, 0.1, 0.26, x, gy + 0.14, sd * (W / 2 - 0.1)); }
  // the roof: a handrail round it, two hooded floodlights throwing light down onto the skin, and an aerial
  for (const sd of [-1, 1]) { for (let x = x0 + 0.3; x <= x1; x += 1.1) box(G, STEEL, 0.05, 0.5, 0.05, x, y + H + 0.37, sd * (W / 2 + 0.06));
    box(G, STEEL, x1 - x0, 0.045, 0.045, (x0 + x1) / 2, y + H + 0.6, sd * (W / 2 + 0.06));
    box(G, STEEL, x1 - x0, 0.035, 0.035, (x0 + x1) / 2, y + H + 0.42, sd * (W / 2 + 0.06)); }
  for (const [fx, fz] of [[x0 + 0.9, -(W / 2 + 0.1)], [x1 - 0.9, W / 2 + 0.1]]) {
    box(G, PAINT, 0.42, 0.26, 0.3, fx, y + H + 0.5, fz);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.22).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff6e0 })); gl.position.set(fx, y + H + 0.36, fz); G.add(gl);
    const fl = new THREE.PointLight(0xfff0d8, 2.0, 11, 1.4); fl.position.set(fx, y + H + 0.3, fz * 1.5); G.add(fl); }
  { const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 2.4, 8), STEEL); mast.position.set(x0 + 0.45, y + H + 1.2, 0); G.add(mast);
    for (const k of [0.7, 1.4]) box(G, STEEL, 0.5, 0.03, 0.03, x0 + 0.45, y + H + k, 0);
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff4a3a })); top.position.set(x0 + 0.45, y + H + 2.45, 0); G.add(top); }
  // the hatch you came out of: a raised coaming round the opening at the room end, with its dogs
  { const dw = 1.0, dh = 2.1, X = x1 + 0.03;
    for (const sd of [-1, 1]) box(G, STEEL, 0.1, dh + 0.2, 0.12, X, y + (dh + 0.2) / 2, sd * (dw / 2 + 0.06));
    box(G, STEEL, 0.1, 0.12, dw + 0.24, X, y + dh + 0.16, 0); box(G, YELL, 0.11, 0.07, dw + 0.24, X, y + 0.035, 0);
    for (const k of [0.55, 1.1, 1.65]) for (const sd of [-1, 1]) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 8).rotateZ(Math.PI / 2), STEEL);
      d.position.set(X + 0.08, y + k, sd * (dw / 2 + 0.06)); G.add(d); } }
}
// ---- the walkway from your hatch to the shaft head ----
{ const G = BASE.g, y = BASE.deckY, x0 = BORE.x + BORE.r + 1.4, x1 = HALL.x0, W = 1.8;
  const deck = box(G, GRATE, x1 - x0, 0.09, W, (x0 + x1) / 2, y - 0.045, 0); deck.userData.kind = "deck";
  box(G, STEEL, x1 - x0, 0.1, W + 0.04, (x0 + x1) / 2, y - 0.14, 0);                       // the underside, closed in
  for (const s of [-1, 1]) box(G, STEEL, x1 - x0, 0.26, 0.06, (x0 + x1) / 2, y - 0.14, s * (W / 2 + 0.02));
  for (let x = x0 + 0.6; x < x1; x += 1.2) box(G, STEEL, 0.07, 0.2, W, x, y - 0.2, 0);      // cross members under it
  for (let x = x0 + 0.4; x < x1; x += 1.6) for (const s of [-1, 1]) { const gy = skinY(x, s * W / 2); box(G, STEEL, 0.1, y - gy, 0.1, x, (y + gy) / 2, s * W / 2); }
  for (let x = x0; x <= x1; x += 0.9) for (const s of [-1, 1]) box(G, STEEL, 0.06, 1.0, 0.06, x, y + 0.5, s * W / 2);
  for (const s of [-1, 1]) { box(G, STEEL, x1 - x0, 0.05, 0.05, (x0 + x1) / 2, y + 1.0, s * W / 2); box(G, STEEL, x1 - x0, 0.04, 0.04, (x0 + x1) / 2, y + 0.55, s * W / 2); }
  // a hooded light every few metres, so the walk reads as built
  for (let x = x0 + 1.2; x < x1; x += 3.2) { box(G, PAINT, 0.18, 0.1, 0.3, x, y + 1.15, -W / 2); const l = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.26).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff2d0 })); l.position.set(x, y + 1.09, -W / 2); G.add(l); }
}
// ---- the module: on a screen and in VR, a hut on legs at the end of the walkway; in mixed reality your own room stands here instead ----
const HUT = new THREE.Group(); BASE.g.add(HUT);
{ const y = BASE.deckY, W = 4.2, D = 4.2, H = 2.6, cx = BASE.hatchX + W / 2;
  box(HUT, PAINT, W, 0.12, D, cx, y - 0.06, 0).userData.kind = "deck";
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const px = cx + dx * (W / 2 - 0.3), pz = dz * (D / 2 - 0.3), gy = skinY(px, pz); box(HUT, STEEL, 0.16, y - gy, 0.16, px, (y + gy) / 2, pz); }
  box(HUT, PAINT, W, H, 0.1, cx, y + H / 2, -D / 2); box(HUT, PAINT, W, H, 0.1, cx, y + H / 2, D / 2);
  box(HUT, PAINT, 0.1, H, D, cx + W / 2, y + H / 2, 0); box(HUT, PAINT, W, 0.1, D, cx, y + H, 0);
  // the hatch wall, with the doorway you walk through
  const dw = 1.0, dh = 2.1; box(HUT, PAINT, 0.1, H, (D - dw) / 2, BASE.hatchX, y + H / 2, (D + dw) / 4); box(HUT, PAINT, 0.1, H, (D - dw) / 2, BASE.hatchX, y + H / 2, -(D + dw) / 4);
  box(HUT, PAINT, 0.1, H - dh, dw, BASE.hatchX, y + dh + (H - dh) / 2, 0);
  for (const s of [-1, 1]) box(HUT, YELL, 0.14, dh, 0.08, BASE.hatchX, y + dh / 2, s * dw / 2);
  // a window on each side, looking out over the skin
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.9), CABGLASS); w.position.set(cx, y + 1.5, s * (D / 2 - 0.04)); HUT.add(w);
    box(HUT, STEEL, 2.1, 0.07, 0.06, cx, y + 1.95, s * (D / 2 - 0.02)); box(HUT, STEEL, 2.1, 0.07, 0.06, cx, y + 1.05, s * (D / 2 - 0.02)); }
  const lamp = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf6f2e8 })); lamp.position.set(cx, y + H - 0.06, 0); HUT.add(lamp);
}
// ---- the hoist: a rack-and-pinion platform, as in hole.html: a round checker-plate deck on two toothed rails down the bore wall, with a
// railing and a gap where you step on, a kickplate, a safety bar, a yellow drive housing and a control box with its buttons ----
const CAB = { g: new THREE.Group(), y: 0, goal: 0, v: 0, R: CAB_R, stops: [], btns: [] };
WORLD.add(CAB.g);
// each stop is set so that what it names is at your eye level, 1.6 m above the floor (they were floor heights, which put the lymph vessel at
// your feet). The junction is at 0.115 mm, matching the measured 0.118 mm epidermis of the back (VHF ultrasound, PMC12209672).
const atEye = y => y - 1.6;
CAB.stops = [["the surface", 0], ["the junction: where the melanoma starts (0.11 mm)", atEye(-1.12)], ["the melanoma's front", atEye(-2.6)], ["the papillary dermis (0.25 mm)", atEye(-2.5)], ["the lymph vessel (0.95 mm)", atEye(-9.5)], ["the deep reticular dermis (1.9 mm)", atEye(-19.2)]];
// the tumour's front moves down as it invades: that stop follows it, so you ride to wherever the deepest cells are
function trackTumour() { if (typeof TUM === "undefined" || !TUM.deepest) return; CAB.stops[2][1] = clampN(atEye(-1.15 - TUM.deepest + 0.2), BORE.bottom + 1, atEye(-1.4)); }   // eyes just above the deepest cells
const GAP_A = 0, GAP_H = 0.33;   // the way on faces the walkway (+x)
function cellTexPlate() { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
  g.fillStyle = "#8e9094"; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) for (let x = (y / 16) % 2 * 8; x < 128; x += 16) { g.save(); g.translate(x, y); g.rotate(((x + y) / 16) % 2 ? 0.8 : -0.8); g.fillStyle = "#b4b6ba"; g.fillRect(-5, -1.5, 10, 3); g.fillStyle = "#5e6064"; g.fillRect(-5, 1.5, 10, 1); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6); t.colorSpace = THREE.SRGBColorSpace; return t; }
{ const G = CAB.g, R = CAB.R, plate = cellTexPlate();
  const deckM = new THREE.MeshStandardMaterial({ map: plate, color: 0xc8ccd0, metalness: 0.55, roughness: 0.5 });
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.08, 56), [new THREE.MeshStandardMaterial({ color: 0x6a6c70, metalness: 0.6, roughness: 0.5 }), deckM, new THREE.MeshStandardMaterial({ color: 0x4a4c50, metalness: 0.5 })]);
  deck.position.y = -0.04; deck.userData.kind = "cab"; G.add(deck);
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.02, R - 0.18, 0.3, 40, 1, true), STEEL); skirt.position.y = -0.23; G.add(skirt);
  // the drive: a yellow housing on the bore side, its pinions on the two racks
  const DRV = new THREE.Group(); DRV.rotation.y = -Math.PI / 2; G.add(DRV);
  const drive = box(DRV, YELL, 0.42, 0.62, 0.9, -R + 0.1, 0.28, 0); drive.userData.kind = "cab";
  for (const z of [-0.3, 0.3]) { box(DRV, STEEL, 0.26, 0.3, 0.2, -R - 0.08, 0.3, z); box(DRV, STEEL, 0.1, 0.14, 0.12, -R - 0.2, 0.6, z); }
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.3, 14).rotateZ(Math.PI / 2), STEEL); motor.position.set(-R + 0.42, 0.52, 0); DRV.add(motor);
  // the railing: two rails with a gap you step through, uprights, a kickplate
  const arc = Math.PI * 2 - GAP_H * 2, start = GAP_A + GAP_H;
  for (const [rr, yy, tube] of [[R - 0.04, 1.08, 0.026], [R - 0.04, 0.56, 0.02]]) { const m = new THREE.Mesh(new THREE.TorusGeometry(rr, tube, 8, 72, arc).rotateX(Math.PI / 2), YELL); m.position.y = yy; m.rotation.y = -start; G.add(m); }
  for (let k = 0; k <= 11; k++) { const a = start + arc * k / 11; box(G, YELL, 0.04, 1.08, 0.04, Math.cos(a) * (R - 0.04), 0.54, Math.sin(a) * (R - 0.04)); }
  const kick = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.02, R - 0.02, 0.12, 64, 1, true, Math.PI / 2 - start - arc, arc), new THREE.MeshStandardMaterial({ color: 0xe8b818, roughness: 0.6, side: THREE.DoubleSide })); kick.position.y = 0.06; G.add(kick);
  // the safety bar across the way on, and the roof with its light
  // the gate: a mesh panel on a hinge that swings shut across the way on whenever the hoist moves, so the platform is never open while it runs
  CAB.gate = new THREE.Group(); G.add(CAB.gate);
  { const hng = V3(Math.cos(GAP_A - GAP_H) * (R - 0.04), 0, Math.sin(GAP_A - GAP_H) * (R - 0.04)), wdt = 2 * (R - 0.04) * Math.sin(GAP_H);
    const other = V3(Math.cos(GAP_A + GAP_H) * (R - 0.04), 0, Math.sin(GAP_A + GAP_H) * (R - 0.04)), dir = other.clone().sub(hng).normalize();
    CAB.gate.position.copy(hng); CAB.gate.rotation.y = Math.atan2(-dir.z, dir.x);
    const gm = new THREE.Group(); CAB.gate.add(gm); CAB.gateInner = gm;
    for (const yy of [0.22, 0.6, 0.98]) { const b2 = new THREE.Mesh(new THREE.BoxGeometry(wdt, 0.05, 0.04), YELL); b2.position.set(wdt / 2, yy, 0); gm.add(b2); }
    for (let k = 0; k <= 5; k++) { const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.0, 0.03), YELL); b2.position.set(wdt * k / 5, 0.6, 0); gm.add(b2); }
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.1, 0.06), STEEL); post.position.set(0, 0.55, 0); gm.add(post); }
  for (let k = 0; k < 4; k++) { const a = start + arc * (k + 0.5) / 4; box(G, STEEL, 0.05, 2.1, 0.05, Math.cos(a) * (R - 0.1), 1.05, Math.sin(a) * (R - 0.1)); }
  // the top is open, as a construction hoist's is: a ring tying the four posts together and two cross-members carrying a small lamp, so
  // looking up you see the shaft and the sky. (A solid lid sat here: in daylight you did not notice it, but going down it turned black over
  // your head and seemed to materialise as the light faded, and it hid the shaft above you.)
  const topRing = new THREE.Mesh(new THREE.TorusGeometry(R - 0.1, 0.035, 6, 48).rotateX(Math.PI / 2), STEEL); topRing.position.y = 2.12; G.add(topRing);
  for (const a of [0.4, 0.4 + Math.PI / 2]) { const cb = new THREE.Mesh(new THREE.BoxGeometry(2 * (R - 0.1), 0.05, 0.05), STEEL); cb.position.y = 2.12; cb.rotation.y = a; G.add(cb); }
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.08, 16), new THREE.MeshBasicMaterial({ color: 0xfff4e2 })); lamp.position.y = 2.07; G.add(lamp);
  // the control box on the railing beside the way on
  const ca = GAP_A - GAP_H - 0.34, cpos = V3(Math.cos(ca) * (R - 0.22), 1.0, Math.sin(ca) * (R - 0.22));
  const bx = box(G, YELL, 0.3, 0.44, 0.22, cpos.x, cpos.y, cpos.z); bx.lookAt(0, cpos.y, 0); bx.userData.kind = "controls";
  CAB.panel = (() => { const c = document.createElement("canvas"); c.width = 256; c.height = 384; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.39), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
    m.position.copy(cpos).add(V3(0, 0, 0)); m.lookAt(0, cpos.y, 0); m.translateZ(0.12); m.userData.kind = "controls"; G.add(m);
    return { c, t, m, g: c.getContext("2d") }; })();
  const pole = box(G, YELL, 0.05, 1.0, 0.05, cpos.x, 0.5, cpos.z);
}
{ const c = document.createElement("canvas"); c.width = 32; c.height = 64; const g = c.getContext("2d");
  g.fillStyle = "#7a7c78"; g.fillRect(0, 0, 32, 64); for (let y = 0; y < 64; y += 16) { g.fillStyle = "#a8aaa6"; g.fillRect(0, y, 32, 8); g.fillStyle = "#4a4c48"; g.fillRect(0, y + 8, 32, 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, (-BORE.bottom + 2) / 0.22); t.colorSpace = THREE.SRGBColorSpace;
  const rm = new THREE.MeshStandardMaterial({ map: t, metalness: 0.6, roughness: 0.42 }), H = -BORE.bottom + 2;
  for (const d of [-0.3, 0.3]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.14, H, 0.1), rm); r.position.set(BORE.x + d, -H / 2 + 1, BORE.z - BORE.r + 0.06); BASE.g.add(r); }
  const m2 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, H, 10), STEEL); m2.position.set(BORE.x, -H / 2 + 1, BORE.z - BORE.r + 0.2); BASE.g.add(m2); }
function drawCabPanel() { const g = CAB.panel.g; g.clearRect(0, 0, 256, 384); g.fillStyle = "#1a1d22"; g.fillRect(0, 0, 256, 384);
  g.strokeStyle = "#e8b818"; g.lineWidth = 5; g.strokeRect(3, 3, 250, 378);
  g.fillStyle = "#e8b818"; g.font = "600 17px -apple-system"; g.fillText("HOIST", 12, 26);
  CAB.btns = [];
  // up, stop, down
  const mk = (y, label, col, act) => { CAB.btns.push({ y0: y, y1: y + 54, act }); g.fillStyle = col; g.beginPath(); g.roundRect(14, y, 104, 54, 10); g.fill();
    g.fillStyle = "#1a1d22"; g.font = "600 26px -apple-system"; g.textAlign = "center"; g.fillText(label, 66, y + 36); g.textAlign = "left"; };
  mk(36, "\u25b2", "#5fd18a", () => { const i2 = CAB.stops.findIndex(S => S[1] > CAB.goal + 0.05); CAB.goal = i2 >= 0 ? CAB.stops[i2][1] : 0; });
  mk(98, "\u25a0", "#e05a4a", () => { CAB.goal = CAB.y; });
  mk(160, "\u25bc", "#5fa8e0", () => { let best = null; for (const S of CAB.stops) if (S[1] < CAB.goal - 0.05 && (!best || S[1] > best)) best = S[1]; if (best !== null) CAB.goal = best; });
  // where it is, and the stops
  g.fillStyle = "#dfe6ee"; g.font = "13px Menlo, monospace"; g.fillText(`${(-CAB.y / 10).toFixed(2)} mm down`, 128, 60);
  g.font = "11px Menlo, monospace";
  CAB.stops.forEach(([name, y], i2) => { const here = Math.abs(CAB.y - y) < 0.15, going = Math.abs(CAB.goal - y) < 0.05, yy = 232 + i2 * 28;
    g.fillStyle = here ? "#e8b818" : going ? "#5a5020" : "#272c33"; g.beginPath(); g.roundRect(12, yy, 232, 24, 6); g.fill();
    g.fillStyle = here ? "#1a1d22" : "#9aa5b2"; g.fillText(name.length > 28 ? name.slice(0, 27) + "\u2026" : name, 20, yy + 16); });
  CAB.panel.t.needsUpdate = true; }
CAB.hit = function (p) { // a point on the control box, in its own frame: which button was pressed
  const u = (p.x + 0.13) / 0.26, v = (0.195 - p.y) / 0.39; if (u < 0 || u > 1 || v < 0 || v > 1) return false;
  const py = v * 384; for (const b of CAB.btns) if (py >= b.y0 && py <= b.y1) { b.act(); return true; } return false; };
CAB.step = function (dt) {
  trackTumour();
  const moving = Math.abs(CAB.goal - CAB.y) > 0.03;
  CAB.gateT = clampN((CAB.gateT === undefined ? 1 : CAB.gateT) + (moving ? 1 : -1) * dt * 2.2, 0, 1);
  if (CAB.gateInner) CAB.gateInner.rotation.y = -(1 - CAB.gateT) * 2.1;
  // on the buttons it runs itself up to its own speed; on the stick you are the driver, and it runs as fast as you hold it
  const top = CAB.driven ? 3.4 : 1.1, acc = CAB.driven ? 5.0 : 1.6;
  const d = CAB.goal - CAB.y, want = Math.sign(d) * Math.min(top, Math.abs(d) * 1.4 + 0.08);
  CAB.v += clampN(want - CAB.v, -acc * dt, acc * dt); if (Math.abs(d) < 0.02) { CAB.v = 0; CAB.y = CAB.goal; } else CAB.y += CAB.v * dt;
  CAB.g.position.set(BORE.x, CAB.y, BORE.z); drawCabPanel();
};
CAB.g.position.set(BORE.x, 0, BORE.z);
// ---- mixed reality: your room stays your room. The skin outside is drawn only through the hatch, so your real floor and walls are still there;
// step out through the hatch and the world takes over (as the Burgess base does). The hatch's opening is what writes the mask.
const PORTAL = { mesh: null, on: false, mats: new Set() };
{ const g = new THREE.PlaneGeometry(1.0, 2.1).translate(0, 1.05, 0).rotateY(Math.PI / 2);
  PORTAL.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide,
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }));
  PORTAL.mesh.position.set(BASE.hatchX, BASE.deckY - 0.3, 0); PORTAL.mesh.renderOrder = -100; PORTAL.mesh.visible = false; WORLD.add(PORTAL.mesh); }
// gather every material the outside is made of, once it has all been built
function portalMats() { PORTAL.mats.clear(); WORLD.traverse(o => { if (!o.isMesh || o === PORTAL.mesh) return; const m = o.material; (Array.isArray(m) ? m : [m]).forEach(x => x && PORTAL.mats.add(x)); }); }
// on: the outside shows only through the hatch. off: it shows everywhere (you are outside, or this is VR / a screen)
function setPortal(on) {
  // the world is built in stages (the tissue only once you are in the headset), so the list of what to mask is gathered again whenever the
  // world has grown: anything added after the first gathering was being drawn straight into your room, unmasked
  let n = 0; WORLD.traverse(o => { if (o.isMesh) n++; });
  if (PORTAL.on === on && PORTAL.mats.size && n === PORTAL.n) return; PORTAL.on = on; PORTAL.n = n; portalMats();
  PORTAL.mesh.visible = on;
  for (const m of PORTAL.mats) { m.stencilWrite = on; m.stencilRef = 1; m.stencilFunc = THREE.EqualStencilFunc; m.stencilFail = THREE.KeepStencilOp; m.stencilZFail = THREE.KeepStencilOp; m.stencilZPass = THREE.KeepStencilOp; m.needsUpdate = true; }
}
// ---- the airlock: a booth that stands in your room, against a wall and clear of your furniture. You walk in, its inner door closes, the outer
// one opens, and you step out into the hall. It is the only way between your room and the base: the sticks do nothing while you are in your room.
const LOCK = { g: new THREE.Group(), RO: 0.78, DW: 0.9, DH: 2.0, H: 2.25, inOpen: 1, outOpen: 0, state: "in", t: 0, C: V3(), n: V3(1, 0, 0), t2: V3(0, 0, 1), built: false, portal: null };
scene.add(LOCK.g);
// the airlock stands in your room, not out in the world, so it gets its own copies of the materials: masking the world outside must never
// hide the airlock itself (that left only its ceiling lamp and its sign showing)
const LKM = { paint: PAINT.clone(), steel: STEEL.clone(), yell: YELL.clone() };
// Built as burgess.js builds it: a fixed outer shell with two openings, one to your room and one to the base, and inside it a drum with a single
// opening turning on its axis. The drum's wall always blocks one side, so your room and the base are never open to each other at once; a collar
// frames the base-side opening into your wall, so from your room it reads as a door.
function buildLock(C, n, t2) {
  // n points at the wall it stands against; the room is at -n. Local +z is the base side (the wall), local -z the room side.
  LOCK.g.clear(); LOCK.C.copy(C); LOCK.n.copy(n); LOCK.t2.copy(t2); LOCK.built = true;
  const RO = LOCK.RO, RI = RO - 0.07, H = LOCK.H, DW = LOCK.DW, DH = LOCK.DH, HO = Math.asin(Math.min(0.95, DW / 2 / RO));
  LOCK.HO = HO; LOCK.RI = RI;
  const SH = new THREE.Group(); SH.position.copy(C); SH.rotation.y = Math.atan2(n.x, n.z); LOCK.g.add(SH); LOCK.shell = SH;
  // the shell: two arcs, leaving an opening at local +z (the base) and at local -z (your room), with a yellow post down every edge
  for (const t0 of [HO, Math.PI + HO]) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(RO, RO, H, 30, 1, true, t0, Math.PI - 2 * HO).translate(0, H / 2, 0), LKM.paint); m.material.side = THREE.DoubleSide; SH.add(m);
    for (const e of [t0, t0 + Math.PI - 2 * HO]) { const p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, H, 8), LKM.yell); p2.position.set(Math.sin(e) * RO, H / 2, Math.cos(e) * RO); SH.add(p2); } }
  { const roof = new THREE.Mesh(new THREE.CylinderGeometry(RO + 0.06, RO + 0.06, 0.08, 30), LKM.steel); roof.position.y = H + 0.04; SH.add(roof);
    const fl = new THREE.Mesh(new THREE.CylinderGeometry(RO, RO, 0.03, 30), GRATE); fl.position.y = 0.015; SH.add(fl);
    const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 20), new THREE.MeshBasicMaterial({ color: 0xfff6e8 })); lp.position.y = H - 0.02; SH.add(lp);
    LOCK.lamp = new THREE.PointLight(0xfff2e4, 2.6, 3.6, 1.2); LOCK.lamp.position.y = H - 0.3; SH.add(LOCK.lamp);
    for (const y of [0.04, H - 0.04]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(RI + 0.02, 0.02, 6, 40), LKM.yell); ring.rotation.x = Math.PI / 2; ring.position.y = y; SH.add(ring); } }
  // the drum: one opening, a handrail round the inside, turning on the shell's axis
  const DR = new THREE.Group(); SH.add(DR); LOCK.drum = DR;
  { const w = new THREE.Mesh(new THREE.CylinderGeometry(RI, RI, H - 0.12, 34, 1, true, HO, 2 * Math.PI - 2 * HO).translate(0, H / 2, 0), LKM.steel); w.material.side = THREE.DoubleSide; DR.add(w);
    for (const e of [HO, -HO]) { const p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, H - 0.12, 8), LKM.steel); p2.position.set(Math.sin(e) * RI, (H - 0.12) / 2, Math.cos(e) * RI); DR.add(p2); }
    const rail = new THREE.Mesh(new THREE.TorusGeometry(RI - 0.06, 0.016, 6, 40, 2 * Math.PI - 2 * HO - 0.2), LKM.steel);
    rail.rotation.set(Math.PI / 2, 0, Math.PI / 2 + HO + 0.1); rail.position.y = 1.0; DR.add(rail); }
  // the collar: a short framed passage from the base-side opening to your wall, so from your room it reads as a door through the wall
  const gap = LOCK.gap ?? 0.03, back = gap > 0.005 && gap < 0.8 ? gap : 0.03;
  if (gap > 0.005 && gap < 0.8) { for (const sx of [-1, 1]) box(SH, LKM.paint, 0.06, DH + 0.1, gap + 0.08, sx * (DW / 2 + 0.07), (DH + 0.1) / 2, RO + gap / 2 - 0.02);
    box(SH, LKM.paint, DW + 0.2, 0.08, gap + 0.08, 0, DH + 0.12, RO + gap / 2 - 0.02);
    box(SH, GRATE, DW + 0.08, 0.02, gap + 0.08, 0, 0.01, RO + gap / 2 - 0.02); }
  // the sign and the lamp over the way in, on the room side
  { const c2 = document.createElement("canvas"); c2.width = 256; c2.height = 64; const g2 = c2.getContext("2d"); g2.fillStyle = "#15181d"; g2.fillRect(0, 0, 256, 64);
    g2.fillStyle = "#e8b818"; g2.font = "600 25px -apple-system"; g2.textAlign = "center"; g2.fillText("LIGHT LOCK", 128, 41);
    const t3 = new THREE.CanvasTexture(c2); t3.colorSpace = THREE.SRGBColorSpace;
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.15), new THREE.MeshBasicMaterial({ map: t3, toneMapped: false })); sg.position.set(0, H - 0.17, -RO - 0.03); sg.rotation.y = Math.PI; SH.add(sg); }
  { LOCK.light = new THREE.Mesh(new THREE.CircleGeometry(0.045, 16), new THREE.MeshBasicMaterial({ color: 0x40e060 }));
    LOCK.light.position.set(Math.sin(-HO - 0.22) * (RO + 0.015), 1.74, Math.cos(-HO - 0.22) * (RO + 0.015)); LOCK.light.rotation.y = -HO - 0.22 + Math.PI; SH.add(LOCK.light);
    const bez = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 6, 16), LKM.steel); bez.position.copy(LOCK.light.position); bez.rotation.y = LOCK.light.rotation.y; SH.add(bez); }
  // the base is drawn only through the base-side opening: that pane is what writes the mask
  const pg = new THREE.PlaneGeometry(DW + 0.1, DH).translate(0, DH / 2, 0);
  LOCK.portal = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }));
  LOCK.portal.position.set(0, 0, RO + back + 0.005); LOCK.portal.renderOrder = -100; SH.add(LOCK.portal);
  LOCK.back = back; LOCK.outOpen = 0; LOCK.bst = "open"; LOCK.inT = 0; DR.rotation.y = Math.PI;   // at rest the drum's opening faces your room, so you can walk in
}
// the drum carries you round: stand in it and it turns its opening from your room to the base, a half turn, never open to both at once
function lockStep(dt) {
  if (!LOCK.built) return;
  const h = camera.getWorldPosition(V3()), inB = inLock(h);
  // where the drum's opening should be: round to the base while you go out or are out, back round to your room when you come home.
  // (The "home" turn used to fight this line - out-of-the-base said base, home said room - so the drum never turned and you could not get back.)
  const want = LOCK.bst === "home" ? 0 : LOCK.bst === "closing" || LOCK.bst === "sealed" || MRS.mode === "outside" ? 1 : 0;
  LOCK.outOpen += clampN(want - LOCK.outOpen, -dt / 2.2, dt / 2.2);
  LOCK.drum.rotation.y = Math.PI + Math.PI * LOCK.outOpen;   // a half turn carries the opening from your room round to the base
  if (LOCK.bst === "open") { LOCK.inT = inB ? LOCK.inT + dt : 0;
    if (LOCK.inT > 0.9) { LOCK.bst = "closing"; say("The light lock turns: its drum carries the opening round you, from your room to the base. The two are never open to each other at once.", 6); } }
  else if (LOCK.bst === "closing" && LOCK.outOpen > 0.98) { LOCK.bst = "sealed"; MRS.mode = "outside";
    say("The opening faces the base's hall. Walk out, or push the stick: the hall, the walkway and the shaft down to the melanoma.", 8); }
  else if (LOCK.bst === "sealed" && !inB) LOCK.bst = "out";
  else if (LOCK.bst === "out") { LOCK.inT = inB ? LOCK.inT + dt : 0;
    if (LOCK.inT > 0.9) { LOCK.bst = "home"; LOCK.inT = 0; } }
  else if (LOCK.bst === "home") {
    if (LOCK.outOpen < 0.02) { LOCK.bst = inB ? "sealedIn" : "open"; MRS.mode = "inside"; say("Back in your own room.", 6); } }
  else if (LOCK.bst === "sealedIn" && !inB) LOCK.bst = "open";
  LOCK.light.material.color.set(LOCK.bst === "closing" || LOCK.bst === "home" ? 0xe8b818 : MRS.mode === "outside" ? 0x3a8ae0 : 0x40e060);
  LOCK.portal.visible = true;
}
const inLock = p => LOCK.built && Math.hypot(p.x - LOCK.C.x, p.z - LOCK.C.z) < LOCK.RI - 0.08;
// where you are: in the cab, on the walkway or the collar, in the hut, or on the skin
const onCab = (x, z) => Math.hypot(x - BORE.x, z - BORE.z) < CAB.R - 0.12;
const inBore = (x, z) => Math.hypot(x - BORE.x, z - BORE.z) < BORE.r;
function floorAt(x, z) {
  if (onCab(x, z)) return CAB.y;
  if (inBore(x, z)) return CAB.y;                                   // inside the bore you are on the cab or nothing
  if (Math.hypot(x - BORE.x, z - BORE.z) < BORE.r + 1.5) return BASE.deckY;
  if (x > BORE.x + BORE.r && x < BASE.hatchX + 4.3 && Math.abs(z) < (x > BASE.hatchX ? 2.1 : 0.9)) return BASE.deckY;
  return skinY(x, z);
}
// ---------- the skin's layers, cut through by the shaft ----------
// The bore's wall is tissue cut open, and the cells are packed solid against it, as they really are: no gaps, nothing floating. From the top down:
// the stratum corneum, 15 µm (15 cm here) of dead flattened plates; the living epidermis, keratinocytes 15-20 µm (15-20 cm) joined edge to edge,
// rising from the bottom over about a month, flattening as they go; the basal layer, one row of taller cells on the basement membrane about 0.1 mm
// down (1 m here) and, among them, about one in ten, the melanocytes, each reaching its branches up between the cells above to hand them pigment.
// Below the membrane: the dermis, collagen bundles 2-15 µm thick (2-15 cm), capillary loops rising into its ridges, and 1 mm down (9.5 m here) a
// lymph vessel. Only a shell about 2 m deep round the bore is built: that is as far as you can see into tissue anyway.
const TIS = { g: new THREE.Group(), built: false, outer: BORE.r + 0.78 };
const WALLR = BORE.r + 0.14;   // the tissue's cut face: everything is sliced at BORE.r, and the painted tissue stands just behind, so nothing has air behind it
WORLD.add(TIS.g);
const ybm = (x, z) => -1.15 + 0.42 * Math.sin(x * 1.5 + 1.3 * Math.sin(z * 0.9)) * Math.sin(z * 1.4 + 1.1 * Math.sin(x * 0.8));
const LYMPH = { y: -9.5, r: 0.35 };
const dBore = (x, z) => Math.hypot(x - BORE.x, z - BORE.z);
const _qt = new THREE.Quaternion(), _eu = new THREE.Euler();
const inBoreXZ = (x, z) => dBore(x, z) < BORE.r;
const BULGE = 0.0;   // no cell's middle may lie inside the open shaft: each one is held in the tissue and sectioned by the cut face, never hanging in the air
const inTissue = (x, z) => { const d = dBore(x, z); return d >= BORE.r - BULGE && d <= TIS.outer; };
const inShell = (x, z) => { const d = dBore(x, z); return d >= BORE.r - 0.02 && d <= TIS.outer; };
const KERM = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0 });
const CORNM = new THREE.MeshStandardMaterial({ roughness: 0.82 });
const MELM = new THREE.MeshStandardMaterial({ color: 0x6b4328, roughness: 0.52 });
const BMM = new THREE.MeshStandardMaterial({ color: 0x9fd8c4, transparent: true, opacity: 0.45, roughness: 0.45, side: THREE.DoubleSide });
const COLM = new THREE.MeshStandardMaterial({ color: 0xe3c3b0, roughness: 0.74 });
const VESM = new THREE.MeshStandardMaterial({ color: 0xcf7a74, roughness: 0.45, transparent: true, opacity: 0.6, side: THREE.DoubleSide });
const LYMM = new THREE.MeshStandardMaterial({ color: 0xc4e4dc, roughness: 0.4, transparent: true, opacity: 0.45, side: THREE.DoubleSide });
// an arteriole carries bright oxygenated blood and has a thicker muscular wall; a venule is wider, thinner-walled and duskier
const ARTM = new THREE.MeshStandardMaterial({ color: 0xc8453c, roughness: 0.42, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
const VEINM = new THREE.MeshStandardMaterial({ color: 0x8e4a60, roughness: 0.5, transparent: true, opacity: 0.66, side: THREE.DoubleSide });
const RBCM = new THREE.MeshStandardMaterial({ color: 0xc0271f, roughness: 0.45 });
const cellGeo = new THREE.SphereGeometry(1, 10, 7);
// where the melanoma has reached, as a picture the cut face can read: across is the way round the shaft, down is depth
const TUMTEX = (() => { const W = 192, H = 128, d = new Uint8Array(W * H * 4); const t = new THREE.DataTexture(d, W, H); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;   // smooth, or each texel shows as a block on the wall
  return { t, d, W, H, yTop: 0.2, yBot: -9.0 }; })();
const MELTEX_U = { uTum: { value: TUMTEX.t } };
function tumTexUpdate() {
  const { d, W, H, yTop, yBot } = TUMTEX; d.fill(0);
  for (const C of TUM.cells) { if (C.dead || C.inLymph) continue;
    const a2 = Math.atan2(C.z - BORE.z, C.x - BORE.x), u = a2 / 6.2832 + 0.5, v = (C.y - yTop) / (yBot - yTop);   // the same way round as the shader reads it
    if (v < 0 || v > 1) continue;
    const i = Math.round(u * (W - 1)), j = Math.round(v * (H - 1));
    // a cell marks its own spot and a little around it, so a nest reads as a patch
    for (let dj = -2; dj <= 2; dj++) for (let di = -3; di <= 3; di++) { const ii = (i + di + W) % W, jj = j + dj; if (jj < 0 || jj >= H) continue;
      const k = (jj * W + ii) * 4, add = (di === 0 && dj === 0) ? 180 : 70; d[k] = Math.min(255, d[k] + add); d[k + 3] = 255; } }
  TUMTEX.t.needsUpdate = true;
}
function buildTissue() {
  if (TIS.built) return; TIS.built = true;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(), rnd2 = (a, b) => hash(a, b, 21);
  // ---- the epidermis is drawn on the cut face itself, below: cutting tissue open leaves a face of interlocked cells with their nuclei,
  // not loose eggs in a tube. Only the melanocytes and the melanoma stand out of it in three dimensions, because they are what you came to see.
  const MEL = [];
  { const sp = 0.3;
    for (let x = BORE.x - TIS.outer; x <= BORE.x + TIS.outer; x += sp) for (let z = BORE.z - TIS.outer; z <= BORE.z + TIS.outer; z += sp) {
      if (!inShell(x, z)) continue; const yb = ybm(x, z);
      if (rnd2(Math.round(x * 7), Math.round(z * 7)) < 0.1) { const jx = x + (rnd2(x * 31, z * 17) - 0.5) * sp * 0.6, jz = z + (rnd2(x * 13, z * 29) - 0.5) * sp * 0.6;
        if (inShell(jx, jz) && dBore(jx, jz) > BORE.r + 0.04) MEL.push([jx, ybm(jx, jz) + 0.1, jz]); } } }
  TIS.mel = MEL;   // kept for the labels; they are drawn in the cut face
  // ---- the basement membrane is 50-100 nm thick: under a millimetre at this scale, so it is drawn as the line it would look like on the
  // cut face (see the shader below), not as a sheet of plastic hanging in the shaft ----
  // ---- the dermis: collagen in dense woven sheets, not loose sticks. Real dermis is packed solid with bundles lying mostly parallel to the
  // surface, layer crossing layer; the papillary dermis at the top is fine (fibres 1-5 µm: 1-5 cm here), the reticular below it coarser
  // (bundles 4-14 µm: 4-14 cm), with elastic fibres 1 µm thick threaded through and ground substance filling every gap.
  // (The dermis was 34 stacked sheets of straight 3D sticks - platforms all the way down, which is not what it is. It is drawn on the cut face
  // instead, as a woven mass of wavy bundles: see the wall's shader below.)
// A vessel crossing the bore would run through the open shaft. In the tissue it is whole; where the bore cuts it, it stops at the wall and
// its cut end is capped, as a real bore through tissue would leave it.
function cutTissue(m) { m.side = THREE.DoubleSide; m.onBeforeCompile = sh => cutShader(sh, `
  if (!gl_FrontFacing) gl_FragColor.rgb = diffuseColor.rgb * 0.86;`); return m; }
[VESM, ARTM, VEINM, LYMM, COLM, RBCM].forEach(cutTissue);   // red cells too: one in a capillary the cut has opened must not hang in the air
const VBUF = [];   // geometries waiting to be merged, one bucket per material
function vAdd(geo, mat, kind) { let b = VBUF.find(x => x.mat === mat && x.kind === kind); if (!b) { b = { mat, kind, g: [] }; VBUF.push(b); } b.g.push(geo); }
function vFlush() { for (const b of VBUF) { if (!b.g.length) continue; const m = new THREE.Mesh(mergeGeos(b.g), b.mat); m.userData.kind = b.kind; TIS.g.add(m); } VBUF.length = 0; }
function vesselOutsideBore(cu, rad, mat, kind, seg) {
  const N = seg || 160, out = [];
  let runPts = [];
  for (let i = 0; i <= N; i++) { const p = cu.getPointAt(i / N), inside = Math.hypot(p.x - BORE.x, p.z - BORE.z) < BORE.r + rad * 0.95;
    if (inside) { if (runPts.length > 2) out.push(runPts); runPts = []; } else runPts.push(p); }
  if (runPts.length > 2) out.push(runPts);
  for (const pts of out) { const c2 = new THREE.CatmullRomCurve3(pts);
    vAdd(new THREE.TubeGeometry(c2, Math.max(8, pts.length), rad, 14), mat, kind);
    // cap each end that was cut by the bore
    for (const [q, t] of [[pts[0], c2.getTangentAt(0)], [pts[pts.length - 1], c2.getTangentAt(1)]]) {
      if (Math.abs(Math.hypot(q.x - BORE.x, q.z - BORE.z) - BORE.r) > 0.9) continue;
      const cap = new THREE.Mesh(new THREE.CircleGeometry(rad, 16), mat);
      cap.position.copy(q); cap.lookAt(q.clone().add(t)); cap.updateMatrix();
      vAdd(cap.geometry.clone().applyMatrix4(cap.matrix), mat, kind); } }
  return out.length;
}
  // ---- capillary loops rising into the ridges, with red cells in them
  TIS.caps = [];
  for (let k = 0; k < 26; k++) { const a = k / 26 * 6.2832 + rnd2(k, 44) * 0.2, rr = BORE.r - 0.01 + rnd2(k, 42) * 0.1, x = BORE.x + Math.cos(a) * rr, z = BORE.z + Math.sin(a) * rr, top = ybm(x, z) - 0.12, w = 0.17;
    const rr2 = BORE.r + 0.07 + 0.03 * Math.sin(a * 3), bx = BORE.x + Math.cos(a) * rr2, bz = BORE.z + Math.sin(a) * rr2, by = -3.4 + 0.15 * Math.sin(a * 2);
    const cu = new THREE.CatmullRomCurve3([V3(bx, by, bz), V3((bx + x) / 2 - w * 0.5, (by + top) / 2, (bz + z) / 2), V3(x - w * 0.3, top, z), V3(x + w * 0.3, top, z), V3((bx + x) / 2 + w * 0.5, (by + top) / 2, (bz + z) / 2), V3(bx + 0.14, by, bz)]);
    vAdd(new THREE.TubeGeometry(cu, 36, 0.05, 7), VESM, "capillary"); TIS.caps.push(cu); }
  // the plexus they rise from and return to. It is not a ring joined to itself: it runs in arcs, fed from below by ascending arterioles and
  // drained by descending venules that reach down to the deeper dermal vessels - which in turn run past the bore and are cut by it.
  { const RAD = (a2) => BORE.r + 0.07 + 0.03 * Math.sin(a2 * 3), YP = a2 => -3.4 + 0.15 * Math.sin(a2 * 2);
    const pts = []; for (let k = 0; k <= 48; k++) { const a2 = k / 48 * 6.2832; pts.push(V3(BORE.x + Math.cos(a2) * RAD(a2), YP(a2), BORE.z + Math.sin(a2) * RAD(a2))); }
    TIS.plexus = new THREE.CatmullRomCurve3(pts, true);
    // three arcs with gaps between them, so no vessel closes on itself
    for (let seg = 0; seg < 3; seg++) { const a0 = seg / 3 * 6.2832 + 0.16, a1 = (seg + 1) / 3 * 6.2832 - 0.16, q = [];
      for (let k = 0; k <= 20; k++) { const a2 = a0 + (a1 - a0) * k / 20; q.push(V3(BORE.x + Math.cos(a2) * RAD(a2), YP(a2), BORE.z + Math.sin(a2) * RAD(a2))); }
      vAdd(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q), 70, 0.11, 9), VESM, "capillary"); }
    // the deeper dermal vessels: an artery and a vein running past the bore, cut where it crosses them
    const DEEP = -11.2;
    for (const [dz, rad, mat] of [[-1.6, 0.26, ARTM], [1.9, 0.34, VEINM]]) {
      const cu2 = new THREE.CatmullRomCurve3([V3(BORE.x - 26, DEEP - 0.6, BORE.z + dz - 2), V3(BORE.x - 7, DEEP, BORE.z + dz), V3(BORE.x + 7, DEEP + 0.3, BORE.z + dz + 0.7), V3(BORE.x + 26, DEEP - 0.3, BORE.z + dz - 1.5)]);
      vesselOutsideBore(cu2, rad, mat, "vessel", 180);
      // the risers: up from the deep vessel to the arcs above, three of each, kept out of the shaft
      for (let k = 0; k < 3; k++) { const a2 = (k / 3) * 6.2832 + (rad > 0.3 ? 0.9 : 0.2), rr = RAD(a2);
        const topP = V3(BORE.x + Math.cos(a2) * rr, YP(a2), BORE.z + Math.sin(a2) * rr);
        const botP = V3(BORE.x + Math.cos(a2) * (rr + 0.05), DEEP + 0.1, BORE.z + Math.sin(a2) * (rr + 0.05));
        if (Math.hypot(topP.x - BORE.x, topP.z - BORE.z) < BORE.r || Math.hypot(botP.x - BORE.x, botP.z - BORE.z) < BORE.r) continue;
        const mid = topP.clone().lerp(botP, 0.5).add(V3(Math.cos(a2) * 0.03, 0, Math.sin(a2) * 0.03));
        const cu3 = new THREE.CatmullRomCurve3([botP, mid, topP]);
        vAdd(new THREE.TubeGeometry(cu3, 40, rad * 0.55, 8), mat, "vessel"); } } }
  vFlush();
  const rbc = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.04, 0.022, 12), RBCM, TIS.caps.length * 7); rbc.frustumCulled = false; rbc.userData.kind = "rbc"; TIS.g.add(rbc); TIS.rbc = rbc;
  // ---- the lymph vessel, running past the bore 1 mm down
  { const cu = new THREE.CatmullRomCurve3([V3(BORE.x - 26, LYMPH.y - 0.5, BORE.z + 3), V3(BORE.x - 6, LYMPH.y, BORE.z + 0.9), V3(BORE.x + 6, LYMPH.y + 0.2, BORE.z - 0.6), V3(BORE.x + 26, LYMPH.y - 0.4, BORE.z + 2)]);
    TIS.lymph = cu; TIS.lymphRuns = vesselOutsideBore(cu, LYMPH.r, LYMM, "lymph", 180); }
  // ---- the bore's wall behind the cells: the cut face, so you never see through to nothing
  // the cut face runs from the bottom of the shaft up to the skin surface, and no higher: it used to rise 0.8 m ABOVE the surface, painted as
  // more skin, so the skin over the first cell looked twice as thick as it is (about 6 feet of wall instead of 2.8)
  { const g = new THREE.CylinderGeometry(WALLR, WALLR, -BORE.bottom, 96, 1, true);
    const mat = new THREE.MeshStandardMaterial({ color: 0xc8a08c, roughness: 0.88, side: THREE.BackSide });
    mat.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvWP = (modelMatrix * vec4(position, 1.0)).xyz;");
      Object.assign(sh.uniforms, MELTEX_U);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
uniform sampler2D uTum;
varying vec3 vWP;
float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 h22b(vec2 p){ float a = h2(p); return vec2(a, h2(p + a + 17.0)); }
// the cells of a cut face: a packed mosaic, each with its own shade, its border darker, its nucleus a dark blob
vec4 cells(vec2 q, float squash, float nuc) {
  vec2 qq = vec2(q.x, q.y * squash); vec2 i = floor(qq), f = fract(qq);
  float d1 = 9.0, d2 = 9.0; vec2 id = vec2(0.0), cp = vec2(0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g2 = vec2(float(x), float(y)), o = h22b(i + g2) * 0.76 + 0.12, r = g2 + o - f; float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; id = i + g2; cp = r; } else if (d < d2) d2 = d; }
  float border = smoothstep(0.0, 0.1, sqrt(d2) - sqrt(d1));
  float n = 1.0 - smoothstep(nuc * 0.55, nuc, length(cp));
  return vec4(border, n, h2(id), h2(id + 5.0));
}
float ybmF(vec3 p) { return -1.15 + 0.42 * sin(p.x * 1.5 + 1.3 * sin(p.z * 0.9)) * sin(p.z * 1.4 + 1.1 * sin(p.x * 0.8)); }`)
        .replace("#include <color_fragment>", `#include <color_fragment>
{ float y = vWP.y, yb = ybmF(vWP);
  float a2 = atan(vWP.z - ${BORE.z.toFixed(2)}, vWP.x - ${BORE.x.toFixed(2)}), u = a2 * ${(BORE.r + 0.8).toFixed(2)};
  vec3 c;
  float tum = texture2D(uTum, vec2((a2 / 6.2832) + 0.5, (y - 0.2) / (-9.0 - 0.2))).r;
  float onBM = 1.0 - smoothstep(0.0, 0.035, abs(y - yb));
  if (y > yb) {
    // the epidermis: basal cells standing on the membrane, then the spinous layers flattening as they rise, the granular layer, then dead plates
    float up = clamp((y - yb) / max(0.05, -0.16 - yb), 0.0, 1.0);
    float sz = mix(0.17, 0.125, smoothstep(0.1, 0.5, tum));          // melanoma cells are crowded closer than the skin cells round them
    float squash = mix(0.78, 2.6, up) * (1.0 - 0.55 * smoothstep(0.1, 0.5, tum));
    vec4 C = cells(vec2(u, y) / sz, squash, mix(0.42, 0.62, smoothstep(0.1, 0.5, tum)));
    vec3 cyto = mix(vec3(0.86, 0.74, 0.70), vec3(0.93, 0.86, 0.78), up) * (0.86 + 0.26 * C.z);
    // a melanocyte here and there along the bottom row, and where the melanoma has spread, nests of big pigmented cells
    float basal = 1.0 - smoothstep(0.0, 0.22, up);
    float melano = step(0.90, C.w) * basal;
    // the real cells are drawn in front, cut in section; the wall only carries a faint stain of their pigment, or it reads as a pit behind them
    float nest = smoothstep(0.12, 0.45, tum) * step(0.12, C.w) * 0.28;
    vec3 pigment = mix(vec3(0.40, 0.26, 0.17), vec3(0.17, 0.10, 0.07), C.z);
    cyto = mix(cyto, pigment, max(melano * 0.85, nest * (0.55 + 0.4 * C.z)));
    c = cyto * mix(0.55, 1.0, C.x);                                  // the junctions between cells, darker
    float nuc = C.y * (1.0 - smoothstep(0.72, 0.95, up) * (1.0 - nest));
    // living tissue, unstained: nuclei are only a little darker and greyer than the cell round them (purple is the stain on a slide, not the cell)
    vec3 nucC = mix(vec3(0.60, 0.53, 0.51), vec3(0.42, 0.35, 0.33), nest);
    c = mix(c, nucC * (0.8 + 0.3 * C.w), nuc * (0.9 + 0.1 * nest));
    if (up > 0.93 && nest < 0.3) { vec4 P = cells(vec2(u, y) / 0.34, 5.0, 0.0); c = vec3(0.80, 0.68, 0.59) * (0.84 + 0.3 * P.z) * mix(0.6, 1.0, P.x); }
    c = mix(c, vec3(0.42, 0.50, 0.46), onBM * 0.75);   // the basement membrane, as fine a line as it really is
  } else {
    // The dermis as a cut face shows it (Sci Rep 2019, PMC6650477; Galway Open Histology): in the reticular dermis, large WAVY collagen
    // bundles (2-15 um fibres in bundles 10-40 um: 10-40 cm here) densely packed and intertwining, lying roughly parallel to the surface but
    // crossing one another - a woven mass, not stacked platforms. In the papillary dermis under the membrane, fine fibres (1-3 um) in a loose,
    // unorganized mesh with more ground substance between them. Upper-back dermis is about 2.9 mm thick (29 m here).
    float u = a2 * 2.44, dep = yb - y;                                     // along the wall (m) and depth below the membrane (m)
    float pap = 1.0 - smoothstep(1.2, 3.2, dep);                          // papillary dermis: the top 0.1-0.3 mm
    vec3 gsub = mix(vec3(0.80, 0.62, 0.58), vec3(0.70, 0.50, 0.47), smoothstep(2.0, 20.0, dep));   // ground substance between the bundles
    vec3 coll = mix(vec3(0.93, 0.83, 0.77), vec3(0.88, 0.74, 0.68), smoothstep(2.0, 20.0, dep));   // collagen: pale, faintly pink
    // two families of bundles crossing at shallow angles; which lies uppermost changes from place to place, so they interlace
    float bestB = 0.0, bestS = 0.0;
    for (int fam = 0; fam < 2; fam++) {
      float ang = fam == 0 ? 0.16 : -0.21, ca = cos(ang), sa = sin(ang);
      vec2 q = vec2(ca * u - sa * y, sa * u + ca * y);
      float T = 0.24 + 0.1 * float(fam);                                    // bundle spacing: 24-34 cm
      float wob = 0.6 + 0.8 * h2(floor(vec2(q.x * 0.7, q.y * 1.3)) + 0.5);   // the crimp is stronger in some places than others
      float w = q.y + wob * (0.055 * sin(q.x * 9.0 + float(fam) * 2.1) + 0.03 * sin(q.x * 23.0 + q.y * 4.0)) + 0.06 * sin(q.x * 1.7 + q.y * 0.9 + float(fam));
      float id = floor(w / T), f = fract(w / T);
      float th = 0.55 + 0.35 * h2(vec2(id, float(fam) * 7.0));               // each bundle its own thickness
      float edge = smoothstep(0.0, 0.08, f) * smoothstep(th, th - 0.08, f);  // inside a bundle
      float sp = w * 140.0 + h2(vec2(id, 3.0)) * 6.0, fw = fwidth(sp);
      float str = 0.88 + 0.12 * sin(sp) * (1.0 - smoothstep(0.6, 2.0, fw));   // the fibres within it - fading out with distance rather than shimmering
      float top = step(0.5, fract(sin(dot(floor(vec2(q.x * 1.6, id)), vec2(12.9, 78.2))) * 43758.5));   // over or under, in patches
      float score = edge * (fam == 0 ? (0.6 + 0.4 * top) : (1.0 - 0.4 * top));
      if (score > bestB) { bestB = score; bestS = str; } }
    // a few bundles run across the cut instead of along it: there the face shows them end-on, a cluster of fibre ends
    vec2 cell = floor(vec2(u, y) / 0.55), cf = fract(vec2(u, y) / 0.55) - 0.5;
    float endOn = step(0.82, h2(cell + 3.0)) * smoothstep(0.32, 0.26, length(cf * vec2(1.0, 1.6)));
    vec2 dc = cf * 26.0, di = floor(dc), dfr = fract(dc) - 0.5 + (h22b(di + cell * 13.0) - 0.5) * 0.5;
    float dots = 0.84 + 0.16 * smoothstep(0.42, 0.18, length(dfr)) * (1.0 - smoothstep(0.6, 2.0, fwidth(dc.x)));   // fibre ends, irregularly packed
    vec3 ret = mix(gsub, coll * bestS, bestB);
    ret = mix(ret, coll * dots, endOn);
    // the papillary mesh: fine fibres every which way, with plenty of ground substance showing between them
    float fine = 0.0; for (int k3 = 0; k3 < 3; k3++) { float an = float(k3) * 1.05 + 0.3; vec2 r = vec2(cos(an) * u + sin(an) * y, -sin(an) * u + cos(an) * y);
      float ww = r.y + 0.02 * sin(r.x * 31.0 + float(k3)); fine = max(fine, smoothstep(0.35, 0.0, abs(fract(ww / 0.07) - 0.5) * 7.0)); }
    vec3 papC = mix(gsub * 1.04, coll, fine * 0.75);
    c = mix(ret, papC, pap);
    c = mix(c, vec3(0.42, 0.50, 0.46), onBM * 0.75);
    c = mix(c, mix(vec3(0.26, 0.17, 0.12), vec3(0.11, 0.07, 0.06), h2(floor(vec2(a2 * 60.0, y * 60.0)))), smoothstep(0.1, 0.5, tum) * 0.3);
  }
  diffuseColor.rgb = c; }`); };
    const m = new THREE.Mesh(g, mat); m.position.set(BORE.x, BORE.bottom / 2, BORE.z); m.userData.kind = "cutface"; TIS.g.add(m); }
}
// the red cells drift round the loops (really about a millimetre a second; shown at a walking pace)
function tissueStep(t) { if (!TIS.rbc) return; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); let n = 0;
  // red cells run single file at uneven gaps, each tipped a little off square to the flow, so they never read as painted bands round the vessel
  TIS.caps.forEach((cu, k) => { for (let i = 0; i < 7; i++) { const sp = 0.055 + hash(k, i, 11) * 0.16, u = (t * 0.05 + i * sp + hash(k, i, 12) * 0.9) % 1;
    const p = cu.getPointAt(u), tg = cu.getTangentAt(u); q.setFromUnitVectors(V3(0, 1, 0), tg);
    q.multiply(_qt.setFromEuler(_eu.set(hash(k, i, 13) * 0.5, hash(k, i, 14) * 3, hash(k, i, 15) * 0.5)));
    m4.compose(p, q, V3(1, 0.8 + hash(k, i, 16) * 0.35, 1)); TIS.rbc.setMatrixAt(n++, m4); } });
  TIS.rbc.instanceMatrix.needsUpdate = true; }
// ---------- the melanoma: from one cell ----------
// Day 0: ultraviolet light (a sunburn) damages one melanocyte's DNA, here under the station; the change that matters is in its BRAF gene (the
// mutation V600E, found in about half of all melanomas), which jams its growth signal on. It divides when it should not; its daughters carry the
// change; they divide too. Every melanoma cell here is real, and divides on its own clock (in the body a young melanoma doubles in about a month:
// cells divide every day or two in a dish, but in the skin many rest or die); a daughter has to find room beside its mother. So the clone spreads
// sideways along the base of the epidermis (melanoma "in situ", the radial growth phase, the years when a melanoma is a widening, uneven mole), some
// cells climb up into the epidermis ("pagetoid" spread); later, with more mutations (loss of the CDKN2A brake, PTEN), cells break through the
// basement membrane and grow down into the dermis (the vertical growth phase: its depth is the Breslow thickness that decides the prognosis); when
// they reach a lymph vessel, some get in and are carried off to the nearest lymph node: metastasis. Far from the station, where single cells cannot
// be seen, the melanoma is shown as a whole: its spread in the pigment on the surface, its depth in the nodule.
const TUM = { t: 0, cells: [], max: 4200, cap: 6.5, grid: new Map(), gs: 0.13, Rfar: 0, tInv: 520, invaded: false, depth: 0.95, allow: 0.95, alive: 1, alive0: 1, lymphIn: 0, carried: 0, stage: "", events: [], killed: 0, tcells: [], immuno: false, immunoT: 0, surgery: null, gone: false };
const TUMC = { body: null, nuc: null, flash: null };
// The cells are cut by the shaft wall, so where they meet it you see them as a pathologist does: in section. Anything of a cell inside the open
// shaft is cut away; the cut face is drawn flat - pale cytoplasm with fine brown pigment granules, and where the nucleus is cut, a dark
// nucleus. Beyond the face, behind it, the cells are whole. Nothing of a cell stands out into the air.
const CUT_U = { uBore: { value: new THREE.Vector3(0, 0, 2.3) } };    // the bore's axis in world space (x, z) and its radius
function cutShader(sh, section) {
  Object.assign(sh.uniforms, CUT_U);
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;\nvarying vec3 vWP2;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP = position;\n#ifdef USE_INSTANCING\nvWP2 = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;\n#else\nvWP2 = (modelMatrix * vec4(position, 1.0)).xyz;\n#endif");
  sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uBore;\nvarying vec3 vOP;\nvarying vec3 vWP2;\nfloat hh3(vec3 p){p=fract(p*0.3183+0.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}\nfloat nn3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);return mix(mix(mix(hh3(i),hh3(i+vec3(1,0,0)),f.x),mix(hh3(i+vec3(0,1,0)),hh3(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh3(i+vec3(0,0,1)),hh3(i+vec3(1,0,1)),f.x),mix(hh3(i+vec3(0,1,1)),hh3(i+vec3(1,1,1)),f.x),f.y),f.z);}")
    .replace("void main() {", "void main() {\n  if (length(vWP2.xz - uBore.xy) < uBore.z) discard;")
    .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n" + section);
}
const MELAM = wmat(new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, side: THREE.DoubleSide }));
MELAM.onBeforeCompile = sh => cutShader(sh, `
  { // pigment: fine granules, more of them the more pigmented the cell (its instance colour carries how much)
    float g = nn3(vWP2 * 70.0), pig = 0.3;
    #if defined(USE_COLOR) || defined(USE_INSTANCING_COLOR)
    pig = 1.0 - clamp(vColor.r * 1.15, 0.0, 1.0);
    #endif
    float gran = smoothstep(0.82 - pig * 0.3, 0.95, g);
    if (!gl_FrontFacing) {  // the cut face of the cell: flat, as on a slide
      vec3 cyt = vec3(0.86, 0.72, 0.68);
      gl_FragColor.rgb = mix(cyt, vec3(0.36, 0.22, 0.14), gran * 0.9);
    } else {
      gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * 0.62, gran * 0.45);
    } }`);
// A melanoma cell is epithelioid: an angular polygonal cell packed against its neighbours, with a large nucleus taking up much of it, not a
// pebble. The body is built from a polyhedron with its faces kept flat and its corners knocked about, so it reads as a cell in a nest.
{ const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position;
  // every corner is pushed in or out by an amount fixed by where the corner is, so the faces that share it move together: the surface stays
  // closed. (Moving each face on its own opened cracks between them and the cells looked like crumpled paper.)
  const hsh = (x, y, z) => { const v = Math.sin(Math.round(x * 1000) * 12.9898 + Math.round(y * 1000) * 78.233 + Math.round(z * 1000) * 37.719) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 0.86 + hsh(x, y, z) * 0.26;
    p.setXYZ(i, x * f, y * f * 0.86, z * f); }
  g.computeVertexNormals(); TUMC.geo = g; }
TUMC.body = new THREE.InstancedMesh(TUMC.geo, MELAM, TUM.max); TUMC.body.setColorAt(0, new THREE.Color(0.8, 0.66, 0.6)); TUMC.body.count = 0; TUMC.body.frustumCulled = false; TUMC.body.userData.kind = "melanoma"; WORLD.add(TUMC.body);   // the colour buffer exists from the start, so the shader that reads it compiles
TUMC.nuc = new THREE.InstancedMesh((() => { const g = new THREE.SphereGeometry(1, 8, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = V3(p.getX(i), p.getY(i), p.getZ(i)), n = 1 + 0.22 * Math.sin(v.x * 5.3 + v.y * 3.1) * Math.cos(v.z * 4.7); p.setXYZ(i, v.x * n, v.y * n, v.z * n); } g.computeVertexNormals(); return g; })(), (() => { const m = new THREE.MeshStandardMaterial({ color: 0x6e605c, roughness: 0.62, side: THREE.DoubleSide });   // living, unstained: a little darker and greyer than the cell, not the purple of a stained slide
  m.onBeforeCompile = sh => cutShader(sh, `
  if (!gl_FrontFacing) { float nl = smoothstep(0.16, 0.08, length(vOP.xz - vec2(0.18, -0.1)));   // a melanoma cell's prominent nucleolus
    float chr = nn3(vOP * 9.0);
    gl_FragColor.rgb = mix(vec3(0.60, 0.52, 0.50) * (0.86 + 0.24 * chr), vec3(0.40, 0.32, 0.30), nl); }`); return m; })(), TUM.max); TUMC.nuc.count = 0; TUMC.nuc.frustumCulled = false; WORLD.add(TUMC.nuc);
// the ultraviolet flash at the start, and a ring that marks cells as they divide
TUMC.flash = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 8, 1, true), wmat(new THREE.MeshBasicMaterial({ color: 0xb48cff, transparent: true, opacity: 0.8, depthWrite: false }))); TUMC.flash.visible = false; WORLD.add(TUMC.flash);
// make room in the budget: of a few cells picked at random, the one farthest from the station's middle (not one in the lymph vessel, not one
// down in the dermis, which is the front you want to watch) stops being followed individually
// When the drawn population is full, nothing you can see is deleted to make room: deleting the shallow cells to let the deep front advance made
// the tumour look as if it slid downward, when a real one thickens downward while the part above it stays (the vertical growth phase: "the
// lesion becomes thick and nodular"). Only a cell hidden behind the tissue's cut face may give up its place; if there is none, the drawn cells
// stop dividing, and the counts in the readout carry on.
function retireOne() { for (let i = 0; i < TUM.cells.length; i++) { const C = TUM.cells[i];
    if (C.inLymph || C.dead) continue; if (dBore(C.x, C.z) > WALLR + 0.15) { C.retired = true; gridDel(C); TUM.cells.splice(i, 1); return true; } }
  return false; }
const gkeyT = (x, y, z) => `${Math.floor(x / TUM.gs)},${Math.floor(y / TUM.gs)},${Math.floor(z / TUM.gs)}`;
function tooClose(x, y, z, min) { const i = Math.floor(x / TUM.gs), j = Math.floor(y / TUM.gs), k = Math.floor(z / TUM.gs); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { const L = TUM.grid.get(`${i + a},${j + b},${k + c}`); if (!L) continue; for (const C of L) if (!C.dead && (C.x - x) ** 2 + (C.y - y) ** 2 + (C.z - z) ** 2 < min * min) return true; } return false; }
const gridAdd = C => { const k = gkeyT(C.x, C.y, C.z); if (!TUM.grid.has(k)) TUM.grid.set(k, []); TUM.grid.get(k).push(C); C.key = k; };
const gridDel = C => { const L = TUM.grid.get(C.key); if (L) { const i = L.indexOf(C); if (i >= 0) L.splice(i, 1); } };
// where a melanoma cell may be: at the base of the epidermis; higher up, a few (pagetoid); below the membrane once it has invaded, within the
// invasive front (a dome deepening from under the first cell); in the lymph vessel, carried along
function allowed(x, y, z) {
  if (!inTissue(x, z) || dBore(x, z) > WALLR + 0.12) return false;        // in the tissue at the cut face, where you can see it - not hidden far behind the wall
  const yb = ybm(x, z);
  if (y > yb + 0.02 && y < yb + 0.4) return true;                          // along the bottom of the epidermis
  if (TUM.t > 140 && y > yb + 0.4 && y < -0.25) return "pagetoid";         // a few climb up between the cells above
  if (TUM.invaded && y < yb) { const A = TUM.allow, r = Math.hypot(x - TUM.sx, z - TUM.sz), dome = A * Math.sqrt(Math.max(0, 1 - (r / (1.4 + (A - 0.95) * 0.5)) ** 2)); return yb - y < dome + 0.05; }
  return false;
}
function newCell(x, y, z, gen, born) { const C = { x, y, z, gen, born, next: born + cycleDays(), res: rnd() < 0.03, pig: Math.pow(hash(Math.floor(x * 97), Math.floor(z * 89), gen), 0.7), size: 0.075 + hash(Math.floor(z * 71), gen, 3) * 0.035, dead: false, dying: 0, inLymph: false, u: 0 }; gridAdd(C); TUM.cells.push(C); return C; }
// the time to a cell's next division: about a month on average in the skin, varying from cell to cell
const cycleDays = () => 26 * Math.exp(gauss() * 0.45);
let FRONT_CYCLE = 4.0;   // days, at the invasive front: set so the thickening comes out at the measured median (see the regression test)
function startTumor() {
  for (const C of TUM.cells) gridDel(C); TUM.cells = []; TUM.grid.clear(); TUM.t = 0; TUM.invaded = false; TUM.depth = 0.95; TUM.lymphIn = 0; TUM.carried = 0; TUM.killed = 0; TUM.tcells = []; TUM.immuno = false; TUM.gone = false; TUM.surgery = null; TUM.Rfar = 0; TUM.tCap = 0; TUM.allow = 0.95; TUM.alive = 1;
  // the first cell: one of the melanocytes nearest the station's middle... here, under it
  TUM.sx = BORE.x - BORE.r; TUM.sz = BORE.z;   // exactly on the cut face of the shaft wall: the cell is sectioned by it, half in the tissue, never hanging in the air                      // in the cut face of the shaft wall, straight ahead of the way into the elevator, with the drive rails moved aside so nothing stands in front of it
  const yb = ybm(TUM.sx, TUM.sz); newCell(TUM.sx, yb + 0.07, TUM.sz, 0, 0); TUM.events = [[0, "Day 0: ultraviolet light from a sunburn damages one melanocyte's DNA. A single change in its BRAF gene jams its signal to grow switched on."]];
  TUMC.flash.visible = false;   // (there was a purple 'UV' beam here: ultraviolet is invisible, and a sunburn is not a beam onto one cell)
}
// one step of days
function tumorStep(dtDays) {
  if (TUM.gone && !TUM.cells.length) { TUM.t += dtDays; return; }
  TUM.t += dtDays; const t = TUM.t;
  if (!TUM.invaded && t >= TUM.tInv) { TUM.invaded = true; TUM.events.push([t, "More mutations (the CDKN2A brake lost): melanoma cells break through the basement membrane into the dermis. The vertical growth phase begins."]); }
  let alive = 0, deepest = 0; for (const C of TUM.cells) { if (C.dead || C.inLymph) continue; alive++; deepest = Math.max(deepest, ybm(C.x, C.z) - C.y); } TUM.alive = alive;
  // the invasion deepens at the median rate measured for superficial spreading melanoma, 0.12 mm a month (Liu et al., Arch Dermatol 2006): 0.04 m a day here
  if (TUM.invaded && alive > 50 && !TUM.gone) TUM.allow = Math.min(24, TUM.allow + dtDays * 0.04);
  TUM.depth = Math.max(0.95, Math.min(TUM.allow, deepest + 0.15)); TUM.deepest = deepest;
  // far off: the melanoma's spread along the skin, from its cells while they are all near, then about 1.5 mm a year (15 m here) further
  let farR = 0; for (const C of TUM.cells) if (!C.inLymph && !C.dead) farR = Math.max(farR, Math.hypot(C.x, C.z)); if (!TUM.tCap && (farR > TUM.cap - 0.35 || TUM.cells.length > TUM.max * 0.9)) TUM.tCap = t;
  // far off, the melanoma spreads while it is alive, and shrinks back if treatment is killing it faster than it grows
  if (!TUM.tCap) TUM.Rfar = Math.max(TUM.Rfar, farR + 0.12);
  else if (TUM.immuno) { TUM.Rpeak = TUM.Rpeak || TUM.Rfar; const frac = clampN(alive / Math.max(1, TUM.alive0), 0, 1), want = TUM.Rpeak * (0.12 + 0.88 * Math.sqrt(frac));
    TUM.Rfar += clampN(want - TUM.Rfar, -0.5 * dtDays, 0.5 * dtDays); }
  else TUM.Rfar = Math.max(farR + 0.12, TUM.Rfar + 0.04 * dtDays);
  // divisions
  const snap = TUM.cells.slice(); TUM.tries = TUM.born = TUM.noRoom = TUM.noSlot = 0;
  for (const C of snap) { if (C.retired || C.dead || C.inLymph || t < C.next) continue; TUM.tries++;
    // cells at the invasive front divide faster than the in-situ part above them (proliferation is highest in the vertical growth phase); this is
    // what lets the tumour thicken at the measured median, 0.12 mm a month, rather than at the pace of an ordinary cycle
    const atFront = TUM.invaded && ybm(C.x, C.z) - C.y > (TUM.deepest || 0) - 0.25;
    C.next = t + (atFront ? FRONT_CYCLE * Math.exp(gauss() * 0.3) : cycleDays()); if (TUM.cells.length >= TUM.max && (TUM.immuno || !retireOne())) { TUM.noSlot++; continue; }
    // a daughter beside it: mostly along the junction; sometimes up (pagetoid), or down once it can invade
    for (let tries = 0; tries < 14; tries++) {
      // at the very bottom of the tumour a daughter goes mostly straight down, into the dermis below: sideways, the cells beside it leave no room
      const front = TUM.invaded && ybm(C.x, C.z) - C.y > (TUM.deepest || 0) - 0.25, a = rnd() * 6.2832;
      const d = front && rnd() < 0.85 ? V3(Math.cos(a) * 0.35, -1, Math.sin(a) * 0.35).normalize()
        : V3(Math.cos(a), TUM.invaded && rnd() < 0.45 ? -0.5 - rnd() : rnd() < 0.08 ? 1 : (rnd() - 0.5) * 0.9, Math.sin(a)).normalize(), s = C.size * 1.9;
      const x = C.x + d.x * s, y = C.y + d.y * s, z = C.z + d.z * s; if (Math.hypot(x, z) > TUM.cap) continue;
      const ok = allowed(x, y, z); if (!ok || (ok === "pagetoid" && rnd() > 0.15)) continue; if (tooClose(x, y, z, 0.108)) continue;
      const D = newCell(x, y, z, C.gen + 1, t); C.divT = performance.now(); TUM.born++;
      // a daughter born at the front keeps the front's pace from its first division, not just its second
      if (TUM.invaded && ybm(x, z) - y > (TUM.deepest || 0) - 0.25) D.next = t + FRONT_CYCLE * Math.exp(gauss() * 0.3);
      break; } if (TUM.cells.length < TUM.max) TUM.noRoom++; }
  // into the lymph vessel: a cell at its wall may squeeze in; then the lymph carries it off toward the node
  if (TUM.invaded && TIS.lymph) for (const C of TUM.cells) { if (C.dead || C.inLymph) continue; if (Math.abs(C.y - LYMPH.y) < LYMPH.r + 0.25 && rnd() < dtDays * 0.05) { C.inLymph = true; C.u = clampN((C.x - (BORE.x - 26)) / 52, 0, 1); TUM.lymphIn++; if (TUM.lymphIn === 1) TUM.events.push([t, "A melanoma cell squeezes into a lymph vessel. The lymph carries it to the nearest lymph node: the cancer has begun to spread (metastasis)."]); } }
  if (TUM.lymphIn > 0) { const L = LYMPH; TUM.surfaceNote = true; }
  // immunotherapy: T cells, set free by the drug, find melanoma cells and kill them
  if (TUM.immuno) immunoStep(dtDays);
  // cells that died shrink and are cleared away
  for (const C of TUM.cells) if (C.dead) C.dying += dtDays;
  const before = TUM.cells.length; TUM.cells = TUM.cells.filter(C => { if (C.dead && C.dying > 1.5) { gridDel(C); return false; } return true; }); TUM.killed += before - TUM.cells.length;
  if (TUM.t > 140 && !TUM.events.some(e => /pagetoid/.test(e[1]))) TUM.events.push([TUM.t, "Some melanoma cells climb up between the skin cells above them (pagetoid spread): a warning sign a pathologist looks for."]);
}
// immunotherapy: anti-PD-1 (pembrolizumab or nivolumab) takes the brake off T cells that already recognise the melanoma; they come out of the
// capillaries, crawl to melanoma cells, and kill them (a T cell takes about half an hour per kill, then moves on). About 4 in 10 people respond.
const TC = { mesh: null };
TC.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 7), wmat(new THREE.MeshStandardMaterial({ color: 0x5fd18a, roughness: 0.45, emissive: 0x1a5a30 })), 600); TC.mesh.count = 0; TC.mesh.frustumCulled = false; TC.mesh.userData.kind = "tcell"; WORLD.add(TC.mesh);
function startImmuno() { TUM.immuno = true; TUM.immunoT = TUM.t; TUM.alive0 = Math.max(1, TUM.alive || 1); TUM.Rpeak = TUM.Rfar; TUM.deep0 = TUM.deepest || 0; TUM.events.push([TUM.t, "Immunotherapy begins: an antibody (anti-PD-1, pembrolizumab or nivolumab) blocks the 'don't attack me' signal melanoma cells use, and T cells that already recognise them flood in and kill them. About 4 or 5 people in 10 respond like this."]); }
function immunoStep(dt) {
  // more T cells arrive over the first weeks, out of the capillaries
  const want = Math.min(600, Math.floor(clampN((TUM.t - TUM.immunoT) / 45, 0, 1) * TUM.alive0 * 0.22)); while (TUM.tcells.length < want) { const cu = TIS.caps[Math.floor(rnd() * TIS.caps.length)], p = cu ? cu.getPointAt(rnd()) : V3(0, -2, 0); TUM.tcells.push({ x: p.x, y: p.y, z: p.z, target: null, kill: 0 }); }
  const live = TUM.cells.filter(C => !C.dead && !C.inLymph);
  for (const T of TUM.tcells) {
    if (!T.target || T.target.dead) { T.target = null; let best = null, bd = 9; for (let k = 0; k < 12 && live.length; k++) { const C = live[Math.floor(rnd() * live.length)], d = Math.hypot(C.x - T.x, C.y - T.y, C.z - T.z); if (d < bd) { bd = d; best = C; } } T.target = best; T.kill = 0; }
    if (!T.target) continue; const C = T.target, dx = C.x - T.x, dy = C.y - T.y, dz = C.z - T.z, d = Math.hypot(dx, dy, dz);
    // T cells crawl about 10 µm a minute (14 m a day here) but wander as they search; a kill takes hours of contact, and many attempts fail
    if (d > C.size + 0.06) { const step = Math.min(d - C.size - 0.05, 3 * dt); T.x += dx / d * step + (rnd() - 0.5) * 0.4 * dt; T.y += dy / d * step; T.z += dz / d * step + (rnd() - 0.5) * 0.4 * dt; }
    else { T.kill += dt; if (T.kill > 0.35) { T.kill = 0; if (C.res) { T.target = null; T.gaveUp = (T.gaveUp || 0) + 1; } else if (rnd() < 0.35) { C.dead = true; T.target = null; } } }
  }
}
// draw: each cell's body (its pigment from tan to black; dying cells shrink and darken), a cell just divided swells and pinches
function tumorDraw() {
  { const b = toWorld(V3(BORE.x, 0, BORE.z)); CUT_U.uBore.value.set(b.x, b.z, BORE.r); }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(), now = performance.now(); let n = 0, nn = 0;
  const cam = camera.getWorldPosition(V3()).sub(WORLD.position);
  for (const C of TUM.cells) {
    if (C.inLymph) { if (!TIS.lymph) continue; C.u = Math.min(1, C.u + 0.0016); const p = TIS.lymph.getPointAt(C.u); C.x = p.x; C.y = p.y + 0.05 * Math.sin(C.u * 40); C.z = p.z; if (C.u >= 1) { C.dead = true; C.dying = 9; TUM.carried++; } }
    const s = C.dead ? C.size * Math.max(0.05, 1 - C.dying / 1.5) : C.size, div = C.divT ? clampN((now - C.divT) / 500, 0, 1) : 1, sw = div < 1 ? 1 + 0.35 * Math.sin(div * Math.PI) : 1;
    if (!inTissue(C.x, C.z)) continue;
    const dc = Math.hypot(C.x - cam.x, C.y - cam.y, C.z - cam.z); if (dc > 13 || (C.inLymph && dc > 6)) continue;
    // every melanoma cell is drawn: a tumour is a mass of cells pushing out of the tissue, not a stain painted on a wall
    q.setFromEuler(new THREE.Euler(hash(C.gen, Math.floor(C.x * 97), 21) * 6.28, hash(C.gen, Math.floor(C.z * 89), 22) * 6.28, hash(Math.floor(C.y * 71), C.gen, 23) * 6.28));
    const sp = s * 1.22;   // packed: each cell meets its neighbours
    m4.compose(V3(C.x, C.y, C.z), q, V3(sp * sw, sp / Math.sqrt(sw), sp)); TUMC.body.setMatrixAt(n, m4);
    const pg = C.pig * C.pig;   // most cells lightly pigmented, a few heavily
    c.setRGB(0.84 - pg * 0.52, 0.68 - pg * 0.46, 0.62 - pg * 0.42); if (C.dead) c.multiplyScalar(0.5); TUMC.body.setColorAt(n, c);
    if (dc < 8.0) { m4.compose(V3(C.x, C.y, C.z), q, V3(sp * 0.5, sp * 0.46, sp * 0.5)); TUMC.nuc.setMatrixAt(nn++, m4); }
    n++; if (n >= 1500) break;
  }
  TUMC.body.count = n; TUMC.nuc.count = nn;
  if (!TUM.texN || --TUM.texN <= 0) { TUM.texN = 12; tumTexUpdate(); } TUMC.body.instanceMatrix.needsUpdate = TUMC.nuc.instanceMatrix.needsUpdate = true; if (TUMC.body.instanceColor) TUMC.body.instanceColor.needsUpdate = true;
  let k = 0; for (const T of TUM.tcells) { m4.compose(V3(T.x, T.y, T.z), q, V3(0.045, 0.045, 0.045)); TC.mesh.setMatrixAt(k++, m4); if (k >= 600) break; } TC.mesh.count = k; TC.mesh.instanceMatrix.needsUpdate = true;
  // the surface: the mole's spread, and its nodule once it has grown down (a raised, darker lump)
  LES.u.uR.value = TUM.gone ? 0 : TUM.Rfar;
  if (TUMC.flash.visible) { TUMC.flashT = (TUMC.flashT || 0) + 1; TUMC.flash.material.opacity = Math.max(0, 0.8 - TUMC.flashT / 120); if (TUMC.flashT > 120) TUMC.flash.visible = false; }
}
// how far along: the stage in words, and the Breslow thickness
function stageWords() {
  const t = TUM.t, live = TUM.cells.filter(C => !C.dead && !C.inLymph).length, mm = TUM.Rfar * 2 / 10;
  if (TUM.gone) return `Removed. ${TUM.surgery && TUM.surgery.scar ? "The wound is closed; it heals to a thin scar." : ""}`;
  const thick = TUM.invaded ? `invasive, ${((TUM.deepest || TUM.deep0 || 0) / 10).toFixed(2)} mm thick (Breslow)${TUM.immuno && !TUM.deepest ? " at its worst" : ""}` : "in situ: still above the basement membrane";
  return `day ${Math.floor(t)} (${(t / 365).toFixed(1)} years) · ${live.toLocaleString("en-US")} melanoma cells by the shaft${TUM.Rfar > TUM.cap ? " (millions in all)" : ""} · the mole ${mm.toFixed(mm < 1 ? 2 : 1)} mm across · ${thick}${TUM.lymphIn ? ` · ${TUM.lymphIn} cells in the lymph vessel, ${TUM.carried} carried to the node` : ""}${TUM.immuno ? ` · immunotherapy: ${TUM.tcells.length} T cells here, ${TUM.killed} melanoma cells killed${TUM.alive === 0 ? ', none left here' : TUM.alive < TUM.alive0 * 0.5 ? ', the melanoma shrinking' : ''}${TUM.immuno && TUM.alive > 0 && TUM.alive < TUM.alive0 * 0.12 ? ' (the survivors are cells that have lost the signal T cells know them by: this is how melanoma comes back)' : ''}` : ""}`;
}
// ---------- surgery: a wide local excision ----------
// Melanoma is cut out with a margin of normal skin round it: 0.5-1 cm for one still in situ, 1 cm up to 1 mm thick, 1-2 cm to 2 mm, 2 cm beyond
// (100-200 m here), as an ellipse about three times as long as it is wide, down to the fat. The station first drives clear of the margin. The
// scalpel (a No. 15 blade: steel 0.38 mm thick, 3.8 m here; its cutting belly about 7 mm tall, 70 m) goes round the ellipse; the piece of skin with
// the melanoma in it is lifted out (it goes to a pathologist, who checks the margins are clear); stitches (0.15 mm nylon: ropes 1.5 m thick here,
// 3-5 mm apart: 30-50 m) pull the wound closed; it heals to a thin scar. The lymph node the melanoma drains to is checked too (a sentinel lymph node
// biopsy), since cells may already have reached it.
const SURG = { phase: "", t: 0, a: 0, b: 0, blade: null, pit: null, slab: null, sutures: [] };
const STEELM = wmat(new THREE.MeshStandardMaterial({ color: 0xd6dce3, metalness: 0.35, roughness: 0.28 }));
function buildBlade() {
  // the blade's outline: a curved cutting belly at the bottom, a straight back, its tang going up out of view
  const s = new THREE.Shape(); s.moveTo(-30, 70); s.lineTo(-30, 18); s.quadraticCurveTo(-28, -38, 8, -40); s.quadraticCurveTo(30, -36, 34, 10); s.lineTo(34, 70); s.lineTo(-30, 70);
  const g = new THREE.ExtrudeGeometry(s, { depth: 3.8, bevelEnabled: true, bevelThickness: 1.6, bevelSize: 1.2, bevelSegments: 2, curveSegments: 32 }); g.translate(0, 0, -1.9);
  const m = new THREE.Mesh(g, STEELM); m.userData.kind = "scalpel"; m.visible = false; WORLD.add(m); return m;
}
SURG.blade = buildBlade();
const ellR = (a, b, phi) => 1 / Math.sqrt((Math.cos(phi) / a) ** 2 + (Math.sin(phi) / b) ** 2);
function startSurgery() {
  if (SURG.phase) return; const thick = TUM.invaded ? (TUM.depth - 0.85) / 10 : 0, margin = !TUM.invaded ? 70 : thick <= 1 ? 100 : thick <= 2 ? 150 : 200;
  SURG.a = Math.max(TUM.Rfar, 4) + margin; SURG.b = SURG.a * 3; SURG.margin = margin; SURG.phase = "cut"; SURG.t = 0;
  LES.u.uCutA.value = SURG.a; LES.u.uCutB.value = SURG.b;
  TUM.events.push([TUM.t, `Surgery: a wide local excision with a ${margin / 100} cm margin of normal skin round it, down to the fat.`]);
  CAB.goal = 0;
}
function surgeryStep(dt) {
  if (!SURG.phase) return; SURG.t += dt;
  if (SURG.phase === "cut") {
    // round the ellipse at about a centimetre a second in real time (100 m a second here), starting nearest the station
    const per = 2 * Math.PI * Math.sqrt((SURG.a ** 2 + SURG.b ** 2) / 2), f = Math.min(1, SURG.t * 100 / per), phi = (f - 0.5) * 2 * Math.PI, r = ellR(SURG.a, SURG.b, phi);
    LES.u.uCut.value = f; const x = r * Math.cos(phi), z = r * Math.sin(phi), p2 = ellR(SURG.a, SURG.b, phi + 0.01), tx = p2 * Math.cos(phi + 0.01) - x, tz = p2 * Math.sin(phi + 0.01) - z;
    SURG.blade.visible = true; SURG.blade.position.set(x, 0, z); SURG.blade.rotation.set(0, Math.atan2(-tz, tx), 0);
    if (f >= 1) { SURG.phase = "lift"; SURG.t = 0; SURG.blade.visible = false; liftSpecimen(); }
    return;
  }
  if (SURG.phase === "lift") { SURG.slab.position.y = SURG.t * SURG.t * 4; if (SURG.t > 7) { WORLD.remove(SURG.slab); SURG.phase = "close"; SURG.t = 0; addSutures(); } return; }
  if (SURG.phase === "close") { const k = Math.max(0.02, 1 - SURG.t / 6); SURG.pit.scale.set(k, 1, 1); for (const S of SURG.sutures) S.scale.set(Math.max(0.05, k), 1, 1);
    if (SURG.t > 6) { SURG.phase = "healed"; SURG.t = 0; LES.u.uHole.value = 0; LES.u.uCut.value = 0; WORLD.remove(SURG.pit); LES.u.uScar.value = 1; TUM.surgery = { scar: true };
      TUM.events.push([TUM.t, `Closed with stitches; it heals to a thin scar. ${TUM.carried > 0 ? `But ${TUM.carried} melanoma cells had already reached the lymph node: a sentinel lymph node biopsy finds them, and the next step is therapy after surgery (immunotherapy, or, newly, a personalised mRNA vaccine with it, which in 2026 cut the chance of melanoma coming back by 42%).` : "The lymph node is checked (a sentinel lymph node biopsy): clear."}`]); } return; }
  if (SURG.phase === "healed") { for (const S of SURG.sutures) S.visible = SURG.t < 20; }
}
const FATM = wmat(new THREE.MeshStandardMaterial({ color: 0xe8c860, roughness: 0.7, side: THREE.DoubleSide }));
const CUTM = wmat(new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide, vertexColors: true }));
function liftSpecimen() {
  const a = SURG.a, b = SURG.b, depth = 40, N = 160;
  // the piece of skin, its melanoma on top, lifted out by forceps (it goes to the pathologist)
  const shape = new THREE.Shape(); for (let i = 0; i <= N; i++) { const ph = i / N * 6.2832, r = ellR(a, b, ph); const x = r * Math.cos(ph), z = r * Math.sin(ph); if (i === 0) shape.moveTo(x, -z); else shape.lineTo(x, -z); }
  const sg = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 4 }); sg.rotateX(-Math.PI / 2); sg.translate(0, -depth, 0);
  SURG.slab = new THREE.Group(); SURG.slab.add(new THREE.Mesh(sg, CUTM)); const top = new THREE.Mesh(new THREE.ShapeGeometry(shape, 8).rotateX(-Math.PI / 2), SURFM); top.position.y = 0.05; SURG.slab.add(top); WORLD.add(SURG.slab);
  { const c = []; const p = sg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); const col = y > -1 ? [0.85, 0.55, 0.5] : y > -18 ? [0.92, 0.82, 0.76] : [0.93, 0.8, 0.4]; c.push(...col); } sg.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); }
  // the wound it leaves: cut walls through epidermis, dermis and into the fat, and the fat at the bottom
  const walls = [], cols = [], idx = []; for (let i = 0; i <= N; i++) { const ph = i / N * 6.2832, r = ellR(a, b, ph), x = r * Math.cos(ph), z = r * Math.sin(ph); for (const [y, col] of [[0, [0.8, 0.45, 0.42]], [-1, [0.85, 0.5, 0.45]], [-18, [0.94, 0.86, 0.8]], [-20, [0.92, 0.78, 0.4]], [-depth, [0.9, 0.75, 0.35]]]) { walls.push(x, y, z); cols.push(...col); } }
  for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const A = i * 5 + k, B = (i + 1) * 5 + k; idx.push(A, B, A + 1, B, B + 1, A + 1); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute("position", new THREE.Float32BufferAttribute(walls, 3)); wg.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3)); wg.setIndex(idx); wg.computeVertexNormals();
  SURG.pit = new THREE.Group(); SURG.pit.add(new THREE.Mesh(wg, CUTM)); const bottom = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), FATM); bottom.position.y = -depth; SURG.pit.add(bottom); WORLD.add(SURG.pit);
  LES.u.uHole.value = 1; TUM.gone = true; for (const C of TUM.cells) { if (!C.inLymph) { C.dead = true; C.dying = 9; } } TUM.tcells = [];
  TUM.events.push([TUM.t, "The piece of skin with the melanoma in it is lifted out and sent to a pathologist, who checks that the margins are clear of melanoma cells."]);
}
const SUTM = wmat(new THREE.MeshStandardMaterial({ color: 0x2a3f9a, roughness: 0.4 }));
function addSutures() {
  SURG.sutures = []; for (let z = -SURG.b * 0.85; z <= SURG.b * 0.85; z += 42) { const half = ellR(SURG.a, SURG.b, Math.atan2(z, 0.0001)) * Math.sqrt(Math.max(0, 1 - (z / SURG.b) ** 2)) * 0 + SURG.a * Math.sqrt(Math.max(0, 1 - (z / SURG.b) ** 2));
    const cu = new THREE.CatmullRomCurve3([V3(-half - 8, -6, z), V3(-half - 6, 2, z), V3(0, 5, z), V3(half + 6, 2, z), V3(half + 8, -6, z)]);
    const g = new THREE.Group(), m = new THREE.Mesh(new THREE.TubeGeometry(cu, 30, 0.75, 8), SUTM); m.userData.kind = "suture"; g.add(m); WORLD.add(g); SURG.sutures.push(g); }
}
// ---------- fitting your room out as the base's module (ported from burgess.js's mrBuild) ----------
// The headset's Space Setup gives the room's planes. Your real windows become openings onto the skin, framed in steel like portholes; the light
// lock is stood against a wall, chosen to face your largest window, clear of your furniture, your windows and your real door; if no wall is free it
// stands on open floor as near a wall as fits. Everything beyond is the base, placed so the lock's outer door opens into its hall.
const MRFIT = new THREE.Group(); scene.add(MRFIT);
const WINPORTAL = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
const FRAMEM2 = new THREE.MeshStandardMaterial({ color: 0x8a9298, metalness: 0.7, roughness: 0.4 });
const alongR = t => Math.atan2(-t.z, t.x);
// a plane as the base needs it: where it is, which way it faces (toward the middle of the room), its width and height
function mrPlane(p, ctr) {
  const mm = p.matrix, pos = V3(0, 0, 0).applyMatrix4(mm), xa = V3(1, 0, 0).transformDirection(mm), za = V3(0, 0, 1).transformDirection(mm);
  const useX = Math.abs(xa.y) < Math.abs(za.y), t = (useX ? xa : za).clone().setY(0).normalize();
  const hv = p.polygon.map(q => useX ? q.x : q.z), vv = p.polygon.map(q => useX ? q.z : q.x);
  const W = Math.max(...hv) - Math.min(...hv), H = Math.max(...vv) - Math.min(...vv);
  let n = V3(0, 1, 0).transformDirection(mm).setY(0).normalize(); if (ctr && n.dot(ctr.clone().sub(pos).setY(0)) < 0) n.negate();
  const poly = p.polygon.map(q => [useX ? q.x : q.z, useX ? q.z : q.x]);
  return { pos, n, t, W, H, poly };
}
const inPoly = (q, pts) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a.z > q.z) !== (b.z > q.z) && q.x < (b.x - a.x) * (q.z - a.z) / (b.z - a.z) + a.x) c = !c; } return c; };
// everything the headset knows about your room, kept whole (labels, polygons, poses)
function collectPlanes(frame, ref) {
  const P = []; if (!frame.detectedPlanes) return P;
  frame.detectedPlanes.forEach(pl => { const pose = frame.getPose(pl.planeSpace, ref); if (!pose) return;
    P.push({ label: pl.semanticLabel || "", polygon: pl.polygon, matrix: new THREE.Matrix4().fromArray(pose.transform.matrix) }); });
  return P;
}
// fit the room out and stand the lock; returns true if it had enough to work with
function mrFit(P) {
  for (const c of [...MRFIT.children]) { MRFIT.remove(c); c.traverse(o => o.geometry?.dispose()); }
  // Space Setup reports every room in the house. Only the one you are standing in is yours: find the floor you are on, and from then on
  // ignore every wall, window, door and piece of furniture that is not in it. Without this the lock could be stood against a wall of the
  // next room, which from where you stand is on the far side of your own wall and cannot be walked into.
  const head = camera.getWorldPosition(V3()), hx = head.x, hz = head.z;
  const floorPolys = P.filter(p => /floor/i.test(p.label)).map(p => p.polygon.map(q => V3(q.x, 0, q.z).applyMatrix4(p.matrix).setY(0)));
  const MYFLOOR = floorPolys.find(pts => inPoly(V3(hx, 0, hz), pts)) || null;
  // how far a point lies outside a polygon (0 if inside): used to keep only the planes that belong to your floor
  const outBy = (q, pts) => { if (inPoly(q, pts)) return 0; let best = 1e9;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[j], b = pts[i], ab = b.clone().sub(a), L = ab.lengthSq() || 1;
      const t = clampN(q.clone().sub(a).dot(ab) / L, 0, 1); best = Math.min(best, q.distanceTo(a.clone().addScaledVector(ab, t))); } return best; };
  const mine = p => { if (!MYFLOOR) return true; const c = V3(0, 0, 0).applyMatrix4(p.matrix).setY(0); return outBy(c, MYFLOOR) < 0.6; };
  const wallsA = P.filter(p => /wall/i.test(p.label) && !/art/i.test(p.label) && mine(p)), ctr = V3();
  let walls = [];
  if (wallsA.length) { wallsA.forEach(p => ctr.add(V3(0, 0, 0).applyMatrix4(p.matrix))); ctr.multiplyScalar(1 / wallsA.length); walls = wallsA.map(p => mrPlane(p, ctr)); }
  else if (MYFLOOR) { MYFLOOR.forEach(q => ctr.add(q)); ctr.multiplyScalar(1 / MYFLOOR.length); }
  const wins = P.filter(p => /window/i.test(p.label) && mine(p)).map(p => mrPlane(p, ctr));
  const furn = P.filter(p => /table|desk|couch|sofa|bed|storage|cabinet|shelf|screen|lamp|plant/i.test(p.label) && mine(p)).map(p => p.polygon.map(q => V3(q.x, 0, q.z).applyMatrix4(p.matrix).setY(0)));
  const door = P.find(p => /door/i.test(p.label) && mine(p)), dp = door ? mrPlane(door, ctr).pos.clone().setY(0) : null;
  // and wherever it ends up, it must stand on your floor: a lock you cannot walk into is no use
  const onMyFloor = C => !MYFLOOR || inPoly(C.clone().setY(0), MYFLOOR);
  const hitsFurn = (C, t, n, hw, hd) => furn.some(pts => { for (let a = -1; a <= 1; a += 0.25) for (let b = -1; b <= 1; b += 0.25) if (inPoly(C.clone().addScaledVector(t, a * hw).addScaledVector(n, b * hd), pts)) return true;
    return pts.some(q => { const d = q.clone().sub(C); return Math.abs(d.dot(t)) < hw && Math.abs(d.dot(n)) < hd; }); });
  // your real windows become openings onto the skin, framed in steel
  for (const w of wins) { const rt = alongR(w.t), c = w.pos.clone().addScaledVector(w.n, 0.01);
    // the opening is the window's own outline from the room setup, so it sits exactly on your real window
    const sh = new THREE.Shape(w.poly.map(p => new THREE.Vector2(p[0], p[1])));
    const pane = new THREE.Mesh(new THREE.ShapeGeometry(sh), WINPORTAL); pane.position.copy(w.pos).addScaledVector(w.n, 0.01); pane.rotation.y = rt; pane.renderOrder = -50; MRFIT.add(pane);
    // a steel rim round the opening, following its edge, with bolts
    for (let k = 0; k < w.poly.length; k++) { const A = w.poly[k], B2 = w.poly[(k + 1) % w.poly.length];
      const mx = (A[0] + B2[0]) / 2, my = (A[1] + B2[1]) / 2, len = Math.hypot(B2[0] - A[0], B2[1] - A[1]), ang = Math.atan2(B2[1] - A[1], B2[0] - A[0]);
      const m = new THREE.Mesh(new THREE.BoxGeometry(len + 0.1, 0.09, 0.07), FRAMEM2);
      m.position.copy(w.pos).addScaledVector(w.t, mx).addScaledVector(w.n, 0.035); m.position.y += my;
      m.rotation.set(0, rt, ang); MRFIT.add(m);
      for (let q2 = 0; q2 < Math.max(2, Math.round(len / 0.25)); q2++) { const f = (q2 + 0.5) / Math.max(2, Math.round(len / 0.25));
        const bx = A[0] + (B2[0] - A[0]) * f, by = A[1] + (B2[1] - A[1]) * f;
        const bo = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.03, 6).rotateX(Math.PI / 2), FRAMEM2);
        bo.position.copy(w.pos).addScaledVector(w.t, bx).addScaledVector(w.n, 0.055); bo.position.y += by; bo.rotation.y = rt; MRFIT.add(bo); } } }
  MRFIT.userData.wins = wins.length;
  // the lock: on the wall facing your largest window, clear of furniture, windows and your door
  const big = wins.slice().sort((a, b) => b.W * b.H - a.W * a.H)[0], BW = 2 * LOCK.RO + 0.1, BD = 2 * LOCK.RO + 0.1;
  const order = walls.slice().sort((a, b) => (big ? a.n.dot(big.n) - b.n.dot(big.n) : 0) * 10 + (b.W - a.W));
  let B = null;
  for (const w of order) { if (w.W < BW + 0.2) continue;
    for (let k = 0; k <= 20 && !B; k++) { const u = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.2; if (Math.abs(u) > w.W / 2 - BW / 2 - 0.1) continue;
      const C = w.pos.clone().setY(0).addScaledVector(w.t, u).addScaledVector(w.n, BD / 2 + 0.01);
      if (!onMyFloor(C)) continue;
      if (hitsFurn(C, w.t, w.n, BW / 2 + 0.25, BD / 2 + 0.4)) continue;
      if (dp && dp.distanceTo(C) < 1.4) continue;
      if (wins.some(q => { for (let a = -0.5; a <= 0.5; a += 0.1) for (const d of [0.2, 0.6]) { const r = q.pos.clone().setY(0).addScaledVector(q.t, a * q.W).addScaledVector(q.n, d).sub(C);
        if (Math.abs(r.dot(w.t)) < BW / 2 + 0.1 && Math.abs(r.dot(w.n)) < BD / 2 + 0.1) return true; } return false; })) continue;
      B = { C, n: w.n.clone(), t: w.t.clone() }; } if (B) break; }
  // no wall free: stand it on open floor, as near a wall as fits, its outer door facing that wall
  if (!B && walls.length) { let best = 1e9; const c0 = ctr.clone().setY(0);
    for (let gx = -4; gx <= 4; gx += 0.2) for (let gz = -4; gz <= 4; gz += 0.2) { const C = c0.clone().add(V3(gx, 0, gz));
      let near = null, nd = 1e9; for (const w of walls) { const d = C.clone().sub(w.pos.clone().setY(0)).dot(w.n); if (d < nd) { nd = d; near = w; } }
      if (!near || nd < BD / 2 + 0.1 || nd > best || !onMyFloor(C)) continue;
      if (hitsFurn(C, near.t, near.n, BW / 2 + 0.25, BD / 2 + 0.25) || (dp && dp.distanceTo(C) < 1.4)) continue;
      best = nd; B = { C, n: near.n.clone(), t: near.t.clone() }; } }
  // if it is standing free, slide it back toward its wall as far as your furniture and door allow, so it stands flush
  if (B) { for (let sl = 0.05; sl < 1.6; sl += 0.05) { const C2 = B.C.clone().addScaledVector(B.n, -sl);
      let near = 1e9; for (const w of walls) near = Math.min(near, C2.clone().sub(w.pos.clone().setY(0)).dot(w.n));
      if (near < BD / 2 + 0.02) break;
      if (!onMyFloor(C2) || hitsFurn(C2, B.t, B.n, BW / 2 + 0.25, BD / 2 + 0.25) || (dp && dp.distanceTo(C2) < 1.3)) break; B.C = C2; } }
  if (!B) return false;
  // how much of your floor is left between the lock's shell and your wall: the collar closes it, so the lock reads as a door through the wall
  { let nd = 1e9; for (const w of walls) nd = Math.min(nd, B.C.clone().sub(w.pos.clone().setY(0)).dot(w.n)); LOCK.gap = clampN(nd - LOCK.RO, 0, 0.8); }
  // ---- the module from outside: your room's own walls, given a ribbed steel skin with your windows cut out of it as portholes, and a roof.
  // Shown only once you are out in the base; without it you stepped out and your room was not there, only its window frames hanging in the air. ----
  { const MOD = new THREE.Group(); MOD.name = "usermodule"; MRFIT.add(MOD); MRFIT.userData.mod = MOD;
    const SKIN = new THREE.MeshStandardMaterial({ color: 0xaeb5bc, metalness: 0.45, roughness: 0.55, side: THREE.DoubleSide });
    const RIBM = new THREE.MeshStandardMaterial({ color: 0xc2c8ce, metalness: 0.5, roughness: 0.5 });
    const H = Math.max(2.2, ROOM.H || 2.6);
    for (const w of walls) {
      const hv = w.poly.map(p => p[0]), lo = Math.min(...hv), hi = Math.max(...hv);
      const sh = new THREE.Shape([new THREE.Vector2(lo, 0), new THREE.Vector2(hi, 0), new THREE.Vector2(hi, H), new THREE.Vector2(lo, H)]);
      // the lock's opening is a doorway in the skin: without it the module walls you in and you have to walk through steel
      if (B && Math.abs(B.n.dot(w.n)) > 0.7 && Math.abs(B.C.clone().sub(w.pos).dot(w.n)) < LOCK.RO + 0.8) {
        const u0 = B.C.clone().sub(w.pos).dot(w.t), hw2 = LOCK.DW / 2 + 0.22;
        sh.holes.push(new THREE.Path([new THREE.Vector2(u0 - hw2, 0), new THREE.Vector2(u0 + hw2, 0), new THREE.Vector2(u0 + hw2, LOCK.DH + 0.2), new THREE.Vector2(u0 - hw2, LOCK.DH + 0.2)])); }
      // any window on this wall becomes a hole in the skin, so from outside it is a porthole you can see your room through
      for (const q of wins) { if (Math.abs(q.n.dot(w.n)) < 0.85) continue; if (Math.abs(q.pos.clone().sub(w.pos).dot(w.n)) > 0.35) continue;
        const u0 = q.pos.clone().sub(w.pos).dot(w.t), vv = q.poly.map(p => p[1]), uu = q.poly.map(p => p[0]);
        const a = u0 + Math.min(...uu), b = u0 + Math.max(...uu), c = q.pos.y + Math.min(...vv), d = q.pos.y + Math.max(...vv);
        sh.holes.push(new THREE.Path([new THREE.Vector2(a, c), new THREE.Vector2(b, c), new THREE.Vector2(b, d), new THREE.Vector2(a, d)])); }
      const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), SKIN);
      m.position.copy(w.pos).setY(0).addScaledVector(w.n, -0.07); m.rotation.y = alongR(w.t); MOD.add(m);
      // the ribs stop either side of the doorway: built straight across it, they were bars you had to walk through
      const door = B && Math.abs(B.n.dot(w.n)) > 0.7 && Math.abs(B.C.clone().sub(w.pos).dot(w.n)) < LOCK.RO + 0.8 ? B.C.clone().sub(w.pos).dot(w.t) : null;
      for (let u = lo + 0.22; u < hi; u += 0.44) { if (door !== null && Math.abs(u - door) < LOCK.DW / 2 + 0.3) continue;
        const r = new THREE.Mesh(new THREE.BoxGeometry(0.08, H - 0.06, 0.06), RIBM);
        r.position.copy(w.pos).setY(H / 2).addScaledVector(w.t, u).addScaledVector(w.n, -0.1); r.rotation.y = alongR(w.t); MOD.add(r); } }
    // the roof, and a rail and a lamp on it, so from the walkway the module reads as a module
    if (walls.length) { const pts = walls.map(w => w.pos.clone().setY(0)); const c0 = pts.reduce((a, b) => a.add(b), V3()).multiplyScalar(1 / pts.length);
      let rx = 0, rz = 0; for (const w of walls) { rx = Math.max(rx, Math.abs(w.pos.x - c0.x) + w.W / 2); rz = Math.max(rz, Math.abs(w.pos.z - c0.z) + w.W / 2); }
      const roof = new THREE.Mesh(new THREE.BoxGeometry(rx * 2 + 0.3, 0.12, rz * 2 + 0.3), SKIN); roof.position.set(c0.x, H + 0.06, c0.z); MOD.add(roof);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff5a40 })); lamp.position.set(c0.x, H + 0.3, c0.z); MOD.add(lamp);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 8), FRAMEM2); mast.position.set(c0.x, H + 0.15, c0.z); MOD.add(mast); }
    MOD.visible = false; }
  buildLock(B.C, B.n.clone().negate(), B.t);   // its outer door faces the wall; local +x (into the room) is B.n
  placeWorldFromLock(B.C, B.n);
  return true;
}
// put the whole base beyond the lock: the hall just outside its outer door, then the walkway and the shaft
function placeWorldFromLock(C, inward) {
  // the base lies below the hatch in x (hall 7.8-12, walkway, then the shaft at 2.9), so local -x must point out of the lock's base-side opening:
  // local +x is therefore the room side. Getting this backwards put the hall and the shaft behind you as you stepped out.
  const ang = Math.atan2(inward.x, inward.z);
  WORLD.rotation.set(0, ang - Math.PI / 2, 0); WORLD.updateMatrixWorld(true);
  const local = V3(BASE.hatchX, 0, 0).applyEuler(WORLD.rotation);
  // the hall meets the lock's outer face, not its middle, or it runs through the lock
  const face = C.clone().addScaledVector(inward, -(LOCK.RO + (LOCK.back || 0.03)));   // the hall meets the lock's base-side opening, the one beyond your wall
  WORLD.position.set(face.x - local.x, -BASE.deckY, face.z - local.z); WORLD.updateMatrixWorld(true);   // so the hall's deck is level with your own floor, not a step up from the lock
  BASE.placed = true;
}
// ---------- the clock, what is happening, the station's controls, the labels ----------
// Time is counted in days; each second here runs 2^k days (from about a minute a second up to four months a second). It starts at about three days
// a second: a melanoma's first year in two minutes.
const CLOCK = { k: 1.5, on: true, K0: -10, K1: 7 };
const daysPerSec = () => Math.pow(2, CLOCK.k);
const speedWords = () => { const d = daysPerSec(); return d >= 1 ? `each second: ${d < 10 ? d.toFixed(1) : Math.round(d)} days` : d * 24 >= 1 ? `each second: ${(d * 24).toFixed(1)} hours` : `each second: ${(d * 1440).toFixed(1)} minutes`; };
const levelWords = () => { let best = CAB.stops[0]; for (const S of CAB.stops) if (Math.abs(S[1] - CAB.y) < Math.abs(best[1] - CAB.y)) best = S;
  const eye = Math.max(0, -(CAB.y + 1.6)) / 10;
  return Math.abs(best[1] - CAB.y) < 0.08 ? `the elevator at ${best[0]} (eye level ${eye.toFixed(2)} mm down)` : `the elevator: eye level ${eye.toFixed(2)} mm down, going ${CAB.goal < CAB.y ? "down" : "up"}`; };
const HTMLP = document.createElement("div"); HTMLP.style.cssText = "position:fixed;left:14px;top:12px;width:420px;z-index:2;background:rgba(12,10,14,.82);border:1px solid rgba(255,190,150,.3);color:#f4ece6;font:13px/1.45 -apple-system,Helvetica,sans-serif;padding:10px 14px;border-radius:10px;display:none"; document.body.appendChild(HTMLP);
const CARD = document.createElement("div"); CARD.style.cssText = "position:fixed;right:14px;top:12px;width:320px;z-index:2;background:rgba(12,10,14,.86);border:1px solid rgba(255,190,150,.45);color:#f4ece6;font:13px/1.5 -apple-system,Helvetica,sans-serif;padding:12px 14px;border-radius:10px;display:none"; document.body.appendChild(CARD);
const BAR = document.createElement("div"); BAR.style.cssText = "position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:3;display:none;gap:6px;flex-wrap:wrap;justify-content:center;max-width:96vw"; document.body.appendChild(BAR);
function setSpeed(k) { CLOCK.k = clampN(k, CLOCK.K0, CLOCK.K1); }
function liftTo(dir) { let i = 0; CAB.stops.forEach((S, k) => { if (Math.abs(S[1] - CAB.goal) < Math.abs(CAB.stops[i][1] - CAB.goal)) i = k; });
  if (SURG.phase && SURG.phase !== "healed" && dir > 0) { say("Not during the operation: the elevator stays at the surface.", 4); return; }
  CAB.goal = CAB.stops[clampN(i + dir, 0, CAB.stops.length - 1)][1]; }
const ACTIONS = [
  ["send the elevator to the melanoma", () => goToMelanoma()], ["step into the elevator", () => goToCab()], ["the elevator down", () => liftTo(1)], ["the elevator up", () => liftTo(-1)],
  ["slower", () => setSpeed(CLOCK.k - 1)], ["faster", () => setSpeed(CLOCK.k + 1)], ["pause", () => { CLOCK.on = !CLOCK.on; }],
  ["immunotherapy", () => { if (!TUM.immuno && !TUM.gone) startImmuno(); }], ["surgery", () => startSurgery()],
  ["start again from one cell", () => restartAll()], ["labels", () => { VIEW.labels = !VIEW.labels; }], ["Fit to my room", () => { MRS.fitted = false; MRS.tryNow = true; }]];
// by name, not by position: adding a button at the front shifted every index and put the surgery label on the immunotherapy button
const btnLabel = i => { const n = ACTIONS[i][0]; return n === "pause" ? (CLOCK.on ? "pause" : "run") : n === "immunotherapy" ? (TUM.immuno ? "immunotherapy: on" : "start immunotherapy") : n === "surgery" ? (SURG.phase ? `surgery: ${SURG.phase === "healed" ? "done" : SURG.phase}` : "surgery: cut it out") : n; };
for (let i = 0; i < ACTIONS.length - 1; i++) { const b = document.createElement("button"); b.style.cssText = "padding:8px 11px;font:600 12.5px -apple-system,sans-serif;border:1px solid rgba(255,190,150,.5);border-radius:8px;background:rgba(30,18,20,.9);color:#f4ece6;cursor:pointer"; b.onclick = e => { e.stopPropagation(); ACTIONS[i][1](); uiT = 0; }; b.dataset.i = i; BAR.appendChild(b); }
let SEL = null, uiT = 0;
const lastEvent = () => TUM.events.length ? TUM.events[TUM.events.length - 1][1] : "";
function readoutLines() { return [`<b style="font-size:15px">A melanoma on the upper back, from one cell</b> · ×10,000: 1 µm is 1 cm`, `<b style="color:#ffd8b8">${levelWords()}</b> · ${speedWords()}${CLOCK.on ? "" : " · PAUSED"}`, stageWords(), `<span style="color:#ffe9a0">${lastEvent()}</span>`,
  `<span style="color:#c9b8b0">The tissue round the station is shown cleared, as in a lab, so you can see into it: ordinary skin cells faint, melanocytes and melanoma cells in colour (really it is packed solid). Upper back: the commonest place for melanoma in men, and hard to see for yourself.</span>`, `room: ${ROOM.src}`, MRS.on && MRS.diag ? MRS.diag : ""].filter(Boolean); }
const PANEL = (() => { const c = document.createElement("canvas"); c.width = 1024; c.height = 1400; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.684), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false })); m.visible = false; scene.add(m); return { c, t, m, g: c.getContext("2d"), btns: [] }; })();
function drawBoard() { const g = PANEL.g; g.clearRect(0, 0, 1024, 1400); g.fillStyle = "rgba(14,10,12,0.92)"; g.beginPath(); g.roundRect(0, 0, 1024, 1400, 30); g.fill(); g.strokeStyle = "rgba(255,190,150,0.5)"; g.lineWidth = 3; g.stroke();
  g.fillStyle = "#f4ece6"; g.font = "29px -apple-system, Helvetica"; let y = 52; for (const line of readoutLines().map(s => s.replace(/<[^>]+>/g, ""))) { y = wrapText(g, line, 34, y, 956, 36) + 8; if (y > 1020) break; }
  PANEL.btns = []; ACTIONS.forEach(([t], i) => { const x = 24 + (i % 2) * 492, yy = 1040 + Math.floor(i / 2) * 58; PANEL.btns.push({ x, y: yy, w: 480, h: 52, i }); g.fillStyle = "rgba(60,30,34,0.95)"; g.beginPath(); g.roundRect(x, yy, 480, 52, 12); g.fill(); g.fillStyle = "#f4ece6"; g.font = "600 28px -apple-system"; g.textAlign = "center"; g.fillText(btnLabel(i), x + 240, yy + 36); g.textAlign = "left"; });
  PANEL.t.needsUpdate = true; }
const KINDINFO = {
  melanoma: { name: "Melanoma cell", what: "a melanocyte gone wrong: descended from the one cell whose BRAF gene was damaged on day 0. Bigger than a normal melanocyte, its nucleus large and irregular, its pigment uneven (some make a lot of melanin, some little). 15-25 µm: 15-25 cm here" },
  melanocyte: { name: "Melanocyte", what: "a pigment cell: about one in ten cells of the epidermis's basal layer. It makes melanin in little packets (melanosomes) and hands them up its branches to the skin cells above, which is what tans skin and colours moles. Every melanoma starts as one of these" },
  keratinocyte: { name: "Keratinocyte", what: "the ordinary skin cell, shown faint (cleared). Made in the basal layer, it rises over about a month, flattening and filling with keratin, and dies to become the dead plates of the surface" },
  basement: { name: "Basement membrane", what: "a thin sheet of collagen IV and laminin between the epidermis and the dermis. While a melanoma stays above it (in situ) it has no way to spread; breaking through it is the step that makes it invasive" },
  collagen: { name: "Collagen", what: "the dermis's fibres, giving skin its strength: fine near the top, bundles 2-15 µm thick (2-15 cm here) lower down" },
  capillary: { name: "Capillary loop", what: "a blood vessel 5-10 µm across (5-10 cm) rising into each ridge of the dermis to feed the epidermis above, which has no vessels of its own" },
  rbc: { name: "Red blood cell", what: "7.5 µm across (7.5 cm), squeezing through a capillary" },
  lymph: { name: "Lymph vessel", what: "a thin-walled vessel 70 µm across (70 cm) that drains fluid from the skin to the lymph nodes. Melanoma cells that get into one are carried to the nearest node: the first step of metastasis, which is why surgeons check that node (a sentinel lymph node biopsy)" },
  tcell: { name: "T cell (killer)", what: "a white blood cell 7-10 µm across (7-10 cm here) that recognises melanoma cells by the odd protein fragments they display, and kills them. Immunotherapy takes the brake off them" },
  scalpel: { name: "Scalpel blade (No. 15)", what: "steel 0.38 mm thick (3.8 m here), its curved cutting belly about 7 mm tall (70 m). Its edge is under a micrometre across: about a centimetre here, still sharp at this scale" },
  surface: { name: "The skin's surface", what: "the stratum corneum: flat dead skin cells (corneocytes) 30-40 µm across, 30-40 cm here, overlapping like shingles, crossed by the furrows of the skin's surface lines. The dark patch is the melanoma's pigment, seen through it: ragged at its edge, uneven in colour (the A, B and C of the ABCDE warning signs)" },
  hair: { name: "Fine (vellus) hair", what: "the back's fine hairs: 30-40 µm thick (30-40 cm here), a couple of centimetres long (a couple of hundred metres)" },
  suture: { name: "Stitch", what: "nylon 0.15 mm thick (a rope 1.5 m thick here), holding the wound's edges together while it heals" },
};
function drawUI(dt) { if ((uiT -= dt) > 0) return; uiT = 0.3;
  if (!renderer.xr.isPresenting) { HTMLP.innerHTML = readoutLines().join("<br>"); HTMLP.appendChild(DRONE.cv); [...BAR.children].forEach(b => b.textContent = btnLabel(+b.dataset.i)); if (SEL) { CARD.innerHTML = `<b style="color:#ffd8b8;font:600 17px Georgia,serif">${SEL.name}</b><br>${SEL.what}`; CARD.style.display = "block"; } }
  if (PANEL.m.visible) drawBoard(); }
// labels: the nearest of each thing in front of you
function updateLabels() { if (!VIEW.labels) { LBL.hide(); return; } const cam = camera.getWorldPosition(V3()), fwd = V3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())), items = [], W = WORLD.position;
  const seen = p => { const d = p.clone().sub(cam), L = d.length(); return L > 0.3 && L < 9 && d.dot(fwd) / L > 0.6; };
  const add = (text, p, off) => { if (items.length < 5 && seen(p)) items.push({ text, at: p, pos: p.clone().add(off || V3(0.3, 0.3, 0)) }); };
  if (CAB.y < -0.5) {
    let best = null, bd = 9; for (const C of TUM.cells) { if (C.dead) continue; const p = V3(C.x + W.x, C.y + W.y, C.z + W.z), d = p.distanceTo(cam); if (d < bd && seen(p)) { bd = d; best = p; } } if (best) add("Melanoma cell: a descendant of the one on day 0", best);
    if (TIS.mel) { let bm = null, dm = 9; for (const [x, y, z] of TIS.mel) { const p = V3(x + W.x, y + W.y, z + W.z), d = p.distanceTo(cam); if (d < dm && seen(p)) { dm = d; bm = p; } } if (bm) add("Melanocyte: a normal pigment cell", bm, V3(-0.3, 0.3, 0)); }
    if (TIS.lymph) { const lp = TIS.lymph.getPointAt(0.5).clone().add(W); add("Lymph vessel: the way to the lymph node", lp, V3(0.4, 0.6, 0)); }
    let tb = null, td = 9; for (const T of TUM.tcells) { const p = V3(T.x + W.x, T.y + W.y, T.z + W.z), d = p.distanceTo(cam); if (d < td && seen(p)) { td = d; tb = p; } } if (tb) add("T cell: a killer white blood cell", tb, V3(-0.3, -0.25, 0));
    const bx = BORE.x - BORE.r - 0.4; const bmP = V3(bx, ybm(bx, BORE.z), BORE.z).add(W); add("Basement membrane: melanoma is invasive once it is through this", bmP, V3(0.4, -0.3, 0));
  } else {
    const mole = V3(0, 0.1, 0).add(W); if (mole.distanceTo(cam) < 400) items.push({ text: TUM.gone ? "Where the melanoma was" : "The melanoma (the mole)", at: mole, pos: mole.clone().add(V3(0, 2.5, 0)) });
    if (SURG.blade.visible) { const p = SURG.blade.position.clone().add(W).add(V3(0, 20, 0)); items.push({ text: "Scalpel blade: 0.38 mm of steel, 3.8 m here", at: p, pos: p.clone().add(V3(0, 15, 0)) }); }
  }
  LBL.show(items); }
function pickRay(o, d) { const rc = new THREE.Raycaster(o, d); rc.camera = camera; const hits = rc.intersectObjects(WORLD.children, true).filter(h => h.object.userData.kind && h.object.visible); const h = hits[0]; SEL = h ? KINDINFO[h.object.userData.kind] || null : null; uiT = 0; if (!SEL) CARD.style.display = "none"; }
function restartAll() { if (SURG.phase) { for (const S of SURG.sutures) WORLD.remove(S); if (SURG.pit) WORLD.remove(SURG.pit); if (SURG.slab) WORLD.remove(SURG.slab); SURG.blade.visible = false; SURG.phase = ""; }
  LES.u.uCut.value = 0; LES.u.uScar.value = 0; LES.u.uHole.value = 0; startTumor(); }
// ---------- the drone: a camera hovering over the melanoma, looking straight down, so you can watch it become a mole you could see ----------
// (from inside the station, once the melanoma has spread under it, all you see out of the windows is brown skin). It rises as the mole grows; its
// picture shows on a screen above the board in the headset and in the panel on a screen, with a scale bar in millimetres.
const DRONE = { cam: new THREE.PerspectiveCamera(40, 1, 1, 5000), rt: new THREE.WebGLRenderTarget(512, 512, { stencilBuffer: true, depthBuffer: true }), n: 0, h: 40 };
DRONE.rt.texture.colorSpace = THREE.SRGBColorSpace;
DRONE.plane = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), new THREE.MeshBasicMaterial({ map: DRONE.rt.texture, toneMapped: false })); DRONE.plane.visible = false; scene.add(DRONE.plane);
DRONE.cv = document.createElement("canvas"); DRONE.cv.width = DRONE.cv.height = 512; DRONE.cv.style.cssText = "display:block;width:240px;height:240px;margin:6px 0;border:1px solid #533;border-radius:4px";
DRONE.cap = (() => { const c = document.createElement("canvas"); c.width = 512; c.height = 64; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.0425), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false })); m.visible = false; scene.add(m); return { c, t, m }; })();
const _px = new Uint8Array(512 * 512 * 4);
function droneStep() {
  if (++DRONE.n % 8 !== 1) return;
  // high enough to see the whole mole with skin round it
  const want = SURG.phase && SURG.phase !== "healed" ? SURG.b * 1.5 : SURG.phase === "healed" ? SURG.b * 1.1 : TUM.Rfar * 3.2 + 12;
  DRONE.h = Math.max(25, want); const o = WORLD.position;
  DRONE.cam.position.set(o.x, o.y + DRONE.h, o.z + 0.001); DRONE.cam.up.set(0, 0, -1); DRONE.cam.lookAt(o.x, o.y, o.z); DRONE.cam.far = DRONE.h * 3; DRONE.cam.updateProjectionMatrix();
  // the world as from outside: everything on, the stencil open everywhere (cleared to 1), nothing of the station's inside
  const keepW = WORLD.visible, keepT = TIS.g.visible, keepS = SKY.visible, keepH = HUT.visible, keepC = CAB.g.visible, keepB2 = BASE.g.visible, xr = renderer.xr.enabled, keepRT = renderer.getRenderTarget();
  WORLD.visible = true; TIS.g.visible = false; SKY.visible = false; HUT.visible = false; CAB.g.visible = false; BASE.g.visible = false; renderer.xr.enabled = false; const keepL = LBL.G.visible; LBL.G.visible = false;
  // the drone must not photograph its own screen (the board shows the picture it is taking)
  const keepP = PANEL.m.visible, keepD = DRONE.plane.visible, keepCap = DRONE.cap.m.visible; PANEL.m.visible = DRONE.plane.visible = DRONE.cap.m.visible = false;
  const gl = renderer.getContext(); renderer.setRenderTarget(DRONE.rt); renderer.setClearColor(0x1a1416, 1); gl.clearStencil(1); renderer.clear(true, true, true); gl.clearStencil(0);
  const ac = renderer.autoClear; renderer.autoClear = false; renderer.render(scene, DRONE.cam); renderer.autoClear = ac;
  if (!renderer.xr.isPresenting && HTMLP.style.display !== "none") { renderer.readRenderTargetPixels(DRONE.rt, 0, 0, 512, 512, _px); const g = DRONE.cv.getContext("2d"), im = g.createImageData(512, 512);
    for (let y = 0; y < 512; y++) im.data.set(_px.subarray((511 - y) * 2048, (512 - y) * 2048), y * 2048); g.putImageData(im, 0, 0); droneScale(g); }
  renderer.setRenderTarget(keepRT); renderer.xr.enabled = xr; LBL.G.visible = keepL; HUT.visible = keepH; CAB.g.visible = keepC; BASE.g.visible = keepB2; PANEL.m.visible = keepP; DRONE.plane.visible = keepD; DRONE.cap.m.visible = keepCap; WORLD.visible = keepW; TIS.g.visible = keepT; SKY.visible = keepS; renderer.setClearColor(0x000000, 0);
  // the caption under the headset's screen
  const g = DRONE.cap.c.getContext("2d"); g.clearRect(0, 0, 512, 64); g.fillStyle = "rgba(14,10,12,.9)"; g.fillRect(0, 0, 512, 64); droneScale(g, 64); DRONE.cap.t.needsUpdate = true;
}
// a scale bar: as many millimetres as fit in a third of the picture
function droneScale(g, H = 512) {
  const mPerPx = 2 * DRONE.h * Math.tan(20 * Math.PI / 180) / 512, mmOpts = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20], mm = mmOpts.find(v => v * 10 / mPerPx > 120) || 20, w = mm * 10 / mPerPx;
  g.fillStyle = "#fff"; g.fillRect(20, H - 22, w, 6); g.font = "600 20px -apple-system"; g.fillText(`${mm} mm`, 24, H - 30); g.fillStyle = "#ffd8b8"; g.fillText(`drone, ${(DRONE.h / 10).toFixed(1)} mm above the skin`, Math.max(140, w + 40), H - 18);
}
// ---------- the wrist menu: a panel on your left controller, as in ear.js. Turn your left wrist toward you to read it; point the right
// controller at a button (its beam turns yellow) and pull the trigger. Growth speed is at the top, since that is what you reach for most. ----------
const WRIST = (() => { const c = document.createElement("canvas"); c.width = 768; c.height = 620; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2 * 620 / 768), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthTest: false, fog: false }));
  m.renderOrder = 70; m.visible = false; return { c, t, m, btn: [], hover: null, drawT: 0 }; })();
function wristItems() {
  const it = [["slower", "◀ slower"], ["faster", "faster ▶"], ["pause", CLOCK.on ? "pause" : "run"], ["restart", "start again from one cell"],
    ["melanoma", "send the elevator to the melanoma"], ["labels", VIEW.labels ? "labels: on" : "labels: off"],
    ["immuno", TUM.immuno ? "immunotherapy: on" : "start immunotherapy"], ["surgery", SURG.phase ? `surgery: ${SURG.phase === "healed" ? "done" : SURG.phase}` : "surgery: cut it out"]];
  if (MRS.on) it.push(["fit", "fit to my room again"]);
  return it; }
function wristDraw() { const g = WRIST.c.getContext("2d"), W = 768, H = 620; g.clearRect(0, 0, W, H);
  g.fillStyle = "rgba(16,12,14,.94)"; g.beginPath(); g.roundRect(0, 0, W, H, 22); g.fill(); g.strokeStyle = "rgba(255,190,150,.55)"; g.lineWidth = 3; g.stroke();
  // the clock: how fast the melanoma is growing, and what day it is
  g.fillStyle = "#ffd8b8"; g.font = "600 34px -apple-system, Helvetica, sans-serif"; g.fillText(`Day ${Math.floor(TUM.t).toLocaleString("en-US")}${CLOCK.on ? "" : "  ·  paused"}`, 24, 50);
  g.fillStyle = "#e8ddd6"; g.font = "28px -apple-system, Helvetica, sans-serif"; g.fillText(speedWords(), 24, 90);
  WRIST.btn = []; const it = wristItems();
  it.forEach(([id, label], i) => { const col = i % 2, row = Math.floor(i / 2), x = 14 + col * 374, y = 110 + row * 100, w = 362, h = 88;
    WRIST.btn.push({ id, x, y, w, h });
    g.fillStyle = WRIST.hover === id ? "#7a4a3a" : id === "slower" || id === "faster" ? "#4a2e2a" : "#30282a"; g.beginPath(); g.roundRect(x, y, w, h, 14); g.fill();
    g.fillStyle = "#f4ece6"; g.font = `600 ${label.length > 22 ? 24 : 30}px -apple-system, Helvetica, sans-serif`; g.textAlign = "center"; g.fillText(label, x + w / 2, y + h / 2 + 10, w - 20); g.textAlign = "left"; });
  WRIST.t.needsUpdate = true; }
function wristPress(id) {
  if (id === "slower") setSpeed(CLOCK.k - 1); else if (id === "faster") setSpeed(CLOCK.k + 1); else if (id === "pause") CLOCK.on = !CLOCK.on;
  else if (id === "restart") restartAll(); else if (id === "melanoma") goToMelanoma(); else if (id === "labels") VIEW.labels = !VIEW.labels;
  else if (id === "immuno") { if (!TUM.immuno && !TUM.gone) startImmuno(); } else if (id === "surgery") startSurgery();
  else if (id === "fit") { MRS.fitted = false; MRS.tryNow = true; }
  if (id === "slower" || id === "faster") say(`Growth: ${speedWords()}`, 2.5);
  wristDraw(); }
// which button a ray meets, if it meets the panel
function wristHitId(o, d) { if (!WRIST.m.visible || !WRIST.m.parent) return undefined; const h = new THREE.Raycaster(o, d, 0, 2).intersectObject(WRIST.m)[0];
  if (!h || !h.uv) return undefined; const x = h.uv.x * 768, y = (1 - h.uv.y) * 620, B = WRIST.btn.find(B => x >= B.x && x <= B.x + B.w && y >= B.y && y <= B.y + B.h); return B ? B.id : null; }
// the beam from the right controller, yellow when it is on a button
const WBEAM = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 1, 6).translate(0, -0.5, 0).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x80d0ff, transparent: true, opacity: 0.6, depthTest: false }));
WBEAM.renderOrder = 71; WBEAM.visible = false;
function wristStep(dt) { if (!renderer.xr.isPresenting) { WRIST.m.visible = false; WBEAM.visible = false; return; }
  WRIST.m.visible = !!WRIST.m.parent;
  if ((WRIST.drawT -= dt) <= 0) { WRIST.drawT = 0.5; wristDraw(); }
  const c = CTRL.find(c => c.userData.hand === "right"); if (!c) return; if (WBEAM.parent !== c) c.add(WBEAM);
  const o = c.getWorldPosition(V3()), d = V3(0, 0, -1).applyQuaternion(c.getWorldQuaternion(new THREE.Quaternion()));
  const id = wristHitId(o, d); WBEAM.visible = true; WBEAM.scale.z = id !== undefined ? 0.3 : 0.6; WBEAM.material.color.setHex(id ? 0xffe060 : 0x80d0ff);
  if ((id || null) !== WRIST.hover) { WRIST.hover = id || null; wristDraw(); } }
// mount it on the left grip when that controller connects
for (const i of [0, 1]) { const grip = renderer.xr.getControllerGrip(i); rig.add(grip);
  grip.addEventListener("connected", e => { if (e.data.handedness === "left") { WRIST.m.position.set(0, 0.11, 0.1); WRIST.m.rotation.set(-1.0, 0, 0); grip.add(WRIST.m); wristDraw(); } }); }
// ---------- reading your room: walls from the headset's room scan (the burgess.html method), or the edges of your Guardian boundary ----------
function roomFromPlanes(frame, ref, head) { const L = []; let ceil = null; const hx = head ? head.x : 0, hz = head ? head.z : 0;
  frame.detectedPlanes.forEach(P => { const pose = frame.getPose(P.planeSpace, ref); if (!pose) return; L.push({ label: P.semanticLabel || "", polygon: P.polygon, m: new THREE.Matrix4().fromArray(pose.transform.matrix) }); });
  // a room scan can hold several rooms (Space Setup keeps them all, and the headset reports them all at once): only the room you are standing in is
  // used. Its floor is the floor outline round your feet; its walls are the walls along that outline, or, with no such floor, the walls you can see
  // from where you stand (nothing between you and their middles); its ceiling is the one over your head
  const flat = (p, y) => p.polygon.map(q => V3(q.x, 0, q.z).applyMatrix4(p.m)), inside = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i].z > z) !== (P[j].z > z) && x < (P[j].x - P[i].x) * (z - P[i].z) / (P[j].z - P[i].z) + P[i].x) c = !c; return c; };
  const segD = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1e-9))); return Math.hypot(x - ax - t * dx, z - az - t * dz); };
  const cross = (a, b, c, d) => { const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
  const floors = L.filter(p => /floor/i.test(p.label)).map(flat), myFloor = floors.find(P => inside(P, hx, hz)) || null;
  const ceils = L.filter(p => /ceiling/i.test(p.label)), myCeil = ceils.find(p => inside(flat(p), hx, hz)) || ceils.sort((a, b) => V3().setFromMatrixPosition(a.m).setY(0).distanceTo(V3(hx, 0, hz)) - V3().setFromMatrixPosition(b.m).setY(0).distanceTo(V3(hx, 0, hz)))[0];
  if (myCeil) ceil = V3().setFromMatrixPosition(myCeil.m).y;
  // every wall as a floor segment (the burgess.html method), its normal turned toward you
  const all = L.filter(p => /wall/i.test(p.label) && !/art/i.test(p.label)).map(p => { const pos = V3().setFromMatrixPosition(p.m), xa = V3(1, 0, 0).transformDirection(p.m), za = V3(0, 0, 1).transformDirection(p.m), useX = Math.abs(xa.y) < Math.abs(za.y), t = (useX ? xa : za).clone().setY(0).normalize();
    const hv = p.polygon.map(q => useX ? q.x : q.z), lo = Math.min(...hv), hi = Math.max(...hv), c = pos.clone().addScaledVector(t, (lo + hi) / 2), W = hi - lo;
    return { a: [c.x - t.x * W / 2, c.z - t.z * W / 2], b: [c.x + t.x * W / 2, c.z + t.z * W / 2], m: [c.x, c.z] }; });
  let mine;
  // along each edge of your floor, the nearest wall (the far face of a wall shared with the next room is a few cm farther out, and is left out)
  if (myFloor) { all.forEach(w => { w.d = 1e9; for (let i = 0, j = myFloor.length - 1; i < myFloor.length; j = i++) { const d = segD(w.m[0], w.m[1], myFloor[i].x, myFloor[i].z, myFloor[j].x, myFloor[j].z); if (d < w.d) { w.d = d; w.e = i; } } });
    const par = (u, v) => Math.abs((u.b[0] - u.a[0]) * (v.b[0] - v.a[0]) + (u.b[1] - u.a[1]) * (v.b[1] - v.a[1])) / (Math.hypot(u.b[0] - u.a[0], u.b[1] - u.a[1]) * Math.hypot(v.b[0] - v.a[0], v.b[1] - v.a[1]) || 1) > 0.9;
    mine = all.filter(w => w.d < 0.4 && !all.some(o => o !== w && o.e === w.e && o.d < w.d && par(o, w))); }
  else mine = all.filter(w => all.every(o => o === w || !cross([hx, hz], w.m, o.a, o.b)));
  if (mine.length < 3 && myFloor) return { walls: boundsToWalls(myFloor), ceil, src: "planes" };
  const walls = mine.map(w => { const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], l = Math.hypot(dx, dz) || 1; let nx = -dz / l, nz = dx / l; if (nx * (hx - w.m[0]) + nz * (hz - w.m[1]) < 0) { nx = -nx; nz = -nz; } return { a: w.a, b: w.b, n: [nx, nz] }; });
  return { walls, ceil, src: "planes" }; }
// the Guardian boundary (bounded-floor space): its outline's edges stand in for walls, each with its normal pointing into the boundary. Nearly straight
// runs of a hand-drawn outline are merged into long edges
function boundsToWalls(P) { const n = P.length; if (n < 3) return []; let cx = 0, cz = 0; for (const q of P) { cx += q.x / n; cz += q.z / n; }
  // Douglas-Peucker on the closed outline (tolerance 15 cm): split at the two points farthest apart, simplify each half
  const dp = (pts, tol) => { if (pts.length < 3) return pts; const a = pts[0], b = pts[pts.length - 1], dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1e-9; let mi = -1, md = 0;
    for (let k = 1; k < pts.length - 1; k++) { const d = Math.abs((pts[k].x - a.x) * dz - (pts[k].z - a.z) * dx) / L; if (d > md) { md = d; mi = k; } }
    if (md <= tol) return [a, b]; const l = dp(pts.slice(0, mi + 1), tol), r = dp(pts.slice(mi), tol); return l.slice(0, -1).concat(r); };
  let i0 = 0, i1 = 0, far = 0; for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) { const d = Math.hypot(P[a].x - P[b].x, P[a].z - P[b].z); if (d > far) { far = d; i0 = a; i1 = b; } }
  const h1 = P.slice(i0, i1 + 1), h2 = P.slice(i1).concat(P.slice(0, i0 + 1)), S = dp(h1, 0.15).slice(0, -1).concat(dp(h2, 0.15).slice(0, -1));
  const walls = []; for (let k = 0; k < S.length; k++) { const A = S[k], B = S[(k + 1) % S.length], dx = B.x - A.x, dz = B.z - A.z, l = Math.hypot(dx, dz); if (l < 0.3) continue;
    let nx = -dz / l, nz = dx / l; if (nx * (cx - (A.x + B.x) / 2) + nz * (cz - (A.z + B.z) / 2) < 0) { nx = -nx; nz = -nz; } walls.push({ a: [A.x, A.z], b: [B.x, B.z], n: [nx, nz] }); }
  return walls; }
function roomFromBounds(frame, ref, bs) { const pose = frame.getPose(bs, ref); if (!pose) return null; const m = new THREE.Matrix4().fromArray(pose.transform.matrix);
  return { walls: boundsToWalls(bs.boundsGeometry.map(p => V3(p.x, 0, p.z).applyMatrix4(m))), ceil: null, src: "bounds" }; }
// ---------- you, your room, and each frame ----------
// Your room is the base's module: in mixed reality the hatch is in whichever wall you face, and the walkway runs out from it over the skin to the
// shaft head; on a screen and in VR the module is a hut at the end of that walkway and you start inside it. The world never moves: you do.
const MRS = { on: false, placed: false, fitted: false, t0: 0, bounded: null, diag: "", mode: "inside" };
// the sticks move you in VR and out in the base; never while you are standing in your own room
const canStick = () => !MRS.on || MRS.mode === "outside";
const ME = { x: 0, z: 0, y: 0 };
function placeBase(user, fwd) {
  const walls = ROOM.walls.filter(w => Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) > 1.0);
  let W = null, bs = -1;
  for (const w of walls) { const mx = (w.a[0] + w.b[0]) / 2, mz = (w.a[1] + w.b[1]) / 2, dx = mx - user.x, dz = mz - user.z, D = Math.hypot(dx, dz) || 1, front = (dx * fwd.x + dz * fwd.z) / D;
    const s = (1.2 + front) * Math.min(3, D); if (s > bs) { bs = s; W = w; } }
  if (!W) { WORLD.position.set(ROOM.cx - BASE.hatchX - 2, 0, ROOM.cz); WORLD.rotation.set(0, 0, 0); return; }
  // local +x runs from the hatch into the room, so everything below x = hatchX (the walkway, the shaft) lies outside your walls
  const out = V3(W.n[0], 0, W.n[1]), ang = Math.atan2(out.x, out.z);
  WORLD.rotation.set(0, ang - Math.PI / 2, 0); WORLD.updateMatrixWorld(true);
  const hx = (W.a[0] + W.b[0]) / 2, hz = (W.a[1] + W.b[1]) / 2;
  const local = V3(BASE.hatchX, 0, 0).applyEuler(WORLD.rotation);
  WORLD.position.set(hx - local.x, 0, hz - local.z); WORLD.updateMatrixWorld(true); BASE.wall = W; BASE.placed = true;
}
const toLocal = p => WORLD.worldToLocal(p.clone());
const toWorld = p => WORLD.localToWorld(p.clone());
function fitRoom(walls, ceil, src) { ROOM.walls = walls; ROOM.H = ceil && ceil > 2 ? ceil : 3.05; let cx = 0, cz = 0, n = 0; for (const w of walls) { cx += w.a[0] + w.b[0]; cz += w.a[1] + w.b[1]; n += 2; } ROOM.cx = cx / n; ROOM.cz = cz / n; ROOM.src = src; }
// shadows on everything built or grown; the sky and the labels are left out
function setShadows() {
  for (const G of [BASE.g, CAB.g, HUT, TIS.g, SURF, LOCK.g, WORLD]) G.traverse(o => { if (!o.isMesh || o === SKY) return;
    const k = o.userData.kind;
    o.castShadow = k !== "surface" && k !== "cutface" && o !== SKY;
    o.receiveShadow = true; });
  SKY.castShadow = SKY.receiveShadow = false;
}
function settle() {
  const user = camera.getWorldPosition(V3()), f = V3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())).setY(0);
  if (f.lengthSq() < 1e-6) f.set(0, 0, -1); f.normalize();
  buildTissue(); placeBase(user, f); HUT.visible = !MRS.on; MRS.placed = true; placePanel(); setShadows();
  if (MRS.on && !MRS.fitted) { // nothing shared about your room yet: stand the lock a step in front of you, facing away
    const fwd = V3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize();
    const C = user.clone().setY(0).addScaledVector(fwd, 1.7), inward = fwd.clone().negate();
    buildLock(C, fwd, V3(-fwd.z, 0, fwd.x)); placeWorldFromLock(C, inward); MRS.mode = "inside"; LOCK.state = "in"; }
  const L = toLocal(user); ME.x = L.x; ME.z = L.z; ME.y = floorAt(ME.x, ME.z);
}
function tryFit() {
  const fr = renderer.xr.getFrame(), ref = renderer.xr.getReferenceSpace(), ses = renderer.xr.getSession(); if (!fr || !ref) return false;
  const feats = ses && ses.enabledFeatures, planes = fr.detectedPlanes ? fr.detectedPlanes.size : -1; let R = null, nB = 0;
  if (planes > 0) { const r = roomFromPlanes(fr, ref, camera.getWorldPosition(V3())); if (r.walls.length >= 3) R = r;
    // your room fitted out as the module: your own windows become openings onto the skin, and the lock stands against a wall
    const PL = collectPlanes(fr, ref); if (PL.length && mrFit(PL)) { MRS.fitted = true; MRS.nPlanes = planes; MRS.mode = "inside"; LOCK.state = "in"; buildTissue(); HUT.visible = false; MRS.placed = true; placePanel();
      if (R) fitRoom(R.walls, R.ceil, "your walls (room setup)"); MRS.diag = `room setup: ${planes} planes, ${MRFIT.userData.wins || 0} windows`; return true; } }
  if (MRS.bounded && MRS.bounded.boundsGeometry) nB = MRS.bounded.boundsGeometry.length;
  if (!R && nB >= 3) { const r = roomFromBounds(fr, ref, MRS.bounded); if (r && r.walls.length >= 3) R = r; }
  MRS.diag = `room scan: ${planes < 0 ? "not offered" : planes + " planes"}${feats && !feats.includes("plane-detection") ? " (permission not given)" : ""} · Guardian: ${MRS.bounded ? nB + " points" : "not available"}`;
  if (!R) return false;
  fitRoom(R.walls, R.ceil, R.src === "bounds" ? "your Guardian boundary" : "your walls (room scan)"); MRS.fitted = true; MRS.nPlanes = planes; settle(); return true;
}
let placePanel = function () { const head = camera.getWorldPosition(V3()), f = V3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize(), side = V3(f.z, 0, -f.x);
  PANEL.m.position.copy(head).addScaledVector(f, 0.8).addScaledVector(side, -0.6).setY(Math.max(1.0, head.y - 0.3)); PANEL.m.lookAt(head.x, PANEL.m.position.y, head.z);
  DRONE.plane.position.copy(PANEL.m.position).add(V3(0, 0.55, 0)); DRONE.plane.quaternion.copy(PANEL.m.quaternion); DRONE.plane.visible = PANEL.m.visible;
  DRONE.cap.m.position.copy(DRONE.plane.position).add(V3(0, -0.195, 0)); DRONE.cap.m.quaternion.copy(PANEL.m.quaternion); DRONE.cap.m.visible = PANEL.m.visible; };
// ---------- walking ----------
let started = false, yaw = 0, pitch = 0, drag = null; const keys = {}, prevB = {}, WHEEL = { v: 0 };
function begin() { if (started) return; started = true; document.getElementById("intro")?.classList.add("gone"); HTMLP.style.display = "block"; BAR.style.display = "flex";
  if (!renderer.xr.isPresenting) { buildTissue(); WORLD.position.set(0, 0, 0); WORLD.rotation.set(0, 0, 0); WORLD.updateMatrixWorld(true); HUT.visible = true; setShadows(); ME.x = BASE.hatchX + 2; ME.z = 0; ME.y = BASE.deckY; yaw = Math.PI / 2; MRS.placed = true; }
  startTumor();
  say("You are on the skin of someone's upper back, ×10,000: a micrometre is a centimetre. Walk out along the walkway to the shaft head and ride the elevator down to watch a melanoma grow from one cell. Drag to look · W A S D to walk · E / Q the elevator · [ ] slower / faster · L labels", 16); }
document.getElementById("intro")?.addEventListener("click", begin);
renderer.domElement.addEventListener("pointerdown", e => { begin(); drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; });
addEventListener("pointermove", e => { if (!drag) return; yaw -= (e.clientX - drag.x) * 0.005; pitch = clampN(pitch - (e.clientY - drag.y) * 0.005, -1.4, 1.4); drag.x = e.clientX; drag.y = e.clientY; });
addEventListener("pointerup", e => { if (drag && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 4 && e.target === renderer.domElement) { const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1), camera); pickRay(rc.ray.origin, rc.ray.direction); } drag = null; });
renderer.domElement.addEventListener("wheel", e => { WHEEL.v -= Math.sign(e.deltaY) * 0.5; e.preventDefault(); }, { passive: false });
addEventListener("keydown", e => { keys[e.code] = true; if (!started) return; if (e.code === "Space") { CLOCK.on = !CLOCK.on; e.preventDefault(); } if (e.code === "KeyL" || e.code === "KeyB") VIEW.labels = !VIEW.labels;
  if (e.code === "BracketRight" || e.code === "Equal") setSpeed(CLOCK.k + 1); if (e.code === "BracketLeft" || e.code === "Minus") setSpeed(CLOCK.k - 1);
  if (e.code === "KeyE") liftTo(1); if (e.code === "KeyQ") liftTo(-1); });
addEventListener("keyup", e => keys[e.code] = false);
function moveMe(dt) {
  if (renderer.xr.isPresenting) { const L = toLocal(camera.getWorldPosition(V3())); ME.x = L.x; ME.z = L.z; ME.y = floorAt(ME.x, ME.z); return; }
  const f = V3(-Math.sin(yaw), 0, -Math.cos(yaw)), r = V3(-f.z, 0, f.x), mv = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), st = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), sp = keys.ShiftLeft ? 3.4 : 1.6;
  let nx = ME.x + (f.x * mv + r.x * st) * dt * sp + f.x * WHEEL.v, nz = ME.z + (f.z * mv + r.z * st) * dt * sp + f.z * WHEEL.v; WHEEL.v *= 0.6; if (Math.abs(WHEEL.v) < 0.01) WHEEL.v = 0;
  // the hoist's railing is solid: you may only cross at the way on, and only when the gate is open and it is standing at a landing
  const was = onCab(ME.x, ME.z), now = onCab(nx, nz), atLanding = Math.abs(CAB.goal - CAB.y) < 0.05, gateOpen = (CAB.gateT ?? 1) < 0.25;
  if (was !== now) { const a = Math.atan2(nz - BORE.z, nx - BORE.x), through = Math.abs(((a - GAP_A + Math.PI * 3) % (Math.PI * 2)) - Math.PI) > Math.PI - GAP_H;
    if (!(through && atLanding && gateOpen)) { const k = CAB.R - (was ? 0.14 : -0.14), aa = Math.atan2(ME.z - BORE.z, ME.x - BORE.x); nx = BORE.x + Math.cos(aa) * k; nz = BORE.z + Math.sin(aa) * k; } }
  // and the open bore outside the hoist is a hole you cannot step into
  if (inBore(nx, nz) && !onCab(nx, nz)) { const a = Math.atan2(nz - BORE.z, nx - BORE.x); nx = BORE.x + Math.cos(a) * (BORE.r + 0.06); nz = BORE.z + Math.sin(a) * (BORE.r + 0.06); }
  ME.x = nx; ME.z = nz; ME.y += (floorAt(ME.x, ME.z) - ME.y) * Math.min(1, dt * 10);
}
// step into the cab: it is further off than a room is wide, so this puts you on its floor (you can also simply walk there)
function goToCab() {
  CAB.goal = CAB.y; const want = toWorld(V3(BORE.x, CAB.y, BORE.z));
  if (renderer.xr.isPresenting) { const h = camera.getWorldPosition(V3()); rig.position.x += want.x - h.x; rig.position.z += want.z - h.z; }
  else { ME.x = BORE.x; ME.z = BORE.z; ME.y = CAB.y; }
  say("You are in the elevator. Send it down with the buttons on its post, the board, or E and Q.", 7);
}
// one move that puts you where the thing is: in the cab, at the level of the melanoma, facing it
function melanomaAim() {   // where the melanoma is now: its middle, and how deep its front has reached
  let tx = 0, tz = 0, ty = 0, n = 0;
  for (const C of TUM.cells) { if (C.dead || C.inLymph) continue; tx += C.x; tz += C.z; ty += C.y; n++; }
  if (!n) return null;
  return { x: tx / n, y: ty / n, z: tz / n, n, a: Math.atan2(tz / n - BORE.z, tx / n - BORE.x) };
}
// not a shortcut: this only sets the hoist's stop. You ride it down yourself, and the rail pointer shows you where to look.
function goToMelanoma() {
  if (MRS.on && MRS.mode === "inside") { say("Walk into the light lock first: this is still your own room.", 6); return; }
  const M = melanomaAim(); if (!M) { say("Nothing has started yet. Let the days run.", 5); return; }
  CAB.stops[1][1] = CAB.goal = clampN(M.y - 1.62, BORE.bottom + 1, 0);
  const onCab = Math.hypot(ME.x - BORE.x, ME.z - BORE.z) < CAB_R && Math.abs(ME.y - CAB.y) < 1.2;
  say(onCab ? `The elevator is going down to the melanoma${M.n > 1 ? "'s front" : ": the one cell"}.`
            : "The elevator is set for the melanoma, but you are not in it. Walk out along the walkway and step through the gate into the elevator, then it will take you down.", 11);
}
// the elevator on the right stick (up and down; left and right still turns you): it is a real hoist, so the stick sets how fast it runs, and it will take you the whole depth of the bore,
// from the surface down to 2.1 mm, still in the reticular dermis (the upper back's dermis is about 2.9 mm thick). Returns true if the stick was driving it rather than walking you.
function elevatorStick(ay, dt) {
  CAB.driven = false;
  if (!CAB.aboard || Math.abs(ay) < 0.2) return false;
  CAB.driven = true;
  const push = (Math.abs(ay) - 0.2) / 0.8;                       // how hard you are holding it: it runs at that fraction of full speed
  CAB.goal = clampN(CAB.y - Math.sign(ay) * (0.5 + push * 3.4), BORE.bottom + 1.2, 0);
  if (!CAB.said || performance.now() - CAB.said > 4000) { CAB.said = performance.now(); sayDepth(); }
  return true;
}
// the depth of what is in front of your eyes, 1.6 m above the elevator floor: the floor's own depth read 0.16 mm too deep, so a cell at the
// junction (0.11 mm, matching the measured 0.118 mm epidermis of the back) was reported as 0.27 mm, in the dermis
const EYE = 1.6, eyeY = () => CAB.y + EYE;
const sayDepth = () => { const mm = Math.max(0, -eyeY()) / 10; say(`your eyes are ${mm.toFixed(2)} mm down \u2014 ${depthWords(eyeY())}`, 2.5); };
function depthWords(y) { const d = -y;   // m here = tenths of a mm. Upper-back dermis is about 2.9 mm thick: the fat begins below the bottom of this shaft
  // the membrane rises and falls with the rete ridges, 0.07 to 0.16 mm down: the band where it can be is the base of the epidermis, where melanoma starts
  if (d < 0.7) return "the epidermis"; if (d < 1.6) return "the base of the epidermis, at the junction: where melanoma starts";
  if (d < 4) return "the papillary dermis: fine collagen, loosely woven"; if (d < 11) return "the reticular dermis, among the lymph vessels";
  return "the reticular dermis: thick wavy collagen bundles, interwoven (the fat starts about 2.9 mm down on the upper back)"; }
// ---------- the headset ----------
const CTRL = [0, 1].map(i => { const c = renderer.xr.getController(i); rig.add(c); c.addEventListener("connected", e => { c.userData.hand = e.data.handedness; });
  const ray = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(), V3(0, 0, -1.6)]), new THREE.LineBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.6 })); c.add(ray);
  c.addEventListener("selectstart", () => { const o = c.getWorldPosition(V3()), d = V3(0, 0, -1).applyQuaternion(c.getWorldQuaternion(new THREE.Quaternion()));
    // the right hand presses the wrist menu's buttons; the left hand is the one holding it
    if (c.userData.hand === "right") { const id = wristHitId(o, d); if (id) { wristPress(id); return; } if (id === null) return; }
    if (panelHit(o, d)) return; pickRay(o, d); }); return c; });
function panelHit(o, d) { const hit = new THREE.Raycaster(o, d).intersectObject(PANEL.m)[0];
  if (hit && hit.uv) { const x = hit.uv.x * 1024, y = (1 - hit.uv.y) * 1400; for (const B of PANEL.btns) if (x >= B.x && x <= B.x + B.w && y >= B.y && y <= B.y + B.h) { ACTIONS[B.i][1](); uiT = 0; return true; } return true; }
  const ch = new THREE.Raycaster(o, d).intersectObject(CAB.panel.m)[0];
  if (ch) { const p = CAB.panel.m.worldToLocal(ch.point.clone()); if (CAB.hit(p)) return true; }
  return false; }
async function enterXR(mode) {
  const s = await navigator.xr.requestSession(mode, { optionalFeatures: ["local-floor", "bounded-floor", "plane-detection"] }); renderer.xr.setReferenceSpaceType("local-floor"); await renderer.xr.setSession(s); begin(); camera.position.set(0, 0, 0);
  MRS.on = mode === "immersive-ar"; MRS.placed = false; MRS.fitted = false; MRS.t0 = performance.now(); MRS.bounded = null; if (MRS.on) s.requestReferenceSpace("bounded-floor").then(b => { MRS.bounded = b; }).catch(() => { });
  scene.background = MRS.on ? null : BG; PANEL.m.visible = true; CARD.style.display = "none"; HTMLP.style.display = "none";
  setBoxRoom(0, 0, 4, 4); ROOM.H = 3.05; settle();
  s.addEventListener("end", () => { MRS.on = false; scene.background = BG; PANEL.m.visible = false; HTMLP.style.display = "block"; HUT.visible = true; WORLD.position.set(0, 0, 0); WORLD.rotation.set(0, 0, 0); ME.x = BASE.hatchX + 2; ME.z = 0; }); }
const VRB = document.getElementById("vr"), ARB = document.createElement("button"); ARB.style.cssText = "display:none;position:fixed;right:18px;bottom:70px;z-index:6;padding:12px 20px;font:600 15px -apple-system,sans-serif;border:0;border-radius:10px;background:#8a3a2a;color:#fff;cursor:pointer"; document.body.appendChild(ARB);
if (navigator.xr) { navigator.xr.isSessionSupported("immersive-ar").then(ok => { if (ok) { ARB.textContent = "Mixed reality: in your room"; ARB.style.display = "block"; ARB.onclick = () => enterXR("immersive-ar"); } }).catch(() => { }); navigator.xr.isSessionSupported("immersive-vr").then(ok => { if (ok && VRB) { VRB.textContent = "Enter VR"; VRB.style.display = "block"; VRB.onclick = () => enterXR("immersive-vr"); } }).catch(() => { }); }
// ---------- each frame ----------
const clock = new THREE.Clock(); let frame = 0;
const FAIL = { err: "", last: 0, mesh: null };
function failSay(e, where) {
  const msg = `${where}: ${e && e.message ? e.message : e}`; FAIL.last = performance.now(); if (FAIL.err === msg) return; FAIL.err = msg; console.error(where, e);
  if (FAIL.mesh) FAIL.mesh.visible = true;
  if (!FAIL.mesh) { const c = document.createElement("canvas"); c.width = 1024; c.height = 256; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    FAIL.mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.15), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false })); FAIL.mesh.position.set(0, -0.12, -0.8); FAIL.mesh.renderOrder = 200; camera.add(FAIL.mesh); scene.add(camera); FAIL.c = c; FAIL.t = t; }
  const g = FAIL.c.getContext("2d"); g.clearRect(0, 0, 1024, 256); g.fillStyle = "rgba(60,10,12,0.92)"; g.fillRect(0, 0, 1024, 256); g.strokeStyle = "#ff9a8a"; g.lineWidth = 4; g.strokeRect(2, 2, 1020, 252);
  g.fillStyle = "#ffd8d0"; g.font = "600 30px -apple-system, Helvetica"; g.fillText("something broke; tell me this line:", 24, 54); g.font = "26px Menlo, monospace"; wrapText(g, msg, 24, 104, 976, 34); FAIL.t.needsUpdate = true; }
renderer.setAnimationLoop(() => { try { frameBody(); } catch (e) { failSay(e, "the frame"); } try { renderer.render(scene, camera); } catch (e) { } });
function frameBody() {
  const dt = Math.min(clock.getDelta(), 0.1); frame++; const vr = renderer.xr.isPresenting;
  const step = (name, fn) => { try { fn(); } catch (e) { failSay(e, name); } };
  if (FAIL.err && performance.now() - FAIL.last > 4000) { FAIL.err = ""; if (FAIL.mesh) FAIL.mesh.visible = false; }
  if (vr) {
    const headUp = camera.getWorldPosition(V3()).y > 0.5;
    if (MRS.on && headUp && !MRS.fitted && (MRS.tryNow || frame % 36 === 0)) { MRS.tryNow = false; step("the room scan", tryFit); }
    if (MRS.on && MRS.fitted && frame % 72 === 0) { const n = renderer.xr.getFrame()?.detectedPlanes?.size ?? -1; if (n > (MRS.nPlanes || 0)) { MRS.fitted = false; MRS.tryNow = true; } }
    for (const src of renderer.xr.getSession()?.inputSources || []) { const gp = src.gamepad; if (!gp) continue; const ax = gp.axes.length >= 4 ? gp.axes[2] : gp.axes[0];
      if (src.handedness === "right") { const bA = gp.buttons[4]?.pressed, bB = gp.buttons[5]?.pressed; if (bA && !prevB.a) CLOCK.on = !CLOCK.on; if (bB && !prevB.b) VIEW.labels = !VIEW.labels; prevB.a = bA; prevB.b = bB; }
      else { const ay = gp.axes.length >= 4 ? gp.axes[3] : gp.axes[1];
        // left stick: walk, always - including off the elevator
        if (canStick() && Math.hypot(ax, ay) > 0.15) { const q = camera.getWorldQuaternion(new THREE.Quaternion()), f = V3(0, 0, -1).applyQuaternion(q).setY(0).normalize(), r = V3(-f.z, 0, f.x);
          rig.position.addScaledVector(f, -ay * dt * 2.2).addScaledVector(r, ax * dt * 2.2); } } }
    // right stick left/right: turn in steps of 30° about where you stand (no sweeping camera moves).
    // right stick up/down: standing in the elevator, it drives it - push away to go down, pull back to come up
    for (const src of renderer.xr.getSession()?.inputSources || []) { const gp = src.gamepad; if (!gp || src.handedness !== "right") continue;
      const tx = gp.axes.length >= 4 ? gp.axes[2] : gp.axes[0], ty = gp.axes.length >= 4 ? gp.axes[3] : gp.axes[1];
      elevatorStick(Math.abs(ty) > Math.abs(tx) ? ty : 0, dt);
      if (canStick() && Math.abs(tx) > 0.7 && !prevB.turn) { prevB.turn = true; const h = camera.getWorldPosition(V3()), a3 = -Math.sign(tx) * Math.PI / 6;
        rig.position.sub(h); rig.position.applyAxisAngle(V3(0, 1, 0), a3); rig.position.add(h); rig.rotation.y += a3; }
      else if (Math.abs(tx) < 0.3) prevB.turn = false; } }
  step("the light", () => { const h = camera.getWorldPosition(V3()), L = toLocal(h);
    lightFor(L.y, L); CABLAMP.position.copy(toWorld(V3(BORE.x, CAB.y + 2.0, BORE.z)));
    HALLLAMP.position.copy(toWorld(V3((HALL.x0 + HALL.x1) / 2, BASE.deckY + 2.1, 0)));
    HALLLAMP.intensity = Math.abs(L.x - (HALL.x0 + HALL.x1) / 2) < 6 && L.y > -1 ? 1.5 : 0;
    // the sun's shadow follows you, so the map stays sharp wherever you are
    const t = toWorld(V3(L.x, 0, L.z)); SUN.target.position.copy(t); SUN.position.copy(t).addScaledVector(SUNDIR, 120); });
  step("walking", () => moveMe(dt));
  // mixed reality works as the Burgess base does: inside, your room is your room and only your own steps move you; walk into the airlock and
  // you come out in the base, where the sticks carry you. Walk back into it to return.
  if (vr && MRS.on && MRS.placed) {
    step("the way through", () => { lockStep(dt); setPortal(MRS.mode === "inside");
      if (MRFIT.userData.mod) MRFIT.userData.mod.visible = MRS.mode === "outside"; });   // your room, seen from the base, is a module with portholes
  } else if (PORTAL.on) setPortal(false);
  step("the wrist menu", () => wristStep(dt));
  step("the elevator", () => { const was = CAB.aboard; CAB.aboard = onCab(ME.x, ME.z) && Math.abs(ME.y - CAB.y) < 1.4;
    if (CAB.aboard && !was && vr) say("You are in the elevator. Right stick forward takes it down, back brings it up; the left stick still walks you off.", 7);
    CAB.step(dt); });

  // in the headset your real steps carry you: the rig only rises and falls with the floor you are standing on (the walkway, or the cab going down)
  if (vr) { const want = floorAt(ME.x, ME.z) - BASE.deckY; rig.position.y += (want - rig.position.y) * Math.min(1, dt * 6); }
  else { const p = toWorld(V3(ME.x, ME.y + 1.6, ME.z)); camera.position.copy(p); camera.rotation.set(pitch, yaw + WORLD.rotation.y, 0, "YXZ"); }
  if (started) step("the melanoma", () => { if (CLOCK.on) tumorStep(dt * daysPerSec()); surgeryStep(dt); });
  step("the tissue", () => tissueStep(performance.now() / 1000)); step("drawing the cells", tumorDraw);
  if (started && !DRONE.off) { try { droneStep(); } catch (e) { DRONE.off = true; DRONE.plane.visible = false; DRONE.cap.m.visible = false; failSay(e, "the drone (switched off)"); } }
  step("the labels", updateLabels); step("the readout", () => drawUI(dt));
  if (msgT > 0) { msgT -= dt; if (msgT <= 0) MSG.style.display = "none"; }
  if (!started && !vr) { renderer.setClearColor(0x0b0d10, 1); renderer.clear(); } }
