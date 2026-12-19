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
  const _c = V3();
  function show(items) { while (pool.length < items.length) pool.push(make()); camera.getWorldPosition(_c);
    pool.forEach((L, i) => { const it = items[i], on = !!it; L.sp.visible = L.ln.visible = L.br.visible = on; if (!on) return; const right = it.pos.clone().project(camera).x >= it.at.clone().project(camera).x; text(L, it.text, right);
      const d = Math.max(0.2, _c.distanceTo(it.pos)), h = d * (renderer.xr.isPresenting ? 0.075 : 0.1); L.sp.scale.set(h * 8, h, 1); L.sp.center.set(right ? 0 : 1, 138 / 256 * 0 + 0.46); L.sp.position.copy(it.pos);
      const db = Math.max(0.2, _c.distanceTo(it.at)), bs = db * 0.065; L.br.position.copy(it.at); L.br.scale.set(bs, bs, 1);
      const a = L.ln.geometry.attributes.position, dir = it.pos.clone().sub(it.at), off = Math.min(dir.length(), bs * 0.5); dir.normalize(); a.setXYZ(0, it.at.x + dir.x * off, it.at.y + dir.y * off, it.at.z + dir.z * off); a.setXYZ(1, it.pos.x, it.pos.y, it.pos.z); a.setXYZ(2, it.pos.x, it.pos.y, it.pos.z); a.needsUpdate = true; }); }
  return { show, hide: () => show([]), G }; })();
// ---------- the world outside the station: the skin, its surface and its layers, at ×10,000 ----------
// Everything outside lives in WORLD, which moves (up as the station goes down; sideways when it drives). WORLD's origin is where the melanoma begins,
// in one melanocyte 1.5 m (0.15 mm) from the middle of the station. Skin of the upper back, the commonest place for melanoma in men (in women the
// legs, then the back), and hard to see for yourself: its surface is the stratum
// corneum, flat dead cells (corneocytes) 30-40 µm across, 30-40 cm here, overlapping like shingles, crossed by the furrows of the skin's surface lines
// (a few tenths of a millimetre apart, metres here); sweat pores open in it; fine (vellus) hairs 30-40 µm thick, 30-40 cm, rise out of it 1-2 mm
// apart (10-20 m). Below: the epidermis, about 0.1 mm (1 m) of living cells; the dermis, 1-2 mm (10-20 m) of collagen, vessels and nerves.
const WORLD = new THREE.Group(); scene.add(WORLD);
const STATION = { x: 1.5, z: 0, depth: 0, drive: 0 };
// what can be seen of the outside: at the surface only through the station's windows (a stencil: the windows mark where), going down everywhere
const WMATS = new Set();
const wmat = m => { WMATS.add(m); return m; };
let SEE_ALL = false;
function setSeeAll(on) { SEE_ALL = on; for (const m of WMATS) { m.stencilWrite = !on; m.stencilRef = 1; m.stencilFunc = THREE.EqualStencilFunc; m.stencilFail = THREE.KeepStencilOp; m.stencilZFail = THREE.KeepStencilOp; m.stencilZPass = THREE.KeepStencilOp; m.needsUpdate = true; } }
// ---- the sky: air over the skin, bright and hazy ----
const SKY = new THREE.Mesh(new THREE.SphereGeometry(1800, 32, 16), wmat(new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: {},
  vertexShader: "varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: "varying vec3 vD; void main(){ float h = clamp(vD.y, -0.2, 1.0); vec3 c = mix(vec3(0.86, 0.83, 0.78), vec3(0.62, 0.72, 0.84), smoothstep(0.0, 0.8, h)); gl_FragColor = vec4(c, 1.0); }" })));
SKY.renderOrder = -10; WORLD.add(SKY);
SUN.position.set(60, 120, 40); HEMI.groundColor.set(0x5a4034);
// ---- the surface: one big mesh round the station and the melanoma, its look all in its shader (nothing tiles) ----
const LES = { u: { uR: { value: 3 }, uNod: { value: 0 }, uNodR: { value: 4 }, uNodC: { value: new THREE.Vector2(4, 0) }, uCut: { value: 0 }, uCutA: { value: 40 }, uCutB: { value: 22 }, uGone: { value: 0 }, uScar: { value: 0 }, uHole: { value: 0 } } };
const SURF_GLSL = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 h22(vec2 p){ float a = h21(p); return vec2(a, h21(p + a + 17.0)); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), f.x), f.y); }
// Voronoi: distance to the nearest and second-nearest cell centre, and the nearest cell's id
vec3 vor(vec2 p, out vec2 id){ vec2 i = floor(p), f = fract(p); float d1 = 9.0, d2 = 9.0; id = vec2(0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), o = h22(i + g) * 0.85 + 0.075, r = g + o - f; float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; id = i + g; } else if (d < d2) d2 = d; }
  return vec3(sqrt(d1), sqrt(d2), 0.0); }
// the melanoma's edge: irregular (asymmetric, notched: the A and B of the ABCDE warning signs)
float lesionEdge(vec2 p, float R){ float a = atan(p.y, p.x); return R * (1.0 + 0.16 * (vn(vec2(a * 2.2, 3.1)) - 0.5) * 2.0 + 0.07 * (vn(vec2(a * 7.0, 9.7)) - 0.5) * 2.0 + 0.03 * (vn(vec2(a * 19.0, 1.3)) - 0.5) * 2.0); }
// the nodule, where the melanoma has grown down and up: the surface raised over it
float noduleH(vec2 p, vec2 c, float R, float H){ float d = length(p - c) / max(R, 0.01); return H * (d < 1.0 ? pow(1.0 - d * d, 1.4) : 0.0); }
`;
const SURFM = wmat(new THREE.MeshStandardMaterial({ color: 0xd9b89c, roughness: 0.82, metalness: 0, side: THREE.DoubleSide }));
SURFM.onBeforeCompile = sh => {
  Object.assign(sh.uniforms, LES.u);
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uNod, uNodR; uniform vec2 uNodC;\nvarying vec2 vP;\n" + SURF_GLSL)
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvP = position.xz; transformed.y += noduleH(position.xz, uNodC, uNodR, uNod);");
  sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uR, uNod, uNodR, uCut, uCutA, uCutB, uGone, uScar, uHole; uniform vec2 uNodC;\nvarying vec2 vP;\n" + SURF_GLSL)
    .replace("#include <color_fragment>", `#include <color_fragment>
      { if (uHole > 0.5 && length(vec2(vP.x / uCutA, vP.y / uCutB)) < 1.0) discard;
        // corneocytes: flat plates 30-40 cm, each its own shade, their overlapping edges lifting (lighter rim, a shadow under it)
        vec2 w = vP + 0.12 * vec2(vn(vP * 2.1), vn(vP * 2.1 + 9.0));
        vec2 id; vec3 c = vor(w / 0.34, id); float gap = c.y - c.x, edge = smoothstep(0.0, 0.05, gap), rim = smoothstep(0.03, 0.0, abs(gap - 0.06));
        vec3 base = vec3(0.70, 0.55, 0.47) * (0.82 + 0.3 * h21(id));
        base = mix(base * 0.62, base, edge) + vec3(0.1, 0.08, 0.07) * rim * h21(id + 3.0);
        // the furrows of the skin's surface lines: an irregular net, metres apart here
        vec2 wf = vP + 1.4 * vec2(vn(vP * 0.21), vn(vP * 0.21 + 4.0)); vec2 id2; vec3 f = vor(wf / 3.6 + 7.0, id2); float furrow = 1.0 - smoothstep(0.0, 0.16, f.y - f.x);
        base *= 1.0 - 0.5 * furrow;
        // the melanoma: pigment (melanin carried up into the skin cells), its colour uneven (C), its border ragged (B)
        float R = lesionEdge(vP, uR), d = length(vP), m = 1.0 - smoothstep(R - 1.5, R + 0.6, d);
        if (uGone > 0.5) m = 0.0;
        vec3 lb = vec3(0.45, 0.28, 0.17), db = vec3(0.20, 0.11, 0.07), bk = vec3(0.07, 0.05, 0.05), bg = vec3(0.36, 0.38, 0.46), rd = vec3(0.55, 0.22, 0.2);
        float n1 = vn(vP * 0.11), n2 = vn(vP * 0.23 + 5.0), n3 = vn(vP * 0.05 + 11.0);
        vec3 pig = mix(lb, db, smoothstep(0.3, 0.7, n1)); float inw = 1.0 - d / max(uR, 0.001); pig = mix(pig, bk, smoothstep(0.62, 0.88, n2) * smoothstep(0.0, 0.3, inw) * 0.75); pig = mix(pig, bg, smoothstep(0.7, 0.9, n3) * 0.7); pig = mix(pig, rd, smoothstep(0.75, 0.95, vn(vP * 0.17 + 3.0)) * 0.5);
        pig = mix(pig, bk, smoothstep(0.0, 1.0, noduleH(vP, uNodC, uNodR, 1.0)) * 0.8);
        base = mix(base, pig * (0.62 + 0.22 * h21(id)), m * (0.82 + 0.18 * edge));
        // surgery: the incision, then the scar where the wound was closed
        float el = length(vec2(vP.x / uCutA, vP.y / uCutB));
        if (uCut > 0.0 && abs(el - 1.0) * uCutA < 2.5 && atan(vP.y, vP.x) / 6.2832 + 0.5 < uCut) base = vec3(0.35, 0.05, 0.05);
        if (uScar > 0.0 && el < 1.0) { float sw = 5.0 * (1.0 - pow(vP.y / uCutB, 2.0)); base = mix(base, vec3(0.88, 0.66, 0.64), uScar * (1.0 - smoothstep(sw * 0.6, sw, abs(vP.x)))); }
        diffuseColor.rgb = base; }`);
};
let SURF = null;
function buildSurface() {
  // rings out from the melanoma's centre: fine where the station and the mole are, coarse far off
  // an even grid 120 m square round the mole (half-metre squares, fine enough for the nodule), then a coarse skirt out to 1.2 km
  const g = new THREE.PlaneGeometry(120, 120, 240, 240).rotateX(-Math.PI / 2);
  SURF = new THREE.Mesh(g, SURFM); SURF.userData.kind = "surface"; WORLD.add(SURF);
  const skirt = new THREE.RingGeometry(57, 1200, 96, 8).rotateX(-Math.PI / 2); skirt.translate(0, -0.02, 0);
  const sk = new THREE.Mesh(skirt, SURFM); sk.userData.kind = "surface"; WORLD.add(sk); SURF.userData.skirt = sk;
  // the square's corners under the skirt: keep them below it
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i), p.getZ(i)) > 58) p.setY(i, -0.03); g.computeVertexNormals();
}
buildSurface();
// ---- vellus hairs: a few, 30-40 cm thick, rising 100-200 m out of their follicles, curving over; their cuticle scales ----
const HAIRM = wmat(new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 0.55 }));
const HAIRS = [];
for (let k = 0; k < 40; k++) {
  const a = hash(k, 1, 5) * 6.2832, r = 18 + Math.sqrt(hash(k, 2, 5)) * 260, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 90 + hash(k, 3, 5) * 120, lean = hash(k, 4, 5) * 6.2832, th = 0.15 + hash(k, 5, 5) * 0.06;
  const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12, bend = t * t * h * 0.45; pts.push(V3(x + Math.cos(lean) * bend, t * h - 0.5, z + Math.sin(lean) * bend)); }
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, th, 10), HAIRM); m.userData.kind = "hair"; WORLD.add(m); HAIRS.push({ x, z, r: th });
}
// ---------- the skin's layers round the station, cleared (as in a lab) so you can see into them ----------
// Real skin is packed solid; here, as in a laboratory where tissue is "cleared" and its cells labelled, the ordinary skin cells (keratinocytes) are
// faint glassy outlines with their nuclei, and the cells this is about (melanocytes, melanoma cells, immune cells) are seen in colour. Depths (upper
// back, real; here ×10,000): stratum corneum 15 µm (15 cm) of flat dead cells; granular layer; spinous layer, 4-8 rows of cells 15-20 µm across;
// the basal layer, one row of columnar cells 10 µm wide on the basement membrane, which rises and falls in ridges (rete ridges, 1-2 m apart here)
// about 85 cm down; among the basal cells, about one in ten is a melanocyte, its branches reaching up between the cells above to hand them pigment.
// Below: the papillary dermis (to 3 m: fine collagen, capillary loops rising into its ridges), then the reticular dermis (thick collagen bundles,
// 2-15 µm: 2-15 cm), with a lymph vessel 70 µm across (70 cm) running 6 m down past the station.
const TIS = { g: new THREE.Group(), R: 3.3, built: null };
WORLD.add(TIS.g);
const ybm = (x, z) => -0.85 + 0.2 * Math.sin(x * 2.4 + 1.4 * Math.sin(z * 1.3)) * Math.sin(z * 2.1 + 1.2 * Math.sin(x * 1.1));
const LYMPH = { y: -6.0, z: 2.6, r: 0.36 };
// the capsule takes up room: nothing is drawn inside it
function inCapsule(x, y, z) {
  const wx = x + WORLD.position.x, wy = y + WORLD.position.y, wz = z + WORLD.position.z; if (wy < -0.05 || wy > ROOM.H + 0.05) return false;
  for (const w of ROOM.walls) { if ((wx - w.a[0]) * w.n[0] + (wz - w.a[1]) * w.n[1] < -0.06) return false; } return true;
}
// keratinocytes: a glassy outline (bright at the rim, clear in the middle), and their nuclei
const KERM = wmat(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexColors: true,
  vertexShader: "varying vec3 vN, vV; varying vec3 vC; void main(){ vC = instanceColor; vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }",
  fragmentShader: "varying vec3 vN, vV; varying vec3 vC; void main(){ float r = 1.0 - abs(dot(normalize(vN), normalize(vV))); float a = 0.03 + 0.5 * pow(r, 3.0); gl_FragColor = vec4(vC * (0.6 + 0.6 * r), a); }" }));
const NUCM = wmat(new THREE.MeshStandardMaterial({ color: 0x6d5a8a, roughness: 0.6 }));
const MELM = wmat(new THREE.MeshStandardMaterial({ color: 0x6b4128, roughness: 0.55 }));
const BMM = wmat(new THREE.MeshStandardMaterial({ color: 0x9fd0c0, transparent: true, opacity: 0.22, roughness: 0.5, side: THREE.DoubleSide, depthWrite: false }));
const COLM = wmat(new THREE.MeshStandardMaterial({ color: 0xe8d9c0, roughness: 0.7, transparent: true, opacity: 0.55, depthWrite: false }));
const VESM = wmat(new THREE.MeshStandardMaterial({ color: 0xd88a8a, roughness: 0.4, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
const LYMM = wmat(new THREE.MeshStandardMaterial({ color: 0xbfe0d8, roughness: 0.4, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }));
const RBCM = wmat(new THREE.MeshStandardMaterial({ color: 0xc02a24, roughness: 0.45 }));
const cellGeo = new THREE.IcosahedronGeometry(1, 0);
function buildTissue(cx, cz) {
  TIS.g.clear(); TIS.built = { cx, cz }; const R = TIS.R, rnd2 = (a, b) => hash(a, b, 21);
  // epidermis cells, row by row, from the basal layer up
  const K = [], col = [], N = [];
  const rows = [[0.07, 0.1, 0.06, "basal"], [0.2, 0.15, 0.08, "sp"], [0.33, 0.17, 0.085, "sp"], [0.47, 0.18, 0.085, "sp"], [0.6, 0.18, 0.08, "sp"], [0.71, 0.2, 0.05, "gr"]];
  let melIdx = [];
  for (const [h, sp, rad, kind] of rows) for (let i = -Math.ceil(R / sp); i <= Math.ceil(R / sp); i++) for (let j = -Math.ceil(R / sp); j <= Math.ceil(R / sp); j++) {
    const x = cx + (i + (j & 1) * 0.5) * sp + (rnd2(i * 7 + h * 100, j) - 0.5) * sp * 0.25, z = cz + j * sp * 0.87 + (rnd2(i, j * 5 + h * 100) - 0.5) * sp * 0.25;
    if (Math.hypot(x - cx, z - cz) > R) continue; const yb = ybm(x, z), y = kind === "basal" ? yb + h : yb + h + (0.85 + yb) * (h / 0.8) * 0.0;
    if (y > -0.12) continue;
    // about one in ten basal cells is a melanocyte
    if (kind === "basal" && rnd2(i * 13, j * 17) < 0.1) { melIdx.push([x, yb + 0.07, z]); continue; }
    K.push([x, y, z, rad, kind]);
  }
  const kM = new THREE.InstancedMesh(cellGeo, KERM, K.length), nM = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), NUCM, K.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  K.forEach(([x, y, z, r, kind], k) => { const flat = kind === "gr" ? 0.45 : kind === "basal" ? 1.25 : 0.85; m4.compose(V3(x, y, z), q, V3(r, r * flat, r)); kM.setMatrixAt(k, m4); kM.setColorAt(k, c.set(kind === "basal" ? 0xb8c8e0 : 0xc8d4e6));
    m4.compose(V3(x, y, z), q, V3(r * 0.38, r * 0.38 * flat, r * 0.38)); nM.setMatrixAt(k, m4); });
  kM.userData.kind = "keratinocyte"; nM.userData.kind = "keratinocyte"; kM.frustumCulled = nM.frustumCulled = false; TIS.g.add(kM, nM); TIS.ker = { mesh: kM, nuc: nM, list: K };
  // melanocytes: a body in the basal layer, four or five branches reaching up and out between the cells above
  const dend = [], body = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), MELM, melIdx.length); body.userData.kind = "melanocyte"; body.frustumCulled = false;
  melIdx.forEach(([x, y, z], k) => { m4.compose(V3(x, y, z), q, V3(0.06, 0.07, 0.06)); body.setMatrixAt(k, m4); const nd = 3 + Math.floor(rnd2(k, 3) * 2);
    for (let d = 0; d < nd; d++) { const a = rnd2(k, d * 7) * 6.2832, L = 0.18 + rnd2(k, d * 9) * 0.2, up = 0.25 + rnd2(k, d * 11) * 0.5, dir = V3(Math.cos(a), up, Math.sin(a)).normalize(); dend.push([V3(x, y, z), dir, L]); } });
  const dM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.003, 0.009, 1, 5).translate(0, 0.5, 0), MELM, dend.length); dM.frustumCulled = false; dM.userData.kind = "melanocyte";
  dend.forEach(([p, dir, L], k) => { q.setFromUnitVectors(V3(0, 1, 0), dir); m4.compose(p, q, V3(1, L, 1)); dM.setMatrixAt(k, m4); });
  TIS.g.add(body, dM); TIS.mel = { body, list: melIdx };
  // the basement membrane: a thin sheet along the ridges
  { const n = 70, g = new THREE.PlaneGeometry(2 * R + 1, 2 * R + 1, n, n).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + cx, z = p.getZ(i) + cz; p.setXYZ(i, x, ybm(x, z), z); } g.computeVertexNormals(); const m = new THREE.Mesh(g, BMM); m.userData.kind = "basement"; TIS.g.add(m); }
  // collagen: wavy bundles, fine and loose near the top, thick and dense lower down
  const CB = []; for (let k = 0; k < 520; k++) { const x = cx + (rnd2(k, 31) - 0.5) * 2 * (R + 3), z = cz + (rnd2(k, 32) - 0.5) * 2 * (R + 3), y = -1.2 - Math.pow(rnd2(k, 33), 0.7) * 20, th = y > -3 ? 0.015 + rnd2(k, 34) * 0.02 : 0.03 + rnd2(k, 34) * 0.09, a = rnd2(k, 35) * 3.1416, L = 2 + rnd2(k, 36) * 5;
    const pts = []; for (let s = 0; s <= 8; s++) { const t = (s / 8 - 0.5) * L; pts.push(V3(x + Math.cos(a) * t, y + Math.sin(t * 2.3 + k) * 0.12, z + Math.sin(a) * t + Math.cos(t * 1.7 + k) * 0.12)); } CB.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, th, 5)); }
  { const m = new THREE.Mesh(mergeGeos(CB), COLM); m.userData.kind = "collagen"; TIS.g.add(m); }
  // capillary loops: up from the plexus 3 m down, into the ridges, and back; red cells in them
  TIS.caps = []; for (let k = 0; k < 14; k++) { const x = cx + (rnd2(k, 41) - 0.5) * 2 * R, z = cz + (rnd2(k, 42) - 0.5) * 2 * R, top = ybm(x, z) - 0.12, w = 0.18;
    const cu = new THREE.CatmullRomCurve3([V3(x - w, -3, z), V3(x - w * 0.6, top - 0.6, z), V3(x - w * 0.3, top, z), V3(x + w * 0.3, top, z), V3(x + w * 0.6, top - 0.6, z), V3(x + w, -3, z)]);
    const m = new THREE.Mesh(new THREE.TubeGeometry(cu, 40, 0.045, 8), VESM); m.userData.kind = "capillary"; TIS.g.add(m); TIS.caps.push(cu); }
  const rbc = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.038, 0.038, 0.02, 14), RBCM, TIS.caps.length * 8); rbc.frustumCulled = false; rbc.userData.kind = "rbc"; TIS.g.add(rbc); TIS.rbc = rbc;
  // the lymph vessel: thin-walled, 70 cm across, running past the station 6 m down
  { const cu = new THREE.CatmullRomCurve3([V3(cx - 30, LYMPH.y - 0.4, LYMPH.z + 1), V3(cx - 8, LYMPH.y, LYMPH.z), V3(cx + 8, LYMPH.y + 0.2, LYMPH.z - 0.3), V3(cx + 30, LYMPH.y - 0.5, LYMPH.z + 0.5)]); TIS.lymph = cu;
    const m = new THREE.Mesh(new THREE.TubeGeometry(cu, 120, LYMPH.r, 16), LYMM); m.userData.kind = "lymph"; TIS.g.add(m); }
  // nothing inside the capsule
  hideInCapsule();
}
// merge tube geometries into one (fewer draws)
function mergeGeos(list) { let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index.count; } const P = new Float32Array(nv * 3), Nn = new Float32Array(nv * 3), I = new Uint32Array(ni); let ov = 0, oi = 0;
  for (const g of list) { P.set(g.attributes.position.array, ov * 3); Nn.set(g.attributes.normal.array, ov * 3); const gi = g.index.array; for (let k = 0; k < gi.length; k++) I[oi + k] = gi[k] + ov; ov += g.attributes.position.count; oi += gi.length; g.dispose(); }
  const m = new THREE.BufferGeometry(); m.setAttribute("position", new THREE.BufferAttribute(P, 3)); m.setAttribute("normal", new THREE.BufferAttribute(Nn, 3)); m.setIndex(new THREE.BufferAttribute(I, 1)); return m; }
// the cells the capsule now stands in are pushed aside (not drawn)
let capsuleKey = "";
function hideInCapsule() {
  if (!TIS.ker) return; const key = STATION.depth.toFixed(1) + ":" + STATION.x.toFixed(0); if (key === capsuleKey) return; capsuleKey = key;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), zero = V3(0, 0, 0);
  TIS.ker.list.forEach(([x, y, z, r, kind], k) => { const inC = inCapsule(x, y, z), flat = kind === "gr" ? 0.45 : kind === "basal" ? 1.25 : 0.85; m4.compose(V3(x, y, z), q, inC ? zero : V3(r, r * flat, r)); TIS.ker.mesh.setMatrixAt(k, m4); m4.compose(V3(x, y, z), q, inC ? zero : V3(r * 0.38, r * 0.38 * flat, r * 0.38)); TIS.ker.nuc.setMatrixAt(k, m4); });
  TIS.ker.mesh.instanceMatrix.needsUpdate = true; TIS.ker.nuc.instanceMatrix.needsUpdate = true;
}
// red cells round the loops (a millimetre a second really; at the speeds time runs here they would be a blur, so they are shown at a walking pace)
function tissueStep(t) {
  if (!TIS.rbc) return; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); let n = 0;
  TIS.caps.forEach((cu, k) => { for (let i = 0; i < 8; i++) { const u = (t * 0.05 + i / 8 + k * 0.13) % 1, p = cu.getPointAt(u), tg = cu.getTangentAt(u); q.setFromUnitVectors(V3(0, 1, 0), tg); m4.compose(p, q, V3(1, 1, 1)); TIS.rbc.setMatrixAt(n++, m4); } });
  TIS.rbc.instanceMatrix.needsUpdate = true; hideInCapsule();
}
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
const TUM = { t: 0, cells: [], max: 4200, cap: 4.4, grid: new Map(), gs: 0.13, Rfar: 0, tInv: 520, invaded: false, depth: 0.95, allow: 0.95, alive: 1, alive0: 1, lymphIn: 0, carried: 0, stage: "", events: [], killed: 0, tcells: [], immuno: false, immunoT: 0, surgery: null, gone: false };
const TUMC = { body: null, nuc: null, flash: null };
const MELAM = wmat(new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0, vertexColors: false }));
{ const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = V3(p.getX(i), p.getY(i), p.getZ(i)), n = 1 + 0.16 * Math.sin(v.x * 4.1 + v.y * 2.3) * Math.cos(v.z * 3.7 - v.x * 1.9); p.setXYZ(i, v.x * n, v.y * n, v.z * n); } g.computeVertexNormals(); TUMC.geo = g; }
TUMC.body = new THREE.InstancedMesh(TUMC.geo, MELAM, TUM.max); TUMC.body.count = 0; TUMC.body.frustumCulled = false; TUMC.body.userData.kind = "melanoma"; WORLD.add(TUMC.body);
TUMC.nuc = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), wmat(new THREE.MeshStandardMaterial({ color: 0x4a2a6a, roughness: 0.5 })), TUM.max); TUMC.nuc.count = 0; TUMC.nuc.frustumCulled = false; WORLD.add(TUMC.nuc);
// the ultraviolet flash at the start, and a ring that marks cells as they divide
TUMC.flash = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 8, 1, true), wmat(new THREE.MeshBasicMaterial({ color: 0xb48cff, transparent: true, opacity: 0.8, depthWrite: false }))); TUMC.flash.visible = false; WORLD.add(TUMC.flash);
// make room in the budget: of a few cells picked at random, the one farthest from the station's middle (not one in the lymph vessel, not one
// down in the dermis, which is the front you want to watch) stops being followed individually
function retireOne() { let best = -1, bs = -1e9;
  for (let k = 0; k < 24; k++) { const i = Math.floor(rnd() * TUM.cells.length), C = TUM.cells[i]; if (!C || C.inLymph || C.dead) continue;
    const depth = Math.max(0, ybm(C.x, C.z) - C.y);
    if (depth > (TUM.deepest || 0) - 0.5) continue;                                        // the cells pushing down stay
    if (Math.abs(C.y - LYMPH.y) < 1.6 && Math.abs(C.z - LYMPH.z) < 1.6) continue;          // so do any that have reached the vessel
    const s = Math.hypot(C.x - STATION.x, C.z - STATION.z) - depth * 1.5;
    if (s > bs) { bs = s; best = i; } }
  if (best < 0) for (let k = 0; k < 24; k++) { const i = Math.floor(rnd() * TUM.cells.length), C = TUM.cells[i]; if (!C || C.inLymph || C.dead) continue;
    const s = Math.hypot(C.x - STATION.x, C.z - STATION.z); if (s > bs) { bs = s; best = i; } }
  if (best < 0) return false; const C = TUM.cells[best]; C.retired = true; gridDel(C); TUM.cells.splice(best, 1); return true; }
const gkeyT = (x, y, z) => `${Math.floor(x / TUM.gs)},${Math.floor(y / TUM.gs)},${Math.floor(z / TUM.gs)}`;
function tooClose(x, y, z, min) { const i = Math.floor(x / TUM.gs), j = Math.floor(y / TUM.gs), k = Math.floor(z / TUM.gs); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { const L = TUM.grid.get(`${i + a},${j + b},${k + c}`); if (!L) continue; for (const C of L) if (!C.dead && (C.x - x) ** 2 + (C.y - y) ** 2 + (C.z - z) ** 2 < min * min) return true; } return false; }
const gridAdd = C => { const k = gkeyT(C.x, C.y, C.z); if (!TUM.grid.has(k)) TUM.grid.set(k, []); TUM.grid.get(k).push(C); C.key = k; };
const gridDel = C => { const L = TUM.grid.get(C.key); if (L) { const i = L.indexOf(C); if (i >= 0) L.splice(i, 1); } };
// where a melanoma cell may be: at the base of the epidermis; higher up, a few (pagetoid); below the membrane once it has invaded, within the
// invasive front (a dome deepening from under the first cell); in the lymph vessel, carried along
function allowed(x, y, z) {
  const yb = ybm(x, z);
  if (y > yb + 0.02 && y < yb + 0.34) return true;
  if (TUM.t > 140 && y > yb + 0.2 && y < -0.2) return "pagetoid";
  if (TUM.invaded && y < yb) { const A = TUM.allow, r = Math.hypot(x - 0.8, z - 0.4), dome = A * Math.sqrt(Math.max(0, 1 - (r / (1.2 + (A - 0.95) * 0.45)) ** 2)); return -y < dome + 0.05; }
  return false;
}
function newCell(x, y, z, gen, born) { const C = { x, y, z, gen, born, next: born + cycleDays(), res: rnd() < 0.03, pig: 0.5 + hash(Math.floor(x * 97), Math.floor(z * 89), gen) * 0.5, size: 0.075 + hash(Math.floor(z * 71), gen, 3) * 0.035, dead: false, dying: 0, inLymph: false, u: 0 }; gridAdd(C); TUM.cells.push(C); return C; }
// the time to a cell's next division: about a month on average in the skin, varying from cell to cell
const cycleDays = () => 26 * Math.exp(gauss() * 0.45);
function startTumor() {
  for (const C of TUM.cells) gridDel(C); TUM.cells = []; TUM.grid.clear(); TUM.t = 0; TUM.invaded = false; TUM.depth = 0.95; TUM.lymphIn = 0; TUM.carried = 0; TUM.killed = 0; TUM.tcells = []; TUM.immuno = false; TUM.gone = false; TUM.surgery = null; TUM.Rfar = 0; TUM.tCap = 0; TUM.allow = 0.95; TUM.alive = 1;
  // the first cell: one of the melanocytes nearest the station's middle... here, under it
  const yb = ybm(0, 0); newCell(0, yb + 0.07, 0, 0, 0); TUM.events = [[0, "Day 0: ultraviolet light from a sunburn damages one melanocyte's DNA. A single change in its BRAF gene jams its signal to grow switched on."]];
  TUMC.flash.visible = true; TUMC.flash.position.set(0, yb + 0.6, 0); TUMC.flash.scale.set(1, 1.2, 1); TUMC.flashT = 0;
}
// one step of days
function tumorStep(dtDays) {
  if (TUM.gone && !TUM.cells.length) { TUM.t += dtDays; return; }
  TUM.t += dtDays; const t = TUM.t;
  if (!TUM.invaded && t >= TUM.tInv) { TUM.invaded = true; TUM.events.push([t, "More mutations (the CDKN2A brake lost): melanoma cells break through the basement membrane into the dermis. The vertical growth phase begins."]); }
  let alive = 0, deepest = 0; for (const C of TUM.cells) { if (C.dead || C.inLymph) continue; alive++; deepest = Math.max(deepest, ybm(C.x, C.z) - C.y); } TUM.alive = alive;
  if (TUM.invaded && alive > 50 && !TUM.gone) TUM.allow = Math.min(24, TUM.allow + dtDays * 0.085 * Math.min(1, alive / 1500));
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
    C.next = t + cycleDays(); if (TUM.cells.length >= TUM.max && (TUM.immuno || !retireOne())) { TUM.noSlot++; continue; }
    // a daughter beside it: mostly along the junction; sometimes up (pagetoid), or down once it can invade
    for (let tries = 0; tries < 14; tries++) {
      const front = TUM.invaded && ybm(C.x, C.z) - C.y > (TUM.deepest || 0) - 0.45, a = rnd() * 6.2832, up = TUM.invaded && rnd() < (front ? 0.8 : 0.45) ? -0.5 - rnd() : rnd() < 0.08 ? 1 : (rnd() - 0.5) * 0.9, d = V3(Math.cos(a), up, Math.sin(a)).normalize(), s = C.size * 1.9;
      const x = C.x + d.x * s, y = C.y + d.y * s, z = C.z + d.z * s; if (Math.hypot(x, z) > TUM.cap) continue;
      const ok = allowed(x, y, z); if (!ok || (ok === "pagetoid" && rnd() > 0.15)) continue; if (tooClose(x, y, z, 0.13)) continue;
      newCell(x, y, z, C.gen + 1, t); C.divT = performance.now(); TUM.born++; break; } if (TUM.cells.length < TUM.max) TUM.noRoom++; }
  // into the lymph vessel: a cell at its wall may squeeze in; then the lymph carries it off toward the node
  if (TUM.invaded && TIS.lymph) for (const C of TUM.cells) { if (C.dead || C.inLymph) continue; if (Math.abs(C.y - LYMPH.y) < LYMPH.r + 0.15 && Math.abs(C.z - LYMPH.z) < LYMPH.r + 0.2 && rnd() < dtDays * 0.04) { C.inLymph = true; C.u = clampN((C.x - (TIS.built.cx - 30)) / 60, 0, 1); TUM.lymphIn++; if (TUM.lymphIn === 1) TUM.events.push([t, "A melanoma cell squeezes into a lymph vessel. The lymph carries it to the nearest lymph node: the cancer has begun to spread (metastasis)."]); } }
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
TC.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), wmat(new THREE.MeshStandardMaterial({ color: 0x5fd18a, roughness: 0.45, emissive: 0x1a5a30 })), 600); TC.mesh.count = 0; TC.mesh.frustumCulled = false; TC.mesh.userData.kind = "tcell"; WORLD.add(TC.mesh);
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
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(), now = performance.now(); let n = 0, nn = 0;
  const cam = camera.getWorldPosition(V3()).sub(WORLD.position);
  for (const C of TUM.cells) {
    if (C.inLymph) { if (!TIS.lymph) continue; C.u = Math.min(1, C.u + 0.0016); const p = TIS.lymph.getPointAt(C.u); C.x = p.x; C.y = p.y + 0.05 * Math.sin(C.u * 40); C.z = p.z; if (C.u >= 1) { C.dead = true; C.dying = 9; TUM.carried++; } }
    const s = C.dead ? C.size * Math.max(0.05, 1 - C.dying / 1.5) : C.size, div = C.divT ? clampN((now - C.divT) / 500, 0, 1) : 1, sw = div < 1 ? 1 + 0.35 * Math.sin(div * Math.PI) : 1;
    if (inCapsule(C.x, C.y, C.z)) continue;
    const dc = Math.hypot(C.x - cam.x, C.y - cam.y, C.z - cam.z); if (dc > 22) continue;
    m4.compose(V3(C.x, C.y, C.z), q, V3(s * sw, s / Math.sqrt(sw), s)); TUMC.body.setMatrixAt(n, m4);
    c.setRGB(0.42 - C.pig * 0.32, 0.27 - C.pig * 0.22, 0.2 - C.pig * 0.16); if (C.dead) c.multiplyScalar(0.5); TUMC.body.setColorAt(n, c);
    if (dc < 3.5) { m4.compose(V3(C.x, C.y, C.z), q, V3(s * 0.48, s * 0.48, s * 0.48)); TUMC.nuc.setMatrixAt(nn++, m4); }
    n++; if (n >= TUM.max) break;
  }
  TUMC.body.count = n; TUMC.nuc.count = nn; TUMC.body.instanceMatrix.needsUpdate = TUMC.nuc.instanceMatrix.needsUpdate = true; if (TUMC.body.instanceColor) TUMC.body.instanceColor.needsUpdate = true;
  let k = 0; for (const T of TUM.tcells) { m4.compose(V3(T.x, T.y, T.z), q, V3(0.045, 0.045, 0.045)); TC.mesh.setMatrixAt(k++, m4); if (k >= 600) break; } TC.mesh.count = k; TC.mesh.instanceMatrix.needsUpdate = true;
  // the surface: the mole's spread, and its nodule once it has grown down (a raised, darker lump)
  LES.u.uR.value = TUM.gone ? 0 : TUM.Rfar; LES.u.uNod.value = TUM.invaded && !TUM.gone ? Math.min(2.2, (TUM.depth - 0.95) * 0.12) : 0; LES.u.uNodR.value = 1.5 + (TUM.depth - 0.95) * 0.5; LES.u.uNodC.value.set(0.8, 0.4);
  if (TUMC.flash.visible) { TUMC.flashT = (TUMC.flashT || 0) + 1; TUMC.flash.material.opacity = Math.max(0, 0.8 - TUMC.flashT / 120); if (TUMC.flashT > 120) TUMC.flash.visible = false; }
}
// how far along: the stage in words, and the Breslow thickness
function stageWords() {
  const t = TUM.t, live = TUM.cells.filter(C => !C.dead && !C.inLymph).length, mm = TUM.Rfar * 2 / 10;
  if (TUM.gone) return `Removed. ${TUM.surgery && TUM.surgery.scar ? "The wound is closed; it heals to a thin scar." : ""}`;
  const thick = TUM.invaded ? `invasive, ${((TUM.deepest || TUM.deep0 || 0) / 10).toFixed(2)} mm thick (Breslow)${TUM.immuno && !TUM.deepest ? " at its worst" : ""}` : "in situ: still above the basement membrane";
  return `day ${Math.floor(t)} (${(t / 365).toFixed(1)} years) · ${live.toLocaleString("en-US")} melanoma cells near the station${TUM.Rfar > TUM.cap ? " (millions in all)" : ""} · the mole ${mm.toFixed(mm < 1 ? 2 : 1)} mm across · ${thick}${TUM.lymphIn ? ` · ${TUM.lymphIn} cells in the lymph vessel, ${TUM.carried} carried to the node` : ""}${TUM.immuno ? ` · immunotherapy: ${TUM.tcells.length} T cells here, ${TUM.killed} melanoma cells killed${TUM.alive === 0 ? ', none left here' : TUM.alive < TUM.alive0 * 0.5 ? ', the melanoma shrinking' : ''}${TUM.immuno && TUM.alive > 0 && TUM.alive < TUM.alive0 * 0.12 ? ' (the survivors are cells that have lost the signal T cells know them by: this is how melanoma comes back)' : ''}` : ""}`;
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
  SURG.a = Math.max(TUM.Rfar, 4) + margin; SURG.b = SURG.a * 3; SURG.margin = margin; SURG.phase = "up"; SURG.t = 0;
  LES.u.uCutA.value = SURG.a; LES.u.uCutB.value = SURG.b;
  TUM.events.push([TUM.t, `Surgery: a wide local excision with a ${margin / 100} cm margin. The station first drives clear of it.`]);
  BELL.target = 0; BELL.open = true;
}
function surgeryStep(dt) {
  if (!SURG.phase) return; SURG.t += dt;
  if (SURG.phase === "up") { if (STATION.depth < 0.01) { SURG.phase = "drive"; SURG.t = 0; } return; }
  if (SURG.phase === "drive") { const goal = SURG.a + 40, d = goal - STATION.x; STATION.x += Math.sign(d) * Math.min(Math.abs(d), dt * 9); if (Math.abs(d) < 0.05) { SURG.phase = "cut"; SURG.t = 0; buildTissue(STATION.x, STATION.z); } return; }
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
// ---------- the station: your room, which is also the lift ----------
// At the surface your room is just your room. Its shutters open on windows in your walls, above a sill at 75 cm (so what stands against the walls
// stays in view): through them, the skin outside. Sent down, the room becomes a glass capsule (walls and floor glass, in an aluminium frame) and
// sinks through the skin, the surface rising past the glass; it stops where you choose: the junction of epidermis and dermis, where melanoma begins;
// the dermis with its vessels; deeper. Coming back up, the shutters close over the glass and your room is your room again.
const BELL = { g: new THREE.Group(), open: true, shut: 0, shutT: 0, target: 0, speed: 0.7, windows: [], frames: null, glass: null, back: null, stops: [] };
scene.add(BELL.g);
BELL.stops = [["the surface (your room)", 0], ["just under the epidermis: where melanoma starts, above you", 3.25], ["the dermis: blood and lymph vessels", 7.6], ["deep dermis (2 mm down)", 19.0]];
const PORTALM = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
const FRAMEM = new THREE.MeshStandardMaterial({ color: 0xc9ced4, metalness: 0.7, roughness: 0.32 });
const GLASSM = new THREE.MeshPhysicalMaterial({ color: 0xcfe6ee, transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0, side: THREE.DoubleSide, depthWrite: false });
const SHUTM = new THREE.MeshStandardMaterial({ color: 0xe6e3dc, roughness: 0.6, side: THREE.DoubleSide });
// the cleared tissue round the capsule when it is down: a haze the colour of the tissue, which also hides your real room
const BACKM = wmat(new THREE.MeshBasicMaterial({ color: 0x3a2228, side: THREE.BackSide, depthWrite: false, fog: false }));
BELL.back = new THREE.Mesh(new THREE.SphereGeometry(70, 24, 12), BACKM); BELL.back.renderOrder = -20; BELL.back.visible = false; scene.add(BELL.back);
const SILL = 0.75;
function buildBell() {
  BELL.g.clear(); BELL.windows = [];
  const H = ROOM.H;
  for (const w of ROOM.walls) {
    const ax = w.a[0], az = w.a[1], bx = w.b[0], bz = w.b[1], L = Math.hypot(bx - ax, bz - az); if (L < 0.4) continue;
    const mx = (ax + bx) / 2, mz = (az + bz) / 2, ry = Math.atan2(-(bz - az), bx - ax);
    // the window (a stencil: where the outside may be drawn) and its glass, a shutter that rolls down over it, and the frame
    const win = new THREE.Mesh(new THREE.PlaneGeometry(L, 1), PORTALM); win.renderOrder = -100; win.rotation.y = ry; win.position.set(mx, 0, mz); BELL.g.add(win);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(L, 1), GLASSM); glass.rotation.y = ry; glass.position.set(mx, 0, mz); BELL.g.add(glass);
    const shut = new THREE.Mesh(new THREE.PlaneGeometry(L, 1), SHUTM); shut.rotation.y = ry; shut.position.set(mx, 0, mz); BELL.g.add(shut);
    const nx = w.n[0], nz = w.n[1]; shut.position.x += nx * 0.03; shut.position.z += nz * 0.03;
    for (const [px, pz] of [[ax, az], [bx, bz]]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, H, 0.07), FRAMEM); post.position.set(px + nx * 0.03, H / 2, pz + nz * 0.03); BELL.g.add(post); }
    const top = new THREE.Mesh(new THREE.BoxGeometry(L, 0.07, 0.07), FRAMEM); top.rotation.y = ry; top.position.set(mx + nx * 0.03, H - 0.03, mz + nz * 0.03); BELL.g.add(top);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(L, 0.05, 0.1), FRAMEM); sill.rotation.y = ry; sill.position.set(mx + nx * 0.04, SILL, mz + nz * 0.04); BELL.g.add(sill);
    BELL.windows.push({ win, glass, shut, sill, L, H });
  }
  // the floor and ceiling, glass, when the capsule is down
  const shape = new THREE.Shape(ROOM.walls.map(w => new THREE.Vector2(w.a[0], -w.a[1])));
  const fl = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), PORTALM); fl.renderOrder = -100; fl.position.y = 0.002; BELL.g.add(fl); BELL.floorPortal = fl;
  const flg = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0xbfd6de, transparent: true, opacity: 0.18, roughness: 0.2, depthWrite: false })); flg.position.y = 0.004; BELL.g.add(flg); BELL.floorGlass = flg;
  const ce = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), PORTALM); ce.renderOrder = -100; ce.position.y = H - 0.002; BELL.g.add(ce); BELL.ceilPortal = ce;
}
// the outside can be seen: through the windows (open shutters) at the surface, everywhere when the capsule is down
function bellStep(dt) {
  if (!BELL.floorPortal) buildBell();
  const down = STATION.depth > 0.02 || BELL.target > 0.02, wantOpen = down || BELL.open;
  // the shutters roll (about 1.5 s); the capsule only moves once they are up
  BELL.shut = clampN(BELL.shut + (wantOpen ? 1 : -1) * dt / 1.5, 0, 1);
  if (BELL.shut >= 1) { const d = BELL.target - STATION.depth; STATION.depth += Math.sign(d) * Math.min(Math.abs(d), BELL.speed * dt * (Math.abs(d) > 3 ? 2.5 : 1)); }
  const glassMode = STATION.depth > 0.02;
  // windows: above the sill at the surface, the whole wall once down; the shutter's lower edge is where the opening has got to
  for (const W of BELL.windows) {
    const lo = glassMode ? 0 : SILL, hi = W.H - 0.05, open = lo + (hi - lo) * BELL.shut;
    W.win.visible = BELL.shut > 0.001; W.win.scale.y = Math.max(0.001, open - lo); W.win.position.y = (lo + open) / 2;
    W.glass.visible = W.win.visible; W.glass.scale.y = W.win.scale.y; W.glass.position.y = W.win.position.y;
    W.shut.visible = BELL.shut < 0.999; W.shut.scale.y = Math.max(0.001, hi - open); W.shut.position.y = (open + hi) / 2;
  }
  BELL.floorPortal.visible = glassMode; BELL.floorGlass.visible = glassMode; BELL.ceilPortal.visible = glassMode;
  // once below the surface, the outside is everywhere (a haze round it hides your room); at the surface, only through the windows
  if (glassMode !== SEE_ALL) setSeeAll(glassMode);
  WORLD.visible = glassMode || BELL.shut > 0.001; const under = glassMode; TIS.g.visible = under; TUMC.body.visible = TUMC.nuc.visible = TC.mesh.visible = under; SKY.visible = !under;
  BELL.back.visible = glassMode; BELL.back.position.copy(camera.getWorldPosition(V3()));
  // the world moves, not you: up as you go down, sideways when the station drives
  WORLD.position.set(ROOM.cx - STATION.x, STATION.depth, ROOM.cz - STATION.z);
  // the stand-in room on a screen: its floor until the capsule goes down, its walls only while the shutters are shut
  LAB.visible = !MRS.on; if (LAB.children[0]) LAB.children[0].visible = !glassMode; if (LAB.children[1]) LAB.children[1].visible = BELL.shut <= 0.001;
}
// ---------- the clock, what is happening, the station's controls, the labels ----------
// Time is counted in days; each second here runs 2^k days (from about a minute a second up to four months a second). It starts at about three days
// a second: a melanoma's first year in two minutes.
const CLOCK = { k: 1.5, on: true, K0: -10, K1: 7 };
const daysPerSec = () => Math.pow(2, CLOCK.k);
const speedWords = () => { const d = daysPerSec(); return d >= 1 ? `each second: ${d < 10 ? d.toFixed(1) : Math.round(d)} days` : d * 24 >= 1 ? `each second: ${(d * 24).toFixed(1)} hours` : `each second: ${(d * 1440).toFixed(1)} minutes`; };
const levelWords = () => { const d = STATION.depth; let best = BELL.stops[0]; for (const S of BELL.stops) if (Math.abs(S[1] - d) < Math.abs(best[1] - d)) best = S; return Math.abs(best[1] - d) < 0.05 ? best[0] : `the lift: ${(d / 10).toFixed(2)} mm down, going ${BELL.target > d ? "down" : "up"}`; };
const HTMLP = document.createElement("div"); HTMLP.style.cssText = "position:fixed;left:14px;top:12px;width:420px;z-index:2;background:rgba(12,10,14,.82);border:1px solid rgba(255,190,150,.3);color:#f4ece6;font:13px/1.45 -apple-system,Helvetica,sans-serif;padding:10px 14px;border-radius:10px;display:none"; document.body.appendChild(HTMLP);
const CARD = document.createElement("div"); CARD.style.cssText = "position:fixed;right:14px;top:12px;width:320px;z-index:2;background:rgba(12,10,14,.86);border:1px solid rgba(255,190,150,.45);color:#f4ece6;font:13px/1.5 -apple-system,Helvetica,sans-serif;padding:12px 14px;border-radius:10px;display:none"; document.body.appendChild(CARD);
const BAR = document.createElement("div"); BAR.style.cssText = "position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:3;display:none;gap:6px;flex-wrap:wrap;justify-content:center;max-width:96vw"; document.body.appendChild(BAR);
function setSpeed(k) { CLOCK.k = clampN(k, CLOCK.K0, CLOCK.K1); }
function liftTo(dir) { const i = BELL.stops.findIndex(S => S[1] >= BELL.target - 0.01), j = clampN((i < 0 ? 0 : i) + dir, 0, BELL.stops.length - 1); if (SURG.phase && SURG.phase !== "healed" && dir > 0) { say("Not during the operation: the station stays at the surface.", 4); return; } BELL.target = BELL.stops[j][1]; }
const ACTIONS = [
  ["shutters", () => { BELL.open = !BELL.open; }], ["lift down", () => liftTo(1)], ["lift up", () => liftTo(-1)],
  ["slower", () => setSpeed(CLOCK.k - 1)], ["faster", () => setSpeed(CLOCK.k + 1)], ["pause", () => { CLOCK.on = !CLOCK.on; }],
  ["immunotherapy", () => { if (!TUM.immuno && !TUM.gone) startImmuno(); }], ["surgery", () => startSurgery()],
  ["start again from one cell", () => restartAll()], ["labels", () => { VIEW.labels = !VIEW.labels; }], ["Fit to my room", () => { MRS.fitted = false; MRS.tryNow = true; }]];
const btnLabel = i => i === 0 ? (BELL.open ? "close the shutters" : "open the shutters") : i === 5 ? (CLOCK.on ? "pause" : "run") : i === 6 ? (TUM.immuno ? "immunotherapy: on" : "start immunotherapy") : i === 7 ? (SURG.phase ? `surgery: ${SURG.phase === "healed" ? "done" : SURG.phase}` : "surgery: cut it out") : ACTIONS[i][0];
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
  if (SEE_ALL) {
    let best = null, bd = 9; for (const C of TUM.cells) { if (C.dead) continue; const p = V3(C.x + W.x, C.y + W.y, C.z + W.z), d = p.distanceTo(cam); if (d < bd && seen(p)) { bd = d; best = p; } } if (best) add("Melanoma cell: a descendant of the one on day 0", best);
    if (TIS.mel) { let bm = null, dm = 9; for (const [x, y, z] of TIS.mel.list) { const p = V3(x + W.x, y + W.y, z + W.z), d = p.distanceTo(cam); if (d < dm && seen(p)) { dm = d; bm = p; } } if (bm) add("Melanocyte: a normal pigment cell", bm, V3(-0.3, 0.3, 0)); }
    const lp = V3(STATION.x - 2, LYMPH.y, LYMPH.z).add(W); add("Lymph vessel: the way to the lymph node", lp, V3(0.4, 0.5, 0));
    let tb = null, td = 9; for (const T of TUM.tcells) { const p = V3(T.x + W.x, T.y + W.y, T.z + W.z), d = p.distanceTo(cam); if (d < td && seen(p)) { td = d; tb = p; } } if (tb) add("T cell: a killer white blood cell", tb, V3(-0.3, -0.25, 0));
    const bmP = V3(STATION.x + 1.5, ybm(STATION.x + 1.5, STATION.z), STATION.z).add(W); add("Basement membrane", bmP, V3(0.4, -0.3, 0));
  } else if (BELL.shut > 0.5) {
    const mole = V3(0, 0.1, 0).add(W); if (mole.distanceTo(cam) < 400) items.push({ text: TUM.gone ? "Where the melanoma was" : "The melanoma (the mole)", at: mole, pos: mole.clone().add(V3(0, 2.5, 0)) });
    if (SURG.blade.visible) { const p = SURG.blade.position.clone().add(W).add(V3(0, 20, 0)); items.push({ text: "Scalpel blade: 0.38 mm of steel, 3.8 m here", at: p, pos: p.clone().add(V3(0, 15, 0)) }); }
  }
  LBL.show(items); }
function pickRay(o, d) { const rc = new THREE.Raycaster(o, d); rc.camera = camera; const hits = rc.intersectObjects(WORLD.children, true).filter(h => h.object.userData.kind && h.object.visible); const h = hits[0]; SEL = h ? KINDINFO[h.object.userData.kind] || null : null; uiT = 0; if (!SEL) CARD.style.display = "none"; }
function restartAll() { if (SURG.phase) { for (const S of SURG.sutures) WORLD.remove(S); if (SURG.pit) WORLD.remove(SURG.pit); if (SURG.slab) WORLD.remove(SURG.slab); SURG.blade.visible = false; SURG.phase = ""; }
  LES.u.uCut.value = 0; LES.u.uScar.value = 0; LES.u.uHole.value = 0; STATION.x = 1.5; buildTissue(STATION.x, STATION.z); startTumor(); }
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
  const keepW = WORLD.visible, keepB = BELL.back.visible, keepT = TIS.g.visible, keepS = SKY.visible, xr = renderer.xr.enabled, keepRT = renderer.getRenderTarget();
  WORLD.visible = true; BELL.back.visible = false; TIS.g.visible = false; SKY.visible = false; renderer.xr.enabled = false; const keepL = LBL.G.visible; LBL.G.visible = false;
  // the drone must not photograph its own screen (the board shows the picture it is taking)
  const keepP = PANEL.m.visible, keepD = DRONE.plane.visible, keepC = DRONE.cap.m.visible; PANEL.m.visible = DRONE.plane.visible = DRONE.cap.m.visible = false;
  const gl = renderer.getContext(); renderer.setRenderTarget(DRONE.rt); renderer.setClearColor(0x1a1416, 1); gl.clearStencil(1); renderer.clear(true, true, true); gl.clearStencil(0);
  const ac = renderer.autoClear; renderer.autoClear = false; renderer.render(scene, DRONE.cam); renderer.autoClear = ac;
  if (!renderer.xr.isPresenting && HTMLP.style.display !== "none") { renderer.readRenderTargetPixels(DRONE.rt, 0, 0, 512, 512, _px); const g = DRONE.cv.getContext("2d"), im = g.createImageData(512, 512);
    for (let y = 0; y < 512; y++) im.data.set(_px.subarray((511 - y) * 2048, (512 - y) * 2048), y * 2048); g.putImageData(im, 0, 0); droneScale(g); }
  renderer.setRenderTarget(keepRT); renderer.xr.enabled = xr; LBL.G.visible = keepL; PANEL.m.visible = keepP; DRONE.plane.visible = keepD; DRONE.cap.m.visible = keepC; WORLD.visible = keepW; BELL.back.visible = keepB; TIS.g.visible = keepT; SKY.visible = keepS; renderer.setClearColor(0x000000, 0);
  // the caption under the headset's screen
  const g = DRONE.cap.c.getContext("2d"); g.clearRect(0, 0, 512, 64); g.fillStyle = "rgba(14,10,12,.9)"; g.fillRect(0, 0, 512, 64); droneScale(g, 64); DRONE.cap.t.needsUpdate = true;
}
// a scale bar: as many millimetres as fit in a third of the picture
function droneScale(g, H = 512) {
  const mPerPx = 2 * DRONE.h * Math.tan(20 * Math.PI / 180) / 512, mmOpts = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20], mm = mmOpts.find(v => v * 10 / mPerPx > 120) || 20, w = mm * 10 / mPerPx;
  g.fillStyle = "#fff"; g.fillRect(20, H - 22, w, 6); g.font = "600 20px -apple-system"; g.fillText(`${mm} mm`, 24, H - 30); g.fillStyle = "#ffd8b8"; g.fillText(`drone, ${(DRONE.h / 10).toFixed(1)} mm above the skin`, Math.max(140, w + 40), H - 18);
}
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
// ---------- your room, the controls and each frame ----------
const MRS = { on: false, placed: false, fitted: false, t0: 0, bounded: null, diag: "" };
// fit to your real room: the room scan's walls and ceiling (the burgess.html method) or the Guardian boundary; otherwise a 4 m room round where you
// stand, with a 10 ft ceiling. Then the molecules are spread through it, the microtubule crosses it and the microscope tip comes down near its middle
function fitRoom(walls, ceil, src) { ROOM.walls = walls; ROOM.H = ceil && ceil > 2 ? ceil : 3.05; let cx = 0, cz = 0, n = 0; for (const w of walls) { cx += w.a[0] + w.b[0]; cz += w.a[1] + w.b[1]; n += 2; } ROOM.cx = cx / n; ROOM.cz = cz / n; ROOM.src = src; }
// the pole in the middle of your room, the microscope's tip cut off at your ceiling
// the station's windows and glass fitted to your walls; the skin's cells round it
function populate() { buildBell(); if (!TIS.built) buildTissue(STATION.x, STATION.z); capsuleKey = ""; }
function settle() { populate(); MRS.placed = true; placePanel(); }
function tryFit() { const fr = renderer.xr.getFrame(), ref = renderer.xr.getReferenceSpace(), ses = renderer.xr.getSession(); if (!fr || !ref) return false; const feats = ses && ses.enabledFeatures, planes = fr.detectedPlanes ? fr.detectedPlanes.size : -1; let R = null, nB = 0;
  if (planes > 0) { const r = roomFromPlanes(fr, ref, camera.getWorldPosition(V3())); if (r.walls.length >= 3) R = r; } if (MRS.bounded && MRS.bounded.boundsGeometry) nB = MRS.bounded.boundsGeometry.length; if (!R && nB >= 3) { const r = roomFromBounds(fr, ref, MRS.bounded); if (r && r.walls.length >= 3) R = r; }
  MRS.diag = `room scan: ${planes < 0 ? "not offered" : planes + " planes"}${feats && !feats.includes("plane-detection") ? " (permission not given)" : ""} · Guardian: ${MRS.bounded ? nB + " points" : "not available"}`;
  if (!R) return false; fitRoom(R.walls, R.ceil, R.src === "bounds" ? "your Guardian boundary" : "your walls (room scan)"); MRS.fitted = true; MRS.nPlanes = planes; settle(); return true; }
let placePanel = function () { const head = camera.getWorldPosition(V3()), f = V3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize(), side = V3(f.z, 0, -f.x); PANEL.m.position.copy(head).addScaledVector(f, 0.75).addScaledVector(side, -0.55).setY(Math.max(1.0, head.y - 0.25)); PANEL.m.lookAt(head.x, PANEL.m.position.y, head.z); }
// the drone's screen above the board, and its caption
const _placePanel0 = placePanel; placePanel = function () { _placePanel0(); DRONE.plane.position.copy(PANEL.m.position).add(V3(0, 0.55, 0)); DRONE.plane.quaternion.copy(PANEL.m.quaternion); DRONE.plane.visible = PANEL.m.visible; DRONE.cap.m.position.copy(DRONE.plane.position).add(V3(0, -0.195, 0)); DRONE.cap.m.quaternion.copy(PANEL.m.quaternion); DRONE.cap.m.visible = PANEL.m.visible; };
let started = false, orbit = { yaw: 0, pitch: -0.05, dist: 0, ty: 1.6 }, drag = null; const keys = {}, prevB = {};
function begin() { if (started) return; started = true; document.getElementById("intro")?.classList.add("gone"); HTMLP.style.display = "block"; BAR.style.display = "flex"; if (!renderer.xr.isPresenting) { populate(); }
  say("You are in a station on the skin of the upper back, ×10,000. Open the shutters to look out; send the lift down to where the melanoma begins. Drag to look round · [ ] slower / faster · Space pauses · L labels · click anything for what it is", 14); }
document.getElementById("intro")?.addEventListener("click", begin);
renderer.domElement.addEventListener("pointerdown", e => { begin(); drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; });
addEventListener("pointermove", e => { if (!drag) return; orbit.yaw -= (e.clientX - drag.x) * 0.005; orbit.pitch = clampN(orbit.pitch - (e.clientY - drag.y) * 0.005, -1.4, 1.4); drag.x = e.clientX; drag.y = e.clientY; });
addEventListener("pointerup", e => { if (drag && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 4 && e.target === renderer.domElement) { const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1), camera); pickRay(rc.ray.origin, rc.ray.direction); } drag = null; });
const ME = { x: 0, z: 0 }, WHEEL = { v: 0 };
addEventListener("wheel", e => { WHEEL.v -= Math.sign(e.deltaY) * 0.15; });
addEventListener("keydown", e => { keys[e.code] = true; if (!started) return; if (e.code === "Space") { CLOCK.on = !CLOCK.on; e.preventDefault(); } if (e.code === "KeyL" || e.code === "KeyB") VIEW.labels = !VIEW.labels;
  if (e.code === "BracketRight" || e.code === "Equal" || e.code === "NumpadAdd") setSpeed(CLOCK.k + 1); if (e.code === "BracketLeft" || e.code === "Minus" || e.code === "NumpadSubtract") setSpeed(CLOCK.k - 1); });
addEventListener("keyup", e => keys[e.code] = false);
const CTRL = [0, 1].map(i => { const c = renderer.xr.getController(i); rig.add(c); c.addEventListener("connected", e => { c.userData.hand = e.data.handedness; }); const ray = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(), V3(0, 0, -1.5)]), new THREE.LineBasicMaterial({ color: 0x8ff0ff, transparent: true, opacity: 0.6 })); c.add(ray);
  c.addEventListener("selectstart", () => { const o = c.getWorldPosition(V3()), d = V3(0, 0, -1).applyQuaternion(c.getWorldQuaternion(new THREE.Quaternion())); if (panelHit(o, d)) return; pickRay(o, d); }); return c; });
function panelHit(o, d) { const hit = new THREE.Raycaster(o, d).intersectObject(PANEL.m)[0]; if (!hit || !hit.uv) return false; const x = hit.uv.x * 1024, y = (1 - hit.uv.y) * 1400; for (const B of PANEL.btns) if (x >= B.x && x <= B.x + B.w && y >= B.y && y <= B.y + B.h) { ACTIONS[B.i][1](); uiT = 0; return true; } return true; }
async function enterXR(mode) { const s = await navigator.xr.requestSession(mode, { optionalFeatures: ["local-floor", "bounded-floor", "plane-detection"] }); renderer.xr.setReferenceSpaceType("local-floor"); await renderer.xr.setSession(s); begin(); camera.position.set(0, 0, 0);
  MRS.on = mode === "immersive-ar"; MRS.placed = false; MRS.fitted = false; MRS.t0 = performance.now(); MRS.bounded = null; if (MRS.on) s.requestReferenceSpace("bounded-floor").then(b => { MRS.bounded = b; }).catch(() => {});
  LAB.visible = !MRS.on; scene.background = MRS.on ? null : BG; PANEL.m.visible = true; CARD.style.display = "none";
  setBoxRoom(0, 0, 4, 4); ROOM.H = 3.05; populate(); placePanel();
  s.addEventListener("end", () => { MRS.on = false; LAB.visible = true; scene.background = BG; PANEL.m.visible = false; camera.position.set(0, 1.6, 2.6); setBoxRoom(0, 0, 4, 4); ROOM.H = 3.05; ROOM.src = "the default 4 m room"; populate(); }); }
const VRB = document.getElementById("vr"), ARB = document.createElement("button"); ARB.style.cssText = "display:none;position:fixed;right:18px;bottom:70px;z-index:6;padding:12px 20px;font:600 15px -apple-system,sans-serif;border:0;border-radius:10px;background:#2a5a8a;color:#fff;cursor:pointer"; document.body.appendChild(ARB);
if (navigator.xr) { navigator.xr.isSessionSupported("immersive-ar").then(ok => { if (ok) { ARB.textContent = "Mixed reality: in your room"; ARB.style.display = "block"; ARB.onclick = () => enterXR("immersive-ar"); } }).catch(() => {}); navigator.xr.isSessionSupported("immersive-vr").then(ok => { if (ok && VRB) { VRB.textContent = "Enter VR"; VRB.style.display = "block"; VRB.onclick = () => enterXR("immersive-vr"); } }).catch(() => {}); }
// ---------- each frame ----------
const clock = new THREE.Clock(); let frame = 0;
const FAIL = { err: "", shown: false, mesh: null };
function failSay(e, where) {
  const msg = `${where}: ${e && e.message ? e.message : e}`; FAIL.last = performance.now(); if (FAIL.err === msg) return; FAIL.err = msg; console.error(where, e);
  // switched to the plainest setting that can still show something: the outside drawn without the window mask, the drone off
  try { setSeeAll(true); DRONE.off = true; } catch (e2) { }
  if (FAIL.mesh) FAIL.mesh.visible = true;
  if (!FAIL.mesh) { const c = document.createElement("canvas"); c.width = 1024; c.height = 256; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    FAIL.mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.15), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false })); FAIL.mesh.position.set(0, -0.12, -0.8); FAIL.mesh.renderOrder = 200; camera.add(FAIL.mesh); scene.add(camera); FAIL.c = c; FAIL.t = t; }
  const g = FAIL.c.getContext("2d"); g.clearRect(0, 0, 1024, 256); g.fillStyle = "rgba(60,10,12,0.92)"; g.fillRect(0, 0, 1024, 256); g.strokeStyle = "#ff9a8a"; g.lineWidth = 4; g.strokeRect(2, 2, 1020, 252);
  g.fillStyle = "#ffd8d0"; g.font = "600 30px -apple-system, Helvetica"; g.fillText("something broke; tell me this line:", 24, 54); g.font = "26px Menlo, monospace"; wrapText(g, msg, 24, 104, 976, 34); FAIL.t.needsUpdate = true;
  say("error: " + msg, 60);
}
renderer.setAnimationLoop(() => { try { frameBody(); } catch (e) { failSay(e, "the frame"); } try { renderer.render(scene, camera); } catch (e) { } });
function frameBody() { const dt = Math.min(clock.getDelta(), 0.1); frame++; const vr = renderer.xr.isPresenting;
  if (vr) { const headUp = camera.getWorldPosition(V3()).y > 0.5;
    // in mixed reality: keep checking for your room's data (it can come a few seconds late); after 4 s without it, a 4 m room round you
    if (MRS.on && headUp && !MRS.fitted && (MRS.tryNow || frame % 36 === 0)) { MRS.tryNow = false; tryFit(); }
    // the headset hands over the room scan a bit at a time: if more of it arrives after a fit, fit again
    if (MRS.on && MRS.fitted && frame % 72 === 0) { const n = renderer.xr.getFrame()?.detectedPlanes?.size ?? -1; if (n > (MRS.nPlanes || 0)) { MRS.fitted = false; MRS.tryNow = true; } }
    if (headUp && !MRS.placed && (!MRS.on || performance.now() - MRS.t0 > 4000)) { const h = camera.getWorldPosition(V3()); setBoxRoom(h.x, h.z, 4, 4); ROOM.H = 3.05; ROOM.src = MRS.on ? "a 4 m room round you (no room data yet)" : "the 4 m room"; settle(); }
    // the sticks don't move you in mixed reality (you walk): left stick ← → halves / doubles the speed; A pauses, B labels
    for (const src of renderer.xr.getSession()?.inputSources || []) { const gp = src.gamepad; if (!gp) continue; const ax = gp.axes.length >= 4 ? gp.axes[2] : gp.axes[0];
      if (src.handedness === "right") { const bA = gp.buttons[4]?.pressed, bB = gp.buttons[5]?.pressed; if (bA && !prevB.a) CLOCK.on = !CLOCK.on; if (bB && !prevB.b) VIEW.labels = !VIEW.labels; prevB.a = bA; prevB.b = bB; }
      else { if (Math.abs(ax) > 0.6 && !prevB.sp) { setSpeed(CLOCK.k + Math.sign(ax)); prevB.sp = true; } else if (Math.abs(ax) < 0.3) prevB.sp = false; } } }
  else { // on a screen: standing in the room, turning your head (drag), walking (wheel or W A S D)
    const f = V3(-Math.sin(orbit.yaw), 0, -Math.cos(orbit.yaw)), r = V3(-f.z, 0, f.x), mv = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), st = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    ME.x += (f.x * mv + r.x * st) * dt * 1.2 + f.x * WHEEL.v; ME.z += (f.z * mv + r.z * st) * dt * 1.2 + f.z * WHEEL.v; WHEEL.v = 0;
    for (const w of ROOM.walls) { const d = (ME.x - w.a[0]) * w.n[0] + (ME.z - w.a[1]) * w.n[1]; if (d < 0.3) { ME.x += w.n[0] * (0.3 - d); ME.z += w.n[1] * (0.3 - d); } }
    camera.position.set(ME.x, 1.6, ME.z); camera.rotation.set(orbit.pitch, orbit.yaw, 0, "YXZ"); }
  // each piece on its own: one that fails must not stop the rest being drawn
  const step = (name, fn) => { try { fn(); } catch (e) { failSay(e, name); } };
  if (FAIL.err && performance.now() - FAIL.last > 4000) { FAIL.err = ""; if (FAIL.mesh) FAIL.mesh.visible = false; }
  if (started) step("the melanoma", () => { if (CLOCK.on) tumorStep(dt * daysPerSec()); surgeryStep(dt); });
  step("the station", () => bellStep(dt)); step("the tissue", () => tissueStep(performance.now() / 1000)); step("drawing the cells", tumorDraw);
  if (started && !DRONE.off) { try { droneStep(); } catch (e) { DRONE.off = true; DRONE.plane.visible = false; DRONE.cap.m.visible = false; failSay(e, "the drone (switched off)"); } }
  step("the labels", updateLabels); step("the readout", () => drawUI(dt));
  if (msgT > 0) { msgT -= dt; if (msgT <= 0) MSG.style.display = "none"; }
  if (!started && !renderer.xr.isPresenting) { renderer.setClearColor(0x0b0d10, 1); renderer.clear(); } }
